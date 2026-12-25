import type { AppData } from '../types';
import { getSupabaseConfig } from './supabase-config';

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
    Authorization: `Bearer ${accessToken}`,
    'Content-Type': 'application/json',
    ...extra,
  };
}

async function readError(response: Response): Promise<Error> {
  const body = await response.text().catch(() => '');
  let message = body;
  try {
    const parsed = JSON.parse(body) as { message?: string; error_description?: string; hint?: string };
    message = [parsed.message, parsed.error_description, parsed.hint].filter(Boolean).join(' — ') || body;
  } catch {
    // Keep the plain response text for diagnostics.
  }
  return new Error(message || `Supabase request failed (${response.status}).`);
}

/**
 * Fetches only the signed-in user's snapshot. RLS remains the authority;
 * userId is a filter, not an authorization mechanism.
 */
export async function fetchCloudAppState(
  userId: string,
  accessToken: string,
): Promise<CloudAppState | null> {
  if (!userId.trim()) throw new Error('Missing authenticated user ID.');
  const { url } = getSupabaseConfig();
  const query = new URLSearchParams({
    select: 'user_id,schema_version,app_data,updated_at',
    user_id: `eq.${userId}`,
    limit: '1',
  });
  const response = await fetch(`${url}/rest/v1/user_app_state?${query}`, {
    method: 'GET',
    headers: headers(accessToken, { Accept: 'application/json' }),
  });
  if (!response.ok) throw await readError(response);
  const rows = (await response.json()) as CloudAppState[];
  return rows[0] ?? null;
}

/**
 * Uploads a local snapshot without ever syncing the user's AI provider key.
 * Demo/sample data is deliberately blocked from cloud upload.
 */
export async function saveCloudAppState(
  userId: string,
  accessToken: string,
  localData: AppData,
): Promise<CloudAppState> {
  if (!userId.trim()) throw new Error('Missing authenticated user ID.');
  if (localData.sampleActive) {
    throw new Error('Sample/demo data cannot be uploaded to a personal cloud account.');
  }

  const { url } = getSupabaseConfig();
  const safeData: AppData = {
    ...localData,
    ai: { ...localData.ai, apiKey: '' },
    sampleActive: false,
  };

  const response = await fetch(`${url}/rest/v1/user_app_state?on_conflict=user_id`, {
    method: 'POST',
    headers: headers(accessToken, {
      Prefer: 'resolution=merge-duplicates,return=representation',
      Accept: 'application/json',
    }),
    body: JSON.stringify({
      user_id: userId,
      schema_version: 2,
      app_data: safeData,
    }),
  });
  if (!response.ok) throw await readError(response);
  const rows = (await response.json()) as CloudAppState[];
  if (!rows[0]) throw new Error('Supabase saved the request but returned no app-state row.');
  return rows[0];
}
