import { useState } from 'react';
import type { RiftRoute } from '../../shared/contract';
import { RIFT_VERSION } from '../../shared/contract';
import { Icon } from '../icons';
import { useRift } from '../riftContext';

interface ShortcutCard {
  label: string;
  hint: string;
  icon: string;
  color: string;
  action: () => void;
}

export function NewTab() {
  const { state, openRoute, openUrl } = useRift();
  const [query, setQuery] = useState('');
  const activeTabId = state.tabs.activeTabId;

  const submit = () => {
    const text = query.trim();
    if (!text) return;
    setQuery('');
    void window.rift.tabs.navigate(activeTabId, text);
  };

  const siteCards: ShortcutCard[] = [
    { label: 'Twitch', hint: 'twitch.tv', icon: 'play', color: '#9146ff', action: () => openUrl('https://www.twitch.tv') },
    { label: 'YouTube', hint: 'youtube.com', icon: 'video', color: '#ff0033', action: () => openUrl('https://www.youtube.com') },
    { label: 'Discord', hint: 'discord.com', icon: 'chat', color: '#5865f2', action: () => openUrl('https://discord.com/app') },
    { label: 'Reddit', hint: 'reddit.com', icon: 'forum', color: '#ff4500', action: () => openUrl('https://www.reddit.com') },
    { label: 'GitHub', hint: 'github.com', icon: 'code', color: '#6e7bff', action: () => openUrl('https://github.com') },
    { label: 'X', hint: 'x.com', icon: 'x', color: '#8b98a5', action: () => openUrl('https://x.com') }
  ];

  const riftCards: ShortcutCard[] = [
    { label: 'Settings', hint: 'Your control room', icon: 'sliders', color: 'var(--accent)', action: () => openRoute('rift://settings') },
    { label: 'Local AI', hint: 'Private assistant', icon: 'bot', color: 'var(--accent2)', action: () => openRoute('rift://settings/ai') },
    { label: 'Ambient audio', hint: 'Offline soundscapes', icon: 'wave', color: 'var(--accent3)', action: () => openRoute('rift://settings/audio') },
    { label: 'Publisher Studio', hint: 'Build an extension', icon: 'package', color: 'var(--accent)', action: () => openRoute('rift://extensions/publish') }
  ];

  return (
    <div className="newtab">
      <div className="newtab-glow newtab-glow-a" />
      <div className="newtab-glow newtab-glow-b" />

      {!state.ui.onboardingDismissed ? (
        <div className="onboarding">
          <div className="onboarding-icon">
            <Icon name="sparkles" size={20} />
          </div>
          <div className="onboarding-text">
            <strong>Welcome to Rift {RIFT_VERSION}.</strong> A fast, colorful browser that keeps your data on this PC. Try Techy Mode
            (Ctrl+Shift+D) for power tools, the AI button for your local assistant, and Ctrl+Shift+L to flip light and dark.
          </div>
          <button type="button" className="btn btn-primary" onClick={() => void window.rift.state.updateUi({ onboardingDismissed: true })}>
            <Icon name="check" size={15} />
            <span>Got it</span>
          </button>
        </div>
      ) : null}

      <div className="newtab-hero">
        <div className="newtab-brand">
          <span className="newtab-logo">
            <Icon name="zap" size={28} />
          </span>
          <h1>Rift</h1>
        </div>
        <p className="newtab-tagline">Search the web, or type any link. Rift picks the right path for you.</p>
        <form
          className="newtab-search"
          onSubmit={(event) => {
            event.preventDefault();
            submit();
          }}
        >
          <Icon name="search" size={20} />
          <input
            autoFocus
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search the web or type a link"
            spellCheck={false}
            aria-label="Search the web or type a link"
          />
          <button type="submit" className="newtab-go" aria-label="Go">
            <Icon name="forward" size={18} />
          </button>
        </form>
      </div>

      <section className="newtab-section">
        <h2 className="newtab-heading">Jump back in</h2>
        <div className="newtab-grid">
          {siteCards.map((card) => (
            <button key={card.label} type="button" className="newtab-card" onClick={card.action}>
              <span className="newtab-card-icon" style={{ background: card.color }}>
                <Icon name={card.icon} size={19} />
              </span>
              <span className="newtab-card-text">
                <span className="newtab-card-label">{card.label}</span>
                <span className="newtab-card-hint">{card.hint}</span>
              </span>
            </button>
          ))}
        </div>
      </section>

      <section className="newtab-section">
        <h2 className="newtab-heading">Make Rift yours</h2>
        <div className="newtab-grid">
          {riftCards.map((card) => (
            <button key={card.label} type="button" className="newtab-card is-rift" onClick={card.action}>
              <span className="newtab-card-icon" style={{ background: card.color }}>
                <Icon name={card.icon} size={19} />
              </span>
              <span className="newtab-card-text">
                <span className="newtab-card-label">{card.label}</span>
                <span className="newtab-card-hint">{card.hint}</span>
              </span>
            </button>
          ))}
        </div>
      </section>

      <div className="newtab-tips">
        <button
          type="button"
          className="newtab-tip"
          onClick={() => void window.rift.state.updateUi({ aiOpen: !state.ui.aiOpen })}
        >
          <Icon name="bot" size={15} />
          <span>Ask Rift AI about this page</span>
          <kbd>Ctrl+Shift+A</kbd>
        </button>
        <button
          type="button"
          className="newtab-tip"
          onClick={() => void window.rift.state.updateTechy({ techyMode: !state.techy.techyMode })}
        >
          <Icon name="terminal" size={15} />
          <span>{state.techy.techyMode ? 'Techy Mode is on' : 'Reveal power tools with Techy Mode'}</span>
          <kbd>Ctrl+Shift+D</kbd>
        </button>
        <button
          type="button"
          className="newtab-tip"
          onClick={() => void window.rift.state.updateTheme({ mode: state.theme.mode === 'dark' ? 'light' : 'dark' })}
        >
          <Icon name="palette" size={15} />
          <span>Change the look in Appearance</span>
          <kbd>Ctrl+Shift+L</kbd>
        </button>
      </div>
    </div>
  );
}

export const NEW_TAB_ROUTE_LIST: RiftRoute[] = ['rift://newtab'];
