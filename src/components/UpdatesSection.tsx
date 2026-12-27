import { useCallback, useEffect, useState } from 'react';
import { Capacitor, registerPlugin } from '@capacitor/core';
import { APP_VERSION } from '../lib/app-version';
import { compareVersions, fetchUpdateManifest, type OrythUpdateManifest } from '../lib/updates';
import Icon from './Icon';
import { Browser } from '@capacitor/browser';

type CheckState = 'checking' | 'available' | 'current' | 'error';

interface ApkInstallerPlugin {
  canInstallPackages(): Promise<{ allowed: boolean }>;
  openInstallPermissionSettings(): Promise<void>;
  downloadAndInstall(options: { url: string }): Promise<void>;
}

const ApkInstaller = registerPlugin<ApkInstallerPlugin>('ApkInstaller');

export default function UpdatesSection({ lang }: { lang: 'fa' | 'en' }) {
  const [manifest, setManifest] = useState<OrythUpdateManifest | null>(null);
  const [state, setState] = useState<CheckState>('checking');
  const [checkedAt, setCheckedAt] = useState<Date | null>(null);
  const [installing, setInstalling] = useState(false);
  const [installMessage, setInstallMessage] = useState('');

  const check = useCallback(async () => {
    setState('checking');
    setInstallMessage('');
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

  const hasStoreLink = Boolean(manifest?.storeUrl && /^https:\/\/github\.com\/volpeslaorg-cmd\/oryth\/releases\//i.test(manifest.storeUrl));

  const installUpdate = async () => {
    if (!manifest?.storeUrl || !hasStoreLink || installing) return;
    setInstallMessage('');
    if (!Capacitor.isNativePlatform()) {
      try {
        await Browser.open({ url: manifest.storeUrl });
      } catch {
        setInstallMessage(lang === 'fa' ? 'باز کردن لینک دانلود ممکن نشد.' : 'Could not open the download link.');
      }
      return;
    }

    setInstalling(true);
    try {
      const permission = await ApkInstaller.canInstallPackages();
      if (!permission.allowed) {
        await ApkInstaller.openInstallPermissionSettings();
        setInstallMessage(lang === 'fa'
          ? 'اجازهٔ نصب برای ORYTH فعال نیست. در صفحهٔ تنظیمات، «اجازه از این منبع» را روشن کن؛ سپس به ORYTH برگرد و دوباره روی نصب بزن.'
          : 'Allow installs from ORYTH in Android settings, then return here and tap Install again.');
        return;
      }
      await ApkInstaller.downloadAndInstall({ url: manifest.storeUrl });
    } catch (error) {
      const detail = error instanceof Error ? error.message : '';
      setInstallMessage(detail || (lang === 'fa' ? 'دریافت یا آماده‌سازی به‌روزرسانی ناموفق بود.' : 'Could not download or prepare the update.'));
    } finally {
      setInstalling(false);
    }
  };

  const copy = lang === 'fa' ? {
    current: 'برنامه به‌روز است',
    available: 'نسخهٔ جدید آماده است',
    checking: 'در حال بررسی نسخه‌های جدید…',
    error: 'بررسی نسخه ممکن نشد',
    retry: 'بررسی دوباره',
    update: 'دریافت و نصب داخل ORYTH',
    noLink: 'لینک دریافت نسخهٔ جدید هنوز فعال نیست.',
    installed: 'نسخهٔ نصب‌شده',
    latest: 'آخرین نسخه',
    checked: 'آخرین بررسی',
    notes: 'تغییرات این نسخه',
    date: 'تاریخ انتشار',
    source: 'منبع به‌روزرسانی',
    github: 'سرور رسمی ORYTH',
    unavailable: 'فعلاً امکان بررسی آنلاین وجود ندارد. اتصال اینترنت را بررسی کن.',
    downloading: 'در حال دریافت APK درون برنامه… پس از پایان، نصب‌کنندهٔ اندروید باز می‌شود.',
    confirm: 'اندروید قبل از جایگزینی نسخهٔ فعلی، تأیید نهایی را از تو می‌گیرد.',
  } : {
    current: 'You are up to date',
    available: 'A new version is available',
    checking: 'Checking for updates…',
    error: 'Could not check for updates',
    retry: 'Check again',
    update: 'Download and install in ORYTH',
    noLink: 'The new version download link is not available yet.',
    installed: 'Installed version',
    latest: 'Latest version',
    checked: 'Last checked',
    notes: 'What’s new',
    date: 'Release date',
    source: 'Update source',
    github: 'Official ORYTH server',
    unavailable: 'Online update check is unavailable. Check your connection.',
    downloading: 'Downloading the APK inside the app… Android’s installer will open when it finishes.',
    confirm: 'Android will ask you to confirm before replacing the installed app.',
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
        <span>{copy.source}: <strong>{copy.github}</strong></span>
        {manifest?.releaseDate ? <span>{copy.date}: {manifest.releaseDate}</span> : null}
        {checkedAt ? <span>{copy.checked}: {checkedAt.toLocaleTimeString(lang === 'fa' ? 'fa-IR' : 'en-US', { hour: '2-digit', minute: '2-digit' })}</span> : null}
      </div>

      {state === 'available' ? (
        <button type="button" className="btn btn-primary btn-sm update-action" disabled={!hasStoreLink || installing} onClick={() => void installUpdate()}>
          <Icon name={installing ? 'loader' : 'download'} size={16} />{installing ? (lang === 'fa' ? 'در حال دریافت…' : 'Downloading…') : copy.update}
        </button>
      ) : null}
      {state === 'available' && !hasStoreLink ? <p className="tiny dim">{copy.noLink}</p> : null}
      {state === 'available' && hasStoreLink && !installMessage ? <p className="tiny dim">{copy.confirm}</p> : null}
      {installing ? <p className="tiny dim" role="status">{copy.downloading}</p> : null}
      {installMessage ? <p className="tiny dim" role="alert">{installMessage}</p> : null}
      {state === 'error' || state === 'current' ? <button type="button" className="btn btn-sm btn-ghost update-action" onClick={() => void check()}>{copy.retry}</button> : null}
    </section>
  );
}
