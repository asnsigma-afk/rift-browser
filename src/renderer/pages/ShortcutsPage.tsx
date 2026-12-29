import { useCallback, useEffect, useRef, useState } from 'react';
import type { ShortcutAction, ShortcutGroup } from '../../shared/shortcuts';
import {
  SHORTCUT_DEFINITIONS,
  isModifierOnlyKey,
  keyboardEventToAccelerator
} from '../../shared/shortcuts';
import { Icon } from '../icons';
import { useRift } from '../riftContext';
import { SettingsLayout } from '../components/SettingsLayout';
import { Button, Card, PageHeader } from '../components/ui';
import { cx } from '../util';

const GROUPS: ShortcutGroup[] = ['Tabs', 'Interface', 'Rift Tools', 'Privacy'];

export function ShortcutsPage() {
  const { state, toast } = useRift();
  const shortcuts = state.shortcuts;
  const [capturing, setCapturing] = useState<ShortcutAction | null>(null);
  const capturingRef = useRef<ShortcutAction | null>(null);

  const stopCapture = useCallback(() => {
    capturingRef.current = null;
    setCapturing(null);
    window.rift.ui.setShortcutCapture(false);
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const action = capturingRef.current;
      if (!action) return;
      event.preventDefault();
      event.stopPropagation();
      if (event.key === 'Escape') {
        stopCapture();
        toast('Shortcut change cancelled.');
        return;
      }
      if (isModifierOnlyKey(event.key)) return;
      const accelerator = keyboardEventToAccelerator({
        key: event.key,
        ctrlKey: event.ctrlKey,
        altKey: event.altKey,
        shiftKey: event.shiftKey,
        metaKey: event.metaKey
      });
      if (!accelerator) return;
      stopCapture();
      void window.rift.state
        .updateShortcuts({ [action]: accelerator })
        .then(() => toast(`Shortcut saved: ${accelerator}`))
        .catch(() => toast('Could not save that shortcut.'));
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [stopCapture, toast]);

  useEffect(() => () => window.rift.ui.setShortcutCapture(false), []);

  const beginCapture = (action: ShortcutAction) => {
    if (capturingRef.current === action) {
      stopCapture();
      return;
    }
    capturingRef.current = action;
    setCapturing(action);
    window.rift.ui.setShortcutCapture(true);
  };

  const resetAll = () => {
    stopCapture();
    void window.rift.state
      .resetShortcuts()
      .then(() => toast('All shortcuts are back to their defaults.'))
      .catch(() => toast('Could not reset shortcuts.'));
  };

  return (
    <SettingsLayout route="rift://settings/shortcuts">
      <PageHeader
        icon="keyboard"
        title="Shortcuts"
        subtitle="These keys work anywhere in Rift, even while a web page has focus. Click Change, then press the new key combination."
        actions={
          <Button icon="refresh" onClick={resetAll}>
            Reset all shortcuts
          </Button>
        }
      />

      {GROUPS.map((group) => (
        <Card key={group} title={group} icon={group === 'Tabs' ? 'layers' : group === 'Privacy' ? 'shield' : group === 'Rift Tools' ? 'zap' : 'sliders'}>
          <div className="shortcut-list">
            {SHORTCUT_DEFINITIONS.filter((def) => def.group === group).map((def) => {
              const isCapturing = capturing === def.action;
              const binding = shortcuts[def.action] || def.defaultBinding;
              const keys = binding.split(',').map((part) => part.trim()).filter(Boolean);
              return (
                <div key={def.action} className={cx('shortcut-row', isCapturing && 'is-capturing')}>
                  <div className="shortcut-text">
                    <div className="shortcut-label">{def.label}</div>
                    <div className="shortcut-desc">{def.description}</div>
                  </div>
                  <div className="shortcut-keys">
                    {isCapturing ? (
                      <span className="shortcut-waiting">
                        <Icon name="keyboard" size={14} />
                        Press keys now (Esc cancels)
                      </span>
                    ) : (
                      keys.map((key, index) => (
                        <span key={`${def.action}-${index}`}>
                          {index > 0 ? <span className="shortcut-or">or</span> : null}
                          <kbd className="kbd">{key}</kbd>
                        </span>
                      ))
                    )}
                  </div>
                  <Button variant={isCapturing ? 'danger' : 'default'} icon={isCapturing ? 'close' : 'edit'} onClick={() => beginCapture(def.action)}>
                    {isCapturing ? 'Cancel' : 'Change'}
                  </Button>
                </div>
              );
            })}
          </div>
        </Card>
      ))}
    </SettingsLayout>
  );
}
