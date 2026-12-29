import {
  app,
  BrowserWindow,
  WebContentsView,
  dialog,
  ipcMain,
  Menu,
  nativeImage,
  nativeTheme,
  net,
  protocol,
  screen,
  session,
  shell
} from 'electron';
import type { DownloadItem, Session, WebContents } from 'electron';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  DEFAULT_AI,
  DEFAULT_AUDIO,
  DEFAULT_FLAGS,
  DEFAULT_IDENTITY,
  DEFAULT_NETWORK,
  DEFAULT_PRIVACY,
  DEFAULT_SYSTEM_STATS,
  DEFAULT_TECHY,
  DEFAULT_UI,
  FREELLM_BASE_URL,
  ISLAND_COLORS,
  NEW_TAB_ROUTE,
  ROUTE_META,
  normalizeRiftRoute
} from '../shared/contract';
import type {
  AIChatRequest,
  AIContext,
  AIStreamEvent,
  Bookmark,
  BookmarkInput,
  DownloadRecord,
  ExtensionActionResult,
  ExtensionInfo,
  HistoryEntry,
  InjectionRule,
  LayoutBounds,
  NetworkEntry,
  OpenResult,
  ProcessInfo,
  PublisherCreateResult,
  PublisherPackageResult,
  PublisherValidation,
  RiftState,
  ShortcutMap,
  StateResetSection,
  SystemStats,
  TabCreateOptions,
  TabIsland,
  TabModel,
  TabsState,
  UiCommand,
  UrlScanResult
} from '../shared/contract';
import {
  DEFAULT_CUSTOM_THEME,
  DEFAULT_THEME,
  THEME_PRESETS
} from '../shared/themes';
import { DEFAULT_SHORTCUTS } from '../shared/shortcuts';
import { normalizeInput } from '../shared/navigation';
import { acceleratorMatches, parseAccelerator, SHORTCUT_DEFINITIONS } from '../shared/shortcuts';
import type { ShortcutAction } from '../shared/shortcuts';
import { createAiService } from './ai';
import { isBlockedRequest, isLocalHostname, stripTrackingParams, upgradeToHttps } from './blocker';
import {
  createPublisherProject,
  listPublisherTemplates,
  packagePublisherExtension,
  savePublisherProject,
  validateFiles
} from './publisher';
import {
  defaultConfig,
  exportConfigText,
  loadConfig,
  readJsonFile,
  sanitizeAI,
  sanitizeAudio,
  sanitizeConfig,
  sanitizeExtensions,
  sanitizeFlags,
  sanitizeIdentity,
  sanitizeInjections,
  sanitizeNetwork,
  sanitizePrivacy,
  sanitizeShortcuts,
  sanitizeTechy,
  sanitizeTheme,
  sanitizeUi,
  saveConfig,
  writeJsonFile
} from './store';
import type { PersistedConfig, StoredExtension } from './store';

// ---------------------------------------------------------------------------
// Privileged scheme and launch switches
// ---------------------------------------------------------------------------

protocol.registerSchemesAsPrivileged([
  {
    scheme: 'rift',
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true,
      stream: true
    }
  }
]);

const USER_DATA = app.getPath('userData');
let config: PersistedConfig = loadConfig(USER_DATA);

function hardenConfig(): void {
  config.techy.cloaked = false;
  config.ui.aiOpen = false;
  config.ai.baseUrl = FREELLM_BASE_URL;
}

function applyLaunchSwitches(): void {
  const flags = config.flags;
  const techy = config.techy;
  const features = [flags.enableFeatures];
  if (flags.forceDarkMode) features.push('WebContentsForceDark');
  if (flags.enableZeroCopy) features.push('CanvasOopRasterization');
  const enableList = features.map((item) => item.trim()).filter(Boolean).join(',');
  if (enableList) app.commandLine.appendSwitch('enable-features', enableList);
  if (flags.disableFeatures.trim()) app.commandLine.appendSwitch('disable-features', flags.disableFeatures.trim());
  if (flags.ignoreGpuBlocklist) app.commandLine.appendSwitch('ignore-gpu-blocklist');
  if (flags.forceDarkMode) app.commandLine.appendSwitch('force-dark-mode');
  if (flags.enableZeroCopy) app.commandLine.appendSwitch('enable-zero-copy');
  if (flags.enableQuic) app.commandLine.appendSwitch('enable-quic');
  if (flags.enableParallelDownloading) app.commandLine.appendSwitch('enable-parallel-downloading');
  if (flags.disableBackgroundTimerThrottling) app.commandLine.appendSwitch('disable-background-timer-throttling');

  const jsFlags: string[] = [];
  if (flags.jsFlags.trim()) jsFlags.push(flags.jsFlags.trim());
  if (techy.v8HeapMb > 0) jsFlags.push(`--max-old-space-size=${Math.round(techy.v8HeapMb)}`);
  if (jsFlags.length > 0) app.commandLine.appendSwitch('js-flags', jsFlags.join(' '));

  if (!techy.hardwareAcceleration) app.disableHardwareAcceleration();
  if (!techy.gpuRasterization) app.commandLine.appendSwitch('disable-gpu-rasterization');

  if (config.privacy.webrtcProtection) {
    app.commandLine.appendSwitch('force-webrtc-ip-handling-policy', 'disable_non_proxied_udp');
  }

  const network = config.network;
  if (network.proxyMode === 'direct') {
    app.commandLine.appendSwitch('no-proxy-server');
  } else if (network.proxyMode === 'http' && network.proxyUrl) {
    app.commandLine.appendSwitch('proxy-server', network.proxyUrl);
    app.commandLine.appendSwitch('proxy-bypass-list', '127.0.0.1;localhost;[::1]');
  } else if (network.proxyMode === 'socks5' && network.proxyUrl) {
    app.commandLine.appendSwitch('proxy-server', `socks5://${network.proxyUrl.replace(/^socks5?:\/\//i, '')}`);
    app.commandLine.appendSwitch('proxy-bypass-list', '127.0.0.1;localhost;[::1]');
  }
  if (network.dohUrl.trim() && /^https:\/\//i.test(network.dohUrl.trim())) {
    app.commandLine.appendSwitch('dns-over-https-templates', network.dohUrl.trim());
  }

  for (const rawLine of techy.customFlags.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line.startsWith('-')) continue;
    const stripped = line.replace(/^--?/, '');
    const index = stripped.indexOf('=');
    if (index > 0) {
      app.commandLine.appendSwitch(stripped.slice(0, index), stripped.slice(index + 1));
    } else if (stripped) {
      app.commandLine.appendSwitch(stripped);
    }
  }
}

hardenConfig();
applyLaunchSwitches();

if (!app.requestSingleInstanceLock()) {
  app.quit();
}

// ---------------------------------------------------------------------------
// Runtime state
// ---------------------------------------------------------------------------

interface TabRecord {
  model: TabModel;
  view: WebContentsView | null;
  wcId: number | null;
}

const tabs: TabRecord[] = [];
let activeTabId: string | null = null;
let islands: TabIsland[] = [];
let splitTabId: string | null = null;
let closedStack: Array<{ url: string; title: string; favicon: string; pinned: boolean; islandId: string | null }> = [];

let mainWindow: BrowserWindow | null = null;
let shellReady = false;
let tabSession: Session;
let extensionPopup: BrowserWindow | null = null;
let layoutPrimary: LayoutBounds = { x: 0, y: 0, width: 0, height: 0 };
let layoutSecondary: LayoutBounds | null = null;
let overlayOpen = false;
let shortcutsSuppressed = false;
let systemStats: SystemStats = { ...DEFAULT_SYSTEM_STATS, cpuHistory: [], ramHistory: [] };
let statsTimer: NodeJS.Timeout | null = null;
let saveTimer: NodeJS.Timeout | null = null;
let networkEntries: NetworkEntry[] = [];
let downloads: DownloadRecord[] = [];
const activeDownloads = new Map<string, DownloadItem>();
let bookmarks: Bookmark[] = readJsonFile<Bookmark[]>(USER_DATA, 'bookmarks.json', []);
let history: HistoryEntry[] = readJsonFile<HistoryEntry[]>(USER_DATA, 'history.json', []);
let extensions: ExtensionInfo[] = [];
const tlsByUrl = new Map<string, { protocol: string; cipher: string }>();
const networkDrafts = new Map<string, { tabId: number; url: string; method: string; resourceType: string; startedAt: number }>();

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

let idCounter = 0;
function newId(prefix: string): string {
  idCounter += 1;
  return `${prefix}-${Date.now().toString(36)}-${idCounter.toString(36)}`;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isExternalUrl(url: string): boolean {
  return /^https?:\/\//i.test(url);
}

function isExtensionUrl(url: string): boolean {
  return /^chrome-extension:\/\//i.test(url);
}

function isInternalRoute(url: string): boolean {
  return normalizeRiftRoute(url) !== null;
}

function safeStore<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function hardenForSave(): PersistedConfig {
  const copy = safeStore(config);
  copy.techy.cloaked = false;
  copy.ui.aiOpen = false;
  copy.ai.baseUrl = FREELLM_BASE_URL;
  return copy;
}

function scheduleSave(): void {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    saveTimer = null;
    try {
      saveConfig(USER_DATA, hardenForSave());
    } catch (error) {
      console.error('[rift] Could not save config.', error);
    }
  }, 250);
}

function snapshot(): RiftState {
  return {
    tabs: tabsState(),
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
    extensions,
    system: systemStats
  };
}

function tabsState(): TabsState {
  return {
    tabs: tabs.map((tab) => ({ ...tab.model })),
    activeTabId,
    islands: islands.map((island) => ({ ...island, tabIds: [...island.tabIds] })),
    splitTabId
  };
}

function sendToShell(channel: string, payload?: unknown): void {
  if (!mainWindow || mainWindow.isDestroyed() || !shellReady) return;
  try {
    if (payload === undefined) mainWindow.webContents.send(channel);
    else mainWindow.webContents.send(channel, payload);
  } catch {
    // Ignore sends to a closing shell.
  }
}

function broadcast(): void {
  const state = snapshot();
  sendToShell('state:updated', state);
  sendToShell('tabs:state', state.tabs);
  sendToShell('system:stats', systemStats);
}

function commit(): void {
  scheduleSave();
  broadcast();
}

function cancelAllShortcuts(): void {
  if (shortcutsSuppressed) return;
  for (const action of Object.keys(config.shortcuts) as ShortcutAction[]) {
    if (action === 'panic') continue;
    try {
      globalShortcut_unregisterAction(action);
    } catch {
      // Ignore.
    }
  }
}

const registeredAccelerators: string[] = [];
let registeredPanicAccelerators: string[] = [];

function toElectronAccelerator(binding: string): string | null {
  const parsed = parseAccelerator(binding);
  if (!parsed) return null;
  const parts: string[] = [];
  if (parsed.ctrl) parts.push('CommandOrControl');
  if (parsed.alt) parts.push('Alt');
  if (parsed.shift) parts.push('Shift');
  if (parsed.meta) parts.push('Super');
  let key = parsed.key;
  const map: Record<string, string> = {
    Escape: 'Escape',
    Left: 'Left',
    Right: 'Right',
    Up: 'Up',
    Down: 'Down',
    Enter: 'Enter',
    Space: 'Space',
    Tab: 'Tab',
    Delete: 'Delete',
    Backspace: 'Backspace',
    '+': 'Plus'
  };
  if (map[key]) key = map[key];
  if (key === ',') key = ',';
  parts.push(key);
  return parts.join('+');
}

function unregisterShortcuts(): void {
  for (const accelerator of registeredAccelerators) {
    try {
      globalShortcutUnregister(accelerator);
    } catch {
      // Ignore.
    }
  }
  registeredAccelerators.length = 0;
  for (const accelerator of registeredPanicAccelerators) {
    try {
      globalShortcutUnregister(accelerator);
    } catch {
      // Ignore.
    }
  }
  registeredPanicAccelerators.length = 0;
}

function registerShortcuts(): void {
  unregisterShortcuts();
  if (shortcutsSuppressed) return;
  for (const definition of SHORTCUT_DEFINITIONS) {
    const binding = config.shortcuts[definition.action] || definition.defaultBinding;
    const candidates = binding.split(',');
    for (const candidate of candidates) {
      const accelerator = toElectronAccelerator(candidate.trim());
      if (!accelerator) continue;
      try {
        const ok = globalShortcutRegister(accelerator, () => {
          void runShortcutAction(definition.action);
        });
        if (!ok) continue;
        if (definition.action === 'panic') registeredPanicAccelerators.push(accelerator);
        else registeredAccelerators.push(accelerator);
      } catch {
        // Some key combinations are not valid global accelerators. Skip them.
      }
    }
  }
}

// The real Electron functions are injected lazily so the module can reference them before import aliasing.
function globalShortcutRegister(accelerator: string, callback: () => void): boolean {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  return (require('electron') as typeof import('electron')).globalShortcut.register(accelerator, callback);
}

function globalShortcutUnregister(accelerator: string): void {
  (require('electron') as typeof import('electron')).globalShortcut.unregister(accelerator);
}

function globalShortcut_unregisterAction(action: ShortcutAction): void {
  const binding = config.shortcuts[action] || '';
  for (const candidate of binding.split(',')) {
    const accelerator = toElectronAccelerator(candidate.trim());
    if (accelerator) {
      const index = registeredAccelerators.indexOf(accelerator);
      if (index >= 0) registeredAccelerators.splice(index, 1);
      try {
        globalShortcutUnregister(accelerator);
      } catch {
        // Ignore.
      }
    }
  }
}

async function runShortcutAction(action: ShortcutAction): Promise<void> {
  try {
    switch (action) {
      case 'newTab': {
        const id = createTab(NEW_TAB_ROUTE, { activate: true });
        if (id) sendCommand('focus-omnibox');
        break;
      }
      case 'closeTab':
        if (activeTabId) closeTab(activeTabId);
        break;
      case 'reopenTab':
        reopenClosedTab();
        break;
      case 'nextTab':
      case 'prevTab':
        cycleTab(action === 'nextTab' ? 1 : -1);
        break;
      case 'focusOmnibox':
        sendCommand('focus-omnibox');
        break;
      case 'reload': {
        const tab = activeTab();
        if (tab && !tab.model.isInternal && tab.view) tab.view.webContents.reload();
        break;
      }
      case 'back': {
        const tab = activeTab();
        if (tab?.view && tab.view.webContents.navigationHistory.canGoBack()) tab.view.webContents.navigationHistory.goBack();
        break;
      }
      case 'forward': {
        const tab = activeTab();
        if (tab?.view && tab.view.webContents.navigationHistory.canGoForward()) tab.view.webContents.navigationHistory.goForward();
        break;
      }
      case 'toggleSidebar':
        void updateUi({ sidebarOpen: !config.ui.sidebarOpen });
        break;
      case 'toggleTheme': {
        const resolved = resolveModeNow();
        void updateTheme({ mode: resolved === 'dark' ? 'light' : 'dark' });
        break;
      }
      case 'toggleTechy':
        void updateTechy({ techyMode: !config.techy.techyMode });
        break;
      case 'toggleSplit': {
        if (splitTabId) {
          splitTabId = null;
          applyLayout();
          broadcast();
        } else {
          const other = tabs.find((tab) => tab.model.id !== activeTabId);
          if (other) {
            splitTabId = other.model.id;
            applyLayout();
            broadcast();
          }
        }
        break;
      }
      case 'newIsland':
        if (activeTabId) toggleIslandForTab(activeTabId);
        break;
      case 'toggleAi':
        void updateUi({ aiOpen: !config.ui.aiOpen });
        break;
      case 'summarizePage':
        config.ui.aiOpen = true;
        commit();
        sendCommand('summarize-page');
        break;
      case 'downloads':
        sendCommand('toggle-downloads');
        break;
      case 'history':
        createTab('rift://history', { activate: true });
        break;
      case 'settings':
        createTab('rift://settings', { activate: true });
        break;
      case 'taskManager':
        createTab('rift://processes', { activate: true });
        break;
      case 'devtools':
        openDevTools();
        break;
      case 'gameMode':
        void updateTechy({ gameMode: !config.techy.gameMode });
        break;
      case 'panic':
        toggleCloak();
        break;
      default:
        break;
    }
  } catch (error) {
    console.error('[rift] shortcut failed', action, error);
  }
}

function sendCommand(command: UiCommand): void {
  sendToShell('ui:command', command);
}

function resolveModeNow(): 'dark' | 'light' {
  if (config.theme.mode === 'system') return nativeTheme.shouldUseDarkColors ? 'dark' : 'light';
  return config.theme.mode;
}

function toggleCloak(): void {
  config.techy.cloaked = !config.techy.cloaked;
  applyLayout();
  commit();
}

// ---------------------------------------------------------------------------
// Tab helpers
// ---------------------------------------------------------------------------

function findTab(id: string | null | undefined): TabRecord | null {
  if (!id) return null;
  return tabs.find((tab) => tab.model.id === id) ?? null;
}

function activeTab(): TabRecord | null {
  return findTab(activeTabId);
}

function baseTabModel(id: string, url: string, options: TabCreateOptions): TabModel {
  const internal = isInternalRoute(url);
  const route = internal ? normalizeRiftRoute(url) ?? NEW_TAB_ROUTE : null;
  const isNewTab = route === NEW_TAB_ROUTE;
  return {
    id,
    title: internal && route ? ROUTE_META[route].title : 'New tab',
    url: internal && route ? route : url,
    favicon: '',
    loading: !internal,
    canGoBack: false,
    canGoForward: false,
    pinned: Boolean(options.pinned),
    audible: false,
    muted: false,
    isInternal: internal,
    isNewTab,
    islandId: options.islandId ?? null,
    error: null,
    pid: 0,
    memoryMb: 0,
    jsHeapMb: 0,
    cpuPercent: 0,
    fps: 0,
    tlsVersion: '',
    tlsCipher: '',
    dormant: false
  };
}

function findTabByWebContents(wc: WebContents): TabRecord | null {
  return tabs.find((tab) => tab.view && tab.view.webContents === wc) ?? null;
}

function tabIdentityArgs(): string[] {
  const identity = config.identity;
  const payload = {
    platform: identity.platform || undefined,
    hardwareConcurrency: identity.hardwareConcurrency || undefined,
    timezone: identity.timezone || undefined,
    locale: identity.locale || undefined,
    userAgent: identity.userAgent || undefined,
    noise: config.privacy.fingerprintNoise,
    seed: 2654435761
  };
  return [`--rift-overrides=${encodeURIComponent(JSON.stringify(payload))}`];
}

function hideAllViews(): void {
  for (const tab of tabs) {
    if (!tab.view) continue;
    try {
      tab.view.setVisible(false);
    } catch {
      // Ignore.
    }
  }
}

function applyLayout(): void {
  const cloak = Boolean(config.techy.cloaked);
  const active = activeTab();
  for (const tab of tabs) {
    if (!tab.view) continue;
    const isPrimary = Boolean(active && tab.model.id === active.model.id);
    const isSecondary = Boolean(splitTabId && tab.model.id === splitTabId && tab.model.id !== active?.model.id);
    let show = !cloak && !overlayOpen && (isPrimary || (isSecondary && layoutSecondary !== null));
    if (active && active.model.isInternal && !splitTabId) show = false;
    try {
      if (!show) {
        tab.view.setVisible(false);
        continue;
      }
      const bounds = isPrimary ? layoutPrimary : layoutSecondary;
      if (!bounds || bounds.width < 2 || bounds.height < 2) {
        tab.view.setVisible(false);
        continue;
      }
      tab.view.setBounds({
        x: Math.round(bounds.x),
        y: Math.round(bounds.y),
        width: Math.round(bounds.width),
        height: Math.round(bounds.height)
      });
      tab.view.setVisible(true);
    } catch {
      // Ignore a view that is being destroyed.
    }
  }
}

function destroyView(tab: TabRecord, dormant: boolean): void {
  if (!tab.view) return;
  const view = tab.view;
  tab.view = null;
  tab.wcId = null;
  try {
    if (mainWindow && !mainWindow.isDestroyed()) mainWindow.contentView.removeChildView(view);
  } catch {
    // Ignore.
  }
  try {
    view.webContents.close();
  } catch {
    // Ignore.
  }
  tab.model.dormant = dormant;
  tab.model.audible = false;
  tab.model.pid = 0;
  tab.model.memoryMb = 0;
  tab.model.jsHeapMb = 0;
  tab.model.cpuPercent = 0;
  tab.model.fps = 0;
}

function scanExtensionPopupBounds(): LayoutBounds {
  return { x: 0, y: 0, width: 0, height: 0 };
}
void scanExtensionPopupBounds;

function addNetworkEntry(entry: NetworkEntry): void {
  const index = networkEntries.findIndex((item) => item.id === entry.id);
  if (index >= 0) networkEntries[index] = entry;
  else networkEntries.push(entry);
  if (networkEntries.length > 600) networkEntries.splice(0, networkEntries.length - 600);
  sendToShell('network:entry', entry);
}

function hostMatchesDomain(host: string, domain: string): boolean {
  const clean = domain.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
  if (!clean) return false;
  if (clean === '*') return true;
  return host === clean || host.endsWith(`.${clean}`);
}

function applyInjections(wc: WebContents, url: string): void {
  if (!isExternalUrl(url)) return;
  let host = '';
  try {
    host = new URL(url).hostname.toLowerCase();
  } catch {
    return;
  }
  for (const rule of config.injections) {
    if (!rule.enabled || !hostMatchesDomain(host, rule.domain)) continue;
    if (rule.css.trim()) {
      wc.insertCSS(rule.css).catch(() => undefined);
    }
    if (rule.js.trim()) {
      const wrapped = `(function(){try{\n${rule.js}\n}catch(error){console.error('[Rift script]', error);}})();`;
      wc.executeJavaScript(wrapped, true).catch(() => undefined);
    }
  }
}

function ensureView(tab: TabRecord): WebContentsView | null {
  if (tab.view) return tab.view;
  if (!mainWindow || tab.model.isInternal) return null;
  const preload = path.join(__dirname, '../preload/tab-preload.js');
  const view = new WebContentsView({
    webPreferences: {
      session: tabSession,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      webSecurity: true,
      preload,
      additionalArguments: tabIdentityArgs()
    }
  });
  tab.view = view;
  tab.wcId = view.webContents.id;
  tab.model.dormant = false;
  const wc = view.webContents;
  try {
    view.setBackgroundColor('#00000000');
  } catch {
    // Ignore.
  }
  try {
    mainWindow.contentView.addChildView(view);
    view.setVisible(false);
  } catch {
    // Ignore.
  }

  wc.on('page-title-updated', (_event, title) => {
    if (title) tab.model.title = title;
    scheduleMetricsSoon();
  });
  wc.on('page-favicon-updated', (_event, favicons) => {
    const icon = favicons.find((item) => typeof item === 'string' && item.length > 0);
    if (icon) tab.model.favicon = icon;
  });
  wc.on('did-start-loading', () => {
    tab.model.loading = true;
    tab.model.error = null;
    broadcast();
  });
  wc.on('did-stop-loading', () => {
    tab.model.loading = false;
    tab.model.canGoBack = wc.navigationHistory.canGoBack();
    tab.model.canGoForward = wc.navigationHistory.canGoForward();
    broadcast();
  });
  wc.on('did-start-navigation', (_event, url, isInPlace, isMainFrame) => {
    if (!isMainFrame || isInPlace) return;
    if (isExternalUrl(url) || isExtensionUrl(url)) {
      tab.model.url = url;
      tab.model.isInternal = false;
      tab.model.isNewTab = false;
      tab.model.error = null;
      tab.model.tlsVersion = '';
      tab.model.tlsCipher = '';
      tab.model.canGoBack = wc.navigationHistory.canGoBack();
      tab.model.canGoForward = wc.navigationHistory.canGoForward();
      broadcast();
    }
  });
  wc.on('did-navigate', (_event, url) => {
    if (!isExternalUrl(url) && !isExtensionUrl(url)) return;
    tab.model.url = url;
    tab.model.canGoBack = wc.navigationHistory.canGoBack();
    tab.model.canGoForward = wc.navigationHistory.canGoForward();
    tab.model.error = null;
    const tls = tlsByUrl.get(url);
    if (tls) {
      tab.model.tlsVersion = tls.protocol;
      tab.model.tlsCipher = tls.cipher;
    }
    if (isExternalUrl(url)) addHistory(url, tab.model.title);
    broadcast();
  });
  wc.on('did-navigate-in-page', (_event, url, isMainFrame) => {
    if (!isMainFrame) return;
    if (isExternalUrl(url)) {
      tab.model.url = url;
      tab.model.canGoBack = wc.navigationHistory.canGoBack();
      tab.model.canGoForward = wc.navigationHistory.canGoForward();
      broadcast();
    }
  });
  wc.on('did-fail-load', (_event, errorCode, errorDescription, validatedURL, isMainFrame) => {
    if (!isMainFrame) return;
    if (errorCode === -3) return;
    tab.model.loading = false;
    tab.model.error = `${errorDescription || 'This page could not load.'} (${errorCode})`;
    if (validatedURL && isExternalUrl(validatedURL)) tab.model.url = validatedURL;
    broadcast();
  });
  (wc as unknown as { on: (event: string, listener: (event: unknown, state: { audible: boolean }) => void) => void }).on('audio-state-changed', (_event, state) => {
    tab.model.audible = Boolean(state.audible);
    broadcast();
  });
  wc.on('dom-ready', () => {
    applyInjections(wc, wc.getURL());
  });
  wc.on('did-finish-load', () => {
    tab.model.loading = false;
    broadcast();
  });
  wc.on('render-process-gone', (_event, details) => {
    tab.model.loading = false;
    tab.model.error = `The page process stopped (${details.reason}). Reload the tab to try again.`;
    broadcast();
  });
  wc.on('before-input-event', (event, input) => {
    if (!config.techy.cloaked) return;
    const key = (input.key || '').toLowerCase();
    if (key === 'escape' || key === 'f9' || (input.alt && key === 'x')) {
      event.preventDefault();
      toggleCloak();
    }
  });
  wc.on('context-menu', (_event, params) => {
    const linkUrl = params.linkURL;
    const items: Array<{ label?: string; click?: () => void; type?: 'separator' }> = [];
    if (linkUrl && isExternalUrl(linkUrl)) {
      items.push({ label: 'Open link in new tab', click: () => createTab(linkUrl, { activate: false }) });
      items.push({ label: 'Copy link address', click: () => writeClipboard(linkUrl) });
      items.push({
        label: 'Scan link with Rift AI',
        click: () => {
          config.ui.aiOpen = true;
          commit();
          sendToShell('ai:scan-request', linkUrl);
        }
      });
      items.push({ type: 'separator' });
    }
    if (params.isEditable) {
      items.push({ label: 'Cut', role: undefined, click: () => wc.cut() } as never);
      items.push({ label: 'Copy', click: () => wc.copy() } as never);
      items.push({ label: 'Paste', click: () => wc.paste() } as never);
      items.push({ type: 'separator' });
    } else if (params.selectionText) {
      items.push({ label: 'Copy', click: () => wc.copy() });
      items.push({ type: 'separator' });
    }
    items.push({ label: 'Back', click: () => wc.navigationHistory.canGoBack() && wc.navigationHistory.goBack() });
    items.push({ label: 'Forward', click: () => wc.navigationHistory.canGoForward() && wc.navigationHistory.goForward() });
    items.push({ label: 'Reload', click: () => wc.reload() });
    items.push({ type: 'separator' });
    items.push({
      label: 'Ask Rift AI about this page',
      click: () => {
        config.ui.aiOpen = true;
        commit();
        sendCommand('summarize-page');
      }
    });
    const menu = Menu.buildFromTemplate(
      items.map((item) =>
        item.type === 'separator'
          ? { type: 'separator' as const }
          : { label: item.label, click: item.click }
      )
    );
    if (mainWindow) menu.popup({ window: mainWindow });
    else menu.popup();
  });

  wc.on('will-prevent-unload', (event) => {
    event.preventDefault();
  });

  const setWindowOpenHandler: Parameters<WebContents['setWindowOpenHandler']>[0] = (details) => {
    const url = details.url;
    if (isExternalUrl(url) || isExtensionUrl(url) || isInternalRoute(url)) {
      const background = details.disposition === 'background-tab';
      createTab(url, { activate: !background });
    }
    return { action: 'deny' };
  };
  wc.setWindowOpenHandler(setWindowOpenHandler);

  // Capture TLS details from the Chromium network stack when available.
  try {
    wc.debugger.attach('1.3');
    void wc.debugger.sendCommand('Network.enable').catch(() => undefined);
    wc.debugger.on('message', (_event, method, params) => {
      if (method !== 'Network.responseReceived') return;
      const response = (params as { response?: { url?: string; securityDetails?: { protocol?: string; cipher?: string } } }).response;
      const security = response?.securityDetails;
      if (!response?.url || !security?.protocol) return;
      const info = { protocol: security.protocol, cipher: security.cipher || '' };
      tlsByUrl.set(response.url, info);
      for (const entry of networkEntries) {
        if (entry.url === response.url && !entry.tlsVersion) {
          entry.tlsVersion = info.protocol;
          entry.cipher = info.cipher;
          sendToShell('network:entry', { ...entry });
        }
      }
      if (tab.model.url === response.url) {
        tab.model.tlsVersion = info.protocol;
        tab.model.tlsCipher = info.cipher;
      }
    });
    wc.on('devtools-opened', () => {
      try {
        wc.debugger.detach();
      } catch {
        // Ignore.
      }
    });
  } catch {
    // Another debugger is attached or the target does not allow it. TLS stays unknown.
  }

  return view;
}

function writeClipboard(text: string): void {
  try {
    // Lazy require avoids a hard dependency at module load in tests.
    (require('electron') as typeof import('electron')).clipboard.writeText(text);
  } catch {
    // Ignore.
  }
}

function loadExternal(tab: TabRecord, url: string): void {
  const view = ensureView(tab);
  if (!view) return;
  tab.model.isInternal = false;
  tab.model.isNewTab = false;
  tab.model.url = url;
  tab.model.loading = true;
  tab.model.error = null;
  tab.model.dormant = false;
  view.setVisible(false);
  view.webContents.loadURL(url).catch(() => undefined);
}

function navigateTab(tab: TabRecord, rawInput: string): void {
  const input = String(rawInput ?? '').trim();
  if (!input) {
    tab.model.url = NEW_TAB_ROUTE;
    tab.model.isInternal = true;
    tab.model.isNewTab = true;
    tab.model.title = ROUTE_META[NEW_TAB_ROUTE].title;
    tab.model.error = null;
    if (tab.view) destroyView(tab, false);
    tab.model.canGoBack = false;
    tab.model.canGoForward = false;
    return;
  }

  if (isExtensionUrl(input)) {
    loadExternal(tab, input);
    return;
  }

  const route = normalizeRiftRoute(input);
  if (route) {
    tab.model.url = route;
    tab.model.isInternal = true;
    tab.model.isNewTab = route === NEW_TAB_ROUTE;
    tab.model.title = ROUTE_META[route].title;
    tab.model.favicon = '';
    tab.model.error = null;
    tab.model.loading = false;
    tab.model.canGoBack = false;
    tab.model.canGoForward = false;
    tab.model.tlsVersion = '';
    tab.model.tlsCipher = '';
    if (tab.view) destroyView(tab, false);
    tab.model.dormant = false;
    return;
  }

  let target = input;
  if (/^about:newtab$/i.test(input) || /^rift:\/\/new-?tab$/i.test(input)) {
    target = NEW_TAB_ROUTE;
    navigateTab(tab, target);
    return;
  }
  const normalized = normalizeInput(input, config.ui.searchEngine);
  loadExternal(tab, normalized);
}

function createTab(url?: string, options: TabCreateOptions = {}): string {
  const id = newId('tab');
  const target = (url ?? '').trim() || NEW_TAB_ROUTE;
  const model = baseTabModel(id, isInternalRoute(target) ? normalizeRiftRoute(target) ?? NEW_TAB_ROUTE : target, options);
  if (target === NEW_TAB_ROUTE || isInternalRoute(target)) {
    const route = normalizeRiftRoute(target) ?? NEW_TAB_ROUTE;
    model.url = route;
    model.isInternal = true;
    model.isNewTab = route === NEW_TAB_ROUTE;
    model.title = ROUTE_META[route].title;
    model.loading = false;
  }
  const tab: TabRecord = { model, view: null, wcId: null };
  tabs.push(tab);
  if (options.islandId) {
    const island = islands.find((item) => item.id === options.islandId);
    if (island && !island.tabIds.includes(id)) island.tabIds.push(id);
    else tab.model.islandId = null;
  }
  if (model.pinned) {
    const pinnedCount = tabs.filter((item) => item.model.pinned).length;
    if (pinnedCount > 0) {
      tabs.splice(tabs.length - 1, 1);
      tabs.splice(pinnedCount - 1, 0, tab);
    }
  }
  if (!model.isInternal) loadExternal(tab, model.url);
  if (options.activate !== false) {
    activeTabId = id;
    applyLayout();
  }
  if (config.techy.gameMode) hibernateBackgroundTabs();
  commit();
  return id;
}

function activateTab(id: string): void {
  const tab = findTab(id);
  if (!tab) return;
  if (activeTabId === id) return;
  if (splitTabId === id) splitTabId = null;
  activeTabId = id;
  if (!tab.model.isInternal && !tab.view && tab.model.dormant) {
    loadExternal(tab, tab.model.url);
  } else if (!tab.model.isInternal && !tab.view) {
    loadExternal(tab, tab.model.url);
  }
  if (config.techy.gameMode) hibernateBackgroundTabs();
  applyLayout();
  broadcast();
  void refreshMetrics();
}

function closeTab(id: string): void {
  const index = tabs.findIndex((tab) => tab.model.id === id);
  if (index < 0) return;
  const tab = tabs[index];
  if (!tab.model.isInternal && tab.model.url) {
    closedStack.push({
      url: tab.model.isInternal ? tab.model.url : tab.model.url,
      title: tab.model.title,
      favicon: tab.model.favicon,
      pinned: tab.model.pinned,
      islandId: tab.model.islandId
    });
    if (closedStack.length > 25) closedStack = closedStack.slice(-25);
  }
  destroyView(tab, false);
  if (tab.model.islandId) {
    const island = islands.find((item) => item.id === tab.model.islandId);
    if (island) {
      island.tabIds = island.tabIds.filter((item) => item !== id);
      if (island.tabIds.length === 0) islands = islands.filter((item) => item.id !== island.id);
    }
  }
  tabs.splice(index, 1);
  if (splitTabId === id) splitTabId = null;
  if (activeTabId === id) {
    const next = tabs[index] ?? tabs[index - 1] ?? tabs[0] ?? null;
    activeTabId = next ? next.model.id : null;
    if (next && !next.model.isInternal && !next.view) loadExternal(next, next.model.url);
  }
  if (tabs.length === 0) {
    createTab(NEW_TAB_ROUTE, { activate: true });
    return;
  }
  applyLayout();
  broadcast();
}

function reopenClosedTab(): void {
  const item = closedStack.pop();
  if (!item) return;
  createTab(item.url, { activate: true, pinned: item.pinned, islandId: item.islandId });
}

function cycleTab(direction: number): void {
  if (tabs.length < 2) return;
  const index = tabs.findIndex((tab) => tab.model.id === activeTabId);
  const nextIndex = (index + direction + tabs.length) % tabs.length;
  activateTab(tabs[nextIndex].model.id);
}

function hibernateBackgroundTabs(): void {
  if (!config.techy.gameMode) return;
  for (const tab of tabs) {
    if (tab.model.id === activeTabId || tab.model.id === splitTabId) continue;
    if (tab.model.isInternal || !tab.view) continue;
    destroyView(tab, true);
  }
  applyLayout();
}

function toggleIslandForTab(tabId: string): string | null {
  const tab = findTab(tabId);
  if (!tab) return null;
  if (tab.model.islandId) {
    assignIsland(tabId, null);
    return null;
  }
  return createIsland(tabId);
}

function createIsland(tabId: string | null, name?: string, color?: string): string {
  const id = newId('island');
  const usedColors = new Set(islands.map((item) => item.color));
  const nextColor = color || ISLAND_COLORS.find((item) => !usedColors.has(item)) || ISLAND_COLORS[islands.length % ISLAND_COLORS.length];
  const island: TabIsland = {
    id,
    name: (name ?? '').trim() || `Island ${islands.length + 1}`,
    color: nextColor,
    tabIds: [],
    collapsed: false,
    createdAt: Date.now()
  };
  islands.push(island);
  if (tabId) {
    const tab = findTab(tabId);
    if (tab) {
      if (tab.model.islandId) {
        const previous = islands.find((item) => item.id === tab.model.islandId);
        if (previous) previous.tabIds = previous.tabIds.filter((item) => item !== tabId);
      }
      tab.model.islandId = id;
      island.tabIds.push(tabId);
    }
  }
  broadcast();
  return id;
}

function assignIsland(tabId: string, islandId: string | null): void {
  const tab = findTab(tabId);
  if (!tab) return;
  if (tab.model.islandId) {
    const previous = islands.find((item) => item.id === tab.model.islandId);
    if (previous) {
      previous.tabIds = previous.tabIds.filter((item) => item !== tabId);
      if (previous.tabIds.length === 0) islands = islands.filter((item) => item.id !== previous.id);
    }
  }
  tab.model.islandId = null;
  if (islandId) {
    const target = islands.find((item) => item.id === islandId);
    if (target && !target.tabIds.includes(tabId)) {
      target.tabIds.push(tabId);
      tab.model.islandId = islandId;
    }
  }
  broadcast();
}

// ---------------------------------------------------------------------------
// Session hardening, network monitor, downloads
// ---------------------------------------------------------------------------

function configureSession(): void {
  tabSession = session.fromPartition('persist:rift');

  tabSession.setPermissionRequestHandler((wc, permission, callback, details) => {
    try {
      const origin = new URL(details.requestingUrl || wc.getURL()).origin;
      if (permission === 'fullscreen' || permission === 'clipboard-sanitized-write') {
        callback(true);
        return;
      }
      if (permission === 'media' && origin) {
        callback(true);
        return;
      }
      callback(false);
    } catch {
      callback(false);
    }
  });
  tabSession.setPermissionCheckHandler((_wc, permission) => {
    return permission === 'fullscreen' || permission === 'clipboard-sanitized-write' || permission === 'media';
  });

  tabSession.webRequest.onBeforeRequest((details: any, callback: any) => {
    try {
      const url = details.url;
      const resourceType = details.resourceType;
      if (!isExternalUrl(url) && !isExtensionUrl(url)) {
        callback({});
        return;
      }
      if (isExternalUrl(url)) {
        if (config.privacy.blockAds && isBlockedRequest(url, resourceType)) {
          const entry: NetworkEntry = {
            id: newId('net'),
            tabId: details.webContentsId ?? 0,
            url,
            method: details.method,
            resourceType,
            statusCode: 0,
            statusLine: 'blocked',
            mimeType: '',
            startedAt: Date.now(),
            durationMs: 0,
            fromCache: false,
            remoteIp: '',
            tlsVersion: '',
            cipher: '',
            requestHeaders: {},
            responseHeaders: {},
            blocked: true,
            blockedBy: 'Rift ad and tracker blocker'
          };
          addNetworkEntry(entry);
          callback({ cancel: true });
          return;
        }
        if (config.privacy.stripTrackingParams) {
          const cleaned = stripTrackingParams(url);
          if (cleaned !== url) {
            callback({ redirectURL: cleaned });
            return;
          }
        }
        if (config.privacy.httpsOnly && resourceType === 'mainFrame') {
          const upgraded = upgradeToHttps(url);
          if (upgraded && upgraded !== url) {
            callback({ redirectURL: upgraded });
            return;
          }
        }
      }
      networkDrafts.set(String(details.id), {
        tabId: details.webContentsId ?? 0,
        url,
        method: details.method,
        resourceType,
        startedAt: Date.now()
      });
      callback({});
    } catch {
      callback({});
    }
  });

  tabSession.webRequest.onBeforeSendHeaders((details: any, callback: any) => {
    try {
      const headers = { ...details.requestHeaders };
      const identity = config.identity;
      if (identity.userAgent.trim()) {
        for (const key of Object.keys(headers)) {
          if (key.toLowerCase() === 'user-agent') delete headers[key];
        }
        headers['User-Agent'] = identity.userAgent.trim();
      }
      if (identity.refererPolicy === 'no-referrer') {
        for (const key of Object.keys(headers)) {
          if (key.toLowerCase() === 'referer') delete headers[key];
        }
      } else if (identity.refererPolicy === 'origin') {
        try {
          const origin = `${new URL(details.url).protocol}//${new URL(details.url).host}`;
          for (const key of Object.keys(headers)) {
            if (key.toLowerCase() === 'referer') delete headers[key];
          }
          headers['Referer'] = `${origin}/`;
        } catch {
          // Ignore.
        }
      } else if (identity.refererPolicy === 'default') {
        for (const key of Object.keys(headers)) {
          if (key.toLowerCase() === 'referer') delete headers[key];
        }
      }
      for (const rule of config.network.customHeaders) {
        if (!rule.enabled || !rule.name.trim()) continue;
        for (const key of Object.keys(headers)) {
          if (key.toLowerCase() === rule.name.toLowerCase()) delete headers[key];
        }
        headers[rule.name] = rule.value;
      }
      const draft = networkDrafts.get(String(details.id));
      if (draft) {
        const stored: Record<string, string> = {};
        for (const [key, value] of Object.entries(headers)) {
          if (typeof value === 'string') stored[key] = value;
        }
        (draft as unknown as { requestHeaders?: Record<string, string> }).requestHeaders = stored;
      }
      callback({ requestHeaders: headers });
    } catch {
      callback({ requestHeaders: details.requestHeaders });
    }
  });

  tabSession.webRequest.onHeadersReceived((details: any, callback: any) => {
    try {
      const draft = networkDrafts.get(String(details.id));
      const responseHeaders: Record<string, string> = {};
      for (const [key, value] of Object.entries(details.responseHeaders ?? {})) {
        if (Array.isArray(value)) responseHeaders[key] = value.join(', ');
        else if (typeof value === 'string') responseHeaders[key] = value;
      }
      if (draft) {
        const statusLine = details.statusLine || `HTTP ${details.statusCode}`;
        const tls = tlsByUrl.get(draft.url);
        const entry: NetworkEntry = {
          id: String(details.id),
          tabId: draft.tabId,
          url: draft.url,
          method: draft.method,
          resourceType: draft.resourceType,
          statusCode: details.statusCode,
          statusLine,
          mimeType: responseHeaders['content-type'] || responseHeaders['Content-Type'] || '',
          startedAt: draft.startedAt,
          durationMs: Math.max(0, Date.now() - draft.startedAt),
          fromCache: Boolean(details.fromCache),
          remoteIp: details.ipAddress || '',
          tlsVersion: tls?.protocol || '',
          cipher: tls?.cipher || '',
          requestHeaders: (draft as unknown as { requestHeaders?: Record<string, string> }).requestHeaders ?? {},
          responseHeaders,
          blocked: false,
          blockedBy: ''
        };
        addNetworkEntry(entry);
      }
      const headers = { ...(details.responseHeaders ?? {}) };
      if (config.injections.some((rule) => rule.enabled && rule.domain.trim() === '*')) {
        // A wildcard rule is handled through CSS and JS injection only.
      }
      callback({ responseHeaders: headers });
    } catch {
      callback({});
    }
  });

  tabSession.webRequest.onCompleted((details: any) => {
    const existing = networkEntries.find((entry) => entry.id === String(details.id));
    if (existing) {
      const updated: NetworkEntry = {
        ...existing,
        statusCode: details.statusCode || existing.statusCode,
        durationMs: Math.max(0, Date.now() - existing.startedAt),
        fromCache: Boolean(details.fromCache),
        remoteIp: details.ipAddress || existing.remoteIp
      };
      addNetworkEntry(updated);
    }
    networkDrafts.delete(String(details.id));
  });

  tabSession.webRequest.onErrorOccurred((details: any) => {
    const draft = networkDrafts.get(String(details.id));
    if (draft) {
      addNetworkEntry({
        id: String(details.id),
        tabId: draft.tabId,
        url: draft.url,
        method: draft.method,
        resourceType: draft.resourceType,
        statusCode: 0,
        statusLine: details.error || 'error',
        mimeType: '',
        startedAt: draft.startedAt,
        durationMs: Math.max(0, Date.now() - draft.startedAt),
        fromCache: false,
        remoteIp: '',
        tlsVersion: '',
        cipher: '',
        requestHeaders: {},
        responseHeaders: {},
        blocked: false,
        blockedBy: ''
      });
    }
    networkDrafts.delete(String(details.id));
  });

  tabSession.on('will-download', (_event, item: DownloadItem) => {
    const id = newId('dl');
    const filename = item.getFilename();
    const record: DownloadRecord = {
      id,
      filename,
      url: item.getURL(),
      savePath: '',
      state: 'progressing',
      receivedBytes: 0,
      totalBytes: item.getTotalBytes(),
      startedAt: Date.now(),
      mimeType: item.getMimeType()
    };
    activeDownloads.set(id, item);

    const saveDirectly = () => {
      try {
        const directory = config.ui.downloadDirectory.trim() || app.getPath('downloads');
        fs.mkdirSync(directory, { recursive: true });
        const target = path.join(directory, filename);
        item.setSavePath(target);
        record.savePath = target;
      } catch (error) {
        console.error('[rift] Could not set the download path.', error);
      }
    };

    if (config.ui.askDownloadPath) {
      item.pause();
      const saveOptions = {
        title: 'Save file',
        defaultPath: path.join(config.ui.downloadDirectory.trim() || app.getPath('downloads'), filename)
      };
      const showSave = mainWindow ? dialog.showSaveDialog(mainWindow, saveOptions) : dialog.showSaveDialog(saveOptions);
      void showSave
        .then((result) => {
          if (result.canceled || !result.filePath) {
            item.cancel();
            return;
          }
          item.setSavePath(result.filePath);
          record.savePath = result.filePath;
          item.resume();
        })
        .catch(() => {
          saveDirectly();
          item.resume();
        });
    } else {
      saveDirectly();
    }

    downloads.unshift(record);
    if (downloads.length > 200) downloads.length = 200;
    emitDownloads();

    item.on('updated', () => {
      record.receivedBytes = item.getReceivedBytes();
      record.totalBytes = item.getTotalBytes();
      record.savePath = item.getSavePath() || record.savePath;
      if (item.isPaused()) record.state = 'progressing';
      emitDownloads();
    });
    item.once('done', (_e, state) => {
      record.receivedBytes = item.getReceivedBytes();
      record.totalBytes = item.getTotalBytes();
      record.savePath = item.getSavePath() || record.savePath;
      record.state = state === 'completed' ? 'completed' : state === 'cancelled' ? 'cancelled' : 'interrupted';
      activeDownloads.delete(id);
      emitDownloads();
    });
  });
}

function emitDownloads(): void {
  debouncePersistDownloads();
  sendToShell('downloads:updated', downloads.map((item) => ({ ...item })));
}

let downloadsSaveTimer: NodeJS.Timeout | null = null;
function debouncePersistDownloads(): void {
  if (downloadsSaveTimer) clearTimeout(downloadsSaveTimer);
  downloadsSaveTimer = setTimeout(() => {
    downloadsSaveTimer = null;
    writeJsonFile(USER_DATA, 'downloads.json', downloads);
  }, 300);
}

function addHistory(url: string, title: string): void {
  if (!isExternalUrl(url)) return;
  const recent = history[0];
  if (recent && recent.url === url && Date.now() - recent.visitedAt < 4000) return;
  const entry: HistoryEntry = {
    id: newId('hist'),
    title: title && title !== url ? title : url,
    url,
    visitedAt: Date.now()
  };
  history.unshift(entry);
  if (history.length > 3000) history.length = 3000;
  schedulePersistHistory();
  sendToShell('history:changed');
}

let historySaveTimer: NodeJS.Timeout | null = null;
function schedulePersistHistory(): void {
  if (historySaveTimer) clearTimeout(historySaveTimer);
  historySaveTimer = setTimeout(() => {
    historySaveTimer = null;
    writeJsonFile(USER_DATA, 'history.json', history);
  }, 400);
}

// ---------------------------------------------------------------------------
// Metrics: system stats, per-tab memory, processes
// ---------------------------------------------------------------------------

let cpuSample = os.cpus().map((cpu) => ({ idle: cpu.times.idle, total: Object.values(cpu.times).reduce((a, b) => a + b, 0) }));
let lastCpuPercent = 0;

function sampleSystem(): void {
  const cpus = os.cpus();
  let idleDelta = 0;
  let totalDelta = 0;
  cpus.forEach((cpu, index) => {
    const previous = cpuSample[index];
    const total = Object.values(cpu.times).reduce((a, b) => a + b, 0);
    if (previous) {
      idleDelta += cpu.times.idle - previous.idle;
      totalDelta += total - previous.total;
    }
    cpuSample[index] = { idle: cpu.times.idle, total };
  });
  const percent = totalDelta > 0 ? Math.max(0, Math.min(100, (1 - idleDelta / totalDelta) * 100)) : 0;
  lastCpuPercent = Math.round(percent * 10) / 10;
  const totalMem = os.totalmem();
  const freeMem = os.freemem();
  const used = totalMem - freeMem;
  const ramPercent = totalMem > 0 ? Math.round((used / totalMem) * 1000) / 10 : 0;
  systemStats = {
    cpu: lastCpuPercent,
    ramPercent,
    ramUsedGb: Math.round((used / 1073741824) * 100) / 100,
    ramTotalGb: Math.round((totalMem / 1073741824) * 100) / 100,
    cpuHistory: [...systemStats.cpuHistory.slice(-29), lastCpuPercent],
    ramHistory: [...systemStats.ramHistory.slice(-29), ramPercent]
  };
}

function metricsList(): Electron.ProcessMetric[] {
  try {
    return app.getAppMetrics();
  } catch {
    return [];
  }
}

function collectProcesses(): ProcessInfo[] {
  const metrics = metricsList();
  const result: ProcessInfo[] = [];
  for (const metric of metrics) {
    const typeName = String(metric.type);
    let type: ProcessInfo['type'] = 'other';
    if (typeName === 'Tab') type = 'tab';
    else if (typeName === 'Browser') type = 'browser';
    else if (typeName === 'GPU') type = 'gpu';
    else if (typeName === 'Utility') type = 'utility';
    else if (typeName.toLowerCase().includes('extension')) type = 'extension';
    const tab = tabs.find((item) => item.view && item.wcId !== null && item.view.webContents.getOSProcessId() === metric.pid);
    result.push({
      id: `proc-${metric.pid}`,
      type,
      pid: metric.pid,
      tabId: tab?.model.id,
      title: tab?.model.title,
      url: tab?.model.url,
      cpuPercent: Math.round((metric.cpu?.percentCPUUsage ?? 0) * 10) / 10,
      memoryMb: Math.round(((metric.memory?.workingSetSize ?? 0) / 1024) * 10) / 10,
      jsHeapMb: tab?.model.jsHeapMb ?? 0
    });
  }
  return result;
}

async function sampleFrameRate(wc: WebContents): Promise<number> {
  try {
    const script = `new Promise((resolve) => {
      let frames = 0;
      const start = performance.now();
      function step() {
        frames += 1;
        if (performance.now() - start < 300) requestAnimationFrame(step);
        else resolve(Math.round(frames * 1000 / (performance.now() - start)));
      }
      requestAnimationFrame(step);
    })`;
    const value = (await Promise.race([
      wc.executeJavaScript(script, true),
      sleep(700).then(() => 0)
    ])) as number;
    if (typeof value === 'number' && Number.isFinite(value)) return Math.max(0, Math.min(240, value));
    return 0;
  } catch {
    return 0;
  }
}

async function sampleJsHeap(wc: WebContents): Promise<number> {
  try {
    const script = `(() => {
      try {
        const memory = performance.memory;
        if (memory && typeof memory.usedJSHeapSize === 'number') return memory.usedJSHeapSize / 1048576;
      } catch (error) {}
      return 0;
    })()`;
    const value = (await Promise.race([
      wc.executeJavaScript(script, true),
      sleep(500).then(() => 0)
    ])) as number;
    return typeof value === 'number' && Number.isFinite(value) ? Math.round(value * 100) / 100 : 0;
  } catch {
    return 0;
  }
}

let metricsBusy = false;
let metricsSoonTimer: NodeJS.Timeout | null = null;

function scheduleMetricsSoon(): void {
  if (metricsSoonTimer) return;
  metricsSoonTimer = setTimeout(() => {
    metricsSoonTimer = null;
    void refreshMetrics();
  }, 400);
}

async function refreshMetrics(): Promise<void> {
  if (metricsBusy) return;
  metricsBusy = true;
  try {
    const metrics = metricsList();
    const byPid = new Map<number, Electron.ProcessMetric>();
    for (const metric of metrics) byPid.set(metric.pid, metric);
    for (const tab of tabs) {
      if (!tab.view) {
        tab.model.pid = 0;
        tab.model.memoryMb = 0;
        tab.model.cpuPercent = 0;
        tab.model.jsHeapMb = 0;
        tab.model.fps = 0;
        continue;
      }
      const wc = tab.view.webContents;
      const pid = wc.getOSProcessId();
      tab.model.pid = pid;
      const metric = byPid.get(pid);
      tab.model.memoryMb = metric ? Math.round(((metric.memory?.workingSetSize ?? 0) / 1024) * 10) / 10 : 0;
      tab.model.cpuPercent = metric ? Math.round((metric.cpu?.percentCPUUsage ?? 0) * 10) / 10 : 0;
      if (tab.model.id === activeTabId) {
        const [heap, fps] = await Promise.all([sampleJsHeap(wc), sampleFrameRate(wc)]);
        tab.model.jsHeapMb = heap;
        tab.model.fps = fps;
      }
    }
  } catch {
    // Ignore metric errors.
  } finally {
    metricsBusy = false;
  }
}

async function statsTick(): Promise<void> {
  sampleSystem();
  await refreshMetrics();
  broadcast();
  sendToShell('processes:updated', collectProcesses());
}

function startStatsTimer(): void {
  if (statsTimer) clearInterval(statsTimer);
  sampleSystem();
  statsTimer = setInterval(() => {
    void statsTick();
  }, 2000);
}

// ---------------------------------------------------------------------------
// Extensions
// ---------------------------------------------------------------------------

function iconDataUrl(dir: string, iconField: unknown): string {
  let rel = '';
  if (typeof iconField === 'string') rel = iconField;
  else if (isRecord(iconField)) {
    const entries = Object.entries(iconField)
      .filter(([, value]) => typeof value === 'string')
      .sort((a, b) => Number(b[0]) - Number(a[0]));
    rel = entries.length > 0 ? String(entries[0][1]) : '';
  } else if (Array.isArray(iconField) && typeof iconField[0] === 'string') {
    rel = iconField[0];
  }
  if (!rel || rel.includes('..')) return '';
  try {
    const file = path.join(dir, rel);
    if (!fs.existsSync(file)) return '';
    const bytes = fs.readFileSync(file);
    if (bytes.length > 512 * 1024) return '';
    const ext = path.extname(file).toLowerCase();
    const mime = ext === '.svg' ? 'image/svg+xml' : ext === '.jpg' || ext === '.jpeg' ? 'image/jpeg' : 'image/png';
    return `data:${mime};base64,${bytes.toString('base64')}`;
  } catch {
    return '';
  }
}

function readManifestFromPath(dir: string): Record<string, unknown> | null {
  try {
    const file = path.join(dir, 'manifest.json');
    if (!fs.existsSync(file)) return null;
    const parsed = JSON.parse(fs.readFileSync(file, 'utf8')) as unknown;
    return isRecord(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function extensionInfoFromManifest(dir: string, id: string, fallbackName: string, fallbackVersion: string, stored: StoredExtension): ExtensionInfo {
  const manifest: Record<string, unknown> = readManifestFromPath(dir) ?? {};
  const action: Record<string, unknown> | null = isRecord(manifest.action)
    ? manifest.action
    : isRecord(manifest.browser_action)
      ? manifest.browser_action
      : null;
  const optionsUi: Record<string, unknown> | null = isRecord(manifest.options_ui) ? manifest.options_ui : null;
  const permissions = Array.isArray(manifest.permissions) ? manifest.permissions.filter((item): item is string => typeof item === 'string') : [];
  const hostPermissions = Array.isArray(manifest.host_permissions)
    ? manifest.host_permissions.filter((item): item is string => typeof item === 'string')
    : [];
  const icons: unknown = manifest.icons ?? action?.default_icon;
  const info: ExtensionInfo = {
    id,
    name: typeof manifest.name === 'string' ? manifest.name : fallbackName,
    version: typeof manifest.version === 'string' ? manifest.version : fallbackVersion,
    description: typeof manifest.description === 'string' ? manifest.description : '',
    path: dir,
    enabled: stored.enabled,
    hasAction: Boolean(action),
    popupPath: action && typeof action.default_popup === 'string' ? action.default_popup : '',
    optionsPath:
      optionsUi && typeof optionsUi.page === 'string'
        ? optionsUi.page
        : typeof manifest.options_page === 'string'
          ? manifest.options_page
          : '',
    permissions,
    hostPermissions,
    manifestVersion: typeof manifest.manifest_version === 'number' ? manifest.manifest_version : 0,
    icon: iconDataUrl(dir, icons),
    installedAt: stored.installedAt
  };
  return info;
}

function refreshExtensionInfoList(): void {
  extensions = config.extensions.map((stored) => {
    const id = stored.id || '';
    return extensionInfoFromManifest(stored.path, id, path.basename(stored.path) || 'Extension', '', stored);
  });
}

async function loadExtensionFromPath(dir: string): Promise<{ ok: boolean; extension?: ExtensionInfo; error?: string }> {
  const manifest = readManifestFromPath(dir);
  if (!manifest) return { ok: false, error: 'That folder has no readable manifest.json.' };
  try {
    const loaded = (await tabSession.loadExtension(dir, { allowFileAccess: true })) as unknown as {
      id: string;
      name?: string;
      version?: string;
    };
    const stored: StoredExtension = {
      path: dir,
      id: loaded.id,
      enabled: true,
      installedAt: Date.now()
    };
    config.extensions = config.extensions.filter((item) => item.path !== dir && item.id !== loaded.id);
    config.extensions.push(stored);
    refreshExtensionInfoList();
    const info = extensions.find((item) => item.id === loaded.id) ?? extensionInfoFromManifest(dir, loaded.id, loaded.name ?? 'Extension', loaded.version ?? '', stored);
    return { ok: true, extension: info };
  } catch (error) {
    return {
      ok: false,
      error: `Rift could not load that extension: ${error instanceof Error ? error.message : 'unknown error'}`
    };
  }
}

async function restoreExtensions(): Promise<void> {
  refreshExtensionInfoList();
  for (const stored of [...config.extensions]) {
    if (!stored.enabled || !stored.path) continue;
    if (!fs.existsSync(path.join(stored.path, 'manifest.json'))) continue;
    try {
      const loaded = (await tabSession.loadExtension(stored.path, { allowFileAccess: true })) as unknown as { id: string };
      if (loaded.id && stored.id !== loaded.id) {
        stored.id = loaded.id;
      }
    } catch (error) {
      console.error('[rift] Could not restore extension', stored.path, error);
    }
  }
  refreshExtensionInfoList();
  scheduleSave();
}

async function installExtensionPath(rawPath: string): Promise<ExtensionActionResult> {
  const dir = rawPath.trim();
  if (!dir) return { ok: false, error: 'No folder path was provided.' };
  if (!fs.existsSync(dir)) return { ok: false, error: 'That folder does not exist.' };
  const result = await loadExtensionFromPath(path.resolve(dir));
  if (result.ok) {
    commit();
    sendToShell('extensions:updated', extensions);
  }
  return { ok: result.ok, extension: result.extension, error: result.error };
}

async function installUnpackedExtension(): Promise<ExtensionActionResult> {
  if (!mainWindow) return { ok: false, error: 'Rift is not ready yet.' };
  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'Choose an unpacked extension folder',
    properties: ['openDirectory']
  });
  if (result.canceled || result.filePaths.length === 0) return { ok: false, error: 'No folder was selected.' };
  return installExtensionPath(result.filePaths[0]);
}

async function setExtensionEnabled(id: string, enabled: boolean): Promise<RiftState> {
  const stored = config.extensions.find((item) => item.id === id);
  if (stored) {
    try {
      if (!enabled) tabSession.removeExtension(id);
      else await tabSession.loadExtension(stored.path, { allowFileAccess: true });
      stored.enabled = enabled;
    } catch (error) {
      console.error('[rift] Could not toggle extension', id, error);
    }
    refreshExtensionInfoList();
    commit();
    sendToShell('extensions:updated', extensions);
  }
  return snapshot();
}

async function removeExtension(id: string): Promise<RiftState> {
  try {
    tabSession.removeExtension(id);
  } catch {
    // Ignore.
  }
  config.extensions = config.extensions.filter((item) => item.id !== id);
  refreshExtensionInfoList();
  commit();
  sendToShell('extensions:updated', extensions);
  return snapshot();
}

async function reloadExtension(id: string): Promise<ExtensionActionResult> {
  const stored = config.extensions.find((item) => item.id === id);
  if (!stored) return { ok: false, error: 'Extension not found.' };
  try {
    tabSession.removeExtension(id);
  } catch {
    // Ignore.
  }
  await sleep(120);
  const result = await loadExtensionFromPath(stored.path);
  if (result.ok) {
    commit();
    sendToShell('extensions:updated', extensions);
  }
  return { ok: result.ok, extension: result.extension, error: result.error };
}

function openExtensionAction(id: string, anchor: { x: number; y: number }): void {
  const info = extensions.find((item) => item.id === id);
  if (!info || !info.popupPath) return;
  if (extensionPopup && !extensionPopup.isDestroyed()) {
    extensionPopup.close();
    extensionPopup = null;
  }
  if (!mainWindow) return;
  const bounds = mainWindow.getBounds();
  const width = 380;
  const height = 560;
  let x = bounds.x + (anchor?.x ?? 0) - width + 40;
  let y = bounds.y + (anchor?.y ?? 0) + 12;
  const display = screen.getDisplayNearestPoint({ x: bounds.x + (anchor?.x ?? 0), y: bounds.y + (anchor?.y ?? 0) });
  const area = display.workArea;
  x = Math.max(area.x + 8, Math.min(x, area.x + area.width - width - 8));
  y = Math.max(area.y + 8, Math.min(y, area.y + area.height - height - 8));
  extensionPopup = new BrowserWindow({
    x,
    y,
    width,
    height,
    parent: mainWindow,
    frame: true,
    resizable: true,
    minimizable: false,
    maximizable: false,
    show: false,
    backgroundColor: '#0b0d1c',
    webPreferences: {
      session: tabSession,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });
  extensionPopup.setMenuBarVisibility(false);
  extensionPopup.once('ready-to-show', () => extensionPopup?.show());
  extensionPopup.on('closed', () => {
    extensionPopup = null;
  });
  extensionPopup.loadURL(`chrome-extension://${id}/${info.popupPath.replace(/^\//, '')}`).catch(() => undefined);
}

function openExtensionOptions(id: string): void {
  const info = extensions.find((item) => item.id === id);
  if (!info || !info.optionsPath) return;
  createTab(`chrome-extension://${id}/${info.optionsPath.replace(/^\//, '')}`, { activate: true });
}

// ---------------------------------------------------------------------------
// State updates
// ---------------------------------------------------------------------------

function applyThemeToNative(): void {
  nativeTheme.themeSource = config.theme.mode === 'system' ? 'system' : config.theme.mode;
  if (mainWindow && !mainWindow.isDestroyed()) {
    try {
      const mode = resolveModeNow();
      const custom = config.theme.preset === 'custom';
      const preset = !custom && THEME_PRESETS[config.theme.preset as keyof typeof THEME_PRESETS];
      const background = custom ? config.theme.custom.surface : preset ? preset.bg : mode === 'dark' ? '#070816' : '#f4f7ff';
      mainWindow.setBackgroundColor(background);
    } catch {
      // Ignore.
    }
  }
}

async function updateTheme(patch: unknown): Promise<RiftState> {
  config.theme = sanitizeTheme(patch, config.theme);
  applyThemeToNative();
  commit();
  return snapshot();
}

async function updateAudio(patch: unknown): Promise<RiftState> {
  config.audio = sanitizeAudio(patch, config.audio);
  commit();
  return snapshot();
}

async function updateAI(patch: unknown): Promise<RiftState> {
  config.ai = sanitizeAI(patch, config.ai);
  config.ai.baseUrl = FREELLM_BASE_URL;
  commit();
  return snapshot();
}

async function updatePrivacy(patch: unknown): Promise<RiftState> {
  config.privacy = sanitizePrivacy(patch, config.privacy);
  commit();
  return snapshot();
}

async function updateTechy(patch: unknown): Promise<RiftState> {
  const wasCloaked = config.techy.cloaked;
  const wasGameMode = config.techy.gameMode;
  config.techy = sanitizeTechy(patch, config.techy);
  if (config.techy.gameMode && !wasGameMode) hibernateBackgroundTabs();
  if (config.techy.cloaked !== wasCloaked) applyLayout();
  commit();
  return snapshot();
}

async function updateFlags(patch: unknown): Promise<RiftState> {
  config.flags = sanitizeFlags(patch, config.flags);
  commit();
  return snapshot();
}

async function updateNetwork(patch: unknown): Promise<RiftState> {
  config.network = sanitizeNetwork(patch, config.network);
  commit();
  return snapshot();
}

async function updateIdentity(patch: unknown): Promise<RiftState> {
  config.identity = sanitizeIdentity(patch, config.identity);
  if (tabSession) {
    try {
      tabSession.setUserAgent(config.identity.userAgent.trim() || app.userAgentFallback);
    } catch {
      // Ignore.
    }
  }
  commit();
  return snapshot();
}

async function updateUi(patch: unknown): Promise<RiftState> {
  config.ui = sanitizeUi(patch, config.ui);
  if (!config.ui.sidebarOpen) {
    // Sidebar state is renderer layout only.
  }
  commit();
  return snapshot();
}

async function setInjections(rules: unknown): Promise<RiftState> {
  config.injections = sanitizeInjections(rules);
  commit();
  return snapshot();
}

async function updateShortcuts(patch: unknown): Promise<RiftState> {
  const merged = isRecord(patch) ? { ...config.shortcuts, ...patch } : config.shortcuts;
  config.shortcuts = sanitizeShortcuts(merged, config.shortcuts);
  registerShortcuts();
  commit();
  return snapshot();
}

async function resetShortcuts(): Promise<RiftState> {
  config.shortcuts = { ...DEFAULT_SHORTCUTS };
  registerShortcuts();
  commit();
  return snapshot();
}

async function resetSection(section: StateResetSection): Promise<RiftState> {
  const fresh = defaultConfig();
  const sections: StateResetSection[] = ['theme', 'audio', 'ai', 'privacy', 'techy', 'flags', 'network', 'identity', 'injections', 'ui', 'shortcuts'];
  if (section === 'all') {
    const preserve = { techyMode: config.techy.techyMode, cloaked: config.techy.cloaked };
    config = { ...fresh, theme: { ...fresh.theme, custom: { ...DEFAULT_CUSTOM_THEME } }, extensions: config.extensions };
    config.theme.custom = { ...DEFAULT_CUSTOM_THEME };
    void preserve;
  } else if (section === 'injections') {
    config.injections = [];
  } else if (section === 'shortcuts') {
    config.shortcuts = { ...DEFAULT_SHORTCUTS };
  } else if (section === 'theme') {
    config.theme = { ...DEFAULT_THEME, custom: { ...DEFAULT_CUSTOM_THEME } };
  } else if (sections.includes(section)) {
    const key = section as 'theme' | 'audio' | 'ai' | 'privacy' | 'techy' | 'flags' | 'network' | 'identity' | 'ui';
    (config as unknown as Record<string, unknown>)[key] = (fresh as unknown as Record<string, unknown>)[key];
  }
  hardenConfig();
  applyThemeToNative();
  if (section === 'all' || section === 'techy') {
    if (!config.techy.gameMode) {
      for (const tab of tabs) {
        if (tab.model.dormant && !tab.model.isInternal && tab.model.id !== activeTabId) {
          // Tabs wake up when clicked again.
        }
      }
    }
    applyLayout();
  }
  if (section === 'all' || section === 'network') applyProxyHint();
  if (section === 'all' || section === 'identity') {
    try {
      if (tabSession) tabSession.setUserAgent(config.identity.userAgent.trim() || app.userAgentFallback);
    } catch {
      // Ignore.
    }
  }
  registerShortcuts();
  commit();
  return snapshot();
}

function applyProxyHint(): void {
  // Proxy, DoH, and engine switches apply at the next launch. Kept here for clarity.
  void 0;
}

async function importConfig(json: string): Promise<RiftState> {
  const parsed: unknown = JSON.parse(json);
  if (!isRecord(parsed)) throw new Error('The backup must be a JSON object.');
  const source: Record<string, unknown> = {
    theme: parsed.theme,
    audio: parsed.audio,
    ai: parsed.ai,
    privacy: parsed.privacy,
    techy: parsed.techy,
    flags: parsed.flags,
    network: parsed.network,
    identity: parsed.identity,
    injections: parsed.injections,
    ui: parsed.ui,
    shortcuts: parsed.shortcuts,
    extensions: parsed.extensions
  };
  const merged = sanitizeConfig(source, config);
  config = {
    theme: merged.theme,
    audio: merged.audio,
    ai: merged.ai,
    privacy: merged.privacy,
    techy: { ...merged.techy, gameMode: merged.techy.gameMode, hud: merged.techy.hud },
    flags: merged.flags,
    network: merged.network,
    identity: merged.identity,
    injections: merged.injections,
    ui: merged.ui,
    shortcuts: merged.shortcuts,
    extensions: config.extensions
  };
  hardenConfig();
  applyThemeToNative();
  try {
    if (tabSession) tabSession.setUserAgent(config.identity.userAgent.trim() || app.userAgentFallback);
  } catch {
    // Ignore.
  }
  registerShortcuts();
  commit();
  return snapshot();
}

// ---------------------------------------------------------------------------
// AI context extraction
// ---------------------------------------------------------------------------

async function extractContext(tabId?: string): Promise<AIContext | null> {
  const tab = tabId ? findTab(tabId) ?? activeTab() : activeTab();
  if (!tab || tab.model.isInternal || !tab.view) return null;
  const url = tab.view.webContents.getURL();
  if (!isExternalUrl(url)) return null;
  try {
    const script = `(() => {
      try {
        const title = document.title || '';
        const url = location.href;
        const main = document.querySelector('main, article, [role="main"]') || document.body;
        const text = main ? (main.innerText || '') : '';
        const lines = [];
        const headingSel = 'h1, h2, h3';
        const nodes = document.querySelectorAll(headingSel);
        if (nodes.length > 0) {
          nodes.forEach((node) => {
            const tag = node.tagName.toLowerCase();
            const content = (node.innerText || '').trim();
            if (content) lines.push('#'.repeat(tag === 'h1' ? 1 : tag === 'h2' ? 2 : 3) + ' ' + content);
          });
          if (text) lines.push('', text);
        }
        const markdown = lines.length > 0 ? lines.join('\\n') : text;
        return { title, url, text: text.slice(0, 400000), markdown: markdown.slice(0, 400000) };
      } catch (error) {
        return { title: '', url: location.href, text: '', markdown: '' };
      }
    })()`;
    const raw = (await tab.view.webContents.executeJavaScript(script, true)) as {
      title?: string;
      url?: string;
      text?: string;
      markdown?: string;
    };
    const text = (raw.text ?? '').trim();
    const markdown = (raw.markdown ?? text).trim();
    const maxChars = config.ai.maxContextChars;
    return {
      title: raw.title || tab.model.title || '',
      url: raw.url || url,
      text,
      markdown,
      charCount: text.length,
      truncated: text.length > maxChars
    };
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Window and protocol setup
// ---------------------------------------------------------------------------

function createMainWindow(): void {
  const background = '#070816';
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1040,
    minHeight: 680,
    frame: false,
    show: false,
    backgroundColor: background,
    title: 'Rift',
    icon: path.join(__dirname, '../../build/icon.png'),
    webPreferences: {
      preload: path.join(__dirname, '../preload/preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      webSecurity: true,
      spellcheck: false
    }
  });
  Menu.setApplicationMenu(null);

  mainWindow.once('ready-to-show', () => {
    mainWindow?.show();
  });
  mainWindow.on('maximize', () => sendToShell('ui:window-state', { maximized: true }));
  mainWindow.on('unmaximize', () => sendToShell('ui:window-state', { maximized: false }));
  mainWindow.on('resize', () => applyLayout());
  mainWindow.on('closed', () => {
    mainWindow = null;
  });
  mainWindow.webContents.on('did-finish-load', () => {
    shellReady = true;
    broadcast();
  });
  mainWindow.webContents.on('render-process-gone', () => {
    shellReady = false;
  });
  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));

  const devUrl = process.env.VITE_DEV_SERVER_URL;
  if (devUrl) {
    mainWindow.loadURL(devUrl).catch(() => undefined);
  } else {
    mainWindow.loadURL('rift://shell/index.html').catch((error) => {
      console.error('[rift] Could not load the Rift shell.', error);
    });
  }
  applyThemeToNative();
}

function registerProtocol(): void {
  protocol.handle('rift', (request) => {
    try {
      const url = new URL(request.url);
      const distDir = path.join(__dirname, '../../dist');
      if (url.hostname === 'shell') {
        const rel = url.pathname === '/' ? 'index.html' : url.pathname.replace(/^\/+/, '');
        const candidate = path.normalize(path.join(distDir, rel));
        if (!candidate.startsWith(distDir)) {
          return new Response('Not found', { status: 404 });
        }
        if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
          return net.fetch(pathToFileURL(candidate).toString());
        }
      }
      const indexFile = path.join(distDir, 'index.html');
      return net.fetch(pathToFileURL(indexFile).toString());
    } catch {
      return new Response('Not found', { status: 404 });
    }
  });
}

// ---------------------------------------------------------------------------
// IPC handlers
// ---------------------------------------------------------------------------

function registerIpc(): void {
  const handle = (channel: string, fn: (...args: any[]) => unknown): void => {
    ipcMain.handle(channel, async (_event, ...args: any[]) => {
      try {
        return await fn(...args);
      } catch (error) {
        console.error(`[rift] IPC ${channel} failed`, error);
        if (channel.startsWith('state:') && !channel.includes('export')) return snapshot();
        return undefined;
      }
    });
  };

  // State
  handle('state:get', () => snapshot());
  handle('state:update-theme', (patch) => updateTheme(patch));
  handle('state:update-audio', (patch) => updateAudio(patch));
  handle('state:update-ai', (patch) => updateAI(patch));
  handle('state:update-privacy', (patch) => updatePrivacy(patch));
  handle('state:update-techy', (patch) => updateTechy(patch));
  handle('state:update-flags', (patch) => updateFlags(patch));
  handle('state:update-network', (patch) => updateNetwork(patch));
  handle('state:update-identity', (patch) => updateIdentity(patch));
  handle('state:update-ui', (patch) => updateUi(patch));
  handle('state:set-injections', (rules) => setInjections(rules));
  handle('state:update-shortcuts', (patch) => updateShortcuts(patch));
  handle('state:reset-shortcuts', () => resetShortcuts());
  handle('state:reset', (section) => resetSection(section as StateResetSection));
  handle('state:export-config', () => exportConfigText(hardenForSave()));
  handle('state:import-config', (json: string) => importConfig(String(json ?? '')));
  handle('state:relaunch', async () => {
    try {
      saveConfig(USER_DATA, hardenForSave());
    } catch {
      // Ignore.
    }
    app.relaunch();
    app.exit(0);
  });

  // Tabs
  handle('tabs:get-state', () => tabsState());
  handle('tabs:create', (url?: string, options?: TabCreateOptions) => createTab(typeof url === 'string' ? url : undefined, options ?? {}));
  handle('tabs:activate', (id: string) => activateTab(id));
  handle('tabs:close', (id: string) => closeTab(id));
  handle('tabs:reopen-closed', () => reopenClosedTab());
  handle('tabs:navigate', (id: string | null, input: string) => {
    const tab = id ? findTab(id) : activeTab();
    if (!tab) return;
    navigateTab(tab, input);
    if (tab.model.id === activeTabId) applyLayout();
    broadcast();
  });
  handle('tabs:back', () => {
    const tab = activeTab();
    if (tab?.view && tab.view.webContents.navigationHistory.canGoBack()) tab.view.webContents.navigationHistory.goBack();
  });
  handle('tabs:forward', () => {
    const tab = activeTab();
    if (tab?.view && tab.view.webContents.navigationHistory.canGoForward()) tab.view.webContents.navigationHistory.goForward();
  });
  handle('tabs:reload', () => {
    const tab = activeTab();
    if (!tab) return;
    if (tab.model.isInternal) {
      broadcast();
      return;
    }
    if (tab.view) tab.view.webContents.reload();
    else loadExternal(tab, tab.model.url);
  });
  handle('tabs:stop', () => {
    const tab = activeTab();
    if (tab?.view) tab.view.webContents.stop();
  });
  handle('tabs:home', () => {
    const tab = activeTab();
    if (!tab) return;
    navigateTab(tab, NEW_TAB_ROUTE);
    applyLayout();
    broadcast();
  });
  handle('tabs:toggle-pin', (id: string) => {
    const tab = findTab(id);
    if (!tab) return;
    tab.model.pinned = !tab.model.pinned;
    const index = tabs.indexOf(tab);
    tabs.splice(index, 1);
    const pinned = tabs.filter((item) => item.model.pinned);
    if (tab.model.pinned) tabs.splice(pinned.length, 0, tab);
    else tabs.splice(pinned.length, 0, tab);
    broadcast();
  });
  handle('tabs:toggle-mute', (id: string) => {
    const tab = findTab(id);
    if (!tab) return;
    tab.model.muted = !tab.model.muted;
    if (tab.view) tab.view.webContents.setAudioMuted(tab.model.muted);
    broadcast();
  });
  handle('tabs:reorder', (tabIds: string[]) => {
    if (!Array.isArray(tabIds)) return;
    const map = new Map(tabs.map((tab) => [tab.model.id, tab]));
    const ordered: TabRecord[] = [];
    for (const id of tabIds) {
      const tab = map.get(id);
      if (tab) {
        ordered.push(tab);
        map.delete(id);
      }
    }
    for (const tab of tabs) {
      if (map.has(tab.model.id)) ordered.push(tab);
    }
    tabs.splice(0, tabs.length, ...ordered);
    broadcast();
  });
  handle('tabs:capture-thumbnail', async (id: string) => {
    const tab = findTab(id);
    if (!tab || !tab.view) return null;
    try {
      const image = await tab.view.webContents.capturePage();
      const size = image.getSize();
      if (size.width === 0 || size.height === 0) return null;
      const scaled = image.resize({ width: 360 });
      return scaled.toDataURL();
    } catch {
      return null;
    }
  });

  // Islands
  handle('islands:create', (tabId: string | null, name?: string, color?: string) => createIsland(tabId, name, color));
  handle('islands:toggle-for-tab', (tabId: string) => toggleIslandForTab(tabId));
  handle('islands:assign', (tabId: string, islandId: string | null) => assignIsland(tabId, islandId));
  handle('islands:rename', (id: string, name: string) => {
    const island = islands.find((item) => item.id === id);
    if (island) {
      island.name = (name ?? '').trim().slice(0, 40) || island.name;
      broadcast();
    }
  });
  handle('islands:recolor', (id: string, color: string) => {
    const island = islands.find((item) => item.id === id);
    if (island && typeof color === 'string' && /^#[0-9a-f]{6}$/i.test(color)) {
      island.color = color;
      broadcast();
    }
  });
  handle('islands:toggle-collapsed', (id: string) => {
    const island = islands.find((item) => item.id === id);
    if (island) {
      island.collapsed = !island.collapsed;
      broadcast();
    }
  });
  handle('islands:remove', (id: string) => {
    const island = islands.find((item) => item.id === id);
    if (!island) return;
    for (const tabId of island.tabIds) {
      const tab = findTab(tabId);
      if (tab) tab.model.islandId = null;
    }
    islands = islands.filter((item) => item.id !== id);
    broadcast();
  });

  // Split view
  handle('split:set', (secondaryTabId: string | null) => {
    if (!secondaryTabId || secondaryTabId === activeTabId) {
      splitTabId = null;
    } else if (findTab(secondaryTabId)) {
      splitTabId = secondaryTabId;
      const tab = findTab(secondaryTabId);
      if (tab && !tab.model.isInternal && !tab.view) loadExternal(tab, tab.model.url);
    }
    applyLayout();
    broadcast();
  });
  handle('split:swap', () => {
    if (!splitTabId) return;
    const previous = activeTabId;
    const next = splitTabId;
    activeTabId = next;
    splitTabId = previous;
    applyLayout();
    broadcast();
  });

  // Overlay and shortcut capture (send-only)
  ipcMain.on('layout:set', (_event, primary: LayoutBounds, secondary: LayoutBounds | null) => {
    if (!primary || typeof primary.width !== 'number') return;
    layoutPrimary = {
      x: Math.round(primary.x),
      y: Math.round(primary.y),
      width: Math.max(0, Math.round(primary.width)),
      height: Math.max(0, Math.round(primary.height))
    };
    layoutSecondary =
      secondary && typeof secondary.width === 'number'
        ? {
            x: Math.round(secondary.x),
            y: Math.round(secondary.y),
            width: Math.max(0, Math.round(secondary.width)),
            height: Math.max(0, Math.round(secondary.height))
          }
        : null;
    applyLayout();
  });
  ipcMain.on('overlay:set', (_event, open: boolean) => {
    overlayOpen = Boolean(open);
    applyLayout();
  });
  ipcMain.on('shortcut:capture', (_event, active: boolean) => {
    shortcutsSuppressed = Boolean(active);
    registerShortcuts();
  });

  // UI
  handle('ui:window-control', (action: string) => {
    if (!mainWindow) return;
    if (action === 'minimize') mainWindow.minimize();
    else if (action === 'maximize') {
      if (mainWindow.isMaximized()) mainWindow.unmaximize();
      else mainWindow.maximize();
    } else if (action === 'close') mainWindow.close();
  });
  handle('ui:is-maximized', () => Boolean(mainWindow && mainWindow.isMaximized()));
  handle('ui:open-external', (url: string) => {
    if (typeof url === 'string' && /^https?:\/\//i.test(url)) shell.openExternal(url).catch(() => undefined);
  });
  handle('ui:open-devtools', () => openDevTools());

  // Bookmarks
  handle('bookmarks:list', () => bookmarks.map((item) => ({ ...item })));
  handle('bookmarks:toggle', (input: BookmarkInput) => {
    const url = String(input?.url ?? '').trim();
    if (!isExternalUrl(url)) return bookmarks.map((item) => ({ ...item }));
    const existing = bookmarks.find((item) => item.url === url);
    if (existing) {
      bookmarks = bookmarks.filter((item) => item.url !== url);
    } else {
      bookmarks.unshift({
        id: newId('bm'),
        title: String(input.title ?? '').trim() || url,
        url,
        favicon: String(input.favicon ?? ''),
        addedAt: Date.now()
      });
      if (bookmarks.length > 500) bookmarks.length = 500;
    }
    writeJsonFile(USER_DATA, 'bookmarks.json', bookmarks);
    sendToShell('bookmarks:updated', bookmarks);
    return bookmarks.map((item) => ({ ...item }));
  });
  handle('bookmarks:remove', (id: string) => {
    bookmarks = bookmarks.filter((item) => item.id !== id);
    writeJsonFile(USER_DATA, 'bookmarks.json', bookmarks);
    sendToShell('bookmarks:updated', bookmarks);
    return bookmarks.map((item) => ({ ...item }));
  });

  // History
  handle('history:list', (limit?: number) => {
    const max = typeof limit === 'number' && limit > 0 ? Math.min(limit, 5000) : 500;
    return history.slice(0, max).map((item) => ({ ...item }));
  });
  handle('history:remove', (id: string) => {
    history = history.filter((item) => item.id !== id);
    schedulePersistHistory();
    sendToShell('history:changed');
  });
  handle('history:clear', () => {
    history = [];
    schedulePersistHistory();
    sendToShell('history:changed');
  });

  // Downloads
  handle('downloads:list', () => downloads.map((item) => ({ ...item })));
  handle('downloads:cancel', (id: string) => {
    const item = activeDownloads.get(id);
    if (item) item.cancel();
  });
  handle('downloads:open', async (id: string): Promise<OpenResult> => {
    const record = downloads.find((item) => item.id === id);
    if (!record || !record.savePath) return { ok: false, error: 'This file has no saved path yet.' };
    if (!fs.existsSync(record.savePath)) return { ok: false, error: 'The file is no longer in that folder.' };
    const error = await shell.openPath(record.savePath);
    return error ? { ok: false, error } : { ok: true };
  });
  handle('downloads:show-in-folder', (id: string) => {
    const record = downloads.find((item) => item.id === id);
    if (record?.savePath && fs.existsSync(record.savePath)) shell.showItemInFolder(record.savePath);
  });
  handle('downloads:remove', (id: string) => {
    downloads = downloads.filter((item) => item.id !== id);
    emitDownloads();
  });
  handle('downloads:clear-completed', () => {
    downloads = downloads.filter((item) => item.state === 'progressing');
    emitDownloads();
  });
  handle('downloads:open-folder', async () => {
    const directory = config.ui.downloadDirectory.trim() || app.getPath('downloads');
    fs.mkdirSync(directory, { recursive: true });
    await shell.openPath(directory);
  });
  handle('downloads:choose-directory', async () => {
    if (!mainWindow) return null;
    const result = await dialog.showOpenDialog(mainWindow, {
      title: 'Choose a download folder',
      properties: ['openDirectory', 'createDirectory']
    });
    return result.canceled || result.filePaths.length === 0 ? null : result.filePaths[0];
  });

  // Extensions
  handle('extensions:list', () => extensions.map((item) => ({ ...item })));
  handle('extensions:install-unpacked', () => installUnpackedExtension());
  handle('extensions:install-path', (dir: string) => installExtensionPath(String(dir ?? '')));
  handle('extensions:set-enabled', (id: string, enabled: boolean) => setExtensionEnabled(id, Boolean(enabled)));
  handle('extensions:remove', (id: string) => removeExtension(id));
  handle('extensions:reload', (id: string) => reloadExtension(id));
  handle('extensions:open-action', (id: string, anchor: { x: number; y: number }) => openExtensionAction(id, anchor));
  handle('extensions:open-options', (id: string) => openExtensionOptions(id));

  // Publisher Studio
  const publisherBaseDir = (): string => path.join(app.getPath('documents'), 'Rift Extensions');
  handle('publisher:list-templates', () => listPublisherTemplates());
  handle('publisher:create-project', (templateId: string, name: string): PublisherCreateResult =>
    createPublisherProject(publisherBaseDir(), String(templateId ?? ''), String(name ?? ''))
  );
  handle('publisher:save-project', (targetPath: string, files: Record<string, string>) =>
    savePublisherProject(publisherBaseDir(), String(targetPath ?? ''), files ?? {})
  );
  handle('publisher:validate', (input: { files: Record<string, string> }): PublisherValidation =>
    validateFiles(input?.files ?? {})
  );
  handle('publisher:package', (input: Parameters<typeof packagePublisherExtension>[1]): PublisherPackageResult =>
    packagePublisherExtension(publisherBaseDir(), input)
  );
  handle('publisher:open-folder', async (targetPath: string) => {
    const dir = String(targetPath ?? '');
    if (!dir) return;
    const allowed =
      path.resolve(dir).startsWith(path.resolve(publisherBaseDir())) || config.extensions.some((item) => item.path === dir);
    if (!allowed || !fs.existsSync(dir)) return;
    await shell.openPath(dir);
  });

  // Network monitor
  handle('network:list', () => networkEntries.map((item) => ({ ...item })));
  handle('network:clear', () => {
    networkEntries = [];
    sendToShell('network:cleared');
  });

  // Processes
  handle('processes:list', () => collectProcesses());
  handle('processes:kill-tab', (tabId: string) => {
    const tab = findTab(tabId);
    if (!tab || !tab.view) return;
    destroyView(tab, true);
    if (tab.model.id === activeTabId) {
      loadExternal(tab, tab.model.url);
    }
    applyLayout();
    broadcast();
  });

  // AI
  const ai = createAiService({
    getConfig: () => config.ai,
    getActiveContext: (tabId?: string) => extractContext(tabId)
  });

  ipcMain.handle('ai:chat', async (_event, request: AIChatRequest) => {
    try {
      return await ai.chat(request, (event: AIStreamEvent) => {
        sendToShell('ai:event', event);
      });
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : 'The AI request failed.' };
    }
  });
  ipcMain.handle('ai:cancel', async (_event, requestId: string) => {
    await ai.cancel(String(requestId ?? ''));
  });
  ipcMain.handle('ai:list-models', async () => {
    try {
      return await ai.listModels();
    } catch {
      return { ok: false, models: [], endpoint: `${FREELLM_BASE_URL}/models`, error: 'Could not reach freeellm.' };
    }
  });
  ipcMain.handle('ai:get-context', async (_event, tabId?: string) => {
    try {
      return await ai.getContext(tabId);
    } catch {
      return null;
    }
  });
  ipcMain.handle('ai:scan-url', async (_event, url: string): Promise<UrlScanResult> => {
    try {
      return ai.scanUrl(String(url ?? ''));
    } catch {
      return {
        url: String(url ?? ''),
        host: '',
        verdict: 'caution',
        score: 20,
        reasons: ['The scanner could not read that address.'],
        https: false,
        isIpHost: false,
        punycode: false
      };
    }
  });
  app.on('before-quit', () => {
    try {
      ai.cancelAll();
    } catch {
      // Ignore.
    }
  });
}

function openDevTools(): void {
  try {
    const tab = activeTab();
    if (tab && !tab.model.isInternal && tab.view) {
      try {
        if (tab.view.webContents.debugger.isAttached()) tab.view.webContents.debugger.detach();
      } catch {
        // Ignore.
      }
      tab.view.webContents.openDevTools({ mode: 'detach' });
    } else if (mainWindow) {
      mainWindow.webContents.openDevTools({ mode: 'detach' });
    }
  } catch (error) {
    console.error('[rift] Could not open DevTools.', error);
  }
}

// ---------------------------------------------------------------------------
// App lifecycle
// ---------------------------------------------------------------------------

app.on('second-instance', () => {
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  }
});

app.on('window-all-closed', () => {
  app.quit();
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createMainWindow();
});

app.on('will-quit', () => {
  if (statsTimer) clearInterval(statsTimer);
  if (saveTimer) clearTimeout(saveTimer);
  try {
    unregisterShortcuts();
  } catch {
    // Ignore.
  }
  try {
    saveConfig(USER_DATA, hardenForSave());
  } catch {
    // Ignore.
  }
});

app
  .whenReady()
  .then(async () => {
    try {
      downloads = readJsonFile<DownloadRecord[]>(USER_DATA, 'downloads.json', []).map((item) =>
        item.state === 'progressing' ? { ...item, state: 'interrupted' } : item
      );
      bookmarks = Array.isArray(bookmarks) ? bookmarks : [];
      history = Array.isArray(history) ? history : [];
    } catch {
      downloads = [];
    }

    configureSession();
    registerProtocol();
    registerIpc();
    createMainWindow();
    await restoreExtensions();
    try {
      if (config.identity.userAgent.trim()) tabSession.setUserAgent(config.identity.userAgent.trim());
    } catch {
      // Ignore.
    }
    registerShortcuts();
    activeTabId = null;
    createTab(NEW_TAB_ROUTE, { activate: true });
    startStatsTimer();
  })
  .catch((error) => {
    console.error('[rift] Failed to start.', error);
    app.quit();
  });
