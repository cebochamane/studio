import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';

interface User {
  id: string;
  email: string;
  name: string;
  avatarUrl?: string;
  studyField?: string;
  studyYear?: string;
  studyChallenge?: string;
  onboarded: boolean;
}

interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  signup: (email: string, password: string, name: string) => Promise<void>;
  loginWithGoogle: () => Promise<void>;
  logout: () => void;
  updateProfile: (updates: Partial<User>) => void;
  completeOnboarding: (data: { studyField: string; studyYear: string; studyChallenge: string }) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const stored = localStorage.getItem('uhambo_user');
    if (stored) setUser(JSON.parse(stored));
    setIsLoading(false);
  }, []);

  const saveUser = (u: User) => {
    setUser(u);
    localStorage.setItem('uhambo_user', JSON.stringify(u));
  };

  const login = async (email: string, _password: string) => {
    const stored = localStorage.getItem('uhambo_users');
    const users: User[] = stored ? JSON.parse(stored) : [];
    const found = users.find(u => u.email === email);
    if (found) {
      saveUser(found);
    } else {
      throw new Error('Invalid credentials');
    }
  };

  const signup = async (email: string, _password: string, name: string) => {
    const newUser: User = {
      id: crypto.randomUUID(),
      email,
      name,
      onboarded: false,
    };
    const stored = localStorage.getItem('uhambo_users');
    const users: User[] = stored ? JSON.parse(stored) : [];
    users.push(newUser);
    localStorage.setItem('uhambo_users', JSON.stringify(users));
    saveUser(newUser);
  };

  const loginWithGoogle = async () => {
    const newUser: User = {
      id: crypto.randomUUID(),
      email: 'student@gmail.com',
      name: 'Google User',
      onboarded: false,
    };
    saveUser(newUser);
  };

  const logout = () => {
    setUser(null);
    localStorage.removeItem('uhambo_user');
  };

  const updateProfile = (updates: Partial<User>) => {
    if (!user) return;
    const updated = { ...user, ...updates };
    saveUser(updated);
  };

  const completeOnboarding = (data: { studyField: string; studyYear: string; studyChallenge: string }) => {
    if (!user) return;
    const updated = { ...user, ...data, onboarded: true };
    saveUser(updated);
    // Also update in users list
    const stored = localStorage.getItem('uhambo_users');
    const users: User[] = stored ? JSON.parse(stored) : [];
    const idx = users.findIndex(u => u.id === user.id);
    if (idx >= 0) users[idx] = updated;
    else users.push(updated);
    localStorage.setItem('uhambo_users', JSON.stringify(users));
  };

  return (
    <AuthContext.Provider value={{ user, isLoading, login, signup, loginWithGoogle, logout, updateProfile, completeOnboarding }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};
