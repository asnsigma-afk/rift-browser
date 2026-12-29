import type { ThemeConfig, ThemePalette } from '../shared/themes';
import { THEME_PRESETS, defaultPresetForMode } from '../shared/themes';

export type ResolvedMode = 'dark' | 'light';

function hexToRgb(hex: string): [number, number, number] {
  let value = hex.trim().replace('#', '');
  if (value.length === 3) {
    value = value
      .split('')
      .map((ch) => ch + ch)
      .join('');
  }
  if (!/^[0-9a-f]{6}$/i.test(value)) return [17, 20, 46];
  return [parseInt(value.slice(0, 2), 16), parseInt(value.slice(2, 4), 16), parseInt(value.slice(4, 6), 16)];
}

function toHex(rgb: [number, number, number]): string {
  return `#${rgb.map((part) => Math.round(Math.min(255, Math.max(0, part))).toString(16).padStart(2, '0')).join('')}`;
}

export function mixHex(a: string, b: string, t: number): string {
  const [ar, ag, ab] = hexToRgb(a);
  const [br, bg, bb] = hexToRgb(b);
  return toHex([ar + (br - ar) * t, ag + (bg - ag) * t, ab + (bb - ab) * t]);
}

export function rgbaHex(hex: string, alpha: number): string {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function luminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((part) => {
    const channel = part / 255;
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function resolveMode(theme: ThemeConfig, systemDark: boolean): ResolvedMode {
  if (theme.mode === 'system') return systemDark ? 'dark' : 'light';
  return theme.mode;
}

export function resolvePalette(theme: ThemeConfig, mode: ResolvedMode): ThemePalette {
  if (theme.preset === 'custom') {
    const light = mode === 'light';
    const surfaceBase = theme.custom.surface;
    const accent = theme.custom.accent;
    const accent2 = theme.custom.accent2;
    const card = light ? mixHex(surfaceBase, '#ffffff', 0.72) : mixHex(surfaceBase, '#ffffff', 0.07);
    const text = light ? '#0f1428' : '#f4f6ff';
    return {
      id: defaultPresetForMode(mode),
      name: 'Custom Theme',
      mode,
      description: 'Your own custom colors.',
      bg: surfaceBase,
      bg2: light ? mixHex(surfaceBase, accent, 0.07) : mixHex(surfaceBase, accent, 0.1),
      surface: card,
      surface2: light ? mixHex(card, accent, 0.07) : mixHex(card, '#ffffff', 0.06),
      glass: rgbaHex(card, light ? 0.78 : 0.74),
      glassStrong: rgbaHex(card, 0.94),
      border: rgbaHex(text, light ? 0.13 : 0.14),
      borderStrong: rgbaHex(text, light ? 0.26 : 0.27),
      text,
      muted: mixHex(text, surfaceBase, light ? 0.4 : 0.4),
      dim: mixHex(text, surfaceBase, light ? 0.57 : 0.6),
      accent,
      accent2,
      accent3: mixHex(accent, accent2, 0.5),
      onAccent: luminance(accent) > 0.5 ? '#08101c' : '#ffffff',
      danger: light ? '#d8325a' : '#ff5a7a',
      ok: light ? '#0f9d70' : '#4ef0b0',
      warn: light ? '#b46500' : '#ffc857',
      shadow: light ? 'rgba(30, 40, 80, 0.18)' : 'rgba(0, 0, 0, 0.55)',
      chrome: light ? mixHex(surfaceBase, '#ffffff', 0.3) : mixHex(surfaceBase, '#000000', 0.2)
    };
  }

  const preset = THEME_PRESETS[theme.preset];
  if (preset && preset.mode === mode) return preset;
  return THEME_PRESETS[defaultPresetForMode(mode)];
}

let rawStyleEl: HTMLStyleElement | null = null;

export function applyTheme(theme: ThemeConfig, techyMode: boolean, systemDark: boolean): ResolvedMode {
  const mode = resolveMode(theme, systemDark);
  const palette = resolvePalette(theme, mode);
  const root = document.documentElement;
  const set = (name: string, value: string) => root.style.setProperty(name, value);

  set('--bg', palette.bg);
  set('--bg2', palette.bg2);
  set('--surface', palette.surface);
  set('--surface2', palette.surface2);
  set('--glass', palette.glass);
  set('--glass-strong', palette.glassStrong);
  set('--border', palette.border);
  set('--border-strong', palette.borderStrong);
  set('--text', palette.text);
  set('--muted', palette.muted);
  set('--dim', palette.dim);
  set('--accent', palette.accent);
  set('--accent2', palette.accent2);
  set('--accent3', palette.accent3);
  set('--on-accent', palette.onAccent);
  set('--danger', palette.danger);
  set('--ok', palette.ok);
  set('--warn', palette.warn);
  set('--shadow', palette.shadow);
  set('--chrome', palette.chrome);
  set('--accent-soft', rgbaHex(palette.accent, mode === 'light' ? 0.13 : 0.16));
  set('--accent2-soft', rgbaHex(palette.accent2, mode === 'light' ? 0.13 : 0.16));
  set('--grad', `linear-gradient(135deg, ${palette.accent} 0%, ${palette.accent2} 100%)`);
  set('--grad-soft', `linear-gradient(135deg, ${rgbaHex(palette.accent, 0.18)} 0%, ${rgbaHex(palette.accent2, 0.16)} 100%)`);
  set('--glass-blur', `${theme.custom.glassBlur}px`);
  set('--font-scale', String(theme.custom.fontScale));

  root.dataset.mode = mode;
  root.dataset.palette = palette.id;
  root.dataset.density = theme.custom.density;
  root.style.colorScheme = mode;

  if (!rawStyleEl) {
    rawStyleEl = document.createElement('style');
    rawStyleEl.id = 'rift-raw-css';
    document.head.appendChild(rawStyleEl);
  }
  rawStyleEl.textContent = techyMode ? theme.rawCss : '';

  return mode;
}
