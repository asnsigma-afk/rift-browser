import { useCallback, useEffect, useState } from 'react';
import type { Bookmark } from '../../shared/contract';
import { useRift } from '../riftContext';
import { Button, Card, EmptyState, PageHeader } from '../components/ui';
import { hostOf, timeAgo } from '../util';

export function BookmarksPage() {
  const { openUrl, toast } = useRift();
  const [items, setItems] = useState<Bookmark[]>([]);

  const refresh = useCallback(() => {
    void window.rift.bookmarks.list().then(setItems);
  }, []);

  useEffect(() => {
    refresh();
    return window.rift.bookmarks.onUpdated((next) => setItems(next));
  }, [refresh]);

  const remove = (id: string) => {
    void window.rift.bookmarks
      .remove(id)
      .then((next) => {
        setItems(next);
        toast('Bookmark removed.');
      })
      .catch(() => toast('Could not remove that bookmark.'));
  };

  return (
    <div className="page">
      <PageHeader
        icon="bookmark"
        title="Bookmarks"
        subtitle="Saved pages for one-click launch. They live on this PC only, with no account and no sync."
      />

      <Card title={`${items.length} bookmark${items.length === 1 ? '' : 's'}`} icon="bookmark">
        {items.length === 0 ? (
          <EmptyState
            icon="star"
            title="No bookmarks yet"
            hint="Open any page and press the star in the address bar to save it here."
          />
        ) : (
          <div className="bm-grid">
            {items.map((bookmark) => (
              <div key={bookmark.id} className="bm-card">
                <button type="button" className="bm-main" onClick={() => openUrl(bookmark.url)} title={bookmark.url}>
                  <span className="bm-icon">
                    {bookmark.favicon ? <img src={bookmark.favicon} alt="" width={20} height={20} /> : (bookmark.title || hostOf(bookmark.url) || '?').charAt(0).toUpperCase()}
                  </span>
                  <span className="bm-text">
                    <span className="bm-title">{bookmark.title || hostOf(bookmark.url)}</span>
                    <span className="bm-url">{hostOf(bookmark.url)}</span>
                  </span>
                </button>
                <div className="bm-foot">
                  <span className="list-meta">Saved {timeAgo(bookmark.addedAt)}</span>
                  <div className="row-actions">
                    <Button icon="external" onClick={() => openUrl(bookmark.url)}>
                      Open
                    </Button>
                    <Button variant="ghost" icon="trash" onClick={() => remove(bookmark.id)}>
                      Remove
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
