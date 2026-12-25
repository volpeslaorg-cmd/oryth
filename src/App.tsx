import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AppProvider, useApp } from './state';
import Nav from './components/Nav';
import Home from './pages/Home';
import CalendarPage from './pages/CalendarPage';
import Activities from './pages/Activities';
import Explorer from './pages/Explorer';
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

const TITLE_KEYS: Record<Page, TKey> = {
  home: 'title.home',
  calendar: 'title.calendar',
  activities: 'title.activities',
  explorer: 'title.explorer',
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
  const lastMain = useRef<Page>('home');
  const scrollPos = useRef(0);
  const nextScrollPos = useRef(0);

  useReminders();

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
    setPage(next);
  }, [page]);

  useLayoutEffect(() => {
    window.scrollTo(0, nextScrollPos.current);
  }, [page]);

  useEffect(() => {
    document.title = translate(lang, TITLE_KEYS[page]);
  }, [page, lang]);

  const back = useCallback(() => go(lastMain.current), [go]);

  return (
    <div className={page === 'explorer' ? 'app-shell full' : 'app-shell'}>
      <main key={page} className="route-main">
        {page === 'home' && <Home go={go} />}
        {page === 'explorer' && <Explorer go={go} />}
        {page === 'calendar' && <CalendarPage key={lang} />}
        {page === 'activities' && <Activities />}
        {page === 'more' && <More go={go} />}
        {page === 'develop' && <Develop onBack={back} />}
        {page === 'missions' && <Missions onBack={back} go={go} />}
        {page === 'ai' && <AI onBack={back} go={go} />}
        {page === 'memory' && <MemoryPage onBack={back} />}
        {page === 'inner' && <Inner onBack={back} />}
        {page === 'stories' && <Stories onBack={back} />}
        {page === 'reports' && <Reports onBack={back} />}
        {page === 'astronomy' && <Astronomy onBack={back} />}
        {page === 'settings' && <Settings onBack={back} go={go} />}
      </main>
      {page !== 'explorer' && (
        <Nav
          tab={isTab(page) ? (page as 'home' | 'calendar' | 'activities' | 'inner' | 'more') : lastMain.current as 'home' | 'calendar' | 'activities' | 'inner' | 'more'}
          onChange={go}
        />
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
