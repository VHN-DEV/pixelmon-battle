// Engine patch 11-common-moves: common moves the engine lacks, in its procedural pixel style, after how the anime shows them. Their
// rules are the games' in the engine's real-time terms (range, cooldown, no turns). They are held by a hidden species,
// pbCommonMoves, that move pools name ("pbCommonMoves:Bind"), as patch 07's legendary moves are held by pbLegendMoves.
//
//   Growth        status  the user glows green and swells as light rises round it; Attack and Sp. Atk +1 (+2 in harsh sunlight).
//   Sweet Kiss    status  it blows a kiss: a pink heart floats to the target and bursts on it; the target is confused.
//   Play Nice     status  it beams at the target and friendly sparkles drift over; the target's Attack -1. Never misses, goes
//                         through Protect.
//   Bind, Vise Grip, Rock Throw, Hidden Power (and its typed versions), Fairy Wind, Echoed Voice, Struggle Bug, Stored Power: the
//   attacks, in attack-moves.js. Snap Trap, in snap-trap.js.
//
// Shared with patch 07 (its prelude comes first): pbLmBody, pbLmAngle, pbLmStage, pbLmSay, pbLmPose, pbLmCanHit, pbHsDrawHeart, ...

/** Each type's colour, [r, g, b], as the page's type badges have it (src/offline/js/main.js TC). */
const PB_CM_TYPE_RGB = {
  normal: [168, 168, 120],
  fire: [240, 128, 48],
  water: [74, 140, 240],
  grass: [90, 184, 72],
  electric: [232, 192, 32],
  ice: [92, 200, 216],
  fighting: [192, 48, 40],
  poison: [160, 64, 160],
  ground: [224, 192, 104],
  flying: [154, 134, 232],
  psychic: [248, 88, 136],
  bug: [168, 184, 32],
  rock: [184, 160, 56],
  ghost: [112, 88, 152],
  dragon: [106, 60, 240],
  dark: [112, 88, 72],
  steel: [184, 184, 208],
  fairy: [238, 153, 172],
};

/** The types Hidden Power can take (every type but Normal and Fairy, as in the games). */
const PB_CM_HIDDEN_POWER_TYPES = [
  'fighting',
  'flying',
  'poison',
  'ground',
  'rock',
  'bug',
  'ghost',
  'steel',
  'fire',
  'water',
  'grass',
  'electric',
  'psychic',
  'ice',
  'dragon',
  'dark',
];

const pbCmTypeRgb = (type) => PB_CM_TYPE_RGB[type] || PB_CM_TYPE_RGB.normal;
/** A colour mixed `k` of the way to white. */
const pbCmLighten = ([r, g, b], k) => [r + (255 - r) * k, g + (255 - g) * k, b + (255 - b) * k].map(Math.round);
/** Particle colour stops for a colour: white-hot at birth, the colour, then fading out. */
const pbCmStops = (rgb) => [
  [0, [255, 255, 255], 1],
  [0.35, pbCmLighten(rgb, 0.4), 1],
  [1, rgb, 0],
];

/**
 * Adds the hidden species pbCommonMoves, the holder of this patch's moves, to the species table.
 * @param {object} table the engine's species table
 * @param {{glow: Function, confuse: (b: object, f: object) => boolean, dust: Function}} helpers the engine's soft glow, its confusion (it
 *        says so, and is false when the fighter is confused already), and the dust or splash of the floor: dust(b, x, y, count, size)
 */
function pbAddCommonMoves(table, helpers) {
  const base = table.bisharp;
  if (!base) throw new Error('pbCommonMoves: no bisharp to base the move holder on');
  // [name, type, category, power, range, cooldown, run, flags]: the games' type, category and power; range and cooldown as the
  // engine's moves of that power and kind have them. ORB: a move that hurls a projectile (the engine counts it as no contact).
  const ORB = { projectile: true };
  const moves = [
    ['Growth', 'normal', 'status', 0, [40, 320], 600, pbGrowth, { utility: pbGrowthWorth }],
    [
      'Sweet Kiss',
      'fairy',
      'status',
      0,
      [30, 200],
      600,
      pbSweetKiss,
      { utility: (user, target) => (target.confusedT > 0 || target.sub ? 0 : 40) },
    ],
    ['Play Nice', 'normal', 'status', 0, [30, 220], 360, pbPlayNice, { utility: pbPlayNiceWorth }],
    ['Bind', 'normal', 'phys', 15, [20, 120], 480, pbBind, { utility: (user, target) => (target.rkTrap || target.trapYTB ? 0 : 50) }],
    // (range, wait and hold as the engine's Sand Tomb; windup: the computer reckons with it when it sees one coming, patch 69)
    [
      'Snap Trap',
      'grass',
      'phys',
      35,
      [30, 180],
      480,
      pbSnapTrap,
      { pbOwnSize: true, windup: PB_SNAP.at.rises, utility: (user, target) => (target.rkTrap || target.trapYTB ? 0 : 50) },
    ],
    ['Vise Grip', 'normal', 'phys', 55, [20, 120], 150, pbViseGrip],
    ['Rock Throw', 'rock', 'phys', 50, [30, 200], 160, pbRockThrow, ORB],
    ['Hidden Power', 'normal', 'spec', 60, [30, 200], 180, pbHiddenPower, ORB],
    ...PB_CM_HIDDEN_POWER_TYPES.map((type) => [
      `Hidden Power ${type[0].toUpperCase()}${type.slice(1)}`,
      type,
      'spec',
      60,
      [30, 200],
      180,
      pbHiddenPower,
      ORB,
    ]),
    ['Fairy Wind', 'fairy', 'spec', 40, [30, 160], 120, pbFairyWind],
    ['Echoed Voice', 'normal', 'spec', 40, [30, 170], 120, pbEchoedVoice],
    ['Struggle Bug', 'bug', 'spec', 50, [30, 150], 160, pbStruggleBug],
    ['Stored Power', 'psychic', 'spec', 20, [30, 220], 180, pbStoredPower, ORB],
  ].map(([name, type, cat, power, range, cooldown, play, flags]) => ({
    name,
    type,
    cat,
    power,
    range,
    cooldown,
    ...flags,
    *run(b, user, target) {
      yield* play(b, user, target, this, helpers);
    },
  }));
  table.pbCommonMoves = { ...base, moves, locked: true, held: true, mega: undefined, megaAlt: undefined };
}

/** Runs b.hit with the move at another power (Echoed Voice, Stored Power): the move object stays the same one the engine knows. */
function pbCmHitAt(b, user, target, move, power, opts) {
  const own = move.power;
  move.power = power;
  try {
    return b.hit(user, target, move, opts) || 0;
  } finally {
    move.power = own;
  }
}

/** Whether the sunlight is harsh. */
const pbCmSunny = (b) => pbWeatherOf(b) === 'sun'; // (patch 57, weather.js)

/* ---------------------------------------------------------------------------------------------------------------- Growth */

/** Growth's worth to the AI: as Nasty Plot's, on whichever of Attack and Sp. Atk the user hits harder with. */
const pbGrowthWorth = (user, target, dist) => pbLmBoostWorth(pbLmBestCategory(user) === 'phys' ? 'atk' : 'spa', 4)(user, target, dist);

const PB_GROWTH = { leaf: [120, 220, 90], light: [220, 255, 190] };

function* pbGrowth(b, user, target, move, { glow }) {
  const rng = b.vrng,
    aura = { k: 0 };
  const vis = b.visual({
    layer: 'top',
    draw: (ctx, t) => {
      if (user.hidden || aura.k <= 0.01) return;
      const at = pbLmBody(user),
        r = Math.max(14, user.bodyH * 0.75);
      glow(ctx, at.x, at.y, r * (1.2 + 0.12 * Math.sin(t * 0.3)), PB_GROWTH.leaf, 0.45 * aura.k);
      glow(ctx, at.x, at.y, r * 0.6, PB_GROWTH.light, 0.35 * aura.k);
    },
  });
  try {
    // It glows green and swells, light rising round it from the ground.
    user.play(pbLmPose(user, 'Charge', 'Idle'), { loop: true, speed: 0.7 });
    b.sfx('gf55ma_x_grow', 0.8, user.x);
    for (let i = 0; i < 44; i++) {
      const k = i / 44;
      aura.k = Math.min(1, (i + 1) / 8);
      user.sx = user.sy = 1 + 0.14 * Math.sin(Math.PI * Math.min(1, k * 1.25));
      if (i % 2 === 0) {
        const a = rng.range(0, Math.PI * 2),
          r = user.radius + rng.range(2, 14);
        b.fx.add({
          x: user.x + Math.cos(a) * r,
          y: user.y + Math.sin(a) * r * 0.5,
          vx: 0,
          vy: -rng.range(0.8, 1.8),
          life: rng.int(18, 28),
          size: rng.range(1.4, 2.4),
          size1: 0.5,
          stops: pbCmStops(PB_GROWTH.leaf),
          shape: 'px',
          glow: 1,
        });
      }
      yield;
    }
    const by = pbCmSunny(b) ? 2 : 1;
    b.sfx('hh39d_grow', 0.6, user.x, 1.2);
    pbLmStage(b, user, 'atk', by, 'ATTACK');
    pbLmStage(b, user, 'spa', by, 'SP. ATK');
    user.play('Idle', { loop: true });
    for (let i = 0; i < 12; i++) {
      aura.k = Math.max(0, aura.k - 0.09);
      yield;
    }
  } finally {
    vis.dead = true;
    user.sx = user.sy = 1;
  }
}

/* ------------------------------------------------------------------------------------------------------------ Sweet Kiss */

function* pbSweetKiss(b, user, target, move, { glow, confuse }) {
  const heart = { at: null, s: 0, a: 0 };
  const vis = b.visual({
    layer: 'top',
    draw: (ctx) => {
      if (heart.at && heart.a > 0.01) pbHsDrawHeart(ctx, heart.at.x, heart.at.y, heart.s, heart.a, glow);
    },
  });
  try {
    // It blows a kiss...
    user.face(pbLmAngle(user, target));
    user.play(pbLmPose(user, 'Charge', 'Idle'), { loop: true, speed: 0.6 });
    for (let i = 0; i < 12; i++) yield;
    user.play(pbLmPose(user, 'Attack', 'Shoot', 'Idle'));
    b.sfx('lg13l_kiss_blow', 0.8, user.x);
    // ...and a pink heart floats over to the target, bobbing as it goes.
    const from = pbLmMouth(user, user.ang ?? pbLmAngle(user, target)),
      ticks = 34,
      size = Math.max(9, user.bodyH * 0.4);
    for (let i = 1; i <= ticks; i++) {
      const k = i / ticks,
        to = pbLmBody(target);
      heart.at = {
        x: pbLmLerp(from.x, to.x, k),
        y: pbLmLerp(from.y, to.y, k) + Math.sin(k * Math.PI * 3) * 5 - Math.sin(k * Math.PI) * 10,
      };
      heart.s = size * Math.min(1, 0.3 + k * 2);
      heart.a = 1;
      if (i % 3 === 0)
        b.fx.add({ x: heart.at.x, y: heart.at.y, life: 14, size: 1.6, size1: 0.4, stops: pbCmStops(PB_HS.pink), shape: 'px', glow: 1 });
      yield;
    }
    heart.a = 0;
    if (!pbLmCanHit(target) || target.protecting || target.sub) {
      b.miss(target, move);
    } else {
      // It bursts on the target in little hearts, and the target reels.
      const at = pbLmBody(target);
      b.sfx('lg13r3e_kiss_burst', 0.8, target.x);
      pbLmBurst(b, target, { stops: pbCmStops(PB_HS.pink), count: 18, speed: [0.8, 2.6], ring: 28 });
      b.fx.add({
        x: at.x,
        y: at.y,
        life: 18,
        size: 4,
        size1: 26,
        stops: pbCmStops(PB_HS.pink),
        shape: 'ring',
        width: 2,
        add: true,
        squash: 0.8,
      });
      confuse(b, target);
    }
    user.play('Idle', { loop: true });
    for (let i = 0; i < 10; i++) yield;
  } finally {
    vis.dead = true;
  }
}

/* ------------------------------------------------------------------------------------------------------------- Play Nice */

/** Play Nice's worth to the AI: as the engine's Charm has it, worth more on a target that hits with physical moves. */
const pbPlayNiceWorth = (user, target) =>
  !target || (target.stages?.atk || 0) <= -4 ? 0 : target.moves?.some((m) => m.cat === 'phys' && m.power > 0) ? 40 : 12;

const PB_PLAY_NICE = { warm: [255, 214, 120], pink: [255, 170, 200] };

function* pbPlayNice(b, user, target, move, { glow }) {
  const rng = b.vrng,
    warm = { k: 0 };
  const vis = b.visual({
    layer: 'top',
    draw: (ctx, t) => {
      if (user.hidden || warm.k <= 0.01) return;
      const at = pbLmBody(user);
      glow(ctx, at.x, at.y, Math.max(20, user.bodyH * 0.9), PB_PLAY_NICE.warm, 0.55 * warm.k * (0.85 + 0.15 * Math.sin(t * 0.4)));
    },
  });
  const z = user.z;
  try {
    // It beams at the target, bouncing happily in a warm glow...
    user.face(pbLmAngle(user, target));
    user.play(pbLmPose(user, 'Pose', 'Charge', 'Idle'), { loop: true, speed: 0.8 });
    b.sfx('e18_chime', 0.7, user.x, 1.2);
    for (let i = 0; i < 30; i++) {
      warm.k = Math.min(1, (i + 1) / 8);
      user.z = z + Math.abs(Math.sin(i * 0.3)) * 4;
      yield;
    }
    user.z = z;
    // ...and friendly sparkles drift over to it, softening it: its Attack falls (never misses, even through Protect).
    const from = pbLmBody(user);
    for (let i = 0; i < 10; i++) {
      const to = pbLmBody(target),
        life = rng.int(16, 22);
      b.fx.add({
        x: from.x + rng.range(-4, 4),
        y: from.y + rng.range(-4, 4),
        vx: (to.x - from.x) / life,
        vy: (to.y - from.y) / life - 0.3,
        life,
        size: rng.range(3, 4.5),
        size1: 1,
        stops: pbCmStops(i % 2 ? PB_PLAY_NICE.pink : PB_PLAY_NICE.warm),
        shape: 'star',
        glow: 1,
      });
      yield;
    }
    for (let i = 0; i < 10; i++) yield;
    if (pbLmCanHit(target)) {
      b.sfx('twinkle', 0.6, target.x, 1.3);
      pbLmBurst(b, target, { stops: pbCmStops(PB_PLAY_NICE.warm), count: 10, speed: [0.5, 1.6], ring: 0, shape: 'star' });
      pbLmStage(b, target, 'atk', -1, 'ATTACK');
    } else b.miss(target, move);
    user.play('Idle', { loop: true });
    for (let i = 0; i < 12; i++) {
      warm.k = Math.max(0, warm.k - 0.09);
      yield;
    }
  } finally {
    vis.dead = true;
    user.z = z;
  }
}
