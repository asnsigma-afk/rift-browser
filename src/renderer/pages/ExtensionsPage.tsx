import { useEffect, useState } from 'react';
import type { ExtensionInfo } from '../../shared/contract';
import { useRift } from '../riftContext';
import { Badge, Button, Card, EmptyState, PageHeader } from '../components/ui';

export function ExtensionsPage() {
  const { state, openRoute, toast } = useRift();
  const [items, setItems] = useState<ExtensionInfo[]>(state.extensions);
  const [pathValue, setPathValue] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void window.rift.extensions.list().then(setItems);
    const unsubscribe = window.rift.extensions.onUpdated((next) => setItems(next));
    return () => {
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    setItems(state.extensions);
  }, [state.extensions]);

  const installUnpacked = () => {
    setBusy(true);
    void window.rift.extensions
      .installUnpacked()
      .then((result) => {
        if (result.ok) toast(`Installed ${result.extension?.name ?? 'extension'}.`);
        else toast(result.error || 'No folder was selected, or the folder has no valid manifest.json.');
      })
      .catch(() => toast('Could not install that extension.'))
      .finally(() => setBusy(false));
  };

  const installPath = () => {
    const target = pathValue.trim();
    if (!target) {
      toast('Paste the full path of an extension folder first, or use Install unpacked.');
      return;
    }
    setBusy(true);
    void window.rift.extensions
      .installPath(target)
      .then((result) => {
        if (result.ok) {
          setPathValue('');
          toast(`Installed ${result.extension?.name ?? 'extension'}.`);
        } else {
          toast(result.error || 'Rift could not load an extension from that folder.');
        }
      })
      .catch(() => toast('Could not install that extension.'))
      .finally(() => setBusy(false));
  };

  const act = (promise: Promise<unknown>, done: string) => {
    void promise.then(() => toast(done)).catch(() => toast('That action failed.'));
  };

  return (
    <div className="page">
      <PageHeader
        icon="puzzle"
        title="Extensions"
        subtitle="Real Manifest V3 Chromium extensions, loaded from folders on your PC. No store account, no sign-in, no telemetry."
        actions={
          <div className="row-actions">
            <Button variant="primary" icon="plus" onClick={installUnpacked} disabled={busy}>
              Install unpacked
            </Button>
            <Button icon="package" onClick={() => openRoute('rift://extensions/publish', true)}>
              Publisher Studio
            </Button>
          </div>
        }
      />

      <Card title="Install from a folder path" icon="folder" desc="Already know the folder? Paste its full path and Rift loads manifest.json from it.">
        <div className="inline-form">
          <input
            className="input"
            type="text"
            placeholder="C:\Users\you\Documents\Rift Extensions\my-extension"
            value={pathValue}
            onChange={(event) => setPathValue(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') installPath();
            }}
          />
          <Button icon="check" onClick={installPath} disabled={busy || !pathValue.trim()}>
            Install from path
          </Button>
        </div>
        <p className="switch-hint">
          Use the <strong>Publisher Studio</strong> to build a ready-to-load extension in one click. Chrome Web Store packages need to be unpacked to a folder first.
        </p>
      </Card>

      {items.length === 0 ? (
        <Card>
          <EmptyState
            icon="puzzle"
            title="No extensions yet"
            hint="Click Install unpacked to pick an extension folder, or open Publisher Studio to create one."
          />
        </Card>
      ) : (
        <div className="ext-grid">
          {items.map((ext) => (
            <Card
              key={ext.id}
              className="ext-card"
              title={
                <span className="ext-title">
                  {ext.icon ? <img className="ext-icon" src={ext.icon} alt="" width={28} height={28} /> : null}
                  <span>{ext.name}</span>
                  <Badge tone={ext.enabled ? 'ok' : 'neutral'}>{ext.enabled ? 'On' : 'Off'}</Badge>
                </span>
              }
              desc={`Version ${ext.version} · Manifest V${ext.manifestVersion}${ext.description ? ` · ${ext.description}` : ''}`}
              actions={
                <div className="row-actions">
                  <Button icon={ext.enabled ? 'close' : 'play'} onClick={() => act(window.rift.extensions.setEnabled(ext.id, !ext.enabled), ext.enabled ? 'Extension turned off.' : 'Extension turned on.')}>
                    {ext.enabled ? 'Disable' : 'Enable'}
                  </Button>
                  <Button icon="refresh" onClick={() => act(window.rift.extensions.reload(ext.id).then((r) => { if (!r.ok) throw new Error(r.error); }), 'Extension reloaded.')}>
                    Reload
                  </Button>
                  {ext.optionsPath ? (
                    <Button icon="sliders" onClick={() => act(window.rift.extensions.openOptions(ext.id), 'Options page opened in a new tab.')}>
                      Options
                    </Button>
                  ) : null}
                  <Button variant="danger" icon="trash" onClick={() => act(window.rift.extensions.remove(ext.id), 'Extension removed. The folder on disk is kept.')}>
                    Remove
                  </Button>
                </div>
              }
            >
              <div className="ext-perms">
                {ext.permissions.length === 0 && ext.hostPermissions.length === 0 ? (
                  <span className="switch-hint">No extra permissions requested.</span>
                ) : (
                  <>
                    {ext.permissions.map((perm) => (
                      <Badge key={`p-${perm}`} tone="neutral">{perm}</Badge>
                    ))}
                    {ext.hostPermissions.map((perm) => (
                      <Badge key={`h-${perm}`} tone="warn">{perm}</Badge>
                    ))}
                  </>
                )}
              </div>
              <div className="ext-path" title={ext.path}>
                {ext.path}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
