// Key bindings and the run mode for the overworld, its menus and the town map (Options → Controls / Running).
// Discord 2026-12-06 EvanC138: "remap key bindings to customize controls" and "toggle on/off running instead of hold to run".
// Each action has up to two keys (localStorage pbr.advKeys); Enter always chooses and Escape always goes back, whatever the
// bindings, so nobody can lock themselves out. The battle screen keeps its own keys (web/app.js).
// localStorage keys: the key bindings ({ action: [code, code] }) and the run mode (one of RUN_MODES)
const BINDINGS_KEY = 'pbr.advKeys',
  RUN_KEY = 'pbr.advRun';
export const ACTIONS = [
  ['up', 'Up'],
  ['down', 'Down'],
  ['left', 'Left'],
  ['right', 'Right'],
  ['a', 'Choose / talk (A)'],
  ['b', 'Back (B, hold to run)'],
  ['run', 'Run'],
  ['menu', 'Menu'],
  ['fly', 'Fly'],
];
export const DEFAULTS = {
  up: ['ArrowUp', 'KeyW'],
  down: ['ArrowDown', 'KeyS'],
  left: ['ArrowLeft', 'KeyA'],
  right: ['ArrowRight', 'KeyD'],
  a: ['KeyZ', 'Space'],
  b: ['KeyX', 'Backspace'],
  run: ['ShiftLeft', 'ShiftRight'],
  menu: ['KeyM', null],
  fly: ['KeyF', null],
};
const FIXED = { Enter: 'a', NumpadEnter: 'a', Escape: 'b' }; // (always, and Escape opens the menu in the overworld as before)
export const RUN_MODES = ['hold', 'toggle', 'always'];

// the bindings in use: read from localStorage once, replaced by bind(), dropped by resetBindings()
let cache = null;
/** The keys of every action, { action: [code or null, code or null] }: the saved ones, else DEFAULTS. */
export function bindings() {
  if (cache) return cache;
  let saved = null;
  try {
    saved = JSON.parse(localStorage.getItem(BINDINGS_KEY) || 'null');
  } catch {}
  cache = {};
  for (const [action] of ACTIONS) {
    const savedKeys = saved?.[action];
    cache[action] = Array.isArray(savedKeys) ? [savedKeys[0] || null, savedKeys[1] || null] : [...DEFAULTS[action]];
  }
  return cache;
}
const saveBindings = (keyMap) => {
  cache = keyMap;
  try {
    localStorage.setItem(BINDINGS_KEY, JSON.stringify(keyMap));
  } catch {}
};
/** Bind `code` to `action`: it becomes the first key, the old first key the second; the code leaves any other action. */
export function bind(action, code) {
  const keyMap = bindings(),
    out = {};
  for (const [name] of ACTIONS) out[name] = keyMap[name].map((bound) => (bound === code && name !== action ? null : bound));
  const kept = out[action].filter((bound) => bound && bound !== code);
  out[action] = [code, kept[0] || null];
  for (const [name] of ACTIONS) if (!out[name][0] && out[name][1]) out[name] = [out[name][1], null];
  saveBindings(out);
}
/** Forgets the saved bindings: DEFAULTS again. */
export function resetBindings() {
  cache = null;
  try {
    localStorage.removeItem(BINDINGS_KEY);
  } catch {}
}
/** The actions a key code does (a code can be bound to one action, plus the fixed Enter / Escape). */
export function actionsOf(code) {
  const keyMap = bindings(),
    out = [];
  for (const [action] of ACTIONS) if (keyMap[action].includes(code)) out.push(action);
  if (!out.length && FIXED[code]) out.push(FIXED[code], ...(code === 'Escape' ? ['menu'] : []));
  return out;
}
/** Does this key code do this action? */
export const is = (code, action) => actionsOf(code).includes(action);
/** A short label for a key code ('↑', 'L-Shift', 'W', 'Num 5'), or '—' for no key. */
export function keyName(code) {
  if (!code) return '—';
  const KEY_NAMES = {
    ArrowUp: '↑',
    ArrowDown: '↓',
    ArrowLeft: '←',
    ArrowRight: '→',
    ShiftLeft: 'L-Shift',
    ShiftRight: 'R-Shift',
    ControlLeft: 'L-Ctrl',
    ControlRight: 'R-Ctrl',
    AltLeft: 'L-Alt',
    AltRight: 'R-Alt',
    Space: 'Space',
    Enter: 'Enter',
    Backspace: 'Backspace',
    Escape: 'Esc',
    Tab: 'Tab',
    CapsLock: 'Caps',
  };
  return (
    KEY_NAMES[code] ||
    code
      .replace(/^Key/, '')
      .replace(/^Digit/, '')
      .replace(/^Numpad/, 'Num ')
  );
}
/** The saved run mode, one of RUN_MODES ('hold' when none is saved or storage fails). */
export function runMode() {
  try {
    const mode = localStorage.getItem(RUN_KEY);
    return RUN_MODES.includes(mode) ? mode : 'hold';
  } catch {
    return 'hold';
  }
}
/** Saves the run mode (one of RUN_MODES). */
export function setRunMode(mode) {
  try {
    localStorage.setItem(RUN_KEY, mode);
  } catch {}
}
