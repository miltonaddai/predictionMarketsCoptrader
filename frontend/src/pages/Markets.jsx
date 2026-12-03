import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import clsx from 'clsx';
import { BarChart3, Clock, Search, Users } from 'lucide-react';
import { useApp } from '../lib/AppContext.jsx';
import { api } from '../lib/api.js';
import { useApi, useDebounced } from '../lib/hooks.js';
import { fmtCents, fmtCompactUsd, fmtDate, fmtInt, fmtPct, fmtUsd, timeUntil } from '../lib/format.js';
import { SeriesChart, Sparkline } from '../components/charts.jsx';
import {
  Button, Card, CategoryTag, Chips, Delta, Drawer, EmptyState, ErrorState, NumberInput, PageHeader, Pill, ProbBar,
  Segmented, Skeleton, TraderName,
} from '../components/ui.jsx';

const CATS = ['All', 'Politics', 'Economics', 'Sports', 'Science', 'Culture', 'Climate', 'Tech'];
const SORTS = [
  { value: 'volume', label: 'Top volume' },
  { value: 'movers', label: 'Biggest movers' },
  { value: 'ending', label: 'Ending soon' },
  { value: 'newest', label: 'Newest' },
];

const centsDelta = (v) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(Math.round(v * 100))}¢`;

function MarketCard({ m, onOpen }) {
  return (
    <article className="market-card card" onClick={onOpen} tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && onOpen()}>
      <div className="market-top">
        <CategoryTag category={m.category} />
        <span className="muted small"><Clock size={12} /> {timeUntil(m.endsAt)}</span>
      </div>
      <h3 className="market-q">{m.question}</h3>
      <div className="market-price-row">
        <div>
          <span className="market-yes">{Math.round(m.yes * 100)}%</span>
          <span className="muted small"> chance</span>
          <div><Delta value={m.change24h} format={centsDelta} arrow className="small" /> <span className="muted small">24h</span></div>
        </div>
        <Sparkline data={m.spark} width={110} height={40} />
      </div>
      <ProbBar yes={m.yes} />
      <div className="market-foot muted small">
        <span><BarChart3 size={12} /> {fmtCompactUsd(m.volume)} vol</span>
        <span><Users size={12} /> {fmtInt(m.holders)}</span>
        {m.trackedTraders > 0 && <Pill tone="accent">{m.trackedTraders} top traders in</Pill>}
      </div>
    </article>
  );
}

function MarketDrawer({ id, onClose }) {
  const { toast, refresh } = useApp();
  const { data: m, error, reload } = useApi(`/markets/${id}`);
  const [side, setSide] = useState('YES');
  const [amount, setAmount] = useState(50);
  const [busy, setBusy] = useState(false);
  const price = m ? (side === 'YES' ? m.yes : 1 - m.yes) : 0;
  const shares = price ? Math.floor((amount || 0) / price) : 0;

  const place = async () => {
    setBusy(true);
    try {
      await api('/orders', { method: 'POST', body: { marketId: id, side, amount } });
      toast(`Bought ${shares.toLocaleString()} ${side} shares at ${fmtCents(price)}.`, { tone: 'success', title: 'Paper order filled' });
      refresh();
    } catch (e) {
      toast(e.message, { tone: 'error', title: 'Order failed' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Drawer open onClose={onClose} width={560} title={m ? <CategoryTag category={m.category} /> : 'Market'}>
      {error ? <ErrorState error={error} onRetry={reload} /> : !m ? (
        <div className="stack"><Skeleton h={28} /><Skeleton h={220} /><Skeleton h={120} /></div>
      ) : (
        <div className="stack">
          <h2 className="drawer-h2">{m.question}</h2>
          <div className="market-head-stats">
            <div>
              <span className="market-yes big">{Math.round(m.yes * 100)}%</span>
              <span className="muted"> chance · </span>
              <Delta value={m.change24h} format={centsDelta} arrow /> <span className="muted small">24h</span>
            </div>
            <span className="muted small">Resolves {fmtDate(m.endsAt)}</span>
          </div>
          <SeriesChart data={m.history} kind="prob" height={220} valueFormat={(v) => `${Math.round(v * 100)}% yes`} tone="accent" />

          <div className="kv-grid">
            <div><span>Volume</span><strong>{fmtUsd(m.volume, { whole: true })}</strong></div>
            <div><span>Liquidity</span><strong>{fmtUsd(m.liquidity, { whole: true })}</strong></div>
            <div><span>Holders</span><strong>{fmtInt(m.holders)}</strong></div>
          </div>

          <section className="ticket">
            <div className="ticket-sides">
              <button className={clsx('side-btn yes', side === 'YES' && 'active')} onClick={() => setSide('YES')}>
                Yes <span>{fmtCents(m.yes)}</span>
              </button>
              <button className={clsx('side-btn no', side === 'NO' && 'active')} onClick={() => setSide('NO')}>
                No <span>{fmtCents(1 - m.yes)}</span>
              </button>
            </div>
            <div className="ticket-row">
              <NumberInput value={amount} onChange={setAmount} prefix="$" step={10} />
              <div className="quick-row">
                {[10, 50, 100, 250].map((v) => <button key={v} className={clsx('chip', amount === v && 'active')} onClick={() => setAmount(v)}>${v}</button>)}
              </div>
            </div>
            <div className="ticket-summary">
              <div><span>Shares</span><strong>{shares.toLocaleString()}</strong></div>
              <div><span>Payout if {side}</span><strong className="up">{fmtUsd(shares)}</strong></div>
              <div><span>Potential return</span><strong>{amount > 0 ? fmtPct(shares / amount - 1) : '—'}</strong></div>
            </div>
            <Button variant={side === 'YES' ? 'yes' : 'no'} className="block" disabled={!(amount > 0) || busy} onClick={place}>
              {busy ? 'Placing…' : `Buy ${side} · paper`}
            </Button>
          </section>

          <section>
            <h4 className="sub-head">Top traders in this market</h4>
            {!m.topHolders?.length ? (
              <EmptyState title="No tracked traders hold this market" />
            ) : (
              <ul className="holder-list">
                {m.topHolders.map((h) => (
                  <li key={h.traderId}>
                    <Link to={`/traders/${h.traderId}`} onClick={onClose}>
                      <TraderName trader={{ handle: h.handle }} size={28} sub={<>90D <Delta value={h.roi90d} /></>} />
                    </Link>
                    <span className={clsx('side-tag', h.side === 'YES' ? 'yes' : 'no')}>{h.side}</span>
                    <span className="mono small">{h.shares.toLocaleString()} @ {fmtCents(h.avgPrice)}</span>
                    {h.copying && <Pill tone="accent">Copying</Pill>}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </Drawer>
  );
}

export default function Markets() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [cat, setCat] = useState('All');
  const [sort, setSort] = useState('volume');
  const [q, setQ] = useState('');
  const dq = useDebounced(q);
  const { data, error, loading, reload } = useApi(`/markets?${new URLSearchParams({ category: cat, sort, q: dq })}`);

  return (
    <div className="page">
      <PageHeader title="Markets" subtitle="Prediction markets. Prices are the market-implied probability of Yes." />

      <Card className="filters-card">
        <div className="filters">
          <div className="input-icon">
            <Search size={16} />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search markets" />
          </div>
          <Segmented size="sm" options={SORTS} value={sort} onChange={setSort} />
        </div>
        <Chips options={CATS} value={cat} onChange={setCat} />
      </Card>

      {error ? <ErrorState error={error} onRetry={reload} /> : loading && !data ? (
        <div className="market-grid">{Array.from({ length: 9 }, (_, i) => <Skeleton key={i} h={230} r={14} />)}</div>
      ) : !data.length ? (
        <Card><EmptyState title="No markets found">Try a different category or search term.</EmptyState></Card>
      ) : (
        <div className="market-grid">
          {data.map((m) => <MarketCard key={m.id} m={m}onOpen={() => navigate(`/markets/${m.id}`)} />)}
        </div>
      )}

      {id && <MarketDrawer key={id} id={id} onClose={() => navigate('/markets')} />}
    </div>
  );
}
