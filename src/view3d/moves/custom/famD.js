// Custom 3D moves, family D: 32 thrown and shot moves, most of them built by two def builders the file also exports: hurl (one ball thrown
// at the target) and volley (many small shots).
// hurl: Moonblast, Fire Blast, Sludge Bomb, Gunk Shot, Mud Bomb, Focus Blast, Energy Ball, Electro Ball, Water Pulse, Rock Wrecker, Egg
// Bomb, Pollen Puff, Tri Attack, Spit Up, Dragon Rage and Sonic Boom. volley: Bullet Seed, Seed Bomb, Pin Missile, Ice Shard, Swift, Razor
// Leaf, Pay Day, Ancient Power, Air Slash, Psycho Cut, Dragon Darts, Water Shuriken, Gear Grind and Psyshock. Mirror Move and Metronome
// have defs of their own.
// Who uses it: moves/table.js merges CUSTOM into both MOVES3D and MOVES3D_V2 (after custom/v2.js, v2b.js, famA.js, famB.js and famC.js,
// before famE–famG), and no file merged later defines these moves again, so all 32 defs are the ones moves/index.js plays in the game.
// famH.js imports hurl, volley, fireBall, moonBall, focusBall, sludgeBall, needleAt, crystalAt, leafAt, rockAt, bladeAt, dartAt and seedAt.
// The other exports (blast, fanAmmo, leafBall, noGlare, pop, ring (ringAmmo here), scar, shards, sparkBall, starAt and waterBall) are
// imported by no file.
// How a hurl move looks: before the move's 2D projectile shows, a ball grows at the user's hand, mouth or another part, with a charge
// gathering in and a glow on the user (chargeGlow); then the ball follows the 2D projectile to the target with trails and shed dots,
// leaving the part with a ring burst (releaseBurst). A hit is an element blast (blast, or the def's own boom); a ball that misses, or is
// lost away from the target, falls to the ground in an arc and bursts there (fallToGround, groundBurst). A def may also draw a beam or a
// stream in place of the ball.
// How a volley move looks: each 2D projectile of the move it can find (trackBlobs, else trackParticles) is drawn as a small 3D shot
// (seedAt, needleAt, crystalAt, starAt, leafAt, coinAt, rockAt, drawGear, bladeAt, dartAt, shurikenAt) with a trail; while none fly the
// user shows its ammo (ringAmmo, fanAmmo or the def's own); each hit lands a small hit (pop, or the def's own land), and a shot may stay
// stuck in the target for a while.
// Local helpers: axes and rotations (X_AXIS, Y_AXIS, Z_AXIS, xAxisTo, yAxisTo, basisQuat, viewDir, lieFlat, bankedQuat, alongQuat), drawing
// helpers (FULL_SWEEP, drawRing, drawHoop, solidShape, solidTube, drawDecal), colours (WHITE, NORMAL_COLORS, SMOKE, DUST, SCORCH,
// SPRAY_WHITE, GRAVEL, paletteFor and the move palettes; GRASS_COLORS is not used), small helpers (shake, hitWeight, noGlare, hasHandUp,
// hasWings, sourcePart, partPoint, launchFromPart, idNumber, hasNewStatus, onNewStatus), shared effects (scar, fadingPool, splashDrops,
// shards, starRing, poisonBubbles, burnFlames, blast, pop, slashMark, sprout), the hurl builder and its parts (holdPoint, chargeGlow,
// releaseBurst, shedDots, ballTrail, streamReach, loseBall, fallToGround, groundBurst), the volley builder and its parts (trackBlobs,
// trackParticles, ringAmmo, fanPoint, fanAmmo), the balls of hurl moves (drawEnergyBall, sludgeBall, moonBall, fireBall, focusBall,
// leafBall, sparkBall, waterBall, drawBoulder, drawEgg, puffBall, drawTriAttack), the shots of volley moves (seedAt, needleAt, crystalAt,
// starAt, leafAt, coinAt, rockAt, drawGear, bladeAt, dartAt, shurikenAt) and the parts of single moves (sludgeSplash, sludgeGround,
// gatherDots, sludgeWind and sludgeTrail for the sludge moves; drawCrescent, groundCrescent and drawMoonlight for Moonblast; KANJI_ARMS,
// drawFireKanji and fireTrail for Fire Blast; focusBlastBoom, dragonFlames, psyshockBurst and metronomeFlourish). drawRing, xAxisTo and
// yAxisTo are the same as in famB.js, shake and hasHandUp as in custom/v2.js; sizeOf, near, gather, beamNow and zig come from custom/v2.js.
// Module state: metronomeCalled, a WeakMap from a fighter to true once its Metronome has called a move (Metronome's keep then leaves that
// fighter's 2D visuals shown). Per use, trackBlobs keeps data.seenV, a Map from each 2D visual it has taken as a shot (or a stand-in key
// for half of one) to that shot's state, and data.halves, a WeakMap from a 2D visual to the stand-in keys of its two halves; trackParticles
// keeps data.pid, a WeakMap from a 2D particle to the id it gave it. So a shot keeps its id, and with it its trail and launch ease, from
// frame to frame.
// Each move is a set of hooks (see moves/index.js: use is the move in progress, with user f, target t, data, seed, age, live, ended, hits,
// missed, blobs and parts). hit.n counts the hits of a use from 0, so even hits (n even) are the 1st, 3rd and so on. A palette is [main,
// light, hot (near white), dark], like the kit's TYPE palettes; a colour pair is [colorA, colorB] for one kit drawing.

import * as THREE from '/vendor/three/three.bundle.js';
import { V as vec3, pal as paletteOf, easeOut, mixc as mixColor } from '/view3d/moves/kit.js';
import { aim, show, roll, perp, after, segment, focus, flatIfOwn } from '/view3d/moves/arch.js';
import { sizeOf, near, gather, beamNow, zig } from '/view3d/moves/custom/v2.js';
// The world axes, white and a full turn (radians).
const X_AXIS = new THREE.Vector3(1, 0, 0),
  Y_AXIS = new THREE.Vector3(0, 1, 0),
  Z_AXIS = new THREE.Vector3(0, 0, 1),
  WHITE = [255, 255, 255],
  TAU = Math.PI * 2,
  // The rotations that turn +x, or +y, to dir (a unit vector), and the rotation whose local axes are xAxis, yAxis and zAxis.
  xAxisTo = (dir) => new THREE.Quaternion().setFromUnitVectors(X_AXIS, dir),
  yAxisTo = (dir) => new THREE.Quaternion().setFromUnitVectors(Y_AXIS, dir),
  basisQuat = (xAxis, yAxis, zAxis) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(xAxis, yAxis, zAxis)),
  // Mesh head and tail options that show the whole shape, none of it swept away.
  FULL_SWEEP = {
    head: 9,
    tail: -9,
  },
  /**
   * The way a flat shape should face to be seen square to dir: dir laid flat and reversed, bent toward world +z (down the 2D board, toward
   * the camera) and a little up, then made unit; world +z when they nearly cancel. The vector form of arch.js show, tipped up by 0.15.
   */
  viewDir = (dir) => {
    const faceDir = dir
      .clone()
      .setY(0)
      .normalize()
      .negate()
      .add(vec3(0, 0.15, 0.9));
    return (faceDir.lengthSq() < 0.05 && faceDir.set(0, 0, 1), faceDir.normalize());
  },
  /**
   * A flat ring (the kit's 'ring' mesh) of radius around pos, square to axis. Additive unless opts.add is false; opts: scroll (0.8), seed,
   * hot (0.3), erode. Not drawn at radius 0.3 or less, or alpha 0.01 or less. The same as drawRing in famA.js and famB.js.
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
  // A solid mesh of kind ('ball' or 'ring') at pos, size and quat, in mode 4 (the look of kit.rock and kit.spire), not additive; skipped at
  // alpha 0.02 or less.
  solidShape = (kit, kind, pos, size, quat, colorA, colorB, alpha = 1) => {
    alpha > 0.02 &&
      kit.shape(kind, pos, size, quat, colorA, colorB, Math.min(1, alpha), {
        add: false,
        mode: 4,
        ...FULL_SWEEP,
        scroll: 0,
        tileU: 1,
        tileV: 1,
        seed: 0,
        hot: 0,
        erode: 0,
      });
  },
  // A solid tube (mode 4) from from to to, radius thick; skipped under 0.3 long or at alpha 0.02 or less. (The solidTube of famB.js takes a
  // colour pair.)
  solidTube = (kit, from, to, radius, colorA, colorB, alpha = 1) => {
    const span = to.clone().sub(from),
      length = span.length();
    length < 0.3 ||
      alpha <= 0.02 ||
      kit.shape('tube', from, [length, radius, radius], xAxisTo(span.multiplyScalar(1 / length)), colorA, colorB, Math.min(1, alpha), {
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
  // A warm tan: normal-type moves (paletteFor), Egg Bomb, Tri Attack and Metronome. The same values as NORMAL_COLORS in famB.js.
  NORMAL_COLORS = [
    [240, 176, 84],
    [255, 210, 124],
    [255, 240, 204],
    [160, 100, 40],
  ],
  /**
   * The palette of a def: opts.colors (opts.colors(use) when it is a function), else NORMAL_COLORS for normal-type moves, else the kit
   * palette of opts.type or of the move's type. arch.js paletteFor has neither the function nor the tan.
   */
  paletteFor = (opts, use) =>
    (typeof opts.colors == 'function' ? opts.colors(use) : opts.colors) ||
    ((opts.type || use.move?.type) === 'normal' ? NORMAL_COLORS : paletteOf(opts.type || use.move?.type)),
  // The default hideParticles filter of hurl (also used by Pay Day and Mirror Move): the 2D glow particles, and any glowing particle that
  // is additive (add is not false).
  noGlare = (particle) => particle.shape === 'glow' || (!!particle.glow && particle.add !== false),
  // Colour pairs: grey smoke, pale dust and near black scorch (DUST and SCORCH have the values of v2.js DUST and SCORCH); SPRAY_WHITE is
  // the bluish white of water drops and spray.
  SMOKE = [
    [96, 88, 90],
    [34, 30, 34],
  ],
  DUST = [
    [204, 184, 150],
    [112, 94, 70],
  ],
  SCORCH = [
    [52, 36, 24],
    [22, 15, 10],
  ],
  SPRAY_WHITE = [236, 248, 255],
  // Shakes the camera (kit.cam, if there is one) unless power is tiny. The same as shake in v2.js.
  shake = (kit, power, pos) => {
    try {
      power > 0.02 && kit.cam?.(Math.min(1, power), pos);
    } catch {}
  },
  // How heavy a hit looks (kit.weight, 0–1), or 0.5 without a hit, for a fake hit (sludgeGround) or if that fails. v2.js hitWeight has no
  // fake test.
  hitWeight = (kit, hit) => {
    try {
      return hit && !hit.fake && kit.weight ? kit.weight(hit) : 0.5;
    } catch {
      return 0.5;
    }
  },
  /**
   * A glowing ring (kit.hoop) around axis at pos, over a wider, darker ring of darkColor (1.04 × radius, 1.8 × thickness, 0.55 × alpha,
   * not additive); without kit.hoop, a plain drawRing instead. Not drawn under radius 0.5 or alpha 0.02. opts: erode, hot, scroll. Like the
   * drawRing of v2.js, whose dark ring has 0.6 × alpha and which draws nothing without kit.hoop.
   */
  drawHoop = (kit, pos, axis, radius, thickness, colorA, colorB, darkColor, alpha, opts = {}) => {
    if (!(radius < 0.5 || alpha < 0.02)) {
      if (!kit.hoop) {
        drawRing(kit, pos, axis, radius, colorA, colorB, alpha, opts);
        return;
      }
      (kit.hoop(pos, axis, radius * 1.04, thickness * 1.8, darkColor, darkColor, alpha * 0.55, {
        add: false,
        hot: 0,
        erode: opts.erode ?? 0.1,
        scroll: 1,
      }),
        kit.hoop(pos, axis, radius, thickness, colorA, colorB, alpha, {
          hot: opts.hot ?? 0.35,
          erode: opts.erode ?? 0.1,
          scroll: opts.scroll ?? 1.6,
        }));
    }
  },
  // A decal on the ground (kit.decal, if there is one), unless alpha is 0.02 or less.
  drawDecal = (kit, pos, radius, cell, colorA, colorB, alpha, opts) => {
    kit.decal && alpha > 0.02 && kit.decal(pos, radius, cell, colorA, colorB, alpha, opts);
  },
  // A rotation that lays a shape drawn in its x–y plane flat on the ground (its z axis up), turned by angle about the vertical.
  lieFlat = (angle) =>
    new THREE.Quaternion().setFromAxisAngle(Y_AXIS, angle).multiply(new THREE.Quaternion().setFromAxisAngle(X_AXIS, -Math.PI / 2));
/**
 * A burn mark on the ground under pos for life frames, fading over the last 35%: a cracks decal (opts.cell) that grows a little, a wider
 * splat (unless opts.splat is false), both in opts.dark (default SCORCH), and with a palette, glowing cracks for the first opts.hotFor
 * (0.35) of its life and a glow pool for 30 frames. The kit's spawn counter seeds its turn. Like v2.js scorchGround, with a fainter splat
 * (0.5, not 0.55) and hot cracks (0.6, not 0.65).
 */
function scar(kit, pos, radius, palette, life = 100, opts = {}) {
  const decalPos = vec3(pos.x, 0.66, pos.z),
    rotation = kit.rnd(kit.serial || 1, 3) * TAU,
    dark = opts.dark || SCORCH;
  (kit.spawn(life, (progress) => {
    const fade = progress < 0.65 ? 1 : 1 - (progress - 0.65) / 0.35;
    (drawDecal(kit, decalPos, radius * (0.85 + 0.15 * easeOut(progress * 6)), opts.cell || 'cracks', dark[0], dark[1], 0.85 * fade, {
      rot: rotation,
      erode: progress * 0.4,
    }),
      opts.splat !== false &&
        drawDecal(kit, vec3(decalPos.x, 0.62, decalPos.z), radius * 1.3, 'splat', dark[0], dark[1], 0.5 * fade, {
          rot: rotation + 1,
          erode: 0.2 + progress * 0.4,
        }),
      palette &&
        progress < (opts.hotFor ?? 0.35) &&
        drawDecal(
          kit,
          vec3(decalPos.x, 0.78, decalPos.z),
          radius * 0.95,
          opts.cell || 'cracks',
          palette[1],
          palette[3],
          0.6 * (1 - progress / (opts.hotFor ?? 0.35)),
          {
            add: true,
            rot: rotation,
          },
        ));
  }),
    palette && kit.glowPool && kit.spawn(30, (progress) => kit.glowPool(decalPos, radius * 2, palette[0], 0.22 * (1 - progress))));
}
/**
 * The glow of a held ball for one frame, scaled by charge (0–1): a rim on the user (opts.rimA, default 0.22; none when it is 0), a glow
 * pool at pos and, with kit.hoop, a ring facing the camera that shrinks from 3.2 to 1 × opts.r (9) every 20 frames, brightest halfway.
 */
function chargeGlow(use, kit, palette, pos, charge, opts = {}) {
  const frame = kit.frame,
    user = use.f;
  if (
    (opts.rimA !== 0 &&
      kit.rim?.(user, palette, (opts.rimA ?? 0.22) * charge, {
        light: false,
        scroll: 2,
      }),
    kit.glowPool?.(pos, (opts.r || 9) * 3, palette[0], 0.2 * charge),
    kit.hoop)
  ) {
    const cycle = (frame * 0.05) % 1,
      toCamera = kit.toCam ? kit.toCam(pos) : Z_AXIS;
    kit.hoop(pos, toCamera, (opts.r || 9) * (3.2 - 2.2 * cycle), 1.4, palette[1], palette[0], 0.55 * charge * Math.sin(cycle * Math.PI), {
      hot: 0.25,
      scroll: 2,
    });
  }
}
/**
 * The burst as a ball leaves the user: over 12 frames a ring widens from 1.1 to 2.9 × size and slides back from pos against dir, fading;
 * sparks are thrown back; and the camera shakes by kick (none at 0). use is not used.
 */
function releaseBurst(use, kit, palette, pos, dir, size, kick = 0) {
  const origin = pos.clone(),
    heading = dir.clone(),
    darkColor = mixColor(palette[3], [10, 8, 14], 0.4);
  (kit.spawn(12, (progress) =>
    drawHoop(
      kit,
      origin.clone().addScaledVector(heading, -size * 0.6 * progress),
      heading,
      size * (1.1 + 1.8 * easeOut(progress)),
      size * 0.2 * (1 - progress) + 0.6,
      palette[1],
      palette[0],
      darkColor,
      0.8 * (1 - progress) ** 1.3,
      {
        erode: progress * 0.5,
      },
    ),
  ),
    kit.sparks(origin, 8, 3.2, palette[2], palette[1], 14, {
      dir: heading.clone().negate(),
      spread: 1.2,
      len: 6,
    }),
    kick > 0 && shake(kit, kick, origin));
}
/**
 * Every every frames (2), a glowing dot near pos (seeded by the frame) that drifts back against dir and sinks, shrinking and fading over 16
 * frames: the bits a flying ball sheds.
 */
function shedDots(kit, pos, dir, size, palette, frame, every = 2) {
  if (frame % every) return;
  const start = pos.clone().add(vec3(kit.srnd(frame, 4) * size * 0.6, kit.srnd(frame, 5) * size * 0.6, kit.srnd(frame, 6) * size * 0.6)),
    back = dir.clone().negate();
  kit.spawn(16, (progress, age) =>
    kit.part(
      'dot',
      start
        .clone()
        .addScaledVector(back, age * 0.5)
        .add(vec3(0, -age * 0.08, 0)),
      size * 0.16 * (1 - progress * 0.6),
      palette[1],
      palette[0],
      0.9 * (1 - progress),
      {
        add: true,
      },
    ),
  );
}
// Whether the fighter has a hand (the one nearer its opponent) above 30% of its height (the same as in v2.js), and whether it has a wing
// anchor.
const hasHandUp = (kit, fighter) =>
    kit.hasHands(fighter) ? kit.hand(fighter).y - Math.max(0, fighter.z || 0) > kit.H(fighter) * 0.3 : false,
  hasWings = (kit, fighter) => !!(kit.at(fighter, 'wingR') || kit.at(fighter, 'wingL'));
/**
 * The part a shot leaves from: the first of parts that fits the fighter. 'hand' needs a raised hand (hasHandUp); 'hands' needs one too and
 * gives handR or handL, by turns with index when it has both; 'wing' needs a wing anchor and gives wingR or wingL the same way; 'mouth',
 * 'face' and 'crown' always fit; any other name fits when the model has that anchor. 'mouth' when nothing fits.
 */
function sourcePart(kit, fighter, parts, index = 0) {
  for (const part of parts) {
    if (part === 'hand') {
      if (hasHandUp(kit, fighter)) return 'hand';
      continue;
    }
    if (part === 'hands') {
      if (!hasHandUp(kit, fighter)) continue;
      const right = kit.at(fighter, 'handR'),
        left = kit.at(fighter, 'handL');
      return right && left ? (index % 2 ? 'handL' : 'handR') : right ? 'handR' : 'handL';
    }
    if (part === 'wing') {
      if (!hasWings(kit, fighter)) continue;
      const right = kit.at(fighter, 'wingR'),
        left = kit.at(fighter, 'wingL');
      return right && left ? (index % 2 ? 'wingL' : 'wingR') : right ? 'wingR' : 'wingL';
    }
    if (part === 'mouth' || part === 'face' || part === 'crown' || kit.at(fighter, part)) return part;
  }
  return 'mouth';
}
// The point of a part from sourcePart: the hand (kit.hand), the mouth, the face (kit.head), the crown, or the anchor of that name (the
// mouth without it).
const partPoint = (kit, fighter, part) =>
    part === 'hand'
      ? kit.hand(fighter)
      : part === 'mouth'
        ? kit.mouth(fighter)
        : part === 'face'
          ? kit.head(fighter)
          : part === 'crown'
            ? kit.crown(fighter)
            : kit.at(fighter, part) || kit.mouth(fighter),
  // pos, eased out of the user's part over frames (kit.launch, one ease per key); pos itself when there is no part.
  launchFromPart = (use, kit, key, pos, part, frames = 9) => (part ? kit.launch(use, key, pos.clone(), use.f, part, frames) : pos),
  // The number in a shot's id: the id itself when it is a number (trackBlobs), else its digits ('p12' from trackParticles gives 12), 0
  // without any.
  idNumber = (id) => (typeof id == 'number' ? id : parseInt(String(id).replace(/\D+/g, ''), 10) || 0);
/**
 * A rotation whose x axis is dir and whose z axis is up, tipped sideways (toward perp(dir)) by tilt radians: a shape drawn in its x–y
 * plane (a kit.slash) lies level along dir, banked by tilt.
 */
function bankedQuat(dir, tilt = 0.55) {
  const side = perp(dir);
  (side.lengthSq() < 1e-4 && side.set(1, 0, 0), side.normalize());
  const up = vec3(0, Math.cos(tilt), 0).addScaledVector(side, Math.sin(tilt));
  return (up.addScaledVector(dir, -up.dot(dir)).normalize(), basisQuat(dir.clone(), vec3().crossVectors(up, dir).normalize(), up));
}
/**
 * count drops thrown up and out from pos over life frames, falling back (gravity opts.grav, 0.17) and gone below 0.8: opts.cell ('drop')
 * cells, every third a 'dot', seeded per spawn, fading out. speed scales how far they go. opts: dir (pushes them that way), size (2), up
 * (0.5; more throws them higher), a (alpha), add.
 */
function splashDrops(kit, pos, count, speed, life, colorA, colorB, opts = {}) {
  const origin = pos.clone(),
    push = opts.dir?.clone(),
    size = opts.size ?? 2,
    gravity = opts.grav ?? 0.17,
    cell = opts.cell || 'drop';
  kit.spawn(life, (progress, age, seed) => {
    for (let i = 0; i < count; i++) {
      const angle = kit.rnd(seed, i * 4) * TAU,
        lift = kit.rnd(seed, i * 4 + 1),
        dropSpeed = speed * (0.5 + 0.7 * kit.rnd(seed, i * 4 + 2)),
        velocity = vec3(Math.cos(angle) * (0.45 + 0.5 * lift), (opts.up ?? 0.5) + 0.9 * lift, Math.sin(angle) * (0.45 + 0.5 * lift));
      push && velocity.addScaledVector(push, 0.6);
      const point = origin.clone().addScaledVector(velocity, dropSpeed * age * 0.6);
      ((point.y -= gravity * age * age * 0.5),
        !(point.y < 0.8) &&
          kit.part(
            i % 3 ? cell : 'dot',
            point,
            size * (0.6 + 0.8 * kit.rnd(seed, i * 4 + 3)),
            colorA,
            colorB,
            (opts.a ?? 1) * (1 - progress * progress),
            {
              add: !!opts.add,
              rot: angle,
            },
          ));
    }
  });
}
/**
 * count pieces flung out in all directions from pos over life frames, fast at first and slowing, with gravity opts.grav (0.1) and never
 * below 1, turning as they go and fading out: opts.cell ('shard') cells opts.w × and opts.h × their size wide and tall (1.1 and 2.6).
 * opts: size (2.6), add.
 */
function shards(kit, pos, count, speed, life, colorA, colorB, opts = {}) {
  const origin = pos.clone(),
    size = opts.size ?? 2.6,
    gravity = opts.grav ?? 0.1;
  kit.spawn(life, (progress, age, seed) => {
    for (let i = 0; i < count; i++) {
      const yaw = kit.rnd(seed, i * 4) * TAU,
        polar = Math.acos(kit.srnd(seed, i * 4 + 1) * 0.9),
        shardSpeed = speed * (0.5 + 0.7 * kit.rnd(seed, i * 4 + 2)),
        travel = (1 - Math.pow(0.9, age)) / 0.1,
        point = vec3(
          origin.x + Math.sin(polar) * Math.cos(yaw) * shardSpeed * travel,
          origin.y + (Math.cos(polar) * 0.8 + 0.3) * shardSpeed * travel - gravity * age * age * 0.5,
          origin.z + Math.sin(polar) * Math.sin(yaw) * shardSpeed * travel,
        );
      point.y < 1 && (point.y = 1);
      const shardSize = size * (0.6 + 0.8 * kit.rnd(seed, i * 4 + 3));
      kit.part(opts.cell || 'shard', point, shardSize, colorA, colorB, 1 - progress * progress, {
        add: !!opts.add,
        w: shardSize * (opts.w ?? 1.1),
        h: shardSize * (opts.h ?? 2.6),
        rot: yaw + age * 0.3 * kit.srnd(seed, i + 60),
      });
    }
  });
}
/**
 * count stars in a ring around pos that spreads from 0.25 to 1 × radius over life frames while it turns slowly, each twinkling, fading
 * over the last 45%; with flares (the default) every other star has a white flare too. The ring lies in quat's x–y plane (the world x–y
 * plane without quat).
 */
function starRing(kit, pos, count, radius, colorA, colorB, life = 26, quat = null, flares = true) {
  const centre = pos.clone(),
    xAxis = quat ? vec3(1, 0, 0).applyQuaternion(quat) : X_AXIS,
    yAxis = quat ? vec3(0, 1, 0).applyQuaternion(quat) : Y_AXIS;
  kit.spawn(life, (progress, age, seed) => {
    const spread = easeOut(progress * 1.4),
      fade = progress > 0.55 ? 1 - (progress - 0.55) / 0.45 : 1;
    for (let i = 0; i < count; i++) {
      const angle = (i * TAU) / count + age * 0.03,
        distance = radius * (0.25 + 0.75 * spread) * (0.9 + 0.2 * kit.rnd(seed, i)),
        point = centre
          .clone()
          .addScaledVector(xAxis, Math.cos(angle) * distance)
          .addScaledVector(yAxis, Math.sin(angle) * distance),
        twinkle = 0.7 + 0.3 * Math.sin(age * 0.9 + i * 2);
      (kit.part('star', point, (2.6 + 1.6 * kit.rnd(seed, i + 9)) * twinkle * (1 - progress * 0.4), colorA, colorB, fade, {
        add: true,
        rot: age * 0.15 + i,
      }),
        flares && i % 2 === 0 && kit.flare(point, 4 * twinkle, WHITE, colorA, 0.5 * fade, i));
    }
  });
}
// Whether the target has a status now that it did not have at the start (data.s0), and one of statuses when given.
const hasNewStatus = (use, statuses) => {
    const target = use.t,
      status = target.status;
    return !!status && status !== use.data.s0 && (!statuses || statuses.includes(status));
  },
  // Runs fn once (errors are ignored) on the first frame within life frames (40) that the target has a new status (hasNewStatus).
  onNewStatus = (kit, use, statuses, fn, life = 40) => {
    let done = false;
    kit.spawn(life, () => {
      if (!done && hasNewStatus(use, statuses)) {
        done = true;
        try {
          fn();
        } catch {}
      }
    });
  };
/**
 * Poison on a fighter for life frames (70): seven bubbles and wisps (palette's light and dark) rising round it, fading as they rise; it
 * fades in over 5 frames and out over the last quarter. hurl shows it for a new status when the def has no took.
 */
function poisonBubbles(kit, fighter, palette, life = 70) {
  kit.spawn(life, (progress, age) => {
    const feet = kit.feet(fighter),
      height = kit.H(fighter),
      radius = fighter.radius || 12,
      fade = progress > 0.75 ? (1 - progress) / 0.25 : Math.min(1, age / 5);
    for (let i = 0; i < 7; i++) {
      const rise = (age * 0.025 + i / 7) % 1,
        angle = i * 2.4 + age * 0.03;
      kit.part(
        i % 2 ? 'bubble' : 'wisp',
        vec3(
          feet.x + Math.cos(angle) * radius * 0.9,
          Math.max(0, fighter.z || 0) + height * (0.2 + 1.1 * rise),
          feet.z + Math.sin(angle) * radius * 0.9,
        ),
        i % 2 ? 3 : 8,
        palette[1],
        palette[3],
        fade * (1 - rise) * 0.85,
        {
          add: i % 2 === 0,
          rot: angle,
        },
      );
    }
  });
}
/**
 * A burn on a fighter for life frames (60): six fire licks circling at its feet and rising, grey smoke from its head every 5 frames and a
 * fire light; it fades in over 4 frames and out over the last 30%.
 */
function burnFlames(kit, fighter, life = 60) {
  const fire = paletteOf('fire');
  kit.spawn(life, (progress, age, seed) => {
    const feet = kit.feet(fighter),
      height = kit.H(fighter),
      radius = fighter.radius || 12,
      fade = progress > 0.7 ? (1 - progress) / 0.3 : Math.min(1, age / 4);
    for (let i = 0; i < 6; i++) {
      const angle = i * 1.05 + age * 0.05,
        rise = (age * 0.06 + i * 0.37) % 1,
        flameHeight = height * (0.4 + 0.4 * kit.rnd(seed, i)) * (0.6 + 0.6 * rise);
      kit.lick(
        vec3(
          feet.x + Math.cos(angle) * radius * 0.85,
          Math.max(0, fighter.z || 0) + flameHeight * 0.5,
          feet.z + Math.sin(angle) * radius * 0.85,
        ),
        9,
        flameHeight * 1.1,
        fire[1],
        fire[3],
        0.75 * fade * (1 - rise * 0.6),
        0.2 + 0.6 * rise,
        angle,
      );
    }
    (age % 5 === 0 && kit.billow(kit.head(fighter), 1, 4, SMOKE[0], SMOKE[1], 26, 4, 0.6, 0.45),
      kit.light(kit.body(fighter), fire[1], 0.5 * fade, 70));
  });
}
// A pool of colorA and colorB on the ground under pos that spreads to its full radius over the first quarter and fades out over life
// frames.
const fadingPool = (kit, pos, radius, colorA, colorB, life = 70, alpha = 0.7) => {
  const poolPos = vec3(pos.x, 0.55, pos.z);
  kit.spawn(life, (progress) =>
    kit.pool(poolPos, radius * (0.7 + 0.3 * easeOut(progress * 4)), colorA, colorB, alpha * (1 - progress) ** 1.3, {
      erode: 0.3 + progress * 0.4,
    }),
  );
};
/**
 * How far a stream from the board point (x, y) reaches toward the target's body, as a share (0–1) of the distance, or null. It looks at
 * the big 2D blobs (34+ px), not the one focus follows (data.v), that come within 28 px of the point; a blob whose centre is within 22 px
 * of the line and more than 15 px along it reaches twice that far. null when the target is under 30 px away or no blob counts.
 */
function streamReach(use, x, y) {
  const target = use.t,
    targetX = target.x,
    targetY = target.y - (target.z || 0) - (target.bodyH || 30) * 0.5,
    distance = Math.hypot(targetX - x, targetY - y);
  if (distance < 30) return null;
  const dirX = (targetX - x) / distance,
    dirY = (targetY - y) / distance;
  let reach = 0;
  for (const blob of use.blobs) {
    if (
      blob.v === use.data.v ||
      Math.max(blob.w, blob.h) < 34 ||
      Math.hypot(Math.max(blob.x0 - x, 0, x - blob.x1), Math.max(blob.y0 - y, 0, y - blob.y1)) > 28
    )
      continue;
    const along = (blob.cx - x) * dirX + (blob.cy - y) * dirY;
    Math.abs(-(blob.cx - x) * dirY + (blob.cy - y) * dirX) < 22 && along > 15 && along * 2 > reach && (reach = along * 2);
  }
  return reach > 0 ? Math.min(1, reach / distance) : null;
}
// The default trail of a flying ball: a wide light trail and a thin dark one that weaves up and down (keyed per ball by data.nb).
function ballTrail(kit, pos, size, frame, palette, use) {
  const key = 'dH' + use.id + '_' + (use.data.nb || 0);
  (kit.trail(key, pos, size * 0.75, palette[1], palette[0], 16),
    kit.trail(key + 'b', pos.clone().add(vec3(0, Math.sin(frame * 0.7) * size * 0.45, 0)), size * 0.38, palette[0], palette[3], 22));
}
/**
 * The default hurl hit: a strike hit at pos (thrown along dir), a blaze that grows with the hit's weight, an orb that swells and fades over
 * 20 frames and a glowing pool at the target's feet for 40 frames. opts is not used.
 */
function blast(use, kit, hit, palette, pos, dir, scale, opts = {}) {
  (kit.strikeHit(pos, [palette[0], palette[1], palette[1], palette[3]], scale, dir, {
    h: hit,
  }),
    kit.blaze(pos, 8, 6.5 * scale * (0.85 + 0.4 * hitWeight(kit, hit)), palette[1], palette[3], 22, 11 * scale, 0.4),
    kit.spawn(20, (progress) =>
      kit.orb(pos, (5 + 14 * easeOut(progress)) * scale, palette[0], palette[3], 0.7 * (1 - progress) ** 1.6, {
        erode: 0.15 + progress * 0.8,
        scroll: 2,
        hot: 0.15,
      }),
    ));
  const poolPos = kit.feet(hit.t).setY(0.6);
  kit.spawn(40, (progress) =>
    kit.pool(
      poolPos,
      (hit.t.radius || 12) * 1.7 * (0.6 + 0.4 * easeOut(progress * 3)),
      palette[0],
      palette[3],
      0.5 * (1 - progress) ** 1.2,
      {
        erode: 0.25 + progress * 0.5,
        add: true,
      },
    ),
  );
}
/**
 * A ball landing on the ground at pos (raised to 3): opts.ground(use, kit, palette, point, scale) when the def has one (errors are logged),
 * else a small strike hit, dust, gravel (the GRAVEL colours, written out) and a scorch pool.
 */
function groundBurst(use, kit, opts, palette, pos, scale) {
  const groundPos = vec3(pos.x, 3, pos.z);
  if (opts.ground) {
    try {
      opts.ground(use, kit, palette, groundPos, scale);
    } catch (error) {
      console.warn('[3d move] ground', error);
    }
    return;
  }
  (kit.strikeHit(groundPos, palette, 0.75 * scale, Y_AXIS, {
    smoke: false,
  }),
    kit.billow(groundPos, 5, 5 * scale, DUST[0], DUST[1], 34, 8 * scale, 0.4, 0.7),
    kit.debris(groundPos, 5, 1.8, [176, 150, 112], [70, 54, 38], 30, {
      size: 1.8 * scale,
      up: 1.3,
    }),
    fadingPool(kit, pos, 12 * scale, SCORCH[0], SCORCH[1], 60, 0.55));
}
/**
 * A ball falling from from to the ground: it keeps velocity (rising at most 0.5 a frame; a ground speed under 3 becomes 4 toward the
 * target, one over 8 is cut to 8) under gravity 0.32, drawn by opts.body with a trail, and bursts (groundBurst) once it is down to half its
 * radius, or after 39 frames.
 */
function fallToGround(use, kit, opts, palette, from, velocity, radius) {
  const vel = velocity.clone();
  vel.y = Math.min(vel.y, 0.5);
  const flatSpeed = Math.hypot(vel.x, vel.z);
  if (flatSpeed < 3) {
    const toward = aim(kit, use);
    ((vel.x = toward.x * 4), (vel.z = toward.z * 4));
  } else flatSpeed > 8 && ((vel.x *= 8 / flatSpeed), (vel.z *= 8 / flatSpeed));
  let landed = false;
  const trailId = (use.data.nb || 0) + 100;
  kit.spawn(40, (progress, age) => {
    if (landed) return;
    const pos = vec3(from.x + vel.x * age, from.y + vel.y * age - 0.32 * age * age, from.z + vel.z * age);
    if (pos.y <= radius * 0.5 || age === 39) {
      ((landed = true), groundBurst(use, kit, opts, palette, pos, sizeOf(kit, use.t) * (opts.burst || 1.3) * 0.7));
      return;
    }
    try {
      opts.body(kit, pos, radius, kit.frame, palette, 'fly', use, vel.clone().normalize());
    } catch {}
    kit.trail('dF' + use.id + '_' + trailId, pos, radius * 0.6, palette[1], palette[0], 12);
  });
}
/**
 * Where a held ball of radius sits: opts.hold(kit, use, point, part, dir, radius) when the def has one; over the crown (0.95 × radius up,
 * 0.2 × radius along dir); else in front of the part along dir, 1.15 × radius for the mouth and face, 0.85 × for the rest. Not the same
 * as v2.js holdPoint.
 */
function holdPoint(kit, use, opts, part, dir, radius) {
  const point = partPoint(kit, use.f, part);
  return opts.hold
    ? opts.hold(kit, use, point, part, dir, radius)
    : part === 'crown'
      ? point.add(vec3(0, radius * 0.95, 0)).addScaledVector(dir, radius * 0.2)
      : point.addScaledVector(dir, radius * (part === 'mouth' || part === 'face' ? 1.15 : 0.85));
}
/**
 * Builds a def that throws one ball, drawn by opts.body, along the move's 2D projectile (arch.js focus; track is on). All 2D lights are
 * hidden, and the particles opts.hideP picks (default noGlare).
 * Before the projectile shows (while the move is live, with no hit or miss yet): the ball grows at the user's part (holdPoint) over 16
 * frames, smaller on users under 46 tall, with a v2.js gather (opts.wind draws in place of both) and chargeGlow. The part is the first of
 * opts.from (['hand', 'mouth']) that fits the user (sourcePart), chosen once.
 * While the projectile is within the user's radius + 18 px of its body, the ball stays held there, still growing (opts.charge in place of
 * gather). Past that it flies: it eases out of the part (kit.launch over opts.launchF frames, 10), follows the projectile, and has a trail
 * (opts.trail or ballTrail), a glow pool (unless opts.glow is false) and shed dots (unless opts.shed is false; opts.shedC colours them). It
 * leaves with releaseBurst (opts.relC colours; the camera shakes by opts.relKick, else 0.28 for balls of radius 11 or more and 0.16 for
 * smaller ones). A ball lost for more than 5 frames in flight ends with loseBall.
 * A hit: if the ball was seen in the last 8 frames, a blast (opts.boom, else blast) at the side of the target that faces the user (near),
 * sized by opts.burst (1.4) × the target's sizeOf × 0.8, and a camera shake of opts.kick (more for a heavier hit); otherwise a ball flies
 * there from the user's part in 5 frames first. With opts.status (the statuses to watch), a new one gets opts.took(use, kit, target), or
 * poisonBubbles, once. After a hit the ball is done; with opts.multi a new ball is looked for.
 * A miss is skipped while a ball is in flight (unless opts.multi and it was last seen 30+ frames ago) and within 14 frames of the last
 * miss; otherwise a ball flies from the user's part to a point beside the target (sides by turns) in 7 frames and then falls to the ground
 * (fallToGround).
 * opts.beam (a width): while segment finds a beam longer than 30, the def draws a beam from the user's mouth (opts.beamDraw(kit, from, to,
 * width, frame, palette, use), else v2.js beamNow with opts.beamStyle and a bloom) in place of the ball; a hit within 8 frames of the beam
 * is a strike hit on the target's body (on the first hit, and then at most every 6 frames), and the first hit also leaves a scorch pool, a
 * scar and opts.beamHit(use, kit, hit, palette).
 * opts.stream(kit, from, to, frame, palette, use): once the 2D projectile has stood still for 3 frames, it is called with the ball and the
 * point streamReach finds toward the target; a hit within 6 frames of it is a strike hit on the target's body, and the ball's trail pauses
 * for 4 frames after it.
 * Other opts: colors or type (paletteFor), r (ball radius, 7), body(kit, pos, size, frame, palette, phase ('charge' or 'fly'), use,
 * heading), trail(kit, pos, size, frame, palette, use, heading), wind(use, kit, palette, pos, charge), charge(kit, pos, size, frame,
 * palette, use), boom(use, kit, hit, palette, pos, dir, scale), ground (see groundBurst), hold (see holdPoint), sky(use, kit, palette, dir)
 * (called every frame, errors logged), fx (false: no chargeGlow, glow pool, shed dots or releaseBurst), rimA (chargeGlow's rim).
 * State in use.data: s0 (the target's status at start), st (unset, 'charge', 'fly' or 'done'), src (the part), pos, vel, R (the ball's
 * size), seenAt, nb (balls so far, for keys), beamAt, shAt, streamAt, still, at, missN, missAt, flew (set, not read here) and focus's v,
 * last and lost.
 */
const hurl = (opts = {}) => ({
  track: true,
  hideLights: () => true,
  hideParticles: opts.hideP || noGlare,
  start(use) {
    use.data.s0 = use.t.status ?? null;
  },
  frame(use, kit) {
    const data = use.data,
      palette = paletteFor(opts, use),
      user = use.f,
      frame = kit.frame,
      radius = opts.r || 7,
      dir = aim(kit, use);
    if (opts.sky)
      try {
        opts.sky(use, kit, palette, dir);
      } catch (error) {
        console.warn('[3d move] sky', error);
      }
    if (opts.beam) {
      const line = segment(use, kit);
      if (line && line.p0.distanceTo(line.p1) > 30) {
        ((data.beamAt = frame), (data.flew = true));
        const mouth = kit.mouth(user).addScaledVector(dir, 2);
        (opts.beamDraw
          ? opts.beamDraw(kit, mouth, line.p1, opts.beam, frame, palette, use)
          : (beamNow(
              kit,
              {
                style: opts.beamStyle,
              },
              palette,
              mouth,
              line.p1,
              opts.beam,
              frame,
              use.seed,
              1,
            ),
            kit.bloom(mouth, opts.beam * 2.2, palette[0], 0.28)),
          kit.light(mouth, palette[1], 0.8, 70));
        return;
      }
    }
    if (data.st === 'done') return;
    const part = (data.src ||= sourcePart(kit, user, opts.from || ['hand', 'mouth'])),
      tracked = focus(use);
    if (!tracked) {
      if (data.st === 'fly' && data.lost > 5 && data.pos) {
        loseBall(use, kit, opts, palette, dir);
        return;
      }
      if (use.live && !data.st && !use.hits.length && !use.missed && !(frame - (data.beamAt ?? -99) < 10)) {
        // Grows over 16 frames; users under 46 tall hold a smaller ball (down to 0.55).
        const charge = Math.min(1, use.age / 16) * Math.max(0.55, Math.min(1, kit.H(user) / 46)),
          heldPos = holdPoint(kit, use, opts, part, dir, radius * (0.3 + 0.4 * charge));
        (opts.wind
          ? opts.wind(use, kit, palette, heldPos, charge)
          : (opts.body(kit, heldPos, radius * (0.3 + 0.4 * charge), frame, palette, 'charge', use, dir),
            gather(kit, heldPos, palette, charge, radius * 1.2, use.seed)),
          opts.fx !== false &&
            chargeGlow(use, kit, palette, heldPos, charge, {
              r: radius,
              rimA: opts.rimA,
            }));
      }
      return;
    }
    // It is thrown once the 2D projectile is more than the user's radius + 18 px from the middle of its body (board coordinates).
    data.st || (data.st = 'charge');
    let released = false;
    data.st === 'charge' &&
      Math.hypot(tracked.x - user.x, tracked.y - (user.y - (user.bodyH || 30) * 0.5)) > (user.radius || 12) + 18 &&
      ((data.st = 'fly'), (data.flew = true), (released = true));
    const trackedPos = kit.lift(tracked.x, tracked.y),
      goal =
        data.st === 'charge'
          ? holdPoint(
              kit,
              use,
              opts,
              part,
              dir,
              radius * (0.35 + 0.65 * Math.min(1, use.age / 16)) * Math.max(0.55, Math.min(1, kit.H(user) / 46)),
            )
          : kit.launch(use, 'dH' + (data.nb || 0), trackedPos, user, part, opts.launchF ?? 10),
      prevPos = data.pos ? data.pos.clone() : null;
    data.pos = prevPos ? prevPos.clone().lerp(goal, data.st === 'charge' ? 0.85 : 0.7) : goal;
    const pos = data.pos;
    // data.vel: the smoothed step of a flying ball (steps under 0.6 are ignored); heading is its direction, else the aim.
    if (prevPos && data.st !== 'charge') {
      const step = pos.clone().sub(prevPos);
      step.length() > 0.6 && (data.vel = data.vel ? data.vel.lerp(step, 0.5) : step);
    }
    const userScale = Math.max(0.55, Math.min(1, kit.H(user) / 46)),
      grow = data.st === 'charge' ? (0.35 + 0.65 * Math.min(1, use.age / 16)) * userScale : 1,
      size = radius * grow,
      heading = data.vel && data.vel.length() > 0.6 ? data.vel.clone().normalize() : dir.clone();
    if (
      ((data.seenAt = frame),
      (data.R = size),
      opts.stream &&
        ((data.still = data.at && Math.hypot(tracked.x - data.at.x, tracked.y - data.at.y) < 1.2 ? (data.still || 0) + 1 : 0),
        (data.at = {
          x: tracked.x,
          y: tracked.y,
        }),
        data.still >= 3))
    ) {
      const reach = streamReach(use, tracked.x, tracked.y);
      reach != null && ((data.streamAt = frame), opts.stream(kit, pos, pos.clone().lerp(kit.body(use.t), reach), frame, palette, use));
    }
    if (
      (opts.body(kit, pos, size, frame, palette, data.st, use, heading),
      data.st === 'charge'
        ? (opts.charge ? opts.charge(kit, pos, size, frame, palette, use) : gather(kit, pos, palette, grow, size * 1.3, use.seed),
          opts.fx !== false &&
            chargeGlow(use, kit, palette, pos, grow, {
              r: radius,
              rimA: opts.rimA,
            }))
        : frame - (data.streamAt ?? -99) < 4 ||
          ((opts.trail || ballTrail)(kit, pos, size, frame, palette, use, heading),
          opts.fx !== false &&
            (opts.glow !== false && kit.glowPool?.(pos, size * 2.6, palette[0], 0.2),
            opts.shed !== false && shedDots(kit, pos, heading, size, opts.shedC || palette, frame))),
      released && opts.fx !== false)
    )
      try {
        releaseBurst(use, kit, opts.relC || palette, pos, heading, size, opts.relKick ?? (radius >= 11 ? 0.28 : 0.16));
      } catch (error) {
        console.warn('[3d move] release', error);
      }
  },
  hit(use, kit, hit) {
    const data = use.data,
      palette = paletteFor(opts, use),
      user = use.f,
      target = hit.t,
      dir = aim(kit, {
        f: user,
        t: target,
      }),
      contact = near(kit, user, target, dir),
      scale = (opts.burst || 1.4) * sizeOf(kit, target) * 0.8,
      frame = kit.frame;
    // A hit of the beam: dark-to-main colours on the first hit, dark ones after, with a deep purple last colour.
    if (opts.beam && frame - (data.beamAt ?? -99) < 8) {
      if (
        ((hit.n === 0 || frame - (data.shAt ?? -99) >= 6) &&
          ((data.shAt = frame),
          kit.strikeHit(
            kit.body(target),
            hit.n === 0 ? [palette[3], palette[0], palette[0], [40, 10, 90]] : [palette[3], palette[3], palette[0], [40, 10, 90]],
            (hit.n === 0 ? 0.75 : 0.45) * sizeOf(kit, target),
            dir,
            {
              h: hit,
              smoke: hit.n === 0,
            },
          )),
        hit.n === 0)
      ) {
        (fadingPool(kit, kit.feet(target), (target.radius || 12) * 1.4, SCORCH[0], SCORCH[1], 70, 0.6),
          scar(kit, kit.feet(target), (target.radius || 12) * 1.3, palette, 80));
        try {
          opts.beamHit?.(use, kit, hit, palette);
        } catch (error) {
          console.warn('[3d move] beamHit', error);
        }
      }
      return;
    }
    if (opts.stream && frame - (data.streamAt ?? -99) < 6) {
      kit.strikeHit(kit.body(target), palette, 0.8 * sizeOf(kit, target), dir, {
        h: hit,
        smoke: false,
      });
      return;
    }
    const land = () => {
      try {
        (opts.boom || blast)(use, kit, hit, palette, contact, dir, scale);
      } catch (error) {
        console.warn('[3d move] boom', error);
      }
      (opts.kick && shake(kit, opts.kick * (0.55 + 0.6 * hitWeight(kit, hit)), contact),
        opts.status &&
          onNewStatus(kit, use, opts.status, () =>
            (opts.took || ((_use, statusKit, statusTarget) => poisonBubbles(statusKit, statusTarget, palette)))(use, kit, target),
          ));
    };
    // The ball was seen lately: land now. Else a ball flies from the user's part to the contact point in 5 frames and lands then.
    if (frame - (data.seenAt ?? -99) < 8) land();
    else {
      const source = partPoint(kit, user, data.src || sourcePart(kit, user, opts.from || ['hand', 'mouth'])),
        radius = opts.r || 7,
        trailId = (data.nb || 0) + 50;
      kit.spawn(6, (progress, age) => {
        const pos = source.clone().lerp(contact, Math.min(1, age / 5));
        age < 5
          ? (opts.body(kit, pos, radius, kit.frame, palette, 'fly', use, dir),
            kit.trail('dK' + use.id + '_' + trailId, pos, radius * 0.7, palette[1], palette[0], 12))
          : age === 5 && land();
      });
    }
    // With opts.multi, forget this ball (and what focus followed) and look for the next one.
    opts.multi
      ? ((data.v = null), (data.last = null), (data.pos = null), (data.st = null), (data.vel = null), (data.nb = (data.nb || 0) + 1))
      : (data.st = 'done');
  },
  miss(use, kit, hit) {
    const data = use.data,
      palette = paletteFor(opts, use),
      frame = kit.frame;
    if (
      ((data.missN = (data.missN || 0) + 1),
      (data.st === 'fly' && (frame - (data.seenAt ?? -99) < 30 || !opts.multi)) || frame - (data.missAt ?? -99) < 14)
    )
      return;
    data.missAt = frame;
    const user = use.f,
      target = hit?.t || use.t,
      dir = aim(kit, {
        f: user,
        t: target,
      }),
      side = perp(dir),
      sideSign = data.missN % 2 ? 1 : -1,
      source = partPoint(kit, user, data.src || sourcePart(kit, user, opts.from || ['hand', 'mouth'])),
      wide = kit
        .body(target)
        .addScaledVector(side, sideSign * ((target.radius || 12) * 1.6 + 10))
        .addScaledVector(dir, 10),
      radius = opts.r || 7,
      trailId = (data.nb || 0) + 70;
    (kit.spawn(8, (progress, age) => {
      const pos = source.clone().lerp(wide, age / 7);
      age < 7
        ? (opts.body(kit, pos, radius, kit.frame, palette, 'fly', use, dir),
          kit.trail('dM' + use.id + '_' + trailId, pos, radius * 0.7, palette[1], palette[0], 12))
        : fallToGround(
            use,
            kit,
            opts,
            palette,
            wide,
            wide
              .clone()
              .sub(source)
              .multiplyScalar(1 / 7),
            radius,
          );
    }),
      opts.multi || (data.st = 'done'));
  },
});
/**
 * The ball was lost in flight: if the move did not miss and the ball was within 1.6 × the target's radius + 26 of its body, a small strike
 * hit there (no ring, no smoke); otherwise it falls to the ground from there (fallToGround, with its last velocity or dir × 5). Then the
 * ball is done, or with opts.multi the next one is looked for.
 */
function loseBall(use, kit, opts, palette, dir) {
  const data = use.data,
    pos = data.pos,
    target = use.t,
    radius = data.R || opts.r || 7;
  (!use.missed && pos.distanceTo(kit.body(target)) < (target.radius || 12) * 1.6 + 26
    ? kit.strikeHit(pos, palette, 0.6, dir, {
        ring: false,
        smoke: false,
      })
    : fallToGround(use, kit, opts, palette, pos, data.vel || dir.clone().multiplyScalar(5), radius),
    opts.multi
      ? ((data.v = null), (data.last = null), (data.pos = null), (data.st = null), (data.vel = null), (data.nb = (data.nb || 0) + 1))
      : (data.st = 'done'));
}
/**
 * A glowing energy ball for one frame: a pulsing orb, a shell (opts.rim colours it), a bloom, a light and opts.arcs (3) slashes spinning
 * around it (opts.arcC colours them). opts: a (alpha), scroll, hot, seed. Only sparkBall uses it.
 */
function drawEnergyBall(kit, pos, size, frame, palette, opts = {}) {
  const pulse = 1 + 0.06 * Math.sin(frame * 0.9),
    alpha = opts.a ?? 1;
  (kit.orb(pos, size * 0.9 * pulse, palette[1], palette[0], 0.95 * alpha, {
    scroll: opts.scroll ?? 1.4,
    tileU: 2,
    hot: opts.hot ?? 0.6,
    erode: 0.1,
    seed: opts.seed ?? 0,
  }),
    kit.shell(pos, size * 1.25 * pulse, opts.rim || palette[1], palette[0], 0.6 * alpha, {
      scroll: 0.9,
      erode: 0.3,
    }),
    kit.bloom(pos, size * 2.1, palette[0], 0.2 * alpha),
    kit.light(pos, palette[1], 0.7, 80));
  for (let i = 0; i < (opts.arcs ?? 3); i++) {
    const angle = frame * 0.33 + i * 2.1,
      quat = new THREE.Quaternion().setFromEuler(new THREE.Euler(angle * 0.7, angle, i));
    kit.slash(pos, quat, size * 1.45, opts.arcC || palette[1], palette[0], 0.7, {
      head: 0.95,
      tail: 0.25,
      scroll: 3,
      hot: 0.4,
    });
  }
}
/**
 * A ball of sludge for one frame: a lumpy solid ball that squashes and stretches as it turns, three smaller lumps circling on it and a
 * glowing highlight dot; with opts.bubbles two bubbles rise off it. In flight (phase 'fly'), every other frame a drip falls from it (every
 * fourth frame a dark one), gone below 0.8. use is not used.
 */
function sludgeBall(kit, pos, size, frame, palette, phase, use, opts = {}) {
  const squash = Math.sin(frame * 0.5) * 0.12,
    quat = new THREE.Quaternion().setFromEuler(new THREE.Euler(frame * 0.05, frame * 0.08, 0));
  kit.shape('ball', pos, [size * (1 + squash), size * (1 - squash), size * (1 + squash)], quat, palette[0], palette[3], 1, {
    add: false,
    mode: 3,
    scroll: 1.2,
    tileU: 2,
    tileV: 1.5,
    seed: 0.3,
    hot: 0.05,
    erode: 0,
  });
  for (let i = 0; i < 3; i++) {
    const angle = frame * 0.13 + i * 2.1,
      tilt = i * 1.2 - 0.8;
    kit.shape(
      'ball',
      pos.clone().add(vec3(Math.cos(angle) * Math.cos(tilt), Math.sin(tilt), Math.sin(angle) * Math.cos(tilt)).multiplyScalar(size * 0.75)),
      size * 0.42,
      null,
      palette[1],
      palette[3],
      1,
      {
        add: false,
        mode: 3,
        scroll: 1,
        tileU: 1,
        tileV: 1,
        seed: i * 0.2,
        hot: 0.05,
        erode: 0,
      },
    );
  }
  if (
    (kit.part('dot', pos.clone().add(vec3(-size * 0.3, size * 0.4, 0)), size * 0.4, palette[2], palette[1], 0.6, {
      add: true,
    }),
    opts.bubbles)
  )
    for (let i = 0; i < 2; i++) {
      const rise = (frame * 0.05 + i * 0.5) % 1,
        angle = i * 3 + frame * 0.1;
      kit.part(
        'bubble',
        pos.clone().add(vec3(Math.cos(angle) * size * 0.7, size * (0.6 + 0.6 * rise), Math.sin(angle) * size * 0.7)),
        size * 0.3 * (1 - rise * 0.4),
        palette[1],
        palette[3],
        0.9 * (1 - rise),
        {
          add: false,
        },
      );
    }
  if (phase === 'fly' && frame % 2 === 0) {
    const dripStart = pos.clone().add(vec3(kit.srnd(frame, 1) * size * 0.5, -size * 0.6, kit.srnd(frame, 2) * size * 0.5)),
      dripColor = frame % 4 ? palette[0] : palette[3];
    kit.spawn(16, (progress, age) => {
      const y = dripStart.y - age * age * 0.12;
      y > 0.8 &&
        kit.part(
          'drop',
          vec3(dripStart.x, y, dripStart.z),
          size * 0.3 * (1 - progress * 0.4),
          dripColor,
          palette[3],
          1 - progress * progress,
          {
            add: false,
            rot: Math.PI,
          },
        );
    });
  }
}
/**
 * A splash of sludge on the hit target (the sludge moves' boom; sludgeGround passes a fake hit): a strike hit (no smoke, no ring; weight
 * 0.4 for a fake hit), a solid ball that swells and breaks up over 14 frames, drops thrown back toward the user and blobs thrown on, drips
 * running down around the target's body for 44 frames, and at its feet a pool (opts.pool frames, 120) that spreads fast and fades over its
 * last 30%, with a glowing inner pool, a splat decal, bubbles rising and puffs of fumes every 9 frames. With kit.toCam, a splat facing the
 * camera just in front of pos slides down 6 and fades over 48 frames. Ends with a grey-tinted billow. opts.big (1) scales the swell, the
 * throw, the pool and the splats; the pool also grows with the hit's weight.
 */
function sludgeSplash(use, kit, hit, palette, pos, dir, scale, opts = {}) {
  const target = hit.t,
    feet = kit.feet(target),
    radius = target.radius || 12,
    big = opts.big || 1,
    realHit = hit.fake ? null : hit,
    hitColors = [palette[0], palette[1], mixColor(palette[1], palette[0], 0.5), palette[3]];
  (kit.strikeHit(
    pos,
    hitColors,
    0.7 * scale,
    dir,
    realHit
      ? {
          h: hit,
          smoke: false,
          ring: false,
        }
      : {
          w: 0.4,
          smoke: false,
          ring: false,
        },
  ),
    kit.spawn(14, (progress) =>
      kit.shape('ball', pos, (6 + 14 * easeOut(progress)) * scale * big, null, palette[0], palette[3], 0.9 * (1 - progress) ** 1.5, {
        add: false,
        mode: 3,
        scroll: 2,
        tileU: 2,
        tileV: 1.5,
        seed: 0.5,
        hot: 0,
        erode: 0.2 + progress * 0.75,
      }),
    ),
    splashDrops(kit, pos, 16, 3.8 * Math.sqrt(scale * big), 36, palette[1], palette[3], {
      size: 3.2 * scale,
      dir: dir.clone().negate(),
      cell: 'drop',
      up: 0.4,
    }),
    splashDrops(kit, pos, 8, 2.6 * Math.sqrt(scale * big), 40, palette[0], palette[3], {
      size: 5 * scale * big,
      dir: dir,
      cell: 'dot',
      up: 0.6,
    }),
    kit.spawn(44, (progress, age, seed) => {
      for (let i = 0; i < 5; i++) {
        const angle = kit.rnd(seed, i) * TAU,
          top = kit.H(target) * (0.45 + 0.35 * kit.rnd(seed, i + 9)),
          y = top - age * 0.5 * (0.5 + kit.rnd(seed, i + 19));
        y < 1 ||
          kit.part(
            'drop',
            vec3(target.x + Math.cos(angle) * radius * 0.85, Math.max(0, target.z || 0) + y, target.y + Math.sin(angle) * radius * 0.85),
            2.4 * scale,
            palette[0],
            palette[3],
            0.95 * (1 - progress * progress),
            {
              add: false,
              rot: Math.PI,
            },
          );
      }
    }));
  const poolPos = vec3(feet.x, 0.6, feet.z),
    rotation = kit.rnd(use.seed, 77) * TAU,
    weight = hitWeight(kit, hit),
    poolScale = big * (0.9 + 0.35 * weight);
  kit.spawn(opts.pool ?? 120, (progress, age, seed) => {
    const grow = easeOut(progress * 5),
      fade = progress > 0.7 ? 1 - (progress - 0.7) / 0.3 : 1;
    (kit.pool(poolPos, radius * 1.9 * poolScale * grow, palette[0], palette[3], 0.85 * fade, {
      erode: 0.2,
      scroll: 0.3,
    }),
      kit.pool(vec3(poolPos.x, 0.75, poolPos.z), radius * 1.2 * poolScale * grow, palette[1], palette[0], 0.35 * fade, {
        erode: 0.35,
        scroll: 0.5,
        add: true,
        hot: 0.1,
      }),
      drawDecal(kit, vec3(poolPos.x, 0.68, poolPos.z), radius * 2.7 * poolScale * grow, 'splat', palette[0], palette[3], 0.9 * fade, {
        rot: rotation,
        erode: 0.1 + progress * 0.3,
      }));
    for (let i = 0; i < 8; i++) {
      const rise = (age * 0.035 + i * 0.125) % 1,
        angle = i * 1.9 + kit.rnd(seed, i) * 3,
        distance = radius * (0.3 + 1.4 * kit.rnd(seed, i + 7)) * poolScale;
      kit.part(
        'bubble',
        vec3(poolPos.x + Math.cos(angle) * distance, 1 + rise * 7, poolPos.z + Math.sin(angle) * distance),
        (2 + 3.4 * rise) * scale,
        palette[1],
        palette[3],
        fade * (rise < 0.85 ? 1 : (1 - rise) / 0.15),
        {
          add: false,
        },
      );
    }
    if (age % 9 === 0 && progress < 0.8) {
      const angle = kit.rnd(seed, age) * TAU,
        distance = radius * poolScale * kit.rnd(seed, age + 3);
      kit.billow(
        vec3(poolPos.x + Math.cos(angle) * distance, 2, poolPos.z + Math.sin(angle) * distance),
        1,
        3 * scale,
        mixColor(palette[0], [90, 90, 96], 0.4),
        palette[3],
        30,
        2,
        0.3,
        0.4,
      );
    }
  });
  const toCamera = kit.toCam ? kit.toCam(pos) : null;
  if (toCamera) {
    const splatPos = pos.clone().addScaledVector(toCamera, 2);
    kit.spawn(48, (progress) =>
      drawDecal(
        kit,
        splatPos.clone().add(vec3(0, -progress * 6, 0)),
        (7 + 5 * easeOut(progress * 6)) * scale * big,
        'splat',
        palette[0],
        palette[3],
        0.85 * (1 - progress * progress),
        {
          n: toCamera,
          rot: rotation + 0.5,
          erode: 0.15 + progress * 0.5,
          add: false,
        },
      ),
    );
  }
  kit.billow(pos, 3, 5 * scale, mixColor(palette[0], [90, 90, 96], 0.5), palette[3], 40, 8 * scale, 0.35, 0.45);
}
// A ground hook for the sludge moves: a sludgeSplash at pos with a fake hit (a small target standing at pos), in colors (else the palette),
// opts.big = big and a 60-frame pool.
const sludgeGround =
    (colors, big = 1) =>
    (use, kit, palette, pos, scale) => {
      const fakeHit = {
        fake: true,
        t: {
          x: pos.x,
          y: pos.z,
          z: 0,
          radius: 10,
          bodyH: 6,
        },
      };
      sludgeSplash(use, kit, fakeHit, colors || palette, pos, aim(kit, use), scale, {
        big: big,
        pool: 60,
      });
    },
  // Moonblast: pink (the palette); MOON_ROCK, the pinks of the moon ball's solid body; MOON_GOLD, the pale gold of the crescent moon.
  MOON_COLORS = [
    [250, 116, 192],
    [255, 180, 224],
    [255, 228, 244],
    [176, 52, 134],
  ],
  MOON_ROCK = [
    [244, 172, 214],
    [178, 80, 146],
  ],
  MOON_GOLD = [
    [255, 236, 180],
    [236, 190, 110],
  ];
/**
 * A crescent moon for one frame, in quat's x–y plane: three solid pale gold slashes stacked back along quat's x axis (its body), a pink
 * glowing slash over them and a pink bloom on it, with five stars twinkling around it.
 */
function drawCrescent(kit, pos, quat, size, alpha, frame) {
  const xAxis = vec3(1, 0, 0).applyQuaternion(quat);
  for (let i = 0; i < 3; i++)
    kit.slash(pos.clone().addScaledVector(xAxis, -size * 0.1 * i), quat, size, MOON_GOLD[0], MOON_GOLD[1], alpha, {
      add: false,
      hot: 0,
      scroll: 0.15,
      erode: 0,
      seed: i * 0.2,
    });
  (kit.slash(
    pos.clone().addScaledVector(vec3(1, 0, 0).applyQuaternion(quat), -size * 0.06),
    quat,
    size * 1.06,
    MOON_COLORS[1],
    MOON_COLORS[0],
    0.55 * alpha,
    {
      hot: 0.3,
      scroll: 0.6,
    },
  ),
    kit.bloom(pos.clone().addScaledVector(vec3(1, 0, 0).applyQuaternion(quat), size * 0.7), size * 1.4, MOON_COLORS[0], 0.22 * alpha));
  for (let i = 0; i < 5; i++) {
    const angle = i * 1.257 + frame * 0.03,
      distance = size * (1.5 + 0.2 * Math.sin(frame * 0.1 + i)),
      twinkle = 0.5 + 0.5 * Math.sin(frame * 0.25 + i * 1.7);
    kit.part(
      'star',
      pos.clone().add(vec3(Math.cos(angle) * distance, Math.sin(angle) * distance * 0.6 + 3, Math.sin(angle * 1.3) * 6)),
      2.2 + 1.6 * twinkle,
      MOON_COLORS[2],
      MOON_COLORS[1],
      alpha * (0.4 + 0.6 * twinkle),
      {
        add: true,
        rot: frame * 0.05 + i,
      },
    );
  }
}
/**
 * Moonblast's ball for one frame: a solid pink moon with four darker dots for craters on its side toward +z, a pink shell, a faint bloom, a
 * light and two slashes spinning around it; in flight, every other frame a star floats up from it and fades over 18 frames. palette, use
 * and heading are not used.
 */
function moonBall(kit, pos, size, frame, palette, phase, use, heading) {
  const pulse = 1 + 0.05 * Math.sin(frame * 0.7);
  kit.orb(pos, size * 0.95, MOON_ROCK[0], MOON_ROCK[1], 1, {
    add: false,
    hot: 0,
    scroll: 0.25,
    tileU: 1.5,
    seed: 0.4,
  });
  for (let i = 0; i < 4; i++) {
    const angle = frame * 0.06 + i * 1.7,
      tilt = i * 0.9 - 1.2,
      dir = vec3(Math.cos(angle) * Math.cos(tilt), Math.sin(tilt), Math.sin(angle) * Math.cos(tilt));
    dir.z < -0.2 ||
      kit.part('dot', pos.clone().addScaledVector(dir, size * 0.8), size * (0.22 + 0.06 * (i % 2)), [214, 130, 186], [180, 90, 150], 0.75, {
        add: false,
      });
  }
  (kit.shell(pos, size * 1.28 * pulse, MOON_COLORS[1], MOON_COLORS[0], 0.42, {
    scroll: 0.8,
    erode: 0.3,
  }),
    kit.bloom(pos, size * 2.2, MOON_COLORS[0], 0.1),
    kit.light(pos, MOON_COLORS[1], 0.8, 90));
  for (let i = 0; i < 2; i++) {
    const angle = frame * 0.25 + i * 3.1,
      quat = new THREE.Quaternion().setFromEuler(new THREE.Euler(angle * 0.6, angle, i * 1.3));
    kit.slash(pos, quat, size * 1.55, MOON_COLORS[2], MOON_COLORS[0], 0.55, {
      head: 0.9,
      tail: 0.3,
      scroll: 2.5,
      hot: 0.3,
    });
  }
  if (phase === 'fly' && frame % 2 === 0) {
    const starPos = pos
      .clone()
      .add(vec3(kit.srnd(frame, 1) * size * 0.8, kit.srnd(frame, 2) * size * 0.8, kit.srnd(frame, 3) * size * 0.8));
    kit.spawn(18, (progress, age) =>
      kit.part(
        'star',
        starPos.clone().add(vec3(0, age * 0.25, 0)),
        2.6 * (1 - progress * 0.5),
        MOON_COLORS[2],
        MOON_COLORS[1],
        1 - progress,
        {
          add: true,
          rot: age * 0.2,
        },
      ),
    );
  }
}
/**
 * A crescent lying on the ground under pos for life frames, turned by angle about the vertical: a dark pink slash that opens in its first
 * fifth and fades over the last 40%, under a glowing pink one for the first 45%, and a pink glow pool for 40 frames.
 */
function groundCrescent(kit, pos, size, life, angle) {
  const groundPos = vec3(pos.x, 0.7, pos.z),
    quat = lieFlat(angle),
    centre = groundPos.clone().add(vec3(Math.cos(angle) * size * 0.3, 0, -Math.sin(angle) * size * 0.3));
  (kit.spawn(life, (progress) => {
    const fade = progress < 0.6 ? 1 : 1 - (progress - 0.6) / 0.4,
      grow = easeOut(Math.min(1, progress * 5));
    (kit.slash(centre, quat, size * grow, MOON_COLORS[3], [70, 16, 56], 0.8 * fade, {
      add: false,
      hot: 0,
      scroll: 0.2,
      erode: 0.05 + progress * 0.3,
      span: 3.6,
      width: 0.5,
      head: 9,
      tail: -9,
    }),
      progress < 0.45 &&
        kit.slash(vec3(centre.x, 0.85, centre.z), quat, size * grow * 0.98, MOON_COLORS[1], MOON_COLORS[0], 0.7 * (1 - progress / 0.45), {
          hot: 0.25,
          scroll: 0.8,
          span: 3.4,
          width: 0.4,
          head: 9,
          tail: -9,
        }));
  }),
    kit.glowPool && kit.spawn(40, (progress) => kit.glowPool(groundPos, size * 1.8, MOON_COLORS[0], 0.26 * (1 - progress))));
}
// Moonblast: a crescent moon (drawCrescent) rises over the user's head in a gold and pink halo from the start, and sinks and fades over 16
// frames once the ball is done or the move ends. A pink moon ball (moonBall) charges at the hand or face with moonlight streaming down to
// it from the crescent (drawMoonlight), and flies with three trails (pink, gold and pale, the two thin ones weaving). If the 2D projectile
// stops and pours out, a pink beam runs from the ball toward the target (with a camera shake the first time). A hit: a strike hit, a ring
// of pink stars square to the throw and a flat ring of gold stars spreading at the target's feet, a pink solid ball and shell swelling, a
// column of moonlight down onto the target for 22 frames, a pink ring at the hit and a gold one on the ground 4 frames later, a crescent
// rising over the hit for 44 frames, a crescent on the ground for 110 frames (groundCrescent) and stars and glints rising round the target
// for 60 frames. A ball that lands on the ground: a strike hit, a flat ring of gold stars, dust and a ground crescent.
const MOONBLAST = hurl({
  from: ['hand', 'face'],
  colors: MOON_COLORS,
  r: 12,
  burst: 1.6,
  kick: 0.5,
  rimA: 0.36,
  relKick: 0.25,
  shedC: [MOON_COLORS[2], MOON_COLORS[0]],
  sky(use, kit, palette, dir) {
    const data = use.data,
      user = use.f,
      frame = kit.frame;
    // data.off: the frame the moon starts to sink and fade (16 frames). data.moon: where it is, for drawMoonlight.
    (data.st === 'done' || !use.live) && data.off == null && (data.off = frame);
    const fadeOut = data.off == null ? 0 : (frame - data.off) / 16;
    if (fadeOut >= 1) return;
    const userScale = sizeOf(kit, user),
      rise = easeOut(use.age / 14),
      alpha = Math.min(1, use.age / 8) * (1 - fadeOut),
      moonPos = (data.moon = kit
        .feet(user)
        .add(vec3(0, kit.H(user) + 20 * userScale + 22 * rise - 12 * fadeOut, 0))
        .addScaledVector(dir, 4)),
      quat = roll(show(dir), 0.9 + Math.sin(frame * 0.05) * 0.06);
    (drawCrescent(kit, moonPos, quat, 26 * userScale, alpha, frame),
      kit.light(moonPos, MOON_COLORS[1], 0.6 * alpha, 110),
      drawHoop(
        kit,
        moonPos.clone().addScaledVector(viewDir(dir), -3),
        viewDir(dir),
        26 * userScale * (1.55 + 0.05 * Math.sin(frame * 0.2)),
        1.6,
        MOON_GOLD[0],
        MOON_COLORS[0],
        MOON_COLORS[3],
        0.45 * alpha,
        {
          scroll: 0.6,
        },
      ),
      kit.glowPool?.(kit.feet(user), 34 * userScale, MOON_COLORS[0], 0.18 * alpha));
  },
  wind(use, kit, palette, pos, charge) {
    (moonBall(kit, pos, 12 * (0.25 + 0.45 * charge), kit.frame, palette, 'charge', use), drawMoonlight(kit, use, pos));
  },
  charge(kit, pos, size, frame, palette, use) {
    drawMoonlight(kit, use, pos);
  },
  trail(kit, pos, size, frame, palette, use) {
    const key = 'dMn' + use.id;
    (kit.trail(key, pos, size * 0.75, MOON_COLORS[1], MOON_COLORS[0], 20),
      kit.trail(key + 'b', pos.clone().add(vec3(0, Math.sin(frame * 0.6) * size * 0.5, 0)), size * 0.35, MOON_GOLD[0], MOON_COLORS[3], 24),
      kit.trail(
        key + 'c',
        pos.clone().add(vec3(0, -Math.sin(frame * 0.6) * size * 0.5, 0)),
        size * 0.3,
        MOON_COLORS[2],
        MOON_COLORS[0],
        20,
      ));
  },
  body: moonBall,
  stream(kit, from, to, frame, palette, use) {
    (beamNow(kit, {}, MOON_COLORS, from, to, 7.5, frame, use.seed, 1),
      use.data.poured || ((use.data.poured = true), shake(kit, 0.35, from)),
      kit.glowPool?.(to, 30, MOON_COLORS[0], 0.2));
  },
  boom(use, kit, hit, palette, pos, dir, scale) {
    const target = hit.t,
      faceQuat = show(dir),
      weight = hitWeight(kit, hit),
      radius = target.radius || 12,
      height = kit.H(target),
      feet = kit.feet(target),
      faceDir = viewDir(dir),
      // skyPoint: high above the target, where the column of moonlight starts.
      skyPoint = vec3(feet.x, Math.max(0, target.z || 0) + height * 3.2 + 60, feet.z);
    (kit.strikeHit(pos, [MOON_COLORS[0], MOON_COLORS[1], MOON_COLORS[1], MOON_COLORS[3]], scale * 1.1, dir, {
      h: hit,
    }),
      starRing(kit, pos, 14, 44 * scale, MOON_COLORS[1], MOON_COLORS[3], 30, faceQuat, false),
      starRing(
        kit,
        feet.clone().setY(2),
        12,
        54 * scale,
        MOON_GOLD[0],
        MOON_COLORS[0],
        34,
        yAxisTo(Y_AXIS).multiply(new THREE.Quaternion().setFromAxisAngle(X_AXIS, -Math.PI / 2)),
      ),
      kit.spawn(24, (progress) =>
        kit.shape('ball', pos, (8 + 24 * easeOut(progress)) * scale, null, [232, 112, 184], [140, 44, 112], 0.8 * (1 - progress) ** 1.6, {
          add: false,
          mode: 3,
          scroll: 1,
          tileU: 2,
          tileV: 1.5,
          seed: 0.2,
          hot: 0,
          erode: 0.2 + progress * 0.75,
        }),
      ),
      kit.spawn(16, (progress) =>
        kit.shell(pos, (10 + 30 * easeOut(progress)) * scale, MOON_COLORS[0], MOON_COLORS[3], 0.3 * (1 - progress) ** 1.4, {
          erode: 0.25 + progress * 0.6,
          scroll: 2,
        }),
      ),
      kit.spawn(22, (progress) => {
        const fade = progress < 0.2 ? progress / 0.2 : (1 - progress) / 0.8,
          width = (radius * 1.2 + 6) * (1 - 0.4 * progress);
        (kit.tube(skyPoint, feet.clone().setY(1), width, MOON_COLORS[0], MOON_COLORS[3], 0.34 * fade, {
          scroll: -2.5,
          hot: 0,
          erode: 0.4,
          tileU: 3,
        }),
          kit.tube(skyPoint, feet.clone().setY(1), width * 0.25, MOON_COLORS[1], MOON_COLORS[0], 0.2 * fade, {
            scroll: -3.5,
            hot: 0.1,
            tileU: 3,
          }));
      }));
    for (let i = 0; i < 2; i++)
      after(kit, i * 4, () =>
        kit.spawn(18, (progress) =>
          drawHoop(
            kit,
            i ? feet.clone().setY(1) : pos,
            i ? Y_AXIS : faceDir,
            (8 + (i ? 62 : 46) * easeOut(progress)) * scale,
            (2.4 * (1 - progress) + 0.6) * scale,
            i ? MOON_GOLD[0] : MOON_COLORS[1],
            MOON_COLORS[0],
            MOON_COLORS[3],
            0.85 * (1 - progress) ** 1.3,
            {
              erode: progress * 0.5,
            },
          ),
        ),
      );
    const crescentPos = pos.clone().add(vec3(0, height * 0.7, 0)),
      crescentQuat = roll(faceQuat, 0.9);
    (kit.spawn(44, (progress) => {
      const grow = easeOut(progress * 2.5),
        fade = progress > 0.6 ? 1 - (progress - 0.6) / 0.4 : 1;
      drawCrescent(kit, crescentPos.clone().add(vec3(0, 10 * progress, 0)), crescentQuat, (10 + 12 * grow) * scale, fade, kit.frame);
    }),
      groundCrescent(
        kit,
        feet,
        radius * 2 + 10 + 10 * weight,
        110,
        aim(kit, {
          f: use.f,
          t: target,
        }).x > 0
          ? 0.4
          : Math.PI - 0.4,
      ),
      kit.spawn(60, (progress, age, seed) => {
        for (let i = 0; i < 8; i++) {
          const rise = (age * 0.025 + i / 8) % 1,
            angle = i * 0.785 + seed;
          kit.part(
            i % 2 ? 'glint' : 'star',
            vec3(
              target.x + Math.cos(angle) * radius * 1.3,
              Math.max(0, target.z || 0) + height * (0.1 + 1.3 * rise),
              target.y + Math.sin(angle) * radius * 1.3,
            ),
            2.8,
            MOON_COLORS[2],
            MOON_COLORS[1],
            (1 - progress) * (1 - rise),
            {
              add: true,
              rot: age * 0.1 + i,
            },
          );
        }
      }));
  },
  ground(use, kit, palette, pos, scale) {
    (kit.strikeHit(pos, MOON_COLORS, 0.8 * scale, Y_AXIS, {
      smoke: false,
    }),
      starRing(
        kit,
        pos,
        10,
        30 * scale,
        MOON_GOLD[0],
        MOON_COLORS[0],
        26,
        yAxisTo(Y_AXIS).multiply(new THREE.Quaternion().setFromAxisAngle(X_AXIS, -Math.PI / 2)),
      ),
      kit.billow(pos, 4, 5 * scale, DUST[0], DUST[1], 30, 8, 0.4, 0.6),
      groundCrescent(kit, pos, 18 * scale, 80, 0.4));
  },
});
/**
 * Moonlight from the crescent (data.moon, set by Moonblast's sky) down to pos for one frame: nine streaks flowing down the line, swaying in
 * as they go, and a faint tube. Nothing without a moon or when pos is within 4 of it.
 */
function drawMoonlight(kit, use, pos) {
  const moon = use.data.moon;
  if (!moon) return;
  const frame = kit.frame,
    dir = pos.clone().sub(moon),
    distance = dir.length();
  if (!(distance < 4)) {
    dir.multiplyScalar(1 / distance);
    for (let i = 0; i < 9; i++) {
      const share = (frame * 0.06 + i / 9) % 1,
        point = moon
          .clone()
          .lerp(pos, share)
          .add(vec3(Math.sin(i * 2.3) * 6 * (1 - share), 0, Math.cos(i * 1.9) * 6 * (1 - share)));
      kit.streak(point, dir, 9, 2, MOON_COLORS[2], MOON_COLORS[0], 0.85 * Math.sin(share * Math.PI));
    }
    kit.tube(moon, pos, 2.4, MOON_COLORS[1], MOON_COLORS[0], 0.4, {
      scroll: 3,
      hot: 0.2,
      erode: 0.35,
    });
  }
}
// The five arms of Fire Blast's 大-shaped flame (drawFireKanji): [x, y] directions in the shape's plane (up, left, right, down-left,
// down-right) and the length of each as a share of the size.
const KANJI_ARMS = [
  [0, 1, 0.86],
  [-1, 0.14, 1],
  [1, 0.14, 1],
  [-0.62, -0.78, 1.12],
  [0.62, -0.78, 1.12],
];
/**
 * Fire Blast's ball for one frame: a fiery orb with a hotter core, a shell, five flame licks around it leaning back against heading in
 * flight (up while held), a bloom and a light. use is not used.
 */
function fireBall(kit, pos, size, frame, palette, phase, use, heading) {
  (kit.orb(pos, size * 0.85, palette[0], palette[3], 0.95, {
    scroll: 2.2,
    tileU: 2,
    hot: 0.35,
    erode: 0.12,
    seed: 0.3,
  }),
    kit.orb(pos, size * 0.45, palette[1], palette[0], 0.6, {
      scroll: 3,
      hot: 0.4,
      erode: 0.2,
    }),
    kit.shell(pos, size * 1.2, palette[0], palette[3], 0.6, {
      scroll: 1.6,
      erode: 0.35,
    }));
  for (let i = 0; i < 5; i++) {
    const angle = i * 1.257 + frame * 0.2,
      back = phase === 'fly' ? heading.clone().negate() : Y_AXIS.clone(),
      flameDir = back
        .clone()
        .multiplyScalar(0.8)
        .add(vec3(Math.cos(angle) * 0.5, 0.4, Math.sin(angle) * 0.5))
        .normalize();
    kit.lick(
      pos.clone().addScaledVector(flameDir, size * 0.9),
      size * 1.1,
      size * (1.8 + 0.4 * Math.sin(frame * 0.8 + i)),
      palette[1],
      palette[3],
      0.6,
      0.25,
      Math.atan2(-flameDir.x, flameDir.y) * 0.6,
    );
  }
  (kit.bloom(pos, size * 2.2, palette[0], 0.18), kit.light(pos, palette[1], 0.9, 100));
}
// ballTrail, plus a flame left behind each frame (rising and fading over 16 frames) and grey smoke every third frame.
function fireTrail(kit, pos, size, frame, palette, use) {
  ballTrail(kit, pos, size, frame, palette, use);
  const origin = pos.clone();
  (kit.spawn(16, (progress, age, seed) =>
    kit.flame(
      origin.clone().add(vec3(kit.srnd(seed, 1) * size * 0.5, kit.srnd(seed, 2) * size * 0.5 + age * 0.2, kit.srnd(seed, 3) * size * 0.5)),
      size * 0.8 * (1 - progress * 0.5),
      palette[1],
      palette[3],
      0.5 * (1 - progress),
      0.2 + progress * 0.7,
      seed,
    ),
  ),
    frame % 3 === 0 && kit.billow(pos, 1, size * 0.5, SMOKE[0], SMOKE[1], 24, 3, 0.3, 0.4));
}
/**
 * Fire Blast's 大-shaped flame for one frame: the five KANJI_ARMS reaching out from centre in quat's x–y plane, each grow × its share
 * × size long. An arm is a dark tube 1.2 behind (against quat's z axis), a main tube and a hot inner tube, with three flame licks along it
 * and one at its tip; an orb sits at the centre, with a bloom and a light. age makes the arms flicker.
 */
function drawFireKanji(kit, centre, quat, size, width, palette, grow, alpha, age) {
  const normal = vec3(0, 0, 1).applyQuaternion(quat),
    darkColor = mixColor(palette[3], [40, 8, 4], 0.45);
  for (let i = 0; i < 5; i++) {
    const [armX, armY, armLength] = KANJI_ARMS[i],
      armDir = vec3(armX, armY, 0).normalize().applyQuaternion(quat),
      length = size * armLength * grow,
      tip = centre.clone().addScaledVector(armDir, length),
      flicker = 0.9 + 0.1 * Math.sin(age * 1.1 + i * 2);
    (kit.tube(
      centre.clone().addScaledVector(normal, -1.2),
      tip.clone().addScaledVector(normal, -1.2),
      width * 1.15 * flicker,
      darkColor,
      darkColor,
      alpha * 0.5,
      {
        add: false,
        scroll: 1.2,
        hot: 0,
        erode: 0.3,
        seed: i * 0.1,
        tileU: length / 30,
      },
    ),
      kit.tube(centre, tip, width * 0.95 * flicker, palette[0], palette[3], alpha * 0.7, {
        scroll: 2.4,
        hot: 0,
        erode: 0.35,
        seed: i * 0.2,
        tileU: length / 30,
      }),
      kit.tube(centre.clone().addScaledVector(normal, 0.5), tip, width * 0.42 * flicker, palette[1], palette[0], alpha * 0.6, {
        scroll: 3.2,
        hot: 0.15,
        erode: 0.22,
        seed: i * 0.3,
        tileU: length / 24,
      }));
    for (let j = 1; j <= 3; j++) {
      const point = centre.clone().lerp(tip, j / 3.4);
      kit.lick(
        point.clone().add(vec3(0, width * 0.5, 0)),
        width * 1.4,
        width * (2.4 + 0.8 * Math.sin(age * 0.7 + i + j)),
        palette[0],
        palette[3],
        alpha * 0.5,
        0.3,
        0,
      );
    }
    kit.lick(
      tip.clone().addScaledVector(armDir, width * 0.6),
      width * 1.3,
      width * 2.8 * flicker,
      palette[0],
      palette[3],
      alpha * 0.6,
      0.2,
      Math.atan2(-armDir.x, armDir.y),
    );
  }
  (kit.orb(centre, width * 1.1, palette[1], palette[0], alpha, {
    hot: 0.3,
    scroll: 3,
  }),
    kit.bloom(centre, size * 0.9, palette[0], 0.18 * alpha),
    kit.light(centre, palette[1], alpha, 140));
}
// Fire Blast: a fire ball (fireBall) charges at the mouth with a gather and six flames spiralling in, and flies with fireTrail and embers
// every third frame. A hit: a strike hit and a blaze, then over the target a 大-shaped flame (drawFireKanji) bigger than the target and
// bigger for heavier hits, square to the throw and moved toward the user, kept above the ground: it opens over 6 frames, rises a little,
// throws sparks every 4 frames and fades over the last 28% of 64 frames. Fourteen flames ring the target's feet for 72 frames; a fire
// ground wave, a wide flat ring 3 frames on, a scar glowing for half its 130 frames, a scorch pool, embers and, 34 frames on, smoke. A new
// burn gets burnFlames for 70 frames. A ball that lands on the ground: a strike hit, a blaze, a scorch pool, a scar, smoke and embers.
// hideP is the noGlare test written out.
const FIRE_BLAST = hurl({
    from: ['mouth'],
    type: 'fire',
    r: 12.5,
    burst: 1.9,
    kick: 0.6,
    rimA: 0.18,
    relKick: 0.3,
    hideP: (particle) => particle.shape === 'glow' || (!!particle.glow && particle.add !== false),
    status: ['brn'],
    took: (use, kit, target) => burnFlames(kit, target, 70),
    body: fireBall,
    trail(kit, pos, size, frame, palette, use, heading) {
      (fireTrail(kit, pos, size, frame, palette, use),
        frame % 3 === 0 &&
          kit.embers?.(pos, 2, palette, 40, {
            spread: size * 0.5,
            rise: 0.3,
            size: 1.3,
          }));
    },
    charge(kit, pos, size, frame, palette, use) {
      gather(kit, pos, palette, Math.min(1, use.age / 16), size * 1.4, use.seed);
      for (let i = 0; i < 6; i++) {
        const share = (frame * 0.07 + i / 6) % 1,
          angle = i * 1.047 + frame * 0.15,
          distance = size * 3.2 * (1 - share);
        kit.flame(
          pos.clone().add(vec3(Math.cos(angle) * distance, Math.sin(angle * 1.4) * distance * 0.5, Math.sin(angle) * distance)),
          size * 0.5 * (0.5 + share),
          palette[1],
          palette[3],
          0.6 * Math.sin(share * Math.PI),
          0.3,
          angle,
        );
      }
    },
    boom(use, kit, hit, palette, pos, dir, scale) {
      const target = hit.t,
        faceQuat = show(dir),
        feet = kit.feet(target),
        height = kit.H(target),
        radius = target.radius || 12,
        weight = hitWeight(kit, hit),
        kanjiSize = Math.max(58, height * 1.75) * sizeOf(kit, target) * (0.9 + 0.25 * weight),
        armWidth = Math.max(8, kanjiSize * 0.19),
        normal = vec3(0, 0, 1).applyQuaternion(faceQuat),
        kanjiPos = kit
          .body(target)
          .add(vec3(0, height * 0.25, 0))
          .addScaledVector(normal, radius * 0.9 + armWidth);
      // The flame stands in front of the target's upper body, its arms clear of the ground.
      ((kanjiPos.y = Math.max(kanjiPos.y, kanjiSize * 0.9 + 2)),
        kit.strikeHit(pos, palette, scale, dir, {
          h: hit,
        }),
        kit.blaze(pos, 12, 9 * scale, palette[1], palette[3], 26, 16 * scale, 0.6),
        kit.spawn(64, (progress, age) => {
          const grow = easeOut(age / 6),
            fade = progress > 0.72 ? 1 - (progress - 0.72) / 0.28 : 1;
          (drawFireKanji(kit, kanjiPos.clone().add(vec3(0, 4 * progress, 0)), faceQuat, kanjiSize, armWidth, palette, grow, fade, age),
            age % 4 === 0 &&
              progress < 0.8 &&
              kit.sparks(kanjiPos, 4, 3.4, palette[2], palette[1], 16, {
                up: 1,
                len: 7,
              }));
        }),
        kit.spawn(72, (progress, age, seed) => {
          const fade = progress > 0.7 ? 1 - (progress - 0.7) / 0.3 : Math.min(1, age / 4);
          for (let i = 0; i < 14; i++) {
            const angle = i * 0.449 + age * 0.02,
              distance = radius * (1.6 + 0.9 * (i % 2)),
              flameHeight = (12 + 10 * kit.rnd(seed + Math.floor(age / 3), i)) * sizeOf(kit, target);
            kit.lick(
              vec3(feet.x + Math.cos(angle) * distance, flameHeight * 0.45, feet.z + Math.sin(angle) * distance),
              10,
              flameHeight,
              palette[1],
              palette[3],
              0.7 * fade,
              0.25,
              0,
            );
          }
        }),
        kit.spawn(24, (progress) =>
          kit.wave(vec3(feet.x, 0.9, feet.z), 8 + 80 * scale * easeOut(progress), palette[1], palette[3], 0.8 * (1 - progress) ** 1.3, {
            erode: progress * 0.5,
          }),
        ),
        after(kit, 3, () =>
          kit.spawn(20, (progress) =>
            drawHoop(
              kit,
              vec3(feet.x, 1.2, feet.z),
              Y_AXIS,
              10 + 96 * scale * easeOut(progress),
              (3 * (1 - progress) + 1) * scale,
              palette[1],
              palette[0],
              [40, 12, 6],
              0.7 * (1 - progress) ** 1.3,
              {
                erode: progress * 0.5,
              },
            ),
          ),
        ),
        scar(kit, feet, radius * 2.4 + 8, palette, 130, {
          hotFor: 0.5,
        }),
        fadingPool(kit, feet, radius * 2.2, SCORCH[0], SCORCH[1], 110, 0.8),
        kit.embers?.(vec3(feet.x, 4, feet.z), 14, palette, 100, {
          spread: radius * 2,
          rise: 0.4,
          size: 1.6,
        }),
        after(kit, 34, () =>
          kit.billow(vec3(feet.x, 4, feet.z), 7, 8 * scale, SMOKE[0], SMOKE[1], 64, radius * 1.8, 0.7, 0.65, {
            curl: 0.8,
          }),
        ));
    },
    ground(use, kit, palette, pos, scale) {
      (kit.strikeHit(pos, palette, 0.9 * scale, Y_AXIS, {
        smoke: false,
      }),
        kit.blaze(pos, 8, 7 * scale, palette[1], palette[3], 26, 10 * scale, 0.6),
        fadingPool(kit, pos, 16 * scale, SCORCH[0], SCORCH[1], 70, 0.8),
        scar(kit, pos, 16 * scale, palette, 90),
        kit.billow(pos, 5, 6 * scale, SMOKE[0], SMOKE[1], 44, 10, 0.6, 0.6),
        kit.embers?.(pos, 8, palette, 70, {
          spread: 14,
        }));
    },
  }),
  // The sludge moves: purple (Sludge Bomb, and the bubbles of a poison from Gunk Shot), greyish purple (Gunk Shot) and brown (Mud Bomb).
  SLUDGE_COLORS = [
    [124, 50, 156],
    [176, 98, 206],
    [228, 190, 248],
    [56, 16, 74],
  ],
  GUNK_COLORS = [
    [104, 56, 124],
    [150, 96, 170],
    [214, 184, 230],
    [36, 14, 46],
  ],
  MUD_COLORS = [
    [124, 86, 46],
    [164, 122, 72],
    [220, 196, 150],
    [62, 40, 20],
  ],
  // Five dots spiralling in to pos from 2.6 × size away, fading in and out as they come: the charge of the sludge moves, Pollen Puff and
  // Spit Up. use is not used.
  gatherDots = (kit, pos, size, frame, palette, use) => {
    for (let i = 0; i < 5; i++) {
      const share = (frame * 0.06 + i / 5) % 1,
        angle = i * 1.257 + frame * 0.1,
        distance = size * 2.6 * (1 - share);
      kit.part(
        'dot',
        pos.clone().add(vec3(Math.cos(angle) * distance, Math.sin(angle * 1.7) * distance * 0.6, Math.sin(angle) * distance)),
        size * 0.35 * (0.6 + share * 0.4),
        palette[1],
        palette[3],
        Math.sin(share * Math.PI),
        {
          add: false,
        },
      );
    }
  },
  // Before the projectile shows: a sludge ball at pos, growing with charge (bigger for Gunk Shot), with gatherDots.
  sludgeWind = (use, kit, palette, pos, charge) => {
    (sludgeBall(kit, pos, (use.def === GUNK_SHOT ? 15 : 12) * (0.25 + 0.4 * charge), kit.frame, palette, 'charge', use),
      gatherDots(kit, pos, 8, kit.frame, palette, use));
  },
  // A solid trail and a thin glowing one (keyed per ball by data.nb).
  sludgeTrail = (kit, pos, size, frame, palette, use) => {
    (kit.trail('dG' + use.id + '_' + (use.data.nb || 0), pos, size * 0.7, palette[0], palette[3], 12, {
      add: false,
    }),
      kit.trail('dGb' + use.id + '_' + (use.data.nb || 0), pos, size * 0.3, palette[1], palette[0], 8));
  },
  // Sludge Bomb: a bubbling purple sludge ball (sludgeBall) charges with dots spiralling in and flies with a solid trail, dripping. A hit
  // is a sludgeSplash; a new poison gets poisonBubbles; a ball that lands on the ground splashes there (sludgeGround).
  SLUDGE_BOMB = hurl({
    colors: SLUDGE_COLORS,
    r: 13,
    burst: 1.6,
    kick: 0.35,
    glow: false,
    shed: false,
    rimA: 0.3,
    charge: gatherDots,
    wind: sludgeWind,
    status: ['psn', 'tox'],
    body: (kit, pos, size, frame, palette, phase, use) =>
      sludgeBall(kit, pos, size, frame, palette, phase, use, {
        bubbles: true,
      }),
    trail: sludgeTrail,
    boom: (use, kit, hit, palette, pos, dir, scale) => sludgeSplash(use, kit, hit, palette, pos, dir, scale),
    ground: sludgeGround(SLUDGE_COLORS),
  }),
  // Gunk Shot: Sludge Bomb in greyish purple with a bigger ball (radius 15) that also trails grey fumes every third frame in flight, a 1.3
  // times bigger splash, a harder camera shake, and purple poison bubbles.
  GUNK_SHOT = hurl({
    colors: GUNK_COLORS,
    r: 15,
    burst: 1.8,
    kick: 0.5,
    glow: false,
    shed: false,
    rimA: 0.28,
    charge: gatherDots,
    wind: sludgeWind,
    status: ['psn', 'tox'],
    took: (use, kit, target) => poisonBubbles(kit, target, SLUDGE_COLORS),
    body: (kit, pos, size, frame, palette, phase, use) => {
      (sludgeBall(kit, pos, size, frame, palette, phase, use, {
        bubbles: true,
      }),
        phase === 'fly' &&
          frame % 3 === 0 &&
          kit.billow(pos, 1, size * 0.5, mixColor(palette[0], [70, 70, 60], 0.5), palette[3], 20, 3, 0.2, 0.45));
    },
    trail: sludgeTrail,
    boom: (use, kit, hit, palette, pos, dir, scale) =>
      sludgeSplash(use, kit, hit, palette, pos, dir, scale, {
        big: 1.3,
      }),
    ground: sludgeGround(GUNK_COLORS, 1.2),
  }),
  // Mud Bomb: a brown sludge ball without bubbles from the mouth, with no rim on the user and no status; a hit is a sludgeSplash with a
  // 70-frame pool and a dust billow at the feet.
  MUD_BOMB = hurl({
    from: ['mouth'],
    colors: MUD_COLORS,
    r: 14,
    burst: 1.6,
    kick: 0.3,
    glow: false,
    shed: false,
    rimA: 0,
    charge: gatherDots,
    wind: sludgeWind,
    body: (kit, pos, size, frame, palette, phase, use) => sludgeBall(kit, pos, size, frame, palette, phase, use),
    trail: sludgeTrail,
    boom: (use, kit, hit, palette, pos, dir, scale) => {
      (sludgeSplash(use, kit, hit, palette, pos, dir, scale, {
        pool: 70,
      }),
        kit.billow(kit.feet(hit.t).setY(3), 4, 6 * scale, DUST[0], DUST[1], 40, 12, 0.4, 0.6));
    },
    ground: sludgeGround(MUD_COLORS),
  }),
  // Focus Blast: orange (the palette) and blue (its second colour).
  FOCUS_COLORS = [
    [255, 140, 50],
    [255, 196, 110],
    [255, 240, 210],
    [170, 60, 16],
  ],
  FOCUS_BLUE = [
    [80, 140, 255],
    [150, 196, 255],
    [226, 238, 255],
    [30, 60, 190],
  ];
/**
 * Focus Blast's ball for one frame: a solid orange orb under a faint glowing one, a blue shell, four slashes spinning around it, orange and
 * blue by turns (the blue ones the other way round), and in flight every third frame a flat blue ring that widens and fades over 12 frames.
 */
function focusBall(kit, pos, size, frame, palette, phase) {
  const pulse = 1 + 0.07 * Math.sin(frame * 1.1);
  (kit.orb(pos, size * 0.92 * pulse, palette[0], palette[3], 1, {
    add: false,
    scroll: 2.2,
    tileU: 3,
    hot: 0,
    seed: 0.6,
  }),
    kit.orb(pos, size * 0.98 * pulse, palette[1], palette[0], 0.3, {
      scroll: 3,
      tileU: 2,
      hot: 0.1,
      erode: 0.4,
      seed: 0.1,
    }),
    kit.shell(pos, size * 1.3 * pulse, FOCUS_BLUE[0], FOCUS_BLUE[3], 0.32, {
      scroll: 1.6,
      erode: 0.35,
      hot: 0,
    }));
  for (let i = 0; i < 4; i++) {
    const angle = frame * (i % 2 ? -0.4 : 0.36) + i * 1.6,
      quat = new THREE.Quaternion().setFromEuler(new THREE.Euler(angle * 0.8 + i, angle, i * 0.7));
    kit.slash(pos, quat, size * 1.5, i % 2 ? FOCUS_BLUE[0] : palette[0], i % 2 ? FOCUS_BLUE[3] : palette[3], i % 2 ? 0.35 : 0.6, {
      head: 0.95,
      tail: 0.2,
      scroll: 3.5,
      hot: 0.05,
    });
  }
  if (phase === 'fly' && frame % 3 === 0) {
    const origin = pos.clone();
    kit.spawn(12, (progress) =>
      drawRing(kit, origin, Y_AXIS, size * (1 + 1.2 * progress), FOCUS_BLUE[1], FOCUS_BLUE[0], 0.5 * (1 - progress), {
        erode: 0.3 + progress * 0.5,
      }),
    );
  }
}
/**
 * Focus Blast's hit: a strike hit and a blaze; a dome of ringColors swelling on the ground at the target's feet over 26 frames, with a ring
 * at its foot; three rings at pos 3 frames apart (the middle one flat and in ringColors, the others in the palette, facing viewDir); a
 * ground wave 2 frames on and a dust one 5 frames later; gravel, a dust billow, kit shards in ringColors, a scar and a scorch pool. power
 * (0.85 + 0.4 × the hit's weight) scales the dome, the rings and the waves. use and faceQuat are not used.
 */
function focusBlastBoom(use, kit, hit, palette, pos, dir, scale, ringColors = FOCUS_BLUE) {
  const target = hit.t,
    feet = kit.feet(target),
    faceQuat = show(dir),
    faceDir = viewDir(dir),
    weight = hitWeight(kit, hit),
    radius = target.radius || 12,
    power = 0.85 + 0.4 * weight;
  (kit.strikeHit(pos, [palette[0], palette[1], palette[1], palette[3]], scale * 0.9, dir, {
    h: hit,
  }),
    kit.blaze(pos, 10, 8 * scale, palette[0], palette[3], 24, 14 * scale, 0.32),
    kit.spawn(26, (progress) => {
      const grow = easeOut(progress),
        domeSize = (14 + 46 * grow) * scale * power,
        fade = (1 - progress) ** 1.3;
      (kit.shell(
        vec3(feet.x, 0, feet.z),
        [domeSize, domeSize * 0.9, domeSize],
        ringColors[0],
        ringColors[3],
        0.42 * fade * Math.min(1, progress * 4 + 0.25),
        {
          erode: 0.18 + progress * 0.6,
          scroll: 2.2,
          hot: 0,
        },
      ),
        drawHoop(
          kit,
          vec3(feet.x, 1, feet.z),
          Y_AXIS,
          domeSize * 1.02,
          (2.6 * (1 - progress) + 0.8) * scale,
          ringColors[1],
          ringColors[0],
          ringColors[3],
          0.85 * fade,
          {
            erode: progress * 0.4,
          },
        ));
    }));
  for (let i = 0; i < 3; i++)
    after(kit, i * 3, () =>
      kit.spawn(16, (progress) => {
        drawHoop(
          kit,
          pos,
          i % 2 ? Y_AXIS : faceDir,
          (8 + (40 + i * 12) * easeOut(progress)) * scale * power,
          (2.2 * (1 - progress) + 0.6) * scale,
          i === 1 ? ringColors[1] : palette[1],
          i === 1 ? ringColors[0] : palette[0],
          i === 1 ? ringColors[3] : palette[3],
          0.85 * (1 - progress) ** 1.3,
          {
            erode: 0.2 + progress * 0.6,
            scroll: 2,
          },
        );
      }),
    );
  for (let i = 0; i < 2; i++)
    after(kit, 2 + i * 5, () =>
      kit.spawn(24, (progress) =>
        kit.wave(
          vec3(feet.x, 0.9 + i * 0.2, feet.z),
          8 + (70 + 20 * i) * scale * power * easeOut(progress),
          i ? DUST[0] : palette[1],
          i ? DUST[1] : palette[0],
          0.8 * (1 - progress) ** 1.3,
          {
            erode: 0.15 + progress * 0.5,
            add: !i,
          },
        ),
      ),
    );
  (kit.debris(vec3(feet.x, 2, feet.z), 12, 2.8, [176, 150, 112], [70, 54, 38], 50, {
    size: 3 * scale,
    up: 1.6,
    bounce: 0.4,
  }),
    kit.billow(vec3(feet.x, 3, feet.z), 8, 7 * scale, DUST[0], DUST[1], 56, radius * 1.8, 0.45, 0.75, {
      curl: 0.8,
    }),
    kit.shards?.(pos, 8, 3.4, ringColors, 36, {
      size: 2.6,
    }),
    scar(kit, feet, radius * 2 + 10 * power, palette, 120, {
      hotFor: 0.3,
    }),
    fadingPool(kit, feet, radius * 1.8, SCORCH[0], SCORCH[1], 90, 0.6));
}
// Focus Blast: an orange ball with blue slashes (focusBall) charges while orange and blue streaks fly in to it, a blue ring shrinks at the
// user's feet and pebbles float up around them; it leaves with a blue ring burst and flies with an orange trail and a weaving blue one. A
// hit is focusBlastBoom with a strong camera shake.
const FOCUS_BLAST = hurl({
    trail(kit, pos, size, frame, palette, use) {
      const key = 'dFB' + use.id;
      (kit.trail(key, pos, size * 0.7, palette[0], palette[3], 16),
        kit.trail(
          key + 'b',
          pos.clone().add(vec3(0, Math.sin(frame * 0.7) * size * 0.45, 0)),
          size * 0.32,
          FOCUS_BLUE[0],
          FOCUS_BLUE[3],
          20,
        ));
    },
    colors: FOCUS_COLORS,
    r: 14,
    burst: 2,
    kick: 0.75,
    rimA: 0.3,
    relKick: 0.35,
    relC: FOCUS_BLUE,
    body: focusBall,
    boom: focusBlastBoom,
    wind(use, kit, palette, pos, charge) {
      focusBall(kit, pos, 14 * (0.3 + 0.4 * charge), kit.frame, palette, 'charge');
    },
    charge(kit, pos, size, frame, palette, use) {
      for (let i = 0; i < 12; i++) {
        const share = (frame * 0.05 + i / 12) % 1,
          angle = i * 2.4 + 2,
          dir = vec3(Math.cos(angle), Math.sin(angle * 1.7) * 0.7, Math.sin(angle)).normalize();
        kit.streak(
          pos.clone().addScaledVector(dir, size * 3 * (1 - share)),
          dir.clone().negate(),
          8 + 6 * share,
          1.8,
          palette[1],
          palette[0],
          0.9 * share,
        );
      }
      for (let i = 0; i < 6; i++) {
        const share = (frame * 0.05 + i / 6) % 1,
          angle = i * 2.4 + 1,
          dir = vec3(Math.cos(angle), Math.sin(angle * 1.7) * 0.7, Math.sin(angle)).normalize();
        kit.streak(
          pos.clone().addScaledVector(dir, size * 3.4 * (1 - share)),
          dir.clone().negate(),
          8 + 6 * share,
          1.8,
          FOCUS_BLUE[1],
          FOCUS_BLUE[0],
          0.9 * share,
        );
      }
      const feet = kit.feet(use.f).setY(0.8),
        cycle = (use.age * 0.06) % 1;
      (drawHoop(
        kit,
        feet,
        Y_AXIS,
        (use.f.radius || 12) * (3 - 1.8 * cycle),
        1.6,
        FOCUS_BLUE[1],
        FOCUS_BLUE[0],
        FOCUS_BLUE[3],
        0.7 * cycle,
        {},
      ),
        frame % 4 === 0 &&
          kit.debris(vec3(feet.x + kit.srnd(frame, 1) * 20, 1, feet.z + kit.srnd(frame, 2) * 20), 1, 0.5, GRAVEL[0], GRAVEL[1], 22, {
            size: 1.4,
            up: 2.6,
            grav: 0.06,
          }));
    },
  }),
  // GRASS_COLORS is not used. Energy Ball: green (the palette); LEAF_GREEN, the colour pair of leaves (also the tip of a seed).
  GRASS_COLORS = paletteOf('grass'),
  ENERGY_COLORS = [
    [60, 170, 50],
    [120, 214, 80],
    [214, 250, 170],
    [24, 96, 30],
  ],
  LEAF_GREEN = [
    [150, 226, 90],
    [40, 120, 40],
  ];
/**
 * Energy Ball's ball for one frame: a solid green orb, a glowing inner orb and a shell, a light, two slashes spinning around it and seven
 * leaves circling it. palette and phase are not used.
 */
function leafBall(kit, pos, size, frame, palette, phase) {
  (kit.orb(pos, size * 0.78, ENERGY_COLORS[0], ENERGY_COLORS[3], 1, {
    add: false,
    hot: 0,
    scroll: 1.2,
    seed: 0.5,
  }),
    kit.orb(pos, size * 0.5, ENERGY_COLORS[1], ENERGY_COLORS[0], 0.5, {
      scroll: 2,
      hot: 0.1,
      erode: 0.2,
    }),
    kit.shell(pos, size * 1.2 * (1 + 0.05 * Math.sin(frame * 0.9)), ENERGY_COLORS[1], ENERGY_COLORS[0], 0.55, {
      scroll: 1,
      erode: 0.3,
    }),
    kit.light(pos, ENERGY_COLORS[1], 0.7, 90));
  for (let i = 0; i < 2; i++) {
    const angle = frame * 0.33 + i * 3.1,
      quat = new THREE.Quaternion().setFromEuler(new THREE.Euler(angle * 0.7, angle, i));
    kit.slash(pos, quat, size * 1.45, ENERGY_COLORS[1], ENERGY_COLORS[3], 0.6, {
      head: 0.95,
      tail: 0.25,
      scroll: 3,
      hot: 0.1,
    });
  }
  for (let i = 0; i < 7; i++) {
    const angle = frame * 0.18 + i * 0.898,
      tilt = i * 0.9,
      dir = vec3(Math.cos(angle) * Math.cos(tilt), Math.sin(tilt) * 0.6, Math.sin(angle) * Math.cos(tilt));
    kit.part('leaf', pos.clone().addScaledVector(dir, size * 1.55), size * 1.05, LEAF_GREEN[0], LEAF_GREEN[1], 1, {
      add: false,
      rot: angle * 2 + i,
    });
  }
}
// Energy Ball: a green ball with leaves (leafBall) charges while leaves spiral in to it. A hit is a blast, with leaves flung out, a green
// ground ring and, for 60 frames, six leaves spiralling down and out around the target.
const ENERGY_BALL = hurl({
    colors: ENERGY_COLORS,
    r: 11,
    burst: 1.6,
    kick: 0.3,
    shedC: ENERGY_COLORS,
    body: leafBall,
    charge(kit, pos, size, frame, palette, use) {
      for (let i = 0; i < 6; i++) {
        const share = (frame * 0.05 + i / 6) % 1,
          angle = i * 1.047 + frame * 0.12,
          distance = size * 3 * (1 - share);
        kit.part(
          'leaf',
          pos.clone().add(vec3(Math.cos(angle) * distance, Math.sin(angle * 1.3) * distance * 0.5, Math.sin(angle) * distance)),
          size * 0.6,
          LEAF_GREEN[0],
          LEAF_GREEN[1],
          Math.sin(share * Math.PI),
          {
            add: false,
            rot: angle * 2,
          },
        );
      }
    },
    boom(use, kit, hit, palette, pos, dir, scale) {
      (blast(use, kit, hit, palette, pos, dir, scale),
        shards(kit, pos, 18, 3.8, 50, LEAF_GREEN[0], LEAF_GREEN[1], {
          cell: 'leaf',
          size: 5 * scale,
          w: 1.6,
          h: 1,
          grav: 0.04,
        }));
      const feet = kit.feet(hit.t);
      (kit.spawn(18, (progress) =>
        drawHoop(
          kit,
          vec3(feet.x, 1, feet.z),
          Y_AXIS,
          6 + 50 * scale * easeOut(progress),
          (2.2 * (1 - progress) + 0.6) * scale,
          ENERGY_COLORS[1],
          ENERGY_COLORS[0],
          ENERGY_COLORS[3],
          0.8 * (1 - progress) ** 1.3,
          {
            erode: progress * 0.5,
          },
        ),
      ),
        kit.spawn(60, (progress, age, seed) => {
          for (let i = 0; i < 6; i++) {
            const rise = (age * 0.02 + i / 6) % 1,
              angle = i * 1.047 + seed;
            kit.part(
              'leaf',
              vec3(
                feet.x + Math.cos(angle + rise * 2) * (hit.t.radius || 12) * (1 + rise),
                2 + kit.H(hit.t) * 1.2 * (1 - rise),
                feet.z + Math.sin(angle + rise * 2) * (hit.t.radius || 12) * (1 + rise),
              ),
              3.4 * scale,
              LEAF_GREEN[0],
              LEAF_GREEN[1],
              (1 - progress) * Math.min(1, rise * 5),
              {
                add: false,
                rot: age * 0.1 + i,
              },
            );
          }
        }));
    },
  }),
  // The kit's electric palette (Electro Ball's colours, with the hot one mixed toward light).
  ELECTRIC_COLORS = paletteOf('electric');
/**
 * Electro Ball's ball for one frame: a solid yellow orb inside a faint drawEnergyBall with two arcs, and four short bolts (v2.js zig)
 * jumping out from it, new ones every frame.
 */
function sparkBall(kit, pos, size, frame, palette) {
  const ballColors = [palette[0], palette[1], palette[1], [150, 80, 0]];
  (kit.orb(pos, size * 0.85, [236, 176, 20], [140, 70, 0], 1, {
    add: false,
    scroll: 2.5,
    tileU: 2,
    hot: 0,
    seed: 0.3,
  }),
    drawEnergyBall(kit, pos, size, frame, ballColors, {
      arcs: 2,
      hot: 0.1,
      a: 0.4,
    }));
  for (let i = 0; i < 4; i++) {
    const boltSeed = frame * 3 + i * 7,
      angle = kit.rnd(boltSeed, i) * TAU,
      lift = kit.srnd(boltSeed, i + 5),
      tip = pos.clone().add(vec3(Math.cos(angle) * size * 2.4, lift * size * 1.8, Math.sin(angle) * size * 2.4));
    zig(
      kit,
      pos.clone().add(vec3(Math.cos(angle) * size * 0.7, lift * size * 0.5, Math.sin(angle) * size * 0.7)),
      tip,
      0.9,
      palette[1],
      palette[3],
      boltSeed,
      size * 0.55,
      4,
      0.9,
    );
  }
}
// Electro Ball: a yellow electric ball (sparkBall). A hit is a blast in the main colour, then for 80 frames two bolts every third frame
// from the target's body out to points around it, fading, and a scar at its feet.
const ELECTRO_BALL = hurl({
    colors: [ELECTRIC_COLORS[0], ELECTRIC_COLORS[1], mixColor(ELECTRIC_COLORS[2], ELECTRIC_COLORS[1], 0.4), ELECTRIC_COLORS[3]],
    r: 10.5,
    burst: 1.6,
    kick: 0.4,
    body: sparkBall,
    boom(use, kit, hit, palette, pos, dir, scale) {
      blast(use, kit, hit, [palette[0], palette[0], palette[0], palette[3]], pos, dir, scale * 0.9);
      const boltSeed = use.seed + hit.n * 17,
        target = hit.t;
      (kit.spawn(80, (progress, age) => {
        if (age % 3) return;
        const body = kit.body(target);
        for (let i = 0; i < 2; i++) {
          const angle = kit.rnd(boltSeed + age, i + 20) * TAU,
            tip = body
              .clone()
              .add(
                vec3(
                  Math.cos(angle) * (target.radius || 12) * 1.2,
                  kit.srnd(boltSeed + age, i + 25) * kit.H(target) * 0.5,
                  Math.sin(angle) * (target.radius || 12) * 1.2,
                ),
              );
          zig(kit, body, tip, 1, palette[1], palette[3], boltSeed + age * 5 + i, 4, 4, 0.9 * (1 - progress));
        }
      }),
        scar(kit, kit.feet(target), (target.radius || 12) * 1.6, palette, 80));
    },
  }),
  // The kit's water palette (Water Pulse and Water Shuriken).
  WATER_COLORS = paletteOf('water');
/**
 * Water Pulse's ball for one frame: a wobbling solid water orb, a white highlight dot, a shell, a bloom and a light; every 6th frame a ring
 * of spray widens from it over 14 frames, square to heading in flight (flat while held). use is not used.
 */
function waterBall(kit, pos, size, frame, palette, phase, use, heading) {
  const wobble = 1 + 0.12 * Math.sin(frame * 0.6);
  if (
    (kit.orb(pos, size * wobble, palette[0], palette[3], 0.95, {
      add: false,
      hot: 0,
      scroll: 1.6,
      tileU: 2,
      seed: 0.2,
    }),
    kit.part('dot', pos.clone().add(vec3(-size * 0.3, size * 0.4, 0)), size * 0.38, SPRAY_WHITE, palette[1], 0.8, {
      add: true,
    }),
    kit.shell(pos, size * 1.25 * wobble, palette[1], palette[0], 0.45, {
      scroll: 1,
      erode: 0.3,
    }),
    kit.bloom(pos, size * 1.9, palette[0], 0.12),
    kit.light(pos, palette[1], 0.6, 80),
    frame % 6 === 0)
  ) {
    const origin = pos.clone(),
      axis = phase === 'fly' ? heading.clone() : Y_AXIS.clone();
    kit.spawn(14, (progress) =>
      drawRing(kit, origin, axis, size * (1.1 + 1.6 * easeOut(progress)), SPRAY_WHITE, palette[0], 0.7 * (1 - progress) ** 1.3, {
        add: false,
        erode: 0.2 + progress * 0.5,
      }),
    );
  }
}
// Water Pulse: a water ball (waterBall) that sheds two spray drops every other frame. A hit: a strike hit, drops thrown back toward the
// user, three pairs of rings around the target's body (low, middle, high; 5 frames apart) squeezing in, a ground wave and a water pool. A
// ball that lands on the ground: drops, a ground wave and a pool.
const WATER_PULSE = hurl({
    colors: WATER_COLORS,
    r: 10.5,
    burst: 1.5,
    kick: 0.3,
    body: waterBall,
    trail(kit, pos, size, frame, palette, use) {
      (ballTrail(kit, pos, size, frame, palette, use),
        frame % 2 === 0 &&
          splashDrops(kit, pos, 2, 1.4, 16, SPRAY_WHITE, palette[0], {
            size: 1.8,
          }));
    },
    boom(use, kit, hit, palette, pos, dir, scale) {
      const target = hit.t,
        body = kit.body(target),
        ringRadius = (target.radius || 12) * 1.4 + 6;
      (kit.strikeHit(pos, palette, scale, dir, {
        h: hit,
        smoke: false,
      }),
        splashDrops(kit, pos, 16, 3.4, 34, SPRAY_WHITE, palette[0], {
          size: 2.8 * scale,
          dir: dir.clone().negate(),
        }));
      for (let i = 0; i < 3; i++)
        after(kit, i * 5, () =>
          kit.spawn(16, (progress) => {
            (drawRing(
              kit,
              body.clone().add(vec3(0, (i - 1) * kit.H(target) * 0.25, 0)),
              Y_AXIS,
              ringRadius * (1.6 - 0.8 * easeOut(progress)),
              SPRAY_WHITE,
              palette[0],
              0.8 * (1 - progress * progress),
              {
                add: false,
                erode: 0.15 + progress * 0.4,
              },
            ),
              drawRing(
                kit,
                body.clone().add(vec3(0, (i - 1) * kit.H(target) * 0.25, 0)),
                Y_AXIS,
                ringRadius * (1.65 - 0.8 * easeOut(progress)),
                palette[1],
                palette[0],
                0.5 * (1 - progress * progress),
                {
                  erode: 0.3,
                },
              ));
          }),
        );
      const feet = kit.feet(target);
      (kit.spawn(22, (progress) =>
        kit.wave(vec3(feet.x, 0.9, feet.z), 6 + 44 * scale * easeOut(progress), SPRAY_WHITE, palette[0], 0.8 * (1 - progress) ** 1.3, {
          add: false,
          erode: progress * 0.5,
        }),
      ),
        fadingPool(kit, feet, ringRadius * 1.1, palette[0], palette[3], 60, 0.45));
    },
    ground(use, kit, palette, pos, scale) {
      (splashDrops(kit, pos, 14, 3, 30, SPRAY_WHITE, palette[0], {
        size: 2.6 * scale,
      }),
        kit.spawn(20, (progress) =>
          kit.wave(vec3(pos.x, 0.9, pos.z), 5 + 34 * scale * easeOut(progress), SPRAY_WHITE, palette[0], 0.8 * (1 - progress) ** 1.3, {
            add: false,
            erode: progress * 0.5,
          }),
        ),
        fadingPool(kit, pos, 12 * scale, palette[0], palette[3], 50, 0.4));
    },
  }),
  // Rock Wrecker: grey-brown stone. GRAVEL: the brown pair of thrown gravel (the values of v2.js GRAVEL).
  ROCK_WRECKER_COLORS = [
    [128, 104, 84],
    [170, 144, 116],
    [226, 210, 184],
    [58, 42, 30],
  ],
  GRAVEL = [
    [176, 150, 112],
    [70, 54, 38],
  ];
// Rock Wrecker's boulder for one frame: a big tumbling rock with two smaller rocks on it; in flight, dust every other frame.
function drawBoulder(kit, pos, size, frame, palette, phase) {
  (kit.rock(pos, size, palette[1], palette[3], 1, {
    pitch: frame * 0.08,
    yaw: frame * 0.11,
    seed: 0.3,
  }),
    kit.rock(pos.clone().add(vec3(size * 0.4, size * 0.35, -size * 0.2)), size * 0.55, palette[0], palette[3], 1, {
      yaw: -frame * 0.1,
      pitch: 0.4,
      seed: 0.6,
    }),
    kit.rock(pos.clone().add(vec3(-size * 0.45, -size * 0.3, size * 0.25)), size * 0.5, palette[1], palette[3], 1, {
      yaw: frame * 0.12,
      seed: 0.9,
    }),
    phase === 'fly' && frame % 2 === 0 && kit.billow(pos, 1, size * 0.45, DUST[0], DUST[1], 24, size * 0.5, 0.1, 0.5));
}
// Rock Wrecker: a big boulder (drawBoulder, radius 19) is held at the hand or over the head while eight pebbles circle in and up to it and
// dust puffs at the user's feet; it leaves with a dust burst and flies with a solid dust trail. A hit: a strike hit, a dark scar, rock
// chunks thrown on along the throw, gravel, a big dust billow, a dust ground wave, a scorch pool and six cracks running out from the
// target's feet, with a strong camera shake. A boulder that lands on the ground: chunks, dust and a scorch pool.
const ROCK_WRECKER = hurl({
    from: ['hand', 'crown'],
    colors: ROCK_WRECKER_COLORS,
    r: 19,
    burst: 2.2,
    kick: 0.85,
    rimA: 0,
    glow: false,
    shed: false,
    relKick: 0.4,
    relC: [DUST[0], DUST[0], DUST[0], DUST[1]],
    body: drawBoulder,
    trail(kit, pos, size, frame, palette, use) {
      kit.trail('dR' + use.id, pos, size * 0.6, DUST[0], palette[3], 16, {
        add: false,
      });
    },
    charge(kit, pos, size, frame, palette, use) {
      for (let i = 0; i < 8; i++) {
        const share = (frame * 0.05 + i / 8) % 1,
          angle = i * 2.4 + frame * 0.04,
          distance = size * (3.4 - 2.6 * share);
        kit.rock(
          vec3(
            pos.x + Math.cos(angle) * distance,
            Math.max(1.5, pos.y * (0.1 + 0.9 * share) + Math.sin(i) * 3),
            pos.z + Math.sin(angle) * distance,
          ),
          2 + 2 * kit.rnd(use.seed, i),
          GRAVEL[0],
          GRAVEL[1],
          1,
          {
            yaw: frame * 0.2 + i,
            seed: i * 0.13,
          },
        );
      }
      frame % 4 === 0 && kit.billow(kit.feet(use.f).setY(2), 1, 5, DUST[0], DUST[1], 26, 10, 0.4, 0.55);
    },
    boom(use, kit, hit, palette, pos, dir, scale) {
      const target = hit.t,
        feet = kit.feet(target);
      (kit.strikeHit(pos, [palette[1], palette[2], palette[1], palette[3]], scale * 0.9, dir, {
        h: hit,
        smoke: false,
      }),
        scar(kit, feet, (target.radius || 12) * 2.2 + 10, null, 130, {
          splat: true,
        }),
        kit.debris(pos, 14, 3.2, palette[1], palette[3], 44, {
          size: 4.2 * scale,
          up: 1.2,
          dir: dir.clone().setY(0.3).normalize(),
          spread: 1,
        }),
        kit.debris(vec3(feet.x, 2, feet.z), 8, 2, GRAVEL[0], GRAVEL[1], 50, {
          size: 2.6 * scale,
          up: 1.3,
        }),
        kit.billow(pos, 7, 8 * scale, DUST[0], DUST[1], 54, 14 * scale, 0.35, 0.8),
        kit.spawn(22, (progress) =>
          kit.wave(vec3(feet.x, 0.9, feet.z), 8 + 60 * scale * easeOut(progress), DUST[0], DUST[1], 0.85 * (1 - progress) ** 1.2, {
            add: false,
            erode: 0.15 + progress * 0.5,
          }),
        ),
        fadingPool(kit, feet, (target.radius || 12) * 2, SCORCH[0], SCORCH[1], 80, 0.6));
      for (let i = 0; i < 6; i++) {
        const angle = i * 1.047 + use.seed,
          crackEnd = vec3(feet.x + Math.cos(angle) * 46 * scale, 0.6, feet.z + Math.sin(angle) * 46 * scale);
        kit.spawn(50, (progress) =>
          kit.crack(vec3(feet.x, 0.6, feet.z), crackEnd, 2.6, SCORCH[0], SCORCH[1], 0.85 * (1 - progress * progress), {
            head: easeOut(progress * 5) * 1.2,
            erode: 0.15,
            seed: i * 0.3,
          }),
        );
      }
    },
    ground(use, kit, palette, pos, scale) {
      (kit.debris(pos, 10, 2.6, palette[1], palette[3], 44, {
        size: 3.6 * scale,
        up: 1.2,
      }),
        kit.billow(pos, 6, 8 * scale, DUST[0], DUST[1], 50, 14, 0.35, 0.8),
        fadingPool(kit, pos, 20 * scale, SCORCH[0], SCORCH[1], 70, 0.6));
    },
  }),
  // Egg Bomb: EGGSHELL, the cream pair of the egg and its broken shell; EXPLOSION_COLORS, the orange of its blast.
  EGGSHELL = [
    [238, 212, 160],
    [146, 106, 58],
  ],
  EXPLOSION_COLORS = [
    [255, 170, 70],
    [255, 214, 130],
    [255, 246, 220],
    [180, 80, 30],
  ];
// Egg Bomb's egg for one frame: a solid cream egg, taller than wide, turning slowly, with five green spots on its side toward +z and a
// faint tan bloom. palette is not used.
function drawEgg(kit, pos, size, frame, palette) {
  const quat = new THREE.Quaternion().setFromEuler(new THREE.Euler(frame * 0.3, frame * 0.1, 0.4));
  solidShape(kit, 'ball', pos, [size * 0.78, size * 1.02, size * 0.78], quat, EGGSHELL[0], EGGSHELL[1], 1);
  for (let i = 0; i < 5; i++) {
    const dir = vec3(Math.cos(i * 1.26 + frame * 0.3), 0.5 * Math.sin(i * 1.7), Math.sin(i * 1.26 + frame * 0.3)).normalize();
    dir.z < -0.3 ||
      kit.part('dot', pos.clone().addScaledVector(dir, size * 0.76), size * 0.36, [90, 160, 64], [40, 96, 30], 1, {
        add: false,
      });
  }
  kit.bloom(pos, size * 1.6, NORMAL_COLORS[0], 0.08);
}
// Egg Bomb: an egg (drawEgg) held at the hand or over the head with an orange glow and orange dots spiralling in; it flies with a thin tan
// trail and a grey smoke trail. All of the move's 2D particles are hidden. A hit is an explosion: a strike hit, a big blaze, a fiery orb
// and a dark smoke ball swelling, eggshell pieces flung out, a big smoke billow, a scorch pool, an orange ground ring, a scar, embers and
// gravel. An egg that lands on the ground explodes there on a smaller scale.
const EGG_BOMB = hurl({
    from: ['hand', 'crown'],
    colors: NORMAL_COLORS,
    r: 15,
    burst: 1.8,
    body: drawEgg,
    charge(kit, pos, size, frame, palette, use) {
      kit.bloom(pos, size * 1.7, EXPLOSION_COLORS[0], 0.14);
      for (let i = 0; i < 4; i++) {
        const share = (frame * 0.06 + i / 4) % 1,
          angle = i * 1.57 + frame * 0.1;
        kit.part(
          'dot',
          pos
            .clone()
            .add(
              vec3(Math.cos(angle) * size * 2 * (1 - share), size * 0.3 * Math.sin(angle * 2), Math.sin(angle) * size * 2 * (1 - share)),
            ),
          2.4,
          EXPLOSION_COLORS[1],
          EXPLOSION_COLORS[3],
          Math.sin(share * Math.PI),
          {
            add: true,
          },
        );
      }
    },
    wind(use, kit, palette, pos, charge) {
      (drawEgg(kit, pos, 15 * (0.3 + 0.5 * charge), kit.frame, palette), kit.bloom(pos, 18 * charge, EXPLOSION_COLORS[0], 0.12));
    },
    hideP: () => true,
    kick: 0.6,
    glow: false,
    shed: false,
    rimA: 0.2,
    relC: EXPLOSION_COLORS,
    trail(kit, pos, size, frame, palette, use) {
      (kit.trail('dE' + use.id, pos, size * 0.4, NORMAL_COLORS[1], NORMAL_COLORS[3], 12),
        kit.trail('dEs' + use.id, pos, size * 0.25, [200, 190, 170], [120, 110, 100], 16, {
          add: false,
        }));
    },
    boom(use, kit, hit, palette, pos, dir, scale) {
      const target = hit.t,
        feet = kit.feet(target),
        radius = target.radius || 12,
        weight = hitWeight(kit, hit);
      (kit.strikeHit(pos, [EXPLOSION_COLORS[3], EXPLOSION_COLORS[0], EXPLOSION_COLORS[0], [90, 36, 10]], scale * 0.95, dir, {
        h: hit,
      }),
        kit.blaze(pos, 14, 11 * scale, EXPLOSION_COLORS[0], EXPLOSION_COLORS[3], 30, 22 * scale, 0.5),
        kit.spawn(18, (progress) => {
          (kit.orb(pos, (8 + 30 * easeOut(progress)) * scale, EXPLOSION_COLORS[0], EXPLOSION_COLORS[3], 0.45 * (1 - progress) ** 1.5, {
            erode: 0.15 + progress * 0.8,
            scroll: 2.5,
            hot: 0.12,
          }),
            kit.shape(
              'ball',
              pos,
              (6 + 24 * easeOut(progress)) * scale,
              null,
              [70, 52, 40],
              [24, 18, 14],
              0.6 * (1 - progress) ** 1.2 * Math.min(1, progress * 4),
              {
                add: false,
                mode: 3,
                scroll: 1.5,
                tileU: 2,
                tileV: 1.5,
                seed: 0.4,
                hot: 0,
                erode: 0.3 + progress * 0.6,
              },
            ));
        }),
        shards(kit, pos, 18, 4.2, 44, EGGSHELL[0], EGGSHELL[1], {
          size: 3.8 * scale,
          grav: 0.16,
        }),
        kit.billow(pos, 8, 9 * scale, SMOKE[0], SMOKE[1], 70, 16 * scale, 0.7, 0.75, {
          curl: 0.9,
        }),
        fadingPool(kit, feet, radius * 2, SCORCH[0], SCORCH[1], 100, 0.7),
        kit.spawn(20, (progress) =>
          drawHoop(
            kit,
            vec3(feet.x, 1.1, feet.z),
            Y_AXIS,
            8 + 70 * scale * easeOut(progress),
            (2.6 * (1 - progress) + 0.7) * scale,
            EXPLOSION_COLORS[1],
            EXPLOSION_COLORS[0],
            [50, 20, 8],
            0.75 * (1 - progress) ** 1.3,
            {
              erode: progress * 0.5,
            },
          ),
        ),
        scar(kit, feet, radius * 2 + 6 + 8 * weight, EXPLOSION_COLORS, 110),
        kit.embers?.(pos, 10, EXPLOSION_COLORS, 80, {
          spread: 14 * scale,
        }),
        kit.debris(vec3(feet.x, 2, feet.z), 6, 2.2, GRAVEL[0], GRAVEL[1], 40, {
          size: 2.2 * scale,
          up: 1.4,
        }));
    },
    ground(use, kit, palette, pos, scale) {
      (kit.strikeHit(pos, EXPLOSION_COLORS, scale, Y_AXIS, {
        smoke: false,
      }),
        kit.blaze(pos, 10, 8 * scale, EXPLOSION_COLORS[1], EXPLOSION_COLORS[3], 24, 14 * scale, 0.6),
        shards(kit, pos, 10, 3.2, 36, EGGSHELL[0], EGGSHELL[1], {
          size: 3 * scale,
          grav: 0.16,
        }),
        kit.billow(pos, 5, 7 * scale, SMOKE[0], SMOKE[1], 46, 12, 0.6, 0.7),
        fadingPool(kit, pos, 18 * scale, SCORCH[0], SCORCH[1], 70, 0.7));
    },
  }),
  POLLEN_COLORS = [
    [255, 214, 90],
    [255, 236, 160],
    [255, 250, 220],
    [200, 140, 30],
  ];
/**
 * Pollen Puff's ball for one frame: seven yellow puffs in a cluster (one in the middle), a bloom, a light and six pollen dots drifting
 * around it. palette and phase are not used.
 */
function puffBall(kit, pos, size, frame, palette, phase) {
  for (let i = 0; i < 7; i++) {
    const angle = i * 0.9 + frame * 0.05,
      tilt = i * 1.3,
      distance = i ? size * 0.55 : 0;
    kit.puff(
      pos
        .clone()
        .add(
          vec3(Math.cos(angle) * Math.cos(tilt) * distance, Math.sin(tilt) * distance * 0.8, Math.sin(angle) * Math.cos(tilt) * distance),
        ),
      size * (i ? 0.7 : 0.95),
      POLLEN_COLORS[1],
      POLLEN_COLORS[3],
      0.95,
      0.1,
      angle,
    );
  }
  (kit.bloom(pos, size * 1.8, POLLEN_COLORS[0], 0.18), kit.light(pos, POLLEN_COLORS[1], 0.5, 70));
  for (let i = 0; i < 6; i++) {
    const angle = frame * 0.12 + i * 1.05;
    kit.part(
      'dot',
      pos.clone().add(vec3(Math.cos(angle) * size * 1.4, Math.sin(angle * 1.3 + i) * size * 0.8, Math.sin(angle) * size * 1.4)),
      1.6,
      POLLEN_COLORS[2],
      POLLEN_COLORS[0],
      0.85,
      {
        add: true,
      },
    );
  }
}
// Pollen Puff: a ball of yellow puffs (puffBall) charges with dots spiralling in, and flies with a solid yellow trail, dropping a slowly
// falling pollen dot every other frame. A hit: a strike hit, a big yellow cloud, a yellow ground ring, a yellow pool for 90 frames and, for
// 56 frames, fourteen pollen dots spreading out and twinkling. A ball that lands on the ground: a yellow cloud and a pool.
const POLLEN_PUFF = hurl({
    from: ['hand', 'mouth'],
    colors: POLLEN_COLORS,
    r: 14,
    burst: 1.5,
    shed: false,
    body: puffBall,
    charge: (kit, pos, size, frame, palette, use) => gatherDots(kit, pos, size, frame, palette, use),
    wind(use, kit, palette, pos, charge) {
      (puffBall(kit, pos, 14 * (0.25 + 0.4 * charge), kit.frame, palette, 'charge'), gatherDots(kit, pos, 8, kit.frame, palette, use));
    },
    trail(kit, pos, size, frame, palette, use) {
      if (
        (kit.trail('dP' + use.id, pos, size * 0.55, POLLEN_COLORS[0], POLLEN_COLORS[3], 14, {
          add: false,
        }),
        frame % 2 === 0)
      ) {
        const origin = pos.clone();
        kit.spawn(20, (progress, age) =>
          kit.part(
            'dot',
            origin.clone().add(vec3(0, -age * 0.15, 0)),
            1.5 * (1 - progress),
            POLLEN_COLORS[2],
            POLLEN_COLORS[0],
            1 - progress,
            {
              add: true,
            },
          ),
        );
      }
    },
    boom(use, kit, hit, palette, pos, dir, scale) {
      const target = hit.t,
        feet = kit.feet(target);
      (kit.strikeHit(pos, [POLLEN_COLORS[0], POLLEN_COLORS[1], POLLEN_COLORS[1], POLLEN_COLORS[3]], 0.8 * scale, dir, {
        h: hit,
        smoke: false,
      }),
        kit.billow(pos, 12, 11 * scale, POLLEN_COLORS[1], POLLEN_COLORS[3], 70, 26 * scale, 0.25, 0.85),
        kit.spawn(20, (progress) =>
          drawHoop(
            kit,
            vec3(feet.x, 1, feet.z),
            Y_AXIS,
            6 + 50 * scale * easeOut(progress),
            (2.2 * (1 - progress) + 0.6) * scale,
            POLLEN_COLORS[1],
            POLLEN_COLORS[0],
            POLLEN_COLORS[3],
            0.8 * (1 - progress) ** 1.3,
            {
              erode: progress * 0.5,
            },
          ),
        ),
        fadingPool(kit, feet, (target.radius || 12) * 1.6, POLLEN_COLORS[0], POLLEN_COLORS[3], 90, 0.4),
        kit.spawn(56, (progress, age, seed) => {
          for (let i = 0; i < 14; i++) {
            const angle = kit.rnd(seed, i) * TAU,
              distance = (6 + 28 * easeOut(progress)) * scale * (0.4 + 0.6 * kit.rnd(seed, i + 9));
            kit.part(
              'dot',
              pos
                .clone()
                .add(
                  vec3(
                    Math.cos(angle) * distance,
                    kit.srnd(seed, i + 19) * distance * 0.5 + age * 0.05 - progress * progress * 10,
                    Math.sin(angle) * distance,
                  ),
                ),
              1.7,
              POLLEN_COLORS[2],
              POLLEN_COLORS[0],
              (1 - progress) * (0.6 + 0.4 * Math.sin(age * 0.5 + i)),
              {
                add: true,
              },
            );
          }
        }));
    },
    ground(use, kit, palette, pos, scale) {
      (kit.billow(pos, 7, 6 * scale, POLLEN_COLORS[1], POLLEN_COLORS[3], 44, 14, 0.25, 0.8),
        fadingPool(kit, pos, 12 * scale, POLLEN_COLORS[0], POLLEN_COLORS[3], 50, 0.35));
    },
  }),
  // Tri Attack: the fire, ice and electric palettes of its three corners.
  TRI_COLORS = [paletteOf('fire'), paletteOf('ice'), paletteOf('electric')];
/**
 * Tri Attack's triangle for one frame: three orbs (fire, ice and electric) at the corners of a triangle 1.25 × size around pos, square to
 * the aim and spinning, joined by solid and glowing tubes, each side changing colour halfway from one corner's colour to the next; a white
 * light; in flight a trail from each corner. palette and heading are not used.
 */
function drawTriAttack(kit, pos, size, frame, palette, phase, use, heading) {
  const quat = roll(show(aim(kit, use)), frame * 0.22),
    corners = [0, 1, 2].map((i) =>
      pos.clone().add(
        vec3(Math.cos((i * TAU) / 3 + Math.PI / 2), Math.sin((i * TAU) / 3 + Math.PI / 2), 0)
          .applyQuaternion(quat)
          .multiplyScalar(size * 1.25),
      ),
    );
  for (let i = 0; i < 3; i++) {
    const corner = corners[i],
      nextCorner = corners[(i + 1) % 3],
      colors = TRI_COLORS[i],
      nextColors = TRI_COLORS[(i + 1) % 3],
      mid = corner.clone().lerp(nextCorner, 0.5);
    (solidTube(kit, corner, mid, size * 0.17, colors[0], colors[3], 1),
      solidTube(kit, mid, nextCorner, size * 0.17, nextColors[0], nextColors[3], 1),
      kit.tube(corner, mid, size * 0.24, colors[0], colors[3], 0.5, {
        scroll: 4,
        hot: 0.05,
      }),
      kit.tube(mid, nextCorner, size * 0.24, nextColors[0], nextColors[3], 0.5, {
        scroll: 4,
        hot: 0.05,
      }));
  }
  for (let i = 0; i < 3; i++) {
    const colors = TRI_COLORS[i];
    (kit.orb(corners[i], size * 0.42, colors[0], colors[3], 1, {
      add: false,
      hot: 0,
      scroll: 2,
    }),
      kit.shell(corners[i], size * 0.55, colors[1], colors[0], 0.5, {
        scroll: 2,
        erode: 0.3,
      }),
      kit.bloom(corners[i], size * 0.9, colors[0], 0.14));
  }
  if ((kit.light(pos, WHITE, 0.6, 80), phase === 'fly'))
    for (let i = 0; i < 3; i++)
      kit.trail('dT' + use.id + '_' + (use.data.nb || 0) + i, corners[i], size * 0.22, TRI_COLORS[i][1], TRI_COLORS[i][0], 12);
}
// Tri Attack: a spinning triangle of fire, ice and electric orbs (drawTriAttack) from the face, with no trail and no gather once its 2D
// projectile shows (a gather only before). A hit: a strike hit, then the triangle bursts square to the throw: a blaze at its top (fire)
// corner, ice shards at the lower left one and bolts every other frame at the lower right one, its sides spreading out and fading over 22
// frames, a camera shake and three ground waves (fire, ice, electric) 3 frames apart. A new burn gets burnFlames; paralysis, three white
// bolts from its body every third frame for 40 frames; a freeze, seven ice spires round its feet and an ice shell over its body for 70
// frames.
const TRI_ATTACK = hurl({
    from: ['face'],
    status: ['brn', 'par', 'frz'],
    took(use, kit, target) {
      const status = target.status;
      if (status === 'brn') burnFlames(kit, target, 60);
      else if (status === 'par')
        kit.spawn(40, (progress, age) => {
          if (age % 3) return;
          const body = kit.body(target);
          for (let i = 0; i < 3; i++) {
            const angle = kit.rnd(use.seed + age, i) * TAU,
              tip = body.clone().add(vec3(Math.cos(angle) * 18, kit.srnd(use.seed + age, i + 4) * 14, Math.sin(angle) * 18));
            zig(kit, body, tip, 0.9, WHITE, TRI_COLORS[2][0], use.seed + age + i, 5, 4, 1 - progress);
          }
        });
      else {
        const feet = kit.feet(target);
        kit.spawn(70, (progress, age) => {
          const grow = easeOut(age / 5) * (progress > 0.7 ? 1 - (progress - 0.7) / 0.3 : 1),
            height = kit.H(target);
          for (let i = 0; i < 7; i++) {
            const angle = i * 0.9,
              distance = (target.radius || 12) * 1.05;
            kit.spire(
              vec3(feet.x + Math.cos(angle) * distance, 0, feet.z + Math.sin(angle) * distance),
              vec3(Math.cos(angle) * 0.3, 1, Math.sin(angle) * 0.3).normalize(),
              7,
              (18 + 10 * (i % 3)) * grow * Math.max(1, height / 40),
              TRI_COLORS[1][0],
              TRI_COLORS[1][3],
              1,
            );
          }
          kit.shape(
            'ball',
            kit.body(target),
            [(target.radius || 12) * 1.3 * grow, height * 0.62 * grow, (target.radius || 12) * 1.3 * grow],
            null,
            TRI_COLORS[1][1],
            TRI_COLORS[1][3],
            0.4 * grow,
            {
              add: false,
              mode: 3,
              scroll: 0.3,
              tileU: 2,
              tileV: 1.5,
              seed: 0.6,
              hot: 0,
              erode: 0.15,
            },
          );
        });
      }
    },
    colors: NORMAL_COLORS,
    r: 13.5,
    burst: 1.5,
    kick: 0.35,
    rimA: 0.2,
    shed: false,
    body: drawTriAttack,
    charge: () => {},
    trail: () => {},
    boom(use, kit, hit, palette, pos, dir, scale) {
      const target = hit.t,
        faceQuat = show(dir);
      kit.strikeHit(pos, NORMAL_COLORS, 0.6 * scale, dir, {
        h: hit,
        smoke: false,
        ring: false,
      });
      const corners = [0, 1, 2].map((i) =>
        pos.clone().add(
          vec3(Math.cos((i * TAU) / 3 + Math.PI / 2), Math.sin((i * TAU) / 3 + Math.PI / 2), 0)
            .applyQuaternion(faceQuat)
            .multiplyScalar(12 * scale),
        ),
      );
      (kit.blaze(corners[0], 6, 6 * scale, TRI_COLORS[0][1], TRI_COLORS[0][3], 22, 8 * scale, 0.5),
        shards(kit, corners[1], 10, 3, 34, TRI_COLORS[1][1], TRI_COLORS[1][3], {
          size: 3.4 * scale,
        }),
        kit.spawn(14, (progress, age) => {
          if (!(age % 2))
            for (let i = 0; i < 3; i++) {
              const angle = kit.rnd(use.seed + age, i) * TAU,
                tip = corners[2]
                  .clone()
                  .add(vec3(Math.cos(angle) * 22 * scale, kit.srnd(use.seed + age, i + 5) * 18 * scale, Math.sin(angle) * 22 * scale));
              zig(
                kit,
                corners[2],
                tip,
                1.2 * (1 - progress * 0.6),
                TRI_COLORS[2][0],
                TRI_COLORS[2][3],
                use.seed + age * 3 + i,
                5,
                4,
                1 - progress,
              );
            }
        }),
        kit.spawn(22, (progress) => {
          const spread = 1 + 0.6 * easeOut(progress),
            centre = pos;
          for (let i = 0; i < 3; i++) {
            const from = centre.clone().lerp(corners[i], spread),
              to = centre.clone().lerp(corners[(i + 1) % 3], spread);
            (solidTube(kit, from, to, 1.6 * (1 - progress), TRI_COLORS[i][0], TRI_COLORS[i][3], 1 - progress),
              kit.tube(from, to, 2.6 * (1 - progress), TRI_COLORS[i][0], TRI_COLORS[i][3], 0.6 * (1 - progress), {
                scroll: 4,
                hot: 0.1,
              }));
          }
        }),
        shake(kit, 0.25 + 0.2 * hitWeight(kit, hit), pos));
      for (let i = 0; i < 3; i++)
        after(kit, i * 3, () =>
          kit.spawn(16, (progress) =>
            kit.wave(
              kit.feet(target).setY(0.9 + i * 0.1),
              6 + (30 + 8 * i) * scale * easeOut(progress),
              TRI_COLORS[i][1],
              TRI_COLORS[i][0],
              0.7 * (1 - progress) ** 1.3,
              {
                erode: progress * 0.5,
              },
            ),
          ),
        );
    },
  }),
  // Spit Up: orange-brown.
  SPIT_UP_COLORS = [
    [214, 136, 56],
    [236, 176, 104],
    [246, 208, 160],
    [120, 66, 22],
  ],
  // Spit Up: an orange-brown sludge ball with a shell from the mouth, charged with dots spiralling in. Until its 2D projectile shows, the
  // user holds one small ball per stockpile (read from the 2D board's 'STOCKPILE n' texts near it, at most 3), side by side and bobbing. A
  // hit: a blast, drops thrown back, a ground ring, a pool and a camera shake, all bigger with more stockpiles.
  SPIT_UP = hurl({
    from: ['mouth'],
    colors: SPIT_UP_COLORS,
    r: 12.5,
    burst: 1.6,
    kick: 0.3,
    glow: false,
    charge: (kit, pos, size, frame, palette, use) => gatherDots(kit, pos, size, frame, palette, use),
    body(kit, pos, size, frame, palette, phase, use) {
      (sludgeBall(kit, pos, size, frame, palette, phase, use),
        kit.shell(pos, size * 1.25, palette[0], palette[3], 0.3, {
          erode: 0.35,
          scroll: 1,
          hot: 0,
        }),
        kit.bloom(pos, size * 1.6, palette[0], 0.08));
    },
    trail(kit, pos, size, frame, palette, use) {
      kit.trail('dS' + use.id, pos, size * 0.6, palette[1], palette[3], 14);
    },
    wind(use, kit, palette, pos, charge) {
      const data = use.data,
        user = use.f,
        frame = kit.frame;
      // data.n: the most stockpiles a 'STOCKPILE n' text within 90 px of the user has shown (up to 3).
      for (const text of kit.b?.texts || []) {
        const match = /^STOCKPILE (\d)/.exec(text.str || '');
        match && Math.hypot(text.x - user.x, text.y - user.y) < 90 && +match[1] > (data.n || 0) && (data.n = Math.min(3, +match[1]));
      }
      const count = Math.max(1, data.n || 0),
        side = perp(aim(kit, use));
      for (let i = 0; i < count; i++)
        sludgeBall(
          kit,
          pos
            .clone()
            .addScaledVector(side, (i - (count - 1) / 2) * 13)
            .add(vec3(0, Math.sin(frame * 0.3 + i * 2) * 2 + (i === 1 ? 6 : 0), 0)),
          3.5 + 3.5 * charge,
          frame + i * 9,
          palette,
          'charge',
          use,
        );
    },
    boom(use, kit, hit, palette, pos, dir, scale) {
      const feet = kit.feet(hit.t),
        count = Math.max(1, use.data.n || 1);
      (blast(use, kit, hit, [palette[3], palette[0], palette[0], [70, 36, 10]], pos, dir, scale * (0.8 + 0.12 * count)),
        splashDrops(kit, pos, 12 + 4 * count, 3, 34, palette[0], palette[3], {
          size: 3 * scale,
          dir: dir.clone().negate(),
        }),
        kit.spawn(20, (progress) =>
          drawHoop(
            kit,
            vec3(feet.x, 1, feet.z),
            Y_AXIS,
            6 + (36 + 10 * count) * scale * easeOut(progress),
            (2.2 * (1 - progress) + 0.6) * scale,
            palette[1],
            palette[0],
            palette[3],
            0.8 * (1 - progress) ** 1.3,
            {
              erode: progress * 0.5,
            },
          ),
        ),
        fadingPool(kit, feet, (hit.t.radius || 12) * 1.6, palette[0], palette[3], 80, 0.5),
        shake(kit, 0.15 + 0.1 * count, pos));
    },
  }),
  // Dragon Rage: the kit's dragon palette (its shell and flames) and DRAGON_RAGE_COLORS, purple and orange.
  DRAGON_COLORS = paletteOf('dragon'),
  DRAGON_RAGE_COLORS = [
    [150, 90, 255],
    [255, 150, 90],
    [255, 196, 150],
    [70, 26, 170],
  ],
  // Dragon Rage: an orange and purple fire ball (fireBall, in a dragon shell) from the mouth, with fireTrail. While the 2D move shows a
  // beam, a stream of fire (beamDraw) runs from the mouth to the beam's end: a dark purple outer tube, a solid tube and a hot core, flame
  // licks running along it, a bloom and a flare at the mouth and a blaze at the end every other frame. Beam hits are strike hits on the
  // body, and the first also leaves dragonFlames for 70 frames and a camera shake; a ball hit is a blast and dragonFlames for 40 frames.
  // All 2D particles are hidden. beamStyle is not used, since beamDraw draws the beam.
  DRAGON_RAGE = hurl({
    from: ['mouth'],
    colors: DRAGON_RAGE_COLORS,
    r: 10,
    burst: 1.6,
    beam: 8.5,
    beamStyle: 'fire',
    kick: 0.3,
    hideP: () => true,
    body(kit, pos, size, frame, palette, phase, use, heading) {
      (fireBall(kit, pos, size, frame, [palette[1], [255, 196, 140], palette[2], palette[0]], phase, use, heading),
        kit.shell(pos, size * 1.4, DRAGON_COLORS[1], DRAGON_COLORS[0], 0.5, {
          erode: 0.3,
          scroll: 1.5,
        }));
    },
    trail: fireTrail,
    beamDraw(kit, from, to, width, frame, palette, use) {
      const dir = to.clone().sub(from),
        length = dir.length();
      if (length < 2) return;
      dir.multiplyScalar(1 / length);
      const flicker = 0.9 + 0.1 * Math.sin(frame * 1.7);
      (kit.tube(from, to, width * 1.05 * flicker, DRAGON_COLORS[3], [30, 10, 70], 0.5, {
        add: false,
        scroll: 2,
        tileU: length / 40,
        erode: 0.4,
        seed: 0.5,
        hot: 0,
      }),
        kit.tube(from, to, width * 0.75 * flicker, palette[0], palette[3], 0.85, {
          add: false,
          scroll: 3,
          tileU: length / 36,
          erode: 0.3,
          seed: 0.2,
          hot: 0,
        }),
        kit.tube(from, to, width * 0.26 * flicker, palette[1], [200, 70, 30], 0.35, {
          scroll: 4.5,
          tileU: length / 30,
          erode: 0.35,
          seed: 0.8,
          hot: 0,
        }));
      for (let i = 0, count = Math.ceil(length / 22); i < count; i++) {
        const along = (i * 22 + frame * 6) % length,
          point = from.clone().addScaledVector(dir, along),
          share = along / length;
        kit.lick(
          point,
          width * 1.1,
          width * (1.6 + 0.6 * Math.sin(frame * 0.7 + i)),
          i % 2 ? palette[1] : palette[0],
          palette[3],
          0.5 * Math.min(1, share * 6) * Math.min(1, (1 - share) * 6),
          0.25,
          Math.atan2(-dir.x, dir.y) * 0.4,
        );
      }
      (kit.bloom(from, width * 1.8, palette[0], 0.2),
        kit.flare(from, width * 1.8 * flicker, palette[1], palette[0], 0.5, frame * 0.11),
        frame % 2 === 0 && kit.blaze(to, 3, width * 1.4, palette[0], palette[3], 16, width * 1.5, 0.4),
        kit.light(to, palette[1], 0.8, 90));
    },
    beamHit(use, kit, hit, palette) {
      (dragonFlames(kit, hit, palette, 70), shake(kit, 0.3, kit.body(hit.t)));
    },
    boom(use, kit, hit, palette, pos, dir, scale) {
      (blast(use, kit, hit, [palette[1], [255, 196, 140], palette[2], palette[0]], pos, dir, scale), dragonFlames(kit, hit, palette, 40));
    },
  });
/**
 * Flames around the hit target's feet for life frames: eight licks in a ring 1.3 × its radius, by turns in the dragon palette's light and
 * in palette's light, their heights changing every 4 frames; they fade in over 4 frames and out over the last 30%.
 */
function dragonFlames(kit, hit, palette, life) {
  const feet = kit.feet(hit.t);
  kit.spawn(life, (progress, age, seed) => {
    const fade = progress > 0.7 ? 1 - (progress - 0.7) / 0.3 : Math.min(1, age / 4);
    for (let i = 0; i < 8; i++) {
      const angle = i * 0.785 + age * 0.03,
        flameHeight = 12 + 8 * kit.rnd(seed + (age >> 2), i);
      kit.lick(
        vec3(
          feet.x + Math.cos(angle) * (hit.t.radius || 12) * 1.3,
          flameHeight * 0.45,
          feet.z + Math.sin(angle) * (hit.t.radius || 12) * 1.3,
        ),
        8,
        flameHeight,
        i % 2 ? DRAGON_COLORS[1] : palette[1],
        DRAGON_COLORS[3],
        0.7 * fade,
        0.25,
        0,
      );
    }
  });
}
// Sonic Boom: pale blue.
const SONIC_BOOM_COLORS = [
    [96, 140, 226],
    [160, 196, 246],
    [220, 236, 255],
    [40, 66, 150],
  ],
  // Sonic Boom: a ring of air (from a wing, the hand or the mouth) that grows at the held point while it charges, then flies as a ring
  // square to its path, with a smaller hot ring and a level slash behind it; every other frame it leaves a ring that widens and fades. A
  // hit: a strike hit, three rings pushing on through the target 3 frames apart, a dust ground wave, dust drifting along the throw and a
  // camera shake.
  SONIC_BOOM = hurl({
    from: ['wing', 'hand', 'mouth'],
    colors: SONIC_BOOM_COLORS,
    r: 15,
    burst: 1.3,
    rimA: 0,
    shed: false,
    charge: () => {},
    wind(use, kit, palette, pos, charge) {
      drawRing(kit, pos, aim(kit, use), 4 + 8 * charge, palette[1], palette[0], 0.7 * charge, {
        scroll: 3,
        erode: 0.2,
      });
    },
    body(kit, pos, size, frame, palette, phase, use, heading) {
      const dir = phase === 'fly' ? heading : aim(kit, use);
      (drawHoop(kit, pos, dir, size, size * 0.2, palette[1], palette[0], palette[3], 0.8, {
        scroll: 3,
        erode: 0.2,
      }),
        drawRing(kit, pos.clone().addScaledVector(dir, -size * 0.3), dir, size * 0.8, palette[2], palette[3], 0.5, {
          scroll: 2,
          erode: 0.35,
        }));
      const quat = bankedQuat(dir, 0);
      (kit.slash(pos.clone().addScaledVector(dir, -size * 0.7), quat, size * 0.9, palette[2], palette[0], 0.6, {
        hot: 0.3,
        scroll: 3,
      }),
        kit.bloom(pos, size * 1.2, palette[0], 0.12));
    },
    trail(kit, pos, size, frame, palette, use, heading) {
      if (frame % 2 === 0) {
        const origin = pos.clone(),
          axis = heading.clone();
        kit.spawn(14, (progress) =>
          drawRing(kit, origin, axis, size * (0.7 + 0.8 * progress), palette[1], palette[3], 0.55 * (1 - progress), {
            erode: 0.3 + progress * 0.5,
          }),
        );
      }
      kit.trail('dSB' + use.id, pos, size * 0.3, palette[1], palette[0], 10);
    },
    boom(use, kit, hit, palette, pos, dir, scale) {
      const feet = kit.feet(hit.t);
      kit.strikeHit(pos, [palette[0], palette[1], palette[1], palette[3]], scale, dir, {
        h: hit,
      });
      for (let i = 0; i < 3; i++)
        after(kit, i * 3, () =>
          kit.spawn(16, (progress) =>
            drawHoop(
              kit,
              pos.clone().addScaledVector(dir, 6 * i),
              dir,
              (6 + (26 + 8 * i) * easeOut(progress)) * scale,
              (2 * (1 - progress) + 0.5) * scale,
              palette[1],
              palette[0],
              palette[3],
              0.8 * (1 - progress) ** 1.3,
              {
                erode: 0.2 + progress * 0.6,
              },
            ),
          ),
        );
      (kit.spawn(22, (progress) =>
        kit.wave(vec3(feet.x, 0.9, feet.z), 8 + 50 * scale * easeOut(progress), DUST[0], DUST[1], 0.8 * (1 - progress) ** 1.3, {
          add: false,
          erode: 0.15 + progress * 0.5,
        }),
      ),
        kit.billow(vec3(feet.x, 3, feet.z), 5, 6 * scale, DUST[0], DUST[1], 44, 12, 0.3, 0.6, {
          drift: dir.clone().setY(0).multiplyScalar(0.6),
        }),
        shake(kit, 0.25 + 0.2 * hitWeight(kit, hit), pos));
    },
  });
/**
 * Finds the move's 2D projectiles among use.blobs (the def needs track) and returns them as shots { p: 3D point, x, y: board point, big:
 * long side, s: state, id }. A blob counts when its long side is opts.min (4) to opts.max (100) and its short side at least opts.round
 * (0.2) of it, once it has moved more than opts.moved (10) px from where it was first seen and is more than the user's radius + 10 px from
 * the user's body; a blob within opts.merge (9) px of a shot already taken is skipped. With opts.split, a blob more than 1.6 times as long
 * as it is wide is cut into two halves, each a shot of its own (halfOf). With opts.front, a long blob (twice as long as wide) is placed at
 * its end nearer the target.
 * Each shot keeps its state in data.seenV across frames: an id (data.nid, shared with trackParticles), its 3D point eased toward the blob's
 * (0.75 a frame) and a smoothed heading s.d. state.at is set but not read.
 */
function trackBlobs(use, kit, opts = {}) {
  const data = use.data,
    user = use.f,
    seen = (data.seenV ||= new Map()),
    shots = [],
    userX = user.x,
    userY = user.y - (user.z || 0) - (user.bodyH || 30) * 0.5,
    halves = (data.halves ||= new WeakMap()),
    // A stand-in blob for half (0 or 1) of blob, cut across its long side; its key v is one of two objects kept for blob.v in data.halves,
    // so each half keeps its own state.
    halfOf = (blob, half) => {
      let keys = halves.get(blob.v);
      keys || halves.set(blob.v, (keys = [{}, {}]));
      const wide = blob.w >= blob.h,
        width = wide ? blob.w / 2 : blob.w,
        height = wide ? blob.h : blob.h / 2,
        left = wide ? blob.x0 + half * width : blob.x0,
        top = wide ? blob.y0 : blob.y0 + half * height;
      return {
        v: keys[half],
        x0: left,
        y0: top,
        x1: left + width,
        y1: top + height,
        w: width,
        h: height,
        cx: left + width / 2,
        cy: top + height / 2,
      };
    },
    blobs = opts.split
      ? use.blobs.flatMap((blob) =>
          Math.max(blob.w, blob.h) > Math.min(blob.w, blob.h) * 1.6 ? [halfOf(blob, 0), halfOf(blob, 1)] : [blob],
        )
      : use.blobs;
  for (const blob of blobs) {
    const longSide = Math.max(blob.w, blob.h),
      shortSide = Math.min(blob.w, blob.h);
    if (longSide < (opts.min ?? 4) || longSide > (opts.max ?? 100) || shortSide / longSide < (opts.round ?? 0.2)) continue;
    let state = seen.get(blob.v);
    if (
      (state ||
        seen.set(
          blob.v,
          (state = {
            x0: blob.cx,
            y0: blob.cy,
            moved: 0,
            id: (data.nid = (data.nid || 0) + 1),
          }),
        ),
      (state.moved = Math.max(state.moved, Math.hypot(blob.cx - state.x0, blob.cy - state.y0))),
      !(state.moved > (opts.moved ?? 10) && Math.hypot(blob.cx - userX, blob.cy - userY) > (user.radius || 12) + 10) ||
        shots.some((shot) => Math.hypot(shot.x - blob.cx, shot.y - blob.cy) < (opts.merge ?? 9)))
    )
      continue;
    let x = blob.cx,
      y = blob.cy;
    if (opts.front && longSide > shortSide * 2) {
      const targetX = use.t.x,
        targetY = use.t.y - (use.t.z || 0) - (use.t.bodyH || 30) * 0.5;
      blob.w >= blob.h
        ? (x = Math.abs(blob.x0 - targetX) < Math.abs(blob.x1 - targetX) ? blob.x0 + shortSide / 2 : blob.x1 - shortSide / 2)
        : (y = Math.abs(blob.y0 - targetY) < Math.abs(blob.y1 - targetY) ? blob.y0 + shortSide / 2 : blob.y1 - shortSide / 2);
    }
    const point = kit.lift(x, y),
      prevPos = state.pos ? state.pos.clone() : null;
    if (((state.pos = prevPos ? prevPos.clone().lerp(point, 0.75) : point), prevPos)) {
      const step = state.pos.clone().sub(prevPos);
      // The heading only follows steps longer than 0.5, eased 0.45 of the way toward each.
      step.length() > 0.5 && (state.d = (state.d ? state.d.lerp(step.normalize(), 0.45) : step.normalize()).normalize());
    }
    ((state.at = kit.frame),
      shots.push({
        p: state.pos,
        x: x,
        y: y,
        big: longSide,
        s: state,
        id: state.id,
      }));
  }
  return shots;
}
/**
 * The fallback when trackBlobs finds no shot: the move's fast 2D particles (speed opts.speed, 2.2, or more; not rings) that are more than
 * the user's radius + 14 px from the user's body and are heading toward the target, skipping one within opts.merge (12) px of a shot
 * already taken, up to opts.maxP (6). Each particle keeps an id 'p' + number in data.pid; s.d is its board velocity laid flat and made
 * unit.
 */
function trackParticles(use, kit, opts = {}) {
  const data = use.data,
    user = use.f,
    target = use.t,
    ids = (data.pid ||= new WeakMap()),
    shots = [],
    userX = user.x,
    userY = user.y - (user.z || 0) - (user.bodyH || 30) * 0.5,
    targetX = target.x,
    targetY = target.y - (target.z || 0) - (target.bodyH || 30) * 0.5;
  for (const particle of use.parts) {
    const vx = particle.vx || 0,
      vy = particle.vy || 0;
    if (Math.hypot(vx, vy) < (opts.speed ?? 2.2) || particle.shape === 'ring') continue;
    const x = particle.x,
      y = particle.y - (particle.z || 0);
    if (
      Math.hypot(x - userX, y - userY) < (user.radius || 12) + 14 ||
      (targetX - x) * vx + (targetY - y) * vy <= 0 ||
      shots.some((shot) => Math.hypot(shot.x - x, shot.y - y) < (opts.merge ?? 12))
    )
      continue;
    let id = ids.get(particle);
    if (
      (id || ids.set(particle, (id = 'p' + (data.nid = (data.nid || 0) + 1))),
      shots.push({
        p: kit.lift(x, y),
        x: x,
        y: y,
        s: {
          d: vec3(vx, 0, vy).normalize(),
        },
        id: id,
      }),
      shots.length >= (opts.maxP ?? 6))
    )
      break;
  }
  return shots;
}
/**
 * The default landing of a volley shot at pos: a flare and a light for 7 frames, a shell growing for 11 frames, sparks thrown back against
 * dir, and on even hits a ground wave under it for 16 frames. scale is capped at 1.3.
 */
function pop(use, kit, hit, palette, pos, dir, scale) {
  const origin = pos.clone(),
    rotation = kit.rnd(use.seed, hit.n) * 3,
    back = dir.clone().negate();
  if (
    ((scale = Math.min(1.3, scale)),
    kit.spawn(7, (progress) => {
      (kit.flare(origin, 11 * scale * (0.6 + 0.6 * easeOut(progress)), palette[1], palette[0], 0.75 * (1 - progress * progress), rotation),
        kit.light(origin, palette[1], 0.6 * (1 - progress), 60));
    }),
    kit.spawn(11, (progress) =>
      kit.shell(origin, (3 + 11 * easeOut(progress)) * scale, palette[1], palette[0], 0.55 * (1 - progress) ** 1.5, {
        erode: 0.25 + progress * 0.6,
        scroll: 1.5,
        hot: 0.15,
      }),
    ),
    kit.sparks(origin, 6, 2.8, palette[2], palette[1], 14, {
      dir: back,
      spread: 1,
      len: 5,
      w: 1.4,
    }),
    hit.n % 2 === 0)
  ) {
    const groundPos = vec3(origin.x, 0.8, origin.z);
    kit.spawn(16, (progress) =>
      kit.wave(groundPos, 5 + 24 * scale * easeOut(progress), palette[1], palette[0], 0.6 * (1 - progress) ** 1.3, {
        erode: progress * 0.5,
        hot: 0.3,
      }),
    );
  }
}
/**
 * Builds a move def for many small shots. Its 2D lights and particles are hidden (opts.hideP picks the particles), and track is on.
 * Each frame, each 2D projectile found (trackBlobs with opts.fly, else trackParticles; none when opts.fly is false) is drawn by
 * opts.draw(kit, pos, dir, size, palette, frame, id, alpha, stuck), easing out of a part of the user (opts.src) over opts.lf (9) frames,
 * with a trail (opts.tw, 0.55, × size wide and opts.tl, 9, long; solid with opts.tsolid; none when opts.tw is 0), opts.cluster smaller
 * copies following it, a glow pool (opts.glowF) and opts.trail2. Size is opts.r (4) × opts.size(use, hit); with opts.bigR a shot grows
 * with its blob, up to opts.bigMax (36). While the move is live and no shot has flown for 6 frames, opts.ammo draws what the user holds.
 * opts.watch runs first each frame.
 * A hit lands (opts.land, else pop) at a seeded spot on the target's body; when no shot flew in the last 10 frames, a shot first flies
 * there from the user in 5 frames. With opts.stick, opts.stickN (1) shots stay stuck in the target for opts.stick frames (4 more for each
 * extra one), wobbling for 12 frames and fading over the last quarter. A miss (at most one in 6 frames) sends a shot down beside the
 * target, by turns on either side, to a small burst, dust, gravel and a scorch mark.
 * opts also: colors or type (paletteFor), start(use, kit), from(use, kit, hit, dir) (where a shot starts when it has to fly in or miss).
 */
const volley = (opts = {}) => ({
    track: true,
    hideLights: () => true,
    hideParticles: opts.hideP || (() => true),
    start(use, kit) {
      // The target's status at the start, for hasNewStatus (as in hurl).
      ((use.data.s0 = use.t.status ?? null), opts.start?.(use, kit));
    },
    frame(use, kit) {
      const data = use.data,
        palette = paletteFor(opts, use),
        user = use.f,
        frame = kit.frame,
        dir = aim(kit, use),
        size = (opts.r || 4) * (opts.size ? opts.size(use, null) : 1);
      if (opts.watch)
        try {
          opts.watch(use, kit, palette, dir);
        } catch (error) {
          console.warn('[3d move] watch', error);
        }
      let shots = opts.fly === false ? [] : trackBlobs(use, kit, opts.fly);
      !shots.length && opts.fly !== false && (shots = trackParticles(use, kit, opts));
      for (const shot of shots) {
        shot.p = launchFromPart(
          use,
          kit,
          'dV' + shot.id,
          shot.p,
          opts.src ? sourcePart(kit, user, opts.src, idNumber(shot.id)) : null,
          opts.lf ?? 9,
        );
        const heading = shot.s.d || dir,
          shotSize = opts.bigR && shot.big ? Math.max(size, Math.min(opts.bigMax || 36, shot.big * opts.bigR)) : size;
        if (
          (opts.draw(kit, shot.p, heading, shotSize, palette, frame, shot.id, 1),
          opts.tw !== 0 &&
            (opts.tsolid
              ? kit.trail('dV' + use.id + '_' + shot.id, shot.p, shotSize * (opts.tw ?? 0.55), palette[0], palette[3], opts.tl ?? 9, {
                  add: false,
                })
              : kit.trail('dV' + use.id + '_' + shot.id, shot.p, shotSize * (opts.tw ?? 0.55), palette[1], palette[0], opts.tl ?? 9)),
          opts.cluster)
        ) {
          const side = perp(heading).normalize(),
            up = vec3().crossVectors(side, heading).normalize();
          for (let j = 0; j < opts.cluster; j++) {
            const angle = j * 2.4 + (String(shot.id).length + j) * 0.7,
              distance = shotSize * (1.6 + 0.6 * (j % 2)),
              point = shot.p
                .clone()
                .addScaledVector(side, Math.cos(angle) * distance)
                .addScaledVector(up, Math.sin(angle) * distance * 0.8)
                .addScaledVector(heading, -shotSize * (0.8 + 0.9 * j));
            opts.draw(kit, point, heading, shotSize * 0.8, palette, frame, shot.id + '' + j, 0.95);
          }
        }
        (opts.glowF && kit.glowPool?.(shot.p, shotSize * 2.2, palette[0], opts.glowF),
          opts.trail2 && opts.trail2(kit, shot.p, shotSize, use, shot.id),
          (data.sawFly = frame),
          (data.lastFly = {
            p: shot.p.clone(),
            d: heading.clone(),
          }),
          (data.flew = true));
      }
      // data.flew, set above, is not read.
      !shots.length && use.live && !(frame - (data.sawFly ?? -99) < 6) && opts.ammo && opts.ammo(use, kit, palette, dir, frame);
    },
    hit(use, kit, hit) {
      const data = use.data,
        palette = paletteFor(opts, use),
        user = use.f,
        target = hit.t,
        dir = aim(kit, {
          f: user,
          t: target,
        }),
        scale = sizeOf(kit, target),
        seed = use.seed + hit.n * 37,
        frame = kit.frame,
        radius = target.radius || 12,
        size = (opts.r || 4) * (opts.size ? opts.size(use, hit) : 1) * Math.min(1.4, scale),
        // Where on the body this hit lands: seeded around the body's centre, pulled back toward the user.
        offset = vec3(
          kit.srnd(seed, 1) * radius * 0.45,
          kit.srnd(seed, 2) * kit.H(target) * 0.22,
          kit.srnd(seed, 3) * radius * 0.45,
        ).addScaledVector(dir, -radius * 0.6),
        spot = () => kit.body(target).add(offset),
        recent = frame - (data.sawFly ?? -99) < 10,
        from = opts.from
          ? opts.from(use, kit, hit, dir)
          : (opts.src ? partPoint(kit, user, sourcePart(kit, user, opts.src, hit.n)).addScaledVector(dir, 3) : kit.front(user, 1.3)).add(
              vec3(kit.srnd(seed, 4) * 2, kit.srnd(seed, 5) * 2, kit.srnd(seed, 6) * 2),
            ),
        heading = recent && data.lastFly ? data.lastFly.d.clone() : spot().sub(from).normalize(),
        land = () => {
          const point = spot();
          try {
            (opts.land || pop)(use, kit, hit, palette, point, heading, scale);
          } catch (error) {
            console.warn('[3d move] land', error);
          }
          if (opts.stick)
            for (let i = 0; i < (opts.stickN || 1); i++) {
              const key = 'st' + hit.n + '_' + i,
                stuckOffset = i
                  ? vec3(
                      kit.srnd(seed, 11 + i) * radius * 0.6,
                      kit.srnd(seed, 13 + i) * kit.H(target) * 0.3,
                      kit.srnd(seed, 17 + i) * radius * 0.6,
                    )
                  : vec3(),
                stuckDir = i
                  ? heading
                      .clone()
                      .add(vec3(kit.srnd(seed, 19 + i) * 0.35, kit.srnd(seed, 23 + i) * 0.3, kit.srnd(seed, 29 + i) * 0.35))
                      .normalize()
                  : heading;
              kit.spawn(opts.stick + i * 4, (progress, age) => {
                const fade = progress > 0.75 ? 1 - (progress - 0.75) / 0.25 : 1,
                  wobble = age < 12 ? Math.sin(age * 1.6) * 0.18 * (1 - age / 12) : 0;
                // The 9th argument (true) tells the draw function the shot is stuck.
                opts.draw(
                  kit,
                  spot()
                    .add(stuckOffset)
                    .addScaledVector(stuckDir, -size * 0.4),
                  stuckDir
                    .clone()
                    .add(vec3(0, wobble, 0))
                    .normalize(),
                  size * (i ? 0.85 : 1),
                  palette,
                  kit.frame,
                  key,
                  fade,
                  true,
                );
              });
            }
        };
      if (recent) land();
      else {
        const key = 'f' + hit.n;
        kit.spawn(6, (progress, age) => {
          if (age < 5) {
            const point = from.clone().lerp(spot(), age / 5);
            (opts.draw(kit, point, heading, size, palette, kit.frame, key, 1),
              kit.trail('dVf' + use.id + '_' + hit.n, point, size * (opts.tw ?? 0.55), palette[1], palette[0], opts.tl ?? 9));
          } else age === 5 && land();
        });
      }
    },
    miss(use, kit, hit) {
      const data = use.data,
        palette = paletteFor(opts, use),
        user = use.f,
        target = hit?.t || use.t,
        dir = aim(kit, {
          f: user,
          t: target,
        }),
        side = perp(dir),
        frame = kit.frame,
        size = (opts.r || 4) * (opts.size ? opts.size(use, null) : 1);
      // A miss lands beside the target and 26 past it, on alternating sides; the shot drops in a curve over 8 frames.
      if (((data.missN = (data.missN || 0) + 1), frame - (data.missAt ?? -99) < 6)) return;
      data.missAt = frame;
      const sideSign = data.missN % 2 ? 1 : -1,
        landPos = kit
          .feet(target)
          .addScaledVector(side, sideSign * ((target.radius || 12) * 1.5 + 8))
          .addScaledVector(dir, 26);
      landPos.y = 0.8;
      const start =
          frame - (data.sawFly ?? -99) < 10 && data.lastFly
            ? data.lastFly.p.clone()
            : opts.from
              ? opts.from(
                  use,
                  kit,
                  hit || {
                    n: data.missN,
                    t: target,
                  },
                  dir,
                )
              : opts.src
                ? partPoint(kit, user, sourcePart(kit, user, opts.src, data.missN))
                : kit.front(user, 1.3),
        key = 'm' + data.missN,
        frames = 8;
      kit.spawn(frames + 2, (progress, age) => {
        if (age < frames) {
          const share = age / frames,
            pos = start.clone().lerp(landPos, share);
          pos.y = start.y + (landPos.y - start.y) * share * share;
          const heading = landPos.clone().sub(start).normalize();
          (opts.draw(kit, pos, heading, size, palette, kit.frame, key, 1),
            kit.trail('dVm' + use.id + '_' + data.missN, pos, size * (opts.tw ?? 0.55), palette[1], palette[0], opts.tl ?? 9));
        } else if (age === frames) {
          const groundPos = vec3(landPos.x, 2, landPos.z);
          (kit.strikeHit(groundPos, palette, 0.45, Y_AXIS, {
            smoke: false,
            ring: false,
          }),
            kit.billow(groundPos, 3, 4, DUST[0], DUST[1], 28, 5, 0.35, 0.6),
            kit.debris(groundPos, 3, 1.4, GRAVEL[0], GRAVEL[1], 26, {
              size: 1.4,
              up: 1.2,
            }),
            fadingPool(kit, groundPos, 6, SCORCH[0], SCORCH[1], 40, 0.45));
        }
      });
    },
  }),
  // The rotation that turns +x to dir (only seedAt uses it).
  alongQuat = (dir) => xAxisTo(dir);
/**
 * A volley shot: a seed, a solid ball stretched along dir with a green dot at its front, and a bloom. The bloom is left out for a stuck
 * seed; the stuck flag is read as arguments[8], not as a named parameter.
 */
function seedAt(kit, pos, dir, size, palette, frame, id, alpha = 1) {
  const quat = alongQuat(dir);
  (solidShape(kit, 'ball', pos, [size * 1.35, size * 0.95, size * 0.95], quat, palette[1], palette[3], alpha),
    kit.part('dot', pos.clone().addScaledVector(dir, size * 0.9), size * 0.5, LEAF_GREEN[0], LEAF_GREEN[1], alpha, {
      add: false,
    }),
    arguments[8] || kit.bloom(pos, size * 1.6, palette[0], 0.1 * alpha));
}
// Bullet Seed: green. Seed Bomb: brown.
const BULLET_SEED_COLORS = [
    [118, 168, 46],
    [166, 206, 78],
    [214, 236, 150],
    [46, 86, 18],
  ],
  SEED_BOMB_COLORS = [
    [150, 100, 52],
    [196, 146, 84],
    [236, 206, 150],
    [72, 44, 20],
  ];
/** A volley shot: a needle (a spire 4 × size long) along dir; in flight also a glowing core tube and a bloom. */
function needleAt(kit, pos, dir, size, palette, frame, id, alpha = 1, stuck) {
  const length = size * 4,
    base = pos.clone().addScaledVector(dir, -length * 0.6);
  (kit.spire(base, dir, size * 0.42, length, palette[1], palette[3], alpha),
    !stuck &&
      (kit.tube(base, base.clone().addScaledVector(dir, length * 0.9), size * 0.14, palette[1], palette[0], 0.5 * alpha, {
        scroll: 4,
        hot: 0.15,
      }),
      kit.bloom(pos, size * 1.2, palette[0], 0.06 * alpha)));
}
/**
 * A volley shot: a crystal, a spire along dir with a short spire pointing back from its base; in flight also a glowing shard, and a white
 * flare near its tip 2 frames in every 8.
 */
function crystalAt(kit, pos, dir, size, palette, frame, id, alpha = 1, stuck) {
  const length = size * 3.2,
    base = pos.clone().addScaledVector(dir, -length * 0.55);
  (kit.spire(base, dir, size * 0.7, length, palette[1], palette[3], alpha),
    kit.spire(
      base.clone().addScaledVector(dir, length * 0.05),
      dir.clone().negate(),
      size * 0.6,
      length * 0.35,
      palette[0],
      palette[3],
      alpha,
    ),
    !stuck &&
      (kit.part('shard', pos, size * 0.8, palette[1], palette[0], 0.5 * alpha, {
        add: true,
        axis: dir,
      }),
      (frame + (id?.length || 0)) % 8 < 2 &&
        kit.flare(pos.clone().addScaledVector(dir, length * 0.3), size * 1.6, WHITE, palette[1], 0.6 * alpha, frame * 0.1)));
}
/** A volley shot: a star facing the camera, solid with a glowing star over it, spinning, and a bloom. dir is not used. */
function starAt(kit, pos, dir, size, palette, frame, id, alpha = 1) {
  const spin = frame * 0.35 + (typeof id == 'string' ? id.length : id || 0);
  (kit.part('star', pos, size * 1.25, palette[0], palette[3], alpha, {
    add: false,
    rot: spin,
  }),
    kit.part('star', pos, size * 0.95, palette[2], palette[1], 0.9 * alpha, {
      add: true,
      rot: spin,
    }),
    kit.bloom(pos, size * 1.8, palette[0], 0.16 * alpha));
}
/** A volley shot: a green leaf lying along dir that flips as it flies (its width follows a cosine), with a faint glowing leaf over it. */
function leafAt(kit, pos, dir, size, palette, frame, id, alpha = 1) {
  const flip = Math.cos(frame * 0.6 + (typeof id == 'string' ? id.length : id || 0));
  (kit.part('leaf', pos, size * 1.3, LEAF_GREEN[0], LEAF_GREEN[1], alpha, {
    add: false,
    w: size * 2.8,
    h: size * 2.6 * (0.35 + 0.65 * Math.abs(flip)),
    axis: dir,
  }),
    kit.part('leaf', pos, size * 1, palette[2], palette[0], 0.35 * alpha, {
      add: true,
      w: size * 2.2,
      h: size * 1.6 * Math.abs(flip),
      axis: dir,
    }));
}
// Pay Day: gold.
const COIN_COLORS = [
  [255, 206, 80],
  [255, 232, 150],
  [255, 250, 224],
  [170, 110, 20],
];
/**
 * A volley shot: a gold coin (a flat solid disc with a rim), tumbling, with a white flare 2 frames in every 6. Always gold; dir, palette
 * and stuck are not used.
 */
function coinAt(kit, pos, dir, size, palette, frame, id, alpha = 1, stuck) {
  const quat = new THREE.Quaternion().setFromEuler(
    new THREE.Euler(frame * 0.4 + (typeof id == 'string' ? id.length : 0), frame * 0.25, 0.3),
  );
  (solidShape(kit, 'ball', pos, [size, size * 0.22, size], quat, COIN_COLORS[1], COIN_COLORS[3], alpha),
    solidShape(kit, 'ring', pos.clone(), [size * 1.02, 1, size * 1.02], quat, COIN_COLORS[0], COIN_COLORS[3], alpha),
    frame % 6 < 2 && kit.flare(pos, size * 1.8, WHITE, COIN_COLORS[1], 0.6 * alpha, frame * 0.2));
}
// Ancient Power: a pale blue glow and tan rock.
const ANCIENT_GLOW = [
    [140, 220, 255],
    [200, 240, 255],
    [240, 252, 255],
    [60, 130, 210],
  ],
  ANCIENT_ROCK = [
    [196, 160, 112],
    [150, 120, 86],
    [236, 220, 190],
    [84, 64, 44],
  ];
/** A volley shot: a tumbling tan rock with a blue bloom and a glint on top. dir, palette and id are not used. */
function rockAt(kit, pos, dir, size, palette, frame, id, alpha = 1) {
  (kit.rock(pos, size, ANCIENT_ROCK[0], ANCIENT_ROCK[3], alpha, {
    yaw: frame * 0.2,
    pitch: frame * 0.13,
    seed: 0.37,
  }),
    kit.bloom(pos, size * 1.6, ANCIENT_GLOW[0], 0.1 * alpha),
    kit.part('glint', pos.clone().add(vec3(0, size * 0.6, 0)), size * 0.6, ANCIENT_GLOW[2], ANCIENT_GLOW[0], 0.6 * alpha, {
      add: true,
      rot: frame * 0.05,
    }));
}
// Gear Grind: steel grey, with gold sparks.
const STEEL_COLORS = [
    [104, 118, 146],
    [140, 156, 188],
    [220, 230, 248],
    [34, 42, 64],
  ],
  SPARK_GOLD = [
    [255, 214, 120],
    [255, 240, 190],
    [255, 252, 236],
    [230, 140, 40],
  ];
/** A solid gear of radius at pos, square to axis and turned by spin (radians): a rim, a hub, eight teeth, three spokes and a bloom. */
function drawGear(kit, pos, axis, radius, spin, alpha = 1, palette = STEEL_COLORS) {
  const quat = yAxisTo(axis).multiply(new THREE.Quaternion().setFromAxisAngle(Y_AXIS, spin)),
    xAxis = vec3(1, 0, 0).applyQuaternion(quat),
    zAxis = vec3(0, 0, 1).applyQuaternion(quat);
  (solidShape(kit, 'ring', pos, [radius, 1, radius], quat, palette[1], palette[3], alpha),
    solidShape(kit, 'ball', pos, [radius * 0.34, radius * 0.12, radius * 0.34], quat, palette[0], palette[3], alpha));
  for (let i = 0; i < 8; i++) {
    const angle = (i * TAU) / 8,
      out = xAxis.clone().multiplyScalar(Math.cos(angle)).addScaledVector(zAxis, Math.sin(angle));
    solidTube(
      kit,
      pos.clone().addScaledVector(out, radius * 0.92),
      pos.clone().addScaledVector(out, radius * 1.28),
      radius * 0.12,
      palette[0],
      palette[3],
      alpha,
    );
  }
  for (let i = 0; i < 3; i++) {
    const angle = (i * TAU) / 3 + 0.4,
      out = xAxis.clone().multiplyScalar(Math.cos(angle)).addScaledVector(zAxis, Math.sin(angle));
    solidTube(kit, pos, pos.clone().addScaledVector(out, radius * 0.7), radius * 0.08, palette[0], palette[3], alpha);
  }
  kit.bloom(pos, radius * 1.4, palette[1], 0.1 * alpha);
}
/**
 * A volley shot: a crescent blade of air flying along dir, tilted by bankedQuat: a dark edge, a solid blade and a glowing one, three
 * streaks behind it and a bloom.
 */
function bladeAt(kit, pos, dir, size, palette, frame, id, alpha = 1) {
  const quat = bankedQuat(dir, 0.55),
    back = pos.clone().addScaledVector(dir, -size * 0.85),
    darkColor = mixColor(palette[3], [0, 0, 0], 0.4);
  (kit.slash(
    back.clone().addScaledVector(dir, -size * 0.22),
    quat,
    size * 1.05,
    darkColor,
    mixColor(darkColor, [0, 0, 0], 0.4),
    0.85 * alpha,
    {
      add: false,
      scroll: 1.5,
      hot: 0,
      erode: 0.06,
      width: 0.44,
    },
  ),
    kit.slash(back.clone().addScaledVector(dir, -size * 0.08), quat, size, palette[0], palette[3], 0.9 * alpha, {
      add: false,
      scroll: 2,
      hot: 0,
      erode: 0.08,
      width: 0.3,
      seed: 0.4,
    }),
    kit.slash(back, quat, size, palette[1], palette[0], 0.5 * alpha, {
      scroll: 3,
      hot: 0.1,
      erode: 0.15,
      width: 0.16,
    }));
  for (let side = -1; side <= 1; side++)
    kit.streak(
      pos
        .clone()
        .addScaledVector(dir, -size * (1.1 + 0.3 * Math.abs(side)))
        .addScaledVector(vec3(0, 1, 0).applyQuaternion(quat), side * size * 0.45),
      dir,
      size * 1.6,
      1.3,
      palette[1],
      palette[0],
      0.6 * alpha,
    );
  kit.bloom(pos, size * 1.3, palette[0], 0.12 * alpha);
}
/**
 * A volley shot: a dart along dir: a glowing cone around a solid spire, two blade fins swept back, a hot orb at its base, a bloom and a
 * light.
 */
function dartAt(kit, pos, dir, size, palette, frame, id, alpha = 1) {
  const length = size * 3.4,
    base = pos.clone().addScaledVector(dir, -length * 0.6);
  (kit.cone(base, dir, size * 0.55, length, palette[1], palette[0], 0.7 * alpha, {
    scroll: 3,
    hot: 0.2,
  }),
    kit.spire(base.clone().addScaledVector(dir, length * 0.15), dir, size * 0.38, length * 0.8, palette[0], palette[3], alpha));
  const side = perp(dir);
  (side.lengthSq() < 1e-4 && side.set(1, 0, 0), side.normalize());
  for (const sign of [-1, 1])
    kit.blade(
      base.clone().addScaledVector(dir, length * 0.3),
      base
        .clone()
        .addScaledVector(dir, -length * 0.15)
        .addScaledVector(side, sign * size * 1.2),
      size * 0.6,
      palette[1],
      palette[0],
      0.8 * alpha,
      {
        hot: 0.3,
      },
    );
  (kit.orb(base.clone().addScaledVector(dir, length * 0.3), size * 0.4, palette[2], palette[1], alpha, {
    hot: 0.6,
  }),
    kit.bloom(pos, size * 1.8, palette[0], 0.16 * alpha),
    kit.light(pos, palette[1], 0.4 * alpha, 60));
}
/**
 * A volley shot: a four-bladed star of water facing the camera (viewDir), spinning (slower when stuck), with a solid centre, a white dot, a
 * bloom and a light; in flight it throws drops every other frame.
 */
function shurikenAt(kit, pos, dir, size, palette, frame, id, alpha = 1, stuck) {
  const faceDir = viewDir(dir),
    quat = yAxisTo(faceDir),
    xAxis = vec3(1, 0, 0).applyQuaternion(quat),
    zAxis = vec3(0, 0, 1).applyQuaternion(quat),
    spin = frame * (stuck ? 0.15 : 0.55);
  for (let i = 0; i < 4; i++) {
    const angle = spin + (i * Math.PI) / 2,
      out = xAxis.clone().multiplyScalar(Math.cos(angle)).addScaledVector(zAxis, Math.sin(angle)),
      sweep = xAxis
        .clone()
        .multiplyScalar(Math.cos(angle + 0.5))
        .addScaledVector(zAxis, Math.sin(angle + 0.5)),
      tip = pos
        .clone()
        .addScaledVector(out, size * 1.9)
        .addScaledVector(sweep, size * 0.35);
    (kit.blade(pos.clone().addScaledVector(out, size * 0.2), tip, size * 0.95, palette[0], palette[3], alpha, {
      add: false,
      hot: 0,
      face: faceDir,
      scroll: 1.5,
    }),
      kit.blade(
        pos
          .clone()
          .addScaledVector(out, size * 0.35)
          .addScaledVector(faceDir, 0.4),
        tip.clone().addScaledVector(faceDir, 0.4),
        size * 0.4,
        palette[1],
        palette[0],
        0.6 * alpha,
        {
          hot: 0.15,
          face: faceDir,
          scroll: 2.5,
        },
      ));
  }
  (kit.orb(pos, size * 0.4, palette[1], palette[3], alpha, {
    add: false,
    hot: 0,
    scroll: 1,
  }),
    kit.part('dot', pos.clone().addScaledVector(faceDir, size * 0.4), size * 0.3, SPRAY_WHITE, palette[1], 0.8 * alpha, {
      add: true,
    }),
    kit.bloom(pos, size * 2, palette[0], 0.14 * alpha),
    kit.light(pos, palette[1], 0.4 * alpha, 60),
    !stuck &&
      frame % 2 === 0 &&
      splashDrops(kit, pos, 2, 1.2, 14, SPRAY_WHITE, palette[0], {
        size: size * 0.3,
      }));
}
// Palettes of Ice Shard, Pin Missile, Air Slash, Psycho Cut, Swift and Psyshock.
const ICE_COLORS = paletteOf('ice'),
  PIN_COLORS = [
    [140, 186, 36],
    [196, 228, 84],
    [228, 246, 160],
    [70, 100, 8],
  ],
  AIR_SLASH_COLORS = [
    [60, 128, 246],
    [140, 192, 255],
    [206, 232, 255],
    [24, 60, 170],
  ],
  PSYCHO_CUT_COLORS = [
    [244, 96, 190],
    [255, 150, 220],
    [255, 222, 246],
    [150, 40, 130],
  ],
  SWIFT_COLORS = [
    [255, 200, 70],
    [255, 232, 150],
    [255, 250, 224],
    [190, 120, 20],
  ],
  PSYCHIC_COLORS = paletteOf('psychic'),
  /**
   * Volley ammo: count shots (draw) in a ring of radius in front of a part of the user (parts), on the upright plane across dir, turning
   * 0.2 a frame and growing in over 8 frames, with blooms and a light at the part. draw gets the shot index as id and the grow as alpha.
   * Exported as ring.
   */
  ringAmmo =
    (draw, count, size, radius = 9, parts = ['hand', 'mouth']) =>
    (use, kit, palette, dir, frame) => {
      const source = partPoint(kit, use.f, sourcePart(kit, use.f, parts)),
        centre = source.clone().addScaledVector(dir, radius * 0.6 + 2),
        side = perp(dir),
        grow = Math.min(1, use.age / 8);
      (kit.bloom(source, radius * 0.9, palette[0], 0.22 * grow), kit.light(source, palette[1], 0.5 * grow, 50));
      for (let i = 0; i < count; i++) {
        const angle = frame * 0.2 + (i * TAU) / count,
          point = centre
            .clone()
            .add(vec3(0, Math.sin(angle) * radius, 0))
            .addScaledVector(side, Math.cos(angle) * radius);
        draw(kit, point, dir, size * grow, palette, frame, i, grow);
      }
      kit.bloom(centre, radius * 1.4, palette[0], 0.18 * grow);
    },
  // Where shot index of count sits in an arch over source: spread out sideways, lower at the ends, a little toward dir. kit is not used.
  fanPoint = (kit, source, dir, index, count, spread) => {
    const angle = (index - (count - 1) / 2) * 0.62;
    return source
      .clone()
      .add(vec3(0, Math.cos(angle) * spread * 0.9 - spread * 0.35, 0))
      .addScaledVector(perp(dir), Math.sin(angle) * spread * 1.5)
      .addScaledVector(dir, spread * 0.35);
  },
  /**
   * Volley ammo: count shots (draw) fanned in an arch over a part of the user (fanPoint), pointing along dir tipped up, growing in over 8
   * frames, with a bloom and a light at the part, a ring facing the camera that shrinks in around them, and a ring at the feet. Not shown
   * once there has been a hit and the move is older than 30 frames.
   */
  fanAmmo =
    (draw, count, size, parts = ['hand', 'mouth']) =>
    (use, kit, palette, dir, frame) => {
      if (use.hits.length && use.age > 30) return;
      const user = use.f,
        grow = easeOut(use.age / 8),
        tiltedDir = dir
          .clone()
          .add(vec3(0, 0.9, 0))
          .normalize(),
        source = partPoint(kit, user, sourcePart(kit, user, parts)),
        spread = Math.max(11, (user.radius || 12) * 0.85) * Math.min(1.4, sizeOf(kit, user));
      for (let i = 0; i < count; i++) {
        const point = fanPoint(kit, source, dir, i, count, spread * (0.6 + 0.4 * grow));
        draw(kit, point, tiltedDir, size * grow * sizeOf(kit, user), palette, frame, i, grow);
      }
      (kit.bloom(source, spread * 0.8, palette[0], 0.12 * grow),
        kit.light(source, palette[1], 0.6 * grow, 60),
        drawRing(
          kit,
          source.clone().addScaledVector(dir, 2),
          viewDir(dir),
          spread * (1.4 - 0.4 * grow),
          palette[0],
          palette[3],
          0.45 * grow,
          {
            scroll: 1.5,
          },
        ),
        drawRing(kit, kit.feet(user).setY(0.8), Y_AXIS, (user.radius || 12) * 1.6, palette[1], palette[0], 0.35 * grow, {
          scroll: 1.5,
        }));
    };
/**
 * A slash mark across pos facing the camera along dir, turned by angle, for life frames: four slash layers (dark, solid, glowing and a wide
 * one) whose head sweeps open in the first 30% and whose tail wipes after it; fading over the second half.
 */
function slashMark(kit, pos, dir, size, palette, angle, life = 16) {
  const darkColor = mixColor(palette[3], [0, 0, 0], 0.4),
    quat = roll(show(dir), angle),
    centre = pos.clone().addScaledVector(vec3(1, 0, 0).applyQuaternion(quat), -size * 0.55);
  kit.spawn(life, (progress) => {
    const head = easeOut(Math.min(1, progress * 3.2)) * 1.1,
      tail = progress < 0.3 ? -0.2 : ((progress - 0.3) / 0.7) * 0.9,
      fade = progress < 0.5 ? 1 : 1 - (progress - 0.5) / 0.5;
    (kit.slash(centre, quat, size * 1.18, darkColor, darkColor, 0.8 * fade, {
      add: false,
      head: head,
      tail: tail - 0.05,
      scroll: 1.2,
      hot: 0,
      erode: 0.1 + progress * 0.5,
      width: 0.4,
    }),
      kit.slash(centre, quat, size * 1.12, palette[0], palette[3], 0.85 * fade, {
        add: false,
        head: head,
        tail: tail,
        scroll: 1.6,
        hot: 0,
        erode: 0.1 + progress * 0.5,
        width: 0.26,
      }),
      kit.slash(centre, quat, size * 1.1, palette[1], palette[0], 0.55 * fade, {
        head: head,
        tail: tail,
        scroll: 2.5,
        hot: 0.2,
        erode: progress * 0.5,
        width: 0.14,
      }),
      kit.slash(centre, quat, size * 1.28, palette[0], palette[3], fade * 0.5, {
        head: head,
        tail: tail - 0.1,
        scroll: 1.6,
        hot: 0,
        erode: 0.15 + progress * 0.6,
      }));
  });
}
// A sprout growing at pos for life frames: a green stem rising 12 × scale with two leaves at the top, fading over the last quarter.
const sprout = (kit, pos, scale, life = 40) =>
    kit.spawn(life, (progress, age) => {
      const grow = easeOut(progress * 4),
        fade = progress > 0.75 ? 1 - (progress - 0.75) / 0.25 : 1,
        top = pos.clone().add(vec3(0, 12 * grow * scale, 0));
      kit.tube(pos, top, 1.2 * scale, LEAF_GREEN[0], LEAF_GREEN[1], fade * 0.8, {
        hot: 0,
        scroll: 0.5,
        add: false,
      });
      for (const side of [-1, 1])
        kit.part(
          'leaf',
          top.clone().add(vec3(side * 4 * scale * grow, 1.5 * scale, 0)),
          4 * scale * grow,
          LEAF_GREEN[0],
          LEAF_GREEN[1],
          fade,
          {
            add: false,
            rot: side > 0 ? 0.3 : Math.PI - 0.3,
          },
        );
    }),
  // Bullet Seed: green seeds (seedAt) shot from the mouth (a long 2D blob gives a seed at its end nearer the target), with two smaller
  // seeds following it and a thin trail; while none fly, five seeds circle in front of the mouth (ringAmmo). A hit: a pop in grass colours,
  // a green blaze, bouncing seed debris, chunks and leaves flying out, and on odd hits a ground ring at the target's feet. Two seeds stay
  // stuck in the target for 22 and 26 frames.
  BULLET_SEED = volley({
    colors: BULLET_SEED_COLORS,
    r: 7.5,
    draw: seedAt,
    src: ['mouth'],
    fly: {
      front: true,
    },
    ammo: ringAmmo(seedAt, 5, 4.5, 10, ['mouth']),
    cluster: 2,
    stick: 22,
    stickN: 2,
    tw: 0.35,
    land(use, kit, hit, palette, pos, dir, scale) {
      const grass = paletteOf('grass');
      if (
        (pop(use, kit, hit, [grass[0], grass[1], grass[1], grass[3]], pos, dir, scale),
        kit.blaze(pos, 4, 5 * scale, LEAF_GREEN[0], grass[3], 18, 8 * scale, 0.4),
        kit.debris(pos, 3, 2.2, palette[1], palette[3], 46, {
          size: 2.6 * scale,
          up: 0.8,
          bounce: 0.45,
        }),
        hit.n % 2 === 1)
      ) {
        const feet = kit.feet(hit.t);
        kit.spawn(16, (progress) =>
          drawHoop(
            kit,
            vec3(feet.x, 1, feet.z),
            Y_AXIS,
            6 + 34 * scale * easeOut(progress),
            (1.8 * (1 - progress) + 0.5) * scale,
            palette[1],
            palette[0],
            palette[3],
            0.7 * (1 - progress) ** 1.3,
            {
              erode: progress * 0.5,
            },
          ),
        );
      }
      (shards(kit, pos, 6, 2.6, 24, palette[1], palette[3], {
        size: 3 * scale,
        cell: 'chunk',
        w: 1,
        h: 1,
        grav: 0.15,
      }),
        shards(kit, pos, 3, 2, 30, LEAF_GREEN[0], LEAF_GREEN[1], {
          cell: 'leaf',
          size: 3.4 * scale,
          w: 1.5,
          h: 1,
          grav: 0.05,
        }));
    },
  }),
  // Seed Bomb: brown seeds from the hand or mouth that get bigger with each hit (up to 1.8 times), with a glow pool; while none fly, four
  // seeds circle in front of the part. A hit: a grass strike hit, a green blaze, a brown ball swelling and wearing away over 12 frames,
  // chunks, dust and two sprouts by the target's feet. From the 4th hit on, all of it is bigger, with a wide green ground ring, a camera
  // shake, gravel and six sprouts.
  SEED_BOMB = volley({
    colors: SEED_BOMB_COLORS,
    r: 7.5,
    draw: seedAt,
    size: (use, hit) => 1 + 0.2 * Math.min(4, hit ? hit.n : use.hits.length),
    src: ['hand', 'mouth'],
    ammo: ringAmmo(seedAt, 4, 5.5, 12),
    tw: 0.45,
    glowF: 0.12,
    land(use, kit, hit, palette, pos, dir, scale) {
      const big = hit.n >= 3,
        grass = paletteOf('grass'),
        hitColors = [grass[0], grass[1], grass[1], grass[3]];
      if (
        (kit.strikeHit(pos, hitColors, (big ? 1 : 0.7) * scale, dir.clone().negate(), {
          h: hit,
          smoke: false,
        }),
        kit.blaze(pos, big ? 9 : 5, (big ? 7 : 5) * scale, LEAF_GREEN[0], grass[3], 22, (big ? 14 : 9) * scale, 0.45),
        kit.spawn(12, (progress) =>
          kit.shape(
            'ball',
            pos,
            (4 + (big ? 18 : 11) * easeOut(progress)) * scale,
            null,
            SEED_BOMB_COLORS[0],
            SEED_BOMB_COLORS[3],
            0.8 * (1 - progress) ** 1.5,
            {
              add: false,
              mode: 3,
              scroll: 1.5,
              tileU: 2,
              tileV: 1.5,
              seed: 0.4,
              hot: 0,
              erode: 0.25 + progress * 0.7,
            },
          ),
        ),
        big)
      ) {
        const feet = kit.feet(hit.t);
        (kit.spawn(20, (progress) =>
          drawHoop(
            kit,
            vec3(feet.x, 1, feet.z),
            Y_AXIS,
            6 + 54 * scale * easeOut(progress),
            (2.4 * (1 - progress) + 0.6) * scale,
            LEAF_GREEN[0],
            grass[0],
            grass[3],
            0.8 * (1 - progress) ** 1.3,
            {
              erode: progress * 0.5,
            },
          ),
        ),
          shake(kit, 0.3, pos),
          kit.debris(vec3(feet.x, 2, feet.z), 6, 2.2, GRAVEL[0], GRAVEL[1], 40, {
            size: 2.2 * scale,
            up: 1.4,
          }));
      }
      (shards(kit, pos, 6, 2.6, 26, palette[1], palette[3], {
        size: 2.4 * scale,
        cell: 'chunk',
        w: 1,
        h: 1,
        grav: 0.15,
      }),
        kit.billow(pos, 3, 4 * scale, DUST[0], DUST[1], 30, 6, 0.35, 0.5));
      const sproutCentre = kit.feet(hit.t);
      for (let i = 0; i < (big ? 6 : 2); i++) {
        const angle = (i * TAU) / (big ? 6 : 2) + hit.n;
        sprout(
          kit,
          vec3(
            sproutCentre.x + Math.cos(angle) * (hit.t.radius || 12) * 1.2,
            0.5,
            sproutCentre.z + Math.sin(angle) * (hit.t.radius || 12) * 1.2,
          ),
          scale * (big ? 2 : 1.5),
          44,
        );
      }
    },
  }),
  // Pin Missile: green needles (needleAt) with two smaller ones following each and a long trail; while none fly, eight needles stand out
  // around the user's body, pulsing (those pointing at the target are left out), with a rim glow on the user. A shot that has to fly in
  // starts from one of three points around the user, moving on every 2 hits. A hit is a pop; two needles stay stuck in the target for 60
  // and 64 frames.
  PIN_MISSILE = volley({
    colors: PIN_COLORS,
    r: 8,
    draw: needleAt,
    stick: 60,
    stickN: 2,
    cluster: 2,
    tw: 0.4,
    tl: 12,
    ammo(use, kit, palette, dir, frame) {
      const user = use.f,
        body = kit.body(user),
        radius = user.radius || 12,
        grow = Math.min(1, use.age / 6),
        pulse = 1 + 0.2 * Math.sin(use.age * 0.6);
      for (let i = 0; i < 8; i++) {
        const angle = i * 0.78 + 0.3,
          tilt = 0.25 + 0.5 * kit.rnd(use.seed, i),
          out = vec3(Math.cos(angle) * Math.cos(tilt), Math.sin(tilt), Math.sin(angle) * Math.cos(tilt));
        out.dot(dir) > 0.75 ||
          needleAt(kit, body.clone().addScaledVector(out, radius * 0.9 + 14 * pulse), out, 6 * pulse, palette, frame, i, grow);
      }
      kit.rim?.(user, palette, 0.3 * grow, {
        light: false,
      });
    },
    from(use, kit, hit, dir) {
      const step = Math.floor(hit.n / 2) % 3,
        angle = [0.5, 1, -0.9][step],
        side = perp(dir);
      return kit
        .body(use.f)
        .addScaledVector(dir, Math.cos(angle) * 20)
        .addScaledVector(side, Math.sin(angle) * 30)
        .add(vec3(0, 16, 0));
    },
  }),
  // Ice Shard: ice crystals (crystalAt) from the hand or mouth, with one smaller crystal following each; while none fly, five crystals fan
  // over the part (fanAmmo). A hit: a pop, ice shards and a ground ring; two crystals stay stuck for 30 and 34 frames. The first hit also
  // leaves an icy pool under the target for 110 frames and five ice spires around its feet, leaning out, for 40 frames.
  ICE_SHARD = volley({
    colors: ICE_COLORS,
    r: 9,
    draw: crystalAt,
    src: ['hand', 'mouth'],
    fly: {
      max: 150,
      round: 0.1,
    },
    ammo: fanAmmo(crystalAt, 5, 7.5),
    stick: 30,
    stickN: 2,
    cluster: 1,
    land(use, kit, hit, palette, pos, dir, scale) {
      const feet = kit.feet(hit.t);
      if (
        (pop(use, kit, hit, [palette[0], palette[1], palette[1], palette[3]], pos, dir, scale),
        shards(kit, pos, 9, 2.8, 30, palette[1], palette[3], {
          size: 3 * scale,
        }),
        kit.spawn(16, (progress) =>
          drawHoop(
            kit,
            vec3(feet.x, 1, feet.z),
            Y_AXIS,
            6 + 36 * scale * easeOut(progress),
            (2 * (1 - progress) + 0.5) * scale,
            palette[1],
            palette[0],
            palette[3],
            0.8 * (1 - progress) ** 1.3,
            {
              erode: progress * 0.5,
            },
          ),
        ),
        hit.n === 0)
      ) {
        fadingPool(kit, feet, (hit.t.radius || 12) * 1.8, palette[1], palette[3], 110, 0.45);
        const centre = kit.feet(hit.t);
        kit.spawn(40, (progress, age) => {
          const grow = easeOut(age / 5) * (progress > 0.7 ? 1 - (progress - 0.7) / 0.3 : 1);
          for (let i = 0; i < 5; i++) {
            const angle = i * 1.257 + use.seed,
              distance = (hit.t.radius || 12) * 1.2;
            kit.spire(
              vec3(centre.x + Math.cos(angle) * distance, 0, centre.z + Math.sin(angle) * distance),
              vec3(Math.cos(angle) * 0.4, 1, Math.sin(angle) * 0.4).normalize(),
              7 * scale,
              (22 + 12 * kit.rnd(use.seed, i)) * scale * grow,
              palette[0],
              palette[3],
              1,
            );
          }
        });
      }
    },
  }),
  // Swift: gold stars (starAt) from the hand or mouth with long trails and a glow pool; while none fly, five stars circle in front of the
  // part. A hit: a small pop, a ring of seven stars facing the camera and star shards. The first hit also sends a ground ring out and, for
  // 70 frames, nine small stars falling around the target from above its head while they circle it.
  SWIFT_RING = ringAmmo(starAt, 5, 6, 13),
  SWIFT = volley({
    colors: SWIFT_COLORS,
    r: 8.5,
    draw: starAt,
    src: ['hand', 'mouth'],
    ammo: (use, ...how) => use.hits.length || SWIFT_RING(use, ...how), // (all its stars have left when the first strikes)
    tw: 0.5,
    tl: 14,
    glowF: 0.1,
    land(use, kit, hit, palette, pos, dir, scale) {
      if (
        (pop(use, kit, hit, [palette[0], palette[0], palette[1], palette[3]], pos, dir, 0.8 * scale),
        starRing(kit, pos, 7, 20 * scale, palette[0], palette[3], 22, show(dir), false),
        shards(kit, pos, 5, 3, 30, palette[0], palette[3], {
          cell: 'star',
          size: 3.2 * scale,
          w: 1,
          h: 1,
          grav: 0.08,
        }),
        hit.n === 0)
      ) {
        const target = hit.t,
          feet = kit.feet(target),
          radius = target.radius || 12,
          height = kit.H(target);
        (kit.spawn(22, (progress) =>
          drawHoop(
            kit,
            vec3(feet.x, 1, feet.z),
            Y_AXIS,
            6 + 46 * scale * easeOut(progress),
            (2.2 * (1 - progress) + 0.6) * scale,
            palette[1],
            palette[0],
            palette[3],
            0.8 * (1 - progress) ** 1.3,
            {
              erode: progress * 0.5,
            },
          ),
        ),
          kit.spawn(70, (progress, age, seed) => {
            for (let i = 0; i < 9; i++) {
              const fall = (age * 0.02 + i / 9) % 1,
                angle = i * 0.7 + seed + age * 0.02;
              kit.part(
                'star',
                vec3(
                  feet.x + Math.cos(angle) * radius * 1.4,
                  Math.max(0, target.z || 0) + height * (1.3 - 1.2 * fall),
                  feet.z + Math.sin(angle) * radius * 1.4,
                ),
                3 * (1 - fall * 0.4),
                palette[0],
                palette[3],
                (1 - progress) * Math.min(1, fall * 6),
                {
                  add: false,
                  rot: age * 0.12 + i,
                },
              );
            }
          }));
      }
    },
  }),
  // Razor Leaf: big green leaves (leafAt) from the hand or crown, with two smaller leaves following each; while none fly, five leaves sway
  // in an arc over the part, with a bloom. A hit: a pop, a slash mark across the target (its angle seeded, tilted the other way on odd
  // hits), leaves flying out and, on even hits, a ground ring; a leaf stays stuck for 20 frames.
  RAZOR_LEAF = volley({
    colors: paletteOf('grass'),
    r: 12,
    draw: leafAt,
    tw: 0.4,
    cluster: 2,
    stick: 20,
    src: ['hand', 'crown'],
    ammo(use, kit, palette, dir, frame) {
      const user = use.f,
        quat = show(dir),
        side = vec3(1, 0, 0).applyQuaternion(quat),
        source = partPoint(kit, user, sourcePart(kit, user, ['hand', 'crown'])),
        centre = source.clone().add(vec3(0, 2, 0)),
        grow = Math.min(1, use.age / 5);
      kit.bloom(source, 12, palette[0], 0.22 * grow);
      for (let i = 0; i < 5; i++) {
        const angle = Math.PI * (0.15 + (0.7 * i) / 4),
          out = side
            .clone()
            .multiplyScalar(Math.cos(angle))
            .add(vec3(0, Math.sin(angle), 0));
        leafAt(kit, centre.clone().addScaledVector(out, 11 + 2 * Math.sin(frame * 0.4 + i)), out, 4, palette, frame, i, grow);
      }
    },
    land(use, kit, hit, palette, pos, dir, scale) {
      const feet = kit.feet(hit.t);
      (pop(use, kit, hit, [palette[0], palette[1], palette[1], palette[3]], pos, dir, scale),
        slashMark(
          kit,
          pos,
          aim(kit, {
            f: use.f,
            t: hit.t,
          }),
          kit.H(hit.t) * 0.55,
          palette,
          kit.srnd(use.seed, hit.n) * 1.4 + (hit.n % 2 ? 2.2 : 0.8),
          18,
        ),
        shards(kit, pos, 7, 2.6, 40, LEAF_GREEN[0], LEAF_GREEN[1], {
          cell: 'leaf',
          size: 3.6 * scale,
          w: 1.5,
          h: 1,
          grav: 0.04,
        }),
        hit.n % 2 === 0 &&
          kit.spawn(16, (progress) =>
            drawHoop(
              kit,
              vec3(feet.x, 1, feet.z),
              Y_AXIS,
              6 + 36 * scale * easeOut(progress),
              (2 * (1 - progress) + 0.5) * scale,
              palette[1],
              palette[0],
              palette[3],
              0.75 * (1 - progress) ** 1.3,
              {
                erode: progress * 0.5,
              },
            ),
          ));
    },
  }),
  // Pay Day: gold coins (coinAt) from the face, with one smaller coin following each and a solid trail; only the glow particles of the 2D
  // move are hidden (noGlare). While none fly, eight coins fountain up from the user's head and fall back, with a bloom, a light and a glow
  // pool. A shot that has to fly in starts at the head. A hit: a pop, gold dots bursting out and, on even hits, a ground ring; a coin
  // bounces back off the target, falls to the ground, stops spinning and lies there flashing every 16 frames, for 80 frames in all.
  PAY_DAY = volley({
    colors: COIN_COLORS,
    r: 11,
    draw: coinAt,
    tw: 0.45,
    tsolid: true,
    cluster: 1,
    hideP: noGlare,
    src: ['face'],
    ammo(use, kit, palette, dir, frame) {
      const head = kit.head(use.f),
        grow = Math.min(1, use.age / 10);
      (kit.bloom(head, 10, COIN_COLORS[0], 0.2 * grow),
        kit.light(head, COIN_COLORS[1], 0.7 * grow, 60),
        kit.glowPool?.(kit.feet(use.f), 30, COIN_COLORS[0], 0.16 * grow));
      for (let i = 0; i < 8; i++) {
        const rise = (use.age * 0.03 + i / 8) % 1,
          angle = i * 2.4 + use.seed,
          distance = 6 + 14 * rise,
          point = head.clone().add(vec3(Math.cos(angle) * distance, 4 + 26 * rise - 30 * rise * rise, Math.sin(angle) * distance));
        coinAt(kit, point, dir, 5.5 * grow, palette, frame + i * 3, 'a' + i, grow * Math.min(1, (1 - rise) * 5));
      }
    },
    from(use, kit, hit, dir) {
      return kit.head(use.f).addScaledVector(dir, 3);
    },
    land(use, kit, hit, palette, pos, dir, scale) {
      pop(use, kit, hit, palette, pos, dir, scale);
      const side = perp(dir),
        bounceDir = dir.clone().multiplyScalar(-0.6).addScaledVector(side, kit.srnd(use.seed, hit.n)).normalize(),
        origin = pos.clone();
      if (
        (kit.spawn(80, (progress, age) => {
          const share = Math.min(1, age / 34),
            point = origin.clone().addScaledVector(bounceDir, 28 * share * scale);
          ((point.y = Math.max(1.4, origin.y + 22 * share - 70 * share * share)),
            coinAt(
              kit,
              point,
              dir,
              5.2 * scale,
              palette,
              point.y < 2 ? 0 : kit.frame,
              'b' + hit.n,
              progress > 0.8 ? (1 - progress) / 0.2 : 1,
            ),
            point.y < 2 && (age + hit.n * 5) % 16 === 0 && kit.flare(point.clone().add(vec3(0, 2, 0)), 7, WHITE, COIN_COLORS[1], 0.7, age));
        }),
        kit.spawn(10, (progress, age, seed) => {
          for (let i = 0; i < 6; i++) {
            const angle = kit.rnd(seed, i) * TAU,
              distance = (4 + 20 * easeOut(progress)) * scale;
            kit.part(
              'dot',
              origin
                .clone()
                .add(
                  vec3(Math.cos(angle) * distance, Math.sin(angle) * distance * 0.7 + 3 * progress, Math.sin(angle * 1.3) * distance * 0.5),
                ),
              2.2 * scale,
              COIN_COLORS[0],
              COIN_COLORS[3],
              1 - progress,
              {
                add: false,
              },
            );
          }
        }),
        hit.n % 2 === 0)
      ) {
        const feet = kit.feet(hit.t);
        kit.spawn(16, (progress) =>
          drawHoop(
            kit,
            vec3(feet.x, 1, feet.z),
            Y_AXIS,
            6 + 32 * scale * easeOut(progress),
            (1.8 * (1 - progress) + 0.5) * scale,
            COIN_COLORS[1],
            COIN_COLORS[0],
            COIN_COLORS[3],
            0.7 * (1 - progress) ** 1.3,
            {
              erode: progress * 0.5,
            },
          ),
        );
      }
    },
  }),
  // Ancient Power: tan rocks (rockAt). fly is false, so no 2D projectile is tracked (and trail2 is never called): while the move is live,
  // five rocks orbit the user and rise, one fewer for each hit, over a blue ring at its feet with pebbles hopping up. Each hit sends the
  // rock from its point in the orbit to the target in 5 frames, then a strike hit in rock colours, bouncing rock debris, dust, a blue flare
  // and a blue ground ring, wider with each hit (up to the 5th); the first hit also leaves a scorch mark for 90 frames.
  ANCIENT_POWER = volley({
    colors: ANCIENT_ROCK,
    r: 11,
    draw: rockAt,
    tw: 0.5,
    tsolid: true,
    fly: false,
    ammo(use, kit, palette, dir, frame) {
      const user = use.f,
        feet = kit.feet(user),
        height = kit.H(user),
        orbit = (user.radius || 12) * 1.6 + 12,
        fadeIn = Math.min(1, use.age / 8),
        rise = easeOut(use.age / 18);
      for (let i = 0; i < 5; i++) {
        if (i < use.hits.length) continue;
        const angle = use.age * 0.11 + (i * TAU) / 5;
        rockAt(
          kit,
          vec3(
            feet.x + Math.cos(angle) * orbit,
            feet.y + height * (0.15 + 0.6 * rise) + Math.sin(use.age * 0.15 + i * 2) * 3,
            feet.z + Math.sin(angle) * orbit,
          ),
          dir,
          7.5 + (i % 2) * 1.8,
          palette,
          frame + i * 9,
          i,
          fadeIn,
        );
      }
      (drawRing(kit, vec3(feet.x, 1.2, feet.z), Y_AXIS, orbit * 1.1, ANCIENT_GLOW[0], ANCIENT_GLOW[3], 0.3 * fadeIn, {
        scroll: 1.2,
        hot: 0.1,
        erode: 0.3,
      }),
        frame % 3 === 0 &&
          kit.debris(vec3(feet.x + kit.srnd(frame, 1) * orbit, 1, feet.z + kit.srnd(frame, 2) * orbit), 1, 0.6, GRAVEL[0], GRAVEL[1], 20, {
            size: 1.4,
            up: 2.4,
            grav: 0.05,
          }));
    },
    from(use, kit, hit, dir) {
      const user = use.f,
        angle = use.age * 0.11 + ((hit.n % 5) * TAU) / 5,
        orbit = (user.radius || 12) * 1.6 + 12;
      return kit.feet(user).add(vec3(Math.cos(angle) * orbit, kit.H(user) * 0.75, Math.sin(angle) * orbit));
    },
    land(use, kit, hit, palette, pos, dir, scale) {
      const feet = kit.feet(hit.t);
      (kit.strikeHit(pos, [ANCIENT_ROCK[0], ANCIENT_ROCK[1], ANCIENT_ROCK[1], ANCIENT_ROCK[3]], 0.75 * scale, dir.clone().negate(), {
        h: hit,
        smoke: false,
        ring: false,
      }),
        kit.debris(pos, 9, 2.8, ANCIENT_ROCK[0], ANCIENT_ROCK[3], 46, {
          size: 3.2 * scale,
          up: 1.2,
          bounce: 0.4,
        }),
        kit.billow(pos, 4, 5.5 * scale, DUST[0], DUST[1], 40, 9, 0.35, 0.65),
        kit.spawn(8, (progress) =>
          kit.flare(pos, 16 * scale * (0.6 + 0.6 * easeOut(progress)), ANCIENT_GLOW[1], ANCIENT_GLOW[3], 0.6 * (1 - progress), hit.n),
        ),
        kit.spawn(18, (progress) =>
          drawHoop(
            kit,
            vec3(feet.x, 1, feet.z),
            Y_AXIS,
            6 + (30 + 4 * Math.min(4, hit.n)) * scale * easeOut(progress),
            (2 * (1 - progress) + 0.5) * scale,
            ANCIENT_GLOW[1],
            ANCIENT_GLOW[0],
            ANCIENT_GLOW[3],
            0.75 * (1 - progress) ** 1.3,
            {
              erode: progress * 0.5,
            },
          ),
        ),
        hit.n === 0 && fadingPool(kit, feet, (hit.t.radius || 12) * 1.6, SCORCH[0], SCORCH[1], 90, 0.5));
    },
    trail2(kit, pos, size, use, id) {
      kit.trail('dAPr' + use.id + '_' + id, pos, size * 0.28, ANCIENT_GLOW[1], ANCIENT_GLOW[0], 12);
    },
  }),
  // Air Slash: blue blades of air (bladeAt) from a wing, the hands or the mouth, sized by their 2D blob (0.4 of its long side, up to 46);
  // while none fly, a spinning blade with three swirling streaks at each of two parts, six streaks circling the body and a glow pool. A
  // hit: a strike hit (with its ring on even hits), a slash mark across the target at one of three angles, a ground ring, a pale gust
  // drifting on along the throw, and sparks flying on.
  AIR_SLASH = volley({
    colors: AIR_SLASH_COLORS,
    src: ['wing', 'hands', 'mouth'],
    lf: 7,
    r: 21,
    draw: bladeAt,
    tw: 0.3,
    tl: 12,
    fly: {
      round: 0.08,
      max: 400,
    },
    bigR: 0.4,
    bigMax: 46,
    ammo: (use, kit, palette, dir, frame) => {
      const user = use.f,
        grow = Math.min(1, use.age / 8),
        body = kit.body(user),
        reach = (user.radius || 12) * 1.5 + 8;
      for (let i = 0; i < 2; i++) {
        const source = partPoint(kit, user, sourcePart(kit, user, ['wing', 'hands', 'mouth'], i)),
          angle = frame * 0.5 + i * Math.PI;
        (bladeAt(
          kit,
          source.clone().addScaledVector(dir, 4),
          vec3(-Math.sin(angle), 0.3, Math.cos(angle)).normalize(),
          9 * grow,
          palette,
          frame,
          i,
          grow,
        ),
          kit.bloom(source, 12 * grow, palette[0], 0.25 * grow));
        for (let j = 0; j < 3; j++) {
          const swirl = angle + j * 2.1;
          kit.streak(
            source.clone().add(vec3(Math.cos(swirl) * 9, Math.sin(swirl * 1.3) * 4, Math.sin(swirl) * 9)),
            vec3(-Math.sin(swirl), 0.1, Math.cos(swirl)).normalize(),
            8,
            1.2,
            palette[1],
            palette[0],
            0.7 * grow,
          );
        }
      }
      for (let i = 0; i < 6; i++) {
        const angle = frame * 0.3 + i * 1.047,
          point = body.clone().add(vec3(Math.cos(angle) * reach * 0.8, kit.H(user) * (i / 6 - 0.2), Math.sin(angle) * reach * 0.8));
        kit.streak(point, vec3(-Math.sin(angle), 0.15, Math.cos(angle)).normalize(), 12, 1.4, palette[1], palette[0], 0.45 * grow);
      }
      kit.glowPool?.(body, reach * 1.3, palette[0], 0.14 * grow);
    },
    land(use, kit, hit, palette, pos, dir, scale) {
      (kit.strikeHit(pos, palette, 0.75 * scale, dir.clone().negate(), {
        h: hit,
        smoke: false,
        ring: hit.n % 2 === 0,
      }),
        slashMark(
          kit,
          pos,
          aim(kit, {
            f: use.f,
            t: hit.t,
          }),
          kit.H(hit.t) * 0.75,
          palette,
          0.4 + (hit.n % 3) * 0.7,
          22,
        ));
      const feet = kit.feet(hit.t);
      (kit.spawn(16, (progress) =>
        drawHoop(
          kit,
          vec3(feet.x, 1, feet.z),
          Y_AXIS,
          6 + 40 * scale * easeOut(progress),
          (2 * (1 - progress) + 0.6) * scale,
          palette[1],
          palette[0],
          palette[3],
          0.75 * (1 - progress) ** 1.3,
          {
            erode: progress * 0.5,
          },
        ),
      ),
        kit.billow(kit.feet(hit.t).setY(3), 3, 5 * scale, [214, 226, 240], [120, 140, 170], 30, 10, 0.25, 0.5, {
          drift: dir.clone().setY(0).multiplyScalar(0.5),
        }),
        kit.sparks(pos, 6, 4.5, palette[2], palette[1], 12, {
          dir: dir,
          spread: 0.4,
          len: 12,
          w: 1.4,
        }));
    },
  }),
  // Psycho Cut: pink blades (bladeAt) from the hands or face that get bigger with each hit (up to 1.65 times); while none fly, three blades
  // circle the parts (one fewer for each hit), with blooms, lights and a glow pool. A hit: a strike hit and a slash mark, both bigger with
  // each hit, the slash tilted the other way on odd hits; a ground ring, sparks flying on and, from the 3rd hit, a camera shake.
  PSYCHO_CUT = volley({
    colors: PSYCHO_CUT_COLORS,
    src: ['hands', 'face'],
    r: 21,
    draw: bladeAt,
    tw: 0.3,
    tl: 12,
    fly: {
      round: 0.12,
      max: 130,
    },
    bigR: 0.36,
    bigMax: 40,
    size: (use, hit) => 0.85 + 0.2 * Math.min(4, hit ? hit.n : use.hits.length),
    ammo(use, kit, palette, dir, frame) {
      const user = use.f,
        grow = Math.min(1, use.age / 8);
      for (let i = use.hits.length; i < 3; i++) {
        const source = partPoint(kit, user, sourcePart(kit, user, ['hands', 'face'], i)),
          angle = frame * 0.16 + i * 2.094,
          distance = 11 + 2.5 * i,
          point = source.clone().add(vec3(Math.cos(angle) * distance, Math.sin(angle) * distance * 0.7 + 3, Math.sin(angle) * distance));
        bladeAt(kit, point, vec3(Math.cos(angle + 1.57), 0, Math.sin(angle + 1.57)), (12 + i * 2.5) * grow, palette, frame, i, grow);
      }
      for (const i of [0, 1]) {
        const source = partPoint(kit, user, sourcePart(kit, user, ['hands', 'face'], i));
        (kit.bloom(source, 13, palette[0], 0.28 * grow), kit.light(source, palette[1], 0.6 * grow, 60));
      }
      kit.glowPool?.(kit.body(user), (user.radius || 12) * 2.4, palette[0], 0.14 * grow);
    },
    land(use, kit, hit, palette, pos, dir, scale) {
      const count = Math.min(4, hit.n),
        feet = kit.feet(hit.t);
      (kit.strikeHit(pos, palette, (0.65 + 0.12 * count) * scale, dir.clone().negate(), {
        h: hit,
        smoke: false,
      }),
        slashMark(
          kit,
          pos,
          aim(kit, {
            f: use.f,
            t: hit.t,
          }),
          kit.H(hit.t) * (0.62 + 0.1 * count),
          palette,
          hit.n % 2 ? -0.9 : 0.7,
          24,
        ),
        kit.spawn(18, (progress) =>
          drawHoop(
            kit,
            vec3(feet.x, 1, feet.z),
            Y_AXIS,
            6 + (34 + 8 * count) * scale * easeOut(progress),
            (2.2 * (1 - progress) + 0.6) * scale,
            palette[1],
            palette[0],
            palette[3],
            0.8 * (1 - progress) ** 1.3,
            {
              erode: progress * 0.5,
            },
          ),
        ),
        kit.sparks(pos, 8, 4.5, palette[2], palette[1], 14, {
          dir: dir,
          spread: 0.5,
          len: 10,
          w: 1.4,
        }),
        count >= 2 && shake(kit, 0.15 + 0.05 * count, pos));
    },
  }),
  // Dragon Darts: purple darts (dartAt) from the crown with long trails and a glow pool; while none fly, two darts float beside the crown
  // (the left one gone after the first hit, the right after the second). A hit: a strike hit, a dark and a glowing streak back along the
  // dart's path (up to 160) that wipe away over 20 frames, two rings along the path 3 frames apart, a ground ring, a camera shake and five
  // wisps rising around the target for 46 frames. A dart stays stuck for 14 frames.
  DRAGON_DARTS = volley({
    colors: [
      [120, 70, 236],
      [172, 132, 255],
      [212, 194, 255],
      [48, 20, 136],
    ],
    r: 10,
    src: ['crown'],
    lf: 4,
    draw: dartAt,
    tw: 0.8,
    tl: 22,
    stick: 14,
    glowF: 0.18,
    ammo: (use, kit, palette, dir, frame) => {
      const user = use.f,
        side = perp(dir),
        crown = kit.crown(user).addScaledVector(dir, 2),
        grow = Math.min(1, use.age / 8);
      for (const sign of [-1, 1])
        if (use.hits.length < (sign < 0 ? 1 : 2)) {
          const point = crown
            .clone()
            .addScaledVector(side, sign * 9)
            .add(vec3(0, Math.sin(frame * 0.2 + sign) * 2, 0));
          (dartAt(
            kit,
            point,
            dir
              .clone()
              .add(vec3(0, 0.4, 0))
              .normalize(),
            8 * grow,
            palette,
            frame,
            sign,
            grow,
          ),
            kit.glowPool?.(point, 16, palette[0], 0.15 * grow));
        }
    },
    land(use, kit, hit, palette, pos, dir, scale) {
      kit.strikeHit(pos, palette, 0.95 * scale, dir.clone().negate(), {
        h: hit,
      });
      const end = pos.clone(),
        start = pos.clone().addScaledVector(dir, -Math.min(160, kit.body(use.f).distanceTo(pos) * 0.95)),
        darkColor = mixColor(palette[3], [10, 4, 20], 0.4);
      kit.spawn(20, (progress) => {
        const fade = (1 - progress) ** 1.4,
          tail = easeOut(progress) * 0.9;
        (kit.tube(start, end, 4.5 * (1 - progress * 0.5), darkColor, darkColor, 0.55 * fade, {
          add: false,
          tail: tail,
          head: 1.2,
          scroll: 1,
          hot: 0,
        }),
          kit.tube(start, end, 3 * (1 - progress * 0.6), palette[1], palette[0], 0.7 * fade, {
            tail: tail,
            head: 1.2,
            scroll: 4,
            hot: 0.3,
          }));
      });
      for (let i = 0; i < 2; i++)
        after(kit, i * 3, () =>
          kit.spawn(14, (progress) =>
            drawHoop(
              kit,
              end.clone().addScaledVector(dir, -6 * i),
              dir,
              (6 + 26 * easeOut(progress)) * scale,
              (2 * (1 - progress) + 0.5) * scale,
              palette[1],
              palette[0],
              darkColor,
              0.8 * (1 - progress) ** 1.3,
              {
                erode: progress * 0.5,
              },
            ),
          ),
        );
      const target = hit.t,
        feet = kit.feet(target),
        radius = target.radius || 12;
      (kit.spawn(18, (progress) =>
        drawHoop(
          kit,
          vec3(feet.x, 1, feet.z),
          Y_AXIS,
          6 + 40 * scale * easeOut(progress),
          (2 * (1 - progress) + 0.5) * scale,
          palette[1],
          palette[0],
          darkColor,
          0.75 * (1 - progress) ** 1.3,
          {
            erode: progress * 0.5,
          },
        ),
      ),
        shake(kit, 0.2 + 0.2 * hitWeight(kit, hit), end),
        kit.spawn(46, (progress, age, seed) => {
          for (let i = 0; i < 5; i++) {
            const rise = (age * 0.03 + i / 5) % 1,
              angle = i * 1.26 + seed;
            kit.part(
              'wisp',
              vec3(
                feet.x + Math.cos(angle) * radius * 0.9,
                Math.max(0, target.z || 0) + kit.H(target) * (0.2 + 1 * rise),
                feet.z + Math.sin(angle) * radius * 0.9,
              ),
              6 * (1 - rise * 0.5),
              palette[0],
              palette[3],
              (1 - progress) * (1 - rise) * 0.8,
              {
                add: true,
                rot: angle + age * 0.05,
              },
            );
          }
        }));
    },
  }),
  // Water Shuriken: water stars (shurikenAt) from the hand or mouth with a glow pool; while none fly, a shuriken spins in front of the part
  // as drops spiral into it and, every 6 frames, a ring closes in on it. A hit: a strike hit, spray thrown back, a ring of twelve drops
  // splashing up around the target's feet for 26 frames, a ground ring and a dark wet splat on the ground for 90 frames; a shuriken stays
  // stuck for 22 frames.
  WATER_SHURIKEN = volley({
    colors: WATER_COLORS,
    src: ['hand', 'mouth'],
    r: 14,
    draw: shurikenAt,
    stick: 22,
    tw: 0.5,
    tl: 14,
    fly: {
      round: 0.3,
    },
    glowF: 0.14,
    ammo: (use, kit, palette, dir, frame) => {
      const source = partPoint(kit, use.f, sourcePart(kit, use.f, ['hand', 'mouth'])),
        centre = source
          .clone()
          .addScaledVector(dir, 6)
          .add(vec3(0, 3, 0)),
        grow = Math.min(1, use.age / 10);
      (shurikenAt(kit, centre, dir, 12 * grow, palette, frame, 0, grow), kit.glowPool?.(centre, 22, palette[0], 0.16 * grow));
      for (let i = 0; i < 8; i++) {
        const share = (frame * 0.06 + i / 8) % 1,
          angle = i * 0.785 + frame * 0.2,
          distance = 34 * (1 - share);
        kit.part(
          'drop',
          centre.clone().add(vec3(Math.cos(angle) * distance, Math.sin(angle * 1.3) * distance * 0.5, Math.sin(angle) * distance)),
          2.6,
          SPRAY_WHITE,
          palette[0],
          Math.sin(share * Math.PI),
          {
            add: false,
            rot: angle,
          },
        );
      }
      if (frame % 6 === 0) {
        const origin = centre.clone();
        kit.spawn(12, (progress) =>
          drawHoop(
            kit,
            origin,
            viewDir(dir),
            26 * (1 - 0.7 * progress),
            1.4,
            SPRAY_WHITE,
            palette[0],
            palette[3],
            0.6 * progress * grow,
            {},
          ),
        );
      }
    },
    land(use, kit, hit, palette, pos, dir, scale) {
      const target = hit.t,
        feet = kit.feet(target),
        radius = target.radius || 12,
        weight = hitWeight(kit, hit);
      (kit.strikeHit(pos, palette, 0.85 * scale, dir.clone().negate(), {
        h: hit,
        smoke: false,
      }),
        splashDrops(kit, pos, 18, 3.6, 32, SPRAY_WHITE, palette[0], {
          size: 3 * scale,
          dir: dir.clone().negate(),
        }),
        kit.spawn(26, (progress, age, seed) => {
          for (let i = 0; i < 12; i++) {
            const angle = i * 0.524 + seed,
              lift = Math.sin(Math.min(1, progress * 1.6) * Math.PI) * (16 + 14 * weight) * scale,
              distance = radius * (1 + 0.7 * easeOut(progress));
            kit.part(
              'drop',
              vec3(feet.x + Math.cos(angle) * distance, 1 + lift * (0.6 + 0.4 * kit.rnd(seed, i)), feet.z + Math.sin(angle) * distance),
              3.4 * scale * (1 - progress * 0.4),
              SPRAY_WHITE,
              palette[0],
              0.9 * (1 - progress * progress),
              {
                add: false,
                rot: angle,
              },
            );
          }
        }),
        kit.spawn(20, (progress) =>
          drawHoop(
            kit,
            vec3(feet.x, 1, feet.z),
            Y_AXIS,
            6 + 44 * scale * easeOut(progress),
            (2.4 * (1 - progress) + 0.6) * scale,
            SPRAY_WHITE,
            palette[0],
            palette[3],
            0.8 * (1 - progress) ** 1.3,
            {
              erode: progress * 0.5,
            },
          ),
        ));
      const rotation = kit.rnd(use.seed, hit.n + 40) * TAU;
      kit.spawn(90, (progress) =>
        drawDecal(
          kit,
          vec3(feet.x, 0.66, feet.z),
          radius * (1.6 + 0.4 * easeOut(progress * 5)),
          'splat',
          mixColor(palette[3], [20, 30, 50], 0.5),
          [14, 24, 44],
          0.55 * (1 - progress) ** 1.2,
          {
            rot: rotation,
            erode: 0.15 + progress * 0.4,
          },
        ),
      );
    },
  }),
  // Gear Grind: steel gears (drawGear) facing the camera, spinning one way or the other by their id, from 2D blobs split in two
  // (opts.fly.split), with solid trails; a stuck gear spins faster and throws gold sparks every other frame. While none fly, two gears turn
  // beside the user (one gone for each hit), and a shot that has to fly in starts beside it, on alternating sides. A hit: a gold strike
  // hit, bouncing gold sparks, a steel ground ring and a camera shake; a gear stays stuck for 34 frames.
  GEAR_GRIND = volley({
    colors: STEEL_COLORS,
    r: 14,
    tw: 0.3,
    tl: 12,
    tsolid: true,
    fly: {
      round: 0.3,
      split: true,
      max: 130,
    },
    bigR: 0.32,
    bigMax: 30,
    draw(kit, pos, dir, size, palette, frame, id, alpha = 1, stuck) {
      (drawGear(
        kit,
        pos,
        viewDir(dir),
        size,
        frame * (stuck ? 0.9 : 0.5) * ((typeof id == 'string' ? id.length : id || 0) % 2 ? 1 : -1),
        alpha,
      ),
        stuck &&
          frame % 2 === 0 &&
          alpha > 0.5 &&
          kit.sparks(pos, 3, 4, SPARK_GOLD[2], SPARK_GOLD[0], 12, {
            dir: vec3(0, 1, 0),
            spread: 1.2,
            len: 6,
          }));
    },
    ammo(use, kit, palette, dir, frame) {
      const user = use.f,
        side = perp(dir),
        radius = user.radius || 12,
        height = kit.H(user),
        grow = Math.min(1, use.age / 5);
      for (const sign of [-1, 1])
        use.hits.length > (sign < 0 ? 0 : 1) ||
          drawGear(
            kit,
            kit
              .body(user)
              .addScaledVector(side, sign * (radius + 11))
              .add(vec3(0, height * 0.25, 0)),
            viewDir(dir),
            8,
            sign * frame * 0.3,
            grow,
          );
    },
    from(use, kit, hit, dir) {
      const sign = hit.n % 2 ? 1 : -1;
      return kit
        .body(use.f)
        .addScaledVector(perp(dir), sign * ((use.f.radius || 12) + 11))
        .add(vec3(0, kit.H(use.f) * 0.25, 0));
    },
    stick: 34,
    land(use, kit, hit, palette, pos, dir, scale) {
      const feet = kit.feet(hit.t);
      (kit.strikeHit(pos, [SPARK_GOLD[3], SPARK_GOLD[0], SPARK_GOLD[0], [120, 60, 10]], 0.6 * scale, dir.clone().negate(), {
        h: hit,
        smoke: false,
      }),
        kit.sparks(pos, 14, 4.4, SPARK_GOLD[1], SPARK_GOLD[3], 20, {
          dir: vec3(0, 1, 0),
          spread: 1.4,
          len: 8,
          bounce: true,
        }),
        kit.spawn(16, (progress) =>
          drawHoop(
            kit,
            vec3(feet.x, 1, feet.z),
            Y_AXIS,
            6 + 36 * scale * easeOut(progress),
            (2 * (1 - progress) + 0.5) * scale,
            STEEL_COLORS[1],
            STEEL_COLORS[0],
            STEEL_COLORS[3],
            0.8 * (1 - progress) ** 1.3,
            {
              erode: progress * 0.5,
            },
          ),
        ),
        shake(kit, 0.2, pos));
    },
  }),
  // Psyshock: small pink crystals (crystalAt) from the hand or face; while none fly, six crystals fan over the part (fanAmmo). Each hit
  // leaves its crystal stuck in the target (data.stuck, drawn by watch each frame, with a pulsing ring at the target's feet) and makes a
  // small strike hit. When a hit from the 3rd on does at least 1.75 times the damage of the biggest earlier hit, or 6 frames after the move
  // ends, every stuck crystal bursts at once (psyshockBurst); later hits are small strike hits only (pointing along the throw, where the
  // others point back).
  PSYSHOCK = volley({
    colors: PSYCHIC_COLORS,
    r: 5,
    draw: crystalAt,
    src: ['hand', 'face'],
    ammo: fanAmmo(crystalAt, 6, 5.5, ['hand', 'face']),
    watch(use, kit, palette) {
      const data = use.data,
        frame = kit.frame,
        stuck = data.stuck;
      if (!stuck || !stuck.length || data.boomed) return;
      for (const crystal of stuck) crystalAt(kit, kit.body(crystal.t).add(crystal.off), crystal.d, crystal.r, palette, frame, crystal.i, 1);
      const target = stuck[0].t,
        pulse = 0.5 + 0.5 * Math.sin(frame * 0.6);
      (drawRing(
        kit,
        kit.feet(target).setY(0.8),
        Y_AXIS,
        (target.radius || 12) * (1.4 + 0.3 * pulse),
        palette[1],
        palette[0],
        0.5 + 0.3 * pulse,
        {
          scroll: 2,
        },
      ),
        !use.live && frame - use.ended > 6 && psyshockBurst(use, kit, target));
    },
    land(use, kit, hit, palette, pos, dir, scale) {
      const data = use.data,
        target = hit.t,
        // Compared with the biggest damage of the hits before this one (data.maxD is updated after).
        finalBlow = hit.n >= 2 && hit.d >= 1.75 * (data.maxD || 1e9);
      if (((data.maxD = Math.max(data.maxD || 0, hit.d || 0)), data.boomed)) {
        kit.strikeHit(pos, palette, 0.5 * scale, dir, {
          h: hit,
          smoke: false,
          ring: false,
        });
        return;
      }
      if (finalBlow) {
        psyshockBurst(use, kit, target);
        return;
      }
      ((data.stuck ||= []).push({
        t: target,
        off: pos.clone().sub(kit.body(target)).addScaledVector(dir, -3),
        d: dir.clone(),
        r: 5 * scale,
        i: hit.n,
      }),
        kit.strikeHit(pos, palette, 0.45 * scale, dir.clone().negate(), {
          h: hit,
          smoke: false,
          ring: false,
        }));
    },
  });
/**
 * Psyshock's burst on target (once; it sets data.boomed): a flare and shards at each stuck crystal, a dark strike hit on the body, a camera
 * shake, a ring facing the camera, eight crystals flying out for 12 frames and two ground waves 4 frames apart.
 */
function psyshockBurst(use, kit, target) {
  const data = use.data,
    palette = PSYCHIC_COLORS,
    stuck = data.stuck || [],
    body = kit.body(target),
    scale = sizeOf(kit, target),
    feet = kit.feet(target);
  data.boomed = true;
  for (const crystal of stuck) {
    const point = kit.body(crystal.t).add(crystal.off);
    (kit.flare(point, 10, palette[1], palette[0], 0.7),
      shards(kit, point, 4, 3, 24, palette[1], palette[3], {
        size: 2.8,
      }));
  }
  (kit.strikeHit(body, [palette[3], palette[0], palette[0], [70, 10, 60]], 1 * scale, null, {
    w: 0.6,
  }),
    shake(kit, 0.4, body),
    kit.spawn(18, (progress) =>
      drawHoop(
        kit,
        body,
        viewDir(aim(kit, use)),
        (8 + 40 * easeOut(progress)) * scale,
        (2.4 * (1 - progress) + 0.6) * scale,
        palette[0],
        palette[3],
        [60, 10, 50],
        0.8 * (1 - progress) ** 1.3,
        {
          erode: progress * 0.5,
        },
      ),
    ),
    kit.spawn(12, (progress, age, seed) => {
      for (let i = 0; i < 8; i++) {
        const angle = i * 0.785 + kit.rnd(seed, i),
          dir = vec3(Math.cos(angle), kit.srnd(seed, i + 9) * 0.6, Math.sin(angle)).normalize();
        crystalAt(
          kit,
          body.clone().addScaledVector(dir, (10 + 36 * easeOut(progress)) * scale),
          dir,
          3.6 * scale * (1 - progress * 0.5),
          palette,
          kit.frame,
          i,
          1 - progress * progress,
        );
      }
    }));
  for (let i = 0; i < 2; i++)
    after(kit, i * 4, () =>
      kit.spawn(20, (progress) =>
        kit.wave(
          vec3(feet.x, 0.9, feet.z),
          6 + (44 + 14 * i) * scale * easeOut(progress),
          palette[1],
          palette[0],
          0.8 * (1 - progress) ** 1.3,
          {
            erode: progress * 0.5,
          },
        ),
      ),
    );
}
// Mirror Move: pale blue glass in a gold frame (a colour pair).
const GLASS_COLORS = [
    [190, 226, 255],
    [226, 244, 255],
    [255, 255, 255],
    [90, 130, 190],
  ],
  FRAME_GOLD = [
    [226, 180, 90],
    [130, 90, 40],
  ],
  // Mirror Move: a tall oval mirror of pale glass in a gold frame grows over 8 frames in front of the user, facing the camera, at least as
  // tall as the user; a white shine slides across it, four stars twinkle round its edge, a gold ring circles it and every 18 frames a glint
  // sweeps over it, with a bloom and a glow pool on the ground. It fades over 10 frames after the move ends. A hit: a light blue beam from
  // the mirror to the target for 18 frames, a ring at the mirror, a camera shake, a strike hit and glowing shards. A use that ends with no
  // hit shatters the mirror instead: a flare, glass shards, gold chunks, sparks and a small shake, cracks over the pane for 8 frames and
  // ten glass shards lying on the ground below it for 80 frames, each flashing every 20 frames. All 2D lights and the 2D glow particles are
  // hidden.
  MIRROR_MOVE = {
    hideParticles: noGlare,
    hideLights: () => true,
    frame(use, kit) {
      const frame = kit.frame,
        user = use.f,
        fadeOut = use.live ? 0 : (frame - use.ended) / 10;
      if (fadeOut >= 1 || use.data.broke) return;
      const grow = easeOut(use.age / 8) * (1 - fadeOut),
        dir = aim(kit, use),
        faceDir = viewDir(dir),
        height = kit.H(user),
        radius = user.radius || 12,
        halfWidth = Math.max(22, radius * 2) * grow,
        halfHeight = Math.max(32, height * 1.05) * grow,
        feet = kit.feet(user);
      if (halfWidth < 1) return;
      const centre = vec3(feet.x, feet.y + halfHeight + 3, feet.z).addScaledVector(dir, radius + 18),
        quat = yAxisTo(faceDir);
      (kit.shape('disc', centre, [halfWidth, 1, halfHeight], quat, GLASS_COLORS[1], GLASS_COLORS[3], 0.85, {
        add: false,
        mode: 0,
        ...FULL_SWEEP,
        scroll: 0.3,
        tileU: 1,
        tileV: 1,
        seed: 0.2,
        hot: 0.2,
        erode: 0,
      }),
        solidShape(
          kit,
          'ring',
          centre.clone().addScaledVector(faceDir, 0.3),
          [halfWidth * 1.08, 1, halfHeight * 1.08],
          quat,
          FRAME_GOLD[0],
          FRAME_GOLD[1],
          1,
        ));
      const shine = (((use.age * 0.05) % 1) - 0.5) * 1.6,
        across = vec3(1, 0, 0).applyQuaternion(quat);
      kit.streak(
        centre
          .clone()
          .addScaledVector(across, shine * halfWidth * 0.6)
          .addScaledVector(faceDir, 0.8),
        vec3(0, 0, 1).applyQuaternion(quat).add(across.clone().multiplyScalar(0.4)).normalize(),
        halfHeight * 1.4,
        3,
        WHITE,
        GLASS_COLORS[1],
        0.6 * grow,
      );
      for (let i = 0; i < 4; i++) {
        const rise = (use.age * 0.04 + i / 4) % 1,
          angle = i * 1.57 + frame * 0.05;
        kit.part(
          'star',
          centre
            .clone()
            .addScaledVector(across, Math.cos(angle) * halfWidth * 1.2)
            .add(vec3(0, Math.sin(angle) * halfHeight * 1.1, 0))
            .addScaledVector(faceDir, 2),
          2 + 2 * rise,
          GLASS_COLORS[2],
          GLASS_COLORS[0],
          Math.sin(rise * Math.PI) * grow,
          {
            add: true,
            rot: frame * 0.1,
          },
        );
      }
      if (
        (drawHoop(
          kit,
          centre.clone().addScaledVector(faceDir, -0.4),
          faceDir,
          Math.max(halfWidth, halfHeight) * 1.16,
          2.2,
          FRAME_GOLD[0],
          FRAME_GOLD[1],
          [60, 40, 16],
          0.5 * grow,
          {
            scroll: 0.5,
          },
        ),
        use.age % 18 === 0)
      ) {
        const origin = centre.clone(),
          glintWidth = halfWidth,
          glintHeight = halfHeight;
        kit.spawn(14, (progress) =>
          kit.part(
            'glint',
            origin
              .clone()
              .addScaledVector(across, (progress - 0.5) * glintWidth * 1.4)
              .add(vec3(0, (0.5 - progress) * glintHeight * 0.8, 0))
              .addScaledVector(faceDir, 1.2),
            7 * Math.sin(progress * Math.PI),
            WHITE,
            GLASS_COLORS[1],
            0.9,
            {
              add: true,
              rot: progress,
            },
          ),
        );
      }
      (kit.bloom(centre, halfWidth * 1.4, GLASS_COLORS[0], 0.12 * grow),
        kit.glowPool?.(feet.clone().addScaledVector(dir, radius + 18), halfWidth * 1.6, GLASS_COLORS[0], 0.18 * grow),
        (use.data.pane = centre));
    },
    hit(use, kit, hit) {
      const user = use.f,
        target = hit.t,
        dir = aim(kit, {
          f: user,
          t: target,
        }),
        scale = sizeOf(kit, target),
        pane = (use.data.pane || kit.front(user, 1.5)).clone(),
        contact = near(kit, user, target, dir),
        beamColors = [
          [130, 196, 255],
          [196, 230, 255],
          [236, 248, 255],
          [50, 100, 190],
        ];
      (kit.spawn(18, (progress, age) => {
        const alpha = 1 - progress * progress;
        beamNow(kit, {}, beamColors, pane, contact, 8 * (1 - progress * 0.5), kit.frame, use.seed, alpha);
      }),
        kit.spawn(12, (progress) =>
          drawHoop(
            kit,
            pane,
            aim(kit, {
              f: user,
              t: target,
            }),
            12 + 26 * easeOut(progress),
            2 * (1 - progress) + 0.6,
            beamColors[1],
            beamColors[0],
            beamColors[3],
            0.8 * (1 - progress) ** 1.3,
            {
              erode: progress * 0.5,
            },
          ),
        ),
        shake(kit, 0.3, contact),
        kit.strikeHit(contact, beamColors, 1.2 * scale, dir, {
          h: hit,
        }),
        shards(kit, contact, 12, 3.4, 30, beamColors[2], beamColors[0], {
          size: 3 * scale,
          add: true,
        }));
    },
    end(use, kit) {
      const pane = use.data.pane;
      if (use.hits.length || !pane) return;
      use.data.broke = true;
      const faceDir = viewDir(aim(kit, use));
      (kit.flare(pane, 24, WHITE, GLASS_COLORS[1], 0.7),
        shards(kit, pane, 26, 2.8, 50, GLASS_COLORS[0], GLASS_COLORS[3], {
          size: 5.5,
          grav: 0.16,
        }),
        shards(kit, pane, 8, 2.2, 40, FRAME_GOLD[0], FRAME_GOLD[1], {
          size: 3.6,
          cell: 'chunk',
          w: 1,
          h: 1,
          grav: 0.2,
        }),
        kit.sparks(pane, 10, 3.4, GLASS_COLORS[2], GLASS_COLORS[0], 18, {
          spread: 1.4,
          len: 6,
        }),
        shake(kit, 0.15, pane));
      // The ground below the pane (the "- 0" changes nothing).
      const groundPos = vec3(pane.x, 0.7, pane.z - 0);
      (kit.spawn(80, (progress, age, seed) => {
        for (let i = 0; i < 10; i++) {
          const angle = kit.rnd(seed, i) * TAU,
            distance = 10 + 24 * kit.rnd(seed, i + 9);
          (kit.part(
            'shard',
            vec3(groundPos.x + Math.cos(angle) * distance, 1, groundPos.z + Math.sin(angle) * distance),
            3.2,
            GLASS_COLORS[0],
            GLASS_COLORS[3],
            progress > 0.7 ? (1 - progress) / 0.3 : 1,
            {
              add: false,
              rot: angle,
              w: 3,
              h: 5,
            },
          ),
            (age + i * 7) % 20 === 0 &&
              kit.flare(
                vec3(groundPos.x + Math.cos(angle) * distance, 2, groundPos.z + Math.sin(angle) * distance),
                6,
                WHITE,
                GLASS_COLORS[1],
                0.6,
                angle,
              ));
        }
      }),
        kit.spawn(8, (progress) =>
          kit.part(
            'cracks',
            pane.clone().addScaledVector(faceDir, 1),
            22 * (1 + 0.2 * progress),
            GLASS_COLORS[2],
            GLASS_COLORS[0],
            0.8 * (1 - progress),
            {
              add: true,
            },
          ),
        ));
    },
  },
  // Metronome: the types whose colours the fingertip cycles through, and the finger's colour pairs (skin and a pink tip).
  METRONOME_TYPES = ['fire', 'water', 'grass', 'electric', 'psychic', 'ice', 'dragon', 'fairy'],
  FINGER_COLORS = [
    [255, 236, 205],
    [196, 150, 110],
  ],
  FINGERTIP_COLORS = [
    [255, 140, 160],
    [190, 80, 100],
  ],
  // Fighter → true once its Metronome use has called a move; cleared when a new Metronome use starts.
  metronomeCalled = new WeakMap(),
  // Metronome: a big wagging finger (a pale fist, a finger and a pink tip, with a trail at the tip) above the user's raised hand, or above
  // its crown, rocking side to side; the tip glows in a type colour that moves on at the end of each swing, and while no move has been
  // called each swing ends with a small burst and sparks at the tip in the next type's colours. Eight stars, one per type, rise around the
  // user over a tan ring at its feet. The move counts as called once the use has a hit, the user has moved more than 16 px, or
  // user.lastUsed shows another move used since the start: then metronomeFlourish plays, the finger fades over 10 frames and keep leaves
  // the user's 2D visuals shown (metronomeCalled). A use that ends uncalled fades the same way and plays the flourish at its end. A hit is
  // a tan strike hit at the target's near side.
  METRONOME = {
    keep: (visual) => metronomeCalled.get(visual.own) === true,
    start(use) {
      ((use.data.lu = {
        ...(use.f.lastUsed || {}),
      }),
        (use.data.p0 = [use.f.x, use.f.y]),
        metronomeCalled.delete(use.f));
    },
    frame(use, kit) {
      const user = use.f,
        frame = kit.frame,
        data = use.data;
      if (use.live && data.called == null) {
        const lastUsed = user.lastUsed || {},
          startUsed = data.lu || {};
        let changed = use.hits.length > 0 || Math.hypot(user.x - data.p0[0], user.y - data.p0[1]) > 16;
        for (const moveName in lastUsed) moveName !== use.name && lastUsed[moveName] !== startUsed[moveName] && (changed = true);
        changed && ((data.called = frame), metronomeCalled.set(user, true), metronomeFlourish(use, kit));
      }
      const fadeOut = data.called != null ? (frame - data.called) / 10 : use.live ? 0 : (frame - use.ended) / 10;
      if (fadeOut >= 1) return;
      const dir = aim(kit, use),
        // faceDir is not used.
        faceDir = viewDir(dir),
        faceQuat = show(dir),
        height = kit.H(user),
        alpha = Math.min(1, use.age / 6) * (1 - fadeOut),
        wag = Math.sin(use.age * 0.42) * 0.55,
        scale = Math.max(1.6, height / 24),
        base = hasHandUp(kit, user) ? kit.hand(user).add(vec3(0, 3 * scale, 0)) : kit.crown(user).add(vec3(0, 5, 0)),
        quat = roll(faceQuat, wag),
        up = vec3(0, 1, 0).applyQuaternion(quat),
        hand = base.clone().addScaledVector(up, 7 * scale),
        tip = hand.clone().addScaledVector(up, 18 * scale);
      (solidShape(kit, 'ball', hand, [7 * scale, 6.5 * scale, 5 * scale], quat, FINGER_COLORS[0], FINGER_COLORS[1], alpha),
        solidTube(kit, hand, tip, 2.8 * scale, FINGER_COLORS[0], FINGER_COLORS[1], alpha),
        solidShape(kit, 'ball', tip, 3 * scale, null, FINGERTIP_COLORS[0], FINGERTIP_COLORS[1], alpha),
        kit.trail('dMt' + use.id, tip, 2.4 * scale, [255, 236, 200], NORMAL_COLORS[0], 10));
      const palette = paletteOf(METRONOME_TYPES[((data.tick ?? 0) + (use.seed >> 3)) % METRONOME_TYPES.length]);
      (kit.bloom(tip, 6 * scale, palette[0], 0.16 * alpha), kit.light(tip, palette[1], 0.6 * alpha, 60));
      // The swing count: it goes up each time the wag (a sine of age × 0.42) reaches an end of its swing.
      const tick = Math.floor((use.age * 0.42) / Math.PI + 0.5);
      if (use.live && data.called == null && tick !== data.tick) {
        data.tick = tick;
        const tickPalette = paletteOf(METRONOME_TYPES[(tick + (use.seed >> 3)) % METRONOME_TYPES.length]);
        (kit.strikeHit(tip, [tickPalette[3], tickPalette[0], tickPalette[0], tickPalette[3]], 0.4, null, {
          ring: false,
          smoke: false,
          w: 0.2,
        }),
          kit.sparks(tip, 6, 3, tickPalette[1], tickPalette[0], 16, {
            up: 0.6,
          }));
      }
      for (let i = 0; i < 8; i++) {
        const angle = i * 0.785 + frame * 0.06,
          starPalette = paletteOf(METRONOME_TYPES[i]),
          rise = (frame * 0.02 + i * 0.37) % 1;
        kit.part(
          'star',
          vec3(
            user.x + Math.cos(angle) * ((user.radius || 12) * 1.9 + 8),
            3 + rise * height,
            user.y + Math.sin(angle) * ((user.radius || 12) * 1.9 + 8),
          ),
          3,
          starPalette[1],
          starPalette[0],
          alpha * Math.sin(rise * Math.PI),
          {
            add: true,
            rot: frame * 0.1 + i,
          },
        );
      }
      drawRing(kit, kit.feet(user).setY(0.8), Y_AXIS, (user.radius || 12) * 1.9 + 8, NORMAL_COLORS[1], NORMAL_COLORS[0], 0.4 * alpha, {
        scroll: 1,
      });
    },
    hit(use, kit, hit) {
      const user = use.f,
        target = hit.t,
        dir = aim(kit, {
          f: user,
          t: target,
        });
      kit.strikeHit(near(kit, user, target, dir), NORMAL_COLORS, 1 * sizeOf(kit, target), dir, {
        h: hit,
      });
    },
    end(use, kit) {
      use.data.called == null && metronomeFlourish(use, kit);
    },
  };
/**
 * Metronome's flourish: sparks in four type colours 22 above the user's head, a ring of eight tan stars facing the camera and a tan ground
 * wave.
 */
function metronomeFlourish(use, kit) {
  const user = use.f,
    above = kit.feet(user).add(vec3(0, kit.H(user) + 22, 0));
  for (let i = 0; i < 4; i++) {
    const palette = paletteOf(METRONOME_TYPES[(i * 2 + (use.seed >> 3)) % METRONOME_TYPES.length]);
    kit.sparks(above, 5, 3.4, palette[2], palette[0], 22, {
      up: 0.5,
    });
  }
  (starRing(kit, above, 8, 22, NORMAL_COLORS[2], NORMAL_COLORS[0], 24, show(aim(kit, use))),
    kit.spawn(16, (progress) =>
      kit.wave(kit.feet(user).setY(0.9), 6 + 36 * easeOut(progress), NORMAL_COLORS[1], NORMAL_COLORS[0], 0.7 * (1 - progress) ** 1.3, {
        erode: progress * 0.5,
      }),
    ));
}
// The moves, by name.
const CUSTOM = {
  Moonblast: MOONBLAST,
  'Fire Blast': FIRE_BLAST,
  'Water Shuriken': WATER_SHURIKEN,
  'Air Slash': AIR_SLASH,
  'Sludge Bomb': SLUDGE_BOMB,
  'Psycho Cut': PSYCHO_CUT,
  'Seed Bomb': SEED_BOMB,
  'Dragon Darts': DRAGON_DARTS,
  'Focus Blast': FOCUS_BLAST,
  'Ancient Power': ANCIENT_POWER,
  'Electro Ball': ELECTRO_BALL,
  'Rock Wrecker': ROCK_WRECKER,
  'Pin Missile': PIN_MISSILE,
  'Water Pulse': WATER_PULSE,
  'Energy Ball': ENERGY_BALL,
  'Mud Bomb': MUD_BOMB,
  'Tri Attack': TRI_ATTACK,
  'Mirror Move': MIRROR_MOVE,
  'Gunk Shot': GUNK_SHOT,
  Swift: SWIFT,
  'Egg Bomb': EGG_BOMB,
  'Spit Up': SPIT_UP,
  'Bullet Seed': BULLET_SEED,
  'Pollen Puff': POLLEN_PUFF,
  'Ice Shard': ICE_SHARD,
  Psyshock: PSYSHOCK,
  'Gear Grind': GEAR_GRIND,
  'Razor Leaf': RAZOR_LEAF,
  'Pay Day': flatIfOwn(PAY_DAY),
  'Dragon Rage': DRAGON_RAGE,
  Metronome: METRONOME,
  'Sonic Boom': SONIC_BOOM,
};
export {
  CUSTOM,
  bladeAt,
  blast,
  crystalAt,
  dartAt,
  fanAmmo,
  fireBall,
  focusBall,
  hurl,
  leafAt,
  leafBall,
  moonBall,
  needleAt,
  noGlare,
  pop,
  sludgeBall,
  ringAmmo as ring,
  rockAt,
  scar,
  seedAt,
  shards,
  sparkBall,
  starAt,
  volley,
  waterBall,
};
