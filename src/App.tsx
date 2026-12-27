import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AppProvider, useApp } from './state';
import Nav from './components/Nav';
import Home from './pages/Home';
import CalendarPage from './pages/CalendarPage';
import Activities from './pages/Activities';
import More from './pages/More';
import Develop from './pages/Develop';
import Missions from './pages/Missions';
import AI from './pages/AI';
import MemoryPage from './pages/Memory';
import Inner from './pages/Inner';
import Stories from './pages/Stories';
import Reports from './pages/Reports';
import Astronomy from './pages/Astronomy';
import Settings from './pages/Settings';
import { MAIN_TABS, type Page } from './routes';
import { translate, type TKey } from './lib/i18n';
import { dirOf } from './lib/i18n';
import { useReminders } from './lib/reminders';
import type { Activity, AppData } from './types';
import { readSession, getFreshSession, type OrythSession } from './lib/supabase-auth';
import AccountSection from './components/AccountSection';
import { createCloudAppState, fetchCloudAppState, replaceCloudAppState } from './lib/supabase-state';

const TITLE_KEYS: Record<Page, TKey> = {
  home: 'title.home',
  calendar: 'title.calendar',
  activities: 'title.activities',
  more: 'title.more',
  develop: 'title.develop',
  missions: 'title.missions',
  ai: 'title.ai',
  memory: 'title.memory',
  inner: 'title.inner',
  stories: 'title.stories',
  reports: 'title.reports',
  astronomy: 'title.astronomy',
  settings: 'title.settings',
};

function hasProgress(data: AppData): boolean {
  return data.sampleActive ||
    data.activities.length > 0 ||
    data.events.length > 0 ||
    data.innerNotes.length > 0 ||
    data.stories.length > 0 ||
    data.memories.length > 0 ||
    data.personalMissions.length > 0 ||
    data.planet.totalXp > 0 ||
    data.planet.log.length > 0 ||
    Object.values(data.planet.dev).some((level) => level > 0) ||
    data.planet.builds.length > 0;
}

function sameCloudSnapshot(local: AppData, cloud: AppData): boolean {
  const clean = (data: AppData) => ({
    ...data,
    ai: { ...data.ai, apiKey: '' },
    sampleActive: false,
  });
  return JSON.stringify(clean(local)) === JSON.stringify(clean(cloud));
}

function isTab(page: Page): boolean {
  return (MAIN_TABS as readonly string[]).includes(page);
}

function Shell() {
  const app = useApp();
  const lang = app.data.prefs.language;
  const [page, setPage] = useState<Page>('home');
  const [visitedTabs, setVisitedTabs] = useState<Set<Page>>(() => new Set(['home']));
  const [activityFormRequest, setActivityFormRequest] = useState(0);
  const [activityFormDate, setActivityFormDate] = useState<string | undefined>(undefined);
  const [activityToEdit, setActivityToEdit] = useState<Activity | null>(null);
  const lastMain = useRef<Page>('home');
  const scrollPos = useRef(0);
  const nextScrollPos = useRef(0);

  useReminders();

  // ORYTH ID cloud sync is automatic only when the local and cloud snapshots
  // are known to match. A mismatch blocks background writes until the user
  // explicitly restores or replaces a copy in Account settings.
  const cloudVersion = useRef<string | null>(null);
  const cloudUserId = useRef<string | null>(null);
  const cloudSyncBlocked = useRef(false);
  const cloudSyncBusy = useRef(false);
  const cloudSyncTimer = useRef<number | null>(null);
  const appDataRef = useRef(app.data);
  appDataRef.current = app.data;

  useEffect(() => {
    let active = true;
    const initialize = async (force = false) => {
      const stored = readSession();
      if (!stored?.user.oryth_id) {
        cloudVersion.current = null;
        cloudUserId.current = null;
        cloudSyncBlocked.current = false;
        return;
      }
      if (!force && cloudUserId.current === stored.user.id && cloudVersion.current) return;
      cloudUserId.current = stored.user.id;
      cloudVersion.current = null;
      cloudSyncBlocked.current = true;
      try {
        const fresh = await getFreshSession();
        if (!active || !fresh?.user.oryth_id || fresh.user.id !== stored.user.id) return;
        const cloud = await fetchCloudAppState(fresh.user.id, fresh.access_token);
        if (!active) return;
        if (!cloud) {
          if (appDataRef.current.sampleActive) return;
          const created = await createCloudAppState(fresh.user.id, fresh.access_token, appDataRef.current);
          if (!active) return;
          cloudVersion.current = created.updated_at;
          cloudSyncBlocked.current = false;
          return;
        }
        cloudVersion.current = cloud.updated_at;
        if (!hasProgress(appDataRef.current) || !sameCloudSnapshot(appDataRef.current, cloud.app_data)) {
          cloudSyncBlocked.current = true;
          return;
        }
        cloudSyncBlocked.current = false;
      } catch (error) {
        console.warn('ORYTH cloud sync initialization failed:', error);
        if (active) {
          cloudVersion.current = null;
          cloudSyncBlocked.current = true;
        }
      }
    };
    const onAuthChanged = () => { void initialize(false); };
    const onSyncReset = () => { void initialize(true); };
    void initialize(false);
    window.addEventListener('oryth:auth-changed', onAuthChanged);
    window.addEventListener('oryth:cloud-sync-reset', onSyncReset);
    return () => {
      active = false;
      window.removeEventListener('oryth:auth-changed', onAuthChanged);
      window.removeEventListener('oryth:cloud-sync-reset', onSyncReset);
      if (cloudSyncTimer.current !== null) window.clearTimeout(cloudSyncTimer.current);
    };
  }, []);

  useEffect(() => {
    const stored = readSession();
    if (!stored?.user.oryth_id || !cloudVersion.current || cloudSyncBlocked.current || app.data.sampleActive) return;
    if (cloudSyncTimer.current !== null) window.clearTimeout(cloudSyncTimer.current);
    cloudSyncTimer.current = window.setTimeout(async () => {
      const expectedVersion = cloudVersion.current;
      if (cloudSyncBusy.current || cloudSyncBlocked.current || !expectedVersion) return;
      cloudSyncBusy.current = true;
      try {
        const fresh = await getFreshSession();
        if (!fresh?.user.oryth_id || fresh.user.id !== stored.user.id) return;
        const saved = await replaceCloudAppState(
          fresh.user.id,
          fresh.access_token,
          appDataRef.current,
          expectedVersion,
        );
        cloudVersion.current = saved.updated_at;
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        if (/changed since you checked|nothing was replaced|check the cloud backup again/i.test(message)) {
          cloudSyncBlocked.current = true;
          app.notify(lang === 'fa'
            ? 'نسخهٔ ابری روی دستگاه دیگری تغییر کرده؛ همگام‌سازی خودکار متوقف شد. از تنظیمات حساب، نسخه‌ها را بررسی کن.'
            : 'The cloud copy changed on another device. Auto-sync paused; review the copies in Account settings.');
        } else {
          console.warn('ORYTH cloud sync failed:', error);
        }
      } finally {
        cloudSyncBusy.current = false;
      }
    }, 900);
    return () => {
      if (cloudSyncTimer.current !== null) window.clearTimeout(cloudSyncTimer.current);
    };
  }, [app.data, app.notify, lang]);

  // زبان، جهت و پوسته را روی ریشهٔ سند اعمال کن
  useEffect(() => {
    const html = document.documentElement;
    html.lang = lang;
    html.dir = dirOf(lang);
    html.dataset.theme = app.data.prefs.theme;
    html.dataset.motion = app.data.prefs.motion;
    html.classList.toggle('lang-en', lang === 'en');
  }, [lang, app.data.prefs.theme, app.data.prefs.motion]);

  const go = useCallback((next: Page) => {
    if (next === page) return;
    if (isTab(page)) {
      lastMain.current = page;
      scrollPos.current = window.scrollY;
    }
    nextScrollPos.current = isTab(next) && next === lastMain.current ? scrollPos.current : 0;
    if (isTab(next)) setVisitedTabs((current) => {
      if (current.has(next)) return current;
      const updated = new Set(current);
      updated.add(next);
      return updated;
    });
    setPage(next);
  }, [page]);

  useLayoutEffect(() => {
    window.scrollTo(0, nextScrollPos.current);
  }, [page]);

  useEffect(() => {
    document.title = translate(lang, TITLE_KEYS[page]);
  }, [page, lang]);

  const back = useCallback(() => go(lastMain.current), [go]);
  const openActivityForm = useCallback((date?: string) => {
    setActivityFormDate(date);
    setActivityToEdit(null);
    setActivityFormRequest((value) => value + 1);
    go('activities');
  }, [go]);
  const openActivityEditor = useCallback((activity: Activity) => {
    setActivityFormDate(activity.date);
    setActivityToEdit(activity);
    setActivityFormRequest((value) => value + 1);
    go('activities');
  }, [go]);

  return (
    <div className={`app-shell${page === "ai" ? " ai-shell" : ""}`}>
      <main className="route-main">
        <div className={page === 'home' ? 'route-view' : 'route-view route-view-hidden'}>
          <Home go={go} onAddActivity={openActivityForm} active={page === 'home'} />
        </div>
        {visitedTabs.has('calendar') && <div className={page === 'calendar' ? 'route-view' : 'route-view route-view-hidden'}><CalendarPage key={lang} onAddActivity={openActivityForm} onEditActivity={openActivityEditor} /></div>}
        {visitedTabs.has('activities') && <div className={page === 'activities' ? 'route-view' : 'route-view route-view-hidden'}><Activities formRequest={activityFormRequest} formDate={activityFormDate} requestedEdit={activityToEdit} /></div>}
        {visitedTabs.has('inner') && <div className={page === 'inner' ? 'route-view' : 'route-view route-view-hidden'}><Inner onBack={back} /></div>}
        {visitedTabs.has('more') && <div className={page === 'more' ? 'route-view' : 'route-view route-view-hidden'}><More go={go} /></div>}
        {page === 'develop' && <Develop onBack={back} />}
        {page === 'missions' && <Missions onBack={back} go={go} />}
        {page === 'ai' && <AI onBack={back} navTab={lastMain.current as 'home' | 'calendar' | 'activities' | 'inner' | 'more'} onNavigate={go} />}
        {page === 'memory' && <MemoryPage onBack={back} />}
        {page === 'stories' && <Stories onBack={back} />}
        {page === 'reports' && <Reports onBack={back} />}
        {page === 'astronomy' && <Astronomy onBack={back} />}
        {page === 'settings' && <Settings onBack={back} go={go} />}
      </main>
      {page !== 'ai' && <Nav
        tab={isTab(page) ? (page as 'home' | 'calendar' | 'activities' | 'inner' | 'more') : lastMain.current as 'home' | 'calendar' | 'activities' | 'inner' | 'more'}
        onChange={go}
      />}
    </div>
  );
}

function AuthGate() {
  const app = useApp();
  const [session, setSession] = useState<OrythSession | null>(() => readSession());

  useEffect(() => {
    const sync = () => setSession(readSession());
    window.addEventListener('oryth:auth-changed', sync);
    sync();
    return () => window.removeEventListener('oryth:auth-changed', sync);
  }, []);

  if (!session?.user.oryth_id) {
    return (
      <div className="app-shell" style={{ minHeight: '100dvh', display: 'grid', placeItems: 'center', padding: 16 }}>
        <main className="route-main" style={{ width: '100%', maxWidth: 620 }}>
          <AccountSection lang={app.data.prefs.language} />
        </main>
      </div>
    );
  }

  return <Shell />;
}

export default function App() {
  return (
    <AppProvider>
      <AuthGate />
    </AppProvider>
  );
}
