import { useState } from 'react';
import { getSupabaseConfig } from '../lib/supabase-config';
import { getFreshSession, type OrythSession } from '../lib/supabase-auth';
import Icon from './Icon';

type PreviewResponse = { previewUrl?: string; expiresAt?: string; error?: string };

export default function OwnerPreviewSection({ lang }: { lang: 'fa' | 'en' }) {
  const fa = lang === 'fa';
  const [busy, setBusy] = useState(false);
  const [previewUrl, setPreviewUrl] = useState('');
  const [expiresAt, setExpiresAt] = useState('');
  const [message, setMessage] = useState('');

  const createPreview = async () => {
    if (busy) return;
    setBusy(true);
    setMessage('');
    setPreviewUrl('');
    setExpiresAt('');
    try {
      const session: OrythSession | null = await getFreshSession();
      if (!session) throw new Error(fa ? 'نشست ورود پیدا نشد؛ دوباره وارد حساب شو.' : 'No active sign-in session. Please sign in again.');

      const { url, publishableKey } = getSupabaseConfig();
      const response = await fetch(`${url}/functions/v1/oryth-preview`, {
        method: 'POST',
        headers: {
          apikey: publishableKey,
          Authorization: `Bearer ${session.access_token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ action: 'create-session' }),
      });
      const result = await response.json().catch(() => ({})) as PreviewResponse;
      if (!response.ok) {
        if (response.status === 403) {
          throw new Error(fa ? 'این حساب مجوز مالک ORYTH را ندارد.' : 'This account is not authorized as the ORYTH owner.');
        }
        throw new Error(result.error || (fa ? 'ساخت لینک پیش‌نمایش ناموفق بود.' : 'Could not create the preview link.'));
      }

      const expectedOrigin = new URL(url).origin;
      const parsed = new URL(result.previewUrl || '');
      if (
        parsed.origin !== expectedOrigin ||
        !parsed.pathname.startsWith('/functions/v1/oryth-preview/') ||
        !/^[a-f0-9]{64}$/i.test(parsed.pathname.split('/')[4] || '') ||
        !parsed.pathname.endsWith('/index.html') ||
        !result.expiresAt
      ) {
        throw new Error(fa ? 'پاسخ سرور پیش‌نمایش معتبر نیست.' : 'The preview server returned an invalid session link.');
      }

      setPreviewUrl(parsed.toString());
      setExpiresAt(result.expiresAt);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : (fa ? 'خطای نامشخص هنگام ساخت لینک.' : 'An unexpected error occurred while creating the link.'));
    } finally {
      setBusy(false);
    }
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(previewUrl);
      setMessage(fa ? 'لینک پیش‌نمایش کپی شد.' : 'Preview link copied.');
    } catch {
      setMessage(fa ? 'کپی خودکار انجام نشد؛ لینک را دستی انتخاب کن.' : 'Copy failed. Select and copy the link manually.');
    }
  };

  return (
    <section className="card settings-card" style={{ marginTop: 16 }}>
      <div className="section-head">
        <h2 className="section-title"><Icon name="monitor" size={16} color="var(--accent)" />{fa ? 'پیش‌نمایش آنلاین مالک' : 'Owner web preview'}</h2>
      </div>
      <p className="tiny muted" style={{ lineHeight: 1.8 }}>
        {fa
          ? 'لینک خصوصی برای مشاهدهٔ نسخهٔ وب ORYTH ساخته می‌شود. لینک پس از ۳۰ دقیقه منقضی می‌شود و فقط نشست مجاز مالک می‌تواند آن را دریافت کند.'
          : 'Create a private link to view the ORYTH web build. The link expires after 30 minutes and only an authorized owner session can request it.'}
      </p>
      <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void createPreview()}>
        {busy
          ? (fa ? 'در حال ساخت لینک…' : 'Creating link…')
          : (fa ? 'ساخت لینک پیش‌نمایش' : 'Create preview link')}
      </button>
      {previewUrl && (
        <div className="field" style={{ marginTop: 12, padding: 12, border: '1px solid var(--accent)', borderRadius: 12 }}>
          <strong>{fa ? 'لینک آماده است' : 'Preview link is ready'}</strong>
          <a
            href={previewUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="ltr"
            style={{ display: 'block', marginTop: 8, overflowWrap: 'anywhere', fontSize: 12 }}
          >
            {previewUrl}
          </a>
          <p className="tiny dim" style={{ marginTop: 8 }}>
            {fa ? 'اعتبار تا: ' : 'Expires: '}{new Date(expiresAt).toLocaleString(fa ? 'fa-IR' : 'en-US')}
          </p>
          <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-ghost" onClick={() => void copyLink()}>
              <Icon name="copy" size={15} />{fa ? 'کپی لینک' : 'Copy link'}
            </button>
            <a className="btn btn-primary" href={previewUrl} target="_blank" rel="noopener noreferrer" style={{ textDecoration: 'none' }}>
              <Icon name="external-link" size={15} />{fa ? 'باز کردن پیش‌نمایش' : 'Open preview'}
            </a>
          </div>
        </div>
      )}
      {message && <p className="account-message" role="status" style={{ overflowWrap: 'anywhere', marginTop: 10 }}>{message}</p>}
    </section>
  );
}
