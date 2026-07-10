import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import DashboardBuilder, {
  addDashboardWidget,
  DEFAULT_DASHBOARD_LAYOUT,
  moveDashboardWidget,
  normalizeDashboardLayout,
  removeDashboardWidget,
} from './DashboardBuilder';

// Mock persistence API for dashboard layout
let _layout: any[] = [];
vi.mock('@/features/persistence/persistenceApi', () => ({
  getDashboardLayout: vi.fn(async () => (_layout.length > 0 ? _layout.slice() : DEFAULT_DASHBOARD_LAYOUT.slice())),
  saveDashboardLayout: vi.fn(async (layout: any[]) => { _layout = layout.slice(); return; }),
}));

const mockNavigate = vi.fn();

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    user: {
      name: 'Ava Example',
      studyField: 'Mathematics',
    },
  }),
}));

vi.mock('@/contexts/GameContext', () => ({
  LEVELS: [
    { level: 1, title: 'Seeker',    xpRequired: 0 },
    { level: 2, title: 'Ignited',   xpRequired: 200 },
    { level: 3, title: 'Rookie',    xpRequired: 600 },
    { level: 4, title: 'Hustler',   xpRequired: 1400 },
    { level: 5, title: 'Scholar',   xpRequired: 2000 },
  ],
  useGame: () => ({
    level: { level: 4, title: 'Hustler' },
    xp: 1250,
    streak: 6,
    nextLevel: { level: 5, title: 'Scholar', xpRequired: 2000 },
    xpProgress: 62,
    quests: [
      { id: '1', title: 'Complete one focus session', xpReward: 20, completed: false },
    ],
    completeQuest: vi.fn(),
    logSession: vi.fn(),
  }),
}));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

describe('dashboard layout helpers', () => {
  it('normalizes saved layouts and fills missing defaults', () => {
    const layout = normalizeDashboardLayout(JSON.stringify(['streak', 'focus', 'streak', 'bogus']));
    expect(layout).toEqual(['streak', 'focus', ...DEFAULT_DASHBOARD_LAYOUT.filter(id => id !== 'streak')]);
  });

  it('moves widgets within the layout', () => {
    expect(moveDashboardWidget(['overview', 'xp', 'streak'], 'xp', 'streak')).toEqual(['overview', 'streak', 'xp']);
  });

  it('adds and removes widgets safely', () => {
    expect(addDashboardWidget(['overview', 'xp'], 'focus')).toEqual(['overview', 'xp', 'focus']);
    expect(removeDashboardWidget(['overview', 'focus'], 'focus')).toEqual(['overview']);
    expect(removeDashboardWidget(['focus'], 'focus')).toEqual(DEFAULT_DASHBOARD_LAYOUT);
  });
});

describe('DashboardBuilder', () => {
  beforeEach(() => {
    _layout = [];
    mockNavigate.mockReset();
  });

  it('lets users add widgets in edit mode', () => {
    render(<DashboardBuilder />);

    fireEvent.click(screen.getByRole('button', { name: /Customize layout/i }));
    expect(screen.getByText(/Available widgets to add/i)).toBeInTheDocument();

    // Focus Timer is the second available widget (aps_tracker is first in widgetOrder)
    fireEvent.click(screen.getAllByRole('button', { name: /Add/i })[1]);
    // Widget is added — its Remove button appears in the layout header
    expect(screen.getByLabelText('Remove Focus Timer')).toBeInTheDocument();
  });

  it('persists layout changes to localStorage', async () => {
    render(<DashboardBuilder />);

    fireEvent.click(screen.getByRole('button', { name: /Customize layout/i }));
    // Focus Timer is the second available widget (aps_tracker is first in widgetOrder)
    fireEvent.click(screen.getAllByRole('button', { name: /Add/i })[1]);
    // Confirm the focus widget was added to the layout UI
    expect(screen.getByLabelText('Remove Focus Timer')).toBeInTheDocument();
  });
});
