import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { apiGet, apiPost, apiPut, getAuthToken, setAuthToken, getRefreshToken, setRefreshToken } from '@/lib/api';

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
  educationLevel?: string;
  institutionName?: string;
  gradeLevel?: number;
  degreeProgramme?: string;
  school?: string;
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
  loginWithUniversityEmail: (email: string, domain: string, firstName?: string, lastName?: string) => Promise<void>;
  loginAsMaster: () => void;
  logout: () => void;
  refreshProfile: () => Promise<void>;
  updateProfile: (updates: Partial<User>) => Promise<void>;
  completeOnboarding: (data: { studyField?: string; studyYear?: string; studyChallenge: string; university?: string; preferredStudyTime?: string; educationLevel?: string; institutionName?: string; gradeLevel?: number; degreeProgramme?: string }) => Promise<void>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  getLinkedAccounts: () => Promise<Array<{ provider: string; linkedAt: string }>>;
  unlinkAccount: (provider: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const stored = sessionStorage.getItem('uhambo_user');
    if (stored) setUser(JSON.parse(stored));

    const hydrate = async () => {
      if (!getAuthToken()) {
        setIsLoading(false);
        return;
      }
      try {
        const profile = await apiGet<{ id: string; email: string; firstName: string; lastName: string; studyField?: string; studyYear?: string; studyChallenge?: string; university?: string; preferredStudyTime?: string; educationLevel?: string; school?: string; gradeLevel?: number; institutionName?: string; degreeProgramme?: string }>('profile');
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
            educationLevel: profile.data.educationLevel,
            institutionName: profile.data.institutionName,
            gradeLevel: profile.data.gradeLevel,
            degreeProgramme: profile.data.degreeProgramme,
            school: profile.data.school,
            onboarded: Boolean(
              profile.data.educationLevel
                ? (profile.data.educationLevel === 'high_school' ? profile.data.gradeLevel : profile.data.studyField)
                : (profile.data.studyField && profile.data.studyYear)
            )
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
    sessionStorage.setItem('uhambo_user', JSON.stringify(u));
  };

  const getOauthRedirectUrl = () => {
    return import.meta.env.VITE_OAUTH_REDIRECT_URL || `${window.location.origin}/oauth/callback`;
  };

  const finalizeLoggedInUser = async (payload: { userId: string; email: string; firstName: string; lastName: string; token: string; refreshToken?: string }) => {
    setAuthToken(payload.token);
    if (payload.refreshToken) setRefreshToken(payload.refreshToken);
    const baseUser: User = {
      id: payload.userId,
      email: payload.email,
      name: `${payload.firstName} ${payload.lastName}`.trim(),
      firstName: payload.firstName,
      lastName: payload.lastName,
      onboarded: false
    };
    saveUser(baseUser);

    const profile = await apiGet<{ id: string; email: string; firstName: string; lastName: string; studyField?: string; studyYear?: string; studyChallenge?: string; university?: string; preferredStudyTime?: string; educationLevel?: string; school?: string; gradeLevel?: number; institutionName?: string; degreeProgramme?: string }>('profile');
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
        educationLevel: profile.data.educationLevel,
        institutionName: profile.data.institutionName,
        gradeLevel: profile.data.gradeLevel,
        degreeProgramme: profile.data.degreeProgramme,
        school: profile.data.school,
        onboarded: Boolean(
          profile.data.educationLevel
            ? (profile.data.educationLevel === 'high_school' ? profile.data.gradeLevel : profile.data.studyField)
            : (profile.data.studyField && profile.data.studyYear)
        )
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
      refreshToken?: string;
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
      token: res.data.token,
      refreshToken: res.data.refreshToken,
    });

    return { requires2FA: false };
  };

  const verifyLogin2FA = async (tempToken: string, code: string) => {
    const res = await apiPost<{ userId: string; email: string; firstName: string; lastName: string; token: string; refreshToken?: string }>('2fa/login/verify', {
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
      token: res.data.token,
      refreshToken: res.data.refreshToken,
    });
  };

  const signup = async (email: string, password: string, name: string) => {
    const [firstName, ...rest] = name.trim().split(' ');
    const lastName = rest.join(' ') || 'Student';
    const res = await apiPost<{ userId: string; email: string; firstName: string; lastName: string; token: string; refreshToken?: string; expiresIn: number }>('signup', {
      email,
      password,
      firstName: firstName || 'Student',
      lastName
    });
    if (!res.success || !res.data) {
      throw new Error(res.error || 'Signup failed');
    }
    setAuthToken(res.data.token);
    if (res.data.refreshToken) setRefreshToken(res.data.refreshToken);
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
    const base = import.meta.env.VITE_API_BASE_URL || '';
    const redirectTo = getOauthRedirectUrl();
    window.location.href = `${base}oauth/google/start?redirectTo=${encodeURIComponent(redirectTo)}`;
  };

  const loginWithProvider = (provider: string) => {
    const base = import.meta.env.VITE_API_BASE_URL || '';
    const redirectTo = getOauthRedirectUrl();
    window.location.href = `${base}oauth/${provider}/start?redirectTo=${encodeURIComponent(redirectTo)}`;
  };

  const refreshProfile = async (): Promise<void> => {
    if (!getAuthToken()) return;
    try {
      const profile = await apiGet<{ id: string; email: string; firstName: string; lastName: string; studyField?: string; studyYear?: string; studyChallenge?: string; university?: string; preferredStudyTime?: string; educationLevel?: string; school?: string; gradeLevel?: number; institutionName?: string; degreeProgramme?: string }>('profile');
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
          educationLevel: profile.data.educationLevel,
          institutionName: profile.data.institutionName,
          gradeLevel: profile.data.gradeLevel,
          degreeProgramme: profile.data.degreeProgramme,
          school: profile.data.school,
          onboarded: Boolean(
            profile.data.educationLevel
              ? (profile.data.educationLevel === 'high_school' ? profile.data.gradeLevel : profile.data.studyField)
              : (profile.data.studyField && profile.data.studyYear)
          )
        };
        saveUser(updated);
      }
    } catch {
      // ignore
    }
  };

  const loginAsMaster = () => {
    if (!import.meta.env.DEV) return;
    setAuthToken('dev-master-token');
    const master: User = {
      id: 'master-dev-001',
      email: 'master@uhambo.dev',
      name: 'Master Dev',
      firstName: 'Master',
      lastName: 'Dev',
      studyField: 'Computer Science',
      studyYear: '2',
      studyChallenge: 'Time management',
      university: 'University of Cape Town',
      educationLevel: 'university',
      institutionName: 'University of Cape Town',
      onboarded: true,
    };
    saveUser(master);
  };

  const loginWithUniversityEmail = async (email: string, domain: string, firstName?: string, lastName?: string) => {
    const res = await apiPost<{ sent: boolean; message: string }>('login-with-university-email', {
      email,
      domain,
      ...(firstName ? { firstName } : {}),
      ...(lastName ? { lastName } : {}),
    });
    if (!res.success || !res.data?.sent) {
      throw new Error(res.error || 'Failed to send verification email');
    }
  };

  const logout = () => {
    setUser(null);
    sessionStorage.removeItem('uhambo_user');
    setAuthToken(null);
    setRefreshToken(null);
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
    if (updates.educationLevel) payload.educationLevel = updates.educationLevel;
    if (updates.institutionName) payload.institutionName = updates.institutionName;
    if (updates.gradeLevel !== undefined) payload.gradeLevel = String(updates.gradeLevel);
    if (updates.degreeProgramme) payload.degreeProgramme = updates.degreeProgramme;

    const res = await apiPut<{ id: string; email: string; firstName: string; lastName: string; studyField?: string; studyYear?: string; studyChallenge?: string; university?: string; preferredStudyTime?: string; educationLevel?: string; school?: string; gradeLevel?: number; institutionName?: string; degreeProgramme?: string }>('profile', payload);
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
      educationLevel: res.data.educationLevel,
      institutionName: res.data.institutionName,
      gradeLevel: res.data.gradeLevel,
      degreeProgramme: res.data.degreeProgramme,
      school: res.data.school,
      onboarded: Boolean(
        res.data.educationLevel
          ? (res.data.educationLevel === 'high_school' ? res.data.gradeLevel : res.data.studyField)
          : (res.data.studyField && res.data.studyYear)
      )
    };
    saveUser(updated);
  };

  const completeOnboarding = async (data: { studyField?: string; studyYear?: string; studyChallenge: string; university?: string; preferredStudyTime?: string; educationLevel?: string; institutionName?: string; gradeLevel?: number; degreeProgramme?: string }) => {
    if (!user) return;
    const previous = { ...user };
    const optimistic = { ...user, ...data, onboarded: true };
    saveUser(optimistic);
    try {
      await updateProfile({
        studyField: data.studyField,
        studyYear: data.studyYear,
        studyChallenge: data.studyChallenge,
        educationLevel: data.educationLevel,
        institutionName: data.institutionName,
        gradeLevel: data.gradeLevel,
        degreeProgramme: data.degreeProgramme,
      });
    } catch {
      // Roll back optimistic update so the user isn't stuck in a broken state
      saveUser(previous);
      throw new Error('Failed to save onboarding data. Please try again.');
    }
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
    <AuthContext.Provider value={{ user, isLoading, login, verifyLogin2FA, signup, loginWithGoogle, loginWithProvider, loginWithUniversityEmail, loginAsMaster, logout, refreshProfile, updateProfile, completeOnboarding, changePassword, getLinkedAccounts, unlinkAccount }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};
