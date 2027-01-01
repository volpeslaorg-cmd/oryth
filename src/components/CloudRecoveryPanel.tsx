import { useCallback, useEffect, useRef, useState } from 'react';
import type { AppData } from '../types';
import { useApp, emptyData } from '../state';
import { getFreshSession, type OrythSession } from '../lib/supabase-auth';
import {
  createCloudAppState,
  fetchCloudAppState,
  replaceCloudAppState,
  type CloudAppState,
} from '../lib/supabase-state';

const LOCAL_KEY = 'oryth:data:v2';
const BACKUP_PREFIX = 'oryth:recovery-backup:v1:';

function hasUserData(data: AppData): boolean {
  const planet = data.planet;
  const resources = Object.values(planet.resources).some((value) => value > 0);
  const earned = Object.values(planet.earned).some((value) => value > 0);
  const development = Object.values(planet.dev).some((value) => value > 0);
  const purchased = Object.values(planet.purchasedBuilds).some((value) => value > 0);
  const defaults = emptyData();
  return data.activities.length > 0 ||
    data.customCategories.length > 0 ||
    data.personalMissions.length > 0 ||
    data.events.length > 0 ||
    data.innerNotes.length > 0 ||
    data.stories.length > 0 ||
    data.memories.length > 0 ||
    planet.totalXp > 0 || resources || earned || development || purchased ||
    planet.builds.length > 0 || planet.missionsDone.length > 0 ||
    planet.lessonsRead.length > 0 || Object.keys(planet.quizScores).length > 0 ||
    (planet.discoveries?.length ?? 0) > 0 || Object.keys(planet.settlers ?? {}).length > 0 || !!planet.starTree ||
    planet.log.length > 0 ||
    JSON.stringify(data.prefs) !== JSON.stringify(defaults.prefs) ||
    JSON.stringify(data.ai) !== JSON.stringify(defaults.ai);
}

function backupBeforeChange(localData: AppData, cloudData: AppData | null): void {
  const key = BACKUP_PREFIX + new Date().toISOString().replace(/[:.]/g, '-');
  const payload = {
    version: 1,
    createdAt: new Date().toISOString(),
    localRaw: localStorage.getItem(LOCAL_KEY),
    localData,
    cloudData,
  };
  try {
    localStorage.setItem(key, JSON.stringify(payload));
  } catch {
    throw new Error('فضای کافی برای ساخت نسخهٔ پشتیبان وجود ندارد؛ هیچ داده‌ای جایگزین نشد.');
  }
}

type PendingChoice = { cloud: CloudAppState };

export default function CloudRecoveryPanel({ session, lang }: { session: OrythSession; lang: 'fa' | 'en' }) {
  const app = useApp();
  const dataRef = useRef(app.data);
  useEffect(() => { dataRef.current = app.data; }, [app.data]);
  const fa = lang === 'fa';
  const [status, setStatus] = useState(fa ? 'در حال بررسی نسخهٔ ابری…' : 'Checking cloud backup…');
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<PendingChoice | null>(null);
  const [error, setError] = useState('');

  const reconcile = useCallback(async (current: OrythSession) => {
    setBusy(true);
    setError('');
    setPending(null);
    setStatus(fa ? 'در حال بررسی نسخهٔ ابری…' : 'Checking cloud backup…');
    try {
      const freshSession = await getFreshSession();
      const activeSession = freshSession?.user.id === current.user.id ? freshSession : current;
      const cloud = await fetchCloudAppState(activeSession.user.id, activeSession.access_token);
      const local = dataRef.current;
      const localHasData = hasUserData(local);

      if (!cloud) {
        if (!localHasData) {
          setStatus(fa ? 'هنوز پیشرفت محلی یا ابری ثبت نشده است.' : 'No local or cloud progress has been saved yet.');
          return;
        }
        backupBeforeChange(local, null);
        await createCloudAppState(activeSession.user.id, activeSession.access_token, local);
        setStatus(fa ? 'پیشرفت این دستگاه با موفقیت در ابر پشتیبان‌گیری شد.' : 'This device’s progress was backed up to the cloud.');
        return;
      }

      const cloudHasData = hasUserData(cloud.app_data);
      if (cloudHasData && localHasData) {
        setPending({ cloud });
        setStatus(fa ? 'در هر دو محل اطلاعات وجود دارد؛ یکی را انتخاب کن.' : 'Both locations contain data. Choose which copy to keep.');
        return;
      }

      if (cloudHasData && !localHasData) {
        backupBeforeChange(local, cloud.app_data);
        app.replaceAll(cloud.app_data);
        setStatus(fa ? 'پیشرفت ابری بازیابی شد.' : 'Cloud progress restored.');
        return;
      }

      if (!cloudHasData && localHasData) {
        backupBeforeChange(local, cloud.app_data);
        await replaceCloudAppState(activeSession.user.id, activeSession.access_token, local, cloud.updated_at);
        setStatus(fa ? 'نسخهٔ ابری خالی بود؛ پیشرفت دستگاه در ابر ذخیره شد.' : 'The cloud copy was empty; device progress was saved to the cloud.');
        return;
      }

      setStatus(fa ? 'نسخهٔ ابری و اطلاعات این دستگاه خالی هستند.' : 'Both the cloud copy and this device are empty.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
      setStatus(fa ? 'همگام‌سازی انجام نشد؛ داده‌ها دست‌نخورده ماندند.' : 'Sync did not complete; existing data was left unchanged.');
    } finally {
      setBusy(false);
    }
  }, [app.data, app.replaceAll, fa]);

  useEffect(() => {
    let active = true;
    const run = async () => {
      await reconcile(session);
      if (!active) return;
    };
    void run();
    return () => { active = false; };
  }, [session.user.id, session.access_token]);

  const chooseCloud = async () => {
    if (!pending) return;
    setBusy(true);
    setError('');
    try {
      backupBeforeChange(app.data, pending.cloud.app_data);
      app.replaceAll(pending.cloud.app_data);
      setPending(null);
      setStatus(fa ? 'نسخهٔ ابری انتخاب و بازیابی شد.' : 'Cloud copy selected and restored.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally { setBusy(false); }
  };

  const chooseDevice = async () => {
    if (!pending) return;
    setBusy(true);
    setError('');
    try {
      backupBeforeChange(app.data, pending.cloud.app_data);
      await replaceCloudAppState(session.user.id, session.access_token, app.data, pending.cloud.updated_at);
      setPending(null);
      setStatus(fa ? 'پیشرفت این دستگاه انتخاب و در ابر ذخیره شد.' : 'Device copy selected and saved to the cloud.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally { setBusy(false); }
  };

  return (
    <section className="field" aria-live="polite" style={{ padding: 12, border: '1px solid var(--line)', borderRadius: 12 }}>
      <strong>{fa ? 'پشتیبان‌گیری و بازیابی پیشرفت' : 'Progress backup & recovery'}</strong>
      <p className="tiny muted">{status}</p>
      {pending && (
        <div className="field">
          <p className="tiny">{fa ? 'نسخهٔ ابری و نسخهٔ این دستگاه هر دو اطلاعات دارند. قبل از انتخاب، از هر دو نسخه پشتیبان گرفته می‌شود.' : 'Both cloud and device copies contain data. Both will be backed up before either copy is replaced.'}</p>
          <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void chooseCloud()}>{fa ? 'استفاده از نسخهٔ ابری' : 'Use cloud copy'}</button>
          <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => void chooseDevice()}>{fa ? 'نگه‌داشتن اطلاعات این دستگاه' : 'Keep this device copy'}</button>
        </div>
      )}
      {error && <p className="account-message" role="alert">{error}</p>}
      <button type="button" className="link-btn" disabled={busy} onClick={() => void reconcile(session)}>{fa ? 'بررسی دوبارهٔ همگام‌سازی' : 'Check sync again'}</button>
    </section>
  );
}
