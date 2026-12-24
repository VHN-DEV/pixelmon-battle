// Engine patch 66-gengar-moves: Gengar's moves drawn with the effects and the poses of XxAlexsmashxX's Smash sheet: the atlas
// public/assets/fx/gengar-smash.png (tools/sprites/gengar-smash-fx.js) and the extra poses of patch 25-sheet-art
// (tools/sprites/gengar-smash.js).
//
// None of its moves is new: each is a look of its own (PB_GG_LOOKS, patch 54) of a move it has, with the move's own name, power, range,
// cooldown and effects; for everybody else the move stays as it was. Those marked * are the engine's own playing, acted out in the
// sheet's poses and with its effects added; the others are played anew here.
//
//   out of the shadows (shadow-looks.js)
//     Shadow Punch      its fist, wrapped in shadow, goes into a hole in the air, and comes out of others round the target, three times.
//     Shadow Claw       it glides in and tears the target twice with claws of shadow.
//     Lick              it sinks into its shadow, which slips over to the target, and comes up before it, tongue out.
//     Phantom Force     it sinks into a pool of shadow, which spreads under the target; it drills up out of it, and its shadow bursts.
//     Sucker Punch *    it shrinks to nothing, and is there, before the target, as large as ever.
//   out of its eyes (spook-looks.js)
//     Hypnosis          rings out of its eyes, pink to blue, that open as they go.
//     Confuse Ray       it turns head over heels and flings glowing orbs round itself; they go round the target, and into it.
//     Will-O-Wisp       six ghost fires light up round it, drift over one by one, and burst on the target.
//     Hex               a hole opens before it, and out of that its own face, which grows as it flies, and closes on the target.
//     Scary Face        its face, dark red and as large as a wall, rises out of the ground before the target.
//     Taunt             it laughs at the target, and puts out its tongue.
//   the engine's own playing (acted-looks.js)
//     Sludge Wave *, Venoshock *         it whirls round, slime flying off it.
//     Explosion *, Self-Destruct *       it whirls faster and faster, and curls up.
//
// Mega Gengar has the sheet's poses only in part, and its own sheets' anims stand in for the others (PB_MT_STAND_INS); of the acted
// moves it acts out those it has all the poses of.
//
// Its Shadow Ball stays the engine's, as the user chose (2026-12-17).
//
// Between its moves it fights up close in the sheet's poses too (basic-attacks.js).

/** The sheet's effects. */
const PB_GG_FX = pbFxAtlas('gengar-smash');
const { visual: pbGgVisual, burst: pbGgBurst } = pbFxDrawnWith(PB_GG_FX);

/** Battle units a pixel of them for fighter `f`: they are cut down as much as its poses were (tools/sprites/gengar-smash.js). */
const pbGgSize = (f) => 0.72 * f.scale;

/** Colours of what it gathers and throws up: from the first tick of a particle to its last. */
const PB_GG_STOPS = {
  shadow: [[0, [226, 200, 255], 1], [0.35, [140, 80, 240], 1], [1, [44, 16, 96], 0]],
  dark: [[0, [92, 48, 168], 1], [0.4, [44, 18, 90], 0.95], [1, [16, 6, 34], 0]],
  wisp: [[0, [255, 236, 255], 1], [0.35, [255, 120, 246], 1], [0.75, [196, 56, 220], 0.9], [1, [96, 20, 130], 0]],
  ray: [[0, [255, 240, 255], 1], [0.4, [255, 120, 236], 1], [1, [150, 30, 160], 0]],
  fright: [[0, [255, 214, 190], 1], [0.35, [255, 60, 56], 1], [1, [96, 6, 22], 0]],
  drops: [[0, [255, 232, 236], 1], [0.5, [255, 150, 170], 0.9], [1, [214, 70, 100], 0]],
}; // prettier-ignore
/** Colours of a cut's trace (PB_STRIKE's kind). */
const PB_GG_CUT = pbStrikeStyles([20, 8, 44], [66, 28, 142], [132, 72, 232], [206, 170, 255], [255, 250, 255]);

/** Mega Gengar plays these in place of the poses the sheet does not draw it in, as Mewtwo's Mega forms do (patch 54). */
Object.assign(PB_MT_STAND_INS, {
  BallToss: ['Charge', 'Shoot'],
  FistForth: ['Strike', 'Attack'],
  ClawRake: ['Swing', 'Attack'],
  ClawCleave: ['Swing', 'Attack'],
  ShadeGlide: ['Walk'],
  Submerge: ['Charge'],
  DrillUp: ['Rotate', 'Swing'],
  CurlBurst: ['Attack'],
  LowCrouch: ['Charge'],
  Wheel: ['Rotate', 'Swing'],
  Shrinking: ['Charge'],
  PopOut: ['Strike', 'Attack'],
  LickFlurry: ['Lick', 'Attack'],
  LickArc: ['Lick', 'Attack'],
});
Object.assign(PB_MT_BLOWS, { BallToss: 7, FistForth: 4, ClawRake: 4, ClawCleave: 4, CurlBurst: 2, PopOut: 2, LickFlurry: 3, LickArc: 4 });

/** Holds it in one frame after another of a pose, each `ticks` long: that of tick `i` of `first` to `last`, over and over if it `loops`. */
const pbGgPlay = (f, pose, i, first, last, ticks = 3, loops = false) => pbMtHold(f, pose, first + (loops ? Math.floor(i / ticks) % (last - first + 1) : Math.min(last - first, Math.floor(i / ticks))));

/** The dark of the arena while its shadows are about, at least `much`. */
const pbGgNight = (b, much) => (b.dimT = Math.max(b.dimT || 0, much));

/** `count` shreds of shadow drifting up round (x, y), out of a pool `r` wide. */
function pbGgWisps(b, x, y, r, count) {
  const rng = b.vrng;
  for (let n = 0; n < count; n++) {
    const a = rng.range(0, Math.PI * 2);
    b.fx.add({ x: x + Math.cos(a) * r, y: y + Math.sin(a) * r * 0.4, vx: rng.range(-0.2, 0.2), vy: -rng.range(0.3, 1), life: rng.int(14, 26), size: rng.range(1.6, 3.4), size1: 0.5, stops: PB_GG_STOPS.shadow, shape: 'px', glow: 1 });
  }
}

/** A pool of shadow on the ground at (x, y), `r` wide: black, its rim lapping, lit violet. */
function pbGgDrawPool(ctx, x, y, r, t, glow) {
  if (r < 1) return;
  glow(ctx, x, y, r * 1.7, [150, 70, 255], 0.5);
  const lap = (at, wide) => {
    ctx.beginPath();
    for (let n = 0; n <= 28; n++) {
      const a = (n / 28) * Math.PI * 2, far = r * wide * (1 + 0.09 * Math.sin(a * 5 + t * 0.16 + at) + 0.05 * Math.sin(a * 3 - t * 0.11));
      ctx.lineTo(x + Math.cos(a) * far, y + Math.sin(a) * far * 0.42);
    }
    ctx.closePath();
  };
  ctx.save();
  for (const [at, wide, colour] of [[0, 1.08, 'rgb(92,42,184)'], [1, 1, 'rgb(196,140,255)'], [1, 0.93, 'rgb(52,18,108)'], [2, 0.8, 'rgb(14,6,32)']]) {
    lap(at, wide);
    ctx.fillStyle = colour;
    ctx.fill();
  }
  ctx.restore();
} // prettier-ignore

/** Its shadow bursting out of something at `at`: spikes of it, `size` times the sheet's, and shreds. */
function pbGgShadowBurst(b, at, size, count = 16) {
  pbGgBurst(b, 'spikes.burst', at, { k: size, ticks: 5, grow: 0.35 });
  const rng = b.vrng;
  for (let n = 0; n < count; n++) {
    const a = rng.range(0, Math.PI * 2), v = rng.range(0.8, 3.2);
    b.fx.add({ x: at.x, y: at.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.8, drag: 0.06, life: rng.int(16, 30), size: rng.range(2, 4.4), size1: 0.6, stops: n % 3 ? PB_GG_STOPS.dark : PB_GG_STOPS.shadow, shape: 'px', glow: n % 3 ? 0 : 1 });
  }
}

/** How many times the sheet's size an effect is that has to cover fighter `f`, `px` pixels large on the sheet: no more than `most`. */
const pbGgCovers = (user, f, px, most = 2.4) => Math.min(most * f.scale, Math.max(pbGgSize(user), (Math.max(f.bodyH, f.radius * 2) * 1.25) / px));

/** Gengar's looks of moves, by the moves' names. */
const PB_GG_LOOKS = {
  'Shadow Punch': pbGgShadowPunch,
  'Shadow Claw': pbGgShadowClaw,
  Lick: pbGgLick,
  'Phantom Force': pbGgPhantomForce,
  'Sucker Punch': pbGgSuckerPunch,
  Hypnosis: pbGgHypnosis,
  'Confuse Ray': pbGgConfuseRay,
  'Will-O-Wisp': pbGgWillOWisp,
  Hex: pbGgHex,
  'Scary Face': pbGgScaryFace,
  Taunt: pbGgTaunt,
};
PB_OWN_LOOKS['0094'] = PB_OWN_LOOKS['0094m'] = PB_GG_LOOKS;
