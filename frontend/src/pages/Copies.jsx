import { useState } from 'react';
import { Link } from 'react-router-dom';
import clsx from 'clsx';
import { Compass, Pause, Play, Settings2, Trash2 } from 'lucide-react';
import { useApp } from '../lib/AppContext.jsx';
import { api } from '../lib/api.js';
import { useApi } from '../lib/hooks.js';
import { fmtDate, fmtPct, fmtUsd } from '../lib/format.js';
import { Sparkline } from '../components/charts.jsx';
import {
  Button, Card, ConfirmDialog, Delta, EmptyState, ErrorState, PageHeader, Pill, RiskMeter, Segmented, SkeletonRows, Stat, TraderName,
} from '../components/ui.jsx';

const MODE_LABEL = { proportional: 'Proportional', fixed: 'Fixed amount', mirror: 'Mirror %' };

function sizingText(c) {
  if (c.mode === 'fixed') return `${fmtUsd(c.fixedAmount, { whole: true })} per trade`;
  return `${Math.round(c.ratio * 100)}% of trader size`;
}

export default function Copies() {
  const { revision, openCopy, toast, refresh } = useApp();
  const { data, error, reload, setData } = useApi('/copies', revision);
  const [filter, setFilter] = useState('all');
  const [stopping, setStopping] = useState(null);

  const setStatus = async (c, status) => {
    setData((list) => list.map((x) => (x.id === c.id ? { ...x, status } : x)));
    try {
      await api(`/copies/${c.id}`, { method: 'PATCH', body: { status } });
      toast(status === 'paused' ? `New trades from ${c.trader.handle} won’t be copied.` : `Copying ${c.trader.handle} again.`, {
        title: status === 'paused' ? 'Copy paused' : 'Copy resumed', tone: 'info',
      });
    } catch (e) {
      toast(e.message, { tone: 'error' });
      reload(true);
    }
  };

  const stop = async () => {
    const c = stopping;
    setStopping(null);
    try {
      await api(`/copies/${c.id}`, { method: 'DELETE' });
      setData((list) => list.filter((x) => x.id !== c.id));
      toast(`Stopped copying ${c.trader.handle}. Open positions stay in your portfolio.`, { tone: 'success', title: 'Copy stopped' });
      refresh();
    } catch (e) {
      toast(e.message, { tone: 'error' });
    }
  };

  if (error) return <ErrorState error={error} onRetry={reload} />;

  const list = (data || []).filter((c) => filter === 'all' || c.status === filter);
  const totals = (data || []).reduce(
    (a, c) => ({ alloc: a.alloc + c.allocation, used: a.used + c.used, pnl: a.pnl + c.pnl, trades: a.trades + c.tradesCopied, active: a.active + (c.status === 'active') }),
    { alloc: 0, used: 0, pnl: 0, trades: 0, active: 0 }
  );

  return (
    <div className="page">
      <PageHeader
        title="My copies"
        subtitle="Every trader you mirror, how much capital they control and how it’s going."
        actions={<Link to="/discover"><Button variant="primary" icon={Compass}>Add trader</Button></Link>}
      />

      <div className="summary-strip card">
        <Stat label="Active copies" value={`${totals.active} / ${data?.length ?? 0}`} />
        <Stat label="Allocated" value={fmtUsd(totals.alloc, { whole: true })} sub={`${fmtUsd(totals.used, { whole: true })} deployed`} />
        <Stat label="Copied P&L" value={<span className={totals.pnl >= 0 ? 'up' : 'down'}>{fmtUsd(totals.pnl, { sign: true })}</span>}
          sub={totals.alloc ? <Delta value={totals.pnl / totals.alloc} /> : null} />
        <Stat label="Trades copied" value={totals.trades.toLocaleString()} />
      </div>

      <div className="row-between">
        <Segmented size="sm" value={filter} onChange={setFilter}
          options={[{ value: 'all', label: 'All' }, { value: 'active', label: 'Active' }, { value: 'paused', label: 'Paused' }]} />
      </div>

      {!data ? <Card><SkeletonRows rows={4} h={88} /></Card> : !list.length ? (
        <Card>
          <EmptyState icon={Compass} title={data.length ? 'Nothing in this view' : 'You aren’t copying anyone yet'}
            action={!data.length && <Link to="/discover"><Button variant="primary">Browse the leaderboard</Button></Link>}>
            {!data.length && 'Pick a trader, set an allocation and risk limits, and their trades are mirrored automatically.'}
          </EmptyState>
        </Card>
      ) : (
        <div className="copy-list">
          {list.map((c) => {
            const usedPct = Math.min(1, c.used / c.allocation);
            return (
              <article key={c.id} className={clsx('copy-row card', c.status === 'paused' && 'is-paused')}>
                <div className="copy-who">
                  <Link to={`/traders/${c.traderId}`}><TraderName trader={c.trader} size={40} sub={`Since ${fmtDate(c.startedAt)}`} /></Link>
                  <Pill tone={c.status === 'active' ? 'up' : 'warn'} dot>{c.status === 'active' ? 'Active' : 'Paused'}</Pill>
                </div>

                <div className="copy-alloc">
                  <div className="copy-alloc-top">
                    <span className="muted small">Deployed</span>
                    <span className="mono small">{fmtUsd(c.used, { whole: true })} / {fmtUsd(c.allocation, { whole: true })}</span>
                  </div>
                  <div className="meter"><span style={{ width: `${usedPct * 100}%` }} className={c.status === 'paused' ? 'paused' : ''} /></div>
                  <div className="copy-tags">
                    <span className="soft-tag">{MODE_LABEL[c.mode]}</span>
                    <span className="soft-tag">{sizingText(c)}</span>
                    <span className="soft-tag">Max {fmtUsd(c.maxPerTrade, { whole: true })}</span>
                    <span className="soft-tag">{c.slippage}% slippage</span>
                  </div>
                </div>

                <div className="copy-metrics">
                  <Stat label="P&L" value={<span className={c.pnl >= 0 ? 'up' : 'down'}>{fmtUsd(c.pnl, { sign: true })}</span>}
                    sub={<Delta value={c.pnl / c.allocation} />} />
                  <Stat label="Trades" value={c.tradesCopied} />
                  <Stat label="Trader 90D" value={<Delta value={c.trader.roi90d} />} sub={<RiskMeter value={c.trader.risk} />} />
                  <Sparkline data={c.trader.spark} width={96} height={36} />
                </div>

                <div className="copy-actions">
                  {c.status === 'active' ? (
                    <Button size="sm" icon={Pause} onClick={() => setStatus(c, 'paused')}>Pause</Button>
                  ) : (
                    <Button size="sm" icon={Play} variant="primary" onClick={() => setStatus(c, 'active')}>Resume</Button>
                  )}
                  <Button size="sm" icon={Settings2} onClick={() => openCopy(c.trader, c)} aria-label="Edit" title="Edit settings" />
                  <Button size="sm" icon={Trash2} variant="ghost-danger" onClick={() => setStopping(c)} aria-label="Stop copying" title="Stop copying" />
                </div>
              </article>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={!!stopping}
        title={`Stop copying ${stopping?.trader.handle}?`}
        danger
        confirmLabel="Stop copying"
        onConfirm={stop}
        onClose={() => setStopping(null)}
      >
        New trades won’t be mirrored. Your {fmtUsd(stopping?.used ?? 0, { whole: true })} in open positions stays in the portfolio,
        so you can close them manually. Copied P&L to date: {fmtPct((stopping?.pnl ?? 0) / (stopping?.allocation || 1))}.
      </ConfirmDialog>
    </div>
  );
}
