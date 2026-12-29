import type { HeaderRule } from '../../shared/contract';
import { Icon } from '../icons';
import { useRift } from '../riftContext';
import { SettingsLayout, TechyLocked } from '../components/SettingsLayout';
import { Badge, Button, Card, PageHeader, Segmented, Switch } from '../components/ui';
import { cx, makeId } from '../util';

const DOH_PRESETS: Array<{ label: string; url: string; note: string }> = [
  { label: 'System default', url: '', note: 'Use the DNS server set in Windows.' },
  { label: 'Cloudflare', url: 'https://cloudflare-dns.com/dns-query', note: 'Fast and privacy-focused.' },
  { label: 'Quad9', url: 'https://dns.quad9.net/dns-query', note: 'Blocks known malicious domains.' },
  { label: 'Mullvad', url: 'https://dns.mullvad.net/dns-query', note: 'No logging, from Mullvad VPN.' }
];

type ProxyMode = 'system' | 'direct' | 'http' | 'socks5';

export function NetworkSettingsPage() {
  const { state, toast } = useRift();
  if (!state.techy.techyMode) {
    return (
      <SettingsLayout route="rift://settings/network">
        <TechyLocked title="Network & DNS" />
      </SettingsLayout>
    );
  }

  const network = state.network;
  const update = (patch: Partial<typeof network>) => void window.rift.state.updateNetwork(patch);

  const setDoh = (url: string) => {
    update({ dohUrl: url.trim() });
    toast(url ? 'DNS-over-HTTPS resolver saved.' : 'Back to the system DNS resolver.');
  };

  const updateHeader = (id: string, patch: Partial<HeaderRule>) => {
    update({ customHeaders: network.customHeaders.map((rule) => (rule.id === id ? { ...rule, ...patch } : rule)) });
  };

  const addHeader = () => {
    update({ customHeaders: [...network.customHeaders, { id: makeId('hdr'), name: '', value: '', enabled: true }] });
  };

  const removeHeader = (id: string) => {
    update({ customHeaders: network.customHeaders.filter((rule) => rule.id !== id) });
  };

  return (
    <SettingsLayout route="rift://settings/network">
      <PageHeader
        icon="globe"
        title="Network & DNS"
        subtitle="Send DNS lookups over HTTPS, route traffic through a proxy, and add your own request headers. These controls are for advanced users."
      />

      <Card title="DNS-over-HTTPS (DoH)" icon="globe" desc="Encrypts DNS lookups so your internet provider cannot read the sites you open.">
        <div className="choice-grid">
          {DOH_PRESETS.map((preset) => {
            const active = (network.dohUrl || '') === preset.url;
            return (
              <button
                key={preset.label}
                type="button"
                className={cx('choice-card', active && 'is-active')}
                onClick={() => setDoh(preset.url)}
              >
                <span className="choice-text">
                  <span className="choice-title">
                    {preset.label}
                    {active ? <Badge tone="accent">Active</Badge> : null}
                  </span>
                  <span className="choice-desc">{preset.note}</span>
                  {preset.url ? <code className="kv-value">{preset.url}</code> : null}
                </span>
                {active ? <Icon name="check" size={18} /> : null}
              </button>
            );
          })}
        </div>
        <div className="kv-row">
          <span className="kv-label">Custom resolver URL</span>
          <input
            className="input"
            type="text"
            placeholder="https://example.com/dns-query"
            defaultValue={network.dohUrl}
            key={network.dohUrl}
            onBlur={(event) => {
              if (event.target.value.trim() !== network.dohUrl) setDoh(event.target.value);
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                const value = (event.target as HTMLInputElement).value;
                if (value.trim() !== network.dohUrl) setDoh(value);
              }
            }}
          />
        </div>
        <p className="switch-hint">DNS and proxy changes take effect after a relaunch. Header changes apply to new requests right away.</p>
      </Card>

      <Card title="Proxy" icon="layers" desc="Choose how Rift connects to websites.">
        <Segmented<ProxyMode>
          value={network.proxyMode}
          onChange={(proxyMode) => {
            update({ proxyMode });
            toast('Proxy mode saved.');
          }}
          options={[
            { value: 'system', label: 'System proxy' },
            { value: 'direct', label: 'Direct' },
            { value: 'http', label: 'HTTP' },
            { value: 'socks5', label: 'SOCKS5' }
          ]}
        />
        {network.proxyMode === 'http' || network.proxyMode === 'socks5' ? (
          <div className="kv-row">
            <span className="kv-label">Proxy address</span>
            <input
              className="input"
              type="text"
              placeholder={network.proxyMode === 'http' ? 'http://127.0.0.1:8080' : 'socks5://127.0.0.1:1080'}
              defaultValue={network.proxyUrl}
              key={`${network.proxyMode}-${network.proxyUrl}`}
              onBlur={(event) => {
                const value = event.target.value.trim();
                if (value !== network.proxyUrl) {
                  update({ proxyUrl: value });
                  toast('Proxy address saved.');
                }
              }}
            />
          </div>
        ) : (
          <p className="switch-hint">
            {network.proxyMode === 'system'
              ? 'Rift follows the proxy settings from Windows.'
              : 'Rift connects to websites directly, with no proxy.'}
          </p>
        )}
      </Card>

      <Card
        title="Custom request headers"
        icon="code"
        desc="Add extra headers to every request Rift sends. Leave a rule off to keep it saved but inactive."
        actions={
          <Button icon="plus" onClick={addHeader}>
            Add header
          </Button>
        }
      >
        {network.customHeaders.length === 0 ? (
          <p className="switch-hint">No custom headers yet. Click Add header to create one.</p>
        ) : (
          <div className="rule-list">
            {network.customHeaders.map((rule) => (
              <div key={rule.id} className={cx('rule-card', !rule.enabled && 'is-off')}>
                <div className="rule-top">
                  <Switch
                    checked={rule.enabled}
                    onChange={(enabled) => updateHeader(rule.id, { enabled })}
                    label="Enabled"
                  />
                  <Button variant="danger" icon="trash" onClick={() => removeHeader(rule.id)}>
                    Remove
                  </Button>
                </div>
                <div className="rule-fields">
                  <input
                    className="input"
                    type="text"
                    placeholder="Header name, for example X-Rift-Test"
                    value={rule.name}
                    onChange={(event) => updateHeader(rule.id, { name: event.target.value })}
                  />
                  <input
                    className="input"
                    type="text"
                    placeholder="Header value"
                    value={rule.value}
                    onChange={(event) => updateHeader(rule.id, { value: event.target.value })}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </SettingsLayout>
  );
}
