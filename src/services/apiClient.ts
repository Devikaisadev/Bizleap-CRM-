/**
 * Lightweight API configuration & HTTP helper for future Express backend integration.
 *
 * SECURITY NOTE:
 * - Never place Neon/PostgreSQL connection strings, n8n webhook secrets,
 *   or AI provider keys in frontend environment variables or source code.
 * - All sensitive integrations belong exclusively on your Express backend.
 */

export const API_CONFIG = {
  baseUrl: (import.meta.env.VITE_API_BASE_URL as string | undefined) || 'http://localhost:4000',
  useMockApi: import.meta.env.VITE_USE_MOCK_API !== 'false',
};

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export async function apiRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const url = `${API_CONFIG.baseUrl.replace(/\/$/, '')}${path}`;
  const response = await fetch(url, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
  });

  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    try {
      const body = await response.json();
      if (body && typeof body.message === 'string') {
        message = body.message;
      }
    } catch {
      // Ignore JSON parsing error on empty/non-JSON responses
    }
    throw new ApiError(message, response.status);
  }

  return (await response.json()) as T;
}
