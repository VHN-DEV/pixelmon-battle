// Custom 3D moves, family E: 35 beam, breath, sound and mind moves. The moves: Psychic, Dark Pulse, Ice Beam, Thunderbolt,
// Extrasensory, Hydro Pump, Giga Drain, Flash Cannon, Overheat, Leaf Storm, Hex, Power Gem, Dragon Pulse, Solar Beam, Silver Wind,
// Sing, Shock Wave, Hyper Voice, Snipe Shot, Razor Wind, Freeze-Dry, Scald, Clanging Scales, Supersonic, Icy Wind, Sleep Powder,
// Spore, Bug Buzz, Dragon Breath, Water Gun, Mud Shot, Perish Song, Metal Sound, Blast Burn and Hydro Cannon.
// Who uses it: moves/table.js merges CUSTOM into both MOVES3D and MOVES3D_V2 (after custom/v2.js, v2b.js and famA–famD, before
// famF.js, famG.js and rend.js), and no file merged later defines these moves again, so all 35 defs are the ones moves/index.js
// plays in the game. famH.js is the only other importer: it builds moves with beam, powder, sound and bolt and draws with
// iceDraw, darkDraw, drainDraw, iceCharge and darkCharge. The other exports are imported by no file.
// The def builders: beam (a beam that follows the 2D move's beam line: charge, release, the beam, a floor effect, hits),
// waterBeam (beam with the water parts), breath (a widening cone of breath, wind or powder; fireCone and powder build on it),
// sound (rings of sound rolling to the target), mind (a psychic grip on the target) and bolt (lightning); Leaf Storm, Freeze-Dry,
// Icy Wind, Silver Wind, Hex, Snipe Shot, Razor Wind and Perish Song are single defs. Two Maps live on use.data, both keyed by a
// 2D blob's visual and holding where its front along the user-to-target line was when first seen, so a blob counts as a beam
// only once it has grown 14 px past that: segGrow (for segment, the front itself) and fronts (for frontSegment, { a0: front }).
// Local helpers: axes, rotations and colours (X_AXIS, Y_AXIS, Z_AXIS, WHITE, TAU, paletteFor, yAxisTo, xAxisTo, flatYaw,
// showAxis, FULL_SWEEP and the colour pairs ICE_ROCK to GREY_SMOKE), drawing (drawRing, drawFlatRing, drawDisc, drawLens,
// coatBody, tubeCircle, drawTube, lineFrame, glowPool, drawDecal, drawHoop, jaggedRing, drawNote, drawNoteStream, drawGem,
// forkBolt, drawLightning), small helpers (stageSignature, shake, hitWeight, shellRadius), points on fighters (hasHighHand,
// fromOf, overHead, castPoint, nearerAnchor, shotPoint), effects on fighters (throwShards, splashDrops, encaseInIce, sleepZs,
// dizzyStars, statDrop), the 2D beam line (segment, frontSegment), and per element the beam draw, charge, hit and floor parts
// (ice, water and mud, dark, steel, solar, dragon, gem, drain, dragon breath), breathCharge, breathHit, FELL_ASLEEP,
// freezeHitFor, soundMiss. Not used: Z_AXIS, DRAGON_COLORS, NORMAL_COLORS, BUG_COLORS, flameDrawFor and flameHit.
// Each move is a set of hooks (see moves/index.js: use is the move in progress, with user f, target t, data, seed, age, live,
// hits, blobs and beam from track). A palette is [main, light, hot (near white), dark], like the kit's TYPE palettes; a colour
// pair is [colorA, colorB] for one kit drawing.

import * as THREE from '/vendor/three/three.bundle.js';
import { V as vec3, pal as paletteOf, clamp01, easeOut, mixc as mixColor } from '/view3d/moves/kit.js';
import { aim, facing, show, roll, perp, after } from '/view3d/moves/arch.js';
import { sizeOf, gather, beamNow } from '/view3d/moves/custom/v2.js';
// The world axes (Z_AXIS is not used), white and a full turn (radians).
const X_AXIS = new THREE.Vector3(1, 0, 0),
  Y_AXIS = new THREE.Vector3(0, 1, 0),
  Z_AXIS = new THREE.Vector3(0, 0, 1),
  WHITE = [255, 255, 255],
  TAU = Math.PI * 2,
  // The palette of a builder's def: opts.colors, else the palette of opts.type, else of the move's own type (as in arch.js).
  paletteFor = (opts, use) => opts.colors || paletteOf(opts.type || use.move?.type),
  // The rotations that turn +y, or +x, to dir (a unit vector).
  yAxisTo = (dir) => new THREE.Quaternion().setFromUnitVectors(Y_AXIS, dir),
  xAxisTo = (dir) => new THREE.Quaternion().setFromUnitVectors(X_AXIS, dir),
  // A quarter turn about x (a slash arc, drawn in its local x-y plane, then lies flat on the ground), then a turn by angle about
  // the vertical.
  flatYaw = (angle) =>
    new THREE.Quaternion().setFromAxisAngle(Y_AXIS, angle).multiply(new THREE.Quaternion().setFromAxisAngle(X_AXIS, Math.PI / 2)),
  /**
   * The axis for a ring that should stand square to dir: dir laid flat and reversed (pointing back at the user), bent up a little
   * (0.2) and toward world +z (0.9, down the 2D board), so the ring turns its face to the viewer instead of showing its edge. Like
   * arch.js show, but the axis itself, not a rotation. Falls back to world +z when the two nearly cancel.
   */
  showAxis = (dir) => {
    const axis = dir
      .clone()
      .setY(0)
      .normalize()
      .negate()
      .add(vec3(0, 0.2, 0.9));
    return (axis.lengthSq() < 0.05 && axis.set(0, 0, 1), axis.normalize());
  },
  // Mesh head and tail options that show the whole shape, none of it swept away (the defaults of kit.wave, kit.pool and kit.hoop).
  FULL_SWEEP = {
    head: 9,
    tail: -9,
  },
  /**
   * A flat ring (the kit's 'ring' mesh) of radius around pos, square to axis. Additive unless opts.add is false; opts: scroll (0.8),
   * tileU (1), seed, hot (0.4), erode. Not drawn at radius 0.3 or less, or alpha 0.01 or less. drawRing in famA.js and famB.js is
   * the same but for hot (0.3 there) and tileU (always 1 there).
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
  // drawRing lying level (square to the vertical), as on the ground.
  drawFlatRing = (kit, pos, radius, colorA, colorB, alpha, opts = {}) => drawRing(kit, pos, Y_AXIS, radius, colorA, colorB, alpha, opts),
  // A level disc (the kit's 'disc' mesh, as kit.pool draws), not additive unless opts.add; opts: scroll (0.2), seed, hot (0.4),
  // erode. Not drawn at alpha 0.01 or less.
  drawDisc = (kit, pos, radius, colorA, colorB, alpha, opts = {}) => {
    alpha > 0.01 &&
      kit.shape('disc', pos, [radius, 1, radius], null, colorA, colorB, alpha, {
        add: !!opts.add,
        mode: 0,
        ...FULL_SWEEP,
        scroll: opts.scroll ?? 0.2,
        tileU: 1,
        tileV: 1,
        seed: opts.seed ?? 0,
        hot: opts.hot ?? 0.4,
        erode: opts.erode ?? 0,
      });
  },
  // A ball shell (mode 2, the look of kit.shell) squashed along axis to opts.flat (0.2) of its size: a thin lens square to axis.
  // Additive unless opts.add is false; opts: scroll (0.6), seed, hot (0.2), erode.
  drawLens = (kit, pos, axis, size, colorA, colorB, alpha, opts = {}) => {
    alpha > 0.01 &&
      kit.shape('ball', pos, [size, size * (opts.flat ?? 0.2), size], yAxisTo(axis), colorA, colorB, alpha, {
        add: opts.add !== false,
        mode: 2,
        scroll: opts.scroll ?? 0.6,
        tileU: 2,
        tileV: 2,
        seed: opts.seed ?? 0,
        hot: opts.hot ?? 0.2,
        erode: opts.erode ?? 0,
      });
  },
  // A coat of colour over the fighter's body for life frames: a solid (not additive) orb as wide as its body, fading and eroding away.
  coatBody = (kit, fighter, colorA, colorB, life = 9, alpha = 0.5) =>
    kit.spawn(life, (progress) =>
      kit.orb(
        kit.body(fighter),
        Math.max((fighter.radius || 12) * 1.1, kit.H(fighter) * 0.5),
        colorA,
        colorB,
        alpha * (1 - progress * progress),
        {
          add: false,
          hot: 0,
          erode: 0.12 + 0.3 * progress,
          scroll: 2,
        },
      ),
    );
// A circle of radius made of segments tubes (kit.tube), in the x-z plane of quat, around centre. opts: scroll (4), hot (0.5).
function tubeCircle(kit, centre, quat, radius, thickness, colorA, colorB, alpha, segments = 14, opts = {}) {
  if (alpha <= 0.02) return;
  let previous = null;
  for (let i = 0; i <= segments; i++) {
    const angle = (i * TAU) / segments,
      point = vec3(Math.cos(angle) * radius, 0, Math.sin(angle) * radius)
        .applyQuaternion(quat)
        .add(centre);
    (previous &&
      kit.tube(previous, point, thickness, colorA, colorB, alpha, {
        scroll: opts.scroll ?? 4,
        hot: opts.hot ?? 0.5,
        tileU: 0.5,
      }),
      (previous = point));
  }
}
/**
 * A tube mesh from from along dir (a unit vector) for length. Unlike kit.tube it is not additive unless opts.add, its look (opts.mode,
 * 1) can be changed, and hot is 0.2 by default; opts also: scroll (2.4), tileU (one tile per 36 units), tileV, seed, erode.
 */
const drawTube = (kit, from, dir, length, radius, colorA, colorB, alpha, opts = {}) =>
    kit.shape('tube', from, [length, radius, radius], xAxisTo(dir), colorA, colorB, alpha, {
      add: !!opts.add,
      mode: opts.mode ?? 1,
      head: 1.2,
      tail: -0.3,
      scroll: opts.scroll ?? 2.4,
      tileU: opts.tileU ?? Math.max(1, length / 36),
      tileV: opts.tileV ?? 1,
      seed: opts.seed ?? 0,
      hot: opts.hot ?? 0.2,
      erode: opts.erode ?? 0,
    }),
  /**
   * The frame of the line from from to to, or null when it is shorter than 2: U its unit direction, L its length, N1 a side axis
   * (U × up, or +x when the line is nearly vertical), N2 a second axis (U × N1, pointing down when the line is level) and
   * at(along, angle, offset), the point along the line moved offset away from it, at angle round it from N1 toward N2.
   */
  lineFrame = (from, to) => {
    const dir = to.clone().sub(from),
      length = dir.length();
    if (length < 2) return null;
    dir.multiplyScalar(1 / length);
    const side = vec3().crossVectors(dir, Y_AXIS);
    (side.lengthSq() < 0.01 && side.set(1, 0, 0), side.normalize());
    const normal = vec3().crossVectors(dir, side);
    return {
      U: dir,
      L: length,
      N1: side,
      N2: normal,
      at: (along, angle = 0, offset = 0) =>
        from
          .clone()
          .addScaledVector(dir, along)
          .addScaledVector(side, Math.cos(angle) * offset)
          .addScaledVector(normal, Math.sin(angle) * offset),
    };
  },
  // A number that changes when a fighter's stat stages change: each stage times a weight from its name (length + first char code).
  // Two changes can cancel out. The same as in custom/f.js.
  stageSignature = (fighter) => {
    let sum = 0;
    const stages = fighter.stages || {};
    for (const stat in stages) sum += (stages[stat] || 0) * (stat.length + stat.charCodeAt(0));
    return sum;
  },
  // Shakes the camera (kit.cam, if there is one). kit.cam takes only the power; pos is passed but not used. Unlike shake in v2.js,
  // even a tiny power is passed on, and it is not capped at 1.
  shake = (kit, power, pos) => {
    try {
      kit.cam?.(power, pos);
    } catch {}
  },
  // How heavy a hit looks (kit.weight, 0–1), or 0.5 if the kit has no weight or it fails. The same as in famC.js.
  hitWeight = (kit, hit) => {
    try {
      return kit.weight ? kit.weight(hit) : 0.5;
    } catch {
      return 0.5;
    }
  },
  // A soft glow on the ground under pos (kit.glowPool), alpha capped at 0.3; skipped at alpha 0.01 or less.
  glowPool = (kit, pos, radius, color, alpha) => {
    alpha > 0.01 && kit.glowPool?.(pos, radius, color, Math.min(0.3, alpha));
  },
  // A decal of cell (cracks, splat…) lying at pos (kit.decal); skipped at alpha 0.01 or less.
  drawDecal = (kit, pos, radius, cell, colorA, colorB, alpha, opts) => {
    alpha > 0.01 && kit.decal?.(pos, radius, cell, colorA, colorB, alpha, opts);
  },
  /**
   * A glowing ring (kit.hoop) square to axis at pos, over a wider, fainter ring of darkColor (1.04 × radius, 1.6 × thickness, 0.7 ×
   * alpha, not additive). opts: erode (0.1), hot (0.4), scroll (1.6; the dark ring 1). Not drawn under radius 0.5 or alpha 0.02.
   * drawRing in v2.js is the same with the dark ring 1.8 × thick at 0.6 × alpha (always scrolling at 1) and hot 0.35. A kit
   * without hoop would get a plain drawRing instead, but the kit always has one.
   */
  drawHoop = (kit, pos, axis, radius, thickness, colorA, colorB, darkColor, alpha, opts = {}) => {
    radius < 0.5 ||
      alpha < 0.02 ||
      (kit.hoop
        ? (kit.hoop(pos, axis, radius * 1.04, thickness * 1.6, darkColor, darkColor, alpha * 0.7, {
            add: false,
            hot: 0,
            erode: opts.erode ?? 0.1,
            scroll: opts.scroll ?? 1,
          }),
          kit.hoop(pos, axis, radius, thickness, colorA, colorB, alpha, {
            hot: opts.hot ?? 0.4,
            erode: opts.erode ?? 0.1,
            scroll: opts.scroll ?? 1.6,
          }))
        : drawRing(kit, pos, axis, radius, colorA, colorB, alpha, opts));
  };
// Whether the fighter has a hand anchor (the right one, else the left) more than 0.3 of its height above its feet. Unlike
// hasHighHand in famA.js, the model also needs a foot anchor (footL or footR).
function hasHighHand(kit, fighter) {
  const hand = kit.at(fighter, 'handR') || kit.at(fighter, 'handL');
  return !hand || !(kit.at(fighter, 'footL') || kit.at(fighter, 'footR'))
    ? false
    : hand.y - Math.max(0, fighter.z || 0) > kit.H(fighter) * 0.3;
}
/**
 * Where a fighter shown as a flat card fires its beam from, into out: where its 2D beam starts, else where its move says it leaves
 * (pbShotFrom: Pheromosa's foot, engine patch 19), else just in front of the head as it is drawn. (kit.mouth only guesses from the
 * height of the body.) A board point on the picture is that far beside and above the feet, on the card, which faces the camera.
 */
function shotFrom(kit, fighter, out) {
  const beam = kit.b.beams.find((other) => other.owner === fighter && other.alive),
    head = fighter.pt('head'),
    from = beam
      ? { x: beam.x0, y: beam.y0 }
      : fighter.lastMove?.pbShotFrom?.(fighter) || { x: head.x + Math.cos(fighter.ang) * 3, y: head.y + Math.sin(fighter.ang) * 3 },
    camera = kit.env.vfx.env.camera.position,
    turn = Math.atan2(camera.x - fighter.x, camera.z - fighter.y),
    beside = from.x - fighter.x;
  return out.set(fighter.x + beside * Math.cos(turn), Math.max(0, fighter.y - from.y), fighter.y - beside * Math.sin(turn));
}
/**
 * The point a move starts from on the fighter, named by part (the defs' opts.from), into out: face, brow (0.4 of the way from the
 * face to the crown), crown, chest, body; hand, handFace or handChest (the hand nearer the opponent when the fighter holds one high,
 * see hasHighHand, else the mouth, face or chest); wing (the wing nearer the opponent), wingL or wingR (that wing, else the other
 * one; the mouth without wings); shot (see shotFrom); anything else the mouth. v2.js fromOf does the same job with another set of parts.
 */
function fromOf(kit, fighter, part = 'mouth', out = vec3()) {
  switch (part) {
    case 'face':
      return kit.head(fighter, out);
    case 'shot':
      return kit.at(fighter, 'mouth', out) || shotFrom(kit, fighter, out);
    case 'brow': {
      const crown = kit.crown(fighter, vec3());
      return kit.head(fighter, out).lerp(crown, 0.4);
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
    case 'handChest':
      return hasHighHand(kit, fighter) ? kit.hand(fighter, void 0, out) : kit.chest(fighter, out);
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
// A point just over the head: 0.3 of the way from the crown to the face, 3 higher. Thunderbolt's charge sits there.
const overHead = (kit, fighter) =>
    kit
      .crown(fighter)
      .lerp(kit.head(fighter), 0.3)
      .add(vec3(0, 3, 0)),
  // Where Hex's wisps leave the user: its hand when held high (hasHighHand), else its nearer wing, else its face.
  castPoint = (kit, fighter) =>
    hasHighHand(kit, fighter)
      ? kit.hand(fighter)
      : kit.at(fighter, 'wingR') || kit.at(fighter, 'wingL')
        ? fromOf(kit, fighter, 'wing')
        : kit.head(fighter);
// Of two anchor names, the one whose point is nearer the fighter's opponent (with no opponent, nearer a point 50 ahead of it). When
// the model lacks one of them, the other name (nameB when it lacks both). The same as in famB.js.
function nearerAnchor(kit, fighter, nameA, nameB) {
  const pointA = kit.at(fighter, nameA, vec3()),
    pointB = kit.at(fighter, nameB, vec3());
  if (!pointA || !pointB) return pointA ? nameA : nameB;
  const opponent = fighter.opp,
    targetX = opponent ? opponent.x : fighter.x + Math.cos(fighter.ang) * 50,
    targetZ = opponent ? opponent.y : fighter.y + Math.sin(fighter.ang) * 50;
  return Math.hypot(pointA.x - targetX, pointA.z - targetZ) <= Math.hypot(pointB.x - targetX, pointB.z - targetZ) ? nameA : nameB;
}
// Colour pairs [light, dark]: pale blue ice, snow, pale blue-white mist (the default puffs of a breath), brown scorch marks, gravel
// and grey smoke; FOAM is the white of water foam.
const ICE_ROCK = [
    [206, 238, 255],
    [56, 132, 226],
  ],
  SNOW = [
    [246, 252, 255],
    [168, 214, 250],
  ],
  MIST = [
    [228, 240, 252],
    [96, 142, 200],
  ],
  FOAM = [240, 250, 255],
  SCORCH = [
    [52, 36, 24],
    [22, 15, 10],
  ],
  GRAVEL = [
    [198, 164, 116],
    [56, 38, 24],
  ],
  GREY_SMOKE = [
    [120, 120, 128],
    [40, 40, 48],
  ];
/**
 * count glowing shards (opts.cell, default 'shard' sprites in palette[2] fading to palette[0]) bursting out of pos for life frames:
 * any way but nearly straight up or down, biased upward, slowing 10% a frame, falling (opts.grav, 0.1; no caller passes it), kept
 * above y = 1, spinning and fading out. opts.size (2.6) sets their size; additive unless opts.add is false. throwShards in v2b.js
 * is the same without opts.cell and opts.add.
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
 * 0.17; no caller passes it) and fading; a drop is not drawn once it falls below y = 0.8. They are opts.cell sprites (default
 * 'drop'; 'chunk' ones also spin), every fourth a 'dot', from opts.foam (default FOAM) to palette[0], solid. opts.size: 2.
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
              rot: cell === 'chunk' ? angle + age * 0.2 : 0,
            },
          ));
    }
  });
}
/**
 * Freezes the fighter over for life frames: seven ice spikes grow out of the ground around its feet in 6 frames (leaning out, a glint
 * on their tips now and then), on a frosty disc; a pale blue shell closes over its body in 9 frames, with six smaller spikes growing
 * out of it one after another and a glint every 10 frames. All of it fades over the last 15%. 5 frames before the end it shatters:
 * ice shards (palette) and a mist puff. scale sizes the spikes; seed varies them.
 */
function encaseInIce(kit, fighter, palette, life = 50, scale = 1, seed = 1) {
  (kit.spawn(life, (progress, age) => {
    const feet = kit.feet(fighter),
      feetHeight = Math.max(0, fighter.z || 0),
      radius = fighter.radius || 12,
      height = kit.H(fighter),
      grow = easeOut(age / 6),
      fade = progress > 0.85 ? (1 - progress) / 0.15 : 1;
    for (let i = 0; i < 7; i++) {
      const variation = kit.rnd(seed, i),
        angle = i * 0.898 + variation * 0.5,
        spikeHeight = height * (0.42 + 0.5 * variation) * scale * grow,
        spikeDir = vec3(Math.cos(angle) * 0.4, 1, Math.sin(angle) * 0.4).normalize(),
        base = vec3(feet.x + Math.cos(angle) * radius * 1.05, feetHeight - 0.5, feet.z + Math.sin(angle) * radius * 1.05);
      (kit.spire(base, spikeDir, spikeHeight * 0.2 + 1.6, spikeHeight, ICE_ROCK[0], ICE_ROCK[1], 0.92 * fade, {
        seed: i * 0.31,
      }),
        (age + i * 5) % 16 < 4 && kit.flare(base.clone().addScaledVector(spikeDir, spikeHeight), 3.4, WHITE, palette[0], 0.8 * fade, i));
    }
    drawDisc(kit, vec3(feet.x, 0.7, feet.z), radius * (1.4 + 0.9 * grow), [176, 216, 248], [64, 124, 200], 0.55 * fade, {
      erode: 0.42,
    });
    const body = kit.body(fighter),
      shellGrow = easeOut(age / 9);
    kit.shell(body, [radius * 1.08, height * 0.56, radius * 1.08], [176, 220, 252], [70, 130, 214], 0.5 * fade * shellGrow, {
      add: false,
      erode: 0.5,
      scroll: 0.05,
      hot: 0,
      seed: (seed % 7) * 0.1,
    });
    for (let i = 0; i < 6; i++) {
      const angle = i * 1.047 + seed * 0.7,
        rise = (0.25 + 0.6 * kit.rnd(seed, i + 20)) * height,
        spikeDir = vec3(Math.cos(angle), 0.45 + 0.4 * kit.rnd(seed, i + 30), Math.sin(angle)).normalize(),
        base = vec3(feet.x + Math.cos(angle) * radius * 0.7, feetHeight + rise, feet.z + Math.sin(angle) * radius * 0.7),
        length = radius * (0.55 + 0.45 * kit.rnd(seed, i + 40)) * scale * easeOut((age - i) / 7);
      length > 0.5 &&
        kit.spire(base, spikeDir, length * 0.28, length, ICE_ROCK[0], ICE_ROCK[1], 0.95 * fade, {
          seed: i * 0.21,
        });
    }
    age % 10 === 0 &&
      kit.part(
        'glint',
        body.clone().add(vec3(kit.srnd(age, 1) * radius, kit.srnd(age, 2) * height * 0.4, kit.srnd(age, 3) * radius)),
        5,
        WHITE,
        ICE_ROCK[0],
        0.9 * fade,
        {
          add: true,
          rot: age,
        },
      );
  }),
    after(kit, life - 5, () => {
      const body = kit.body(fighter);
      (throwShards(kit, body, 10, 3.6, 24, palette, {
        size: 2.6 * sizeOf(kit, fighter),
      }),
        kit.billow(body, 3, 6, MIST[0], MIST[1], 28, 8, 0.3, 0.5));
    }));
}
/**
 * Sleep for life frames: three blue-white Z letters (three tubes each) float up and out from just over the fighter's head, growing
 * as they rise and fading out, again and again; all fades over the last 20%. quat turns the letters (callers pass show(aim), so
 * they face the viewer).
 */
function sleepZs(kit, fighter, quat, life = 80) {
  kit.spawn(life, (progress, age) => {
    const base = kit.feet(fighter).add(vec3(0, kit.H(fighter) + 5, 0)),
      right = vec3(1, 0, 0).applyQuaternion(quat),
      up = vec3(0, 1, 0).applyQuaternion(quat),
      fade = progress > 0.8 ? (1 - progress) / 0.2 : 1;
    for (let i = 0; i < 3; i++) {
      const phase = (age * 0.016 + i / 3) % 1,
        size = 2.6 + 4.4 * phase,
        centre = base
          .clone()
          .addScaledVector(right, 4 + i * 4 + 9 * phase)
          .addScaledVector(up, 20 * phase + i * 2),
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
        kit.tube(corner(...from), corner(...to), 0.7 + 0.5 * phase, [240, 244, 255], [110, 130, 255], alpha, {
          hot: 0.5,
          scroll: 0,
        });
    }
  });
}
// Confusion for life frames: four gold stars circle, bobbing, on a gold ring 6 above the fighter's crown; they fade over the last
// quarter. dizzyStars in famA.js is the same idea, 12 over the face, for 60 frames.
function dizzyStars(kit, fighter, life = 110) {
  const goldColors = [
    [255, 214, 60],
    [255, 240, 160],
    [226, 140, 20],
  ];
  kit.spawn(life, (progress, age) => {
    const centre = kit.crown(fighter).add(vec3(0, 6, 0)),
      fade = progress > 0.75 ? (1 - progress) / 0.25 : 1,
      radius = (fighter.radius || 12) * 0.9 + 4;
    for (let i = 0; i < 4; i++) {
      const angle = age * 0.24 + (i * TAU) / 4;
      kit.part(
        'star',
        vec3(centre.x + Math.cos(angle) * radius, centre.y + Math.sin(angle * 2) * 1.5, centre.z + Math.sin(angle) * radius),
        5,
        goldColors[1],
        goldColors[2],
        fade,
        {
          add: false,
          rot: age * 0.2 + i,
        },
      );
    }
    drawRing(kit, centre, Y_AXIS, radius, goldColors[1], goldColors[0], 0.6 * fade, {
      scroll: 2,
      erode: 0.2,
    });
  });
}
// A stat drop on the fighter for 30 frames: six streaks fall down around its body, again and again, and a ring shrinks at its feet,
// all fading out.
function statDrop(kit, fighter, color = [110, 150, 255]) {
  kit.spawn(30, (progress, age, seed) => {
    const body = kit.body(fighter),
      height = kit.H(fighter),
      radius = fighter.radius || 12;
    for (let i = 0; i < 6; i++) {
      const angle = i * 1.047 + kit.rnd(seed, i),
        y = body.y + height * (0.7 - 1 * ((progress * 1.4 + kit.rnd(seed, i + 9) * 0.4) % 1));
      kit.streak(
        vec3(body.x + Math.cos(angle) * radius * 1.2, y, body.z + Math.sin(angle) * radius * 1.2),
        vec3(0, -1, 0),
        12,
        1.8,
        WHITE,
        color,
        0.9 * (1 - progress),
      );
    }
    drawFlatRing(
      kit,
      kit.feet(fighter).setY(0.8),
      radius * (1.9 - 0.6 * progress),
      color,
      mixColor(color, [0, 0, 60], 0.5),
      0.7 * (1 - progress),
    );
  });
}
// A music note at pos: a solid 'note' sprite (color to a darker mix of it), tilted a little by where it is, over a faint soft glow.
// quat is not read (callers pass a rotation or null).
function drawNote(kit, pos, quat, size, color, alpha) {
  if (alpha <= 0.02) return;
  const darkColor = mixColor(color, [20, 10, 40], 0.6);
  (kit.part('note', pos, size * 2.6, color, darkColor, alpha, {
    add: false,
    rot: Math.sin(pos.x * 0.13 + pos.z * 0.07) * 0.35,
  }),
    kit.part('soft', pos, size * 2.2, color, color, alpha * 0.3, {
      add: true,
    }));
}
/**
 * Where the user's beam runs in 3D right now: { p0, p1 }, or null when there is none to see. arch.js segment with two additions.
 * With a live 2D beam (use.beam), its start, angle and visible length (the shortest of len, cut and block) through kit.ray; null
 * when that length is under 3. Otherwise it is guessed from the move's own 2D visuals (use.blobs, use.parts; the def needs track),
 * on the board, along the line from the user's upper body to the target's body:
 * - reach is how far along that line they go: the corners of big blobs (34+ px) within 34 px of the line, and particles within
 *   30 px of it and past the user's radius + 8 (minAlong). Added here: a big blob whose near corners do not push reach further,
 *   but which straddles the line and is under 600 px, counts with its front (its furthest corner along the line) once that front
 *   has moved 14 px past where it was when first seen (use.data.segGrow, a Map from the blob's 2D visual to that first front):
 *   a shape that keeps growing along the line is a beam.
 * - Added here too: when 8 or more particles lie past minAlong and their mean direction from the user is off the line (cosine
 *   under 0.99), and 60% of them (8 at least) lie within 26 px of that direction, reaching past minAlong + 24 and past reach,
 *   the beam runs that way instead (a beam not aimed at the target): from 0.7 of the user's radius out to the furthest of them,
 *   level. It is marked wide, which nothing reads.
 * It counts as a beam only if reach passes the user's radius + 12 and there is some big blob, or 5 fast particles (2.4+ px a
 * frame), or 8 particles near the line. It starts at 0.7 of the user's radius and never runs into the target past 0.4 of its radius.
 */
function segment(use, kit) {
  const user = use.f,
    target = use.t,
    beam2d = use.beam;
  if (beam2d) {
    const length = Math.min(beam2d.len, beam2d.cut, beam2d.block ?? 1 / 0);
    return length < 3 ? null : kit.ray(beam2d.x0, beam2d.y0, beam2d.ang, length, [target]);
  }
  if (use.isCharging) return null; // (its glow, however large, is no beam)
  // Board points as the 2D view draws them (y moved up by height): the user's upper body and the target's body centre.
  const fromX = user.x,
    fromY = user.y - (user.z || 0) - (user.bodyH || 30) * 0.6,
    toX = target.x,
    toY = target.y - (target.z || 0) - (target.bodyH || 30) * 0.5,
    distance = Math.hypot(toX - fromX, toY - fromY) || 1,
    dirX = (toX - fromX) / distance,
    dirY = (toY - fromY) / distance,
    minAlong = (user.radius || 12) + 8;
  let reach = 0,
    bigBlobs = 0;
  const firstFronts = (use.data.segGrow ||= new Map());
  for (const blob of use.blobs) {
    if (Math.max(blob.w, blob.h) < 34) continue;
    let minSide = 1e9,
      maxSide = -1e9,
      front = -1e9,
      nearReach = -1e9;
    for (const [x, y] of [
      [blob.x0, blob.y0],
      [blob.x1, blob.y0],
      [blob.x0, blob.y1],
      [blob.x1, blob.y1],
    ]) {
      const along = (x - fromX) * dirX + (y - fromY) * dirY,
        side = -(x - fromX) * dirY + (y - fromY) * dirX;
      (Math.abs(side) < 34 && along > nearReach && (nearReach = along),
        side < minSide && (minSide = side),
        side > maxSide && (maxSide = side),
        along > front && (front = along));
    }
    if (nearReach > reach) reach = nearReach;
    else if (minSide < 0 && maxSide > 0 && Math.max(blob.w, blob.h) < 600) {
      const firstFront = firstFronts.get(blob.v) ?? (firstFronts.set(blob.v, front), front);
      front - firstFront >= 14 && front > reach && (reach = front);
    }
    bigBlobs++;
  }
  let fastParts = 0,
    nearParts = 0,
    outParts = 0,
    sumX = 0,
    sumY = 0;
  for (const part of use.parts) {
    const dx = part.x - fromX,
      dy = part.y - (part.z || 0) - fromY,
      along = dx * dirX + dy * dirY,
      side = Math.abs(-dx * dirY + dy * dirX);
    (Math.hypot(dx, dy) >= minAlong && (outParts++, (sumX += dx), (sumY += dy)),
      !(side > 30 || along < minAlong) &&
        (nearParts++, Math.hypot(part.vx, part.vy) >= 2.4 && fastParts++, along > reach && (reach = along)));
  }
  if (outParts >= 8) {
    const sumLength = Math.hypot(sumX, sumY) || 1,
      meanX = sumX / sumLength,
      meanY = sumY / sumLength;
    if (meanX * dirX + meanY * dirY < 0.99) {
      let farthest = 0,
        onLine = 0;
      for (const part of use.parts) {
        const dx = part.x - fromX,
          dy = part.y - (part.z || 0) - fromY,
          along = dx * meanX + dy * meanY;
        along >= minAlong && Math.abs(-dx * meanY + dy * meanX) < 26 && (onLine++, along > farthest && (farthest = along));
      }
      if (onLine >= 8 && onLine >= outParts * 0.6 && farthest > minAlong + 24 && farthest > reach) {
        const offset = (user.radius || 12) * 0.7,
          origin = kit.lift(fromX + meanX * offset, fromY + meanY * offset);
        return {
          p0: origin,
          p1: vec3(origin.x + meanX * (farthest - offset), origin.y, origin.z + meanY * (farthest - offset)),
          wide: true,
        };
      }
    }
  }
  if (reach < (user.radius || 12) + 12 || !(bigBlobs || fastParts >= 5 || nearParts >= 8)) return null;
  const startOffset = (user.radius || 12) * 0.7,
    end = Math.min(reach, distance - (target.radius || 12) * 0.4);
  if (end <= startOffset + 2) return null;
  const start = kit.lift(fromX + dirX * startOffset, fromY + dirY * startOffset);
  return {
    p0: start,
    p1: start.clone().lerp(kit.body(target), Math.min(1, (end - startOffset) / Math.max(1, distance - startOffset))),
  };
}
/**
 * Where a beam drawn as a growing 2D shape runs (Dark Pulse uses it when segment finds nothing): from the fronts of big blobs (34+
 * px) that straddle the line from the user to the target. Each blob's first front is kept in use.data.fronts (a Map from the blob's
 * 2D visual to { a0: its front when first seen}); a blob counts only once its front has moved 14 px past that. The furthest front
 * so far is kept in use.data.far, so the beam never draws back. { p0, p1 } like segment, or null when nothing counts yet.
 */
function frontSegment(use, kit) {
  const data = use.data,
    user = use.f,
    target = use.t,
    fromX = user.x,
    fromY = user.y - (user.z || 0) - (user.bodyH || 30) * 0.6,
    toX = target.x,
    toY = target.y - (target.z || 0) - (target.bodyH || 30) * 0.5,
    distance = Math.hypot(toX - fromX, toY - fromY) || 1,
    dirX = (toX - fromX) / distance,
    dirY = (toY - fromY) / distance,
    fronts = (data.fronts ||= new Map());
  let reach = 0;
  for (const blob of use.blobs) {
    if (Math.max(blob.w, blob.h) < 34) continue;
    let minSide = 1e9,
      maxSide = -1e9,
      front = -1e9;
    for (const [x, y] of [
      [blob.x0, blob.y0],
      [blob.x1, blob.y0],
      [blob.x0, blob.y1],
      [blob.x1, blob.y1],
    ]) {
      const along = (x - fromX) * dirX + (y - fromY) * dirY,
        side = -(x - fromX) * dirY + (y - fromY) * dirX;
      (side < minSide && (minSide = side), side > maxSide && (maxSide = side), along > front && (front = along));
    }
    if (minSide > 0 || maxSide < 0) continue;
    let first = fronts.get(blob.v);
    (first ||
      fronts.set(
        blob.v,
        (first = {
          a0: front,
        }),
      ),
      !(front - first.a0 < 14) && front > reach && (reach = front));
  }
  if (!reach) return null;
  data.far = Math.max(data.far || 0, reach);
  const startOffset = (user.radius || 12) * 0.7,
    end = Math.min(data.far, distance - (target.radius || 12) * 0.4);
  if (end <= startOffset + 2) return null;
  const start = kit.lift(fromX + dirX * startOffset, fromY + dirY * startOffset);
  return {
    p0: start,
    p1: start.clone().lerp(kit.body(target), Math.min(1, (end - startOffset) / Math.max(1, distance - startOffset))),
  };
}
/**
 * Builds a beam def that follows the move's 2D beam (track, segment; with opts.fronts also frontSegment). The move's own 2D lights
 * and particles are hidden. opts:
 * - colors or type (paletteFor), w: width (5), from: where it starts on the user (fromOf; default the mouth).
 * - draw(kit, palette, from, to, width, frame, seed, alpha, use): draws one frame of the beam (required).
 * - charge(use, kit, palette, charge, width): drawn each frame while live before the beam shows, charge growing 0–1 over chargeT
 *   (22) frames; default v2.js gather at the start point.
 * - release(kit, palette, start, dir, ringAxis, width): drawn when the beam (re)starts; default a flare and a ring pushed out
 *   along the beam. kick: the camera shake then (default 0.12 + 0.025 × width, at most 0.6).
 * - floor(use, kit, palette, line, width): called every frame, line null when there is no beam (errors are swallowed).
 * - onHit(use, kit, hit, palette, body, scale, dir, width): the hit effect (default beamHit). pool: false leaves out the glow on
 *   the ground under the beam (no def sets it).
 * The beam always starts at data.src, which follows the user while live and stays where it was after. A release happens on the
 * first frame with a beam and again when it comes back after more than 12 frames away; the beam then fades in over about 4
 * frames. When the beam vanishes it fades for 16 frames: its core thins, its sheath widens, both erode away, and six dots float
 * up from it. A hit when the beam was not seen in the last 8 frames draws it from the user to the target for 13 frames instead,
 * and marks it seen 10 frames ahead (no release for the next 22 frames). A miss before it ever showed draws it once, for 13
 * frames, to a point beside and past the target.
 */
const beam = (opts = {}) => ({
  track: true,
  hideLights: () => true,
  hideParticles: () => true,
  frame(use, kit) {
    const palette = paletteFor(opts, use),
      data = use.data,
      frame = kit.frame,
      width = opts.w || 5,
      line = segment(use, kit) || (opts.fronts ? frontSegment(use, kit) : null);
    ((use.live || !data.src) && (data.src = fromOf(kit, use.f, opts.from)), line && (line.p0 = data.src.clone()));
    try {
      opts.floor?.(use, kit, palette, line, width);
    } catch {}
    if (!line) {
      if (use.live && !data.fired)
        (
          opts.charge ||
          ((chargingUse, chargeKit, chargePalette, charge) =>
            gather(chargeKit, chargingUse.data.src, chargePalette, charge, width * 1.6, chargingUse.seed))
        )(use, kit, palette, Math.min(1, use.age / (opts.chargeT || 22)), width);
      else if (data.last && data.seen === frame - 1) {
        const last = data.last;
        kit.spawn(16, (progress, age, seed) => {
          (kit.tube(last.p0, last.p1, width * 0.36 * (1 - progress * 0.6), palette[1], palette[0], 0.7 * (1 - progress), {
            erode: 0.15 + 0.75 * progress,
            scroll: 2,
          }),
            kit.tube(last.p0, last.p1, width * 0.8 * (1 + progress), palette[0], palette[3], 0.25 * (1 - progress), {
              erode: 0.5 + 0.4 * progress,
              scroll: 1,
              hot: 0,
            }));
          for (let i = 0; i < 6; i++) {
            const point = last.p0.clone().lerp(last.p1, (i + 0.5) / 6 + kit.srnd(seed, i) * 0.05);
            ((point.y += age * 0.4 * (0.5 + kit.rnd(seed, i + 9))),
              kit.part('dot', point, 1.6, palette[2], palette[0], 0.8 * (1 - progress), {
                add: true,
              }));
          }
        });
      }
      return;
    }
    if (!data.fired || frame - (data.seen ?? -99) > 12) {
      data.t0 = frame;
      const start = line.p0.clone(),
        dir = line.p1.clone().sub(line.p0).normalize(),
        ringAxis = dir
          .clone()
          .add(vec3(0, 0.2, 0.5))
          .normalize();
      (opts.release
        ? opts.release(kit, palette, start, dir, ringAxis, width)
        : (kit.spawn(7, (progress) =>
            kit.flare(start, width * 2.6 * (0.6 + 0.6 * easeOut(progress)), palette[1], palette[3], 0.7 * (1 - progress * progress), 0.4),
          ),
          kit.spawn(12, (progress) =>
            drawHoop(
              kit,
              start.clone().addScaledVector(dir, 4 + 12 * progress),
              ringAxis,
              width * (1.4 + 3.4 * easeOut(progress)),
              width * 0.35 * (1 - progress * 0.6),
              palette[1],
              palette[0],
              palette[3],
              0.8 * (1 - progress) ** 1.3,
              {
                erode: progress * 0.4,
              },
            ),
          )),
        shake(kit, opts.kick ?? Math.min(0.6, 0.12 + width * 0.025), start));
    }
    ((data.fired = true), (data.seen = frame), (data.last = line));
    const fadeIn = Math.min(1, (frame - data.t0 + 2) / 4);
    if ((opts.draw(kit, palette, line.p0, line.p1, width, frame, use.seed, fadeIn, use), opts.pool !== false)) {
      const middle = line.p0.clone().lerp(line.p1, 0.6);
      (glowPool(kit, middle, line.p0.distanceTo(line.p1) * 0.45 + width * 2, palette[0], 0.14 * fadeIn),
        glowPool(kit, line.p1, width * 4, palette[1], 0.2 * fadeIn));
    }
  },
  hit(use, kit, hit) {
    const palette = paletteFor(opts, use),
      data = use.data,
      user = use.f,
      target = hit.t,
      width = opts.w || 5,
      dir = aim(kit, {
        f: user,
        t: target,
      }),
      body = kit.body(target),
      scale = sizeOf(kit, target);
    (kit.frame - (data.seen ?? -99) < 8 ||
      ((data.fired = true),
      (data.seen = kit.frame + 10),
      kit.spawn(13, (progress, age, seed) =>
        opts.draw(kit, palette, fromOf(kit, user, opts.from), kit.body(target), width, kit.frame, seed, 1 - progress * progress, use),
      )),
      (opts.onHit || beamHit)(use, kit, hit, palette, body, scale, dir, width));
  },
  miss(use, kit, hit) {
    const palette = paletteFor(opts, use),
      data = use.data,
      user = use.f,
      target = hit.t || use.t,
      width = opts.w || 5;
    if (data.fired || data.missShown) return;
    data.missShown = true;
    const dir = aim(kit, {
        f: user,
        t: target,
      }),
      from = fromOf(kit, user, opts.from),
      missPoint = kit
        .body(target)
        .addScaledVector(perp(dir), (target.radius || 12) * 2.2 * (use.seed % 2 ? 1 : -1))
        .addScaledVector(dir, 46);
    kit.spawn(13, (progress, age, seed) =>
      opts.draw(kit, palette, from, missPoint, width * 0.9, kit.frame, seed, 1 - progress * progress, use),
    );
  },
});
// The default beam hit: a strike burst on even hits (with smoke on the first), a spray of sparks along dir on odd ones.
function beamHit(use, kit, hit, palette, body, scale, dir) {
  hit.n % 2 === 0
    ? kit.strikeHit(body, palette, 0.9 * scale, dir, {
        smoke: hit.n === 0,
        h: hit,
      })
    : kit.sparks(body, 6, 3.4, palette[2], palette[1], 14, {
        dir: dir,
        spread: 1,
        len: 7,
      });
}
// Ice.
const ICE_COLORS = paletteOf('ice');
/**
 * Draws one frame of an ice beam (beam draw): layered blue tubes with a white core, frost rings and shards running along it,
 * snowflakes drifting down off it, a frosty glow at the start, and at the end a cluster of seven ice spikes (re-rolled every 3
 * frames) inside an eroded ice shell.
 */
function iceDraw(kit, palette, from, to, width, frame, seed, alpha) {
  const span = lineFrame(from, to);
  if (!span) return;
  const { U: dir, L: length, N1: side, at: pointAt } = span,
    flicker = 0.94 + 0.06 * Math.sin(frame * 2.1);
  (drawTube(kit, from, dir, length, width * 0.62, [64, 132, 214], [16, 44, 120], alpha * 0.55, {
    mode: 2,
    scroll: 2.6,
    seed: 0.2,
    hot: 0,
    erode: 0.04,
  }),
    drawTube(kit, from, dir, length, width * 0.42 * flicker, [104, 186, 252], [34, 96, 204], alpha * 0.9, {
      mode: 1,
      scroll: 3.4,
      tileU: length / 40,
      seed: 0.1,
      hot: 0.15,
      erode: 0.03,
    }),
    kit.tube(from, to, width * 0.12 * flicker, WHITE, palette[1], alpha * 0.9, {
      scroll: 5,
      hot: 0.8,
      tileU: length / 30,
    }),
    drawTube(kit, from, dir, length, width * 1.05, palette[0], palette[3], alpha * 0.2, {
      add: true,
      mode: 2,
      scroll: 2,
      seed: 0.4,
      hot: 0,
      erode: 0.45,
    }));
  for (let i = 0, count = Math.max(2, Math.ceil(length / 44)); i < count; i++) {
    const along = ((i * length) / count + frame * 5) % length,
      fade = alpha * Math.min(1, along / 14) * Math.min(1, (length - along) / 18);
    drawHoop(
      kit,
      pointAt(along),
      dir
        .clone()
        .addScaledVector(side, i % 2 ? 0.45 : -0.45)
        .add(vec3(0, 0.2, 0))
        .normalize(),
      width * (1.1 + 0.25 * Math.sin(frame * 0.7 + i)),
      width * 0.22,
      palette[1],
      palette[0],
      [30, 70, 150],
      fade * 0.8,
      {
        hot: 0.3,
        scroll: 2,
      },
    );
  }
  for (let i = 0, count = Math.min(10, Math.ceil(length / 20)); i < count; i++) {
    const along = ((i * length) / count + frame * 6) % length,
      fade = alpha * Math.min(1, along / 14) * Math.min(1, (length - along) / 14);
    kit.part('shard', pointAt(along, i * 2.4 + frame * 0.2, width * 0.8), 2, palette[2], palette[0], fade, {
      add: true,
      w: width * 0.6,
      h: width * 1.6,
      rot: frame * 0.3 + i,
    });
  }
  for (let i = 0; i < 8; i++) {
    const variation = kit.rnd(seed, i),
      share = (variation + frame * 0.02) % 1,
      drift = (frame * 0.03 + variation * 7) % 1,
      flakePos = pointAt(share * length, i * 2.1 + frame * 0.05, width * (0.9 + 1.8 * drift));
    ((flakePos.y -= drift * drift * width),
      kit.part('snow', flakePos, 1.6 + 1.6 * variation, WHITE, SNOW[1], alpha * (1 - drift), {
        rot: frame * 0.1 + i,
      }));
  }
  (kit.flare(from, width * 1.8 * flicker, palette[1], palette[3], 0.6 * alpha, 0.3),
    kit.part('snow', from, width * 1.6, WHITE, palette[3], 0.9 * alpha, {
      add: false,
      rot: frame * 0.15,
    }),
    kit.bloom(from, width * 1.6, palette[3], 0.18 * alpha));
  const spikeSeed = seed + Math.floor(frame / 3) * 31;
  for (let i = 0; i < 7; i++) {
    const spikeDir = vec3(kit.srnd(spikeSeed, i * 3), kit.srnd(spikeSeed, i * 3 + 1) * 0.8 + 0.2, kit.srnd(spikeSeed, i * 3 + 2))
      .addScaledVector(dir, -0.6)
      .normalize();
    kit.spire(to, spikeDir, width * 0.5, width * (1.9 + 2.2 * kit.rnd(spikeSeed, i + 30)), ICE_ROCK[0], ICE_ROCK[1], alpha * 0.95, {
      seed: i * 0.3,
    });
  }
  (kit.flare(to, width * 2.2 * flicker, palette[0], palette[3], 0.4 * alpha, frame * 0.09),
    kit.shell(to, width * 1.7, ICE_ROCK[0], ICE_ROCK[1], 0.45 * alpha, {
      add: false,
      erode: 0.45,
      scroll: 2,
      hot: 0,
    }),
    kit.bloom(to, width * 2.2, palette[3], 0.18 * alpha),
    kit.light(to, palette[1], 0.8 * alpha, 100),
    frame % 3 === 0 && kit.billow(pointAt(kit.rnd(frame, 1) * length), 1, width * 0.9, SNOW[0], SNOW[1], 22, width, -0.25, 0.3));
}
// Ice beam charge: a white orb and snowflake at the start point growing with charge, six shards drawn in to it from around.
function iceCharge(use, kit, palette, charge, width) {
  const from = use.data.src || kit.mouth(use.f),
    frame = kit.frame;
  (kit.orb(from, 2 + 3 * charge, WHITE, palette[0], 0.9, {
    scroll: 2,
    hot: 0.6,
  }),
    kit.part('snow', from, 6 + 6 * charge, WHITE, palette[0], 0.9, {
      add: true,
      rot: frame * 0.12,
    }),
    kit.bloom(from, 8 + 5 * charge, palette[0], 0.22));
  for (let i = 0; i < 6; i++) {
    const phase = (frame * 0.05 + i / 6) % 1,
      angle = i * 2.4 + use.seed,
      dir = vec3(Math.cos(angle), Math.sin(angle * 1.7) * 0.6, Math.sin(angle)).normalize(),
      shardPos = from.clone().addScaledVector(dir, 22 * (1 - phase));
    kit.part('shard', shardPos, 2, palette[2], palette[0], phase, {
      add: true,
      w: 2.4,
      h: 7,
      rot: angle,
    });
  }
}
/**
 * Ice beam floor: while there is a beam, every 4th frame an ice spike rises somewhere along the ground under it, which shoots up in
 * about 8 frames and stands for 96 frames (sinking over the last 20%). No frost lies along that line: it looked like a second beam.
 */
function iceFloor(use, kit, palette, line, width) {
  const frame = kit.frame;
  if (line && frame % 4 === 0) {
    const spikeSeed = use.seed + frame,
      base = line.p0
        .clone()
        .lerp(line.p1, 0.15 + 0.85 * kit.rnd(spikeSeed, 1))
        .add(vec3(kit.srnd(spikeSeed, 5) * width, 0, kit.srnd(spikeSeed, 6) * width))
        .setY(-0.5),
      spikeHeight = 5 + 8 * kit.rnd(spikeSeed, 2),
      spikeDir = vec3(kit.srnd(spikeSeed, 3) * 0.35, 1, kit.srnd(spikeSeed, 4) * 0.35).normalize();
    kit.spawn(96, (progress) =>
      kit.spire(
        base,
        spikeDir,
        spikeHeight * 0.26,
        spikeHeight * easeOut(progress * 12) * (progress > 0.8 ? 1 - (progress - 0.8) / 0.2 : 1),
        ICE_ROCK[0],
        ICE_ROCK[1],
        0.95,
        {
          seed: (spikeSeed % 7) * 0.1,
        },
      ),
    );
  }
}
// Ice beam hit: shards thrown off the target, a strike burst on even hits, and an ice casing for 52 frames when the last one was
// more than 46 frames ago (data.iceAt) and the target is not already frozen.
function iceHit(use, kit, hit, palette, body, scale, dir) {
  const data = use.data,
    target = hit.t,
    frame = kit.frame;
  (throwShards(kit, body, 6, 3.8, 24, palette, {
    size: 2.6 * scale,
  }),
    hit.n % 2 === 0 &&
      kit.strikeHit(body, palette, 0.9 * scale, dir, {
        smoke: false,
        h: hit,
      }),
    frame - (data.iceAt ?? -99) > 46 &&
      !(target.frozen > 0) &&
      ((data.iceAt = frame), encaseInIce(kit, target, palette, 52, 1, use.seed + hit.n)));
}
// Water and mud. The water builders take opts: foam (colour, default FOAM), cell (particle for drops, default 'drop'), rings (foam
// rings along the jet), steam (steam clouds, for Scald), crown (size of the splash column on hit), onHit (an extra hit effect) and
// mud (leaves out bubbles, lights, the charge shell, the splash column and the hit flare; brown splat). Mud Shot uses these
// builders for its charge, hit and release but draws with mudDraw, so the mud branches of waterDrawFor are never used.
const WATER_COLORS = paletteOf('water'),
  MUD_COLORS = [
    [92, 56, 26],
    [150, 100, 50],
    [204, 164, 112],
    [40, 22, 8],
  ],
  SCALD_COLORS = [
    [70, 150, 250],
    [150, 214, 255],
    [255, 244, 236],
    [30, 80, 196],
  ],
  // Builds a beam draw for a water jet: four churning tubes (foam on the outside), with opts.rings foam rings running along it,
  // drops and bubbles spraying off it, puffs at the mouth, and at the end splashes every 2nd frame, foam puffs and (not mud) a
  // light; opts.steam adds steam clouds along the jet.
  waterDrawFor = (opts = {}) =>
    function (kit, palette, from, to, width, frame, seed, alpha) {
      const span = lineFrame(from, to);
      if (!span) return;
      const { U: dir, L: length, at: pointAt } = span,
        foam = opts.foam || FOAM,
        swell = 1 + 0.06 * Math.sin(frame * 1.3),
        cell = opts.cell || 'drop';
      if (
        (drawTube(kit, from, dir, length, width * 0.5 * swell, palette[0], palette[3], alpha * 0.96, {
          scroll: 3.2,
          tileU: length / 34,
          seed: 0.2,
          hot: 0,
          erode: 0.06,
        }),
        drawTube(kit, from, dir, length, width * 0.56, palette[1], palette[0], alpha * 0.8, {
          scroll: 4.2,
          tileU: length / 30,
          tileV: 2,
          seed: 0.4,
          hot: 0,
          erode: 0.5,
        }),
        drawTube(kit, from, dir, length, width * 0.6, foam, palette[1], alpha * 0.75, {
          scroll: 5.4,
          tileU: length / 24,
          tileV: 3,
          seed: 0.7,
          hot: 0.1,
          erode: 0.72,
        }),
        drawTube(kit, from, dir, length, width * (0.78 + 0.05 * Math.sin(frame * 0.9)), foam, palette[0], alpha * 0.4, {
          mode: 2,
          scroll: 7,
          tileU: length / 18,
          tileV: 4,
          seed: 0.9,
          hot: 0,
          erode: 0.78,
        }),
        opts.rings)
      )
        for (let i = 0, count = Math.ceil(length / 46); i < count; i++) {
          const along = (i * 46 + frame * 6) % length;
          drawRing(
            kit,
            pointAt(along),
            dir
              .clone()
              .add(vec3(0, 0.2, i % 2 ? 0.5 : -0.5))
              .normalize(),
            width * 1.25,
            foam,
            palette[0],
            alpha * 0.6 * Math.min(1, along / 14) * Math.min(1, (length - along) / 14),
            {
              add: false,
              erode: 0.3,
              scroll: 2,
            },
          );
        }
      for (let i = 0, count = Math.min(16, Math.ceil(length / 9)); i < count; i++) {
        const variation = kit.rnd(seed, i),
          share = (i / count + frame * 0.035 * (0.7 + 0.6 * variation)) % 1,
          along = share * length,
          drift = (frame * 0.05 + variation * 5) % 1,
          dropPos = pointAt(along, i * 2.4 + frame * 0.22, width * (0.55 + 0.95 * drift));
        ((dropPos.y -= drift * drift * width * 0.9),
          kit.part(
            i % 4 === 0 && !opts.mud ? 'bubble' : cell,
            dropPos,
            width * (0.2 + 0.18 * variation),
            foam,
            palette[0],
            alpha * (1 - drift) * Math.min(1, along / 10),
            {
              add: false,
              rot: opts.mud ? i + frame * 0.1 : 0,
            },
          ));
      }
      for (let i = 0; i < 3; i++)
        kit.puff(pointAt(2 + i * 2, frame * 0.5 + i * 2.1, width * 0.5), width * 0.55, foam, palette[1], 0.5 * alpha, 0.3, frame * 0.1 + i);
      (frame % 2 === 0 &&
        splashDrops(kit, to, 5, 2.4 + width * 0.12, 18, palette, {
          size: width * 0.3,
          dir: dir.clone().negate(),
          foam: foam,
          cell: cell,
        }),
        kit.puff(to, width * 1.15 * swell, foam, palette[1], 0.7 * alpha, 0.25, frame * 0.2),
        kit.puff(to.clone().addScaledVector(dir, -width * 0.7), width * 0.85, foam, palette[0], 0.6 * alpha, 0.3, -frame * 0.17),
        opts.steam &&
          frame % 2 === 0 &&
          kit.billow(pointAt(kit.rnd(frame, 3) * length), 1, width * 0.9, [250, 248, 246], [214, 196, 190], 26, width * 0.6, 0.6, 0.5),
        opts.mud || kit.light(to, palette[1], 0.5 * alpha, 80));
    },
  // Builds a beam charge: a water orb (and, not for mud, a shell) at the start point growing with charge, six drops or bubbles
  // drawn in to it.
  waterChargeFor =
    (opts = {}) =>
    (use, kit, palette, charge, width) => {
      const from = use.data.src || kit.mouth(use.f),
        frame = kit.frame,
        foam = opts.foam || FOAM;
      (kit.orb(from, width * (0.3 + 0.5 * charge), palette[1], palette[3], 0.95, {
        add: false,
        scroll: 1.6,
        hot: 0.2,
      }),
        opts.mud ||
          kit.shell(from, width * (0.5 + 0.6 * charge), palette[2], palette[0], 0.5, {
            scroll: 2,
            erode: 0.2,
          }));
      for (let i = 0; i < 6; i++) {
        const phase = (frame * 0.05 + i / 6) % 1,
          angle = i * 2.4 + frame * 0.2,
          distance = width * 3 * (1 - phase);
        kit.part(
          i % 2 && !opts.mud ? 'bubble' : opts.cell || 'drop',
          from.clone().add(vec3(Math.cos(angle) * distance, Math.sin(angle * 1.3) * distance * 0.6, Math.sin(angle) * distance)),
          width * 0.3,
          foam,
          palette[0],
          phase,
          {
            add: false,
          },
        );
      }
    },
  // Builds a beam hit: splash drops and a foam cloud (opts.steam: steam too) on every hit. At most every 17 frames (data.wetAt)
  // also a ring of foam spreading on the ground, a foam column crashing down over the target (not mud), a splat on the ground
  // for 100 frames (fading over the second half) and a flash (not mud); the column and splat scale with opts.crown and the hit's
  // weight. Then opts.onHit.
  waterHitFor =
    (opts = {}) =>
    (use, kit, hit, palette, body, scale, dir, width) => {
      const data = use.data,
        target = hit.t,
        frame = kit.frame,
        foam = opts.foam || FOAM,
        cell = opts.cell || 'drop';
      if (
        (splashDrops(kit, body, 7, 3.4, 22, palette, {
          size: 2.2 * scale,
          foam: foam,
          cell: cell,
        }),
        kit.billow(body, 2, 5 * scale, foam, palette[1], 22, 7 * scale, 0.3, 0.55),
        opts.steam && kit.billow(body, 3, 6 * scale, [250, 248, 246], [214, 196, 190], 34, 8 * scale, 0.7, 0.6),
        frame - (data.wetAt ?? -99) > 16)
      ) {
        data.wetAt = frame;
        const feet = kit.feet(target).setY(0.7),
          radius = target.radius || 12,
          height = kit.H(target),
          crownScale = (opts.crown ?? 1) * (0.8 + 0.5 * hitWeight(kit, hit));
        (kit.spawn(18, (progress) =>
          drawFlatRing(kit, feet, 6 + 30 * scale * easeOut(progress), foam, palette[0], 0.7 * (1 - progress) ** 1.3, {
            add: false,
            erode: progress * 0.5,
          }),
        ),
          opts.mud ||
            kit.spawn(22, (progress) => {
              const rise = easeOut(progress * 1.6);
              kit.cone(
                vec3(feet.x, height * 1.1 * crownScale * rise + 1, feet.z),
                vec3(0, -1, 0),
                radius * (1.3 + 1.2 * rise) * crownScale,
                height * 1.1 * crownScale * rise + 1,
                foam,
                palette[0],
                0.75 * (1 - progress) ** 1.2,
                {
                  add: false,
                  scroll: -3,
                  erode: 0.45 + 0.45 * progress,
                  hot: 0,
                  tileU: 2,
                },
              );
            }),
          kit.spawn(100, (progress) =>
            drawDecal(
              kit,
              feet,
              radius * 2.2 * crownScale,
              'splat',
              opts.mud ? palette[3] : [40, 70, 120],
              opts.mud ? [40, 26, 12] : [16, 30, 60],
              0.55 * (progress < 0.5 ? 1 : (1 - progress) / 0.5),
              {
                rot: use.seed % 6,
              },
            ),
          ),
          opts.mud ||
            kit.spawn(6, (progress) =>
              kit.flare(body, 12 * scale * (0.6 + 0.6 * easeOut(progress)), WHITE, palette[1], 0.6 * (1 - progress * progress), hit.n),
            ));
      }
      opts.onHit && opts.onHit(use, kit, hit, palette, body, scale, dir, width);
    },
  MUD_FOAM = [196, 156, 104];
/**
 * Draws one frame of Mud Shot (beam draw): a thin brown stream carrying 3–8 mud lumps along it, each with a highlight drop, a
 * short trail (keyed per lump and per pass along the line) and now and then a falling chunk; a puff at the mouth, mud splashes
 * every 2nd frame and a puff at the end.
 */
function mudDraw(kit, palette, from, to, width, frame, seed, alpha) {
  const span = lineFrame(from, to);
  if (!span) return;
  const { U: dir, L: length, at: pointAt } = span;
  drawTube(kit, from, dir, length, width * 0.2, palette[0], palette[3], alpha * 0.75, {
    scroll: 3.4,
    tileU: length / 30,
    seed: 0.2,
    hot: 0,
    erode: 0.3,
  });
  const count = Math.max(3, Math.min(8, Math.ceil(length / 18)));
  for (let i = 0; i < count; i++) {
    const variation = kit.rnd(seed, i),
      along = ((i * length) / count + frame * 6.5) % length,
      fade = alpha * Math.min(1, along / 10) * Math.min(1, (length - along) / 12),
      lumpPos = pointAt(along, i * 2.2, width * 0.25 * variation),
      lumpSize = width * (0.55 + 0.25 * variation);
    fade < 0.03 ||
      (kit.orb(lumpPos, lumpSize * 1.18, palette[3], [20, 10, 4], fade * 0.9, {
        add: false,
        hot: 0,
        scroll: 0.5,
        erode: 0.08,
      }),
      kit.orb(lumpPos, lumpSize, palette[0], palette[3], fade, {
        add: false,
        hot: 0.05,
        scroll: 1.2,
        seed: variation,
      }),
      kit.part(
        'drop',
        lumpPos
          .clone()
          .add(vec3(0, lumpSize * 0.45, 0))
          .addScaledVector(dir, -lumpSize * 0.2),
        lumpSize * 0.45,
        MUD_FOAM,
        palette[1],
        fade * 0.9,
        {
          add: false,
        },
      ),
      kit.trail(
        `mud${seed}_${i}_${Math.floor(((i * length) / count + frame * 6.5) / length)}`,
        lumpPos,
        lumpSize * 0.7,
        palette[1],
        palette[3],
        6,
        {
          add: false,
        },
      ),
      (frame + i) % 3 === 0 &&
        kit.part(
          'chunk',
          lumpPos.clone().add(vec3(kit.srnd(frame, i) * lumpSize, -lumpSize * 0.6, kit.srnd(frame, i + 9) * lumpSize)),
          lumpSize * 0.35,
          palette[1],
          palette[3],
          fade,
          {
            add: false,
            rot: frame * 0.2 + i,
          },
        ));
  }
  (kit.puff(from, width * 0.6, palette[1], palette[3], 0.7 * alpha, 0.3, frame * 0.1),
    frame % 2 === 0 &&
      splashDrops(kit, to, 5, 2.6, 20, palette, {
        size: width * 0.32,
        dir: dir.clone().negate(),
        foam: MUD_FOAM,
        cell: 'chunk',
      }),
    kit.puff(to, width * 1.1, palette[1], palette[3], 0.7 * alpha, 0.3, frame * 0.2));
}
// Mud Shot's extra hit effect: mud debris and a small shake on every hit, and at most every 30 frames (data.coatAt) a mud coat
// on the target for 70 frames with five drops running down it.
function mudCoat(use, kit, hit, palette, body, scale) {
  const data = use.data,
    target = hit.t,
    frame = kit.frame;
  (kit.debris(body, 5, 2.6, palette[1], palette[3], 34, {
    size: 2 * scale,
    up: 1,
  }),
    shake(kit, 0.2, body),
    !(frame - (data.coatAt ?? -99) < 30) &&
      ((data.coatAt = frame),
      kit.spawn(70, (progress, age, seed) => {
        const bodyNow = kit.body(target),
          radius = shellRadius(kit, target) * 0.85,
          height = kit.H(target),
          fade = progress > 0.7 ? (1 - progress) / 0.3 : 1;
        kit.shell(bodyNow, [radius * 1.02, height * 0.52, radius * 1.02], palette[0], palette[3], 0.6 * fade, {
          add: false,
          erode: 0.55,
          scroll: 0.05,
          hot: 0,
          seed: 0.3,
        });
        for (let i = 0; i < 5; i++) {
          const angle = i * 1.257 + seed,
            drip = (age * 0.025 + kit.rnd(seed, i)) % 1;
          kit.part(
            'drop',
            vec3(
              bodyNow.x + Math.cos(angle) * radius * 0.9,
              bodyNow.y + height * 0.3 - drip * height * 0.8,
              bodyNow.z + Math.sin(angle) * radius * 0.9,
            ),
            2.4,
            palette[1],
            palette[3],
            fade * (1 - drip),
            {
              add: false,
            },
          );
        }
      })));
}
// Water beam floor: a puddle on the ground under the beam's end (data.wp, easing 25% a frame toward it), growing over its first
// 30 frames and fading out over the 90 frames after the beam was last seen (data.wt).
function waterFloor(use, kit, palette, line, width) {
  const data = use.data,
    frame = kit.frame;
  if (line) {
    const under = vec3(line.p1.x, 0.6, line.p1.z);
    ((data.wp = data.wp ? data.wp.lerp(under, 0.25) : under), (data.wt = frame), (data.w0 ??= frame));
  }
  if (data.wt == null) return;
  const sinceSeen = frame - data.wt;
  if (sinceSeen > 90 || sinceSeen < 0) return;
  const grow = clamp01((frame - data.w0) / 30),
    fade = 1 - (sinceSeen / 90) ** 2;
  drawDisc(kit, data.wp, width * (2 + 2.6 * grow), palette[1], palette[3], 0.5 * fade, {
    erode: 0.34,
    hot: 0.15,
    scroll: 0.1,
  });
}
// Builds a beam release: a foam ring pushed out from the start point for 12 frames and a burst of drops along the beam.
const waterReleaseFor =
    (opts = {}) =>
    (kit, palette, start, dir, ringAxis, width) => {
      const foam = opts.foam || FOAM;
      (kit.spawn(12, (progress) =>
        drawRing(
          kit,
          start.clone().addScaledVector(dir, 3 + 8 * progress),
          ringAxis,
          width * (0.8 + 1.6 * easeOut(progress)),
          foam,
          palette[0],
          0.8 * (1 - progress) ** 1.3,
          {
            add: false,
            erode: 0.2 + progress * 0.5,
          },
        ),
      ),
        splashDrops(kit, start, 8, 3, 18, palette, {
          size: width * 0.26,
          dir: dir,
          foam: foam,
          cell: opts.cell,
        }));
    },
  // A water beam def: beam with the water draw, charge, hit, floor and release built from the same opts.
  waterBeam = (opts = {}) =>
    beam({
      type: 'water',
      ...opts,
      draw: waterDrawFor(opts),
      charge: waterChargeFor(opts),
      onHit: waterHitFor(opts),
      floor: waterFloor,
      release: waterReleaseFor(opts),
    }),
  // Dark: five purple tones from near black to pale lilac, Dark Pulse's palette, and dark smoke.
  DARK_TONES = [
    [10, 5, 20],
    [50, 28, 76],
    [96, 48, 150],
    [176, 96, 236],
    [226, 204, 255],
  ],
  DARK_PULSE_COLORS = [
    [110, 60, 170],
    [176, 96, 236],
    [226, 204, 255],
    [30, 18, 44],
  ],
  DARK_SMOKE = [
    [70, 46, 100],
    [20, 12, 32],
  ];
/**
 * Draws one frame of Dark Pulse (beam draw; famH.js uses it for Night Shade too). The palette argument is not used: the colours
 * are DARK_TONES. A glowing purple sheath over a near-black tube with a thin pale core; dark rings ride along it, growing toward
 * the far end; two rings keep spreading out from the start; a ring spreads on the ground at the user's feet (use is always passed
 * by beam); dark orbs with shells sit at both ends; wisps drift off it; a light and sparks at the end. kit always has hoop, so the
 * drawRing fallback for the riding rings is never used.
 */
function darkDraw(kit, palette, from, to, width, frame, seed, alpha, use) {
  const span = lineFrame(from, to);
  if (!span) return;
  const { U: dir, L: length, N1: side, at: pointAt } = span,
    pulse = 1 + 0.12 * Math.sin(frame * 0.8);
  (drawTube(kit, from, dir, length, width * 0.8 * pulse, DARK_TONES[3], DARK_TONES[2], alpha * 0.45, {
    add: true,
    mode: 2,
    scroll: 3.4,
    tileU: length / 30,
    tileV: 2,
    seed: 0.6,
    hot: 0,
    erode: 0.3,
  }),
    drawTube(kit, from, dir, length, width * 0.56, DARK_TONES[1], DARK_TONES[0], alpha * 0.97, {
      scroll: 2.6,
      seed: 0.3,
      hot: 0,
      erode: 0.06,
    }),
    kit.tube(from, to, width * 0.09, DARK_TONES[4], DARK_TONES[3], alpha * 0.55, {
      scroll: 6,
      hot: 0.4,
    }));
  for (let i = 0, count = Math.max(2, Math.ceil(length / 34)); i < count; i++) {
    const along = ((i * length) / count + frame * 4.4) % length,
      share = along / length,
      fade = alpha * Math.min(1, along / 12) * Math.min(1, (length - along) / 16),
      ringRadius = width * (1.5 + 2.3 * share) * (1 + 0.15 * Math.sin(frame * 0.9 + i)),
      centre = pointAt(along),
      ringAxis = dir
        .clone()
        .addScaledVector(side, i % 2 ? 0.5 : -0.5)
        .add(vec3(0, 0.22, 0))
        .normalize();
    kit.hoop
      ? (kit.hoop(centre, ringAxis, ringRadius * 1.25, width * 0.55, DARK_TONES[1], DARK_TONES[0], fade * 0.95, {
          add: false,
          hot: 0,
          erode: 0.12,
          scroll: 1,
        }),
        kit.hoop(centre, ringAxis, ringRadius, width * 0.24, DARK_TONES[3], DARK_TONES[2], fade * 0.75, {
          hot: 0.15,
          scroll: 1.6,
          seed: i * 0.3,
          erode: 0.15,
        }))
      : (drawRing(kit, centre, ringAxis, ringRadius * 1.3, DARK_TONES[1], DARK_TONES[0], fade * 0.95, {
          add: false,
          hot: 0,
          erode: 0.1,
          scroll: 1,
        }),
        drawRing(kit, centre, ringAxis, ringRadius * 0.95, DARK_TONES[3], DARK_TONES[2], fade * 0.7, {
          hot: 0.1,
          scroll: 1.6,
          seed: i * 0.3,
          erode: 0.15,
        }));
  }
  for (let i = 0; i < 2; i++) {
    const phase = (frame * 0.055 + i / 2) % 1,
      fade = alpha * Math.min(1, 6 * phase) * (1 - phase) ** 1.2,
      centre = from.clone().addScaledVector(dir, 4 + 14 * phase);
    drawHoop(
      kit,
      centre,
      dir
        .clone()
        .add(vec3(0, 0.15, 0))
        .normalize(),
      width * (1.4 + 8 * easeOut(phase)),
      width * 0.45 * (1 - 0.5 * phase),
      DARK_TONES[3],
      DARK_TONES[2],
      DARK_TONES[0],
      fade * 0.9,
      {
        hot: 0.1,
        scroll: 1.4,
      },
    );
  }
  if (use?.f) {
    const phase = (frame * 0.04) % 1,
      feet = kit.feet(use.f).setY(0.7);
    drawHoop(
      kit,
      feet,
      Y_AXIS,
      (use.f.radius || 12) * (1 + 3.4 * easeOut(phase)),
      width * 0.4 * (1 - phase * 0.5),
      DARK_TONES[3],
      DARK_TONES[2],
      DARK_TONES[0],
      0.8 * alpha * (1 - phase),
      {
        scroll: 1,
      },
    );
  }
  for (const [point, size] of [
    [from, width * 0.9],
    [to, width * 1.4 * pulse],
  ])
    (kit.orb(point, size, DARK_TONES[1], DARK_TONES[0], alpha, {
      add: false,
      scroll: 0.8,
      hot: 0,
    }),
      kit.shell(point, size * 1.25, DARK_TONES[3], DARK_TONES[2], 0.5 * alpha, {
        scroll: 1.4,
        erode: 0.4,
        hot: 0,
      }));
  for (let i = 0; i < 7; i++) {
    const variation = kit.rnd(seed, i),
      share = (variation + frame * 0.03) % 1,
      drift = (frame * 0.04 + variation * 5) % 1;
    kit.part(
      'wisp',
      pointAt(share * length, i * 2.3 + frame * 0.1, width * (0.8 + 1.4 * drift)),
      width * 1.2,
      DARK_TONES[2],
      DARK_TONES[0],
      alpha * 0.85 * (1 - drift),
      {
        add: false,
        rot: i + frame * 0.05,
      },
    );
  }
  (kit.light(to, DARK_TONES[3], 0.6 * alpha, 90),
    frame % 2 === 0 &&
      kit.sparks(to, 3, 3, DARK_TONES[4], DARK_TONES[3], 12, {
        dir: dir.clone().negate(),
        spread: 1.3,
        len: 7,
        w: 1.4,
      }));
}
// Dark charge: a dark orb and shell at the start point growing with charge, a ring closing in on it and five wisps drawn in.
function darkCharge(use, kit, palette, charge, width) {
  const from = use.data.src || kit.mouth(use.f),
    frame = kit.frame,
    ringPhase = (frame * 0.07) % 1;
  (kit.orb(from, 3 + 4 * charge, DARK_TONES[1], DARK_TONES[0], 1, {
    add: false,
    scroll: 0.8,
    hot: 0,
  }),
    kit.shell(from, (4 + 5 * charge) * (1 + 0.06 * Math.sin(frame * 0.9)), DARK_TONES[3], DARK_TONES[2], 0.5, {
      scroll: 1.4,
      erode: 0.4,
      hot: 0,
    }),
    drawRing(kit, from, showAxis(aim(kit, use)), 16 - 11 * ringPhase, DARK_TONES[3], DARK_TONES[2], 0.8 * ringPhase, {
      scroll: 2,
    }));
  for (let i = 0; i < 5; i++) {
    const phase = (frame * 0.05 + i / 5) % 1,
      angle = i * 2.4 + use.seed,
      dir = vec3(Math.cos(angle), Math.sin(angle * 1.7) * 0.7, Math.sin(angle)).normalize();
    kit.part('wisp', from.clone().addScaledVector(dir, 20 * (1 - phase)), 6, DARK_TONES[2], DARK_TONES[0], phase, {
      add: false,
      rot: angle,
    });
  }
}
/**
 * Dark Pulse hit, sized by the hit's weight (a little smaller after the first hit): a dark strike burst, a dark orb and shell
 * swelling and eroding over 20 frames, three rings spreading from the body 3 frames apart, a ring spreading on the ground; on even
 * hits also dark smoke and, for 80 frames, a dark pool with cracks under the target. The palette argument is not used.
 */
function darkHit(use, kit, hit, palette, body, scale, dir) {
  const ringAxis = showAxis(dir),
    weight = hitWeight(kit, hit),
    power = (hit.n ? 0.85 : 1) * (0.9 + 0.5 * weight);
  (kit.strikeHit(body, DARK_PULSE_COLORS, 0.85 * scale * power, dir, {
    smoke: false,
    h: hit,
    dark: true,
  }),
    kit.spawn(20, (progress) => {
      (kit.orb(body, (5 + 15 * easeOut(progress)) * scale * power, DARK_TONES[1], DARK_TONES[0], 0.9 * (1 - progress), {
        add: false,
        erode: 0.2 + progress * 0.75,
        hot: 0,
      }),
        kit.shell(body, (6 + 20 * easeOut(progress)) * scale * power, DARK_TONES[3], DARK_TONES[2], 0.6 * (1 - progress) ** 1.5, {
          erode: 0.2 + 0.6 * progress,
          scroll: 2,
        }));
    }));
  const feet = kit.feet(hit.t).setY(0.7);
  for (let i = 0; i < 3; i++)
    after(kit, i * 3, () =>
      kit.spawn(16, (progress) => {
        const grow = easeOut(progress),
          radius = (8 + (34 + 10 * i) * grow) * scale * power;
        drawHoop(
          kit,
          body,
          i === 1 ? vec3(ringAxis.x, 0.8, ringAxis.z).normalize() : ringAxis,
          radius,
          (3.4 - 1.8 * progress) * scale,
          DARK_TONES[3],
          DARK_TONES[2],
          DARK_TONES[0],
          (1 - progress) ** 1.2,
          {
            erode: 0.08 + progress * 0.45,
            scroll: 2,
          },
        );
      }),
    );
  (kit.spawn(22, (progress) =>
    drawHoop(
      kit,
      feet,
      Y_AXIS,
      (8 + 50 * easeOut(progress)) * scale * power,
      4 * (1 - progress * 0.6),
      DARK_TONES[3],
      DARK_TONES[2],
      DARK_TONES[0],
      0.85 * (1 - progress) ** 1.3,
      {
        erode: progress * 0.4,
      },
    ),
  ),
    hit.n % 2 === 0 &&
      (kit.billow(body, 5, 7 * scale, DARK_SMOKE[0], DARK_SMOKE[1], 44, 9 * scale, 0.4, 0.75),
      kit.spawn(80, (progress) => {
        (drawDisc(kit, feet, (hit.t.radius || 12) * 2.1, DARK_TONES[2], DARK_TONES[0], 0.6 * (1 - progress) ** 1.2, {
          erode: 0.3 + progress * 0.4,
        }),
          drawDecal(kit, feet, (hit.t.radius || 12) * 2, 'cracks', DARK_TONES[1], DARK_TONES[0], 0.7 * (1 - progress * progress), {
            rot: hit.n,
          }));
      })));
}
// Steel.
const FLASH_CANNON_COLORS = [
    [168, 184, 210],
    [214, 226, 242],
    [255, 255, 255],
    [84, 100, 134],
  ],
  SPARK_GOLD = [255, 236, 170];
/**
 * Draws one frame of Flash Cannon (beam draw): a steel-blue tube with a white core and two crossed faint blades along it, rings
 * and star flares running along it, star flares and a light at the start, and at the end a bright flare, a glint, a steel orb, a
 * light and sparks every 2nd frame.
 */
function steelDraw(kit, palette, from, to, width, frame, seed, alpha) {
  const span = lineFrame(from, to);
  if (!span) return;
  const { U: dir, L: length, N1: side, at: pointAt } = span,
    flicker = 0.92 + 0.08 * Math.sin(frame * 2.6);
  (drawTube(kit, from, dir, length, width * 0.7, [70, 84, 120], [30, 38, 62], alpha * 0.6, {
    mode: 2,
    scroll: 3,
    tileU: length / 30,
    seed: 0.5,
    hot: 0,
    erode: 0.05,
  }),
    drawTube(kit, from, dir, length, width * 0.38 * flicker, [168, 186, 222], [70, 86, 128], alpha * 0.92, {
      mode: 1,
      scroll: 4,
      tileU: length / 40,
      seed: 0.3,
      hot: 0.2,
      erode: 0.02,
    }),
    kit.tube(from, to, width * 0.08 * flicker, WHITE, palette[1], alpha * 0.8, {
      scroll: 7,
      hot: 0.6,
      tileU: length / 24,
    }),
    kit.blade(from, to, width * 3.2, [110, 130, 176], [44, 56, 96], alpha * 0.3, {
      face: Y_AXIS,
      hot: 0,
      scroll: 3,
    }),
    kit.blade(from, to, width * 3.2, [110, 130, 176], [44, 56, 96], alpha * 0.3, {
      face: side,
      hot: 0,
      scroll: 3,
    }));
  for (let i = 0, count = Math.max(2, Math.ceil(length / 40)); i < count; i++) {
    const along = ((i * length) / count + frame * 7) % length,
      fade = alpha * Math.min(1, along / 12) * Math.min(1, (length - along) / 16);
    drawHoop(kit, pointAt(along), dir, width * 1.05, width * 0.18, palette[1], palette[0], [40, 50, 84], fade * 0.85, {
      hot: 0.3,
      scroll: 3,
    });
  }
  for (let i = 0, count = Math.min(7, Math.ceil(length / 30)); i < count; i++) {
    const along = ((i * length) / count + frame * 8) % length;
    kit.flare(
      pointAt(along),
      width * (1.2 + 0.6 * Math.sin(frame * 0.9 + i * 2)),
      palette[1],
      palette[3],
      alpha * 0.6 * Math.min(1, (length - along) / 14),
      0.785,
    );
  }
  (kit.flare(from, width * 2.2 * flicker, palette[1], palette[3], 0.65 * alpha, 0),
    kit.flare(from, width * 1.5, palette[0], palette[3], 0.55 * alpha, 0.785 + frame * 0.05),
    kit.flare(to, width * 3 * flicker, [120, 140, 190], palette[3], 0.6 * alpha, frame * 0.13),
    kit.part('glint', to, width * 1.4, WHITE, palette[0], 0.55 * alpha, {
      add: true,
      rot: frame * 0.07,
    }),
    kit.orb(to, width * 0.8, [150, 170, 214], [50, 64, 104], 0.9 * alpha, {
      add: false,
      scroll: 3,
      hot: 0.15,
    }),
    kit.light(from, palette[1], 0.6 * alpha, 90),
    kit.light(to, palette[2], 0.9 * alpha, 100),
    frame % 2 === 0 &&
      kit.sparks(to, 4, 3.8, WHITE, SPARK_GOLD, 12, {
        dir: dir.clone().negate(),
        spread: 1.2,
        len: 8,
        w: 1.4,
      }));
}
// Steel charge: two turning flares, a steel orb, a shell and a glint at the start point growing with charge, and two rings
// closing in on it half a cycle apart.
function steelCharge(use, kit, palette, charge, width) {
  const from = use.data.src || kit.mouth(use.f),
    frame = kit.frame,
    ringAxis = showAxis(aim(kit, use)),
    ringPhase = (frame * 0.06) % 1;
  (kit.flare(from, 6 + 8 * charge, [120, 140, 190], palette[3], 0.5, frame * 0.06),
    kit.flare(from, 5 + 4 * charge, [96, 114, 160], palette[3], 0.45, 0.785 - frame * 0.05),
    kit.orb(from, 1.6 + 2.2 * charge, [150, 170, 214], [50, 64, 104], 0.95, {
      add: false,
      scroll: 3,
      hot: 0.2,
    }),
    kit.shell(from, 3 + 3 * charge, [110, 130, 180], [40, 52, 90], 0.5, {
      add: false,
      scroll: 2,
      erode: 0.35,
      hot: 0,
    }),
    kit.part('glint', from, 3 + 2 * charge, WHITE, palette[0], 0.5, {
      add: true,
      rot: frame * 0.1,
    }),
    drawRing(kit, from, ringAxis, 16 - 11 * ringPhase, palette[1], palette[3], 0.8 * ringPhase, {
      scroll: 2,
    }),
    drawRing(kit, from, ringAxis, 10 - 6 * ((ringPhase + 0.5) % 1), palette[2], palette[0], 0.7 * ((ringPhase + 0.5) % 1), {
      scroll: 2,
    }));
}
// Flash Cannon hit: a steel sheen on the target (coatBody, 9 frames), a flash with a light for 8 frames, shards and sparks; on
// even hits also a ring spreading from the body, one on the ground and grey smoke.
function steelHit(use, kit, hit, palette, body, scale, dir) {
  const ringAxis = showAxis(dir);
  if (
    (coatBody(kit, hit.t, [96, 114, 156], [34, 44, 80], 9, 0.35),
    kit.spawn(8, (progress) => {
      (kit.flare(body, 22 * scale * (0.5 + 0.8 * easeOut(progress)), palette[0], palette[3], 0.65 * (1 - progress * progress), 0),
        kit.flare(body, 14 * scale * (0.6 + 0.6 * easeOut(progress)), palette[1], palette[3], 0.45 * (1 - progress), 0.785),
        kit.light(body, palette[2], 1 - progress, 100));
    }),
    throwShards(kit, body, 6, 4, 20, palette, {
      size: 2.4 * scale,
    }),
    kit.sparks(body, 8, 4.2, WHITE, SPARK_GOLD, 16, {
      dir: dir,
      spread: 1,
      len: 8,
      w: 1.5,
    }),
    hit.n % 2 === 0)
  ) {
    kit.spawn(14, (progress) =>
      drawHoop(
        kit,
        body,
        ringAxis,
        (6 + 26 * easeOut(progress)) * scale,
        2.6 * (1 - progress * 0.5),
        palette[1],
        palette[0],
        [40, 50, 84],
        (1 - progress) ** 1.3,
        {
          erode: progress * 0.4,
          hot: 0.6,
        },
      ),
    );
    const feet = kit.feet(hit.t).setY(0.7);
    (kit.spawn(18, (progress) =>
      drawFlatRing(kit, feet, 6 + 30 * scale * easeOut(progress), palette[2], palette[0], 0.8 * (1 - progress) ** 1.3, {
        erode: progress * 0.5,
      }),
    ),
      kit.billow(body, 3, 5 * scale, GREY_SMOKE[0], GREY_SMOKE[1], 26, 7 * scale, 0.35, 0.45));
  }
}
// Solar Beam: its green palette and the gold of the sun.
const SOLAR_COLORS = [
    [150, 226, 70],
    [226, 250, 130],
    [255, 255, 226],
    [60, 150, 44],
  ],
  SUN_COLORS = [
    [255, 214, 70],
    [255, 240, 150],
    [255, 252, 220],
    [226, 140, 20],
  ];
/**
 * Draws one frame of Solar Beam (beam draw): a gold core inside a faint green sheath, gold rings riding along it, 14 sparkles
 * spiralling around it, leaves drifting off it, a sun flare and orb at the start, and at the end green and gold orbs in a shell,
 * lights and sparks every 2nd frame.
 */
function solarDraw(kit, palette, from, to, width, frame, seed, alpha) {
  const span = lineFrame(from, to);
  if (!span) return;
  const { U: dir, L: length, N1: side, at: pointAt } = span,
    flicker = 0.92 + 0.08 * Math.sin(frame * 1.5);
  (kit.tube(from, to, width * 0.12 * flicker, SUN_COLORS[2], SUN_COLORS[0], alpha * 0.9, {
    scroll: 5,
    hot: 0.7,
    tileU: length / 30,
  }),
    drawTube(kit, from, dir, length, width * 0.42 * flicker, [255, 214, 80], [200, 120, 16], alpha * 0.85, {
      mode: 1,
      scroll: 3,
      tileU: length / 36,
      seed: 0.3,
      hot: 0.2,
      erode: 0.06,
    }),
    kit.tube(from, to, width * 0.95, palette[0], palette[3], alpha * 0.3, {
      scroll: 2.2,
      tileU: length / 44,
      erode: 0.42,
      seed: 0.7,
      hot: 0,
    }),
    drawTube(kit, from, dir, length, width * 1.05, [70, 130, 30], [24, 60, 10], alpha * 0.4, {
      mode: 2,
      scroll: 2,
      seed: 0.5,
      hot: 0,
      erode: 0.2,
    }));
  for (let i = 0, count = Math.ceil(length / 40); i < count; i++) {
    const along = (i * 40 + frame * 5) % length;
    drawHoop(
      kit,
      pointAt(along),
      dir
        .clone()
        .addScaledVector(side, i % 2 ? 0.5 : -0.5)
        .add(vec3(0, 0.2, 0))
        .normalize(),
      width * 1.4,
      width * 0.2,
      SUN_COLORS[1],
      SUN_COLORS[0],
      [120, 80, 10],
      alpha * 0.75 * Math.min(1, along / 12) * Math.min(1, (length - along) / 20),
      {
        hot: 0.3,
        scroll: 2,
      },
    );
  }
  for (let i = 0; i < 14; i++) {
    const share = (i / 14 + frame * 0.03) % 1;
    kit.part(
      'dot',
      pointAt(share * length, share * length * 0.12 + i * Math.PI + frame * 0.1, width * 1.1),
      1.5,
      SUN_COLORS[2],
      SUN_COLORS[0],
      alpha,
      {
        add: true,
      },
    );
  }
  for (let i = 0; i < 6; i++) {
    const variation = kit.rnd(seed, i),
      share = (variation + frame * 0.03) % 1,
      drift = (frame * 0.04 + variation * 5) % 1;
    kit.part(
      'leaf',
      pointAt(share * length, i * 2.3 + frame * 0.1, width * (1 + 1.6 * drift)),
      3.2,
      palette[1],
      palette[3],
      alpha * (1 - drift),
      {
        add: false,
        rot: i + frame * 0.2,
      },
    );
  }
  (kit.flare(from, width * 2.2 * flicker, SUN_COLORS[1], SUN_COLORS[3], 0.6 * alpha, frame * 0.1),
    kit.orb(from, width * 0.55, SUN_COLORS[0], SUN_COLORS[3], 0.85 * alpha, {
      add: false,
      scroll: 3,
      hot: 0.3,
    }),
    kit.orb(to, width * 1.05 * flicker, [214, 236, 96], [70, 150, 40], 0.6 * alpha, {
      add: false,
      scroll: 3,
      erode: 0.3,
      hot: 0,
    }),
    kit.orb(to, width * 0.6 * flicker, SUN_COLORS[0], palette[0], 0.45 * alpha, {
      scroll: 3,
      erode: 0.25,
      hot: 0.2,
    }),
    kit.shell(to, width * 1.9, palette[0], palette[3], 0.45 * alpha, {
      erode: 0.4,
      scroll: 2,
      hot: 0,
    }),
    kit.light(from, SUN_COLORS[1], 0.6 * alpha, 90),
    kit.light(to, palette[1], 0.9 * alpha, 100),
    frame % 2 === 0 &&
      kit.sparks(to, 4, 3.6, SUN_COLORS[2], SUN_COLORS[0], 12, {
        dir: dir.clone().negate(),
        spread: 1.3,
        len: 7,
        w: 1.5,
      }));
}
/**
 * Solar Beam charge (fading in over 8 frames): a sun 34 above the user's head that grows with charge, with 12 rays turning around
 * it, a ground glow, a faint column of light and a flat ring at the user's feet, and nine light streaks running down from the sun
 * to the start point. While charging (firing false) also a v2.js gather at the start point and a light at the sun. solarFloor
 * calls it with firing true at full charge every frame the beam shows, so the sun stays up (at 70%) while it fires.
 */
function solarCharge(use, kit, palette, charge, width, firing) {
  const user = use.f,
    frame = kit.frame,
    height = kit.H(user),
    radius = user.radius || 12,
    feet = kit.feet(user),
    sun = feet.clone().add(vec3(0, height + 34, 0)),
    from = use.data.src || kit.mouth(user),
    fadeIn = Math.min(1, use.age / 8) * (firing ? 0.7 : 1),
    sunSize = 6 + 9 * charge;
  (kit.orb(sun, sunSize, SUN_COLORS[0], SUN_COLORS[3], 0.85 * fadeIn, {
    scroll: 2,
    hot: 0.1,
  }),
    kit.shell(sun, sunSize * 1.45, SUN_COLORS[0], SUN_COLORS[3], 0.3 * fadeIn, {
      scroll: 1.5,
      erode: 0.45,
      hot: 0,
    }),
    kit.bloom(sun, sunSize * 2.6, SUN_COLORS[0], 0.22 * fadeIn));
  for (let i = 0; i < 12; i++) {
    const angle = i * 0.5236 + frame * 0.02,
      rayDir = vec3(Math.cos(angle), Math.sin(angle), 0).applyQuaternion(show(aim(kit, use))),
      rayLength = (14 + 16 * charge) * (i % 2 ? 1 : 0.6) * (1 + 0.15 * Math.sin(frame * 0.3 + i));
    kit.streak(
      sun.clone().addScaledVector(rayDir, sunSize * 1.2 + rayLength * 0.5),
      rayDir.clone().negate(),
      rayLength,
      3,
      SUN_COLORS[1],
      SUN_COLORS[3],
      0.8 * fadeIn,
    );
  }
  (glowPool(kit, vec3(feet.x, 0.5, feet.z), radius * (3 + 2 * charge), SUN_COLORS[0], 0.25 * fadeIn),
    kit.cone(vec3(feet.x, 0.5, feet.z), null, radius * 1.7, height + 34, SUN_COLORS[0], SUN_COLORS[3], 0.07 * fadeIn, {
      scroll: -2.4,
      erode: 0.55,
      hot: 0,
      tileU: 1.2,
    }));
  for (let i = 0; i < 9; i++) {
    const share = (frame * 0.045 + i / 9) % 1,
      streakPos = sun
        .clone()
        .lerp(from, share)
        .add(vec3(Math.sin(i * 2.1 + frame * 0.2) * 7 * (1 - share), 0, Math.cos(i * 1.7 + frame * 0.2) * 7 * (1 - share)));
    kit.streak(streakPos, from.clone().sub(sun).normalize(), 12, 1.7, SUN_COLORS[2], SUN_COLORS[0], 0.9 * fadeIn * Math.min(1, 4 * share));
  }
  (drawFlatRing(kit, vec3(feet.x, 0.6, feet.z), radius * (1.6 + 0.6 * charge), SUN_COLORS[1], SUN_COLORS[3], 0.5 * fadeIn, {
    scroll: 0.8,
  }),
    firing || (gather(kit, from, SOLAR_COLORS, charge, width * 1.2, use.seed), kit.light(sun, SUN_COLORS[1], 0.7 * fadeIn, 110)));
}
// Solar Beam hit: on even hits a sunlit coat on the target (10 frames) and a strike burst (smoke on the first); on every hit six
// leaves fly out from the body for 24 frames.
function solarHit(use, kit, hit, palette, body, scale, dir) {
  (hit.n % 2 === 0 &&
    (coatBody(kit, hit.t, SUN_COLORS[0], palette[3], 10, 0.45),
    kit.strikeHit(body, palette, 0.85 * scale, dir, {
      smoke: hit.n === 0,
    })),
    kit.spawn(24, (progress, age, seed) => {
      for (let i = 0; i < 6; i++) {
        const angle = kit.rnd(seed, i) * TAU,
          distance = (6 + 22 * easeOut(progress)) * (0.5 + 0.7 * kit.rnd(seed, i + 9));
        kit.part(
          'leaf',
          vec3(body.x + Math.cos(angle) * distance, body.y + kit.srnd(seed, i + 20) * 10 + age * 0.2, body.z + Math.sin(angle) * distance),
          3.4,
          palette[1],
          palette[3],
          1 - progress * progress,
          {
            add: false,
            rot: angle + age * 0.3,
          },
        );
      }
    }));
}
// Solar Beam floor: keeps the sun up while the beam shows and the user is live (solarCharge with firing), keeps the ground line
// under the beam (data.fa, data.fb, last seen data.ft) and for 76 frames after the beam was last seen leaves a scorch along it;
// a hot crack on top fades within 26 frames.
function solarFloor(use, kit, palette, line, width) {
  const data = use.data,
    frame = kit.frame;
  if (
    (line && use.live && solarCharge(use, kit, palette, 1, width, true),
    line && ((data.fa = vec3(line.p0.x, 0.6, line.p0.z)), (data.fb = vec3(line.p1.x, 0.6, line.p1.z)), (data.ft = frame)),
    data.ft == null)
  )
    return;
  const sinceSeen = frame - data.ft;
  if (sinceSeen > 76 || sinceSeen < 0) return;
  const fade = 1 - (sinceSeen / 76) ** 2;
  (kit.crack(data.fa, data.fb, width * 1.7, SCORCH[0], SCORCH[1], 0.7 * fade, {
    erode: 0.3,
  }),
    kit.crack(data.fa, data.fb, width * 0.8, SUN_COLORS[1], SUN_COLORS[3], 0.6 * Math.max(0, 1 - sinceSeen / 26), {
      add: true,
      erode: 0.35,
      hot: 0.3,
      scroll: 1,
    }));
}
// Dragon Pulse. DRAGON_COLORS is not used anywhere.
const DRAGON_COLORS = paletteOf('dragon'),
  DRAGON_HIT_COLORS = [
    [112, 80, 255],
    [170, 140, 255],
    [196, 170, 255],
    [50, 24, 150],
  ],
  EYE_GOLD = [255, 214, 90],
  DRAGON_FLAME = [226, 110, 255];
/**
 * Draws one frame of Dragon Pulse (beam draw) as a dragon: a body of 3–8 tube segments that sways like a snake (most in the
 * middle), with flames licking up from each joint, ending in a head at the beam's end: a purple rock skull with upper and lower
 * jaw spikes that open and close, two pink horns swept back, two gold eyes, fire from the mouth and a flame over the head, all in
 * a faint shell. A flare and a light at the start, a light over the head and sparks every 2nd frame.
 */
function dragonDraw(kit, palette, from, to, width, frame, seed, alpha) {
  const span = lineFrame(from, to);
  if (!span) return;
  const { U: dir, L: length, N1: side, N2: normal } = span,
    count = Math.max(3, Math.min(8, Math.ceil(length / 24))),
    points = [];
  for (let i = 0; i <= count; i++) {
    const share = i / count,
      along = share * length,
      sway = width * 0.75 * Math.sin(share * Math.PI) ** 0.7,
      phase = along * 0.09 - frame * 0.35;
    points.push(
      from
        .clone()
        .addScaledVector(dir, along)
        .addScaledVector(side, Math.sin(phase) * sway)
        .addScaledVector(normal, Math.cos(phase * 0.7) * sway * 0.5),
    );
  }
  for (let i = 0; i < count; i++)
    (kit.tube(points[i], points[i + 1], width * 0.1, palette[1], palette[0], alpha * 0.75, {
      scroll: 5,
      hot: 0.4,
      tileU: 0.7,
    }),
      kit.tube(points[i], points[i + 1], width * 0.5, [124, 88, 244], [40, 18, 124], alpha * 0.92, {
        add: false,
        scroll: 3.4,
        hot: 0,
        erode: 0.12,
        tileU: 0.7,
        seed: i * 0.13,
      }),
      kit.tube(points[i], points[i + 1], width * 0.9, DRAGON_FLAME, palette[3], alpha * 0.22, {
        scroll: 2.2,
        erode: 0.5,
        hot: 0,
        tileU: 0.7,
        seed: i * 0.29,
      }),
      i &&
        (kit.flame(points[i], width * 0.8, palette[0], palette[3], 0.22 * alpha, 0.35, i + frame * 0.1),
        kit.lick(
          points[i].clone().add(vec3(0, width * 0.9, 0)),
          width * 1.2,
          width * 2.4,
          DRAGON_FLAME,
          palette[3],
          0.38 * alpha,
          0.25 + 0.2 * Math.sin(frame * 0.5 + i),
        )));
  const tip = points[count],
    headDir = tip
      .clone()
      .sub(points[count - 1])
      .normalize(),
    headUp = Y_AXIS.clone().addScaledVector(headDir, -headDir.y).normalize(),
    headSide = vec3().crossVectors(headDir, headUp),
    jawOpen = 0.34 + 0.22 * Math.sin(frame * 0.45),
    headLength = width * 4.2,
    headSize = width * 1.5,
    headCentre = tip.clone().addScaledVector(headDir, -headLength * 0.3),
    headColors = [
      [150, 124, 255],
      [44, 24, 130],
    ];
  kit.rock(headCentre, [headSize * 1.9, headSize * 1.7, headSize * 1.9], headColors[0], headColors[1], alpha, {
    seed: 0.3,
  });
  for (const sign of [1, -1])
    kit.spire(
      headCentre.clone().addScaledVector(headUp, sign * headSize * 0.3),
      headDir
        .clone()
        .addScaledVector(headUp, sign * jawOpen)
        .normalize(),
      headSize * (sign > 0 ? 0.95 : 0.8),
      headLength * (sign > 0 ? 1 : 0.85),
      headColors[0],
      headColors[1],
      alpha,
      {
        seed: sign > 0 ? 0.1 : 0.6,
      },
    );
  for (const sign of [1, -1])
    (kit.spire(
      headCentre
        .clone()
        .addScaledVector(headUp, headSize * 0.5)
        .addScaledVector(headSide, sign * headSize * 0.55),
      headDir
        .clone()
        .multiplyScalar(-0.85)
        .addScaledVector(headUp, 0.7)
        .addScaledVector(headSide, sign * 0.5)
        .normalize(),
      headSize * 0.3,
      headLength * 0.95,
      [255, 190, 250],
      [150, 60, 200],
      alpha,
      {
        seed: 0.4,
      },
    ),
      kit.flare(
        headCentre
          .clone()
          .addScaledVector(headDir, headLength * 0.22)
          .addScaledVector(headUp, headSize * 0.62)
          .addScaledVector(headSide, sign * headSize * 0.78),
        width * 0.9,
        WHITE,
        EYE_GOLD,
        alpha,
        0.4,
      ));
  (kit.flame(
    tip.clone().addScaledVector(headDir, headLength * 0.25),
    headSize * 0.8,
    DRAGON_FLAME,
    palette[3],
    0.6 * alpha,
    0.3,
    frame * 0.2,
  ),
    kit.lick(
      headCentre
        .clone()
        .addScaledVector(headUp, headSize * 1.2)
        .addScaledVector(headDir, -headSize),
      headSize * 1.6,
      headSize * 3,
      DRAGON_FLAME,
      palette[3],
      0.6 * alpha,
      0.25 + 0.2 * Math.sin(frame * 0.6),
    ),
    kit.shell(headCentre, headSize * 2.2, palette[0], palette[3], 0.3 * alpha, {
      erode: 0.5,
      scroll: 2,
      hot: 0,
    }),
    kit.flare(from, width * 2, palette[2], palette[0], 0.7 * alpha, frame * 0.1),
    kit.light(from, palette[1], 0.5 * alpha, 90),
    kit.light(tip.clone().add(vec3(0, headSize * 2, 0)), palette[1], 0.8 * alpha, 100),
    frame % 2 === 0 &&
      kit.sparks(tip, 3, 3.4, palette[2], DRAGON_FLAME, 12, {
        dir: dir.clone().negate(),
        spread: 1.3,
        len: 7,
        w: 1.5,
      }));
}
/**
 * Dragon Pulse hit. Within 6 frames of the last big hit (data.boomAt) only sparks. Otherwise a big hit: a coat on the target
 * (12 frames), a large strike burst, shake 0.5, flames, smoke, embers, a swelling orb for 20 frames, two rings 4 frames apart
 * (facing the camera, then flat), a glow on the ground for 44 frames and cracks for 90.
 */
function dragonHit(use, kit, hit, palette, body, scale, dir) {
  const ringAxis = showAxis(dir),
    data = use.data,
    frame = kit.frame;
  if (frame - (data.boomAt ?? -99) < 6) {
    kit.sparks(body, 6, 3.4, palette[2], palette[1], 14, {
      dir: dir,
      spread: 1,
      len: 7,
    });
    return;
  }
  ((data.boomAt = frame),
    coatBody(kit, hit.t, palette[0], palette[3], 12, 0.5),
    kit.strikeHit(body, DRAGON_HIT_COLORS, 1.4 * scale, dir, {
      h: hit,
    }),
    shake(kit, 0.5, body),
    kit.blaze(body, 8, 8 * scale, DRAGON_FLAME, palette[3], 28, 14 * scale, 0.4),
    kit.billow(body, 5, 7 * scale, [110, 70, 170], [36, 16, 70], 50, 10 * scale, 0.4, 0.7),
    kit.embers?.(body, 8, [DRAGON_FLAME, palette[1], WHITE, palette[3]], 70, {
      spread: 12 * scale,
    }),
    kit.spawn(20, (progress) =>
      kit.orb(body, (5 + 17 * easeOut(progress)) * scale, palette[0], palette[3], 0.6 * (1 - progress) ** 1.6, {
        erode: 0.15 + progress * 0.8,
        scroll: 2,
        hot: 0.5,
      }),
    ));
  for (let i = 0; i < 2; i++)
    after(kit, i * 4, () =>
      kit.spawn(14, (progress) =>
        drawRing(
          kit,
          body,
          i ? Y_AXIS : ringAxis,
          (7 + 32 * easeOut(progress)) * scale,
          i ? DRAGON_FLAME : palette[1],
          palette[0],
          (1 - progress) ** 1.3,
          {
            erode: progress * 0.4,
          },
        ),
      ),
    );
  const feet = kit.feet(hit.t).setY(0.6);
  (kit.spawn(44, (progress) =>
    drawDisc(
      kit,
      feet,
      (hit.t.radius || 12) * 2 * (0.6 + 0.4 * easeOut(progress * 3)),
      palette[0],
      palette[3],
      0.5 * (1 - progress) ** 1.2,
      {
        add: true,
        erode: 0.25 + progress * 0.5,
      },
    ),
  ),
    kit.spawn(90, (progress) =>
      drawDecal(
        kit,
        feet,
        (hit.t.radius || 12) * 2.2,
        'cracks',
        [70, 40, 120],
        [20, 10, 40],
        0.7 * (progress < 0.6 ? 1 : (1 - progress) / 0.4),
        {
          rot: use.seed % 6,
        },
      ),
    ));
}
// Power Gem: five gem colours (pink, cyan, gold, violet, green) and the move's palette.
const GEM_COLORS = [
    [255, 110, 200],
    [120, 220, 255],
    [255, 226, 110],
    [176, 120, 255],
    [130, 240, 170],
  ],
  POWER_GEM_COLORS = [
    [255, 120, 200],
    [255, 200, 240],
    [255, 255, 255],
    [140, 80, 220],
  ];
// One gem: a tall light spire up and a shorter one down from pos (a double point) with a white glint above the middle.
function drawGem(kit, pos, size, color, alpha, seed = 0) {
  const darkColor = mixColor(color, [30, 16, 60], 0.55),
    lightColor = mixColor(color, WHITE, 0.45);
  (kit.spire(pos, Y_AXIS, size * 0.62, size * 1.3, lightColor, darkColor, alpha, {
    seed: seed % 1,
  }),
    kit.spire(pos, vec3(0, -1, 0), size * 0.62, size * 0.9, color, darkColor, alpha, {
      seed: (seed + 0.5) % 1,
    }),
    kit.flare(pos.clone().add(vec3(0, size * 0.5, 0)), size * 0.9, WHITE, color, 0.7 * alpha, seed));
}
/**
 * Draws one frame of Power Gem (beam draw): a thin white core in a violet sheath, three strands in gem colours twisting around it,
 * 2–6 gems riding along it, and at the end a big gem changing colour every 4 frames in a flare and shell, with a light and
 * sparks every 2nd frame; a flare at the start.
 */
function gemDraw(kit, palette, from, to, width, frame, seed, alpha) {
  const span = lineFrame(from, to);
  if (!span) return;
  const { U: dir, L: length, at: pointAt } = span;
  (kit.tube(from, to, width * 0.06, WHITE, GEM_COLORS[0], alpha * 0.6, {
    scroll: 6,
    hot: 0.4,
  }),
    drawTube(kit, from, dir, length, width * 0.75, [110, 60, 190], [40, 16, 80], alpha * 0.5, {
      mode: 2,
      scroll: 2.4,
      tileU: length / 30,
      seed: 0.5,
      hot: 0,
      erode: 0.1,
    }));
  for (let strand = 0; strand < 3; strand++) {
    const twist = frame * 0.25 + strand * 2.094,
      steps = Math.max(3, Math.min(8, Math.ceil(length / 22)));
    let previous = pointAt(0, twist, width * 0.25);
    for (let step = 1; step <= steps; step++) {
      const share = step / steps,
        point = pointAt(share * length, twist + share * 4.2, width * (0.25 + 0.4 * Math.sin(share * Math.PI)));
      (kit.tube(previous, point, width * 0.36, GEM_COLORS[strand], mixColor(GEM_COLORS[strand], [30, 16, 60], 0.6), alpha * 0.95, {
        add: false,
        scroll: 4,
        hot: 0,
        erode: 0.05,
        seed: strand * 0.3 + step * 0.1,
        tileU: 0.6,
      }),
        (previous = point));
    }
  }
  kit.tube(from, to, width * 0.95, GEM_COLORS[3], [90, 40, 150], alpha * 0.18, {
    scroll: 2,
    erode: 0.5,
    hot: 0,
  });
  for (let i = 0, count = Math.min(6, Math.max(2, Math.ceil(length / 26))); i < count; i++) {
    const along = ((i * length) / count + frame * 5.5) % length,
      fade = alpha * Math.min(1, along / 10) * Math.min(1, (length - along) / 10);
    drawGem(kit, pointAt(along, i * 2 + frame * 0.15, width * 0.8), width * 1.25, GEM_COLORS[i % 5], fade, i + frame * 0.05);
  }
  (drawGem(kit, to, width * 1.8, GEM_COLORS[Math.floor(frame / 4) % 5], alpha, frame * 0.1),
    kit.flare(to, width * 2.8, WHITE, GEM_COLORS[0], 0.6 * alpha, frame * 0.1),
    kit.shell(to, width * 2.1, palette[0], palette[3], 0.35 * alpha, {
      erode: 0.45,
      scroll: 2,
      hot: 0,
    }),
    kit.flare(from, width * 1.6, WHITE, GEM_COLORS[1], 0.6 * alpha, 0.4),
    kit.light(to, palette[1], 0.8 * alpha, 90),
    frame % 2 === 0 &&
      kit.sparks(to, 3, 3.4, WHITE, GEM_COLORS[(frame >> 1) % 5], 12, {
        dir: dir.clone().negate(),
        spread: 1.3,
        len: 7,
        w: 1.4,
      }));
}
// Power Gem charge: five gems circling the start point, growing with charge. (beam sets data.src before it calls a charge, so the
// kit.head fallback here, like the kit.mouth ones in the other charges, is not reached from beam.)
function gemCharge(use, kit, palette, charge) {
  const from = use.data.src || kit.head(use.f),
    frame = kit.frame;
  for (let i = 0; i < 5; i++) {
    const angle = frame * 0.2 + (i * TAU) / 5;
    drawGem(
      kit,
      from.clone().add(vec3(Math.cos(angle) * 12, 3 + Math.sin(angle * 2) * 4, Math.sin(angle) * 12)),
      4 + 2.5 * charge,
      GEM_COLORS[i],
      1,
      i + frame * 0.03,
    );
  }
  kit.bloom(from, 10, palette[0], 0.2);
}
/**
 * Power Gem hit, coloured by the gem for this hit (GEM_COLORS[hit.n % 5]): a flash and light for 7 frames, shards and a few
 * stones; on even hits also a strike burst and a ring. At most every 18 frames (data.geodeAt) also shake 0.25 and a geode: seven
 * crystals grow out of the target one after another over its first frames, glinting, and stay for 40 frames (fading over the
 * last 30%); 6 frames before the end they burst into shards with a flash.
 */
function gemHit(use, kit, hit, palette, body, scale, dir) {
  const gemColor = GEM_COLORS[hit.n % 5],
    gemPalette = [gemColor, mixColor(gemColor, WHITE, 0.3), mixColor(gemColor, WHITE, 0.5), mixColor(gemColor, [30, 16, 60], 0.5)],
    target = hit.t,
    data = use.data,
    frame = kit.frame;
  if (
    (kit.spawn(7, (progress) => {
      (kit.flare(body, 18 * scale * (0.5 + 0.8 * easeOut(progress)), gemPalette[1], gemPalette[3], 0.6 * (1 - progress * progress), hit.n),
        kit.light(body, gemColor, 1 - progress, 90));
    }),
    throwShards(kit, body, 7, 3.8, 22, gemPalette, {
      size: 2.8 * scale,
    }),
    kit.debris(body, 3, 2.4, gemPalette[1], gemPalette[3], 30, {
      size: 1.8 * scale,
      up: 1.2,
    }),
    hit.n % 2 === 0 &&
      (kit.strikeHit(body, gemPalette, 0.75 * scale, dir, {
        h: hit,
        smoke: false,
        mark: false,
      }),
      kit.spawn(13, (progress) =>
        drawHoop(
          kit,
          body,
          showAxis(dir),
          (5 + 24 * easeOut(progress)) * scale,
          2.4 * (1 - progress * 0.5),
          gemPalette[1],
          gemColor,
          gemPalette[3],
          (1 - progress) ** 1.3,
          {
            erode: progress * 0.4,
          },
        ),
      )),
    frame - (data.geodeAt ?? -99) < 18)
  )
    return;
  ((data.geodeAt = frame), shake(kit, 0.25, body));
  const crystalSeed = use.seed + hit.n * 37,
    life = 40;
  (kit.spawn(life, (progress, age) => {
    const bodyNow = kit.body(target),
      radius = target.radius || 12,
      height = kit.H(target),
      fade = progress > 0.7 ? (1 - progress) / 0.3 : 1;
    for (let i = 0; i < 7; i++) {
      const angle = i * 0.9 + kit.rnd(crystalSeed, i) * 0.6,
        crystalDir = vec3(Math.cos(angle), 0.25 + 0.9 * kit.rnd(crystalSeed, i + 10), Math.sin(angle)).normalize(),
        color = GEM_COLORS[(i + hit.n) % 5],
        crystalLength = (radius * 0.7 + height * 0.35) * (0.6 + 0.6 * kit.rnd(crystalSeed, i + 20)) * easeOut((age - i * 0.6) / 5);
      if (crystalLength < 0.5) continue;
      const base = bodyNow.clone().addScaledVector(crystalDir, radius * 0.35);
      (kit.spire(
        base,
        crystalDir,
        crystalLength * 0.3,
        crystalLength,
        mixColor(color, WHITE, 0.15),
        mixColor(color, [30, 16, 60], 0.6),
        0.95 * fade,
        {
          seed: i * 0.17,
        },
      ),
        (age + i * 3) % 12 < 3 &&
          kit.part('glint', base.clone().addScaledVector(crystalDir, crystalLength), 4, WHITE, color, 0.9 * fade, {
            add: true,
            rot: age,
          }));
    }
  }),
    after(kit, life - 6, () => {
      const bodyNow = kit.body(target);
      (throwShards(kit, bodyNow, 12, 4.2, 26, gemPalette, {
        size: 3 * scale,
      }),
        kit.spawn(6, (progress) =>
          kit.flare(bodyNow, 16 * scale * (0.6 + 0.6 * easeOut(progress)), gemPalette[2], gemColor, 0.6 * (1 - progress * progress), 0.3),
        ));
    }));
}
// Giga Drain: the pale green of the drained life.
const DRAIN_GREEN = [
  [150, 255, 170],
  [230, 255, 230],
];
/**
 * Draws one frame of Giga Drain (beam draw; famH.js uses it for Dream Eater too). Everything flows back toward the start (from):
 * two green vines twisting around each other, a thin core and a faint sheath scrolling backward, five glowing orbs and six leaves
 * drifting from the far end to the start, ten streaks drawn in to the far end, a shell closing in on the far end over and over,
 * an orb there, and a flare, glow and lights at the start.
 */
function drainDraw(kit, palette, from, to, width, frame, seed, alpha) {
  const span = lineFrame(from, to);
  if (!span) return;
  const { L: length, at: pointAt } = span,
    steps = Math.max(3, Math.min(7, Math.ceil(length / 26)));
  for (let strand = 0; strand < 2; strand++) {
    let previous = null;
    for (let step = 0; step <= steps; step++) {
      const share = step / steps,
        point = pointAt(
          share * length,
          share * length * 0.07 + strand * Math.PI + frame * 0.12,
          width * 0.9 * Math.sin(share * Math.PI) ** 0.5,
        );
      (previous &&
        (drawTube(
          kit,
          previous,
          point.clone().sub(previous).normalize(),
          previous.distanceTo(point),
          width * 0.36,
          strand ? [120, 214, 80] : [70, 170, 56],
          [20, 80, 30],
          alpha,
          {
            scroll: -2,
            hot: 0,
            erode: 0.04,
            tileU: 0.7,
            seed: step * 0.2 + strand,
          },
        ),
        kit.tube(previous, point, width * 0.42, palette[1], palette[0], alpha * 0.3, {
          scroll: -3,
          hot: 0,
          erode: 0.3,
          tileU: 0.7,
        })),
        (previous = point));
    }
  }
  (kit.tube(from, to, width * 0.1, palette[2], palette[1], alpha * 0.5, {
    scroll: -5,
    hot: 0.4,
  }),
    kit.tube(from, to, width * 1.1, palette[0], palette[3], alpha * 0.2, {
      scroll: -2,
      erode: 0.5,
      hot: 0,
    }));
  for (let i = 0; i < 5; i++) {
    const share = 1 - ((frame * 0.03 + i / 5) % 1),
      orbPos = pointAt(share * length, share * 7 + i, width * 0.3),
      orbSize = width * (0.6 + 0.5 * share);
    (kit.orb(orbPos, orbSize, [140, 236, 120], [40, 140, 50], alpha * Math.min(1, 6 * share, 6 * (1 - share)), {
      add: false,
      scroll: 2,
      hot: 0.3,
    }),
      kit.shell(orbPos, orbSize * 1.4, DRAIN_GREEN[0], palette[0], 0.3 * alpha * Math.min(1, 6 * share, 6 * (1 - share)), {
        erode: 0.3,
      }));
  }
  for (let i = 0; i < 6; i++) {
    const variation = kit.rnd(seed, i),
      share = 1 - ((variation + frame * 0.025) % 1);
    kit.part(
      'leaf',
      pointAt(share * length, i * 2.3 - frame * 0.15, width * 1.1),
      2.6,
      palette[1],
      palette[3],
      alpha * Math.min(1, 5 * share, 5 * (1 - share)),
      {
        add: false,
        rot: i + frame * 0.2,
      },
    );
  }
  for (let i = 0; i < 10; i++) {
    const phase = (frame * 0.045 + i / 10) % 1,
      angle = i * 2.399 + seed,
      tilt = Math.sin(i * 1.7) * 0.8,
      dir = vec3(Math.cos(angle) * Math.cos(tilt), Math.sin(tilt), Math.sin(angle) * Math.cos(tilt)),
      streakPos = to.clone().addScaledVector(dir, width * 5.5 * (1 - phase) + width * 0.6);
    kit.streak(
      streakPos,
      dir.clone().negate(),
      width * 2.2,
      1.6,
      DRAIN_GREEN[1],
      palette[0],
      alpha * Math.min(1, 4 * phase) * (1 - phase * 0.3),
    );
  }
  const pulse = (frame * 0.07) % 1;
  (kit.shell(to, width * (2.8 - 1.8 * pulse), palette[1], palette[0], 0.6 * alpha * pulse, {
    erode: 0.3,
    scroll: -2,
  }),
    kit.orb(to, width * 0.7, palette[1], palette[3], 0.8 * alpha, {
      scroll: 2,
      hot: 0.4,
      erode: 0.2,
    }),
    kit.flare(from, width * 1.8, DRAIN_GREEN[0], palette[3], 0.5 * alpha, frame * 0.08),
    kit.bloom(from, width * 2, palette[0], 0.15 * alpha),
    kit.light(from, DRAIN_GREEN[0], 0.5 * alpha, 80),
    kit.light(to, palette[1], 0.6 * alpha, 80));
}
// Giga Drain hit: leaves spin out from the target for 20 frames, a green flash and sparks back toward the user; at most every 14
// frames (data.healAt) the user glows (kit.rim) for 28 frames with sparkles rising around it and a ring at its feet.
function drainHit(use, kit, hit, palette, body, scale, dir) {
  const user = use.f,
    data = use.data,
    frame = kit.frame;
  (kit.spawn(20, (progress, age, seed) => {
    for (let i = 0; i < 5; i++) {
      const angle = kit.rnd(seed, i) * TAU,
        distance = 4 + 16 * easeOut(progress);
      kit.part(
        'leaf',
        vec3(body.x + Math.cos(angle) * distance, body.y + kit.srnd(seed, i + 20) * 9, body.z + Math.sin(angle) * distance),
        3,
        palette[1],
        palette[3],
        1 - progress * progress,
        {
          add: false,
          rot: angle + age * 0.3,
        },
      );
    }
  }),
    kit.spawn(6, (progress) =>
      kit.flare(body, 11 * scale * (0.6 + 0.6 * easeOut(progress)), DRAIN_GREEN[1], palette[0], 0.7 * (1 - progress * progress), hit.n),
    ),
    kit.sparks(body, 5, 3, palette[2], palette[0], 14, {
      dir: dir.clone().negate(),
      spread: 0.8,
      len: 7,
    }),
    !(frame - (data.healAt ?? -99) < 14) &&
      ((data.healAt = frame),
      kit.spawn(28, (progress, age, seed) => {
        const userBody = kit.body(user),
          height = kit.H(user),
          radius = user.radius || 12,
          feetHeight = Math.max(0, user.z || 0);
        kit.rim?.(user, [palette[0], palette[1], palette[2], palette[3]], 0.45 * (1 - progress));
        for (let i = 0; i < 8; i++) {
          const angle = i * 0.785 + kit.rnd(seed, i),
            y = feetHeight + height * 1.2 * ((progress + kit.rnd(seed, i + 9)) % 1);
          kit.part(
            i % 2 ? 'dot' : 'star',
            vec3(userBody.x + Math.cos(angle) * radius * 1.2, y, userBody.z + Math.sin(angle) * radius * 1.2),
            i % 2 ? 1.4 : 2.4,
            DRAIN_GREEN[1],
            DRAIN_GREEN[0],
            (1 - progress) * 0.9,
            {
              add: true,
              rot: age * 0.1,
            },
          );
        }
        drawFlatRing(
          kit,
          vec3(userBody.x, 0.7, userBody.z),
          radius * (1.2 + 0.6 * progress),
          DRAIN_GREEN[0],
          palette[0],
          0.6 * (1 - progress),
        );
      })));
}
// Builds a beam draw for a stream of fire: with opts.deep its own tubes, flare, flames, light and sparks, else v2.js beamNow in
// fire style; then 12 flames along it (colour opts.hot or palette[1]) and six licks. Nothing in this module or elsewhere uses it.
const flameDrawFor =
    (opts = {}) =>
    (kit, palette, from, to, width, frame, seed, alpha) => {
      const span = lineFrame(from, to);
      if (!span) return;
      const { L: length, at: pointAt } = span;
      opts.deep
        ? (kit.tube(from, to, width * 0.7, palette[0], palette[3], alpha * 0.4, {
            scroll: 2.2,
            tileU: length / 44,
            erode: 0.45,
            seed: 0.7,
            hot: 0,
          }),
          drawTube(kit, from, span.U, length, width * 0.3, palette[0], palette[3], alpha * 0.85, {
            mode: 1,
            scroll: 4,
            seed: 0.2,
            hot: 0.1,
            erode: 0.12,
          }),
          kit.tube(from, to, width * 0.1, palette[1], palette[0], alpha * 0.6, {
            scroll: 4,
            hot: 0.4,
            erode: 0.2,
          }),
          kit.flare(from, width * 1.8, palette[2], palette[0], 0.7 * alpha, frame * 0.11),
          frame % 4 === 0 && kit.blaze(to, 2, width * 1.3, palette[0], palette[3], 14, width * 1.4, 0.5),
          kit.light(to, palette[1], 0.8 * alpha, 100),
          frame % 2 === 0 &&
            kit.sparks(to, 3, 3.2, palette[2], palette[0], 12, {
              dir: from.clone().sub(to).normalize(),
              spread: 1.3,
              len: 7,
              w: 1.5,
            }))
        : beamNow(
            kit,
            {
              style: 'fire',
            },
            palette,
            from,
            to,
            width,
            frame,
            seed,
            alpha,
          );
      for (let i = 0; i < 12; i++) {
        const variation = kit.rnd(seed, i),
          share = (i / 12 + frame * 0.05 * (0.7 + 0.6 * variation)) % 1;
        kit.flame(
          pointAt(share * length, i * 2.4 + frame * 0.1, width * (0.2 + 1.1 * share) * variation),
          width * (0.7 + 1.5 * share),
          opts.hot || palette[1],
          palette[3],
          (opts.deep ? 0.28 : 0.4) * alpha * Math.min(1, 6 * share) * Math.min(1, 3 * (1 - share)),
          0.2 + 0.5 * share,
          i + frame * 0.05,
        );
      }
      for (let i = 0; i < 6; i++) {
        const variation = kit.rnd(seed, i + 40),
          share = (variation + frame * 0.04) % 1;
        kit.lick(
          pointAt(share * length, i * 1.9, width * share).add(vec3(0, width * 0.6, 0)),
          width * 1.2,
          width * 2.6,
          opts.hot || palette[1],
          palette[3],
          0.5 * alpha * Math.min(1, 4 * (1 - share)),
          0.3 + 0.3 * share,
        );
      }
    },
  // Dragon Breath: purple breath with teal flames.
  DRAGON_BREATH_COLORS = [
    [120, 66, 232],
    [178, 136, 255],
    [214, 186, 255],
    [34, 14, 96],
  ],
  BREATH_TEAL = [80, 226, 214],
  BREATH_TEAL_DARK = [16, 96, 120];
/**
 * Draws one frame of Dragon Breath (beam draw): two purple cones of breath opening out from the start to the end around a thin
 * core, purple puffs and teal flames carried along it, puffs, a flame, lights, a ground glow and sparks every 2nd frame at the
 * ends. After each hit (data.gustAt, set by dragonBreathHit) the breath swells by up to 35%, easing back over 12 frames. The
 * palette argument is not used.
 */
function dragonBreathDraw(kit, palette, from, to, width, frame, seed, alpha, use) {
  const span = lineFrame(from, to);
  if (!span) return;
  const { U: dir, L: length, at: pointAt } = span,
    back = dir.clone().negate(),
    gust = use?.data?.gustAt != null ? Math.max(0, 1 - (frame - use.data.gustAt) / 12) : 0,
    swell = 1 + 0.35 * gust + 0.06 * Math.sin(frame * 1.1);
  (kit.cone(to, back, width * 1.6 * swell, length, DRAGON_BREATH_COLORS[0], DRAGON_BREATH_COLORS[3], alpha * 0.85, {
    add: false,
    scroll: -4.2,
    erode: 0.42,
    hot: 0,
    tileU: Math.max(1.5, length / 40),
    seed: 0.3,
  }),
    kit.cone(to, back, width * 0.95 * swell, length, DRAGON_BREATH_COLORS[1], DRAGON_BREATH_COLORS[0], alpha * 0.4, {
      add: true,
      scroll: -5.6,
      erode: 0.55,
      hot: 0.15,
      tileU: Math.max(1.5, length / 30),
      seed: 0.7,
    }),
    kit.tube(from, to, width * 0.1, DRAGON_BREATH_COLORS[2], DRAGON_BREATH_COLORS[0], alpha * 0.6, {
      scroll: 6,
      hot: 0.4,
      erode: 0.25,
      tileU: length / 30,
    }));
  for (let i = 0; i < 10; i++) {
    const variation = kit.rnd(seed, i),
      share = (i / 10 + frame * 0.045 * (0.7 + 0.6 * variation)) % 1,
      along = share * length,
      puffSize = width * (0.3 + 1.4 * share) * swell;
    kit.puff(
      pointAt(along, i * 2.4 + frame * 0.12, puffSize * 0.6 * variation),
      puffSize * (0.9 + 0.5 * variation),
      DRAGON_BREATH_COLORS[0],
      DRAGON_BREATH_COLORS[3],
      0.75 * alpha * Math.min(1, 6 * share) * Math.min(1, 3 * (1 - share)),
      0.25 + 0.4 * share,
      i + frame * 0.05,
    );
  }
  for (let i = 0; i < 7; i++) {
    const variation = kit.rnd(seed, i + 40),
      share = (variation + frame * 0.05) % 1,
      lickPos = pointAt(share * length, i * 1.9 + frame * 0.2, width * (0.5 + 0.8 * share) * swell);
    kit.lick(
      lickPos.add(vec3(0, width * 0.5, 0)),
      width * (0.8 + 0.6 * share),
      width * (1.8 + 1.4 * share),
      BREATH_TEAL,
      BREATH_TEAL_DARK,
      0.6 * alpha * Math.min(1, 5 * share) * Math.min(1, 4 * (1 - share)),
      0.3 + 0.3 * share,
      i,
    );
  }
  (kit.flare(from, width * 1.3, DRAGON_BREATH_COLORS[2], DRAGON_BREATH_COLORS[0], 0.6 * alpha, frame * 0.11),
    kit.puff(from, width * 0.7, DRAGON_BREATH_COLORS[1], DRAGON_BREATH_COLORS[3], 0.8 * alpha, 0.2, frame * 0.1),
    kit.puff(to, width * 1.5 * swell, DRAGON_BREATH_COLORS[0], DRAGON_BREATH_COLORS[3], 0.7 * alpha, 0.35, frame * 0.13),
    kit.flame(to, width * 1.1 * swell, DRAGON_BREATH_COLORS[1], DRAGON_BREATH_COLORS[3], 0.35 * alpha, 0.4, -frame * 0.1),
    kit.light(from, DRAGON_BREATH_COLORS[1], 0.5 * alpha, 80),
    kit.light(to, DRAGON_BREATH_COLORS[1], 0.8 * alpha, 100),
    glowPool(kit, to, width * 3, DRAGON_BREATH_COLORS[0], 0.2 * alpha),
    frame % 2 === 0 &&
      kit.sparks(to, 3, 3.2, BREATH_TEAL, DRAGON_BREATH_COLORS[0], 14, {
        dir: back,
        spread: 1.3,
        len: 7,
        w: 1.5,
      }));
}
/**
 * Dragon Breath hit; from the third hit on (hit.n >= 2) it is stronger. Marks data.gustAt (the breath swells), a purple coat on
 * the target for 10 frames, a dark strike burst, shake, a purple and a teal column of flame rising from the target's feet for 20
 * frames, smoke, embers and a ring spreading on the ground; on the first and the strong hits also a dark scorch for 70 frames.
 */
function dragonBreathHit(use, kit, hit, palette, body, scale, dir) {
  const data = use.data,
    target = hit.t,
    frame = kit.frame,
    feet = kit.feet(target).setY(0.6),
    radius = target.radius || 12,
    height = kit.H(target),
    strong = hit.n >= 2;
  ((data.gustAt = frame),
    coatBody(kit, target, DRAGON_BREATH_COLORS[0], DRAGON_BREATH_COLORS[3], 10, 0.5),
    kit.strikeHit(body, DRAGON_BREATH_COLORS, (strong ? 1.1 : 0.8) * scale, dir, {
      h: hit,
      smoke: false,
      dark: true,
    }),
    shake(kit, strong ? 0.45 : 0.25, body),
    kit.spawn(20, (progress) => {
      const grow = easeOut(progress);
      (kit.cone(
        feet,
        null,
        radius * (1.2 + 0.5 * grow),
        height * (1.4 + (strong ? 1 : 0.4)) * easeOut(progress * 2.2),
        DRAGON_BREATH_COLORS[0],
        DRAGON_BREATH_COLORS[3],
        0.7 * (1 - progress) ** 1.3,
        {
          add: false,
          scroll: 3.6,
          erode: 0.35 + 0.55 * progress,
          hot: 0,
        },
      ),
        kit.cone(
          feet,
          null,
          radius * 0.9,
          height * 1.3 * easeOut(progress * 2.4),
          BREATH_TEAL,
          BREATH_TEAL_DARK,
          0.4 * (1 - progress) ** 1.5,
          {
            scroll: 4.4,
            erode: 0.5 + 0.4 * progress,
            hot: 0.1,
          },
        ));
    }),
    kit.billow(body, 4, 6 * scale, [96, 60, 150], [30, 14, 60], 40, 9 * scale, 0.45, 0.7),
    kit.embers?.(body, 6, [BREATH_TEAL, DRAGON_BREATH_COLORS[1], DRAGON_BREATH_COLORS[2], DRAGON_BREATH_COLORS[3]], 70, {
      spread: 12 * scale,
    }),
    kit.spawn(16, (progress) =>
      drawHoop(
        kit,
        feet,
        Y_AXIS,
        6 + (strong ? 44 : 30) * scale * easeOut(progress),
        3 * (1 - progress * 0.6),
        DRAGON_BREATH_COLORS[1],
        DRAGON_BREATH_COLORS[0],
        DRAGON_BREATH_COLORS[3],
        0.85 * (1 - progress) ** 1.3,
        {
          erode: progress * 0.5,
        },
      ),
    ),
    (!hit.n || strong) &&
      kit.spawn(70, (progress) => {
        drawDisc(kit, feet, radius * 1.9, [52, 26, 84], [16, 8, 30], 0.7 * (1 - progress * progress), {
          erode: 0.3,
        });
      }));
}
// A fire hit: flames, a strike burst every 3rd hit (sparks otherwise) and a scorch on the ground on the first. Nothing uses it.
function flameHit(use, kit, hit, palette, body, scale, dir) {
  (kit.blaze(body, 2, 6 * scale, palette[0], palette[3], 20, 10 * scale, 0.6),
    hit.n % 3 === 0
      ? kit.strikeHit(body, palette, 0.75 * scale, dir, {
          smoke: hit.n === 0,
        })
      : kit.sparks(body, 5, 3.2, palette[2], palette[0], 14, {
          dir: dir,
          spread: 1,
          len: 6,
        }));
  const feet = kit.feet(hit.t).setY(0.6);
  hit.n ||
    kit.spawn(50, (progress) =>
      drawDisc(kit, feet, (hit.t.radius || 12) * 1.8, SCORCH[0], SCORCH[1], 0.7 * (1 - progress * progress), {
        erode: 0.3,
      }),
    );
}
/**
 * Builds a def for a widening cone of breath, wind or powder from the user to the target. It does not follow the 2D beam's shape:
 * the beam (segment) only tells it when the move is on. The move's own 2D lights and particles are hidden. The cone starts
 * (data.go) on the first hit, when the 2D beam shows, or after opts.delay (12) frames, calling opts.release(use, kit, palette,
 * from, dir); before that the user charges (opts.charge or breathCharge, charge 0–1 over 12 frames). The tip then moves out
 * opts.reach (10) a frame from 16, up to opts.past (30) beyond the far side of the target; the cone is 4 wide at the user and
 * (target radius × 1.5 + 20) × opts.wide (1) at full reach, aimed at the middle of the target; opts.arc bows it up in the middle.
 * It fades in over 5 frames. It fades out over opts.fade (18) frames once the move ends, or while live once the 2D beam has been
 * gone for over 10 frames with no hit for 14 (data.offAt; it comes back with the beam). opts.stay (70) frames after the fade
 * starts everything stops. Layers, all optional:
 * - sheath: [{r, a, ca, cb, scroll, erode, hot, seed}]: cones from the tip back to the user, r times the tip width.
 * - lumps {n, add, ca, cb, a, size}: flames (add) or puffs (default MIST colours) flowing along; opts.speed (1) sets the flow.
 * - streaks {n, len, ca, cb}: wind streaks flowing along.
 * - pics: [{cell, n, add, ca, cb, size, w, h, up, spin, swirl, speed, a, erode}]: groups of particles flowing along; up keeps
 *   them unturned, else they spin by spin (0.12), half each way.
 * - mouth: false leaves out the flare and glow at the start.
 * - haze {add, ca, cb, a}: once the tip has passed the target, seven flames (add) or puffs circling the target, with a light.
 * - floor {add, ca, cb, a, hot}: a strip on the ground under the cone, widening over 40 frames, fading out with stay.
 * - took {test(use, target, data), show(use, kit, target, palette)}: shown once, the first frame test is true while live or up
 *   to 50 frames after the end; start stores the target's status in data.s0 for it.
 * - frame(use, kit, palette, info): called each frame with info {tb: aim point, a: strength, from, U: direction, L0: distance,
 *   Rt: target radius, Ht: target height}.
 * - onHit(use, kit, hit, palette, body, scale, dir, opts) (default breathHit), onMiss(use, kit, hit, palette) (once),
 *   onEnd(use, kit, palette).
 * Errors in took.show, release, frame, onMiss and onEnd are swallowed. The cone's state (from, target feet and size) is kept on
 * use.data while live, so it stays in place after the end; data.reach and data.hz (haze strength) are stored for frame hooks.
 */
const breath = (opts = {}) => ({
  track: true,
  hideParticles: () => true,
  hideLights: () => true,
  start(use) {
    use.data.s0 = use.t.status;
  },
  frame(use, kit) {
    const frame = kit.frame,
      data = use.data,
      user = use.f,
      target = use.t,
      palette = paletteFor(opts, use),
      seed = use.seed;
    if (opts.took && !data.took && (use.live || frame - use.ended < 50) && opts.took.test(use, target, data)) {
      data.took = true;
      try {
        opts.took.show(use, kit, target, palette);
      } catch {}
    }
    const line = use.live ? segment(use, kit) : null;
    (line && ((data.segAt = frame), (data.segEver = true)),
      use.live && data.segEver && data.offAt == null && frame - data.segAt > 10 && frame - (data.hitAt ?? -99) > 14 && (data.offAt = frame),
      line && data.offAt != null && (data.offAt = null));
    const fadeStart = use.live ? data.offAt : use.ended,
      fadeOut = fadeStart == null ? 0 : clamp01((frame - fadeStart) / (opts.fade ?? 18)),
      stayProgress = fadeStart == null ? 0 : (frame - fadeStart) / (opts.stay ?? 70);
    if (stayProgress >= 1 || stayProgress < 0) return;
    use.live &&
      ((data.from = fromOf(kit, user, opts.from)),
      (data.c = kit.feet(target)),
      (data.Rt = target.radius || 12),
      (data.Ht = kit.H(target)),
      (data.base = Math.max(0, target.z || 0)));
    const from = data.from,
      targetFeet = data.c;
    if (!from || !targetFeet) return;
    const targetRadius = data.Rt,
      targetHeight = data.Ht;
    if (use.live && data.go == null && (use.hits.length || use.age > (opts.delay ?? 12) || line)) {
      data.go = frame;
      try {
        opts.release?.(
          use,
          kit,
          palette,
          from,
          vec3(targetFeet.x, data.base + targetHeight * 0.5, targetFeet.z)
            .sub(from)
            .normalize(),
        );
      } catch {}
    }
    if (data.go == null) {
      use.live && (opts.charge || breathCharge)(use, kit, palette, Math.min(1, use.age / 12), opts);
      return;
    }
    const aimPoint = vec3(targetFeet.x, data.base + targetHeight * 0.5, targetFeet.z),
      dir = aimPoint.clone().sub(from),
      distance = dir.length() || 1;
    dir.multiplyScalar(1 / distance);
    const flatDir = vec3(dir.x, 0, dir.z);
    (flatDir.lengthSq() < 0.01 && flatDir.set(1, 0, 0), flatDir.normalize());
    const side = perp(flatDir),
      maxReach = distance + targetRadius + (opts.past ?? 30),
      speed = opts.speed ?? 1,
      reach = Math.min(maxReach, 16 + (frame - data.go) * (opts.reach ?? 10)),
      strength = (1 - fadeOut) * Math.min(1, (frame - data.go + 1) / 5),
      spread = (targetRadius * 1.5 + 20) * (opts.wide ?? 1),
      widthAt = (share) => 4 + spread * share,
      pointAt = (along, angle, offset) => {
        const point = from
          .clone()
          .addScaledVector(dir, along)
          .addScaledVector(side, Math.cos(angle) * offset);
        return (
          (point.y += Math.sin(angle) * offset * 0.8 + (opts.arc ? Math.sin(Math.min(1, along / distance) * Math.PI) * opts.arc : 0)),
          point.y < 1.5 && (point.y = 1.5),
          point
        );
      };
    if (strength > 0.02) {
      const tip = from.clone().addScaledVector(dir, reach),
        back = dir.clone().negate(),
        tipWidth = widthAt(reach / maxReach);
      for (const layer of opts.sheath || [])
        kit.cone(tip, back, tipWidth * layer.r, reach, layer.ca || palette[0], layer.cb || palette[3], layer.a * strength, {
          tail: 0.04,
          scroll: -(layer.scroll ?? 3),
          tileU: Math.max(1.5, reach / 50),
          erode: layer.erode ?? 0.5,
          hot: layer.hot ?? 0,
          seed: layer.seed ?? 0.2,
        });
      const lumps = opts.lumps;
      if (lumps)
        for (let i = 0; i < lumps.n; i++) {
          const variation = kit.rnd(seed, i * 3),
            spreadShare = kit.rnd(seed, i * 3 + 1),
            sizeShare = kit.rnd(seed, i * 3 + 2),
            share = (i / lumps.n + frame * 0.022 * speed * (0.7 + 0.6 * variation)) % 1,
            along = share * maxReach;
          if (along > reach) continue;
          const lumpAlpha = strength * Math.min(1, 7 * share) * Math.min(1, 4 * (1 - share)),
            lumpPos = pointAt(along, i * 2.4 + frame * 0.1 + share * 4, widthAt(share) * (0.25 + 0.75 * spreadShare)),
            lumpSize = (lumps.size ?? 5) * (0.45 + 1.7 * share) * (0.7 + 0.6 * sizeShare);
          lumps.add
            ? kit.flame(
                lumpPos,
                lumpSize,
                lumps.ca || palette[1],
                lumps.cb || palette[3],
                (lumps.a ?? 0.4) * lumpAlpha,
                0.2 + 0.55 * share,
                i + frame * 0.04,
              )
            : kit.puff(
                lumpPos,
                lumpSize,
                lumps.ca || MIST[0],
                lumps.cb || MIST[1],
                (lumps.a ?? 0.4) * lumpAlpha,
                0.3 + 0.3 * share,
                i + frame * 0.03,
              );
        }
      const streaks = opts.streaks;
      if (streaks)
        for (let i = 0; i < streaks.n; i++) {
          const variation = kit.rnd(seed, i * 3 + 200),
            spreadShare = kit.rnd(seed, i * 3 + 201),
            share = (i / streaks.n + frame * 0.05 * speed * (0.7 + 0.6 * variation)) % 1,
            along = share * maxReach;
          along > reach ||
            kit.streak(
              pointAt(along, i * 1.9 + share * 2.5, widthAt(share) * (0.2 + 0.9 * spreadShare)),
              dir,
              (streaks.len ?? 40) * (0.4 + 0.6 * variation),
              1.4 + 1.1 * spreadShare,
              streaks.ca || palette[2],
              streaks.cb || palette[0],
              0.8 * strength * Math.min(1, 6 * share) * Math.min(1, 5 * (1 - share)),
            );
        }
      let saltBase = 400;
      for (const pic of opts.pics || []) {
        for (let i = 0; i < pic.n; i++) {
          const variation = kit.rnd(seed, i * 3 + saltBase),
            spreadShare = kit.rnd(seed, i * 3 + saltBase + 1),
            share = (i / pic.n + frame * 0.03 * speed * (pic.speed ?? 1) * (0.7 + 0.6 * variation)) % 1,
            along = share * maxReach;
          if (along > reach) continue;
          const picAlpha = strength * Math.min(1, 7 * share) * Math.min(1, 5 * (1 - share)) * (pic.a ?? 1),
            picPos = pointAt(along, i * 2.1 + frame * (pic.swirl ?? 0.16) + share * 5, widthAt(share) * (0.3 + 0.8 * spreadShare)),
            picSize = (pic.size ?? 3) * (0.6 + 0.8 * spreadShare) * (0.6 + 0.7 * share);
          kit.part(pic.cell, picPos, picSize, pic.ca || palette[2], pic.cb || palette[0], picAlpha, {
            add: !!pic.add,
            w: pic.w ? pic.w * picSize : void 0,
            h: pic.h ? pic.h * picSize : void 0,
            rot: pic.up ? 0 : frame * (pic.spin ?? 0.12) * (variation > 0.5 ? 1 : -1) + i,
            erode: pic.erode ? pic.erode * share : 0,
          });
        }
        saltBase += 200;
      }
      opts.mouth !== false &&
        (kit.flare(from, 6 + 2 * Math.sin(frame * 0.8), palette[2], palette[0], 0.5 * strength, frame * 0.07),
        kit.bloom(from, 10, palette[0], 0.15 * strength));
      const hazeAlpha = strength * clamp01((reach - distance + 14) / 30),
        haze = opts.haze;
      if (hazeAlpha > 0.02 && haze) {
        for (let i = 0; i < 7; i++) {
          const angle = frame * 0.11 + i * 0.9,
            hazeRadius = targetRadius * (1.2 + 0.3 * Math.sin(i * 1.7)),
            hazePos = vec3(
              aimPoint.x + Math.cos(angle) * hazeRadius,
              data.base + targetHeight * (0.2 + 0.12 * i),
              aimPoint.z + Math.sin(angle) * hazeRadius,
            );
          haze.add
            ? kit.flame(
                hazePos,
                targetRadius * 0.8,
                haze.ca || palette[1],
                haze.cb || palette[3],
                0.3 * hazeAlpha,
                0.4 + 0.15 * Math.sin(frame * 0.2 + i),
                i + frame * 0.03,
              )
            : kit.puff(
                hazePos,
                targetRadius * (0.8 + 0.4 * kit.rnd(seed, i + 600)),
                haze.ca || MIST[0],
                haze.cb || MIST[1],
                (haze.a ?? 0.28) * hazeAlpha,
                0.38 + 0.15 * Math.sin(frame * 0.2 + i),
                i + frame * 0.02,
              );
        }
        kit.light(vec3(aimPoint.x, aimPoint.y + 6, aimPoint.z), palette[1], 0.6 * hazeAlpha, 90);
      }
      ((data.reach = reach), (data.hz = hazeAlpha));
    }
    const floor = opts.floor;
    if (floor) {
      const floorFade = 1 - stayProgress * stayProgress,
        floorLength = (data.reach || 0) * Math.hypot(dir.x, dir.z),
        floorGrow = clamp01((frame - data.go) / 40);
      floorLength > 6 &&
        kit.vfx.mesh(
          'disc',
          !!floor.add,
          vec3(from.x + flatDir.x * floorLength * 0.5, 0.5, from.z + flatDir.z * floorLength * 0.5),
          [floorLength * 0.5 + 6, 1, 7 + spread * 0.4 * floorGrow],
          xAxisTo(flatDir),
          floor.ca,
          floor.cb,
          (floor.a ?? 0.55) * floorFade,
          {
            mode: 0,
            ...FULL_SWEEP,
            scroll: 0.04,
            tileU: 2,
            tileV: 1.5,
            seed: 0.4,
            hot: floor.hot ?? 0.3,
            erode: 0.66 - 0.2 * floorGrow,
          },
        );
    }
    try {
      opts.frame?.(use, kit, palette, {
        tb: aimPoint,
        a: strength,
        from: from,
        U: dir,
        L0: distance,
        Rt: targetRadius,
        Ht: targetHeight,
      });
    } catch {}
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
    ((use.data.hitAt = kit.frame), (opts.onHit || breathHit)(use, kit, hit, palette, body, scale, dir, opts));
  },
  miss(use, kit, hit) {
    if (!use.data.missShown) {
      use.data.missShown = true;
      try {
        opts.onMiss?.(use, kit, hit, paletteFor(opts, use));
      } catch {}
    }
  },
  end(use, kit) {
    try {
      opts.onEnd?.(use, kit, paletteFor(opts, use));
    } catch {}
  },
});
// The default breath charge: a glow at the start point and seven bits (the first pics particle, else small flames) circling in
// closer as charge grows.
function breathCharge(use, kit, palette, charge, opts) {
  const from = use.data.from || kit.mouth(use.f),
    frame = kit.frame,
    firstPic = opts.pics?.[0];
  kit.bloom(from, 7 + 4 * charge, palette[0], 0.22 * charge);
  for (let i = 0; i < 7; i++) {
    const angle = frame * 0.3 + i * 0.9,
      distance = 9 - 4 * charge,
      point = from.clone().add(vec3(Math.cos(angle) * distance, Math.sin(angle * 1.3) * distance * 0.6, Math.sin(angle) * distance));
    firstPic
      ? kit.part(firstPic.cell, point, (firstPic.size ?? 3) * 0.8, firstPic.ca || palette[2], firstPic.cb || palette[0], 0.9 * charge, {
          add: !!firstPic.add,
          rot: frame * 0.1 + i,
        })
      : kit.flame(point, 3, palette[1], palette[3], 0.5 * charge, 0.3, i);
  }
}
// The default breath hit: a strike burst every 3rd hit (with a ring when the hit number is also even), sparks otherwise.
function breathHit(use, kit, hit, palette, body, scale, dir) {
  hit.n % 3 === 0
    ? kit.strikeHit(body, palette, 0.7 * scale, dir, {
        smoke: false,
        ring: hit.n % 2 === 0,
      })
    : kit.sparks(body, 5, 3, palette[2], palette[1], 14, {
        dir: dir,
        spread: 1,
        len: 6,
      });
}
// A took check for breath and sound: the target is asleep now but was not when the move started (data.s0); shows sleepZs.
const FELL_ASLEEP = {
    test: (use, target, data) => target.status === 'slp' && data.s0 !== 'slp',
    show: (use, kit, target) => sleepZs(kit, target, show(aim(kit, use))),
  },
  // Fire.
  FIRE_COLORS = paletteOf('fire'),
  EMBER_GOLD = [255, 220, 90],
  FIRE_SMOKE = [
    [86, 70, 66],
    [30, 24, 24],
  ],
  /**
   * A breath def for a great cone of fire (Overheat, Blast Burn). opts: wide (1.25), size (flame size, 1), boom (strike size, and
   * the big first hit). It starts after at most 45 frames: while charging, flames lick up around the user inside a shell, over a glow on
   * the ground, with a light. Then a cone of flame with flame lumps, rising tongues, embers and smoke; flames around the target
   * once it reaches; scorched ground under it. Each hit adds flames; at most every 15 frames (data.pillarAt) also a column of fire
   * on the target for 18 frames, a strike burst, ember sparks, shake and embers. With boom the first hit also brings shake 0.9,
   * a big fireball, a tall column of fire, thick smoke, debris, cracks on the ground for 130 frames and three wide rings 4 frames
   * apart. At the end the user's mouth smokes for 40 frames.
   */
  fireCone = (opts = {}) =>
    breath({
      type: 'fire',
      delay: 45,
      wide: opts.wide ?? 1.25,
      past: 40,
      reach: 12,
      stay: 80,
      sheath: [
        {
          r: 1.15,
          a: 0.3,
          scroll: 3,
          erode: 0.45,
        },
        {
          r: 0.7,
          a: 0.28,
          ca: FIRE_COLORS[1],
          cb: FIRE_COLORS[0],
          scroll: 4.6,
          erode: 0.55,
          hot: 0.3,
          seed: 0.7,
        },
      ],
      lumps: {
        n: 30,
        add: true,
        ca: FIRE_COLORS[1],
        cb: FIRE_COLORS[3],
        a: 0.42,
        size: 6.5 * (opts.size ?? 1),
      },
      pics: [
        {
          cell: 'flame',
          n: 14,
          add: true,
          ca: FIRE_COLORS[2],
          cb: FIRE_COLORS[0],
          size: 6 * (opts.size ?? 1),
          w: 1.3,
          h: 2.8,
          up: true,
          a: 0.7,
        },
        {
          cell: 'dot',
          n: 18,
          add: true,
          ca: EMBER_GOLD,
          cb: FIRE_COLORS[0],
          size: 1.1,
        },
        {
          cell: 'smoke',
          n: 10,
          add: false,
          ca: FIRE_SMOKE[0],
          cb: FIRE_SMOKE[1],
          size: 8,
          a: 0.5,
          erode: 0.7,
        },
      ],
      haze: {
        add: true,
      },
      floor: {
        ca: SCORCH[0],
        cb: SCORCH[1],
        a: 0.7,
        hot: 0,
      },
      charge(use, kit, palette, charge) {
        const user = use.f,
          body = kit.body(user),
          frame = kit.frame,
          radius = user.radius || 12,
          height = kit.H(user),
          feetHeight = Math.max(0, user.z || 0);
        for (let i = 0; i < 8; i++) {
          const angle = i * 0.785 + frame * 0.05,
            phase = (frame * 0.07 + i * 0.37) % 1,
            lickHeight = (14 + 16 * charge) * (0.6 + 0.6 * phase);
          kit.lick(
            vec3(body.x + Math.cos(angle) * radius * 1.25, feetHeight + lickHeight * 0.5, body.z + Math.sin(angle) * radius * 1.25),
            7 + 5 * charge,
            lickHeight,
            palette[1],
            palette[0],
            0.5 * charge * (1 - phase),
            0.25 + 0.6 * phase,
          );
        }
        (kit.shell(body, Math.max(radius, height * 0.5) * 1.4, palette[1], palette[3], 0.4 * charge, {
          scroll: 2.4,
          erode: 0.35,
        }),
          drawDisc(kit, vec3(body.x, 0.6, body.z), radius * 1.8, palette[1], palette[3], 0.35 * charge, {
            add: true,
            erode: 0.45,
            scroll: 0.6,
          }),
          kit.light(body, palette[1], 0.7 * charge, 90));
      },
      onHit(use, kit, hit, palette, body, scale, dir) {
        const data = use.data,
          frame = kit.frame,
          target = hit.t;
        if ((kit.blaze(body, 5, 6 * scale, palette[1], palette[3], 20, 9 * scale, 0.7), frame - (data.pillarAt ?? -99) > 14)) {
          data.pillarAt = frame;
          const feet = kit.feet(target).setY(0.5),
            radius = target.radius || 12,
            height = kit.H(target);
          (kit.spawn(18, (progress) => {
            kit.cone(
              feet,
              null,
              radius * 1.3 * (1 + 0.4 * progress),
              height * 2.1 * easeOut(progress * 2.2),
              palette[1],
              palette[3],
              0.5 * (1 - progress) ** 1.3,
              {
                scroll: 3.5,
                erode: 0.3 + 0.6 * progress,
                hot: 0.2,
              },
            );
          }),
            kit.strikeHit(body, palette, (opts.boom ?? 1) * scale, dir, {
              smoke: !hit.n,
              h: hit,
            }),
            kit.sparks(body, 8, 4, EMBER_GOLD, palette[0], 22, {
              up: 1,
              len: 6,
              grav: 0.05,
            }),
            shake(kit, 0.35 * (opts.boom ?? 1), body),
            kit.embers?.(body, 10, palette, 90, {
              spread: 14 * scale,
              size: 1.5,
            }));
        }
        if (opts.boom && !hit.n) {
          (shake(kit, 0.9, body),
            kit.spawn(26, (progress) =>
              kit.orb(body, (10 + 44 * easeOut(progress)) * scale, palette[1], palette[0], 0.7 * (1 - progress) ** 1.6, {
                erode: 0.15 + progress * 0.8,
                scroll: 2,
                hot: 0.3,
              }),
            ),
            kit.spawn(30, (progress) => {
              const coneBase = kit.feet(target).setY(0.5),
                grow = easeOut(progress * 1.5);
              kit.cone(
                coneBase,
                null,
                (target.radius || 12) * (2 + 1.4 * grow),
                kit.H(target) * 4 * grow,
                palette[1],
                palette[3],
                0.55 * (1 - progress) ** 1.3,
                {
                  scroll: 4,
                  erode: 0.3 + 0.6 * progress,
                  hot: 0.2,
                },
              );
            }),
            kit.billow(body, 10, 12 * scale, FIRE_SMOKE[0], FIRE_SMOKE[1], 70, 18 * scale, 0.7, 0.85),
            kit.debris(kit.feet(target).setY(2), 8, 3.4, [120, 90, 70], [40, 26, 20], 46, {
              size: 2.6 * scale,
              up: 1.5,
            }));
          const feet = kit.feet(target).setY(0.7);
          kit.spawn(130, (progress) =>
            drawDecal(
              kit,
              feet,
              (target.radius || 12) * 3.4,
              'cracks',
              [60, 30, 20],
              [20, 10, 8],
              0.85 * (progress < 0.6 ? 1 : (1 - progress) / 0.4),
              {
                rot: 1,
              },
            ),
          );
          for (let i = 0; i < 3; i++)
            after(kit, i * 4, () =>
              kit.spawn(22, (progress) =>
                drawHoop(
                  kit,
                  feet,
                  Y_AXIS,
                  8 + (90 - 15 * i) * scale * easeOut(progress),
                  4 * (1 - progress * 0.6),
                  EMBER_GOLD,
                  palette[0],
                  palette[3],
                  0.85 * (1 - progress) ** 1.3,
                  {
                    erode: progress * 0.5,
                  },
                ),
              ),
            );
        }
      },
      onEnd(use, kit, palette) {
        const user = use.f;
        kit.spawn(40, (progress, age) => {
          age % 4 === 0 && kit.billow(kit.mouth(user), 1, 5, FIRE_SMOKE[0], FIRE_SMOKE[1], 30, 5, 0.7, 0.6 * (1 - progress));
        });
      },
    }),
  GRASS_COLORS = paletteOf('grass'),
  // Leaf Storm: a wide, fast gale of leaves from the raised hand (or chest) after at most 10 frames: a faint sheath, 16 wind streaks and
  // 96 leaves in three groups (two swirling opposite ways, one glowing), a green haze round the target. Each hit draws a slash
  // across the target and spins leaves out for 20 frames; every 3rd hit also a strike burst and shake 0.25.
  LEAF_STORM = breath({
    type: 'grass',
    from: 'handChest',
    delay: 10,
    wide: 1.45,
    past: 44,
    reach: 13,
    speed: 1.4,
    stay: 60,
    sheath: [
      {
        r: 1.1,
        a: 0.1,
        scroll: 3.4,
        erode: 0.55,
      },
    ],
    streaks: {
      n: 16,
      ca: [240, 255, 200],
      cb: GRASS_COLORS[0],
      len: 36,
    },
    pics: [
      {
        cell: 'leaf',
        n: 56,
        add: false,
        ca: [176, 240, 110],
        cb: [36, 120, 40],
        size: 7,
        spin: 0.5,
        swirl: 0.3,
      },
      {
        cell: 'leaf',
        n: 30,
        add: false,
        ca: [120, 214, 70],
        cb: [20, 84, 30],
        size: 9.5,
        spin: 0.4,
        swirl: -0.24,
        speed: 0.8,
      },
      {
        cell: 'leaf',
        n: 10,
        add: true,
        ca: [240, 255, 200],
        cb: GRASS_COLORS[0],
        size: 3.4,
        spin: 0.6,
        swirl: 0.3,
        speed: 1.2,
      },
    ],
    haze: {
      ca: [150, 214, 110],
      cb: [50, 120, 50],
      a: 0.16,
    },
    onHit(use, kit, hit, palette, body, scale, dir) {
      const faceQuat = show(dir),
        slashSeed = use.seed + hit.n * 131;
      (kit.spawn(12, (progress) => {
        const slashQuat = roll(faceQuat, kit.srnd(slashSeed, 1) * 3),
          head = easeOut(Math.min(1, progress * 3)) * 1.1;
        kit.slash(body, slashQuat, kit.H(hit.t) * 0.6, palette[2], palette[0], progress < 0.5 ? 1 : 2 - 2 * progress, {
          head: head,
          tail: progress < 0.3 ? -0.2 : ((progress - 0.3) / 0.7) * 0.9,
          scroll: 2.5,
          hot: 0.4,
          erode: progress * 0.5,
        });
      }),
        kit.spawn(20, (progress, age, seed) => {
          for (let i = 0; i < 5; i++) {
            const angle = kit.rnd(seed, i) * TAU,
              distance = 5 + 18 * easeOut(progress);
            kit.part(
              'leaf',
              vec3(body.x + Math.cos(angle) * distance, body.y + kit.srnd(seed, i + 20) * 10, body.z + Math.sin(angle) * distance),
              3.6,
              palette[1],
              palette[3],
              1 - progress * progress,
              {
                add: false,
                rot: angle + age * 0.4,
              },
            );
          }
        }),
        hit.n % 3 === 0 &&
          (kit.strikeHit(body, palette, 0.8 * scale, dir, {
            smoke: false,
            h: hit,
          }),
          shake(kit, 0.25, body)));
    },
  }),
  // Builds an ice hit: shards, a flash on even hits, and when the last casing was more than freezeLife - 4 frames ago
  // (data.iceAt) an ice casing (encaseInIce) for freezeLife frames at freezeScale with a frost ring on the ground.
  freezeHitFor = (freezeLife, freezeScale) => (use, kit, hit, palette, body, scale, dir) => {
    const data = use.data,
      frame = kit.frame;
    if (
      (throwShards(kit, body, 4, 3.2, 18, palette, {
        size: 2.2 * scale,
      }),
      hit.n % 2 === 0 &&
        kit.spawn(6, (progress) =>
          kit.flare(body, 10 * scale * (0.6 + 0.6 * easeOut(progress)), WHITE, palette[0], 0.7 * (1 - progress * progress), hit.n),
        ),
      frame - (data.iceAt ?? -99) > freezeLife - 4)
    ) {
      ((data.iceAt = frame), encaseInIce(kit, hit.t, palette, freezeLife, freezeScale, use.seed + hit.n));
      const feet = kit.feet(hit.t).setY(0.8);
      kit.spawn(16, (progress) =>
        drawFlatRing(kit, feet, 6 + 30 * scale * easeOut(progress), palette[1], palette[0], 0.7 * (1 - progress) ** 1.3, {
          erode: progress * 0.5,
        }),
      );
    }
  },
  // Freeze-Dry: a slow cone of freezing mist after at most 10 frames, with streaks, snowflakes and shards, frosty haze round the target
  // and snow on the ground; hits encase the target in ice for 60 frames (freezeHitFor).
  FREEZE_DRY = breath({
    colors: ICE_COLORS,
    delay: 10,
    wide: 1,
    reach: 8,
    speed: 0.8,
    stay: 80,
    sheath: [
      {
        r: 1.1,
        a: 0.12,
        scroll: 2.4,
        erode: 0.5,
      },
    ],
    lumps: {
      n: 34,
      add: false,
      ca: [236, 246, 255],
      cb: [120, 170, 226],
      a: 0.5,
      size: 6,
    },
    streaks: {
      n: 8,
      len: 26,
    },
    pics: [
      {
        cell: 'snow',
        n: 16,
        add: false,
        ca: WHITE,
        cb: SNOW[1],
        size: 3.2,
      },
      {
        cell: 'shard',
        n: 8,
        add: true,
        size: 2.4,
        w: 1.1,
        h: 3,
        spin: 0.25,
      },
    ],
    haze: {
      ca: [236, 246, 255],
      cb: [120, 170, 226],
      a: 0.34,
    },
    floor: {
      ca: SNOW[0],
      cb: SNOW[1],
    },
    onHit: freezeHitFor(60, 1),
  }),
  // Icy Wind: a fast cold gale after at most 6 frames: two faint sheaths, mist, 30 long streaks, snowflakes and glowing wisps, mist round
  // the target and snow on the ground; hits encase the target in a smaller ice casing for 64 frames.
  ICY_WIND = breath({
    colors: ICE_COLORS,
    delay: 6,
    wide: 1.05,
    reach: 13,
    speed: 1.5,
    stay: 70,
    sheath: [
      {
        r: 1.1,
        a: 0.11,
        scroll: 4,
        erode: 0.55,
      },
      {
        r: 0.6,
        a: 0.1,
        ca: ICE_COLORS[1],
        cb: ICE_COLORS[0],
        scroll: 5.4,
        erode: 0.62,
        seed: 0.7,
      },
    ],
    lumps: {
      n: 14,
      add: false,
      ca: MIST[0],
      cb: MIST[1],
      a: 0.3,
      size: 4.5,
    },
    streaks: {
      n: 30,
      len: 54,
    },
    pics: [
      {
        cell: 'snow',
        n: 22,
        add: false,
        ca: WHITE,
        cb: SNOW[1],
        size: 3,
        spin: 0.2,
      },
      {
        cell: 'wisp',
        n: 10,
        add: true,
        ca: ICE_COLORS[2],
        cb: ICE_COLORS[0],
        size: 9,
        spin: 0,
        up: true,
        a: 0.6,
      },
    ],
    haze: {
      ca: MIST[0],
      cb: MIST[1],
      a: 0.22,
    },
    floor: {
      ca: SNOW[0],
      cb: SNOW[1],
      a: 0.5,
    },
    onHit: freezeHitFor(64, 0.55),
  }),
  SILVER_COLORS = [
    [200, 212, 232],
    [236, 242, 252],
    [255, 255, 255],
    [120, 140, 180],
  ],
  /**
   * Silver Wind: a gale of silver scales from the wing after at most 40 frames: two sheaths, 22 long streaks, faint lumps, 76 petals
   * (some glowing), glints and wisps, a faint haze round the target. Each hit swirls petals and stars up around the target for 18
   * frames; even hits add a strike burst, shake 0.2, a ring on the ground and dust. took: when the user's stat stages change
   * (the first test stores their signature in data.fs0), a silver shell swells around the user and a column of light rises from
   * its feet for 26 frames.
   */
  SILVER_WIND = breath({
    colors: SILVER_COLORS,
    from: 'wing',
    delay: 40,
    wide: 1.2,
    reach: 12,
    speed: 1.4,
    stay: 40,
    sheath: [
      {
        r: 1.05,
        a: 0.2,
        ca: SILVER_COLORS[3],
        cb: [50, 64, 110],
        scroll: 4,
        erode: 0.5,
      },
      {
        r: 0.6,
        a: 0.14,
        ca: [190, 206, 240],
        cb: [80, 100, 160],
        scroll: 5.4,
        erode: 0.6,
        seed: 0.7,
      },
    ],
    streaks: {
      n: 22,
      len: 60,
      ca: SILVER_COLORS[1],
      cb: SILVER_COLORS[3],
    },
    lumps: {
      n: 8,
      add: false,
      ca: [190, 200, 226],
      cb: [96, 110, 160],
      a: 0.16,
      size: 5,
    },
    pics: [
      {
        cell: 'petal',
        n: 64,
        add: false,
        ca: [226, 234, 252],
        cb: [70, 90, 160],
        size: 7,
        spin: 0.5,
        swirl: 0.34,
      },
      {
        cell: 'glint',
        n: 14,
        add: true,
        ca: WHITE,
        cb: [190, 214, 255],
        size: 4.4,
        spin: 0.3,
      },
      {
        cell: 'petal',
        n: 12,
        add: true,
        ca: [255, 240, 200],
        cb: [200, 190, 150],
        size: 3.4,
        spin: 0.5,
        swirl: 0.3,
      },
      {
        cell: 'wisp',
        n: 6,
        add: true,
        ca: SILVER_COLORS[1],
        cb: SILVER_COLORS[3],
        size: 10,
        up: true,
        a: 0.4,
      },
    ],
    haze: {
      ca: [200, 210, 236],
      cb: [110, 126, 176],
      a: 0.12,
    },
    onHit(use, kit, hit, palette, body, scale, dir) {
      if (
        (kit.spawn(18, (progress, age, seed) => {
          const target = hit.t,
            radius = (target.radius || 12) * 1.4,
            height = kit.H(target);
          for (let i = 0; i < 8; i++) {
            const angle = age * 0.5 + i * 0.785 + seed;
            kit.part(
              i % 3 ? 'petal' : 'star',
              vec3(
                body.x + Math.cos(angle) * radius * (1 + 0.5 * progress),
                body.y + (i / 8 - 0.5) * height * 0.9 + age * 0.8,
                body.z + Math.sin(angle) * radius * (1 + 0.5 * progress),
              ),
              3,
              WHITE,
              [150, 170, 214],
              1 - progress * progress,
              {
                add: i % 3 === 0,
                rot: angle * 2,
              },
            );
          }
        }),
        hit.n % 2 === 0)
      ) {
        (kit.strikeHit(
          body,
          [
            [150, 170, 214],
            [200, 212, 236],
            [226, 234, 250],
            [70, 90, 150],
          ],
          0.85 * scale,
          dir,
          {
            smoke: false,
            h: hit,
          },
        ),
          shake(kit, 0.2, body));
        const feet = kit.feet(hit.t).setY(0.7);
        (kit.spawn(18, (progress) =>
          drawHoop(
            kit,
            feet,
            Y_AXIS,
            6 + 34 * scale * easeOut(progress),
            2.6 * (1 - progress * 0.5),
            SILVER_COLORS[1],
            SILVER_COLORS[0],
            [50, 64, 110],
            0.8 * (1 - progress) ** 1.3,
            {
              erode: progress * 0.5,
            },
          ),
        ),
          kit.billow(feet.clone().setY(3), 3, 6 * scale, [204, 196, 178], [112, 104, 92], 30, 10 * scale, 0.25, 0.45));
      }
    },
    took: {
      test: (use, target, data) => {
        const signature = stageSignature(use.f);
        return ((data.fs0 ??= signature), signature !== data.fs0);
      },
      show(use, kit) {
        const user = use.f;
        kit.spawn(26, (progress) => {
          const body = kit.body(user),
            radius = Math.max(user.radius || 12, kit.H(user) * 0.5);
          (kit.shell(body, radius * (1.1 + 0.5 * progress), WHITE, SILVER_COLORS[0], 0.6 * (1 - progress), {
            erode: 0.25,
            scroll: 3,
          }),
            kit.tube(
              vec3(body.x, 0.6, body.z),
              vec3(body.x, kit.H(user) * 2 * easeOut(progress * 1.6), body.z),
              radius * 1.1,
              SILVER_COLORS[1],
              SILVER_COLORS[3],
              0.35 * (1 - progress),
              {
                scroll: 4,
                erode: 0.4 + 0.4 * progress,
                hot: 0.1,
              },
            ));
        });
      },
    },
  }),
  /**
   * A breath def for a slow cloud of powder shaken from the crown (Sleep Powder, Spore; famH.js uses it for Poison Gas). opts:
   * colors (required), speck (particle for the glowing specks, default 'dot'). While charging, 14 grains fountain up above the
   * crown over a puff; after at most 8 frames a burst of dust and a ring, then the cloud drifts over in an arc: puffs, dust, glowing
   * specks and soft glows, with a thick cloud round the target; it lingers 46 frames after the end, fading over 26. Each hit adds
   * a dust cloud; a miss puts one beside the target. When the target falls asleep (FELL_ASLEEP), Zs rise for 110 frames while a
   * shell of powder settles round it for 60 frames over a dusty patch, with a ring on the ground and a flash.
   */
  powder = (opts = {}) =>
    breath({
      colors: opts.colors,
      from: 'crown',
      delay: 8,
      wide: 1.05,
      reach: 4.5,
      speed: 0.4,
      past: 6,
      arc: 14,
      stay: 46,
      fade: 26,
      mouth: false,
      sheath: [
        {
          r: 0.9,
          a: 0.1,
          ca: opts.colors[1],
          cb: opts.colors[3],
          scroll: 1.2,
          erode: 0.6,
        },
      ],
      lumps: {
        n: 30,
        add: false,
        ca: opts.colors[1],
        cb: opts.colors[3],
        a: 0.6,
        size: 10,
      },
      pics: [
        {
          cell: 'dot',
          n: 56,
          add: false,
          ca: opts.colors[1],
          cb: opts.colors[3],
          size: 4.4,
          swirl: 0.05,
          spin: 0,
        },
        {
          cell: opts.speck || 'dot',
          n: 26,
          add: true,
          ca: opts.colors[2],
          cb: opts.colors[0],
          size: 2.4,
          swirl: 0.07,
          spin: 0.1,
          speed: 1.3,
        },
        {
          cell: 'soft',
          n: 12,
          add: true,
          ca: opts.colors[0],
          cb: opts.colors[3],
          size: 6,
          a: 0.16,
          swirl: 0.03,
        },
      ],
      haze: {
        ca: opts.colors[1],
        cb: opts.colors[3],
        a: 0.36,
      },
      took: {
        test: FELL_ASLEEP.test,
        show(use, kit, target, palette) {
          sleepZs(kit, target, show(aim(kit, use)), 110);
          const feet = kit.feet(target).setY(0.7),
            radius = shellRadius(kit, target);
          (kit.spawn(60, (progress) => {
            const grow = easeOut(progress * 2);
            (kit.shell(
              kit.body(target),
              [radius * (1.5 - 0.35 * grow), kit.H(target) * (0.75 - 0.15 * grow), radius * (1.5 - 0.35 * grow)],
              palette[1],
              palette[3],
              0.4 * (1 - progress) ** 1.2,
              {
                add: false,
                erode: 0.45 + 0.4 * progress,
                scroll: 0.4,
                hot: 0,
              },
            ),
              drawDisc(kit, feet, radius * (1.4 + 0.5 * grow), palette[1], palette[3], 0.55 * (1 - progress * progress), {
                erode: 0.4,
                scroll: 0.1,
              }));
          }),
            kit.spawn(18, (progress) =>
              drawHoop(
                kit,
                feet,
                Y_AXIS,
                radius * (0.8 + 1.6 * easeOut(progress)),
                2.2,
                palette[2],
                palette[0],
                palette[3],
                0.8 * (1 - progress) ** 1.3,
                {
                  erode: progress * 0.4,
                },
              ),
            ),
            kit.spawn(10, (progress) =>
              kit.flare(
                kit.body(target),
                16 * (0.6 + 0.6 * easeOut(progress)),
                palette[2],
                palette[0],
                0.5 * (1 - progress * progress),
                0.4,
              ),
            ));
        },
      },
      charge(use, kit, palette, charge) {
        const user = use.f,
          crown = kit.crown(user).add(vec3(0, 3, 0)),
          frame = kit.frame;
        for (let i = 0; i < 14; i++) {
          const phase = (frame * 0.04 + i / 14) % 1,
            angle = i * 2.4;
          kit.part(
            'dot',
            crown.clone().add(vec3(Math.cos(angle) * 14 * phase, 12 * phase - 16 * phase * phase, Math.sin(angle) * 14 * phase)),
            2.2,
            palette[1],
            palette[0],
            charge * (1 - phase),
            {
              add: false,
            },
          );
        }
        (kit.puff(crown, 8 + 2 * Math.sin(frame * 0.5), palette[1], palette[3], 0.5 * charge, 0.4, frame * 0.02),
          kit.bloom(crown, 10, palette[0], 0.2 * charge));
      },
      release(use, kit, palette, from) {
        (kit.billow(from, 6, 7, palette[1], palette[3], 40, 10, 0.25, 0.7),
          kit.spawn(16, (progress) =>
            drawHoop(kit, from, Y_AXIS, 4 + 18 * easeOut(progress), 2, palette[2], palette[0], palette[3], 0.8 * (1 - progress) ** 1.3, {
              erode: progress * 0.4,
            }),
          ));
      },
      onHit(use, kit, hit, palette, body, scale) {
        kit.billow(body, 5, 7 * scale, palette[1], palette[3], 40, 10 * scale, 0.15, 0.6);
      },
      onMiss(use, kit, hit, palette) {
        const target = hit.t || use.t,
          cloudPos = kit.body(target).addScaledVector(
            perp(
              aim(kit, {
                f: use.f,
                t: target,
              }),
            ),
            (target.radius || 12) * 1.8,
          );
        kit.billow(cloudPos, 6, 8, palette[1], palette[3], 50, 14, 0.1, 0.55);
      },
    });
// A ring with a zigzag edge round axis at centre: segments tubes between points pushed alternately out (+20%) and in (-14%),
// with a little seeded noise. Skipped at alpha 0.02 or less.
function jaggedRing(kit, centre, axis, radius, thickness, colorA, colorB, alpha, seed, segments = 10, additive = true) {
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
      kit.tube(previous, point, thickness, colorA, colorB, alpha, {
        add: additive,
        scroll: 4,
        hot: additive ? 0.2 : 0,
        tileU: 0.5,
      }),
      (previous = point));
  }
}
/**
 * Builds a def for sound waves rolling from the user to the target. It does not track the 2D shapes; their lights and particles
 * are hidden. start stores, for took tests, the target's status (data.s0), whether it was confused (data.c0), its stat stage
 * signature (data.st0) and the user's (data.fs0). Each frame from opts.delay (5) frames on, fading in over 6 and out over 14
 * after the end: opts.n (4) rings travel in a loop from opts.from (fromOf, default mouth) to 16 past the target's body, at
 * opts.speed (0.035) of the way a frame, though never ahead of a front moving 9 a frame; they start opts.r0 (5) wide and widen by
 * opts.wide (0.28) per unit travelled. With opts.jag they are zigzag rings (with a dark outline, re-jagged every 2 frames), else
 * smooth ones; each carries a faint lens. Five short streaks burst from the start point with a glow, and while live a short cone. Then
 * opts.frame(use, kit, palette, info) with info {from, to, U: direction, L: length, a: strength, dir: aim, nS: ring axis}.
 * On a hit, at most every 5 frames (data.blastAt): shake, two big rings racing from the user to the target for 12 frames and a
 * ring with dust running along the ground for 11. 8 frames after each hit: a strike burst on the target (smoke on even hits),
 * two rings 3 frames apart, then opts.onHit(use, kit, hit, palette, body, scale, aimDir). Hit power grows 30% a hit up to the
 * fourth, times opts.grow (1). The first miss calls opts.onMiss (default soundMiss). took works as in breath but up to 60 frames
 * after the end. Errors in took.show, frame, onHit and onMiss are swallowed.
 */
const sound = (opts = {}) => ({
  hideParticles: () => true,
  hideLights: () => true,
  start(use) {
    const target = use.t,
      data = use.data;
    ((data.s0 = target.status),
      (data.c0 = (target.confusedT || 0) > 0),
      (data.st0 = stageSignature(target)),
      (data.fs0 = stageSignature(use.f)));
  },
  frame(use, kit) {
    const frame = kit.frame,
      data = use.data,
      user = use.f,
      target = use.t,
      palette = paletteFor(opts, use),
      fadeOut = use.live ? 0 : (frame - use.ended) / 14,
      delay = opts.delay ?? 5;
    if (opts.took && !data.took && (use.live || frame - use.ended < 60) && opts.took.test(use, target, data)) {
      data.took = true;
      try {
        opts.took.show(use, kit, target, palette);
      } catch {}
    }
    if (fadeOut >= 1 || fadeOut < 0 || use.age < delay) return;
    const from = use.live ? (data.from = fromOf(kit, user, opts.from)) : data.from,
      to = use.live ? (data.to = kit.body(target)) : data.to;
    if (!from || !to) return;
    const dir = to.clone().sub(from),
      length = dir.length() + 16;
    dir.normalize();
    const aimDir = aim(kit, use),
      ringAxis = showAxis(aimDir),
      strength = Math.min(1, (use.age - delay) / 6) * (1 - fadeOut),
      count = opts.n || 4,
      startRadius = opts.r0 ?? 5,
      widen = opts.wide ?? 0.28;
    for (let i = 0; i < count; i++) {
      const share = (i / count + use.age * (opts.speed ?? 0.035)) % 1;
      if (share * length > (use.age - delay) * 9) continue;
      const centre = from.clone().addScaledVector(dir, share * length),
        ringRadius = startRadius + share * length * widen,
        ringAlpha = strength * Math.min(1, 6 * share) * (1 - share * share);
      opts.jag
        ? (jaggedRing(
            kit,
            centre,
            ringAxis,
            ringRadius * 1.03,
            3.2 * (1 - share * 0.4),
            palette[3],
            palette[3],
            ringAlpha * 0.6,
            use.seed + i * 7 + (frame >> 1),
            10,
            false,
          ),
          jaggedRing(
            kit,
            centre,
            ringAxis,
            ringRadius,
            2 * (1 - share * 0.4),
            palette[1],
            palette[0],
            ringAlpha,
            use.seed + i * 7 + (frame >> 1),
            10,
            false,
          ),
          drawLens(kit, centre, dir, ringRadius * 0.9, palette[0], palette[3], ringAlpha * 0.2, {
            erode: 0.5,
            hot: 0,
          }))
        : (drawHoop(kit, centre, ringAxis, ringRadius, 1.4 + ringRadius * 0.07, palette[1], palette[0], palette[3], ringAlpha * 0.75, {
            hot: 0.15,
            scroll: 1.2,
            erode: 0.1,
          }),
          drawLens(kit, centre, dir, ringRadius * 0.92, palette[0], palette[3], ringAlpha * 0.14, {
            erode: 0.5,
            seed: i * 0.2,
            hot: 0,
          }));
    }
    for (let i = 0; i < 5; i++) {
      const angle = i * 1.257 + 0.3,
        streakDir = vec3(0, Math.sin(angle), 0).addScaledVector(perp(aimDir), Math.cos(angle)).multiplyScalar(0.55).add(aimDir).normalize(),
        distance = 8 + ((frame * 2 + i * 5) % 12);
      kit.streak(from.clone().addScaledVector(streakDir, distance + 5), streakDir, 10, 1.5, palette[1], palette[3], 0.75 * strength);
    }
    (kit.bloom(from, 8, palette[0], 0.2 * strength),
      use.live &&
        kit.cone(
          from.clone().addScaledVector(dir, 16),
          dir.clone().negate(),
          8 + 2 * Math.sin(frame * 0.9),
          16,
          palette[1],
          palette[3],
          0.32 * strength,
          {
            scroll: -4,
            erode: 0.45,
            hot: 0.1,
            tileU: 1.2,
          },
        ));
    try {
      opts.frame?.(use, kit, palette, {
        from: from,
        to: to,
        U: dir,
        L: length,
        a: strength,
        dir: aimDir,
        nS: ringAxis,
      });
    } catch {}
  },
  hit(use, kit, hit) {
    const palette = paletteFor(opts, use),
      data = use.data,
      user = use.f,
      target = hit.t,
      from = data.from?.clone() || fromOf(kit, user, opts.from),
      body = kit.body(target),
      dir = body.clone().sub(from),
      distance = dir.length() || 1,
      power = 1 + 0.3 * Math.min(3, hit.n) * (opts.grow ?? 1),
      scale = sizeOf(kit, target),
      aimDir = aim(kit, {
        f: user,
        t: target,
      }),
      ringAxis = showAxis(aimDir),
      frame = kit.frame;
    (dir.multiplyScalar(1 / distance),
      frame - (data.blastAt ?? -99) >= 5 &&
        ((data.blastAt = frame),
        shake(kit, 0.18 + 0.1 * Math.min(3, hit.n) * (opts.grow ?? 1), from),
        kit.spawn(12, (progress) => {
          for (let i = 0; i < 2; i++) {
            const share = clamp01(progress * 1.25 - i * 0.14);
            if (share <= 0) continue;
            const centre = from.clone().addScaledVector(dir, share * distance),
              ringRadius = (6 + share * 24) * power,
              fade = 1 - progress * progress * progress;
            (drawHoop(kit, centre, ringAxis, ringRadius, (2.4 - share) * power, palette[1], palette[0], palette[3], fade * 0.6, {
              hot: 0.25,
              scroll: 2,
            }),
              drawLens(kit, centre, dir, ringRadius * 0.9, palette[0], palette[3], fade * 0.2, {
                erode: 0.5,
                hot: 0,
              }));
          }
        }),
        kit.spawn(11, (progress, age, seed) => {
          const share = clamp01(progress * 1.25),
            groundPos = vec3(user.x + (target.x - user.x) * share, 0.7, user.y + (target.y - user.y) * share);
          (drawFlatRing(kit, groundPos, 7 * power + 6 * share, palette[1], palette[0], 0.6 * (1 - progress)),
            age % 3 === 0 &&
              kit.puff(
                groundPos.clone().add(vec3(kit.srnd(seed + age, 1) * 8, 3, kit.srnd(seed + age, 2) * 8)),
                5,
                [204, 196, 178],
                [112, 104, 92],
                0.4,
                0.3,
                age,
              ));
        })),
      after(kit, 8, () => {
        const bodyNow = kit.body(target);
        kit.strikeHit(bodyNow, palette, 0.85 * scale * power, aimDir, {
          smoke: hit.n % 2 === 0,
        });
        for (let i = 0; i < 2; i++)
          after(kit, i * 3, () =>
            kit.spawn(13, (progress) =>
              drawRing(
                kit,
                bodyNow,
                ringAxis,
                (7 + 26 * easeOut(progress)) * scale * power,
                i ? palette[1] : palette[0],
                i ? palette[0] : palette[3],
                0.8 * (1 - progress) ** 1.4,
                {
                  erode: progress * 0.4,
                  hot: 0.2,
                },
              ),
            ),
          );
        try {
          opts.onHit?.(use, kit, hit, palette, bodyNow, scale, aimDir);
        } catch {}
      }));
  },
  miss(use, kit, hit) {
    const data = use.data;
    if (!data.missShown) {
      data.missShown = true;
      try {
        (opts.onMiss || soundMiss)(use, kit, hit, paletteFor(opts, use));
      } catch {}
    }
  },
});
// The default sound miss: a ring spreading for 16 frames beside the target.
function soundMiss(use, kit, hit, palette) {
  const target = hit.t || use.t,
    dir = aim(kit, {
      f: use.f,
      t: target,
    }),
    missPoint = kit.body(target).addScaledVector(perp(dir), (target.radius || 12) * 1.6),
    ringAxis = showAxis(dir);
  kit.spawn(16, (progress) =>
    drawHoop(
      kit,
      missPoint,
      ringAxis,
      6 + 26 * easeOut(progress),
      2 * (1 - progress * 0.5),
      palette[1],
      palette[0],
      palette[3],
      0.7 * (1 - progress) ** 1.3,
      {
        erode: 0.2 + progress * 0.6,
      },
    ),
  );
}
/**
 * For a sound frame hook: count music notes floating from info.from to info.to in an arc (14 up in the middle), bobbing and
 * weaving, rocking as they go, one colour each from colors in turn. They set off one by one at the start (a note shows only once
 * the move is old enough for it to have got that far) and loop at 1.4% of the way a frame.
 */
function drawNoteStream(kit, use, info, colors, count = 6) {
  const frame = kit.frame,
    faceQuat = show(info.dir),
    side = perp(info.dir);
  for (let i = 0; i < count; i++) {
    const share = (i / count + use.age * 0.014) % 1;
    if (share / 0.014 > use.age) continue;
    const notePos = info.from.clone().lerp(info.to, share);
    ((notePos.y += Math.sin(share * Math.PI) * 14 + Math.sin(share * 9 + frame * 0.15 + i) * 5),
      notePos.addScaledVector(side, Math.sin(share * 7 + i * 2) * 7),
      drawNote(
        kit,
        notePos,
        roll(faceQuat, Math.sin(frame * 0.2 + i * 1.7) * 0.35),
        4.2 + 2.6 * Math.sin(share * Math.PI),
        colors[i % colors.length],
        info.a * Math.min(1, 6 * (1 - share), 8 * share + 0.2),
      ));
  }
}
// Colours for the sound and mind moves. NORMAL_COLORS and BUG_COLORS are not used anywhere.
const NOTE_COLORS = [
    [255, 150, 204],
    [255, 214, 110],
    [140, 220, 255],
    [176, 240, 150],
  ],
  SING_COLORS = [
    [255, 150, 204],
    [255, 200, 230],
    [255, 244, 250],
    [200, 80, 150],
  ],
  NORMAL_COLORS = paletteOf('normal'),
  SUPERSONIC_COLORS = [
    [255, 214, 60],
    [255, 240, 150],
    [255, 252, 220],
    [226, 140, 20],
  ],
  BUG_COLORS = paletteOf('bug'),
  STEEL_COLORS = paletteOf('steel'),
  SCALE_GOLD = [
    [255, 214, 90],
    [226, 150, 40],
  ],
  PSY_VIOLET = [150, 90, 255],
  PSY_DARK = [60, 30, 150],
  // The radius of a shell that wraps a fighter with a little room: its radius × 1.25 or half its height, whichever is more, + 4.
  shellRadius = (kit, fighter) => Math.max((fighter.radius || 12) * 1.25, kit.H(fighter) * 0.5) + 4,
  /**
   * Builds a def for a psychic grip on the target (Psychic; Extrasensory with opts.eye and opts.stream). It does not track the 2D
   * shapes; their lights and particles are hidden. Each frame, fading in over 8 frames (the grip over 16) and out over 14 after
   * the end:
   * - At the user: with opts.eye a big eye opening above the head over 10 frames (two lids, a gold iris, a dark pupil, a glow),
   *   else two turning flares at the brow; a glow at the brow; a flare, orb and small ring on each hand when one is held high
   *   (hasHighHand); a psychic rim glow.
   * - Brow to target: rings (4, or 6 and faster with stream) travel to the target, widening to its size, every 2nd with a lens,
   *   over a thin line; with stream also a thick purple stream.
   * - On the target: without stream three rings closing in on three axes; a shell pulse from frame 6; a squeezing shell, a rim
   *   glow and three spinning rings (kit always has hoop, so the tubeCircle fallback is never used); cracks, a glow and a ring on
   *   the ground; a column of light up to it when it is lifted (z > 2); 12 bits of gravel and sparkles rising round it; a light.
   * Hits: the first, one that deals over 1.3× the first hit's damage (harder), or one 22+ frames after the last crush
   * (data.crushAt) crushes: a coat on the target, a shell and two rings squeezing in for 6 frames, then 5 frames later shake, a
   * strike burst, flares, a ring on the ground, 2–3 rings from the body, a swelling shell, shards, gravel and cracks; heavy ones
   * (harder, or weight over 0.6) are bigger and add smoke, a column of light and a glow on the ground. Other hits only flash at a
   * point on the target with a ring closing in and a few shards. The first miss bursts a shell and shards at the target with a
   * ring on the ground. frame declares data but does not use it.
   */
  mind = (opts = {}) => ({
    hideParticles: () => true,
    hideLights: () => true,
    frame(use, kit) {
      const frame = kit.frame,
        data = use.data,
        user = use.f,
        target = use.t,
        palette = paletteFor(opts, use),
        fadeOut = use.live ? 0 : (frame - use.ended) / 14;
      if (fadeOut >= 1 || fadeOut < 0) return;
      const strength = Math.min(1, use.age / 8) * (1 - fadeOut),
        brow = fromOf(kit, user, 'brow'),
        targetBody = kit.body(target),
        aimDir = aim(kit, use),
        ringAxis = showAxis(aimDir),
        targetRadius = shellRadius(kit, target),
        targetHeight = kit.H(target),
        liftHeight = Math.max(0, target.z || 0),
        hold = Math.min(1, use.age / 16),
        glowPoint = brow.clone(),
        pulse = 0.75 + 0.25 * Math.sin(frame * 0.5);
      if (opts.eye) {
        const eyePos = kit.crown(user).add(vec3(0, 9 + kit.H(user) * 0.08, 0)),
          open = easeOut(use.age / 10),
          faceQuat = show(aimDir),
          eyeSize = Math.max(9, kit.H(user) * 0.3),
          up = vec3(0, 1, 0).applyQuaternion(faceQuat);
        for (const sign of [1, -1])
          kit.shape(
            'arc',
            eyePos.clone().addScaledVector(up, -sign * eyeSize * 0.14 * open),
            [eyeSize * 0.45 * open + 0.3, eyeSize, eyeSize],
            roll(faceQuat, (sign * Math.PI) / 2),
            palette[1],
            palette[3],
            strength,
            {
              add: true,
              mode: 0,
              head: 1.2,
              tail: -0.3,
              scroll: 1.2,
              tileU: 1.5,
              tileV: 1,
              seed: sign,
              hot: 0.1,
              erode: 0,
            },
          );
        (kit.orb(eyePos, eyeSize * 0.24 * open, [255, 240, 170], [255, 170, 40], strength, {
          scroll: 2,
          hot: 0.7,
        }),
          kit.orb(eyePos, eyeSize * 0.1 * open, [40, 10, 50], [10, 0, 20], strength, {
            add: false,
            hot: 0,
          }),
          kit.flare(eyePos, eyeSize * 1.1 * pulse, [255, 236, 170], [255, 170, 40], 0.5 * strength * open, 0));
      } else
        (kit.flare(glowPoint, 9 * pulse, WHITE, palette[0], 0.8 * strength, frame * 0.05),
          kit.flare(glowPoint, 5.5, palette[1], palette[3], 0.7 * strength, 0.785 - frame * 0.04));
      if ((kit.bloom(glowPoint, 9, palette[0], 0.2 * strength), hasHighHand(kit, user)))
        for (const side of ['R', 'L']) {
          const hand = kit.at(user, 'hand' + side, vec3());
          hand &&
            (kit.flare(hand, 7 * pulse, palette[2], palette[0], 0.75 * strength, frame * 0.07 + (side === 'R' ? 0 : 1)),
            kit.orb(hand, 2.4, palette[1], palette[3], 0.85 * strength, {
              scroll: 2,
              hot: 0.4,
            }),
            drawHoop(
              kit,
              hand,
              ringAxis,
              5 + 1.5 * Math.sin(frame * 0.4 + (side === 'R' ? 0 : 2)),
              1.2,
              palette[1],
              palette[0],
              PSY_DARK,
              0.75 * strength,
              {
                scroll: 2,
              },
            ));
        }
      const streamDir = targetBody.clone().sub(brow),
        streamLength = streamDir.length() || 1;
      streamDir.multiplyScalar(1 / streamLength);
      const ringCount = opts.stream ? 6 : 4,
        ringSpeed = opts.stream ? 0.05 : 0.03;
      for (let i = 0; i < ringCount; i++) {
        const share = (use.age * ringSpeed + i / ringCount) % 1;
        if (share * streamLength > use.age * 9) continue;
        const centre = brow.clone().addScaledVector(streamDir, share * streamLength),
          ringRadius = 4 + (targetRadius * 0.9 - 4) * share,
          ringAlpha = strength * Math.min(1, 5 * share) * (1 - share * share * 0.7);
        (drawRing(kit, centre, ringAxis, ringRadius, palette[1], palette[0], ringAlpha * 0.65, {
          hot: 0.2,
          scroll: 1.4,
          seed: i * 0.3,
        }),
          i % 2 &&
            drawLens(kit, centre, streamDir, ringRadius * 0.9, PSY_VIOLET, PSY_DARK, ringAlpha * 0.3, {
              erode: 0.4,
              hot: 0,
            }));
      }
      (kit.tube(brow, targetBody, opts.stream ? 1.4 : 0.7, palette[2], palette[0], (opts.stream ? 0.5 : 0.35) * strength, {
        scroll: 5,
        hot: 0.3,
        erode: 0.2,
      }),
        opts.stream &&
          (drawTube(kit, brow, streamDir, streamLength, 4.2, [200, 80, 200], PSY_DARK, 0.75 * strength, {
            mode: 1,
            scroll: 3.4,
            tileU: streamLength / 30,
            erode: 0.2,
            hot: 0.05,
          }),
          kit.tube(brow, targetBody, 6.5, palette[0], palette[3], 0.22 * strength, {
            scroll: 3,
            erode: 0.5,
            hot: 0,
          }),
          drawTube(kit, brow, streamDir, streamLength, 8.5, PSY_VIOLET, PSY_DARK, 0.45 * strength, {
            add: false,
            mode: 2,
            scroll: 2,
            erode: 0.55,
            hot: 0,
          })),
        kit.rim?.(user, [PSY_VIOLET, palette[1], palette[2], PSY_DARK], 0.25 * strength, {
          light: false,
        }));
      const squeeze = 1 - 0.06 * Math.max(0, Math.sin(frame * 0.9)) * hold;
      if (!opts.stream)
        for (let i = 0; i < 3; i++) {
          const phase = (use.age * 0.03 + i / 3) % 1,
            ringRadius = targetRadius * (2.5 - 1.4 * easeOut(phase)),
            ringAlpha = strength * hold * Math.min(1, 4 * phase) * (1 - phase ** 3 * 0.6),
            axis = i === 0 ? ringAxis : i === 1 ? Y_AXIS : vec3(ringAxis.z, 0.3, -ringAxis.x).normalize();
          drawHoop(
            kit,
            targetBody,
            axis,
            ringRadius,
            2.2 * (0.6 + 0.6 * phase),
            i % 2 ? PSY_VIOLET : palette[0],
            i % 2 ? PSY_DARK : palette[3],
            PSY_DARK,
            0.85 * ringAlpha,
            {
              scroll: 1.6,
              hot: 0.2,
              erode: 0.12,
            },
          );
        }
      {
        const phase = (use.age * 0.055) % 1;
        use.age > 6 &&
          kit.shell(
            targetBody,
            targetRadius * (1.1 + 1.5 * easeOut(phase)),
            PSY_VIOLET,
            PSY_DARK,
            0.16 * strength * hold * (1 - phase) ** 1.5,
            {
              erode: 0.5 + 0.3 * phase,
              scroll: 2.4,
              hot: 0,
            },
          );
      }
      if (
        (kit.shell(
          targetBody,
          [targetRadius * 1.05 * squeeze, (targetRadius * 1.1) / squeeze, targetRadius * 1.05 * squeeze],
          [176, 60, 170],
          [46, 16, 80],
          0.5 * strength * hold,
          {
            add: false,
            scroll: 2.2,
            erode: 0.58,
            hot: 0,
            seed: 0.4,
          },
        ),
        kit.rim?.(target, [PSY_VIOLET, palette[0], palette[2], PSY_DARK], 0.3 * strength * hold, {
          size: 1.12 * squeeze,
          scroll: 2.2,
        }),
        kit.hoop)
      )
        for (let i = 0; i < 3; i++) {
          const spin = frame * 0.13 * (i === 1 ? -1 : 1) + i * 2.1,
            axis = vec3(0, 1, 0).applyEuler(new THREE.Euler(0.5 + i * 0.9, spin, i * 0.7));
          kit.hoop(
            targetBody,
            axis,
            targetRadius * (1.06 + 0.05 * Math.sin(frame * 0.5 + i)) * squeeze,
            1.4,
            palette[0],
            palette[3],
            0.85 * strength * hold,
            {
              hot: 0.15,
              scroll: 2,
            },
          );
        }
      else
        for (let i = 0; i < 3; i++) {
          const spin = frame * 0.13 * (i === 1 ? -1 : 1) + i * 2.1,
            quat = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.5 + i * 0.9, spin, i * 0.7));
          tubeCircle(kit, targetBody, quat, targetRadius * 1.06, 0.8, palette[1], palette[0], 0.85 * strength * hold, 12, {
            hot: 0.15,
          });
        }
      const ground = vec3(target.x, 0.7, target.y);
      if (
        (drawDecal(kit, ground, targetRadius * (1.3 + 0.7 * hold), 'cracks', [70, 40, 70], [20, 10, 24], 0.6 * strength * hold, {
          rot: use.seed % 6,
        }),
        drawDisc(kit, ground, targetRadius * 1.5, palette[0], palette[3], 0.2 * strength * hold, {
          add: true,
          erode: 0.5,
          scroll: 0.5,
        }),
        drawHoop(
          kit,
          ground,
          Y_AXIS,
          targetRadius * (1.75 + 0.1 * Math.sin(frame * 0.3)),
          2.4,
          palette[1],
          palette[0],
          PSY_DARK,
          0.7 * strength * hold,
          {
            scroll: 1,
          },
        ),
        liftHeight > 2)
      ) {
        const top = vec3(target.x, liftHeight + 1, target.y);
        (drawTube(kit, ground, vec3(0, 1, 0), liftHeight, targetRadius * 0.75, [200, 80, 190], PSY_DARK, 0.45 * strength, {
          mode: 2,
          scroll: -3,
          erode: 0.55,
          hot: 0,
          tileU: 1,
        }),
          kit.tube(ground, top, targetRadius * 0.12, palette[0], palette[3], 0.4 * strength, {
            scroll: -4,
            hot: 0.2,
            erode: 0.3,
          }));
      }
      for (let i = 0; i < 12; i++) {
        const variation = kit.rnd(use.seed, i),
          riseHeight = targetHeight * 1.4 + liftHeight + 14,
          rise = (use.age * (0.6 + 0.6 * variation) + (i * riseHeight) / 12) % riseHeight,
          angle = i * 0.7 + frame * 0.05 * (i % 2 ? 1 : -1),
          distance = targetRadius * (1.1 + 0.8 * kit.rnd(use.seed, i + 20)),
          bitPos = vec3(targetBody.x + Math.cos(angle) * distance, 1 + rise, targetBody.z + Math.sin(angle) * distance),
          bitAlpha = strength * hold * Math.min(1, 3 * (1 - rise / riseHeight));
        i % 3
          ? kit.part('chunk', bitPos, 1.6 + 2.2 * variation, GRAVEL[0], GRAVEL[1], bitAlpha, {
              add: false,
              rot: i + frame * 0.06,
            })
          : kit.part('dot', bitPos, 1.6, palette[2], palette[0], bitAlpha, {
              add: true,
            });
      }
      (kit.light(vec3(targetBody.x, targetBody.y + targetHeight * 0.7, targetBody.z), palette[0], 0.45 * strength, 100),
        glowPool(kit, ground, targetRadius * 3, palette[0], 0.18 * strength * hold));
    },
    hit(use, kit, hit) {
      const palette = paletteFor(opts, use),
        data = use.data,
        target = hit.t,
        dir = aim(kit, {
          f: use.f,
          t: target,
        }),
        ringAxis = showAxis(dir),
        targetRadius = shellRadius(kit, target),
        scale = sizeOf(kit, target),
        frame = kit.frame,
        harder = hit.n > 0 && (hit.d || 0) > 1.3 * (use.hits[0]?.d || 1e9),
        power = harder ? 1.5 : 0.85;
      if (!(harder || !hit.n || frame - (data.crushAt ?? -99) >= 22)) {
        const body = kit.body(target),
          angle = hit.n * 2.1,
          flashPos = vec3(
            body.x + Math.cos(angle) * targetRadius * 0.6,
            body.y + Math.sin(hit.n * 1.3) * targetRadius * 0.4,
            body.z + Math.sin(angle) * targetRadius * 0.6,
          );
        (kit.spawn(6, (progress) => {
          (kit.flare(flashPos, 9 * scale * (0.6 + 0.6 * easeOut(progress)), palette[2], palette[0], 0.7 * (1 - progress * progress), hit.n),
            drawRing(
              kit,
              kit.body(target),
              hit.n % 2 ? Y_AXIS : ringAxis,
              targetRadius * (1.9 - 0.8 * easeOut(progress)),
              palette[1],
              palette[0],
              0.7 * (1 - progress * 0.5),
              {
                hot: 0.3,
              },
            ));
        }),
          throwShards(kit, flashPos, 3, 3, 16, palette, {
            size: 1.8 * scale,
          }));
        return;
      }
      data.crushAt = frame;
      const weight = hitWeight(kit, hit),
        heavy = harder || weight > 0.6;
      (coatBody(kit, target, palette[0], palette[3], heavy ? 16 : 12, 0.55),
        kit.spawn(6, (progress) => {
          const body = kit.body(target),
            grow = easeOut(progress);
          (kit.shell(
            body,
            [targetRadius * (2 - 1.1 * grow), targetRadius * (2 - 1.4 * grow), targetRadius * (2 - 1.1 * grow)],
            palette[0],
            PSY_DARK,
            0.45 * (0.4 + 0.6 * progress),
            {
              add: false,
              erode: 0.5,
              scroll: 3,
              hot: 0,
            },
          ),
            drawHoop(kit, body, ringAxis, targetRadius * (2.6 - 1.7 * grow), 3, palette[1], palette[0], PSY_DARK, 0.95, {
              hot: 0.5,
            }),
            drawHoop(kit, body, Y_AXIS, targetRadius * (2.6 - 1.7 * grow), 3, PSY_VIOLET, PSY_DARK, PSY_DARK, 0.95, {
              hot: 0.4,
            }));
        }),
        after(kit, 5, () => {
          const body = kit.body(target),
            feet = kit.feet(target).setY(0.6);
          (shake(kit, heavy ? 0.75 : 0.4, body),
            kit.strikeHit(
              body,
              [palette[0], palette[1], mixColor(palette[1], palette[0], 0.4), palette[3]],
              (heavy ? 1.25 : 0.85) * scale,
              dir,
              {
                h: hit,
                smoke: heavy,
                mark: false,
              },
            ),
            kit.spawn(7, (progress) => {
              (kit.flare(
                body,
                (heavy ? 22 : 15) * scale * (0.5 + 0.9 * easeOut(progress)),
                palette[0],
                palette[3],
                0.7 * (1 - progress * progress),
                0.4,
              ),
                kit.flare(
                  body,
                  (heavy ? 14 : 10) * scale * (0.6 + 0.7 * easeOut(progress)),
                  palette[1],
                  palette[3],
                  0.45 * (1 - progress),
                  1.18,
                ));
            }),
            kit.spawn(20, (progress) =>
              drawHoop(
                kit,
                feet,
                Y_AXIS,
                6 + (heavy ? 56 : 34) * scale * easeOut(progress),
                3 * (1 - progress * 0.5),
                palette[1],
                palette[0],
                PSY_DARK,
                0.85 * (1 - progress) ** 1.3,
                {
                  erode: progress * 0.5,
                },
              ),
            ));
          for (let i = 0; i < (heavy ? 3 : 2); i++)
            after(kit, i * 3, () =>
              kit.spawn(16, (progress) =>
                drawHoop(
                  kit,
                  body,
                  i % 2 ? Y_AXIS : ringAxis,
                  (8 + 36 * easeOut(progress)) * scale * power,
                  3 * (1 - progress * 0.6),
                  i % 2 ? PSY_VIOLET : palette[1],
                  i % 2 ? PSY_DARK : palette[0],
                  PSY_DARK,
                  (1 - progress) ** 1.3,
                  {
                    erode: progress * 0.4,
                    hot: 0.4,
                  },
                ),
              ),
            );
          (kit.spawn(14, (progress) =>
            kit.shell(body, targetRadius * (1 + 1.8 * easeOut(progress)) * power, PSY_VIOLET, PSY_DARK, 0.45 * (1 - progress) ** 1.4, {
              erode: 0.35 + 0.5 * progress,
              scroll: 3,
              hot: 0,
            }),
          ),
            throwShards(kit, body, heavy ? 10 : 6, 3.8, 24, palette, {
              size: 2.4 * scale,
            }),
            kit.debris(feet.clone().setY(2), heavy ? 8 : 4, heavy ? 3.4 : 2.4, GRAVEL[0], GRAVEL[1], 40, {
              size: 2.2 * scale,
              up: 1.4,
            }),
            kit.spawn(heavy ? 110 : 70, (progress) =>
              drawDecal(
                kit,
                feet,
                targetRadius * (heavy ? 2.4 : 1.8),
                'cracks',
                [60, 36, 60],
                [16, 8, 20],
                0.8 * (progress < 0.6 ? 1 : (1 - progress) / 0.4),
                {
                  rot: use.seed % 5,
                },
              ),
            ),
            heavy &&
              (kit.billow(body, 5, 7 * scale, [150, 96, 150], [60, 30, 70], 40, 10 * scale, 0.4, 0.55),
              kit.spawn(18, (progress) =>
                kit.cone(
                  feet,
                  null,
                  targetRadius * (1 + 0.6 * progress),
                  kit.H(target) * 2.6 * easeOut(progress * 2),
                  palette[0],
                  palette[3],
                  0.35 * (1 - progress) ** 1.3,
                  {
                    scroll: 3.5,
                    erode: 0.4 + 0.5 * progress,
                    hot: 0,
                  },
                ),
              ),
              kit.spawn(56, (progress) =>
                drawDisc(kit, feet, targetRadius * 2.1, palette[0], palette[3], 0.45 * (1 - progress) ** 1.2, {
                  add: true,
                  erode: 0.25 + progress * 0.5,
                }),
              )));
        }));
    },
    miss(use, kit, hit) {
      const palette = paletteFor(opts, use),
        data = use.data,
        target = hit.t || use.t,
        body = kit.body(target),
        targetRadius = shellRadius(kit, target);
      if (data.missShown) return;
      ((data.missShown = true),
        kit.spawn(14, (progress) =>
          kit.shell(body, targetRadius * (1.1 + 1.6 * easeOut(progress)), palette[1], palette[0], 0.7 * (1 - progress), {
            erode: 0.3 + 0.6 * progress,
          }),
        ),
        throwShards(kit, body, 10, 4, 24, palette, {
          size: 2.4,
        }));
      const feet = kit.feet(target).setY(0.7);
      kit.spawn(16, (progress) =>
        drawFlatRing(kit, feet, targetRadius + 30 * easeOut(progress), palette[1], palette[0], 0.7 * (1 - progress) ** 1.3, {
          erode: progress * 0.5,
        }),
      );
    },
  }),
  HEX_COLORS = [
    [120, 84, 214],
    [176, 140, 255],
    [236, 222, 255],
    [56, 30, 120],
  ],
  HEX_DARK = [
    [44, 24, 84],
    [12, 6, 26],
  ],
  /**
   * Hex. Not tracked; the move's 2D lights and particles are hidden. Each frame, growing over 14 frames, fading in over 8 and out
   * over 14 after the end: a hex circle at the target's feet (a dark disc, two counter-turning rings and a six-pointed star of
   * glowing cracks turning slowly), a faint shell and two tumbling rings round the target, three ghost flames circling it (drawn
   * in closer once it has been hit), six wisps floating from the user's cast point to it, a flare at the cast point and a light.
   * Each hit: three rings rising up the target, a column of light, a dark orb swelling away, a strike burst, shake 0.3 and smoke;
   * all 1.4× bigger, with an extra flash, when the target has a status condition (Hex's double damage).
   */
  HEX = {
    hideParticles: () => true,
    hideLights: () => true,
    frame(use, kit) {
      const frame = kit.frame,
        user = use.f,
        target = use.t,
        palette = HEX_COLORS,
        fadeOut = use.live ? 0 : (frame - use.ended) / 14;
      if (fadeOut >= 1 || fadeOut < 0) return;
      const strength = Math.min(1, use.age / 8) * (1 - fadeOut),
        body = kit.body(target),
        radius = shellRadius(kit, target),
        height = kit.H(target),
        ground = vec3(target.x, 0.7, target.y),
        orbit = use.hits.length ? 0.72 : 1,
        grow = easeOut(use.age / 14);
      (drawDisc(kit, ground, radius * 1.7 * grow, HEX_DARK[0], HEX_DARK[1], 0.75 * strength, {
        erode: 0.25,
      }),
        drawFlatRing(kit, ground, radius * 1.8 * grow, palette[1], palette[0], 0.8 * strength, {
          scroll: 1,
        }),
        drawFlatRing(kit, vec3(ground.x, 0.8, ground.z), radius * 1.15 * grow, palette[0], palette[3], 0.6 * strength, {
          scroll: -1,
        }));
      for (let i = 0; i < 6; i++) {
        const fromAngle = frame * 0.03 + (i * TAU) / 6,
          toAngle = fromAngle + TAU / 3,
          crackRadius = radius * 1.5 * grow;
        kit.crack(
          vec3(ground.x + Math.cos(fromAngle) * crackRadius, 0.9, ground.z + Math.sin(fromAngle) * crackRadius),
          vec3(ground.x + Math.cos(toAngle) * crackRadius, 0.9, ground.z + Math.sin(toAngle) * crackRadius),
          2.2,
          palette[2],
          palette[0],
          0.8 * strength,
          {
            add: true,
            hot: 0.4,
            erode: 0.1,
            scroll: 1,
          },
        );
      }
      kit.shell(body, radius * 1.12, palette[0], palette[3], 0.22 * strength * grow, {
        scroll: 1.6,
        erode: 0.5,
        hot: 0,
      });
      for (let i = 0; i < 2; i++)
        tubeCircle(
          kit,
          body,
          new THREE.Quaternion().setFromEuler(new THREE.Euler(0.6 + i * 1.2, frame * 0.1 * (i ? -1 : 1), 0.4)),
          radius * 1.1,
          0.8,
          palette[1],
          palette[0],
          0.8 * strength * grow,
          14,
        );
      for (let i = 0; i < 3; i++) {
        const angle = frame * 0.11 + (i * TAU) / 3,
          flamePos = vec3(
            body.x + Math.cos(angle) * radius * 1.35 * orbit,
            body.y + Math.sin(frame * 0.1 + i * 2) * height * 0.2,
            body.z + Math.sin(angle) * radius * 1.35 * orbit,
          );
        (kit.orb(flamePos, 2.4, palette[1], palette[0], strength, {
          scroll: 2,
          hot: 0.4,
        }),
          kit.lick(
            flamePos.clone().add(vec3(0, 6, 0)),
            9,
            17 + 3 * Math.sin(frame * 0.5 + i),
            palette[1],
            palette[3],
            0.9 * strength,
            0.15,
          ),
          kit.flame(flamePos, 4.4, palette[0], palette[3], 0.5 * strength, 0.3, frame * 0.1 + i),
          kit.trail(`hex${use.id}_${i}`, flamePos, 2.2, palette[0], palette[3], 12));
      }
      const source = castPoint(kit, user);
      for (let i = 0; i < 6; i++) {
        const share = (use.age * 0.04 + i / 6) % 1,
          wispPos = source.clone().lerp(body, share);
        ((wispPos.y += Math.sin(share * Math.PI) * 8 + Math.sin(frame * 0.2 + i * 2) * 3),
          kit.part(
            'wisp',
            wispPos,
            7 * (1 - 0.3 * share),
            palette[0],
            HEX_DARK[1],
            strength * Math.min(1, 4 * share) * (1 - share * share * 0.7),
            {
              add: false,
              rot: i + frame * 0.08,
            },
          ));
      }
      (kit.flare(source, 7, palette[2], palette[0], 0.6 * strength, frame * 0.05), kit.light(body, palette[1], 0.6 * strength, 90));
    },
    hit(use, kit, hit) {
      const palette = HEX_COLORS,
        target = hit.t,
        body = kit.body(target),
        feet = kit.feet(target).setY(0.6),
        scale = sizeOf(kit, target),
        radius = shellRadius(kit, target),
        height = kit.H(target),
        statusBoost = target.status ? 1.4 : 1,
        dir = aim(kit, {
          f: use.f,
          t: target,
        });
      (kit.spawn(18, (progress) => {
        for (let i = 0; i < 3; i++)
          drawRing(
            kit,
            vec3(feet.x, 2 + i * height * 0.45 * easeOut(progress * 1.4), feet.z),
            Y_AXIS,
            radius * (1.5 - 0.5 * easeOut(progress)) * statusBoost,
            i % 2 ? palette[0] : palette[1],
            palette[3],
            (1 - progress) ** 1.2,
            {
              erode: progress * 0.4,
              scroll: 2,
            },
          );
      }),
        kit.spawn(16, (progress) =>
          kit.cone(
            feet,
            null,
            radius * 1.2 * statusBoost,
            height * 2 * easeOut(progress * 2) * statusBoost,
            palette[0],
            palette[3],
            0.5 * (1 - progress) ** 1.3,
            {
              scroll: 3.5,
              erode: 0.3 + 0.6 * progress,
              hot: 0.1,
            },
          ),
        ),
        kit.spawn(18, (progress) =>
          kit.orb(body, (5 + 14 * easeOut(progress)) * scale * statusBoost, HEX_DARK[0], HEX_DARK[1], 0.9 * (1 - progress), {
            add: false,
            erode: 0.2 + progress * 0.75,
            hot: 0,
          }),
        ),
        kit.strikeHit(body, palette, 1 * scale * statusBoost, dir, {
          h: hit,
        }),
        shake(kit, 0.3 * statusBoost, body),
        kit.billow(body, 4, 6 * scale, [80, 56, 130], HEX_DARK[1], 34, 9 * scale, 0.5, 0.7),
        statusBoost > 1 &&
          kit.spawn(10, (progress) =>
            kit.flare(body, 26 * scale * (0.5 + 0.8 * easeOut(progress)), palette[1], palette[3], 0.6 * (1 - progress * progress), 0.785),
          ));
    },
  };
// A small forked spark: segments tubes from from to to, the points between pushed off the line by up to jitter (seeded).
function forkBolt(kit, from, to, width, palette, seed, jitter = 6, segments = 3, alpha = 1) {
  let previous = from;
  for (let i = 1; i <= segments; i++) {
    const point = from.clone().lerp(to, i / segments);
    (i < segments &&
      ((point.x += kit.srnd(seed, i * 3) * jitter),
      (point.y += kit.srnd(seed, i * 3 + 1) * jitter),
      (point.z += kit.srnd(seed, i * 3 + 2) * jitter)),
      kit.tube(previous, point, width, palette[1], palette[3], alpha, {
        scroll: 6,
        hot: 1,
        tileU: 0.6,
      }),
      (previous = point));
  }
}
/**
 * A lightning bolt from from to to: 4–7 zigzag segments (up to 10 when over 200 long), the points between pushed off the line by
 * up to jitter (seeded), drawn as a bright core with a glow round each segment (or one straight glow when kit.lite or glow is
 * false), plus branches forks (forkBolt) off random points, kept above the ground. Nothing under 2 long.
 */
function drawLightning(kit, from, to, width, palette, seed, alpha = 1, jitter = 8, branches = 2, glow = true) {
  const distance = from.distanceTo(to),
    segments = Math.max(4, Math.min(distance > 200 ? 10 : 7, Math.round(distance / 20))),
    points = [from.clone()];
  if (distance < 2) return;
  for (let i = 1; i <= segments; i++) {
    const point = from.clone().lerp(to, i / segments);
    (i < segments &&
      ((point.x += kit.srnd(seed, i * 3) * jitter),
      (point.y += kit.srnd(seed, i * 3 + 1) * jitter),
      (point.z += kit.srnd(seed, i * 3 + 2) * jitter)),
      points.push(point));
  }
  for (let i = 0; i < segments; i++)
    kit.tube(points[i], points[i + 1], width * 2.1, palette[1], palette[3], alpha, {
      scroll: 6,
      hot: 0.9,
      tileU: 0.6,
    });
  if (kit.lite || !glow)
    kit.tube(from, to, width * 5, palette[0], palette[3], alpha * 0.16, {
      scroll: 4,
      hot: 0,
      erode: 0.4,
    });
  else
    for (let i = 0; i < segments; i++)
      kit.tube(points[i], points[i + 1], width * 4.4, palette[0], palette[3], alpha * 0.22, {
        scroll: 4,
        hot: 0,
        erode: 0.35,
        tileU: 0.6,
        seed: i * 0.17,
      });
  const dir = to.clone().sub(from).normalize(),
    branchReach = 22 + distance * 0.08;
  for (let i = 0; i < branches; i++) {
    const index = 1 + Math.floor(kit.rnd(seed, 40 + i) * (segments - 1)),
      branchEnd = points[index]
        .clone()
        .add(
          vec3(
            kit.srnd(seed, 60 + i) * branchReach * 1.3,
            kit.srnd(seed, 62 + i) * branchReach * 0.8,
            kit.srnd(seed, 64 + i) * branchReach * 1.3,
          ),
        )
        .addScaledVector(dir, branchReach * 0.5);
    (branchEnd.y < 1 && (branchEnd.y = 1),
      forkBolt(kit, points[index], branchEnd, width * 1.15, palette, seed + i * 9 + 3, jitter * 0.6, 3, alpha * 0.85));
  }
}
/**
 * Builds a def for a lightning strike (Thunderbolt; Shock Wave with opts.wave; opts.w the bolt width, 2.6). The move's 2D lights
 * and particles are hidden. Each frame it looks for a tall 2D shape coming down onto the target from high up (a bolt from the
 * sky) and notes the frame in data.skyAt. While live: a crackling orb over the user's head with a shell, a flare and a glow,
 * every 2nd frame two short sparks around the user, a light; with wave, until the first hit, a ring keeps spreading on the
 * ground from the user's feet.
 * A hit is big with wave, when it deals over 1.4× the first hit's damage (data.d0) or when its weight is over 0.7. Each hit: shake
 * (0.7 big, else 0.3), a flash lighting the scene and the ground for 5–7 frames, and a bolt to the target for 16 frames (20
 * big), reshaped every 3 frames and flickering every 4th: from over the user's head, or from the sky 260 above the target when a
 * sky shape was seen in the last 5 frames (then also a bolt going up from the user's head for 7 frames). A newer hit cuts the
 * older bolt short after 7 frames (data.boltN). Then an electric shell flickers on the target for 18 frames with a flash, light
 * and sparks; when big or 14+ frames after the last time (data.crawlAt), small sparks crawl over the target for 16 frames (34
 * big); a ring on the ground when big or on even hits. Not big: a small shell on even hits, and that is all. Big: a second bolt
 * from the sky into the ground at the target for 12 frames (not with wave, nor when a sky shape was seen in the last 8 frames),
 * a big strike burst, a wide ring on the ground after 4 frames, cracks for 90 frames, a flickering ground glow for 36, smoke, and
 * a scorch for 50 frames with glowing cracks running out of it for the first 30; with wave also three rings running from the
 * user's head to the target. The first miss: a bolt (opts.w or 1.5 wide) for 8 frames into the ground beside the target, sparks,
 * a flash and a scorch for 40 frames.
 */
const bolt = (opts = {}) => ({
    track: true,
    hideParticles: () => true,
    hideLights: () => true,
    frame(use, kit) {
      const data = use.data,
        target = use.t,
        user = use.f,
        palette = paletteFor(opts, use),
        frame = kit.frame;
      for (const blob of use.blobs)
        if (
          blob.h > 90 &&
          blob.h > blob.w * 1.2 &&
          Math.abs(blob.cx - target.x) < 50 &&
          blob.y1 > target.y - (target.z || 0) - (target.bodyH || 30) - 30 &&
          blob.y1 < target.y + 30 &&
          blob.y0 < Math.min(target.y, user.y) - 110
        ) {
          data.skyAt = frame;
          break;
        }
      if (!use.live) return;
      const body = kit.body(user),
        reach = (user.radius || 12) * 1.7,
        orbPos = overHead(kit, user),
        grow = Math.min(1, use.age / 10);
      if (
        (kit.orb(orbPos, 1.6 + 0.8 * grow + 0.4 * Math.sin(frame * 0.9), WHITE, palette[0], 0.95, {
          scroll: 4,
          hot: 0.8,
        }),
        kit.shell(orbPos, 3.2 + 1.4 * grow, palette[0], palette[3], 0.5, {
          scroll: 3,
          erode: 0.4,
          hot: 0,
        }),
        kit.flare(orbPos, 7 + 3 * Math.sin(frame * 1.3), palette[2], palette[0], 0.7, frame * 0.2),
        kit.bloom(body, reach, palette[0], 0.1),
        frame % 2 === 0)
      )
        for (let i = 0; i < 2; i++) {
          const angle = kit.rnd(frame, i) * TAU,
            end = body.clone().add(vec3(Math.cos(angle) * reach, kit.srnd(frame, i + 4) * reach, Math.sin(angle) * reach));
          forkBolt(kit, i ? body : orbPos, end, 0.8, palette, frame * 5 + i, 6, 3, 0.8);
        }
      if (opts.wave && !use.hits.length) {
        const phase = (use.age * 0.09) % 1;
        drawFlatRing(kit, kit.feet(user).setY(0.7), reach * (0.6 + 1.6 * phase), palette[1], palette[0], 0.7 * (1 - phase), {
          scroll: 2,
        });
      }
      kit.light(orbPos, palette[1], 0.6, 80);
    },
    hit(use, kit, hit) {
      const palette = paletteFor(opts, use),
        data = use.data,
        user = use.f,
        target = hit.t,
        body = kit.body(target),
        scale = sizeOf(kit, target),
        boltSeed = use.seed + hit.n * 71,
        frame = kit.frame,
        weight = hitWeight(kit, hit),
        big = !!opts.wave || (hit.n > 0 && hit.d > (data.d0 || 1e9) * 1.4) || weight > 0.7;
      hit.n || (data.d0 = hit.d);
      const width = (opts.w || 2.6) * (big ? 1.45 : 1);
      shake(kit, big ? 0.7 : 0.3, body);
      {
        const lightPos = kit
            .body(user)
            .lerp(body, 0.5)
            .add(vec3(0, 60, 0)),
          targetFeet = kit.feet(target).setY(0.5);
        kit.spawn(big ? 7 : 5, (progress) => {
          const flash = (1 - progress) * (progress > 0.3 && progress < 0.5 ? 0.5 : 1);
          (kit.light(lightPos, palette[1], 1 * flash, 420),
            glowPool(kit, targetFeet, (target.radius || 12) * (big ? 7 : 5), palette[1], 0.3 * flash),
            glowPool(
              kit,
              kit.feet(user).lerp(targetFeet, 0.5).setY(0.5),
              kit.feet(user).distanceTo(targetFeet) * 0.6,
              palette[0],
              0.12 * flash,
            ));
        });
      }
      const skyPoint = kit.feet(target).add(vec3(kit.srnd(boltSeed, 7) * 36, 260, kit.srnd(boltSeed, 8) * 26));
      let fromSky = false;
      ((data.boltN = hit.n),
        kit.spawn(big ? 20 : 16, (progress, age) => {
          if (data.boltN !== hit.n && age > 7) return;
          !fromSky && age < 3 && kit.frame - (data.skyAt ?? -99) < 5 && (fromSky = true);
          const from = fromSky ? skyPoint : overHead(kit, user),
            shapeSeed = boltSeed + Math.floor(age / 3) * 13,
            boltAlpha = (age < 9 ? 1 : 1 - (age - 9) / (big ? 11 : 7)) * (age % 4 === 3 ? 0.35 : 1),
            bodyNow = kit.body(target);
          if (
            (drawLightning(
              kit,
              from,
              bodyNow,
              width * (fromSky ? 1.5 : 1) * (1 - 0.35 * progress),
              palette,
              shapeSeed,
              boltAlpha,
              fromSky ? 24 : 11,
              big ? 4 : 3,
            ),
            fromSky && age < 7)
          ) {
            const head = overHead(kit, user);
            drawLightning(
              kit,
              head,
              head.clone().add(vec3(kit.srnd(boltSeed, 3) * 24, 250, kit.srnd(boltSeed, 4) * 16)),
              width * 0.55,
              palette,
              shapeSeed + 7,
              boltAlpha * 0.8,
              12,
              0,
              false,
            );
          }
          (kit.bloom(bodyNow, 16 * scale, palette[0], 0.25 * boltAlpha),
            fromSky || kit.flare(from, 9 * (1 - progress * 0.5), WHITE, palette[0], 0.8 * boltAlpha, shapeSeed));
        }),
        kit.spawn(18, (progress) =>
          kit.shell(
            kit.body(target),
            Math.max(target.radius || 12, kit.H(target) * 0.5) * (1.15 + 0.1 * Math.sin(progress * 40)),
            palette[1],
            palette[3],
            0.5 * (1 - progress),
            {
              erode: 0.5,
              scroll: 5,
              hot: 0,
              seed: (boltSeed % 7) * 0.1,
            },
          ),
        ),
        kit.spawn(6, (progress) => {
          (kit.flare(
            body,
            20 * scale * (big ? 1.35 : 1) * (0.6 + 0.6 * easeOut(progress)),
            WHITE,
            palette[1],
            0.85 * (1 - progress * progress),
            boltSeed,
          ),
            kit.light(body, palette[2], 1 - progress, 110));
        }),
        (big || frame - (data.crawlAt ?? -99) >= 14) &&
          ((data.crawlAt = frame),
          kit.spawn(big ? 34 : 16, (progress, age) => {
            if (age % (age > 16 ? 4 : 2)) return;
            const bodyNow = kit.body(target),
              reach = (target.radius || 12) * 1.7;
            for (let i = 0; i < 3; i++) {
              const angle = kit.rnd(boltSeed + age, i) * TAU;
              forkBolt(
                kit,
                bodyNow,
                bodyNow.clone().add(vec3(Math.cos(angle) * reach, kit.srnd(boltSeed + age, i + 4) * reach, Math.sin(angle) * reach)),
                1,
                palette,
                boltSeed + age * 3 + i,
                6,
                3,
                1 - progress,
              );
            }
          })),
        kit.sparks(body, big ? 12 : 6, 4, palette[2], palette[0], 16, {
          len: 8,
          w: 1.5,
        }));
      const feet = kit.feet(target).setY(0.7);
      if (
        ((big || hit.n % 2 === 0) &&
          kit.spawn(16, (progress) =>
            drawFlatRing(kit, feet, 6 + (big ? 50 : 30) * scale * easeOut(progress), palette[2], palette[0], 0.8 * (1 - progress) ** 1.3, {
              erode: progress * 0.5,
            }),
          ),
        !big)
      ) {
        hit.n % 2 === 0 &&
          kit.spawn(10, (progress) =>
            kit.shell(body, (5 + 14 * easeOut(progress)) * scale, palette[1], palette[0], 0.6 * (1 - progress) ** 1.5, {
              erode: 0.25 + 0.6 * progress,
            }),
          );
        return;
      }
      if (!opts.wave && !(frame - (data.skyAt ?? -99) < 8)) {
        const groundPoint = kit.feet(target).setY(0),
          strikeFrom = groundPoint.clone().add(vec3(kit.srnd(boltSeed, 1) * 40, 260, kit.srnd(boltSeed, 2) * 30));
        kit.spawn(12, (progress, age) =>
          drawLightning(
            kit,
            strikeFrom,
            groundPoint,
            4.2,
            palette,
            boltSeed + Math.floor(age / 2) * 17,
            (1 - progress * progress) * (age % 4 === 3 ? 0.4 : 1),
            22,
            2,
            false,
          ),
        );
      }
      if (
        (kit.strikeHit(body, palette, 1.3 * scale, null, {
          ring: false,
        }),
        after(kit, 4, () =>
          kit.spawn(18, (progress) =>
            drawFlatRing(kit, feet, 8 + 64 * scale * easeOut(progress), palette[1], palette[3], 0.7 * (1 - progress) ** 1.3, {
              erode: progress * 0.5,
            }),
          ),
        ),
        kit.spawn(90, (progress) =>
          drawDecal(
            kit,
            feet,
            (target.radius || 12) * 2.3,
            'cracks',
            [70, 56, 30],
            [24, 18, 10],
            0.8 * (progress < 0.6 ? 1 : (1 - progress) / 0.4),
            {
              rot: boltSeed % 6,
            },
          ),
        ),
        kit.spawn(36, (progress) =>
          glowPool(kit, feet, (target.radius || 12) * 2.6, palette[0], 0.25 * (1 - progress) * (progress % 0.2 < 0.1 ? 1 : 0.5)),
        ),
        kit.billow(body, 3, 5 * scale, [120, 116, 100], [44, 40, 36], 46, 8 * scale, 0.45, 0.5),
        kit.spawn(50, (progress, age) => {
          if (
            (drawDisc(kit, feet, (target.radius || 12) * 2, SCORCH[0], SCORCH[1], 0.75 * (1 - progress * progress), {
              erode: 0.3,
            }),
            age < 30)
          )
            for (let i = 0; i < 6; i++) {
              const angle = i * 1.047 + boltSeed,
                crackLength = (target.radius || 12) * (1.6 + 1.8 * kit.rnd(boltSeed + (age >> 2), i));
              (age + i) % 3 !== 0 &&
                kit.crack(
                  feet,
                  vec3(feet.x + Math.cos(angle) * crackLength, 0.7, feet.z + Math.sin(angle) * crackLength),
                  2,
                  palette[2],
                  palette[0],
                  0.9 * (1 - age / 30),
                  {
                    add: true,
                    hot: 0.6,
                    erode: 0.2,
                    seed: (age >> 1) * 0.37 + i,
                  },
                );
            }
        }),
        opts.wave)
      ) {
        const head = overHead(kit, user),
          toBody = body.clone().sub(head),
          ringAxis = showAxis(
            aim(kit, {
              f: user,
              t: target,
            }),
          );
        kit.spawn(12, (progress) => {
          for (let i = 0; i < 3; i++) {
            const share = (progress * 1.2 + i * 0.3) % 1;
            drawRing(
              kit,
              head.clone().addScaledVector(toBody, share),
              ringAxis,
              5 + 10 * share,
              palette[1],
              palette[0],
              0.8 * (1 - progress),
              {
                scroll: 3,
              },
            );
          }
        });
      }
    },
    miss(use, kit, hit) {
      const palette = paletteFor(opts, use),
        data = use.data,
        user = use.f,
        target = hit.t || use.t;
      if (data.missShown) return;
      data.missShown = true;
      const dir = aim(kit, {
          f: user,
          t: target,
        }),
        missPoint = kit
          .feet(target)
          .addScaledVector(perp(dir), (target.radius || 12) * 2.4 * (use.seed % 2 ? 1 : -1))
          .setY(0.5),
        boltSeed = use.seed + 5;
      (kit.spawn(8, (progress, age) =>
        drawLightning(
          kit,
          overHead(kit, user),
          missPoint,
          opts.w || 1.5,
          palette,
          boltSeed + Math.floor(age / 2) * 13,
          1 - progress * progress * progress,
          8,
          2,
        ),
      ),
        kit.sparks(missPoint, 8, 3.6, palette[2], palette[0], 16, {
          up: 0.8,
          len: 7,
        }),
        kit.spawn(40, (progress) =>
          drawDisc(kit, missPoint, 12, SCORCH[0], SCORCH[1], 0.7 * (1 - progress * progress), {
            erode: 0.3,
          }),
        ),
        kit.spawn(6, (progress) =>
          kit.flare(missPoint, 14 * (0.6 + 0.6 * easeOut(progress)), WHITE, palette[1], 0.8 * (1 - progress * progress), 0.3),
        ));
    },
  }),
  SNIPE_RED = [255, 90, 90],
  // Where Snipe Shot fires from: the hand when one is held high (hasHighHand), else a little in front of the chest.
  shotPoint = (kit, fighter) =>
    hasHighHand(kit, fighter) ? kit.hand(fighter) : kit.chest(fighter).addScaledVector(kit.fwd(fighter), (fighter.radius || 12) * 0.6),
  /**
   * Snipe Shot, in water colours. The move's 2D lights and particles are hidden. While live and before the first hit it takes aim:
   * red crosshairs on the target (two rings, the outer one closing in over 14 frames, and four turning ticks), a red laser line from
   * the shot point (data.from) and a water orb there with bubbles drawn in. A hit fires a water bullet through the target for 9
   * frames (a white core in a water tube with a cone at the head and a trail), four rings along its path and a fading line, with
   * shake 0.3; 2 frames later a big strike burst, shake 0.55, splashes, a spray cone out the far side and a puddle for 60 frames.
   */
  SNIPE_SHOT = {
    track: true,
    hideParticles: () => true,
    hideLights: () => true,
    frame(use, kit) {
      const user = use.f,
        target = use.t,
        data = use.data,
        frame = kit.frame,
        palette = WATER_COLORS;
      if (!use.live) return;
      const from = shotPoint(kit, user),
        targetBody = kit.body(target);
      if (((data.from = from.clone()), use.hits.length)) return;
      const grow = Math.min(1, use.age / 14),
        aimDir = aim(kit, use),
        ringAxis = showAxis(aimDir),
        faceQuat = show(aimDir),
        sightRadius = kit.H(target) * 0.5 * (1.9 - 0.9 * grow);
      (drawRing(kit, targetBody, ringAxis, sightRadius, SNIPE_RED, [150, 30, 30], 0.9, {
        hot: 0.5,
        scroll: 2,
      }),
        drawRing(kit, targetBody, ringAxis, sightRadius * 0.45, WHITE, SNIPE_RED, 0.8, {
          hot: 0.6,
        }));
      for (let i = 0; i < 4; i++) {
        const dir = vec3(Math.cos(i * 1.571 + frame * 0.04), Math.sin(i * 1.571 + frame * 0.04), 0).applyQuaternion(faceQuat);
        kit.streak(
          targetBody.clone().addScaledVector(dir, sightRadius * 1.3),
          dir.clone().negate(),
          sightRadius * 0.7,
          1.8,
          WHITE,
          SNIPE_RED,
          0.9,
        );
      }
      (kit.tube(from, targetBody, 0.5, SNIPE_RED, [255, 60, 60], 0.5 + 0.3 * Math.sin(frame * 0.8), {
        scroll: 8,
        hot: 0.4,
      }),
        kit.orb(from, 2 + 1.6 * grow, palette[1], palette[3], 0.95, {
          add: false,
          scroll: 2,
          hot: 0.2,
        }),
        kit.shell(from, 3.4 + 2 * grow, palette[2], palette[0], 0.6, {
          scroll: 2,
          erode: 0.2,
        }),
        kit.bloom(from, 7, palette[0], 0.2));
      for (let i = 0; i < 4; i++) {
        const phase = (frame * 0.06 + i / 4) % 1,
          angle = i * 2.4 + frame * 0.2,
          distance = 12 * (1 - phase);
        kit.part(
          'bubble',
          from.clone().add(vec3(Math.cos(angle) * distance, Math.sin(angle * 1.3) * distance * 0.6, Math.sin(angle) * distance)),
          1.6,
          FOAM,
          palette[0],
          phase,
          {
            add: false,
          },
        );
      }
    },
    hit(use, kit, hit) {
      const palette = WATER_COLORS,
        user = use.f,
        target = hit.t,
        data = use.data,
        from = data.from ? data.from.clone() : shotPoint(kit, user),
        body = kit.body(target),
        dir = body.clone().sub(from),
        distance = dir.length() || 1,
        scale = sizeOf(kit, target);
      dir.multiplyScalar(1 / distance);
      const throughPoint = body.clone().addScaledVector(dir, 34 * scale);
      (kit.spawn(9, (progress) => {
        const head = from.clone().lerp(throughPoint, Math.min(1, progress * 2.6)),
          tail = from.clone().lerp(throughPoint, clamp01(progress * 2.6 - 0.8)),
          fade = 1 - progress * progress,
          length = head.distanceTo(tail);
        length < 1 ||
          (kit.tube(tail, head, 3, WHITE, palette[1], fade, {
            scroll: 8,
            hot: 0.8,
          }),
          drawTube(kit, tail, dir, length, 9.5, palette[0], palette[3], fade * 0.9, {
            scroll: 6,
            tileU: 1,
            hot: 0.15,
            erode: 0.2,
          }),
          kit.cone(head, dir, 7, 22, palette[1], palette[3], fade, {
            add: false,
            scroll: 4,
            hot: 0.3,
          }),
          kit.trail(`snipe${use.id}_${hit.n}`, head, 4, palette[1], palette[3], 10));
      }),
        kit.spawn(16, (progress) => {
          for (let i = 1; i <= 4; i++)
            drawRing(
              kit,
              from.clone().addScaledVector(dir, (distance * i) / 4.4),
              dir
                .clone()
                .add(vec3(0, 0.2, 0.5))
                .normalize(),
              3 + (8 + i * 3) * easeOut(progress),
              FOAM,
              palette[0],
              (1 - progress) ** 1.3,
              {
                erode: progress * 0.4,
              },
            );
        }),
        kit.spawn(22, (progress) =>
          kit.tube(from, throughPoint, 0.6 * (1 - progress * 0.5), palette[2], palette[0], 0.6 * (1 - progress), {
            erode: 0.2 + 0.6 * progress,
            scroll: 2,
          }),
        ),
        shake(kit, 0.3, from),
        after(kit, 2, () => {
          (kit.strikeHit(body, palette, 1.3 * scale, dir, {
            h: hit,
          }),
            shake(kit, 0.55, body),
            splashDrops(kit, body, 14, 4.4, 26, palette, {
              size: 2.6 * scale,
              dir: dir,
            }),
            kit.spawn(12, (progress) =>
              kit.cone(
                body,
                dir,
                9 * scale * (1 - 0.5 * progress),
                40 * scale * easeOut(progress),
                FOAM,
                palette[0],
                0.6 * (1 - progress) ** 1.4,
                {
                  scroll: 4,
                  erode: 0.3 + 0.6 * progress,
                  hot: 0.2,
                },
              ),
            ));
          const feet = kit.feet(target).setY(0.6);
          kit.spawn(60, (progress) =>
            drawDisc(kit, feet, (target.radius || 12) * 1.8, palette[1], palette[3], 0.5 * (1 - progress * progress), {
              erode: 0.34,
              hot: 0.15,
            }),
          );
        }));
    },
  },
  RAZOR_WIND_COLORS = [
    [150, 200, 255],
    [214, 236, 255],
    [255, 255, 255],
    [80, 130, 214],
  ],
  /**
   * Razor Wind. The move's 2D lights and particles are hidden. While live and before the first hit the user whips up a whirlwind,
   * growing over 12 frames: four levels of turning wind slashes, a faint funnel, ten streaks spiralling up, a ring spreading on the
   * ground and dust. Each hit throws a wind blade (three layered slashes with a trail and streaks) from a wing, alternating sides
   * (or from in front of the body without wings) through the target over 9 frames; 5 frames later shake 0.25, a strike burst,
   * dust, a slash across the target for 16 frames, sparks, a flash, a blue coat for 8 frames and a ring on the ground.
   */
  RAZOR_WIND = {
    hideParticles: () => true,
    hideLights: () => true,
    frame(use, kit) {
      const user = use.f,
        frame = kit.frame,
        palette = RAZOR_WIND_COLORS;
      if (!use.live || use.hits.length) return;
      const feet = kit.feet(user),
        radius = user.radius || 12,
        height = kit.H(user),
        grow = Math.min(1, use.age / 12);
      for (let i = 0; i < 4; i++) {
        const rise = 3 + i * height * 0.34 * grow,
          swirlRadius = radius * (1.2 + 0.32 * i) * (0.6 + 0.4 * grow);
        for (let j = 0; j < 2; j++)
          kit.slash(
            vec3(feet.x, feet.y + rise, feet.z),
            flatYaw(-frame * 0.5 + i * 1.3 + j * Math.PI),
            swirlRadius,
            palette[1],
            palette[0],
            0.75 * grow,
            {
              head: 1.1,
              tail: 0,
              scroll: 3,
              hot: 0.3,
            },
          );
      }
      kit.cone(
        vec3(feet.x, feet.y + height * 1.7, feet.z),
        vec3(0, -1, 0),
        radius * 2.2,
        height * 1.7,
        palette[0],
        palette[3],
        0.14 * grow,
        {
          scroll: 3,
          erode: 0.55,
          hot: 0,
          tileU: 1.3,
        },
      );
      for (let i = 0; i < 10; i++) {
        const phase = (frame * 0.05 + i / 10) % 1,
          angle = i * 0.628 + frame * 0.4,
          distance = radius * (1.1 + phase);
        kit.streak(
          vec3(feet.x + Math.cos(angle) * distance, feet.y + 2 + phase * height * 1.5, feet.z + Math.sin(angle) * distance),
          vec3(-Math.sin(angle), 0.15, Math.cos(angle)),
          16,
          1.6,
          WHITE,
          palette[0],
          0.8 * grow * (1 - phase),
        );
      }
      drawFlatRing(
        kit,
        vec3(feet.x, 0.7, feet.z),
        radius * (1.4 + 0.8 * ((frame * 0.06) % 1)),
        palette[1],
        palette[0],
        0.6 * grow * (1 - ((frame * 0.06) % 1)),
        {
          scroll: 2,
        },
      );
      for (let i = 0; i < 4; i++) {
        const angle = i * 1.57 + frame * 0.2;
        kit.puff(
          vec3(feet.x + Math.cos(angle) * radius * 1.5, 3, feet.z + Math.sin(angle) * radius * 1.5),
          5,
          [204, 196, 178],
          [112, 104, 92],
          0.35 * grow,
          0.4,
          i + frame * 0.05,
        );
      }
    },
    hit(use, kit, hit) {
      const palette = RAZOR_WIND_COLORS,
        user = use.f,
        target = hit.t,
        dir = aim(kit, {
          f: user,
          t: target,
        }),
        scale = sizeOf(kit, target),
        body = kit.body(target),
        bladeSize = kit.H(target) * 1.1,
        side = hit.n % 2 ? -1 : 1,
        from =
          kit.at(user, 'wingR') || kit.at(user, 'wingL')
            ? fromOf(kit, user, hit.n % 2 ? 'wingL' : 'wingR')
            : kit.body(user).addScaledVector(dir, user.radius || 12),
        throughPoint = body.clone().addScaledVector(dir, 26 * scale),
        bladeQuat = roll(facing(dir.clone().negate()), 0.5 * side);
      (kit.spawn(9, (progress) => {
        const bladePos = from.clone().lerp(throughPoint, easeOut(progress * 1.3)),
          fade = 1 - progress * progress;
        (kit.slash(
          bladePos.clone().addScaledVector(dir, -3),
          bladeQuat,
          bladeSize * (1.06 + 0.3 * progress),
          [60, 96, 170],
          [16, 34, 96],
          fade * 0.7,
          {
            add: false,
            head: 1.15,
            tail: -0.2,
            scroll: 3,
            hot: 0,
          },
        ),
          kit.slash(bladePos, bladeQuat, bladeSize * (1 + 0.3 * progress), [150, 196, 250], [44, 84, 180], fade * 0.9, {
            add: false,
            head: 1.15,
            tail: -0.2,
            scroll: 3,
            hot: 0,
          }),
          kit.slash(
            bladePos.clone().addScaledVector(dir, 1.5),
            bladeQuat,
            bladeSize * (1.04 + 0.3 * progress),
            palette[2],
            palette[0],
            fade * 0.5,
            {
              head: 1.15,
              tail: -0.2,
              scroll: 2,
              hot: 0.4,
              flat: 0.96,
            },
          ),
          kit.trail(`rw${use.id}_${hit.n % 4}`, bladePos, bladeSize * 0.5, palette[0], palette[3], 10));
        for (let i = 0; i < 3; i++)
          kit.streak(
            bladePos
              .clone()
              .add(vec3(0, kit.srnd(hit.n * 7 + i, 1) * bladeSize * 0.6, kit.srnd(hit.n * 7 + i, 2) * bladeSize * 0.5))
              .addScaledVector(dir, -14),
            dir,
            30,
            1.6,
            WHITE,
            palette[0],
            0.7 * fade,
          );
      }),
        after(kit, 5, () => {
          const bodyNow = kit.body(target),
            slashQuat = roll(show(dir), (hit.n % 2 ? 1.9 : 0.5) + kit.srnd(use.seed + hit.n, 1) * 0.3),
            slashPos = bodyNow.clone().addScaledVector(vec3(1, 0, 0).applyQuaternion(slashQuat), -bladeSize * 0.5);
          (shake(kit, 0.25, bodyNow),
            kit.strikeHit(bodyNow, palette, 0.7 * scale, dir, {
              h: hit,
              smoke: false,
              ring: false,
            }),
            kit.billow(kit.feet(target).setY(3), 3, 6 * scale, [204, 196, 178], [112, 104, 92], 30, 10 * scale, 0.25, 0.5),
            kit.spawn(16, (progress) => {
              const head = easeOut(Math.min(1, progress * 3.2)) * 1.1,
                tail = progress < 0.3 ? -0.2 : ((progress - 0.3) / 0.7) * 0.9,
                fade = progress < 0.5 ? 1 : 2 - 2 * progress;
              (kit.slash(slashPos, slashQuat, bladeSize * 1, [150, 196, 250], [44, 84, 180], 0.9 * fade, {
                add: false,
                head: head,
                tail: tail,
                scroll: 2.5,
                hot: 0,
                erode: progress * 0.5,
              }),
                kit.slash(slashPos, slashQuat, bladeSize * 1.06, palette[0], palette[3], 0.35 * fade, {
                  head: head,
                  tail: tail,
                  scroll: 2,
                  hot: 0.2,
                  erode: 0.1 + progress * 0.5,
                }));
            }),
            kit.sparks(bodyNow, 8, 4, palette[2], palette[0], 14, {
              dir: dir,
              spread: 0.8,
              len: 9,
              w: 1.5,
            }),
            kit.spawn(6, (progress) =>
              kit.flare(
                bodyNow,
                12 * scale * (0.6 + 0.6 * easeOut(progress)),
                palette[0],
                palette[3],
                0.55 * (1 - progress * progress),
                hit.n,
              ),
            ),
            coatBody(kit, target, [120, 170, 240], [40, 80, 170], 8, 0.4));
          const feet = kit.feet(target).setY(0.7);
          kit.spawn(16, (progress) =>
            drawFlatRing(kit, feet, 6 + 30 * scale * easeOut(progress), palette[1], palette[0], 0.7 * (1 - progress) ** 1.3, {
              erode: progress * 0.5,
            }),
          );
        }));
    },
  },
  PERISH_COLORS = [
    [110, 60, 170],
    [176, 120, 236],
    [226, 204, 255],
    [30, 14, 62],
  ],
  /**
   * Perish Song. Hides the move's 2D particles but not its lights. No hit effects. Fading in over 8 frames and out over 50 after
   * the end: three rings spread far (to 260) over the ground from the user, shells pulse out from its mouth and seven notes spiral
   * up and away. From frame 16, over every fighter on the field that has not fainted and is not hidden (kit.b.fighters), a skull
   * grows over 10 frames above its head inside a ring, with a glow, a ring at its feet and four wisps rising round it.
   */
  PERISH_SONG = {
    hideParticles: () => true,
    frame(use, kit) {
      const frame = kit.frame,
        user = use.f,
        fadeOut = use.live ? 0 : (frame - use.ended) / 50;
      if (fadeOut >= 1 || fadeOut < 0) return;
      const palette = PERISH_COLORS,
        feet = kit.feet(user),
        height = kit.H(user),
        radius = user.radius || 12,
        strength = Math.min(1, use.age / 8) * (1 - fadeOut),
        aimDir = aim(kit, use),
        faceQuat = show(aimDir),
        mouth = kit.mouth(user);
      for (let i = 0; i < 3; i++) {
        const share = (use.age * 0.012 + i / 3) % 1;
        drawFlatRing(
          kit,
          vec3(feet.x, 0.7 + i * 0.1, feet.z),
          radius + share * 260,
          i % 2 ? palette[1] : palette[0],
          palette[3],
          strength * (1 - share) * 0.8,
          {
            scroll: 0.6,
          },
        );
      }
      for (let i = 0; i < 3; i++) {
        const share = (frame * 0.03 + i / 3) % 1;
        kit.shell(mouth, 6 + 34 * share, palette[1], palette[3], 0.5 * strength * (1 - share), {
          erode: 0.3,
          scroll: 1,
        });
      }
      for (let i = 0; i < 7; i++) {
        const share = (frame * 0.012 + i / 7) % 1,
          angle = i * 0.9 + share * 4,
          distance = radius * 1.2 + share * 70,
          notePos = vec3(
            feet.x + Math.cos(angle) * distance,
            height * 0.5 + share * 44 + Math.sin(frame * 0.1 + i) * 3,
            feet.z + Math.sin(angle) * distance,
          );
        drawNote(
          kit,
          notePos,
          roll(faceQuat, Math.sin(frame * 0.1 + i) * 0.3),
          2.4 + 1.6 * share,
          i % 2 ? palette[1] : palette[2],
          strength * Math.min(1, share * 8) * (1 - share * share),
        );
      }
      if (use.age > 16)
        for (const fighter of kit.b.fighters || []) {
          if (!fighter || fighter.fainted || fighter.hidden) continue;
          const grow = easeOut((use.age - 16) / 10),
            skullPos = kit.feet(fighter).add(vec3(0, kit.H(fighter) + 12 + Math.sin(frame * 0.1) * 2, 0)),
            fighterRadius = fighter.radius || 12;
          (drawRing(kit, skullPos, Y_AXIS, fighterRadius * 0.9 * grow, palette[1], palette[3], 0.8 * strength, {
            scroll: 1.5,
          }),
            kit.part('skull', skullPos.clone().add(vec3(0, 4, 0)), 11 * grow, [236, 222, 255], [40, 16, 70], 0.95 * strength, {
              add: false,
              rot: Math.sin(frame * 0.08 + fighter.x) * 0.15,
            }),
            kit.bloom(skullPos, 13 * grow, palette[0], 0.22 * strength),
            drawFlatRing(kit, vec3(fighter.x, 0.8, fighter.y), fighterRadius * 1.6, palette[0], palette[3], 0.6 * strength));
          for (let i = 0; i < 4; i++) {
            const share = (frame * 0.03 + i / 4) % 1,
              angle = i * 1.571 + frame * 0.05;
            kit.part(
              'wisp',
              vec3(
                fighter.x + Math.cos(angle) * fighterRadius * 1.3,
                2 + share * kit.H(fighter),
                fighter.y + Math.sin(angle) * fighterRadius * 1.3,
              ),
              7,
              palette[1],
              palette[3],
              strength * (1 - share) * 0.8,
              {
                add: false,
                rot: 1.57,
              },
            );
          }
        }
    },
  },
  // The 35 moves by name.
  CUSTOM = {
    // Psychic (mind): a glow at the user's brow sends rings to the target, which is held in a squeezing shell with spinning rings while
    // gravel rises round it; hits crush it.
    Psychic: mind({
      type: 'psychic',
    }),
    // Dark Pulse: a 6-wide dark beam from the mouth (darkDraw) after a dark charge; it also follows the front of the 2D wave when there is
    // no beam line (fronts). Hits burst into darkness with rings and cracks (darkHit).
    'Dark Pulse': beam({
      colors: DARK_PULSE_COLORS,
      w: 6,
      fronts: true,
      draw: darkDraw,
      charge: darkCharge,
      onHit: darkHit,
    }),
    // Ice Beam: a 6.5-wide ice beam from the mouth (iceDraw) after a frosty charge, ending in ice spikes; spikes rise along the ground
    // under it (iceFloor). Hits throw shards and now and then encase the target in ice (iceHit).
    'Ice Beam': beam({
      type: 'ice',
      w: 6.5,
      from: 'shot',
      draw: iceDraw,
      charge: iceCharge,
      onHit: iceHit,
      floor: iceFloor,
    }),
    // Thunderbolt: a crackling orb over the user's head, then a lightning bolt to the target on each hit (from the sky when the 2D bolt
    // comes from above); big hits strike the ground too (bolt).
    Thunderbolt: bolt({
      type: 'electric',
    }),
    // Extrasensory: mind with a big eye opening over the user's head and a thick psychic stream to the target.
    Extrasensory: mind({
      type: 'psychic',
      eye: true,
      stream: true,
    }),
    // Hydro Pump: a 14-wide water jet from the mouth after a water charge; a foam ring on release, splashes and a crashing foam column on
    // hits, a puddle under the end.
    'Hydro Pump': waterBeam({
      w: 14,
    }),
    // Giga Drain: a 6-wide drain beam from a raised hand, else the mouth (drainDraw), with the default charge and release; life flows
    // back to the user, and hits spin leaves off the target while the user glows (drainHit).
    'Giga Drain': beam({
      type: 'grass',
      w: 6,
      from: 'hand',
      draw: drainDraw,
      onHit: drainHit,
    }),
    // Flash Cannon: a 7.5-wide steel beam from a raised hand or the face (steelDraw) after a steel charge; hits flash with shards and
    // sparks (steelHit).
    'Flash Cannon': beam({
      colors: FLASH_CANNON_COLORS,
      w: 7.5,
      from: 'handFace',
      draw: steelDraw,
      charge: steelCharge,
      onHit: steelHit,
    }),
    // Overheat: a great cone of fire after up to 45 frames of flames licking up round the user (fireCone).
    Overheat: fireCone({}),
    // Leaf Storm: a gale of leaves from the raised hand; hits slash the target (LEAF_STORM).
    'Leaf Storm': LEAF_STORM,
    // Hex: a hex circle and ghost flames round the target; hits are bigger when it has a status condition (HEX).
    Hex: HEX,
    // Power Gem: a 7.5-wide beam of twisting gem strands from a raised hand or the face (gemDraw), with gems circling the start while
    // charging; hits grow a geode on the target (gemHit).
    'Power Gem': beam({
      colors: POWER_GEM_COLORS,
      w: 7.5,
      from: 'handFace',
      draw: gemDraw,
      charge: gemCharge,
      onHit: gemHit,
    }),
    // Dragon Pulse: an 8-wide beam drawn as a dragon whose head bites at the target (dragonDraw) after the default charge; big hits at most
    // every 6 frames (dragonHit).
    'Dragon Pulse': beam({
      type: 'dragon',
      w: 8,
      draw: dragonDraw,
      onHit: dragonHit,
    }),
    // Solar Beam: a sun gathers over the user for 40 frames and stays while the 12.5-wide beam fires (shake 0.6 on release); hits burst
    // with leaves; the ground stays scorched under it.
    'Solar Beam': beam({
      colors: SOLAR_COLORS,
      w: 12.5,
      kick: 0.6,
      chargeT: 40,
      draw: solarDraw,
      charge: solarCharge,
      onHit: solarHit,
      floor: solarFloor,
    }),
    // Silver Wind: a gale of silver scales from the wing; the user glows when its stats rise (SILVER_WIND).
    'Silver Wind': SILVER_WIND,
    // Sing: slow, narrow pink sound rings with seven music notes floating to the target. When it falls asleep: Zs for 110 frames, six notes
    // circling it for 40 and a ring on the ground. A miss scatters notes beside it with a ring.
    Sing: sound({
      colors: SING_COLORS,
      n: 3,
      speed: 0.022,
      wide: 0.2,
      frame: (use, kit, palette, info) => drawNoteStream(kit, use, info, NOTE_COLORS, 7),
      took: {
        test: FELL_ASLEEP.test,
        show(use, kit, target, palette) {
          sleepZs(kit, target, show(aim(kit, use)), 110);
          const feet = kit.feet(target).setY(0.7),
            radius = shellRadius(kit, target);
          (kit.spawn(40, (progress, age) => {
            const body = kit.body(target);
            for (let i = 0; i < 6; i++) {
              const angle = age * 0.08 + i * 1.047;
              drawNote(
                kit,
                vec3(
                  body.x + Math.cos(angle) * radius * 1.3,
                  body.y + kit.H(target) * (0.2 + 0.25 * Math.sin(age * 0.1 + i)),
                  body.z + Math.sin(angle) * radius * 1.3,
                ),
                null,
                3.4,
                NOTE_COLORS[i % 4],
                1 - progress * progress,
              );
            }
          }),
            kit.spawn(18, (progress) =>
              drawHoop(
                kit,
                feet,
                Y_AXIS,
                radius * (0.8 + 1.6 * easeOut(progress)),
                2.2,
                SING_COLORS[1],
                SING_COLORS[0],
                SING_COLORS[3],
                0.8 * (1 - progress) ** 1.3,
                {
                  erode: progress * 0.4,
                },
              ),
            ));
        },
      },
      onMiss(use, kit, hit, palette) {
        const target = hit.t || use.t,
          body = kit.body(target);
        (kit.spawn(30, (progress, age, seed) => {
          for (let i = 0; i < 6; i++) {
            const angle = kit.rnd(seed, i) * TAU,
              distance = 6 + 30 * easeOut(progress);
            drawNote(
              kit,
              vec3(body.x + Math.cos(angle) * distance, body.y + 6 + age * 0.4, body.z + Math.sin(angle) * distance),
              null,
              3.2,
              NOTE_COLORS[i % 4],
              (1 - progress) * 0.9,
            );
          }
        }),
          soundMiss(use, kit, hit, palette));
      },
    }),
    // Shock Wave: bolt with wave: a ring keeps spreading from the user until the first hit, and every hit is big, with rings running to the
    // target.
    'Shock Wave': bolt({
      type: 'electric',
      wave: true,
      w: 1.9,
    }),
    // Hyper Voice: four wide sound rings; each hit adds a blast of rings and dust from the user and a strike burst on the target.
    'Hyper Voice': sound({
      type: 'normal',
      wide: 0.34,
      n: 4,
      grow: 1,
    }),
    // Snipe Shot: crosshairs and a laser sight while aiming, then a water bullet through the target (SNIPE_SHOT).
    'Snipe Shot': SNIPE_SHOT,
    // Razor Wind: a whirlwind round the user while it charges, then wind blades from alternate wings (RAZOR_WIND).
    'Razor Wind': RAZOR_WIND,
    // Freeze-Dry: a slow cone of freezing mist; hits encase the target in ice (FREEZE_DRY).
    'Freeze-Dry': FREEZE_DRY,
    // Scald: a 7.5-wide jet of hot water with pale foam and steam rising off the jet and the target.
    Scald: waterBeam({
      colors: SCALD_COLORS,
      w: 7.5,
      steam: true,
      foam: [255, 246, 240],
    }),
    // Clanging Scales: wide sound rings from the chest while nine gold scales rattle round the user, glinting; when the user's stats drop,
    // gold scales scatter and a stat drop shows on it.
    'Clanging Scales': sound({
      type: 'dragon',
      from: 'chest',
      wide: 0.36,
      n: 4,
      r0: 10,
      frame(use, kit, palette, info) {
        const user = use.f,
          body = kit.body(user),
          frame = kit.frame,
          ringRadius = (user.radius || 12) * 1.6 + 5,
          height = kit.H(user);
        if (use.live)
          for (let i = 0; i < 9; i++) {
            const angle = (i * TAU) / 9 + frame * 0.04,
              wobble = Math.sin(frame * 1.4 + i * 2);
            (kit.part(
              'shard',
              vec3(
                body.x + Math.cos(angle) * ringRadius,
                body.y + Math.sin(i * 2.2) * height * 0.3 + wobble * 1.5,
                body.z + Math.sin(angle) * ringRadius,
              ),
              3,
              SCALE_GOLD[0],
              SCALE_GOLD[1],
              info.a,
              {
                add: false,
                w: 4.4,
                h: 8,
                rot: wobble * 0.4,
              },
            ),
              wobble > 0.7 &&
                kit.flare(
                  vec3(
                    body.x + Math.cos(angle) * ringRadius,
                    body.y + Math.sin(i * 2.2) * height * 0.3,
                    body.z + Math.sin(angle) * ringRadius,
                  ),
                  4,
                  WHITE,
                  SCALE_GOLD[0],
                  0.7 * info.a,
                  0,
                ));
          }
      },
      took: {
        test: (use, target, data) => stageSignature(use.f) !== data.fs0,
        show(use, kit) {
          (kit.debris(kit.body(use.f), 6, 2, SCALE_GOLD[0], SCALE_GOLD[1], 34, {
            size: 1.8,
            up: 0.6,
          }),
            statDrop(kit, use.f));
        },
      },
    }),
    // Supersonic: five fast, narrow zigzag rings; when the target becomes confused (it was not at the start), dizzy stars and two zigzag
    // rings spread over its head for 30 frames.
    Supersonic: sound({
      colors: SUPERSONIC_COLORS,
      n: 5,
      speed: 0.045,
      wide: 0.12,
      r0: 4,
      jag: true,
      took: {
        test: (use, target, data) => !data.c0 && (target.confusedT || 0) > 0,
        show: (use, kit, target, palette) => {
          (dizzyStars(kit, target),
            kit.spawn(30, (progress, age) => {
              const above = kit.crown(target).add(vec3(0, 4, 0));
              for (let i = 0; i < 2; i++) {
                const phase = (progress * 2 + i * 0.5) % 1;
                jaggedRing(
                  kit,
                  above,
                  Y_AXIS,
                  4 + 18 * phase,
                  1.6,
                  palette[0],
                  palette[3],
                  (1 - phase) * (1 - progress),
                  use.seed + age + i * 9,
                  10,
                );
              }
            }));
        },
      },
    }),
    // Icy Wind: a fast cold gale with snow; hits encase the target in ice (ICY_WIND).
    'Icy Wind': ICY_WIND,
    // Sleep Powder: a green cloud of powder from the crown; Zs and a settling shell when the target falls asleep (powder).
    'Sleep Powder': powder({
      colors: [
        [110, 200, 110],
        [176, 236, 150],
        [226, 255, 210],
        [70, 150, 96],
      ],
    }),
    // Spore: the same as Sleep Powder in gold.
    Spore: powder({
      colors: [
        [236, 206, 110],
        [255, 236, 170],
        [255, 250, 220],
        [190, 150, 70],
      ],
    }),
    // Bug Buzz: five sound rings from the chest while two pairs of wings buzz at the user's sides.
    'Bug Buzz': sound({
      type: 'bug',
      from: 'chest',
      n: 5,
      wide: 0.26,
      r0: 8,
      frame(use, kit, palette, info) {
        const user = use.f,
          frame = kit.frame,
          side = perp(info.dir),
          radius = user.radius || 12;
        if (use.live)
          for (const sign of [-1, 1])
            for (let i = 0; i < 2; i++) {
              const flap = Math.sin(frame * 2.3 + i * 2.1) * 0.5,
                wingDir = side
                  .clone()
                  .multiplyScalar(sign * Math.cos(flap))
                  .add(vec3(0, 0.55 + Math.sin(flap), 0))
                  .addScaledVector(info.dir, -0.4)
                  .normalize(),
                base = info.from
                  .clone()
                  .addScaledVector(side, sign * radius * 0.4)
                  .add(vec3(0, kit.H(user) * 0.25, 0));
              kit.blade(base, base.clone().addScaledVector(wingDir, radius * 1.6 + 12), 7, palette[2], palette[0], 0.45 * info.a, {
                face: info.dir,
                hot: 0.3,
                scroll: 4,
              });
            }
      },
    }),
    // Dragon Breath: a 10-wide purple breath with teal flames (dragonBreathDraw) after the default charge; its release pushes out a purple
    // ring with a puff of smoke; hits make it swell and raise columns of flame (dragonBreathHit).
    'Dragon Breath': beam({
      colors: DRAGON_BREATH_COLORS,
      w: 10,
      draw: dragonBreathDraw,
      onHit: dragonBreathHit,
      release: (kit, palette, start, dir, ringAxis, width) => {
        (kit.spawn(14, (progress) =>
          drawHoop(
            kit,
            start.clone().addScaledVector(dir, 4 + 14 * progress),
            ringAxis,
            width * (1 + 2.6 * easeOut(progress)),
            width * 0.3 * (1 - progress * 0.6),
            DRAGON_BREATH_COLORS[1],
            DRAGON_BREATH_COLORS[0],
            DRAGON_BREATH_COLORS[3],
            0.85 * (1 - progress) ** 1.3,
            {
              erode: progress * 0.4,
            },
          ),
        ),
          kit.billow(start, 3, width * 0.6, DRAGON_BREATH_COLORS[0], DRAGON_BREATH_COLORS[3], 26, width * 0.8, 0.3, 0.6));
      },
    }),
    // Water Gun: a 7-wide water jet with foam rings riding along it.
    'Water Gun': waterBeam({
      w: 7,
      rings: true,
    }),
    // Mud Shot: a 9-wide stream of mud lumps (mudDraw) after a mud charge, with a mud splash on release; hits splash mud and now and then
    // coat the target (mudCoat); a mud puddle under the end.
    'Mud Shot': beam({
      colors: MUD_COLORS,
      w: 9,
      draw: mudDraw,
      charge: waterChargeFor({
        mud: true,
        foam: MUD_FOAM,
        cell: 'chunk',
      }),
      onHit: waterHitFor({
        mud: true,
        foam: MUD_FOAM,
        cell: 'chunk',
        onHit: mudCoat,
      }),
      floor: waterFloor,
      release: waterReleaseFor({
        foam: MUD_FOAM,
        cell: 'chunk',
      }),
    }),
    // Perish Song: rings and notes spread from the user and skulls hang over every fighter (PERISH_SONG).
    'Perish Song': PERISH_SONG,
    // Metal Sound: five zigzag steel-blue rings with sparks at the start every 2nd frame; when the target's stats drop, a stat drop and
    // steel shards on it.
    'Metal Sound': sound({
      colors: [
        [112, 136, 196],
        [164, 182, 226],
        [214, 224, 246],
        [36, 48, 90],
      ],
      n: 5,
      speed: 0.04,
      wide: 0.16,
      r0: 6,
      jag: true,
      frame(use, kit, palette, info) {
        use.live &&
          kit.frame % 2 === 0 &&
          kit.sparks(info.from, 2, 3, WHITE, SPARK_GOLD, 10, {
            dir: info.dir,
            spread: 1,
            len: 6,
            w: 1.3,
          });
      },
      took: {
        test: (use, target, data) => stageSignature(target) !== data.st0,
        show: (use, kit, target) => {
          (statDrop(kit, target),
            throwShards(kit, kit.body(target), 6, 3, 20, STEEL_COLORS, {
              size: 2,
            }));
        },
      },
    }),
    // Blast Burn: fireCone wider (1.8) with bigger flames (1.5) and a boom: the first hit erupts in a fireball and a tall column of fire.
    'Blast Burn': fireCone({
      wide: 1.8,
      size: 1.5,
      boom: 1.6,
    }),
    // Hydro Cannon: a 22-wide water jet with foam rings, a bigger crashing column on hits (crown 1.6) and shake 0.8 on release.
    'Hydro Cannon': waterBeam({
      w: 22,
      rings: true,
      crown: 1.6,
      kick: 0.8,
    }),
  };
export {
  CUSTOM,
  beam,
  beamHit,
  bolt,
  breath,
  breathCharge,
  breathHit,
  darkCharge,
  darkDraw,
  darkHit,
  dragonDraw,
  dragonHit,
  drainDraw,
  drainHit,
  fireCone,
  gemCharge,
  gemDraw,
  gemHit,
  iceCharge,
  iceDraw,
  iceHit,
  mind,
  powder,
  solarCharge,
  solarDraw,
  solarHit,
  sound,
  steelCharge,
  steelDraw,
  steelHit,
  waterBeam,
};
