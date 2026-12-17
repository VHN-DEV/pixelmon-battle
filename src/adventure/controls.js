// Key bindings and the run mode for the overworld, its menus and the town map (Options → Controls / Running).
// Discord 2026-12-06 EvanC138: "remap key bindings to customize controls" and "toggle on/off running instead of hold to run".
// Each action has up to two keys (localStorage pbr.advKeys); Enter always chooses and Escape always goes back, whatever the
// bindings, so nobody can lock themselves out. The battle screen keeps its own keys (web/app.js).
const KEY = 'pbr.advKeys',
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

let cache = null;
export function bindings() {
  if (cache) return cache;
  let saved = null;
  try {
    saved = JSON.parse(localStorage.getItem(KEY) || 'null');
  } catch {}
  cache = {};
  for (const [a] of ACTIONS) {
    const v = saved?.[a];
    cache[a] = Array.isArray(v) ? [v[0] || null, v[1] || null] : [...DEFAULTS[a]];
  }
  return cache;
}
const save = (b) => {
  cache = b;
  try {
    localStorage.setItem(KEY, JSON.stringify(b));
  } catch {}
};
/** Bind `code` to `action`: it becomes the first key, the old first key the second; the code leaves any other action. */
export function bind(action, code) {
  const b = bindings(),
    out = {};
  for (const [a] of ACTIONS) out[a] = b[a].map((c) => (c === code && a !== action ? null : c));
  const cur = out[action].filter((c) => c && c !== code);
  out[action] = [code, cur[0] || null];
  for (const [a] of ACTIONS) if (!out[a][0] && out[a][1]) out[a] = [out[a][1], null];
  save(out);
}
export function resetBindings() {
  cache = null;
  try {
    localStorage.removeItem(KEY);
  } catch {}
}
/** The actions a key code does (a code can be bound to one action, plus the fixed Enter / Escape). */
export function actionsOf(code) {
  const b = bindings(),
    out = [];
  for (const [a] of ACTIONS) if (b[a].includes(code)) out.push(a);
  if (!out.length && FIXED[code]) out.push(FIXED[code], ...(code === 'Escape' ? ['menu'] : []));
  return out;
}
export const is = (code, action) => actionsOf(code).includes(action);
export function keyName(code) {
  if (!code) return '—';
  const N = {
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
    N[code] ||
    code
      .replace(/^Key/, '')
      .replace(/^Digit/, '')
      .replace(/^Numpad/, 'Num ')
  );
}
export function runMode() {
  try {
    const v = localStorage.getItem(RUN_KEY);
    return RUN_MODES.includes(v) ? v : 'hold';
  } catch {
    return 'hold';
  }
}
export function setRunMode(v) {
  try {
    localStorage.setItem(RUN_KEY, v);
  } catch {}
}
