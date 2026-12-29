import { useCallback, useEffect, useState } from 'react';
import { Capacitor, registerPlugin } from '@capacitor/core';
import { APP_STABLE_VERSION, APP_VERSION } from '../lib/app-version';
import { approveOwnerRelease, compareVersions, createOwnerPreviewUrl, fetchUpdateManifest, type OrythUpdateManifest } from '../lib/updates';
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
  const [publishing, setPublishing] = useState(false);
  const [confirmPublish, setConfirmPublish] = useState(false);
  const [publishMessage, setPublishMessage] = useState('');
  const [openingPreview, setOpeningPreview] = useState(false);
  const [previewMessage, setPreviewMessage] = useState('');
  const installedVersion = manifest?.isOwner ? APP_VERSION : APP_STABLE_VERSION;

  const check = useCallback(async () => {
    setState('checking');
    setInstallMessage('');
    try {
      const result = await fetchUpdateManifest();
      setManifest(result);
      setCheckedAt(new Date());
      setState(compareVersions(result.latestVersion, result.isOwner ? APP_VERSION : APP_STABLE_VERSION) > 0 ? 'available' : 'current');
    } catch {
      setState('error');
    }
  }, []);

  useEffect(() => { void check(); }, [check]);

  const hasStoreLink = Boolean(
    manifest?.storeUrl?.startsWith('https://nyfkbsrgvqwhrdotanuy.supabase.co/storage/v1/object/sign/oryth-updates/'),
  );

  const installUpdate = async () => {
    if (!manifest?.storeUrl || !hasStoreLink || installing) return;
    setInstallMessage('');
    setInstalling(true);
    try {
      // Refresh the signed URL immediately before download; links are short-lived.
      const latest = await fetchUpdateManifest();
      if (compareVersions(latest.latestVersion, latest.isOwner ? APP_VERSION : APP_STABLE_VERSION) <= 0 || !latest.storeUrl) {
        setManifest(latest);
        setState('current');
        return;
      }
      setManifest(latest);
      if (!Capacitor.isNativePlatform()) {
        await Browser.open({ url: latest.storeUrl });
        return;
      }
      const permission = await ApkInstaller.canInstallPackages();
      if (!permission.allowed) {
        await ApkInstaller.openInstallPermissionSettings();
        setInstallMessage(lang === 'fa'
          ? 'اجازهٔ نصب برای ORYTH فعال نیست. در تنظیمات اندروید «اجازه از این منبع» را روشن کن؛ سپس به ORYTH برگرد و دوباره روی نصب بزن.'
          : 'Allow installs from ORYTH in Android settings, then return here and tap Install again.');
        return;
      }
      await ApkInstaller.downloadAndInstall({ url: latest.storeUrl });
    } catch (error) {
      const detail = error instanceof Error ? error.message : '';
      setInstallMessage(detail || (lang === 'fa' ? 'دریافت یا آماده‌سازی به‌روزرسانی ناموفق بود.' : 'Could not download or prepare the update.'));
    } finally {
      setInstalling(false);
    }
  };

  const openOnlinePreview = async () => {
    if (openingPreview) return;
    setOpeningPreview(true);
    setPreviewMessage('');
    try {
      const previewUrl = await createOwnerPreviewUrl();
      await Browser.open({ url: previewUrl });
    } catch (error) {
      setPreviewMessage(error instanceof Error ? error.message : 'امکان باز کردن پیش‌نمایش آنلاین وجود ندارد.');
    } finally {
      setOpeningPreview(false);
    }
  };

  const publishOwnerRelease = async () => {
    if (!confirmPublish || !manifest?.canApprove || publishing) return;
    setPublishing(true);
    setPublishMessage('');
    try {
      await approveOwnerRelease();
      setConfirmPublish(false);
      setPublishMessage(lang === 'fa'
        ? 'نسخه با موفقیت برای همهٔ کاربران منتشر شد.'
        : 'This version is now published for all ORYTH users.');
      await check();
    } catch (error) {
      setPublishMessage(error instanceof Error ? error.message : 'Could not publish this release.');
    } finally {
      setPublishing(false);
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
    latest: 'نسخهٔ قابل دریافت',
    checked: 'آخرین بررسی',
    notes: 'تغییرات این نسخه',
    date: 'تاریخ انتشار',
    preview: 'مشاهدهٔ نسخهٔ آنلاین',
    previewHint: 'این پیش‌نمایش فقط برای حساب تأییدشدهٔ مالک فعال است و پیوند آن پس از ۳۰ دقیقه منقضی می‌شود.',
    unavailable: 'فعلاً امکان بررسی آنلاین وجود ندارد. اتصال اینترنت را بررسی کن.',
    downloading: 'در حال دریافت APK داخل برنامه… پس از پایان، نصب‌کنندهٔ اندروید باز می‌شود.',
    confirm: 'نصب نهایی فقط پس از تأیید خودت در پنجرهٔ اندروید انجام می‌شود.',
    approve: 'تأیید و انتشار برای همه',
    confirmQuestion: 'با انتشار این نسخه، همهٔ کاربران ORYTH اعلان به‌روزرسانی دریافت می‌کنند. مطمئنی؟',
    yes: 'بله، برای همه منتشر کن',
    cancel: 'لغو',
  } : {
    current: 'You are up to date',
    available: 'A new version is available',
    checking: 'Checking for updates…',
    error: 'Could not check for updates',
    retry: 'Check again',
    update: 'Download and install in ORYTH',
    noLink: 'The new version download link is not available yet.',
    installed: 'Installed version',
    latest: 'Available version',
    checked: 'Last checked',
    notes: 'What’s new',
    date: 'Release date',
    preview: 'View online preview',
    previewHint: 'This preview is available only to the verified owner account. Its access link expires after 30 minutes.',
    unavailable: 'Online update check is unavailable. Check your connection.',
    downloading: 'Downloading the APK inside the app… Android’s installer will open when it finishes.',
    confirm: 'Android will ask you to confirm before replacing the installed app.',
    approve: 'Approve and publish to everyone',
    confirmQuestion: 'Publishing makes the update visible to every ORYTH user. Continue?',
    yes: 'Yes, publish to everyone',
    cancel: 'Cancel',
  };

  const statusText = state === 'checking' ? copy.checking : state === 'error' ? copy.error : state === 'available' ? copy.available : copy.current;

  return (
    <section className="card settings-card update-panel">
      <div className="section-head">
        <h2 className="section-title row" style={{ gap: 7 }}>
          <Icon name="refresh-cw" size={16} color="var(--accent)" />Updates
        </h2>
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
        <div><small>{copy.installed}</small><strong>{installedVersion}</strong></div>
        <div><small>{copy.latest}</small><strong>{manifest?.latestVersion || '—'}</strong></div>
      </div>

      {manifest?.notes?.length ? (
        <div className="update-notes">
          <h3>{copy.notes}</h3>
          <ul>{manifest.notes.map((note, index) => <li key={index}>{note}</li>)}</ul>
        </div>
      ) : null}

      <div className="update-meta">
        {manifest?.releaseDate ? <span>{copy.date}: {manifest.releaseDate}</span> : null}
        {checkedAt ? <span>{copy.checked}: {checkedAt.toLocaleTimeString(lang === 'fa' ? 'fa-IR' : 'en-US', { hour: '2-digit', minute: '2-digit' })}</span> : null}
      </div>

      {manifest?.isOwner ? (
        <>
          <button type="button" className="btn btn-sm update-action" disabled={openingPreview} onClick={() => void openOnlinePreview()}>
            <Icon name="external-link" size={16} />{openingPreview ? (lang === 'fa' ? 'در حال آماده‌سازی…' : 'Preparing preview…') : copy.preview}
          </button>
          <p className="tiny dim">{copy.previewHint}</p>
          {previewMessage ? <p className="tiny dim" role="alert">{previewMessage}</p> : null}
        </>
      ) : null}

      {state === 'available' ? (
        <button type="button" className="btn btn-primary btn-sm update-action" disabled={!hasStoreLink || installing} onClick={() => void installUpdate()}>
          <Icon name={installing ? 'loader' : 'download'} size={16} />{installing ? (lang === 'fa' ? 'در حال دریافت…' : 'Downloading…') : copy.update}
        </button>
      ) : null}
      {state === 'available' && !hasStoreLink ? <p className="tiny dim">{copy.noLink}</p> : null}
      {state === 'available' && hasStoreLink && !installMessage ? <p className="tiny dim">{copy.confirm}</p> : null}
      {installing ? <p className="tiny dim" role="status">{copy.downloading}</p> : null}
      {installMessage ? <p className="tiny dim" role="alert">{installMessage}</p> : null}

      {manifest?.canApprove && manifest.channel === 'owner' ? (
        <div className="update-owner-approval">
          <p className="tiny dim">{lang === 'fa' ? 'این نسخه فقط برای حساب مالک نمایش داده شده است. پس از بررسی، می‌توانی آن را عمومی کنی.' : 'This build is visible only to the owner account. Publish it after testing.'}</p>
          {!confirmPublish ? (
            <button type="button" className="btn btn-sm update-action" disabled={publishing} onClick={() => setConfirmPublish(true)}>
              <Icon name="shield-check" size={16} />{copy.approve}
            </button>
          ) : (
            <div className="update-publish-confirm">
              <p className="tiny" role="alert">{copy.confirmQuestion}</p>
              <div className="row">
                <button type="button" className="btn btn-primary btn-sm" disabled={publishing} onClick={() => void publishOwnerRelease()}>{publishing ? '…' : copy.yes}</button>
                <button type="button" className="btn btn-sm btn-ghost" disabled={publishing} onClick={() => setConfirmPublish(false)}>{copy.cancel}</button>
              </div>
            </div>
          )}
        </div>
      ) : null}
      {publishMessage ? <p className="tiny dim" role="status">{publishMessage}</p> : null}
      {state === 'error' || state === 'current' ? <button type="button" className="btn btn-sm btn-ghost update-action" onClick={() => void check()}>{copy.retry}</button> : null}
    </section>
  );
}
