import { ShortcutAction } from '../types/browser';

export interface ShortcutDefinition {
  action: ShortcutAction;
  label: string;
  group: 'Tabs' | 'Navigation' | 'View' | 'Tools';
  defaultCombo: string;
}

export const CUSTOMIZABLE_SHORTCUTS: ShortcutDefinition[] = [
  { action: 'new-tab', label: 'New tab', group: 'Tabs', defaultCombo: 'Ctrl+T' },
  { action: 'new-private-tab', label: 'New private tab', group: 'Tabs', defaultCombo: 'Ctrl+Shift+N' },
  { action: 'restore-tab', label: 'Reopen closed tab', group: 'Tabs', defaultCombo: 'Ctrl+Shift+T' },
  { action: 'close-tab', label: 'Close current tab', group: 'Tabs', defaultCombo: 'Ctrl+W' },
  { action: 'tab-search', label: 'Tab switcher & commands', group: 'Tabs', defaultCombo: 'Ctrl+K' },
  { action: 'next-tab', label: 'Next tab', group: 'Tabs', defaultCombo: 'Ctrl+Tab' },
  { action: 'prev-tab', label: 'Previous tab', group: 'Tabs', defaultCombo: 'Ctrl+Shift+Tab' },
  { action: 'focus-omnibox', label: 'Focus address bar', group: 'Navigation', defaultCombo: 'Ctrl+L' },
  { action: 'reload', label: 'Reload page', group: 'Navigation', defaultCombo: 'Ctrl+R' },
  { action: 'hard-reload', label: 'Hard reload page', group: 'Navigation', defaultCombo: 'Ctrl+Shift+R' },
  { action: 'go-back', label: 'Go back', group: 'Navigation', defaultCombo: 'Alt+ArrowLeft' },
  { action: 'go-forward', label: 'Go forward', group: 'Navigation', defaultCombo: 'Alt+ArrowRight' },
  { action: 'toggle-sidebar', label: 'Toggle vertical sidebar', group: 'View', defaultCombo: 'Ctrl+B' },
  { action: 'toggle-bookmarks-bar', label: 'Toggle bookmarks bar', group: 'View', defaultCombo: 'Ctrl+Shift+B' },
  { action: 'toggle-split', label: 'Toggle Split View', group: 'View', defaultCombo: 'Ctrl+\\' },
  { action: 'toggle-panel', label: 'Toggle Side Web Panel', group: 'View', defaultCombo: 'Ctrl+E' },
  { action: 'toggle-fullscreen', label: 'Toggle fullscreen', group: 'View', defaultCombo: 'F11' },
  { action: 'find-in-page', label: 'Find in page', group: 'Tools', defaultCombo: 'Ctrl+F' },
  { action: 'toggle-bookmark', label: 'Bookmark current page', group: 'Tools', defaultCombo: 'Ctrl+D' },
  { action: 'toggle-history', label: 'Open history', group: 'Tools', defaultCombo: 'Ctrl+H' },
  { action: 'toggle-downloads', label: 'Open downloads', group: 'Tools', defaultCombo: 'Ctrl+J' },
  { action: 'open-passwords', label: 'Open password vault', group: 'Tools', defaultCombo: 'Ctrl+Shift+P' },
  { action: 'copy-clean-url', label: 'Copy clean link', group: 'Tools', defaultCombo: 'Ctrl+Shift+C' },
  { action: 'open-settings', label: 'Open settings', group: 'Tools', defaultCombo: 'Ctrl+,' },
];

const SPECIAL_KEY_LABELS: Record<string, string> = {
  ' ': 'Space',
  arrowleft: 'ArrowLeft',
  arrowright: 'ArrowRight',
  arrowup: 'ArrowUp',
  arrowdown: 'ArrowDown',
  tab: 'Tab',
  escape: 'Escape',
  enter: 'Enter',
  backspace: 'Backspace',
  delete: 'Delete',
  home: 'Home',
  end: 'End',
  pageup: 'PageUp',
  pagedown: 'PageDown',
  '\\': '\\',
  ',': ',',
  '.': '.',
  '/': '/',
  ';': ';',
  "'": "'",
  '[': '[',
  ']': ']',
  '-': '-',
  '=': '=',
};

/**
 * Formats a KeyboardEvent into a canonical, cross-platform shortcut string
 * such as `Ctrl+Shift+K`, `Alt+ArrowLeft`, or `F11`. Returns `null` when
 * only modifier keys are pressed.
 */
export function keyboardEventToCombo(event: KeyboardEvent): string | null {
  const lower = event.key.toLowerCase();
  if (lower === 'control' || lower === 'shift' || lower === 'alt' || lower === 'meta') {
    return null;
  }

  const parts: string[] = [];
  if (event.ctrlKey || event.metaKey) parts.push('Ctrl');
  if (event.altKey) parts.push('Alt');
  if (event.shiftKey) parts.push('Shift');

  let keyPart: string;
  if (/^f([1-9]|1[0-2])$/i.test(event.key)) {
    keyPart = event.key.toUpperCase();
  } else if (SPECIAL_KEY_LABELS[lower]) {
    keyPart = SPECIAL_KEY_LABELS[lower];
  } else if (event.key.length === 1) {
    keyPart = event.key.toUpperCase();
  } else {
    keyPart = event.key;
  }

  parts.push(keyPart);
  return parts.join('+');
}

export function formatComboForDisplay(combo: string): string {
  return combo
    .replace(/ArrowLeft/g, 'Left')
    .replace(/ArrowRight/g, 'Right')
    .replace(/ArrowUp/g, 'Up')
    .replace(/ArrowDown/g, 'Down')
    .replace(/Delete/g, 'Del');
}

export function getEffectiveCombo(
  action: ShortcutAction,
  overrides?: Partial<Record<ShortcutAction, string>>
): string {
  const custom = overrides?.[action];
  if (custom && custom.trim()) return custom.trim();
  return CUSTOMIZABLE_SHORTCUTS.find((s) => s.action === action)?.defaultCombo ?? '';
}

export function findShortcutActionForEvent(
  event: KeyboardEvent,
  overrides?: Partial<Record<ShortcutAction, string>>
): ShortcutAction | null {
  const combo = keyboardEventToCombo(event);
  if (!combo) return null;

  const lower = combo.toLowerCase();
  if (overrides) {
    for (const def of CUSTOMIZABLE_SHORTCUTS) {
      const bound = overrides[def.action];
      if (bound && bound.toLowerCase() === lower) {
        return def.action;
      }
    }
  }
  return null;
}

export function findShortcutConflict(
  combo: string,
  targetAction: ShortcutAction,
  overrides?: Partial<Record<ShortcutAction, string>>
): ShortcutDefinition | null {
  const norm = combo.trim().toLowerCase();
  if (!norm) return null;
  for (const def of CUSTOMIZABLE_SHORTCUTS) {
    if (def.action === targetAction) continue;
    const effective = getEffectiveCombo(def.action, overrides).toLowerCase();
    if (effective === norm) return def;
  }
  return null;
}
