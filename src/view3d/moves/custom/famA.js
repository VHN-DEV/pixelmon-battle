// Custom 3D moves, family A: 40 contact moves, all built by one def builder, blow (punches, palms, kicks, stomps, chops, tail and
// weapon swings, horn stabs, uppercuts and a tongue). The moves: Close Combat, Meteor Mash, Drain Punch, Bone Rush, Sucker Punch,
// Iron Tail, Sky Uppercut, Mach Punch, Ice Punch, First Impression, Poison Jab, Blaze Kick, Sacred Sword, Brick Break, Megahorn,
// Shadow Punch, Dynamic Punch, Aqua Tail, High Jump Kick, Wood Hammer, Kowtow Cleave, Hammer Arm, Fire Punch, Superpower, Bullet
// Punch, Double Kick, Throat Chop, Triple Axel, Lunge, Crabhammer, Dizzy Punch, Rock Smash, Focus Punch, Seismic Toss, Fury
// Attack, Horn Attack, Lick, Force Palm, Rock Climb and Karate Chop.
// Who uses it: moves/table.js merges CUSTOM into both MOVES3D and MOVES3D_V2 (after custom/v2.js and v2b.js, before famB–famG),
// and no file merged later defines these moves again, so all 40 defs are the ones moves/index.js plays in the game. The file
// also exports blow: famH.js imports it and builds 10 of its moves with it.
// How a blow move looks: while the move is live the user holds a glowing orb in the look of the move's element (drawElementOrb)
// at the part it strikes with; each hit plays one blow or a flurry of them (playBlow: the orb flies in, a swing arc, a stab of
// cones or a tongue, then a hit effect), and the last blow of a hit leaves an element splash on the ground (elementSplash).
// Local helpers: axes and rotations (X_AXIS, Y_AXIS, DOWN, xAxisTo, yAxisTo, turnOnGround; Z_AXIS is not used), sizes and colours
// (userSizeOf, brightness, dimHot, hitPalette, paletteFor, elementFor, ELEMENT_OF_TYPE and the palettes), points on a fighter
// (feetY, hasHighHand, fistPoint, raisedHandPoint, leadFoot, browPoint, tailPoint, partOfKind, defaultPart, partPoint,
// blowSource), the user's motion (userMotion), the hideParticles filter isGlowing, shared drawings (drawRing, drawElementOrb,
// flyOrb, solidTube, solidBall, hitBurst, quietHit, cameraBasis, starBurst, inwardLines, crushBurst, punchThrough, swingArc,
// elementSplash, groundCrater), status effects (dizzyStars, paralysisSparks, freezeSpikes, showNewStatus), the blow itself
// (FLURRY_YAWS, FLURRY_LIFTS, playBlow, blow) and the drawings of single moves (updraft, explosion, drawBone, drawHammer,
// drawSword, drawHorn, drawPortal, drainEffect, fizzle, crashLanding). PURPLE_COLORS, FIGHTING_COLORS and SLATE_SOLID are not
// used. xAxisTo and isGlowing are the same as in custom/h.js; sizeOf, near, gather and zig come from custom/v2.js.
// Each move is a set of hooks (see moves/index.js: use is the move in progress, with user f, target t, data, seed, age, live,
// hits). A palette is [main, light, hot (near white), dark], like the kit's TYPE palettes; a colour pair is [colorA, colorB] for
// one kit drawing.

import * as THREE from '/vendor/three/three.bundle.js';
import { V as vec3, pal as paletteOf, clamp01, easeOut, mixc as mixColor } from '/view3d/moves/kit.js';
import { aim, show, roll, perp, after } from '/view3d/moves/arch.js';
import { sizeOf, near, gather, zig } from '/view3d/moves/custom/v2.js';
// The world axes (Z_AXIS is not used), straight down, white and a full turn (radians).
const X_AXIS = new THREE.Vector3(1, 0, 0),
  Y_AXIS = new THREE.Vector3(0, 1, 0),
  Z_AXIS = new THREE.Vector3(0, 0, 1),
  DOWN = new THREE.Vector3(0, -1, 0),
  WHITE = [255, 255, 255],
  TAU = Math.PI * 2,
  // The rotations that turn +x, or +y, to dir (a unit vector).
  xAxisTo = (dir) => new THREE.Quaternion().setFromUnitVectors(X_AXIS, dir),
  yAxisTo = (dir) => new THREE.Quaternion().setFromUnitVectors(Y_AXIS, dir),
  // Mesh head and tail options that show the whole shape, none of it swept away (the defaults of kit.wave, kit.pool and kit.hoop).
  FULL_SWEEP = {
    head: 9,
    tail: -9,
  },
  /**
   * A flat ring (the kit's 'ring' mesh, as kit.wave draws on the ground) of radius around pos, square to axis. Additive unless
   * opts.add is false; opts: scroll (0.8), seed, hot (0.3), erode. Not drawn at radius 0.3 or less, or alpha 0.01 or less.
   */
  drawRing = (kit, pos, axis, radius, colorA, colorB, alpha, opts = {}) => {
    radius > 0.3 &&
      alpha > 0.01 &&
      kit.shape('ring', pos, [radius, 1, radius], yAxisTo(axis), colorA, colorB, alpha, {
        add: opts.add !== false,
        mode: 0,
        ...FULL_SWEEP,
        scroll: opts.scroll ?? 0.8,
        tileU: 1,
        tileV: 1,
        seed: opts.seed ?? 0,
        hot: opts.hot ?? 0.3,
        erode: opts.erode ?? 0,
      });
  },
  // dir turned by angle (radians) about the vertical, from +x toward +z: a new vector (dir is kept).
  turnOnGround = (dir, angle) =>
    vec3(dir.x * Math.cos(angle) - dir.z * Math.sin(angle), dir.y, dir.x * Math.sin(angle) + dir.z * Math.cos(angle)),
  // How big the held orb and the user's effects should be: its height (kit.H) over 38, kept within 0.85–1.8 (v2.js sizeOf, used
  // for the target, allows up to 2).
  userSizeOf = (kit, fighter) => Math.max(0.85, Math.min(1.8, kit.H(fighter) / 38)),
  // The hideParticles filter: the 2D glow particles and the other additive glowing ones (glow set, add not false).
  isGlowing = (particle) => particle.shape === 'glow' || (!!particle.glow && particle.add !== false),
  // How light a colour is, 0–1: the mean of its channels.
  brightness = (color) => (color[0] + color[1] + color[2]) / 765,
  // The height of a fighter's feet: its jump height z, never below 0.
  feetY = (fighter) => Math.max(0, fighter.z || 0),
  // Whether the fighter has a hand anchor (the right one, else the left) more than 0.3 of its height above its feet.
  hasHighHand = (kit, fighter) => {
    const hand = kit.at(fighter, 'handR') || kit.at(fighter, 'handL');
    return !!hand && hand.y - feetY(fighter) > kit.H(fighter) * 0.3;
  };
// Where a punch starts: the hand nearer the opponent, or before the chest of a model without hands (kit.fist).
function fistPoint(kit, fighter, dir) {
  return kit.fist(fighter, dir);
}
// Where a chop starts: the hand (kit.hand) when the fighter holds one high (hasHighHand), else its chest moved 0.45 of its radius
// along dir and up 0.08 of its height.
function raisedHandPoint(kit, fighter, dir) {
  return hasHighHand(kit, fighter)
    ? kit.hand(fighter)
    : kit
        .chest(fighter)
        .addScaledVector(dir, (fighter.radius || 12) * 0.45)
        .add(vec3(0, kit.H(fighter) * 0.08, 0));
}
// Where a kick or stomp starts: of the two foot anchors the one nearer the opponent (with no opponent, nearer a point 50 ahead along
// dir); the one foot anchor when there is only one; else kit.foot.
function leadFoot(kit, fighter, dir) {
  const right = kit.at(fighter, 'footR'),
    left = kit.at(fighter, 'footL');
  if (!right || !left) return right || left || kit.foot(fighter);
  const opponent = fighter.opp,
    targetX = opponent ? opponent.x : fighter.x + dir.x * 50,
    targetZ = opponent ? opponent.y : fighter.y + dir.z * 50;
  return Math.hypot(right.x - targetX, right.z - targetZ) <= Math.hypot(left.x - targetX, left.z - targetZ) ? right : left;
}
// Where a horn or head blow starts: halfway from the face (kit.head) to the crown anchor, or the face when there is no crown anchor.
function browPoint(kit, fighter) {
  const head = kit.head(fighter),
    crown = kit.at(fighter, 'crown');
  return crown ? head.lerp(crown, 0.5) : head;
}
// Where a tail swing starts: the tail anchor, else a point behind the body (0.9 of the radius back against dir, 0.15 of the height
// up).
function tailPoint(kit, fighter, dir) {
  return (
    kit.at(fighter, 'tail') ||
    vec3(
      fighter.x - dir.x * (fighter.radius || 12) * 0.9,
      feetY(fighter) + kit.H(fighter) * 0.15,
      fighter.y - dir.z * (fighter.radius || 12) * 0.9,
    )
  );
}
/**
 * A blow's orb flying from from to to (eased out), reaching to frames frames after it starts, on its last frame; on the way it is
 * pushed out by bow × sin(π × the share flown) and leaves a trail (trailKey). styled: drawn by drawElementOrb (fading to 0.7; seed
 * varies its texture); otherwise a plain orb and a bloom.
 */
function flyOrb(kit, element, palette, from, to, size, frames, bow, seed, trailKey, styled = true) {
  kit.spawn(frames + 1, (progress) => {
    const travel = easeOut(Math.min(1, (progress * (frames + 1)) / frames)),
      pos = from
        .clone()
        .lerp(to, travel)
        .addScaledVector(bow, Math.sin(travel * Math.PI));
    (styled
      ? drawElementOrb(kit, element, pos, size, palette, kit.frame, 1 - 0.3 * progress, seed)
      : (kit.orb(pos, size * 0.6, palette[1], palette[0], 0.85, {
          scroll: 3,
          hot: 0.3,
        }),
        kit.bloom(pos, size * 1.6, palette[0], 0.18)),
      kit.trail(trailKey, pos, size * 0.85, palette[1], palette[0], 12));
  });
}
// Palettes. Normal-type blows (paletteFor): a warm orange tan, in place of the kit's normal palette.
const NORMAL_COLORS = [
    [230, 152, 60],
    [250, 196, 108],
    [255, 230, 186],
    [140, 84, 28],
  ],
  // Meteor Mash: blue with a gold hot colour.
  METEOR_COLORS = [
    [48, 88, 196],
    [92, 136, 228],
    [255, 206, 104],
    [16, 24, 76],
  ],
  // Gold: stars, steel glints and sparks, the comet look, dizzy stars and Dizzy Punch.
  GOLD_COLORS = [
    [255, 214, 90],
    [255, 240, 170],
    [255, 250, 220],
    [200, 130, 20],
  ],
  // Force Palm: blue.
  FORCE_PALM_COLORS = [
    [60, 150, 255],
    [140, 210, 255],
    [236, 250, 255],
    [20, 70, 190],
  ],
  // Sucker Punch, Kowtow Cleave and Throat Chop: dark purple.
  DARK_COLORS = [
    [118, 70, 168],
    [172, 120, 220],
    [230, 212, 250],
    [34, 18, 52],
  ],
  // Shadow Punch and Lick: ghost purple.
  GHOST_COLORS = [
    [124, 84, 220],
    [176, 140, 255],
    [236, 222, 255],
    [40, 20, 90],
  ],
  // Iron Tail and Bullet Punch: steel blue with a gold hot colour.
  STEEL_COLORS = [
    [54, 86, 142],
    [96, 132, 190],
    [255, 204, 104],
    [16, 22, 40],
  ],
  // A colour pair: the steel orb's solid knob and the dark ends of the steel splash's shards.
  STEEL_GREY = [
    [112, 126, 152],
    [30, 36, 50],
  ],
  // Iron Tail's and Bullet Punch's hit colours (impC): a darker steel blue.
  STEEL_HIT_COLORS = [
    [40, 64, 112],
    [66, 98, 156],
    [236, 186, 86],
    [12, 16, 30],
  ],
  // Meteor Mash's hit colours (impC) and its star burst.
  METEOR_HIT_COLORS = [
    [34, 62, 160],
    [60, 100, 200],
    [250, 190, 80],
    [10, 14, 44],
  ],
  // First Impression, Megahorn and Lunge: green.
  BUG_COLORS = [
    [124, 178, 30],
    [176, 214, 64],
    [236, 250, 170],
    [54, 88, 10],
  ],
  // Aqua Tail and Crabhammer: blue.
  WATER_COLORS = [
    [36, 110, 220],
    [86, 164, 240],
    [196, 232, 255],
    [12, 46, 146],
  ],
  // Ice Punch and Triple Axel: pale blue.
  ICE_COLORS = [
    [80, 170, 240],
    [150, 214, 255],
    [220, 244, 255],
    [30, 90, 190],
  ],
  // The drain look: green (the drain orb's dots, drainEffect).
  DRAIN_COLORS = [
    [110, 230, 130],
    [190, 255, 190],
    [240, 255, 240],
    [40, 160, 80],
  ],
  // Bone Rush: orange (also the bone's glow and trails).
  BONE_RUSH_COLORS = [
    [222, 150, 64],
    [246, 196, 112],
    [255, 236, 190],
    [132, 78, 30],
  ],
  // Wood Hammer: green.
  WOOD_HAMMER_COLORS = [
    [96, 172, 48],
    [150, 214, 88],
    [222, 248, 176],
    [40, 90, 22],
  ],
  // Sacred Sword: blue (also the sword's glow on the swing).
  SACRED_SWORD_COLORS = [
    [60, 130, 250],
    [120, 180, 255],
    [220, 236, 255],
    [24, 60, 180],
  ],
  // A purple palette (not used).
  PURPLE_COLORS = [
    [200, 90, 230],
    [226, 150, 246],
    [248, 220, 255],
    [100, 30, 130],
  ],
  // Rock Climb: tan.
  ROCK_CLIMB_COLORS = [
    [196, 150, 96],
    [230, 196, 140],
    [250, 236, 204],
    [104, 70, 40],
  ],
  // Colour pairs: near black ground cracks (groundCrater), grey smoke, sandy dust, dark brown scorch marks (also the chop's
  // cracks), snow, ice chunks and spikes, white water spray, leaves, rubble, dark purple smoke, poison, bone, wood, brick, slate
  // (Iron Tail's spikes, steel chips) and pink (the tongue, licks and drips; Dizzy Punch's second ring).
  CRACK = [
    [30, 27, 26],
    [8, 7, 7],
  ],
  SMOKE = [
    [96, 88, 88],
    [36, 32, 34],
  ],
  DUST = [
    [204, 184, 150],
    [112, 94, 70],
  ],
  SCORCH = [
    [52, 36, 24],
    [22, 15, 10],
  ],
  SNOW = [
    [246, 252, 255],
    [168, 214, 250],
  ],
  ICE_ROCK = [
    [206, 238, 255],
    [56, 132, 226],
  ],
  SPRAY = [
    [236, 248, 255],
    [120, 190, 240],
  ],
  LEAF = [
    [150, 226, 90],
    [40, 120, 40],
  ],
  RUBBLE = [
    [176, 150, 112],
    [70, 54, 38],
  ],
  DARK_SMOKE = [
    [58, 40, 78],
    [14, 8, 22],
  ],
  VENOM = [
    [190, 90, 220],
    [80, 24, 110],
  ],
  BONE = [
    [226, 204, 160],
    [132, 106, 70],
  ],
  WOOD = [
    [150, 100, 56],
    [70, 42, 20],
  ],
  BRICK = [
    [196, 96, 64],
    [110, 48, 30],
  ],
  SLATE = [
    [136, 150, 176],
    [40, 48, 66],
  ],
  TONGUE = [
    [255, 130, 170],
    [170, 50, 100],
  ],
  // The element look of each type (drawElementOrb, elementSplash): grass is wood; fairy, dragon, flying, normal and fighting are
  // plain. A def's el can also choose comet, aura, lick, drain or bone.
  ELEMENT_OF_TYPE = {
    fire: 'fire',
    ice: 'ice',
    dark: 'dark',
    ghost: 'ghost',
    steel: 'steel',
    water: 'water',
    poison: 'poison',
    bug: 'bug',
    grass: 'wood',
    ground: 'ground',
    rock: 'rock',
    electric: 'electric',
    psychic: 'psychic',
    fairy: 'plain',
    dragon: 'plain',
    flying: 'plain',
    normal: 'plain',
    fighting: 'plain',
  },
  // A blow def's palette: opts.colors (a palette, or a function of use that gives one), else NORMAL_COLORS for a normal-type
  // move, else the kit palette of opts.type or of the move's type.
  paletteFor = (opts, use) =>
    (typeof opts.colors == 'function' ? opts.colors(use) : opts.colors) ||
    ((opts.type || use.move?.type) === 'normal' ? NORMAL_COLORS : paletteOf(opts.type || use.move?.type)),
  // A blow def's element look: opts.el, else that of opts.type or of the move's type (ELEMENT_OF_TYPE), else plain.
  elementFor = (opts, use) => opts.el || ELEMENT_OF_TYPE[opts.type || use.move?.type] || 'plain';
/**
 * How the user moved since the last call, from its place noted in use.data (px, py, pz): sp (speed on the ground), sp3 (speed
 * in 3D, with the jump height), vy (change of the jump height z), z, run (sp3 over 1.5) and two unit directions, flat (on the
 * ground) and dir (3D), kept from the last frame it ran (before that, aim: user to target). A move of more than 60 units in one
 * frame is a jump of place, not a run: it is not counted as running and does not change the directions. Like userMotion in
 * custom/h.js, which keeps only a ground direction.
 */
function userMotion(use, kit) {
  const data = use.data,
    user = use.f,
    z = Math.max(0, user.z || 0),
    dx = user.x - (data.px ?? user.x),
    dy = user.y - (data.py ?? user.y),
    dz = z - (data.pz ?? z),
    flatSpeed = Math.hypot(dx, dy),
    speed = Math.hypot(flatSpeed, dz),
    warped = flatSpeed > 60;
  return (
    (data.px = user.x),
    (data.py = user.y),
    (data.pz = z),
    flatSpeed > 1.5 && !warped && (data.flat = vec3(dx / flatSpeed, 0, dy / flatSpeed)),
    speed > 1.5 && !warped && (data.dir = vec3(dx / speed, dz / speed, dy / speed)),
    {
      sp: flatSpeed,
      sp3: speed,
      vy: dz,
      z: z,
      run: speed > 1.5 && !warped,
      dir: data.dir || aim(kit, use),
      flat: data.flat || aim(kit, use),
    }
  );
}
/**
 * One frame of the glowing orb a blow is thrown with, at pos, size about its radius, faded by alpha (nothing under 0.02). The
 * body by element: steel, a solid grey knob in a shell; dark and ghost, a solid dark core in a shell; the rest, a glowing orb
 * (seed varies its texture) in a shell; then a bloom and a light. Around it, moved by frame: fire, six flame licks and five
 * sparks rising; ice, five ice chunks and four shards circling and four snowflakes falling; comet, five gold stars circling, a
 * small gold orb and a tilted gold hoop turning; dark, smoke puffs rising; ghost and aura, wisps rising; lick, three pink drips
 * falling; drain, green dots circling; steel, gold glints that flash on and off; water, drops circling; poison, drips falling
 * and bubbles rising; wood, leaves circling; ground and rock, chunks circling; electric, two short bolts out of it every other
 * frame; any other element (plain, bug, psychic, bone), four streaks circling.
 * On a flat card the picture shows the fist or foot itself: no solid body over it, only a glow round it and what circles it.
 */
function drawElementOrb(kit, element, pos, size, palette, frame, alpha, seed) {
  if (!(alpha < 0.02))
    switch (
      (kit.cards
        ? (['fire', 'dark', 'ghost'].includes(element) || kit.flare(pos, size * 1.6, palette[2], palette[1], 0.55 * alpha, frame * 0.4),
          kit.bloom(pos, size * 2.2, palette[0], 0.35 * alpha))
        : element === 'steel'
        ? (kit.knob(pos, size * 0.6, STEEL_GREY, alpha),
          kit.shell(pos, size * 1.12, palette[1], palette[0], 0.75 * alpha, {
            scroll: 2,
            erode: 0.2,
            hot: 0.1,
          }),
          kit.bloom(pos, size * 1.7, palette[0], 0.16 * alpha))
        : element === 'dark' || element === 'ghost'
          ? (kit.orb(pos, size * 0.8, palette[3], DARK_SMOKE[1], alpha, {
              add: false,
              scroll: 0.8,
              hot: 0,
            }),
            kit.shell(pos, size * 1.3, palette[1], palette[0], 0.8 * alpha, {
              scroll: 1.4,
              erode: 0.25,
              hot: 0,
            }),
            kit.bloom(pos, size * 1.8, palette[0], 0.14 * alpha))
          : (kit.orb(pos, size * 0.72, palette[1], palette[0], 0.85 * alpha, {
              scroll: 3,
              hot: 0.3,
              erode: 0.08,
              seed: seed % 7,
            }),
            kit.shell(pos, size * 1.3, palette[1], palette[0], 0.6 * alpha, {
              scroll: 2,
              erode: 0.25,
              hot: 0.1,
            }),
            kit.bloom(pos, size * 2, palette[0], 0.2 * alpha)),
      kit.light(pos, palette[1], 0.5 * alpha, 70),
      element)
    ) {
      case 'fire': {
        for (let i = 0; i < 6; i++) {
          const angle = i * 1.047 + frame * 0.15,
            rise = (frame * 0.08 + i * 0.29) % 1;
          kit.lick(
            vec3(pos.x + Math.cos(angle) * size * 0.7, pos.y - size * 0.2 + rise * size * 1.5, pos.z + Math.sin(angle) * size * 0.7),
            size * 0.95,
            size * (1.7 + rise),
            i % 2 ? palette[1] : palette[0],
            palette[3],
            0.55 * alpha * (1 - rise * 0.7),
            0.2 + 0.6 * rise,
          );
        }
        for (let i = 0; i < 5; i++) {
          const climb = (frame * 0.9 + i * 7) % (size * 4.5);
          kit.part(
            'dot',
            vec3(pos.x + Math.cos(i * 2.3 + frame * 0.05) * size, pos.y + climb, pos.z + Math.sin(i * 2.3 + frame * 0.05) * size),
            1.1,
            [255, 226, 120],
            palette[0],
            alpha * (1 - climb / (size * 4.5)),
            {
              add: true,
            },
          );
        }
        break;
      }
      case 'ice': {
        for (let i = 0; i < 5; i++) {
          const angle = i * 1.257 + frame * 0.04;
          kit.rock(
            vec3(
              pos.x + Math.cos(angle) * size * 0.8,
              pos.y + Math.sin(angle * 1.7 + i) * size * 0.5,
              pos.z + Math.sin(angle) * size * 0.8,
            ),
            size * 0.5,
            ICE_ROCK[0],
            ICE_ROCK[1],
            alpha,
            {
              yaw: angle,
              pitch: i,
              seed: i * 0.2,
            },
          );
        }
        for (let i = 0; i < 4; i++) {
          const angle = -frame * 0.2 + i * 1.571;
          kit.part(
            'shard',
            vec3(pos.x + Math.cos(angle) * size * 1.6, pos.y + Math.sin(angle * 1.3) * size * 0.6, pos.z + Math.sin(angle) * size * 1.6),
            2.6,
            palette[2],
            palette[0],
            0.85 * alpha,
            {
              add: true,
              w: 2.6,
              h: 6.5,
              rot: angle,
            },
          );
        }
        for (let i = 0; i < 4; i++) {
          const fall = (frame * 0.6 + i * 9) % (size * 5);
          kit.part(
            'snow',
            vec3(pos.x + Math.cos(i * 1.9) * size * 1.3, pos.y - fall + size, pos.z + Math.sin(i * 1.9) * size * 1.3),
            1.6,
            WHITE,
            SNOW[1],
            alpha * (1 - fall / (size * 5)),
            {
              add: false,
              rot: frame * 0.05 + i,
            },
          );
        }
        break;
      }
      case 'comet': {
        for (let i = 0; i < 5; i++) {
          const angle = frame * 0.25 + i * 1.257;
          kit.part(
            'star',
            vec3(
              pos.x + Math.cos(angle) * size * 1.5,
              pos.y + Math.sin(angle * 1.4 + i) * size * 0.7,
              pos.z + Math.sin(angle) * size * 1.5,
            ),
            2.4,
            GOLD_COLORS[1],
            GOLD_COLORS[3],
            alpha,
            {
              add: true,
              rot: frame * 0.2 + i,
            },
          );
        }
        (kit.orb(pos, size * 0.36, GOLD_COLORS[1], GOLD_COLORS[0], 0.7 * alpha, {
          scroll: 3,
          hot: 0.45,
        }),
          kit.hoop(
            pos,
            vec3(Math.cos(frame * 0.21), 0.6, Math.sin(frame * 0.21)).normalize(),
            size * 1.55,
            size * 0.16,
            GOLD_COLORS[1],
            GOLD_COLORS[3],
            0.8 * alpha,
            {
              scroll: 3,
              hot: 0.3,
            },
          ));
        break;
      }
      case 'dark':
        for (let i = 0; i < 6; i++) {
          const angle = frame * 0.12 + i * 1.047,
            rise = (frame * 0.04 + i / 6) % 1;
          kit.puff(
            vec3(pos.x + Math.cos(angle) * size * 1.1, pos.y - size * 0.5 + rise * size * 2.4, pos.z + Math.sin(angle) * size * 1.1),
            size * (0.6 + 0.5 * rise),
            DARK_SMOKE[0],
            DARK_SMOKE[1],
            0.6 * alpha * (1 - rise),
            0.3 + 0.5 * rise,
            angle,
          );
        }
        break;
      case 'ghost':
        for (let i = 0; i < 4; i++) {
          const angle = frame * 0.15 + i * 1.571,
            rise = (frame * 0.05 + i / 4) % 1;
          kit.part(
            'wisp',
            vec3(pos.x + Math.cos(angle) * size, pos.y + rise * size * 2, pos.z + Math.sin(angle) * size),
            size * 1.3,
            palette[1],
            palette[0],
            0.65 * alpha * (1 - rise),
            {
              add: true,
              rot: Math.PI / 2 + Math.sin(frame * 0.1 + i) * 0.4,
            },
          );
        }
        break;
      case 'aura':
        for (let i = 0; i < 6; i++) {
          const angle = i * 1.047 + frame * 0.07,
            rise = (frame * 0.05 + i / 6) % 1;
          kit.part(
            'wisp',
            vec3(pos.x + Math.cos(angle) * size * 0.9, pos.y + rise * size * 2.6, pos.z + Math.sin(angle) * size * 0.9),
            size * 1.2,
            palette[2],
            palette[0],
            0.7 * alpha * (1 - rise),
            {
              add: true,
              rot: Math.PI / 2,
            },
          );
        }
        break;
      case 'lick':
        for (let i = 0; i < 3; i++) {
          const fall = (frame * 0.06 + i / 3) % 1;
          kit.part(
            'drop',
            vec3(pos.x + Math.cos(i * 2.1) * size * 0.4, pos.y - size * 0.4 - fall * size * 3, pos.z + Math.sin(i * 2.1) * size * 0.4),
            2,
            TONGUE[0],
            TONGUE[1],
            alpha * (1 - fall),
            {
              add: false,
              rot: Math.PI,
            },
          );
        }
        break;
      case 'drain':
        for (let i = 0; i < 5; i++) {
          const angle = frame * 0.2 + i * 1.257;
          kit.part(
            'dot',
            vec3(pos.x + Math.cos(angle) * size * 1.5, pos.y + Math.sin(angle * 1.5) * size * 0.6, pos.z + Math.sin(angle) * size * 1.5),
            1.6,
            DRAIN_COLORS[1],
            DRAIN_COLORS[0],
            alpha,
            {
              add: true,
            },
          );
        }
        break;
      case 'steel':
        for (let i = 0; i < 3; i++) {
          const shine = Math.sin(frame * 0.6 + i * 2.1);
          if (shine < 0.3) continue;
          const angle = i * 2.1 + frame * 0.05;
          kit.part(
            'glint',
            vec3(pos.x + Math.cos(angle) * size * 0.8, pos.y + Math.sin(angle * 1.3) * size * 0.5, pos.z + Math.sin(angle) * size * 0.8),
            4.5 * shine,
            GOLD_COLORS[1],
            GOLD_COLORS[3],
            0.85 * alpha * shine,
            {
              add: true,
              rot: i,
            },
          );
        }
        break;
      case 'water':
        for (let i = 0; i < 6; i++) {
          const angle = frame * 0.22 + i * 1.047;
          kit.part(
            'drop',
            vec3(pos.x + Math.cos(angle) * size * 1.4, pos.y + Math.sin(angle * 1.6) * size * 0.5, pos.z + Math.sin(angle) * size * 1.4),
            2.2,
            SPRAY[0],
            palette[0],
            alpha,
            {
              add: false,
              rot: angle,
            },
          );
        }
        break;
      case 'poison': {
        for (let i = 0; i < 4; i++) {
          const fall = (frame * 0.05 + i / 4) % 1;
          kit.part(
            'drop',
            vec3(pos.x + Math.cos(i * 1.7) * size * 0.5, pos.y - size * 0.5 - fall * size * 3.5, pos.z + Math.sin(i * 1.7) * size * 0.5),
            2.2,
            VENOM[0],
            VENOM[1],
            alpha * (1 - fall),
            {
              add: false,
              rot: Math.PI,
            },
          );
        }
        for (let i = 0; i < 3; i++) {
          const rise = (frame * 0.03 + i / 3) % 1;
          kit.part(
            'bubble',
            vec3(pos.x + Math.cos(i * 2.1 + frame * 0.03) * size, pos.y + rise * size * 2.5, pos.z + Math.sin(i * 2.1) * size),
            2,
            palette[1],
            palette[0],
            alpha * (1 - rise),
            {
              add: false,
            },
          );
        }
        break;
      }
      case 'wood':
        for (let i = 0; i < 5; i++) {
          const angle = frame * 0.15 + i * 1.257;
          kit.part(
            'leaf',
            vec3(
              pos.x + Math.cos(angle) * size * 1.5,
              pos.y + Math.sin(angle * 1.3 + i) * size * 0.7,
              pos.z + Math.sin(angle) * size * 1.5,
            ),
            2.6,
            LEAF[0],
            LEAF[1],
            alpha,
            {
              add: false,
              rot: angle * 2,
            },
          );
        }
        break;
      case 'ground':
      case 'rock':
        for (let i = 0; i < 5; i++) {
          const angle = frame * 0.12 + i * 1.257;
          kit.part(
            'chunk',
            vec3(
              pos.x + Math.cos(angle) * size * 1.4,
              pos.y + Math.sin(angle * 1.5 + i) * size * 0.6,
              pos.z + Math.sin(angle) * size * 1.4,
            ),
            2,
            RUBBLE[0],
            RUBBLE[1],
            alpha,
            {
              add: false,
              rot: angle,
            },
          );
        }
        break;
      case 'electric':
        if (frame % 2 === 0)
          for (let i = 0; i < 2; i++) {
            const angle = kit.rnd(frame, i) * TAU;
            zig(
              kit,
              pos,
              pos.clone().add(vec3(Math.cos(angle) * size * 2.4, kit.srnd(frame, i + 3) * size * 2, Math.sin(angle) * size * 2.4)),
              0.8,
              WHITE,
              palette[0],
              frame * 7 + i,
              size * 0.7,
              4,
              alpha,
            );
          }
        break;
      default:
        for (let i = 0; i < 4; i++) {
          const angle = frame * 0.3 + i * 1.571;
          kit.streak(
            vec3(pos.x + Math.cos(angle) * size * 1.4, pos.y + Math.sin(angle * 1.2) * size * 0.6, pos.z + Math.sin(angle) * size * 1.4),
            vec3(-Math.sin(angle), 0, Math.cos(angle)),
            6,
            1.3,
            palette[2],
            palette[0],
            0.7 * alpha,
          );
        }
    }
}
// palette with a hot colour that is nearly white (brightness over 0.88) mixed halfway to the light colour; else palette itself.
const dimHot = (palette) =>
    brightness(palette[2]) > 0.88 ? [palette[0], palette[1], mixColor(palette[2], palette[1], 0.5), palette[3]] : palette,
  // A blow's hit colours when the def gives no impC: main darkened 40% toward dark, main darkened 12% (in the light colour's
  // place), the hot colour (dimHot) mixed 35% toward main, and dark.
  hitPalette = (palette) => {
    const tamed = dimHot(palette);
    return [
      mixColor(palette[0], palette[3], 0.4),
      mixColor(palette[0], palette[3], 0.12),
      mixColor(tamed[2], palette[0], 0.35),
      palette[3],
    ];
  };
/**
 * The hit effect of one blow at pos, sized by scale, in spec.impC or else hitPalette(palette). A quiet blow (one of a flurry
 * before the last) gets quietHit; any other kit.impact, dark for the dark and ghost elements, weighed by the hit (spec.h), or
 * for the big last blow of a flurry by the hit's weight + 0.3. Unless quiet or dark, a burst sprite in main and dark also
 * grows and fades over 6 frames (a quarter bigger for a big blow). spec.cam shakes the camera by that much. extra.smoke and
 * extra.ring set false leave those out of kit.impact; no caller passes ring.
 */
function hitBurst(kit, pos, palette, scale = 1, dir = null, spec = {}, extra = {}) {
  const weight = spec.h ? kit.weight(spec.h) : 0.45,
    colors = spec.impC || hitPalette(palette),
    dark = spec.el === 'dark' || spec.el === 'ghost',
    impactOpts = {
      s: scale,
      dir: dir,
      user: spec.user,
      dark: dark,
      smoke: extra.smoke,
    };
  if (
    (spec.quiet
      ? quietHit(kit, pos, colors, scale, dir)
      : spec.big && spec.flurry
        ? kit.impact(pos, colors, {
            ...impactOpts,
            w: Math.min(1, weight + 0.3),
          })
        : kit.impact(pos, colors, {
            ...impactOpts,
            h: spec.h,
            ring: extra.ring,
          }),
    !spec.quiet && !dark)
  ) {
    const rotation = kit.rnd(kit.frame, 13) * TAU,
      size = scale * (spec.big ? 1.25 : 1);
    kit.spawn(6, (progress) =>
      kit.part('burst', pos, 15 * size * (0.75 + 0.4 * easeOut(progress)), palette[0], palette[3], 0.85 * (1 - progress * progress), {
        rot: rotation,
        erode: progress * 0.3,
      }),
    );
  }
  spec.cam && kit.cam(spec.cam);
}
/**
 * A small hit at pos, sized by scale, in colors (a palette): a burst sprite for 4 frames, a ring facing the camera that widens
 * over 10 frames, six bouncing sparks thrown along dir and a light for 4 frames.
 */
function quietHit(kit, pos, colors, scale, dir) {
  const point = pos.clone(),
    rotation = kit.rnd(kit.frame, 9) * TAU,
    towardCam = kit.toCam(point);
  (kit.spawn(4, (progress) =>
    kit.part('burst', point, 10 * scale * (0.7 + 0.5 * progress), colors[1], colors[0], 0.6 * (1 - progress * 0.5), {
      add: true,
      rot: rotation,
    }),
  ),
    kit.spawn(10, (progress) =>
      kit.hoop(
        point,
        towardCam,
        (5 + 16 * easeOut(progress)) * scale,
        1.5 * scale * (1 - progress * 0.5),
        colors[1],
        colors[3],
        0.8 * (1 - progress),
        {
          hot: 0.3,
          scroll: 2,
        },
      ),
    ),
    kit.sparks(point, 6, 3 * Math.sqrt(scale), colors[1], colors[0], 14, {
      dir: dir,
      spread: 0.8,
      len: 5 * scale,
      bounce: true,
    }),
    kit.spawn(4, (progress) => kit.light(point, colors[1], 0.5 * (1 - progress), 70)));
}
// Axes square to the camera at pos: [right, up, towardCam], right level with the ground (+x when the camera looks straight down).
function cameraBasis(kit, pos) {
  const towardCam = kit.toCam(pos),
    right = vec3().crossVectors(towardCam, Y_AXIS);
  return (
    right.lengthSq() < 1e-4 && right.set(1, 0, 0),
    right.normalize(),
    [right, vec3().crossVectors(right, towardCam).normalize(), towardCam]
  );
}
/**
 * A star-shaped hit at pos, square to the camera, sized by scale: for life frames three burst sprites grow (a dark one in
 * palette's dark colour behind two in starColors) and fade after 60%; for 14 frames rays streaks shoot out from it (every
 * other one shorter); for 34 frames seven stars (four on lite) fly out, slow down and fall, each with a streak behind it.
 */
function starBurst(kit, pos, scale, palette, starColors = GOLD_COLORS, rays = 10, life = 9) {
  const centre = pos.clone(),
    rotation = kit.rnd(kit.frame, 5) * TAU,
    [right, up] = cameraBasis(kit, centre);
  (kit.spawn(life, (progress) => {
    const grow = 0.7 + 0.5 * easeOut(progress),
      fade = progress < 0.6 ? 1 : 1 - (progress - 0.6) / 0.4;
    (kit.part('burst', centre, 32 * scale * grow, palette[3], [6, 8, 18], 0.9 * fade, {
      rot: rotation,
    }),
      kit.part('burst', centre, 26 * scale * grow, starColors[0], starColors[3], 0.95 * fade, {
        rot: rotation + 0.3,
        erode: progress * 0.3,
      }),
      kit.part('burst', centre, 11 * scale * grow, starColors[1], starColors[0], 0.55 * fade, {
        add: true,
        rot: rotation + 0.9,
      }));
  }),
    kit.spawn(14, (progress, age, seed) => {
      for (let i = 0; i < rays; i++) {
        const angle = rotation + (i / rays) * TAU + kit.srnd(seed, i) * 0.2,
          rayDir = right.clone().multiplyScalar(Math.cos(angle)).addScaledVector(up, Math.sin(angle)),
          distance = (14 + 54 * easeOut(progress)) * scale * (0.7 + 0.5 * kit.rnd(seed, i + 7));
        kit.streak(
          centre.clone().addScaledVector(rayDir, distance),
          rayDir,
          (34 - 18 * progress) * scale * (i % 2 ? 0.7 : 1),
          2.2 * scale * (1 - progress * 0.6),
          starColors[1],
          starColors[3],
          0.9 * (1 - progress),
        );
      }
    }),
    kit.spawn(34, (progress, age, seed) => {
      for (let i = 0; i < (kit.lite ? 4 : 7); i++) {
        const angle = kit.rnd(seed, i) * TAU,
          speed = (2.2 + 2 * kit.rnd(seed, i + 9)) * Math.sqrt(scale),
          upSpeed = 1.6 + 2.2 * kit.rnd(seed, i + 19),
          // Frames of travel so far, each 10% slower than the last (at most 10); gravity pulls the star down on top of that.
          travel = (1 - Math.pow(0.9, age)) / 0.1,
          starPos = vec3(
            centre.x + Math.cos(angle) * speed * travel,
            Math.max(1.5, centre.y + upSpeed * travel - 0.05 * age * age),
            centre.z + Math.sin(angle) * speed * travel,
          ),
          heading = vec3(Math.cos(angle) * speed, upSpeed - 0.1 * age, Math.sin(angle) * speed).normalize();
        (kit.part('star', starPos, 3.6 * Math.sqrt(scale) * (1 - progress * 0.4), starColors[1], starColors[3], 1 - progress * progress, {
          add: true,
          rot: age * 0.25 + i,
        }),
          kit.streak(starPos.clone().addScaledVector(heading, -7), heading, 14, 1.6, starColors[1], starColors[3], 0.7 * (1 - progress)));
      }
    }));
}
/**
 * Speed lines closing in on pos for life frames: nine streaks (five on lite) in the plane square to the camera, each running in
 * from 70 × scale to 20 × scale away and starting again, in palette's hot and main colours; they fade over the last quarter.
 */
function inwardLines(kit, pos, scale, palette, life) {
  kit.spawn(life, (progress, age, seed) => {
    const centre = pos.clone(),
      [right, up] = cameraBasis(kit, centre),
      fade = progress > 0.75 ? (1 - progress) / 0.25 : 1,
      count = kit.lite ? 5 : 9;
    for (let i = 0; i < count; i++) {
      const phase = (age * 0.11 + kit.rnd(seed, i)) % 1,
        angle = (i / count) * TAU + kit.srnd(seed, i + 3) * 0.3,
        outward = right.clone().multiplyScalar(Math.cos(angle)).addScaledVector(up, Math.sin(angle)),
        distance = (70 - 50 * phase) * scale;
      kit.streak(
        centre.clone().addScaledVector(outward, distance),
        outward.clone().negate(),
        26 * scale * (1 - phase * 0.5),
        1.6 * scale,
        palette[2],
        palette[0],
        0.75 * fade * Math.sin(phase * Math.PI),
      );
    }
  });
}
/**
 * The crush of a big blow: three rings, 2 frames apart, push out along dir from pos (the first light, then main), each
 * widening and fading over 16 frames, and a ring of 14 dust puffs (seven on lite) spreads on the ground around feet for 34
 * frames.
 */
function crushBurst(kit, pos, dir, scale, palette, feet) {
  for (let i = 0; i < 3; i++)
    after(kit, i * 2, () => {
      const centre = pos.clone().addScaledVector(dir, (4 + 12 * i) * scale);
      kit.spawn(16, (progress) =>
        kit.hoop(
          centre.clone().addScaledVector(dir, 10 * progress * scale),
          dir,
          (10 + 6 * i + 34 * easeOut(progress)) * scale,
          (3 - 2 * progress) * scale,
          i ? palette[0] : palette[1],
          palette[3],
          0.85 * (1 - progress) ** 1.3,
          {
            erode: progress * 0.5,
            hot: 0.3,
            scroll: 2,
          },
        ),
      );
    });
  kit.spawn(34, (progress, age, seed) => {
    const spread = (12 + 60 * Math.pow(progress, 0.6)) * scale,
      count = kit.lite ? 7 : 14;
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * TAU + kit.rnd(seed, i) * 0.3;
      kit.puff(
        vec3(feet.x + Math.cos(angle) * spread, 3 + 5 * kit.rnd(seed, i + 60) + 8 * progress, feet.z + Math.sin(angle) * spread),
        (6 + 9 * progress) * scale * (0.7 + 0.6 * kit.rnd(seed, i + 90)),
        DUST[0],
        DUST[1],
        0.75 * (1 - progress) ** 1.2,
        0.15 + progress * 0.6,
        i + age * 0.03,
      );
    }
  });
}
/**
 * The force of a punch going through the target at pos: unless withCone is false, a cone with its tip at pos whose base runs
 * out 46 × scale along dir over 13 frames, fading; and rings ring sprites, 3 frames apart, that move out along dir, widen and
 * fade over 15 frames.
 */
function punchThrough(kit, pos, dir, scale, palette, rings = 2, withCone = true) {
  withCone &&
    kit.spawn(13, (progress) => {
      const distance = 46 * scale * easeOut(progress);
      kit.cone(
        pos.clone().addScaledVector(dir, distance),
        dir.clone().negate(),
        9 * scale * (1 - progress * 0.5),
        distance,
        palette[1],
        palette[0],
        0.6 * (1 - progress) ** 1.4,
        {
          scroll: 4,
          erode: 0.25 + progress * 0.6,
          hot: 0.15,
        },
      );
    });
  for (let i = 0; i < rings; i++)
    after(kit, i * 3, () =>
      kit.spawn(15, (progress) =>
        kit.part(
          'ring',
          pos.clone().addScaledVector(dir, 6 + i * 10 + 6 * progress),
          (10 + i * 5 + 22 * easeOut(progress)) * scale,
          palette[1],
          palette[0],
          0.85 * (1 - progress) ** 1.3,
          {
            add: true,
          },
        ),
      ),
    );
}
/**
 * A swung arc (kit.slash) in the plane of quat, size across, around a centre 0.6 × size back from pos along quat's x axis,
 * played over opts.life frames (16): its head sweeps round in the first third, its tail follows from 35% and it fades after
 * halfway. Three layers: a solid one (in the colour pair opts.solid, or thinner in main and dark), a light additive one and
 * a wider one in main and dark (additive unless opts.solid). opts.tool(kit, tip, centre, progress, alpha) draws a weapon each
 * frame: tip goes round the centre at size away, at (head − 0.5) × 2.5 radians from quat's x axis toward its y axis, and
 * alpha fades after 70%. Returns { cc, ax, ay } (the centre and the x and y axes of quat); no caller reads it.
 */
function swingArc(kit, pos, quat, size, palette, opts = {}) {
  const axisX = vec3(1, 0, 0).applyQuaternion(quat),
    axisY = vec3(0, 1, 0).applyQuaternion(quat),
    centre = pos.clone().addScaledVector(axisX, -size * 0.6),
    life = opts.life || 16;
  return (
    kit.spawn(life, (progress) => {
      const head = easeOut(Math.min(1, progress * 3.2)) * 1.1,
        tail = progress < 0.35 ? -0.2 : ((progress - 0.35) / 0.65) * 0.9,
        fade = progress < 0.5 ? 1 : 1 - (progress - 0.5) / 0.5;
      if (
        (opts.solid
          ? kit.slash(centre, quat, size * 1.06, opts.solid[0], opts.solid[1], 0.85 * fade, {
              add: false,
              head: head,
              tail: tail,
              scroll: 2,
              hot: 0,
              erode: 0.1 + progress * 0.5,
            })
          : kit.slash(centre, quat, size * 1.04, palette[0], palette[3], 0.6 * fade, {
              add: false,
              head: head,
              tail: tail,
              scroll: 2,
              hot: 0,
              erode: 0.2 + progress * 0.5,
              width: 0.22,
            }),
        kit.slash(centre, quat, size * 1.1, palette[1], palette[0], (opts.solid ? 0.3 : 0.75) * fade, {
          head: head,
          tail: tail,
          scroll: 2.5,
          hot: opts.solid ? 0.1 : 0.3,
          erode: progress * 0.5,
          width: opts.solid ? 0.2 : void 0,
        }),
        kit.slash(centre, quat, size * 1.28, palette[0], palette[3], fade * (opts.solid ? 0.7 : 0.6), {
          add: !opts.solid,
          head: head,
          tail: tail - 0.1,
          scroll: 1.6,
          hot: 0,
          erode: 0.15 + progress * 0.6,
        }),
        opts.tool)
      ) {
        const angle = (Math.min(1, head) - 0.5) * 2.5,
          tip = centre
            .clone()
            .addScaledVector(axisX, Math.cos(angle) * size)
            .addScaledVector(axisY, Math.sin(angle) * size);
        opts.tool(kit, tip, centre, progress, progress > 0.7 ? 1 - (progress - 0.7) / 0.3 : 1);
      }
    }),
    {
      cc: centre,
      ax: axisX,
      ay: axisY,
    }
  );
}
/**
 * What the last blow of a hit leaves, by element, around point (the contact) and feet (on the ground under the target),
 * sized by scale and by the target's radius and height. First a pool at feet for 48 frames (solid for dark and ghost, else
 * additive). Then fire: a blaze at point after 3 frames, six flame licks ringing the feet (seed places them), rising sparks,
 * a scorch mark and grey smoke after 8 frames; ice: shards flung out and falling, ice chunks, a spreading snow patch and a
 * snow billow; comet: stars flung out, two ground waves (main, then gold), rubble and a scorch mark; dark and ghost: dark
 * smoke, a dark orb swelling and a dark ground wave, and for ghost six wisps rising around the target; aura: three rings, 3
 * frames apart, pushing out along dir and eight wisps rising; steel: sparks thrown back against dir, two rings (main, then
 * gold), steel shards along dir and slate chips; water: drops flung out and falling, spray, a water pool and two ground
 * waves; poison: drops flung out, bubbles rising at the feet and a poison pool; bug: petals flung out and dust; wood: wood
 * chips and leaves flung out and dust; ground, rock and bone: rubble (bone for bone) and a big dust billow; drain: nothing
 * more (blow's hit passes plain for drain, so this case is never reached); lick: pink drops and four wisps rising; any other
 * element (plain, psychic, electric): six stars flung out and dust. use is not read.
 */
function elementSplash(kit, element, palette, point, feet, scale, dir, target, seed, use) {
  const radius = target.radius || 12,
    height = kit.H(target);
  switch (
    (kit.spawn(48, (progress) =>
      kit.pool(feet, radius * 1.5 * (0.6 + 0.4 * easeOut(progress * 3)), palette[0], palette[3], 0.4 * (1 - progress) ** 1.2, {
        erode: 0.3 + progress * 0.5,
        add: !(element === 'dark' || element === 'ghost'),
      }),
    ),
    element)
  ) {
    case 'fire': {
      (after(kit, 3, () => kit.blaze(point, 6, 6 * scale, palette[0], palette[3], 22, 12 * scale, 0.5)),
        kit.spawn(40, (progress, age) => {
          for (let i = 0; i < 6; i++) {
            const angle = i * 1.047 + kit.rnd(seed, i),
              rise = (age * 0.07 + i * 0.3) % 1,
              flameHeight = height * (0.6 + 0.6 * rise) * (1 - progress * 0.6);
            kit.lick(
              vec3(feet.x + Math.cos(angle) * radius * 1.1, flameHeight * 0.5, feet.z + Math.sin(angle) * radius * 1.1),
              radius * 1,
              flameHeight,
              i % 2 ? palette[1] : palette[0],
              palette[3],
              0.5 * (1 - progress * progress) * (1 - rise * 0.6),
              0.2 + 0.5 * rise + 0.3 * progress,
            );
          }
        }),
        kit.spawn(46, (progress, age, spawnSeed) => {
          for (let i = 0; i < 12; i++) {
            const angle = kit.rnd(spawnSeed, i) * TAU,
              distance = radius * (0.4 + 1.5 * kit.rnd(spawnSeed, i + 20)) * (0.5 + progress),
              y = point.y * 0.6 + age * (0.5 + 0.7 * kit.rnd(spawnSeed, i + 40));
            kit.part(
              'dot',
              vec3(point.x + Math.cos(angle) * distance + Math.sin(age * 0.2 + i) * 2, y, point.z + Math.sin(angle) * distance),
              1.4,
              [255, 226, 120],
              palette[0],
              1 - progress,
              {
                add: true,
              },
            );
          }
        }),
        kit.spawn(56, (progress) =>
          kit.pool(feet, radius * 1.7, SCORCH[0], SCORCH[1], 0.65 * (1 - progress * progress), {
            erode: 0.3,
          }),
        ),
        after(kit, 8, () => kit.billow(point, 4, 7 * scale, SMOKE[0], SMOKE[1], 40, 9 * scale, 0.5, 0.6)));
      break;
    }
    case 'ice': {
      (kit.spawn(26, (progress, age, spawnSeed) => {
        for (let i = 0; i < 12; i++) {
          const angle = kit.rnd(spawnSeed, i) * TAU,
            speed = (1.4 + 2 * kit.rnd(spawnSeed, i + 20)) * scale,
            upSpeed = 1.6 + 2.4 * kit.rnd(spawnSeed, i + 40),
            travel = (1 - Math.pow(0.9, age)) / 0.1,
            shardPos = vec3(
              point.x + Math.cos(angle) * speed * travel,
              Math.max(1, point.y + upSpeed * travel - 0.1 * age * age),
              point.z + Math.sin(angle) * speed * travel,
            );
          kit.part('shard', shardPos, 3, palette[2], palette[0], 1 - progress * progress, {
            add: true,
            w: 3.4 * scale,
            h: 8.5 * scale,
            rot: angle + age * 0.3,
          });
        }
      }),
        kit.debris(point, 5, 2.2, ICE_ROCK[0], ICE_ROCK[1], 32, {
          size: 2 * scale,
          up: 1.2,
        }),
        kit.spawn(60, (progress) =>
          kit.pool(feet, radius * (1.3 + 0.8 * easeOut(progress * 3)), SNOW[0], SNOW[1], 0.6 * (1 - progress * progress), {
            erode: 0.5 - 0.2 * easeOut(progress * 3),
          }),
        ),
        kit.billow(point, 4, 6 * scale, SNOW[0], SNOW[1], 30, 9 * scale, 0.3, 0.55));
      break;
    }
    case 'comet': {
      kit.spawn(32, (progress, age, spawnSeed) => {
        for (let i = 0; i < 10; i++) {
          const angle = i * 0.628 + kit.rnd(spawnSeed, i) * 0.4,
            distance = (8 + 42 * easeOut(progress)) * scale * (0.7 + 0.4 * kit.rnd(spawnSeed, i + 9)),
            starPos = vec3(
              point.x + Math.cos(angle) * distance,
              point.y + Math.sin(angle * 1.7 + i) * distance * 0.5 + 10 * easeOut(progress) - 0.02 * age * age,
              point.z + Math.sin(angle) * distance,
            );
          kit.part('star', starPos, 3.4 * scale * (1 - progress * 0.4), GOLD_COLORS[1], GOLD_COLORS[3], 1 - progress * progress, {
            add: true,
            rot: age * 0.2 + i,
          });
        }
      });
      for (let i = 0; i < 2; i++)
        after(kit, 2 + i * 4, () =>
          kit.spawn(22, (progress) =>
            kit.wave(
              vec3(feet.x, 0.8 + i * 0.3, feet.z),
              (10 + (40 + 12 * i) * easeOut(progress)) * scale,
              i ? GOLD_COLORS[0] : palette[0],
              i ? GOLD_COLORS[3] : palette[3],
              0.6 * (1 - progress) ** 1.3,
              {
                erode: progress * 0.5,
                hot: 0.3,
              },
            ),
          ),
        );
      (kit.debris(vec3(feet.x, 2, feet.z), 7, 2.4, RUBBLE[0], RUBBLE[1], 40, {
        size: 2.4 * scale,
        up: 1.4,
      }),
        kit.spawn(58, (progress) =>
          kit.pool(feet, radius * 1.6, SCORCH[0], SCORCH[1], 0.6 * (1 - progress * progress), {
            erode: 0.3,
          }),
        ));
      break;
    }
    case 'dark':
    case 'ghost': {
      (kit.billow(point, 5, 7 * scale, DARK_SMOKE[0], DARK_SMOKE[1], 40, 10 * scale, 0.4, 0.75),
        kit.spawn(30, (progress) =>
          kit.orb(point, (5 + 14 * easeOut(progress)) * scale, palette[3], DARK_SMOKE[1], 0.7 * (1 - progress), {
            add: false,
            erode: 0.25 + progress * 0.7,
            hot: 0,
          }),
        ),
        kit.spawn(26, (progress) =>
          kit.wave(feet, (8 + 34 * easeOut(progress)) * scale, palette[1], palette[3], 0.7 * (1 - progress) ** 1.3, {
            add: false,
            erode: 0.2 + progress * 0.5,
            hot: 0,
          }),
        ),
        element === 'ghost' &&
          kit.spawn(36, (progress, age, spawnSeed) => {
            for (let i = 0; i < 6; i++) {
              const angle = i * 1.047 + kit.rnd(spawnSeed, i),
                distance = radius * (0.8 + 0.6 * progress);
              kit.part(
                'wisp',
                vec3(
                  point.x + Math.cos(angle + age * 0.05) * distance,
                  point.y + height * 0.6 * progress + kit.srnd(spawnSeed, i + 5) * 6,
                  point.z + Math.sin(angle + age * 0.05) * distance,
                ),
                7 * scale,
                palette[1],
                palette[0],
                0.7 * (1 - progress),
                {
                  add: true,
                  rot: Math.PI / 2,
                },
              );
            }
          }));
      break;
    }
    case 'aura': {
      for (let i = 0; i < 3; i++)
        after(kit, i * 3, () => {
          const centre = point.clone().addScaledVector(dir, radius * (0.4 + 0.9 * i));
          kit.spawn(18, (progress) =>
            drawRing(
              kit,
              centre.clone().addScaledVector(dir, 8 * progress),
              dir,
              (8 + 6 * i + 18 * easeOut(progress)) * scale,
              palette[1],
              palette[0],
              0.8 * (1 - progress) ** 1.3,
              {
                scroll: 2,
                erode: progress * 0.5,
              },
            ),
          );
        });
      kit.spawn(30, (progress, age, spawnSeed) => {
        for (let i = 0; i < 8; i++) {
          const angle = kit.rnd(spawnSeed, i) * TAU,
            distance = radius * (0.6 + 0.8 * progress);
          kit.part(
            'wisp',
            vec3(
              point.x + Math.cos(angle) * distance,
              point.y + height * 0.5 * progress + kit.srnd(spawnSeed, i + 5) * 8,
              point.z + Math.sin(angle) * distance,
            ),
            7 * scale,
            palette[2],
            palette[0],
            0.7 * (1 - progress),
            {
              add: true,
              rot: Math.PI / 2,
            },
          );
        }
      });
      break;
    }
    case 'steel': {
      kit.sparks(point, 14, 4.4, GOLD_COLORS[1], GOLD_COLORS[0], 22, {
        dir: dir.clone().negate(),
        spread: 1.1,
        len: 8,
        w: 1.7,
        up: 0.4,
      });
      for (let i = 0; i < 2; i++)
        after(kit, i * 4, () =>
          kit.spawn(14, (progress) =>
            kit.part(
              'ring',
              point,
              (8 + (24 + 10 * i) * easeOut(progress)) * scale,
              i ? GOLD_COLORS[1] : palette[1],
              i ? GOLD_COLORS[3] : palette[3],
              0.8 * (1 - progress) ** 1.3,
              {
                add: true,
              },
            ),
          ),
        );
      (kit.shards(point, 8, 3.2 * Math.sqrt(scale), [STEEL_GREY[0], palette[1], palette[2], STEEL_GREY[1]], 34, {
        dir: dir,
        size: 2.6 * Math.sqrt(scale),
        add: false,
      }),
        kit.debris(point, 4, 2.2, SLATE[0], SLATE[1], 30, {
          size: 1.7 * scale,
          up: 1.2,
        }));
      break;
    }
    case 'water': {
      (kit.spawn(26, (progress, age, spawnSeed) => {
        for (let i = 0; i < 16; i++) {
          const angle = kit.rnd(spawnSeed, i) * TAU,
            speed = (1.2 + 2 * kit.rnd(spawnSeed, i + 20)) * scale,
            upSpeed = 2.4 + 2.6 * kit.rnd(spawnSeed, i + 40),
            dropPos = vec3(
              point.x + Math.cos(angle) * speed * age,
              Math.max(1, point.y + upSpeed * age - 0.16 * age * age),
              point.z + Math.sin(angle) * speed * age,
            );
          kit.part('drop', dropPos, 2.6 * scale * (0.7 + 0.6 * kit.rnd(spawnSeed, i + 60)), SPRAY[0], palette[0], 1 - progress * progress, {
            add: false,
            rot: Math.PI,
          });
        }
      }),
        kit.billow(point, 5, 7 * scale, SPRAY[0], SPRAY[1], 30, 11 * scale, 0.25, 0.7),
        kit.spawn(60, (progress) =>
          kit.pool(feet, radius * (1.3 + 1 * easeOut(progress * 3)), palette[0], palette[3], 0.4 * (1 - progress * progress), {
            erode: 0.25 + 0.3 * progress,
            scroll: 0.5,
          }),
        ));
      for (let i = 0; i < 2; i++)
        after(kit, 3 + i * 6, () =>
          kit.spawn(20, (progress) =>
            kit.wave(feet, (8 + 34 * easeOut(progress)) * scale, palette[0], palette[3], 0.7 * (1 - progress) ** 1.3, {
              erode: progress * 0.5,
              hot: 0.1,
            }),
          ),
        );
      break;
    }
    case 'poison': {
      (kit.spawn(26, (progress, age, spawnSeed) => {
        for (let i = 0; i < 12; i++) {
          const angle = kit.rnd(spawnSeed, i) * TAU,
            speed = (1 + 1.8 * kit.rnd(spawnSeed, i + 20)) * scale,
            upSpeed = 2 + 2.2 * kit.rnd(spawnSeed, i + 40),
            dropPos = vec3(
              point.x + Math.cos(angle) * speed * age,
              Math.max(1, point.y + upSpeed * age - 0.16 * age * age),
              point.z + Math.sin(angle) * speed * age,
            );
          kit.part('drop', dropPos, 2.6 * scale, VENOM[0], VENOM[1], 1 - progress * progress, {
            add: false,
            rot: Math.PI,
          });
        }
      }),
        kit.spawn(56, (progress, age, spawnSeed) => {
          for (let i = 0; i < 7; i++) {
            const rise = (age * 0.025 + kit.rnd(spawnSeed, i)) % 1,
              angle = i * 0.9;
            kit.part(
              'bubble',
              vec3(
                feet.x + Math.cos(angle) * radius * (0.4 + 0.8 * kit.rnd(spawnSeed, i + 3)),
                2 + rise * height * 1.1,
                feet.z + Math.sin(angle) * radius * (0.4 + 0.8 * kit.rnd(spawnSeed, i + 3)),
              ),
              2.6 * (0.6 + rise),
              palette[1],
              palette[0],
              (1 - rise) * (1 - progress * progress),
              {
                add: false,
              },
            );
          }
        }),
        kit.spawn(60, (progress) =>
          kit.pool(feet, radius * 1.7, VENOM[0], VENOM[1], 0.6 * (1 - progress * progress), {
            erode: 0.35,
            scroll: 0.4,
          }),
        ));
      break;
    }
    case 'bug': {
      (kit.spawn(30, (progress, age, spawnSeed) => {
        for (let i = 0; i < 10; i++) {
          const angle = kit.rnd(spawnSeed, i) * TAU,
            distance = (6 + 34 * easeOut(progress)) * scale * (0.6 + 0.5 * kit.rnd(spawnSeed, i + 9)),
            petalPos = vec3(
              point.x + Math.cos(angle) * distance,
              point.y + Math.sin(angle * 1.3 + i) * distance * 0.5 - 0.02 * age * age,
              point.z + Math.sin(angle) * distance,
            );
          kit.part('petal', petalPos, 2.6 * scale, palette[1], palette[3], 1 - progress * progress, {
            add: false,
            rot: angle + age * 0.2,
          });
        }
      }),
        kit.billow(vec3(feet.x, 3, feet.z), 4, 6 * scale, DUST[0], DUST[1], 34, radius, 0.35, 0.6));
      break;
    }
    case 'wood': {
      (kit.spawn(36, (progress, age, spawnSeed) => {
        for (let i = 0; i < 12; i++) {
          const angle = kit.rnd(spawnSeed, i) * TAU,
            distance = radius * (0.5 + 1.8 * kit.rnd(spawnSeed, i + 20)) * easeOut(progress * 2.5),
            y = point.y + height * 0.6 * easeOut(progress * 3) * (0.3 + kit.rnd(spawnSeed, i + 40)) - 0.016 * age * age;
          kit.part(
            i % 3 ? 'chunk' : 'leaf',
            vec3(point.x + Math.cos(angle) * distance, Math.max(1.2, y), point.z + Math.sin(angle) * distance),
            i % 3 ? 2.2 * scale : 3 * scale,
            i % 3 ? WOOD[0] : LEAF[0],
            i % 3 ? WOOD[1] : LEAF[1],
            1 - progress * progress * progress,
            {
              add: false,
              rot: angle + age * 0.25,
            },
          );
        }
      }),
        kit.billow(vec3(feet.x, 3, feet.z), 5, 7 * scale, DUST[0], DUST[1], 40, radius * 1.1, 0.35, 0.7));
      break;
    }
    case 'ground':
    case 'rock':
    case 'bone': {
      const colors = element === 'bone' ? BONE : RUBBLE;
      (kit.debris(vec3(feet.x, 2, feet.z), 7, 2.5, colors[0], colors[1], 40, {
        size: 2.3 * scale,
        up: 1.4,
      }),
        kit.billow(vec3(feet.x, 3, feet.z), 6, 7 * scale, DUST[0], DUST[1], 44, radius * 1.2, 0.4, 0.8));
      break;
    }
    case 'drain':
      break;
    case 'lick': {
      (kit.spawn(24, (progress, age, spawnSeed) => {
        for (let i = 0; i < 8; i++) {
          const angle = kit.rnd(spawnSeed, i) * TAU,
            speed = (0.9 + 1.4 * kit.rnd(spawnSeed, i + 20)) * scale,
            upSpeed = 1.8 + 2 * kit.rnd(spawnSeed, i + 40),
            dropPos = vec3(
              point.x + Math.cos(angle) * speed * age,
              Math.max(1, point.y + upSpeed * age - 0.16 * age * age),
              point.z + Math.sin(angle) * speed * age,
            );
          kit.part('drop', dropPos, 2.4 * scale, TONGUE[0], TONGUE[1], 1 - progress * progress, {
            add: false,
            rot: Math.PI,
          });
        }
      }),
        kit.spawn(30, (progress, age, spawnSeed) => {
          for (let i = 0; i < 4; i++) {
            const angle = i * 1.571 + kit.rnd(spawnSeed, i);
            kit.part(
              'wisp',
              vec3(point.x + Math.cos(angle) * radius, point.y + height * 0.5 * progress, point.z + Math.sin(angle) * radius),
              6 * scale,
              palette[1],
              palette[0],
              0.6 * (1 - progress),
              {
                add: true,
                rot: Math.PI / 2,
              },
            );
          }
        }));
      break;
    }
    default:
      (kit.spawn(26, (progress, age, spawnSeed) => {
        for (let i = 0; i < 6; i++) {
          const angle = i * 1.047 + kit.rnd(spawnSeed, i),
            distance = 8 + 26 * scale * easeOut(progress),
            starPos = vec3(
              point.x + Math.cos(angle) * distance,
              point.y + Math.sin(angle * 1.7 + i) * distance * 0.5 + 6 * easeOut(progress),
              point.z + Math.sin(angle) * distance,
            );
          kit.part('star', starPos, 3.4 * scale * (1 - progress * 0.4), palette[2], palette[0], 1 - progress * progress, {
            add: true,
            rot: age * 0.25 + i,
          });
        }
      }),
        kit.billow(vec3(feet.x, 3, feet.z), 4, 6 * scale, DUST[0], DUST[1], 34, radius, 0.35, 0.6));
  }
}
/**
 * A crater at feet, sized by scale, for 52 frames: six near black cracks run out from the centre in about 9 frames (seed sets
 * their angles and lengths), with cracks of palette's light colour glowing over them for the first 40%; a ring of 12 dust
 * puffs spreads for 30 frames and rubble flies up.
 */
function groundCrater(kit, feet, scale, palette, seed) {
  const centre = vec3(feet.x, 0.7, feet.z);
  for (let i = 0; i < 6; i++) {
    const angle = i * 1.047 + kit.rnd(seed, i) * 0.6,
      length = (26 + 18 * kit.rnd(seed, i + 9)) * scale,
      end = vec3(centre.x + Math.cos(angle) * length, 0.7, centre.z + Math.sin(angle) * length),
      crackSeed = i * 0.3;
    kit.spawn(52, (progress) => {
      const head = easeOut(progress * 6) * 1.2;
      (kit.crack(centre, end, 1.7 * scale, CRACK[0], CRACK[1], 0.85 * (1 - progress * progress * progress), {
        head: head,
        erode: 0.32,
        seed: crackSeed,
        hot: 0,
      }),
        progress < 0.4 &&
          kit.crack(vec3(centre.x, 0.85, centre.z), end, 0.8 * scale, palette[1], palette[0], 0.8 * (1 - progress * 2.5), {
            add: true,
            head: head,
            hot: 0.3,
            erode: 0.3,
            scroll: 1.2,
            seed: crackSeed,
          }));
    });
  }
  (kit.spawn(30, (progress, age, spawnSeed) => {
    const spread = (10 + 40 * Math.pow(progress, 0.7)) * scale;
    for (let i = 0; i < 12; i++) {
      const angle = (i / 12) * TAU + kit.rnd(spawnSeed, i) * 0.3;
      kit.puff(
        vec3(centre.x + Math.cos(angle) * spread, 3 + 4 * kit.rnd(spawnSeed, i + 60) + 6 * progress, centre.z + Math.sin(angle) * spread),
        (5 + 8 * progress) * scale * (0.7 + 0.6 * kit.rnd(spawnSeed, i + 90)),
        DUST[0],
        DUST[1],
        0.7 * (1 - progress) ** 1.2,
        0.15 + progress * 0.6,
        i + age * 0.03,
      );
    }
  }),
    kit.debris(vec3(centre.x, 2, centre.z), 8, 2.6 * Math.sqrt(scale), RUBBLE[0], RUBBLE[1], 42, {
      size: 2.5 * scale,
      up: 1.5,
    }));
}
// Confusion for life frames: four gold stars circle, bobbing, on a gold ring 12 above the fighter's head; they fade over the
// last quarter.
function dizzyStars(kit, fighter, life = 60) {
  kit.spawn(life, (progress, age) => {
    const centre = kit.head(fighter).add(vec3(0, 12, 0)),
      fade = progress > 0.75 ? (1 - progress) / 0.25 : 1,
      radius = (fighter.radius || 12) * 0.9 + 4;
    for (let i = 0; i < 4; i++) {
      const angle = age * 0.24 + (i * TAU) / 4;
      kit.part(
        'star',
        vec3(centre.x + Math.cos(angle) * radius, centre.y + Math.sin(angle * 2) * 1.5, centre.z + Math.sin(angle) * radius),
        5.2,
        GOLD_COLORS[1],
        GOLD_COLORS[3],
        fade,
        {
          add: false,
          rot: age * 0.2 + i,
        },
      );
    }
    drawRing(kit, centre, Y_AXIS, radius, GOLD_COLORS[1], GOLD_COLORS[0], 0.55 * fade, {
      scroll: 2,
      erode: 0.2,
    });
  });
}
// Paralysis for life frames: every third frame three small electric bolts between random points around the fighter's body,
// fading out.
function paralysisSparks(kit, fighter, life = 40) {
  const palette = paletteOf('electric');
  kit.spawn(life, (progress, age) => {
    if (age % 3) return;
    const body = kit.body(fighter),
      radius = (fighter.radius || 12) * 1.1;
    for (let i = 0; i < 3; i++) {
      const startAngle = kit.rnd(age, i) * TAU,
        endAngle = startAngle + 1 + kit.rnd(age, i + 4) * 1.5;
      zig(
        kit,
        vec3(body.x + Math.cos(startAngle) * radius, body.y + kit.srnd(age, i + 7) * radius, body.z + Math.sin(startAngle) * radius),
        vec3(body.x + Math.cos(endAngle) * radius, body.y + kit.srnd(age, i + 9) * radius, body.z + Math.sin(endAngle) * radius),
        0.7,
        WHITE,
        palette[0],
        age * 5 + i,
        3,
        3,
        1 - progress,
      );
    }
  });
}
/**
 * A freeze for life frames: seven ice spikes (always the same, from a fixed seed) grow out of the ground around the fighter's
 * feet in 6 frames, leaning outward, over a snow patch; all of it fades over the last 15%. palette is not read.
 */
function freezeSpikes(kit, fighter, palette, life = 70) {
  kit.spawn(life, (progress, age) => {
    const feet = kit.feet(fighter),
      radius = fighter.radius || 12,
      height = kit.H(fighter),
      grow = easeOut(age / 6),
      fade = progress > 0.85 ? (1 - progress) / 0.15 : 1;
    for (let i = 0; i < 7; i++) {
      const variation = kit.rnd(17, i),
        angle = i * 0.898 + variation * 0.5,
        spikeHeight = height * (0.42 + 0.5 * variation) * grow,
        spikeDir = vec3(Math.cos(angle) * 0.4, 1, Math.sin(angle) * 0.4).normalize();
      kit.spire(
        vec3(feet.x + Math.cos(angle) * radius * 1.05, -0.5, feet.z + Math.sin(angle) * radius * 1.05),
        spikeDir,
        spikeHeight * 0.2 + 1.6,
        spikeHeight,
        ICE_ROCK[0],
        ICE_ROCK[1],
        0.92 * fade,
        {
          seed: i * 0.31,
        },
      );
    }
    kit.pool(vec3(feet.x, 0.7, feet.z), radius * (1.4 + 0.8 * grow), SNOW[0], SNOW[1], 0.65 * fade, {
      erode: 0.42,
    });
  });
}
/**
 * Shows what a hit did to the target, 4 frames later: a new status (not the one noted at start in data.s0) gets paralysis
 * sparks (par), freeze spikes (frz), a poison splash (psn, tox) or a fire splash (brn); confusion it did not have at start
 * (data.c0) gets dizzy stars. Each is shown once per move (data.shownSt, data.shownCf).
 */
function showNewStatus(use, kit, target) {
  const data = use.data;
  after(kit, 4, () => {
    if (!data.shownSt && target.status && target.status !== data.s0) {
      data.shownSt = true;
      const status = target.status;
      status === 'par'
        ? paralysisSparks(kit, target)
        : status === 'frz'
          ? freezeSpikes(
              kit,
              target,
              paletteFor(
                {
                  type: 'ice',
                },
                use,
              ),
            )
          : status === 'psn' || status === 'tox'
            ? elementSplash(
                kit,
                'poison',
                paletteOf('poison'),
                kit.body(target),
                kit.feet(target).setY(0.6),
                0.8,
                aim(kit, {
                  f: use.f,
                  t: target,
                }),
                target,
                5,
                use,
              )
            : status === 'brn' &&
              elementSplash(
                kit,
                'fire',
                paletteOf('fire'),
                kit.body(target),
                kit.feet(target).setY(0.6),
                0.8,
                aim(kit, {
                  f: use.f,
                  t: target,
                }),
                target,
                5,
                use,
              );
    }
    !data.shownCf && !data.c0 && (target.confusedT || 0) > 0 && ((data.shownCf = true), dizzyStars(kit, target));
  });
}
// In a flurry, the move's nth blow turns its direction by FLURRY_YAWS[n] (radians, about the vertical) and lifts its contact by
// FLURRY_LIFTS[n] of the target's height (n counts the blows of the whole move and wraps round).
const FLURRY_YAWS = [0, 0.55, -0.55, 0.3, -0.3, 0.75, -0.75],
  FLURRY_LIFTS = [0, 0.18, -0.16, 0.3, -0.05, 0.1, -0.24];
/**
 * Plays one blow of a blow move on target; opts are the def's options. spec (made in blow's hit): kind, dir (the blow's ground
 * direction), lift (raises the contact by that share of the target's height), src (the user's point it starts from), side (1
 * or −1: mirrors the swing), s (scale), C (palette), el (element), seed, big (a finisher), quick, quiet (a flurry blow before
 * the last), flurry, h (the hit), user, impC, cam, and onLand(point, dir), called when it lands. The contact is the side of
 * the target that faces the user (v2.js near). By kind: fist and palm, the orb flies into the contact; kick and stomp, chop
 * and swing, and up, a swing arc with an orb flying from the limb; stab, a thrust of cones; tongue, a tongue that licks up the
 * target. Each lands with hitBurst (the tongue with quietHit), a big blow with bigFinish (not the tongue), then spec.onLand.
 */
function playBlow(use, kit, opts, target, spec) {
  const { kind: kind, s: scale, C: palette, el: element, big: big, seed: seed } = spec,
    user = use.f,
    dir = spec.dir,
    radius = target.radius || 12,
    height = kit.H(target),
    faceQuat = show(dir),
    feet = kit.feet(target).setY(0.7),
    side = spec.side ?? 1,
    contact = near(kit, user, target, dir);
  contact.y += (spec.lift || 0) * height;
  const power = scale * (big ? 1.3 : 1),
    groundY = feetY(target);
  // The limb point is where the blow starts when it is within 260 units of the contact (420 for a swing). A single punch, palm or
  // chop then aims halfway up toward it, kept within 0.3–0.85 of the target's height above its feet.
  let source = spec.src && spec.src.distanceTo(contact) < (kind === 'swing' ? 420 : 260) ? spec.src.clone() : null;
  source &&
    !spec.flurry &&
    (kind === 'fist' || kind === 'palm' || kind === 'chop') &&
    (contact.y = Math.min(groundY + height * 0.85, Math.max(groundY + height * 0.3, (contact.y + source.y) / 2)));
  const reach = source ? source.distanceTo(contact) : 0,
    trailKey = `aS${use.id}_${seed % 997}`,
    // Frames for an orb to fly in from the source: reach / 22, kept within fewest to fewest + 2.
    flightFrames = (fewest) => Math.max(fewest, Math.min(fewest + 2, Math.round(reach / 22))),
    // What a big blow adds when it lands: crushBurst (with opts.crush), a solid orb in main and dark over the target's body for
    // 9 frames and a ground wave at its feet.
    bigFinish = () => {
      (big && opts.crush && crushBurst(kit, contact, dir, power, spec.impC || dimHot(palette), feet),
        big &&
          (kit.spawn(9, (progress) =>
            kit.orb(kit.body(target), Math.max(radius * 1.1, height * 0.5), palette[0], palette[3], 0.42 * (1 - progress * progress), {
              add: false,
              hot: 0,
              erode: 0.15 + 0.3 * progress,
              scroll: 2,
            }),
          ),
          kit.spawn(24, (progress) =>
            kit.wave(
              vec3(feet.x, 0.8, feet.z),
              (10 + 50 * easeOut(progress)) * scale,
              palette[1],
              palette[0],
              0.7 * (1 - progress) ** 1.3,
              {
                erode: progress * 0.5,
                hot: 0.2,
              },
            ),
          )));
    };
  // A punch or palm: the orb flies from the source (else from 30 units before the contact, 44 for quick) in 3–6 frames by
  // distance (3 for quick, 4 without a source) and lands one frame before it arrives: punchThrough (3 rings for a big blow, 1
  // and no cone for a quiet one) and the hit (bigger for a palm, smaller for a quiet blow).
  if (kind === 'fist' || kind === 'palm') {
    const from =
        source ||
        contact
          .clone()
          .addScaledVector(dir, -(spec.quick ? 44 : 30) * scale)
          .add(vec3(kit.srnd(seed, 3) * 4 * scale, (4 + kit.srnd(seed, 4) * 4) * scale, 0)),
      fistKey = `aF${use.id}_${seed % 997}`,
      orbSize = (opts.r || 4.4) * scale * (big ? 1.25 : 1),
      frames = spec.quick ? 3 : source ? Math.max(3, Math.min(6, Math.round(reach / 12))) : 4;
    if (
      (kit.spawn(frames + 1, (progress) => {
        const pos = from.clone().lerp(contact, easeOut(Math.min(1, (progress * (frames + 1)) / frames)));
        (drawElementOrb(kit, element, pos, orbSize, palette, kit.frame, 1, seed),
          kit.trail(fistKey, pos, orbSize * 0.85, palette[1], palette[0], 12));
      }),
      opts.barrage && spec.flurry && !kit.lite)
    )
      // Barrage, in a flurry: opts.barrage more small orbs, one a frame, streak into the contact from turned and tilted
      // directions, each with a burst 3 frames later.
      for (let i = 0; i < opts.barrage; i++)
        after(kit, i, () => {
          const extraDir = turnOnGround(dir, kit.srnd(seed, i + 11) * 1.1)
              .add(vec3(0, kit.srnd(seed, i + 13) * 0.35, 0))
              .normalize(),
            landPoint = contact
              .clone()
              .addScaledVector(extraDir, -2 * scale)
              .add(vec3(0, kit.srnd(seed, i + 17) * height * 0.25, 0)),
            start = landPoint.clone().addScaledVector(extraDir, -30 * scale);
          (kit.spawn(4, (progress) => {
            const pos = start.clone().lerp(landPoint, easeOut(Math.min(1, progress * 1.4)));
            (kit.orb(pos, orbSize * 0.7, palette[1], palette[0], 0.75 * (1 - progress * 0.5), {
              scroll: 3,
              hot: 0.4,
            }),
              kit.streak(
                pos.clone().addScaledVector(extraDir, -12 * scale),
                extraDir,
                24 * scale,
                orbSize * 0.9,
                palette[1],
                palette[0],
                0.6,
              ));
          }),
            after(kit, 3, () =>
              kit.spawn(5, (progress) => {
                kit.part('burst', landPoint, 8 * scale * (0.7 + 0.5 * progress), palette[0], palette[3], 0.5 * (1 - progress), {
                  add: true,
                  rot: i * 1.3,
                });
              }),
            ));
        });
    // Quick: a fading line from behind the source to the contact for 12 frames, with three rings along it, one a frame.
    if (spec.quick) {
      const lineStart = from.clone().addScaledVector(dir, -Math.max(0, 40 * scale - from.distanceTo(contact))),
        lineEnd = contact.clone();
      kit.spawn(12, (progress) => {
        (kit.tube(lineStart, lineEnd, 0.8 * scale * (1 - progress * 0.6), palette[2], palette[1], 0.8 * (1 - progress), {
          hot: 0.5,
          scroll: 6,
        }),
          kit.tube(lineStart, lineEnd, 2 * scale, palette[0], palette[3], 0.3 * (1 - progress), {
            erode: 0.3 + 0.5 * progress,
            scroll: 4,
            hot: 0,
          }));
      });
      for (let i = 0; i < 3; i++)
        after(kit, i, () => {
          const ringPos = lineStart.clone().lerp(lineEnd, 0.25 + 0.25 * i);
          kit.spawn(14, (progress) =>
            drawRing(
              kit,
              ringPos.clone().addScaledVector(dir, 4 * progress),
              dir,
              (5 + 3 * i + 12 * easeOut(progress)) * scale,
              palette[2],
              palette[0],
              0.8 * (1 - progress) ** 1.3,
              {
                scroll: 2,
                erode: progress * 0.5,
              },
            ),
          );
        });
    }
    after(kit, frames - 1, () => {
      (punchThrough(kit, contact, dir, power, spec.impC || hitPalette(palette), big ? 3 : spec.quiet ? 1 : 2, !spec.quiet),
        hitBurst(kit, contact, palette, power * (kind === 'palm' ? 1.1 : spec.quiet ? 0.75 : 1), dir, spec, {
          smoke: !spec.quiet,
        }),
        bigFinish(),
        spec.onLand?.(contact, dir));
    });
  } else if (kind === 'kick' || kind === 'stomp') {
    // A kick or stomp: a swing arc at the contact (just below it for a kick, just above it for a stomp, turned by side) and an orb
    // flying from the foot; 2 frames later the hit and a ring sprite passing through.
    const arcSize = height * 0.62 * (opts.reach || 1) * (big ? 1.2 : 1),
      rollAngle = kind === 'stomp' ? Math.PI * 0.78 * side : -Math.PI / 2 + side * 0.5,
      arcCentre = contact.clone().add(vec3(0, kind === 'stomp' ? height * 0.1 : -height * 0.12, 0));
    (swingArc(kit, arcCentre, roll(faceQuat, rollAngle), arcSize, palette, {
      life: 16,
      solid: opts.solid,
    }),
      source &&
        flyOrb(
          kit,
          element,
          palette,
          source,
          contact,
          (opts.r || 4.4) * scale * 0.85,
          flightFrames(2),
          vec3(0, kind === 'stomp' ? height * 0.3 : height * 0.05, 0),
          seed,
          trailKey,
        ),
      after(kit, 2, () => {
        (hitBurst(kit, contact, palette, power * (spec.quiet ? 0.75 : 1), dir, spec, {
          smoke: !spec.quiet,
        }),
          kit.spawn(12, (progress) =>
            kit.part(
              'ring',
              contact.clone().addScaledVector(dir, 5 + 8 * progress),
              (9 + 20 * easeOut(progress)) * power,
              palette[2],
              palette[1],
              (1 - progress) ** 1.3,
              {
                add: true,
              },
            ),
          ),
          bigFinish(),
          spec.onLand?.(contact, dir));
      }));
  } else if (kind === 'chop' || kind === 'swing') {
    // A chop or swing (wider): a swing arc at the contact, turned by opts.roll (half a turn) and side and carrying opts.tool, and
    // an orb flying from the hand or tail (bowed sideways for a swing; plain for a swing or a chop with a tool); 3 frames later
    // the hit and two scorch cracks running out from the target's feet.
    const arcSize = height * (kind === 'swing' ? 0.85 : 0.68) * (opts.reach || 1) * (big ? 1.15 : 1),
      rollAngle = (opts.roll ?? Math.PI) + side * (kind === 'swing' ? 0.45 : 0.12),
      arcCentre = contact.clone().add(vec3(0, height * 0.08, 0));
    (swingArc(kit, arcCentre, roll(faceQuat, rollAngle), arcSize, palette, {
      life: opts.life || 18,
      solid: opts.solid,
      tool: opts.tool,
    }),
      source &&
        flyOrb(
          kit,
          element,
          palette,
          source,
          contact,
          (opts.r || 4.4) * scale * (kind === 'swing' ? 0.7 : 0.85),
          flightFrames(3),
          kind === 'swing'
            ? perp(dir)
                .multiplyScalar(-side * reach * 0.35)
                .add(vec3(0, height * 0.2, 0))
            : vec3(0, height * 0.3, 0),
          seed,
          trailKey,
          kind === 'chop' && !opts.tool,
        ),
      after(kit, 3, () => {
        hitBurst(kit, contact, palette, power, dir, spec, {
          smoke: !spec.quiet,
        });
        for (let i = 0; i < 2; i++) {
          const angle = Math.atan2(dir.z, dir.x) + (i ? 0.5 : -0.5),
            end = vec3(feet.x + Math.cos(angle) * radius * 2.2 * scale, 0.7, feet.z + Math.sin(angle) * radius * 2.2 * scale);
          kit.spawn(40, (progress) =>
            kit.crack(feet, end, 2.4 * scale, SCORCH[0], SCORCH[1], 0.8 * (1 - progress * progress), {
              head: easeOut(progress * 5) * 1.2,
              erode: 0.14,
              seed: i * 0.4,
            }),
          );
        }
        (bigFinish(), spec.onLand?.(contact, dir));
      }));
  } else if (kind === 'stab') {
    // A stab: four cones (dark, main, a hot core and a wide faint one) thrust along the stab line and fade over 16 frames. The
    // line runs from the source when it is within 1.2 × the reach of the target's body, else from 0.42 of the reach before the
    // contact, a little downward. 2 frames later the hit, then two rings and sparks out the far side of the target.
    const body = kit.body(target),
      width = (opts.w || 4.6) * scale * (big ? 1.2 : 1);
    let length = (opts.reach || 1) * 84 * scale * (big ? 1.2 : 1),
      stabDir = dir
        .clone()
        .add(vec3(0, -0.12, 0))
        .normalize(),
      base = contact.clone().addScaledVector(stabDir, -length * 0.42);
    if (source && source.distanceTo(body) < length * 1.2) {
      const distance = source.distanceTo(body);
      ((stabDir = body.clone().sub(source).normalize()),
        (base = source.clone()),
        (length = Math.max(length * 0.75, distance + radius * 1.4)));
    }
    (kit.spawn(16, (progress) => {
      const thrust = easeOut(Math.min(1, progress * 3)),
        fade = progress < 0.4 ? 1 : (1 - (progress - 0.4) / 0.6) ** 1.2,
        coneBase = base.clone().addScaledVector(stabDir, length * 0.12 * thrust);
      (kit.cone(coneBase, stabDir, width * 0.8 * (1 - progress * 0.3), length * thrust * 0.97, palette[0], palette[3], 0.8 * fade, {
        add: false,
        scroll: 3,
        erode: 0.15 + progress * 0.6,
        hot: 0,
      }),
        kit.cone(coneBase, stabDir, width * (1 - progress * 0.3), length * thrust, palette[1], palette[0], 0.5 * fade, {
          scroll: 5,
          erode: 0.12 + progress * 0.6,
          hot: 0.3,
        }),
        kit.cone(coneBase, stabDir, width * 0.34, length * thrust * 1.04, dimHot(palette)[2], palette[1], 0.4 * fade, {
          scroll: 7,
          erode: 0.1 + progress * 0.5,
          hot: 0.4,
        }),
        kit.cone(coneBase, stabDir, width * 1.7, length * thrust * 0.8, palette[0], palette[3], 0.3 * fade, {
          scroll: 3,
          erode: 0.4 + progress * 0.4,
          hot: 0,
        }));
    }),
      after(kit, 2, () => {
        hitBurst(kit, contact, palette, power * 0.9, dir, spec, {
          smoke: !spec.quiet,
        });
        const exit = body.clone().addScaledVector(stabDir, radius * 1.1);
        for (let i = 0; i < 2; i++)
          after(kit, i * 3, () =>
            kit.spawn(15, (progress) =>
              drawRing(
                kit,
                exit.clone().addScaledVector(stabDir, (6 + 10 * i) * scale + 8 * progress),
                stabDir,
                (5 + 3 * i + 14 * easeOut(progress)) * power,
                palette[2],
                palette[0],
                0.85 * (1 - progress) ** 1.3,
                {
                  scroll: 2,
                  erode: progress * 0.5,
                },
              ),
            ),
          );
        (kit.sparks(exit, 8, 4, palette[2], palette[1], 16, {
          dir: stabDir,
          spread: 0.45,
          len: 8,
        }),
          bigFinish(),
          spec.onLand?.(contact, stabDir));
      }));
  } else if (kind === 'up') {
    // An uppercut: a low arc, an orb flying up from the source, a pillar of light rising 2.3 × the target's height from its feet
    // and three rings going up it; 3 frames later the hit, thrown upward, and a flare 1.5 × its height above its feet.
    const arcSize = height * 0.7 * (big ? 1.15 : 1),
      flarePos = kit.feet(target).add(vec3(0, height * 1.5, 0));
    (swingArc(kit, contact.clone().add(vec3(0, -height * 0.1, 0)), roll(faceQuat, 0.15 * side), arcSize, palette, {
      life: 18,
    }),
      source &&
        flyOrb(
          kit,
          element,
          palette,
          source,
          contact,
          (opts.r || 4.4) * scale,
          flightFrames(3),
          vec3(0, -height * 0.25, 0),
          seed,
          trailKey,
        ),
      kit.spawn(20, (progress) => {
        const pillarHeight = height * 2.3 * easeOut(Math.min(1, progress * 2.5));
        (kit.cone(
          vec3(feet.x, 0, feet.z),
          Y_AXIS,
          radius * 0.9 * (1 + 0.3 * progress),
          pillarHeight,
          palette[1],
          palette[0],
          0.6 * (1 - progress) ** 1.3,
          {
            scroll: 5,
            erode: 0.25 + 0.6 * progress,
            hot: 0.3,
          },
        ),
          kit.cone(
            vec3(feet.x, 0, feet.z),
            Y_AXIS,
            radius * 0.35,
            pillarHeight * 1.05,
            palette[2],
            palette[1],
            0.5 * (1 - progress) ** 1.3,
            {
              scroll: 7,
              erode: 0.2 + 0.5 * progress,
              hot: 0.5,
            },
          ));
      }));
    for (let i = 0; i < 3; i++)
      after(kit, i * 2, () =>
        kit.spawn(16, (progress) =>
          drawRing(
            kit,
            vec3(feet.x, height * (0.3 + 0.45 * i) + height * 0.5 * easeOut(progress), feet.z),
            Y_AXIS,
            (radius * 0.9 + 16 * easeOut(progress)) * scale,
            palette[2],
            palette[0],
            0.8 * (1 - progress) ** 1.3,
            {
              scroll: 2,
              erode: progress * 0.5,
            },
          ),
        ),
      );
    after(kit, 3, () => {
      (hitBurst(kit, contact, palette, power, Y_AXIS.clone(), spec, {
        smoke: !spec.quiet,
      }),
        kit.spawn(10, (progress) =>
          kit.flare(flarePos, 14 * power * (0.6 + 0.6 * easeOut(progress)), palette[2], palette[1], 0.75 * (1 - progress * progress), 0.3),
        ),
        bigFinish(),
        spec.onLand?.(contact, Y_AXIS));
    });
  } else if (kind === 'tongue') {
    // A tongue: over 22 frames it reaches from the user's mouth to below the contact, wagging, curls up the target and draws back,
    // sagging and dripping; 4 frames later a quiet hit, a pink burst and a light for one frame (no big finish).
    const sideways = perp(dir),
      thickness = 3.6 * scale;
    (kit.spawn(22, (progress) => {
      // It reaches out in the first 30%, curls up from 15% to 57%, and draws back over the last 40%.
      const mouth = kit.mouth(user),
        extend = easeOut(Math.min(1, progress * 3.5)),
        curl = easeOut(clamp01((progress - 0.15) * 2.4)),
        retract = progress > 0.6 ? 1 - (progress - 0.6) / 0.4 : 1,
        fade = Math.min(1, retract * 1.4),
        aimPoint = contact
          .clone()
          .add(vec3(0, -height * 0.28, 0))
          .addScaledVector(sideways, 4 * scale * Math.sin(progress * 9)),
        tip = mouth.clone().lerp(aimPoint.add(vec3(0, height * 0.62 * curl, 0)), extend * retract);
      if (tip.distanceTo(mouth) < 2) return;
      const sag = vec3(0, -Math.min(10, mouth.distanceTo(tip) * 0.12) * scale, 0);
      let prev = mouth;
      for (let i = 1; i <= 5; i++) {
        const share = i / 5,
          point = mouth
            .clone()
            .lerp(tip, share)
            .addScaledVector(sag, Math.sin(share * Math.PI));
        (solidTube(kit, prev, point, thickness * (1 + 0.35 * share), TONGUE, fade),
          kit.tube(prev, point, thickness * 2.1, palette[1], palette[0], 0.32 * fade, {
            scroll: 4,
            erode: 0.3,
            hot: 0.1,
          }),
          (prev = point));
      }
      (solidBall(kit, tip, thickness * 1.6, TONGUE, fade),
        kit.bloom(tip, thickness * 4, palette[0], 0.2 * fade),
        progress > 0.15 &&
          progress < 0.7 &&
          kit.part('drop', tip.clone().add(vec3(0, -2, 0)), 2.2 * scale, TONGUE[0], palette[0], 0.8 * fade, {
            add: false,
            rot: Math.PI,
          }));
    }),
      after(kit, 4, () => {
        (quietHit(kit, contact, hitPalette(palette), power * 0.9, dir),
          kit.spawn(6, (progress) =>
            kit.part('burst', contact, 13 * power * (0.7 + 0.4 * progress), TONGUE[0], TONGUE[1], 0.8 * (1 - progress), {
              rot: 0.5,
            }),
          ),
          kit.light(contact, TONGUE[0], 0.6, 70),
          spec.onLand?.(contact, dir));
      }));
  }
}
/**
 * Builds a contact move: each hit plays blows of a limb, horn, tail or tongue, thrown with a glowing orb in the look of the
 * move's element. Exported as blow; famH.js builds 10 of its moves with it.
 * While the move is live the user holds the orb at its striking part (opts.at, else from the kind: see partOfKind), fading in
 * over 6 frames and dimmed to 0.55 after the first hit (unless opts.keepHit). A stab (or a def that strikes with the head)
 * shows it smaller at the base of a glowing spike pointing at the target; opts.pump shows two orbs pushing forward in turn (in
 * its two hands, or at its two sides); otherwise it is one orb. The plain and pumping orbs leave trails. opts.held draws
 * something else in their place. Running toward the target before the first hit (charging), the orb trails a comet tail with
 * speed lines, a trail over the body, comet stars, flames or dark smoke by element, and dust at the feet. Standing before the
 * first hit or miss, a ring closes in on its feet again and again and streaks rise around it (opts.gather adds a charge
 * gathering at the orb). In the air before the first hit, a ring pulses on the ground below it, and streaks point down while
 * it falls. opts.wind draws more each frame.
 * Each hit plays the blows (see hit below) and then shows a status or confusion it gave (showNewStatus). The first miss shows
 * the orb whiffing past the target, unless opts.miss. The 2D lights and glowing particles are hidden.
 * opts: type, colors (a palette, or a function of use), el (the element look, see ELEMENT_OF_TYPE), impC (hit colours);
 * kind ('fist' (default), 'palm', 'kick', 'stomp', 'chop', 'swing', 'stab', 'up' or 'tongue') or seq (kinds in turn: a
 * flurry); n (blows per hit; the length of seq), nq (blows on a follow-up hit, one within 14 frames of the last: 1), gap
 * (frames between blows: 4); size (scales the blows, which also scale with the target (v2.js sizeOf) and grow by build (0.06)
 * per hit number, up to 4); r (orb radius: 4.4) and big (orb size factor); at (the striking part) and src(kit, user, dir,
 * kind) (where blows start); heavy (every blow is a big one, with a camera shake × camS); finish (false: the last blow of a
 * flurry is not big); crush (big blows add crushBurst); crater (groundCrater on a hit's last blow, not on follow-ups); quick
 * (a fast jab along a line with rings); barrage (extra small fists with each punch of a flurry); rush (speed lines close in on
 * the target while a flurry plays); pump; gather (frames to a full charge); cometTail (the charging tail's length factor);
 * keepHit; hideP (a hideParticles filter in place of isGlowing); reach, solid, roll, life, tool, w, yaw(hit), lift and
 * side(hit, blowIndex), for the look of a blow (see playBlow); held(use, kit, pose, palette) and wind(use, kit, pose,
 * palette), with pose = { p (the orb's point), dir (the way it goes: the run while charging, else toward the target), toT
 * (toward the target on the ground), side (sideways of toT), r (the orb's radius), a (its alpha), R and H (the user's radius
 * and height), fr (the frame), going (charging), m (userMotion), sz (userSizeOf) }; onHit(use, kit, hit, palette, point, dir,
 * scale), after the last blow of a hit lands; miss(use, kit, hit, palette), in place of the whiff; fail(use, kit, palette), at
 * the end when nothing hit or missed. No def here or in famH.js sets n, finish, keepHit, hideP or a colors function.
 */
const blow = (opts = {}) => ({
    hideLights: () => true,
    hideParticles: opts.hideP || isGlowing,
    // Notes the target's status and whether it is confused, so showNewStatus shows only what the move changes.
    start(use) {
      const data = use.data;
      ((data.s0 = use.t.status), (data.c0 = (use.t.confusedT || 0) > 0));
    },
    // (data is not read here.) userMotion runs before the live check, so the place it compares with stays fresh.
    frame(use, kit) {
      const data = use.data,
        motion = userMotion(use, kit);
      if (!use.live) return;
      const user = use.f,
        palette = paletteFor(opts, use),
        element = elementFor(opts, use),
        frame = kit.frame,
        radius = user.radius || 12,
        height = kit.H(user),
        size = userSizeOf(kit, user),
        part = opts.at || defaultPart(opts),
        fadeIn = Math.min(1, use.age / 6),
        toTarget = aim(kit, use),
        // Charging: running, roughly toward the target, before the first hit.
        charging = motion.run && motion.flat.dot(toTarget) > 0.2 && !use.hits.length,
        dir = charging ? motion.dir : toTarget,
        side = perp(toTarget),
        orbRadius = (opts.r || 4.4) * size * (opts.big || 1),
        alpha = fadeIn * (use.hits.length && !opts.keepHit ? 0.55 : 1),
        point = partPoint(kit, user, part, toTarget, radius, height),
        pose = {
          p: point,
          dir: dir,
          toT: toTarget,
          side: side,
          r: orbRadius,
          a: alpha,
          R: radius,
          H: height,
          fr: frame,
          going: charging,
          m: motion,
          sz: size,
        };
      if (opts.held) opts.held(use, kit, pose, palette);
      else if (part === 'head' || opts.kind === 'stab') {
        const hornDir = toTarget
            .clone()
            .add(vec3(0, 0.15, 0))
            .normalize(),
          hornLength = orbRadius * 3.6 * (charging ? 1.3 : 1);
        (kit.cone(point, hornDir, orbRadius * 0.55, hornLength, palette[1], palette[0], 0.8 * alpha, {
          scroll: 5,
          erode: 0.15,
          hot: 0.4,
        }),
          kit.cone(point, hornDir, orbRadius * 0.22, hornLength * 1.05, palette[2], palette[1], 0.7 * alpha, {
            scroll: 7,
            hot: 0.6,
          }),
          drawElementOrb(kit, element, point, orbRadius * 0.75, palette, frame, alpha, use.seed));
      } else if (opts.pump && kit.at(user, 'handR') && kit.at(user, 'handL'))
        // Pumping fists: the orbs in both hands push forward in turn.
        for (const handSide of ['R', 'L']) {
          const pump = Math.sin(use.age * 0.55 + (handSide === 'R' ? 0 : Math.PI)),
            pos = kit.hand(user, handSide).addScaledVector(toTarget, Math.max(0, pump) * 3 * size);
          (drawElementOrb(
            kit,
            element,
            pos,
            orbRadius * (0.75 + 0.12 * pump),
            palette,
            frame,
            alpha,
            use.seed + (handSide === 'R' ? 1 : -1),
          ),
            kit.trail(`aP${handSide}${use.id}`, pos, orbRadius * 0.6, palette[1], palette[0], 10));
        }
      else if (opts.pump)
        for (const sign of [-1, 1]) {
          const pump = Math.sin(use.age * 0.55 + (sign > 0 ? 0 : Math.PI)),
            pos = point
              .clone()
              .addScaledVector(side, sign * radius * 0.85)
              .addScaledVector(toTarget, pump * 5 * size);
          (drawElementOrb(kit, element, pos, orbRadius * (0.8 + 0.15 * pump), palette, frame, alpha, use.seed + sign),
            kit.trail(`aP${sign}${use.id}`, pos, orbRadius * 0.6, palette[1], palette[0], 10));
        }
      else
        (drawElementOrb(kit, element, point, orbRadius, palette, frame, alpha, use.seed),
          kit.trail('aT' + use.id, point, orbRadius * 0.8, palette[1], palette[0], 12));
      // Charging: a comet tail behind the orb, speed lines and a trail by the body, then bits by element and dust at the feet.
      if (charging) {
        const back = motion.dir.clone().negate(),
          tailLength = Math.min(64, 16 + motion.sp3 * 3.2) * (opts.cometTail || 1);
        (kit.cone(point, back, orbRadius * 1.15, tailLength, palette[1], palette[0], 0.45 * alpha, {
          scroll: 4,
          erode: 0.38,
          hot: 0.1,
          tileU: 1.5,
        }),
          kit.cone(point, back, orbRadius * 0.5, tailLength * 0.7, palette[2], palette[1], 0.4 * alpha, {
            scroll: 6,
            erode: 0.25,
            hot: 0.3,
          }));
        const body = kit.body(user);
        for (let i = 0; i < 5; i++) {
          const length = 16 + 26 * kit.rnd(frame, i + 20);
          kit.streak(
            body
              .clone()
              .addScaledVector(side, kit.srnd(frame, i) * radius * 1.2)
              .add(vec3(0, kit.srnd(frame, i + 9) * height * 0.45, 0))
              .addScaledVector(motion.dir, -radius - length * 0.5),
            motion.dir,
            length,
            1.5,
            palette[2],
            palette[0],
            0.7 * alpha,
          );
        }
        if (
          (kit.trail('aR' + use.id, body.clone().add(vec3(0, height * 0.36, 0)), radius * 0.2, palette[1], palette[0], 16),
          element === 'comet' && frame % 2 === 0)
        ) {
          const origin = point.clone().addScaledVector(side, kit.srnd(frame, 4) * orbRadius);
          kit.spawn(18, (progress, age) =>
            kit.part(
              'star',
              origin.clone().add(vec3(0, age * 0.3, 0)),
              2.6 * (1 - progress * 0.5),
              GOLD_COLORS[1],
              GOLD_COLORS[3],
              1 - progress * progress,
              {
                add: true,
                rot: age * 0.2,
              },
            ),
          );
        }
        if (element === 'fire' && frame % 2 === 0) {
          const origin = point.clone().addScaledVector(back, orbRadius);
          kit.spawn(16, (progress, age, seed) =>
            kit.flame(
              vec3(origin.x + kit.srnd(seed, 1) * orbRadius, origin.y + age * 0.4, origin.z + kit.srnd(seed, 3) * orbRadius),
              orbRadius * (1 - progress * 0.4),
              progress < 0.3 ? palette[1] : palette[0],
              palette[3],
              0.4 * (1 - progress),
              0.2 + progress * 0.75,
              seed,
            ),
          );
        }
        if ((element === 'dark' || element === 'ghost') && frame % 2 === 0) {
          const origin = point.clone().addScaledVector(back, orbRadius);
          kit.spawn(22, (progress, age, seed) =>
            kit.puff(
              vec3(origin.x + kit.srnd(seed, 1) * orbRadius, origin.y + age * 0.25, origin.z + kit.srnd(seed, 3) * orbRadius),
              orbRadius * (0.8 + 0.8 * progress),
              DARK_SMOKE[0],
              DARK_SMOKE[1],
              0.5 * (1 - progress),
              0.25 + progress * 0.7,
              seed,
            ),
          );
        }
        motion.z < 5 &&
          frame % 3 === 0 &&
          kit.billow(
            vec3(body.x - motion.flat.x * radius, 2.5, body.z - motion.flat.z * radius),
            2,
            radius * 0.45,
            DUST[0],
            DUST[1],
            24,
            radius * 0.6,
            0.3,
            0.5,
          );
        // Standing before the first hit or miss: a ring closes in on the feet every 14 frames and streaks rise around the user.
      } else if (!use.hits.length && !use.missed) {
        const charge = Math.min(1, use.age / 16),
          phase = (use.age * 0.07) % 1,
          feet = vec3(user.x, Math.max(0, user.z || 0) + 0.7, user.y),
          ringRadius = Math.max(13, radius, height * 0.5);
        kit.wave(feet, ringRadius * (2.6 - 1.7 * phase), palette[1], palette[0], 0.6 * phase * charge, {
          erode: 0.2,
          hot: 0.3,
        });
        for (let i = 0; i < 5; i++) {
          const angle = i * 1.257 + use.age * 0.2,
            rise = (use.age * 1.8 + i * 9) % (height * 1.1);
          kit.streak(
            vec3(user.x + Math.cos(angle) * ringRadius * 1.15, feet.y + 2 + rise, user.y + Math.sin(angle) * ringRadius * 1.15),
            Y_AXIS,
            9,
            1.4,
            palette[2],
            palette[0],
            0.65 * charge * (1 - rise / (height * 1.1)),
          );
        }
        opts.gather &&
          gather(
            kit,
            point,
            palette,
            // (The 30 is never used: this runs only when opts.gather is set.)
            Math.min(1, use.age / (opts.gather || 30)),
            orbRadius * 2.2 * Math.min(1.6, 0.6 + use.age / 40),
            use.seed,
          );
      }
      // In the air before the first hit: a ring pulses on the ground below every 20 frames; falling, streaks point down.
      if (motion.z > 5 && !use.hits.length) {
        const ground = vec3(user.x, 0.7, user.y),
          phase = (frame * 0.05) % 1;
        if (
          (kit.wave(ground, radius * (1.2 + 1.8 * (1 - phase)), palette[2], palette[0], 0.7 * phase, {
            erode: 0.2,
          }),
          motion.vy < -1)
        )
          for (let i = 0; i < 5; i++) {
            const angle = i * 1.257 + frame,
              body = kit.body(user);
            kit.streak(
              vec3(
                body.x + Math.cos(angle) * radius,
                body.y + height * 0.5 + 10 + 12 * kit.rnd(frame, i),
                body.z + Math.sin(angle) * radius,
              ),
              DOWN,
              20 + 14 * kit.rnd(frame, i + 5),
              1.6,
              palette[2],
              palette[0],
              0.75,
            );
          }
      }
      opts.wind && opts.wind(use, kit, pose, palette);
    },
    /**
     * Plays the blows of a hit: opts.n or the kinds of opts.seq (one blow of opts.kind without seq), gap frames apart; a
     * follow-up hit (within 14 frames of the last) plays opts.nq (1). Blows are scaled by the target (v2.js sizeOf), opts.size and
     * the hit number (build). In a flurry (a seq of several kinds, or more than one blow) each blow turns and lifts by the move's
     * blow count (FLURRY_YAWS, FLURRY_LIFTS), the sides alternate, the scale grows from 0.75 to 1.1, all but the last are quiet,
     * and the last (not on a follow-up) is big unless opts.finish is false; opts.heavy makes every blow big. The source of each
     * blow is read when it plays. Camera: the last blow of a flurry shakes 0.55–1 by the hit's weight (kit.weight), the others
     * 0.1–0.24; a single heavy blow 0.3–0.9 × camS; other single blows none. When the last blow lands: elementSplash (the drain
     * look splashes as plain; a follow-up hit splashes only on even hit numbers, smaller), groundCrater (opts.crater, not on
     * follow-ups) and opts.onHit.
     */
    hit(use, kit, hit) {
      const data = use.data,
        user = use.f,
        target = hit.t,
        palette = paletteFor(opts, use),
        element = elementFor(opts, use),
        frame = kit.frame,
        seed = use.seed + hit.n * 97,
        dir = aim(kit, {
          f: user,
          t: target,
        }),
        followUp = data.lastHit != null && frame - data.lastHit < 14;
      data.lastHit = frame;
      const sequence = opts.seq || [opts.kind || 'fist'],
        count = followUp ? (opts.nq ?? 1) : opts.n || sequence.length,
        growth = 1 + Math.min(4, hit.n) * (opts.build ?? 0.06),
        scale = sizeOf(kit, target) * (opts.size || 1) * growth,
        feet = kit.feet(target).setY(0.7),
        weight = kit.weight(hit);
      opts.rush && count > 1 && inwardLines(kit, kit.body(target), scale, dimHot(palette), (count - 1) * (opts.gap || 4) + 10);
      for (let i = 0; i < count; i++) {
        const blowIndex = (data.blows = (data.blows || 0) + 1) - 1,
          kind = sequence[blowIndex % sequence.length],
          last = i === count - 1,
          flurry = sequence.length > 1 || count > 1,
          yaw = flurry ? FLURRY_YAWS[blowIndex % FLURRY_YAWS.length] : opts.yaw ? opts.yaw(hit) : 0,
          lift = flurry ? FLURRY_LIFTS[blowIndex % FLURRY_LIFTS.length] : opts.lift || 0,
          blowSeed = seed + i * 31,
          play = () =>
            playBlow(use, kit, opts, target, {
              kind: kind,
              dir: turnOnGround(dir, yaw),
              lift: lift,
              src: blowSource(kit, user, opts, kind, dir),
              side: opts.side ? opts.side(hit, blowIndex) : blowIndex % 2 ? -1 : 1,
              s: scale * (flurry ? 0.75 + (0.35 * i) / Math.max(1, count - 1) : 1),
              C: palette,
              el: element,
              seed: blowSeed,
              big: (opts.finish !== false && flurry && last && !followUp) || !!opts.heavy,
              quick: !!opts.quick,
              quiet: flurry && !last,
              flurry: flurry,
              h: hit,
              user: user,
              impC: opts.impC,
              cam: flurry
                ? last && !followUp
                  ? 0.55 + 0.45 * weight
                  : 0.1 + (0.14 * i) / Math.max(1, count - 1)
                : opts.heavy
                  ? (opts.camS ?? 1) * (0.3 + 0.6 * weight)
                  : 0,
              onLand: (point, landDir) => {
                last &&
                  ((!followUp || hit.n % 2 === 0) &&
                    elementSplash(
                      kit,
                      element === 'drain' ? 'plain' : element,
                      palette,
                      point,
                      feet,
                      scale * (followUp ? 0.8 : 1),
                      landDir,
                      target,
                      blowSeed,
                      use,
                    ),
                  opts.crater && !followUp && groundCrater(kit, feet, scale, palette, blowSeed),
                  opts.onHit && opts.onHit(use, kit, hit, palette, point, landDir, scale));
              },
            });
        i === 0 ? play() : after(kit, i * (opts.gap || 4), play);
      }
      showNewStatus(use, kit, target);
    },
    /**
     * Once per move: opts.miss, or the orb whiffs past the target's side over 12 frames (from the user's striking part when it is
     * within 110 units, else from 36 units back) with four streaks; 6 frames later a quiet hit beyond the target, 8 frames later
     * dust and a ring sprite there.
     */
    miss(use, kit, hit) {
      const data = use.data,
        palette = paletteFor(opts, use);
      if (data.missShown) return;
      if (((data.missShown = true), opts.miss)) {
        opts.miss(use, kit, hit, palette);
        return;
      }
      const target = hit?.t || use.t,
        user = use.f,
        dir = aim(kit, {
          f: user,
          t: target,
        }),
        side = perp(dir),
        passPoint = kit.body(target).addScaledVector(side, (target.radius || 12) * 1.5 + 6),
        source = blowSource(kit, user, opts, opts.seq?.[0] || opts.kind || 'fist', dir),
        from = source.distanceTo(passPoint) < 110 ? source : passPoint.clone().addScaledVector(dir, -36),
        to = passPoint.clone().addScaledVector(dir, 34),
        trailKey = 'aM' + use.id,
        size = (opts.r || 4.4) * userSizeOf(kit, user);
      (kit.spawn(12, (progress) => {
        const pos = from.clone().lerp(to, easeOut(progress));
        (drawElementOrb(kit, elementFor(opts, use), pos, size, palette, kit.frame, 1 - progress * progress, use.seed),
          kit.trail(trailKey, pos, size * 0.8, palette[1], palette[0], 10));
      }),
        kit.spawn(10, (progress, age) => {
          for (let i = 0; i < 4; i++)
            kit.streak(
              from
                .clone()
                .lerp(to, easeOut(progress))
                .add(vec3(0, (i - 1.5) * 4, 0))
                .addScaledVector(dir, -14 - 6 * i),
              dir,
              26 + 8 * i,
              1.4,
              palette[2],
              palette[0],
              0.7 * (1 - progress),
            );
        }),
        after(kit, 6, () => quietHit(kit, to, dimHot(palette), 0.9, dir)),
        after(kit, 8, () => {
          (kit.billow(vec3(to.x, 3, to.z), 4, 5, DUST[0], DUST[1], 30, 8, 0.3, 0.55),
            kit.spawn(14, (progress) =>
              kit.part(
                'ring',
                to.clone().addScaledVector(dir, 10 * progress),
                8 + 16 * easeOut(progress),
                palette[2],
                palette[0],
                (1 - progress) ** 1.3,
                {
                  add: true,
                },
              ),
            ));
        }));
    },
    // A move that ends with no hit and no miss calls opts.fail (Sucker Punch fizzles).
    end(use, kit) {
      !use.hits.length && !use.missed && opts.fail && opts.fail(use, kit, paletteFor(opts, use));
    },
  }),
  // The part a kind of blow strikes with: foot (kick, stomp), hand (chop), head (stab), tail (swing), mouth (tongue), else fist.
  partOfKind = (kind) =>
    kind === 'kick' || kind === 'stomp'
      ? 'foot'
      : kind === 'chop'
        ? 'hand'
        : kind === 'stab'
          ? 'head'
          : kind === 'swing'
            ? 'tail'
            : kind === 'tongue'
              ? 'mouth'
              : 'fist',
  // The striking part of a def without opts.at: its kind's part (fist for a seq def, which has no kind).
  defaultPart = (opts) => partOfKind(opts.kind),
  // Where a blow of kind starts on the user: opts.src(kit, user, dir, kind) when given; else the point of the kind's part in a
  // flurry (opts.seq), otherwise of opts.at or the kind's part.
  blowSource = (kit, user, opts, kind, dir) =>
    opts.src ? opts.src(kit, user, dir, kind) : partPoint(kit, user, opts.seq ? partOfKind(kind) : opts.at || partOfKind(kind), dir);
// The point of a striking part on a fighter: foot (leadFoot), hand (raisedHandPoint), head or horn (browPoint), tail (tailPoint),
// mouth, crown; anything else (fist) fistPoint. blow's frame and fizzle pass two more arguments, which are not read.
function partPoint(kit, fighter, part, dir) {
  switch (part) {
    case 'foot':
      return leadFoot(kit, fighter, dir);
    case 'hand':
      return raisedHandPoint(kit, fighter, dir);
    case 'head':
    case 'horn':
      return browPoint(kit, fighter);
    case 'tail':
      return tailPoint(kit, fighter, dir);
    case 'mouth':
      return kit.mouth(fighter);
    case 'crown':
      return kit.crown(fighter);
    default:
      return fistPoint(kit, fighter, dir);
  }
}
// Sky Uppercut's hit: for 20 frames eight streaks shoot up around the target, again and again from its feet to 1.6 of its
// height, and dust billows at its feet.
function updraft(kit, target, scale, palette) {
  (kit.spawn(20, (progress, age, seed) => {
    const feet = kit.feet(target),
      radius = (target.radius || 12) * 1.2,
      height = kit.H(target);
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * TAU + kit.rnd(seed, i) * 0.5,
        rise = (age * 0.09 + kit.rnd(seed, i + 9)) % 1;
      kit.streak(
        vec3(feet.x + Math.cos(angle) * radius, feet.y + height * (0.2 + 1.4 * rise), feet.z + Math.sin(angle) * radius),
        Y_AXIS,
        (18 + 14 * kit.rnd(seed, i + 4)) * scale,
        1.6 * scale,
        palette[2],
        palette[0],
        0.85 * (1 - progress) * Math.sin(rise * Math.PI),
      );
    }
  }),
    kit.billow(kit.feet(target).setY(3), 5, 6 * scale, DUST[0], DUST[1], 40, (target.radius || 12) * 1.2, 0.5, 0.7));
}
// Dynamic Punch's blast at pos, sized by scale: a blaze, a fiery orb and a dark smoky one swelling for 24 frames, a big smoke
// billow and a second, higher one 6 frames later, embers, and a light for 10 frames.
function explosion(kit, pos, scale, palette) {
  (kit.blaze(pos, 12, 10 * scale, palette[1], palette[3], 26, 20 * scale, 0.5),
    kit.spawn(24, (progress) => {
      (kit.orb(pos, (8 + 30 * easeOut(progress)) * scale, palette[0], palette[3], 0.6 * (1 - progress) ** 1.6, {
        erode: 0.15 + progress * 0.8,
        scroll: 2,
        hot: 0.12,
      }),
        kit.orb(pos, (5 + 18 * easeOut(progress)) * scale, palette[3], SMOKE[1], 0.5 * (1 - progress), {
          add: false,
          erode: 0.3 + progress * 0.6,
          hot: 0,
        }));
    }),
    kit.billow(pos, 8, 12 * scale, SMOKE[0], SMOKE[1], 64, 16 * scale, 0.9, 0.85, {
      curl: 0.8,
    }),
    after(kit, 6, () =>
      kit.billow(
        pos.clone().add(vec3(0, 10 * scale, 0)),
        6,
        14 * scale,
        mixColor(palette[3], SMOKE[0], 0.6),
        SMOKE[1],
        70,
        10 * scale,
        1.5,
        0.8,
        {
          curl: 1,
        },
      ),
    ),
    kit.embers(pos, 12, palette, 80, {
      spread: 18 * scale,
      rise: 0.5,
      size: 1.4,
    }),
    kit.spawn(10, (progress) => kit.light(pos, palette[1], 1 - progress, 140)));
}
// A solid tube (the mode 4 look of kit.rock and kit.spire) from from to to, radius thick, in a colour pair; skipped under 0.5
// long or alpha 0.02.
const solidTube = (kit, from, to, radius, colors, alpha) => {
    const span = to.clone().sub(from),
      length = span.length();
    length < 0.5 ||
      alpha < 0.02 ||
      kit.shape('tube', from, [length, radius, radius], xAxisTo(span.multiplyScalar(1 / length)), colors[0], colors[1], alpha, {
        add: false,
        mode: 4,
        head: 1.2,
        tail: -0.3,
        scroll: 0,
        tileU: 1,
        tileV: 1,
        seed: 0,
        hot: 0,
        erode: 0,
      });
  },
  // A solid ball (mode 4) of size at pos in a colour pair; skipped at alpha 0.02 or less.
  solidBall = (kit, pos, size, colors, alpha) => {
    alpha > 0.02 &&
      kit.shape('ball', pos, size, null, colors[0], colors[1], alpha, {
        add: false,
        mode: 4,
        scroll: 0,
        tileU: 1,
        tileV: 1,
        seed: 0,
        hot: 0,
        erode: 0,
      });
  };
// A bone length long along axis, centred at centre: a shaft radius thick with two knobs side by side at each end; glow (a
// palette) adds a soft glowing tube around it.
function drawBone(kit, centre, axis, length, radius, alpha, glow) {
  const endA = centre.clone().addScaledVector(axis, -length / 2),
    endB = centre.clone().addScaledVector(axis, length / 2),
    side = vec3().crossVectors(axis, Y_AXIS);
  (side.lengthSq() < 0.01 && side.set(1, 0, 0), side.normalize(), solidTube(kit, endA, endB, radius, BONE, alpha));
  for (const end of [endA, endB])
    for (const sign of [1, -1]) solidBall(kit, end.clone().addScaledVector(side, sign * radius * 0.9), radius * 1.35, BONE, alpha);
  glow &&
    kit.tube(endA, endB, radius * 1.8, glow[1], glow[0], 0.3 * alpha, {
      scroll: 3,
      erode: 0.35,
      hot: 0,
    });
}
// A wooden hammer: a handle from grip to top, and at top a head across it (18 × scale long, light brown) with a green band at
// each end.
function drawHammer(kit, grip, top, alpha, scale) {
  const dir = top.clone().sub(grip).normalize(),
    side = vec3().crossVectors(dir, Y_AXIS);
  (side.lengthSq() < 0.01 && side.set(1, 0, 0),
    side.normalize(),
    solidTube(kit, grip, top, 2.2 * scale, WOOD, alpha),
    solidTube(
      kit,
      top.clone().addScaledVector(side, -9 * scale),
      top.clone().addScaledVector(side, 9 * scale),
      7 * scale,
      [
        [176, 120, 66],
        [86, 52, 24],
      ],
      alpha,
    ));
  for (const sign of [1, -1])
    solidTube(
      kit,
      top.clone().addScaledVector(side, sign * 6.5 * scale),
      top.clone().addScaledVector(side, sign * 7.6 * scale),
      7.6 * scale,
      [
        [120, 200, 70],
        [40, 90, 24],
      ],
      alpha,
    );
}
// A sword from base along dir: a steel blade length long and width wide with a glow of palette over it, a gold crossguard at
// base and a brown grip behind it. The blade faces face (up when not given).
function drawSword(kit, base, dir, length, width, alpha, palette, face) {
  const tip = base.clone().addScaledVector(dir, length),
    faceDir = face || Y_AXIS;
  (kit.blade(base, tip, width, [214, 226, 244], [96, 112, 140], alpha, {
    add: false,
    hot: 0,
    face: faceDir,
    scroll: 0,
  }),
    kit.blade(base, tip.clone().addScaledVector(dir, length * 0.05), width * 1.5, palette[1], palette[0], 0.5 * alpha, {
      face: faceDir,
      hot: 0.2,
      scroll: 2,
      erode: 0.2,
    }));
  const guardDir = vec3().crossVectors(dir, faceDir).normalize();
  (solidTube(
    kit,
    base.clone().addScaledVector(guardDir, -width * 1.2),
    base.clone().addScaledVector(guardDir, width * 1.2),
    width * 0.28,
    [
      [255, 200, 60],
      [150, 100, 20],
    ],
    alpha,
  ),
    solidTube(
      kit,
      base,
      base.clone().addScaledVector(dir, -length * 0.22),
      width * 0.2,
      [
        [120, 80, 40],
        [50, 30, 14],
      ],
      alpha,
    ));
}
// A horn from base along dir, length long: a solid spire (light to dark), a glowing cone over it and three rings that get
// smaller toward the tip.
function drawHorn(kit, base, dir, length, palette, alpha) {
  (kit.spire(base, dir, length * 0.2, length, palette[1], palette[3], alpha),
    kit.cone(base, dir, length * 0.3, length * 1.12, palette[1], palette[0], 0.5 * alpha, {
      scroll: 4,
      erode: 0.3,
      hot: 0.2,
    }));
  for (let i = 0; i < 3; i++)
    drawRing(
      kit,
      base.clone().addScaledVector(dir, length * (0.2 + 0.25 * i)),
      dir,
      length * (0.24 - 0.06 * i),
      palette[2],
      palette[0],
      0.6 * alpha,
      {
        scroll: 3,
      },
    );
}
// A shadow portal at pos, square to axis, radius wide: a dark disc, a light ring at its rim and a wider, fainter one scrolling
// the other way, and four wisps around it placed by spin. Nothing under alpha 0.02.
function drawPortal(kit, pos, axis, radius, palette, alpha, spin) {
  if (!(alpha < 0.02)) {
    (kit.shape('disc', pos, [radius, 1, radius], yAxisTo(axis), palette[3], DARK_SMOKE[1], 0.9 * alpha, {
      add: false,
      mode: 0,
      ...FULL_SWEEP,
      scroll: 0.6,
      tileU: 1,
      tileV: 1,
      seed: spin % 1,
      hot: 0,
      erode: 0.1,
    }),
      drawRing(kit, pos, axis, radius * 1.05, palette[1], palette[0], 0.9 * alpha, {
        scroll: 2,
        hot: 0.3,
      }),
      drawRing(kit, pos, axis, radius * 1.35, palette[0], palette[3], 0.45 * alpha, {
        scroll: -1.5,
        erode: 0.35,
        hot: 0,
      }));
    for (let i = 0; i < 4; i++) {
      const angle = spin + i * 1.571,
        right = vec3().crossVectors(axis, Y_AXIS);
      (right.lengthSq() < 0.01 && right.set(1, 0, 0), right.normalize());
      const up = vec3().crossVectors(axis, right);
      kit.part(
        'wisp',
        pos
          .clone()
          .addScaledVector(right, Math.cos(angle) * radius * 1.3)
          .addScaledVector(up, Math.sin(angle) * radius * 1.3),
        radius * 0.9,
        palette[1],
        palette[0],
        0.6 * alpha,
        {
          add: true,
          rot: angle + Math.PI / 2,
        },
      );
    }
  }
}
/**
 * Drain Punch's hit: green shards and a burst from the target's body, a green glow on it for 32 frames and wisps spiralling in
 * to its body for 30 frames. Three green streams arc from the target's body to the user's: they reach the user in 16 frames
 * and, from frame 30, leave the target and run into the user, with dots flowing along them. 14 frames in, the user glows green
 * for 40 frames, with a glow and a ring on the ground and dots and streaks rising around it. point is not read.
 */
function drainEffect(kit, point, user, target, scale = 1) {
  (kit.shards(kit.body(target), 10, 3 * scale, DRAIN_COLORS, 32, {
    size: 2.6 * scale,
    add: true,
    up: 0.6,
  }),
    kit.spawn(6, (progress) =>
      kit.part('burst', kit.body(target), 14 * scale * (0.7 + 0.5 * progress), DRAIN_COLORS[0], DRAIN_COLORS[3], 0.7 * (1 - progress), {
        add: true,
        rot: 0.4,
      }),
    ),
    kit.spawn(32, (progress, age) => {
      const strength = progress < 0.1 ? progress / 0.1 : (1 - progress) ** 1.2;
      kit.rim(target, DRAIN_COLORS, 0.75 * strength * (0.75 + 0.25 * Math.sin(age * 1.3)), {
        light: false,
      });
    }),
    kit.spawn(30, (progress, age, seed) => {
      const centre = kit.body(target),
        radius = (target.radius || 12) * 1.3;
      for (let i = 0; i < 7; i++) {
        const phase = (age * 0.07 + i / 7) % 1,
          angle = i * 0.9 + age * 0.12;
        kit.part(
          'wisp',
          vec3(
            centre.x + Math.cos(angle) * radius * (1 - phase),
            centre.y + kit.srnd(seed, i) * radius * 0.7 * (1 - phase),
            centre.z + Math.sin(angle) * radius * (1 - phase),
          ),
          6 * scale,
          DRAIN_COLORS[1],
          DRAIN_COLORS[3],
          0.8 * (1 - progress) * Math.sin(phase * Math.PI),
          {
            add: true,
            rot: angle + Math.PI / 2,
          },
        );
      }
    }),
    kit.spawn(48, (progress, age, seed) => {
      const from = kit.body(target),
        to = kit.body(user),
        span = to.clone().sub(from),
        length = span.length() || 1,
        side = vec3(-span.z, 0, span.x).normalize(),
        head = easeOut(Math.min(1, age / 16)),
        tail = clamp01((age - 30) / 18);
      // head and tail are shares of the way from the target to the user. Each stream arches up; the outer two also bow sideways.
      if (!(head - tail < 0.02)) {
        for (let i = 0; i < 3; i++) {
          const sway = (i - 1) * 0.38 * length,
            arch = (12 + 12 * i) * scale,
            along = (share) =>
              from
                .clone()
                .lerp(to, share)
                .addScaledVector(side, Math.sin(share * Math.PI) * sway)
                .add(vec3(0, Math.sin(share * Math.PI) * arch, 0));
          let prev = along(tail);
          for (let j = 1; j <= 4; j++) {
            const next = along(tail + ((head - tail) * j) / 4),
              width = (2.3 + 0.7 * Math.sin(age * 0.5 + j * 1.7 + i)) * scale;
            (kit.tube(prev, next, width, DRAIN_COLORS[0], DRAIN_COLORS[3], 0.9, {
              scroll: 7,
              hot: 0.1,
              erode: 0.1,
            }),
              kit.tube(prev, next, width * 2.2, DRAIN_COLORS[3], [20, 70, 40], 0.35, {
                scroll: 4,
                hot: 0,
                erode: 0.35,
              }),
              (prev = next));
          }
          for (let j = 0; j < 4; j++) {
            const dotPos = along(tail + (head - tail) * ((age * 0.06 + j / 4 + i * 0.17) % 1));
            (kit.part('dot', dotPos, 2.6 * scale, DRAIN_COLORS[1], DRAIN_COLORS[0], 0.95, {
              add: true,
            }),
              kit.bloom(dotPos, 6 * scale, DRAIN_COLORS[0], 0.14));
          }
          kit.trail(`aL${seed}_${i}`, along(head), 2.4 * scale, DRAIN_COLORS[1], DRAIN_COLORS[0], 10);
        }
        kit.light(
          from
            .clone()
            .lerp(to, 0.5)
            .add(vec3(0, 14, 0)),
          DRAIN_COLORS[1],
          0.6 * (1 - progress),
          90,
        );
      }
    }),
    after(kit, 14, () =>
      kit.spawn(40, (progress, age) => {
        const body = kit.body(user),
          height = kit.H(user),
          radius = user.radius || 12,
          feet = kit.feet(user).setY(0.8);
        (kit.rim(user, DRAIN_COLORS, 0.7 * (1 - progress) ** 1.2, {
          light: false,
        }),
          kit.glowPool(feet, radius * 2.2, DRAIN_COLORS[0], 0.25 * (1 - progress)),
          kit.wave(feet, radius * (1 + 1.2 * easeOut(progress)), DRAIN_COLORS[1], DRAIN_COLORS[0], 0.75 * (1 - progress), {
            erode: progress * 0.5,
          }));
        for (let i = 0; i < 6; i++) {
          const angle = i * 1.047 + age * 0.08,
            rise = height * (0.1 + 1.1 * ((progress * 1.5 + i * 0.17) % 1));
          (kit.part(
            'dot',
            vec3(body.x + Math.cos(angle) * radius, feet.y + rise, body.z + Math.sin(angle) * radius),
            1.7,
            DRAIN_COLORS[1],
            DRAIN_COLORS[0],
            1 - progress,
            {
              add: true,
            },
          ),
            kit.streak(
              vec3(body.x + Math.cos(angle + 0.5) * radius * 1.2, feet.y + rise * 0.8, body.z + Math.sin(angle + 0.5) * radius * 1.2),
              Y_AXIS,
              9,
              1.3,
              DRAIN_COLORS[2],
              DRAIN_COLORS[0],
              0.7 * (1 - progress),
            ));
        }
        kit.light(body, DRAIN_COLORS[1], 0.5 * (1 - progress), 70);
      }),
    ));
}
// Sucker Punch failing (the move ended with no hit and no miss): the dark orb at the user's fist sinks, shrinks and fades over
// 10 frames in dark smoke, and a dark X grows above the user's head and fades (30 frames).
function fizzle(use, kit, palette) {
  const user = use.f,
    dir = aim(kit, use),
    fist = partPoint(kit, user, 'fist', dir, user.radius || 12, kit.H(user)),
    size = 4.4 * userSizeOf(kit, user),
    above = kit.feet(user).add(vec3(0, kit.H(user) + 12, 0)),
    faceQuat = show(dir),
    axisX = vec3(1, 0, 0).applyQuaternion(faceQuat),
    axisY = vec3(0, 1, 0).applyQuaternion(faceQuat);
  (kit.spawn(10, (progress) =>
    drawElementOrb(
      kit,
      'dark',
      fist.clone().add(vec3(0, -6 * progress * progress, 0)),
      size * (1 - progress * 0.6),
      palette,
      kit.frame,
      1 - progress,
      use.seed,
    ),
  ),
    kit.billow(fist, 5, 5, DARK_SMOKE[0], DARK_SMOKE[1], 36, 8, 0.4, 0.75),
    kit.spawn(30, (progress) => {
      const grow = easeOut(progress * 5),
        fade = progress > 0.7 ? 1 - (progress - 0.7) / 0.3 : 1,
        arm = 9 * grow,
        centre = above.clone().add(vec3(0, 4 * grow, 0));
      for (const sign of [1, -1]) {
        const from = centre
            .clone()
            .addScaledVector(axisX, -arm)
            .addScaledVector(axisY, -arm * sign),
          to = centre
            .clone()
            .addScaledVector(axisX, arm)
            .addScaledVector(axisY, arm * sign);
        (kit.tube(from, to, 2.2, palette[3], DARK_SMOKE[1], fade, {
          add: false,
          hot: 0,
          scroll: 0,
        }),
          kit.tube(from, to, 3.4, palette[1], palette[0], 0.4 * fade, {
            hot: 0,
            erode: 0.3,
          }));
      }
    }));
}
// High Jump Kick's miss: 4 frames later the user crashes: dust, a ground wave and rubble at its feet, a red ring, flare and
// sparks on its body, and dizzy stars over its head for 50 frames. hit and palette are not read.
function crashLanding(use, kit, hit, palette) {
  const user = use.f;
  after(kit, 4, () => {
    const body = kit.body(user),
      feet = kit.feet(user).setY(0.7),
      radius = user.radius || 12;
    (kit.billow(vec3(feet.x, 3, feet.z), 6, 7, DUST[0], DUST[1], 40, 14, 0.35, 0.8),
      kit.spawn(20, (progress) =>
        kit.wave(feet, 8 + 34 * easeOut(progress), DUST[0], DUST[1], 0.75 * (1 - progress) ** 1.3, {
          add: false,
          erode: 0.2 + progress * 0.5,
          hot: 0,
        }),
      ),
      kit.debris(vec3(feet.x, 2, feet.z), 6, 2.2, RUBBLE[0], RUBBLE[1], 36, {
        size: 2.2,
        up: 1.3,
      }),
      kit.spawn(14, (progress) =>
        kit.part('ring', body, radius * (0.9 + 0.9 * easeOut(progress)), [255, 170, 140], [200, 40, 30], 0.8 * (1 - progress) ** 1.3, {
          add: true,
        }),
      ),
      kit.spawn(6, (progress) => kit.flare(body, 10 * (0.6 + 0.5 * progress), [255, 210, 190], [255, 90, 60], 0.6 * (1 - progress), 0.8)),
      kit.sparks(body, 8, 3, [255, 200, 160], [220, 60, 40], 16, {
        len: 6,
      }),
      dizzyStars(kit, user, 50));
  });
}
// The fighting palette and a solid slate option (not used).
const FIGHTING_COLORS = paletteOf('fighting'),
  SLATE_SOLID = {
    solid: SLATE,
  },
  // The custom 3D moves of this file, by move name: all blow defs (opts in blow's JSDoc).
  CUSTOM = {
    // Fighting orbs pump in both fists before the first hit. Each hit is a flurry of five blows, 3 frames apart (punch, kick, punch, kick,
    // punch), from changing angles, with speed lines closing in on the target and two extra small fists with each punch; the last blow is
    // big: crush rings and dust, a solid flash over the target, a ground wave, a crater, and stars and dust. A follow-up hit within 14
    // frames plays only two blows. For 24 frames after each hit the user glows.
    'Close Combat': blow({
      type: 'fighting',
      seq: ['fist', 'kick', 'fist', 'kick', 'fist'],
      nq: 2,
      gap: 3,
      pump: true,
      size: 1.05,
      build: 0.06,
      barrage: 2,
      rush: true,
      crush: true,
      crater: true,
      wind(use, kit, pose, palette) {
        use.hits.length &&
          kit.frame - (use.data.lastHit ?? -99) < 24 &&
          kit.rim(use.f, palette, 0.3, {
            light: false,
          });
      },
    }),
    // A blue orb with gold stars and a turning gold hoop at the fist; charging at the target it trails a long comet tail that sheds stars,
    // and the user glows. Each hit is one heavy punch: the orb flies in, a big hit with a camera shake, a solid flash over the target and a
    // ground wave, a crater, a comet splash (stars, gold ground waves, rubble, a scorch mark) and a big gold star burst.
    'Meteor Mash': blow({
      colors: METEOR_COLORS,
      impC: METEOR_HIT_COLORS,
      el: 'comet',
      kind: 'fist',
      size: 1.35,
      r: 4.6,
      big: 1.05,
      cometTail: 1.8,
      heavy: true,
      crater: true,
      wind(use, kit, pose, palette) {
        pose.going &&
          kit.rim(use.f, palette, 0.3, {
            light: false,
          });
      },
      onHit(use, kit, hit, palette, point, dir, scale) {
        starBurst(kit, point, scale * 1.35, METEOR_HIT_COLORS, GOLD_COLORS, 12, 14);
      },
    }),
    // A fighting orb ringed by green dots at the fist. Each hit is one punch with stars and dust; then green streams arc from the target
    // back into the user, who glows green.
    'Drain Punch': blow({
      type: 'fighting',
      el: 'drain',
      kind: 'fist',
      size: 1.1,
      onHit(use, kit, hit, palette, point, dir, scale) {
        drainEffect(kit, point, use.f, hit.t, Math.min(1.4, scale));
      },
    }),
    // A bone twirls in the user's hand (above its head if it has no hands) before the first hit, and while it charges after one. Each hit
    // is a swing from the fist: a solid brown arc carrying a bone, a plain orb swinging in, the hit, scorch cracks, and bone chips and
    // dust. The blows grow a little with each hit.
    'Bone Rush': blow({
      colors: BONE_RUSH_COLORS,
      el: 'bone',
      kind: 'swing',
      at: 'fist',
      size: 1.1,
      build: 0.04,
      roll: Math.PI * 0.85,
      life: 16,
      solid: [
        [186, 112, 40],
        [80, 42, 12],
      ],
      impC: [
        [150, 84, 26],
        [200, 128, 48],
        [250, 196, 120],
        [80, 42, 12],
      ],
      held(use, kit, pose) {
        if (use.hits.length && !pose.going) return;
        const grip = kit.hasHands(use.f) ? kit.hand(use.f) : kit.crown(use.f).add(vec3(0, pose.H * 0.15, 0)),
          angle = kit.frame * 0.45,
          spinAxis = pose.side.clone().multiplyScalar(0.8).addScaledVector(pose.toT, 0.6).normalize(),
          boneDir = spinAxis
            .multiplyScalar(Math.cos(angle))
            .add(vec3(0, Math.sin(angle), 0))
            .normalize(),
          length = Math.max(34, pose.H * 1.25);
        (drawBone(kit, grip, boneDir, length, 3.2 * pose.sz, pose.a, BONE_RUSH_COLORS),
          kit.trail(
            'aB' + use.id,
            grip.clone().addScaledVector(boneDir, length * 0.5),
            2.6 * pose.sz,
            BONE_RUSH_COLORS[1],
            BONE_RUSH_COLORS[0],
            9,
          ),
          kit.trail(
            'aB2' + use.id,
            grip.clone().addScaledVector(boneDir, -length * 0.5),
            2.6 * pose.sz,
            BONE_RUSH_COLORS[1],
            BONE_RUSH_COLORS[0],
            9,
          ));
      },
      tool(kit, tip, centre, progress, alpha) {
        const dir = tip.clone().sub(centre).normalize();
        drawBone(kit, tip.clone().addScaledVector(dir, -10), dir, 42, 3.4, alpha, BONE_RUSH_COLORS);
      },
    }),
    // A dark orb shedding smoke at the fist. Each hit is one punch with a dark splash (smoke, a swelling dark orb, a dark ground wave). If
    // the move ends with no hit and no miss, the orb sinks away in smoke and a dark X appears over the user's head.
    'Sucker Punch': blow({
      colors: DARK_COLORS,
      el: 'dark',
      kind: 'fist',
      size: 1.1,
      fail: fizzle,
    }),
    // A steel knob orb with gold glints at the user's tail. Each hit is a heavy tail swing: a long solid steel arc, a plain orb swinging
    // in, the hit with a camera shake, a solid flash over the target and a ground wave, scorch cracks, a steel splash (sparks thrown back,
    // rings, shards, slate chips) and a row of five slate spikes bursting from the ground behind the target one after another, then fading.
    'Iron Tail': blow({
      colors: STEEL_COLORS,
      impC: STEEL_HIT_COLORS,
      el: 'steel',
      kind: 'swing',
      size: 1.25,
      reach: 1.35,
      life: 22,
      solid: [
        [84, 100, 132],
        [24, 30, 46],
      ],
      roll: Math.PI * 0.9,
      heavy: true,
      camS: 0.8,
      onHit(use, kit, hit, palette, point, dir, scale) {
        const target = hit.t,
          feet = kit.feet(target);
        kit.spawn(36, (progress, age) => {
          const fade = progress > 0.7 ? 1 - (progress - 0.7) / 0.3 : 1;
          for (let i = 0; i < 5; i++) {
            const base = feet
                .clone()
                .addScaledVector(dir, (target.radius || 12) * 0.6 + i * 9 * scale)
                .addScaledVector(perp(dir), kit.srnd(use.seed, i) * 3),
              spikeHeight = (18 - i * 2.4) * scale * easeOut((age - i) / 4);
            spikeHeight > 0.5 &&
              kit.spire(
                base.setY(-0.5),
                vec3(dir.x * 0.35, 1, dir.z * 0.35).normalize(),
                spikeHeight * 0.3,
                spikeHeight,
                SLATE[0],
                SLATE[1],
                fade,
                {
                  seed: i * 0.3,
                },
              );
          }
        });
      },
    }),
    // A fighting orb at the fist. Each hit is a heavy uppercut: a low arc, the orb flying up from the fist, a pillar of light and rings
    // rising from the target's feet, the hit thrown upward with a flare above the target, a solid flash and a ground wave, stars and dust,
    // and streaks rushing up around the target.
    'Sky Uppercut': blow({
      type: 'fighting',
      kind: 'up',
      size: 1.25,
      heavy: true,
      onHit(use, kit, hit, palette, point, dir, scale) {
        updraft(kit, hit.t, scale, dimHot(palette));
      },
    }),
    // A fighting orb at the fist. Each hit is one quick jab: the orb darts in over 3 frames along a fading line with three rings, then the
    // hit, a cone of force through the target, and stars and dust.
    'Mach Punch': blow({
      type: 'fighting',
      kind: 'fist',
      size: 1.1,
      quick: true,
    }),
    // An icy orb (ice chunks and shards circling, snow falling) at the fist. Each hit is one punch with an ice splash: shards flung out,
    // ice chunks, a snow patch and a snow billow.
    'Ice Punch': blow({
      colors: ICE_COLORS,
      el: 'ice',
      kind: 'fist',
      size: 1.1,
    }),
    // Before the first hit two broad green blades spread from the user's upper body, up and out to each side, swaying, and a green spike
    // points from its fist at the target. Each hit is one heavy stab of green cones from the fist, a solid flash over the target and a
    // ground wave, and petals and dust.
    'First Impression': blow({
      colors: BUG_COLORS,
      el: 'bug',
      kind: 'stab',
      at: 'fist',
      size: 1.25,
      reach: 1.2,
      w: 5.4,
      heavy: true,
      wind(use, kit, pose, palette) {
        if (use.hits.length) return;
        const user = use.f,
          root = kit.body(user).add(vec3(0, pose.H * 0.25, 0)),
          grow = Math.min(1, use.age / 8),
          sway = Math.sin(kit.frame * 0.5) * 0.2;
        for (const sign of [1, -1]) {
          const tip = root
              .clone()
              .addScaledVector(pose.side, sign * pose.H * 0.9 * grow)
              .addScaledVector(pose.toT, -pose.R * 0.8)
              .add(vec3(0, pose.H * (0.75 + sway) * grow, 0)),
            face = pose.side.clone().multiplyScalar(sign).add(Y_AXIS).normalize();
          (kit.blade(root, tip, pose.H * 0.5 * grow, LEAF[0], [36, 90, 20], 0.85 * grow, {
            add: false,
            hot: 0,
            face: face,
            scroll: 0,
          }),
            kit.blade(root, tip.clone().add(vec3(0, 4, 0)), pose.H * 0.7 * grow, palette[1], palette[0], 0.4 * grow, {
              face: face,
              hot: 0.2,
              scroll: 2,
              erode: 0.3,
            }));
        }
      },
    }),
    // A poison spike points from the fist at the target, dripping. Each hit is one stab of cones with a poison splash: drops flung out,
    // bubbles and a poison pool.
    'Poison Jab': blow({
      type: 'poison',
      kind: 'stab',
      at: 'fist',
      size: 1.1,
    }),
    // A flaming orb at the lead foot. Each hit is a kick: a swing arc at the target, the orb arcing in from the foot, the hit and a ring
    // passing through, and a fire splash: a blaze, flames ringing the target's feet, rising sparks, a scorch mark and smoke.
    'Blaze Kick': blow({
      type: 'fire',
      kind: 'kick',
      size: 1.15,
      reach: 1.1,
    }),
    // A glowing sword rises from the user's crown, growing over 8 frames, until the first hit. Each hit is a heavy swing from the crown: a
    // blue arc carrying a sword, a plain orb swinging in, the hit, a solid flash and a ground wave, scorch cracks, rings pushing out
    // through the target and wisps rising, and a pillar of blue light 3.4 × the target's height with a ring near its top, a glow on the
    // ground and a glowing crack running on past the target.
    'Sacred Sword': blow({
      colors: SACRED_SWORD_COLORS,
      el: 'aura',
      kind: 'swing',
      size: 1.4,
      reach: 1.15,
      heavy: true,
      life: 22,
      // Blows start at the crown, where the sword is held.
      src: (kit, user) => kit.crown(user),
      held(use, kit, pose, palette) {
        if (use.hits.length) return;
        const base = kit.crown(use.f).add(vec3(0, 2, 0)),
          length = Math.max(34, pose.H * 1.2) * Math.min(1, use.age / 8);
        (drawSword(kit, base, Y_AXIS, length, 5 * pose.sz, pose.a, palette, pose.toT.clone().negate()),
          kit.bloom(base.clone().addScaledVector(Y_AXIS, length * 0.5), length * 0.4, palette[0], 0.12 * pose.a));
      },
      tool(kit, tip, centre, progress, alpha) {
        const dir = tip.clone().sub(centre).normalize();
        drawSword(kit, centre.clone().addScaledVector(dir, 6), dir, tip.distanceTo(centre) * 1.05, 6, alpha, SACRED_SWORD_COLORS);
      },
      onHit(use, kit, hit, palette, point, dir, scale) {
        const target = hit.t,
          feet = kit.feet(target),
          height = kit.H(target),
          radius = target.radius || 12;
        (kit.spawn(26, (progress) => {
          const pillarHeight = height * 3.4 * easeOut(progress * 3);
          (kit.cone(vec3(feet.x, 0, feet.z), Y_AXIS, radius * 0.8, pillarHeight, palette[0], palette[3], 0.7 * (1 - progress) ** 1.3, {
            add: false,
            scroll: 4,
            erode: 0.25 + 0.6 * progress,
            hot: 0,
          }),
            kit.cone(
              vec3(feet.x, 0, feet.z),
              Y_AXIS,
              radius * 0.95,
              pillarHeight * 1.02,
              palette[1],
              palette[0],
              0.3 * (1 - progress) ** 1.3,
              {
                scroll: 4,
                erode: 0.35 + 0.5 * progress,
                hot: 0.15,
              },
            ),
            kit.cone(
              vec3(feet.x, 0, feet.z),
              Y_AXIS,
              radius * 0.25,
              pillarHeight * 1.05,
              palette[1],
              palette[0],
              0.35 * (1 - progress) ** 1.3,
              {
                scroll: 6,
                erode: 0.2 + 0.6 * progress,
                hot: 0.3,
              },
            ),
            kit.hoop(
              vec3(feet.x, pillarHeight * 0.8, feet.z),
              null,
              radius * (0.9 + 0.8 * progress),
              2.2,
              palette[1],
              palette[3],
              0.7 * (1 - progress),
              {
                hot: 0.3,
              },
            ));
        }),
          kit.spawn(40, (progress) => kit.glowPool(feet, radius * 2.4, palette[0], 0.2 * (1 - progress))),
          kit.spawn(40, (progress) =>
            kit.crack(
              vec3(feet.x, 0.8, feet.z),
              feet
                .clone()
                .addScaledVector(dir, 70 * scale)
                .setY(0.8),
              4 * scale,
              palette[1],
              palette[0],
              0.8 * (1 - progress),
              {
                add: true,
                head: easeOut(progress * 4) * 1.2,
                hot: 0.4,
                erode: 0.2 + 0.5 * progress,
              },
            ),
          ));
      },
    }),
    // A fighting orb at the hand. Each hit is a chop (a swing arc, the orb arcing in, scorch cracks, stars and dust) and a wall of 16 red
    // bricks in front of the target that splits down the middle 3 frames later: the two halves fly apart, up and back toward the user, fall
    // and fade.
    'Brick Break': blow({
      type: 'fighting',
      kind: 'chop',
      size: 1.15,
      onHit(use, kit, hit, palette, point, dir, scale) {
        const side = perp(dir),
          wallCentre = point.clone().addScaledVector(dir, -4),
          // (targetHeight is not used.)
          targetHeight = kit.H(hit.t),
          brickWidth = 8 * scale,
          brickHeight = 4.6 * scale;
        // The wall (four staggered rows of four bricks) stands for 3 frames; then its left and right halves part sideways, rise and
        // fall back (lowest at 1.5), move back toward the user and twist, and all of it fades over the last quarter.
        kit.spawn(34, (progress, age) => {
          const fade = progress > 0.75 ? (1 - progress) / 0.25 : 1,
            apart = age < 3 ? 0 : age - 3;
          for (let row = 0; row < 4; row++)
            for (let column = 0; column < 4; column++) {
              const half = column < 2 ? -1 : 1,
                across = (column - 1.5 + (row % 2 ? 0.5 : 0)) * brickWidth,
                up = (row - 1.5) * brickHeight * 1.05,
                brickPos = wallCentre
                  .clone()
                  .addScaledVector(side, across + half * apart * 1.4)
                  .add(vec3(0, up + apart * (1.2 - 0.06 * apart) * 1.2, 0))
                  .addScaledVector(dir, -apart * 0.6);
              (brickPos.y < 1.5 && (brickPos.y = 1.5),
                kit.rock(brickPos, [brickWidth * 0.48, brickHeight * 0.45, brickWidth * 0.3], BRICK[0], BRICK[1], fade, {
                  yaw: Math.atan2(-dir.z, dir.x) + half * apart * 0.08,
                  pitch: half * apart * 0.05,
                  seed: row * 0.3 + column * 0.1,
                }));
            }
        });
      },
    }),
    // A green horn grows from the user's brow toward the target over 10 frames, longer while charging, and stays after the hits. Each hit
    // is a heavy stab of green cones from the horn, a solid flash over the target and a ground wave, and petals and dust; on odd hit
    // numbers streaks also shoot up around the target and a big horn juts up beneath it for a single frame.
    Megahorn: blow({
      colors: BUG_COLORS,
      el: 'bug',
      kind: 'stab',
      size: 1.5,
      reach: 1.25,
      w: 6,
      heavy: true,
      // The same as no yaw: a single blow already goes straight at the target.
      yaw: () => 0,
      held(use, kit, pose, palette) {
        const hornDir = pose.toT
            .clone()
            .add(vec3(0, 0.25, 0))
            .normalize(),
          base = browPoint(kit, use.f),
          length = Math.min(44, Math.max(26, pose.H * 0.8)) * easeOut(use.age / 10) * (pose.going ? 1.2 : 1);
        drawHorn(kit, base, hornDir, length, palette, pose.a);
      },
      onHit(use, kit, hit, palette, point, dir, scale) {
        if (hit.n % 2 === 1) {
          const target = hit.t,
            feet = kit.feet(target);
          (kit.spawn(16, (progress, age) => {
            for (let i = 0; i < 7; i++) {
              const angle = kit.rnd(use.seed, i) * TAU,
                distance = (target.radius || 12) * (0.6 + 0.8 * kit.rnd(use.seed, i + 9));
              kit.streak(
                vec3(
                  feet.x + Math.cos(angle) * distance,
                  kit.H(target) * 0.3 + age * (5 + 3 * kit.rnd(use.seed, i + 20)),
                  feet.z + Math.sin(angle) * distance,
                ),
                Y_AXIS,
                16,
                1.6,
                palette[2],
                palette[0],
                0.8 * (1 - progress),
              );
            }
          }),
            // Drawn once, not in a spawn, so this big horn shows for a single frame.
            drawHorn(kit, feet.clone().add(vec3(0, -2, 0)), Y_AXIS, kit.H(target) * 1.5, palette, 1));
        }
      },
    }),
    // A shadow portal hangs in front of the user's fist, facing the target, with a ghost orb bobbing through it before the first hit. Each
    // hit is one punch with a ghost splash (dark smoke, a dark orb and ground wave, rising wisps), and a second portal opens above and to
    // the side of the hit, aimed at it, for 26 frames.
    'Shadow Punch': blow({
      colors: GHOST_COLORS,
      el: 'ghost',
      kind: 'fist',
      size: 1.15,
      held(use, kit, pose, palette) {
        const portalPos = fistPoint(kit, use.f, pose.toT).addScaledVector(pose.toT, 7 * pose.sz);
        (drawPortal(kit, portalPos, pose.toT.clone().negate(), 9 * pose.sz * pose.a, palette, pose.a, kit.frame * 0.12),
          use.hits.length ||
            drawElementOrb(
              kit,
              'ghost',
              portalPos.clone().addScaledVector(pose.toT, -6 + 5 * Math.sin(use.age * 0.5)),
              pose.r,
              palette,
              pose.fr,
              pose.a,
              use.seed,
            ));
      },
      onHit(use, kit, hit, palette, point, dir, scale) {
        const side = perp(dir),
          portalPos = point
            .clone()
            .addScaledVector(dir, -24 * scale)
            .addScaledVector(side, 20 * scale)
            .add(vec3(0, 12 * scale, 0)),
          axis = point.clone().sub(portalPos).normalize();
        kit.spawn(26, (progress, age) =>
          drawPortal(
            kit,
            portalPos,
            axis,
            11 * scale * (0.5 + 0.5 * easeOut(progress * 4)),
            palette,
            progress > 0.7 ? 1 - (progress - 0.7) / 0.3 : 1,
            age * 0.14,
          ),
        );
      },
    }),
    // A big fighting orb at the fist gathers a charge over 24 frames while a glow builds on the user (until it charges or hits). Each hit
    // is one heavy punch: crush rings and dust, a solid flash and a ground wave, a crater, stars and dust, and 2 frames later an explosion
    // with a full camera kick.
    'Dynamic Punch': blow({
      type: 'fighting',
      kind: 'fist',
      size: 1.45,
      r: 5.2,
      big: 1.3,
      heavy: true,
      crush: true,
      crater: true,
      camS: 1.3,
      gather: 24,
      wind(use, kit, pose, palette) {
        !use.hits.length &&
          !pose.going &&
          kit.rim(use.f, palette, 0.1 + 0.18 * Math.min(1, use.age / 24), {
            light: false,
          });
      },
      onHit(use, kit, hit, palette, point, dir, scale) {
        after(kit, 2, () => {
          (explosion(kit, point, scale, hitPalette(palette)), kit.cam(1));
        });
      },
    }),
    // A water orb with drops circling at the user's tail. Each hit is a tail swing: a solid blue arc, a plain orb swinging in, the hit,
    // scorch cracks and a water splash (drops, spray, a pool, ground waves); 2 frames later a big solid blue arc sweeps over the target
    // like a wave, and 6 frames later water rains down on it with spray and a camera kick.
    'Aqua Tail': blow({
      colors: WATER_COLORS,
      el: 'water',
      kind: 'swing',
      size: 1.25,
      reach: 1.25,
      r: 3.6,
      solid: [
        [60, 130, 230],
        [16, 50, 150],
      ],
      roll: Math.PI * 0.85,
      life: 26,
      onHit(use, kit, hit, palette, point, dir, scale) {
        const target = hit.t,
          height = kit.H(target),
          faceQuat = show(dir),
          feet = kit.feet(target);
        (after(kit, 2, () =>
          swingArc(
            kit,
            feet
              .clone()
              .add(vec3(0, height * 0.55, 0))
              .addScaledVector(dir, -height * 0.15),
            roll(faceQuat, Math.PI * 1.05),
            height * 1.15 * Math.min(1.4, scale),
            palette,
            {
              life: 28,
              solid: [
                [44, 110, 220],
                [12, 40, 130],
              ],
            },
          ),
        ),
          after(kit, 6, () => {
            (kit.spawn(30, (progress, age, seed) => {
              for (let i = 0; i < 14; i++) {
                const angle = kit.rnd(seed, i) * TAU,
                  distance = (target.radius || 12) * (0.3 + 1.2 * kit.rnd(seed, i + 20)),
                  y = height * (1.3 + 0.6 * kit.rnd(seed, i + 40)) - age * age * 0.12 - age * 1.5;
                y < 0 ||
                  kit.part(
                    'drop',
                    vec3(feet.x + Math.cos(angle) * distance, y, feet.z + Math.sin(angle) * distance),
                    2.6 * scale,
                    SPRAY[0],
                    palette[0],
                    1 - progress * progress,
                    {
                      add: false,
                      rot: Math.PI,
                    },
                  );
              }
            }),
              kit.billow(vec3(feet.x, 4, feet.z), 6, 9 * scale, SPRAY[0], SPRAY[1], 40, (target.radius || 12) * 1.3, 0.5, 0.8),
              kit.cam(0.4));
          }));
      },
    }),
    // A fighting orb at the lead foot. Each hit is a heavy stomp: a swing arc, the orb arcing in from the foot, the hit, crush rings and
    // dust, a solid flash and a ground wave, and stars and dust. On a miss the user crashes 4 frames later: dust and rubble at its feet, a
    // red ring and red sparks on its body and dizzy stars over its head.
    'High Jump Kick': blow({
      type: 'fighting',
      kind: 'stomp',
      size: 1.4,
      reach: 1.15,
      heavy: true,
      crush: true,
      at: 'foot',
      miss: crashLanding,
    }),
    // A wooden hammer is held up from the user's raised hand (or its crown), bobbing, until the first hit. Each hit is a heavy swing from
    // there: an arc carrying the hammer, a plain orb, the hit, scorch cracks, crush rings and dust, a solid flash and a ground wave, and
    // wood chips, leaves and dust.
    'Wood Hammer': blow({
      colors: WOOD_HAMMER_COLORS,
      el: 'wood',
      kind: 'swing',
      size: 1.4,
      heavy: true,
      crush: true,
      life: 20,
      // Blows start where the hammer is held: the raised hand, else the crown (dir is not read).
      src: (kit, user, dir) => (hasHighHand(kit, user) ? kit.hand(user) : kit.crown(user)),
      held(use, kit, pose) {
        if (use.hits.length) return;
        const grip = hasHighHand(kit, use.f) ? kit.hand(use.f) : kit.crown(use.f),
          top = grip
            .clone()
            .add(vec3(0, Math.max(22, pose.H * 0.75), 0))
            .addScaledVector(pose.toT, -pose.R * 0.4 + Math.sin(use.age * 0.3) * 3);
        drawHammer(kit, grip, top, pose.a, pose.sz);
      },
      tool(kit, tip, centre, progress, alpha) {
        drawHammer(kit, centre.clone().lerp(tip, 0.2), tip, alpha, 1.3);
      },
    }),
    // A dark orb shedding smoke at the hand. Each hit is a heavy chop: an arc carrying a dark solid blade, a plain orb arcing in, the hit,
    // a solid flash and a ground wave, scorch cracks and a dark splash.
    'Kowtow Cleave': blow({
      colors: DARK_COLORS,
      el: 'dark',
      kind: 'chop',
      size: 1.3,
      reach: 1.15,
      heavy: true,
      tool(kit, tip, centre, progress, alpha) {
        const dir = tip.clone().sub(centre).normalize();
        kit.blade(centre.clone().lerp(tip, 0.25), tip.clone().addScaledVector(dir, 6), 6, [60, 50, 70], [20, 14, 26], alpha, {
          add: false,
          hot: 0,
          scroll: 0,
        });
      },
    }),
    // A big fighting orb at the hand. Each hit is a heavy chop: a swing arc, the orb arcing in, the hit, scorch cracks, crush rings and
    // dust, a solid flash and a ground wave, a crater, and stars and dust.
    'Hammer Arm': blow({
      type: 'fighting',
      kind: 'chop',
      size: 1.35,
      r: 5.4,
      big: 1.25,
      heavy: true,
      crater: true,
      crush: true,
    }),
    // A flaming orb at the fist. Each hit is one punch with a fire splash: a blaze, flames ringing the target's feet, rising sparks, a
    // scorch mark and smoke.
    'Fire Punch': blow({
      type: 'fire',
      kind: 'fist',
      size: 1.1,
    }),
    // Fighting orbs pump in both fists before the first hit. Each hit is a flurry of three blows, 5 frames apart (punch, punch, chop), with
    // speed lines closing in on the target and one extra small fist with each punch; the last blow is big: crush rings and dust, a solid
    // flash and a ground wave, a crater, and stars and dust. A follow-up hit within 14 frames plays two blows.
    Superpower: blow({
      type: 'fighting',
      seq: ['fist', 'fist', 'chop'],
      nq: 2,
      gap: 5,
      pump: true,
      size: 1.2,
      crater: true,
      crush: true,
      barrage: 1,
      rush: true,
    }),
    // A steel knob orb with gold glints at the fist. Each hit is one quick jab along a fading line with rings, then a steel splash: sparks
    // thrown back, rings, shards and slate chips.
    'Bullet Punch': blow({
      colors: STEEL_COLORS,
      impC: STEEL_HIT_COLORS,
      el: 'steel',
      kind: 'fist',
      size: 1.15,
      r: 5,
      quick: true,
    }),
    // A fighting orb at the lead foot. Each hit is a kick (a swing arc, the orb arcing in, the hit and a ring passing through, stars and
    // dust), mirrored on every other hit.
    'Double Kick': blow({
      type: 'fighting',
      kind: 'kick',
      size: 0.95,
      side: (hit) => (hit.n % 2 ? -1 : 1),
    }),
    // A dark orb shedding smoke at the hand. Each hit is a heavy chop aimed high (lift 0.22): a solid purple arc, the dark orb arcing
    // in, the hit, a solid flash and a ground wave, scorch cracks and a dark splash; a dark slash mark opens across the target's throat
    // and fades over 40 frames while dark puffs swirl at its mouth.
    'Throat Chop': blow({
      colors: DARK_COLORS,
      el: 'dark',
      kind: 'chop',
      roll: Math.PI * 0.62,
      size: 1.35,
      reach: 1.3,
      lift: 0.22,
      heavy: true,
      camS: 0.7,
      solid: [
        [88, 46, 124],
        [22, 10, 34],
      ],
      onHit(use, kit, hit, palette, point, dir, scale) {
        const target = hit.t,
          side = perp(dir),
          towardCam = kit.toCam(point);
        (kit.spawn(40, (progress) => {
          const throat = kit.mouth(target).lerp(kit.body(target), 0.45),
            fade = progress < 0.1 ? progress / 0.1 : (1 - progress) ** 1.3,
            halfLength = (target.radius || 12) * 1.4 * scale * easeOut(Math.min(1, progress * 5)),
            from = throat
              .clone()
              .addScaledVector(side, -halfLength)
              .add(vec3(0, 3 * scale, 0)),
            to = throat
              .clone()
              .addScaledVector(side, halfLength)
              .add(vec3(0, -3 * scale, 0));
          (kit.blade(from, to, 5 * scale, palette[3], DARK_SMOKE[1], 0.9 * fade, {
            add: false,
            hot: 0,
            face: towardCam,
            scroll: 0,
          }),
            kit.blade(from, to, 8 * scale, palette[1], palette[0], 0.45 * fade, {
              face: towardCam,
              hot: 0.2,
              scroll: 2,
              erode: 0.3,
            }));
        }),
          kit.spawn(44, (progress, age) => {
            const mouth = kit.mouth(target);
            for (let i = 0; i < 3; i++)
              kit.puff(
                mouth.clone().add(vec3(Math.cos(age * 0.2 + i * 2.1) * 4, 2 + i * 2, Math.sin(age * 0.2 + i * 2.1) * 4)),
                4 * scale,
                DARK_SMOKE[0],
                DARK_SMOKE[1],
                0.55 * (1 - progress),
                0.3 + 0.5 * progress,
                i + age * 0.05,
              );
          }));
      },
    }),
    // An icy orb at the lead foot. While the user charges, and after its first hit, three flat ice arcs spin around its body at three
    // heights, turning opposite ways. Each hit is a kick, mirrored on every other hit and bigger with each hit number, with an ice splash.
    'Triple Axel': blow({
      colors: ICE_COLORS,
      el: 'ice',
      kind: 'kick',
      size: 0.95,
      build: 0.18,
      side: (hit) => (hit.n % 2 ? -1 : 1),
      wind(use, kit, pose, palette) {
        if (!pose.going && !use.hits.length) return;
        const body = kit.body(use.f);
        for (let i = 0; i < 3; i++)
          kit.slash(
            vec3(body.x, body.y - pose.H * 0.3 + i * pose.H * 0.3, body.z),
            roll(new THREE.Quaternion().setFromAxisAngle(X_AXIS, Math.PI / 2), kit.frame * 0.6 * (i % 2 ? 1 : -1) + i),
            Math.max(14, pose.R * 1.4),
            i % 2 ? palette[2] : palette[1],
            palette[0],
            0.6 * pose.a,
            {
              head: 0.8,
              tail: 0.05,
              hot: 0.2,
              scroll: 3,
            },
          );
      },
    }),
    // A green spike points from the fist at the target. Each hit is one stab of green cones, then petals and dust.
    Lunge: blow({
      colors: BUG_COLORS,
      el: 'bug',
      kind: 'stab',
      size: 1.15,
      at: 'fist',
    }),
    // A water orb at the hand. Each hit is a heavy chop: a solid red arc, the water orb arcing in, the hit, scorch cracks, crush rings and
    // dust, a solid flash and a ground wave, a crater and a water splash.
    Crabhammer: blow({
      colors: WATER_COLORS,
      el: 'water',
      kind: 'chop',
      size: 1.35,
      reach: 1.1,
      solid: [
        [230, 90, 60],
        [120, 30, 20],
      ],
      heavy: true,
      crater: true,
      crush: true,
    }),
    // A tan orb at the fist with three gold stars circling it until the first hit. Each hit is one punch with stars and dust; then for 40
    // frames two wobbling rings (gold and pink) and three gold stars circle above the target's head.
    'Dizzy Punch': blow({
      type: 'normal',
      kind: 'fist',
      size: 1.1,
      wind(use, kit, pose, palette) {
        if (!use.hits.length)
          for (let i = 0; i < 3; i++) {
            const angle = kit.frame * 0.35 + i * 2.094,
              starPos = pose.p
                .clone()
                .add(vec3(Math.cos(angle) * pose.r * 2, Math.sin(angle * 2) * pose.r * 0.6 + pose.r * 0.4, Math.sin(angle) * pose.r * 2));
            kit.part('star', starPos, 3.2, GOLD_COLORS[0], GOLD_COLORS[3], 0.95 * pose.a, {
              add: false,
              rot: kit.frame * 0.2 + i,
            });
          }
      },
      onHit(use, kit, hit, palette, point, dir, scale) {
        const target = hit.t;
        kit.spawn(40, (progress, age) => {
          const centre = kit.head(target).add(vec3(0, 5, 0)),
            fade = progress < 0.1 ? progress / 0.1 : (1 - progress) ** 1.1;
          for (let i = 0; i < 2; i++)
            kit.hoop(
              centre.clone().add(vec3(0, i * 5 * scale, 0)),
              vec3(Math.sin(age * 0.3 + i * 2) * 0.7, 1, Math.cos(age * 0.3 + i * 2) * 0.7).normalize(),
              (14 + 7 * i) * scale * (0.6 + 0.4 * easeOut(progress * 3)),
              2.8 * scale,
              i ? TONGUE[0] : GOLD_COLORS[0],
              i ? TONGUE[1] : GOLD_COLORS[3],
              0.85 * fade,
              {
                add: false,
                hot: 0,
                scroll: 2,
              },
            );
          for (let i = 0; i < 3; i++) {
            const angle = age * 0.3 + i * 2.094;
            kit.part(
              'star',
              centre.clone().add(vec3(Math.cos(angle) * 12 * scale, 2 + Math.sin(angle * 2) * 2, Math.sin(angle) * 12 * scale)),
              3.4 * scale,
              GOLD_COLORS[0],
              GOLD_COLORS[3],
              fade,
              {
                add: false,
                rot: age * 0.2 + i,
              },
            );
          }
        });
      },
    }),
    // A fighting orb with rock chunks circling at the fist. Each hit is one punch, a crater, rubble and a big dust billow.
    'Rock Smash': blow({
      type: 'fighting',
      el: 'rock',
      kind: 'fist',
      size: 1.3,
      r: 5,
      crater: true,
    }),
    // A big fighting orb at the fist gathers a charge over 40 frames while a glow builds on the user, a glow spreads at its feet and
    // pebbles lift off the ground (until it charges or hits). Each hit is one heavy punch: crush rings and dust, a solid flash and a ground
    // wave, a crater, stars and dust, and a star-shaped burst in the fighting colours and white.
    'Focus Punch': blow({
      type: 'fighting',
      kind: 'fist',
      size: 1.6,
      r: 5.6,
      big: 1.4,
      heavy: true,
      gather: 40,
      crater: true,
      crush: true,
      camS: 1.4,
      wind(use, kit, pose, palette) {
        if (use.hits.length || pose.going) return;
        const charge = Math.min(1, use.age / 40),
          feet = kit.feet(use.f).setY(0.8);
        (kit.rim(use.f, palette, 0.1 + 0.25 * charge, {
          light: false,
        }),
          kit.glowPool(feet, pose.R * (1.6 + charge), palette[0], 0.2 * charge),
          use.age % 3 === 0 &&
            kit.debris(
              vec3(feet.x + kit.srnd(use.age, 1) * pose.R * 2, 1, feet.z + kit.srnd(use.age, 2) * pose.R * 2),
              1,
              0.4,
              RUBBLE[0],
              RUBBLE[1],
              20,
              {
                size: 1.4,
                up: 2.2 * charge,
                grav: 0.05,
              },
            ));
      },
      onHit(use, kit, hit, palette, point, dir, scale) {
        starBurst(kit, point, scale * 0.8, dimHot(palette), [palette[1], palette[2], WHITE, palette[0]], 12);
      },
    }),
    // A fighting orb at the fist. Each hit is a heavy uppercut: a low arc, the orb flying up, a pillar of light and rings rising, the hit
    // thrown upward with a flare above the target, a solid flash and a ground wave, a crater, and stars and dust.
    'Seismic Toss': blow({
      type: 'fighting',
      kind: 'up',
      size: 1.3,
      heavy: true,
      crater: true,
    }),
    // A small tan spike points from the user's brow at the target. Each hit is a small stab of cones, turned −0.35, 0 or 0.35 radians by
    // hit number, with stars and dust.
    'Fury Attack': blow({
      type: 'normal',
      kind: 'stab',
      size: 0.8,
      w: 3.6,
      yaw: (hit) => ((hit.n % 3) - 1) * 0.35,
    }),
    // A tan horn grows from the user's brow toward the target over 10 frames and stays. Each hit is a heavy stab of cones from it, a solid
    // flash over the target and a ground wave, and stars and dust.
    'Horn Attack': blow({
      type: 'normal',
      kind: 'stab',
      size: 1.25,
      w: 5.2,
      heavy: true,
      camS: 0.6,
      held(use, kit, pose, palette) {
        const hornDir = pose.toT
            .clone()
            .add(vec3(0, 0.25, 0))
            .normalize(),
          base = browPoint(kit, use.f),
          length = Math.max(20, pose.H * 0.6) * easeOut(use.age / 10);
        drawHorn(kit, base, hornDir, length, palette, pose.a);
      },
    }),
    // A ghost orb dripping pink at the mouth. Each hit: a pink tongue reaches out of the mouth, wags, licks up the target and draws back; a
    // quiet hit, a pink burst, pink drops and wisps; and a pink lick mark sweeps up the target, dripping, and fades over 44 frames.
    Lick: blow({
      colors: GHOST_COLORS,
      el: 'lick',
      kind: 'tongue',
      at: 'mouth',
      size: 0.95,
      r: 2.6,
      onHit(use, kit, hit, palette, point, dir, scale) {
        const target = hit.t,
          height = kit.H(target),
          towardCam = kit.toCam(point);
        kit.spawn(44, (progress) => {
          const fade = (1 - progress) ** 1.2,
            base = point
              .clone()
              .add(vec3(0, -height * 0.25, 0))
              .addScaledVector(towardCam, 3),
            tip = base.clone().add(vec3(0, height * 0.62 * easeOut(Math.min(1, progress * 4)), 0));
          (kit.blade(base, tip, 8 * scale, TONGUE[0], TONGUE[1], 0.75 * fade, {
            add: false,
            face: towardCam,
            hot: 0,
            scroll: 0,
            erode: 0.15 + 0.6 * progress,
          }),
            kit.blade(base, tip, 11 * scale, palette[1], palette[0], 0.3 * fade, {
              face: towardCam,
              hot: 0.1,
              scroll: 1,
              erode: 0.3 + 0.5 * progress,
            }),
            progress < 0.6 &&
              kit.frame % 3 === 0 &&
              kit.part('drop', tip.clone().addScaledVector(perp(dir), kit.srnd(kit.frame, 3) * 5), 2.4 * scale, TONGUE[0], TONGUE[1], 0.9, {
                add: false,
                rot: Math.PI,
              }));
        });
      },
    }),
    // A blue orb with wisps rising at the fist. Each hit is a palm strike (a little bigger hit than a punch), then rings push out through
    // the target and wisps rise.
    'Force Palm': blow({
      colors: FORCE_PALM_COLORS,
      el: 'aura',
      kind: 'palm',
      size: 1.15,
    }),
    // A tan orb with rock chunks circling at the hand. Each hit is a chop with scorch cracks, a crater, rubble and a big dust billow.
    'Rock Climb': blow({
      colors: ROCK_CLIMB_COLORS,
      el: 'rock',
      kind: 'chop',
      size: 1.2,
      crater: true,
    }),
    // A fighting orb at the hand. Each hit is a chop: a solid orange arc, the orb arcing in, the hit, scorch cracks, and stars and dust.
    'Karate Chop': blow({
      type: 'fighting',
      kind: 'chop',
      size: 1.25,
      reach: 1.15,
      solid: [
        [214, 86, 36],
        [110, 34, 12],
      ],
      // camS changes nothing here: only heavy single blows shake the camera, and Karate Chop is not heavy.
      camS: 0.5,
    }),
  };
export { CUSTOM, blow };
