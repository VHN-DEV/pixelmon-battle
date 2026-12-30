// Engine patch 106-meowscarada-moves: Meowscarada's moves drawn with the effects and the poses of XxAlexsmashxX's Smash sheet: the atlas
// public/assets/fx/meowscarada-smash.png (tools/sprites/meowscarada-smash-fx.js) and the extra poses of patch 25-sheet-art
// (tools/sprites/meowscarada-smash.js). A conjurer in a mask: it makes bombs of flowers appear, leaves pour out of its paw, and a flower
// of darkness opens in it.
//
// These are looks of its own (PB_MC_LOOKS, patch 54) of moves it has, with the move's own name, power, range, cooldown and effects; for
// everybody else the move stays as it was. What Liko's Meowscarada does in the anime goes before the sheet. Tera Blast, that the engine
// lacked, is new to its moves (public/roster.json).
//
//   its flowers and leaves (leaf-looks.js)
//     Flower Trick     it waves its cape, green bombs with a pink flower appear round the foe, turn, and burst all at once.
//     Magical Leaf     glowing leaves whirl round it, and pour out of its paw at the foe in a river.
//     Petal Blizzard   it turns on its toes in a pink whirlwind of petals, that runs to the foe and takes it up.
//   its paws (paw-looks.js)
//     Foul Play        a flower of darkness opens in its paw; it is a blur, and the flower bursts on the foe.
//     Thunder Punch    the same with lightning.
//     Night Slash      it darts in behind a bow wave of violet light, and slashes.
//     Quick Attack     ... behind one of white light.
//   its lights (light-looks.js)
//     Dark Pulse       rings in the shape of a flower open round it, one after the other.
//     Tera Blast       crystals close round it and burst: a bunch of flowers of light over its head, it fires a beam.
//   the engine's own playing (acted-looks.js)
//     its other moves, acted out in the sheet's poses, but for Sleep Talk, that it does asleep.
//
// Between its moves it fights up close in the sheet's poses too (basic-attacks.js).

/** The sheet's effects. */
const PB_MC_FX = pbFxAtlas('meowscarada-smash');
const { visual: pbMcVisual, burst: pbMcBurst } = pbFxDrawnWith(PB_MC_FX);

/** Battle units a pixel of them, so that they are as large beside it as on the sheet (its poses are cut down nearly as much: SCALE, meowscarada-smash.js). */
const pbMcSize = (f) => f.scale * 0.5;
/** How many times the sheet's size an effect is that has to cover fighter `f`, `px` pixels large on the sheet: no more than `most`. */
const pbMcCovers = (user, f, px, most = 2) => Math.min(most, Math.max(pbMcSize(user), (Math.max(f.bodyH, f.radius * 2) * 1.25) / px));

/** Colours of what it gathers and throws up: from the first tick of a particle to its last. */
const PB_MC_STOPS = {
  leaf: [[0, [252, 255, 214], 1], [0.35, [190, 246, 96], 1], [1, [70, 170, 50], 0]],
  puff: [[0, [252, 255, 196], 0.95], [0.5, [206, 244, 96], 0.85], [1, [130, 200, 60], 0]],
  petal: [[0, [255, 226, 246], 1], [0.4, [255, 120, 226], 1], [1, [180, 20, 140], 0]],
  night: [[0, [255, 214, 240], 1], [0.35, [244, 60, 150], 1], [0.75, [110, 16, 110], 0.95], [1, [30, 4, 40], 0]],
  violet: [[0, [255, 240, 255], 1], [0.4, [200, 120, 240], 1], [1, [90, 30, 130], 0]],
  bolt: [[0, [255, 255, 236], 1], [0.4, [255, 230, 60], 1], [1, [240, 140, 0], 0]],
  light: [[0, [255, 255, 255], 1], [0.5, [200, 236, 255], 1], [1, [90, 170, 240], 0]],
  crystal: [[0, [255, 255, 255], 1], [0.4, [110, 236, 240], 1], [1, [60, 70, 200], 0]],
}; // prettier-ignore

/** Its paw, or the foot it strikes with: the sheet's poses mark it. */
const pbMcPaw = (f) => f.pt('rh');
const pbMcRuns = (f, i) => pbZrHold(f, 'Sprints', Math.floor(i / 2) % 4);

/** A small pointed thing that lies the way `way` points, `long` long: a leaf, a petal; `colours`: from its rim to its middle. */
function pbMcDrawSliver(ctx, { x, y }, way, long, colours, alpha = 1) {
  if (alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha *= Math.min(1, alpha);
  ctx.translate(x, y);
  ctx.rotate(way);
  colours.forEach((colour, n) => {
    const half = (long / 2) * (1 - 0.3 * n);
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.moveTo(-half, 0);
    ctx.quadraticCurveTo(0, -half * 0.75, half, 0);
    ctx.quadraticCurveTo(0, half * 0.75, -half, 0);
    ctx.fill();
  });
  ctx.restore();
}
const PB_MC_LEAF = ['#4fae3a', '#b6f25a', '#f8ffd2'], PB_MC_PETAL = ['#a3127a', '#ff5fd6', '#ffd0f4']; // prettier-ignore

/** `count` leaves or petals (`stops`) fly out from `at`, and flutter down. */
function pbMcScatters(b, at, stops, count, speed = 3) {
  const rng = b.vrng;
  for (let n = 0; n < count; n++) {
    const a = rng.range(0, Math.PI * 2), v = rng.range(0.3, 1) * speed; // prettier-ignore
    b.fx.add({ x: at.x, y: at.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.7 - 0.5, drag: 0.05, grav: 0.035, turb: 0.4, life: rng.int(24, 46), size: rng.range(1.8, 3.2), stops, shape: 'shard', rot: a, vrot: rng.range(-0.3, 0.3), add: false }); // prettier-ignore
  }
}

/** Meowscarada's looks of moves, by the moves' names. */
const PB_MC_LOOKS = {
  'Flower Trick': pbMcFlowerTrick,
  'Magical Leaf': pbMcMagicalLeaf,
  'Petal Blizzard': pbMcPetalBlizzard,
  'Foul Play': pbMcFoulPlay,
  'Thunder Punch': pbMcThunderPunch,
  'Night Slash': pbMcNightSlash,
  'Quick Attack': pbMcQuickAttack,
  'Dark Pulse': pbMcDarkPulse,
};
PB_OWN_LOOKS['0908'] = PB_MC_LOOKS;
