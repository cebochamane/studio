/**
 * API Client for making authenticated requests to backend
 * Automatically includes JWT token in Authorization header
 */

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:7071/api';

interface ApiRequestOptions extends RequestInit {
  useAuth?: boolean;
}

interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
  details?: string[];
}

class ApiClient {
  private baseUrl: string;

  constructor(baseUrl: string = API_BASE_URL) {
    this.baseUrl = baseUrl;
  }

  /**
   * Get JWT token from localStorage
   */
  private getToken(): string | null {
    return localStorage.getItem('uhambo_token');
  }

  /**
   * Build request headers with optional JWT token
   */
  private buildHeaders(useAuth: boolean = true): HeadersInit {
    const headers: HeadersInit = {
      'Content-Type': 'application/json'
    };

    if (useAuth) {
      const token = this.getToken();
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }
    }

    return headers;
  }

  /**
   * Make a request and handle errors
   */
  private async request<T>(
    endpoint: string,
    options: ApiRequestOptions = {}
  ): Promise<T> {
    const { useAuth = true, ...fetchOptions } = options;

    const url = `${this.baseUrl}${endpoint}`;
    const headers = this.buildHeaders(useAuth);

    try {
      const response = await fetch(url, {
        ...fetchOptions,
        headers: {
          ...headers,
          ...(fetchOptions.headers || {})
        }
      });

      // Handle 401 Unauthorized - token may have expired
      if (response.status === 401) {
        // Clear stored token and user
        localStorage.removeItem('uhambo_token');
        localStorage.removeItem('uhambo_user');
        // Optionally redirect to login (app-specific logic)
        window.location.href = '/login';
      }

      if (!response.ok) {
        const errorData = (await response.json()) as ApiResponse<never>;
        throw new Error(errorData.error || `HTTP ${response.status}`);
      }

      const data = (await response.json()) as ApiResponse<T>;
      if (!data.success) {
        throw new Error(data.error || 'Request failed');
      }

      return data.data as T;
    } catch (error) {
      if (error instanceof Error) {
        throw error;
      }
      throw new Error('An unexpected error occurred');
    }
  }

  // Lecture endpoints
  async uploadLecture(title: string, course: string, file: string): Promise<{ lectureId: string; blobUrl: string }> {
    return this.request('/uploadLecture', {
      method: 'POST',
      body: JSON.stringify({ title, course, file }),
      useAuth: true
    });
  }

  async getLectures(): Promise<any[]> {
    return this.request('/getLectures', {
      method: 'GET',
      useAuth: true
    });
  }

  async deleteLecture(lectureId: string): Promise<{ message: string }> {
    return this.request('/deleteLecture', {
      method: 'DELETE',
      body: JSON.stringify({ lectureId }),
      useAuth: true
    });
  }

  // Auth endpoints
  async login(email: string, password: string): Promise<{
    userId: string;
    email: string;
    firstName: string;
    lastName: string;
    token: string;
    expiresIn: number;
  }> {
    return this.request('/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
      useAuth: false
    });
  }

  async signup(
    email: string,
    password: string,
    firstName: string,
    lastName: string
  ): Promise<{
    userId: string;
    email: string;
    firstName: string;
    lastName: string;
    token: string;
    expiresIn: number;
  }> {
    return this.request('/signup', {
      method: 'POST',
      body: JSON.stringify({ email, password, firstName, lastName }),
      useAuth: false
    });
  }

  // Lesson endpoints
  async getLessons(limit?: number, offset?: number): Promise<any[]> {
    const query = new URLSearchParams();
    if (limit) query.set('limit', String(limit));
    if (offset) query.set('offset', String(offset));

    return this.request(`/getLessons${query.toString() ? '?' + query.toString() : ''}`, {
      method: 'GET',
      useAuth: false
    });
  }

  async submitProgress(
    lessonId: string,
    status: string,
    completionPercentage: number,
    timeSpent: number,
    score?: number
  ): Promise<{ message: string }> {
    return this.request('/submitProgress', {
      method: 'POST',
      body: JSON.stringify({ lessonId, status, completionPercentage, timeSpent, score }),
      useAuth: true
    });
  }

  // Gamification endpoints
  async getLeaderboard(limit?: number): Promise<any[]> {
    const query = new URLSearchParams();
    if (limit) query.set('limit', String(limit));

    return this.request(`/leaderboard${query.toString() ? '?' + query.toString() : ''}`, {
      method: 'GET',
      useAuth: false
    });
  }
}

// Export singleton instance
export const apiClient = new ApiClient();

// Export class for testing
export default ApiClient;
