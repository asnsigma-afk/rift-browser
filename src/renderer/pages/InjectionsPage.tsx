import { useState } from 'react';
import type { InjectionRule } from '../../shared/contract';
import { useRift } from '../riftContext';
import { SettingsLayout, TechyLocked } from '../components/SettingsLayout';
import { Button, Card, PageHeader, Switch } from '../components/ui';
import { cx, makeId } from '../util';

export function InjectionsPage() {
  const { state, toast } = useRift();
  const [expanded, setExpanded] = useState<string | null>(null);
  if (!state.techy.techyMode) {
    return (
      <SettingsLayout route="rift://settings/injections">
        <TechyLocked title="User styles & scripts" />
      </SettingsLayout>
    );
  }

  const rules = state.injections;
  const save = (next: InjectionRule[]) => {
    void window.rift.state.setInjections(next).catch(() => toast('Could not save that rule.'));
  };

  const updateRule = (id: string, patch: Partial<InjectionRule>) => {
    save(rules.map((rule) => (rule.id === id ? { ...rule, ...patch } : rule)));
  };

  const addRule = () => {
    const rule: InjectionRule = { id: makeId('inj'), domain: '', css: '', js: '', enabled: true };
    save([...rules, rule]);
    setExpanded(rule.id);
  };

  const removeRule = (id: string) => {
    save(rules.filter((rule) => rule.id !== id));
    toast('Rule removed.');
  };

  return (
    <SettingsLayout route="rift://settings/injections">
      <PageHeader
        icon="code"
        title="User styles & scripts"
        subtitle="Change how sites look with your own CSS, or add small JavaScript helpers that run only on the domains you choose."
        actions={
          <Button variant="primary" icon="plus" onClick={addRule}>
            Add rule
          </Button>
        }
      />

      <Card title="How this works" icon="info" desc="A light, private take on browser customizer add-ons.">
        <ul className="plain-list">
          <li>
            A domain like <code>example.com</code> matches that site and its subdomains. Use <code>*</code> for every site.
          </li>
          <li>CSS restyles the page. JavaScript runs after the page loads, inside the page sandbox, with no access to Rift or your files.</li>
          <li>Rules are saved on this PC only. Switch one off to pause it without deleting it.</li>
        </ul>
      </Card>

      {rules.length === 0 ? (
        <Card title="No rules yet" icon="code">
          <p className="switch-hint">Click Add rule to create your first per-site style or script.</p>
        </Card>
      ) : (
        rules.map((rule) => {
          const open = expanded === rule.id;
          return (
            <Card
              key={rule.id}
              className={cx('rule-card', !rule.enabled && 'is-off')}
              title={rule.domain || '(no domain yet)'}
              icon="code"
              actions={
                <div className="row-actions">
                  <Button icon={open ? 'chevronDown' : 'chevronRight'} onClick={() => setExpanded(open ? null : rule.id)}>
                    {open ? 'Hide code' : 'Edit code'}
                  </Button>
                  <Button variant="danger" icon="trash" onClick={() => removeRule(rule.id)}>
                    Remove
                  </Button>
                </div>
              }
            >
              <div className="rule-fields">
                <div className="kv-row">
                  <span className="kv-label">Domain</span>
                  <input
                    className="input"
                    type="text"
                    placeholder="example.com or * for all sites"
                    value={rule.domain}
                    onChange={(event) => updateRule(rule.id, { domain: event.target.value.trim() })}
                  />
                </div>
                <Switch
                  checked={rule.enabled}
                  onChange={(enabled) => updateRule(rule.id, { enabled })}
                  label="Rule is active"
                />
              </div>
              {open ? (
                <div className="rule-editors">
                  <label className="field-label">
                    CSS
                    <textarea
                      className="code-area"
                      rows={6}
                      spellCheck={false}
                      placeholder="body { background: #10142e; }"
                      value={rule.css}
                      onChange={(event) => updateRule(rule.id, { css: event.target.value })}
                    />
                  </label>
                  <label className="field-label">
                    JavaScript
                    <textarea
                      className="code-area"
                      rows={8}
                      spellCheck={false}
                      placeholder="console.log('Hello from Rift');"
                      value={rule.js}
                      onChange={(event) => updateRule(rule.id, { js: event.target.value })}
                    />
                  </label>
                </div>
              ) : null}
            </Card>
          );
        })
      )}
    </SettingsLayout>
  );
}
