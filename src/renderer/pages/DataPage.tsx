import { useState } from 'react';
import type { StateResetSection } from '../../shared/contract';
import { Icon } from '../icons';
import { useRift } from '../riftContext';
import { SettingsLayout } from '../components/SettingsLayout';
import { Badge, Button, Card, PageHeader } from '../components/ui';

const RESET_SECTIONS: Array<{ section: StateResetSection; label: string; desc: string }> = [
  { section: 'theme', label: 'Appearance', desc: 'Theme, colors, and layout density.' },
  { section: 'audio', label: 'Ambient audio', desc: 'Soundscape levels and switches.' },
  { section: 'ai', label: 'Local AI', desc: 'Model, prompts, and AI sliders.' },
  { section: 'privacy', label: 'Privacy', desc: 'Blocking and protection switches.' },
  { section: 'techy', label: 'Techy and performance', desc: 'Techy Mode, Game Mode, HUD, engine options.' },
  { section: 'flags', label: 'Experiments', desc: 'Chromium feature switches.' },
  { section: 'network', label: 'Network and DNS', desc: 'DoH, proxy, and custom headers.' },
  { section: 'identity', label: 'Identity', desc: 'User-Agent, platform, locale, timezone.' },
  { section: 'injections', label: 'User styles and scripts', desc: 'All per-site CSS and JavaScript rules.' },
  { section: 'ui', label: 'Interface', desc: 'Search engine, sidebar, bookmarks bar, onboarding.' },
  { section: 'shortcuts', label: 'Shortcuts', desc: 'Keyboard bindings.' },
  { section: 'all', label: 'Everything', desc: 'All settings above, back to factory defaults.' }
];

export function DataPage() {
  const { state, toast } = useRift();
  const [exported, setExported] = useState('');
  const [importText, setImportText] = useState('');
  const [pendingReset, setPendingReset] = useState<StateResetSection | null>(null);

  const exportConfig = () => {
    void window.rift.state
      .exportConfig()
      .then((text) => {
        setExported(text);
        toast('Settings exported below. Copy them to keep a backup.');
      })
      .catch(() => toast('Could not export settings.'));
  };

  const copyExported = () => {
    if (!exported) return;
    void navigator.clipboard
      .writeText(exported)
      .then(() => toast('Copied to your clipboard.'))
      .catch(() => toast('Could not copy. Select the text and copy it manually.'));
  };

  const importConfig = () => {
    const text = importText.trim();
    if (!text) {
      toast('Paste an exported settings backup first.');
      return;
    }
    void window.rift.state
      .importConfig(text)
      .then(() => {
        setImportText('');
        toast('Settings imported.');
      })
      .catch(() => toast('That backup is not valid JSON. Check the text and try again.'));
  };

  const resetSection = (section: StateResetSection, label: string) => {
    if (pendingReset !== section) {
      setPendingReset(section);
      return;
    }
    setPendingReset(null);
    void window.rift.state
      .reset(section)
      .then(() => toast(`${label} reset to defaults.`))
      .catch(() => toast('Could not reset that section.'));
  };

  return (
    <SettingsLayout route="rift://settings/data">
      <PageHeader
        icon="database"
        title="Data & backup"
        subtitle="Everything Rift remembers lives in one local config file on this PC. Export it, move it, or start fresh."
      />

      <Card title="Export settings" icon="copy" desc="Creates a JSON backup of every Rift setting. It never includes your tabs or history.">
        <div className="row-actions">
          <Button variant="primary" icon="download" onClick={exportConfig}>
            Create backup
          </Button>
          <Button icon="copy" onClick={copyExported} disabled={!exported}>
            Copy backup
          </Button>
        </div>
        {exported ? (
          <textarea className="code-area" readOnly rows={10} value={exported} aria-label="Exported settings JSON" />
        ) : (
          <p className="switch-hint">Click Create backup to see your settings as JSON here.</p>
        )}
      </Card>

      <Card title="Import settings" icon="refresh" desc="Paste a backup you exported earlier, then click Import.">
        <textarea
          className="code-area"
          rows={6}
          placeholder="Paste your Rift backup JSON here"
          value={importText}
          onChange={(event) => setImportText(event.target.value)}
          aria-label="Settings backup to import"
        />
        <div className="row-actions">
          <Button variant="primary" icon="check" onClick={importConfig} disabled={!importText.trim()}>
            Import settings
          </Button>
        </div>
      </Card>

      <Card title="Reset sections" icon="warning" desc="Each reset asks you to click twice, so nothing changes by accident.">
        <div className="reset-grid">
          {RESET_SECTIONS.map((item) => {
            const armed = pendingReset === item.section;
            return (
              <div key={item.section} className="reset-row">
                <div className="reset-text">
                  <div className="reset-label">
                    {item.label}
                    {item.section === 'all' ? <Badge tone="danger">careful</Badge> : null}
                  </div>
                  <div className="reset-desc">{item.desc}</div>
                </div>
                <Button
                  variant={armed ? 'danger' : 'default'}
                  icon={armed ? 'warning' : 'refresh'}
                  onClick={() => resetSection(item.section, item.label)}
                >
                  {armed ? 'Click again to confirm' : `Reset ${item.label.toLowerCase()}`}
                </Button>
              </div>
            );
          })}
        </div>
        {pendingReset ? (
          <p className="switch-hint">
            <Icon name="warning" size={13} /> Waiting for your second click on the highlighted reset button.
          </p>
        ) : null}
      </Card>

      <Card title="Current profile" icon="info" desc="A quick look at what Rift knows about you right now.">
        <div className="kv-row">
          <span className="kv-label">Theme</span>
          <code className="kv-value">{state.theme.preset} · {state.theme.mode}</code>
        </div>
        <div className="kv-row">
          <span className="kv-label">Search engine</span>
          <code className="kv-value">{state.ui.searchEngine}</code>
        </div>
        <div className="kv-row">
          <span className="kv-label">Custom header rules</span>
          <code className="kv-value">{state.network.customHeaders.length}</code>
        </div>
        <div className="kv-row">
          <span className="kv-label">User scripts and styles</span>
          <code className="kv-value">{state.injections.length}</code>
        </div>
      </Card>
    </SettingsLayout>
  );
}
