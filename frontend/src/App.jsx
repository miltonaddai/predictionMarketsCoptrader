import { useEffect } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import clsx from 'clsx';
import { AppProvider } from './lib/AppContext.jsx';
import { useLocalState } from './lib/hooks.js';
import { MobileNav, OfflineBanner, Sidebar, Toasts, Topbar } from './components/Layout.jsx';
import CopyDrawer from './components/CopyDrawer.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Discover from './pages/Discover.jsx';
import TraderProfile from './pages/TraderProfile.jsx';
import Markets from './pages/Markets.jsx';
import Copies from './pages/Copies.jsx';
import ActivityPage from './pages/Activity.jsx';
import SettingsPage from './pages/Settings.jsx';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    if (!pathname.startsWith('/markets/')) window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

export default function App() {
  const [theme, setTheme] = useLocalState('theme', document.documentElement.dataset.theme || 'dark');
  const [collapsed, setCollapsed] = useLocalState('sidebarCollapsed', false);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  return (
    <AppProvider>
      <div className={clsx('app', collapsed && 'is-collapsed')}>
        <Sidebar collapsed={collapsed} onToggle={() => setCollapsed((c) => !c)} />
        <div className="main">
          <Topbar theme={theme} onTheme={setTheme} />
          <OfflineBanner />
          <main className="content">
            <ScrollToTop />
            <Routes>
              <Route path="/" element={<Dashboard />} />
              <Route path="/discover" element={<Discover />} />
              <Route path="/traders/:id" element={<TraderProfile />} />
              <Route path="/markets" element={<Markets />} />
              <Route path="/markets/:id" element={<Markets />} />
              <Route path="/copies" element={<Copies />} />
              <Route path="/activity" element={<ActivityPage />} />
              <Route path="/settings" element={<SettingsPage theme={theme} onTheme={setTheme} />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </main>
        </div>
        <MobileNav />
        <CopyDrawer />
        <Toasts />
      </div>
    </AppProvider>
  );
}
