import { useEffect, useState } from 'react';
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
import Icon from '../components/Icon';
import OwnerPreviewSection from './OwnerPreviewSection';
import CloudRecoveryPanel from './CloudRecoveryPanel';

export default function AccountSection({ lang }: { lang: 'fa' | 'en' }) {
  const fa = lang === 'fa';
  const [session, setSession] = useState<OrythSession | null>(() => readSession());
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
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

  const copyToClipboard = async (value: string, success: string) => {
    if (!value) {
      setMessage(fa ? 'محتوایی برای کپی وجود ندارد.' : 'There is nothing to copy.');
      return;
    }
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard access is unavailable.');
      await navigator.clipboard.writeText(value);
      setMessage(success);
    } catch {
      setMessage(fa
        ? 'کپی خودکار در این محیط در دسترس نیست؛ متن را انتخاب و دستی کپی کن.'
        : 'Clipboard access is unavailable here. Select and copy the text manually.');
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



      const result = await createOrythIdAccount(current, createPassword);
      setIssuedRecoveryCode(result.recoveryCode);
      setOrythId(result.orythId);
      setCreatePassword('');
      setCreatePasswordConfirm('');

      if (result.session) {
        setSession(result.session);
        setMode('login');
        setPassword('');
        setMessage(fa ? 'حساب ORYTH ID ساخته شد. شناسه و کد بازیابی را در جای امن نگه دار.' : 'ORYTH ID created. Store your ID and recovery code safely.');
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
      signOutLocal(); setSession(null); setIssuedRecoveryCode(''); setBusy(false);
      setMessage(remoteRevoked
        ? (fa ? 'از حساب خارج شدی. اطلاعات محلی این گوشی حفظ شده است.' : 'Signed out. Local data on this device has been kept.')
        : (fa ? 'از این گوشی خارج شدی و اطلاعات محلی حفظ شد؛ اما لغو نشست در سرور تأیید نشد.' : 'Signed out locally and kept local data, but server-side session revocation could not be confirmed.'));
    }
  };

  if (!isSupabaseConfigured) return <section className="card settings-card account-screen">
    <h2 className="section-title">{fa ? 'حساب ORYTH' : 'ORYTH account'}</h2>
    <p className="tiny muted">{fa ? 'تنظیمات اتصال Supabase در نسخهٔ برنامه موجود نیست.' : 'Supabase configuration is missing from this app build.'}</p>
  </section>;

  const isGuest = !!session && (session.user.is_anonymous === true || !session.user.email);
  const isOrythId = !!session?.user.oryth_id;

  return <section className="card settings-card account-screen">
    <div className="account-brandbar"><div className="account-brandmark">O</div><div className="account-brandcopy"><strong>ORYTH</strong><span>YOUR PERSONAL UNIVERSE</span></div><span className="account-lock"><Icon name="shield-check" size={14} /> {fa ? 'امن' : 'SECURE'}</span></div><div className="account-heading"><h2>{fa ? 'حساب ORYTH ID' : 'ORYTH ID account'}</h2><p>{fa ? 'ساخت حساب، ورود و مدیریت رمز عبور.' : 'Create your account, sign in, and manage your password.'}</p></div>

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
        <button type="button" className="btn btn-primary account-submit account-3d-action" disabled={busy} onClick={() => void createId()}>{busy ? (fa ? 'در حال اتصال…' : 'Connecting…') : (fa ? 'ساخت حساب و ورود' : 'Create account & continue')}</button>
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
      {mode !== 'create' && <button type="button" className="link-btn account-3d-action" disabled={busy} onClick={() => setMode('create')}>{fa ? 'ساخت حساب ORYTH ID جدید' : 'Create a new ORYTH ID'}</button>}
    </>}

    {session && <>
      <CloudRecoveryPanel session={session} lang={lang} />
      <p className="tiny muted">{fa ? 'وضعیت حساب:' : 'Account status:'} <b>{isGuest ? (fa ? 'نشست موقت' : 'Temporary session') : isOrythId ? 'ORYTH ID' : (fa ? 'حساب متصل' : 'Connected account')}</b></p>
      {isOrythId && <div className="field">
        <span className="field-label">{fa ? 'شناسهٔ اختصاصی تو' : 'Your ORYTH ID'}</span>
        <strong className="ltr" style={{ fontSize: 18, letterSpacing: 1 }}>{session.user.oryth_id}</strong>
        <button type="button" className="btn btn-ghost account-3d-action" onClick={() => void copyToClipboard(session.user.oryth_id || '', fa ? 'شناسه کپی شد.' : 'ORYTH ID copied.')}>{fa ? 'کپی شناسه' : 'Copy ID'}</button>
      </div>}
      {isGuest && <>
        <p className="tiny muted" style={{ lineHeight: 1.8 }}>{fa ? 'این نشست موقت است. برای استفاده از حساب اختصاصی، ORYTH ID بساز.' : 'This is a temporary session. Create an ORYTH ID to use your own account.'}</p>
        <div className="field">
          <label className="field-label" htmlFor="oryth-create-password">{fa ? 'رمز عبور تازه (حداقل ۱۰ نویسه)' : 'New password (at least 10 characters)'}</label>
          <input id="oryth-create-password" className="input ltr" type="password" autoComplete="new-password" value={createPassword} onChange={(event) => setCreatePassword(event.target.value)} />
        </div>
        <div className="field">
          <label className="field-label" htmlFor="oryth-create-password-confirm">{fa ? 'تکرار رمز عبور' : 'Confirm password'}</label>
          <input id="oryth-create-password-confirm" className="input ltr" type="password" autoComplete="new-password" value={createPasswordConfirm} onChange={(event) => setCreatePasswordConfirm(event.target.value)} />
        </div>
        <button type="button" className="btn btn-primary account-3d-action" disabled={busy} onClick={() => void createId()}>{fa ? 'ساخت ORYTH ID' : 'Create ORYTH ID'}</button>
      </>}
      {isOrythId && <>
        <div className="field">
          <label className="field-label" htmlFor="oryth-change-password">{fa ? 'تغییر رمز عبور' : 'Change password'}</label>
          <input id="oryth-change-password" className="input ltr" type="password" autoComplete="new-password" value={changePassword} onChange={(event) => setChangePassword(event.target.value)} placeholder={fa ? 'حداقل ۱۰ نویسه' : 'At least 10 characters'} />
          <button type="button" className="btn btn-ghost account-3d-action" disabled={busy} onClick={() => void updatePassword()}>{fa ? 'ذخیرهٔ رمز جدید' : 'Save new password'}</button>
        </div>
      </>}
      {issuedRecoveryCode && <div className="field" style={{ padding: 12, border: '1px solid var(--accent)', borderRadius: 12 }}>
        <strong>{fa ? 'کد بازیابی جدید — فقط همین یک‌بار نمایش داده می‌شود' : 'New recovery code — shown only once'}</strong>
        <code className="ltr" style={{ display: 'block', overflowWrap: 'anywhere', marginTop: 8 }}>{issuedRecoveryCode}</code>
        <button type="button" className="btn btn-ghost" onClick={() => void copyToClipboard(issuedRecoveryCode, fa ? 'کد بازیابی کپی شد؛ آن را در جای امن نگه دار.' : 'Recovery code copied. Keep it somewhere safe.')}>{fa ? 'کپی کد بازیابی' : 'Copy recovery code'}</button>
        <p className="tiny dim">{fa ? 'این کد را خارج از گوشی و در جای امن نگه دار. اگر هم شناسه و هم کد بازیابی را از دست بدهی، بازیابی حساب ممکن نیست.' : 'Store this outside your phone. If both your ID and recovery code are lost, the account cannot be recovered.'}</p>
      </div>}
      {!isGuest && <OwnerPreviewSection lang={lang} />}
      <button type="button" className="btn btn-danger account-sign-out" disabled={busy} onClick={() => void signOut()}>{fa ? 'خروج از حساب' : 'Sign out'}</button>
    </>}
    {!session && issuedRecoveryCode && <div className="field" style={{ padding: 12, border: '1px solid var(--accent)', borderRadius: 12 }}>
      <strong>{fa ? 'کد بازیابی جدید — همین حالا ذخیره‌اش کن' : 'New recovery code — save it now'}</strong>
      <code className="ltr" style={{ display: 'block', overflowWrap: 'anywhere', marginTop: 8 }}>{issuedRecoveryCode}</code>
      <button type="button" className="btn btn-ghost" onClick={() => void copyToClipboard(issuedRecoveryCode, fa ? 'کد بازیابی کپی شد.' : 'Recovery code copied.')}>{fa ? 'کپی کد بازیابی' : 'Copy recovery code'}</button>
    </div>}
    {message && <p className="account-message" role="status" style={{ overflowWrap: 'anywhere' }}>{message}</p>}
  </section>;
}
