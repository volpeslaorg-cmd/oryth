import { getSupabaseConfig } from './supabase-config';
import { Browser } from '@capacitor/browser';

export interface OrythAuthUser {
  id: string;
  email?: string;
  oryth_id?: string;
  is_anonymous?: boolean;
}
export interface OrythSession {
  access_token: string;
  refresh_token: string;
  expires_at?: number;
  user: OrythAuthUser;
}
export interface OrythCredentials {
  orythId: string;
  recoveryCode: string;
  session: OrythSession | null;
}
const SESSION_KEY = 'oryth:supabase-session:v1';

async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs = 20000): Promise<Response> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      throw new Error('سرور ORYTH پس از ۲۰ ثانیه پاسخ نداد. اتصال اینترنت را بررسی کن و دوباره تلاش کن.');
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

function saveSession(session: OrythSession | null) {
  const previousUserId = readSession()?.user.id ?? null;
  if (session) localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  else localStorage.removeItem(SESSION_KEY);
  if (previousUserId !== (session?.user.id ?? null) && typeof window !== 'undefined') {
    window.dispatchEvent(new Event('oryth:auth-changed'));
  }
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
  const response = await fetchWithTimeout(`${url}/auth/v1/${path}`, {
    method: 'POST',
    headers: { apikey: publishableKey, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const result = await response.json().catch(() => ({})) as Record<string, any>;
  if (!response.ok) {
    const message = result.msg || result.message || result.error_description || result.error || 'Authentication request failed.';
    const error = new Error(String(message)) as Error & { status?: number };
    error.status = response.status;
    throw error;
  }
  return result;
}
function asSession(value: Record<string, any>): OrythSession | null {
  if (!value.access_token || !value.refresh_token || !value.user?.id) return null;
  const metadata = value.user.user_metadata && typeof value.user.user_metadata === 'object'
    ? value.user.user_metadata as Record<string, unknown>
    : {};
  const session: OrythSession = {
    access_token: String(value.access_token),
    refresh_token: String(value.refresh_token),
    expires_at: typeof value.expires_at === 'number' ? value.expires_at : typeof value.expires_in === 'number' ? Math.floor(Date.now() / 1000) + value.expires_in : undefined,
    user: {
      id: String(value.user.id),
      email: value.user.email ? String(value.user.email) : undefined,
      oryth_id: typeof metadata.oryth_id === 'string' ? metadata.oryth_id : undefined,
      is_anonymous: value.user.is_anonymous === true,
    },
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

function normalizeOrythId(value: string): string {
  const asciiDigits = value
    .replace(/[۰-۹]/g, (digit) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit)));
  const normalized = asciiDigits
    .normalize('NFKC')
    .toUpperCase()
    .replace(/[‐‑‒–—−]/g, '-')
    .replace(/[^A-Z0-9]/g, '');
  if (!/^ORY[A-HJ-NP-Z2-9]{12}$/.test(normalized)) {
    throw new Error('شناسهٔ ORYTH معتبر نیست. قالب درست: ORY-XXXX-XXXX-XXXX؛ حروف I و O و ارقام ۰ و ۱ در شناسه استفاده نمی‌شوند.');
  }
  return normalized;
}
function internalEmailForOrythId(value: string): string {
  return `oryth-${normalizeOrythId(value).toLowerCase()}@accounts.oryth.invalid`;
}

async function callAccountFunction(body: Record<string, unknown>, accessToken?: string) {
  const { url, publishableKey } = getSupabaseConfig();
  let response: Response;
  try {
    response = await fetchWithTimeout(`${url}/functions/v1/oryth-account`, {
      method: 'POST',
      headers: {
        apikey: publishableKey,
        'Content-Type': 'application/json',
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      },
      body: JSON.stringify(body),
    });
  } catch (error) {
    console.error('ORYTH account network request failed:', error);
    if (error instanceof Error && error.message.includes('پس از ۲۰ ثانیه پاسخ نداد')) throw error;
    throw new Error('ارتباط با سرور حساب ORYTH برقرار نشد. اتصال اینترنت یا دسترسی شبکهٔ برنامه را بررسی کن و دوباره تلاش کن.');
  }
  const result = await response.json().catch(() => ({})) as Record<string, any>;
  if (!response.ok) {
    throw new Error(String(result.error || result.message || 'ORYTH account service is unavailable. Deploy the oryth-account Edge Function first.'));
  }
  return result;
}

/** Converts the current anonymous identity and transfers its cloud rows without replacing an existing backup. */
export async function createOrythIdAccount(session: OrythSession | null, password: string): Promise<OrythCredentials> {
  if (session && session.user.is_anonymous !== true && session.user.email) throw new Error('فقط حساب مهمان را می‌توان به ORYTH ID تبدیل کرد.');
  const result = await callAccountFunction({ action: 'create', password }, session?.access_token);
  const orythId = String(result.oryth_id || '');
  const recoveryCode = String(result.recovery_code || '');
  if (!orythId || !recoveryCode) throw new Error('ORYTH account was created, but the recovery details were not returned. Keep the current device and contact support before signing out.');
  let signedIn: OrythSession | null = null;
  try { signedIn = await signInWithOrythId(orythId, password); } catch { /* Credentials are still returned so the user can sign in manually. */ }
  return { orythId, recoveryCode, session: signedIn };
}

/** Signs in with an ORYTH ID; no real email address or SMTP is involved. */
export async function signInWithOrythId(orythId: string, password: string): Promise<OrythSession> {
  if (password.length < 1 || password.length > 128) throw new Error('رمز عبور معتبر نیست.');
  const result = await request('token?grant_type=password', {
    email: internalEmailForOrythId(orythId),
    password,
  });
  const session = asSession(result);
  if (!session) throw new Error('ORYTH did not return a valid sign-in session.');
  return session;
}

/** Uses the one-time recovery code to reset the password and rotate the recovery code. */
export async function recoverOrythIdAccount(orythId: string, recoveryCode: string, newPassword: string): Promise<string> {
  const normalizedRecoveryCode = recoveryCode
    .replace(/[۰-۹]/g, (digit) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit)))
    .toUpperCase()
    .replace(/[^A-Z2-9]/g, '');
  if (!/^[A-HJ-NP-Z2-9]{24}$/.test(normalizedRecoveryCode)) {
    throw new Error('کد بازیابی معتبر نیست.');
  }
  const result = await callAccountFunction({
    action: 'recover',
    oryth_id: normalizeOrythId(orythId),
    recovery_code: normalizedRecoveryCode,
    new_password: newPassword,
  });
  const nextCode = String(result.recovery_code || '');
  if (!nextCode) throw new Error('Password was updated, but a new recovery code was not returned. Sign in immediately and regenerate recovery details.');
  return nextCode;
}

export async function changeOrythPassword(session: OrythSession, newPassword: string): Promise<void> {
  if (!session.user.oryth_id) throw new Error('This account does not use an ORYTH ID.');
  if (newPassword.length < 10 || newPassword.length > 128) throw new Error('رمز عبور باید حداقل ۱۰ نویسه داشته باشد.');
  const { url, publishableKey } = getSupabaseConfig();
  const response = await fetch(`${url}/auth/v1/user`, {
    method: 'PUT',
    headers: {
      apikey: publishableKey,
      Authorization: `Bearer ${session.access_token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ password: newPassword }),
  });
  if (!response.ok) {
    const result = await response.json().catch(() => ({})) as Record<string, any>;
    throw new Error(String(result.message || result.msg || 'Could not change the password.'));
  }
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
  const session = asSession({
    access_token: accessToken,
    refresh_token: refreshToken,
    expires_in: expiresIn,
    user,
  });
  if (!session) throw new Error('Google sign-in did not return a valid session.');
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
    headers: { apikey: publishableKey, Authorization: `Bearer ${session.access_token}` },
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
    const status = error && typeof error === 'object' && 'status' in error ? Number((error as { status?: unknown }).status) : 0;
    // A temporary network/server failure must never erase a valid locally stored account.
    // Only definitive authentication rejection means the refresh token is no longer usable.
    if (status === 400 || status === 401 || status === 403) signOutLocal();
    if (status === 0 || status >= 500) return current;
    throw error;
  }
}
