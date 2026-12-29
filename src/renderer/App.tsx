import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { LayoutBounds, RiftRoute, RiftState } from '../shared/contract';
import { NEW_TAB_ROUTE, normalizeRiftRoute } from '../shared/contract';
import { AiSidebar } from './ai/AiSidebar';
import { AudioHost } from './audio/AudioHost';
import { BookmarksBar } from './components/BookmarksBar';
import { AudioDrawer, DownloadsDrawer } from './components/Drawer';
import { Sidebar } from './components/Sidebar';
import { TabStrip } from './components/TabStrip';
import { TitleBar } from './components/TitleBar';
import { Toolbar } from './components/Toolbar';
import { Icon } from './icons';
import { RiftContext } from './riftContext';
import type { RiftUi } from './riftContext';
import { applyTheme, resolveMode } from './theme';
import { makeId } from './util';
import { AboutPage } from './pages/AboutPage';
import { AiSettingsPage } from './pages/AiSettingsPage';
import { AppearancePage } from './pages/AppearancePage';
import { AudioPage } from './pages/AudioPage';
import { BookmarksPage } from './pages/BookmarksPage';
import { DataPage } from './pages/DataPage';
import { DownloadsPage } from './pages/DownloadsPage';
import { DownloadsSettingsPage } from './pages/DownloadsSettingsPage';
import { EnginePage } from './pages/EnginePage';
import { ExtensionsPage } from './pages/ExtensionsPage';
import { FlagsPage } from './pages/FlagsPage';
import { HistoryPage } from './pages/HistoryPage';
import { IdentityPage } from './pages/IdentityPage';
import { InjectionsPage } from './pages/InjectionsPage';
import { NetworkMonitorPage } from './pages/NetworkMonitorPage';
import { NetworkSettingsPage } from './pages/NetworkSettingsPage';
import { NewTab } from './pages/NewTab';
import { PerformancePage } from './pages/PerformancePage';
import { ProcessesPage } from './pages/ProcessesPage';
import { PrivacyPage } from './pages/PrivacyPage';
import { PublisherPage } from './pages/PublisherPage';
import { SearchPage } from './pages/SearchPage';
import { SettingsHome } from './pages/SettingsHome';
import { ShortcutsPage } from './pages/ShortcutsPage';

interface ToastItem {
  id: string;
  message: string;
}

function renderPage(route: RiftRoute) {
  switch (route) {
    case 'rift://newtab':
      return <NewTab />;
    case 'rift://settings':
      return <SettingsHome />;
    case 'rift://settings/appearance':
      return <AppearancePage />;
    case 'rift://settings/privacy':
      return <PrivacyPage />;
    case 'rift://settings/ai':
      return <AiSettingsPage />;
    case 'rift://settings/audio':
      return <AudioPage />;
    case 'rift://settings/performance':
      return <PerformancePage />;
    case 'rift://settings/search':
      return <SearchPage />;
    case 'rift://settings/downloads':
      return <DownloadsSettingsPage />;
    case 'rift://settings/shortcuts':
      return <ShortcutsPage />;
    case 'rift://settings/data':
      return <DataPage />;
    case 'rift://settings/network':
      return <NetworkSettingsPage />;
    case 'rift://settings/identity':
      return <IdentityPage />;
    case 'rift://settings/injections':
      return <InjectionsPage />;
    case 'rift://settings/engine':
      return <EnginePage />;
    case 'rift://extensions':
      return <ExtensionsPage />;
    case 'rift://extensions/publish':
      return <PublisherPage />;
    case 'rift://flags':
      return <FlagsPage />;
    case 'rift://network':
      return <NetworkMonitorPage />;
    case 'rift://processes':
      return <ProcessesPage />;
    case 'rift://history':
      return <HistoryPage />;
    case 'rift://bookmarks':
      return <BookmarksPage />;
    case 'rift://downloads':
      return <DownloadsPage />;
    case 'rift://about':
      return <AboutPage />;
    default:
      return <NewTab />;
  }
}

export default function App() {
  const [state, setState] = useState<RiftState | null>(null);
  const [maximized, setMaximized] = useState(false);
  const [systemDark, setSystemDark] = useState<boolean>(() =>
    typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)').matches : true
  );
  const [omniboxFocusTick, setOmniboxFocusTick] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const [downloadsOpen, setDownloadsOpen] = useState(false);
  const [audioOpen, setAudioOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const splitTabIdRef = useRef<string | null>(null);
  const stateRef = useRef<RiftState | null>(null);

  const toast = useCallback((message: string) => {
    const id = makeId('toast');
    setToasts((current) => [...current.slice(-3), { id, message }]);
    window.setTimeout(() => {
      setToasts((current) => current.filter((item) => item.id !== id));
    }, 2600);
  }, []);

  useEffect(() => {
    let mounted = true;
    void window.rift.state
      .get()
      .then((next) => {
        if (mounted) setState(next);
      })
      .catch(() => {
        if (mounted) toast('Rift could not load its settings.');
      });
    const off = window.rift.state.onUpdated((next) => {
      setState(next);
    });
    return () => {
      mounted = false;
      off();
    };
  }, [toast]);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    void window.rift.ui.isMaximized().then(setMaximized).catch(() => undefined);
    return window.rift.ui.onWindowState((next) => setMaximized(Boolean(next.maximized)));
  }, []);

  useEffect(() => {
    if (!window.matchMedia) return;
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (event: MediaQueryListEvent) => setSystemDark(event.matches);
    setSystemDark(media.matches);
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    const mode = applyTheme(state ? state.theme : { mode: 'dark', preset: 'rift-prism', custom: { accent: '#3de8ff', accent2: '#ff45c8', surface: '#11142e', glassBlur: 18, fontScale: 1, density: 'cozy' }, rawCss: '' }, Boolean(state?.techy.techyMode), systemDark);
    document.documentElement.dataset.ready = 'true';
    void mode;
  }, [state, systemDark]);

  const resolvedMode = useMemo<'dark' | 'light'>(() => {
    if (!state) return systemDark ? 'dark' : 'light';
    return resolveMode(state.theme, systemDark);
  }, [state, systemDark]);

  const openRoute = useCallback((route: RiftRoute, newTab = false) => {
    const current = stateRef.current;
    if (newTab || !current) {
      void window.rift.tabs.create(route, { activate: true });
      return;
    }
    void window.rift.tabs.navigate(current.tabs.activeTabId, route);
  }, []);

  const openUrl = useCallback((url: string) => {
    void window.rift.tabs.create(url, { activate: true });
  }, []);

  const toggleAi = useCallback(() => {
    const current = stateRef.current;
    void window.rift.state.updateUi({ aiOpen: !(current?.ui.aiOpen ?? false) });
  }, []);

  // Window commands from main (global shortcuts).
  useEffect(() => {
    return window.rift.ui.onCommand((command) => {
      if (command === 'focus-omnibox') setOmniboxFocusTick((value) => value + 1);
      else if (command === 'new-tab') {
        void window.rift.tabs.create(undefined, { activate: true });
        setOmniboxFocusTick((value) => value + 1);
      } else if (command === 'toggle-downloads') {
        setDownloadsOpen((value) => !value);
        setAudioOpen(false);
        setMenuOpen(false);
      } else if (command === 'summarize-page') {
        void window.rift.state.updateUi({ aiOpen: true });
      }
    });
  }, []);

  // AI scan requests from the tab context menu.
  useEffect(() => {
    return window.rift.ai.onScanRequest(() => {
      void window.rift.state.updateUi({ aiOpen: true });
      toast('Opening Rift AI link scanner…');
    });
  }, [toast]);

  // Escape closes transient UI.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (menuOpen || downloadsOpen || audioOpen) {
        setMenuOpen(false);
        setDownloadsOpen(false);
        setAudioOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [menuOpen, downloadsOpen, audioOpen]);

  // Native views sit above the shell. Hide them while overlays are open.
  const overlay = menuOpen || downloadsOpen || audioOpen;
  useEffect(() => {
    window.rift.ui.setOverlay(overlay);
    return () => window.rift.ui.setOverlay(false);
  }, [overlay]);

  const activeTab = state?.tabs.tabs.find((tab) => tab.id === state.tabs.activeTabId) ?? null;
  const activeRoute: RiftRoute | null = activeTab && activeTab.isInternal ? normalizeRiftRoute(activeTab.url) ?? NEW_TAB_ROUTE : null;
  const splitTab = state?.tabs.splitTabId ? state.tabs.tabs.find((tab) => tab.id === state.tabs.splitTabId) ?? null : null;

  splitTabIdRef.current = state?.tabs.splitTabId ?? null;

  // Report the content area bounds to the main process for native WebContentsViews.
  const sendLayout = useCallback(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const rect = stage.getBoundingClientRect();
    const primary: LayoutBounds = {
      x: Math.round(rect.left),
      y: Math.round(rect.top),
      width: Math.max(0, Math.round(rect.width)),
      height: Math.max(0, Math.round(rect.height))
    };
    let secondary: LayoutBounds | null = null;
    if (splitTabIdRef.current) {
      const half = Math.floor(primary.width / 2);
      secondary = { x: primary.x + half + 1, y: primary.y, width: primary.width - half - 1, height: primary.height };
      primary.width = half;
    }
    window.rift.layout.set(primary, secondary);
  }, []);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    sendLayout();
    const observer = new ResizeObserver(() => sendLayout());
    observer.observe(stage);
    window.addEventListener('resize', sendLayout);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', sendLayout);
    };
  }, [sendLayout]);

  useEffect(() => {
    const frame = requestAnimationFrame(() => sendLayout());
    return () => cancelAnimationFrame(frame);
  }, [state?.ui.sidebarOpen, state?.ui.showBookmarksBar, state?.tabs.splitTabId, state?.ui.aiOpen, state?.tabs.activeTabId, state?.tabs.tabs.length, sendLayout]);

  const contextValue = useMemo<RiftUi | null>(() => {
    if (!state) return null;
    return { state, openRoute, openUrl, toggleAi, toast };
  }, [state, openRoute, openUrl, toggleAi, toast]);

  if (!state || !contextValue) {
    return (
      <div className="boot-screen">
        <div className="boot-glow" />
        <div className="boot-mark">
          <Icon name="sparkles" size={34} />
        </div>
        <div className="boot-title">Rift</div>
        <div className="boot-sub">Warming up your colorful corner of the web…</div>
      </div>
    );
  }

  const cloaked = state.techy.cloaked;
  const showBookmarks = state.ui.showBookmarksBar && !cloaked;
  const techy = state.techy.techyMode;

  return (
    <RiftContext.Provider value={contextValue}>
      <div className={`app ${resolvedMode === 'light' ? 'mode-light' : 'mode-dark'} ${techy ? 'is-techy' : ''}`}>
        <AudioHost state={state} cloaked={cloaked} />

        <TitleBar
          title={activeTab?.title || 'Rift'}
          mode={resolvedMode}
          onToggleTheme={() => void window.rift.state.updateTheme({ mode: resolvedMode === 'dark' ? 'light' : 'dark' })}
          techy={techy}
          onToggleTechy={() => void window.rift.state.updateTechy({ techyMode: !techy })}
          maximized={maximized}
          onMinimize={() => void window.rift.ui.windowControl('minimize')}
          onMaximize={() => void window.rift.ui.windowControl('maximize')}
          onClose={() => void window.rift.ui.windowControl('close')}
        />

        <TabStrip />

        <Toolbar
          mode={resolvedMode}
          omniboxFocusTick={omniboxFocusTick}
          menuOpen={menuOpen}
          onMenuOpenChange={(open) => {
            setMenuOpen(open);
            if (open) {
              setDownloadsOpen(false);
              setAudioOpen(false);
            }
          }}
          downloadsOpen={downloadsOpen}
          onToggleDownloads={() => {
            setDownloadsOpen((value) => !value);
            setAudioOpen(false);
            setMenuOpen(false);
          }}
          audioOpen={audioOpen}
          onToggleAudio={() => {
            setAudioOpen((value) => !value);
            setDownloadsOpen(false);
            setMenuOpen(false);
          }}
        />

        {showBookmarks ? <BookmarksBar /> : null}

        <div className="workbench">
          <Sidebar />
          <main className="content">
            <div className="stage" ref={stageRef} aria-hidden="true" />
            {splitTab ? (
              <div className="split-bar">
                <span className="split-label">
                  <Icon name="split" size={13} />
                  Split view: {activeTab?.title || 'Tab'} and {splitTab.title || 'Tab'}
                </span>
                <div className="split-actions">
                  <button type="button" className="mini-btn" onClick={() => void window.rift.split.swap()}>
                    Swap sides
                  </button>
                  <button type="button" className="mini-btn" onClick={() => void window.rift.split.set(null)}>
                    Close split
                  </button>
                </div>
              </div>
            ) : null}
            {activeRoute ? (
              <div className="page-host" key={activeRoute}>
                {renderPage(activeRoute)}
              </div>
            ) : activeTab?.error ? (
              <div className="error-card">
                <span className="error-icon">
                  <Icon name="warning" size={28} />
                </span>
                <h2>This page could not load</h2>
                <p>{activeTab.error}</p>
                <p className="error-url">{activeTab.url}</p>
                <button type="button" className="btn btn-primary" onClick={() => void window.rift.tabs.reload()}>
                  <Icon name="refresh" size={15} />
                  <span>Try again</span>
                </button>
              </div>
            ) : (
              <div className="native-hint" aria-hidden="true">
                <span className="spinner" />
              </div>
            )}
            {activeTab?.dormant ? (
              <div className="dormant-overlay">
                <span className="dormant-icon">
                  <Icon name="moon" size={28} />
                </span>
                <h2>This tab is sleeping</h2>
                <p>Game Mode put it to sleep to free memory. Click Reload to wake it up.</p>
                <button type="button" className="btn btn-primary" onClick={() => void window.rift.tabs.reload()}>
                  <Icon name="refresh" size={15} />
                  <span>Wake tab</span>
                </button>
              </div>
            ) : null}
          </main>
        </div>

        <AiSidebar
          open={state.ui.aiOpen}
          state={state}
          onClose={() => void window.rift.state.updateUi({ aiOpen: false })}
          onOpenSettings={() => openRoute('rift://settings/ai', true)}
        />

        <DownloadsDrawer
          open={downloadsOpen}
          onClose={() => setDownloadsOpen(false)}
        />
        <AudioDrawer open={audioOpen} onClose={() => setAudioOpen(false)} />

        {cloaked ? (
          <div className="cloak-cover" role="dialog" aria-label="Panic Cloak">
            <div className="cloak-glow" />
            <div className="cloak-mark">
              <Icon name="shieldCheck" size={44} />
            </div>
            <h1>Rift is cloaked</h1>
            <p>Your tabs, pages, and ambient audio are hidden. Nothing is playing.</p>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => void window.rift.state.updateTechy({ cloaked: false })}
            >
              Press Esc or click here to return
            </button>
          </div>
        ) : null}

        <div className="toast-stack" aria-live="polite">
          {toasts.map((item) => (
            <div key={item.id} className="toast">
              <Icon name="check" size={14} />
              <span>{item.message}</span>
            </div>
          ))}
        </div>
      </div>
    </RiftContext.Provider>
  );
}
