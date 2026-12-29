import { useEffect, useRef, useState } from 'react';
import type { Bookmark } from '../../shared/contract';
import { Icon } from '../icons';
import { useRift } from '../riftContext';
import { cx } from '../util';
import { IconButton, Tip } from './ui';

export interface ToolbarProps {
  mode: 'dark' | 'light';
  omniboxFocusTick: number;
  menuOpen: boolean;
  onMenuOpenChange: (open: boolean) => void;
  downloadsOpen: boolean;
  onToggleDownloads: () => void;
  audioOpen: boolean;
  onToggleAudio: () => void;
}

interface MenuEntry {
  icon: string;
  label: string;
  hint?: string;
  action: () => void;
  danger?: boolean;
}

export function Toolbar({
  mode,
  omniboxFocusTick,
  menuOpen,
  onMenuOpenChange,
  downloadsOpen,
  onToggleDownloads,
  audioOpen,
  onToggleAudio
}: ToolbarProps) {
  const { state, openRoute, toast } = useRift();
  const activeTab = state.tabs.tabs.find((tab) => tab.id === state.tabs.activeTabId) ?? null;
  const techy = state.techy.techyMode;
  const [address, setAddress] = useState('');
  const [focused, setFocused] = useState(false);
  const [bookmarkUrls, setBookmarkUrls] = useState<Set<string>>(new Set());
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let alive = true;
    const refresh = (items: Bookmark[]) => {
      if (alive) setBookmarkUrls(new Set(items.map((item) => item.url)));
    };
    void window.rift.bookmarks.list().then((items) => {
      if (alive) refresh(items);
    });
    const unsubscribe = window.rift.bookmarks.onUpdated(refresh);
    return () => {
      alive = false;
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (focused) return;
    if (!activeTab) {
      setAddress('');
      return;
    }
    setAddress(activeTab.isNewTab ? '' : activeTab.url);
  }, [activeTab, focused]);

  useEffect(() => {
    if (omniboxFocusTick <= 0) return;
    const input = inputRef.current;
    if (!input) return;
    input.focus();
    input.select();
  }, [omniboxFocusTick]);

  const submitAddress = () => {
    const text = address.trim();
    if (!text) return;
    inputRef.current?.blur();
    void window.rift.tabs.navigate(activeTab?.id ?? null, text);
  };

  const toggleSplit = () => {
    if (state.tabs.splitTabId) {
      void window.rift.split.set(null);
      return;
    }
    if (!activeTab) return;
    const other = state.tabs.tabs.find((tab) => tab.id !== activeTab.id);
    if (!other) {
      toast('Open a second tab first, then start split screen.');
      return;
    }
    void window.rift.split.set(other.id);
  };

  const toggleBookmark = () => {
    if (!activeTab) return;
    if (activeTab.isInternal) {
      toast('Rift pages live inside the browser, so there is nothing to bookmark.');
      return;
    }
    void window.rift.bookmarks.toggle({ title: activeTab.title, url: activeTab.url, favicon: activeTab.favicon });
  };

  const runAndClose = (action: () => void) => {
    onMenuOpenChange(false);
    action();
  };

  const menuEntries: MenuEntry[] = [
    { icon: 'plus', label: 'New tab', hint: 'Ctrl+T', action: () => void window.rift.tabs.create() },
    { icon: 'clock', label: 'History', hint: 'Ctrl+H', action: () => openRoute('rift://history', true) },
    { icon: 'bookmark', label: 'Bookmarks', action: () => openRoute('rift://bookmarks', true) },
    { icon: 'download', label: 'Downloads', hint: 'Ctrl+J', action: () => openRoute('rift://downloads', true) },
    { icon: 'puzzle', label: 'Extensions', action: () => openRoute('rift://extensions', true) },
    { icon: 'package', label: 'Publisher Studio', action: () => openRoute('rift://extensions/publish', true) },
    { icon: 'sliders', label: 'Settings', hint: 'Ctrl+,', action: () => openRoute('rift://settings', true) },
    { icon: 'info', label: 'About Rift', action: () => openRoute('rift://about', true) },
    { icon: 'code', label: 'Developer tools', hint: 'F12', action: () => void window.rift.ui.openDevTools() }
  ];

  const bookmarked = activeTab ? bookmarkUrls.has(activeTab.url) : false;
  const isRift = Boolean(activeTab?.isInternal);
  const isHttps = Boolean(activeTab?.url.startsWith('https://'));

  return (
    <div className="toolbar">
      <div className="toolbar-nav no-drag">
        <IconButton
          icon="sidebar"
          tip={state.ui.sidebarOpen ? 'Hide the sidebar (Ctrl+B)' : 'Show the sidebar (Ctrl+B)'}
          active={state.ui.sidebarOpen}
          onClick={() => void window.rift.state.updateUi({ sidebarOpen: !state.ui.sidebarOpen })}
        />
        <IconButton
          icon="back"
          tip="Back (Alt+Left)"
          onClick={() => void window.rift.tabs.back()}
          disabled={!activeTab?.canGoBack}
        />
        <IconButton
          icon="forward"
          tip="Forward (Alt+Right)"
          onClick={() => void window.rift.tabs.forward()}
          disabled={!activeTab?.canGoForward}
        />
        <IconButton
          icon={activeTab?.loading ? 'stop' : 'reload'}
          tip={activeTab?.loading ? 'Stop loading' : 'Reload page (Ctrl+R)'}
          onClick={() => {
            if (activeTab?.loading) void window.rift.tabs.stop();
            else void window.rift.tabs.reload();
          }}
          disabled={!activeTab || activeTab.dormant}
        />
        <IconButton icon="home" tip="Home: new tab page" onClick={() => void window.rift.tabs.home()} />
      </div>

      <form
        className={cx('omnibox', focused && 'is-focused')}
        onSubmit={(event) => {
          event.preventDefault();
          submitAddress();
        }}
      >
        <span className={cx('omni-lead', isRift && 'is-rift', isHttps && 'is-secure')} data-tip={isRift ? 'Rift page' : isHttps ? 'Secure HTTPS connection' : 'Address and search'}>
          <Icon name={isRift ? 'sparkles' : isHttps ? 'lock' : 'search'} size={15} />
        </span>
        <input
          ref={inputRef}
          className="omni-input"
          value={address}
          spellCheck={false}
          autoComplete="off"
          placeholder={activeTab?.isNewTab ? 'Search the web or type a link' : 'Search or enter address'}
          onChange={(event) => setAddress(event.target.value)}
          onFocus={(event) => {
            setFocused(true);
            event.currentTarget.select();
          }}
          onBlur={() => setFocused(false)}
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              setAddress(activeTab ? (activeTab.isNewTab ? '' : activeTab.url) : '');
              event.currentTarget.blur();
            }
          }}
          aria-label="Address and search bar"
        />
        {techy && activeTab && !isRift ? (
          <span
            className="omni-tls"
            data-tip={`Connection security${activeTab.tlsCipher ? ` · Cipher ${activeTab.tlsCipher}` : ''}`}
          >
            {activeTab.tlsVersion || 'TLS'}
          </span>
        ) : null}
        <Tip label={bookmarked ? 'Remove bookmark' : 'Bookmark this page'} side="bottom">
          <button
            type="button"
            className={cx('omni-star', bookmarked && 'is-on')}
            onClick={toggleBookmark}
            aria-label={bookmarked ? 'Remove bookmark' : 'Bookmark this page'}
          >
            <Icon name="star" size={16} filled={bookmarked} />
          </button>
        </Tip>
      </form>

      <div className="toolbar-actions no-drag">
        <IconButton
          icon="split"
          tip={state.tabs.splitTabId ? 'Close split screen (Ctrl+Shift+\\)' : 'Split screen: view two tabs side by side (Ctrl+Shift+\\)'}
          active={Boolean(state.tabs.splitTabId)}
          onClick={toggleSplit}
          disabled={!activeTab}
        />
        <IconButton
          icon="bot"
          tip="Rift AI: your private local assistant (Ctrl+Shift+A)"
          active={state.ui.aiOpen}
          onClick={() => void window.rift.state.updateUi({ aiOpen: !state.ui.aiOpen })}
        />
        <IconButton
          icon="wave"
          tip="Ambient soundscapes: offline focus audio"
          active={audioOpen || state.audio.enabled}
          onClick={onToggleAudio}
        />
        <IconButton
          icon="download"
          tip="Downloads popup (Ctrl+J)"
          active={downloadsOpen}
          onClick={onToggleDownloads}
        />
        <IconButton
          icon={mode === 'dark' ? 'sun' : 'moon'}
          tip={mode === 'dark' ? 'Switch to Light mode (Ctrl+Shift+L)' : 'Switch to Dark mode (Ctrl+Shift+L)'}
          onClick={() => void window.rift.state.updateTheme({ mode: mode === 'dark' ? 'light' : 'dark' })}
        />

        {techy && state.techy.hud ? (
          <div className="hud-pill" aria-label="Techy heads-up display">
            <span className="hud-item" data-tip="Active tab frames per second">
              <b>{activeTab && !activeTab.dormant ? Math.round(activeTab.fps) : 0}</b> FPS
            </span>
            <span className="hud-item" data-tip="JavaScript heap used by the active tab">
              <b>{activeTab && !activeTab.dormant ? activeTab.jsHeapMb.toFixed(1) : '0.0'}</b> MB
            </span>
            <span className="hud-item" data-tip={activeTab?.tlsCipher ? `TLS cipher: ${activeTab.tlsCipher}` : 'Transport security'}>
              <b>{activeTab?.tlsVersion || '—'}</b>
            </span>
            <button type="button" className="hud-btn" data-tip="Open DevTools (F12)" onClick={() => void window.rift.ui.openDevTools()}>
              <Icon name="code" size={13} />
            </button>
            <button type="button" className="hud-btn" data-tip="Open Experiments (rift://flags)" onClick={() => openRoute('rift://flags', true)}>
              <Icon name="flag" size={13} />
            </button>
          </div>
        ) : null}

        <Tip label="Rift menu" side="bottom">
          <button
            type="button"
            className={cx('icon-btn', menuOpen && 'is-active')}
            onClick={() => onMenuOpenChange(!menuOpen)}
            aria-label="Rift menu"
            aria-expanded={menuOpen}
          >
            <Icon name="menu" size={18} />
          </button>
        </Tip>
      </div>

      {menuOpen ? (
        <>
          <div className="menu-backdrop" onClick={() => onMenuOpenChange(false)} />
          <div className="menu" role="menu">
            {menuEntries.map((entry, index) => (
              <div key={entry.label}>
                {index === 8 ? <div className="menu-sep" /> : null}
                <button type="button" role="menuitem" className="menu-item" onClick={() => runAndClose(entry.action)}>
                  <Icon name={entry.icon} size={16} />
                  <span className="menu-label">{entry.label}</span>
                  {entry.hint ? <span className="menu-hint">{entry.hint}</span> : null}
                </button>
              </div>
            ))}
            <div className="menu-sep" />
            <button type="button" role="menuitem" className="menu-item" onClick={() => runAndClose(toggleSplit)}>
              <Icon name="split" size={16} />
              <span className="menu-label">{state.tabs.splitTabId ? 'Close split screen' : 'Split screen'}</span>
              <span className="menu-hint">Ctrl+Shift+\</span>
            </button>
            <button type="button" role="menuitem" className="menu-item" onClick={() => runAndClose(() => void window.rift.state.updateTechy({ techyMode: !techy }))}>
              <Icon name="terminal" size={16} />
              <span className="menu-label">{techy ? 'Turn off Techy Mode' : 'Turn on Techy Mode'}</span>
              <span className="menu-hint">Ctrl+Shift+D</span>
            </button>
          </div>
        </>
      ) : null}
    </div>
  );
}
