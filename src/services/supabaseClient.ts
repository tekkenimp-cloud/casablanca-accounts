import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const STORAGE_URL_KEY = 'casablanca_supabase_url';
const STORAGE_KEY_KEY = 'casablanca_supabase_key';

let cachedClient: SupabaseClient | null = null;
let cachedSignature = '';

export function getSupabaseConfig(): { url: string; key: string; source: 'env' | 'local' | 'none' } {
  const envUrl = ((import.meta.env.VITE_SUPABASE_URL as string | undefined) || '').trim();
  const envKey = (
    (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined) ||
    (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined) ||
    ''
  ).trim();

  if (envUrl && envKey && !envUrl.includes('YOUR_PROJECT_REF')) {
    return { url: envUrl, key: envKey, source: 'env' };
  }

  try {
    const localUrl = (localStorage.getItem(STORAGE_URL_KEY) || '').trim();
    const localKey = (localStorage.getItem(STORAGE_KEY_KEY) || '').trim();
    if (localUrl && localKey) {
      return { url: localUrl, key: localKey, source: 'local' };
    }
  } catch {
    // ignore storage access issues
  }

  return { url: '', key: '', source: 'none' };
}

export function saveLocalSupabaseConfig(url: string, key: string): void {
  const cleanUrl = url.trim().replace(/\/+$/, '');
  const cleanKey = key.trim();
  if (cleanUrl && cleanKey) {
    localStorage.setItem(STORAGE_URL_KEY, cleanUrl);
    localStorage.setItem(STORAGE_KEY_KEY, cleanKey);
  } else {
    localStorage.removeItem(STORAGE_URL_KEY);
    localStorage.removeItem(STORAGE_KEY_KEY);
  }
  cachedClient = null;
  cachedSignature = '';
}

export function isSupabaseConfigured(): boolean {
  const cfg = getSupabaseConfig();
  return Boolean(cfg.url && cfg.key);
}

export function getSupabaseClient(): SupabaseClient | null {
  const cfg = getSupabaseConfig();
  if (!cfg.url || !cfg.key) return null;

  const sig = `${cfg.url}::${cfg.key}`;
  if (cachedClient && cachedSignature === sig) {
    return cachedClient;
  }

  cachedClient = createClient(cfg.url, cfg.key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
    realtime: {
      params: {
        eventsPerSecond: 10,
      },
    },
  });
  cachedSignature = sig;
  return cachedClient;
}
