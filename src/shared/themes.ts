export type ThemeMode = 'dark' | 'light' | 'system';
export type ThemeDensity = 'cozy' | 'compact';

export type ThemePresetId =
  | 'rift-prism'
  | 'solar-flare'
  | 'cyber-mint'
  | 'sakura-drift'
  | 'rift-daylight'
  | 'coastal-breeze'
  | 'citrus-pop'
  | 'lavender-mist'
  | 'custom';

export type BuiltInThemePresetId = Exclude<ThemePresetId, 'custom'>;

export interface ThemeCustomConfig {
  /** Primary accent color, hex. */
  accent: string;
  /** Secondary gradient color, hex. */
  accent2: string;
  /** Surface base color, hex. Light/dark text is derived from ThemeMode. */
  surface: string;
  /** Glass blur in pixels, 0..36. */
  glassBlur: number;
  /** UI font scale multiplier, 0.85..1.2. */
  fontScale: number;
  density: ThemeDensity;
}

export interface ThemeConfig {
  mode: ThemeMode;
  preset: ThemePresetId;
  custom: ThemeCustomConfig;
  /** Raw CSS variable overrides. Applied only while Techy Mode is on. */
  rawCss: string;
}

export interface ThemePalette {
  id: BuiltInThemePresetId;
  name: string;
  mode: 'dark' | 'light';
  description: string;
  bg: string;
  bg2: string;
  surface: string;
  surface2: string;
  glass: string;
  glassStrong: string;
  border: string;
  borderStrong: string;
  text: string;
  muted: string;
  dim: string;
  accent: string;
  accent2: string;
  accent3: string;
  onAccent: string;
  danger: string;
  ok: string;
  warn: string;
  shadow: string;
  chrome: string;
}

export const DEFAULT_CUSTOM_THEME: ThemeCustomConfig = {
  accent: '#3de8ff',
  accent2: '#ff45c8',
  surface: '#11142e',
  glassBlur: 18,
  fontScale: 1,
  density: 'cozy'
};

export const DEFAULT_THEME: ThemeConfig = {
  mode: 'dark',
  preset: 'rift-prism',
  custom: { ...DEFAULT_CUSTOM_THEME },
  rawCss: ''
};

export const THEME_PRESETS: Record<BuiltInThemePresetId, ThemePalette> = {
  'rift-prism': {
    id: 'rift-prism',
    name: 'Rift Prism',
    mode: 'dark',
    description: 'Deep cosmic indigo with electric cyan and magenta light.',
    bg: '#070816',
    bg2: '#0d0f24',
    surface: '#11142e',
    surface2: '#181c3d',
    glass: 'rgba(17, 20, 46, 0.72)',
    glassStrong: 'rgba(22, 26, 58, 0.92)',
    border: 'rgba(160, 180, 255, 0.14)',
    borderStrong: 'rgba(160, 180, 255, 0.26)',
    text: '#f2f4ff',
    muted: '#a3acd4',
    dim: '#7079a5',
    accent: '#3de8ff',
    accent2: '#ff45c8',
    accent3: '#8b7cff',
    onAccent: '#03151c',
    danger: '#ff5a7a',
    ok: '#4ef0b0',
    warn: '#ffc857',
    shadow: 'rgba(0, 0, 0, 0.55)',
    chrome: '#080a1a'
  },
  'solar-flare': {
    id: 'solar-flare',
    name: 'Solar Flare',
    mode: 'dark',
    description: 'Warm obsidian with sunset orange, coral, and gold.',
    bg: '#100b0a',
    bg2: '#1b110e',
    surface: '#221612',
    surface2: '#2d1c16',
    glass: 'rgba(30, 19, 15, 0.74)',
    glassStrong: 'rgba(44, 27, 21, 0.92)',
    border: 'rgba(255, 190, 140, 0.14)',
    borderStrong: 'rgba(255, 190, 140, 0.26)',
    text: '#fff5ec',
    muted: '#c9ad9b',
    dim: '#967968',
    accent: '#ff7a1a',
    accent2: '#ff3d6e',
    accent3: '#ffd166',
    onAccent: '#1d0b02',
    danger: '#ff4d6d',
    ok: '#7be495',
    warn: '#ffd166',
    shadow: 'rgba(0, 0, 0, 0.55)',
    chrome: '#130c0a'
  },
  'cyber-mint': {
    id: 'cyber-mint',
    name: 'Cyber Mint',
    mode: 'dark',
    description: 'Midnight slate with vivid emerald, teal, and lime.',
    bg: '#061011',
    bg2: '#0a1a1b',
    surface: '#0e2222',
    surface2: '#133030',
    glass: 'rgba(13, 32, 32, 0.74)',
    glassStrong: 'rgba(19, 45, 44, 0.92)',
    border: 'rgba(110, 255, 220, 0.13)',
    borderStrong: 'rgba(110, 255, 220, 0.25)',
    text: '#effffb',
    muted: '#9ac9c1',
    dim: '#63958e',
    accent: '#2dffb3',
    accent2: '#19d3ff',
    accent3: '#c6ff4a',
    onAccent: '#03140e',
    danger: '#ff5d7a',
    ok: '#8dffb0',
    warn: '#ffe066',
    shadow: 'rgba(0, 0, 0, 0.55)',
    chrome: '#071414'
  },
  'sakura-drift': {
    id: 'sakura-drift',
    name: 'Sakura Drift',
    mode: 'dark',
    description: 'Deep plum with pastel pink, lavender, and sky blue.',
    bg: '#100a17',
    bg2: '#1a1025',
    surface: '#21152f',
    surface2: '#2c1c3e',
    glass: 'rgba(28, 18, 42, 0.74)',
    glassStrong: 'rgba(40, 26, 58, 0.92)',
    border: 'rgba(255, 190, 240, 0.13)',
    borderStrong: 'rgba(255, 190, 240, 0.25)',
    text: '#fff3fc',
    muted: '#d3b4d6',
    dim: '#9c7ca8',
    accent: '#ff8ac8',
    accent2: '#b69cff',
    accent3: '#7bd8ff',
    onAccent: '#270d1e',
    danger: '#ff5d7a',
    ok: '#7ee8c0',
    warn: '#ffd48a',
    shadow: 'rgba(0, 0, 0, 0.55)',
    chrome: '#130c1c'
  },
  'rift-daylight': {
    id: 'rift-daylight',
    name: 'Rift Daylight',
    mode: 'light',
    description: 'Frosted pearl white with vivid sky blue and violet.',
    bg: '#f4f7ff',
    bg2: '#e9efff',
    surface: '#ffffff',
    surface2: '#f1f5ff',
    glass: 'rgba(255, 255, 255, 0.76)',
    glassStrong: 'rgba(255, 255, 255, 0.94)',
    border: 'rgba(64, 88, 160, 0.14)',
    borderStrong: 'rgba(64, 88, 160, 0.27)',
    text: '#111a38',
    muted: '#526089',
    dim: '#7b87ab',
    accent: '#2f7bff',
    accent2: '#7c4dff',
    accent3: '#00b8f0',
    onAccent: '#ffffff',
    danger: '#e0365c',
    ok: '#0f9d70',
    warn: '#c77700',
    shadow: 'rgba(43, 66, 130, 0.18)',
    chrome: '#eef3ff'
  },
  'coastal-breeze': {
    id: 'coastal-breeze',
    name: 'Coastal Breeze',
    mode: 'light',
    description: 'Sunlit sand and seafoam white with aqua and coral.',
    bg: '#effbf8',
    bg2: '#dff6f2',
    surface: '#ffffff',
    surface2: '#effaf7',
    glass: 'rgba(255, 255, 255, 0.74)',
    glassStrong: 'rgba(255, 255, 255, 0.94)',
    border: 'rgba(23, 120, 130, 0.14)',
    borderStrong: 'rgba(23, 120, 130, 0.27)',
    text: '#0d2c2f',
    muted: '#4c7377',
    dim: '#7a9a9d',
    accent: '#00b8c8',
    accent2: '#ff7a66',
    accent3: '#2fd6a3',
    onAccent: '#ffffff',
    danger: '#e14b5f',
    ok: '#0d9f78',
    warn: '#c27b00',
    shadow: 'rgba(21, 96, 105, 0.16)',
    chrome: '#e8f8f4'
  },
  'citrus-pop': {
    id: 'citrus-pop',
    name: 'Citrus Pop',
    mode: 'light',
    description: 'Warm ivory canvas with tangerine, mango, and mint.',
    bg: '#fff9ec',
    bg2: '#fff1d6',
    surface: '#ffffff',
    surface2: '#fff7e8',
    glass: 'rgba(255, 255, 255, 0.75)',
    glassStrong: 'rgba(255, 255, 255, 0.95)',
    border: 'rgba(160, 105, 20, 0.15)',
    borderStrong: 'rgba(160, 105, 20, 0.29)',
    text: '#2e1d05',
    muted: '#7e613c',
    dim: '#a58a65',
    accent: '#ff8a00',
    accent2: '#ffb81f',
    accent3: '#27d7a0',
    onAccent: '#2b1500',
    danger: '#e3424b',
    ok: '#0f9d70',
    warn: '#b86800',
    shadow: 'rgba(150, 95, 20, 0.17)',
    chrome: '#fff4de'
  },
  'lavender-mist': {
    id: 'lavender-mist',
    name: 'Lavender Mist',
    mode: 'light',
    description: 'Soft lilac white with royal purple and magenta.',
    bg: '#f8f4ff',
    bg2: '#eee6ff',
    surface: '#ffffff',
    surface2: '#f6f0ff',
    glass: 'rgba(255, 255, 255, 0.75)',
    glassStrong: 'rgba(255, 255, 255, 0.95)',
    border: 'rgba(110, 75, 190, 0.15)',
    borderStrong: 'rgba(110, 75, 190, 0.28)',
    text: '#23163f',
    muted: '#64548a',
    dim: '#9183b1',
    accent: '#7a3cff',
    accent2: '#ff4fc3',
    accent3: '#5aa7ff',
    onAccent: '#ffffff',
    danger: '#dc355f',
    ok: '#0e9e7a',
    warn: '#bb7100',
    shadow: 'rgba(87, 55, 150, 0.16)',
    chrome: '#f1eaff'
  }
};

export const THEME_PRESET_LIST: ThemePalette[] = Object.values(THEME_PRESETS);

export function getBuiltInThemePreset(id: ThemePresetId): ThemePalette | null {
  return id === 'custom' ? null : THEME_PRESETS[id];
}

export function defaultPresetForMode(mode: 'dark' | 'light'): BuiltInThemePresetId {
  return mode === 'light' ? 'rift-daylight' : 'rift-prism';
}
