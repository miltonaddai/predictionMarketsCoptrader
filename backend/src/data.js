// Deterministic mock data for the copytrader. Everything is generated from a
// seeded PRNG so the UI looks the same on every restart. No real people,
// organisations or brands are referenced.

export const CATEGORIES = ['Politics', 'Economics', 'Sports', 'Science', 'Culture', 'Climate', 'Tech'];

const QUESTIONS = [
  ['Will the central bank cut rates at the March meeting?', 'Economics'],
  ['Will headline inflation print below 2.5% in Q1?', 'Economics'],
  ['Will the incumbent party win the northern governor race?', 'Politics'],
  ['Will the home side win the championship final?', 'Sports'],
  ['Will a crewed lunar mission launch before 2028?', 'Science'],
  ['Will this year set a new global average temperature record?', 'Climate'],
  ['Will the top film award go to a debut director?', 'Culture'],
  ['Will unemployment rise above 4.5% by June?', 'Economics'],
  ['Will the trade bill pass the upper chamber before recess?', 'Politics'],
  ['Will a fusion experiment report net energy gain again in 2027?', 'Science'],
  ['Will the hurricane season produce 20+ named storms?', 'Climate'],
  ['Will the top-seeded team reach the semifinals?', 'Sports'],
  ['Will an open-weights model top the reasoning benchmark this quarter?', 'Tech'],
  ['Will housing starts exceed 1.5M annualized in April?', 'Economics'],
  ['Will the electoral reform referendum pass?', 'Politics'],
  ['Will the marathon world record fall this season?', 'Sports'],
  ['Will a streaming series win the most awards this season?', 'Culture'],
  ['Will Arctic sea ice minimum fall below 4M km² this year?', 'Climate'],
  ['Will the Q4 GDP growth estimate exceed 2%?', 'Economics'],
  ['Will a quantum computer publicly factor a 50-digit number?', 'Tech'],
  ['Will voter turnout exceed 65% in the general election?', 'Politics'],
  ['Will the debut album of the year go triple platinum?', 'Culture'],
  ['Will a new exoplanet in the habitable zone be confirmed by July?', 'Science'],
  ['Will the national grid hit 50% renewable share in any month?', 'Climate'],
  ['Will consumer confidence index rise three months in a row?', 'Economics'],
  ['Will the underdog club avoid relegation?', 'Sports'],
  ['Will a major chip export rule be relaxed this year?', 'Tech'],
  ['Will the coalition government survive the confidence vote?', 'Politics'],
];

const ADJ = ['Quiet', 'North', 'Delta', 'Calm', 'Iron', 'Amber', 'Silent', 'Rapid', 'Lunar', 'Copper', 'Hollow', 'Bright',
  'Velvet', 'Signal', 'Cobalt', 'Stoic', 'Polar', 'Drift', 'Ember', 'Granite', 'Misty', 'Solar', 'Tidal', 'Vector'];
const NOUN = ['Owl', 'Harbor', 'Fox', 'Lattice', 'Heron', 'Ridge', 'Pine', 'Cipher', 'Atlas', 'Kite', 'Basin', 'Comet',
  'Lynx', 'Quarry', 'Wren', 'Mesa', 'Otter', 'Falcon', 'Grove', 'Pulse', 'Raven', 'Summit', 'Bay', 'Beacon'];

// ---------- helpers ----------
function makeRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const r = makeRng(1337);
export const rand = (a, b) => a + r() * (b - a);
export const randInt = (a, b) => Math.floor(rand(a, b + 1));
export const pick = (arr) => arr[Math.floor(r() * arr.length)];
export const round = (n, d = 2) => Math.round(n * 10 ** d) / 10 ** d;
export const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

export const MIN = 60_000;
export const DAY = 86_400_000;
const NOW = Date.now();

function equitySeries(days, drift, vol, start) {
  const out = [];
  let v = start;
  for (let i = 0; i < days; i++) {
    v *= 1 + drift + (r() - 0.5) * vol * 2;
    out.push({ t: NOW - (days - 1 - i) * DAY, v: round(v, 2) });
  }
  return out;
}

function windowReturn(series, days) {
  const end = series[series.length - 1].v;
  const start = series[Math.max(0, series.length - 1 - days)].v;
  return round(end / start - 1, 4);
}

function maxDrawdown(series) {
  let peak = -Infinity;
  let dd = 0;
  for (const { v } of series) {
    peak = Math.max(peak, v);
    dd = Math.min(dd, v / peak - 1);
  }
  return round(dd, 4);
}

function sharpe(series) {
  const rets = series.slice(1).map((p, i) => p.v / series[i].v - 1);
  const mean = rets.reduce((a, b) => a + b, 0) / rets.length;
  const sd = Math.sqrt(rets.reduce((a, b) => a + (b - mean) ** 2, 0) / rets.length) || 1;
  // Scaled down so mock values land in a believable 0–3.5 range.
  return round(clamp((mean / sd) * Math.sqrt(52) * 0.6, -1.5, 3.6), 2);
}

// ---------- markets ----------
export const markets = QUESTIONS.map(([question, category], i) => {
  const yes = round(rand(0.06, 0.94), 2);
  const history = [];
  let p = yes;
  for (let k = 0; k < 90; k++) {
    history.unshift({ t: NOW - k * DAY, v: round(p, 3) });
    p = clamp(p + (r() - 0.5) * 0.06, 0.02, 0.98);
  }
  return {
    id: `m${i + 1}`,
    question,
    category,
    yes,
    change24h: round(yes - history[history.length - 2].v, 3),
    volume: randInt(40_000, 4_200_000),
    liquidity: randInt(10_000, 600_000),
    holders: randInt(80, 5200),
    endsAt: NOW + randInt(3, 240) * DAY,
    createdAt: NOW - randInt(20, 200) * DAY,
    history,
  };
});
export const marketById = (id) => markets.find((m) => m.id === id);

// ---------- traders ----------
function tagsFor(t) {
  const tags = [];
  if (t.roi30d > 0.12) tags.push('Hot streak');
  if (t.risk <= 2) tags.push('Low volatility');
  if (t.winRate > 0.62) tags.push('Consistent');
  if (t.trades > 1000) tags.push('High frequency');
  if (t.avgHoldDays > 18) tags.push('Long horizon');
  if (t.sharpe > 2) tags.push('Risk-adjusted');
  return tags.slice(0, 3);
}

export const traders = ADJ.map((adj, i) => {
  const specialty = CATEGORIES[i % CATEGORIES.length];
  const skill = rand(-0.0006, 0.0042);
  const vol = rand(0.007, 0.034);
  const equity = equitySeries(180, skill, vol, round(rand(4000, 60000), 0));
  const trades = randInt(60, 1800);

  // Category mix weighted to specialty
  const weights = CATEGORIES.map((c) => (c === specialty ? rand(3, 6) : rand(0, 1.4)));
  const total = weights.reduce((a, b) => a + b, 0);
  const categoryMix = CATEGORIES.map((c, k) => ({ category: c, share: round(weights[k] / total, 3) }))
    .sort((a, b) => b.share - a.share)
    .slice(0, 5);

  const positions = [];
  const used = new Set();
  const nPos = randInt(3, 7);
  while (positions.length < nPos) {
    const m = pick(markets);
    if (used.has(m.id)) continue;
    used.add(m.id);
    const side = r() > 0.4 ? 'YES' : 'NO';
    const cur = side === 'YES' ? m.yes : 1 - m.yes;
    positions.push({
      marketId: m.id,
      side,
      shares: randInt(200, 9000),
      avgPrice: round(clamp(cur + (r() - 0.55) * 0.18, 0.02, 0.98), 2),
      openedAt: NOW - randInt(1, 40) * DAY,
    });
  }

  const recentTrades = Array.from({ length: 18 }, (_, k) => {
    const m = pick(markets);
    const action = r() > 0.35 ? 'BUY' : 'SELL';
    const price = round(rand(0.08, 0.92), 2);
    const shares = randInt(100, 5000);
    return {
      id: `t${i + 1}-tr${k}`,
      marketId: m.id,
      question: m.question,
      category: m.category,
      action,
      side: r() > 0.45 ? 'YES' : 'NO',
      price,
      shares,
      amount: round(price * shares, 2),
      realizedPnl: action === 'SELL' ? round((r() - 0.38) * price * shares * 0.6, 2) : null,
      ts: NOW - (k * rand(2, 14) + rand(0, 3)) * 3600_000,
    };
  });

  const t = {
    id: `t${i + 1}`,
    handle: adj + NOUN[(i * 7) % NOUN.length],
    specialty,
    joinedAt: NOW - randInt(60, 900) * DAY,
    lastActiveAt: NOW - randInt(1, 900) * MIN,
    verified: r() > 0.55,
    roi30d: windowReturn(equity, 30),
    roi90d: windowReturn(equity, 90),
    roiAll: windowReturn(equity, 179),
    pnl: round(equity[equity.length - 1].v - equity[0].v, 2),
    aum: equity[equity.length - 1].v,
    winRate: round(clamp(0.5 + skill * 45 + (r() - 0.5) * 0.12, 0.36, 0.84), 3),
    trades,
    avgHoldDays: round(rand(0.5, 34), 1),
    followers: randInt(40, 14000),
    copiers: randInt(3, 900),
    risk: clamp(Math.ceil((vol - 0.007) / 0.0054), 1, 5),
    maxDrawdown: maxDrawdown(equity),
    sharpe: sharpe(equity),
    equity,
    categoryMix,
    positions,
    recentTrades,
  };
  t.tags = tagsFor(t);
  return t;
});
export const traderById = (id) => traders.find((t) => t.id === id);

// ---------- copies (the user's copy relationships) ----------
const byRoi = [...traders].sort((a, b) => b.roi90d - a.roi90d);
export const copies = [
  { trader: byRoi[0], allocation: 2500, status: 'active', mode: 'proportional', ratio: 0.1 },
  { trader: byRoi[2], allocation: 1500, status: 'active', mode: 'fixed', fixedAmount: 75 },
  { trader: byRoi[5], allocation: 1000, status: 'active', mode: 'proportional', ratio: 0.05 },
  { trader: byRoi[9], allocation: 800, status: 'paused', mode: 'mirror', ratio: 0.02 },
].map((c, i) => ({
  id: `c${i + 1}`,
  traderId: c.trader.id,
  allocation: c.allocation,
  used: round(c.allocation * rand(0.25, 0.85), 2),
  status: c.status,
  mode: c.mode,
  ratio: c.ratio ?? 0.1,
  fixedAmount: c.fixedAmount ?? 50,
  maxPerTrade: round(c.allocation * 0.12, 0),
  slippage: 2,
  stopLoss: 25,
  copyExits: true,
  categories: [...CATEGORIES],
  pnl: round(c.allocation * rand(-0.06, 0.22), 2),
  tradesCopied: randInt(12, 140),
  startedAt: NOW - randInt(8, 120) * DAY,
}));

// ---------- activity feed ----------
const SKIP_REASONS = ['Slippage above tolerance', 'Max per-trade limit reached', 'Category filtered out', 'Insufficient allocation'];

// Used only to seed a fixed activity history at startup.
function makeFill(ts) {
  const active = copies.filter((c) => c.status === 'active');
  const copy = active.length ? pick(active) : pick(copies);
  const trader = traderById(copy.traderId);
  const m = pick(markets);
  const side = r() > 0.42 ? 'YES' : 'NO';
  const action = r() > 0.3 ? 'BUY' : 'SELL';
  const price = round(clamp((side === 'YES' ? m.yes : 1 - m.yes) + (r() - 0.5) * 0.02, 0.01, 0.99), 2);
  const roll = r();
  const status = roll > 0.86 ? 'skipped' : roll > 0.76 ? 'partial' : 'filled';
  const sourceShares = randInt(300, 8000);
  const shares = status === 'skipped' ? 0 : Math.max(5, Math.round(sourceShares * copy.ratio * (status === 'partial' ? 0.5 : 1)));
  return {
    id: `a${ts}${Math.floor(r() * 1e4)}`,
    ts,
    copyId: copy.id,
    traderId: trader.id,
    handle: trader.handle,
    marketId: m.id,
    question: m.question,
    category: m.category,
    action,
    side,
    price,
    sourceShares,
    shares,
    amount: round(shares * price, 2),
    status,
    reason: status === 'skipped' ? pick(SKIP_REASONS) : status === 'partial' ? 'Thin order book' : null,
  };
}

export const activity = Array.from({ length: 60 }, (_, k) => makeFill(NOW - k * rand(25, 95) * MIN));

// ---------- portfolio ----------
const portfolioEquity = equitySeries(180, 0.0017, 0.011, 4200);

export const portfolioPositions = Array.from({ length: 7 }, (_, k) => {
  const m = markets[(k * 5 + 2) % markets.length];
  const copy = copies[k % copies.length];
  const side = k % 3 === 0 ? 'NO' : 'YES';
  const cur = side === 'YES' ? m.yes : 1 - m.yes;
  return {
    id: `p${k + 1}`,
    marketId: m.id,
    side,
    shares: randInt(40, 900),
    avgPrice: round(clamp(cur + (r() - 0.6) * 0.16, 0.02, 0.98), 2),
    copyId: copy.id,
    traderId: copy.traderId,
    openedAt: NOW - randInt(1, 30) * DAY,
  };
});

export const portfolio = {
  cash: 3120.55,
  equity: portfolioEquity,
};

export const settings = {
  paperMode: true,
  globalMaxExposure: 6000,
  dailyLossLimit: 400,
  defaultSlippage: 2,
  autoPauseDrawdown: 15,
  confirmLargeTrades: true,
  largeTradeThreshold: 500,
  copyExitsByDefault: true,
  notifications: { fills: true, skipped: true, traderAlerts: true, dailyDigest: false },
};
