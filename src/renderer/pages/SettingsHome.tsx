import type { RiftRoute } from '../../shared/contract';
import { Icon } from '../icons';
import { useRift } from '../riftContext';
import { SettingsLayout } from '../components/SettingsLayout';
import { Badge, PageHeader } from '../components/ui';

interface SettingCardDef {
  route: RiftRoute;
  icon: string;
  title: string;
  desc: string;
  techy?: boolean;
}

const CARDS: SettingCardDef[] = [
  { route: 'rift://settings/appearance', icon: 'palette', title: 'Appearance', desc: 'Pick a vibrant theme, flip light and dark, or design your own look.' },
  { route: 'rift://settings/privacy', icon: 'shield', title: 'Privacy & security', desc: 'Block ads and trackers, force HTTPS, and blur your fingerprint.' },
  { route: 'rift://settings/ai', icon: 'bot', title: 'Local AI', desc: 'Tune Rift AI, which talks only to your local freeellm server.' },
  { route: 'rift://settings/audio', icon: 'wave', title: 'Ambient audio', desc: 'Mix offline soundscapes for focus, calm, and flow.' },
  { route: 'rift://settings/performance', icon: 'gauge', title: 'Performance', desc: 'Game Mode, memory tools, hardware options, and the Techy HUD.' },
  { route: 'rift://settings/search', icon: 'search', title: 'Search', desc: 'Choose the search engine behind the smart address bar.' },
  { route: 'rift://settings/downloads', icon: 'download', title: 'Downloads', desc: 'Choose where files go and how Rift saves them.' },
  { route: 'rift://settings/shortcuts', icon: 'keyboard', title: 'Shortcuts', desc: 'See every keyboard shortcut and make it fit your hands.' },
  { route: 'rift://settings/data', icon: 'database', title: 'Data & backup', desc: 'Export or import settings, clear data, or reset a section.' },
  { route: 'rift://settings/network', icon: 'globe', title: 'Network & DNS', desc: 'DNS-over-HTTPS, proxies, and custom headers.', techy: true },
  { route: 'rift://settings/identity', icon: 'fingerprint', title: 'Identity', desc: 'User-Agent, platform, locale, timezone, and referrer rules.', techy: true },
  { route: 'rift://settings/injections', icon: 'code', title: 'User styles & scripts', desc: 'Per-site CSS and sandboxed JavaScript you control.', techy: true },
  { route: 'rift://settings/engine', icon: 'cpu', title: 'Engine', desc: 'Chromium switches, V8 memory caps, and raw config.', techy: true }
];

export function SettingsHome() {
  const { openRoute, state } = useRift();
  const techy = state.techy.techyMode;

  return (
    <SettingsLayout route="rift://settings">
      <PageHeader
        icon="sliders"
        title="Settings"
        subtitle="Your Rift control room. Everything is stored on this PC only, with zero telemetry."
      />
      <div className="settings-home-grid">
        {CARDS.map((card) => (
          <button
            key={card.route}
            type="button"
            className={card.techy && !techy ? 'setting-tile is-locked' : 'setting-tile'}
            onClick={() => openRoute(card.route)}
          >
            <span className="setting-tile-icon">
              <Icon name={card.icon} size={20} />
            </span>
            <span className="setting-tile-text">
              <span className="setting-tile-title">
                {card.title}
                {card.techy ? <Badge tone={techy ? 'accent' : 'neutral'}>{techy ? 'Techy' : 'Locked'}</Badge> : null}
              </span>
              <span className="setting-tile-desc">{card.desc}</span>
            </span>
            <Icon name={card.techy && !techy ? 'lock' : 'chevronRight'} size={16} className="setting-tile-arrow" />
          </button>
        ))}
      </div>
    </SettingsLayout>
  );
}
