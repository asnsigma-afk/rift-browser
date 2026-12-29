import { useState } from 'react';
import { FREELLM_BASE_URL } from '../../shared/contract';
import { Icon } from '../icons';
import { useRift } from '../riftContext';
import { SettingsLayout } from '../components/SettingsLayout';
import { Badge, Button, Card, PageHeader, Slider, Switch } from '../components/ui';

export function AiSettingsPage() {
  const { state } = useRift();
  const ai = state.ai;
  const techy = state.techy.techyMode;
  const [models, setModels] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState('');
  const [modelText, setModelText] = useState(ai.model);

  const update = (patch: Partial<typeof ai>) => void window.rift.state.updateAI(patch);

  const loadModels = () => {
    setLoading(true);
    setStatus('Asking freeellm for its local model list…');
    void window.rift.ai
      .listModels()
      .then((result) => {
        if (result.ok) {
          setModels(result.models);
          setStatus(
            result.models.length > 0
              ? `Found ${result.models.length} local model${result.models.length === 1 ? '' : 's'}${result.latencyMs ? ` in ${result.latencyMs} ms` : ''}.`
              : 'Connected, but freeellm listed no models. Load a model there first.'
          );
          if (!ai.model && result.models.length > 0) {
            update({ model: result.models[0] });
            setModelText(result.models[0]);
          }
        } else {
          setModels([]);
          setStatus(result.error || 'Could not reach freeellm. Is it running on port 31415?');
        }
      })
      .catch(() => setStatus('Could not reach freeellm. Is it running on port 31415?'))
      .finally(() => setLoading(false));
  };

  const applyModel = (value: string) => {
    setModelText(value);
    update({ model: value.trim() });
  };

  return (
    <SettingsLayout route="rift://settings/ai">
      <PageHeader
        icon="bot"
        title="Local AI"
        subtitle="Rift AI talks only to freeellm on this PC. Nothing leaves your machine, and model lists load only when you ask."
        actions={
          <Button variant="primary" icon="bot" onClick={() => void window.rift.state.updateUi({ aiOpen: true })}>
            Open AI sidebar
          </Button>
        }
      />

      <Card title="Connection" icon="globe" desc="The address is fixed to your local freeellm server.">
        <div className="kv-row">
          <span className="kv-label">Server address</span>
          <code className="kv-value">{FREELLM_BASE_URL}</code>
        </div>
        <div className="row-actions">
          <Button icon="refresh" onClick={loadModels} disabled={loading}>
            {loading ? 'Checking…' : 'Load models'}
          </Button>
          {state.ai.model ? <Badge tone="ok">Using {state.ai.model}</Badge> : <Badge tone="warn">No model chosen</Badge>}
        </div>
        {status ? <p className="card-note">{status}</p> : null}
        {models.length > 0 ? (
          <div className="chip-wrap">
            {models.map((model) => (
              <button
                key={model}
                type="button"
                className={model === ai.model ? 'chip is-active' : 'chip'}
                onClick={() => applyModel(model)}
              >
                <Icon name="check" size={12} />
                {model}
              </button>
            ))}
          </div>
        ) : null}
        <label className="field">
          <span>Model name</span>
          <input
            className="input"
            value={modelText}
            placeholder="e.g. llama-3.1-8b-instruct"
            onChange={(event) => setModelText(event.target.value)}
            onBlur={() => applyModel(modelText)}
            spellCheck={false}
          />
        </label>
        <p className="card-note">Rift never contacts freeellm at startup. Models load only when you open the AI sidebar or press Load models.</p>
      </Card>

      <Card title="Answer style" icon="sliders" desc="Control how creative or focused the model should be.">
        <Slider
          label="Temperature"
          value={ai.temperature}
          min={0}
          max={2}
          step={0.05}
          onChange={(temperature) => update({ temperature })}
          format={(value) => value.toFixed(2)}
          hint="Low values are steady and factual. High values are more creative."
        />
        <Slider
          label="Top P"
          value={ai.topP}
          min={0.05}
          max={1}
          step={0.01}
          onChange={(topP) => update({ topP })}
          format={(value) => value.toFixed(2)}
          hint="Limits the model to the most likely words. 0.95 is a good default."
        />
        <Slider
          label="Max answer length"
          value={ai.maxTokens}
          min={128}
          max={8192}
          step={64}
          onChange={(maxTokens) => update({ maxTokens })}
          format={(value) => `${value} tokens`}
          hint="The largest size of one answer. Bigger answers use more time and memory."
        />
        <Slider
          label="Page text sent as context"
          value={ai.maxContextChars}
          min={2000}
          max={60000}
          step={1000}
          onChange={(maxContextChars) => update({ maxContextChars })}
          format={(value) => `${value.toLocaleString()} characters`}
          hint="How much of the page text Rift may include when you ask about a tab."
        />
      </Card>

      <Card title="Prompt templates" icon="edit" desc="These instructions shape every answer. Keep them clear and kind.">
        <label className="field">
          <span>System prompt</span>
          <textarea
            className="textarea"
            rows={5}
            value={ai.systemPrompt}
            onChange={(event) => update({ systemPrompt: event.target.value })}
          />
        </label>
        <label className="field">
          <span>Summarize page prompt</span>
          <textarea
            className="textarea"
            rows={3}
            value={ai.summarizePrompt}
            onChange={(event) => update({ summarizePrompt: event.target.value })}
          />
        </label>
      </Card>

      <Card title="Developer views" icon="terminal" desc={techy ? 'Techy Mode is on. These views show exactly what is sent and returned.' : 'Turn on Techy Mode to unlock raw payload inspection.'}>
        <Switch
          checked={ai.showRaw}
          onChange={(showRaw) => update({ showRaw })}
          label="Show raw JSON request and response"
          hint="See the exact payload sent to freeellm, token counts, and tokens per second."
          disabled={!techy}
        />
        <Switch
          checked={ai.showContextPreview}
          onChange={(showContextPreview) => update({ showContextPreview })}
          label="Preview page context before sending"
          hint="Show the page text that will be attached to your question."
          disabled={!techy}
        />
        {ai.model ? (
          <p className="card-note">
            Tip: the AI sidebar also shows a live tokens-per-second counter and the raw response after each answer.
          </p>
        ) : null}
      </Card>
    </SettingsLayout>
  );
}
