import { useEffect, useState } from 'react';
import { useRift } from '../riftContext';
import { SettingsLayout } from '../components/SettingsLayout';
import { Button, Card, PageHeader, Switch } from '../components/ui';

export function DownloadsSettingsPage() {
  const { state, openRoute, toast } = useRift();
  const ui = state.ui;
  const [directory, setDirectory] = useState(ui.downloadDirectory);

  useEffect(() => {
    setDirectory(ui.downloadDirectory);
  }, [ui.downloadDirectory]);

  const saveDirectory = (value: string) => {
    if (value === ui.downloadDirectory) return;
    void window.rift.state.updateUi({ downloadDirectory: value.trim() });
  };

  const choose = () => {
    void window.rift.downloads
      .chooseDirectory()
      .then((picked) => {
        if (picked) {
          setDirectory(picked);
          void window.rift.state.updateUi({ downloadDirectory: picked });
          toast('Download folder updated.');
        }
      })
      .catch(() => toast('Could not open the folder picker.'));
  };

  return (
    <SettingsLayout route="rift://settings/downloads">
      <PageHeader
        icon="download"
        title="Downloads"
        subtitle="Choose where saved files go and how Rift asks before saving."
        actions={
          <Button icon="folder" onClick={() => openRoute('rift://downloads')}>
            View downloads
          </Button>
        }
      />

      <Card title="Save location" icon="folder" desc="Leave the box empty to use your normal system Downloads folder.">
        <div className="kv-row">
          <span className="kv-label">Download folder</span>
          <input
            className="input"
            type="text"
            placeholder="System Downloads folder"
            value={directory}
            onChange={(event) => setDirectory(event.target.value)}
            onBlur={(event) => saveDirectory(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') saveDirectory((event.target as HTMLInputElement).value);
            }}
          />
        </div>
        <div className="row-actions">
          <Button icon="folder" onClick={choose}>
            Choose folder
          </Button>
        </div>
        <Switch
          checked={ui.askDownloadPath}
          onChange={(askDownloadPath) => void window.rift.state.updateUi({ askDownloadPath })}
          label="Ask where to save each file"
          hint="Rift shows a save dialog for every download instead of saving straight to the folder above."
        />
      </Card>

      <Card title="Page layout" icon="bookmark" desc="Small display choices for the browser window.">
        <Switch
          checked={ui.showBookmarksBar}
          onChange={(showBookmarksBar) => void window.rift.state.updateUi({ showBookmarksBar })}
          label="Show the bookmarks bar"
          hint="Shows your saved pages in a thin bar under the address bar."
        />
      </Card>
    </SettingsLayout>
  );
}
