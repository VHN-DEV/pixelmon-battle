// The Asterra logo, drawn in code as pixel art (original; no font, no picture file): six chunky gold letters with an inked edge
// and a thick lower lip, the first and last a little taller, over a red ribbon that says ADVENTURE.
// logoPixels() is plain arithmetic (it also runs in Node, to look at the logo without a browser); logoCanvas() is for the page.
const CAP = 28,
  TALL = 34,
  STEM = 6; // cap height, the bookend letters' height, a stem's width

// A w x h grid of small numbers (0 = empty); get and set ignore cells outside it.
function grid(w, h) {
  const cells = new Uint8Array(w * h);
  return {
    w,
    h,
    a: cells,
    get: (x, y) => (x >= 0 && y >= 0 && x < w && y < h ? cells[y * w + x] : 0),
    set(x, y, value = 1) {
      if (x >= 0 && y >= 0 && x < w && y < h) cells[y * w + x] = value;
    },
  };
}
// a filled box with rounded corners (r), into g
function roundedBox(g, x, y, w, h, r = 2, value = 1) {
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const cornerDx = i < r ? r - i - 0.5 : i >= w - r ? i - (w - r) + 0.5 : 0,
        cornerDy = j < r ? r - j - 0.5 : j >= h - r ? j - (h - r) + 0.5 : 0;
      if (cornerDx * cornerDx + cornerDy * cornerDy <= r * r) g.set(x + i, y + j, value);
    }
}
// each letter: (g, x, top, height) -> its width
const LETTER = {
  H(g, x, top, height) {
    roundedBox(g, x, top, STEM, height);
    roundedBox(g, x + 16, top, STEM, height);
    roundedBox(g, x + 3, top + Math.round(height / 2) - 3, 16, 6, 0);
    return 22;
  },
  O(g, x, top, height) {
    roundedBox(g, x, top, 22, height, 9);
    roundedBox(g, x + STEM, top + STEM, 10, height - 2 * STEM, 4, 0);
    return 22;
  },
  L(g, x, top, height) {
    roundedBox(g, x, top, STEM, height);
    roundedBox(g, x, top + height - 6, 17, 6);
    return 17;
  },
  E(g, x, top, height) {
    roundedBox(g, x, top, STEM, height);
    roundedBox(g, x, top, 18, 6);
    roundedBox(g, x, top + height - 6, 18, 6);
    roundedBox(g, x + 3, top + Math.round(height / 2) - 3, 12, 6, 2);
    return 18;
  },
  N(g, x, top, height) {
    roundedBox(g, x, top, STEM, height);
    roundedBox(g, x + 16, top, STEM, height);
    for (let j = 0; j < height; j++) {
      const fraction = j / (height - 1),
        x0 = Math.round(3 + fraction * 10);
      for (let i = 0; i < 6; i++) g.set(x + x0 + i, top + j);
    }
    return 22;
  },
};
// ADVENTURE's letters, 5 x 7
const SMALL = {
  A: ['.XXX.', 'X...X', 'X...X', 'XXXXX', 'X...X', 'X...X', 'X...X'],
  D: ['XXXX.', 'X...X', 'X...X', 'X...X', 'X...X', 'X...X', 'XXXX.'],
  V: ['X...X', 'X...X', 'X...X', 'X...X', 'X...X', '.X.X.', '..X..'],
  E: ['XXXXX', 'X....', 'X....', 'XXXX.', 'X....', 'X....', 'XXXXX'],
  N: ['X...X', 'XX..X', 'X.X.X', 'X.X.X', 'X..XX', 'X...X', 'X...X'],
  T: ['XXXXX', '..X..', '..X..', '..X..', '..X..', '..X..', '..X..'],
  U: ['X...X', 'X...X', 'X...X', 'X...X', 'X...X', 'X...X', '.XXX.'],
  R: ['XXXX.', 'X...X', 'X...X', 'XXXX.', 'X.X..', 'X..X.', 'X...X'],
};
// a '#rrggbb' colour as [r, g, b]
const hex = (color) => [parseInt(color.slice(1, 3), 16), parseInt(color.slice(3, 5), 16), parseInt(color.slice(5, 7), 16)];

/** The logo as { w, h, data }: its size in pixels and its RGBA pixels, transparent round it. */
export function logoPixels() {
  const word = 'ASTERRA',
    GAP = 3,
    PAD = 6,
    top = PAD + 3;
  const widths = [22, 22, 17, 17, 18, 22],
    wordWidth = widths.reduce((sum, width) => sum + width, 0) + GAP * (word.length - 1),
    W = wordWidth + PAD * 2,
    H = top + TALL + 3 + 6 + 19;
  const letters = grid(W, H);
  {
    let x = PAD;
    [...word].forEach((letter, i) => {
      const isTall = i === 0 || i === word.length - 1,
        height = isTall ? TALL : CAP,
        y = isTall ? top - 3 : top;
      x += LETTER[letter](letters, x, y, height) + GAP;
    });
  }
  // the ink round the letters (2 px, corners cut), and the lip under them (the ink carried 4 px down)
  const ink = grid(W, H),
    lip = grid(W, H);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      if (!letters.get(x, y)) continue;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (Math.abs(dx) + Math.abs(dy) < 4) ink.set(x + dx, y + dy);
    }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (ink.get(x, y)) for (let k = 1; k <= 4; k++) lip.set(x, y + k, k);
  const out = new Uint8ClampedArray(W * H * 4),
    putPixel = (x, y, color, alpha = 255) => {
      if (x < 0 || y < 0 || x >= W || y >= H) return;
      const offset = (y * W + x) * 4;
      out[offset] = color[0];
      out[offset + 1] = color[1];
      out[offset + 2] = color[2];
      out[offset + 3] = alpha;
    };
  const INK = hex('#181b3a'),
    LIP = [hex('#2c3a8c'), hex('#2c3a8c'), hex('#243074'), hex('#161a40')];
  const BANDS = [hex('#fff4c8'), hex('#ffe58a'), hex('#ffd24a'), hex('#ffbe2e'), hex('#f79f1c'), hex('#e8820f')],
    HIGHLIGHT = hex('#fffdf0'),
    SHADE = hex('#b85c0a');
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      if (letters.get(x, y)) {
        const fraction = (y - (top - 3)) / (TALL - 1);
        let color = BANDS[Math.max(0, Math.min(BANDS.length - 1, Math.floor(fraction * BANDS.length + ((x + y) % 2 ? 0.18 : -0.18))))]; // (bands, their edges dithered)
        if (!letters.get(x, y - 1) || !letters.get(x - 1, y)) color = HIGHLIGHT;
        else if (!letters.get(x, y + 1) || !letters.get(x + 1, y)) color = SHADE;
        putPixel(x, y, color);
      } else if (ink.get(x, y)) putPixel(x, y, INK);
      else if (lip.get(x, y)) putPixel(x, y, LIP[lip.get(x, y) - 1]);
    }
  // the ribbon: ADVENTURE in cream on red, its two tails folded back
  const ribbonText = 'ADVENTURE',
    TEXT_WIDTH = ribbonText.length * 5 + (ribbonText.length - 1) * 2,
    RIBBON_WIDTH = TEXT_WIDTH + 18,
    RIBBON_HEIGHT = 13,
    ribbonX = Math.round((W - RIBBON_WIDTH) / 2),
    ribbonY = top + TALL + 3 + 2;
  const RED = hex('#e8341c'),
    RED_DARK = hex('#a81e10'),
    RED_LIGHT = hex('#ff6a4a'),
    FOLD = hex('#6e120a'),
    CREAM = hex('#fff6dc');
  for (const side of [-1, 1])
    for (let j = 0; j < RIBBON_HEIGHT; j++)
      for (let i = 0; i < 11; i++) {
        // the tails, a notch cut in each end
        const x = side < 0 ? ribbonX - 8 + i : ribbonX + RIBBON_WIDTH + 7 - i,
          y = ribbonY + 4 + j,
          notch = i < Math.min(j, RIBBON_HEIGHT - 1 - j) * 0.9;
        if (!notch)
          putPixel(x, y, j === 0 || j === RIBBON_HEIGHT - 1 || i === Math.ceil(Math.min(j, RIBBON_HEIGHT - 1 - j) * 0.9) ? INK : RED_DARK);
      }
  // (j ? 0 : 0) below is always 0: it moves nothing
  for (const side of [-1, 1])
    for (let j = 0; j < 4; j++)
      for (let i = 0; i <= j; i++)
        putPixel(side < 0 ? ribbonX + 2 - i : ribbonX + RIBBON_WIDTH - 3 + i, ribbonY + RIBBON_HEIGHT + j - (j ? 0 : 0), FOLD); // (the dark fold under each end)
  for (let j = -1; j <= RIBBON_HEIGHT; j++)
    for (let i = -1; i <= RIBBON_WIDTH; i++) {
      const edge = j < 0 || j >= RIBBON_HEIGHT || i < 0 || i >= RIBBON_WIDTH;
      if (edge && (i < 0 || i >= RIBBON_WIDTH) && (j < 0 || j >= RIBBON_HEIGHT)) continue;
      putPixel(ribbonX + i, ribbonY + j, edge ? INK : j === 0 ? RED_LIGHT : j >= RIBBON_HEIGHT - 2 ? RED_DARK : RED);
    }
  {
    let x = ribbonX + 9;
    for (const letter of ribbonText) {
      SMALL[letter].forEach((row, j) =>
        [...row].forEach((cell, i) => {
          if (cell === 'X') {
            putPixel(x + i, ribbonY + 3 + j + 1, RED_DARK);
            putPixel(x + i, ribbonY + 3 + j, CREAM);
          }
        }),
      );
      x += 7;
    }
  }
  // two glints
  const drawGlint = (cx, cy, radius) => {
    for (let k = -radius; k <= radius; k++) {
      putPixel(cx + k, cy, HIGHLIGHT);
      putPixel(cx, cy + k, HIGHLIGHT);
    }
    putPixel(cx, cy, [255, 255, 255]);
  };
  drawGlint(PAD + wordWidth - 2, top - 4, 3);
  drawGlint(PAD + 25, top + 1, 2);
  return { w: W, h: H, data: out };
}
/** The logo on a new canvas of its own size, one canvas pixel per logo pixel. */
export function logoCanvas() {
  const logo = logoPixels(),
    canvas = document.createElement('canvas');
  canvas.width = logo.w;
  canvas.height = logo.h;
  canvas.getContext('2d').putImageData(new ImageData(logo.data, logo.w, logo.h), 0, 0);
  return canvas;
}
