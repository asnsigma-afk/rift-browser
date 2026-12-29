import { useState } from 'react';
import { useRift } from '../riftContext';
import { SettingsLayout, TechyLocked } from '../components/SettingsLayout';
import { Button, Card, PageHeader, Switch } from '../components/ui';

export function EnginePage() {
  const { state, toast } = useRift();
  const [raw, setRaw] = useState('');
  const [showRaw, setShowRaw] = useState(false);

  if (!state.techy.techyMode) {
    return (
      <SettingsLayout route="rift://settings/engine">
        <TechyLocked title="Engine" />
      </SettingsLayout>
    );
  }

  const techy = state.techy;
  const flags = state.flags;
  const updateTechy = (patch: Partial<typeof techy>) => void window.rift.state.updateTechy(patch);
  const updateFlags = (patch: Partial<typeof flags>) => void window.rift.state.updateFlags(patch);

  const loadRaw = () => {
    if (showRaw) {
      setShowRaw(false);
      return;
    }
    void window.rift.state
      .exportConfig()
      .then((text) => {
        setRaw(text);
        setShowRaw(true);
      })
      .catch(() => toast('Could not read the config file.'));
  };

  const relaunch = () => {
    void window.rift.state.relaunch();
  };

  return (
    <SettingsLayout route="rift://settings/engine">
      <PageHeader
        icon="cpu"
        title="Engine"
        subtitle="Deep Chromium controls for power users. Launch switches, flag changes, and memory limits apply the next time Rift starts."
        actions={
          <Button variant="primary" icon="refresh" onClick={relaunch}>
            Relaunch Rift
          </Button>
        }
      />

      <Card title="Chromium launch switches" icon="terminal" desc="One switch per line, exactly as you would type them on a Chromium command line.">
        <label className="field-label">
          Extra command-line switches
          <textarea
            className="code-area"
            rows={5}
            spellCheck={false}
            placeholder="--disable-gpu-vsync&#10;--enable-webgl-draft-extensions"
            value={techy.customFlags}
            onChange={(event) => updateTechy({ customFlags: event.target.value })}
          />
        </label>
        <p className="switch-hint">Bad switches can stop Rift from starting. If that happens, delete the offending line from config.json.</p>
      </Card>

      <Card title="Memory and graphics" icon="gauge" desc="Applied at the next launch.">
        <div className="kv-row">
          <span className="kv-label">V8 JavaScript heap cap in MB (0 = default)</span>
          <input
            className="input"
            type="number"
            min={0}
            max={8192}
            step={64}
            value={techy.v8HeapMb}
            onChange={(event) => updateTechy({ v8HeapMb: Math.max(0, Math.min(8192, Number(event.target.value) || 0)) })}
          />
        </div>
        <Switch
          checked={techy.hardwareAcceleration}
          onChange={(hardwareAcceleration) => updateTechy({ hardwareAcceleration })}
          label="Hardware acceleration"
          hint="Use the graphics card to draw pages."
        />
        <Switch
          checked={techy.gpuRasterization}
          onChange={(gpuRasterization) => updateTechy({ gpuRasterization })}
          label="GPU rasterization"
          hint="Move more drawing work to the GPU."
        />
      </Card>

      <Card title="Chromium feature flags" icon="flag" desc="Same idea as rift://flags, kept here for convenience. All changes need a relaunch.">
        <Switch
          checked={flags.ignoreGpuBlocklist}
          onChange={(ignoreGpuBlocklist) => updateFlags({ ignoreGpuBlocklist })}
          label="Ignore the GPU blocklist"
          hint="Tries hardware acceleration even on drivers Chromium blocks."
        />
        <Switch
          checked={flags.forceDarkMode}
          onChange={(forceDarkMode) => updateFlags({ forceDarkMode })}
          label="Force dark mode for web contents"
          hint="Asks websites that support it to show a dark version."
        />
        <Switch
          checked={flags.enableZeroCopy}
          onChange={(enableZeroCopy) => updateFlags({ enableZeroCopy })}
          label="Zero-copy video capture"
          hint="May lower CPU use while sharing or recording video."
        />
        <Switch
          checked={flags.enableQuic}
          onChange={(enableQuic) => updateFlags({ enableQuic })}
          label="QUIC protocol"
          hint="A faster transport for sites that support it."
        />
        <Switch
          checked={flags.enableParallelDownloading}
          onChange={(enableParallelDownloading) => updateFlags({ enableParallelDownloading })}
          label="Parallel downloading"
          hint="Splits large downloads into parts for more speed."
        />
        <Switch
          checked={flags.disableBackgroundTimerThrottling}
          onChange={(disableBackgroundTimerThrottling) => updateFlags({ disableBackgroundTimerThrottling })}
          label="No timer slow-down in background tabs"
          hint="Keeps background page timers at full speed. Uses more power."
        />
        <div className="kv-row">
          <span className="kv-label">Enable features (comma separated)</span>
          <input
            className="input"
            type="text"
            placeholder="FeatureOne, FeatureTwo"
            defaultValue={flags.enableFeatures}
            key={flags.enableFeatures}
            onBlur={(event) => {
              if (event.target.value !== flags.enableFeatures) updateFlags({ enableFeatures: event.target.value });
            }}
          />
        </div>
        <div className="kv-row">
          <span className="kv-label">Disable features (comma separated)</span>
          <input
            className="input"
            type="text"
            placeholder="FeatureThree"
            defaultValue={flags.disableFeatures}
            key={flags.disableFeatures}
            onBlur={(event) => {
              if (event.target.value !== flags.disableFeatures) updateFlags({ disableFeatures: event.target.value });
            }}
          />
        </div>
        <div className="kv-row">
          <span className="kv-label">JavaScript engine flags (--js-flags)</span>
          <input
            className="input"
            type="text"
            placeholder="--expose-gc"
            defaultValue={flags.jsFlags}
            key={flags.jsFlags}
            onBlur={(event) => {
              if (event.target.value !== flags.jsFlags) updateFlags({ jsFlags: event.target.value });
            }}
          />
        </div>
      </Card>

      <Card
        title="Raw config.json"
        icon="database"
        desc="See exactly what Rift has saved on this PC."
        actions={
          <Button icon="eye" onClick={loadRaw}>
            {showRaw ? 'Hide raw config' : 'Show raw config'}
          </Button>
        }
      >
        {showRaw ? (
          <textarea className="code-area" readOnly rows={14} value={raw} aria-label="Raw config.json contents" />
        ) : (
          <p className="switch-hint">Click Show raw config to load the full settings file as text.</p>
        )}
      </Card>
    </SettingsLayout>
  );
}
