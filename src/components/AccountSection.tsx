import { useEffect, useState } from 'react';
import { useApp } from '../state';
import { isSupabaseConfigured } from '../lib/supabase-config';
import { getFreshSession, readSession, revokeSession, sendPasswordReset, signInWithEmail, signOutLocal, signUpWithEmail, updatePasswordWithRecoveryToken, type OrythSession } from '../lib/supabase-auth';
import { subscribeToPasswordRecovery, clearPendingPasswordRecovery } from '../lib/auth-deep-link';
import { createCloudAppState, fetchCloudAppState, replaceCloudAppState } from '../lib/supabase-state';
import Icon from '../components/Icon';

type Mode = 'signup' | 'signin';
export default function AccountSection({ lang }: { lang: 'fa' | 'en' }) {
  const app = useApp();
  const fa = lang === 'fa';
  const [session, setSession] = useState<OrythSession | null>(() => readSession());
  const [mode, setMode] = useState<Mode>('signup');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [cloudExists, setCloudExists] = useState<boolean | null>(null);
  const [pendingCloud, setPendingCloud] = useState<import('../lib/supabase-state').CloudAppState | null>(null);
  const [recoveryToken, setRecoveryToken] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState('');

  useEffect(() => subscribeToPasswordRecovery((token) => {
    setRecoveryToken(token);
    setPassword('');
    setNewPassword('');
    setMessage(fa ? 'لینک بازیابی تأیید شد؛ رمز جدیدت را وارد کن.' : 'Recovery link verified. Enter your new password.');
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
        setMessage(fa ? 'نشست ورود منقضی شده؛ دوباره وارد شو.' : 'Your session expired. Please sign in again.');
      }
    });
    return () => { active = false; };
  }, []);

  const onAuth = async () => {
    setBusy(true); setMessage('');
    try {
      if (!isSupabaseConfigured) throw new Error(fa ? 'تنظیمات اتصال Supabase در بیلد برنامه موجود نیست.' : 'Supabase build configuration is missing.');
      if (!email.trim() || !/^\S+@\S+\.\S+$/.test(email.trim())) throw new Error(fa ? 'ایمیل معتبر وارد کن.' : 'Enter a valid email address.');
      if (password.length < 8) throw new Error(fa ? 'رمز عبور باید حداقل ۸ نویسه باشد.' : 'Password must be at least 8 characters.');
      if (mode === 'signup') {
        const result = await signUpWithEmail(email, password);
        if (!result.session) {
          setMessage(fa ? 'حساب ساخته شد. ایمیلت را برای تأیید بررسی کن؛ سپس از بخش ورود وارد شو.' : 'Account created. Check your email to confirm it, then sign in.');
        } else {
          setSession(result.session);
          setMessage(fa ? 'حساب ساخته شد و وارد شدی. حالا اطلاعات مهمان را می‌توانی به فضای ابری منتقل کنی.' : 'Account created and signed in. You can now transfer your guest data to the cloud.');
        }
      } else {
        const next = await signInWithEmail(email, password);
        setSession(next);
        setMessage(fa ? 'با موفقیت وارد شدی.' : 'Signed in successfully.');
      }
      setPassword('');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : (fa ? 'خطای ناشناخته' : 'Unknown error'));
    } finally { setBusy(false); }
  };

  const requestPasswordReset = async () => {
    setBusy(true); setMessage('');
    try {
      if (!email.trim() || !/^\S+@\S+\.\S+$/.test(email.trim())) throw new Error(fa ? 'ابتدا ایمیل معتبر حسابت را وارد کن.' : 'Enter your account email first.');
      await sendPasswordReset(email);
      setMessage(fa ? 'اگر این ایمیل در ORYTH ثبت شده باشد، لینک بازیابی برایش ارسال می‌شود. پوشهٔ هرزنامه را هم بررسی کن.' : 'If this email has an ORYTH account, a recovery link has been sent. Check your spam folder too.');
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Password recovery request failed.'); }
    finally { setBusy(false); }
  };

  const completePasswordReset = async () => {
    if (!recoveryToken) return;
    setBusy(true); setMessage('');
    try {
      if (newPassword.length < 8) throw new Error(fa ? 'رمز جدید باید حداقل ۸ نویسه باشد.' : 'New password must be at least 8 characters.');
      await updatePasswordWithRecoveryToken(recoveryToken, newPassword);
      clearPendingPasswordRecovery();
      setRecoveryToken(null); setNewPassword(''); setMode('signin');
      setMessage(fa ? 'رمز عبور با موفقیت تغییر کرد. حالا با رمز جدید وارد شو.' : 'Password updated. Sign in with your new password.');
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Password update failed.'); }
    finally { setBusy(false); }
  };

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
      else setMessage(fa ? 'نسخهٔ ابری پیدا شد. برای جلوگیری از حذف اطلاعات، خودت انتخاب کن کدام نسخه حفظ شود.' : 'A cloud backup exists. Choose which copy to keep; nothing has been overwritten.');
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
      setCloudExists(!!saved);
      setPendingCloud(saved);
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
      setCloudExists(true);
      setMessage(fa ? 'نسخهٔ ابری با اطلاعات این گوشی جایگزین شد.' : 'The cloud backup was replaced with this device data.');
      const latest = await fetchCloudAppState(current.user.id, current.access_token);
      setPendingCloud(latest);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Cloud replacement failed.');
    } finally { setBusy(false); }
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
    try {
      if (session) await revokeSession(session);
    } catch {
      // Always clear the local session, even when the device is offline.
      remoteRevoked = false;
    } finally {
      signOutLocal();
      setSession(null);
      setCloudExists(null);
      setPendingCloud(null);
      setBusy(false);
      setMessage(remoteRevoked
        ? (fa ? 'از حساب خارج شدی. اطلاعات محلی این گوشی حفظ شده است.' : 'Signed out. Local data on this device has been kept.')
        : (fa ? 'از این گوشی خارج شدی و اطلاعات محلی حفظ شد؛ اما به‌دلیل قطعی اتصال، لغو نشست ابری تأیید نشد.' : 'Signed out on this device and kept local data, but remote session revocation could not be confirmed.'));
    }
  };

  if (!isSupabaseConfigured) return <section className="card settings-card">
    <h2 className="section-title">{fa ? 'حساب ORYTH' : 'ORYTH account'}</h2>
    <p className="tiny muted">{fa ? 'ورود مهمان فعال است؛ برای فعال شدن ساخت حساب، متغیرهای Supabase باید در تنظیمات بیلد اندروید قرار بگیرند.' : 'Guest mode remains available. Add the Supabase build variables to enable account creation.'}</p>
  </section>;

  return <section className="card settings-card">
    <div className="section-head"><h2 className="section-title row" style={{ gap: 7 }}><Icon name="cloud" size={17} color="var(--accent)" />{fa ? 'حساب و پشتیبان ابری' : 'Account & cloud backup'}</h2></div>
    {!session ? recoveryToken ? <>
      <p className="tiny muted" style={{ lineHeight: 1.8 }}>{fa ? 'ایمیل بازیابی تأیید شده است. یک رمز تازه و قوی انتخاب کن.' : 'Your recovery email is verified. Choose a new, strong password.'}</p>
      <div className="field"><label className="field-label" htmlFor="oryth-recovery-password">{fa ? 'رمز عبور جدید (حداقل ۸ نویسه)' : 'New password (at least 8 characters)'}</label><input id="oryth-recovery-password" className="input ltr" type="password" autoComplete="new-password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} /></div>
      <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void completePasswordReset()}>{busy ? (fa ? 'در حال ذخیره…' : 'Saving…') : (fa ? 'ثبت رمز جدید' : 'Update password')}</button>
    </> : <>
      <p className="tiny muted" style={{ lineHeight: 1.8 }}>{fa ? 'بدون حساب هم می‌توانی از تمام امکانات ORYTH استفاده کنی. ساخت حساب اختیاری است و برای پشتیبان‌گیری و انتقال پیشرفت بین دستگاه‌هاست.' : 'You can use all ORYTH features without an account. An account is optional and enables cloud backup and moving progress between devices.'}</p>
      <div className="segmented" role="tablist" aria-label={fa ? 'نوع حساب' : 'Account action'}>
        <button type="button" role="tab" aria-selected={mode === 'signup'} className={mode === 'signup' ? 'seg active' : 'seg'} onClick={() => setMode('signup')}>{fa ? 'ساخت حساب' : 'Create account'}</button>
        <button type="button" role="tab" aria-selected={mode === 'signin'} className={mode === 'signin' ? 'seg active' : 'seg'} onClick={() => setMode('signin')}>{fa ? 'ورود' : 'Sign in'}</button>
      </div>
      <div className="field"><label className="field-label" htmlFor="oryth-account-email">{fa ? 'ایمیل' : 'Email'}</label><input id="oryth-account-email" className="input ltr" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" /></div>
      <div className="field"><label className="field-label" htmlFor="oryth-account-password">{fa ? 'رمز عبور (حداقل ۸ نویسه)' : 'Password (at least 8 characters)'}</label><input id="oryth-account-password" className="input ltr" type="password" autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} value={password} onChange={(e) => setPassword(e.target.value)} /></div>
      <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void onAuth()}>{busy ? (fa ? 'در حال انجام…' : 'Please wait…') : mode === 'signup' ? (fa ? 'ساخت حساب' : 'Create account') : (fa ? 'ورود به حساب' : 'Sign in')}</button>
      {mode === 'signin' && <button type="button" className="link-btn" disabled={busy} onClick={() => void requestPasswordReset()}>{fa ? 'فراموشی رمز عبور؟ ارسال لینک بازیابی' : 'Forgot password? Send recovery link'}</button>}
    </> : <>
      <p className="tiny muted">{fa ? 'واردشده با:' : 'Signed in as:'} <b className="ltr">{session.user.email}</b></p>
      <p className="tiny muted">{fa ? 'پیشرفت فعلی همچنان روی گوشی ذخیره می‌شود؛ همگام‌سازی ابری را خودت کنترل می‌کنی.' : 'Progress is still saved locally; you control cloud transfers.'}</p>
      <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void inspectCloud()}>{fa ? 'بررسی نسخهٔ ابری' : 'Check cloud backup'}</button>
      {cloudExists === false && <button type="button" className="btn" disabled={busy || app.data.sampleActive} onClick={() => void uploadLocal()}>{fa ? 'انتقال اطلاعات این گوشی به حساب' : 'Upload this device data'}</button>}
      {cloudExists === true && <div className="field">
        <p className="tiny dim">{fa ? 'نسخهٔ ابری و نسخهٔ این گوشی جدا نگه داشته شده‌اند؛ هیچ‌کدام خودکار جایگزین نمی‌شوند.' : 'Cloud and device copies are kept separate; neither is overwritten automatically.'}</p>
        <button type="button" className="btn" disabled={busy} onClick={restoreCloud}>{fa ? 'جایگزینی اطلاعات گوشی با نسخهٔ ابری' : 'Restore cloud copy to this device'}</button>
        <button type="button" className="btn btn-ghost" disabled={busy || app.data.sampleActive} onClick={() => void replaceCloud()}>{fa ? 'جایگزینی نسخهٔ ابری با اطلاعات این گوشی' : 'Replace cloud copy with this device data'}</button>
      </div>}
      {app.data.sampleActive && <p className="tiny dim">{fa ? 'برای جلوگیری از انتقال دادهٔ نمایشی، ابتدا از حالت نمونه خارج شو.' : 'Sample/demo data cannot be uploaded. Exit sample mode first.'}</p>}
      <button type="button" className="btn btn-ghost" disabled={busy} onClick={signOut}>{fa ? 'خروج از حساب' : 'Sign out'}</button>
    </>}
    {message && <p className="tiny" role="status" style={{ lineHeight: 1.8, overflowWrap: 'anywhere' }}>{message}</p>}
  </section>;
}
