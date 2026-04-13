// Azure Functions API Client for Uhambo Platform
// Handles all API calls to Azure Functions backend

const API_BASE_URL = process.env.NEXT_PUBLIC_AZURE_FUNCTIONS_URL || 'http://localhost:7071/api';

export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

export interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  school?: string;
  gradeLevel?: number;
  token?: string;
}

export interface Lesson {
  id: string;
  title: string;
  description: string;
  subject: string;
  gradeLevel: number;
  difficultyLevel: number;
  estimatedDuration: number;
  contentUrl?: string;
  thumbnailUrl?: string;
  userStatus?: string;
  completionPercentage?: number;
  score?: number;
}

export interface Progress {
  lessonId: string;
  status: 'not_started' | 'in_progress' | 'completed';
  completionPercentage?: number;
  score?: number;
  timeSpent?: number;
}

export interface LeaderboardEntry {
  id: string;
  firstName: string;
  lastName: string;
  school?: string;
  gradeLevel?: number;
  totalPoints: number;
  badgeCount: number;
  currentStreak: number;
}

export interface StudyTip {
  studyTip: string;
  generatedAt: string;
  type: 'ai_generated' | 'fallback';
}

class AzureApiClient {
  private token: string | null = null;

  constructor() {
    // Load token from localStorage on initialization
    if (typeof window !== 'undefined') {
      this.token = localStorage.getItem('uhambo_token');
    }
  }

  setToken(token: string) {
    this.token = token;
    if (typeof window !== 'undefined') {
      localStorage.setItem('uhambo_token', token);
    }
  }

  clearToken() {
    this.token = null;
    if (typeof window !== 'undefined') {
      localStorage.removeItem('uhambo_token');
    }
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<ApiResponse<T>> {
    const url = `${API_BASE_URL}${endpoint}`;
    
    const headers: HeadersInit = {
      'Content-Type': 'application/json',
      ...options.headers,
    };

    if (this.token) {
      headers['Authorization'] = `Bearer ${this.token}`;
    }

    const response = await fetch(url, {
      ...options,
      headers,
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || 'API request failed');
    }

    return data;
  }

  // Authentication endpoints
  async signup(userData: {
    email: string;
    password: string;
    firstName: string;
    lastName: string;
    school?: string;
    gradeLevel?: number;
    dateOfBirth?: string;
  }): Promise<ApiResponse<User>> {
    return this.request('/signup', {
      method: 'POST',
      body: JSON.stringify(userData),
    });
  }

  async login(email: string, password: string): Promise<ApiResponse<User>> {
    const response = await this.request('/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });

    if (response.success && response.data?.token) {
      this.setToken(response.data.token);
    }

    return response;
  }

  // Lesson endpoints
  async getLessons(params: {
    subject?: string;
    gradeLevel?: number;
    page?: number;
    limit?: number;
  } = {}): Promise<ApiResponse<{
    lessons: Lesson[];
    pagination: {
      page: number;
      limit: number;
      total: number;
      totalPages: number;
    };
  }>> {
    const searchParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined) {
        searchParams.append(key, value.toString());
      }
    });

    return this.request(`/getLessons?${searchParams}`);
  }

  async submitProgress(progress: Progress): Promise<ApiResponse<{
    pointsEarned: number;
    totalPoints: number;
  }>> {
    return this.request('/submitProgress', {
      method: 'POST',
      body: JSON.stringify(progress),
    });
  }

  // Leaderboard endpoint
  async getLeaderboard(params: {
    page?: number;
    limit?: number;
    school?: string;
    gradeLevel?: number;
  } = {}): Promise<ApiResponse<{
    leaderboard: LeaderboardEntry[];
    userRank?: number;
    pagination: {
      page: number;
      limit: number;
      total: number;
      totalPages: number;
    };
  }>> {
    const searchParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined) {
        searchParams.append(key, value.toString());
      }
    });

    return this.request(`/leaderboard?${searchParams}`);
  }

  // AI Study Tip endpoint
  async getStudyTip(): Promise<ApiResponse<StudyTip>> {
    return this.request('/getStudyTip');
  }
}

export const azureApi = new AzureApiClient();
export default azureApi;
