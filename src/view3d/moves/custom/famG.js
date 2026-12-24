// Custom 3D moves, family G: 41 moves that fall from the sky, burst out of the ground, whirl round a fighter, roll in a wave,
// blast out of the user, or fly to the target and work where they land. The moves: Thunder, Draco Meteor, Eruption, Rock Slide,
// Avalanche, Icicle Crash, Water Spout, Future Sight, Poltergeist, Dig, Earth Power, Mystical Fire, Drum Beating, Frenzy Plant,
// Magnitude, Hurricane, Heat Wave, Fire Spin, Fiery Dance, Petal Blizzard, Petal Dance, Whirlpool, Surf, Muddy Water, Explosion,
// Self-Destruct, Discharge, Night Daze, Sludge Wave, Boomburst, Dazzling Gleam, Lava Plume, Hypnosis, Toxic, Will-O-Wisp,
// Thunder Wave, Leech Seed, Confuse Ray, Pain Split, Spikes and Toxic Spikes.
// Who uses it: moves/table.js merges CUSTOM into both MOVES3D and MOVES3D_V2 (after custom/v2.js, v2b.js and famA–famF, before
// rend.js), and no file merged later defines these moves again, so all 41 defs are the ones moves/index.js plays in the game.
// Magnitude reuses Earthquake from custom/v2b.js. famH.js is the only other importer: it builds moves with sky, erupt, storm and
// nova. The other exports (ifTook, sent, took and wave) are imported by no file.
// The def builders: sky (bodies falling on the target), erupt (a burst out of the ground under the target), storm (a whirling
// column on a fighter, which can follow the 2D shapes), wave (a wave rolling from the user to the target), nova (a charge on the
// user, then a blast round it), sent (a shot flying to the target that does its work where it lands; Will-O-Wisp, Toxic, Leech
// Seed, Confuse Ray and spikes for Spikes and Toxic Spikes are built on it). Thunder, Thunder Wave, Hypnosis, Pain Split, Future
// Sight and Poltergeist are single defs.
// State kept on use.data, besides the plain fields described at each def: launchFromPart keeps an object (__leave) of shots
// leaving a fighter's part, and storm keeps a Map (v0) from each 2D shape's visual to the ground point where its foot was first
// seen, so the column only follows shapes for good once one of them has really moved.
// Local helpers: axes and colours (X_AXIS, Y_AXIS, DOWN, TAU, WHITE, paletteFor, yAxisTo, FULL_SWEEP, the colour constants SMOKE
// to GRASS_COLORS, and per-move palettes), drawing (drawRing, drawFlatRing, glowPool, drawDecal, solidTube, drawHoop, jaggedRing,
// drawBit, throwBits), small helpers (endProgress, isGlowing, shake, hitWeight, letGoNow, projectileFront, hasNewStatus,
// onNewStatus, waterColors), points on fighters (hasHighHand, nearerAnchor, fromOf, launchFromPart), effects (throwShards,
// splashDrops, crater, sleepZs, dizzyStars, burnFlames, poisonBubbles, leechVines, futureStrike), the storm cloud and lightning
// (cloudCentre, drawStormCloud, drawRain, lightningStrike, thunderStrike), the builders' parts (callToSky, rockSlideCall,
// eruptionCall, waterSpoutCall, drawHangingLoad, drawFallingBody, landBody, dropBody, drawBlobRocks; digWind, growRoots, eruptAt,
// mysticalFireWind, drumBeatingWind; waveRing, waveWall; novaCharge, mushroomCloud, soundBlast, novaBurst, sludgeRing; fakeFlight)
// and the shots of sent (drawWisp, drawToxicBlob, drawSeed, drawCaltrop, drawConfuseOrb). Not used: POISON_COLORS.
// Each move is a set of hooks (see moves/index.js: use is the move in progress, with user f, target t, data, seed, age, live,
// hits, blobs and parts from track). A palette is [main, light, hot (near white), dark], like the kit's TYPE palettes; a colour
// pair is [colorA, colorB] for one kit drawing.

import * as THREE from '/vendor/three/three.bundle.js';
import { V as vec3, pal as paletteOf, clamp01, ease, easeOut, mixc as mixColor } from '/view3d/moves/kit.js';
import { aim, show, perp, after } from '/view3d/moves/arch.js';
import { sizeOf, gather, zig } from '/view3d/moves/custom/v2.js';
import { CUSTOM as v2bMoves } from '/view3d/moves/custom/v2b.js';
// The x and y axes, straight down, a full turn (radians) and white.
const X_AXIS = new THREE.Vector3(1, 0, 0),
  Y_AXIS = new THREE.Vector3(0, 1, 0),
  DOWN = new THREE.Vector3(0, -1, 0),
  TAU = Math.PI * 2,
  WHITE = [255, 255, 255],
  // The palette of a builder's def: opts.colors, else the palette of opts.type, else of the move's own type (as in arch.js).
  paletteFor = (opts, use) => opts.colors || paletteOf(opts.type || use.move?.type),
  // The rotation that turns +y to dir (a unit vector).
  yAxisTo = (dir) => new THREE.Quaternion().setFromUnitVectors(Y_AXIS, dir),
  // Mesh head and tail options that show the whole shape, none of it swept away.
  FULL_SWEEP = {
    head: 9,
    tail: -9,
  },
  /**
   * A flat ring (the kit's 'ring' mesh) of radius around pos, square to axis. Additive unless opts.add is false; opts: scroll (0.8),
   * tileU (1), seed, hot (0.4), erode. Not drawn at radius 0.3 or less, or alpha 0.01 or less. The same as drawRing in famE.js.
   */
  drawRing = (kit, pos, axis, radius, colorA, colorB, alpha, opts = {}) => {
    radius > 0.3 &&
      alpha > 0.01 &&
      kit.shape('ring', pos, [radius, 1, radius], yAxisTo(axis), colorA, colorB, alpha, {
        add: opts.add !== false,
        mode: 0,
        ...FULL_SWEEP,
        scroll: opts.scroll ?? 0.8,
        tileU: opts.tileU ?? 1,
        tileV: 1,
        seed: opts.seed ?? 0,
        hot: opts.hot ?? 0.4,
        erode: opts.erode ?? 0,
      });
  },
  // A level ring (the 'ring' mesh unturned) of radius around pos, as on the ground. Additive unless opts.add is false; opts: scroll
  // (0.3), seed, hot (0.9), erode. Same skip rules as drawRing. famE.js drawFlatRing has drawRing's defaults (scroll 0.8, hot 0.4).
  drawFlatRing = (kit, pos, radius, colorA, colorB, alpha, opts = {}) => {
    radius > 0.3 &&
      alpha > 0.01 &&
      kit.shape('ring', pos, [radius, 1, radius], null, colorA, colorB, alpha, {
        add: opts.add !== false,
        mode: 0,
        ...FULL_SWEEP,
        scroll: opts.scroll ?? 0.3,
        tileU: 1,
        tileV: 1,
        seed: opts.seed ?? 0,
        hot: opts.hot ?? 0.9,
        erode: opts.erode ?? 0,
      });
  },
  // How far the fade-out after the move's end has gone: 0 while the move is live, then 1 after frames frames. As in b.js, c.js,
  // e.js and f.js, which give frames a default.
  endProgress = (use, kit, frames) => (use.live ? 0 : (kit.frame - use.ended) / frames),
  // The default hideParticles filter: the 2D glow particles, and any glowing particle that is additive. The same as in famA.js.
  isGlowing = (particle) => particle.shape === 'glow' || (!!particle.glow && particle.add !== false),
  // Shakes the camera (kit.cam, if there is one). kit.cam takes only the power; pos is passed but not used. The same as in famE.js.
  shake = (kit, power, pos) => {
    try {
      kit.cam?.(power, pos);
    } catch {}
  },
  // How heavy a hit looks (kit.weight, kept within 0–1), or 0.5 without a hit, without kit.weight or if it fails.
  hitWeight = (kit, hit) => {
    try {
      return hit ? clamp01(kit.weight?.(hit) ?? 0.5) : 0.5;
    } catch {
      return 0.5;
    }
  },
  // A soft glow on the ground under pos (kit.glowPool), alpha capped at 0.3; skipped at alpha 0.01 or less. The same as in famE.js.
  glowPool = (kit, pos, radius, color, alpha) => {
    alpha > 0.01 && kit.glowPool?.(pos, radius, color, Math.min(0.3, alpha));
  },
  // A decal of cell (cracks, splat, soft…) lying at pos (kit.decal); skipped at alpha 0.01 or less or radius 0.5 or less. famE.js
  // drawDecal has no radius test.
  drawDecal = (kit, pos, radius, cell, colorA, colorB, alpha, opts) => {
    alpha > 0.01 && radius > 0.5 && kit.decal?.(pos, radius, cell, colorA, colorB, alpha, opts);
  },
  /**
   * A solid (mode 4, not additive) tube mesh from from to to, radius thick; skipped under 0.3 long or at alpha 0.01 or less. opts:
   * tileU (one tile per 20 units, at least 0.5), seed, erode. Like famD.js solidTube, which has none of these options.
   */
  solidTube = (kit, from, to, radius, colorA, colorB, alpha, opts = {}) => {
    const span = to.clone().sub(from),
      length = span.length();
    length < 0.3 ||
      alpha <= 0.01 ||
      (span.multiplyScalar(1 / length),
      kit.shape('tube', from, [length, radius, radius], new THREE.Quaternion().setFromUnitVectors(X_AXIS, span), colorA, colorB, alpha, {
        add: false,
        mode: 4,
        head: 1.2,
        tail: -0.3,
        scroll: 0,
        tileU: opts.tileU ?? Math.max(0.5, length / 20),
        tileV: 1,
        seed: opts.seed ?? 0,
        hot: 0,
        erode: opts.erode ?? 0,
      }));
  };
// Whether the fighter has a hand anchor (the right one, else the left) more than 0.3 of its height above its feet, and a foot anchor
// (footL or footR). The same as in famE.js.
function hasHighHand(kit, fighter) {
  const hand = kit.at(fighter, 'handR') || kit.at(fighter, 'handL');
  return !hand || !(kit.at(fighter, 'footL') || kit.at(fighter, 'footR'))
    ? false
    : hand.y - Math.max(0, fighter.z || 0) > kit.H(fighter) * 0.3;
}
// Of two anchor names, the one whose point is nearer the fighter's opponent (with no opponent, nearer a point 50 ahead of it). When
// the model lacks one of them, the other name (nameB when it lacks both). The same as in famE.js.
function nearerAnchor(kit, fighter, nameA, nameB) {
  const pointA = kit.at(fighter, nameA, vec3()),
    pointB = kit.at(fighter, nameB, vec3());
  if (!pointA || !pointB) return pointA ? nameA : nameB;
  const opponent = fighter.opp,
    targetX = opponent ? opponent.x : fighter.x + Math.cos(fighter.ang) * 50,
    targetZ = opponent ? opponent.y : fighter.y + Math.sin(fighter.ang) * 50;
  return Math.hypot(pointA.x - targetX, pointA.z - targetZ) <= Math.hypot(pointB.x - targetX, pointB.z - targetZ) ? nameA : nameB;
}
/**
 * The point a move starts from on the fighter, named by part (the defs' opts.from), into out: face, brow (0.4 of the way from the
 * face to the crown), sky (0.7 of that way and 4 higher), crown, chest, body; hand or handFace (the hand nearer the opponent when
 * the fighter holds one high, see hasHighHand, else the mouth or face); ghostHand (that hand, else the nearer wing, else the face);
 * wing (the wing nearer the opponent), wingL or wingR (that wing, else the other one; the mouth without wings); anything else the
 * mouth. famE.js fromOf has handChest in place of sky and ghostHand.
 */
function fromOf(kit, fighter, part = 'mouth', out = vec3()) {
  switch (part) {
    case 'face':
      return kit.head(fighter, out);
    case 'brow': {
      const crown = kit.crown(fighter, vec3());
      return kit.head(fighter, out).lerp(crown, 0.4);
    }
    case 'sky': {
      const crown = kit.crown(fighter, vec3());
      return kit
        .head(fighter, out)
        .lerp(crown, 0.7)
        .add(vec3(0, 4, 0));
    }
    case 'crown':
      return kit.crown(fighter, out);
    case 'chest':
      return kit.chest(fighter, out);
    case 'body':
      return kit.body(fighter, out);
    case 'hand':
      return hasHighHand(kit, fighter) ? kit.hand(fighter, void 0, out) : kit.mouth(fighter, out);
    case 'handFace':
      return hasHighHand(kit, fighter) ? kit.hand(fighter, void 0, out) : kit.head(fighter, out);
    case 'ghostHand':
      return hasHighHand(kit, fighter)
        ? kit.hand(fighter, void 0, out)
        : kit.at(fighter, 'wingR') || kit.at(fighter, 'wingL')
          ? fromOf(kit, fighter, 'wing', out)
          : kit.head(fighter, out);
    case 'wing':
    case 'wingL':
    case 'wingR': {
      const wingName = part === 'wing' ? nearerAnchor(kit, fighter, 'wingR', 'wingL') : part,
        anchor = kit.at(fighter, wingName, vec3()) || kit.at(fighter, wingName === 'wingR' ? 'wingL' : 'wingR', vec3());
      return anchor ? out.copy(anchor) : kit.mouth(fighter, out);
    }
    default:
      return kit.mouth(fighter, out);
  }
}
/**
 * A copy of pos that starts at the user's part (fromOf) and eases to pos over frames (14): like kit.launch, but the part goes through
 * fromOf, so 'brow' or 'ghostHand' work too. The offset of the first call for each key is kept in use.data.__leave (an object keyed
 * by key, holding the offset and the start frame). famD.js launchFromPart does the same job through kit.launch.
 */
function launchFromPart(use, kit, key, pos, part, frames = 14) {
  const launches = (use.data.__leave ||= {});
  let entry = launches[key];
  entry ||
    (entry = launches[key] =
      {
        off: fromOf(kit, use.f, part).sub(pos),
        t0: kit.frame,
      });
  const remaining = 1 - Math.min(1, (kit.frame - entry.t0) / frames),
    blend = remaining * remaining * (3 - 2 * remaining);
  return blend > 0.001 ? pos.clone().addScaledVector(entry.off, blend) : pos.clone();
}
// Colour pairs [light, dark]: grey smoke (as famD.js SMOKE), pale dust (as v2b.js DUST), near black scorch marks; EARTH_ROCK, STONE
// and DARK_ROCK for rocks and debris (brown earth, tan stone, dark volcanic rock); ICE_ROCK and SNOW (as in famE.js) and SNOW_PACK
// for ice and snow; ROOT_BROWN for roots. GLOW_ORANGE and GLOW_RED are ember colours (as in v2b.js), FOAM the white of water foam.
// Palettes [main, light, hot, dark]: lava, the hit of the ice moves (ICE_HIT_COLORS), mud (Muddy Water) and the kit's ice,
// electric and grass palettes.
const SMOKE = [
    [96, 88, 90],
    [34, 30, 34],
  ],
  DUST = [
    [200, 172, 128],
    [112, 88, 60],
  ],
  SCORCH = [
    [52, 36, 24],
    [22, 15, 10],
  ],
  GLOW_ORANGE = [255, 178, 72],
  GLOW_RED = [214, 66, 14],
  FOAM = [240, 250, 255],
  EARTH_ROCK = [
    [166, 142, 112],
    [44, 34, 26],
  ],
  STONE = [
    [186, 164, 128],
    [70, 56, 40],
  ],
  DARK_ROCK = [
    [96, 76, 70],
    [30, 22, 20],
  ],
  LAVA_COLORS = [
    [255, 110, 30],
    [255, 186, 80],
    [255, 240, 190],
    [150, 30, 12],
  ],
  ICE_HIT_COLORS = [
    [80, 160, 236],
    [80, 160, 236],
    [170, 222, 255],
    [24, 64, 140],
  ],
  ICE_ROCK = [
    [206, 238, 255],
    [56, 132, 226],
  ],
  SNOW = [
    [246, 252, 255],
    [168, 214, 250],
  ],
  SNOW_PACK = [
    [236, 244, 252],
    [120, 150, 190],
  ],
  ICE_COLORS = paletteOf('ice'),
  ELECTRIC_COLORS = paletteOf('electric'),
  MUD_COLORS = [
    [124, 86, 46],
    [164, 122, 72],
    [220, 196, 150],
    [62, 40, 20],
  ],
  ROOT_BROWN = [
    [132, 92, 54],
    [50, 32, 18],
  ],
  GRASS_COLORS = paletteOf('grass');
/**
 * count glowing shards (opts.cell, default 'shard' sprites in palette[2] fading to palette[0]) bursting out of pos for life frames:
 * any way but nearly straight up or down, biased upward, slowing 10% a frame, falling (opts.grav, 0.1), kept above y = 1, spinning
 * and fading out. opts.size (2.6) sets their size; additive unless opts.add is false. The callers here pass only size. The same as
 * throwShards in famE.js.
 */
function throwShards(kit, pos, count, speed, life, palette, opts = {}) {
  const origin = pos.clone(),
    size = opts.size ?? 2.6,
    gravity = opts.grav ?? 0.1;
  kit.spawn(life, (progress, age, seed) => {
    for (let i = 0; i < count; i++) {
      const angle = kit.rnd(seed, i * 4) * TAU,
        polar = Math.acos(kit.srnd(seed, i * 4 + 1) * 0.9),
        power = speed * (0.5 + 0.7 * kit.rnd(seed, i * 4 + 2)),
        travel = (1 - Math.pow(0.9, age)) / 0.1,
        shardPos = vec3(
          origin.x + Math.sin(polar) * Math.cos(angle) * power * travel,
          origin.y + (Math.cos(polar) * 0.8 + 0.3) * power * travel - gravity * age * age * 0.5,
          origin.z + Math.sin(polar) * Math.sin(angle) * power * travel,
        );
      shardPos.y < 1 && (shardPos.y = 1);
      const shardSize = size * (0.6 + 0.8 * kit.rnd(seed, i * 4 + 3));
      kit.part(opts.cell || 'shard', shardPos, shardSize, palette[2], palette[0], 1 - progress * progress, {
        add: opts.add !== false,
        w: shardSize * 1.1,
        h: shardSize * 2.6,
        rot: angle + age * 0.3 * kit.srnd(seed, i + 60),
      });
    }
  });
}
/**
 * count drops splashing out of pos for life frames: out and up at random (bent toward opts.dir when given), falling (opts.grav,
 * 0.17) and fading; a drop is not drawn once it falls below y = 0.8. They are opts.cell sprites (default 'drop'), every fourth a
 * 'dot', from opts.foam (default FOAM) to palette[0], solid. opts.size: 2. famE.js splashDrops also spins 'chunk' drops.
 */
function splashDrops(kit, pos, count, speed, life, palette, opts = {}) {
  const origin = pos.clone(),
    dir = opts.dir?.clone(),
    size = opts.size ?? 2,
    gravity = opts.grav ?? 0.17,
    foam = opts.foam || FOAM,
    cell = opts.cell || 'drop';
  kit.spawn(life, (progress, age, seed) => {
    for (let i = 0; i < count; i++) {
      const angle = kit.rnd(seed, i * 4) * TAU,
        lift = kit.rnd(seed, i * 4 + 1),
        power = speed * (0.5 + 0.7 * kit.rnd(seed, i * 4 + 2)),
        flightDir = vec3(Math.cos(angle) * (0.45 + 0.5 * lift), 0.5 + 0.9 * lift, Math.sin(angle) * (0.45 + 0.5 * lift));
      dir && flightDir.addScaledVector(dir, 0.6);
      const dropPos = origin.clone().addScaledVector(flightDir, power * age * 0.6);
      ((dropPos.y -= gravity * age * age * 0.5),
        !(dropPos.y < 0.8) &&
          kit.part(
            i % 4 ? cell : 'dot',
            dropPos,
            size * (0.6 + 0.8 * kit.rnd(seed, i * 4 + 3)),
            foam,
            palette[0],
            1 - progress * progress,
            {
              add: false,
            },
          ));
    }
  });
}
/**
 * A crater at pos for opts.life frames (96): a scorch splat and a cracks decal that fade over the last 35% (without kit.decal, a
 * fading scorch pool and dark cracks drawn out from it), a ring of rocks growing out of the ground round it in 4 frames (sinking back
 * over the last 30%), flying debris and, unless opts.smoke is false, a billow of smoke (opts.smokeC, default SMOKE). With a glow
 * colour, a hot pool, a glow on the ground for the first half and glowing cracks that fade out early. radius sizes the scar, scale
 * the rocks and cracks; seed turns it. opts: rock (the rock colours, default STONE), n (debris, 10, halved in lite mode), up (debris
 * lift, 1.4), small (3 cracks and 4 rocks instead of 6 and 8, and less smoke).
 */
function crater(kit, pos, radius, scale, glow, seed, opts = {}) {
  const centre = vec3(pos.x, 0.6, pos.z),
    rockColors = opts.rock || STONE,
    life = opts.life ?? 96,
    glowDark = glow ? mixColor(glow, [60, 10, 0], 0.6) : null,
    rotation = kit.rnd(seed, 61) * TAU,
    small = !!opts.small,
    hasDecal = !!kit.decal;
  kit.spawn(life, (progress) => {
    const fade = progress < 0.65 ? 1 : 1 - (progress - 0.65) / 0.35;
    (hasDecal
      ? (drawDecal(kit, centre, radius * 2.1, 'splat', SCORCH[0], SCORCH[1], 0.85 * fade, {
          rot: rotation,
        }),
        drawDecal(kit, vec3(centre.x, 0.7, centre.z), radius * 1.75, 'cracks', [46, 36, 30], [12, 8, 6], 0.95 * fade, {
          rot: rotation + 0.7,
        }))
      : kit.pool(centre, radius * 1.7, SCORCH[0], SCORCH[1], 0.85 * (1 - progress * progress), {
          erode: 0.3,
        }),
      glow &&
        (kit.pool(vec3(centre.x, 0.9, centre.z), radius * 1.2, glow, glowDark, 0.6 * Math.max(0, 1 - progress * 1.6), {
          add: true,
          erode: 0.4,
          hot: 0.4,
        }),
        progress < 0.5 && glowPool(kit, centre, radius * 3, glow, 0.25 * (1 - progress * 2))));
  });
  const crackCount = small ? 3 : 6;
  for (let i = 0; i < crackCount; i++) {
    const angle = (i * TAU) / crackCount + kit.rnd(seed, i) * 0.6,
      reach = radius * (1.7 + 1.5 * kit.rnd(seed, i + 9)),
      crackEnd = vec3(centre.x + Math.cos(angle) * reach, 0.6, centre.z + Math.sin(angle) * reach),
      glowEnd = vec3(crackEnd.x, 0.85, crackEnd.z);
    kit.spawn(life - 10, (progress) => {
      (hasDecal ||
        kit.crack(centre, crackEnd, 3.2 * scale, SCORCH[0], SCORCH[1], 0.9 * (1 - progress * progress), {
          head: easeOut(progress * 5) * 1.2,
          erode: 0.15,
          seed: i * 0.3,
        }),
        glow &&
          kit.crack(vec3(centre.x, 0.85, centre.z), glowEnd, 2 * scale, glow, glowDark, Math.max(0, 1 - progress * 1.3), {
            add: true,
            head: easeOut(progress * 5) * 1.2,
            hot: 0.45,
            erode: 0.25,
            seed: i * 0.3,
          }));
    });
  }
  (kit.spawn(life - 10, (progress, age) => {
    const rise = easeOut(age / 4) * (progress > 0.7 ? 1 - ease((progress - 0.7) / 0.3) : 1);
    for (let i = 0; i < (small ? 4 : 8); i++) {
      const angle = i * 0.8 + kit.rnd(seed, i + 30),
        reach = radius * (1.05 + 0.3 * kit.rnd(seed, i + 40)),
        rockSize = (4 + 3.5 * kit.rnd(seed, i + 50)) * scale * rise;
      rockSize < 0.5 ||
        kit.rock(
          vec3(centre.x + Math.cos(angle) * reach, rockSize * 0.3, centre.z + Math.sin(angle) * reach),
          [rockSize * 1.3, rockSize, rockSize],
          rockColors[0],
          rockColors[1],
          1,
          {
            yaw: angle,
            pitch: 0.5,
            seed: i * 0.21,
          },
        );
    }
  }),
    kit.debris(
      vec3(centre.x, 2, centre.z),
      Math.round((opts.n ?? 10) * (kit.lite ? 0.5 : 1)),
      2.8 * Math.sqrt(scale),
      rockColors[0],
      rockColors[1],
      52,
      {
        size: 3.1 * scale,
        up: opts.up ?? 1.4,
        bounce: 0.42,
      },
    ),
    opts.smoke !== false &&
      kit.billow(
        vec3(centre.x, 4, centre.z),
        small ? 4 : 8,
        8 * scale,
        (opts.smokeC || SMOKE)[0],
        (opts.smokeC || SMOKE)[1],
        70,
        radius,
        0.7,
        0.8,
        {
          curl: 0.7,
        },
      ));
}
/**
 * Sleep for life frames: three blue-white Z letters (three tubes each, over dark blue sticks) float up and out from just over the
 * fighter's head, growing as they rise and fading out, again and again; all fades over the last 20%. quat turns the letters (Hypnosis
 * passes show(aim), so they face the viewer). famE.js sleepZs draws smaller letters without the dark sticks.
 */
function sleepZs(kit, fighter, quat, life = 80) {
  kit.spawn(life, (progress, age) => {
    const base = kit.feet(fighter).add(vec3(0, kit.H(fighter) + 5, 0)),
      right = vec3(1, 0, 0).applyQuaternion(quat),
      up = vec3(0, 1, 0).applyQuaternion(quat),
      fade = progress > 0.8 ? (1 - progress) / 0.2 : 1;
    for (let i = 0; i < 3; i++) {
      const phase = (age * 0.016 + i / 3) % 1,
        size = 3.6 + 6.4 * phase,
        centre = base
          .clone()
          .addScaledVector(right, 4 + i * 5 + 12 * phase)
          .addScaledVector(up, 26 * phase + i * 2),
        alpha = Math.min(1, 5 * phase) * (1 - phase * phase) * fade,
        corner = (x, y) =>
          centre
            .clone()
            .addScaledVector(right, x * size)
            .addScaledVector(up, y * size);
      for (const [from, to] of [
        [
          [-1, 1],
          [1, 1],
        ],
        [
          [1, 1],
          [-1, -1],
        ],
        [
          [-1, -1],
          [1, -1],
        ],
      ])
        (kit.stick?.(
          corner(...from),
          corner(...to),
          1.6 + 0.9 * phase,
          [
            [70, 80, 190],
            [20, 24, 80],
          ],
          alpha,
        ),
          kit.tube(corner(...from), corner(...to), 0.8 + 0.5 * phase, [240, 244, 255], [140, 160, 255], alpha, {
            hot: 0.5,
            scroll: 0,
          }));
    }
  });
}
// Confusion for life frames: four stars (colors, gold by default) circle, bobbing, on a ring 9 above the fighter's face; they fade in
// over 5 frames and out over the last quarter. Like dizzyStars in famE.js, which circles over the crown.
function dizzyStars(
  kit,
  fighter,
  life = 60,
  colors = [
    [255, 214, 60],
    [255, 240, 160],
    [226, 140, 20],
  ],
) {
  kit.spawn(life, (progress, age) => {
    const centre = kit.head(fighter).add(vec3(0, 9, 0)),
      fade = progress > 0.75 ? (1 - progress) / 0.25 : Math.min(1, age / 5),
      radius = (fighter.radius || 12) * 0.9 + 5;
    for (let i = 0; i < 4; i++) {
      const angle = age * 0.24 + (i * TAU) / 4;
      kit.part(
        'star',
        vec3(centre.x + Math.cos(angle) * radius, centre.y + Math.sin(angle * 2) * 1.5, centre.z + Math.sin(angle) * radius),
        3.8,
        colors[1],
        colors[2],
        fade,
        {
          add: false,
          rot: age * 0.2 + i,
        },
      );
    }
    drawRing(kit, centre, Y_AXIS, radius, colors[1], colors[0], 0.5 * fade, {
      scroll: 2,
      erode: 0.2,
    });
  });
}
/**
 * Draws one bit of a storm (see storm's opts.bits and opts.feed) at pos. bit: cell, size, ca and cb (its colours), and for some cells
 * w, h, a (alpha share) and add. By cell: 'streak' a streak lying along the circle at angle (tilted up a little), 'lick' and
 * 'flame' fire that shrinks and frays as progress (0–1, its share of its life) grows, 'puff' a puff that grows and frays, 'rock' a
 * tumbling rock (solid until alpha drops under 0.5), anything else a sprite of that cell (petal, dot, leaf, drop…) spinning with
 * frame (index sets its way and phase). Skipped at alpha 0.02 or less.
 */
function drawBit(kit, bit, pos, alpha, index, frame, angle = 0, progress = 0) {
  if (alpha <= 0.02) return;
  const size = bit.size;
  bit.cell === 'streak'
    ? kit.streak(pos, vec3(-Math.sin(angle), 0.12, Math.cos(angle)), size * 2.6, bit.w || 1.5, bit.ca, bit.cb, alpha * 0.9)
    : bit.cell === 'lick'
      ? kit.lick(
          pos,
          size * (1 - 0.4 * progress),
          size * 2.1 * (1 - 0.3 * progress),
          bit.ca,
          bit.cb,
          alpha * 0.85,
          0.2 + 0.6 * progress,
          angle * 0.1,
        )
      : bit.cell === 'flame'
        ? kit.flame(pos, size * (1 - 0.3 * progress), bit.ca, bit.cb, alpha * 0.6, 0.25 + 0.5 * progress, index)
        : bit.cell === 'puff'
          ? kit.puff(
              pos,
              size * (0.8 + 0.6 * progress),
              bit.ca,
              bit.cb,
              alpha * (bit.a ?? 0.6),
              0.25 + 0.3 * progress,
              index + frame * 0.01,
            )
          : bit.cell === 'rock'
            ? kit.rock(pos, size, bit.ca, bit.cb, alpha > 0.5 ? 1 : alpha * 2, {
                yaw: frame * 0.2 + index,
                pitch: frame * 0.15 + index,
                seed: (index % 7) * 0.1,
              })
            : kit.part(bit.cell, pos, size, bit.ca, bit.cb, alpha, {
                add: !!bit.add,
                rot: frame * 0.15 * (index % 2 ? 1 : -1) + index,
                w: bit.w ? size * bit.w : void 0,
                h: bit.h ? size * bit.h : void 0,
              });
}
// count bits (drawBit) bursting out of pos for life frames: out any way, up by lift plus or minus 0.7, slowing 10% a frame, falling,
// kept above y = 1 and fading out.
function throwBits(kit, pos, bit, count, speed, life, lift = 0.3) {
  const origin = pos.clone();
  kit.spawn(life, (progress, age, seed) => {
    for (let i = 0; i < count; i++) {
      const angle = kit.rnd(seed, i) * TAU,
        climb = kit.srnd(seed, i + 9) * 0.7 + lift,
        power = speed * (0.5 + 0.7 * kit.rnd(seed, i + 19)),
        travel = (1 - Math.pow(0.9, age)) / 0.1,
        bitPos = vec3(
          origin.x + Math.cos(angle) * power * travel,
          origin.y + climb * power * travel - age * age * 0.02,
          origin.z + Math.sin(angle) * power * travel,
        );
      (bitPos.y < 1 && (bitPos.y = 1), drawBit(kit, bit, bitPos, 1 - progress * progress, i, kit.frame + i * 7, angle, progress * 0.5));
    }
  });
}
// Thunder's storm cloud: grey-blue puffs (CLOUD_DARK), paler where a flash lights them (CLOUD_LIT), and the rain (RAIN_COLORS).
// cloudCentre is where the cloud hangs: 52 above the top of the fighter.
const CLOUD_DARK = [
    [148, 152, 188],
    [84, 88, 122],
  ],
  CLOUD_LIT = [
    [196, 194, 232],
    [92, 92, 132],
  ],
  RAIN_COLORS = [
    [214, 224, 246],
    [120, 134, 176],
  ],
  cloudCentre = (kit, fighter) => kit.feet(fighter).add(vec3(0, kit.H(fighter) + 52, 0));
/**
 * One frame of the storm cloud at centre: 26 puffs (14 in lite mode) spread over a wide, flat oval, slowly turning both ways and
 * bobbing, with seven darker puffs under them. flash (0–1) lights the puffs (the inner ones most), and above 0.05 adds an electric
 * bloom and light under the cloud. seed places the puffs.
 */
function drawStormCloud(kit, centre, radius, seed, alpha, flash, frame) {
  const puffCount = kit.lite ? 14 : 26;
  for (let i = 0; i < puffCount; i++) {
    const angleRand = kit.rnd(seed, i),
      reachRand = kit.rnd(seed, i + 20),
      angle = i * 2.4 + angleRand + frame * 0.005 * (i % 2 ? 1 : -0.7),
      reach = radius * Math.sqrt(reachRand),
      bob = Math.sin(frame * 0.07 + i * 1.7),
      drift = Math.sin(frame * 0.03 + i) * 3,
      puffPos = vec3(
        centre.x + Math.cos(angle) * reach * 1.35 + drift,
        centre.y + kit.srnd(seed, i + 40) * radius * 0.15 + (1 - reach / radius) * radius * 0.26 + bob * 2.6,
        centre.z + Math.sin(angle) * reach * 1.1,
      ),
      lit = clamp01(flash * (1.3 - reach / radius));
    kit.puff(
      puffPos,
      radius * (0.4 + 0.28 * angleRand) * (1 - (0.25 * reach) / radius) * (1 + 0.1 * bob),
      mixColor(CLOUD_DARK[0], CLOUD_LIT[0], lit),
      mixColor(CLOUD_DARK[1], CLOUD_LIT[1], lit),
      0.82 * alpha,
      0.1,
      i * 0.7 + frame * 0.006 * (i % 2 ? 1 : -1),
    );
  }
  for (let i = 0; i < 7; i++) {
    const angle = i * 0.9 + seed + frame * 0.007,
      bob = Math.sin(frame * 0.09 + i * 2.3);
    kit.puff(
      vec3(centre.x + Math.cos(angle) * radius * 0.6, centre.y - radius * 0.24 + bob * 2, centre.z + Math.sin(angle) * radius * 0.5),
      radius * (0.42 + 0.06 * bob),
      mixColor(CLOUD_DARK[1], CLOUD_LIT[1], flash * 0.7),
      [10, 10, 18],
      0.92 * alpha,
      0.18,
      i,
    );
  }
  flash > 0.05 &&
    (kit.bloom(vec3(centre.x, centre.y - radius * 0.1, centre.z), radius * 1.15, ELECTRIC_COLORS[1], 0.28 * flash * alpha),
    kit.light(vec3(centre.x, centre.y - radius * 0.3, centre.z), ELECTRIC_COLORS[1], 0.8 * flash * alpha, 200));
}
// One frame of rain under the cloud: 26 streaks (10 in lite mode) falling 7 a frame, slanted a little, from just under the cloud to
// the ground, then again from the top. Skipped under alpha 0.05.
function drawRain(kit, centre, radius, alpha, frame, seed) {
  if (alpha < 0.05) return;
  const count = kit.lite ? 10 : 26,
    top = centre.y - radius * 0.2;
  for (let i = 0; i < count; i++) {
    const rand = kit.rnd(seed, i + 300),
      angle = rand * TAU,
      reach = radius * 1.25 * Math.sqrt(kit.rnd(seed, i + 340)),
      y = top - ((frame * 7 + kit.rnd(seed, i + 380) * top) % top);
    kit.part(
      'streak',
      vec3(centre.x + Math.cos(angle) * reach + y * 0.08, y + 6, centre.z + Math.sin(angle) * reach),
      1,
      RAIN_COLORS[0],
      RAIN_COLORS[1],
      0.8 * alpha,
      {
        add: false,
        w: 24,
        h: 2,
        axis: vec3(-0.08, -1, 0).normalize(),
      },
    );
  }
}
/**
 * A lightning strike from from to to for life frames (24): a jagged white bolt in an electric glow, re-jagged every 3 frames and
 * flickering every other pair of frames, with four short forks hanging off it and a faint wide tube; heavier hits (weight) make it
 * thicker. For the first 4 frames a big bloom, a light from high above and a wide glow on the ground; a flare where it lands for 6
 * frames; then a light, bloom and ground glow that fade with it. It holds for 45% of its life, then fades.
 */
function lightningStrike(kit, from, to, scale, weight, seed, life = 24) {
  const mid = from.clone().lerp(to, 0.5);
  kit.spawn(life, (progress, age) => {
    const flickerSeed = seed + Math.floor(age / 3) * 17,
      fade = progress < 0.45 ? 1 : 1 - (progress - 0.45) / 0.55,
      flicker = age % 4 < 2 ? 1 : 0.62,
      width = (3.2 + 1.3 * weight) * scale * flicker * (1 - 0.4 * progress);
    (zig(kit, from, to, width * 1.9, ELECTRIC_COLORS[0], ELECTRIC_COLORS[3], flickerSeed, 14 * scale, 9, 0.55 * fade),
      zig(kit, from, to, width, WHITE, ELECTRIC_COLORS[0], flickerSeed, 14 * scale, 9, fade));
    const afterglow = (1 - progress) ** 2;
    kit.tube(from, to, width * 2.4, ELECTRIC_COLORS[0], ELECTRIC_COLORS[3], 0.08 * fade * afterglow, {
      scroll: 3,
      hot: 0,
      erode: 0.55,
    });
    for (let i = 0; i < 4; i++) {
      const branchFrom = from.clone().lerp(to, 0.16 + 0.19 * i + kit.rnd(flickerSeed, i) * 0.08),
        branchTo = branchFrom
          .clone()
          .add(
            vec3(
              kit.srnd(flickerSeed, i + 5) * 34 * scale,
              -20 * scale * (0.5 + kit.rnd(flickerSeed, i + 9)),
              kit.srnd(flickerSeed, i + 7) * 26 * scale,
            ),
          );
      zig(kit, branchFrom, branchTo, width * 0.42, WHITE, ELECTRIC_COLORS[0], flickerSeed + i * 13, 7 * scale, 4, fade * 0.85);
    }
    if (age < 4) {
      const flash = 1 - age / 4;
      (kit.bloom(mid, 150 * scale, ELECTRIC_COLORS[1], 0.18 * flash),
        kit.light(vec3(to.x, 140, to.z), [230, 236, 255], flash, 460),
        glowPool(kit, to, 150 * scale, ELECTRIC_COLORS[1], 0.3 * flash));
    }
    (age < 6 &&
      kit.flare(
        vec3(to.x, to.y + 6, to.z),
        20 * scale * (0.6 + 0.6 * easeOut(age / 6)),
        ELECTRIC_COLORS[1],
        ELECTRIC_COLORS[0],
        0.65 * (1 - age / 6),
        seed,
      ),
      kit.light(from.clone().lerp(to, 0.6), ELECTRIC_COLORS[1], fade * afterglow, 200),
      kit.bloom(vec3(to.x, to.y + 6, to.z), 16 * scale, ELECTRIC_COLORS[0], 0.2 * fade * afterglow),
      glowPool(kit, to, 40 * scale, ELECTRIC_COLORS[1], 0.24 * fade * afterglow));
  });
}
/**
 * Thunder's strike on ground (the target's feet on a hit, a point beside it on a miss). Marks data.struck (the frame), so the cloud
 * clears. A lightningStrike (16 frames) drops from just under the cloud (data.top, nudged over the spot) to the ground, with a camera
 * shake; on a hit, a hit effect on the target's body, as from above. At the spot: two flat rings widening 4 frames apart, a ring
 * facing the camera rising and widening, a dark scar for 130 frames (splat and cracks decals with a short electric glow, or a scorch
 * pool), seven glowing cracks shooting out, small sparks crawling over the ground every 3 frames for 34 frames, dark debris, smoke,
 * sparks and embers. index (the hit number, 7 for a miss) varies the seed.
 */
function thunderStrike(use, kit, target, ground, hit, index) {
  const data = use.data,
    scale = sizeOf(kit, target),
    weight = hit ? hitWeight(kit, hit) : 0.3,
    seed = use.seed + index * 53,
    top = (data.top || cloudCentre(kit, target)).clone(),
    spot = vec3(ground.x, 0, ground.z),
    scarRadius = (target.radius || 12) * (1.3 + 0.4 * weight),
    rotation = kit.rnd(seed, 77) * TAU;
  ((data.struck = kit.frame),
    (top.x = spot.x + kit.srnd(seed, 1) * 8),
    (top.z = spot.z + kit.srnd(seed, 2) * 6),
    (top.y -= 10),
    lightningStrike(kit, top, vec3(spot.x, 0.5, spot.z), scale, weight, seed, 16),
    shake(kit, 0.45 + 0.45 * weight, spot),
    hit &&
      kit.strikeHit(
        kit.body(target),
        [ELECTRIC_COLORS[0], ELECTRIC_COLORS[0], ELECTRIC_COLORS[1], ELECTRIC_COLORS[3]],
        0.85 * scale,
        DOWN,
        {
          smoke: false,
          ring: false,
          lines: false,
          h: hit,
        },
      ));
  for (let i = 0; i < 2; i++)
    after(kit, i * 4, () =>
      kit.spawn(18, (progress) =>
        drawFlatRing(
          kit,
          vec3(spot.x, 0.8 + i * 0.3, spot.z),
          8 + (38 + 12 * i) * scale * easeOut(progress),
          i ? ELECTRIC_COLORS[1] : ELECTRIC_COLORS[2],
          ELECTRIC_COLORS[0],
          0.65 * (1 - progress) ** 1.4,
          {
            erode: progress * 0.5,
          },
        ),
      ),
    );
  (kit.spawn(14, (progress) =>
    kit.hoop?.(
      vec3(spot.x, 10 + 18 * progress, spot.z),
      kit.toCam(vec3(spot.x, 20, spot.z)),
      (14 + 40 * easeOut(progress)) * scale,
      2.4 * (1 - progress) + 0.6,
      ELECTRIC_COLORS[1],
      ELECTRIC_COLORS[3],
      0.8 * (1 - progress) ** 1.3,
      {
        erode: progress * 0.5,
        hot: 0.4,
      },
    ),
  ),
    kit.spawn(130, (progress) => {
      const fade = progress < 0.7 ? 1 : 1 - (progress - 0.7) / 0.3;
      kit.decal
        ? (drawDecal(kit, vec3(spot.x, 0.55, spot.z), scarRadius * 2.4, 'splat', [30, 26, 28], [10, 8, 10], 0.9 * fade, {
            rot: rotation,
          }),
          drawDecal(kit, vec3(spot.x, 0.6, spot.z), scarRadius * 1.45, 'cracks', [44, 40, 56], [10, 8, 14], 0.95 * fade, {
            rot: rotation + 1,
          }),
          progress < 0.14 &&
            drawDecal(
              kit,
              vec3(spot.x, 0.7, spot.z),
              scarRadius * 1.1,
              'soft',
              ELECTRIC_COLORS[1],
              ELECTRIC_COLORS[0],
              0.4 * (1 - progress / 0.14),
              {
                add: true,
              },
            ))
        : kit.pool(vec3(spot.x, 0.6, spot.z), scarRadius * 1.5, SCORCH[0], SCORCH[1], 0.85 * fade, {
            erode: 0.3,
          });
    }));
  for (let i = 0; i < 7; i++) {
    const angle = i * 0.9 + kit.rnd(seed, i) * 0.5,
      reach = scarRadius * (1.6 + 1.2 * kit.rnd(seed, i + 9)),
      crackEnd = vec3(spot.x + Math.cos(angle) * reach, 0.8, spot.z + Math.sin(angle) * reach);
    kit.spawn(34, (progress) =>
      kit.crack(vec3(spot.x, 0.8, spot.z), crackEnd, 3 * scale, ELECTRIC_COLORS[1], ELECTRIC_COLORS[3], (1 - progress) ** 1.6, {
        add: true,
        head: easeOut(progress * 5) * 1.2,
        hot: 0.55,
        erode: 0.25,
        seed: i * 0.3,
      }),
    );
  }
  (kit.spawn(34, (progress, age) => {
    if (age % 3) return;
    const sparkSeed = seed + age;
    for (let i = 0; i < 3; i++) {
      const angle = kit.rnd(sparkSeed, i) * TAU,
        reach = scarRadius * (0.8 + 1.6 * kit.rnd(sparkSeed, i + 4));
      zig(
        kit,
        vec3(spot.x, 1.5, spot.z),
        vec3(spot.x + Math.cos(angle) * reach, 1 + 5 * kit.rnd(sparkSeed, i + 8), spot.z + Math.sin(angle) * reach),
        0.8,
        WHITE,
        ELECTRIC_COLORS[0],
        sparkSeed * 7 + i,
        4,
        4,
        1 - progress,
      );
    }
  }),
    kit.debris(vec3(spot.x, 2, spot.z), 8 + Math.round(6 * weight), 2.6 * Math.sqrt(scale), DARK_ROCK[0], DARK_ROCK[1], 44, {
      size: 2.6 * scale,
      up: 1.4,
    }),
    kit.billow(vec3(spot.x, 4, spot.z), 8, 8 * scale, SMOKE[0], SMOKE[1], 44, scarRadius, 0.6, 0.6, {
      curl: 0.8,
    }),
    kit.sparks(vec3(spot.x, 3, spot.z), 18, 4.4, ELECTRIC_COLORS[2], ELECTRIC_COLORS[0], 22, {
      up: 0.9,
      len: 8,
      bounce: true,
    }),
    kit.embers?.(vec3(spot.x, 4, spot.z), 10, ELECTRIC_COLORS, 80, {
      spread: scarRadius * 0.8,
      size: 1.4,
    }));
}
/**
 * Thunder: a storm cloud gathers over the target (growing over 18 frames) with rain falling from it and sheet lightning flickering
 * across its underside now and then. While the user waits for the hit, an electric charge crackles over its head, sending small
 * sparks upward, and a ring keeps closing on a dark pool at the target's feet while the camera trembles. A hit (or a miss) brings
 * down the bolt (thunderStrike); the cloud flashes for 18 frames and clears 8 to 30 frames after the strike. If the move ends first,
 * the cloud fades over 24 frames. The 2D glow particles and lights are hidden.
 */
const THUNDER = {
  hideParticles: isGlowing,
  hideLights: () => true,
  frame(use, kit) {
    const frame = kit.frame,
      data = use.data,
      target = use.t,
      fadeOut = endProgress(use, kit, 24);
    if (fadeOut >= 1) return;
    const sinceStrike = frame - (data.struck ?? -99),
      clearing = data.struck != null ? Math.min(1, Math.max(0, (sinceStrike - 8) / 22)) : 0;
    if (clearing >= 1) return;
    // data.top: the cloud's centre, over the target while the move is live and kept where it was after.
    const top = (data.top = (use.live ? cloudCentre(kit, target) : data.top) || cloudCentre(kit, target)),
      grow = easeOut(use.age / 18),
      cloudRadius = ((target.radius || 12) * 1.1 + 24) * (0.45 + 0.55 * grow),
      alpha = Math.min(1, use.age / 8) * (1 - fadeOut * fadeOut) * (1 - clearing * clearing),
      // A flickering flash that dies over 18 frames after a strike; before that, a half flash in about one 3-frame slot in five.
      flash =
        sinceStrike < 18 ? (1 - sinceStrike / 18) * (sinceStrike % 4 < 2 ? 1 : 0.6) : kit.rnd(Math.floor(frame / 3), 1) > 0.78 ? 0.5 : 0;
    if (
      (drawStormCloud(kit, top, cloudRadius, use.seed, alpha, flash, frame),
      drawRain(kit, top, cloudRadius, alpha * grow, frame, use.seed),
      flash > 0.3 &&
        sinceStrike > 18 &&
        zig(
          kit,
          top.clone().add(vec3(-cloudRadius * 0.7, -cloudRadius * 0.15, 0)),
          top.clone().add(vec3(cloudRadius * 0.7, -cloudRadius * 0.22, 4)),
          0.9,
          WHITE,
          ELECTRIC_COLORS[0],
          Math.floor(frame / 3),
          7,
          6,
          alpha,
        ),
      use.live && !use.hits.length && !use.missed)
    ) {
      const chargePos = fromOf(kit, use.f, 'sky'),
        charge = Math.min(1, use.age / 14);
      (kit.orb(chargePos, 2 + 2.5 * charge, ELECTRIC_COLORS[1], ELECTRIC_COLORS[0], 0.85, {
        scroll: 3,
        hot: 0.35,
      }),
        kit.shell(chargePos, 4 + 3 * charge, ELECTRIC_COLORS[0], ELECTRIC_COLORS[3], 0.5, {
          erode: 0.35,
          scroll: 3,
        }),
        kit.bloom(chargePos, 8 + 5 * charge, ELECTRIC_COLORS[0], 0.18),
        frame % 2 === 0 &&
          zig(
            kit,
            chargePos,
            chargePos.clone().add(vec3(kit.srnd(frame, 1) * 8, 24 + 12 * charge, kit.srnd(frame, 2) * 8)),
            0.9,
            WHITE,
            ELECTRIC_COLORS[0],
            frame * 3,
            5,
            4,
            1,
          ));
      const targetGround = kit.feet(target).setY(0.7),
        phase = (use.age * 0.05) % 1;
      (drawFlatRing(kit, targetGround, (target.radius || 12) * (2.8 - 1.8 * phase), ELECTRIC_COLORS[1], ELECTRIC_COLORS[3], 0.7 * phase, {
        erode: 0.2,
      }),
        kit.pool(targetGround, (target.radius || 12) * 1.8, [16, 16, 26], [0, 0, 0], 0.5 * charge, {
          erode: 0.4,
        }),
        use.age > 10 && shake(kit, 0.08 * charge, targetGround));
    }
  },
  hit(use, kit, hit) {
    thunderStrike(use, kit, hit.t, kit.feet(hit.t), hit, hit.n);
  },
  // A miss strikes the ground 1.6 radii + 22 from the target, without a hit effect.
  miss(use, kit, hit) {
    const target = hit?.t || use.t,
      feet = kit.feet(target),
      angle = kit.rnd(use.seed, 3) * TAU,
      reach = (target.radius || 12) * 1.6 + 22;
    thunderStrike(use, kit, target, vec3(feet.x + Math.cos(angle) * reach, 0, feet.z + Math.sin(angle) * reach), null, 7);
  },
};
/**
 * sky's default call (opts.call), drawn each frame while the user waits for the first hit: a glowing orb at the user's
 * opts.callFrom (mouth by default; no def here sets it) that grows over 14 frames, and from frame 5 a beam shooting 160 straight up
 * from it, with six streaks racing up the beam again and again. opts.fire (default palette[1] and palette[3]) colours orb and beam.
 */
function callToSky(use, kit, palette, opts) {
  const from = fromOf(kit, use.f, opts.callFrom || 'mouth'),
    charge = Math.min(1, use.age / 14),
    fire = opts.fire || [palette[1], palette[3]],
    skyPoint = from.clone().add(vec3(0, 160, 0));
  (kit.orb(from, 2.5 + 2.5 * charge, fire[0], palette[0], 0.9, {
    scroll: 2,
    hot: 0.6,
  }),
    kit.shell(from, 5 + 3 * charge, palette[1], palette[3], 0.5, {
      erode: 0.3,
    }),
    kit.bloom(from, 10, palette[0], 0.25),
    kit.light(from, palette[1], 0.6, 80),
    use.age > 4 &&
      (kit.tube(from, skyPoint, 2.2 + 1.2 * charge, fire[0], palette[3], 0.6 * charge, {
        scroll: -6,
        hot: 0.4,
        erode: 0.35,
      }),
      kit.tube(from, skyPoint, 6 + 3 * charge, fire[0], fire[1], 0.18 * charge, {
        scroll: -3,
        hot: 0,
        erode: 0.55,
        seed: 0.4,
      })));
  for (let i = 0; i < 6; i++) {
    const rise = (use.age * 6 + i * 25) % 150,
      share = rise / 150;
    kit.streak(
      from.clone().add(vec3(Math.sin(i * 2.1) * 5, rise, Math.cos(i * 2.1) * 5)),
      Y_AXIS,
      18 + 10 * (1 - share),
      3.2 * (1 - share * 0.5),
      palette[2],
      palette[0],
      0.9 * (1 - share * share),
    );
  }
}
/**
 * The load hanging over the target before it falls (sky's opts.hang), one frame: 40 above the target's top, growing over 16 frames
 * and trembling, either five icicles pointing down with glints at their tips (opts.body 'ice') or a clump of twelve snow and ice
 * chunks in snowy puffs; and a dark pool on the ground under it.
 */
function drawHangingLoad(use, kit, palette, opts) {
  const target = use.t,
    centre = kit.feet(target).add(vec3(0, kit.H(target) + 40, 0)),
    grow = easeOut(use.age / 16),
    wobble = Math.sin(kit.frame * 1.3) * 1.2 * grow,
    scale = sizeOf(kit, target),
    radius = target.radius || 12;
  if (opts.body === 'ice')
    for (let i = 0; i < 5; i++) {
      const angle = i * 1.257 + use.seed,
        reach = i ? radius * 0.9 : 0,
        base = vec3(centre.x + Math.cos(angle) * reach + wobble, centre.y + 8, centre.z + Math.sin(angle) * reach),
        length = (24 + 8 * kit.rnd(use.seed, i)) * scale * grow;
      (kit.spire(base, DOWN, 5.5 * scale * grow + 0.5, length, ICE_ROCK[0], ICE_ROCK[1], 1, {
        seed: i * 0.2,
      }),
        (kit.frame + i * 5) % 14 < 4 && kit.flare(base.clone().add(vec3(0, -length, 0)), 3, WHITE, palette[0], 0.8, i));
    }
  else {
    for (let i = 0; i < 12; i++) {
      const angle = i * 0.7 + use.seed,
        reach = radius * 1.7 * Math.sqrt(kit.rnd(use.seed, i)),
        size = (9 + 6 * kit.rnd(use.seed, i + 9)) * scale * grow + 0.5;
      kit.rock(
        vec3(centre.x + Math.cos(angle) * reach + wobble, centre.y + kit.srnd(use.seed, i + 3) * 5, centre.z + Math.sin(angle) * reach),
        [size * 1.3, size, size],
        i % 3 ? SNOW_PACK[0] : ICE_ROCK[0],
        i % 3 ? SNOW_PACK[1] : ICE_ROCK[1],
        1,
        {
          yaw: angle,
          seed: i * 0.13,
        },
      );
    }
    (kit.puff(centre, radius * 2.4 * grow + 1, SNOW_PACK[0], SNOW_PACK[1], 0.55, 0.35, kit.frame * 0.01),
      kit.puff(
        centre.clone().add(vec3(0, -6, 0)),
        radius * 1.8 * grow + 1,
        [150, 180, 220],
        [70, 100, 150],
        0.5,
        0.4,
        1 + kit.frame * 0.01,
      ));
  }
  kit.pool(kit.feet(target).setY(0.6), radius * 1.5 * grow + 1, [40, 60, 90], [0, 0, 20], 0.45, {
    erode: 0.4,
  });
}
/**
 * One frame of a falling body of sky at pos, heading along dir, by opts.body: 'meteor' a tumbling rock (opts.rock, default DARK_ROCK)
 * wrapped in fire (opts.fire) with a hot core (opts.core, default GLOW_ORANGE) at its front, fire cones streaming back, a fire trail
 * and a smoke trail, flames shed behind it and, every other frame, smoke and sparks; 'bomb' a solid ball of water in a foam shell
 * with a trail, shedding drops; 'ice' an icicle pointing along dir with a trail and a glint; 'snow' a clump of five snow and ice
 * chunks in a puff; anything else ('rock') a tumbling rock (opts.rock, default STONE) shedding dust every other frame. age is the
 * fall's age (it turns the rock), trailKey names its trails.
 */
function drawFallingBody(kit, opts, palette, pos, size, dir, age, trailKey, seed) {
  const back = dir.clone().negate(),
    kind = opts.body || 'rock';
  if (kind === 'meteor') {
    const rockColors = opts.rock || DARK_ROCK,
      fire = opts.fire || [palette[1], palette[3]];
    (kit.rock(pos, size, rockColors[0], rockColors[1], 1, {
      yaw: age * 0.3,
      pitch: age * 0.21,
      seed: (seed % 13) * 0.07,
    }),
      kit.flame(pos.clone().addScaledVector(back, size * 0.6), size * 1.3, fire[0], fire[1], 0.3, 0.3, age * 0.2),
      kit.shell(pos, size * 1.25, fire[0], fire[1], 0.2, {
        erode: 0.45,
        scroll: 2,
        hot: 0.1,
      }),
      kit.orb(pos.clone().addScaledVector(dir, size * 0.45), size * 0.5, opts.core || GLOW_ORANGE, fire[0], 0.35, {
        hot: 0.3,
        scroll: 3,
      }),
      kit.flare(pos.clone().addScaledVector(dir, size * 0.55), size * 1.1, opts.core || GLOW_ORANGE, fire[0], 0.24, age * 0.2),
      kit.cone(pos, back, size * 1.2, size * 2.1, fire[0], fire[1], 0.3, {
        scroll: 3.4,
        erode: 0.45,
        hot: 0.1,
      }),
      kit.cone(pos, back, size * 0.55, size * 1.3, opts.core || GLOW_ORANGE, fire[0], 0.22, {
        scroll: 4.5,
        erode: 0.4,
        hot: 0.3,
        seed: 0.6,
      }),
      kit.trail(trailKey, pos, size * 0.6, fire[0], fire[1], 2),
      kit.trail(trailKey + 'c', pos.clone().addScaledVector(back, size * 0.8), size * 1.5, SMOKE[0], SMOKE[1], 10, {
        add: false,
      }));
    const tail = pos.clone().addScaledVector(back, size * 1.5);
    if (
      (kit.spawn(16, (progress, puffAge) =>
        kit.flame(
          tail.clone().add(vec3(0, puffAge * 0.2, 0)),
          size * (0.8 + 0.7 * progress),
          fire[0],
          fire[1],
          0.45 * (1 - progress),
          0.2 + 0.7 * progress,
          seed + puffAge,
        ),
      ),
      age % 2 === 0)
    ) {
      const smokePos = pos.clone().addScaledVector(back, size * 3);
      (kit.spawn(30, (progress) =>
        kit.puff(
          smokePos.clone().add(vec3(0, progress * 7, 0)),
          size * (0.7 + 1.1 * progress),
          SMOKE[0],
          SMOKE[1],
          0.5 * (1 - progress),
          0.3 + 0.6 * progress,
          seed,
        ),
      ),
        kit.sparks(pos.clone().addScaledVector(back, size), 2, 1.6, opts.core || GLOW_ORANGE, fire[0], 14, {
          dir: back,
          spread: 0.6,
          len: 5,
        }));
    }
    (kit.light(pos, fire[0], 0.9, 130), glowPool(kit, vec3(pos.x, 0, pos.z), size * 3, fire[0], 0.18));
  } else if (kind === 'bomb')
    (kit.orb(pos, size, palette[1], palette[3], 1, {
      add: false,
      hot: 0.1,
      scroll: 1.5,
    }),
      kit.shell(pos, size * 1.15, FOAM, palette[0], 0.45, {
        add: false,
        erode: 0.35,
        scroll: 2,
        hot: 0,
      }),
      kit.trail(trailKey, pos, size * 0.8, palette[1], palette[0], 14),
      age % 2 === 0 &&
        splashDrops(kit, pos, 3, 1.2, 16, palette, {
          size: size * 0.3,
        }));
  else if (kind === 'ice')
    (kit.spire(pos.clone().addScaledVector(back, size * 2.6), dir, size * 0.55, size * 3.2, ICE_ROCK[0], ICE_ROCK[1], 1, {
      seed: (seed % 7) * 0.1,
    }),
      kit.trail(trailKey, pos.clone().addScaledVector(back, size), size * 0.4, ICE_ROCK[0], palette[0], 12),
      kit.flare(pos, size * 0.8, WHITE, palette[0], 0.5, age * 0.3));
  else if (kind === 'snow') {
    for (let i = 0; i < 5; i++)
      kit.rock(
        pos.clone().add(vec3(kit.srnd(seed, i) * size, kit.srnd(seed, i + 5) * size * 0.6, kit.srnd(seed, i + 9) * size)),
        size * (0.5 + 0.3 * kit.rnd(seed, i + 13)),
        i % 2 ? SNOW_PACK[0] : ICE_ROCK[0],
        i % 2 ? SNOW_PACK[1] : ICE_ROCK[1],
        1,
        {
          yaw: age * 0.2 + i,
          seed: i * 0.2,
        },
      );
    kit.puff(pos, size * 1.6, SNOW_PACK[0], SNOW_PACK[1], 0.6, 0.3, age * 0.05);
  } else {
    const rockColors = opts.rock || STONE;
    if (
      (kit.rock(pos, size, rockColors[0], rockColors[1], 1, {
        yaw: age * 0.25,
        pitch: age * 0.18,
        seed: (seed % 11) * 0.09,
      }),
      age % 2 === 0)
    ) {
      const dustPos = pos.clone().addScaledVector(back, size);
      kit.spawn(22, (progress) =>
        kit.puff(dustPos, size * (0.5 + 0.8 * progress), DUST[0], DUST[1], 0.55 * (1 - progress), 0.3 + 0.5 * progress, seed),
      );
    }
  }
}
/**
 * A body of sky landing at ground. With a target, a hit effect on its body (colours opts.hitC, else the meteor's fire or the
 * palette); without one, a white flare on the ground. A camera shake (stronger for meteors and rocks, heavier hits and the main body)
 * and a flat ring widening on the ground; meteors and rocks also send up a ring facing the camera. Then by opts.body: 'meteor' a
 * glowing crater (smaller for a side body, which gets smoke half the time), a blaze, sparks, a fire cone bursting up, embers and,
 * with no target, the rock left burning in the crater; 'bomb' a splash, a spreading pool, a foam ring rising and widening and foam
 * puffs; 'ice' ice spires (five for the main body, two for others) bursting out of the ground in 3 frames on an icy pool, shattering
 * after 52 frames, with shards at once and a snowy billow; 'snow' nine snow and ice chunks dropping into a snow pile, snowy puffs and
 * shards; anything else a crater with dust and 12 debris. main is the body that hits the target; dir its heading.
 */
function landBody(kit, opts, palette, ground, scale, seed, main, dir, target, hit) {
  const kind = opts.body || 'rock',
    spot = vec3(ground.x, 0, ground.z),
    radius = ((target && target.radius) || 12) * (main ? 1 : 0.7),
    fire = opts.fire || [palette[1], palette[3]],
    weight = hit ? hitWeight(kit, hit) : 0.3,
    heavy = kind === 'meteor' || kind === 'rock';
  if (
    (target
      ? kit.strikeHit(
          kit.body(target),
          opts.hitC || (kind === 'meteor' ? [fire[0], fire[0], opts.core || palette[1], fire[1]] : palette),
          1.1 * scale,
          dir,
          {
            smoke: false,
            ring: false,
            h: hit,
          },
        )
      : kit.spawn(7, (progress) =>
          kit.flare(
            vec3(spot.x, 6, spot.z),
            22 * scale * (0.5 + 0.8 * easeOut(progress)),
            WHITE,
            palette[1],
            0.75 * (1 - progress * progress),
            seed,
          ),
        ),
    shake(kit, (heavy ? 0.3 : 0.18) + (target ? 0.35 * weight : 0) + (main ? 0.1 : 0), spot),
    kit.spawn(18, (progress) =>
      drawFlatRing(
        kit,
        vec3(spot.x, 0.8, spot.z),
        6 + 50 * scale * easeOut(progress),
        palette[1],
        palette[3],
        0.8 * (1 - progress) ** 1.3,
        {
          erode: progress * 0.5,
        },
      ),
    ),
    heavy && kit.hoop)
  ) {
    const camDir = kit.toCam(vec3(spot.x, 12, spot.z));
    kit.spawn(14, (progress) =>
      kit.hoop(
        vec3(spot.x, 8 + 10 * progress, spot.z),
        camDir,
        (10 + 34 * easeOut(progress)) * scale,
        2.4 * (1 - progress) + 0.5,
        kind === 'meteor' ? fire[0] : DUST[0],
        kind === 'meteor' ? fire[1] : DUST[1],
        0.75 * (1 - progress) ** 1.3,
        {
          erode: progress * 0.5,
          hot: 0.3,
          add: kind === 'meteor',
        },
      ),
    );
  }
  if (kind === 'meteor')
    (crater(kit, spot, radius * (main ? 1.15 : 0.9), scale, opts.glow || fire[0], seed, {
      rock: opts.rock || DARK_ROCK,
      n: main ? 14 : 5,
      up: 2,
      small: !main,
      smoke: main || kit.rnd(seed, 5) > 0.5,
    }),
      kit.blaze(vec3(spot.x, 6, spot.z), 10, 8 * scale, fire[0], fire[1], 28, 14 * scale, 0.7),
      kit.sparks(vec3(spot.x, 4, spot.z), 18, 4.8, opts.core || GLOW_ORANGE, palette[0], 24, {
        up: 1.1,
        len: 8,
        bounce: true,
      }),
      kit.spawn(10, (progress) =>
        kit.cone(
          vec3(spot.x, 0, spot.z),
          null,
          radius * 1.1 * (1 - 0.4 * progress),
          radius * 3.6 * easeOut(progress * 2.5),
          fire[0],
          fire[1],
          0.5 * (1 - progress) ** 1.4,
          {
            scroll: 4,
            erode: 0.3 + 0.6 * progress,
            hot: 0.3,
          },
        ),
      ),
      kit.embers?.(vec3(spot.x, 4, spot.z), main ? 12 : 6, [fire[0], opts.core || GLOW_ORANGE, WHITE, fire[1]], 80, {
        spread: radius,
        size: 1.4,
      }),
      target ||
        kit.spawn(60, (progress) => {
          const fade = progress > 0.7 ? 1 - (progress - 0.7) / 0.3 : 1,
            rockPos = vec3(spot.x, 3 * scale, spot.z),
            rockColors = opts.rock || DARK_ROCK;
          (kit.rock(rockPos, 7 * scale, rockColors[0], rockColors[1], fade, {
            pitch: 0.4,
            seed: (seed % 13) * 0.07,
          }),
            kit.flame(rockPos, 9 * scale, fire[0], fire[1], 0.35 * fade * (1 - progress), 0.4 + 0.5 * progress));
        }));
  else if (kind === 'bomb')
    (splashDrops(kit, vec3(spot.x, 3, spot.z), 18, 3.4, 30, palette, {
      size: 2.6 * scale,
    }),
      kit.spawn(60, (progress) =>
        kit.pool(
          vec3(spot.x, 0.6, spot.z),
          radius * 1.8 * (0.6 + 0.4 * easeOut(progress * 4)),
          palette[0],
          palette[3],
          0.6 * (1 - progress * progress),
          {
            erode: 0.3,
          },
        ),
      ),
      kit.spawn(14, (progress) =>
        drawRing(
          kit,
          vec3(spot.x, 2 + 6 * progress, spot.z),
          Y_AXIS,
          radius * (0.8 + 1.4 * easeOut(progress)),
          FOAM,
          palette[0],
          0.8 * (1 - progress),
          {
            add: false,
            erode: 0.2 + 0.5 * progress,
          },
        ),
      ),
      kit.billow(vec3(spot.x, 3, spot.z), 5, 6 * scale, FOAM, palette[1], 30, radius, 0.4, 0.6));
  else if (kind === 'ice') {
    const spireCount = main ? 5 : 2;
    (kit.spawn(56, (progress, age) => {
      const fade = progress > 0.8 ? (1 - progress) / 0.2 : 1;
      for (let i = 0; i < spireCount; i++) {
        // With a target all spires ring it; without one, the first stands in the middle.
        const angle = i * 1.257 + kit.rnd(seed, i),
          reach = i || target ? radius * (1.1 + 0.4 * kit.rnd(seed, i + 3)) : 0,
          tilt = vec3(kit.srnd(seed, i + 7) * 0.3, 1, kit.srnd(seed, i + 8) * 0.3).normalize(),
          height = (14 + 8 * kit.rnd(seed, i + 9)) * scale * easeOut(age / 3);
        kit.spire(
          vec3(spot.x + Math.cos(angle) * reach, -1, spot.z + Math.sin(angle) * reach),
          tilt,
          height * 0.24 + 0.5,
          height,
          ICE_ROCK[0],
          ICE_ROCK[1],
          0.95 * fade,
          {
            seed: i * 0.3,
          },
        );
      }
      kit.pool(vec3(spot.x, 0.6, spot.z), radius * 2, ICE_ROCK[1], [20, 50, 110], 0.6 * fade, {
        erode: 0.45,
      });
    }),
      after(kit, 52, () =>
        throwShards(kit, vec3(spot.x, 8, spot.z), 10, 3.4, 22, ICE_COLORS, {
          size: 2.6 * scale,
        }),
      ),
      throwShards(kit, vec3(spot.x, 6, spot.z), 8, 3.6, 20, ICE_COLORS, {
        size: 2.4 * scale,
      }),
      kit.billow(vec3(spot.x, 3, spot.z), 4, 6 * scale, SNOW[0], SNOW[1], 34, radius, 0.3, 0.6));
  } else
    kind === 'snow'
      ? (kit.spawn(72, (progress, age) => {
          const fade = progress > 0.75 ? (1 - progress) / 0.25 : 1,
            settle = easeOut(age / 4);
          for (let i = 0; i < 9; i++) {
            const angle = i * 0.7 + kit.rnd(seed, i),
              reach = radius * 1.5 * Math.sqrt(kit.rnd(seed, i + 4)),
              size = (5 + 5 * kit.rnd(seed, i + 8)) * scale;
            kit.rock(
              vec3(spot.x + Math.cos(angle) * reach, size * 0.4 + (1 - settle) * 10, spot.z + Math.sin(angle) * reach),
              [size * 1.3, size * 0.8, size],
              i % 3 ? SNOW_PACK[0] : ICE_ROCK[0],
              i % 3 ? SNOW_PACK[1] : ICE_ROCK[1],
              fade,
              {
                yaw: angle,
                seed: i * 0.17,
              },
            );
          }
          kit.pool(vec3(spot.x, 0.6, spot.z), radius * 2.4, SNOW_PACK[0], SNOW_PACK[1], 0.8 * fade, {
            erode: 0.35,
          });
        }),
        kit.billow(vec3(spot.x, 4, spot.z), 10, 9 * scale, SNOW_PACK[0], SNOW_PACK[1], 50, radius * 1.4, 0.4, 0.8),
        throwShards(kit, vec3(spot.x, 6, spot.z), 8, 3, 20, ICE_COLORS, {
          size: 2.2 * scale,
        }))
      : crater(kit, spot, radius * 0.9, scale, opts.glow || null, seed, {
          rock: opts.rock || STONE,
          smokeC: DUST,
          n: 12,
        });
}
/**
 * Drops one body of sky onto ground: it falls for opts.fall frames (11; 7 for a hanging load) from opts.from, from just over the
 * target for a hanging load, else from high up and to the left (meteors from higher), speeding up as it falls, or with opts.hop
 * along a straight line plus an arc that high; then it lands (landBody). Its size is opts.size (9) × scale, 0.8 of that for a side
 * body. It ends 2 above the ground for ice, else half its size up (plus a quarter of the target's height when it has a target).
 * use is not used.
 */
function dropBody(use, kit, opts, palette, ground, scale, seed, main, target, hit) {
  const size = (opts.size || 9) * scale * (main ? 1 : 0.8),
    fallFrames = opts.hang ? 7 : opts.fall || 11,
    jitter = kit.srnd(seed, 2),
    isMeteor = opts.body === 'meteor',
    start = opts.from
      ? opts.from.clone()
      : opts.hang
        ? vec3(ground.x + jitter * 4, (target ? kit.H(target) : 30) + 46, ground.z)
        : isMeteor
          ? vec3(ground.x - 44 - jitter * 26, 170 + 25 * kit.rnd(seed, 3), ground.z + kit.srnd(seed, 4) * 40)
          : vec3(ground.x - 40 - jitter * 20, 130 + 20 * kit.rnd(seed, 3), ground.z + kit.srnd(seed, 4) * 30),
    end = vec3(ground.x, opts.body === 'ice' ? 2 : size * 0.5 + (target ? kit.H(target) * 0.25 : 0), ground.z),
    dir = end.clone().sub(start).normalize(),
    trailKey = 'fall' + seed;
  (kit.spawn(fallFrames, (progress, age) => {
    const pos = opts.hop ? start.clone().lerp(end, progress) : start.clone().lerp(end, progress * (0.55 + 0.45 * progress));
    (opts.hop && (pos.y += Math.sin(progress * Math.PI) * opts.hop),
      drawFallingBody(kit, opts, palette, pos, size, dir, age, trailKey, seed));
  }),
    after(kit, fallFrames, () => landBody(kit, opts, palette, ground, scale, seed, main, dir, target, hit)));
}
/**
 * Rocks over the move's own 2D shapes (use.blobs, from track), one frame: for each shape 7–240 px across, two rocks (small shapes)
 * or 4–10 by its area, spread inside it, tumbling and bouncing, at most 22 in all (10 in lite mode); dust puffs under each every
 * third frame and a pebble every fifth. Shakes the camera a little when it drew any, and returns whether it did.
 */
function drawBlobRocks(use, kit, opts) {
  let drawn = 0;
  const frame = kit.frame,
    rockColors = opts.rock || STONE,
    maxRocks = kit.lite ? 10 : 22;
  for (const blob of use.blobs) {
    const size = Math.max(blob.w, blob.h);
    if (size < 7 || size > 240 || drawn >= maxRocks) continue;
    const perBlob = size <= 36 ? 2 : Math.max(4, Math.min(10, Math.round((blob.w * blob.h) / 520)));
    for (let j = 0; j < perBlob && drawn < maxRocks; j++, drawn++) {
      const angleRand = kit.rnd(use.seed, drawn * 3),
        reachRand = kit.rnd(use.seed, drawn * 3 + 1),
        angle = angleRand * TAU + frame * 0.1,
        reach = perBlob > 2 ? Math.sqrt(reachRand) * 0.42 : j * 0.3,
        bounce = Math.abs(Math.sin(frame * 0.35 + drawn * 1.7)) * 4,
        rockPos = kit.lift(blob.cx + Math.cos(angle) * blob.w * reach, blob.cy + Math.sin(angle) * blob.h * reach);
      ((rockPos.z += kit.srnd(use.seed, drawn + 50) * (perBlob > 2 ? 16 : 8)), (rockPos.y += bounce));
      const rockSize =
        Math.max(6, Math.min(16, perBlob > 2 ? Math.min(blob.w, blob.h) * 0.24 : size * 0.5)) *
        (0.7 + 0.6 * kit.rnd(use.seed, drawn * 3 + 2)) *
        (j ? 0.85 : 1.15);
      if (
        (kit.rock(rockPos, [rockSize * 1.15, rockSize, rockSize], rockColors[0], rockColors[1], 1, {
          yaw: frame * 0.3 + drawn,
          pitch: frame * 0.24 + drawn * 0.7,
          seed: (drawn % 7) * 0.13,
        }),
        frame % 3 === drawn % 3)
      ) {
        const dustPos = rockPos.clone().setY(Math.max(3, rockPos.y - rockSize * 0.5));
        kit.spawn(26, (progress) =>
          kit.puff(
            dustPos.clone().add(vec3(0, progress * 8, 0)),
            rockSize * (0.6 + 1.1 * progress),
            DUST[0],
            DUST[1],
            0.6 * (1 - progress),
            0.3 + 0.5 * progress,
            drawn,
          ),
        );
      }
      frame % 5 === drawn % 5 &&
        kit.debris(vec3(rockPos.x, 2, rockPos.z), 1, 1.4, rockColors[0], rockColors[1], 22, {
          size: 1.8,
          up: 1.4,
        });
    }
  }
  return (drawn && shake(kit, 0.12, null), drawn > 0);
}
/**
 * Builds a def for something falling from the sky onto the target (exported as sky; famH.js builds Rock Tomb with it). opts: colors
 * or type (the palette), body ('rock' by default, 'meteor', 'bomb', 'ice' or 'snow'; see drawFallingBody and landBody), n (bodies on
 * the first hit, 3), m (on each later hit, 1), size (9), fall (frames, 11), call (what the user does while waiting, default
 * callToSky), hang (the load hangs over the target first, drawHangingLoad), shower (once hit, a small meteor every shower frames),
 * track (rocks over the move's 2D shapes, drawBlobRocks), fire, core, rock, glow and hitC (colours), hideP (the hideParticles
 * filter, default isGlowing).
 * While live and before the first hit or miss, call runs each frame (and the hanging load shows); unless rocks were drawn or a load
 * hangs, a ring keeps closing on a dark pool at the target's feet. With shower, a fiery glow hangs high up to the left of the
 * target. A hit drops its bodies 3 frames apart: the first on the target, the others 1.4–2.7 radii around it, smaller. With
 * tracked rocks, a hit lands at once on the target (no fall) and throws rocks off its body. The first miss drops one body beside
 * the target. data.rocks counts the frames with tracked rocks, data.lastShower is the frame of the last shower meteor and
 * data.missShown marks the miss as shown.
 */
const sky = (opts = {}) => ({
  track: !!opts.track,
  hideParticles: opts.hideP || isGlowing,
  hideLights: () => true,
  frame(use, kit) {
    const palette = paletteFor(opts, use),
      target = use.t,
      data = use.data;
    if ((opts.track && drawBlobRocks(use, kit, opts) && (data.rocks = (data.rocks || 0) + 1), !!use.live)) {
      if (
        (!use.hits.length &&
          !use.missed &&
          ((opts.call || callToSky)(use, kit, palette, opts), opts.hang && drawHangingLoad(use, kit, palette, opts)),
        !data.rocks && !opts.hang)
      ) {
        const targetGround = kit.feet(target).setY(0.7),
          phase = (use.age * 0.045) % 1,
          radius = target.radius || 12,
          grow = Math.min(1, use.age / 12);
        (drawFlatRing(kit, targetGround, radius * (2.6 - 1.6 * phase), palette[1], palette[3], 0.6 * phase * grow, {
          erode: 0.25,
        }),
          kit.pool(targetGround, radius * 1.3, [16, 12, 20], [0, 0, 0], 0.4 * grow, {
            erode: 0.4,
          }));
      }
      if (opts.shower) {
        const fire = opts.fire || [palette[1], palette[3]],
          grow = Math.min(1, use.age / 16),
          glowPos = vec3(target.x - 40, 205, target.y),
          pulse = 0.85 + 0.15 * Math.sin(kit.frame * 0.5);
        if (
          (kit.bloom(glowPos, 70 * grow, fire[0], 0.22 * grow * pulse),
          kit.flare(glowPos, 40 * grow, opts.core || palette[1], fire[0], 0.4 * grow * pulse, kit.frame * 0.01),
          kit.shell(glowPos, [60 * grow, 14 * grow, 40 * grow], fire[0], fire[1], 0.35 * grow, {
            erode: 0.35,
            scroll: 2,
          }),
          kit.light(vec3(target.x, 90, target.y), fire[0], 0.5 * grow, 220),
          use.hits.length && kit.frame - (data.lastShower ?? -99) >= opts.shower)
        ) {
          data.lastShower = kit.frame;
          const showerSeed = use.seed + kit.frame * 13,
            angle = kit.rnd(showerSeed, 1) * TAU,
            reach = 40 + 70 * kit.rnd(showerSeed, 2);
          dropBody(
            use,
            kit,
            {
              ...opts,
              size: (opts.size || 9) * 0.55,
            },
            palette,
            vec3(target.x + Math.cos(angle) * reach, 0, target.y + Math.sin(angle) * reach),
            0.65,
            showerSeed,
            false,
            null,
            null,
          );
        }
      }
    }
  },
  hit(use, kit, hit) {
    const target = hit.t,
      palette = paletteFor(opts, use),
      data = use.data,
      scale = sizeOf(kit, target),
      seed = use.seed + hit.n * 53,
      radius = target.radius || 12;
    if (opts.track && data.rocks) {
      const dir = aim(kit, {
        f: use.f,
        t: target,
      });
      (landBody(kit, opts, palette, kit.feet(target), scale, seed, true, dir, target, hit),
        kit.debris(kit.body(target), kit.lite ? 3 : 6, 3.2, (opts.rock || STONE)[0], (opts.rock || STONE)[1], 50, {
          size: 5.5 * scale,
          up: 0.9,
          dir: dir,
          spread: 0.7,
          bounce: 0.5,
        }));
      return;
    }
    const count = hit.n === 0 ? (opts.n ?? 3) : (opts.m ?? 1);
    for (let i = 0; i < count; i++) {
      const angle = kit.rnd(seed, i * 5) * TAU,
        reach = i ? radius * (1.4 + 1.3 * kit.rnd(seed, i * 5 + 1)) : 0,
        ground = vec3(target.x + Math.cos(angle) * reach, 0, target.y + Math.sin(angle) * reach);
      after(kit, i * 3, () =>
        dropBody(
          use,
          kit,
          opts,
          palette,
          ground,
          i ? 0.7 * scale : scale,
          seed + i * 7,
          i === 0,
          i === 0 ? target : null,
          i === 0 ? hit : null,
        ),
      );
    }
  },
  miss(use, kit, hit) {
    if (use.data.missShown) return;
    use.data.missShown = true;
    const target = hit?.t || use.t,
      palette = paletteFor(opts, use),
      angle = kit.rnd(use.seed, 3) * TAU,
      reach = (target.radius || 12) * 1.8 + 18;
    dropBody(
      use,
      kit,
      opts,
      palette,
      vec3(target.x + Math.cos(angle) * reach, 0, target.y + Math.sin(angle) * reach),
      sizeOf(kit, target) * 0.8,
      use.seed + 99,
      true,
      null,
    );
  },
});
/**
 * sky's call for Rock Slide: seven grey rocks bob up and down around the user's feet, slowly turning, while four dust puffs circle
 * them. Everything grows in over the first 16 frames.
 */
function rockSlideCall(use, kit) {
  const user = use.f,
    feet = kit.feet(user),
    grow = Math.min(1, use.age / 16),
    ringRadius = (user.radius || 12) * 1.5 + 4;
  for (let i = 0; i < 7; i++) {
    const angle = i * 0.9 + kit.rnd(use.seed, i),
      reach = ringRadius * (0.6 + 0.6 * kit.rnd(use.seed, i + 20)),
      bob = Math.abs(Math.sin(use.age * 0.5 + i * 1.9)) * 7 * grow;
    kit.rock(
      vec3(feet.x + Math.cos(angle) * reach, 2 + bob, feet.z + Math.sin(angle) * reach),
      2 + 1.6 * kit.rnd(use.seed, i + 40),
      STONE[0],
      STONE[1],
      1,
      {
        yaw: angle + use.age * 0.15,
        seed: i * 0.1,
      },
    );
  }
  for (let i = 0; i < 4; i++) {
    const angle = i * 1.57 + kit.frame * 0.03;
    kit.puff(
      vec3(feet.x + Math.cos(angle) * ringRadius, 3, feet.z + Math.sin(angle) * ringRadius),
      5 + 2 * grow,
      DUST[0],
      DUST[1],
      0.4 * grow,
      0.4,
      i,
    );
  }
}
/**
 * sky's call for Eruption: a glowing lava pool at the user's feet and a lava cone pointing up from a vent near the top of the user,
 * with flames rising 90 units above it, a smoke billow every 3 frames and an orange light. Always uses LAVA_COLORS; palette is not
 * used.
 */
function eruptionCall(use, kit, palette) {
  const user = use.f,
    feet = kit.feet(user),
    height = kit.H(user),
    crown = kit.crown(user),
    vent = vec3(feet.x + (crown.x - feet.x) * 0.5, crown.y - height * 0.05, feet.z + (crown.z - feet.z) * 0.5),
    grow = Math.min(1, use.age / 12),
    frame = kit.frame;
  (kit.pool(vec3(feet.x, 0.7, feet.z), (user.radius || 12) * 1.8, LAVA_COLORS[0], LAVA_COLORS[3], 0.5 * grow, {
    add: true,
    erode: 0.45,
    hot: 0.4,
  }),
    kit.cone(vent, null, 7 + 3 * grow, 26 + 30 * grow, LAVA_COLORS[1], LAVA_COLORS[3], 0.55 * grow, {
      scroll: 4,
      erode: 0.35,
      hot: 0.3,
    }));
  for (let i = 0; i < 6; i++) {
    const rise = (use.age * 4 + i * 17) % 90,
      share = rise / 90;
    kit.flame(
      vent.clone().add(vec3(Math.sin(i * 2.3) * 6 * share, rise, Math.cos(i * 2.3) * 6 * share)),
      4 + 5 * share,
      LAVA_COLORS[1],
      LAVA_COLORS[3],
      0.6 * (1 - share),
      0.2 + 0.6 * share,
      i,
    );
  }
  (frame % 3 === 0 && kit.billow(vent.clone().add(vec3(0, 20, 0)), 1, 8, SMOKE[0], SMOKE[1], 40, 6, 0.8, 0.6),
    kit.light(vent, LAVA_COLORS[1], 0.8 * grow, 110));
}
/**
 * sky's call for Water Spout: a water column shoots up from the top of the user, 40–90 high and wider as the user has more HP
 * (it rises over the first 10 frames), wrapped in a foam sheath, with a ring of foam puffs and drops every 2 frames at its top and
 * a water pool at the user's feet. airHeight is worked out but not used.
 */
function waterSpoutCall(use, kit, palette) {
  const user = use.f,
    feet = kit.feet(user),
    height = kit.H(user),
    airHeight = Math.max(0, user.z || 0),
    hpShare = clamp01((user.hp ?? 1) / (user.maxHp || user.hpMax || user.hp || 1)),
    columnHeight = (40 + 50 * hpShare) * Math.min(1, use.age / 10),
    frame = kit.frame,
    base = kit.crown(user).add(vec3(0, -height * 0.08, 0)),
    top = base.clone().add(vec3(0, columnHeight, 0));
  (kit.pool(vec3(feet.x, 0.6, feet.z), (user.radius || 12) * 1.6, palette[0], palette[3], 0.55 * Math.min(1, use.age / 10), {
    erode: 0.3,
    scroll: 0.6,
  }),
    kit.flare(base, 10, FOAM, palette[0], 0.4, frame * 0.05));
  const columnRadius = 8 + 3 * hpShare;
  (kit.shape(
    'tube',
    base,
    [columnHeight, columnRadius, columnRadius],
    new THREE.Quaternion().setFromUnitVectors(X_AXIS, Y_AXIS),
    palette[0],
    palette[3],
    0.95,
    {
      add: false,
      mode: 1,
      head: 1.2,
      tail: -0.3,
      scroll: -3,
      tileU: columnHeight / 30,
      tileV: 2,
      seed: 0.2,
      hot: 0,
      erode: 0.05,
    },
  ),
    kit.shape(
      'tube',
      base,
      [columnHeight, columnRadius * 1.25, columnRadius * 1.25],
      new THREE.Quaternion().setFromUnitVectors(X_AXIS, Y_AXIS),
      FOAM,
      palette[1],
      0.6,
      {
        add: false,
        mode: 1,
        head: 1.2,
        tail: -0.3,
        scroll: -4.5,
        tileU: columnHeight / 22,
        tileV: 3,
        seed: 0.6,
        hot: 0.1,
        erode: 0.68,
      },
    ));
  for (let i = 0; i < 8; i++)
    kit.puff(
      top
        .clone()
        .add(
          vec3(
            Math.cos(i * 0.785 + frame * 0.1) * columnRadius * 1.2,
            Math.sin(frame * 0.3 + i) * 3,
            Math.sin(i * 0.785 + frame * 0.1) * columnRadius * 1.2,
          ),
        ),
      columnRadius * 1.1,
      FOAM,
      palette[1],
      0.75,
      0.3,
      i,
    );
  frame % 2 === 0 &&
    splashDrops(kit, top, 4, 2.2, 26, palette, {
      size: 2.4,
    });
}
/**
 * The wind-up for erupt's 'dig' kind (Dig), drawn each frame before the hit. While the user is above ground: dust thrown up at its
 * feet, a ring of six rocks and a dust billow every 3 frames; returns true, which stops erupt's own frame drawing. Once the user is
 * underground: a dust mound that heaves at its spot, five pebbles bobbing on it and, every 3 frames, a dark hole that fades over
 * 60 frames and a small dust billow; returns false so erupt also draws its target marks.
 */
function digWind(use, kit) {
  const user = use.f,
    feet = kit.feet(user).setY(0),
    radius = user.radius || 12,
    frame = kit.frame;
  if (!user.underground) {
    frame % 2 === 0 &&
      kit.debris(vec3(feet.x, 2, feet.z), 2, 2.2, DUST[0], DUST[1], 26, {
        size: 2.6,
        up: 1.8,
      });
    for (let i = 0; i < 6; i++) {
      const angle = i * 1.047 + use.seed;
      kit.rock(
        vec3(feet.x + Math.cos(angle) * radius * 1.2, 1.6, feet.z + Math.sin(angle) * radius * 1.2),
        3 + 1.5 * kit.rnd(use.seed, i),
        STONE[0],
        STONE[1],
        1,
        {
          yaw: angle,
          seed: i * 0.1,
        },
      );
    }
    return (frame % 3 === 0 && kit.billow(vec3(feet.x, 3, feet.z), 2, 6, DUST[0], DUST[1], 30, radius, 0.4, 0.6), true);
  }
  kit.rock(vec3(feet.x, 1, feet.z), [radius * 1.2, 5 + Math.sin(frame * 0.6), radius * 1.2], DUST[0], DUST[1], 1, {
    yaw: frame * 0.05,
    seed: 0.3,
  });
  for (let i = 0; i < 5; i++) {
    const angle = i * 1.3 + frame * 0.07,
      bob = Math.abs(Math.sin(frame * 0.5 + i * 1.3)) * 3;
    kit.rock(vec3(feet.x + Math.cos(angle) * radius * 0.7, 4 + bob, feet.z + Math.sin(angle) * radius * 0.7), 2.4, STONE[0], STONE[1], 1, {
      yaw: angle,
      seed: i * 0.2,
    });
  }
  if (frame % 3 === 0) {
    const holePos = vec3(feet.x, 0.55, feet.z);
    (kit.spawn(60, (progress) =>
      kit.pool(holePos, radius * 0.9, SCORCH[0], SCORCH[1], 0.75 * (1 - progress * progress), {
        erode: 0.35,
      }),
    ),
      kit.billow(vec3(feet.x, 3, feet.z), 1, 5, DUST[0], DUST[1], 26, radius * 0.6, 0.3, 0.6));
  }
  return false;
}
/**
 * count brown roots (64 frames) rise out of the ground on a ring 1.4–1.8 radius around centre and curl inward and up to about
 * height, growing over the first 10 frames, swaying a little, with a leaf on every third segment and two leaves at each tip. They
 * fade over the last quarter.
 */
function growRoots(kit, centre, radius, height, scale, seed, count) {
  kit.spawn(64, (progress, age) => {
    const grow = easeOut(Math.min(1, age / 10)),
      fade = progress > 0.75 ? 1 - (progress - 0.75) / 0.25 : 1,
      segments = 8,
      shown = Math.max(1, Math.round(segments * grow));
    for (let i = 0; i < count; i++) {
      const angle = (i * TAU) / count + kit.rnd(seed, i) * 0.5,
        reach = radius * (1.4 + 0.4 * kit.rnd(seed, i + 9)),
        thickness = (4.2 + 2 * kit.rnd(seed, i + 3)) * scale,
        sway = Math.sin(age * 0.15 + i) * 0.05;
      let previous = vec3(centre.x + Math.cos(angle) * reach, -2, centre.z + Math.sin(angle) * reach);
      for (let j = 1; j <= shown; j++) {
        const share = j / segments,
          inward = reach * (1 - 0.8 * Math.sin(share * Math.PI * 0.55)),
          curl = angle + share * 0.9 + sway,
          point = vec3(
            centre.x + Math.cos(curl) * inward,
            height * Math.sin(share * Math.PI * 0.62) * 1.05,
            centre.z + Math.sin(curl) * inward,
          );
        (solidTube(kit, previous, point, thickness * (1 - 0.6 * share), ROOT_BROWN[0], ROOT_BROWN[1], fade, {
          seed: i * 0.3 + j * 0.1,
        }),
          j % 3 === 2 &&
            kit.part('leaf', point.clone().add(vec3(0, thickness * 0.6, 0)), 3.6 * scale, GRASS_COLORS[0], GRASS_COLORS[3], fade, {
              add: false,
              rot: curl + j,
            }),
          (previous = point));
      }
      (kit.part('leaf', previous, 5 * scale, GRASS_COLORS[1], GRASS_COLORS[3], fade, {
        add: false,
        rot: angle + age * 0.05,
      }),
        kit.part('leaf', previous.clone().add(vec3(2, 2, 0)), 4 * scale, GRASS_COLORS[0], GRASS_COLORS[3], fade, {
          add: false,
          rot: angle + 2,
        }));
    }
  });
}
/**
 * The burst out of the ground under target for erupt, sized by sizeShare. On a miss (missed) the spot moves 2.4 radii back toward
 * the user and no strikeHit is drawn. Every kind shakes the camera and ends with a flat ring spreading over 18 frames.
 * - 'roots': growRoots, a green glow and cracks on the ground, dust, stones and leaves thrown up.
 * - 'dig': eight earth spires burst up in a ring and sink back over 56 frames, a crater, brown dust puffs climbing to 1.8 heights
 *   and flying earth rocks.
 * - 'magic': a 44-frame column of three cones in the palette with flame licks climbing it and two rings hovering on it, then
 *   sparks, embers, a glow, cracks and two rings on the ground, a scorch mark and smoke.
 * - 'lava' (the default, and any other kind): a 58-frame orange column with licks, a crater, dark rock spires leaning out with
 *   lava veins and flames at their tips, 3–6 small meteors thrown out of the column, embers, a big smoke cloud and six dark rock
 *   slabs tipping up around the spot.
 * The radius factor reads opts.kind, so with no kind set it is 1.2 (as for roots) and not lava's 2.
 */
function eruptAt(use, kit, target, opts, palette, index, sizeShare, missed, hit) {
  const dir = aim(kit, {
      f: use.f,
      t: target,
    }),
    ground = kit.feet(target).setY(0),
    scale = sizeOf(kit, target) * sizeShare,
    weight = hit ? hitWeight(kit, hit) : 0.3,
    radius =
      (target.radius || 12) *
      (opts.kind === 'lava' ? 2 : opts.kind === 'dig' ? 1.4 : opts.kind === 'magic' ? 1.6 : 1.2) *
      Math.sqrt(sizeShare),
    height = kit.H(target) * (opts.h || 1.8) * sizeShare,
    seed = use.seed + index * 71,
    glow = opts.glow || palette[1],
    kind = opts.kind || 'lava';
  if (
    (missed && ground.addScaledVector(dir, -radius * 2.4),
    shake(kit, (kind === 'lava' || kind === 'dig' ? 0.4 : 0.25) + 0.4 * weight, ground),
    kind === 'roots')
  )
    (growRoots(kit, ground, radius, height, scale * (opts.big || 1), seed, opts.n || 5),
      kit.spawn(40, (progress) => {
        (progress < 0.5 && glowPool(kit, ground, radius * 3, GRASS_COLORS[1], 0.25 * (1 - progress * 2)),
          drawDecal(kit, vec3(ground.x, 0.6, ground.z), radius * 2, 'cracks', [70, 52, 30], [20, 14, 8], 0.85 * (1 - progress * progress), {
            rot: seed,
          }));
      }),
      kit.billow(vec3(ground.x, 3, ground.z), 6, 7 * scale, DUST[0], DUST[1], 44, radius * 1.3, 0.4, 0.75),
      kit.debris(vec3(ground.x, 2, ground.z), 8, 2.4, STONE[0], STONE[1], 40, {
        size: 2.6 * scale,
        up: 1.4,
      }),
      throwBits(
        kit,
        vec3(ground.x, height * 0.8, ground.z),
        {
          cell: 'leaf',
          size: 3.4,
          ca: GRASS_COLORS[1],
          cb: GRASS_COLORS[3],
        },
        10,
        3,
        34,
        0.2,
      ));
  else if (kind === 'dig')
    (kit.spawn(56, (progress, age) => {
      const rise = easeOut(age / 4) * (progress > 0.7 ? 1 - ease((progress - 0.7) / 0.3) : 1),
        fade = progress > 0.85 ? (1 - progress) / 0.15 : 1;
      for (let i = 0; i < 8; i++) {
        const angle = i * 0.785 + kit.rnd(seed, i) * 0.5,
          reach = radius * (0.85 + 0.5 * kit.rnd(seed, i + 10)),
          spireHeight = height * (0.45 + 0.4 * kit.rnd(seed, i + 20)) * rise,
          base = vec3(ground.x + Math.cos(angle) * reach, -1, ground.z + Math.sin(angle) * reach);
        kit.spire(
          base,
          vec3(Math.cos(angle) * 0.5, 1, Math.sin(angle) * 0.5).normalize(),
          spireHeight * 0.34 + 0.5,
          spireHeight,
          EARTH_ROCK[0],
          EARTH_ROCK[1],
          fade,
          {
            seed: i * 0.2,
          },
        );
      }
    }),
      crater(kit, ground, radius, scale, null, seed, {
        rock: EARTH_ROCK,
        smokeC: DUST,
        n: 18,
        up: 2.2,
      }),
      kit.spawn(30, (progress, age, puffSeed) => {
        for (let i = 0; i < (kit.lite ? 7 : 14); i++) {
          const angle = i * 2.4 + kit.rnd(puffSeed, i),
            reach = radius * 0.5 * (0.3 + kit.rnd(puffSeed, i + 5)) * (1 + progress),
            puffY = height * (0.3 + 1.5 * kit.rnd(puffSeed, i + 9)) * easeOut(Math.min(1, age / 7)) * (1 - progress * 0.3);
          kit.puff(
            vec3(ground.x + Math.cos(angle) * reach, puffY, ground.z + Math.sin(angle) * reach),
            (6 + 5 * kit.rnd(puffSeed, i + 13)) * scale * (1 + progress),
            i % 3 ? [150, 120, 86] : [104, 82, 60],
            [62, 46, 30],
            0.95 * (1 - progress * progress),
            0.15 + 0.6 * progress,
            i,
          );
        }
      }),
      kit.debris(vec3(ground.x, 4, ground.z), kit.lite ? 5 : 10, 3.4, EARTH_ROCK[0], EARTH_ROCK[1], 54, {
        size: 4 * scale,
        up: 2.4,
        bounce: 0.45,
      }));
  else {
    const isMagic = kind === 'magic';
    if (
      (kit.spawn(isMagic ? 44 : 58, (progress, age) => {
        const rise = easeOut(Math.min(1, age / 6)),
          fade = progress > 0.6 ? 1 - (progress - 0.6) / 0.4 : 1,
          columnHeight = height * rise;
        (isMagic
          ? kit.cone(
              vec3(ground.x, -1, ground.z),
              null,
              radius * (1.3 + 0.3 * progress),
              columnHeight * 1.05,
              palette[3],
              [40, 8, 40],
              0.32 * fade,
              {
                add: false,
                scroll: 3,
                erode: 0.5 + 0.3 * progress,
                hot: 0,
                seed: 0.5,
              },
            )
          : kit.cone(
              vec3(ground.x, -1, ground.z),
              null,
              radius * (0.95 + 0.25 * progress),
              columnHeight * 1.15,
              [226, 86, 22],
              [92, 20, 8],
              0.75 * fade,
              {
                add: false,
                scroll: 4,
                erode: 0.42 + 0.4 * progress,
                hot: 0,
                seed: 0.9,
              },
            ),
          kit.cone(
            vec3(ground.x, -1, ground.z),
            null,
            radius * (1.1 + 0.3 * progress),
            columnHeight * 1.1,
            palette[0],
            palette[3],
            (isMagic ? 0.3 : 0.42) * fade,
            {
              scroll: 3.5,
              erode: 0.38 + 0.4 * progress,
              hot: isMagic ? 0.05 : 0.15,
              seed: 0.3,
            },
          ),
          kit.cone(
            vec3(ground.x, -1, ground.z),
            null,
            radius * 0.6,
            columnHeight * 1.25,
            isMagic ? palette[0] : palette[1],
            isMagic ? palette[3] : palette[0],
            (isMagic ? 0.16 : 0.45) * fade,
            {
              scroll: 5,
              erode: 0.35 + 0.5 * progress,
              hot: isMagic ? 0 : 0.4,
              seed: 0.7,
            },
          ));
        for (let i = 0; i < 14; i++) {
          const rand = kit.rnd(seed, i),
            climb = (rand * columnHeight + age * (2.4 + 2 * kit.rnd(seed, i + 30))) % Math.max(1, columnHeight),
            share = climb / Math.max(1, columnHeight),
            angle = i * 2.4 + age * 0.22 + share * 3,
            reach = radius * (0.95 - 0.5 * share) * (0.4 + 0.6 * kit.rnd(seed, i + 60)),
            lickReach = isMagic ? Math.max(reach, radius * 0.75) : reach;
          kit.lick(
            vec3(ground.x + Math.cos(angle) * lickReach, climb + 4, ground.z + Math.sin(angle) * lickReach),
            (7 - 3 * share) * scale,
            (15 - 4 * share) * scale,
            isMagic ? (i % 2 ? palette[1] : palette[0]) : palette[1],
            palette[3],
            (isMagic ? 0.34 : 0.75) * fade * (1 - share * 0.4),
            0.2 + 0.5 * share,
            angle * 0.1,
          );
        }
        if (isMagic)
          for (let i = 0; i < 2; i++)
            drawRing(
              kit,
              vec3(ground.x, 2 + columnHeight * (0.3 + 0.35 * i) + Math.sin(age * 0.2 + i) * 3, ground.z),
              Y_AXIS,
              radius * (1.25 - 0.3 * i),
              palette[1],
              palette[3],
              0.6 * fade,
              {
                scroll: 2,
                erode: 0.25,
              },
            );
        kit.light(vec3(ground.x, height * 0.5, ground.z), glow, 0.9 * fade, 130);
      }),
      kit.blaze(vec3(ground.x, height * 0.85, ground.z), 6, 8 * scale, palette[1], palette[3], 26, 10 * scale, 0.6),
      isMagic)
    )
      (kit.sparks(vec3(ground.x, height * 0.5, ground.z), 18, 3.4, palette[2], palette[1], 28, {
        up: 1.2,
        len: 7,
      }),
        kit.embers?.(vec3(ground.x, height * 0.3, ground.z), 16, [palette[1], palette[0], palette[2], palette[3]], 90, {
          spread: radius,
          rise: 0.5,
          size: 1.6,
        }),
        kit.spawn(90, (progress) => {
          (progress < 0.5 && glowPool(kit, ground, radius * 3, palette[1], 0.28 * (1 - progress * 2)),
            drawDecal(
              kit,
              vec3(ground.x, 0.7, ground.z),
              radius * 1.9,
              'cracks',
              [60, 24, 50],
              [16, 6, 14],
              0.85 * (1 - progress * progress),
              {
                rot: seed,
              },
            ));
          for (let i = 0; i < 2; i++)
            drawRing(
              kit,
              vec3(ground.x, 0.9 + i * 0.2, ground.z),
              Y_AXIS,
              radius * (1.5 + 0.5 * i),
              palette[i],
              palette[3],
              0.6 * (1 - progress) ** 1.5,
              {
                scroll: (i ? -1 : 1) * 1.2,
                erode: 0.2,
              },
            );
        }),
        kit.spawn(60, (progress) =>
          kit.pool(vec3(ground.x, 0.6, ground.z), radius * 1.6, SCORCH[0], SCORCH[1], 0.7 * (1 - progress * progress), {
            erode: 0.35,
          }),
        ),
        kit.billow(
          vec3(ground.x, height * 0.9, ground.z),
          4,
          6 * scale,
          mixColor(palette[3], SMOKE[0], 0.5),
          SMOKE[1],
          40,
          radius,
          0.6,
          0.5,
        ));
    else {
      (crater(kit, ground, radius, scale, glow, seed, {
        rock: DARK_ROCK,
        n: 12,
        up: 2,
      }),
        kit.spawn(64, (progress, age) => {
          const rise = easeOut(Math.min(1, age / 5)) * (progress > 0.72 ? 1 - ease((progress - 0.72) / 0.28) : 1),
            fade = progress > 0.9 ? (1 - progress) / 0.1 : 1;
          if (!(rise < 0.02))
            for (let i = 0; i < (kit.lite ? 4 : 7); i++) {
              const angle = i * 0.898 + kit.rnd(seed, i + 500) * 0.5,
                reach = radius * (0.7 + 0.45 * kit.rnd(seed, i + 510)),
                spireHeight = height * (0.4 + 0.35 * kit.rnd(seed, i + 520)) * rise,
                base = vec3(ground.x + Math.cos(angle) * reach, -1, ground.z + Math.sin(angle) * reach),
                tilt = vec3(Math.cos(angle) * 0.42, 1, Math.sin(angle) * 0.42).normalize(),
                tip = base.clone().addScaledVector(tilt, spireHeight);
              (kit.spire(base, tilt, spireHeight * 0.28 + 0.5, spireHeight, [74, 54, 50], [20, 13, 11], fade, {
                seed: i * 0.2,
              }),
                kit.tube(
                  base.clone().add(vec3(-Math.cos(angle) * 1.5, 1, -Math.sin(angle) * 1.5)),
                  tip,
                  1.1 * scale,
                  LAVA_COLORS[1],
                  LAVA_COLORS[3],
                  0.75 * fade * (1 - progress * 0.5),
                  {
                    add: true,
                    hot: 0.4,
                    scroll: 2,
                  },
                ),
                kit.lick(tip, 6 * scale, 14 * scale, LAVA_COLORS[1], LAVA_COLORS[3], 0.85 * fade * (1 - progress * 0.6), 0.25, angle * 0.1),
                age < 3 &&
                  kit.debris(tip, 2, 2.2, DARK_ROCK[0], DARK_ROCK[1], 34, {
                    size: 2.2 * scale,
                    up: 2.2,
                  }));
            }
        }));
      for (let i = 0; i < (kit.lite ? 3 : 6); i++) {
        const angle = kit.rnd(seed, i + 400) * TAU,
          reach = radius * (1.6 + 2.2 * kit.rnd(seed, i + 410));
        after(kit, 2 + i * 2, () =>
          dropBody(
            use,
            kit,
            {
              body: 'meteor',
              fire: [LAVA_COLORS[1], LAVA_COLORS[3]],
              rock: DARK_ROCK,
              size: 4,
              fall: 14,
              hop: height * 1.4,
              from: vec3(ground.x, height * 0.9, ground.z),
            },
            LAVA_COLORS,
            vec3(ground.x + Math.cos(angle) * reach, 0, ground.z + Math.sin(angle) * reach),
            0.6,
            seed + i * 31,
            false,
            null,
            null,
          ),
        );
      }
      (kit.embers?.(vec3(ground.x, height * 0.4, ground.z), 16, LAVA_COLORS, 90, {
        spread: radius,
        rise: 0.5,
        size: 1.6,
      }),
        kit.billow(vec3(ground.x, height * 0.95, ground.z), 7, 9 * scale, SMOKE[0], SMOKE[1], 80, radius * 0.8, 0.9, 0.8, {
          curl: 0.8,
        }),
        kit.spawn(70, (progress, age) => {
          const rise = easeOut(age / 5) * (progress > 0.75 ? 1 - ease((progress - 0.75) / 0.25) : 1);
          for (let i = 0; i < 6; i++) {
            const angle = i * 1.047 + kit.rnd(seed, i + 70) * 0.5,
              reach = radius * (1.35 + 0.3 * kit.rnd(seed, i + 76)),
              size = (8 + 4 * kit.rnd(seed, i + 82)) * scale;
            rise < 0.03 ||
              kit.rock(
                vec3(ground.x + Math.cos(angle) * reach, size * 0.32 * rise, ground.z + Math.sin(angle) * reach),
                [size, size * 0.34, size * 0.8],
                DARK_ROCK[0],
                DARK_ROCK[1],
                1,
                {
                  yaw: -angle,
                  pitch: 0.75 * rise,
                  seed: i * 0.2,
                },
              );
          }
        }));
    }
  }
  (missed ||
    kit.strikeHit(
      kit.body(target),
      kind === 'magic'
        ? [palette[1], palette[1], palette[0], palette[3]]
        : kind === 'lava'
          ? [palette[0], palette[0], palette[1], palette[3]]
          : palette,
      (kind === 'lava' ? 0.7 : 1.1) * scale,
      Y_AXIS,
      {
        ring: false,
        smoke: false,
        h: hit,
      },
    ),
    kit.spawn(18, (progress) =>
      drawFlatRing(kit, vec3(ground.x, 0.8, ground.z), 8 + 46 * scale * easeOut(progress), glow, palette[3], 0.8 * (1 - progress) ** 1.3, {
        erode: progress * 0.5,
      }),
    ));
}
/**
 * Builds a def for something bursting out of the ground under the target (exported as erupt; famH.js uses it too). opts: colors
 * or type (the palette), kind ('lava', 'dig', 'magic' or 'roots'; see eruptAt), h (height in target heights, 1.8), glow (colour),
 * big and n (root size and count), line (a glowing crack runs along the ground from the user to the target over 24 frames), wind
 * (the user's wind-up, called each frame), hideP, hideGround.
 * While live and before the first hit or miss: a dark pool grows at the target's feet over 20 frames with five glowing cracks
 * spreading out of it and a pebble popping up every 3 frames; 'magic' adds six flame licks circling the pool. Dig draws digWind
 * first and skips all this while the user is above ground. Each hit bursts at full size; the first miss bursts once at 0.6 size,
 * back toward the user.
 */
const erupt = (opts = {}) => ({
  hideParticles: opts.hideP || isGlowing,
  hideLights: () => true,
  hideGround: opts.hideGround,
  frame(use, kit) {
    const palette = paletteFor(opts, use),
      target = use.t,
      user = use.f;
    if (!use.live || use.hits.length || use.missed || (opts.kind === 'dig' && digWind(use, kit))) return;
    opts.wind && opts.wind(use, kit, palette);
    const glow = opts.glow || palette[1],
      targetGround = kit.feet(target).setY(0.5),
      grow = Math.min(1, use.age / 20),
      radius = (target.radius || 12) * 1.5,
      frame = kit.frame;
    kit.pool(targetGround, radius * (0.5 + 0.6 * grow), mixColor(palette[3], [20, 14, 10], 0.5), [10, 8, 6], 0.55 * grow, {
      erode: 0.35,
    });
    for (let i = 0; i < 5; i++) {
      const angle = i * 1.257 + use.seed,
        crackEnd = vec3(
          targetGround.x + Math.cos(angle) * radius * (0.5 + grow),
          0.6,
          targetGround.z + Math.sin(angle) * radius * (0.5 + grow),
        );
      kit.crack(targetGround.clone().setY(0.6), crackEnd, 2.2, glow, palette[3], 0.9 * grow, {
        add: true,
        head: grow * 1.2,
        hot: 0.5,
      });
    }
    if (opts.line) {
      const userGround = kit.feet(user).setY(0.7),
        along = Math.min(1, use.age / 24),
        front = userGround.clone().lerp(targetGround.clone().setY(0.7), along);
      (kit.crack(userGround.clone().setY(0.5), front.clone().setY(0.5), 6, SCORCH[0], SCORCH[1], 0.8, {
        erode: 0.2,
      }),
        kit.crack(userGround, front, 2.6, glow, palette[3], 0.9, {
          add: true,
          hot: 0.5,
          scroll: 1,
        }));
    }
    if (opts.kind === 'magic')
      for (let i = 0; i < 6; i++) {
        const angle = i * 1.047 + frame * 0.08,
          rise = (frame * 0.06 + i * 0.37) % 1;
        kit.lick(
          vec3(targetGround.x + Math.cos(angle) * radius, 4 + rise * 6, targetGround.z + Math.sin(angle) * radius),
          6,
          12 * (1 - rise * 0.5),
          i % 2 ? palette[1] : palette[0],
          palette[3],
          0.7 * grow * (1 - rise),
          0.2 + 0.6 * rise,
          angle,
        );
      }
    frame % 3 === 0 &&
      kit.debris(targetGround, 1, 0.8, STONE[0], STONE[1], 16, {
        size: 1.4,
        up: 1.6,
      });
  },
  hit(use, kit, hit) {
    eruptAt(use, kit, hit.t, opts, paletteFor(opts, use), hit.n, 1, false, hit);
  },
  miss(use, kit, hit) {
    use.data.missShown ||
      ((use.data.missShown = true), eruptAt(use, kit, hit?.t || use.t, opts, paletteFor(opts, use), 0, 0.6, true, null));
  },
});
/**
 * erupt's wind for Mystical Fire: a flame and a lick burn at the user's hand inside two small rings that face the target and spin
 * opposite ways, growing over 10 frames, with a few sparks every 3 frames.
 */
function mysticalFireWind(use, kit, palette) {
  const hand = fromOf(kit, use.f, 'hand'),
    grow = Math.min(1, use.age / 10),
    frame = kit.frame,
    dir = aim(kit, use);
  (kit.flame(hand, 4 + 3 * grow, palette[1], palette[3], 0.6, 0.3, frame * 0.1),
    kit.lick(hand.clone().add(vec3(0, 2, 0)), 3 + 2 * grow, 7 + 4 * grow, palette[0], palette[3], 0.6, 0.3, Math.sin(frame * 0.2) * 0.3),
    kit.bloom(hand, 9, palette[1], 0.16),
    drawRing(kit, hand.clone().addScaledVector(dir, 3), dir, 6 + 2 * grow, palette[1], palette[3], 0.7 * grow, {
      scroll: 2.5,
      erode: 0.2,
    }),
    drawRing(kit, hand.clone().addScaledVector(dir, 3), dir, 4 + 1.5 * grow, palette[0], palette[3], 0.6 * grow, {
      scroll: -3,
      erode: 0.3,
    }),
    frame % 3 === 0 &&
      kit.sparks(hand, 2, 1.4, palette[2], palette[1], 12, {
        len: 3,
        up: 0.6,
      }));
}
/**
 * erupt's wind for Drum Beating: a green ring beats out from the user's feet about every 11 frames with a puff of dust at each beat,
 * and a row of up to six root stubs pops out of the ground from the user toward the target (reaching it after 26 frames), bobbing
 * in a wave. palette is not used.
 */
function drumBeatingWind(use, kit, palette) {
  const user = use.f,
    userGround = kit.feet(user).setY(0.7),
    phase = (use.age * 0.09) % 1,
    radius = (user.radius || 12) * 1.4,
    targetGround = kit.feet(use.t).setY(0.6),
    reach = Math.min(1, use.age / 26);
  (drawFlatRing(kit, userGround, radius * (0.6 + 1.6 * phase), GRASS_COLORS[1], ROOT_BROWN[1], 0.8 * (1 - phase), {
    erode: 0.2,
  }),
    phase < 0.1 && kit.billow(vec3(userGround.x, 3, userGround.z), 2, 5, DUST[0], DUST[1], 24, radius, 0.3, 0.5));
  for (let i = 1; i <= 6; i++) {
    const share = i / 6;
    if (share > reach) break;
    const point = userGround.clone().lerp(targetGround, share),
      bob = Math.abs(Math.sin(use.age * 0.4 - i * 0.9)) * 6;
    solidTube(kit, point.clone().setY(-1), point.clone().add(vec3(0, 3 + bob, 0)), 2.6, ROOT_BROWN[0], ROOT_BROWN[1], 1);
  }
}
/**
 * Builds a def for a whirling column standing on the target, or on the user with at: 'user' (exported as storm; famH.js uses it
 * too). It fades in over 12 frames, grows to full height over 18 and fades out over 24 frames after the move ends. opts:
 * - colors or type: the palette. R and H: radius and height in host radii and heights (1.5 and 1.6). spin: turning speed (0.2).
 *   widen: how much wider the top is (0.6; above 0.3 the sheath is a funnel opening upward, else a cone).
 * - follow: stand on the move's 2D shapes (see the frame hook); 'lead' picks the one nearest the target, true the biggest.
 * - pool and poolAdd: a pool under the column. sheath (colours, or false for none) and solid (opaque, stronger sheath).
 * - bits: sets of drawBit things spiralling up the column ({n, rise, rev, in, ...}). core: puffs stacked up the middle. ropes,
 *   ropeC, ropeW: flame ropes winding up with a trail running up each. cap: a ring of cloud puffs on top. skirt: puffs swirling the
 *   other way round the base. flames: licks ringing the base. rumble: camera shake while live after 8 frames.
 * - feed and feedFrom ('mouth', another part, or 'wings' for both wings): while live, a stream of feed bits curves from the user
 *   into the column. light: colour, or false for no light.
 * - onHit(use, kit, hit, palette, body, scale): extra drawing on each hit. burst: when the move ends, the first bit set bursts out
 *   of the column with a ring (and stones, dust and a shake with skirt).
 */
const storm = (opts = {}) => ({
  track: !!opts.follow,
  hideParticles: () => true,
  hideLights: () => true,
  frame(use, kit) {
    const frame = kit.frame,
      data = use.data,
      palette = paletteFor(opts, use),
      host = opts.at === 'user' ? use.f : use.t,
      fadeOut = endProgress(use, kit, 24);
    if (fadeOut >= 1) return;
    if (use.live) {
      let goal = kit.feet(host).setY(0);
      if (opts.follow) {
        // data.v0 maps each 2D shape (by its visual, blob.v) to the ground point under its foot when first seen. Once any shape
        // 40–260 across has moved over 25 from there, data.moved is set and the column keeps following the shapes for good;
        // otherwise it follows them only for 60 frames after it first shows, then goes back to the host's feet.
        const firstSeen = (data.v0 ||= new Map());
        let best = null;
        for (const blob of use.blobs) {
          if (Math.max(blob.w, blob.h) <= 40 || Math.max(blob.w, blob.h) >= 260) continue;
          const blobFoot = kit.lift(blob.cx, blob.y1);
          firstSeen.has(blob.v) || firstSeen.set(blob.v, blobFoot.clone());
          const firstPos = firstSeen.get(blob.v);
          if ((Math.hypot(blobFoot.x - firstPos.x, blobFoot.z - firstPos.z) > 25 && (data.moved = true), opts.follow === 'lead')) {
            const target = use.t,
              targetY = target.y - (target.z || 0) - (target.bodyH || 30) * 0.5,
              nearX = Math.max(blob.x0, Math.min(blob.x1, target.x)),
              nearY = Math.max(blob.y0, Math.min(blob.y1, targetY)),
              gap = Math.hypot(nearX - target.x, nearY - targetY);
            (!best || gap < best.dd) &&
              (best = {
                bl: blob,
                p: kit.lift(nearX, blob.y1),
                dd: gap,
              });
          } else
            (!best || blob.w * blob.h > best.bl.w * best.bl.h) &&
              (best = {
                bl: blob,
                p: blobFoot,
              });
        }
        if (
          (best && (data.moved || use.age - (data.seen ?? use.age) < 60)
            ? (goal = vec3(best.p.x, 0, best.p.z))
            : !best && data.moved && data.c && (goal = data.c.clone()),
          // Draw nothing while waiting (up to 90 frames, until a hit) for the first 2D shape; data.seen is the age it showed.
          !best && data.seen == null && use.age < 90 && !use.hits.length)
        ) {
          data.c = null;
          return;
        }
        data.seen ??= use.age;
      }
      // data.c (the column's centre) eases toward the goal; the host's size is kept so the column can still be drawn after the end.
      ((data.c = data.c ? data.c.lerp(goal, 0.3) : goal), (data.Rt = host.radius || 12), (data.Ht = kit.H(host)));
    }
    const centre = data.c;
    if (!centre) return;
    const shownAge = use.age - (data.seen || 0),
      alpha = Math.min(1, shownAge / 12) * (1 - fadeOut * fadeOut),
      grow = easeOut(shownAge / 18),
      radius = data.Rt * (opts.R || 1.5) + 6,
      height = (data.Ht * (opts.H || 1.6) + 20) * grow,
      spin = opts.spin || 0.2,
      widen = opts.widen ?? 0.6,
      swirlPoint = (rise, angle, reach) =>
        vec3(
          centre.x + Math.cos(angle) * reach + Math.sin(frame * 0.07 + rise * 3) * 5 * rise,
          1 + rise * height,
          centre.z + Math.sin(angle) * reach + Math.cos(frame * 0.06 + rise * 2.4) * 5 * rise,
        ),
      radiusAt = (rise) => radius * (1 + widen * rise * rise);
    if (
      (opts.pool &&
        kit.pool(vec3(centre.x, 0.6, centre.z), radius * 1.5, opts.pool[0], opts.pool[1], 0.65 * alpha, {
          erode: 0.3,
          add: !!opts.poolAdd,
          scroll: 0.6,
        }),
      drawFlatRing(kit, vec3(centre.x, 0.8, centre.z), radius * 1.25, palette[1], palette[3], 0.45 * alpha, {
        scroll: 1.2,
        erode: 0.2,
      }),
      opts.sheath !== false)
    ) {
      const sheath = opts.sheath || [palette[1], palette[3]];
      widen > 0.3
        ? kit.cone(
            vec3(centre.x, height + 1, centre.z),
            DOWN,
            radiusAt(1) * 1.05,
            height,
            sheath[0],
            sheath[1],
            (opts.solid ? 0.35 : 0.2) * alpha,
            {
              add: !opts.solid,
              scroll: -2.5,
              erode: 0.55,
              hot: 0,
              tileU: 2,
            },
          )
        : kit.cone(
            vec3(centre.x, 0, centre.z),
            null,
            radius * 1.15,
            height * 1.15,
            sheath[0],
            sheath[1],
            (opts.solid ? 0.35 : 0.2) * alpha,
            {
              add: !opts.solid,
              scroll: 2.5,
              erode: 0.55,
              hot: 0,
              tileU: 2,
            },
          );
    }
    for (let setIndex = 0; setIndex < (opts.bits || []).length; setIndex++) {
      const bit = opts.bits[setIndex];
      for (let i = 0; i < bit.n; i++) {
        const randA = kit.rnd(use.seed + setIndex * 999, i * 3),
          randB = kit.rnd(use.seed + setIndex * 999, i * 3 + 1),
          rise = (randA + frame * (bit.rise ?? 0.012) * (0.7 + 0.6 * randB)) % 1,
          angle = frame * spin * (1.2 - 0.5 * rise) * (bit.rev ? -1 : 1) + i * 2.4 + randB * 3,
          reach = radiusAt(rise) * (bit.in ?? 0.75 + 0.45 * randB);
        drawBit(
          kit,
          bit,
          swirlPoint(rise, angle, reach),
          alpha * Math.min(1, rise * 8) * Math.min(1, (1 - rise) * 5),
          i,
          frame,
          angle,
          rise,
        );
      }
    }
    if (opts.core)
      for (let i = 0; i < 6; i++) {
        const puffY = (height * (i + 0.5)) / 6,
          angle = frame * 0.05 + i * 1.9;
        kit.puff(
          vec3(centre.x + Math.cos(angle) * radius * 0.25, puffY, centre.z + Math.sin(angle) * radius * 0.25),
          radius * (0.55 - (0.25 * i) / 6) + 4,
          opts.core[0],
          opts.core[1],
          0.6 * alpha,
          0.3,
          i + frame * 0.01,
        );
      }
    if (opts.ropes) {
      const ropeCount = opts.ropes,
        ropeColors = opts.ropeC || [palette[1], palette[0], palette[3]];
      for (let rope = 0; rope < ropeCount; rope++) {
        const startAngle = (rope * TAU) / ropeCount,
          knots = kit.lite ? 6 : 11;
        for (let knot = 0; knot < knots; knot++) {
          const share = knot / (knots - 1),
            angle = startAngle + frame * spin * 1.1 + share * TAU * 0.9,
            reach = radiusAt(share) * 0.95,
            point = swirlPoint(share, angle, reach);
          kit.lick(
            point,
            (8 - 3 * share) * (opts.ropeW || 1),
            (13 - 3 * share) * (opts.ropeW || 1),
            knot % 3 === 0 ? ropeColors[0] : ropeColors[1],
            ropeColors[2],
            0.62 * alpha * Math.min(1, (1 - share) * 4),
            0.15 + 0.5 * share,
            angle,
          );
        }
        const headShare = (frame * 0.02 + rope / ropeCount) % 1,
          headPos = swirlPoint(headShare, startAngle + frame * spin * 1.1 + headShare * TAU * 0.9, radiusAt(headShare) * 0.95);
        kit.trail(
          'rope' + use.id + rope + '-' + Math.floor(frame * 0.02 + rope / ropeCount),
          headPos,
          3.2 * (opts.ropeW || 1),
          ropeColors[0],
          ropeColors[2],
          14,
        );
      }
    }
    if (opts.cap)
      for (let i = 0; i < 12; i++) {
        const angle = i * 0.524 + frame * spin * 0.5,
          reach = radiusAt(1) * (0.7 + 0.35 * Math.sin(i * 1.7)),
          puffPos = vec3(
            centre.x + Math.cos(angle) * reach,
            height + 6 + Math.sin(frame * 0.05 + i) * 3,
            centre.z + Math.sin(angle) * reach,
          );
        kit.puff(puffPos, radiusAt(1) * 0.42, opts.cap[0], opts.cap[1], 0.9 * alpha, 0.2, i + frame * 0.01);
      }
    if (opts.skirt)
      for (let i = 0; i < 12; i++) {
        const angle = i * 0.524 - frame * spin * 1.3,
          reach = radius * (1.3 + 0.25 * Math.sin(frame * 0.1 + i)),
          puffPos = vec3(centre.x + Math.cos(angle) * reach, 4 + 3 * Math.sin(frame * 0.13 + i * 2), centre.z + Math.sin(angle) * reach);
        kit.puff(puffPos, 9 + 3 * Math.sin(i * 2.1), opts.skirt[0], opts.skirt[1], 0.75 * alpha, 0.3, i * 3 + frame * 0.02);
      }
    if ((opts.rumble && use.live && use.age > 8 && shake(kit, opts.rumble, centre), opts.flames))
      for (let i = 0; i < 9; i++) {
        const angle = i * 0.698 - frame * 0.06,
          rise = (frame * 0.05 + i * 0.37) % 1,
          flameHeight = (14 + 10 * kit.rnd(use.seed, i)) * (0.6 + 0.6 * rise);
        kit.lick(
          vec3(centre.x + Math.cos(angle) * radius, flameHeight * 0.45, centre.z + Math.sin(angle) * radius),
          7,
          flameHeight,
          opts.flames[0],
          opts.flames[1],
          0.7 * alpha * (1 - rise * 0.7),
          0.2 + 0.6 * rise,
          angle,
        );
      }
    if (opts.feed && use.live) {
      const feed = opts.feed,
        feedFrom = opts.feedFrom || 'mouth',
        sourceA = fromOf(kit, use.f, feedFrom === 'wings' ? 'wingR' : feedFrom),
        sourceB = feedFrom === 'wings' ? fromOf(kit, use.f, 'wingL') : sourceA,
        sink = vec3(centre.x, data.Ht * 0.5, centre.z),
        side = perp(aim(kit, use));
      if (use.age < 40 || frame % 2 === 0)
        for (const source of sourceA === sourceB ? [sourceA] : [sourceA, sourceB])
          (kit.bloom(source, 7, feed.ca, 0.18),
            kit.part(
              feed.cell === 'lick' ? 'flame' : feed.cell === 'drop' ? 'drop' : 'soft',
              source,
              5 + Math.sin(frame * 0.5) * 1.2,
              feed.ca,
              feed.cb,
              0.6,
              {
                add: feed.cell !== 'drop',
                rot: frame * 0.2,
              },
            ));
      for (let i = 0; i < (feed.n || 8); i++) {
        const source = i % 2 ? sourceB : sourceA,
          share = (frame * 0.04 + i / (feed.n || 8)) % 1,
          point = source
            .clone()
            .lerp(sink, share)
            .addScaledVector(side, Math.sin(share * 6 + i * 2) * 8)
            .add(vec3(0, Math.sin(share * Math.PI) * 10 + Math.cos(share * 5 + i) * 4, 0));
        drawBit(
          kit,
          feed,
          point,
          alpha * Math.min(1, share * 6) * Math.min(1, (1 - share) * 6),
          i,
          frame,
          Math.atan2(sink.z - source.z, sink.x - source.x) - Math.PI / 2,
          share,
        );
      }
    }
    opts.light !== false && kit.light(vec3(centre.x, height * 0.5, centre.z), opts.light || palette[1], 0.55 * alpha, 120);
  },
  // Even hits flash a strike (with a ring every fourth hit), odd hits only throw sparks; the first bit set flies off the body.
  hit(use, kit, hit) {
    const palette = paletteFor(opts, use),
      target = hit.t,
      body = kit.body(target),
      scale = sizeOf(kit, target),
      firstBit = (opts.bits || [])[0];
    (hit.n % 2 === 0
      ? kit.strikeHit(body, palette, 0.75 * scale, null, {
          smoke: false,
          ring: hit.n % 4 === 0,
          h: hit,
        })
      : kit.sparks(body, 5, 3, palette[2], palette[1], 14, {
          len: 6,
        }),
      firstBit && throwBits(kit, body, firstBit, 6, 3, 22),
      opts.onHit && opts.onHit(use, kit, hit, palette, body, scale));
  },
  end(use, kit) {
    const data = use.data,
      firstBit = (opts.bits || [])[0];
    if (!opts.burst || !data.c || !firstBit) return;
    const burstPos = vec3(data.c.x, (data.Ht || 30) * 0.6, data.c.z);
    (throwBits(kit, burstPos, firstBit, 18, 4.5, 34, 0.4),
      kit.spawn(18, (progress) =>
        drawFlatRing(
          kit,
          vec3(data.c.x, 0.8, data.c.z),
          10 + 50 * easeOut(progress),
          paletteFor(opts, use)[1],
          paletteFor(opts, use)[3],
          0.7 * (1 - progress) ** 1.3,
          {
            erode: progress * 0.5,
          },
        ),
      ),
      opts.skirt &&
        (kit.debris(vec3(data.c.x, 20, data.c.z), 8, 3.4, STONE[0], STONE[1], 50, {
          size: 3.4,
          up: 1.2,
          bounce: 0.45,
        }),
        kit.billow(vec3(data.c.x, 6, data.c.z), 8, 10, opts.skirt[0], opts.skirt[1], 50, 26, 0.3, 0.7, {
          curl: 1,
        }),
        shake(kit, 0.35, burstPos)));
  },
});
/**
 * One frame of a round wave: a ring of water puffs of the given radius around centre, each topped by a foam puff and bobbing a
 * little (crest up to 46 high, taller on wider rings), over a flat foam ring on the ground. Draws nothing below alpha 0.01.
 */
function waveRing(kit, centre, radius, alpha, frame, palette, foam) {
  if (alpha <= 0.01) return;
  const crest = Math.min(46, 14 + radius * 0.14) * alpha,
    count = Math.max(12, Math.min(kit.lite ? 18 : 32, Math.round(radius / 6))),
    spacing = (radius * TAU) / count;
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * TAU + frame * 0.008,
      height = crest * (0.85 + 0.15 * Math.sin(frame * 0.35 + i * 1.3)),
      puffX = centre.x + Math.cos(angle) * radius,
      puffZ = centre.z + Math.sin(angle) * radius;
    (kit.puff(
      vec3(puffX, height * 0.45, puffZ),
      spacing * 0.55 + height * 0.3,
      mixColor(palette[3], palette[0], 0.5),
      palette[3],
      0.9 * alpha,
      0.08,
      i + frame * 0.01,
    ),
      kit.puff(vec3(puffX, height * 0.95, puffZ), spacing * 0.4 + 3, foam, palette[1], 0.95 * alpha, 0.22, i * 2 + frame * 0.02));
  }
  drawFlatRing(kit, vec3(centre.x, 0.8, centre.z), radius, foam, palette[0], 0.7 * alpha, {
    erode: 0.25,
  });
}
/**
 * One frame of a breaking wave wall at front, rolling along dir: 11 columns across width, tallest in the middle (the ends are 45%
 * lower and lag 16 behind). Each column is a stack of water puffs leaning forward, two darker puffs behind, a foam crest and lip
 * and (every other column) a foam puff on the face. Tubes join the crests and the lips, with a thin foam line over the crests when
 * foam is FOAM. One random lip throws drops each frame, and a foamy disc lies on the ground under the wall, just behind front.
 */
function waveWall(kit, front, dir, width, height, frame, alpha, palette, foam, cell, seed, openAt = () => 1) {
  const side = perp(dir),
    columns = 11,
    crests = [],
    lips = [];
  for (let i = 0; i < columns; i++) {
    const across = (i - (columns - 1) / 2) / ((columns - 1) / 2),
      base = front
        .clone()
        .addScaledVector(side, (across * width) / 2)
        .addScaledVector(dir, -Math.abs(across) * 16),
      columnHeight = height * (1 - 0.45 * across * across) * (0.88 + 0.12 * Math.sin(frame * 0.35 + i * 1.3)) * openAt(base.x, base.z);
    if (((base.y = 0), columnHeight < 2)) {
      (crests.push(null), lips.push(null));
      continue;
    }
    for (let j = 0; j < 5; j++) {
      const puffHeight = (columnHeight * (j + 0.4)) / 5,
        share = puffHeight / columnHeight,
        puffPos = base
          .clone()
          .addScaledVector(dir, -(1 - share) * columnHeight * 0.55 + share * share * columnHeight * 0.18)
          .setY(puffHeight),
        puffSize = (width / columns) * 0.75 + columnHeight * (0.24 - 0.08 * share);
      kit.puff(
        puffPos,
        puffSize,
        mixColor(palette[3], palette[0], 0.35 + 0.6 * share),
        palette[3],
        0.95 * alpha,
        0.08,
        i * 3 + j + frame * 0.01,
      );
    }
    for (let j = 0; j < 2; j++)
      kit.puff(
        base
          .clone()
          .addScaledVector(dir, -columnHeight * (0.9 + 0.5 * j))
          .setY(columnHeight * (0.25 - 0.1 * j)),
        (width / columns) * 0.8 + columnHeight * 0.2,
        palette[3],
        mixColor(palette[3], [0, 0, 20], 0.5),
        0.9 * alpha,
        0.15,
        i + j * 5,
      );
    const crestPos = base
        .clone()
        .addScaledVector(dir, columnHeight * 0.24)
        .setY(columnHeight * 0.97),
      lipPos = base
        .clone()
        .addScaledVector(dir, columnHeight * 0.56)
        .setY(columnHeight * 0.66),
      facePos = base
        .clone()
        .addScaledVector(dir, columnHeight * 0.62)
        .setY(columnHeight * 0.42);
    (crests.push(crestPos),
      lips.push(lipPos),
      kit.puff(crestPos.clone().add(vec3(0, 2, 0)), (width / columns) * 0.6 + 3.5, foam, palette[1], 0.97 * alpha, 0.22, i + frame * 0.02),
      kit.puff(lipPos, (width / columns) * 0.45 + 2.5, foam, palette[1], 0.9 * alpha, 0.3, i * 2 + frame * 0.02),
      i % 2 === 0 &&
        kit.puff(
          facePos.clone().add(vec3(0, Math.sin(frame * 0.4 + i) * 2, 0)),
          (width / columns) * 0.3 + 2,
          mixColor(foam, palette[1], 0.3),
          palette[0],
          0.75 * alpha,
          0.45,
          i * 5 + frame * 0.03,
        ));
  }
  for (let i = 0; i + 1 < columns; i++) {
    const from = crests[i],
      to = crests[i + 1];
    if (!from || !to) continue;
    const length = from.distanceTo(to);
    kit.shape(
      'tube',
      from,
      [length, height * 0.13, height * 0.13],
      new THREE.Quaternion().setFromUnitVectors(X_AXIS, to.clone().sub(from).normalize()),
      palette[1],
      palette[0],
      alpha,
      {
        add: false,
        mode: 1,
        head: 1.2,
        tail: -0.3,
        scroll: 2,
        tileU: length / 20,
        tileV: 1,
        seed: i * 0.1,
        hot: 0.05,
        erode: 0.05,
      },
    );
    const lipFrom = lips[i],
      lipTo = lips[i + 1];
    kit.shape(
      'tube',
      lipFrom,
      [lipFrom.distanceTo(lipTo), height * 0.07, height * 0.07],
      new THREE.Quaternion().setFromUnitVectors(X_AXIS, lipTo.clone().sub(lipFrom).normalize()),
      foam,
      palette[1],
      0.9 * alpha,
      {
        add: false,
        mode: 1,
        head: 1.2,
        tail: -0.3,
        scroll: 3,
        tileU: 1,
        tileV: 2,
        seed: i * 0.13,
        hot: 0.1,
        erode: 0.4,
      },
    );
  }
  if (foam === FOAM)
    for (let i = 0; i + 1 < columns; i++) {
      const from = crests[i],
        to = crests[i + 1];
      from &&
        to &&
        kit.tube(
          from.clone().add(vec3(0, height * 0.08, 0)),
          to.clone().add(vec3(0, height * 0.08, 0)),
          height * 0.03 + 0.4,
          foam,
          palette[1],
          0.35 * alpha,
          {
            hot: 0.3,
            scroll: 3,
            erode: 0.35,
            seed: i * 0.2,
          },
        );
    }
  {
    const column = Math.floor(kit.rnd(seed + frame, 1) * columns),
      lipPos = lips[column];
    lipPos &&
      splashDrops(kit, lipPos, 5, 2, 22, palette, {
        size: 3,
        dir: dir,
        foam: foam,
        cell: cell,
      });
  }
  kit.shape(
    'disc',
    front
      .clone()
      .addScaledVector(dir, -height * 0.4)
      .setY(0.5),
    [width * 0.55, 1, height * 1.1],
    new THREE.Quaternion().setFromAxisAngle(Y_AXIS, Math.atan2(-dir.z, dir.x) + Math.PI / 2),
    foam,
    palette[0],
    0.5 * alpha,
    {
      add: false,
      mode: 0,
      ...FULL_SWEEP,
      scroll: 0.3,
      tileU: 1,
      tileV: 1,
      seed: 0.3,
      hot: 0.2,
      erode: 0.55,
    },
  );
}
/**
 * Builds a def for a wave the user sends rolling at the target (exported as wave; no other file imports it). opts: colors or type,
 * foam (crest colour, FOAM), cell (drop cell for splashDrops), height (40), width (140).
 * The wave starts at the user's feet (data.from) and runs along data.dir up to data.len (the distance to the target + 60);
 * data.d is how far it has come. Until the 2D move shows signs of moving (see the frame hook), water churns in a pool at the
 * user's feet with a pulsing ring and bobbing puffs. Then the wall rolls out, up to 7 a frame while live (keeping up with the 2D
 * front) and 3 a frame after, reaching full height over its first 40 units, with a sheet of water on the ground behind it. If a
 * round 2D shape is centred on the user, the wave is drawn as a ring of that size instead. Everything fades over 20 frames after
 * the move ends (data.out), then data.done stops it.
 */
const wave = (opts = {}) => ({
  track: true,
  hideParticles: () => true,
  hideLights: () => true,
  frame(use, kit) {
    const data = use.data,
      user = use.f,
      frame = kit.frame,
      palette = paletteFor(opts, use),
      foam = opts.foam || FOAM;
    if (data.done) return;
    data.from ||
      ((data.from = kit.feet(user).setY(0)),
      (data.dir = aim(kit, use)),
      (data.len = Math.hypot(use.t.x - user.x, use.t.y - user.y) + 60),
      (data.d = 0));
    const dir = data.dir,
      airHeight = Math.max(0, user.z || 0);
    // signs counts hints that the 2D move is under way: 4 if the user has moved forward or is in the air, 1 for each particle
    // over 10 ahead of the start, 4 for each shape over 30 across. front and blobFront are the farthest point (along dir) of the
    // user or particles, and of the shapes.
    let blobFront = 0,
      front = (user.x - data.from.x) * dir.x + (user.y - data.from.z) * dir.z + (user.radius || 12) * 0.7,
      signs = 0;
    if (use.live) {
      (front > 14 + (user.radius || 12) * 0.7 || airHeight > 5) && (signs += 4);
      for (const particle of use.parts) {
        const along = (particle.x - data.from.x) * dir.x + (particle.y - data.from.z) * dir.z;
        (along > 10 && signs++, along > front && along < data.len + 40 && (front = along));
      }
      for (const blob of use.blobs)
        if (Math.max(blob.w, blob.h) > 30) {
          signs += 4;
          const along =
            (blob.cx - data.from.x) * dir.x + (blob.cy - data.from.z) * dir.z + Math.hypot((blob.w / 2) * dir.x, (blob.h / 2) * dir.z);
          along > blobFront && along < data.len + 40 && (blobFront = along);
        }
    }
    if (!use.live && ((data.out = (data.out || 0) + 1), data.out > 20)) {
      data.done = true;
      return;
    }
    if (use.live)
      for (const blob of use.blobs)
        blob.w > 30 &&
          blob.w < data.len * 2 &&
          Math.abs(blob.w - blob.h) < blob.w * 0.25 &&
          Math.hypot(blob.cx - data.from.x, blob.cy - data.from.z) < 16 &&
          (data.ring = Math.max(data.ring || 0, blob.w / 2));
    if (data.ring) {
      waveRing(kit, data.from, data.ring, 1 - (data.out || 0) / 20, frame, palette, foam);
      return;
    }
    if (signs < 4 && data.d < 12) {
      if (!use.live) return;
      const feet = kit.feet(user),
        radius = (user.radius || 12) * 1.6,
        phase = (use.age * 0.05) % 1,
        grow = Math.min(1, use.age / 12);
      (kit.pool(vec3(feet.x, 0.6, feet.z), radius * 1.4, palette[0], palette[3], 0.7 * grow, {
        erode: 0.3,
        scroll: 0.6,
      }),
        drawFlatRing(kit, vec3(feet.x, 0.8, feet.z), radius * (0.6 + 1.2 * phase), foam, palette[0], 0.8 * (1 - phase), {
          erode: 0.25,
        }));
      for (let i = 0; i < 8; i++) {
        const angle = i * 0.785 + frame * 0.05,
          puffY = 5 + 5 * Math.sin(frame * 0.3 + i * 1.4);
        kit.puff(
          vec3(feet.x + Math.cos(angle) * radius, puffY, feet.z + Math.sin(angle) * radius),
          6,
          i % 2 ? palette[0] : palette[1],
          palette[3],
          0.85 * grow,
          0.2,
          i,
        );
      }
      return;
    }
    use.live
      ? (data.d = Math.max(data.d, Math.min(data.len, data.d + 7, front), Math.min(data.len, blobFront - 4)))
      : (data.d = Math.min(data.len, data.d + 3));
    // While live the wall is at least 0.95 of the user's height in the air (so the user rides it); never over 80.
    const fade = 1 - (data.out || 0) / 20,
      height = Math.min(80, Math.max((opts.height || 40) * Math.min(1, data.d / 40), use.live ? airHeight * 0.95 : 0)) * fade,
      wallPos = data.from.clone().addScaledVector(dir, data.d);
    // behind a wall Surf's wave is open (engine patch 57: walls.js)
    const { openAt } = kit.b?.pbWaves?.findLast((one) => one.user === user)?.S || {};
    height > 2 &&
      waveWall(kit, wallPos, dir, opts.width || 140, height, frame, Math.min(1, fade * 1.5), palette, foam, opts.cell, use.seed, openAt);
    const mid = data.from.clone().lerp(wallPos, 0.5);
    kit.shape(
      'disc',
      mid.setY(0.4),
      [Math.max(6, data.d * 0.5), 1, (opts.width || 140) * 0.45],
      new THREE.Quaternion().setFromAxisAngle(Y_AXIS, Math.atan2(-dir.z, dir.x)),
      palette[0],
      palette[3],
      0.35 * fade,
      {
        add: false,
        mode: 0,
        ...FULL_SWEEP,
        scroll: 0.2,
        tileU: 2,
        tileV: 1,
        seed: 0.5,
        hot: 0.2,
        erode: 0.5,
      },
    );
  },
  hit(use, kit, hit) {
    const palette = paletteFor(opts, use),
      target = hit.t,
      body = kit.body(target),
      scale = sizeOf(kit, target),
      feet = kit.feet(target),
      foam = opts.foam || FOAM,
      dir =
        use.data.dir ||
        aim(kit, {
          f: use.f,
          t: target,
        }),
      weight = hitWeight(kit, hit),
      // Only the first hit (data.crashed not yet set) throws up the tall spray column and the drops that rain from it.
      first = !use.data.crashed;
    if (
      ((use.data.crashed = true),
      kit.strikeHit(body, palette, 1 * scale, dir, {
        smoke: false,
        ring: false,
        h: hit,
      }),
      shake(kit, (first ? 0.4 : 0.2) + 0.4 * weight, body),
      splashDrops(kit, vec3(feet.x, kit.H(target) * 0.6, feet.z), first ? 34 : 18, 4.2, 36, palette, {
        size: 3.2 * scale,
        dir: dir,
        foam: foam,
        cell: opts.cell,
      }),
      kit.billow(vec3(feet.x, kit.H(target) * 0.5, feet.z), 8, 9 * scale, foam, palette[1], 40, (target.radius || 12) * 1.5, 0.4, 0.75, {
        curl: 0.5,
      }),
      first)
    ) {
      const radius = (target.radius || 12) * 1.2,
        height = kit.H(target) * 2.6 + 30;
      (kit.spawn(40, (progress, age, seed) => {
        for (let i = 0; i < (kit.lite ? 8 : 16); i++) {
          const angle = i * 2.4 + kit.rnd(seed, i) * 0.6,
            rise = Math.min(1, age / (6 + 6 * kit.rnd(seed, i + 9))),
            puffHeight =
              height *
              (0.35 + 0.65 * kit.rnd(seed, i + 20)) *
              Math.sin(Math.min(1, progress * 1.25) * Math.PI * 0.5 + (progress > 0.5 ? (progress - 0.5) * 2 : 0)) *
              rise,
            reach = radius * (0.4 + 0.7 * kit.rnd(seed, i + 30)) * (1 + progress);
          kit.puff(
            vec3(
              feet.x + Math.cos(angle) * reach + dir.x * 10 * progress,
              Math.max(2, puffHeight * (1 - progress * progress * 0.7)),
              feet.z + Math.sin(angle) * reach + dir.z * 10 * progress,
            ),
            (6 + 5 * kit.rnd(seed, i + 40)) * scale * (1 + 0.6 * progress),
            i % 3 ? foam : palette[1],
            palette[0],
            0.9 * (1 - progress * progress),
            0.15 + 0.6 * progress,
            i + age * 0.03,
          );
        }
      }),
        after(kit, 10, () =>
          splashDrops(kit, vec3(feet.x, height * 0.8, feet.z), 26, 2.2, 40, palette, {
            size: 2.6 * scale,
            foam: foam,
            cell: opts.cell,
            grav: 0.12,
          }),
        ));
    }
    (kit.spawn(16, (progress) =>
      drawRing(
        kit,
        vec3(feet.x, 2 + 4 * progress, feet.z),
        Y_AXIS,
        (target.radius || 12) * (1 + 1.8 * easeOut(progress)),
        foam,
        palette[0],
        0.85 * (1 - progress),
        {
          add: false,
          erode: 0.2 + 0.5 * progress,
        },
      ),
    ),
      kit.spawn(70, (progress) =>
        kit.pool(vec3(feet.x, 0.6, feet.z), (target.radius || 12) * 2.2, palette[0], palette[3], 0.6 * (1 - progress * progress), {
          erode: 0.32,
          scroll: 0.4,
        }),
      ));
  },
});
/**
 * True on the frame the 2D move seems to burst: while live and from age 6, when its particle count grew by jump or more since the
 * last frame, or the camera's shake (kit.b.cam.trauma) rose by 0.3 or more. The last count and shake are kept in data.np and
 * data.tr.
 */
function letGoNow(use, kit, jump = 16) {
  const data = use.data,
    partCount = use.parts.length,
    trauma = kit.b?.cam?.trauma || 0,
    lastCount = data.np ?? partCount,
    lastTrauma = data.tr ?? trauma;
  return (
    (data.np = partCount),
    (data.tr = trauma),
    use.live && use.age >= 6 && (partCount - lastCount >= jump || trauma - lastTrauma >= 0.3)
  );
}
/**
 * nova's charge on the user, drawn each frame until the burst; it builds up over 30 frames. Centred on the user's body, or on part
 * opts.from. By opts.kind:
 * - 'boom' (default): a pulsing glowing orb and shell over the user, rings closing in at its feet, gather and a light. With
 *   opts.alarm the glow is red and blinks faster and faster.
 * - 'elec': a rim glow on the user, short sparks zigzagging out of it, a faint shell and a ring spreading at its feet.
 * - 'dark': a dark orb that grows over the user's head, fed by a thin beam from its brow and gather.
 * - 'sludge': nine sludge puffs spiralling up around the user and a spreading pool.
 * - 'sound': three hoops shrink in toward the core from 34 ahead, round a small throbbing orb, with sparks toward the target.
 * - 'gleam': two turning flares, a bloom and gather.
 * - 'lava': a glowing lava pool on dark rock at the feet, six lava licks round it and a light.
 */
function novaCharge(use, kit, palette, opts) {
  const user = use.f,
    core = opts.from ? fromOf(kit, user, opts.from) : kit.body(user),
    feet = kit.feet(user).setY(0.7),
    radius = user.radius || 12,
    height = kit.H(user),
    frame = kit.frame,
    charge = Math.min(1, use.age / 30),
    kind = opts.kind || 'boom';
  if (kind === 'boom') {
    const pulse = opts.alarm
        ? Math.sin(use.age * use.age * 0.012 + use.age * 0.3) > 0
          ? 1
          : 0.3
        : 0.5 + 0.5 * Math.sin(use.age * (0.3 + 0.6 * charge)),
      glowColor = opts.alarm ? [255, 60, 40] : palette[1];
    (kit.orb(core, Math.max(radius, height * 0.45) * (1.05 + 0.12 * pulse), glowColor, palette[3], (0.25 + 0.3 * charge) * pulse, {
      hot: 0.3,
      erode: 0.3,
      scroll: 2,
    }),
      kit.shell(core, Math.max(radius, height * 0.5) * (1.3 + 0.1 * pulse), glowColor, palette[3], 0.5 * charge, {
        erode: 0.3,
        scroll: 1.6,
      }));
    const phase = (use.age * (0.05 + 0.08 * charge)) % 1;
    (drawFlatRing(kit, feet, radius * (3.6 - 2.6 * phase), glowColor, palette[3], 0.8 * phase, {
      erode: 0.2,
    }),
      gather(kit, core, palette, charge, radius * 1.4, use.seed),
      kit.light(core, glowColor, 0.6 * pulse, 90));
  } else if (kind === 'elec') {
    kit.rim?.(user, palette, 0.5 * charge, {
      scroll: 2.4,
    });
    for (let i = 0; i < 3; i++) {
      const angle = kit.rnd(frame, i) * TAU,
        end = core.clone().add(vec3(Math.cos(angle) * radius * 1.8, kit.srnd(frame, i + 3) * height * 0.4, Math.sin(angle) * radius * 1.8));
      (frame + i) % 2 === 0 && zig(kit, core, end, 0.8, WHITE, palette[0], frame * 5 + i, 5, 4, 1);
    }
    kit.shell(core, Math.max(radius, height * 0.5) * 1.3, palette[0], palette[3], 0.16 * charge, {
      erode: 0.5,
      scroll: 3,
      hot: 0,
    });
    const phase = (use.age * 0.07) % 1;
    (drawFlatRing(kit, feet, radius * (0.6 + 1.6 * phase), palette[1], palette[3], 0.8 * (1 - phase), {
      erode: 0.2,
    }),
      kit.light(core, palette[1], 0.5, 80));
  } else if (kind === 'dark') {
    const orbPos = kit.crown(user).add(vec3(0, 8 + 6 * charge, 0)),
      orbSize = 4 + 8 * charge;
    (kit.orb(orbPos, orbSize, palette[3], [8, 4, 16], 1, {
      add: false,
      hot: 0,
      scroll: 0.8,
    }),
      kit.shell(orbPos, orbSize * 1.25, palette[1], palette[3], 0.45, {
        scroll: 1.4,
        erode: 0.35,
        hot: 0,
      }),
      gather(kit, orbPos, [palette[1], palette[0], palette[1], palette[3]], charge, orbSize * 1.4, use.seed),
      kit.tube(fromOf(kit, user, 'brow'), orbPos, 0.9, palette[1], palette[3], 0.5 * charge, {
        hot: 0.1,
        scroll: -3,
        erode: 0.3,
      }));
  } else if (kind === 'sludge') {
    for (let i = 0; i < 9; i++) {
      const angle = i * 0.7 + frame * 0.15,
        rise = (use.age * 1.2 + i * 9) % (height * 1.3);
      kit.puff(
        vec3(core.x + Math.cos(angle) * radius, Math.max(0, user.z || 0) + rise, core.z + Math.sin(angle) * radius),
        4 + 2 * charge,
        i % 3 ? palette[0] : [150, 220, 50],
        palette[3],
        0.85,
        0.2 + (0.5 * rise) / (height * 1.3),
        i,
      );
    }
    kit.pool(vec3(feet.x, 0.6, feet.z), radius * (1.4 + charge), palette[0], palette[3], 0.8 * charge, {
      erode: 0.3,
      scroll: 0.5,
    });
  } else if (kind === 'sound') {
    const dir = aim(kit, use);
    for (let i = 0; i < 3; i++) {
      const travel = 1 - ((use.age * 0.06 + i / 3) % 1);
      drawHoop(
        kit,
        core.clone().addScaledVector(dir, 4 + 30 * travel),
        dir,
        3 + 16 * travel,
        1.4,
        palette[1],
        palette[0],
        palette[3],
        0.75 * (1 - travel) * charge,
      );
    }
    (kit.orb(core, 2 + 3 * charge + 0.6 * Math.sin(frame * 0.8), palette[1], palette[0], 0.8, {
      hot: 0.3,
      scroll: 3,
    }),
      kit.shell(core, 6 + 4 * charge, palette[0], palette[3], 0.35 * charge, {
        erode: 0.35,
        scroll: 2,
        hot: 0,
      }),
      frame % 4 === 0 &&
        kit.sparks(core, 2, 1.2, palette[1], palette[0], 10, {
          len: 4,
          dir: dir,
          spread: 1,
        }));
  } else if (kind === 'gleam')
    (kit.flare(core, 8 + 10 * charge, palette[1], palette[0], 0.55, frame * 0.05),
      kit.flare(core, 6 + 6 * charge, palette[1], [255, 214, 96], 0.6, -frame * 0.07 + 0.4),
      kit.bloom(core, 14 + 8 * charge, palette[0], 0.25),
      gather(kit, core, palette, charge, 12, use.seed));
  else if (kind === 'lava') {
    (kit.pool(vec3(feet.x, 0.7, feet.z), radius * (1.2 + 0.6 * charge), LAVA_COLORS[0], LAVA_COLORS[3], 0.6 * charge, {
      add: true,
      erode: 0.42,
      hot: 0.4,
    }),
      kit.pool(vec3(feet.x, 0.6, feet.z), radius * 1.9, DARK_ROCK[0], DARK_ROCK[1], 0.8 * charge, {
        erode: 0.3,
      }));
    for (let i = 0; i < 6; i++) {
      const angle = i * 1.047 + frame * 0.04,
        rise = (frame * 0.06 + i * 0.37) % 1;
      kit.lick(
        vec3(feet.x + Math.cos(angle) * radius * 1.2, 3 + rise * 5, feet.z + Math.sin(angle) * radius * 1.2),
        6,
        12 * (1 - rise * 0.5),
        LAVA_COLORS[1],
        LAVA_COLORS[3],
        0.7 * charge * (1 - rise),
        0.2 + 0.6 * rise,
        angle,
      );
    }
    kit.light(core, LAVA_COLORS[1], 0.5 * charge, 80);
  }
}
/**
 * A mushroom cloud on the ground at pos (life frames): a smoke stem rises to height over the first third while a ring of cap puffs
 * rolls and spreads to about 2.1 radius on top. Both start tinted with palette[1] (hot) and cool to smoke over the first third,
 * when a big light and a glow on the ground also die; it fades over the last 30%.
 */
function mushroomCloud(kit, pos, radius, height, palette, life = 120) {
  kit.spawn(life, (progress, age, seed) => {
    const rise = easeOut(Math.min(1, progress * 3)),
      stemTop = height * rise,
      heat = clamp01(1 - progress * 3),
      fade = progress > 0.7 ? 1 - (progress - 0.7) / 0.3 : 1,
      stemPuffs = kit.lite ? 5 : 9,
      capPuffs = kit.lite ? 7 : 14;
    for (let i = 0; i < stemPuffs; i++) {
      const puffY = (stemTop * (i + 0.5)) / stemPuffs,
        sway = Math.sin(age * 0.06 + i * 1.7) * radius * 0.12,
        size = radius * (0.55 + 0.25 * (1 - i / stemPuffs)) * (0.85 + 0.5 * progress);
      kit.puff(
        vec3(pos.x + sway, puffY, pos.z + Math.cos(age * 0.05 + i) * radius * 0.1),
        size,
        mixColor(SMOKE[0], palette[1], heat * (1 - i / stemPuffs)),
        SMOKE[1],
        0.9 * fade,
        0.12 + 0.4 * progress,
        i + age * 0.01,
      );
    }
    for (let i = 0; i < capPuffs; i++) {
      const angle = (i * TAU) / capPuffs + kit.rnd(seed, i) * 0.4 + age * 0.01,
        roll = age * 0.08 + i * 1.3,
        spread = radius * (0.8 + 1.3 * easeOut(Math.min(1, progress * 2.2))),
        reach = spread * (0.85 + 0.3 * Math.cos(roll)),
        puffY = stemTop + radius * 0.35 * Math.sin(roll) + radius * 0.2;
      kit.puff(
        vec3(pos.x + Math.cos(angle) * reach, puffY, pos.z + Math.sin(angle) * reach),
        radius * (0.65 + 0.3 * kit.rnd(seed, i + 20)) * (0.85 + 0.6 * progress),
        mixColor(SMOKE[0], palette[1], heat * 0.8),
        mixColor(SMOKE[1], [10, 8, 8], 0.4),
        0.92 * fade,
        0.12 + 0.45 * progress,
        i * 2 + age * 0.012,
      );
    }
    heat > 0 &&
      (kit.light(vec3(pos.x, stemTop * 0.6, pos.z), palette[1], heat, 260), glowPool(kit, pos, radius * 4, palette[1], 0.3 * heat));
  });
}
/**
 * A glowing ring (kit.hoop) square to axis at pos, over a wider, fainter ring of darkColor (1.04 × radius, 1.7 × thickness, 0.7 ×
 * alpha, not additive). opts: erode (0.1), hot (0.3), scroll (1.6; the dark ring 1). Not drawn under radius 0.5 or alpha 0.02. The
 * same as drawHoop in famE.js except that one's dark ring is 1.6 × thick and its hot is 0.4. A kit without hoop would get a plain
 * drawRing instead.
 */
function drawHoop(kit, pos, axis, radius, thickness, colorA, colorB, darkColor, alpha, opts = {}) {
  radius < 0.5 ||
    alpha < 0.02 ||
    (kit.hoop
      ? (kit.hoop(pos, axis, radius * 1.04, thickness * 1.7, darkColor, darkColor, alpha * 0.7, {
          add: false,
          hot: 0,
          erode: opts.erode ?? 0.1,
          scroll: opts.scroll ?? 1,
        }),
        kit.hoop(pos, axis, radius, thickness, colorA, colorB, alpha, {
          hot: opts.hot ?? 0.3,
          erode: opts.erode ?? 0.1,
          scroll: opts.scroll ?? 1.6,
        }))
      : drawRing(kit, pos, axis, radius, colorA, colorB, alpha, opts));
}
/**
 * The 'sound' burst of nova, from pos toward the target: a cone of sound opens 34 ahead (30 frames), five hoops 3 frames apart
 * fly out and widen until a little past the target (every other one with a faint disc of air inside), a hoop facing the camera
 * spreads at pos, a flash and sparks toward the target, and two dust billows on either side of the target.
 */
function soundBlast(use, kit, pos, palette, scale) {
  const user = use.f,
    target = use.t,
    dir = aim(kit, {
      f: user,
      t: target,
    }),
    from = pos.clone(),
    targetBody = kit.body(target),
    reach = Math.max(30, from.distanceTo(targetBody) + 20),
    side = perp(dir);
  kit.spawn(30, (progress, age) => {
    const fade = (1 - progress) ** 0.8;
    (kit.cone(
      from.clone().addScaledVector(dir, 34),
      dir.clone().negate(),
      16 * (0.6 + 0.4 * easeOut(progress * 3)),
      34,
      palette[0],
      palette[3],
      0.3 * fade,
      {
        scroll: -4,
        erode: 0.45,
        hot: 0.1,
      },
    ),
      kit.light(from, palette[1], 0.7 * fade, 120));
  });
  for (let i = 0; i < 5; i++)
    after(kit, i * 3, () =>
      kit.spawn(22, (progress, age) => {
        const travel = easeOut(progress),
          ringPos = from.clone().addScaledVector(dir, 6 + reach * travel),
          ringRadius = (5 + 30 * travel) * (0.85 + 0.1 * i),
          ringAlpha = (1 - progress * progress) * 0.9;
        (drawHoop(
          kit,
          ringPos,
          dir,
          ringRadius,
          2.6 * (1 - 0.5 * progress) + 0.6,
          i % 2 ? palette[1] : palette[0],
          palette[0],
          palette[3],
          ringAlpha,
          {
            erode: 0.1 + 0.5 * progress,
            scroll: 2,
          },
        ),
          i % 2 === 0 &&
            kit.shape(
              'ball',
              ringPos,
              [ringRadius * 0.9, ringRadius * 0.9, ringRadius * 0.28],
              new THREE.Quaternion().setFromUnitVectors(vec3(0, 0, 1), dir),
              palette[1],
              palette[3],
              0.14 * ringAlpha,
              {
                add: true,
                mode: 2,
                scroll: 1.5,
                tileU: 2,
                tileV: 2,
                seed: i * 0.3,
                hot: 0,
                erode: 0.4 + 0.4 * progress,
              },
            ));
      }),
    );
  (kit.spawn(18, (progress) =>
    drawHoop(
      kit,
      from,
      kit.toCam(from),
      8 + 46 * easeOut(progress),
      3 * (1 - progress) + 0.6,
      palette[1],
      palette[0],
      palette[3],
      0.85 * (1 - progress) ** 1.3,
      {
        erode: progress * 0.5,
      },
    ),
  ),
    kit.spawn(10, (progress) =>
      kit.flare(from, 26 * scale * (0.5 + 0.8 * easeOut(progress)), palette[1], palette[0], 0.7 * (1 - progress * progress), 0.3),
    ),
    kit.sparks(from, 14, 4, palette[1], palette[0], 18, {
      dir: dir,
      spread: 0.6,
      len: 8,
    }));
  for (let i = 0; i < 2; i++) {
    const dustPos = targetBody.clone().addScaledVector(side, (i ? -1 : 1) * 14);
    after(kit, 6 + i * 3, () => kit.billow(vec3(dustPos.x, 4, dustPos.z), 3, 6, DUST[0], DUST[1], 40, 10, 0.3, 0.6));
  }
}
/**
 * nova's burst out of the user; runs once per use (data.t0 is the frame it went off). The ground ring reaches
 * max(opts.R or 90, distance to the target + 34). By opts.kind:
 * - 'boom' and 'lava': a 7-frame flash with a light over the field, a strong shake, a 34-frame fireball whose 16 flames turn to
 *   smoke, and a crater. 'boom' adds a mushroom cloud, a low dust cloud, a hoop facing the camera and embers; 'lava' a smoke cloud
 *   and four small meteors landing within the ring.
 * - the others: a 7-frame flash (white for 'elec'); 'sound' then fires soundBlast, the rest a 26-frame shell swelling out (opaque
 *   and doubled for 'dark' and 'sludge').
 * - every kind: a 34-frame ring spreading on the ground, with dust or sludge puffs riding it (none for 'elec' and 'gleam'), green
 *   bubbles for 'sludge', wisps for 'dark', flame licks for 'lava', bolts from the centre for 'elec', rings and air discs round
 *   the core for 'sound', and 14 rays tipped with stars for 'gleam'. 'elec', 'boom' and 'lava' throw dark rocks.
 * - 'elec' also leaves a scorch mark, eight glowing cracks that fade over 100 frames, little bolts on the ground for 84 frames
 *   and sparks; 'dark' a dark cloud; 'sludge' a sludge pool.
 * data.g and data.R (the ground point and reach) are stored but nothing reads them; secondColors (opts.colors2) is not used.
 */
function novaBurst(use, kit, opts, palette) {
  const data = use.data,
    user = use.f;
  if (data.t0 != null) return;
  data.t0 = kit.frame;
  const core = opts.from ? fromOf(kit, user, opts.from) : kit.body(user),
    ground = vec3(user.x, 0, user.y),
    radius = user.radius || 12,
    height = kit.H(user),
    distance = Math.hypot(use.t.x - user.x, use.t.y - user.y),
    reach = Math.max(opts.R || 90, distance + 34),
    kind = opts.kind || 'boom',
    seed = use.seed,
    scale = sizeOf(kit, user),
    secondColors = opts.colors2 || palette;
  if (((data.g = ground), (data.R = reach), kind === 'boom' || kind === 'lava')) {
    const blastSize = Math.max(radius * 1.6, height * 0.7) * (kind === 'lava' ? 0.8 : 1.25);
    (kit.spawn(7, (progress) => {
      (kit.flare(core, blastSize * 2.4 * (0.5 + 0.8 * easeOut(progress)), palette[2], palette[1], 0.6 * (1 - progress * progress), 0.3),
        kit.light(core, palette[1], 1.1 * (1 - progress), 220),
        progress < 0.6 &&
          (kit.bloom(core, blastSize * 6, palette[1], (kind === 'lava' ? 0.12 : 0.24) * (1 - progress / 0.6)),
          kit.light(vec3(core.x, 160, core.z), [255, 236, 210], (kind === 'lava' ? 0.5 : 1) * (1 - progress / 0.6), 460)));
    }),
      shake(kit, kind === 'boom' ? 1 : 0.6, core),
      kind === 'boom' &&
        (mushroomCloud(kit, ground, blastSize, height + blastSize * 1.6, palette, 140),
        kit.billow(vec3(ground.x, 4, ground.z), 10, blastSize * 0.5, DUST[0], DUST[1], 70, blastSize * 1.8, 0.15, 0.8, {
          curl: 1,
        }),
        kit.spawn(16, (progress) =>
          kit.hoop?.(
            vec3(ground.x, height * 0.5, ground.z),
            kit.toCam(core),
            blastSize * (1 + 4 * easeOut(progress)),
            3 * (1 - progress) + 0.6,
            palette[1],
            palette[3],
            0.8 * (1 - progress) ** 1.2,
            {
              erode: progress * 0.5,
              hot: 0.3,
            },
          ),
        ),
        kit.embers?.(core, 18, palette, 110, {
          spread: blastSize,
          rise: 0.5,
          size: 1.6,
        })),
      kit.spawn(34, (progress, age, fireSeed) => {
        const ballSize = blastSize * (0.5 + 1.1 * easeOut(progress * 1.6)),
          left = 1 - progress;
        (kit.orb(core, ballSize * 0.7, palette[1], palette[0], 0.5 * (1 - progress) ** 2, {
          hot: 0.4,
          erode: 0.2 + 0.6 * progress,
          scroll: 2,
        }),
          kit.orb(core, ballSize, palette[1], palette[0], 0.6 * (1 - progress) ** 1.5, {
            hot: 0.3,
            erode: 0.25 + 0.6 * progress,
            scroll: 1.5,
            seed: 0.4,
          }));
        for (let i = 0; i < 16; i++) {
          const angle = kit.rnd(fireSeed, i) * TAU,
            tilt = kit.srnd(fireSeed, i + 20) * 0.9,
            flamePos = vec3(
              core.x + Math.cos(angle) * Math.cos(tilt) * ballSize * 0.85,
              core.y + Math.sin(tilt) * ballSize * 0.7 + age * 0.4,
              core.z + Math.sin(angle) * Math.cos(tilt) * ballSize * 0.85,
            );
          flamePos.y < 2 && (flamePos.y = 2);
          const smokeShare = clamp01(progress * 1.8 - 0.25);
          (smokeShare < 0.95 &&
            kit.flame(
              flamePos,
              ballSize * 0.42 * (0.8 + 0.4 * kit.rnd(fireSeed, i + 40)),
              mixColor(palette[1], palette[0], progress),
              palette[3],
              0.65 * left * (1 - smokeShare),
              0.2 + 0.6 * progress,
              i,
            ),
            smokeShare > 0.05 &&
              kit.puff(
                flamePos.clone().add(vec3(0, age * 0.3, 0)),
                ballSize * 0.45 * (0.9 + 0.4 * progress),
                SMOKE[0],
                SMOKE[1],
                0.85 * smokeShare * (1 - progress * progress),
                0.15 + 0.6 * progress,
                i,
              ));
        }
        kit.light(core, palette[1], 0.8 * left, 200);
      }),
      kind !== 'boom' &&
        kit.billow(core.clone().add(vec3(0, height * 0.5, 0)), 10, blastSize * 0.6, SMOKE[0], SMOKE[1], 90, blastSize * 0.9, 1, 0.85),
      crater(kit, ground, Math.max(radius * 1.4, 18), scale, kind === 'lava' ? LAVA_COLORS[0] : GLOW_ORANGE, seed, {
        rock: DARK_ROCK,
        n: 16,
        smoke: false,
        life: 110,
      }));
  } else {
    const shellColors = {
      elec: [palette[1], palette[3]],
      dark: [palette[3], [8, 4, 16]],
      sludge: [palette[0], palette[3]],
      sound: [palette[1], palette[3]],
      gleam: [palette[0], palette[3]],
    }[kind] || [palette[1], palette[3]];
    (kit.spawn(7, (progress) => {
      (kit.flare(
        core,
        40 * scale * (0.5 + 0.8 * easeOut(progress)),
        kind === 'dark' ? palette[2] : kind === 'elec' ? WHITE : mixColor(palette[2], palette[1], 0.4),
        palette[1],
        0.8 * (1 - progress * progress),
        0.3,
      ),
        kit.light(core, palette[1], 1 - progress, 200),
        progress < 0.5 && kind !== 'dark' && kit.light(vec3(core.x, 140, core.z), palette[1], 1 - progress * 2, 420));
    }),
      shake(kit, kind === 'elec' || kind === 'sound' ? 0.6 : 0.45, core),
      kind === 'sound'
        ? soundBlast(use, kit, core, palette, scale)
        : kit.spawn(26, (progress) => {
            const shellRadius = radius + 10 + Math.min(46, reach * 0.3) * easeOut(progress * 1.3);
            (kit.shell(
              core,
              shellRadius,
              shellColors[0],
              shellColors[1],
              (kind === 'dark' || kind === 'sludge' ? 0.6 : 0.35) * (1 - progress) ** 1.4,
              {
                add: kind !== 'dark' && kind !== 'sludge',
                erode: 0.2 + 0.6 * progress,
                scroll: 2,
                hot: 0.1,
              },
            ),
              (kind === 'dark' || kind === 'sludge') &&
                kit.shell(
                  core,
                  shellRadius * 1.04,
                  kind === 'sludge' ? palette[0] : palette[1],
                  kind === 'sludge' ? palette[3] : palette[0],
                  (kind === 'sludge' ? 0.22 : 0.4) * (1 - progress) ** 1.4,
                  {
                    erode: 0.4 + 0.5 * progress,
                    scroll: 1.4,
                    hot: 0,
                  },
                ));
          }));
  }
  if (
    (kit.spawn(34, (progress, age, ringSeed) => {
      const ringRadius = 10 + (reach - 10) * Math.pow(progress, 0.7),
        fade = (1 - progress) ** 1.1,
        ringPos = vec3(ground.x, 0.8, ground.z);
      if (
        (kind === 'sludge'
          ? drawFlatRing(kit, ringPos, ringRadius, palette[0], palette[3], 0.9 * fade, {
              add: false,
              erode: progress * 0.5,
              scroll: 0.8,
              hot: 0,
            })
          : drawFlatRing(
              kit,
              ringPos,
              ringRadius,
              kind === 'dark' ? palette[2] : kind === 'gleam' || kind === 'sound' ? palette[0] : palette[1],
              palette[3],
              0.85 * fade,
              {
                erode: progress * 0.5,
                scroll: 0.8,
                hot: kind === 'gleam' || kind === 'sound' ? 0.2 : 0.5,
              },
            ),
        kind === 'sound')
      )
        for (let i = 0; i < 2; i++) {
          const soundRadius = Math.min(80, ringRadius * (0.45 + 0.3 * i));
          (drawRing(kit, core, Y_AXIS, soundRadius, palette[1], palette[3], 0.6 * fade, {
            erode: 0.25 + 0.4 * progress,
          }),
            kit.shape('ball', core, [soundRadius, soundRadius * 0.45, soundRadius], null, palette[1], palette[3], 0.12 * fade, {
              add: true,
              mode: 2,
              scroll: 1,
              tileU: 2,
              tileV: 2,
              seed: i * 0.3,
              hot: 0,
              erode: 0.45 + 0.4 * progress,
            }));
        }
      const dustColors = {
        boom: [DUST[0], DUST[1], 0.7],
        lava: [DARK_ROCK[0], DARK_ROCK[1], 0.8],
        elec: null,
        dark: [palette[3], [6, 4, 12], 0.9],
        sludge: [palette[0], palette[3], 0.95],
        sound: [DUST[0], DUST[1], 0.55],
        gleam: null,
      }[kind];
      if (dustColors)
        for (let i = 0; i < 20; i++) {
          const angle = (i / 20) * TAU + kit.rnd(ringSeed, i) * 0.3,
            puffReach = ringRadius * (0.94 + 0.1 * kit.rnd(ringSeed, i + 30)),
            puffY = (kind === 'sludge' || kind === 'dark' ? 9 : 5) * Math.sin(Math.min(1, progress * 1.3) * Math.PI) + 3;
          kit.puff(
            vec3(ground.x + Math.cos(angle) * puffReach, puffY, ground.z + Math.sin(angle) * puffReach),
            (6 + 10 * (1 - progress)) * (0.7 + 0.6 * kit.rnd(ringSeed, i + 60)),
            dustColors[0],
            dustColors[1],
            dustColors[2] * fade,
            0.15 + progress * 0.5,
            i + age * 0.03,
          );
        }
      if (kind === 'sludge')
        for (let i = 0; i < 14; i++) {
          const angle = (i / 14) * TAU + 0.2,
            puffReach = ringRadius;
          kit.puff(
            vec3(
              ground.x + Math.cos(angle) * puffReach,
              14 * Math.sin(Math.min(1, progress * 1.3) * Math.PI) + 4,
              ground.z + Math.sin(angle) * puffReach,
            ),
            5,
            [150, 220, 50],
            [70, 140, 30],
            0.9 * fade,
            0.2 + 0.5 * progress,
            i,
          );
        }
      if (kind === 'dark')
        for (let i = 0; i < 10; i++) {
          const angle = (i / 10) * TAU + age * 0.01;
          kit.part(
            'wisp',
            vec3(ground.x + Math.cos(angle) * ringRadius, 12, ground.z + Math.sin(angle) * ringRadius),
            9,
            palette[2],
            palette[1],
            0.7 * fade,
            {
              add: true,
              rot: angle,
            },
          );
        }
      if (kind === 'lava')
        for (let i = 0; i < 10; i++) {
          const angle = (i / 10) * TAU + 0.3,
            lickReach = ringRadius * 0.95;
          kit.lick(
            vec3(ground.x + Math.cos(angle) * lickReach, 9, ground.z + Math.sin(angle) * lickReach),
            9,
            22 * Math.sin(Math.min(1, progress * 1.4) * Math.PI) + 2,
            LAVA_COLORS[1],
            LAVA_COLORS[3],
            0.85 * fade,
            0.2 + 0.6 * progress,
            angle,
          );
        }
      if (kind === 'elec' && progress < 0.7) {
        const boltSeed = ringSeed + Math.floor(age / 2) * 7;
        for (let i = 0; i < 6; i++) {
          const angle = (i * TAU) / 6 + kit.srnd(boltSeed, i) * 0.2;
          zig(
            kit,
            vec3(ground.x + Math.cos(angle) * 6, 3, ground.z + Math.sin(angle) * 6),
            vec3(ground.x + Math.cos(angle) * ringRadius, 2 + 6 * kit.rnd(boltSeed, i + 20), ground.z + Math.sin(angle) * ringRadius),
            1.5 * (1 - progress * 0.6),
            WHITE,
            palette[0],
            boltSeed + i,
            7,
            4,
            fade,
          );
        }
      }
      if (kind === 'gleam')
        for (let i = 0; i < 14; i++) {
          const angle = (i * TAU) / 14 + kit.rnd(ringSeed, i) * 0.2,
            tilt = kit.srnd(ringSeed, i + 20) * 0.35 + 0.1,
            rayDir = vec3(Math.cos(angle) * Math.cos(tilt), Math.sin(tilt), Math.sin(angle) * Math.cos(tilt)),
            rayLength = reach * 0.5 * easeOut(progress * 2) * (0.6 + 0.4 * kit.rnd(ringSeed, i + 40));
          (kit.streak(
            core.clone().addScaledVector(rayDir, rayLength * 0.5 + 6),
            rayDir,
            rayLength,
            6.5 * (1 - progress * 0.5),
            i % 2 ? [255, 214, 96] : palette[0],
            palette[3],
            0.85 * fade,
          ),
            i % 2 === 0 &&
              kit.part(
                'star',
                core.clone().addScaledVector(rayDir, 8 + rayLength),
                4 * (1 - progress * 0.4),
                palette[1],
                [255, 214, 96],
                fade,
                {
                  add: true,
                  rot: age * 0.1 + i,
                },
              ));
        }
    }),
    (kind === 'elec' || kind === 'boom' || kind === 'lava') &&
      kit.debris(ground.clone().setY(2), kind === 'elec' ? 6 : 14, 3.6, DARK_ROCK[0], DARK_ROCK[1], 44, {
        size: 2.6 * scale,
        up: 1.5,
      }),
    kind === 'elec')
  ) {
    const rotation = kit.rnd(seed, 9) * TAU;
    kit.spawn(110, (progress) => {
      const fade = progress < 0.6 ? 1 : 1 - (progress - 0.6) / 0.4;
      kit.decal
        ? (drawDecal(kit, vec3(ground.x, 0.55, ground.z), radius * 3, 'splat', SCORCH[0], SCORCH[1], 0.8 * fade, {
            rot: rotation,
          }),
          drawDecal(kit, vec3(ground.x, 0.65, ground.z), radius * 2.4, 'cracks', [40, 36, 30], [10, 8, 6], 0.9 * fade, {
            rot: rotation + 1,
          }))
        : kit.pool(vec3(ground.x, 0.6, ground.z), radius * 2.4, SCORCH[0], SCORCH[1], 0.7 * (1 - progress * progress), {
            erode: 0.35,
          });
    });
    for (let i = 0; i < 8; i++) {
      const angle = i * 0.785 + kit.rnd(seed, i + 40) * 0.5,
        crackReach = radius * (2.2 + 2 * kit.rnd(seed, i + 50)),
        crackEnd = vec3(ground.x + Math.cos(angle) * crackReach, 0.8, ground.z + Math.sin(angle) * crackReach);
      kit.spawn(100, (progress) =>
        kit.crack(vec3(ground.x, 0.8, ground.z), crackEnd, 2.2, palette[1], palette[3], (1 - progress) ** 1.2, {
          add: true,
          head: easeOut(progress * 6) * 1.2,
          hot: 0.55,
          erode: 0.25,
          seed: i * 0.3,
        }),
      );
    }
    (kit.spawn(84, (progress, age) => {
      if (age % 3 === 2) return;
      const sparkSeed = seed + Math.floor(age / 3) * 3;
      for (let i = 0; i < 3; i++) {
        const angle = kit.rnd(sparkSeed, i) * TAU,
          outer = radius * (1 + 2.6 * kit.rnd(sparkSeed, i + 4)),
          inner = radius * 0.6 * kit.rnd(sparkSeed, i + 7);
        zig(
          kit,
          vec3(ground.x + Math.cos(angle) * inner, 1.5, ground.z + Math.sin(angle) * inner),
          vec3(ground.x + Math.cos(angle) * outer, 1 + 4 * kit.rnd(sparkSeed, i + 8), ground.z + Math.sin(angle) * outer),
          0.9,
          WHITE,
          palette[0],
          sparkSeed + i,
          5,
          4,
          1 - progress,
        );
      }
      age % 6 === 0 &&
        zig(
          kit,
          core,
          core
            .clone()
            .add(
              vec3(kit.srnd(sparkSeed, 9) * radius * 1.4, kit.srnd(sparkSeed, 10) * height * 0.5, kit.srnd(sparkSeed, 11) * radius * 1.4),
            ),
          0.8,
          WHITE,
          palette[0],
          sparkSeed + 5,
          4,
          4,
          1 - progress,
        );
    }),
      kit.sparks(core, 24, 4.8, palette[2], palette[0], 26, {
        len: 8,
        bounce: true,
      }),
      kit.embers?.(vec3(ground.x, 4, ground.z), 12, palette, 80, {
        spread: radius * 2,
        size: 1.3,
      }));
  }
  if (
    (kind === 'dark' && kit.billow(ground.clone().setY(4), 8, 10, palette[3], [6, 4, 12], 60, reach * 0.4, 0.5, 0.7),
    kind === 'sludge' &&
      kit.spawn(90, (progress) =>
        kit.pool(vec3(ground.x, 0.6, ground.z), radius * 2.6, palette[0], palette[3], 0.7 * (1 - progress * progress), {
          erode: 0.3,
          scroll: 0.5,
        }),
      ),
    kind === 'lava')
  )
    for (let i = 0; i < 4; i++) {
      const angle = kit.rnd(seed, i + 300) * TAU,
        dropReach = reach * (0.4 + 0.5 * kit.rnd(seed, i + 310));
      after(kit, 4 + i * 4, () =>
        dropBody(
          use,
          kit,
          {
            body: 'meteor',
            fire: [LAVA_COLORS[1], LAVA_COLORS[3]],
            rock: DARK_ROCK,
            size: 5,
            fall: 12,
          },
          LAVA_COLORS,
          vec3(ground.x + Math.cos(angle) * dropReach, 0, ground.z + Math.sin(angle) * dropReach),
          0.8,
          seed + i * 31,
          false,
          null,
        ),
      );
    }
}
/**
 * Sludge Wave's ring, drawn over the 2D ring the move sends out from the user. The 2D ring's radius is taken from the widest shape
 * over 44 across centred near the user (not a screen-wide overlay), or else from five or more young airborne particles that all
 * sit about the same distance (over 16) from the centre. Once seen, data.sc (the user's feet at that time) is the centre, data.sR
 * the largest radius so far and data.sat the frame it was last seen. For 16 frames after that, the ring keeps spreading 2.5 a
 * frame as it fades: a wall of sludge puffs topped with lighter puffs and green bubbles, dark puffs inside, and drops every 2
 * frames.
 */
function sludgeRing(use, kit, palette) {
  const data = use.data,
    user = use.f,
    frame = kit.frame;
  let seenRadius = 0;
  const centreX = data.sc ? data.sc.x : user.x,
    centreY = data.sc ? data.sc.z : user.y,
    boardW = kit.b?.W || 0,
    boardH = kit.b?.H || 0,
    // A shape as wide as the board plus 100, with the board's shape and its left edge off screen: a full-screen tint, not the ring.
    isScreenFill = (blob) => Math.abs(blob.w - blob.h - (boardW - boardH)) < 3 && blob.w > boardW + 100 && blob.x0 < -60;
  for (const blob of use.blobs)
    blob.w > 44 && !isScreenFill(blob) && Math.abs(blob.cx - centreX) < 60 && blob.w / 2 > seenRadius && (seenRadius = blob.w / 2);
  if (!(seenRadius > 0)) {
    let count = 0,
      sum = 0,
      sumSquares = 0;
    for (const particle of use.parts)
      if (particle.t <= 1.5 && (particle.z || 0) > 4) {
        const distance = Math.hypot(particle.x - centreX, particle.y - centreY);
        (count++, (sum += distance), (sumSquares += distance * distance));
      }
    if (count >= 5) {
      const mean = sum / count,
        spread = Math.sqrt(Math.max(0, sumSquares / count - mean * mean));
      mean > 16 && spread < 6 + mean * 0.08 && mean >= (data.sR || 0) - 12 && (seenRadius = mean);
    }
  }
  if (
    (seenRadius > 0 && (data.sc || (data.sc = kit.feet(user).setY(0)), (data.sR = Math.max(data.sR || 0, seenRadius)), (data.sat = frame)),
    !data.sc)
  )
    return;
  const since = frame - data.sat;
  if (since > 16) return;
  const fade = 1 - since / 16,
    radius = data.sR + Math.max(0, since) * 2.5,
    centre = data.sc,
    puffCount = Math.max(18, Math.min(56, Math.round(radius * 0.3)));
  for (let i = 0; i < puffCount; i++) {
    const angle = (i * TAU) / puffCount + 0.2,
      crest = (22 + 8 * Math.sin(i * 1.7 + frame * 0.3)) * Math.min(1, radius / 30);
    (kit.puff(
      vec3(centre.x + Math.cos(angle) * radius, crest * 0.45, centre.z + Math.sin(angle) * radius),
      12 + crest * 0.35,
      i % 2 ? palette[0] : mixColor(palette[0], palette[3], 0.4),
      palette[3],
      0.95 * fade,
      0.12,
      i + frame * 0.01,
    ),
      kit.puff(
        vec3(centre.x + Math.cos(angle) * (radius + 2), crest * 0.9, centre.z + Math.sin(angle) * (radius + 2)),
        8 + crest * 0.15,
        mixColor(palette[0], palette[1], 0.4),
        palette[3],
        0.92 * fade,
        0.18,
        i * 7 + frame * 0.015,
      ),
      kit.puff(
        vec3(centre.x + Math.cos(angle) * (radius + 4), crest + 3, centre.z + Math.sin(angle) * (radius + 4)),
        5.5,
        [150, 220, 50],
        [60, 120, 26],
        0.9 * fade,
        0.25,
        i * 3 + frame * 0.02,
      ),
      i % 2 === 0 &&
        kit.puff(
          vec3(centre.x + Math.cos(angle) * (radius - 12), 4, centre.z + Math.sin(angle) * (radius - 12)),
          12,
          palette[3],
          [30, 10, 40],
          0.85 * fade,
          0.2,
          i,
        ));
  }
  if (frame % 2 === 0) {
    const angle = kit.rnd(frame, 3) * TAU;
    splashDrops(kit, vec3(centre.x + Math.cos(angle) * radius, 14, centre.z + Math.sin(angle) * radius), 4, 1.6, 20, palette, {
      size: 2.4,
      foam: [150, 220, 50],
    });
  }
}
/**
 * Builds a def for a blast going off around the user (exported as nova; famH.js uses it too). opts: colors or type, kind ('boom',
 * 'elec', 'dark', 'sludge', 'sound', 'gleam' or 'lava'; see novaCharge and novaBurst), from (the part the blast comes from,
 * default the body), alarm (Self-Destruct's blinking red charge), R (the least reach of the ground ring, 90), letGo (burst as soon
 * as the 2D move bursts, see letGoNow; also turns on track), jump (letGoNow's particle jump, 16), hitC (hit colours), hideP.
 * While live and before the burst the charge is drawn; Sludge Wave's ring follows the 2D one. The first hit sets off the burst
 * if it has not gone off yet, and each hit, 3 frames later, flashes a strike on the target, plus a bolt from the user for 'elec',
 * a sludge splash, splat and glow for 'sludge', and a dark cone rising round the target for 'dark'. If the move ends after
 * age 20 with no burst yet, it bursts then, but only for kind 'boom' (set by name), 'gleam', 'sound' or with letGo.
 */
const nova = (opts = {}) => ({
  track: !!opts.letGo,
  hideParticles: opts.hideP || isGlowing,
  hideLights: () => true,
  frame(use, kit) {
    const data = use.data,
      palette = paletteFor(opts, use);
    (opts.kind === 'sludge' && sludgeRing(use, kit, palette),
      opts.letGo && data.t0 == null && letGoNow(use, kit, opts.jump || 16) && novaBurst(use, kit, opts, palette),
      use.live && data.t0 == null && novaCharge(use, kit, palette, opts));
  },
  hit(use, kit, hit) {
    const palette = paletteFor(opts, use),
      target = hit.t,
      body = kit.body(target),
      scale = sizeOf(kit, target),
      dir = aim(kit, {
        f: use.f,
        t: target,
      });
    novaBurst(use, kit, opts, palette);
    const kind = opts.kind || 'boom';
    after(kit, 3, () => {
      (kit.strikeHit(body, opts.hitC || palette, 1.1 * scale, dir, {
        smoke: kind === 'boom',
        ring: false,
        h: hit,
        dark: kind === 'dark',
      }),
        kind === 'elec' &&
          kit.spawn(14, (progress, age) => {
            age % 2 === 0 &&
              zig(
                kit,
                kit.body(use.f),
                kit.body(target),
                1.5 * (1 - progress * 0.5),
                WHITE,
                palette[0],
                use.seed + age * 7 + hit.n,
                9,
                7,
                1 - progress,
              );
          }),
        kind === 'sludge' &&
          (splashDrops(kit, body, 22, 3.6, 34, palette, {
            size: 3.2 * scale,
            foam: [150, 220, 50],
          }),
          kit.spawn(90, (progress) =>
            drawDecal(
              kit,
              kit.feet(target).setY(0.6),
              (target.radius || 12) * 2,
              'splat',
              palette[0],
              palette[3],
              0.8 * (1 - progress * progress),
              {
                rot: hit.n,
              },
            ),
          ),
          kit.spawn(40, (progress) => kit.rim?.(target, [palette[0], [150, 220, 50], palette[2], palette[3]], 0.5 * (1 - progress)))),
        kind === 'dark' &&
          kit.spawn(22, (progress) =>
            kit.cone(
              kit.feet(target).setY(0),
              null,
              (target.radius || 12) * 1.1,
              kit.H(target) * 1.8 * easeOut(progress * 3),
              palette[1],
              palette[3],
              0.5 * (1 - progress) ** 1.3,
              {
                scroll: 3,
                erode: 0.3 + 0.6 * progress,
                hot: 0,
              },
            ),
          ));
    });
  },
  end(use, kit) {
    use.age > 20 &&
      (opts.kind === 'boom' || opts.kind === 'gleam' || opts.kind === 'sound' || opts.letGo) &&
      novaBurst(use, kit, opts, paletteFor(opts, use));
  },
});
/**
 * Where the 2D move's projectile is, on the line from the user's body to the target's body (in board space). Uses the shape (150
 * across or less) farthest along that line, else the mean of the five particles farthest along (ring particles left out). Returns
 * {k: share of the way, 0–1, p: the 3D point, w: size (16 for particles)}, or null with no shape and fewer than 3 particles.
 */
function projectileFront(use, kit) {
  const user = use.f,
    target = use.t,
    userX = user.x,
    userY = user.y - (user.z || 0) - (user.bodyH || 30) * 0.5,
    targetX = target.x,
    targetY = target.y - (target.z || 0) - (target.bodyH || 30) * 0.5,
    distance = Math.hypot(targetX - userX, targetY - userY) || 1,
    dirX = (targetX - userX) / distance,
    dirY = (targetY - userY) / distance;
  let best = null,
    bestAlong = -1e9;
  for (const blob of use.blobs) {
    if (Math.max(blob.w, blob.h) > 150) continue;
    const along = (blob.cx - userX) * dirX + (blob.cy - userY) * dirY;
    along > bestAlong && ((bestAlong = along), (best = blob));
  }
  if (best)
    return {
      k: clamp01(bestAlong / distance),
      p: kit.lift(best.cx, best.cy),
      w: Math.max(best.w, best.h),
    };
  const ranked = [];
  for (const particle of use.parts)
    particle.shape !== 'ring' && ranked.push([(particle.x - userX) * dirX + (particle.y - (particle.z || 0) - userY) * dirY, particle]);
  if (ranked.length < 3) return null;
  ranked.sort((a, b) => b[0] - a[0]);
  const count = Math.min(5, ranked.length);
  let sumX = 0,
    sumY = 0,
    sumAlong = 0;
  for (let i = 0; i < count; i++) ((sumX += ranked[i][1].x), (sumY += ranked[i][1].y - (ranked[i][1].z || 0)), (sumAlong += ranked[i][0]));
  return {
    k: clamp01(sumAlong / count / distance),
    p: kit.lift(sumX / count, sumY / count),
    w: 16,
  };
}
/**
 * Builds a def for something sent flying at the target that does its work where it lands (exported as sent; no other file
 * imports it). opts: fly(use, kit, pos, size, share) draws the shot each frame, land(use, kit, pos) once where it lands, wind(use,
 * kit, pos) the wind-up at the user before a shot shows, watch(use, kit) runs every frame, from (the part it leaves from), at (the
 * share of the way at which it lands, 0.84).
 * The shot follows projectileFront, starting at the user's part (launchFromPart) and easing after the 2D shot. It lands when it
 * gets past at, or once seen when the target has a new status. If the move ends with the shot over half way it lands on the
 * target's body; if no shot was ever seen, fakeFlight sends one. data.s0 and data.cf0 are the target's status and confusedT at
 * the start; data.p, data.w and data.k the last shot point, size and share; data.landAt the frame it landed. Only the first land
 * call is guarded by try/catch.
 */
const sent = (opts = {}) => ({
  track: true,
  hideParticles: () => true,
  hideLights: () => true,
  frame(use, kit) {
    const data = use.data,
      target = use.t;
    if (
      (data.s0 === void 0 && ((data.s0 = target.status ?? null), (data.cf0 = target.confusedT || 0)),
      opts.watch && opts.watch(use, kit),
      data.done)
    )
      return;
    const front = use.live || data.seen ? projectileFront(use, kit) : null;
    if ((front && front.k > (opts.at ?? 0.84)) || (data.seen && (target.status ?? null) !== data.s0 && target.status)) {
      ((data.done = true), (data.landAt = kit.frame));
      try {
        opts.land(use, kit, front ? front.p : kit.body(target));
      } catch (error) {
        console.warn('[3d move] land', error);
      }
      return;
    }
    if (!front) {
      if (!use.live) {
        data.seen && data.k > 0.5
          ? ((data.done = true), (data.landAt = kit.frame), opts.land(use, kit, kit.body(target)))
          : !data.seen && !data.fake && ((data.fake = true), fakeFlight(use, kit, opts));
        return;
      }
      data.seen
        ? data.p && opts.fly(use, kit, launchFromPart(use, kit, 's', data.p, opts.from), data.w || 16, data.k || 0)
        : opts.wind?.(use, kit, fromOf(kit, use.f, opts.from));
      return;
    }
    ((data.seen = true),
      (data.p = data.p ? data.p.lerp(front.p, 0.6) : front.p.clone()),
      (data.w = front.w),
      (data.k = front.k),
      opts.fly(use, kit, launchFromPart(use, kit, 's', data.p, opts.from), front.w, front.k));
  },
});
// For sent when the 2D move showed no shot: a 16-frame flight in a low arc (14 high) from the user's part to the target's body,
// then land there.
function fakeFlight(use, kit, opts) {
  const user = use.f,
    target = use.t,
    from = fromOf(kit, user, opts.from),
    to = kit.body(target);
  kit.spawn(16, (progress, age) => {
    const pos = from.clone().lerp(to, easeOut(progress));
    ((pos.y += Math.sin(progress * Math.PI) * 14),
      opts.fly(use, kit, pos, 16, progress),
      age === 15 && ((use.data.done = true), (use.data.landAt = kit.frame), opts.land(use, kit, to)));
  });
}
// Whether the target now has a status other than the one it had when the move started (data.s0, set by sent), and one of
// statuses if any are given (exported as took; no other file imports it). Like hasNewStatus in famD.js, which takes the statuses
// as one array.
const hasNewStatus = (use, ...statuses) => {
    const target = use.t;
    return !!target.status && target.status !== use.data.s0 && (!statuses.length || statuses.includes(target.status));
  },
  // Calls fn once, on the first of the next life frames in which hasNewStatus holds (exported as ifTook; no other file imports
  // it). Unlike onNewStatus in famD.js (40 frames), an error thrown by fn is not caught.
  onNewStatus = (kit, use, statuses, fn, life = 30) => {
    let done = false;
    kit.spawn(life, () => {
      !done && hasNewStatus(use, ...statuses) && ((done = true), fn());
    });
  },
  // Will-O-Wisp's blue flame.
  WISP_COLORS = [
    [90, 150, 255],
    [170, 210, 255],
    [240, 250, 255],
    [40, 70, 200],
  ],
  FIRE_COLORS = paletteOf('fire');
// One frame of a blue wisp: a flame with a lick above it and a white-hot core, flickering by phase, with a trail under trailKey.
function drawWisp(kit, pos, size, phase, frame, trailKey) {
  (kit.flame(pos, size, WISP_COLORS[1], WISP_COLORS[3], 0.8, 0.2, frame * 0.1 + phase),
    kit.lick(
      pos.clone().add(vec3(0, size * 0.4, 0)),
      size * 1.1,
      size * 2.4,
      WISP_COLORS[0],
      WISP_COLORS[3],
      0.7,
      0.25,
      Math.sin(frame * 0.2 + phase) * 0.3,
    ),
    kit.orb(pos, size * 0.32, WISP_COLORS[2], WISP_COLORS[0], 0.9, {
      hot: 0.7,
      scroll: 2,
    }),
    trailKey && kit.trail(trailKey, pos, size * 0.5, WISP_COLORS[0], WISP_COLORS[3], 12));
}
/**
 * A burn on a fighter for life frames (70): eight fire licks circling at its feet and rising, grey smoke from its head every 4
 * frames and a fire light; it fades in over 4 frames and out over the last 30%. A bigger version of burnFlames in famD.js (six
 * licks, smoke every 5 frames).
 */
function burnFlames(kit, fighter, life = 70) {
  kit.spawn(life, (progress, age, seed) => {
    const feet = kit.feet(fighter),
      height = kit.H(fighter),
      radius = fighter.radius || 12,
      fade = progress > 0.7 ? (1 - progress) / 0.3 : Math.min(1, age / 4);
    for (let i = 0; i < 8; i++) {
      const angle = i * 0.785 + age * 0.05,
        rise = (age * 0.06 + i * 0.37) % 1,
        flameHeight = height * (0.5 + 0.5 * kit.rnd(seed, i)) * (0.6 + 0.6 * rise);
      kit.lick(
        vec3(
          feet.x + Math.cos(angle) * radius * 0.9,
          Math.max(0, fighter.z || 0) + flameHeight * 0.5,
          feet.z + Math.sin(angle) * radius * 0.9,
        ),
        11,
        flameHeight * 1.2,
        FIRE_COLORS[1],
        FIRE_COLORS[3],
        0.85 * fade * (1 - rise * 0.6),
        0.2 + 0.6 * rise,
        angle,
      );
    }
    (age % 4 === 0 && kit.billow(kit.head(fighter), 1, 5, SMOKE[0], SMOKE[1], 30, 4, 0.6, 0.5),
      kit.light(kit.body(fighter), FIRE_COLORS[1], 0.6 * fade, 80));
  });
}
/**
 * Will-O-Wisp: a blue wisp grows at the user's ghost hand (and a smaller one at its other hand or left wing), then four wisps
 * circle each other along the 2D shot with trails. Where it lands, four wisps spiral in on the target for 20 frames, then burst in
 * a blue blaze and shell. If the target gets burned within 50 frames, it bursts into flame (burnFlames for 90 frames) with a
 * fire hit, a shake, a fire glow on its outline and embers. pos in land is not used.
 */
const WILL_O_WISP = sent({
    from: 'ghostHand',
    wind(use, kit, pos) {
      const grow = Math.min(1, use.age / 12),
        otherHand = hasHighHand(kit, use.f) ? kit.hand(use.f, 'L') : fromOf(kit, use.f, 'wingL');
      (drawWisp(kit, pos, 3 + 4 * grow, 0, kit.frame),
        kit.bloom(pos, 10, WISP_COLORS[0], 0.2),
        otherHand.distanceTo(pos) > 6 &&
          otherHand.distanceTo(kit.mouth(use.f)) > 3 &&
          (drawWisp(kit, otherHand, 2.5 + 3.5 * grow, 1, kit.frame), kit.bloom(otherHand, 8, WISP_COLORS[0], 0.16)));
    },
    fly(use, kit, pos, width) {
      const frame = kit.frame,
        orbit = Math.max(12, Math.min(22, width * 0.5));
      for (let i = 0; i < 4; i++) {
        const angle = frame * 0.14 + (i * TAU) / 4;
        drawWisp(
          kit,
          pos.clone().add(vec3(Math.cos(angle) * orbit, Math.sin(angle * 1.3 + i) * orbit * 0.3, Math.sin(angle) * orbit * 0.8)),
          10,
          i,
          frame,
          'wow' + use.id + i,
        );
      }
      kit.light(pos, WISP_COLORS[1], 0.6, 90);
    },
    land(use, kit, pos) {
      const target = use.t;
      (kit.spawn(20, (progress, age) => {
        const body = kit.body(target),
          reach = (target.radius || 12) * (1.6 - progress);
        for (let i = 0; i < 4; i++) {
          const angle = age * 0.25 + (i * TAU) / 4;
          drawWisp(
            kit,
            body.clone().add(vec3(Math.cos(angle) * reach, Math.sin(angle * 2) * 4, Math.sin(angle) * reach)),
            6 * (1 - progress * 0.6),
            i,
            kit.frame,
          );
        }
      }),
        after(kit, 18, () => {
          (kit.blaze(kit.body(target), 8, 7, WISP_COLORS[1], WISP_COLORS[3], 22, 10, 0.5),
            kit.spawn(12, (progress) =>
              kit.shell(kit.body(target), 8 + 18 * easeOut(progress), WISP_COLORS[0], WISP_COLORS[3], 0.6 * (1 - progress), {
                erode: 0.3 + 0.6 * progress,
              }),
            ));
        }),
        onNewStatus(
          kit,
          use,
          ['brn'],
          () => {
            (burnFlames(kit, target, 90),
              kit.strikeHit(
                kit.body(target),
                [FIRE_COLORS[0], FIRE_COLORS[0], FIRE_COLORS[1], FIRE_COLORS[3]],
                0.9 * sizeOf(kit, target),
                null,
                {
                  ring: false,
                },
              ),
              shake(kit, 0.3, kit.body(target)),
              kit.spawn(60, (progress) =>
                kit.rim?.(target, FIRE_COLORS, 0.6 * (1 - progress), {
                  scroll: 2,
                }),
              ),
              kit.embers?.(kit.body(target), 12, FIRE_COLORS, 80, {
                spread: target.radius || 12,
                size: 1.4,
              }));
          },
          50,
        ));
    },
  }),
  // Not used.
  POISON_COLORS = paletteOf('poison'),
  // Toxic's purple.
  TOXIC_COLORS = [
    [150, 60, 180],
    [196, 110, 226],
    [236, 200, 255],
    [70, 20, 90],
  ];
// A purple poison blob with a light highlight up on its left. frame is not used.
function drawToxicBlob(kit, pos, size, frame, index) {
  (kit.orb(pos, size, TOXIC_COLORS[0], TOXIC_COLORS[3], 1, {
    add: false,
    hot: 0.05,
    scroll: 1.4,
    seed: index * 0.3,
  }),
    kit.part('dot', pos.clone().add(vec3(-size * 0.3, size * 0.35, 0)), size * 0.45, TOXIC_COLORS[2], TOXIC_COLORS[1], 0.7, {
      add: true,
    }));
}
/**
 * Poison on a fighter for life frames (80): eight purple bubbles and wisps rising round it, fading as they rise, over a purple pool
 * and ring at its feet; it fades in over 5 frames and out over the last quarter. Like poisonBubbles in famD.js, which takes a
 * palette, draws seven and has no pool or ring.
 */
function poisonBubbles(kit, fighter, life = 80) {
  kit.spawn(life, (progress, age, seed) => {
    const feet = kit.feet(fighter),
      height = kit.H(fighter),
      radius = fighter.radius || 12,
      fade = progress > 0.75 ? (1 - progress) / 0.25 : Math.min(1, age / 5);
    for (let i = 0; i < 8; i++) {
      const rise = (age * 0.025 + i / 8) % 1,
        angle = i * 2.4 + age * 0.03;
      kit.part(
        i % 2 ? 'bubble' : 'wisp',
        vec3(
          feet.x + Math.cos(angle) * radius * 0.9,
          Math.max(0, fighter.z || 0) + height * (0.2 + 1.1 * rise),
          feet.z + Math.sin(angle) * radius * 0.9,
        ),
        i % 2 ? 3 : 8,
        TOXIC_COLORS[1],
        TOXIC_COLORS[3],
        fade * (1 - rise) * 0.9,
        {
          add: i % 2 === 0,
          rot: angle,
        },
      );
    }
    (kit.pool(vec3(feet.x, 0.6, feet.z), radius * 1.5, TOXIC_COLORS[0], TOXIC_COLORS[3], 0.55 * fade, {
      erode: 0.35,
      scroll: 0.5,
    }),
      drawRing(kit, vec3(feet.x, 1, feet.z), Y_AXIS, radius * 1.4, TOXIC_COLORS[1], TOXIC_COLORS[3], 0.5 * fade, {
        scroll: 1.5,
      }));
  });
}
/**
 * Toxic: a purple blob swells at the user's mouth, dripping sparks, then three blobs whirl round each other along the 2D shot with
 * trails, dripping. Where it lands (on the target if within 2.5 radii + 20, else on the ground there) it splashes, a purple orb
 * bursts and a purple pool with bubbles spreads for 70 frames. If the target gets poisoned within 40 frames, poisonBubbles rise
 * round it for 90 frames.
 */
const TOXIC = sent({
    from: 'mouth',
    wind(use, kit, pos) {
      const grow = Math.min(1, use.age / 12);
      (drawToxicBlob(kit, pos, 2 + 4 * grow, kit.frame, 0),
        kit.bloom(pos, 8, TOXIC_COLORS[0], 0.2),
        kit.frame % 3 === 0 &&
          kit.sparks(pos, 2, 1, TOXIC_COLORS[1], TOXIC_COLORS[0], 14, {
            len: 3,
            grav: 0.1,
          }));
    },
    fly(use, kit, pos, width) {
      const frame = kit.frame,
        orbit = Math.max(6, Math.min(11, width * 0.3));
      for (let i = 0; i < 3; i++) {
        const angle = frame * 0.2 + i * 2.09,
          blobPos = pos.clone().add(vec3(Math.cos(angle) * orbit, Math.sin(angle * 1.3) * orbit * 0.5, Math.sin(angle) * orbit));
        (drawToxicBlob(kit, blobPos, i ? 5 : 7, frame, i),
          kit.trail('tx' + use.id + i, blobPos, 2.6, TOXIC_COLORS[0], TOXIC_COLORS[3], 12));
      }
      frame % 2 === 0 &&
        splashDrops(kit, pos, 2, 0.8, 16, TOXIC_COLORS, {
          size: 2.2,
          foam: TOXIC_COLORS[1],
        });
    },
    land(use, kit, pos) {
      const target = use.t,
        onTarget = Math.hypot(pos.x - target.x, pos.z - target.y) < (target.radius || 12) * 2.5 + 20,
        ground = onTarget ? kit.feet(target) : vec3(pos.x, 0, pos.z),
        splashAt = onTarget ? kit.body(target) : pos.clone();
      (splashDrops(kit, splashAt, 16, 3, 30, TOXIC_COLORS, {
        size: 2.8,
        foam: TOXIC_COLORS[1],
      }),
        kit.spawn(10, (progress) =>
          kit.orb(splashAt, 4 + 10 * easeOut(progress), TOXIC_COLORS[0], TOXIC_COLORS[3], 0.8 * (1 - progress), {
            add: false,
            erode: 0.2 + 0.7 * progress,
            hot: 0,
          }),
        ),
        kit.spawn(70, (progress, age) => {
          const fade = progress > 0.7 ? (1 - progress) / 0.3 : 1;
          kit.pool(
            vec3(ground.x, 0.6, ground.z),
            (target.radius || 12) * 1.5 * (0.5 + 0.5 * easeOut(progress * 4)),
            TOXIC_COLORS[0],
            TOXIC_COLORS[3],
            0.7 * fade,
            {
              erode: 0.3,
              scroll: 0.5,
            },
          );
          for (let i = 0; i < 4; i++) {
            const rise = (age * 0.05 + i / 4) % 1;
            kit.part(
              'bubble',
              vec3(ground.x + Math.cos(i * 1.7) * 9, 1 + rise * 6, ground.z + Math.sin(i * 1.7) * 9),
              2.4 * (1 - rise * 0.4),
              TOXIC_COLORS[2],
              TOXIC_COLORS[1],
              fade * (1 - rise),
            );
          }
        }),
        onNewStatus(kit, use, ['psn', 'tox'], () => poisonBubbles(kit, target, 90), 40));
    },
  }),
  // Leech Seed's husk.
  SEED_HUSK = [
    [150, 120, 60],
    [70, 50, 24],
  ];
// A tumbling brown seed with a leaf sprouting from its top.
function drawSeed(kit, pos, size, frame, index) {
  (kit.rock(pos, [size * 0.8, size, size * 0.8], SEED_HUSK[0], SEED_HUSK[1], 1, {
    yaw: frame * 0.2 + index,
    pitch: frame * 0.13,
    seed: index * 0.2,
  }),
    kit.part('leaf', pos.clone().add(vec3(0, size * 0.9, 0)), size * 0.8, GRASS_COLORS[1], GRASS_COLORS[3], 1, {
      rot: frame * 0.2 + index,
    }));
}
/**
 * Leech Seed's vines on target for 90 frames: four leafy green vines wind up round it to near its top over the first third, and
 * from frame 14 green dots of drained life arc from the target's body to the user's; it fades over the last 20%.
 */
function leechVines(kit, use, target) {
  const user = use.f,
    seed = use.seed;
  kit.spawn(90, (progress, age) => {
    const feet = kit.feet(target),
      radius = (target.radius || 12) * 1.15 + 2,
      height = kit.H(target),
      grow = easeOut(progress * 3),
      fade = progress > 0.8 ? (1 - progress) / 0.2 : 1,
      segments = 7;
    for (let vine = 0; vine < 4; vine++) {
      let previous = null;
      for (let j = 0; j <= segments; j++) {
        const share = j / segments,
          angle = vine * 1.571 + share * 2.4 + kit.rnd(seed, vine) + age * 0.01,
          reach = radius * (1 - 0.3 * share),
          point = vec3(feet.x + Math.cos(angle) * reach, feet.y + height * 0.95 * share * grow, feet.z + Math.sin(angle) * reach);
        (previous && solidTube(kit, previous, point, 3.2 * (1 - 0.4 * share), GRASS_COLORS[0], GRASS_COLORS[3], fade),
          j % 2 === 1 &&
            share <= grow &&
            kit.part('leaf', point, 4.6, GRASS_COLORS[1], GRASS_COLORS[3], fade, {
              rot: angle,
            }),
          (previous = point));
      }
    }
    if (age > 14 && age % 2 === 0) {
      const from = kit.body(target),
        to = kit.body(user);
      for (let i = 0; i < 4; i++) {
        const share = clamp01(((age - 14) * 0.022 + i / 4) % 1),
          dotPos = from.clone().lerp(to, ease(share));
        ((dotPos.y += Math.sin(share * Math.PI) * (14 + 4 * i)),
          kit.part('dot', dotPos, 3.4, [200, 255, 140], GRASS_COLORS[0], fade * Math.sin(share * Math.PI), {
            add: true,
          }));
      }
    }
  });
}
/**
 * Leech Seed: three seeds circle the user's hand, then whirl round each other along the 2D shot with green trails, landing at
 * 0.86 of the way. At the target's feet: dust, leaves thrown up, a green ring spreading and a dust puff; unless the target is
 * Grass type (then only another dust puff), leechVines wind up it and drain dots flow back to the user. pos in land is not used.
 */
const LEECH_SEED = sent({
    at: 0.86,
    from: 'hand',
    wind(use, kit, pos) {
      const frame = kit.frame;
      for (let i = 0; i < 3; i++) {
        const angle = frame * 0.25 + i * 2.09;
        drawSeed(kit, pos.clone().add(vec3(Math.cos(angle) * 8, Math.sin(angle) * 5, Math.sin(angle) * 8)), 2.6, frame, i);
      }
    },
    fly(use, kit, pos, width) {
      const frame = kit.frame,
        orbit = Math.max(7, Math.min(13, width * 0.35));
      for (let i = 0; i < 3; i++) {
        const angle = frame * 0.3 + i * 2.09,
          seedPos = pos.clone().add(vec3(Math.cos(angle) * orbit, Math.sin(angle * 1.3) * orbit * 0.6, Math.sin(angle) * orbit));
        (drawSeed(kit, seedPos, 7, frame, i), kit.trail('ls' + use.id + i, seedPos, 2, GRASS_COLORS[1], GRASS_COLORS[3], 12));
      }
    },
    land(use, kit, pos) {
      const target = use.t,
        feet = kit.feet(target);
      (kit.debris(feet.clone().setY(2), 7, 1.8, DUST[0], DUST[1], 30, {
        size: 2.2,
        up: 1.3,
      }),
        throwBits(
          kit,
          feet.clone().setY(4),
          {
            cell: 'leaf',
            size: 4,
            ca: GRASS_COLORS[1],
            cb: GRASS_COLORS[3],
          },
          12,
          2.8,
          30,
          0.5,
        ),
        kit.spawn(16, (progress) =>
          drawFlatRing(
            kit,
            vec3(feet.x, 0.8, feet.z),
            6 + 30 * easeOut(progress),
            GRASS_COLORS[1],
            GRASS_COLORS[3],
            0.75 * (1 - progress) ** 1.3,
            {
              erode: progress * 0.5,
            },
          ),
        ),
        kit.billow(vec3(feet.x, 3, feet.z), 3, 5, DUST[0], DUST[1], 30, 8, 0.3, 0.5),
        (target.types || []).includes('grass')
          ? kit.billow(kit.feet(target).setY(3), 3, 5, DUST[0], DUST[1], 28, 8, 0.4, 0.5)
          : leechVines(kit, use, target));
    },
  }),
  // Steel grey for Spikes and purple for Toxic Spikes (light, dark).
  SPIKES_COLORS = [
    [176, 184, 200],
    [70, 76, 94],
  ],
  TOXIC_SPIKES_COLORS = [
    [176, 90, 206],
    [64, 22, 84],
  ],
  // The four arm directions of a caltrop: one straight up and three spread evenly below (a tetrahedron's corners).
  CALTROP_ARMS = [
    [0, 1, 0],
    [0.94, -0.33, 0],
    [-0.47, -0.33, 0.82],
    [-0.47, -0.33, -0.82],
  ];
// A caltrop at pos: four spikes along CALTROP_ARMS, turned by spin, round a knob.
function drawCaltrop(kit, pos, scale, spin, colors, alpha = 1) {
  const quat = new THREE.Quaternion().setFromEuler(new THREE.Euler(spin * 0.7, spin, 0));
  for (let i = 0; i < 4; i++) {
    const armDir = vec3(CALTROP_ARMS[i][0], CALTROP_ARMS[i][1], CALTROP_ARMS[i][2]).applyQuaternion(quat);
    kit.spire(pos, armDir, 2 * scale, 7.5 * scale, colors[0], colors[1], alpha, {
      seed: i * 0.2,
    });
  }
  kit.knob?.(pos, 1.6 * scale, [colors[0], colors[1]], alpha);
}
/**
 * Builds Spikes (toxic false) or Toxic Spikes (toxic true) on sent. Three small caltrops circle the user's hand, then five
 * tumble round each other along the 2D shot with trails, landing at 0.7 of the way. From there, over 130 frames, nine caltrops fly
 * in arcs, one after another, to spots scattered round the target's feet and stick in the ground, each leaving a mark (cracks, or
 * a purple splat), a dark or purple pool, a small spreading ring with dust and sparks as it lands, a glint now and then and, for
 * Toxic Spikes, rising bubbles. Once more than four have landed, a wide ring joins them round the target. All fade over the
 * last 20%.
 */
const spikes = (colors, toxic) =>
    sent({
      at: 0.7,
      from: 'hand',
      wind(use, kit, pos) {
        const frame = kit.frame;
        for (let i = 0; i < 3; i++) {
          const angle = frame * 0.25 + i * 2.09;
          drawCaltrop(
            kit,
            pos.clone().add(vec3(Math.cos(angle) * 11, Math.sin(angle) * 7 + 6, Math.sin(angle) * 11)),
            1.2,
            frame * 0.3 + i,
            colors,
          );
        }
      },
      fly(use, kit, pos, width) {
        const frame = kit.frame,
          orbit = Math.max(10, Math.min(18, width * 0.4));
        for (let i = 0; i < 5; i++) {
          const angle = i * 1.257 + frame * 0.1,
            caltropPos = pos
              .clone()
              .add(vec3(Math.cos(angle) * orbit * 1.4, Math.sin(angle * 1.7 + i) * orbit * 0.6, Math.sin(angle) * orbit * 1.4));
          (drawCaltrop(kit, caltropPos, 2, frame * 0.4 + i * 2, colors),
            kit.trail('sp' + use.id + i, caltropPos, 1.2, colors[0], colors[1], 8));
        }
      },
      land(use, kit, pos) {
        const target = use.t,
          feet = kit.feet(target),
          seed = use.seed,
          ringRadius = (target.radius || 12) + 30,
          from = pos.clone();
        kit.spawn(130, (progress, age) => {
          const fade = progress > 0.8 ? 1 - (progress - 0.8) / 0.2 : 1;
          let landed = 0;
          for (let i = 0; i < 9; i++) {
            const angle = i * 0.7 + kit.rnd(seed, i) * 0.4,
              reach = ringRadius * (0.62 + 0.5 * kit.rnd(seed, i + 9)),
              flight = Math.min(1, age / (6 + i)),
              spot = vec3(feet.x + Math.cos(angle) * reach, 7, feet.z + Math.sin(angle) * reach),
              caltropPos = from.clone().lerp(spot, flight);
            if (
              ((caltropPos.y += Math.sin(flight * Math.PI) * 22),
              drawCaltrop(kit, caltropPos, 3.2, flight < 1 ? age * 0.5 + i : i * 1.3, colors, fade),
              flight >= 1)
            ) {
              if (
                (landed++,
                drawDecal(
                  kit,
                  vec3(spot.x, 0.6, spot.z),
                  11,
                  toxic ? 'splat' : 'cracks',
                  toxic ? colors[0] : [60, 54, 50],
                  toxic ? colors[1] : [16, 14, 12],
                  0.85 * fade,
                  {
                    rot: angle,
                  },
                ),
                kit.pool(vec3(spot.x, 0.55, spot.z), 8, toxic ? colors[0] : SCORCH[0], toxic ? colors[1] : SCORCH[1], 0.6 * fade, {
                  erode: 0.35,
                }),
                age - (6 + i) < 12)
              ) {
                const settle = (age - (6 + i)) / 12;
                (drawFlatRing(kit, vec3(spot.x, 0.8, spot.z), 4 + 13 * settle, colors[0], colors[1], 0.8 * (1 - settle)),
                  settle === 0 &&
                    (kit.debris(vec3(spot.x, 2, spot.z), 3, 1.4, DUST[0], DUST[1], 22, {
                      size: 1.8,
                      up: 1.2,
                    }),
                    kit.sparks(vec3(spot.x, 4, spot.z), 4, 2, toxic ? colors[0] : [255, 236, 190], colors[1], 12, {
                      len: 4,
                    })));
              }
              ((age + i * 9) % 40 < 3 && kit.flare(caltropPos.clone().add(vec3(0, 5, 0)), 5, WHITE, colors[0], 0.8, i),
                toxic &&
                  (age + i * 7) % 24 < 12 &&
                  kit.part('bubble', vec3(spot.x, 2 + ((age + i * 7) % 24) * 0.4, spot.z), 2.6, colors[0], colors[1], fade * 0.8));
            }
          }
          if (landed > 4) {
            const grow = Math.min(1, (age - 10) / 10);
            kit.hoop?.(vec3(feet.x, 0.9, feet.z), null, ringRadius * 1.25, 2.2, colors[0], colors[1], 0.55 * fade * grow, {
              add: !!toxic,
              hot: 0.2,
              scroll: 0.6,
            });
          }
        });
      },
    }),
  // The amber halo round jaggedRing's tubes.
  AMBER_GLOW = [200, 110, 0];
/**
 * A ring with a zigzag edge round axis at centre: segments tubes between points pushed alternately out (+20%) and in (-14%), with
 * a little seeded noise, each wrapped in a wider faint amber tube. Skipped at alpha 0.02 or less. Like jaggedRing in famE.js,
 * which has no amber halo, glows less (hot 0.2) and can be drawn not additive.
 */
function jaggedRing(kit, centre, axis, radius, thickness, colorA, colorB, alpha, seed, segments = 10) {
  if (alpha <= 0.02) return;
  const quat = yAxisTo(axis);
  let previous = null;
  for (let i = 0; i <= segments; i++) {
    const index = i % segments,
      angle = (index * TAU) / segments,
      jag = radius * (1 + (index % 2 ? 0.2 : -0.14) + kit.srnd(seed, index) * 0.07),
      point = vec3(Math.cos(angle) * jag, 0, Math.sin(angle) * jag)
        .applyQuaternion(quat)
        .add(centre);
    (previous &&
      (kit.tube(previous, point, thickness, colorA, colorB, alpha, {
        scroll: 4,
        hot: 0.4,
        tileU: 0.5,
      }),
      kit.tube(previous, point, thickness * 2.4, AMBER_GLOW, AMBER_GLOW, alpha * 0.3, {
        scroll: 3,
        hot: 0,
        erode: 0.4,
      })),
      (previous = point));
  }
}
/**
 * Thunder Wave. While live a spark orb glows at the user's right hand, with a spark arcing to its left hand every 2 frames (or,
 * with no raised hands, at its brow arcing to its feet) and two short sparks flicking out. Three zigzag rings with a glow
 * keep sliding along the ground from the user to the target, widening; after the end only those past half way finish, fading
 * over 20 frames. From age 12 three zigzag rings wobble round the target's body. If the target becomes paralysed (data.s0 is
 * its status at the start) the rings squeeze in, pulse and thicken, and once (data.parAt) there is a strike, a shake, a
 * flickering electric outline with sparks for 80 frames and sparks arcing off its body for 40. distance is not used.
 */
const THUNDER_WAVE = {
    hideParticles: () => true,
    hideLights: () => true,
    frame(use, kit) {
      const data = use.data,
        user = use.f,
        target = use.t,
        frame = kit.frame,
        palette = ELECTRIC_COLORS;
      data.s0 === void 0 && (data.s0 = target.status ?? null);
      const fadeOut = endProgress(use, kit, 20),
        showing = fadeOut < 1,
        userFeet = kit.feet(user),
        targetFeet = kit.feet(target),
        distance = Math.hypot(targetFeet.x - userFeet.x, targetFeet.z - userFeet.z);
      if (use.live) {
        const handsUp = hasHighHand(kit, user),
          sparkFrom = handsUp ? kit.hand(user, 'R') : fromOf(kit, user, 'brow'),
          sparkTo = handsUp ? kit.hand(user, 'L') : kit.feet(user).setY(1),
          grow = Math.min(1, use.age / 10);
        if (
          (kit.orb(sparkFrom, 2 + 1.5 * grow, palette[1], palette[0], 0.8, {
            hot: 0.3,
            scroll: 3,
          }),
          kit.bloom(sparkFrom, 7, palette[0], 0.16),
          frame % 2 === 0)
        ) {
          zig(kit, sparkFrom, sparkTo, 0.7, WHITE, palette[0], frame * 3, 5, 5, 0.9);
          for (let i = 0; i < 2; i++) {
            const angle = kit.rnd(frame, i) * TAU;
            zig(
              kit,
              sparkFrom,
              sparkFrom.clone().add(vec3(Math.cos(angle) * 10, kit.srnd(frame, i + 3) * 8, Math.sin(angle) * 10)),
              0.6,
              palette[1],
              palette[0],
              frame * 3 + i,
              4,
              4,
              1,
            );
          }
        }
      }
      if (use.live || fadeOut < 1)
        for (let i = 0; i < 3; i++) {
          const share = (use.age * 0.03 + i / 3) % 1;
          if (!use.live && share < 0.5) continue;
          const ringPos = userFeet.clone().lerp(targetFeet, share).setY(2),
            ringAlpha = (1 - fadeOut) * Math.min(1, share * 5) * Math.min(1, (1 - share) * 5);
          (jaggedRing(kit, ringPos, Y_AXIS, 12 + 16 * share, 1.2, WHITE, palette[0], ringAlpha * 0.85, frame + i * 17),
            glowPool(kit, ringPos, 24 + 16 * share, palette[1], 0.15 * ringAlpha));
        }
      if (use.age > 12 && showing) {
        const body = kit.body(target),
          ringRadius = (target.radius || 12) * 1.35 + 6,
          paralysed = target.status === 'par' && data.s0 !== 'par',
          squeeze = paralysed ? 0.8 + 0.06 * Math.sin(frame * 1.3) : 1,
          alpha = Math.min(1, (use.age - 12) / 8) * (1 - fadeOut);
        for (let i = 0; i < 3; i++)
          jaggedRing(
            kit,
            vec3(body.x, body.y + (i - 1) * kit.H(target) * 0.28, body.z),
            vec3(Math.sin(frame * 0.05 + i * 2) * 0.3, 1, Math.cos(frame * 0.05 + i) * 0.3).normalize(),
            ringRadius * squeeze * (1 - 0.12 * Math.abs(i - 1)),
            paralysed ? 1.1 : 0.8,
            palette[0],
            AMBER_GLOW,
            alpha * 0.6,
            frame * 3 + i * 11,
          );
        paralysed &&
          data.parAt == null &&
          ((data.parAt = frame),
          kit.strikeHit(body, palette, 0.9 * sizeOf(kit, target), null, {
            smoke: false,
          }),
          shake(kit, 0.3, body),
          kit.spawn(80, (progress, age) => {
            const flicker = age % 6 < 3 ? 1 : 0.35;
            (kit.rim?.(target, [palette[3], palette[0], palette[1], palette[3]], 0.4 * (1 - progress) * flicker, {
              light: age % 6 < 3,
            }),
              age % 7 === 0 &&
                kit.sparks(kit.body(target), 4, 2.4, WHITE, palette[0], 12, {
                  len: 5,
                  up: 0.6,
                }));
          }),
          kit.spawn(40, (progress, age) => {
            if (!(age % 2))
              for (let i = 0; i < 3; i++) {
                const angle = kit.rnd(frame + age, i) * TAU;
                zig(
                  kit,
                  body,
                  body
                    .clone()
                    .add(
                      vec3(
                        Math.cos(angle) * ringRadius * 1.4,
                        kit.srnd(frame + age, i + 4) * kit.H(target) * 0.5,
                        Math.sin(angle) * ringRadius * 1.4,
                      ),
                    ),
                  0.8,
                  WHITE,
                  palette[0],
                  frame + age * 5 + i,
                  5,
                  4,
                  1 - progress,
                );
              }
          }));
      }
    },
  },
  // Confuse Ray's yellow and lilac.
  CONFUSE_COLORS = [
    [255, 220, 90],
    [190, 140, 255],
    [255, 250, 210],
    [90, 50, 170],
  ];
// A Confuse Ray orb (yellow for even index, lilac for odd) in a dark purple haze, with a glow and a trail under trailKey. frame
// is not used.
function drawConfuseOrb(kit, pos, size, frame, index, trailKey) {
  const color = index % 2 ? CONFUSE_COLORS[1] : CONFUSE_COLORS[0];
  (kit.orb(pos, size * 1.05, CONFUSE_COLORS[3], [30, 14, 60], 0.55, {
    add: false,
    hot: 0,
    scroll: 1,
    erode: 0.3,
  }),
    kit.orb(pos, size * 0.5, color, CONFUSE_COLORS[3], 0.9, {
      hot: 0.25,
      scroll: 2,
    }),
    kit.shell(pos, size, color, CONFUSE_COLORS[3], 0.55, {
      erode: 0.3,
      scroll: 2.5,
      hot: 0,
    }),
    kit.bloom(pos, size * 1.5, color, 0.14),
    trailKey && kit.trail(trailKey, pos, size * 0.5, color, CONFUSE_COLORS[3], 14));
}
/**
 * Confuse Ray: three small orbs circle the user's brow, then three bigger ones whirl round the 2D shot with trails, landing at
 * 0.82 of the way in a lilac shell and sparks at the target's head. Whenever the target's confusedT goes over 5 above its value
 * at the start (data.cf0; checked every frame by watch), once (data.dz): dizzyStars for 70 frames and three orbs circling over
 * its head for 60. width in fly and pos in land are not used.
 */
const CONFUSE_RAY = sent({
    at: 0.82,
    watch(use, kit) {
      const data = use.data,
        target = use.t;
      data.dz == null &&
        (target.confusedT || 0) > (data.cf0 || 0) + 5 &&
        ((data.dz = kit.frame),
        dizzyStars(kit, target, 70),
        kit.spawn(60, (progress, age) => {
          const centre = kit.head(target).add(vec3(0, 6, 0)),
            radius = (target.radius || 12) + 6,
            fade = progress > 0.75 ? (1 - progress) / 0.25 : 1;
          for (let i = 0; i < 3; i++) {
            const angle = -age * 0.18 + (i * TAU) / 3;
            drawConfuseOrb(
              kit,
              vec3(centre.x + Math.cos(angle) * radius, centre.y + Math.sin(angle * 2) * 3, centre.z + Math.sin(angle) * radius),
              4.5 * fade,
              kit.frame,
              i,
            );
          }
        }));
    },
    from: 'brow',
    wind(use, kit, pos) {
      const frame = kit.frame;
      for (let i = 0; i < 3; i++) {
        const angle = frame * 0.2 + i * 2.09;
        drawConfuseOrb(kit, pos.clone().add(vec3(Math.cos(angle) * 8, Math.sin(angle) * 6, Math.sin(angle) * 8)), 3.5, frame, i);
      }
    },
    fly(use, kit, pos, width) {
      const frame = kit.frame;
      for (let i = 0; i < 3; i++) {
        const angle = frame * 0.16 + i * 2.09;
        drawConfuseOrb(
          kit,
          pos.clone().add(vec3(Math.cos(angle) * 12, Math.sin(angle * 1.5) * 8, Math.sin(angle) * 12)),
          7,
          frame,
          i,
          'cr' + use.id + i,
        );
      }
      kit.light(pos, CONFUSE_COLORS[1], 0.5, 80);
    },
    land(use, kit, pos) {
      const target = use.t;
      (kit.spawn(12, (progress) =>
        kit.shell(kit.head(target), 6 + 14 * easeOut(progress), CONFUSE_COLORS[1], CONFUSE_COLORS[3], 0.6 * (1 - progress), {
          erode: 0.3 + 0.6 * progress,
        }),
      ),
        kit.sparks(kit.head(target), 8, 2.6, CONFUSE_COLORS[2], CONFUSE_COLORS[0], 16, {
          len: 5,
        }));
    },
  }),
  // Hypnosis's magenta and pink.
  HYPNOSIS_COLORS = [
    [214, 80, 220],
    [255, 140, 236],
    [255, 236, 170],
    [110, 40, 150],
  ],
  /**
   * Hypnosis. An eye opens over the user's head (over 10 frames), looking at the target, with two rings turning round its pupil;
   * for the first 30 frames a thin beam joins the user's brow to it. Rings travel in a loop from the brow to the target's head,
   * widening; at first they show only near the brow, and from frame 26 all the way. From age 26 a halo of three rings and eight
   * circling dots hangs over the target, with a glow at its feet. All fades in over 8 frames and out over 16 after the end. If
   * the target falls asleep (newly 'slp'), once (data.zz): sleepZs for 110 frames, a shell at its head, a glow on its outline,
   * sparks, dots spiralling down round it and a shake. On a miss, once (data.broke, which also removes the halo): three rings
   * burst out over its head with shards, sparks, a shell, a light shake and dots falling outward.
   */
  HYPNOSIS = {
    hideParticles: () => true,
    hideLights: () => true,
    frame(use, kit) {
      const frame = kit.frame,
        user = use.f,
        target = use.t,
        data = use.data,
        palette = HYPNOSIS_COLORS;
      (data.s0 === void 0 && (data.s0 = target.status ?? null),
        data.zz == null &&
          target.status === 'slp' &&
          data.s0 !== 'slp' &&
          ((data.zz = frame),
          sleepZs(kit, target, show(aim(kit, use)), 110),
          kit.spawn(18, (progress) =>
            kit.shell(kit.head(target), 6 + 24 * easeOut(progress), palette[1], palette[3], 0.65 * (1 - progress), {
              erode: 0.3 + 0.6 * progress,
            }),
          ),
          kit.spawn(50, (progress) =>
            kit.rim?.(target, palette, 0.55 * (1 - progress), {
              scroll: 0.6,
            }),
          ),
          kit.sparks(kit.head(target), 12, 2.4, palette[2], palette[0], 22, {
            len: 5,
            grav: -0.02,
          }),
          kit.spawn(40, (progress, age) => {
            for (let i = 0; i < 8; i++) {
              const angle = i * 0.785 + age * 0.05,
                dotHeight = kit.H(target) * (1.1 - progress) + 4,
                reach = (target.radius || 12) * (1.4 - 0.5 * progress);
              kit.part(
                'dot',
                vec3(target.x + Math.cos(angle) * reach, Math.max(0, target.z || 0) + dotHeight, target.y + Math.sin(angle) * reach),
                2.6,
                palette[2],
                palette[0],
                1 - progress,
                {
                  add: true,
                },
              );
            }
          }),
          shake(kit, 0.25, kit.head(target))));
      const fadeOut = endProgress(use, kit, 16);
      if (fadeOut >= 1) return;
      const alpha = Math.min(1, use.age / 8) * (1 - fadeOut),
        from = use.live ? (data.from = fromOf(kit, user, 'brow')) : data.from,
        to = use.live ? (data.to = kit.head(target)) : data.to;
      if (!from || !to) return;
      const dir = to.clone().sub(from),
        length = dir.length();
      dir.normalize();
      const ringAxis = dir
          .clone()
          .add(vec3(0, 0.15, 0.5))
          .normalize(),
        eyeAxis = dir.clone(),
        eyePos = kit.feet(user).add(vec3(0, kit.H(user) + 18, 0)),
        open = easeOut(use.age / 10),
        faceQuat = show(dir),
        eyeSize = 12,
        eyeQuat = faceQuat.clone().multiply(new THREE.Quaternion().setFromAxisAngle(X_AXIS, Math.PI / 2));
      (kit.shape(
        'ball',
        eyePos,
        [eyeSize * 1.1, eyeSize * (0.17 + 0.42 * open), eyeSize * 1.1],
        eyeQuat,
        palette[3],
        [30, 6, 44],
        0.95 * alpha,
        {
          add: false,
          mode: 4,
          scroll: 0,
          tileU: 1,
          tileV: 1,
          seed: 0.2,
          hot: 0,
          erode: 0,
        },
      ),
        kit.shape('ball', eyePos, [eyeSize, eyeSize * (0.15 + 0.4 * open), eyeSize], eyeQuat, palette[0], palette[3], 0.5 * alpha, {
          add: true,
          mode: 2,
          scroll: 1.2,
          tileU: 2,
          tileV: 2,
          seed: 0.2,
          hot: 0.05,
          erode: 0.2,
        }),
        kit.orb(eyePos, 4.2 * open + 0.3, palette[0], palette[3], 0.85 * alpha, {
          add: false,
          hot: 0,
          scroll: 1,
        }),
        kit.orb(eyePos, 2.2 * open + 0.2, [40, 10, 60], [10, 0, 20], alpha, {
          add: false,
          hot: 0,
        }),
        kit.bloom(eyePos, 10, palette[0], 0.08 * alpha),
        use.live &&
          use.age < 30 &&
          kit.tube(from, eyePos, 0.9, palette[0], palette[3], 0.5 * alpha, {
            hot: 0.2,
            scroll: -3,
            erode: 0.3,
          }));
      for (let i = 0; i < 2; i++)
        drawRing(kit, eyePos, eyeAxis, (5.5 + 3 * i) * open + 0.5, i ? palette[0] : palette[2], palette[3], 0.8 * alpha * open, {
          scroll: i ? -3 : 3,
          erode: 0.15,
        });
      const shown = Math.min(1, use.age / 26);
      for (let i = 0; i < 6; i++) {
        const share = (i / 6 + frame * 0.022) % 1;
        if (share > shown) continue;
        const ringPos = from.clone().addScaledVector(dir, share * length),
          ringRadius = 7 + 18 * share,
          ringAlpha = alpha * Math.min(1, share * 8) * (share > 0.85 ? (1 - share) / 0.15 : 1);
        (kit.hoop &&
          kit.hoop(ringPos, ringAxis, ringRadius * 1.08, 2.2, palette[3], palette[3], ringAlpha * 0.7, {
            add: false,
            hot: 0,
            scroll: 1,
          }),
          drawRing(kit, ringPos, ringAxis, ringRadius, i % 2 ? palette[0] : palette[2], palette[3], ringAlpha, {
            scroll: 2,
            erode: 0.1,
          }),
          drawRing(kit, ringPos, ringAxis, ringRadius * 0.55, i % 2 ? palette[2] : palette[0], palette[3], ringAlpha * 0.8, {
            scroll: -2,
          }));
      }
      if (use.age > 26 && !data.broke) {
        const haloPos = kit.feet(target).add(vec3(0, kit.H(target) + 8, 0)),
          grow = Math.min(1, (use.age - 26) / 10);
        for (let i = 0; i < 3; i++)
          drawRing(
            kit,
            haloPos.clone().add(vec3(0, i * 2.5, 0)),
            Y_AXIS,
            (target.radius || 12) * (0.6 + 0.35 * i) * grow + 1,
            i % 2 ? palette[0] : palette[2],
            palette[3],
            alpha * 0.85,
            {
              scroll: 2 * (i % 2 ? 1 : -1),
            },
          );
        for (let i = 0; i < 8; i++) {
          const angle = frame * 0.16 + i * 0.785,
            reach = (target.radius || 12) * 1.05 * grow;
          kit.part(
            'dot',
            vec3(haloPos.x + Math.cos(angle) * reach, haloPos.y + 2, haloPos.z + Math.sin(angle) * reach),
            2.6,
            palette[2],
            palette[0],
            alpha,
            {
              add: true,
            },
          );
        }
        glowPool(kit, kit.feet(target), (target.radius || 12) * 2, palette[0], 0.2 * alpha);
      }
    },
    miss(use, kit, hit) {
      const target = hit?.t || use.t,
        data = use.data;
      if (data.broke) return;
      data.broke = true;
      const breakPos = kit.head(target).add(vec3(0, 6, 0)),
        radius = target.radius || 12;
      for (let ring = 0; ring < 3; ring++)
        after(kit, ring * 3, () =>
          kit.spawn(18, (progress) => {
            (kit.hoop?.(
              breakPos.clone().add(vec3(0, ring * 4 - 4, 0)),
              Y_AXIS,
              radius * (0.9 + 0.3 * ring + 1.6 * easeOut(progress)),
              2.6 * (1 - progress) + 0.5,
              ring % 2 ? HYPNOSIS_COLORS[0] : HYPNOSIS_COLORS[1],
              HYPNOSIS_COLORS[3],
              0.85 * (1 - progress),
              {
                erode: 0.3 + 0.6 * progress,
                hot: 0.2,
              },
            ),
              kit.hoop?.(
                breakPos.clone().add(vec3(0, ring * 4 - 4, 0)),
                Y_AXIS,
                radius * (0.95 + 0.3 * ring + 1.6 * easeOut(progress)),
                3.6 * (1 - progress) + 0.6,
                HYPNOSIS_COLORS[3],
                HYPNOSIS_COLORS[3],
                0.6 * (1 - progress),
                {
                  add: false,
                  hot: 0,
                  erode: 0.3 + 0.6 * progress,
                },
              ));
          }),
        );
      (kit.shards?.(breakPos, 22, 3.4, HYPNOSIS_COLORS, 44, {
        up: 0.4,
        size: 3.6,
      }),
        kit.sparks(breakPos, 16, 3.2, HYPNOSIS_COLORS[1], HYPNOSIS_COLORS[0], 22, {
          len: 6,
        }),
        kit.spawn(14, (progress) =>
          kit.shell(breakPos, 6 + 24 * easeOut(progress), HYPNOSIS_COLORS[0], HYPNOSIS_COLORS[3], 0.45 * (1 - progress), {
            erode: 0.3 + 0.6 * progress,
          }),
        ),
        shake(kit, 0.15, breakPos),
        kit.spawn(24, (progress, age) => {
          for (let i = 0; i < 6; i++) {
            const angle = i * 1.047 + age * 0.08,
              reach = radius * (0.8 + 1.4 * easeOut(progress));
            kit.part(
              'dot',
              vec3(breakPos.x + Math.cos(angle) * reach, breakPos.y - 8 * progress * progress, breakPos.z + Math.sin(angle) * reach),
              2.6,
              HYPNOSIS_COLORS[1],
              HYPNOSIS_COLORS[0],
              1 - progress,
              {
                add: true,
              },
            );
          }
        }));
    },
  },
  // Pain Split's pink.
  PAIN_SPLIT_COLORS = [
    [255, 120, 170],
    [255, 190, 214],
    [255, 240, 246],
    [170, 40, 90],
  ],
  /**
   * Pain Split. While live a pink heart beats in the air half way between the two fighters (data.mid, 24 up), growing over 20
   * frames, with a ring pulsing out on strong beats, dots flowing into it from both fighters' bodies and a faint pink outline on
   * both. As soon as either fighter's HP differs from the start (data.h0), once (data.split): a flash, a shake and shards at the
   * heart, which is no longer drawn; two hearts fly from there in arcs to the two fighters over 34 frames with trails, then each
   * fighter gets a shell, a glow on its outline and sparks (rising on the user, falling on the target).
   */
  PAIN_SPLIT = {
    hideParticles: () => true,
    hideLights: () => true,
    frame(use, kit) {
      const data = use.data,
        user = use.f,
        target = use.t,
        frame = kit.frame,
        palette = PAIN_SPLIT_COLORS;
      if (
        (data.h0 == null && (data.h0 = [user.hp, target.hp]), data.split == null && (user.hp !== data.h0[0] || target.hp !== data.h0[1]))
      ) {
        data.split = frame;
        const meetPoint = data.mid
          ? data.mid.clone()
          : kit
              .body(user)
              .lerp(kit.body(target), 0.5)
              .add(vec3(0, 24, 0));
        (shake(kit, 0.3, meetPoint),
          kit.spawn(8, (progress) => {
            (kit.flare(meetPoint, 30 * (0.6 + 0.6 * easeOut(progress)), WHITE, palette[1], 0.8 * (1 - progress * progress), 0.4),
              kit.light(meetPoint, palette[0], 1 - progress, 160));
          }),
          kit.shards?.(meetPoint, 10, 2.6, palette, 34, {
            size: 2.6,
          }));
        for (const fighter of [user, target]) {
          const side = fighter === user ? -1 : 1;
          kit.spawn(34, (progress) => {
            const body = kit.body(fighter),
              heartPos = meetPoint.clone().lerp(body, easeOut(progress));
            ((heartPos.y += Math.sin(progress * Math.PI) * 18),
              kit.part('heart', heartPos, 11 * (1 - progress * 0.35), palette[0], palette[3], 1, {
                add: false,
                rot: side * (0.5 + progress * 3),
                w: 11 * (1 - progress * 0.35),
                h: 22 * (1 - progress * 0.35),
              }),
              kit.bloom(heartPos, 12, palette[0], 0.2),
              kit.trail('ps' + use.id + (side < 0 ? 'a' : 'b'), heartPos, 4, palette[0], palette[3], 16));
          });
        }
        after(kit, 34, () => {
          for (const fighter of [user, target]) {
            const isUser = fighter === user;
            (kit.spawn(16, (progress) =>
              kit.shell(kit.body(fighter), 6 + 18 * easeOut(progress), palette[1], palette[3], 0.6 * (1 - progress), {
                erode: 0.3 + 0.6 * progress,
              }),
            ),
              kit.spawn(40, (progress) => kit.rim?.(fighter, palette, 0.5 * (1 - progress))),
              kit.sparks(kit.body(fighter), 10, 2.8, palette[2], palette[0], 18, {
                up: isUser ? 1 : -0.4,
              }));
          }
        });
      }
      if (!use.live || data.split != null) return;
      const grow = Math.min(1, use.age / 8),
        mid = (data.mid = kit
          .body(user)
          .lerp(kit.body(target), 0.5)
          .add(vec3(0, 24, 0))),
        beat = 1 + 0.16 * Math.max(0, Math.sin(frame * 0.4)) ** 4,
        swell = Math.min(1, use.age / 20),
        size = (8 + 10 * swell) * beat;
      (kit.part('heart', mid, size * 1.12, palette[3], [60, 10, 30], grow, {
        add: false,
      }),
        kit.part('heart', mid, size, palette[0], palette[3], grow, {
          add: false,
        }),
        kit.part('heart', mid, size * 0.8, palette[1], palette[0], 0.45 * grow * (beat - 0.9) * 4, {
          add: true,
        }),
        kit.bloom(mid, size * 2.2, palette[0], 0.22 * grow),
        kit.light(mid, palette[0], 0.5 * grow, 110),
        Math.sin(frame * 0.4) > 0.97 &&
          kit.spawn(10, (progress) =>
            kit.hoop?.(
              mid,
              kit.toCam(mid),
              size * (1 + 1.2 * progress),
              1.6 * (1 - progress),
              palette[1],
              palette[3],
              0.6 * (1 - progress),
              {
                erode: progress * 0.5,
              },
            ),
          ));
      for (const fighter of [user, target]) {
        const body = kit.body(fighter);
        for (let i = 0; i < 5; i++) {
          const share = (frame * 0.03 + i / 5) % 1,
            dotPos = body.clone().lerp(mid, share);
          ((dotPos.y += Math.sin(share * Math.PI) * 8),
            kit.part('dot', dotPos, 3.4, palette[2], palette[0], grow * Math.sin(share * Math.PI), {
              add: true,
            }));
        }
        kit.rim?.(fighter, palette, 0.25 * grow, {
          light: false,
        });
      }
    },
  },
  PSYCHIC_COLORS = paletteOf('psychic');
/**
 * The Future Sight strike on target: a shake, and a psychic pillar (dark sheath, glowing body, bright core) that drops from 240 up
 * to the ground in 3 frames and stands for 26 frames, thinning, with three rings sliding down it, a big flash for 4 frames and a
 * glow at its foot. 3 frames in: a downward strike on the body, three rings rising up the target 3 frames apart, a flat ring
 * spreading, cracks and a glow on the ground with two rings for 110 frames, dark rocks, shards, embers and smoke. Not the same as
 * futureStrike in b.js (a ball falling into a pillar of light).
 */
function futureStrike(kit, target, seed) {
  const ground = kit.feet(target).setY(0),
    body = kit.body(target),
    scale = sizeOf(kit, target),
    radius = target.radius || 12,
    skyPoint = vec3(ground.x, 240, ground.z),
    base = vec3(ground.x, 0, ground.z),
    pillarRadius = radius * 1.15 + 8,
    hit = kit.hitAt?.(body, 20),
    weight = hit ? hitWeight(kit, hit) : 0.6;
  (shake(kit, 0.55 + 0.35 * weight, body),
    kit.spawn(26, (progress, age) => {
      const drop = easeOut(Math.min(1, age / 3)),
        fade = progress < 0.55 ? 1 : 1 - (progress - 0.55) / 0.45,
        tip = skyPoint.clone().lerp(base, drop),
        width = pillarRadius * (age < 3 ? 0.6 : 1) * (1 - 0.35 * progress);
      (kit.tube(skyPoint, tip, width * 1.4, PSYCHIC_COLORS[3], [40, 8, 50], 0.35 * fade, {
        add: false,
        hot: 0,
        scroll: -3,
        erode: 0.55,
        seed: 0.4,
      }),
        kit.tube(skyPoint, tip, width, PSYCHIC_COLORS[0], PSYCHIC_COLORS[3], 0.5 * fade, {
          hot: 0.15,
          scroll: -5,
          erode: 0.3,
        }),
        kit.tube(skyPoint, tip, width * 0.22, PSYCHIC_COLORS[1], PSYCHIC_COLORS[0], 0.8 * fade, {
          hot: 0.5,
          scroll: -7,
        }));
      for (let i = 0; i < 3; i++) {
        const ringY = 200 * (1 - ((age * 0.09 + i / 3) % 1));
        (ringY > tip.y + 6 || drop >= 1) &&
          kit.hoop?.(vec3(ground.x, ringY, ground.z), null, width * 1.5, 2.4, PSYCHIC_COLORS[1], PSYCHIC_COLORS[3], 0.8 * fade, {
            hot: 0.4,
            scroll: 2,
          });
      }
      if (age < 4) {
        const flash = 1 - age / 4;
        (kit.bloom(vec3(ground.x, 60, ground.z), 90 * scale, PSYCHIC_COLORS[0], 0.14 * flash),
          kit.light(vec3(ground.x, 120, ground.z), PSYCHIC_COLORS[1], flash, 420));
      }
      (kit.light(body, PSYCHIC_COLORS[1], fade, 160), glowPool(kit, base, pillarRadius * 3, PSYCHIC_COLORS[1], 0.3 * fade));
    }),
    after(kit, 3, () => {
      kit.strikeHit(body, [PSYCHIC_COLORS[0], PSYCHIC_COLORS[0], PSYCHIC_COLORS[1], PSYCHIC_COLORS[3]], 1.5 * scale, DOWN, {
        smoke: false,
        h: hit,
      });
      for (let ring = 0; ring < 3; ring++)
        after(kit, ring * 3, () =>
          kit.spawn(22, (progress) =>
            drawRing(
              kit,
              vec3(ground.x, 2 + ring * kit.H(target) * 0.45 + 12 * progress, ground.z),
              Y_AXIS,
              radius * (1.2 + 2 * easeOut(progress)),
              PSYCHIC_COLORS[1],
              PSYCHIC_COLORS[3],
              0.8 * (1 - progress),
              {
                erode: 0.2 + 0.5 * progress,
              },
            ),
          ),
        );
      kit.spawn(22, (progress) =>
        drawFlatRing(
          kit,
          vec3(ground.x, 0.8, ground.z),
          10 + 64 * scale * easeOut(progress),
          PSYCHIC_COLORS[1],
          PSYCHIC_COLORS[3],
          0.85 * (1 - progress) ** 1.3,
          {
            erode: progress * 0.5,
          },
        ),
      );
      const rotation = kit.rnd(seed, 5) * TAU;
      (kit.spawn(110, (progress, age) => {
        const fade = progress < 0.6 ? 1 : 1 - (progress - 0.6) / 0.4;
        kit.decal
          ? (drawDecal(kit, vec3(ground.x, 0.55, ground.z), radius * 2.6, 'cracks', [70, 30, 70], [20, 6, 24], 0.9 * fade, {
              rot: rotation,
            }),
            drawDecal(
              kit,
              vec3(ground.x, 0.65, ground.z),
              radius * 2.2,
              'soft',
              PSYCHIC_COLORS[0],
              PSYCHIC_COLORS[3],
              0.4 * fade * (1 - progress),
              {
                add: true,
              },
            ))
          : kit.pool(vec3(ground.x, 0.6, ground.z), radius * 1.8, PSYCHIC_COLORS[0], PSYCHIC_COLORS[3], 0.5 * (1 - progress * progress), {
              add: true,
              erode: 0.4,
              hot: 0.3,
            });
        for (let i = 0; i < 2; i++)
          drawRing(
            kit,
            vec3(ground.x, 0.9 + i * 0.2, ground.z),
            Y_AXIS,
            radius * (1.9 + 0.7 * i),
            PSYCHIC_COLORS[i],
            PSYCHIC_COLORS[3],
            0.6 * fade * (1 - progress),
            {
              scroll: (i ? -1 : 1) * 1.5,
              erode: 0.2,
            },
          );
      }),
        kit.debris(vec3(ground.x, 2, ground.z), 10, 2.8, DARK_ROCK[0], DARK_ROCK[1], 44, {
          size: 2.6 * scale,
          up: 1.4,
        }),
        kit.shards?.(body, 10, 3.4, PSYCHIC_COLORS, 40, {
          up: 0.6,
          size: 3 * Math.sqrt(scale),
        }),
        kit.embers?.(vec3(ground.x, 6, ground.z), 14, PSYCHIC_COLORS, 90, {
          spread: radius * 1.2,
          rise: 0.45,
          size: 1.5,
        }),
        kit.billow(
          vec3(ground.x, 4, ground.z),
          6,
          7 * scale,
          mixColor(PSYCHIC_COLORS[3], SMOKE[0], 0.5),
          SMOKE[1],
          70,
          radius * 1.3,
          0.5,
          0.6,
          {
            curl: 0.8,
          },
        ));
    }));
}
/**
 * Future Sight. While live an eye opens over the user's head with three tilted rings round it, five streaks rising from it and a
 * beam from the user's brow. start also runs a watcher for up to 900 frames: it waits for a new entry of this user in the board's
 * futures list (giving up 30 frames after the move ends if none comes), then, while the attack is pending, an orb in a shell and
 * two rings hangs over the target, sinking as the strike nears (nearness: 60 board ticks out to 0), with a ring closing in at its
 * feet faster and faster, dots falling round it and, in the last 30%, a beam from the orb to the ground. When the entry is done,
 * futureStrike hits the target (unless it is hidden or fainted).
 */
const FUTURE_SIGHT = {
    hideParticles: isGlowing,
    hideLights: () => true,
    start(use, kit) {
      const user = use.f,
        board = kit.b || kit.fx?.b,
        seed = use.seed,
        earlier = new Set(board?.futures || []);
      let future = null,
        finished = false,
        shown = 0;
      kit.spawn(900, (progress, age) => {
        if (finished || !board) return;
        if (
          !future &&
          ((future = (board.futures || []).find((entry) => entry.user === user && !entry.done && !earlier.has(entry)) || null), !future)
        ) {
          !use.live && kit.frame - use.ended > 30 && (finished = true);
          return;
        }
        const target = board.fighters?.[future.side];
        if (future.done) {
          ((finished = true), target && !target.hidden && !target.fainted && futureStrike(kit, target, seed));
          return;
        }
        if (!target || target.hidden || target.fainted) return;
        const ticksLeft = future.at - (board.tick ?? 0),
          nearness = clamp01(1 - ticksLeft / 60),
          alpha = Math.min(1, ++shown / 30) * 0.9,
          feet = kit.feet(target),
          orbY = Math.max(0, target.z || 0) + kit.H(target) * 1.3 + 34 - 12 * nearness + 4 * Math.sin(age * 0.07),
          radius = target.radius || 12,
          orbPos = vec3(feet.x, orbY, feet.z);
        (kit.orb(orbPos, 5 + 3 * nearness, PSYCHIC_COLORS[2], PSYCHIC_COLORS[0], alpha, {
          hot: 0.5,
          scroll: 2,
        }),
          kit.shell(orbPos, 11 + 4 * nearness, PSYCHIC_COLORS[1], PSYCHIC_COLORS[3], 0.5 * alpha, {
            erode: 0.3,
            scroll: 1.5,
          }),
          kit.light(orbPos, PSYCHIC_COLORS[1], 0.4 * alpha, 70));
        for (let i = 0; i < 2; i++)
          drawRing(
            kit,
            orbPos,
            vec3(Math.sin(age * 0.05 + i * 2) * 0.5, 1, Math.cos(age * 0.04 + i) * 0.5).normalize(),
            22 - 6 * nearness + i * 4,
            PSYCHIC_COLORS[1],
            PSYCHIC_COLORS[3],
            0.7 * alpha,
            {
              scroll: 2 * (i ? -1 : 1),
            },
          );
        const phase = (age * (0.02 + 0.05 * nearness)) % 1;
        if (
          (drawFlatRing(
            kit,
            vec3(feet.x, 0.8, feet.z),
            radius * (2.4 - 1.6 * phase),
            PSYCHIC_COLORS[1],
            PSYCHIC_COLORS[3],
            (0.4 + 0.4 * nearness) * alpha * phase,
            {
              erode: 0.2,
            },
          ),
          nearness > 0.7)
        ) {
          const beam = (nearness - 0.7) / 0.3;
          (kit.tube(orbPos, vec3(feet.x, 0.5, feet.z), 0.8 + 1.6 * beam, PSYCHIC_COLORS[2], PSYCHIC_COLORS[0], 0.7 * beam * alpha, {
            hot: 0.8,
            scroll: -6,
          }),
            glowPool(kit, feet, radius * 2, PSYCHIC_COLORS[1], 0.25 * beam * alpha));
        }
        if (nearness > 0)
          for (let i = 0; i < 4; i++) {
            const angle = age * 0.2 + i * 1.571,
              dotY = orbY * (1 - ((age * 0.04 + i * 0.25) % 1));
            kit.part(
              'dot',
              vec3(feet.x + Math.cos(angle) * radius * 1.4, dotY, feet.z + Math.sin(angle) * radius * 1.4),
              2.4,
              PSYCHIC_COLORS[2],
              PSYCHIC_COLORS[0],
              alpha * nearness,
              {
                add: true,
              },
            );
          }
      });
    },
    frame(use, kit) {
      if (!use.live) return;
      const frame = kit.frame,
        user = use.f,
        alpha = Math.min(1, use.age / 8),
        eyePos = kit.feet(user).add(vec3(0, kit.H(user) + 14, 0)),
        open = easeOut(use.age / 10),
        faceQuat = show(aim(kit, use));
      (kit.shape(
        'ball',
        eyePos,
        [9, 9 * (0.15 + 0.4 * open), 9],
        faceQuat.clone().multiply(new THREE.Quaternion().setFromAxisAngle(X_AXIS, Math.PI / 2)),
        PSYCHIC_COLORS[1],
        PSYCHIC_COLORS[3],
        0.8 * alpha,
        {
          add: true,
          mode: 2,
          scroll: 1.2,
          tileU: 2,
          tileV: 2,
          seed: 0.2,
          hot: 0.2,
          erode: 0.1,
        },
      ),
        kit.orb(eyePos, 3 * open + 0.3, PSYCHIC_COLORS[2], PSYCHIC_COLORS[0], alpha, {
          hot: 0.7,
          scroll: 2,
        }),
        kit.orb(eyePos, 1.4 * open + 0.2, [40, 10, 40], [10, 0, 10], alpha, {
          add: false,
          hot: 0,
        }));
      for (let i = 0; i < 3; i++)
        drawRing(
          kit,
          eyePos,
          vec3(Math.sin(frame * 0.08 + i * 2.1) * 0.6, 1, Math.cos(frame * 0.07 + i) * 0.6).normalize(),
          12 + i * 3,
          PSYCHIC_COLORS[i % 2],
          PSYCHIC_COLORS[3],
          0.6 * alpha,
          {
            scroll: 2,
          },
        );
      for (let i = 0; i < 5; i++) {
        const rise = (use.age * 5 + i * 30) % 150,
          share = rise / 150;
        kit.streak(
          eyePos.clone().add(vec3(Math.sin(i * 2.1) * 4, rise, Math.cos(i * 2.1) * 4)),
          Y_AXIS,
          16,
          2.6,
          PSYCHIC_COLORS[2],
          PSYCHIC_COLORS[0],
          0.8 * (1 - share * share) * alpha,
        );
      }
      kit.light(eyePos, PSYCHIC_COLORS[1], 0.5 * alpha, 80);
      const brow = fromOf(kit, user, 'brow');
      (kit.tube(brow, eyePos, 1 + 0.6 * open, PSYCHIC_COLORS[0], PSYCHIC_COLORS[3], 0.55 * alpha, {
        hot: 0.2,
        scroll: -4,
        erode: 0.3,
      }),
        kit.orb(brow, 1.6 + open, PSYCHIC_COLORS[1], PSYCHIC_COLORS[0], 0.7 * alpha, {
          hot: 0.3,
          scroll: 2,
        }));
    },
  },
  GHOST_COLORS = paletteOf('ghost'),
  // Poltergeist's grey-purple rock.
  HAUNTED_ROCK = [
    [132, 120, 116],
    [36, 28, 40],
  ],
  /**
   * Poltergeist. Five big rocks tear out of the ground on a ring round the target (leaving cracks and dark pits) and rise over 16
   * frames to hover and bob, each with a ghostly flame and wisps under it and wisps drifting up to it, over a ghostly ring and a
   * faint outline on the target; all fade over 16 frames after the end. Each hit throws rocks into the target's body (6 frames,
   * 2 frames apart, with trails), each ending in a dark strike, a shake, rock debris, dust and a rising wisp: a hit throws the
   * next rock still hovering, a later hit whose hit.d is over 1.4 times the first's throws all of them, and with none left rock
   * hit.n % 5 is thrown again. data.thrown marks the rocks no longer hovering.
   */
  POLTERGEIST = {
    hideParticles: () => true,
    hideLights: () => true,
    frame(use, kit) {
      const data = use.data,
        target = use.t,
        frame = kit.frame,
        fadeOut = endProgress(use, kit, 16);
      if (fadeOut >= 1) return;
      const count = 5,
        thrown = data.thrown || (data.thrown = []),
        feet = kit.feet(target),
        ringRadius = (target.radius || 12) * 1.9 + 16,
        height = kit.H(target),
        scale = sizeOf(kit, target),
        rise = easeOut(use.age / 16),
        alpha = 1 - fadeOut;
      for (let i = 0; i < count; i++) {
        const angle = (i * TAU) / count + use.seed * 0.1,
          spot = vec3(feet.x + Math.cos(angle) * ringRadius, 0, feet.z + Math.sin(angle) * ringRadius),
          size = Math.max(22, height * 0.7) * scale;
        if (
          (drawDecal(kit, vec3(spot.x, 0.6, spot.z), size * 0.75, 'cracks', [40, 30, 50], [8, 4, 14], 0.95 * alpha, {
            rot: angle,
          }),
          kit.pool(vec3(spot.x, 0.55, spot.z), size * 0.55, [16, 10, 24], [4, 2, 8], 0.9 * alpha, {
            erode: 0.3,
          }),
          thrown[i])
        )
          continue;
        const hover = (height * 0.6 + 12 + Math.sin(frame * 0.08 + i * 1.7) * 4) * rise,
          rockPos = spot.clone().setY(hover + 2);
        (kit.rock(rockPos, [size, size * 0.42, size * 0.8], HAUNTED_ROCK[0], HAUNTED_ROCK[1], alpha, {
          yaw: angle + frame * 0.012 * (i % 2 ? 1 : -1),
          pitch: Math.sin(frame * 0.05 + i) * 0.35,
          roll: Math.cos(frame * 0.04 + i) * 0.2,
          seed: i * 0.2,
        }),
          kit.flame(
            rockPos.clone().add(vec3(0, -size * 0.4, 0)),
            size * 0.6,
            GHOST_COLORS[1],
            GHOST_COLORS[3],
            0.4 * alpha,
            0.3,
            i + frame * 0.02,
          ),
          kit.part('wisp', rockPos.clone().add(vec3(0, -size * 0.3, 0)), size * 0.75, GHOST_COLORS[0], GHOST_COLORS[3], 0.4 * alpha, {
            add: true,
            rot: frame * 0.05 + i,
          }));
        for (let j = 0; j < 3; j++) {
          const share = (frame * 0.03 + j / 3 + i * 0.2) % 1,
            wispPos = spot.clone().lerp(rockPos, share);
          ((wispPos.x += Math.sin(frame * 0.2 + j + i) * 2),
            kit.part('wisp', wispPos, 5, GHOST_COLORS[1], GHOST_COLORS[3], 0.6 * alpha * Math.sin(share * Math.PI), {
              add: true,
              rot: share * 6 + i,
            }));
        }
        (rise < 1 &&
          frame % 3 === i % 3 &&
          kit.debris(vec3(spot.x, 1, spot.z), 2, 1.6, HAUNTED_ROCK[0], HAUNTED_ROCK[1], 22, {
            size: 2.4,
            up: 1.6,
          }),
          glowPool(kit, spot, size, GHOST_COLORS[1], 0.22 * alpha));
      }
      (drawFlatRing(kit, vec3(feet.x, 0.8, feet.z), ringRadius * 1.15, GHOST_COLORS[1], GHOST_COLORS[3], 0.5 * alpha, {
        scroll: 1.4,
      }),
        kit.light(kit.body(target), GHOST_COLORS[1], 0.35 * alpha, 100),
        kit.rim?.(target, [GHOST_COLORS[3], GHOST_COLORS[0], GHOST_COLORS[0], GHOST_COLORS[3]], 0.18 * alpha * rise, {
          light: false,
        }));
    },
    hit(use, kit, hit) {
      const data = use.data,
        target = hit.t,
        count = 5,
        thrown = data.thrown || (data.thrown = []),
        height = kit.H(target),
        scale = sizeOf(kit, target),
        ringRadius = (target.radius || 12) * 1.9 + 16,
        harder = hit.n > 0 && (hit.d || 0) > 1.4 * (use.hits[0]?.d || 1e9),
        weight = hitWeight(kit, hit),
        picks = [];
      for (let i = 0; i < count; i++) !thrown[i] && (harder || !picks.length) && picks.push(i);
      (picks.length || picks.push(hit.n % count),
        picks.forEach((rock, order) => {
          thrown[rock] = true;
          const feet = kit.feet(target),
            angle = (rock * TAU) / count + use.seed * 0.1,
            size = Math.max(22, height * 0.7) * scale,
            from = vec3(feet.x + Math.cos(angle) * ringRadius, height * 0.6 + 14, feet.z + Math.sin(angle) * ringRadius),
            body = kit.body(target);
          after(kit, order * 2, () => {
            (kit.spawn(6, (progress, age) => {
              const rockPos = from.clone().lerp(body, progress * progress);
              (kit.rock(rockPos, [size, size * 0.36, size * 0.8], HAUNTED_ROCK[0], HAUNTED_ROCK[1], 1, {
                yaw: angle + age * 0.5,
                pitch: age * 0.35,
                seed: rock * 0.2,
              }),
                kit.trail('pg' + use.id + rock, rockPos, size * 0.45, GHOST_COLORS[1], GHOST_COLORS[3], 14),
                kit.flame(rockPos, size * 0.55, GHOST_COLORS[0], GHOST_COLORS[3], 0.35, 0.3, age));
            }),
              after(kit, 6, () => {
                (kit.strikeHit(body, GHOST_COLORS, (harder ? 1.1 : 0.9) * scale, body.clone().sub(from).setY(0).normalize(), {
                  smoke: false,
                  dark: true,
                  h: hit,
                }),
                  shake(kit, (harder ? 0.45 : 0.25) + 0.35 * weight, body),
                  kit.debris(body, 10, 3, HAUNTED_ROCK[0], HAUNTED_ROCK[1], 44, {
                    size: 3.2 * scale,
                    up: 1.1,
                    bounce: 0.45,
                  }),
                  kit.billow(body, 4, 7, [120, 110, 120], [40, 32, 46], 40, 9, 0.35, 0.6),
                  kit.spawn(16, (progress) =>
                    kit.part(
                      'wisp',
                      body.clone().add(vec3(0, 8 + 14 * progress, 0)),
                      14 + 10 * progress,
                      GHOST_COLORS[0],
                      GHOST_COLORS[3],
                      0.5 * (1 - progress),
                      {
                        add: true,
                        rot: progress * 2 + rock,
                      },
                    ),
                  ));
              }));
          });
        }));
    },
  },
  // Draco Meteor's sky colours: purple fire, an orange-hot core, purple rock and the crater glow.
  DRACO_METEOR_LOOK = {
    fire: [
      [150, 92, 255],
      [70, 30, 190],
    ],
    core: [255, 170, 90],
    rock: [
      [96, 70, 120],
      [30, 20, 44],
    ],
    glow: [180, 120, 255],
  },
  // The palettes of single moves below, [main, light, hot, dark]; PETAL_GOLD is a colour pair for the gold petals.
  MYSTICAL_FIRE_COLORS = [
    [255, 120, 50],
    [255, 80, 200],
    [255, 230, 170],
    [140, 40, 170],
  ],
  PETAL_COLORS = [
    [255, 150, 196],
    [255, 206, 226],
    [255, 244, 250],
    [200, 70, 130],
  ],
  PETAL_GOLD = [
    [255, 236, 120],
    [220, 160, 40],
  ],
  HURRICANE_COLORS = [
    [170, 210, 245],
    [220, 236, 252],
    [255, 255, 255],
    [96, 140, 200],
  ],
  NIGHT_DAZE_COLORS = [
    [70, 40, 100],
    [226, 80, 200],
    [250, 200, 240],
    [18, 10, 30],
  ],
  SLUDGE_COLORS = [
    [150, 66, 186],
    [190, 110, 220],
    [236, 200, 255],
    [70, 26, 96],
  ],
  EXPLOSION_COLORS = [
    [255, 120, 40],
    [255, 190, 90],
    [255, 244, 200],
    [140, 40, 16],
  ],
  GLEAM_COLORS = [
    [255, 150, 204],
    [255, 214, 236],
    [255, 250, 240],
    [200, 80, 150],
  ],
  BOOMBURST_COLORS = [
    [240, 168, 56],
    [255, 212, 112],
    [255, 240, 196],
    [118, 64, 18],
  ],
  // The moves of this file, by name. Defs built elsewhere in the file are described where they are built.
  CUSTOM = {
    // A storm cloud gathers over the target, then a bolt strikes down on it (THUNDER).
    Thunder: THUNDER,
    // A beam shoots up from the user's mouth and a ring keeps closing on the target's feet, under a purple fire glow high over the
    // target; on the first hit three big purple meteors crash onto and around the target 3 frames apart (two on later hits), then
    // a small one every 7 frames while the move lasts.
    'Draco Meteor': sky({
      type: 'dragon',
      body: 'meteor',
      n: 3,
      m: 2,
      size: 16,
      fall: 11,
      shower: 7,
      fire: DRACO_METEOR_LOOK.fire,
      core: DRACO_METEOR_LOOK.core,
      rock: DRACO_METEOR_LOOK.rock,
      glow: DRACO_METEOR_LOOK.glow,
    }),
    // Lava pools at the user's feet and flames spout from the top of it (eruptionCall) under a fiery glow high up; hits rain
    // lava meteors onto and around the target (three, then two), then a small one every 10 frames.
    Eruption: sky({
      colors: LAVA_COLORS,
      body: 'meteor',
      n: 3,
      m: 2,
      size: 12,
      fall: 10,
      shower: 10,
      fire: [LAVA_COLORS[1], LAVA_COLORS[3]],
      rock: DARK_ROCK,
      glow: LAVA_COLORS[0],
      call: eruptionCall,
    }),
    // Rocks bob round the user's feet (rockSlideCall) and 3D rocks tumble over the 2D falling rocks; a hit then slams a rock onto
    // the target and throws stones off it. With no 2D rocks, earth rocks fall on the target instead (four, then three).
    'Rock Slide': sky({
      type: 'rock',
      body: 'rock',
      n: 4,
      m: 3,
      size: 11,
      track: true,
      call: rockSlideCall,
      rock: EARTH_ROCK,
    }),
    // A clump of snow and ice gathers and trembles over the target, then on each hit snow clumps drop onto and around it (three,
    // then two) and burst into snow piles.
    Avalanche: sky({
      type: 'ice',
      body: 'snow',
      n: 3,
      m: 2,
      size: 7,
      hang: true,
      call: () => {},
      hitC: ICE_HIT_COLORS,
    }),
    // Five icicles hang trembling over the target, then on each hit icicles drop onto and around it (four, then two); ice spires
    // burst out of the ground where they land and shatter after 52 frames.
    'Icicle Crash': sky({
      type: 'ice',
      body: 'ice',
      n: 4,
      m: 2,
      size: 6.5,
      hang: true,
      call: () => {},
      hitC: ICE_HIT_COLORS,
    }),
    // A water column shoots up from the user, taller with more HP (waterSpoutCall); hits drop water bombs onto and around the
    // target (three, then two) that splash into spreading pools with foam rings.
    'Water Spout': sky({
      type: 'water',
      body: 'bomb',
      n: 3,
      m: 2,
      size: 12,
      call: waterSpoutCall,
    }),
    // An eye over the user; later, an orb over the target sinks until a psychic pillar crashes down on it (FUTURE_SIGHT).
    'Future Sight': FUTURE_SIGHT,
    // Five haunted rocks rise round the target and are hurled into it on the hits (POLTERGEIST).
    Poltergeist: POLTERGEIST,
    // Dust and rocks churn at the user's feet as it digs, then a heaving mound marks it underground while cracks open under the
    // target; the hit bursts earth spires, a dust column and rocks out of the ground under the target (eruptAt 'dig').
    Dig: erupt({
      type: 'ground',
      kind: 'dig',
      h: 1.1,
    }),
    // A glowing crack runs along the ground from the user to the target, where a dark pool with glowing cracks forms; each hit
    // bursts a lava column 2.6 times the target's height out of the ground with dark rock spires, flying meteors and smoke.
    'Earth Power': erupt({
      colors: LAVA_COLORS,
      kind: 'lava',
      glow: LAVA_COLORS[0],
      line: true,
      h: 2.6,
      hideGround: () => true,
    }),
    // A flame burns in two small rings at the user's hand while magic flames circle a dark pool under the target; each hit
    // bursts an orange and magenta column of magic fire with hovering rings, sparks and embers, leaving cracks and rings behind.
    'Mystical Fire': erupt({
      colors: MYSTICAL_FIRE_COLORS,
      kind: 'magic',
      glow: MYSTICAL_FIRE_COLORS[1],
      h: 2.6,
      wind: mysticalFireWind,
    }),
    // Green beats ring out from the user's feet while root stubs pop up in a row toward the target; each hit makes five roots
    // curl up out of the ground round the target, throwing leaves.
    'Drum Beating': erupt({
      type: 'grass',
      kind: 'roots',
      n: 5,
      h: 1.5,
      glow: GRASS_COLORS[1],
      wind: drumBeatingWind,
    }),
    // A glowing crack runs from the user to the target; each hit makes nine big roots curl up round the target, throwing leaves.
    'Frenzy Plant': erupt({
      type: 'grass',
      kind: 'roots',
      n: 9,
      h: 2.5,
      glow: GRASS_COLORS[1],
      line: true,
      big: 1.35,
    }),
    // The same def as Earthquake in custom/v2b.js.
    Magnitude: v2bMoves.Earthquake,
    // A tall grey funnel of wind on the 2D storm, under a dark cloud cap with a dust skirt, carrying clouds, wind streaks, stones
    // and leaves while wind streams from the user's wings into it; the ground trembles. At the end it bursts, flinging clouds.
    Hurricane: storm({
      follow: true,
      colors: HURRICANE_COLORS,
      R: 1.55,
      H: 3.1,
      spin: 0.24,
      widen: 1.5,
      feedFrom: 'wings',
      sheath: [
        [150, 166, 190],
        [50, 60, 84],
      ],
      solid: true,
      light: false,
      rumble: 0.1,
      cap: [
        [96, 104, 124],
        [34, 38, 52],
      ],
      skirt: [
        [176, 160, 130],
        [96, 82, 62],
      ],
      bits: [
        {
          cell: 'puff',
          n: 30,
          size: 14,
          ca: [140, 152, 176],
          cb: [52, 60, 84],
          a: 0.8,
          rise: 0.008,
        },
        {
          cell: 'streak',
          n: 28,
          size: 16,
          w: 2.6,
          ca: HURRICANE_COLORS[0],
          cb: HURRICANE_COLORS[3],
          rise: 0.01,
        },
        {
          cell: 'rock',
          n: 12,
          size: 3.8,
          ca: STONE[0],
          cb: STONE[1],
          rise: 0.006,
        },
        {
          cell: 'leaf',
          n: 12,
          size: 4,
          ca: GRASS_COLORS[1],
          cb: GRASS_COLORS[3],
          rise: 0.014,
        },
      ],
      feed: {
        cell: 'streak',
        size: 14,
        w: 2.4,
        ca: HURRICANE_COLORS[0],
        cb: HURRICANE_COLORS[3],
        n: 14,
      },
      burst: true,
    }),
    // A wide, low swirl of fire stands on the target over scorched ground: two thick fire ropes, flames round its foot, smoke in
    // the middle, and flames, embers and smoke spiralling up, fed by flames from the user's wings.
    'Heat Wave': storm({
      type: 'fire',
      R: 1.75,
      H: 1.7,
      spin: 0.12,
      widen: 0.4,
      feedFrom: 'wings',
      sheath: [FIRE_COLORS[0], FIRE_COLORS[3]],
      flames: [FIRE_COLORS[1], FIRE_COLORS[3]],
      pool: SCORCH,
      core: [
        [70, 40, 30],
        [24, 12, 8],
      ],
      ropes: 2,
      ropeW: 1.3,
      bits: [
        {
          cell: 'flame',
          n: 12,
          size: 9,
          ca: FIRE_COLORS[1],
          cb: FIRE_COLORS[3],
          rise: 0.014,
        },
        {
          cell: 'dot',
          n: 16,
          size: 1.6,
          ca: GLOW_ORANGE,
          cb: GLOW_RED,
          add: true,
          rise: 0.02,
        },
        {
          cell: 'puff',
          n: 8,
          size: 8,
          ca: SMOKE[0],
          cb: SMOKE[1],
          a: 0.4,
          rise: 0.008,
        },
      ],
      feed: {
        cell: 'lick',
        size: 7.5,
        ca: FIRE_COLORS[1],
        cb: FIRE_COLORS[3],
        n: 14,
      },
    }),
    // A narrow fire vortex on the 2D fire nearest the target, with three fire ropes, flames round its foot, smoke inside and
    // flames and embers spiralling both ways, fed by flames from the user's mouth.
    'Fire Spin': storm({
      follow: 'lead',
      type: 'fire',
      R: 1.35,
      H: 2,
      spin: 0.24,
      widen: 0.25,
      feedFrom: 'mouth',
      sheath: [FIRE_COLORS[0], FIRE_COLORS[3]],
      flames: [FIRE_COLORS[1], FIRE_COLORS[3]],
      pool: SCORCH,
      core: [
        [70, 40, 30],
        [24, 12, 8],
      ],
      ropes: 3,
      bits: [
        {
          cell: 'lick',
          n: 8,
          size: 6.5,
          ca: FIRE_COLORS[1],
          cb: FIRE_COLORS[3],
          rise: 0.016,
        },
        {
          cell: 'flame',
          n: 6,
          size: 7,
          ca: FIRE_COLORS[0],
          cb: FIRE_COLORS[3],
          rise: 0.012,
          rev: true,
        },
        {
          cell: 'dot',
          n: 12,
          size: 1.5,
          ca: GLOW_ORANGE,
          cb: GLOW_RED,
          add: true,
          rise: 0.022,
        },
      ],
      feed: {
        cell: 'lick',
        size: 6,
        ca: FIRE_COLORS[1],
        cb: FIRE_COLORS[3],
        n: 8,
      },
    }),
    // A fire whirl on the 2D fire with three orange ropes, flames, fiery petals turning the other way and embers; each hit sends a
    // cone of fire up round the target.
    'Fiery Dance': storm({
      follow: true,
      type: 'fire',
      R: 1.7,
      H: 2.3,
      spin: 0.17,
      widen: 0.35,
      sheath: [FIRE_COLORS[0], FIRE_COLORS[3]],
      flames: [FIRE_COLORS[1], FIRE_COLORS[3]],
      pool: SCORCH,
      core: [
        [70, 40, 30],
        [24, 12, 8],
      ],
      ropes: 3,
      ropeC: [FIRE_COLORS[1], [255, 120, 60], FIRE_COLORS[3]],
      bits: [
        {
          cell: 'lick',
          n: 8,
          size: 6,
          ca: FIRE_COLORS[1],
          cb: FIRE_COLORS[3],
          rise: 0.014,
        },
        {
          cell: 'petal',
          n: 14,
          size: 3.6,
          ca: FIRE_COLORS[2],
          cb: FIRE_COLORS[0],
          add: true,
          rise: 0.012,
          rev: true,
        },
        {
          cell: 'dot',
          n: 10,
          size: 1.6,
          ca: GLOW_ORANGE,
          cb: GLOW_RED,
          add: true,
        },
      ],
      onHit: (use, kit, hit, palette, body, scale) =>
        kit.spawn(18, (progress) =>
          kit.cone(
            kit.feet(hit.t).setY(0),
            null,
            (hit.t.radius || 12) * 1.1,
            kit.H(hit.t) * 2 * easeOut(progress * 2.4),
            palette[1],
            palette[3],
            0.45 * (1 - progress) ** 1.3,
            {
              scroll: 3.5,
              erode: 0.3 + 0.6 * progress,
              hot: 0.2,
            },
          ),
        ),
    }),
    // A pink whirl of petals on the 2D storm: pink petals, gold petals turning the other way and streaks. At the end the petals
    // burst out with a ring.
    'Petal Blizzard': storm({
      colors: PETAL_COLORS,
      R: 1.3,
      H: 1.7,
      spin: 0.2,
      widen: 0.7,
      follow: true,
      sheath: [PETAL_COLORS[1], PETAL_COLORS[3]],
      light: false,
      bits: [
        {
          cell: 'petal',
          n: 60,
          size: 4.4,
          ca: PETAL_COLORS[1],
          cb: PETAL_COLORS[3],
          rise: 0.012,
        },
        {
          cell: 'petal',
          n: 16,
          size: 3.6,
          ca: PETAL_GOLD[0],
          cb: PETAL_GOLD[1],
          rise: 0.016,
          rev: true,
        },
        {
          cell: 'streak',
          n: 10,
          size: 9,
          ca: PETAL_COLORS[2],
          cb: PETAL_COLORS[0],
          rise: 0.01,
        },
      ],
      burst: true,
    }),
    // Pink and gold petals and streaks whirl round the user, with no sheath; each hit throws petals off the target with a ring
    // facing the camera.
    'Petal Dance': storm({
      colors: PETAL_COLORS,
      at: 'user',
      R: 1.45,
      H: 1.6,
      spin: 0.18,
      widen: 0.45,
      sheath: false,
      light: false,
      bits: [
        {
          cell: 'petal',
          n: 64,
          size: 5.2,
          ca: PETAL_COLORS[1],
          cb: PETAL_COLORS[3],
          rise: 0.01,
        },
        {
          cell: 'petal',
          n: 16,
          size: 4.2,
          ca: PETAL_GOLD[0],
          cb: PETAL_GOLD[1],
          rise: 0.014,
          rev: true,
        },
        {
          cell: 'streak',
          n: 8,
          size: 10,
          w: 2.2,
          ca: PETAL_COLORS[0],
          cb: PETAL_COLORS[3],
          rise: 0.012,
        },
      ],
      onHit: (use, kit, hit) => {
        (throwBits(
          kit,
          kit.body(hit.t),
          {
            cell: 'petal',
            size: 5,
            ca: PETAL_COLORS[1],
            cb: PETAL_COLORS[3],
          },
          18,
          4,
          34,
          0.4,
        ),
          kit.spawn(14, (progress) =>
            kit.hoop?.(
              kit.body(hit.t),
              kit.toCam(kit.body(hit.t)),
              8 + 26 * easeOut(progress),
              2.2 * (1 - progress) + 0.5,
              PETAL_COLORS[0],
              PETAL_COLORS[3],
              0.8 * (1 - progress),
              {
                erode: progress * 0.5,
                hot: 0.2,
              },
            ),
          ));
      },
    }),
    // A wide, low whirl of water on the target over a deep pool, spinning water and foam puffs and drops, fed by drops from the
    // user's mouth. At the end it bursts in a spray of water puffs with a ring.
    Whirlpool: storm({
      type: 'water',
      R: 1.8,
      H: 0.95,
      spin: 0.26,
      widen: 0.7,
      solid: true,
      sheath: [waterColors()[0], waterColors()[3]],
      pool: [waterColors()[3], [6, 20, 70]],
      light: false,
      feedFrom: 'mouth',
      burst: true,
      bits: [
        {
          cell: 'puff',
          n: 36,
          size: 7,
          ca: mixColor(waterColors()[0], waterColors()[3], 0.3),
          cb: waterColors()[3],
          a: 0.9,
          rise: 0.008,
          in: 0.9,
        },
        {
          cell: 'puff',
          n: 16,
          size: 5,
          ca: FOAM,
          cb: waterColors()[1],
          a: 0.85,
          rise: 0.012,
        },
        {
          cell: 'drop',
          n: 22,
          size: 3,
          ca: FOAM,
          cb: waterColors()[0],
          rise: 0.02,
        },
      ],
      feed: {
        cell: 'drop',
        size: 3.4,
        ca: FOAM,
        cb: waterColors()[0],
        n: 10,
      },
    }),
    // Water churns at the user's feet, then a breaking wave 170 wide and up to 56 high rolls to the target and crashes on it.
    Surf: wave({
      type: 'water',
      height: 56,
      width: 170,
    }),
    // Like Surf in mud: a brown wave with tan foam, throwing mud chunks.
    'Muddy Water': wave({
      colors: MUD_COLORS,
      foam: [220, 200, 160],
      height: 52,
      width: 175,
      cell: 'chunk',
    }),
    // An orange glow pulses faster and faster round the user with rings closing on its feet; then a flash, a fireball, a
    // mushroom cloud, a crater and a ring of dust racing out to at least 110.
    Explosion: nova({
      colors: EXPLOSION_COLORS,
      kind: 'boom',
      R: 110,
      hitC: [EXPLOSION_COLORS[0], EXPLOSION_COLORS[0], EXPLOSION_COLORS[1], EXPLOSION_COLORS[3]],
    }),
    // Like Explosion, but the glow blinks red like an alarm, faster and faster, and the ring reaches at least 100.
    'Self-Destruct': nova({
      colors: EXPLOSION_COLORS,
      kind: 'boom',
      R: 100,
      alarm: true,
      hitC: [EXPLOSION_COLORS[0], EXPLOSION_COLORS[0], EXPLOSION_COLORS[1], EXPLOSION_COLORS[3]],
    }),
    // Sparks crackle off the glowing user; then a white flash, an electric shell, bolts racing out along a ground ring, a scorch
    // mark with glowing cracks and little bolts on the ground; each hit also arcs a bolt from the user to the target.
    Discharge: nova({
      type: 'electric',
      kind: 'elec',
      R: 80,
    }),
    // A dark orb grows over the user's head, fed by a beam from its brow; when the 2D move bursts, a dark shell, a ring of dark
    // smoke and wisps out to at least 120 and a dark cloud; each hit raises a dark cone round the target.
    'Night Daze': nova({
      colors: NIGHT_DAZE_COLORS,
      kind: 'dark',
      R: 120,
      letGo: true,
      jump: 10,
    }),
    // Sludge spirals up round the user over a spreading pool; when the 2D move bursts, a sludge shell and a ring of sludge with
    // green bubbles, and a 3D sludge wall follows the 2D ring outward; each hit splashes sludge on the target.
    'Sludge Wave': nova({
      colors: SLUDGE_COLORS,
      kind: 'sludge',
      R: 110,
      letGo: true,
      hitC: [SLUDGE_COLORS[0], SLUDGE_COLORS[0], SLUDGE_COLORS[1], SLUDGE_COLORS[3]],
    }),
    // Sound rings shrink into a throbbing orb at the user's mouth; then a blast of sound rings flies at the target (soundBlast)
    // while a ground ring with dust spreads and rings swell round the mouth.
    Boomburst: nova({
      colors: BOOMBURST_COLORS,
      kind: 'sound',
      R: 90,
      from: 'mouth',
      hitC: [BOOMBURST_COLORS[0], BOOMBURST_COLORS[0], BOOMBURST_COLORS[1], BOOMBURST_COLORS[3]],
    }),
    // Two turning pink flares gather at the user's chest; then a flash, a pink shell, a ground ring and 14 rays tipped with
    // stars shooting out.
    'Dazzling Gleam': nova({
      colors: GLEAM_COLORS,
      kind: 'gleam',
      R: 80,
      from: 'chest',
      hitC: [GLEAM_COLORS[0], GLEAM_COLORS[0], GLEAM_COLORS[1], GLEAM_COLORS[3]],
    }),
    // A lava pool with flames spreads at the user's feet; when the 2D move bursts, a fireball, a crater, smoke, a ring of dark
    // rock and flames racing out and four lava meteors landing round about.
    'Lava Plume': nova({
      colors: LAVA_COLORS,
      kind: 'lava',
      R: 80,
      letGo: true,
      jump: 18,
      hitC: [LAVA_COLORS[0], LAVA_COLORS[0], LAVA_COLORS[1], LAVA_COLORS[3]],
    }),
    // An eye over the user sends rings at the target's head; Z's if it falls asleep (HYPNOSIS).
    Hypnosis: HYPNOSIS,
    // Purple blobs fly to the target and splash into a pool; bubbles if it is poisoned (TOXIC).
    Toxic: TOXIC,
    // Blue wisps fly to the target and circle it; flames if it is burned (WILL_O_WISP).
    'Will-O-Wisp': WILL_O_WISP,
    // Zigzag rings slide to the target and cling to it; sparks if it is paralysed (THUNDER_WAVE).
    'Thunder Wave': THUNDER_WAVE,
    // Seeds fly to the target and vines wind up it, draining life to the user (LEECH_SEED).
    'Leech Seed': LEECH_SEED,
    // Glowing orbs fly to the target's head; dizzy stars if it is confused (CONFUSE_RAY).
    'Confuse Ray': CONFUSE_RAY,
    // A heart beats between the fighters and splits in two when their HP changes (PAIN_SPLIT).
    'Pain Split': PAIN_SPLIT,
    // Grey caltrops fly over and scatter round the target's feet (spikes).
    Spikes: spikes(SPIKES_COLORS, false),
    // The same with purple caltrops that leave splats and bubbles (spikes).
    'Toxic Spikes': spikes(TOXIC_SPIKES_COLORS, true),
  };
// The water palette, for Whirlpool (a function declaration, so CUSTOM can call it before this line).
function waterColors() {
  return paletteOf('water');
}
export { CUSTOM, erupt, onNewStatus as ifTook, nova, sent, sky, storm, hasNewStatus as took, wave };
