import { Icon } from '../icons';
import { useRift } from '../riftContext';
import { cx } from '../util';

interface QuickLink {
  label: string;
  url: string;
  color: string;
  icon: string;
}

const QUICK_LINKS: QuickLink[] = [
  { label: 'Discord', url: 'https://discord.com/app', color: '#5865f2', icon: 'chat' },
  { label: 'Twitch', url: 'https://www.twitch.tv', color: '#9146ff', icon: 'play' },
  { label: 'YouTube', url: 'https://www.youtube.com', color: '#ff0033', icon: 'video' },
  { label: 'X', url: 'https://x.com', color: '#8b98a5', icon: 'x' },
  { label: 'Reddit', url: 'https://www.reddit.com', color: '#ff4500', icon: 'forum' },
  { label: 'GitHub', url: 'https://github.com', color: '#6e7bff', icon: 'code' }
];

const NAV_ITEMS = [
  { label: 'Home', route: 'rift://newtab', icon: 'sparkles' },
  { label: 'History', route: 'rift://history', icon: 'clock' },
  { label: 'Bookmarks', route: 'rift://bookmarks', icon: 'bookmark' },
  { label: 'Downloads', route: 'rift://downloads', icon: 'download' },
  { label: 'Extensions', route: 'rift://extensions', icon: 'puzzle' },
  { label: 'Publisher Studio', route: 'rift://extensions/publish', icon: 'package' },
  { label: 'Settings', route: 'rift://settings', icon: 'sliders' }
] as const;

const TECHY_ITEMS = [
  { label: 'Network monitor', route: 'rift://network', icon: 'activity' },
  { label: 'Task manager', route: 'rift://processes', icon: 'list' },
  { label: 'Experiments', route: 'rift://flags', icon: 'flag' },
  { label: 'Engine', route: 'rift://settings/engine', icon: 'cpu' }
] as const;

export function Sidebar() {
  const { state, openRoute, openUrl } = useRift();
  const open = state.ui.sidebarOpen;
  const techy = state.techy.techyMode;
  const sys = state.system;

  return (
    <aside className={cx('sidebar', !open && 'is-collapsed')} aria-label="Sidebar">
      <div className="sidebar-inner">
        <div className="sidebar-section">
          <div className="sidebar-heading">
            <span>Quick launch</span>
          </div>
          <div className="quick-grid">
            {QUICK_LINKS.map((link) => (
              <button
                key={link.label}
                type="button"
                className="quick-card"
                style={{ '--quick-color': link.color } as React.CSSProperties}
                onClick={() => openUrl(link.url)}
              >
                <span className="quick-badge" style={{ background: link.color }}>
                  <Icon name={link.icon} size={17} />
                </span>
                <span className="quick-label">{link.label}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="sidebar-section">
          <div className="sidebar-heading">
            <span>Rift</span>
          </div>
          <nav className="sidebar-nav">
            {NAV_ITEMS.map((item) => (
              <button
                key={item.route}
                type="button"
                className="sidebar-link"
                onClick={() => openRoute(item.route, true)}
              >
                <Icon name={item.icon} size={16} />
                <span>{item.label}</span>
              </button>
            ))}
          </nav>
        </div>

        {techy ? (
          <div className="sidebar-section">
            <div className="sidebar-heading">
              <span>Power tools</span>
              <span className="sidebar-techy-dot">TECHY</span>
            </div>
            <nav className="sidebar-nav">
              {TECHY_ITEMS.map((item) => (
                <button
                  key={item.route}
                  type="button"
                  className="sidebar-link sidebar-link-techy"
                  onClick={() => openRoute(item.route, true)}
                >
                  <Icon name={item.icon} size={16} />
                  <span>{item.label}</span>
                </button>
              ))}
            </nav>
          </div>
        ) : null}

        <div className="sidebar-spacer" />

        <div className="sys-pill" data-tip="Live CPU and memory use on this PC">
          <div className="sys-pill-row">
            <span className="sys-dot" style={{ background: sys.cpu > 80 ? 'var(--danger)' : 'var(--ok)' }} />
            <span>CPU {Math.round(sys.cpu)}%</span>
            <span className="sys-sep" />
            <span>RAM {Math.round(sys.ramPercent)}%</span>
          </div>
          <div className="sys-bar">
            <span className="sys-bar-cpu" style={{ width: `${Math.min(100, Math.max(2, sys.cpu))}%` }} />
          </div>
          <div className="sys-bar">
            <span className="sys-bar-ram" style={{ width: `${Math.min(100, Math.max(2, sys.ramPercent))}%` }} />
          </div>
          <div className="sys-pill-caption">
            {sys.ramTotalGb > 0 ? `${sys.ramUsedGb.toFixed(1)} of ${sys.ramTotalGb.toFixed(0)} GB in use` : 'Measuring…'}
          </div>
        </div>
      </div>
    </aside>
  );
}
