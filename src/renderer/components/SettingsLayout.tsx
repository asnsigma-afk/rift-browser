import type { ReactNode } from 'react';
import { SETTINGS_ROUTES, ROUTE_META, isTechyRoute } from '../../shared/contract';
import type { RiftRoute } from '../../shared/contract';
import { Icon } from '../icons';
import { useRift } from '../riftContext';
import { cx } from '../util';

interface NavItem {
  route: RiftRoute;
  label: string;
  icon: string;
  techy: boolean;
}

const SETTINGS_NAV: NavItem[] = SETTINGS_ROUTES.map((route) => ({
  route,
  label: route === 'rift://settings' ? 'All settings' : ROUTE_META[route].title,
  icon: ROUTE_META[route].icon,
  techy: isTechyRoute(route)
}));

export function SettingsLayout({ route, children }: { route: RiftRoute; children: ReactNode }) {
  const { state } = useRift();
  const techyOn = state.techy.techyMode;

  return (
    <div className="settings-shell">
      <nav className="settings-nav" aria-label="Settings sections">
        <div className="settings-nav-title">Settings</div>
        {SETTINGS_NAV.map((item) => {
          if (item.techy && !techyOn) return null;
          return (
            <a
              key={item.route}
              className={cx('settings-nav-item', item.route === route && 'is-active', item.techy && 'is-techy')}
              href={item.route}
              onClick={(event) => {
                event.preventDefault();
                void window.rift.tabs.navigate(null, item.route);
              }}
            >
              <Icon name={item.icon} size={16} />
              <span>{item.label}</span>
              {item.techy ? <Icon name="terminal" size={12} className="settings-nav-techy" /> : null}
            </a>
          );
        })}
        {!techyOn ? (
          <div className="settings-nav-note">
            <Icon name="lock" size={13} />
            <span>Network, Identity, Scripts & Engine unlock in Techy Mode.</span>
          </div>
        ) : null}
      </nav>
      <div className="settings-content">{children}</div>
    </div>
  );
}

export function TechyLocked({ title }: { title: string }) {
  return (
    <div className="techy-locked">
      <span className="techy-locked-icon">
        <Icon name="terminal" size={30} />
      </span>
      <h2>{title} is a Techy Mode page</h2>
      <p>
        Turn on Techy Mode to reveal deep engine, network, and identity controls. Your everyday browsing stays simple until
        you ask for more.
      </p>
      <button
        type="button"
        className="btn btn-primary"
        onClick={() => void window.rift.state.updateTechy({ techyMode: true })}
      >
        <Icon name="terminal" size={15} />
        <span>Turn on Techy Mode</span>
      </button>
    </div>
  );
}
