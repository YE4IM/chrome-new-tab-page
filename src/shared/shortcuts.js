/* 把键盘事件转成 Chrome commands 接受的快捷键字符串。 */
(function (root) {
  'use strict';

  const DEFAULTS = {
    'open-options': 'Alt+Shift+O',
    'clear-temporary': 'Alt+Shift+Y',
    'pause-hour': 'Alt+Shift+H',
  };

  const TOKEN_LABELS = {
    Command: '⌘',
    MacCtrl: '⌃',
    Ctrl: 'Ctrl',
    Alt: '⌥',
    Shift: '⇧',
    Space: 'Space',
    Comma: ',',
    Period: '.',
    Up: '↑',
    Down: '↓',
    Left: '←',
    Right: '→',
  };

  const NAMED_KEYS = {
    ' ': 'Space',
    ',': 'Comma',
    '.': 'Period',
    ArrowUp: 'Up',
    ArrowDown: 'Down',
    ArrowLeft: 'Left',
    ArrowRight: 'Right',
    PageUp: 'PageUp',
    PageDown: 'PageDown',
    Home: 'Home',
    End: 'End',
    Insert: 'Insert',
    Delete: 'Delete',
  };

  function isMacPlatform(platform = '') {
    return /Mac|iPhone|iPad/i.test(platform);
  }

  function mainKey(event) {
    const raw = event.key;
    if (!raw || raw === 'Escape' || raw === 'Backspace' || raw === 'Unidentified') return '';
    if (/^(Control|Shift|Alt|Meta|OS|Hyper|Super)$/i.test(raw)) return '';
    if (NAMED_KEYS[raw]) return NAMED_KEYS[raw];
    if (/^F([1-9]|1[0-2])$/.test(raw)) return raw;
    if (/^[a-z]$/i.test(raw)) return raw.toUpperCase();
    if (/^[0-9]$/.test(raw)) return raw;
    return '';
  }

  function eventToShortcut(event, platform = '') {
    if (event.key === 'Escape') return { action: 'cancel' };
    if (!event.ctrlKey && !event.altKey && !event.metaKey && !event.shiftKey
      && (event.key === 'Backspace' || event.key === 'Delete')) {
      return { action: 'clear' };
    }
    const mac = isMacPlatform(platform);
    const mods = [];
    if (mac) {
      if (event.metaKey) mods.push('Command');
      if (event.ctrlKey) mods.push('MacCtrl');
      if (event.altKey) mods.push('Alt');
    } else if (event.ctrlKey) {
      mods.push('Ctrl');
    }
    if (!mac && event.altKey) mods.push('Alt');
    if (event.shiftKey) mods.push('Shift');
    const key = mainKey(event);
    const shortcut = key ? [...mods, key].join('+') : mods.join('+');
    if (!key) return { action: 'partial', shortcut };
    const hasPrimary = mods.some((item) => item === 'Ctrl' || item === 'Alt' || item === 'Command' || item === 'MacCtrl');
    if (!hasPrimary) return { action: 'invalid', shortcut, reason: 'modifier' };
    return { action: 'commit', shortcut };
  }

  function shortcutTokens(shortcut) {
    return String(shortcut || '').split('+').map((part) => part.trim()).filter(Boolean);
  }

  const api = { DEFAULTS, TOKEN_LABELS, eventToShortcut, shortcutTokens, isMacPlatform };
  root.Shortcuts = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(globalThis);
