/**
 * Public Supabase client configuration.
 * Only anon JWT or sb_publishable keys may enter the client bundle.
 * service_role and sb_secret keys are server-only and rejected here.
 */
const configuredUrl = import.meta.env.VITE_SUPABASE_URL?.trim() ?? '';
const configuredKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim() || import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() || '';
function isClientPublishableKey(key: string): boolean {
  if (/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)) return true;
  if (!/^eyJ[A-Za-z0-9._-]+$/.test(key)) return false;
  try {
    const part = key.split('.')[1];
    if (!part) return false;
    const base64 = part.replace(/-/g, '+').replace(/_/g, '/');
    const payload = JSON.parse(atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, '='))) as { role?: unknown };
    return payload.role === 'anon';
  } catch { return false; }
}
export const SUPABASE_URL = configuredUrl.replace(/\/+$/, '');
export const SUPABASE_PUBLISHABLE_KEY = configuredKey;
function isValidSupabaseUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' && /^[a-z0-9-]+\.supabase\.co$/i.test(parsed.hostname) && !parsed.username && !parsed.password;
  } catch { return false; }
}
export const isSupabaseConfigured = isValidSupabaseUrl(SUPABASE_URL) && isClientPublishableKey(SUPABASE_PUBLISHABLE_KEY);
export function getSupabaseConfig() {
  if (!isSupabaseConfigured) throw new Error('Supabase is not configured. Set VITE_SUPABASE_URL and a public VITE_SUPABASE_PUBLISHABLE_KEY or VITE_SUPABASE_ANON_KEY.');
  return { url: SUPABASE_URL, publishableKey: SUPABASE_PUBLISHABLE_KEY };
}
