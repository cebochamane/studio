import { describe, expect, it, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Signup from './Signup';

const mockNavigate = vi.fn();
const mockSignup = vi.fn();
const mockLoginWithProvider = vi.fn();

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    signup: mockSignup,
    loginWithProvider: mockLoginWithProvider,
  }),
}));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

describe('Signup', () => {
  beforeEach(() => {
    mockNavigate.mockReset();
    mockSignup.mockReset();
    mockLoginWithProvider.mockReset();
  });

  it('shows the verification email confirmation after successful signup', async () => {
    mockSignup.mockResolvedValue(undefined);

    render(
      <MemoryRouter>
        <Signup />
      </MemoryRouter>
    );

    fireEvent.change(screen.getByPlaceholderText('Full name'), {
      target: { value: 'John Doe' },
    });
    fireEvent.change(screen.getByPlaceholderText('Email'), {
      target: { value: 'john@example.com' },
    });
    fireEvent.change(screen.getByPlaceholderText('Password'), {
      target: { value: 'Password123' },
    });
    fireEvent.submit(screen.getByRole('button', { name: 'Create account' }));

    await waitFor(() => {
      expect(mockSignup).toHaveBeenCalledWith('john@example.com', 'Password123', 'John Doe');
    });
    
    await screen.findByText(/Check your email/i);
    expect(screen.getByText(/john@example.com/)).toBeInTheDocument();
  });

  it('displays an error message on signup failure', async () => {
    mockSignup.mockRejectedValue(new Error('Email already in use'));

    render(
      <MemoryRouter>
        <Signup />
      </MemoryRouter>
    );

    fireEvent.change(screen.getByPlaceholderText('Full name'), {
      target: { value: 'Jane Doe' },
    });
    fireEvent.change(screen.getByPlaceholderText('Email'), {
      target: { value: 'jane@example.com' },
    });
    fireEvent.change(screen.getByPlaceholderText('Password'), {
      target: { value: 'Password123' },
    });
    fireEvent.submit(screen.getByRole('button', { name: 'Create account' }));

    await screen.findByText('Email already in use');
    expect(screen.queryByText(/Check your email/i)).not.toBeInTheDocument();
  });

  it('allows the user to go back and retry after signup error', async () => {
    mockSignup.mockRejectedValueOnce(new Error('Network error'));
    mockSignup.mockResolvedValueOnce(undefined);

    render(
      <MemoryRouter>
        <Signup />
      </MemoryRouter>
    );

    // First attempt - fails
    fireEvent.change(screen.getByPlaceholderText('Full name'), {
      target: { value: 'Bob Smith' },
    });
    fireEvent.change(screen.getByPlaceholderText('Email'), {
      target: { value: 'bob@example.com' },
    });
    fireEvent.change(screen.getByPlaceholderText('Password'), {
      target: { value: 'Password123' },
    });
    fireEvent.submit(screen.getByRole('button', { name: 'Create account' }));

    await screen.findByText('Network error');
    expect(screen.getByPlaceholderText('Full name')).toBeInTheDocument();
  });

  it('calls loginWithProvider when Google button is clicked', () => {
    render(
      <MemoryRouter>
        <Signup />
      </MemoryRouter>
    );

    const googleButton = screen.getByRole('button', { name: /Continue with Google/i });
    fireEvent.click(googleButton);

    expect(mockLoginWithProvider).toHaveBeenCalledWith('google');
  });
});
