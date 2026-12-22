// The adventure's in-game menus (docs/ADVENTURE.md, shapes in docs/adventure/CONTRACT.md): the main menu, the party, a
// Pokémon's summary, the bag, the Pokédex, the trainer card, options, the mart and the PC box, plus the small prompts the
// overworld asks for (pick a Pokémon, forget a move). Plain DOM over the overworld canvas, keyboard and touch alike.
//
// The menu never changes the save itself: it sends a message (advParty, advUseItem, advBox, advBuy, advToss), the server
// answers with a new save and the overworld calls refresh(). (A party reorder is shown at once, until that save comes.)

import { EARLY_MOVES } from '/adventure/earlymoves.js'; // the starters' own early moves (adv<Line>:Name): not in the roster's pools
import * as CTL from '/adventure/controls.js'; // the player's key bindings and run mode (Options → Controls / Running)
import { badgeCanvas } from '/adventure/badges.js'; // the eight badges, drawn
import { itemCanvas } from '/adventure/itemicons.js'; // a picture for every item
import { SYMBOLS, LEGENDS, THREADS, undone, legendMet, symbolWon, stars } from '/adventure/secrets.js'; // the quiet signs after the League (the post-game plan, part 3)
// an item's picture (itemicons.js) as a small canvas for the lists
const itemPic = (id, item) => {
  const canvas = itemCanvas(id, item);
  canvas.className = 'am-ipic';
  return canvas;
};

// each type's chip colour
const TYPE_COLORS = {
  fire: '#f08030',
  water: '#4a8cf0',
  flying: '#9a86e8',
  ice: '#5cc8d8',
  dragon: '#6a3cf0',
  normal: '#a8a878',
  electric: '#e8c020',
  grass: '#5ab848',
  poison: '#a040a0',
  psychic: '#f05888',
  bug: '#98b020',
  fighting: '#c03028',
  rock: '#b8a038',
  ground: '#d8b058',
  ghost: '#705898',
  dark: '#5a4838',
  steel: '#a8a8c0',
  fairy: '#e898b8',
};
// a move's category as the summary names it, and the six stats in summary order: [key, label]
const MOVE_CATEGORIES = { phys: 'Physical', spec: 'Special', status: 'Status' };
const STATS = [
  ['hp', 'HP'],
  ['atk', 'Attack'],
  ['def', 'Defense'],
  ['spa', 'Sp. Atk'],
  ['spd', 'Sp. Def'],
  ['spe', 'Speed'],
];
// the Bag's pockets: has(kind) says which item kinds (world.js ITEMS) each one holds
const POCKETS = [
  { id: 'items', name: 'Items', has: (kind) => !['ball', 'heal', 'status', 'key', 'tm', 'held'].includes(kind) },
  { id: 'balls', name: 'Balls', has: (kind) => kind === 'ball' },
  { id: 'med', name: 'Medicine', has: (kind) => kind === 'heal' || kind === 'status' },
  { id: 'key', name: 'Key items', has: (kind) => kind === 'key' },
  { id: 'tm', name: 'TMs', has: (kind) => kind === 'tm' },
  { id: 'held', name: 'Held items', has: (kind) => kind === 'held' }, // (held items, the post-game plan 2026-12-10: Give one to a Pokémon)
];
// the party's size, the box's size and the most of one item bought at once
const PARTY_MAX = 6,
  BOX_MAX = 240,
  QTY_MAX = 99;
// the text speeds, and the localStorage key of the one chosen
const SPEEDS = ['slow', 'normal', 'fast'],
  SPEED_KEY = 'pbAdvTextSpeed';

// the overworld's look, 2D or 2.5D ('pbr.hl25', read by ow.js and by the battles in web/app.js); ow.js hears the change at once
const view25 = () => {
  try {
    return JSON.parse(localStorage.getItem('pbr.hl25') || 'false');
  } catch {
    return false;
  }
};
const setView25 = (enabled) => {
  try {
    localStorage.setItem('pbr.hl25', JSON.stringify(!!enabled));
  } catch {}
  dispatchEvent(new CustomEvent('hl25', { detail: !!enabled }));
};
/** The text speed chosen in Options: 'slow' | 'normal' | 'fast' (for the overworld's text box). */
export function getTextSpeed() {
  try {
    const speed = localStorage.getItem(SPEED_KEY);
    return SPEEDS.includes(speed) ? speed : 'normal';
  } catch {
    return 'normal';
  }
}
// keeps the text speed chosen in Options (a storage error, as in a private window, is ignored)
function setTextSpeed(speed) {
  try {
    localStorage.setItem(SPEED_KEY, speed);
  } catch {}
}

// ---------------------------------------------------------------- small helpers
let scrollCue = () => {};
import('/adventure/scrollcue.js')
  .then((cueModule) => {
    scrollCue = cueModule.scrollCue;
  })
  .catch(() => {}); // (a page that runs on past its box says so)
const makeElement = (tag, className, text) => {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text != null) element.textContent = text;
  return element;
};
// money as '₽1,234'; an id as words ('superPotion' → 'Super Potion', 'route_3' → 'Route 3'); a number held to [min, max];
// the total XP that reaches a level (level³; 0 at level 1)
const money = (amount) => '₽' + Math.max(0, Math.floor(amount || 0)).toLocaleString('en-US');
const pretty = (id) =>
  String(id ?? '')
    .replace(/([a-z])([A-Z0-9])/g, '$1 $2')
    .replace(/([0-9])([a-zA-Z])/g, '$1 $2')
    .replace(/[-_]/g, ' ')
    .replace(/^./, (letter) => letter.toUpperCase());
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const xpAt = (level) => (level <= 1 ? 0 : level ** 3);
const ICONS = {
  bug: '<path d="M9 8V6a3 3 0 0 1 6 0v2"/><rect x="7" y="8" width="10" height="12" rx="5"/><path d="M12 12v6M3 13h4M17 13h4M4 7l3 2M20 7l-3 2M4 19l3-2M20 19l-3-2"/>', // small line icons for the main menu (24 x 24)
  party: '<circle cx="12" cy="12" r="9"/><path d="M3 12h6m6 0h6"/><circle cx="12" cy="12" r="3"/>',
  dex: '<rect x="4" y="3" width="16" height="18" rx="3"/><circle cx="12" cy="10" r="3.2"/><path d="M8 17h8"/>',
  dexnav:
    '<rect x="5" y="2.5" width="14" height="19" rx="3"/><rect x="7.5" y="5" width="9" height="8" rx="1.5"/><circle cx="11.5" cy="9" r="2"/><path d="M13 10.5l1.8 1.8M9 17.5h6"/>',
  heal: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/><path d="M12 10v5M9.5 12.5h5"/>',
  bag: '<path d="M5 9h14l-1 11H6z"/><path d="M9 9V7a3 3 0 0 1 6 0v2"/><path d="M9 14h6"/>',
  journey: '<path d="M6 21V4"/><path d="M6 5h11l-2.5 3.5L17 12H6"/>',
  card: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><circle cx="9" cy="11" r="2.2"/><path d="M6 16c.6-1.6 1.7-2.4 3-2.4s2.4.8 3 2.4M14 10h4M14 13.5h3"/>',
  options:
    '<circle cx="12" cy="12" r="3"/><path d="M12 3v3m0 12v3M3 12h3m12 0h3M5.6 5.6l2.1 2.1m8.6 8.6 2.1 2.1M5.6 18.4l2.1-2.1m8.6-8.6 2.1-2.1"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  map: '<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z"/><path d="M9 4v14M15 6v14"/>',
};
// a main-menu icon as inline SVG, drawn in the text colour
const iconSvg = (icon) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${ICONS[icon]}</svg>`;

import { GMAX } from '/shared/gmax.js'; // (Max Soup: the species that can Gigantamax)
import { areaSpecies, areasOf } from '/adventure/dexnav.js'; // the DexNav and the Pokédex's area map (Sondre 2026-12-19)
/**
 * Creates the adventure's menus inside the overworld's page (ow.js makes one when the menu is first opened).
 * @param {object} options
 * @param {HTMLElement} options.host the element the menu is drawn in
 * @param {() => object} options.getSave the player's save as the overworld has it
 * @param {object} options.world world.js's data (ITEMS, AREAS, MAPS, DEX, GYMS, EVOLVE, STONES)
 * @param {object} options.roster the species by key (name, types, stats, pool of moves, icon box)
 * @param {(key: string) => any} options.iconOf a species' idle sheet (an image, or a promise of one)
 * @param {(message: object) => void} options.send sends a message to the server (advParty, advUseItem, advHold, advTM, ...)
 * @param {() => void} options.onClose called when the last layer closes
 * @param {(id: string) => any} options.onField uses a field item or the Town Map; it may answer 'close' or a line to show
 * @param {() => void} options.onBug opens the bug report
 * @param {() => {now: string, steps: object[]}} options.journey what to do next and the road so far
 * @param {(canvas: HTMLCanvasElement) => void} options.hero draws the trainer on a 32 x 32 canvas
 * @param {{ here: () => object, search: (key: string, kind: string) => void, areaMap: (key: string) => void, visitedAreas: () => Set<string> }} [options.dexnav]
 *   the DexNav (ow.js): the area the player is in, a search for a species there, the Pokédex's area map, the areas visited
 * @returns {object} open(screen), close(), key(event), refresh(), the prompts chooseMon, forgetMove, levelUp and learned,
 *   isOpen(), shop(itemIds, { bp }) and box()
 */
export function createMenu({ host, getSave, world, roster, iconOf, send, onClose, onField, onBug, journey, hero, dexnav }) {
  world = world || {};
  roster = roster || {};
  addStyle();
  const root = makeElement('div', 'hl-menu');
  root.hidden = true;
  const stage = makeElement('div', 'am-stage'),
    messageBox = makeElement('div', 'am-msg');
  messageBox.hidden = true;
  root.append(stage, messageBox);
  host.append(root);

  let layers = []; // the screens and prompts, the last one on top
  let override = null; // a reorder shown before the server's save comes back
  let messageTimer = 0;
  // the save as the menu shows it: the overworld's, with a reorder the server has not confirmed yet laid over it
  const currentSave = () => {
    const saved = (typeof getSave === 'function' ? getSave() : null) || {};
    return override ? { ...saved, ...override } : saved;
  };
  const ITEMS = () => world.ITEMS || {};
  const party = () => currentSave().party || [];

  // ---------------------------------------------------------------- data lookups
  const nameOf = (key) => roster[key]?.name || key || '?';
  const monName = (mon) => mon?.nick || nameOf(mon?.key);
  let moveIndex = null;
  // a move by id ('species:Move Name'): from that species' pool, else from any species' (an index built on first need), else a stub
  function moveOf(id) {
    const [speciesKey, moveName] = String(id || '').split(':');
    let move = roster[speciesKey]?.pool?.find((entry) => entry.id === id);
    if (!move) {
      moveIndex ||= buildMoveIndex();
      move = moveIndex.get(id) || EARLY_MOVES[id]; // (a starter's Ember showed "??? · No damage" on its summary, Discord 2026-12-15)
    }
    return move || { id, name: moveName || id || '?', type: null, cat: null, power: 0, desc: '' };
  }
  // a move's cooldown, as ranked shows it (web/app.js: frames at 60 a second; EvanC138 2026-12-06: "Display the move cooldown time
  // ... especially important when replacing moves")
  const cooldownText = (move, prefix) => (move?.cd ? `${prefix}${(move.cd / 60).toFixed(1)} s` : '');
  function buildMoveIndex() {
    const index = new Map();
    for (const species of Object.values(roster)) for (const move of species?.pool || []) if (!index.has(move.id)) index.set(move.id, move);
    return index;
  }
  // a stat from its base value (IVs 31, no EVs): at level 50, and at a given level
  const statAt50 = (stat, base) => Math.floor(((2 * base + 31) * 50) / 100) + (stat === 'hp' ? 60 : 5);
  const statAt = (stat, base, level) =>
    stat === 'spe'
      ? Math.round((statAt50(stat, base) * (level + 50)) / 100) // (Speed keeps the gentle curve: web/rk.js atLevel)
      : Math.floor(((2 * base + 31) * level) / 100) + (stat === 'hp' ? level + 10 : 5); // (the games' formula at the Pokémon's true level, as its battles now use)
  const maxHp = (mon) => {
    const baseHp = roster[mon.key]?.stats?.hp;
    return baseHp ? statAt('hp', baseHp, mon.level || 1) : null;
  };
  const itemName = (id) => ITEMS()[id]?.name || pretty(id);
  const placeName = (id) => world.AREAS?.[id]?.name || world.MAPS?.[id]?.name || (id ? pretty(id) : 'somewhere');
  const isHealthy = (mon) => (mon?.hp ?? 1) > 0;

  // ---------------------------------------------------------------- pictures
  const crops = {}; // key -> Promise<canvas|null>: the idle sheet's first frame, cropped to the Pokémon
  function cropOf(key, shiny = false) {
    return (crops[key + (shiny ? '*' : '')] ??= Promise.resolve()
      .then(() => iconOf?.(key, shiny))
      .catch(() => null)
      .then((image) => {
        const species = roster[key];
        if (!image || !species?.icon) return null;
        const w = species.icon.w,
          h = species.icon.h,
          canvas = makeElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(image, 0, 0, w, h, 0, 0, w, h);
        let x0 = w,
          y0 = h,
          x1 = -1,
          y1 = -1;
        try {
          const pixels = ctx.getImageData(0, 0, w, h).data;
          for (let y = 0; y < h; y++)
            for (let x = 0; x < w; x++)
              if (pixels[(y * w + x) * 4 + 3] > 8) {
                if (x < x0) x0 = x;
                if (x > x1) x1 = x;
                if (y < y0) y0 = y;
                if (y > y1) y1 = y;
              }
        } catch {
          return canvas;
        }
        if (x1 < 0) return canvas;
        const cropW = x1 - x0 + 1,
          cropH = y1 - y0 + 1,
          cropped = makeElement('canvas');
        cropped.width = cropW;
        cropped.height = cropH;
        cropped.getContext('2d').drawImage(canvas, x0, y0, cropW, cropH, 0, 0, cropW, cropH);
        return cropped;
      }));
  }
  // a Pokémon's picture in a box (sized by CSS); sil = a black silhouette (seen, not caught)
  function monPic(key, className = '', sil = false, shiny = false) {
    // (shiny: its shiny colours, 2026-12-18)
    const box = makeElement('div', 'am-pic ' + className);
    if (!roster[key]) {
      box.append(makeElement('span', 'am-pic-key', key || '?'));
      return box;
    }
    const canvas = makeElement('canvas');
    canvas.width = canvas.height = 1;
    box.append(canvas);
    box.classList.add('wait'); // (until its picture is in: a soft shape, never a named cell with nothing in it. The blind judges, 2026-12-06)
    cropOf(key, shiny).then((picture) => {
      box.classList.remove('wait');
      if (!picture) {
        box.replaceChildren(makeElement('span', 'am-pic-key', nameOf(key)));
        return;
      }
      canvas.width = picture.width;
      canvas.height = picture.height;
      const ctx = canvas.getContext('2d');
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(picture, 0, 0);
      if (sil) {
        ctx.globalCompositeOperation = 'source-in';
        ctx.fillStyle = '#000';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      } // (= filter brightness(0), Safari too)
      // a small sprite is drawn at a whole multiple, so its pixels stay square
      const fitToBox = () => {
        const boxW = box.clientWidth,
          boxH = box.clientHeight;
        if (!boxW || !boxH) {
          canvas.classList.add('fit');
          return;
        }
        const scale = Math.floor(Math.min(boxW / canvas.width, boxH / canvas.height) * 2) / 2; // (in half steps: at whole multiples a 30-pixel Pokémon stood at 1x beside an 18-pixel one at 3x, in the same box. Round 4)
        if (scale >= 1) {
          canvas.style.width = canvas.width * scale + 'px';
          canvas.style.height = canvas.height * scale + 'px';
        } else canvas.classList.add('fit');
      };
      if (box.isConnected && box.clientWidth) fitToBox();
      else requestAnimationFrame(fitToBox);
    });
    return box;
  }
  const typeChips = (types) => {
    const wrap = makeElement('span', 'am-tys');
    for (const type of types || []) {
      const chip = makeElement('span', 'am-ty', type);
      chip.style.background = TYPE_COLORS[type] || '#777';
      wrap.append(chip);
    }
    return wrap;
  };
  const typeChip = (type) => {
    const chip = makeElement('span', 'am-ty', type || '???');
    chip.style.background = TYPE_COLORS[type] || '#666';
    return chip;
  };
  // an HP bar: green over half, yellow over a fifth, red below
  function hpBar(fraction) {
    const filled = clamp(fraction ?? 1, 0, 1),
      bar = makeElement('div', 'am-hp'),
      fill = makeElement('i');
    fill.style.width = (filled * 100).toFixed(1) + '%';
    fill.style.background = filled > 0.5 ? '#52d273' : filled > 0.2 ? '#f2c230' : '#ef4b3a';
    bar.append(fill);
    return bar;
  }
  // an XP bar to the next level, and the XP still needed (0 at level 100)
  function xpBar(mon) {
    const level = mon.level || 1,
      levelXp = xpAt(level),
      nextLevelXp = xpAt(level + 1),
      progress = level >= 100 ? 1 : clamp(((mon.xp || 0) - levelXp) / (nextLevelXp - levelXp), 0, 1);
    const bar = makeElement('div', 'am-xp'),
      fill = makeElement('i');
    fill.style.width = (progress * 100).toFixed(1) + '%';
    bar.append(fill);
    return { el: bar, need: level >= 100 ? 0 : Math.max(0, nextLevelXp - (mon.xp || 0)) };
  }

  // ---------------------------------------------------------------- layers, selection and input
  const top = () => layers[layers.length - 1];
  // L: { kind: 'screen' | 'side' | 'modal', build(ui), back(), sel, onDir?(dir), onSel?(i), wrap?, done?(value) }
  function push(L) {
    L.sel ??= 0;
    L.at ??= performance.now();
    layers.push(L);
    if (root.hidden) {
      root.hidden = false;
    }
    render();
    return L;
  }
  function pop(value) {
    const L = layers.pop();
    L?.done?.(value);
    if (!layers.length) {
      finish();
      return;
    }
    render();
  }
  function modal(L) {
    return new Promise((resolve) => push({ kind: 'modal', ...L, done: (value) => resolve(value ?? null) }));
  }
  function finish() {
    stage.replaceChildren();
    root.hidden = true;
    hideMessage();
    onClose?.();
  }

  // draws the stack again from the topmost screen or side panel up (a modal shows over what is under it). Each layer builds
  // its panel with ui: ui.item() makes an element selectable (onA: what A does on it), ui.head() a title bar with a back button.
  function render() {
    stage.replaceChildren();
    let bottom = -1;
    for (let i = layers.length - 1; i >= 0; i--)
      if (layers[i].kind !== 'modal') {
        bottom = i;
        break;
      }
    for (let i = Math.max(0, bottom); i < layers.length; i++) {
      const L = layers[i],
        isTop = i === layers.length - 1;
      const wrap = makeElement('div', `am-layer k-${L.kind}` + (isTop ? ' top' : ' under'));
      if (L.kind === 'modal' || L.kind === 'screen') wrap.append(makeElement('div', 'am-dim'));
      L.items = [];
      L.el = wrap;
      const ui = {
        item(element, onA, options = {}) {
          const index = L.items.length;
          element.classList.add('am-it');
          if (options.dis) element.classList.add('dis');
          L.items.push({ el: element, onA, dis: !!options.dis, why: options.why });
          element.addEventListener('pointerenter', (event) => {
            if (event.pointerType === 'mouse' && top() === L && L.sel !== index) setSelection(index);
          });
          element.addEventListener('click', (event) => {
            event.stopPropagation();
            if (top() !== L || (L.kind === 'modal' && performance.now() - L.at < 450)) return;
            setSelection(index);
            activate();
          }); // (a modal's buttons: not the tap that opened it, as the dim below)
          return element;
        },
        head(title, right) {
          // the title bar with a back button
          const header = makeElement('div', 'am-head'),
            backButton = makeElement('button', 'am-back');
          backButton.innerHTML =
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>';
          backButton.title = 'Back';
          backButton.onclick = (event) => {
            event.stopPropagation();
            if (top() === L) back();
          };
          header.append(backButton, makeElement('div', 'am-title', title));
          if (right) {
            const rightBox = makeElement('div', 'am-head-r');
            rightBox.append(...[].concat(right));
            header.append(rightBox);
          }
          return header;
        },
      };
      const panel = L.build(ui, isTop);
      wrap.append(panel);
      stage.append(wrap);
      // (not the tap that opened it: the click that closed "grew to Lv. N!" landed on the new card's dim and closed it at once, "the
      //  level-up popup closes instantly when I click the dialogue box", 2026-12-17)
      if (L.kind === 'modal')
        wrap.querySelector('.am-dim')?.addEventListener('click', () => {
          if (top() === L && performance.now() - L.at > 450) back();
        });
      L.sel = L.items.length ? clamp(L.sel, 0, L.items.length - 1) : 0;
      showSelection(L);
    }
    for (const scroller of stage.querySelectorAll('.am-layer.top :is(.am-body, .am-side, .am-modal > .am-list)')) scrollCue(scroller);
  }
  function showSelection(L) {
    L.items.forEach((item, i) => item.el.classList.toggle('sel', i === L.sel));
    const element = L.items[L.sel]?.el;
    if (element) element.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    L.onSel?.(L.sel);
  }
  function setSelection(i) {
    const L = top();
    if (!L || !L.items.length) return;
    L.sel = clamp(i, 0, L.items.length - 1);
    showSelection(L);
  }
  // presses the selected item; a disabled one shakes ('nope') and says why
  function activate() {
    const L = top(),
      item = L?.items[L.sel];
    if (!item) return;
    if (item.dis) {
      item.el.classList.remove('nope');
      void item.el.offsetWidth;
      item.el.classList.add('nope');
      if (item.why) say(item.why);
      return;
    }
    item.onA?.();
  }
  function back() {
    const L = top();
    if (!L) return;
    if (L.back) L.back();
    else pop(null);
  }
  // the arrows: the layer's onDir first, else the nearest item on screen that way (its distance along, plus 2.5 times the
  // distance across); in a layer with wrap, up from the top or down from the bottom goes round
  function moveSelection(dir) {
    const L = top();
    if (!L) return;
    if (L.onDir?.(dir)) return;
    const items = L.items;
    if (!items.length) return;
    const current = items[L.sel]?.el;
    if (!current) {
      setSelection(0);
      return;
    }
    const rect = current.getBoundingClientRect(),
      cx = rect.left + rect.width / 2,
      cy = rect.top + rect.height / 2;
    let bestIndex = -1,
      bestScore = Infinity;
    items.forEach((item, i) => {
      if (i === L.sel) return;
      const box = item.el.getBoundingClientRect(),
        x = box.left + box.width / 2 - cx,
        y = box.top + box.height / 2 - cy;
      const [along, across] = dir === 'up' ? [-y, x] : dir === 'down' ? [y, x] : dir === 'left' ? [-x, y] : [x, y];
      if (along < 4) return;
      const score = along + Math.abs(across) * 2.5;
      if (score < bestScore) {
        bestScore = score;
        bestIndex = i;
      }
    });
    if (bestIndex < 0 && L.wrap && (dir === 'up' || dir === 'down')) bestIndex = dir === 'down' ? 0 : items.length - 1;
    if (bestIndex >= 0) setSelection(bestIndex);
  }
  // a short message over the menu, hidden after ms or on a click
  function say(text, ms = 1800) {
    messageBox.textContent = text;
    messageBox.hidden = false;
    clearTimeout(messageTimer);
    messageTimer = setTimeout(hideMessage, ms);
  }
  function hideMessage() {
    clearTimeout(messageTimer);
    messageBox.hidden = true;
  }
  messageBox.addEventListener('click', hideMessage);

  // a key press from the overworld: the action bound to it (controls.js) moves, chooses or goes back. Returns true when the
  // menu used it (the run key too, so the player does not run behind the menu); a key with no code works by its name.
  function key(event) {
    if (root.hidden || !layers.length) return false;
    if (top()?.capture) {
      top().capture(event);
      return true;
    } // (Controls: the next key is the one to bind)
    if (event.ctrlKey || event.metaKey || event.altKey) return false;
    const actions = event.code ? CTL.actionsOf(event.code) : [],
      action =
        ['up', 'down', 'left', 'right', 'a', 'b'].find((candidate) => actions.includes(candidate)) ||
        (!event.code ? { Enter: 'a', ' ': 'a', Escape: 'b', Backspace: 'b' }[event.key] : null);
    if (!action) return actions.includes('run');
    event.preventDefault?.();
    if (!messageBox.hidden && (action === 'a' || action === 'b')) {
      hideMessage();
      return true;
    }
    if (action === 'a') {
      if (!event.repeat) activate();
    } else if (action === 'b') {
      if (!event.repeat) back();
    } else moveSelection(action);
    return true;
  }

  // ---------------------------------------------------------------- shared pieces
  // a small list of choices in a modal (Summary / Move / Cancel ...); resolves the chosen value or null
  function choices(title, options) {
    return modal({
      build(ui) {
        const panel = makeElement('div', 'am-panel am-modal am-small');
        if (title) panel.append(makeElement('div', 'am-mtitle', title));
        const list = makeElement('div', 'am-list');
        for (const option of options) {
          const row = makeElement('div', 'am-row am-choice' + (option.danger ? ' am-danger' : ''), option.label);
          list.append(ui.item(row, () => pop(option.value), { dis: option.dis, why: option.why }));
        }
        panel.append(list);
        return panel;
      },
      wrap: true,
      sel: Math.max(
        0,
        options.findIndex((option) => !option.dis),
      ), // (the first choice you can take: with a full party the box opened on a greyed Withdraw. Round 4)
    });
  }
  // how many (toss, buy): resolves n or null
  function quantity({ title, max, price = 0, note }) {
    let n = 1;
    return modal({
      build(ui) {
        const panel = makeElement('div', 'am-panel am-modal am-qty'),
          L = this;
        panel.append(makeElement('div', 'am-mtitle', title));
        const row = makeElement('div', 'am-qrow'),
          minus = makeElement('button', 'am-qbtn', '−'),
          plus = makeElement('button', 'am-qbtn', '+'),
          amount = makeElement('div', 'am-qval');
        const total = makeElement('div', 'am-qtot');
        const show = () => {
          amount.textContent = '× ' + n;
          total.textContent = price ? `Total ${money(n * price)}` : `of ${max}`;
        };
        L.bump = (delta) => {
          n = clamp(n + delta, 1, max);
          show();
        };
        minus.onclick = (event) => {
          event.stopPropagation();
          L.bump(-1);
        };
        plus.onclick = (event) => {
          event.stopPropagation();
          L.bump(1);
        };
        row.append(minus, amount, plus);
        panel.append(row, total);
        show();
        if (note) panel.append(makeElement('div', 'am-qnote', note));
        const buttons = makeElement('div', 'am-btns');
        buttons.append(
          ui.item(makeElement('div', 'am-btn am-ok', 'Confirm'), () => pop(n)),
          ui.item(makeElement('div', 'am-btn', 'Cancel'), () => pop(null)),
        );
        panel.append(buttons);
        return panel;
      },
      onDir(dir) {
        this.bump(dir === 'up' ? 1 : dir === 'down' ? -1 : dir === 'right' ? 10 : -10);
        return true;
      },
    });
  }
  // one party row (the party screen, chooseMon, the box's party pane)
  function monRow(mon, className = 'am-pc') {
    const row = makeElement('div', className),
      hpFraction = clamp(mon.hp ?? 1, 0, 1),
      hpMax = maxHp(mon);
    if (!isHealthy(mon)) row.classList.add('fnt');
    row.append(monPic(mon.key, 'am-pic-row', false, !!mon.shiny));
    const info = makeElement('div', 'am-pc-t');
    const line1 = makeElement('div', 'am-l1');
    line1.append(makeElement('b', 'am-nm', monName(mon)));
    if (mon.shiny) line1.append(makeElement('span', 'am-shiny', '✨'));
    line1.append(makeElement('span', 'am-lv', `Lv. ${mon.level || 1}`));
    if (mon.item) {
      const heldPic = itemPic(mon.item, ITEMS()[mon.item]);
      heldPic.className = 'am-held';
      heldPic.title = itemName(mon.item);
      line1.append(heldPic);
    } // (what it holds)
    const line2 = makeElement('div', 'am-l2');
    line2.append(typeChips(roster[mon.key]?.types));
    line2.append(
      makeElement(
        'span',
        'am-hpn',
        !isHealthy(mon) ? 'FNT' : hpMax ? `${Math.max(1, Math.ceil(hpFraction * hpMax))}/${hpMax}` : `${Math.round(hpFraction * 100)}%`,
      ),
    );
    const line3 = makeElement('div', 'am-l3');
    line3.append(makeElement('span', 'am-hpl', 'HP'), hpBar(hpFraction));
    info.append(line1, line2, line3);
    row.append(info);
    return row;
  }

  // ---------------------------------------------------------------- main menu
  function mainMenu() {
    return {
      kind: 'side',
      wrap: true,
      build(ui) {
        const save = currentSave(),
          panel = makeElement('div', 'am-panel am-side');
        const header = makeElement('div', 'am-side-head');
        header.append(makeElement('b', null, save.name || 'Trainer'), makeElement('span', 'am-money', money(save.money)));
        panel.append(header);
        const rows = [
          ['party', 'Pokémon', () => push(partyScreen())],
          ['dex', 'Pokédex', () => push(dexScreen())],
          ['bag', 'Bag', () => push(bagScreen())],
          ...(onField && (save.party || []).length
            ? [
                [
                  'heal',
                  'Heal party',
                  () => {
                    close();
                    onField('healparty');
                  },
                ],
              ]
            : []), // (Sondre 2026-12-16: heal anywhere, free, as a Pokémon Center does; never in a battle, where this menu is not open)
          ...(save.bag?.townmap > 0 && onField
            ? [
                [
                  'map',
                  'Town Map',
                  () => {
                    close();
                    onField('townmap');
                  },
                ],
              ]
            : []),
          ...(save.bag?.dexnav > 0 && dexnav ? [['dexnav', 'DexNav', () => push(dexnavScreen())]] : []), // (the DexNav, once Prof. Alden has given it: 10 caught)   // (the map in the main menu, once Mom has given it: the blind visual review, 2026-12-06)
          ...(journey ? [['journey', 'Journey', () => push(journeyScreen())]] : []), // (what is next, and the whole road)
          ['card', 'Trainer card', () => push(cardScreen())],
          ['options', 'Options', () => push(optionsScreen())],
          ...(onBug
            ? [
                [
                  'bug',
                  'Report a bug',
                  () => {
                    close();
                    onBug();
                  },
                ],
              ]
            : []),
          ['close', 'Close', () => close()],
        ]; // (Report a bug: Sondre 2026-11-30, the playtest's reports into Discord)
        for (const [icon, label, onChoose] of rows) {
          if (icon === 'party' && !(save.party || []).length) continue;
          const row = makeElement('div', 'am-row am-mrow');
          row.innerHTML = `<i>${iconSvg(icon)}</i>`;
          row.append(makeElement('span', null, label));
          panel.append(ui.item(row, onChoose));
        }
        return panel;
      },
    };
  }

  // ---------------------------------------------------------------- party
  function partyScreen() {
    let swapFrom = null;
    const L = {
      kind: 'screen',
      build(ui) {
        const team = party(),
          panel = makeElement('div', 'am-panel am-screen am-fit');
        panel.append(ui.head('Pokémon', makeElement('span', 'am-dim-t', `${team.length}/${PARTY_MAX}`)));
        const body = makeElement('div', 'am-body'),
          list = makeElement('div', 'am-party');
        team.forEach((mon, i) => {
          const row = monRow(mon);
          if (i === 0) row.append(makeElement('span', 'am-lead', 'LEAD'));
          if (swapFrom === i) row.classList.add('swap');
          list.append(ui.item(row, () => pick(i)));
        });
        if (!team.length) list.append(makeElement('div', 'am-empty', 'No Pokémon yet.'));
        body.append(list);
        panel.append(body);
        // (where the box is: 6 players could not find how to change their party, 2026-12-15..18)
        panel.append(
          makeElement(
            'div',
            'am-foot',
            swapFrom != null
              ? `Move ${monName(team[swapFrom])} to where?`
              : `Choose a Pokémon.${((s) => ((s.box || []).length || team.length >= PARTY_MAX ? ' To swap with your box, use the PC in any Pokémon Center.' : ''))(currentSave())}`,
          ),
        );
        return panel;
      },
      back() {
        if (swapFrom != null) {
          swapFrom = null;
          render();
        } else pop();
      },
    };
    async function pick(i) {
      const team = party();
      if (swapFrom != null) {
        const from = swapFrom;
        swapFrom = null;
        if (from !== i) {
          const order = team.slice();
          [order[from], order[i]] = [order[i], order[from]];
          override = { party: order };
          send?.({ t: 'advParty', order: order.map((mon) => mon.id) });
        }
        render();
        return;
      }
      const choice = await choices(monName(team[i]), [
        { label: 'Summary', value: 'sum' },
        { label: 'Item', value: 'item' },
        { label: 'Move', value: 'move', dis: team.length < 2, why: 'There is nothing to swap with.' },
        { label: 'Cancel', value: null },
      ]);
      if (choice === 'sum') push(summaryScreen(() => party(), team[i].id));
      else if (choice === 'item') heldItemMenu(team[i]);
      else if (choice === 'move') {
        swapFrom = i;
        render();
      }
    }
    return L;
  }

  // ---------------------------------------------------------------- summary
  function summaryScreen(list, id) {
    let moveFrom = null; // (the move order: tap a move, then the one to swap it with. Sondre 2026-12-18, forum)
    const L = {
      kind: 'screen',
      build(ui) {
        const mons = list();
        let i = mons.findIndex((candidate) => candidate.id === id);
        if (i < 0) {
          i = 0;
          id = mons[0]?.id;
        }
        const mon = mons[i],
          panel = makeElement('div', 'am-panel am-screen am-fit');
        if (!mon) {
          panel.append(ui.head('Summary'), makeElement('div', 'am-empty', 'Gone.'));
          return panel;
        }
        const species = roster[mon.key],
          level = mon.level || 1;
        const nav = [];
        if (mons.length > 1) {
          const prevButton = makeElement('button', 'am-nav', '◀'),
            nextButton = makeElement('button', 'am-nav', '▶');
          prevButton.onclick = (event) => {
            event.stopPropagation();
            L.onDir('left');
          };
          nextButton.onclick = (event) => {
            event.stopPropagation();
            L.onDir('right');
          };
          nav.push(prevButton, makeElement('span', 'am-dim-t', `${i + 1}/${mons.length}`), nextButton);
        }
        panel.append(ui.head('Summary', nav));
        const body = makeElement('div', 'am-body am-sum');
        // the Pokémon
        const monCard = makeElement('div', 'am-card am-sum-a' + (isHealthy(mon) ? '' : ' fnt')); // (a fainted one is grey on its summary too, as in the party list. Round 4)
        const stagePic = makeElement('div', 'am-sum-stage');
        stagePic.append(monPic(mon.key, 'am-pic-big', false, !!mon.shiny));
        if (mon.shiny) stagePic.append(makeElement('span', 'am-shiny big', '✨'));
        monCard.append(stagePic);
        const nameRow = makeElement('div', 'am-sum-name');
        nameRow.append(makeElement('b', null, monName(mon)), makeElement('span', 'am-lv', `Lv. ${level}`));
        monCard.append(nameRow);
        if (mon.nick) monCard.append(makeElement('div', 'am-sub', nameOf(mon.key)));
        monCard.append(typeChips(species?.types));
        const hpRow = makeElement('div', 'am-sum-hp'),
          hpMax = maxHp(mon),
          hpFraction = clamp(mon.hp ?? 1, 0, 1);
        hpRow.append(
          makeElement('span', 'am-hpl', 'HP'),
          hpBar(hpFraction),
          makeElement(
            'span',
            'am-hpn',
            !isHealthy(mon) ? 'FNT' : hpMax ? `${Math.max(1, Math.ceil(hpFraction * hpMax))}/${hpMax}` : `${Math.round(hpFraction * 100)}%`,
          ),
        );
        monCard.append(hpRow);
        const xp = xpBar(mon),
          xpRow = makeElement('div', 'am-sum-xp');
        xpRow.append(makeElement('span', 'am-hpl', 'XP'), xp.el);
        monCard.append(xpRow);
        monCard.append(
          makeElement('div', 'am-sub', level >= 100 ? 'Max level' : `${xp.need.toLocaleString('en-US')} XP to Lv. ${level + 1}`),
        );
        const facts = makeElement('dl', 'am-facts');
        const fact = (label, value) => {
          facts.append(makeElement('dt', null, label), makeElement('dd', null, value));
        };
        fact('Ball', mon.ball ? itemName(mon.ball) : '—');
        fact('Held item', mon.item ? itemName(mon.item) : 'None');
        if (mon.gmax) fact('G-Max', 'Has the G-Max Factor');
        fact('Met at', placeName(mon.caughtAt));
        if (species?.ability) fact('Ability', species.ability);
        if (species?.dex) fact('Dex no.', String(species.dex).replace(/^0+(?=\d{3})/, ''));
        monCard.append(facts);
        // stats
        const statsCard = makeElement('div', 'am-card am-sum-b');
        statsCard.append(makeElement('div', 'am-ctitle', 'Stats'));
        for (const [stat, label] of STATS) {
          const base = species?.stats?.[stat],
            value = base ? statAt(stat, base, level) : null,
            row = makeElement('div', 'am-stat');
          const bar = makeElement('div', 'am-sbar'),
            fill = makeElement('i');
          fill.style.width = base ? clamp((base / 180) * 100, 4, 100) + '%' : '0';
          bar.append(fill);
          row.append(makeElement('span', null, label), makeElement('b', null, value ?? '?'), bar);
          statsCard.append(row);
        }
        // moves
        const movesCard = makeElement('div', 'am-card am-sum-c');
        movesCard.append(makeElement('div', 'am-ctitle', 'Moves'));
        (mon.moves || []).forEach((moveId, k) => {
          const move = moveOf(moveId),
            moveCard = makeElement('div', 'am-move' + (moveFrom === k ? ' swap' : ''));
          moveCard.style.setProperty('--tc', TYPE_COLORS[move.type] || '#666');
          const titleRow = makeElement('div', 'am-mv-t');
          titleRow.append(makeElement('b', null, move.name), typeChip(move.type));
          const meta = makeElement(
            'div',
            'am-mv-m',
            `${MOVE_CATEGORIES[move.cat] || '—'} · ${move.power ? 'Power ' + move.power : 'No damage'}${cooldownText(move, ' · Cooldown ')}`,
          );
          moveCard.append(titleRow, meta);
          if (move.desc) moveCard.append(makeElement('div', 'am-mv-d', move.desc));
          movesCard.append(mon.moves.length > 1 ? ui.item(moveCard, () => swapMove(mon, k)) : moveCard);
        });
        if (!(mon.moves || []).length) movesCard.append(makeElement('div', 'am-sub', 'No moves.'));
        else if (mon.moves.length > 1)
          movesCard.append(
            makeElement(
              'div',
              'am-sub',
              moveFrom != null
                ? `Swap ${moveOf(mon.moves[moveFrom]).name} with which move?`
                : 'Choose a move, then another, to swap their places.',
            ),
          );
        body.append(monCard, statsCard, movesCard);
        panel.append(body);
        return panel;
      },
      onDir(dir) {
        if (dir === 'up' || dir === 'down') {
          if (L.items?.length) return false;
          const scroller = L.el?.querySelector('.am-body');
          if (scroller) scroller.scrollBy({ top: dir === 'down' ? 120 : -120 });
          return true;
        } // (with moves to choose: up and down pick a move)
        const mons = list();
        if (mons.length < 2) return true;
        const i = mons.findIndex((candidate) => candidate.id === id);
        moveFrom = null;
        id = mons[(i + (dir === 'right' ? 1 : -1) + mons.length) % mons.length].id;
        render();
        return true;
      },
      back() {
        if (moveFrom != null) {
          moveFrom = null;
          render();
        } else pop();
      },
    };
    function swapMove(m, k) {
      if (moveFrom == null) {
        moveFrom = k;
        render();
        return;
      }
      const a = moveFrom;
      moveFrom = null;
      if (a !== k) {
        const order = m.moves.slice();
        [order[a], order[k]] = [order[k], order[a]];
        const s = currentSave(),
          put = (arr) => (arr || []).map((p) => (p.id === m.id ? { ...p, moves: order } : p)); // (shown at once; the server's save follows)
        override = { ...(override || {}), party: put(s.party), box: put(s.box) };
        send?.({ t: 'advMoves', id: m.id, order });
      }
      render();
    }
    return L;
  }

  // ---------------------------------------------------------------- bag
  function bagScreen() {
    // (opens on the first pocket with something in it: berries and potions sit in Medicine, and an empty Items pocket read as
    //  "my items are gone", Discord 2026-12-16 "Not showing stuff in bag")
    const hasItems = (i) => Object.entries(currentSave().bag || {}).some(([id, count]) => count > 0 && POCKETS[i].has(ITEMS()[id]?.kind));
    let pocket = [0, 2, ...POCKETS.keys()].find(hasItems) ?? 0; // (Items, then Medicine, then the rest)
    const entries = () => {
      const bag = currentSave().bag || {},
        items = ITEMS();
      return Object.entries(bag)
        .filter(([id, count]) => count > 0 && POCKETS[pocket].has(items[id]?.kind))
        .map(([id, count]) => ({
          id,
          n: count,
          it:
            id === 'rarecandy' && hasLevelCap()
              ? {
                  ...items[id],
                  desc: `Takes a Pokémon straight to the level cap (Lv. ${currentSave().levelCap}). It never runs out in a Nuzlocke.`,
                }
              : items[id] || {},
        }));
    };
    const L = {
      kind: 'screen',
      build(ui) {
        const panel = makeElement('div', 'am-panel am-screen');
        panel.append(ui.head('Bag', makeElement('span', 'am-money', money(currentSave().money))));
        const tabs = makeElement('div', 'am-tabs');
        POCKETS.forEach((pocketDef, i) => {
          const tab = makeElement('button', 'am-tab' + (i === pocket ? ' on' : ''), pocketDef.name);
          tab.onclick = (event) => {
            event.stopPropagation();
            pocket = i;
            L.sel = 0;
            render();
          };
          tabs.append(tab);
        });
        panel.append(tabs);
        const body = makeElement('div', 'am-body'),
          list = makeElement('div', 'am-list am-items'),
          shown = entries();
        for (const entry of shown) {
          const row = makeElement('div', 'am-row am-irow');
          row.append(itemPic(entry.id, entry.it), makeElement('span', 'am-iname', entry.it.name || pretty(entry.id)));
          if (entry.it.kind !== 'key')
            row.append(makeElement('span', 'am-icount', entry.id === 'rarecandy' && hasLevelCap() ? '× ∞' : '× ' + entry.n));
          list.append(ui.item(row, () => itemMenu(entry)));
        }
        if (!shown.length) list.append(makeElement('div', 'am-empty', 'Nothing in this pocket.'));
        const detail = makeElement('div', 'am-idet');
        body.append(list, detail);
        panel.append(body); // (the chosen item large, with its name and what it does, in the third of the panel that stood empty. Round 4)
        const foot = makeElement('div', 'am-foot am-desc');
        panel.append(foot);
        L.onSel = (i) => {
          const entry = shown[i];
          foot.textContent = entry ? entry.it.desc || itemName(entry.id) : '◀ ▶ switch pockets';
          detail.replaceChildren();
          if (entry) {
            const bigPic = itemCanvas(entry.id, entry.it);
            bigPic.className = 'am-ipic-big';
            detail.append(bigPic, makeElement('b', 'am-idet-n', entry.it.name || pretty(entry.id)));
            if (entry.it.kind !== 'key')
              detail.append(
                makeElement('span', 'am-idet-c', entry.id === 'rarecandy' && hasLevelCap() ? 'In the bag: ∞' : `In the bag: ${entry.n}`),
              );
            detail.append(makeElement('p', 'am-idet-d', entry.it.desc || ''));
          }
        };
        return panel;
      },
      onDir(dir) {
        if (dir === 'left' || dir === 'right') {
          pocket = (pocket + (dir === 'right' ? 1 : -1) + POCKETS.length) % POCKETS.length;
          L.sel = 0;
          render();
          return true;
        }
        return false;
      },
    };
    async function itemMenu(entry) {
      // (status heals cure in battle: outside, Pokémon carry no status here)
      const isUsable =
        entry.it.kind === 'heal' ||
        entry.it.kind === 'evo' ||
        FIELD.has(entry.id) ||
        entry.id === 'rarecandy' ||
        (entry.id === 'dexnav' && !!dexnav);
      const options = [];
      if (isUsable || entry.it.kind === 'ball') options.push({ label: 'Use', value: 'use' }); // (a ball: Use says how catching works. Discord 2026-12-01, "cant use pokeball": with only Toss on offer it looked broken)
      if (entry.it.kind === 'tm') options.push({ label: 'Teach', value: 'teach' });
      if (entry.it.hold) options.push({ label: 'Give', value: 'give' }); // (to hold)
      if (entry.it.kind !== 'key' && !(entry.id === 'rarecandy' && hasLevelCap()))
        options.push({ label: 'Toss', value: 'toss', danger: true });
      options.push({ label: 'Cancel', value: null });
      const choice = await choices(entry.it.name || pretty(entry.id), options);
      if (choice === 'use' && entry.it.kind === 'ball') say(BALL_HOWTO, 7000);
      else if (choice === 'use') useItem(entry.id);
      else if (choice === 'teach') teachTM(entry.id);
      else if (choice === 'give') {
        const mon = await chooseMon(
          `Give the ${entry.it.name || pretty(entry.id)} to which Pokémon?`,
          (candidate) => !whyCannotHold(candidate.key, entry.id) && candidate.item !== entry.id,
        );
        if (mon) giveHeld(mon, entry.id);
      } else if (choice === 'toss') {
        const count = entry.n > 1 ? await quantity({ title: `Toss ${entry.it.name || pretty(entry.id)}: how many?`, max: entry.n }) : 1;
        if (!count) return;
        if (
          entry.n === 1 &&
          (await choices(`Throw away ${entry.it.name || pretty(entry.id)}?`, [
            { label: 'Yes', value: 'y' },
            { label: 'No', value: null },
          ])) !== 'y'
        )
          return;
        send?.({ t: 'advToss', item: entry.id, n: count });
        say(`Threw away ${count > 1 ? count + ' × ' : ''}${entry.it.name || pretty(entry.id)}.`);
      }
    }
    return L;
  }
  // ---------------------------------------------------------------- held items (server/adventure.mjs advHold; the same rules)
  const PARADOX_ABILITIES = new Set(['Protosynthesis', 'Quark Drive']);
  // why a species cannot hold an item, or null when it can
  function whyCannotHold(speciesKey, id) {
    const hold = ITEMS()[id]?.hold,
      species = roster[speciesKey];
    if (!hold) return "That can't be held.";
    const item = ITEMS()[id]; // (a Mega Stone: its own species only; server megaWhy)
    if (item.mega)
      return item.mega !== speciesKey
        ? `Only ${nameOf(item.mega)} can hold the ${item.name}.`
        : !(item.form === 'alt' ? species?.altMega : species?.mega)
          ? `${nameOf(speciesKey)} can't Mega Evolve here.`
          : null;
    if (hold === 'lightball') return /^pikachu/.test(speciesKey) ? null : 'Only Pikachu can use the Light Ball.'; // (server holdWhy: Pikachu holds anything here)
    if (species?.item && !/^pikachu/.test(speciesKey)) return `${nameOf(speciesKey)} already holds its ${species.item}.`;
    if (hold === 'eviolite' && !(world.EVOLVE?.[speciesKey]?.to || world.STONES?.[speciesKey]))
      return `${nameOf(speciesKey)} can't evolve any further, so Eviolite would do nothing.`;
    if (hold === 'boosterenergy' && !PARADOX_ABILITIES.has(species?.ability)) return 'Only a paradox Pokémon can use Booster Energy.';
    return null;
  }
  function giveHeld(mon, id) {
    const reason = whyCannotHold(mon.key, id);
    if (reason) {
      say(reason);
      return;
    }
    send?.({ t: 'advHold', id: mon.id, item: id });
    say(
      mon.item
        ? `${monName(mon)} now holds the ${itemName(id)}. The ${itemName(mon.item)} went back to the Bag.`
        : `${monName(mon)} now holds the ${itemName(id)}.`,
    );
  }
  async function heldItemMenu(mon) {
    const items = ITEMS(),
      bag = currentSave().bag || {},
      holdable = Object.keys(bag).filter((id) => bag[id] > 0 && items[id]?.hold && id !== mon.item);
    const choice = await choices(
      mon.item ? `${monName(mon)} holds the ${itemName(mon.item)}.` : `${monName(mon)} isn't holding anything.`,
      [
        ...(mon.item ? [{ label: 'Take', value: 'take' }] : []),
        {
          label: mon.item ? 'Swap' : 'Give',
          value: 'give',
          dis: !holdable.length,
          why: 'You have nothing it could hold. Marts in the later towns sell held items.',
        },
        { label: 'Cancel', value: null },
      ],
    );
    if (choice === 'take') {
      send?.({ t: 'advHold', id: mon.id, item: null });
      say(`Took the ${itemName(mon.item)} from ${monName(mon)}.`);
    } else if (choice === 'give') {
      const chosen = await choices('Give which item?', [
        ...holdable.map((id) => ({
          label: `${itemName(id)} × ${bag[id]}`,
          value: id,
          dis: !!whyCannotHold(mon.key, id),
          why: whyCannotHold(mon.key, id),
        })),
        { label: 'Cancel', value: null },
      ]);
      if (chosen) giveHeld(mon, chosen);
    }
  }
  const BALL_HOWTO =
    'Balls are thrown in battle. Walk into a wild Pokémon, or through tall grass, to start one, then press the Ball button. The lower its HP, the easier the catch.';
  // which party Pokémon an item can be used on
  const hasLevelCap = () => !!currentSave().levelCap; // (a Nuzlocke under the level cap: the server sends the cap's level, and its Rare Candy never runs out)
  // used on the map, not on a Pokémon (ow.js useField; a rod fishes in the water you face, Discord 2026-12-15 "Old Rod not working")
  const FIELD = new Set(['repel', 'superrepel', 'maxrepel', 'escaperope', 'townmap', 'bicycle', 'oldrod', 'goodrod', 'superrod']);
  function itemFits(id) {
    const item = ITEMS()[id] || {},
      isRevive = !!item.revive || /revive/i.test(id);
    if (isRevive) return (mon) => !isHealthy(mon);
    if (item.kind === 'heal' && item.heal) return (mon) => isHealthy(mon) && (mon.hp ?? 1) < 1;
    if (item.kind === 'evo') return (mon) => isHealthy(mon) && !!world.STONES?.[mon.key]?.[id] && !!roster[world.STONES[mon.key][id]];
    if (id === 'rarecandy') return (mon) => isHealthy(mon) && (mon.level || 1) < (hasLevelCap() ? currentSave().levelCap : 100);
    if (item.gmaxSoup) return (mon) => !!GMAX[mon.key] && !mon.gmax; // (Max Soup: a species that can Gigantamax, once)
    return (mon) => isHealthy(mon);
  }
  async function useItem(id) {
    const label = itemName(id);
    if (id === 'dexnav' && dexnav) {
      push(dexnavScreen());
      return;
    } // (the DexNav from the Bag: its screen)
    if (FIELD.has(id)) {
      const result = onField ? await onField(id) : null;
      if (result === 'close') close();
      else if (typeof result === 'string') say(result);
      return;
    }
    if (ITEMS()[id]?.kind === 'evo' && !party().some(itemFits(id))) {
      // (and which stones your own would react to: "Eevee + Water Stone: No Pokémon would react", 4 reports 2026-12-15..18. Vaporeon, Flareon, Leafeon, Glaceon are not in Asterra; Eevee takes the Thunder, Dawn, Dusk and Shiny Stones)
      const st = party()
        .filter((m) => isHealthy(m) && world.STONES?.[m.key])
        .map((m) => [m, Object.keys(world.STONES[m.key]).filter((k) => roster[world.STONES[m.key][k]])])
        .filter(([, ks]) => ks.length)[0];
      say(
        st
          ? `None of your Pokémon would react to the ${label}. ${monName(st[0])} would react to ${st[1].length > 1 ? 'a ' + st[1].slice(0, -1).map(itemName).join(', a ') + ' or a ' + itemName(st[1][st[1].length - 1]) : 'a ' + itemName(st[1][0])}.`
          : `None of your Pokémon would react to the ${label}.`,
      );
      return;
    }
    if (ITEMS()[id]?.gmaxSoup && !party().some(itemFits(id))) {
      say('None of your Pokémon can Gigantamax, or they all have the G-Max Factor already.');
      return;
    }
    const mon = await chooseMon(`Use ${label} on which Pokémon?`, itemFits(id));
    if (!mon) return;
    send?.({ t: 'advUseItem', item: id, id: mon.id });
    if (ITEMS()[id]?.kind === 'evo' || id === 'rarecandy') close();
    else if (ITEMS()[id]?.gmaxSoup) say(`${monName(mon)} drank the ${label}! It has the G-Max Factor now.`);
    else say(`Used ${label} on ${monName(mon)}.`); // (the level or the evolution is told on the map)
  }
  // a TM: its move, to a Pokémon that can learn it; with four moves known, one is forgotten
  async function teachTM(id) {
    const item = ITEMS()[id] || {},
      move = moveOf(item.move),
      moveName = String(item.move || '').split(':')[1]; // (by name: each species has its own version of a move)
    const canLearn = (mon) =>
      isHealthy(mon) &&
      !!roster[mon.key]?.pool?.some((poolMove) => poolMove.id === item.move || poolMove.name === moveName) &&
      !(mon.moves || []).some((known) => known === item.move || String(known).split(':')[1] === moveName);
    if (!party().some(canLearn)) {
      say(`None of your Pokémon can learn ${move.name}.`);
      return;
    }
    const mon = await chooseMon(`Teach ${move.name} to which Pokémon?`, canLearn);
    if (!mon) return;
    let forget = null;
    if ((mon.moves || []).length >= 4) {
      forget = await choices(`${monName(mon)} knows four moves. Forget which one for ${move.name}?`, [
        ...mon.moves.map((known, i) => ({ label: moveOf(known).name, value: i })),
        { label: 'Cancel', value: null },
      ]);
      if (forget == null) return;
    }
    send?.({ t: 'advTM', item: id, id: mon.id, forget });
    // (said once the save shows it, as the tutors: the menu said "learned" before the server had answered, and also when it refused, 2026-12-18)
    const knows = () =>
      (currentSave().party || []).find((p) => p.id === mon.id)?.moves?.some((x) => x === item.move || String(x).split(':')[1] === moveName);
    for (let t = 0; t < 30 && !knows(); t++) await new Promise((r) => setTimeout(r, 100));
    say(knows() ? `${monName(mon)} learned ${move.name}!` : `${monName(mon)} didn't learn ${move.name}. Its moves are as they were.`);
  }

  // ---------------------------------------------------------------- Pokédex
  function dexScreen() {
    // (search: a name typed in the title bar; filter: all, caught, seen only, not yet seen. A Pokémon not yet seen never shows its
    //  name, so a search only finds what the player has met.)
    let query = '',
      filterIndex = 0;
    const FILTERS = ['All', 'Caught', 'Seen', 'Not seen'];
    const L = {
      kind: 'screen',
      build(ui) {
        const save = currentSave(),
          seen = save.dex?.seen || {},
          caught = save.dex?.caught || {};
        let order =
          Array.isArray(world.DEX) && world.DEX.length
            ? world.DEX.slice()
            : [...new Set([...Object.keys(seen), ...Object.keys(caught)])].sort(
                (a, b) => (+roster[a]?.num || 9999) - (+roster[b]?.num || 9999),
              );
        const seenCount = new Set([...Object.keys(seen), ...Object.keys(caught)]).size,
          caughtCount = Object.keys(caught).length;
        const panel = makeElement('div', 'am-panel am-screen');
        const counts = makeElement('div', 'am-dexcount');
        counts.innerHTML = `<span>Seen <b>${seenCount}</b></span><span>Caught <b>${caughtCount}</b>${dexTotal() ? ` of ${dexTotal()}` : ''}</span>`; // (the total: the holes show)
        const search = makeElement('input', 'am-search');
        search.type = 'search';
        search.placeholder = 'Search';
        search.value = query;
        search.maxLength = 16;
        search.setAttribute('aria-label', 'Search the Pokédex');
        search.autocomplete = 'off';
        search.spellcheck = false;
        // (while a name is typed the cells are only hidden, so the field keeps the keys and a phone keeps its keyboard up; when the
        //  typing ends the page is drawn again, and the arrows walk what is left)
        const builtQuery = query,
          cells = [];
        const applySearch = () => {
          const typed = query.trim().toLowerCase();
          for (const [cell, name] of cells) cell.hidden = !!typed && (!name || !name.includes(typed));
          const first = cells.findIndex(([cell]) => !cell.hidden);
          if (first >= 0 && cells[L.sel]?.[0].hidden !== false) {
            L.sel = first;
            L.items.forEach((item, i) => item.el.classList.toggle('sel', i === first));
            L.onSel?.(first);
          } else if (first < 0) foot.textContent = '';
        }; // (the mark and the foot follow what is found: the foot used to go on naming Bulbasaur)
        search.addEventListener('keydown', (event) => {
          event.stopPropagation();
          if (event.key === 'Enter' || event.key === 'Escape') {
            event.preventDefault();
            search.blur();
          }
        });
        search.addEventListener('input', () => {
          query = search.value;
          applySearch();
        });
        search.addEventListener('click', (event) => event.stopPropagation());
        search.addEventListener('blur', () => {
          if (search.isConnected && query !== builtQuery && top() === L) {
            L.sel = 0;
            render();
          }
        });
        const filterButton = makeElement('button', 'am-dexfilt' + (filterIndex ? ' on' : ''), FILTERS[filterIndex]);
        filterButton.title = 'Filter';
        filterButton.onclick = (event) => {
          event.stopPropagation();
          filterIndex = (filterIndex + 1) % FILTERS.length;
          L.sel = 0;
          render();
        };
        panel.append(ui.head('Pokédex', [search, filterButton, counts]));
        const body = makeElement('div', 'am-body'),
          grid = makeElement('div', 'am-dex'),
          term = query.trim().toLowerCase(),
          shown = [];
        order.forEach((key, i) => {
          const status = caught[key] ? 'caught' : seen[key] ? 'seen' : 'none';
          if (
            (filterIndex === 1 && status !== 'caught') ||
            (filterIndex === 2 && status !== 'seen') ||
            (filterIndex === 3 && status !== 'none') ||
            (term && (status === 'none' || !nameOf(key).toLowerCase().includes(term)))
          )
            return;
          shown.push([key, i]);
          const cell = makeElement('div', 'am-dc ' + status);
          cells.push([cell, status === 'none' ? '' : nameOf(key).toLowerCase()]);
          cell.append(makeElement('span', 'am-dno', String(i + 1).padStart(3, '0')));
          if (status === 'none') {
            const mystery = makeElement('div', 'am-pic am-pic-dex');
            mystery.append(makeElement('span', 'am-q', '?'));
            cell.append(mystery, makeElement('span', 'am-dnm', '???'));
          } else {
            cell.append(monPic(key, 'am-pic-dex', status === 'seen'), makeElement('span', 'am-dnm', nameOf(key)));
            if (status === 'caught') cell.append(makeElement('span', 'am-ball'));
          }
          grid.append(
            ui.item(
              cell,
              () => {
                if (status !== 'none') dexEntry(key, i + 1, status === 'caught');
              },
              { dis: status === 'none' },
            ),
          );
        });
        if (!order.length) grid.append(makeElement('div', 'am-empty', 'No Pokémon seen yet.'));
        else if (!shown.length)
          grid.append(makeElement('div', 'am-empty', term ? `No Pokémon you have met is called "${query.trim()}".` : 'Nothing here.'));
        body.append(grid);
        panel.append(body);
        const foot = makeElement('div', 'am-foot');
        panel.append(foot);
        // (scrolled by wheel or finger: the mark comes along to the first Pokémon still in view, so the foot never names one off screen)
        let scrollTimer = 0;
        body.addEventListener(
          'scroll',
          () => {
            clearTimeout(scrollTimer);
            scrollTimer = setTimeout(() => {
              if (top() !== L || !body.isConnected) return;
              const bodyRect = body.getBoundingClientRect(),
                isVisible = (element) => {
                  const rect = element.getBoundingClientRect();
                  return rect.bottom > bodyRect.top + 8 && rect.top < bodyRect.bottom - 8;
                };
              if (L.items[L.sel] && isVisible(L.items[L.sel].el)) return;
              const first = L.items.findIndex((item) => !item.el.hidden && item.el.getBoundingClientRect().top >= bodyRect.top - 2);
              if (first >= 0) {
                L.sel = first;
                L.items.forEach((item, i) => item.el.classList.toggle('sel', i === first));
                L.onSel?.(first);
              }
            }, 120);
          },
          { passive: true },
        );
        L.onSel = (selected) => {
          const [speciesKey, i] = shown[selected] || [];
          foot.textContent = !speciesKey
            ? ''
            : caught[speciesKey]
              ? `No. ${String(i + 1).padStart(3, '0')}  ${nameOf(speciesKey)} — caught`
              : seen[speciesKey]
                ? `No. ${String(i + 1).padStart(3, '0')}  ${nameOf(speciesKey)} — seen`
                : `No. ${String(i + 1).padStart(3, '0')}  ???`;
        };
        return panel;
      },
    };
    return L;
  }
  // the entries' words (web/adventure/dexentries.js, original text) load on first use; where a species lives comes from AREAS
  let dexEntries = null;
  const dexEntriesLoading = import('/adventure/dexentries.js')
    .then((entriesModule) => {
      dexEntries = entriesModule.DEX_ENTRIES || {};
    })
    .catch(() => {
      dexEntries = {};
    });
  const KIND_WORD = { grass: 'grass', surf: 'water', cave: 'cave', sky: 'clouds', dive: 'deep water', mons: 'wild' };
  // where a species lives: each area and kind of ground whose wild list has it (the post-game lists once Calder is beaten)
  function habitatOf(key) {
    const places = [];
    for (const [id, area] of Object.entries(world.AREAS || {}))
      for (const kind of Object.keys(KIND_WORD))
        if (
          [...(area[kind] || []), ...(currentSave().beaten?.champion_calder ? area.post?.[kind] || [] : [])].some(
            (entry) => entry.key === key,
          )
        )
          places.push(`${area.name?.replace(/ ".*"$/, '') || pretty(id)} (${KIND_WORD[kind]})`);
    return [...new Set(places)];
  }
  // a species' Pokédex page in a modal; one only seen shows a silhouette, no types and no entry text
  async function dexEntry(key, number, isCaught) {
    if (!dexEntries) await dexEntriesLoading;
    const species = roster[key],
      entry = dexEntries?.[key],
      where = habitatOf(key);
    return modal({
      build(ui) {
        const panel = makeElement('div', 'am-panel am-modal am-dexentry');
        const topRow = makeElement('div', 'am-de-top');
        topRow.append(monPic(key, 'am-pic-big', !isCaught));
        const info = makeElement('div', 'am-de-t');
        info.append(
          makeElement('div', 'am-dno big', 'No. ' + String(number).padStart(3, '0')),
          makeElement('b', 'am-de-name', nameOf(key)),
        );
        if (entry?.cat) info.append(makeElement('div', 'am-sub', `The ${entry.cat} Pokémon`));
        if (isCaught) {
          info.append(typeChips(species?.types));
          if (species?.dex) info.append(makeElement('div', 'am-sub', `National No. ${species.dex}`));
          if (species?.weight) info.append(makeElement('div', 'am-sub', `${species.weight} kg`));
        } else info.append(makeElement('div', 'am-sub', 'Seen in the wild. Catch one to learn more.'));
        topRow.append(info);
        panel.append(topRow);
        if (isCaught && entry?.text) panel.append(makeElement('div', 'am-de-text', entry.text));
        // where it lives, as Gen 3's Pokédex: only the places the player has been (Sondre 2026-12-19); a species met only in trainer
        // battles says it is not found in the wild; one that lives only where the player has not been yet says so, and no map
        const wild = areasOf(key, world.AREAS, { champion: !!currentSave().beaten?.champion_calder }),
          been = dexnav?.visitedAreas?.() || null;
        const known = been ? wild.filter((x) => been.has(x.area)) : wild,
          names = [...new Set(known.map((x) => placeName(x.area)))];
        panel.append(
          makeElement(
            'div',
            'am-de-where',
            !wild.length
              ? 'Lives in: not found in the wild in Asterra.'
              : !names.length
                ? 'Lives in: area unknown. Explore more of Asterra!'
                : `Lives in: ${names.slice(0, 6).join(', ')}${names.length > 6 ? ', ...' : ''}`,
          ),
        );
        const buttons = makeElement('div', 'am-btns');
        if (names.length && dexnav?.areaMap)
          buttons.append(
            ui.item(makeElement('div', 'am-btn am-btn-go', 'Area map'), () => {
              pop();
              dexnav.areaMap(key);
            }),
          );
        buttons.append(ui.item(makeElement('div', 'am-btn', 'OK'), () => pop()));
        panel.append(buttons);
        return panel;
      },
    });
  }

  // ---------------------------------------------------------------- the DexNav (web/adventure/dexnav.js; Sondre 2026-12-19)
  // This area's Pokémon: caught here in colour with how many, met here in colour, not met here a black silhouette. Choose one met
  // here to search for it: the menu closes and it hides nearby (ow.js dnStart). The chain, as the server keeps it, on top.
  const DN_KIND = { grass: 'Grass', cave: 'Cave', surf: 'Water', sky: 'Clouds', dive: 'Deep water' };
  function dexnavScreen() {
    const L = {
      kind: 'screen',
      build(ui) {
        const s = currentSave(),
          here = dexnav?.here?.() || {},
          A = world.AREAS?.[here.area],
          at = s.dexAt?.[here.area] || {},
          C = s.dexnav || {};
        const list = A ? areaSpecies(A, { champion: !!s.beaten?.champion_calder, have: (k) => !!roster[k] }) : [];
        const p = makeElement('div', 'am-panel am-screen am-dexnav');
        const nC = list.filter((x) => at[x.key] > 0).length,
          cnt = makeElement('div', 'am-dexcount');
        cnt.innerHTML = list.length ? `<span>Caught here <b>${nC}</b> of ${list.length}</span>` : '';
        if (C.chain > 0 && C.key) {
          const ch = makeElement('span', 'am-dnchain');
          ch.append(makeElement('b', null, `Chain ${C.chain}`), ` ${nameOf(C.key)}`);
          cnt.append(ch);
        }
        p.append(ui.head(`DexNav · ${here.name || placeName(here.area || '') || 'here'}`, cnt));
        const body = makeElement('div', 'am-body'),
          g = makeElement('div', 'am-dex'),
          shown = [];
        for (const sp of list) {
          const n = at[sp.key] || 0,
            st = n > 0 ? 'caught' : sp.key in at ? 'seen' : 'none',
            kind = sp.kinds.find((k) => here.kinds?.has?.(k)) || null;
          shown.push({ ...sp, st, n, kind });
          const c = makeElement('div', 'am-dc am-dnc ' + st);
          c.append(monPic(sp.key, 'am-pic-dex', st === 'none'), makeElement('span', 'am-dnm', st === 'none' ? '???' : nameOf(sp.key)));
          if (st === 'caught') c.append(makeElement('span', 'am-dncount', '×' + n));
          if (C.chain > 0 && C.key === sp.key) c.append(makeElement('span', 'am-dnlink', '⛓ ' + C.chain));
          g.append(
            ui.item(c, () => {
              if (st === 'none')
                return say('You have not met this Pokémon here yet. Battle one in this area first, then the DexNav can find it.', 4000);
              if (!kind)
                return say(
                  sp.kinds.includes('surf') && sp.kinds.length === 1
                    ? `${nameOf(sp.key)} lives in the water here. Surf, then search!`
                    : `${nameOf(sp.key)} lives in the ${sp.kinds.map((k) => DN_KIND[k].toLowerCase()).join(' or ')} here. Stand closer to it, then search.`,
                  4000,
                );
              close();
              dexnav.search(sp.key, kind);
            }),
          );
        }
        if (!list.length)
          g.append(
            makeElement(
              'div',
              'am-empty',
              A ? 'No wild Pokémon here for the DexNav.' : 'No wild Pokémon live here. Try a route, a cave or the water.',
            ),
          );
        body.append(g);
        p.append(body);
        const foot = makeElement('div', 'am-foot');
        p.append(foot);
        L.onSel = (i) => {
          const x = shown[i];
          foot.textContent = !x
            ? ''
            : x.st === 'none'
              ? '??? · not met here yet'
              : `${nameOf(x.key)} · ${x.st === 'caught' ? `caught here ×${x.n}` : 'met here'} · ${x.kinds.map((k) => DN_KIND[k]).join(', ')} · Lv. ${x.min}${x.max > x.min ? '–' + x.max : ''}${x.kind ? '' : ' · not here'}`;
        };
        return p;
      },
    };
    return L;
  }

  // ---------------------------------------------------------------- the quiet signs (web/adventure/secrets.js)
  const dexTotal = () => (Array.isArray(world.DEX) ? world.DEX.length : 0);
  const SECRET_ICONS = {
    // (24 x 24, drawn in currentColor: dark until done, gold once done)
    symbol: '<path d="M12 2.5l8.5 9.5-8.5 9.5L3.5 12z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-dasharray="2.4 2"/>',
    pylons:
      '<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M13.5 4.5L7.5 13h4l-1 6.5 6-8.5h-4z" fill="currentColor"/>',
    stones:
      '<path d="M7 21V8.5C7 5 9.2 3 12 3s5 2 5 5.5V21z" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 14.5a2 2 0 1 1 2-2c0 2.6-2.4 4-4.4 4" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M4 21h16" stroke="currentColor" stroke-width="1.8"/>',
    caravan:
      '<circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="12" r="2" fill="currentColor"/><path d="M12 3.5v17M3.5 12h17M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="1.2"/>',
    seal: '<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M8 17c2-6 5-9 9-10-1 4-4 7-9 10zM8 17l3-3" fill="currentColor" stroke="currentColor" stroke-width="1"/>',
  };
  function secretsPanel(save) {
    const flags = save.flags || {},
      panel = makeElement('div', 'am-secrets');
    const row = (title, items) => {
      panel.append(makeElement('div', 'am-ctitle', title));
      const signRow = makeElement('div', 'am-sec-row');
      for (const [isDone, glyph, label] of items) {
        const sign = makeElement('div', 'am-sec' + (isDone ? ' on' : ''));
        sign.innerHTML = `<svg viewBox="0 0 24 24">${SECRET_ICONS[glyph]}</svg>`;
        sign.append(makeElement('span', null, isDone ? label : '???'));
        signRow.append(sign);
      }
      panel.append(signRow);
    };
    row(
      'Frontier symbols',
      SYMBOLS.map(([id, name]) => [symbolWon(flags, id), 'symbol', name]),
    );
    row(
      'Marks',
      THREADS.map(([thread, name]) => [!undone(flags, thread), thread, name]),
    );
    row(
      'Seals',
      LEGENDS.map(([id, name]) => [legendMet(flags, id), 'seal', name]),
    );
    const starRow = makeElement('div', 'am-stars');
    for (const [isLit, name] of stars(save, dexTotal())) {
      const star = makeElement('span', 'am-star' + (isLit ? ' on' : ''), '★');
      if (isLit) star.title = name;
      starRow.append(star);
    }
    panel.append(makeElement('div', 'am-ctitle', 'Stars'), starRow);
    return panel;
  }

  // ---------------------------------------------------------------- trainer card
  // the Journey page: what to do now, in full, and the road from the first partner to the League, each step done, next or ahead
  // (a gym step carries its badge: dark until it is won). The page opens on the step that is next; the foot says how to get there.
  function journeyScreen() {
    const plan = journey(),
      nextIndex = Math.max(
        0,
        plan.steps.findIndex((step) => step.next),
      );
    const L = {
      kind: 'screen',
      sel: nextIndex,
      build(ui) {
        const panel = makeElement('div', 'am-panel am-screen am-narrow');
        panel.append(ui.head('Journey'));
        if (currentSave().flags?.hallOfFame) {
          // after the League: no more steps, only the quiet signs (the post-game plan, part 3)
          const now = makeElement('div', 'am-jnow');
          now.append(makeElement('div', 'am-jkick', 'Champion of Asterra'), makeElement('div', 'am-jtext', 'Asterra still has secrets.'));
          panel.append(now);
          const body = makeElement('div', 'am-body');
          body.append(secretsPanel(currentSave()));
          panel.append(body);
          return panel;
        }
        const now = makeElement('div', 'am-jnow');
        now.append(makeElement('div', 'am-jkick', "What's next"), makeElement('div', 'am-jtext', plan.now || 'Explore Asterra!'));
        panel.append(now);
        const body = makeElement('div', 'am-body'),
          list = makeElement('div', 'am-list am-jlist');
        plan.steps.forEach((step, i) => {
          const row = makeElement('div', 'am-row am-jstep' + (step.done ? ' done' : step.next ? ' next' : '')),
            mark = makeElement('div', 'am-jmark');
          if (step.gym) mark.append(badgeCanvas(step.gym, !step.done));
          else mark.textContent = step.done ? '✓' : String(i + 1);
          const text = makeElement('div', 'am-jtx');
          text.append(makeElement('b', null, step.title), makeElement('span', null, step.sub));
          row.append(mark, text);
          if (step.done || step.next) row.append(makeElement('i', 'am-jstate', step.done ? 'Done' : 'Next'));
          list.append(ui.item(row, () => {}));
        });
        body.append(list);
        panel.append(body);
        const foot = makeElement('div', 'am-foot am-desc');
        panel.append(foot);
        L.onSel = (i) => {
          const step = plan.steps[i],
            text = !step
              ? ''
              : step.done
                ? 'Done.'
                : step.closed
                  ? 'This part of Asterra is not open in the playtest yet.'
                  : step.way || step.sub;
          foot.textContent = text === plan.now ? 'This is your next step.' : text;
          foot.hidden = text === plan.now;
        }; // (the next step's way is the card at the top already: the foot does not say it twice)
        return panel;
      },
    };
    return L;
  }
  function cardScreen() {
    let isBackShown = false; // (after the League the card has a second face: the quiet signs. ◀ ▶ or the button turn it over)
    const L = {
      kind: 'screen',
      onDir(dir) {
        if ((dir === 'left' || dir === 'right') && currentSave().flags?.hallOfFame) {
          isBackShown = !isBackShown;
          render();
          return true;
        }
        return false;
      },
      build(ui) {
        const save = currentSave(),
          panel = makeElement('div', 'am-panel am-screen am-fit am-narrow'),
          hasBack = !!save.flags?.hallOfFame;
        const turnButton = hasBack ? makeElement('button', 'am-nav am-tc-turn', isBackShown ? '◀ Front' : 'Back ▶') : null;
        if (turnButton)
          turnButton.onclick = (event) => {
            event.stopPropagation();
            isBackShown = !isBackShown;
            render();
          };
        panel.append(ui.head('Trainer card', turnButton ? [turnButton] : undefined));
        const body = makeElement('div', 'am-body'),
          card = makeElement('div', 'am-tcard' + (isBackShown ? ' back' : ''));
        const topRow = makeElement('div', 'am-tc-top'),
          who = makeElement('div', 'am-tc-who');
        who.append(
          makeElement('div', 'am-tc-name', save.name || 'Trainer'),
          makeElement('div', 'am-tc-sub', save.nz ? (save.mode === 'nuzlocke' ? 'Nuzlocke run' : 'Nuzlocke run, lost') : 'Pokémon Trainer'),
        );
        if (hero) {
          const heroCanvas = document.createElement('canvas');
          heroCanvas.width = heroCanvas.height = 32;
          heroCanvas.className = 'am-tc-hero';
          hero(heroCanvas);
          topRow.append(heroCanvas);
        } // (the trainer on their own card)
        topRow.append(who, makeElement('div', 'am-tc-money', money(save.money)));
        card.append(topRow);
        if (hasBack && isBackShown) {
          card.append(secretsPanel(save));
          body.append(card);
          panel.append(body);
          return panel;
        }
        const seenCount = new Set([...Object.keys(save.dex?.seen || {}), ...Object.keys(save.dex?.caught || {})]).size,
          caughtCount = Object.keys(save.dex?.caught || {}).length;
        const playMs = Math.max(0, save.playMs || 0),
          hours = Math.floor(playMs / 3600000),
          minutes = Math.floor(playMs / 60000) % 60;
        const rows = makeElement('dl', 'am-facts am-tc-facts');
        const fact = (label, value) => {
          rows.append(makeElement('dt', null, label));
          const valueCell = makeElement('dd');
          valueCell.append(value);
          rows.append(valueCell);
        };
        fact('Pokédex', `${seenCount} seen · ${caughtCount}${dexTotal() ? ' of ' + dexTotal() : ''} caught`);
        fact('Play time', `${hours}:${String(minutes).padStart(2, '0')}`);
        fact('Badges', `${(save.badges || []).length} of 8`);
        if (save.flags?.hallOfFame && save.frontier)
          fact('Battle Points', `${save.frontier.bp || 0} BP · best Tower streak ${save.frontier.tower?.best || 0}`); // (the Frontier, Farwind Isle)
        if (save.nz) {
          // a Nuzlocke run (docs/adventure/NUZLOCKE.md): its counts, and the Memorial of the fallen
          const areaMarks = Object.values(save.nz.areas || {});
          fact(
            save.mode === 'nuzlocke' ? 'Nuzlocke' : 'Nuzlocke (lost)',
            `${areaMarks.length} areas · ${areaMarks.filter((mark) => mark === 'caught').length} caught · ${(save.nz.fallen || []).length} fallen`,
          );
          const encountersRow = makeElement('div', 'am-row am-tc-enc');
          encountersRow.append(makeElement('span', null, 'Encounters by area'), makeElement('span', 'am-tc-go', '›'));
          fact(
            'Areas',
            ui.item(encountersRow, () => push(encountersScreen())),
          );
          if ((save.nz.fallen || []).length) {
            const memorial = makeElement('span', 'am-tc-memorial');
            for (const fallen of save.nz.fallen.slice(-12)) {
              const chip = makeElement('span', 'am-tc-starter');
              chip.title = `${fallen.nick || nameOf(fallen.key)} · Lv. ${fallen.level} · fell on ${fallen.fell}`;
              chip.append(
                monPic(fallen.key, 'am-pic-tiny'),
                makeElement('span', null, `${fallen.nick || nameOf(fallen.key)} Lv.${fallen.level}`),
              );
              memorial.append(chip, ' ');
            }
            fact('Memorial', memorial);
          }
        }
        if (save.starter) {
          const partnerChip = makeElement('span', 'am-tc-starter');
          partnerChip.append(monPic(save.starter, 'am-pic-tiny'), makeElement('span', null, nameOf(save.starter)));
          fact('Partner', partnerChip);
        } else fact('Partner', '—');
        card.append(rows);
        const gyms = Object.entries(world.GYMS || {})
          .sort((a, b) => (a[1].order || 99) - (b[1].order || 99))
          .slice(0, 8);
        const badgeRow = makeElement('div', 'am-badges'),
          owned = new Set(save.badges || []);
        for (let i = 0; i < 8; i++) {
          const [gymId, gym] = gyms[i] || [],
            isWon = gymId && owned.has(gymId),
            badge = makeElement('div', 'am-badge' + (isWon ? ' got' : ''));
          const disc = makeElement('div', 'am-bdisc');
          if (gymId) disc.append(badgeCanvas(gymId, !isWon));
          else disc.textContent = i + 1; // (its own shape, dark until it is won)
          badge.append(disc, makeElement('span', null, isWon ? (gym.badge || pretty(gymId)).replace(/ Badge$/, '') : gym ? '???' : '—'));
          badgeRow.append(badge);
        }
        card.append(makeElement('div', 'am-ctitle', 'Badges'), badgeRow);
        body.append(card);
        panel.append(body);
        return panel;
      },
    };
    return L;
  }

  // ---------------------------------------------------------------- a Nuzlocke run's encounters, area by area (docs/adventure/NUZLOCKE.md)
  // (the game has no region map yet, so the marks are a list: every area with wild Pokémon, in the order of the journey)
  const ENCOUNTER_KINDS = ['grass', 'surf', 'cave', 'dive', 'sky'];
  const NUZLOCKE_MARKS = { caught: ['Caught', 'caught'], missed: ['Missed', 'missed'], none: ['Not yet', 'none'] };
  function encountersScreen() {
    return {
      kind: 'screen',
      build(ui) {
        const save = currentSave(),
          areaMarks = save.nz?.areas || {},
          panel = makeElement('div', 'am-panel am-screen am-fit am-narrow');
        const areaIds = Object.entries(world.AREAS || {})
          .filter(([, area]) => ENCOUNTER_KINDS.some((kind) => Array.isArray(area[kind]) && area[kind].length))
          .map(([id]) => id);
        for (const id of Object.keys(areaMarks)) if (!areaIds.includes(id)) areaIds.push(id);
        const countOf = (mark) => areaIds.filter((id) => (areaMarks[id] || 'none') === mark).length;
        const counts = makeElement('div', 'am-dexcount');
        counts.innerHTML = `<span>Caught <b>${countOf('caught')}</b></span><span>Missed <b>${countOf('missed')}</b></span><span>Not yet <b>${countOf('none')}</b></span>`;
        panel.append(ui.head('Encounters', counts));
        const body = makeElement('div', 'am-body'),
          list = makeElement('div', 'am-list am-nzareas');
        for (const id of areaIds) {
          const [label, className] = NUZLOCKE_MARKS[areaMarks[id]] || [
            areaMarks[id] ? pretty(areaMarks[id]) : 'Not yet',
            areaMarks[id] ? 'missed' : 'none',
          ];
          const row = makeElement('div', 'am-row am-nzarea');
          row.append(makeElement('span', null, placeName(id)), makeElement('span', 'am-nzmark ' + className, label));
          list.append(ui.item(row, null));
        }
        body.append(list);
        panel.append(body);
        return panel;
      },
    };
  }

  // ---------------------------------------------------------------- options
  const VOLUME_ROWS = [
      ['music', 'Music'],
      ['sfx', 'Sound effects'],
    ],
    VOLUME_KEYS = { music: 'pbr.volMusic', sfx: 'pbr.volSfx' };
  const BATTLE_OPTIONS = [
    ['Manual', 'manualDefault', false, 'Battle style'],
    ['AutoAtk', 'autoAtk', true, 'Auto attacks'],
    ['AutoGuard', 'autoGuard', true, 'Auto guard'],
    ['Hints', 'advHintsRanked', false, 'Where to go next'],
  ]; // (Hints: the guide line at the top, off unless turned on, Sondre 2026-11-30)
  // options kept in localStorage ('pbr.' + name, as JSON). A battle option is the adventure's own ('pbr.adv' + name), else the
  // ranked game's, else the fallback.
  const readStored = (name, fallback) => {
    try {
      const value = localStorage.getItem('pbr.' + name);
      return value == null ? fallback : JSON.parse(value);
    } catch {
      return fallback;
    }
  };
  const readFlag = (name, rankedName, fallback) => !!readStored('adv' + name, readStored(rankedName, fallback)),
    writeFlag = (name, value) => {
      try {
        localStorage.setItem('pbr.adv' + name, JSON.stringify(!!value));
      } catch {}
    };
  // a volume, 0-100 (100 when unset); writing one also sets the game's audio levels at once
  const readVolume = (channel) => {
    try {
      const value = JSON.parse(localStorage.getItem(VOLUME_KEYS[channel]));
      return Number.isFinite(value) ? value : 100;
    } catch {
      return 100;
    }
  };
  const writeVolume = (channel, value) => {
    try {
      localStorage.setItem(VOLUME_KEYS[channel], JSON.stringify(value));
    } catch {}
    import('/shared/audio.js').then((audio) => audio.setLevels?.({ [channel]: value / 100 })).catch(() => {});
  };
  function optionsScreen() {
    const L = {
      kind: 'screen',
      build(ui) {
        const panel = makeElement('div', 'am-panel am-screen am-narrow am-fit');
        panel.append(ui.head('Options'));
        const body = makeElement('div', 'am-body'),
          row = makeElement('div', 'am-row am-opt');
        row.append(makeElement('span', 'am-opt-l', 'Text speed'));
        const speedButtons = makeElement('div', 'am-seg'),
          currentSpeed = getTextSpeed();
        for (const speed of SPEEDS) {
          const button = makeElement('button', 'am-segb' + (speed === currentSpeed ? ' on' : ''), pretty(speed));
          button.onclick = (event) => {
            event.stopPropagation();
            setTextSpeed(speed);
            render();
          };
          speedButtons.append(button);
        }
        row.append(speedButtons);
        body.append(
          ui.item(row, () => {
            setTextSpeed(SPEEDS[(SPEEDS.indexOf(currentSpeed) + 1) % 3]);
            render();
          }),
        );
        // music and sound effects, 0-100% in steps of 10: the same levels as ranked's Sound panel (pbr.volMusic / pbr.volSfx)
        for (const [channel, label] of VOLUME_ROWS) {
          const volume = readVolume(channel),
            volumeRow = makeElement('div', 'am-row am-opt');
          volumeRow.append(makeElement('span', 'am-opt-l', label));
          const bar = makeElement('div', 'am-vol');
          bar.append(makeElement('span', 'am-vol-fill'));
          bar.firstChild.style.width = volume + '%';
          const levelLabel = makeElement('span', 'am-vol-v', volume ? volume + '%' : 'off');
          volumeRow.append(bar, levelLabel);
          // drag (or click) anywhere on the bar for any level (Sondre 2026-11-30: no more clicking up in steps of 10)
          bar.style.cursor = 'pointer';
          bar.style.touchAction = 'none';
          const levelAt = (event) => {
            const rect = bar.getBoundingClientRect();
            return clamp(Math.round(((event.clientX - rect.left) / rect.width) * 100), 0, 100);
          };
          const showLevel = (level) => {
            bar.firstChild.style.width = level + '%';
            levelLabel.textContent = level ? level + '%' : 'off';
            writeVolume(channel, level);
          };
          bar.addEventListener('pointerdown', (event) => {
            event.stopPropagation();
            event.preventDefault();
            bar.setPointerCapture?.(event.pointerId);
            showLevel(levelAt(event));
            const onMove = (moveEvent) => showLevel(levelAt(moveEvent)),
              onUp = () => {
                bar.removeEventListener('pointermove', onMove);
                bar.removeEventListener('pointerup', onUp);
                bar.removeEventListener('pointercancel', onUp);
                render();
              };
            bar.addEventListener('pointermove', onMove);
            bar.addEventListener('pointerup', onUp);
            bar.addEventListener('pointercancel', onUp);
          });
          bar.addEventListener('click', (event) => event.stopPropagation());
          body.append(
            ui.item(volumeRow, () => {
              writeVolume(channel, volume >= 100 ? 0 : volume + 10);
              render();
            }),
          );
        }
        // battle settings, as Pixelmon Battle's (Sondre 2026-11-29): the adventure's own, the ranked ones until changed here
        for (const [name, rankedName, fallback, label] of BATTLE_OPTIONS) {
          const isOn = readFlag(name, rankedName, fallback),
            battleRow = makeElement('div', 'am-row am-opt');
          battleRow.append(makeElement('span', 'am-opt-l', label));
          const battleButtons = makeElement('div', 'am-seg');
          for (const value of [true, false]) {
            const button = makeElement(
              'button',
              'am-segb' + (value === isOn ? ' on' : ''),
              name === 'Manual' ? (value ? 'Manual' : 'Auto') : value ? 'On' : 'Off',
            );
            button.onclick = (event) => {
              event.stopPropagation();
              writeFlag(name, value);
              render();
            };
            battleButtons.append(button);
          }
          battleRow.append(battleButtons);
          body.append(
            ui.item(battleRow, () => {
              writeFlag(name, !isOn);
              render();
            }),
          );
        }
        // running (Discord 2026-12-06: "toggle on/off running instead of hold to run") and the key bindings
        {
          const currentRun = CTL.runMode(),
            runRow = makeElement('div', 'am-row am-opt');
          runRow.append(makeElement('span', 'am-opt-l', 'Running'));
          const runButtons = makeElement('div', 'am-seg');
          for (const mode of CTL.RUN_MODES) {
            const button = makeElement('button', 'am-segb' + (mode === currentRun ? ' on' : ''), pretty(mode));
            button.onclick = (event) => {
              event.stopPropagation();
              CTL.setRunMode(mode);
              render();
            };
            runButtons.append(button);
          }
          runRow.append(runButtons);
          body.append(
            ui.item(runRow, () => {
              CTL.setRunMode(CTL.RUN_MODES[(CTL.RUN_MODES.indexOf(currentRun) + 1) % 3]);
              render();
            }),
          );
        }
        // the look: the 2D map, or 2.5D (web/adventure/ow25.js: the same art stood up in depth; its battles too). The V key flips it as well
        {
          const isView25 = view25(),
            viewRow = makeElement('div', 'am-row am-opt');
          viewRow.append(makeElement('span', 'am-opt-l', 'View'));
          const viewButtons = makeElement('div', 'am-seg');
          for (const value of [false, true]) {
            const button = makeElement('button', 'am-segb' + (value === isView25 ? ' on' : ''), value ? '2.5D' : '2D');
            button.onclick = (event) => {
              event.stopPropagation();
              setView25(value);
              render();
            };
            viewButtons.append(button);
          }
          viewRow.append(viewButtons);
          body.append(
            ui.item(viewRow, () => {
              setView25(!isView25);
              render();
            }),
          );
        }
        {
          const controlsRow = makeElement('div', 'am-row am-opt');
          controlsRow.append(makeElement('span', 'am-opt-l', 'Controls'), makeElement('span', 'am-opt-v', 'Change keys ›'));
          body.append(ui.item(controlsRow, () => push(controlsScreen())));
        }
        const help = makeElement('div', 'am-help'),
          bindings = CTL.bindings(),
          keysOf = (action) =>
            bindings[action]
              .filter(Boolean)
              .map((code) => `<kbd>${CTL.keyName(code)}</kbd>`)
              .join(' ');
        help.innerHTML = `<div>${keysOf('up')} ${keysOf('left')} ${keysOf('down')} ${keysOf('right')} move</div><div>${keysOf('a')} <kbd>Enter</kbd> choose</div><div>${keysOf('b')} <kbd>Esc</kbd> back</div><div>${keysOf('run')} run (${CTL.runMode()})</div>`;
        body.append(help);
        panel.append(body);
        return panel;
      },
      onDir(dir) {
        if (dir !== 'left' && dir !== 'right') return false;
        const step = dir === 'right' ? 1 : -1;
        const battleOption = BATTLE_OPTIONS[L.sel - 1 - VOLUME_ROWS.length];
        if (battleOption) {
          writeFlag(battleOption[0], !readFlag(battleOption[0], battleOption[1], battleOption[2]));
          render();
          return true;
        }
        if (L.sel === 1 + VOLUME_ROWS.length + BATTLE_OPTIONS.length) {
          const modeIndex = CTL.RUN_MODES.indexOf(CTL.runMode());
          CTL.setRunMode(CTL.RUN_MODES[clamp(modeIndex + step, 0, 2)]);
          render();
          return true;
        }
        if (L.sel === 2 + VOLUME_ROWS.length + BATTLE_OPTIONS.length) {
          setView25(step > 0);
          render();
          return true;
        }
        if (L.sel > 2 + VOLUME_ROWS.length + BATTLE_OPTIONS.length) return false;
        if (L.sel >= 1 && VOLUME_ROWS[L.sel - 1]) {
          const channel = VOLUME_ROWS[L.sel - 1][0];
          writeVolume(channel, clamp(readVolume(channel) + step * 10, 0, 100));
          render();
          return true;
        }
        const speedIndex = SPEEDS.indexOf(getTextSpeed());
        setTextSpeed(SPEEDS[clamp(speedIndex + step, 0, 2)]);
        render();
        return true;
      },
    };
    return L;
  }

  // Options → Controls: each action's two keys; A on a row waits for a key, which becomes its first key (the old first moves
  // to second, and the key leaves any other action). Enter and Esc always choose and go back. (Discord 2026-12-06 EvanC138)
  function controlsScreen() {
    const L = {
      kind: 'screen',
      capture: null,
      build(ui) {
        const panel = makeElement('div', 'am-panel am-screen am-narrow am-fit');
        panel.append(ui.head('Controls'));
        const body = makeElement('div', 'am-body'),
          bindings = CTL.bindings();
        for (const [action, label] of CTL.ACTIONS) {
          const row = makeElement('div', 'am-row am-opt');
          row.append(makeElement('span', 'am-opt-l', label));
          const keys = makeElement('span', 'am-opt-v');
          keys.innerHTML =
            L.waiting === action ? '<i>Press a key…</i>' : bindings[action].map((code) => `<kbd>${CTL.keyName(code)}</kbd>`).join(' ');
          row.append(keys);
          body.append(
            ui.item(row, () => {
              L.waiting = action;
              L.capture = (event) => {
                event.preventDefault?.();
                event.stopPropagation?.();
                if (event.repeat) return;
                if (event.code && event.code !== 'Escape' && event.code !== 'Enter' && event.code !== 'NumpadEnter')
                  CTL.bind(action, event.code);
                L.waiting = null;
                L.capture = null;
                render();
              };
              render();
            }),
          );
        }
        const resetRow = makeElement('div', 'am-row am-opt');
        resetRow.append(makeElement('span', 'am-opt-l', 'Reset to the default keys'));
        body.append(
          ui.item(resetRow, () => {
            CTL.resetBindings();
            render();
          }),
        );
        const help = makeElement('div', 'am-help');
        help.innerHTML =
          '<div>Choose a row, then press the new key. <kbd>Enter</kbd> and <kbd>Esc</kbd> always choose and go back.</div><div>The battle keys are set on the battle screen.</div><div>A controller: on the map the stick or D-pad walks, A chooses, B goes back, Y or Start opens the menu. Its battle buttons, the Poké Ball throw too, are set in a battle: pause (P or Esc), then Keys and controller.</div>'; // (forum 2026-12-19 Blader: "The Xbox or PSN buttons don't show up when trying to remap")
        body.append(help);
        panel.append(body);
        return panel;
      },
    };
    return L;
  }

  // ---------------------------------------------------------------- mart
  function shopScreen(ids, done, o = {}) {
    // (o.bp: the Frontier's Exchange: prices in Battle Points, ITEMS[k].bp, paid from save.frontier.bp; nothing is sold back there)
    const battlePoints = () => currentSave().frontier?.bp || 0,
      cost = (item) => (o.bp ? item.bp || 0 : item.price || 0),
      purse = () => (o.bp ? battlePoints() : currentSave().money || 0),
      priceText = (amount) => (o.bp ? `${amount} BP` : money(amount));
    const L = {
      kind: 'screen',
      done,
      build(ui) {
        const save = currentSave(),
          items = ITEMS(),
          panel = makeElement('div', 'am-panel am-screen am-narrow');
        panel.append(ui.head(o.bp ? 'Battle Exchange' : 'Poké Mart', makeElement('span', 'am-money', priceText(purse()))));
        const body = makeElement('div', 'am-body'),
          list = makeElement('div', 'am-list am-items');
        const stock = ids
          .filter((id) => (!items[id]?.mega || (save.bag || {}).keystone > 0) && (!items[id]?.gmaxSoup || (save.bag || {}).dynamaxband > 0))
          .map((id) => ({ id, it: items[id] || { name: pretty(id), price: 0 } })); // (Mega Stones: once you have the Key Stone; Max Soup: the Dynamax Band)
        if (!o.bp) {
          const sellRow = makeElement('div', 'am-row am-irow');
          sellRow.append(makeElement('span', 'am-iname', '▸ Sell items'));
          list.append(ui.item(sellRow, () => push(sellScreen())));
          stock.unshift(null);
        } // (the Sell row)
        for (const entry of stock.filter(Boolean)) {
          const row = makeElement('div', 'am-row am-irow');
          row.append(
            itemPic(entry.id, entry.it),
            makeElement('span', 'am-iname', entry.it.name || pretty(entry.id)),
            makeElement('span', 'am-price', priceText(cost(entry.it))),
          );
          list.append(
            ui.item(row, () => buy(entry), {
              dis: cost(entry.it) > purse(),
              why: o.bp ? "You don't have enough BP." : "You don't have enough money.",
            }),
          );
        }
        if (!stock.length) list.append(makeElement('div', 'am-empty', 'Sold out.'));
        body.append(list);
        panel.append(body);
        const foot = makeElement('div', 'am-foot am-desc');
        panel.append(foot);
        L.onSel = (i) => {
          const entry = stock[i];
          foot.replaceChildren();
          if (!entry) {
            if (i === 0) foot.append(makeElement('span', null, 'The Mart buys things at half price.'));
            return;
          }
          foot.append(makeElement('span', null, entry.it.desc || ''));
          foot.append(makeElement('span', 'am-inbag', `In bag: ${(save.bag || {})[entry.id] || 0}`));
        };
        return panel;
      },
    };
    async function buy(entry) {
      const price = cost(entry.it),
        funds = purse(),
        max = Math.min(QTY_MAX, price ? Math.floor(funds / price) : QTY_MAX);
      if (max < 1) {
        say(o.bp ? "You don't have enough BP." : "You don't have enough money.");
        return;
      }
      const count = await quantity({
        title: `${entry.it.name || pretty(entry.id)}, how many?`,
        max,
        price: o.bp ? 0 : price,
        note: o.bp ? `${price} BP each · you have ${funds} BP` : `You have ${money(funds)}`,
      });
      if (!count) return;
      send?.({ t: 'advBuy', item: entry.id, n: count, ...(o.bp ? { bp: true } : {}) });
      say(`Here you are! ${count} × ${entry.it.name || pretty(entry.id)}. Thank you!`);
    }
    return L;
  }
  // selling: anything with a price that is not a key item, at half price
  function sellScreen() {
    const L = {
      kind: 'screen',
      build(ui) {
        const save = currentSave(),
          items = ITEMS(),
          panel = makeElement('div', 'am-panel am-screen am-narrow');
        panel.append(ui.head('Sell', makeElement('span', 'am-money', money(save.money))));
        const body = makeElement('div', 'am-body'),
          list = makeElement('div', 'am-list am-items');
        const sellable = Object.entries(save.bag || {})
          .filter(([id, count]) => count > 0 && items[id] && items[id].kind !== 'key' && items[id].price > 0)
          .map(([id, count]) => ({ id, n: count, it: items[id] }));
        for (const entry of sellable) {
          const row = makeElement('div', 'am-row am-irow');
          row.append(
            itemPic(entry.id, entry.it),
            makeElement('span', 'am-iname', `${entry.it.name || pretty(entry.id)} × ${entry.n}`),
            makeElement('span', 'am-price', money(Math.floor(entry.it.price / 2))),
          );
          list.append(ui.item(row, () => sell(entry)));
        }
        if (!sellable.length) list.append(makeElement('div', 'am-empty', 'You have nothing to sell.'));
        body.append(list);
        panel.append(body);
        const foot = makeElement('div', 'am-foot am-desc');
        panel.append(foot);
        L.onSel = (i) => {
          const entry = sellable[i];
          foot.textContent = entry ? entry.it.desc || '' : '';
        };
        return panel;
      },
    };
    async function sell(entry) {
      const count =
        entry.n > 1
          ? await quantity({
              title: `Sell ${entry.it.name || pretty(entry.id)}: how many?`,
              max: entry.n,
              price: Math.floor(entry.it.price / 2),
            })
          : 1;
      if (!count) return;
      if (
        (await choices(`I can pay ${money(Math.floor(entry.it.price / 2) * count)} for that. OK?`, [
          { label: 'Yes', value: 'y' },
          { label: 'No', value: null },
        ])) !== 'y'
      )
        return;
      send?.({ t: 'advSell', item: entry.id, n: count });
      say(`Sold ${count > 1 ? count + ' × ' : ''}${entry.it.name || pretty(entry.id)}.`);
    }
    return L;
  }

  // ---------------------------------------------------------------- PC box
  function boxScreen(done) {
    const PER_PAGE = 30,
      PAGES_MAX = Math.ceil(BOX_MAX / PER_PAGE);
    let page = 0; // (the box is one list on the server; here it reads as boxes of 30)
    const L = {
      kind: 'screen',
      done,
      build(ui) {
        const save = currentSave(),
          team = save.party || [],
          stored = save.box || [],
          panel = makeElement('div', 'am-panel am-screen');
        panel.append(ui.head('PC box', makeElement('span', 'am-dim-t', `Stored ${stored.length}/${BOX_MAX}`)));
        const pages = clamp(Math.ceil((stored.length + 1) / PER_PAGE), 1, PAGES_MAX);
        page = clamp(page, 0, pages - 1);
        const first = page * PER_PAGE,
          onPage = stored.slice(first, first + PER_PAGE),
          // slots[i]: what the layer's item i is, for the foot: a party or box Pokémon ({ m, where }) or a box button ({ tip })
          slots = team.map((mon) => ({ m: mon, where: 'party' }));
        const body = makeElement('div', 'am-body am-pcbox');
        const left = makeElement('div', 'am-pane'),
          partyTitle = makeElement('div', 'am-ctitle', `Party ${team.length}/${PARTY_MAX}`),
          partyList = makeElement('div', 'am-pparty');
        team.forEach((mon) => partyList.append(ui.item(monRow(mon, 'am-pc am-pc-sm'), () => partyMonMenu(mon))));
        for (let i = team.length; i < PARTY_MAX; i++) partyList.append(makeElement('div', 'am-pc am-pc-sm am-slot'));
        left.append(partyTitle, partyList);
        const right = makeElement('div', 'am-pane'),
          boxBar = makeElement('div', 'am-boxbar'),
          boxGrid = makeElement('div', 'am-boxgrid');
        const flip = (step, buttonIndex) => {
          page = (page + step + pages) % pages;
          L.sel = team.length + buttonIndex;
          render();
        };
        boxBar.append(makeElement('div', 'am-ctitle', `Box ${page + 1}`), makeElement('span', 'am-dim-t', `${onPage.length}/${PER_PAGE}`));
        if (pages > 1) {
          const prevButton = makeElement('button', 'am-nav', '◀'),
            nextButton = makeElement('button', 'am-nav', '▶');
          prevButton.title = 'Previous box';
          nextButton.title = 'Next box';
          boxBar.append(
            makeElement('span', 'am-boxof', `${page + 1} of ${pages}`),
            ui.item(prevButton, () => flip(-1, 0)),
            ui.item(nextButton, () => flip(1, 1)),
          );
          slots.push({ tip: 'Previous box' }, { tip: 'Next box' });
        }
        onPage.forEach((mon) => {
          const cell = makeElement('div', 'am-bc');
          cell.append(monPic(mon.key, 'am-pic-box', false, !!mon.shiny), makeElement('span', 'am-bc-lv', `Lv. ${mon.level || 1}`));
          if (mon.shiny) cell.append(makeElement('span', 'am-shiny sm', '✨'));
          boxGrid.append(ui.item(cell, () => boxMonMenu(mon)));
          slots.push({ m: mon, where: 'box' });
        });
        for (let i = onPage.length; i < PER_PAGE; i++) boxGrid.append(makeElement('div', 'am-bc am-hole'));
        right.append(boxBar, boxGrid);
        body.append(left, right);
        panel.append(body);
        const foot = makeElement('div', 'am-foot');
        panel.append(foot);
        L.onSel = (i) => {
          const slot = slots[i],
            mon = slot?.m;
          foot.textContent = mon
            ? `${monName(mon)}${mon.shiny ? ' ✨' : ''} · Lv. ${mon.level || 1} · ${(roster[mon.key]?.types || []).map((t) => t[0].toUpperCase() + t.slice(1)).join(' / ') || '?'} (${slot.where})`
            : slot?.tip || (stored.length ? '' : 'The box is empty.');
        };
        return panel;
      },
    };
    async function partyMonMenu(mon) {
      const team = party(),
        isLast = team.filter((other) => other.id !== mon.id && isHealthy(other)).length === 0,
        isBoxFull = (currentSave().box || []).length >= BOX_MAX;
      const choice = await choices(monName(mon), [
        {
          label: 'Deposit',
          value: 'dep',
          dis: isLast || isBoxFull,
          why: isBoxFull ? 'The box is full.' : 'That is your last Pokémon that can fight!',
        },
        { label: 'Summary', value: 'sum' },
        { label: 'Cancel', value: null },
      ]);
      if (choice === 'dep') {
        send?.({ t: 'advBox', op: 'deposit', id: mon.id });
        say(`${monName(mon)} was stored in the box.`);
      } else if (choice === 'sum') push(summaryScreen(() => party(), mon.id));
    }
    async function boxMonMenu(mon) {
      const isPartyFull = party().length >= PARTY_MAX;
      const choice = await choices(monName(mon), [
        { label: 'Withdraw', value: 'wd', dis: isPartyFull, why: 'Your party is full.' },
        { label: 'Summary', value: 'sum' },
        { label: 'Release', value: 'rel' },
        { label: 'Cancel', value: null },
      ]);
      if (choice === 'wd') {
        send?.({ t: 'advBox', op: 'withdraw', id: mon.id });
        say(`${monName(mon)} joined your party.`);
      } else if (
        choice === 'rel' &&
        (await choices(`Release ${monName(mon)}? You can't get it back.`, [
          { label: 'No', value: null },
          { label: 'Yes, release it', value: 'yes' },
        ])) === 'yes'
      ) {
        send?.({ t: 'advBox', op: 'release', id: mon.id });
        say(`${monName(mon)} was released. Bye, ${monName(mon)}!`);
      } else if (choice === 'sum') push(summaryScreen(() => currentSave().box || [], mon.id));
    }
    return L;
  }

  // ---------------------------------------------------------------- prompts the overworld asks for
  // asks for a party Pokémon (filter: false greys one out); resolves the Pokémon or null
  function chooseMon(prompt, filter) {
    return modal({
      wrap: true,
      build(ui) {
        const panel = makeElement('div', 'am-panel am-modal am-choose');
        panel.append(makeElement('div', 'am-mtitle', prompt || 'Choose a Pokémon.'));
        const list = makeElement('div', 'am-list am-clist');
        for (const mon of party()) {
          let canChoose = true;
          try {
            canChoose = filter ? !!filter(mon) : true;
          } catch {
            canChoose = false;
          }
          list.append(ui.item(monRow(mon, 'am-pc am-pc-sm'), () => pop(mon), { dis: !canChoose, why: "It won't have any effect." }));
        }
        panel.append(list);
        const buttons = makeElement('div', 'am-btns');
        buttons.append(ui.item(makeElement('div', 'am-btn', 'Cancel'), () => pop(null)));
        panel.append(buttons);
        return panel;
      },
    });
  }
  // asks which move to forget for a new one: resolves the old move's index (0-3), or null when the new move is not learned
  function forgetMove(mon, newMoveId) {
    const monLabel = monName(mon),
      newMove = moveOf(newMoveId);
    const L = {
      wrap: true,
      sel: 1,
      build(ui) {
        const panel = makeElement('div', 'am-panel am-modal am-forget');
        const header = makeElement('div', 'am-lvhead');
        header.append(monPic(mon.key, 'am-pic-big', false, !!mon.shiny));
        header.append(
          makeElement(
            'div',
            'am-mtitle',
            `${monLabel} wants to learn ${newMove.name}. But ${monLabel} already knows four moves. Forget which move?`,
          ),
        );
        panel.append(header); // (the Pokémon itself, Sondre 2026-11-29: "so that we see the pokemon")
        // (the new move first: it is what the question is about, and on a phone it was the fifth row, under the fold. The blind judges, 2026-12-06)
        const list = makeElement('div', 'am-list am-flist'),
          moves = [newMove, ...(mon.moves || []).slice(0, 4).map(moveOf)];
        moves.forEach((move, i) => {
          const row = makeElement('div', 'am-row am-fmove' + (i === 0 ? ' new' : ''));
          row.style.setProperty('--tc', TYPE_COLORS[move.type] || '#666');
          row.append(
            typeChip(move.type),
            makeElement('b', 'am-fm-n', move.name),
            makeElement('span', 'am-fm-m', `${MOVE_CATEGORIES[move.cat] || '—'} · ${move.power || '—'}${cooldownText(move, ' · ')}`),
          );
          if (i === 0) row.append(makeElement('span', 'am-newtag', 'NEW'));
          list.append(ui.item(row, () => (i === 0 ? giveUp() : forget(i - 1))));
        });
        panel.append(list);
        const description = makeElement('div', 'am-fdesc');
        panel.append(description);
        this.onSel = (i) => {
          description.textContent = moves[i]?.desc || '';
        };
        return panel;
      },
      back: () => giveUp(),
    };
    async function giveUp() {
      if (
        (await choices(`Stop learning ${newMove.name}?`, [
          { label: 'Yes', value: 'y' },
          { label: 'No', value: null },
        ])) === 'y'
      )
        pop(null);
    }
    async function forget(i) {
      const oldMove = moveOf(mon.moves[i]);
      if (
        (await choices(`Forget ${oldMove.name} and learn ${newMove.name}?`, [
          { label: 'Yes', value: 'y', danger: true },
          { label: 'No', value: null },
        ])) === 'y'
      )
        pop(i);
    }
    return modal(L);
  }

  // a level up and a new move, as cards with the Pokémon on them (Sondre 2026-11-29: "We should add some better visuals for when there
  // is level up and pokemons are learning moves so that we see the pokemon"): its picture, Lv from -> to and each stat's gain
  // (the games' formula at its true level, as its battles use); a learned move with its type, power and what it does
  // (the same table as the top-level STATS, declared again here)
  const STATS = [
    ['hp', 'HP'],
    ['atk', 'Attack'],
    ['def', 'Defense'],
    ['spa', 'Sp. Atk'],
    ['spd', 'Sp. Def'],
    ['spe', 'Speed'],
  ];
  function levelUp(mon, from, to) {
    return modal({
      wrap: true,
      build(ui) {
        const panel = makeElement('div', 'am-panel am-modal am-lvl'),
          header = makeElement('div', 'am-lvhead');
        header.append(monPic(mon.key, 'am-pic-big', false, !!mon.shiny));
        const info = makeElement('div', 'am-lvt');
        info.append(
          makeElement('b', 'am-lvnm', monName(mon)),
          makeElement('div', 'am-lvup', `Lv. ${from} → ${to}`),
          typeChips(roster[mon.key]?.types),
        );
        header.append(info);
        panel.append(header);
        const baseStats = roster[mon.key]?.stats || {},
          statList = makeElement('div', 'am-lvstats');
        for (const [stat, label] of STATS) {
          if (!baseStats[stat]) continue;
          const before = statAt(stat, baseStats[stat], from),
            after = statAt(stat, baseStats[stat], to);
          const row = makeElement('div', 'am-lvrow');
          row.append(
            makeElement('span', 'am-lvk', label),
            makeElement('b', 'am-lvv', String(after)),
            makeElement('span', 'am-lvd', after > before ? `+${after - before}` : ''),
          );
          statList.append(row);
        }
        panel.append(statList);
        const buttons = makeElement('div', 'am-btns');
        buttons.append(ui.item(makeElement('div', 'am-btn am-ok', 'OK'), () => pop(true)));
        panel.append(buttons);
        return panel;
      },
      back: () => pop(true),
    });
  }
  function learned(mon, moveId) {
    const move = moveOf(moveId);
    return modal({
      wrap: true,
      build(ui) {
        const panel = makeElement('div', 'am-panel am-modal am-lvl'),
          header = makeElement('div', 'am-lvhead');
        header.append(monPic(mon.key, 'am-pic-big', false, !!mon.shiny));
        const info = makeElement('div', 'am-lvt');
        info.append(makeElement('b', 'am-lvnm', `${monName(mon)} learned ${move.name}!`));
        header.append(info);
        panel.append(header);
        const row = makeElement('div', 'am-row am-fmove new');
        row.style.setProperty('--tc', TYPE_COLORS[move.type] || '#666');
        row.append(
          typeChip(move.type),
          makeElement('b', 'am-fm-n', move.name),
          makeElement('span', 'am-fm-m', `${MOVE_CATEGORIES[move.cat] || '—'} · ${move.power || '—'}${cooldownText(move, ' · ')}`),
        );
        panel.append(row);
        if (move.desc) panel.append(makeElement('div', 'am-fdesc', move.desc));
        const buttons = makeElement('div', 'am-btns');
        buttons.append(ui.item(makeElement('div', 'am-btn am-ok', 'OK'), () => pop(true)));
        panel.append(buttons);
        return panel;
      },
      back: () => pop(true),
    });
  }

  // ---------------------------------------------------------------- the API
  const SCREENS = {
    main: mainMenu,
    party: partyScreen,
    pokemon: partyScreen,
    bag: bagScreen,
    dex: dexScreen,
    pokedex: dexScreen,
    dexnav: dexnavScreen,
    card: cardScreen,
    trainer: cardScreen,
    journey: journeyScreen,
    encounters: encountersScreen,
    options: optionsScreen,
  };
  function open(screen = 'main') {
    closeAll();
    push((SCREENS[screen] || mainMenu)());
  }
  // empties the stack, telling each layer it was closed (done(null))
  function closeAll() {
    const closing = layers;
    layers = [];
    for (let i = closing.length - 1; i >= 0; i--) closing[i].done?.(null);
  }
  function close() {
    if (!layers.length && root.hidden) return;
    closeAll();
    finish();
  }
  function refresh() {
    override = null;
    if (layers.length) render();
  }
  return {
    open,
    close,
    key,
    refresh,
    chooseMon,
    forgetMove,
    levelUp,
    learned,
    isOpen: () => !root.hidden && layers.length > 0,
    shop: (itemIds, o) => new Promise((resolve) => push(shopScreen(itemIds || [], () => resolve(), o))),
    box: () => new Promise((resolve) => push(boxScreen(() => resolve()))),
  };
}

// the menu's CSS, added to the page once (#advMenuStyle)
function addStyle() {
  if (document.getElementById('advMenuStyle')) return;
  const style = document.createElement('style');
  style.id = 'advMenuStyle';
  style.textContent = `
  .hl-menu { position: absolute; inset: 0; z-index: 40; font-family: Nunito, system-ui, sans-serif; color: #fff; -webkit-tap-highlight-color: transparent; user-select: none; -webkit-user-select: none; }
  .hl-menu[hidden] { display: none; }
  .hl-menu *, .hl-menu *::before, .hl-menu *::after { box-sizing: border-box; }
  .hl-menu button { font-family: inherit; color: inherit; cursor: pointer; }
  .hl-menu .am-stage { position: absolute; inset: 0; }
  .hl-menu .am-layer { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; padding: 14px; }
  .hl-menu .am-dim { position: absolute; inset: 0; background: rgba(5,7,14,.62); }
  .hl-menu .am-layer.k-modal:first-child > .am-dim { background: rgba(5,7,14,.62); }   /* (a card straight over the world, level up or a new move: the same dim as every other. Round 4) */
  .hl-menu .am-layer.k-side.top::before { content: ''; position: absolute; inset: 0; background: rgba(5,7,14,.62); pointer-events: none; }
  .hl-menu .am-layer.k-modal > .am-dim { background: rgba(4,5,12,.45); }
  .hl-menu .am-layer.k-side { justify-content: flex-end; align-items: flex-start; padding: 18px; }
  .hl-menu .am-panel { position: relative; background: rgba(11,13,22,.92); border-radius: 14px; box-shadow: 0 12px 40px rgba(0,0,0,.5), inset 0 0 0 2px rgba(255,255,255,.08); backdrop-filter: blur(4px); -webkit-backdrop-filter: blur(4px); }
  .hl-menu .am-screen { width: min(1120px, 100%); height: min(780px, 100%); display: flex; flex-direction: column; overflow: hidden; }
  .hl-menu .am-screen.am-narrow { width: min(720px, 100%); }
  .hl-menu .am-screen.am-fit { height: auto; max-height: min(780px, 100%); }
  .hl-menu .am-head { display: flex; align-items: center; gap: 14px; padding: 14px 18px; border-bottom: 2px solid rgba(255,255,255,.06); flex: none; min-width: 0; }
  #adventure#adventure .hl-menu .am-back { flex: none; width: 42px; height: 42px; border-radius: 11px; border: 0; background: rgba(255,255,255,.09); display: grid; place-items: center; padding: 0; }
  #adventure#adventure .hl-menu .am-back:hover { background: rgba(255,255,255,.16); }
  #adventure#adventure .hl-menu .am-back svg { width: 22px; height: 22px; }
  .hl-menu .am-title { font-weight: 900; font-size: 26px; line-height: 1.1; padding-left: 12px; border-left: 5px solid #e8341c; white-space: nowrap; }
  .hl-menu .am-head-r { margin-left: auto; display: flex; gap: 10px; align-items: center; font-weight: 800; font-size: 17px; min-width: 0; }
  .hl-menu .am-money { font-weight: 900; color: #ffe27a; white-space: nowrap; }
  .hl-menu .am-dim-t { color: #a9aec6; font-weight: 800; white-space: nowrap; }
  #adventure#adventure .hl-menu .am-nav { width: 38px; height: 38px; border-radius: 10px; border: 0; background: rgba(255,255,255,.09); font-size: 14px; }
  .hl-menu .am-body { flex: 1; min-height: 0; overflow: auto; padding: 16px 18px; scroll-padding: 12px 0 34px; overscroll-behavior: contain; scrollbar-width: thin; scrollbar-color: rgba(255,255,255,.25) transparent; }
  .hl-menu .am-foot { flex: none; padding: 12px 20px; border-top: 2px solid rgba(255,255,255,.06); color: #d4d8ea; font-weight: 700; font-size: 16px; min-height: 50px; display: flex; align-items: center; gap: 16px; }
  .hl-menu .am-desc { min-height: 66px; line-height: 1.35; }
  .hl-menu .am-inbag { margin-left: auto; white-space: nowrap; color: #a9aec6; font-weight: 800; }
  .hl-menu .am-empty { color: #8d92aa; font-weight: 800; font-size: 18px; padding: 24px 6px; }
  .hl-menu .am-sub { color: #a9aec6; font-weight: 700; font-size: 14px; }

  /* the selectable things */
  .hl-menu .am-it { cursor: pointer; border: 3px solid transparent; transition: border-color .08s, background-color .08s, transform .08s; }
  .hl-menu .am-it.sel { border-color: #d6f531; background-color: rgba(214,245,49,.11); }
  .hl-menu .under .am-it.sel { border-color: rgba(214,245,49,.45); }
  .hl-menu .am-it.dis { opacity: .45; }
  .hl-menu .am-it.nope { animation: amNope .25s; }
  @keyframes amNope { 25% { transform: translateX(-5px); } 75% { transform: translateX(5px); } }
  .hl-menu .am-row { display: flex; align-items: center; gap: 12px; padding: 10px 14px; border-radius: 11px; background: rgba(255,255,255,.04); font-weight: 800; font-size: 19px; }
  .hl-menu .am-list { display: flex; flex-direction: column; gap: 6px; }

  /* main menu */
  .hl-menu .am-side { width: 280px; max-height: 100%; overflow: auto; padding: 10px; display: flex; flex-direction: column; gap: 5px; }
  .hl-menu .am-side-head { display: flex; justify-content: space-between; align-items: baseline; gap: 10px; padding: 6px 10px 10px; border-bottom: 2px solid rgba(255,255,255,.07); margin-bottom: 4px; font-size: 17px; font-weight: 900; }
  .hl-menu .am-side-head b { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .hl-menu .am-mrow { font-size: 21px; font-weight: 900; padding: 9px 12px; background: transparent; }
  .hl-menu .am-mrow i { width: 34px; height: 34px; flex: none; border-radius: 10px; display: grid; place-items: center; background: rgba(255,255,255,.08); color: #fff; }
  .hl-menu .am-mrow.sel i { background: #d6f531; color: #151a06; }
  .hl-menu .am-mrow svg { width: 21px; height: 21px; }

  /* pictures and chips */
  .hl-menu .am-pic { display: grid; place-items: center; flex: none; overflow: hidden; }
  .hl-menu .am-pic canvas { image-rendering: pixelated; image-rendering: crisp-edges; display: block; }
  .hl-menu .am-pic canvas.fit { max-width: 100%; max-height: 100%; width: auto; height: auto; }
  .hl-menu .am-pic.wait canvas { display: none; }
  .hl-menu .am-pic.wait::before { content: ''; width: 56%; height: 50%; margin-top: 12%; border-radius: 48% 48% 42% 42%; background: #2a3050; box-shadow: -9px -11px 0 -7px #2a3050, 9px -11px 0 -7px #2a3050; animation: amWait 1s ease-in-out infinite alternate; }
  @keyframes amWait { to { opacity: .45; } }
  .hl-menu .am-pic-key { font-size: 11px; font-weight: 800; color: #a9aec6; text-align: center; word-break: break-all; }
  .hl-menu .am-pic-row { width: 64px; height: 64px; border-radius: 12px; background: radial-gradient(circle at 50% 70%, rgba(255,255,255,.12), rgba(255,255,255,.02) 70%); }
  .hl-menu .am-pic-big { width: 168px; height: 168px; }
  .hl-menu .am-pic-dex { width: 64px; height: 64px; }
  .hl-menu .am-pic-box { width: 56px; height: 56px; }
  .hl-menu .am-pic-tiny { width: 32px; height: 32px; }
  .hl-menu .am-tys { display: inline-flex; gap: 5px; flex-wrap: wrap; }
  .hl-menu .am-ty { display: inline-block; padding: 2px 9px; border-radius: 6px; font: 900 11.5px/1.45 Nunito, sans-serif; text-transform: uppercase; letter-spacing: .05em; color: #fff; text-shadow: 0 1px 0 rgba(0,0,0,.4); white-space: nowrap; }
  .hl-menu .am-hp, .hl-menu .am-xp, .hl-menu .am-sbar { flex: 1; height: 9px; background: #262b42; border-radius: 5px; overflow: hidden; box-shadow: inset 0 0 0 1px rgba(0,0,0,.4); }
  .hl-menu .am-hp i, .hl-menu .am-xp i, .hl-menu .am-sbar i { display: block; height: 100%; border-radius: 5px; }
  .hl-menu .am-xp i { background: #4aa8ff; }
  .hl-menu .am-sbar i { background: linear-gradient(90deg, #e8341c, #ff8a4a); }
  .hl-menu .am-hpl { font: 900 12px Nunito, sans-serif; color: #ffd36a; letter-spacing: .05em; flex: none; }
  .hl-menu .am-shiny { font-size: 16px; }
  .hl-menu .am-lv { color: #cfd4ea; font-weight: 900; white-space: nowrap; }

  /* party */
  .hl-menu .am-party { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
  .hl-menu .am-pc { position: relative; display: flex; align-items: center; gap: 14px; padding: 10px 14px; border-radius: 13px; background: rgba(255,255,255,.05); min-width: 0; }
  .hl-menu .am-pc-t { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 5px; }
  .hl-menu .am-l1 { display: flex; align-items: baseline; gap: 8px; min-width: 0; }
  .hl-menu .am-nm { font-size: 20px; font-weight: 900; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .hl-menu .am-l1 .am-lv { margin-left: auto; font-size: 17px; }
  .hl-menu .am-l2 { display: flex; align-items: center; gap: 8px; }
  .hl-menu .am-hpn { margin-left: auto; font-weight: 900; font-size: 14px; color: #cfd4ea; white-space: nowrap; }
  .hl-menu .am-l3 { display: flex; align-items: center; gap: 8px; }
  .hl-menu .am-pc.fnt .am-pic, .hl-menu .am-bc.fnt .am-pic, .hl-menu .am-sum-a.fnt .am-pic { filter: grayscale(1) brightness(.6); }
  .hl-menu .am-pc.fnt { background: rgba(120,40,40,.16); }
  .hl-menu .am-pc.fnt .am-nm { color: #b8b8c4; }
  .hl-menu .am-pc.fnt .am-hpn { color: #ff6b5b; }
  .hl-menu .am-lead { position: absolute; top: -8px; left: 12px; background: #fff6dc; color: #181b3a; font: 900 10px/1 Nunito, sans-serif; letter-spacing: .1em; padding: 3px 7px; border-radius: 5px; }
  .hl-menu .am-pc.swap { border-color: #d6f531; border-style: dashed; }
  .hl-menu .am-move.swap { outline: 2px dashed #d6f531; outline-offset: 1px; }
  .hl-menu .am-pc-sm { padding: 6px 10px; gap: 10px; }
  .hl-menu .am-pc-sm .am-pic-row { width: 48px; height: 48px; }
  .hl-menu .am-pc-sm .am-nm { font-size: 17px; }
  .hl-menu .am-pc-sm .am-l1 .am-lv { font-size: 15px; }
  .hl-menu .am-pc-sm .am-pc-t { gap: 3px; }
  .hl-menu .am-slot { min-height: 66px; border: 3px dashed rgba(255,255,255,.08); background: transparent; }

  /* summary */
  .hl-menu .am-sum { display: grid; grid-template-columns: minmax(250px, 320px) minmax(220px, 1fr) minmax(280px, 1.3fr); gap: 16px; align-items: start; }
  .hl-menu .am-card { background: rgba(255,255,255,.045); border-radius: 13px; padding: 14px 16px; display: flex; flex-direction: column; gap: 9px; min-width: 0; }
  .hl-menu .am-ctitle { font-weight: 900; font-size: 14px; letter-spacing: .1em; text-transform: uppercase; color: #ff8a6a; }
  .hl-menu .am-sum-stage { position: relative; display: grid; place-items: center; height: 184px; border-radius: 12px; background: radial-gradient(ellipse at 50% 85%, rgba(214,245,49,.18), rgba(255,255,255,.03) 60%); }
  .hl-menu .am-shiny.big { position: absolute; top: 8px; right: 12px; font-size: 26px; }
  .hl-menu .am-sum-name { display: flex; align-items: baseline; gap: 10px; }
  .hl-menu .am-sum-name b { font-size: 26px; font-weight: 900; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .hl-menu .am-sum-name .am-lv { margin-left: auto; font-size: 19px; }
  .hl-menu .am-sum-hp, .hl-menu .am-sum-xp { display: flex; align-items: center; gap: 8px; }
  .hl-menu .am-facts { display: grid; grid-template-columns: auto 1fr; align-items: center; gap: 6px 14px; margin: 4px 0 0; font-size: 15px; }
  .hl-menu .am-facts dt { color: #a9aec6; font-weight: 800; }
  .hl-menu .am-facts dd { margin: 0; font-weight: 800; min-width: 0; }
  .hl-menu .am-stat { display: grid; grid-template-columns: 72px 40px 1fr; align-items: center; gap: 10px; font-weight: 800; font-size: 15px; }
  .hl-menu .am-stat span { color: #cfd4ea; }
  .hl-menu .am-stat b { text-align: right; font-size: 17px; }
  .hl-menu .am-move { border-radius: 11px; background: rgba(0,0,0,.25); border-left: 5px solid var(--tc); padding: 9px 12px; display: flex; flex-direction: column; gap: 3px; }
  .hl-menu .am-mv-t { display: flex; align-items: center; gap: 8px; justify-content: space-between; }
  .hl-menu .am-mv-t b { font-size: 18px; font-weight: 900; }
  .hl-menu .am-mv-m { color: #cfd4ea; font-weight: 800; font-size: 13px; }
  .hl-menu .am-mv-d { color: #a9aec6; font-weight: 700; font-size: 13px; line-height: 1.35; }

  /* bag, mart */
  .hl-menu .am-tabs { display: flex; gap: 6px; padding: 10px 18px 0; overflow-x: auto; flex: none; scrollbar-width: none; }
  #adventure#adventure .hl-menu .am-tab { flex: none; border: 0; border-radius: 10px 10px 0 0; padding: 9px 16px; background: rgba(255,255,255,.06); font-weight: 900; font-size: 16px; color: #a9aec6; }
  #adventure#adventure .hl-menu .am-tab.on { background: rgba(214,245,49,.16); color: #fff; box-shadow: inset 0 0 0 3px #d6f531; }   /* (the chosen tab: the lime ring, as every chosen thing) */
  .hl-menu .am-items { max-width: 820px; }
  .hl-menu .am-body:has(> .am-idet) { display: flex; gap: 18px; align-items: flex-start; } .hl-menu .am-body > .am-items { flex: 1; min-width: 0; }
  .hl-menu .am-idet { position: sticky; top: 0; flex: none; width: 250px; min-height: 250px; box-sizing: border-box; display: flex; flex-direction: column; align-items: center; gap: 10px; padding: 22px 16px; border-radius: 13px; background: rgba(255,255,255,.04); text-align: center; }
  .hl-menu .am-idet:empty { visibility: hidden; }
  .hl-menu .am-ipic-big { width: 96px; height: 96px; image-rendering: pixelated; filter: drop-shadow(0 4px 0 rgba(0,0,0,.35)); }
  .hl-menu .am-idet-n { font-weight: 900; font-size: 20px; } .hl-menu .am-idet-c { font-weight: 800; font-size: 14px; color: #a9aec6; } .hl-menu .am-idet-d { margin: 0; font-weight: 700; font-size: 14.5px; line-height: 1.4; color: #cfd4ea; }
  @media (max-width: 1000px), (max-height: 520px) { .hl-menu .am-idet { display: none; } }
  .hl-menu .am-jnow { margin: 0 18px; padding: 12px 16px; border-radius: 12px; background: rgba(255,211,77,.1); box-shadow: inset 0 0 0 2px rgba(255,211,77,.35); }
  .hl-menu .am-jkick { font-weight: 900; font-size: 12px; letter-spacing: .14em; text-transform: uppercase; color: #ffd34d; }
  .hl-menu .am-jtext { margin-top: 3px; font-weight: 800; font-size: 18px; line-height: 1.35; }
  .hl-menu .am-jstep { gap: 14px; } .hl-menu .am-jstep:not(.done):not(.next) { color: #8d92aa; }
  .hl-menu .am-jmark { flex: none; width: 48px; height: 48px; margin: -4px 0; display: grid; place-items: center; border-radius: 10px; background: rgba(8,10,22,.55); font-weight: 900; font-size: 18px; color: #5e6380; }
  .hl-menu .am-jmark canvas { width: 48px; height: 48px; image-rendering: pixelated; display: block; }
  .hl-menu .am-jstep.done .am-jmark { color: #3fd06a; } .hl-menu .am-jstep.next .am-jmark { box-shadow: inset 0 0 0 2px #ffd34d; color: #ffd34d; }
  .hl-menu .am-jtx { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 1px; } .hl-menu .am-jtx b { font-weight: 800; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .hl-menu .am-jtx span { font-weight: 700; font-size: 14px; color: #8d92aa; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .hl-menu .am-jstate { flex: none; font-style: normal; font-weight: 900; font-size: 12px; letter-spacing: .08em; text-transform: uppercase; padding: 3px 9px; border-radius: 8px; background: rgba(63,208,106,.16); color: #3fd06a; }
  .hl-menu .am-jstep.next .am-jstate { background: #ffd34d; color: #10132a; }
  .hl-menu .am-secrets { display: flex; flex-direction: column; gap: 2px; padding: 4px 2px; }
  .hl-menu .am-sec-row { display: flex; gap: 14px; justify-content: center; flex-wrap: wrap; margin: 4px 0 10px; }
  .hl-menu .am-sec { display: flex; flex-direction: column; align-items: center; gap: 3px; min-width: 64px; color: #454c70; }
  .hl-menu .am-sec svg { width: 40px; height: 40px; }
  .hl-menu .am-sec span { font-size: 12px; font-weight: 800; color: #7d86a6; text-align: center; }
  .hl-menu .am-sec.on { color: #ffd24a; } .hl-menu .am-sec.on span { color: #fff; }
  .hl-menu .am-stars { display: flex; gap: 8px; justify-content: center; font-size: 28px; line-height: 1; color: #353b5c; margin-top: 4px; }
  .hl-menu .am-star.on { color: #ffd24a; text-shadow: 0 2px 0 #8a5a10; }
  .hl-menu .am-held { flex: none; width: 20px; height: 20px; margin-left: 6px; image-rendering: pixelated; vertical-align: middle; }   /* (a held item by the level) */
  .hl-menu .am-ipic { flex: none; width: 32px; height: 32px; margin: -4px 0; image-rendering: pixelated; }   /* (16 x 16 art, twice its size) */
  .hl-menu .am-irow .am-iname { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .hl-menu .am-icount, .hl-menu .am-price { font-weight: 900; color: #cfd4ea; white-space: nowrap; }
  .hl-menu .am-price { color: #ffe27a; }

  /* Pokédex */
  .hl-menu .am-search { width: 150px; min-width: 0; padding: 7px 12px; border-radius: 10px; border: 2px solid rgba(255,255,255,.16); background: rgba(8,10,22,.6); color: #fff; font: 800 16px Nunito, system-ui, sans-serif; outline: none; -webkit-appearance: none; appearance: none; }
  .hl-menu .am-search:focus { border-color: #d6f531; } .hl-menu .am-search::placeholder { color: #7d83a0; }
  #adventure#adventure .hl-menu .am-dexfilt { flex: none; min-width: 96px; height: 38px; padding: 0 12px; border-radius: 10px; border: 0; background: rgba(255,255,255,.09); font-weight: 900; font-size: 15px; color: #cfd4ea; }
  #adventure#adventure .hl-menu .am-dexfilt.on { background: rgba(214,245,49,.16); color: #fff; box-shadow: inset 0 0 0 3px #d6f531; }
  @media (max-width: 700px) { .hl-menu .am-search { width: 96px; } .hl-menu .am-dexcount { display: none; } }
  .hl-menu .am-dc[hidden] { display: none; }
  .hl-menu .am-dexcount { display: flex; gap: 14px; font-size: 16px; color: #cfd4ea; }
  .hl-menu .am-dexcount b { color: #fff; font-size: 19px; }
  .hl-menu .am-dex { display: grid; grid-template-columns: repeat(auto-fill, minmax(112px, 1fr)); gap: 10px; }
  .hl-menu .am-dc { position: relative; display: flex; flex-direction: column; align-items: center; gap: 2px; padding: 20px 6px 8px; border-radius: 12px; background: rgba(255,255,255,.05); min-width: 0; }
  .hl-menu .am-dc.none { background: rgba(255,255,255,.025); }
  .hl-menu .am-dc.none.dis { opacity: 1; }
  .hl-menu .am-dno { position: absolute; top: 4px; left: 8px; font: 900 12px Nunito, sans-serif; color: #8d92aa; }
  .hl-menu .am-dno.big { position: static; font-size: 15px; }
  .hl-menu .am-dnm { font-weight: 800; font-size: 14px; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .hl-menu .am-dc.seen .am-dnm { color: #a9aec6; }
  .hl-menu .am-dc.none .am-dnm { color: #5e6380; }
  /* the DexNav (2026-12-19): how many caught here, the chain */
  .hl-menu .am-dnc.seen .am-dnm { color: #fff; }
  .hl-menu .am-dncount { position: absolute; top: 5px; right: 7px; font-weight: 900; font-size: 14px; color: #d6f531; }
  .hl-menu .am-dnlink { position: absolute; top: 5px; left: 7px; font-weight: 900; font-size: 12px; color: #ffd24a; }
  .hl-menu .am-dnchain { padding: 2px 10px; border-radius: 99px; background: #3a2f0c; color: #ffd24a; font-weight: 800; }
  .hl-menu .am-dnchain b { color: #ffe27a; }
  .hl-menu .am-btn.am-btn-go { background: #d6f531; color: #151a06; }
  .hl-menu .am-q { font-size: 30px; font-weight: 900; color: #3b4060; }
  .hl-menu .am-ball { position: absolute; top: 6px; right: 7px; width: 12px; height: 12px; border-radius: 50%; background: linear-gradient(#e8341c 0 45%, #111 45% 55%, #fff 55%); box-shadow: 0 0 0 1.5px #111; }
  .hl-menu .am-dexentry { width: min(520px, 100%); padding: 18px; display: flex; flex-direction: column; gap: 12px; }
  .hl-menu .am-de-text { font-size: 16px; line-height: 1.45; color: #e8ebf6; padding: 10px 12px; background: rgba(255,255,255,0.05); border-radius: 10px; }
  .hl-menu .am-de-where { font-size: 14px; color: #a9aec6; font-weight: 700; }
  .hl-menu .am-opt .am-opt-l { min-width: 150px; }
  .hl-menu .am-vol { flex: 1; height: 10px; border-radius: 6px; background: rgba(255,255,255,0.12); overflow: hidden; margin: 0 12px; min-width: 120px; }
  .hl-menu .am-vol-fill { display: block; height: 100%; background: #7cc4ff; }
  .hl-menu .am-vol-v { min-width: 48px; text-align: right; font-weight: 800; }
  .hl-menu .am-de-top { display: flex; gap: 18px; align-items: center; }
  .hl-menu .am-de-top .am-pic-big { width: 140px; height: 140px; border-radius: 12px; background: rgba(255,255,255,.05); }
  .hl-menu .am-de-t { display: flex; flex-direction: column; gap: 8px; min-width: 0; }
  .hl-menu .am-de-name { font-size: 28px; font-weight: 900; }

  /* trainer card */
  .hl-menu .am-tcard { max-width: 760px; margin: 0 auto; border-radius: 16px; padding: 20px 22px; display: flex; flex-direction: column; gap: 14px;
    background: linear-gradient(135deg, rgba(232,52,28,.22), rgba(255,255,255,.04) 45%), rgba(255,255,255,.03); box-shadow: inset 0 0 0 2px rgba(255,255,255,.08); }
  .hl-menu .am-tc-hero { flex: none; width: 64px; height: 64px; image-rendering: pixelated; border-radius: 12px; background: rgba(8,10,22,.55); box-shadow: inset 0 0 0 2px rgba(255,255,255,.14); }
  .hl-menu .am-tc-who { flex: 1; min-width: 0; } .hl-menu .am-tc-sub { font-weight: 800; font-size: 14px; color: #8d92aa; }
  .hl-menu .am-tc-top { display: flex; align-items: center; justify-content: space-between; gap: 14px; flex-wrap: wrap; border-bottom: 2px solid rgba(255,255,255,.1); padding-bottom: 10px; }
  .hl-menu .am-tc-name { font-size: 32px; font-weight: 900; }
  .hl-menu .am-tc-money { font-size: 24px; font-weight: 900; color: #ffe27a; }
  .hl-menu .am-tc-facts { font-size: 18px; gap: 10px 22px; }
  .hl-menu .am-tc-enc { padding: 6px 12px; font-size: 16px; justify-content: space-between; gap: 18px; }
  .hl-menu .am-tc-go { font-size: 22px; line-height: 1; opacity: .7; }
  .hl-menu .am-nzarea { justify-content: space-between; font-size: 17px; padding: 8px 14px; }
  .hl-menu .am-nzmark { font-size: 14px; font-weight: 900; letter-spacing: 1px; text-transform: uppercase; padding: 3px 10px; border-radius: 8px; }
  .hl-menu .am-nzmark.caught { background: #2f8f4e; color: #fff; }
  .hl-menu .am-nzmark.missed { background: #a8211a; color: #fff; }
  .hl-menu .am-nzmark.none { background: rgba(255,255,255,.1); color: #cfd4ea; }
  .hl-menu .am-tc-starter { display: inline-flex; align-items: center; gap: 8px; vertical-align: middle; }
  .hl-menu .am-badges { display: grid; grid-template-columns: repeat(8, 1fr); gap: 10px; }
  .hl-menu .am-badge { display: flex; flex-direction: column; align-items: center; gap: 6px; text-align: center; font-weight: 800; font-size: 12.5px; color: #8d92aa; min-width: 0; }
  .hl-menu .am-badge span { max-width: 100%; line-height: 1.2; overflow-wrap: anywhere; }
  .hl-menu .am-badge.got { color: #fff; }
  .hl-menu .am-bdisc { width: 60px; height: 60px; border-radius: 12px; display: grid; place-items: center; font-weight: 900; font-size: 18px; color: #5e6380; background: rgba(8,10,22,.55); box-shadow: inset 0 2px 0 rgba(0,0,0,.4); }
  .hl-menu .am-bdisc canvas { width: 48px; height: 48px; image-rendering: pixelated; display: block; }
  .hl-menu .am-badge.got .am-bdisc { background: rgba(255,255,255,.1); box-shadow: inset 0 0 0 2px rgba(255,255,255,.22); }

  /* options */
  .hl-menu .am-opt { justify-content: space-between; flex-wrap: wrap; }
  .hl-menu .am-seg { display: flex; background: rgba(0,0,0,.3); border-radius: 10px; padding: 3px; gap: 3px; }
  #adventure#adventure .hl-menu .am-segb { border: 0; background: transparent; padding: 7px 14px; border-radius: 8px; font-weight: 900; font-size: 16px; color: #a9aec6; }
  #adventure#adventure .hl-menu .am-segb.on { background: rgba(214,245,49,.16); color: #fff; box-shadow: inset 0 0 0 3px #d6f531; }
  .hl-menu .am-help { margin-top: 18px; display: grid; gap: 8px; color: #a9aec6; font-weight: 700; }
  .hl-menu kbd { font: 900 13px Nunito, sans-serif; background: rgba(255,255,255,.1); border-radius: 6px; padding: 2px 7px; color: #fff; }
  .hl-menu .am-opt-v { display: flex; gap: 6px; align-items: center; color: #a9aec6; font-weight: 800; }   /* (Options → Controls: the keys of a row) */
  .hl-menu .am-opt-v kbd { font-size: 15px; min-width: 22px; text-align: center; }

  /* PC box */
  .hl-menu .am-pcbox { display: grid; grid-template-columns: minmax(260px, 340px) 1fr; gap: 16px; align-items: start; }
  .hl-menu .am-pane { display: flex; flex-direction: column; gap: 10px; min-width: 0; }
  .hl-menu .am-pparty { display: flex; flex-direction: column; gap: 7px; }
  .hl-menu .am-boxgrid { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 8px; }
  .hl-menu .am-boxbar { display: flex; align-items: center; gap: 10px; min-height: 38px; }
  .hl-menu .am-boxbar .am-ctitle { margin-right: auto; }
  .hl-menu .am-boxof { font-weight: 900; font-size: 14px; color: #cfd4ea; }
  @media (max-height: 520px) { .hl-menu .am-body { scroll-padding-bottom: 14px; } .hl-menu .am-foot[hidden] { display: none; } }   /* (a phone: less room to give away) */
  @media (max-height: 800px) {   /* (a 720p screen: six party rows and a whole box of five rows fit without scrolling) */
    .hl-menu .am-pcbox .am-pparty { gap: 5px; } .hl-menu .am-pcbox .am-pparty .am-pc-sm { padding: 3px 10px; }
    .hl-menu .am-pcbox .am-pparty .am-pc-sm .am-l2 .am-tys { display: none; } .hl-menu .am-pcbox .am-pparty .am-slot { min-height: 56px; }
  }
  .hl-menu .am-bc.am-hole { min-height: 86px; background: rgba(255,255,255,.02); box-shadow: inset 0 0 0 2px rgba(255,255,255,.05); }
  .hl-menu .am-bc { position: relative; display: flex; flex-direction: column; align-items: center; padding: 6px 4px 5px; border-radius: 11px; background: rgba(255,255,255,.05); }
  .hl-menu .am-bc-lv { font-weight: 900; font-size: 12.5px; color: #cfd4ea; }
  .hl-menu .am-shiny.sm { position: absolute; top: 3px; right: 5px; font-size: 12px; }

  /* modals */
  .hl-menu .am-modal { width: min(560px, 100%); max-height: 100%; display: flex; flex-direction: column; gap: 10px; padding: 16px; box-shadow: 0 12px 40px rgba(0,0,0,.6), inset 0 0 0 2px rgba(255,255,255,.14); }
  .hl-menu .am-small { width: min(320px, 100%); }
  .hl-menu .am-mtitle { font-weight: 900; font-size: 19px; line-height: 1.3; padding: 2px 4px 4px; }
  .hl-menu .am-modal .am-list { overflow: auto; min-height: 0; }
  .hl-menu .am-choice { font-size: 19px; }
  .hl-menu .am-btns { display: flex; gap: 8px; justify-content: flex-end; flex: none; }
  .hl-menu .am-btn { padding: 9px 20px; border-radius: 11px; background: rgba(255,255,255,.08); font-weight: 900; font-size: 17px; text-align: center; }
  .hl-menu .am-btn.am-ok { background: #d6f531; color: #151a06; }
  .hl-menu .am-it.am-danger.sel { border-color: #ff6a4a; background-color: #a8211a; }   /* (a choice that destroys: the one red fill) */
  .hl-menu .am-qty { width: min(380px, 100%); }
  .hl-menu .am-qrow { display: flex; align-items: center; justify-content: center; gap: 18px; }
  #adventure#adventure .hl-menu .am-qbtn { width: 52px; height: 52px; border-radius: 50%; border: 0; background: rgba(255,255,255,.1); font-size: 28px; font-weight: 900; line-height: 1; }
  #adventure#adventure .hl-menu .am-qbtn:active { background: #d6f531; color: #151a06; }
  .hl-menu .am-qval { font-size: 36px; font-weight: 900; min-width: 110px; text-align: center; font-variant-numeric: tabular-nums; }
  .hl-menu .am-qtot { text-align: center; font-weight: 900; font-size: 18px; color: #ffe27a; }
  .hl-menu .am-qnote { text-align: center; font-weight: 700; color: #a9aec6; font-size: 14px; }
  .hl-menu .am-choose { width: min(480px, 100%); }
  .hl-menu .am-forget { width: min(560px, 100%); }
  .hl-menu .am-modal > .am-list { min-height: 0; overflow-y: auto; flex: 0 1 auto; }
  .hl-menu .am-lvl { width: min(520px, 100%); }
  .hl-menu .am-lvhead { display: flex; align-items: center; gap: 16px; padding: 2px 2px 8px; }
  .hl-menu .am-pic-big { width: 112px; height: 112px; flex: none; border-radius: 18px; background: radial-gradient(circle at 50% 70%, rgba(214,245,49,.22), rgba(255,255,255,.03) 70%); }
  .hl-menu .am-pic-big canvas { width: 100%; height: 100%; object-fit: contain; image-rendering: pixelated; }
  .hl-menu .am-lvt { display: flex; flex-direction: column; gap: 6px; }
  .hl-menu .am-lvnm { font-size: 22px; font-weight: 900; line-height: 1.2; }
  .hl-menu .am-lvup { font-size: 20px; font-weight: 900; color: #d6f531; }
  .hl-menu .am-lvstats { display: grid; grid-template-columns: 1fr 1fr; gap: 4px 18px; padding: 8px 6px 4px; }
  .hl-menu .am-lvrow { display: grid; grid-template-columns: 1fr auto 44px; align-items: baseline; gap: 8px; font-size: 16px; }
  .hl-menu .am-lvk { color: #aab; font-weight: 700; } .hl-menu .am-lvv { font-weight: 900; text-align: right; } .hl-menu .am-lvd { color: #6be38a; font-weight: 900; }
  .hl-menu .am-fmove { font-size: 17px; gap: 10px; }
  .hl-menu .am-fmove .am-ty { min-width: 74px; text-align: center; }
  .hl-menu .am-fm-n { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .hl-menu .am-fm-m { color: #cfd4ea; font-size: 13.5px; white-space: nowrap; }
  .hl-menu .am-fmove.new { margin-bottom: 6px; background: rgba(214,245,49,.08); box-shadow: inset 0 0 0 2px rgba(214,245,49,.3); }
  .hl-menu .am-newtag { background: #d6f531; color: #1a1d10; font: 900 10.5px/1 Nunito, sans-serif; padding: 4px 6px; border-radius: 5px; letter-spacing: .08em; }
  .hl-menu .am-fdesc { min-height: 44px; color: #a9aec6; font-weight: 700; font-size: 14px; line-height: 1.35; padding: 0 4px; }

  /* the message line (as the overworld's text box) */
  .hl-menu .am-msg { position: absolute; left: 50%; bottom: 4vh; transform: translateX(-50%); width: min(760px, calc(100% - 24px)); padding: 14px 22px; z-index: 5;
    color: #fff; font: 800 clamp(15px, 2vw, 21px) Nunito, sans-serif; }   /* (the frame and fill: uiskin.js) */
  .hl-menu .am-msg[hidden] { display: none; }

  /* small screens */
  @media (max-width: 900px) {
    .hl-menu .am-sum { grid-template-columns: 1fr 1fr; }
    .hl-menu .am-sum-a { grid-row: span 2; }
  }
  @media (max-width: 700px) {
    .hl-menu .am-layer { padding: 8px; }
    .hl-menu .am-layer.k-side { padding: 10px; }
    .hl-menu .am-party { grid-template-columns: 1fr; gap: 9px; }
    .hl-menu .am-sum { grid-template-columns: 1fr; }
    .hl-menu .am-sum-a { grid-row: auto; }
    .hl-menu .am-pcbox { grid-template-columns: 1fr; }
    .hl-menu .am-pparty { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
    .hl-menu .am-pparty .am-pc-sm .am-l2 .am-tys { display: none; }
    .hl-menu .am-pparty .am-pc-sm { padding: 5px 7px; gap: 7px; }
    .hl-menu .am-pparty .am-pic-row { width: 38px; height: 38px; }
    .hl-menu .am-pparty .am-nm { font-size: 15px; }
    .hl-menu .am-pparty .am-l1 .am-lv { font-size: 13px; }
    .hl-menu .am-pparty .am-slot { min-height: 56px; }
    .hl-menu .am-badges { grid-template-columns: repeat(4, 1fr); }
    .hl-menu .am-dex { grid-template-columns: repeat(auto-fill, minmax(92px, 1fr)); gap: 8px; }
    .hl-menu .am-pic-dex { width: 52px; height: 52px; }
    .hl-menu .am-boxgrid { gap: 6px; } .hl-menu .am-bc.am-hole { min-height: 73px; }
    .hl-menu .am-pic-box { width: 46px; height: 46px; }
    .hl-menu .am-title { font-size: 22px; }
    .hl-menu .am-head { padding: 10px 12px; gap: 10px; }
    .hl-menu .am-body { padding: 12px; }
    .hl-menu .am-foot { padding: 10px 14px; font-size: 14.5px; }
    .hl-menu .am-tc-name { font-size: 26px; }
    .hl-menu .am-tc-facts { font-size: 16px; }
    .hl-menu .am-tcard { padding: 16px; }
    .hl-menu .am-de-top { flex-direction: column; text-align: center; }
    .hl-menu .am-de-t { align-items: center; }
  }
  @media (max-height: 520px) {
    .hl-menu .am-layer { padding: 8px; }
    .hl-menu .am-layer.k-side { padding: 8px; }
    .hl-menu .am-head { padding: 7px 12px; }
    #adventure#adventure .hl-menu .am-back { width: 36px; height: 36px; }
    .hl-menu .am-title { font-size: 21px; }
    .hl-menu .am-body { padding: 10px 12px; }
    .hl-menu .am-foot { padding: 7px 14px; min-height: 38px; font-size: 14px; }
    .hl-menu .am-desc { min-height: 44px; }
    .hl-menu .am-mrow { padding: 1px 10px; font-size: 17px; }
    .hl-menu .am-mrow i { width: 28px; height: 28px; }
    .hl-menu :is(.am-forget, .am-lvl) .am-pic-big { width: 60px; height: 60px; border-radius: 12px; }
    .hl-menu .am-lvhead { gap: 10px; padding-bottom: 0; }
    .hl-menu .am-fdesc { font-size: 13px; }
    .hl-menu .am-side { gap: 2px; padding: 8px; }
    .hl-menu .am-side-head { padding: 2px 8px 6px; }
    .hl-menu .am-party { gap: 8px; }
    .hl-menu .am-pc { padding: 5px 10px; }
    .hl-menu .am-pic-row { width: 46px; height: 46px; }
    .hl-menu .am-nm { font-size: 17px; }
    .hl-menu .am-sum-stage { height: 120px; }
    .hl-menu .am-pic-big { width: 112px; height: 112px; }
    .hl-menu .am-tabs { padding-top: 6px; }
    #adventure#adventure .hl-menu .am-tab { padding: 6px 12px; font-size: 14px; }
    .hl-menu .am-row { padding: 7px 12px; font-size: 17px; }
    .hl-menu .am-modal { padding: 10px 12px; gap: 7px; }
    .hl-menu .am-mtitle { font-size: 16px; }
    #adventure#adventure .hl-menu .am-qbtn { width: 42px; height: 42px; }
    .hl-menu .am-qval { font-size: 28px; }
  }
  /* A phone held sideways (the blind judges, 2026-12-06: "key content hides below a fade"): the main menu in two columns so Options
     and Close are on it; the summary in three columns with its moves; the trainer card with its badges beside the facts; the move to
     forget with the new move on top and the four in two columns; a party to choose from in two columns. */
  @media (max-height: 520px) and (min-width: 560px) {
    .hl-menu .am-side { width: min(430px, 100%); display: grid; grid-template-columns: 1fr 1fr; gap: 4px 6px; align-content: start; }
    .hl-menu .am-side-head { grid-column: 1 / -1; }
    .hl-menu .am-mrow { padding: 5px 10px; }
    .hl-menu .am-sum { grid-template-columns: minmax(170px, .85fr) minmax(170px, .8fr) minmax(230px, 1.25fr); gap: 8px; }
    .hl-menu .am-sum-a { grid-row: auto; }
    .hl-menu .am-sum .am-card { padding: 8px 10px; gap: 5px; }
    .hl-menu .am-sum-stage { height: 76px; }
    .hl-menu .am-sum-stage .am-pic-big { width: 72px; height: 72px; background: none; }
    .hl-menu .am-sum-name b { font-size: 19px; } .hl-menu .am-sum-name .am-lv { font-size: 15px; }
    .hl-menu .am-sum .am-facts { font-size: 13px; gap: 3px 10px; }
    .hl-menu .am-stat { grid-template-columns: 58px 30px 1fr; gap: 6px; font-size: 13.5px; }
    .hl-menu .am-move { padding: 5px 9px; gap: 1px; } .hl-menu .am-mv-t b { font-size: 15px; } .hl-menu .am-mv-m { font-size: 12px; }
    .hl-menu .am-sum .am-mv-d { display: none; }
    .hl-menu .am-screen.am-narrow:has(.am-tcard) { width: min(820px, 100%); }
    .hl-menu .am-tcard { display: grid; grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr); grid-template-rows: auto auto 1fr; gap: 6px 18px; padding: 12px 14px; max-width: none; }
    .hl-menu .am-tcard > .am-tc-top { grid-column: 1; grid-row: 1; padding-bottom: 6px; } .hl-menu .am-tcard > .am-facts { grid-column: 1; grid-row: 2 / 4; font-size: 14.5px; gap: 5px 14px; }
    .hl-menu .am-tcard > .am-ctitle { grid-column: 2; grid-row: 1; align-self: end; } .hl-menu .am-tcard > .am-badges { grid-column: 2; grid-row: 2 / 4; grid-template-columns: repeat(4, 1fr); gap: 6px; align-content: start; }
    .hl-menu .am-tc-hero { width: 48px; height: 48px; } .hl-menu .am-tc-name { font-size: 22px; } .hl-menu .am-tc-money { font-size: 18px; }
    .hl-menu .am-tcard .am-bdisc { width: 44px; height: 44px; border-radius: 10px; } .hl-menu .am-tcard .am-bdisc canvas { width: 36px; height: 36px; } .hl-menu .am-tcard .am-badge { font-size: 11px; gap: 3px; }
    .hl-menu .am-forget { width: min(700px, 100%); }
    .hl-menu .am-flist { display: grid; grid-template-columns: 1fr 1fr; gap: 5px 6px; }
    .hl-menu .am-flist .am-fmove.new { grid-column: 1 / -1; margin-bottom: 2px; }
    .hl-menu .am-flist .am-fmove { padding: 6px 10px; font-size: 15.5px; } .hl-menu .am-flist .am-fmove .am-ty { min-width: 60px; }
    .hl-menu .am-fdesc { max-height: 3.9em; overflow: hidden; }
    .hl-menu .am-choose { width: min(720px, 100%); }
    .hl-menu .am-choose > .am-list { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
    /* (round 4, the blind judges on a phone: "the six-member party never fits", "3.5 items per pocket", "Ability hidden under the fade while
       the stats column has an empty block". The party's cards are tighter, so three rows fit; a pocket's items and a run's areas stand in
       two columns; the summary's picture sits beside the name, not over it, so the facts under it are on the screen.) */
    .hl-menu .am-party { gap: 6px 8px; } .hl-menu .am-party .am-pc { padding: 3px 10px; gap: 10px; } .hl-menu .am-party .am-pic-row { width: 42px; height: 42px; }
    .hl-menu .am-party .am-pc-t { gap: 2px; } .hl-menu .am-party .am-nm { font-size: 16px; } .hl-menu .am-party .am-l1 .am-lv { font-size: 14.5px; }
    .hl-menu .am-list:is(.am-items, .am-nzareas) { display: grid; grid-template-columns: 1fr 1fr; gap: 5px 8px; }
    .hl-menu .am-sum-a { display: grid; grid-template-columns: 58px minmax(0, 1fr); gap: 4px 10px; align-content: start; }
    .hl-menu .am-sum-a > * { grid-column: 1 / -1; }
    .hl-menu .am-sum-a > .am-sum-stage { grid-column: 1; grid-row: 1 / span 2; height: 58px; }
    .hl-menu .am-sum-a > .am-sum-stage .am-pic-big { width: 58px; height: 58px; }
    .hl-menu .am-sum-a > .am-sum-name { grid-column: 2; grid-row: 1; align-self: end; } .hl-menu .am-sum-a > .am-tys { grid-column: 2; grid-row: 2; align-self: start; }
  }
  `;
  document.head.append(style);
}
