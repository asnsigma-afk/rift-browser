import { useEffect, useRef } from 'react';
import type { AudioConfig, RiftState } from '../../shared/contract';
import { getAnalyser } from './engine';
import './audio.css';

export interface AudioMixerProps {
  state: RiftState;
  variant: 'full' | 'compact';
}

function pct(value: number): string {
  return `${Math.round(Math.max(0, Math.min(1, value)) * 100)}%`;
}

interface SliderProps {
  label: string;
  hint: string;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  onChange: (value: number) => void;
}

function Slider({ label, hint, value, min = 0, max = 1, step = 0.01, onChange }: SliderProps) {
  const fill = max === min ? 0 : ((value - min) / (max - min)) * 100;
  return (
    <label className="am-layer">
      <span className="am-layer-head">
        <span className="am-layer-name">{label}</span>
        <span className="am-layer-val">{pct((value - min) / (max - min || 1))}</span>
      </span>
      <input
        className="am-range"
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        style={{ ['--fill' as string]: `${fill}%` }}
        onChange={(event) => onChange(Number(event.target.value))}
      />
      <span className="am-desc">{hint}</span>
    </label>
  );
}

function Visualizer() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number>(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let disposed = false;
    let phase = 0;

    const draw = () => {
      if (disposed) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const rectW = canvas.clientWidth || 360;
      const rectH = canvas.clientHeight || 110;
      if (canvas.width !== Math.floor(rectW * dpr) || canvas.height !== Math.floor(rectH * dpr)) {
        canvas.width = Math.floor(rectW * dpr);
        canvas.height = Math.floor(rectH * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, rectW, rectH);

      const styles = getComputedStyle(document.documentElement);
      const accent = styles.getPropertyValue('--accent').trim() || '#3de8ff';
      const accent2 = styles.getPropertyValue('--accent2').trim() || '#ff45c8';

      const analyser = getAnalyser();
      let data: Uint8Array<ArrayBuffer> | null = null;
      if (analyser) {
        try {
          const arr = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
          analyser.getByteFrequencyData(arr);
          data = arr;
        } catch {
          data = null;
        }
      }

      const bars = 48;
      const gap = 3;
      const barW = (rectW - gap * (bars - 1) - 16) / bars;
      phase += 0.045;
      const grad = ctx.createLinearGradient(0, rectH, 0, 0);
      grad.addColorStop(0, accent);
      grad.addColorStop(1, accent2);
      ctx.fillStyle = grad;

      let live = false;
      if (data && data.some((v) => v > 2)) live = true;

      for (let i = 0; i < bars; i++) {
        let level: number;
        if (live && data) {
          const idx = Math.min(data.length - 1, Math.floor((i / bars) * data.length * 0.82));
          level = data[idx] / 255;
        } else {
          level = 0.08 + 0.06 * Math.sin(phase + i * 0.35) + 0.04 * Math.sin(phase * 0.6 + i * 0.9);
          level = Math.max(0.03, level);
        }
        const h = Math.max(3, level * (rectH - 18));
        const x = 8 + i * (barW + gap);
        const y = rectH - 8 - h;
        const r = Math.min(3, barW / 2);
        ctx.beginPath();
        ctx.roundRect(x, y, barW, h, r);
        ctx.fill();
      }
      if (live) {
        ctx.fillStyle = 'rgba(255,255,255,0.07)';
        ctx.fillRect(8, rectH - 8, (rectW - 16) * (0.5 + 0.5 * Math.sin(phase * 0.4)), 1.5);
      }
      rafRef.current = requestAnimationFrame(draw);
    };

    rafRef.current = requestAnimationFrame(draw);
    return () => {
      disposed = true;
      cancelAnimationFrame(rafRef.current);
    };
  }, []);

  return (
    <div className="am-viz-wrap">
      <canvas ref={canvasRef} className="am-viz" aria-label="Live audio frequency visualizer" />
      <span className="am-viz-label">Live FFT spectrum</span>
    </div>
  );
}

export function AudioMixer({ state, variant }: AudioMixerProps) {
  const audio = state.audio;
  const patch = (next: Partial<AudioConfig>) => {
    void window.rift.state.updateAudio(next).catch(() => undefined);
  };
  const compact = variant === 'compact';
  const anyAudible = state.tabs.tabs.some((tab) => tab.audible);
  const silent = state.techy.cloaked || audio.muted;

  return (
    <div className={`am-root ${compact ? 'am-root--compact' : 'am-root--full'}`}>
      <div className="am-head">
        <div>
          <div className="am-title">Ambient soundscapes</div>
          {!compact && (
            <div className="am-sub">Made live on your PC. No streaming, no downloads, no network.</div>
          )}
        </div>
        <span className={`am-pill ${silent ? 'am-pill--warn' : audio.enabled ? '' : 'am-pill--off'}`}>
          <span className="am-dot" />
          {state.techy.cloaked ? 'Cloaked' : audio.muted ? 'Muted' : audio.enabled ? 'Playing' : 'Off'}
        </span>
      </div>

      {state.techy.cloaked && (
        <div className="am-note am-note--warn">Panic Cloak is on. All sound is silent until you uncloak.</div>
      )}

      <div className="am-toggles">
        <button
          type="button"
          className="am-toggle"
          aria-pressed={audio.enabled}
          onClick={() => patch({ enabled: !audio.enabled, muted: !audio.enabled ? audio.muted : audio.muted })}
        >
          <span className="am-dot" />
          {audio.enabled ? 'Soundscape on' : 'Start soundscape'}
        </button>
        <button
          type="button"
          className={`am-toggle ${audio.muted ? 'am-toggle--danger' : ''}`}
          aria-pressed={audio.muted}
          onClick={() => patch({ muted: !audio.muted })}
        >
          Panic mute
        </button>
      </div>

      <Slider
        label="Master volume"
        hint="Overall loudness of every ambient layer."
        value={audio.masterVolume}
        onChange={(value) => patch({ masterVolume: value })}
      />

      <div className="am-card">
        <div className="am-card-title">Sound layers</div>
        <div className="am-layers">
          <Slider
            label="Coastal beach waves"
            hint="Slow rolling surf from filtered noise."
            value={audio.waves}
            onChange={(value) => patch({ waves: value })}
          />
          <Slider
            label="High-altitude wind"
            hint="Thin mountain wind that drifts in pitch."
            value={audio.wind}
            onChange={(value) => patch({ wind: value })}
          />
          <Slider
            label="Cosmic Rift resonance"
            hint="Deep detuned drones with a soft shimmer."
            value={audio.rift}
            onChange={(value) => patch({ rift: value })}
          />
          <Slider
            label="Rift Shore mix"
            hint="Blends all three layers into one warm scene."
            value={audio.shoreMix}
            onChange={(value) => patch({ shoreMix: value })}
          />
        </div>
      </div>

      <div className="am-card">
        <div className="am-card-title">Comfort options</div>
        <div className="am-toggles">
          <button
            type="button"
            className="am-toggle"
            aria-pressed={audio.uiSounds}
            onClick={() => patch({ uiSounds: !audio.uiSounds })}
          >
            Interface sounds
          </button>
          <button
            type="button"
            className="am-toggle"
            aria-pressed={audio.autoDuck}
            onClick={() => patch({ autoDuck: !audio.autoDuck })}
          >
            Auto quiet during videos
          </button>
        </div>
        <div className="am-desc">
          Interface sounds add tiny synthesized clicks. Auto quiet lowers the soundscape while another tab plays
          audio{anyAudible ? ' (a tab is playing now)' : ''}.
        </div>
      </div>

      {!compact && state.techy.techyMode && <Visualizer />}
      {!compact && !state.techy.techyMode && (
        <div className="am-desc">Turn on Techy Mode to see the live FFT frequency visualizer.</div>
      )}
      {compact && state.techy.techyMode && (
        <div className="am-desc">Open Settings, then Ambient audio, for the live FFT view.</div>
      )}
    </div>
  );
}

export default AudioMixer;
