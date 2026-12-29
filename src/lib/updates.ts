import { getSupabaseConfig } from './supabase-config';
import { getFreshSession } from './supabase-auth';

export interface OrythUpdateManifest {
  app: 'ORYTH';
  channel: 'owner' | 'stable';
  latestVersion: string;
  publicVersion?: string;
  minimumSupportedVersion?: string;
  releaseDate?: string;
  store: 'supabase';
  storeUrl: string;
  title?: string;
  notes: string[];
  canApprove: boolean;
  isOwner: boolean;
}

const UPDATE_FUNCTION = '/functions/v1/oryth-updates';

export function compareVersions(left: string, right: string): number {
  const parse = (value: string) => value.split(/[+-]/, 1)[0].split('.').map((part) => {
    const number = Number.parseInt(part, 10);
    return Number.isFinite(number) ? number : 0;
  });
  const a = parse(left);
  const b = parse(right);
  for (let index = 0; index < Math.max(a.length, b.length); index += 1) {
    const difference = (a[index] ?? 0) - (b[index] ?? 0);
    if (difference !== 0) return difference > 0 ? 1 : -1;
  }
  return 0;
}

async function callUpdateFunction(action: 'manifest' | 'approve'): Promise<Record<string, unknown>> {
  const { url, publishableKey } = getSupabaseConfig();
  const session = await getFreshSession().catch(() => null);
  const response = await fetch(url + UPDATE_FUNCTION, {
    method: 'POST',
    cache: 'no-store',
    headers: {
      apikey: publishableKey,
      'Content-Type': 'application/json',
      ...(session?.access_token ? { Authorization: 'Bearer ' + session.access_token } : {}),
    },
    body: JSON.stringify({ action }),
  });
  const data = await response.json().catch(() => ({})) as Record<string, unknown>;
  if (!response.ok) {
    throw new Error(typeof data.error === 'string' ? data.error : 'ORYTH update service is unavailable.');
  }
  return data;
}

export async function fetchUpdateManifest(): Promise<OrythUpdateManifest> {
  const data = await callUpdateFunction('manifest');
  if (
    data.app !== 'ORYTH' ||
    typeof data.latestVersion !== 'string' ||
    !/^\d+\.\d+\.\d+/.test(data.latestVersion) ||
    data.store !== 'supabase' ||
    typeof data.storeUrl !== 'string' ||
    !/^https:\/\/nyfkbsrgvqwhrdotanuy\.supabase\.co\/storage\/v1\/object\/sign\/oryth-updates\//i.test(data.storeUrl)
  ) {
    throw new Error('The update information is invalid.');
  }
  return {
    app: 'ORYTH',
    channel: data.channel === 'owner' ? 'owner' : 'stable',
    latestVersion: data.latestVersion,
    publicVersion: typeof data.publicVersion === 'string' ? data.publicVersion : undefined,
    minimumSupportedVersion: typeof data.minimumSupportedVersion === 'string' ? data.minimumSupportedVersion : undefined,
    releaseDate: typeof data.releaseDate === 'string' ? data.releaseDate : undefined,
    store: 'supabase',
    storeUrl: data.storeUrl,
    title: typeof data.title === 'string' ? data.title : undefined,
    notes: Array.isArray(data.notes) ? data.notes.filter((item): item is string => typeof item === 'string') : [],
    canApprove: data.canApprove === true,
    isOwner: data.isOwner === true,
  };
}

export async function approveOwnerRelease(): Promise<void> {
  await callUpdateFunction('approve');
}


/** Creates a short-lived owner-only session for the private online preview. */
export async function createOwnerPreviewUrl(): Promise<string> {
  const { url, publishableKey } = getSupabaseConfig();
  const session = await getFreshSession();
  if (!session?.access_token) throw new Error('ابتدا با حساب مالک ORYTH وارد شو.');
  const response = await fetch(url + '/functions/v1/oryth-preview', {
    method: 'POST',
    cache: 'no-store',
    headers: {
      apikey: publishableKey,
      Authorization: 'Bearer ' + session.access_token,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ action: 'create-session' }),
  });
  const data = await response.json().catch(() => ({})) as Record<string, unknown>;
  if (!response.ok) {
    throw new Error(typeof data.error === 'string' ? data.error : 'امکان ساخت نشست امن پیش‌نمایش وجود ندارد.');
  }
  const previewUrl = typeof data.previewUrl === 'string' ? data.previewUrl : '';
  if (!previewUrl.startsWith(url + '/functions/v1/oryth-preview/')) {
    throw new Error('آدرس پیش‌نمایش آنلاین معتبر نیست.');
  }
  return previewUrl;
}
