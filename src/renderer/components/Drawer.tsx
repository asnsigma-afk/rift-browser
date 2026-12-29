import type { ReactNode } from 'react';
import { useEffect, useState } from 'react';
import type { DownloadRecord } from '../../shared/contract';
import { Icon } from '../icons';
import { useRift } from '../riftContext';
import { formatBytes, timeAgo } from '../util';
import { AudioMixer } from '../audio/AudioMixer';
import { Button, EmptyState } from './ui';

export function Drawer({
  title,
  icon,
  open,
  onClose,
  children,
  footer
}: {
  title: string;
  icon: string;
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
}) {
  if (!open) return null;
  return (
    <>
      <div className="drawer-backdrop" onClick={onClose} />
      <aside className="drawer" role="dialog" aria-label={title}>
        <header className="drawer-head">
          <div className="drawer-title">
            <span className="drawer-title-icon">
              <Icon name={icon} size={17} />
            </span>
            <span>{title}</span>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label={`Close ${title}`}>
            <Icon name="close" size={16} />
          </button>
        </header>
        <div className="drawer-body">{children}</div>
        {footer ? <footer className="drawer-foot">{footer}</footer> : null}
      </aside>
    </>
  );
}

function downloadProgress(item: DownloadRecord): number {
  if (item.state === 'completed') return 100;
  if (item.totalBytes <= 0) return 0;
  return Math.min(100, Math.round((item.receivedBytes / item.totalBytes) * 100));
}

export function DownloadsDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { openRoute } = useRift();
  const [items, setItems] = useState<DownloadRecord[]>([]);

  useEffect(() => {
    let alive = true;
    void window.rift.downloads.list().then((list) => {
      if (alive) setItems(list);
    });
    const unsubscribe = window.rift.downloads.onUpdated((list) => setItems(list));
    return () => {
      alive = false;
      unsubscribe();
    };
  }, []);

  const activeCount = items.filter((item) => item.state === 'progressing').length;

  return (
    <Drawer
      title={activeCount > 0 ? `Downloads · ${activeCount} active` : 'Downloads'}
      icon="download"
      open={open}
      onClose={onClose}
      footer={
        <>
          <Button icon="folder" onClick={() => void window.rift.downloads.openFolder()}>
            Open folder
          </Button>
          <Button icon="check" onClick={() => void window.rift.downloads.clearCompleted()}>
            Clear finished
          </Button>
          <Button
            variant="primary"
            icon="list"
            onClick={() => {
              onClose();
              openRoute('rift://downloads', true);
            }}
          >
            All downloads
          </Button>
        </>
      }
    >
      {items.length === 0 ? (
        <EmptyState icon="download" title="No downloads yet" hint="Files you download will appear here." />
      ) : (
        <ul className="dl-list">
          {items.map((item) => (
            <li key={item.id} className="dl-item">
              <div className="dl-row">
                <span className="dl-name" title={item.savePath || item.url}>
                  {item.filename}
                </span>
                <span className={`dl-state dl-state-${item.state}`}>{item.state === 'progressing' ? `${downloadProgress(item)}%` : item.state}</span>
              </div>
              <div className="dl-progress">
                <span style={{ width: `${downloadProgress(item)}%` }} />
              </div>
              <div className="dl-meta">
                <span>
                  {formatBytes(item.receivedBytes)}
                  {item.totalBytes > 0 ? ` of ${formatBytes(item.totalBytes)}` : ''}
                </span>
                <span>{timeAgo(item.startedAt)}</span>
              </div>
              <div className="dl-actions">
                {item.state === 'progressing' ? (
                  <button type="button" className="mini-btn" onClick={() => void window.rift.downloads.cancel(item.id)}>
                    Cancel
                  </button>
                ) : (
                  <button type="button" className="mini-btn" onClick={() => void window.rift.downloads.open(item.id)}>
                    Open
                  </button>
                )}
                <button type="button" className="mini-btn" onClick={() => void window.rift.downloads.showInFolder(item.id)}>
                  Show in folder
                </button>
                <button type="button" className="mini-btn is-danger" onClick={() => void window.rift.downloads.remove(item.id)}>
                  Remove
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Drawer>
  );
}

export function AudioDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { state, openRoute } = useRift();
  return (
    <Drawer
      title="Ambient audio"
      icon="wave"
      open={open}
      onClose={onClose}
      footer={
        <Button
          variant="primary"
          icon="sliders"
          onClick={() => {
            onClose();
            openRoute('rift://settings/audio', true);
          }}
        >
          Open full mixer
        </Button>
      }
    >
      <AudioMixer state={state} variant="compact" />
    </Drawer>
  );
}
