import { useEffect, useState } from 'react';
import { useApp } from '../state';
import { isSupabaseConfigured } from '../lib/supabase-config';
import {
  changeOrythPassword,
  createOrythIdAccount,
  getFreshSession,
  readSession,
  recoverOrythIdAccount,
  revokeSession,
  signInWithOrythId,
  startAnonymousCloudSignIn,
  signOutLocal,
  type OrythSession,
} from '../lib/supabase-auth';
import { subscribeToGoogleSignIn } from '../lib/auth-deep-link';
import { createCloudAppState, fetchCloudAppState, replaceCloudAppState, type CloudAppState } from '../lib/supabase-state';
import Icon from '../components/Icon';

function hasLocalProgress(data: ReturnType<typeof useApp>['data']): boolean {
  return data.sampleActive ||
    data.activities.length > 0 ||
    data.events.length > 0 ||
    data.innerNotes.length > 0 ||
    data.stories.length > 0 ||
    data.memories.length > 0 ||
    data.personalMissions.length > 0 ||
    data.planet.totalXp > 0 ||
    data.planet.log.length > 0 ||
    data.planet.builds.length > 0 ||
    Object.values(data.planet.dev).some((level) => level > 0);
}

export default function AccountSection({ lang }: { lang: 'fa' | 'en' }) {
  const app = useApp();
  const fa = lang === 'fa';
  const [session, setSession] = useState<OrythSession | null>(() => readSession());
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [cloudExists, setCloudExists] = useState<boolean | null>(null);
  const [pendingCloud, setPendingCloud] = useState<CloudAppState | null>(null);
  const [mode, setMode] = useState<'login' | 'recover' | 'create'>('create');
  const [orythId, setOrythId] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [recoveryCode, setRecoveryCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [issuedRecoveryCode, setIssuedRecoveryCode] = useState('');
  const [changePassword, setChangePassword] = useState('');
  const [createPassword, setCreatePassword] = useState('');
  const [createPasswordConfirm, setCreatePasswordConfirm] = useState('');

  useEffect(() => subscribeToGoogleSignIn((next) => {
    setSession(next);
    setBusy(false);
    setMessage(fa ? 'با موفقیت از طریق گوگل وارد شدی. پشتیبان ابری را بررسی کن.' : 'Signed in with Google. Check your cloud backup.');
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

  const refreshCloudState = async (current: OrythSession, restoreIfEmpty = false) => {
    const cloud = await fetchCloudAppState(current.user.id, current.access_token);
    setPendingCloud(cloud);
    setCloudExists(!!cloud);
    if (cloud && restoreIfEmpty && !hasLocalProgress(app.data)) {
      app.replaceAll(cloud.app_data);
      window.dispatchEvent(new Event('oryth:cloud-sync-reset'));
      setPendingCloud(null);
      setMessage(fa ? 'پیشرفت قبلی از فضای ابری روی این دستگاه بازیابی شد.' : 'Your previous progress has been restored from the cloud.');
    } else if (cloud) {
      setMessage(fa ? 'نسخهٔ ابری پیدا شد. اطلاعات محلی بدون اجازهٔ تو جایگزین نمی‌شود.' : 'Cloud backup found. Local data will not be replaced without your permission.');
    } else {
      setMessage(fa ? 'هنوز پشتیبان ابری وجود ندارد. می‌توانی اطلاعات این دستگاه را ذخیره کنی.' : 'No cloud backup exists yet. You can save this device data.');
    }
  };

  const login = async () => {
    if (!orythId.trim() || !password) {
      setMessage(fa ? 'شناسه و رمز عبور را وارد کن.' : 'Enter your ORYTH ID and password.');
      return;
    }
    setBusy(true); setMessage('');
    try {
      const next = await signInWithOrythId(orythId, password);
      setSession(next);
      setPassword('');
      setMode('login');
      await refreshCloudState(next, true);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Sign-in failed.');
    } finally { setBusy(false); }
  };

  const recover = async () => {
    if (!orythId.trim() || !recoveryCode.trim() || newPassword.length < 10 || newPassword !== confirmPassword) {
      setMessage(fa ? 'شناسه، کد بازیابی و دو رمز یکسانِ حداقل ۱۰ نویسه‌ای را کامل وارد کن.' : 'Enter the ID, recovery code, and matching passwords of at least 10 characters.');
      return;
    }
    setBusy(true); setMessage('');
    try {
      const nextCode = await recoverOrythIdAccount(orythId, recoveryCode, newPassword);
      setIssuedRecoveryCode(nextCode);
      const next = await signInWithOrythId(orythId, newPassword);
      setSession(next);
      setPassword('');
      setRecoveryCode('');
      setNewPassword('');
      setConfirmPassword('');
      setMode('login');
      await refreshCloudState(next, true);
      setMessage(fa ? 'رمز جدید ثبت شد. کد بازیابی تازه را حتماً ذخیره کن.' : 'Password reset. Save your new recovery code safely.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Account recovery failed.');
    } finally { setBusy(false); }
  };

  const createId = async () => {
    if (createPassword.length < 10 || createPassword !== createPasswordConfirm) {
      setMessage(fa ? 'رمز باید حداقل ۱۰ نویسه باشد و هر دو رمز یکسان باشند.' : 'Password must be at least 10 characters and both entries must match.');
      return;
    }
    setBusy(true); setMessage('');
    try {
      let current = await getFreshSession();
      // Registration requires a verified temporary Supabase identity so the
      // Edge Function can apply its guest-scoped rate limit when no client IP
      // header is forwarded by the gateway.
      if (!current) {
        current = await startAnonymousCloudSignIn();
        setSession(current);
      }
      if (current.user.is_anonymous !== true) {
        throw new Error(fa ? 'برای ساخت ORYTH ID ابتدا از حساب فعلی خارج شو.' : 'Sign out of the current account before creating a new ORYTH ID.');
      }

      if (current) {
        const cloud = await fetchCloudAppState(current.user.id, current.access_token);
        if (!cloud) {
          await createCloudAppState(current.user.id, current.access_token, app.data);
        } else if (JSON.stringify(cloud.app_data) !== JSON.stringify(app.data)) {
          const replace = window.confirm(fa
            ? 'یک نسخهٔ ابری متفاوت پیدا شد. آیا نسخهٔ همین گوشی جایگزین آن شود؟ اگر لغو کنی، نسخهٔ ابری قبلی حفظ می‌شود.'
            : 'A different cloud backup exists. Replace it with this device copy? Cancel keeps the existing cloud backup.');
          if (replace) await replaceCloudAppState(current.user.id, current.access_token, app.data, cloud.updated_at);
        }
      }

      const result = await createOrythIdAccount(current, createPassword);
      setIssuedRecoveryCode(result.recoveryCode);
      setOrythId(result.orythId);
      setCreatePassword('');
      setCreatePasswordConfirm('');

      if (result.session) {
        setSession(result.session);
        const cloud = await fetchCloudAppState(result.session.user.id, result.session.access_token);
        if (!cloud) {
          await createCloudAppState(result.session.user.id, result.session.access_token, app.data);
          setCloudExists(true);
          setPendingCloud(await fetchCloudAppState(result.session.user.id, result.session.access_token));
          setMessage(fa ? 'حساب ORYTH ID ساخته شد و اطلاعات این دستگاه ذخیره شد. شناسه و کد بازیابی را در جای امن نگه دار.' : 'ORYTH ID created and this device data was saved. Store your ID and recovery code safely.');
        } else {
          setCloudExists(true);
          setPendingCloud(cloud);
          setMessage(fa ? 'حساب ساخته شد. نسخهٔ ابری قبلی دست‌نخورده باقی ماند؛ قبل از همگام‌سازی آن را بررسی کن.' : 'Account created. The existing cloud backup was left untouched; review it before syncing.');
        }
      } else {
        setSession(null);
        setMode('login');
        setPassword('');
        setMessage(fa ? 'حساب ساخته شد، اما ورود خودکار انجام نشد. با شناسه و رمز جدید وارد شو؛ کد بازیابی را هم ذخیره کن.' : 'Account created, but automatic sign-in failed. Sign in with your new ID and password; save the recovery code too.');
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not create ORYTH ID.');
    } finally { setBusy(false); }
  };


  const inspectCloud = async () => {
    if (!session) return;
    setBusy(true); setMessage('');
    try {
      const current = await getFreshSession();
      if (!current) throw new Error(fa ? 'نشست ورود منقضی شده؛ دوباره وارد شو.' : 'Your session expired. Please sign in again.');
      setSession(current);
      await refreshCloudState(current);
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
      await refreshCloudState(current);
      window.dispatchEvent(new Event('oryth:cloud-sync-reset'));
      setMessage(fa ? 'اطلاعات این دستگاه در فضای ابری ذخیره شد.' : 'This device data was saved to the cloud.');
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
      await refreshCloudState(current);
      window.dispatchEvent(new Event('oryth:cloud-sync-reset'));
      setMessage(fa ? 'نسخهٔ ابری با اطلاعات این گوشی جایگزین شد.' : 'Cloud backup replaced with this device data.');
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Cloud replacement failed.'); }
    finally { setBusy(false); }
  };

  const restoreCloud = () => {
    if (!pendingCloud) return;
    app.replaceAll(pendingCloud.app_data);
    window.dispatchEvent(new Event('oryth:cloud-sync-reset'));
    setMessage(fa ? 'اطلاعات ابری روی این دستگاه بارگذاری شد.' : 'Cloud data was restored to this device.');
    setPendingCloud(null);
  };

  const updatePassword = async () => {
    if (!session || changePassword.length < 10) {
      setMessage(fa ? 'رمز جدید باید حداقل ۱۰ نویسه داشته باشد.' : 'New password must be at least 10 characters.');
      return;
    }
    setBusy(true); setMessage('');
    try {
      const current = await getFreshSession();
      if (!current) throw new Error('Session expired.');
      await changeOrythPassword(current, changePassword);
      setChangePassword('');
      setMessage(fa ? 'رمز عبور تغییر کرد.' : 'Password changed.');
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Could not change password.'); }
    finally { setBusy(false); }
  };

  const signOut = async () => {
    setBusy(true);
    let remoteRevoked = true;
    try { if (session) await revokeSession(session); }
    catch { remoteRevoked = false; }
    finally {
      signOutLocal(); setSession(null); setCloudExists(null); setPendingCloud(null); setIssuedRecoveryCode(''); setBusy(false);
      setMessage(remoteRevoked
        ? (fa ? 'از حساب خارج شدی. اطلاعات محلی این گوشی حفظ شده است.' : 'Signed out. Local data on this device has been kept.')
        : (fa ? 'از این گوشی خارج شدی و اطلاعات محلی حفظ شد؛ اما لغو نشست ابری تأیید نشد.' : 'Signed out locally and kept local data, but remote session revocation could not be confirmed.'));
    }
  };

  if (!isSupabaseConfigured) return <section className="card settings-card account-screen">
    <h2 className="section-title">{fa ? 'حساب ORYTH' : 'ORYTH account'}</h2>
    <p className="tiny muted">{fa ? 'تنظیمات اتصال Supabase در نسخهٔ برنامه موجود نیست.' : 'Supabase configuration is missing from this app build.'}</p>
  </section>;

  const isGuest = !!session && (session.user.is_anonymous === true || !session.user.email);
  const isOrythId = !!session?.user.oryth_id;

  return <section className="card settings-card account-screen">
    <div className="account-brandbar"><div className="account-brandmark">O</div><div className="account-brandcopy"><strong>ORYTH</strong><span>YOUR PERSONAL UNIVERSE</span></div><span className="account-lock"><Icon name="shield-check" size={14} /> {fa ? 'امن' : 'SECURE'}</span></div><div className="account-heading"><h2>{fa ? 'به جهان خودت وارد شو' : 'Enter your universe'}</h2><p>{fa ? 'یک حساب بساز تا پیشرفتت در هر دستگاه همراهت بماند.' : 'Create an account to keep your progress with you on every device.'}</p></div>

    {!session && <>
      <p className="account-intro">{fa ? 'برای شروع، یک رمز عبور قوی انتخاب کن.' : 'Choose a strong password to get started.'}</p>
      {mode === 'create' ? <>
        <div className="field">
          <label className="field-label" htmlFor="oryth-create-password">{fa ? 'رمز عبور (حداقل ۱۰ نویسه)' : 'Password (at least 10 characters)'}</label>
          <input id="oryth-create-password" className="input ltr" type="password" autoComplete="new-password" value={createPassword} onChange={(event) => setCreatePassword(event.target.value)} />
        </div>
        <div className="field">
          <label className="field-label" htmlFor="oryth-create-password-confirm">{fa ? 'تکرار رمز عبور' : 'Confirm password'}</label>
          <input id="oryth-create-password-confirm" className="input ltr" type="password" autoComplete="new-password" value={createPasswordConfirm} onChange={(event) => setCreatePasswordConfirm(event.target.value)} />
        </div>
        <button type="button" className="btn btn-primary account-submit" disabled={busy} onClick={() => void createId()}>{busy ? (fa ? 'در حال اتصال…' : 'Connecting…') : (fa ? 'ساخت حساب و ورود' : 'Create account & continue')}</button>
        <button type="button" className="account-switch" disabled={busy} onClick={() => setMode('login')}>{fa ? 'از قبل حساب دارم' : 'I already have an account'} <span>←</span></button>
      </> : mode === 'login' ? <>
        <div className="field">
          <label className="field-label" htmlFor="oryth-login-id">{fa ? 'شناسه ORYTH' : 'ORYTH ID'}</label>
          <input id="oryth-login-id" className="input ltr" autoCapitalize="characters" autoComplete="username" value={orythId} placeholder="ORY-XXXX-XXXX-XXXX" onChange={(event) => setOrythId(event.target.value)} />
        </div>
        <div className="field">
          <label className="field-label" htmlFor="oryth-login-password">{fa ? 'رمز عبور' : 'Password'}</label>
          <input id="oryth-login-password" className="input ltr" type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} />
        </div>
        <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void login()}>{fa ? 'ورود به ORYTH' : 'Sign in to ORYTH'}</button>
        <button type="button" className="link-btn" disabled={busy} onClick={() => setMode('recover')}>{fa ? 'رمز را فراموش کرده‌ام' : 'Forgot password?'}</button>
      </> : <>
        <div className="field">
          <label className="field-label" htmlFor="oryth-recover-id">{fa ? 'شناسه ORYTH' : 'ORYTH ID'}</label>
          <input id="oryth-recover-id" className="input ltr" value={orythId} onChange={(event) => setOrythId(event.target.value)} placeholder="ORY-XXXX-XXXX-XXXX" />
        </div>
        <div className="field">
          <label className="field-label" htmlFor="oryth-recovery-code">{fa ? 'کد بازیابی' : 'Recovery code'}</label>
          <input id="oryth-recovery-code" className="input ltr" autoComplete="off" value={recoveryCode} onChange={(event) => setRecoveryCode(event.target.value)} />
        </div>
        <div className="field">
          <label className="field-label" htmlFor="oryth-new-password">{fa ? 'رمز جدید' : 'New password'}</label>
          <input id="oryth-new-password" className="input ltr" type="password" autoComplete="new-password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} />
        </div>
        <div className="field">
          <label className="field-label" htmlFor="oryth-confirm-recovery-password">{fa ? 'تکرار رمز جدید' : 'Confirm new password'}</label>
          <input id="oryth-confirm-recovery-password" className="input ltr" type="password" autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} />
        </div>
        <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void recover()}>{fa ? 'بازیابی حساب' : 'Recover account'}</button>
        <button type="button" className="link-btn" disabled={busy} onClick={() => setMode('login')}>{fa ? 'بازگشت به ورود' : 'Back to sign in'}</button>
      </>}
      {mode !== 'create' && <button type="button" className="link-btn" disabled={busy} onClick={() => setMode('create')}>{fa ? 'ساخت حساب ORYTH ID جدید' : 'Create a new ORYTH ID'}</button>}
    </>}

    {session && <>
      <p className="tiny muted">{fa ? 'وضعیت حساب:' : 'Account status:'} <b>{isGuest ? (fa ? 'مهمان ابری' : 'Cloud guest') : isOrythId ? 'ORYTH ID' : (fa ? 'حساب متصل' : 'Connected account')}</b></p>
      {isOrythId && <div className="field">
        <span className="field-label">{fa ? 'شناسهٔ اختصاصی تو' : 'Your ORYTH ID'}</span>
        <strong className="ltr" style={{ fontSize: 18, letterSpacing: 1 }}>{session.user.oryth_id}</strong>
        <button type="button" className="btn btn-ghost" onClick={() => { void navigator.clipboard?.writeText(session.user.oryth_id || ''); setMessage(fa ? 'شناسه کپی شد.' : 'ORYTH ID copied.'); }}>{fa ? 'کپی شناسه' : 'Copy ID'}</button>
      </div>}
      {isGuest && <>
        <p className="tiny muted" style={{ lineHeight: 1.8 }}>{fa ? 'این حساب مهمان است. با ساخت ORYTH ID، اطلاعات ابری و هویت سیاره‌ات به حساب دائمی منتقل می‌شود.' : 'This is a guest account. Creating an ORYTH ID transfers its cloud data and planet identity to a permanent account.'}</p>
        <div className="field">
          <label className="field-label" htmlFor="oryth-create-password">{fa ? 'رمز عبور تازه (حداقل ۱۰ نویسه)' : 'New password (at least 10 characters)'}</label>
          <input id="oryth-create-password" className="input ltr" type="password" autoComplete="new-password" value={createPassword} onChange={(event) => setCreatePassword(event.target.value)} />
        </div>
        <div className="field">
          <label className="field-label" htmlFor="oryth-create-password-confirm">{fa ? 'تکرار رمز عبور' : 'Confirm password'}</label>
          <input id="oryth-create-password-confirm" className="input ltr" type="password" autoComplete="new-password" value={createPasswordConfirm} onChange={(event) => setCreatePasswordConfirm(event.target.value)} />
        </div>
        <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void createId()}>{fa ? 'ساخت ORYTH ID و حفظ اطلاعات' : 'Create ORYTH ID & keep my data'}</button>
      </>}
      {isOrythId && <>
        <div className="field">
          <label className="field-label" htmlFor="oryth-change-password">{fa ? 'تغییر رمز عبور' : 'Change password'}</label>
          <input id="oryth-change-password" className="input ltr" type="password" autoComplete="new-password" value={changePassword} onChange={(event) => setChangePassword(event.target.value)} placeholder={fa ? 'حداقل ۱۰ نویسه' : 'At least 10 characters'} />
          <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => void updatePassword()}>{fa ? 'ذخیرهٔ رمز جدید' : 'Save new password'}</button>
        </div>
      </>}
      {issuedRecoveryCode && <div className="field" style={{ padding: 12, border: '1px solid var(--accent)', borderRadius: 12 }}>
        <strong>{fa ? 'کد بازیابی جدید — فقط همین یک‌بار نمایش داده می‌شود' : 'New recovery code — shown only once'}</strong>
        <code className="ltr" style={{ display: 'block', overflowWrap: 'anywhere', marginTop: 8 }}>{issuedRecoveryCode}</code>
        <button type="button" className="btn btn-ghost" onClick={() => { void navigator.clipboard?.writeText(issuedRecoveryCode); setMessage(fa ? 'کد بازیابی کپی شد؛ آن را در جای امن نگه دار.' : 'Recovery code copied. Keep it somewhere safe.'); }}>{fa ? 'کپی کد بازیابی' : 'Copy recovery code'}</button>
        <p className="tiny dim">{fa ? 'این کد را خارج از گوشی و در جای امن نگه دار. اگر هم شناسه و هم کد بازیابی را از دست بدهی، بازیابی حساب ممکن نیست.' : 'Store this outside your phone. If both your ID and recovery code are lost, the account cannot be recovered.'}</p>
      </div>}
      <div className="divider" />
      <p className="tiny muted">{fa ? 'شناسهٔ کاربر:' : 'User ID:'} <span className="ltr">{session.user.id}</span></p>
      <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void inspectCloud()}>{fa ? 'بررسی نسخهٔ ابری' : 'Check cloud backup'}</button>
      {cloudExists === false && <button type="button" className="btn" disabled={busy || app.data.sampleActive} onClick={() => void uploadLocal()}>{fa ? 'ذخیرهٔ اطلاعات این گوشی در ابر' : 'Save this device data to cloud'}</button>}
      {cloudExists === true && <div className="field">
        <p className="tiny dim">{fa ? 'پس از یکسان‌سازی اولیه، تغییرات به‌صورت خودکار همگام می‌شوند. اگر نسخه‌ها متفاوت باشند، باید خودت انتخاب کنی کدام حفظ شود.' : 'After the initial reconciliation, changes sync automatically. If copies differ, choose which one to keep.'}</p>
        <button type="button" className="btn" disabled={busy} onClick={restoreCloud}>{fa ? 'بازیابی نسخهٔ ابری روی این گوشی' : 'Restore cloud copy to this device'}</button>
        <button type="button" className="btn btn-ghost" disabled={busy || app.data.sampleActive} onClick={() => void replaceCloud()}>{fa ? 'جایگزینی نسخهٔ ابری با اطلاعات این گوشی' : 'Replace cloud copy with this device'}</button>
      </div>}
      {app.data.sampleActive && <p className="tiny dim">{fa ? 'برای جلوگیری از انتقال دادهٔ نمایشی، ابتدا از حالت نمونه خارج شو.' : 'Sample/demo data cannot be uploaded. Exit sample mode first.'}</p>}
      <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => void signOut()}>{fa ? 'خروج از حساب' : 'Sign out'}</button>
    </>}
    {!session && issuedRecoveryCode && <div className="field" style={{ padding: 12, border: '1px solid var(--accent)', borderRadius: 12 }}>
      <strong>{fa ? 'کد بازیابی جدید — همین حالا ذخیره‌اش کن' : 'New recovery code — save it now'}</strong>
      <code className="ltr" style={{ display: 'block', overflowWrap: 'anywhere', marginTop: 8 }}>{issuedRecoveryCode}</code>
      <button type="button" className="btn btn-ghost" onClick={() => { void navigator.clipboard?.writeText(issuedRecoveryCode); setMessage(fa ? 'کد بازیابی کپی شد.' : 'Recovery code copied.'); }}>{fa ? 'کپی کد بازیابی' : 'Copy recovery code'}</button>
    </div>}
    {message && <p className="account-message" role="status" style={{ overflowWrap: 'anywhere' }}>{message}</p>}
  </section>;
}
