// Extension Publisher Studio backend: starter templates, validation, project files, ZIP and CRX3 packaging.
// Pure Node built-ins only. Nothing here touches the network.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import type {
  PublisherCreateResult,
  PublisherIssue,
  PublisherPackageResult,
  PublisherPermissionAudit,
  PublisherTemplate,
  PublisherValidation
} from '../shared/contract';

const PNG_ICON =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';

function iconFiles(): Record<string, string> {
  return {
    'icons/icon16.png': PNG_ICON,
    'icons/icon48.png': PNG_ICON,
    'icons/icon128.png': PNG_ICON
  };
}

const SHARED_CSS = `:root { color-scheme: light dark; }
* { box-sizing: border-box; }
body {
  margin: 0;
  font-family: "Segoe UI", system-ui, -apple-system, sans-serif;
  background: linear-gradient(135deg, #11142e, #1d1440);
  color: #f2f4ff;
  min-width: 300px;
}
main { padding: 16px; display: flex; flex-direction: column; gap: 12px; }
h1 { font-size: 16px; margin: 0; letter-spacing: 0.2px; }
p { margin: 0; font-size: 13px; color: #b9c2e6; line-height: 1.45; }
button {
  border: 0;
  border-radius: 10px;
  padding: 10px 14px;
  font-weight: 600;
  font-size: 13px;
  cursor: pointer;
  color: #04151b;
  background: linear-gradient(135deg, #3de8ff, #ff45c8);
}
button.secondary { background: #262b55; color: #f2f4ff; }
.count { font-size: 28px; font-weight: 700; text-align: center; padding: 8px 0; }
`;

function popupShell(title: string, body: string, extraHead = ''): string {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${title}</title>
  <link rel="stylesheet" href="popup.css" />
  ${extraHead}
</head>
<body>
  <main>
${body}
  </main>
  <script src="popup.js"></script>
</body>
</html>
`;
}

function buildPopupTool(): Record<string, string> {
  return {
    'manifest.json': JSON.stringify(
      {
        manifest_version: 3,
        name: 'Rift Popup Tool',
        version: '1.0.0',
        description: 'A friendly popup with a local click counter that stays on this device.',
        icons: { '16': 'icons/icon16.png', '48': 'icons/icon48.png', '128': 'icons/icon128.png' },
        action: { default_title: 'Rift Popup Tool', default_popup: 'popup.html' },
        permissions: ['storage']
      },
      null,
      2
    ),
    'popup.html': popupShell(
      'Rift Popup Tool',
      `    <h1>Rift Popup Tool</h1>
    <p>Every tap is saved only in this extension's local storage.</p>
    <div class="count" id="count">0</div>
    <button id="tap">Tap me</button>
    <button id="reset" class="secondary">Reset counter</button>`
    ),
    'popup.css': SHARED_CSS,
    'popup.js': `const countEl = document.getElementById('count');
const tapEl = document.getElementById('tap');
const resetEl = document.getElementById('reset');

function render(value) {
  countEl.textContent = String(value);
}

chrome.storage.local.get({ clicks: 0 }).then((data) => render(data.clicks));

tapEl.addEventListener('click', () => {
  chrome.storage.local.get({ clicks: 0 }).then((data) => {
    const next = data.clicks + 1;
    chrome.storage.local.set({ clicks: next }).then(() => render(next));
  });
});

resetEl.addEventListener('click', () => {
  chrome.storage.local.set({ clicks: 0 }).then(() => render(0));
});
`,
    'README.md': `# Rift Popup Tool

A tiny Manifest V3 starter made in Rift Publisher Studio.

- Click the toolbar icon to open the popup.
- The counter is stored locally with \`chrome.storage.local\`.
- Edit \`popup.html\`, \`popup.css\` and \`popup.js\`, then press **Test in Rift** or **Package**.
`,
    ...iconFiles()
  };
}

function buildPageTheme(): Record<string, string> {
  return {
    'manifest.json': JSON.stringify(
      {
        manifest_version: 3,
        name: 'Page Theme Customizer',
        version: '1.0.0',
        description: 'Restyle the page in the active tab with a soft tint chosen by you.',
        icons: { '16': 'icons/icon16.png', '48': 'icons/icon48.png', '128': 'icons/icon128.png' },
        action: { default_title: 'Page Theme Customizer', default_popup: 'popup.html' },
        permissions: ['activeTab', 'scripting', 'storage']
      },
      null,
      2
    ),
    'popup.html': popupShell(
      'Page Theme Customizer',
      `    <h1>Page Theme Customizer</h1>
    <p>Pick a tint. It is applied to the page in the active tab only when you press a button.</p>
    <label for="tint">Tint color</label>
    <input id="tint" type="color" value="#7bd8ff" />
    <button id="apply">Apply tint</button>
    <button id="clear" class="secondary">Remove tint</button>`
    ),
    'popup.css': `${SHARED_CSS}
input[type="color"] { width: 100%; height: 40px; border: 0; border-radius: 10px; background: transparent; }
`,
    'popup.js': `const tintEl = document.getElementById('tint');
const applyEl = document.getElementById('apply');
const clearEl = document.getElementById('clear');

chrome.storage.local.get({ tint: '#7bd8ff' }).then((data) => {
  tintEl.value = data.tint;
});

async function getActiveTab() {
  const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  return tabs[0];
}

applyEl.addEventListener('click', async () => {
  const color = tintEl.value;
  await chrome.storage.local.set({ tint: color });
  const tab = await getActiveTab();
  if (!tab || typeof tab.id !== 'number') return;
  await chrome.scripting.executeScript({
    target: { tabId: tab.id },
    func: (picked) => {
      let style = document.getElementById('rift-publisher-tint');
      if (!style) {
        style = document.createElement('style');
        style.id = 'rift-publisher-tint';
        document.documentElement.appendChild(style);
      }
      style.textContent = 'html { background: ' + picked + ' !important; } body { background-color: ' + picked + '22 !important; }';
    },
    args: [color]
  });
});

clearEl.addEventListener('click', async () => {
  const tab = await getActiveTab();
  if (!tab || typeof tab.id !== 'number') return;
  await chrome.scripting.executeScript({
    target: { tabId: tab.id },
    func: () => {
      const style = document.getElementById('rift-publisher-tint');
      if (style) style.remove();
    }
  });
});
`,
    'README.md': `# Page Theme Customizer

A Manifest V3 starter that uses \`activeTab\` and \`scripting\`.

- Open any normal website tab.
- Open the popup, pick a tint and press **Apply tint**.
- Press **Remove tint** to clean up.

The extension only touches a tab after you click the toolbar button.
`,
    ...iconFiles()
  };
}

function buildContentHelper(): Record<string, string> {
  return {
    'manifest.json': JSON.stringify(
      {
        manifest_version: 3,
        name: 'Content Script Helper',
        version: '1.0.0',
        description: 'Adds a small reading card to pages, showing link count and a reading-time estimate.',
        icons: { '16': 'icons/icon16.png', '48': 'icons/icon48.png', '128': 'icons/icon128.png' },
        action: { default_title: 'Content Script Helper', default_popup: 'popup.html' },
        permissions: ['storage'],
        content_scripts: [
          {
            matches: ['http://*/*', 'https://*/*'],
            js: ['content.js'],
            css: ['styles.css'],
            run_at: 'document_idle'
          }
        ]
      },
      null,
      2
    ),
    'popup.html': popupShell(
      'Content Script Helper',
      `    <h1>Content Script Helper</h1>
    <p>Turn the reading card on or off. The change applies to open and future pages.</p>
    <button id="toggle">Turn off</button>`
    ),
    'popup.css': SHARED_CSS,
    'popup.js': `const toggleEl = document.getElementById('toggle');

function render(enabled) {
  toggleEl.textContent = enabled ? 'Turn off' : 'Turn on';
}

chrome.storage.local.get({ helperEnabled: true }).then((data) => render(data.helperEnabled));

toggleEl.addEventListener('click', () => {
  chrome.storage.local.get({ helperEnabled: true }).then((data) => {
    const next = !data.helperEnabled;
    chrome.storage.local.set({ helperEnabled: next }).then(() => render(next));
  });
});
`,
    'styles.css': `#rift-helper-card {
  position: fixed;
  right: 16px;
  bottom: 16px;
  z-index: 2147483646;
  max-width: 230px;
  padding: 10px 12px;
  border-radius: 12px;
  background: rgba(17, 20, 46, 0.92);
  color: #f2f4ff;
  font: 12px/1.45 "Segoe UI", system-ui, sans-serif;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.35);
  border: 1px solid rgba(123, 216, 255, 0.35);
}
#rift-helper-card strong { color: #7bd8ff; display: block; margin-bottom: 2px; }
`,
    'content.js': `(() => {
  const CARD_ID = 'rift-helper-card';

  function removeCard() {
    const existing = document.getElementById(CARD_ID);
    if (existing) existing.remove();
  }

  function addCard() {
    if (document.getElementById(CARD_ID) || !document.body) return;
    const text = (document.body.innerText || '').trim();
    const words = text ? text.split(/\\s+/).length : 0;
    const minutes = Math.max(1, Math.round(words / 220));
    const links = document.querySelectorAll('a[href]').length;
    const card = document.createElement('div');
    card.id = CARD_ID;
    const title = document.createElement('strong');
    title.textContent = 'Reading card';
    const info = document.createElement('span');
    info.textContent = minutes + ' min read · ' + links + ' links · ' + words + ' words';
    card.append(title, info);
    document.body.appendChild(card);
  }

  async function refresh() {
    const data = await chrome.storage.local.get({ helperEnabled: true });
    if (data.helperEnabled) addCard();
    else removeCard();
  }

  refresh();
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes.helperEnabled) refresh();
  });
})();
`,
    'README.md': `# Content Script Helper

A Manifest V3 content-script starter.

- \`content.js\` runs after each page loads on http and https sites.
- \`styles.css\` styles the small reading card.
- The popup switches the card on and off with \`chrome.storage.local\`.
- Remove the \`content_scripts\` section if you want a popup-only extension.
`,
    ...iconFiles()
  };
}

function buildGamerOverlay(): Record<string, string> {
  return {
    'manifest.json': JSON.stringify(
      {
        manifest_version: 3,
        name: 'Gamer Overlay',
        version: '1.0.0',
        description: 'A lightweight clock and frame-rate badge for pages, drawn inside a closed shadow root.',
        icons: { '16': 'icons/icon16.png', '48': 'icons/icon48.png', '128': 'icons/icon128.png' },
        action: { default_title: 'Gamer Overlay', default_popup: 'popup.html' },
        permissions: ['storage'],
        content_scripts: [
          {
            matches: ['http://*/*', 'https://*/*'],
            js: ['content.js'],
            run_at: 'document_idle'
          }
        ]
      },
      null,
      2
    ),
    'popup.html': popupShell(
      'Gamer Overlay',
      `    <h1>Gamer Overlay</h1>
    <p>Show a compact clock and FPS badge in the top-right corner of pages.</p>
    <button id="toggle">Turn off</button>`
    ),
    'popup.css': SHARED_CSS,
    'popup.js': `const toggleEl = document.getElementById('toggle');

function render(enabled) {
  toggleEl.textContent = enabled ? 'Turn off' : 'Turn on';
}

chrome.storage.local.get({ overlayEnabled: true }).then((data) => render(data.overlayEnabled));

toggleEl.addEventListener('click', () => {
  chrome.storage.local.get({ overlayEnabled: true }).then((data) => {
    const next = !data.overlayEnabled;
    chrome.storage.local.set({ overlayEnabled: next }).then(() => render(next));
  });
});
`,
    'content.js': `(() => {
  const HOST_ID = 'rift-gamer-overlay-host';
  let host = null;
  let rafId = 0;

  function stop() {
    if (rafId) cancelAnimationFrame(rafId);
    rafId = 0;
    if (host) host.remove();
    host = null;
  }

  function start() {
    if (document.getElementById(HOST_ID) || !document.body) return;
    host = document.createElement('div');
    host.id = HOST_ID;
    host.style.cssText = 'position:fixed;top:10px;right:10px;z-index:2147483647;pointer-events:none;';
    const shadow = host.attachShadow({ mode: 'closed' });
    const badge = document.createElement('div');
    badge.style.cssText =
      'font:600 12px/1.2 "Segoe UI",system-ui,sans-serif;color:#eaffff;background:rgba(10,14,32,.86);' +
      'padding:6px 10px;border-radius:10px;border:1px solid rgba(61,232,255,.45);box-shadow:0 4px 14px rgba(0,0,0,.35);';
    shadow.appendChild(badge);
    document.body.appendChild(host);

    let frames = 0;
    let last = performance.now();
    let fps = 0;
    const loop = (now) => {
      frames += 1;
      if (now - last >= 1000) {
        fps = Math.round((frames * 1000) / (now - last));
        frames = 0;
        last = now;
      }
      const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      badge.textContent = time + '  ·  ' + fps + ' fps';
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
  }

  async function refresh() {
    const data = await chrome.storage.local.get({ overlayEnabled: true });
    if (data.overlayEnabled) start();
    else stop();
  }

  refresh();
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes.overlayEnabled) refresh();
  });
})();
`,
    'README.md': `# Gamer Overlay

A Manifest V3 starter that paints a small clock and live FPS badge on web pages.

- The overlay lives in a closed shadow root, so page styles do not leak in.
- The popup switches it on and off with \`chrome.storage.local\`.
- Change the colors in \`content.js\` or make the badge draggable as a next step.
`,
    ...iconFiles()
  };
}

const TEMPLATE_BUILDERS: Record<string, () => Record<string, string>> = {
  'popup-tool': buildPopupTool,
  'page-theme': buildPageTheme,
  'content-helper': buildContentHelper,
  'gamer-overlay': buildGamerOverlay
};

const TEMPLATE_INFO: Array<{ id: string; name: string; description: string }> = [
  { id: 'popup-tool', name: 'Popup Tool', description: 'A toolbar popup with a local counter and clean starter styles.' },
  { id: 'page-theme', name: 'Page Theme Customizer', description: 'A popup that tints the page in the active tab with one click.' },
  { id: 'content-helper', name: 'Content Script Helper', description: 'A content script that adds a reading card to web pages.' },
  { id: 'gamer-overlay', name: 'Gamer Overlay', description: 'A lightweight clock and FPS badge drawn in a closed shadow root.' }
];

export function listPublisherTemplates(): PublisherTemplate[] {
  return TEMPLATE_INFO.map((info) => ({
    id: info.id,
    name: info.name,
    description: info.description,
    files: TEMPLATE_BUILDERS[info.id]()
  }));
}

// ---------------------------------------------------------------------------
// Paths and files
// ---------------------------------------------------------------------------

function safeRelPath(raw: string): string | null {
  if (typeof raw !== 'string') return null;
  const normalized = raw.replace(/\\/g, '/').replace(/^\/+/, '').trim();
  if (!normalized || normalized.includes('\0')) return null;
  const parts = normalized.split('/');
  if (parts.some((part) => part === '' || part === '.' || part === '..')) return null;
  if (normalized.length > 240) return null;
  return parts.join(path.sep);
}

function bytesFor(content: string): Buffer {
  if (typeof content === 'string' && content.startsWith('data:')) {
    const comma = content.indexOf(',');
    if (comma > 0) {
      const meta = content.slice(5, comma);
      const data = content.slice(comma + 1);
      try {
        if (meta.includes(';base64')) return Buffer.from(data, 'base64');
        return Buffer.from(decodeURIComponent(data), 'utf8');
      } catch {
        return Buffer.from('', 'utf8');
      }
    }
  }
  return Buffer.from(typeof content === 'string' ? content : '', 'utf8');
}

function writeFilesToDir(dir: string, files: Record<string, string>): void {
  for (const [rawName, content] of Object.entries(files)) {
    const rel = safeRelPath(rawName);
    if (!rel) continue;
    const target = path.resolve(dir, rel);
    if (!target.startsWith(dir + path.sep)) continue;
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, bytesFor(content));
  }
}

export function slugify(raw: string, fallback = 'rift-extension'): string {
  const slug = (raw || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return slug || fallback;
}

function safeVersion(raw: string): string {
  const cleaned = (raw || '').trim().replace(/[^0-9A-Za-z._-]/g, '');
  return cleaned || '1.0.0';
}

function uniqueDir(baseDir: string, name: string): string {
  let candidate = path.join(baseDir, name);
  let counter = 1;
  while (fs.existsSync(candidate)) {
    counter += 1;
    candidate = path.join(baseDir, `${name}-${counter}`);
  }
  return candidate;
}

/** Resolves a user-supplied path and confirms it stays inside the Publisher folder. */
export function isInsidePublisherFolder(baseDir: string, rawPath: string): string | null {
  if (typeof rawPath !== 'string' || !rawPath.trim()) return null;
  const resolved = path.resolve(rawPath);
  const base = path.resolve(baseDir);
  if (resolved !== base && !resolved.startsWith(base + path.sep)) return null;
  return resolved;
}

// ---------------------------------------------------------------------------
// Validation
// ---------------------------------------------------------------------------

interface PermissionInfo {
  risk: 'low' | 'medium' | 'high';
  explanation: string;
}

const PERMISSION_AUDIT: Record<string, PermissionInfo> = {
  storage: { risk: 'low', explanation: 'Saves small amounts of extension data on this PC.' },
  activeTab: { risk: 'low', explanation: 'Can use the current tab only after you click the extension.' },
  scripting: { risk: 'low', explanation: 'Can add CSS or JavaScript to the tab you clicked.' },
  contextMenus: { risk: 'low', explanation: 'Adds items to the right-click menu.' },
  alarms: { risk: 'low', explanation: 'Schedules small background tasks.' },
  notifications: { risk: 'low', explanation: 'Can show desktop notifications.' },
  unlimitedStorage: { risk: 'low', explanation: 'Can store more local extension data.' },
  downloads: { risk: 'medium', explanation: 'Can start downloads and read your download history.' },
  history: { risk: 'high', explanation: 'Can read and change your full browsing history.' },
  tabs: { risk: 'high', explanation: 'Can read tab titles and URLs on every tab, and open or close tabs.' },
  cookies: { risk: 'high', explanation: 'Can read and change website cookies, including sign-in sessions.' },
  webRequest: { risk: 'high', explanation: 'Can observe and change network requests on matching sites.' },
  webRequestBlocking: { risk: 'high', explanation: 'Can block or redirect network requests.' },
  declarativeNetRequest: { risk: 'medium', explanation: 'Can block network requests with declarative rules.' },
  management: { risk: 'high', explanation: 'Can list, enable, disable, or remove other extensions.' },
  nativeMessaging: { risk: 'high', explanation: 'Can talk to companion apps installed on this PC and exchange data with them.' },
  debugger: { risk: 'high', explanation: 'Can attach to tabs, read traffic, and run code with deep access.' },
  proxy: { risk: 'high', explanation: 'Can change the proxy used for all browser traffic.' },
  privacy: { risk: 'high', explanation: 'Can change privacy-related browser settings.' },
  clipboardRead: { risk: 'high', explanation: 'Can read the text on your clipboard.' },
  clipboardWrite: { risk: 'low', explanation: 'Can write text to your clipboard.' },
  bookmarks: { risk: 'medium', explanation: 'Can read and change your bookmarks.' },
  topSites: { risk: 'low', explanation: 'Can read your most visited sites.' },
  sessions: { risk: 'medium', explanation: 'Can read recently closed tabs and windows.' },
  identity: { risk: 'medium', explanation: 'Can read a basic profile identifier.' },
  geolocation: { risk: 'high', explanation: 'Can ask for your location.' },
  debugger_extra: { risk: 'high', explanation: 'Deep debugging access.' }
};

const HOST_HIGH = new Set(['<all_urls>', '*://*/*', 'http://*/*', 'https://*/*', '*://*', 'file:///*']);

function auditPermission(permission: string): PublisherPermissionAudit {
  const known = PERMISSION_AUDIT[permission];
  if (known) return { permission, risk: known.risk, explanation: known.explanation };
  if (HOST_HIGH.has(permission)) {
    return { permission, risk: 'high', explanation: 'Can read and change data on matching websites.' };
  }
  if (permission.includes('://') || permission === '*') {
    return { permission, risk: 'medium', explanation: 'Can access pages that match this site pattern.' };
  }
  return {
    permission,
    risk: 'medium',
    explanation: `Review "${permission}" before sharing this extension. Rift does not recognise it.`
  };
}

function checkHtmlFiles(
  htmlPath: string,
  files: Record<string, string>,
  issues: PublisherIssue[],
  label: string
): void {
  const html = files[htmlPath];
  if (typeof html !== 'string') return;
  const baseDir = path.posix.dirname(htmlPath.replace(/\\/g, '/'));
  const refs: Array<{ kind: 'script' | 'style'; ref: string }> = [];
  const scriptPattern = /<script\b([^>]*)>/gi;
  let match: RegExpExecArray | null;
  while ((match = scriptPattern.exec(html))) {
    const attrs = match[1];
    const srcMatch = /\bsrc\s*=\s*["']([^"']+)["']/i.exec(attrs);
    if (srcMatch) {
      refs.push({ kind: 'script', ref: srcMatch[1] });
    } else if (attrs.trim() !== '' || !/<\/script>/i.test(html.slice(match.index))) {
      issues.push({
        severity: 'warning',
        code: 'inline-script',
        message: `Inline scripts are blocked by Manifest V3. Move this script into its own .js file in ${label}.`,
        path: htmlPath
      });
    }
  }
  const linkPattern = /<link\b[^>]*\bhref\s*=\s*["']([^"']+)["'][^>]*>/gi;
  while ((match = linkPattern.exec(html))) {
    const ref = match[1];
    if (/^https?:/i.test(ref)) {
      issues.push({
        severity: 'warning',
        code: 'remote-resource',
        message: `${label} loads a remote file (${ref}). Remote files break offline use and can leak data.`,
        path: htmlPath
      });
    } else if (!ref.startsWith('data:') && !ref.startsWith('#')) {
      refs.push({ kind: 'style', ref });
    }
  }
  const inlineHandler = /<[a-z][^>]*\son[a-z]+\s*=\s*["'][^"']+["']/i;
  if (inlineHandler.test(html)) {
    issues.push({
      severity: 'warning',
      code: 'inline-handler',
      message: `${label} uses an inline event handler, which Manifest V3 blocks. Attach listeners from a .js file instead.`,
      path: htmlPath
    });
  }
  for (const ref of refs) {
    if (/^(chrome-extension:|data:|#|https?:|mailto:)/i.test(ref.ref)) continue;
    const cleaned = ref.ref.split(/[?#]/)[0];
    const resolved = path.posix.normalize(baseDir === '.' ? cleaned : `${baseDir}/${cleaned}`);
    if (!files[resolved] && !files[resolved.replace(/\\/g, '/')]) {
      issues.push({
        severity: 'error',
        code: 'missing-reference',
        message: `${label} points to "${cleaned}", but that file is not in this project.`,
        path: htmlPath
      });
    }
  }
}

function checkManifestFileRef(
  files: Record<string, string>,
  rel: unknown,
  issues: PublisherIssue[],
  what: string
): void {
  if (typeof rel !== 'string' || !rel.trim()) return;
  const key = rel.replace(/\\/g, '/').replace(/^\/+/, '');
  if (!files[key]) {
    issues.push({
      severity: 'error',
      code: 'missing-file',
      message: `${what} "${key}" is listed in manifest.json, but the file is missing.`,
      path: 'manifest.json'
    });
    return;
  }
  if (key.toLowerCase().endsWith('.svg') && what.toLowerCase().includes('icon')) {
    issues.push({
      severity: 'info',
      code: 'svg-icon',
      message: `Icon "${key}" is an SVG. Chromium expects PNG icons; SVG files are packaged but may not show.`,
      path: 'manifest.json'
    });
  }
}

export function validateFiles(files: Record<string, string>): PublisherValidation {
  const issues: PublisherIssue[] = [];
  const permissions: PublisherPermissionAudit[] = [];
  const safeFiles = files && typeof files === 'object' ? files : {};
  const manifestText = safeFiles['manifest.json'];

  if (typeof manifestText !== 'string' || !manifestText.trim()) {
    return {
      ok: false,
      issues: [{ severity: 'error', code: 'missing-manifest', message: 'This project has no manifest.json file.', path: 'manifest.json' }],
      permissions
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(manifestText);
  } catch (error) {
    return {
      ok: false,
      issues: [
        {
          severity: 'error',
          code: 'manifest-json',
          message: `manifest.json is not valid JSON: ${error instanceof Error ? error.message : 'syntax error'}`,
          path: 'manifest.json'
        }
      ],
      permissions
    };
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    return {
      ok: false,
      issues: [{ severity: 'error', code: 'manifest-object', message: 'manifest.json must contain one JSON object.', path: 'manifest.json' }],
      permissions
    };
  }
  const manifest = parsed as Record<string, unknown>;

  if (manifest.manifest_version !== 3) {
    issues.push({
      severity: 'error',
      code: 'manifest-version',
      message: 'Rift Publisher Studio builds Manifest V3 extensions. Set "manifest_version" to 3.',
      path: 'manifest.json'
    });
  }
  if (typeof manifest.name !== 'string' || !manifest.name.trim()) {
    issues.push({ severity: 'error', code: 'name', message: 'Add a name for your extension.', path: 'manifest.json' });
  } else if (manifest.name.length > 75) {
    issues.push({ severity: 'warning', code: 'name-length', message: 'Names longer than 75 characters are cut off in Chrome.', path: 'manifest.json' });
  }
  if (typeof manifest.version !== 'string' || !/^\d+(\.\d+){0,3}$/.test(manifest.version)) {
    issues.push({
      severity: 'error',
      code: 'version',
      message: 'Version must be numbers separated by dots, like 1.0.0 or 1.2.',
      path: 'manifest.json'
    });
  }
  if (typeof manifest.description !== 'string' || !manifest.description.trim()) {
    issues.push({ severity: 'error', code: 'description', message: 'Add a short description in manifest.json.', path: 'manifest.json' });
  } else if (manifest.description.length > 132) {
    issues.push({ severity: 'warning', code: 'description-length', message: 'Descriptions longer than 132 characters are shortened in Chrome.', path: 'manifest.json' });
  }

  if (manifest.icons && typeof manifest.icons === 'object' && !Array.isArray(manifest.icons)) {
    for (const [size, iconPath] of Object.entries(manifest.icons as Record<string, unknown>)) {
      if (!/^\d+$/.test(size)) {
        issues.push({ severity: 'warning', code: 'icon-size', message: `Icon size "${size}" should be a number such as "16" or "128".`, path: 'manifest.json' });
      }
      checkManifestFileRef(safeFiles, iconPath, issues, 'Icon');
    }
  } else {
    issues.push({ severity: 'info', code: 'no-icons', message: 'No icons are listed. Chrome will use a default puzzle icon.', path: 'manifest.json' });
  }
  const iconsObj = manifest.icons as Record<string, unknown> | undefined;
  if (iconsObj) {
    for (const iconPath of Object.values(iconsObj)) {
      if (typeof iconPath === 'string' && /\.(svg|ico)$/i.test(iconPath)) {
        issues.push({ severity: 'info', code: 'icon-format', message: `Icon "${iconPath}" is not a PNG. Chrome recommends PNG icons in 16, 48 and 128 pixels.`, path: 'manifest.json' });
      }
    }
  }

  const action = manifest.action as Record<string, unknown> | undefined;
  const browserAction = manifest.browser_action as Record<string, unknown> | undefined;
  const actionObj = action || browserAction;
  if (actionObj) {
    if (browserAction && !action) {
      issues.push({ severity: 'warning', code: 'browser-action', message: 'Use "action" instead of "browser_action" in Manifest V3.', path: 'manifest.json' });
    }
    if (actionObj.default_popup !== undefined) {
      const popup = actionObj.default_popup;
      if (typeof popup !== 'string' || !popup.trim()) {
        issues.push({ severity: 'error', code: 'popup-path', message: 'action.default_popup must be a file name, like popup.html.', path: 'manifest.json' });
      } else {
        checkManifestFileRef(safeFiles, popup, issues, 'Popup page');
        const key = popup.replace(/\\/g, '/').replace(/^\/+/, '');
        if (safeFiles[key]) checkHtmlFiles(key, safeFiles, issues, 'the popup');
      }
    }
    if (Array.isArray(actionObj.default_icon)) {
      issues.push({ severity: 'warning', code: 'default-icon-array', message: 'Default icons should be an object such as {"16": "icons/icon16.png"}.', path: 'manifest.json' });
    } else if (actionObj.default_icon && typeof actionObj.default_icon === 'object') {
      for (const iconPath of Object.values(actionObj.default_icon as Record<string, unknown>)) {
        checkManifestFileRef(safeFiles, iconPath, issues, 'Toolbar icon');
      }
    }
  }

  const optionsUi = manifest.options_ui as Record<string, unknown> | undefined;
  if (optionsUi && optionsUi.page !== undefined) {
    checkManifestFileRef(safeFiles, optionsUi.page, issues, 'Options page');
    if (typeof optionsUi.page === 'string') {
      const key = optionsUi.page.replace(/\\/g, '/').replace(/^\/+/, '');
      if (safeFiles[key]) checkHtmlFiles(key, safeFiles, issues, 'the options page');
    }
  }
  if (manifest.options_page !== undefined) {
    checkManifestFileRef(safeFiles, manifest.options_page, issues, 'Options page');
  }

  const background = manifest.background as Record<string, unknown> | undefined;
  if (background) {
    if (background.service_worker !== undefined) {
      checkManifestFileRef(safeFiles, background.service_worker, issues, 'Service worker');
    } else if (Array.isArray(background.scripts)) {
      issues.push({ severity: 'warning', code: 'background-scripts', message: 'Manifest V3 uses background.service_worker. background.scripts is an older style.', path: 'manifest.json' });
      for (const script of background.scripts) checkManifestFileRef(safeFiles, script, issues, 'Background script');
    } else {
      issues.push({ severity: 'warning', code: 'background-empty', message: 'background is declared but has no service_worker file.', path: 'manifest.json' });
    }
  }

  if (Array.isArray(manifest.content_scripts)) {
    for (const entry of manifest.content_scripts) {
      if (typeof entry !== 'object' || entry === null) continue;
      const cs = entry as Record<string, unknown>;
      const js = Array.isArray(cs.js) ? cs.js : [];
      const css = Array.isArray(cs.css) ? cs.css : [];
      const matches = Array.isArray(cs.matches) ? cs.matches : [];
      if (js.length === 0 && css.length === 0) {
        issues.push({ severity: 'warning', code: 'content-empty', message: 'A content_scripts entry has no js or css files.', path: 'manifest.json' });
      }
      if (matches.length === 0) {
        issues.push({ severity: 'warning', code: 'content-matches', message: 'A content_scripts entry has no matches patterns, so it will never run.', path: 'manifest.json' });
      }
      for (const file of [...js, ...css]) checkManifestFileRef(safeFiles, file, issues, 'Content script');
      for (const pattern of matches) {
        if (typeof pattern === 'string' && HOST_HIGH.has(pattern)) {
          issues.push({ severity: 'warning', code: 'content-all-sites', message: 'This content script runs on every website. Ask for fewer sites if you can.', path: 'manifest.json' });
        }
      }
    }
  }

  const declaredPerms: string[] = [];
  if (Array.isArray(manifest.permissions)) {
    for (const perm of manifest.permissions) {
      if (typeof perm === 'string') declaredPerms.push(perm);
    }
  } else if (manifest.permissions !== undefined) {
    issues.push({ severity: 'error', code: 'permissions-type', message: 'permissions must be a list of permission names.', path: 'manifest.json' });
  }
  for (const perm of declaredPerms) {
    if (perm === '<all_urls>' || HOST_HIGH.has(perm)) {
      issues.push({ severity: 'warning', code: 'broad-permission', message: `"${perm}" gives access to every website. Prefer host_permissions with specific sites.`, path: 'manifest.json' });
    }
    if (perm === 'debugger' || perm === 'nativeMessaging' || perm === 'proxy') {
      issues.push({ severity: 'warning', code: 'sensitive-permission', message: `"${perm}" is a powerful permission. Keep it only if the extension truly needs it.`, path: 'manifest.json' });
    }
    if (perm.startsWith('http://') || perm.startsWith('https://')) {
      issues.push({ severity: 'warning', code: 'host-in-permissions', message: 'Move website patterns from "permissions" to "host_permissions".', path: 'manifest.json' });
    }
    if (!permissions.some((item) => item.permission === perm)) permissions.push(auditPermission(perm));
  }
  if (Array.isArray(manifest.host_permissions)) {
    for (const perm of manifest.host_permissions) {
      if (typeof perm === 'string' && !permissions.some((item) => item.permission === perm)) {
        permissions.push(auditPermission(perm));
      }
    }
  }
  if (Array.isArray(manifest.optional_permissions)) {
    for (const perm of manifest.optional_permissions) {
      if (typeof perm === 'string' && !permissions.some((item) => item.permission === perm)) {
        permissions.push({ ...auditPermission(perm), explanation: `${auditPermission(perm).explanation} (Optional: asked for only when needed.)` });
      }
    }
  }

  if (Object.keys(safeFiles).length <= 1) {
    issues.push({ severity: 'info', code: 'single-file', message: 'This project only has manifest.json. Add popup, content, or background files to make it do something.', path: 'manifest.json' });
  }

  const ok = !issues.some((issue) => issue.severity === 'error');
  return { ok, issues, permissions, manifest };
}

// ---------------------------------------------------------------------------
// Project creation and saving
// ---------------------------------------------------------------------------

export function createPublisherProject(baseDir: string, templateId: string, name: string): PublisherCreateResult {
  const builder = TEMPLATE_BUILDERS[templateId];
  if (!builder) return { ok: false, error: 'That starter template does not exist.' };
  try {
    const files = builder();
    const manifest = JSON.parse(files['manifest.json']) as { name?: string };
    const projectName = (name || manifest.name || 'Rift Extension').trim().slice(0, 60);
    fs.mkdirSync(baseDir, { recursive: true });
    const dir = uniqueDir(baseDir, slugify(projectName));
    fs.mkdirSync(dir, { recursive: true });
    writeFilesToDir(dir, files);
    return { ok: true, path: dir, files };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : 'Could not create the project folder.' };
  }
}

export function savePublisherProject(
  baseDir: string,
  targetPath: string,
  files: Record<string, string>
): { ok: boolean; error?: string } {
  const dir = isInsidePublisherFolder(baseDir, targetPath);
  if (!dir) return { ok: false, error: 'Projects can only be saved inside the Rift Publisher folder.' };
  if (!files || typeof files !== 'object') return { ok: false, error: 'No project files were provided.' };
  try {
    fs.mkdirSync(dir, { recursive: true });
    writeFilesToDir(dir, files);
    return { ok: true };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : 'Could not save the project files.' };
  }
}

// ---------------------------------------------------------------------------
// ZIP writer (pure Node)
// ---------------------------------------------------------------------------

let CRC_TABLE: Uint32Array | null = null;
function crcTable(): Uint32Array {
  if (CRC_TABLE) return CRC_TABLE;
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  CRC_TABLE = table;
  return table;
}

function crc32(buffer: Buffer): number {
  const table = crcTable();
  let crc = 0xffffffff;
  for (let i = 0; i < buffer.length; i += 1) {
    crc = table[(crc ^ buffer[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function dosDateTime(date: Date): { time: number; date: number } {
  const year = Math.max(1980, date.getFullYear());
  const time = (date.getHours() << 11) | (date.getMinutes() << 5) | Math.floor(date.getSeconds() / 2);
  const day = ((year - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate();
  return { time: time & 0xffff, date: day & 0xffff };
}

function buildZip(files: Record<string, string>): Buffer {
  const { time, date } = dosDateTime(new Date());
  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  let offset = 0;

  for (const [rawName, content] of Object.entries(files)) {
    const rel = safeRelPath(rawName);
    if (!rel) continue;
    const name = rel.split(path.sep).join('/');
    const nameBuf = Buffer.from(name, 'utf8');
    const data = bytesFor(content);
    const crc = crc32(data);
    const deflated = zlib.deflateRawSync(data);
    const useDeflate = deflated.length < data.length;
    const payload = useDeflate ? deflated : data;
    const method = useDeflate ? 8 : 0;
    const flags = 0x0800;

    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(flags, 6);
    local.writeUInt16LE(method, 8);
    local.writeUInt16LE(time, 10);
    local.writeUInt16LE(date, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(payload.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    local.writeUInt16LE(0, 28);
    localParts.push(local, nameBuf, payload);

    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(flags, 8);
    central.writeUInt16LE(method, 10);
    central.writeUInt16LE(time, 12);
    central.writeUInt16LE(date, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(payload.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(nameBuf.length, 28);
    central.writeUInt16LE(0, 30);
    central.writeUInt16LE(0, 32);
    central.writeUInt16LE(0, 34);
    central.writeUInt16LE(0, 36);
    central.writeUInt32LE(0, 38);
    central.writeUInt32LE(offset, 42);
    centralParts.push(central, nameBuf);

    offset += local.length + nameBuf.length + payload.length;
  }

  const centralSize = centralParts.reduce((total, part) => total + part.length, 0);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(Object.keys(files).length, 8);
  eocd.writeUInt16LE(Object.keys(files).length, 10);
  eocd.writeUInt32LE(centralSize, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, ...centralParts, eocd]);
}

// ---------------------------------------------------------------------------
// CRX3 writer (pure Node)
// ---------------------------------------------------------------------------

function u32le(value: number): Buffer {
  const buf = Buffer.alloc(4);
  buf.writeUInt32LE(value >>> 0, 0);
  return buf;
}

function varint(value: number): Buffer {
  const bytes: number[] = [];
  let v = value >>> 0;
  while (v >= 0x80) {
    bytes.push((v & 0x7f) | 0x80);
    v >>>= 7;
  }
  bytes.push(v);
  return Buffer.from(bytes);
}

function pbBytes(fieldNumber: number, data: Buffer): Buffer {
  return Buffer.concat([varint((fieldNumber << 3) | 2), varint(data.length), data]);
}

function extensionIdFromBytes(bytes: Buffer): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 1) {
    const hex = bytes[i].toString(16).padStart(2, '0');
    for (const ch of hex) {
      const code = parseInt(ch, 16);
      out += String.fromCharCode(97 + code);
    }
  }
  return out;
}

function buildCrx3(zipBuffer: Buffer): { crx: Buffer; extensionId: string } {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
  const publicKeyDer = publicKey.export({ type: 'spki', format: 'der' }) as Buffer;
  const crxId = crypto.createHash('sha256').update(publicKeyDer).digest().subarray(0, 16);

  // SignedData { optional bytes crx_id = 1; }
  const signedHeaderData = pbBytes(1, crxId);

  // Signature covers: "CRX3 SignedData\0" + LE32(len(signed_header_data)) + signed_header_data + archive
  const signatureInput = Buffer.concat([
    Buffer.from('CRX3 SignedData\x00', 'binary'),
    u32le(signedHeaderData.length),
    signedHeaderData,
    zipBuffer
  ]);
  const signature = crypto.sign('sha256', signatureInput, privateKey);

  // AsymmetricKeyProof { public_key = 1; signature = 2; }
  const proof = Buffer.concat([pbBytes(1, publicKeyDer), pbBytes(2, signature)]);
  // CrxFileHeader { sha256_with_rsa = 2; signed_header_data = 10000; }
  const header = Buffer.concat([pbBytes(2, proof), pbBytes(10000, signedHeaderData)]);
  const crx = Buffer.concat([Buffer.from('Crx3', 'binary'), u32le(3), u32le(header.length), header, zipBuffer]);
  return { crx, extensionId: extensionIdFromBytes(crxId) };
}

export function packagePublisherExtension(
  baseDir: string,
  input: {
    name: string;
    version: string;
    description: string;
    files: Record<string, string>;
    makeCrx: boolean;
  }
): PublisherPackageResult {
  try {
    if (!input || typeof input !== 'object' || !input.files || typeof input.files !== 'object') {
      return { ok: false, error: 'No project files were provided.' };
    }
    const validation = validateFiles(input.files);
    if (!validation.ok) {
      const firstError = validation.issues.find((issue) => issue.severity === 'error');
      return { ok: false, error: firstError ? firstError.message : 'Fix the validation errors before packaging.' };
    }
    const slug = slugify(input.name || 'rift-extension');
    const version = safeVersion(input.version || '1.0.0');
    const folderName = `${slug}-${version}`;
    fs.mkdirSync(baseDir, { recursive: true });
    const dir = uniqueDir(baseDir, folderName);
    fs.mkdirSync(dir, { recursive: true });
    writeFilesToDir(dir, input.files);

    const zipBuffer = buildZip(input.files);
    const zipPath = path.join(dir, `${folderName}.zip`);
    fs.writeFileSync(zipPath, zipBuffer);

    let crxPath: string | undefined;
    let extensionId: string | undefined;
    let warning: string | undefined;
    if (input.makeCrx) {
      try {
        const { crx, extensionId: id } = buildCrx3(zipBuffer);
        crxPath = path.join(dir, `${folderName}.crx`);
        fs.writeFileSync(crxPath, crx);
        extensionId = id;
      } catch (error) {
        warning = `ZIP created, but CRX could not be created: ${error instanceof Error ? error.message : 'unknown error'}`;
      }
    }
    return { ok: true, directory: dir, zipPath, crxPath, extensionId, error: warning };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : 'Packaging failed.' };
  }
}
