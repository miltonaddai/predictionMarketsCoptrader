import { useId } from 'react';
import {
  Area, AreaChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { fmtCents, fmtShortDate, fmtUsd } from '../lib/format.js';

export function Sparkline({ data, width = 96, height = 32, tone }) {
  if (!data?.length) return null;
  const t = tone || (data.at(-1) >= data[0] ? 'up' : 'down');
  const points = data.map((v, i) => ({ i, v }));
  return (
    <div style={{ width, height }} className="sparkline">
      <ResponsiveContainer>
        <LineChart data={points} margin={{ top: 2, bottom: 2, left: 0, right: 0 }}>
          <YAxis hide domain={['dataMin', 'dataMax']} />
          <Line type="monotone" dataKey="v" stroke={`var(--${t})`} strokeWidth={1.6} dot={false} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

function ChartTooltip({ active, payload, valueFormat }) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload;
  return (
    <div className="chart-tip">
      <span className="chart-tip-date">{fmtShortDate(p.t)}</span>
      <span className="chart-tip-value">{valueFormat(p.v)}</span>
    </div>
  );
}

/** Area chart for equity / price series: data = [{ t, v }] */
export function SeriesChart({ data, height = 260, valueFormat = (v) => fmtUsd(v), kind = 'usd', tone }) {
  const gid = useId().replace(/:/g, '');
  if (!data?.length) return null;
  const t = tone || (data.at(-1).v >= data[0].v ? 'up' : 'down');
  const color = `var(--${t})`;
  const isProb = kind === 'prob';
  return (
    <div style={{ height }} className="series-chart">
      <ResponsiveContainer>
        <AreaChart data={data} margin={{ top: 8, right: 4, left: 4, bottom: 0 }}>
          <defs>
            <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.28} />
              <stop offset="100%" stopColor={color} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke="var(--grid)" strokeDasharray="3 4" />
          <XAxis
            dataKey="t"
            tickFormatter={fmtShortDate}
            tick={{ fill: 'var(--muted)', fontSize: 11 }}
            axisLine={false}
            tickLine={false}
            minTickGap={48}
          />
          <YAxis
            orientation="right"
            width={isProb ? 40 : 56}
            domain={isProb ? [0, 1] : ['auto', 'auto']}
            tickFormatter={isProb ? fmtCents : (v) => `$${(v / 1000).toFixed(1)}k`}
            tick={{ fill: 'var(--muted)', fontSize: 11 }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            content={<ChartTooltip valueFormat={valueFormat} />}
            cursor={{ stroke: 'var(--border-strong)', strokeDasharray: '3 3' }}
          />
          <Area
            type="monotone"
            dataKey="v"
            stroke={color}
            strokeWidth={2}
            fill={`url(#${gid})`}
            isAnimationActive={false}
            activeDot={{ r: 4, strokeWidth: 2, stroke: 'var(--surface)', fill: color }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Horizontal stacked bar with legend: items = [{ label, value, color }] */
export function StackBar({ items, format = (v) => `${Math.round(v * 100)}%` }) {
  const total = items.reduce((a, b) => a + b.value, 0) || 1;
  return (
    <div className="stackbar">
      <div className="stackbar-track">
        {items.map((it) => (
          <span key={it.label} style={{ width: `${(it.value / total) * 100}%`, background: it.color }} title={it.label} />
        ))}
      </div>
      <ul className="stackbar-legend">
        {items.map((it) => (
          <li key={it.label}>
            <span className="swatch" style={{ background: it.color }} />
            <span className="legend-label">{it.label}</span>
            <span className="legend-value">{format(it.value, total)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
