import { useEffect, useState } from 'react';
import { AppProvider } from './state';
import Nav, { type Tab } from './components/Nav';
import Home from './pages/Home';
import Day from './pages/Day';
import RecordPage from './pages/Record';
import Reports from './pages/Reports';
import World from './pages/World';
import Explorer from './pages/Explorer';

type Page = Tab | 'explorer';

export default function App() {
  const [page, setPage] = useState<Page>('home');

  const navigate = (next: Page) => {
    setPage(next);
    window.scrollTo({ top: 0 });
  };

  useEffect(() => {
    document.title = page === 'home' ? 'ORYTH | سیارهٔ من' : 'ORYTH | جهان شخصی تو';
  }, [page]);

  return (
    <AppProvider>
      {page === 'explorer' ? (
        <Explorer onBack={() => navigate('home')} />
      ) : (
        <div className="app-shell">
          <Nav tab={page as Tab} onChange={(t) => navigate(t)} />
          <main className="app-main">
            {page === 'home' && <Home onNavigate={(t) => navigate(t)} onExplore={() => navigate('explorer')} />}
            {page === 'day' && <Day onNavigate={(t) => navigate(t)} />}
            {page === 'record' && <RecordPage />}
            {page === 'reports' && <Reports />}
            {page === 'world' && <World />}
          </main>
        </div>
      )}
    </AppProvider>
  );
}
