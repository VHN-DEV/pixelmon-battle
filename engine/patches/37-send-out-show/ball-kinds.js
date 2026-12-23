// The kinds of Poké Ball (engine patch 37-send-out-show): the colours and marks of each, after their pictures in the games: those of
// today as in Legends: Z-A, those of old Hisui, of wood and iron, as in Legends: Arceus. poke-ball.js draws them.
//
// A kind is { top, bottom, band, button, marks }: the colours of its upper and its lower half, of the band between them and of the
// button; and what is painted on it, [colour, where] each, the last one that holds on top. where(x, h, f) takes a place on the ball, in
// radii from its middle: x to the right, h up (below 0: the lower half) and f forward, to the button. The page names a Pokémon's kind
// (team.balls, src/offline/js/ball-choice.js).

function pbHexRgb(hex) {
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
}

/** Marks that kinds share. */
const PB_BALL_MARKS = {
  /** A round spot of the given radius (radians) round the direction [x, h, f]; the same on the left side too when it is mirrored. */
  spot: ([cx, ch, cf], radius, isMirrored) => {
    const length = Math.hypot(cx, ch, cf),
      least = Math.cos(radius);
    return (x, h, f) => ((isMirrored ? Math.abs(x) : x) * cx + h * ch + f * cf) / length > least;
  },
  /** Where both hold; where the first holds and the second does not. */
  both: (one, other) => (x, h, f) => one(x, h, f) && other(x, h, f),
  except: (one, other) => (x, h, f) => one(x, h, f) && !other(x, h, f),
  /** Between two heights. */
  ring: (from, to) => (x, h) => h > from && h < to,
  /** The grain of wood on the lower half. */
  grain: (x, h, f) => h < 0 && Math.sin(h * 26 + Math.sin(x * 5 + f * 2) * 1.6) > 0.72,
  /** The iron cap on top of a ball of Hisui. */
  cap: (x, h) => h > 0.95,
};

const PB_BALL_KINDS = (() => {
  const { spot, both, except, ring, grain, cap } = PB_BALL_MARKS,
    { abs, sin, atan2, hypot } = Math;
  const kind = (top, marks = [], { bottom = '#f4f4f8', band = '#26232a', button = '#fafafc' } = {}) => ({
    top: pbHexRgb(top),
    bottom: pbHexRgb(bottom),
    band: pbHexRgb(band),
    button: pbHexRgb(button),
    marks: marks.map(([colour, where]) => [pbHexRgb(colour), where]),
  });
  /** One of old Hisui: a wooden lower half unless it has its own, and iron fittings. */
  const hisui = (top, marks, { bottom = '#cbb36c', isWood = true } = {}) =>
    kind(top, [...marks, ...(isWood ? [['#a98d48', grain]] : []), ['#8b9096', cap]], { bottom, band: '#6f747b', button: '#9aa0a7' });

  const front = [0, 0.62, 0.78], // the middle of the upper half, seen from the front
    shoulders = [0.78, 0.56, 0.28];
  const heart = (size) => (x, h, f) => {
    const a = x / (0.4 * size),
      b = (h - 0.52) / (0.34 * size);
    return f > 0 && h > 0 && (a * a + b * b - 1) ** 3 < a * a * b ** 3;
  };
  const chevrons = (x, h, f) =>
    f > -0.3 &&
    h > 0.1 &&
    ((abs(x) > 0.3 && abs(h - 1.02 + abs(abs(x) - 0.62) * 1.5 + 0.2) < 0.1) || (abs(h - 0.32 - abs(x) * 0.1) < 0.05 && abs(x) > 0.62));
  /** Lightning's Z, on the front of the upper half. */
  const lightning = (x, h, f) => {
    const lean = x - (h - 0.6) * 0.5;
    return f > 0 && ((h > 0.62 && h < 0.84 && lean > -0.12 && lean < 0.36) || (h > 0.38 && h <= 0.66 && lean > -0.34 && lean < 0.14));
  };
  /** Rays of a star round the button: true outside them. */
  const beyondRays = (x, h, f) => atan2(hypot(x, h), f) > 0.95 + 0.42 * abs((((atan2(h, x) / Math.PI) * 4.5 + 9.25) % 2) - 1);
  const camouflage = (x, h, f, turn) =>
    sin(x * 6 + turn * 2 + sin(h * 7 + turn)) + sin(h * 8 + f * 4 + turn * 3) + sin(f * 6 - x * 3 + turn);

  return {
    // ---- the balls of today ----
    poke: kind('#e8301e'),
    great: kind('#1f7fc0', [['#ef4d38', (x, h, f) => h > 0.2 && h < 0.88 && f > -0.35 && abs(abs(x) - 0.84 + h * 0.34) < 0.13]]),
    ultra: kind('#46454a', [
      ['#fbc92c', (x, h, f) => h > 0 && ((f > -0.2 && abs(abs(x) - 0.55) < 0.13) || (abs(f + 0.32) < 0.13 && abs(x) < 0.68))],
    ]),
    master: kind('#6b46a6', [
      ['#d64f9f', spot(shoulders, 0.46, true)],
      [
        '#ffffff',
        (x, h, f) =>
          f > 0 && h > 0.36 && h < 0.72 && (abs(abs(x) - 0.25) < 0.05 || (abs(x) < 0.25 && abs(h - 0.44 - abs(x) * 0.95) < 0.07)),
      ],
    ]),
    premier: kind('#f6f6fa', [], { band: '#ee4a34' }),
    luxury: kind(
      '#37353a',
      [
        ['#e3b04a', ring(0.6, 0.93)],
        ['#d8432f', ring(0.68, 0.85)],
        ['#f6f2ec', (x, h) => abs(h) < 0.22],
        ['#dca33c', (x, h) => abs(h) < 0.13],
      ],
      { bottom: '#2b272e', band: '#dca33c', button: '#e8b53f' },
    ),
    dusk: kind(
      '#3a383d',
      [
        ['#3f8f43', spot([0, 0, 1], 0.92)],
        ['#6cc463', spot([0, 0, 1], 0.66)],
        ['#4fa552', (x, h) => abs(h) > 0.86],
        ['#4fa552', spot([1, 0, -0.1], 0.5, true)],
      ],
      { bottom: '#262029', band: '#ee6612', button: '#f07a1e' },
    ),
    net: kind('#2fa3a8', [
      [
        '#3b3a40',
        (x, h, f) =>
          h > 0 &&
          (abs(0.72 * abs(x) + 0.7 * h - 0.62) < 0.075 ||
            abs(0.86 * abs(x) - 0.5 * h - 0.42) < 0.07 ||
            (abs(x) < 0.07 && h > 0.86) ||
            (f < 0 && abs(x) < 0.08)),
      ],
    ]),
    dive: kind(
      '#58b2ea',
      [
        ['#e6f2f6', (x, h, f) => h > 0.56 + 0.17 * sin(atan2(x, f) * 4 + 0.9)],
        ['#58b2ea', (x, h) => h > 0.93],
        ['#7db6dd', (x, h, f) => h < -0.1 && h > -0.42 - 0.2 * sin(atan2(x, f) * 3)],
      ],
      { bottom: '#0f4f92' },
    ),
    nest: kind('#6f9c63', [
      ['#d6a566', ring(0.58, 0.82)],
      ['#d6a566', ring(0, 0.26)],
    ]),
    repeat: kind('#ee4a34', [
      ['#fbf04e', spot(front, 0.52)],
      ['#fbf04e', both(spot([0, 0, 1], 0.72), (x, h) => h > 0)],
      ['#fbf04e', ring(0.9, 1.1)],
      ['#38363b', spot(front, 0.3)],
      ['#38363b', ring(0.975, 1.1)],
    ]),
    timer: kind('#f6f6fa', [
      ['#ee4a34', (x) => abs(x) > 0.8],
      ['#38363b', ring(0.74, 1.1)],
      ['#ee4a34', (x, h, f) => h > 0.5 && f > -0.25 && abs(x - (h - 0.7) * 0.35) < 0.13],
    ]),
    heal: kind(
      '#efb4d4',
      [
        ['#fbf1a6', (x, h, f) => abs(atan2(hypot(x, h), f) - 1.12) < 0.2 && abs(x) > 0.42],
        ['#fbf1a6', ring(-0.74, -0.42)],
      ],
      { bottom: '#e79ac4', band: '#5aa6de', button: '#8f8bcf' },
    ),
    quick: kind('#f5ee32', [['#3f92e6', beyondRays]], { bottom: '#ecd92a' }),
    cherish: kind(
      '#e52c16',
      [
        ['#2b2529', (x, h, f) => abs(h) < 0.25 && f < 0.72],
        ['#e52c16', (x, h, f) => abs(h) < 0.05 && f < 0.6],
      ],
      { bottom: '#c8200f', button: '#ea3a22' },
    ),
    friend: kind('#30ab54', [
      ['#e0301c', spot([0.62, 0.42, 0.66], 0.17, true)],
      ['#e0301c', spot([0.34, 0.8, 0.5], 0.16, true)],
      ['#e0301c', spot([0.93, 0.3, 0.1], 0.16, true)],
      ['#fbc42e', spot([0, 0.9, 0.42], 0.17)],
    ]),
    level: kind('#fccb2c', [
      ['#403e43', ring(0.72, 1.1)],
      ['#ea4538', (x, h, f) => f > -0.1 && h > 0.4 && abs(x) < 0.4 && abs(h - 0.5 - abs(x) * 1.15) < 0.1],
    ]),
    lure: kind('#0f9fbc', [
      ['#f06a66', both(spot(front, 0.62), (x, h) => abs(x) < 0.16 + h * 0.5)],
      ['#f7cf4c', (x, h, f) => f > 0 && h > 0.42 && h < 0.8 && [-0.19, 0, 0.19].some((middle) => abs(x - middle) < 0.045)],
    ]),
    moon: kind('#59565b', [
      ['#24c3d6', (x, h, f) => h > 0 && abs(x) > 0.42 + abs(h - 0.36) * 0.7 && f > -0.55],
      ['#ffdd22', ring(0.72, 1.1)],
      ['#59565b', spot([0.2, 1, -0.12], 0.34)],
    ]),
    love: kind('#dc3a95', [
      ['#ffffff', heart(1.28)],
      ['#ffa6cb', heart(1)],
    ]),
    heavy: kind('#8b9294', [
      ['#0c56b4', spot([0.76, 0.62, 0.1], 0.36, true)],
      ['#0c56b4', spot([0.5, 0.3, 0.8], 0.18, true)],
    ]),
    fast: kind('#ea4f4c', [
      ['#fbd63c', (x, h, f) => abs(x) > 0.8 && f > -0.7],
      ['#fbd63c', lightning],
    ]),
    dream: kind(
      '#f9bcd8',
      [
        ['#ef6ba6', spot([0, 0.76, 0.6], 0.42)],
        ['#f9bcd8', (x, h, f) => h < 0 && h > -0.3 - 0.3 * abs(sin(atan2(x, f) * 1.5))],
      ],
      { bottom: '#7a50a6' },
    ),
    safari: kind('#d8883f', [
      ['#4f8258', (x, h, f) => h > 0 && camouflage(x, h, f, 0.4) > 0.55],
      ['#b3bd84', (x, h, f) => h > 0 && camouflage(x, h, f, 2.1) > 1.25],
      ['#f1cb8a', (x, h, f) => h > 0 && camouflage(x, h, f, 4.2) > 1.6],
    ]),
    sport: kind('#ef5640', [
      ['#ffffff', except(spot(front, 0.44), spot(front, 0.27))],
      ['#ef5640', (x, h, f) => f > 0 && abs(h - 0.62) < 0.05 && abs(x) > 0.2 && abs(x) < 0.5],
      ['#ffffff', spot(front, 0.17)],
    ]),
    park: kind('#f6d23c', [], { band: '#2b66d6', button: '#f08a2a' }),
    beast: kind(
      '#34489f',
      [
        ['#6fcbf5', (x, h, f) => abs(((atan2(x, f) / 0.62 + 50.5) % 1) - 0.5) > 0.44 || abs(((h / 0.36 + 50.5) % 1) - 0.5) > 0.44],
        ['#efd25a', (x, h, f) => f > -0.1 && abs(abs(x) - abs(h)) < 0.17 && abs(x) > 0.44 && abs(x) < 0.82],
      ],
      { bottom: '#4b2378' },
    ),
    strange: kind(
      '#5fd0ae',
      [
        ['#a5e6c0', (x, h) => abs(h) < 0.34],
        ['#d3f3cc', (x, h) => abs(h) < 0.2],
      ],
      { bottom: '#3c927f', band: '#12a0a8' },
    ),
    // ---- those of old Hisui ----
    hisuiPoke: hisui('#dc6410', []),
    hisuiGreat: hisui('#31468f', [['#f0741e', (x, h, f) => f > -0.4 && abs(h - 0.46 - 0.05 * sin(x * 30)) < 0.15 && abs(x) > 0.46]]),
    hisuiUltra: hisui('#322f33', [['#e8c22e', (x, h, f) => h > 0 && ((f > -0.3 && abs(abs(x) - 0.62) < 0.11) || abs(h - 0.88) < 0.03)]], {
      bottom: '#b4b8c2',
      isWood: false,
    }),
    feather: hisui('#2f97c2', [['#eefafc', chevrons]]),
    wing: hisui('#e2f5f8', [
      ['#2f8fbb', chevrons],
      ['#3f9cc6', both(spot(front, 0.17), (x, h) => abs(x) < 0.05 || h > 0.6)],
    ]),
    jet: hisui('#e2f5f8', [
      ['#36a3c4', ring(0, 0.34)],
      ['#2f8fbb', (x, h, f) => f > -0.4 && h > 0.2 && h < 0.78 && abs(x) > 0.3 && abs(((h * 9 - abs(x) * 3 + 20) % 1) - 0.5) < 0.2],
    ]),
    hisuiHeavy: hisui('#57565a', [['#38363b', spot(shoulders, 0.36, true)]], { bottom: '#2c2a31', isWood: false }),
    leaden: hisui(
      '#353136',
      [
        ['#4d4a50', spot(shoulders, 0.36, true)],
        ['#7c7a80', except(spot(front, 0.24), spot(front, 0.15))],
      ],
      { bottom: '#46444a', isWood: false },
    ),
    gigaton: hisui(
      '#2d292e',
      [
        ['#5e5b61', (x, h, f) => abs(h) > 0.16 && camouflage(x * 2, h * 2, f * 2, 1.3) > 1.7],
        ['#4d4a50', spot(shoulders, 0.34, true)],
        ['#8a888e', except(spot(front, 0.24), spot(front, 0.15))],
      ],
      { bottom: '#262329', isWood: false },
    ),
    origin: hisui(
      '#ea3324',
      [
        ['#ff6a55', (x, h, f) => h > 0 && sin(x * 4.2 + 1) + sin(h * 5 + f * 3) > 0.9],
        ['#c42318', (x, h, f) => h > 0 && sin(x * 5 - f * 3) + sin(h * 6 + 2) > 1.1],
      ],
      { bottom: '#8f1f18', isWood: false },
    ),
  };
})();

/** The kind of ball a Pokémon is in: its own (the page's), its trainer's (the engine's cosmetics: 'b-great'), or a Poké Ball. */
function pbBallKindOf(team, mon) {
  const key = [mon.pbBall, team.rkBall?.id.slice(2)].find((name) => Object.hasOwn(PB_BALL_KINDS, name ?? ''));
  return key ?? 'poke';
}
