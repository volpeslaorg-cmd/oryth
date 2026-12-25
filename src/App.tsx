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
import NebiEncounter from './components/NebiEncounter';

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
  const [booting, setBooting] = useState(true);
  const lastMain = useRef<Page>('home');
  const scrollPos = useRef(0);
  const nextScrollPos = useRef(0);

  useReminders();

  useEffect(() => {
    let cancelled = false;
    const startedAt = Date.now();
    const fontsReady = 'fonts' in document
      ? document.fonts.ready.catch(() => undefined)
      : Promise.resolve();
    const safetyTimeout = new Promise<void>((resolve) => window.setTimeout(resolve, 2200));
    Promise.race([fontsReady, safetyTimeout]).then(() => {
      const remaining = Math.max(0, 1150 - (Date.now() - startedAt));
      window.setTimeout(() => {
        if (!cancelled) setBooting(false);
      }, remaining);
    });
    return () => { cancelled = true; };
  }, []);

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
    setActivityFormRequest((value) => value + 1);
    go('activities');
  }, [go]);

  return (
    <div className={`app-shell${page === "ai" ? " ai-shell" : ""}`} aria-busy={booting}>
      <main className="route-main">
        <div className={page === 'home' ? 'route-view' : 'route-view route-view-hidden'}>
          <Home go={go} onAddActivity={openActivityForm} active={page === 'home'} />
        </div>
        {visitedTabs.has('calendar') && <div className={page === 'calendar' ? 'route-view' : 'route-view route-view-hidden'}><CalendarPage key={lang} onAddActivity={openActivityForm} /></div>}
        {visitedTabs.has('activities') && <div className={page === 'activities' ? 'route-view' : 'route-view route-view-hidden'}><Activities formRequest={activityFormRequest} formDate={activityFormDate} /></div>}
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
      <NebiEncounter page={page} data={app.data} onTalk={() => go('ai')} />
      {booting && (
        <div className="oryth-loader" role="status" aria-label="ORYTH loading">
          <div className="oryth-loader-core">
            <div className="oryth-loader-orbit"><span /></div>
            <div className="oryth-loader-logo">ORYTH</div>
            <div className="oryth-loader-caption">{lang === 'fa' ? 'در حال آماده‌سازی جهان تو…' : 'Preparing your world…'}</div>
            <div className="oryth-loader-track"><span /></div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <Shell />
    </AppProvider>
  );
}
