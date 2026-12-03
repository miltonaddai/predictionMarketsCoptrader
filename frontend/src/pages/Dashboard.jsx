import { useState } from 'react';
import { Link } from 'react-router-dom';
import clsx from 'clsx';
import { ArrowRight, Compass, History } from 'lucide-react';
import { useApp } from '../lib/AppContext.jsx';
import { useApi } from '../lib/hooks.js';
import { fmtCents, fmtPct, fmtUsd, timeAgo } from '../lib/format.js';
import { SeriesChart, Sparkline, StackBar } from '../components/charts.jsx';
import {
  Button, Card, CategoryTag, Delta, EmptyState, ErrorState, PageHeader, Pill, RiskMeter, Segmented, Skeleton,
  SkeletonRows, TraderName, categoryColor,
} from '../components/ui.jsx';

const RANGES = [{ value: 7, label: '7D' }, { value: 30, label: '30D' }, { value: 90, label: '90D' }, { value: 180, label: '6M' }];

function Kpi({ label, value, delta, deltaLabel, spark, loading }) {
  return (
    <div className="kpi card">
      <span className="kpi-label">{label}</span>
      {loading ? <Skeleton h={30} w="70%" /> : <span className="kpi-value">{value}</span>}
      <div className="kpi-foot">
        {loading ? <Skeleton h={14} w="40%" /> : (
          <span className="kpi-delta">{delta}{deltaLabel && <span className="muted"> {deltaLabel}</span>}</span>
        )}
        {spark && !loading && <Sparkline data={spark} width={84} height={28} />}
      </div>
    </div>
  );
}

export function StatusPill({ status, reason }) {
  const map = { filled: ['up', 'Filled'], partial: ['warn', 'Partial'], skipped: ['neutral', 'Skipped'] };
  const [t, label] = map[status] || ['neutral', status];
  return <span title={reason || undefined}><Pill tone={t} dot>{label}</Pill></span>;
}

function RecentActivity({ items }) {
  const list = (items || []).slice(0, 9);
  return (
    <Card
      title="Recent copy activity"
      subtitle="Latest trades mirrored from traders you copy"
      className="feed-card"
      pad={false}
    >
      {!items ? (
        <div className="card-body"><SkeletonRows rows={6} h={40} /></div>
      ) : !list.length ? (
        <EmptyState icon={History} title="No copied trades yet">Trades appear here once you copy a trader.</EmptyState>
      ) : (
        <ul className="feed">
          {list.map((e) => (
            <li key={e.id} className="feed-item">
              <span className={clsx('side-badge', e.side === 'YES' ? 'yes' : 'no')}>{e.action === 'BUY' ? 'B' : 'S'}</span>
              <div className="feed-main">
                <div className="feed-line">
                  <Link to={`/traders/${e.traderId}`} className="strong">{e.handle}</Link>
                  <span className="muted">{e.action === 'BUY' ? 'bought' : 'sold'}</span>
                  <span className={e.side === 'YES' ? 'up' : 'down'}>{e.side}</span>
                  <span className="muted">@ {fmtCents(e.price)}</span>
                </div>
                <Link to={`/markets/${e.marketId}`} className="feed-q truncate">{e.question}</Link>
              </div>
              <div className="feed-right">
                {e.status === 'skipped' ? <StatusPill status="skipped" reason={e.reason} /> : <span className="mono">{fmtUsd(e.amount)}</span>}
                <span className="muted small">{timeAgo(e.ts)}</span>
              </div>
            </li>
          ))}
        </ul>
      )}
      <Link to="/activity" className="card-link">Full activity log <ArrowRight size={14} /></Link>
    </Card>
  );
}

export default function Dashboard() {
  const { revision, openCopy } = useApp();
  const pf = useApi('/portfolio', revision);
  const copies = useApi('/copies', revision);
  const traders = useApi('/traders?sort=roi&window=90d');
  const activity = useApi('/activity?limit=12', revision);
  const [range, setRange] = useState(90);

  const p = pf.data;
  const series = p?.series.slice(-range);
  const rangeChange = series ? series.at(-1).v / series[0].v - 1 : 0;
  const suggestions = (traders.data || []).filter((t) => !t.copying).slice(0, 3);

  if (pf.error) return <ErrorState error={pf.error} onRetry={pf.reload} />;

  return (
    <div className="page">
      <PageHeader
        title="Overview"
        subtitle="Your paper portfolio and the traders you copy."
        actions={<Link to="/discover"><Button variant="primary" icon={Compass}>Find traders</Button></Link>}
      />

      <div className="kpi-grid">
        <Kpi loading={!p} label="Portfolio value" value={p && fmtUsd(p.totalValue)}
          delta={p && <Delta value={p.pnlTodayPct} arrow />} deltaLabel="today" spark={p?.series.slice(-30).map((x) => x.v)} />
        <Kpi loading={!p} label="Today’s P&L" value={p && <span className={p.pnlToday >= 0 ? 'up' : 'down'}>{fmtUsd(p.pnlToday, { sign: true })}</span>}
          delta={p && <span className="muted">{fmtUsd(p.cash)} cash available</span>} />
        <Kpi loading={!p} label="30-day return" value={p && <Delta value={p.pnl30dPct} />}
          delta={p && <span className={p.pnl30d >= 0 ? 'up' : 'down'}>{fmtUsd(p.pnl30d, { sign: true })}</span>} deltaLabel="vs 30 days ago" />
        <Kpi loading={!p} label="Copied trades" value={p && p.copiedTrades.toLocaleString()}
          delta={p && <span>{fmtPct(p.winRate, { sign: false, digits: 0 })} win rate</span>}
          deltaLabel={copies.data && `· ${copies.data.filter((c) => c.status === 'active').length} active copies`} />
      </div>

      <div className="grid-main">
        <Card
          title="Performance"
          subtitle={series ? <>Equity over the period · <Delta value={rangeChange} /></> : ' '}
          actions={<Segmented size="sm" options={RANGES} value={range} onChange={setRange} />}
        >
          {series ? <SeriesChart data={series} height={280} /> : <Skeleton h={280} />}
        </Card>

        <Card title="Allocation by trader" subtitle="Capital reserved vs. deployed" actions={<Link to="/copies" className="link">Manage</Link>}>
          {!copies.data ? <SkeletonRows rows={4} h={36} /> : !copies.data.length ? (
            <EmptyState title="No copies yet" action={<Link to="/discover"><Button>Discover traders</Button></Link>} />
          ) : (
            <ul className="alloc-list">
              {copies.data.map((c) => (
                <li key={c.id}>
                  <div className="alloc-top">
                    <Link to={`/traders/${c.traderId}`}><TraderName trader={c.trader} size={26} /></Link>
                    <span className={clsx('mono', c.pnl >= 0 ? 'up' : 'down')}>{fmtUsd(c.pnl, { sign: true })}</span>
                  </div>
                  <div className="meter">
                    <span style={{ width: `${Math.min(100, (c.used / c.allocation) * 100)}%` }} className={c.status === 'paused' ? 'paused' : ''} />
                  </div>
                  <div className="alloc-bottom muted small">
                    <span>{fmtUsd(c.used, { whole: true })} of {fmtUsd(c.allocation, { whole: true })}</span>
                    {c.status === 'paused' ? <Pill tone="warn">Paused</Pill> : <span>{c.tradesCopied} trades</span>}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <div className="grid-main">
        <Card title="Open positions" subtitle={p && `${p.positions.length} positions · ${fmtUsd(p.invested)} market value`} pad={false}>
          {!p ? <div className="card-body"><SkeletonRows rows={5} /></div> : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Market</th><th>Side</th><th className="num">Shares</th><th className="num">Avg → Now</th>
                    <th className="num">Value</th><th className="num">P&L</th>
                  </tr>
                </thead>
                <tbody>
                  {p.positions.map((pos) => (
                    <tr key={pos.id}>
                      <td className="cell-market">
                        <Link to={`/markets/${pos.marketId}`} className="truncate-2">{pos.question}</Link>
                        <CategoryTag category={pos.category} />
                      </td>
                      <td><span className={clsx('side-tag', pos.side === 'YES' ? 'yes' : 'no')}>{pos.side}</span></td>
                      <td className="num mono">{pos.shares.toLocaleString()}</td>
                      <td className="num mono">{fmtCents(pos.avgPrice)} → {fmtCents(pos.current)}</td>
                      <td className="num mono">{fmtUsd(pos.value)}</td>
                      <td className="num">
                        <div className={clsx('mono', pos.pnl >= 0 ? 'up' : 'down')}>{fmtUsd(pos.pnl, { sign: true })}</div>
                        <Delta value={pos.pnlPct} className="small" />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
        <RecentActivity items={activity.data} />
      </div>

      <div className="grid-main">
        <Card title="Suggested traders" subtitle="Top 90-day performers you aren’t copying yet" actions={<Link to="/discover" className="link">See leaderboard</Link>}>
          <div className="suggest-grid">
            {!traders.data ? [0, 1, 2].map((i) => <Skeleton key={i} h={150} r={12} />) : suggestions.map((t) => (
              <div key={t.id} className="suggest">
                <Link to={`/traders/${t.id}`}><TraderName trader={t} sub={t.specialty} /></Link>
                <div className="suggest-mid">
                  <div><span className="muted small">90D ROI</span><Delta value={t.roi90d} className="big" /></div>
                  <Sparkline data={t.spark} width={90} height={36} />
                </div>
                <div className="suggest-foot">
                  <RiskMeter value={t.risk} showLabel />
                  <Button size="sm" variant="primary" onClick={() => openCopy(t)}>Copy</Button>
                </div>
              </div>
            ))}
          </div>
        </Card>
        <Card title="Exposure by category" subtitle="Market value of open positions">
          {!p ? <Skeleton h={120} /> : (
            <StackBar
              items={p.exposure.map((e) => ({ label: e.category, value: e.value, color: categoryColor(e.category) }))}
              format={(v) => fmtUsd(v, { whole: true })}
            />
          )}
        </Card>
      </div>
    </div>
  );
}
