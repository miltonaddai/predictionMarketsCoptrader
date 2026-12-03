import { useEffect, useMemo, useState } from 'react';
import { Info, ShieldCheck } from 'lucide-react';
import { useApp } from '../lib/AppContext.jsx';
import { api } from '../lib/api.js';
import { fmtPct, fmtUsd } from '../lib/format.js';
import {
  Button, Chips, Delta, Drawer, Field, NumberInput, RiskMeter, Segmented, Slider, Toggle, TraderName,
} from './ui.jsx';

const CATEGORIES = ['Politics', 'Economics', 'Sports', 'Science', 'Culture', 'Climate', 'Tech'];
const QUICK = [250, 500, 1000, 2500];

const MODES = [
  { value: 'proportional', label: 'Proportional', desc: 'Size each trade as a % of the trader’s position size.' },
  { value: 'fixed', label: 'Fixed amount', desc: 'Spend the same dollar amount on every copied trade.' },
  { value: 'mirror', label: 'Mirror %', desc: 'Match the share of portfolio the trader commits.' },
];

const defaults = (copy) => ({
  allocation: copy?.allocation ?? 1000,
  mode: copy?.mode ?? 'proportional',
  ratio: Math.round((copy?.ratio ?? 0.1) * 100),
  fixedAmount: copy?.fixedAmount ?? 50,
  maxPerTrade: copy?.maxPerTrade ?? 150,
  slippage: copy?.slippage ?? 2,
  stopLoss: copy?.stopLoss ?? 25,
  copyExits: copy?.copyExits ?? true,
  categories: copy?.categories ?? CATEGORIES,
});

export default function CopyDrawer() {
  const { copyTarget, closeCopy, toast, refresh } = useApp();
  const trader = copyTarget?.trader;
  const copy = copyTarget?.copy;
  const [f, setF] = useState(defaults(copy));
  const [saving, setSaving] = useState(false);
  const set = (k) => (v) => setF((s) => ({ ...s, [k]: v }));

  useEffect(() => setF(defaults(copy)), [copyTarget]); // eslint-disable-line react-hooks/exhaustive-deps

  const estimate = useMemo(() => {
    if (!trader) return null;
    const tradesPerWeek = Math.max(1, Math.round((trader.trades / 180) * 7 * (f.categories.length / CATEGORIES.length)));
    const perTrade = f.mode === 'fixed' ? f.fixedAmount : Math.min(f.maxPerTrade, (f.allocation * f.ratio) / 100 / 2);
    const weekly = Math.min(f.allocation, perTrade * tradesPerWeek);
    return { tradesPerWeek, perTrade, weekly, maxLoss: (f.allocation * f.stopLoss) / 100 };
  }, [trader, f]);

  if (!trader) return null;

  const invalid = !(f.allocation >= 10) || !f.categories.length || (f.mode === 'fixed' && !(f.fixedAmount > 0));

  const submit = async () => {
    setSaving(true);
    const body = { ...f, ratio: f.ratio / 100, traderId: trader.id };
    try {
      if (copy) await api(`/copies/${copy.id}`, { method: 'PATCH', body });
      else await api('/copies', { method: 'POST', body });
      toast(copy ? 'Copy settings updated.' : `New trades from ${trader.handle} will be mirrored.`, {
        tone: 'success', title: copy ? 'Saved' : `Copying ${trader.handle}`,
      });
      refresh();
      closeCopy();
    } catch (e) {
      toast(e.message, { tone: 'error', title: 'Couldn’t save' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Drawer
      open
      onClose={closeCopy}
      width={480}
      title={copy ? 'Edit copy settings' : 'Copy trader'}
      footer={
        <>
          <Button variant="ghost" onClick={closeCopy}>Cancel</Button>
          <Button variant="primary" disabled={invalid || saving} onClick={submit}>
            {saving ? 'Saving…' : copy ? 'Save changes' : `Start copying · ${fmtUsd(f.allocation || 0, { whole: true })}`}
          </Button>
        </>
      }
    >
      <div className="copy-trader-card">
        <TraderName trader={trader} size={40} sub={`${trader.specialty} specialist`} />
        <div className="copy-trader-stats">
          <div><span className="muted small">90D ROI</span><Delta value={trader.roi90d} /></div>
          <div><span className="muted small">Win rate</span><strong>{fmtPct(trader.winRate, { sign: false, digits: 0 })}</strong></div>
          <div><span className="muted small">Risk</span><RiskMeter value={trader.risk} /></div>
        </div>
      </div>

      <div className="form-section">
        <Field label="Allocation" hint="Capital reserved for this trader. Copies stop when it’s fully used.">
          <NumberInput value={f.allocation} onChange={set('allocation')} prefix="$" step={50} />
          <div className="quick-row">
            {QUICK.map((q) => (
              <button key={q} className={`chip ${f.allocation === q ? 'active' : ''}`} onClick={() => set('allocation')(q)}>
                {fmtUsd(q, { whole: true })}
              </button>
            ))}
          </div>
        </Field>
      </div>

      <div className="form-section">
        <Field label="Sizing mode">
          <Segmented options={MODES} value={f.mode} onChange={set('mode')} />
          <p className="field-hint">{MODES.find((m) => m.value === f.mode).desc}</p>
        </Field>
        {f.mode === 'fixed' ? (
          <Field label="Amount per trade">
            <NumberInput value={f.fixedAmount} onChange={set('fixedAmount')} prefix="$" step={5} />
          </Field>
        ) : (
          <Field label={f.mode === 'mirror' ? 'Portfolio mirror ratio' : 'Copy ratio'} right={`${f.ratio}%`}>
            <Slider value={f.ratio} onChange={set('ratio')} min={1} max={100} />
          </Field>
        )}
        <Field label="Max per trade" hint="Hard cap on any single copied order.">
          <NumberInput value={f.maxPerTrade} onChange={set('maxPerTrade')} prefix="$" step={10} />
        </Field>
      </div>

      <div className="form-section">
        <h4 className="form-section-title"><ShieldCheck size={16} /> Risk controls</h4>
        <Field label="Slippage tolerance" right={`${f.slippage}%`} hint="Skip a copy if the price moved more than this since the trader filled.">
          <Slider value={f.slippage} onChange={set('slippage')} min={0.5} max={10} step={0.5} />
        </Field>
        <Field label="Stop copying after drawdown of" right={`${f.stopLoss}%`}>
          <Slider value={f.stopLoss} onChange={set('stopLoss')} min={5} max={100} step={5} />
        </Field>
        <Toggle
          checked={f.copyExits}
          onChange={set('copyExits')}
          label="Copy exits"
          description="Sell when the trader sells, instead of holding to resolution."
        />
      </div>

      <div className="form-section">
        <Field label="Categories to copy" right={`${f.categories.length}/${CATEGORIES.length}`}>
          <Chips multi options={CATEGORIES} value={f.categories} onChange={set('categories')} />
        </Field>
      </div>

      {estimate && (
        <div className="estimate">
          <div className="estimate-head"><Info size={14} /> Estimate based on the last 180 days</div>
          <div className="estimate-grid">
            <div><span>Trades / week</span><strong>~{estimate.tradesPerWeek}</strong></div>
            <div><span>Typical order</span><strong>{fmtUsd(estimate.perTrade, { whole: true })}</strong></div>
            <div><span>Weekly deployment</span><strong>{fmtUsd(estimate.weekly, { whole: true })}</strong></div>
            <div><span>Max loss before stop</span><strong className="down">{fmtUsd(estimate.maxLoss, { whole: true })}</strong></div>
          </div>
        </div>
      )}
    </Drawer>
  );
}
