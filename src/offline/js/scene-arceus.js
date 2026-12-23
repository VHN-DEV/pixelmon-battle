// Arceus's change of type, as in "The Arceus Chronicles": it shines, its eighteen Plates spring out of its body into a wide ring and
// turn round it; one of them stops over its head, grows, comes down on its body and sinks into its belly, and behind it the wheel and
// the belly take the colour of that Plate's type; the ring fades. After the first time in a battle the ring only flashes by, as in
// its film ("Arceus and the Jewel of Life"), where it changes in an instant between two attacks.
// Used by main.js (SIGS.arceus: scene). Depends on the engine's battle and fighter as form-scenes.js does.
import { between, easeOut, glow, rgba, sparkle } from './origin-moves.js';
import { darken, nameIt, playScene, pose, smooth, standIn, uneven } from './form-scenes.js';

const TAU = Math.PI * 2;
// (ticks: it shines; the Plates spring out; their ring turns, `rounds` of it in all; one comes down; it sinks in, the form changed
// behind it; the ring fades)
const FULL = { shine: 8, out: 16, turn: 26, down: 18, sink: 20, fade: 18, rounds: 0.75, closeUp: true };
const QUICK = { shine: 2, out: 9, turn: 7, down: 9, sink: 11, fade: 10, rounds: 0.25, closeUp: false };
const RING_OF_BODY = 0.86;      // (the ring's radius against the body's height)
const PLATE_OF_BODY = 0.21;     // (a Plate's length in the ring)
const GREAT_PLATE = 1.12;       // (the length of the one that comes down)
const PLATE_WIDTH = 0.42;       // (against its length)
const GOLD = [255, 222, 96];

const shown = new WeakSet();    // (those that have changed before in this battle)

const rgbOf = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));

/**
 * Arceus's change of type.
 * @param {object} b  the engine's battle @param {object} arceus  the fighter @param {() => void} change  gives it its other form
 * @param {object} into  the spec of that form @param {Record<string, string>} typeColors  a colour (#rrggbb) for each type
 */
export function arceusScene(b, arceus, change, into, typeColors) {
  const pace = shown.has(arceus) ? QUICK : FULL, [type] = into.types;
  // (turn: the angle of the new type's Plate, the first of `colors`, from the top; the ring stops with it there)
  const colors = [type, ...Object.keys(typeColors).filter(t => t !== type)].map(t => rgbOf(typeColors[t]));
  const st = { shine: 0, out: 0, turn: 0, great: 0, down: 0, sink: 0, ring: 1, rgb: colors[0], colors, h: arceus.bodyH };   // (h: as it was: each type's own differs a little, and the ring must not jump)
  shown.add(arceus);
  return playScene(b, arceus, scene => {
    scene.show('top', ctx => drawHalo(ctx, arceus, st));   // (all of it over the dark that falls on the rest)
    const body = standIn(b, arceus, scene, 'top');
    scene.show('top', (ctx, frame) => drawPlates(ctx, arceus, st, frame));
    return changesType(b, arceus, change, st, scene, pace, body);
  });
}

function* changesType(b, arceus, change, st, scene, pace, body) {
  const dark = pace.closeUp ? 0.5 : 0.2;
  if (pace.closeUp) scene.closeUp();
  pose(arceus, ['Charge', 'Idle'], { loop: true });
  arceus.heatRgb = [255, 244, 190];
  b.sfx?.('mf_arceus_wake', 0.6, arceus.x, 1.1); b.sfx?.('og11m_star_gather', 0.6, arceus.x, 1);
  for (let t = 1; t <= pace.shine; t++) { st.shine = t / pace.shine; arceus.heatTint = 0.3 * st.shine; darken(b, dark * st.shine); yield; }
  b.sfx?.('og11ma_star_launch', 0.8, arceus.x, 1.1);
  const spin = pace.out + pace.turn;
  for (let t = 1; t <= spin; t++) {
    st.out = easeOut(t / pace.out);
    st.turn = -TAU * pace.rounds * (1 - smooth(t / spin));
    if (t % 9 === 0) b.sfx?.('og11m_tick', 0.25, arceus.x, 1.6);
    darken(b, dark);
    yield;
  }
  b.sfx?.('og11ma_glint', 0.9, arceus.x, 0.9);
  for (let t = 1; t <= pace.down; t++) { st.great = easeOut(t / (pace.down * 0.55)); st.down = smooth(between(t, pace.down * 0.35, pace.down)); darken(b, dark); yield; }
  change();
  Object.assign(arceus, { alpha: 0, ghost: true });
  b.sfx?.('og11ma_jd_toll', 0.9, arceus.x, 1.1); b.sfx?.('og11ma_lock', 0.6, arceus.x, 0.9); b.shakeAdd?.(0.25);
  for (let t = 1; t <= pace.sink; t++) {   // (behind the Plate the new colour comes up; the Plate goes into its belly)
    st.sink = smooth(between(t, pace.sink * 0.35, pace.sink));
    arceus.heatRgb = st.rgb; arceus.heatTint = 0.55 * (1 - between(t, pace.sink * 0.5, pace.sink));
    darken(b, dark);
    yield;
  }
  arceus.heatTint = 0;
  b.sfx?.('cry_arceus', 0.9, arceus.x, 1); b.sfx?.('mega_xy_chime', 0.5, arceus.x, 1.3);
  nameIt(b, arceus);
  colorRunsOut(b, arceus, st);
  scene.pullBack();
  for (let t = 1; t <= pace.fade; t++) { st.ring = st.shine = 1 - t / pace.fade; darken(b, dark * st.ring); yield; }
  body.shown = false; arceus.alpha = 1;
}

const centreOf = (f, st) => ({ x: f.x, y: f.y - f.z - st.h * 0.5 });

/** The new type's light runs out from its belly, over the air and the ground. */
function colorRunsOut(b, f, st) {
  const at = centreOf(f, st), { h, rgb } = st;
  b.flash?.(rgb, 0.12, 5);
  for (let i = 0; i < 26; i++) {
    const a = i / 26 * TAU, v = h * (0.03 + 0.025 * uneven(i));
    b.fx?.add({ x: at.x, y: at.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, drag: 0.07, life: 26, size: 3.4, size1: 0.8, stops: [[0, [255, 255, 255], 1], [0.35, rgb, 1], [1, rgb, 0]], shape: 'star', glow: 1 });
  }
  b.visual({ layer: 'depth', y: () => f.y - 1.4, life: 22, draw: (ctx, frame, age) => {
    const k = easeOut(age / 22), r = h * (0.3 + 0.9 * k);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (const [w, a] of [[0.12, 0.2], [0.03, 0.8]]) { ctx.strokeStyle = rgba(rgb, a * (1 - k)); ctx.lineWidth = h * w; ctx.beginPath(); ctx.arc(at.x, at.y, r, 0, TAU); ctx.stroke(); }
    ctx.restore();
  } });
}

/** Its light: gold before, the new type's colour once the Plate is on it. */
function drawHalo(ctx, f, st) {
  const at = centreOf(f, st), k = st.down;
  glow(ctx, at.x, at.y, st.h * 0.95, GOLD, 0.55 * st.shine * (1 - k));
  glow(ctx, at.x, at.y, st.h * 0.95, st.rgb, 0.7 * st.shine * k);
}

/** The ring of Plates, narrow ends to the middle, and the one that comes down. */
function drawPlates(ctx, f, st, frame) {
  if (st.out <= 0 || st.ring <= 0) return;
  const c = centreOf(f, st), { h } = st, r = h * RING_OF_BODY * st.out, len = h * PLATE_OF_BODY * (0.4 + 0.6 * st.out);
  ctx.save();
  ctx.globalAlpha = st.ring;
  for (const [i, rgb] of st.colors.entries()) {
    if (i === 0 && st.great > 0) continue;
    const a = i / st.colors.length * TAU + st.turn, x = c.x + Math.sin(a) * r, y = c.y - Math.cos(a) * r;
    glow(ctx, x, y, len * 0.95, rgb, 0.4);
    drawPlate(ctx, x, y, len, a, 1);
    if ((i * 7 + Math.floor(frame / 5)) % 23 === 0) sparkle(ctx, x, y, len * 0.6, 0, 0.9);
  }
  if (st.great > 0 && st.sink < 1) {
    const top = c.y - r, size = (len + (h * GREAT_PLATE - len) * st.great) * (1 - 0.72 * st.sink);
    // (it grows over its head, its narrow end on it, then slides down over its body, and shrinks into its belly)
    const over = top - (size - len) * 0.5 * (1 - st.down), y = over + (c.y + h * 0.04 * st.sink - over) * st.down;
    glow(ctx, c.x, y, size * 0.75, st.rgb, 0.65 * (1 - st.sink));
    drawPlate(ctx, c.x, y, size, 0, 0.96 * (1 - st.sink ** 1.6));
    sparkle(ctx, c.x - size * 0.1, y - size * 0.34, size * 0.22, frame * 0.02, 0.9 * (1 - st.sink));
  }
  ctx.restore();
}

/** A Plate standing on its narrow end, its middle at x, y, turned (radians), `len` long. */
function drawPlate(ctx, x, y, len, turn, a) {
  const sheet = plateSheet();
  ctx.save();
  ctx.globalAlpha *= a; ctx.imageSmoothingEnabled = true;
  ctx.translate(x, y); ctx.rotate(turn);
  ctx.drawImage(sheet, -len * PLATE_WIDTH / 2, -len / 2, len * PLATE_WIDTH, len);
  ctx.restore();
}

// (a Plate is drawn once, SHEET_PX long: a long slab with cut corners, clear as opal, every colour in its veins)
const SHEET_PX = 320;
const OPAL = [[214, 150, 255], [255, 170, 226], [120, 226, 232], [130, 240, 176], [255, 240, 170], [150, 180, 255], [255, 255, 255]];
let plate = null;
function plateSheet() {
  if (plate) return plate;
  plate = document.createElement('canvas');
  const h = plate.height = SHEET_PX, w = plate.width = Math.round(SHEET_PX * PLATE_WIDTH), ctx = plate.getContext('2d'), m = w * 0.06;
  const outline = inset => {
    const p = [[0.24, 0], [0.76, 0], [1, 0.2], [0.76, 1], [0.24, 1], [0, 0.2]];
    ctx.beginPath(); for (const [u, v] of p) ctx.lineTo(inset + u * (w - inset * 2), inset + v * (h - inset * 2)); ctx.closePath();
  };
  outline(m); ctx.save(); ctx.clip();
  const base = ctx.createLinearGradient(0, 0, w * 0.4, h);
  [[0, [236, 214, 255]], [0.3, [178, 140, 246]], [0.5, [70, 206, 206]], [0.68, [120, 190, 250]], [1, [214, 176, 255]]].forEach(([at, rgb]) => base.addColorStop(at, rgba(rgb, 0.96)));
  ctx.fillStyle = base; ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 90; i++) {   // (its flecks)
    const x = uneven(i) * w, y = uneven(i + 200) * h, s = w * (0.06 + 0.16 * uneven(i + 400)), a = uneven(i + 600) * TAU;
    ctx.fillStyle = rgba(OPAL[i % OPAL.length], 0.4);
    ctx.beginPath(); for (let j = 0; j < 4; j++) ctx.lineTo(x + Math.cos(a + j * 1.6) * s * (0.5 + uneven(i * 9 + j)), y + Math.sin(a + j * 1.6) * s * (0.5 + uneven(i * 5 + j))); ctx.fill();
  }
  ctx.strokeStyle = rgba([255, 255, 255], 0.55); ctx.lineWidth = w * 0.012;
  for (let i = 0; i < 26; i++) {   // (its veins)
    const x = uneven(i + 31) * w, y = uneven(i + 77) * h;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (uneven(i + 5) - 0.5) * w * 0.9, y + (uneven(i + 11) - 0.5) * h * 0.22); ctx.stroke();
  }
  ctx.fillStyle = rgba([255, 255, 255], 0.22); ctx.beginPath(); ctx.moveTo(w * 0.1, h * 0.12); ctx.lineTo(w * 0.42, h * 0.04); ctx.lineTo(w * 0.34, h * 0.96); ctx.lineTo(w * 0.24, h * 0.96); ctx.fill();
  ctx.restore();
  outline(m); ctx.lineJoin = 'round';
  ctx.strokeStyle = rgba([255, 250, 255], 1); ctx.lineWidth = w * 0.07; ctx.stroke();
  outline(m * 1.9); ctx.strokeStyle = rgba([255, 214, 240], 0.7); ctx.lineWidth = w * 0.02; ctx.stroke();
  return plate;
}
