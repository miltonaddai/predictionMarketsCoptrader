const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 2 });
const usd0 = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 });

export const fmtUsd = (n, { sign = false, whole = false } = {}) => {
  const s = (whole ? usd0 : usd).format(Math.abs(n));
  if (n < 0) return `−${s}`;
  return sign && n > 0 ? `+${s}` : s;
};
export const fmtCompactUsd = (n) => `$${compact.format(n)}`;
export const fmtNum = (n) => compact.format(n);
export const fmtInt = (n) => n.toLocaleString('en-US');
export const fmtPct = (f, { sign = true, digits = 1 } = {}) => {
  const v = Math.abs(f * 100).toFixed(digits);
  if (f < 0) return `−${v}%`;
  return `${sign && f > 0 ? '+' : ''}${v}%`;
};
export const fmtCents = (p) => `${Math.round(p * 100)}¢`;
export const tone = (n) => (n > 0 ? 'up' : n < 0 ? 'down' : 'flat');

export function timeAgo(ts) {
  const s = Math.max(1, Math.round((Date.now() - ts) / 1000));
  if (s < 60) return `${s}s ago`;
  const m = Math.round(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 48) return `${h}h ago`;
  return `${Math.round(h / 24)}d ago`;
}

export function timeUntil(ts) {
  const d = Math.round((ts - Date.now()) / 86_400_000);
  if (d <= 0) return 'Ends today';
  if (d < 60) return `${d}d left`;
  return `${Math.round(d / 30)}mo left`;
}

export const fmtDate = (ts) => new Date(ts).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
export const fmtShortDate = (ts) => new Date(ts).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
export const fmtTime = (ts) => new Date(ts).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
