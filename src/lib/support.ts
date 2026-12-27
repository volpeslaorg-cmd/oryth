import { getSupabaseConfig } from './supabase-config';
import type { OrythSession } from './supabase-auth';

export type SupportCategory = 'bug' | 'criticism' | 'suggestion' | 'support' | 'other';
export type SupportStatus = 'new' | 'reviewing' | 'resolved';

export interface SupportMessage {
  id: string;
  user_id: string;
  category: SupportCategory;
  message: string;
  status: SupportStatus;
  created_at: string;
  updated_at: string;
}

function headers(session: OrythSession, extra?: Record<string, string>): HeadersInit {
  const { publishableKey } = getSupabaseConfig();
  return {
    apikey: publishableKey,
    Authorization: `Bearer ${session.access_token}`,
    'Content-Type': 'application/json',
    ...extra,
  };
}

async function checked(response: Response): Promise<void> {
  if (response.ok) return;
  const body = await response.text().catch(() => '');
  let detail = body;
  try {
    const parsed = JSON.parse(body) as { message?: string; details?: string; hint?: string };
    detail = [parsed.message, parsed.details, parsed.hint].filter(Boolean).join(' — ') || body;
  } catch { /* Keep server text. */ }
  throw new Error(detail || `Support request failed (${response.status}).`);
}

export async function submitSupportMessage(
  session: OrythSession,
  category: SupportCategory,
  message: string,
): Promise<void> {
  const { url } = getSupabaseConfig();
  const response = await fetch(`${url}/rest/v1/support_messages`, {
    method: 'POST',
    headers: headers(session, { Prefer: 'return=minimal' }),
    body: JSON.stringify({ user_id: session.user.id, category, message: message.trim() }),
  });
  await checked(response);
}

export async function isSupportAdmin(session: OrythSession): Promise<boolean> {
  const { url } = getSupabaseConfig();
  const response = await fetch(`${url}/rest/v1/rpc/is_support_admin`, {
    method: 'POST',
    headers: headers(session),
    body: JSON.stringify({}),
  });
  await checked(response);
  return await response.json() as boolean;
}

export async function fetchSupportInbox(session: OrythSession): Promise<SupportMessage[]> {
  const { url } = getSupabaseConfig();
  const query = new URLSearchParams({
    select: 'id,user_id,category,message,status,created_at,updated_at',
    order: 'created_at.desc',
    limit: '200',
  });
  const response = await fetch(`${url}/rest/v1/support_messages?${query}`, {
    method: 'GET',
    headers: headers(session, { Accept: 'application/json' }),
  });
  await checked(response);
  return await response.json() as SupportMessage[];
}

export async function setSupportMessageStatus(
  session: OrythSession,
  id: string,
  status: SupportStatus,
): Promise<void> {
  const { url } = getSupabaseConfig();
  const query = new URLSearchParams({ id: `eq.${id}` });
  const response = await fetch(`${url}/rest/v1/support_messages?${query}`, {
    method: 'PATCH',
    headers: headers(session, { Prefer: 'return=minimal' }),
    body: JSON.stringify({ status }),
  });
  await checked(response);
}
