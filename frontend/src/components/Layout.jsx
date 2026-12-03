import { useCallback, useEffect, useRef, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import clsx from 'clsx';
import {
  Activity, Bell, ChevronsLeft, ChevronsRight, Compass, Copy, LayoutDashboard, LineChart, Moon,
  Search, Settings, Sun, X, CheckCircle2, AlertTriangle, Info,
} from 'lucide-react';
import { useApp } from '../lib/AppContext.jsx';
import { api } from '../lib/api.js';
import { useClickOutside, useDebounced } from '../lib/hooks.js';
import { fmtCents, fmtUsd, timeAgo } from '../lib/format.js';
import { Avatar, CategoryTag, Pill } from './ui.jsx';

export const NAV = [
  { to: '/', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/discover', label: 'Discover', icon: Compass },
  { to: '/markets', label: 'Markets', icon: LineChart },
  { to: '/copies', label: 'My Copies', icon: Copy },
  { to: '/activity', label: 'Activity', icon: Activity },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export function Logo({ collapsed }) {
  return (
    <div className="logo">
      <img src="/logo.svg" alt="" width={28} height={28} />
      {!collapsed && <span className="logo-text">Copytrader</span>}
    </div>
  );
}

export function Sidebar({ collapsed, onToggle }) {
  return (
    <aside className={clsx('sidebar', collapsed && 'collapsed')}>
      <Logo collapsed={collapsed} />
      <nav className="nav">
        {NAV.map(({ to, label, icon: Icon, end }) => (
          <NavLink key={to} to={to} end={end} className={({ isActive }) => clsx('nav-item', isActive && 'active')} title={collapsed ? label : undefined}>
            <Icon size={18} />
            {!collapsed && <span>{label}</span>}
          </NavLink>
        ))}
      </nav>
      <div className="sidebar-foot">
        {!collapsed && (
          <div className="mode-card">
            <div className="mode-card-head">
              <span className="status-dot" />
              <strong>Paper trading</strong>
            </div>
            <p>All markets, traders and trades are static mock data. No funds at risk.</p>
          </div>
        )}
        <button className="nav-item collapse-btn" onClick={onToggle} title={collapsed ? 'Expand' : 'Collapse'}>
          {collapsed ? <ChevronsRight size={18} /> : <ChevronsLeft size={18} />}
          {!collapsed && <span>Collapse</span>}
        </button>
      </div>
    </aside>
  );
}

export function MobileNav() {
  return (
    <nav className="mobile-nav">
      {NAV.slice(0, 5).map(({ to, label, icon: Icon, end }) => (
        <NavLink key={to} to={to} end={end} className={({ isActive }) => clsx('mobile-nav-item', isActive && 'active')}>
          <Icon size={20} />
          <span>{label.replace('My ', '')}</span>
        </NavLink>
      ))}
    </nav>
  );
}

function GlobalSearch() {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [res, setRes] = useState({ traders: [], markets: [] });
  const dq = useDebounced(q, 180);
  const ref = useRef(null);
  const inputRef = useRef(null);
  const navigate = useNavigate();
  const close = useCallback(() => setOpen(false), []);
  useClickOutside(ref, close, open);

  useEffect(() => {
    if (!dq.trim()) return setRes({ traders: [], markets: [] });
    api(`/search?q=${encodeURIComponent(dq)}`).then(setRes).catch(() => {});
  }, [dq]);

  useEffect(() => {
    const k = (e) => {
      if ((e.key === 'k' && (e.metaKey || e.ctrlKey)) || (e.key === '/' && document.activeElement === document.body)) {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    document.addEventListener('keydown', k);
    return () => document.removeEventListener('keydown', k);
  }, []);

  const go = (path) => {
    navigate(path);
    setQ('');
    setOpen(false);
    inputRef.current?.blur();
  };
  const empty = dq && !res.traders.length && !res.markets.length;

  return (
    <div className="search" ref={ref}>
      <Search size={16} className="search-icon" />
      <input
        ref={inputRef}
        value={q}
        placeholder="Search traders or markets"
        onChange={(e) => { setQ(e.target.value); setOpen(true); }}
        onFocus={() => setOpen(true)}
      />
      <kbd className="kbd">Ctrl K</kbd>
      {open && dq && (
        <div className="popover search-results">
          {empty && <div className="popover-empty">No results for “{dq}”</div>}
          {res.traders.length > 0 && <div className="popover-label">Traders</div>}
          {res.traders.map((t) => (
            <button key={t.id} className="popover-item" onClick={() => go(`/traders/${t.id}`)}>
              <Avatar name={t.handle} size={24} />
              <span className="grow">{t.handle}</span>
              <span className={t.roi90d >= 0 ? 'up' : 'down'}>{(t.roi90d * 100).toFixed(1)}%</span>
            </button>
          ))}
          {res.markets.length > 0 && <div className="popover-label">Markets</div>}
          {res.markets.map((m) => (
            <button key={m.id} className="popover-item" onClick={() => go(`/markets/${m.id}`)}>
              <CategoryTag category={m.category} />
              <span className="grow truncate">{m.question}</span>
              <span className="mono">{fmtCents(m.yes)}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function Notifications() {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState(null);
  const ref = useRef(null);
  const close = useCallback(() => setOpen(false), []);
  useClickOutside(ref, close, open);

  const toggle = () => {
    const next = !open;
    setOpen(next);
    // Fetched on open (a one-off request), not streamed.
    if (next) api('/activity?limit=8').then(setItems).catch(() => setItems([]));
  };

  return (
    <div className="relative" ref={ref}>
      <button className="icon-btn" aria-label="Notifications" onClick={toggle}>
        <Bell size={18} />
      </button>
      {open && (
        <div className="popover notif-pop">
          <div className="popover-head">
            <strong>Recent copy activity</strong>
            <NavLink to="/activity" onClick={close} className="link">View all</NavLink>
          </div>
          {items === null && <div className="popover-empty">Loading…</div>}
          {items?.length === 0 && <div className="popover-empty">No copied trades yet.</div>}
          {(items || []).map((e) => (
            <div key={e.id} className="notif">
              <span className={clsx('notif-icon', e.status)}>
                {e.status === 'skipped' ? <AlertTriangle size={14} /> : <CheckCircle2 size={14} />}
              </span>
              <div className="notif-text">
                <span>
                  <strong>{e.handle}</strong> {e.action === 'BUY' ? 'bought' : 'sold'} {e.side} @ {fmtCents(e.price)}
                </span>
                <span className="muted truncate">{e.question}</span>
                <span className="muted small">
                  {e.status === 'skipped' ? `Skipped · ${e.reason}` : `${e.status === 'partial' ? 'Partially copied' : 'Copied'} ${fmtUsd(e.amount)}`} · {timeAgo(e.ts)}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

const TITLES = {
  '': 'Overview', discover: 'Discover traders', markets: 'Markets', copies: 'My copies',
  activity: 'Activity', settings: 'Settings', traders: 'Trader profile',
};

export function Topbar({ theme, onTheme }) {
  const { pathname } = useLocation();
  const title = TITLES[pathname.split('/')[1]] ?? '';
  return (
    <header className="topbar">
      <div className="topbar-left">
        <div className="mobile-only"><Logo collapsed /></div>
        <span className="topbar-title">{title}</span>
      </div>
      <GlobalSearch />
      <div className="topbar-right">
        <Notifications />
        <button className="icon-btn" aria-label="Toggle theme" onClick={() => onTheme(theme === 'dark' ? 'light' : 'dark')}>
          {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
        </button>
        <NavLink to="/settings" className="account" title="Account">
          <span className="account-avatar">You</span>
          <span className="account-text hide-sm">
            <span className="account-label">Paper balance</span>
            <span className="account-value">Demo</span>
          </span>
        </NavLink>
      </div>
    </header>
  );
}

export function OfflineBanner() {
  const { online, checkApi } = useApp();
  if (online !== false) return null;
  return (
    <div className="banner">
      <AlertTriangle size={16} />
      <span className="grow">Can’t reach the local API on port 4000. Start it with <code>yarn dev</code> from the repo root.</span>
      <button className="btn btn-sm btn-secondary" onClick={checkApi}>Retry</button>
    </div>
  );
}

export function Toasts() {
  const { toasts, dismissToast } = useApp();
  const icons = { success: CheckCircle2, error: AlertTriangle, info: Info };
  return (
    <div className="toasts" aria-live="polite">
      {toasts.map((t) => {
        const Icon = icons[t.tone] || Info;
        return (
          <div key={t.id} className={clsx('toast', t.tone)}>
            <Icon size={18} />
            <div className="toast-text">
              {t.title && <strong>{t.title}</strong>}
              <span>{t.message}</span>
            </div>
            <button className="toast-x" onClick={() => dismissToast(t.id)} aria-label="Dismiss"><X size={14} /></button>
          </div>
        );
      })}
    </div>
  );
}

export { Pill };
