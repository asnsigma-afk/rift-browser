import { useEffect, useMemo, useState } from 'react';
import type { ProcessInfo } from '../../shared/contract';
import { useRift } from '../riftContext';
import { TechyLocked } from '../components/SettingsLayout';
import { Badge, Button, Card, EmptyState, PageHeader } from '../components/ui';
import { formatMb } from '../util';

export function ProcessesPage() {
  const { state, toast } = useRift();
  const [items, setItems] = useState<ProcessInfo[]>([]);
  const techy = state.techy.techyMode;

  useEffect(() => {
    if (!techy) return;
    void window.rift.processes.list().then(setItems);
    const unsubscribe = window.rift.processes.onUpdated((next) => setItems(next));
    return () => {
      unsubscribe();
    };
  }, [techy]);

  const totals = useMemo(() => {
    return items.reduce(
      (acc, item) => {
        acc.cpu += item.cpuPercent;
        acc.memory += item.memoryMb;
        acc.heap += item.jsHeapMb;
        return acc;
      },
      { cpu: 0, memory: 0, heap: 0 }
    );
  }, [items]);

  if (!techy) {
    return (
      <div className="page">
        <TechyLocked title="Task manager" />
      </div>
    );
  }

  const kill = (tabId: string, title?: string) => {
    void window.rift.processes
      .killTab(tabId)
      .then(() => toast(`Ended the process for ${title || 'the tab'}. Reload the tab to bring it back.`))
      .catch(() => toast('Could not end that process.'));
  };

  return (
    <div className="page">
      <PageHeader
        icon="list"
        title="Task manager"
        subtitle="A live view of every Rift process and tab: process ID, CPU use, memory, and JavaScript heap. Press Shift+Esc to open this page fast."
      />

      <Card
        title="Processes"
        icon="cpu"
        desc={`${items.length} process${items.length === 1 ? '' : 'es'} · ${totals.cpu.toFixed(1)}% CPU · ${formatMb(totals.memory)} RAM · ${formatMb(totals.heap)} JS heap`}
      >
        {items.length === 0 ? (
          <EmptyState icon="list" title="Waiting for process data" hint="Process numbers refresh about every two seconds." />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Type</th>
                  <th>Tab or process</th>
                  <th>PID</th>
                  <th>CPU</th>
                  <th>Memory</th>
                  <th>JS heap</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <Badge tone={item.type === 'tab' ? 'accent' : item.type === 'browser' ? 'ok' : 'neutral'}>{item.type}</Badge>
                    </td>
                    <td className="proc-title">
                      <span title={item.url || item.title || ''}>{item.title || '—'}</span>
                    </td>
                    <td className="mono">{item.pid || '—'}</td>
                    <td className="mono">{item.cpuPercent.toFixed(1)}%</td>
                    <td className="mono">{formatMb(item.memoryMb)}</td>
                    <td className="mono">{item.type === 'tab' ? formatMb(item.jsHeapMb) : '—'}</td>
                    <td>
                      {item.tabId ? (
                        <Button variant="danger" icon="close" onClick={() => kill(item.tabId as string, item.title)}>
                          End process
                        </Button>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
