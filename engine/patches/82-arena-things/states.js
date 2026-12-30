// Engine patch 82-arena-things: what fire, ice, water and blows make of a picture (pictures.js): it is not another picture that fades in,
// but the same one, pixel for pixel, cracked, glowing, charred, frosted or melting; and the pieces it breaks into are cut out of it.

/** Colours of a fire front as it runs over leaves, from the moment it arrives: [until, colour]; then the leaf is gone. */
const PB_FRONT = [
  [0.02, '#fff2b0'],
  [0.045, '#ffbe3a'],
  [0.075, '#f27a20'],
  [0.11, '#b53a1c'],
  [0.17, '#4e2a24'],
].map(([until, colour]) => [until, pbInk(colour)]);
const PB_CHAR = ['#0e0b0d', '#1c1719', '#2b2426', '#3d3537', '#544a4b'].map(pbInk);
const PB_GLOW = ['#5a130e', '#96230f', '#d8501a', '#f98a2c', '#ffc65a', '#fff0b4'].map(pbInk);
const PB_EMBERS = ['#ff7a22', '#ffb040'].map(pbInk);
const PB_FROST = ['#5f93c8', '#8fbfe4', '#bfe0f4', '#e4f5fd', '#ffffff'].map(pbInk);

/** One colour so far on its way to another, 0 to 1. */
function pbMixInk(from, to, k) {
  if (k <= 0) return from;
  if (k >= 1) return to;
  const part = (shift) => ((from >>> shift) & 255) + (((to >>> shift) & 255) - ((from >>> shift) & 255)) * k;
  return (0xff000000 | (part(16) << 16) | (part(8) << 8) | part(0)) >>> 0;
}
/** How light a colour is, 0 to 1. */
const pbLightOf = (ink) => (0.3 * (ink & 255) + 0.59 * ((ink >>> 8) & 255) + 0.11 * ((ink >>> 16) & 255)) / 255;
/** A colour so many times as light. */
const pbShade = (ink, k) => pbMixInk(ink, k < 1 ? 0xff100a14 : 0xffffffff, k < 1 ? 1 - k : (k - 1) * 0.6);
const pbToneOf = (tones, light) => tones[Math.max(0, Math.min(tones.length - 1, Math.round(light * tones.length - 0.5)))];

/**
 * Which piece each pixel of a picture goes with when it breaks: 1 and up, 0 where nothing is. The pieces are smaller where the blow lands.
 * @param {number} count how many, about
 */
function pbPieces({ wide, high, inks }, seed, count) {
  const seeds = [],
    pieces = new Uint8Array(inks.length);
  for (let k = 0; seeds.length < count && k < count * 30; k++) {
    const x = Math.floor(pbCellHash(k, 1, seed + 50) * wide),
      y = Math.floor(pbCellHash(k, 2, seed + 50) * high);
    if (inks[y * wide + x] && seeds.every((s) => Math.hypot(s.x - x, s.y - y) > 5)) seeds.push({ x, y });
  }
  for (let i = 0; i < inks.length; i++) {
    if (!inks[i]) continue;
    const x = i % wide,
      y = (i / wide) | 0;
    let best = Infinity;
    seeds.forEach((s, n) => {
      const far = Math.hypot(s.x - x, (s.y - y) * 1.15) + 1.4 * pbCellHash(x >> 1, y >> 1, seed + 51);
      if (far < best) [best, pieces[i]] = [far, n + 1];
    });
  }
  return pieces;
}

/** When the fire comes to each pixel, 0 to about 0.62 of the time a plant burns: it runs up faster than it runs down. */
function pbFireWay({ wide, high, inks }, seed, { x, y }) {
  const way = new Float32Array(inks.length);
  for (let i = 0; i < way.length; i++) {
    const dx = (i % wide) - x,
      dy = ((i / wide) | 0) - y;
    way[i] =
      0.5 * Math.min(1, Math.hypot(dx, dy * (dy < 0 ? 0.62 : 1.25)) / high) +
      0.09 * pbCellHash((i % wide) >> 2, ((i / wide) | 0) >> 2, seed + 60) +
      0.03 * pbCellHash(i % wide, (i / wide) | 0, seed + 61);
  }
  return way;
}

/**
 * A picture as it looks now.
 * @param {object} picture (pictures.js)
 * @param {object} state what has come over it; what is left out has not
 * @param {number} [state.cracks] 0 to 3
 * @param {Uint8Array} [state.pieces] where it cracks (pbPieces)
 * @param {number} [state.edge] the colour of a crack
 * @param {number} [state.hot] 0 to 1: it glows
 * @param {number} [state.frost] 0 to 1
 * @param {number} [state.wet] 0 to 1
 * @param {number} [state.bare] how much of the leaves has been torn off, 0 to 1
 * @param {number} [state.burnt] 0 to 1
 * @param {Float32Array} [state.way] how the fire runs over it (pbFireWay)
 * @param {number} [state.left] of ice: 1 whole, 0 melted away
 * @param {boolean} [state.isLit] whether the fire still burns
 * @param {number} seed
 * @returns {Uint32Array}
 */
function pbPaintState(picture, state, seed) {
  const { wide, high, foot, parts, wood } = picture,
    { cracks = 0, pieces, hot = 0, frost = 0, wet = 0, bare = 0, burnt = 0, way, left = 1, isLit } = state,
    out = new Uint32Array(picture.inks.length);
  for (let i = 0; i < out.length; i++) {
    const x = i % wide,
      y = (i / wide) | 0;
    let ink = picture.inks[i],
      part = parts[i];
    const isLeaf = wood && part !== PB_PART.wood && part;
    // leaves torn off, or burnt away: what is under them shows
    let isGone = isLeaf && bare > 0 && 0.55 * pbCellHash(part, 3, seed + 70) + 0.45 * pbCellHash(x >> 1, y >> 1, seed + 71) < bare;
    const since = burnt && way ? burnt - way[i] : -1;
    if (isLeaf && !isGone && since > 0) {
      const front = PB_FRONT.find(([until]) => since < until);
      // (each leaf keeps its light and shade, and the burnt ones curl up one by one)
      if (front && since < 0.08 + 0.12 * pbCellHash(x >> 1, y >> 1, seed + 76))
        ink = pbShade(isLit || since > 0.075 ? front[1] : PB_FRONT[4][1], 0.62 + 0.75 * pbLightOf(ink));
      else isGone = true;
    } else if (isLeaf && !isGone && since > -0.07) ink = pbMixInk(ink, PB_FRONT[3][1], 0.45 * (1 + since / 0.07)); // (it withers in the heat before)
    if (isGone) {
      ink = wood.inks[i];
      part = wood.parts[i];
    }
    if (!ink) continue;
    if (wood && part === PB_PART.wood && since > 0.03) {
      ink = pbMixInk(ink, pbToneOf(PB_CHAR, pbLightOf(ink) * 1.5), Math.min(1, (since - 0.03) * 7));
      if (isLit && pbCellHash(x, y >> 1, seed + 72 + Math.floor(burnt * 40)) < 0.16 * (1 - burnt * 0.6)) ink = PB_EMBERS[(x + y) & 1];
      // at the end it crumbles from the tips down
      if (burnt > 0.72 && pbCellHash(x >> 1, y >> 1, seed + 73) * 0.5 + (0.5 * y) / foot < ((burnt - 0.72) / 0.28) * 0.75) continue;
    }
    if (hot > 0) {
      const light = pbLightOf(ink);
      ink = pbMixInk(ink, pbToneOf(PB_GLOW, light * 0.78 + 0.1 * hot), hot * (0.72 + 0.28 * pbCellHash(x >> 1, y >> 1, seed + 74)));
    }
    if (wet > 0) ink = pbMixInk(ink, pbInk('#1c2c48'), 0.34 * wet);
    if (frost > 0 && !(burnt > 0.5)) {
      // it settles from above, and on what looks up first
      const comes = 0.5 * (y / foot) + 0.3 * (1 - pbLightOf(ink)) + 0.2 * pbCellHash(x >> 1, y >> 1, seed + 75);
      if (comes < frost * 1.1) ink = pbMixInk(ink, pbToneOf(PB_FROST, 0.12 + pbLightOf(ink) * 1.15), 0.62 + 0.25 * frost);
    }
    out[i] = ink;
  }
  if (cracks && pieces) pbCrack(out, wide, pieces, cracks, seed, state.edge);
  if (frost > 0.6 && wood) pbHangIcicles(out, wide, high, seed);
  return left < 1 ? pbMelt(out, picture, left, seed) : out;
}

/** Cracks run along the lines it will break at: the first ones, then more of them, then all, gaping. */
function pbCrack(inks, wide, pieces, cracks, seed, edge) {
  for (let i = 0; i < inks.length - wide; i++) {
    if (!inks[i]) continue;
    const other = [i + 1, i + wide].find((j) => pieces[j] && pieces[j] !== pieces[i]);
    if (!other) continue;
    const [a, b] = [Math.min(pieces[i], pieces[other]), Math.max(pieces[i], pieces[other])];
    if (pbCellHash(a, b, seed + 80) > [0, 0.34, 0.68, 1][cracks]) continue;
    inks[i] = pbMixInk(inks[i], edge, cracks > 2 ? 0.85 : 0.66);
    if (inks[i + wide + 1] && pieces[i + wide + 1] !== pieces[i]) inks[i + wide + 1] = pbMixInk(inks[i + wide + 1], 0xffffffff, 0.3); // (its far edge catches the light)
  }
}

/** Icicles under what hangs over nothing. */
function pbHangIcicles(inks, wide, high, seed) {
  const was = inks.slice();
  for (let i = 0; i < was.length - wide * 6; i++) {
    const x = i % wide;
    if (!was[i] || was[i + wide] || was[i + 2 * wide] || pbCellHash(x, (i / wide / 8) | 0, seed + 81) > 0.3) continue;
    const long = 2 + Math.floor(4 * pbCellHash(x, 5, seed + 82));
    for (let n = 1; n <= long && !was[i + n * wide]; n++) inks[i + n * wide] = PB_FROST[n === long ? 4 : n === 1 ? 2 : 3];
  }
}

/** Ice so far melted: it sinks, more here than there, its edges round, and water runs down it. */
function pbMelt(inks, { wide, high, foot }, left, seed) {
  const out = new Uint32Array(inks.length),
    mid = wide / 2;
  for (let x = 0; x < wide; x++) {
    const from = (x - mid) / (1 + 0.16 * (1 - left)) + mid, // (it spreads at its foot)
      bump = 0.5 + 0.34 * Math.sin(x * 0.3 + seed) + 0.16 * Math.sin(x * 0.62 + seed * 2),
      tall = left * (1 - 0.5 * (1 - left) * bump) * (1 - 0.35 * (1 - left) * ((x - mid) / mid) ** 2);
    for (let y = 0; y < high; y++) {
      const up = foot - y,
        source = up <= 0 ? y : foot - Math.round(up / tall),
        ink = source >= 0 && inks[source * wide + Math.round(from)];
      if (ink) out[y * wide + x] = ink;
    }
  }
  const was = out.slice();
  for (let i = wide; i < was.length - wide; i++) {
    if (!was[i]) continue;
    if (!was[i - wide]) {
      out[i] = pbInks.ice[5]; // wet, its upper edge shines
      if (was[i + wide]) out[i + wide] = pbInks.ice[4];
    } else if (!was[i - 1] || !was[i + 1]) out[i] = pbInks.ice[1];
    else if (left < 0.95 && pbCellHash(i % wide, 7, seed) < 0.16 && ((i / wide) | 0) % 9 < 6)
      out[i] = pbMixInk(was[i], pbInks.ice[5], 0.55);
  }
  return out;
}

/** A canvas of a picture's inks. */
function pbToCanvas(inks, wide, high, canvas = document.createElement('canvas')) {
  if (canvas.width !== wide || canvas.height !== high) Object.assign(canvas, { width: wide, height: high });
  canvas.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(inks.buffer), wide, high), 0, 0);
  return canvas;
}

/**
 * Cuts a picture into its pieces, each with the colour of its broken edge.
 * @returns {{ canvas: HTMLCanvasElement, x: number, y: number }[]} each with its middle, from the picture's middle and its foot
 */
function pbCutUp(inks, { wide, high, foot }, pieces, edge) {
  const boxes = new Map();
  for (let i = 0; i < inks.length; i++) {
    if (!inks[i] || !pieces[i]) continue;
    const x = i % wide,
      y = (i / wide) | 0,
      box = boxes.get(pieces[i]) || { x0: x, x1: x, y0: y, y1: y };
    boxes.set(pieces[i], { x0: Math.min(box.x0, x), x1: Math.max(box.x1, x), y0: Math.min(box.y0, y), y1: Math.max(box.y1, y) });
  }
  return [...boxes].map(([piece, { x0, x1, y0, y1 }]) => {
    const w = x1 - x0 + 1,
      h = y1 - y0 + 1,
      cut = new Uint32Array(w * h),
      isIn = (x, y) => x >= x0 && x <= x1 && y >= y0 && y <= y1 && inks[y * wide + x] && pieces[y * wide + x] === piece;
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++)
        if (isIn(x, y))
          cut[(y - y0) * w + x - x0] = isIn(x - 1, y) && isIn(x + 1, y) && isIn(x, y - 1) && isIn(x, y + 1) ? inks[y * wide + x] : edge;
    return { cut, canvas: pbToCanvas(cut, w, h), x: (x0 + x1 + 1) / 2 - wide / 2, y: (y0 + y1 + 1) / 2 - foot };
  });
}
