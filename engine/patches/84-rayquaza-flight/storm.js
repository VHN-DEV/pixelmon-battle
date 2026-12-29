// Engine patch 84-rayquaza-flight: the storm of Rayquaza's Twister (twister.js), drawn live in the pixels Rayquaza itself is drawn in: a whirl
// of black cloud seen from above at a slant, as high here and low there as the wind has heaped it up, so that the body flying in it is hidden
// by what really stands before it; the whirlwind that hangs from it; and the gold of the whiskers, which the clouds round them catch.

/** What it is drawn in, darkest to lightest: black cloud, and the same with more and more golden light on it. */
const PB_RQ_CLOUD = [
  ['#07080e', '#0f111b', '#1b1f30', '#2c3249', '#464d6b', '#6f7899'],
  ['#08080f', '#12121c', '#22212e', '#443a3c', '#93703c', '#dcae4a'],
  ['#0d0a10', '#20171c', '#4a331f', '#9c681c', '#eaad30', '#ffe06a'],
  ['#1a1012', '#55331a', '#b0761c', '#f6ba36', '#ffe878', '#fffdec'],
];
/** Its measures, in pixels of the art: the clouds' half width and height, the round it flies in them (half), how high over their floor, how flat a circle is seen; and the room under its foot and over the clouds' middle. */
const PB_RQ_STORM = { w: 268, reach: 130, out: 102, high: 18, round: 61, body: 10, flat: 0.38, foot: 18, over: 64 };
/** The clouds are worked out once, by the way round (512 to a turn) and how far out (128 to `out`), and then only turned. */
const PB_RQ_WHIRL = { turn: 512, out: 128, rows: 162 };

/** Noise that repeats every 128 px, 0..1. puffs: round heaps of cloud; soft: more of it here, less there. */
const pbRqNoise = (() => {
  const N = 128, wrap = (i, n) => ((i % n) + n) % n, draws = new Map();
  /** A draw of its own for each of n x n cells. */
  const cellsOf = (n, seed) => {
    const key = seed * 100 + n;
    if (!draws.has(key)) draws.set(key, Float32Array.from({ length: n * n }, (_, i) => pbLmNoise((i % n) * 57 + Math.floor(i / n) * 131 + seed * 977)));
    return draws.get(key);
  };
  /** Balls, one in each of n x n cells: how high the nearest is here. */
  const balls = (x, y, n, seed) => {
    const cx = (x / N) * n, cy = (y / N) * n, across = cellsOf(n, seed), along = cellsOf(n, seed + 1);
    let near = 1;
    for (let gy = Math.floor(cy) - 1; gy <= cy + 1; gy++)
      for (let gx = Math.floor(cx) - 1; gx <= cx + 1; gx++) {
        const cell = wrap(gy, n) * n + wrap(gx, n);
        near = Math.min(near, (gx + across[cell] - cx) ** 2 + (gy + along[cell] - cy) ** 2);
      }
    return Math.sqrt(1 - near);
  };
  const smooth = (x, y, n, seed) => {
    const cx = (x / N) * n, cy = (y / N) * n, gx = Math.floor(cx), gy = Math.floor(cy), u = pbRqEase(cx - gx, 0, 1), v = pbRqEase(cy - gy, 0, 1), cells = cellsOf(n, seed);
    const at = (i, j) => cells[wrap(gy + j, n) * n + wrap(gx + i, n)];
    return pbLmLerp(pbLmLerp(at(0, 0), at(1, 0), u), pbLmLerp(at(0, 1), at(1, 1), u), v);
  };
  const map = (height) => {
    const cells = new Float32Array(N * N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) cells[y * N + x] = height(x, y);
    return (u, w) => {
      const x = Math.floor(u), y = Math.floor(w), a = u - x, c = w - y, x0 = x & 127, x1 = (x + 1) & 127, y0 = (y & 127) * N, y1 = ((y + 1) & 127) * N;
      return (cells[y0 + x0] * (1 - a) + cells[y0 + x1] * a) * (1 - c) + (cells[y1 + x0] * (1 - a) + cells[y1 + x1] * a) * c;
    };
  };
  let made = null;
  return () => (made ||= { puffs: map((x, y) => 0.6 * balls(x, y, 7, 1) + 0.28 * balls(x, y, 15, 3) + 0.12 * balls(x, y, 31, 5)), soft: map((x, y) => 0.6 * smooth(x, y, 4, 7) + 0.4 * smooth(x, y, 9, 8)) });
})();

/** The clouds by way and distance. much: how much of them is there (0..1 and more); high: how high that is heaped up, px. And of each spot under them: which way, how far out. */
const pbRqWhirl = (() => {
  const { reach, out, high: HIGH, round } = PB_RQ_STORM, { turn: TURN, out: OUT, rows } = PB_RQ_WHIRL, side = reach * 2 + 1, clamp = (n) => Math.min(1, Math.max(0, n));
  let made = null;
  return () => {
    if (made) return made;
    const { puffs, soft } = pbRqNoise(), much = new Float32Array(TURN * rows), high = new Float32Array(TURN * rows), way = new Float32Array(side * side), far = new Float32Array(side * side);
    for (let row = 12; row < rows; row++)
      for (let i = 0; i < TURN; i++) {
        // (drawn out by the wind: long the way it blows, thin across it, and torn at the edge)
        const p = row / OUT, a = i / TURN, wisp = soft(a * 384 + 30, p * 46), swell = 0.5 + 0.5 * Math.cos(4 * Math.PI * a), dug = (p - round / out) / 0.15;
        const eye = clamp((p - 0.13 - 0.14 * wisp) / 0.16), rim = clamp((0.74 + 0.62 * wisp - p) / 0.3);
        much[row * TURN + i] = eye * rim * (2 - rim) * (0.6 + 0.26 * swell + 0.6 * (soft(a * 256, p * 84) - 0.5));
        // (where it flies it has dug a trench in them, which is closed over again here and there)
        const isOpen = 1 - clamp((soft(a * 256 + 70, p * 40 + 40) - 0.5) / 0.1);
        high[row * TURN + i] = HIGH * (0.3 + 0.95 * puffs(a * 256, p * 118 + 7)) * (1.12 - 0.3 * p) * (1 - 0.78 * isOpen * Math.exp(-dug * dug));
      }
    for (let d = -reach, at = 0; d <= reach; d++) for (let x = -reach; x <= reach; x++, at++) (way[at] = Math.atan2(d, x)), (far[at] = Math.hypot(x, d));
    return (made = { much, high, way, far, side });
  };
})();

/** 4 x 4 thresholds, -0.5..0.5, that mix two tones where one goes over into the other. */
const PB_RQ_DITHER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((n) => (n + 0.5) / 16 - 0.5);

/**
 * A storm `sky` px of the art over the ground, its layers as canvases (`h` px high, `foot` of them under the middle of its foot):
 * clouds, over (what of them stands before the body), back and front (the whirlwind, behind and before the foe), gold (what shines by itself).
 */
function pbRqStorm(sky) {
  const { w: W, reach, out: OUT, high: HIGH, round, body, flat, foot: FOOT, over: OVER } = PB_RQ_STORM, H = Math.ceil(sky + FOOT + OVER), TAU = Math.PI * 2, cx = W / 2, base = H - FOOT, mid = base - sky;
  const layers = Object.fromEntries(
    ['clouds', 'over', 'back', 'front', 'gold'].map((name) => {
      const ctx = Object.assign(document.createElement('canvas'), { width: W, height: H }).getContext('2d'), image = ctx.createImageData(W, H);
      return [name, { ctx, image, pixels: new Uint32Array(image.data.buffer) }];
    }),
  );
  const inks = PB_RQ_CLOUD.map((tones) => tones.map((hex) => pbRqColour([1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)))));
  const ink = (light, tone) => inks[Math.max(0, Math.min(3, Math.round(light)))][Math.max(0, Math.min(5, Math.round(tone)))];
  const { clouds, over, back, front, gold } = Object.fromEntries(Object.entries(layers).map(([name, { pixels }]) => [name, pixels]));
  const whirl = pbRqWhirl(), { puffs, soft } = pbRqNoise(), high = new Float32Array(whirl.side ** 2), under = new Int16Array(W);

  /** The clouds. gather, scatter: 0..1, drawn together and torn apart; round: where its head is; whiskers, flash: 0..1, their light; flashAt: {x, d}, where. */
  const drawClouds = ({ gather, scatter, side, round: head, whiskers, flash, flashAt }, spin) => {
    const { turn: TURN, out: ROWS, rows } = PB_RQ_WHIRL, here = gather * (1 - scatter), less = (1 - here) * 0.95, wide = (ROWS / OUT) / (1.3 - 0.3 * here), { way, far, side: across } = whirl;
    for (let at = 0; at < high.length; at++) {
      const row = Math.floor(far[at] * wide);
      if (row < 12 || row >= rows) { high[at] = 0; continue; }
      const cell = row * TURN + (Math.floor((side * way[at] / TAU + 0.44 * Math.log(far[at] / OUT + 0.12) - spin * 0.8) * TURN) & (TURN - 1)), much = whirl.much[cell] - less;
      high[at] = much > 0.03 ? Math.min(1, much * 1.6) * whirl.high[cell] : 0;
    }
    under.fill(-1);
    for (let sx = 6; sx < W - 6; sx++) {
      const x = sx - cx;
      // (from the front to the back: only what stands up over what is before it is seen)
      for (let d = reach - 6, seen = H; d >= 6 - reach; d--) {
        const at = (d + reach) * across + x + reach, h = high[at];
        // (whole again, its near edge is a clean one)
        if (h <= (d > 0 && less < 0.1 ? 3 : 0.5)) continue;
        const floor = mid + d * flat, y = Math.max(0, Math.round(floor - h)), bottom = Math.min(seen - 1, Math.round(floor));
        if (under[sx] < 0) under[sx] = bottom;
        if (y >= seen) continue;
        seen = y;
        const mix = PB_RQ_DITHER[(sx & 3) + ((y & 3) << 2)] * 0.45, slope = (h - high[at - 2 * across - 2]) * 0.42 + (h - high[at - 5 * across - 4]) * 0.16;
        let light = flash > 0.05 ? flash * 1.4 * Math.exp(-((x - flashAt.x) ** 2 + (d - flashAt.d) ** 2) / 620) : 0;
        if (whiskers) {
          const behind = ((((side * (head - way[at])) % TAU) + TAU + 0.4) % TAU) - 0.4, off = (far[at] - round) / 15;
          if (behind < 2.6) light += whiskers * 1.05 * Math.exp(-off * off) * (behind < 0 ? 1 + behind / 0.4 : 1 - behind / 2.6);
        }
        const tone = 1.1 + (h / HIGH) * 1.8 + slope + mix, thin = h > 3 ? 0xffffffff : h > 1.6 ? 0xb0ffffff : 0x60ffffff;
        for (let py = y; py <= bottom; py++) {
          const colour = (ink(light * 3 + mix * 0.7, py === y ? tone + 0.3 : tone - (py - y) * 0.2) & thin) >>> 0;
          clouds[py * W + sx] = colour;
          if (h > body + 0.5 && py < floor - body * 0.45) over[py * W + sx] = colour;
        }
      }
    }
  };

  /** The whirlwind, on the ground with a skirt of dust round its foot. down: 0..1, how far it has come down; foot, head: its half width there, px; thin: 0..1, blown away. */
  const drawWhirlwind = ({ down, foot, head, thin, side, flash }, spin, t) => {
    const from = sky * (1 - down), wide = [], lean = [];
    for (let up = 0; up <= sky + 1; up++) {
      const v = Math.min(1, up / sky);
      wide.push((foot + (head - foot) * (0.3 * v + 0.7 * v ** 2.2)) * (down < 1 ? Math.min(1, 0.12 + Math.max(0, up - from) / 26) : 1) + (down < 1 ? 0 : foot * 0.6 * Math.exp(-up / 5)));
      lean.push(cx + Math.sin(t * 0.07 + v * 3) * foot * 0.4 * Math.sin(v * Math.PI));
    }
    for (const isFront of [false, true]) {
      const pixels = isFront ? front : back, near = isFront ? 1 : -1;
      for (let sx = Math.max(1, Math.floor(cx - head - 10)); sx < Math.min(W - 1, cx + head + 10); sx++)
        for (let y = under[sx] < 0 ? Math.round(mid) : under[sx]; y < H; y++) {
          // which of its rings is seen here, and where on it
          let up = base - y, across = 0, r = 1;
          for (let i = 0; i < 4; i++) {
            const ring = Math.max(0, Math.min(wide.length - 1, Math.round(up)));
            (r = wide[ring]), (across = (sx + 0.5 - lean[ring]) / r);
            if (Math.abs(across) >= 1.15) break;
            up = base - y + near * Math.sqrt(Math.max(0, 1 - across * across)) * r * flat;
          }
          const edge = Math.abs(across), v = up / sky;
          if (edge >= 1.15 || up < Math.max(0, from - 2) || up > sky) continue;
          const a = Math.asin(Math.max(-1, Math.min(1, across))) / TAU, turn = side * (isFront ? a : 0.5 - a), coil = (turn + v * 0.9 + spin * 2) * 128, ribbon = 2 * turn + v * 2.6 + spin * 4, bulge = Math.cos(TAU * ribbon);
          if (edge > 0.84 + 0.1 * bulge + 0.34 * Math.max(0, soft(coil * 1.5 + 9, up * 0.9) - 0.35)) continue;
          const mix = PB_RQ_DITHER[(sx & 3) + ((y & 3) << 2)], n = puffs(coil, up * 1.7);
          if (n * 0.7 + soft(coil + 40, up * 1.1) * 0.6 - 0.4 - thin * 1.1 + (isFront ? 0 : 0.2) < mix * 0.12) continue;
          // golden ribbons wind up it, as jagged as lightning
          const jag = ribbon + (pbLmNoise(Math.floor(up / 3) + Math.floor(t / 3) * 31) - 0.5) * 0.09, off = Math.abs(jag - Math.floor(jag) - 0.5) * Math.PI * r, at = y * W + sx;
          const tone = 1.9 + (n - puffs(coil - side * 3, up * 1.7 + 4)) * 6 + (n - 0.6) * 4 - 0.9 * bulge - across * 1.1 - (isFront ? 0 : 1.2) - 2.2 * v ** 2 + mix * 0.5;
          // (in front, low down, the foe is seen between its coils)
          const veil = isFront ? 255 - 45 * Math.round(4 * (1 - pbRqEase(v, 0.1, 0.55)) * pbRqEase(bulge, -0.5, 0.5)) : 255;
          pixels[at] = ink((Math.exp(-(off * off) / 40) * (isFront ? 1 : 0.7) + flash * 0.5 * v) * 2.6, tone) & ((veil << 24) | 0xffffff);
          if (off < 1.8 && !thin) (pixels[at] = inks[3][off < 0.8 ? 5 : 4]), isFront && (gold[at] = pixels[at]);
        }
    }
  };

  /** Lightning through `points`, `wide` px at each (1..3), hidden where the clouds are over it. */
  const drawLightning = (points, wide) => {
    const plot = (x, y, tone) => {
      const at = y * W + x;
      if (x > 0 && x < W && y > 0 && y < H && !over[at] && (tone === 5 || !gold[at])) gold[at] = inks[3][tone];
    };
    for (let i = 1; i < points.length; i++) {
      const from = points[i - 1], to = points[i], steps = Math.ceil(Math.max(1, Math.abs(to.x - from.x), Math.abs(to.y - from.y))), core = wide(i / points.length);
      for (let j = 0; j < steps; j++) {
        const x = Math.round(pbLmLerp(from.x, to.x, j / steps)), y = Math.round(pbLmLerp(from.y, to.y, j / steps));
        for (let dx = -core; dx <= core; dx++) for (let dy = -core; dy <= core; dy++) {
          const far = Math.abs(dx) + Math.abs(dy);
          if (far <= core) plot(x + dx, y + dy, far < core ? 5 : core > 1 ? 4 : 3);
        }
      }
    }
  };

  /** Its whiskers: two golden lightnings after its head, on either side of its body. */
  const drawWhiskers = ({ side, round: head }, t) => {
    for (const [n, out] of [1.2, 0.82].entries()) {
      const draw = Math.floor(t / 2) * 17 + n * 400, legs = 22;
      const points = Array.from({ length: legs + 1 }, (_, i) => {
        const u = i / legs, a = head - side * u * 2.6, free = Math.min(1, u * 5), r = round * (1 + (out - 1) * free) + (pbLmNoise(draw + i) - 0.5) * 8 * free;
        return { x: cx + Math.cos(a) * r, y: mid + Math.sin(a) * r * flat - body - 2 + (pbLmNoise(draw + i + 60) - 0.5) * 3.4 * free };
      });
      drawLightning(points, (u) => (u < 0.12 ? 2 : 1));
    }
  };

  /** The bolt that comes down the whirlwind at the last. */
  const drawBolt = (t) => {
    const draw = Math.floor(t / 3) * 29, points = [];
    for (let i = 0; i <= 7; i++) points.push({ x: cx + (i < 7 ? (i % 2 ? 1 : -1) * (3 + 8 * pbLmNoise(draw + i)) : 0), y: pbLmLerp(mid + 0.8 * OUT * flat, base, (i + (i % 7 ? pbLmNoise(draw + i + 20) - 0.5 : 0) * 0.8) / 7) });
    drawLightning(points, () => 2);
    for (const i of [2, 4, 5]) {
      const way = pbLmNoise(draw + i + 50) < 0.5 ? -1 : 1, { x, y } = points[i];
      drawLightning([{ x, y }, { x: x + way * 8, y: y + 6 }, { x: x + way * 11, y: y + 17 }], () => 1);
    }
  };

  let drawn = -9, every = 2;
  return {
    h: H,
    /** Its picture at tick t, a new one every other tick, or every fourth where that takes the device long; `state`: what the three above ask for. */
    at(state, t) {
      if (t - drawn < every) return layers;
      drawn = t;
      const began = performance.now();
      for (const { pixels } of Object.values(layers)) pixels.fill(0);
      const spin = state.turned / TAU;
      drawClouds(state, spin);
      if (state.down) drawWhirlwind(state, spin, t);
      if (state.whiskers) drawWhiskers(state, t);
      if (state.strikes) drawBolt(t);
      for (const { ctx, image } of Object.values(layers)) ctx.putImageData(image, 0, 0);
      every = performance.now() - began > 9 ? 4 : 2;
      return layers;
    },
  };
}
