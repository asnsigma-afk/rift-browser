import type { ReactNode } from 'react';
import { Icon } from '../icons';
import { cx } from '../util';

export function Tip({
  label,
  children,
  side = 'bottom'
}: {
  label: string;
  children: ReactNode;
  side?: 'bottom' | 'top' | 'right' | 'left';
}) {
  return (
    <span className={cx('tip-wrap', `tip-${side}`)} data-tip={label}>
      {children}
    </span>
  );
}

export function IconButton({
  icon,
  tip,
  onClick,
  active = false,
  danger = false,
  disabled = false,
  size = 18,
  className,
  side = 'bottom',
  filled = false
}: {
  icon: string;
  tip?: string;
  onClick?: () => void;
  active?: boolean;
  danger?: boolean;
  disabled?: boolean;
  size?: number;
  className?: string;
  side?: 'bottom' | 'top' | 'right' | 'left';
  filled?: boolean;
}) {
  const button = (
    <button
      type="button"
      className={cx('icon-btn', active && 'is-active', danger && 'is-danger', className)}
      onClick={onClick}
      disabled={disabled}
      aria-label={tip ?? icon}
    >
      <Icon name={icon} size={size} filled={filled} />
    </button>
  );
  return tip ? (
    <Tip label={tip} side={side}>
      {button}
    </Tip>
  ) : (
    button
  );
}

export function Switch({
  checked,
  onChange,
  label,
  hint,
  disabled = false
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: ReactNode;
  hint?: ReactNode;
  disabled?: boolean;
}) {
  return (
    <div className={cx('switch-row', disabled && 'is-disabled')}>
      <div className="switch-text">
        <div className="switch-label">{label}</div>
        {hint ? <div className="switch-hint">{hint}</div> : null}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={typeof label === 'string' ? label : 'Toggle'}
        className={cx('switch', checked && 'is-on')}
        onClick={() => {
          if (!disabled) onChange(!checked);
        }}
        disabled={disabled}
      >
        <span className="switch-knob" />
      </button>
    </div>
  );
}

export function Slider({
  label,
  value,
  min,
  max,
  step,
  onChange,
  format,
  hint
}: {
  label: ReactNode;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
  format?: (value: number) => string;
  hint?: ReactNode;
}) {
  return (
    <div className="slider-row">
      <div className="slider-top">
        <span className="slider-label">{label}</span>
        <span className="slider-value">{format ? format(value) : String(value)}</span>
      </div>
      <input
        className="slider"
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        style={{ '--fill': `${Math.round(((value - min) / (max - min || 1)) * 100)}%` } as React.CSSProperties}
        onChange={(event) => onChange(Number(event.target.value))}
      />
      {hint ? <div className="switch-hint">{hint}</div> : null}
    </div>
  );
}

export function Segmented<T extends string>({
  value,
  options,
  onChange
}: {
  value: T;
  options: Array<{ value: T; label: string; icon?: string }>;
  onChange: (value: T) => void;
}) {
  return (
    <div className="segmented" role="tablist">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="tab"
          aria-selected={option.value === value}
          className={cx('segmented-item', option.value === value && 'is-active')}
          onClick={() => onChange(option.value)}
        >
          {option.icon ? <Icon name={option.icon} size={15} /> : null}
          <span>{option.label}</span>
        </button>
      ))}
    </div>
  );
}

export function Card({
  title,
  icon,
  desc,
  children,
  className,
  actions
}: {
  title?: ReactNode;
  icon?: string;
  desc?: ReactNode;
  children?: ReactNode;
  className?: string;
  actions?: ReactNode;
}) {
  return (
    <section className={cx('card', className)}>
      {title ? (
        <header className="card-head">
          <div className="card-head-main">
            {icon ? (
              <span className="card-icon">
                <Icon name={icon} size={18} />
              </span>
            ) : null}
            <div>
              <h3 className="card-title">{title}</h3>
              {desc ? <p className="card-desc">{desc}</p> : null}
            </div>
          </div>
          {actions ? <div className="card-actions">{actions}</div> : null}
        </header>
      ) : null}
      {children ? <div className="card-body">{children}</div> : null}
    </section>
  );
}

export function PageHeader({
  icon,
  title,
  subtitle,
  actions
}: {
  icon?: string;
  title: string;
  subtitle?: string;
  actions?: ReactNode;
}) {
  return (
    <header className="page-head">
      <div className="page-head-main">
        {icon ? (
          <span className="page-head-icon">
            <Icon name={icon} size={24} />
          </span>
        ) : null}
        <div>
          <h1 className="page-title">{title}</h1>
          {subtitle ? <p className="page-subtitle">{subtitle}</p> : null}
        </div>
      </div>
      {actions ? <div className="page-head-actions">{actions}</div> : null}
    </header>
  );
}

export function Badge({ children, tone = 'neutral' }: { children: ReactNode; tone?: 'neutral' | 'accent' | 'ok' | 'warn' | 'danger' }) {
  return <span className={cx('badge', `badge-${tone}`)}>{children}</span>;
}

export function EmptyState({ icon, title, hint }: { icon: string; title: string; hint?: string }) {
  return (
    <div className="empty">
      <span className="empty-icon">
        <Icon name={icon} size={28} />
      </span>
      <div className="empty-title">{title}</div>
      {hint ? <div className="empty-hint">{hint}</div> : null}
    </div>
  );
}

export function Button({
  children,
  onClick,
  variant = 'default',
  icon,
  disabled = false,
  type = 'button',
  className
}: {
  children: ReactNode;
  onClick?: () => void;
  variant?: 'default' | 'primary' | 'ghost' | 'danger';
  icon?: string;
  disabled?: boolean;
  type?: 'button' | 'submit';
  className?: string;
}) {
  return (
    <button type={type} className={cx('btn', `btn-${variant}`, className)} onClick={onClick} disabled={disabled}>
      {icon ? <Icon name={icon} size={15} /> : null}
      <span>{children}</span>
    </button>
  );
}
