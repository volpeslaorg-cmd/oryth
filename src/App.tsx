import { useCallback, useEffect, useRef, useState } from 'react';
import { AppProvider } from './state';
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

const TITLES: Record<Page, string> = {
  home: 'ORYTH | سیارهٔ من',
  calendar: 'ORYTH | تقویم',
  activities: 'ORYTH | فعالیت‌ها',
  explorer: 'ORYTH | کاوش سیاره',
  more: 'ORYTH | بیشتر',
  develop: 'ORYTH | توسعهٔ سیاره',
  missions: 'ORYTH | مأموریت‌ها',
  ai: 'ORYTH | همراه هوشمند',
  memory: 'ORYTH | حافظهٔ همراه',
  inner: 'ORYTH | جهان درون',
  stories: 'ORYTH | روایت‌های من',
  reports: 'ORYTH | گزارش‌ها',
  astronomy: 'ORYTH | آموزش نجوم',
  settings: 'ORYTH | تنظیمات',
};

function isTab(page: Page): boolean {
  return (MAIN_TABS as readonly string[]).includes(page);
}

export default function App() {
  const [page, setPage] = useState<Page>('home');
  const lastMain = useRef<Page>('home');
  const scrollPos = useRef(0);

  const go = useCallback((next: Page) => {
    if (next === page) return;
    if (isTab(page)) {
      lastMain.current = page;
      scrollPos.current = window.scrollY;
    }
    setPage(next);
    // فقط هنگام تغییر صفحه به بالا برو؛ نه هنگام بازگشت به تب اصلی
    window.scrollTo({ top: isTab(next) && next === lastMain.current ? scrollPos.current : 0 });
  }, [page]);

  useEffect(() => {
    document.title = TITLES[page];
  }, [page]);

  const back = useCallback(() => go(lastMain.current), [go]);

  return (
    <AppProvider>
      <div className={page === 'explorer' ? 'app-shell full' : 'app-shell'}>
        <main>
          {page === 'home' && <Home go={go} />}
          {page === 'explorer' && <Explorer go={go} />}
          {page === 'calendar' && <CalendarPage />}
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
    </AppProvider>
  );
}
