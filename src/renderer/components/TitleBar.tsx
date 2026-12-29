import { Icon } from '../icons';
import { cx } from '../util';
import { IconButton } from './ui';

export interface TitleBarProps {
  title: string;
  mode: 'dark' | 'light';
  onToggleTheme: () => void;
  techy: boolean;
  onToggleTechy: () => void;
  maximized: boolean;
  onMinimize: () => void;
  onMaximize: () => void;
  onClose: () => void;
}

export function TitleBar({
  title,
  mode,
  onToggleTheme,
  techy,
  onToggleTechy,
  maximized,
  onMinimize,
  onMaximize,
  onClose
}: TitleBarProps) {
  return (
    <header className="titlebar">
      <div className="titlebar-brand">
        <span className="brand-mark" aria-hidden="true">
          <svg viewBox="0 0 32 32" width="20" height="20">
            <defs>
              <linearGradient id="rift-grad" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="var(--accent)" />
                <stop offset="100%" stopColor="var(--accent2)" />
              </linearGradient>
            </defs>
            <path
              d="M6 26 13.5 6h5L26 26h-5.2l-1.2-3.6h-7.2L11.2 26H6Zm7.8-8.2h4.4L16 11.2l-2.2 6.6Z"
              fill="url(#rift-grad)"
            />
          </svg>
        </span>
        <span className="brand-name">Rift</span>
        {techy ? <span className="brand-tag">TECHY</span> : null}
      </div>

      <div className="titlebar-title" title={title}>
        {title}
      </div>

      <div className="titlebar-tools no-drag">
        <button
          type="button"
          className={cx('titlebar-toggle', techy && 'is-on')}
          onClick={onToggleTechy}
          data-tip="Techy Mode: reveal power tools (Ctrl+Shift+D)"
          aria-pressed={techy}
        >
          <Icon name="terminal" size={15} />
          <span>Techy</span>
          <span className={cx('mini-switch', techy && 'is-on')}>
            <span className="mini-knob" />
          </span>
        </button>

        <IconButton
          icon={mode === 'dark' ? 'sun' : 'moon'}
          tip={mode === 'dark' ? 'Switch to Light mode (Ctrl+Shift+L)' : 'Switch to Dark mode (Ctrl+Shift+L)'}
          onClick={onToggleTheme}
          size={16}
        />

        <span className="titlebar-sep" />

        <button type="button" className="win-btn" onClick={onMinimize} aria-label="Minimize" data-tip="Minimize">
          <Icon name="minimize" size={15} />
        </button>
        <button
          type="button"
          className="win-btn"
          onClick={onMaximize}
          aria-label={maximized ? 'Restore' : 'Maximize'}
          data-tip={maximized ? 'Restore window' : 'Maximize window'}
        >
          <Icon name={maximized ? 'restore' : 'maximize'} size={14} />
        </button>
        <button type="button" className="win-btn win-close" onClick={onClose} aria-label="Close" data-tip="Close Rift">
          <Icon name="close" size={15} />
        </button>
      </div>
    </header>
  );
}
