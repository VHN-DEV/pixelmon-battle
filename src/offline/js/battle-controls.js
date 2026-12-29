// The controls that lie over the arena (src/offline/css/battle.css), for every page that has battles: how large they are on this screen and
// what of the arena they cover, what the player sets of them (kept in this browser), a move held down for its details or dragged to aim it.
const el = (tag, cls = '', text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const TEXT = {
  vi: { full: '⛶ Toàn màn hình', small: '⛶ Thu nhỏ', iphone: 'iPhone: bấm Chia sẻ → Thêm vào MH chính, rồi mở từ đó để chơi toàn màn hình.',
    size: 'Cỡ nút', fade: 'Độ đậm', onRight: '⇄ Chiêu bên phải', onLeft: '⇄ Chiêu bên trái', shakes: '📳 Rung: bật', still: '📳 Rung: tắt',
    cooldown: 'Hồi chiêu', aim: 'Kéo nút để ngắm hướng đánh', energy: n => `⚡${n} năng lượng`, left: n => `còn ${n} lượt`, use: (move, cost) => `Dùng ${move}` + (cost != null ? `, tốn ${cost} năng lượng` : '') },
  en: { full: '⛶ Full screen', small: '⛶ Exit full screen', iphone: 'iPhone: tap Share → Add to Home Screen, then open it from there to play full screen.',
    size: 'Button size', fade: 'Opacity', onRight: '⇄ Moves on the right', onLeft: '⇄ Moves on the left', shakes: '📳 Vibration: on', still: '📳 Vibration: off',
    cooldown: 'Cooldown', aim: 'Drag the button to aim', energy: n => `⚡${n} energy`, left: n => `${n} use${n === 1 ? '' : 's'} left`, use: (move, cost) => `Use ${move}` + (cost != null ? `, takes ${cost} energy` : '') },
}[document.documentElement.lang === 'vi' ? 'vi' : 'en'];

// ---- what the player sets: size and fade, shares of the plan's; isLeft: the moves are under the left thumb, the stick under the right;
// shakes: the phone does, on hard blows
const STORE = 'pbr.battleButtons', RANGES = { size: { min: .8, max: 1.25 }, fade: { min: .4, max: 1 } };
// (at first both as low as they go: small and see-through, the arena shows; isLowAtFirst: kept since that is so)
const settings = { size: RANGES.size.min, fade: RANGES.fade.min, isLeft: false, shakes: true, isLowAtFirst: true };
try {
  const saved = JSON.parse(localStorage.getItem(STORE)) || {};
  for (const [name, { min, max }] of Object.entries(RANGES)) {
    const isOldDefault = saved[name] === 1 && !saved.isLowAtFirst;   // (kept along with another setting, not picked)
    if (saved[name] >= min && saved[name] <= max && !isOldDefault) settings[name] = saved[name];
  }
  settings.isLeft = saved.isLeft === true; settings.shakes = saved.shakes !== false;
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

// ---- the menu: the page's own buttons, then full screen and the settings above
const canGoFull = !!document.fullscreenEnabled, isIphonePage = 'standalone' in navigator && !navigator.standalone;   // (Safari on an iPhone has no full screen for pages)
/**
 * Makes a battle's menu: its button opens and closes it, a press anywhere else closes it.
 * @param {HTMLElement} button
 * @param {HTMLElement} menu
 * @param {{ onChange: () => void, toast: (text: string) => void }} page  onChange: a setting has changed, the controls are to be placed again
 * @returns {(open: boolean) => void} opens or closes it
 */
export function addMenu(button, menu, { onChange, toast }) {
  const toggle = open => { menu.classList.toggle('open', open); button.setAttribute('aria-expanded', String(open)); };
  button.onclick = () => toggle(!menu.classList.contains('open'));
  addEventListener('pointerdown', e => { if (!menu.contains(e.target) && !button.contains(e.target)) toggle(false); });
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
  const flip = (name, on, off) => {
    const either = el('button', 'ghost small'), show = () => { either.textContent = settings[name] ? on : off; };
    either.onclick = () => { change(name, !settings[name]); show(); };
    show();
    return either;
  };
  menu.append(full, slider('size'), slider('fade'), flip('isLeft', TEXT.onLeft, TEXT.onRight), ...canShake ? [flip('shakes', TEXT.shakes, TEXT.still)] : []);
  return toggle;
}

// ---- a move: a tap uses it as the finger is lifted, held down it shows its details for as long as it is held (and is not used); dragged, it is
// aimed the way the finger goes and used as that is lifted, or left alone if it has come back to where it was
const HOLD_MS = 350, AIM_PX = 24;
/**
 * @param {HTMLElement} button  recharging, it is aria-disabled, not disabled: a tap does nothing then, its details can still be read
 * @param {(drag?: { dx: number, dy: number }) => void} use  drag: the way it is aimed, css px on the screen
 * @param {() => HTMLElement} details  makes the card to show
 * @param {(drag: { dx: number, dy: number } | null) => void} [showAim]  null: no longer; left out for a move that cannot be aimed
 */
export function onTapOrHold(button, use, details, showAim) {
  const isReady = () => button.getAttribute('aria-disabled') !== 'true', useIfReady = drag => { if (isReady()) use(drag); };
  button.onpointerdown = e => {
    if (e.button > 0) return;
    e.preventDefault();
    let card = null, isAiming = false, drag = null;
    const timer = setTimeout(() => { card = details(); if (showAim) card.append(el('span', 'aimtip', TEXT.aim)); }, HOLD_MS), until = new AbortController();
    // (on the window: the button may be gone by then, for a Pokémon that has left)
    const end = up => {
      if (up.pointerId !== e.pointerId) return;
      until.abort(); clearTimeout(timer);
      if (isAiming) showAim(null);
      if (card) card.remove(); else if (up.type === 'pointerup' && (drag || !isAiming)) useIfReady(drag || undefined);
    };
    const move = to => {
      if (to.pointerId !== e.pointerId) return;
      const dx = to.clientX - e.clientX, dy = to.clientY - e.clientY, isFar = Math.hypot(dx, dy) >= AIM_PX;
      if (!isAiming && !(isFar && isReady())) return;
      isAiming = true; clearTimeout(timer); card?.remove(); card = null;
      drag = isFar ? { dx, dy } : null;
      showAim(drag);
    };
    if (showAim) addEventListener('pointermove', move, { signal: until.signal });
    for (const type of ['pointerup', 'pointercancel']) addEventListener(type, end, { signal: until.signal });
  };
  button.onclick = e => { if (!e.detail) useIfReady(); };   // (a key)
  button.oncontextmenu = e => e.preventDefault();   // (a phone's own long press would end the touch)
}
// A battle button acts as the finger comes down (a key: as it clicks), as the site's: while one thumb holds the stick a phone makes no
// click of what the other taps. A move as the finger is lifted (onTapOrHold): held down it shows its details
export function onPress(button, action) {
  button.onpointerdown = e => { if (e.button > 0 || button.disabled) return; e.preventDefault(); action(); };
  button.onclick = e => { if (!e.detail) action(); };
}

// ---- the moves
export const TC = { fire: '#f08030', water: '#4a8cf0', flying: '#9a86e8', ice: '#5cc8d8', dragon: '#6a3cf0', normal: '#a8a878', electric: '#e8c020', grass: '#5ab848', poison: '#a040a0', psychic: '#f85888', fighting: '#c03028', ground: '#e0c068', rock: '#b8a038', bug: '#a8b820', ghost: '#705898', dark: '#705848', steel: '#b8b8d0', fairy: '#ee99ac' };
export const LIGHT = new Set(['electric', 'ground', 'steel', 'normal', 'ice', 'fairy', 'bug', 'rock', 'flying']);
const REACH = { close: 'Close', mid: 'Mid range', long: 'Long range' };
/**
 * What there is to know of a move: type, category, power, cooldown, reach, what it does.
 * @param {object} m  the move in its species' pool
 * @param {(m: object) => boolean} [isShot]  the engine's: a shot reaches further than its pool says, but for the Adventure, whose engine is the site's
 */
export function moveFacts(m, isShot) {
  const meta = el('span', 'meta');
  meta.append(el('span', 'mt', m.type), el('span', 'mc', m.cat === 'phys' ? 'Physical' : m.cat === 'spec' ? 'Special' : 'Status'));
  if (m.power) meta.append(el('span', 'mp', `${m.power} pow`));
  if (m.cd) { const c = el('span', 'ma', `${(m.cd / 60).toFixed(1)} s`); c.title = TEXT.cooldown; meta.append(c); }
  if (m.reach) meta.append(el('span', 'ma', REACH[m.reach === 'close' && isShot?.(m) ? 'mid' : m.reach]));
  return [el('span', 'nm', m.name), meta, ...m.desc ? [el('span', 'desc', m.desc)] : []];
}
const EFF = [[0, 'No effect'], [.5, 'Not very effective'], [1, 'Effective'], [99, 'Super effective']];
/** A move's round button (battle.css), painted by paintMove. @param {object} m  as the engine's moveStatus gives it */
export function moveButton(m) {
  const b = el('button', 'move' + (LIGHT.has(m.type) ? ' light' : '')), tx = el('span', 'tx');
  b.style.setProperty('--tc', TC[m.type] || '#888');
  tx.append(el('span', 'nm', m.name), el('span', 'meta'));
  b.style.setProperty('--long', Math.max(...m.name.split(/[ -]/).map(word => word.length)));   // (battle.css fits the name in its circle)
  b.append(el('i', 'cd'), el('span', 'ty', m.type.slice(0, 3)), tx, el('span', 'pw', m.power ? String(m.power) : '—'));
  if (m.cost != null) b.append(el('span', 'en', `⚡${m.cost}`));   // (what it takes of the energy)
  b.setAttribute('aria-label', TEXT.use(m.name, m.cost));
  return b;
}
/** How the move stands now: recharging, in range, called, how well it hits. */
export function paintMove(btn, m) {
  const ready = m.charge >= 1, eff = m.eff == null ? null : EFF.find(([v]) => m.eff <= v)[1];
  const wait = ready ? '0%' : `${(1 - m.charge) * 100}%`, meta = btn.querySelector('.meta');
  btn.style.setProperty('--wait', wait);
  btn.classList.toggle('ready', ready); btn.classList.toggle('near', !!m.inRange); btn.classList.toggle('called', !!m.called); btn.classList.toggle('tired', !!m.tired);
  btn.setAttribute('aria-disabled', String(!ready && !m.called));   // (not disabled: held down it shows its details)
  meta.textContent = m.locked ? (m.heal || m.battleCap ? 'Used up for this battle' : 'Used up · switch out to reset') : (m.left != null ? `${m.left} use${m.left === 1 ? '' : 's'} left · ` : '') + (eff || (m.cat === 'status' ? 'Status' : m.type));
  btn.title = `${m.name} · ${m.type} · ${meta.textContent}`;   // (a round button has no room for it)
  if (m.locked || m.left != null) btn.querySelector('.pw').dataset.left = m.locked ? 0 : m.left;
  btn.dataset.eff = m.eff == null ? '' : m.eff > 1 ? 'super' : m.eff === 0 ? 'none' : m.eff < 1 ? 'weak' : '';
}
/**
 * The card of a move held down (onTapOrHold): its facts and how it stands now.
 * @param {HTMLElement} root  what holds the arena and the controls
 * @param {object} known  the move in its species' pool: its cooldown, its reach, what it does
 * @param {object} m  as moveStatus gives it
 * @param {(m: object) => boolean} [isShot]  see moveFacts
 */
export function showMoveCard(root, known, m, isShot) {
  const card = el('div', 'movecard');
  card.setAttribute('role', 'tooltip'); card.style.setProperty('--tc', TC[m.type] || '#888');
  card.append(...moveFacts({ ...known, name: m.name, type: m.type, cat: m.cat, power: m.power }, isShot));
  const now = [m.cost != null && TEXT.energy(m.cost), m.eff != null && EFF.find(([v]) => m.eff <= v)[1], m.left != null && TEXT.left(m.left)].filter(Boolean);
  if (now.length) card.append(el('span', 'now', now.join(' · ')));
  root.append(card);
  return card;
}

// ---- the stick: in Manual a drag anywhere on the arena steers, with the stick under the finger; on a touch screen it rests in its corner between
// two drags (battle.css), where the thumb finds it
const TOUCH_SCREEN = matchMedia('(pointer: coarse)');
/**
 * @param {HTMLElement} stage  the arena
 * @param {HTMLElement} stick  in it
 * @param {{ isManual: () => boolean, steer: (dx: number, dy: number) => void }} page  steer: how far the finger is from where it came down, css px
 * @returns {() => void} puts the stick to rest, or away: to call when the mode changes
 */
export function addStick(stage, stick, { isManual, steer }) {
  const knob = stick.firstChild;
  let drag = null;
  const rest = () => {
    stick.hidden = !(isManual() && TOUCH_SCREEN.matches);
    stick.style.left = stick.style.top = knob.style.transform = '';
  };
  stage.addEventListener('pointerdown', e => {
    if (!isManual() || e.target.closest('button')) return;
    const r = stage.getBoundingClientRect();
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
    stage.setPointerCapture(e.pointerId);
    Object.assign(stick.style, { left: `${e.clientX - r.left}px`, top: `${e.clientY - r.top}px` });
    knob.style.transform = ''; stick.hidden = false;
  });
  stage.addEventListener('pointermove', e => {
    if (drag?.id !== e.pointerId) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y, d = Math.hypot(dx, dy), most = stick.offsetWidth * .36, k = d > most ? most / d : 1;
    knob.style.transform = `translate(${dx * k}px, ${dy * k}px)`;
    steer(dx, dy);
  });
  for (const type of ['pointerup', 'pointercancel']) stage.addEventListener(type, e => { if (drag?.id !== e.pointerId) return; drag = null; rest(); steer(0, 0); });
  return rest;
}

// ---- the phone shakes a little when your Pokémon takes a hard blow, and when its Guard stops one
const canShake = 'vibrate' in navigator && TOUCH_SCREEN.matches;   // (no iPhone can; computers only say that they can)
// hard: what a foe's hits take in quick succession, share of its HP; recent: ticks since the last of them (poison and its
// own moves do not count); fades: what is left of it a tick later; least, most: ms
const SHAKE = { hard: .12, recent: 20, fades: .95, least: 40, most: 160, guard: [18, 40, 18] };
let watched = null;
/** @param {object} [f]  your Pokémon that is out, the engine's fighter; to call whenever the controls are drawn */
export function shakeOnHits(f) {
  if (!canShake || !f) return;
  const { tick } = f.b, last = watched, now = watched = { f, tick, hp: f.hp, guardHits: f.guardHits || 0, lost: 0 };
  if (last?.f !== f || !settings.shakes) return;
  const isStruck = tick - f.lastHitAt < SHAKE.recent;
  const lost = last.lost * SHAKE.fades ** (tick - last.tick) + (isStruck ? Math.max(0, last.hp - f.hp) / f.maxHp : 0);
  if (lost >= SHAKE.hard) return navigator.vibrate(Math.min(SHAKE.most, Math.round(SHAKE.least + lost * 300)));
  now.lost = lost;
  if (now.guardHits && !last.guardHits) navigator.vibrate(SHAKE.guard);   // (the first blow of a Guard: the count starts again with each)
}
