import { describe, expect, it, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Login from './Login';

const mockNavigate = vi.fn();
const mockLogin = vi.fn();
const mockVerifyLogin2FA = vi.fn();
const mockLoginWithProvider = vi.fn();

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    login: mockLogin,
    verifyLogin2FA: mockVerifyLogin2FA,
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

describe('Login', () => {
  beforeEach(() => {
    mockNavigate.mockReset();
    mockLogin.mockReset();
    mockVerifyLogin2FA.mockReset();
    mockLoginWithProvider.mockReset();
  });

  it('navigates to the dashboard after a normal login', async () => {
    mockLogin.mockResolvedValue({ requires2FA: false });

    render(
      <MemoryRouter>
        <Login />
      </MemoryRouter>
    );

    fireEvent.change(screen.getByPlaceholderText('Email'), {
      target: { value: 'student@example.com' },
    });
    fireEvent.change(screen.getByPlaceholderText('Password'), {
      target: { value: 'Password123' },
    });
    fireEvent.submit(screen.getByRole('button', { name: 'Log in' }));

    await waitFor(() => {
      expect(mockLogin).toHaveBeenCalledWith('student@example.com', 'Password123');
      expect(mockNavigate).toHaveBeenCalledWith('/dashboard');
    });
  });

  it('switches to the 2FA challenge after a login requires verification', async () => {
    mockLogin.mockResolvedValue({ requires2FA: true, tempToken: 'temp-token-123' });

    render(
      <MemoryRouter>
        <Login />
      </MemoryRouter>
    );

    fireEvent.change(screen.getByPlaceholderText('Email'), {
      target: { value: 'student@example.com' },
    });
    fireEvent.change(screen.getByPlaceholderText('Password'), {
      target: { value: 'Password123' },
    });
    fireEvent.submit(screen.getByRole('button', { name: 'Log in' }));

    await screen.findByText(/Enter your authenticator app code or a backup code\./i);
    expect(screen.getByPlaceholderText('2FA code')).toBeInTheDocument();
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it('submits the 2FA code and navigates after verification', async () => {
    mockLogin.mockResolvedValue({ requires2FA: true, tempToken: 'temp-token-123' });
    mockVerifyLogin2FA.mockResolvedValue(undefined);

    render(
      <MemoryRouter>
        <Login />
      </MemoryRouter>
    );

    fireEvent.change(screen.getByPlaceholderText('Email'), {
      target: { value: 'student@example.com' },
    });
    fireEvent.change(screen.getByPlaceholderText('Password'), {
      target: { value: 'Password123' },
    });
    fireEvent.submit(screen.getByRole('button', { name: 'Log in' }));

    const twoFACodeInput = await screen.findByPlaceholderText('2FA code');
    fireEvent.change(twoFACodeInput, {
      target: { value: '123456' },
    });
    fireEvent.submit(screen.getByRole('button', { name: 'Verify code' }));

    await waitFor(() => {
      expect(mockVerifyLogin2FA).toHaveBeenCalledWith('temp-token-123', '123456');
      expect(mockNavigate).toHaveBeenCalledWith('/dashboard');
    });
  });
});