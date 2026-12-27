import { useCallback, useEffect, useState } from 'react';
import { APP_VERSION } from '../lib/app-version';
import { compareVersions, fetchUpdateManifest, type OrythUpdateManifest } from '../lib/updates';
import Icon from './Icon';

type CheckState = 'checking' | 'available' | 'current' | 'error';

export default function UpdatesSection({ lang }: { lang: 'fa' | 'en' }) {
  const [manifest, setManifest] = useState<OrythUpdateManifest | null>(null);
  const [state, setState] = useState<CheckState>('checking');
  const [checkedAt, setCheckedAt] = useState<Date | null>(null);

  const check = useCallback(async () => {
    setState('checking');
    try {
      const result = await fetchUpdateManifest();
      setManifest(result);
      setCheckedAt(new Date());
      setState(compareVersions(result.latestVersion, APP_VERSION) > 0 ? 'available' : 'current');
    } catch {
      setState('error');
    }
  }, []);

  useEffect(() => { void check(); }, [check]);

  const hasStoreLink = Boolean(manifest?.storeUrl && /^https:\/\//i.test(manifest.storeUrl));
  const openStore = () => {
    if (!hasStoreLink || !manifest?.storeUrl) return;
    window.open(manifest.storeUrl, '_blank', 'noopener,noreferrer');
  };

  const copy = lang === 'fa' ? {
    current: 'برنامه به‌روز است',
    available: 'نسخهٔ جدید آماده است',
    checking: 'در حال بررسی نسخه‌های جدید…',
    error: 'بررسی نسخه ممکن نشد',
    retry: 'تلاش دوباره',
    update: 'به‌روزرسانی در مایکت',
    noLink: 'لینک انتشار مایکت پس از انتشار رسمی اینجا فعال می‌شود.',
    installed: 'نسخهٔ نصب‌شده',
    latest: 'آخرین نسخه',
    checked: 'آخرین بررسی',
    notes: 'تغییرات این نسخه',
    date: 'تاریخ انتشار',
    source: 'روش دریافت',
    myket: 'مایکت',
    unavailable: 'فعلاً امکان بررسی آنلاین وجود ندارد. اتصال اینترنت را بررسی کن.',
  } : {
    current: 'You are up to date',
    available: 'A new version is available',
    checking: 'Checking for updates…',
    error: 'Could not check for updates',
    retry: 'Try again',
    update: 'Update via Myket',
    noLink: 'The Myket listing link will be enabled after the official release.',
    installed: 'Installed version',
    latest: 'Latest version',
    checked: 'Last checked',
    notes: 'What’s new',
    date: 'Release date',
    source: 'Get updates from',
    myket: 'Myket',
    unavailable: 'Online update check is unavailable. Check your connection.',
  };

  const statusText = state === 'checking' ? copy.checking : state === 'error' ? copy.error : state === 'available' ? copy.available : copy.current;

  return (
    <section className="card settings-card update-panel">
      <div className="section-head">
        <h2 className="section-title row" style={{ gap: 7 }}>
          <Icon name="refresh-cw" size={16} color="var(--accent)" />Updates
        </h2>
        <span className="badge">{manifest?.channel === 'beta' ? 'BETA' : 'STABLE'}</span>
      </div>

      <div className={`update-status update-status-${state}`} role="status" aria-live="polite">
        <span className="update-status-icon">
          <Icon name={state === 'available' ? 'download' : state === 'error' ? 'alert-circle' : state === 'checking' ? 'loader' : 'check-circle'} size={21} />
        </span>
        <div className="grow">
          <strong>{statusText}</strong>
          <p className="tiny muted">{state === 'error' ? copy.unavailable : state === 'available' ? (manifest?.title || `ORYTH ${manifest?.latestVersion}`) : state === 'current' ? copy.current : copy.checking}</p>
        </div>
      </div>

      <div className="update-version-grid">
        <div><small>{copy.installed}</small><strong>{APP_VERSION}</strong></div>
        <div><small>{copy.latest}</small><strong>{manifest?.latestVersion || '—'}</strong></div>
      </div>

      {manifest?.notes?.length ? (
        <div className="update-notes">
          <h3>{copy.notes}</h3>
          <ul>{manifest.notes.map((note, index) => <li key={index}>{note}</li>)}</ul>
        </div>
      ) : null}

      <div className="update-meta">
        <span>{copy.source}: <strong>{copy.myket}</strong></span>
        {manifest?.releaseDate ? <span>{copy.date}: {manifest.releaseDate}</span> : null}
        {checkedAt ? <span>{copy.checked}: {checkedAt.toLocaleTimeString(lang === 'fa' ? 'fa-IR' : 'en-US', { hour: '2-digit', minute: '2-digit' })}</span> : null}
      </div>

      {state === 'available' ? (
        <button type="button" className="btn btn-primary btn-sm update-action" disabled={!hasStoreLink} onClick={openStore}>
          <Icon name="download" size={16} />{copy.update}
        </button>
      ) : null}
      {state === 'available' && !hasStoreLink ? <p className="tiny dim">{copy.noLink}</p> : null}
      {state === 'error' ? <button type="button" className="btn btn-sm btn-ghost update-action" onClick={() => void check()}>{copy.retry}</button> : null}
      {state === 'current' ? <button type="button" className="btn btn-sm btn-ghost update-action" onClick={() => void check()}>{copy.retry}</button> : null}
    </section>
  );
}
