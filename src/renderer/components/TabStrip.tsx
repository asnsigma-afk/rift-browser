import { useEffect, useRef, useState } from 'react';
import type { TabIsland, TabModel } from '../../shared/contract';
import { ISLAND_COLORS, ROUTE_META, normalizeRiftRoute } from '../../shared/contract';
import { Icon } from '../icons';
import { useRift } from '../riftContext';
import { cx, formatMb, prettyUrl } from '../util';
import { IconButton, Tip } from './ui';

function islandNextColor(island: TabIsland, islands: TabIsland[]): string {
  const used = new Set(islands.filter((item) => item.id !== island.id).map((item) => item.color));
  return ISLAND_COLORS.find((color) => !used.has(color)) ?? ISLAND_COLORS[Math.floor(Math.random() * ISLAND_COLORS.length)];
}

function tabIcon(tab: TabModel): string {
  if (tab.isNewTab) return 'sparkles';
  const route = normalizeRiftRoute(tab.url);
  if (route) return ROUTE_META[route].icon;
  return 'globe';
}

interface PreviewState {
  tabId: string;
  left: number;
  top: number;
  thumb: string | null;
}

export function TabStrip() {
  const { state, toast } = useRift();
  const { tabs, islands, activeTabId, splitTabId } = state.tabs;
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  const [preview, setPreview] = useState<PreviewState | null>(null);
  const [editingIsland, setEditingIsland] = useState<{ id: string; name: string } | null>(null);
  const hoverTimer = useRef<number | null>(null);
  const hoveredId = useRef<string | null>(null);

  useEffect(
    () => () => {
      if (hoverTimer.current) window.clearTimeout(hoverTimer.current);
    },
    []
  );

  const activeTab = tabs.find((tab) => tab.id === activeTabId) ?? null;
  const previewTab = preview ? tabs.find((tab) => tab.id === preview.tabId) ?? null : null;

  const startHover = (tab: TabModel, element: HTMLElement) => {
    hoveredId.current = tab.id;
    if (hoverTimer.current) window.clearTimeout(hoverTimer.current);
    hoverTimer.current = window.setTimeout(() => {
      const rect = element.getBoundingClientRect();
      const left = Math.min(Math.max(8, rect.left), Math.max(8, window.innerWidth - 316));
      const top = Math.min(rect.bottom + 8, Math.max(8, window.innerHeight - 210));
      setPreview({ tabId: tab.id, left, top, thumb: null });
      void window.rift.tabs
        .captureThumbnail(tab.id)
        .then((thumb) => {
          if (hoveredId.current === tab.id) {
            setPreview((current) => (current && current.tabId === tab.id ? { ...current, thumb } : current));
          }
        })
        .catch(() => undefined);
    }, 380);
  };

  const endHover = (tabId: string) => {
    if (hoveredId.current !== tabId) return;
    hoveredId.current = null;
    if (hoverTimer.current) {
      window.clearTimeout(hoverTimer.current);
      hoverTimer.current = null;
    }
    setPreview(null);
  };

  const reorder = (targetId: string) => {
    if (!draggingId || draggingId === targetId) return;
    const ids = tabs.map((tab) => tab.id);
    const from = ids.indexOf(draggingId);
    const to = ids.indexOf(targetId);
    if (from < 0 || to < 0) return;
    const [moved] = ids.splice(from, 1);
    ids.splice(to, 0, moved);
    void window.rift.tabs.reorder(ids);
  };

  const renderChip = (tab: TabModel, inIsland: boolean) => {
    const isActive = tab.id === activeTabId;
    const isSplit = tab.id === splitTabId;
    return (
      <div
        key={tab.id}
        role="tab"
        aria-selected={isActive}
        draggable
        className={cx(
          'tab',
          isActive && 'is-active',
          isSplit && 'is-split',
          tab.pinned && 'is-pinned',
          inIsland && 'is-in-island',
          draggingId === tab.id && 'is-dragging',
          dragOverId === tab.id && 'is-dragover',
          tab.dormant && 'is-dormant'
        )}
        onClick={() => void window.rift.tabs.activate(tab.id)}
        onAuxClick={(event) => {
          if (event.button === 1) {
            event.preventDefault();
            void window.rift.tabs.close(tab.id);
          }
        }}
        onDoubleClick={() => {
          if (tab.isInternal) void window.rift.tabs.navigate(tab.id, '');
        }}
        onMouseEnter={(event) => startHover(tab, event.currentTarget)}
        onMouseLeave={() => endHover(tab.id)}
        onDragStart={(event) => {
          setDraggingId(tab.id);
          event.dataTransfer.effectAllowed = 'move';
          event.dataTransfer.setData('text/plain', tab.id);
        }}
        onDragEnd={() => {
          setDraggingId(null);
          setDragOverId(null);
        }}
        onDragOver={(event) => {
          event.preventDefault();
          event.dataTransfer.dropEffect = 'move';
          if (dragOverId !== tab.id) setDragOverId(tab.id);
        }}
        onDrop={(event) => {
          event.preventDefault();
          reorder(tab.id);
          setDragOverId(null);
        }}
      >
        <span className="tab-favicon">
          {tab.loading ? (
            <span className="spinner" />
          ) : tab.favicon && !tab.isInternal ? (
            <img src={tab.favicon} alt="" width={16} height={16} onError={(event) => (event.currentTarget.style.display = 'none')} />
          ) : (
            <Icon name={tabIcon(tab)} size={15} />
          )}
        </span>
        <span className="tab-title">{tab.title || 'New Tab'}</span>
        {tab.audible ? (
          <span className={cx('tab-audio', tab.muted && 'is-muted')} title={tab.muted ? 'Tab muted' : 'Tab is playing audio'}>
            <Icon name={tab.muted ? 'mute' : 'volume'} size={13} />
          </span>
        ) : null}
        {tab.dormant ? (
          <span className="tab-dormant" title="Sleeping to save memory (Game Mode)">
            <Icon name="moon" size={12} />
          </span>
        ) : null}
        <button
          type="button"
          className="tab-close"
          aria-label={`Close ${tab.title || 'tab'}`}
          onClick={(event) => {
            event.stopPropagation();
            void window.rift.tabs.close(tab.id);
          }}
        >
          <Icon name="close" size={13} />
        </button>
      </div>
    );
  };

  const renderedIslands = new Set<string>();
  const entries: React.ReactNode[] = [];

  for (const tab of tabs) {
    const island = tab.islandId ? islands.find((item) => item.id === tab.islandId) : null;
    if (island) {
      if (renderedIslands.has(island.id)) continue;
      renderedIslands.add(island.id);
      const members = tabs.filter((item) => item.islandId === island.id || island.tabIds.includes(item.id));
      entries.push(
        <div
          key={`island-${island.id}`}
          className={cx('island', island.collapsed && 'is-collapsed')}
          style={{ '--island': island.color } as React.CSSProperties}
        >
          <div className="island-label">
            {editingIsland && editingIsland.id === island.id ? (
              <input
                className="island-input"
                autoFocus
                value={editingIsland.name}
                onChange={(event) => setEditingIsland({ id: island.id, name: event.target.value })}
                onBlur={() => {
                  void window.rift.islands.rename(island.id, editingIsland.name.trim() || 'Island');
                  setEditingIsland(null);
                }}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') event.currentTarget.blur();
                  if (event.key === 'Escape') setEditingIsland(null);
                }}
              />
            ) : (
              <button
                type="button"
                className="island-name"
                onClick={() => void window.rift.islands.toggleCollapsed(island.id)}
                data-tip={island.collapsed ? 'Expand island' : 'Collapse island'}
              >
                <span className="island-dot" />
                <span className="island-name-text">{island.name}</span>
                <span className="island-count">{members.length}</span>
                <Icon name={island.collapsed ? 'chevronRight' : 'chevronDown'} size={13} />
              </button>
            )}
            <span className="island-tools">
              <button
                type="button"
                className="island-tool"
                data-tip="Rename island"
                onClick={() => setEditingIsland({ id: island.id, name: island.name })}
              >
                <Icon name="edit" size={12} />
              </button>
              <button
                type="button"
                className="island-tool"
                data-tip="Change island color"
                onClick={() => void window.rift.islands.recolor(island.id, islandNextColor(island, islands))}
              >
                <Icon name="palette" size={12} />
              </button>
              <button
                type="button"
                className="island-tool"
                data-tip="Remove island (tabs stay open)"
                onClick={() => void window.rift.islands.remove(island.id)}
              >
                <Icon name="trash" size={12} />
              </button>
            </span>
          </div>
          {!island.collapsed ? <div className="island-tabs">{members.map((tab) => renderChip(tab, true))}</div> : null}
        </div>
      );
    } else {
      entries.push(renderChip(tab, false));
    }
  }

  return (
    <div className="tabstrip-row">
      <div className="tabstrip" role="tablist" aria-label="Tabs">
        {entries}
        <Tip label="New tab (Ctrl+T)" side="bottom">
          <button type="button" className="tab-new" onClick={() => void window.rift.tabs.create()} aria-label="New tab">
            <Icon name="plus" size={16} />
          </button>
        </Tip>
      </div>
      <div className="tabstrip-tools no-drag">
        <IconButton
          icon="layers"
          tip="Group active tab into an island, or take it out (Ctrl+Alt+G)"
          onClick={() => {
            if (!activeTab) return;
            void window.rift.islands.toggleForTab(activeTab.id).then((id) => {
              if (id) toast('Tab added to a Rift island.');
              else if (activeTab.islandId) toast('Tab removed from its island.');
            });
          }}
          disabled={!activeTab}
        />
        <IconButton
          icon="refresh"
          tip="Reopen the last closed tab (Ctrl+Shift+T)"
          onClick={() => void window.rift.tabs.reopenClosed()}
        />
      </div>

      {preview && previewTab ? (
        <div className="tab-preview" style={{ left: preview.left, top: preview.top }}>
          <div className="tab-preview-shot">
            {preview.thumb ? (
              <img src={preview.thumb} alt="" />
            ) : (
              <span className="tab-preview-shot-fallback">
                <Icon name={tabIcon(previewTab)} size={26} />
              </span>
            )}
          </div>
          <div className="tab-preview-body">
            <div className="tab-preview-title">{previewTab.title || 'New Tab'}</div>
            <div className="tab-preview-url">{previewTab.isInternal ? previewTab.url : prettyUrl(previewTab.url)}</div>
            <div className="tab-preview-stats">
              {previewTab.dormant ? (
                <span className="tab-preview-stat">Sleeping</span>
              ) : (
                <>
                  <span className="tab-preview-stat">RAM {formatMb(previewTab.memoryMb)}</span>
                  <span className="tab-preview-stat">Heap {formatMb(previewTab.jsHeapMb)}</span>
                  <span className="tab-preview-stat">CPU {Math.round(previewTab.cpuPercent)}%</span>
                </>
              )}
              {previewTab.islandId ? <span className="tab-preview-stat is-island">Island</span> : null}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
