// Engine patch 102-scolipede-moves: Scolipede's moves drawn with the effects and the poses of XxAlexsmashxX's Smash sheet: the atlas
// public/assets/fx/scolipede-smash.png (tools/sprites/scolipede-smash-fx.js) and the extra poses of patch 25-sheet-art
// (tools/sprites/scolipede-smash.js). It spits venom, strikes with its horns and its tail, and rolls up into a wheel.
//
// These are looks of its own (PB_SC_LOOKS, patch 54) of moves it has, with the move's own name, power, range, cooldown and effects; for
// everybody else the move stays as it was. Poison Tail, which it learns in the games, is in its pool for the sheet's sake
// (tools/species/add-engine-moves.js). What Roxie's Scolipede does in the anime goes before the sheet.
//
//   the venom it spits (venom-looks.js)
//     Toxic         a stream of poison out of its mouth, rings of violet light round it, as Roxie's does; and poison wells up round the foe.
//     Sludge Bomb   a ball of brown mud, as Roxie's spits it, or three small ones, that burst and leave puddles.
//     Venoshock     a dripping bolt of venom, that bursts in a bloom of poison: a large one if the foe is poisoned already.
//   its horns (horn-looks.js)
//     Pin Missile   white pins out of the tips of its horns, glowing green as Bug moves do; it leaps aside between its volleys.
//     Rock Tomb     a ball of white light gathers between its horns, as with Roxie's; it nods, and rocks come down round the foe.
//     Swords Dance  swords of blue light rise round it, circle it, and cross over its head.
//   its tail (tail-looks.js)
//     Iron Tail     its tail turns to steel: it strikes with it in a somersault, or swings round.
//     Poison Tail   its tail drips with venom, and poison blooms where it strikes.
//   Protect         Iron Valiant's hexagons (patch 98), that the sheet draws for Scolipede too.
//   the engine's own playing (acted-looks.js)
//     its other moves, acted out in the sheet's poses, but for Rest and Sleep Talk, that it does asleep.
//
// Between its moves it fights up close in the sheet's poses too (basic-attacks.js).

/** The sheet's effects. */
const PB_SC_FX = pbFxAtlas('scolipede-smash');
const { visual: pbScVisual, burst: pbScBurst } = pbFxDrawnWith(PB_SC_FX);

/** What the others who have Poison Tail (Seviper) play for the sheet's poses. */
Object.assign(PB_MT_STAND_INS, { VenomTail: ['Swing', 'Attack'], VenomFlip: ['Swing', 'Attack'] });
Object.assign(PB_MT_BLOWS, { VenomTail: 2, VenomFlip: 4 });

/** Battle units a pixel of them, so that they are as large beside it as on the sheet (its poses are cut down as much: SCALE, scolipede-smash.js). */
const pbScSize = (f) => f.scale * 0.9;
/** How many times the sheet's size an effect is that has to cover fighter `f`, `px` pixels large on the sheet: no more than `most`. */
const pbScCovers = (user, f, px, most = 2.4) => Math.min(most, Math.max(pbScSize(user), (Math.max(f.bodyH, f.radius * 2) * 1.25) / px));

/** Colours of what it throws up: from the first tick of a particle to its last. */
const PB_SC_STOPS = {
  poison: [[0, [255, 190, 250], 1], [0.35, [219, 40, 254], 1], [1, [96, 10, 160], 0]],
  mud: [[0, [214, 170, 120], 1], [0.4, [150, 100, 60], 1], [1, [58, 34, 20], 0]],
  pin: [[0, [255, 255, 255], 1], [0.4, [206, 246, 110], 1], [1, [90, 160, 30], 0]],
  light: [[0, [255, 255, 255], 1], [0.5, [214, 230, 255], 1], [1, [120, 150, 220], 0]],
  sword: [[0, [255, 255, 255], 1], [0.4, [150, 190, 255], 1], [1, [30, 80, 220], 0]],
  stone: PB_TK_STOPS.stone,
}; // prettier-ignore

/** Its mouth, and a thing of radius `r` in front of it. */
function pbScMouth(f, facing, r = 0) {
  const { x, y } = f.pt('head');
  return { x: x + Math.cos(facing) * (r + 1), y: y + Math.sin(facing) * (r + 1) * 0.6 };
}
/** Between the tips of its horns (the sheet's poses mark them). */
const pbScHorns = (f) => f.pt('rh');

/** `count` drops (`stops`) splash out of `at`, that lies `z` above the ground, as fast as `speed`. */
function pbScDrops(b, at, stops, count, { speed = 2, up = 1, size = [1.4, 2.8], z = 0 } = {}) {
  const rng = b.vrng;
  for (let n = 0; n < count; n++) {
    const a = rng.range(0, Math.PI * 2),
      v = rng.range(0.3, 1) * speed;
    b.fx.add({
      x: at.x,
      y: at.y,
      z,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v * 0.5,
      vz: rng.range(0.3, 1) * speed * up,
      grav: 0.18,
      life: rng.int(14, 26),
      size: rng.range(...size),
      size1: 1,
      stops,
      shape: 'pxball',
      add: false,
    });
  }
}

/** Scolipede's looks of moves, by the moves' names. */
const PB_SC_LOOKS = {
  Toxic: pbScToxic,
  'Sludge Bomb': pbScSludgeBomb,
  Venoshock: pbScVenoshock,
  'Pin Missile': pbScPinMissile,
  'Rock Tomb': pbScRockTomb,
  'Swords Dance': pbScSwordsDance,
  'Iron Tail': pbScIronTail,
  Protect: pbScProtect,
};
PB_OWN_LOOKS['0545'] = PB_SC_LOOKS;
