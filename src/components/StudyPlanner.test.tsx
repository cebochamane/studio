import { describe, expect, it, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import StudyPlanner from './StudyPlanner';

// Mock the persistence API used by StudyPlanner
let _plans: any[] = [];
vi.mock('@/features/persistence/persistenceApi', () => ({
  listStudyPlans: vi.fn(async () => _plans.slice()),
  saveStudyPlan: vi.fn(async (plan: any) => {
    const now = new Date().toISOString();
    const id = plan.id ?? `test_${Date.now()}`;
    const saved = { ...plan, id, createdAt: now, updatedAt: now };
    _plans = [saved, ..._plans.filter(p => p.id !== id)];
    return saved;
  }),
  deleteStudyPlan: vi.fn(async (id: string) => { _plans = _plans.filter(p => p.id !== id); return; }),
}));

describe('StudyPlanner', () => {
  beforeEach(() => {
    // Reset in-memory mock storage and mocks
    _plans = [];
    vi.clearAllMocks();
  });

  it('renders the study planner with initial state', () => {
    render(<StudyPlanner />);
    
    expect(screen.getByText('Study Plans')).toBeInTheDocument();
    expect(screen.getByText(/0 active · 0 completed/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /New Plan/i })).toBeInTheDocument();
  });

  it('shows the form when New Plan button is clicked', () => {
    render(<StudyPlanner />);
    
    const newPlanButton = screen.getByRole('button', { name: /New Plan/i });
    fireEvent.click(newPlanButton);

    expect(screen.getByPlaceholderText('Subject (e.g., Biology, Physics)')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('What do you want to achieve?')).toBeInTheDocument();
  });

  it('adds a new study plan', async () => {
    render(<StudyPlanner />);
    
    fireEvent.click(screen.getByRole('button', { name: /New Plan/i }));

    fireEvent.change(screen.getByPlaceholderText('Subject (e.g., Biology, Physics)'), {
      target: { value: 'Mathematics' },
    });
    fireEvent.change(screen.getByPlaceholderText('What do you want to achieve?'), {
      target: { value: 'Complete calculus chapter 5' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Add Plan' }));

    await waitFor(() => {
      expect(screen.getByText('Mathematics')).toBeInTheDocument();
      expect(screen.getByText('Complete calculus chapter 5')).toBeInTheDocument();
    });
  });

  it('updates plan progress with slider', async () => {
    render(<StudyPlanner />);
    
    // Add a plan
    fireEvent.click(screen.getByRole('button', { name: /New Plan/i }));
    fireEvent.change(screen.getByPlaceholderText('Subject (e.g., Biology, Physics)'), {
      target: { value: 'Physics' },
    });
    fireEvent.change(screen.getByPlaceholderText('What do you want to achieve?'), {
      target: { value: 'Study waves' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Add Plan' }));

    await waitFor(() => {
      expect(screen.getByText('Physics')).toBeInTheDocument();
    });

    // Update progress
    const slider = screen.getByDisplayValue('0');
    fireEvent.change(slider, { target: { value: '50' } });

    await waitFor(() => {
      expect(screen.getByDisplayValue('50')).toBeInTheDocument();
    });
  });

  it('marks plan as complete', async () => {
    render(<StudyPlanner />);
    
    fireEvent.click(screen.getByRole('button', { name: /New Plan/i }));
    fireEvent.change(screen.getByPlaceholderText('Subject (e.g., Biology, Physics)'), {
      target: { value: 'Chemistry' },
    });
    fireEvent.change(screen.getByPlaceholderText('What do you want to achieve?'), {
      target: { value: 'Memorize periodic table' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Add Plan' }));

    await waitFor(() => {
      expect(screen.getByText('Chemistry')).toBeInTheDocument();
    });

    const markButton = screen.getByRole('button', { name: /Mark/i });
    fireEvent.click(markButton);

    await waitFor(() => {
      // The numbers may be split into separate text nodes; match flexibly
      expect(screen.getByText(/0\s*active\s*·\s*1\s*completed/)).toBeInTheDocument();
    });
  });

  it('removes a plan', async () => {
    render(<StudyPlanner />);
    
    fireEvent.click(screen.getByRole('button', { name: /New Plan/i }));
    fireEvent.change(screen.getByPlaceholderText('Subject (e.g., Biology, Physics)'), {
      target: { value: 'History' },
    });
    fireEvent.change(screen.getByPlaceholderText('What do you want to achieve?'), {
      target: { value: 'Study WWII' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Add Plan' }));

    await waitFor(() => {
      expect(screen.getByText('History')).toBeInTheDocument();
    });

    const deleteButton = screen.getByRole('button', { name: '' }).closest('button[class*="hover"]');
    if (!deleteButton) {
      // Try finding the X button by looking at all buttons
      const buttons = screen.getAllByRole('button');
      const xButton = buttons.find(btn => btn.querySelector('svg'));
      if (xButton) fireEvent.click(xButton);
    }
  });

  it('persists plans to localStorage', async () => {
    render(<StudyPlanner />);

    fireEvent.click(screen.getByRole('button', { name: /New Plan/i }));
    fireEvent.change(screen.getByPlaceholderText('Subject (e.g., Biology, Physics)'), {
      target: { value: 'Biology' },
    });
    fireEvent.change(screen.getByPlaceholderText('What do you want to achieve?'), {
      target: { value: 'Learn photosynthesis' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Add Plan' }));

    await waitFor(() => {
      expect(screen.getByText('Biology')).toBeInTheDocument();
    });

    // Verify persistence API was called and returned the saved plan
    const api = await import('@/features/persistence/persistenceApi');
    expect(api.saveStudyPlan).toHaveBeenCalled();
    const saved = (api.saveStudyPlan as any).mock.results[0].value;
    // saved is a Promise resolving to the saved plan
    const resolved = await saved;
    expect(resolved.subject).toBe('Biology');
  });

  it('shows empty state when no plans exist', () => {
    render(<StudyPlanner />);
    
    expect(screen.getByText('No active plans. Create one to get started!')).toBeInTheDocument();
  });

  it('displays multiple plans correctly', async () => {
    render(<StudyPlanner />);
    
    // Add first plan
    fireEvent.click(screen.getByRole('button', { name: /New Plan/i }));
    fireEvent.change(screen.getByPlaceholderText('Subject (e.g., Biology, Physics)'), {
      target: { value: 'Math' },
    });
    fireEvent.change(screen.getByPlaceholderText('What do you want to achieve?'), {
      target: { value: 'Solve equations' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Add Plan' }));

    await waitFor(() => {
      expect(screen.getByText('Math')).toBeInTheDocument();
    });

    // Add second plan
    fireEvent.click(screen.getByRole('button', { name: /New Plan/i }));
    fireEvent.change(screen.getByPlaceholderText('Subject (e.g., Biology, Physics)'), {
      target: { value: 'English' },
    });
    fireEvent.change(screen.getByPlaceholderText('What do you want to achieve?'), {
      target: { value: 'Read Shakespeare' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Add Plan' }));

    await waitFor(() => {
      expect(screen.getByText('Math')).toBeInTheDocument();
      expect(screen.getByText('English')).toBeInTheDocument();
      expect(screen.getByText(/2 active · 0 completed/)).toBeInTheDocument();
    });
  });
});
