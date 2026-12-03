import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import clsx from 'clsx';
import { Download, ListFilter } from 'lucide-react';
import { useApp } from '../lib/AppContext.jsx';
import { useApi } from '../lib/hooks.js';
import { fmtCents, fmtShortDate, fmtTime, fmtUsd } from '../lib/format.js';
import {
  Button, Card, CategoryTag, EmptyState, ErrorState, PageHeader, Segmented, SkeletonRows, Stat,
} from '../components/ui.jsx';
import { StatusPill } from './Dashboard.jsx';

const STATUS = [
  { value: 'all', label: 'All' }, { value: 'filled', label: 'Filled' },
  { value: 'partial', label: 'Partial' }, { value: 'skipped', label: 'Skipped' },
];

function toCsv(rows) {
  const head = ['time', 'trader', 'market', 'action', 'side', 'price', 'shares', 'amount', 'status', 'reason'];
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  return [head.join(','), ...rows.map((r) => [new Date(r.ts).toISOString(), r.handle, r.question, r.action, r.side, r.price, r.shares, r.amount, r.status, r.reason].map(esc).join(','))].join('\n');
}

export default function ActivityPage() {
  const { revision } = useApp();
  const [status, setStatus] = useState('all');
  const [trader, setTrader] = useState('');
  const { data, error, reload } = useApi(`/activity?status=${status}${trader ? `&traderId=${trader}` : ''}`, revision);
  const all = useApi('/activity', revision);

  const traders = useMemo(() => {
    const map = new Map();
    (all.data || []).forEach((a) => a.traderId && map.set(a.traderId, a.handle));
    return [...map.entries()];
  }, [all.data]);

  const stats = useMemo(() => {
    const rows = all.data || [];
    const filled = rows.filter((r) => r.status !== 'skipped');
    return {
      total: rows.length,
      fillRate: rows.length ? filled.length / rows.length : 0,
      volume: filled.reduce((a, r) => a + r.amount, 0),
      skipped: rows.length - filled.length,
    };
  }, [all.data]);

  const download = () => {
    const blob = new Blob([toCsv(data || [])], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'copy-activity.csv';
    a.click();
    URL.revokeObjectURL(a.href);
  };

  // Group rows by day for a readable log.
  const groups = useMemo(() => {
    const g = [];
    (data || []).forEach((r) => {
      const day = fmtShortDate(r.ts);
      if (!g.length || g.at(-1).day !== day) g.push({ day, rows: [] });
      g.at(-1).rows.push(r);
    });
    return g;
  }, [data]);

  if (error) return <ErrorState error={error} onRetry={reload} />;

  return (
    <div className="page">
      <PageHeader
        title="Activity"
        subtitle="Every trade your copied traders made, and what happened when we mirrored it."
        actions={<Button icon={Download} onClick={download} disabled={!data?.length}>Export CSV</Button>}
      />

      <div className="summary-strip card">
        <Stat label="Events" value={stats.total} />
        <Stat label="Fill rate" value={`${Math.round(stats.fillRate * 100)}%`} />
        <Stat label="Copied volume" value={fmtUsd(stats.volume, { whole: true })} />
        <Stat label="Skipped by risk rules" value={stats.skipped} />
      </div>

      <div className="row-between">
        <Segmented size="sm" options={STATUS} value={status} onChange={setStatus} />
        <label className="select-wrap">
          <ListFilter size={14} />
          <select className="select" value={trader} onChange={(e) => setTrader(e.target.value)}>
            <option value="">All traders</option>
            {traders.map(([id, handle]) => <option key={id} value={id}>{handle}</option>)}
          </select>
        </label>
      </div>

      <Card pad={false}>
        {!data ? <div className="card-body"><SkeletonRows rows={8} /></div> : !data.length ? (
          <EmptyState title="No activity in this view" />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Time</th><th>Trader</th><th>Market</th><th>Action</th><th className="num">Price</th>
                  <th className="num hide-md">Trader size</th><th className="num">Your copy</th><th>Status</th>
                </tr>
              </thead>
              {groups.map((g) => (
                <tbody key={g.day}>
                  <tr className="group-row"><td colSpan={8}>{g.day}</td></tr>
                  {g.rows.map((r) => (
                    <tr key={r.id} className={clsx(r.status === 'skipped' && 'dim')}>
                      <td className="mono muted nowrap">{fmtTime(r.ts)}</td>
                      <td className="nowrap">{r.traderId ? <Link to={`/traders/${r.traderId}`} className="strong">{r.handle}</Link> : <span className="muted">Manual</span>}</td>
                      <td className="cell-market"><Link to={`/markets/${r.marketId}`} className="truncate-2">{r.question}</Link><CategoryTag category={r.category} /></td>
                      <td className="nowrap"><span className={clsx('action', r.action.toLowerCase())}>{r.action}</span> <span className={r.side === 'YES' ? 'up' : 'down'}>{r.side}</span></td>
                      <td className="num mono">{fmtCents(r.price)}</td>
                      <td className="num mono muted hide-md">{r.sourceShares.toLocaleString()} sh</td>
                      <td className="num mono">{r.status === 'skipped' ? '—' : fmtUsd(r.amount)}</td>
                      <td>
                        <StatusPill status={r.status} reason={r.reason} />
                        {r.reason && <div className="muted small reason">{r.reason}</div>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              ))}
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
