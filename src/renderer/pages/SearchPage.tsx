import { SEARCH_ENGINES } from '../../shared/navigation';
import { Icon } from '../icons';
import { useRift } from '../riftContext';
import { SettingsLayout } from '../components/SettingsLayout';
import { Badge, PageHeader } from '../components/ui';

export function SearchPage() {
  const { state } = useRift();
  const current = state.ui.searchEngine;

  return (
    <SettingsLayout route="rift://settings/search">
      <PageHeader
        icon="search"
        title="Search"
        subtitle="Pick the search engine Rift uses when you type a question in the smart address bar. Queries go straight to that engine."
      />
      <div className="choice-grid">
        {SEARCH_ENGINES.map((engine) => {
          const active = engine.id === current;
          return (
            <button
              key={engine.id}
              type="button"
              className={active ? 'choice-card is-active' : 'choice-card'}
              onClick={() => void window.rift.state.updateUi({ searchEngine: engine.id })}
            >
              <span className="choice-mark">{engine.mark}</span>
              <span className="choice-text">
                <span className="choice-title">
                  {engine.name}
                  {active ? <Badge tone="accent">Active</Badge> : null}
                </span>
                <span className="choice-desc">{engine.description}</span>
              </span>
              {active ? <Icon name="check" size={18} /> : null}
            </button>
          );
        })}
      </div>
    </SettingsLayout>
  );
}
