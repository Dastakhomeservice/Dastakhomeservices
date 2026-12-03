import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export interface PublicSupabaseConfig {
  supabaseUrl: string;
  supabaseAnonKey: string;
  configured: boolean;
  serverReady: boolean;
}

let cachedClient: SupabaseClient | null = null;
let cachedConfig: PublicSupabaseConfig | null = null;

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

export async function getPublicConfig(): Promise<PublicSupabaseConfig> {
  if (cachedConfig) return cachedConfig;

  const envUrl = (import.meta.env.VITE_SUPABASE_URL || '').trim();
  const envKey = (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();

  try {
    const res = await fetch('/api/public-config');
    if (res.ok) {
      const data = (await res.json()) as PublicSupabaseConfig;
      const candidateUrl = (isValidSupabaseUrl(envUrl) ? envUrl : data.supabaseUrl || '').trim();
      const candidateKey = (envKey || data.supabaseAnonKey || '').trim();
      const valid = isValidSupabaseUrl(candidateUrl) && Boolean(candidateKey);
      cachedConfig = {
        supabaseUrl: valid ? candidateUrl : '',
        supabaseAnonKey: valid ? candidateKey : '',
        configured: valid,
        serverReady: Boolean(data.serverReady) && valid,
      };
      return cachedConfig;
    }
  } catch {
    // Fall back to build-time Vite env variables (e.g. static preview)
  }

  const valid = isValidSupabaseUrl(envUrl) && Boolean(envKey);
  cachedConfig = {
    supabaseUrl: valid ? envUrl : '',
    supabaseAnonKey: valid ? envKey : '',
    configured: valid,
    serverReady: valid,
  };
  return cachedConfig;
}

export async function getSupabaseClient(): Promise<SupabaseClient | null> {
  if (cachedClient) return cachedClient;
  const cfg = await getPublicConfig();
  if (!cfg.configured || !isValidSupabaseUrl(cfg.supabaseUrl) || !cfg.supabaseAnonKey) {
    return null;
  }

  try {
    cachedClient = createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
    return cachedClient;
  } catch {
    return null;
  }
}
