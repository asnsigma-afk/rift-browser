export type ShortcutAction =
  | 'newTab'
  | 'closeTab'
  | 'reopenTab'
  | 'focusOmnibox'
  | 'reload'
  | 'nextTab'
  | 'prevTab'
  | 'back'
  | 'forward'
  | 'toggleSidebar'
  | 'toggleAi'
  | 'summarizePage'
  | 'toggleTechy'
  | 'toggleTheme'
  | 'toggleSplit'
  | 'newIsland'
  | 'gameMode'
  | 'panic'
  | 'taskManager'
  | 'downloads'
  | 'history'
  | 'settings'
  | 'devtools';

export type ShortcutGroup = 'Tabs' | 'Interface' | 'Rift Tools' | 'Privacy';

export interface ShortcutDefinition {
  action: ShortcutAction;
  label: string;
  description: string;
  defaultBinding: string;
  group: ShortcutGroup;
}

export const SHORTCUT_DEFINITIONS: ShortcutDefinition[] = [
  { action: 'newTab', label: 'New tab', description: 'Open a fresh tab and jump to the address bar.', defaultBinding: 'Ctrl+T', group: 'Tabs' },
  { action: 'closeTab', label: 'Close tab', description: 'Close the tab you are viewing.', defaultBinding: 'Ctrl+W', group: 'Tabs' },
  { action: 'reopenTab', label: 'Reopen closed tab', description: 'Bring back the last tab you closed.', defaultBinding: 'Ctrl+Shift+T', group: 'Tabs' },
  { action: 'nextTab', label: 'Next tab', description: 'Move to the tab on the right.', defaultBinding: 'Ctrl+Tab', group: 'Tabs' },
  { action: 'prevTab', label: 'Previous tab', description: 'Move to the tab on the left.', defaultBinding: 'Ctrl+Shift+Tab', group: 'Tabs' },
  { action: 'focusOmnibox', label: 'Address bar', description: 'Focus the unified address and search bar.', defaultBinding: 'Ctrl+L', group: 'Tabs' },
  { action: 'reload', label: 'Reload page', description: 'Reload the active tab.', defaultBinding: 'Ctrl+R, F5', group: 'Tabs' },
  { action: 'back', label: 'Go back', description: 'Go back one page in the active tab.', defaultBinding: 'Alt+Left', group: 'Tabs' },
  { action: 'forward', label: 'Go forward', description: 'Go forward one page in the active tab.', defaultBinding: 'Alt+Right', group: 'Tabs' },
  { action: 'toggleSidebar', label: 'Toggle sidebar', description: 'Collapse or expand the left game bar.', defaultBinding: 'Ctrl+B', group: 'Interface' },
  { action: 'toggleTheme', label: 'Switch light / dark', description: 'Flip between light and dark looks.', defaultBinding: 'Ctrl+Shift+L', group: 'Interface' },
  { action: 'toggleTechy', label: 'Toggle Techy Mode', description: 'Reveal or hide advanced power-user controls.', defaultBinding: 'Ctrl+Shift+D', group: 'Interface' },
  { action: 'toggleSplit', label: 'Split screen', description: 'Show two tabs side by side, or close the split.', defaultBinding: 'Ctrl+Shift+\\', group: 'Rift Tools' },
  { action: 'newIsland', label: 'Tab island', description: 'Group the active tab into a colorful island, or take it out.', defaultBinding: 'Ctrl+Alt+G', group: 'Rift Tools' },
  { action: 'toggleAi', label: 'AI sidebar', description: 'Open or close the local AI assistant.', defaultBinding: 'Ctrl+Shift+A', group: 'Rift Tools' },
  { action: 'summarizePage', label: 'Summarize page', description: 'Open the AI sidebar and summarize the active page.', defaultBinding: 'Ctrl+Shift+S', group: 'Rift Tools' },
  { action: 'downloads', label: 'Downloads popup', description: 'Open the quick downloads list.', defaultBinding: 'Ctrl+J', group: 'Rift Tools' },
  { action: 'history', label: 'History', description: 'Open your local browsing history.', defaultBinding: 'Ctrl+H', group: 'Rift Tools' },
  { action: 'settings', label: 'Settings', description: 'Open Rift settings.', defaultBinding: 'Ctrl+,', group: 'Rift Tools' },
  { action: 'taskManager', label: 'Task manager', description: 'Open the live tab process and memory monitor.', defaultBinding: 'Shift+Esc', group: 'Rift Tools' },
  { action: 'devtools', label: 'Developer tools', description: 'Open Chromium DevTools for the active tab.', defaultBinding: 'F12, Ctrl+Shift+I', group: 'Rift Tools' },
  { action: 'gameMode', label: 'Game Mode', description: 'Freeze background tabs to free memory.', defaultBinding: 'Ctrl+Shift+G', group: 'Privacy' },
  { action: 'panic', label: 'Panic Cloak', description: 'Instantly cloak the screen and mute ambient audio.', defaultBinding: 'Alt+X, F9', group: 'Privacy' }
];

export type ShortcutMap = Record<ShortcutAction, string>;

function buildDefaultShortcuts(): ShortcutMap {
  const map = {} as ShortcutMap;
  for (const definition of SHORTCUT_DEFINITIONS) {
    map[definition.action] = definition.defaultBinding;
  }
  return map;
}

export const DEFAULT_SHORTCUTS: ShortcutMap = buildDefaultShortcuts();

export function normalizeKeyName(rawKey: string): string {
  const key = rawKey.trim();
  const lower = key.toLowerCase();
  if (lower === ' ' || lower === 'space' || lower === 'spacebar') return 'Space';
  if (lower === 'esc' || lower === 'escape') return 'Escape';
  if (lower === 'arrowleft' || lower === 'left') return 'Left';
  if (lower === 'arrowright' || lower === 'right') return 'Right';
  if (lower === 'arrowup' || lower === 'up') return 'Up';
  if (lower === 'arrowdown' || lower === 'down') return 'Down';
  if (lower === 'del' || lower === 'delete') return 'Delete';
  if (lower === 'return' || lower === 'enter') return 'Enter';
  if (lower === 'plus') return '+';
  if (key.length === 1) return key.toUpperCase();
  if (/^f\d{1,2}$/i.test(key)) return key.toUpperCase();
  return key.charAt(0).toUpperCase() + key.slice(1);
}

export interface ParsedAccelerator {
  ctrl: boolean;
  alt: boolean;
  shift: boolean;
  meta: boolean;
  key: string;
}

export function parseAccelerator(binding: string): ParsedAccelerator | null {
  const parts = binding
    .split('+')
    .map((part) => part.trim())
    .filter(Boolean);
  if (parts.length === 0) return null;

  let key = '';
  let ctrl = false;
  let alt = false;
  let shift = false;
  let meta = false;

  for (let index = 0; index < parts.length; index += 1) {
    const part = parts[index];
    const lower = part.toLowerCase();
    const isLast = index === parts.length - 1;
    if (!isLast && (lower === 'ctrl' || lower === 'control' || lower === 'cmdorctrl')) {
      ctrl = true;
    } else if (!isLast && (lower === 'alt' || lower === 'option')) {
      alt = true;
    } else if (!isLast && lower === 'shift') {
      shift = true;
    } else if (!isLast && (lower === 'meta' || lower === 'super' || lower === 'cmd' || lower === 'command')) {
      meta = true;
    } else if (isLast) {
      key = part;
    } else {
      return null;
    }
  }

  if (!key) return null;
  const normalized = normalizeKeyName(key);
  if (['Control', 'Shift', 'Alt', 'Meta'].includes(normalized)) return null;

  return { ctrl, alt, shift, meta, key: normalized };
}

export interface KeyInputLike {
  key: string;
  ctrl?: boolean;
  control?: boolean;
  meta?: boolean;
  shift?: boolean;
  alt?: boolean;
}

function inputHasCtrl(input: KeyInputLike): boolean {
  return Boolean(input.ctrl || input.control);
}

export function acceleratorMatches(input: KeyInputLike, binding: string): boolean {
  const candidates = binding.split(',');
  const inputKey = normalizeKeyName(input.key).toLowerCase();
  const ctrl = inputHasCtrl(input);
  const alt = Boolean(input.alt);
  const shift = Boolean(input.shift);
  const meta = Boolean(input.meta);

  return candidates.some((candidate) => {
    const parsed = parseAccelerator(candidate);
    if (!parsed) return false;
    return (
      parsed.ctrl === ctrl &&
      parsed.alt === alt &&
      parsed.shift === shift &&
      parsed.meta === meta &&
      parsed.key.toLowerCase() === inputKey
    );
  });
}

export interface KeyboardLike {
  key: string;
  ctrlKey: boolean;
  altKey: boolean;
  shiftKey: boolean;
  metaKey: boolean;
}

/** Formats a browser keyboard event for the shortcut editor. Returns null for modifier-only presses. */
export function keyboardEventToAccelerator(event: KeyboardLike): string | null {
  const lower = event.key.toLowerCase();
  if (['control', 'shift', 'alt', 'meta', 'os', 'dead', 'unidentified'].includes(lower)) return null;
  const parts: string[] = [];
  if (event.ctrlKey) parts.push('Ctrl');
  if (event.altKey) parts.push('Alt');
  if (event.shiftKey) parts.push('Shift');
  if (event.metaKey) parts.push('Meta');
  parts.push(normalizeKeyName(event.key));
  return parts.join('+');
}

export function isModifierOnlyKey(key: string): boolean {
  return ['control', 'shift', 'alt', 'meta', 'os', 'dead', 'unidentified'].includes(key.toLowerCase());
}
