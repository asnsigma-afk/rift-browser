import { useRift } from '../riftContext';
import { Button, Card, PageHeader, Switch } from '../components/ui';

export function FlagsPage() {
  const { state, toast } = useRift();
  const flags = state.flags;
  const update = (patch: Partial<typeof flags>) => {
    void window.rift.state.updateFlags(patch);
    toast('Saved. Relaunch Rift to apply flag changes.');
  };

  return (
    <div className="page">
      <PageHeader
        icon="flag"
        title="Experiments"
        subtitle="Chromium feature switches for people who like to tinker. Rift and its pages keep working if you leave these alone."
        actions={
          <Button variant="primary" icon="refresh" onClick={() => void window.rift.state.relaunch()}>
            Relaunch now
          </Button>
        }
      />

      <Card title="Engine features" icon="cpu" desc="Each change is saved right away and applies after Rift restarts.">
        <Switch
          checked={flags.ignoreGpuBlocklist}
          onChange={(ignoreGpuBlocklist) => update({ ignoreGpuBlocklist })}
          label="Ignore the GPU blocklist"
          hint="--ignore-gpu-blocklist: use hardware acceleration even on drivers Chromium blocks by default."
        />
        <Switch
          checked={flags.forceDarkMode}
          onChange={(forceDarkMode) => update({ forceDarkMode })}
          label="Force dark mode for web contents"
          hint="--force-dark-mode: asks sites that support it to render a dark theme."
        />
        <Switch
          checked={flags.enableZeroCopy}
          onChange={(enableZeroCopy) => update({ enableZeroCopy })}
          label="Zero-copy video capture"
          hint="--enable-zero-copy: can reduce CPU load when capturing video."
        />
        <Switch
          checked={flags.enableQuic}
          onChange={(enableQuic) => update({ enableQuic })}
          label="Enable QUIC"
          hint="--enable-quic: use the QUIC transport on sites that offer it."
        />
        <Switch
          checked={flags.enableParallelDownloading}
          onChange={(enableParallelDownloading) => update({ enableParallelDownloading })}
          label="Parallel downloading"
          hint="--enable-parallel-downloading: split downloads into parallel parts."
        />
        <Switch
          checked={flags.disableBackgroundTimerThrottling}
          onChange={(disableBackgroundTimerThrottling) => update({ disableBackgroundTimerThrottling })}
          label="Disable background timer throttling"
          hint="--disable-background-timer-throttling: keep timers fast in background tabs, at the cost of more battery use."
        />
      </Card>

      <Card title="Feature lists and V8" icon="terminal" desc="Comma-separated Chromium feature names, passed at the next launch.">
        <div className="kv-row">
          <span className="kv-label">Enable features</span>
          <input
            className="input"
            type="text"
            placeholder="FeatureOne, FeatureTwo"
            defaultValue={flags.enableFeatures}
            key={flags.enableFeatures}
            onBlur={(event) => {
              if (event.target.value !== flags.enableFeatures) update({ enableFeatures: event.target.value });
            }}
          />
        </div>
        <div className="kv-row">
          <span className="kv-label">Disable features</span>
          <input
            className="input"
            type="text"
            placeholder="FeatureThree"
            defaultValue={flags.disableFeatures}
            key={flags.disableFeatures}
            onBlur={(event) => {
              if (event.target.value !== flags.disableFeatures) update({ disableFeatures: event.target.value });
            }}
          />
        </div>
        <div className="kv-row">
          <span className="kv-label">V8 JavaScript flags</span>
          <input
            className="input"
            type="text"
            placeholder="--expose-gc"
            defaultValue={flags.jsFlags}
            key={flags.jsFlags}
            onBlur={(event) => {
              if (event.target.value !== flags.jsFlags) update({ jsFlags: event.target.value });
            }}
          />
        </div>
      </Card>
    </div>
  );
}
