import { getSupabaseConfig } from './supabase-config';
import { Browser } from '@capacitor/browser';

export interface OrythAuthUser { id: string; email?: string }
export interface OrythSession {
  access_token: string;
  refresh_token: string;
  expires_at?: number;
  user: OrythAuthUser;
}
const SESSION_KEY = 'oryth:supabase-session:v1';

function saveSession(session: OrythSession | null) {
  if (session) localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  else localStorage.removeItem(SESSION_KEY);
}
export function readSession(): OrythSession | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const value = JSON.parse(raw) as OrythSession;
    if (!value.access_token || !value.refresh_token || !value.user?.id) return null;
    return value;
  } catch { return null; }
}
async function request(path: string, body: Record<string, unknown>) {
  const { url, publishableKey } = getSupabaseConfig();
  const response = await fetch(`${url}/auth/v1/${path}`, {
    method: 'POST',
    headers: { apikey: publishableKey, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const result = await response.json().catch(() => ({})) as Record<string, any>;
  if (!response.ok) {
    const message = result.msg || result.message || result.error_description || result.error || 'Authentication request failed.';
    throw new Error(String(message));
  }
  return result;
}
function asSession(value: Record<string, any>): OrythSession | null {
  if (!value.access_token || !value.refresh_token || !value.user?.id) return null;
  const session: OrythSession = {
    access_token: String(value.access_token),
    refresh_token: String(value.refresh_token),
    expires_at: typeof value.expires_at === 'number' ? value.expires_at : typeof value.expires_in === 'number' ? Math.floor(Date.now() / 1000) + value.expires_in : undefined,
    user: { id: String(value.user.id), email: value.user.email ? String(value.user.email) : undefined },
  };
  saveSession(session);
  return session;
}
/** Creates a Supabase anonymous user; Anonymous Sign-Ins must be enabled in the Supabase dashboard. */
export async function startAnonymousCloudSignIn(): Promise<OrythSession> {
  const result = await request('signup', {});
  const session = asSession(result);
  if (!session) throw new Error('Supabase did not return an anonymous session. Check that Anonymous Sign-Ins are enabled.');
  return session;
}
export async function startGoogleSignIn(): Promise<void> {
  const { url } = getSupabaseConfig();
  const redirect = encodeURIComponent('com.volpesla.oryth://auth/callback');
  await Browser.open({ url: `${url}/auth/v1/authorize?provider=google&redirect_to=${redirect}&prompt=select_account` });
}
export async function completeGoogleSignIn(accessToken: string, refreshToken: string, expiresIn: number): Promise<OrythSession> {
  const { url, publishableKey } = getSupabaseConfig();
  const response = await fetch(`${url}/auth/v1/user`, {
    headers: { apikey: publishableKey, Authorization: `Bearer ${accessToken}` },
  });
  const user = await response.json().catch(() => ({})) as Record<string, any>;
  if (!response.ok || !user.id) throw new Error(String(user.message || user.msg || 'Google sign-in could not retrieve the account.'));
  const session: OrythSession = {
    access_token: accessToken,
    refresh_token: refreshToken,
    expires_at: Math.floor(Date.now() / 1000) + expiresIn,
    user: { id: String(user.id), email: user.email ? String(user.email) : undefined },
  };
  saveSession(session);
  return session;
}
export async function refreshSession(session: OrythSession): Promise<OrythSession> {
  const result = await request('token?grant_type=refresh_token', { refresh_token: session.refresh_token });
  const updated = asSession(result);
  if (!updated) throw new Error('Could not refresh the sign-in session.');
  return updated;
}
/** Revoke the current Supabase session before clearing the local copy. */
export async function revokeSession(session: OrythSession): Promise<void> {
  const { url, publishableKey } = getSupabaseConfig();
  const response = await fetch(`${url}/auth/v1/logout`, {
    method: 'POST',
    headers: {
      apikey: publishableKey,
      Authorization: `Bearer ${session.access_token}`,
    },
  });
  if (!response.ok) {
    const result = await response.json().catch(() => ({})) as Record<string, any>;
    throw new Error(String(result.msg || result.message || 'Could not revoke the Supabase session.'));
  }
}

export function signOutLocal() { saveSession(null); }

/** Returns a refreshed persisted session when it is close to expiry. */
export async function getFreshSession(): Promise<OrythSession | null> {
  const current = readSession();
  if (!current) return null;
  if (!current.expires_at || current.expires_at * 1000 > Date.now() + 60_000) return current;
  try {
    return await refreshSession(current);
  } catch (error) {
    signOutLocal();
    throw error;
  }
}
