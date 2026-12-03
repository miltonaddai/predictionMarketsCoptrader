# Prediction Market Copytrader

A copytrading dashboard for prediction markets: discover top forecasters, mirror their trades with
risk controls, and review copied trades.

**Everything is static and local.** The backend serves seeded mock markets, traders and activity.
There is no streaming or simulated live feed. Data only changes when you act (start, edit or stop
a copy, place a paper order, save settings). Nothing calls an external service, so it works in an
offline sandbox (after installing). All names are generated pseudonyms; no real people,
organizations or brands.

## Structure

```
.
├── backend/            Express API over static mock data
│   └── src/
│       ├── data.js     Seeded mock data: markets, traders, copies, activity, portfolio
│       └── server.js   REST routes; serves frontend/dist in production
├── frontend/           React 18 + Vite
│   └── src/
│       ├── components/ Layout (sidebar/topbar/mobile nav), UI primitives, charts, CopyDrawer
│       ├── pages/      Dashboard, Discover, TraderProfile, Markets, Copies, Activity, Settings
│       ├── lib/        API client, hooks, formatters, app context (toasts, copy drawer)
│       └── styles.css  Design tokens (dark + light) and all layout styles
└── package.json        npm workspaces root
```

## Run

```bash
yarn install         # once, while online (npm install works too)
yarn dev             # API on :4000, web on :5173 (proxies /api to the API)
```

Production-style single server:

```bash
yarn build           # builds frontend/dist
yarn start           # API + built frontend on http://localhost:4000
```

## Screens

| Route | What it shows |
| --- | --- |
| `#/` Overview | KPIs, equity chart, allocation per copied trader, open positions, recent copy activity, suggestions, category exposure |
| `#/discover` | Leaderboard with category / window / sort filters, table or card view, one-click Copy |
| `#/traders/:id` | Profile, equity curve, risk and style stats, category mix, positions, recent trades |
| `#/markets` | Market cards with prices and trends; `#/markets/:id` opens a detail drawer with chart, paper trade ticket and top holders |
| `#/copies` | Manage copies: pause, resume, edit, stop |
| `#/activity` | Day-grouped log of every mirrored trade with fill status and skip reasons, CSV export |
| `#/settings` | Global risk limits, execution defaults, notifications, theme |

The **Copy drawer** handles allocation, sizing mode (proportional, fixed, mirror), max per trade,
slippage, drawdown stop, copy exits, category filter, and a live estimate.

## API

`GET /api/portfolio` · `GET /api/traders?category&sort&window&q` · `GET /api/traders/:id` ·
`GET /api/markets?category&sort&q` · `GET /api/markets/:id` · `GET|POST /api/copies` ·
`PATCH|DELETE /api/copies/:id` · `GET /api/activity?status&traderId` · `POST /api/orders` ·
`GET|PUT /api/settings` · `GET /api/search?q` · `GET /api/health`

State is in memory and resets when the API restarts. To plug in real data later, replace
`backend/src/data.js` with a provider module that keeps the same shapes.
