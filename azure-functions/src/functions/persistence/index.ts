import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import { v4 as uuidv4 } from 'uuid';
import { authenticateRequest } from '@shared/auth';
import { executeDb, queryDb, queryOneDb } from '@shared/db';
import { Logger, handleError, ValidationError } from '@shared/errors';

type Quest = { id: string; title: string; xpReward: number; completed: boolean };
type ActivityLogItem = { date: string; minutes: number; sessions: number };

type GamificationState = {
  userId: string;
  xp: number;
  streak: number;
  longestStreak: number;
  lastStudyDate: string | null;
  lastDailyLoginDate: string | null;
  totalSessions: number;
  hasCompletedMockTest: boolean;
  quests: Quest[];
  activityLog: ActivityLogItem[];
  badges: string[];
};

type DashboardLayout = { layout: string[] };

type StudyPlan = {
  id: string;
  userId: string;
  subject: string;
  goal: string;
  duration: number;
  dueDate: string;
  completed: boolean;
  progress: number;
  createdAt: string;
  updatedAt: string;
};

type StudyGroup = {
  id: string;
  name: string;
  ownerUserId: string;
  province: string | null;
  inviteCode: string;
  members: string[];
  createdAt: string;
  updatedAt: string;
};

type LeagueProfile = { userId: string; province: string | null };

type MockTestSource = {
  id: string;
  userId: string;
  folder: string;
  title: string;
  notes: string;
  difficulty: 'easy' | 'medium' | 'hard';
  mode: 'mixed' | 'mcq' | 'short';
  generatedJson?: string | null;
  createdAt: string;
  updatedAt: string;
};

type MockTestCompletion = {
  mockTestId: string;
  userId: string;
  scoreJson?: string | null;
  marked: boolean;
  completedAt: string;
};

const DEFAULT_QUESTS: Quest[] = [
  { id: 'q1', title: 'Study for 25 minutes', xpReward: 25, completed: false },
  { id: 'q2', title: "Review yesterday's notes", xpReward: 25, completed: false },
  { id: 'q3', title: "Plan tomorrow's study session", xpReward: 25, completed: false },
  { id: 'q4', title: 'Summarize one lecture', xpReward: 25, completed: false }
];

const DEFAULT_LAYOUT = ['overview', 'xp', 'workspace', 'streak', 'quests'];

const PROVINCES = [
  'Eastern Cape',
  'Free State',
  'Gauteng',
  'KwaZulu-Natal',
  'Limpopo',
  'Mpumalanga',
  'Northern Cape',
  'North West',
  'Western Cape'
];

function safeParse<T>(value: string | null, fallback: T): T {
  if (!value) return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

function normalizeStringArray(raw: unknown, fallback: string[]): string[] {
  if (!Array.isArray(raw)) return fallback;
  return raw.filter((item): item is string => typeof item === 'string' && item.trim().length > 0);
}

function normalizeQuests(raw: unknown): Quest[] {
  const parsed = Array.isArray(raw) ? raw : DEFAULT_QUESTS;
  return parsed.map((quest, index) => ({
    id: typeof (quest as any).id === 'string' ? (quest as any).id : `q${index + 1}`,
    title: typeof (quest as any).title === 'string' ? (quest as any).title : DEFAULT_QUESTS[index]?.title ?? `Quest ${index + 1}`,
    xpReward: Number((quest as any).xpReward ?? 25),
    completed: Boolean((quest as any).completed)
  }));
}

function normalizeActivityLog(raw: unknown): ActivityLogItem[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => ({
      date: typeof (item as any).date === 'string' ? (item as any).date : new Date().toISOString().split('T')[0],
      minutes: Number((item as any).minutes ?? 0),
      sessions: Number((item as any).sessions ?? 0)
    }))
    .filter(item => item.date.length > 0);
}

interface ActivityLogStorage {
  items: ActivityLogItem[];
  serverMeta: { lastSessionAt?: string };
}

function parseActivityLogStorage(json: string | null): ActivityLogStorage {
  if (!json) return { items: [], serverMeta: {} };
  try {
    const parsed = JSON.parse(json);
    if (Array.isArray(parsed)) {
      return { items: normalizeActivityLog(parsed), serverMeta: {} };
    }
    return {
      items: normalizeActivityLog((parsed as any).items ?? []),
      serverMeta: ((parsed as any).serverMeta as { lastSessionAt?: string }) ?? {}
    };
  } catch {
    return { items: [], serverMeta: {} };
  }
}

function currentDay(): string {
  return new Date().toISOString().split('T')[0];
}

function previousDay(): string {
  return new Date(Date.now() - 86400000).toISOString().split('T')[0];
}

// SQL Server DATE/DATETIME columns come back as JS Date objects via mssql.
// Normalize to YYYY-MM-DD so string comparisons work regardless of column type.
function toDateString(value: string | Date | null | undefined): string | null {
  if (!value) return null;
  if (value instanceof Date) return value.toISOString().split('T')[0];
  return (value as string).split('T')[0];
}

function newCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i += 1) {
    code += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return code;
}

async function loadGamificationState(userId: string): Promise<GamificationState> {
  const row = await queryOneDb<{ xp: number; streak: number; longestStreak: number; lastStudyDate: string | null; lastDailyLoginDate: string | null; totalSessions: number; hasCompletedMockTest: boolean; questsJson: string; activityLogJson: string; badgesJson: string }>(
    'SELECT xp, streak, longestStreak, lastStudyDate, lastDailyLoginDate, totalSessions, hasCompletedMockTest, questsJson, activityLogJson, badgesJson FROM UserGamificationState WHERE userId = @userId',
    { userId }
  );

  if (!row) {
    const empty: GamificationState = {
      userId,
      xp: 0,
      streak: 0,
      longestStreak: 0,
      lastStudyDate: null,
      lastDailyLoginDate: null,
      totalSessions: 0,
      hasCompletedMockTest: false,
      quests: DEFAULT_QUESTS,
      activityLog: [],
      badges: []
    };
    await saveGamificationState(empty);
    return empty;
  }

  return {
    userId,
    xp: row.xp ?? 0,
    streak: row.streak ?? 0,
    longestStreak: row.longestStreak ?? 0,
    lastStudyDate: toDateString(row.lastStudyDate),
    lastDailyLoginDate: toDateString(row.lastDailyLoginDate),
    totalSessions: row.totalSessions ?? 0,
    hasCompletedMockTest: Boolean(row.hasCompletedMockTest),
    quests: normalizeQuests(safeParse(row.questsJson, DEFAULT_QUESTS)),
    activityLog: parseActivityLogStorage(row.activityLogJson).items,
    badges: normalizeStringArray(safeParse(row.badgesJson, []), [])
  };
}

async function saveGamificationStateCore(
  state: GamificationState,
  activityLogItems: ActivityLogItem[],
  serverMeta: { lastSessionAt?: string }
): Promise<void> {
  const now = new Date().toISOString();
  const activityLogJson = JSON.stringify({ items: activityLogItems, serverMeta });
  const existing = await queryOneDb<{ userId: string }>('SELECT userId FROM UserGamificationState WHERE userId = @userId', { userId: state.userId });
  const params = {
    userId: state.userId,
    xp: state.xp,
    streak: state.streak,
    longestStreak: state.longestStreak,
    lastStudyDate: state.lastStudyDate || null,
    lastDailyLoginDate: state.lastDailyLoginDate || null,
    totalSessions: state.totalSessions,
    hasCompletedMockTest: state.hasCompletedMockTest ? 1 : 0,
    questsJson: JSON.stringify(state.quests),
    activityLogJson,
    badgesJson: JSON.stringify(state.badges),
    updatedAt: now,
    createdAt: now
  };

  if (existing) {
    await executeDb(
      `UPDATE UserGamificationState
       SET xp = @xp, streak = @streak, longestStreak = @longestStreak, lastStudyDate = @lastStudyDate,
           lastDailyLoginDate = @lastDailyLoginDate, totalSessions = @totalSessions,
           hasCompletedMockTest = @hasCompletedMockTest, questsJson = @questsJson, activityLogJson = @activityLogJson,
           badgesJson = @badgesJson, updatedAt = @updatedAt
       WHERE userId = @userId`,
      params
    );
  } else {
    await executeDb(
      `INSERT INTO UserGamificationState (userId, xp, streak, longestStreak, lastStudyDate, lastDailyLoginDate, totalSessions, hasCompletedMockTest, questsJson, activityLogJson, badgesJson, createdAt, updatedAt)
       VALUES (@userId, @xp, @streak, @longestStreak, @lastStudyDate, @lastDailyLoginDate, @totalSessions, @hasCompletedMockTest, @questsJson, @activityLogJson, @badgesJson, @createdAt, @updatedAt)`,
      params
    );
  }
}

async function saveGamificationState(state: GamificationState): Promise<void> {
  const raw = await queryOneDb<{ activityLogJson: string }>(
    'SELECT activityLogJson FROM UserGamificationState WHERE userId = @userId',
    { userId: state.userId }
  );
  const { serverMeta } = parseActivityLogStorage(raw?.activityLogJson ?? null);
  await saveGamificationStateCore(state, state.activityLog, serverMeta);
}

async function loadDashboardLayout(userId: string): Promise<string[]> {
  const row = await queryOneDb<{ layoutJson: string }>('SELECT layoutJson FROM UserDashboardLayouts WHERE userId = @userId', { userId });
  const layout = safeParse<string[]>(row?.layoutJson ?? null, DEFAULT_LAYOUT);
  return layout.length > 0 ? layout : DEFAULT_LAYOUT;
}

async function saveDashboardLayout(userId: string, layout: string[]): Promise<string[]> {
  const normalized = layout.filter(item => typeof item === 'string' && item.trim().length > 0);
  const now = new Date().toISOString();
  const existing = await queryOneDb<{ userId: string }>('SELECT userId FROM UserDashboardLayouts WHERE userId = @userId', { userId });

  if (existing) {
    await executeDb('UPDATE UserDashboardLayouts SET layoutJson = @layoutJson, updatedAt = @updatedAt WHERE userId = @userId', {
      userId,
      layoutJson: JSON.stringify(normalized),
      updatedAt: now
    });
  } else {
    await executeDb('INSERT INTO UserDashboardLayouts (userId, layoutJson, createdAt, updatedAt) VALUES (@userId, @layoutJson, @createdAt, @updatedAt)', {
      userId,
      layoutJson: JSON.stringify(normalized),
      createdAt: now,
      updatedAt: now
    });
  }

  return normalized.length > 0 ? normalized : DEFAULT_LAYOUT;
}

async function loadLeagueProfile(userId: string): Promise<LeagueProfile> {
  const row = await queryOneDb<{ province: string | null }>('SELECT province FROM LeagueProfiles WHERE userId = @userId', { userId });
  return { userId, province: row?.province ?? null };
}

async function saveLeagueProfile(profile: LeagueProfile): Promise<LeagueProfile> {
  const now = new Date().toISOString();
  const existing = await queryOneDb<{ userId: string }>('SELECT userId FROM LeagueProfiles WHERE userId = @userId', { userId: profile.userId });

  if (existing) {
    await executeDb('UPDATE LeagueProfiles SET province = @province, updatedAt = @updatedAt WHERE userId = @userId', {
      userId: profile.userId,
      province: profile.province,
      updatedAt: now
    });
  } else {
    await executeDb('INSERT INTO LeagueProfiles (userId, province, createdAt, updatedAt) VALUES (@userId, @province, @createdAt, @updatedAt)', {
      userId: profile.userId,
      province: profile.province,
      createdAt: now,
      updatedAt: now
    });
  }

  return profile;
}

async function ensureGlobalLeague(): Promise<string> {
  const row = await queryOneDb<{ id: string }>('SELECT id FROM Leagues WHERE leagueType = @leagueType AND name = @name', {
    leagueType: 'global',
    name: 'Global'
  });

  if (row) return row.id;

  const id = uuidv4();
  const now = new Date().toISOString();
  await executeDb(
    'INSERT INTO Leagues (id, leagueType, name, province, studyGroupId, isActive, createdAt, updatedAt) VALUES (@id, @leagueType, @name, @province, @studyGroupId, 1, @createdAt, @updatedAt)',
    { id, leagueType: 'global', name: 'Global', province: null, studyGroupId: null, createdAt: now, updatedAt: now }
  );
  return id;
}

async function ensureProvinceLeague(province: string): Promise<string> {
  const row = await queryOneDb<{ id: string }>('SELECT id FROM Leagues WHERE leagueType = @leagueType AND province = @province', {
    leagueType: 'provincial',
    province
  });
  if (row) return row.id;

  const id = uuidv4();
  const now = new Date().toISOString();
  await executeDb(
    'INSERT INTO Leagues (id, leagueType, name, province, studyGroupId, isActive, createdAt, updatedAt) VALUES (@id, @leagueType, @name, @province, @studyGroupId, 1, @createdAt, @updatedAt)',
    { id, leagueType: 'provincial', name: `${province} League`, province, studyGroupId: null, createdAt: now, updatedAt: now }
  );
  return id;
}

async function ensureGradeLeague(gradeLevel: number, educationLevel: string): Promise<string> {
  const name = `Grade ${gradeLevel}`;
  const row = await queryOneDb<{ id: string }>(
    'SELECT id FROM Leagues WHERE leagueType = @leagueType AND gradeLevel = @gradeLevel AND educationLevel = @educationLevel',
    { leagueType: 'grade', gradeLevel, educationLevel }
  );
  if (row) return row.id;

  const id = uuidv4();
  const now = new Date().toISOString();
  await executeDb(
    `INSERT INTO Leagues (id, leagueType, name, province, studyGroupId, educationLevel, gradeLevel, isActive, createdAt, updatedAt)
     VALUES (@id, @leagueType, @name, @province, @studyGroupId, @educationLevel, @gradeLevel, 1, @createdAt, @updatedAt)`,
    { id, leagueType: 'grade', name, province: null, studyGroupId: null, educationLevel, gradeLevel, createdAt: now, updatedAt: now }
  );
  return id;
}

async function ensureSubjectLeague(subjectName: string, gradeLevel: number, educationLevel: string): Promise<string> {
  const row = await queryOneDb<{ id: string }>(
    'SELECT id FROM Leagues WHERE leagueType = @leagueType AND subjectName = @subjectName AND gradeLevel = @gradeLevel AND educationLevel = @educationLevel',
    { leagueType: 'subject', subjectName, gradeLevel, educationLevel }
  );
  if (row) return row.id;

  const id = uuidv4();
  const now = new Date().toISOString();
  await executeDb(
    `INSERT INTO Leagues (id, leagueType, name, province, studyGroupId, educationLevel, gradeLevel, subjectName, isActive, createdAt, updatedAt)
     VALUES (@id, @leagueType, @name, @province, @studyGroupId, @educationLevel, @gradeLevel, @subjectName, 1, @createdAt, @updatedAt)`,
    { id, leagueType: 'subject', name: subjectName, province: null, studyGroupId: null, educationLevel, gradeLevel, subjectName, createdAt: now, updatedAt: now }
  );
  return id;
}

async function upsertLeaderboard(leagueId: string, entries: Array<{ userId: string; xp: number; streak: number }>): Promise<void> {
  const now = new Date().toISOString();
  await executeDb('DELETE FROM Leaderboards WHERE leagueId = @leagueId', { leagueId });
  for (let index = 0; index < entries.length; index += 1) {
    const entry = entries[index];
    await executeDb(
      `INSERT INTO Leaderboards (id, leagueId, userId, rank, xp, streak, refreshedAt)
       VALUES (@id, @leagueId, @userId, @rank, @xp, @streak, @refreshedAt)`,
      {
        id: uuidv4(),
        leagueId,
        userId: entry.userId,
        rank: index + 1,
        xp: entry.xp,
        streak: entry.streak,
        refreshedAt: now
      }
    );
  }
}

async function listAllPlayers(): Promise<Array<{ id: string; name: string; email: string; xp: number; streak: number; educationLevel: string | null; gradeLevel: number | null }>> {
  const users = await queryDb<{ id: string; firstName: string; lastName: string; email: string; educationLevel: string | null; gradeLevel: number | null }>('SELECT id, firstName, lastName, email, educationLevel, gradeLevel FROM Users WHERE isActive = 1 ORDER BY createdAt ASC');
  const states = await queryDb<{ userId: string; xp: number; streak: number }>('SELECT userId, xp, streak FROM UserGamificationState');
  const stateMap = new Map(states.map(row => [row.userId, row]));

  return users.map(user => {
    const state = stateMap.get(user.id);
    return {
      id: user.id,
      name: `${user.firstName} ${user.lastName}`.trim(),
      email: user.email,
      xp: state?.xp ?? 0,
      streak: state?.streak ?? 0,
      educationLevel: user.educationLevel ?? null,
      gradeLevel: user.gradeLevel ?? null,
    };
  });
}

async function getLeagueSnapshot(currentUserId: string): Promise<any> {
  const profile = await loadLeagueProfile(currentUserId);
  const allPlayers = await listAllPlayers();

  // Get current user's education info for high school leagues
  const currentUserInfo = await queryOneDb<{ educationLevel: string | null; gradeLevel: number | null }>(
    'SELECT educationLevel, gradeLevel FROM Users WHERE id = @userId',
    { userId: currentUserId }
  );

  const currentEducationLevel = currentUserInfo?.educationLevel ?? null;

  // Global leaderboard: only players with the same education level
  const peersGlobal = allPlayers.filter(p => p.educationLevel === currentEducationLevel);
  const globalLeagueId = await ensureGlobalLeague();
  const globalRows = [...peersGlobal]
    .sort((a, b) => (b.xp !== a.xp ? b.xp - a.xp : b.streak - a.streak))
    .map((player, index) => ({
      userId: player.id,
      username: player.name || player.email,
      xp: player.xp,
      streak: player.streak,
      rank: index + 1
    }));
  await upsertLeaderboard(globalLeagueId, globalRows);

  // Provincial leaderboard: same education level, same province
  let provincialRows: Array<{ userId: string; username: string; xp: number; streak: number; rank: number }> = [];
  if (profile.province) {
    const provincialLeagueId = await ensureProvinceLeague(profile.province);
    provincialRows = [...peersGlobal]
      .sort((a, b) => (b.xp !== a.xp ? b.xp - a.xp : b.streak - a.streak))
      .map((player, index) => ({
        userId: player.id,
        username: player.name || player.email,
        xp: player.xp,
        streak: player.streak,
        rank: index + 1
      }));
    await upsertLeaderboard(provincialLeagueId, provincialRows);
  }

  // Grade-level leaderboard (high school only): same grade
  let gradeRows: Array<{ userId: string; username: string; xp: number; streak: number; rank: number }> = [];
  if (currentUserInfo?.educationLevel === 'high_school' && currentUserInfo.gradeLevel) {
    const gradeLeagueId = await ensureGradeLeague(currentUserInfo.gradeLevel, 'high_school');
    gradeRows = allPlayers
      .filter(p => p.educationLevel === 'high_school' && p.gradeLevel === currentUserInfo.gradeLevel)
      .sort((a, b) => (b.xp !== a.xp ? b.xp - a.xp : b.streak - a.streak))
      .map((player, index) => ({
        userId: player.id,
        username: player.name || player.email,
        xp: player.xp,
        streak: player.streak,
        rank: index + 1
      }));
    await upsertLeaderboard(gradeLeagueId, gradeRows);
  }

  const groups = await queryDb<{ id: string; name: string; ownerUserId: string; province: string | null; inviteCode: string; leagueId: string | null }>(
    `SELECT g.id, g.name, g.ownerUserId, g.province, g.inviteCode, g.leagueId
     FROM StudyGroups g
     INNER JOIN StudyGroupMembers m ON m.groupId = g.id
     WHERE m.userId = @userId
     ORDER BY g.createdAt DESC`,
    { userId: currentUserId }
  );

  const groupLeaderboards = [] as Array<{ id: string; name: string; inviteCode: string; rows: Array<{ userId: string; username: string; xp: number; streak: number; rank: number }> }>;
  for (const group of groups) {
    const members = await queryDb<{ userId: string }>('SELECT userId FROM StudyGroupMembers WHERE groupId = @groupId ORDER BY joinedAt ASC', { groupId: group.id });
    const rows = members
      .map(member => {
        const player = allPlayers.find(candidate => candidate.id === member.userId);
        return player ? { userId: player.id, username: player.name || player.email, xp: player.xp, streak: player.streak } : null;
      })
      .filter((row): row is { userId: string; username: string; xp: number; streak: number } => Boolean(row))
      .sort((a, b) => (b.xp !== a.xp ? b.xp - a.xp : b.streak - a.streak))
      .map((row, index) => ({ ...row, rank: index + 1 }));

    if (group.leagueId) {
      await upsertLeaderboard(group.leagueId, rows);
    }

    groupLeaderboards.push({ id: group.id, name: group.name, inviteCode: group.inviteCode, rows });
  }

  const currentUser = allPlayers.find(player => player.id === currentUserId);

  return {
    profile,
    currentUser: currentUser || { id: currentUserId, name: 'Student', email: '', xp: 0, streak: 0 },
    globalRows,
    provincialRows,
    gradeRows,
    groupLeaderboards,
    provinces: PROVINCES,
    leaderboardSeeded: true
  };
}

async function listStudyPlans(userId: string): Promise<StudyPlan[]> {
  return queryDb<StudyPlan>(
    `SELECT id, userId, subject, goal, duration, dueDate, completed, progress, createdAt, updatedAt
     FROM StudyPlans
     WHERE userId = @userId
     ORDER BY dueDate ASC, updatedAt DESC`,
    { userId }
  );
}

async function upsertStudyPlan(userId: string, input: Partial<StudyPlan> & { subject: string; goal: string; duration?: number; dueDate: string; id?: string }): Promise<StudyPlan> {
  const now = new Date().toISOString();
  const id = input.id || uuidv4();
  const existing = await queryOneDb<{ id: string }>('SELECT id FROM StudyPlans WHERE id = @id AND userId = @userId', { id, userId });
  const payload = {
    id,
    userId,
    subject: input.subject.trim(),
    goal: input.goal.trim(),
    duration: input.duration ?? 30,
    dueDate: input.dueDate,
    completed: input.completed ? 1 : 0,
    progress: input.progress ?? 0,
    createdAt: now,
    updatedAt: now
  };

  if (existing) {
    await executeDb(
      `UPDATE StudyPlans
       SET subject = @subject, goal = @goal, duration = @duration, dueDate = @dueDate, completed = @completed, progress = @progress, updatedAt = @updatedAt
       WHERE id = @id AND userId = @userId`,
      payload
    );
  } else {
    await executeDb(
      `INSERT INTO StudyPlans (id, userId, subject, goal, duration, dueDate, completed, progress, createdAt, updatedAt)
       VALUES (@id, @userId, @subject, @goal, @duration, @dueDate, @completed, @progress, @createdAt, @updatedAt)`,
      payload
    );
  }

  const saved = await queryOneDb<StudyPlan>('SELECT id, userId, subject, goal, duration, dueDate, completed, progress, createdAt, updatedAt FROM StudyPlans WHERE id = @id AND userId = @userId', {
    id,
    userId
  });
  if (!saved) {
    throw new ValidationError('Failed to save study plan');
  }
  return saved;
}

async function deleteStudyPlan(userId: string, id: string): Promise<void> {
  await executeDb('DELETE FROM StudyPlans WHERE id = @id AND userId = @userId', { id, userId });
}

async function listMockTests(userId: string): Promise<{ sources: MockTestSource[]; completions: MockTestCompletion[] }> {
  const sources = await queryDb<MockTestSource>(
    `SELECT id, userId, folder, title, notes, difficulty, mode, generatedJson, createdAt, updatedAt
     FROM MockTests
     WHERE userId = @userId
     ORDER BY updatedAt DESC`,
    { userId }
  );
  const completions = await queryDb<MockTestCompletion>(
    `SELECT mockTestId, userId, scoreJson, marked, completedAt
     FROM MockTestCompletions
     WHERE userId = @userId
     ORDER BY completedAt DESC`,
    { userId }
  );
  return { sources, completions };
}

async function upsertMockTest(userId: string, input: Partial<MockTestSource> & { folder: string; title: string; notes: string; difficulty: 'easy' | 'medium' | 'hard'; mode: 'mixed' | 'mcq' | 'short' }): Promise<MockTestSource> {
  const now = new Date().toISOString();
  const id = input.id || uuidv4();
  const existing = await queryOneDb<{ id: string }>('SELECT id FROM MockTests WHERE id = @id AND userId = @userId', { id, userId });
  const payload = {
    id,
    userId,
    folder: input.folder.trim(),
    title: input.title.trim(),
    notes: input.notes,
    difficulty: input.difficulty,
    mode: input.mode,
    generatedJson: input.generatedJson || null,
    createdAt: now,
    updatedAt: now
  };

  if (existing) {
    await executeDb(
      `UPDATE MockTests
       SET folder = @folder, title = @title, notes = @notes, difficulty = @difficulty, mode = @mode, generatedJson = @generatedJson, updatedAt = @updatedAt
       WHERE id = @id AND userId = @userId`,
      payload
    );
  } else {
    await executeDb(
      `INSERT INTO MockTests (id, userId, folder, title, notes, difficulty, mode, generatedJson, createdAt, updatedAt)
       VALUES (@id, @userId, @folder, @title, @notes, @difficulty, @mode, @generatedJson, @createdAt, @updatedAt)`,
      payload
    );
  }

  const saved = await queryOneDb<MockTestSource>('SELECT id, userId, folder, title, notes, difficulty, mode, generatedJson, createdAt, updatedAt FROM MockTests WHERE id = @id AND userId = @userId', {
    id,
    userId
  });
  if (!saved) {
    throw new ValidationError('Failed to save mock test');
  }
  return saved;
}

async function deleteMockTest(userId: string, id: string): Promise<void> {
  await executeDb('DELETE FROM MockTests WHERE id = @id AND userId = @userId', { id, userId });
}

async function markMockTestComplete(userId: string, mockTestId: string, scoreJson: string | null, marked: boolean): Promise<MockTestCompletion> {
  const now = new Date().toISOString();
  const existing = await queryOneDb<{ mockTestId: string }>('SELECT mockTestId FROM MockTestCompletions WHERE mockTestId = @mockTestId AND userId = @userId', { mockTestId, userId });
  const payload = {
    mockTestId,
    userId,
    scoreJson,
    marked: marked ? 1 : 0,
    completedAt: now
  };

  if (existing) {
    await executeDb(
      `UPDATE MockTestCompletions
       SET scoreJson = @scoreJson, marked = @marked, completedAt = @completedAt
       WHERE mockTestId = @mockTestId AND userId = @userId`,
      payload
    );
  } else {
    await executeDb(
      `INSERT INTO MockTestCompletions (id, mockTestId, userId, scoreJson, marked, completedAt)
       VALUES (@id, @mockTestId, @userId, @scoreJson, @marked, @completedAt)`,
      { id: uuidv4(), ...payload }
    );
  }

  return { mockTestId, userId, scoreJson, marked, completedAt: now };
}

async function createStudyGroup(userId: string, input: { name: string; province?: string | null }): Promise<StudyGroup> {
  const groupId = uuidv4();
  const leagueId = uuidv4();
  const inviteCode = newCode();
  const now = new Date().toISOString();

  await executeDb(
    `INSERT INTO StudyGroups (id, name, ownerUserId, province, inviteCode, leagueId, createdAt, updatedAt)
     VALUES (@id, @name, @ownerUserId, @province, @inviteCode, @leagueId, @createdAt, @updatedAt)`,
    {
      id: groupId,
      name: input.name.trim(),
      ownerUserId: userId,
      province: input.province || null,
      inviteCode,
      leagueId,
      createdAt: now,
      updatedAt: now
    }
  );

  await executeDb(
    `INSERT INTO StudyGroupMembers (id, groupId, userId, role, joinedAt)
     VALUES (@id, @groupId, @userId, @role, @joinedAt)`,
    { id: uuidv4(), groupId, userId, role: 'owner', joinedAt: now }
  );

  await executeDb(
    `INSERT INTO StudyGroupInvites (id, groupId, inviteCode, createdByUserId, expiresAt, createdAt)
     VALUES (@id, @groupId, @inviteCode, @createdByUserId, @expiresAt, @createdAt)`,
    { id: uuidv4(), groupId, inviteCode, createdByUserId: userId, expiresAt: null, createdAt: now }
  );

  await executeDb(
    `INSERT INTO Leagues (id, leagueType, name, province, studyGroupId, isActive, createdAt, updatedAt)
     VALUES (@id, @leagueType, @name, @province, @studyGroupId, 1, @createdAt, @updatedAt)`,
    {
      id: leagueId,
      leagueType: 'group',
      name: input.name.trim(),
      province: input.province || null,
      studyGroupId: groupId,
      createdAt: now,
      updatedAt: now
    }
  );

  await executeDb(
    `INSERT INTO LeagueMembers (id, leagueId, userId, joinedAt)
     VALUES (@id, @leagueId, @userId, @joinedAt)`,
    { id: uuidv4(), leagueId, userId, joinedAt: now }
  );

  return {
    id: groupId,
    name: input.name.trim(),
    ownerUserId: userId,
    province: input.province || null,
    inviteCode,
    members: [userId],
    createdAt: now,
    updatedAt: now
  };
}

async function joinStudyGroupByCode(userId: string, inviteCode: string): Promise<StudyGroup> {
  const code = inviteCode.trim().toUpperCase();
  const group = await queryOneDb<{ id: string; name: string; ownerUserId: string; province: string | null; inviteCode: string; leagueId: string | null }>(
    'SELECT id, name, ownerUserId, province, inviteCode, leagueId FROM StudyGroups WHERE inviteCode = @inviteCode',
    { inviteCode: code }
  );

  if (!group) {
    throw new ValidationError('Invite code not found');
  }

  const now = new Date().toISOString();
  const alreadyMember = await queryOneDb<{ id: string }>('SELECT id FROM StudyGroupMembers WHERE groupId = @groupId AND userId = @userId', {
    groupId: group.id,
    userId
  });

  if (!alreadyMember) {
    await executeDb(
      `INSERT INTO StudyGroupMembers (id, groupId, userId, role, joinedAt)
       VALUES (@id, @groupId, @userId, @role, @joinedAt)`,
      { id: uuidv4(), groupId: group.id, userId, role: 'member', joinedAt: now }
    );
  }

  if (group.leagueId) {
    const alreadyInLeague = await queryOneDb<{ id: string }>('SELECT id FROM LeagueMembers WHERE leagueId = @leagueId AND userId = @userId', {
      leagueId: group.leagueId,
      userId
    });
    if (!alreadyInLeague) {
      await executeDb(
        `INSERT INTO LeagueMembers (id, leagueId, userId, joinedAt)
         VALUES (@id, @leagueId, @userId, @joinedAt)`,
        { id: uuidv4(), leagueId: group.leagueId, userId, joinedAt: now }
      );
    }
  }

  const members = await queryDb<{ userId: string }>('SELECT userId FROM StudyGroupMembers WHERE groupId = @groupId ORDER BY joinedAt ASC', { groupId: group.id });
  return {
    id: group.id,
    name: group.name,
    ownerUserId: group.ownerUserId,
    province: group.province,
    inviteCode: group.inviteCode,
    members: members.map(member => member.userId),
    createdAt: now,
    updatedAt: now
  };
}

async function listStudyGroupsForUser(userId: string): Promise<StudyGroup[]> {
  const groups = await queryDb<{ id: string; name: string; ownerUserId: string; province: string | null; inviteCode: string }>(
    `SELECT g.id, g.name, g.ownerUserId, g.province, g.inviteCode
     FROM StudyGroups g
     INNER JOIN StudyGroupMembers m ON m.groupId = g.id
     WHERE m.userId = @userId
     ORDER BY g.createdAt DESC`,
    { userId }
  );

  const result: StudyGroup[] = [];
  for (const group of groups) {
    const members = await queryDb<{ userId: string }>('SELECT userId FROM StudyGroupMembers WHERE groupId = @groupId ORDER BY joinedAt ASC', { groupId: group.id });
    result.push({
      id: group.id,
      name: group.name,
      ownerUserId: group.ownerUserId,
      province: group.province,
      inviteCode: group.inviteCode,
      members: members.map(member => member.userId),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    });
  }
  return result;
}

async function gamificationStateHandler(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
  try {
    const { userId } = authenticateRequest(request);

    if (request.method === 'GET') {
      const state = await loadGamificationState(userId);
      return { status: 200, jsonBody: { success: true, data: state } };
    }

    if (request.method !== 'PUT') {
      throw new ValidationError('Unsupported method');
    }

    const body = (await request.json()) as Partial<GamificationState>;
    const current = await loadGamificationState(userId);
    // XP, streak, and session counters are server-authoritative.
    // Only cosmetic/display fields are accepted from the client.
    const next: GamificationState = {
      userId,
      xp: current.xp,
      streak: current.streak,
      longestStreak: current.longestStreak,
      lastStudyDate: current.lastStudyDate,
      lastDailyLoginDate: current.lastDailyLoginDate,
      totalSessions: current.totalSessions,
      hasCompletedMockTest: Boolean(body.hasCompletedMockTest ?? current.hasCompletedMockTest),
      quests: normalizeQuests(body.quests ?? current.quests),
      activityLog: normalizeActivityLog(body.activityLog ?? current.activityLog),
      badges: normalizeStringArray(body.badges ?? current.badges, current.badges)
    };

    await saveGamificationState(next);
    return { status: 200, jsonBody: { success: true, data: next } };
  } catch (error) {
    Logger.error(context, 'gamification/state failed', error);
    const { statusCode, body } = handleError(error);
    return { status: statusCode, jsonBody: body };
  }
}

async function dashboardLayoutHandler(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
  try {
    const { userId } = authenticateRequest(request);

    if (request.method === 'GET') {
      const layout = await loadDashboardLayout(userId);
      return { status: 200, jsonBody: { success: true, data: { layout } } };
    }

    if (request.method !== 'PUT') {
      throw new ValidationError('Unsupported method');
    }

    const body = (await request.json()) as DashboardLayout;
    if (!Array.isArray(body.layout)) {
      throw new ValidationError('layout must be an array');
    }

    const layout = await saveDashboardLayout(userId, body.layout);
    return { status: 200, jsonBody: { success: true, data: { layout } } };
  } catch (error) {
    Logger.error(context, 'dashboard/layout failed', error);
    const { statusCode, body } = handleError(error);
    return { status: statusCode, jsonBody: body };
  }
}

async function studyPlansHandler(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
  try {
    const { userId } = authenticateRequest(request);

    if (request.method === 'GET') {
      const plans = await listStudyPlans(userId);
      return { status: 200, jsonBody: { success: true, data: plans } };
    }

    if (request.method === 'POST') {
      const body = (await request.json()) as Partial<StudyPlan> & { subject: string; goal: string; duration?: number; dueDate: string; id?: string };
      const saved = await upsertStudyPlan(userId, body);
      return { status: 200, jsonBody: { success: true, data: saved } };
    }

    if (request.method === 'PUT') {
      const body = (await request.json()) as Partial<StudyPlan> & { id: string };
      if (!body.id) throw new ValidationError('Plan id is required');
      const saved = await upsertStudyPlan(userId, { ...body, subject: body.subject || '', goal: body.goal || '', dueDate: body.dueDate || currentDay() } as any);
      return { status: 200, jsonBody: { success: true, data: saved } };
    }

    if (request.method === 'DELETE') {
      const body = (await request.json()) as { id: string };
      if (!body.id) throw new ValidationError('Plan id is required');
      await deleteStudyPlan(userId, body.id);
      return { status: 200, jsonBody: { success: true, data: { message: 'Study plan deleted' } } };
    }

    throw new ValidationError('Unsupported method');
  } catch (error) {
    Logger.error(context, 'study-plans failed', error);
    const { statusCode, body } = handleError(error);
    return { status: statusCode, jsonBody: body };
  }
}

async function leaguesHandler(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
  try {
    const { userId } = authenticateRequest(request);

    if (request.method === 'GET') {
      const snapshot = await getLeagueSnapshot(userId);
      return { status: 200, jsonBody: { success: true, data: snapshot } };
    }

    if (request.method !== 'PUT') {
      throw new ValidationError('Unsupported method');
    }

    const body = (await request.json()) as { province?: string | null };
    const profile = await saveLeagueProfile({ userId, province: body.province || null });
    const snapshot = await getLeagueSnapshot(userId);
    return { status: 200, jsonBody: { success: true, data: { ...snapshot, profile } } };
  } catch (error) {
    Logger.error(context, 'leagues failed', error);
    const { statusCode, body } = handleError(error);
    return { status: statusCode, jsonBody: body };
  }
}

async function studyGroupsHandler(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
  try {
    const { userId } = authenticateRequest(request);

    if (request.method === 'GET') {
      const groups = await listStudyGroupsForUser(userId);
      return { status: 200, jsonBody: { success: true, data: groups } };
    }

    if (request.method === 'POST') {
      const body = (await request.json()) as { name: string; province?: string | null };
      if (!body.name?.trim()) throw new ValidationError('Group name is required');
      const group = await createStudyGroup(userId, { name: body.name, province: body.province ?? null });
      return { status: 201, jsonBody: { success: true, data: group } };
    }

    throw new ValidationError('Unsupported method');
  } catch (error) {
    Logger.error(context, 'study-groups failed', error);
    const { statusCode, body } = handleError(error);
    return { status: statusCode, jsonBody: body };
  }
}

async function studyGroupJoinHandler(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
  try {
    const { userId } = authenticateRequest(request);
    const body = (await request.json()) as { inviteCode: string };
    if (!body.inviteCode?.trim()) throw new ValidationError('Invite code is required');
    const group = await joinStudyGroupByCode(userId, body.inviteCode);
    return { status: 200, jsonBody: { success: true, data: group } };
  } catch (error) {
    Logger.error(context, 'study-groups/join failed', error);
    const { statusCode, body } = handleError(error);
    return { status: statusCode, jsonBody: body };
  }
}

async function mockTestsHandler(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
  try {
    const { userId } = authenticateRequest(request);

    if (request.method === 'GET') {
      const state = await listMockTests(userId);
      return { status: 200, jsonBody: { success: true, data: state } };
    }

    if (request.method === 'POST') {
      const body = (await request.json()) as any;
      if (body.marked !== undefined) {
        const completion = await markMockTestComplete(userId, body.id || '', body.generatedJson || null, Boolean(body.marked));
        return { status: 200, jsonBody: { success: true, data: completion } };
      }
      const saved = await upsertMockTest(userId, body as any);
      return { status: 200, jsonBody: { success: true, data: saved } };
    }

    if (request.method === 'DELETE') {
      const body = (await request.json()) as { id: string };
      if (!body.id) throw new ValidationError('Mock test id is required');
      await deleteMockTest(userId, body.id);
      return { status: 200, jsonBody: { success: true, data: { message: 'Mock test deleted' } } };
    }

    throw new ValidationError('Unsupported method');
  } catch (error) {
    Logger.error(context, 'mock-tests failed', error);
    const { statusCode, body } = handleError(error);
    return { status: statusCode, jsonBody: body };
  }
}

const SESSION_COOLDOWN_MS = 20 * 60 * 1000; // 20-minute Pomodoro cooldown

async function xpAwardHandler(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
  try {
    const { userId } = authenticateRequest(request);
    const body = (await request.json()) as { activity: string; questId?: string };

    const validActivities = ['study_session', 'daily_login', 'quest'] as const;
    type XpActivity = typeof validActivities[number];
    if (!validActivities.includes(body.activity as XpActivity)) {
      throw new ValidationError('Invalid activity');
    }
    const activity = body.activity as XpActivity;
    const today = currentDay();
    const now = new Date().toISOString();

    const state = await loadGamificationState(userId);
    const raw = await queryOneDb<{ activityLogJson: string }>(
      'SELECT activityLogJson FROM UserGamificationState WHERE userId = @userId',
      { userId }
    );
    const logStorage = parseActivityLogStorage(raw?.activityLogJson ?? null);
    const newServerMeta = { ...logStorage.serverMeta };
    const newLogItems = [...logStorage.items];

    let xpToAdd = 0;
    let newStreak = state.streak;
    let newLongestStreak = state.longestStreak;
    let newLastStudyDate = state.lastStudyDate;
    let newLastDailyLoginDate = state.lastDailyLoginDate;
    let newTotalSessions = state.totalSessions;
    let newQuests = state.quests;

    if (activity === 'daily_login') {
      if (state.lastDailyLoginDate === today) {
        return { status: 200, jsonBody: { success: true, data: { xp: state.xp, streak: state.streak, alreadyAwarded: true } } };
      }
      xpToAdd = 20;
      const wasYesterday = state.lastDailyLoginDate === previousDay();
      newStreak = wasYesterday ? state.streak + 1 : 1;
      newLongestStreak = Math.max(state.longestStreak, newStreak);
      newLastDailyLoginDate = today;

    } else if (activity === 'study_session') {
      const lastSessionAt = newServerMeta.lastSessionAt;
      if (lastSessionAt) {
        const msSince = Date.now() - new Date(lastSessionAt).getTime();
        if (msSince < SESSION_COOLDOWN_MS) {
          return {
            status: 429,
            jsonBody: { success: false, error: 'Session cooldown active', waitMs: SESSION_COOLDOWN_MS - msSince }
          };
        }
      }
      xpToAdd = 50;
      newServerMeta.lastSessionAt = now;
      newTotalSessions = state.totalSessions + 1;
      const isNewDay = state.lastStudyDate !== today;
      const wasYesterday = state.lastStudyDate === previousDay();
      if (isNewDay) {
        newStreak = (wasYesterday || state.streak === 0) ? state.streak + 1 : 1;
        newLongestStreak = Math.max(state.longestStreak, newStreak);
        newLastStudyDate = today;
      }
      const existingIdx = newLogItems.findIndex(a => a.date === today);
      if (existingIdx >= 0) {
        newLogItems[existingIdx] = {
          ...newLogItems[existingIdx],
          minutes: newLogItems[existingIdx].minutes + 25,
          sessions: newLogItems[existingIdx].sessions + 1
        };
      } else {
        newLogItems.push({ date: today, minutes: 25, sessions: 1 });
      }

    } else if (activity === 'quest') {
      if (!body.questId) throw new ValidationError('questId is required for quest activity');
      const quest = state.quests.find(q => q.id === body.questId);
      if (!quest || quest.completed) {
        return { status: 200, jsonBody: { success: true, data: { xp: state.xp, alreadyAwarded: true } } };
      }
      xpToAdd = quest.xpReward;
      newQuests = state.quests.map(q => q.id === body.questId ? { ...q, completed: true } : q);
    }

    const nextState: GamificationState = {
      ...state,
      xp: state.xp + xpToAdd,
      streak: newStreak,
      longestStreak: newLongestStreak,
      lastStudyDate: newLastStudyDate,
      lastDailyLoginDate: newLastDailyLoginDate,
      totalSessions: newTotalSessions,
      quests: newQuests,
      activityLog: newLogItems,
    };

    await saveGamificationStateCore(nextState, newLogItems, newServerMeta);

    Logger.info(context, `xpAward: +${xpToAdd} for ${activity}`, { userId });

    return {
      status: 200,
      jsonBody: {
        success: true,
        data: {
          xp: nextState.xp,
          streak: nextState.streak,
          longestStreak: nextState.longestStreak,
          lastStudyDate: nextState.lastStudyDate,
          lastDailyLoginDate: nextState.lastDailyLoginDate,
          totalSessions: nextState.totalSessions,
          xpAwarded: xpToAdd,
          activityLog: newLogItems,
          quests: nextState.quests,
        }
      }
    };
  } catch (error) {
    Logger.error(context, 'xpAward failed', error);
    const { statusCode, body } = handleError(error);
    return { status: statusCode, jsonBody: body };
  }
}

app.http('xpAward', {
  methods: ['POST'],
  authLevel: 'anonymous',
  handler: xpAwardHandler,
  route: 'gamification/xp/award'
});

app.http('gamificationState', {
  methods: ['GET', 'PUT'],
  authLevel: 'anonymous',
  handler: gamificationStateHandler,
  route: 'gamification/state'
});

app.http('dashboardLayout', {
  methods: ['GET', 'PUT'],
  authLevel: 'anonymous',
  handler: dashboardLayoutHandler,
  route: 'dashboard/layout'
});

app.http('studyPlans', {
  methods: ['GET', 'POST', 'PUT', 'DELETE'],
  authLevel: 'anonymous',
  handler: studyPlansHandler,
  route: 'study-plans'
});

app.http('leagues', {
  methods: ['GET', 'PUT'],
  authLevel: 'anonymous',
  handler: leaguesHandler,
  route: 'leagues'
});

app.http('studyGroups', {
  methods: ['GET', 'POST'],
  authLevel: 'anonymous',
  handler: studyGroupsHandler,
  route: 'study-groups'
});

app.http('studyGroupJoin', {
  methods: ['POST'],
  authLevel: 'anonymous',
  handler: studyGroupJoinHandler,
  route: 'study-groups/join'
});

app.http('mockTests', {
  methods: ['GET', 'POST', 'DELETE'],
  authLevel: 'anonymous',
  handler: mockTestsHandler,
  route: 'mock-tests'
});
