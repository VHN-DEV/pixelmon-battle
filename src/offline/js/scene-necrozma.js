// Necrozma's Ultra Burst, as it gets its light back in the anime (SM090): the world goes dark and beams of light of every colour pour
// into it; it turns to gold and comes apart, its pieces floating round the prism of its brain; the beams strike the prism until it
// blazes, then the pieces of its true body, facets of gold, fly together, its wings last, and it burns so bright its light rays out
// over everything: Ultra Necrozma, the Blinding One.
// Used by main.js (SIGS.necrozma: scene). Depends on the engine's battle and fighter as form-scenes.js does.
import { between, burstSparks, easeOut, glow, inflow, middleOf, rgba, sparkle } from './origin-moves.js';
import { darken, drawRays, nameIt, pictureOf, playScene, pose, roarRings, smooth, standIn, uneven } from './form-scenes.js';

const TAU = Math.PI * 2;
// (ticks: light pours in; it cracks; its pieces drift apart; the prism takes the light; the new pieces join; it blazes; it roars; the light goes)
const BURST = { pour: 28, crack: 7, drift: 20, prism: 16, join: 30, blaze: 14, roar: 24, fade: 14 };
const DARK = 0.72;
const GOLD = [255, 222, 74], PALE_GOLD = [255, 246, 180], WHITE = [255, 255, 255];
const GOLD_SPECKS = [[0, WHITE, 1], [0.4, GOLD, 1], [1, [255, 170, 30], 0]];
// (the beams: where each comes from, in turns from the right, and its colour, as in the anime)
const BEAMS = [[0.03, [120, 244, 250]], [0.12, [180, 255, 214]], [0.24, [250, 250, 190]], [0.36, [255, 130, 236]], [0.47, [255, 170, 240]], [0.56, [255, 120, 226]], [0.66, [96, 150, 255]], [0.74, WHITE], [0.83, [246, 250, 170]], [0.93, [110, 226, 255]]];

/**
 * Necrozma's change into Ultra Necrozma.
 * @param {object} b  the engine's battle @param {object} necrozma  the fighter @param {() => void} change  gives it that form
 */
export function necrozmaScene(b, necrozma, change) {
  const st = { beams: 0, pieces: null, cracks: 0, apart: 0, gone: 0, prism: 0, lit: 0, spin: 0, joined: null, join: 0, blaze: 0, glint: 0, center: null, size: 0 };
  return playScene(b, necrozma, scene => {
    scene.show('top', (ctx, frame) => drawLight(ctx, necrozma, st, frame));
    return bursts(b, necrozma, change, st, scene, standIn(b, necrozma, scene, 'top'));
  });
}

function* bursts(b, necrozma, change, st, scene, body) {
  scene.closeUp();
  pose(necrozma, ['Charge', 'Idle'], { loop: true });
  necrozma.heatRgb = GOLD;
  st.center = middleOf(necrozma); st.size = necrozma.bodyH;
  b.sfx?.('og11mb_pl_charge', 1, necrozma.x, 0.9); b.sfx?.('mf_surge', 0.7, necrozma.x, 0.8);
  for (let t = 1; t <= BURST.pour; t++) {
    st.center = middleOf(necrozma);
    st.beams = t / BURST.pour; necrozma.heatTint = smooth(between(t, 8, BURST.pour));
    inflow(b, st.center, necrozma.bodyH * 1.6, GOLD_SPECKS, 2);
    darken(b, DARK * smooth(t / 14)); b.shakeAdd?.(0.004 + 0.012 * st.beams);
    yield;
  }
  scene.show('top', ctx => drawPieces(ctx, b, necrozma, st));
  scene.show('top', (ctx, frame) => drawPrism(ctx, st, frame));
  st.pieces = {};   // (drawn over the body: the cracks, then the pieces in its place)
  b.sfx?.('og11_gem_shatter', 0.8, necrozma.x, 0.9);
  for (let t = 1; t <= BURST.crack; t++) { st.cracks = t / BURST.crack; darken(b, DARK); yield; }
  body.shown = false;
  b.sfx?.('shatter', 0.7, necrozma.x, 1.1); b.flash?.([255, 244, 190], 0.2, 5); b.shakeAdd?.(0.4);
  burstSparks(b, st.center, 24, GOLD_SPECKS, 4);
  for (let t = 1; t <= BURST.drift; t++) {
    st.apart = easeOut(t / (BURST.drift * 1.3)); st.prism = easeOut(t / 12); st.spin += 0.09;
    st.gone = between(t, BURST.drift * 0.6, BURST.drift);
    darken(b, DARK);
    yield;
  }
  st.pieces = null;
  change();
  Object.assign(necrozma, { alpha: 0, ghost: true, heatTint: 0, heatRgb: GOLD });
  pose(necrozma, ['Idle'], { loop: true });
  necrozma.freezeFrame = 0;
  b.sfx?.('og11mb_pl_beam', 0.8, necrozma.x, 1.1);
  for (let t = 1; t <= BURST.prism; t++) {
    st.lit = smooth(t / BURST.prism); st.spin += 0.09 + 0.3 * st.lit;
    inflow(b, st.center, st.size * 2, GOLD_SPECKS, 2.4); inflow(b, st.center, st.size * 2, GOLD_SPECKS, 2.4);
    darken(b, DARK); b.shakeAdd?.(0.01 + 0.03 * st.lit);
    yield;
  }
  st.joined = {};
  b.sfx?.('og11m_star_gather', 0.9, necrozma.x, 1); b.sfx?.('mf_ascent', 0.8, necrozma.x, 0.9); b.flash?.([255, 240, 170], 0.22, 6);
  for (let t = 1; t <= BURST.join; t++) {
    st.join = t / BURST.join; st.prism = 1 - between(t, 8, 18); st.beams = 1 - between(t, 0, 14);
    if (t % 5 === 0) b.sfx?.('og11ma_lock', 0.4, necrozma.x, 0.9 + st.join * 0.6);
    darken(b, DARK);
    yield;
  }
  body.shown = true; st.joined = null;
  necrozma.heatTint = 0.8;   // (so bright, and its shape still shows)
  b.sfx?.('og11mb_pl_blast', 1, necrozma.x, 1); b.sfx?.('lg13l_gleam_flash', 1, necrozma.x, 0.9); b.flash?.([255, 250, 215], 0.55, 14); b.shakeAdd?.(1);
  burstSparks(b, middleOf(necrozma), 46, GOLD_SPECKS, 7);
  for (let t = 1; t <= BURST.blaze; t++) { st.blaze = easeOut(t / 5); st.glint = between(t, 2, BURST.blaze); darken(b, DARK * (1 - 0.4 * t / BURST.blaze)); yield; }
  necrozma.freezeFrame = null;
  pose(necrozma, ['SpAttack', 'Attack', 'Idle'], { holdFrom: 6, holdTo: 8 });
  b.sfx?.('mf4_dragon_roar', 0.9, necrozma.x, 1.2); b.sfx?.('og11m_choir', 0.7, necrozma.x, 1);
  nameIt(b, necrozma);
  roarRings(b, necrozma, GOLD);
  for (let t = 1; t <= BURST.roar; t++) {
    st.blaze = 1 - 0.75 * smooth(t / BURST.roar); st.glint = 1 - between(t, 0, 8); necrozma.heatTint = 0.8 * (1 - smooth(between(t, 3, 20)));
    darken(b, DARK * 0.6 * (1 - t / BURST.roar));
    yield;
  }
  body.shown = false; necrozma.alpha = 1; necrozma.heatTint = 0;
  scene.pullBack();
  for (let t = 1; t <= BURST.fade; t++) { st.blaze = 0.25 * (1 - t / BURST.fade); yield; }
}

/** The beams pouring into it, and its own light raying out in the end. */
function drawLight(ctx, f, st, frame) {
  const c = st.center;
  if (!c) return;
  const far = Math.max(520, st.size * 6);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const [i, [turn, rgb]] of BEAMS.entries()) {
    const k = st.beams >= 1 ? 1 : between(st.beams, 0.45 * uneven(i + 3), 0.45 * uneven(i + 3) + 0.5);
    if (k <= 0 || st.beams <= 0) continue;
    const a = turn * TAU, near = far * (1 - easeOut(k)) + st.size * (0.52 - 0.44 * st.prism), w = st.size * (0.09 + 0.09 * uneven(i + 8)) * (0.85 + 0.15 * Math.sin(frame * 0.7 + i));
    ctx.save();
    ctx.translate(c.x, c.y); ctx.rotate(a);
    const light = ctx.createLinearGradient(near, 0, far, 0);
    [[0, WHITE, 0], [0.05, WHITE, 0.95], [0.16, rgb, 0.85], [0.6, rgb, 0.5], [1, rgb, 0.1]].forEach(([u, c2, alpha]) => light.addColorStop(u, rgba(c2, alpha)));
    for (const [wide, alpha] of [[2.6, 0.14], [1.7, 0.2], [1, 0.75], [0.4, 0.9]]) {   // (long wedges, thin where they strike)
      ctx.globalAlpha = alpha * Math.min(1, st.beams < 1 ? 1 : st.beams); ctx.fillStyle = light;
      ctx.beginPath(); ctx.moveTo(near, 0); ctx.lineTo(far, -w * wide * 2.4); ctx.lineTo(far, w * wide * 2.4); ctx.fill();
    }
    ctx.restore();
  }
  ctx.restore();
  if (st.beams > 0) glow(ctx, c.x, c.y, st.size * (0.8 + 0.5 * st.lit), GOLD, 0.6 * st.beams);
  if (st.blaze > 0.01) {
    const at = middleOf(f), h = f.bodyH;
    glow(ctx, at.x, at.y, h * 2.1, PALE_GOLD, 0.5 * st.blaze);
    glow(ctx, at.x, at.y, h * 1.15, WHITE, 0.6 * st.blaze);
    drawRays(ctx, at, h * 2.7, PALE_GOLD, 0.75 * st.blaze, frame, 36);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';   // (the cross of light over it)
    for (const [w, len] of [[h * 2.9, h * 0.035], [h * 0.035, h * 2.3]]) { ctx.fillStyle = rgba(WHITE, 0.5 * st.blaze); ctx.beginPath(); ctx.moveTo(at.x - w, at.y); ctx.lineTo(at.x, at.y - len); ctx.lineTo(at.x + w, at.y); ctx.lineTo(at.x, at.y + len); ctx.fill(); }
    ctx.restore();
  }
}

/** Its body in pieces of gold: the old one's coming apart, then the new one's coming together, those far from its middle last. */
function drawPieces(ctx, b, f, st) {
  const zoom = Math.min(2.5, Math.abs(ctx.getTransform().a));
  if (st.pieces) {
    if (!st.pieces.sheet) st.pieces = goldPieces(b, f, zoom);
    const { sheet, shards } = st.pieces;
    if (!st.apart) return drawCracks(ctx, st.pieces, st.cracks);
    for (const s of shards) drawPiece(ctx, sheet, s, st.apart * st.size * (0.34 + 0.3 * s.off), s.spin * st.apart, 1 - 0.6 * st.gone, 1 - st.gone);
  }
  if (st.joined) {
    if (!st.joined.sheet) st.joined = goldPieces(b, f, zoom);
    const { sheet, shards } = st.joined;
    for (const s of shards) {
      const late = 0.5 * Math.min(1, s.off * 1.3), k = easeOut(between(st.join, late, late + 0.48));
      if (k <= 0) continue;
      drawPiece(ctx, sheet, s, (1 - k) * f.bodyH * 1.5, s.spin * 1.6 * (1 - k), 0.35 + 0.65 * k, Math.min(1, k * 2.5), 1 - k);
    }
    if (st.glint) sparkle(ctx, st.center.x, st.center.y, f.bodyH * 0.3, 0, st.glint);
  }
}

/** One piece, moved out from its place, turned, `size` times as big, a tail of light behind it as it flies (tail: 0 … 1). */
function drawPiece(ctx, sheet, s, out, turn, size, alpha, tail = 0) {
  const u = sheet.size, x = sheet.x + s.at[0] * u + s.dir[0] * out, y = sheet.y + s.at[1] * u + s.dir[1] * out;
  glow(ctx, x, y, u * 0.11, GOLD, 0.35 * alpha);
  if (tail > 0.02) {
    const len = u * 0.34 * tail, w = u * 0.028, [dx, dy] = s.dir;
    const light = ctx.createLinearGradient(x, y, x + dx * len, y + dy * len);
    light.addColorStop(0, rgba(GOLD, 0.85)); light.addColorStop(1, rgba([255, 176, 30], 0));
    ctx.fillStyle = light; ctx.beginPath(); ctx.moveTo(x - dy * w, y + dx * w); ctx.lineTo(x + dx * len, y + dy * len); ctx.lineTo(x + dy * w, y - dx * w); ctx.fill();
  }
  ctx.save();
  ctx.globalAlpha *= alpha; ctx.imageSmoothingEnabled = false;
  ctx.translate(x, y); ctx.rotate(turn); ctx.scale(size, size); ctx.translate(-s.at[0] * u, -s.at[1] * u);
  ctx.beginPath(); for (const p of s.poly) ctx.lineTo(p[0] * u, p[1] * u); ctx.closePath(); ctx.clip();
  ctx.drawImage(sheet.canvas, 0, 0, u, u);
  ctx.restore();
}

function drawCracks(ctx, { sheet, shards }, k) {
  ctx.save();
  ctx.globalAlpha = k; ctx.imageSmoothingEnabled = false;
  ctx.drawImage(sheet.canvas, sheet.x, sheet.y, sheet.size, sheet.size);
  ctx.restore();
  for (const s of shards) if (uneven(s.off * 40) < k) sparkle(ctx, sheet.x + s.poly[0][0] * sheet.size, sheet.y + s.poly[0][1] * sheet.size, sheet.size * 0.03, 0, k);
}

/** The fighter's picture as facets of gold, and how it breaks: pieces round its middle, each the part of it nearest to a point. */
function goldPieces(b, f, zoom) {
  f.heatRgb = GOLD; f.heatTint = 1;
  const sheet = pictureOf(b, f, zoom), ctx = sheet.canvas.getContext('2d'), u = sheet.size;
  f.heatTint = 0;
  const points = [[0.5, 0.5]];
  for (const [n, r] of [[5, 0.15], [8, 0.31]]) for (let i = 0; i < n; i++) { const a = (i + 0.6 * uneven(i + n)) / n * TAU; points.push([0.5 + Math.cos(a) * r * (0.85 + 0.3 * uneven(i * 3 + n)), 0.5 + Math.sin(a) * r * (0.85 + 0.3 * uneven(i * 5 + n))]); }
  const filled = filledParts(sheet.canvas, points);
  const shards = points.map((at, i) => {
    const poly = points.reduce((left, o) => (o === at ? left : nearerPart(left, at, o)), [[0, 0], [1, 0], [1, 1], [0, 1]]), dx = at[0] - 0.5, dy = at[1] - 0.5, off = Math.hypot(dx, dy);
    return { at, poly, off: off / 0.36, dir: off ? [dx / off, dy / off] : [0, -1], spin: (uneven(i + 70) - 0.5) * 2.4 };
  }).filter((_, i) => filled.has(i));
  ctx.globalCompositeOperation = 'source-atop';
  for (const s of shards) s.poly.forEach((p, i) => {   // (each piece cut in facets, light and deep gold)
    const q = s.poly[(i + 1) % s.poly.length];
    ctx.beginPath(); ctx.moveTo(s.at[0] * u, s.at[1] * u); ctx.lineTo(p[0] * u, p[1] * u); ctx.lineTo(q[0] * u, q[1] * u); ctx.closePath();
    ctx.fillStyle = rgba(i % 3 ? [226, 186, 50] : PALE_GOLD, i % 3 === 1 ? 0.45 : 0.3); ctx.fill();
    ctx.strokeStyle = rgba(WHITE, 0.9); ctx.lineWidth = u * 0.004; ctx.stroke();
  });
  return { sheet, shards };
}

/** Which of these points (0 … 1 of the sheet) have some of the body nearest to them: the others' pieces would be empty. */
function filledParts(canvas, points) {
  const n = 48, small = document.createElement('canvas'), ctx = small.getContext('2d', { willReadFrequently: true }), filled = new Set();
  small.width = small.height = n;
  ctx.drawImage(canvas, 0, 0, n, n);
  ctx.getImageData(0, 0, n, n).data.forEach((v, i) => {
    if (i % 4 < 3 || v < 128) return;
    const x = ((i >> 2) % n + 0.5) / n, y = (Math.floor((i >> 2) / n) + 0.5) / n, far = points.map(p => Math.hypot(p[0] - x, p[1] - y));
    filled.add(far.indexOf(Math.min(...far)));
  });
  return filled;
}

/** The part of a polygon nearer to a than to c. */
function nearerPart(poly, a, c) {
  const over = p => (p[0] - (a[0] + c[0]) / 2) * (c[0] - a[0]) + (p[1] - (a[1] + c[1]) / 2) * (c[1] - a[1]), part = [];
  poly.forEach((p, i) => {
    const q = poly[(i + 1) % poly.length], from = over(p), to = over(q);
    if (from <= 0) part.push(p);
    if (from * to < 0) { const t = from / (from - to); part.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); }
  });
  return part;
}

// (its shards of coloured glass, as on its face: corners on the prism's face, and colour)
const GLASS = [[[-0.8, -0.8], [-0.2, -0.75], [-0.55, 0.1]], [[0.1, -0.7], [0.75, -0.8], [0.35, -0.1]], [[-0.75, 0.75], [-0.6, 0.2], [-0.1, 0.55]], [[0.0, 0.8], [0.3, 0.2], [0.7, 0.75]], [[-0.25, -0.35], [0.15, -0.3], [-0.05, 0.3]], [[0.45, 0.15], [0.85, -0.2], [0.8, 0.5]]];
const GLASS_COLORS = [[62, 92, 230], [230, 60, 48], [58, 190, 92], [246, 150, 40], [120, 80, 220], [250, 226, 90]];

/** The prism: a slab of black glass set with coloured shards, turning; it goes gold as it fills with light. */
function drawPrism(ctx, st, frame) {
  if (st.prism <= 0.01) return;
  const c = st.center, h = st.size * 0.17 * st.prism * (1 + 0.5 * st.lit), w = h * 0.5, face = Math.cos(st.spin * 1.3);
  glow(ctx, c.x, c.y, h * (3 + 4 * st.lit), GOLD, 0.35 + 0.6 * st.lit);
  ctx.save();
  ctx.translate(c.x, c.y); ctx.rotate(0.5 + st.spin); ctx.transform(0.35 + 0.65 * Math.abs(face), 0.12 * face, 0, 1, 0, 0);
  const slab = grow => { ctx.beginPath(); for (const [x, y] of [[-1, -0.82], [1, -1], [1, 0.82], [-1, 1]]) ctx.lineTo(x * (w + grow), y * (h + grow)); ctx.closePath(); };
  slab(h * 0.12); ctx.fillStyle = rgba(WHITE, 1); ctx.fill();
  slab(0); ctx.fillStyle = 'rgb(20,20,26)'; ctx.fill();
  GLASS.forEach((corners, i) => { ctx.fillStyle = rgba(GLASS_COLORS[i], 1); ctx.beginPath(); for (const [x, y] of corners) ctx.lineTo(x * w, y * h); ctx.fill(); });
  slab(h * 0.12); ctx.fillStyle = rgba(st.lit > 0.7 ? PALE_GOLD : GOLD, st.lit); ctx.fill();
  ctx.restore();
  if (st.lit > 0.4) sparkle(ctx, c.x, c.y, h * 3.4 * st.lit, frame * 0.03, st.lit);
}
