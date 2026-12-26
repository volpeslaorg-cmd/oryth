import { useEffect, useState } from 'react';
import { useApp } from '../state';
import { isSupabaseConfigured } from '../lib/supabase-config';
import { getFreshSession, readSession, revokeSession, signOutLocal, startGoogleSignIn, type OrythSession } from '../lib/supabase-auth';
import { subscribeToGoogleSignIn } from '../lib/auth-deep-link';
import { createCloudAppState, fetchCloudAppState, replaceCloudAppState, type CloudAppState } from '../lib/supabase-state';
import Icon from '../components/Icon';

export default function AccountSection({ lang }: { lang: 'fa' | 'en' }) {
  const app = useApp();
  const fa = lang === 'fa';
  const [session, setSession] = useState<OrythSession | null>(() => readSession());
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [cloudExists, setCloudExists] = useState<boolean | null>(null);
  const [pendingCloud, setPendingCloud] = useState<CloudAppState | null>(null);

  useEffect(() => subscribeToGoogleSignIn((next) => {
    setSession(next);
    setMessage(fa ? 'با موفقیت از طریق گوگل وارد شدی. حالا می‌توانی اطلاعات مهمان را به فضای ابری منتقل کنی.' : 'Signed in with Google. You can now transfer your guest data to the cloud.');
  }), [fa]);

  useEffect(() => {
    if (!session) return;
    let active = true;
    void getFreshSession().then((fresh) => {
      if (active && fresh) setSession(fresh);
    }).catch(() => {
      if (active) {
        signOutLocal();
        setSession(null);
        setMessage(fa ? 'نشست ورود منقضی شده؛ دوباره با گوگل وارد شو.' : 'Your session expired. Please sign in with Google again.');
      }
    });
    return () => { active = false; };
  }, []);

  const inspectCloud = async () => {
    if (!session) return;
    setBusy(true); setMessage('');
    try {
      const current = await getFreshSession();
      if (!current) throw new Error(fa ? 'نشست ورود منقضی شده؛ دوباره وارد شو.' : 'Your session expired. Please sign in again.');
      setSession(current);
      const cloud = await fetchCloudAppState(current.user.id, current.access_token);
      setPendingCloud(cloud);
      setCloudExists(!!cloud);
      if (!cloud) setMessage(fa ? 'هنوز نسخه‌ای در فضای ابری نیست. می‌توانی اطلاعات همین گوشی را منتقل کنی.' : 'No cloud backup exists yet. You can upload this device data.');
      else setMessage(fa ? 'نسخهٔ ابری پیدا شد. خودت انتخاب کن کدام نسخه حفظ شود؛ هیچ اطلاعاتی خودکار جایگزین نمی‌شود.' : 'A cloud backup exists. Choose which copy to keep; nothing is overwritten automatically.');
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Cloud check failed.'); }
    finally { setBusy(false); }
  };

  const uploadLocal = async () => {
    if (!session) return;
    setBusy(true); setMessage('');
    try {
      const current = await getFreshSession();
      if (!current) throw new Error(fa ? 'نشست ورود منقضی شده؛ دوباره وارد شو.' : 'Your session expired. Please sign in again.');
      setSession(current);
      await createCloudAppState(current.user.id, current.access_token, app.data);
      const saved = await fetchCloudAppState(current.user.id, current.access_token);
      setCloudExists(!!saved); setPendingCloud(saved);
      setMessage(fa ? 'اطلاعات این دستگاه بدون جایگزین‌کردن نسخهٔ قبلی در فضای ابری ذخیره شد.' : 'This device data was safely transferred without replacing an existing cloud backup.');
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Cloud upload failed.'); }
    finally { setBusy(false); }
  };

  const replaceCloud = async () => {
    if (!session || !pendingCloud) return;
    setBusy(true); setMessage('');
    try {
      const current = await getFreshSession();
      if (!current) throw new Error(fa ? 'نشست ورود منقضی شده؛ دوباره وارد شو.' : 'Your session expired. Please sign in again.');
      setSession(current);
      await replaceCloudAppState(current.user.id, current.access_token, app.data, pendingCloud.updated_at);
      const latest = await fetchCloudAppState(current.user.id, current.access_token);
      setCloudExists(true); setPendingCloud(latest);
      setMessage(fa ? 'نسخهٔ ابری با اطلاعات این گوشی جایگزین شد.' : 'The cloud backup was replaced with this device data.');
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Cloud replacement failed.'); }
    finally { setBusy(false); }
  };

  const restoreCloud = () => {
    if (!pendingCloud) return;
    app.replaceAll(pendingCloud.app_data);
    setMessage(fa ? 'اطلاعات ابری روی این دستگاه بارگذاری شد.' : 'Cloud data was restored to this device.');
    setPendingCloud(null);
  };

  const signOut = async () => {
    setBusy(true);
    let remoteRevoked = true;
    try { if (session) await revokeSession(session); }
    catch { remoteRevoked = false; }
    finally {
      signOutLocal(); setSession(null); setCloudExists(null); setPendingCloud(null); setBusy(false);
      setMessage(remoteRevoked
        ? (fa ? 'از حساب خارج شدی. اطلاعات محلی این گوشی حفظ شده است.' : 'Signed out. Local data on this device has been kept.')
        : (fa ? 'از این گوشی خارج شدی و اطلاعات محلی حفظ شد؛ اما لغو نشست ابری تأیید نشد.' : 'Signed out locally and kept local data, but remote session revocation could not be confirmed.'));
    }
  };

  if (!isSupabaseConfigured) return <section className="card settings-card">
    <h2 className="section-title">{fa ? 'حساب ORYTH' : 'ORYTH account'}</h2>
    <p className="tiny muted">{fa ? 'ورود مهمان فعال است؛ تنظیمات اتصال Supabase در نسخهٔ برنامه موجود نیست.' : 'Guest mode is available, but Supabase build configuration is missing.'}</p>
  </section>;

  return <section className="card settings-card">
    <div className="section-head"><h2 className="section-title row" style={{ gap: 7 }}><Icon name="cloud" size={17} color="var(--accent)" />{fa ? 'حساب و پشتیبان ابری' : 'Account & cloud backup'}</h2></div>
    {!session ? <>
      <p className="tiny muted" style={{ lineHeight: 1.8 }}>{fa ? 'بدون حساب هم می‌توانی از ORYTH استفاده کنی. با حساب گوگل وارد شو تا بتوانی پیشرفتت را به‌صورت دستی در فضای ابری ذخیره و بین دستگاه‌ها منتقل کنی.' : 'You can use ORYTH without an account. Sign in with Google to manually back up and transfer your progress between devices.'}</p>
      <button type="button" className="btn btn-primary" disabled={busy} onClick={() => {
        setBusy(true); setMessage(fa ? 'در حال ساخت حساب مهمان ابری…' : 'Creating a cloud guest account…');
        void import('../lib/supabase-auth').then(({ startAnonymousCloudSignIn }) => startAnonymousCloudSignIn()).then((next) => {
          setSession(next);
          setMessage(fa ? 'حساب مهمان ابری ساخته شد. اطلاعات گوشی هنوز جداست؛ برای انتقال، دکمهٔ انتقال را بزن.' : 'Cloud guest account created. Device data is still separate; use Upload to transfer it.');
        }).catch((error) => setMessage(error instanceof Error ? error.message : 'Could not create a cloud guest account.')).finally(() => setBusy(false));
      }}>
        {fa ? 'ادامه با حساب مهمان ابری' : 'Continue with cloud guest'}
      </button>
      <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => { setBusy(true); setMessage(fa ? 'در حال باز کردن ورود گوگل…' : 'Opening Google sign-in…'); void startGoogleSignIn().catch((error) => { setBusy(false); setMessage(error instanceof Error ? error.message : 'Could not open Google sign-in.'); }); }}>
        <span aria-hidden="true" style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 22, height: 22, marginInlineEnd: 8, borderRadius: 5, background: '#fff', color: '#4285F4', fontWeight: 800 }}>G</span>
        {fa ? 'ورود با حساب گوگل' : 'Continue with Google'}
      </button>
    </> : <>
      <p className="tiny muted">{fa ? 'واردشده با:' : 'Signed in as:'} <b className="ltr">{session.user.email || 'Google account'}</b></p>
      <p className="tiny muted">{fa ? 'پیشرفت فعلی همچنان روی گوشی ذخیره می‌شود؛ انتقال ابری را خودت کنترل می‌کنی.' : 'Progress is still saved locally; you control cloud transfers.'}</p>
      <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void inspectCloud()}>{fa ? 'بررسی نسخهٔ ابری' : 'Check cloud backup'}</button>
      {cloudExists === false && <button type="button" className="btn" disabled={busy || app.data.sampleActive} onClick={() => void uploadLocal()}>{fa ? 'انتقال اطلاعات این گوشی به حساب' : 'Upload this device data'}</button>}
      {cloudExists === true && <div className="field">
        <p className="tiny dim">{fa ? 'نسخهٔ ابری و نسخهٔ این گوشی جدا نگه داشته شده‌اند؛ هیچ‌کدام خودکار جایگزین نمی‌شوند.' : 'Cloud and device copies are kept separate; neither is overwritten automatically.'}</p>
        <button type="button" className="btn" disabled={busy} onClick={restoreCloud}>{fa ? 'جایگزینی اطلاعات گوشی با نسخهٔ ابری' : 'Restore cloud copy to this device'}</button>
        <button type="button" className="btn btn-ghost" disabled={busy || app.data.sampleActive} onClick={() => void replaceCloud()}>{fa ? 'جایگزینی نسخهٔ ابری با اطلاعات این گوشی' : 'Replace cloud copy with this device data'}</button>
      </div>}
      {app.data.sampleActive && <p className="tiny dim">{fa ? 'برای جلوگیری از انتقال دادهٔ نمایشی، ابتدا از حالت نمونه خارج شو.' : 'Sample/demo data cannot be uploaded. Exit sample mode first.'}</p>}
      <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => void signOut()}>{fa ? 'خروج از حساب' : 'Sign out'}</button>
    </>}
    {message && <p className="tiny" role="status" style={{ lineHeight: 1.8, overflowWrap: 'anywhere' }}>{message}</p>}
  </section>;
}
