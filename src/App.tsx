import { Component, lazy, Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState, type ErrorInfo, type ReactNode } from 'react';
import { AppProvider, useApp } from './state';
import Nav from './components/Nav';
import Home from './pages/Home';
import { MAIN_TABS, type Page } from './routes';
import { translate, type TKey } from './lib/i18n';
import { dirOf } from './lib/i18n';
import { useReminders } from './lib/reminders';
import type { Activity } from './types';
import { App as CapacitorApp } from '@capacitor/app';
import { APP_VERSION } from './lib/app-version';
import { compareVersions, fetchUpdateManifest } from './lib/updates';
import { beginPageNavigation, completePageNavigation } from './lib/performanceDiagnostics';

const CalendarPage = lazy(() => import('./pages/CalendarPage'));
const Activities = lazy(() => import('./pages/Activities'));
const More = lazy(() => import('./pages/More'));
const Develop = lazy(() => import('./pages/Develop'));
const Missions = lazy(() => import('./pages/Missions'));
const AI = lazy(() => import('./pages/AI'));
const MemoryPage = lazy(() => import('./pages/Memory'));
const Inner = lazy(() => import('./pages/Inner'));
const Stories = lazy(() => import('./pages/Stories'));
const Reports = lazy(() => import('./pages/Reports'));
const Support = lazy(() => import('./pages/Support'));
const Astronomy = lazy(() => import('./pages/Astronomy'));
const Settings = lazy(() => import('./pages/Settings'));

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
  support: 'title.support',
  astronomy: 'title.astronomy',
  settings: 'title.settings',
};

function isTab(page: Page): boolean {
  return (MAIN_TABS as readonly string[]).includes(page);
}

type RouteBoundaryProps = { children: ReactNode; page: Page };
type RouteBoundaryState = { failed: boolean };

/** Prevent a failed lazy route from blanking the entire app shell. */
class RouteBoundary extends Component<RouteBoundaryProps, RouteBoundaryState> {
  state: RouteBoundaryState = { failed: false };

  static getDerivedStateFromError(): RouteBoundaryState {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[ORYTH route error]', this.props.page, error, info.componentStack);
  }

  componentDidUpdate(previous: RouteBoundaryProps) {
    if (previous.page !== this.props.page && this.state.failed) {
      this.setState({ failed: false });
    }
  }

  render() {
    if (this.state.failed) {
      return (
        <section className="page route-load-error" role="alert" aria-live="assertive">
          <h2>{document.documentElement.lang === 'fa' ? 'این صفحه بارگذاری نشد' : 'This page could not be loaded'}</h2>
          <p className="muted">{document.documentElement.lang === 'fa' ? 'اطلاعاتت حذف نشده است. دوباره تلاش کن.' : 'Your saved data has not been deleted. Please try again.'}</p>
          <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>
            {document.documentElement.lang === 'fa' ? 'بارگذاری دوباره' : 'Reload app'}
          </button>
        </section>
      );
    }
    return this.props.children;
  }
}

function RouteLoading() {
  const isFa = document.documentElement.lang === 'fa';
  return (
    <div className="page route-loading" role="status" aria-live="polite">
      <span className="route-loading-indicator" aria-hidden="true" />
      <span>{isFa ? 'در حال باز کردن صفحه…' : 'Loading page…'}</span>
    </div>
  );
}

function Shell() {
  const app = useApp();
  const lang = app.data.prefs.language;
  const [page, setPage] = useState<Page>('home');
  const [activityFormRequest, setActivityFormRequest] = useState(0);
  const [activityFormDate, setActivityFormDate] = useState<string | undefined>(undefined);
  const [activityToEdit, setActivityToEdit] = useState<Activity | null>(null);
  const [developVisited, setDevelopVisited] = useState(false);
  const lastMain = useRef<Page>('home');
  const scrollPos = useRef(0);
  const nextScrollPos = useRef(0);

  useReminders();

  // Check on launch and whenever the app returns to the foreground.
  const lastUpdateNotice = useRef('');
  useEffect(() => {
    let active = true;
    const checkForRelease = async () => {
      try {
        const release = await fetchUpdateManifest();
        if (!active || compareVersions(release.latestVersion, APP_VERSION) <= 0) return;
        const key = release.channel + ':' + release.latestVersion;
        if (lastUpdateNotice.current === key) return;
        lastUpdateNotice.current = key;
        app.notify(lang === 'fa'
          ? `نسخهٔ جدید ORYTH آماده است: ${release.latestVersion}`
          : `A new ORYTH update is available: ${release.latestVersion}`);
      } catch {
        // Update checks must never interrupt normal app startup.
      }
    };
    void checkForRelease();
    const updatePoll = window.setInterval(() => void checkForRelease(), 5 * 60 * 1000);
    let listener: { remove: () => Promise<void> } | undefined;
    void CapacitorApp.addListener('appStateChange', (state) => {
      if (state.isActive) void checkForRelease();
    }).then((handle) => {
      listener = handle;
      if (!active) void handle.remove();
    }).catch(() => undefined);
    return () => {
      active = false;
      window.clearInterval(updatePoll);
      if (listener) void listener.remove();
    };
  }, [app.notify, lang]);

  // Apply language, direction and theme before the browser paints the committed page.
  useLayoutEffect(() => {
    const html = document.documentElement;
    html.lang = lang;
    html.dir = dirOf(lang);
    html.dataset.theme = app.data.prefs.theme;
    html.dataset.motion = app.data.prefs.motion;
    html.classList.toggle('lang-en', lang === 'en');
  }, [lang, app.data.prefs.theme, app.data.prefs.motion]);

  const go = useCallback((next: Page) => {
    if (next === page) return;
    if (next === 'develop') { void import('./pages/Develop'); setDevelopVisited(true); }
    if (isTab(page)) {
      lastMain.current = page;
      scrollPos.current = window.scrollY;
    }
    nextScrollPos.current = isTab(next) && next === lastMain.current ? scrollPos.current : 0;
    beginPageNavigation(next);
    setPage(next);
  }, [page]);

  useLayoutEffect(() => {
    window.scrollTo(0, nextScrollPos.current);
  }, [page]);

  useEffect(() => {
    completePageNavigation(page);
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
        <RouteBoundary page={page}>
        <Suspense fallback={<RouteLoading />}>
        <div className={`route-view ${page === 'home' ? 'route-view-active' : 'route-view-hidden'}`} aria-hidden={page !== 'home'}>
          <Home go={go} onAddActivity={openActivityForm} active={page === 'home'} />
        </div>
        {page === 'calendar' && <div className="route-view route-view-active"><CalendarPage key={lang} onAddActivity={openActivityForm} onEditActivity={openActivityEditor} /></div>}
        {page === 'activities' && <div className="route-view route-view-active"><Activities formRequest={activityFormRequest} formDate={activityFormDate} requestedEdit={activityToEdit} /></div>}
        {page === 'inner' && <div className="route-view route-view-active"><Inner onBack={back} /></div>}
        {page === 'more' && <div className="route-view route-view-active"><More go={go} /></div>}
        {developVisited && (
          <div className={`route-view ${page === 'develop' ? 'route-view-active' : 'route-view-hidden'}`} aria-hidden={page !== 'develop'}>
            <Develop onBack={back} />
          </div>
        )}
        {page === 'missions' && <div className="route-view route-view-active"><Missions onBack={back} go={go} /></div>}
        {page === 'ai' && <div className="route-view route-view-active"><AI onBack={back} /></div>}
        {page === 'memory' && <div className="route-view route-view-active"><MemoryPage onBack={back} /></div>}
        {page === 'stories' && <div className="route-view route-view-active"><Stories onBack={back} /></div>}
        {page === 'reports' && <div className="route-view route-view-active"><Reports onBack={back} /></div>}
        {page === 'support' && <div className="route-view route-view-active"><Support onBack={back} /></div>}
        {page === 'astronomy' && <div className="route-view route-view-active"><Astronomy onBack={back} /></div>}
        {page === 'settings' && <div className="route-view route-view-active"><Settings onBack={back} go={go} /></div>}
        </Suspense>
        </RouteBoundary>
      </main>
      <Nav
        tab={isTab(page) ? (page as 'home' | 'calendar' | 'activities' | 'inner' | 'more') : lastMain.current as 'home' | 'calendar' | 'activities' | 'inner' | 'more'}
        onChange={go}
      />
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
