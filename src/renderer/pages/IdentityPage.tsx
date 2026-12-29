import type { RefererPolicy } from '../../shared/contract';
import { useRift } from '../riftContext';
import { SettingsLayout, TechyLocked } from '../components/SettingsLayout';
import { Button, Card, PageHeader } from '../components/ui';

const UA_PRESETS: Array<{ label: string; value: string }> = [
  { label: 'Default', value: '' },
  {
    label: 'Windows Chrome',
    value: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.0.0 Safari/537.36'
  },
  {
    label: 'macOS Chrome',
    value: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.0.0 Safari/537.36'
  },
  {
    label: 'Linux Chrome',
    value: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.0.0 Safari/537.36'
  },
  {
    label: 'Android Chrome',
    value: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.0.0 Mobile Safari/537.36'
  }
];

const REFERER_OPTIONS: Array<{ value: RefererPolicy; label: string }> = [
  { value: 'default', label: 'Browser default' },
  { value: 'no-referrer', label: 'Never send a referrer' },
  { value: 'origin', label: 'Send only the site address' },
  { value: 'same-origin', label: 'Send on the same site only' },
  { value: 'strict-origin-when-cross-origin', label: 'Standard (strict, origin only across sites)' },
  { value: 'unsafe-url', label: 'Send the full address (not recommended)' }
];

export function IdentityPage() {
  const { state, toast } = useRift();
  if (!state.techy.techyMode) {
    return (
      <SettingsLayout route="rift://settings/identity">
        <TechyLocked title="Identity" />
      </SettingsLayout>
    );
  }

  const identity = state.identity;
  const update = (patch: Partial<typeof identity>) => void window.rift.state.updateIdentity(patch);

  return (
    <SettingsLayout route="rift://settings/identity">
      <PageHeader
        icon="fingerprint"
        title="Identity"
        subtitle="Change what websites see about your browser. These overrides are stored on this PC and apply to new page loads."
      />

      <Card title="User-Agent" icon="monitor" desc="The name and browser version a website sees when you visit.">
        <div className="row-actions wrap">
          {UA_PRESETS.map((preset) => {
            const active = (identity.userAgent || '') === preset.value;
            return (
              <Button
                key={preset.label}
                variant={active ? 'primary' : 'default'}
                onClick={() => {
                  update({ userAgent: preset.value });
                  toast(`User-Agent set to ${preset.label}.`);
                }}
              >
                {preset.label}
              </Button>
            );
          })}
        </div>
        <div className="kv-row">
          <span className="kv-label">Custom User-Agent string</span>
          <input
            className="input"
            type="text"
            placeholder="Empty means the real Rift and Chromium value"
            defaultValue={identity.userAgent}
            key={identity.userAgent}
            onBlur={(event) => {
              if (event.target.value.trim() !== identity.userAgent) update({ userAgent: event.target.value.trim() });
            }}
          />
        </div>
      </Card>

      <Card title="Platform and hardware" icon="cpu" desc="Values that tell websites which system and how many CPU cores you have.">
        <div className="kv-row">
          <span className="kv-label">navigator.platform</span>
          <input
            className="input"
            type="text"
            placeholder="Empty or auto means the real system, for example Win32"
            defaultValue={identity.platform}
            key={identity.platform}
            onBlur={(event) => {
              if (event.target.value.trim() !== identity.platform) update({ platform: event.target.value.trim() });
            }}
          />
        </div>
        <div className="kv-row">
          <span className="kv-label">Hardware concurrency (CPU cores, 0 = real)</span>
          <input
            className="input"
            type="number"
            min={0}
            max={128}
            step={1}
            defaultValue={identity.hardwareConcurrency || 0}
            key={identity.hardwareConcurrency}
            onBlur={(event) => {
              const value = Math.max(0, Math.min(128, Math.round(Number(event.target.value) || 0)));
              if (value !== identity.hardwareConcurrency) update({ hardwareConcurrency: value });
            }}
          />
        </div>
      </Card>

      <Card title="Language, time and referrer" icon="globe" desc="Makes your browser look like it is in another region.">
        <div className="kv-row">
          <span className="kv-label">Timezone (for example UTC or Europe/London, empty = system)</span>
          <input
            className="input"
            type="text"
            placeholder="System timezone"
            defaultValue={identity.timezone}
            key={identity.timezone}
            onBlur={(event) => {
              if (event.target.value.trim() !== identity.timezone) update({ timezone: event.target.value.trim() });
            }}
          />
        </div>
        <div className="kv-row">
          <span className="kv-label">Locale (for example en-US, empty = system)</span>
          <input
            className="input"
            type="text"
            placeholder="System locale"
            defaultValue={identity.locale}
            key={identity.locale}
            onBlur={(event) => {
              if (event.target.value.trim() !== identity.locale) update({ locale: event.target.value.trim() });
            }}
          />
        </div>
        <div className="kv-row">
          <span className="kv-label">Referrer policy</span>
          <select
            className="input"
            value={identity.refererPolicy}
            onChange={(event) => {
              update({ refererPolicy: event.target.value as RefererPolicy });
              toast('Referrer policy saved.');
            }}
          >
            {REFERER_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
        <p className="switch-hint">
          The referrer is the address of the page you came from. A stricter policy shares less about where you were before.
        </p>
      </Card>
    </SettingsLayout>
  );
}
