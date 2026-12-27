/**
 * Public Supabase client configuration.
 *
 * The URL and publishable key are safe for a client build when Row Level
 * Security is enabled. Never place a service_role or sb_secret key here.
 */
const configuredUrl = import.meta.env.VITE_SUPABASE_URL?.trim() ?? '';
const configuredKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() ?? '';

export const SUPABASE_URL = configuredUrl.replace(/\/+$/, '');
export const SUPABASE_PUBLISHABLE_KEY = configuredKey;

export const isSupabaseConfigured =
  /^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(SUPABASE_URL) &&
  /^(sb_publishable_[A-Za-z0-9_-]+|eyJ[A-Za-z0-9._-]+)$/.test(SUPABASE_PUBLISHABLE_KEY);

export function getSupabaseConfig() {
  if (!isSupabaseConfigured) {
    throw new Error(
      'Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.',
    );
  }

  return {
    url: SUPABASE_URL,
    publishableKey: SUPABASE_PUBLISHABLE_KEY,
  };
}
