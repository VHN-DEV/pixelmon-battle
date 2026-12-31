// Custom 3D moves, family B: 35 claw, bite, slash and contact moves, most of them built by three def builders the file also exports.
// fangs (bites): Crunch, Bite, Ice Fang, Fire Fang, Thunder Fang, Psychic Fangs, Poison Fang and Leech Life. claws (raking claws): Metal
// Claw, Shadow Claw, Crush Claw and Retaliate. slice (slashes and cuts): Night Slash, Pursuit, Foul Play, Payback, Knock Off, Shadow Sneak,
// X-Scissor, Cross Poison, Spirit Break, Leaf Blade, Aqua Cutter, Steel Wing, Wing Attack, Dual Wingbeat, Low Kick, Slash, Cut, Feint and
// Fury Cutter (Payback, Spirit Break, Low Kick and Fury Cutter replace some hooks of their slice def). Phantom Force, Draining Kiss, Play
// Rough and Vine Whip have defs of their own.
// Who uses it: moves/table.js merges CUSTOM into both MOVES3D and MOVES3D_V2 (after custom/v2.js, v2b.js and famA.js, before famC–famG),
// and no file merged later defines these moves again, so all 35 defs are the ones moves/index.js plays in the game. famH.js imports claws,
// fangs and slice and calls slice 8 times, fangs 3 times and claws once.
// How the moves look: a claw or a slash is a swing of layered arcs swept by kit.slash (slashArc), fitted so it starts at the user's hand,
// arm, wing or foot (limbAnchor, fitSwing), and it leaves glowing gouges (gougeMarks); a bite is a pair of jaws made of spikes that flies
// from the user's mouth to the target and snaps shut (drawJaws, biteHit). A hit ends in a hit burst (hitBurst) and an element splash under
// the target (elementSplash), and a status it gives is shown once (showNewStatus).
// Local helpers: axes and rotations (X_AXIS, Y_AXIS, Z_AXIS, DOWN (not used), HALF_TURN_Y, xAxisTo, yAxisTo, basisQuat, rollArc), shapes
// (drawRing, solidTube), sizes, colours and elements (userSizeOf, the palettes and colour pairs (STEEL_GREY and SKY_COLORS are not used),
// ELEMENT_OF_TYPE, paletteFor, elementFor, bodyColorsOf, luma, dimHot, hitColorsOf, isDarkElement), the hideParticles filter isBigGlow, the
// user's motion (userMotion), limbs (LIMB_ANCHORS, nearerAnchor, limbAnchor, limbPoint, limbPointFor, limbFlash), swings (fitSwing,
// SWING_SPAN, arcPoint, arcTangent, slashArc, gougeMarks, bladeTool, drawWingBlades), hits (hitBurst, quietHit, elementSplash,
// showNewStatus, drawElementBits, missSlash, shadowPoof), claws (drawClawWindup, clawRake, claws), slices (slice and the held and wind
// callbacks leafBladeHeld, aquaBladeHeld, wingsHeld, shadowSneakWind, darkWind), bites (drawJaws, jawHalfWidth, jawToothSize, jawStyle,
// findBiteVisual, drawJawBits, SNAP_FRAMES, FLY_FRAMES, biteCentre, mouthJawSize, biteHit, fangs, iceCrust, drainOrbs), shadows
// (drawPortal, drawShadowPool, shadowSpikes, shadowDashTrail), hearts (drawHeart, heartDrain), drawVine and wasJustHit. drawRing, xAxisTo,
// yAxisTo, userSizeOf and quietHit are the same as in famA.js, isBigGlow as in custom/a.js and d.js–h.js, wasJustHit as in custom/e.js;
// sizeOf, near and zig come from custom/v2.js.
// Module state: swingCount (makes each swing's trail key unique) and furyCutterCombos (Fury Cutter's combo per user, kept between uses).
// Each move is a set of hooks (see moves/index.js: use is the move in progress, with user f, target t, data, seed, age, live, away, hits,
// blobs). A palette is [main, light, hot (near white), dark], like the kit's TYPE palettes; a colour pair is [colorA, colorB] for one kit
// drawing.

import * as THREE from '/vendor/three/three.bundle.js';
import { V as vec3, pal as paletteOf, clamp01, ease, easeOut, mixc as mixColor } from '/view3d/moves/kit.js';
import { aim, show, roll, perp, after } from '/view3d/moves/arch.js';
import { sizeOf, near, zig } from '/view3d/moves/custom/v2.js';
// The world axes (DOWN is not used), white, a full turn and a half turn (radians).
const X_AXIS = new THREE.Vector3(1, 0, 0),
  Y_AXIS = new THREE.Vector3(0, 1, 0),
  Z_AXIS = new THREE.Vector3(0, 0, 1),
  DOWN = new THREE.Vector3(0, -1, 0),
  WHITE = [255, 255, 255],
  TAU = Math.PI * 2,
  PI = Math.PI,
  // Mesh head and tail options that show the whole shape, none of it swept away (the defaults of kit.wave, kit.pool and kit.hoop).
  FULL_SWEEP = {
    head: 9,
    tail: -9,
  },
  // The rotations that turn +y, or +x, to dir (a unit vector).
  yAxisTo = (dir) => new THREE.Quaternion().setFromUnitVectors(Y_AXIS, dir),
  xAxisTo = (dir) => new THREE.Quaternion().setFromUnitVectors(X_AXIS, dir),
  // The rotation whose local axes are xAxis, yAxis and their cross product (callers pass unit vectors square to each other). The basisQuat
  // of other custom files takes the third axis as well.
  basisQuat = (xAxis, yAxis) =>
    new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(xAxis, yAxis, vec3().crossVectors(xAxis, yAxis))),
  // A half turn about the vertical.
  HALF_TURN_Y = new THREE.Quaternion().setFromAxisAngle(Y_AXIS, PI),
  // quat rolled by angle (radians) about its own z axis (arch.js roll); when mirrored, first turned a half turn about its own y axis, so an
  // arc drawn with it runs the other way round.
  rollArc = (quat, angle, mirrored) =>
    mirrored ? quat.clone().multiply(HALF_TURN_Y).multiply(new THREE.Quaternion().setFromAxisAngle(Z_AXIS, angle)) : roll(quat, angle),
  /**
   * A flat ring (the kit's 'ring' mesh) of radius around pos, square to axis. Additive unless opts.add is false; opts: scroll (0.8), seed,
   * hot (0.3), erode. Not drawn at radius 0.3 or less, or alpha 0.01 or less. The same as drawRing in famA.js.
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
  // How big the user's effects should be: its height (kit.H) over 38, kept within 0.85–1.8 (v2.js sizeOf, used for the target, allows up
  // to 2). The same as in famA.js.
  userSizeOf = (kit, fighter) => Math.max(0.85, Math.min(1.8, kit.H(fighter) / 38)),
  // The default hideParticles filter: the move's own 2D glow particles, and particles with a big glow (glow factor × their larger size
  // over 14).
  isBigGlow = (particle) =>
    particle.shape === 'glow' || !!(particle.glow && Math.max(particle.size || 0, particle.size1 || 0) * particle.glow > 14),
  // A solid tube (mode 4, the look of kit.rock and kit.spire) from from to to, radius thick, in a colour pair; skipped under 0.3 long or
  // under alpha 0.02 (solidTube in famA.js skips under 0.5 long).
  solidTube = (kit, from, to, radius, colors, alpha) => {
    const span = to.clone().sub(from),
      length = span.length();
    length < 0.3 ||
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
  // Palettes. Normal-type moves (paletteFor), Crush Claw, Slash and Cut: a warm tan, in place of the kit's normal palette.
  NORMAL_COLORS = [
    [240, 176, 84],
    [255, 210, 124],
    [255, 240, 204],
    [160, 100, 40],
  ],
  // The hit colours (impC) of Crush Claw, Slash, Cut and Feint: a darker tan.
  NORMAL_HIT_COLORS = [
    [190, 120, 36],
    [230, 156, 60],
    [255, 210, 130],
    [110, 60, 16],
  ],
  // Crunch, Bite, Pursuit, Foul Play, Payback (also the body of its red swipe) and Knock Off: dark purple. The same as DARK_COLORS in
  // famA.js.
  DARK_COLORS = [
    [118, 70, 168],
    [172, 120, 220],
    [230, 212, 250],
    [34, 18, 52],
  ],
  // Night Slash: deep violet.
  NIGHT_SLASH_COLORS = [
    [110, 60, 186],
    [176, 120, 246],
    [232, 206, 255],
    [22, 10, 40],
  ],
  // Phantom Force, Shadow Claw and Shadow Sneak: ghost purple.
  GHOST_COLORS = [
    [124, 84, 220],
    [176, 140, 255],
    [236, 222, 255],
    [40, 20, 90],
  ],
  // Metal Claw and Steel Wing (also the glow of Steel Wing's blades): steel blue with a gold hot colour.
  STEEL_COLORS = [
    [54, 86, 142],
    [96, 132, 190],
    [255, 204, 104],
    [16, 22, 40],
  ],
  // Metal Claw's and Steel Wing's hit colours (impC): a darker steel blue.
  STEEL_HIT_COLORS = [
    [40, 64, 112],
    [66, 98, 156],
    [236, 186, 86],
    [12, 16, 30],
  ],
  // A grey colour pair (not used).
  STEEL_GREY = [
    [112, 126, 152],
    [30, 36, 50],
  ],
  // Retaliate: red.
  RETALIATE_COLORS = [
    [226, 70, 50],
    [255, 150, 90],
    [255, 228, 200],
    [120, 20, 20],
  ],
  // Psychic Fangs: pink.
  PSYCHIC_FANGS_COLORS = [
    [244, 84, 196],
    [255, 156, 228],
    [255, 228, 248],
    [150, 30, 130],
  ],
  // Draining Kiss: pink.
  KISS_COLORS = [
    [255, 100, 170],
    [255, 170, 214],
    [255, 232, 246],
    [200, 40, 110],
  ],
  // Play Rough's held claws and Spirit Break's last blow: pink.
  PINK_COLORS = [
    [255, 110, 186],
    [255, 172, 222],
    [255, 238, 250],
    [180, 50, 130],
  ],
  // Vine Whip and Leaf Blade: green.
  GRASS_COLORS = [
    [70, 176, 50],
    [140, 226, 90],
    [220, 255, 150],
    [30, 110, 36],
  ],
  // Wing Attack and Dual Wingbeat: blue.
  WING_COLORS = [
    [86, 146, 246],
    [136, 190, 252],
    [206, 230, 255],
    [44, 82, 190],
  ],
  // X-Scissor and Fury Cutter: yellow green.
  BUG_COLORS = [
    [150, 196, 40],
    [206, 236, 100],
    [240, 255, 190],
    [80, 120, 14],
  ],
  // A light blue palette (not used).
  SKY_COLORS = [
    [110, 196, 255],
    [176, 228, 255],
    [226, 246, 255],
    [56, 120, 220],
  ],
  // Ice Fang (and the shards its ice crust breaks into): blue.
  ICE_COLORS = [
    [40, 128, 228],
    [110, 186, 252],
    [196, 232, 255],
    [14, 56, 160],
  ],
  // Colour pairs: frost mist (the ice splash and the ice jaws' bits) and ice chips (the ice splash's debris, iceCrust's spikes).
  FROST = [
    [130, 178, 234],
    [44, 100, 196],
  ],
  ICE_CRUST = [
    [160, 210, 250],
    [30, 90, 200],
  ],
  // Aqua Cutter: blue.
  AQUA_CUTTER_COLORS = [
    [30, 110, 226],
    [70, 150, 240],
    [140, 204, 252],
    [10, 42, 140],
  ],
  // Leech Life: olive green.
  LEECH_LIFE_COLORS = [
    [110, 150, 30],
    [170, 210, 70],
    [230, 250, 170],
    [50, 80, 10],
  ],
  // Play Rough's fight cloud: a pink colour pair.
  CLOUD = [
    [246, 200, 224],
    [164, 96, 136],
  ],
  // The drain look (drainOrbs, heartDrain): green. The same as DRAIN_COLORS in famA.js.
  DRAIN_COLORS = [
    [110, 230, 130],
    [190, 255, 190],
    [240, 255, 240],
    [40, 160, 80],
  ],
  // Colour pairs, with the same values as the pairs of these names in famA.js: grey smoke, sandy dust, dark brown scorch marks, snow, ice
  // rock (the freeze spikes), white water spray, leaves, rubble, dark purple smoke and poison.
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
  // Pale steel chips (the steel splash's debris).
  STEEL_CHIPS = [
    [176, 188, 206],
    [70, 82, 104],
  ],
  // Gold: the steel splash's sparks and second ring, and what Knock Off knocks away. The same as GOLD_COLORS in famA.js.
  GOLD_COLORS = [
    [255, 214, 90],
    [255, 240, 170],
    [255, 250, 220],
    [200, 130, 20],
  ],
  // Colour pairs: white feathers (the feather splash and bits, the feathers Wing Attack's and Dual Wingbeat's blades shed), silver (Spirit
  // Break's shards and first ring) and blood red (Leech Life).
  FEATHER = [
    [250, 252, 255],
    [160, 186, 230],
  ],
  SILVER = [
    [214, 236, 255],
    [120, 150, 210],
  ],
  BLOOD = [
    [230, 60, 80],
    [120, 20, 40],
  ],
  // The element look of each type (elementSplash, drawElementBits, drawJawBits): grass is wood, flying is feather; normal, fighting,
  // dragon, ground and rock are plain. A def's el can name a look directly.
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
    electric: 'electric',
    psychic: 'psychic',
    fairy: 'fairy',
    flying: 'feather',
    normal: 'plain',
    fighting: 'plain',
    dragon: 'plain',
    ground: 'plain',
    rock: 'plain',
  },
  // A def's palette: opts.colors (a palette, or a function of use that gives one), else NORMAL_COLORS for a normal-type move, else the kit
  // palette of opts.type or of the move's type. Like paletteFor in famA.js, with this file's NORMAL_COLORS.
  paletteFor = (opts, use) =>
    (typeof opts.colors == 'function' ? opts.colors(use) : opts.colors) ||
    ((opts.type || use.move?.type) === 'normal' ? NORMAL_COLORS : paletteOf(opts.type || use.move?.type)),
  // A def's element look: opts.el, else that of opts.type or of the move's type (ELEMENT_OF_TYPE), else plain.
  elementFor = (opts, use) => opts.el || ELEMENT_OF_TYPE[opts.type || use.move?.type] || 'plain',
  // The colour pair of a swing's solid under-layer (slashArc's opts.body): the palette's dark colour taken 45% toward near black, and 75%
  // toward black.
  bodyColorsOf = (palette) => [mixColor(palette[3], [6, 4, 10], 0.45), mixColor(palette[3], [0, 0, 0], 0.75)];
/**
 * How the user moved since the last call, from its place noted in use.data (px, py, pz): sp (speed on the ground), z (jump height), run
 * (moving more than 1.5 a frame), blink (moved more than 40 in one frame: a jump of place, not a run), from (the place before, as a point
 * with the jump height for y; null on the first call) and flat (the unit ground direction of the last run, else aim: user to target). This
 * file reads run, blink and from. Unlike userMotion in famA.js it keeps no 3D direction and takes a move of more than 40, not 60, as a jump
 * of place.
 */
function userMotion(use, kit) {
  const data = use.data,
    user = use.f,
    z = Math.max(0, user.z || 0),
    dx = user.x - (data.px ?? user.x),
    dy = user.y - (data.py ?? user.y),
    speed = Math.hypot(dx, dy),
    warped = speed > 40,
    lastPos = data.px != null ? vec3(data.px, data.pz ?? z, data.py) : null;
  return (
    (data.px = user.x),
    (data.py = user.y),
    (data.pz = z),
    speed > 1.5 && !warped && (data.flat = vec3(dx / speed, 0, dy / speed)),
    {
      sp: speed,
      z: z,
      run: speed > 1.5 && !warped,
      blink: warped,
      from: lastPos,
      flat: data.flat || aim(kit, use),
    }
  );
}
// The anchor kinds a swing of each limb can start from, tried in order (a kind the model lacks falls through to the next; 'arm' needs a
// chest anchor, see limbPoint). An unknown limb uses the claw list.
const LIMB_ANCHORS = {
  claw: ['hand', 'wing', 'foot'],
  blade: ['hand', 'arm', 'wing'],
  wing: ['wing', 'hand', 'arm'],
  foot: ['foot'],
  hand: ['hand', 'arm'],
};
// Of two anchor names, the one whose point is nearer the fighter's opponent (with no opponent, nearer a point 50 ahead of it). When the
// model lacks one of them, the other name (nameB when it lacks both).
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
 * The anchor name a swing of limb starts from: the first kind in LIMB_ANCHORS[limb] the model has. With both sides, the side nearer the
 * opponent when count is even and the other side when it is odd, so swings alternate; with one side, that side. 'arm' gives armR (even
 * count) or armL (odd). null when nothing fits.
 */
function limbAnchor(kit, fighter, limb = 'claw', count = 0) {
  for (const kind of LIMB_ANCHORS[limb] || LIMB_ANCHORS.claw) {
    if (kind === 'arm') {
      if (kit.at(fighter, 'chest')) return count % 2 ? 'armL' : 'armR';
      continue;
    }
    const right = kit.at(fighter, kind + 'R'),
      left = kit.at(fighter, kind + 'L');
    if (!right && !left) continue;
    if (!right || !left) return right ? kind + 'R' : kind + 'L';
    const nearer = nearerAnchor(kit, fighter, kind + 'R', kind + 'L');
    return count % 2 ? (nearer.endsWith('R') ? kind + 'L' : kind + 'R') : nearer;
  }
  return null;
}
/**
 * Where an anchor is on the fighter, into out. armR and armL are points 0.55 of its radius to either side of its chest (armR against perp
 * of its facing, armL along it) and 0.35 forward; other names are the model's anchors. With no anchor (or no name), a point in front of the
 * fighter (kit.front, reach 1.05).
 */
function limbPoint(kit, fighter, anchor, out = vec3()) {
  if (anchor === 'armR' || anchor === 'armL') {
    const chest = kit.chest(fighter, out),
      side = perp(kit.fwd(fighter));
    return chest
      .addScaledVector(side, (anchor === 'armR' ? -1 : 1) * (fighter.radius || 12) * 0.55)
      .addScaledVector(kit.fwd(fighter), (fighter.radius || 12) * 0.35);
  }
  return (anchor && kit.at(fighter, anchor, out)) || kit.front(fighter, 1.05, out);
}
// The point of the anchor limbAnchor picks.
const limbPointFor = (kit, fighter, limb, count = 0) => limbPoint(kit, fighter, limbAnchor(kit, fighter, limb, count));
/**
 * Fits a swing of about radius at centre so that it starts at the limb (limbPos). The swing is seen square to dir (arch.js show). Returns
 * c: centre moved along the swing's normal toward the limb, by 0.85 of the limb's offset kept within ±opts.shift (18); q: the rotation for
 * slashArc, show(dir) rolled (and mirrored when mirrored) so that the head's starting point lies toward the limb, then rolled opts.ra more;
 * R: the radius that puts that starting point as far from the centre as the limb is, kept within 0.75–1.25 × radius. Unless opts.low, a
 * limb far below the centre counts as only a quarter of its distance down. opts.back (0.84), opts.win and opts.rev should match those
 * slashArc gets.
 */
function fitSwing(kit, centre, dir, limbPos, radius, mirrored, opts = {}) {
  const faceQuat = show(dir),
    axisX = X_AXIS.clone().applyQuaternion(faceQuat),
    axisY = Y_AXIS.clone().applyQuaternion(faceQuat),
    normal = vec3().crossVectors(axisX, axisY),
    toLimb = limbPos.clone().sub(centre),
    maxShift = opts.shift ?? 18,
    shift = Math.max(-maxShift, Math.min(maxShift, toLimb.dot(normal))),
    shiftedCentre = centre.clone().addScaledVector(normal, shift * 0.85);
  let limbX = toLimb.dot(axisX),
    limbY = toLimb.dot(axisY);
  const limbDistance = Math.hypot(limbX, limbY) || 1;
  !opts.low && limbY < -0.25 * limbDistance && (limbY = -0.25 * limbDistance);
  const limbAngle = Math.atan2(limbY, limbX),
    back = opts.back ?? 0.84,
    sweep = opts.rev ? -1 : 1,
    startShare = (opts.win?.[0] ?? -0.2) + 0.2,
    startAngle = (startShare - 0.5) * SWING_SPAN * sweep,
    startX = Math.cos(startAngle) - back,
    startY = Math.sin(startAngle),
    swingRadius = Math.max(radius * 0.75, Math.min(radius * 1.25, Math.hypot(limbX, limbY) / Math.hypot(startX, startY))),
    rollAngle = mirrored ? Math.atan2(startY, -startX) - limbAngle : limbAngle - Math.atan2(startY, startX);
  return {
    c: shiftedCentre,
    q: rollArc(faceQuat, rollAngle + (opts.ra || 0), mirrored),
    R: swingRadius,
  };
}
// A flash at the limb for 7 frames, following it: a flare, an additive burst sprite, a bloom and a light, sized by size.
function limbFlash(kit, fighter, anchor, palette, size) {
  kit.spawn(7, (progress) => {
    const pos = limbPoint(kit, fighter, anchor);
    (kit.flare(pos, size * (0.8 + 0.6 * easeOut(progress)), palette[1], palette[0], 0.8 * (1 - progress), 0.4),
      kit.part('burst', pos, size * 1.3 * (0.6 + 0.6 * progress), palette[0], palette[3], 0.6 * (1 - progress * progress), {
        add: true,
        rot: 0.3,
      }),
      kit.bloom(pos, size * 2, palette[0], 0.22 * (1 - progress)),
      kit.light(pos, palette[1], 0.6 * (1 - progress), 60));
  });
}
// The angle (radians) a slash arc spans: the default span of a swept kit.slash.
const SWING_SPAN = 2.5,
  // The point at share (0–1) along an arc of radius around centre that spans SWING_SPAN, its middle along axisX, turning toward axisY
  // (away from it when sweep is -1), as slashArc lays its arcs out.
  arcPoint = (centre, axisX, axisY, radius, share, sweep = 1) => {
    const angle = (share - 0.5) * SWING_SPAN * sweep;
    return centre
      .clone()
      .addScaledVector(axisX, Math.cos(angle) * radius)
      .addScaledVector(axisY, Math.sin(angle) * radius);
  },
  // The unit direction the same arc runs in at share (toward its end).
  arcTangent = (axisX, axisY, share, sweep = 1) => {
    const angle = (share - 0.5) * SWING_SPAN * sweep;
    return axisX.clone().multiplyScalar(-Math.sin(angle)).addScaledVector(axisY, Math.cos(angle)).multiplyScalar(sweep);
  };
// Module state: counts the swings slashArc has drawn, so each swing gets a trail key of its own ('bW' and the count, wrapping at 100000).
// drawWingBlades's trail keys ('bW', the use id and the side, 1 or -1) start the same way and can, rarely, be the same as one.
let swingCount = 0;
/**
 * One swing of a slash or claw: an arc of radius in quat's x–y plane whose centre is opts.back × radius (0.84) back along quat's x axis
 * from centre, so the arc passes just in front of centre. It is drawn for opts.life frames (18) as up to five kit.slash layers: a solid
 * body behind in opts.body's colour pair (only when given), a solid main-to-dark band (unless opts.solid is false), an additive light glow
 * (stronger without the solid band; × opts.glow), a thin hot edge in front (opts.edgeW wide, 0.05) and, unless lite (opts.lite or
 * kit.lite), a wide faint outer glow. opts.thin scales the band widths, opts.hot sets the glow's hot (0.25) and opts.seed varies the
 * textures.
 * The head sweeps, eased out, from opts.win[0] + 0.2 to opts.win[1] (the window is [-0.2, 1.1]) within 1 / opts.speed (3.4) of the life;
 * the tail waits until opts.hang (0.34) of the life and then runs on past the end; the whole swing fades over the last 40% (× opts.a).
 * opts.rev sweeps the other way. While the head moves, a trail follows the tip (opts.trail × radius wide, 0.07; none under 0.3 wide) and
 * opts.sparks sparks fly from it along the arc for the first 8 frames. opts.lead (a function giving the limb's point) adds a trail that
 * runs from the limb to the tip over the first 4 frames. opts.tool(kit, tip, arc centre, progress, alpha, x axis, y axis, radius) draws a
 * held tool each frame (see bladeTool). opts.gouge: when the head is halfway through its sweep, three gouges along the middle of the arc
 * last that many frames (gougeMarks; scale opts.gs, else radius / 34 and at least 0.8; dark when there is a body).
 * Returns the arc's centre and axes (cc, ax, ay, az); no caller reads them. Some callers pass opts.edge, which is not read.
 */
function slashArc(kit, centre, quat, radius, palette, opts = {}) {
  const axisX = X_AXIS.clone().applyQuaternion(quat),
    axisY = Y_AXIS.clone().applyQuaternion(quat),
    axisZ = vec3().crossVectors(axisX, axisY),
    arcCentre = centre.clone().addScaledVector(axisX, -radius * (opts.back ?? 0.84)),
    life = opts.life || 18,
    speed = opts.speed || 3.4,
    hang = opts.hang ?? 0.34,
    strength = opts.a ?? 1,
    seed = opts.seed || 0,
    glow = opts.glow ?? 1,
    edgeColor = dimHot(palette)[2],
    [winFrom, winTo] = opts.win || [-0.2, 1.1],
    sweep = opts.rev ? -1 : 1,
    span = SWING_SPAN * sweep,
    trailKey = 'bW' + (swingCount++ % 1e5),
    lite = opts.lite || kit.lite,
    trailWidth = (opts.trail ?? 0.07) * radius,
    thin = opts.thin ?? 1,
    bodyPos = arcCentre.clone().addScaledVector(axisZ, -1.4),
    solidPos = arcCentre.clone().addScaledVector(axisZ, -0.5),
    edgePos = arcCentre.clone().addScaledVector(axisZ, 0.5);
  return (
    kit.spawn(life, (progress, age) => {
      const head = Math.min(winTo, winFrom + 0.2 + easeOut(Math.min(1, progress * speed)) * (winTo - winFrom - 0.2)),
        tail = progress < hang ? winFrom : winFrom + ((progress - hang) / (1 - hang)) * (winTo - winFrom + 0.15),
        alpha = strength * (progress < 0.6 ? 1 : 1 - (progress - 0.6) / 0.4),
        swinging = progress * speed < 1.05;
      (opts.body &&
        kit.slash(bodyPos, quat, radius * 1.04, opts.body[0], opts.body[1], 0.92 * alpha, {
          add: false,
          head: head,
          tail: tail - 0.02,
          scroll: 1.4,
          hot: 0,
          erode: 0.04 + progress * 0.5,
          seed: seed,
          width: 0.5 * thin,
          span: span,
        }),
        opts.solid !== false &&
          kit.slash(solidPos, quat, radius * 0.995, palette[0], palette[3], 0.95 * alpha, {
            add: false,
            head: head,
            tail: tail,
            scroll: 2,
            hot: 0,
            erode: 0.04 + progress * 0.45,
            seed: seed + 0.1,
            width: 0.3 * thin,
            span: span,
          }),
        kit.slash(arcCentre, quat, radius, palette[1], palette[0], (opts.solid === false ? 0.75 : 0.45) * alpha * glow, {
          head: head,
          tail: tail,
          scroll: 2.6,
          hot: opts.hot ?? 0.25,
          erode: 0.05 + progress * 0.5,
          seed: seed,
          width: 0.22 * thin,
          span: span,
        }),
        kit.slash(edgePos, quat, radius * 1.008, edgeColor, palette[1], 0.95 * alpha, {
          head: head,
          tail: tail + 0.04,
          scroll: 3,
          hot: 0.6,
          erode: progress * 0.35,
          seed: seed + 0.2,
          width: opts.edgeW ?? 0.05,
          span: span,
        }),
        lite ||
          kit.slash(arcCentre, quat, radius * 1.14, palette[0], palette[3], 0.3 * alpha * glow, {
            head: head,
            tail: tail - 0.08,
            scroll: 1.6,
            hot: 0,
            erode: 0.18 + progress * 0.6,
            seed: seed + 0.3,
            width: 0.45 * thin,
            span: span,
          }));
      const tipShare = clamp01(head),
        tip = arcPoint(arcCentre, axisX, axisY, radius * 0.9, tipShare, sweep);
      if ((swinging && trailWidth > 0.3 && kit.trail(trailKey, tip, trailWidth, palette[1], palette[0], 9), opts.lead && age < 4)) {
        const leadPoint = opts.lead();
        kit.trail(trailKey + 'l', leadPoint.lerp(tip, easeOut(age / 3)), Math.max(1.4, trailWidth * 1.2), palette[1], palette[0], 9);
      }
      (opts.sparks &&
        swinging &&
        age < 8 &&
        kit.sparks(tip, opts.sparks, 3.4, palette[2], palette[1], 16, {
          dir: arcTangent(axisX, axisY, tipShare, sweep),
          spread: 0.5,
          len: 7,
          w: 1.4,
          up: 0.1,
          bounce: true,
        }),
        opts.tool && opts.tool(kit, tip, arcCentre, progress, alpha, axisX, axisY, radius));
    }),
    opts.gouge &&
      after(kit, Math.max(1, Math.round((0.5 / speed) * life)), () => {
        const marks = [];
        for (let i = 0; i < 3; i++) {
          const share = 0.3 + i * 0.14,
            from = arcPoint(arcCentre, axisX, axisY, radius * 0.86, share, sweep),
            to = arcPoint(arcCentre, axisX, axisY, radius * 0.86, share + 0.14, sweep),
            segment = to.clone().sub(from),
            length = segment.length();
          marks.push([from.add(to).multiplyScalar(0.5).addScaledVector(axisZ, 2.5), segment.multiplyScalar(1 / length), length * 1.2]);
        }
        gougeMarks(kit, marks, palette, opts.gs ?? Math.max(0.8, radius / 34), opts.gouge, !!opts.body);
      }),
    {
      cc: arcCentre,
      ax: axisX,
      ay: axisY,
      az: axisZ,
    }
  );
}
/**
 * Glowing gouges for life frames (30). Each mark [pos, axis, length] is a soft sprite stretched along axis: an additive light-to-main band
 * and a thin hot core, scale thick, and with dark a solid dark band under them. They hold for the first 20% and then fade. The marks are
 * copied, so the caller may reuse its vectors.
 */
function gougeMarks(kit, marks, palette, scale, life = 30, dark = false) {
  const kept = marks.map(([pos, axis, length]) => [pos.clone(), axis.clone(), length]);
  kit.spawn(life, (progress) => {
    const fade = progress < 0.2 ? 1 : (1 - (progress - 0.2) / 0.8) ** 1.3;
    for (const [pos, axis, length] of kept)
      (dark &&
        kit.part('soft', pos, 1, palette[3], DARK_SMOKE[1], 0.8 * fade, {
          add: false,
          w: length * 1.08,
          h: 6 * scale,
          axis: axis,
        }),
        kit.part('soft', pos, 1, palette[1], palette[0], 0.75 * fade, {
          add: true,
          w: length,
          h: 4.2 * scale,
          axis: axis,
          erode: progress * 0.4,
        }),
        kit.part('soft', pos, 1, palette[2], palette[1], 0.6 * fade * (1 - progress * 0.5), {
          add: true,
          w: length * 0.8,
          h: 1.5 * scale,
          axis: axis,
        }));
  });
}
// How light a colour is, 0–1, by the usual luma weights.
const luma = (color) => (0.299 * color[0] + 0.587 * color[1] + 0.114 * color[2]) / 255,
  // palette with a hot colour that is nearly white (luma over 0.88) mixed halfway to the light colour; else palette itself. Like dimHot in
  // famA.js, which measures lightness by the plain mean.
  dimHot = (palette) => (luma(palette[2]) > 0.88 ? [palette[0], palette[1], mixColor(palette[2], palette[1], 0.5), palette[3]] : palette),
  // The hit colours of a palette when a def gives no impC: main taken 25% toward dark, main, the hot colour (dimHot) and dark.
  hitColorsOf = (palette) => {
    const tamed = dimHot(palette);
    return [mixColor(palette[0], palette[3], 0.25), palette[0], tamed[2], palette[3]];
  };
/**
 * The hit effect at pos, sized by scale: kit.impact in opts.impC (else hitColorsOf(palette)), weighed by the hit (opts.h) or by opts.w,
 * thrown along dir, in its dark look when opts.dark; opts.user, smoke, ring and mark are passed on (no caller in this file passes ring or
 * mark). Unless dark or opts.star is false, a burst sprite in main and dark also grows and fades over 6 frames. opts.cam shakes the camera
 * by that much.
 */
function hitBurst(kit, pos, palette, scale = 1, dir = null, opts = {}) {
  if (
    (kit.impact(pos, opts.impC || hitColorsOf(palette), {
      s: scale,
      dir: dir,
      h: opts.h,
      w: opts.w,
      user: opts.user,
      dark: !!opts.dark,
      smoke: opts.smoke,
      ring: opts.ring,
      mark: opts.mark,
    }),
    !opts.dark && opts.star !== false)
  ) {
    const rotation = kit.rnd(kit.frame, 13) * TAU,
      point = pos.clone();
    kit.spawn(6, (progress) =>
      kit.part('burst', point, 14 * scale * (0.75 + 0.4 * easeOut(progress)), palette[0], palette[3], 0.85 * (1 - progress * progress), {
        rot: rotation,
        erode: progress * 0.3,
      }),
    );
  }
  opts.cam && kit.cam(opts.cam);
}
// Whether an element look is dark or ghost (their hits use kit.impact's dark look).
const isDarkElement = (element) => element === 'dark' || element === 'ghost';
/**
 * A small hit at pos, sized by scale, in colors (a palette): a burst sprite for 4 frames, a ring facing the camera that widens over 10
 * frames, six bouncing sparks thrown along dir and a light for 4 frames. The same as quietHit in famA.js.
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
/**
 * What a hit leaves, by element, around point (the contact) and feet (on the ground under the target), sized by scale and by the target's
 * radius and height. First a pool at feet for 46 frames (solid and dark for dark and ghost, else additive). Then fire: a blaze at point
 * after 2 frames, five flame licks around the feet, sparks rising, a scorch mark and grey smoke after 8 frames; ice: shards flung out and
 * falling, ice chips, a spreading snow patch and frost mist; dark and ghost: dark smoke, a dark orb swelling and a solid ground wave, and
 * for ghost six wisps rising around the target; steel: gold sparks thrown back against dir, two rings 4 frames apart (hot, then gold) and
 * steel chips; water: drops flung out and falling, a blue spray billow, a water pool and two ground waves; poison: drops flung out, bubbles
 * rising at the feet and a poison pool; bug: petals flung out and dust; wood: leaves flung out and dust; electric: small bolts around the
 * target's body every other frame, sparks and a scorch mark; psychic and fairy: three flat rings stacked at point, 3 frames apart, and dots
 * (stars for fairy) flung out; feather: feathers drifting down and dust; any other element (plain): six stars flung out and dust. seed
 * places the flame licks and the bolts.
 */
function elementSplash(kit, element, palette, point, feet, scale, dir, target, seed) {
  const radius = target.radius || 12,
    height = kit.H(target),
    dark = element === 'dark' || element === 'ghost';
  switch (
    (kit.spawn(46, (progress) =>
      kit.pool(
        feet,
        radius * 1.5 * (0.6 + 0.4 * easeOut(progress * 3)),
        dark ? palette[3] : palette[0],
        dark ? DARK_SMOKE[1] : palette[3],
        0.4 * (1 - progress) ** 1.2,
        {
          erode: 0.3 + progress * 0.5,
          add: !dark,
        },
      ),
    ),
    element)
  ) {
    case 'fire': {
      (after(kit, 2, () => kit.blaze(point, 6, 6 * scale, palette[0], palette[3], 22, 11 * scale, 0.5)),
        kit.spawn(36, (progress, age) => {
          for (let i = 0; i < 5; i++) {
            const angle = i * 1.257 + kit.rnd(seed, i),
              rise = (age * 0.07 + i * 0.3) % 1,
              flameHeight = height * (0.5 + 0.5 * rise) * (1 - progress * 0.6);
            kit.lick(
              vec3(feet.x + Math.cos(angle) * radius, flameHeight * 0.5, feet.z + Math.sin(angle) * radius),
              radius * 0.9,
              flameHeight,
              i % 2 ? palette[1] : palette[0],
              palette[3],
              0.5 * (1 - progress * progress) * (1 - rise * 0.6),
              0.2 + 0.5 * rise + 0.3 * progress,
            );
          }
        }),
        kit.spawn(42, (progress, age, spawnSeed) => {
          for (let i = 0; i < 10; i++) {
            const angle = kit.rnd(spawnSeed, i) * TAU,
              distance = radius * (0.4 + 1.4 * kit.rnd(spawnSeed, i + 20)) * (0.5 + progress),
              y = point.y * 0.6 + age * (0.5 + 0.7 * kit.rnd(spawnSeed, i + 40));
            kit.part(
              'dot',
              vec3(point.x + Math.cos(angle) * distance, y, point.z + Math.sin(angle) * distance),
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
        kit.spawn(52, (progress) =>
          kit.pool(feet, radius * 1.6, SCORCH[0], SCORCH[1], 0.6 * (1 - progress * progress), {
            erode: 0.3,
          }),
        ),
        after(kit, 8, () => kit.billow(point, 4, 7 * scale, SMOKE[0], SMOKE[1], 40, 9 * scale, 0.5, 0.6)));
      break;
    }
    case 'ice': {
      (kit.spawn(26, (progress, age, spawnSeed) => {
        for (let i = 0; i < 10; i++) {
          const angle = kit.rnd(spawnSeed, i) * TAU,
            speed = (1.4 + 2 * kit.rnd(spawnSeed, i + 20)) * scale,
            rise = 1.6 + 2.4 * kit.rnd(spawnSeed, i + 40),
            // How far a shard has flown: the sum of a speed that drops by 10% each frame.
            travel = (1 - Math.pow(0.9, age)) / 0.1;
          kit.part(
            'shard',
            vec3(
              point.x + Math.cos(angle) * speed * travel,
              Math.max(1, point.y + rise * travel - 0.1 * age * age),
              point.z + Math.sin(angle) * speed * travel,
            ),
            3,
            palette[0],
            palette[3],
            0.85 * (1 - progress * progress),
            {
              add: true,
              w: 3.2 * scale,
              h: 8 * scale,
              rot: angle + age * 0.3,
            },
          );
        }
      }),
        kit.debris(point, 5, 2.2, ICE_CRUST[0], ICE_CRUST[1], 32, {
          size: 2 * scale,
          up: 1.2,
        }),
        kit.spawn(60, (progress) =>
          kit.pool(feet, radius * (1.3 + 0.8 * easeOut(progress * 3)), SNOW[0], SNOW[1], 0.6 * (1 - progress * progress), {
            erode: 0.5 - 0.2 * easeOut(progress * 3),
          }),
        ),
        kit.billow(point, 4, 6 * scale, FROST[0], FROST[1], 30, 9 * scale, 0.3, 0.55));
      break;
    }
    case 'dark':
    case 'ghost': {
      (kit.billow(point, 5, 7 * scale, DARK_SMOKE[0], DARK_SMOKE[1], 40, 10 * scale, 0.4, 0.75),
        kit.spawn(28, (progress) =>
          kit.orb(point, (5 + 13 * easeOut(progress)) * scale, palette[3], DARK_SMOKE[1], 0.65 * (1 - progress), {
            add: false,
            erode: 0.25 + progress * 0.7,
            hot: 0,
          }),
        ),
        kit.spawn(26, (progress) =>
          kit.wave(feet, (8 + 32 * easeOut(progress)) * scale, palette[1], palette[3], 0.7 * (1 - progress) ** 1.3, {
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
                  rot: PI / 2,
                },
              );
            }
          }));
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
              i ? GOLD_COLORS[1] : palette[2],
              i ? GOLD_COLORS[0] : palette[0],
              0.8 * (1 - progress) ** 1.3,
              {
                add: true,
              },
            ),
          ),
        );
      kit.debris(point, 4, 2.2, STEEL_CHIPS[0], STEEL_CHIPS[1], 30, {
        size: 1.7 * scale,
        up: 1.2,
      });
      break;
    }
    case 'water': {
      (kit.spawn(26, (progress, age, spawnSeed) => {
        for (let i = 0; i < 14; i++) {
          const angle = kit.rnd(spawnSeed, i) * TAU,
            speed = (1.2 + 2 * kit.rnd(spawnSeed, i + 20)) * scale,
            rise = 2.4 + 2.6 * kit.rnd(spawnSeed, i + 40);
          kit.part(
            'drop',
            vec3(
              point.x + Math.cos(angle) * speed * age,
              Math.max(1, point.y + rise * age - 0.16 * age * age),
              point.z + Math.sin(angle) * speed * age,
            ),
            2.6 * scale * (0.7 + 0.6 * kit.rnd(spawnSeed, i + 60)),
            SPRAY[0],
            palette[0],
            1 - progress * progress,
            {
              add: false,
              rot: PI,
            },
          );
        }
      }),
        kit.billow(point, 5, 7 * scale, [150, 200, 246], [40, 100, 190], 30, 11 * scale, 0.25, 0.6),
        kit.spawn(56, (progress) =>
          kit.pool(feet, radius * (1.3 + 1 * easeOut(progress * 3)), palette[1], palette[3], 0.5 * (1 - progress * progress), {
            erode: 0.25 + 0.3 * progress,
            scroll: 0.5,
          }),
        ));
      for (let i = 0; i < 2; i++)
        after(kit, 3 + i * 6, () =>
          kit.spawn(20, (progress) =>
            kit.wave(feet, (8 + 34 * easeOut(progress)) * scale, palette[0], palette[3], 0.5 * (1 - progress) ** 1.3, {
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
            rise = 2 + 2.2 * kit.rnd(spawnSeed, i + 40);
          kit.part(
            'drop',
            vec3(
              point.x + Math.cos(angle) * speed * age,
              Math.max(1, point.y + rise * age - 0.16 * age * age),
              point.z + Math.sin(angle) * speed * age,
            ),
            2.6 * scale,
            VENOM[0],
            VENOM[1],
            1 - progress * progress,
            {
              add: false,
              rot: PI,
            },
          );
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
        kit.spawn(56, (progress) =>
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
            distance = (6 + 32 * easeOut(progress)) * scale * (0.6 + 0.5 * kit.rnd(spawnSeed, i + 9));
          kit.part(
            'petal',
            vec3(
              point.x + Math.cos(angle) * distance,
              point.y + Math.sin(angle * 1.3 + i) * distance * 0.5 - 0.02 * age * age,
              point.z + Math.sin(angle) * distance,
            ),
            2.6 * scale,
            palette[1],
            palette[3],
            1 - progress * progress,
            {
              add: false,
              rot: angle + age * 0.2,
            },
          );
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
            'leaf',
            vec3(point.x + Math.cos(angle) * distance, Math.max(1.2, y), point.z + Math.sin(angle) * distance),
            3 * scale,
            LEAF[0],
            LEAF[1],
            1 - progress * progress * progress,
            {
              add: false,
              rot: angle + age * 0.25,
            },
          );
        }
      }),
        kit.billow(vec3(feet.x, 3, feet.z), 4, 6 * scale, DUST[0], DUST[1], 36, radius, 0.35, 0.6));
      break;
    }
    case 'electric': {
      (kit.spawn(30, (progress, age) => {
        if (age % 2) return;
        const body = kit.body(target),
          ringRadius = radius * 1.1;
        for (let i = 0; i < 3; i++) {
          const startAngle = kit.rnd(seed + age, i) * TAU,
            endAngle = startAngle + 1 + kit.rnd(seed + age, i + 4) * 1.5;
          zig(
            kit,
            vec3(
              body.x + Math.cos(startAngle) * ringRadius,
              body.y + kit.srnd(seed + age, i + 7) * ringRadius,
              body.z + Math.sin(startAngle) * ringRadius,
            ),
            vec3(
              body.x + Math.cos(endAngle) * ringRadius,
              body.y + kit.srnd(seed + age, i + 9) * ringRadius,
              body.z + Math.sin(endAngle) * ringRadius,
            ),
            0.7,
            WHITE,
            palette[0],
            seed + age * 5 + i,
            3,
            3,
            1 - progress,
          );
        }
      }),
        kit.sparks(point, 12, 4.2, palette[2], palette[0], 18, {
          spread: 1.2,
          len: 7,
          w: 1.5,
        }),
        kit.spawn(46, (progress) =>
          kit.pool(feet, radius * 1.5, SCORCH[0], SCORCH[1], 0.5 * (1 - progress * progress), {
            erode: 0.35,
          }),
        ));
      break;
    }
    case 'psychic':
    case 'fairy': {
      for (let i = 0; i < 3; i++)
        after(kit, i * 3, () =>
          kit.spawn(18, (progress) =>
            drawRing(
              kit,
              point.clone().add(vec3(0, i * 4 - 4, 0)),
              Y_AXIS,
              (radius * 0.9 + (10 + 8 * i) * easeOut(progress)) * scale,
              palette[0],
              palette[3],
              0.75 * (1 - progress) ** 1.3,
              {
                scroll: 2,
                erode: progress * 0.5,
              },
            ),
          ),
        );
      kit.spawn(32, (progress, age, spawnSeed) => {
        for (let i = 0; i < 8; i++) {
          const angle = i * 0.785 + kit.rnd(spawnSeed, i) * 0.4,
            distance = (8 + 30 * easeOut(progress)) * scale,
            pos = vec3(
              point.x + Math.cos(angle) * distance,
              point.y + Math.sin(angle * 1.7 + i) * distance * 0.5 + 8 * easeOut(progress),
              point.z + Math.sin(angle) * distance,
            );
          kit.part(
            element === 'fairy' ? 'star' : 'dot',
            pos,
            (element === 'fairy' ? 3 : 2) * scale * (1 - progress * 0.4),
            palette[2],
            palette[0],
            1 - progress * progress,
            {
              add: true,
              rot: age * 0.2 + i,
            },
          );
        }
      });
      break;
    }
    case 'feather': {
      (kit.spawn(46, (progress, age, spawnSeed) => {
        for (let i = 0; i < 10; i++) {
          const angle = kit.rnd(spawnSeed, i) * TAU,
            distance = radius * (0.4 + 1.6 * kit.rnd(spawnSeed, i + 20)) * easeOut(progress * 3),
            y = point.y + 10 * easeOut(progress * 3) - age * 0.35,
            sway = Math.sin(age * 0.2 + i) * 4;
          kit.part(
            'leaf',
            vec3(point.x + Math.cos(angle) * distance + sway, Math.max(1.2, y), point.z + Math.sin(angle) * distance),
            3.2 * scale,
            FEATHER[0],
            FEATHER[1],
            1 - progress * progress,
            {
              add: false,
              rot: Math.sin(age * 0.15 + i) * 0.8 + i,
            },
          );
        }
      }),
        kit.billow(vec3(feet.x, 3, feet.z), 3, 6 * scale, DUST[0], DUST[1], 30, radius, 0.35, 0.5));
      break;
    }
    default:
      (kit.spawn(26, (progress, age, spawnSeed) => {
        for (let i = 0; i < 6; i++) {
          const angle = i * 1.047 + kit.rnd(spawnSeed, i),
            distance = 8 + 26 * scale * easeOut(progress);
          kit.part(
            'star',
            vec3(
              point.x + Math.cos(angle) * distance,
              point.y + Math.sin(angle * 1.7 + i) * distance * 0.5 + 6 * easeOut(progress),
              point.z + Math.sin(angle) * distance,
            ),
            3.2 * scale * (1 - progress * 0.4),
            palette[2],
            palette[0],
            1 - progress * progress,
            {
              add: true,
              rot: age * 0.25 + i,
            },
          );
        }
      }),
        kit.billow(vec3(feet.x, 3, feet.z), 4, 6 * scale, DUST[0], DUST[1], 34, radius, 0.35, 0.6));
  }
}
/**
 * Shows a status the hit gave, 4 frames later, the first time the target's status differs from the one noted at start (data.s0);
 * data.shownSt marks it done. Burn: five flame licks rise around the target for 60 frames. Freeze: seven ice spikes (always the same, from
 * a fixed seed) grow around its feet over a snow patch for 70 frames. Paralysis: small electric bolts around its body every third frame for
 * 40 frames. Poison (psn, tox): bubbles rise around it over a poison pool for 60 frames. Any other new status is marked shown with nothing
 * drawn. The freeze and paralysis effects are the same as freezeSpikes and paralysisSparks in famA.js.
 */
function showNewStatus(use, kit, target) {
  const data = use.data;
  after(kit, 4, () => {
    if (data.shownSt || !target.status || target.status === data.s0) return;
    data.shownSt = true;
    const status = target.status;
    if (status === 'brn') {
      const palette = paletteOf('fire');
      kit.spawn(60, (progress, age) => {
        const feet = kit.feet(target),
          radius = target.radius || 12,
          height = kit.H(target);
        for (let i = 0; i < 5; i++) {
          const angle = i * 1.257 + age * 0.05,
            rise = (age * 0.07 + i * 0.3) % 1;
          kit.lick(
            vec3(feet.x + Math.cos(angle) * radius * 0.8, feet.y + height * (0.3 + 0.5 * rise), feet.z + Math.sin(angle) * radius * 0.8),
            radius * 0.8,
            height * 0.6,
            i % 2 ? palette[1] : palette[0],
            palette[3],
            0.5 * (1 - progress) * (1 - rise * 0.5),
            0.2 + 0.6 * rise,
          );
        }
      });
    } else if (status === 'frz')
      kit.spawn(70, (progress, age) => {
        const feet = kit.feet(target),
          radius = target.radius || 12,
          height = kit.H(target),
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
    else if (status === 'par') {
      const palette = paletteOf('electric');
      kit.spawn(40, (progress, age) => {
        if (age % 3) return;
        const body = kit.body(target),
          radius = (target.radius || 12) * 1.1;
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
    } else if (status === 'psn' || status === 'tox') {
      const palette = paletteOf('poison');
      kit.spawn(60, (progress, age, seed) => {
        const feet = kit.feet(target),
          radius = target.radius || 12,
          height = kit.H(target);
        for (let i = 0; i < 7; i++) {
          const rise = (age * 0.03 + kit.rnd(seed, i)) % 1,
            angle = i * 0.9;
          kit.part(
            'bubble',
            vec3(feet.x + Math.cos(angle) * radius * 0.8, feet.y + 2 + rise * height * 1.1, feet.z + Math.sin(angle) * radius * 0.8),
            2.8 * (0.6 + rise),
            palette[1],
            palette[0],
            (1 - rise) * (1 - progress * progress),
            {
              add: false,
            },
          );
        }
        kit.pool(vec3(feet.x, 0.7, feet.z), radius * 1.4, VENOM[0], VENOM[1], 0.5 * (1 - progress * progress), {
          erode: 0.35,
        });
      });
    }
  });
}
/**
 * One frame of small element bits around pos, size about their distance from it, faded by alpha (nothing under 0.02), moved by frame: fire,
 * four flame licks rising; ice, four shards circling; dark and ghost, five smoke puffs rising; electric, every other frame two short bolts
 * out of pos; poison, three drops falling; steel, three glints that flash on and off; water, five drops circling; wood, four leaves
 * circling; feather, three feathers falling; any other element (plain, bug, psychic, fairy), three streaks circling.
 */
function drawElementBits(kit, element, pos, size, palette, frame, alpha) {
  if (!(alpha < 0.02))
    switch (element) {
      case 'fire':
        for (let i = 0; i < 4; i++) {
          const angle = i * 1.571 + frame * 0.15,
            rise = (frame * 0.08 + i * 0.29) % 1;
          kit.lick(
            vec3(pos.x + Math.cos(angle) * size * 0.7, pos.y - size * 0.2 + rise * size * 1.4, pos.z + Math.sin(angle) * size * 0.7),
            size * 0.9,
            size * (1.6 + rise),
            i % 2 ? palette[1] : palette[0],
            palette[3],
            0.5 * alpha * (1 - rise * 0.7),
            0.2 + 0.6 * rise,
          );
        }
        break;
      case 'ice':
        for (let i = 0; i < 4; i++) {
          const angle = -frame * 0.2 + i * 1.571;
          kit.part(
            'shard',
            vec3(pos.x + Math.cos(angle) * size * 1.4, pos.y + Math.sin(angle * 1.3) * size * 0.5, pos.z + Math.sin(angle) * size * 1.4),
            2.4,
            palette[2],
            palette[0],
            0.85 * alpha,
            {
              add: true,
              w: 2.4,
              h: 6,
              rot: angle,
            },
          );
        }
        break;
      case 'dark':
      case 'ghost':
        for (let i = 0; i < 5; i++) {
          const angle = frame * 0.12 + i * 1.257,
            rise = (frame * 0.04 + i / 5) % 1;
          kit.puff(
            vec3(pos.x + Math.cos(angle) * size, pos.y - size * 0.5 + rise * size * 2.2, pos.z + Math.sin(angle) * size),
            size * (0.5 + 0.5 * rise),
            DARK_SMOKE[0],
            DARK_SMOKE[1],
            0.55 * alpha * (1 - rise),
            0.3 + 0.5 * rise,
            angle,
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
              pos.clone().add(vec3(Math.cos(angle) * size * 2.2, kit.srnd(frame, i + 3) * size * 1.8, Math.sin(angle) * size * 2.2)),
              0.7,
              WHITE,
              palette[0],
              frame * 7 + i,
              size * 0.6,
              3,
              alpha,
            );
          }
        break;
      case 'poison':
        for (let i = 0; i < 3; i++) {
          const fall = (frame * 0.05 + i / 3) % 1;
          kit.part(
            'drop',
            vec3(pos.x + Math.cos(i * 1.7) * size * 0.5, pos.y - size * 0.4 - fall * size * 3, pos.z + Math.sin(i * 1.7) * size * 0.5),
            2,
            VENOM[0],
            VENOM[1],
            alpha * (1 - fall),
            {
              add: false,
              rot: PI,
            },
          );
        }
        break;
      case 'steel':
        for (let i = 0; i < 3; i++) {
          const glint = Math.sin(frame * 0.6 + i * 2.1);
          if (glint < 0.3) continue;
          const angle = i * 2.1 + frame * 0.05;
          kit.flare(
            vec3(pos.x + Math.cos(angle) * size, pos.y + Math.sin(angle * 1.3) * size * 0.6, pos.z + Math.sin(angle) * size),
            4.5 * glint,
            WHITE,
            palette[1],
            0.6 * alpha * glint,
            i,
          );
        }
        break;
      case 'water':
        for (let i = 0; i < 5; i++) {
          const angle = frame * 0.22 + i * 1.257;
          kit.part(
            'drop',
            vec3(pos.x + Math.cos(angle) * size * 1.3, pos.y + Math.sin(angle * 1.6) * size * 0.5, pos.z + Math.sin(angle) * size * 1.3),
            2,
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
      case 'wood':
        for (let i = 0; i < 4; i++) {
          const angle = frame * 0.15 + i * 1.571;
          kit.part(
            'leaf',
            vec3(
              pos.x + Math.cos(angle) * size * 1.4,
              pos.y + Math.sin(angle * 1.3 + i) * size * 0.6,
              pos.z + Math.sin(angle) * size * 1.4,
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
      case 'feather':
        for (let i = 0; i < 3; i++) {
          const fall = (frame * 0.03 + i / 3) % 1,
            angle = i * 2.1;
          kit.part(
            'leaf',
            vec3(pos.x + Math.cos(angle) * size * 1.2, pos.y + size - fall * size * 3, pos.z + Math.sin(angle) * size * 1.2),
            2.8,
            FEATHER[0],
            FEATHER[1],
            alpha * (1 - fall),
            {
              add: false,
              rot: Math.sin(frame * 0.15 + i),
            },
          );
        }
        break;
      default:
        for (let i = 0; i < 3; i++) {
          const angle = frame * 0.3 + i * 2.094;
          kit.streak(
            vec3(pos.x + Math.cos(angle) * size * 1.3, pos.y + Math.sin(angle * 1.2) * size * 0.5, pos.z + Math.sin(angle) * size * 1.3),
            vec3(-Math.sin(angle), 0, Math.cos(angle)),
            6,
            1.2,
            palette[2],
            palette[0],
            0.6 * alpha,
          );
        }
    }
}
/**
 * The claws held before the first hit (after it too with opts.keepWind, at half strength), one frame: count small claw arcs stacked up and
 * down at the user's limb (limbPointFor opts.limb, else claw; the side changes with each hit), wobbling a little, with element bits
 * (drawElementBits), a bloom and a light, and a trail behind the limb while the user runs. They grow in over 10 frames; opts.wsize scales
 * them. No def in this file passes keepWind or wsize.
 */
function drawClawWindup(use, kit, opts, palette, element, motion, count = 3) {
  if (!use.live || (use.hits.length && !opts.keepWind)) return;
  const user = use.f,
    dir = aim(kit, use),
    scale = userSizeOf(kit, user),
    point = limbPointFor(kit, user, opts.limb || 'claw', use.hits.length).addScaledVector(dir, 2),
    grow = Math.min(1, use.age / 10),
    frame = kit.frame,
    alpha = grow * (use.hits.length ? 0.5 : 1),
    quat = roll(show(dir), 2.3 + 0.15 * Math.sin(frame * 0.4)),
    size = 6.5 * scale * (opts.wsize || 1);
  for (let i = 0; i < count; i++)
    kit.slash(point.clone().add(vec3(0, (i - (count - 1) / 2) * size * 0.42, 0)), quat, size, palette[1], palette[0], 0.75 * alpha, {
      head: 0.85,
      tail: 0.15,
      scroll: 3,
      hot: 0.3,
    });
  (drawElementBits(kit, element, point, size * 0.6, palette, frame, alpha),
    kit.bloom(point, size * 1.5, palette[0], 0.18 * alpha),
    kit.light(point, palette[1], 0.5 * alpha, 60),
    motion.run && kit.trail('bC' + use.id, point, size * 0.45, palette[1], palette[0], 12));
}
// A puff of shadow at pos, sized by scale: dark smoke, a ring sprite that widens over 12 frames and a dark orb that swells and breaks up
// over 16 frames.
function shadowPoof(kit, pos, scale, palette) {
  (kit.billow(pos, 6, 6 * scale, DARK_SMOKE[0], DARK_SMOKE[1], 32, 9 * scale, 0.35, 0.8),
    kit.spawn(12, (progress) =>
      kit.part('ring', pos, (6 + 18 * easeOut(progress)) * scale, palette[1], palette[0], 0.7 * (1 - progress) ** 1.3, {
        add: true,
      }),
    ),
    kit.spawn(16, (progress) =>
      kit.orb(pos, (4 + 8 * easeOut(progress)) * scale, palette[3], DARK_SMOKE[1], 0.7 * (1 - progress), {
        add: false,
        erode: 0.25 + progress * 0.7,
        hot: 0,
      }),
    ));
}
/**
 * The miss of a claw or slash, once per move (data.missShown): one slash arc beside the target (1.6 × its radius + 6 to the side, 6 short
 * of it), 0.6 of its height across, with a body unless opts.body is false; 4 frames later a dust puff and a ring sprite drifting along dir.
 */
function missSlash(use, kit, hit, opts, palette) {
  const data = use.data;
  if (data.missShown) return;
  data.missShown = true;
  const target = hit?.t || use.t,
    user = use.f,
    dir = aim(kit, {
      f: user,
      t: target,
    }),
    side = perp(dir),
    pos = kit
      .body(target)
      .addScaledVector(side, (target.radius || 12) * 1.6 + 6)
      .addScaledVector(dir, -6),
    radius = kit.H(target) * 0.6;
  (slashArc(kit, pos, roll(show(dir), (5 * PI) / 4), radius, palette, {
    life: 18,
    speed: 4,
    body: opts.body === false ? null : bodyColorsOf(palette),
    // slashArc does not read edge.
    edge: 0.8,
    a: 0.75,
  }),
    after(kit, 4, () => {
      (kit.billow(vec3(pos.x, 3, pos.z), 4, 5, DUST[0], DUST[1], 30, 8, 0.3, 0.55),
        kit.spawn(14, (progress) =>
          kit.part(
            'ring',
            pos.clone().addScaledVector(dir, 10 * progress),
            8 + 16 * easeOut(progress),
            palette[1],
            palette[0],
            (1 - progress) ** 1.3,
            {
              add: true,
            },
          ),
        ));
    }));
}
/**
 * One rake of claws on the target, rake number count (from 1) of the move. limbAnchor picks the limb (opts.limb, else claw; sides alternate
 * with count) and fitSwing fits a swing of 0.72 × height × opts.size (a quarter more when big) at contact that starts at it, mirrored on
 * odd counts. The limb flashes and opts.n (3) parallel claw arcs, 0.36 × the radius apart, sweep one frame after another, each with a dark
 * body; the middle one has a trail, more sparks and a lead trail from the limb. 3 frames on: a hitBurst (bigger when big; when big and the
 * def has more than one rake, weighed by the hit's weight + 0.3 instead of the hit; a camera shake on the last rake), a gouge under each
 * claw for 36 frames (46 when big), a solid flash over the target's body when big, and on the last rake splash().
 */
function clawRake(kit, opts, palette, element, target, contact, dir, scale, height, seed, count, big, last, splash, hit, user) {
  const anchor = limbAnchor(kit, user, opts.limb || 'claw', count - 1),
    fit = fitSwing(kit, contact, dir, limbPoint(kit, user, anchor), height * 0.72 * (opts.size || 1) * (big ? 1.25 : 1), count % 2 === 1, {
      ra: kit.srnd(seed, 1) * 0.12,
    }),
    radius = fit.R,
    quat = fit.q,
    centre = fit.c,
    axisX = X_AXIS.clone().applyQuaternion(quat),
    axisY = Y_AXIS.clone().applyQuaternion(quat),
    clawCount = opts.n || 3,
    spacing = radius * 0.36,
    // Both branches give bodyColorsOf unless opts.body is a colour pair, so a claw always has a body (body: false does not remove it).
    body = opts.body === true ? bodyColorsOf(palette) : opts.body || bodyColorsOf(palette),
    gouges = [],
    weight = kit.weight(hit);
  limbFlash(kit, user, anchor, palette, 4 + 3 * userSizeOf(kit, user));
  for (let i = 0; i < clawCount; i++) {
    const pos = centre.clone().addScaledVector(axisX, (i - (clawCount - 1) / 2) * spacing),
      middle = i === clawCount >> 1;
    (after(kit, i, () =>
      slashArc(kit, pos, quat, radius, palette, {
        life: 18,
        speed: 4.2,
        body: body,
        hang: 0.3,
        glow: opts.glow,
        seed: i * 0.37 + count * 0.1,
        sparks: middle ? 3 : 1,
        lite: true,
        trail: middle ? 0.08 : 0,
        edgeW: 0.06,
        lead: middle ? () => limbPoint(kit, user, anchor) : null,
      }),
    ),
      gouges.push([pos.clone().addScaledVector(dir, -2), axisY, radius * 0.8]));
  }
  after(kit, 3, () => {
    (hitBurst(kit, contact, palette, scale * (big ? 1.3 : 0.9), dir, {
      h: big && opts.rakes > 1 ? void 0 : hit,
      user: user,
      dark: isDarkElement(element),
      smoke: last,
      w: big && opts.rakes > 1 ? Math.min(1, weight + 0.3) : void 0,
      cam: last ? (big ? 0.3 + 0.4 * weight : 0.12 + 0.25 * weight) : 0,
      impC: opts.impC,
    }),
      gougeMarks(kit, gouges, palette, scale, big ? 46 : 36, !!body),
      big &&
        kit.spawn(9, (progress) =>
          kit.orb(
            kit.body(target),
            Math.max((target.radius || 12) * 1.1, height * 0.5),
            palette[0],
            palette[3],
            0.4 * (1 - progress * progress),
            {
              add: false,
              hot: 0,
              erode: 0.15 + 0.3 * progress,
              scroll: 2,
            },
          ),
        ),
      last && splash());
  });
}
/**
 * Builds a claw def. Each frame: before the first hit the user holds opts.n (3) glowing claws at its limb (drawClawWindup), and
 * opts.wind(use, kit, palette, motion) runs. Each hit plays opts.rakes (1) rakes, opts.gap (5) frames apart (clawRake; a hit within 14
 * frames of the last plays one rake), the earlier rakes nudged up and down; the last of several rakes is big, and every rake with
 * opts.heavy. The last rake leaves the element splash (a quick follow-up hit only on even hits), with opts.heavy three scorched cracks
 * fanning out under the target, and calls opts.onHit(use, kit, hit, palette, contact, dir, scale). A new status is shown (showNewStatus); a
 * miss is missSlash.
 * Other opts: colors or type, el, size, build (grows the size by that share for each earlier hit, up to four), body (a colour pair), glow,
 * impC, limb, hideP (the hideParticles filter, else isBigGlow).
 */
const claws = (opts = {}) => ({
    hideLights: () => true,
    hideParticles: opts.hideP || isBigGlow,
    start(use) {
      use.data.s0 = use.t.status;
    },
    frame(use, kit) {
      const motion = userMotion(use, kit);
      (drawClawWindup(use, kit, opts, paletteFor(opts, use), elementFor(opts, use), motion, opts.n || 3),
        opts.wind?.(use, kit, paletteFor(opts, use), motion));
    },
    hit(use, kit, hit) {
      const data = use.data,
        palette = paletteFor(opts, use),
        element = elementFor(opts, use),
        user = use.f,
        target = hit.t,
        dir = aim(kit, {
          f: user,
          t: target,
        }),
        height = kit.H(target),
        frame = kit.frame,
        combo = data.lastHit != null && frame - data.lastHit < 14;
      data.lastHit = frame;
      const scale = sizeOf(kit, target) * (opts.size || 1) * (1 + Math.min(4, hit.n) * (opts.build || 0)),
        contact = near(kit, user, target, dir),
        feet = kit.feet(target).setY(0.7),
        seed = use.seed + hit.n * 131,
        rakes = combo ? 1 : opts.rakes || 1;
      for (let i = 0; i < rakes; i++) {
        const last = i === rakes - 1,
          big = (rakes > 1 && last) || !!opts.heavy;
        after(kit, i * (opts.gap || 5), () =>
          clawRake(
            kit,
            opts,
            palette,
            element,
            target,
            contact.clone().add(vec3(0, (i % 2 ? 1 : -1) * height * 0.06 * (rakes > 1 && !last ? 1 : 0), 0)),
            dir,
            scale,
            height,
            seed + i * 17,
            (data.n = (data.n || 0) + 1),
            big,
            last,
            () => {
              if (
                ((!combo || hit.n % 2 === 0) && elementSplash(kit, element, palette, contact, feet, scale, dir, target, seed), opts.heavy)
              )
                for (let j = 0; j < 3; j++) {
                  const angle = Math.atan2(dir.z, dir.x) + (j - 1) * 0.6,
                    end = vec3(
                      feet.x + Math.cos(angle) * (target.radius || 12) * 2.4 * scale,
                      0.7,
                      feet.z + Math.sin(angle) * (target.radius || 12) * 2.4 * scale,
                    );
                  kit.spawn(40, (progress) =>
                    kit.crack(feet, end, 2.6 * scale, SCORCH[0], SCORCH[1], 0.8 * (1 - progress * progress), {
                      head: easeOut(progress * 5) * 1.2,
                      erode: 0.14,
                      seed: j * 0.4,
                    }),
                  );
                }
              opts.onHit?.(use, kit, hit, palette, contact, dir, scale);
            },
            hit,
            user,
          ),
        );
      }
      showNewStatus(use, kit, target);
    },
    miss(use, kit, hit) {
      missSlash(use, kit, hit, opts, paletteFor(opts, use));
    },
  }),
  /**
   * Builds a slash def. Each frame: with opts.blink, a jump of place by the user (userMotion's blink) leaves shadow puffs at its old and
   * new places with a streak between them, and a dark shell and a rim cover the user for 16 frames; opts.wind(use, kit, palette, motion)
   * runs; then, while live and not away, opts.held(use, kit, palette, held) draws what the user holds (held: dir, side, R (its radius), H
   * (its height), sz (userSizeOf), a (strength: grows over 8 frames, 0.6 after the first hit) and m (the motion)), or else, unless
   * opts.noClaw or away, one held claw (drawClawWindup).
   * Each hit plays the cuts of opts.cuts ([roll offset, delay, size share] each; one cut by default) at the contact: the side of the target
   * that faces the user, or with opts.from 'behind' its far side, and with opts.low at 0.18 of its height. Each cut is rolled opts.roll
   * (5π/4) plus its offset, mirrored on odd hits (opts.mirror fixes this) and on every other cut, has a radius of reach × its size share
   * (reach: 0.86 × the target's height × opts.reach × opts.size), and with a limb (opts.limb, else claw; false for none) is fitted to
   * start at it (fitSwing). A hit within 12 frames of the last plays only the first cut. 2 frames after each cut a hitBurst (the last cut's
   * bigger, with smoke and a camera shake; a quarter more with opts.heavy), and one frame after the last one the element splash and
   * opts.onHit(use, kit, hit, palette, contact, dir, scale).
   * opts.cross instead plays two crossing cuts 3 frames apart (radius 1.4 × reach, lasting longer and thinner) at the contact moved toward
   * the limbs, each with a quietHit; 5 frames after the hit a glint pulses at the cross with glints running out along its diagonals, and 13
   * frames later comes the finish: a stronger hitBurst, both cuts flash again, shards and streaks fly out along the diagonals, an X of
   * gouges, the element splash and opts.onHit.
   * opts.from 'behind' also opens a dark burst, a ring and a dark orb behind the target, and on the first hit, if the user did not blink, a
   * shadow puff. opts.low adds a dust puff. A new status is shown; a miss calls opts.miss(use, kit, hit, palette), else missSlash; the end
   * calls opts.end(use, kit, palette).
   * Other opts: colors or type, el, size, build, scale(use, kit, hit) (one more size factor), body (a colour pair, false for none), glow,
   * impC, life, speed, sparks, hang, thin, edgeW, trail, win, rev, tool (see slashArc), start(use, kit), away and track (copied onto the
   * def), hideP.
   */
  slice = (opts = {}) => ({
    hideLights: () => true,
    hideParticles: opts.hideP || isBigGlow,
    away: !!opts.away,
    track: !!opts.track,
    start(use, kit) {
      ((use.data.s0 = use.t.status), opts.start?.(use, kit));
    },
    frame(use, kit) {
      const data = use.data,
        palette = paletteFor(opts, use),
        element = elementFor(opts, use),
        motion = userMotion(use, kit),
        user = use.f;
      // The user jumped to a new place this frame: shadow puffs at both places and a streak between them.
      if (opts.blink && motion.blink && motion.from && use.live) {
        const scale = userSizeOf(kit, user),
          oldPos = motion.from.clone().setY(motion.from.y + kit.H(user) * 0.5),
          newPos = kit.body(user);
        (shadowPoof(kit, oldPos, scale, palette),
          shadowPoof(kit, newPos, scale, palette),
          (data.blinked = true),
          (data.blinkAt = kit.frame),
          kit.spawn(10, (progress) => {
            const between = newPos.clone().sub(oldPos),
              distance = between.length();
            distance > 1 &&
              kit.part('streak', oldPos.clone().lerp(newPos, 0.5), 1, palette[1], palette[3], 0.6 * (1 - progress), {
                add: true,
                w: distance,
                h: kit.H(user) * 0.5 * (1 - progress * 0.6),
                axis: between.multiplyScalar(1 / distance),
              });
          }));
      }
      // For 16 frames after the jump a dark shell and a rim cover the user.
      if (opts.blink && data.blinkAt != null && kit.frame - data.blinkAt < 16) {
        const progress = (kit.frame - data.blinkAt) / 16,
          radius = (user.radius || 12) * 1.2;
        (kit.shell(kit.body(user), [radius, kit.H(user) * 0.62, radius], palette[3], DARK_SMOKE[1], 0.7 * (1 - progress), {
          add: false,
          erode: 0.35 + 0.5 * progress,
          scroll: 1.5,
          hot: 0,
        }),
          kit.rim(user, palette, 0.5 * (1 - progress), {
            light: false,
          }));
      }
      (opts.wind && opts.wind(use, kit, palette, motion),
        opts.held
          ? use.live &&
            !use.away &&
            opts.held(use, kit, palette, {
              dir: aim(kit, use),
              side: perp(aim(kit, use)),
              R: user.radius || 12,
              H: kit.H(user),
              sz: userSizeOf(kit, user),
              a: Math.min(1, use.age / 8) * (use.hits.length ? 0.6 : 1),
              m: motion,
            })
          : !opts.noClaw && !use.away && drawClawWindup(use, kit, opts, palette, element, motion, 1));
    },
    hit(use, kit, hit) {
      const data = use.data,
        palette = paletteFor(opts, use),
        element = elementFor(opts, use),
        user = use.f,
        target = hit.t,
        dir = aim(kit, {
          f: user,
          t: target,
        }),
        height = kit.H(target),
        radius = target.radius || 12,
        frame = kit.frame,
        combo = data.lastHit != null && frame - data.lastHit < 12;
      data.lastHit = frame;
      const scale =
          sizeOf(kit, target) *
          (opts.size || 1) *
          (1 + Math.min(4, hit.n) * (opts.build || 0)) *
          (opts.scale ? opts.scale(use, kit, hit) : 1),
        feet = kit.feet(target).setY(0.7),
        seed = use.seed + hit.n * 131,
        faceQuat = show(dir);
      let contact = opts.from === 'behind' ? kit.body(target).addScaledVector(dir, radius * 0.35) : near(kit, user, target, dir);
      opts.low && (contact = vec3(contact.x, Math.max(4, height * 0.18), contact.z));
      const body = opts.body === false ? null : opts.body || bodyColorsOf(palette),
        reach = height * 0.86 * (opts.reach || 1) * (opts.size || 1),
        oddHit = hit.n % 2 === 1,
        weight = kit.weight(hit),
        dark = isDarkElement(element),
        burstOpts = {
          h: hit,
          user: user,
          dark: dark,
          impC: opts.impC,
        },
        // Each cut: [roll, delay, size share, mirrored, roll offset]. A cross is two cuts rolled 3π/4, the second mirrored and 3 frames
        // later.
        cuts = opts.cross
          ? [
              [(3 * PI) / 4, 0, 1, false, 0],
              [(3 * PI) / 4, 3, 1, true, 0],
            ]
          : (opts.cuts || [[0, 0, 1]]).map(([rollOffset, delay, sizeShare], index) => [
              (opts.roll ?? (5 * PI) / 4) + rollOffset,
              delay,
              sizeShare,
              (opts.mirror ?? oddHit) !== (index % 2 === 1),
              rollOffset,
            ]),
        cutCount = combo ? 1 : cuts.length,
        limb = opts.limb ?? 'claw',
        anchors = cuts.map(() => (limb ? limbAnchor(kit, user, limb, (data.cutN = (data.cutN || 0) + 1) - 1) : null));
      let crossCentre = contact;
      if (opts.cross && limb) {
        const crossQuat = show(dir),
          axisX = X_AXIS.clone().applyQuaternion(crossQuat),
          normal = vec3().crossVectors(axisX, Y_AXIS.clone().applyQuaternion(crossQuat)),
          limbA = limbPoint(kit, user, anchors[0]),
          limbB = limbPoint(kit, user, anchors[1]),
          limbMid = limbA.clone().add(limbB).multiplyScalar(0.5);
        // The cross sits at the contact moved along the cut plane's normal toward the limbs' midpoint (at most 14 × 0.8).
        crossCentre = contact.clone().addScaledVector(normal, Math.max(-14, Math.min(14, limbMid.clone().sub(contact).dot(normal))) * 0.8);
        // Where along the cut plane's x axis each cut's head starts (slashArc's start angle is -0.35 for the cross window [0.16, 0.84],
        // back 0.86); the limbs swap when the cuts start in the other order, so each cut leads from the limb on its side.
        const startXs = cuts.map(([rollAngle, , , mirrored]) => {
          const quat = rollArc(crossQuat, rollAngle, mirrored),
            cutX = X_AXIS.clone().applyQuaternion(quat),
            cutY = Y_AXIS.clone().applyQuaternion(quat);
          return cutX
            .multiplyScalar(Math.cos(-0.35) - 0.86)
            .addScaledVector(cutY, Math.sin(-0.35))
            .dot(axisX);
        });
        (startXs[0] - startXs[1]) * limbA.clone().sub(limbB).dot(axisX) < 0 && anchors.reverse();
      }
      if (opts.from === 'behind') {
        // From behind: a dark burst, a ring toward the camera and a dark orb open behind the target.
        const behind = kit.body(target).addScaledVector(dir, radius * 0.9),
          rotation = kit.rnd(seed, 4) * TAU,
          towardCam = kit.toCam(behind);
        (kit.spawn(7, (progress) => {
          (kit.part(
            'burst',
            behind,
            height * 0.85 * scale * (0.6 + 0.6 * easeOut(progress)),
            palette[3],
            [6, 2, 12],
            0.95 * (1 - progress * progress),
            {
              rot: rotation,
            },
          ),
            kit.part(
              'burst',
              behind,
              height * 0.6 * scale * (0.6 + 0.6 * easeOut(progress)),
              palette[1],
              palette[0],
              0.5 * (1 - progress),
              {
                add: true,
                rot: rotation + 0.4,
              },
            ));
        }),
          kit.spawn(14, (progress) =>
            kit.hoop(
              behind,
              towardCam,
              height * (0.3 + 0.9 * easeOut(progress)) * scale,
              height * 0.06 * scale * (1 - progress) + 0.6,
              palette[1],
              palette[3],
              0.8 * (1 - progress) ** 1.3,
              {
                hot: 0.2,
                scroll: 2,
                erode: progress * 0.5,
              },
            ),
          ),
          kit.spawn(20, (progress) =>
            kit.orb(behind, height * (0.2 + 0.4 * easeOut(progress)) * scale, palette[3], DARK_SMOKE[1], 0.75 * (1 - progress), {
              add: false,
              erode: 0.2 + progress * 0.7,
              hot: 0,
              scroll: 1.5,
            }),
          ));
      }
      const drawn = [];
      for (let i = 0; i < cutCount; i++) {
        const [rollAngle, delay, sizeShare, mirrored, rollOffset] = cuts[i],
          last = i === cutCount - 1,
          anchor = anchors[i];
        after(kit, delay, () => {
          let quat = rollArc(faceQuat, rollAngle + kit.srnd(seed, i) * 0.1, mirrored),
            cutRadius = reach * sizeShare * (opts.cross ? 1.4 : 1),
            centre = opts.cross ? crossCentre : contact;
          if (limb && !opts.cross) {
            const fit = fitSwing(kit, contact, dir, limbPoint(kit, user, anchor), cutRadius, mirrored, {
              win: opts.win,
              rev: opts.rev,
              ra: rollOffset + kit.srnd(seed, i) * 0.1,
              low: opts.low,
            });
            ((quat = fit.q), (cutRadius = fit.R), (centre = fit.c));
          }
          (drawn.push([quat, cutRadius]),
            limb && limbFlash(kit, user, anchor, palette, 4 + 3 * userSizeOf(kit, user)),
            slashArc(kit, centre, quat, cutRadius, palette, {
              life: opts.life || (opts.cross ? 32 : 22),
              speed: opts.speed || 5,
              body: body,
              sparks: opts.sparks ?? 3,
              hang: opts.hang ?? (opts.cross ? 0.58 : 0.32),
              tool: opts.tool,
              seed: i * 0.41,
              glow: opts.glow ?? (opts.cross ? 0.75 : 1),
              win: opts.cross ? [0.16, 0.84] : opts.win,
              back: opts.cross ? 0.86 : void 0,
              rev: opts.rev,
              thin: opts.thin ?? (opts.cross ? 0.62 : 1),
              gouge: opts.cross ? 0 : last ? 40 : 26,
              edgeW: opts.edgeW,
              trail: opts.trail,
              lead: limb ? () => limbPoint(kit, user, anchor) : null,
            }),
            after(kit, 2, () => {
              (opts.cross
                ? quietHit(kit, contact, hitColorsOf(palette), scale * 0.9, dir)
                : hitBurst(kit, contact, palette, scale * (last ? 1 : 0.8) * (opts.heavy ? 1.25 : 1), dir, {
                    ...burstOpts,
                    smoke: last,
                    cam: last ? (0.14 + 0.4 * weight) * (opts.heavy ? 1.3 : 1) : 0,
                  }),
                last &&
                  !opts.cross &&
                  after(kit, 1, () => {
                    (elementSplash(kit, element, palette, contact, feet, scale, dir, target, seed),
                      opts.onHit?.(use, kit, hit, palette, contact, dir, scale));
                  }));
            }));
        });
      }
      (opts.cross &&
        after(kit, 5, () => {
          const crossQuat = show(dir),
            axisX = X_AXIS.clone().applyQuaternion(crossQuat),
            axisY = Y_AXIS.clone().applyQuaternion(crossQuat),
            diagonals = [axisX.clone().add(axisY).normalize(), axisX.clone().sub(axisY).normalize()];
          (kit.spawn(13, (progress, age) => {
            const pulse = 0.85 + 0.25 * Math.sin(age * 1.4);
            (kit.flare(crossCentre, 9 * scale * pulse * (0.7 + 0.5 * progress), palette[0], palette[3], 0.6, 0.785),
              kit.part('glint', crossCentre, 8 * scale * pulse, dimHot(palette)[2], palette[1], 0.75, {
                add: true,
                rot: 0.785,
              }),
              kit.bloom(crossCentre, 10 * scale, palette[0], 0.06 + 0.06 * progress),
              kit.light(crossCentre, palette[1], 0.5 + 0.4 * progress, 80));
            for (const diagonal of diagonals)
              for (const sign of [1, -1]) {
                const distance = (0.25 + 0.65 * ((age * 0.09 + (sign > 0 ? 0 : 0.5)) % 1)) * reach * 0.9;
                kit.part(
                  'glint',
                  crossCentre.clone().addScaledVector(diagonal, sign * distance),
                  4 * scale,
                  palette[2],
                  palette[0],
                  0.8 * (1 - distance / reach),
                  {
                    add: true,
                    rot: age * 0.3,
                  },
                );
              }
          }),
            after(kit, 13, () => {
              const hitColors = hitColorsOf(palette);
              (hitBurst(kit, contact, palette, scale * 1.05, dir, {
                ...burstOpts,
                h: void 0,
                w: Math.min(1, weight + 0.25),
                cam: 0.3 + 0.45 * weight,
              }),
                kit.spawn(5, (progress) => {
                  for (const [quat, cutRadius] of drawn)
                    kit.slash(
                      crossCentre.clone().addScaledVector(X_AXIS.clone().applyQuaternion(quat), -cutRadius * 0.86),
                      quat,
                      cutRadius * (1 + 0.15 * progress),
                      hitColors[1],
                      hitColors[3],
                      0.75 * (1 - progress),
                      {
                        head: 0.84,
                        tail: 0.16,
                        hot: 0.3,
                        scroll: 3,
                        width: 0.1 + 0.16 * progress,
                        erode: progress * 0.5,
                      },
                    );
                }));
              for (const diagonal of diagonals)
                for (const sign of [1, -1]) {
                  const outward = diagonal.clone().multiplyScalar(sign);
                  (kit.shards(crossCentre, kit.lite ? 2 : 4, 3.6 * Math.sqrt(scale), palette, 30, {
                    dir: outward,
                    spread: 0.35,
                    up: 0.1,
                    size: 2.8 * Math.sqrt(scale),
                    add: true,
                  }),
                    kit.spawn(10, (progress) =>
                      kit.streak(
                        crossCentre.clone().addScaledVector(outward, (10 + 50 * easeOut(progress)) * scale),
                        outward,
                        26 * scale * (1 - progress * 0.5),
                        2.4 * scale * (1 - progress * 0.6),
                        hitColors[1],
                        hitColors[3],
                        0.9 * (1 - progress),
                      ),
                    ));
                }
              const markLength = reach * 0.55;
              (gougeMarks(
                kit,
                diagonals.map((diagonal) => [contact.clone().addScaledVector(kit.toCam(contact), 2), diagonal, markLength * 2]),
                palette,
                scale * 1.1,
                44,
                true,
              ),
                elementSplash(kit, element, palette, contact, feet, scale, dir, target, seed),
                opts.onHit?.(use, kit, hit, palette, contact, dir, scale));
            }));
        }),
        opts.low && kit.billow(vec3(contact.x, 3, contact.z), 5, 6 * scale, DUST[0], DUST[1], 34, radius * 1.3, 0.3, 0.7),
        opts.from === 'behind' &&
          !data.blinked &&
          hit.n === 0 &&
          shadowPoof(kit, kit.body(target).addScaledVector(dir, radius * 1.4), scale, palette),
        showNewStatus(use, kit, target));
    },
    miss(use, kit, hit) {
      opts.miss ? opts.miss(use, kit, hit, paletteFor(opts, use)) : missSlash(use, kit, hit, opts, paletteFor(opts, use));
    },
    end(use, kit) {
      opts.end?.(use, kit, paletteFor(opts, use));
    },
  }),
  /**
   * Builds a slashArc tool: a blade held through the swing, from 0.3 of the radius out from the arc's centre (opts.from) to 0.18 of the
   * radius past the tip (opts.past), lying in the arc's plane. A solid blade in colors (a pair) under an additive glow blade 1.5 times as
   * wide in glowPalette's light and main colours (strength opts.ga, 0.5). With opts.feathers, while progress is under 0.4, every other
   * frame a feather drops from the blade's end and drifts down for 30 frames.
   */
  bladeTool =
    (colors, glowPalette, width, opts = {}) =>
    (kit, tip, centre, progress, alpha, axisX, axisY, radius) => {
      const along = tip.clone().sub(centre).normalize(),
        normal = vec3().crossVectors(axisX, axisY),
        from = centre.clone().addScaledVector(along, radius * (opts.from ?? 0.3)),
        to = tip.clone().addScaledVector(along, radius * (opts.past ?? 0.18));
      if (
        (kit.blade(from, to, width, colors[0], colors[1], alpha, {
          add: false,
          hot: 0,
          face: normal,
          scroll: 0,
        }),
        kit.blade(from, to.clone().addScaledVector(along, 3), width * 1.5, glowPalette[1], glowPalette[0], (opts.ga ?? 0.5) * alpha, {
          face: normal,
          hot: 0.2,
          scroll: 2,
          erode: 0.25,
        }),
        opts.feathers && progress < 0.4 && kit.frame % 2 === 0)
      ) {
        const featherFrom = to.clone();
        kit.spawn(30, (featherProgress, age, seed) =>
          kit.part(
            'leaf',
            featherFrom.clone().add(vec3(kit.srnd(seed, 1) * 8 * featherProgress, -age * 0.4, kit.srnd(seed, 2) * 8 * featherProgress)),
            3,
            FEATHER[0],
            FEATHER[1],
            1 - featherProgress * featherProgress,
            {
              add: false,
              rot: Math.sin(age * 0.2) + seed,
            },
          ),
        );
      }
    };
/**
 * One frame of the user's two wings as blades, faded by held.a. With wing anchors (left for side 1, right for side -1; the one wing for
 * both when the model has only one), each blade runs from a root between the chest and a point above the body's centre to 3 past the
 * anchor, with a pulsing flare and a trail at its tip. Without them, from that point above the body out to the sides and up, flapping (flap
 * scales it). Each is solid in colors with a glow in palette's main and dark, its flat side turned up.
 */
function drawWingBlades(kit, use, palette, held, colors, flap = 1) {
  const user = use.f,
    shoulder = kit.body(user).add(vec3(0, held.H * 0.2, 0)),
    wobble = Math.sin(kit.frame * 0.45) * 0.25 * flap,
    alpha = held.a;
  for (const side of [1, -1]) {
    const wing = kit.at(user, side > 0 ? 'wingL' : 'wingR', vec3()) || kit.at(user, side > 0 ? 'wingR' : 'wingL', vec3()),
      root = wing ? (kit.at(user, 'chest', vec3()) || shoulder.clone()).lerp(shoulder, 0.5) : shoulder,
      tip = wing
        ? wing.addScaledVector(wing.clone().sub(root).normalize(), 3)
        : shoulder
            .clone()
            .addScaledVector(held.side, side * held.H * 0.95)
            .addScaledVector(held.dir, -held.R * 0.5)
            .add(vec3(0, held.H * (0.45 + wobble), 0)),
      face = tip.clone().sub(root).cross(Y_AXIS).cross(tip.clone().sub(root)).normalize();
    face.lengthSq() < 0.1 && face.copy(Y_AXIS);
    const length = tip.distanceTo(root),
      width = Math.min(held.H * 0.42, length * 0.45);
    if (
      (kit.blade(root, tip, width, colors[0], colors[1], 0.9 * alpha, {
        add: false,
        hot: 0,
        face: face,
        scroll: 0,
      }),
      kit.blade(root, tip.clone().add(vec3(0, 3, 0)), width * 1.3, palette[0], palette[3], (wing ? 0.32 : 0.18) * alpha, {
        face: face,
        hot: 0.15,
        scroll: 2,
        erode: 0.3,
      }),
      wing)
    ) {
      const pulse = 0.5 + 0.5 * Math.sin(kit.frame * 0.5 + side);
      (kit.flare(tip, (3 + 3 * pulse) * held.sz, palette[1], palette[0], 0.6 * alpha * pulse, side),
        kit.trail('bW' + use.id + side, tip, 1.6 * held.sz, palette[1], palette[0], 8));
    }
  }
}
/**
 * One frame of a pair of jaws around centre, facing back along dir: an upper row of jaw.n teeth (6) and a lower row of one fewer, set
 * between them. Each row sits on a gum line halfWidth to each side that bows toward the user in the middle (wrapping around the target) and
 * is gap from the middle at its centre, closing toward the corners. The gums are solid tubes (jaw.gum) with glow tubes (jaw.glow) along
 * their outer side; the teeth are spikes (jaw.tooth) about toothSize long pointing at the other row, leaning toward the middle and away
 * from the user. The second tooth from each end on top and the end teeth below are fangs, jaw.long (1.35) times as long; jaw.size(i, side)
 * can scale each tooth. Nothing under alpha 0.02.
 */
function drawJaws(kit, centre, dir, halfWidth, toothSize, gap, alpha, jaw) {
  if (alpha < 0.02) return;
  const faceQuat = show(dir),
    across = X_AXIS.clone().applyQuaternion(faceQuat),
    up = Y_AXIS.clone().applyQuaternion(faceQuat),
    back = dir.clone().setY(0).normalize().negate(),
    teethCount = jaw.n || 6,
    bow = halfWidth * 0.4,
    jawPoint = (share, side, offset) => {
      const taper = Math.pow(Math.max(0, 1 - share * share), 0.55);
      return centre
        .clone()
        .addScaledVector(across, share * halfWidth)
        .addScaledVector(up, side * (gap * taper + offset))
        .addScaledVector(back, bow * (1 - share * share) - bow * 0.2);
    };
  for (const side of [1, -1]) {
    const count = side > 0 ? teethCount : teethCount - 1,
      line = [];
    for (let i = 0; i <= 4; i++) line.push(jawPoint(-1.06 + (2.12 * i) / 4, side, toothSize * 0.32));
    for (let i = 0; i < 4; i++)
      (solidTube(kit, line[i], line[i + 1], toothSize * 0.22, jaw.gum, alpha),
        kit.tube(
          line[i].clone().addScaledVector(up, side * toothSize * 0.2),
          line[i + 1].clone().addScaledVector(up, side * toothSize * 0.2),
          toothSize * 0.16,
          jaw.glow[0],
          jaw.glow[3],
          0.65 * alpha,
          {
            hot: 0.15,
            erode: 0.12,
            scroll: 3,
            seed: i * 0.2,
          },
        ),
        kit.tube(line[i], line[i + 1], toothSize * 0.5, jaw.glow[0], jaw.glow[3], 0.2 * alpha, {
          hot: 0,
          erode: 0.4,
          scroll: 2,
          seed: i * 0.2,
        }));
    for (let i = 0; i < count; i++) {
      const share = side > 0 ? -1 + (2 * (i + 0.5)) / teethCount : -1 + (2 * (i + 1)) / teethCount,
        fang = side > 0 ? i === 1 || i === teethCount - 2 : i === 0 || i === count - 1,
        length = toothSize * (fang ? jaw.long || 1.35 : 1) * (0.7 + 0.3 * (1 - share * share)) * (jaw.size?.(i, side) ?? 1),
        base = jawPoint(share, side, toothSize * 0.18),
        toothDir = up
          .clone()
          .multiplyScalar(-side)
          .addScaledVector(across, -share * 0.18)
          .addScaledVector(back, -0.12)
          .normalize();
      kit.spire(base, toothDir, length * 0.3, length, jaw.tooth[0], jaw.tooth[1], alpha, {
        seed: i * 0.23 + (side > 0 ? 0 : 0.5),
      });
    }
  }
}
// Bite sizes at the target: the jaws' half width (1.4 × its radius or 0.58 × its height, whichever is more, plus 5) and the teeth's
// length (0.4 × its height), both × opts.size.
const jawHalfWidth = (kit, target, opts) => (Math.max((target.radius || 12) * 1.4, kit.H(target) * 0.58) + 5) * (opts.size || 1),
  jawToothSize = (kit, target, opts) => kit.H(target) * 0.4 * (opts.size || 1),
  // The jaws of a fangs def, for drawJaws: tooth colours (opts.tooth, else light and dark), gum colours (opts.gum, else dark toward near
  // black), the glow palette, opts.teeth (6), opts.long and opts.toothSize (a function scaling each tooth).
  jawStyle = (opts, palette) => ({
    tooth: opts.tooth || [palette[1], palette[3]],
    gum: opts.gum || [mixColor(palette[3], [40, 20, 30], 0.3), mixColor(palette[3], [0, 0, 0], 0.6)],
    glow: palette,
    n: opts.teeth || 6,
    long: opts.long,
    // drawJaws does not read span.
    span: opts.span,
    size: opts.toothSize,
  });
// The move's 2D bite visual (use.blobs, filled because the def tracks): the biggest blob at least 40 across whose centre is within 0.6 ×
// its size + 30 of the target's body on the 2D board; null if none.
function findBiteVisual(use, kit) {
  const target = use.t,
    targetX = target.x,
    targetY = target.y - (target.z || 0) - (target.bodyH || 30) * 0.5;
  let best = null,
    bestSize = 0;
  for (const blob of use.blobs) {
    const size = Math.max(blob.w, blob.h);
    size < 40 ||
      Math.hypot(blob.cx - targetX, blob.cy - targetY) > size * 0.6 + 30 ||
      (size > bestSize && ((bestSize = size), (best = blob)));
  }
  return best;
}
/**
 * One frame of element bits around jaws at centre (halfWidth, toothSize and gap as for drawJaws), faded by alpha (nothing under 0.05):
 * fire, six flame licks above and below; ice, five shards circling and every third frame a puff of frost mist below; electric, every other
 * frame two bolts from above the jaws to below them; psychic, four dots circling; dark, four smoke puffs rising; poison, four drops
 * falling. Other elements draw nothing.
 */
function drawJawBits(kit, element, centre, halfWidth, toothSize, gap, palette, frame, alpha, seed) {
  if (!(alpha < 0.05))
    switch (element) {
      case 'fire':
        for (let i = 0; i < 6; i++) {
          const angle = i * 1.047 + frame * 0.1,
            rise = (frame * 0.08 + i * 0.29) % 1,
            side = i % 2 ? 1 : -1;
          kit.lick(
            vec3(
              centre.x + Math.cos(angle) * halfWidth,
              centre.y + side * (gap + toothSize * 1.2) + rise * toothSize,
              centre.z + Math.sin(angle) * halfWidth,
            ),
            toothSize * 0.9,
            toothSize * (1.4 + rise),
            i % 2 ? palette[1] : palette[0],
            palette[3],
            0.5 * alpha * (1 - rise * 0.7),
            0.2 + 0.6 * rise,
          );
        }
        break;
      case 'ice':
        for (let i = 0; i < 5; i++) {
          const angle = -frame * 0.15 + i * 1.257;
          kit.part(
            'shard',
            vec3(
              centre.x + Math.cos(angle) * halfWidth * 1.25,
              centre.y + Math.sin(angle * 1.3) * (gap + toothSize),
              centre.z + Math.sin(angle) * halfWidth * 1.25,
            ),
            2.6,
            palette[0],
            palette[3],
            0.6 * alpha,
            {
              add: true,
              w: 2.6,
              h: 6.5,
              rot: angle,
            },
          );
        }
        frame % 3 === 0 &&
          kit.billow(
            centre.clone().add(vec3(0, -gap - toothSize, 0)),
            1,
            toothSize * 0.6,
            FROST[0],
            FROST[1],
            22,
            halfWidth * 0.6,
            0.1,
            0.4,
          );
        break;
      case 'electric':
        if (frame % 2 === 0)
          for (let i = 0; i < 2; i++) {
            const angle = kit.rnd(frame + seed, i) * TAU;
            zig(
              kit,
              vec3(centre.x + Math.cos(angle) * halfWidth, centre.y + gap + toothSize * 0.5, centre.z + Math.sin(angle) * halfWidth),
              vec3(
                centre.x + Math.cos(angle + 0.4) * halfWidth,
                centre.y - gap - toothSize * 0.5,
                centre.z + Math.sin(angle + 0.4) * halfWidth,
              ),
              0.8,
              WHITE,
              palette[0],
              frame * 7 + i,
              toothSize * 0.4,
              3,
              alpha,
            );
          }
        break;
      case 'psychic':
        for (let i = 0; i < 4; i++) {
          const angle = frame * 0.12 + i * 1.571;
          kit.part(
            'dot',
            vec3(
              centre.x + Math.cos(angle) * halfWidth * 1.4,
              centre.y + Math.sin(angle * 1.7) * toothSize,
              centre.z + Math.sin(angle) * halfWidth * 1.4,
            ),
            2.2,
            palette[2],
            palette[0],
            alpha,
            {
              add: true,
            },
          );
        }
        break;
      case 'dark':
        for (let i = 0; i < 4; i++) {
          const angle = frame * 0.08 + i * 1.571,
            rise = (frame * 0.04 + i / 4) % 1;
          kit.puff(
            vec3(
              centre.x + Math.cos(angle) * halfWidth * 1.15,
              centre.y - gap - toothSize + rise * (2 * gap + toothSize * 2.5),
              centre.z + Math.sin(angle) * halfWidth * 1.15,
            ),
            toothSize * (0.5 + 0.4 * rise),
            DARK_SMOKE[0],
            DARK_SMOKE[1],
            0.45 * alpha * (1 - rise),
            0.3 + 0.5 * rise,
            angle,
          );
        }
        break;
      case 'poison':
        for (let i = 0; i < 4; i++) {
          const fall = (frame * 0.05 + i / 4) % 1,
            angle = i * 1.57 + 0.3;
          kit.part(
            'drop',
            vec3(centre.x + Math.cos(angle) * halfWidth, centre.y + gap - fall * toothSize * 3, centre.z + Math.sin(angle) * halfWidth),
            2.4,
            VENOM[0],
            VENOM[1],
            alpha * (1 - fall),
            {
              add: false,
              rot: PI,
            },
          );
        }
        break;
    }
}
// A bite's timing: the jaws fly FLY_FRAMES frames from the user's mouth, then close in SNAP_FRAMES frames.
const SNAP_FRAMES = 3,
  FLY_FRAMES = 3,
  // Where the jaws close on the target: its body centre at the height of the user's mouth (kept within 0.3–0.75 of the target's height
  // above its feet), moved 0.15 of its radius toward the user.
  biteCentre = (kit, user, target) => {
    const centre = kit.body(target),
      feet = kit.feet(target),
      height = kit.H(target),
      mouth = kit.mouth(user);
    return (
      (centre.y = Math.max(feet.y + height * 0.3, Math.min(feet.y + height * 0.75, mouth.y))),
      centre.addScaledVector(
        aim(kit, {
          f: user,
          t: target,
        }),
        -(target.radius || 12) * 0.15,
      )
    );
  },
  // The half width of the small jaws at the user's mouth: 0.55 of its radius (at least 5), × opts.size (at most 1.4).
  mouthJawSize = (kit, user, opts) => Math.max(5, (user.radius || 12) * 0.55) * Math.min(1.4, opts.size || 1);
/**
 * One bite on the target (index: the hit's number). With fly, the jaws fly from the user's mouth to the target over FLY_FRAMES frames,
 * growing. Then, following the target, they snap shut over SNAP_FRAMES frames from an opening set by open (0–1) while lunging forward,
 * bite a little past each other, grind (shaking by opts.grind, 0.6) until 16 frames after arriving, open again and fade after 22;
 * drawJawBits adds the element. As they close: two streaks across the jaws with flares at their ends, two rings toward the camera and one
 * on the ground, a hitBurst in front of the jaws (the camera shakes by the hit's weight), the element splash at the contact, then
 * onHit(centre, front, dir, halfWidth, toothSize, weight).
 */
function biteHit(use, kit, target, opts, palette, element, jaw, index, scale, open, hit, onHit, fly = true) {
  const user = use.f,
    dir = aim(kit, {
      f: user,
      t: target,
    }),
    halfWidth = jawHalfWidth(kit, target, opts),
    toothSize = jawToothSize(kit, target, opts),
    startGap = toothSize * (0.5 + 1.1 * open),
    seed = use.seed + index * 53,
    grind = opts.grind ?? 0.6,
    contact = near(kit, user, target, dir),
    weight = kit.weight(hit),
    flyFrames = fly ? FLY_FRAMES : 0,
    mouthSize = mouthJawSize(kit, user, opts);
  (kit.spawn(34 + flyFrames, (progress, age) => {
    const centre = biteCentre(kit, user, target);
    if (age < flyFrames) {
      const travel = easeOut((age + 1) / (flyFrames + 1)),
        from = kit.mouth(user).addScaledVector(dir, mouthSize * 0.6),
        pos = from.lerp(centre, travel),
        width = mouthSize + (halfWidth * 1.06 - mouthSize) * travel,
        tooth = mouthSize * 0.75 + (toothSize - mouthSize * 0.75) * travel;
      (drawJaws(kit, pos, dir, width, tooth, mouthSize * 0.6 + (startGap - mouthSize * 0.6) * travel, 1, jaw),
        drawJawBits(kit, element, pos, width, tooth, startGap * travel, palette, kit.frame, 0.7, seed),
        kit.trail('bJ' + use.id + '_' + index, pos, tooth * 0.5, palette[1], palette[0], 8),
        kit.light(pos, palette[1], 0.6, 80));
      return;
    }
    // After arriving: close (lunging in from 0.6 of a tooth back), bite 0.14 of a tooth past for 2 frames, grind until frame 16, then open
    // again; fade after frame 22.
    const since = age - flyFrames,
      close = since < SNAP_FRAMES ? (since / SNAP_FRAMES) ** 2 : 1,
      fade = since > 22 ? 1 - (since - 22) / 12 : 1,
      jawGap =
        since < SNAP_FRAMES
          ? startGap * (1 - close)
          : since < SNAP_FRAMES + 2
            ? -toothSize * 0.14 * (1 - (since - SNAP_FRAMES) / 2)
            : since < 16
              ? toothSize * 0.04 * Math.abs(Math.sin(since * 1.3)) * grind
              : toothSize * 0.5 * easeOut((since - 16) / 18),
      shake =
        since >= SNAP_FRAMES && since < 16
          ? vec3(kit.srnd(seed + since, 1) * grind * 1.4, kit.srnd(seed + since, 3) * grind * 0.6, kit.srnd(seed + since, 2) * grind * 1.4)
          : vec3();
    (drawJaws(
      kit,
      centre
        .clone()
        .add(shake)
        .addScaledVector(dir, since < SNAP_FRAMES ? -(1 - close) * toothSize * 0.6 : 0),
      dir,
      halfWidth * (1.06 - 0.12 * close),
      toothSize,
      jawGap,
      fade,
      jaw,
    ),
      drawJawBits(kit, element, centre, halfWidth, toothSize, Math.max(0, jawGap), palette, kit.frame, fade * (since < 16 ? 1 : 0.5), seed),
      flyFrames && since < 2 && kit.trail('bJ' + use.id + '_' + index, centre, toothSize * 0.5, palette[1], palette[0], 8),
      kit.light(centre, palette[0], 0.4 * fade, 90));
  }),
    after(kit, flyFrames + SNAP_FRAMES, () => {
      const centre = biteCentre(kit, user, target),
        towardCam = kit.toCam(centre),
        across = X_AXIS.clone().applyQuaternion(show(dir)),
        hitColors = hitColorsOf(palette);
      (kit.spawn(5, (progress) => {
        (kit.streak(
          centre,
          across,
          halfWidth * 2.4 * (0.85 + 0.35 * progress),
          toothSize * 0.2 * (1 - progress * 0.7),
          hitColors[1],
          hitColors[3],
          0.8 * (1 - progress),
        ),
          kit.streak(
            centre,
            across,
            halfWidth * 2 * (0.85 + 0.35 * progress),
            toothSize * 0.05 * (1 - progress * 0.5) + 0.5,
            hitColors[2],
            hitColors[1],
            0.7 * (1 - progress),
          ));
        for (const side of [-1, 1])
          kit.flare(
            centre.clone().addScaledVector(across, side * halfWidth),
            8 * scale * (0.7 + 0.5 * progress),
            hitColors[1],
            hitColors[0],
            0.6 * (1 - progress),
            side,
          );
      }),
        kit.spawn(12, (progress) =>
          kit.hoop(
            centre,
            towardCam,
            halfWidth * (0.85 + 1.2 * easeOut(progress)),
            halfWidth * 0.12 * (1 - progress) + 0.8,
            palette[0],
            palette[3],
            0.7 * (1 - progress) ** 1.3,
            {
              hot: 0.25,
              scroll: 2,
              erode: progress * 0.4,
            },
          ),
        ),
        kit.spawn(17, (progress, age) => {
          age < 2 ||
            kit.hoop(
              centre,
              towardCam,
              halfWidth * (1.05 + 1.7 * easeOut(progress)),
              halfWidth * 0.07 * (1 - progress) + 0.7,
              palette[0],
              palette[3],
              0.5 * (1 - progress) ** 1.2,
              {
                hot: 0,
                scroll: 1.4,
                erode: 0.1 + progress * 0.5,
              },
            );
        }),
        kit.spawn(16, (progress) =>
          drawRing(
            kit,
            kit.feet(target).setY(1),
            Y_AXIS,
            halfWidth * (1.05 + 1.1 * easeOut(progress)),
            palette[0],
            palette[3],
            0.7 * (1 - progress) ** 1.3,
            {
              scroll: 2,
              erode: progress * 0.5,
            },
          ),
        ));
      const front = centre.clone().addScaledVector(towardCam, halfWidth * 0.55);
      (hitBurst(kit, front, palette, scale * 0.95, dir, {
        h: hit,
        user: user,
        dark: isDarkElement(element),
        cam: 0.26 + 0.5 * weight,
        impC: opts.impC,
      }),
        elementSplash(kit, element, palette, contact, kit.feet(target).setY(0.7), scale, dir, target, seed),
        onHit?.(centre, front, dir, halfWidth, toothSize, weight));
    }));
}
/**
 * Builds a bite def; track is on so the 2D bite visual can be found (findBiteVisual). Before the first hit or miss, while that visual
 * shows: big jaws at the target fade in and open and close as it does, element bits glow at the user's mouth and six glowing dots stream
 * from the mouth to the jaws; without it, small jaws pulse at the user's mouth and opts.wind(use, kit, palette) runs. Each hit is a biteHit
 * (on the first hit the jaws do not fly when the big jaws were already shown); the next bite then starts from an opening of 0.7, and a new
 * status is shown. A miss, once per move: the jaws fly from the mouth to a point beside the target and snap shut there, with a ring and
 * dust.
 * opts: colors or type, el, size, impC, tooth, gum, teeth, long, toothSize, grind, hideP, wind, onHit(use, kit, hit, palette, front, dir,
 * scale, centre, halfWidth, toothSize, weight).
 */
const fangs = (opts = {}) => ({
  track: true,
  hideLights: () => true,
  hideParticles: opts.hideP || isBigGlow,
  start(use) {
    use.data.s0 = use.t.status;
  },
  frame(use, kit) {
    const data = use.data,
      palette = paletteFor(opts, use),
      element = elementFor(opts, use),
      jaw = jawStyle(opts, palette),
      user = use.f,
      frame = kit.frame;
    // userMotion only keeps the user's place noted here; its result is not used.
    if ((userMotion(use, kit), !use.live || use.hits.length || use.missed)) return;
    const target = use.t,
      blob = findBiteVisual(use, kit),
      dir = aim(kit, use),
      mouthSize = mouthJawSize(kit, user, opts),
      mouthPos = kit.mouth(user).addScaledVector(dir, mouthSize * 0.6),
      grow = Math.min(1, use.age / 5);
    if (blob) {
      const halfWidth = jawHalfWidth(kit, target, opts),
        toothSize = jawToothSize(kit, target, opts),
        // How open the 2D bite is, 0–1, from its height over its width (0.5 to 1.05). bigA fades the big jaws in.
        open = clamp01((blob.h / Math.max(1, blob.w) - 0.5) / 0.55);
      ((data.open = open), (data.bigA = Math.min(1, (data.bigA || 0) + 0.25)));
      const centre = biteCentre(kit, user, target);
      (drawJaws(kit, centre, dir, halfWidth * (1.15 - 0.15 * data.bigA), toothSize, toothSize * (0.35 + 1 * open), data.bigA, jaw),
        drawJawBits(kit, element, centre, halfWidth, toothSize, toothSize * (0.35 + open), palette, frame, data.bigA, use.seed),
        kit.light(centre, palette[1], 0.5 * data.bigA, 80),
        kit.flare(mouthPos, mouthSize * (0.9 + 0.15 * Math.sin(frame * 0.8)), palette[1], palette[0], 0.7 * grow, frame * 0.05),
        kit.bloom(mouthPos, mouthSize * 1.6, palette[0], 0.18 * grow),
        drawElementBits(kit, element, mouthPos, mouthSize * 0.6, palette, frame, grow * 0.8));
      for (let i = 0; i < 6; i++) {
        const share = (frame * 0.06 + i / 6) % 1,
          pos = mouthPos.clone().lerp(centre, share);
        ((pos.y += Math.sin(share * PI) * 6),
          kit.part('soft', pos, 3.2 * (1 - share * 0.4), palette[1], palette[0], 0.75 * grow * Math.sin(share * PI), {
            add: true,
          }));
      }
      return;
    }
    const pulse = 0.5 + 0.5 * Math.sin(use.age * 0.7);
    (drawJaws(kit, mouthPos, dir, mouthSize, mouthSize * 0.75, mouthSize * 0.6 * pulse, grow, jaw),
      drawJawBits(kit, element, mouthPos, mouthSize, mouthSize * 0.75, mouthSize * 0.6 * pulse, palette, frame, grow * 0.7, use.seed),
      kit.bloom(mouthPos, mouthSize * 1.6, palette[0], 0.16 * grow),
      kit.light(mouthPos, palette[1], 0.5 * grow, 60),
      opts.wind?.(use, kit, palette));
  },
  hit(use, kit, hit) {
    const data = use.data,
      palette = paletteFor(opts, use),
      element = elementFor(opts, use),
      jaw = jawStyle(opts, palette),
      target = hit.t,
      scale = sizeOf(kit, target) * (opts.size || 1);
    (biteHit(
      use,
      kit,
      target,
      opts,
      palette,
      element,
      jaw,
      hit.n,
      scale,
      data.open ?? 0.9,
      hit,
      (centre, front, dir, halfWidth, toothSize, weight) =>
        opts.onHit?.(use, kit, hit, palette, front, dir, scale, centre, halfWidth, toothSize, weight),
      !((data.bigA || 0) > 0.5 && hit.n === 0),
    ),
      (data.open = 0.7),
      showNewStatus(use, kit, target));
  },
  miss(use, kit, hit) {
    const data = use.data;
    if (data.missShown) return;
    data.missShown = true;
    const palette = paletteFor(opts, use),
      jaw = jawStyle(opts, palette),
      target = hit?.t || use.t,
      user = use.f,
      dir = aim(kit, {
        f: user,
        t: target,
      }),
      side = perp(dir),
      radius = target.radius || 12,
      halfWidth = jawHalfWidth(kit, target, opts) * 0.8,
      toothSize = jawToothSize(kit, target, opts) * 0.8,
      mouthSize = mouthJawSize(kit, user, opts),
      pos = kit.body(target).addScaledVector(side, radius * 1.8 + 8);
    (kit.spawn(26 + FLY_FRAMES, (progress, age) => {
      const travel = easeOut(Math.min(1, (age + 1) / (FLY_FRAMES + 1))),
        jawPos = kit
          .mouth(user)
          .addScaledVector(dir, mouthSize * 0.6)
          .lerp(pos, travel),
        since = age - FLY_FRAMES,
        close = Math.max(0, Math.min(1, since / 4)),
        fade = since > 14 ? 1 - (since - 14) / 12 : 1;
      (drawJaws(
        kit,
        jawPos,
        dir,
        mouthSize + (halfWidth - mouthSize) * travel,
        mouthSize * 0.75 + (toothSize - mouthSize * 0.75) * travel,
        toothSize * 1.2 * (1 - close * close),
        fade * 0.85,
        jaw,
      ),
        since < 1 && kit.trail('bJm' + use.id, jawPos, toothSize * 0.4, palette[1], palette[0], 8));
    }),
      after(kit, 4 + FLY_FRAMES, () => {
        (kit.spawn(12, (progress) =>
          kit.part('ring', pos, halfWidth * (0.8 + 1.2 * easeOut(progress)), palette[1], palette[0], 0.7 * (1 - progress) ** 1.3, {
            add: true,
          }),
        ),
          kit.billow(vec3(pos.x, 3, pos.z), 4, 5, DUST[0], DUST[1], 30, 8, 0.3, 0.55));
      }));
  },
});
/**
 * Ice Fang's ice crust on the target for life frames (54): a pale blue shell over its body, six ice spikes growing out of it one after
 * another, a glint every 7 frames and a snow patch at its feet, all fading over the last 20%; 6 frames before the end it shatters into ice
 * shards and a snow puff. seed varies the spikes; scale sizes them and the shards.
 */
function iceCrust(kit, target, scale, seed, life = 54) {
  (kit.spawn(life, (progress, age) => {
    const body = kit.body(target),
      feet = kit.feet(target),
      radius = target.radius || 12,
      height = kit.H(target),
      grow = easeOut(Math.min(1, age / 6)),
      fade = progress > 0.8 ? (1 - progress) / 0.2 : 1;
    kit.shell(body, [radius * 1.1, height * 0.56, radius * 1.1], [90, 150, 226], [24, 70, 170], 0.55 * fade * grow, {
      add: false,
      erode: 0.48,
      scroll: 0.05,
      hot: 0,
      seed: (seed % 7) * 0.1,
    });
    for (let i = 0; i < 6; i++) {
      const angle = i * 1.047 + seed * 0.7,
        rise = (0.25 + 0.6 * kit.rnd(seed, i + 20)) * height,
        spikeDir = vec3(Math.cos(angle), 0.45 + 0.4 * kit.rnd(seed, i + 30), Math.sin(angle)).normalize(),
        base = vec3(feet.x + Math.cos(angle) * radius * 0.7, feet.y + rise, feet.z + Math.sin(angle) * radius * 0.7),
        length = radius * (0.6 + 0.5 * kit.rnd(seed, i + 40)) * scale * easeOut((age - i * 0.7) / 6);
      length > 0.5 &&
        kit.spire(base, spikeDir, length * 0.28, length, ICE_CRUST[0], ICE_CRUST[1], 0.95 * fade, {
          seed: i * 0.21,
        });
    }
    (age % 7 === 0 &&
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
      ),
      kit.pool(vec3(feet.x, 0.7, feet.z), radius * (1.3 + 0.7 * grow), SNOW[0], SNOW[1], 0.6 * fade, {
        erode: 0.42,
      }));
  }),
    after(kit, life - 6, () => {
      const body = kit.body(target);
      (kit.shards(body, kit.lite ? 5 : 10, 3.4, ICE_COLORS, 26, {
        size: 2.6 * scale,
        add: true,
      }),
        kit.billow(body, 3, 6, SNOW[0], SNOW[1], 26, 8, 0.3, 0.5));
    }));
}
/**
 * Drain from target to user: over 40 frames count orbs (9) leave the target's body one after another and arc to the user's body with
 * trails, turning from colors (its [1] and [0]) to the drain green. 20 frames on, for 32 frames, a green wave spreads at the user's feet
 * with green dots rising around it and a light.
 */
function drainOrbs(kit, user, target, colors = DRAIN_COLORS, count = 9) {
  (kit.spawn(40, (progress, age, seed) => {
    const userBody = kit.body(user),
      targetBody = kit.body(target);
    for (let i = 0; i < count; i++) {
      const travel = clamp01(progress * 1.6 - i * 0.07);
      if (travel <= 0 || travel >= 1) continue;
      const pos = targetBody.clone().lerp(userBody, ease(travel)),
        colorA = mixColor(colors[1], DRAIN_COLORS[1], travel),
        colorB = mixColor(colors[0], DRAIN_COLORS[0], travel);
      ((pos.y += Math.sin(travel * PI) * (14 + 4 * i)),
        (pos.x += kit.srnd(seed, i) * 10 * Math.sin(travel * PI)),
        (pos.z += kit.srnd(seed, i + 30) * 10 * Math.sin(travel * PI)),
        kit.orb(pos, 2.8, colorA, colorB, 0.75, {
          scroll: 2,
          hot: 0.15,
        }),
        kit.bloom(pos, 5, colorB, 0.14),
        kit.trail(`bL${seed}_${i}`, pos, 2.2, colorA, colorB, 10));
    }
  }),
    after(kit, 20, () =>
      kit.spawn(32, (progress, age) => {
        const body = kit.body(user),
          height = kit.H(user),
          radius = user.radius || 12,
          feet = kit.feet(user).setY(0.8);
        kit.wave(feet, radius * (1 + 1.2 * easeOut(progress)), DRAIN_COLORS[1], DRAIN_COLORS[0], 0.75 * (1 - progress), {
          erode: progress * 0.5,
        });
        for (let i = 0; i < 6; i++) {
          const angle = i * 1.047 + age * 0.08,
            rise = height * (0.1 + 1.1 * ((progress * 1.5 + i * 0.17) % 1));
          kit.part(
            'dot',
            vec3(body.x + Math.cos(angle) * radius, feet.y + rise, body.z + Math.sin(angle) * radius),
            1.7,
            DRAIN_COLORS[1],
            DRAIN_COLORS[0],
            1 - progress,
            {
              add: true,
            },
          );
        }
        kit.light(body, DRAIN_COLORS[1], 0.5 * (1 - progress), 70);
      }),
    ));
}
/**
 * One frame of an upright dark portal at pos, its face square to facing (taken flat on the ground), halfWidth and halfHeight each way: a
 * dark oval (palette's dark to near black) inside a glowing ring and a fainter, wider ring scrolling the other way, and a bloom. seed
 * varies the oval's texture. Nothing under alpha 0.02 or half width 0.3.
 */
function drawPortal(kit, pos, facing, halfWidth, halfHeight, palette, alpha, seed = 0) {
  if (alpha < 0.02 || halfWidth < 0.3) return;
  const flatDir = facing.clone().setY(0).normalize(),
    quat = basisQuat(Y_AXIS, flatDir);
  (kit.shape('disc', pos, [halfHeight, 1, halfWidth], quat, palette[3], DARK_SMOKE[1], 0.95 * alpha, {
    add: false,
    mode: 0,
    ...FULL_SWEEP,
    scroll: 0.6,
    tileU: 1,
    tileV: 1,
    seed: seed % 1,
    hot: 0,
    erode: 0.08,
  }),
    kit.shape('ring', pos, [halfHeight * 1.08, 1, halfWidth * 1.15], quat, palette[1], palette[0], 0.85 * alpha, {
      add: true,
      mode: 0,
      ...FULL_SWEEP,
      scroll: 2,
      tileU: 1,
      tileV: 1,
      seed: 0,
      hot: 0.3,
      erode: 0.1,
    }),
    kit.shape('ring', pos, [halfHeight * 1.3, 1, halfWidth * 1.5], quat, palette[0], palette[3], 0.4 * alpha, {
      add: true,
      mode: 0,
      ...FULL_SWEEP,
      scroll: -1.5,
      tileU: 1,
      tileV: 1,
      seed: 0.4,
      hot: 0,
      erode: 0.35,
    }),
    kit.bloom(pos, halfHeight * 0.9, palette[0], 0.12 * alpha));
}
// One frame of a shadow pool of radius on the ground at pos: a dark pool with a wavering glowing rim and four wisps rising out of it; with
// eyes, two glowing eyes in it that blink every 40 frames. Nothing under alpha 0.02.
function drawShadowPool(kit, pos, radius, palette, alpha, frame, eyes = false) {
  if (alpha < 0.02) return;
  const centre = vec3(pos.x, 0.8, pos.z);
  (kit.pool(centre, radius, palette[3], DARK_SMOKE[1], 0.85 * alpha, {
    erode: 0.18,
    scroll: 0.4,
  }),
    kit.wave(vec3(pos.x, 0.9, pos.z), radius * (1.05 + 0.08 * Math.sin(frame * 0.3)), palette[1], palette[0], 0.6 * alpha, {
      erode: 0.25,
      hot: 0.2,
    }));
  for (let i = 0; i < 4; i++) {
    const rise = (frame * 0.04 + i / 4) % 1,
      angle = i * 1.9 + frame * 0.03;
    kit.part(
      'wisp',
      vec3(pos.x + Math.cos(angle) * radius * 0.6, 2 + rise * 22, pos.z + Math.sin(angle) * radius * 0.6),
      6,
      palette[0],
      palette[3],
      0.45 * alpha * (1 - rise),
      {
        add: true,
        rot: PI / 2,
      },
    );
  }
  if (eyes) {
    const blink = frame % 40 < 3 ? 0.15 : 1;
    for (const side of [-1, 1])
      kit.part('dot', vec3(pos.x + side * radius * 0.28, 3, pos.z), 2.2, [255, 230, 140], [255, 90, 60], alpha * blink, {
        add: true,
        h: 4.4 * blink,
      });
  }
}
/**
 * Shadow Sneak's hit, for life frames (36): a shadow pool spreads under the target and seven dark spikes, each with a faint glowing cone,
 * rise around it leaning in. They grow in 5 frames and sink back over the last 40%; all of it fades over the last 20%. scale sizes the
 * spikes; seed places them.
 */
function shadowSpikes(kit, target, palette, scale, seed, life = 36) {
  kit.spawn(life, (progress, age) => {
    const feet = kit.feet(target),
      radius = target.radius || 12,
      height = kit.H(target),
      grow = easeOut(age / 5) * (progress > 0.6 ? 1 - ease((progress - 0.6) / 0.4) : 1),
      fade = progress > 0.8 ? (1 - progress) / 0.2 : 1;
    drawShadowPool(kit, feet, radius * 1.9 * easeOut(progress * 4), palette, fade, kit.frame);
    for (let i = 0; i < 7; i++) {
      const angle = i * 0.898 + kit.rnd(seed, i) * 0.4,
        spikeDir = vec3(-Math.cos(angle) * 0.4, 1, -Math.sin(angle) * 0.4).normalize(),
        length = height * (0.95 + 0.6 * kit.rnd(seed, i + 9)) * grow * Math.sqrt(scale);
      if (length < 1) continue;
      const base = vec3(feet.x + Math.cos(angle) * radius * 1.3, -0.5, feet.z + Math.sin(angle) * radius * 1.3);
      (kit.spire(base, spikeDir, length * 0.24, length, mixColor(palette[0], palette[3], 0.4), DARK_SMOKE[1], fade, {
        seed: i * 0.3,
      }),
        kit.cone(base, spikeDir, length * 0.3, length * 1.05, palette[0], palette[3], 0.12 * fade, {
          scroll: 3,
          erode: 0.5,
          hot: 0,
        }));
    }
  });
}
// While the user runs (motion.run): a dark pool under it, a ground trail and, every other frame, a puff of dark smoke; size scales them.
function shadowDashTrail(use, kit, palette, motion, size = 1) {
  if (!motion.run) return;
  const user = use.f,
    ground = vec3(user.x, 0.8, user.y),
    radius = (user.radius || 12) * size;
  (kit.pool(ground, radius * 1.2, palette[3], DARK_SMOKE[1], 0.6, {
    erode: 0.25,
  }),
    kit.trail('bG' + use.id, vec3(user.x, 1.2, user.y), radius * 0.6, palette[1], palette[0], 18),
    kit.frame % 2 === 0 && kit.billow(vec3(user.x, 3, user.y), 1, radius * 0.5, DARK_SMOKE[0], DARK_SMOKE[1], 22, radius * 0.5, 0.3, 0.6));
}
/**
 * Phantom Force: the user vanishes and strikes from the shadows (away keeps the def running while the user is hidden; track fills
 * use.blobs). Each frame while live, up to two tall 2D visuals of the move (taller than 20 and than 1.2 × their width) get a dark portal
 * at their place. Before the user vanishes and before the first hit, a shadow pool grows at its feet and ghost bits cover its body, and if
 * no 2D visual made a portal, a portal opens behind it. When it vanishes: dark smoke and a portal closing at its body over 16 frames; while
 * it is away, its shadow pool with two eyes slides over 26 frames from where it stood to the target and circles it. When it is back: a
 * shadow puff. Each hit: a portal opens and closes behind the target over 22 frames, and two claw swipes 4 frames apart (the second
 * mirrored and bigger) are fitted to the user's claws at the target's body; then a dark hitBurst, a ghost splash and a shadow puff behind
 * the target, and 4 frames later a stronger dark hitBurst. A miss is missSlash.
 */
const PHANTOM_FORCE = {
  away: true,
  track: true,
  hideLights: () => true,
  hideParticles: isBigGlow,
  start(use) {
    use.data.s0 = use.t.status;
  },
  frame(use, kit) {
    const data = use.data,
      user = use.f,
      target = use.t,
      palette = GHOST_COLORS,
      frame = kit.frame,
      dir = aim(kit, use),
      radius = user.radius || 12,
      height = kit.H(user);
    if (!use.live) return;
    // Portals where the move's 2D visuals stand.
    let portals = 0;
    for (const blob of use.blobs) {
      if (blob.h < 20 || blob.h < blob.w * 1.2 || portals >= 2) continue;
      portals++;
      const pos = kit.lift(blob.cx, blob.cy);
      drawPortal(kit, pos, dir.clone().negate(), Math.max(4, blob.w * 0.42), blob.h * 0.48, palette, 1, frame * 0.02);
    }
    // Before vanishing.
    if (!use.away && !data.gone && !use.hits.length) {
      const grow = Math.min(1, use.age / 14);
      (drawShadowPool(kit, kit.feet(user), radius * (1 + 0.6 * grow), palette, grow, frame),
        portals ||
          drawPortal(
            kit,
            kit.body(user).addScaledVector(dir, -radius * 1.1),
            dir.clone().negate(),
            height * 0.25 * grow,
            height * 0.55 * grow,
            palette,
            grow,
            frame * 0.02,
          ),
        drawElementBits(kit, 'ghost', kit.body(user), radius * 0.8, palette, frame, grow));
    }
    // The frame it vanishes: note when and where its feet were.
    if (use.away && !data.gone) {
      ((data.gone = frame), (data.g0 = kit.feet(user)));
      const body = kit.body(user);
      (kit.billow(body, 6, 7, DARK_SMOKE[0], DARK_SMOKE[1], 34, 10, 0.4, 0.8),
        kit.spawn(16, (progress) =>
          drawPortal(
            kit,
            body,
            dir.clone().negate(),
            height * 0.25 * (1 - progress),
            height * 0.55 * (1 - progress * 0.5),
            palette,
            1 - progress,
            frame * 0.02,
          ),
        ));
    }
    // While away: the shadow with eyes slides to the target and circles it.
    if (use.away) {
      const since = frame - data.gone,
        travel = easeOut(since / 26),
        angle = since * 0.14,
        circleRadius = (target.radius || 12) * 1.5,
        targetFeet = kit.feet(target),
        pos = data.g0
          .clone()
          .lerp(
            vec3(targetFeet.x + Math.cos(angle) * circleRadius * travel, 0, targetFeet.z + Math.sin(angle) * circleRadius * travel),
            travel,
          );
      (drawShadowPool(kit, pos, radius * 0.9, palette, Math.min(1, since / 6), frame, true),
        kit.trail('bPF' + use.id, pos.clone().setY(1.5), radius * 0.5, palette[1], palette[0], 16));
    }
    // Back again.
    if (!use.away && data.gone && !data.out) {
      data.out = frame;
      const body = kit.body(user);
      shadowPoof(kit, body, userSizeOf(kit, user), palette);
    }
  },
  hit(use, kit, hit) {
    const palette = GHOST_COLORS,
      user = use.f,
      target = hit.t,
      dir = aim(kit, {
        f: user,
        t: target,
      }),
      scale = sizeOf(kit, target) * 1.3,
      height = kit.H(target),
      body = kit.body(target),
      // faceQuat is not read.
      faceQuat = show(dir),
      feet = kit.feet(target).setY(0.7),
      seed = use.seed + hit.n * 131,
      portalPos = body.clone().addScaledVector(dir, (target.radius || 12) * 1.4);
    kit.spawn(22, (progress) =>
      drawPortal(
        kit,
        portalPos,
        dir.clone().negate(),
        height * 0.3 * Math.sin(Math.min(1, progress * 1.2) * PI),
        height * 0.7,
        palette,
        1 - progress * progress,
        kit.frame * 0.02,
      ),
    );
    for (let i = 0; i < 2; i++)
      after(kit, i * 4, () => {
        const anchor = limbAnchor(kit, user, 'claw', i),
          fit = fitSwing(kit, body, dir, limbPoint(kit, user, anchor), height * 0.95 * (i ? 1.1 : 1), i === 1, {
            ra: i ? 0.3 : 0,
          });
        (limbFlash(kit, user, anchor, palette, 5),
          slashArc(kit, fit.c, fit.q, fit.R, palette, {
            life: 22,
            speed: 5,
            body: bodyColorsOf(palette),
            // slashArc does not read edge.
            edge: 1.3 * Math.sqrt(scale),
            sparks: 2,
            hang: 0.35,
            seed: i * 0.4,
            lead: () => limbPoint(kit, user, anchor),
          }));
      });
    (after(kit, 2, () => {
      (hitBurst(kit, body, palette, scale, dir, {
        h: hit,
        user: user,
        dark: true,
      }),
        elementSplash(kit, 'ghost', palette, body, feet, scale, dir, target, seed),
        shadowPoof(kit, portalPos, scale, palette));
    }),
      after(kit, 6, () =>
        hitBurst(kit, body, palette, scale * 1.2, dir, {
          w: Math.min(1, kit.weight(hit) + 0.3),
          dark: true,
          smoke: false,
          cam: 0.3 + 0.45 * kit.weight(hit),
        }),
      ));
  },
  miss(use, kit, hit) {
    missSlash(use, kit, hit, {}, GHOST_COLORS);
  },
};
// One heart at pos, size about its radius: an additive glow heart a quarter bigger behind a heart in palette's light and dark. Nothing
// under alpha 0.02 or size 0.3.
function drawHeart(kit, pos, size, palette, alpha, rotation = 0) {
  alpha < 0.02 ||
    size < 0.3 ||
    (kit.part('heart', pos, size * 1.25, palette[0], palette[0], 0.5 * alpha, {
      add: true,
      rot: rotation,
    }),
    kit.part('heart', pos, size, palette[1], palette[3], alpha, {
      rot: rotation,
    }));
}
/**
 * Draining Kiss's drain: over 46 frames count hearts (7) leave the target one after another and arc to the user with trails, turning from
 * palette to the drain green and fading as they arrive. 22 frames on, for 36 frames, a green rim on the user, a green wave at its feet and
 * five green hearts rising around it.
 */
function heartDrain(kit, user, target, palette, count = 7) {
  (kit.spawn(46, (progress, age, seed) => {
    const userBody = kit.body(user),
      targetBody = kit.body(target);
    for (let i = 0; i < count; i++) {
      const travel = clamp01(progress * 1.5 - i * 0.07);
      if (travel <= 0 || travel >= 1) continue;
      const pos = targetBody.clone().lerp(userBody, ease(travel)),
        colors = [
          mixColor(palette[0], DRAIN_COLORS[3], travel),
          mixColor(palette[0], DRAIN_COLORS[0], travel),
          WHITE,
          mixColor(palette[3], DRAIN_COLORS[3], travel),
        ];
      ((pos.y += Math.sin(travel * PI) * (16 + 4 * i)),
        (pos.x += kit.srnd(seed, i) * 12 * Math.sin(travel * PI)),
        (pos.z += kit.srnd(seed, i + 30) * 12 * Math.sin(travel * PI)),
        drawHeart(kit, pos, 4.2 * (1 - 0.3 * travel), colors, Math.min(1, (1 - travel) * 5), Math.sin(age * 0.2 + i) * 0.3),
        kit.trail(`bH${seed}_${i}`, pos, 1.8, colors[1], colors[0], 10));
    }
  }),
    after(kit, 22, () =>
      kit.spawn(36, (progress, age) => {
        const body = kit.body(user),
          height = kit.H(user),
          radius = user.radius || 12,
          feet = kit.feet(user).setY(0.8);
        (kit.rim(user, DRAIN_COLORS, 0.7 * (1 - progress)),
          kit.wave(feet, radius * (1 + 1.3 * easeOut(progress)), DRAIN_COLORS[1], DRAIN_COLORS[0], 0.7 * (1 - progress), {
            erode: progress * 0.5,
          }));
        for (let i = 0; i < 5; i++) {
          const angle = i * 1.257 + age * 0.08,
            rise = height * (0.1 + 1.1 * ((progress * 1.5 + i * 0.2) % 1));
          drawHeart(
            kit,
            vec3(body.x + Math.cos(angle) * radius, feet.y + rise, body.z + Math.sin(angle) * radius),
            2.6,
            DRAIN_COLORS,
            1 - progress,
            0,
          );
        }
      }),
    ));
}
/**
 * Draining Kiss (track is set, but blobs are not read). Before the first hit: a pulsing heart at the user's mouth and five hearts floating
 * one after another from the mouth to the target, with trails. A hit: a big heart in front of the target swells in 5 frames, settles a
 * little and fades over the last 30% of 26 frames; a hitBurst (no smoke), a ring toward the camera, after 18 frames ten hearts bursting out
 * and falling, a pink glow pool at its feet, and after 10 frames hearts drained back to the user (heartDrain). A miss, once: a heart rises
 * and fades beside the target with a pink puff.
 */
const DRAINING_KISS = {
    track: true,
    hideLights: () => true,
    hideParticles: isBigGlow,
    frame(use, kit) {
      if (!use.live || use.hits.length) return;
      const palette = KISS_COLORS,
        user = use.f,
        target = use.t,
        frame = kit.frame,
        dir = aim(kit, use),
        mouth = kit.mouth(user).addScaledVector(dir, 2),
        targetBody = kit.body(target),
        grow = Math.min(1, use.age / 6),
        size = Math.max(5, kit.H(user) * 0.16);
      (drawHeart(kit, mouth.clone().add(vec3(0, 3, 0)), size * (1 + 0.12 * Math.sin(frame * 0.5)), palette, grow),
        kit.bloom(mouth, size * 2, palette[0], 0.16 * grow),
        kit.light(mouth, palette[1], 0.5 * grow, 60));
      for (let i = 0; i < 5; i++) {
        const share = (use.age * 0.03 + i / 5) % 1;
        if (share * 32 > use.age) continue;
        const pos = mouth.clone().lerp(targetBody, share);
        ((pos.y += Math.sin(share * PI) * 16 + Math.sin(frame * 0.2 + i) * 3),
          drawHeart(kit, pos, 3.2 + 2.6 * share, palette, grow * Math.min(1, 4 * (1 - share)), Math.sin(frame * 0.15 + i) * 0.4),
          kit.trail(`bDK${use.id}_${i}`, pos, 1.4, palette[1], palette[0], 8));
      }
    },
    hit(use, kit, hit) {
      const palette = KISS_COLORS,
        user = use.f,
        target = hit.t,
        dir = aim(kit, {
          f: user,
          t: target,
        }),
        scale = sizeOf(kit, target),
        // contact is not read.
        contact = near(kit, user, target, dir),
        body = kit.body(target),
        height = kit.H(target),
        towardCam = kit.toCam(body),
        heartPos = body.clone().addScaledVector(towardCam, (target.radius || 12) * 0.9),
        weight = kit.weight(hit);
      (kit.spawn(26, (progress, age) => {
        const swell = age < 5 ? easeOut(age / 5) * 1.25 : 1.25 - 0.15 * easeOut((age - 5) / 6),
          fade = progress > 0.7 ? 1 - (progress - 0.7) / 0.3 : 1;
        (drawHeart(kit, heartPos, height * 0.42 * swell, palette, fade, Math.sin(age * 0.3) * 0.08),
          kit.light(heartPos, palette[1], 0.7 * fade, 90));
      }),
        hitBurst(kit, heartPos, palette, scale * 0.9, dir, {
          h: hit,
          user: user,
          smoke: false,
          cam: 0.12 + 0.3 * weight,
        }),
        kit.spawn(14, (progress) =>
          kit.hoop(
            heartPos,
            towardCam,
            height * (0.4 + 0.9 * easeOut(progress)),
            height * 0.05 * (1 - progress) + 0.6,
            palette[1],
            palette[0],
            0.85 * (1 - progress) ** 1.3,
            {
              hot: 0.3,
              scroll: 2,
              erode: progress * 0.4,
            },
          ),
        ),
        after(kit, 18, () =>
          kit.spawn(34, (progress, age, seed) => {
            for (let i = 0; i < 10; i++) {
              const angle = i * 0.628 + kit.rnd(seed, i) * 0.4,
                distance = (8 + 34 * easeOut(progress)) * scale;
              drawHeart(
                kit,
                vec3(
                  heartPos.x + Math.cos(angle) * distance,
                  heartPos.y + Math.sin(angle * 1.7 + i) * distance * 0.5 + 12 * easeOut(progress) - 0.02 * age * age,
                  heartPos.z + Math.sin(angle) * distance,
                ),
                3.4 * scale * (1 - progress * 0.4),
                palette,
                1 - progress * progress,
                age * 0.1 + i,
              );
            }
          }),
        ),
        kit.spawn(44, (progress) =>
          kit.pool(kit.feet(target).setY(0.7), (target.radius || 12) * 1.6, palette[0], palette[3], 0.4 * (1 - progress), {
            add: true,
            erode: 0.3 + 0.4 * progress,
          }),
        ),
        after(kit, 10, () => heartDrain(kit, user, target, palette, 7)));
    },
    miss(use, kit, hit) {
      const data = use.data;
      if (data.missShown) return;
      data.missShown = true;
      const target = hit?.t || use.t,
        pos = kit.body(target).addScaledVector(perp(aim(kit, use)), (target.radius || 12) * 1.6 + 6);
      (kit.spawn(22, (progress) =>
        drawHeart(kit, pos.clone().add(vec3(0, 8 * progress, 0)), 7 * (1 - progress * 0.5), KISS_COLORS, 1 - progress, 0),
      ),
        kit.billow(pos, 3, 4, [255, 210, 230], [180, 120, 150], 26, 6, 0.3, 0.5));
    },
  },
  /**
   * Play Rough. Before the first hit: two pink claws held at the user's limb (drawClawWindup). A hit: a pink fight cloud of puffs swirls
   * around the target for 44 frames; four slashes at random points and rolls around its body, 4 frames apart from frame 2, each with a
   * quietHit and a small camera shake; stars circle and bob over the cloud; and 3 frames on, a hitBurst and a burst of pink dust. A new
   * status is shown; a miss is missSlash.
   */
  PLAY_ROUGH = {
    hideLights: () => true,
    hideParticles: isBigGlow,
    start(use) {
      use.data.s0 = use.t.status;
    },
    frame(use, kit) {
      const motion = userMotion(use, kit);
      drawClawWindup(use, kit, {}, PINK_COLORS, 'fairy', motion, 2);
    },
    hit(use, kit, hit) {
      const palette = paletteOf('fairy'),
        user = use.f,
        target = hit.t,
        dir = aim(kit, {
          f: user,
          t: target,
        }),
        scale = sizeOf(kit, target) * 1.15,
        body = kit.body(target),
        radius = target.radius || 12,
        height = kit.H(target),
        seed = use.seed + hit.n * 131,
        faceQuat = show(dir),
        feet = kit.feet(target);
      kit.spawn(44, (progress, age, spawnSeed) => {
        const fade = progress < 0.15 ? progress / 0.15 : progress > 0.7 ? (1 - progress) / 0.3 : 1,
          count = kit.lite ? 8 : 13;
        for (let i = 0; i < count; i++) {
          const angle = (i * TAU) / count + age * 0.11 * (i % 2 ? 1 : -1),
            distance = radius * (0.8 + 0.6 * kit.rnd(spawnSeed, i)),
            y = height * (0.15 + 0.75 * kit.rnd(spawnSeed, i + 9)) + Math.sin(age * 0.25 + i) * 4;
          kit.puff(
            vec3(feet.x + Math.cos(angle) * distance, y, feet.z + Math.sin(angle) * distance),
            (11 + 7 * kit.rnd(spawnSeed, i + 20)) * scale * (0.85 + 0.3 * progress) * (1 + 0.12 * Math.sin(age * 0.5 + i)),
            i % 3 ? CLOUD[0] : [236, 170, 206],
            CLOUD[1],
            0.95 * fade,
            0.1 + 0.45 * progress,
            angle,
          );
        }
      });
      for (let i = 0; i < 4; i++)
        after(kit, 2 + i * 4, () => {
          const angle = kit.rnd(seed, i) * TAU,
            pos = body
              .clone()
              .add(vec3(Math.cos(angle) * radius * 0.9, kit.srnd(seed, i + 5) * height * 0.3, Math.sin(angle) * radius * 0.9));
          (slashArc(kit, pos, rollArc(faceQuat, kit.rnd(seed, i + 9) * TAU, i % 2 === 1), height * 0.62, palette, {
            life: 14,
            speed: 5,
            sparks: 2,
            seed: i * 0.3,
            lite: true,
            trail: 0.08,
          }),
            quietHit(kit, pos, hitColorsOf(palette), scale, dir),
            kit.cam(0.12));
        });
      (kit.spawn(40, (progress, age, spawnSeed) => {
        for (let i = 0; i < 7; i++) {
          const angle = i * 0.9 + kit.rnd(spawnSeed, i),
            distance = radius * (1.1 + 0.9 * easeOut(progress)),
            y = height * (0.6 + 0.6 * kit.rnd(spawnSeed, i + 4)) + 10 * Math.sin(progress * PI);
          kit.part(
            'star',
            vec3(feet.x + Math.cos(angle + age * 0.05) * distance, y, feet.z + Math.sin(angle + age * 0.05) * distance),
            3.6 * scale * (1 - progress * 0.3),
            palette[2],
            palette[0],
            1 - progress * progress,
            {
              add: true,
              rot: age * 0.25 + i,
            },
          );
        }
      }),
        after(kit, 3, () => {
          (hitBurst(kit, near(kit, user, target, dir), palette, scale, dir, {
            h: hit,
            user: user,
            cam: 0.15 + 0.35 * kit.weight(hit),
          }),
            kit.billow(vec3(feet.x, 3, feet.z), 6, 7 * scale, CLOUD[0], CLOUD[1], 44, radius * 1.3, 0.35, 0.8));
        }),
        showNewStatus(use, kit, target));
    },
    miss(use, kit, hit) {
      missSlash(use, kit, hit, {}, paletteOf('fairy'));
    },
  };
// One frame of a vine from from to to: seven solid green segments, thinner toward the end, arching up by lift in the middle and waving
// along side; a leaf on every other segment (phase turns them). Returns the end point.
function drawVine(kit, from, to, lift, side, thickness, alpha, phase) {
  const points = [];
  for (let i = 0; i <= 7; i++) {
    const share = i / 7,
      point = from.clone().lerp(to, share);
    ((point.y += Math.sin(share * PI) * lift), point.addScaledVector(side, Math.sin(share * PI * 2) * lift * 0.15), points.push(point));
  }
  for (let i = 0; i < 7; i++)
    (solidTube(
      kit,
      points[i],
      points[i + 1],
      thickness * (1 - i * 0.09),
      [
        [90, 170, 60],
        [30, 80, 24],
      ],
      alpha,
    ),
      i % 2 === 1 &&
        kit.part('leaf', points[i], 3.2, LEAF[0], LEAF[1], alpha, {
          add: false,
          rot: i + phase * 3,
        }));
  return points[7];
}
/**
 * Vine Whip. In the 2.5D view the vines are those of the 2D view, which curl, lash and draw back as thick as fits the user. In 3D: before the
 * first hit a short vine curls up and forward from the user's chest, swaying. A hit: two vines from either side of the chest (the second
 * arching lower) lash down from above onto the contact over 4 frames and fade after 60% of 18 frames, trails at their tips; they swap sides
 * every hit. In both, 3 frames after a hit: a slash arc at the contact (mirrored on odd hits) with gouges, a ring sprite, a hitBurst
 * and a wood splash. A miss is missSlash.
 */
const VINE_WHIP = {
    hideLights: () => true,
    hideParticles: isBigGlow,
    keep: (visual, use) => use?.isFlat && !visual.life, // (what lives for a set time is a crack or leaves of the 2D view)
    frame(use, kit) {
      use.isFlat = kit.cards;
      if (use.isFlat || !use.live || use.hits.length) return;
      const user = use.f,
        dir = aim(kit, use),
        side = perp(dir),
        chest = kit.chest(user),
        grow = Math.min(1, use.age / 8),
        sway = Math.sin(use.age * 0.25);
      drawVine(
        kit,
        chest,
        chest
          .clone()
          .addScaledVector(dir, 14)
          .addScaledVector(side, 10 * sway)
          .add(vec3(0, 14, 0)),
        6,
        side,
        1.6,
        grow,
        0,
      );
    },
    hit(use, kit, hit) {
      const palette = GRASS_COLORS,
        user = use.f,
        target = hit.t,
        dir = aim(kit, {
          f: user,
          t: target,
        }),
        side = perp(dir).multiplyScalar(hit.n % 2 ? -1 : 1),
        scale = sizeOf(kit, target),
        contact = near(kit, user, target, dir),
        height = kit.H(target),
        radius = user.radius || 12;
      (kit.cards || kit.spawn(18, (progress, age) => {
        const lash = easeOut(Math.min(1, age / 4)),
          fade = progress > 0.6 ? 1 - (progress - 0.6) / 0.4 : 1;
        for (const sign of [1, -1]) {
          const from = kit.chest(user).addScaledVector(side, sign * radius * 0.35),
            to = contact
              .clone()
              .addScaledVector(side, sign * radius * 0.25)
              .add(vec3(0, height * 0.6 * (1 - lash), 0)),
            tip = drawVine(
              kit,
              from,
              to,
              height * 0.6 * (1 - lash * 0.6) * (sign > 0 ? 1 : 0.8),
              side,
              4 * Math.sqrt(scale),
              fade,
              progress,
            );
          kit.trail('bV' + use.id + '_' + hit.n + sign, tip, 3, palette[1], palette[0], 10);
        }
      }),
        after(kit, 3, () => {
          (slashArc(kit, contact, rollArc(show(dir), PI + 0.15, hit.n % 2 === 1), height * 0.85, palette, {
            life: 18,
            speed: 5,
            sparks: 3,
            gouge: 30,
          }),
            kit.spawn(10, (progress) =>
              kit.part('ring', contact, (6 + 18 * easeOut(progress)) * scale, palette[2], palette[0], (1 - progress) ** 1.3, {
                add: true,
              }),
            ),
            hitBurst(kit, contact, palette, scale * 0.9, dir, {
              h: hit,
              user: user,
              cam: 0.12 + 0.3 * kit.weight(hit),
            }),
            elementSplash(kit, 'wood', palette, contact, kit.feet(target).setY(0.7), scale, dir, target, use.seed));
        }));
    },
    miss(use, kit, hit) {
      missSlash(use, kit, hit, {}, GRASS_COLORS);
    },
  },
  // Module state: Fury Cutter's combo for each user fighter, kept between uses of the move: n (1–3, one more for each hit) and fr (the
  // frame of the last hit). It counts only within 500 frames of that hit; a miss clears it.
  furyCutterCombos = new WeakMap(),
  // Fury Cutter's slice def (no held claw); FURY_CUTTER replaces its frame, hit and miss. Its frame still runs but draws nothing (noClaw,
  // no blink or wind).
  FURY_CUTTER_BASE = slice({
    colors: BUG_COLORS,
    el: 'bug',
    size: 0.9,
    noClaw: true,
    glow: 1.1,
  }),
  /**
   * Fury Cutter: grows with each hit in a row, also across uses (furyCutterCombos). While live and not away: two scythe arcs at the user's
   * blade limbs, bigger and hotter with the combo. A hit raises the combo (up to 3) and plays that many cuts 2 frames apart (stacked up and
   * down, alternately mirrored, fitted to the user's blades); then a hitBurst (more camera shake with the combo), a bug splash and, for 28
   * frames, that many glowing tally marks over the target's head (the newest one hottest). A miss clears the combo.
   */
  FURY_CUTTER = {
    ...FURY_CUTTER_BASE,
    frame(use, kit) {
      if ((FURY_CUTTER_BASE.frame(use, kit), !use.live || use.away)) return;
      const user = use.f,
        frame = kit.frame,
        dir = aim(kit, use),
        // side and radius are not read.
        side = perp(dir),
        radius = user.radius || 12,
        entry = furyCutterCombos.get(user),
        combo = entry && frame - entry.fr < 500 && frame >= entry.fr ? entry.n : 0,
        palette = BUG_COLORS,
        grow = Math.min(1, use.age / 5);
      for (const sign of [-1, 1]) {
        const pos = limbPointFor(kit, user, 'blade', sign > 0 ? 0 : 1),
          quat = rollArc(show(dir), 2.4 + 0.15 * Math.sin(frame * 0.5), sign > 0),
          size = (8 + 3 * combo) * userSizeOf(kit, user);
        kit.slash(pos, quat, size, palette[1], palette[0], 0.8 * grow, {
          head: 0.9,
          tail: 0.1,
          hot: 0.2 + 0.1 * combo,
          scroll: 3,
        });
      }
    },
    miss(use, kit, hit) {
      (furyCutterCombos.delete(use.f), FURY_CUTTER_BASE.miss(use, kit, hit));
    },
    hit(use, kit, hit) {
      const user = use.f,
        target = hit.t,
        frame = kit.frame,
        entry = furyCutterCombos.get(user),
        combo = entry && frame - entry.fr < 500 && frame >= entry.fr ? Math.min(3, entry.n + 1) : 1;
      furyCutterCombos.set(user, {
        n: combo,
        fr: frame,
      });
      const palette = BUG_COLORS,
        dir = aim(kit, {
          f: user,
          t: target,
        }),
        scale = sizeOf(kit, target) * (0.8 + 0.2 * combo),
        contact = near(kit, user, target, dir),
        height = kit.H(target),
        faceQuat = show(dir);
      for (let i = 0; i < combo; i++)
        after(kit, i * 2, () => {
          const anchor = limbAnchor(kit, user, 'blade', hit.n + i),
            fit = fitSwing(
              kit,
              contact.clone().add(vec3(0, (i - (combo - 1) / 2) * height * 0.18, 0)),
              dir,
              limbPoint(kit, user, anchor),
              height * (0.74 + 0.12 * combo),
              (hit.n + i) % 2 === 1,
              {
                ra: (i - (combo - 1) / 2) * 0.35,
              },
            );
          (limbFlash(kit, user, anchor, palette, 4 + combo),
            slashArc(kit, fit.c, fit.q, fit.R, palette, {
              life: 18,
              speed: 5,
              body: bodyColorsOf(palette),
              // slashArc does not read edge.
              edge: 1 * Math.sqrt(scale),
              sparks: 2,
              seed: i * 0.3,
              lead: () => limbPoint(kit, user, anchor),
            }));
        });
      after(kit, 2, () => {
        (hitBurst(kit, contact, palette, scale, dir, {
          h: hit,
          user: user,
          cam: 0.1 + 0.1 * combo + 0.3 * kit.weight(hit),
        }),
          elementSplash(kit, 'bug', palette, contact, kit.feet(target).setY(0.7), scale * 0.8, dir, target, use.seed));
      });
      const tallyPos = kit.feet(target).add(vec3(0, height + 14, 0)),
        across = X_AXIS.clone().applyQuaternion(faceQuat);
      kit.spawn(28, (progress) => {
        const fade = progress > 0.7 ? 1 - (progress - 0.7) / 0.3 : 1,
          grow = easeOut(progress * 4);
        for (let i = 0; i < combo; i++) {
          const pos = tallyPos
            .clone()
            .addScaledVector(across, (i - (combo - 1) / 2) * 7)
            .add(vec3(0, 5 * progress, 0));
          kit.part('soft', pos, 1, i === combo - 1 ? palette[2] : palette[1], palette[0], fade, {
            add: true,
            w: 3.4 * grow,
            h: 12 * grow,
          });
        }
      });
    },
  },
  // Whether another fighter hit the user within the last 120 ticks of the 2D battle (kit.b.tick). The same as wasJustHit in custom/e.js.
  wasJustHit = (use, kit) => {
    const user = use.f;
    return !!user.lastHitBy && user.lastHitBy !== user && (kit.b?.tick ?? 0) - (user.lastHitAt ?? -1e9) < 120;
  },
  // Payback's revenge red.
  PAYBACK_COLORS = [
    [200, 40, 60],
    [255, 110, 120],
    [255, 220, 220],
    [90, 10, 20],
  ],
  // Payback's slice def: big and heavy; start notes whether the user was just hit (data.owed); its onHit adds two ground waves 4 frames
  // apart (dark, then main), dark smoke and rubble.
  PAYBACK_BASE = slice({
    colors: DARK_COLORS,
    el: 'dark',
    size: 1.4,
    heavy: true,
    start(use, kit) {
      use.data.owed = wasJustHit(use, kit);
    },
    onHit(use, kit, hit, palette, contact, dir, scale) {
      const feet = kit.feet(hit.t).setY(0.9),
        radius = hit.t.radius || 12;
      for (let i = 0; i < 2; i++)
        after(kit, i * 4, () =>
          kit.spawn(24, (progress) =>
            kit.wave(
              feet,
              radius * (0.8 + (2.4 + i) * easeOut(progress)) * scale,
              i ? palette[0] : DARK_SMOKE[0],
              i ? palette[3] : DARK_SMOKE[1],
              0.8 * (1 - progress) ** 1.3,
              {
                add: !!i,
                erode: 0.2 + 0.5 * progress,
                hot: 0,
              },
            ),
          ),
        );
      (kit.billow(vec3(feet.x, 3, feet.z), kit.lite ? 5 : 9, 7 * scale, DARK_SMOKE[0], DARK_SMOKE[1], 44, radius * 1.6, 0.25, 0.75, {
        curl: 0.6,
      }),
        kit.debris(vec3(feet.x, 3, feet.z), 6, 2.6, RUBBLE[0], RUBBLE[1], 34, {
          size: 1.8 * scale,
          up: 1.3,
        }));
    },
  }),
  /**
   * Payback. Frames and hits are those of its slice def. When the user was just hit (data.owed): before the first hit a red ring closes in
   * on its feet again and again and dark bits cover its body, and 5 frames after each hit a second, red claw swipe (mirrored, from the
   * other claw) brings a red hitBurst and two red rings pushing out along dir.
   */
  PAYBACK = {
    ...PAYBACK_BASE,
    frame(use, kit) {
      if ((PAYBACK_BASE.frame(use, kit), !use.live || use.hits.length || !use.data.owed)) return;
      const user = use.f,
        feet = kit.feet(user).setY(0.8),
        radius = user.radius || 12,
        cycle = (use.age * 0.09) % 1;
      (kit.wave(feet, radius * (2.6 - 1.6 * cycle), PAYBACK_COLORS[1], PAYBACK_COLORS[0], 0.7 * cycle, {
        erode: 0.2,
      }),
        drawElementBits(kit, 'dark', kit.body(user), radius, DARK_COLORS, kit.frame, 0.8));
    },
    hit(use, kit, hit) {
      if ((PAYBACK_BASE.hit(use, kit, hit), !use.data.owed)) return;
      const user = use.f,
        target = hit.t,
        dir = aim(kit, {
          f: user,
          t: target,
        }),
        scale = sizeOf(kit, target) * 1.3,
        contact = near(kit, user, target, dir),
        height = kit.H(target);
      after(kit, 5, () => {
        const anchor = limbAnchor(kit, user, 'claw', 1),
          fit = fitSwing(kit, contact, dir, limbPoint(kit, user, anchor), height * 1.05, true);
        (limbFlash(kit, user, anchor, PAYBACK_COLORS, 6),
          slashArc(kit, fit.c, fit.q, fit.R, PAYBACK_COLORS, {
            life: 22,
            speed: 5,
            body: bodyColorsOf(DARK_COLORS),
            // slashArc does not read edge.
            edge: 1.4,
            sparks: 3,
            lead: () => limbPoint(kit, user, anchor),
          }),
          after(kit, 2, () => {
            hitBurst(kit, contact, PAYBACK_COLORS, scale, dir, {
              w: Math.min(1, kit.weight(hit) + 0.3),
              user: user,
              cam: 0.35 + 0.4 * kit.weight(hit),
            });
            for (let i = 0; i < 2; i++)
              after(kit, i * 4, () =>
                kit.spawn(14, (progress) =>
                  kit.part(
                    'ring',
                    contact.clone().addScaledVector(dir, 6 + 8 * progress),
                    (10 + 26 * easeOut(progress)) * scale,
                    PAYBACK_COLORS[1],
                    PAYBACK_COLORS[0],
                    0.85 * (1 - progress) ** 1.3,
                    {
                      add: true,
                    },
                  ),
                ),
              );
          }));
      });
    },
  },
  // Knock Off: a big, heavy dark slash with a longer reach, rolled -π/2. On the first hit a gold chunk is knocked off the target: it flies
  // off over 44 frames, arcing up and bouncing on the ground, spinning and glinting, with a trail.
  KNOCK_OFF = slice({
    colors: DARK_COLORS,
    el: 'dark',
    size: 1.25,
    roll: -PI / 2,
    heavy: true,
    reach: 1.1,
    onHit(use, kit, hit, palette, contact, dir, scale) {
      const target = hit.t;
      if (hit.n > 0) return;
      const side = perp(dir),
        velocity = dir.clone().multiplyScalar(2.2).addScaledVector(side, 0.8),
        start = kit.body(target).add(vec3(0, kit.H(target) * 0.2, 0));
      kit.spawn(44, (progress, age) => {
        // A leftover: this comma expression is always 0, and nothing reads it.
        const alwaysZero = (age < 30, 0),
          pos = start.clone().addScaledVector(velocity, age * 1.1);
        ((pos.y = start.y + 3.4 * age - 0.18 * age * age), pos.y < 2 && (pos.y = 2 + Math.abs(Math.sin(age * 0.5)) * 2 * (1 - progress)));
        const fade = progress > 0.75 ? (1 - progress) / 0.25 : 1;
        (kit.rock(pos, 3 * scale, GOLD_COLORS[1], GOLD_COLORS[3], fade, {
          yaw: age * 0.4,
          pitch: age * 0.3,
        }),
          kit.flare(pos, 5 * scale, WHITE, GOLD_COLORS[0], 0.4 * fade * (age % 6 < 3 ? 1 : 0.3), age * 0.1),
          kit.trail('bK' + use.id, pos, 1.6, GOLD_COLORS[1], GOLD_COLORS[0], 10));
      });
    },
  }),
  // Spirit Break: deep pink (also its hit colours).
  SPIRIT_BREAK_COLORS = [
    [200, 60, 140],
    [255, 110, 186],
    [255, 190, 230],
    [120, 30, 90],
  ],
  // Spirit Break's slice def: one cut from the hand.
  SPIRIT_BREAK_BASE = slice({
    limb: 'hand',
    colors: SPIRIT_BREAK_COLORS,
    impC: SPIRIT_BREAK_COLORS,
    el: 'fairy',
    size: 1.45,
    glow: 0.8,
    cuts: [[0, 0, 1]],
  }),
  /**
   * Spirit Break. The first two hits are the slice hit. The third and later hits (or the one hit of a move whose move.hits is 1) are the
   * finisher: the hand flashes and a pink orb flies from it to the contact in 5 frames; then a hitBurst with a strong camera shake, a cone
   * of light behind the target with its point at the contact, a faint solid pink orb over the target, sixteen shards (mostly silver) flung
   * out and falling, two rings (silver, then pink) and a fairy splash.
   */
  SPIRIT_BREAK = {
    ...SPIRIT_BREAK_BASE,
    hit(use, kit, hit) {
      if (!(hit.n >= 2 || use.move?.hits === 1)) {
        SPIRIT_BREAK_BASE.hit(use, kit, hit);
        return;
      }
      const palette = PINK_COLORS,
        user = use.f,
        target = hit.t,
        dir = aim(kit, {
          f: user,
          t: target,
        }),
        scale = sizeOf(kit, target) * 1.3,
        contact = near(kit, user, target, dir),
        body = kit.body(target),
        anchor = limbAnchor(kit, user, 'hand', 0),
        seed = use.seed + 77;
      (limbFlash(kit, user, anchor, palette, 6),
        kit.spawn(5, (progress) => {
          const pos = limbPoint(kit, user, anchor).lerp(contact, easeOut(progress * 1.25));
          (kit.orb(pos, 5 * scale, palette[1], palette[0], 0.9, {
            scroll: 3,
            hot: 0.4,
          }),
            kit.shell(pos, 8 * scale, palette[1], palette[0], 0.6, {
              erode: 0.25,
            }),
            kit.trail('bSB' + use.id, pos, 4 * scale, palette[1], palette[0], 12));
        }),
        after(kit, 4, () => {
          (hitBurst(kit, contact, palette, scale * 1.2, dir, {
            h: hit,
            user: user,
            impC: SPIRIT_BREAK_COLORS,
            cam: 0.35 + 0.5 * kit.weight(hit),
          }),
            kit.spawn(13, (progress) => {
              const length = 46 * scale * easeOut(progress);
              kit.cone(
                contact.clone().addScaledVector(dir, length),
                dir.clone().negate(),
                9 * scale * (1 - progress * 0.5),
                length,
                palette[1],
                palette[0],
                0.6 * (1 - progress) ** 1.4,
                {
                  scroll: 4,
                  erode: 0.25 + progress * 0.6,
                  hot: 0.15,
                },
              );
            }),
            kit.spawn(8, (progress) =>
              kit.orb(body, Math.max((target.radius || 12) * 1.2, kit.H(target) * 0.55), palette[0], palette[3], 0.22 * (1 - progress), {
                add: false,
                hot: 0,
                erode: 0.35 + 0.5 * progress,
              }),
            ),
            kit.spawn(40, (progress, age, spawnSeed) => {
              for (let i = 0; i < 16; i++) {
                const angle = kit.rnd(spawnSeed, i) * TAU,
                  speed = (1.2 + 2 * kit.rnd(spawnSeed, i + 20)) * scale,
                  rise = 1.4 + 2 * kit.rnd(spawnSeed, i + 40),
                  // How far a shard has flown: the sum of a speed that drops by 10% each frame.
                  travel = (1 - Math.pow(0.9, age)) / 0.1,
                  pos = vec3(
                    body.x + Math.cos(angle) * speed * travel,
                    Math.max(1, body.y + rise * travel - 0.08 * age * age),
                    body.z + Math.sin(angle) * speed * travel,
                  );
                kit.part('shard', pos, 3, i % 3 ? SILVER[0] : palette[2], i % 3 ? SILVER[1] : palette[0], 1 - progress * progress, {
                  add: i % 3 === 0,
                  w: 3.4 * scale,
                  h: 7.5 * scale,
                  rot: angle + age * 0.35,
                });
              }
            }));
          for (let i = 0; i < 2; i++)
            after(kit, i * 4, () =>
              kit.spawn(16, (progress) =>
                kit.part(
                  'ring',
                  body,
                  (10 + (28 + 10 * i) * easeOut(progress)) * scale,
                  i ? palette[1] : SILVER[0],
                  i ? palette[0] : SILVER[1],
                  0.8 * (1 - progress) ** 1.3,
                  {
                    add: true,
                  },
                ),
              ),
            );
          elementSplash(kit, 'fairy', palette, contact, kit.feet(target).setY(0.7), scale, dir, target, seed);
        }));
    },
  },
  // Low Kick's slice def: fighting colours, a held claw at the foot before the hit; LOW_KICK replaces its hit.
  LOW_KICK_BASE = slice({
    type: 'fighting',
    el: 'plain',
    size: 1.15,
    limb: 'foot',
  }),
  /**
   * Low Kick: each hit is one low, sweeping arc at the target's shins, tilted 0.5 rad and swept from the other side on every hit, with the
   * leg drawn into it from the user's foot (a stick and a knob that fade out by 0.45 of the swing, kicking up dust). 3 frames on: a
   * hitBurst at the shins, a curling dust cloud, rubble thrown sideways, a dust wave, a flat ring around the shins and a plain splash. A
   * new status is shown.
   */
  LOW_KICK = {
    ...LOW_KICK_BASE,
    hit(use, kit, hit) {
      const palette = paletteOf('fighting'),
        user = use.f,
        target = hit.t,
        dir = aim(kit, {
          f: user,
          t: target,
        }),
        scale = sizeOf(kit, target) * 1.15,
        radius = target.radius || 12,
        height = kit.H(target),
        feet = kit.feet(target),
        weight = kit.weight(hit),
        sign = hit.n % 2 ? -1 : 1,
        side = perp(dir).multiplyScalar(-sign),
        tilt = side
          .clone()
          .multiplyScalar(Math.cos(0.5))
          .add(vec3(0, Math.sin(0.5) * sign, 0)),
        quat = basisQuat(dir.clone(), tilt.normalize()),
        centre = vec3(feet.x, Math.max(4, height * 0.14), feet.z).addScaledVector(dir, -radius * 0.2),
        sweepRadius = Math.max(radius * 2.6, 30) * Math.sqrt(scale),
        legWidth = Math.max(2.4, kit.H(user) * 0.08),
        anchor = limbAnchor(kit, user, 'foot', hit.n),
        // The leg, as the swing's tool: toolKit and arcCentre are not read; lifted is the same vector as foot (raised by 1, at least to 2).
        drawLeg = (toolKit, tip, arcCentre, progress, alpha) => {
          if (progress > 0.45) return;
          const foot = limbPoint(kit, user, anchor),
            lifted = foot.setY(Math.max(2, foot.y + 1)),
            fade = alpha * (1 - progress / 0.45);
          (kit.stick(foot, tip, legWidth, [palette[0], palette[3]], fade),
            kit.knob(tip, legWidth * 1.5, [palette[1], palette[3]], fade),
            kit.bloom(tip, legWidth * 4, palette[0], 0.2 * fade),
            kit.frame % 2 === 0 && kit.billow(vec3(tip.x, 2.5, tip.z), 1, 4 * scale, DUST[0], DUST[1], 26, 4, 0.3, 0.6));
        };
      (limbFlash(kit, user, anchor, palette, 5),
        slashArc(kit, centre, quat, sweepRadius, palette, {
          life: 22,
          speed: 5.5,
          body: bodyColorsOf(palette),
          sparks: 3,
          hang: 0.3,
          trail: 0.1,
          tool: drawLeg,
          seed: hit.n * 0.3,
        }),
        after(kit, 3, () => {
          (hitBurst(kit, vec3(feet.x, Math.max(5, height * 0.2), feet.z).addScaledVector(dir, -radius * 0.6), palette, scale, dir, {
            h: hit,
            user: user,
            cam: 0.2 + 0.45 * weight,
          }),
            kit.billow(vec3(feet.x, 3, feet.z), kit.lite ? 6 : 11, 8 * scale, DUST[0], DUST[1], 46, radius * 2.2, 0.22, 0.8, {
              curl: 0.8,
            }),
            kit.debris(vec3(feet.x, 3, feet.z), 5, 2.4, RUBBLE[0], RUBBLE[1], 34, {
              size: 1.8 * scale,
              up: 1.1,
              dir: perp(dir).multiplyScalar(sign),
              spread: 0.8,
            }),
            kit.spawn(22, (progress) =>
              kit.wave(vec3(feet.x, 1, feet.z), radius * (0.8 + 2.2 * easeOut(progress)), DUST[0], DUST[1], 0.7 * (1 - progress) ** 1.3, {
                add: false,
                erode: 0.2 + 0.5 * progress,
                hot: 0,
              }),
            ),
            kit.spawn(18, (progress) =>
              kit.hoop(
                vec3(feet.x, Math.max(4, height * 0.14), feet.z),
                null,
                radius * (1 + 1.4 * easeOut(progress)),
                2 * (1 - progress) + 0.6,
                palette[1],
                palette[0],
                0.8 * (1 - progress) ** 1.3,
                {
                  hot: 0.3,
                  scroll: 2,
                },
              ),
            ),
            elementSplash(kit, 'plain', palette, centre, vec3(feet.x, 0.7, feet.z), scale, dir, target, use.seed + hit.n));
        }),
        showNewStatus(use, kit, target));
    },
  },
  // Feint: one tan slash rolled 0.6π, mirrored on every hit (mirror). Before the first hit a decoy of the user (a rim outline of its size)
  // stands out to its side, with a trail and speed lines; on the hit the decoy shows up on the target's other side, flashes and bursts into
  // shards and dust.
  FEINT = slice({
    size: 1,
    mirror: true,
    roll: PI * 0.6,
    impC: NORMAL_HIT_COLORS,
    wind(use, kit, palette, motion) {
      if (!use.live || use.hits.length) return;
      const user = use.f,
        dir = aim(kit, use),
        side = perp(dir),
        grow = Math.min(1, use.age / 12),
        decoyFeet = kit
          .feet(user)
          .addScaledVector(side, (user.radius || 12) * 2 * grow)
          .addScaledVector(dir, 10 * grow),
        decoy = {
          x: decoyFeet.x,
          y: decoyFeet.z,
          z: user.z || 0,
          bodyH: user.bodyH,
          radius: user.radius,
        };
      (kit.rim(decoy, [palette[0], palette[3]], 0.75 * grow, {
        size: 0.85,
        light: false,
      }),
        kit.rim(decoy, palette, 0.4 * grow, {
          light: false,
        }),
        kit.trail('bF' + use.id, kit.body(decoy), 4, palette[1], palette[0], 14));
      for (let i = 0; i < 3; i++)
        kit.streak(
          kit
            .body(decoy)
            .add(vec3(0, (i - 1) * kit.H(user) * 0.25, 0))
            .addScaledVector(dir, -10),
          dir,
          18,
          1.4,
          palette[2],
          palette[0],
          0.6 * grow,
        );
    },
    onHit(use, kit, hit, palette, contact, dir, scale) {
      const side = perp(dir),
        decoyFeet = kit.feet(hit.t).addScaledVector(side, -(hit.t.radius || 12) * 1.6),
        decoy = {
          x: decoyFeet.x,
          y: decoyFeet.z,
          z: hit.t.z || 0,
          bodyH: use.f.bodyH,
          radius: use.f.radius,
        },
        body = kit.body(decoy);
      (kit.spawn(10, (progress) =>
        kit.rim(decoy, palette, 0.8 * (1 - progress), {
          size: 1 + 0.5 * progress,
          light: false,
        }),
      ),
        kit.shards(body, 8, 3, palette, 26, {
          add: true,
          size: 2.4,
        }),
        kit.billow(body, 3, 5, [236, 220, 196], [140, 120, 100], 24, 6, 0.3, 0.5));
    },
  }),
  // Leaf Blade's held blade before the first hit: a green leaf blade standing up from the user's blade limb, leaning toward the target,
  // with a glow and a bloom; it grows with held.a.
  leafBladeHeld = (use, kit, palette, held) => {
    if (use.hits.length) return;
    const user = use.f,
      grip = limbPointFor(kit, user, 'blade', 0),
      bladeDir = vec3(held.dir.x * 0.4, 0.9, held.dir.z * 0.4).normalize(),
      length = Math.max(18, held.H * 0.7) * held.a,
      face = held.dir.clone().negate();
    (kit.blade(grip, grip.clone().addScaledVector(bladeDir, length), length * 0.28, LEAF[0], [30, 90, 24], held.a, {
      add: false,
      hot: 0,
      face: face,
      scroll: 0,
    }),
      kit.blade(grip, grip.clone().addScaledVector(bladeDir, length * 1.08), length * 0.4, palette[1], palette[0], 0.4 * held.a, {
        face: face,
        hot: 0.2,
        scroll: 2,
        erode: 0.3,
      }),
      kit.bloom(grip.clone().addScaledVector(bladeDir, length * 0.5), length * 0.4, palette[0], 0.1 * held.a));
  },
  // Aqua Cutter's held water blade until the second hit: like leafBladeHeld but blue, from the limb of the current hit's side, with water
  // bits.
  aquaBladeHeld = (use, kit, palette, held) => {
    if (use.hits.length > 1) return;
    const user = use.f,
      grip = limbPointFor(kit, user, 'blade', use.hits.length),
      bladeDir = vec3(held.dir.x * 0.5, 0.85, held.dir.z * 0.5).normalize(),
      length = Math.max(18, held.H * 0.65) * held.a,
      face = held.dir.clone().negate();
    (kit.blade(grip, grip.clone().addScaledVector(bladeDir, length), length * 0.24, [80, 160, 240], [20, 60, 160], 0.9 * held.a, {
      add: false,
      hot: 0,
      face: face,
      scroll: 0,
    }),
      kit.blade(grip, grip.clone().addScaledVector(bladeDir, length * 1.08), length * 0.36, SPRAY[0], palette[0], 0.45 * held.a, {
        face: face,
        hot: 0.2,
        scroll: 4,
        erode: 0.3,
      }),
      drawElementBits(kit, 'water', grip.clone().addScaledVector(bladeDir, length * 0.5), 5, palette, kit.frame, held.a));
  },
  // A held callback: the user's wings as blades in colors (drawWingBlades) before the first hit, and after it while the user runs.
  wingsHeld = (colors) => (use, kit, palette, held) => {
    (use.hits.length && !held.m.run) || drawWingBlades(kit, use, palette, held, colors);
  },
  // Shadow Sneak's wind: before the first hit a shadow pool grows at the user's feet, and while it runs a shadow trail (shadowDashTrail).
  shadowSneakWind = (use, kit, palette, motion) => {
    if (!use.live || use.hits.length) return;
    const user = use.f,
      grow = Math.min(1, use.age / 10);
    (drawShadowPool(kit, kit.feet(user), (user.radius || 12) * 1.5, palette, grow, kit.frame), shadowDashTrail(use, kit, palette, motion));
  },
  // Night Slash's and Pursuit's wind: before the first hit and while not away, dark bits on the user's body, and while it runs a smaller
  // shadow trail.
  darkWind = (use, kit, palette, motion) => {
    if (!use.live || use.hits.length || use.away) return;
    const user = use.f,
      grow = Math.min(1, use.age / 10);
    (drawElementBits(kit, 'dark', kit.body(user), (user.radius || 12) * 0.9, palette, kit.frame, grow),
      motion.run && shadowDashTrail(use, kit, palette, motion, 0.8));
  },
  // Wing Attack's and Dual Wingbeat's hit colours (impC): a deeper blue.
  WING_HIT_COLORS = [
    [40, 90, 200],
    [80, 140, 240],
    [170, 210, 255],
    [20, 50, 140],
  ],
  // Colour pairs: the dark body of the wing swings, the wing blades of Wing Attack and Dual Wingbeat, Steel Wing's grey blades and the dark
  // body of the steel swings (Metal Claw, Steel Wing).
  WING_BODY = [
    [60, 96, 170],
    [18, 30, 70],
  ],
  WING_BLUE = [
    [150, 178, 232],
    [52, 76, 146],
  ],
  STEEL_WING_GREY = [
    [98, 112, 142],
    [26, 32, 48],
  ],
  STEEL_BODY = [
    [34, 46, 74],
    [8, 12, 24],
  ],
  // The moves, by name.
  CUSTOM = {
    // Crunch: big dark jaws with long fangs that grind hard. A hit throws shards from both ends of the jaws, spreads glowing cracks over
    // the target (facing the camera) with small bolts running along them, and sends a dark ground wave out.
    Crunch: fangs({
      colors: DARK_COLORS,
      el: 'dark',
      size: 1.3,
      tooth: [
        [180, 154, 214],
        [44, 24, 74],
      ],
      gum: [
        [64, 34, 88],
        [14, 6, 22],
      ],
      long: 1.5,
      grind: 0.9,
      onHit(use, kit, hit, palette, front, dir, scale, centre, halfWidth, toothSize, weight) {
        const across = X_AXIS.clone().applyQuaternion(show(dir)),
          seed = use.seed + hit.n * 7;
        for (const sign of [-1, 1])
          kit.shards(
            centre.clone().addScaledVector(across, sign * halfWidth * 0.5),
            kit.lite ? 4 : 8,
            3.4 * Math.sqrt(scale),
            [palette[0], palette[1], palette[2], DARK_SMOKE[1]],
            36,
            {
              dir: across
                .clone()
                .multiplyScalar(sign)
                .add(vec3(0, 0.4, 0))
                .normalize(),
              spread: 0.9,
              size: 3.2 * Math.sqrt(scale),
            },
          );
        const towardCam = kit.toCam(front),
          crackPos = front.clone().addScaledVector(towardCam, 3),
          rotation = kit.rnd(seed, 2) * TAU;
        (kit.spawn(40, (progress) => {
          const fade = progress < 0.15 ? 1 : (1 - (progress - 0.15) / 0.85) ** 1.2,
            size = halfWidth * 0.75 * (0.7 + 0.3 * easeOut(progress * 6));
          (kit.decal(crackPos, size, 'cracks', palette[3], DARK_SMOKE[1], 0.85 * fade, {
            n: towardCam,
            rot: rotation,
          }),
            kit.decal(crackPos.clone().addScaledVector(towardCam, 0.5), size, 'cracks', palette[1], palette[0], 0.9 * fade, {
              add: true,
              n: towardCam,
              rot: rotation,
              erode: progress * 0.4,
            }));
        }),
          kit.spawn(20, (progress, age) => {
            if (!(age % 2))
              for (let i = 0; i < 3; i++) {
                const angle = rotation + i * 2.094 + kit.srnd(seed, i) * 0.4,
                  end = crackPos
                    .clone()
                    .add(vec3(Math.cos(angle) * halfWidth * 0.9, Math.sin(angle) * halfWidth * 0.7, 0).applyQuaternion(show(dir)));
                zig(kit, crackPos, end, 0.8 * (1 - progress), palette[2], palette[0], seed + i * 3 + (age >> 2), 4, 3, 1 - progress);
              }
          }),
          kit.spawn(34, (progress) =>
            kit.wave(
              kit.feet(hit.t).setY(0.9),
              halfWidth * (1 + 1.6 * easeOut(progress)),
              DARK_SMOKE[0],
              DARK_SMOKE[1],
              0.75 * (1 - progress),
              {
                add: false,
                erode: 0.2 + 0.5 * progress,
                hot: 0,
              },
            ),
          ));
      },
    }),
    // Bite: smaller dark jaws, the plain bite.
    Bite: fangs({
      colors: DARK_COLORS,
      el: 'dark',
      size: 0.95,
      tooth: [
        [186, 164, 216],
        [50, 30, 80],
      ],
      gum: [
        [64, 34, 88],
        [14, 6, 22],
      ],
    }),
    // Ice Fang: ice jaws (the 2D shard particles are hidden too); the first hit coats the target in an ice crust that shatters (iceCrust).
    'Ice Fang': fangs({
      colors: ICE_COLORS,
      impC: [
        [20, 70, 170],
        [40, 128, 228],
        [110, 180, 240],
        [8, 30, 110],
      ],
      el: 'ice',
      size: 1.1,
      tooth: [
        [150, 204, 250],
        [30, 86, 196],
      ],
      gum: [
        [50, 116, 206],
        [14, 44, 130],
      ],
      hideP: (particle) => isBigGlow(particle) || particle.shape === 'shard',
      onHit(use, kit, hit, palette, front, dir, scale) {
        (hit.n === 0 || !use.data.crusted) && ((use.data.crusted = true), iceCrust(kit, hit.t, scale, use.seed % 97));
      },
    }),
    // Fire Fang: fire jaws; a hit sets five blazes along the jaws and throws embers.
    'Fire Fang': fangs({
      type: 'fire',
      el: 'fire',
      size: 1.1,
      tooth: [
        [255, 196, 110],
        [170, 50, 20],
      ],
      gum: [
        [170, 50, 26],
        [60, 14, 8],
      ],
      onHit(use, kit, hit, palette, front, dir, scale, centre, halfWidth, toothSize) {
        const across = X_AXIS.clone().applyQuaternion(show(dir));
        for (let i = -2; i <= 2; i++)
          kit.blaze(centre.clone().addScaledVector(across, i * halfWidth * 0.4), 3, 5 * scale, palette[1], palette[3], 22, 6 * scale, 0.6);
        kit.embers(centre, kit.lite ? 6 : 12, palette, 70, {
          spread: halfWidth * 0.8,
          size: 1.3,
        });
      },
    }),
    // Thunder Fang: amber jaws; a hit brings a lightning bolt down from high above the target onto the jaws, every other frame for 10
    // frames.
    'Thunder Fang': fangs({
      type: 'electric',
      colors: [
        [220, 140, 10],
        [250, 190, 40],
        [255, 228, 140],
        [130, 70, 0],
      ],
      impC: [
        [160, 90, 0],
        [226, 146, 16],
        [255, 208, 90],
        [80, 44, 0],
      ],
      el: 'electric',
      tooth: [
        [255, 232, 120],
        [170, 100, 0],
      ],
      gum: [
        [150, 100, 16],
        [50, 30, 4],
      ],
      onHit(use, kit, hit, palette, front, dir, scale, centre, halfWidth, toothSize) {
        const sky = centre.clone().add(vec3(0, kit.H(hit.t) + 30, 0));
        kit.spawn(10, (progress, age) => {
          age % 2 || zig(kit, sky, centre, 1.3 * (1 - progress * 0.5), [255, 236, 160], palette[0], use.seed + age, 8, 6, 1 - progress);
        });
      },
    }),
    // Psychic Fangs: big pink jaws with long fangs; a hit swells a pink shell from the jaws, rims the target and spirals dots in to the
    // jaws.
    'Psychic Fangs': fangs({
      colors: PSYCHIC_FANGS_COLORS,
      impC: [
        [190, 50, 150],
        [236, 80, 190],
        [255, 176, 226],
        [110, 20, 90],
      ],
      el: 'psychic',
      size: 1.35,
      tooth: [
        [255, 170, 230],
        [150, 30, 120],
      ],
      gum: [
        [180, 60, 150],
        [70, 14, 60],
      ],
      long: 1.5,
      onHit(use, kit, hit, palette, front, dir, scale, centre, halfWidth) {
        (kit.spawn(22, (progress) =>
          kit.shell(centre, halfWidth * (1.1 + 0.6 * easeOut(progress)), palette[0], palette[3], 0.3 * (1 - progress) ** 1.4, {
            erode: 0.3 + 0.6 * progress,
            scroll: 2,
            hot: 0.1,
          }),
        ),
          kit.spawn(30, (progress) =>
            kit.rim(hit.t, [palette[0], palette[3]], 0.3 * (1 - progress), {
              size: 1.05,
            }),
          ),
          kit.spawn(26, (progress, age) => {
            for (let i = 0; i < 8; i++) {
              const angle = i * 0.785 + age * 0.22,
                distance = halfWidth * 1.5 * (1 - easeOut(progress)),
                offsetY = ((i % 4) - 1.5) * halfWidth * 0.3 * (1 - progress);
              kit.part(
                'dot',
                centre.clone().add(vec3(Math.cos(angle) * distance, offsetY, Math.sin(angle) * distance)),
                2.2,
                palette[2],
                palette[0],
                1 - progress * progress,
                {
                  add: true,
                },
              );
            }
          }));
      },
    }),
    // Poison Fang: purple jaws, four teeth on top and three below, with very long fangs.
    'Poison Fang': fangs({
      type: 'poison',
      colors: [
        [150, 56, 180],
        [190, 100, 222],
        [224, 170, 244],
        [70, 18, 96],
      ],
      impC: [
        [110, 30, 140],
        [150, 56, 180],
        [206, 130, 236],
        [50, 10, 70],
      ],
      el: 'poison',
      teeth: 4,
      long: 1.9,
      tooth: [
        [204, 160, 232],
        [84, 26, 116],
      ],
      gum: [
        [120, 44, 144],
        [44, 12, 56],
      ],
    }),
    // Leech Life: olive jaws, three teeth on top and two below, with long fangs; a hit sprays red sparks and 4 frames later drains red orbs
    // back to the user (drainOrbs).
    'Leech Life': fangs({
      colors: LEECH_LIFE_COLORS,
      el: 'bug',
      teeth: 3,
      long: 1.8,
      span: 2,
      size: 1.1,
      impC: [
        [70, 100, 16],
        [104, 140, 28],
        [196, 214, 110],
        [34, 52, 6],
      ],
      tooth: [
        [236, 230, 200],
        [110, 96, 60],
      ],
      gum: [
        [110, 140, 30],
        [40, 56, 8],
      ],
      onHit(use, kit, hit, palette, front, dir, scale) {
        (kit.sparks(front, 8, 3, BLOOD[0], BLOOD[1], 18, {
          len: 5,
        }),
          after(kit, 4, () => drainOrbs(kit, use.f, hit.t, [BLOOD[1], BLOOD[0]])));
      },
    }),
    // Metal Claw: steel claws with a dark steel body.
    'Metal Claw': claws({
      colors: STEEL_COLORS,
      el: 'steel',
      glow: 0.55,
      body: STEEL_BODY,
      impC: STEEL_HIT_COLORS,
      size: 1.1,
    }),
    // Shadow Claw: ghost claws; a hit leaves a dark rim on the target for 30 frames.
    'Shadow Claw': claws({
      colors: GHOST_COLORS,
      el: 'ghost',
      body: true,
      size: 1.25,
      onHit(use, kit, hit, palette, contact, dir, scale) {
        kit.spawn(30, (progress) =>
          kit.rim(hit.t, [palette[3], DARK_SMOKE[1]], 0.6 * (1 - progress), {
            light: false,
          }),
        );
      },
    }),
    // Crush Claw: heavy tan claws: every rake big, with cracks in the ground.
    'Crush Claw': claws({
      colors: NORMAL_COLORS,
      impC: NORMAL_HIT_COLORS,
      el: 'plain',
      size: 1.3,
      heavy: true,
      body: true,
    }),
    // Retaliate: red claws, three rakes 5 frames apart.
    Retaliate: claws({
      colors: RETALIATE_COLORS,
      impC: [
        [170, 40, 30],
        [226, 70, 50],
        [255, 160, 110],
        [90, 10, 10],
      ],
      el: 'plain',
      rakes: 3,
      gap: 5,
      size: 1.05,
      body: true,
    }),
    // Night Slash: two violet cuts from behind the target (the second 5 frames later, rolled 0.15 more and 1.1 times as big), with blink
    // shadows; darkWind before the hit.
    'Night Slash': slice({
      colors: NIGHT_SLASH_COLORS,
      el: 'dark',
      size: 1.2,
      from: 'behind',
      blink: true,
      cuts: [
        [0, 0, 1],
        [0.15, 5, 1.1],
      ],
      wind: darkWind,
    }),
    // Pursuit: one dark cut from behind the target, with blink shadows; darkWind before the hit.
    Pursuit: slice({
      colors: DARK_COLORS,
      el: 'dark',
      size: 1,
      from: 'behind',
      blink: true,
      wind: darkWind,
    }),
    // Foul Play: one dark cut from behind the target, with blink shadows; before the hit a shadow trail while running and dark bits on the
    // user.
    'Foul Play': slice({
      colors: DARK_COLORS,
      el: 'dark',
      size: 1.15,
      from: 'behind',
      blink: true,
      wind: (use, kit, palette, motion) => {
        !use.live ||
          use.hits.length ||
          (shadowDashTrail(use, kit, palette, motion),
          drawElementBits(kit, 'dark', kit.body(use.f), (use.f.radius || 12) * 0.9, palette, kit.frame, Math.min(1, use.age / 10)));
      },
    }),
    // Payback, Knock Off, Spirit Break, Low Kick, Feint, Fury Cutter and the last four are built above.
    Payback: PAYBACK,
    'Knock Off': KNOCK_OFF,
    // Shadow Sneak: the def keeps running while the user is hidden (away); a shadow pool grows at its feet (shadowSneakWind); one ghost cut
    // from behind the target, from no limb; a hit raises shadow spikes around the target (shadowSpikes).
    'Shadow Sneak': slice({
      colors: GHOST_COLORS,
      el: 'ghost',
      away: true,
      roll: 0.2,
      size: 1.35,
      noClaw: true,
      wind: shadowSneakWind,
      from: 'behind',
      limb: false,
      onHit(use, kit, hit, palette, contact, dir, scale) {
        shadowSpikes(kit, hit.t, palette, scale, use.seed + hit.n);
      },
    }),
    // X-Scissor: two crossing bug cuts from the user's blade limbs.
    'X-Scissor': slice({
      type: 'bug',
      limb: 'blade',
      colors: BUG_COLORS,
      impC: [
        [100, 140, 20],
        [150, 196, 40],
        [214, 236, 120],
        [50, 80, 8],
      ],
      cross: true,
      size: 1.2,
    }),
    // Cross Poison: two crossing poison cuts from the wings; at the finish poison drips from the cross for 36 frames.
    'Cross Poison': slice({
      type: 'poison',
      cross: true,
      size: 1.15,
      limb: 'wing',
      onHit(use, kit, hit, palette, contact, dir, scale) {
        kit.spawn(36, (progress, age, seed) => {
          for (let i = 0; i < 6; i++) {
            const fall = (age * 0.06 + kit.rnd(seed, i)) % 1,
              offset = (i - 2.5) * 5 * scale;
            kit.part(
              'drop',
              contact.clone().add(vec3(offset * 0.7, offset * (i % 2 ? 0.7 : -0.7) - fall * 22, 0)),
              2.4,
              VENOM[0],
              VENOM[1],
              (1 - fall) * (1 - progress * progress),
              {
                add: false,
                rot: PI,
              },
            );
          }
        });
      },
    }),
    'Spirit Break': SPIRIT_BREAK,
    // Leaf Blade: one green cut from the blade limb, swung with a leaf blade (bladeTool) that is held up before the hit (leafBladeHeld).
    'Leaf Blade': slice({
      limb: 'blade',
      colors: GRASS_COLORS,
      el: 'wood',
      size: 1.2,
      held: leafBladeHeld,
      cuts: [[0, 0, 1]],
      tool: bladeTool([LEAF[0], [30, 90, 24]], GRASS_COLORS, 6),
    }),
    // Aqua Cutter: one water cut with a dark blue body, swung with a water blade (bladeTool) that is held until the second hit
    // (aquaBladeHeld); hits after the first are a quarter bigger.
    'Aqua Cutter': slice({
      limb: 'blade',
      type: 'water',
      colors: AQUA_CUTTER_COLORS,
      impC: [
        [24, 86, 190],
        [40, 120, 230],
        [150, 214, 255],
        [8, 30, 100],
      ],
      glow: 0.6,
      el: 'water',
      size: 1.15,
      held: aquaBladeHeld,
      body: [
        [18, 54, 130],
        [4, 16, 50],
      ],
      tool: bladeTool(
        [
          [90, 170, 245],
          [20, 60, 160],
        ],
        [
          [150, 206, 250],
          [70, 150, 240],
          [150, 206, 250],
          [20, 70, 170],
        ],
        5,
      ),
      scale: (use, kit, hit) => (hit.n >= 1 ? 1.25 : 1),
    }),
    // Steel Wing: two crossing steel cuts from the wings, each swung with a grey wing blade; the wings are held out as steel blades before
    // the hit (wingsHeld).
    'Steel Wing': slice({
      limb: 'wing',
      colors: STEEL_COLORS,
      el: 'steel',
      cross: true,
      size: 1.15,
      glow: 0.6,
      body: STEEL_BODY,
      impC: STEEL_HIT_COLORS,
      held: wingsHeld(STEEL_WING_GREY),
      tool: bladeTool(STEEL_WING_GREY, STEEL_COLORS, 8, {
        ga: 0.3,
      }),
    }),
    // Wing Attack: two crossing blue cuts from the wings, swung with wing blades that shed feathers; the wings are held out as blades
    // before the hit.
    'Wing Attack': slice({
      limb: 'wing',
      colors: WING_COLORS,
      impC: WING_HIT_COLORS,
      el: 'feather',
      cross: true,
      size: 1.1,
      glow: 0.6,
      body: WING_BODY,
      held: wingsHeld(WING_BLUE),
      tool: bladeTool(WING_BLUE, WING_COLORS, 8, {
        feathers: true,
        ga: 0.3,
      }),
    }),
    // Dual Wingbeat: one blue cut from a wing per hit (the wings take turns), rolled -π/2 + 0.3, a quarter bigger with each hit (build);
    // feathered wing blades, and the wings held out before the hit.
    'Dual Wingbeat': slice({
      limb: 'wing',
      colors: WING_COLORS,
      impC: WING_HIT_COLORS,
      el: 'feather',
      size: 1.25,
      glow: 0.7,
      build: 0.25,
      body: WING_BODY,
      roll: -PI / 2 + 0.3,
      held: wingsHeld(WING_BLUE),
      tool: bladeTool(WING_BLUE, WING_COLORS, 8, {
        feathers: true,
      }),
    }),
    'Low Kick': LOW_KICK,
    // Slash: one tan claw cut.
    Slash: slice({
      colors: NORMAL_COLORS,
      impC: NORMAL_HIT_COLORS,
      el: 'plain',
      size: 1.05,
    }),
    // Cut: one smaller, quicker tan cut from the blade limb, rolled -π/2 + 0.25.
    Cut: slice({
      limb: 'blade',
      colors: NORMAL_COLORS,
      impC: NORMAL_HIT_COLORS,
      el: 'plain',
      size: 0.9,
      roll: -PI / 2 + 0.25,
      speed: 6,
    }),
    Feint: FEINT,
    'Fury Cutter': FURY_CUTTER,
    'Phantom Force': PHANTOM_FORCE,
    'Draining Kiss': DRAINING_KISS,
    'Play Rough': PLAY_ROUGH,
    'Vine Whip': VINE_WHIP,
  };
export { CUSTOM, claws, fangs, slice };
