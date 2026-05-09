import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { apiGet, apiPost, apiPut, getAuthToken, setAuthToken } from '@/lib/api';

interface User {
  id: string;
  email: string;
  name: string;
  firstName?: string;
  lastName?: string;
  avatarUrl?: string;
  studyField?: string;
  studyYear?: string;
  studyChallenge?: string;
  university?: string;
  preferredStudyTime?: string;
  onboarded: boolean;
}

interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<{ requires2FA: boolean; tempToken?: string }>;
  verifyLogin2FA: (tempToken: string, code: string) => Promise<void>;
  signup: (email: string, password: string, name: string) => Promise<void>;
  loginWithGoogle: () => Promise<void>;
  loginWithProvider: (provider: string) => void;
  loginWithUniversityEmail: (email: string, domain: string) => Promise<void>;
  logout: () => void;
  updateProfile: (updates: Partial<User>) => Promise<void>;
  completeOnboarding: (data: { studyField: string; studyYear: string; studyChallenge: string; university?: string; preferredStudyTime?: string }) => void;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  getLinkedAccounts: () => Promise<Array<{ provider: string; linkedAt: string }>>;
  unlinkAccount: (provider: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const stored = localStorage.getItem('uhambo_user');
    if (stored) setUser(JSON.parse(stored));

    const hydrate = async () => {
      if (!getAuthToken()) {
        setIsLoading(false);
        return;
      }
      try {
        const profile = await apiGet<{ id: string; email: string; firstName: string; lastName: string; studyField?: string; studyYear?: string; studyChallenge?: string; university?: string; preferredStudyTime?: string }>('profile');
        if (profile.success && profile.data) {
          const updated: User = {
            id: profile.data.id,
            email: profile.data.email,
            name: `${profile.data.firstName} ${profile.data.lastName}`.trim(),
            firstName: profile.data.firstName,
            lastName: profile.data.lastName,
            studyField: profile.data.studyField,
            studyYear: profile.data.studyYear,
            studyChallenge: profile.data.studyChallenge,
            university: profile.data.university,
            preferredStudyTime: profile.data.preferredStudyTime,
            onboarded: Boolean(profile.data.studyField && profile.data.studyYear && profile.data.studyChallenge)
          };
          saveUser(updated);
        }
      } catch {
        // Ignore profile fetch errors on load
      } finally {
        setIsLoading(false);
      }
    };

    void hydrate();
  }, []);

  const saveUser = (u: User) => {
    setUser(u);
    localStorage.setItem('uhambo_user', JSON.stringify(u));
  };

  const finalizeLoggedInUser = async (payload: { userId: string; email: string; firstName: string; lastName: string; token: string }) => {
    setAuthToken(payload.token);
    const baseUser: User = {
      id: payload.userId,
      email: payload.email,
      name: `${payload.firstName} ${payload.lastName}`.trim(),
      firstName: payload.firstName,
      lastName: payload.lastName,
      onboarded: false
    };
    saveUser(baseUser);

    const profile = await apiGet<{ id: string; email: string; firstName: string; lastName: string; studyField?: string; studyYear?: string; studyChallenge?: string; university?: string; preferredStudyTime?: string }>('profile');
    if (profile.success && profile.data) {
      const updated: User = {
        ...baseUser,
        firstName: profile.data.firstName,
        lastName: profile.data.lastName,
        name: `${profile.data.firstName} ${profile.data.lastName}`.trim(),
        studyField: profile.data.studyField,
        studyYear: profile.data.studyYear,
        studyChallenge: profile.data.studyChallenge,
        university: profile.data.university,
        preferredStudyTime: profile.data.preferredStudyTime,
        onboarded: Boolean(profile.data.studyField && profile.data.studyYear && profile.data.studyChallenge)
      };
      saveUser(updated);
    }
  };

  const login = async (email: string, password: string) => {
    const res = await apiPost<{
      userId?: string;
      email: string;
      firstName?: string;
      lastName?: string;
      token?: string;
      expiresIn?: number;
      requires2FA?: boolean;
      tempToken?: string;
    }>('login', {
      email,
      password
    });
    if (!res.success || !res.data) {
      throw new Error(res.error || 'Invalid credentials');
    }

    if (res.data.requires2FA) {
      return { requires2FA: true, tempToken: res.data.tempToken };
    }

    if (!res.data.token || !res.data.userId || !res.data.firstName || !res.data.lastName) {
      throw new Error('Invalid login response');
    }

    await finalizeLoggedInUser({
      userId: res.data.userId,
      email: res.data.email,
      firstName: res.data.firstName,
      lastName: res.data.lastName,
      token: res.data.token
    });

    return { requires2FA: false };
  };

  const verifyLogin2FA = async (tempToken: string, code: string) => {
    const res = await apiPost<{ userId: string; email: string; firstName: string; lastName: string; token: string }>('2fa/login/verify', {
      tempToken,
      code
    });

    if (!res.success || !res.data) {
      throw new Error(res.error || 'Invalid 2FA code');
    }

    await finalizeLoggedInUser({
      userId: res.data.userId,
      email: res.data.email,
      firstName: res.data.firstName,
      lastName: res.data.lastName,
      token: res.data.token
    });
  };

  const signup = async (email: string, password: string, name: string) => {
    const [firstName, ...rest] = name.trim().split(' ');
    const lastName = rest.join(' ') || 'Student';
    const res = await apiPost<{ userId: string; email: string; firstName: string; lastName: string; token: string; expiresIn: number }>('signup', {
      email,
      password,
      firstName: firstName || 'Student',
      lastName
    });
    if (!res.success || !res.data) {
      throw new Error(res.error || 'Signup failed');
    }
    setAuthToken(res.data.token);
    const u: User = {
      id: res.data.userId,
      email: res.data.email,
      name: `${res.data.firstName} ${res.data.lastName}`.trim(),
      firstName: res.data.firstName,
      lastName: res.data.lastName,
      onboarded: false
    };
    saveUser(u);

    // Send verification email
    try {
      await apiPost('send-verification', { userId: res.data.userId, email: res.data.email });
    } catch (err) {
      console.warn('Failed to send verification email:', err);
    }
  };

  const loginWithGoogle = async () => {
    // Redirect the browser to backend OAuth start endpoint for Google
    const base = import.meta.env.VITE_API_BASE_URL || '';
    const redirectTo = `${window.location.origin}/oauth/callback`;
    window.location.href = `${base}/api/oauth/google/start?redirectTo=${encodeURIComponent(redirectTo)}`;
  };

  const loginWithProvider = (provider: string) => {
    const base = import.meta.env.VITE_API_BASE_URL || '';
    const redirectTo = `${window.location.origin}/oauth/callback`;
    window.location.href = `${base}/api/oauth/${provider}/start?redirectTo=${encodeURIComponent(redirectTo)}`;
  };

  const loginWithUniversityEmail = async (email: string, domain: string) => {
    const res = await apiPost<{ sent: boolean; message: string }>('login-with-university-email', {
      email,
      domain
    });
    if (!res.success || !res.data?.sent) {
      throw new Error(res.error || 'Failed to send verification email');
    }
  };

  const logout = () => {
    setUser(null);
    localStorage.removeItem('uhambo_user');
    setAuthToken(null);
  };

  const updateProfile = async (updates: Partial<User>) => {
    if (!user) return;
    const payload: Record<string, string> = {};
    if (updates.firstName) payload.firstName = updates.firstName;
    if (updates.lastName) payload.lastName = updates.lastName;
    if (updates.studyField) payload.studyField = updates.studyField;
    if (updates.studyYear) payload.studyYear = updates.studyYear;
    if (updates.studyChallenge) payload.studyChallenge = updates.studyChallenge;
    if (updates.university) payload.university = updates.university;
    if (updates.preferredStudyTime) payload.preferredStudyTime = updates.preferredStudyTime;

    const res = await apiPut<{ id: string; email: string; firstName: string; lastName: string; studyField?: string; studyYear?: string; studyChallenge?: string; university?: string; preferredStudyTime?: string }>('profile', payload);
    if (!res.success || !res.data) return;

    const updated: User = {
      ...user,
      firstName: res.data.firstName,
      lastName: res.data.lastName,
      name: `${res.data.firstName} ${res.data.lastName}`.trim(),
      studyField: res.data.studyField,
      studyYear: res.data.studyYear,
      studyChallenge: res.data.studyChallenge,
      university: res.data.university,
      preferredStudyTime: res.data.preferredStudyTime,
      onboarded: Boolean(res.data.studyField && res.data.studyYear && res.data.studyChallenge)
    };
    saveUser(updated);
  };

  const completeOnboarding = (data: { studyField: string; studyYear: string; studyChallenge: string; university?: string; preferredStudyTime?: string }) => {
    if (!user) return;
    const updated = { ...user, ...data, onboarded: true };
    saveUser(updated);
    void updateProfile({
      studyField: data.studyField,
      studyYear: data.studyYear,
      studyChallenge: data.studyChallenge
    });
  };

  const changePassword = async (currentPassword: string, newPassword: string) => {
    const res = await apiPost<{ success: boolean; message: string }>('change-password', {
      currentPassword,
      newPassword
    });
    if (!res.success) {
      throw new Error(res.error || 'Failed to change password');
    }
  };

  const getLinkedAccounts = async () => {
    const res = await apiGet<Array<{ provider: string; linkedAt: string }>>('linked-accounts');
    if (!res.success || !res.data) {
      return [];
    }
    return res.data;
  };

  const unlinkAccount = async (provider: string) => {
    const res = await apiPost<{ success: boolean; message: string }>('linked-accounts', {
      provider
    });
    if (!res.success) {
      throw new Error(res.error || `Failed to unlink ${provider}`);
    }
  };

  return (
    <AuthContext.Provider value={{ user, isLoading, login, verifyLogin2FA, signup, loginWithGoogle, loginWithProvider, loginWithUniversityEmail, logout, updateProfile, completeOnboarding, changePassword, getLinkedAccounts, unlinkAccount }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};
