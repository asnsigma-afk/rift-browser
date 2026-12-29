import { contextBridge, ipcRenderer } from 'electron';
import type { IpcRendererEvent } from 'electron';
import type {
  AIChatRequest,
  AIModelsResult,
  AIStreamEvent,
  AIContext,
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
  PublisherTemplate,
  PublisherValidation,
  RiftApi,
  RiftState,
  ShortcutMap,
  StateResetSection,
  TabCreateOptions,
  TabsState,
  UiCommand,
  UrlScanResult
} from '../shared/contract';

function subscribe<T>(channel: string, callback: (payload: T) => void): () => void {
  const listener = (_event: IpcRendererEvent, payload: T) => callback(payload);
  ipcRenderer.on(channel, listener);
  return () => ipcRenderer.removeListener(channel, listener);
}

const api: RiftApi = {
  platform: process.platform,
  state: {
    get: () => ipcRenderer.invoke('state:get') as Promise<RiftState>,
    updateTheme: (patch) => ipcRenderer.invoke('state:update-theme', patch) as Promise<RiftState>,
    updateAudio: (patch) => ipcRenderer.invoke('state:update-audio', patch) as Promise<RiftState>,
    updateAI: (patch) => ipcRenderer.invoke('state:update-ai', patch) as Promise<RiftState>,
    updatePrivacy: (patch) => ipcRenderer.invoke('state:update-privacy', patch) as Promise<RiftState>,
    updateTechy: (patch) => ipcRenderer.invoke('state:update-techy', patch) as Promise<RiftState>,
    updateFlags: (patch) => ipcRenderer.invoke('state:update-flags', patch) as Promise<RiftState>,
    updateNetwork: (patch) => ipcRenderer.invoke('state:update-network', patch) as Promise<RiftState>,
    updateIdentity: (patch) => ipcRenderer.invoke('state:update-identity', patch) as Promise<RiftState>,
    updateUi: (patch) => ipcRenderer.invoke('state:update-ui', patch) as Promise<RiftState>,
    setInjections: (rules: InjectionRule[]) => ipcRenderer.invoke('state:set-injections', rules) as Promise<RiftState>,
    updateShortcuts: (patch: Partial<ShortcutMap>) =>
      ipcRenderer.invoke('state:update-shortcuts', patch) as Promise<RiftState>,
    resetShortcuts: () => ipcRenderer.invoke('state:reset-shortcuts') as Promise<RiftState>,
    reset: (section: StateResetSection) => ipcRenderer.invoke('state:reset', section) as Promise<RiftState>,
    exportConfig: () => ipcRenderer.invoke('state:export-config') as Promise<string>,
    importConfig: (json: string) => ipcRenderer.invoke('state:import-config', json) as Promise<RiftState>,
    relaunch: () => ipcRenderer.invoke('state:relaunch') as Promise<void>,
    onUpdated: (callback) => subscribe<RiftState>('state:updated', callback)
  },
  tabs: {
    getState: () => ipcRenderer.invoke('tabs:get-state') as Promise<TabsState>,
    create: (url?: string, options?: TabCreateOptions) =>
      ipcRenderer.invoke('tabs:create', url, options) as Promise<string>,
    activate: (id: string) => ipcRenderer.invoke('tabs:activate', id) as Promise<void>,
    close: (id: string) => ipcRenderer.invoke('tabs:close', id) as Promise<void>,
    reopenClosed: () => ipcRenderer.invoke('tabs:reopen-closed') as Promise<void>,
    navigate: (id: string | null, input: string) => ipcRenderer.invoke('tabs:navigate', id, input) as Promise<void>,
    back: () => ipcRenderer.invoke('tabs:back') as Promise<void>,
    forward: () => ipcRenderer.invoke('tabs:forward') as Promise<void>,
    reload: () => ipcRenderer.invoke('tabs:reload') as Promise<void>,
    stop: () => ipcRenderer.invoke('tabs:stop') as Promise<void>,
    home: () => ipcRenderer.invoke('tabs:home') as Promise<void>,
    togglePin: (id: string) => ipcRenderer.invoke('tabs:toggle-pin', id) as Promise<void>,
    toggleMute: (id: string) => ipcRenderer.invoke('tabs:toggle-mute', id) as Promise<void>,
    reorder: (tabIds: string[]) => ipcRenderer.invoke('tabs:reorder', tabIds) as Promise<void>,
    captureThumbnail: (id: string) => ipcRenderer.invoke('tabs:capture-thumbnail', id) as Promise<string | null>,
    onState: (callback) => subscribe<TabsState>('tabs:state', callback)
  },
  islands: {
    create: (tabId, name, color) => ipcRenderer.invoke('islands:create', tabId, name, color) as Promise<string>,
    toggleForTab: (tabId) => ipcRenderer.invoke('islands:toggle-for-tab', tabId) as Promise<string | null>,
    assign: (tabId, islandId) => ipcRenderer.invoke('islands:assign', tabId, islandId) as Promise<void>,
    rename: (id, name) => ipcRenderer.invoke('islands:rename', id, name) as Promise<void>,
    recolor: (id, color) => ipcRenderer.invoke('islands:recolor', id, color) as Promise<void>,
    toggleCollapsed: (id) => ipcRenderer.invoke('islands:toggle-collapsed', id) as Promise<void>,
    remove: (id) => ipcRenderer.invoke('islands:remove', id) as Promise<void>
  },
  split: {
    set: (secondaryTabId) => ipcRenderer.invoke('split:set', secondaryTabId) as Promise<void>,
    swap: () => ipcRenderer.invoke('split:swap') as Promise<void>
  },
  layout: {
    set: (primary: LayoutBounds, secondary: LayoutBounds | null) =>
      ipcRenderer.send('layout:set', primary, secondary)
  },
  ui: {
    setOverlay: (open: boolean) => ipcRenderer.send('overlay:set', open),
    setShortcutCapture: (active: boolean) => ipcRenderer.send('shortcut:capture', active),
    windowControl: (action) => ipcRenderer.invoke('ui:window-control', action) as Promise<void>,
    isMaximized: () => ipcRenderer.invoke('ui:is-maximized') as Promise<boolean>,
    onWindowState: (callback) => subscribe<{ maximized: boolean }>('ui:window-state', callback),
    onCommand: (callback) => subscribe<UiCommand>('ui:command', callback),
    openExternal: (url: string) => ipcRenderer.invoke('ui:open-external', url) as Promise<void>,
    openDevTools: () => ipcRenderer.invoke('ui:open-devtools') as Promise<void>
  },
  bookmarks: {
    list: () => ipcRenderer.invoke('bookmarks:list') as Promise<Bookmark[]>,
    toggle: (input: BookmarkInput) => ipcRenderer.invoke('bookmarks:toggle', input) as Promise<Bookmark[]>,
    remove: (id: string) => ipcRenderer.invoke('bookmarks:remove', id) as Promise<Bookmark[]>,
    onUpdated: (callback) => subscribe<Bookmark[]>('bookmarks:updated', callback)
  },
  history: {
    list: (limit?: number) => ipcRenderer.invoke('history:list', limit) as Promise<HistoryEntry[]>,
    remove: (id: string) => ipcRenderer.invoke('history:remove', id) as Promise<void>,
    clear: () => ipcRenderer.invoke('history:clear') as Promise<void>,
    onChanged: (callback) => subscribe<void>('history:changed', callback)
  },
  downloads: {
    list: () => ipcRenderer.invoke('downloads:list') as Promise<DownloadRecord[]>,
    cancel: (id: string) => ipcRenderer.invoke('downloads:cancel', id) as Promise<void>,
    open: (id: string) => ipcRenderer.invoke('downloads:open', id) as Promise<OpenResult>,
    showInFolder: (id: string) => ipcRenderer.invoke('downloads:show-in-folder', id) as Promise<void>,
    remove: (id: string) => ipcRenderer.invoke('downloads:remove', id) as Promise<void>,
    clearCompleted: () => ipcRenderer.invoke('downloads:clear-completed') as Promise<void>,
    openFolder: () => ipcRenderer.invoke('downloads:open-folder') as Promise<void>,
    chooseDirectory: () => ipcRenderer.invoke('downloads:choose-directory') as Promise<string | null>,
    onUpdated: (callback) => subscribe<DownloadRecord[]>('downloads:updated', callback)
  },
  extensions: {
    list: () => ipcRenderer.invoke('extensions:list') as Promise<ExtensionInfo[]>,
    installUnpacked: () => ipcRenderer.invoke('extensions:install-unpacked') as Promise<ExtensionActionResult>,
    installPath: (path: string) => ipcRenderer.invoke('extensions:install-path', path) as Promise<ExtensionActionResult>,
    setEnabled: (id: string, enabled: boolean) =>
      ipcRenderer.invoke('extensions:set-enabled', id, enabled) as Promise<RiftState>,
    remove: (id: string) => ipcRenderer.invoke('extensions:remove', id) as Promise<RiftState>,
    reload: (id: string) => ipcRenderer.invoke('extensions:reload', id) as Promise<ExtensionActionResult>,
    openAction: (id: string, anchor: { x: number; y: number }) =>
      ipcRenderer.invoke('extensions:open-action', id, anchor) as Promise<void>,
    openOptions: (id: string) => ipcRenderer.invoke('extensions:open-options', id) as Promise<void>,
    onUpdated: (callback) => subscribe<ExtensionInfo[]>('extensions:updated', callback)
  },
  publisher: {
    listTemplates: () => ipcRenderer.invoke('publisher:list-templates') as Promise<PublisherTemplate[]>,
    createProject: (templateId: string, name: string) =>
      ipcRenderer.invoke('publisher:create-project', templateId, name) as Promise<PublisherCreateResult>,
    saveProject: (path: string, files: Record<string, string>) =>
      ipcRenderer.invoke('publisher:save-project', path, files) as Promise<{ ok: boolean; error?: string }>,
    validate: (input) => ipcRenderer.invoke('publisher:validate', input) as Promise<PublisherValidation>,
    package: (input) => ipcRenderer.invoke('publisher:package', input) as Promise<PublisherPackageResult>,
    openFolder: (path: string) => ipcRenderer.invoke('publisher:open-folder', path) as Promise<void>
  },
  network: {
    list: () => ipcRenderer.invoke('network:list') as Promise<NetworkEntry[]>,
    clear: () => ipcRenderer.invoke('network:clear') as Promise<void>,
    onEntry: (callback) => subscribe<NetworkEntry>('network:entry', callback),
    onCleared: (callback) => subscribe<void>('network:cleared', callback)
  },
  processes: {
    list: () => ipcRenderer.invoke('processes:list') as Promise<ProcessInfo[]>,
    killTab: (tabId: string) => ipcRenderer.invoke('processes:kill-tab', tabId) as Promise<void>,
    onUpdated: (callback) => subscribe<ProcessInfo[]>('processes:updated', callback)
  },
  ai: {
    chat: (request: AIChatRequest) => ipcRenderer.invoke('ai:chat', request) as Promise<{ ok: boolean; error?: string }>,
    cancel: (requestId: string) => ipcRenderer.invoke('ai:cancel', requestId) as Promise<void>,
    listModels: () => ipcRenderer.invoke('ai:list-models') as Promise<AIModelsResult>,
    getContext: (tabId?: string) => ipcRenderer.invoke('ai:get-context', tabId) as Promise<AIContext | null>,
    scanUrl: (url: string) => ipcRenderer.invoke('ai:scan-url', url) as Promise<UrlScanResult>,
    onEvent: (callback) => subscribe<AIStreamEvent>('ai:event', callback),
    onScanRequest: (callback) => subscribe<string>('ai:scan-request', callback)
  },
  system: {
    onStats: (callback) => subscribe<RiftState['system']>('system:stats', callback)
  }
};

contextBridge.exposeInMainWorld('rift', api);
