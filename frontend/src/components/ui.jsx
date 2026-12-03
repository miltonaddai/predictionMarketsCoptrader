import { useEffect, useRef } from 'react';
import clsx from 'clsx';
import { AlertTriangle, BadgeCheck, Inbox, RefreshCw, X } from 'lucide-react';
import { fmtPct, tone } from '../lib/format.js';

export function Card({ title, subtitle, actions, children, className, pad = true, ...rest }) {
  return (
    <section className={clsx('card', className)} {...rest}>
      {(title || actions) && (
        <header className="card-head">
          <div>
            {title && <h3 className="card-title">{title}</h3>}
            {subtitle && <p className="card-sub">{subtitle}</p>}
          </div>
          {actions && <div className="card-actions">{actions}</div>}
        </header>
      )}
      <div className={clsx(pad && 'card-body')}>{children}</div>
    </section>
  );
}

export function PageHeader({ title, subtitle, actions, back }) {
  return (
    <div className="page-head">
      <div>
        {back}
        <h1 className="page-title">{title}</h1>
        {subtitle && <p className="page-sub">{subtitle}</p>}
      </div>
      {actions && <div className="page-actions">{actions}</div>}
    </div>
  );
}

export function Button({ variant = 'secondary', size, icon: Icon, children, className, ...rest }) {
  return (
    <button className={clsx('btn', `btn-${variant}`, size && `btn-${size}`, !children && 'btn-icon', className)} {...rest}>
      {Icon && <Icon size={size === 'sm' ? 14 : 16} strokeWidth={2} />}
      {children}
    </button>
  );
}

export function Delta({ value, format = (v) => fmtPct(v), className, arrow = false }) {
  const t = tone(value);
  return (
    <span className={clsx('delta', t, className)}>
      {arrow && <span className="delta-arrow">{t === 'up' ? '▲' : t === 'down' ? '▼' : '–'}</span>}
      {format(value)}
    </span>
  );
}

export function Pill({ tone: t = 'neutral', children, dot, className }) {
  return (
    <span className={clsx('pill', `pill-${t}`, className)}>
      {dot && <span className="pill-dot" />}
      {children}
    </span>
  );
}

const CAT_HUES = { Politics: 260, Economics: 200, Sports: 145, Science: 185, Culture: 320, Climate: 95, Tech: 30 };
export function CategoryTag({ category }) {
  const hue = CAT_HUES[category] ?? 220;
  return (
    <span className="cat-tag" style={{ '--hue': hue }}>
      {category}
    </span>
  );
}
export const categoryColor = (c) => `hsl(${CAT_HUES[c] ?? 220} 65% 60%)`;

function hash(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) | 0;
  return Math.abs(h);
}

export function Avatar({ name = '?', size = 32, className }) {
  const h = hash(name);
  const a = h % 360;
  const b = (a + 40 + (h % 80)) % 360;
  const initials = (name.match(/[A-Z]/g) || [name[0]]).slice(0, 2).join('').toUpperCase();
  return (
    <span
      className={clsx('avatar', className)}
      style={{
        width: size, height: size, fontSize: size * 0.38,
        background: `linear-gradient(135deg, hsl(${a} 70% 55%), hsl(${b} 70% 42%))`,
      }}
      aria-hidden
    >
      {initials}
    </span>
  );
}

export function TraderName({ trader, size = 32, sub }) {
  return (
    <span className="trader-name">
      <Avatar name={trader.handle} size={size} />
      <span className="trader-name-text">
        <span className="trader-handle">
          {trader.handle}
          {trader.verified && <BadgeCheck size={14} className="verified" aria-label="Verified" />}
        </span>
        {sub && <span className="trader-sub">{sub}</span>}
      </span>
    </span>
  );
}

export function RiskMeter({ value, showLabel = false }) {
  const labels = ['', 'Very low', 'Low', 'Medium', 'High', 'Very high'];
  return (
    <span className="risk" title={`Risk: ${labels[value]}`}>
      <span className={clsx('risk-bars', `risk-${value}`)}>
        {[1, 2, 3, 4, 5].map((i) => (
          <span key={i} className={clsx('risk-bar', i <= value && 'on')} style={{ height: 4 + i * 2 }} />
        ))}
      </span>
      {showLabel && <span className="risk-label">{labels[value]}</span>}
    </span>
  );
}

export function ProbBar({ yes, compact }) {
  const pct = Math.round(yes * 100);
  return (
    <div className={clsx('prob', compact && 'prob-compact')}>
      <div className="prob-track">
        <div className="prob-yes" style={{ width: `${pct}%` }} />
      </div>
      {!compact && (
        <div className="prob-labels">
          <span className="up">Yes {pct}¢</span>
          <span className="down">No {100 - pct}¢</span>
        </div>
      )}
    </div>
  );
}

export function Segmented({ options, value, onChange, size }) {
  return (
    <div className={clsx('segmented', size && `segmented-${size}`)} role="tablist">
      {options.map((o) => {
        const opt = typeof o === 'string' ? { value: o, label: o } : o;
        return (
          <button
            key={opt.value}
            role="tab"
            aria-selected={value === opt.value}
            className={clsx('seg', value === opt.value && 'active')}
            onClick={() => onChange(opt.value)}
            title={opt.title}
          >
            {opt.icon && <opt.icon size={14} />}
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

export function Chips({ options, value, onChange, multi = false }) {
  const isOn = (v) => (multi ? value.includes(v) : value === v);
  const toggle = (v) => {
    if (!multi) return onChange(v);
    onChange(isOn(v) ? value.filter((x) => x !== v) : [...value, v]);
  };
  return (
    <div className="chips">
      {options.map((o) => (
        <button key={o} className={clsx('chip', isOn(o) && 'active')} onClick={() => toggle(o)}>
          {o}
        </button>
      ))}
    </div>
  );
}

export function Toggle({ checked, onChange, label, description, disabled }) {
  return (
    <label className={clsx('toggle-row', disabled && 'disabled')}>
      <span className="toggle-text">
        <span className="toggle-label">{label}</span>
        {description && <span className="toggle-desc">{description}</span>}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        className={clsx('switch', checked && 'on')}
        onClick={() => onChange(!checked)}
      >
        <span className="switch-knob" />
      </button>
    </label>
  );
}

export function Field({ label, hint, children, right }) {
  return (
    <div className="field">
      <div className="field-top">
        <span className="field-label">{label}</span>
        {right && <span className="field-right">{right}</span>}
      </div>
      {children}
      {hint && <p className="field-hint">{hint}</p>}
    </div>
  );
}

export function NumberInput({ value, onChange, prefix, suffix, min = 0, max, step = 1 }) {
  return (
    <div className="num-input">
      {prefix && <span className="affix">{prefix}</span>}
      <input
        type="number"
        value={value}
        min={min}
        max={max}
        step={step}
        onChange={(e) => onChange(e.target.value === '' ? '' : Number(e.target.value))}
      />
      {suffix && <span className="affix">{suffix}</span>}
    </div>
  );
}

export function Slider({ value, onChange, min, max, step = 1 }) {
  const pct = ((value - min) / (max - min)) * 100;
  return (
    <input
      type="range"
      className="slider"
      value={value}
      min={min}
      max={max}
      step={step}
      style={{ '--pct': `${pct}%` }}
      onChange={(e) => onChange(Number(e.target.value))}
    />
  );
}

export function Stat({ label, value, sub, className }) {
  return (
    <div className={clsx('stat', className)}>
      <span className="stat-label">{label}</span>
      <span className="stat-value">{value}</span>
      {sub && <span className="stat-sub">{sub}</span>}
    </div>
  );
}

export function Skeleton({ h = 16, w = '100%', r = 6, className }) {
  return <span className={clsx('skeleton', className)} style={{ height: h, width: w, borderRadius: r }} />;
}

export function SkeletonRows({ rows = 5, h = 44 }) {
  return (
    <div className="skeleton-rows">
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} h={h} />
      ))}
    </div>
  );
}

export function EmptyState({ icon: Icon = Inbox, title, children, action }) {
  return (
    <div className="empty">
      <span className="empty-icon"><Icon size={22} /></span>
      <h4>{title}</h4>
      {children && <p>{children}</p>}
      {action}
    </div>
  );
}

export function ErrorState({ error, onRetry }) {
  return (
    <div className="empty error">
      <span className="empty-icon"><AlertTriangle size={22} /></span>
      <h4>Couldn’t load data</h4>
      <p>{error?.message}</p>
      {onRetry && <Button icon={RefreshCw} onClick={() => onRetry()}>Retry</Button>}
    </div>
  );
}

export function Drawer({ open, onClose, title, children, footer, width = 460 }) {
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return;
    const k = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', k);
    document.body.style.overflow = 'hidden';
    ref.current?.focus({ preventScroll: true });
    return () => {
      document.removeEventListener('keydown', k);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <aside className="drawer" style={{ '--w': `${width}px` }} ref={ref} tabIndex={-1} role="dialog" aria-modal="true">
        <header className="drawer-head">
          <div className="drawer-title">{title}</div>
          <Button variant="ghost" icon={X} onClick={onClose} aria-label="Close" />
        </header>
        <div className="drawer-body">{children}</div>
        {footer && <footer className="drawer-foot">{footer}</footer>}
      </aside>
    </div>
  );
}

export function ConfirmDialog({ open, title, children, confirmLabel = 'Confirm', danger, onConfirm, onClose }) {
  useEffect(() => {
    if (!open) return;
    const k = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', k);
    return () => document.removeEventListener('keydown', k);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="overlay center" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="dialog" role="alertdialog" aria-modal="true">
        <h3>{title}</h3>
        <div className="dialog-body">{children}</div>
        <div className="dialog-actions">
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button variant={danger ? 'danger' : 'primary'} onClick={onConfirm} autoFocus>{confirmLabel}</Button>
        </div>
      </div>
    </div>
  );
}
