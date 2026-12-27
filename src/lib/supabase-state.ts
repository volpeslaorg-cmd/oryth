import type { AppData } from '../types';
import { getSupabaseConfig } from './supabase-config';
import { sanitizeData } from './storage';

export interface CloudAppState {
  user_id: string;
  schema_version: number;
  app_data: AppData;
  updated_at: string;
}

function headers(accessToken: string, extra?: Record<string, string>): HeadersInit {
  if (!accessToken.trim()) throw new Error('A valid signed-in session is required.');
  const { publishableKey } = getSupabaseConfig();
  return {
    apikey: publishableKey,
    Authorization: 'Bearer ' + accessToken,
    'Content-Type': 'application/json',
    ...extra,
  };
}

async function readError(response: Response): Promise<Error> {
  const body = await response.text().catch(() => '');
  let message = body;
  try {
    const parsed = JSON.parse(body) as { message?: string; error_description?: string; hint?: string; details?: string };
    message = [parsed.message, parsed.error_description, parsed.details, parsed.hint].filter(Boolean).join(' — ') || body;
  } catch {
    // Keep the plain response text for diagnostics.
  }
  if (response.status === 409 || /duplicate key|unique constraint/i.test(message)) {
    return new Error('A cloud backup already exists. Check the latest cloud copy before choosing whether to replace it.');
  }
  return new Error(message || 'Supabase request failed (' + response.status + ').');
}

function safeSnapshot(localData: AppData): AppData {
  if (localData.sampleActive) {
    throw new Error('Sample/demo data cannot be uploaded to a personal cloud account.');
  }
  return {
    ...localData,
    ai: { ...localData.ai, apiKey: '' },
    sampleActive: false,
  };
}

/** Fetches only the signed-in user's snapshot. RLS remains the authority. */
export async function fetchCloudAppState(userId: string, accessToken: string): Promise<CloudAppState | null> {
  if (!userId.trim()) throw new Error('Missing authenticated user ID.');
  const { url } = getSupabaseConfig();
  const query = new URLSearchParams({
    select: 'user_id,schema_version,app_data,updated_at',
    user_id: 'eq.' + userId,
    limit: '1',
  });
  const response = await fetch(url + '/rest/v1/user_app_state?' + query, {
    method: 'GET',
    headers: headers(accessToken, { Accept: 'application/json' }),
  });
  if (!response.ok) throw await readError(response);
  const rows = await response.json() as CloudAppState[];
  const row = rows[0];
  if (!row) return null;
  const normalized = sanitizeData(row.app_data);
  if (!normalized) throw new Error('The cloud backup could not be read safely. Your saved copy was not changed.');
  return { ...row, app_data: normalized };
}

/**
 * First transfer is insert-only. It can never silently replace an existing
 * cloud backup, including when another device creates one after the pre-check.
 */
export async function createCloudAppState(userId: string, accessToken: string, localData: AppData): Promise<CloudAppState> {
  if (!userId.trim()) throw new Error('Missing authenticated user ID.');
  const { url } = getSupabaseConfig();
  const response = await fetch(url + '/rest/v1/user_app_state', {
    method: 'POST',
    headers: headers(accessToken, {
      Prefer: 'return=representation',
      Accept: 'application/json',
    }),
    body: JSON.stringify({
      user_id: userId,
      schema_version: 2,
      app_data: safeSnapshot(localData),
    }),
  });
  if (!response.ok) throw await readError(response);
  const rows = await response.json() as CloudAppState[];
  if (!rows[0]) throw new Error('Supabase saved the request but returned no app-state row.');
  return rows[0];
}

/**
 * Replaces a cloud snapshot only if it is still the exact version the user
 * reviewed. This compare-and-swap guard prevents stale screens/devices from
 * overwriting a newer backup.
 */
export async function replaceCloudAppState(
  userId: string,
  accessToken: string,
  localData: AppData,
  expectedUpdatedAt: string,
): Promise<CloudAppState> {
  if (!userId.trim()) throw new Error('Missing authenticated user ID.');
  if (!expectedUpdatedAt.trim()) throw new Error('Check the cloud backup again before replacing it.');
  const { url } = getSupabaseConfig();
  const query = new URLSearchParams({
    user_id: 'eq.' + userId,
    updated_at: 'eq.' + expectedUpdatedAt,
    select: 'user_id,schema_version,app_data,updated_at',
  });
  const response = await fetch(url + '/rest/v1/user_app_state?' + query, {
    method: 'PATCH',
    headers: headers(accessToken, {
      Prefer: 'return=representation',
      Accept: 'application/json',
    }),
    body: JSON.stringify({
      schema_version: 2,
      app_data: safeSnapshot(localData),
    }),
  });
  if (!response.ok) throw await readError(response);
  const rows = await response.json() as CloudAppState[];
  if (!rows[0]) {
    throw new Error('The cloud backup changed since you checked it. Nothing was replaced; check the cloud backup again.');
  }
  return rows[0];
}
