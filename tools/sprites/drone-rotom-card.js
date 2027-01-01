// The card picture (public/assets/cards/0479-0008.gif) of Rotom in the drone that judges the matches of Pokemon Journeys, which nobody has
// drawn in this style: drawn here part by part, after its model in Sword and Shield and its looks in the anime. It hovers, its four rotors
// turn, and it blinks.
//
// Run from the repository root: node tools/sprites/drone-rotom-card.js
const path = require('node:path');
const { writeGif } = require('./gif');

const FILE = path.join(__dirname, '..', '..', 'public', 'assets', 'cards', '0479-0008.gif');
const [W, H] = [86, 84];
const FRAMES = 64;
const FRAME_MS = 60;
/** Within the loop: how often it rises and sinks, and the frames its eyes are half and quite shut. */
const HOVERS = 2;
const HALF_SHUT = [40, 43];
const SHUT = [41, 42];
/** Each colour dark to light. */
const YELLOW = [
  [150, 138, 32],
  [206, 194, 44],
  [247, 236, 66],
  [255, 252, 168],
];
const GREY = [
  [104, 108, 120],
  [146, 150, 160],
  [186, 190, 198],
  [222, 226, 232],
];
const LENS = [
  [40, 40, 50],
  [66, 66, 78],
  [98, 98, 112],
  [140, 140, 154],
];
const BLADE = [
  [158, 172, 198],
  [204, 214, 232],
];
const WHITE = [250, 250, 252];
const BLUE = [
  [36, 96, 168],
  [70, 158, 220],
  [146, 210, 246],
];
/** Outlines: where the light falls, and in the shade. */
const LINES = [
  [104, 94, 26],
  [44, 38, 26],
];
const LIGHT = [-0.42, -0.62, 0.66];

const toneOf = (colours, light) => colours[Math.min(3, Math.max(0, Math.floor(light * 4)))];
/** How lit a ball is at a place within it, x and y from -1 to 1. */
const litBall = (x, y) => 0.31 + 0.52 * (x * LIGHT[0] + y * LIGHT[1] + Math.sqrt(Math.max(0, 1 - x * x - y * y)) * LIGHT[2]);

/** An ellipse: where a pixel lies in it, 1 at its edge; `lean` in degrees. */
function ellipse(cx, cy, rx, ry, lean = 0) {
  const [cos, sin] = [Math.cos((lean * Math.PI) / 180), Math.sin((lean * Math.PI) / 180)];
  const at = (x, y) => [((x - cx) * cos + (y - cy) * sin) / rx, ((y - cy) * cos - (x - cx) * sin) / ry];
  return { at, has: (x, y) => Math.hypot(...at(x, y)) <= 1 };
}

/** Paints the pixels a part has, with its outline, if it has one, on its outermost. */
function paint(picture, has, colourAt, hasLine = true) {
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      if (!has(x, y)) continue;
      const [isShadeEdge, isLitEdge] = [!has(x + 1, y) || !has(x, y + 1), !has(x - 1, y) || !has(x, y - 1)];
      const colour = hasLine && (isShadeEdge || isLitEdge) ? LINES[+isShadeEdge] : colourAt(x, y);
      picture.set([...colour, 255], (y * W + x) * 4);
    }
}

/** A rotor: a yellow ring with the blades turning in it, and the arm that holds it. */
function paintRotor(picture, { x: cx, y: cy, rx, ry, arm, spin }) {
  const [fromX, fromY] = arm;
  const reach = Math.hypot(cx - fromX, cy - fromY);
  const [ax, ay] = [(cx - fromX) / reach, (cy - fromY) / reach];
  const [outer, inner, hub] = [ellipse(cx, cy, rx, ry), ellipse(cx, cy, rx - 3.2, ry - 2.6), ellipse(cx, cy, 3.4, 2.2)];
  const onArm = (x, y) => {
    const along = (x - fromX) * ax + (y - fromY) * ay;
    return along > 0 && along < reach && Math.abs((y - fromY) * ax - (x - fromX) * ay) < 1.8 && !outer.has(x, y);
  };
  const isRing = (x, y) => (outer.has(x, y) && !inner.has(x, y)) || onArm(x, y);
  const blade = (x, y) => {
    const [dx, dy] = inner.at(x, y);
    return ((((Math.atan2(dy, dx) / (2 * Math.PI) + spin) * 3) % 1) + 1) % 1;
  };
  paint(
    picture,
    (x, y) => inner.has(x, y) && blade(x, y) < 0.5,
    (x, y) => BLADE[+(blade(x, y) < 0.3)],
    false,
  );
  paint(picture, isRing, (x, y) => toneOf(YELLOW, 0.66 - 0.34 * outer.at(x, y)[1] - 0.12 * outer.at(x, y)[0]));
  paint(picture, hub.has, (x, y) => toneOf(YELLOW, litBall(...hub.at(x, y))));
}

function paintEye(picture, { x: cx, y: cy, rx, ry, lean }, shut) {
  const rim = ellipse(cx, cy, rx, ry, lean);
  const pupil = ellipse(cx, cy, rx - 1.9, ry - 2.1, lean);
  const isOpen = (y) => Math.abs(y - cy) <= ry * (1 - shut);
  const lid = (x) => Math.round(cy + 1.5 * ((x - cx) / rx) ** 2);
  if (shut === 1)
    return paint(
      picture,
      (x, y) => Math.abs(x - cx) < rx && y === lid(x),
      () => LINES[1],
      false,
    );
  paint(
    picture,
    (x, y) => rim.has(x, y) && isOpen(y),
    () => WHITE,
  );
  paint(
    picture,
    (x, y) => pupil.has(x, y) && isOpen(y),
    (x, y) => BLUE[pupil.at(x, y)[1] < -0.35 ? 0 : pupil.at(x, y)[1] > 0.45 ? 2 : 1],
    false,
  );
}

/** One picture of the loop, `turn` 0 to 1. */
function drawFrame(frame) {
  const picture = new Uint8Array(W * H * 4);
  const turn = frame / FRAMES;
  // the head follows the rotors a little later, and the spike below last
  const rise = (late) => Math.round(2 * Math.sin(2 * Math.PI * (HOVERS * turn - late)));
  const [body, head, spike] = [rise(0), rise(0.07), rise(0.12)];
  const spin = (7 * frame) / FRAMES;
  const rotors = [
    { x: 27, y: 53 + body, rx: 11, ry: 5.6, arm: [40, 58 + body], spin: 0.1 - spin },
    { x: 64, y: 54 + body, rx: 13, ry: 6.2, arm: [47, 58 + body], spin: spin + 0.2 },
    { x: 19, y: 65 + body, rx: 17, ry: 8.2, arm: [39, 61 + body], spin },
    { x: 64, y: 69 + body, rx: 18, ry: 8.8, arm: [47, 62 + body], spin: 0.15 - spin },
  ];
  rotors.slice(0, 2).forEach((rotor) => paintRotor(picture, rotor));
  const [spikeTop, spikeEnd] = [63 + body, 80 + spike];
  const spikeWidth = (y) => 0.7 + (3 * (spikeEnd - y)) / (spikeEnd - spikeTop);
  paint(
    picture,
    (x, y) => y >= spikeTop && y <= spikeEnd && Math.abs(x - 44) <= spikeWidth(y),
    (x) => YELLOW[x < 44 ? 2 : 1],
  );
  const neck = ellipse(43.5, 59 + body, 8, 7);
  paint(picture, neck.has, (x, y) => toneOf(YELLOW, litBall(...neck.at(x, y)) - (y < 55 + head ? 0.3 : 0)));
  rotors.slice(2).forEach((rotor) => paintRotor(picture, rotor));
  const [lens, glass] = [ellipse(41.5, 61 + body, 4.6, 4.6), ellipse(41.2, 61 + body, 2.2, 2.2)];
  paint(picture, lens.has, (x, y) => toneOf(LENS, litBall(...lens.at(x, y))));
  paint(picture, glass.has, (x, y) => (x < 41 && y < 61 + body ? WHITE : LENS[3]), false);

  // the head with the horn, which is grey near its tip, and with grey sides
  const ball = ellipse(44, 41 + head, 21.5, 13.6);
  const [hornTop, hornEnd] = [2 + head, 30 + head];
  const hornWidth = (y) => 0.8 + (5.6 * (y - hornTop)) / (hornEnd - hornTop);
  const isHorn = (x, y) => y >= hornTop && y <= hornEnd && Math.abs(x - 44) <= hornWidth(y);
  const isSide = (x, y) => Math.abs(x - 44) > 17.6 - 0.035 * (y - 41 - head) ** 2;
  paint(
    picture,
    (x, y) => ball.has(x, y) || isHorn(x, y),
    (x, y) => {
      if (isHorn(x, y) && y < 29 + head) {
        const across = (x - 44) / hornWidth(y);
        return toneOf(y > 9 + head && y < 16 + head ? GREY : YELLOW, across < -0.35 ? 0.8 : across < 0.4 ? 0.6 : 0.35);
      }
      return toneOf(isSide(x, y) ? GREY : YELLOW, litBall(...ball.at(x, y)));
    },
  );
  const shut = SHUT.includes(frame) ? 1 : HALF_SHUT.includes(frame) ? 0.5 : 0;
  paintEye(picture, { x: 31.5, y: 41.5 + head, rx: 4.6, ry: 7.6, lean: -12 }, shut);
  paintEye(picture, { x: 51, y: 42 + head, rx: 5, ry: 7.8, lean: 14 }, shut);
  // the smile
  const smile = ['L.........L', 'LLL.....LLL', '.LWLLLLLWL.', '..LWWLWWL..', '...LLLLL...'];
  smile.forEach((row, y) =>
    [...row].forEach((c, x) => c !== '.' && picture.set([...(c === 'W' ? WHITE : LINES[1]), 255], ((48 + head + y) * W + 36 + x) * 4)),
  );
  return { data: picture, ms: FRAME_MS };
}

writeGif(FILE, { w: W, h: H, frames: Array.from({ length: FRAMES }, (_, frame) => drawFrame(frame)) });
