// Changes of form made in light, as most are in the anime: the body turns into light with colours drifting over it, its shape flows into
// the new one, and the light leaves it. What brings the change (a disc, a flower, a mirror), its colours and what is drawn round it are
// each species' own: scenes-legends.js, scenes-short.js. Built on playScene (form-scenes.js).
import { between, burstSparks, glow, middleOf, rgba } from './origin-moves.js';
import { darken, nameIt, pictureOf, playScene, pose, puff, smooth, uneven } from './form-scenes.js';

const TAU = Math.PI * 2;
const WHITE = [255, 255, 255];
const SMALLEST_ROOM = 19;   // (px: what is drawn round a tiny one would not be seen at its own size)
const FULL_LIGHT = 0.94;    // (its lines still show)
const DARK = 0.45;
const PATCHES = 14;
const shown = new WeakSet();   // (those that have changed before in this battle)

/** The height, in px, that what is drawn round a fighter goes by. */
export const roomOf = f => Math.max(f.bodyH, SMALLEST_ROOM);
const mix = (from, to, k) => from + (to - from) * k;
/** Which way it faces: 1 right, -1 left. */
export const sideOf = f => (Math.cos(f.ang || 0) < 0 ? -1 : 1);
/** The colours of a spark of this light. */
export const specks = rgb => [[0, WHITE, 1], [0.4, rgb, 1], [1, rgb, 0]];
/** '#rrggbb' as [r, g, b]. */
export const rgbOf = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));

/**
 * @typedef {object} Look  a change of form made in light
 * @property {{ come?: number, light: number, turn: number, fade: number }} ticks  what brings it on comes; the body lights up; its shape
 *   flows into the new one; the light leaves it
 * @property {number[]} base  the light's colour ([r, g, b]) @property {number[][]} flow  the colours drifting over it
 * @property {number[]} halo  the colour round its edges
 * @property {{ come?: number, light: number, turn: number, fade: number }} [again]  its ticks from the second time in a battle on, one of those
 *   that go back and forth: the battle does not wait for it again
 * @property {number} [peak]  how much of the body the light takes (1: all of it)
 * @property {boolean} [waits]  the battle waits for it, darkened, and the camera comes close; if not, the battle goes on round it
 * @property {number} [dark]  how much darker the rest gets, if it waits
 * @property {(ctx: CanvasRenderingContext2D, st: State, frame: number) => void} [back]  what is drawn behind the body
 * @property {(ctx: CanvasRenderingContext2D, st: State, frame: number) => void} [front]  what is drawn over it
 * @property {Record<string, (st: State, t: number) => void>} [on]  what else each tick of a part does (t: from 1)
 * @property {Record<string, [string, number, number][]>} [sounds]  the sounds each part begins with: name, volume, pitch
 * @property {string[]} [ends]  the poses it may take in the end
 * @property {string} [says]  what is written over it, in place of its new name
 *
 * @typedef {object} State
 * @property {number} come @property {number} light @property {number} turn @property {number} fade  how far each part is (0 … 1)
 * @property {number} aura  the light there is (0 … 1) @property {object} body  how the body is drawn (bodyOfLight)
 * @property {number} h  the height what is drawn round it goes by, the same all along
 * @property {() => { x: number, y: number, w: number, h: number }} at  the middle of its body and its size as they are drawn now
 * @property {(ahead: number, up: number) => { x: number, y: number }} on  a point of its body: ahead of its middle (1: its front edge),
 *   up from its feet (1: its top)
 */

/**
 * Plays a change of form made in light.
 * @param {object} b  the engine's battle @param {object} f  the fighter @param {() => void} change  gives it its other form
 * @param {Look} look
 */
export function changeInLight(b, f, change, look) {
  if (look.again && shown.has(f)) look = { ...look, ticks: look.again, waits: false };
  shown.add(f);
  const st = { come: 0, light: 0, turn: 0, fade: 0, aura: 0, body: null, h: roomOf(f),
    at() {
      const { box, was, become } = st.body, now = box || { x: 0, y: -f.bodyH / 2, w: f.bodyH, h: f.bodyH }, old = was?.box || now, of = side => mix(old[side], now[side], become);
      return { x: f.x + of('x'), y: f.y - f.z + of('y'), w: of('w'), h: of('h') };
    },
    on(ahead, up) { const { x, y, w, h } = st.at(); return { x: x + sideOf(f) * ahead * w / 2, y: y + h * (0.5 - up) }; },
  }, layer = look.waits ? 'top' : 'depth';
  return playScene(b, f, scene => {
    if (look.back) scene.show(layer, (ctx, frame) => look.back(ctx, st, frame), () => f.y - 0.4);
    st.body = bodyOfLight(b, f, scene, look, layer, box => { if (!st.turn) st.h = Math.max(st.h, box.h * 0.85); });
    if (look.front) scene.show(layer, (ctx, frame) => look.front(ctx, st, frame), () => f.y + 0.4);
    return changes(b, f, change, look, st, scene);
  }, undefined, !!look.waits);
}

function* changes(b, f, change, look, st, scene) {
  const { body } = st, dark = look.waits ? look.dark ?? DARK : 0, peak = look.peak ?? FULL_LIGHT;
  function* part(name, step) {
    const ticks = look.ticks[name] || 0;
    if (ticks) for (const [sound, volume, pitch] of look.sounds?.[name] || []) b.sfx?.(sound, volume, f.x, pitch);
    for (let t = 1; t <= ticks; t++) {
      st[name] = t / ticks;
      step?.(st[name]);
      st.aura = st.light * (1 - st.fade); body.light = peak * smooth(st.light) * (1 - smooth(st.fade * 1.5));
      look.on?.[name]?.(st, t);
      yield;
    }
    st[name] = 1;
  }
  if (look.waits) scene.closeUp();
  pose(f, ['Charge', 'Idle'], { loop: true });
  yield* part('come', p => darken(b, dark * p));
  yield* part('light', p => darken(b, dark * (look.ticks.come ? 1 : p)));
  body.keep();
  change();
  Object.assign(f, { alpha: 0, ghost: !!look.waits });
  pose(f, ['Idle'], { loop: true });
  yield* part('turn', p => { body.become = smooth(p); darken(b, dark); });
  body.become = 1; body.was = null;
  pose(f, look.ends || ['Idle'], look.ends ? { holdFrom: 4, holdTo: 8 } : { loop: true });
  nameIt(b, f, look.says);
  if (look.waits) { b.shakeAdd?.(0.5); scene.pullBack(); }
  yield* part('fade', p => darken(b, dark * (1 - between(p, 0, 0.6))));
  body.shown = false; f.alpha = 1;
}

/**
 * The fighter's body drawn by the scene, in place of the engine: as it is, or as light.
 * @returns {{ shown: boolean, light: number, become: number, size: number, wide: number, dx: number, dy: number, keep: () => void }}
 *   light: how much of it is light; keep(): holds the shape it has, right before the change, for become (0 … 1) to turn into the new one;
 *   size, wide: how much bigger and wider it is drawn; dx, dy: how far from its place (px)
 */
function bodyOfLight(b, f, scene, look, layer, measured) {
  const body = { shown: true, light: 0, become: 1, size: 1, wide: 1, dx: 0, dy: 0, sheet: null, box: null, was: null,
    keep() { body.was = body.sheet && { ...body.sheet, dx: body.sheet.x - f.x, dy: body.sheet.y - f.y + f.z, box: body.box }; body.sheet = body.box = null; body.become = 0; } };
  f.alpha = 0;
  scene.show(layer, (ctx, frame) => {
    if (!body.shown) return;
    const at = middleOf(f), zoom = Math.min(2.5, Math.abs(ctx.getTransform().a));
    ctx.save();
    ctx.translate(at.x + body.dx, at.y + body.dy); ctx.scale(body.size * body.wide, body.size); ctx.translate(-at.x, -at.y);
    if (!body.box) measured(body.box = drawnBox(b, f));
    if (body.light < 0.01) { f.alpha = 1; f.draw(ctx, b.scratch); f.alpha = 0; ctx.restore(); return; }
    body.sheet = paintLight(b, f, zoom, body, look, frame);
    ctx.imageSmoothingEnabled = false;
    ctx.shadowColor = rgba(look.halo, 0.95 * body.light); ctx.shadowBlur = Math.min(40, roomOf(f) * 0.3 * zoom);
    const { was, sheet, box, become } = body, foot = f.y - f.z;
    // (either picture about its feet, its height on the way from the old one to the new)
    const put = (picture, x, y, h, a) => {
      if (a <= 0) return;
      const k = (was ? mix(was.box.h, box.h, become) : h) / h;
      ctx.globalAlpha = a;
      ctx.drawImage(picture.canvas, f.x + (x - f.x) * k, foot + (y - foot) * k, picture.size * k, picture.size * k);
    };
    if (was) put(was, f.x + was.dx, foot + was.dy, was.box.h, 1 - between(become, 0.5, 1));
    put(sheet, sheet.x, sheet.y, box.h, was ? between(become, 0, 0.5) : 1);
    ctx.restore();
  }, () => f.y);
  return body;
}

/** Half the side, px, of a sheet its whole picture goes on (some are drawn far taller than their bodyH: Zacian). */
const halfOf = f => { const { w = 0, h = 0 } = f.sp?.anims?.[f.anim] || {}; return Math.max(f.bodyH * 1.25, Math.max(w, h) * (f.scale || 1) * 0.65); };

/** The box it fills as it is drawn now, px (boxOf); its bodyH is often less. */
export const drawnBox = (b, f) => boxOf(f, pictureOf(b, f, 1, undefined, halfOf(f)));

/** The box its picture fills, px: its middle from its feet (x, y), its width and height. */
function boxOf(f, sheet) {
  const n = 64, small = document.createElement('canvas'), ctx = small.getContext('2d', { willReadFrequently: true }), px = sheet.size / n, xs = [], ys = [];
  small.width = small.height = n;
  ctx.drawImage(sheet.canvas, 0, 0, n, n);
  ctx.getImageData(0, 0, n, n).data.forEach((v, i) => { if (i % 4 === 3 && v > 100) { xs.push((i >> 2) % n); ys.push(Math.floor((i >> 2) / n)); } });
  if (!xs.length) return { x: 0, y: -f.bodyH / 2, w: f.bodyH, h: f.bodyH };
  const left = Math.min(...xs), right = Math.max(...xs) + 1, top = Math.min(...ys), foot = Math.max(...ys) + 1;
  return { x: sheet.x - f.x + (left + right) / 2 * px, y: sheet.y - f.y + f.z + (top + foot) / 2 * px, w: (right - left) * px, h: (foot - top) * px };
}

/** The fighter's picture with this much light in it: the light's colour, and soft patches of the others drifting over it. */
function paintLight(b, f, zoom, body, look, frame) {
  const { heatRgb, heatTint } = f;
  Object.assign(f, { heatRgb: look.base, heatTint: body.light });
  const sheet = pictureOf(b, f, zoom, body.sheet?.canvas, halfOf(f)), g = sheet.canvas.getContext('2d'), { box } = body, u = Math.max(box.w, box.h);
  const x = f.x + box.x - sheet.x, y = f.y - f.z + box.y - sheet.y;
  Object.assign(f, { heatRgb, heatTint });
  g.globalCompositeOperation = 'source-atop';
  for (let i = 0; i < PATCHES; i++) {
    const a = uneven(i) * TAU + frame * 0.05 * (i % 2 ? 1 : -1) * (0.5 + uneven(i + 20)), r = 0.1 + 0.4 * uneven(i + 40);
    puff(g, x + Math.cos(a) * r * box.w, y + Math.sin(a * 1.3) * r * box.h, u * (0.09 + 0.12 * uneven(i + 60)), look.flow[i % look.flow.length], 0.8 * body.light);
  }
  return sheet;
}

// ---------- what several of them draw round the body ----------

/**
 * Streaks of light running round the body, their tails thinning: the half behind it, or the half before it.
 * @param {{ x: number, y: number, r: number, tall: number, k: number }} ring  round (x, y), r wide, over `tall` px up and down, k strong
 */
export function drawSwirl(ctx, { x, y, r, tall, k }, colors, before, frame, count = 6) {
  if (k <= 0.01) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < count; i++) {
    const head = frame * (0.2 + 0.08 * uneven(i)) + uneven(i + 7) * TAU, level = (uneven(i + 3) - 0.5) * tall, reach = r * (0.8 + 0.4 * uneven(i + 11)), upper = [], lower = [];
    const drawn = () => {   // (each run of it in this half, one shape: thick at its head, nothing at its tail)
      if (upper.length > 1) for (const [w, c, a] of [[1, colors[i % colors.length], 0.9], [0.35, WHITE, 0.5]]) {
        ctx.fillStyle = rgba(c, a * k); ctx.beginPath();
        for (const [px, py, half] of upper) ctx.lineTo(px, py - half * w);
        for (const [px, py, half] of lower) ctx.lineTo(px, py + half * w);
        ctx.fill();
      }
      upper.length = lower.length = 0;
    };
    for (let j = 0; j <= 20; j++) {
      const a = head - j * 0.085;
      if ((Math.sin(a) > 0) !== before) { drawn(); continue; }
      const point = [x + Math.cos(a) * reach, y + level + Math.sin(a) * reach * 0.34, r * 0.042 * Math.min(1, (j + 0.4) / 2) * (1 - j / 20)];
      upper.push(point); lower.unshift(point);
    }
    drawn();
  }
  ctx.restore();
}

/** A flare of light as a lens shows it: a white heart and a long thin line across it. */
export function drawFlare(ctx, at, len, rgb, k) {
  if (k <= 0.01) return;
  glow(ctx, at.x, at.y, len * 0.42, rgb, 0.8 * k); glow(ctx, at.x, at.y, len * 0.16, WHITE, k);
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (const [w, thick, c, a] of [[len, len * 0.035, rgb, 0.8], [len * 0.7, len * 0.014, WHITE, 1]]) {
    ctx.fillStyle = rgba(c, a * Math.min(1, k)); ctx.beginPath(); ctx.moveTo(at.x - w, at.y); ctx.lineTo(at.x, at.y - thick); ctx.lineTo(at.x + w, at.y); ctx.lineTo(at.x, at.y + thick); ctx.fill();
  }
  ctx.restore();
}

/** A petal from its foot at (x, y), len long, pointing this way. */
export function drawPetal(ctx, x, y, len, turn, rgb, a = 1) {
  ctx.save();
  ctx.translate(x, y); ctx.rotate(turn); ctx.globalAlpha *= a;
  const shade = ctx.createLinearGradient(0, 0, len, 0);
  shade.addColorStop(0, rgba(rgb.map(v => v * 0.72 | 0), 1)); shade.addColorStop(0.5, rgba(rgb, 1)); shade.addColorStop(1, rgba(rgb.map(v => v + (255 - v) * 0.5 | 0), 1));
  ctx.fillStyle = shade; ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(len * 0.45, -len * 0.42, len, 0); ctx.quadraticCurveTo(len * 0.45, len * 0.42, 0, 0); ctx.fill();
  ctx.restore();
}

/** Petals (leaves, feathers) blown out all round from the body as the light leaves it (k: 0 … 1). */
export function drawBlown(ctx, at, h, colors, k, count = 16) {
  if (k <= 0 || k >= 1) return;
  for (let i = 0; i < count; i++) {
    const a = (i + uneven(i)) / count * TAU + k * 1.1, d = h * (0.35 + (0.7 + 0.8 * uneven(i + 5)) * (1 - (1 - k) ** 2));
    drawPetal(ctx, at.x + Math.cos(a) * d, at.y + Math.sin(a) * d * 0.75 - h * 0.12 * k, h * (0.1 + 0.06 * uneven(i + 9)), a + k * 6 * (uneven(i + 2) - 0.3), colors[i % colors.length], 1 - k ** 2);
  }
}

/** Light streaming up off the body: soft, never pointed (k: 0 … 1). */
export function drawBlaze(ctx, at, h, colors, k, frame, count = 44) {
  if (k <= 0.01) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter'; ctx.translate(at.x, at.y); ctx.scale(1, 1.9);   // (each puff drawn out upward)
  for (let i = 0; i < count; i++) {
    const t = (frame * (0.02 + 0.012 * uneven(i)) + uneven(i + 13)) % 1, side = uneven(i + 29) * 2 - 1, bend = Math.sin(frame * 0.11 + i + t * 4) * h * 0.05 * t;
    puff(ctx, side * h * 0.52 * (1 - 0.6 * t * Math.abs(side)) + bend, h * (0.42 - 1.4 * t) / 1.9, h * (0.17 - 0.11 * t), colors[i % colors.length], 0.42 * k * Math.sin(Math.PI * Math.min(1, t * 1.1 + 0.1)));
  }
  ctx.restore();
}

/** A lump of something hard (stone, ice), r big, turned, in three shades: its light side, its body and its dark side. */
export function drawChunk(ctx, x, y, r, turn, [light, body, dark], seed, a = 1) {
  const n = 6, corner = i => { const v = i / n * TAU + (uneven(seed + i) - 0.5) * 0.7, d = r * (0.72 + 0.4 * uneven(seed * 3 + i)); return [Math.cos(v) * d, Math.sin(v) * d]; };
  const pts = Array.from({ length: n }, (_, i) => corner(i)), heart = [r * 0.18 * (uneven(seed + 8) - 0.5), r * 0.18];
  ctx.save();
  ctx.globalAlpha *= a; ctx.translate(x, y); ctx.rotate(turn);
  pts.forEach((p, i) => {
    const q = pts[(i + 1) % n], up = -Math.sin(turn + (i + 0.5) / n * TAU);
    ctx.fillStyle = rgba(up > 0.35 ? light : up > -0.45 ? body : dark, 1); ctx.beginPath(); ctx.moveTo(...heart); ctx.lineTo(...p); ctx.lineTo(...q); ctx.fill();
  });
  ctx.strokeStyle = rgba(dark.map(v => v * 0.45 | 0), 0.9); ctx.lineWidth = Math.max(0.6, r * 0.09); ctx.lineJoin = 'round';
  ctx.beginPath(); for (const p of pts) ctx.lineTo(...p); ctx.closePath(); ctx.stroke();
  ctx.restore();
}

/** A shell broken into lumps, flying apart and falling (k: 0 whole … 1 gone). */
export function drawBroken(ctx, at, h, shades, k, count = 14) {
  if (k <= 0 || k >= 1) return;
  for (let i = 0; i < count; i++) {
    const a = (i + 0.7 * uneven(i + 4)) / count * TAU, d = h * (0.22 + (0.55 + 0.75 * uneven(i + 17)) * (1 - (1 - k) ** 2.2));
    drawChunk(ctx, at.x + Math.cos(a) * d, at.y + Math.sin(a) * d * 0.8 + h * 0.75 * k * k, h * (0.07 + 0.08 * uneven(i + 31)), a + k * 7 * (uneven(i + 23) - 0.5), shades, i * 7 + 1, Math.min(1, (1 - k) * 2.4));
  }
}

/** Sparks of this light flying out of a point. */
export const sparksOut = (b, at, rgb, count = 20, speed = 4) => burstSparks(b, at, count, specks(rgb), speed);
