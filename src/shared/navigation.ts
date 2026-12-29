export const NEW_TAB_URL = 'rift://newtab';

export type SearchEngineId = 'google' | 'duckduckgo' | 'bing' | 'brave' | 'startpage';

export interface SearchEngine {
  id: SearchEngineId;
  name: string;
  mark: string;
  searchUrl: string;
  description: string;
}

export const SEARCH_ENGINES: SearchEngine[] = [
  {
    id: 'google',
    name: 'Google',
    mark: 'G',
    searchUrl: 'https://www.google.com/search?q=',
    description: 'The widest index and the most familiar results.'
  },
  {
    id: 'duckduckgo',
    name: 'DuckDuckGo',
    mark: 'D',
    searchUrl: 'https://duckduckgo.com/?q=',
    description: 'Private search with no personal profile.'
  },
  {
    id: 'bing',
    name: 'Bing',
    mark: 'B',
    searchUrl: 'https://www.bing.com/search?q=',
    description: 'Microsoft search with built-in tools.'
  },
  {
    id: 'brave',
    name: 'Brave Search',
    mark: 'B',
    searchUrl: 'https://search.brave.com/search?q=',
    description: 'An independent index with tracker blocking.'
  },
  {
    id: 'startpage',
    name: 'Startpage',
    mark: 'S',
    searchUrl: 'https://www.startpage.com/sp/search?query=',
    description: 'Google results through a private proxy.'
  }
];

export function isSearchEngineId(value: unknown): value is SearchEngineId {
  return SEARCH_ENGINES.some((engine) => engine.id === value);
}

export function searchUrl(engine: SearchEngineId, query: string): string {
  const chosen = SEARCH_ENGINES.find((item) => item.id === engine) ?? SEARCH_ENGINES[0];
  return `${chosen.searchUrl}${encodeURIComponent(query)}`;
}

function isIpv4(host: string): boolean {
  const parts = host.split('.');
  return parts.length === 4 && parts.every((part) => /^\d{1,3}$/.test(part) && Number(part) <= 255);
}

/**
 * Turns omnibox text into a safe http(s) URL.
 * Text that is not clearly a URL becomes a search query.
 */
export function normalizeInput(raw: string, engine: SearchEngineId): string {
  const input = raw.trim();
  if (!input) return NEW_TAB_URL;

  const lower = input.toLowerCase();
  if (lower === NEW_TAB_URL || lower === 'about:newtab' || lower === 'rift://new-tab') {
    return NEW_TAB_URL;
  }

  if (/^https?:\/\//i.test(input)) {
    try {
      const parsed = new URL(input);
      if (parsed.hostname) return parsed.toString();
    } catch {
      return searchUrl(engine, input);
    }
    return searchUrl(engine, input);
  }

  const hasWhitespace = /\s/.test(input);
  if (hasWhitespace) return searchUrl(engine, input);

  const hostWithPort = /^([^/?#:]+)(:\d{1,5})?([/?#].*)?$/;
  const localMatch = hostWithPort.exec(input);
  if (localMatch) {
    const host = localMatch[1].toLowerCase();
    if (host === 'localhost') return `http://${input}`;
    if (isIpv4(host)) return `http://${input}`;
    if (host === '[::1]') return `http://${input}`;
  }

  if (/^\[::1\](:\d{1,5})?([/?#].*)?$/i.test(input)) {
    return `http://${input}`;
  }

  const domainPattern =
    /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+(:\d{1,5})?([/?#].*)?$/i;
  if (domainPattern.test(input)) {
    return `https://${input}`;
  }

  return searchUrl(engine, input);
}
