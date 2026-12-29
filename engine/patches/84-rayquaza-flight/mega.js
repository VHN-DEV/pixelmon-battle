// Engine patch 84-rayquaza-flight: the body of Mega Rayquaza (0384-0001). It moves as the other form's (flight.js) and is drawn the same way
// (body.js), but it is longer, black below, its joints have four gold-edged fins each that sweep back, and its tail is black before a long green spike.
// Golden strands stream from its horns and its jaws, those of the jaws hung with rings, and two folded ribbons from the root of the spike.

// From the collar to the tail, as in PB_RQ_PARTS, but fin: how high the fins of a joint stand, sweep: how far
// beyond it their points reach, rings: the middle of each gem on its flanks.
var PB_RQ_MEGA_PARTS = [
  { len: 30, r: [4.4, 4.8, 4.3], rings: [10, 19] },
  { len: 10, r: [4.4, 4.5, 4.3], fin: 9, sweep: 6 },
  { len: 24, r: [4.1, 4.5, 4], rings: [8, 16] },
  { len: 9, r: [4.1, 4.2, 4], fin: 8.2, sweep: 5.5 },
  { len: 19, r: [3.6, 4, 3.5], rings: [6, 13] },
  { len: 9, r: [3.5, 3.6, 3.4], fin: 7.4, sweep: 5 },
  { len: 13, r: [2.9, 2.8, 2.6], rings: [4, 9], isBlack: true },
  { len: 20, r: [3, 2, 0], rings: [], isSpike: true },
];
var PB_RQ_MEGA_FINS = [-2.35, -0.8, 0.8, 2.35]; // radians from the belly round to each fin of a joint
var PB_RQ_MEGA_BELLY = 1.9; // radians: how far the black of the belly reaches up each flank

function pbRqMegaJointInk(part, s, u, r, lit, toLight) {
  const off = Math.abs(u / r - 0.3 * toLight * lit), INK = PB_RQ_INK;
  return off < 0.3 ? INK.light : off < 0.85 ? INK.mid : INK.dark;
}

function pbRqMegaTrunkInk(part, s, u, r, lit, toLight, { belly }) {
  const v = Math.max(-1, Math.min(1, u / r)), INK = PB_RQ_INK, round = Math.asin(v) - belly, fromBelly = Math.abs(Math.atan2(Math.sin(round), Math.cos(round)));
  const off = Math.abs(v - 0.3 * toLight * lit), f = s / part.len, down = (PB_RQ_MEGA_BELLY - fromBelly) * r; // px below the green
  if (!part.isSpike) {
    for (const gem of part.rings) {
      const from = Math.hypot(s - gem, down - 2.2);
      if (from < (part.isBlack ? 1.5 : 1.9)) return s < gem && down < 2.4 ? INK.cream : down > 3 ? INK.red : INK.salmon;
      if (from < 2.8 && down > -0.6) return INK.grey; // (each in black skin of its own, a little up into the green)
    }
    if (part.isBlack || down > 0 || s < 1.4 || part.len - s < 1.4) return INK.grey;
  }
  if (off < 0.16 && f > 0.25 && f < 0.7 && r > 3.2) return INK.glint;
  return off < 0.32 ? INK.light : off < 0.78 ? INK.mid : INK.dark;
}

/** The fins of its joints: each a blade that rises from the joint and sweeps back beyond it, gold along its front. */
function pbRqDrawFins(put, curve) {
  const { points } = PB_RQ_MEGA, INK = PB_RQ_INK, blades = [];
  points.forEach(({ part, s: into }, first) => {
    if (!part.fin || into >= PB_RQ_STEP) return;
    for (const angle of PB_RQ_MEGA_FINS) {
      const at = (s, out) => {
        const i = Math.min(curve.length - 1, first + Math.round(s)), { x, y, z, nx, ny, belly } = curve[i], over = out + points[Math.min(i, first + part.len - 1)].r;
        return { x: x + nx * Math.sin(belly + angle) * over, y: y + ny * Math.sin(belly + angle) * over, z: z + Math.cos(belly + angle) * over };
      };
      const root = at(0.5, -1), shoulder = at(part.len * 0.5, part.fin * 0.62), tip = at(part.len + part.sweep, part.fin);
      blades.push({ edges: [root, shoulder, tip, at(part.len, part.fin * 0.35), at(part.len - 1, -1)], z: (root.z + tip.z) / 2, isLit: (shoulder.x - root.x) * PB_RQ_LIGHT.x + (shoulder.y - root.y) * PB_RQ_LIGHT.y > 0 });
    }
  });
  blades.sort((a, b) => a.z - b.z);
  for (const { edges, z, isLit } of blades) {
    const xs = edges.map(({ x }) => x), ys = edges.map(({ y }) => y);
    const from = (x, y, a, b) => {
      const dx = b.x - a.x, dy = b.y - a.y, t = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1)));
      return Math.sqrt((x - a.x - dx * t) ** 2 + (y - a.y - dy * t) ** 2);
    };
    for (let y = Math.floor(Math.min(...ys)) - 1; y <= Math.max(...ys) + 1; y++)
      for (let x = Math.floor(Math.min(...xs)) - 1; x <= Math.max(...xs) + 1; x++) {
        const front = Math.min(from(x, y, edges[0], edges[1]), from(x, y, edges[1], edges[2]));
        let isIn = false, rim = front;
        edges.forEach((a, i) => {
          const b = edges[(i + 1) % edges.length];
          if (a.y > y !== b.y > y && x < a.x + ((b.x - a.x) * (y - a.y)) / (b.y - a.y)) isIn = !isIn;
          if (i > 1 && i < 4) rim = Math.min(rim, from(x, y, a, b)); // (no line where it grows out of the joint)
        });
        if (front < 0.62) put(x, y, z, isLit ? INK.yellow : INK.gold);
        else if (isIn) put(x, y, z, isLit ? (front < 2.2 ? INK.light : INK.mid) : front < 2.2 ? INK.mid : INK.dark);
        else if (rim < 1.1) put(x, y, z, INK.line);
      }
  }
}

var PB_RQ_MEGA = { points: pbRqPoints(PB_RQ_MEGA_PARTS), finHeight: () => 0, jointInk: pbRqMegaJointInk, trunkInk: pbRqMegaTrunkInk };
PB_RQ_MEGA.ways = [{ ...PB_RQ_WAITS, reach: 18 }, { ...PB_RQ_FLIES, reach: 32 }];
PB_RQ_MEGA.along = pbRqAlong(PB_RQ_MEGA.points, PB_RQ_MEGA.ways);
/** What its head does in each frame of a pose whose sheet is not shown: -1 it draws back, its neck up; 1 it lunges at the foe, its jaws open. */
PB_RQ_MEGA.blows = { Attack: [0, -1, -1, 1, 1, 1, 1, 1, 0, 0], Hurt: [-1, -1] };
/** ... and how high it leaps, px: as its sheet has it. */
PB_RQ_MEGA.leaps = { Hop: [0, 7, 13, 17, 18, 20, 22, 18, 12, 0], Double: Array(16).fill(0) };

// ---------- the strands ----------

/**
 * How each kind of strand moves, as PB_RQ_WAITS and PB_RQ_FLIES, s counted from the collar like the body's. from: where it begins; len;
 * lift, out: px its root is above the collar and to its own side; early: how much sooner than the body it swings; apart: and than the
 * middle of its pair; spread: radians it leans away from the other of them;
 * bend: how much it bends for each px of it, the body 1.
 */
const pbRqStrand = (kind, ...ways) => ({ ...kind, ways, along: Array.from({ length: kind.len }, (_, i) => pbRqBends(ways, kind.from + i * (kind.bend || 1))) });
var PB_RQ_SPIKE = PB_RQ_MEGA.points.findIndex(({ part }) => part.isSpike);
PB_RQ_MEGA.strands = {
  // up from the horns, then back over its neck
  horn: pbRqStrand(
    { from: -30, len: 82, lift: 14, out: 6, early: 0.9, apart: 0.35, spread: (s) => 0.9 - 1.1 * pbRqEase(s, -30, 14) },
    { wave: 58, aside: (s) => 10 + 34 * pbRqEase(s, -30, 20), climbs: (s) => 8 + 14 * pbRqEase(s, -30, 10), bows: (s) => 74 * (1 - pbRqEase(s, -26, -8)) - 34 * pbRqEase(s, -16, 8) },
    { wave: 66, aside: (s) => 12 + 26 * pbRqEase(s, -30, 20), climbs: (s) => 8 + 14 * pbRqEase(s, -30, 10), bows: (s) => 34 * (1 - pbRqEase(s, -30, -8)) },
  ),
  // from the corners of its jaws in a wide bow round both flanks
  jaw: pbRqStrand(
    { from: -36, len: 126, lift: -3, out: 9, early: 0.5, apart: 0.35, spread: (s) => 0.8 - 0.8 * pbRqEase(s, -20, 80) },
    { ...PB_RQ_WAITS, aside: (s) => PB_RQ_WAITS.aside(s) * 0.7, bows: (s) => (s < 0 ? 6 : PB_RQ_WAITS.bows(s) * 0.5) },
    { ...PB_RQ_FLIES, aside: (s) => PB_RQ_FLIES.aside(s) * 0.8 },
  ),
  // the ribbons: out to both sides of the spike, then on where it points: they swing as the body does there, but bend far less
  tail: pbRqStrand({ from: PB_RQ_SPIKE + 8, len: 62, bend: 0.35, early: 0, apart: 0, spread: (s) => 1.15 - 0.95 * pbRqEase(s, PB_RQ_SPIKE + 8, PB_RQ_SPIKE + 18) }, ...PB_RQ_MEGA.ways),
};
/** The colours along a golden strand, over and over; as it shines they run along it. */
var PB_RQ_GOLD = [['gleam', 5], ['cream', 9], ['gleam', 7], ['amber', 5]].flatMap(([ink, px]) => Array(px).fill(PB_RQ_INK[ink]));
var PB_RQ_GLOWS = 32, PB_RQ_HOLE = 64; // added to an ink: this pixel shines during a move (pbRqRender); instead of one: here a ring is open, no halo fills it
var PB_RQ_DULL = { [PB_RQ_INK.gleam]: PB_RQ_INK.cream, [PB_RQ_INK.amber]: PB_RQ_INK.tan }; // what those colours are while it does not
var PB_RQ_RINGS = { pairs: 4, first: 20, last: 16, apart: 7 }; // along each strand of its jaws, in px as it is seen: the first pair from its root, the last from its end, the two of a pair
var PB_RQ_FOLDS = {
  '-1': [[0, 0], [8, 3], [22, 3], [27, -2.5], [41, -2.5], [46, 2], [61, 0]],
  1: [[0, 0], [7, 2.5], [14, 2.5], [19, -2.5], [34, -2.5], [39, 2.5], [50, 2.5], [61, 0]],
}; // where the ribbon of each side is folded: px along it, px outwards
/** Where the strands begin on a front: the marks of its frame three further on in the sheet, left and right of each pair. */
const pbRqRoots = ({ offs, shad }, row, frame, place) =>
  [['horn', -1, 'head'], ['horn', 1, 'center'], ['jaw', -1, 'lh'], ['jaw', 1, 'rh']].map(([kind, side, name]) => {
    const { x, y } = offs[row][frame + 3][name], { centroid } = shad[row][frame + 3], [dx, dy] = place(x - centroid.x, y - centroid.y);
    return { kind, side, dx, dy };
  });

/**
 * Draws the fins and all six strands into room.inks, behind the body where that is nearer the viewer.
 * @param {number[]} box  what pbRqDrawBody drew in; the same is returned for all of it
 */
function pbRqDrawStrands({ w, h, inks, owner, near }, box, roots, curve, headingAt, flyingAt, phase, waves, flow = 0) {
  const { strands } = PB_RQ_MEGA, spike = curve[PB_RQ_SPIKE], collar = headingAt(-1), drawn = [...box];
  const put = (x, y, depth, ink) => {
    const at = y * w + x;
    if (x < 4 || y < 4 || x > w - 5 || y > h - 5 || (ink === PB_RQ_HOLE && inks[at])) return;
    if (x >= box[0] && x <= box[2] && y >= box[1] && y <= box[3] && owner[at] >= 0 && near[at] > depth) return;
    inks[at] = ink;
    drawn[0] = Math.min(drawn[0], x), drawn[1] = Math.min(drawn[1], y), drawn[2] = Math.max(drawn[2], x), drawn[3] = Math.max(drawn[3], y);
  };
  pbRqDrawFins(put, curve);
  const pathOf = ({ kind, side }, x, y) => pbRqCurve(x, y, (s) => headingAt(s) - side * strands[kind].spread(s), flyingAt, phase + strands[kind].early + side * strands[kind].apart, waves, strands[kind]);
  for (const side of [-1, 1]) pbRqDrawRibbon(put, pathOf({ kind: 'tail', side }, spike.x, spike.y), spike.z - 4, side);
  for (const root of roots) {
    const { from, out, lift } = strands[root.kind], z = (Math.sin(collar) * -from + root.side * out * Math.cos(collar)) * PB_RQ_VIEW.up + lift * PB_RQ_VIEW.flat;
    pbRqDrawStrand(put, pathOf(root, w / 2 + root.dx, h / 2 + root.dy), z, root.kind === 'jaw', Math.floor(flow));
  }
  return drawn;
}

/** A ribbon of its tail: flat, of one width, folded at sharp angles, its last stretch running out in a point; it shines as the strands do. */
function pbRqDrawRibbon(put, path, z, side) {
  const INK = PB_RQ_INK, folds = PB_RQ_FOLDS[side].map(([i, out]) => {
    const p = path[i], a = path[Math.max(0, i - 2)], b = path[Math.min(path.length - 1, i + 2)], l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    return { x: p.x - (side * out * (b.y - a.y)) / l, y: p.y + (side * out * (b.x - a.x)) / l, z: z + p.z };
  });
  folds.slice(1).forEach((q, i) => {
    const p = folds[i], dx = q.x - p.x, dy = q.y - p.y, l = Math.hypot(dx, dy) || 1, lit = dx * PB_RQ_LIGHT.y - dy * PB_RQ_LIGHT.x >= 0 ? 1 : -1, isLast = i === folds.length - 2;
    for (let y = Math.floor(Math.min(p.y, q.y)) - 2; y <= Math.max(p.y, q.y) + 2; y++)
      for (let x = Math.floor(Math.min(p.x, q.x)) - 2; x <= Math.max(p.x, q.x) + 2; x++) {
        const t = Math.max(0, Math.min(1, ((x - p.x) * dx + (y - p.y) * dy) / (l * l))), ox = x - p.x - dx * t, oy = y - p.y - dy * t;
        if (Math.hypot(ox, oy) <= (isLast ? 1.7 - 1.2 * t : 1.7)) put(x, y, p.z + (q.z - p.z) * t, PB_RQ_GLOWS | ((oy * dx - ox * dy) * lit < -0.6 * l ? INK.amber : INK.cream));
      }
  });
}

/** Where on a strand of its jaws the rings are: evenly along it as it is seen, so that no view crowds them into a chain. */
function pbRqRingsOn(path) {
  const until = [0]; // px seen up to each point
  path.forEach((p, i) => i && until.push(until[i - 1] + Math.hypot(p.x - path[i - 1].x, p.y - path[i - 1].y)));
  const { pairs, first, last, apart } = PB_RQ_RINGS, step = (until[until.length - 1] - first - last) / (pairs - 1);
  return Array.from({ length: pairs * 2 }, (_, n) => {
    const at = first + (n >> 1) * step + (n % 2 ? apart / 2 : -apart / 2), i = until.findIndex((seen) => seen >= at);
    return path[i < 0 ? path.length - 1 : i];
  });
}

/** A golden strand: from a horn's tip, to a drop; or from a jaw, hung with rings, to a green fin. */
function pbRqDrawStrand(put, path, z, isJaw, flow) {
  const dots = [], INK = PB_RQ_INK;
  path.forEach((p, i) => {
    const x = Math.round(p.x), y = Math.round(p.y), last = dots[dots.length - 1], before = dots[dots.length - 2];
    if (last && last.x === x && last.y === y) return;
    if (before && Math.abs(before.x - x) < 2 && Math.abs(before.y - y) < 2) dots.pop(); // (no corners: a clean line of pixels)
    dots.push({ x, y, i, z: z + p.z });
  });
  const tip = dots[dots.length - 1], rings = [];
  if (isJaw) rings.push(...pbRqRingsOn(path).map((p) => ({ x: Math.round(p.x), y: Math.round(p.y), z: z + p.z })));
  dots.forEach(({ x, y, i, z: depth }, n) => {
    if (rings.some((ring) => Math.hypot(ring.x - x, ring.y - y) < 3)) return; // (a ring is open)
    const next = dots[n + 1] || dots[n - 1], isLevel = Math.abs(next.x - x) >= Math.abs(next.y - y), ink = PB_RQ_GOLD[(i + (PB_RQ_GOLD.length - 1) * flow) % PB_RQ_GOLD.length];
    put(x + !isLevel, y + isLevel, depth, PB_RQ_GLOWS | (ink === INK.cream ? INK.gleam : ink));
    put(x, y, depth, PB_RQ_GLOWS | ink);
  });

  // what is on it, each drawn round a dot: s px on along the strand's end, u px across
  const from = dots[Math.max(0, dots.length - 8)], l = Math.hypot(tip.x - from.x, tip.y - from.y) || 1, ax = (tip.x - from.x) / l, ay = (tip.y - from.y) / l;
  const stamp = (at, size, inkAt) => {
    for (let dy = -size; dy <= size; dy++)
      for (let dx = -size; dx <= size; dx++) {
        const ink = inkAt(dx, dy, dx * ax + dy * ay, dy * ax - dx * ay);
        if (ink) put(at.x + dx, at.y + dy, at.z, ink);
      }
  };
  const gold = (dx, dy) => PB_RQ_GLOWS | (dx + dy < -1 ? INK.cream : dx + dy > 2 ? INK.amber : INK.gleam);
  for (const ring of rings) stamp(ring, 4, (dx, dy) => (Math.hypot(dx, dy) < 2.3 ? PB_RQ_HOLE : Math.hypot(dx, dy) < 3.7 && gold(dx, dy)));
  if (!isJaw) {
    stamp(dots[0], 3, (dx, dy) => Math.abs(dx) + Math.abs(dy) <= 3 && gold(dx, dy));
    stamp(tip, 7, (dx, dy, s, u) => (Math.hypot(s, u) < 2.9 || (s > 0 && s < 6.5 && Math.abs(u) < 2.2 - s * 0.3)) && gold(dx, dy));
    return;
  }
  const lit = ax * PB_RQ_LIGHT.y - ay * PB_RQ_LIGHT.x >= 0 ? 1 : -1, finAt = (s, u) => pbRqStrandFinInk(s - 1, u, lit);
  stamp(tip, 15, (dx, dy, s, u) => finAt(s, u) || ((finAt(s + ax, u - ay) || finAt(s - ax, u + ay) || finAt(s + ay, u + ax) || finAt(s - ay, u - ax)) && INK.line));
  stamp(tip, 2, (dx, dy) => Math.abs(dx) + Math.abs(dy) <= 2 && gold(dx, dy));
}

/** The fin that ends a strand of its jaws, s px from its root, u across: a swallow's tail, two long sharp lobes and a small tooth between them. */
function pbRqStrandFinInk(s, u, lit) {
  const a = Math.abs(u), INK = PB_RQ_INK, edge = 0.86 * s - a; // px in from its outer edge
  if (s < 0 || s > 11.5 || edge < 0) return 0;
  if (s > 7.2 && a < 1.3 + (s - 7.2) * 2) return a < 0.8 && s < 10 ? INK.mid : 0;
  return edge < 1.2 && u * lit > 0 ? INK.light : a < 1.2 && s < 6 ? INK.dark : INK.mid;
}

// ---------- the arms ----------

/**
 * Its arms as it waits and as it flies, in px from its collar, by direction from Down to Up: shoulder, elbow, wrist and tip of the middle claw.
 * isNear: over its front, not under it; isOther: the other one of a pair seen from the front or behind, which swings the other way round.
 */
var PB_RQ_MEGA_ARMS = [
  [
    [{ joints: [[-6, -4], [-16, -3], [-20, 5], [-18, 12]] }, { joints: [[4, -4], [14, -3], [18, 5], [16, 12]], isOther: true }],
    [{ joints: [[1, -5], [-8, -1], [-7, 8], [-3, 14]], isNear: true }],
    [{ joints: [[4, 1], [0, 9], [7, 15], [13, 17]], isNear: true }, { joints: [[9, 2], [9, 7], [15, 9], [19, 9]] }],
    [{ joints: [[9, -3], [10, 5], [16, 12], [21, 15]], isNear: true }],
    [{ joints: [[-8, -10], [-16, -5], [-21, 2], [-21, 9]] }, { joints: [[6, -10], [14, -5], [19, 2], [19, 9]], isOther: true }],
  ],
  [
    [{ joints: [[-7, 11], [-16, 7], [-25, 11], [-29, 17]] }, { joints: [[5, 11], [14, 7], [23, 11], [27, 17]], isOther: true }],
    [{ joints: [[4, 2], [-4, 8], [-1, 17], [2, 23]], isNear: true }, { joints: [[10, -6], [17, -12], [30, -13], [37, -8]] }],
    [{ joints: [[5, 2], [1, 10], [9, 16], [15, 18]], isNear: true }, { joints: [[10, 2], [9, 8], [16, 11], [21, 12]] }],
    [{ joints: [[7, -3], [13, 4], [22, 1], [27, -3]], isNear: true }, { joints: [[0, -10], [-9, -15], [-9, -24], [-6, -29]] }],
    [{ joints: [[-9, -7], [-17, -2], [-26, -6], [-30, -11]] }, { joints: [[5, -7], [13, -2], [22, -6], [26, -11]], isOther: true }],
  ],
];
/** Radians each part of an arm swings round the joint before it, and how much later than the body's wave; `apart`: the second arm than the first. */
var PB_RQ_SWINGS = [[0.13, 0.5], [0.17, 1.3], [0.2, 2.1]], PB_RQ_SWINGS_APART = 0.5, PB_RQ_CLAWS_AT = 0.5; // (the last: how far a lunge throws them at the foe)

/** Its arms at one moment: as in PB_RQ_MEGA_ARMS, and `hand`: where the wrist is at rest. lunge: as pbRqFrontAt's. */
function pbRqArms(row, frame, phase, waves, lunge = 0) {
  const flip = row > 4 ? -1 : 1;
  return PB_RQ_MEGA_ARMS[frame ? 1 : 0][row > 4 ? 8 - row : row].map(({ joints, isNear, isOther }, i) => {
    const now = [joints[0]];
    let turn = PB_RQ_CLAWS_AT * lunge * (isOther ? 1 : -1) * (row === 4 ? -1 : 1);
    PB_RQ_SWINGS.forEach(([by, late], part) => {
      turn += (isOther ? -by : by) * waves * Math.sin(phase - late - i * PB_RQ_SWINGS_APART);
      const [x, y] = now[part], dx = joints[part + 1][0] - joints[part][0], dy = joints[part + 1][1] - joints[part][1];
      now.push([x + dx * Math.cos(turn) - dy * Math.sin(turn), y + dx * Math.sin(turn) + dy * Math.cos(turn)]);
    });
    return { isNear, hand: [joints[2][0] * flip, joints[2][1]], joints: now.map(([x, y]) => [x * flip, y]) };
  });
}

/** Draws a long thin arm, a black line round it: put(x, y, ink). */
function pbRqDrawArm([shoulder, elbow, wrist, claw], put) {
  const INK = PB_RQ_INK, WIDE = 512, arm = new Map(), palm = [wrist[0] + (claw[0] - wrist[0]) * 0.4, wrist[1] + (claw[1] - wrist[1]) * 0.4];
  const stroke = ([ax, ay], [bx, by], from, to, inkAt) => {
    const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1;
    for (let y = Math.floor(Math.min(ay, by) - 3); y <= Math.max(ay, by) + 3; y++)
      for (let x = Math.floor(Math.min(ax, bx) - 3); x <= Math.max(ax, bx) + 3; x++) {
        const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l2)), ox = x - ax - dx * t, oy = y - ay - dy * t, r = from + (to - from) * t;
        if (ox * ox + oy * oy <= r * r) arm.set(y * WIDE + x, inkAt(t, ox * PB_RQ_LIGHT.x + oy * PB_RQ_LIGHT.y));
      }
  };
  const skin = (t, lit) => (lit > 0.6 ? INK.light : lit > -0.8 ? INK.mid : INK.dark), white = (t) => (t > 0.75 ? INK.ice : INK.white);
  for (const [cos, sin, long] of [[0.74, -0.67, 0.92], [0.74, 0.67, 0.92], [1, 0, 1]]) {
    const dx = (claw[0] - palm[0]) * long, dy = (claw[1] - palm[1]) * long;
    stroke(palm, [palm[0] + dx * cos - dy * sin, palm[1] + dx * sin + dy * cos], 0.75, 0.5, white);
  }
  stroke(shoulder, elbow, 1.4, 1.2, skin);
  stroke(elbow, wrist, 1.3, 2, skin);
  stroke(palm, palm, 2.4, 2.4, skin);
  const at = (key) => [((key + WIDE / 2) & (WIDE - 1)) - WIDE / 2, Math.floor((key + WIDE / 2) / WIDE)];
  for (const key of arm.keys()) for (const by of [1, -1, WIDE, -WIDE]) if (!arm.has(key + by)) put(...at(key + by), INK.line);
  for (const [key, ink] of arm) put(...at(key), ink);
}
