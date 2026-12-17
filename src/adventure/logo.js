// The Asterra logo, drawn in code as pixel art (original; no font, no picture file): six chunky gold letters with an inked edge
// and a thick lower lip, the first and last a little taller, over a red ribbon that says ADVENTURE.
// logoPixels() is plain arithmetic (it also runs in Node, to look at the logo without a browser); logoCanvas() is for the page.
const CAP = 28,
  TALL = 34,
  ST = 6; // cap height, the bookend letters' height, a stem's width

function grid(w, h) {
  const a = new Uint8Array(w * h);
  return {
    w,
    h,
    a,
    get: (x, y) => (x >= 0 && y >= 0 && x < w && y < h ? a[y * w + x] : 0),
    set(x, y, v = 1) {
      if (x >= 0 && y >= 0 && x < w && y < h) a[y * w + x] = v;
    },
  };
}
// a filled box with rounded corners (r), into g
function rbox(g, x, y, w, h, r = 2, v = 1) {
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const cx = i < r ? r - i - 0.5 : i >= w - r ? i - (w - r) + 0.5 : 0,
        cy = j < r ? r - j - 0.5 : j >= h - r ? j - (h - r) + 0.5 : 0;
      if (cx * cx + cy * cy <= r * r) g.set(x + i, y + j, v);
    }
}
// each letter: (g, x, top, height) -> its width
const LETTER = {
  H(g, x, y, h) {
    rbox(g, x, y, ST, h);
    rbox(g, x + 16, y, ST, h);
    rbox(g, x + 3, y + Math.round(h / 2) - 3, 16, 6, 0);
    return 22;
  },
  O(g, x, y, h) {
    rbox(g, x, y, 22, h, 9);
    rbox(g, x + ST, y + ST, 10, h - 2 * ST, 4, 0);
    return 22;
  },
  L(g, x, y, h) {
    rbox(g, x, y, ST, h);
    rbox(g, x, y + h - 6, 17, 6);
    return 17;
  },
  E(g, x, y, h) {
    rbox(g, x, y, ST, h);
    rbox(g, x, y, 18, 6);
    rbox(g, x, y + h - 6, 18, 6);
    rbox(g, x + 3, y + Math.round(h / 2) - 3, 12, 6, 2);
    return 18;
  },
  N(g, x, y, h) {
    rbox(g, x, y, ST, h);
    rbox(g, x + 16, y, ST, h);
    for (let j = 0; j < h; j++) {
      const u = j / (h - 1),
        x0 = Math.round(3 + u * 10);
      for (let i = 0; i < 6; i++) g.set(x + x0 + i, y + j);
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
const hex = (c) => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];

export function logoPixels() {
  const word = 'ASTERRA',
    GAP = 3,
    PAD = 6,
    top = PAD + 3;
  const widths = [22, 22, 17, 17, 18, 22],
    WW = widths.reduce((a, b) => a + b, 0) + GAP * (word.length - 1),
    W = WW + PAD * 2,
    H = top + TALL + 3 + 6 + 19;
  const m = grid(W, H);
  {
    let x = PAD;
    [...word].forEach((ch, i) => {
      const tall = i === 0 || i === word.length - 1,
        h = tall ? TALL : CAP,
        y = tall ? top - 3 : top;
      x += LETTER[ch](m, x, y, h) + GAP;
    });
  }
  // the ink round the letters (2 px, corners cut), and the lip under them (the ink carried 4 px down)
  const ink = grid(W, H),
    lip = grid(W, H);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      if (!m.get(x, y)) continue;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (Math.abs(dx) + Math.abs(dy) < 4) ink.set(x + dx, y + dy);
    }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (ink.get(x, y)) for (let k = 1; k <= 4; k++) lip.set(x, y + k, k);
  const out = new Uint8ClampedArray(W * H * 4),
    put = (x, y, c, a = 255) => {
      if (x < 0 || y < 0 || x >= W || y >= H) return;
      const o = (y * W + x) * 4;
      out[o] = c[0];
      out[o + 1] = c[1];
      out[o + 2] = c[2];
      out[o + 3] = a;
    };
  const INK = hex('#181b3a'),
    LIP = [hex('#2c3a8c'), hex('#2c3a8c'), hex('#243074'), hex('#161a40')];
  const BANDS = [hex('#fff4c8'), hex('#ffe58a'), hex('#ffd24a'), hex('#ffbe2e'), hex('#f79f1c'), hex('#e8820f')],
    HI = hex('#fffdf0'),
    LO = hex('#b85c0a');
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      if (m.get(x, y)) {
        const u = (y - (top - 3)) / (TALL - 1);
        let c = BANDS[Math.max(0, Math.min(BANDS.length - 1, Math.floor(u * BANDS.length + ((x + y) % 2 ? 0.18 : -0.18))))]; // (bands, their edges dithered)
        if (!m.get(x, y - 1) || !m.get(x - 1, y)) c = HI;
        else if (!m.get(x, y + 1) || !m.get(x + 1, y)) c = LO;
        put(x, y, c);
      } else if (ink.get(x, y)) put(x, y, INK);
      else if (lip.get(x, y)) put(x, y, LIP[lip.get(x, y) - 1]);
    }
  // the ribbon: ADVENTURE in cream on red, its two tails folded back
  const txt = 'ADVENTURE',
    TW = txt.length * 5 + (txt.length - 1) * 2,
    RW = TW + 18,
    RH = 13,
    rx = Math.round((W - RW) / 2),
    ry = top + TALL + 3 + 2;
  const RED = hex('#e8341c'),
    REDD = hex('#a81e10'),
    REDL = hex('#ff6a4a'),
    FOLD = hex('#6e120a'),
    CREAM = hex('#fff6dc');
  for (const s of [-1, 1])
    for (let j = 0; j < RH; j++)
      for (let i = 0; i < 11; i++) {
        // the tails, a notch cut in each end
        const x = s < 0 ? rx - 8 + i : rx + RW + 7 - i,
          y = ry + 4 + j,
          notch = i < Math.min(j, RH - 1 - j) * 0.9;
        if (!notch) put(x, y, j === 0 || j === RH - 1 || i === Math.ceil(Math.min(j, RH - 1 - j) * 0.9) ? INK : REDD);
      }
  for (const s of [-1, 1])
    for (let j = 0; j < 4; j++) for (let i = 0; i <= j; i++) put(s < 0 ? rx + 2 - i : rx + RW - 3 + i, ry + RH + j - (j ? 0 : 0), FOLD); // (the dark fold under each end)
  for (let j = -1; j <= RH; j++)
    for (let i = -1; i <= RW; i++) {
      const edge = j < 0 || j >= RH || i < 0 || i >= RW;
      if (edge && (i < 0 || i >= RW) && (j < 0 || j >= RH)) continue;
      put(rx + i, ry + j, edge ? INK : j === 0 ? REDL : j >= RH - 2 ? REDD : RED);
    }
  {
    let x = rx + 9;
    for (const ch of txt) {
      SMALL[ch].forEach((row, j) =>
        [...row].forEach((p, i) => {
          if (p === 'X') {
            put(x + i, ry + 3 + j + 1, REDD);
            put(x + i, ry + 3 + j, CREAM);
          }
        }),
      );
      x += 7;
    }
  }
  // two glints
  const star = (cx, cy, r) => {
    for (let k = -r; k <= r; k++) {
      put(cx + k, cy, HI);
      put(cx, cy + k, HI);
    }
    put(cx, cy, [255, 255, 255]);
  };
  star(PAD + WW - 2, top - 4, 3);
  star(PAD + 25, top + 1, 2);
  return { w: W, h: H, data: out };
}
export function logoCanvas() {
  const L = logoPixels(),
    c = document.createElement('canvas');
  c.width = L.w;
  c.height = L.h;
  c.getContext('2d').putImageData(new ImageData(L.data, L.w, L.h), 0, 0);
  return c;
}
