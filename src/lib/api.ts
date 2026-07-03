export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
  details?: unknown;
}

const BASE_URL = import.meta.env.VITE_API_BASE_URL || '';
const REQUEST_TIMEOUT_MS = 30_000; // 30 seconds

/**
 * Token storage.
 *
 * Both the access token and refresh token live in sessionStorage so they are
 * cleared automatically when the browser tab is closed. This avoids the
 * persistence risk of localStorage while still enabling silent token refresh
 * within a single browsing session.
 *
 * TODO (future): Replace with httpOnly + Secure + SameSite=Strict cookies set
 * by the backend on login. That removes token handling from the frontend
 * entirely and eliminates XSS token theft as a vector.
 */
const TOKEN_KEY = 'uhambo_token';
const REFRESH_TOKEN_KEY = 'uhambo_refresh_token';

export function getAuthToken(): string | null {
  const token = sessionStorage.getItem(TOKEN_KEY);
  if (!token) return null;

  try {
    const payload = JSON.parse(atob(token.split('.')[1]));
    if (payload.exp && payload.exp * 1000 < Date.now()) {
      sessionStorage.removeItem(TOKEN_KEY);
      return null;
    }
  } catch {
    sessionStorage.removeItem(TOKEN_KEY);
    return null;
  }

  return token;
}

export function setAuthToken(token: string | null) {
  if (token) {
    sessionStorage.setItem(TOKEN_KEY, token);
  } else {
    sessionStorage.removeItem(TOKEN_KEY);
  }
}

export function getRefreshToken(): string | null {
  return sessionStorage.getItem(REFRESH_TOKEN_KEY);
}

export function setRefreshToken(token: string | null) {
  if (token) {
    sessionStorage.setItem(REFRESH_TOKEN_KEY, token);
  } else {
    sessionStorage.removeItem(REFRESH_TOKEN_KEY);
  }
}

// Prevent multiple simultaneous refresh calls
let isRefreshing = false;
let pendingRequests: Array<(token: string) => void> = [];

async function refreshTokens(): Promise<string | null> {
  const refreshToken = getRefreshToken();
  if (!refreshToken) return null;

  if (isRefreshing) {
    return new Promise(resolve => {
      pendingRequests.push(resolve);
    });
  }

  isRefreshing = true;
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    const response = await fetch(`${BASE_URL}/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
      signal: controller.signal,
    });
    clearTimeout(timeoutId);

    if (!response.ok) {
      setAuthToken(null);
      setRefreshToken(null);
      return null;
    }

    const data = await response.json() as ApiResponse<{ token: string; refreshToken: string; expiresIn: number }>;
    if (data.success && data.data) {
      setAuthToken(data.data.token);
      setRefreshToken(data.data.refreshToken);
      pendingRequests.forEach(resolve => resolve(data.data!.token));
      pendingRequests = [];
      return data.data.token;
    }

    setAuthToken(null);
    setRefreshToken(null);
    return null;
  } catch {
    setAuthToken(null);
    setRefreshToken(null);
    return null;
  } finally {
    isRefreshing = false;
  }
}

/**
 * Core API request with timeout, proper error handling, auth, and automatic
 * token refresh on 401 responses.
 */
export async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<ApiResponse<T>> {
  const token = getAuthToken();
  const headers = new Headers(options.headers);
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;
  if (!isFormData && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) headers.set('Authorization', `Bearer ${token}`);

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  let response: Response;
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      ...options,
      headers,
      signal: controller.signal,
    });
  } catch (error) {
    clearTimeout(timeoutId);
    if (error instanceof DOMException && error.name === 'AbortError') {
      return { success: false, error: 'Request timed out. Please try again.' } as ApiResponse<T>;
    }
    return { success: false, error: 'Network error. Please check your connection.' } as ApiResponse<T>;
  } finally {
    clearTimeout(timeoutId);
  }

  // On 401, attempt a silent token refresh and retry the original request once
  if (response.status === 401) {
    const newToken = await refreshTokens();
    if (newToken) {
      const retryHeaders = new Headers(options.headers);
      if (!isFormData && !retryHeaders.has('Content-Type')) {
        retryHeaders.set('Content-Type', 'application/json');
      }
      retryHeaders.set('Authorization', `Bearer ${newToken}`);

      const retryController = new AbortController();
      const retryTimeout = setTimeout(() => retryController.abort(), REQUEST_TIMEOUT_MS);
      try {
        response = await fetch(`${BASE_URL}${path}`, {
          ...options,
          headers: retryHeaders,
          signal: retryController.signal,
        });
      } catch {
        clearTimeout(retryTimeout);
        return { success: false, error: 'Request failed after token refresh.' } as ApiResponse<T>;
      } finally {
        clearTimeout(retryTimeout);
      }
    }
  }

  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    return {
      success: false,
      error: `Unexpected response type: ${response.status} ${response.statusText}`,
    } as ApiResponse<T>;
  }

  const data = await response.json().catch(() => ({
    success: false,
    error: 'Invalid response from server',
  }));

  // Backend wraps errors as { message, code, errorId } objects — flatten to string
  if (data && typeof data.error === 'object' && data.error !== null) {
    data.error = (data.error as { message?: string }).message ?? 'An error occurred';
  }

  return data as ApiResponse<T>;
}

export async function apiGet<T>(path: string): Promise<ApiResponse<T>> {
  return apiRequest<T>(path, { method: 'GET' });
}

export async function apiPost<T>(path: string, body: Record<string, unknown>): Promise<ApiResponse<T>> {
  return apiRequest<T>(path, { method: 'POST', body: JSON.stringify(body) });
}

export async function apiPut<T>(path: string, body: Record<string, unknown>): Promise<ApiResponse<T>> {
  return apiRequest<T>(path, { method: 'PUT', body: JSON.stringify(body) });
}

export async function apiDelete<T>(path: string, body: Record<string, unknown>): Promise<ApiResponse<T>> {
  return apiRequest<T>(path, { method: 'DELETE', body: JSON.stringify(body) });
}
