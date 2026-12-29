const DEFAULT_LOCAL_API_URL = 'http://localhost:4000';
const DEFAULT_PROD_API_URL = 'https://bizleap-crm-backend.onrender.com';

export function resolveApiBaseUrl(options?: {
  hostname?: string;
  envBaseUrl?: string;
}): string {
  const configured = options?.envBaseUrl?.trim();
  if (configured) {
    return configured.replace(/\/$/, '');
  }

  const hostname =
    options?.hostname ??
    (typeof window !== 'undefined' ? window.location.hostname : '');

  const isLocal = hostname === 'localhost' || hostname === '127.0.0.1';
  return isLocal ? DEFAULT_LOCAL_API_URL : DEFAULT_PROD_API_URL;
}

export const API_BASE_URL = resolveApiBaseUrl({
  envBaseUrl: import.meta.env?.VITE_API_BASE_URL as string | undefined,
});

export const API_CONFIG = {
  baseUrl: API_BASE_URL,
};
