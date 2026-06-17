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
 * SECURITY NOTE: The current implementation uses sessionStorage instead of
 * localStorage to reduce the window of opportunity for XSS token theft.
 * sessionStorage is cleared when the browser tab is closed.
 *
 * For full production security, migrate to httpOnly cookies set by the
 * backend on login. This requires adding a cookie-setting endpoint to
 * the Azure Functions backend (see TODO below).
 *
 * TODO: Backend should set httpOnly + Secure + SameSite=Strict cookies
 * on login, and the frontend should stop handling tokens entirely.
 */
const TOKEN_KEY = 'uhambo_token';

export function getAuthToken(): string | null {
  const token = sessionStorage.getItem(TOKEN_KEY);
  if (!token) return null;

  // Check if token is expired (decode JWT payload without verification)
  try {
    const payload = JSON.parse(atob(token.split('.')[1]));
    if (payload.exp && payload.exp * 1000 < Date.now()) {
      // Token expired - clear it
      sessionStorage.removeItem(TOKEN_KEY);
      return null;
    }
  } catch {
    // Invalid token format - clear it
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

/**
 * Core API request with timeout, proper error handling, and auth.
 */
export async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<ApiResponse<T>> {
  const token = getAuthToken();
  const headers = new Headers(options.headers);
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;
  if (!isFormData && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) headers.set('Authorization', `Bearer ${token}`);

  // Set up request timeout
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
      return {
        success: false,
        error: 'Request timed out. Please try again.',
      } as ApiResponse<T>;
    }
    return {
      success: false,
      error: 'Network error. Please check your connection.',
    } as ApiResponse<T>;
  } finally {
    clearTimeout(timeoutId);
  }

  // Handle non-JSON responses safely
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
