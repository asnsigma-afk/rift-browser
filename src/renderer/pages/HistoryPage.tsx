import { useCallback, useEffect, useMemo, useState } from 'react';
import type { HistoryEntry } from '../../shared/contract';
import { useRift } from '../riftContext';
import { Button, Card, EmptyState, PageHeader } from '../components/ui';
import { hostOf, timeAgo } from '../util';

export function HistoryPage() {
  const { openUrl, toast } = useRift();
  const [items, setItems] = useState<HistoryEntry[]>([]);
  const [query, setQuery] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);

  const refresh = useCallback(() => {
    void window.rift.history.list(2000).then(setItems);
  }, []);

  useEffect(() => {
    refresh();
    return window.rift.history.onChanged(refresh);
  }, [refresh]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter((entry) => entry.title.toLowerCase().includes(q) || entry.url.toLowerCase().includes(q));
  }, [items, query]);

  const remove = (id: string) => {
    void window.rift.history
      .remove(id)
      .then(refresh)
      .catch(() => toast('Could not remove that history entry.'));
  };

  const clearAll = () => {
    if (!confirmClear) {
      setConfirmClear(true);
      return;
    }
    setConfirmClear(false);
    void window.rift.history
      .clear()
      .then(() => {
        setItems([]);
        toast('History cleared.');
      })
      .catch(() => toast('Could not clear history.'));
  };

  return (
    <div className="page">
      <PageHeader
        icon="clock"
        title="History"
        subtitle="Pages you visited, stored only on this PC. Nothing is synced or sent anywhere."
        actions={
          <Button variant={confirmClear ? 'danger' : 'default'} icon="trash" onClick={clearAll}>
            {confirmClear ? 'Click again to clear all' : 'Clear all history'}
          </Button>
        }
      />

      <Card title={`${items.length} page${items.length === 1 ? '' : 's'}`} icon="search">
        <input
          className="input"
          type="search"
          placeholder="Search your history by title or address"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        {filtered.length === 0 ? (
          <EmptyState
            icon="clock"
            title={items.length === 0 ? 'No history yet' : 'No pages match your search'}
            hint={items.length === 0 ? 'Pages you visit will appear here.' : 'Try a different word.'}
          />
        ) : (
          <div className="list">
            {filtered.map((entry) => (
              <div key={entry.id} className="list-row">
                <button type="button" className="list-main" onClick={() => openUrl(entry.url)} title={entry.url}>
                  <span className="list-title">{entry.title || hostOf(entry.url)}</span>
                  <span className="list-sub">{entry.url}</span>
                </button>
                <span className="list-meta">{timeAgo(entry.visitedAt)}</span>
                <Button variant="ghost" icon="trash" onClick={() => remove(entry.id)}>
                  Remove
                </Button>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
