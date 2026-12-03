import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export function isValidSupabaseUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return (
      (parsed.protocol === 'https:' || parsed.protocol === 'http:') &&
      Boolean(parsed.hostname) &&
      !trimmed.includes('MY_') &&
      !trimmed.includes('YOUR_')
    );
  } catch {
    return false;
  }
}

export function getPublicSupabaseEnv() {
  const rawUrl = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim();
  const rawKey = (
    process.env.SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    ''
  ).trim();
  const valid = isValidSupabaseUrl(rawUrl) && Boolean(rawKey);
  return {
    supabaseUrl: valid ? rawUrl : '',
    supabaseAnonKey: valid ? rawKey : '',
    configured: valid,
  };
}

export function getServiceRoleKey(): string {
  return (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
}

export function isServerSupabaseConfigured(): boolean {
  const { configured } = getPublicSupabaseEnv();
  return Boolean(configured && getServiceRoleKey());
}

let cachedAdminClient: SupabaseClient | null = null;
let cachedConfigKey = '';

export function getSupabaseAdmin(): SupabaseClient {
  const { supabaseUrl, configured } = getPublicSupabaseEnv();
  const serviceRoleKey = getServiceRoleKey();

  if (!configured || !supabaseUrl || !serviceRoleKey) {
    throw new Error(
      'Supabase server credentials are not configured. Set a valid https:// SUPABASE_URL, SUPABASE_ANON_KEY, and SUPABASE_SERVICE_ROLE_KEY.'
    );
  }

  const nextKey = `${supabaseUrl}:${serviceRoleKey.slice(0, 8)}`;
  if (!cachedAdminClient || cachedConfigKey !== nextKey) {
    cachedAdminClient = createClient(supabaseUrl, serviceRoleKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });
    cachedConfigKey = nextKey;
  }

  return cachedAdminClient;
}
