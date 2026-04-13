'use client';

import { createContext, useContext, useEffect, useState } from 'react';
import azureApi, { User } from '@/lib/azure-api';

interface AuthContextType {
  user: User | null;
  loading: boolean;
  signUp: (userData: {
    email: string;
    password: string;
    firstName: string;
    lastName: string;
    school?: string;
    gradeLevel?: number;
    dateOfBirth?: string;
  }) => Promise<{ success: boolean; error?: string }>;
  signIn: (email: string, password: string) => Promise<{ success: boolean; error?: string }>;
  signInWithGoogle: () => Promise<{ success: boolean; error?: string }>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const bypassAuth = process.env.NEXT_PUBLIC_BYPASS_AUTH === '1';

  useEffect(() => {
    if (bypassAuth) {
      // Mock user for development
      setUser({
        id: 'mock-user-id',
        email: 'demo@uhambo.io',
        firstName: 'Demo',
        lastName: 'User',
        school: 'Demo High School',
        gradeLevel: 10,
        token: 'mock-token'
      });
      setLoading(false);
      return;
    }

    // Check for existing token on mount
    const token = localStorage.getItem('uhambo_token');
    if (token) {
      // Validate token with backend
      validateToken(token);
    } else {
      setLoading(false);
    }
  }, []);

  const validateToken = async (token: string) => {
    try {
      // For now, assume token is valid if it exists
      // In production, you might want to validate with a /validateToken endpoint
      setLoading(false);
    } catch (error) {
      console.error('Token validation failed:', error);
      localStorage.removeItem('uhambo_token');
      setLoading(false);
    }
  };

  const signUp = async (userData: {
    email: string;
    password: string;
    firstName: string;
    lastName: string;
    school?: string;
    gradeLevel?: number;
    dateOfBirth?: string;
  }) => {
    try {
      setLoading(true);
      const response = await azureApi.signup(userData);
      
      if (response.success) {
        return { success: true };
      } else {
        return { success: false, error: response.error };
      }
    } catch (error: any) {
      return { success: false, error: error.message };
    } finally {
      setLoading(false);
    }
  };

  const signIn = async (email: string, password: string) => {
    try {
      setLoading(true);
      const response = await azureApi.login(email, password);
      
      if (response.success) {
        setUser(response.data!);
        return { success: true };
      } else {
        return { success: false, error: response.error };
      }
    } catch (error: any) {
      return { success: false, error: error.message };
    } finally {
      setLoading(false);
    }
  };

  const signInWithGoogle = async () => {
    try {
      setLoading(true);
      // TODO: Implement Azure AD B2C Google integration
      // For now, return mock response
      return { success: false, error: 'Google sign-in coming soon' };
    } catch (error: any) {
      return { success: false, error: error.message };
    } finally {
      setLoading(false);
    }
  };

  const logout = () => {
    azureApi.clearToken();
    setUser(null);
  };

  const value: AuthContextType = {
    user,
    loading,
    signUp,
    signIn,
    signInWithGoogle,
    logout
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
