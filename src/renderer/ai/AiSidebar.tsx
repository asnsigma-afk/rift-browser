import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type {
  AIConfig,
  AIContext,
  AIRequestPayload,
  RiftState,
  UrlScanResult
} from '../../shared/contract';
import './ai.css';

export interface AiSidebarProps {
  open: boolean;
  state: RiftState;
  onClose: () => void;
  onOpenSettings: () => void;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  requestId?: string;
  status: 'done' | 'streaming' | 'error' | 'stopped';
  durationMs?: number;
  tokensPerSec?: number;
  totalTokens?: number;
  promptTokens?: number;
  completionTokens?: number;
  errorText?: string;
}

const FREELLM_ENDPOINT = 'http://127.0.0.1:31415/v1';

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function renderInline(text: string, keyPrefix: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  const regex = /(\*\*[^*\n]+\*\*|__[^_\n]+__|`[^`\n]+`|\[[^\]\n]+\]\([^)\s]+\)|\*[^*\n]+\*|_[^_\n]+_)/g;
  let lastIndex = 0;
  let index = 0;
  let match: RegExpExecArray | null = regex.exec(text);
  while (match) {
    if (match.index > lastIndex) nodes.push(text.slice(lastIndex, match.index));
    const token = match[0];
    const key = `${keyPrefix}-i${index++}`;
    if (token.startsWith('**') || token.startsWith('__')) {
      nodes.push(<strong key={key}>{token.slice(2, -2)}</strong>);
    } else if (token.startsWith('`')) {
      nodes.push(<code key={key}>{token.slice(1, -1)}</code>);
    } else if (token.startsWith('[')) {
      const link = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(token);
      if (link) {
        nodes.push(
          <span key={key} title={link[2]} className="ai-md-link">
            {link[1]}
          </span>
        );
      } else {
        nodes.push(token);
      }
    } else {
      nodes.push(<em key={key}>{token.slice(1, -1)}</em>);
    }
    lastIndex = regex.lastIndex;
    match = regex.exec(text);
  }
  if (lastIndex < text.length) nodes.push(text.slice(lastIndex));
  return nodes;
}

function Markdown({ text }: { text: string }) {
  const blocks = useMemo(() => {
    const out: ReactNode[] = [];
    const lines = text.replace(/\r\n/g, '\n').split('\n');
    let i = 0;
    let key = 0;
    while (i < lines.length) {
      const line = lines[i];
      const trimmed = line.trim();
      if (/^```/.test(trimmed)) {
        const code: string[] = [];
        i++;
        while (i < lines.length && !/^```/.test(lines[i].trim())) {
          code.push(lines[i]);
          i++;
        }
        if (i < lines.length) i++;
        out.push(
          <pre key={`code-${key++}`}>
            <code>{code.join('\n')}</code>
          </pre>
        );
        continue;
      }
      if (!trimmed) {
        i++;
        continue;
      }
      const heading = /^(#{1,4})\s+(.*)$/.exec(line);
      if (heading) {
        const level = heading[1].length;
        const inner = renderInline(heading[2], `hd-${key}`);
        if (level === 1) out.push(<h1 key={`h-${key++}`}>{inner}</h1>);
        else if (level === 2) out.push(<h2 key={`h-${key++}`}>{inner}</h2>);
        else if (level === 3) out.push(<h3 key={`h-${key++}`}>{inner}</h3>);
        else out.push(<h4 key={`h-${key++}`}>{inner}</h4>);
        i++;
        continue;
      }
      if (/^\s*([-*+]|\d+[.)])\s+/.test(line)) {
        const ordered = /^\s*\d+[.)]\s+/.test(line);
        const items: ReactNode[] = [];
        while (i < lines.length && /^\s*([-*+]|\d+[.)])\s+/.test(lines[i])) {
          const body = lines[i].replace(/^\s*([-*+]|\d+[.)])\s+/, '');
          const liKey = `li-${key}-${items.length}`;
          items.push(<li key={liKey}>{renderInline(body, liKey)}</li>);
          i++;
        }
        out.push(ordered ? <ol key={`list-${key++}`}>{items}</ol> : <ul key={`list-${key++}`}>{items}</ul>);
        continue;
      }
      const para: string[] = [];
      while (
        i < lines.length &&
        lines[i].trim() &&
        !/^```/.test(lines[i].trim()) &&
        !/^(#{1,4})\s+/.test(lines[i]) &&
        !/^\s*([-*+]|\d+[.)])\s+/.test(lines[i])
      ) {
        para.push(lines[i]);
        i++;
      }
      const paragraphKey = `p-${key++}`;
      out.push(<p key={paragraphKey}>{renderInline(para.join(' '), paragraphKey)}</p>);
    }
    return out;
  }, [text]);

  if (!text.trim()) return null;
  return <div className="ai-md">{blocks}</div>;
}

function verdictClass(verdict: UrlScanResult['verdict']): string {
  if (verdict === 'safe') return 'ai-badge ai-badge--ok';
  if (verdict === 'danger') return 'ai-badge ai-badge--danger';
  return 'ai-badge ai-badge--warn';
}

function verdictLabel(verdict: UrlScanResult['verdict']): string {
  if (verdict === 'safe') return 'Looks safe';
  if (verdict === 'danger') return 'High risk';
  return 'Use caution';
}

export function AiSidebar({ open, state, onClose, onOpenSettings }: AiSidebarProps) {
  const [models, setModels] = useState<string[]>([]);
  const [selectedModel, setSelectedModel] = useState(state.ai.model);
  const [modelsLoading, setModelsLoading] = useState(false);
  const [modelsError, setModelsError] = useState<string | null>(null);
  const [modelsEndpoint, setModelsEndpoint] = useState(`${FREELLM_ENDPOINT}/models`);
  const [modelsLatency, setModelsLatency] = useState<number | null>(null);

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [activeRequestId, setActiveRequestId] = useState<string | null>(null);
  const activeRef = useRef<string | null>(null);

  const [context, setContext] = useState<AIContext | null>(null);
  const [contextLoading, setContextLoading] = useState(false);
  const [contextError, setContextError] = useState<string | null>(null);
  const [contextOpen, setContextOpen] = useState(false);
  const [contextView, setContextView] = useState<'text' | 'markdown'>('text');

  const [rawRequest, setRawRequest] = useState<AIRequestPayload | null>(null);
  const [rawResponse, setRawResponse] = useState<string>('');
  const [liveContextChars, setLiveContextChars] = useState<number | null>(null);
  const [liveStartedAt, setLiveStartedAt] = useState<number | null>(null);
  const [liveElapsed, setLiveElapsed] = useState(0);
  const [lastStats, setLastStats] = useState<{
    durationMs?: number;
    tokensPerSec?: number;
    usage?: { promptTokens?: number; totalTokens?: number; completionTokens?: number } | null;
    contextChars?: number;
  } | null>(null);

  const [scanInput, setScanInput] = useState('');
  const [scanResult, setScanResult] = useState<UrlScanResult | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);

  const [showTechyRaw, setShowTechyRaw] = useState(true);

  const stateRef = useRef(state);
  stateRef.current = state;
  const messagesRef = useRef(messages);
  messagesRef.current = messages;
  const contextRef = useRef(context);
  contextRef.current = context;
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const prevOpenRef = useRef(false);
  const modelsBusyRef = useRef(false);
  const scanInputRef = useRef('');
  scanInputRef.current = scanInput;

  const techy = state.techy.techyMode;
  const aiConfig = state.ai;

  const patchAi = useCallback((patch: Partial<AIConfig>) => {
    void window.rift.state.updateAI(patch).catch(() => undefined);
  }, []);

  useEffect(() => {
    setSelectedModel(state.ai.model);
  }, [state.ai.model]);

  const loadModels = useCallback(async () => {
    if (modelsBusyRef.current) return;
    modelsBusyRef.current = true;
    setModelsLoading(true);
    setModelsError(null);
    try {
      const result = await window.rift.ai.listModels();
      setModelsEndpoint(result.endpoint || `${FREELLM_ENDPOINT}/models`);
      setModelsLatency(typeof result.latencyMs === 'number' ? result.latencyMs : null);
      if (!result.ok) {
        setModels([]);
        setModelsError(result.error || `Could not reach freeellm at ${result.endpoint || FREELLM_ENDPOINT}.`);
        return;
      }
      setModels(result.models);
      if (result.models.length === 0) {
        setModelsError('freeellm answered, but it reported no installed models yet.');
        return;
      }
      const current = stateRef.current.ai.model;
      if (!current || !result.models.includes(current)) {
        const first = result.models[0];
        setSelectedModel(first);
        patchAi({ model: first });
      }
    } catch (error) {
      setModels([]);
      setModelsError(
        `Could not reach freeellm at ${FREELLM_ENDPOINT}. Start your local server, then press Refresh models. (${
          error instanceof Error ? error.message : 'unknown error'
        })`
      );
    } finally {
      modelsBusyRef.current = false;
      setModelsLoading(false);
    }
  }, [patchAi]);

  const loadContext = useCallback(async () => {
    setContextLoading(true);
    setContextError(null);
    try {
      const tabState = await window.rift.tabs.getState().catch(() => null);
      const active = tabState?.tabs.find((tab) => tab.id === tabState.activeTabId) ?? null;
      if (active && active.isInternal) {
        setContext(null);
        setContextError('Rift pages are private and are never read by the AI.');
        return;
      }
      const result = await window.rift.ai.getContext();
      setContext(result);
      if (!result) setContextError('No readable page text in the active tab yet.');
    } catch {
      setContext(null);
      setContextError('Could not read the active page.');
    } finally {
      setContextLoading(false);
    }
  }, []);

  const runScan = useCallback(async (rawUrl: string) => {
    const url = rawUrl.trim();
    if (!url) return;
    setScanning(true);
    setScanError(null);
    try {
      const result = await window.rift.ai.scanUrl(url);
      setScanResult(result);
    } catch {
      setScanResult(null);
      setScanError('Could not scan that address.');
    } finally {
      setScanning(false);
    }
  }, []);

  const runScanRef = useRef(runScan);
  runScanRef.current = runScan;

  useEffect(() => {
    if (!open) {
      prevOpenRef.current = false;
      return;
    }
    if (prevOpenRef.current) return;
    prevOpenRef.current = true;
    void loadModels();
    void loadContext();
  }, [open, loadModels, loadContext]);

  useEffect(() => {
    if (!open) return;
    const subscribe = window.rift.ai.onEvent;
    if (typeof subscribe !== 'function') return;
    const off = subscribe((event) => {
      if (event.requestId !== activeRef.current) return;
      if (event.type === 'meta') {
        setRawRequest(event.request);
        setLiveContextChars(event.contextChars);
        setRawResponse('');
      } else if (event.type === 'chunk') {
        setMessages((prev) =>
          prev.map((message) =>
            message.requestId === event.requestId
              ? { ...message, content: message.content + event.delta }
              : message
          )
        );
      } else if (event.type === 'done') {
        activeRef.current = null;
        setActiveRequestId(null);
        setRawResponse(event.rawResponse);
        setLastStats({
          durationMs: event.durationMs,
          tokensPerSec: event.tokensPerSec,
          usage: event.usage,
          contextChars: liveContextChars ?? undefined
        });
        setMessages((prev) =>
          prev.map((message) =>
            message.requestId === event.requestId
              ? {
                  ...message,
                  status: 'done',
                  durationMs: event.durationMs,
                  tokensPerSec: event.tokensPerSec,
                  totalTokens: event.usage?.totalTokens,
                  promptTokens: event.usage?.promptTokens,
                  completionTokens: event.usage?.completionTokens
                }
              : message
          )
        );
      } else if (event.type === 'error') {
        activeRef.current = null;
        setActiveRequestId(null);
        if (event.request) setRawRequest(event.request);
        if (event.rawResponse) setRawResponse(event.rawResponse);
        setMessages((prev) =>
          prev.map((message) =>
            message.requestId === event.requestId
              ? {
                  ...message,
                  status: 'error',
                  errorText: event.message,
                  content: message.content || ''
                }
              : message
          )
        );
      } else if (event.type === 'stopped') {
        activeRef.current = null;
        setActiveRequestId(null);
        setMessages((prev) =>
          prev.map((message) =>
            message.requestId === event.requestId ? { ...message, status: 'stopped' } : message
          )
        );
      }
    });
    return () => {
      if (typeof off === 'function') off();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const subscribe = window.rift.ai.onScanRequest;
    if (typeof subscribe !== 'function') return;
    const off = subscribe((url) => {
      setScanInput(url);
      void runScanRef.current(url);
    });
    return () => {
      if (typeof off === 'function') off();
    };
  }, [open]);

  useEffect(() => {
    if (!liveStartedAt) {
      setLiveElapsed(0);
      return;
    }
    const timer = window.setInterval(() => {
      setLiveElapsed(Math.max(0, Date.now() - liveStartedAt));
    }, 150);
    return () => window.clearInterval(timer);
  }, [liveStartedAt]);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [messages, open]);

  const send = useCallback(
    async (mode: 'ask' | 'summarize', presetPrompt?: string) => {
      if (activeRef.current) return;
      const prompt =
        mode === 'summarize'
          ? (stateRef.current.ai.summarizePrompt || 'Summarize this page for me.').trim()
          : (presetPrompt ?? input).trim();
      if (!prompt) return;
      if (mode === 'ask' && presetPrompt === undefined) setInput('');

      const requestId = makeId('req');
      const history = messagesRef.current
        .filter((message) => message.status === 'done' || message.status === 'stopped')
        .filter((message) => message.content.trim().length > 0)
        .map((message) => ({ role: message.role, content: message.content }));

      const userMessage: ChatMessage = {
        id: makeId('msg'),
        role: 'user',
        content: prompt,
        status: 'done'
      };
      const assistantMessage: ChatMessage = {
        id: makeId('msg'),
        role: 'assistant',
        content: '',
        requestId,
        status: 'streaming'
      };
      setMessages((prev) => [...prev, userMessage, assistantMessage]);
      activeRef.current = requestId;
      setActiveRequestId(requestId);
      setLiveStartedAt(Date.now());
      setLiveContextChars(null);
      setRawResponse('');

      const currentContext = contextRef.current;
      try {
        const response = await window.rift.ai.chat({
          requestId,
          prompt,
          mode,
          history,
          ...(currentContext ? { context: currentContext } : {})
        });
        if (!response.ok && activeRef.current === requestId) {
          activeRef.current = null;
          setActiveRequestId(null);
          setMessages((prev) =>
            prev.map((message) =>
              message.requestId === requestId
                ? {
                    ...message,
                    status: 'error',
                    errorText: response.error || 'The local AI request failed.'
                  }
                : message
            )
          );
        }
      } catch (error) {
        if (activeRef.current === requestId) {
          activeRef.current = null;
          setActiveRequestId(null);
          setMessages((prev) =>
            prev.map((message) =>
              message.requestId === requestId
                ? {
                    ...message,
                    status: 'error',
                    errorText:
                      error instanceof Error ? error.message : 'The local AI request failed.'
                  }
                : message
            )
          );
        }
      }
    },
    [input]
  );

  const stop = useCallback(() => {
    const id = activeRef.current;
    if (!id) return;
    void window.rift.ai.cancel(id).catch(() => undefined);
  }, []);

  const activeTab = state.tabs.tabs.find((tab) => tab.id === state.tabs.activeTabId) ?? null;
  const streamingMessage = messages.find((message) => message.status === 'streaming') ?? null;
  const liveTokensPerSec = useMemo(() => {
    if (!streamingMessage || liveElapsed < 250) return null;
    const approx = Math.max(1, Math.round(streamingMessage.content.length / 4));
    return (approx / (liveElapsed / 1000)).toFixed(1);
  }, [streamingMessage, liveElapsed]);

  if (!open) return null;

  const rawRequestBody = rawRequest ? JSON.stringify(rawRequest.body, null, 2) : '';
  const contextText = context ? (contextView === 'markdown' ? context.markdown || context.text : context.text) : '';

  return (
    <aside className="ai-panel" aria-label="Rift AI assistant">
      <div className="ai-head">
        <div className="ai-logo" aria-hidden="true">
          R
        </div>
        <div>
          <div className="ai-title">Rift AI</div>
          <div className="ai-subtitle">Local freeellm only · nothing leaves this PC</div>
        </div>
        <div className="ai-head-spacer" />
        <button
          type="button"
          className="ai-icon-btn"
          onClick={() => void loadModels()}
          disabled={modelsLoading}
          title="Refresh model list from freeellm (manual only)"
          aria-label="Refresh models"
        >
          {modelsLoading ? '…' : '⟳'}
        </button>
        <button
          type="button"
          className="ai-icon-btn"
          onClick={onOpenSettings}
          title="Open AI settings"
          aria-label="Open AI settings"
        >
          ⚙
        </button>
        <button
          type="button"
          className="ai-icon-btn"
          onClick={onClose}
          title="Close AI sidebar"
          aria-label="Close AI sidebar"
        >
          ✕
        </button>
      </div>

      <div className="ai-model-row">
        <select
          className="ai-select"
          aria-label="AI model"
          value={selectedModel}
          onChange={(event) => {
            const next = event.target.value;
            setSelectedModel(next);
            patchAi({ model: next });
          }}
        >
          {selectedModel && !models.includes(selectedModel) && (
            <option value={selectedModel}>{selectedModel}</option>
          )}
          {!selectedModel && <option value="">No model selected</option>}
          {models.map((model) => (
            <option key={model} value={model}>
              {model}
            </option>
          ))}
        </select>
        {techy && (
          <span className="ai-badge ai-badge--techy" title={modelsEndpoint}>
            {modelsLatency !== null ? `${modelsLatency} ms` : 'local'}
          </span>
        )}
      </div>

      {modelsError && (
        <div style={{ padding: '8px 12px 0' }}>
          <div className="ai-note ai-note--warn">{modelsError}</div>
        </div>
      )}

      <div className="ai-scroll" ref={scrollRef}>
        {messages.length === 0 ? (
          <div className="ai-empty">
            <div className="ai-empty-title">Ask about the page you are on</div>
            <div className="ai-note">
              Rift AI reads the active tab on this PC and talks only to your freeellm server at{' '}
              {FREELLM_ENDPOINT}. Rift pages (rift://) are never read.
            </div>
            <div className="ai-chips">
              <button
                type="button"
                className="ai-chip"
                onClick={() => void send('ask', 'Give me the key points of this page in plain English.')}
                disabled={!!activeRequestId}
              >
                Key points
              </button>
              <button
                type="button"
                className="ai-chip"
                onClick={() => void send('ask', 'Explain this page like I am new to the topic.')}
                disabled={!!activeRequestId}
              >
                Explain simply
              </button>
              <button
                type="button"
                className="ai-chip"
                onClick={() => void send('ask', 'What are the most important facts and numbers on this page?')}
                disabled={!!activeRequestId}
              >
                Key facts
              </button>
            </div>
          </div>
        ) : (
          messages.map((message) => (
            <div key={message.id} className={`ai-msg ai-msg--${message.role}`}>
              <div className="ai-bubble">
                {message.role === 'assistant' ? (
                  <>
                    {message.content ? <Markdown text={message.content} /> : null}
                    {message.status === 'streaming' && !message.content && (
                      <span className="ai-typing" aria-label="Thinking">
                        <span />
                        <span />
                        <span />
                      </span>
                    )}
                    {message.status === 'streaming' && message.content && <span className="ai-cursor" />}
                    {message.status === 'error' && (
                      <div className="ai-note ai-note--danger">
                        {message.errorText || 'The local AI request failed.'}
                      </div>
                    )}
                    {message.status === 'stopped' && (
                      <div className="ai-note">Stopped. You can ask again whenever you like.</div>
                    )}
                  </>
                ) : (
                  <span style={{ whiteSpace: 'pre-wrap' }}>{message.content}</span>
                )}
              </div>
              {message.role === 'assistant' && message.status !== 'streaming' && (
                <div className="ai-msg-meta">
                  {message.status === 'done' && (
                    <>
                      {typeof message.tokensPerSec === 'number' && (
                        <span>{message.tokensPerSec.toFixed(1)} tok/s</span>
                      )}
                      {typeof message.totalTokens === 'number' && (
                        <span>{message.totalTokens} tokens</span>
                      )}
                      <span>local</span>
                    </>
                  )}
                  {message.status === 'stopped' && <span>stopped</span>}
                  {message.status === 'error' && <span>error</span>}
                </div>
              )}
            </div>
          ))
        )}

        {techy && (
          <div className="ai-card ai-techy">
            <div className="ai-card-title">
              <span>Techy controls</span>
              <span className="ai-badge ai-badge--techy">live</span>
            </div>
            <label className="ai-slider-row">
              <span>Temperature</span>
              <input
                type="range"
                min={0}
                max={2}
                step={0.05}
                value={aiConfig.temperature}
                onChange={(event) => patchAi({ temperature: Number(event.target.value) })}
              />
              <span className="ai-slider-val">{aiConfig.temperature.toFixed(2)}</span>
            </label>
            <label className="ai-slider-row">
              <span>Top P</span>
              <input
                type="range"
                min={0.05}
                max={1}
                step={0.05}
                value={aiConfig.topP}
                onChange={(event) => patchAi({ topP: Number(event.target.value) })}
              />
              <span className="ai-slider-val">{aiConfig.topP.toFixed(2)}</span>
            </label>
            <label className="ai-slider-row">
              <span>Max tokens</span>
              <input
                type="range"
                min={128}
                max={8192}
                step={64}
                value={aiConfig.maxTokens}
                onChange={(event) => patchAi({ maxTokens: Math.round(Number(event.target.value)) })}
              />
              <span className="ai-slider-val">{aiConfig.maxTokens}</span>
            </label>

            <div className="ai-row" style={{ justifyContent: 'space-between' }}>
              <span className="ai-context-meta">
                {activeRequestId
                  ? `Streaming… ${(liveElapsed / 1000).toFixed(1)}s${liveTokensPerSec ? ` · ~${liveTokensPerSec} tok/s` : ''}`
                  : lastStats
                    ? `Last: ${lastStats.durationMs ? (lastStats.durationMs / 1000).toFixed(2) + 's' : '—'} · ${
                        typeof lastStats.tokensPerSec === 'number' ? lastStats.tokensPerSec.toFixed(1) + ' tok/s' : '—'
                      }${lastStats.usage?.totalTokens ? ` · ${lastStats.usage.totalTokens} tokens` : ''}`
                    : 'No request yet'}
              </span>
              <button
                type="button"
                className="ai-btn ai-btn--small"
                onClick={() => setShowTechyRaw((value) => !value)}
              >
                {showTechyRaw ? 'Hide raw' : 'Show raw'}
              </button>
            </div>
            {lastStats?.usage && (
              <div className="ai-context-meta">
                prompt {lastStats.usage.promptTokens ?? '—'} · completion {lastStats.usage.completionTokens ?? '—'} ·
                total {lastStats.usage.totalTokens ?? '—'}
                {typeof liveContextChars === 'number' ? ` · context ${liveContextChars} chars` : ''}
              </div>
            )}
            {showTechyRaw && (
              <>
                <div className="ai-context-meta">
                  Request body{rawRequest ? ` → ${rawRequest.endpoint} (${rawRequest.model})` : ''}
                </div>
                <pre className="ai-pre">{rawRequestBody || 'Send a message to see the exact JSON payload.'}</pre>
                <div className="ai-context-meta">Raw response stream</div>
                <pre className="ai-pre">{rawResponse || 'No response captured yet.'}</pre>
              </>
            )}
          </div>
        )}

        <div className="ai-card">
          <div className="ai-card-title">
            <span>Page context</span>
            <span className="ai-badge">{context ? `${context.charCount} chars` : 'not loaded'}</span>
          </div>
          {contextLoading && <div className="ai-note">Reading the active tab…</div>}
          {!contextLoading && contextError && <div className="ai-note">{contextError}</div>}
          {!contextLoading && context && (
            <>
              <div className="ai-context-meta">
                <strong>{context.title || 'Untitled page'}</strong>
                <br />
                {context.url}
                {context.truncated ? ' · shortened to fit the context limit' : ''}
              </div>
              <div className="ai-row">
                <button
                  type="button"
                  className="ai-btn ai-btn--small"
                  onClick={() => setContextOpen((value) => !value)}
                >
                  {contextOpen ? 'Hide preview' : 'Preview context'}
                </button>
                {techy && (
                  <div className="ai-tabs" role="tablist" aria-label="Context view">
                    <button
                      type="button"
                      role="tab"
                      className="ai-tab"
                      aria-selected={contextView === 'text'}
                      onClick={() => setContextView('text')}
                    >
                      Text
                    </button>
                    <button
                      type="button"
                      role="tab"
                      className="ai-tab"
                      aria-selected={contextView === 'markdown'}
                      onClick={() => setContextView('markdown')}
                    >
                      Markdown
                    </button>
                  </div>
                )}
                <button
                  type="button"
                  className="ai-btn ai-btn--small"
                  onClick={() => void loadContext()}
                >
                  Reload
                </button>
              </div>
              {contextOpen && (
                <pre className="ai-pre">
                  {contextText ? contextText.slice(0, 2000) : 'This page has no readable text.'}
                  {contextText.length > 2000 ? '\n…' : ''}
                </pre>
              )}
            </>
          )}
          {!contextLoading && !context && !contextError && (
            <div className="ai-row">
              <button type="button" className="ai-btn ai-btn--small" onClick={() => void loadContext()}>
                Preview context
              </button>
            </div>
          )}
        </div>

        <div className="ai-card">
          <div className="ai-card-title">
            <span>Link and phishing scanner</span>
            {scanResult && <span className={verdictClass(scanResult.verdict)}>{verdictLabel(scanResult.verdict)}</span>}
          </div>
          <div className="ai-note">
            Checks a link locally for phishing and tracker tricks. Nothing is sent to the internet.
          </div>
          <div className="ai-row">
            <input
              className="ai-input"
              style={{ flex: 1, minWidth: 0 }}
              placeholder="Paste a link to check…"
              value={scanInput}
              onChange={(event) => setScanInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault();
                  void runScan(scanInput);
                }
              }}
            />
            <button
              type="button"
              className="ai-btn ai-btn--small"
              onClick={() => void runScan(scanInput)}
              disabled={scanning || !scanInput.trim()}
            >
              {scanning ? '…' : 'Scan'}
            </button>
          </div>
          {activeTab && !activeTab.isInternal && activeTab.url && (
            <div className="ai-row">
              <button
                type="button"
                className="ai-btn ai-btn--small"
                onClick={() => {
                  setScanInput(activeTab.url);
                  void runScan(activeTab.url);
                }}
              >
                Scan current page link
              </button>
            </div>
          )}
          {scanError && <div className="ai-note ai-note--danger">{scanError}</div>}
          {scanResult && (
            <>
              <div className="ai-context-meta">
                <strong>{scanResult.host || scanResult.url}</strong> · risk score {scanResult.score}
                {' · '}
                {scanResult.https ? 'HTTPS' : 'no HTTPS'}
                {scanResult.isIpHost ? ' · raw IP host' : ''}
                {scanResult.punycode ? ' · look-alike characters' : ''}
              </div>
              {scanResult.reasons.length > 0 && (
                <ul style={{ margin: 0, paddingLeft: 16 }} className="ai-note">
                  {scanResult.reasons.map((reason, index) => (
                    <li key={index}>{reason}</li>
                  ))}
                </ul>
              )}
            </>
          )}
        </div>
      </div>

      <div className="ai-compose">
        <div className="ai-row">
          <button
            type="button"
            className="ai-btn ai-btn--small"
            onClick={() => void send('summarize')}
            disabled={!!activeRequestId}
            title="Summarize the active page (Ctrl+Shift+S)"
          >
            Summarize page
          </button>
          <button
            type="button"
            className="ai-btn ai-btn--small"
            onClick={() => void loadModels()}
            disabled={modelsLoading}
          >
            Refresh models
          </button>
          <div style={{ flex: 1 }} />
          {activeRequestId ? (
            <button type="button" className="ai-btn ai-btn--small ai-btn--danger" onClick={stop}>
              ■ Stop
            </button>
          ) : (
            <span className="ai-badge">{selectedModel || 'no model'}</span>
          )}
        </div>
        <textarea
          className="ai-textarea"
          placeholder="Ask about this page, or type any question… (Enter to send, Shift+Enter for a new line)"
          value={input}
          onChange={(event) => setInput(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.shiftKey) {
              event.preventDefault();
              void send('ask');
            }
          }}
          disabled={!!activeRequestId}
        />
        <div className="ai-row" style={{ justifyContent: 'space-between' }}>
          <span className="ai-note">Stored only in this window. Nothing is logged or uploaded.</span>
          <button
            type="button"
            className="ai-btn ai-btn--primary"
            onClick={() => void send('ask')}
            disabled={!!activeRequestId || !input.trim()}
          >
            {activeRequestId ? 'Thinking…' : 'Send'}
          </button>
        </div>
      </div>
    </aside>
  );
}

export default AiSidebar;
