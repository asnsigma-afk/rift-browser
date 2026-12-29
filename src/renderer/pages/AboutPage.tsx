import { RIFT_VERSION } from '../../shared/contract';
import { Icon } from '../icons';
import { useRift } from '../riftContext';
import { Badge, Button, Card } from '../components/ui';

const PROMISES: Array<{ icon: string; title: string; text: string }> = [
  { icon: 'shieldCheck', title: 'Zero telemetry', text: 'Rift never sends usage data, crash reports, or analytics. There are no accounts and no cloud logging.' },
  { icon: 'bot', title: 'Local AI only', text: 'Rift AI talks only to freeellm on 127.0.0.1. The model list loads only when you click the AI button or refresh models.' },
  { icon: 'wave', title: 'Offline audio', text: 'Every ambient soundscape is synthesized live with Web Audio on your PC. No audio files are downloaded.' },
  { icon: 'cpu', title: 'Real Chromium', text: 'Pages render with the same engine as Chrome, including Manifest V3 extensions, hardware acceleration, and DevTools.' }
];

export function AboutPage() {
  const { openRoute } = useRift();

  return (
    <div className="page">
      <div className="about-hero">
        <span className="about-mark" aria-hidden="true">
          <Icon name="sparkles" size={40} />
        </span>
        <h1 className="about-title">Rift</h1>
        <p className="about-tagline">A colorful, private browser for gamers and creators. Fast where it matters, quiet where it counts.</p>
        <div className="row-actions center">
          <Badge tone="accent">Version {RIFT_VERSION}</Badge>
          <Badge tone="ok">Zero telemetry</Badge>
          <Badge tone="neutral">Chromium engine</Badge>
        </div>
      </div>

      <Card title="The Rift promise" icon="shieldCheck" desc="Four rules built into the code, not hidden in a policy page.">
        <div className="about-grid">
          {PROMISES.map((promise) => (
            <div key={promise.title} className="about-card">
              <span className="about-card-icon">
                <Icon name={promise.icon} size={20} />
              </span>
              <div>
                <div className="about-card-title">{promise.title}</div>
                <div className="about-card-text">{promise.text}</div>
              </div>
            </div>
          ))}
        </div>
      </Card>

      <Card title="What powers Rift" icon="cpu" desc="Built with tools that keep it fast, modern, and easy to extend.">
        <ul className="plain-list">
          <li>Electron with the Chromium rendering engine for true Chrome page fidelity.</li>
          <li>React and TypeScript for the colorful browser shell and every rift:// page.</li>
          <li>Native Manifest V3 extension loading, plus the built-in Publisher Studio.</li>
          <li>Web Audio API synthesis for the offline Ambient Soundscape Mixer.</li>
          <li>Local settings stored as a single config.json on this PC.</li>
        </ul>
      </Card>

      <Card title="Explore" icon="rocket">
        <div className="row-actions">
          <Button variant="primary" icon="sliders" onClick={() => openRoute('rift://settings')}>
            Open settings
          </Button>
          <Button icon="puzzle" onClick={() => openRoute('rift://extensions', true)}>
            Manage extensions
          </Button>
          <Button icon="package" onClick={() => openRoute('rift://extensions/publish', true)}>
            Publisher Studio
          </Button>
          <Button icon="keyboard" onClick={() => openRoute('rift://settings/shortcuts', true)}>
            Keyboard shortcuts
          </Button>
        </div>
      </Card>
    </div>
  );
}
