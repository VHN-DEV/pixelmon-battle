// Keyboard and controller controls. Each action has up to two keys and one controller button; the player's changes are kept in
// localStorage (pbr.binds) over the defaults. The Controls window rebinds them, and the hints show the key or the button of
// the device in use (keyboard, or a controller of the Xbox, PlayStation or Nintendo kind).

const ACTIONS = [
    ['Moves'],
    ['move1', 'Move 1'],
    ['move2', 'Move 2'],
    ['move3', 'Move 3'],
    ['move4', 'Move 4'],
    ['guard', 'Guard (Auto and Manual)'],
    ['move5', 'Doubles: 2nd fighter, move 1'],
    ['move6', 'Doubles: 2nd fighter, move 2'],
    ['move7', 'Doubles: 2nd fighter, move 3'],
    ['move8', 'Doubles: 2nd fighter, move 4'],
    ['Switching'],
    ['switch1', 'Switch to fighter 1'],
    ['switch2', 'Switch to fighter 2'],
    ['switch3', 'Switch to fighter 3'],
    ['switch4', 'Switch to fighter 4'],
    ['switch5', 'Switch to fighter 5'],
    ['switch6', 'Switch to fighter 6'],
    ['benchPrev', 'Pick the previous fighter on the bench'],
    ['benchNext', 'Pick the next fighter on the bench'],
    ['benchGo', 'Switch to the picked fighter'],
    ['Manual control'],
    ['manual', 'Auto / Manual'],
    ['up', 'Steer up'],
    ['down', 'Steer down'],
    ['left', 'Steer left'],
    ['right', 'Steer right'],
    ['dodge', 'Dodge'],
    ['Other'],
    ['mega', 'Mega Evolve / Battle Bond'],
    ['spot', 'Doubles: change which fighter you control'],
    ['aim', 'Doubles / Tag Team: change your target (auto, left foe, right foe)'],
    ['ball', 'Asterra: throw a Poké Ball (wild battles; the last kind you threw)'],
  ],
  // the steering actions, which the controller does with the stick or the D-pad
  STEER = ['up', 'down', 'left', 'right'],
  DEFAULT_KEYS = {
    move1: ['1'],
    move2: ['2'],
    move3: ['3'],
    move4: ['4'],
    move5: ['5'],
    move6: ['6'],
    move7: ['7'],
    move8: ['8'],
    switch1: ['z'],
    switch2: ['x'],
    switch3: ['c'],
    switch4: ['v'],
    switch5: ['b'],
    switch6: ['n'],
    manual: ['t'],
    up: ['w', 'arrowup'],
    down: ['s', 'arrowdown'],
    left: ['a', 'arrowleft'],
    right: ['d', 'arrowright'],
    dodge: [' '],
    guard: ['shift', 'g'],
    mega: ['m'],
    spot: ['q'],
    aim: ['e'],
    ball: ['f'],
  },
  // standard gamepad button numbers (12–15: the D-pad)
  DEFAULT_PAD = {
    move1: 0,
    move2: 1,
    move3: 2,
    move4: 3,
    benchPrev: 4,
    benchNext: 5,
    benchGo: 6,
    dodge: 7,
    guard: 10,
    manual: 8,
    mega: 9,
    spot: 11,
    up: 12,
    down: 13,
    left: 14,
    right: 15,
  },
  PAD_LABELS = {
    xbox: ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu', 'L3', 'R3'],
    ps: ['✕', '○', '□', '△', 'L1', 'R1', 'L2', 'R2', 'Share', 'Options', 'L3', 'R3'],
    nin: ['B', 'A', 'Y', 'X', 'L', 'R', 'ZL', 'ZR', '−', '+', 'L3', 'R3'],
  },
  DPAD_LABELS = ['D-pad ↑', 'D-pad ↓', 'D-pad ←', 'D-pad →'],
  PS_GLYPHS = {
    0: '<path d="M4.5 4.5l7 7m0-7l-7 7" stroke="#7cb2e8" stroke-width="2" stroke-linecap="round"/>',
    1: '<circle cx="8" cy="8" r="4" stroke="#ff6b6b" stroke-width="1.8" fill="none"/>',
    2: '<rect x="4.2" y="4.2" width="7.6" height="7.6" stroke="#e89ad8" stroke-width="1.8" fill="none"/>',
    3: '<path d="M8 3.6l4.6 8H3.4z" stroke="#4fd8b0" stroke-width="1.7" fill="none" stroke-linejoin="round"/>',
  },
  // the PlayStation face buttons are drawn as SVG
  padGlyph = (button) =>
    padStyle === 'ps' && PS_GLYPHS[button]
      ? `<svg class="psglyph" viewBox="0 0 16 16" width="1.25em" height="1.25em" role="img" aria-label="${PAD_LABELS.ps[button]}">${PS_GLYPHS[button]}</svg>`
      : null,
  loadBinds = () => {
    try {
      return JSON.parse(localStorage.getItem('pbr.binds')) || {};
    } catch {
      return {};
    }
  };
let binds = loadBinds();
const saveBinds = () => {
    try {
      localStorage.setItem('pbr.binds', JSON.stringify(binds));
    } catch {}
    notify();
  },
  keysFor = (action) => binds.keys?.[action] ?? DEFAULT_KEYS[action] ?? [],
  // the action's controller button, or null when unbound
  padFor = (action) => {
    const button = binds.pad?.[action];
    return button === void 0 ? (DEFAULT_PAD[action] ?? null) : button;
  };
function actionOfKey(key) {
  for (const [action] of ACTIONS) if (keysFor(action).includes(key)) return action;
  return null;
}
const actionOfButton = (button) => {
    for (const [action, label] of ACTIONS) if (label && padFor(action) === button) return action;
    return null;
  },
  keyLabel = (key) =>
    key
      ? key === ' '
        ? 'Space'
        : {
            arrowup: '↑',
            arrowdown: '↓',
            arrowleft: '←',
            arrowright: '→',
            escape: 'Esc',
          }[key] || (key.length === 1 ? key.toUpperCase() : key[0].toUpperCase() + key.slice(1))
      : '';
let padStyle = 'xbox';
const padLabel = (button) =>
    button == null
      ? ''
      : button >= 12 && button <= 15
        ? DPAD_LABELS[button - 12]
        : button === 16
          ? padStyle === 'ps'
            ? 'PS'
            : 'Home'
          : button === 17 && padStyle === 'ps'
            ? 'Touchpad'
            : ((isDualSense && padStyle === 'ps' && button === 8 ? 'Create' : PAD_LABELS[padStyle][button]) ?? `Button ${button + 1}`),
  // the controller kind from the gamepad's id
  padStyleOf = (id) =>
    /054c|playstation|dualshock|dualsense|^wireless controller/i.test(id)
      ? 'ps'
      : /057e|nintendo|pro controller|joy-con/i.test(id)
        ? 'nin'
        : 'xbox';
let isDualSense = false,
  inputMode = 'key';
const listeners = new Set(),
  // called when the bindings or the device in use change
  onChange = (listener) => listeners.add(listener),
  notify = () => {
    for (const listener of listeners) listener();
  },
  usingPad = () => inputMode === 'pad';
function usedKeyboard() {
  inputMode !== 'key' && ((inputMode = 'key'), document.body.classList.remove('usepad'), notify());
}
function usedPad(id) {
  const style = padStyleOf(id),
    dualSense = /dualsense|0ce6|0df2/i.test(id);
  (inputMode !== 'pad' || style !== padStyle || dualSense !== isDualSense) &&
    ((inputMode = 'pad'), (padStyle = style), (isDualSense = dualSense), document.body.classList.add('usepad'), notify());
}
const hintHtml = (action) => (usingPad() ? padGlyph(padFor(action)) : null),
  hintFor = (action) => (usingPad() ? padLabel(padFor(action)) : keyLabel(keysFor(action)[0])),
  keysText = (actions) =>
    actions
      .map((action) => keysFor(action)[0])
      .filter((key) => key != null)
      .map(keyLabel);
// padLoop: the polling state; waiting: the box waiting for a key or a button in the Controls window
let padLoop = null,
  waiting = null;
const hatAxis = {};
/**
 * Which buttons of a gamepad are down. A gamepad without the standard mapping reports its D-pad as a hat axis (or axes 6 and
 * 7); it is turned into buttons 12–15 here.
 */
function buttonsOf(pad) {
  const pressed = pad.buttons.map((button) => button.pressed || button.value > 0.5);
  if (pad.mapping === 'standard') return pressed;
  const dpad = [false, false, false, false],
    hatIndex = pad.axes.findIndex((value, index) => index >= 4 && Math.abs(value) > 1.05);
  hatIndex >= 0 && (hatAxis[pad.index] = hatIndex);
  const hat = hatAxis[pad.index] ?? (pad.axes.length > 9 ? 9 : -1);
  if (hat >= 0) {
    const value = pad.axes[hat];
    if (value >= -1.05 && value <= 1.05) {
      const direction = Math.round((value + 1) / 0.2857142857142857) % 8;
      ((dpad[0] = direction === 7 || direction <= 1),
        (dpad[3] = direction >= 1 && direction <= 3),
        (dpad[1] = direction >= 3 && direction <= 5),
        (dpad[2] = direction >= 5 && direction <= 7));
    }
  }
  if (hat < 0 && pad.axes.length >= 8) {
    const x = pad.axes[6],
      y = pad.axes[7];
    (Math.abs(x) > 0.5 || Math.abs(y) > 0.5) && ((dpad[2] = x < -0.5), (dpad[3] = x > 0.5), (dpad[0] = y < -0.5), (dpad[1] = y > 0.5));
  }
  for (let index = 0; index < 4; index++) dpad[index] && (pressed[12 + index] = true);
  return pressed;
}
/**
 * Polls the controllers every frame while one is connected: a new press calls handlers.press(action) (or binds the button in
 * the Controls window), and the stick or the D-pad calls handlers.steer(x, y) when the direction changes.
 */
function startPad(handlers) {
  padLoop = {
    h: handlers,
    down: [],
    dir: '0,0',
    raf: 0,
  };
  const poll = () => {
      const pads = [...(navigator.getGamepads?.() || [])].filter(Boolean);
      if (!pads.length) {
        padLoop.raf = 0;
        return;
      }
      for (const pad of pads) {
        const wasDown = (padLoop.down[pad.index] ||= []);
        buttonsOf(pad).forEach((isDown, button) => {
          if (isDown && !wasDown[button])
            if ((usedPad(pad.id), waiting)) bindPressed(button);
            else {
              const action = actionOfButton(button);
              action && !STEER.includes(action) && handlers.press(action);
            }
          wasDown[button] = isDown;
        });
      }
      let steerX = 0,
        steerY = 0;
      for (const pad of pads) {
        const x = pad.axes[0] || 0,
          y = pad.axes[1] || 0;
        if (Math.hypot(x, y) > 0.4) {
          ((steerX = x), (steerY = y), usedPad(pad.id));
          break;
        }
        const pressed = buttonsOf(pad),
          isHeld = (action) => {
            const button = padFor(action);
            return button != null && !!pressed[button];
          };
        if (
          ((steerX = (isHeld('right') ? 1 : 0) - (isHeld('left') ? 1 : 0)),
          (steerY = (isHeld('down') ? 1 : 0) - (isHeld('up') ? 1 : 0)),
          steerX || steerY)
        )
          break;
      }
      const dir = `${Math.round(steerX * 4)},${Math.round(steerY * 4)}`;
      (dir !== padLoop.dir && !waiting && ((padLoop.dir = dir), handlers.steer(steerX, steerY)),
        (padLoop.raf = requestAnimationFrame(poll)));
    },
    startPolling = () => {
      padLoop.raf || (padLoop.raf = requestAnimationFrame(poll));
    };
  (addEventListener('gamepadconnected', startPolling), [...(navigator.getGamepads?.() || [])].some(Boolean) && startPolling());
}
let modal = null,
  note = null;
function bindLabel(action, kind, slot) {
  return kind === 'pad' ? padLabel(padFor(action)) || '—' : keyLabel(keysFor(action)[slot]) || '—';
}
/** Updates the boxes of the Controls window. */
function render() {
  if (modal)
    for (const box of modal.querySelectorAll('.bind')) {
      const { act: act, kind: kind, slot: slot } = box.dataset,
        isWaiting = waiting && waiting.act === act && waiting.kind === kind && waiting.slot === +slot,
        glyph = !isWaiting && kind === 'pad' && inputMode === 'pad' ? padGlyph(padFor(act)) : null;
      (glyph
        ? (box.innerHTML = glyph)
        : (box.textContent = isWaiting ? (kind === 'pad' ? 'Press a button…' : 'Press a key…') : bindLabel(act, kind, +slot)),
        box.classList.toggle('waiting', !!isWaiting),
        box.classList.toggle('none', !isWaiting && box.textContent === '—'));
    }
}
/** Binds a key to slot 0 or 1 of an action (null clears it), taking it off any other action. */
function bindKey(action, slot, key) {
  binds.keys ||= {};
  let movedFrom = null;
  for (const [other, label] of ACTIONS)
    label &&
      other !== action &&
      keysFor(other).includes(key) &&
      ((binds.keys[other] = keysFor(other).filter((otherKey) => otherKey !== key)), (movedFrom = label));
  const keys = [0, 1].map((index) => keysFor(action)[index]).map((current) => (current === key ? void 0 : current));
  ((keys[slot] = key ?? void 0),
    (binds.keys[action] = keys.filter((current) => current != null)),
    (note.textContent = movedFrom ? `${keyLabel(key)} was on \u201C${movedFrom}\u201D: it does this now instead.` : ''),
    saveBinds());
}
/** Binds a controller button to an action (null clears it), taking it off any other action. */
function bindButton(action, button) {
  binds.pad ||= {};
  let movedFrom = null;
  if (button != null)
    for (const [other, label] of ACTIONS)
      label && other !== action && padFor(other) === button && ((binds.pad[other] = null), (movedFrom = label));
  ((binds.pad[action] = button),
    (note.textContent = movedFrom ? `${padLabel(button)} was on \u201C${movedFrom}\u201D: it does this now instead.` : ''),
    saveBinds());
}
function bindPressed(button) {
  const target = waiting;
  ((waiting = null), target.kind === 'pad' && bindButton(target.act, button), render());
}
addEventListener(
  'keydown',
  (event) => {
    if (!waiting) {
      event.key === 'Escape' && modal && !modal.hidden && (closeControls(), event.stopImmediatePropagation()); // (or a paused battle behind it goes on)
      return;
    }
    (event.preventDefault(), event.stopImmediatePropagation());
    const target = waiting,
      key = (event.key || '').toLowerCase();
    if (key === 'escape') return ((waiting = null), render());
    ((waiting = null),
      key === 'backspace' || key === 'delete'
        ? target.kind === 'pad'
          ? bindButton(target.act, null)
          : bindKey(target.act, target.slot, null)
        : target.kind === 'key' &&
          !['shift', 'control', 'alt', 'meta', 'tab', 'enter', '?'].includes(key) &&
          bindKey(target.act, target.slot, key),
      render());
  },
  {
    capture: true,
  },
);
function closeControls() {
  ((waiting = null), (modal.hidden = true));
}
/** Opens the Controls window, creating it the first time. */
function openControls() {
  if (!modal) {
    ((modal = Object.assign(document.createElement('div'), {
      id: 'keysModal',
      className: 'modal',
      hidden: true,
    })),
      modal.setAttribute('role', 'dialog'),
      modal.setAttribute('aria-labelledby', 'controlsTitle'));
    const rows = ACTIONS.map(([action, label]) =>
      label
        ? `<tr><td>${label}</td>${[0, 1].map((slot) => `<td><button type="button" class="bind" data-act="${action}" data-kind="key" data-slot="${slot}"></button></td>`).join('')}<td><button type="button" class="bind" data-act="${action}" data-kind="pad" data-slot="0"></button></td></tr>`
        : `<tr><th colspan="4" class="grp">${action}</th></tr>`,
    ).join('');
    ((modal.innerHTML = `<div class="sheet"><h1 id="controlsTitle">Controls</h1>
      <p class="muted">Press a box, then the key or controller button you want for it. <kbd>Backspace</kbd> clears it, <kbd>Esc</kbd> cancels. A controller works once you plug it in and press a button.</p>
      <table class="binds"><thead><tr><th></th><th colspan="2">Keyboard</th><th>Controller</th></tr></thead><tbody>${rows}</tbody></table>
      <p class="muted bindnote" aria-live="polite"></p>
      <div class="row center-row"><button type="button" class="ghost" id="bindsReset">Reset to default</button><button type="button" class="primary" id="bindsDone">Done</button></div></div>`),
      document.body.append(modal),
      (note = modal.querySelector('.bindnote')),
      (modal.querySelector('tbody').onclick = (event) => {
        const box = event.target.closest('.bind');
        box &&
          ((waiting = {
            act: box.dataset.act,
            kind: box.dataset.kind,
            slot: +box.dataset.slot,
          }),
          render());
      }),
      (modal.querySelector('#bindsReset').onclick = () => {
        ((binds = {}), (waiting = null), (note.textContent = 'Back to the default keys and buttons.'), saveBinds(), render());
      }),
      (modal.querySelector('#bindsDone').onclick = closeControls),
      (modal.onclick = (event) => {
        event.target === modal && closeControls();
      }));
  }
  ((waiting = null),
    (note.textContent = ''),
    render(),
    (modal.hidden = false),
    (modal.querySelector('.sheet').scrollTop = 0),
    modal.querySelector('#bindsDone').focus({
      preventScroll: true,
    }));
}
onChange(render);
export {
  ACTIONS,
  STEER,
  actionOfKey,
  hintFor,
  hintHtml,
  keyLabel,
  keysFor,
  keysText,
  onChange,
  openControls,
  padFor,
  padGlyph,
  padLabel,
  startPad,
  usedKeyboard,
  usingPad,
};
