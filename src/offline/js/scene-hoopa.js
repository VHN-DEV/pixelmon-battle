// Hoopa and the Prison Bottle, as in the movie "Hoopa and the Clash of Ages":
//  - Confined to Unbound: the bottle's stopper flies off and its dark power pours out, swallows the little Hoopa and swells, violet
//    veins crawling in it, into a giant black shape with red eyes; it throws the darkness off, and there stands Hoopa Unbound;
//  - Unbound to Confined: the bottle's ring shines; the giant turns to flowing light, blue and violet, is wrung out and drawn into the
//    bottle; the stopper shuts on it, and the little Hoopa is left.
// Used by main.js (SIGS.hoopa: scene). Depends on the engine's battle and fighter as form-scenes.js does.
import { between, burstSparks, easeOut, glow, inflow, middleOf, rgba, sparkle } from './origin-moves.js';
import { darken, drawBolt, drawRays, nameIt, playScene, pose, puff, roarRings, smooth, standIn, uneven } from './form-scenes.js';

const TAU = Math.PI * 2;
// (ticks: the bottle comes; its stopper flies off, its power pours out; the shape grows in the dark; it stands there; it breaks out; the dark goes)
const UNBIND = { come: 18, pour: 22, grow: 34, stand: 12, roar: 24, fade: 12 };
// (ticks: the bottle comes; the giant turns to light; it is drawn in; the stopper shuts; the little one is there; the bottle goes)
const BIND = { come: 16, light: 20, draw: 30, shut: 12, left: 16, fade: 12 };
const BOTTLE_PX = 26, BOTTLE_SHARE = 0.42;   // (its height: that of a jug beside the little Hoopa; larger, to be seen, beside the giant)
const RING_UP = 0.33;          // (the middle of its ring, against its height, from its foot)
const TINY = 0.07;
const BLACK = [20, 4, 26], DARK = [40, 14, 100], VIOLET = [140, 50, 255], MAGENTA = [255, 64, 200], RED = [255, 40, 60];
const LIGHT = [150, 222, 255], LIGHT_VIOLET = [150, 110, 255], WHITE = [255, 255, 255], GOLD = [255, 210, 70];
const LIGHT_SPECKS = [[0, WHITE, 1], [0.4, LIGHT, 1], [1, LIGHT_VIOLET, 0]];
const GOLD_SPECKS = [[0, WHITE, 1], [0.4, GOLD, 1], [1, [255, 150, 30], 0]];

/**
 * Hoopa's change of form.
 * @param {object} b  the engine's battle @param {object} hoopa  the fighter @param {() => void} change  gives it its other form
 * @param {object} into  the spec of that form
 */
export function hoopaScene(b, hoopa, change, into) {
  const frees = /UNBOUND/i.test(into.name), side = Math.cos(hoopa.ang || 0) < 0 ? 1 : -1;
  const px = Math.max(BOTTLE_PX, hoopa.bodyH * BOTTLE_SHARE), reach = hoopa.radius + px * 0.55;   // (the bottle floats behind it, clear of the foe it faces)
  const st = {
    bottle: { x: hoopa.x + side * reach, y: middleOf(hoopa).y + px * 0.5, px, k: 0, open: 0, shine: 0, turn: 0 },
    cloud: { x: hoopa.x, y: middleOf(hoopa).y, r: 0, a: 0, dark: frees }, eyes: 0, rays: 0, pour: 0, rags: null,
  };
  return playScene(b, hoopa, scene => {
    scene.show('top', (ctx, frame) => {
      if (st.rays > 0) drawRays(ctx, st.cloud, st.cloud.r * 1.5, MAGENTA, 0.45 * st.rays, frame);
      drawCloud(ctx, st.cloud, frame);
    });
    const body = standIn(b, hoopa, scene, 'top');
    scene.show('top', ctx => drawEyes(ctx, hoopa, st.eyes));
    scene.show('top', (ctx, frame) => drawBottle(ctx, st, frame));
    scene.show('top', (ctx, frame) => drawDark(ctx, hoopa, st, frame));
    return (frees ? unbinds : binds)(b, hoopa, change, st, scene, body);
  });
}

/** Where its power leaves the bottle: its neck, once the stopper is off. */
const neckOf = st => ({ x: st.bottle.x, y: st.bottle.y - st.bottle.px * 0.66 });
const ringOf = st => ({ x: st.bottle.x, y: st.bottle.y - st.bottle.px * RING_UP });

function* bottleComes(b, st, ticks) {
  b.sfx?.('og11ma_glint', 0.8, st.bottle.x, 1.1); b.sfx?.('og11mb_hf_ring', 0.5, st.bottle.x, 1.2);
  burstSparks(b, ringOf(st), 12, GOLD_SPECKS, 2);
  for (let t = 1; t <= ticks; t++) { st.bottle.k = easeOut(t / 10); st.bottle.turn += 0.08; darken(b, 0.45 * t / ticks); yield; }
}

function* unbinds(b, hoopa, change, st, scene, body) {
  const { bottle, cloud } = st;
  scene.closeUp();
  yield* bottleComes(b, st, UNBIND.come);
  b.sfx?.('og11_dark_whoosh', 1, hoopa.x, 0.7); b.sfx?.('og11ma_void', 0.8, hoopa.x, 0.9); b.shakeAdd?.(0.3);
  for (let t = 1; t <= UNBIND.pour; t++) {   // (out of the neck, over it and down on the little one)
    bottle.open = easeOut(t / 7); bottle.turn += 0.25; bottle.shine = 0.4;
    st.pour = t / UNBIND.pour;
    Object.assign(cloud, { r: hoopa.bodyH * 1.1 * smooth(between(t, 8, UNBIND.pour)) + BOTTLE_PX * 0.5 * between(t, 6, 14), a: between(t, 6, 14) });
    hoopa.heatRgb = BLACK; hoopa.heatTint = between(t, 8, 18);
    darken(b, 0.45 + 0.15 * t / UNBIND.pour);
    yield;
  }
  const small = cloud.r;
  change();
  Object.assign(hoopa, { alpha: 0, ghost: true, heatRgb: BLACK, heatTint: 0.94 });
  pose(hoopa, ['Charge', 'Idle'], { loop: true });
  const big = hoopa.bodyH * 0.72, from = { x: cloud.x, y: cloud.y };
  st.pour = 0;
  b.sfx?.('og11mb_hf_giant', 1, hoopa.x, 0.8); b.sfx?.('m8x_rumble_long', 0.8, hoopa.x, 0.8);
  for (let t = 1; t <= UNBIND.grow; t++) {   // (it swells in beats, as something breathing in)
    const p = t / UNBIND.grow, k = smooth(p) + 0.05 * Math.sin(p * TAU * 2.5) * (1 - p), at = middleOf(hoopa);
    body.size = TINY + (1 - TINY) * k; body.dy = (from.y - at.y) * (1 - k); body.dx = (from.x - at.x) * (1 - k);
    Object.assign(cloud, { r: small + (big - small) * k, x: at.x + body.dx, y: at.y + body.dy, a: 1 });
    st.eyes = between(p, 0.72, 0.95); bottle.k = 1 - between(p, 0.1, 0.4);
    darken(b, 0.6); b.shakeAdd?.(0.008 + 0.03 * p);
    yield;
  }
  body.size = 1; body.dx = body.dy = 0;
  b.sfx?.('mf_e_heartbeat', 1, hoopa.x, 0.7);
  for (let t = 1; t <= UNBIND.stand; t++) { st.eyes = 1 + 0.6 * Math.sin(t / UNBIND.stand * Math.PI); darken(b, 0.6); yield; }
  pose(hoopa, ['Attack', 'Idle'], { holdFrom: 6, holdTo: 8 });
  b.sfx?.('mf_b_roar', 0.9, hoopa.x, 0.95); b.sfx?.('og11mb_hf_crush', 0.9, hoopa.x, 0.9); b.sfx?.('og11_quake_sub', 0.8, hoopa.x);
  b.flash?.([214, 120, 255], 0.3, 8); b.shakeAdd?.(1);
  nameIt(b, hoopa);
  roarRings(b, hoopa, MAGENTA);
  st.rags = 0;
  burstSparks(b, middleOf(hoopa), 26, [[0, WHITE, 1], [0.4, MAGENTA, 1], [1, VIOLET, 0]], 6);
  for (let t = 1; t <= UNBIND.roar; t++) {
    const k = easeOut(t / 14);
    cloud.r = big * (1 + 0.9 * k); cloud.a = 1 - k; st.eyes = 1 - k; st.rays = 0.8 * (1 - t / UNBIND.roar);
    hoopa.heatTint = 0.94 * (1 - smooth(between(t, 1, 14))); st.rags = t / UNBIND.roar;
    darken(b, 0.6 * (1 - between(t, 2, 18)));
    yield;
  }
  body.shown = false; hoopa.alpha = 1;
  scene.pullBack();
  for (let t = 1; t <= UNBIND.fade; t++) yield;
}

function* binds(b, hoopa, change, st, scene, body) {
  const { bottle, cloud } = st, h = hoopa.bodyH;
  scene.closeUp();
  yield* bottleComes(b, st, BIND.come);
  b.sfx?.('og11mb_pl_charge', 0.8, hoopa.x, 1.1); b.sfx?.('mf_sigil', 0.8, hoopa.x, 1);
  hoopa.heatRgb = LIGHT;
  pose(hoopa, ['Hurt', 'Charge', 'Idle'], { loop: true });
  for (let t = 1; t <= BIND.light; t++) {
    const k = smooth(t / BIND.light), at = middleOf(hoopa);
    bottle.open = easeOut(t / 7); bottle.shine = k; bottle.turn += 0.1 + 0.3 * k;
    hoopa.heatTint = 0.9 * k;
    Object.assign(cloud, { x: at.x, y: at.y, r: h * 0.62 * k, a: k });
    darken(b, 0.45 + 0.15 * k); b.shakeAdd?.(0.01 * k);
    yield;
  }
  const start = middleOf(hoopa);
  b.sfx?.('mf_implode', 1, hoopa.x, 1); b.sfx?.('og11m_rift_hold', 0.6, hoopa.x, 1.2);
  for (let t = 1; t <= BIND.draw; t++) {   // (wrung thinner and thinner, round and into the ring of the bottle)
    const p = t / BIND.draw, k = p ** 1.8, to = ringOf(st), swing = Math.sin(p * Math.PI) * h * 0.28;
    body.size = 1 + (TINY * 0.6 - 1) * k; body.turn = -2.4 * k * Math.sign(to.x - start.x || 1);
    body.dx = (to.x - start.x) * k; body.dy = (to.y - start.y) * k - swing * (1 - p);
    Object.assign(cloud, { x: start.x + body.dx, y: start.y + body.dy, r: h * 0.62 * Math.max(0.06, 1 - k), a: 1 - 0.5 * k });
    bottle.turn += 0.4 + 0.3 * k; bottle.shine = 1 + 0.5 * k;
    for (let i = 0; i < 3; i++) inflow(b, to, h * 0.9 * (1 - 0.5 * k), LIGHT_SPECKS, 2);
    darken(b, 0.6); b.shakeAdd?.(0.012);
    yield;
  }
  body.shown = false; cloud.a = 0;
  change();
  Object.assign(hoopa, { alpha: 0, ghost: true, heatRgb: LIGHT, heatTint: 1 });
  pose(hoopa, ['Idle'], { loop: true });
  b.sfx?.('og11ma_lock', 1, hoopa.x, 1); b.sfx?.('og11mb_hf_ring', 0.8, hoopa.x, 1); b.flash?.([190, 225, 255], 0.18, 5); b.shakeAdd?.(0.35);
  burstSparks(b, ringOf(st), 22, LIGHT_SPECKS, 4);
  for (let t = 1; t <= BIND.shut; t++) { bottle.open = 1 - easeOut(t / 5); bottle.shine = 1.5 * (1 - t / BIND.shut); bottle.turn += 0.05; darken(b, 0.6 * (1 - 0.4 * t / BIND.shut)); yield; }
  b.sfx?.('mega_xy_chime', 0.6, hoopa.x, 1.6);
  burstSparks(b, middleOf(hoopa), 14, GOLD_SPECKS, 2.4);
  nameIt(b, hoopa);
  body.shown = true; body.dx = body.dy = body.turn = 0;
  for (let t = 1; t <= BIND.left; t++) {
    const back = between(t, 0, 12) - 1;
    body.size = Math.max(0.02, 1 + 3 * back ** 3 + 2 * back ** 2); hoopa.heatTint = 1 - smooth(between(t, 4, BIND.left));
    darken(b, 0.36 * (1 - t / BIND.left));
    yield;
  }
  body.shown = false; hoopa.alpha = 1; hoopa.heatTint = 0;
  scene.pullBack();
  for (let t = 1; t <= BIND.fade; t++) { bottle.k = 1 - t / BIND.fade; yield; }
}

/** The dark flowing from the bottle's neck over the little Hoopa (st.pour), and the rags of it that fly off in the end (st.rags). */
function drawDark(ctx, f, st, frame) {
  if (st.pour > 0) {
    const from = neckOf(st), to = middleOf(f), top = { x: (from.x + to.x) / 2, y: from.y - BOTTLE_PX * 0.9 }, n = 26;
    for (const [rgb, size, a] of [[VIOLET, 1.5, 0.35], [DARK, 1, 0.9]]) for (let i = 0; i < n; i++) {
      const u = (i + (frame * 0.7) % 1) / n, v = 1 - u;
      if (u > st.pour * 2.2) continue;
      const wave = Math.sin(i * 1.7 + frame * 0.4) * BOTTLE_PX * 0.05;
      puff(ctx, v * v * from.x + 2 * v * u * top.x + u * u * to.x + wave, v * v * from.y + 2 * v * u * top.y + u * u * to.y, BOTTLE_PX * (0.09 + 0.16 * u) * size, rgb, a);
    }
  }
  if (st.rags != null && st.rags < 1) {
    const at = middleOf(f), h = f.bodyH, out = easeOut(st.rags);
    for (let i = 0; i < 30; i++) {
      const a = i / 30 * TAU + 0.3 * uneven(i), d = h * (0.5 + (0.7 + 0.7 * uneven(i + 9)) * out), x = at.x + Math.cos(a) * d, y = at.y + Math.sin(a) * d * 0.9;
      for (let j = 0; j < 3; j++) puff(ctx, x - Math.cos(a) * h * 0.05 * j, y - Math.sin(a) * h * 0.05 * j, h * (0.1 - 0.02 * j) * (1 - 0.6 * out), j ? DARK : BLACK, 0.8 * (1 - st.rags));   // (long, trailing back)
    }
  }
}

/** What pours out of the bottle, a dark cloud with a violet rim and veins; or what goes back into it, a cloud of light. */
function drawCloud(ctx, cloud, frame) {
  const { x, y, r, a, dark } = cloud;
  if (a <= 0.01 || r < 0.5) return;
  const lobes = Array.from({ length: 13 }, (_, i) => {
    const turn = i / 13 * TAU + frame * 0.012 * (i % 2 ? 1 : -1), out = r * (0.72 + 0.12 * Math.sin(frame * 0.13 + i * 1.9));
    return { x: x + Math.cos(turn) * out, y: y + Math.sin(turn) * out * 0.92, r: r * (0.42 + 0.14 * uneven(i)) };
  });
  ctx.save();
  for (const [i, l] of lobes.entries()) glow(ctx, l.x, l.y, l.r * 1.7, i % 3 ? (dark ? VIOLET : LIGHT_VIOLET) : dark ? MAGENTA : LIGHT, (dark ? 0.42 : 0.3) * a);
  if (dark) {
    for (const l of lobes) puff(ctx, l.x, l.y, l.r, DARK, 0.8 * a);
    puff(ctx, x, y, r * 1.2, DARK, 0.95 * a);
    glow(ctx, x, y, r * 0.95, MAGENTA, 0.3 * a);   // (its shape stands out against this)
  } else {
    glow(ctx, x, y, r * 1.3, [70, 120, 255], 0.5 * a);
    for (const l of lobes) glow(ctx, l.x, l.y, l.r * 0.8, LIGHT, 0.2 * a);
  }
  const beat = Math.floor(frame / 5);
  for (let i = 0; i < 9; i++) {
    const from = uneven(i + beat * 0.37) * TAU, to = from + 0.9 + 1.4 * uneven(i * 3 + beat), d0 = r * (0.3 + 0.7 * uneven(i + 20)), d1 = r * (0.5 + 0.6 * uneven(i + 40));
    drawBolt(ctx, { x: x + Math.cos(from) * d0, y: y + Math.sin(from) * d0 }, { x: x + Math.cos(to) * d1, y: y + Math.sin(to) * d1 }, dark ? VIOLET : LIGHT, r * 0.013, i + beat, (dark ? 0.55 : 0.7) * a, 0.22);
  }
  ctx.restore();
}

/** Its eyes in the dark. */
function drawEyes(ctx, f, k) {
  if (k <= 0.01) return;
  const h = f.bodyH, at = f.pt('head');
  glow(ctx, at.x, at.y, h * 0.17 * (1 + 0.3 * k), RED, 0.75 * Math.min(1, k));
  for (const side of [-1, 1]) {   // (two slits, slanting in)
    ctx.save(); ctx.translate(at.x + side * h * 0.042, at.y); ctx.rotate(side * 0.45);
    ctx.fillStyle = rgba([255, 96, 90], Math.min(1, k)); ctx.beginPath(); ctx.ellipse(0, 0, h * 0.042, h * 0.019, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = rgba([255, 236, 220], Math.min(1, k)); ctx.beginPath(); ctx.ellipse(0, 0, h * 0.024, h * 0.01, 0, 0, TAU); ctx.fill();
    ctx.restore();
  }
}

/**
 * The Prison Bottle, as in the movie: on a golden foot, a white ring bound with gold bands; over it a neck and a stopper of magenta,
 * a horned head with a pointed crest. open: the stopper off, 0 … 1; shine: its ring's light; turn: the bands going round.
 */
function drawBottle(ctx, st, frame) {
  const { x, y, k, open, shine, turn } = st.bottle;
  if (k <= 0.01) return;
  const h = st.bottle.px, bob = Math.sin(frame * 0.08) * h * 0.03, ring = -h * RING_UP;
  glow(ctx, x, y + ring + bob, h * (1.1 + shine), shine > 0.5 ? LIGHT : GOLD, (0.3 + 0.45 * Math.min(1, shine)) * k);
  if (shine > 0.5) drawRays(ctx, { x, y: y + ring + bob }, h * 2.2, [70, 150, 255], 0.6 * Math.min(1, shine) * k, frame, 14);
  ctx.save();
  ctx.globalAlpha = k;
  ctx.translate(x, y + bob); ctx.scale(h * (0.6 + 0.4 * k), h * (0.6 + 0.4 * k));   // (one unit: its height)
  ctx.lineJoin = 'round'; ctx.lineWidth = 0.016; ctx.strokeStyle = 'rgba(40,20,40,0.85)';
  const shape = (fill, ...points) => { ctx.beginPath(); for (const p of points) p.length > 2 ? ctx.quadraticCurveTo(...p) : ctx.lineTo(...p); ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); ctx.stroke(); };
  const oval = (fill, cx, cy, rx, ry) => { ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, TAU); ctx.fillStyle = fill; ctx.fill(); ctx.stroke(); };
  oval('#c8922c', 0, -0.03, 0.17, 0.05); oval('#f0c050', 0, -0.05, 0.15, 0.04);
  shape('#dfe8ee', [-0.11, -0.07], [0.11, -0.07], [0.06, -0.12, 0.07, -0.17], [-0.07, -0.17], [-0.06, -0.12, -0.11, -0.07]);
  ctx.beginPath(); ctx.arc(0, -RING_UP, 0.2, 0, TAU); ctx.arc(0, -RING_UP, 0.075, 0, TAU, true); ctx.fillStyle = shine > 0.5 ? '#f4fbff' : '#c6d6de'; ctx.fill('evenodd'); ctx.stroke();
  for (let i = 0; i < 7; i++) {   // (its gold bands)
    const a = i / 7 * TAU + turn * 0.4, c = Math.cos(a), s = Math.sin(a);
    ctx.lineCap = 'round';
    for (const [w, color] of [[0.062, 'rgba(70,40,10,0.9)'], [0.042, '#e8b440'], [0.014, '#fff0b0']]) { ctx.strokeStyle = color; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(c * 0.085, -RING_UP + s * 0.085); ctx.lineTo(c * 0.2, -RING_UP + s * 0.2); ctx.stroke(); }
  }
  ctx.lineWidth = 0.016; ctx.strokeStyle = 'rgba(40,20,40,0.85)';
  shape('#d2487e', [-0.07, -0.51], [0.07, -0.51], [0.045, -0.6, 0.05, -0.68], [-0.05, -0.68], [-0.045, -0.6, -0.07, -0.51]);
  shape('#f0c050', [-0.075, -0.5], [0.075, -0.5], [0.075, -0.535], [-0.075, -0.535]);
  // (the stopper: it flies up, tilting)
  ctx.translate(0.12 * open, -0.5 * open); ctx.translate(0, -0.7); ctx.rotate(0.5 * open); ctx.translate(0, 0.7);
  for (const side of [-1, 1]) {
    shape('#d2487e', [side * 0.05, -0.75], [side * 0.17, -0.73, side * 0.2, -0.86], [side * 0.13, -0.79, side * 0.05, -0.81]);
    shape('#fff4e0', [side * 0.165, -0.81], [side * 0.19, -0.82, side * 0.2, -0.87], [side * 0.18, -0.84, side * 0.165, -0.81]);
  }
  shape('#e25a90', [-0.05, -0.68], [0.05, -0.68], [0.1, -0.76, 0.055, -0.84], [-0.055, -0.84], [-0.1, -0.76, -0.05, -0.68]);
  shape('#f0c050', [-0.055, -0.665], [0.055, -0.665], [0.055, -0.695], [-0.055, -0.695]);
  shape('#d2487e', [-0.05, -0.84], [-0.06, -0.93, 0, -1], [0.06, -0.93, 0.05, -0.84]);
  ctx.fillStyle = '#5a1838'; for (const side of [-1, 1]) { ctx.beginPath(); ctx.ellipse(side * 0.03, -0.765, 0.016, 0.01, side * 0.4, 0, TAU); ctx.fill(); }
  ctx.restore();
  if (shine > 0.2) sparkle(ctx, x, y + ring + bob, h * 0.5 * Math.min(1.4, shine), frame * 0.03, Math.min(1, shine) * k);
}
