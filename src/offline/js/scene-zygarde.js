// Zygarde's Power Construct, as Squishy and Z2 become Zygarde Complete in the anime (XY136): it lights up lime green in a net of
// hexagons and its call runs out over the ground in a ring; from everywhere Cells come flying, long green streaks bending down into
// it; it is a ball of light, green lightning crawling over the ground, then a pillar of light from the sky swallows it; in there a
// far bigger body grows, green and lined with hexagons, and hexagon by hexagon, from its feet up, it is Zygarde Complete.
// Used by main.js (SIGS.zygarde: scene). Depends on the engine's battle and fighter as form-scenes.js does.
import { between, burstSparks, easeOut, glow, middleOf, rgba } from './origin-moves.js';
import { darken, drawBolt, drawRays, nameIt, pictureOf, playScene, pose, roarRings, smooth, standIn, uneven } from './form-scenes.js';

const TAU = Math.PI * 2;
// (ticks: its call runs out; the Cells fly in; the pillar falls; the great body grows in it; its Cells set; it roars; the light goes)
const CONSTRUCT = { call: 26, gather: 46, pillar: 12, grow: 18, set: 30, roar: 22, fade: 12 };
const STREAMS = 30;
const STREAM_FLIGHT = 24;    // (ticks a Cell flies in for)
const SMALL = 0.32;          // (the great body's size as it begins to grow)
const HEXAGON = 0.085;       // (a hexagon's radius against its height)
const LIME = [190, 255, 60], GREEN = [70, 226, 96], DEEP = [22, 150, 74], PALE = [240, 255, 200];
const CELL_SPECKS = [[0, [255, 255, 255], 1], [0.4, LIME, 1], [1, GREEN, 0]];

/**
 * Zygarde's change into its Complete Forme.
 * @param {object} b  the engine's battle @param {object} zygarde  the fighter @param {() => void} change  gives it that form
 */
export function zygardeScene(b, zygarde, change) {
  const st = { net: 0, ring: 0, streams: [], ball: 0, bolts: 0, pillar: 0, front: 0, body: null, grown: SMALL, set: 0, rays: 0 };
  return playScene(b, zygarde, scene => {
    scene.show('ground', ctx => drawCall(ctx, zygarde, st));
    const body = standIn(b, zygarde, scene, 'top');
    scene.show('top', (ctx, frame) => drawCells(ctx, zygarde, st, frame));
    scene.show('top', (ctx, frame) => {   // (behind the great body; `front`, over it)
      if (st.rays > 0) drawRays(ctx, middleOf(zygarde), zygarde.bodyH * 1.7, GREEN, 0.5 * st.rays, frame);
      drawPillar(ctx, zygarde, st.pillar, 0.9, frame);
    });
    return constructs(b, zygarde, change, st, scene, body);
  });
}

function* constructs(b, zygarde, change, st, scene, small) {
  scene.closeUp();
  pose(zygarde, ['Charge', 'Idle'], { loop: true });
  zygarde.heatRgb = LIME;
  b.sfx?.('og11m_hex_hum', 0.9, zygarde.x, 1); b.sfx?.('mf_e_heartbeat', 0.8, zygarde.x, 0.9);
  for (let t = 1; t <= CONSTRUCT.call; t++) {
    st.net = smooth(t / 14); st.ring = t / CONSTRUCT.call; zygarde.heatTint = 0.75 * st.net;
    darken(b, 0.5 * st.net);
    yield;
  }
  st.streams = Array.from({ length: STREAMS }, (_, i) => cellFlight(zygarde, i));
  b.sfx?.('og11m_star_gather', 0.9, zygarde.x, 1.15); b.sfx?.('mf_surge', 0.6, zygarde.x, 0.9);
  for (let t = 1; t <= CONSTRUCT.gather; t++) {
    for (const s of st.streams) {
      s.k = between(t, s.start, s.start + STREAM_FLIGHT);
      if (t === s.start + STREAM_FLIGHT) { burstSparks(b, middleOf(zygarde), 3, CELL_SPECKS, 3); if (s.i % 4 === 0) b.sfx?.('og11m_bubble', 0.5, zygarde.x, 1 + s.i / STREAMS); }
    }
    const p = t / CONSTRUCT.gather;
    zygarde.heatTint = 0.75 + 0.25 * p; st.ring = -1;
    st.bolts = between(p, 0.4, 0.8); st.ball = smooth(between(p, 0.55, 1));
    darken(b, 0.55); b.shakeAdd?.(0.004 + 0.02 * p * p);
    yield;
  }
  small.shown = false;   // (the ball of light has it)
  b.sfx?.('og11m_pillar', 1, zygarde.x, 1); b.sfx?.('mf_lightfall', 0.9, zygarde.x, 0.9);
  for (let t = 1; t <= CONSTRUCT.pillar; t++) {
    st.pillar = st.front = easeOut(t / (CONSTRUCT.pillar * 0.6)); st.net = 1 - st.pillar;
    if (t === 4) { b.flash?.([214, 255, 170], 0.3, 8); b.shakeAdd?.(0.6); }
    darken(b, 0.55);
    yield;
  }
  change();
  Object.assign(zygarde, { alpha: 0, ghost: true, heatTint: 0, heatRgb: LIME });
  Object.assign(st, { ball: 0, streams: [], bolts: 0 });
  pose(zygarde, ['Idle'], { loop: true });
  zygarde.freezeFrame = 0;
  const body = standIn(b, zygarde, scene, 'top');
  body.shown = false;   // (all of it green light still)
  scene.show('top', ctx => drawLitBody(ctx, b, zygarde, st));
  scene.show('top', (ctx, frame) => drawPillar(ctx, zygarde, st.front, 1, frame));
  st.body = {};
  b.sfx?.('og11mb_hf_giant', 0.8, zygarde.x, 1); b.sfx?.('mf_rise', 0.8, zygarde.x, 0.8);
  for (let t = 1; t <= CONSTRUCT.grow; t++) {
    st.front = 1 - easeOut(t / 8);
    const back = between(t, 0, CONSTRUCT.grow - 2) - 1;
    st.grown = SMALL + (1 - SMALL) * (1 + 2.4 * back ** 3 + 1.4 * back ** 2);   // (a little past its size, then back)
    darken(b, 0.55); b.shakeAdd?.(0.03);
    yield;
  }
  st.grown = 1; body.shown = true;
  b.sfx?.('og11m_hex_beam', 0.7, zygarde.x, 1.1);
  for (let t = 1; t <= CONSTRUCT.set; t++) {
    st.set = t / CONSTRUCT.set; st.pillar = 1 - 0.45 * st.set;
    if (t % 6 === 0) b.sfx?.('og11ma_lock', 0.35, zygarde.x, 0.8 + st.set * 0.7);
    darken(b, 0.55);
    yield;
  }
  zygarde.freezeFrame = null;
  pose(zygarde, ['Attack', 'Idle'], { holdFrom: 6, holdTo: 8 });
  b.flash?.([225, 255, 205], 0.28, 8); b.shakeAdd?.(1);
  b.sfx?.('lg13l_mystic_roar', 1, zygarde.x, 0.7); b.sfx?.('mf_b_boom', 0.8, zygarde.x, 0.8); b.sfx?.('og11_quake_sub', 0.8, zygarde.x);
  nameIt(b, zygarde);
  roarRings(b, zygarde, GREEN);
  burstSparks(b, middleOf(zygarde), 40, CELL_SPECKS, 6);
  for (let t = 1; t <= CONSTRUCT.roar; t++) {
    st.rays = 1 - t / CONSTRUCT.roar; st.pillar = 0.55 * (1 - easeOut(t / 14));
    darken(b, 0.55 * (1 - between(t, 0, 14)));
    yield;
  }
  body.shown = false; zygarde.alpha = 1;
  scene.pullBack();
  for (let t = 1; t <= CONSTRUCT.fade; t++) yield;
}

/** A Cell's way in: from past the screen's edge, all round but under the ground, bending down into Zygarde. */
function cellFlight(f, i) {
  const at = middleOf(f), a = -Math.PI * (0.5 + 1.16 * ((i + 0.5) / STREAMS - 0.5) + 0.05 * (uneven(i) - 0.5)), far = Math.max(420, f.bodyH * 4) * (0.8 + 0.4 * uneven(i + 9));
  const from = { x: at.x + Math.cos(a) * far, y: at.y + Math.sin(a) * far * 0.62 };
  const lift = far * (0.16 + 0.2 * uneven(i + 21));
  return { i, k: 0, start: 1 + Math.floor((CONSTRUCT.gather - STREAM_FLIGHT - 3) * uneven(i + 40)), from, bend: { x: (from.x + at.x) / 2 + (at.x - from.x) * 0.12, y: (from.y + at.y) / 2 - lift }, at };
}
const onFlight = (s, u) => { const v = 1 - u; return { x: v * v * s.from.x + 2 * v * u * s.bend.x + u * u * s.at.x, y: v * v * s.from.y + 2 * v * u * s.bend.y + u * u * s.at.y }; };

/** Its call: two rings of light running out over the ground. */
function drawCall(ctx, f, st) {
  if (st.ring <= 0) return;
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (const late of [0, 0.35]) {
    const k = between(st.ring, late, late + 0.65);
    if (k <= 0 || k >= 1) continue;
    const r = f.bodyH * (0.3 + 3.2 * easeOut(k));
    for (const [w, a] of [[0.12, 0.25], [0.035, 0.9]]) { ctx.strokeStyle = rgba(w < 0.1 ? PALE : LIME, a * (1 - k)); ctx.lineWidth = f.bodyH * w; ctx.beginPath(); ctx.ellipse(f.x, f.y, r, r * 0.4, 0, 0, TAU); ctx.stroke(); }
  }
  ctx.restore();
}

/** The net round it, the Cells flying in, the lightning they set off on the ground, the ball of light they make. */
function drawCells(ctx, f, st, frame) {
  const at = middleOf(f), h = f.bodyH;
  if (st.net > 0.01) {
    glow(ctx, at.x, at.y, h * 1.1, LIME, 0.5 * st.net);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = st.net * (0.75 + 0.25 * Math.sin(frame * 0.6));
    ctx.beginPath(); ctx.ellipse(at.x, at.y, h * 0.72, h * 0.66, 0, 0, TAU); ctx.clip();
    ctx.beginPath(); hexagons(at.x - h, at.y - h * 0.8, h * 2, h * 1.6, h * 0.15, (x, y, r) => hexagon(ctx, x, y, r, 0));
    for (const [w, rgb, a] of [[0.03, LIME, 0.3], [0.012, PALE, 0.75]]) { ctx.strokeStyle = rgba(rgb, a); ctx.lineWidth = h * w; ctx.stroke(); }
    ctx.restore();
  }
  for (let i = 0; i < 7 && st.bolts > 0; i++) {
    if (uneven(i + Math.floor(frame / 4) * 3) > 0.65) continue;
    const a = Math.PI * (0.04 + 0.92 * i / 6), reach = h * (0.8 + 0.9 * uneven(i + 60)) * st.bolts;
    drawBolt(ctx, at, { x: f.x + Math.cos(a) * reach * 1.25, y: f.y + Math.sin(a) * reach * 0.36 }, LIME, h * 0.014, i + Math.floor(frame / 4), st.bolts, 0.24);
  }
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const s of st.streams) {
    if (s.k <= 0) continue;
    // (its trail stays behind it a moment, all the way out, as in the anime)
    const head = smooth(s.k), tail = Math.max(0, s.k * 1.7 - 0.95), n = 12, left = [], right = [];
    for (let i = 0; i <= n; i++) {
      const u = tail + (head - tail) * i / n, p = onFlight(s, u), q = onFlight(s, Math.min(1, u + 0.02)), d = Math.hypot(q.x - p.x, q.y - p.y) || 1, w = h * 0.026 * (i / n) ** 0.7 * (1 - 0.4 * between(s.k, 0.8, 1));
      const nx = -(q.y - p.y) / d * w, ny = (q.x - p.x) / d * w;
      left.push([p.x + nx, p.y + ny]); right.unshift([p.x - nx, p.y - ny]);
    }
    ctx.beginPath(); for (const p of [...left, ...right]) ctx.lineTo(...p); ctx.closePath();
    ctx.fillStyle = rgba(LIME, 0.85); ctx.fill();
    ctx.strokeStyle = rgba(GREEN, 0.4); ctx.lineWidth = h * 0.022; ctx.stroke();
    if (s.k < 1) { const p = onFlight(s, head); glow(ctx, p.x, p.y, h * 0.16, PALE, 0.8); }
  }
  ctx.restore();
  if (st.ball > 0.01) {
    const r = h * 0.62 * st.ball * (1 + 0.03 * Math.sin(frame * 0.9));
    glow(ctx, at.x, at.y, r * 2.4, LIME, 0.75);
    const ball = ctx.createRadialGradient(at.x, at.y, 0, at.x, at.y, r);
    [[0, [255, 255, 240], 1], [0.72, PALE, 1], [0.92, LIME, 0.92], [1, LIME, 0]].forEach(([k, rgb, a]) => ball.addColorStop(k, rgba(rgb, a)));
    ctx.fillStyle = ball; ctx.beginPath(); ctx.arc(at.x, at.y, r, 0, TAU); ctx.fill();
  }
}

/** The pillar of light from the sky (k: how wide), splashing on the ground. */
function drawPillar(ctx, f, k, alpha, frame) {
  if (k <= 0.01) return;
  const w = Math.max(190, f.bodyH * 0.8) * k * (1 + 0.03 * Math.sin(frame * 0.8)), top = f.y - 1400;
  ctx.save();
  ctx.globalAlpha = alpha * Math.min(1, k * 1.6);
  const light = ctx.createLinearGradient(f.x - w, 0, f.x + w, 0);
  [[0, LIME, 0], [0.16, LIME, 0.45], [0.3, LIME, 0.95], [0.5, PALE, 1], [0.7, LIME, 0.95], [0.84, LIME, 0.45], [1, LIME, 0]].forEach(([u, rgb, a]) => light.addColorStop(u, rgba(rgb, a)));
  ctx.fillStyle = light; ctx.fillRect(f.x - w, top, w * 2, f.y - top);
  ctx.save(); ctx.translate(f.x, f.y); ctx.scale(1, 0.3);   // (its foot is round, on the ground)
  ctx.beginPath(); ctx.rect(-w, 0, w * 2, w * 1.1); ctx.clip();
  const foot = ctx.createRadialGradient(0, 0, 0, 0, 0, w);
  [[0, PALE, 1], [0.4, LIME, 0.95], [0.7, LIME, 0.45], [1, LIME, 0]].forEach(([u, rgb, a]) => foot.addColorStop(u, rgba(rgb, a)));
  ctx.fillStyle = foot; ctx.beginPath(); ctx.arc(0, 0, w, 0, TAU); ctx.fill();
  ctx.restore();
  ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba([255, 255, 255], 0.5); ctx.lineWidth = Math.max(1, w * 0.02);
  for (let i = 0; i < 6; i++) {   // (streaks rushing down it)
    const x = f.x + (uneven(i) - 0.5) * w * 1.1, y = top + ((frame * 46 + i * 270) % 1400);
    ctx.beginPath(); ctx.moveTo(x, y - 120); ctx.lineTo(x, Math.min(f.y, y)); ctx.stroke();
  }
  ctx.restore();
}

/** The new body as green light lined with hexagons; as its Cells set (st.set), each hexagon in turn gives way to the body itself. */
function drawLitBody(ctx, b, f, st) {
  if (!st.body || st.set >= 1) return;
  if (!st.body.lit) st.body = litBody(b, f, Math.min(2.5, Math.abs(ctx.getTransform().a)));
  const { lit, cells } = st.body, at = middleOf(f), size = lit.size * st.grown, x = f.x - size / 2, y = f.y - (f.y - lit.y) * st.grown;   // (it grows from its feet)
  const draw = (keep, alpha, op) => {
    ctx.save();
    ctx.beginPath(); let any = false;
    for (const c of cells) if (keep(c.at)) { hexagon(ctx, x + c.x * st.grown, y + c.y * st.grown, c.r * st.grown * 1.04, 0); any = true; }
    if (any) { ctx.clip(); ctx.globalAlpha = alpha; ctx.globalCompositeOperation = op; ctx.drawImage(lit.canvas, x, y, size, size); }
    ctx.restore();
  };
  glow(ctx, at.x, f.y - f.bodyH * 0.5 * st.grown, f.bodyH * 0.9 * st.grown, GREEN, 0.4 * (1 - st.set));
  ctx.imageSmoothingEnabled = false;
  if (!st.set) ctx.drawImage(lit.canvas, x, y, size, size);
  else {
    draw(k => k > st.set, 1, 'source-over');
    for (const [from, a] of [[0.04, 0.9], [0.1, 0.5], [0.16, 0.22]]) draw(k => k <= st.set - from + 0.05 && k > st.set - from, a, 'lighter');   // (those just set still shine)
  }
}

/** Its picture in green light, hexagons over it, and those hexagons: when each sets (0 … 1, from its feet up). */
function litBody(b, f, zoom) {
  f.heatRgb = GREEN; f.heatTint = 1;
  const lit = pictureOf(b, f, zoom), ctx = lit.canvas.getContext('2d'), r = f.bodyH * HEXAGON, cells = [];
  f.heatTint = 0;
  hexagons(0, 0, lit.size, lit.size, r, (x, y) => cells.push({ x, y, r, at: Math.min(0.94, Math.max(0.02, (1 - (y - lit.size * 0.1) / (lit.size * 0.8)) * 0.8 + 0.14 * uneven(x * 3.1 + y))) }));
  ctx.globalCompositeOperation = 'source-atop';
  const shade = ctx.createLinearGradient(0, 0, lit.size * 0.5, lit.size);
  [[0, LIME, 0.5], [0.35, GREEN, 0.2], [0.65, DEEP, 0.75], [1, GREEN, 0.3]].forEach(([k, rgb, a]) => shade.addColorStop(k, rgba(rgb, a)));
  ctx.fillStyle = shade; ctx.fillRect(0, 0, lit.size, lit.size);
  ctx.beginPath(); for (const c of cells) hexagon(ctx, c.x, c.y, r, 0);
  ctx.strokeStyle = rgba(PALE, 0.95); ctx.lineWidth = Math.max(0.9, r * 0.14); ctx.stroke();
  return { lit, cells };
}

/** Each hexagon of a net over a box. */
function hexagons(x0, y0, w, h, r, each) {
  const dx = r * Math.sqrt(3), dy = r * 1.5;
  for (let row = 0; row * dy < h + r; row++) for (let col = 0; col * dx < w + dx; col++) each(x0 + (col + (row % 2) / 2) * dx, y0 + row * dy, r);
}
function hexagon(ctx, x, y, r, turn) { for (let i = 0; i <= 6; i++) ctx[i ? 'lineTo' : 'moveTo'](x + Math.sin(turn + i * TAU / 6) * r, y - Math.cos(turn + i * TAU / 6) * r); }
