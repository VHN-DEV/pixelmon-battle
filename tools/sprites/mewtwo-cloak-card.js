// The card picture (public/assets/cards/0150-0007.gif) of Mewtwo in its cloak, which nobody has drawn in this style: Mewtwo's animated
// picture (card-art.js) with the plain brown cloak it wears at the end of the film Mewtwo Returns laid on each frame. It is closed on the
// chest, lies over the shoulders and blows out behind, before the tail and behind the hand.
//
// Run from the repository root: node tools/sprites/mewtwo-cloak-card.js
const path = require('node:path');
const { readGif, writeGif } = require('./gif');

const CARDS = path.join(__dirname, '..', '..', 'public', 'assets', 'cards');
/** The browns of the cloak, dark to light; the first is its outline. */
const BROWNS = [
  [41, 24, 24],
  [74, 44, 33],
  [102, 63, 42],
  [130, 84, 54],
  [157, 109, 72],
];
const PURPLES = new Set(['57,33,82', '107,49,156', '148,66,189', '181,74,239']);
const BLACK = '0,0,0';
/** How often it waves while the picture runs once. */
const WAVES = 7;
/** The chest on the first frame, by which the body is found on the others; how far it moves at most. */
const CHEST = { x: 25, y: 26, w: 12, h: 6 };
const FARTHEST = 9;
/** The part over chest and shoulders on the first frame, and where it is closed: its folds run from there over the shoulder. */
const COLLAR = [
  [23.5, 25],
  [30, 26.5],
  [35, 25],
  [37.5, 21.5],
  [41, 22.5],
  [44, 25.5],
  [44.6, 29.4],
  [41.6, 31.6],
  [40.4, 35.6],
  [36.5, 36.4],
  [31, 34.8],
  [26, 32.5],
  [22.5, 32],
  [20.5, 29.5],
  [21, 27],
];
const CLOSED_AT = [17, 27];

const colourAt = (data, i) => (data[i * 4 + 3] ? data.subarray(i * 4, i * 4 + 3).join() : '');
const around = (i, w) => [i - 1, i + 1, i - w, i + w];

/** How far the body has moved from where it is on the first frame: the place where the chest's pixels fit best. */
function movedBy(first, data, w) {
  let best = { off: Infinity };
  for (let dy = -FARTHEST; dy <= FARTHEST; dy++)
    for (let dx = -FARTHEST; dx <= FARTHEST; dx++) {
      let off = 0;
      for (let y = CHEST.y; y < CHEST.y + CHEST.h; y++)
        for (let x = CHEST.x; x < CHEST.x + CHEST.w; x++) {
          const [from, to] = [(y * w + x) * 4, ((y + dy) * w + x + dx) * 4];
          for (let c = 0; c < 4; c++) off += Math.abs(first[from + c] - (data[to + c] ?? 0));
        }
      if (off < best.off) best = { off, dx, dy };
    }
  return best;
}

/** The pixels of the tail: purple, not within the body (the belly is purple too), and all else that does not hang together with the body. */
function tailOf(data, w, dx) {
  const colours = Array.from({ length: data.length / 4 }, (_, i) => colourAt(data, i));
  const isPurple = colours.map((colour, i) => PURPLES.has(colour) && i % w > 38 + dx);
  const isOutline = (i) => colours[i] === BLACK && around(i, w).every((j) => !colours[j] || colours[j] === BLACK || isPurple[j]);
  const isBody = (i) => colours[i] && !isPurple[i] && !isOutline(i);
  const body = new Set([(CHEST.y + 3) * w + CHEST.x + 3 + dx]);
  for (const i of body) for (const j of around(i, w)) if (isBody(j)) body.add(j);
  return colours.map((_, i) => !body.has(i));
}

const isInside = ([x, y], corners) =>
  corners.reduce((inside, [x1, y1], i) => {
    const [x2, y2] = corners.at(i - 1);
    return y1 > y !== y2 > y && x < ((x2 - x1) * (y - y1)) / (y2 - y1) + x1 ? !inside : inside;
  }, false);

const toneOf = (light) => 1 + Math.min(3, Math.max(0, Math.floor(light * 4)));

/** The part that blows out behind, as tones by pixel: a sheet from the shoulder (u 0) to the hem (u 1), from its upper edge (v 0) down. */
function sheetAt(turn, { w, dx, dy }) {
  const tones = new Map();
  for (let v = 0; v <= 1; v += 0.01) {
    const folds = 2 * Math.PI * 2.4 * v;
    const length = 1 - 0.2 * Math.abs(2 * v - 1) ** 3 + 0.035 * Math.cos(folds);
    for (let u = 0; u <= length; u += 0.006) {
      const wave = 2 * Math.PI * (1.15 * u + 0.3 * v - turn);
      const swing = 3.2 * u ** 1.4 * Math.sin(wave);
      const upper = [41 + 41 * u, 23 - 3 * Math.sin(Math.PI * u) + 15 * u * u];
      const lower = [42 + 27 * u, 37 + 25 * u ** 1.1];
      const x = Math.round(upper[0] + (lower[0] - upper[0]) * v + 0.45 * swing + dx);
      const y = Math.round(upper[1] + (lower[1] - upper[1]) * v + swing + dy);
      const fold = Math.cos(folds + 1.6 * u + 0.9 * Math.sin(wave));
      tones.set(y * w + x, toneOf(0.56 + 0.27 * fold + 0.22 * Math.cos(wave) * u - 0.2 * v));
    }
  }
  return tones;
}

/** The part over chest and shoulders, as tones by pixel. */
function collarAt(turn, { w, dx, dy }) {
  const tones = new Map();
  for (let y = 20; y < 42; y++)
    for (let x = 18; x < 50; x++) {
      if (!isInside([x, y], COLLAR)) continue;
      const angle = Math.atan2(y - CLOSED_AT[1], x - CLOSED_AT[0]);
      const fold = Math.cos(angle * 15 + 0.4 * Math.sin(2 * Math.PI * turn) - 0.05 * x);
      tones.set((y + dy) * w + x + dx, toneOf(0.5 + 0.34 * fold));
    }
  return tones;
}

/** The darkest brown where a part ends; a dark fold where it goes on in another. */
function outlined(tones, w, other = new Map()) {
  const edge = (i) => around(i, w).filter((j) => !tones.has(j));
  return new Map([...tones].map(([i, tone]) => [i, !edge(i).length ? tone : edge(i).every((j) => other.has(j)) ? 1 : 0]));
}

const { width: w, height: h, frames } = readGif(path.join(CARDS, '0150.gif'));
const made = frames.map(({ data, ms }, f) => {
  const place = { w, ...movedBy(frames[0].data, data, w) };
  const turn = (f * WAVES) / frames.length;
  const isTail = tailOf(data, w, place.dx);
  const picture = Uint8Array.from(data);
  const paint = (i, tone) => picture.set([...BROWNS[tone], 255], i * 4);
  const sheet = outlined(sheetAt(turn, place), w);
  const collar = outlined(collarAt(turn, place), w, sheet);
  for (const [i, tone] of sheet) if (!data[i * 4 + 3] || isTail[i]) paint(i, tone);
  for (const [i, tone] of collar) paint(i, tone);
  return { data: picture, ms };
});
writeGif(path.join(CARDS, '0150-0007.gif'), { w, h, frames: made });
