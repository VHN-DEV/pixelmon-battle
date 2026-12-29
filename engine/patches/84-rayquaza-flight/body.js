// Engine patch 84-rayquaza-flight: Rayquaza's body behind its collar, drawn along any curve pixel by pixel the way its PMD sheet draws
// it: joints with red-edged fins, yellow rings on the flanks, a two-leaved tail fin, black lines, light from above.
// tools/sprites/rayquaza-flight.js draws its sheets with this file and flight.js, a battle draws it live with them. Its Mega form: mega.js.

/** What a pixel is, as a number of a palette, so that every version of the species is the same drawing in its own colours. */
var PB_RQ_INK = { line: 1, dark: 2, mid: 3, light: 4, glint: 5, yellow: 6, gold: 7, brown: 8, red: 9, wine: 10, rose: 11, white: 12, ice: 13, grey: 14, cream: 15, tan: 16, salmon: 17, gleam: 18, amber: 19, ochre: 20 }; // (from grey on: the Mega form's)

// From the collar to the tail, in px of the sheets, measured on their stretched pose. r: the half-width inside the black line at a part's
// start, middle and end; fin: how high a joint's fins stand; rings: middle and half-length of each yellow ring.
var PB_RQ_PARTS = [
  { len: 27, r: [4.3, 4.9, 4.5], rings: [[7.5, 5.6], [19.5, 5.6]] },
  { len: 8, r: [4.6, 4.6, 4.6], fin: 3.4 },
  { len: 19, r: [4.2, 4.6, 4.1], rings: [[5.6, 3.9], [13.6, 3.9]] },
  { len: 8, r: [4.2, 4.2, 4.2], fin: 3.1 },
  { len: 15, r: [3.6, 3.9, 3.5], rings: [[4.4, 3], [10.6, 3]] },
  { len: 7, r: [3.6, 3.6, 3.6], fin: 2.9 },
  { len: 12, r: [3, 2.7, 2], rings: [[5.5, 4]] },
];
var PB_RQ_TAIL_FIN = 11;
var PB_RQ_STEP = 1; // px of body between two points of the curve
var PB_RQ_FOLD = 13; // px of body: two places nearer than this are one stretch; farther apart, one lies over the other
var PB_RQ_LIGHT = { x: -0.3, y: -0.95 }; // where on the screen it comes from

/** For each point of the curve: its part (that of the tail fin has no radius), how far into it, the half-width there. */
function pbRqPoints(parts) {
  const points = [];
  let start = 0;
  for (const part of parts) {
    const [a, b, c] = part.r;
    for (let s = points.length * PB_RQ_STEP; s < start + part.len; s += PB_RQ_STEP) {
      const f = (s - start) / part.len, bulge = Math.sin(f * Math.PI);
      points.push({ part, s: s - start, r: f < 0.5 ? a + (b - a) * bulge : c + (b - c) * bulge });
    }
    start += part.len;
  }
  return points;
}

/** How high a joint's fin stands s px along the joint. */
function pbRqFinHeight({ len, fin }, s) {
  const e = Math.abs((s / len) * 2 - 1);
  return e >= 1 ? 0 : fin * Math.sqrt(1 - e ** 2.6);
}

/** The tail fin s px behind its base and u px across: two leaves leaning outwards, the ridge between them. 0: nothing there. */
function pbRqTailInk(s, u, lit) {
  const a = Math.abs(u), isLit = u * lit > 0, INK = PB_RQ_INK;
  if (s <= 8.4 && a <= (s < 1 ? 2.2 : s < 6.5 ? 1.25 : 0.75)) return a < 0.62 ? (s > 1.5 && s < 7 ? INK.light : INK.mid) : isLit ? INK.mid : INK.dark;
  const lean = 0.42, ds = s - 5.9, du = a - 3.1;
  const x = ds * Math.cos(lean) + du * Math.sin(lean), y = du * Math.cos(lean) - ds * Math.sin(lean); // along the leaf, across it
  const e = Math.hypot(x / 5.4, y / (x > 0 ? 2.9 : 2.5));
  if (e > 1 || s < 0) return 0;
  if ((y > 0 || x > 4) && (1 - e) * 2.7 < 0.95) return isLit || x > 2.5 ? INK.red : INK.wine;
  return y < -0.9 ? INK.dark : INK.mid;
}

/** A joint: the band round the body, and the fins that stand out above and below it. */
function pbRqJointInk(part, s, u, r, lit, toLight) {
  const over = Math.abs(u) - r, isLit = u * lit > 0, INK = PB_RQ_INK;
  if (over > 0) {
    if (over > pbRqFinHeight(part, s) - 1.05 || Math.min(s, part.len - s) < 0.75) {
      if (!isLit) return INK.wine;
      return Math.abs(s / part.len - 0.42) < 0.08 && toLight > 0.75 ? INK.rose : INK.red;
    }
    return !isLit && over < 0.75 ? INK.line : INK.mid;
  }
  if (over > -1) return isLit ? INK.dark : INK.red;
  if (Math.abs(u / r - 0.36 * toLight * lit) < 0.27) return INK.light;
  return !isLit && over > -2 ? INK.dark : INK.mid;
}

/** A stretch between two joints: light along its upper side, dark below, the yellow rings where its flanks show. */
function pbRqTrunkInk(part, s, u, r, lit, toLight, { flanks }) {
  const v = u / r, off = Math.abs(v - 0.36 * toLight * lit), f = s / part.len, INK = PB_RQ_INK;
  let ink = off < 0.25 ? INK.light : off < 0.72 ? INK.mid : INK.dark;
  if (off < 0.13 && f > 0.25 && f < 0.75 && r > 3.4) ink = INK.glint;
  for (const c of flanks) {
    const tall = Math.min(0.62, 2.35 / r) * Math.sqrt(Math.max(0.12, 1 - c * c * 0.8)); // seen from the side it is narrower
    for (const [middle, half] of part.rings) {
      const a = (s - middle) / half, b = (v - c) / tall, e = Math.hypot(a, b);
      if (e > 1.8 || Math.abs(e - 0.86) >= (0.55 * Math.hypot(a / half, b / (tall * r))) / (e || 1)) continue;
      ink = b * lit > 0.35 ? INK.yellow : b * lit > -0.45 || c * lit >= -0.3 ? INK.gold : INK.brown;
    }
  }
  return ink;
}

/** How a form's body is built and painted; flight.js adds how it moves. */
var PB_RQ_NORMAL = {
  points: pbRqPoints([...PB_RQ_PARTS, { len: PB_RQ_TAIL_FIN + PB_RQ_STEP / 2, r: [0, 0, 0], isTail: true }]),
  finHeight: pbRqFinHeight,
  jointInk: pbRqJointInk,
  trunkInk: pbRqTrunkInk,
};

/** What the drawing of a w x h picture works in: which point of the body a pixel shows (-1: none), how far across it, how near. */
const pbRqRoom = (w, h) => ({ w, h, inks: new Uint8Array(w * h), owner: new Float32Array(w * h), across: new Float32Array(w * h), near: new Float32Array(w * h) });

/**
 * Draws the body into room.inks, and says where: [left, top, right, bottom].
 * @param {{ x: number, y: number, z: number, flanks: number[], belly: number }[]} curve  one per point of the form, from the collar back:
 *   where on the picture, how near the viewer (larger: nearer), where across the body its flanks show (-1..1; positive: the side of the
 *   curve's normal), how far round the body from the viewer its belly is (radians, to the same side)
 */
function pbRqDrawBody(room, curve, form = PB_RQ_NORMAL) {
  const { points, finHeight, jointInk, trunkInk } = form;
  const { w, h, inks, owner, across, near } = room, last = curve.length - 1, PAD = 10;
  let left = w, top = h, right = 0, bottom = 0;
  curve.forEach((p, i) => {
    left = Math.min(left, p.x), right = Math.max(right, p.x), top = Math.min(top, p.y), bottom = Math.max(bottom, p.y);
    const a = curve[Math.max(0, i - 1)], b = curve[Math.min(last, i + 1)], l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    p.nx = -(b.y - a.y) / l, p.ny = (b.x - a.x) / l;
  });
  left = Math.max(1, Math.floor(left) - PAD), top = Math.max(1, Math.floor(top) - PAD);
  right = Math.min(w - 2, Math.ceil(right) + PAD), bottom = Math.min(h - 2, Math.ceil(bottom) + PAD);
  for (let y = top - 1; y <= bottom + 1; y++) owner.fill(-1, y * w + left - 1, y * w + right + 2);

  // whose each pixel is: of one stretch the nearest point's, of two that cross the one's nearer the viewer
  for (let i = 0; i < last; i++) {
    const p = curve[i], q = curve[i + 1], dx = q.x - p.x, dy = q.y - p.y, l2 = dx * dx + dy * dy || 1e-6;
    const { part, s: into, r } = points[i], reach = part.isTail ? 7.5 : r + (part.fin || 0), isTrunk = !!part.rings;
    const x0 = Math.max(left, Math.floor(Math.min(p.x, q.x) - reach)), x1 = Math.min(right, Math.ceil(Math.max(p.x, q.x) + reach));
    const y0 = Math.max(top, Math.floor(Math.min(p.y, q.y) - reach)), y1 = Math.min(bottom, Math.ceil(Math.max(p.y, q.y) + reach));
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        const along = ((x - p.x) * dx + (y - p.y) * dy) / l2;
        if (isTrunk ? along < -4 || along > 5 : along < -0.3 || along > 1.3) continue; // joints and tail fin: only straight out from the body
        const t = along < 0 ? 0 : along > 1 ? 1 : along, ox = x - p.x - dx * t, oy = y - p.y - dy * t, d = Math.sqrt(ox * ox + oy * oy);
        if (d > reach) continue;
        const at = y * w + x, own = i + t, z = p.z + (q.z - p.z) * t;
        if (owner[at] >= 0 && (Math.abs(owner[at] - own) * PB_RQ_STEP < PB_RQ_FOLD ? Math.abs(across[at]) <= d : near[at] >= z)) continue;
        const s = into + t * PB_RQ_STEP, u = ox * p.nx + oy * p.ny >= 0 ? d : -d;
        if (part.isTail ? !pbRqTailInk(s, u, 1) : d > (part.fin ? r + finHeight(part, s) : r)) continue;
        owner[at] = own, across[at] = u, near[at] = z;
      }
  }

  for (let y = top; y <= bottom; y++)
    for (let x = left; x <= right; x++) {
      const at = y * w + x, own = owner[at], i = Math.floor(own), { part, s: into, r } = points[Math.max(0, i)];
      let isLine = false;
      for (let n = 0; n < 4; n++) {
        const o = at + (n === 0 ? 1 : n === 1 ? -1 : n === 2 ? w : -w), other = owner[o];
        if (other < 0) continue;
        // black: round the body, where a nearer stretch passes over this one, at the ends of the joints
        if (own < 0 || (Math.abs(other - own) * PB_RQ_STEP > PB_RQ_FOLD ? near[o] > near[at] : part.rings && points[Math.floor(other)].part !== part)) isLine = true;
      }
      if (isLine) inks[at] = PB_RQ_INK.line;
      if (isLine || own < 0) continue;
      const { nx, ny } = curve[i], facing = nx * PB_RQ_LIGHT.x + ny * PB_RQ_LIGHT.y, lit = facing >= 0 ? 1 : -1;
      const s = into + (own - i) * PB_RQ_STEP, u = across[at];
      if (part.isTail) inks[at] = pbRqTailInk(s, u, lit);
      else inks[at] = (part.fin ? jointInk : trunkInk)(part, s, u, r, lit, Math.abs(facing), curve[i]);
    }
  return [left - 1, top - 1, right + 1, bottom + 1];
}
