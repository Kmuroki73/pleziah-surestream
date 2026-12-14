import { createClient, type SupabaseClient } from '@supabase/supabase-js';

type PublicSupabaseConfig = { supabaseUrl?: string; supabaseAnonKey?: string };
const viteUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const viteKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

function validConfig(config: PublicSupabaseConfig) {
  const url = String(config.supabaseUrl || '').trim();
  const anonKey = String(config.supabaseAnonKey || '').trim();
  if (!url || !anonKey) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:' || !parsed.hostname.endsWith('.supabase.co')) return null;
  } catch {
    return null;
  }
  return { url, anonKey };
}

async function resolvePublicConfig() {
  // Cloudflare Pages runtime variables are the primary source. This lets the
  // same Wantap/Pleziah Supabase project be selected once in Pages settings,
  // without baking credentials into a Vite build or committing them to GitHub.
  try {
    const response = await fetch('/api/config', { cache: 'no-store', headers: { accept: 'application/json' } });
    if (response.ok) {
      const runtime = await response.json() as PublicSupabaseConfig;
      const usable = validConfig(runtime);
      if (usable) return usable;
    }
  } catch {
    // Local development can fall back to VITE_* values below.
  }
  return validConfig({ supabaseUrl: viteUrl, supabaseAnonKey: viteKey });
}

// Importers receive a fully initialized client. The app waits for the small
// public-config request before mounting, avoiding a false "not configured" state.
const config = await resolvePublicConfig();

export const publicSupabaseUrl = config?.url || '';
export const publicSupabaseAnonKey = config?.anonKey || '';

export const supabase: SupabaseClient | null = config
  ? createClient(config.url, config.anonKey)
  : null;

export const isSupabaseConfigured = Boolean(config);
