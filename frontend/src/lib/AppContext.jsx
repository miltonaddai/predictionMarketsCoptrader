import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from './api.js';

const AppContext = createContext(null);
export const useApp = () => useContext(AppContext);

let toastId = 0;

export function AppProvider({ children }) {
  // ----- API reachability (checked once on load, and on demand) -----
  const [online, setOnline] = useState(null); // null = unknown yet
  const checkApi = useCallback(() => {
    api('/health').then(() => setOnline(true)).catch(() => setOnline(false));
  }, []);
  useEffect(() => checkApi(), [checkApi]);

  // Bumped after user actions (start/edit/stop a copy, place an order) so pages refetch once.
  const [revision, setRevision] = useState(0);
  const refresh = useCallback(() => setRevision((r) => r + 1), []);

  // ----- toasts -----
  const [toasts, setToasts] = useState([]);
  const toast = useCallback((message, { tone = 'info', title } = {}) => {
    const id = ++toastId;
    setToasts((t) => [...t, { id, message, tone, title }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3800);
  }, []);
  const dismissToast = (id) => setToasts((t) => t.filter((x) => x.id !== id));

  // ----- copy drawer -----
  const [copyTarget, setCopyTarget] = useState(null); // { trader, copy? }
  const openCopy = useCallback((trader, copy = null) => setCopyTarget({ trader, copy }), []);
  const closeCopy = useCallback(() => setCopyTarget(null), []);

  const value = {
    online, checkApi,
    revision, refresh,
    toast, toasts, dismissToast,
    copyTarget, openCopy, closeCopy,
  };
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}
