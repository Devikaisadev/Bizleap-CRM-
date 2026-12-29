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

export async function apiRequest<T>(
  path: string,
  init?: RequestInit & { timeoutMs?: number }
): Promise<T> {
  const url = `${API_CONFIG.baseUrl.replace(/\/$/, '')}${path}`;
  const controller = new AbortController();
  const timeoutMs = init?.timeoutMs ?? 15000;
  const timeoutId = window.setTimeout(() => controller.abort(), timeoutMs);

  let response: Response;
  try {
    response = await fetch(url, {
      ...init,
      signal: init?.signal ?? controller.signal,
      headers: {
        'Content-Type': 'application/json',
        ...(init?.headers || {}),
      },
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new ApiError('Request timed out. Please try again.', 408);
    }
    throw new ApiError('Unable to reach the server. Check your network connection.', 0);
  } finally {
    window.clearTimeout(timeoutId);
  }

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

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}
