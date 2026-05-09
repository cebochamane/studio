export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
  details?: any;
}

const BASE_URL = import.meta.env.VITE_API_BASE_URL || '';

export function getAuthToken(): string | null {
  return localStorage.getItem('uhambo_token');
}

export function setAuthToken(token: string | null) {
  if (token) {
    localStorage.setItem('uhambo_token', token);
  } else {
    localStorage.removeItem('uhambo_token');
  }
}

export async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<ApiResponse<T>> {
  const token = getAuthToken();
  const headers = new Headers(options.headers);
  headers.set('Content-Type', 'application/json');
  if (token) headers.set('Authorization', `Bearer ${token}`);

  const response = await fetch(`${BASE_URL}${path}`, {
    ...options,
    headers
  });

  const data = await response.json().catch(() => ({}));
  return data as ApiResponse<T>;
}

export async function apiGet<T>(path: string): Promise<ApiResponse<T>> {
  return apiRequest<T>(path, { method: 'GET' });
}

export async function apiPost<T>(path: string, body: any): Promise<ApiResponse<T>> {
  return apiRequest<T>(path, { method: 'POST', body: JSON.stringify(body) });
}

export async function apiPut<T>(path: string, body: any): Promise<ApiResponse<T>> {
  return apiRequest<T>(path, { method: 'PUT', body: JSON.stringify(body) });
}

export async function apiDelete<T>(path: string, body: any): Promise<ApiResponse<T>> {
  return apiRequest<T>(path, { method: 'DELETE', body: JSON.stringify(body) });
}
