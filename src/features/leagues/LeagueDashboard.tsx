import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Separator } from '@/components/ui/separator';
import { useEffect, useState } from 'react';
import { getLeagueSnapshot, saveLeagueProfile, LeagueSnapshotRow } from '@/features/persistence/persistenceApi';
import { useAuth } from '@/contexts/AuthContext';

const BADGE_LABELS: Record<string, string> = {
  first_win: 'First Win',
  consistent_learner: 'Consistent Learner',
  test_starter: 'Test Starter',
  grade_climber: 'Grade Climber',
  target_crusher: 'Target Crusher',
};

const PROVINCES = [
  'Eastern Cape',
  'Free State',
  'Gauteng',
  'KwaZulu-Natal',
  'Limpopo',
  'Mpumalanga',
  'Northern Cape',
  'North West',
  'Western Cape',
];

function LeaderboardTable({ rows }: { rows: LeagueSnapshotRow[] }) {
  return (
    <>
      {/* Mobile card list */}
      <div className="sm:hidden space-y-2">
        {rows.map(r => (
          <div key={r.userId} className="flex items-center gap-3 py-2.5 border-b border-border last:border-0">
            <span className="text-muted-foreground text-sm w-7 shrink-0">#{r.rank}</span>
            <div className="flex-1 min-w-0">
              <p className="text-foreground font-medium text-sm truncate">{r.username}</p>
              <p className="text-xs text-muted-foreground">{r.xp} XP · {r.streak} day streak</p>
            </div>
            <Badge variant="secondary" className="shrink-0">{r.tier}</Badge>
          </div>
        ))}
      </div>
      {/* Desktop table */}
      <div className="hidden sm:block overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-muted-foreground">
              <th className="py-2 pr-3">Rank</th>
              <th className="py-2 pr-3">User</th>
              <th className="py-2 pr-3">Tier</th>
              <th className="py-2 pr-3">XP</th>
              <th className="py-2 pr-3">Streak</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(r => (
              <tr key={r.userId} className="border-t border-border">
                <td className="py-2 pr-3">#{r.rank}</td>
                <td className="py-2 pr-3 text-foreground font-medium">{r.username}</td>
                <td className="py-2 pr-3"><Badge variant="secondary">{r.tier}</Badge></td>
                <td className="py-2 pr-3">{r.xp}</td>
                <td className="py-2 pr-3">{r.streak}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

export default function LeagueDashboard({ currentUserId, currentUserName, currentUserXp, onCreateGroupClick, onJoinGroupClick }: {
  currentUserId: string;
  currentUserName: string;
  currentUserXp: number;
  onCreateGroupClick?: () => void;
  onJoinGroupClick?: () => void;
}) {
  const { user } = useAuth();
  const isHighSchool = user?.educationLevel === 'high_school';
  const gradeLevel = user?.gradeLevel;

  const [snapshot, setSnapshot] = useState<Awaited<ReturnType<typeof getLeagueSnapshot>>>(null);
  const [savingProvince, setSavingProvince] = useState(false);

  useEffect(() => {
    const load = async () => {
      const data = await getLeagueSnapshot();
      setSnapshot(data);
    };

    void load();
  }, [currentUserId]);

  const leagueProfile = snapshot?.profile ?? { userId: currentUserId, province: null };
  const globalRows = snapshot?.globalRows ?? [];
  const provincialRows = snapshot?.provincialRows ?? [];
  const gradeRows = snapshot?.gradeRows ?? [];
  const groupLeaderboards = snapshot?.groupLeaderboards ?? [];
  const gamification = { loginStreak: snapshot?.currentUser.streak ?? 0, badges: [] as string[] };

  const setProvince = async (province: string) => {
    setSavingProvince(true);
    try {
      const next = await saveLeagueProfile(province || null);
      if (next) {
        const refreshed = await getLeagueSnapshot();
        setSnapshot(refreshed);
      }
    } finally {
      setSavingProvince(false);
    }
  };

  return (
    <div className="space-y-6">
      <Card className="p-5">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-sm text-muted-foreground">Your leagues status</p>
            <p className="text-foreground" style={{ fontSize: '18px', fontWeight: 600 }}>
              {snapshot?.currentUser.name || currentUserName} · {snapshot?.currentUser.xp ?? currentUserXp} XP
            </p>
            <p className="text-sm text-muted-foreground">
              Login streak: <span className="text-foreground font-medium">{gamification.loginStreak}</span>
            </p>
            {gamification.badges.length ? (
              <div className="flex flex-wrap gap-2 mt-3">
                {gamification.badges.map(b => (
                  <Badge key={b} variant="secondary">{BADGE_LABELS[b] ?? b}</Badge>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground mt-2">No badges yet — earn XP to unlock your first.</p>
            )}
          </div>
          <div className="flex flex-col sm:flex-row gap-3">
            <Button onClick={() => onCreateGroupClick?.()}>Create Study Group</Button>
            <Button variant="secondary" onClick={() => onJoinGroupClick?.()}>Join via Invite Code</Button>
          </div>
        </div>
      </Card>

      <Card className="p-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <p className="text-sm font-medium text-foreground">Province</p>
            <p className="text-sm text-muted-foreground">Choose your province to join the provincial leaderboard.</p>
          </div>
          <select
            className="w-full sm:max-w-xs rounded-md border border-border bg-background px-3 py-2 text-sm"
            value={leagueProfile.province ?? ''}
            onChange={(e) => void setProvince(e.target.value)}
            disabled={savingProvince}
          >
            <option value="">Select province…</option>
            {PROVINCES.map(p => <option key={p} value={p}>{p}</option>)}
          </select>
        </div>
      </Card>

      <Card className="p-5">
        <Tabs defaultValue="global">
          <TabsList>
            <TabsTrigger value="global">{isHighSchool ? ‘National’ : ‘Global’}</TabsTrigger>
            <TabsTrigger value="provincial">Provincial</TabsTrigger>
            {isHighSchool && <TabsTrigger value="grade">Grade {gradeLevel}</TabsTrigger>}
            <TabsTrigger value="groups">Groups</TabsTrigger>
          </TabsList>

          <TabsContent value="global">
            <div className="mt-4">
              {globalRows.length === 0 ? (
                <p className="text-sm text-muted-foreground">No {isHighSchool ? ‘high school’ : ‘university’} students on the leaderboard yet.</p>
              ) : (
                <LeaderboardTable rows={globalRows} />
              )}
            </div>
          </TabsContent>

          <TabsContent value="provincial">
            <div className="mt-4">
              {!leagueProfile.province ? (
                <p className="text-sm text-muted-foreground">Select a province above to view the provincial leaderboard.</p>
              ) : provincialRows.length === 0 ? (
                <p className="text-sm text-muted-foreground">No {isHighSchool ? ‘high school’ : ‘university’} students found in {leagueProfile.province} yet.</p>
              ) : (
                <LeaderboardTable rows={provincialRows} />
              )}
            </div>
          </TabsContent>

          {isHighSchool && (
            <TabsContent value="grade">
              <div className="mt-4">
                {gradeRows.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No other Grade {gradeLevel} students on the leaderboard yet.</p>
                ) : (
                  <LeaderboardTable rows={gradeRows} />
                )}
              </div>
            </TabsContent>
          )}

          <TabsContent value="groups">
            <div className="mt-4 space-y-6">
              {groupLeaderboards.length === 0 ? (
                <p className="text-sm text-muted-foreground">You haven’t joined any groups yet.</p>
              ) : (
                groupLeaderboards.map(g => (
                  <div key={g.id}>
                    <div className="flex items-center justify-between gap-4">
                      <div>
                        <p className="text-foreground font-medium">{g.name}</p>
                        <p className="text-xs text-muted-foreground">Invite code: <span className="text-foreground font-medium">{g.inviteCode}</span></p>
                      </div>
                      <Badge variant="secondary">Group</Badge>
                    </div>
                    <Separator className="my-3" />
                    <LeaderboardTable rows={g.rows} />
                  </div>
                ))
              )}
            </div>
          </TabsContent>
        </Tabs>
      </Card>
    </div>
  );
}
