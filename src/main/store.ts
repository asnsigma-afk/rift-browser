import fs from 'node:fs';
import path from 'node:path';
import {
  DEFAULT_AI,
  DEFAULT_AUDIO,
  DEFAULT_FLAGS,
  DEFAULT_IDENTITY,
  DEFAULT_NETWORK,
  DEFAULT_PRIVACY,
  DEFAULT_TECHY,
  DEFAULT_UI,
  FREELLM_BASE_URL
} from '../shared/contract';
import type {
  AIConfig,
  AudioConfig,
  FlagConfig,
  IdentityConfig,
  InjectionRule,
  NetworkConfig,
  PrivacyConfig,
  ShortcutMap,
  TechyConfig,
  ThemeConfig,
  UiConfig
} from '../shared/contract';
import { isSearchEngineId } from '../shared/navigation';
import { DEFAULT_SHORTCUTS, SHORTCUT_DEFINITIONS } from '../shared/shortcuts';
import { DEFAULT_CUSTOM_THEME, DEFAULT_THEME, THEME_PRESETS } from '../shared/themes';

export interface StoredExtension {
  path: string;
  id?: string;
  enabled: boolean;
  installedAt: number;
}

export interface PersistedConfig {
  theme: ThemeConfig;
  audio: AudioConfig;
  ai: AIConfig;
  privacy: PrivacyConfig;
  techy: TechyConfig;
  flags: FlagConfig;
  network: NetworkConfig;
  identity: IdentityConfig;
  injections: InjectionRule[];
  ui: UiConfig;
  shortcuts: ShortcutMap;
  extensions: StoredExtension[];
}

export const CONFIG_GROUPS = [
  'theme',
  'audio',
  'ai',
  'privacy',
  'techy',
  'flags',
  'network',
  'identity',
  'ui',
  'shortcuts'
] as const;

export type ConfigGroup = (typeof CONFIG_GROUPS)[number];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function asString(value: unknown, fallback: string, maxLength = 10000): string {
  return typeof value === 'string' ? value.slice(0, maxLength) : fallback;
}

function asBool(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

function asNumber(value: unknown, fallback: number, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}

function asInt(value: unknown, fallback: number, min: number, max: number): number {
  return Math.round(asNumber(value, fallback, min, max));
}

function asHex(value: unknown, fallback: string): string {
  return typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value.trim()) ? value.trim().toLowerCase() : fallback;
}

function cloneCustomTheme(base: ThemeConfig['custom']): ThemeConfig['custom'] {
  return { ...base };
}

export function sanitizeTheme(input: unknown, base: ThemeConfig = DEFAULT_THEME): ThemeConfig {
  const src = isRecord(input) ? input : {};
  const modes = ['dark', 'light', 'system'];
  const mode = modes.includes(String(src.mode)) ? (src.mode as ThemeConfig['mode']) : base.mode;
  const validPresets = [...Object.keys(THEME_PRESETS), 'custom'];
  const preset = validPresets.includes(String(src.preset)) ? (src.preset as ThemeConfig['preset']) : base.preset;
  const rawCustom = isRecord(src.custom) ? src.custom : {};
  const customBase = cloneCustomTheme(base.custom);
  const custom = {
    accent: asHex(rawCustom.accent, customBase.accent),
    accent2: asHex(rawCustom.accent2, customBase.accent2),
    surface: asHex(rawCustom.surface, customBase.surface),
    glassBlur: asInt(rawCustom.glassBlur, customBase.glassBlur, 0, 36),
    fontScale: asNumber(rawCustom.fontScale, customBase.fontScale, 0.85, 1.2),
    density: rawCustom.density === 'compact' || rawCustom.density === 'cozy' ? rawCustom.density : customBase.density
  };
  return {
    mode,
    preset,
    custom: custom as ThemeConfig['custom'],
    rawCss: asString(src.rawCss, base.rawCss, 20000)
  };
}

export function sanitizeAudio(input: unknown, base: AudioConfig = DEFAULT_AUDIO): AudioConfig {
  const src = isRecord(input) ? input : {};
  return {
    enabled: asBool(src.enabled, base.enabled),
    masterVolume: asNumber(src.masterVolume, base.masterVolume, 0, 1),
    waves: asNumber(src.waves, base.waves, 0, 1),
    wind: asNumber(src.wind, base.wind, 0, 1),
    rift: asNumber(src.rift, base.rift, 0, 1),
    shoreMix: asNumber(src.shoreMix, base.shoreMix, 0, 1),
    uiSounds: asBool(src.uiSounds, base.uiSounds),
    autoDuck: asBool(src.autoDuck, base.autoDuck),
    muted: asBool(src.muted, base.muted)
  };
}

export function sanitizeAI(input: unknown, base: AIConfig = DEFAULT_AI): AIConfig {
  const src = isRecord(input) ? input : {};
  const promptDefault = base.systemPrompt;
  return {
    baseUrl: FREELLM_BASE_URL,
    model: asString(src.model, base.model, 200).trim(),
    temperature: asNumber(src.temperature, base.temperature, 0, 2),
    topP: asNumber(src.topP, base.topP, 0.05, 1),
    maxTokens: asInt(src.maxTokens, base.maxTokens, 128, 8192),
    systemPrompt: asString(src.systemPrompt, promptDefault, 20000),
    summarizePrompt: asString(src.summarizePrompt, base.summarizePrompt, 20000),
    showRaw: asBool(src.showRaw, base.showRaw),
    showContextPreview: asBool(src.showContextPreview, base.showContextPreview),
    maxContextChars: asInt(src.maxContextChars, base.maxContextChars, 2000, 200000)
  };
}

export function sanitizePrivacy(input: unknown, base: PrivacyConfig = DEFAULT_PRIVACY): PrivacyConfig {
  const src = isRecord(input) ? input : {};
  return {
    blockAds: asBool(src.blockAds, base.blockAds),
    httpsOnly: asBool(src.httpsOnly, base.httpsOnly),
    stripTrackingParams: asBool(src.stripTrackingParams, base.stripTrackingParams),
    webrtcProtection: asBool(src.webrtcProtection, base.webrtcProtection),
    fingerprintNoise: asBool(src.fingerprintNoise, base.fingerprintNoise)
  };
}

export function sanitizeTechy(input: unknown, base: TechyConfig = DEFAULT_TECHY): TechyConfig {
  const src = isRecord(input) ? input : {};
  return {
    techyMode: asBool(src.techyMode, base.techyMode),
    gameMode: asBool(src.gameMode, base.gameMode),
    cloaked: asBool(src.cloaked, base.cloaked),
    hud: asBool(src.hud, base.hud),
    customFlags: asString(src.customFlags, base.customFlags, 4000),
    v8HeapMb: asInt(src.v8HeapMb, base.v8HeapMb, 0, 32768),
    gpuRasterization: asBool(src.gpuRasterization, base.gpuRasterization),
    hardwareAcceleration: asBool(src.hardwareAcceleration, base.hardwareAcceleration)
  };
}

export function sanitizeFlags(input: unknown, base: FlagConfig = DEFAULT_FLAGS): FlagConfig {
  const src = isRecord(input) ? input : {};
  return {
    enableFeatures: asString(src.enableFeatures, base.enableFeatures, 2000),
    disableFeatures: asString(src.disableFeatures, base.disableFeatures, 2000),
    ignoreGpuBlocklist: asBool(src.ignoreGpuBlocklist, base.ignoreGpuBlocklist),
    forceDarkMode: asBool(src.forceDarkMode, base.forceDarkMode),
    enableZeroCopy: asBool(src.enableZeroCopy, base.enableZeroCopy),
    enableQuic: asBool(src.enableQuic, base.enableQuic),
    enableParallelDownloading: asBool(src.enableParallelDownloading, base.enableParallelDownloading),
    disableBackgroundTimerThrottling: asBool(
      src.disableBackgroundTimerThrottling,
      base.disableBackgroundTimerThrottling
    ),
    jsFlags: asString(src.jsFlags, base.jsFlags, 2000)
  };
}

export function sanitizeNetwork(input: unknown, base: NetworkConfig = DEFAULT_NETWORK): NetworkConfig {
  const src = isRecord(input) ? input : {};
  const modes = ['system', 'direct', 'http', 'socks5'];
  const proxyMode = modes.includes(String(src.proxyMode)) ? (src.proxyMode as NetworkConfig['proxyMode']) : base.proxyMode;
  let customHeaders = base.customHeaders;
  if (Array.isArray(src.customHeaders)) {
    customHeaders = src.customHeaders
      .filter(isRecord)
      .slice(0, 60)
      .map((rule, index) => ({
        id: asString(rule.id, `hdr-${index}`, 80) || `hdr-${index}`,
        name: asString(rule.name, '', 200).replace(/[\r\n:]/g, '').trim(),
        value: asString(rule.value, '', 4000).replace(/[\r\n]/g, ' '),
        enabled: asBool(rule.enabled, true)
      }))
      .filter((rule) => rule.name.length > 0);
  }
  return {
    dohUrl: asString(src.dohUrl, base.dohUrl, 500).trim(),
    proxyMode,
    proxyUrl: asString(src.proxyUrl, base.proxyUrl, 500).trim(),
    customHeaders
  };
}

export function sanitizeIdentity(input: unknown, base: IdentityConfig = DEFAULT_IDENTITY): IdentityConfig {
  const src = isRecord(input) ? input : {};
  const policies = ['default', 'no-referrer', 'origin', 'same-origin', 'strict-origin-when-cross-origin', 'unsafe-url'];
  const refererPolicy = policies.includes(String(src.refererPolicy))
    ? (src.refererPolicy as IdentityConfig['refererPolicy'])
    : base.refererPolicy;
  return {
    userAgent: asString(src.userAgent, base.userAgent, 600).replace(/[\r\n]/g, ' ').trim(),
    platform: asString(src.platform, base.platform, 100).trim(),
    hardwareConcurrency: asInt(src.hardwareConcurrency, base.hardwareConcurrency, 0, 256),
    timezone: asString(src.timezone, base.timezone, 80).trim(),
    locale: asString(src.locale, base.locale, 40).replace(/[\r\n]/g, '').trim(),
    refererPolicy
  };
}

export function sanitizeInjections(input: unknown, base: InjectionRule[] = []): InjectionRule[] {
  if (!Array.isArray(input)) return base.map((rule) => ({ ...rule }));
  return input
    .filter(isRecord)
    .slice(0, 500)
    .map((rule, index) => ({
      id: asString(rule.id, `inj-${index}-${Date.now().toString(36)}`, 80),
      domain: asString(rule.domain, '', 200).trim().toLowerCase(),
      css: asString(rule.css, '', 50000),
      js: asString(rule.js, '', 50000),
      enabled: asBool(rule.enabled, true)
    }))
    .filter((rule) => rule.domain.length > 0);
}

export function sanitizeUi(input: unknown, base: UiConfig = DEFAULT_UI): UiConfig {
  const src = isRecord(input) ? input : {};
  return {
    searchEngine: isSearchEngineId(src.searchEngine) ? src.searchEngine : base.searchEngine,
    sidebarOpen: asBool(src.sidebarOpen, base.sidebarOpen),
    aiOpen: asBool(src.aiOpen, base.aiOpen),
    onboardingDismissed: asBool(src.onboardingDismissed, base.onboardingDismissed),
    downloadDirectory: asString(src.downloadDirectory, base.downloadDirectory, 600).trim(),
    askDownloadPath: asBool(src.askDownloadPath, base.askDownloadPath),
    showBookmarksBar: asBool(src.showBookmarksBar, base.showBookmarksBar)
  };
}

export function sanitizeShortcuts(input: unknown, base: ShortcutMap = DEFAULT_SHORTCUTS): ShortcutMap {
  const src = isRecord(input) ? input : {};
  const out = {} as ShortcutMap;
  for (const definition of SHORTCUT_DEFINITIONS) {
    const raw = src[definition.action];
    out[definition.action] =
      typeof raw === 'string' ? raw.replace(/[\r\n]/g, '').trim().slice(0, 100) : base[definition.action];
  }
  return out;
}

export function sanitizeExtensions(input: unknown, base: StoredExtension[] = []): StoredExtension[] {
  if (!Array.isArray(input)) return base.map((item) => ({ ...item }));
  const seen = new Set<string>();
  const out: StoredExtension[] = [];
  for (const item of input) {
    if (!isRecord(item) || typeof item.path !== 'string' || !item.path.trim()) continue;
    const resolved = path.resolve(item.path.trim());
    const key = resolved.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      path: resolved,
      id: typeof item.id === 'string' && item.id ? item.id : undefined,
      enabled: asBool(item.enabled, true),
      installedAt: typeof item.installedAt === 'number' && Number.isFinite(item.installedAt) ? item.installedAt : Date.now()
    });
  }
  return out.slice(0, 100);
}

export function defaultConfig(): PersistedConfig {
  return {
    theme: { ...DEFAULT_THEME, custom: cloneCustomTheme(DEFAULT_CUSTOM_THEME) },
    audio: { ...DEFAULT_AUDIO },
    ai: { ...DEFAULT_AI },
    privacy: { ...DEFAULT_PRIVACY },
    techy: { ...DEFAULT_TECHY },
    flags: { ...DEFAULT_FLAGS },
    network: { ...DEFAULT_NETWORK, customHeaders: [] },
    identity: { ...DEFAULT_IDENTITY },
    injections: [],
    ui: { ...DEFAULT_UI },
    shortcuts: { ...DEFAULT_SHORTCUTS },
    extensions: []
  };
}

/**
 * Builds a clean config from arbitrary input. Missing/invalid fields fall back to `base`.
 * Hard rules always win: local AI URL, no cloak, no AI panel on launch.
 */
export function sanitizeConfig(input: unknown, base: PersistedConfig = defaultConfig()): PersistedConfig {
  const src = isRecord(input) ? input : {};
  const config: PersistedConfig = {
    theme: sanitizeTheme(src.theme, base.theme),
    audio: sanitizeAudio(src.audio, base.audio),
    ai: sanitizeAI(src.ai, base.ai),
    privacy: sanitizePrivacy(src.privacy, base.privacy),
    techy: sanitizeTechy(src.techy, base.techy),
    flags: sanitizeFlags(src.flags, base.flags),
    network: sanitizeNetwork(src.network, base.network),
    identity: sanitizeIdentity(src.identity, base.identity),
    injections: Array.isArray(src.injections) ? sanitizeInjections(src.injections) : base.injections.map((r) => ({ ...r })),
    ui: sanitizeUi(src.ui, base.ui),
    shortcuts: sanitizeShortcuts(src.shortcuts, base.shortcuts),
    extensions: Array.isArray(src.extensions) ? sanitizeExtensions(src.extensions) : base.extensions.map((e) => ({ ...e }))
  };
  // Hard launch/import rules: never restore the cloak, never open the AI panel, local AI only.
  config.techy.cloaked = false;
  config.ui.aiOpen = false;
  config.ai.baseUrl = FREELLM_BASE_URL;
  return config;
}

// ---------------------------------------------------------------------------
// Files
// ---------------------------------------------------------------------------

export function readJsonFile<T>(userDataDir: string, fileName: string, fallback: T): T {
  const filePath = path.join(userDataDir, fileName);
  try {
    if (!fs.existsSync(filePath)) return fallback;
    const parsed: unknown = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    return parsed as T;
  } catch (error) {
    console.error(`[store] Could not read ${fileName}. Keeping a backup and starting clean.`, error);
    try {
      if (fs.existsSync(filePath)) fs.copyFileSync(filePath, `${filePath}.bak`);
    } catch {
      // A failed backup must never stop Rift.
    }
    return fallback;
  }
}

export function writeJsonFile(userDataDir: string, fileName: string, data: unknown): void {
  const filePath = path.join(userDataDir, fileName);
  const tempPath = `${filePath}.tmp`;
  try {
    fs.mkdirSync(userDataDir, { recursive: true });
    fs.writeFileSync(tempPath, JSON.stringify(data, null, 2), 'utf8');
    fs.renameSync(tempPath, filePath);
  } catch (error) {
    console.error(`[store] Could not save ${fileName}.`, error);
    try {
      fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
    } catch {
      // Nothing else to do.
    }
  }
}

export function loadConfig(userDataDir: string): PersistedConfig {
  const raw = readJsonFile<unknown>(userDataDir, 'config.json', null);
  return sanitizeConfig(raw, defaultConfig());
}

export function saveConfig(userDataDir: string, config: PersistedConfig): void {
  writeJsonFile(userDataDir, 'config.json', config);
}

export function exportConfigText(config: PersistedConfig): string {
  return JSON.stringify(
    {
      app: 'Rift',
      version: 2,
      theme: config.theme,
      audio: config.audio,
      ai: config.ai,
      privacy: config.privacy,
      techy: config.techy,
      flags: config.flags,
      network: config.network,
      identity: config.identity,
      injections: config.injections,
      ui: config.ui,
      shortcuts: config.shortcuts,
      extensions: config.extensions
    },
    null,
    2
  );
}
