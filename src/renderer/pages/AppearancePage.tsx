import { useEffect, useState } from 'react';
import type { ThemeConfig, ThemePresetId } from '../../shared/themes';
import { THEME_PRESET_LIST } from '../../shared/themes';
import { Icon } from '../icons';
import { useRift } from '../riftContext';
import { SettingsLayout } from '../components/SettingsLayout';
import { Badge, Button, Card, PageHeader, Segmented, Slider } from '../components/ui';
import { cx } from '../util';

export function AppearancePage() {
  const { state, toast } = useRift();
  const theme = state.theme;
  const [importText, setImportText] = useState('');
  const [cssText, setCssText] = useState(theme.rawCss);

  useEffect(() => {
    setCssText(theme.rawCss);
  }, [theme.rawCss]);

  const update = (patch: Partial<ThemeConfig>) => {
    void window.rift.state.updateTheme(patch);
  };

  const updateCustom = (patch: Partial<ThemeConfig['custom']>) => {
    update({ preset: 'custom', custom: { ...theme.custom, ...patch } });
  };

  const exportTheme = () => {
    const json = JSON.stringify(theme, null, 2);
    void navigator.clipboard
      .writeText(json)
      .then(() => toast('Theme JSON copied to your clipboard.'))
      .catch(() => toast('Could not copy. Select the JSON in the import box instead.'));
    setImportText(json);
  };

  const importTheme = () => {
    try {
      const parsed = JSON.parse(importText) as Partial<ThemeConfig>;
      if (!parsed || typeof parsed !== 'object') throw new Error('bad shape');
      update(parsed);
      toast('Theme imported.');
    } catch {
      toast('That is not valid theme JSON. Check the text and try again.');
    }
  };

  const darkPresets = THEME_PRESET_LIST.filter((preset) => preset.mode === 'dark');
  const lightPresets = THEME_PRESET_LIST.filter((preset) => preset.mode === 'light');

  const renderPreset = (id: ThemePresetId, name: string, description: string, mode: 'dark' | 'light', colors: [string, string, string, string]) => {
    const active = theme.preset === id;
    return (
      <button
        key={id}
        type="button"
        className={cx('preset-card', active && 'is-active', mode === 'dark' ? 'is-dark' : 'is-light')}
        onClick={() => update({ preset: id, mode })}
        style={{
          background: `linear-gradient(140deg, ${colors[0]} 0%, ${colors[1]} 55%, ${colors[2]} 100%)`
        }}
      >
        <span className="preset-swatches">
          <span style={{ background: colors[2] }} />
          <span style={{ background: colors[3] }} />
          <span style={{ background: colors[1] }} />
        </span>
        <span className="preset-meta">
          <span className="preset-name">{name}</span>
          <span className="preset-desc">{description}</span>
        </span>
        <span className="preset-check">
          {active ? <Icon name="check" size={14} /> : mode === 'dark' ? 'Dark' : 'Light'}
        </span>
      </button>
    );
  };

  return (
    <SettingsLayout route="rift://settings/appearance">
      <PageHeader icon="palette" title="Appearance" subtitle="Pick a look that fits your mood. Changes apply the moment you click." />

      <Card title="Light or dark" icon="sun" desc="Switch the whole browser in one click. System follows your Windows setting.">
        <Segmented
          value={theme.mode}
          options={[
            { value: 'dark', label: 'Dark', icon: 'moon' },
            { value: 'light', label: 'Light', icon: 'sun' },
            { value: 'system', label: 'Follow Windows', icon: 'monitor' }
          ]}
          onChange={(mode) => update({ mode })}
        />
        <p className="card-note">Shortcut: Ctrl+Shift+L flips between light and dark at any time.</p>
      </Card>

      <Card title="Dark themes" icon="moon" desc="Four vibrant dark palettes for night sessions.">
        <div className="preset-grid">
          {darkPresets.map((preset) =>
            renderPreset(preset.id, preset.name, preset.description, 'dark', [preset.bg, preset.surface, preset.accent, preset.accent2])
          )}
        </div>
      </Card>

      <Card title="Light themes" icon="sun" desc="Four bright, airy palettes with high-contrast text.">
        <div className="preset-grid">
          {lightPresets.map((preset) =>
            renderPreset(preset.id, preset.name, preset.description, 'light', [preset.bg, preset.surface, preset.accent, preset.accent2])
          )}
        </div>
      </Card>

      <Card
        title="Custom Theme Studio"
        icon="palette"
        desc="Make Rift truly yours. Any change here switches you to your custom theme."
        actions={theme.preset === 'custom' ? <Badge tone="accent">Active</Badge> : <Button onClick={() => update({ preset: 'custom' })}>Use custom theme</Button>}
      >
        <div className="studio-grid">
          <label className="color-field">
            <span>Primary accent</span>
            <span className="color-input-wrap">
              <input type="color" value={theme.custom.accent} onChange={(event) => updateCustom({ accent: event.target.value })} />
              <code>{theme.custom.accent}</code>
            </span>
          </label>
          <label className="color-field">
            <span>Secondary gradient</span>
            <span className="color-input-wrap">
              <input type="color" value={theme.custom.accent2} onChange={(event) => updateCustom({ accent2: event.target.value })} />
              <code>{theme.custom.accent2}</code>
            </span>
          </label>
          <label className="color-field">
            <span>Surface base</span>
            <span className="color-input-wrap">
              <input type="color" value={theme.custom.surface} onChange={(event) => updateCustom({ surface: event.target.value })} />
              <code>{theme.custom.surface}</code>
            </span>
          </label>
        </div>
        <div className="studio-sliders">
          <Slider
            label="Glass blur"
            value={theme.custom.glassBlur}
            min={0}
            max={36}
            step={1}
            onChange={(glassBlur) => updateCustom({ glassBlur })}
            format={(value) => `${value}px`}
            hint="How soft and frosted the glass panels look."
          />
          <Slider
            label="Text size"
            value={theme.custom.fontScale}
            min={0.85}
            max={1.2}
            step={0.05}
            onChange={(fontScale) => updateCustom({ fontScale })}
            format={(value) => `${Math.round(value * 100)}%`}
            hint="Scale all interface text larger or smaller."
          />
          <div className="slider-row">
            <div className="slider-label">Toolbar density</div>
            <Segmented
              value={theme.custom.density}
              options={[
                { value: 'cozy', label: 'Cozy' },
                { value: 'compact', label: 'Compact' }
              ]}
              onChange={(density) => updateCustom({ density })}
            />
          </div>
        </div>
      </Card>

      <Card title="Share your theme" icon="copy" desc="Copy your theme as JSON, or paste one from a friend.">
        <div className="row-actions">
          <Button icon="copy" onClick={exportTheme}>
            Copy my theme JSON
          </Button>
          <Button icon="download" onClick={() => setImportText(JSON.stringify(theme, null, 2))}>
            Show as JSON
          </Button>
        </div>
        <textarea
          className="textarea mono"
          rows={5}
          placeholder="Paste theme JSON here, then press Import."
          value={importText}
          onChange={(event) => setImportText(event.target.value)}
        />
        <div className="row-actions">
          <Button variant="primary" icon="check" onClick={importTheme} disabled={!importText.trim()}>
            Import theme
          </Button>
        </div>
      </Card>

      {state.techy.techyMode ? (
        <Card title="Raw CSS variables" icon="code" desc="Techy Mode: override any Rift design token with your own CSS.">
          <textarea
            className="textarea mono"
            rows={7}
            placeholder={':root {\n  --accent: #3de8ff;\n  --radius: 18px;\n}'}
            value={cssText}
            onChange={(event) => setCssText(event.target.value)}
            spellCheck={false}
          />
          <div className="row-actions">
            <Button variant="primary" icon="check" onClick={() => update({ rawCss: cssText })}>
              Apply CSS
            </Button>
            <Button
              icon="trash"
              onClick={() => {
                setCssText('');
                update({ rawCss: '' });
              }}
            >
              Clear CSS
            </Button>
          </div>
        </Card>
      ) : null}
    </SettingsLayout>
  );
}
