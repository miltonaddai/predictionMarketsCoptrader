import { useEffect, useState } from 'react';
import { Bell, Gauge, Monitor, Moon, ShieldCheck, Sun, Wallet } from 'lucide-react';
import { useApp } from '../lib/AppContext.jsx';
import { api } from '../lib/api.js';
import { useApi } from '../lib/hooks.js';
import {
  Button, Card, ErrorState, Field, NumberInput, PageHeader, Pill, Segmented, Skeleton, Slider, Toggle,
} from '../components/ui.jsx';

export default function SettingsPage({ theme, onTheme }) {
  const { toast } = useApp();
  const { data, error, reload, setData } = useApi('/settings');
  const [draft, setDraft] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => { if (data) setDraft(data); }, [data]);

  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (!draft) return <div className="page"><Skeleton h={40} w={240} /><Skeleton h={300} r={14} /><Skeleton h={300} r={14} /></div>;

  const dirty = JSON.stringify(draft) !== JSON.stringify(data);
  const set = (k) => (v) => setDraft((d) => ({ ...d, [k]: v }));
  const setN = (k) => (v) => setDraft((d) => ({ ...d, notifications: { ...d.notifications, [k]: v } }));

  const save = async () => {
    setSaving(true);
    try {
      const saved = await api('/settings', { method: 'PUT', body: draft });
      setData(saved);
      toast('Your risk limits and preferences are saved.', { tone: 'success', title: 'Settings saved' });
    } catch (e) {
      toast(e.message, { tone: 'error' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="page settings-page">
      <PageHeader title="Settings" subtitle="Global guardrails that apply to every trader you copy." />

      <div className="settings-grid">
        <Card title={<span className="title-icon"><Wallet size={16} /> Account mode</span>}>
          <div className="mode-row">
            <div>
              <strong>Paper trading</strong> <Pill tone="up" dot>Active</Pill>
              <p className="muted small">Orders are simulated against local mock markets. Nothing leaves this machine.</p>
            </div>
          </div>
          <Toggle checked={false} disabled onChange={() => {}} label="Live trading" description="Unavailable until a market data provider is connected." />
        </Card>

        <Card title={<span className="title-icon"><Monitor size={16} /> Appearance</span>}>
          <Field label="Theme">
            <Segmented value={theme} onChange={onTheme}
              options={[{ value: 'dark', label: 'Dark', icon: Moon }, { value: 'light', label: 'Light', icon: Sun }]} />
          </Field>
        </Card>

        <Card title={<span className="title-icon"><ShieldCheck size={16} /> Portfolio risk limits</span>} className="span-2">
          <div className="form-2col">
            <Field label="Max total exposure" hint="Copying pauses once open positions reach this value.">
              <NumberInput value={draft.globalMaxExposure} onChange={set('globalMaxExposure')} prefix="$" step={100} />
            </Field>
            <Field label="Daily loss limit" hint="All copies pause for the day after this realized loss.">
              <NumberInput value={draft.dailyLossLimit} onChange={set('dailyLossLimit')} prefix="$" step={25} />
            </Field>
            <Field label="Auto-pause a trader at drawdown" right={`${draft.autoPauseDrawdown}%`}>
              <Slider value={draft.autoPauseDrawdown} onChange={set('autoPauseDrawdown')} min={5} max={50} />
            </Field>
            <Field label="Default slippage tolerance" right={`${draft.defaultSlippage}%`}>
              <Slider value={draft.defaultSlippage} onChange={set('defaultSlippage')} min={0.5} max={10} step={0.5} />
            </Field>
          </div>
        </Card>

        <Card title={<span className="title-icon"><Gauge size={16} /> Execution</span>}>
          <Toggle checked={draft.copyExitsByDefault} onChange={set('copyExitsByDefault')} label="Copy exits by default"
            description="New copies sell when the trader sells." />
          <Toggle checked={draft.confirmLargeTrades} onChange={set('confirmLargeTrades')} label="Hold large trades for review"
            description="Ask before copying orders above the threshold." />
          {draft.confirmLargeTrades && (
            <Field label="Large trade threshold">
              <NumberInput value={draft.largeTradeThreshold} onChange={set('largeTradeThreshold')} prefix="$" step={50} />
            </Field>
          )}
        </Card>

        <Card title={<span className="title-icon"><Bell size={16} /> Notifications</span>}>
          <Toggle checked={draft.notifications.fills} onChange={setN('fills')} label="Copied fills" description="Every time a trade is mirrored." />
          <Toggle checked={draft.notifications.skipped} onChange={setN('skipped')} label="Skipped trades" description="When a risk rule blocks a copy." />
          <Toggle checked={draft.notifications.traderAlerts} onChange={setN('traderAlerts')} label="Trader alerts" description="Drawdowns and unusual activity." />
          <Toggle checked={draft.notifications.dailyDigest} onChange={setN('dailyDigest')} label="Daily digest" description="One summary each evening." />
        </Card>
      </div>

      <div className={`save-bar ${dirty ? 'show' : ''}`}>
        <span>You have unsaved changes</span>
        <div className="save-bar-actions">
          <Button variant="ghost" onClick={() => setDraft(data)}>Discard</Button>
          <Button variant="primary" onClick={save} disabled={saving}>{saving ? 'Saving…' : 'Save changes'}</Button>
        </div>
      </div>
    </div>
  );
}
