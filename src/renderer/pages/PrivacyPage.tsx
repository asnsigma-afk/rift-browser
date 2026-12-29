import { useRift } from '../riftContext';
import { SettingsLayout } from '../components/SettingsLayout';
import { Card, PageHeader, Switch } from '../components/ui';

export function PrivacyPage() {
  const { state } = useRift();
  const privacy = state.privacy;
  const update = (patch: Partial<typeof privacy>) => void window.rift.state.updatePrivacy(patch);

  return (
    <SettingsLayout route="rift://settings/privacy">
      <PageHeader
        icon="shield"
        title="Privacy & security"
        subtitle="Rift blocks ads, trackers, and sneaky fingerprinting right on your PC. No lists are downloaded and nothing is reported."
      />

      <Card title="Blocking and protection" icon="shieldCheck" desc="Every switch works offline, using lists built into Rift.">
        <Switch
          checked={privacy.blockAds}
          onChange={(blockAds) => update({ blockAds })}
          label="Block ads, trackers, and analytics"
          hint="Stops requests to known ad networks, trackers, and analytics hosts before they load."
        />
        <Switch
          checked={privacy.httpsOnly}
          onChange={(httpsOnly) => update({ httpsOnly })}
          label="Always try secure HTTPS"
          hint="Upgrades plain http:// pages to their secure https:// version. Local addresses are skipped."
        />
        <Switch
          checked={privacy.stripTrackingParams}
          onChange={(stripTrackingParams) => update({ stripTrackingParams })}
          label="Remove tracking codes from links"
          hint="Deletes utm_*, fbclid, gclid, and ref tags from addresses before a page opens."
        />
        <Switch
          checked={privacy.webrtcProtection}
          onChange={(webrtcProtection) => update({ webrtcProtection })}
          label="Hide your IP from WebRTC leaks"
          hint="Blocks direct UDP paths that websites can use to learn your real network address."
        />
        <Switch
          checked={privacy.fingerprintNoise}
          onChange={(fingerprintNoise) => update({ fingerprintNoise })}
          label="Add noise to Canvas and WebGL fingerprints"
          hint="Adds tiny, harmless variations so sites cannot easily recognize your device."
        />
      </Card>

      <Card title="What about Techy Mode?" icon="terminal" desc="These extra privacy controls activate when Techy Mode is on.">
        <ul className="plain-list">
          <li>Censored blocked Request details in the Network monitor (rift://network).</li>
          <li>Custom DNS-over-HTTPS, proxies, and header rules in Settings → Network.</li>
          <li>User-Agent and platform spoofing in Settings → Identity.</li>
          <li>Panic Cloak (Alt+X or F9) instantly hides every page and mutes ambient audio.</li>
        </ul>
      </Card>
    </SettingsLayout>
  );
}
