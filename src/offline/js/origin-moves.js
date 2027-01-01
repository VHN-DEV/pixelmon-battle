// Dialga's and Palkia's Origin Formes use their signature moves their own way, as Legends: Arceus gives the Origin Formes their own
// animations of them. No film shows those, so they are drawn after the anime's word on the moves (and ordinary Palkia, the one the film
// shows, uses its Spacial Rend likewise):
//  - Roar of Time: a great clock rises behind Dialga, its hands running back, and colour drains from the world as time stops; Dialga
//    roars a beam of time that seals the foe in adamant crystal, then time snaps forward and the crystal bursts;
//  - Spacial Rend: after the tenth film, where Palkia's pearls and arm blaze and a swing of its whole body throws off a crescent of magenta
//    light longer than Palkia is tall. The wave rips space open on its way (the void shows through, the ground splits), goes through the foe
//    and on; two more slashes cross the rent there, then space slams shut on the foe and bursts.
// Used by main.js (withOriginMoves on each form's spec) and form-scenes.js (their changes of form, drawn with the same clock, crystal, globe…). Depends on the engine's battle (visual, fx, sfx, hit, threat, abort, camWide)
// and fighter (play, pt, face, freezeFrame), as hyperspace-hole.js does.

const TAU = Math.PI * 2;
const clamp01 = t => Math.max(0, Math.min(1, t));
export const easeOut = t => 1 - (1 - clamp01(t)) ** 3;
/** 0 before tick `from`, 1 after `to`, straight between. */
export const between = (t, from, to) => clamp01((t - from) / (to - from));
const angleTo = (a, c) => Math.atan2(c.y - a.y, c.x - a.x);
const canStrike = f => !!f && !f.fainted && !f.hidden;
export const middleOf = f => ({ x: f.x, y: f.y - f.z - f.bodyH * 0.5 });
export const rgba = ([r, g, b], a) => `rgba(${r},${g},${b},${a})`;
/** Before the mouth, where the engine starts a beam. */
function mouthOf(f) {
  const head = f.pt('head');
  return { x: head.x + Math.cos(f.ang) * 4 * f.scale, y: head.y + Math.sin(f.ang) * 2 * f.scale + 1.5 * f.scale };
}
/** Draw it behind the body when the fighter faces away. */
const frontOf = f => f.y + (Math.sin(f.ang) < -0.45 ? -0.6 : 0.6);
/** The camera framing both fighters, as the engine's big moves do (pad: px round them; top: px more above). */
const framing = (f, foe, pad, top = 0) => ({
  x: (f.x + foe.x) / 2, y: (f.y - f.bodyH * 0.5 + foe.y - foe.bodyH * 0.5) / 2, owner: f,
  l: Math.abs(f.x - foe.x) / 2 + Math.max(f.radius, foe.radius) + pad,
  t: Math.abs(f.y - foe.y) / 2 + Math.max(f.bodyH, foe.bodyH) * 0.7 + pad + top,
  b: Math.abs(f.y - foe.y) / 2 + Math.max(f.bodyH, foe.bodyH) * 0.5 + pad,
});

const PALKIAS_REND = { run: spacialRend, windup: 30, pbOwnSize: true, drawnFlat: true };
/** The runs of our own (windup: ticks to the attack, for the bots' timing; drawnFlat: the 2.5D view shows this drawing, too). */
const ORIGIN_RUNS = {
  '0483-0001': { 'Roar of Time': { run: roarOfTime, windup: 56, pbOwnSize: true } },
  '0484': { 'Spacial Rend': PALKIAS_REND },   // (the film's Palkia: there was no Origin Forme of it yet)
  '0484-0001': { 'Spacial Rend': PALKIAS_REND },
};

/**
 * A fighter spec with its signature move's own run, if it is Dialga's Origin Forme or Palkia in either Forme.
 * @param {object} spec  a fighter spec of the engine's ({ dex, moves })
 * @returns {object} the same spec when it has no such move, else a copy whose move runs the animation here
 */
export function withOriginMoves(spec) {
  const own = ORIGIN_RUNS[spec?.dex];
  if (!own || !spec.moves?.some(m => own[m.name])) return spec;
  return { ...spec, moves: spec.moves.map(m => (own[m.name] ? { ...m, ...own[m.name] } : m)) };
}

// ---------- shared ----------

/**
 * Runs a move's script; `cleanup` once when it ends, however it ends: the engine drops an aborted fighter's action without
 * finishing it, so an arena watcher sees that the action is gone (the engine's own moves holding a foe do the same).
 */
export function* guarded(b, f, cleanup, script) {
  const action = f.action;
  let over = false;
  const end = () => { if (!over) { over = true; cleanup(); } };
  b.visual({ layer: 'ground', owner: 'arena', update: () => { if (!over && f.action === action && !f.fainted) return false; end(); return true; } });
  try { yield* script; } finally { end(); }
}

/** Holds a fighter where it is, out of action, as the engine holds a foe its move has caught; release() lets it go. */
function holdStill(b, f) {
  const hold = { done: false, x: f.x, y: f.y };
  b.abort(f);
  Object.assign(f, { stagger: 0, scripted: true, ghost: true, vz: 0, actionIsMove: false, actionSerial: (f.actionSerial || 0) + 1 });
  f.action = (function* () { while (!hold.done) { f.kvx = f.kvy = 0; f.x = hold.x; f.y = hold.y; yield; } })();
  hold.release = () => {
    if (hold.done) return;
    hold.done = true;
    Object.assign(f, { scripted: false, ghost: false, tilt: 0, freezeFrame: null });
  };
  return hold;
}

/** Stops every particle where it is (on) or lets them go on (off): time stopped. */
export function freezeParticles(b, on) {
  for (const p of b.fx.list) {
    if (!on) { if (p.stilled) { Object.assign(p, p.stilled); p.stilled = null; } continue; }
    if (p.stilled) { p.t -= 1; continue; }   // (nor do they age)
    p.stilled = { vx: p.vx, vy: p.vy, vz: p.vz, grav: p.grav, turb: p.turb };
    p.vx = p.vy = p.vz = p.grav = p.turb = 0;
  }
}

/** Specks of light drawn in to a point. */
export function inflow(b, at, reach, stops, size) {
  const a = Math.random() * TAU, d = reach * (0.6 + Math.random() * 0.4);
  b.fx.add({ x: at.x + Math.cos(a) * d, y: at.y + Math.sin(a) * d * 0.7, vx: -Math.cos(a) * d / 10, vy: -Math.sin(a) * d * 0.7 / 10, life: 10, size, stops, shape: 'streak', stretch: 2.6, glow: 1 });
}

/** Sparks flying out of a point. */
export function burstSparks(b, at, count, stops, speed) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * TAU, v = speed * (0.5 + Math.random());
    b.fx.add({ x: at.x, y: at.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.7, drag: 0.07, life: 14 + Math.floor(Math.random() * 12), size: 1.4 + Math.random(), stops, shape: 'streak', stretch: 3, glow: 1 });
  }
}

/** A round glow of each colour, drawn once: a wide one is laid from it, not worked out again for each of its pixels each frame. */
const glowSheets = new Map();
const GLOW_SHEET_PX = 128;
function glowSheet(rgb) {
  const key = rgb.join();
  if (!glowSheets.has(key)) {
    const sheet = document.createElement('canvas'), half = GLOW_SHEET_PX / 2, ctx = sheet.getContext('2d');
    sheet.width = sheet.height = GLOW_SHEET_PX;
    const g = ctx.createRadialGradient(half, half, 0, half, half, half);
    g.addColorStop(0, rgba(rgb, 1)); g.addColorStop(1, rgba(rgb, 0));
    ctx.fillStyle = g; ctx.fillRect(0, 0, GLOW_SHEET_PX, GLOW_SHEET_PX);
    glowSheets.set(key, sheet);
  }
  return glowSheets.get(key);
}

export function glow(ctx, x, y, r, rgb, a) {
  if (!(a > 0.005) || !(r > 0)) return;
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha *= Math.min(1, a); ctx.imageSmoothingEnabled = true;
  ctx.drawImage(glowSheet(rgb), x - r, y - r, r * 2, r * 2);
  ctx.restore();
}

/** A four-pointed glint. */
export function sparkle(ctx, x, y, r, turn, a, rgb = [255, 255, 255]) {
  if (a <= 0.01) return;
  ctx.save(); ctx.translate(x, y); ctx.rotate(turn); ctx.fillStyle = rgba(rgb, a);
  for (const [w, h] of [[r * 0.16, r], [r, r * 0.16]]) { ctx.beginPath(); ctx.moveTo(-w, 0); ctx.lineTo(0, -h); ctx.lineTo(w, 0); ctx.lineTo(0, h); ctx.fill(); }
  ctx.restore();
}

/**
 * Draws what is already on the canvas inside the path `clip` (world px) again, moved by (dx, dy) and scaled by `zoom` about (cx, cy):
 * space itself bent or slipped.
 */
function shiftSpace(ctx, clip, dx, dy, zoom = 1, cx = 0, cy = 0) {
  ctx.save();
  ctx.beginPath(); clip(ctx); ctx.clip();
  const toWorld = ctx.getTransform().inverse();
  ctx.translate(cx + dx, cy + dy); ctx.scale(zoom, zoom); ctx.translate(-cx, -cy);
  ctx.transform(toWorld.a, toWorld.b, toWorld.c, toWorld.d, toWorld.e, toWorld.f);
  ctx.drawImage(ctx.canvas, 0, 0);
  ctx.restore();
}

/** Bits of a burst thing flying off under gravity and fading, kept after the move (a visual of the arena's). */
function flingBits(b, bits, life, gravity, drawBit) {
  b.visual({
    layer: 'top', owner: 'arena', life,
    update: () => { for (const p of bits) { p.x += p.vx; p.y += p.vy; p.vy += gravity; p.vx *= 0.98; p.rot += p.vr; } },
    draw: (ctx, frame, age) => { const a = clamp01((life - age) / 12); for (const p of bits) drawBit(ctx, p, a); },
  });
}

// ---------- Roar of Time ----------

const ROAR = { chargeTicks: 56, beamPxPerTick: 18, beamMaxTicks: 40, sealTicks: 8, stillTicks: 36, resumeTicks: 10, afterTicks: 28 };
const ROAR_SHOUT_TICKS = 18;      // (each ring of its roar spreads this long)
const ORB_RADIUS_PX = 7;          // (at full charge, a 48 px tall Dialga; the orb grows with its body)
const BEAM_HALF_WIDTH_PX = 11;
const STILL_FADE_PX = 170;        // (from the clock's rim, where time is not stopped, to grey)
const CRYSTAL_SHARDS = 18, CRYSTAL_PX_PER_SHARD = 4;   // (at least that many; a tall crystal breaks into more)
const CRYSTAL_OF_DIALGA = 0.55;   // (its crystal closes over a body at least this much of its own height, whoever is in it)
const CRYSTAL_MIN_HALF_WIDTH_PX = 16, CRYSTAL_MIN_HEIGHT_PX = 50;   // (a small foe's crystal still shows)
const TIME_DEEP = [18, 36, 110], TIME_BLUE = [70, 130, 255], TIME_CYAN = [150, 215, 255], TIME_WHITE = [235, 248, 255];
export const TIME_SPECKS = [[0, [255, 255, 255], 1], [0.4, TIME_CYAN, 1], [1, TIME_BLUE, 0]];

/** Where Origin Dialga's Adamant Crystal shines: on its chest, just above the body's middle (measured on its frames). */
export function chestOf(f) {
  const head = f.pt('head'), center = f.pt('center');
  return { x: center.x + (head.x - center.x) * 0.12, y: center.y + (head.y - center.y) * 0.12 };
}
/** The clock standing behind Dialga, its rim on the ground. */
const clockOf = f => { const r = Math.max(30, f.bodyH * 0.78); return { x: f.x - Math.cos(f.ang) * f.radius * 0.35, y: f.y - r, r }; };

function* roarOfTime(b, dialga, foe) {
  const st = { dial: 0, hand: 0, grey: 0, gem: 0, orb: 0, beam: 0, len: 0, ang: 0, from: null, rings: [], shouts: [], grown: 0, crack: 0, light: 0, crystals: null, gone: false };
  const hold = { foe: null };
  const gone = () => st.gone;
  b.visual({ layer: 'depth', y: () => dialga.y - 0.9, update: gone, draw: ctx => drawClock(ctx, clockOf(dialga), st) });   // (less than 1 behind it: on its card, under it, in the 2.5D view)
  b.visual({ layer: 'depth', y: () => frontOf(dialga), update: gone, draw: (ctx, frame) => !dialga.hidden && drawTimeCharge(ctx, dialga, st, frame) });
  b.visual({ layer: 'top', update: gone, draw: ctx => drawStilledWorld(ctx, clockOf(dialga), st.grey) });
  b.visual({ layer: 'top', update: gone, draw: (ctx, frame) => {
    drawTimeBeam(ctx, st, dialga.bodyH / 48, frame);
    if (st.crystals && !foe.hidden && b.pbIs3DView !== true && foe.bodyH < dialga.bodyH / 2) { ctx.save(); ctx.globalAlpha = 0.7; foe.draw(ctx, b.scratch); ctx.restore(); }   // (a small foe is seen through the crystal it is in)
  } });
  const cleanup = () => {
    st.gone = true;
    hold.foe?.release();
    freezeParticles(b, false);
    b.loopStop(`rotO${dialga.side}`);
    if (b.camWide?.owner === dialga) b.camWide = null;
  };
  yield* guarded(b, dialga, cleanup, roarScript(b, dialga, foe, this, st, hold));
}

function* roarScript(b, dialga, foe, move, st, hold) {
  const s = dialga.bodyH / 48;
  dialga.face(angleTo(dialga, foe));
  b.threat(dialga, foe, 'beam');
  if (canStrike(foe)) b.camWide = framing(dialga, foe, 30, dialga.bodyH * 0.5);
  dialga.play('Charge', { loop: true });
  b.sfx('og11m_time_charge', 0.9, dialga.x, 0.7); b.sfx('mf4_rumble', 0.5, dialga.x, 0.8);
  b.loopStart(`rotO${dialga.side}`, 'm8_rumble_loop', 0.35, dialga.x);
  for (let t = 0; t < ROAR.chargeTicks; t++) {
    const p = (t + 1) / ROAR.chargeTicks;
    st.dial = easeOut(between(t, 0, 20)); st.grey = 0.8 * between(t, 10, 50); st.gem = easeOut(between(t, 4, 34));
    st.orb = between(t, 16, ROAR.chargeTicks);   // (it grows steadily)
    st.hand -= 0.04 + 0.36 * p * p;   // (time running back, faster and faster)
    if (canStrike(foe)) dialga.face(angleTo(dialga, foe));
    if (t === 30) dialga.play('RearUp', { holdFrom: 2, holdTo: 3 });
    if (t % 2 === 0) inflow(b, st.orb > 0 ? mouthOf(dialga) : chestOf(dialga), 30 * s, TIME_SPECKS, 1.5 * Math.min(2, s));
    if (t % 12 === 0) b.sfx('og11m_tick', 0.5, dialga.x, 0.7 + p * 0.5);
    const chest = chestOf(dialga);
    b.addLight(chest.x, chest.y, 60 * s, TIME_BLUE, 0.3 * st.gem, 1);
    b.shakeAdd(0.006 + 0.018 * p);
    yield;
  }
  if (!canStrike(foe)) return yield* roarFades(dialga, st);
  if (!(yield* roarBeam(b, dialga, foe, st))) return yield* roarFades(dialga, st);
  yield* timeStops(b, dialga, foe, st, hold);
  const kbAng = angleTo(dialga, foe), sparkAt = middleOf(foe);
  hold.foe.release(); hold.foe = null;
  const fxBefore = b.fx.list.length;
  b.hit(dialga, foe, move, { frac: 1, kb: 6, kbAng, launch: 3.2, hitstop: 16, shake: 1.2, punch: 0.34, fx: 'spark' });
  b.fx.list.length = Math.min(b.fx.list.length, fxBefore);   // (the crystal's own burst in place of the engine's)
  for (const [i, cr] of st.crystals.entries()) i ? shatterSmall(b, cr) : crystalBursts(b, cr, foe, s);
  greatBlast(b, foe, sparkAt, Math.max(dialga.bodyH, foe.bodyH + foe.radius), s, { haze: TIME_BLUE, ring: TIME_CYAN, ray: TIME_WHITE });
  burstSparks(b, sparkAt, 24, TIME_SPECKS, 4);
  st.crystals = null;
  yield* roarFades(dialga, st);
}

/** The roar: the beam runs from Dialga's mouth to the foe; false when the foe is gone before it gets there. */
function* roarBeam(b, dialga, foe, st) {
  dialga.play('RearUp', { holdFrom: 4, holdTo: 10 });   // (its mouth wide open)
  b.sfx('cry_dialga', 0.95, dialga.x, 0.9); b.sfx('og11mb_rot_roar', 0.8, dialga.x, 0.9); b.sfx('mf_beam_fire', 0.6, dialga.x, 0.75);
  b.flash([170, 205, 255], 0.14, 6); b.punch(0.22); b.shakeAdd(0.8);
  st.beam = 1;
  for (let t = 0; t < ROAR.beamMaxTicks; t++) {
    if (!canStrike(foe)) return false;
    st.from = mouthOf(dialga);
    const to = middleOf(foe), dist = Math.hypot(to.x - st.from.x, to.y - st.from.y);
    st.ang = angleTo(st.from, to); st.len = Math.min(dist, st.len + ROAR.beamPxPerTick);
    if (t % 4 === 0) st.rings.push(0);
    st.rings = st.rings.map(u => u + ROAR.beamPxPerTick / Math.max(40, dist)).filter(u => u < 1);
    if (t % 6 === 0 && t < 18) st.shouts.push(0);
    st.shouts = st.shouts.map(a => a + 1).filter(a => a < ROAR_SHOUT_TICKS);
    st.hand -= 0.5;
    b.shakeAdd(0.03);
    if (st.len >= dist - 0.5) return true;
    yield;
  }
  return canStrike(foe);
}

/** Time stops: the foe sealed in adamant crystal and every speck in the air still; then time snaps forward, the crystal cracking. */
function* timeStops(b, dialga, foe, st, hold) {
  hold.foe = holdStill(b, foe);
  foe.play(foe.sp?.anims?.Hurt ? 'Hurt' : 'Idle'); foe.freezeFrame = 0;
  st.crystals = crystalCluster({ x: foe.x, y: foe.y, z: foe.z, radius: foe.radius, bodyH: Math.max(foe.bodyH, dialga.bodyH * CRYSTAL_OF_DIALGA) });
  b.sfx('og11m_timestop', 1, foe.x, 1); b.sfx('og11mb_rot_freeze', 0.7, foe.x, 0.95); b.flash([200, 220, 255], 0.12, 4);
  b.loopStop(`rotO${dialga.side}`);
  for (let t = 0; t < ROAR.sealTicks; t++) {
    st.grown = (t + 1) / ROAR.sealTicks; st.beam = 1 - st.grown * 0.5;
    st.shouts = st.shouts.map(a => a + 1).filter(a => a < ROAR_SHOUT_TICKS);
    yield;
  }
  const pose = dialga.animT;
  for (let t = 0; t < ROAR.stillTicks; t++) {
    freezeParticles(b, true);
    dialga.animT = pose;   // (Dialga too stands still: only its clock ticks on)
    st.beam = Math.max(0, st.beam - 0.06); st.orb = Math.max(0, st.orb - 0.04); st.shouts = [];
    if (t % 9 === 0) { st.hand += TAU / 60; b.sfx('og11m_tick', 0.75, foe.x, 0.75 - t * 0.004); b.shakeAdd(0.05); }
    st.crack = 0.25 * between(t, ROAR.stillTicks - 12, ROAR.stillTicks);
    b.dimT = Math.max(b.dimT || 0, 0.3);
    yield;
  }
  b.sfx('og11m_timeresume', 1, foe.x, 1);
  const grey = st.grey;
  for (let t = 0; t < ROAR.resumeTicks; t++) {
    freezeParticles(b, true);
    st.hand += 0.5 + t * 0.12;   // (the hands race forward)
    st.crack = 0.25 + 0.75 * (t + 1) / ROAR.resumeTicks;
    st.grey = grey * (1 - (t + 1) / ROAR.resumeTicks);   // (colour floods back as time runs again)
    yield;
  }
  freezeParticles(b, false);
}

/** After the blow (or with no foe left): colour comes back, the clock fades away. */
function* roarFades(dialga, st) {
  dialga.play('Idle', { loop: true });
  const from = { grey: st.grey, dial: st.dial, gem: st.gem, orb: st.orb };
  for (let t = 1; t <= ROAR.afterTicks; t++) {
    const k = 1 - t / ROAR.afterTicks;
    st.grey = from.grey * k; st.dial = from.dial * k; st.gem = from.gem * k; st.orb = from.orb * k; st.beam = 0;
    st.hand += 0.06 * k;
    yield;
  }
}

/** The crystal round a fighter: a long six-sided gem from the ground up, a little bigger than the body. */
function crystalShape(f) {
  const hw = Math.max(f.radius * 1.25, f.bodyH * 0.42, CRYSTAL_MIN_HALF_WIDTH_PX) + 6, h = Math.max(f.bodyH * 1.2 + 12, CRYSTAL_MIN_HEIGHT_PX), x = f.x, y = f.y - f.z + 3;
  const pts = [[x, y - h], [x + hw, y - h * 0.74], [x + hw * 0.9, y - h * 0.1], [x, y + hw * 0.16], [x - hw * 0.9, y - h * 0.1], [x - hw, y - h * 0.74]];
  const cracks = Array.from({ length: 7 }, (_, i) => {
    let a = i / 7 * TAU + Math.random() * 0.6, px = x, py = y - h * 0.5;
    return Array.from({ length: 4 }, () => { a += (Math.random() - 0.5) * 0.9; px += Math.cos(a) * hw * 0.3; py += Math.sin(a) * hw * 0.3; return [px, py]; });
  });
  return { x, y, hw, h, pts, cracks };
}

/** Dialga's chest crystal and the orb before its mouth, growing as it charges. */
function drawTimeCharge(ctx, dialga, st, frame) {
  const s = dialga.bodyH / 48;
  if (st.gem > 0.01) {
    const p = chestOf(dialga);
    glow(ctx, p.x, p.y, (12 + 12 * st.gem) * s, TIME_CYAN, 0.55 * st.gem);
    sparkle(ctx, p.x, p.y, (4 + 8 * st.gem) * s, frame * 0.03, st.gem);
  }
  if (st.orb > 0.01) {
    const p = mouthOf(dialga), r = ORB_RADIUS_PX * s * st.orb * (1 + 0.06 * Math.sin(frame * 0.5));
    glow(ctx, p.x, p.y, r * 3.4, TIME_BLUE, 0.55);
    for (const [k, rgb, a] of [[1, TIME_BLUE, 0.85], [0.74, TIME_CYAN, 0.95], [0.42, TIME_WHITE, 1]]) {
      ctx.fillStyle = rgba(rgb, a); ctx.beginPath(); ctx.arc(p.x, p.y, r * k, 0, TAU); ctx.fill();
    }
    sparkle(ctx, p.x, p.y, r * 2.4, -frame * 0.05, 0.8 * st.orb);
  }
}

/** The great clock behind Dialga: rims, minute marks, adamant hour gems, a gear ring turning against the hands. */
export function drawClock(ctx, c, st) {
  if (st.dial <= 0.01) return;
  const r = c.r * (0.55 + 0.45 * easeOut(st.dial)), w = Math.max(1, r / 40);
  const at = (a, d) => [c.x + Math.sin(a) * d, c.y - Math.cos(a) * d];   // (a: from 12 o'clock, clockwise)
  ctx.save();
  ctx.globalAlpha = st.dial;
  glow(ctx, c.x, c.y, r * 1.45, TIME_BLUE, 0.3 + 0.2 * st.gem);
  ctx.fillStyle = rgba(TIME_DEEP, 0.2); ctx.beginPath(); ctx.arc(c.x, c.y, r, 0, TAU); ctx.fill();
  for (const [k, lw, rgb, a] of [[1, 2.4, TIME_CYAN, 0.95], [0.93, 0.8, TIME_WHITE, 0.6], [0.64, 1, TIME_BLUE, 0.85]]) {
    ctx.strokeStyle = rgba(rgb, a); ctx.lineWidth = lw * w; ctx.beginPath(); ctx.arc(c.x, c.y, r * k, 0, TAU); ctx.stroke();
  }
  ctx.strokeStyle = rgba(TIME_WHITE, 0.8);
  for (let i = 0; i < 60; i++) {
    const a = i / 60 * TAU, long = i % 5 === 0;
    ctx.lineWidth = (long ? 1.2 : 0.6) * w;
    ctx.beginPath(); ctx.moveTo(...at(a, r * 0.89)); ctx.lineTo(...at(a, r * (long ? 0.8 : 0.85))); ctx.stroke();
  }
  for (let i = 0; i < 12; i++) sparkle(ctx, ...at(i / 12 * TAU, r * 0.72), r * 0.06, i / 12 * TAU, 0.9, TIME_CYAN);
  ctx.fillStyle = rgba(TIME_CYAN, 0.7);
  for (let i = 0; i < 24; i++) {   // (the gear ring)
    const a = i / 24 * TAU - st.hand * 0.2, [x, y] = at(a, r * 0.6);
    ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.fillRect(-w * 0.9, -w * 1.6, w * 1.8, w * 3.2); ctx.restore();
  }
  ctx.lineCap = 'round';
  ctx.shadowColor = rgba(TIME_CYAN, 1); ctx.shadowBlur = 6;
  for (const [a, len, lw, rgb] of [[st.hand / 12, 0.42, 3.6, TIME_CYAN], [st.hand, 0.62, 2.4, TIME_WHITE]]) {
    ctx.strokeStyle = rgba(rgb, 1); ctx.lineWidth = lw * w;
    ctx.beginPath(); ctx.moveTo(...at(a + Math.PI, r * 0.1)); ctx.lineTo(...at(a, r * len)); ctx.stroke();
  }
  ctx.shadowBlur = 0;
  sparkle(ctx, c.x, c.y, r * 0.1, 0, 1, TIME_WHITE);
  ctx.restore();
}

/** The whole screen's shades are drawn this many times smaller, then laid over it: a gradient worked out for each of its pixels is slow. */
const SHADE_SCALE = 8;
let shadeSheet = null;

/** The world outside the clock loses its colour, a cold blue over it: time stopped there. */
export function drawStilledWorld(ctx, clock, k) {
  if (k <= 0.01) return;
  ctx.save();
  const m = ctx.getTransform(), p = m.transformPoint(new DOMPoint(clock.x, clock.y)), zoom = Math.hypot(m.a, m.b);
  const r0 = clock.r * 1.05 * zoom / SHADE_SCALE, r1 = (clock.r + STILL_FADE_PX) * zoom / SHADE_SCALE, x = p.x / SHADE_SCALE, y = p.y / SHADE_SCALE;
  const w = Math.ceil(ctx.canvas.width / SHADE_SCALE), h = Math.ceil(ctx.canvas.height / SHADE_SCALE), sheet = shadeSheet ||= document.createElement('canvas');
  if (sheet.width !== w || sheet.height !== h) Object.assign(sheet, { width: w, height: h });
  const shade = sheet.getContext('2d');
  ctx.setTransform(new DOMMatrix());   // in the canvas's own px (numbers would be the layout's: engine patch 129)
  ctx.imageSmoothingEnabled = true;
  for (const [op, rgb, a] of [['saturation', [128, 128, 128], k], ['source-over', [40, 70, 150], 0.22 * k]]) {
    const g = shade.createRadialGradient(x, y, r0, x, y, r1);
    g.addColorStop(0, rgba(rgb, 0)); g.addColorStop(1, rgba(rgb, a));
    shade.clearRect(0, 0, w, h); shade.fillStyle = g; shade.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = op; ctx.drawImage(sheet, 0, 0, w * SHADE_SCALE, h * SHADE_SCALE);
  }
  ctx.restore();
}

/** The beam of time with clock rims running along it, the rings of the roar, the crystal and its cracks. */
function drawTimeBeam(ctx, st, s, frame) {
  if (st.beam > 0.01 && st.len > 4 && st.from) {
    const w = BEAM_HALF_WIDTH_PX * s * st.beam, len = st.len;
    ctx.save(); ctx.translate(st.from.x, st.from.y); ctx.rotate(st.ang);
    const haze = ctx.createLinearGradient(0, -w * 2.2, 0, w * 2.2);
    [[0, 0], [0.3, 0.35], [0.5, 0.55], [0.7, 0.35], [1, 0]].forEach(([at, a]) => haze.addColorStop(at, rgba(at === 0.5 ? TIME_CYAN : TIME_BLUE, a)));
    ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = haze; ctx.fillRect(0, -w * 2.2, len, w * 4.4);
    ctx.globalCompositeOperation = 'source-over';
    const body = ctx.createLinearGradient(0, -w, 0, w);
    [[0, TIME_BLUE], [0.3, TIME_CYAN], [0.5, TIME_WHITE], [0.7, TIME_CYAN], [1, TIME_BLUE]].forEach(([at, rgb]) => body.addColorStop(at, rgba(rgb, 0.92)));
    ctx.fillStyle = body; ctx.beginPath();
    for (let i = 0; i <= 24; i++) ctx.lineTo(len * i / 24, -w * (0.8 + 0.12 * Math.sin(i * 1.7 - frame * 0.6)));
    for (let i = 24; i >= 0; i--) ctx.lineTo(len * i / 24, w * (0.8 + 0.12 * Math.sin(i * 1.3 + frame * 0.55)));
    ctx.fill();
    ctx.fillStyle = rgba(TIME_WHITE, 1); ctx.fillRect(0, -w * 0.22, len, w * 0.44);
    for (const u of st.rings) {   // (clock rims riding the beam)
      ctx.strokeStyle = rgba(TIME_WHITE, 0.85 * Math.min(1, (1 - u) * 3)); ctx.lineWidth = Math.max(1, w * 0.16);
      ctx.beginPath(); ctx.ellipse(u * len, 0, w * 0.32, w * 1.35, 0, 0, TAU); ctx.stroke();
    }
    glow(ctx, len, 0, w * 3, TIME_CYAN, 0.6 * st.beam);
    ctx.restore();
  }
  if (st.from) for (const age of st.shouts) {   // (the roar's rings, spreading towards the foe)
    const k = age / ROAR_SHOUT_TICKS;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = rgba(TIME_CYAN, 0.9 * (1 - k)); ctx.lineWidth = 3 * s * (1 - k);
    ctx.beginPath(); ctx.arc(st.from.x, st.from.y, (6 + 90 * easeOut(k)) * s, st.ang - 0.9, st.ang + 0.9); ctx.stroke();
    ctx.restore();
  }
  if (st.crystals) drawCluster(ctx, st, frame);
}

/** The adamant crystal round the foe, grown from the ground up (k), cracking (crack). */
function drawCrystal(ctx, cr, k, crack, frame) {
  const outline = () => { ctx.beginPath(); cr.pts.forEach(([x, y]) => ctx.lineTo(x, y)); ctx.closePath(); };
  ctx.save();
  ctx.beginPath(); ctx.rect(cr.x - cr.hw - 4, cr.y + cr.hw, cr.hw * 2 + 8, -(cr.h + cr.hw * 1.2) * easeOut(k)); ctx.clip();
  glow(ctx, cr.x, cr.y - cr.h * 0.5, cr.h * 0.8, TIME_CYAN, 0.25);
  const fill = ctx.createLinearGradient(cr.x - cr.hw, 0, cr.x + cr.hw, 0);
  [[0, TIME_CYAN, 0.42], [0.45, TIME_WHITE, 0.2], [1, TIME_BLUE, 0.45]].forEach(([at, rgb, a]) => fill.addColorStop(at, rgba(rgb, a)));
  outline(); ctx.fillStyle = fill; ctx.fill();
  ctx.strokeStyle = rgba(TIME_WHITE, 0.45); ctx.lineWidth = 0.8;
  const [top, , rightLow, bottom, leftLow] = cr.pts, mid = [cr.x, cr.y - cr.h * 0.42];
  for (const p of [rightLow, bottom, leftLow, top]) { ctx.beginPath(); ctx.moveTo(...mid); ctx.lineTo(...p); ctx.stroke(); }
  outline(); ctx.strokeStyle = rgba(TIME_WHITE, 0.9); ctx.lineWidth = 1.4; ctx.stroke();
  ctx.strokeStyle = rgba(TIME_WHITE, 0.55 + 0.25 * Math.sin(frame * 0.2)); ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(cr.x - cr.hw * 0.55, cr.y - cr.h * 0.68); ctx.lineTo(cr.x - cr.hw * 0.3, cr.y - cr.h * 0.22); ctx.stroke();
  if (crack > 0) {
    ctx.strokeStyle = rgba([255, 255, 255], 0.95); ctx.lineWidth = 1.2;
    for (const line of cr.cracks) {
      const n = Math.ceil(line.length * crack);
      ctx.beginPath(); ctx.moveTo(cr.x, cr.y - cr.h * 0.5); line.slice(0, n).forEach(([x, y]) => ctx.lineTo(x, y)); ctx.stroke();
    }
  }
  ctx.restore();
}

const CRYSTAL_ROOM = 1.3;   // (the crystal against the body in it)
/** The Adamant Crystal over a body, and small ones out of the ground round its foot, each leaning out (f: { x, y, z, bodyH, radius }). */
export function crystalCluster(f) {
  const big = crystalShape({ x: f.x, y: f.y, z: 0, bodyH: (f.bodyH + f.z) * CRYSTAL_ROOM, radius: f.radius * CRYSTAL_ROOM });
  const small = [-1.15, -0.8, -0.45, 0.4, 0.75, 1.1].map((side, i) => {
    const h = f.bodyH * (0.34 + 0.3 * Math.random());
    const cr = crystalShape({ x: 0, y: 0, z: 0, bodyH: h, radius: h * 0.16 });
    return Object.assign(cr, { hwScale: 0.5, at: { x: f.x + side * big.hw, y: f.y + 4 + (i % 2) * 7 }, lean: side * 0.42, from: 0.15 + 0.08 * (i % 3) });
  });
  return [big, ...small];
}

/** The crystals, grown so far (st.grown), the great one cracking (st.crack), the light of a change of form in it (st.light). */
export function drawCluster(ctx, st, frame) {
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
export function shatterSmall(b, cr) {
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI * Math.random(), v = 1.5 + Math.random() * 2.5;
    b.fx.add({ x: cr.at.x, y: cr.at.y - cr.h * 0.4, vx: Math.cos(a) * v, vy: Math.sin(a) * v, grav: 0.14, rot: a, life: 26, size: 6, size1: 2, stops: TIME_SPECKS, shape: 'shard', add: false });
  }
}

/** The crystal bursts: shards fly, a ring of light runs over the ground. */
export function crystalBursts(b, cr, foe, s) {
  b.sfx('og11mb_rot_blast', 1, cr.x, 0.85); b.sfx('mf_b_boom', 0.8, cr.x, 0.8); b.sfx('og11_quake_sub', 0.7, cr.x);
  b.sfx('shatter', 0.6, cr.x, 0.9); b.sfx('skull_impact', 0.6, cr.x, 0.8);
  b.flash([190, 225, 255], 0.2, 7);
  b.decals.crater(foe.x, foe.y + 2, Math.round(10 + 4 * s));
  const count = Math.max(CRYSTAL_SHARDS, Math.round(cr.h / CRYSTAL_PX_PER_SHARD));
  const shards = Array.from({ length: count }, (_, i) => {
    const a = i / count * TAU + Math.random() * 0.3, v = 2 + Math.random() * 2.5;
    return { x: cr.x + Math.cos(a) * cr.hw * 0.6, y: cr.y - cr.h * 0.5 + Math.sin(a) * cr.h * 0.35, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.8 - 1.6, rot: Math.random() * TAU, vr: (Math.random() - 0.5) * 0.5, r: (3 + Math.random() * 4) * Math.min(2, Math.max(1, s)) };
  });
  flingBits(b, shards, 44, 0.16, (ctx, p, a) => {
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.globalAlpha = a;
    ctx.beginPath(); ctx.moveTo(0, -p.r); ctx.lineTo(p.r * 0.55, p.r * 0.5); ctx.lineTo(-p.r * 0.45, p.r * 0.35); ctx.closePath();
    ctx.fillStyle = rgba(TIME_CYAN, 0.7); ctx.fill(); ctx.strokeStyle = rgba(TIME_WHITE, 0.95); ctx.lineWidth = 0.8; ctx.stroke();
    ctx.restore();
  });
  b.visual({
    layer: 'ground', owner: 'arena', life: 24,
    draw: (ctx, frame, age) => {
      const k = age / 24;
      ctx.strokeStyle = rgba(TIME_CYAN, 0.9 * (1 - k)); ctx.lineWidth = 4 * s * (1 - k);
      ctx.beginPath(); ctx.ellipse(foe.x, foe.y + 1, (10 + 90 * easeOut(k)) * s, (4 + 32 * easeOut(k)) * s, 0, 0, TAU); ctx.stroke();
    },
  });
}

// ---------- Spacial Rend ----------

const REND = { chargeTicks: 30, swingTicks: 4, waveTicks: 8, waveFadeTicks: 12, cutGapTicks: 6, tearTicks: 14, flareTicks: 4, closeTicks: 26,
  // its Attack frames once it lunges, and how long before the wave flies it has to begin for that
  lunge: { ticks: 21, hold: { holdFrom: 10, holdTo: 13 } }, originLunge: { ticks: 16, hold: { holdFrom: 6, holdTo: 8 } } };
/** The slashes that cross the wave's rent at the foe: their turn from the wave's way (radians). */
const REND_CROSSES = [1.05, -0.8];
/** The three cuts of its change of form (form-scenes.js): their tilt (radians from level) and length against the first. */
export const REND_CUTS = [{ tilt: -0.62, size: 1 }, { tilt: 0.55, size: 1 }, { tilt: 0.04, size: 1.35 }];
const RENT_OPEN_TICKS = 6;
const SPACE_SHARDS = 30;
const SPACE_MAGENTA = [235, 40, 200], SPACE_PINK = [255, 110, 210], SPACE_PALE = [255, 215, 245], SPACE_WHITE = [255, 250, 255], VOID_DEEP = [10, 4, 28], VOID_VIOLET = [64, 20, 110];
export const SPACE_SPECKS = [[0, [255, 255, 255], 1], [0.4, [255, 170, 230], 1], [1, SPACE_PINK, 0]];

export const isOrigin = f => /ORIGIN/.test(f.name);
/** The pearl on Palkia's shoulder, the one the sprite shows, in either Forme (measured on their frames). */
export function pearlOf(f) {
  const at = middleOf(f);
  if (!isOrigin(f)) return { x: at.x + Math.cos(f.ang) * f.bodyH * 0.02, y: at.y + f.bodyH * 0.15 };
  const head = f.pt('head'), center = f.pt('center');
  return { x: center.x, y: center.y + (head.y - center.y) * 0.4 };
}
/** The globe of bent space round the foe. */
export const globeOf = foe => ({ ...middleOf(foe), r: Math.max(50, foe.bodyH * 0.9 + foe.radius * 0.6) });

/** The edge of Palkia's body on the side it faces (seen from above and before): there its arm gathers the light, and from there the wave flies. */
const armOf = f => ({ x: f.x + Math.cos(f.ang) * f.radius * 1.1, y: f.y - f.z - f.bodyH * (0.5 - 0.42 * Math.sin(f.ang)) });

/** Where the wave flies from: the arm; or, where a foe close to so tall a body would have it fly the wrong way, just short of the foe. */
function waveStart(f, to) {
  const arm = armOf(f), dx = Math.cos(f.ang), dy = Math.sin(f.ang), near = f.bodyH * 0.5;
  return (to.x - arm.x) * dx + (to.y - arm.y) * dy > near ? arm : { x: to.x - dx * near, y: to.y - dy * near };
}

function* spacialRend(b, palkia, foe) {
  const st = { pearl: 0, arm: 0, mark: 0, center: middleOf(foe), wave: null, rents: [], gone: false };
  const hold = { foe: null };
  const gone = () => st.gone, s = palkia.bodyH / 48;
  b.visual({ layer: 'depth', y: () => frontOf(palkia), update: gone, draw: (ctx, frame) => !palkia.hidden && drawRendCharge(ctx, palkia, st, frame) });
  b.visual({ layer: 'top', update: gone, draw: (ctx, frame) => drawRend(ctx, b, palkia, foe, st, Math.min(2.2, s), frame) });
  const cleanup = () => {
    st.gone = true;
    hold.foe?.release();
    if (b.camWide?.owner === palkia) b.camWide = null;
  };
  yield* guarded(b, palkia, cleanup, rendScript(b, palkia, foe, this, st, hold));
}

function* rendScript(b, palkia, foe, move, st, hold) {
  const s = palkia.bodyH / 48, waveRadius = palkia.bodyH * 0.82, lunge = isOrigin(palkia) ? REND.originLunge : REND.lunge;
  palkia.face(angleTo(palkia, foe));
  b.threat(palkia, foe, 'proj');
  if (canStrike(foe)) b.camWide = framing(palkia, foe, 30);
  palkia.play('Charge', { loop: true });
  b.sfx('og11ma_void', 0.6, palkia.x, 0.8); b.sfx('mf4_rumble', 0.5, palkia.x, 0.7); b.sfx('d18th_psy_grip', 0.35, foe.x, 0.7);
  for (let t = 0; t < REND.chargeTicks; t++) {
    const p = (t + 1) / REND.chargeTicks;
    st.pearl = 1.4 * easeOut(between(t, 0, 18)); st.arm = between(t, 6, REND.chargeTicks); st.mark = between(t, 10, REND.chargeTicks);
    if (canStrike(foe)) { palkia.face(angleTo(palkia, foe)); st.center = middleOf(foe); }
    if (t === REND.chargeTicks - lunge.ticks) palkia.play('Attack', lunge.hold);   // (it rears, to lunge as it slashes)
    if (t % 2 === 0) inflow(b, pearlOf(palkia), 20 * s, SPACE_SPECKS, 1.3 * Math.min(2, s));
    inflow(b, armOf(palkia), 26 * s, SPACE_SPECKS, 1.5 * Math.min(2, s));
    if (t === REND.chargeTicks - REND.swingTicks) {
      b.sfx('cry_palkia', 0.95, palkia.x, 0.95); b.sfx('og11ma_rend_slash', 1, palkia.x, 0.8);
      b.flash([255, 190, 240], 0.14, 5);
    }
    const arm = armOf(palkia), swing = between(t, REND.chargeTicks - REND.swingTicks - 1, REND.chargeTicks - 1);
    if (swing > 0) st.wave = { from: waveStart(palkia, st.center), to: st.center, r: waveRadius, swept: swing, t: 0 };   // (it swings the wave out along its body)
    b.addLight(arm.x, arm.y, 60 * s, SPACE_PINK, 0.6 * st.arm, 1);
    b.dimT = Math.max(b.dimT || 0, 0.55 * p);
    b.shakeAdd(0.008 + 0.02 * p);
    yield;
  }
  if (!canStrike(foe)) return yield* rendCloses(palkia, st);
  b.shakeAdd(0.7); b.punch(0.2);
  st.wave = { from: waveStart(palkia, st.center), to: st.center, r: waveRadius, swept: 1, t: 0 };
  for (let t = 1; t <= REND.waveTicks; t++) {
    st.wave.t = t; st.arm = st.mark = 1 - t / REND.waveTicks;
    b.shakeAdd(0.12);
    b.dimT = Math.max(b.dimT || 0, 0.55);
    yield;
  }
  if (!canStrike(foe)) return yield* rendCloses(palkia, st);
  hold.foe = holdStill(b, foe);
  foe.play(foe.sp?.anims?.Hurt ? 'Hurt' : 'Idle'); foe.freezeFrame = 0;
  yield* cutSpace(b, palkia, foe, st);
  const kbAng = angleTo(palkia, foe);
  hold.foe.release(); hold.foe = null;
  const fxBefore = b.fx.list.length;
  b.hit(palkia, foe, move, { frac: 1, highCrit: true, kb: 5, kbAng, hitstop: 14, shake: 1.5, punch: 0.34, fx: 'spark' });
  b.fx.list.length = Math.min(b.fx.list.length, fxBefore);   // (space's own burst in place of the engine's)
  st.rents = [];
  spaceSlamsShut(b, palkia, foe, st.center);
  yield* rendCloses(palkia, st);
}

/** The wave goes through the foe and rips space open from Palkia to behind it; two more slashes cross the rent there; then all flare. */
function* cutSpace(b, palkia, foe, st) {
  const c = st.center, { from } = st.wave, ang = Math.atan2(c.y - from.y, c.x - from.x), size = Math.max(palkia.bodyH, foe.bodyH + foe.radius);
  const across = (turn, before, beyond, half, peak) => rentBetween(
    { x: c.x - Math.cos(ang + turn) * before, y: c.y - Math.sin(ang + turn) * before }, { x: c.x + Math.cos(ang + turn) * beyond, y: c.y + Math.sin(ang + turn) * beyond }, half, peak);
  const total = REND_CROSSES.length * REND.cutGapTicks + REND.cutGapTicks + REND.tearTicks;
  for (let t = 0; t < total; t++) {
    const i = t / REND.cutGapTicks;
    if (t === 0) {
      const way = Math.hypot(c.x - from.x, c.y - from.y);
      st.rents.push(across(0, way, size * 0.6, size * 0.15, way / (way + size * 0.6)));
      splitGround(b, { x: palkia.x + Math.cos(palkia.ang) * palkia.radius, y: palkia.y + Math.sin(palkia.ang) * palkia.radius * 0.6 }, foe, size * 0.6);
      b.sfx('og11m_rift_tear', 0.9, foe.x, 0.7); b.sfx('mf_b_boom', 0.6, foe.x, 0.8); b.sfx('mf_e_space_crack', 0.6, foe.x, 0.8);
      b.flash([255, 205, 242], 0.2, 5); b.shakeAdd(0.8);
    } else if (REND_CROSSES[i - 1]) {
      st.rents.push(across(REND_CROSSES[i - 1], size * 0.55, size * 0.75, size * 0.08, 0.45));
      b.sfx('og11ma_rend_slash', 0.6, foe.x, 1 + i * 0.1); b.sfx('mf_e_space_crack', 0.5, foe.x, 1 + i * 0.1);
      b.shakeAdd(0.5);
    }
    if (st.wave && ++st.wave.t > REND.waveTicks + REND.waveFadeTicks) st.wave = null;
    for (const rent of st.rents) { rent.age++; rent.open = easeOut(between(rent.age, 1, RENT_OPEN_TICKS)) * (1 + 0.05 * Math.sin(t * 1.3)); }
    if (t % 2) inflow(b, c, size * 0.7, SPACE_SPECKS, 2);   // (the void draws in what is round it)
    b.addLight(c.x, c.y, size, SPACE_PINK, 0.7, 1);
    b.dimT = Math.max(b.dimT || 0, 0.6);
    b.shakeAdd(0.05);
    yield;
  }
  b.sfx('og11ma_rend_snap', 1, foe.x, 0.9); b.sfx('lg13r3d_void_boom', 1, foe.x, 0.75);
  for (let t = 1; t <= REND.flareTicks; t++) {
    const k = t / REND.flareTicks;
    for (const rent of st.rents) { rent.heat = k; rent.open = 1.25 - 0.9 * k * k; }   // (white hot, they slam shut)
    b.dimT = Math.max(b.dimT || 0, 0.6);
    yield;
  }
}

/** What is left of it fades, Palkia stands. */
function* rendCloses(palkia, st) {
  palkia.play('Idle', { loop: true });
  const { pearl, arm } = st;
  st.wave = null; st.mark = 0;
  for (let t = 1; t <= REND.closeTicks; t++) {
    const k = 1 - t / REND.closeTicks;
    st.pearl = pearl * k; st.arm = arm * k;
    yield;
  }
}

/** Space slams shut on the foe and bursts, as large as Palkia is: rings, a blast on along the wave's way, a crater. */
function spaceSlamsShut(b, palkia, foe, c) {
  const s = palkia.bodyH / 48, size = Math.max(palkia.bodyH, foe.bodyH + foe.radius), ang = palkia.ang;
  spaceBursts(b, c, s, size * 0.08);
  b.flash([255, 225, 248], 0.34, 7);
  greatBlast(b, foe, c, size, s, { haze: SPACE_MAGENTA, ring: SPACE_PINK, ray: SPACE_PALE });
  for (let i = 0; i < 34; i++) {
    const a = ang + (Math.random() - 0.5) * 0.9, v = size * (0.04 + Math.random() * 0.07);
    b.fx.add({ x: c.x, y: c.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, drag: 0.08, life: 14 + Math.floor(Math.random() * 12), size: 2 + Math.random() * 2, stops: SPACE_SPECKS, shape: 'streak', stretch: 4, glow: 1 });
  }
}

const LIGHT_WHITE = [255, 255, 255];
const BLAST = { ticks: 28, points: 13, layers: [1, 0.78, 0.5] };   // (layers: the star of light in the haze's colour, the rays', white)
/** A blast as large as the one that set it off (`size` px): a star of light and its rays over the foe, two rings along the ground, which it leaves broken. */
function greatBlast(b, foe, c, size, s, { haze, ring, ray }) {
  const rays = Array.from({ length: 13 }, (_, i) => ({ a: (i + Math.random() * 0.7) / 13 * TAU, long: size * (0.45 + Math.random() * 0.5), half: size * (0.012 + Math.random() * 0.016) }));
  const star = Array.from({ length: BLAST.points * 2 }, (_, i) => ({ a: (i + (Math.random() - 0.5) * 0.5) / BLAST.points * Math.PI, r: size * (i % 2 ? 0.22 + Math.random() * 0.06 : 0.5 + Math.random() * 0.4) }));
  b.visual({
    layer: 'top', owner: 'arena', life: BLAST.ticks,
    draw: (ctx, frame, age) => {
      const k = age / BLAST.ticks, out = easeOut(0.35 + k * 1.6), fade = Math.min(1, 2 * (1 - k));
      glow(ctx, c.x, c.y, size * (0.5 + 0.6 * out), haze, 0.9 * (1 - k));
      BLAST.layers.forEach((share, i) => {
        ctx.fillStyle = rgba([haze, ray, LIGHT_WHITE][i], [0.7, 0.9, 1][i] * fade); ctx.beginPath();
        for (const { a, r } of star) ctx.lineTo(c.x + Math.cos(a) * r * share * out, c.y + Math.sin(a) * r * share * out * 0.85);
        ctx.fill();
      });
      glow(ctx, c.x, c.y, size * (0.2 + 0.25 * out), LIGHT_WHITE, 1 - k * k);
      for (const { a, long, half } of rays) spindle(ctx, c, a, long * out * k * 0.9, long * out, half * (1 - k), ray, 1 - k);
    },
  });
  for (const [life, reach, width] of [[16, 0.95, 9], [28, 1.5, 4]]) {
    b.visual({
      layer: 'ground', owner: 'arena', life,
      draw: (ctx, frame, age) => {
        const k = age / life, r = size * reach * easeOut(k);
        ctx.strokeStyle = rgba(width > 4 ? LIGHT_WHITE : ring, 0.95 * (1 - k)); ctx.lineWidth = width * Math.min(2, s) * (1 - k);
        ctx.beginPath(); ctx.ellipse(foe.x, foe.y, r, r * 0.42, 0, 0, TAU); ctx.stroke();
      },
    });
  }
  b.decals.crater(foe.x, foe.y, Math.max(12, size * 0.16));
}

/** A streak of light that runs out thin at both ends, from `near` to `far` px off a point. */
function spindle(ctx, at, ang, near, far, half, rgb, a) {
  ctx.save(); ctx.translate(at.x, at.y); ctx.rotate(ang); ctx.fillStyle = rgba(rgb, a);
  ctx.beginPath(); ctx.moveTo(near, 0); ctx.quadraticCurveTo((near + far) / 2, -half * 2, far, 0); ctx.quadraticCurveTo((near + far) / 2, half * 2, near, 0); ctx.fill();
  ctx.restore();
}

const SPLIT_DARK = [22, 14, 16], SPLIT_RIM = [150, 130, 112];
/** The ground splits under the wave's way, from Palkia's feet through the foe's and `beyond` px on; it stays so, as all damage to an arena does. */
function splitGround(b, from, foe, beyond) {
  const ang = Math.atan2(foe.y - from.y, foe.x - from.x), dx = Math.cos(ang), dy = Math.sin(ang), long = Math.hypot(foe.x - from.x, foe.y - from.y) + beyond;
  let sway = 0;
  for (let d = 0; d < long; d += 0.7) {
    sway = (sway + (Math.random() - 0.5) * 1.1) * 0.98;
    const half = beyond * 0.035 * Math.sin(Math.PI * d / long) ** 0.6 * (0.6 + 0.6 * Math.random());
    const at = v => [from.x + dx * d - dy * (v + sway), from.y + dy * d + dx * (v + sway)];
    for (let v = -half; v <= half; v += 0.7) b.decals.px(...at(v), SPLIT_DARK, 0.85);
    b.decals.px(...at(dx >= 0 ? half + 1 : -half - 1), SPLIT_RIM, 0.4);   // (its lower lip, in the light)
    if (Math.random() < 0.04) b.decals.crack(...at(0), beyond * (0.1 + Math.random() * 0.2), ang + (Math.random() < 0.5 ? -1 : 1) * (0.5 + Math.random() * 0.8));
  }
}

/** Stars of the void, in a cut's own frame (u: along it, -1 … 1; v: across, -1 … 1). */
export const starsFor = () => Array.from({ length: 7 }, () => ({ u: (Math.random() - 0.5) * 1.6, v: (Math.random() - 0.5) * 1.4, r: 0.5 + Math.random() }));

/** Space bursts where the cuts were: pieces of it fly off, the void in them; a pink ring. spread: px round c the pieces start in. */
export function spaceBursts(b, c, s, spread = 8) {
  b.sfx('mf_b_boom', 0.7, c.x, 1); b.sfx('shatter', 0.5, c.x, 1.2);
  b.flash([255, 205, 240], 0.22, 6);
  b.fx.add({ x: c.x, y: c.y, life: 20, size: 8, size1: 90 * Math.min(2, s), stops: [[0, [255, 255, 255], 0.9], [1, SPACE_PINK, 0]], shape: 'ring', width: 3 });
  burstSparks(b, c, 20, SPACE_SPECKS, 4);
  const big = Math.min(2.2, Math.max(1, s));
  const pieces = Array.from({ length: SPACE_SHARDS }, (_, i) => {
    const a = i / SPACE_SHARDS * TAU + Math.random() * 0.4, v = (1.5 + Math.random() * 3.5) * big;
    return { x: c.x + Math.cos(a) * spread, y: c.y + Math.sin(a) * spread * 0.75, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.75, rot: a + (Math.random() - 0.5), vr: (Math.random() - 0.5) * 0.35, r: (3 + Math.random() * 6) * big, thin: 0.18 + Math.random() * 0.25, rgb: i % 3 ? VOID_VIOLET : SPACE_PALE };
  });
  flingBits(b, pieces, 34, 0.03, (ctx, p, a) => {   // (slivers of it, the void in them; space has little weight)
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.globalAlpha = a;
    ctx.beginPath(); ctx.moveTo(p.r, 0); ctx.lineTo(-p.r * 0.5, -p.r * p.thin); ctx.lineTo(-p.r * 0.8, p.r * p.thin * 0.7); ctx.closePath();
    ctx.fillStyle = rgba(p.rgb, 0.9); ctx.fill(); ctx.strokeStyle = rgba(SPACE_PINK, 1); ctx.lineWidth = 0.9; ctx.stroke();
    ctx.restore();
  });
}

/** Palkia's pearl glowing. */
export function drawPearl(ctx, palkia, k, frame) {
  if (k <= 0.01) return;
  const p = pearlOf(palkia), s = Math.min(2.2, palkia.bodyH / 48), r = (2.4 + 1.6 * k + 0.6 * Math.sin(frame * 0.3)) * s;
  glow(ctx, p.x, p.y, r * 7, [255, 140, 220], 0.5 * k);
  ctx.fillStyle = rgba(SPACE_PALE, 0.9 * k); ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, TAU); ctx.fill();
  sparkle(ctx, p.x, p.y, r * 2.6, frame * 0.04, 0.8 * k);
}

/** Palkia's pearls blazing, and the light its arm gathers. */
function drawRendCharge(ctx, palkia, st, frame) {
  drawPearl(ctx, palkia, st.pearl, frame);
  if (st.arm <= 0.01) return;
  const at = armOf(palkia), s = palkia.bodyH / 48, r = (2 + 3.5 * st.arm + 0.4 * Math.sin(frame * 0.6)) * s;
  glow(ctx, at.x, at.y, r * 4, SPACE_MAGENTA, 0.7 * st.arm); glow(ctx, at.x, at.y, r * 1.5, SPACE_WHITE, st.arm);
  sparkle(ctx, at.x, at.y, r * 2.8, frame * 0.05, st.arm);
}

/** The line along which space will part, the wave, the rents at the foe, and the light of each slash. */
function drawRend(ctx, b, palkia, foe, st, s, frame) {
  const c = st.center, from = st.wave?.from || waveStart(palkia, c);
  if (st.mark > 0.01) spindle(ctx, from, angleTo(from, c), 0, Math.hypot(c.x - from.x, c.y - from.y) * 1.25, (0.5 + 0.4 * Math.sin(frame * 0.9)) * s, SPACE_PALE, 0.8 * st.mark);
  if (st.rents.length) {
    slipAlong(ctx, st.rents[0]);
    drawRents(ctx, st.rents, s);
    if (!foe.hidden && b.pbIs3DView !== true && foe.bodyH < palkia.bodyH / 2) foe.draw(ctx, b.scratch);   // (a small foe hangs in the void; a giant's body is cut open itself)
  }
  if (st.wave) drawWave(ctx, st.wave);
  for (const rent of st.rents) {
    const k = Math.max(0.14, 1 - rent.age / 7);   // (a burning line through the foe is left of it)
    for (const [half, rgb, a] of [[9, SPACE_MAGENTA, 0.5], [5, SPACE_PINK, 0.9], [2.4, SPACE_WHITE, 1]]) spindle(ctx, rent.from, rent.ang, -rent.long * 0.15, rent.long * 1.15, half * s * k, rgb, a * Math.min(1, k * 1.5));
    if (rent.heat > 0) glow(ctx, c.x, c.y, rent.long * 0.45, SPACE_PALE, 0.35 * rent.heat);
  }
}

/** Space round the foe swells like a lens and shows its lines, a globe turning. */
export function drawGlobe(ctx, c, r, k, spin, frame) {
  shiftSpace(ctx, cx => cx.arc(c.x, c.y, r * 0.96, 0, TAU), 0, 0, 1 + 0.07 * k * (1 + 0.3 * Math.sin(frame * 0.25)), c.x, c.y);
  ctx.save();
  const tint = ctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, r);
  tint.addColorStop(0, rgba(VOID_VIOLET, 0)); tint.addColorStop(1, rgba(SPACE_PINK, 0.16 * k));
  ctx.fillStyle = tint; ctx.beginPath(); ctx.arc(c.x, c.y, r, 0, TAU); ctx.fill();
  ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(SPACE_PINK, 0.32 * k); ctx.lineWidth = 0.8;
  for (let j = -3; j <= 3; j++) {   // (its latitudes)
    const lat = j / 4 * Math.PI / 2, rx = r * Math.cos(lat);
    ctx.beginPath(); ctx.ellipse(c.x, c.y + r * Math.sin(lat), rx, rx * 0.25, 0, 0, TAU); ctx.stroke();
  }
  for (let i = 0; i < 6; i++) {   // (its meridians, turning)
    const rx = r * Math.abs(Math.sin(spin + i * Math.PI / 6));
    ctx.beginPath(); ctx.ellipse(c.x, c.y, Math.max(0.5, rx), r, 0, 0, TAU); ctx.stroke();
  }
  ctx.strokeStyle = rgba(SPACE_PALE, 0.55 * k); ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.arc(c.x, c.y, r, 0, TAU); ctx.stroke();
  ctx.restore();
}

const WAVE_SHEET = { w: 300, h: 460, r: 220 };   // (the crescent's middle lies r px right of its left edge)
let waveSheet = null;
/** The crescent of light, bulging to the right: brush strokes along its bow, white hot in the middle, magenta at the rims, frayed behind. */
function waveSheetOf() {
  if (waveSheet) return waveSheet;
  waveSheet = Object.assign(document.createElement('canvas'), { width: WAVE_SHEET.w, height: WAVE_SHEET.h });
  const ctx = waveSheet.getContext('2d'), { h, r } = WAVE_SHEET;
  ctx.translate(0, h / 2); ctx.lineCap = 'round';
  const crescent = (front, back, reach) => {   // (between two bows that meet at its points)
    ctx.beginPath();
    for (let i = -20; i <= 20; i++) ctx.lineTo(front * Math.cos(i / 20 * reach), r * Math.sin(i / 20 * reach));
    for (let i = 20; i >= -20; i--) ctx.lineTo(back * Math.cos(i / 20 * reach) + (front - back) * Math.cos(reach) * 0.9, r * Math.sin(i / 20 * reach));
    ctx.closePath();
  };
  for (const [front, back, rgb, a, blur] of [[1.08, 0.36, SPACE_MAGENTA, 0.4, 24], [1.03, 0.52, SPACE_MAGENTA, 0.85, 9], [1, 0.62, SPACE_PINK, 1, 6], [0.97, 0.74, SPACE_WHITE, 1, 5]]) {
    ctx.filter = `blur(${blur}px)`; crescent(r * front, r * back, 1.3); ctx.fillStyle = rgba(rgb, a); ctx.fill();
  }
  ctx.filter = 'none';
  for (let i = 0; i < 110; i++) {   // (the brush's hairs, longer than its bow behind)
    const deep = Math.random(), bow = r * (1.05 - 0.72 * deep), mid = (Math.random() - 0.5) * 1.2, half = 0.25 + Math.random() * 0.7;
    ctx.strokeStyle = rgba(deep < 0.15 || deep > 0.55 ? SPACE_MAGENTA : Math.random() < 0.6 ? SPACE_WHITE : SPACE_PINK, 0.25 + 0.4 * Math.random() * (1 - deep));
    ctx.lineWidth = 0.8 + Math.random() * 3 * (1 - deep);
    ctx.beginPath();
    for (let j = -8; j <= 8; j++) { const a = Math.max(-1.32, Math.min(1.32, mid + j / 8 * half)); ctx.lineTo(bow * Math.cos(a) + r * 0.25 * deep * (1 - Math.cos(a)), r * Math.sin(a)); }
    ctx.stroke();
  }
  return waveSheet;
}

/** The wave: thrown off Palkia's body, to the foe in REND.waveTicks, through it and on, fading; what it was a moment ago trails behind. */
function drawWave(ctx, { from, to, r, swept, t }) {
  const sheet = waveSheetOf(), ang = Math.atan2(to.y - from.y, to.x - from.x), way = Math.hypot(to.x - from.x, to.y - from.y), k = t / REND.waveTicks;
  const wayAt = u => (u <= 1 ? way * u ** 1.3 : way + (u - 1) * Math.max(way, r)), left = clamp01(1 - (t - REND.waveTicks) / REND.waveFadeTicks);
  for (let i = t ? 3 : 0; i >= 0; i--) {
    const u = k - i * 0.13;
    if (u < 0) continue;
    const d = wayAt(u), scale = r / WAVE_SHEET.r * (0.8 + 0.25 * Math.min(1.6, u));
    ctx.save();
    ctx.translate(from.x + Math.cos(ang) * d, from.y + Math.sin(ang) * d); ctx.rotate(ang); ctx.scale(scale, scale); ctx.imageSmoothingEnabled = true;
    if (swept < 1) { ctx.translate(0, WAVE_SHEET.h / 2 * (swept - 1)); ctx.scale(1, swept); }   // (it lengthens from one point as it is swung)
    ctx.globalAlpha *= left * (i ? 0.5 - 0.13 * i : 1);
    ctx.drawImage(sheet, -WAVE_SHEET.r, -WAVE_SHEET.h / 2);
    if (!i) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha *= 0.45; ctx.drawImage(sheet, -WAVE_SHEET.r, -WAVE_SHEET.h / 2); }
    ctx.restore();
  }
}

/**
 * A rent in space from one point to another, `half` px to each side where it gapes most (`peak`, 0 … 1 along it): its ragged edges, the stars
 * in it, the splits that run off it into the space around.
 */
function rentBetween(from, to, half, peak) {
  const long = Math.hypot(to.x - from.x, to.y - from.y), ang = Math.atan2(to.y - from.y, to.x - from.x), count = Math.max(14, Math.round(long / 7));
  const nodes = Array.from({ length: count + 1 }, (_, i) => {
    const u = i / count, gape = half * (u < peak ? u / peak : (1 - u) / (1 - peak)) ** 0.9;
    return { d: u * long, up: gape * (0.35 + 0.9 * Math.random()), down: gape * (0.35 + 0.9 * Math.random()) };
  });
  const stars = Array.from({ length: Math.round(long / 6) }, () => ({ at: 1 + Math.random() * (count - 2), v: (Math.random() - 0.5) * 1.6, r: 0.6 + Math.random() * 1.1 }));
  const rent = { from, ang, long, half, nodes, stars, splits: [], open: 0, heat: 0, age: 0 };
  rent.splits = Array.from({ length: Math.round(long / 22) }, () => {
    const node = nodes[1 + Math.floor(Math.random() * (count - 1))], side = Math.random() < 0.5 ? -1 : 1, lean = (Math.random() - 0.5) * 1.4, reach = half * (0.5 + Math.random() * 1.1);
    const bend = lean + (Math.random() - 0.5) * 1.2, x = node.d + Math.sin(lean) * reach * 0.5, y = (side < 0 ? node.up : node.down) + Math.cos(lean) * reach * 0.5;
    return [[node.d, (side < 0 ? node.up : node.down) * side], [x, y * side], [x + Math.sin(bend) * reach * 0.5, (y + Math.cos(bend) * reach * 0.5) * side]].map(([d, v]) => pointOf(rent, d, v));
  });
  return rent;
}

/** The point d px along a rent and v px to its side. */
const pointOf = ({ from, ang }, d, v) => [from.x + Math.cos(ang) * d - Math.sin(ang) * v, from.y + Math.sin(ang) * d + Math.cos(ang) * v];

/** The rent's shape, `open` of the way out and `rim` px wider, but at its two points. */
function edgeOf(rent, open, rim = 0) {
  const path = new Path2D(), side = (n, gape) => pointOf(rent, n.d, gape + Math.sign(gape) * rim * Math.min(1, n.d / 25, (rent.long - n.d) / 25));
  for (const n of rent.nodes) path.lineTo(...side(n, -n.up * open));
  for (let i = rent.nodes.length - 1; i >= 0; i--) path.lineTo(...side(rent.nodes[i], rent.nodes[i].down * open));
  path.closePath();
  return path;
}

/** Rents in space, those that cross one another as one: splits running off them, a burning rim, the void with its stars; white hot as they slam shut. */
function drawRents(ctx, rents, s) {
  const open = rents.filter(rent => rent.open > 0.01);
  const fill = (rgb, a, share, rim) => { ctx.fillStyle = rgba(rgb, a); for (const rent of open) ctx.fill(edgeOf(rent, rent.open * share, rim * s)); };
  ctx.save();
  fill(SPACE_MAGENTA, 0.14, 1, 9); fill(SPACE_MAGENTA, 0.3, 1, 5);
  ctx.strokeStyle = rgba(SPACE_PALE, 0.9); ctx.lineWidth = 0.8 * s;
  for (const rent of open) for (const split of rent.splits) { ctx.beginPath(); for (const point of split) ctx.lineTo(...point); ctx.stroke(); }
  fill(SPACE_PINK, 1, 1, 2); fill(SPACE_WHITE, 1, 1, 1.1); fill(VOID_VIOLET, 1, 1, 0); fill(VOID_DEEP, 1, 0.6, 0);
  ctx.fillStyle = rgba(SPACE_WHITE, 0.95);
  for (const rent of open) for (const star of rent.stars) { const n = rent.nodes[Math.round(star.at)]; ctx.fillRect(...pointOf(rent, n.d, star.v * Math.min(n.up, n.down) * rent.open), star.r * s, star.r * s); }
  if (open[0]?.heat > 0) fill(SPACE_WHITE, open[0].heat, 1, 0);
  ctx.restore();
}

/** One side of space slips along the rent. */
function slipAlong(ctx, rent) {
  if (!(rent.open > 0.01)) return;
  const slip = 7 * Math.min(1, rent.open);
  shiftSpace(ctx, cx => { for (let i = 0; i <= 16; i++) { const a = Math.PI * i / 16; cx.lineTo(...pointOf(rent, rent.long * (0.5 - 0.5 * Math.cos(a)), Math.sin(a) * rent.half * 2.6)); } }, Math.cos(rent.ang) * slip, Math.sin(rent.ang) * slip);
}

/** A cut through space: first a flash of a line, then the two sides slip along it and it opens on the void, stars in it. */
export function drawCut(ctx, cut, s) {
  const dx = Math.cos(cut.ang), dy = Math.sin(cut.ang), nx = -dy, ny = dx, L = cut.len, open = Math.min(cut.open, 1.5);
  const at = (u, v) => [cut.x + dx * L * u + nx * v, cut.y + dy * L * u + ny * v];
  const width = u => open * L * 0.16 * (1 - u * u) ** 0.8;
  if (open > 0.01) {   // (one side of space slips along the cut)
    const slip = open * Math.min(6, L * 0.06);
    shiftSpace(ctx, cx => { for (let i = 0; i <= 16; i++) { const a = Math.PI * i / 16; cx.lineTo(...at(-Math.cos(a) * 1.1, Math.sin(a) * L * 0.55)); } }, dx * slip, dy * slip);
  }
  ctx.save();
  const lens = () => {
    ctx.beginPath();
    for (let i = 0; i <= 20; i++) { const u = -1 + i / 10; ctx.lineTo(...at(u, -width(u))); }
    for (let i = 20; i >= 0; i--) { const u = -1 + i / 10; ctx.lineTo(...at(u, width(u))); }
    ctx.closePath();
  };
  if (open > 0.01) {
    lens();
    const deep = ctx.createLinearGradient(...at(0, -width(0)), ...at(0, width(0)));
    deep.addColorStop(0, rgba(VOID_VIOLET, 0.95)); deep.addColorStop(0.5, rgba(VOID_DEEP, 1)); deep.addColorStop(1, rgba(VOID_VIOLET, 0.95));
    ctx.fillStyle = deep; ctx.fill();
    ctx.fillStyle = rgba(SPACE_WHITE, 0.9);
    for (const star of cut.stars) { const [x, y] = at(star.u * 0.8, star.v * width(star.u * 0.8)); ctx.fillRect(x, y, star.r, star.r); }
    ctx.shadowColor = rgba(SPACE_PINK, 1); ctx.shadowBlur = 8 + 10 * cut.flare;
    lens(); ctx.strokeStyle = rgba(SPACE_PINK, 1); ctx.lineWidth = (1.8 + 2 * cut.flare) * s; ctx.stroke();
    ctx.shadowBlur = 0; ctx.strokeStyle = rgba(SPACE_WHITE, 0.9); ctx.lineWidth = 0.8 * s; ctx.stroke();
  }
  if (cut.age < 4) {   // (the slash itself, a line of light past both ends)
    ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    ctx.strokeStyle = rgba(SPACE_WHITE, 1 - cut.age / 4); ctx.lineWidth = 3 * s * (1 - cut.age / 4);
    ctx.beginPath(); ctx.moveTo(...at(-1.25, 0)); ctx.lineTo(...at(1.25, 0)); ctx.stroke();
  }
  if (cut.flare > 0) glow(ctx, cut.x, cut.y, L * 0.9, SPACE_PALE, 0.5 * cut.flare);
  ctx.restore();
}
