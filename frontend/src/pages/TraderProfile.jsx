import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import clsx from 'clsx';
import { ArrowLeft, BadgeCheck, Calendar, Clock, Copy, Settings2, Star, Users } from 'lucide-react';
import { useApp } from '../lib/AppContext.jsx';
import { useApi, useLocalState } from '../lib/hooks.js';
import { fmtCents, fmtDate, fmtNum, fmtPct, fmtUsd, timeAgo } from '../lib/format.js';
import { SeriesChart, StackBar } from '../components/charts.jsx';
import {
  Avatar, Button, Card, CategoryTag, Delta, EmptyState, ErrorState, Pill, RiskMeter, Segmented, Skeleton, Stat, categoryColor,
} from '../components/ui.jsx';

const RANGES = [{ value: 30, label: '30D' }, { value: 90, label: '90D' }, { value: 180, label: '6M' }];

export default function TraderProfile() {
  const { id } = useParams();
  const { openCopy, revision, toast } = useApp();
  const { data: t, error, reload } = useApi(`/traders/${id}`, revision);
  const [range, setRange] = useState(90);
  const [tab, setTab] = useState('positions');
  const [watch, setWatch] = useLocalState('watchlist', []);

  const series = useMemo(() => t?.equity.slice(-range), [t, range]);

  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (!t) {
    return (
      <div className="page">
        <Skeleton h={160} r={14} />
        <div className="grid-main"><Skeleton h={340} r={14} /><Skeleton h={340} r={14} /></div>
      </div>
    );
  }

  const watching = watch.includes(t.id);
  const rangeRet = series.at(-1).v / series[0].v - 1;

  return (
    <div className="page">
      <Link to="/discover" className="back-link"><ArrowLeft size={16} /> Leaderboard</Link>

      <section className="card profile-hero">
        <div className="profile-id">
          <Avatar name={t.handle} size={64} />
          <div>
            <h1 className="profile-name">
              {t.handle}
              {t.verified && <BadgeCheck size={20} className="verified" aria-label="Verified" />}
            </h1>
            <div className="profile-meta">
              <CategoryTag category={t.specialty} />
              <span><Calendar size={14} /> Joined {fmtDate(t.joinedAt)}</span>
              <span><Clock size={14} /> Active {timeAgo(t.lastActiveAt)}</span>
              <span><Users size={14} /> {fmtNum(t.followers)} followers</span>
            </div>
            {t.tags.length > 0 && <div className="tag-row">{t.tags.map((g) => <span key={g} className="soft-tag">{g}</span>)}</div>}
          </div>
        </div>
        <div className="profile-actions">
          <Button
            icon={Star}
            className={clsx(watching && 'watching')}
            onClick={() => {
              setWatch((w) => (watching ? w.filter((x) => x !== t.id) : [...w, t.id]));
              toast(watching ? 'Removed from watchlist' : 'Added to watchlist', { tone: 'info' });
            }}
          >
            {watching ? 'Watching' : 'Watch'}
          </Button>
          {t.copy ? (
            <Button variant="primary" icon={Settings2} onClick={() => openCopy(t, t.copy)}>Edit copy</Button>
          ) : (
            <Button variant="primary" icon={Copy} onClick={() => openCopy(t)}>Copy trader</Button>
          )}
        </div>
        <div className="profile-stats">
          <Stat label="30D ROI" value={<Delta value={t.roi30d} />} />
          <Stat label="90D ROI" value={<Delta value={t.roi90d} />} />
          <Stat label="All-time P&L" value={<span className={t.pnl >= 0 ? 'up' : 'down'}>{fmtUsd(t.pnl, { sign: true, whole: true })}</span>} />
          <Stat label="Win rate" value={fmtPct(t.winRate, { sign: false, digits: 1 })} />
          <Stat label="Risk" value={<RiskMeter value={t.risk} showLabel />} />
          <Stat label="Copiers" value={fmtNum(t.copiers)} />
        </div>
      </section>

      {t.copy && (
        <div className="callout">
          <span className={clsx('status-dot', t.copy.status !== 'active' && 'off')} />
          <span>
            You’re copying this trader with <strong>{fmtUsd(t.copy.allocation, { whole: true })}</strong> ({t.copy.mode}).
            {' '}P&L so far <strong className={t.copy.pnl >= 0 ? 'up' : 'down'}>{fmtUsd(t.copy.pnl, { sign: true })}</strong>
            {' '}across {t.copy.tradesCopied} trades.
          </span>
          {t.copy.status === 'paused' && <Pill tone="warn">Paused</Pill>}
        </div>
      )}

      <div className="grid-main">
        <Card
          title="Equity curve"
          subtitle={<>Selected period <Delta value={rangeRet} /></>}
          actions={<Segmented size="sm" options={RANGES} value={range} onChange={setRange} />}
        >
          <SeriesChart data={series} height={280} />
        </Card>
        <Card title="Risk & style">
          <div className="kv-list">
            <div><span>Sharpe ratio</span><strong>{t.sharpe.toFixed(2)}</strong></div>
            <div><span>Max drawdown</span><strong className="down">{fmtPct(t.maxDrawdown)}</strong></div>
            <div><span>Avg. hold time</span><strong>{t.avgHoldDays} days</strong></div>
            <div><span>Total trades</span><strong>{t.trades.toLocaleString()}</strong></div>
            <div><span>Capital managed</span><strong>{fmtUsd(t.aum, { whole: true })}</strong></div>
          </div>
          <h4 className="sub-head">Category mix</h4>
          <StackBar items={t.categoryMix.map((c) => ({ label: c.category, value: c.share, color: categoryColor(c.category) }))} />
        </Card>
      </div>

      <Card
        pad={false}
        title={<Segmented
          options={[
            { value: 'positions', label: `Open positions (${t.positions.length})` },
            { value: 'trades', label: 'Recent trades' },
          ]}
          value={tab}
          onChange={setTab}
        />}
      >
        {tab === 'positions' ? (
          t.positions.length ? (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr><th>Market</th><th>Side</th><th className="num">Shares</th><th className="num">Entry</th><th className="num">Current</th><th className="num">Unrealized</th></tr>
                </thead>
                <tbody>
                  {t.positions.map((p) => (
                    <tr key={p.marketId}>
                      <td className="cell-market"><Link to={`/markets/${p.marketId}`} className="truncate-2">{p.question}</Link><CategoryTag category={p.category} /></td>
                      <td><span className={clsx('side-tag', p.side === 'YES' ? 'yes' : 'no')}>{p.side}</span></td>
                      <td className="num mono">{p.shares.toLocaleString()}</td>
                      <td className="num mono">{fmtCents(p.avgPrice)}</td>
                      <td className="num mono">{fmtCents(p.current)}</td>
                      <td className="num"><span className={clsx('mono', p.pnl >= 0 ? 'up' : 'down')}>{fmtUsd(p.pnl, { sign: true, whole: true })}</span> <Delta value={p.pnlPct} className="small" /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <EmptyState title="No open positions" />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr><th>When</th><th>Market</th><th>Action</th><th className="num">Price</th><th className="num">Size</th><th className="num">Realized</th></tr>
              </thead>
              <tbody>
                {t.recentTrades.map((tr) => (
                  <tr key={tr.id}>
                    <td className="muted nowrap">{timeAgo(tr.ts)}</td>
                    <td className="cell-market"><Link to={`/markets/${tr.marketId}`} className="truncate-2">{tr.question}</Link></td>
                    <td className="nowrap"><span className={clsx('action', tr.action.toLowerCase())}>{tr.action}</span> <span className={tr.side === 'YES' ? 'up' : 'down'}>{tr.side}</span></td>
                    <td className="num mono">{fmtCents(tr.price)}</td>
                    <td className="num mono">{fmtUsd(tr.amount, { whole: true })}</td>
                    <td className="num mono">{tr.realizedPnl == null ? <span className="muted">—</span> : <span className={tr.realizedPnl >= 0 ? 'up' : 'down'}>{fmtUsd(tr.realizedPnl, { sign: true, whole: true })}</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
