import { useEffect, useState } from 'react';
import type { Bookmark } from '../../shared/contract';
import { Icon } from '../icons';
import { useRift } from '../riftContext';
import { hostOf } from '../util';

export function BookmarksBar() {
  const { state, openUrl, openRoute } = useRift();
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);

  useEffect(() => {
    let alive = true;
    void window.rift.bookmarks.list().then((items) => {
      if (alive) setBookmarks(items);
    });
    const unsubscribe = window.rift.bookmarks.onUpdated((items) => setBookmarks(items));
    return () => {
      alive = false;
      unsubscribe();
    };
  }, []);

  if (!state.ui.showBookmarksBar) return null;

  return (
    <div className="bookmarks-bar">
      <div className="bookmarks-list">
        {bookmarks.length === 0 ? (
          <span className="bookmarks-hint">
            <Icon name="star" size={13} />
            Star a page to keep it here for one-click launch.
          </span>
        ) : (
          bookmarks.slice(0, 18).map((bookmark) => (
            <button
              key={bookmark.id}
              type="button"
              className="bookmark-chip"
              title={`${bookmark.title}\n${bookmark.url}`}
              onClick={() => openUrl(bookmark.url)}
            >
              {bookmark.favicon ? (
                <img src={bookmark.favicon} alt="" width={14} height={14} />
              ) : (
                <span className="bookmark-fallback">{hostOf(bookmark.url).slice(0, 1).toUpperCase() || '★'}</span>
              )}
              <span>{bookmark.title || hostOf(bookmark.url)}</span>
            </button>
          ))
        )}
      </div>
      <button type="button" className="bookmarks-manage" onClick={() => openRoute('rift://bookmarks', true)}>
        Manage
      </button>
    </div>
  );
}
