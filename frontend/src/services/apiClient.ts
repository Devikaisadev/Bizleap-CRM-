/**
 * Centralized HTTP client for the BizLeap CRM Express backend.
 *
 * SECURITY NOTE:
 * - Never place database connection strings, Supabase service-role keys,
 *   or n8n webhook secrets in frontend environment variables or source code.
 */

import { API_CONFIG } from '../config/api';

export { API_CONFIG };

export class ApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

export async function apiRequest<T>(
  path: string,
  init?: RequestInit & { timeoutMs?: number }
): Promise<T> {
  if (!API_CONFIG.baseUrl) {
    throw new ApiError(
      'Frontend API base URL (VITE_API_BASE_URL) is not configured.',
      500,
      'CONFIG_ERROR'
    );
  }
  const url = `${API_CONFIG.baseUrl.replace(/\/$/, '')}${path}`;
  const controller = new AbortController();
  const timeoutMs = init?.timeoutMs ?? 20000;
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
      throw new ApiError('Request timed out. Please try again.', 408, 'TIMEOUT');
    }
    throw new ApiError(
      'Unable to reach the API server. Please ensure the backend is running.',
      0,
      'NETWORK_ERROR'
    );
  } finally {
    window.clearTimeout(timeoutId);
  }

  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    let code: string | undefined;
    try {
      const body = await response.json();
      if (body && typeof body.message === 'string') {
        message = body.message;
      }
      if (body && typeof body.code === 'string') {
        code = body.code;
      }
    } catch {
      // Ignore JSON parsing error on empty/non-JSON responses
    }
    throw new ApiError(message, response.status, code);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}
