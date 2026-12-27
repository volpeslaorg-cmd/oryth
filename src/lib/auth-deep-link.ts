import { App } from '@capacitor/app';
import { completeGoogleSignIn } from './supabase-auth';

const CALLBACK_PROTOCOL = 'com.volpesla.oryth:';
const CALLBACK_HOST = 'auth';
const CALLBACK_PATH = '/callback';
let lastHandledUrl = '';
const subscribers = new Set<(session: Awaited<ReturnType<typeof completeGoogleSignIn>>) => void>();
let processing = false;

async function acceptAuthUrl(rawUrl: string) {
  if (!rawUrl || rawUrl === lastHandledUrl || processing) return;
  let parsed: URL;
  try { parsed = new URL(rawUrl); } catch { return; }
  if (parsed.protocol !== CALLBACK_PROTOCOL || parsed.hostname !== CALLBACK_HOST || parsed.pathname !== CALLBACK_PATH) return;
  const params = new URLSearchParams(parsed.hash.replace(/^#/, ''));
  const accessToken = params.get('access_token');
  const refreshToken = params.get('refresh_token');
  const expiresIn = Number(params.get('expires_in') || 3600);
  if (!accessToken || !refreshToken || accessToken.length < 20 || refreshToken.length < 20) return;
  lastHandledUrl = rawUrl;
  processing = true;
  try {
    const session = await completeGoogleSignIn(accessToken, refreshToken, Number.isFinite(expiresIn) ? expiresIn : 3600);
    subscribers.forEach((listener) => listener(session));
  } catch (error) {
    console.error('Google sign-in callback failed:', error);
  } finally {
    processing = false;
  }
}

/** Install once at startup to handle Google OAuth callbacks on cold and warm app launches. */
export function installAuthDeepLinkListener() {
  void App.addListener('appUrlOpen', ({ url }) => { void acceptAuthUrl(url); });
  void App.getLaunchUrl().then((launch) => {
    if (launch?.url) void acceptAuthUrl(launch.url);
  }).catch(() => undefined);
}

export function subscribeToGoogleSignIn(listener: (session: Awaited<ReturnType<typeof completeGoogleSignIn>>) => void) {
  subscribers.add(listener);
  return () => { subscribers.delete(listener); };
}
