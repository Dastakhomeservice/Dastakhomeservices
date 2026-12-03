import { getSupabaseClient } from './supabase';

export class ApiError extends Error {
  status: number;
  constructor(message: string, status = 500) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit = {},
  requireAuth = false
): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const client = await getSupabaseClient();
  if (client) {
    const {
      data: { session },
    } = await client.auth.getSession();
    if (session?.access_token) {
      headers.set('Authorization', `Bearer ${session.access_token}`);
    } else if (requireAuth) {
      throw new ApiError('Your session has expired. Please sign in again.', 401);
    }
  } else if (requireAuth) {
    throw new ApiError('Supabase is not configured yet. Please check setup instructions.', 503);
  }

  const res = await fetch(path, {
    ...options,
    headers,
  });

  const contentType = res.headers.get('content-type') || '';
  const payload = contentType.includes('application/json') ? await res.json() : null;

  if (!res.ok) {
    const message =
      payload && typeof payload.error === 'string'
        ? payload.error
        : `Request failed with status ${res.status}`;
    throw new ApiError(message, res.status);
  }

  return payload as T;
}
