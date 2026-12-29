import { useRift } from '../riftContext';
import { SettingsLayout } from '../components/SettingsLayout';
import { Button, Card, PageHeader, Switch } from '../components/ui';

export function PerformancePage() {
  const { state, openRoute } = useRift();
  const techy = state.techy;
  const updateTechy = (patch: Partial<typeof techy>) => void window.rift.state.updateTechy(patch);

  return (
    <SettingsLayout route="rift://settings/performance">
      <PageHeader
        icon="gauge"
        title="Performance"
        subtitle="Keep Rift light and fast while you game, stream, or create."
      />

      <Card title="Game Mode and memory" icon="zap" desc="Free memory when you need every frame.">
        <Switch
          checked={techy.gameMode}
          onChange={(gameMode) => updateTechy({ gameMode })}
          label="Game Mode (Ctrl+Shift+G)"
          hint="Puts background tabs to sleep so the game or tab you use gets more memory. Sleeping tabs reload fresh when you click them."
        />
        <Switch
          checked={techy.hud}
          onChange={(hud) => updateTechy({ hud })}
          label="Techy HUD pill in the toolbar"
          hint="Shows live FPS, JavaScript memory, and TLS version of the active tab. It only appears while Techy Mode is on."
        />
        <div className="row-actions">
          <Button icon="list" onClick={() => openRoute('rift://processes', true)}>
            Open Task Manager
          </Button>
          <Button icon="activity" onClick={() => openRoute('rift://network', true)}>
            Open Network monitor
          </Button>
        </div>
      </Card>

      <Card title="Graphics and memory cap" icon="cpu" desc="These engine options apply the next time Rift starts.">
        <Switch
          checked={techy.hardwareAcceleration}
          onChange={(hardwareAcceleration) => updateTechy({ hardwareAcceleration })}
          label="Hardware acceleration"
          hint="Lets the graphics card draw pages and animations. Turn it off only if you see visual glitches."
        />
        <Switch
          checked={techy.gpuRasterization}
          onChange={(gpuRasterization) => updateTechy({ gpuRasterization })}
          label="GPU rasterization"
          hint="Moves more drawing work to the graphics card for smoother scrolling."
        />
        <div className="kv-row">
          <span className="kv-label">V8 JavaScript heap cap (MB, 0 = default)</span>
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
        <p className="switch-hint">A lower cap saves RAM but can slow heavy web apps. Changes apply after a relaunch.</p>
      </Card>
    </SettingsLayout>
  );
}
