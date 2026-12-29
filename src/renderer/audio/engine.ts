import type { AudioConfig } from '../../shared/contract';

interface LayerNodes {
  waves: GainNode;
  wind: GainNode;
  rift: GainNode;
}

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let uiGain: GainNode | null = null;
let analyser: AnalyserNode | null = null;
let layers: LayerNodes | null = null;
let built = false;
let uiGainValue = 0.65;
let lastAudio: AudioConfig | null = null;
let lastAudible = false;
let lastCloaked = false;

function createNoiseBuffer(context: AudioContext, seconds = 4): AudioBuffer {
  const length = Math.floor(context.sampleRate * seconds);
  const buffer = context.createBuffer(1, length, context.sampleRate);
  const data = buffer.getChannelData(0);
  let seed = 1337;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  let last = 0;
  for (let i = 0; i < length; i++) {
    const white = rand() * 2 - 1;
    last = (last + 0.02 * white) / 1.02;
    data[i] = last * 3.2 + white * 0.18;
  }
  return buffer;
}

function buildGraph(context: AudioContext): void {
  if (built) return;
  built = true;
  master = context.createGain();
  master.gain.value = 0;
  analyser = context.createAnalyser();
  analyser.fftSize = 256;
  analyser.smoothingTimeConstant = 0.8;
  master.connect(analyser);
  analyser.connect(context.destination);

  uiGain = context.createGain();
  uiGain.gain.value = 0.4;
  uiGain.connect(context.destination);

  const waves = context.createGain();
  const wind = context.createGain();
  const rift = context.createGain();
  waves.gain.value = 0;
  wind.gain.value = 0;
  rift.gain.value = 0;
  waves.connect(master);
  wind.connect(master);
  rift.connect(master);
  layers = { waves, wind, rift };

  const noise = createNoiseBuffer(context);

  const wavesSource = context.createBufferSource();
  wavesSource.buffer = noise;
  wavesSource.loop = true;
  const wavesFilter = context.createBiquadFilter();
  wavesFilter.type = 'lowpass';
  wavesFilter.frequency.value = 520;
  wavesFilter.Q.value = 0.6;
  const wavesSwell = context.createGain();
  wavesSwell.gain.value = 0.5;
  const wavesLfo = context.createOscillator();
  wavesLfo.type = 'sine';
  wavesLfo.frequency.value = 0.09;
  const wavesLfoDepth = context.createGain();
  wavesLfoDepth.gain.value = 0.34;
  wavesLfo.connect(wavesLfoDepth);
  wavesLfoDepth.connect(wavesSwell.gain);
  const wavesSwell2 = context.createOscillator();
  wavesSwell2.type = 'sine';
  wavesSwell2.frequency.value = 0.21;
  const wavesSwell2Depth = context.createGain();
  wavesSwell2Depth.gain.value = 0.1;
  wavesSwell2.connect(wavesSwell2Depth);
  wavesSwell2Depth.connect(wavesSwell.gain);
  wavesSource.connect(wavesFilter);
  wavesFilter.connect(wavesSwell);
  wavesSwell.connect(waves);
  wavesSource.start();
  wavesLfo.start();
  wavesSwell2.start();

  const windSource = context.createBufferSource();
  windSource.buffer = noise;
  windSource.loop = true;
  const windFilter = context.createBiquadFilter();
  windFilter.type = 'bandpass';
  windFilter.frequency.value = 620;
  windFilter.Q.value = 1.1;
  const windLfo = context.createOscillator();
  windLfo.type = 'triangle';
  windLfo.frequency.value = 0.07;
  const windLfoDepth = context.createGain();
  windLfoDepth.gain.value = 260;
  windLfo.connect(windLfoDepth);
  windLfoDepth.connect(windFilter.frequency);
  const windLfo2 = context.createOscillator();
  windLfo2.type = 'sine';
  windLfo2.frequency.value = 0.19;
  const windLfo2Depth = context.createGain();
  windLfo2Depth.gain.value = 130;
  windLfo2.connect(windLfo2Depth);
  windLfo2Depth.connect(windFilter.frequency);
  const windShimmer = context.createGain();
  windShimmer.gain.value = 0.42;
  const windShimmerLfo = context.createOscillator();
  windShimmerLfo.type = 'sine';
  windShimmerLfo.frequency.value = 0.13;
  const windShimmerDepth = context.createGain();
  windShimmerDepth.gain.value = 0.16;
  windShimmerLfo.connect(windShimmerDepth);
  windShimmerDepth.connect(windShimmer.gain);
  windSource.connect(windFilter);
  windFilter.connect(windShimmer);
  windShimmer.connect(wind);
  windSource.start();
  windLfo.start();
  windLfo2.start();
  windShimmerLfo.start();

  const riftFilter = context.createBiquadFilter();
  riftFilter.type = 'lowpass';
  riftFilter.frequency.value = 720;
  riftFilter.Q.value = 0.8;
  const droneFreqs = [55, 82.5, 110.3, 165.1, 220.7];
  const droneGains = [0.32, 0.22, 0.18, 0.09, 0.06];
  const droneOscs: OscillatorNode[] = [];
  droneFreqs.forEach((freq, i) => {
    const osc = context.createOscillator();
    osc.type = i % 2 === 0 ? 'sine' : 'triangle';
    osc.frequency.value = freq;
    const g = context.createGain();
    g.gain.value = droneGains[i];
    const drift = context.createOscillator();
    drift.type = 'sine';
    drift.frequency.value = 0.05 + i * 0.013;
    const driftDepth = context.createGain();
    driftDepth.gain.value = freq * 0.004;
    drift.connect(driftDepth);
    driftDepth.connect(osc.frequency);
    osc.connect(g);
    g.connect(riftFilter);
    osc.start();
    drift.start();
    droneOscs.push(osc, drift);
  });
  const tremolo = context.createGain();
  tremolo.gain.value = 0.8;
  const tremLfo = context.createOscillator();
  tremLfo.type = 'sine';
  tremLfo.frequency.value = 0.12;
  const tremDepth = context.createGain();
  tremDepth.gain.value = 0.16;
  tremLfo.connect(tremDepth);
  tremDepth.connect(tremolo.gain);
  riftFilter.connect(tremolo);
  tremolo.connect(rift);
  tremLfo.start();
  void droneOscs;
}

function ensureContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor: typeof AudioContext | undefined =
    window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!ctx) {
    try {
      ctx = new Ctor();
      buildGraph(ctx);
    } catch {
      ctx = null;
      return null;
    }
  }
  return ctx;
}

function ramp(param: AudioParam, value: number, seconds = 0.08): void {
  if (!ctx) return;
  try {
    param.setTargetAtTime(value, ctx.currentTime, seconds);
  } catch {
    param.value = value;
  }
}

function apply(): void {
  const audio = lastAudio;
  if (!audio || !master || !layers || !uiGain) return;
  const active = audio.enabled && !audio.muted && !lastCloaked;
  const duck = audio.autoDuck && lastAudible && active;
  const target = active ? Math.max(0, Math.min(1, audio.masterVolume)) * (duck ? 0.25 : 1) : 0;
  ramp(master.gain, target, lastCloaked ? 0.02 : 0.12);
  const mix = Math.max(0, Math.min(1, audio.shoreMix));
  const waveLevel = active ? Math.min(1.4, audio.waves + mix * 0.55) : 0;
  const windLevel = active ? Math.min(1.4, audio.wind + mix * 0.4) : 0;
  const riftLevel = active ? Math.min(1.4, audio.rift + mix * 0.25) : 0;
  ramp(layers.waves.gain, waveLevel);
  ramp(layers.wind.gain, windLevel);
  ramp(layers.rift.gain, riftLevel);
  const uiTarget = !lastCloaked && !audio.muted ? Math.max(0, Math.min(1, audio.masterVolume)) : 0;
  uiGainValue = uiTarget;
  ramp(uiGain.gain, uiTarget);
}

export function updateEngine(audio: AudioConfig, audible: boolean, cloaked: boolean): void {
  lastAudio = audio;
  lastAudible = audible;
  lastCloaked = cloaked;
  const needsSound = (audio.enabled && !audio.muted && !cloaked) || (audio.uiSounds && !cloaked);
  if (!needsSound && !ctx) return;
  const context = ensureContext();
  if (!context) return;
  if (context.state === 'suspended' && needsSound) {
    void context.resume().catch(() => undefined);
  }
  apply();
}

export function playUiClick(kind: 'click' | 'pop' = 'click'): void {
  const audio = lastAudio;
  if (!audio || !audio.uiSounds || lastCloaked || audio.muted) return;
  const context = ensureContext();
  if (!context || !uiGain || context.state !== 'running') return;
  try {
    const now = context.currentTime;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = kind === 'click' ? 'triangle' : 'sine';
    const base = kind === 'click' ? 880 : 520;
    osc.frequency.setValueAtTime(base + Math.random() * 120, now);
    osc.frequency.exponentialRampToValueAtTime(base * 0.45, now + 0.06);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.02, uiGainValue * 0.14), now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
    osc.connect(gain);
    gain.connect(uiGain);
    osc.start(now);
    osc.stop(now + 0.11);
  } catch {
    void 0;
  }
}

export function getAnalyser(): AnalyserNode | null {
  return analyser;
}

export function getAnalyserData(): Uint8Array<ArrayBuffer> | null {
  if (!analyser || !ctx || ctx.state !== 'running') return null;
  try {
    const data = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
    analyser.getByteFrequencyData(data);
    return data;
  } catch {
    return null;
  }
}

export function getEngineAudio(): AudioConfig | null {
  return lastAudio;
}

export function isAudioRunning(): boolean {
  return !!ctx && ctx.state === 'running';
}

export function disposeEngine(): void {
  try {
    if (ctx) void ctx.close().catch(() => undefined);
  } catch {
    void 0;
  }
  ctx = null;
  master = null;
  uiGain = null;
  analyser = null;
  layers = null;
  built = false;
}
