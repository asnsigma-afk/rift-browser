import { useCallback, useEffect, useState } from 'react';
import type { DownloadRecord } from '../../shared/contract';
import { useRift } from '../riftContext';
import { Badge, Button, Card, EmptyState, PageHeader } from '../components/ui';
import { formatBytes, hostOf, timeAgo } from '../util';

function progressOf(item: DownloadRecord): number {
  if (item.state === 'completed') return 100;
  if (item.totalBytes <= 0) return 0;
  return Math.min(100, Math.round((item.receivedBytes / item.totalBytes) * 100));
}

function stateTone(state: DownloadRecord['state']): 'ok' | 'accent' | 'warn' | 'danger' {
  if (state === 'completed') return 'ok';
  if (state === 'progressing') return 'accent';
  if (state === 'cancelled') return 'warn';
  return 'danger';
}

export function DownloadsPage() {
  const { openRoute, toast } = useRift();
  const [items, setItems] = useState<DownloadRecord[]>([]);

  const refresh = useCallback(() => {
    void window.rift.downloads.list().then(setItems);
  }, []);

  useEffect(() => {
    refresh();
    return window.rift.downloads.onUpdated((next) => setItems(next));
  }, [refresh]);

  const open = (id: string) => {
    void window.rift.downloads.open(id).then((result) => {
      if (!result.ok) toast(result.error || 'Could not open that file.');
    });
  };

  const clearCompleted = () => {
    void window.rift.downloads
      .clearCompleted()
      .then(() => toast('Finished downloads cleared from the list.'))
      .catch(() => toast('Could not clear the list.'));
  };

  const cancel = (id: string) => {
    void window.rift.downloads.cancel(id).catch(() => toast('Could not cancel that download.'));
  };

  const showInFolder = (id: string) => {
    void window.rift.downloads.showInFolder(id).catch(() => toast('Could not open the folder.'));
  };

  const remove = (id: string) => {
    void window.rift.downloads.remove(id).catch(() => toast('Could not remove that item.'));
  };

  return (
    <div className="page">
      <PageHeader
        icon="download"
        title="Downloads"
        subtitle="Every file Rift downloaded, stored on this PC. Click a finished file to open it, or show it in its folder."
        actions={
          <div className="row-actions">
            <Button icon="folder" onClick={() => void window.rift.downloads.openFolder()}>
              Open folder
            </Button>
            <Button icon="check" onClick={clearCompleted}>
              Clear completed
            </Button>
            <Button icon="sliders" onClick={() => openRoute('rift://settings/downloads', true)}>
              Download settings
            </Button>
          </div>
        }
      />

      <Card title={`${items.length} download${items.length === 1 ? '' : 's'}`} icon="download">
        {items.length === 0 ? (
          <EmptyState icon="download" title="No downloads yet" hint="Files you download will appear here with progress and quick actions." />
        ) : (
          <ul className="dl-list">
            {items.map((item) => {
              const percent = progressOf(item);
              return (
                <li key={item.id} className="dl-item">
                  <div className="dl-row">
                    <span className="dl-name" title={item.savePath || item.url}>
                      {item.filename}
                    </span>
                    <Badge tone={stateTone(item.state)}>
                      {item.state === 'progressing' ? `${percent}%` : item.state}
                    </Badge>
                  </div>
                  <div className="dl-progress" aria-hidden="true">
                    <span style={{ width: `${percent}%` }} />
                  </div>
                  <div className="dl-meta">
                    <span>
                      {formatBytes(item.receivedBytes)}
                      {item.totalBytes > 0 ? ` of ${formatBytes(item.totalBytes)}` : ''} · {hostOf(item.url)}
                    </span>
                    <span>{timeAgo(item.startedAt)}</span>
                  </div>
                  <div className="dl-actions">
                    {item.state === 'progressing' ? (
                      <Button variant="ghost" icon="close" onClick={() => cancel(item.id)}>
                        Cancel
                      </Button>
                    ) : (
                      <Button icon="external" onClick={() => open(item.id)} disabled={item.state !== 'completed'}>
                        Open
                      </Button>
                    )}
                    <Button variant="ghost" icon="folder" onClick={() => showInFolder(item.id)}>
                      Show in folder
                    </Button>
                    <Button variant="ghost" icon="trash" onClick={() => remove(item.id)}>
                      Remove
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </div>
  );
}
