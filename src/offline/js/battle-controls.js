// The controls that lie over the arena (src/offline/css/battle.css), for every page that has battles: how large they are on this screen and
// what of the arena they cover, what the player sets of them (kept in this browser), and a move held down for its details.
const el = (tag, cls = '', text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const TEXT = {
  vi: { full: '⛶ Toàn màn hình', small: '⛶ Thu nhỏ', iphone: 'iPhone: bấm Chia sẻ → Thêm vào MH chính, rồi mở từ đó để chơi toàn màn hình.',
    size: 'Cỡ nút', fade: 'Độ đậm', right: '⇄ Chiêu bên phải', left: '⇄ Chiêu bên trái' },
  en: { full: '⛶ Full screen', small: '⛶ Exit full screen', iphone: 'iPhone: tap Share → Add to Home Screen, then open it from there to play full screen.',
    size: 'Button size', fade: 'Opacity', right: '⇄ Moves on the right', left: '⇄ Moves on the left' },
}[document.documentElement.lang === 'vi' ? 'vi' : 'en'];

// ---- what the player sets: size and fade, shares of the plan's; isLeft: the moves are under the left thumb, the stick under the right
const STORE = 'pbr.battleButtons', RANGES = { size: { min: .8, max: 1.25 }, fade: { min: .4, max: 1 } };
const settings = { size: 1, fade: 1, isLeft: false };
try {
  const saved = JSON.parse(localStorage.getItem(STORE)) || {};
  for (const [name, { min, max }] of Object.entries(RANGES)) if (saved[name] >= min && saved[name] <= max) settings[name] = saved[name];
  settings.isLeft = saved.isLeft === true;
} catch {}

// How far the controls reach, in the px of battle.css's plan: the team's column from its edge, the round buttons from their corner
const TEAM_REACH = 56, BUTTONS_REACH = { w: 236, h: 176 };
/**
 * Sets how large the controls are on a screen of this size: --u (one px of the plan), --b (the same for the buttons under the thumbs, by the
 * player's setting) and --px (one px of the battle's canvas), and on which side they are.
 * @param {HTMLElement} root  what holds the arena and the controls
 * @param {{ width: number, height: number, canvasW: number }} screen  its size, css px, and the width of the canvas that fills it
 * @returns {{ left: number, right: number, notch: number, corner: { side: 'left' | 'right', w: number, h: number } }} what they cover, px of
 *   the canvas, for the engine (battle.pbCovered: patches 20, 26, 72)
 */
export function placeControls(root, { width, height, canvasW }) {
  const unit = Math.min(width, height) >= 600 ? 1.3 : Math.min(1, width / 390, height / 390), button = unit * settings.size, canvasPx = width / canvasW;
  const side = settings.isLeft ? 'left' : 'right';
  const teamSide = settings.isLeft && width > height && height <= 500 ? 'right' : 'left';   // (a phone sideways has no room for the team above the moves)
  for (const [name, value] of Object.entries({ '--u': `${unit}px`, '--b': `${button}px`, '--px': `${canvasPx}px`, '--fade': settings.fade })) root.style.setProperty(name, value);
  document.body.classList.toggle('lefty', settings.isLeft); document.body.classList.toggle('teamright', teamSide === 'right');
  const page = getComputedStyle(root), notch = at => parseFloat(page.getPropertyValue(`--notch-${at}`)) || 0;
  const covered = at => (notch(at) + (at === teamSide ? TEAM_REACH * unit : 0)) / canvasPx;
  return { left: covered('left'), right: covered('right'), notch: Math.max(notch('left'), notch('right')) / canvasPx,
    corner: { side, w: (notch(side) + BUTTONS_REACH.w * button) / canvasPx, h: (notch('bottom') + BUTTONS_REACH.h * button) / canvasPx } };
}

// ---- the menu's own lines: full screen, and the settings above
const canGoFull = !!document.fullscreenEnabled, isIphonePage = 'standalone' in navigator && !navigator.standalone;   // (Safari on an iPhone has no full screen for pages)
/**
 * Adds them to a battle's menu.
 * @param {HTMLElement} menu
 * @param {{ onChange: () => void, toast: (text: string) => void }} page  onChange: a setting has changed, the controls are to be placed again
 */
export function addMenuLines(menu, { onChange, toast }) {
  const full = el('button', 'ghost small', TEXT.full);
  full.hidden = !canGoFull && !isIphonePage;
  full.onclick = () => canGoFull ? document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => {}) : toast(TEXT.iphone);
  document.addEventListener('fullscreenchange', () => { full.textContent = document.fullscreenElement ? TEXT.small : TEXT.full; });
  const change = (name, value) => { settings[name] = value; try { localStorage.setItem(STORE, JSON.stringify(settings)); } catch {} onChange(); };
  const slider = name => {
    const line = el('label', 'ctlline'), input = el('input'), share = el('output'), show = () => { share.textContent = `${Math.round(settings[name] * 100)}%`; };
    Object.assign(input, { type: 'range', ...RANGES[name], step: .05 }); input.value = settings[name];
    input.oninput = () => { change(name, +input.value); show(); };
    input.onpointerup = () => input.blur();   // (else the battle's keys would go on moving it)
    show(); line.append(el('span', '', TEXT[name]), input, share);
    return line;
  };
  const sides = el('button', 'ghost small'), showSide = () => { sides.textContent = settings.isLeft ? TEXT.left : TEXT.right; };
  sides.onclick = () => { change('isLeft', !settings.isLeft); showSide(); };
  showSide();
  menu.append(full, slider('size'), slider('fade'), sides);
}

// ---- a move: a tap uses it as the finger is lifted, held down it shows its details for as long as it is held (and is not used)
const HOLD_MS = 350;
/**
 * @param {HTMLElement} button  recharging, it is aria-disabled, not disabled: a tap does nothing then, its details can still be read
 * @param {() => void} use
 * @param {() => HTMLElement} details  makes the card to show
 */
export function onTapOrHold(button, use, details) {
  const useIfReady = () => { if (button.getAttribute('aria-disabled') !== 'true') use(); };
  button.onpointerdown = e => {
    if (e.button > 0) return;
    e.preventDefault();
    let card = null;
    const timer = setTimeout(() => { card = details(); }, HOLD_MS), until = new AbortController();
    // (on the window: the button may be gone by then, for a Pokémon that has left)
    const end = up => {
      if (up.pointerId !== e.pointerId) return;
      until.abort(); clearTimeout(timer);
      if (card) card.remove(); else if (up.type === 'pointerup') useIfReady();
    };
    for (const type of ['pointerup', 'pointercancel']) addEventListener(type, end, { signal: until.signal });
  };
  button.onclick = e => { if (!e.detail) useIfReady(); };   // (a key)
  button.oncontextmenu = e => e.preventDefault();   // (a phone's own long press would end the touch)
}
