// Before a battle: the map wheel, with every map the battle may be fought on round it and an arrow at the top, as the roulette that
// picks the field at the anime's Pokémon League; then the map it stopped on, its picture and what is known of it, where you pick
// who goes out first (or your four, in Pick 4). Used by main.js's startBattle; styles: main.css (#mapWheel, #mapIntro).
import { FIELDS } from '/offline/js/field-data.js';
import { fieldFit } from '/offline/js/field-fit.js';
import { THUMBS } from '/offline/js/map-data.js';
import { playSfx, uiBlip } from '/shared/audio.js';

/** The spin: its length, and the whole turns it makes. It slows all the way, the last slices going by one at a time. */
const SPIN_MS = 6000;
const TURNS = 5;
const spinEase = t => 1 - (1 - t) ** 4;
/** The map it stopped on shows this long before the wheel makes way for it. */
const HOLD_MS = 1400;
const FADE_MS = 260;
/** A click this soon after the wheel opens is the end of a double click on "Vào trận", not one to stop it. */
const DOUBLE_CLICK_MS = 500;
/** The longest wait for the maps' pictures and the font before the wheel spins without them. */
const ART_WAIT_MS = 1500;
/** Ticks closer together than this run into one noise. */
const TICK_SOUND_MS = 70;
/** How far the arrow is pushed aside by a peg, degrees, and how much of that is left a frame later. */
const ARROW_PUSH = 24;
const ARROW_SPRING = 0.82;
/** The middle's radius, part of the wheel's: there the map under the arrow shows whole. */
const HUB = 0.36;
const DISPLAY_FONT = '"Barlow Condensed", "Arial Narrow", sans-serif';

const wait = ms => new Promise(done => setTimeout(done, ms));
const element = (tag, className = '', text = '') => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
};

/** A dialog over the page: a full-screen shade with a box. */
function dialog(id, label) {
  const shade = element('div', 'mapshade'), box = element('div', 'box');
  shade.id = id;
  shade.setAttribute('role', 'dialog');
  shade.setAttribute('aria-modal', 'true');
  shade.setAttribute('aria-label', label);
  shade.tabIndex = -1;
  shade.append(box);
  document.body.append(shade);
  shade.focus();
  return { shade, box };
}

// ---------- the wheel ----------

/**
 * Draws the wheel's disc: a slice for each map, clockwise from the top, showing a part of its picture, its number at the rim.
 * @param {HTMLCanvasElement} canvas
 * @param {import('./map-data.js').BattleMap[]} maps
 * @param {HTMLImageElement} thumbs  the sheet of their small pictures (THUMBS); until it has loaded the slices show their colour
 * @param {number} size  the disc's width on the page, px
 * @param {number} won   the slice it stopped on (the others are dimmed), or -1
 */
function drawDisc(canvas, maps, thumbs, size, won) {
  const dpr = Math.min(3, window.devicePixelRatio || 1), context = canvas.getContext('2d');
  canvas.width = canvas.height = Math.round(size * dpr);
  context.setTransform(dpr, 0, 0, dpr, 0, 0);
  context.translate(size / 2, size / 2);
  context.imageSmoothingQuality = 'high';
  // from the outside in: the rim with its pegs, the band of numbers, the pictures, the middle
  const slice = (2 * Math.PI) / maps.length, rim = Math.max(7, size * 0.022), band = size / 2 - rim, numberPx = Math.min(22, band * slice * 0.56);
  const outer = band - numberPx * 1.35, inner = (HUB * size) / 2, length = outer - inner, cell = thumbs.naturalWidth / THUMBS.columns;
  /** The part of a ring that slice i takes, its middle up. */
  const wedge = (from, to) => {
    context.beginPath();
    context.arc(0, 0, to, -Math.PI / 2 - slice / 2, -Math.PI / 2 + slice / 2);
    context.arc(0, 0, from, -Math.PI / 2 + slice / 2, -Math.PI / 2 - slice / 2, true);
    context.closePath();
  };
  context.fillStyle = '#0b0c10';
  context.beginPath();
  context.arc(0, 0, size / 2, 0, 2 * Math.PI);
  context.fill();
  maps.forEach((map, i) => {
    context.save();
    context.rotate((i + 0.5) * slice);
    context.globalAlpha = won < 0 || won === i ? 1 : 0.25;
    wedge(inner, band);
    context.fillStyle = `color-mix(in srgb, ${map.color} 70%, #0b0c10)`;
    context.fill();
    context.font = `800 ${numberPx}px ${DISPLAY_FONT}`;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillStyle = '#fff';
    context.fillText(map.no, 0, -(band + outer) / 2 + 0.5);
    if (cell) {
      context.save();
      wedge(inner, outer);
      context.clip();
      const at = map.no - 1;
      context.drawImage(thumbs, (at % THUMBS.columns) * cell, Math.floor(at / THUMBS.columns) * cell, cell, cell, -length / 2, -outer, length, length);
      context.restore();
    }
    context.restore();
  });
  // the lines between the slices, and the pegs on the rim that push the arrow
  for (let i = 0; i < maps.length; i++) {
    const angle = i * slice - Math.PI / 2, [x, y] = [Math.cos(angle), Math.sin(angle)];
    context.strokeStyle = '#0b0c10';
    context.lineWidth = Math.max(1, size / 400);
    context.beginPath();
    context.moveTo(x * inner, y * inner);
    context.lineTo(x * band, y * band);
    context.stroke();
    context.fillStyle = '#ffd23f';
    context.beginPath();
    context.arc(x * (size / 2 - rim / 2), y * (size / 2 - rim / 2), rim * 0.24, 0, 2 * Math.PI);
    context.fill();
  }
  if (won >= 0) {
    context.rotate((won + 0.5) * slice);
    wedge(inner + 1, band - 1);
    context.strokeStyle = '#ffd23f';
    context.lineWidth = 3;
    context.stroke();
  }
}

/**
 * Spins the wheel: one of the maps, each as likely. A click or a key stops it on its map at once.
 * @param {import('./map-data.js').BattleMap[]} maps
 * @returns {Promise<import('./map-data.js').BattleMap>}
 */
export async function spinForMap(maps) {
  const target = Math.floor(Math.random() * maps.length), slice = 360 / maps.length;
  const { shade, box } = dialog('mapWheel', 'Vòng quay map');
  const wheel = element('div', 'wheel'), disc = element('canvas', 'disc'), hub = element('div', 'hub'), arrow = element('i', 'arrow');
  const now = element('div', 'now'), number = element('b'), name = element('span'), say = element('div', 'sr');
  const thumbs = new Image();
  wheel.style.setProperty('--hub', HUB);
  hub.style.backgroundImage = `url(${THUMBS.url})`;
  hub.style.backgroundSize = `${THUMBS.columns * 100}% auto`;
  say.setAttribute('aria-live', 'polite');
  wheel.append(disc, hub, arrow);
  now.append(number, name);
  box.append(element('h2', 'title', 'Vòng quay map'), wheel, now, element('p', 'hint', `${maps.length} map · chạm để dừng ngay`), say);
  new Image().src = maps[target].picture;   // (the screen after this one shows it)

  // degrees clockwise; it stops with the arrow somewhere over the map's slice, not always its middle
  const from = -360 * Math.random(), to = 360 * TURNS - (target + 0.2 + 0.6 * Math.random()) * slice;
  let angle = from, under = -1, push = 0, tickedAt = 0, won = -1;
  const draw = () => { if (wheel.clientWidth) drawDisc(disc, maps, thumbs, wheel.clientWidth, won); };   // (its pictures may load after it has closed)
  const show = () => {
    disc.style.transform = `rotate(${angle}deg)`;
    arrow.style.transform = `translateX(-50%) rotate(${-ARROW_PUSH * push}deg)`;
    const i = Math.floor((((-angle % 360) + 360) % 360) / slice) % maps.length;
    if (i === under) return;
    const map = maps[under = i], thumb = map.no - 1;
    push = 1;
    if (performance.now() - tickedAt > TICK_SOUND_MS) { uiBlip(0.5); tickedAt = performance.now(); }
    number.textContent = `Map ${map.no}`;
    name.textContent = map.name;
    hub.style.backgroundPosition = `${((thumb % THUMBS.columns) / (THUMBS.columns - 1)) * 100}% ${(Math.floor(thumb / THUMBS.columns) / (THUMBS.rows - 1)) * 100}%`;
  };
  const openedAt = performance.now();
  thumbs.onload = draw;
  thumbs.src = THUMBS.url;
  await Promise.race([Promise.allSettled([thumbs.decode(), document.fonts.load(`800 16px ${DISPLAY_FONT}`)]), wait(ART_WAIT_MS)]);
  const resized = new ResizeObserver(draw);
  resized.observe(wheel);

  return new Promise(done => {
    let frame = 0, timer = 0;
    const leave = () => {
      clearTimeout(timer);
      resized.disconnect();
      shade.onclick = shade.onkeydown = null;
      shade.classList.add('gone');
      setTimeout(() => shade.remove(), FADE_MS);
      done(maps[target]);
    };
    const land = () => {
      cancelAnimationFrame(frame);
      angle = to; push = 0; show(); push = 0; show();
      won = target;
      draw();
      shade.classList.add('won');
      say.textContent = `Map ${maps[target].no}: ${maps[target].name}`;
      playSfx('crowd_cheer', 0.5);
      timer = setTimeout(leave, HOLD_MS);
    };
    shade.onclick = shade.onkeydown = () => { if (performance.now() - openedAt > DOUBLE_CLICK_MS) won < 0 ? land() : leave(); };
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return land();
    const startedAt = performance.now();
    const spin = at => {
      const t = Math.min(1, Math.max(0, (at - startedAt) / SPIN_MS));
      if (t >= 1) return land();
      angle = from + (to - from) * spinEase(t);
      push *= ARROW_SPRING;
      show();
      frame = requestAnimationFrame(spin);
    };
    frame = requestAnimationFrame(spin);
  });
}

// ---------- the map it stopped on ----------

/** How a Pokémon suits a field, as a line under its card (nothing on a plain map). */
function fitNote(field, mon) {
  const fit = fieldFit(field, mon);
  if (!fit.note) return null;
  return element('small', 'fieldnote' + (fit.good ? ' good' : fit.bad ? ' bad' : ''), (fit.good ? '▲ ' : fit.bad ? '▼ ' : '') + fit.note);
}

/**
 * Shows the map: its picture, what is known of it, and your Pokémon to pick from, in the order they go out.
 * @param {import('./map-data.js').BattleMap} map
 * @param {object} choice
 * @param {import('./arena-floor.js').ArenaFloor} [choice.floor]  what the arena's floor does in this battle, if it does anything
 * @param {string[]} choice.mine   your team's keys, in its order
 * @param {number} choice.count    how many to pick: the first out (two in Doubles), or the four that fight in Pick 4
 * @param {string[]} [choice.foe]  the other team, shown in Pick 4, where nobody is picked for you to start with
 * @param {(key: string) => { name: string, art: Node, mon: { types: string[], dex?: string, flies?: boolean } }} choice.cardOf
 * @returns {Promise<string[] | null>} the ones picked, in order; null: cancelled
 */
export function introduceMap(map, { floor = null, mine, count, foe = null, cardOf }) {
  const { shade, box } = dialog('mapIntro', `Map ${map.no}: ${map.name}`);
  const picture = element('figure', 'mappic'), image = element('img'), caption = element('figcaption');
  box.style.setProperty('--mc', map.color);
  image.src = map.picture;
  image.alt = '';
  caption.append(element('b', 'no', `Map ${map.no}`), element('strong', '', map.name), element('span', '', map.region));
  picture.append(image, caption);
  const info = element('div', 'mapinfo'), effect = map.field ? FIELDS[map.field] : floor;
  info.append(element('p', '', map.about), element('span', 'effect' + (effect ? ' on' : ''), effect ? `${effect.icon} Sân có hiệu ứng` : 'Không có hiệu ứng sân'));
  if (floor) info.append(element('p', '', floor.help));
  const choose = element('div', 'mapchoose'), row = element('div', 'row'), buttons = element('div', 'go');
  const go = element('button', 'primary big'), back = element('button', 'ghost', 'Huỷ');
  const chosen = foe ? [] : mine.slice(0, count);
  const cards = mine.map(key => {
    const { name, art, mon } = cardOf(key), card = element('button', 'mapcard flat'), order = element('i', 'order'), note = fitNote(map.field, mon);
    card.type = 'button';
    card.append(art, element('span', 'nm', name), ...(note ? [note] : []), order);
    card.onclick = () => {
      const at = chosen.indexOf(key);
      if (at >= 0) { if (count > 1) chosen.splice(at, 1); }
      else { if (chosen.length === count) chosen.pop(); chosen.push(key); }
      draw();
    };
    return card;
  });
  const draw = () => {
    cards.forEach((card, i) => {
      const at = chosen.indexOf(mine[i]);
      card.setAttribute('aria-pressed', String(at >= 0));
      card.lastChild.textContent = at >= 0 ? at + 1 : '';
    });
    go.disabled = chosen.length !== count;
    go.textContent = count > 1 ? `Vào trận (${chosen.length}/${count})` : 'Vào trận';
  };
  go.type = back.type = 'button';
  buttons.append(back, go);
  if (foe) {
    const foes = element('div', 'foes');
    foes.append(...foe.map(key => { const { name, art } = cardOf(key), one = element('span'); one.title = name; one.append(art); return one; }));
    choose.append(element('h3', '', 'Đội của đối thủ'), foes);
  }
  row.append(...cards);
  choose.append(element('h3', '', foe ? `Chọn ${count} Pokémon, con đầu tiên ra trước` : count > 1 ? `Chọn ${count} Pokémon ra trận đầu` : 'Chọn Pokémon ra trận đầu'), row, buttons);
  box.append(picture, info, choose);
  draw();
  return new Promise(done => {
    const end = value => { shade.remove(); done(value); };
    go.onclick = () => end([...chosen]);
    back.onclick = () => end(null);
    go.focus({ preventScroll: true });   // (not in Pick 4, where it waits for your four)
  });
}
