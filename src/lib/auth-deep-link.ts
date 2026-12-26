import { App } from '@capacitor/app';

const CALLBACK_PROTOCOL = 'com.volpesla.oryth:';
const CALLBACK_HOST = 'auth';
const CALLBACK_PATH = '/callback';
let pendingToken: string | null = null;
let lastHandledUrl = '';
const subscribers = new Set<(token: string) => void>();

function acceptRecoveryUrl(rawUrl: string) {
  if (!rawUrl || rawUrl === lastHandledUrl) return;
  let parsed: URL;
  try { parsed = new URL(rawUrl); } catch { return; }
  if (parsed.protocol !== CALLBACK_PROTOCOL || parsed.hostname !== CALLBACK_HOST || parsed.pathname !== CALLBACK_PATH) return;
  const params = new URLSearchParams(parsed.hash.replace(/^#/, ''));
  if (params.get('type') !== 'recovery') return;
  const token = params.get('access_token');
  if (!token || token.length < 20) return;
  lastHandledUrl = rawUrl;
  pendingToken = token;
  subscribers.forEach((listener) => listener(token));
}

/** Install once at app startup so cold-start and already-open deep links are both handled. */
export function installAuthDeepLinkListener() {
  void App.addListener('appUrlOpen', ({ url }) => acceptRecoveryUrl(url));
  void App.getLaunchUrl().then((launch) => {
    if (launch?.url) acceptRecoveryUrl(launch.url);
  }).catch(() => undefined);
}

export function subscribeToPasswordRecovery(listener: (token: string) => void) {
  subscribers.add(listener);
  if (pendingToken) listener(pendingToken);
  return () => { subscribers.delete(listener); };
}

export function clearPendingPasswordRecovery() {
  pendingToken = null;
  lastHandledUrl = '';
}
