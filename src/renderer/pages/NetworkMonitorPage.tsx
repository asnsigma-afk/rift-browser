import { useEffect, useMemo, useState } from 'react';
import type { NetworkEntry } from '../../shared/contract';
import { useRift } from '../riftContext';
import { TechyLocked } from '../components/SettingsLayout';
import { Badge, Button, Card, EmptyState, PageHeader, Switch } from '../components/ui';
import { cx, formatClock } from '../util';

function statusTone(status: number): 'ok' | 'warn' | 'danger' | 'neutral' {
  if (!status) return 'neutral';
  if (status >= 500 || status >= 400) return 'danger';
  if (status >= 300) return 'warn';
  return 'ok';
}

function HeaderList({ title, headers }: { title: string; headers: Record<string, string> }) {
  const keys = Object.keys(headers);
  return (
    <div className="net-headers">
      <div className="mini-title">{title}</div>
      {keys.length === 0 ? (
        <div className="switch-hint">No headers captured.</div>
      ) : (
        <div className="net-header-list">
          {keys.map((key) => (
            <div key={key} className="net-header-row">
              <span className="net-header-name">{key}</span>
              <span className="net-header-value">{String(headers[key])}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function NetworkMonitorPage() {
  const { state } = useRift();
  const [entries, setEntries] = useState<NetworkEntry[]>([]);
  const [blockedOnly, setBlockedOnly] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);
  const techy = state.techy.techyMode;

  useEffect(() => {
    if (!techy) return;
    void window.rift.network.list().then((list) => setEntries(list.slice(-500)));
    const offEntry = window.rift.network.onEntry((entry) => {
      setEntries((current) => {
        const index = current.findIndex((item) => item.id === entry.id);
        let next: NetworkEntry[];
        if (index >= 0) {
          next = current.slice();
          next[index] = entry;
        } else {
          next = [...current, entry];
        }
        return next.length > 500 ? next.slice(next.length - 500) : next;
      });
    });
    const offCleared = window.rift.network.onCleared(() => setEntries([]));
    return () => {
      offEntry();
      offCleared();
    };
  }, [techy]);

  const shown = useMemo(() => {
    const list = blockedOnly ? entries.filter((entry) => entry.blocked) : entries;
    return list.slice().reverse();
  }, [entries, blockedOnly]);

  if (!techy) {
    return (
      <div className="page">
        <TechyLocked title="Network monitor" />
      </div>
    );
  }

  const blockedCount = entries.filter((entry) => entry.blocked).length;

  return (
    <div className="page">
      <PageHeader
        icon="activity"
        title="Network monitor"
        subtitle="A live local waterfall of requests your tabs make: status codes, types, timing, headers, and TLS details. Nothing leaves this PC."
        actions={
          <div className="row-actions">
            <Button icon="trash" onClick={() => void window.rift.network.clear()}>
              Clear
            </Button>
          </div>
        }
      />

      <Card title="Live requests" icon="activity" desc={`${entries.length} captured, ${blockedCount} blocked by Rift. Newest requests are on top.`}>
        <Switch checked={blockedOnly} onChange={setBlockedOnly} label="Show blocked requests only" />
        {shown.length === 0 ? (
          <EmptyState
            icon="activity"
            title={blockedOnly ? 'No blocked requests yet' : 'No requests captured yet'}
            hint="Open a website in another tab and requests will stream in here."
          />
        ) : (
          <div className="net-table-wrap">
            <table className="table net-table">
              <thead>
                <tr>
                  <th>Time</th>
                  <th>Method</th>
                  <th>Status</th>
                  <th>Type</th>
                  <th>URL</th>
                  <th>Time taken</th>
                  <th>TLS</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((entry) => {
                  const open = expanded === entry.id;
                  return (
                    <FragmentRow
                      key={entry.id}
                      entry={entry}
                      open={open}
                      onToggle={() => setExpanded(open ? null : entry.id)}
                      statusTone={statusTone(entry.statusCode)}
                    />
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}

function FragmentRow({
  entry,
  open,
  onToggle,
  statusTone: tone
}: {
  entry: NetworkEntry;
  open: boolean;
  onToggle: () => void;
  statusTone: 'ok' | 'warn' | 'danger' | 'neutral';
}) {
  return (
    <>
      <tr className={cx('net-row', entry.blocked && 'is-blocked', open && 'is-open')} onClick={onToggle}>
        <td className="mono">{formatClock(entry.startedAt)}</td>
        <td className="mono">{entry.method}</td>
        <td>
          {entry.blocked ? (
            <Badge tone="danger">blocked</Badge>
          ) : (
            <Badge tone={tone}>{entry.statusCode || '…'}</Badge>
          )}
        </td>
        <td>{entry.resourceType || '—'}</td>
        <td className="net-url" title={entry.url}>
          {entry.blocked ? <span className="net-blocked-by">{entry.blockedBy || 'Rift shield'}</span> : null}
          <span>{entry.url}</span>
        </td>
        <td className="mono">{entry.durationMs > 0 ? `${Math.round(entry.durationMs)} ms` : '—'}</td>
        <td className="mono">{entry.tlsVersion || '—'}</td>
      </tr>
      {open ? (
        <tr className="net-detail-row">
          <td colSpan={7}>
            <div className="net-detail">
              <div className="net-detail-top">
                {entry.statusLine ? <Badge tone={tone}>{entry.statusLine}</Badge> : null}
                {entry.mimeType ? <Badge tone="neutral">{entry.mimeType}</Badge> : null}
                {entry.fromCache ? <Badge tone="warn">from cache</Badge> : null}
                {entry.remoteIp ? <Badge tone="neutral">IP {entry.remoteIp}</Badge> : null}
                {entry.tlsVersion ? <Badge tone="accent">{entry.tlsVersion}{entry.cipher ? ` · ${entry.cipher}` : ''}</Badge> : null}
                {entry.blocked ? <Badge tone="danger">blocked by {entry.blockedBy || 'Rift'}</Badge> : null}
              </div>
              <div className="net-detail-grid">
                <HeaderList title="Request headers" headers={entry.requestHeaders} />
                <HeaderList title="Response headers" headers={entry.responseHeaders} />
              </div>
            </div>
          </td>
        </tr>
      ) : null}
    </>
  );
}
