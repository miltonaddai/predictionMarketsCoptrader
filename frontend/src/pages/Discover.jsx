import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import clsx from 'clsx';
import { Check, LayoutGrid, List, Search, Users } from 'lucide-react';
import { useApp } from '../lib/AppContext.jsx';
import { useApi, useDebounced, useLocalState } from '../lib/hooks.js';
import { fmtCompactUsd, fmtNum, fmtPct, fmtUsd } from '../lib/format.js';
import { Sparkline } from '../components/charts.jsx';
import {
  Button, Card, Chips, Delta, EmptyState, ErrorState, PageHeader, RiskMeter, Segmented, Skeleton, SkeletonRows, TraderName,
} from '../components/ui.jsx';

const CATS = ['All', 'Politics', 'Economics', 'Sports', 'Science', 'Culture', 'Climate', 'Tech'];
const WINDOWS = [{ value: '30d', label: '30D' }, { value: '90d', label: '90D' }, { value: 'all', label: 'All time' }];
const SORTS = [
  { value: 'roi', label: 'Highest ROI' },
  { value: 'pnl', label: 'Highest P&L' },
  { value: 'winRate', label: 'Win rate' },
  { value: 'copiers', label: 'Most copied' },
  { value: 'risk', label: 'Lowest risk' },
];

function CopyButton({ trader, size = 'sm' }) {
  const { openCopy } = useApp();
  if (trader.copying) {
    return <Link to="/copies"><Button size={size} variant="success-soft" icon={Check}>Copying</Button></Link>;
  }
  return <Button size={size} variant="primary" onClick={(e) => { e.stopPropagation(); openCopy(trader); }}>Copy</Button>;
}

function WinRate({ value }) {
  return (
    <div className="winrate">
      <span className="mono">{fmtPct(value, { sign: false, digits: 0 })}</span>
      <span className="winrate-bar"><span style={{ width: `${value * 100}%` }} /></span>
    </div>
  );
}

function TableView({ list }) {
  const navigate = useNavigate();
  return (
    <div className="table-wrap">
      <table className="table table-hover">
        <thead>
          <tr>
            <th className="rank">#</th><th>Trader</th><th className="num">ROI</th><th className="num hide-md">P&L</th>
            <th>Win rate</th><th className="num hide-md">Trades</th><th>Risk</th><th className="num hide-md">Copiers</th>
            <th className="hide-sm">Trend</th><th />
          </tr>
        </thead>
        <tbody>
          {list.map((t) => (
            <tr key={t.id} onClick={() => navigate(`/traders/${t.id}`)}>
              <td className="rank"><span className={clsx('rank-num', t.rank <= 3 && `top${t.rank}`)}>{t.rank}</span></td>
              <td>
                <TraderName trader={t} sub={<>{t.specialty}{t.tags[0] && <> · {t.tags[0]}</>}</>} />
              </td>
              <td className="num"><Delta value={t.roi} className="strong" /></td>
              <td className={clsx('num mono hide-md', t.pnl >= 0 ? 'up' : 'down')}>{fmtUsd(t.pnl, { sign: true, whole: true })}</td>
              <td><WinRate value={t.winRate} /></td>
              <td className="num mono hide-md">{t.trades.toLocaleString()}</td>
              <td><RiskMeter value={t.risk} /></td>
              <td className="num mono hide-md">{fmtNum(t.copiers)}</td>
              <td className="hide-sm"><Sparkline data={t.spark} width={88} height={28} /></td>
              <td className="num"><CopyButton trader={t} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function CardView({ list }) {
  return (
    <div className="trader-grid">
      {list.map((t) => (
        <article key={t.id} className="trader-card card">
          <div className="trader-card-head">
            <Link to={`/traders/${t.id}`}><TraderName trader={t} size={40} sub={`${t.specialty} · #${t.rank}`} /></Link>
            <CopyButton trader={t} />
          </div>
          <div className="trader-card-chart">
            <div>
              <span className="muted small">ROI</span>
              <Delta value={t.roi} className="big" />
            </div>
            <Sparkline data={t.spark} width={130} height={44} />
          </div>
          <div className="mini-stats">
            <div><span>Win rate</span><strong>{fmtPct(t.winRate, { sign: false, digits: 0 })}</strong></div>
            <div><span>AUM</span><strong>{fmtCompactUsd(t.aum)}</strong></div>
            <div><span>Copiers</span><strong>{fmtNum(t.copiers)}</strong></div>
            <div><span>Risk</span><RiskMeter value={t.risk} /></div>
          </div>
          {t.tags.length > 0 && (
            <div className="tag-row">{t.tags.map((g) => <span key={g} className="soft-tag">{g}</span>)}</div>
          )}
        </article>
      ))}
    </div>
  );
}

export default function Discover() {
  const { revision } = useApp();
  const [cat, setCat] = useState('All');
  const [win, setWin] = useState('90d');
  const [sort, setSort] = useState('roi');
  const [q, setQ] = useState('');
  const [view, setView] = useLocalState('discoverView', 'table');
  const dq = useDebounced(q);
  const params = new URLSearchParams({ category: cat, window: win, sort, q: dq });
  const { data, error, loading, reload } = useApi(`/traders?${params}`, revision);

  return (
    <div className="page">
      <PageHeader title="Discover traders" subtitle="Rank forecasters by performance, consistency and risk, then mirror their trades." />

      <Card className="filters-card">
        <div className="filters">
          <div className="input-icon">
            <Search size={16} />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter by handle" />
          </div>
          <Segmented size="sm" options={WINDOWS} value={win} onChange={setWin} />
          <select className="select" value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort">
            {SORTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </select>
          <div className="spacer" />
          <Segmented
            size="sm"
            value={view}
            onChange={setView}
            options={[{ value: 'table', icon: List, label: '', title: 'Table' }, { value: 'cards', icon: LayoutGrid, label: '', title: 'Cards' }]}
          />
        </div>
        <Chips options={CATS} value={cat} onChange={setCat} />
      </Card>

      {error ? <ErrorState error={error} onRetry={reload} /> : loading && !data ? (
        view === 'table' ? <Card><SkeletonRows rows={8} h={48} /></Card> : (
          <div className="trader-grid">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} h={220} r={14} />)}</div>
        )
      ) : !data.length ? (
        <Card><EmptyState icon={Users} title="No traders match">Try another category or clear the search.</EmptyState></Card>
      ) : view === 'table' ? (
        <Card pad={false}><TableView list={data} /></Card>
      ) : (
        <CardView list={data} />
      )}
    </div>
  );
}
