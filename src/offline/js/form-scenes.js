// Changes of form shown as scenes, the battle waiting for them: what they share (playScene, standIn, pictureOf, drawRays, drawBolt),
// and Dialga's and Palkia's into and out of their Origin Formes. No film shows those two change, only Legends: Arceus gives them the forms, so they are drawn after
// what each rules, with the things its signature move is drawn with (origin-moves.js), and the orb the game changes it with:
//  - Dialga, time: a great clock rises behind it, its hands run back, colour leaves the world and everything in the air stands still;
//    the Adamant Crystal grows over it, its body changes in the light inside, the hands race round and stop at twelve, and the crystal
//    bursts as time runs again;
//  - Palkia, space: space curls into a globe round it and folds it up to a point, the Lustrous Globe; three cuts slice the globe open
//    on the void, and the new form unfolds out of it.
// The others' have files of their own: Giratina's, through a rift between two worlds, distortion-world.js; Arceus's, Hoopa's, Kyurem's,
// Necrozma's and Zygarde's, scene-*.js; those made in light, form-light.js and scenes-*.js. Used by main.js (SIGS: scene) and those files.
// Depends on the engine's battle (visual, fx, sfx, flash, text, camFocus, pbMegaShot: the Mega Evolution's close-up, engine patch 49)
// and fighter (play, face, draw, alpha, ghost, megaing, megaGlow, heatRgb, heatTint).
import {
  between, burstSparks, chestOf, crystalBursts, crystalShape, drawClock, drawCrystal, drawCut, drawGlobe, drawPearl, drawStilledWorld, easeOut, freezeParticles,
  glow, globeOf, guarded, inflow, middleOf, pearlOf, REND_CUTS, rgba, spaceBursts, SPACE_SPECKS, sparkle, starsFor, TIME_SPECKS,
} from './origin-moves.js';

const TAU = Math.PI * 2;
/** Slow, fast, slow (t: 0 … 1). */
export const smooth = t => { const u = Math.max(0, Math.min(1, t)); return u * u * (3 - 2 * u); };

/**
 * Plays a change of form as a scene (an action of the fighter's): nobody else begins anything until it is over, and nothing touches
 * the fighter. However it ends, by itself or cut short (the fighter faints), everything is put back.
 * @param {object} b  the engine's battle
 * @param {object} f  the fighter, its action the generator this runs in
 * @param {(scene: { over: boolean, show: Function, closeUp: Function, pullBack: Function }) => Generator} script  a tick a step.
 *   scene.show(layer, draw, y): something drawn until the scene is over; closeUp(): the camera on the fighter; pullBack(): on everybody again
 * @param {() => void} [ended]  what else to put back
 * @param {boolean} [waits]  false: a short one, the battle goes on round it
 */
export function* playScene(b, f, script, ended, waits = true) {
  const scene = {
    over: false,
    show: (layer, draw, y) => b.visual({ layer, y, update: () => scene.over || b.done, draw }),
    closeUp() { b.camFocus = f; if (b.pbSmartCam) b.pbMegaShot = { f, leaving: false }; },
    pullBack() { if (b.pbMegaShot?.f === f) b.pbMegaShot.leaving = true; },
  };
  if (waits) b.cinematic = true;
  if (waits) Object.assign(f, { megaing: true, ghost: true });   // (megaing: as the engine's Mega Evolution, no move of its own meanwhile)
  yield* guarded(b, f, () => {
    scene.over = true;
    if (waits) b.cinematic = false;
    if (b.camFocus === f) b.camFocus = null;
    if (b.pbMegaShot?.f === f) b.pbMegaShot = null;
    if (waits) Object.assign(f, { megaing: false, ghost: false });
    Object.assign(f, { alpha: 1, megaGlow: 0, heatTint: 0, freezeFrame: null });
    ended?.();
    if (!f.fainted) f.play?.('Idle', { loop: true });
  }, script(scene));
}

/**
 * The fighter's body drawn by the scene in place of the engine, about its middle, in this layer.
 * @returns {{ shown: boolean, dx: number, dy: number, size: number, turn: number, cut: ((ctx: CanvasRenderingContext2D) => void)|null }}  how it is
 *   drawn: moved by dx, dy px, size times as big, turned (radians), and only inside the path cut gives (world px)
 */
export function standIn(b, f, scene, layer = 'depth') {
  const body = { shown: true, dx: 0, dy: 0, size: 1, turn: 0, cut: null };
  f.alpha = 0;
  scene.show(layer, ctx => {
    if (!body.shown || body.size <= 0) return;
    const at = middleOf(f);
    ctx.save();
    if (body.cut) { ctx.beginPath(); body.cut(ctx); ctx.clip(); }
    ctx.translate(at.x + body.dx, at.y + body.dy); ctx.rotate(body.turn); ctx.scale(body.size, body.size); ctx.translate(-at.x, -at.y);
    f.alpha = 1;
    f.draw(ctx, b.scratch);
    f.alpha = 0;
    ctx.restore();
  }, () => f.y);
  return body;
}

/** Room round the fighter in its picture, against its height (wings, tails). */
const PICTURE_ROOM = 1.25;

/**
 * The fighter as it looks now, on a sheet of its own: to break it into pieces, or to draw on its body alone ('source-atop').
 * @param {number} zoom  the sheet's px for each px of the arena
 * @param {HTMLCanvasElement} [canvas]  a sheet to draw it on again @param {number} [half]  half the sheet's side, px of the arena
 * @returns {{ canvas: HTMLCanvasElement, x: number, y: number, size: number }}  where the sheet, a square, goes in the arena
 */
export function pictureOf(b, f, zoom, canvas = document.createElement('canvas'), half = f.bodyH * PICTURE_ROOM) {
  const at = middleOf(f), ctx = canvas.getContext('2d'), { alpha } = f;
  canvas.width = canvas.height = Math.ceil(half * 2 * zoom);
  ctx.scale(zoom, zoom);   // (one px of the sheet's own drawing: one of the arena's)
  ctx.save();
  ctx.imageSmoothingEnabled = false; ctx.translate(half - at.x, half - at.y);
  f.alpha = 1; f.draw(ctx, b.scratch); f.alpha = alpha;
  ctx.restore();
  return { canvas, x: at.x - half, y: at.y - half, size: half * 2 };
}

/** Plays the first of these poses its sprite has (its Idle when it has none). */
export const pose = (f, names, opts) => f.play?.(names.find(n => f.sp?.anims?.[n]) || 'Idle', opts);

/** Darkens all but what is drawn in the 'top' layer (k: 0 … 1). */
export const darken = (b, k) => { b.dimT = Math.max(b.dimT || 0, k); };

/** A number from 0 to 1 for each n, always the same: what is drawn uneven keeps its shape from frame to frame. */
export const uneven = n => { const v = Math.sin(n * 12.9898 + 4.1414) * 43758.5453; return v - Math.floor(v); };

/** Blades of light out of a point, uneven, their lengths trembling (reach: px of the longest). */
export function drawRays(ctx, at, reach, rgb, a, frame, count = 22) {
  if (a <= 0.01) return;
  const light = ctx.createRadialGradient(at.x, at.y, 0, at.x, at.y, reach);
  [[0, [255, 255, 255], 0.95], [0.3, rgb, 0.7], [1, rgb, 0]].forEach(([k, c, alpha]) => light.addColorStop(k, rgba(c, alpha)));
  ctx.save();
  ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha *= Math.min(1, a); ctx.fillStyle = light;
  ctx.beginPath();
  for (let i = 0; i < count; i++) {
    const turn = (i + uneven(i) * 0.8) / count * TAU, half = (0.12 + 0.5 * uneven(i + 50)) / count * Math.PI, len = reach * (0.55 + 0.45 * uneven(i + 90)) * (0.92 + 0.08 * Math.sin(frame * 0.5 + i * 2.3));
    ctx.moveTo(at.x, at.y);
    ctx.lineTo(at.x + Math.cos(turn - half) * len, at.y + Math.sin(turn - half) * len);
    ctx.lineTo(at.x + Math.cos(turn + half) * len, at.y + Math.sin(turn + half) * len);
  }
  ctx.fill();
  ctx.restore();
}

// (soft puffs, each colour drawn once)
const puffs = new Map();
/** A soft puff of a colour that covers what is behind it, as smoke does (glow, origin-moves.js, adds light). */
export function puff(ctx, x, y, r, rgb, a) {
  if (!(a > 0.005) || !(r > 0)) return;
  const key = rgb.join();
  if (!puffs.has(key)) {
    const sheet = document.createElement('canvas'), g = sheet.getContext('2d');
    sheet.width = sheet.height = 64;
    const soft = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    [[0, 1], [0.5, 0.82], [1, 0]].forEach(([k, alpha]) => soft.addColorStop(k, rgba(rgb, alpha)));
    g.fillStyle = soft; g.fillRect(0, 0, 64, 64);
    puffs.set(key, sheet);
  }
  ctx.save(); ctx.globalAlpha *= Math.min(1, a); ctx.imageSmoothingEnabled = true; ctx.drawImage(puffs.get(key), x - r, y - r, r * 2, r * 2); ctx.restore();
}

/** A bolt from a to c, white in its middle (seed: its shape; jag: how far its corners stand out, against its length). */
export function drawBolt(ctx, a, c, rgb, width, seed, k = 1, jag = 0.13) {
  if (k <= 0.01) return;
  const dx = c.x - a.x, dy = c.y - a.y, corners = 11, bend = (uneven(seed * 3.1) - 0.5) * 2 * jag;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter'; ctx.lineJoin = ctx.lineCap = 'round';
  ctx.beginPath();
  for (let i = 0; i <= corners; i++) {
    const t = i / corners, off = i % corners ? bend * Math.sin(t * Math.PI) + (uneven(seed * 7.7 + i) - 0.5) * jag * (0.5 + 1.1 * uneven(seed + i * 5)) : 0;
    ctx.lineTo(a.x + dx * t - dy * off, a.y + dy * t + dx * off);
  }
  for (const [w, c2, alpha] of [[3.6, rgb, 0.22], [1.7, rgb, 0.75], [0.7, [255, 255, 255], 1]]) { ctx.strokeStyle = rgba(c2, alpha * k); ctx.lineWidth = width * w; ctx.stroke(); }
  ctx.restore();
}

const isOrigin = f => /ORIGIN/.test(f.name);

/** The new form's name over it. */
export function nameIt(b, f, text = `${f.name}!`) { b.text?.(f.x, f.y - (f.z || 0) - (f.bodyH || 30) - 12, text, { kind: 'status', color: '#d8c8ff', life: 70 }); }

/** Its roar: three rings of this colour ([r, g, b]) run out from behind it over the air, one after another. */
export function roarRings(b, f, rgb) {
  const at = middleOf(f), h = f.bodyH, RUN = 24, APART = 7;
  b.shakeAdd?.(0.6);
  b.visual({ layer: 'depth', y: () => f.y - 1.5, life: RUN + APART * 2, draw: (ctx, frame, age) => {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 3; i++) {
      const k = between(age, i * APART, i * APART + RUN), r = h * (0.45 + 1.75 * easeOut(k));
      if (k <= 0 || k >= 1) continue;
      for (const [w, a] of [[0.16, 0.16], [0.07, 0.4], [0.018, 0.9]]) {   // (soft at its edges, bright in its middle)
        ctx.strokeStyle = rgba(w < 0.05 ? [255, 255, 255] : rgb, a * (1 - k) ** 1.4); ctx.lineWidth = h * w * (1 - 0.5 * k);
        ctx.beginPath(); ctx.ellipse(at.x, at.y, r, r * 0.86, 0, 0, TAU); ctx.stroke();
      }
    }
    ctx.restore();
  } });
}

// ---------- Dialga ----------

// (ticks: time runs back; the crystal closes over it; its body changes in there while the hands race to twelve; it roars; the clock fades)
const DIALGA = { back: 30, grow: 22, change: 18, roar: 24, fade: 22 };
const CRYSTAL_ROOM = 1.3;   // (the crystal against the body: room for the bigger form)
const HANDS_LAST_TURNS = 3;
const LIT = 0.86;           // (its body in the light of the change: its shape still shows)
const CLOCK_OF_BODY = 1.12;  // (the clock's radius against the body: its hands show past it)
const TIME_BLUE = [96, 160, 255];

/**
 * Dialga's change of form.
 * @param {object} b  the engine's battle @param {object} dialga  the fighter @param {() => void} change  gives it its other form
 */
export function dialgaScene(b, dialga, change) {
  const st = { dial: 0, hand: 0, gem: 0, grey: 0, grown: 0, crack: 0, light: 0, crystals: null };
  const clock = () => { const at = middleOf(dialga); return { x: at.x, y: at.y - dialga.bodyH * 0.1, r: dialga.bodyH * CLOCK_OF_BODY }; };
  return playScene(b, dialga, scene => {
    scene.show('depth', ctx => drawClock(ctx, clock(), st), () => dialga.y - 2);
    scene.show('top', ctx => drawStilledWorld(ctx, clock(), st.grey));
    scene.show('depth', (ctx, frame) => drawChestGem(ctx, dialga, st, frame), () => dialga.y + 0.6);
    scene.show('depth', (ctx, frame) => st.crystals && drawCluster(ctx, st, frame), () => dialga.y + 1);
    return dialgaChanges(b, dialga, change, st, scene);
  }, () => freezeParticles(b, false));
}

function* dialgaChanges(b, dialga, change, st, scene) {
  scene.closeUp();
  dialga.play('Charge', { loop: true });
  b.sfx('og11m_time_charge', 0.9, dialga.x, 0.75); b.sfx('mf4_rumble', 0.4, dialga.x, 0.8);
  for (let t = 0; t < DIALGA.back; t++) {
    const p = (t + 1) / DIALGA.back;
    st.dial = easeOut(between(t, 0, 18)); st.gem = easeOut(between(t, 2, 22)); st.grey = 0.85 * between(t, 8, DIALGA.back);
    st.hand -= 0.05 + 0.42 * p * p;   // (time running back, faster and faster)
    if (t < 14) inflow(b, gemIn(dialga), dialga.bodyH * 0.7, TIME_SPECKS, 1.8);
    else freezeParticles(b, true);
    if (t % 10 === 0) b.sfx('og11m_tick', 0.5, dialga.x, 0.7 + p * 0.5);
    b.shakeAdd(0.004 + 0.014 * p);
    yield;
  }
  st.crystals = crystalCluster(dialga);
  const pose = dialga.animT;
  b.sfx('og11m_timestop', 1, dialga.x, 1); b.sfx('og11mb_rot_freeze', 0.8, dialga.x, 0.9); b.flash([200, 220, 255], 0.14, 5);
  for (let t = 1; t <= DIALGA.grow; t++) {
    freezeParticles(b, true);
    dialga.animT = pose;   // (it stands still too)
    st.grown = t / DIALGA.grow; st.light = smooth(between(t, 6, DIALGA.grow)); dialga.megaGlow = LIT * st.light;
    yield;
  }
  change();
  dialga.ghost = true;
  b.sfx('og11m_timeresume', 0.9, dialga.x, 1);
  const from = st.hand, to = (Math.ceil(from / TAU) + HANDS_LAST_TURNS) * TAU;   // (both hands' round ends at twelve)
  for (let t = 1; t <= DIALGA.change; t++) {
    freezeParticles(b, true);
    dialga.megaGlow = LIT; dialga.freezeFrame = 0;
    st.hand = from + (to - from) * easeOut(t / DIALGA.change);
    st.crack = between(t, DIALGA.change - 9, DIALGA.change);
    b.shakeAdd(0.02 + 0.05 * st.crack);
    yield;
  }
  dialga.freezeFrame = null;
  b.sfx('og11m_tick', 1, dialga.x, 0.6);
  freezeParticles(b, false);
  for (const [i, cr] of st.crystals.entries()) i ? shatterSmall(b, cr) : crystalBursts(b, cr, dialga, Math.min(2.4, dialga.bodyH / 48));
  burstSparks(b, middleOf(dialga), 34, TIME_SPECKS, 5);
  st.crystals = null;
  dialga.play('RearUp', { holdFrom: 4, holdTo: 10 });
  b.sfx('cry_dialga', 1, dialga.x, 0.9); b.sfx('og11mb_rot_roar', 0.7, dialga.x, 0.95); b.shakeAdd(0.9);
  nameIt(b, dialga);
  roarRings(b, dialga, TIME_BLUE);
  for (let t = 0; t < DIALGA.roar; t++) {
    st.light = 1 - easeOut(t / 14); dialga.megaGlow = LIT * st.light;
    st.grey = 0.85 * (1 - between(t, 0, 12));   // (colour floods back)
    yield;
  }
  scene.pullBack();
  for (let t = 1; t <= DIALGA.fade; t++) { st.dial = st.gem = 1 - t / DIALGA.fade; st.hand += 0.01; yield; }
}

/** The Adamant Crystal over the body, and small ones out of the ground round its foot, each leaning out. */
function crystalCluster(f) {
  const big = crystalShape({ x: f.x, y: f.y, z: 0, bodyH: (f.bodyH + f.z) * CRYSTAL_ROOM, radius: f.radius * CRYSTAL_ROOM });
  const small = [-1.15, -0.8, -0.45, 0.4, 0.75, 1.1].map((side, i) => {
    const h = f.bodyH * (0.34 + 0.3 * Math.random());
    const cr = crystalShape({ x: 0, y: 0, z: 0, bodyH: h, radius: h * 0.16 });
    return Object.assign(cr, { hwScale: 0.5, at: { x: f.x + side * big.hw, y: f.y + 4 + (i % 2) * 7 }, lean: side * 0.42, from: 0.15 + 0.08 * (i % 3) });
  });
  return [big, ...small];
}

function drawCluster(ctx, st, frame) {
  st.crystals.forEach((cr, i) => {
    const k = i ? between(st.grown, cr.from, cr.from + 0.5) : between(st.grown, 0.12, 1);
    if (k <= 0) return;
    ctx.save();
    if (i) { ctx.translate(cr.at.x, cr.at.y); ctx.rotate(cr.lean); ctx.scale(cr.hwScale, 1); }
    drawFacets(ctx, cr, k);
    drawCrystal(ctx, cr, k, i ? 0 : st.crack, frame);
    if (!i) glow(ctx, cr.x, cr.y - cr.h * 0.45, cr.h * 0.8, TIME_BLUE, 0.14 * st.light);   // (the light of the change)
    ctx.restore();
  });
}

/** A crystal's faces, each with its own share of the light, as cut stone has: grown from the ground up (k). */
function drawFacets(ctx, cr, k) {
  const { x, y, hw, h } = cr, shoulder = y - h * 0.74, foot = y - h * 0.1, crown = y - h * 0.82, base = y + hw * 0.05;
  const ridge = 0.42 * hw, faces = [
    [[70, 130, 255], 0.5, [x - hw, shoulder], [x - ridge, crown + h * 0.14], [x - ridge, base], [x - hw * 0.9, foot]],
    [[130, 190, 255], 0.42, [x - ridge, crown + h * 0.14], [x + ridge, crown + h * 0.14], [x + ridge, base], [x, y + hw * 0.16], [x - ridge, base]],
    [[28, 64, 190], 0.5, [x + hw, shoulder], [x + ridge, crown + h * 0.14], [x + ridge, base], [x + hw * 0.9, foot]],
    [[190, 228, 255], 0.55, [x, y - h], [x - hw, shoulder], [x - ridge, crown + h * 0.14]],
    [[120, 180, 255], 0.35, [x, y - h], [x - ridge, crown + h * 0.14], [x + ridge, crown + h * 0.14]],
    [[60, 110, 235], 0.5, [x, y - h], [x + hw, shoulder], [x + ridge, crown + h * 0.14]],
  ];
  ctx.save();
  ctx.beginPath(); ctx.rect(x - hw * 1.2, y + hw, hw * 2.4, -(h + hw * 1.2) * easeOut(k)); ctx.clip();
  ctx.lineJoin = 'round';
  for (const [rgb, a, ...corners] of faces) {
    ctx.beginPath(); corners.forEach(p => ctx.lineTo(...p)); ctx.closePath();
    ctx.fillStyle = rgba(rgb, a); ctx.fill();
    ctx.strokeStyle = rgba([225, 242, 255], 0.55); ctx.lineWidth = Math.max(0.8, hw * 0.02); ctx.stroke();
  }
  ctx.restore();
}

/** A small crystal breaks up where it stood. */
function shatterSmall(b, cr) {
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI * Math.random(), v = 1.5 + Math.random() * 2.5;
    b.fx.add({ x: cr.at.x, y: cr.at.y - cr.h * 0.4, vx: Math.cos(a) * v, vy: Math.sin(a) * v, grav: 0.14, rot: a, life: 26, size: 6, size1: 2, stops: TIME_SPECKS, shape: 'shard', add: false });
  }
}

/** The gem on its chest, in either form (measured on their frames). */
function gemIn(f) {
  const at = middleOf(f);
  return isOrigin(f) ? chestOf(f) : { x: at.x + Math.cos(f.ang) * f.bodyH * 0.27, y: at.y };
}

/** The gem on its chest shining. */
function drawChestGem(ctx, dialga, st, frame) {
  const k = st.gem * (1 - st.light);   // (not through the light of the change)
  if (k <= 0.01) return;
  const s = dialga.bodyH / 48, p = gemIn(dialga);
  glow(ctx, p.x, p.y, (10 + 10 * k) * s, [150, 215, 255], 0.55 * k);
  sparkle(ctx, p.x, p.y, (3 + 5 * k) * s, frame * 0.02, k);
}

// ---------- Palkia ----------

// (ticks: space curls round it; it folds up to a point; the Lustrous Globe hangs there; three cuts slice it; the new form unfolds)
const PALKIA = { curl: 24, fold: 22, hang: 12, cutGap: 5, cut: 22, unfold: 26, close: 20 };
const ORB_OF_GLOBE = 0.24;   // (the Lustrous Globe against the globe of space it comes from)
const FOLDED = 0.03;         // (the body's size, folded up)
const FOLD_TURN = 2.6;       // (radians it turns as it folds up)
const SPACE_PINK = [255, 120, 212];
const SPACE_LIGHT = [255, 205, 240];

/**
 * Palkia's change of form.
 * @param {object} b  the engine's battle @param {object} palkia  the fighter @param {() => void} change  gives it its other form
 */
export function palkiaScene(b, palkia, change) {
  const st = { pearl: 0, globe: 0, size: 1, spin: 0, orb: 0, cuts: [], center: globeOf(palkia) };
  return playScene(b, palkia, scene => {
    // (over the dark that falls on the rest)
    scene.show('top', (ctx, frame) => drawPearl(ctx, palkia, st.pearl, frame, pearlIn(palkia)));
    scene.show('top', (ctx, frame) => drawFoldedSpace(ctx, st, frame));
    return palkiaChanges(b, palkia, change, st, scene);
  });
}

function* palkiaChanges(b, palkia, change, st, scene) {
  const s = palkia.bodyH / 48, dim = k => { b.dimT = Math.max(b.dimT || 0, 0.5 * k); };
  scene.closeUp();
  palkia.play('Charge', { loop: true });
  b.sfx('og11ma_void', 0.7, palkia.x, 0.8); b.sfx('d18th_psy_grip', 0.4, palkia.x, 0.7);
  for (let t = 0; t < PALKIA.curl; t++) {
    st.center = globeOf(palkia);
    st.pearl = easeOut(between(t, 0, 16)); st.globe = easeOut(between(t, 4, PALKIA.curl)); st.spin += 0.05;
    if (t % 2 === 0) inflow(b, pearlIn(palkia), 26 * s, SPACE_SPECKS, 1.6);
    dim(t / PALKIA.curl); b.shakeAdd(0.006);
    yield;
  }
  const body = standIn(b, palkia, scene, 'top'), full = st.center.r;
  palkia.heatRgb = SPACE_LIGHT;
  b.sfx('og11m_rift_charge', 0.9, palkia.x, 1.1);
  for (let t = 1; t <= PALKIA.fold; t++) {   // (space folds up, and it with it)
    const k = (t / PALKIA.fold) ** 1.7;
    body.size = 1 + (FOLDED - 1) * k; body.turn = FOLD_TURN * k; palkia.heatTint = smooth(k * 1.4); st.pearl = 1 - k;
    st.size = 1 + (ORB_OF_GLOBE - 1) * k; st.orb = between(k, 0.45, 1); st.spin += 0.05 + 0.3 * k;
    inflow(b, st.center, full * 1.5, SPACE_SPECKS, 2);
    dim(1); b.shakeAdd(0.01 + 0.03 * k);
    yield;
  }
  body.shown = false;
  change();
  Object.assign(palkia, { alpha: 0, ghost: true });
  b.sfx('og11ma_glint', 0.9, palkia.x, 0.8); b.flash([255, 215, 245], 0.12, 5);
  for (let t = 0; t < PALKIA.hang; t++) { st.spin += 0.35; dim(1); yield; }
  const reach = Math.max(60, palkia.bodyH * 0.95), c = st.center;
  for (let t = 0; t < PALKIA.cut; t++) {
    const i = t / PALKIA.cutGap, cut = REND_CUTS[i];
    if (cut) {
      st.cuts.push({ x: c.x, y: c.y, ang: cut.tilt, len: reach * cut.size, open: 0, age: 0, stars: starsFor(), flare: 0 });
      b.sfx('og11m_rift_tear', 0.8, palkia.x, 1 - i * 0.1); b.sfx('mf_e_space_crack', 0.5, palkia.x, 1.1 + i * 0.1);
      b.shakeAdd(0.35); b.flash([255, 200, 240], 0.08, 3);
    }
    for (const x of st.cuts) { x.age++; x.flare = between(t, PALKIA.cut - 5, PALKIA.cut); x.open = 0.45 * easeOut(between(x.age, 1, 6)) + 0.55 * x.flare; }
    st.spin += 0.35; dim(1);
    yield;
  }
  spaceBursts(b, c, Math.min(2.4, s), palkia.bodyH * 0.3);
  b.sfx('og11ma_rend_snap', 1, palkia.x, 1); b.sfx('cry_palkia', 1, palkia.x, 1); b.shakeAdd(0.9);
  body.shown = true; st.orb = 0; st.pearl = 1;
  palkia.play('Attack', { holdFrom: 6, holdTo: 8 });
  nameIt(b, palkia);
  roarRings(b, palkia, SPACE_PINK);
  for (let t = 0; t < PALKIA.unfold; t++) {
    const k = between(t, 0, 15), back = k - 1;
    body.size = Math.max(FOLDED, 1 + 2.2 * back ** 3 + 1.2 * back ** 2);   // (a little past its size, then back)
    const at = middleOf(palkia), away = 1 - easeOut(k);   // (from the globe to its own place)
    body.dx = (c.x - at.x) * away; body.dy = (c.y - at.y) * away;
    body.turn = -FOLD_TURN * 0.5 * (1 - easeOut(k)); palkia.heatTint = 1 - smooth(between(t, 6, 20));
    st.size = ORB_OF_GLOBE + (1.7 - ORB_OF_GLOBE) * easeOut(t / 20); st.globe = 1 - between(t, 4, 20); st.spin += 0.1;
    for (const x of st.cuts) { x.age++; x.open = 1.2 * (1 - between(t, 2, 16)); x.flare *= 0.8; }
    dim(1 - between(t, 0, 14));
    yield;
  }
  body.shown = false; palkia.alpha = 1; palkia.heatTint = 0;
  scene.pullBack();
  for (let t = 1; t <= PALKIA.close; t++) { st.pearl = 1 - t / PALKIA.close; yield; }
}

/** The pearl on its shoulder, in either form (measured on their frames). */
function pearlIn(f) {
  const at = middleOf(f);
  return isOrigin(f) ? pearlOf(f) : { x: at.x + Math.cos(f.ang) * f.bodyH * 0.02, y: at.y + f.bodyH * 0.15 };
}

/** The globe of bent space, the Lustrous Globe it draws together into, and the cuts through it. */
function drawFoldedSpace(ctx, st, frame) {
  const c = st.center;
  if (st.globe > 0.01) drawGlobe(ctx, c, c.r * st.size * (0.7 + 0.3 * st.globe), st.globe, st.spin, frame);
  for (const cut of st.cuts) if (cut.open > 0.01) drawCut(ctx, cut, 1.4);
  if (st.orb > 0.01) drawLustrousGlobe(ctx, c, c.r * ORB_OF_GLOBE * st.orb, st.orb, frame);
}

/** The Lustrous Globe: a pearl with a rose light turning in it. */
function drawLustrousGlobe(ctx, c, r, k, frame) {
  glow(ctx, c.x, c.y, r * (4.6 + 0.5 * Math.sin(frame * 0.4)), [255, 130, 215], 0.6 * k);
  const pearl = ctx.createRadialGradient(c.x - r * 0.35, c.y - r * 0.4, r * 0.08, c.x, c.y, r);
  [[0, [255, 255, 255]], [0.35, [255, 226, 246]], [0.75, [240, 140, 208]], [1, [150, 60, 150]]].forEach(([at, rgb]) => pearl.addColorStop(at, rgba(rgb, 1)));
  ctx.save();
  ctx.fillStyle = pearl; ctx.beginPath(); ctx.arc(c.x, c.y, r, 0, TAU); ctx.fill(); ctx.clip();
  ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba([255, 235, 250], 0.55); ctx.lineWidth = Math.max(1, r * 0.09);
  for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.ellipse(c.x, c.y, r * Math.abs(Math.sin(frame * 0.12 + i * TAU / 6)), r, 0.5, 0, TAU); ctx.stroke(); }
  ctx.restore();
  sparkle(ctx, c.x - r * 0.35, c.y - r * 0.4, r * (0.9 + 0.25 * Math.sin(frame * 0.3)), 0, k, [255, 250, 255]);
}
