import express from 'express';
import cors from 'cors';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  CATEGORIES, markets, marketById, traders, traderById, copies, activity, portfolio,
  portfolioPositions, settings, round,
} from './data.js';

const PORT = process.env.PORT || 4000;
const app = express();
app.use(cors());
app.use(express.json());

// ---------- shaping helpers ----------
const spark = (series, n = 30) => series.slice(-n).map((p) => p.v);

const traderSummary = (t) => {
  const { equity, positions, recentTrades, ...rest } = t;
  return { ...rest, spark: spark(equity), copying: copies.some((c) => c.traderId === t.id) };
};

const marketSummary = (m) => {
  const { history, ...rest } = m;
  const tracked = traders.filter((t) => t.positions.some((p) => p.marketId === m.id)).length;
  return { ...rest, spark: spark(history), trackedTraders: tracked };
};

const positionView = (p) => {
  const m = marketById(p.marketId);
  const current = p.side === 'YES' ? m.yes : round(1 - m.yes, 2);
  const value = round(current * p.shares, 2);
  const cost = round(p.avgPrice * p.shares, 2);
  return {
    ...p, question: m.question, category: m.category, current, value, cost,
    pnl: round(value - cost, 2), pnlPct: round(value / cost - 1, 4), endsAt: m.endsAt,
  };
};

const copyView = (c) => {
  const t = traderById(c.traderId);
  return { ...c, trader: traderSummary(t) };
};

// ---------- routes ----------
app.get('/api/health', (_req, res) => res.json({ ok: true, mode: settings.paperMode ? 'paper' : 'live' }));

app.get('/api/meta', (_req, res) => res.json({ categories: CATEGORIES }));

app.get('/api/portfolio', (_req, res) => {
  const positions = portfolioPositions.map(positionView);
  const invested = positions.reduce((a, p) => a + p.value, 0);
  const series = portfolio.equity;
  const last = series.at(-1).v;
  const prev = series.at(-2).v;
  const d30 = series.at(-31).v;
  const filled = activity.filter((a) => a.status !== 'skipped');
  const exposure = {};
  positions.forEach((p) => (exposure[p.category] = (exposure[p.category] || 0) + p.value));
  res.json({
    totalValue: round(last, 2),
    cash: portfolio.cash,
    invested: round(invested, 2),
    pnlToday: round(last - prev, 2),
    pnlTodayPct: round(last / prev - 1, 4),
    pnl30d: round(last - d30, 2),
    pnl30dPct: round(last / d30 - 1, 4),
    winRate: 0.61,
    copiedTrades: filled.length + copies.reduce((a, c) => a + c.tradesCopied, 0),
    series,
    positions,
    exposure: Object.entries(exposure).map(([category, value]) => ({ category, value: round(value, 2) }))
      .sort((a, b) => b.value - a.value),
  });
});

app.get('/api/traders', (req, res) => {
  const { category, q, sort = 'roi', window = '90d' } = req.query;
  const roiKey = { '30d': 'roi30d', '90d': 'roi90d', all: 'roiAll' }[window] || 'roi90d';
  let list = traders.map(traderSummary);
  if (category && category !== 'All') list = list.filter((t) => t.specialty === category);
  if (q) list = list.filter((t) => t.handle.toLowerCase().includes(String(q).toLowerCase()));
  const sorters = {
    roi: (a, b) => b[roiKey] - a[roiKey],
    winRate: (a, b) => b.winRate - a.winRate,
    pnl: (a, b) => b.pnl - a.pnl,
    copiers: (a, b) => b.copiers - a.copiers,
    risk: (a, b) => a.risk - b.risk || b[roiKey] - a[roiKey],
  };
  list.sort(sorters[sort] || sorters.roi);
  res.json(list.map((t, i) => ({ ...t, rank: i + 1, roi: t[roiKey] })));
});

app.get('/api/traders/:id', (req, res) => {
  const t = traderById(req.params.id);
  if (!t) return res.status(404).json({ error: 'Trader not found' });
  res.json({
    ...traderSummary(t),
    equity: t.equity,
    positions: t.positions.map(positionView),
    recentTrades: t.recentTrades,
    copy: copies.find((c) => c.traderId === t.id) || null,
  });
});

app.get('/api/markets', (req, res) => {
  const { category, q, sort = 'volume' } = req.query;
  let list = markets.map(marketSummary);
  if (category && category !== 'All') list = list.filter((m) => m.category === category);
  if (q) list = list.filter((m) => m.question.toLowerCase().includes(String(q).toLowerCase()));
  const sorters = {
    volume: (a, b) => b.volume - a.volume,
    ending: (a, b) => a.endsAt - b.endsAt,
    movers: (a, b) => Math.abs(b.change24h) - Math.abs(a.change24h),
    newest: (a, b) => b.createdAt - a.createdAt,
  };
  list.sort(sorters[sort] || sorters.volume);
  res.json(list);
});

app.get('/api/markets/:id', (req, res) => {
  const m = marketById(req.params.id);
  if (!m) return res.status(404).json({ error: 'Market not found' });
  const topHolders = traders
    .flatMap((t) => t.positions.filter((p) => p.marketId === m.id).map((p) => ({
      traderId: t.id, handle: t.handle, side: p.side, shares: p.shares, avgPrice: p.avgPrice, roi90d: t.roi90d,
      copying: copies.some((c) => c.traderId === t.id),
    })))
    .sort((a, b) => b.shares - a.shares);
  res.json({ ...marketSummary(m), history: m.history, topHolders });
});

app.get('/api/copies', (_req, res) => res.json(copies.map(copyView)));

app.post('/api/copies', (req, res) => {
  const b = req.body || {};
  if (!traderById(b.traderId)) return res.status(400).json({ error: 'Unknown trader' });
  if (copies.some((c) => c.traderId === b.traderId)) return res.status(409).json({ error: 'Already copying this trader' });
  const copy = {
    id: `c${Date.now()}`,
    traderId: b.traderId,
    allocation: Number(b.allocation) || 500,
    used: 0,
    status: 'active',
    mode: b.mode || 'proportional',
    ratio: Number(b.ratio) || 0.1,
    fixedAmount: Number(b.fixedAmount) || 50,
    maxPerTrade: Number(b.maxPerTrade) || 100,
    slippage: Number(b.slippage) || settings.defaultSlippage,
    stopLoss: Number(b.stopLoss) || 25,
    copyExits: b.copyExits ?? true,
    categories: b.categories?.length ? b.categories : [...CATEGORIES],
    pnl: 0,
    tradesCopied: 0,
    startedAt: Date.now(),
  };
  copies.unshift(copy);
  res.status(201).json(copyView(copy));
});

app.patch('/api/copies/:id', (req, res) => {
  const c = copies.find((x) => x.id === req.params.id);
  if (!c) return res.status(404).json({ error: 'Copy not found' });
  const allowed = ['allocation', 'status', 'mode', 'ratio', 'fixedAmount', 'maxPerTrade', 'slippage', 'stopLoss', 'copyExits', 'categories'];
  allowed.forEach((k) => req.body[k] !== undefined && (c[k] = req.body[k]));
  res.json(copyView(c));
});

app.delete('/api/copies/:id', (req, res) => {
  const i = copies.findIndex((x) => x.id === req.params.id);
  if (i < 0) return res.status(404).json({ error: 'Copy not found' });
  copies.splice(i, 1);
  res.status(204).end();
});

app.get('/api/activity', (req, res) => {
  const { status, traderId, limit = 200 } = req.query;
  let list = activity;
  if (status && status !== 'all') list = list.filter((a) => a.status === status);
  if (traderId) list = list.filter((a) => a.traderId === traderId);
  res.json(list.slice(0, Number(limit)));
});

app.post('/api/orders', (req, res) => {
  const { marketId, side, amount } = req.body || {};
  const m = marketById(marketId);
  if (!m || !['YES', 'NO'].includes(side) || !(amount > 0)) return res.status(400).json({ error: 'Invalid order' });
  const price = side === 'YES' ? m.yes : round(1 - m.yes, 2);
  const shares = Math.floor(amount / price);
  const order = {
    id: `o${Date.now()}`, ts: Date.now(), copyId: null, traderId: null, handle: 'Manual',
    marketId, question: m.question, category: m.category, action: 'BUY', side, price,
    sourceShares: shares, shares, amount: round(shares * price, 2), status: 'filled', reason: null,
  };
  activity.unshift(order);
  portfolio.cash = round(portfolio.cash - order.amount, 2);
  res.status(201).json(order);
});

app.get('/api/settings', (_req, res) => res.json(settings));
app.put('/api/settings', (req, res) => {
  Object.assign(settings, req.body, { notifications: { ...settings.notifications, ...(req.body?.notifications || {}) } });
  res.json(settings);
});

app.get('/api/search', (req, res) => {
  const q = String(req.query.q || '').toLowerCase().trim();
  if (!q) return res.json({ traders: [], markets: [] });
  res.json({
    traders: traders.filter((t) => t.handle.toLowerCase().includes(q)).slice(0, 5).map(traderSummary),
    markets: markets.filter((m) => m.question.toLowerCase().includes(q)).slice(0, 5).map(marketSummary),
  });
});

// ---------- serve built frontend in production ----------
const dist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../frontend/dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.get(/^(?!\/api).*/, (_req, res) => res.sendFile(path.join(dist, 'index.html')));
}

app.listen(PORT, () => console.log(`API ready on http://localhost:${PORT}  (static mock data, no outbound calls)`));
