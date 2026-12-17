// Custom 3D moves, family H: 96 moves, nearly all of them built by the def builders of famA–famG with their own colours and
// options. The moves, by builder:
// - blow (famA.js, contact blows): Thunderous Kick, Strength, Cross Chop, Revenge, Rage Fist, Fake Out, Brutal Swing, Stomping
//   Tantrum, Gigaton Hammer and Slam.
// - slice (famB.js, slashes): Bitter Blade, Razor Shell, Ceaseless Edge, Stone Axe, Solar Blade, Power Whip, Feint Attack and False
//   Surrender. claws (famB.js, raking claws): Dire Claw. fangs (famB.js, bites): Hyper Fang, Fishious Rend and Super Fang.
// - charge (famC.js, the user charges into the target): Darkest Lariat, Headlong Rush, Raging Fury, Psyshield Bash, Spark, Nuzzle,
//   Endeavor and Trailblaze.
// - hurl (famD.js, one ball thrown): Pyro Ball, Weather Ball, Venoshock, Present and Infernal Parade. volley (famD.js, many small
//   shots): Rock Blast, Spike Cannon, Icicle Spear, Magical Leaf, Air Cutter, Triple Arrows, Spirit Shackle, Bubble Beam, Stealth
//   Rock and Smack Down.
// - beam (famE.js): Electro Shot, Charge Beam, Aurora Beam, Psybeam, Signal Beam, Night Shade, Freezing Glare, Dream Eater, Light of
//   Ruin and Meteor Beam. bolt (famE.js, lightning): Volt Switch. sound (famE.js, rings rolling to the target): Overdrive, and through
//   faceWaves Scary Face, Glare, Fake Tears, Charm, Taunt, Torment, Encore, Yawn, Lock-On and Parting Shot. powder (famE.js): Poison
//   Gas.
// - power (famF.js, stat boosts): Bulk Up, Belly Drum, Howl, Coil, Stockpile and Destiny Bond, and through terrain Electric Terrain,
//   Grassy Terrain, Psychic Terrain and Misty Terrain. heal (famF.js): Swallow, Wish, Healing Wish and Refresh. wall (famF.js): Light
//   Screen and Barrier.
// - nova (famG.js, a blast round the user): Fiery Wrath and Expanding Force. storm (famG.js, a whirling column): Twister, Sand Tomb,
//   Water Pledge and Defog. sky (famG.js, bodies falling on the target): Rock Tomb. erupt (famG.js, a burst out of the ground): Grass
//   Knot and Rising Voltage.
// - Defs of their own: Zap Cannon and Dragon Tail (both keep their 2D look and draw nothing in 3D) and Haze (a spreading smoke cloud).
// Who uses it: moves/table.js merges CUSTOM first into both MOVES3D and MOVES3D_V2, and no file merged after it defines these moves
// again, so all 96 defs are the ones moves/index.js plays in the game. No other file imports this one.
// Local helpers: TAU, darken (the same as in famF.js), makePalette and the palettes (named for their colour or their move;
// TERRAIN_COLORS by terrain kind), terrainSig and terrain (the four terrain moves), the beam draws drawJaggedBolt and layeredBeamDraw,
// the sig callbacks of power and heal moves (drawWishStars, drawDrumBeats, drawHowlRings, drawCoilRings, drawDestinyLink,
// drawStockpileOrb), drawHaze and faceWaves.
// Each move is a set of hooks (see moves/index.js: use is the move in progress, with user f, target t, data, seed, age, live, ended
// and blobs). A palette is [main, light, hot (near white), dark], like the kit's TYPE palettes.

// Only loads the three.js bundle; this file uses no binding from it.
import '/vendor/three/three.bundle.js';
import { V as vec3, pal as paletteOf, mixc as mixColor } from '/view3d/moves/kit.js';
import { blow } from '/view3d/moves/custom/famA.js';
import { claws, slice, fangs } from '/view3d/moves/custom/famB.js';
import { charge } from '/view3d/moves/custom/famC.js';
import {
  hurl,
  volley,
  fireBall,
  moonBall,
  focusBall,
  puffBall,
  needleAt,
  crystalAt,
  leafAt,
  rockAt,
  bladeAt,
  dartAt,
  seedAt,
} from '/view3d/moves/custom/famD.js';
import { beam, powder, sound, bolt, iceDraw, darkDraw, drainDraw, iceCharge, darkCharge } from '/view3d/moves/custom/famE.js';
import { power, heal, wall, auraOf } from '/view3d/moves/custom/famF.js';
import { sky, erupt, storm, nova } from '/view3d/moves/custom/famG.js';
// A full turn (radians).
const TAU = Math.PI * 2,
  // color mixed share of the way toward a near black, for the dark backing behind glowing shapes.
  darken = (color, share = 0.6) => mixColor(color, [6, 4, 14], share),
  // A palette from its four colours, [main, light, hot, dark].
  makePalette = (main, light, hot, dark) => [main, light, hot, dark],
  // The palettes, named for their colour, their move or (the kit's TYPE palettes) their type. GOLD: Spark, Nuzzle, Charge Beam,
  // Overdrive, Rising Voltage and Thunderous Kick. YELLOW: Zap Cannon and Electro Shot. ICE_BLUE: Icicle Spear and Freezing Glare.
  // AURORA (light blue with a pink light colour): Aurora Beam. MAGENTA: Psyshield Bash, Psybeam, Freezing Glare, Dream Eater and
  // Expanding Force. LIME: Signal Beam. PURPLE: Rage Fist, Infernal Parade, Spirit Shackle, Night Shade, Torment and Destiny Bond.
  // SHADOW: Brutal Swing, Ceaseless Edge, Feint Attack, False Surrender, Darkest Lariat, Scary Face, Taunt and Parting Shot. CRIMSON:
  // Fiery Wrath. STAR: the stars of Wish and Healing Wish, and Encore. HEALING_WISH_COLORS: Healing Wish's burst and rim glow.
  GOLD_COLORS = makePalette([250, 196, 30], [255, 226, 110], [255, 248, 210], [150, 96, 0]),
  YELLOW_COLORS = makePalette([255, 214, 40], [255, 240, 140], [255, 255, 236], [170, 100, 0]),
  ICE_BLUE_COLORS = makePalette([110, 200, 250], [190, 236, 255], [240, 252, 255], [30, 90, 170]),
  AURORA_COLORS = makePalette([150, 220, 255], [255, 190, 240], [255, 255, 240], [60, 80, 190]),
  MAGENTA_COLORS = makePalette([236, 90, 170], [255, 160, 210], [255, 230, 246], [120, 20, 90]),
  LIME_COLORS = makePalette([150, 200, 40], [200, 236, 110], [246, 255, 210], [60, 100, 0]),
  PURPLE_COLORS = makePalette([120, 80, 200], [180, 140, 240], [236, 220, 255], [40, 14, 90]),
  SHADOW_COLORS = makePalette([90, 60, 110], [150, 110, 180], [220, 200, 240], [24, 10, 36]),
  CRIMSON_COLORS = makePalette([120, 20, 70], [200, 50, 110], [240, 140, 180], [20, 0, 14]),
  CHARM_COLORS = makePalette([255, 120, 190], [255, 190, 226], [255, 244, 250], [170, 40, 110]),
  LIGHT_OF_RUIN_COLORS = makePalette([255, 90, 150], [255, 170, 210], [255, 246, 250], [150, 10, 70]),
  FIRE_COLORS = paletteOf('fire'),
  WATER_COLORS = paletteOf('water'),
  GRASS_COLORS = paletteOf('grass'),
  ROCK_COLORS = paletteOf('rock'),
  GROUND_COLORS = paletteOf('ground'),
  STEEL_COLORS = paletteOf('steel'),
  POISON_COLORS = paletteOf('poison'),
  FIGHTING_COLORS = paletteOf('fighting'),
  NORMAL_COLORS = paletteOf('normal'),
  DRAGON_COLORS = paletteOf('dragon'),
  FLYING_COLORS = paletteOf('flying'),
  HEALING_WISH_COLORS = makePalette([255, 150, 200], [255, 206, 230], [255, 246, 250], [170, 60, 120]),
  STAR_COLORS = makePalette([255, 220, 90], [255, 240, 170], [255, 252, 230], [180, 120, 10]),
  LIGHT_SCREEN_COLORS = makePalette([255, 214, 90], [255, 236, 160], [255, 250, 220], [170, 110, 20]),
  HAZE_COLORS = makePalette([90, 83, 100], [154, 148, 170], [212, 208, 222], [30, 26, 40]),
  METEOR_BEAM_COLORS = makePalette([230, 170, 60], [255, 220, 130], [255, 248, 220], [110, 60, 20]),
  BARRIER_COLORS = makePalette([170, 140, 255], [214, 196, 255], [246, 240, 255], [70, 40, 170]),
  TERRAIN_COLORS = {
    electric: makePalette([242, 245, 106], [250, 252, 180], [255, 255, 236], [150, 150, 20]),
    grassy: makePalette([90, 200, 80], [160, 236, 130], [230, 255, 210], [30, 100, 20]),
    psychic: makePalette([236, 110, 230], [250, 180, 246], [255, 236, 255], [120, 30, 130]),
    misty: makePalette([255, 190, 230], [255, 222, 242], [255, 248, 252], [190, 110, 170]),
  },
  /**
   * Builds the sig of a terrain move (power calls it every frame with its state; see power in famF.js), for kind 'electric', 'grassy',
   * 'psychic' or 'misty'. 16 motes (8 in lite mode) drift out and up round the user, each from 0.6 to 2.2 × ringRadius out
   * (1.6 × the user's radius + 12) and from 2 to 2 + 30 × size above its feet, fading in and out, over and over (about 56 frames a
   * trip, each mote at its own phase): leaves for grassy, puffs growing as they go for misty, sparks for electric and dots for
   * psychic. Electric also throws three sparks up from a random point ringRadius from the user every 4th frame. A ground ring round
   * the user widens from ringRadius to 1.5 × it every 50 frames and starts over.
   */
  terrainSig = (kind) => (use, kit, state) => {
    const { c: centre, base: base, Rf: radius, a: alpha, fr: frame, s: size } = state,
      palette = TERRAIN_COLORS[kind],
      count = kit.lite ? 8 : 16,
      ringRadius = radius * 1.6 + 12;
    for (let i = 0; i < count; i++) {
      const phase = (frame * 0.018 + kit.rnd(use.seed, i)) % 1,
        angle = (i * TAU) / count + use.seed,
        distance = ringRadius * (0.6 + 1.6 * phase),
        pos = vec3(centre.x + Math.cos(angle) * distance, base + 2 + 30 * phase * size, centre.z + Math.sin(angle) * distance),
        moteAlpha = alpha * Math.sin(phase * Math.PI);
      kind === 'grassy'
        ? kit.part('leaf', pos, 3.4 * size, palette[1], palette[0], moteAlpha, {
            add: false,
          })
        : kind === 'misty'
          ? kit.puff(pos, 7 * size * (0.6 + phase), palette[1], palette[0], 0.45 * moteAlpha)
          : kit.part(kind === 'electric' ? 'spark' : 'dot', pos, 2.4 * size, palette[2], palette[0], moteAlpha, {
              add: true,
            });
    }
    if (kind === 'electric' && frame % 4 === 0) {
      const angle = kit.rnd(frame, 5) * TAU,
        pos = vec3(centre.x + Math.cos(angle) * ringRadius, base + 1, centre.z + Math.sin(angle) * ringRadius);
      kit.sparks(pos, 3, 2.4, palette[2], palette[0], 12, {
        dir: vec3(0, 1, 0),
        spread: 0.8,
        len: 6,
        w: 1.2,
      });
    }
    // kit always has wave (and hoop, below), so the ?. never skips a drawing.
    kit.wave?.(vec3(centre.x, 0.8, centre.z), ringRadius * (1 + 0.5 * ((frame * 0.02) % 1)), palette[1], palette[0], 0.35 * alpha, {
      erode: 0.3,
    });
  },
  /**
   * Builds a terrain move: a power (stat boost) def in the terrain's palette with a soft aura (four flames, the sheath at a quarter
   * strength), a ground ring in its light and dark colours, a dim rim glow, light and finale (rimK, lightK and flashK 0.35 or less), a
   * finale burst at 0.8 size with no chevrons (up: 0), and terrainSig's motes and ring.
   */
  terrain = (kind) =>
    power({
      colors: TERRAIN_COLORS[kind],
      aura: auraOf(TERRAIN_COLORS[kind], {
        n: 4,
        sheath: 0.25,
      }),
      ring: [TERRAIN_COLORS[kind][1], TERRAIN_COLORS[kind][3]],
      rimK: 0.25,
      lightK: 0.35,
      flashK: 0.35,
      big: 0.8,
      sig: terrainSig(kind),
      up: 0,
    }),
  /**
   * One frame of a jagged bolt from from to to: segments tubes of radius width (colorA to colorB), their inner joints pushed up to
   * jitter away at random along each axis. The joints are seeded by seed + frame, so passing a changing frame reshapes the bolt each
   * frame. Like zig in custom/v2.js, without zig's wider, fainter glow.
   */
  drawJaggedBolt = (kit, from, to, segments, jitter, seed, frame, width, colorA, colorB, alpha) => {
    let previous = from;
    for (let i = 1; i <= segments; i++) {
      const point = from.clone().lerp(to, i / segments);
      (i < segments &&
        ((point.x += kit.srnd(seed + frame, i * 3) * jitter),
        (point.y += kit.srnd(seed + frame, i * 3 + 1) * jitter),
        (point.z += kit.srnd(seed + frame, i * 3 + 2) * jitter)),
        kit.tube(previous, point, width, colorA, colorB, alpha, {
          scroll: 6,
          hot: 0.9,
          tileU: 0.6,
        }),
        (previous = point));
    }
  },
  /**
   * Builds a beam draw (beam's opts.draw, famE.js) for one frame of a plain layered beam: a dark, solid sheath tube (1.25 × width), a
   * main-colour tube at half strength (0.95 × width), a thin hot core (0.38 × width) and blooms at both ends. Nothing is drawn at alpha
   * 0.01 or less. Then, except in lite mode, boltCount jagged bolts crackle along the beam in the hot and main colours, bolt i on the
   * frames where frame + i is even (so with two or more, some show on every frame), each of 4–12 segments (one per 18 of length) and
   * reshaped every frame.
   */
  layeredBeamDraw =
    (boltCount = 0) =>
    (kit, palette, from, to, width, frame, seed, alpha) => {
      if (
        !(alpha > 0.01) ||
        (kit.tube(from, to, width * 1.25, darken(palette[3], 0.3), palette[3], alpha * 0.55, {
          add: false,
          // kit.tube always uses mesh mode 1 and does not read mode, so this 4 has no effect.
          mode: 4,
          scroll: 0,
          hot: 0,
          erode: 0.2,
        }),
        kit.tube(from, to, width * 0.95, palette[0], palette[3], alpha * 0.5, {
          scroll: 4,
          hot: 0.2,
          erode: 0.3,
        }),
        kit.tube(from, to, width * 0.38, palette[2], palette[1], alpha, {
          scroll: 7,
          hot: 0.9,
          tileU: 0.6,
        }),
        kit.bloom(from, width * 2.2, palette[0], 0.25 * alpha),
        kit.bloom(to, width * 2.6, palette[0], 0.3 * alpha),
        kit.lite)
      )
        return;
      const length = from.distanceTo(to),
        segments = Math.max(4, Math.min(12, Math.round(length / 18)));
      for (let i = 0; i < boltCount; i++)
        (frame + i) % 2 === 0 &&
          drawJaggedBolt(kit, from, to, segments, width * 1.1, seed + i * 31, frame, width * 0.09, palette[2], palette[0], alpha * 0.9);
    };
// The sigs below are drawn every frame by power or heal (famF.js) with their state: c, base (the height of the feet), H, Rf (the
// user's radius), a (alpha), fr (frame) and s (userSizeOf).
// Wish and Healing Wish: five gold stars circling 14 × size round, 14 over the user's head, bobbing up and down by 3. use is not used.
function drawWishStars(use, kit, state) {
  const { c: centre, base: base, H: height, a: alpha, fr: frame, s: size } = state;
  for (let i = 0; i < 5; i++) {
    const angle = frame * 0.05 + (i * TAU) / 5;
    kit.part(
      'star',
      vec3(centre.x + Math.cos(angle) * 14 * size, base + height + 14 + Math.sin(angle * 2) * 3, centre.z + Math.sin(angle) * 14 * size),
      3.6 * size,
      STAR_COLORS[2],
      STAR_COLORS[0],
      alpha,
      {
        add: true,
      },
    );
  }
}
// Belly Drum: every 10th frame a beat, a shell bursting from the user's chest, widening from 4 to 26 × size and fading and eroding
// over 12 frames.
function drawDrumBeats(use, kit, state) {
  const { a: alpha, fr: frame, s: size } = state,
    chest = kit.chest(use.f);
  frame % 10 < 1 &&
    kit.spawn(12, (progress) =>
      kit.shell(chest, (4 + 22 * progress) * size, NORMAL_COLORS[1], NORMAL_COLORS[0], 0.5 * (1 - progress) * alpha, {
        erode: 0.3 + 0.5 * progress,
        scroll: 1,
      }),
    );
}
// Howl: three level rings rising from 6 to 32 over the user's mouth, widening from 4 to 18 × size and fading as they go, 25 frames
// a ring.
function drawHowlRings(use, kit, state) {
  const { a: alpha, fr: frame, s: size } = state,
    mouth = kit.mouth(use.f);
  for (let i = 0; i < 3; i++) {
    const phase = (frame * 0.04 + i / 3) % 1;
    kit.hoop?.(
      mouth.clone().add(vec3(0, 6 + 26 * phase, 0)),
      null,
      (4 + 14 * phase) * size,
      1.4 * size,
      NORMAL_COLORS[1],
      NORMAL_COLORS[0],
      alpha * (1 - phase),
      {
        add: true,
        hot: 0.4,
      },
    );
  }
}
// Coil: two level poison rings climbing the user from 0.2 to 0.8 of its height, tightening from 1.5 × its radius + 6 to 0.6 of that
// and fading in and out, about 33 frames a climb. use is not used.
function drawCoilRings(use, kit, state) {
  const { c: centre, base: base, H: height, Rf: radius, a: alpha, fr: frame, s: size } = state;
  for (let i = 0; i < 2; i++) {
    const phase = (frame * 0.03 + i / 2) % 1;
    kit.hoop?.(
      vec3(centre.x, base + height * (0.2 + 0.6 * phase), centre.z),
      null,
      (radius * 1.5 + 6) * (1 - 0.4 * phase),
      2.2 * size,
      POISON_COLORS[1],
      POISON_COLORS[0],
      alpha * Math.sin(phase * Math.PI),
      {
        add: true,
        hot: 0.3,
      },
    );
  }
}
// Destiny Bond: nine purple dots in an arc (18 high in the middle) from the user's chest to the target's, each bobbing by 2; none
// while the target is hidden.
function drawDestinyLink(use, kit, state) {
  const { a: alpha, fr: frame, s: size } = state,
    // moves/index.js always sets use.t (to the user itself at worst), so the fallback to the user's opp is never taken.
    target = use.t || use.f.opp;
  if (!target || target.hidden) return;
  const from = kit.chest(use.f),
    to = kit.chest(target);
  for (let i = 0; i <= 8; i++) {
    const share = i / 8,
      point = from.clone().lerp(to, share);
    ((point.y += Math.sin(share * Math.PI) * 18 + Math.sin(frame * 0.1 + i) * 2),
      kit.part('dot', point, 2.6 * size, PURPLE_COLORS[1], PURPLE_COLORS[0], alpha * 0.8, {
        add: true,
      }));
  }
}
// Stockpile: a pale orb at the user's chest, pulsing by 8%, bigger with each stockpile the user holds (its fighter.stockpile + 1, up
// to 3: radius 4 + 2.5 per stack, × size).
function drawStockpileOrb(use, kit, state) {
  const { a: alpha, fr: frame, s: size } = state,
    chest = kit.chest(use.f),
    stacks = Math.min(3, (use.f.stockpile || 0) + 1);
  kit.orb(
    chest,
    (4 + 2.5 * stacks) * size * (1 + 0.08 * Math.sin(frame * 0.3)),
    // The normal palette has a hot colour, so the fallback to its light one is never used.
    NORMAL_COLORS[2] || NORMAL_COLORS[1],
    NORMAL_COLORS[0],
    0.7 * alpha,
    {
      add: true,
      hot: 0.4,
    },
  );
}
/**
 * Haze for one frame: a grey smoke cloud spreading over the ground from the user's feet. While live (and the user is shown) its feet
 * and mouth are noted in data.c and data.m, so after the end the cloud stays where it was. It fades in over 8 frames and, after the
 * end, out over 45 (its puffs eroding more). While live, for the first 40 frames, six puffs pour from the user's mouth down to the
 * ground at its feet, swaying. Three rings of puffs (26 each, 12 in lite mode) lie 4–9 above the ground; the outer one's radius
 * grows 3.4 a frame from 14 up to 300 (use.age keeps counting after the end, so it still spreads while fading), the inner ones at
 * 0.72 and 0.44 of it, each shown once it is 10 or more. Puffs are bigger on wider rings and turn slowly, every other one the other
 * way. Except in lite mode a faint ground ring marks the outer edge.
 */
function drawHaze(use, kit) {
  const data = use.data,
    user = use.f;
  if ((use.live && user && !user.hidden && ((data.c = kit.feet(user)), (data.m = kit.mouth(user))), !data.c)) return;
  const age = use.age,
    fade = use.live ? 0 : Math.min(1, (kit.frame - use.ended) / 45),
    alpha = Math.min(1, age / 8) * (1 - fade);
  if (alpha < 0.02) return;
  const palette = HAZE_COLORS,
    feet = data.c,
    seed = use.seed,
    reach = Math.min(300, 14 + age * 3.4),
    count = kit.lite ? 12 : 26;
  if (use.live && data.m && age < 40)
    for (let i = 0; i < 6; i++) {
      const phase = (age * 0.05 + i / 6) % 1,
        point = data.m.clone().lerp(vec3(feet.x, 3, feet.z), phase);
      ((point.x += Math.sin(age * 0.2 + i) * 4 * phase),
        kit.puff(point, 4 + 8 * phase, palette[1], palette[3], 0.6 * alpha * (1 - 0.4 * phase), 0.2 + 0.3 * phase, i + age * 0.05));
    }
  for (let ring = 0; ring < 3; ring++) {
    const ringRadius = reach * (1 - ring * 0.28);
    if (!(ringRadius < 10))
      for (let i = 0; i < count; i++) {
        const angle = (i * TAU) / count + kit.rnd(seed, i + ring * 50) * 0.4 + ring * 0.7,
          distance = ringRadius * (0.9 + 0.2 * kit.rnd(seed, i + 100 + ring * 50)),
          point = vec3(feet.x + Math.cos(angle) * distance, 4 + 5 * kit.rnd(seed, i + 200), feet.z + Math.sin(angle) * distance);
        kit.puff(
          point,
          (10 + 0.07 * ringRadius) * (0.8 + 0.5 * kit.rnd(seed, i + 300)),
          ring ? palette[1] : palette[0],
          palette[3],
          (ring ? 0.35 : 0.55) * alpha,
          0.25 + 0.35 * fade,
          i + age * 0.015 * (i % 2 ? 1 : -1),
        );
      }
  }
  kit.lite ||
    kit.wave?.(vec3(feet.x, 0.8, feet.z), reach, palette[1], palette[3], 0.25 * alpha, {
      erode: 0.4,
    });
}
/**
 * Builds a sound def (famE.js) for a stare or a call from the user's face: three rings (sound's default is 4) travelling from the face
 * to the target at 0.03 of the way a frame, starting 5 wide and widening 0.16 per unit travelled. extra overrides or adds options
 * (jag: zigzag rings; n; speed).
 */
const faceWaves = (colors, extra = {}) =>
    sound({
      colors: colors,
      n: 3,
      speed: 0.03,
      wide: 0.16,
      r0: 5,
      from: 'face',
      ...extra,
    }),
  // The custom 3D moves of this file, by move name.
  CUSTOM = {
    // blow (famA.js): while the move is live the user holds a glowing orb, in the look of the move's element, at the part it strikes with.
    // Each hit plays a blow of its kind (fist and palm: the orb flies into the target; kick, stomp, chop and swing: a swing arc with an orb
    // flying from the limb) and a hit effect, and the last blow of a hit leaves an element splash. size scales the blows and reach the
    // swing arc; heavy makes every blow a big one with a camera shake; crater adds a crater on a hit's last blow.
    // Thunderous Kick: an orange kick with gold light colours and the electric look, its swing arc a tenth bigger. Once each hit's blow
    // lands, four jagged gold bolts (drawJaggedBolt) crackle out of the hit point a quarter turn apart, 30 × scale out and 10–28 ×
    // scale up, reshaped every frame and fading over 10 frames, with a gold light there. palette and dir are not used.
    'Thunderous Kick': blow({
      type: 'fighting',
      colors: makePalette([250, 170, 30], GOLD_COLORS[1], GOLD_COLORS[2], [150, 60, 0]),
      el: 'electric',
      kind: 'kick',
      size: 1.3,
      reach: 1.1,
      onHit(use, kit, hit, palette, point, dir, scale) {
        const seed = use.seed + hit.n * 13;
        (kit.spawn(10, (progress, age) => {
          for (let i = 0; i < 4; i++) {
            const angle = i * 1.57 + seed,
              end = point
                .clone()
                .add(vec3(Math.cos(angle) * 30 * scale, 10 * scale + 18 * scale * kit.rnd(seed, i), Math.sin(angle) * 30 * scale));
            drawJaggedBolt(kit, point, end, 5, 5 * scale, seed + i * 7, age, 1.1 * scale, GOLD_COLORS[2], GOLD_COLORS[0], 1 - progress);
          }
        }),
          kit.light(point, GOLD_COLORS[1], 1, 120));
      },
    }),
    // Strength: a big normal-type punch, every blow heavy.
    Strength: blow({
      type: 'normal',
      kind: 'fist',
      size: 1.35,
      heavy: true,
    }),
    // Cross Chop: a fighting chop, its swing arc a tenth bigger.
    'Cross Chop': blow({
      type: 'fighting',
      kind: 'chop',
      size: 1.3,
      reach: 1.1,
    }),
    // Revenge: a red fighting punch.
    Revenge: blow({
      type: 'fighting',
      colors: makePalette([200, 60, 40], [240, 120, 90], [255, 220, 200], [100, 10, 10]),
      kind: 'fist',
      size: 1.25,
    }),
    // Rage Fist: a big purple punch with the ghost look, every blow heavy.
    'Rage Fist': blow({
      type: 'ghost',
      colors: PURPLE_COLORS,
      el: 'ghost',
      kind: 'fist',
      size: 1.35,
      heavy: true,
    }),
    // Fake Out: a small normal-type palm, quick (a fast jab along a line with rings).
    'Fake Out': blow({
      type: 'normal',
      kind: 'palm',
      size: 0.95,
      quick: true,
    }),
    // Brutal Swing: a dark swing with the dark look.
    'Brutal Swing': blow({
      type: 'dark',
      colors: SHADOW_COLORS,
      el: 'dark',
      kind: 'swing',
      size: 1.3,
    }),
    // Stomping Tantrum: a ground stomp that leaves a crater.
    'Stomping Tantrum': blow({
      type: 'ground',
      kind: 'stomp',
      size: 1.35,
      crater: true,
    }),
    // Gigaton Hammer: a huge steel swing with the steel look, every blow heavy, leaving a crater.
    'Gigaton Hammer': blow({
      type: 'steel',
      colors: STEEL_COLORS,
      el: 'steel',
      kind: 'swing',
      size: 1.7,
      heavy: true,
      crater: true,
    }),
    // Slam: a normal-type swing.
    Slam: blow({
      type: 'normal',
      kind: 'swing',
      size: 1.3,
    }),
    // slice (famB.js): while live the user holds a glowing claw at its limb; each hit plays a cut (a swing of layered arcs fitted to start
    // at the limb) at the side of the target that faces the user, then a hit burst and an element splash. limb 'blade' fits the swing to a
    // hand, arm or wing (the first the model has); from 'behind' cuts the target's far side instead, with a dark burst, ring and orb behind
    // it; blink leaves shadow puffs and a streak when the user jumps from place to place, and covers it with a dark shell for 16 frames.
    // Bitter Blade: a violet blade cut with fire light and hot colours and the fire look.
    'Bitter Blade': slice({
      limb: 'blade',
      type: 'fire',
      colors: makePalette([120, 60, 200], FIRE_COLORS[1], FIRE_COLORS[2], [40, 10, 90]),
      el: 'fire',
      size: 1.3,
    }),
    // Razor Shell: a water blade cut.
    'Razor Shell': slice({
      limb: 'blade',
      type: 'water',
      colors: WATER_COLORS,
      size: 1.2,
    }),
    // Ceaseless Edge: a dark blade cut with the dark look.
    'Ceaseless Edge': slice({
      limb: 'blade',
      colors: SHADOW_COLORS,
      el: 'dark',
      size: 1.25,
    }),
    // Stone Axe: a big blade cut in rock colours.
    'Stone Axe': slice({
      limb: 'blade',
      colors: ROCK_COLORS,
      size: 1.35,
    }),
    // Solar Blade: a bigger blade cut, grass green with gold light colours.
    'Solar Blade': slice({
      limb: 'blade',
      colors: makePalette(GRASS_COLORS[0], [255, 240, 140], [255, 252, 220], GRASS_COLORS[3]),
      size: 1.45,
    }),
    // Power Whip: a big grass cut from the user's claw limb (a hand, wing or foot).
    'Power Whip': slice({
      colors: GRASS_COLORS,
      size: 1.35,
    }),
    // Feint Attack: a dark cut on the target's far side, with blink's shadow puffs.
    'Feint Attack': slice({
      colors: SHADOW_COLORS,
      el: 'dark',
      size: 1,
      from: 'behind',
      blink: true,
    }),
    // False Surrender: Feint Attack, a little bigger.
    'False Surrender': slice({
      colors: SHADOW_COLORS,
      el: 'dark',
      size: 1.15,
      from: 'behind',
      blink: true,
    }),
    // claws (famB.js): before the first hit three glowing claws at the user's limb; each hit rakes the target, then the element splash.
    // Dire Claw: a poison claw rake.
    'Dire Claw': claws({
      colors: POISON_COLORS,
      size: 1.2,
    }),
    // fangs (famB.js): while the 2D bite shows, big jaws at the target open and close with it and glowing dots stream to them from the
    // user's mouth (without it, small jaws pulse at the mouth); each hit the jaws snap shut on the target. A miss snaps them shut beside
    // it.
    // Hyper Fang: a normal-type bite.
    'Hyper Fang': fangs({
      type: 'normal',
      size: 1.1,
    }),
    // Fishious Rend: a big water bite.
    'Fishious Rend': fangs({
      type: 'water',
      colors: WATER_COLORS,
      size: 1.35,
    }),
    // charge (famC.js): the user glows and charges up where it stands, bursts off, and runs at the target with an energy cone and a ring at
    // its front, speed lines, trails and skid marks in its element look; each hit is a hit burst with rings and debris and an element
    // splash. size scales the hits (1.5 or more shakes the camera on take-off; 1.8 or more adds a ring and gravel).
    // Darkest Lariat: a dark charge, the user spinning like a top. always: each hit comes from a turning angle and the dark splash shows at
    // most once in 50 frames.
    'Darkest Lariat': charge({
      type: 'dark',
      colors: SHADOW_COLORS,
      size: 1.5,
      spin: 'top',
      always: true,
    }),
    // Headlong Rush: a big ground charge (size 1.8) with recoil: 4 frames after each hit a red ring, sparks and a flare on the user.
    'Headlong Rush': charge({
      type: 'ground',
      colors: GROUND_COLORS,
      el: 'ground',
      size: 1.8,
      recoil: true,
    }),
    // Raging Fury: a big fire charge, its effects a tenth wider.
    'Raging Fury': charge({
      type: 'fire',
      size: 1.7,
      wide: 1.1,
    }),
    // Psyshield Bash: a magenta psychic charge led by the brow: a charge gathers there while charging up, the run's front sits there, and
    // the hit point is moved to its height.
    'Psyshield Bash': charge({
      type: 'psychic',
      colors: MAGENTA_COLORS,
      size: 1.4,
      lead: 'brow',
    }),
    // Spark: a gold electric charge.
    Spark: charge({
      type: 'electric',
      colors: GOLD_COLORS,
      size: 1.15,
    }),
    // Nuzzle: a small gold electric charge.
    Nuzzle: charge({
      type: 'electric',
      colors: GOLD_COLORS,
      size: 0.9,
    }),
    // Endeavor: a normal-type charge.
    Endeavor: charge({
      type: 'normal',
      size: 1.3,
    }),
    // Trailblaze: a quick grass dash (style speed): streaks and a path line in place of the energy cone, thin skid marks, and hits seen as
    // cuts (a glint and a slash line through the target) without rings.
    Trailblaze: charge({
      type: 'grass',
      colors: GRASS_COLORS,
      size: 1.15,
      style: 'speed',
    }),
    // Zap Cannon: hide: false keeps the move's 2D visuals, and with no hideParticles or hideLights its 2D particles and lights stay too.
    // The frame hook would put a yellow light and a glow pool under each 2D shape up to 160 across, but use.blobs is only filled for a def
    // that sets track, and only with 2D visuals the 3D effect hides, so it stays empty and nothing is drawn in 3D.
    'Zap Cannon': {
      hide: false,
      frame(use, kit) {
        for (const blob of use.blobs || []) {
          if (Math.max(blob.w, blob.h) > 160) continue;
          const pos = kit.lift(blob.cx, blob.cy);
          (kit.light(pos, YELLOW_COLORS[1], 0.8, 110), kit.glowPool?.(vec3(pos.x, 0.8, pos.z), 40, YELLOW_COLORS[0], 0.18));
        }
      },
    },
    // hurl (famD.js): before the 2D projectile shows, a ball (drawn by body, radius r) grows at the user's hand or mouth with a charge
    // gathering in; then it flies along the projectile with a trail and shed dots, and a hit bursts it in a blast at the target (burst
    // sizes the blast, kick shakes the camera). A miss flies beside the target and falls to the ground.
    // Pyro Ball: Fire Blast's fiery ball (fireBall) in fire colours.
    'Pyro Ball': hurl({
      type: 'fire',
      r: 11,
      burst: 1.6,
      kick: 0.4,
      body: fireBall,
    }),
    // Weather Ball: Moonblast's pink moon (moonBall, which ignores the palette); the move's own type colours the rest.
    'Weather Ball': hurl({
      r: 11,
      burst: 1.5,
      kick: 0.3,
      body: moonBall,
    }),
    // Venoshock: Pollen Puff's yellow puffs (puffBall draws in its own colours); poison colours the rest.
    Venoshock: hurl({
      colors: POISON_COLORS,
      r: 9.5,
      burst: 1.3,
      body: puffBall,
    }),
    // Present: Focus Blast's ball (focusBall) in red; its shell and every other slash stay Focus Blast's blue.
    Present: hurl({
      colors: makePalette([230, 60, 60], [255, 140, 120], [255, 240, 220], [120, 10, 20]),
      r: 9,
      burst: 1.4,
      body: focusBall,
    }),
    // Infernal Parade: Fire Blast's fiery ball in purple.
    'Infernal Parade': hurl({
      colors: PURPLE_COLORS,
      r: 10,
      burst: 1.4,
      body: fireBall,
    }),
    // volley (famD.js): each 2D shot of the move is drawn as a small 3D shot (draw, size r) with a trail (tw sets its width) and cluster
    // smaller copies following it; each hit lands a small hit (pop) on the target's body. With stick, stickN (1) shots stay stuck in the
    // target for stick frames.
    // Rock Blast: tumbling tan rocks with a blue bloom (rockAt draws in its own colours), one stuck for 20 frames.
    'Rock Blast': volley({
      colors: ROCK_COLORS,
      r: 10,
      draw: rockAt,
      stick: 20,
      cluster: 1,
      tw: 0.4,
    }),
    // Spike Cannon: needles (needleAt) with two copies each; two stay stuck for about 40 frames.
    'Spike Cannon': volley({
      colors: NORMAL_COLORS,
      r: 8,
      draw: needleAt,
      stick: 40,
      stickN: 2,
      cluster: 2,
      tw: 0.4,
    }),
    // Icicle Spear: ice-blue crystals (crystalAt), one stuck for 30 frames.
    'Icicle Spear': volley({
      colors: ICE_BLUE_COLORS,
      r: 9,
      draw: crystalAt,
      stick: 30,
      cluster: 1,
      tw: 0.45,
    }),
    // Magical Leaf: flipping green leaves (leafAt), in grass green with gold light colours.
    'Magical Leaf': volley({
      colors: makePalette(GRASS_COLORS[0], [255, 220, 120], [255, 250, 220], GRASS_COLORS[3]),
      r: 11,
      draw: leafAt,
      tw: 0.5,
      cluster: 1,
    }),
    // Air Cutter: crescent air blades (bladeAt) in flying colours, with two copies each.
    'Air Cutter': volley({
      colors: FLYING_COLORS,
      r: 12,
      draw: bladeAt,
      tw: 0.45,
      cluster: 2,
    }),
    // Triple Arrows: darts (dartAt) in fighting colours, one stuck for 30 frames.
    'Triple Arrows': volley({
      colors: FIGHTING_COLORS,
      r: 10,
      draw: dartAt,
      stick: 30,
      cluster: 1,
      tw: 0.5,
    }),
    // Spirit Shackle: purple darts, one stuck for 70 frames.
    'Spirit Shackle': volley({
      colors: PURPLE_COLORS,
      r: 11,
      draw: dartAt,
      stick: 70,
      stickN: 1,
      cluster: 1,
      tw: 0.5,
    }),
    // Bubble Beam: small water balls (seedAt, so each still has its green dot in front) with three copies each.
    'Bubble Beam': volley({
      colors: WATER_COLORS,
      r: 7,
      draw: seedAt,
      tw: 0.3,
      cluster: 3,
    }),
    // Stealth Rock: tan rocks (rockAt) thrown at the target.
    'Stealth Rock': volley({
      colors: ROCK_COLORS,
      r: 9,
      draw: rockAt,
      cluster: 1,
      tw: 0.3,
    }),
    // beam (famE.js): while live a charge (charge, else v2.js gather) builds at the start point (from; the mouth by default) over chargeT
    // (22) frames; then the beam follows the move's 2D beam from there, drawn by draw at width w, starting with a flare, a ring and a
    // camera shake (kick), and fades for 16 frames once the 2D beam is gone.
    // Electro Shot: a wide yellow layered beam from the mouth with three crackling bolts, after a 30-frame charge, with a strong shake
    // (kick 0.6).
    'Electro Shot': beam({
      colors: YELLOW_COLORS,
      w: 11,
      kick: 0.6,
      from: 'mouth',
      draw: layeredBeamDraw(3),
      chargeT: 30,
    }),
    // Charge Beam: a gold layered beam from the raised hand (else the face) with two crackling bolts.
    'Charge Beam': beam({
      colors: GOLD_COLORS,
      w: 6.5,
      from: 'handFace',
      draw: layeredBeamDraw(2),
    }),
    // Aurora Beam: Ice Beam's look (iceDraw and iceCharge) in light blue with pink light colours, from the mouth.
    'Aurora Beam': beam({
      colors: AURORA_COLORS,
      w: 7,
      draw: iceDraw,
      charge: iceCharge,
    }),
    // Psybeam: a magenta layered beam from the brow.
    Psybeam: beam({
      colors: MAGENTA_COLORS,
      w: 6.5,
      from: 'brow',
      draw: layeredBeamDraw(0),
    }),
    // Signal Beam: a lime layered beam from the mouth.
    'Signal Beam': beam({
      colors: LIME_COLORS,
      w: 6.5,
      draw: layeredBeamDraw(0),
    }),
    // Night Shade: Dark Pulse's dark beam (darkDraw, which draws in its own dark tones) and a purple dark charge, from the face.
    'Night Shade': beam({
      colors: PURPLE_COLORS,
      w: 7,
      from: 'face',
      draw: darkDraw,
      charge: darkCharge,
    }),
    // Freezing Glare: Ice Beam's look from the face, magenta with ice-blue light and hot colours.
    'Freezing Glare': beam({
      colors: makePalette(MAGENTA_COLORS[0], ICE_BLUE_COLORS[1], ICE_BLUE_COLORS[2], MAGENTA_COLORS[3]),
      w: 7,
      from: 'face',
      draw: iceDraw,
      charge: iceCharge,
    }),
    // Dream Eater: Giga Drain's drain (drainDraw) from the face in magenta: it all flows back to the user; its two vines stay green.
    'Dream Eater': beam({
      colors: MAGENTA_COLORS,
      w: 6,
      from: 'face',
      draw: drainDraw,
    }),
    // Light of Ruin: a very wide pink layered beam from the face after a 30-frame charge, with a strong shake (kick 0.7).
    'Light of Ruin': beam({
      colors: LIGHT_OF_RUIN_COLORS,
      w: 14,
      kick: 0.7,
      from: 'face',
      draw: layeredBeamDraw(0),
      chargeT: 30,
    }),
    // Volt Switch: Thunderbolt's lightning (bolt, famE.js): a crackling orb over the user's head while live; each hit a bolt to the target,
    // a flash and an electric shell on it; a big hit adds a strike burst, cracks and a scorch, and a second bolt from the sky into the
    // ground unless a 2D bolt from the sky was just seen.
    'Volt Switch': bolt({
      type: 'electric',
    }),
    // Overdrive: five gold sound rings (sound, famE.js) from the user's chest, starting 8 wide and widening 0.3 per unit travelled. grow: 1
    // is sound's default.
    Overdrive: sound({
      colors: GOLD_COLORS,
      from: 'chest',
      n: 5,
      wide: 0.3,
      r0: 8,
      grow: 1,
    }),
    // Poison Gas: a purple powder cloud (powder, famE.js) shaken from the crown, drifting over in an arc and lingering round the target.
    'Poison Gas': powder({
      colors: makePalette([170, 90, 200], [206, 150, 230], [240, 220, 250], [70, 20, 100]),
    }),
    // The stares and calls (faceWaves): rings rolling from the user's face to the target.
    // Scary Face: dark zigzag rings.
    'Scary Face': faceWaves(SHADOW_COLORS, {
      jag: true,
    }),
    // Glare: yellow zigzag rings.
    Glare: faceWaves(makePalette([230, 200, 60], [255, 236, 140], [255, 252, 220], [130, 100, 0]), {
      jag: true,
    }),
    // Fake Tears: blue rings.
    'Fake Tears': faceWaves(makePalette([110, 170, 255], [190, 220, 255], [240, 248, 255], [30, 70, 180])),
    // Charm: pink rings.
    Charm: faceWaves(CHARM_COLORS),
    // Taunt: four dark zigzag rings.
    Taunt: faceWaves(SHADOW_COLORS, {
      jag: true,
      n: 4,
    }),
    // Torment: purple zigzag rings.
    Torment: faceWaves(PURPLE_COLORS, {
      jag: true,
    }),
    // Encore: four gold rings.
    Encore: faceWaves(STAR_COLORS, {
      n: 4,
    }),
    // Yawn: pale blue rings, slower (0.02 of the way a frame).
    Yawn: faceWaves(makePalette([170, 190, 255], [214, 226, 255], [246, 248, 255], [60, 80, 180]), {
      speed: 0.02,
    }),
    // Lock-On: two red rings.
    'Lock-On': faceWaves(makePalette([255, 80, 70], [255, 160, 150], [255, 236, 230], [140, 10, 10]), {
      n: 2,
    }),
    // Parting Shot: four dark rings.
    'Parting Shot': faceWaves(SHADOW_COLORS, {
      n: 4,
    }),
    // power (famF.js): while live the user stands in an aura over a ground ring, with streaks flying in and a rim glow; once its stat
    // stages change (or at the end) a finale bursts over it with up rows of rising chevrons, then everything fades. sig draws the move's
    // own look every frame.
    // Bulk Up: fighting colours, a stronger aura (five flames, the sheath at 0.4) and two rows of chevrons.
    'Bulk Up': power({
      type: 'fighting',
      colors: FIGHTING_COLORS,
      aura: auraOf(FIGHTING_COLORS, {
        n: 5,
        sheath: 0.4,
      }),
      up: 2,
    }),
    // Belly Drum: orange, drum beats from the chest (drawDrumBeats) and three rows of chevrons.
    'Belly Drum': power({
      type: 'normal',
      colors: makePalette([236, 120, 60], [255, 190, 140], [255, 240, 220], [140, 40, 10]),
      sig: drawDrumBeats,
      up: 3,
    }),
    // Howl: normal-type colours, rings rising from the mouth (drawHowlRings) and one row of chevrons.
    Howl: power({
      type: 'normal',
      colors: NORMAL_COLORS,
      sig: drawHowlRings,
      up: 1,
    }),
    // Coil: poison colours, rings climbing the body (drawCoilRings) and two rows of chevrons.
    Coil: power({
      type: 'poison',
      colors: POISON_COLORS,
      sig: drawCoilRings,
      up: 2,
    }),
    // Stockpile: normal-type colours, an orb at the chest (drawStockpileOrb) and one row of chevrons.
    Stockpile: power({
      type: 'normal',
      colors: NORMAL_COLORS,
      sig: drawStockpileOrb,
      up: 1,
    }),
    // Destiny Bond: purple; eight dark puffs rise round the body in place of the aura's sheath, dots link the user to the target
    // (drawDestinyLink), and no chevrons.
    'Destiny Bond': power({
      type: 'ghost',
      colors: PURPLE_COLORS,
      aura: auraOf(PURPLE_COLORS, {
        dark: [
          [52, 34, 110],
          [12, 8, 34],
        ],
        n: 6,
      }),
      sig: drawDestinyLink,
      up: 0,
    }),
    // heal (famF.js): a shaft of light falls on the user, a halo sinks onto its head, motes rise and a ground ring glows; each time its HP
    // goes up a heal burst plays. shaftC colours the shaft, pulseC the burst and the rim glow, and sig adds the move's own look.
    // Swallow: heal's defaults: green, with an amber shaft.
    Swallow: heal({}),
    // Wish: a gold shaft and five circling stars (drawWishStars).
    Wish: heal({
      sig: drawWishStars,
      shaftC: [
        [255, 220, 120],
        [255, 240, 190],
      ],
    }),
    // Healing Wish: a pink shaft, a pink burst and rim glow, and the circling stars.
    'Healing Wish': heal({
      sig: drawWishStars,
      shaftC: [
        [255, 170, 210],
        [255, 220, 240],
      ],
      pulseC: HEALING_WISH_COLORS,
    }),
    // Refresh: a pale blue shaft.
    Refresh: heal({
      shaftC: [
        [140, 220, 255],
        [210, 240, 255],
      ],
    }),
    // wall (famF.js): a glowing panel slides out in front of the user from its raised hand or chest and two side panels follow; a hit the
    // user takes makes it flash. Everything fades over 36 frames after the end, with shards raining down from 30 frames after it.
    // Light Screen: a gold wall.
    'Light Screen': wall({
      colors: LIGHT_SCREEN_COLORS,
    }),
    // Barrier: a lilac wall.
    Barrier: wall({
      colors: BARRIER_COLORS,
    }),
    // The terrains (terrain): a power def with no chevrons, and terrainSig's motes and ground ring round the user.
    // Electric Terrain: pale yellow sparks, and three sparks thrown up from the ring every 4th frame.
    'Electric Terrain': terrain('electric'),
    // Grassy Terrain: green leaves.
    'Grassy Terrain': terrain('grassy'),
    // Psychic Terrain: pink-violet dots.
    'Psychic Terrain': terrain('psychic'),
    // Misty Terrain: pale pink puffs that grow as they drift.
    'Misty Terrain': terrain('misty'),
    // Fiery Wrath: a crimson boom (nova, famG.js): a pulsing orb charges over the user, then a burst (a flash, a fireball turning to smoke,
    // a crater, a mushroom cloud) with a ground ring reaching at least 110; letGo sets it off as soon as the 2D move bursts. 3 frames after
    // each hit, a crimson strike on the target (hitC).
    'Fiery Wrath': nova({
      colors: CRIMSON_COLORS,
      kind: 'boom',
      R: 110,
      letGo: true,
      hitC: [CRIMSON_COLORS[0], CRIMSON_COLORS[0], CRIMSON_COLORS[1], CRIMSON_COLORS[3]],
    }),
    // storm (famG.js): a whirling column on the target (with follow, on the move's biggest 2D shape), fading in over 12 frames, growing
    // over 18 and fading out over 24 after the end. R and H are its radius and height in its host's radii and heights, spin its turning
    // speed and widen how much wider its top is (a funnel above 0.3, else a cone).
    // Twister: dragon colours on the biggest 2D shape: a tall funnel spinning fast.
    Twister: storm({
      follow: true,
      type: 'dragon',
      colors: DRAGON_COLORS,
      R: 1.3,
      H: 2.2,
      spin: 0.26,
      widen: 0.6,
    }),
    // Sand Tomb: ground colours on the target: a short, wide funnel.
    'Sand Tomb': storm({
      type: 'ground',
      colors: GROUND_COLORS,
      R: 1.4,
      H: 1.3,
      spin: 0.22,
      widen: 0.4,
    }),
    // Water Pledge: water colours on the biggest 2D shape: a very tall, narrow cone.
    'Water Pledge': storm({
      follow: true,
      type: 'water',
      colors: WATER_COLORS,
      R: 1.1,
      H: 2.6,
      spin: 0.2,
      widen: 0.2,
    }),
    // Defog: pale grey-blue on the target: a wide funnel.
    Defog: storm({
      colors: makePalette([200, 220, 240], [236, 244, 255], [255, 255, 255], [110, 130, 160]),
      R: 1.6,
      H: 1.6,
      spin: 0.2,
      widen: 0.8,
    }),
    // Rock Tomb: rocks falling on the target (sky, famG.js): three on the first hit and two on each later one, size 10. Before the first
    // hit an orb grows at the user's mouth with a beam shooting up from it, and a ring closes on a dark pool at the target's feet.
    'Rock Tomb': sky({
      type: 'rock',
      body: 'rock',
      n: 3,
      m: 2,
      size: 10,
    }),
    // Grass Knot: four roots bursting out of the ground under the target (erupt, famG.js, 1.2 target heights); before the first hit a dark
    // pool with glowing cracks grows at its feet.
    'Grass Knot': erupt({
      type: 'grass',
      kind: 'roots',
      n: 4,
      h: 1.2,
    }),
    // Haze: drawHaze every frame. The 2D lights and particles are hidden; the use is kept 50 frames after the end (the cloud fades over
    // 45).
    Haze: {
      linger: 50,
      hideParticles: () => true,
      hideLights: () => true,
      frame(use, kit) {
        drawHaze(use, kit);
      },
    },
    // Smack Down: big tan rocks (volley, rockAt).
    'Smack Down': volley({
      colors: ROCK_COLORS,
      r: 12,
      draw: rockAt,
      cluster: 1,
      tw: 0.45,
    }),
    // Meteor Beam: a wide amber layered beam (beam) from the face after a 30-frame charge, with a strong shake (kick 0.7).
    'Meteor Beam': beam({
      colors: METEOR_BEAM_COLORS,
      w: 12,
      kick: 0.7,
      from: 'face',
      draw: layeredBeamDraw(0),
      chargeT: 30,
    }),
    // Dragon Tail: like Zap Cannon, it keeps its 2D look and draws nothing in 3D; its frame hook would put a dragon-coloured light on each
    // 2D shape up to 220 across.
    'Dragon Tail': {
      hide: false,
      frame(use, kit) {
        for (const blob of use.blobs || []) {
          if (Math.max(blob.w, blob.h) > 220) continue;
          const pos = kit.lift(blob.cx, blob.cy);
          kit.light(pos, DRAGON_COLORS[1], 0.6, 90);
        }
      },
    },
    // Super Fang: a big normal-type bite (fangs).
    'Super Fang': fangs({
      type: 'normal',
      size: 1.35,
    }),
    // Rising Voltage: a gold magic column out of the ground under the target (erupt, kind magic, 1.5 target heights), with a glowing crack
    // running along the ground from the user to the target; before the first hit a dark pool with glowing cracks and circling flame licks.
    'Rising Voltage': erupt({
      colors: GOLD_COLORS,
      kind: 'magic',
      line: true,
      h: 1.5,
    }),
    // Expanding Force: a magenta gleam (nova, famG.js): two turning flares and a charge gathering on the user, then a flash, a swelling
    // shell, a ground ring (reaching at least 90, the default) and 14 rays tipped with stars; 3 frames after each hit, a strike on the
    // target.
    'Expanding Force': nova({
      colors: MAGENTA_COLORS,
      kind: 'gleam',
      R: 90,
    }),
  };
export { CUSTOM };
