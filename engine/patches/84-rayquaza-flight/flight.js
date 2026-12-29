// Engine patch 84-rayquaza-flight: how Rayquaza holds itself in the air. In the anime its long body never lies still: the head leads, and
// waves run from the collar to the tail; it flies stretched out, head, neck and body in one line, and waits with its neck up and the body
// hanging below, swaying. Its sheets have it coiled up in a lump instead whenever it is between two blows, and stiff as it breathes fire or
// a beam. There a battle draws it so:
//   front  head, neck, collar and arms are the artists' own, from the sheet Front (tools/sprites/rayquaza-flight.js cuts them out, and draws
//          the feathers of the Mega form's jaws; its arms are drawn live, mega.js);
//   body   drawn live (body.js) along a curve that follows what the head did a moment before, so that it swings round behind as it turns.
// Its blows and leaps are drawn live too, so that it does not turn into another shape as it strikes. The cries, stretched up to the sky, stay
// the artists' own.

const PB_RQ_DEG = Math.PI / 180;
const pbRqEase = (s, from, to) => {
  const t = Math.max(0, Math.min(1, (s - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

/**
 * The two ways it holds itself. ticks, wave: how long a wave takes, and is (px of body); reach, rise: where the collar is, px ahead of the
 * body's middle and above it; sway, nod: px the collar and the head swing; aside, climbs, bows: degrees the body swings to the side and
 * up and down s px behind the collar, and how it slopes there without that.
 */
var PB_RQ_WAITS = { frame: 0, ticks: 112, wave: 96, reach: 14, rise: 14, sway: 1.4, nod: 1.2, aside: (s) => 12 + 50 * pbRqEase(s, 0, 40), climbs: () => 12, bows: (s) => 34 * pbRqEase(s, 55, 110) - 72 * (1 - pbRqEase(s, 6, 46)) };
var PB_RQ_FLIES = { frame: 1, ticks: 80, wave: 88, reach: 28, rise: 0, sway: 2, nod: 0, aside: (s) => 22 + 32 * pbRqEase(s, 0, 70), climbs: (s) => 10 + 12 * pbRqEase(s, 0, 70), bows: () => 0 };
var PB_RQ_VIEW = { flat: 0.8, up: 0.6 }; // how a px along the ground, and one of height, shows down the picture
var PB_RQ_LUNGE = { back: 16, down: 14, bow: 9, body: 110 }; // px a blow draws the collar back, throws it down at the foe, and bends the neck down; how much of the body gives way to that
var PB_RQ_LIFT = 24; // px the body's middle is above the shadow, as in the sheets of the coil

/** The numbers of both ways, [waiting, flying], s px behind the collar. */
const pbRqBends = (ways, s) => ({ s, ways: ways.map((way) => ({ aside: way.aside(s) * PB_RQ_DEG, climbs: way.climbs(s) * PB_RQ_DEG, bows: way.bows(s) * PB_RQ_DEG })) });
/** Those of each point of a body; joints and tail fin hardly bend, so theirs are their middle's. */
const pbRqAlong = (points, ways) =>
  points.map(({ part, s: into }, i) => {
    const at = i * PB_RQ_STEP, middle = at - into + (part.isTail ? 3 : part.len / 2);
    return pbRqBends(ways, part.rings ? at : middle * 0.8 + at * 0.2);
  });
const pbRqMix = (way, key, m) => way[0][key] + (way[1][key] - way[0][key]) * m;
PB_RQ_NORMAL.ways = [PB_RQ_WAITS, PB_RQ_FLIES];
PB_RQ_NORMAL.along = pbRqAlong(PB_RQ_NORMAL.points, PB_RQ_NORMAL.ways);

/**
 * The curve of the body behind a collar at (x, y).
 * @param {(s: number) => number} headingAt  which way the body runs s px behind the collar, radians on the ground (0: right, PI / 2: down)
 * @param {(s: number) => number} flyingAt  how far it is stretched out there: 0 waiting, 1 flying
 * @param {number} phase  of the wave, radians
 * @param {number} waves  how high the waves go: 1 as they are, 0 none
 * @param {{ ways: object[], along: object[] }} form  whose body it is
 * @param {number} flat  how a px along the ground shows down the picture, where not as in PB_RQ_VIEW
 */
function pbRqCurve(x, y, headingAt, flyingAt, phase, waves = 1, form = PB_RQ_NORMAL, flat = PB_RQ_VIEW.flat) {
  const curve = [], { up } = PB_RQ_VIEW;
  let gx = 0, gy = 0, gz = 0; // on the ground, and above it
  for (const { s, ways } of form.along) {
    const m = flyingAt(s), wave = (2 * Math.PI * s) / pbRqMix(form.ways, 'wave', m) - phase;
    const way = headingAt(s) + waves * pbRqMix(ways, 'aside', m) * Math.sin(wave), climb = pbRqMix(ways, 'bows', m) + waves * pbRqMix(ways, 'climbs', m) * Math.cos(wave);
    const level = Math.cos(climb), dx = -Math.cos(way) * level, dy = -Math.sin(way) * level, dz = Math.sin(climb);
    // the flanks: across the body, a little towards its back; those turned to the viewer show
    const sy = dy * flat - dz * up, l = Math.hypot(dx, sy) || 1, ax = Math.sin(way), ay = -Math.cos(way), flanks = [];
    for (const side of [1, -1]) {
      const fx = 0.9 * side * ax + 0.43 * ay * dz, fy = 0.9 * side * ay - 0.43 * ax * dz, fz = 0.43 * level;
      if (fy * up + fz * flat > 0.12) flanks.push((-sy * fx + dx * (fy * flat - fz * up)) / l);
    }
    // the belly, seen a little more from the side than the rest, as the artists do
    const bx = -Math.cos(way) * dz, by = -Math.sin(way) * dz, belly = Math.atan2((-sy * bx + dx * (by * 0.5 + level * 0.87)) / l, by * 0.87 - level * 0.5);
    curve.push({ x: x + gx, y: y + gy * flat - gz * up, z: gy * up + gz * flat, flanks, belly });
    gx += dx * PB_RQ_STEP, gy += dy * PB_RQ_STEP, gz += dz * PB_RQ_STEP;
  }
  return curve;
}

const pbRqRowHeading = (row) => (90 - 45 * row) * PB_RQ_DEG;
const pbRqTurn = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

/**
 * Where the collar is and how the neck bends, at one moment.
 * @param {number} row  of the front's drawing: its direction as in the sheets
 * @param {number} heading  the way it really looks, between two rows
 * @param {number} breath  0 to 1: how far a breath has thrown it back, until its mouth is where the artists' is as it breathes; below 0: out
 * @param {boolean} isOpen  whether its mouth is
 * @param {number} lunge  -1 to 1: how far it has drawn its head back for a blow, or thrown it at the foe
 * @returns {{ frame: number, cx: number, cy: number, place: (x: number, y: number) => [number, number], thrown: [number, number] }} frame: which front; cx, cy: the
 *   collar from the body's middle; place: where a pixel of the front goes, from there too; thrown: px the lunge has moved the collar
 */
function pbRqFrontAt(row, heading, m, phase, breath = 0, isOpen = false, { ways } = PB_RQ_NORMAL, lunge = 0) {
  const way = ways[+(isOpen || lunge > 0.25 || (m > 0.5 && lunge > -0.25))], ahead = [Math.cos(heading), Math.sin(heading)], swing = pbRqMix(ways, 'sway', m) * Math.sin(phase + 0.9);
  // (a blow lands where the artists' does, close before it: stretched out as in flight the mouth would be past the foe)
  const reach = pbRqMix(ways, 'reach', m) * (1 - breath), back = PB_RQ_LUNGE.back * Math.min(0, lunge) - reach * Math.max(0, lunge);
  const thrown = [ahead[0] * back, ahead[1] * back * 0.85 + PB_RQ_LUNGE.down * lunge], cx = Math.round(ahead[0] * reach - ahead[1] * swing + thrown[0]);
  const cy = Math.round((ahead[1] * reach + ahead[0] * swing) * 0.85 - pbRqMix(ways, 'rise', m) + thrown[1]);
  // The neck bends by whole rows (raised, or flying straight up or down the picture) or whole columns, so that no pixel is lost.
  // Flying, it bends towards the way it really looks too.
  const drawn = pbRqRowHeading(row), dirX = Math.cos(drawn), dirY = Math.sin(drawn), isRaised = way === ways[0], byRows = isRaised || Math.abs(dirY) > 0.9;
  const aside = isRaised ? 0 : 20 * Math.sin(pbRqTurn(drawn, heading)), most = way.nod * Math.sin(1.7 - phase) + (byRows ? aside * -Math.sign(dirY) : aside * Math.sign(dirX) + PB_RQ_LUNGE.bow * Math.max(0, lunge));
  const place = (x, y) => {
    const out = isRaised ? -y : byRows ? y * dirY : x * dirX, bend = Math.round(Math.max(0, Math.min(1, (out - 6) / 30)) * most);
    return byRows ? [cx + x + bend, cy + y] : [cx + x, cy + y + bend];
  };
  return { frame: isOpen ? 2 : way.frame, cx, cy, place, thrown };
}

// ---------- live, in a battle ----------

/** The frames where it is drawn live, and how many rows on from the sheet's own the coil there is turned (null: the sheet itself is shown). */
var PB_RQ_COILS = {
  Idle: Array(10).fill(0),
  Coil: [0, 0, 0, 0],
  Walk: Array(12).fill(0),
  Charge: Array(10).fill(0),
  Rotate: [0, -1, -2, -3, -4, -5, -6, -7, 0],
  Swing: [0, -1, -2, -3, -4, -5, -6, -7, 0], // in the directions that face left the other way round
  Attack: Array(10).fill(0),
  QuickStrike: Array(11).fill(0),
  Hurt: [0, 0],
  Shoot: Array(11).fill(0),
  RearUp: [0, 0, 0, ...Array(10).fill(null)],
  Hop: Array(10).fill(0),
  Double: Array(16).fill(0),
  JawSnap: Array(10).fill(0),
  TailWhip: Array(9).fill(0),
  Roar: [0, 0, ...Array(9).fill(null)],
};
PB_RQ_COILS.SpAttack = PB_RQ_COILS.Rumble = PB_RQ_COILS.RearUp; // the same sheet
/** What its head does in each frame of a blow: -1 it draws back, its neck up; 1 it lunges at the foe, its jaws open. */
var PB_RQ_BLOWS = { Attack: [0, -1, -1, 1, 1, 1, 1, 1, 0, 0], QuickStrike: [0, -1, -1, 1, 1, 1, 1, 1, 0, 0, 0], Hurt: [-1, -1], JawSnap: [0, -1, -1, 1, 1, 0.5, 1, 0.5, 0, 0] };
var PB_RQ_BITES = { JawSnap: 4 }; // from this frame on its jaws are shut
/** ... and how high it leaps, px: as its sheets have it. */
var PB_RQ_LEAPS = { Hop: [0, 7, 13, 17, 18, 20, 22, 18, 12, 0], JawSnap: [0, 4, 4, 0, 0, 0, 0, 0, 0, 0] };
var PB_RQ_STRETCHED = new Set(['Shoot', 'Attack', 'QuickStrike', 'JawSnap', 'TailWhip', 'Dive', 'Ascend', 'Descend']); // even in one place
/** Poses of its basic attacks (basic-attacks.js) that no sheet has, as they are only ever drawn live: the pose that lends what else one needs, and the ticks of each frame. */
var PB_RQ_POSES = { JawSnap: ['Attack', [2, 4, 1, 4, 2, 2, 2, 2, 3, 3]], TailWhip: ['Swing', [5, 4, 3, 3, 3, 3, 3, 4, 5]] };
/**
 * TailWhip: it draws back a little, then turns once round, away from the viewer, so that its tail comes round after it past the viewer's
 * side and strikes the foe. back: degrees; from, until: ticks; trails: ticks the tail is behind the head; out: px its head goes out
 * meanwhile, so that the middle of its body stays where it stands.
 */
var PB_RQ_WHIP = { back: 30, from: 5, until: 25, trails: 2.5, out: 22 };
/** In these poses it comes down, or up, to the foe, so that a small one is not struck over its head: from and to which frame; what strikes, px above its shadow. */
var PB_RQ_MEETS = { JawSnap: { from: 3, to: 7, above: 15 }, TailWhip: { from: 2, to: 6, above: 24 } };
var PB_RQ_MOVES = { from: 0.6, until: 0.3 }; // px a tick: it flies stretched out from the one speed on, until it is slower than the other
var PB_RQ_ROOM = 336; // px: the picture it is drawn in, with room for the longest body and its strands on any side
var PB_RQ_RUNS = 3.6; // px of body a tick: how fast what the head does runs down to the tail; half a second in all, as in the anime
var PB_RQ_REMEMBERS = 50; // ticks of what the head did: enough for the longest body and what trails behind it
var PB_RQ_RIM = [26, 16, 24]; // the line the engine puts round every sprite as it loads it

function pbRqFrame(f) {
  const { animT } = f, frame = f.frameIndex();
  f.animT = animT; // (frameIndex may wind it back)
  return frame;
}

/** @returns {number | null} the row of the front its sheet's frame stands for, where it is drawn live */
function pbRqRow(f) {
  const turned = PB_RQ_COILS[f.anim]?.[pbRqFrame(f)] ?? null;
  if (turned === null) return null;
  return (f.dir + (f.anim === 'Swing' && f.dir > 4 ? -turned : turned) + 8) % 8;
}

/** The form whose body it has: mega.js has the Mega one's. */
const pbRqForm = (f) => (f.sp.dex === '0384-0001' ? PB_RQ_MEGA : PB_RQ_NORMAL);

/** How far up it goes to meet the foe with a basic attack, px of its sheets (below 0: down). */
function pbRqMeets({ y, z, sy, scale, opp }, { above }) {
  return Math.max(-24, Math.min(20, (y - z - opp.y + opp.z + opp.bodyH / 2) / (sy * scale) - above));
}

/** How far it has turned so many ticks into TailWhip, radians, for a foe on its right. */
function pbRqWhipped(ticks) {
  const { back, from, until } = PB_RQ_WHIP;
  return (back * pbRqEase(ticks, 0, from) - (360 + back) * pbRqEase(ticks, from, until)) * PB_RQ_DEG;
}
/** ... and how far its head is out then, 0 to 1. */
const pbRqWhipOut = (ticks) => pbRqEase(ticks, PB_RQ_WHIP.from, 13) * (1 - pbRqEase(ticks, 18, PB_RQ_WHIP.until));

/** A tick of TailWhip: its whole body turns with its head, the tail a moment behind. */
function pbRqWhips(f, now, looks) {
  const { animT } = f, { ways, along } = pbRqForm(f), [heading] = now.past[0];
  if (animT < 1 || !now.whip) now.whip = { from: heading + pbRqTurn(heading, looks), side: Math.cos(looks) < 0 ? -1 : 1 };
  const { from, side } = now.whip, sets = Math.min(1, animT / PB_RQ_WHIP.from), lag = (PB_RQ_WHIP.trails * PB_RQ_RUNS) / along.length;
  now.past = now.past.map(([was, m], i) => [was + (from + side * pbRqWhipped(animT - i * lag) - was) * sets, m + (1 - m) * sets]);
  now.breath = (-PB_RQ_WHIP.out / ways[1].reach) * pbRqWhipOut(animT);
  now.calm += (0.8 - now.calm) * 0.25;
}

/** Whether a battle draws it live now (a move that shows it in frames of its own hands over from and to that: Dragon Ascent). */
const pbRqIsLive = (f) => !!f.pbRq && !!f.sp.anims.Front && pbRqRow(f) !== null;

/**
 * A tick of a flight a move takes it on (f.pbRqTrack: how flat its round is seen): its body lies along the way it has come, however fast.
 * now.owed: how far it is past the last of what it remembers, in steps of that.
 */
function pbRqFollows(f, now) {
  const k = f.sx * f.scale, dx = (f.x - now.x) / k, dy = (f.y - f.z - now.y + now.z) / (k * now.flat), [was] = now.past[0];
  now.owed += Math.hypot(dx, dy) / PB_RQ_RUNS;
  const heading = was + pbRqTurn(was, Math.atan2(dy, dx)), steps = Math.floor(now.owed);
  for (let i = 1; i <= steps; i++) now.past.unshift([was + ((heading - was) * i) / steps, 1]);
  now.owed -= steps;
  now.breath += (1 - now.breath) * 0.2; // (its collar is where it is, not ahead of there)
  now.calm += (1 - now.calm) * 0.2;
}

/** Once a tick: what the head does now, before what it did, which the body behind it follows. A move may lead its head: f.pbRqLed, radians, for a tick. */
function pbRqStep(f) {
  if (!f.sp.anims.Front || f.frozen > 0) return;
  if (f.hidden || f.skyHide || f.alpha <= 0) return void (f.pbRq = null); // (it comes back into sight stretched out the way it then looks)
  for (const [pose, [from, durations]] of Object.entries(PB_RQ_POSES)) f.sp.anims[pose] ||= { ...f.sp.anims[from], durations, total: durations.reduce((sum, ticks) => sum + ticks) };
  f.spec.drawAs ||= pbRqShown;
  const isLed = f.pbRqLed !== undefined, looks = f.pbRqLed ?? f.ang, track = f.pbRqTrack;
  f.pbRqLed = f.pbRqTrack = undefined;
  const { tick } = f.b, row = pbRqRow(f), isTurning = row !== null && row !== f.dir;
  let now = f.pbRq;
  if (!now || tick - now.tick > 20) now = f.pbRq = { phase: tick * 0.06 + f.side * 2, past: Array(PB_RQ_REMEMBERS).fill([looks, +(isLed || PB_RQ_STRETCHED.has(f.anim))]), x: f.x, y: f.y, z: f.z, flat: PB_RQ_VIEW.flat, owed: 0, speed: 0, breath: 0, calm: +isLed, glow: 0, flow: 0, lunge: 0, leap: 0 }; // (new, or out of sight for a while)
  now.speed += (Math.min(6, Math.hypot(f.x - now.x, f.y - now.y)) - now.speed) * 0.2; // (at most 6: a blink elsewhere is no flight)
  now.flat += ((track || PB_RQ_VIEW.flat) - now.flat) * 0.1;
  if (track) pbRqFollows(f, now);
  else now.owed = Math.max(0, now.owed - 0.1);
  now.x = f.x, now.y = f.y, now.z = f.z;
  now.flies = now.speed > (now.flies ? PB_RQ_MOVES.until : PB_RQ_MOVES.from);
  now.isOpen = f.anim === 'Shoot' && Math.abs(pbRqFrame(f) - 5.5) < 4; // the breath itself: frames 2 to 9
  if (!track) now.breath += (now.isOpen - now.breath) * 0.15;
  const frame = pbRqFrame(f), meets = PB_RQ_MEETS[f.anim], blow = PB_RQ_BLOWS[f.anim]?.[frame] || 0;
  const leap = frame >= meets?.from && frame <= meets.to ? pbRqMeets(f, meets) : PB_RQ_LEAPS[f.anim]?.[frame] || 0;
  now.isShut = frame >= PB_RQ_BITES[f.anim];
  now.lunge += (blow - now.lunge) * (blow > 0 ? 0.6 : 0.3); // (it strikes faster than it draws back)
  now.leap += (leap - now.leap) * 0.5;
  now.calm += (isLed - now.calm) * 0.06; // (led, it straightens like an arrow)
  now.glow += (+!!(f.action && f.actionIsMove) - now.glow) * 0.1; // what can shine on it does while it uses a move
  now.flow += now.glow * 0.5;
  const stretched = +(blow >= 0 && (isLed || now.flies || PB_RQ_STRETCHED.has(f.anim))), [heading, flying] = now.past[0], turn = pbRqTurn(heading, isTurning ? pbRqRowHeading(row) : looks), m = flying + (stretched - flying) * 0.1;
  now.tick = tick;
  now.phase += (2 * Math.PI) / pbRqMix(pbRqForm(f).ways, 'ticks', m);
  const turned = isTurning ? turn : Math.max(-0.2, Math.min(0.2, turn * 0.25));
  for (const part of track ? [] : isLed ? [0.5, 1] : [1]) now.past.unshift([heading + turned * part, m]); // (led, it shoots off: the body follows twice as fast)
  now.past.length = PB_RQ_REMEMBERS;
  if (f.anim === 'TailWhip') pbRqWhips(f, now, looks);
  // The front turns only once it looks well past the middle between two rows: shaken there, as beams push at each other, it would jump to
  // and fro, and its mouth away from its beam.
  if (isTurning) now.row = row;
  else if (!(Math.abs(pbRqTurn(pbRqRowHeading(now.row), now.past[0][0])) < 32 * PB_RQ_DEG)) now.row = (Math.round(2 - now.past[0][0] / (45 * PB_RQ_DEG)) % 8 + 8) % 8;
}

/** What the head did when that reached the body s px behind the collar: [heading, flying]. */
function pbRqPast({ past, owed }, s) {
  const at = Math.max(0, s / PB_RQ_RUNS - owed), i = Math.floor(at), [a, b] = [past[i], past[i + 1]];
  return [a[0] + (b[0] - a[0]) * (at - i), a[1] + (b[1] - a[1]) * (at - i)];
}
const pbRqWaves = (calm) => 1 - 0.85 * calm; // how high they go
const pbRqFrontNow = (f, row) => {
  const { past: [[heading, m]], phase, breath, isOpen, isShut, lunge } = f.pbRq;
  return pbRqFrontAt(row, heading, m, phase, breath, isOpen || (lunge > 0.25 && !isShut), pbRqForm(f), lunge);
};

/** Fighter.pt where it is drawn live: a mark of its front (head, lh, rh, center) on the battle's floor plan, or null. */
function pbRqMark(f, name) {
  const { Front } = f.sp.anims;
  if (!Front || !f.pbRq || pbRqRow(f) === null) return null;
  const { row, phase, calm, lunge, leap } = f.pbRq;
  const { frame, place } = pbRqFrontNow(f, row), mark = Front.offs[row][frame][name], { centroid } = Front.shad[row][frame];
  if (!mark) return null;
  let at = [mark.x - centroid.x, mark.y - centroid.y];
  // (a hand of the Mega form's: where that arm has swung to)
  if (name !== 'head' && pbRqForm(f).strands) at = pbRqArms(row, frame, phase, pbRqWaves(calm), lunge).find(({ hand }) => Math.hypot(hand[0] - at[0], hand[1] - at[1]) < 1)?.joints[2] || at;
  const [x, y] = place(...at);
  return { x: f.x + x * f.sx * f.scale, y: f.y - f.z + (y - PB_RQ_LIFT - leap) * f.sy * f.scale };
}

/** A sheet Front as numbers: palette (by ink) and fronts[frame][row], the pixels [x, y, colour, ink if it can shine] from the collar. Colours as in ImageData. */
var pbRqFrontSheets = new WeakMap();
function pbRqFronts({ sheet, w, h, shad }) {
  if (pbRqFrontSheets.has(sheet)) return pbRqFrontSheets.get(sheet);
  const canvas = Object.assign(document.createElement('canvas'), { width: sheet.width, height: sheet.height }), ctx = canvas.getContext('2d');
  ctx.drawImage(sheet, 0, 0);
  const colours = new Uint32Array(ctx.getImageData(0, 0, canvas.width, canvas.height).data.buffer), rim = pbRqColour(PB_RQ_RIM);
  const at = (frame, row, x, y) => colours[(row * h + y) * canvas.width + frame * w + x];
  const palette = [0, ...Object.values(PB_RQ_INK).map((ink) => at(3, 0, 4 * ink, 4))], shining = new Map([PB_RQ_INK.cream, PB_RQ_INK.gleam, PB_RQ_INK.amber, PB_RQ_INK.ochre].map((ink) => [palette[ink], ink]));
  const fronts = [0, 1, 2].map((frame) =>
    shad.map((marks, row) => {
      const { x: cx, y: cy } = marks[frame].centroid, pixels = [];
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          const colour = at(frame, row, x, y);
          if (colour >>> 24 && colour !== rim) pixels.push([x - cx, y - cy, colour, shining.get(colour)]);
        }
      return pixels;
    }),
  );
  const read = { fronts, palette };
  pbRqFrontSheets.set(sheet, read);
  return read;
}
const pbRqColour = ([r, g, b, a = 255]) => ((a << 24) | (b << 16) | (g << 8) | r) >>> 0;
var PB_RQ_WARM = [140, 72, 8], PB_RQ_HALO = [[255, 190, 40, 92], [255, 190, 40, 40]]; // round what shines: its line, then outwards
/** The colour m of the way from one to another, both opaque. */
const pbRqBlend = (from, to, m) => pbRqColour([0, 8, 16].map((by) => Math.round(((from >>> by) & 255) * (1 - m) + ((to >>> by) & 255) * m)));

/** Draws it into the picture `now` keeps, as it is at this moment. */
var pbRqWork = null; // the room all of them are drawn in, one after another
function pbRqRender(f, now, row) {
  const R = PB_RQ_ROOM, { room, image, colours } = (pbRqWork ||= (() => { const image = new ImageData(PB_RQ_ROOM, PB_RQ_ROOM); return { room: pbRqRoom(PB_RQ_ROOM, PB_RQ_ROOM), image, colours: new Uint32Array(image.data.buffer) }; })());
  const form = pbRqForm(f), { fronts, palette } = pbRqFronts(f.sp.anims.Front), { frame, cx, cy, place, thrown } = pbRqFrontNow(f, row), collar = now.past[0][0] + pbRqTurn(now.past[0][0], pbRqRowHeading(row));
  const headingAt = (s) => collar + (pbRqPast(now, s)[0] - collar) * pbRqEase(s, -4, 16), flyingAt = (s) => pbRqPast(now, s)[1], waves = pbRqWaves(now.calm);
  const curve = pbRqCurve(R / 2 + cx, R / 2 + cy, headingAt, flyingAt, now.phase, waves, form, now.flat);
  // (a blow throws the head: the body behind gives way to it less and less, the tail stays where it is)
  curve.forEach((p, i) => {
    const stays = pbRqEase(i * PB_RQ_STEP, 0, PB_RQ_LUNGE.body);
    p.x -= thrown[0] * stays, p.y -= thrown[1] * stays;
  });
  room.inks.fill(0);
  colours.fill(0);
  let box = pbRqDrawBody(room, curve, form);
  if (form.strands) box = pbRqDrawStrands(room, box, pbRqRoots(f.sp.anims.Front, row, frame, place), curve, headingAt, flyingAt, now.phase, waves, now.flow);
  let [left, top, right, bottom] = box;
  const show = (dx, dy, colour, ink = 0) => {
    const x = R / 2 + dx, y = R / 2 + dy;
    colours[y * R + x] = colour, room.inks[y * R + x] = ink;
    left = Math.min(left, x), right = Math.max(right, x), top = Math.min(top, y), bottom = Math.max(bottom, y);
  };
  const glow = now.glow < 0.03 ? 0 : now.glow, shining = form.strands && palette.map((colour, ink) => pbRqBlend(palette[PB_RQ_DULL[ink] || ink], colour, glow));
  for (let y = top; y <= bottom; y++)
    for (let x = left; x <= right; x++) {
      const ink = room.inks[y * R + x];
      if (ink) colours[y * R + x] = (ink & PB_RQ_GLOWS ? shining : palette)[ink & 31];
    }
  const arms = form.strands ? pbRqArms(row, frame, now.phase, waves, now.lunge) : [], drawArms = (near) => {
    for (const { joints, isNear } of arms) if (!!isNear === near) pbRqDrawArm(joints.map(([x, y]) => place(x, y)), (x, y, ink) => show(x, y, palette[ink]));
  };
  drawArms(false);
  for (const [px, py, colour, ink] of fronts[frame][row]) {
    const [dx, dy] = place(px, py);
    show(dx, dy, ink ? shining[ink] : colour, ink && ink | PB_RQ_GLOWS);
  }
  drawArms(true);
  // the line round everything; round what shines a warm one, and light beyond it
  const rim = pbRqColour(PB_RQ_RIM), warm = pbRqBlend(rim, pbRqColour(PB_RQ_WARM), glow), halo = glow ? PB_RQ_HALO.map(([r, g, b, a]) => pbRqColour([r, g, b, a * glow])) : [], beside = [1, -1, R, -R];
  let edge = [];
  for (let y = top; y <= bottom; y++)
    for (let x = left; x <= right; x++) {
      const at = y * R + x, colour = colours[at], shines = room.inks[at] & PB_RQ_GLOWS;
      if (!colour || colour === rim || colour === warm) continue;
      for (const by of beside) {
        if ((colours[at + by] && (shines || colours[at + by] !== warm)) || room.inks[at + by] === PB_RQ_HOLE) continue;
        colours[at + by] = shines ? warm : rim;
        if (shines) edge.push(at + by);
      }
    }
  for (const light of halo) {
    const next = [];
    for (const at of edge) for (const by of beside) if (!colours[at + by] && room.inks[at + by] !== PB_RQ_HOLE) (colours[at + by] = light), next.push(at + by);
    edge = next;
  }
  now.ctx.putImageData(image, 0, 0);
  now.live.a.body = curve; // (what goes along it: patch 92-legends-aura)
}

/** Its spec's drawAs: what the engine draws in place of the sheet of its pose, or null for the sheet itself. */
function pbRqShown(f) {
  const { pbRq: now } = f;
  if (!now || !f.sp.anims.Front || pbRqRow(f) === null) return null; // (a Mega form may carry this spec's drawAs along)
  const { row } = now;
  if (!now.live) {
    const sheet = Object.assign(document.createElement('canvas'), { width: PB_RQ_ROOM, height: PB_RQ_ROOM });
    now.ctx = sheet.getContext('2d');
    now.live = { a: { sheet, w: PB_RQ_ROOM, h: PB_RQ_ROOM, rows: 1, cols: 1 }, i: 0 };
  }
  const drawn = `${now.tick >> 1} ${row}`; // 30 pictures a second are plenty for pixel art
  if (now.drawn !== drawn) pbRqRender(f, now, row);
  now.drawn = drawn;
  now.live.a.shad = [[{ centroid: { x: PB_RQ_ROOM / 2, y: PB_RQ_ROOM / 2 + PB_RQ_LIFT + now.leap } }]]; // (a new one each time: an afterimage keeps its own)
  return now.live;
}

/** An afterimage keeps the picture of its moment: a copy, where that is drawn live. */
function pbRqStill(anim) {
  if (anim.w !== PB_RQ_ROOM) return anim;
  const sheet = Object.assign(document.createElement('canvas'), { width: PB_RQ_ROOM, height: PB_RQ_ROOM });
  sheet.getContext('2d').drawImage(anim.sheet, 0, 0);
  return { ...anim, sheet };
}
