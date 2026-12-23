// A rift: a crack in the air between two worlds, that a Pokémon tears open and crawls through (Giratina, distortion-world.js). A
// jagged line of light runs up and down from a point, snaps open into a hole edged with broken glass, the other world showing in it,
// and closes again. A body going through is cut along the hole's far edge, so it comes out bit by bit, not whole.
// Uses the engine's battle (visual, fx, sfx, flash, shakeAdd, loopStart, loopStop) and nothing of the page's.

const TAU = Math.PI * 2;
const clamp01 = t => Math.min(1, Math.max(0, t));
/** The rift's half width, against its half height. */
const HALF_WIDTH = 0.42;
/** How far its top leans over, against its half height. */
const LEAN = 0.16;
const EDGE_POINTS = 15;
/** A length past anything on the screen, px of the arena. */
const FAR = 4000;
/** The picture of the other world: how wide it is kept, px. */
const PICTURE_WIDTH = 640;
/** The size, px, a rift's lines are drawn for (its half height); a taller one has thicker lines. */
const DRAWN_FOR = 70;

// (Giratina's colours: the violet of its world, the red of its spikes)
const GLOW = [150, 80, 255], RED = [216, 40, 56], PALE = [226, 204, 255], WHITE = [255, 252, 255], VOID = [10, 3, 24];
const rgba = ([r, g, b], a) => `rgba(${r},${g},${b},${a})`;
const GLASS_STOPS = [[0, [255, 255, 255], 1], [0.35, [190, 140, 255], 1], [1, [50, 20, 90], 0]];
const SPARK_STOPS = [[0, [255, 255, 255], 1], [0.4, [200, 130, 255], 1], [1, [90, 30, 140], 0]];

/**
 * A picture of the world as it is now, taken as the next frame is drawn: its floor and sky, before anyone standing on it.
 * @param {object} b  the engine's battle
 * @returns {{ canvas: HTMLCanvasElement|null }}  canvas: null until that frame
 */
export function pictureOfWorld(b) {
  const picture = { canvas: null };
  b.visual({ layer: 'ground', update: () => !!picture.canvas || b.done, draw: ctx => {
    if (picture.canvas) return;
    const { width, height } = ctx.canvas, canvas = document.createElement('canvas');
    canvas.width = PICTURE_WIDTH;
    canvas.height = Math.round(PICTURE_WIDTH * height / width);
    canvas.getContext('2d').drawImage(ctx.canvas, 0, 0, canvas.width, canvas.height);
    picture.canvas = canvas;
  } });
  return picture;
}

/**
 * A rift, closed until crack() and tear() are given how far they have come; drawRift draws it.
 * @param {{ x: number, y: number, height: number, beyond: { canvas: HTMLCanvasElement|null }|null }} opts  x, y: its middle;
 *   beyond: the world seen through it (pictureOfWorld)
 */
export function makeRift({ x, y, height, beyond }) {
  const half = height / 2, reach = half * HALF_WIDTH;
  // (it breaks as glass does: long stretches and short ones, now to one side, now to the other, no two corners alike)
  let line = 0;
  const points = Array.from({ length: EDGE_POINTS }, (_, i) => {
    const end = i === 0 || i === EDGE_POINTS - 1, u = -1 + (2 * (i + (end ? 0 : (Math.random() - 0.5) * 0.75))) / (EDGE_POINTS - 1), full = (1 - u * u) ** 0.55;
    line = line * 0.35 + (Math.random() - 0.5) * reach * 0.75;
    return { y: u * half, line: -u * half * LEAN + (end ? 0 : line), left: reach * full * (0.55 + Math.random() * 0.75), right: reach * full * (0.55 + Math.random() * 0.75) };
  });
  return { x, y, half, points, beyond, grown: 0, open: 0, glass: glassOf(points, reach), hairlines: hairlinesOf(points, half) };
}

/** One edge of the hole, top to bottom, as points from its middle (side: -1 left, 1 right). */
const edgeOf = (rift, side) => rift.points.map(p => [p.line + side * (side < 0 ? p.left : p.right) * rift.open, p.y]);

/** The pieces of broken glass round the hole: each a triangle standing on a stretch of its edge. */
function glassOf(points, reach) {
  return [-1, 1].flatMap(side => points.slice(1).map((_, i) => ({ side, from: i, out: reach * (0.18 + Math.random() * 0.5), slip: Math.random() - 0.5, shine: 0.25 + Math.random() * 0.5 })));
}

/** Hairline cracks running out into the air from the rift, as in struck glass. */
function hairlinesOf(points, half) {
  return Array.from({ length: 12 }, (_, i) => {
    const side = i % 2 ? 1 : -1, from = 1 + Math.floor(Math.random() * (points.length - 2)), line = [[0, 0]];
    let a = (side < 0 ? Math.PI : 0) + (points[from].y / half) * side * 0.9, x = 0, y = 0;
    for (let k = 0; k < 4; k++) {
      a += (Math.random() - 0.5) * 1.1;
      const step = half * (0.07 + Math.random() * 0.1);
      line.push([(x += Math.cos(a) * step), (y += Math.sin(a) * step)]);
    }
    return { side, from, line };
  });
}

/** The crack runs up and down from its middle (k: 0 … 1). */
export function crack(b, rift, k) {
  if (!rift.grown) { b.sfx?.('mf_e_space_crack', 1, rift.x, 0.9); b.shakeAdd?.(0.25); }
  rift.grown = clamp01(k) ** 1.6 || 0.01;
  for (const end of [-1, 1]) spark(b, rift, end * rift.half * rift.grown, 1.4);
}

/** It snaps open (k: 0 … 1), glass flying off its edges at the first call. */
export function tear(b, rift, k) {
  if (!rift.open) {
    b.sfx?.('og11m_rift_tear', 1, rift.x, 0.8); b.sfx?.('og11_glass_break', 0.8, rift.x, 0.9);
    b.flash?.([190, 140, 255], 0.22, 8); b.shakeAdd?.(0.6);
    for (let i = 0; i < 26; i++) {
      const a = Math.random() * TAU, v = 1.5 + Math.random() * 3.5;
      b.fx?.add({ x: rift.x, y: rift.y + (Math.random() - 0.5) * rift.half * 1.4, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.6 - 0.4, grav: 0.07, drag: 0.03, rot: a, life: 24 + Math.random() * 18,
        size: (3 + Math.random() * 5) * rift.half / DRAWN_FOR, size1: 1, stops: GLASS_STOPS, shape: 'shard', add: false });
    }
  }
  const t = clamp01(k) - 1;
  rift.open = Math.max(0.01, 1 + 2.7 * t ** 3 + 1.7 * t ** 2);   // (a little too wide, then back)
}

/** A rift open at once, as where a world has just burst. */
export function openAtOnce(b, rift) { rift.grown = 1; tear(b, rift, 1); }

/** While it is open: light leaks out of it. */
export function leak(b, rift) { if (Math.random() < 0.6) spark(b, rift, (Math.random() - 0.5) * rift.half * 1.5, 0.8); }

/** It closes (k: 0 … 1), first the hole, then the line. */
export function close(b, rift, k) {
  if (k >= 0.6 && rift.open > 0) { b.sfx?.('og11ma_rend_snap', 0.7, rift.x, 0.9); for (let i = 0; i < 12; i++) spark(b, rift, (i / 6 - 1) * rift.half, 2.4); }
  rift.open = Math.max(0, 1 - (k / 0.6) ** 2);
  rift.grown = clamp01((1 - k) / 0.4);
}

function spark(b, rift, y, speed) {
  const a = Math.random() * TAU;
  b.fx?.add({ x: rift.x - (y / rift.half) * rift.half * LEAN, y: rift.y + y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed - 0.3, life: 20, size: 3, size1: 0, stops: SPARK_STOPS, shape: 'px', glow: 2, add: true });
}

/**
 * Where a body going through the rift may be seen: in the hole, and past it on the side it is out on.
 * @param {CanvasRenderingContext2D} ctx  gets the path (world px), to clip to
 * @param {object} rift  @param {number} side  -1: it is out to the left of the rift, 1: to the right
 */
export function cutBehind(ctx, rift, side) {
  const edge = edgeOf(rift, -side), top = edge[0][0], bottom = edge.at(-1)[0];
  const at = (x, y) => ctx.lineTo(rift.x + x, rift.y + y);
  ctx.moveTo(rift.x + top, rift.y - FAR);
  for (const [x, y] of edge) at(x, y);
  at(bottom, FAR); at(side * FAR, FAR); at(side * FAR, -FAR);
  ctx.closePath();
}

/** Draws it: its light on the air, the hairline cracks, the hole with the other world in it, the glass on its edge. */
export function drawRift(ctx, rift, frame) {
  if (rift.grown <= 0) return;
  const { half, points, open } = rift, thick = Math.max(0.8, half / DRAWN_FOR);
  const left = edgeOf(rift, -1), right = edgeOf(rift, 1);
  const trace = line => line.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  const hole = () => { ctx.beginPath(); trace([...left, ...right.slice().reverse()]); ctx.closePath(); };
  ctx.save();
  ctx.translate(rift.x, rift.y);
  // (its light on the air round it)
  ctx.save();
  ctx.scale(0.72, 1);
  ctx.globalCompositeOperation = 'lighter';
  const halo = ctx.createRadialGradient(0, 0, 0, 0, 0, half * 1.35);
  halo.addColorStop(0, rgba(GLOW, 0.2 + 0.35 * open)); halo.addColorStop(0.6, rgba(GLOW, 0.05 + 0.13 * open)); halo.addColorStop(1, rgba(GLOW, 0));
  ctx.fillStyle = halo;
  ctx.fillRect(-half * 1.4, -half * 1.4, half * 2.8, half * 2.8);
  ctx.restore();
  ctx.lineJoin = 'miter'; ctx.lineCap = 'round';
  // (the hairlines, reaching out as it opens)
  const out = clamp01(rift.grown * 0.4 + open * 0.6);
  for (const h of rift.hairlines) {
    if (Math.abs(points[h.from].y) > half * rift.grown) continue;
    const [x, y] = (h.side < 0 ? left : right)[h.from];
    ctx.beginPath(); trace(h.line.map(([dx, dy]) => [x + dx * out, y + dy * out]));
    ctx.strokeStyle = rgba(GLOW, 0.45); ctx.lineWidth = 2.6 * thick; ctx.stroke();
    ctx.strokeStyle = rgba(WHITE, 0.85); ctx.lineWidth = 0.7 * thick; ctx.stroke();
  }
  if (rift.grown < 1) { ctx.beginPath(); ctx.rect(-FAR, -half * rift.grown, FAR * 2, half * 2 * rift.grown); ctx.clip(); }
  if (open > 0.02) {
    for (const g of rift.glass) drawGlass(ctx, g, g.side < 0 ? left : right, open, thick);
    ctx.save();
    hole(); ctx.clip();
    drawBeyond(ctx, rift, frame);
    ctx.restore();
  }
  // (its edge: red, violet, white, from the outside in)
  for (const [rgb, a, w] of [[RED, 0.4, 9], [GLOW, 0.6, 5.5], [PALE, 0.9, 2.6], [WHITE, 1, 1.2]]) {
    hole(); ctx.strokeStyle = rgba(rgb, a); ctx.lineWidth = w * thick * (0.55 + 0.45 * open); ctx.stroke();
  }
  ctx.restore();
}

/** The other world in the hole, drifting slowly, its violet dark thick at the edges and winding round. */
function drawBeyond(ctx, rift, frame) {
  const { half, beyond } = rift;
  ctx.fillStyle = rgba(VOID, 1);
  ctx.fillRect(-half * 2, -half * 1.1, half * 4, half * 2.2);
  if (beyond?.canvas) {
    const h = half * 2.5, w = h * beyond.canvas.width / beyond.canvas.height;
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(beyond.canvas, -w / 2 + Math.sin(frame * 0.02) * half * 0.12, -h / 2, w, h);
  }
  const veil = ctx.createRadialGradient(0, 0, half * 0.05, 0, 0, half);
  veil.addColorStop(0, rgba([90, 40, 150], 0.05)); veil.addColorStop(0.4, rgba([44, 14, 86], 0.34)); veil.addColorStop(1, rgba(VOID, 0.95));
  ctx.fillStyle = veil;
  ctx.fillRect(-half * 2, -half * 1.1, half * 4, half * 2.2);
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = rgba([170, 110, 240], 0.22);
  for (let arm = 0; arm < 5; arm++) {
    ctx.lineWidth = half * (0.05 - arm * 0.006);
    ctx.beginPath();
    for (let k = 0; k <= 18; k++) {
      const r = 0.1 + k / 18, a = arm * TAU / 5 - frame * 0.05 + r * 3.4, x = Math.cos(a) * r * half * 0.6, y = Math.sin(a) * r * half;
      k ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }
    ctx.stroke();
  }
}

/** One piece of glass on the hole's edge, catching its light. */
function drawGlass(ctx, g, edge, open, thick) {
  const [x0, y0] = edge[g.from], [x1, y1] = edge[g.from + 1], k = clamp01(open);
  ctx.beginPath();
  ctx.moveTo(x0, y0); ctx.lineTo((x0 + x1) / 2 + g.side * g.out * k, (y0 + y1) / 2 + g.slip * g.out); ctx.lineTo(x1, y1); ctx.closePath();
  ctx.fillStyle = rgba(PALE, g.shine * 0.8 * k); ctx.fill();
  ctx.strokeStyle = rgba(WHITE, 0.75 * k); ctx.lineWidth = 0.7 * thick; ctx.stroke();
}
