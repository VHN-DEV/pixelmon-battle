// Custom 3D moves, family C: 45 charging moves (the user rushes, dives, spins or slams into the target), all built by one def
// builder, charge. The moves: Heavy Slam, Outrage, Giga Impact, Dragon Rush, Iron Head, Flare Blitz, Quick Attack, Acrobatics,
// Drill Peck, Brave Bird, Wild Charge, Body Slam, Liquidation, Volt Tackle, Waterfall, Zen Headbutt, Aerial Ace, Rapid Spin, Ice
// Spinner, Skull Bash, Flame Charge, Body Press, Sky Attack, High Horsepower, Drill Run, U-turn, Flying Press, Double-Edge, Bounce,
// Gyro Ball, Flame Wheel, Head Smash, Aqua Jet, Fly, Raging Bull, Grassy Glide, Accelerock, Facade, Rollout, Heat Crash, Wave
// Crash, Tackle, Take Down, Headbutt and Flip Turn.
// Who uses it: moves/table.js merges CUSTOM into both MOVES3D and MOVES3D_V2 (after custom/v2.js, v2b.js, famA.js and famB.js,
// before famD–famG), and no file merged later defines these moves again, so all 45 defs are the ones moves/index.js plays in the
// game. The file also exports charge: famH.js imports it and builds 8 of its moves with it.
// How a charge move looks (the 2D move moves the user; these effects follow it): until the user sets off it glows and charges
// up where it stands; when it sets off, a burst where it stood; while it runs at the target, an energy cone and a ring at its
// front, speed lines, trails and skid marks (drawRush) under the look of the move's element (drawElementAura); in the air a
// shadow ring under it; each hit, a hit burst on the target, rings and debris and an element splash, plus a crater for slams
// and crater moves and a red flash on the user for recoil moves; a miss, or an end with no hit, a burst thrown forward.
// Local helpers: axes and rotations (X_AXIS, Y_AXIS, Z_AXIS, DOWN, zAxisTo, yAxisTo, LIE_FLAT, sideAndUp), colours (WHITE, the
// colour pairs, NORMAL_COLORS, softenHot, paletteFor, ELEMENT_OF_TYPE, elementFor, rimPalette, hitPalette, RIM_STRENGTH,
// RUSH_STRENGTH and the move palettes), small helpers (shake, hitWeight, drawRing, feetY), points on the user (browPoint,
// leadPoint, wingPoints), the user's motion (userMotion), the element aura and its parts (streamWake, risingSwirl, flameRing,
// flameTrail, steelSheen, drawElementAura), the run (drawRush, skidMark), shapes worn by the user (drawHorns, drawDrill,
// drawSpin, drawBurrow), hit and miss effects (elementSplash, impactCrater, whiffBurst, darkSlash, glowSlash,
// heavySlamShockwave) and the builder (charge). ORANGE_COLORS is not used. shake is the same as in custom/v2.js; drawRing is
// v2.js drawRing with the dark ring at 1.05 × radius and 1.7 × thickness (1.04 and 1.8 there).
// Each move is a set of hooks (see moves/index.js: use is the move in progress, with user f, target t, data, seed, age, live,
// hits, away). A palette is [main, light, hot (near white), dark], like the kit's TYPE palettes; a colour pair is [colorA,
// colorB] for one kit drawing.

import * as THREE from '/vendor/three/three.bundle.js';
import { V as vec3, pal as paletteOf, clamp01, easeOut, mixc as mixColor } from '/view3d/moves/kit.js';
import { aim, show, roll, perp, after } from '/view3d/moves/arch.js';
import { sizeOf, near, gather, zig } from '/view3d/moves/custom/v2.js';
// The world axes, straight down, and white.
const X_AXIS = new THREE.Vector3(1, 0, 0),
  Y_AXIS = new THREE.Vector3(0, 1, 0),
  Z_AXIS = new THREE.Vector3(0, 0, 1),
  DOWN = new THREE.Vector3(0, -1, 0),
  WHITE = [255, 255, 255],
  // Colour pairs: pale dust, grey smoke, gold (steel sparks and flares), white water spray, near black scorch marks, brown
  // gravel, snow, leaves and pale blue-white feathers.
  DUST = [
    [204, 184, 150],
    [112, 94, 70],
  ],
  SMOKE = [
    [96, 88, 88],
    [36, 32, 34],
  ],
  GOLD = [
    [255, 214, 90],
    [255, 240, 170],
  ],
  SPRAY = [
    [236, 248, 255],
    [120, 190, 240],
  ],
  SCORCH = [
    [52, 36, 24],
    [22, 15, 10],
  ],
  GRAVEL = [
    [176, 150, 112],
    [70, 54, 38],
  ],
  SNOW = [
    [246, 252, 255],
    [168, 214, 250],
  ],
  LEAF = [
    [150, 226, 90],
    [40, 120, 40],
  ],
  FEATHER = [
    [250, 252, 255],
    [170, 196, 236],
  ],
  // The rotations that turn +z, or +y, to dir (a unit vector).
  zAxisTo = (dir) => new THREE.Quaternion().setFromUnitVectors(Z_AXIS, dir),
  yAxisTo = (dir) => new THREE.Quaternion().setFromUnitVectors(Y_AXIS, dir),
  // A quarter turn about x: a slash arc (drawn in its local x-y plane) turned by it lies flat, level with the ground, and roll
  // then spins it about the vertical.
  LIE_FLAT = new THREE.Quaternion().setFromAxisAngle(X_AXIS, Math.PI / 2),
  // The palette of a normal-type def (paletteFor): warm orange, in place of the kit's normal palette.
  NORMAL_COLORS = [
    [240, 176, 84],
    [255, 210, 124],
    [255, 240, 204],
    [160, 100, 40],
  ],
  softenedPalettes = new WeakMap(),
  // palette with its hot colour mixed 35% toward the light one (made once per palette and kept); a missing palette as it is.
  softenHot = (palette) => {
    if (!palette) return palette;
    let softened = softenedPalettes.get(palette);
    return (
      softened || softenedPalettes.set(palette, (softened = [palette[0], palette[1], mixColor(palette[2], palette[1], 0.35), palette[3]])),
      softened
    );
  },
  // A charge def's palette, its hot colour softened (softenHot): opts.colors (a palette, or a function of use that gives one),
  // else NORMAL_COLORS when opts.type is normal, else the kit palette of opts.type or of the move's type.
  paletteFor = (opts, use) =>
    softenHot(
      (typeof opts.colors == 'function' ? opts.colors(use) : opts.colors) ||
        (opts.type === 'normal' ? NORMAL_COLORS : paletteOf(opts.type || use.move?.type)),
    ),
  // The element look of each type (drawElementAura, elementSplash): flying is wind, rock is ground; the other types are plain.
  ELEMENT_OF_TYPE = {
    fire: 'fire',
    water: 'water',
    electric: 'electric',
    flying: 'wind',
    steel: 'steel',
    dragon: 'dragon',
    ground: 'ground',
    rock: 'ground',
    ice: 'ice',
    grass: 'grass',
    psychic: 'psychic',
  },
  // A charge def's element look: opts.el (a name, or a function of use that gives one), else that of opts.type or of the move's
  // type (ELEMENT_OF_TYPE), else plain.
  elementFor = (opts, use) =>
    (typeof opts.el == 'function' ? opts.el(use) : opts.el) || ELEMENT_OF_TYPE[opts.type || use.move?.type] || 'plain',
  // Shakes the camera (kit.cam, if there is one) unless power is tiny. kit.cam takes only the power; pos is passed but not used.
  shake = (kit, power, pos) => {
    try {
      power > 0.02 && kit.cam?.(Math.min(1, power), pos);
    } catch {}
  },
  // How heavy a hit looks (kit.weight, 0–1), or 0.5 if the kit has no weight or it fails.
  hitWeight = (kit, hit) => {
    try {
      return kit.weight ? kit.weight(hit) : 0.5;
    } catch {
      return 0.5;
    }
  },
  /**
   * A glowing ring (kit.hoop) square to axis at pos, over a wider, fainter ring of darkColor (1.05 × radius, 1.7 × thickness,
   * 0.6 × alpha, not additive). Not drawn without kit.hoop, under radius 0.5 or under alpha 0.02. opts: erode, hot, scroll.
   */
  drawRing = (kit, pos, axis, radius, thickness, colorA, colorB, darkColor, alpha, opts = {}) => {
    !kit.hoop ||
      radius < 0.5 ||
      alpha < 0.02 ||
      (kit.hoop(pos, axis, radius * 1.05, thickness * 1.7, darkColor, darkColor, alpha * 0.6, {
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
  },
  // Two directions square to dir: side (dir × world up, or +x when dir is nearly vertical) and dir × side, which points down
  // when dir is level. Returns [side, that second axis].
  sideAndUp = (dir) => {
    const side = vec3().crossVectors(dir, Y_AXIS);
    return (side.lengthSq() < 0.01 && side.set(1, 0, 0), side.normalize(), [side, vec3().crossVectors(dir, side).normalize()]);
  },
  // The height of a fighter's feet: its jump height z, never below 0.
  feetY = (fighter) => Math.max(0, fighter.z || 0);
// A point on the brow: the face (kit.head) moved share of the way to the crown anchor, into out; the face when there is no crown.
function browPoint(kit, fighter, share = 0.6, out = vec3()) {
  kit.head(fighter, out);
  const crown = kit.at(fighter, 'crown');
  return crown ? out.lerp(crown, share) : out;
}
// The part a def leads its charge with (opts.lead), into out: brow (0.6 of the way to the crown), horn (halfway), face or beak
// (the mouth); null for anything else.
function leadPoint(kit, fighter, part, out = vec3()) {
  switch (part) {
    case 'brow':
      return browPoint(kit, fighter, 0.6, out);
    case 'horn':
      return browPoint(kit, fighter, 0.5, out);
    case 'face':
      return kit.head(fighter, out);
    case 'beak':
      return kit.mouth(fighter, out);
  }
  return null;
}
// The fighter's two wing anchors [left, right], or null unless it has both.
const wingPoints = (kit, fighter) => {
    const left = kit.at(fighter, 'wingL'),
      right = kit.at(fighter, 'wingR');
    return left && right ? [left, right] : null;
  },
  rimPalettes = new WeakMap(),
  // The colours of the user's glow (kit.rim): palette with its light colour mixed 45% toward main (made once per palette).
  rimPalette = (palette) => {
    let rimColors = rimPalettes.get(palette);
    return (
      rimColors || rimPalettes.set(palette, (rimColors = [palette[0], mixColor(palette[1], palette[0], 0.45), palette[2], palette[3]])),
      rimColors
    );
  },
  hitPalettes = new WeakMap(),
  // The colours of a hit burst (kit.strikeHit): main darkened 30% toward dark, main darkened 8% (in the light colour's place), the
  // hot colour mixed 45% toward main, and dark (made once per palette).
  hitPalette = (palette) => {
    let hitColors = hitPalettes.get(palette);
    return (
      hitColors ||
        hitPalettes.set(
          palette,
          (hitColors = [
            mixColor(palette[0], palette[3], 0.3),
            mixColor(palette[0], palette[3], 0.08),
            mixColor(palette[2], palette[0], 0.45),
            palette[3],
          ]),
        ),
      hitColors
    );
  },
  // A colour pair: dark brown soil (the crater's cracks; skid marks mix it with the palette's dark colour).
  DARK_SOIL = [
    [74, 60, 48],
    [18, 13, 10],
  ],
  // How strongly the user glows (kit.rim) by element, when the def gives no rimA; 0.48 for the elements not listed.
  RIM_STRENGTH = {
    fire: 0.42,
    steel: 0.25,
    electric: 0.36,
    plain: 0.5,
    dragon: 0.4,
    ground: 0.4,
  },
  // How strong the run's effects (drawRush) are by element; full strength for the elements not listed.
  RUSH_STRENGTH = {
    steel: 0.55,
    fire: 0.85,
    plain: 0.85,
    electric: 0.6,
  };
/**
 * How the user moved since the last call, from its place noted in use.data (px, py, pz): sp (speed on the ground), sp3 (speed
 * in 3D, with the jump height), vy (change of the jump height z), z, run (sp over 1.5), hot (sp3 over 1.5) and two unit
 * directions, flat (on the ground) and dir (3D), kept from the last frame they could be measured (before that, aim: user to
 * target). Moving more than 60 units on the ground in one frame is a jump of place (blink), not a run: run and hot are false and
 * the directions are kept. Also notes the body centre now (data.c) and on the last call (data.pc). Like userMotion in
 * custom/famA.js, which has no body centres, blink or hot, and whose run is hot here.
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
    (data.pc = data.c || kit.body(user)),
    (data.c = kit.body(user)),
    flatSpeed > 1.5 && !warped && (data.flat = vec3(dx / flatSpeed, 0, dy / flatSpeed)),
    speed > 1.5 && !warped && (data.dir = vec3(dx / speed, dz / speed, dy / speed)),
    {
      sp: flatSpeed,
      sp3: speed,
      vy: dz,
      z: z,
      blink: warped,
      hot: speed > 1.5 && !warped,
      run: flatSpeed > 1.5 && !warped,
      dir: data.dir || aim(kit, use),
      flat: data.flat || aim(kit, use),
    }
  );
}
// The helpers below draw with state, the look of the charge on this frame (made by charge's frame hook): c (the user's body
// centre), dir (3D run direction), flat (ground run direction), side (perp of flat), R (radius), H (height), W (width of the
// effects), a (alpha), going (running at the target), fr (kit frame), z (jump height), m (userMotion's result), L (length of the
// run's trail), el (element look), thin (speed style), huge, dim (less for a light palette), ld (the lead point, or null) and
// wings (the wing anchors, or null).
/**
 * One frame of count particles (a kit.part cell) streaming back from just in front of the user, along dir, to L behind it,
 * spiralling out from 0.5 to 1.2 × W as they go and fading in and out. Each loops at speed (varied by seed) and has a radius
 * near size.
 */
function streamWake(kit, cell, count, state, colorA, colorB, add, size, seed, speed = 0.05) {
  const { c: centre, dir: dir, side: side, W: width, fr: frame, a: alpha, L: length } = state;
  for (let i = 0; i < count; i++) {
    const speedJitter = kit.rnd(seed, i * 3),
      sizeJitter = kit.rnd(seed, i * 3 + 1),
      phase = (i / count + frame * speed * (0.7 + 0.6 * speedJitter)) % 1,
      angle = i * 2.4 + phase * 3,
      spread = width * (0.5 + 0.7 * phase),
      pos = centre
        .clone()
        .addScaledVector(dir, width * 0.8 - phase * (length + width))
        .addScaledVector(side, Math.cos(angle) * spread);
    ((pos.y += Math.sin(angle) * spread * 0.8),
      pos.y < 1 && (pos.y = 1),
      kit.part(cell, pos, size * (0.7 + 0.6 * sizeJitter), colorA, colorB, alpha * Math.min(1, 6 * phase) * (1 - phase), {
        add: add,
        rot: frame * 0.2 + i,
      }));
  }
}
/**
 * One frame of count particles (a kit.part cell) circling the user and rising from its feet to 1.25 × its height, the circle
 * narrowing from 1.6 to 1.1 × W and the particles fading as they rise.
 */
function risingSwirl(kit, cell, count, state, colorA, colorB, add, size, alphaScale = 1) {
  const { c: centre, W: width, H: height, fr: frame, a: alpha, z: z } = state,
    top = height * 1.25;
  for (let i = 0; i < count; i++) {
    const angle = frame * 0.24 + (i * 6.283) / count,
      rise = (frame * 1.3 + i * 11) % top,
      radius = width * (1.6 - (0.5 * rise) / top);
    kit.part(
      cell,
      vec3(centre.x + Math.cos(angle) * radius, z + 2 + rise, centre.z + Math.sin(angle) * radius),
      size,
      colorA,
      colorB,
      alpha * alphaScale * (1 - (0.6 * rise) / top),
      {
        add: add,
        rot: frame * 0.15 + i,
      },
    );
  }
}
/**
 * One frame of count flame licks standing in a turning ring around the user (0.95 × W out), each growing from 0.75 to 1.35 × its
 * height and fading as it grows; every third lick is tipColor and fainter.
 */
function flameRing(kit, state, colorA, colorB, tipColor, count = 8, alpha = 0.5) {
  const { c: centre, W: width, H: height, fr: frame, a: fade, z: z } = state;
  for (let i = 0; i < count; i++) {
    const angle = (i * 6.283) / count + frame * 0.06,
      phase = (frame * 0.06 + i * 0.37) % 1,
      flameHeight = height * (0.75 + 0.6 * phase);
    kit.lick(
      vec3(centre.x + Math.cos(angle) * width * 0.95, z + flameHeight * 0.5 + height * 0.06, centre.z + Math.sin(angle) * width * 0.95),
      width * 0.8,
      flameHeight,
      i % 3 ? colorA : tipColor,
      colorB,
      alpha * fade * (i % 3 ? 1 : 0.7) * (1 - phase * 0.7),
      0.25 + 0.55 * phase,
    );
  }
}
/**
 * One frame of count flame licks around the user's body, each drifting back along dir (up to 2.4 × W) and up as it loops, growing
 * and fading: flames streaming behind a runner. Every third lick is tipColor.
 */
function flameTrail(kit, state, palette, tipColor, count, alphaScale = 1) {
  const { c: centre, dir: dir, H: height, W: width, fr: frame } = state,
    alpha = state.a * alphaScale;
  for (let i = 0; i < count; i++) {
    const phase = (frame * 0.08 + i * 0.29) % 1,
      angle = i * 2.4,
      radius = width * (0.62 + 0.22 * Math.sin(i * 1.7)),
      pos = vec3(
        centre.x + Math.cos(angle) * radius,
        centre.y + Math.sin(i * 1.3) * height * 0.32 + phase * height * 0.4,
        centre.z + Math.sin(angle) * radius,
      ).addScaledVector(dir, -phase * width * 2.4);
    kit.lick(
      pos,
      width * 0.95 * (1 - phase * 0.45),
      height * (0.65 + 0.55 * phase),
      i % 3 ? palette[0] : tipColor,
      palette[3],
      0.4 * alpha * (1 - phase),
      0.2 + 0.6 * phase,
    );
  }
}
/**
 * One frame of a steel sheen on the user: two white glints sliding across its body from one side to the other (high to low),
 * and a flat ring of light rising up its body, both swelling and fading as they go.
 */
function steelSheen(kit, state, palette, alpha) {
  const { c: centre, side: side, H: height, W: width, fr: frame } = state;
  for (let i = 0; i < 2; i++) {
    const phase = (frame * 0.05 + i * 0.5) % 1,
      swell = Math.sin(phase * Math.PI),
      pos = centre.clone().addScaledVector(side, (phase - 0.5) * width * 1.7);
    ((pos.y += (0.5 - phase) * height * 0.55 + height * 0.12),
      kit.part('glint', pos, 5 + 7 * swell, WHITE, palette[1], 0.85 * alpha * swell, {
        add: true,
        rot: 0.35 + i,
      }));
  }
  const ringPhase = (frame * 0.035) % 1;
  kit.shape(
    'ring',
    vec3(centre.x, centre.y - height * 0.45 + height * 0.95 * ringPhase, centre.z),
    [width * 1.05, 1, width * 1.05],
    null,
    palette[1],
    palette[0],
    0.3 * alpha * Math.sin(ringPhase * Math.PI),
    {
      add: true,
      mode: 0,
      head: 9,
      tail: -9,
      scroll: 1,
      tileU: 1,
      tileV: 1,
      seed: 0,
      hot: 0.2,
      erode: 0.2,
    },
  );
}
/**
 * One frame of the move's element look around the user (state.a sets its strength), different while it runs at the target
 * (going). opts.blaze adds a flame trail (flameTrail) while going, whatever the element. By element:
 * - fire and dragon: a ring of flame licks (flameRing) and sparks rising round it; going, also a flame puff left behind every
 *   other frame, a smoke puff every sixth frame near the ground, a flame trail and embers; dragon, going, two trails circling the
 *   run line.
 * - water: going, a water sheath (a cone from L behind it to just ahead), a bubble round the body, a ring of drops at its front,
 *   drops streaming back (streamWake), two wake lines on the ground and spray puffs behind every other frame; not going, drops
 *   rising round it (risingSwirl) and a pool at its feet.
 * - electric: two bolts out of the body and flares flickering round it; going, also a bolt to the ground (low down), one back
 *   along the run, sparks and a bloom; opts.spark, an electric orb at the lead point shooting four small bolts.
 * - wind: speed style, wisps streaming back while going; otherwise, going or in the air, two wind blades sweeping back from its
 *   sides and, going, wisps and feathers streaming back; on the ground and not going, wisps rising round it.
 * - steel: streaks rising round it and the steel sheen (steelSheen); with opts.head false, flares flickering round it; else a
 *   solid steel spike out of the lead point (or the face) along the run, with a glint running up it and a flare at its tip,
 *   and, going, a ring round it.
 * - ground: on or near the ground, chunks bouncing round its feet (thrown back while going); not going, dust puffs too.
 * - ice: a frost streak on the ground from where it started, snow streaming back (going) or rising (not), five ice shards
 *   circling it.
 * - grass: a green streak on the ground from where it started, leaves streaming back (going) or rising (not).
 * - psychic: three rings moving out ahead of the lead point (or the face), a shell and a bloom there.
 * - plain: nothing.
 */
function drawElementAura(kit, use, opts, palette, element, state) {
  const { c: centre, dir: dir, side: side, R: radius, H: height, W: width, a: alpha, going: going, fr: frame, z: z, L: length } = state,
    user = use.f,
    seed = use.seed,
    data = use.data;
  switch ((opts.blaze && going && flameTrail(kit, state, palette, palette[1], 7, 0.8), element)) {
    case 'fire':
    case 'dragon': {
      // Yellow for fire, orange for dragon: flame tips, sparks and embers.
      const bright = element === 'fire' ? [255, 226, 120] : [255, 170, 96];
      if ((flameRing(kit, state, palette[0], palette[3], bright, going ? 5 : 7, going ? 0.3 : 0.36), going && frame % 2 === 0)) {
        // A flame puff left behind the runner: it rises 0.5 a frame and fades over 18 frames.
        const behind = centre.clone().addScaledVector(dir, -width * 0.7);
        kit.spawn(18, (progress, age, spawnSeed) =>
          kit.flame(
            vec3(
              behind.x + kit.srnd(spawnSeed, 1) * width * 0.6,
              behind.y + kit.srnd(spawnSeed, 2) * height * 0.3 + age * 0.5,
              behind.z + kit.srnd(spawnSeed, 3) * width * 0.6,
            ),
            width * 0.7 * (1 - progress * 0.4),
            progress < 0.3 ? palette[1] : palette[0],
            palette[3],
            0.36 * (1 - progress),
            0.2 + progress * 0.75,
            spawnSeed,
          ),
        );
      }
      going &&
        frame % 6 === 0 &&
        z < 8 &&
        kit.billow(vec3(centre.x - dir.x * width, 3, centre.z - dir.z * width), 1, width * 0.6, SMOKE[0], SMOKE[1], 30, 4, 0.5, 0.5);
      // Sparks rising round it to 1.7 × its height (left behind along the run while going).
      for (let i = 0; i < 7; i++) {
        const rise = (frame * 1.4 + i * 13) % (height * 1.7),
          angle = i * 2.1 + frame * 0.05;
        kit.part(
          'dot',
          vec3(
            centre.x + Math.cos(angle) * width * 1.1 - (going ? dir.x * rise * 0.8 : 0),
            z + 2 + rise,
            centre.z + Math.sin(angle) * width * 1.1 - (going ? dir.z * rise * 0.8 : 0),
          ),
          1.3,
          bright,
          palette[0],
          alpha * (1 - rise / (height * 1.7)),
          {
            add: true,
          },
        );
      }
      if (
        (going &&
          (flameTrail(kit, state, palette, bright, element === 'fire' ? 9 : 4),
          frame % 5 === 0 &&
            kit.embers?.(centre, 3, [palette[0], bright, palette[2], palette[3]], 46, {
              spread: width * 0.8,
              rise: 0.45,
              size: 1.4,
              drift: dir.clone().multiplyScalar(-0.7),
            })),
        element === 'dragon' && going)
      )
        // Two trails circling the run line. This loop runs only while going, so the not-going values below (circling the
        // vertical, radius 1.35 × W, bobbing heights, life 18) are never used.
        for (let i = 0; i < 2; i++) {
          const angle = frame * 0.32 + i * Math.PI,
            [ringSide, ringUp] = sideAndUp(going ? dir : Y_AXIS),
            ringRadius = width * (going ? 1.2 : 1.35),
            pos = centre
              .clone()
              .addScaledVector(ringSide, Math.cos(angle) * ringRadius)
              .addScaledVector(ringUp, Math.sin(angle) * ringRadius);
          (going || (pos.y = z + height * 0.6 + Math.sin(frame * 0.11 + i * Math.PI) * height * 0.55),
            kit.trail('cR' + i + use.id, pos, width * 0.12, palette[0], palette[3], going ? 14 : 18));
        }
      break;
    }
    case 'water': {
      if (going) {
        (kit.shape(
          'cone',
          centre.clone().addScaledVector(dir, width * 1.2 - length),
          [width * 1.05, length, width * 1.05],
          yAxisTo(dir),
          palette[1],
          palette[3],
          0.4 * alpha,
          {
            add: false,
            mode: 1,
            tail: 0.02,
            scroll: -3.4,
            tileU: Math.max(1.2, length / 40),
            tileV: 1.5,
            seed: 0.4,
            hot: 0.2,
            erode: 0.42,
          },
        ),
          kit.shape('ball', centre, [width * 1.1, height * 0.6, width * 1.1], yAxisTo(dir), palette[1], palette[3], 0.26 * alpha, {
            add: false,
            mode: 2,
            scroll: 3,
            tileU: 2,
            tileV: 2,
            seed: 0.5,
            hot: 0.1,
            erode: 0.46,
          }));
        for (let i = 0; i < 6; i++) {
          const angle = i * 1.047 + frame * 0.4,
            [ringSide, ringUp] = sideAndUp(dir),
            pos = centre
              .clone()
              .addScaledVector(dir, width * 1.1)
              .addScaledVector(ringSide, Math.cos(angle) * width * 0.9)
              .addScaledVector(ringUp, Math.sin(angle) * width * 0.9);
          kit.part('drop', pos, 2.4, SPRAY[0], palette[0], 0.8 * alpha, {
            add: false,
            rot: Math.atan2(ringUp.y * Math.sin(angle), 1),
          });
        }
        if ((streamWake(kit, 'drop', 14, state, SPRAY[0], palette[0], false, 2.6, seed, 0.06), z < 6))
          // Two wake lines on the ground in a V, from just ahead of the user back and out to each side.
          for (const sign of [1, -1]) {
            const from = vec3(centre.x + state.flat.x * width, 0.7, centre.z + state.flat.z * width),
              to = vec3(
                from.x - state.flat.x * length * 1.3 + side.x * sign * width * 1.5,
                0.7,
                from.z - state.flat.z * length * 1.3 + side.z * sign * width * 1.5,
              );
            kit.crack(from, to, width * 0.7, SPRAY[0], palette[0], 0.6 * alpha, {
              erode: 0.36,
              hot: 0.2,
              scroll: 1.5,
            });
          }
        if (frame % 2 === 0) {
          const behind = centre.clone().addScaledVector(dir, -width * 0.8);
          kit.spawn(16, (progress, age, spawnSeed) =>
            kit.puff(
              vec3(
                behind.x + kit.srnd(spawnSeed, 1) * width * 0.7,
                Math.max(2, behind.y + kit.srnd(spawnSeed, 2) * height * 0.35),
                behind.z + kit.srnd(spawnSeed, 3) * width * 0.7,
              ),
              width * 0.7 * (0.7 + 0.7 * progress),
              SPRAY[0],
              SPRAY[1],
              0.5 * (1 - progress),
              0.2 + progress * 0.7,
              spawnSeed,
            ),
          );
        }
      } else
        (risingSwirl(kit, 'drop', 10, state, SPRAY[0], palette[0], false, 2.4),
          kit.pool(vec3(centre.x, z + 0.6, centre.z), width * 1.5, palette[1], palette[3], 0.4 * alpha, {
            erode: 0.35,
            scroll: 0.6,
          }));
      break;
    }
    case 'electric': {
      // The bolts' seeds change every other frame (frame >> 1), so each bolt holds its shape for two frames.
      if (going && z < 8) {
        // A bolt from low on the body to a random point on the ground behind the user.
        const angle = kit.rnd(frame >> 1, 20) * 6.283,
          groundPoint = vec3(
            centre.x + Math.cos(angle) * width * 1.7 - dir.x * width,
            0.8,
            centre.z + Math.sin(angle) * width * 1.7 - dir.z * width,
          );
        zig(
          kit,
          centre.clone().add(vec3(0, -height * 0.2, 0)),
          groundPoint,
          0.8,
          WHITE,
          palette[0],
          (frame >> 1) * 5 + 40,
          width * 0.3,
          3,
          0.8 * alpha,
        );
      }
      (going &&
        frame % 3 === 0 &&
        kit.sparks(centre, 3, 3.2, palette[2], palette[0], 14, {
          dir: dir.clone().negate(),
          spread: 1.2,
          len: 6,
          bounce: true,
        }),
        going && kit.bloom(centre, width * 1.6, palette[0], 0.12 * alpha));
      // Two bolts from the body out to random points round it.
      for (let i = 0; i < 2; i++) {
        const angle = kit.rnd(frame >> 1, i) * 6.283,
          tip = centre
            .clone()
            .add(vec3(Math.cos(angle) * width * 1.7, kit.srnd(frame >> 1, i + 5) * height * 0.6, Math.sin(angle) * width * 1.7));
        zig(
          kit,
          centre.clone().add(vec3(Math.cos(angle) * width * 0.4, 0, Math.sin(angle) * width * 0.4)),
          tip,
          going ? 1.25 : 0.9,
          WHITE,
          palette[0],
          (frame >> 1) * 7 + i,
          width * 0.3,
          4,
          0.95 * alpha,
        );
      }
      if (going) {
        const tail = centre
          .clone()
          .addScaledVector(dir, -length * 0.8)
          .add(vec3(0, kit.srnd(frame >> 1, 9) * height * 0.3, 0));
        zig(kit, centre, tail, 1, WHITE, palette[0], (frame >> 1) * 3, width * 0.4, 5, 0.8 * alpha);
      }
      if (opts.spark && state.ld) {
        // An electric orb just ahead of the lead point, pulsing, with four small bolts out of it (reaching further ahead while
        // going).
        const orbPos = state.ld.clone().addScaledVector(state.flat, radius * 0.3),
          pulse = 0.75 + 0.25 * Math.sin(frame * 1.3);
        (kit.bloom(orbPos, radius * 1.4, palette[0], 0.2 * alpha),
          kit.flare(orbPos, radius * (0.9 + 0.3 * pulse) * (going ? 1.2 : 0.8), palette[1], palette[0], 0.85 * alpha * pulse, frame * 0.3),
          kit.orb(orbPos, radius * 0.2, palette[1], palette[0], 0.8 * alpha, {
            scroll: 3,
            hot: 0.4,
          }));
        for (let i = 0; i < 4; i++) {
          const angle = kit.rnd(frame >> 1, i + 60) * 6.283,
            tip = orbPos
              .clone()
              .add(vec3(Math.cos(angle) * radius * 1.4, kit.srnd(frame >> 1, i + 66) * radius * 0.9, Math.sin(angle) * radius * 1.4))
              .addScaledVector(state.flat, radius * (going ? 0.9 : 0.3));
          zig(kit, orbPos, tip, 0.9, WHITE, palette[0], (frame >> 1) * 11 + i, radius * 0.25, 3, 0.9 * alpha);
        }
      }
      // Six flares round the body, each shown only while its flicker is above 0.2.
      for (let i = 0; i < 6; i++) {
        const flicker = Math.sin(frame * 0.9 + i * 2.3);
        if (flicker < 0.2) continue;
        const angle = i * 1.05 + frame * 0.11;
        kit.flare(
          vec3(
            centre.x + Math.cos(angle) * width * 1.2,
            centre.y + Math.sin(angle * 1.7 + i) * height * 0.4,
            centre.z + Math.sin(angle) * width * 1.2,
          ),
          3.2 * flicker,
          WHITE,
          palette[0],
          0.8 * alpha * flicker,
          i,
        );
      }
      break;
    }
    case 'wind': {
      if (opts.style === 'speed') going && streamWake(kit, 'wisp', 8, state, palette[1], palette[0], true, width * 0.45, seed, 0.07);
      else if (going || z > 6) {
        // Two wind blades, like swept-back wings, from beside the body out and back 2.7 and 2.3 × W, their tips bobbing.
        const sway = Math.sin(frame * 0.7) * 0.3,
          bladeFace = Y_AXIS.clone().addScaledVector(dir, 0.5).normalize();
        for (const sign of [1, -1]) {
          const from = centre
              .clone()
              .addScaledVector(side, sign * radius * 0.3)
              .addScaledVector(dir, width * 0.4),
            to = centre
              .clone()
              .addScaledVector(side, sign * width * 2.7)
              .addScaledVector(dir, -width * 2.3);
          ((to.y += width * (0.5 + sway)),
            kit.blade(from, to, width * 1.1, palette[1], palette[0], 0.45 * alpha, {
              face: bladeFace,
              hot: 0,
              scroll: 3,
              erode: 0.25,
            }),
            kit.blade(from, to.clone().addScaledVector(dir, -width * 0.6), width * 1.7, palette[0], palette[3], 0.28 * alpha, {
              face: bladeFace,
              hot: 0,
              scroll: 2,
              erode: 0.45,
            }));
        }
        going &&
          (streamWake(kit, 'wisp', 8, state, palette[1], palette[0], true, width * 0.45, seed, 0.07),
          streamWake(kit, 'feather', 6, state, FEATHER[0], palette[0], false, 3.4, seed + 5, 0.05));
      } else risingSwirl(kit, 'wisp', 8, state, palette[2], palette[0], true, width * 0.42);
      break;
    }
    case 'steel': {
      // opts.head false (Heavy Slam): no spike, flickering flares instead.
      if (opts.head === false) {
        for (let i = 0; i < 5; i++) {
          const rise = (frame * 2 + i * 13) % (height * 1.4);
          kit.streak(
            vec3(centre.x + Math.cos(i * 2.4) * width * 1.1, z + rise, centre.z + Math.sin(i * 2.4) * width * 1.1),
            Y_AXIS,
            8,
            1.3,
            palette[2],
            palette[0],
            0.6 * alpha * (1 - rise / (height * 1.4)),
          );
        }
        for (let i = 0; i < 4; i++) {
          const flicker = Math.sin(frame * 0.6 + i * 1.9);
          if (flicker < 0.3) continue;
          const angle = i * 1.7 + frame * 0.05;
          kit.flare(
            vec3(
              centre.x + Math.cos(angle) * width * 0.9,
              centre.y + Math.sin(i * 2.3) * height * 0.35,
              centre.z + Math.sin(angle) * width * 0.9,
            ),
            5 * flicker,
            WHITE,
            palette[1],
            0.7 * alpha * flicker,
            i,
          );
        }
        steelSheen(kit, state, palette, alpha);
        break;
      }
      // A steel spike just ahead of the lead point (or the face): a solid cone pointing along the run (level unless going) in a
      // wider, fainter glowing cone, 1.35 times bigger while going.
      const base = (state.ld ? state.ld.clone() : kit.head(user)).addScaledVector(state.flat, radius * 0.3),
        pulse = 0.6 + 0.4 * Math.sin(frame * 0.5),
        spikeDir = state.flat
          .clone()
          .setY(going ? dir.y : 0)
          .normalize(),
        grow = going ? 1.35 : 1,
        spikeQuat = yAxisTo(spikeDir);
      (kit.shape(
        'cone',
        base,
        [radius * 0.75 * grow, radius * 1.6 * grow, radius * 0.75 * grow],
        spikeQuat,
        palette[1],
        palette[3],
        0.95 * alpha,
        {
          add: false,
          mode: 4,
          tileU: 1,
          tileV: 2,
          seed: 0.3,
          hot: 0,
          erode: 0,
        },
      ),
        kit.shape(
          'cone',
          base.clone().addScaledVector(spikeDir, -radius * 0.1),
          [radius * 0.95 * grow, radius * 1.85 * grow, radius * 0.95 * grow],
          spikeQuat,
          palette[1],
          palette[3],
          0.32 * alpha,
          {
            add: true,
            mode: 2,
            head: 1.2,
            tail: -0.3,
            tileU: 1.5,
            tileV: 1.5,
            scroll: 2,
            seed: 0.6,
            hot: 0.1,
            erode: 0.2,
          },
        ));
      const glintPhase = (frame * 0.08) % 1;
      (kit.part(
        'glint',
        base.clone().addScaledVector(spikeDir, radius * 1.6 * grow * glintPhase),
        5 + 5 * Math.sin(glintPhase * Math.PI),
        WHITE,
        palette[1],
        0.85 * alpha * Math.sin(glintPhase * Math.PI),
        {
          add: true,
          rot: 0.2,
        },
      ),
        going &&
          drawRing(
            kit,
            base.clone().addScaledVector(spikeDir, radius * 1.2 * grow),
            spikeDir,
            radius * (0.9 + 0.25 * Math.sin(frame * 0.7)),
            radius * 0.14,
            palette[1],
            palette[0],
            palette[3],
            0.6 * alpha,
          ),
        kit.flare(
          base.clone().addScaledVector(state.flat, radius * 1.6 * grow),
          4 + 3 * pulse,
          WHITE,
          palette[1],
          0.6 * alpha * pulse,
          frame * 0.1,
        ));
      for (let i = 0; i < 5; i++) {
        const rise = (frame * 2 + i * 13) % (height * 1.4);
        kit.streak(
          vec3(centre.x + Math.cos(i * 2.4) * width * 1.1, z + rise, centre.z + Math.sin(i * 2.4) * width * 1.1),
          Y_AXIS,
          8,
          1.3,
          palette[2],
          palette[0],
          0.6 * alpha * (1 - rise / (height * 1.4)),
        );
      }
      steelSheen(kit, state, palette, alpha);
      break;
    }
    case 'ground': {
      if (z > 6) break;
      // Seven chunks hopping round the feet; while going they drift back along the run as they hop.
      for (let i = 0; i < 7; i++) {
        const random = kit.rnd(seed, i),
          phase = (frame * 0.07 + random) % 1,
          angle = i * 0.9,
          distance = width * (0.9 + 0.5 * kit.rnd(seed, i + 20));
        kit.part(
          'chunk',
          vec3(
            centre.x + Math.cos(angle) * distance - (going ? dir.x * phase * width * 3 : 0),
            1.5 + Math.sin(phase * Math.PI) * (6 + 6 * random),
            centre.z + Math.sin(angle) * distance - (going ? dir.z * phase * width * 3 : 0),
          ),
          1.8 + 1.6 * random,
          GRAVEL[0],
          GRAVEL[1],
          alpha,
          {
            add: false,
            rot: angle + frame * 0.2,
          },
        );
      }
      if (!going)
        for (let i = 0; i < 4; i++) {
          const angle = i * 1.57 + frame * 0.04;
          kit.puff(
            vec3(centre.x + Math.cos(angle) * width * 1.2, 3, centre.z + Math.sin(angle) * width * 1.2),
            5,
            DUST[0],
            DUST[1],
            0.4 * alpha,
            0.35 + 0.15 * Math.sin(frame * 0.3 + i),
            i,
          );
        }
      break;
    }
    case 'ice': {
      // data.g0: the user's feet on the first live frame (see charge's frame hook).
      const start = data.g0;
      if (start && z < 8) {
        const here = vec3(centre.x, 0.6, centre.z);
        kit.crack(vec3(start.x, 0.6, start.z), here, width * 1.3, SNOW[0], SNOW[1], 0.65 * alpha, {
          erode: 0.46,
          hot: 0.2,
        });
      }
      going
        ? streamWake(kit, 'snow', 12, state, WHITE, SNOW[1], false, 2.8, seed, 0.06)
        : risingSwirl(kit, 'snow', 10, state, WHITE, SNOW[1], false, 2.6);
      for (let i = 0; i < 5; i++) {
        const angle = frame * 0.3 + i * 1.257;
        kit.part(
          'shard',
          vec3(
            centre.x + Math.cos(angle) * width * 1.3,
            centre.y + Math.sin(angle * 1.3 + i) * height * 0.3,
            centre.z + Math.sin(angle) * width * 1.3,
          ),
          3,
          palette[2],
          palette[0],
          0.9 * alpha,
          {
            add: true,
            w: 3.4,
            h: 8,
            rot: angle,
          },
        );
      }
      break;
    }
    case 'grass': {
      const start = data.g0;
      (start &&
        z < 8 &&
        kit.crack(vec3(start.x, 0.6, start.z), vec3(centre.x, 0.6, centre.z), width * 1.5, LEAF[0], LEAF[1], 0.75 * alpha, {
          erode: 0.44,
          hot: 0.1,
        }),
        going
          ? streamWake(kit, 'leaf', 14, state, LEAF[0], LEAF[1], false, 3, seed, 0.06)
          : risingSwirl(kit, 'leaf', 10, state, LEAF[0], LEAF[1], false, 2.8));
      break;
    }
    case 'psychic': {
      const base = state.ld ? state.ld.clone() : kit.head(user);
      for (let i = 0; i < 3; i++) {
        const phase = (frame * 0.045 + i / 3) % 1;
        kit.part(
          'ring',
          base.clone().addScaledVector(state.flat, radius * (0.4 + (going ? 2.2 : 0.8) * phase)),
          radius * (0.5 + 1.1 * phase),
          palette[2],
          palette[0],
          0.9 * alpha * (1 - phase),
          {
            add: true,
          },
        );
      }
      (kit.shell(base, radius * 0.95, palette[1], palette[0], 0.25 * alpha, {
        scroll: 2,
        erode: 0.3,
        hot: 0,
      }),
        kit.bloom(base, radius * 1.4, palette[0], 0.12 * alpha));
      break;
    }
  }
}
/**
 * One frame of the run at the target (going). Its strength is state.a × state.dim × RUSH_STRENGTH, less near the target (down to
 * 45% for opts.always, else 64%). The front is just ahead of the lead point (not for speed style), else 1.25 × W ahead of the
 * body centre.
 * - Unless speed style or spinning, and while not heading steeply up: an energy cone from L behind the front to the front, a
 *   thinner one inside it and (not for steel) a flat shield at the front.
 * - Unless spinning: a ring round the front (smaller for speed style) that sheds a ring sliding back every fourth frame (not in
 *   lite mode), and eight streaks round it slanting in toward the front.
 * - Skid marks on the ground (skidMark), unless opts.noScar or the ice or grass look (which draw their own streak).
 * - Speed style: a long streak through the user, a thinner hot one, and a fading tube from last frame's body centre to this
 *   frame's, so the path leaves a line behind.
 * - Trails from the lead point (or above the body centre) and from the two wings (or the two sides); a flare at the front, a
 *   bloom, a light and a glow on the ground; ten speed lines behind it.
 * - opts.spiral: four arcs spinning round the run line behind the front. opts.jaws: dragon jaws, upper and lower, opening and
 *   closing round the front, with two yellow eyes. opts.fins: two fins sweeping back, out and up from the front.
 * - Near the ground, every fourth frame, a dust puff kicked up behind.
 */
function drawRush(kit, use, opts, palette, state) {
  const { c: centre, dir: dir, side: side, R: radius, H: height, W: width, fr: frame, m: motion, L: length } = state,
    distance = use.t ? centre.distanceTo(kit.body(use.t)) : 999,
    // 0 next to the target, 1 far from it; for a def without always, never under 0.35.
    farness = opts.always
      ? clamp01((distance - width) / (width * 2.5 + (use.t?.radius || 12)))
      : 0.35 + 0.65 * clamp01((distance - width * 0.6) / (width * 1.4 + (use.t?.radius || 12))),
    alpha = state.a * state.dim * (RUSH_STRENGTH[state.el] ?? 1) * (0.45 + 0.55 * farness),
    id = use.id,
    isSpeed = opts.style === 'speed',
    lead = state.ld && !isSpeed ? state.ld : null,
    front = lead ? lead.clone().addScaledVector(dir, radius * 0.45) : centre.clone().addScaledVector(dir, width * 1.25),
    back = centre.clone().addScaledVector(dir, width * 1.25 - length),
    frontSize = lead ? Math.max(radius * 0.85, width * 0.62) : width;
  if (!isSpeed && !opts.spin && dir.y < 0.6) {
    const span = front.clone().sub(back),
      coneLength = Math.max(width, span.length()),
      coneDir = span.normalize(),
      coneQuat = yAxisTo(coneDir);
    (kit.shape('cone', back, [width * 1.25, coneLength, width * 1.25], coneQuat, palette[0], palette[3], 0.55 * alpha, {
      add: true,
      mode: 2,
      tail: 0.02,
      head: 1.2,
      scroll: -3.2,
      tileU: Math.max(1.2, coneLength / 44),
      tileV: 1.5,
      erode: 0.36,
      hot: 0,
      seed: 0.2,
    }),
      kit.shape(
        'cone',
        back.clone().addScaledVector(coneDir, coneLength * 0.3),
        [width * 0.8, coneLength * 0.74, width * 0.8],
        coneQuat,
        palette[1],
        palette[0],
        0.3 * alpha,
        {
          add: true,
          mode: 2,
          tail: 0.02,
          head: 1.2,
          scroll: -4.8,
          tileU: Math.max(1.2, coneLength / 38),
          tileV: 1.5,
          erode: 0.42,
          hot: 0.1,
          seed: 0.7,
        },
      ),
      state.el !== 'steel' &&
        kit.shape(
          'ball',
          front.clone().addScaledVector(dir, -frontSize * 0.3),
          [frontSize * 1.1, frontSize * 1.1, frontSize * 0.4],
          zAxisTo(dir),
          palette[1],
          palette[0],
          0.24 * alpha,
          {
            add: true,
            mode: 2,
            scroll: 2.2,
            tileU: 2,
            tileV: 2,
            seed: 0.1,
            hot: 0,
            erode: 0.2,
          },
        ));
  }
  const [ringSide, ringUp] = sideAndUp(dir),
    ringRadius = frontSize * (isSpeed ? 0.75 : 1.2) * (opts.huge ? 1.2 : 1);
  if (!opts.spin) {
    if (
      (drawRing(
        kit,
        front.clone().addScaledVector(dir, -frontSize * 0.2),
        dir,
        ringRadius,
        width * 0.15,
        palette[1],
        palette[0],
        palette[3],
        0.55 * alpha,
        {
          scroll: 2.5,
        },
      ),
      kit.hoop && frame % 4 === 0 && !kit.lite)
    ) {
      const from = front.clone(),
        ringDir = dir.clone(),
        startRadius = ringRadius * 0.9,
        colors = palette,
        strength = alpha;
      kit.spawn(12, (progress) =>
        kit.hoop(
          from.clone().addScaledVector(ringDir, -width * 1.1 * progress),
          ringDir,
          startRadius * (1 + 0.9 * easeOut(progress)),
          startRadius * 0.15 * (1 - progress) + 0.6,
          colors[1],
          colors[0],
          0.5 * strength * (1 - progress) ** 1.3,
          {
            erode: progress * 0.5,
            hot: 0.15,
            scroll: 1.5,
          },
        ),
      );
    }
    // Eight streaks round the front ring, slanting in toward the front, like air parting round it.
    for (let i = 0; i < 8; i++) {
      const angle = i * 0.785 + frame * 0.2,
        outward = ringSide.clone().multiplyScalar(Math.cos(angle)).addScaledVector(ringUp, Math.sin(angle)),
        streakLength = width * (1.3 + 0.9 * kit.rnd(frame, i + 40)),
        streakDir = dir.clone().addScaledVector(outward, -0.5).normalize(),
        pos = front
          .clone()
          .addScaledVector(outward, ringRadius * 0.7)
          .addScaledVector(dir, -width * 0.25);
      kit.streak(pos.addScaledVector(streakDir, -streakLength * 0.5), streakDir, streakLength, 1.3, palette[2], palette[0], 0.55 * alpha);
    }
  }
  !opts.noScar && state.el !== 'ice' && state.el !== 'grass' && skidMark(kit, use, palette, state);
  const lineLength = Math.min(130, 30 + motion.sp3 * 2.6);
  if (isSpeed) {
    kit.streak(
      centre.clone().addScaledVector(dir, radius * 0.5 - lineLength * 0.5),
      dir,
      lineLength,
      Math.min(width * 0.7, 12),
      palette[1],
      palette[0],
      0.5,
    );
    // A tube over the stretch run since the last frame, fading over 13 frames: one each frame makes a line along the path.
    const from = use.data.pc.clone(),
      to = centre.clone(),
      tubeRadius = Math.min(2.2, width * 0.14);
    kit.spawn(13, (progress) => {
      (kit.tube(from, to, tubeRadius * (1 - progress * 0.7), palette[1], palette[0], 0.55 * (1 - progress), {
        hot: 0.1,
        scroll: 5,
      }),
        kit.tube(from, to, tubeRadius * 1.9, palette[0], palette[3], 0.22 * (1 - progress), {
          erode: 0.35 + 0.5 * progress,
          scroll: 3,
          hot: 0,
        }));
    });
  }
  isSpeed &&
    kit.streak(
      centre.clone().addScaledVector(dir, radius * 0.5 - lineLength * 0.33),
      dir,
      lineLength * 0.66,
      Math.min(width * 0.36, 5),
      palette[2],
      palette[1],
      0.7,
    );
  const wings = state.wings;
  (kit.trail(
    'cA' + id,
    lead ? lead.clone() : centre.clone().add(vec3(0, height * 0.36, 0)),
    width * (isSpeed ? 0.12 : 0.2),
    palette[1],
    palette[0],
    18,
  ),
    kit.trail(
      'cB' + id,
      wings ? wings[0].clone() : centre.clone().addScaledVector(side, width * 0.75),
      width * 0.15,
      palette[0],
      palette[3],
      22,
    ),
    kit.trail(
      'cC' + id,
      wings ? wings[1].clone() : centre.clone().addScaledVector(side, -width * 0.75),
      width * 0.15,
      palette[0],
      palette[3],
      22,
    ),
    kit.flare(front, 4 + width * 0.15, palette[2], palette[1], 0.55 * alpha, frame * 0.3),
    kit.bloom(centre, width * 1.1, palette[0], 0.07 * alpha),
    kit.light(centre, palette[1], 0.75 * alpha, 95),
    kit.glowPool?.(vec3(centre.x, 0.5, centre.z), width * 2.2, palette[0], 0.22 * alpha));
  // Ten speed lines behind the user, 22–62 long, placed anew each frame.
  for (let i = 0; i < 10; i++) {
    const streakLength = 22 + 40 * kit.rnd(frame, i + 20);
    kit.streak(
      centre
        .clone()
        .addScaledVector(side, kit.srnd(frame, i) * width * 1.5)
        .add(vec3(0, kit.srnd(frame, i + 9) * height * 0.5, 0))
        .addScaledVector(dir, -radius - streakLength * 0.5),
      dir,
      streakLength,
      1.7,
      palette[2],
      palette[0],
      0.75 * alpha,
    );
  }
  if (opts.spiral)
    for (let i = 0; i < 4; i++)
      kit.slash(
        front.clone().addScaledVector(dir, -length * (0.12 + 0.2 * i)),
        roll(zAxisTo(dir), frame * 0.55 * (i % 2 ? 1 : -1) + i * 1.3),
        width * (0.55 + 0.3 * i),
        i % 2 ? palette[2] : palette[1],
        palette[0],
        0.6 * alpha,
        {
          head: 0.85,
          tail: 0.1,
          hot: 0.3,
          scroll: 3,
        },
      );
  if (opts.jaws) {
    // Each jaw: a dark blade under a glowing one, from behind the head (or body) to 1.6 × its size past the front, opening by
    // 0.35–0.85 of that size.
    const [, across] = sideAndUp(dir),
      jawUp = across.y < 0 ? across.clone().negate() : across,
      open = 0.6 + 0.25 * Math.sin(frame * 0.5),
      base = lead || centre,
      jawSize = lead ? Math.max(radius, width * 0.8) : width;
    for (const sign of [1, -1]) {
      const from = base
          .clone()
          .addScaledVector(dir, -jawSize * 0.9)
          .addScaledVector(jawUp, sign * jawSize * 0.3),
        to = front
          .clone()
          .addScaledVector(dir, jawSize * 1.6)
          .addScaledVector(jawUp, sign * jawSize * open * 1.2);
      (kit.blade(
        from.clone().addScaledVector(dir, -jawSize * 0.2),
        to.clone().addScaledVector(dir, jawSize * 0.15),
        jawSize * 1.25,
        palette[3],
        [30, 8, 80],
        0.55 * alpha,
        {
          face: side,
          hot: 0,
          scroll: 2,
          erode: 0.3,
          add: false,
        },
      ),
        kit.blade(from, to, jawSize * 0.85, palette[1], palette[0], 0.7 * alpha, {
          face: side,
          hot: 0.15,
          scroll: 3,
        }));
    }
    // The eyes.
    for (const sign of [1, -1])
      kit.flare(
        base
          .clone()
          .addScaledVector(dir, jawSize * 0.1)
          .addScaledVector(jawUp, jawSize * 0.45)
          .addScaledVector(side, sign * jawSize * 0.4),
        4.2,
        [255, 220, 120],
        palette[1],
        0.85 * alpha,
        frame * 0.2,
      );
  }
  // Fins from the front back along nearly the whole trail, 1.5 × W out to each side and 0.9 × W up.
  if (opts.fins)
    for (const sign of [1, -1]) {
      const tip = front
        .clone()
        .addScaledVector(dir, -length * 0.95)
        .addScaledVector(side, sign * width * 1.5);
      ((tip.y += width * 0.9),
        kit.blade(front, tip, width * 0.6, palette[2], palette[0], 0.7 * alpha, {
          face: side.clone().multiplyScalar(sign).add(Y_AXIS).normalize(),
          hot: 0.4,
          scroll: 3,
        }));
    }
  state.z < 5 &&
    frame % 4 === 0 &&
    kit.billow(
      vec3(centre.x - dir.x * width, 2.5, centre.z - dir.z * width),
      2,
      width * 0.45,
      DUST[0],
      DUST[1],
      24,
      width * 0.6,
      0.3,
      0.55,
    );
}
/**
 * Skid marks under a user running on the ground. Each time it is max(24, 1.5 × W) away from the last mark point (data.sc), a
 * mark is laid over that stretch: a stretched splat decal and, unless thin, a cracks decal at its end; without kit.decal, a crack
 * strip. Marks are the palette's dark colour mixed 88% toward DARK_SOIL (dark blue for water) and fade over 66 frames (44 when
 * thin). For fire, electric and huge defs a glowing strip lies on the mark for its first 40% (not for water). Unless thin, a dust
 * (or spray) puff at its end and, every other mark and not for water, a little gravel. In the air (z over 6) the mark point is
 * dropped; a stretch over 150 long (a jump of place) gets no mark.
 */
function skidMark(kit, use, palette, state) {
  const data = use.data,
    centre = state.c,
    thin = state.thin,
    element = state.el;
  if (state.z > 6) {
    data.sc = null;
    return;
  }
  const here = vec3(centre.x, 0.62, centre.z);
  if (!data.sc) {
    data.sc = here;
    return;
  }
  const distance = Math.hypot(here.x - data.sc.x, here.z - data.sc.z),
    step = Math.max(24, state.W * 1.5);
  if (distance < step) return;
  const from = data.sc,
    to = here;
  if (((data.sc = here), distance > 150)) return;
  const count = (data.scN = (data.scN || 0) + 1),
    width = state.W * (thin ? 0.32 : 0.72) * (state.huge ? 1.25 : 1),
    isWater = element === 'water',
    colors = isWater
      ? [
          [44, 74, 100],
          [16, 28, 44],
        ]
      : [mixColor(palette[3], DARK_SOIL[0], 0.88), DARK_SOIL[1]],
    life = thin ? 44 : 66,
    seed = kit.rnd(use.seed, count) * 3,
    glowFor = element === 'fire' || element === 'electric' || state.huge ? 0.4 : 0,
    middle = vec3((from.x + to.x) / 2, 0.64, (from.z + to.z) / 2),
    angle = -Math.atan2(to.z - from.z, to.x - from.x);
  (kit.spawn(life, (progress) => {
    (kit.decal
      ? (kit.decal(middle, distance * 0.55, 'splat', colors[0], colors[1], 0.45 * (1 - progress * progress), {
          rot: angle,
          h: Math.max(width * 0.9, distance * 0.4),
          erode: 0.3 + 0.5 * progress,
        }),
        thin ||
          kit.decal(vec3(to.x, 0.66, to.z), width * 0.9, 'cracks', colors[0], colors[1], 0.55 * (1 - progress * progress), {
            rot: seed * 2,
            erode: 0.2 + 0.5 * progress,
          }))
      : kit.crack(from, to, width * (1.15 - 0.3 * progress), colors[0], colors[1], 0.5 * (1 - progress * progress), {
          erode: 0.38 + 0.4 * progress,
          hot: 0,
          seed: seed,
        }),
      progress < glowFor &&
        !isWater &&
        kit.crack(vec3(from.x, 0.8, from.z), vec3(to.x, 0.8, to.z), width * 0.3, palette[1], palette[0], 0.7 * (1 - progress / glowFor), {
          add: true,
          hot: 0.2,
          erode: 0.45 + (0.4 * progress) / glowFor,
          scroll: 1.4,
          seed: seed,
        }));
  }),
    thin ||
      kit.billow(
        vec3(to.x, 2.5, to.z),
        2,
        state.W * 0.45,
        isWater ? SPRAY[0] : DUST[0],
        isWater ? SPRAY[1] : DUST[1],
        26,
        state.W * 0.5,
        0.3,
        0.5,
      ),
    !thin &&
      !isWater &&
      count % 2 &&
      kit.debris(vec3(to.x, 1.5, to.z), 2, 1.5, GRAVEL[0], GRAVEL[1], 26, {
        size: 1.6 * (state.huge ? 1.4 : 1),
        up: 0.9,
        bounce: 0.4,
      }));
}
// One frame of two glowing horns from the user's brow (halfway to the crown), pointing forward along the run, out and up: each a
// bright blade over a longer, wider, fainter one.
function drawHorns(kit, use, palette, state) {
  const { side: side, R: radius, a: alpha } = state,
    flat = state.flat,
    brow = browPoint(kit, use.f, 0.5);
  for (const sign of [1, -1]) {
    const face = side.clone().multiplyScalar(sign).add(Y_AXIS).normalize(),
      root = brow.clone().addScaledVector(side, sign * radius * 0.45),
      tip = brow
        .clone()
        .addScaledVector(side, sign * radius * 1.2)
        .addScaledVector(flat, radius * 2.4);
    ((tip.y += radius * 1.1),
      kit.blade(root, tip, radius * 0.7, palette[2], palette[0], 0.8 * alpha, {
        face: face,
        hot: 0.4,
        scroll: 3,
      }),
      kit.blade(root, tip.clone().addScaledVector(flat, radius * 0.5), radius * 1.2, palette[0], palette[3], 0.4 * alpha, {
        face: face,
        hot: 0,
        scroll: 2,
        erode: 0.3,
      }));
  }
}
/**
 * One frame of a drill pointing along dir from the lead point (else from the face when opts.head is set, else from the body
 * centre): a glowing cone 2 × width long (2.8 × while going; width is W, at most 19), a thin bright cone inside it and a wider
 * faint one round it, five arcs spinning round it along its length (its thread, smaller toward the tip), a flare at the tip and,
 * while going, two trails circling its base. Fainter for a light palette (state.dim), except the flare.
 */
function drawDrill(kit, use, opts, palette, state) {
  const { c: centre, dir: dir, R: radius, a: alpha, fr: frame, going: going } = state,
    width = Math.min(state.W, 19),
    user = use.f,
    base = state.ld
      ? state.ld.clone().addScaledVector(dir, radius * 0.1)
      : (opts.head ? kit.head(user) : centre.clone()).addScaledVector(dir, radius * 0.3),
    length = width * (going ? 2.8 : 2),
    spin = frame * 0.9,
    ringQuat = zAxisTo(dir),
    coneQuat = yAxisTo(dir);
  (kit.shape('cone', base, [width * 0.9, length, width * 0.9], coneQuat, palette[0], palette[3], 0.42 * alpha * state.dim, {
    add: true,
    mode: 2,
    head: 1.2,
    tail: -0.3,
    scroll: 6,
    tileU: 2,
    tileV: 2,
    hot: 0,
    erode: 0.2,
    seed: (frame * 0.13) % 1,
  }),
    kit.cone(base, dir, width * 0.22, length * 1.05, palette[1], palette[0], 0.5 * alpha * state.dim, {
      scroll: 7,
      tileU: 2,
      hot: 0.2,
      erode: 0.1,
    }),
    kit.shape(
      'cone',
      base.clone().addScaledVector(dir, -length * 0.1),
      [width * 1.25, length * 1.05, width * 1.25],
      coneQuat,
      palette[0],
      palette[3],
      0.24 * alpha * state.dim,
      {
        add: true,
        mode: 2,
        head: 1.2,
        tail: -0.3,
        scroll: 4,
        tileU: 1.5,
        tileV: 1.5,
        hot: 0,
        erode: 0.42,
        seed: (frame * 0.07) % 1,
      },
    ));
  for (let i = 0; i < 5; i++) {
    const share = i / 5;
    kit.slash(
      base.clone().addScaledVector(dir, length * (0.05 + 0.8 * share)),
      roll(ringQuat, spin + i * 1.25),
      width * (1.15 - 0.95 * share),
      i % 2 ? palette[0] : palette[1],
      i % 2 ? palette[3] : palette[0],
      0.36 * alpha * state.dim,
      {
        head: 0.9,
        tail: 0.15,
        hot: 0,
        scroll: 4,
      },
    );
  }
  // The same two axes as sideAndUp(dir), worked out here.
  const side = vec3().crossVectors(dir, Y_AXIS);
  (side.lengthSq() < 0.01 && side.set(1, 0, 0), side.normalize());
  const up = vec3().crossVectors(dir, side);
  if (going)
    for (let i = 0; i < 2; i++) {
      const angle = spin * 0.7 + i * Math.PI;
      kit.trail(
        'cD' + i + use.id,
        base
          .clone()
          .addScaledVector(side, Math.cos(angle) * width)
          .addScaledVector(up, Math.sin(angle) * width),
        width * 0.14,
        palette[1],
        palette[0],
        14,
      );
    }
  kit.flare(base.clone().addScaledVector(dir, length), 4 + 2 * Math.sin(frame), WHITE, palette[1], 0.6 * alpha, frame * 0.4);
}
/**
 * One frame of a spinning user (opts.spin; 'drill' is drawDrill's).
 * - 'wheel': it rolls like a wheel standing along the run: three arcs and a wider dark one turning round the body centre, a rim
 *   ring (drawRing) and an inner hoop, four spokes and six streaks along the rim; while going near the ground, every other frame,
 *   embers (fire) or gravel, and sparks, thrown back from where it touches the ground.
 * - 'top' (any other value): it spins like a top: three flat arcs stacked up its body turning in turn, two wide dark ones, a wave
 *   at its feet, a dark funnel narrowing from above its head down to its feet, a ring round its middle and eight streaks circling
 *   it; near the ground, every third frame, sparks thrown off at its feet.
 */
function drawSpin(kit, use, opts, palette, state) {
  const { c: centre, R: radius, H: height, W: width, a: alpha, fr: frame, z: z } = state;
  if (opts.spin === 'wheel') {
    // Turns +x to the run direction, so an arc drawn in its x-y plane stands upright along the run.
    const wheelQuat = new THREE.Quaternion().setFromUnitVectors(X_AXIS, state.flat),
      wheelRadius = Math.max(width, height * 0.55) * 1.15,
      turn = -frame * 0.5;
    for (let i = 0; i < 3; i++)
      kit.slash(centre, roll(wheelQuat, turn + i * 2.094), wheelRadius * (1 + 0.12 * i), palette[1], palette[0], 0.6 * alpha * state.dim, {
        head: 0.8,
        tail: 0.1,
        hot: i ? 0 : 0.3,
        scroll: 3,
      });
    kit.slash(centre, roll(wheelQuat, turn * 0.6), wheelRadius * 1.3, palette[0], palette[3], 0.4 * alpha * state.dim, {
      head: 1.2,
      tail: -0.3,
      hot: 0,
      scroll: 2,
      erode: 0.35,
    });
    const side = state.side,
      flat = state.flat,
      axle = side.clone(),
      spokeTurn = -frame * 0.42;
    (drawRing(kit, centre, axle, wheelRadius * 1.12, wheelRadius * 0.2, palette[1], palette[0], palette[3], 0.75 * alpha * state.dim, {
      scroll: 4,
      hot: 0.2,
    }),
      kit.hoop(centre, axle, wheelRadius * 0.92, wheelRadius * 0.08, palette[2], palette[1], 0.5 * alpha * state.dim, {
        hot: 0.3,
        scroll: 5,
        erode: 0.15,
      }));
    for (let i = 0; i < 4; i++) {
      const angle = spokeTurn + i * 1.571,
        spoke = flat
          .clone()
          .multiplyScalar(Math.cos(angle))
          .add(vec3(0, Math.sin(angle), 0));
      kit.blade(
        centre.clone().addScaledVector(spoke, wheelRadius * 0.15),
        centre.clone().addScaledVector(spoke, wheelRadius * 1.05),
        wheelRadius * 0.22,
        palette[1],
        palette[0],
        0.45 * alpha * state.dim,
        {
          face: axle,
          hot: 0.1,
          scroll: 3,
          erode: 0.25,
        },
      );
    }
    // Streaks along the rim, against the turn; none below the ground.
    for (let i = 0; i < 6; i++) {
      const angle = spokeTurn + i * 1.047,
        outward = flat
          .clone()
          .multiplyScalar(Math.cos(angle))
          .add(vec3(0, Math.sin(angle), 0)),
        tangent = flat
          .clone()
          .multiplyScalar(-Math.sin(angle))
          .add(vec3(0, Math.cos(angle), 0)),
        rimPoint = centre.clone().addScaledVector(outward, wheelRadius * 1.15);
      rimPoint.y < 1 ||
        kit.streak(
          rimPoint.addScaledVector(tangent, wheelRadius * 0.35),
          tangent.negate(),
          wheelRadius * 0.8,
          1.6,
          palette[2],
          palette[0],
          0.7 * alpha * state.dim,
        );
    }
    if (state.going && z < 6 && frame % 2 === 0) {
      const contact = vec3(centre.x + flat.x * wheelRadius * 0.2, 1.2, centre.z + flat.z * wheelRadius * 0.2);
      (state.el === 'fire'
        ? kit.embers?.(contact, 2, [palette[0], palette[1], palette[2], palette[3]], 34, {
            spread: 4,
            rise: 0.5,
            size: 1.4,
            drift: flat.clone().multiplyScalar(-0.9),
          })
        : kit.debris(contact, 1, 2.2, GRAVEL[0], GRAVEL[1], 22, {
            size: 1.4,
            up: 1.1,
            dir: flat.clone().negate(),
            spread: 0.5,
            bounce: 0.4,
          }),
        kit.sparks(contact, 2, 3.4, palette[2], palette[0], 12, {
          dir: flat
            .clone()
            .negate()
            .add(vec3(0, 0.6, 0))
            .normalize(),
          spread: 0.5,
          len: 6,
          bounce: true,
        }));
    }
  } else {
    for (let i = 0; i < 3; i++) {
      const slashY = z + height * (0.2 + 0.3 * i),
        slashRadius = width * (1.5 - 0.15 * i) * (1 + 0.06 * Math.sin(frame * 0.5 + i));
      kit.slash(
        vec3(centre.x, slashY, centre.z),
        roll(LIE_FLAT, frame * 0.6 * (i % 2 ? 1 : -1) + i * 1.6),
        slashRadius,
        i % 2 ? palette[0] : palette[1],
        i % 2 ? palette[3] : palette[0],
        (i % 2 ? 0.7 : 0.5) * alpha * state.dim,
        {
          head: 0.8,
          tail: 0.05,
          hot: 0,
          scroll: 3,
        },
      );
    }
    for (let i = 0; i < 2; i++)
      kit.slash(
        vec3(centre.x, z + height * 0.5, centre.z),
        roll(LIE_FLAT, -frame * 0.45 + i * 3.14),
        width * 2,
        palette[3],
        [20, 14, 10],
        0.55 * alpha,
        {
          add: false,
          head: 0.7,
          tail: 0,
          hot: 0,
          scroll: 2,
          erode: 0.3,
        },
      );
    (kit.wave(vec3(centre.x, z + 0.7, centre.z), width * 1.7, palette[1], palette[0], 0.3 * alpha * state.dim, {
      scroll: 2.5,
      erode: 0.2,
      hot: 0.1,
    }),
      kit.cone(vec3(centre.x, z + height * 1.2, centre.z), DOWN, width * 1.6, height * 1.18, palette[3], palette[0], 0.38 * alpha, {
        add: false,
        scroll: 7,
        erode: 0.55,
        hot: 0,
        tileU: 3,
        seed: (frame * 0.11) % 1,
      }),
      drawRing(
        kit,
        vec3(centre.x, z + height * 0.55, centre.z),
        Y_AXIS,
        width * 1.55,
        width * 0.16,
        palette[0],
        palette[0],
        palette[3],
        0.6 * alpha,
        {
          scroll: 5,
          hot: 0,
        },
      ));
    for (let i = 0; i < 8; i++) {
      const angle = frame * 0.5 + i * 0.785,
        streakY = z + height * (0.2 + 0.11 * i),
        streakRadius = width * (1.75 - 0.05 * i),
        tangent = vec3(-Math.sin(angle), 0, Math.cos(angle));
      kit.streak(
        vec3(centre.x + Math.cos(angle) * streakRadius, streakY, centre.z + Math.sin(angle) * streakRadius),
        tangent,
        width * 1.1,
        1.5,
        palette[2],
        palette[0],
        0.65 * alpha * state.dim,
      );
    }
    if (z < 6 && frame % 3 === 0)
      for (let i = 0; i < 2; i++) {
        const angle = frame * 0.5 + i * Math.PI,
          sparkDir = vec3(-Math.sin(angle), 0.35, Math.cos(angle)).normalize();
        kit.sparks(
          vec3(centre.x + Math.cos(angle) * width * 0.9, 1.2, centre.z + Math.sin(angle) * width * 0.9),
          2,
          3.6,
          palette[2],
          palette[0],
          14,
          {
            dir: sparkDir,
            spread: 0.4,
            len: 6,
            bounce: true,
          },
        );
      }
  }
}
/**
 * The element splash of a hit at point, with the target's feet at feet (y 0.7), sized by scale; dir is the hit's direction and
 * seed varies the randomness. By element:
 * - fire and dragon: a blaze at the point after 4 frames, eight flame licks round the target's feet and sparks rising off it for
 *   46 frames, a scorch pool (56 frames) under a glowing pool (26), and smoke after 8 frames.
 * - water: sixteen drops splashing out and falling, a column of water rising from its feet, spray puffs, a pool spreading for 60
 *   frames and two waves (after 4 and 10 frames).
 * - electric: bolts out of the point every other frame for 18 frames, bolts along the ground out from its feet every third frame
 *   for 30, and a glowing pool.
 * - wind: two flat arcs whirling and rising round it, and nine white feathers (petal sprites) flung out and falling for 50 frames.
 * - steel: a flare burst after 3 frames, gold sparks thrown back along -dir, two rings (the second gold, 4 frames later) and
 *   steel chips.
 * - ground: gravel, dust and five cracks spreading out from its feet.
 * - ice: twelve ice shards flying out and falling, a snow pool and snow puffs.
 * - grass: fourteen leaves flung out and falling, and a leaf pool.
 * - psychic: three rings, 4 frames apart, each a little further along dir, and five stars circling for 30 frames.
 * - plain (any other): six stars bursting out and a dust puff.
 */
function elementSplash(kit, element, palette, point, feet, scale, dir, target, seed) {
  const radius = target.radius || 12,
    height = kit.H(target);
  switch (element) {
    case 'fire':
    case 'dragon': {
      const bright = element === 'fire' ? [255, 226, 120] : [255, 170, 96];
      (after(kit, 4, () => kit.blaze(point, 6, 6 * scale, palette[0], palette[3], 24, 13 * scale, 0.5)),
        kit.spawn(46, (progress, age) => {
          for (let i = 0; i < 8; i++) {
            const angle = i * 0.785 + kit.rnd(seed, i),
              phase = (age * 0.07 + i * 0.3) % 1,
              flameHeight = height * (0.75 + 0.8 * phase) * (1 - progress * 0.5);
            kit.lick(
              vec3(feet.x + Math.cos(angle) * radius * 1.15, flameHeight * 0.5, feet.z + Math.sin(angle) * radius * 1.15),
              radius * 1.2,
              flameHeight,
              i % 3 ? palette[1] : bright,
              palette[0],
              0.6 * (1 - progress * progress) * (1 - phase * 0.6),
              0.2 + 0.5 * phase + 0.3 * progress,
            );
          }
        }),
        kit.spawn(46, (progress, age, spawnSeed) => {
          for (let i = 0; i < 12; i++) {
            const angle = kit.rnd(spawnSeed, i) * 6.283,
              distance = radius * (0.4 + 1.6 * kit.rnd(spawnSeed, i + 20)) * (0.5 + progress),
              dotY = point.y * 0.5 + age * (0.5 + 0.7 * kit.rnd(spawnSeed, i + 40));
            kit.part(
              'dot',
              vec3(point.x + Math.cos(angle) * distance + Math.sin(age * 0.2 + i) * 2, dotY, point.z + Math.sin(angle) * distance),
              1.4,
              bright,
              palette[0],
              1 - progress,
              {
                add: true,
              },
            );
          }
        }),
        kit.spawn(56, (progress) =>
          kit.pool(feet, radius * 1.9, SCORCH[0], SCORCH[1], 0.7 * (1 - progress * progress), {
            erode: 0.3,
          }),
        ),
        kit.spawn(26, (progress) =>
          kit.pool(vec3(feet.x, feet.y + 0.3, feet.z), radius * 1.6, palette[1], palette[3], 0.5 * (1 - progress), {
            add: true,
            erode: 0.4 + 0.3 * progress,
            hot: 0.3,
          }),
        ),
        after(kit, 8, () => kit.billow(point, 4, 7 * scale, SMOKE[0], SMOKE[1], 40, 9 * scale, 0.5, 0.6)));
      break;
    }
    case 'water': {
      (kit.spawn(26, (progress, age, spawnSeed) => {
        for (let i = 0; i < 16; i++) {
          const angle = kit.rnd(spawnSeed, i) * 6.283,
            speed = (1.2 + 2 * kit.rnd(spawnSeed, i + 20)) * scale,
            lift = 2.4 + 2.6 * kit.rnd(spawnSeed, i + 40),
            pos = vec3(
              point.x + Math.cos(angle) * speed * age,
              Math.max(1, point.y + lift * age - 0.16 * age * age),
              point.z + Math.sin(angle) * speed * age,
            );
          kit.part('drop', pos, 2.6 * scale * (0.7 + 0.6 * kit.rnd(spawnSeed, i + 60)), SPRAY[0], palette[0], 1 - progress * progress, {
            add: false,
            rot: Math.PI,
          });
        }
      }),
        kit.spawn(18, (progress) =>
          kit.shape(
            'cone',
            vec3(feet.x, 0, feet.z),
            [radius * (1.2 + 0.8 * progress), height * 1.9 * easeOut(progress * 2) * (1 - progress * 0.5), radius * (1.2 + 0.8 * progress)],
            null,
            palette[1],
            palette[3],
            0.6 * (1 - progress) ** 1.2,
            {
              add: false,
              mode: 1,
              scroll: 3.5,
              tileU: 1.5,
              tileV: 1.5,
              hot: 0.3,
              erode: 0.3 + 0.55 * progress,
            },
          ),
        ),
        kit.billow(point, 6, 7 * scale, mixColor(SPRAY[0], palette[1], 0.45), palette[0], 30, 11 * scale, 0.25, 0.6),
        kit.spawn(60, (progress) =>
          kit.pool(feet, radius * (1.4 + 1 * easeOut(progress * 3)), palette[1], palette[3], 0.55 * (1 - progress * progress), {
            erode: 0.25 + 0.3 * progress,
            scroll: 0.5,
          }),
        ));
      for (let i = 0; i < 2; i++)
        after(kit, 4 + i * 6, () =>
          kit.spawn(20, (progress) =>
            kit.wave(feet, (8 + 36 * easeOut(progress)) * scale, SPRAY[0], palette[0], 0.7 * (1 - progress) ** 1.3, {
              erode: progress * 0.5,
            }),
          ),
        );
      break;
    }
    case 'electric': {
      (kit.spawn(18, (progress, age) => {
        if (!(age % 2))
          for (let i = 0; i < 4; i++) {
            const angle = kit.rnd(seed + age, i) * 6.283,
              tip = point
                .clone()
                .add(vec3(Math.cos(angle) * 30 * scale, kit.srnd(seed + age, i + 5) * 22 * scale + 6, Math.sin(angle) * 30 * scale));
            zig(kit, point, tip, 1.4 * (1 - progress * 0.6), WHITE, palette[0], seed + age * 3 + i, 6, 4, 1 - progress);
          }
      }),
        kit.spawn(30, (progress, age) => {
          if (!(age % 3))
            for (let i = 0; i < 3; i++) {
              const angle = kit.rnd(seed + age, i + 30) * 6.283,
                inner = radius * 0.8,
                outer = radius * (1.6 + 1.4 * kit.rnd(seed + age, i + 40));
              zig(
                kit,
                vec3(feet.x + Math.cos(angle) * inner, 1.2, feet.z + Math.sin(angle) * inner),
                vec3(feet.x + Math.cos(angle) * outer, 1.2, feet.z + Math.sin(angle) * outer),
                0.8,
                WHITE,
                palette[0],
                seed + age + i,
                3,
                3,
                0.9 * (1 - progress),
              );
            }
        }),
        kit.spawn(30, (progress) =>
          kit.pool(feet, radius * 1.8, palette[1], palette[3], 0.35 * (1 - progress), {
            add: true,
            erode: 0.5,
            scroll: 2,
            hot: 0.2,
          }),
        ));
      break;
    }
    case 'wind': {
      (kit.spawn(22, (progress, age) => {
        for (let i = 0; i < 2; i++)
          kit.slash(
            vec3(point.x, feet.y + height * (0.25 + 0.45 * i) + 10 * progress, point.z),
            roll(LIE_FLAT, age * 0.5 + i * 2.1),
            (radius * 1.3 + 16 * scale * easeOut(progress)) * (1 + 0.15 * i),
            palette[1],
            palette[0],
            0.6 * (1 - progress) ** 1.2,
            {
              head: 0.85,
              tail: 0.1,
              hot: 0,
              scroll: 3,
              erode: progress * 0.5,
            },
          );
      }),
        kit.spawn(50, (progress, age, spawnSeed) => {
          for (let i = 0; i < 9; i++) {
            const angle = kit.rnd(spawnSeed, i) * 6.283,
              distance = radius * (0.6 + 1.6 * kit.rnd(spawnSeed, i + 20)) * easeOut(progress * 2.5),
              featherY = point.y + height * 0.5 * easeOut(progress * 3) * (0.4 + kit.rnd(spawnSeed, i + 40)) - 0.012 * age * age;
            kit.part(
              'petal',
              vec3(
                point.x + Math.cos(angle) * distance + Math.sin(age * 0.15 + i) * 3,
                Math.max(1.2, featherY),
                point.z + Math.sin(angle) * distance,
              ),
              2.6,
              FEATHER[0],
              FEATHER[1],
              1 - progress * progress * progress,
              {
                add: false,
                rot: angle + Math.sin(age * 0.12 + i) * 0.8,
              },
            );
          }
        }));
      break;
    }
    case 'steel': {
      (after(kit, 3, () =>
        kit.spawn(9, (progress) => {
          (kit.flare(point, 26 * scale * (0.5 + 0.7 * easeOut(progress)), palette[0], palette[3], 0.45 * (1 - progress * progress), 0.4),
            kit.flare(point, 20 * scale * (0.5 + 0.7 * easeOut(progress)), GOLD[0], [200, 120, 30], 0.3 * (1 - progress), 1.18));
        }),
      ),
        kit.sparks(point, 16, 4.6, GOLD[1], GOLD[0], 22, {
          dir: dir.clone().negate(),
          spread: 1.1,
          len: 8,
          w: 1.7,
          up: 0.4,
        }));
      for (let i = 0; i < 2; i++)
        after(kit, i * 4, () =>
          kit.spawn(14, (progress) =>
            kit.part(
              'ring',
              point,
              (8 + (26 + 10 * i) * easeOut(progress)) * scale,
              i ? GOLD[0] : palette[1],
              i ? [200, 120, 30] : palette[3],
              0.8 * (1 - progress) ** 1.3,
              {
                add: true,
              },
            ),
          ),
        );
      kit.debris(point, 5, 2.4, palette[1], palette[3], 32, {
        size: 1.8 * scale,
        up: 1.2,
      });
      break;
    }
    case 'ground': {
      (kit.debris(vec3(feet.x, 2, feet.z), 8, 2.6, GRAVEL[0], GRAVEL[1], 40, {
        size: 2.6 * scale,
        up: 1.5,
      }),
        kit.billow(vec3(feet.x, 3, feet.z), 6, 7.5 * scale, DUST[0], DUST[1], 44, radius * 1.2, 0.4, 0.8));
      for (let i = 0; i < 5; i++) {
        const angle = i * 1.257 + seed,
          end = vec3(feet.x + Math.cos(angle) * radius * 2.4, 0.6, feet.z + Math.sin(angle) * radius * 2.4);
        kit.spawn(46, (progress) =>
          kit.crack(vec3(feet.x, 0.6, feet.z), end, 2.8 * scale, SCORCH[0], SCORCH[1], 0.85 * (1 - progress * progress * progress), {
            head: easeOut(progress * 5) * 1.2,
            erode: 0.14,
            seed: i * 0.3,
          }),
        );
      }
      break;
    }
    case 'ice': {
      (kit.spawn(26, (progress, age, spawnSeed) => {
        for (let i = 0; i < 12; i++) {
          const angle = kit.rnd(spawnSeed, i) * 6.283,
            speed = (1.4 + 2 * kit.rnd(spawnSeed, i + 20)) * scale,
            lift = 1.6 + 2.4 * kit.rnd(spawnSeed, i + 40),
            travel = (1 - Math.pow(0.9, age)) / 0.1,
            pos = vec3(
              point.x + Math.cos(angle) * speed * travel,
              Math.max(1, point.y + lift * travel - 0.1 * age * age),
              point.z + Math.sin(angle) * speed * travel,
            );
          kit.part('shard', pos, 3, palette[2], palette[0], 1 - progress * progress, {
            add: true,
            w: 3.6 * scale,
            h: 9 * scale,
            rot: angle + age * 0.3,
          });
        }
      }),
        kit.spawn(60, (progress) =>
          kit.pool(feet, radius * (1.4 + 0.9 * easeOut(progress * 3)), SNOW[0], SNOW[1], 0.65 * (1 - progress * progress), {
            erode: 0.5 - 0.2 * easeOut(progress * 3),
          }),
        ),
        kit.billow(point, 5, 7 * scale, SNOW[0], SNOW[1], 30, 9 * scale, 0.3, 0.6));
      break;
    }
    case 'grass': {
      (kit.spawn(40, (progress, age, spawnSeed) => {
        for (let i = 0; i < 14; i++) {
          const angle = kit.rnd(spawnSeed, i) * 6.283,
            distance = radius * (0.6 + 2 * kit.rnd(spawnSeed, i + 20)) * easeOut(progress * 2.5),
            leafY = point.y + height * 0.6 * easeOut(progress * 3) * (0.3 + kit.rnd(spawnSeed, i + 40)) - 0.016 * age * age;
          kit.part(
            'leaf',
            vec3(point.x + Math.cos(angle) * distance, Math.max(1.2, leafY), point.z + Math.sin(angle) * distance),
            3,
            LEAF[0],
            LEAF[1],
            1 - progress * progress * progress,
            {
              add: false,
              rot: angle + age * 0.2,
            },
          );
        }
      }),
        kit.spawn(50, (progress) =>
          kit.pool(feet, radius * 1.8, LEAF[0], LEAF[1], 0.5 * (1 - progress * progress), {
            erode: 0.4,
          }),
        ));
      break;
    }
    case 'psychic': {
      for (let i = 0; i < 3; i++)
        after(kit, i * 4, () =>
          kit.spawn(16, (progress) =>
            kit.part(
              'ring',
              point.clone().addScaledVector(dir, i * 5),
              (6 + (22 + 8 * i) * easeOut(progress)) * scale,
              palette[2],
              palette[0],
              0.9 * (1 - progress) ** 1.3,
              {
                add: true,
              },
            ),
          ),
        );
      kit.spawn(30, (progress, age, spawnSeed) => {
        for (let i = 0; i < 5; i++) {
          const angle = age * 0.2 + i * 1.257;
          kit.part(
            'star',
            vec3(point.x + Math.cos(angle) * radius * 1.1, point.y + height * 0.45, point.z + Math.sin(angle) * radius * 1.1),
            3.2,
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
    default:
      (kit.spawn(26, (progress, age, spawnSeed) => {
        for (let i = 0; i < 6; i++) {
          const angle = i * 1.047 + kit.rnd(spawnSeed, i),
            distance = 8 + 26 * scale * easeOut(progress),
            pos = vec3(
              point.x + Math.cos(angle) * distance,
              point.y + Math.sin(angle * 1.7 + i) * distance * 0.5 + 6 * easeOut(progress),
              point.z + Math.sin(angle) * distance,
            );
          kit.part('star', pos, 3.6 * scale * (1 - progress * 0.4), palette[2], palette[0], 1 - progress * progress, {
            add: true,
            rot: age * 0.25 + i,
          });
        }
      }),
        kit.billow(vec3(feet.x, 3, feet.z), 4, 6 * scale, DUST[0], DUST[1], 34, radius, 0.35, 0.6));
  }
}
/**
 * A crater on the ground under pos, sized by scale and by weight (0–1, how heavy the hit is), its radius at least 1.15 ×
 * minRadius; seed sets its turn, its cracks and its rocks. Two ground waves (palette, then dust 4 frames later), a ring of dust
 * puffs spreading for 30 frames, a cracks decal and a scorch splat (with a glowing cracks decal for the first 28%) for 96 frames
 * (130 huge), a glow on the ground, crack lines running out from the rim and branching (4 with decals, 6 without; glowing for
 * their first 35%), a ring of rocks pushed up round the rim, gravel, two dust clouds and shards, and a camera shake. huge also
 * makes it bigger and adds two cones of light shooting up to 3.4 and 3.8 × height (after 3 frames), two flat rings widening at
 * 0.5 and 0.9 × height (after 2 and 6 frames) and a wide dust wave (after 8). The column is fainter for a light palette.
 */
function impactCrater(kit, pos, scale, palette, seed, weight = 0.6, huge = false, height = 50, minRadius = 0) {
  const centre = vec3(pos.x, 0.7, pos.z),
    radius = Math.max((18 + 14 * weight) * scale * (huge ? 1.45 : 1), minRadius * 1.15),
    rotation = (seed * 0.37) % 6.283,
    lite = kit.lite;
  for (let i = 0; i < 2; i++)
    after(kit, i * 4, () =>
      kit.spawn(22, (progress) =>
        kit.wave(
          centre,
          (8 + (46 + 16 * i) * easeOut(progress)) * scale * (huge ? 1.4 : 1),
          i ? DUST[0] : palette[0],
          i ? DUST[1] : palette[3],
          0.8 * (1 - progress) ** 1.3,
          {
            erode: 0.1 + progress * 0.5,
            hot: 0.3,
          },
        ),
      ),
    );
  (kit.spawn(30, (progress, age, spawnSeed) => {
    const ringRadius = (10 + 44 * Math.pow(progress, 0.7)) * scale * (huge ? 1.35 : 1);
    for (let i = 0; i < 14; i++) {
      const angle = (i / 14) * 6.283 + kit.rnd(spawnSeed, i) * 0.3,
        distance = ringRadius * (0.9 + 0.14 * kit.rnd(spawnSeed, i + 30));
      kit.puff(
        vec3(
          centre.x + Math.cos(angle) * distance,
          3 + 4 * kit.rnd(spawnSeed, i + 60) + 6 * progress,
          centre.z + Math.sin(angle) * distance,
        ),
        (5 + 9 * progress) * scale * (0.7 + 0.6 * kit.rnd(spawnSeed, i + 90)),
        DUST[0],
        DUST[1],
        0.75 * (1 - progress) ** 1.2,
        0.15 + progress * 0.6,
        i + age * 0.03,
      );
    }
  }),
    kit.decal &&
      kit.spawn(huge ? 130 : 96, (progress) => {
        (kit.decal(
          vec3(centre.x, 0.66, centre.z),
          radius * (0.75 + 0.25 * easeOut(progress * 8)),
          'cracks',
          DARK_SOIL[0],
          DARK_SOIL[1],
          0.92 * (progress < 0.7 ? 1 : 1 - (progress - 0.7) / 0.3),
          {
            rot: rotation,
            erode: progress * 0.35,
          },
        ),
          kit.decal(
            vec3(centre.x, 0.64, centre.z),
            radius * 1.25,
            'splat',
            SCORCH[0],
            SCORCH[1],
            0.5 * (progress < 0.6 ? 1 : 1 - (progress - 0.6) / 0.4),
            {
              rot: rotation + 1,
              erode: 0.2 + progress * 0.4,
            },
          ),
          progress < 0.28 &&
            kit.decal(vec3(centre.x, 0.78, centre.z), radius * 0.95, 'cracks', palette[0], palette[3], 0.55 * (1 - progress / 0.28), {
              add: true,
              rot: rotation,
            }));
      }),
    kit.spawn(26, (progress) => kit.glowPool?.(centre, radius * 2.2, palette[0], 0.16 * (1 - progress))));
  // Each crack: four segments from 0.45 × radius out, turning a little at each joint, with a branch off the first segment (and
  // half the time the second). The segments grow one after another over the first 20% of 70 frames; a branch grows once its
  // segment is drawn and the next one is 40% drawn.
  const crackCount = kit.decal ? 4 : 6;
  for (let i = 0; i < crackCount; i++) {
    const angle = (i * 6.283) / crackCount + kit.rnd(seed, i) * 0.6,
      crackLength = radius * (0.75 + 0.35 * kit.rnd(seed, i + 9)),
      crackSeed = i * 0.3,
      points = [vec3(centre.x + Math.cos(angle) * radius * 0.45, 0.7, centre.z + Math.sin(angle) * radius * 0.45)],
      branches = [];
    let heading = angle,
      point = points[0];
    for (let step = 1; step <= 4; step++) {
      heading += kit.srnd(seed, i * 11 + step) * 0.75;
      const stepLength = (crackLength / 4) * (0.8 + 0.4 * kit.rnd(seed, i * 13 + step));
      if (
        ((point = vec3(point.x + Math.cos(heading) * stepLength, 0.7, point.z + Math.sin(heading) * stepLength)),
        points.push(point),
        step === 1 || (step === 2 && kit.rnd(seed, i + 40) > 0.5))
      ) {
        const branchAngle = heading + (kit.rnd(seed, i * 7 + step) > 0.5 ? 1 : -1) * (0.6 + 0.4 * kit.rnd(seed, i * 5 + step)),
          branchLength = stepLength * 0.8;
        branches.push([points[step - 1].clone().lerp(point, 0.6), branchAngle, branchLength, step]);
      }
    }
    // Each branch becomes [[from, to], angle, length, segment index + 1].
    for (const branch of branches)
      branch[0] = [branch[0], vec3(branch[0].x + Math.cos(branch[1]) * branch[2], 0.7, branch[0].z + Math.sin(branch[1]) * branch[2])];
    kit.spawn(70, (progress) => {
      const grown = easeOut(progress * 5) * 4,
        fade = 0.85 * (1 - progress * progress * progress);
      for (let segment = 0; segment < 4; segment++) {
        const reveal = Math.min(1, grown - segment);
        if (reveal <= 0) break;
        const width = (2.2 - 0.45 * segment) * scale;
        (kit.crack(points[segment], points[segment + 1], width, DARK_SOIL[0], DARK_SOIL[1], fade, {
          head: reveal * 1.2,
          erode: 0.18,
          seed: crackSeed + segment,
        }),
          progress < 0.35 &&
            kit.crack(
              vec3(points[segment].x, 0.85, points[segment].z),
              vec3(points[segment + 1].x, 0.85, points[segment + 1].z),
              width * 0.45,
              palette[1],
              palette[0],
              0.9 * (1 - progress / 0.35),
              {
                add: true,
                head: reveal * 1.2,
                hot: 0.3,
                erode: 0.26,
                scroll: 1.2,
                seed: crackSeed + segment,
              },
            ));
      }
      for (const [[from, to], , , step] of branches) {
        const reveal = Math.min(1, grown - step - 0.4);
        reveal > 0 &&
          kit.crack(from, to, (1.4 - 0.3 * step) * scale, DARK_SOIL[0], DARK_SOIL[1], fade * 0.9, {
            head: reveal * 1.2,
            erode: 0.22,
            seed: crackSeed + 5 + step,
          });
      }
    });
  }
  // Rocks pushed up round the rim in 4 frames, sinking back over the last 35% of their life.
  const rockCount = lite ? 4 : huge ? 9 : 7;
  (kit.spawn(huge ? 96 : 72, (progress, age) => {
    const rise = easeOut(Math.min(1, age / 4)) * (progress > 0.65 ? 1 - (progress - 0.65) / 0.35 : 1);
    if (!(rise < 0.02))
      for (let i = 0; i < rockCount; i++) {
        const angle = (i / rockCount) * 6.283 + kit.rnd(seed, i + 70) * 0.5,
          distance = radius * (0.8 + 0.2 * kit.rnd(seed, i + 80)),
          rockSize = (3.6 + 3.6 * kit.rnd(seed, i + 90)) * Math.sqrt(scale) * (huge ? 1.3 : 1) * Math.max(1, Math.sqrt(radius / 30));
        kit.rock(
          vec3(centre.x + Math.cos(angle) * distance, rockSize * 0.35 * rise, centre.z + Math.sin(angle) * distance),
          [rockSize * 1.4, rockSize * 0.9 * rise, rockSize],
          GRAVEL[0],
          GRAVEL[1],
          1,
          {
            yaw: -angle,
            pitch: 0,
            roll: 0.45,
            seed: i * 0.17,
          },
        );
      }
  }),
    kit.debris(
      vec3(centre.x, 2, centre.z),
      Math.round((9 + 5 * weight) * (huge ? 1.5 : 1) * (lite ? 0.5 : 1)),
      2.7 * Math.sqrt(scale),
      GRAVEL[0],
      GRAVEL[1],
      46,
      {
        size: 2.7 * scale,
        up: 1.6,
        bounce: 0.45,
      },
    ),
    kit.billow(vec3(centre.x, 3, centre.z), 7, 8 * scale, DUST[0], DUST[1], 52, 14 * scale, 0.4, 0.8),
    kit.billow(vec3(centre.x, 8, centre.z), huge ? 6 : 4, 9 * scale, DUST[0], DUST[1], 70, radius * 0.5, 0.6, 0.6, {
      curl: 0.9,
    }),
    kit.shards?.(vec3(centre.x, 6, centre.z), Math.round((4 + 6 * weight) * (lite ? 0.5 : 1)), 3.2, palette, 40, {
      up: 0.9,
      size: 2.6,
    }),
    shake(kit, huge ? 1 : 0.42 + 0.45 * weight, centre));
  // 1.3 minus the main colour's brightness, kept within 0.45–1: a light palette's column is fainter.
  const dim = Math.max(0.45, Math.min(1, 1.3 - (palette[0][0] + palette[0][1] + palette[0][2]) / 765));
  if (huge) {
    after(kit, 3, () =>
      kit.spawn(26, (progress) => {
        (kit.cone(
          vec3(centre.x, 0, centre.z),
          null,
          radius * 0.7 * (1 + 0.5 * progress),
          height * 3.4 * easeOut(progress * 2.5),
          palette[0],
          palette[3],
          0.38 * dim * (1 - progress) ** 1.3,
          {
            scroll: 4,
            erode: 0.32 + 0.6 * progress,
            hot: 0,
          },
        ),
          kit.cone(
            vec3(centre.x, 0, centre.z),
            null,
            radius * 0.35 * (1 + 0.3 * progress),
            height * 3.8 * easeOut(progress * 2.5),
            palette[1],
            palette[0],
            0.2 * dim * (1 - progress) ** 1.5,
            {
              scroll: 6,
              erode: 0.38 + 0.6 * progress,
              hot: 0,
            },
          ));
      }),
    );
    for (let i = 0; i < 2; i++)
      after(kit, 2 + i * 4, () => {
        const ringPos = vec3(centre.x, height * (0.5 + 0.4 * i), centre.z);
        kit.spawn(18, (progress) =>
          drawRing(
            kit,
            ringPos,
            Y_AXIS,
            (14 + (60 + 20 * i) * easeOut(progress)) * scale,
            (3 * (1 - progress) + 0.8) * scale,
            palette[1],
            palette[0],
            palette[3],
            0.8 * (1 - progress) ** 1.3,
            {
              erode: progress * 0.5,
            },
          ),
        );
      });
    after(kit, 8, () =>
      kit.spawn(30, (progress) =>
        kit.wave(centre, (30 + 90 * easeOut(progress)) * scale, DUST[0], DUST[1], 0.6 * (1 - progress) ** 1.2, {
          erode: 0.2 + progress * 0.5,
          hot: 0,
          add: false,
        }),
      ),
    );
  }
}
/**
 * One frame of a user moving underground: dirt chunks churning and five rocks heaving at its spot, a solid tip (in palette's
 * light colour, in a fainter glowing cone) poking up out of the ground ahead of it and tilted along the run, three arcs spinning
 * round the tip, dust every third frame, gravel thrown back every fourth, a light, and skid marks (skidMark) along its path.
 * The radius taken from state is not used.
 */
function drawBurrow(kit, use, palette, state) {
  const { R: radius, fr: frame } = state,
    width = Math.max(14, state.W),
    user = use.f,
    ground = vec3(user.x, 0.7, user.y),
    flat = state.flat,
    seed = use.seed;
  for (let i = 0; i < 9; i++) {
    const angle = i * 0.7 + (frame >> 1) * 0.7,
      distance = width * (0.3 + 0.7 * kit.rnd(frame >> 2, i));
    kit.part(
      'chunk',
      vec3(ground.x + Math.cos(angle) * distance, 1.5 + 5 * kit.rnd(frame >> 1, i + 9), ground.z + Math.sin(angle) * distance),
      2.2 + 1.8 * kit.rnd(seed, i),
      GRAVEL[0],
      GRAVEL[1],
      1,
      {
        add: false,
        rot: angle + frame * 0.2,
      },
    );
  }
  for (let i = 0; i < 5; i++) {
    const angle = i * 1.257 + 0.4,
      distance = width * 0.55,
      heave = 0.6 + 0.4 * Math.sin(frame * 0.5 + i * 1.7);
    kit.rock(
      vec3(ground.x + Math.cos(angle) * distance, width * 0.12 * heave, ground.z + Math.sin(angle) * distance),
      [width * 0.5, width * 0.32 * heave, width * 0.42],
      GRAVEL[0],
      GRAVEL[1],
      1,
      {
        yaw: -angle,
        roll: 0.35,
        seed: i * 0.21,
      },
    );
  }
  const tipDir = vec3(flat.x * 0.75, 0.66, flat.z * 0.75).normalize(),
    tipBase = ground.clone().addScaledVector(flat, width * 0.45);
  (kit.shape('cone', tipBase, [width * 0.36, width * 0.95, width * 0.36], yAxisTo(tipDir), palette[1], palette[3], 0.95, {
    add: false,
    mode: 4,
    tileU: 1,
    tileV: 2,
    seed: (frame * 0.13) % 1,
    hot: 0,
    erode: 0,
  }),
    kit.shape(
      'cone',
      tipBase.clone().addScaledVector(tipDir, -width * 0.05),
      [width * 0.5, width * 1.1, width * 0.5],
      yAxisTo(tipDir),
      palette[0],
      palette[3],
      0.35,
      {
        add: true,
        mode: 2,
        head: 1.2,
        tail: -0.3,
        scroll: 6,
        tileU: 2,
        tileV: 2,
        seed: (frame * 0.07) % 1,
        hot: 0,
        erode: 0.3,
      },
    ));
  for (let i = 0; i < 3; i++)
    kit.slash(
      tipBase.clone().addScaledVector(tipDir, width * (0.15 + 0.25 * i)),
      roll(zAxisTo(tipDir), frame * 0.9 + i * 1.3),
      width * (0.42 - 0.1 * i),
      palette[1],
      palette[0],
      0.6,
      {
        head: 0.9,
        tail: 0.15,
        hot: 0.1,
        scroll: 4,
      },
    );
  (frame % 3 === 0 && kit.billow(vec3(ground.x, 2.5, ground.z), 2, width * 0.5, DUST[0], DUST[1], 26, width * 0.6, 0.3, 0.55),
    frame % 4 === 0 &&
      kit.debris(vec3(ground.x, 2, ground.z), 2, 2, GRAVEL[0], GRAVEL[1], 24, {
        size: 1.8,
        up: 1.3,
        dir: flat.clone().negate(),
        spread: 0.9,
        bounce: 0.4,
      }),
    kit.light(vec3(ground.x, 6, ground.z), palette[1], 0.45, 60),
    // A state with only what skidMark reads, for a full-size mark at ground level.
    skidMark(kit, use, palette, {
      c: vec3(user.x, 0, user.y),
      W: width,
      z: 0,
      thin: false,
      el: state.el,
      huge: false,
    }));
}
/**
 * The user's charge spent on nothing (a miss, or an end with no hit): a ground wave at its feet, dust, sparks thrown forward
 * along its last run direction (or toward the target) and a ring flying forward from its body for 12 frames.
 */
function whiffBurst(kit, use, palette, scale = 1) {
  const user = use.f,
    data = use.data,
    feet = kit.feet(user).setY(0.7),
    body = kit.body(user),
    dir = (data.flat || aim(kit, use)).clone();
  (kit.spawn(16, (progress) =>
    kit.wave(feet, (6 + 32 * easeOut(progress)) * scale, palette[1], palette[0], 0.75 * (1 - progress) ** 1.3, {
      erode: progress * 0.5,
    }),
  ),
    kit.billow(vec3(feet.x, 2.5, feet.z), 5, 6 * scale, DUST[0], DUST[1], 32, 10 * scale, 0.3, 0.65),
    kit.sparks(body, 8, 4, palette[2], palette[1], 14, {
      dir: dir,
      spread: 0.5,
      len: 9,
    }),
    kit.spawn(12, (progress) =>
      kit.part(
        'ring',
        body.clone().addScaledVector(dir, 6 + 20 * progress),
        (8 + 18 * easeOut(progress)) * scale,
        palette[1],
        palette[0],
        (1 - progress) ** 1.3,
        {
          add: true,
        },
      ),
    ));
}
/**
 * The charge def builder: the user charges into the target, and the effects follow its 2D motion. opts (all optional):
 * - colors (a palette, or a function of use that gives one), type, el (the element look, or a function of use): see paletteFor
 *   and elementFor.
 * - size: scales the hit effects (taken as 1.5 when missing); on take-off, 1.5 or more shakes the camera and 1.8 or more adds a
 *   ring and gravel (taken as 1 there).
 * - wide (a factor) and minW (13 by default): the effects' width W is max(minW, radius, half the height) × wide.
 * - style 'speed': a quick dash: streaks and a path line instead of the energy cone, a smaller front ring, thin skid marks, and
 *   hits seen as cuts (a glint and a slash line through the target) without rings or a shock cone.
 * - always: a run never counts as spent after a hit, or as backing off before one; the run's look fades near the target; each
 *   hit comes from a turning angle; the element splash shows at most once in 50 frames.
 * - slam: the user comes down on the target: streaks under it while rising, and its hits point down and leave a crater between
 *   the two (impactCrater); a miss leaves a small crater at its feet.
 * - crater: each hit (not a quick repeat) leaves a crater at the target's feet. heavy: hits from index heavy on (0 is the first)
 *   are a quarter bigger and leave a crater, and with slam only they slam.
 * - huge: bigger throughout; arcs swirling, gravel and camera shakes while charging up; a crater with a column of light.
 * - recoil: 4 frames after each hit (not a quick repeat) a red ring, sparks and a flare on the user.
 * - rage: when not running, the element look stays on at full strength with an aura cone, and the user keeps a faint glow.
 * - lead ('brow', 'horn', 'face' or 'beak'): the part the user leads with (leadPoint): a charge gathers there while charging up,
 *   the run's front and some element looks sit there, and the hit point is moved to its height (within the target's body).
 * - wings: the run's side trails come from the wing anchors. spin: 'top', 'wheel' or 'drill' (drawSpin, drawDrill). horns:
 *   drawHorns. spiral, jaws and fins: drawRush. spark, blaze and head (false: no steel spike): drawElementAura.
 * - rimA, rimSize, noRim: the user's glow strength (else RIM_STRENGTH), its size, or no glow.
 * - blow(use, kit, hit, palette, point, dir, scale): drawn in place of the standard hit effect; onHit (same arguments): drawn
 *   after the hit's other effects.
 * - pre and aura(use, kit, state, palette), noScar, cut and hideP (a hideParticles filter) are read as well, but no def in this
 *   file or in famH.js sets them.
 * away keeps the move going while the user is hidden (up in the sky); the move's own 2D lights and particles are hidden.
 */
const charge = (opts = {}) => ({
    away: true,
    hideLights: () => true,
    hideParticles: opts.hideP || (() => true),
    /**
     * Every frame (motion is noted even after the move has ended, but only a live move is drawn): until the user sets off, it
     * charges up where it stands; the first frame it runs, hides, leaves the ground or is hit, a burst where it stood. Then,
     * by state: underground, drawBurrow; hidden, a marker on the target; charging, the charge-up; else a line where it jumped
     * place, a shadow ring under it in the air, its spin or drill, and either the run (drawRush with the element look) or, before
     * the first hit (and always for rage), the element look alone.
     */
    frame(use, kit) {
      const data = use.data,
        motion = userMotion(use, kit);
      if (!use.live) return;
      const user = use.f,
        palette = paletteFor(opts, use),
        element = elementFor(opts, use),
        frame = kit.frame,
        centre = data.c,
        height = kit.H(user),
        radius = user.radius || 12,
        width = Math.max(opts.minW || 13, radius, height * 0.5) * (opts.wide || 1),
        fadeIn = Math.min(1, use.age / 6),
        z = motion.z;
      // data.g0: where the user stood on the first live frame (the ice and grass streaks start there). data.air, the last frame
      // it was in the air, is written but never read.
      (data.g0 == null && (data.g0 = kit.feet(user)), z > 5 && (data.air = frame));
      // spent: it has hit and is not still running on toward the target. rising: a slam going up before its hit. backing: on the
      // ground before its first hit, running away from the target (taking a run-up). going: moving, and none of those, and
      // not hidden.
      const spent = !opts.always && use.hits.length > 0 && !(motion.run && motion.flat.dot(aim(kit, use)) > 0.2),
        rising = !!opts.slam && motion.vy > 0.6 && !use.hits.length,
        backing = !opts.always && !use.hits.length && motion.run && z < 5 && motion.flat.dot(aim(kit, use)) < -0.3,
        going = motion.hot && !spent && !rising && !backing && !use.away,
        side = perp(motion.flat),
        length = width * 1.7 + Math.min(70, motion.sp3 * 3.2),
        brightness = (palette[0][0] + palette[0][1] + palette[0][2]) / 765,
        state = {
          c: centre,
          dir: motion.dir,
          flat: motion.flat,
          side: side,
          R: radius,
          H: height,
          W: width,
          a: fadeIn,
          going: going,
          fr: frame,
          z: z,
          m: motion,
          L: length,
          el: element,
          thin: opts.style === 'speed',
          huge: !!opts.huge,
          dim: Math.max(0.45, Math.min(1, 1.3 - brightness)),
          ld: opts.lead ? leadPoint(kit, user, opts.lead) : null,
          wings: opts.wings ? wingPoints(kit, user) : null,
        };
      // Take-off, once: a ground wave, a ring and a flare thrown forward, dust and sparks thrown back where it stood last frame;
      // big moves also shake the camera, and the biggest send a ring along the run and kick up gravel.
      if (!data.off && (going || use.away || z > 5 || use.hits.length)) {
        data.off = true;
        const from = data.pc || centre,
          ground = vec3(from.x, 0.7, from.z),
          start = from.clone(),
          dir = motion.dir.clone();
        ((opts.size || 1) >= 1.5 && shake(kit, 0.12 + 0.1 * (opts.size || 1) + (opts.huge ? 0.2 : 0), start),
          (opts.huge || (opts.size || 1) >= 1.8) &&
            (kit.spawn(16, (progress) =>
              drawRing(
                kit,
                start.clone().addScaledVector(dir, 6 + 22 * progress),
                dir,
                (10 + 34 * easeOut(progress)) * (opts.huge ? 1.3 : 1),
                2.6 * (1 - progress) + 0.6,
                palette[1],
                palette[0],
                palette[3],
                0.8 * (1 - progress) ** 1.3,
              ),
            ),
            kit.debris(vec3(ground.x, 2, ground.z), opts.huge ? 6 : 4, 2, GRAVEL[0], GRAVEL[1], 30, {
              size: 2,
              up: 1.2,
              dir: dir.clone().negate(),
              spread: 0.8,
            })),
          kit.spawn(18, (progress) =>
            kit.wave(ground, 6 + Math.min(50, 26 + width * 0.9) * easeOut(progress), palette[1], palette[0], 0.7 * (1 - progress) ** 1.3, {
              erode: progress * 0.5,
              hot: 0.4,
            }),
          ),
          kit.spawn(14, (progress) =>
            kit.part(
              'ring',
              start.clone().addScaledVector(dir, 4 + 16 * progress),
              8 + Math.min(30, 12 + width * 0.6) * easeOut(progress),
              palette[2],
              palette[0],
              0.8 * (1 - progress) ** 1.3,
              {
                add: true,
              },
            ),
          ),
          kit.spawn(6, (progress) =>
            kit.flare(
              start,
              (8 + width * 0.4) * (0.6 + 0.6 * easeOut(progress)),
              palette[2],
              palette[1],
              0.7 * (1 - progress * progress),
              0.4,
            ),
          ),
          kit.billow(vec3(ground.x, 2.5, ground.z), 5, 5 + width * 0.2, DUST[0], DUST[1], 32, 10, 0.3, 0.65),
          kit.sparks(start, 8, 4, palette[2], palette[1], 14, {
            dir: dir.clone().negate(),
            spread: 0.6,
            len: 8,
          }));
      }
      // Underground (fighter.underground, set while its 2D move has it burrowed). data.burrowed is written but never read.
      if (user.underground) {
        ((data.burrowed = true), drawBurrow(kit, use, palette, state));
        return;
      }
      // Hidden, up in the sky: a star twinkling high above where it was last seen, two rings closing in on the target's feet
      // over a faint glowing pool, and streaks falling round the target.
      if (use.away) {
        const target = use.t,
          targetFeet = kit.feet(target).setY(0.7),
          targetRadius = target.radius || 12,
          phase = (frame * 0.035) % 1,
          sky = data.sky || (data.sky = vec3(data.pc.x, Math.max(data.pc.y, 60) + 30, data.pc.z)),
          twinkle = 0.6 + 0.4 * Math.sin(frame * 0.9);
        kit.flare(sky, 8 * twinkle, WHITE, palette[1], 0.7 * twinkle, frame * 0.15);
        for (let i = 0; i < 2; i++) {
          const ringPhase = (phase + i * 0.5) % 1;
          kit.wave(targetFeet, targetRadius * (3.6 - 2.4 * ringPhase), palette[2], palette[0], 0.75 * ringPhase, {
            erode: 0.2,
          });
        }
        kit.pool(targetFeet, targetRadius * 1.3, palette[0], palette[3], 0.22, {
          add: true,
          erode: 0.45,
          scroll: 0.8,
        });
        for (let i = 0; i < 6; i++) {
          const fall = 90 - ((frame * 3 + i * 17) % 90),
            angle = i * 1.9;
          kit.streak(
            vec3(targetFeet.x + Math.cos(angle) * targetRadius * 1.6, 6 + fall, targetFeet.z + Math.sin(angle) * targetRadius * 1.6),
            DOWN,
            14,
            1.4,
            palette[2],
            palette[0],
            0.6 * (fall / 90),
          );
        }
        return;
      }
      data.sky = null;
      // Charging up: before it sets off, or when, before its first hit, it is on the ground and not running at the target.
      const charging = !data.off || (!going && !use.hits.length && z < 5 && !motion.blink);
      // The user's glow eases toward a goal (full while going, none once spent, up to 0.45 charging, 0.6 for a slam before its
      // hit, 0.3 for rage): 30% of the way a frame going up, 45% going down once spent, else 20%. Half as strong next to the
      // target.
      {
        const grow = Math.min(1, use.age / 18),
          goal = going ? 1 : spent ? 0 : charging ? 0.45 * grow : opts.slam && !use.hits.length ? 0.6 : opts.rage ? 0.3 : 0,
          previous = data.glow || 0;
        data.glow = previous + (goal - previous) * (goal > previous ? 0.3 : spent ? 0.45 : 0.2);
        const nearness = use.t
          ? 0.5 + 0.5 * clamp01((centre.distanceTo(kit.body(use.t)) - width * 0.6) / (width * 1.4 + (use.t.radius || 12)))
          : 1;
        data.glow > 0.03 &&
          !opts.noRim &&
          kit.rim?.(user, rimPalette(palette), data.glow * nearness * (opts.rimA ?? RIM_STRENGTH[element] ?? 0.48) * state.dim, {
            size: (opts.rimSize || 1) * (going ? 1.1 : 1),
            scroll: going ? 2.6 : 1.4,
            light: going || charging,
          });
      }
      // The charge-up, growing over 18 frames: a ring closing in on its feet again and again, a faint cone of light over it, six
      // streaks rising round it, a bloom and a light, a charge gathering at the lead point (gather), and the element look,
      // spin, drill and horns; huge adds flat arcs swirling up its body, gravel every 5 frames, a glow on the ground and a camera
      // shake every 8 frames.
      if (charging) {
        const grow = Math.min(1, use.age / 18),
          phase = (use.age * 0.07) % 1,
          base = vec3(centre.x, z + 0.7, centre.z);
        if (opts.huge) {
          for (let i = 0; i < 3; i++)
            kit.slash(
              vec3(centre.x, z + height * (0.2 + 0.35 * i), centre.z),
              roll(LIE_FLAT, use.age * 0.4 * (i % 2 ? 1 : -1) + i * 2),
              width * (1.7 - 0.2 * i) * (0.8 + 0.2 * grow),
              i % 2 ? palette[1] : palette[0],
              palette[3],
              0.6 * fadeIn * grow,
              {
                head: 0.8,
                tail: 0.05,
                hot: 0.1,
                scroll: 3,
              },
            );
          (use.age % 5 === 0 &&
            kit.debris(vec3(centre.x, 1.5, centre.z), 3, 1.2, GRAVEL[0], GRAVEL[1], 22, {
              size: 1.6,
              up: 1.1,
            }),
            kit.glowPool?.(base, width * 2.6, palette[0], 0.25 * grow),
            use.age % 8 === 0 && shake(kit, 0.15 * grow, centre));
        }
        (kit.wave(base, width * (2.9 - 1.9 * phase), palette[1], palette[0], 0.65 * phase * grow, {
          erode: 0.2,
          hot: 0.4,
        }),
          kit.cone(base, null, width * 1.35, height * (1.1 + 0.5 * grow), palette[0], palette[3], (0.1 + 0.1 * grow) * fadeIn, {
            scroll: 2.6,
            erode: 0.6,
            hot: 0,
            tileU: 1.2,
          }));
        for (let i = 0; i < 6; i++) {
          const angle = i * 1.047 + use.age * 0.2,
            rise = (use.age * 1.8 + i * 9) % (height * 1.1);
          kit.streak(
            vec3(centre.x + Math.cos(angle) * width * 1.25, z + 2 + rise, centre.z + Math.sin(angle) * width * 1.25),
            Y_AXIS,
            9,
            1.4,
            palette[2],
            palette[0],
            0.75 * grow * (1 - rise / (height * 1.1)),
          );
        }
        (kit.bloom(centre, width * 1.2, palette[0], 0.08 * grow),
          kit.light(centre, palette[1], 0.4 * grow, 80),
          // (No def sets head to true, so the second gather, at the face, never runs.)
          state.ld
            ? gather(kit, state.ld.clone().addScaledVector(motion.flat, radius * 0.25), palette, grow, radius * 0.5, use.seed)
            : opts.head && gather(kit, kit.head(user).addScaledVector(motion.flat, radius * 0.6), palette, grow, radius * 0.55, use.seed),
          (state.a = fadeIn * grow),
          drawElementAura(kit, use, opts, palette, element, state),
          opts.spin && opts.spin !== 'drill' && drawSpin(kit, use, opts, palette, state),
          opts.spin === 'drill' && drawDrill(kit, use, opts, palette, state),
          opts.horns && drawHorns(kit, use, palette, state),
          opts.pre && opts.pre(use, kit, state, palette));
        return;
      }
      // A jump of place (over 60 in one frame): a hot line from where it was to where it is, a glowing streak on the ground
      // (when low), a ring at each end, streaks along the line, and a flare and a ring where it left.
      if (motion.blink) {
        const from = data.pc.clone(),
          to = centre.clone(),
          dir = to.clone().sub(from).normalize(),
          groundFrom = vec3(from.x, 0.75, from.z),
          groundTo = vec3(to.x, 0.75, to.z);
        (kit.spawn(12, (progress) => {
          (kit.tube(from, to, 1.1 * (1 - progress * 0.6), palette[2], palette[1], 0.9 * (1 - progress), {
            hot: 0.5,
            scroll: 6,
          }),
            kit.tube(from, to, 3, palette[0], palette[3], 0.4 * (1 - progress), {
              erode: 0.3 + 0.5 * progress,
              scroll: 4,
              hot: 0,
            }));
        }),
          z < 6 &&
            kit.spawn(30, (progress) =>
              kit.crack(groundFrom, groundTo, width * 0.35, palette[1], palette[0], 0.8 * (1 - progress), {
                add: true,
                hot: 0.2,
                erode: 0.35 + 0.5 * progress,
                scroll: 2,
              }),
            ),
          kit.spawn(12, (progress) => {
            (drawRing(
              kit,
              from.clone().addScaledVector(dir, 4 + 10 * progress),
              dir,
              width * (0.5 + 0.9 * easeOut(progress)),
              width * 0.12 * (1 - progress) + 0.5,
              palette[1],
              palette[0],
              palette[3],
              0.8 * (1 - progress) ** 1.2,
            ),
              drawRing(
                kit,
                to.clone().addScaledVector(dir, -6 * progress),
                dir,
                width * (0.4 + 0.7 * easeOut(progress)),
                width * 0.1 * (1 - progress) + 0.5,
                palette[1],
                palette[0],
                palette[3],
                0.6 * (1 - progress) ** 1.2,
              ));
          }),
          kit.spawn(8, (progress, age, spawnSeed) => {
            for (let i = 0; i < 6; i++) {
              const pos = from
                .clone()
                .lerp(to, kit.rnd(spawnSeed, i))
                .add(
                  vec3(
                    kit.srnd(spawnSeed, i + 9) * width * 0.8,
                    kit.srnd(spawnSeed, i + 19) * width * 0.6,
                    kit.srnd(spawnSeed, i + 29) * width * 0.8,
                  ),
                );
              kit.streak(pos, dir, width * (1.5 + kit.rnd(spawnSeed, i + 39)), 1.4, palette[2], palette[0], 0.8 * (1 - progress));
            }
          }),
          kit.spawn(10, (progress) => {
            (kit.flare(from, 11 * (1 - progress * 0.4), WHITE, palette[1], 0.8 * (1 - progress), 0.5),
              kit.part('ring', from, 5 + 14 * easeOut(progress), palette[2], palette[0], 1 - progress, {
                add: true,
              }));
          }));
      }
      // In the air: a ring closing in under it and a faint pool, and while falling, streaks above it pointing down.
      if (z > 4) {
        const shadow = vec3(user.x, 0.7, user.y),
          phase = (frame * 0.05) % 1;
        if (
          (kit.wave(shadow, radius * (1.2 + 1.8 * (1 - phase)), palette[2], palette[0], 0.7 * phase, {
            erode: 0.2,
          }),
          kit.pool(shadow, radius * 1.2, palette[0], palette[3], 0.2, {
            add: true,
            erode: 0.45,
            scroll: 0.8,
          }),
          motion.vy < -1)
        )
          for (let i = 0; i < 5; i++) {
            const angle = i * 1.257 + frame;
            kit.streak(
              vec3(
                centre.x + Math.cos(angle) * width,
                centre.y + height * 0.5 + 10 + 12 * kit.rnd(frame, i),
                centre.z + Math.sin(angle) * width,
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
      // The drill shows while going or before the first hit; a spin all the time.
      if (
        (opts.spin === 'drill'
          ? (going || !use.hits.length) && drawDrill(kit, use, opts, palette, state)
          : opts.spin && drawSpin(kit, use, opts, palette, state),
        going)
      ) {
        drawRush(kit, use, opts, palette, state);
        // For always, the element look fades to 40% next to the target.
        const savedAlpha = state.a;
        (opts.always &&
          use.t &&
          (state.a =
            savedAlpha * (0.4 + 0.6 * clamp01((centre.distanceTo(kit.body(use.t)) - width) / (width * 2.5 + (use.t.radius || 12))))),
          drawElementAura(kit, use, opts, palette, element, state),
          (state.a = savedAlpha));
      } else if (opts.rage || (!use.hits.length && !spent)) {
        // The element look at 70% (full for rage); a rising slam also gets streaks under it pointing up; rage an aura cone and
        // a light.
        if (((state.a = fadeIn * (opts.rage ? 1 : 0.7)), drawElementAura(kit, use, opts, palette, element, state), rising))
          for (let i = 0; i < 5; i++) {
            const angle = i * 1.257 + frame * 0.3;
            kit.streak(
              vec3(
                centre.x + Math.cos(angle) * width,
                centre.y - height * 0.5 - 8 - 10 * kit.rnd(frame, i),
                centre.z + Math.sin(angle) * width,
              ),
              Y_AXIS,
              18 + 12 * kit.rnd(frame, i + 5),
              1.6,
              palette[2],
              palette[0],
              0.7,
            );
          }
        opts.rage &&
          (kit.cone(vec3(centre.x, z + 0.7, centre.z), null, width * 1.4, height * 1.7, palette[0], palette[3], 0.2, {
            scroll: 3,
            erode: 0.55,
            hot: 0,
            tileU: 1.2,
          }),
          kit.light(centre, palette[1], 0.5, 80));
      }
      (opts.horns && !use.hits.length && drawHorns(kit, use, palette, state), opts.aura && opts.aura(use, kit, state, palette));
    },
    /**
     * Each hit (hit.n counts them from 0). A repeat is a hit within 14 frames of the last one. Where it lands and from which
     * way: a slam comes down from above (at 0.35 × height over the body centre); a user moving 3–60 units this frame hits along
     * its motion (but not in speed-style hits after the first, unless always); speed style and always hit from an angle that
     * turns 2.2 radians each hit; otherwise straight from the user, on the near side of the target (near). With lead (not for
     * slams) the point takes the lead point's height, kept within 0.3–0.85 of the target's height. Then opts.blow, or:
     * - a hit burst (kit.strikeHit in hitPalette), smaller for speed style, repeats and fire or dragon;
     * - unless a repeat or speed style: two rings sliding out along dir (not for slams), gravel and dust at the target's feet, a
     *   glow on the ground (not for slams, craters or heavy hits), a camera shake, and a fading shell (not for huge);
     * - unless a slam or speed style: a cone of energy shooting through the target along dir, and two rings (one on a repeat);
     * - speed style (or cut): a glint on the target and a slash line through its body along dir: a line drawn across it (only
     *   when the user is not moving), a hot line spreading both ways from its centre, and a ring after 3 frames (not on odd
     *   repeats).
     * After that: the element splash (not on odd repeats, nor for always within 50 frames of the last one), a crater for slams,
     * crater moves and heavy hits (not on repeats; a slam's lies between the two fighters), the recoil flash on the user, and
     * opts.onHit.
     */
    hit(use, kit, hit) {
      const data = use.data,
        user = use.f,
        target = hit.t,
        palette = paletteFor(opts, use),
        element = elementFor(opts, use),
        frame = kit.frame,
        seed = use.seed + hit.n * 97,
        aimDir = aim(kit, {
          f: user,
          t: target,
        }),
        // How the user moved since the last frame hook (hits come in before this frame's hook runs).
        z = Math.max(0, user.z || 0),
        dx = user.x - (data.px ?? user.x),
        dy = user.y - (data.py ?? user.y),
        dz = z - (data.pz ?? z),
        speed = Math.hypot(dx, dz, dy),
        moving = speed > 3 && speed < 60,
        repeat = data.lastHit != null && frame - data.lastHit < 14,
        heavy = opts.heavy != null && hit.n >= opts.heavy;
      data.lastHit = frame;
      const weight = hitWeight(kit, hit),
        scale = sizeOf(kit, target) * (0.55 + 0.3 * (opts.size || 1.5)) * (heavy ? 1.25 : 1) * (opts.huge ? 1.3 : 1),
        feet = kit.feet(target).setY(0.7),
        radius = target.radius || 12,
        height = kit.H(target),
        slam = opts.slam && !(opts.heavy != null && !heavy);
      let dir, point;
      if (slam) ((dir = aimDir.clone().multiplyScalar(0.3).add(DOWN).normalize()), (point = kit.body(target)), (point.y += height * 0.35));
      else if (moving && !(opts.style === 'speed' && hit.n > 0 && !opts.always))
        ((dir = vec3(dx / speed, (dz / speed) * 0.6, dy / speed).normalize()),
          (point = kit.body(target).addScaledVector(dir, -radius * 0.8)));
      else if (opts.style === 'speed' || opts.always) {
        const angle = hit.n * 2.2 + kit.srnd(seed, 1) * 0.3;
        ((dir = vec3(
          aimDir.x * Math.cos(angle) - aimDir.z * Math.sin(angle),
          kit.srnd(seed, 2) * 0.16,
          aimDir.x * Math.sin(angle) + aimDir.z * Math.cos(angle),
        ).normalize()),
          (point = kit.body(target).addScaledVector(dir, -radius * 0.7)));
      } else ((dir = aimDir), (point = near(kit, user, target, aimDir)));
      if (opts.lead && !slam) {
        const leadY = leadPoint(kit, user, opts.lead).y,
          targetFeetY = feetY(target);
        point.y = Math.max(targetFeetY + height * 0.3, Math.min(targetFeetY + height * 0.85, leadY));
      }
      if (opts.blow) opts.blow(use, kit, hit, palette, point, dir, scale);
      else {
        const isSpeed = opts.style === 'speed';
        if (
          (kit.strikeHit(
            point,
            hitPalette(palette),
            scale * (isSpeed ? 0.75 : repeat || element === 'fire' || element === 'dragon' ? 0.8 : 0.95),
            dir,
            {
              smoke: !repeat && !isSpeed,
              ring: !(slam || opts.crater),
              h: hit,
            },
          ),
          !repeat && !isSpeed)
        ) {
          if (!slam)
            for (let i = 0; i < 2; i++)
              after(kit, i * 3, () =>
                kit.spawn(16, (progress) =>
                  drawRing(
                    kit,
                    point.clone().addScaledVector(dir, (10 + i * 8 + 34 * easeOut(progress)) * scale),
                    dir,
                    (8 + i * 6 + 24 * easeOut(progress)) * scale * (0.8 + 0.4 * weight),
                    (2.6 * (1 - progress) + 0.6) * scale,
                    palette[1],
                    palette[0],
                    palette[3],
                    0.85 * (1 - progress) ** 1.3,
                    {
                      erode: progress * 0.5,
                    },
                  ),
                ),
              );
          (kit.debris(
            vec3(feet.x, 2, feet.z),
            Math.round((3 + 6 * weight) * (kit.lite ? 0.5 : 1)),
            1.8 + 1.6 * weight,
            GRAVEL[0],
            GRAVEL[1],
            36,
            {
              size: 2 * Math.sqrt(scale),
              up: 1.2,
              dir: vec3(dir.x, 0, dir.z).normalize(),
              spread: 0.8,
              bounce: 0.4,
            },
          ),
            kit.billow(vec3(feet.x, 3, feet.z), 3, 6 * scale, DUST[0], DUST[1], 40, radius, 0.35, 0.6, {
              drift: vec3(dir.x * 0.25, 0, dir.z * 0.25),
            }),
            slam ||
              opts.crater ||
              heavy ||
              kit.spawn(22, (progress) => kit.glowPool?.(feet, (26 + 14 * weight) * scale, palette[0], 0.2 * (1 - progress))),
            shake(kit, (0.18 + 0.5 * weight) * Math.min(1.3, (opts.size || 1.5) / 1.6) + (opts.huge ? 0.35 : 0), point));
        }
        if (
          (!repeat &&
            !isSpeed &&
            !opts.huge &&
            kit.spawn(20, (progress) =>
              kit.shell(
                point,
                (6 + 22 * easeOut(progress)) * scale,
                palette[0],
                palette[3],
                0.3 * (1 - 0.6 * weight) * (1 - progress) ** 1.5,
                {
                  erode: 0.3 + progress * 0.6,
                  scroll: 1.5,
                  hot: 0,
                },
              ),
            ),
          !slam && !isSpeed)
        ) {
          kit.spawn(12, (progress) => {
            const reach = 44 * scale * easeOut(progress);
            kit.cone(
              point.clone().addScaledVector(dir, reach),
              dir.clone().negate(),
              9 * scale * (1 - progress * 0.5),
              reach,
              palette[0],
              palette[3],
              0.6 * (1 - progress) ** 1.4,
              {
                scroll: 4,
                erode: 0.25 + progress * 0.6,
                hot: 0.2,
              },
            );
          });
          for (let i = 0; i < (repeat ? 1 : 2); i++)
            after(kit, i * 3, () =>
              kit.spawn(14, (progress) =>
                kit.part(
                  'ring',
                  point.clone().addScaledVector(dir, 6 + i * 10 + 8 * progress),
                  (9 + i * 5 + 20 * easeOut(progress)) * scale,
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
        if (opts.style === 'speed' || opts.cut) {
          // A cross of two glints on the target's body.
          {
            const body = kit.body(target),
              rotation = kit.rnd(seed, 5) * 3;
            (kit.spawn(9, (progress) => {
              (kit.part(
                'glint',
                body,
                (12 + 10 * weight) * scale * (0.6 + 0.6 * easeOut(progress)),
                palette[1],
                palette[0],
                0.95 * (1 - progress),
                {
                  add: true,
                  rot: rotation,
                },
              ),
                kit.part('glint', body, (7 + 6 * weight) * scale, palette[2], palette[1], 0.7 * (1 - progress * progress), {
                  add: true,
                  rot: rotation + 0.785,
                }));
            }),
              shake(kit, 0.12 + 0.3 * weight, body));
          }
          const lineCentre = kit.body(target),
            reach = 74 * scale,
            lineStart = lineCentre.clone().addScaledVector(dir, -reach),
            lineEnd = lineCentre.clone().addScaledVector(dir, reach),
            trailKey = `cH${use.id}_${hit.n % 4}`;
          // The line drawn across the target in about 5 frames, its tail following, with a flare and a trail at its head.
          (moving ||
            kit.spawn(11, (progress) => {
              const headShare = easeOut(progress * 2.2),
                tailShare = easeOut(Math.max(0, progress * 2.2 - 0.9)),
                head = lineStart.clone().lerp(lineEnd, Math.min(1, headShare)),
                tail = lineStart.clone().lerp(lineEnd, Math.min(1, tailShare));
              (kit.tube(tail, head, 0.75 * scale, palette[2], palette[1], 1 - progress * progress, {
                hot: 0.7,
                scroll: 6,
              }),
                kit.tube(tail, head, 2 * scale, palette[0], palette[3], 0.45 * (1 - progress), {
                  erode: 0.25 + 0.4 * progress,
                  scroll: 4,
                  hot: 0,
                }),
                headShare < 1 &&
                  (kit.flare(head, 7 * scale, WHITE, palette[1], 0.8, progress * 4),
                  kit.trail(trailKey, head, 1.5 * scale, palette[0], palette[3], 14)));
            }),
            kit.spawn(24, (progress) => {
              const spread = easeOut(progress * 5),
                coreWidth = 1 * scale * (1 - progress);
              (kit.tube(
                lineCentre.clone().addScaledVector(dir, -reach * 0.62 * spread),
                lineCentre.clone().addScaledVector(dir, reach * 0.62 * spread),
                coreWidth,
                WHITE,
                palette[1],
                1 - progress,
                {
                  hot: 1,
                  scroll: 3,
                },
              ),
                kit.tube(
                  lineCentre.clone().addScaledVector(dir, -reach * 0.62 * spread),
                  lineCentre.clone().addScaledVector(dir, reach * 0.62 * spread),
                  2.2 * scale,
                  palette[0],
                  palette[3],
                  0.3 * (1 - progress),
                  {
                    erode: 0.3 + 0.5 * progress,
                    scroll: 4,
                    hot: 0,
                  },
                ));
            }),
            (!repeat || hit.n % 2 === 0) &&
              after(kit, 3, () => {
                const ringPos = lineCentre.clone().addScaledVector(dir, reach * 0.55);
                kit.spawn(12, (progress) =>
                  kit.part(
                    'ring',
                    ringPos.clone().addScaledVector(dir, 10 * progress),
                    (5 + 16 * easeOut(progress)) * scale,
                    palette[1],
                    palette[0],
                    (1 - progress) ** 1.3,
                    {
                      add: true,
                    },
                  ),
                );
              }));
        }
      }
      // data.aft: the frame of the last element splash.
      const splashCooling = opts.always && data.aft != null && frame - data.aft < 50;
      ((!repeat || hit.n % 2 === 0) &&
        !splashCooling &&
        ((data.aft = frame), elementSplash(kit, element, palette, point, feet, scale * (repeat ? 0.8 : 1), dir, target, seed)),
        (slam || opts.crater || heavy) &&
          !repeat &&
          impactCrater(
            kit,
            slam ? vec3((feet.x + kit.feet(user).x) / 2, 0.7, (feet.z + kit.feet(user).z) / 2) : feet,
            scale * (opts.crater && !slam ? 0.85 : 1),
            palette,
            seed,
            weight,
            !!opts.huge,
            height,
            slam ? Math.max(user.radius || 12, kit.H(user) * 0.5) : 0,
          ),
        // Recoil: sparks back off the user, a red ring and a flare on its body.
        opts.recoil &&
          !repeat &&
          after(kit, 4, () => {
            const userBody = kit.body(user),
              ringRadius = Math.max(user.radius || 12, kit.H(user) * 0.5);
            (kit.sparks(userBody, 9, 3.2, palette[2], palette[0], 16, {
              dir: dir.clone().negate(),
              spread: 1,
              len: 6,
            }),
              kit.spawn(14, (progress) =>
                kit.part(
                  'ring',
                  userBody,
                  ringRadius * (0.9 + 0.9 * easeOut(progress)),
                  [255, 170, 140],
                  [200, 40, 30],
                  0.8 * (1 - progress) ** 1.3,
                  {
                    add: true,
                  },
                ),
              ),
              kit.spawn(6, (progress) =>
                kit.flare(userBody, 10 * (0.6 + 0.5 * progress), [255, 230, 220], [255, 110, 80], 0.6 * (1 - progress), 0.8),
              ));
          }),
        opts.onHit && opts.onHit(use, kit, hit, palette, point, dir, scale));
    },
    // A miss, once per move: a small crater at the user's feet for slam and crater moves, and the whiff burst.
    miss(use, kit, hit) {
      const data = use.data,
        palette = paletteFor(opts, use);
      data.missShown ||
        ((data.missShown = true),
        (opts.slam || opts.crater) && impactCrater(kit, kit.feet(use.f), 0.6, palette, use.seed, 0.15),
        whiffBurst(kit, use, palette, 1));
    },
    // The end, if the user set off: the whiff burst (a little smaller) when nothing was hit or shown for a miss, else a small
    // ground wave and dust at its feet as it lands.
    end(use, kit) {
      const data = use.data,
        palette = paletteFor(opts, use),
        feet = kit.feet(use.f).setY(0.7);
      if (data.off) {
        if (!use.hits.length && !data.missShown) {
          ((data.missShown = true), whiffBurst(kit, use, palette, 0.9));
          return;
        }
        (kit.spawn(14, (progress) =>
          kit.wave(feet, 5 + 24 * easeOut(progress), palette[2], palette[0], 0.65 * (1 - progress) ** 1.3, {
            erode: progress * 0.5,
          }),
        ),
          kit.billow(vec3(feet.x, 2.5, feet.z), 3, 5, DUST[0], DUST[1], 26, 8, 0.3, 0.5));
      }
    },
  }),
  // The move palettes. An orange one (not used).
  ORANGE_COLORS = [
    [255, 150, 70],
    [255, 210, 150],
    [255, 250, 230],
    [200, 80, 30],
  ],
  // Giga Impact: orange with a deep purple dark colour.
  GIGA_IMPACT_COLORS = [
    [255, 118, 40],
    [255, 176, 84],
    [255, 222, 160],
    [110, 26, 96],
  ],
  // Dragon Rush: purple.
  DRAGON_RUSH_COLORS = [
    [128, 64, 246],
    [172, 122, 255],
    [210, 184, 255],
    [52, 18, 146],
  ],
  // Heavy Slam: dark steel blue.
  HEAVY_SLAM_COLORS = [
    [72, 92, 136],
    [118, 142, 186],
    [160, 182, 220],
    [30, 40, 72],
  ],
  // Iron Head and Gyro Ball: steel blue (also Heavy Slam's dust cone).
  STEEL_COLORS = [
    [92, 118, 168],
    [146, 170, 210],
    [184, 202, 234],
    [44, 60, 98],
  ],
  // Quick Attack: gold.
  GOLD_COLORS = [
    [255, 214, 90],
    [255, 238, 170],
    [255, 252, 230],
    [220, 140, 30],
  ],
  // Facade while the user has a status: red.
  FACADE_COLORS = [
    [255, 96, 60],
    [255, 170, 110],
    [255, 236, 214],
    [160, 30, 24],
  ],
  // Raging Bull: orange red.
  RAGING_BULL_COLORS = [
    [236, 120, 70],
    [255, 190, 130],
    [255, 240, 220],
    [150, 40, 24],
  ],
  // Sky Attack: blue with gold light and hot colours.
  SKY_ATTACK_COLORS = [
    [70, 132, 244],
    [255, 204, 84],
    [255, 228, 150],
    [30, 72, 196],
  ],
  // High Horsepower and Drill Run: orange tan.
  GROUND_COLORS = [
    [222, 150, 64],
    [246, 196, 112],
    [255, 236, 190],
    [132, 78, 30],
  ],
  // Liquidation, Waterfall, Aqua Jet, Wave Crash and Flip Turn: blue.
  WATER_COLORS = [
    [36, 110, 220],
    [86, 164, 240],
    [180, 222, 255],
    [12, 46, 146],
  ],
  // Ice Spinner: pale blue.
  ICE_COLORS = [
    [80, 170, 240],
    [150, 214, 255],
    [214, 240, 255],
    [30, 90, 190],
  ],
  // U-turn: green.
  BUG_COLORS = [
    [124, 178, 30],
    [176, 214, 64],
    [226, 246, 160],
    [54, 88, 10],
  ],
  // Zen Headbutt: pink.
  PSYCHIC_COLORS = [
    [230, 72, 176],
    [250, 140, 212],
    [255, 204, 236],
    [128, 28, 108],
  ],
  // Wild Charge and Volt Tackle: yellow.
  ELECTRIC_COLORS = [
    [255, 196, 20],
    [255, 228, 100],
    [255, 244, 180],
    [210, 116, 0],
  ],
  // Head Smash, Accelerock and Rollout: brown tan.
  ROCK_COLORS = [
    [206, 128, 56],
    [236, 172, 96],
    [248, 210, 150],
    [92, 52, 22],
  ],
  // Brave Bird: deep blue.
  BRAVE_BIRD_COLORS = [
    [36, 92, 246],
    [92, 148, 255],
    [146, 188, 255],
    [16, 34, 156],
  ],
  // Acrobatics, Drill Peck, Aerial Ace, Bounce and Fly: sky blue.
  SKY_COLORS = [
    [54, 122, 238],
    [104, 166, 250],
    [156, 200, 255],
    [22, 58, 172],
  ],
  // Outrage: purple with orange light and hot colours.
  OUTRAGE_COLORS = [
    [136, 66, 248],
    [255, 134, 74],
    [255, 196, 150],
    [58, 18, 150],
  ],
  /**
   * A claw slash across pos over life frames, in the plane square to dir (turned toward the camera, see show) and turned by angle:
   * the arc sweeps in over the first third, holds, then its tail catches up and it fades over the second half. A dark, not
   * additive arc of palette's dark colour under a glowing one of main. Its centre is put 0.55 × size back along the arc's own x so
   * the arc passes over pos.
   */
  darkSlash = (kit, pos, dir, size, palette, angle, life = 16) => {
    const quat = roll(show(dir), angle),
      centre = pos.clone().addScaledVector(vec3(1, 0, 0).applyQuaternion(quat), -size * 0.55);
    kit.spawn(life, (progress) => {
      const head = easeOut(Math.min(1, progress * 3.2)) * 1.1,
        tail = progress < 0.3 ? -0.2 : ((progress - 0.3) / 0.7) * 0.9,
        fade = progress < 0.5 ? 1 : 1 - (progress - 0.5) / 0.5;
      (kit.slash(centre, quat, size * 1.3, palette[3], [24, 8, 40], fade * 0.7, {
        add: false,
        head: head,
        tail: tail - 0.1,
        scroll: 1.6,
        hot: 0,
        erode: 0.2 + progress * 0.6,
      }),
        kit.slash(centre, quat, size * 1.1, palette[0], palette[3], 0.55 * fade, {
          head: head,
          tail: tail,
          scroll: 2.5,
          hot: 0,
          erode: progress * 0.5,
        }));
    });
  },
  // Like darkSlash, but both arcs glow: a bright one (light to main) over a wider, fainter one (main to dark).
  glowSlash = (kit, pos, dir, size, palette, angle, life = 16) => {
    const quat = roll(show(dir), angle),
      centre = pos.clone().addScaledVector(vec3(1, 0, 0).applyQuaternion(quat), -size * 0.55);
    kit.spawn(life, (progress) => {
      const head = easeOut(Math.min(1, progress * 3.2)) * 1.1,
        tail = progress < 0.3 ? -0.2 : ((progress - 0.3) / 0.7) * 0.9,
        fade = progress < 0.5 ? 1 : 1 - (progress - 0.5) / 0.5;
      (kit.slash(centre, quat, size * 1.1, palette[1], palette[0], 0.75 * fade, {
        head: head,
        tail: tail,
        scroll: 2.5,
        hot: 0.2,
        erode: progress * 0.5,
      }),
        kit.slash(centre, quat, size * 1.3, palette[0], palette[3], fade * 0.45, {
          head: head,
          tail: tail - 0.1,
          scroll: 1.6,
          hot: 0,
          erode: 0.2 + progress * 0.6,
        }));
    });
  },
  // Heavy Slam's onHit: three grey shock waves spreading over the ground from the target's feet (after 2, 6 and 10 frames) and a
  // steel-blue cone of dust shooting up there. use, palette, point and dir are not used.
  heavySlamShockwave = (use, kit, hit, palette, point, dir, scale) => {
    const feet = kit.feet(hit.t).setY(1);
    for (let i = 0; i < 3; i++)
      after(kit, 2 + i * 4, () =>
        kit.spawn(20, (progress) =>
          kit.wave(
            vec3(feet.x, 1 + i * 0.4, feet.z),
            (10 + (54 + 14 * i) * easeOut(progress)) * scale,
            i % 2 ? [104, 120, 148] : [134, 150, 176],
            [48, 58, 80],
            0.9 * (1 - progress) ** 1.2,
            {
              add: false,
              erode: 0.14 + progress * 0.5,
              hot: 0,
              scroll: 0.6,
            },
          ),
        ),
      );
    kit.spawn(14, (progress) =>
      kit.cone(
        vec3(feet.x, 0, feet.z),
        null,
        (hit.t.radius || 12) * 1.3 * (1 + 0.5 * progress),
        kit.H(hit.t) * 2.2 * easeOut(progress * 2),
        STEEL_COLORS[1],
        STEEL_COLORS[3],
        0.5 * (1 - progress) ** 1.3,
        {
          scroll: 3.5,
          erode: 0.3 + 0.6 * progress,
          hot: 0.15,
        },
      ),
    );
  },
  // Every move plays charge's flow (charge-up, take-off burst, run, hit effects, a burst on a miss); each note says what it adds or
  // changes.
  CUSTOM = {
    // Heavy Slam: the steel look without a spike (streaks rising round it, flickering flares, a sheen); a big take-off; streaks under it as
    // it rises. Each hit comes down from above: a crater between the two, the steel splash, and three grey shock waves and a dust cone at
    // the target (heavySlamShockwave). A miss leaves a small crater at its feet.
    'Heavy Slam': charge({
      colors: HEAVY_SLAM_COLORS,
      el: 'steel',
      head: false,
      size: 1.9,
      slam: true,
      onHit: heavySlamShockwave,
    }),
    // Outrage: dragon flames round the user, kept at full strength with an aura cone whenever it is not running (rage), and a faint glow.
    // Each hit: three claw slashes stacked up the target (darkSlash), purple on even hits (hit.n counts from 0) and orange on odd
    // ones, then a hit burst (with rings on even hits) and sparks flying up; a dragon splash at most every 50 frames.
    Outrage: charge({
      colors: OUTRAGE_COLORS,
      el: 'dragon',
      size: 1.6,
      rage: true,
      always: true,
      rimA: 0.3,
      blow(use, kit, hit, palette, point, dir, scale) {
        const reach = kit.H(hit.t) * 0.66,
          odd = hit.n % 2,
          colors = odd
            ? [[255, 130, 60], [255, 170, 100], palette[2], [170, 50, 24]]
            : [[130, 70, 255], [160, 110, 255], palette[2], palette[3]];
        for (let i = -1; i <= 1; i++)
          darkSlash(kit, point.clone().add(vec3(0, i * reach * 0.44, 0)), dir, reach, colors, (odd ? -0.75 : 0.75) + hit.n * 0.2, 14);
        after(kit, 2, () => {
          (kit.strikeHit(point, hitPalette(colors), scale * (hit.n % 2 ? 0.45 : 0.6), dir, {
            smoke: false,
            ring: hit.n % 2 === 0,
            lines: hit.n % 2 === 0,
            h: hit,
          }),
            kit.sparks(point, 8, 4.2, colors[1], colors[0], 16, {
              dir: vec3(0, 1, 0),
              spread: 0.7,
              len: 8,
              w: 1.7,
            }));
        });
      },
    }),
    // Giga Impact: no element look; a huge charge-up (swirling arcs, gravel, camera shakes) and take-off, a wide run with spiral arcs round
    // its cone, and on each hit a huge crater with a column of light, stars and dust.
    'Giga Impact': charge({
      colors: GIGA_IMPACT_COLORS,
      el: 'plain',
      size: 2.2,
      wide: 1.2,
      spiral: true,
      crater: true,
      huge: true,
      rimSize: 1.2,
    }),
    // Dragon Rush: dragon flames, a charge gathering at the face, and while running dragon jaws snapping at its front with yellow eyes,
    // fins sweeping back and trails circling it; each hit leaves a crater and a dragon splash.
    'Dragon Rush': charge({
      type: 'dragon',
      colors: DRAGON_RUSH_COLORS,
      el: 'dragon',
      size: 1.7,
      fins: true,
      jaws: true,
      crater: true,
      lead: 'face',
    }),
    // Iron Head: a steel spike out of the brow (a charge gathers there first), with a sheen and rising streaks; the steel splash on each
    // hit.
    'Iron Head': charge({
      colors: STEEL_COLORS,
      el: 'steel',
      size: 1.4,
      lead: 'brow',
    }),
    // Flare Blitz: fire (flame ring, flame trail, embers, glowing skid marks), a big take-off, the fire splash and the recoil flash.
    'Flare Blitz': charge({
      type: 'fire',
      size: 1.8,
      recoil: true,
      minW: 17,
    }),
    // Quick Attack: a gold dash: speed lines and a path line, each hit a cut through the target (a glint and a slash line).
    'Quick Attack': charge({
      colors: GOLD_COLORS,
      el: 'plain',
      style: 'speed',
      size: 1,
      always: true,
    }),
    // Acrobatics: a wind dash with wisps streaming back and wing trails; each hit is a cut with a glowing claw slash (glowSlash); from the
    // third hit a second, bigger slash, bigger effects and a crater.
    Acrobatics: charge({
      colors: SKY_COLORS,
      el: 'wind',
      size: 1.3,
      style: 'speed',
      always: true,
      heavy: 2,
      wings: true,
      onHit(use, kit, hit, palette, point, dir, scale) {
        const reach = kit.H(hit.t) * 0.7;
        (glowSlash(kit, point, dir, reach, palette, hit.n * 2.1 + 0.5),
          hit.n >= 2 && glowSlash(kit, point, dir, reach * 1.25, palette, hit.n * 2.1 + 2.1, 20));
      },
    }),
    // Drill Peck: a drill on the beak, wind blades, wisps and feathers while running, wing trails, and the wind splash (whirling arcs,
    // feathers).
    'Drill Peck': charge({
      colors: SKY_COLORS,
      el: 'wind',
      size: 1.3,
      spin: 'drill',
      lead: 'beak',
      wings: true,
    }),
    // Brave Bird: the wind look with a flame trail (blaze), the run led by the beak, wing trails, a big take-off, the wind splash and the
    // recoil flash.
    'Brave Bird': charge({
      colors: BRAVE_BIRD_COLORS,
      el: 'wind',
      size: 1.9,
      recoil: true,
      wide: 1.1,
      blaze: true,
      lead: 'beak',
      wings: true,
    }),
    // Wild Charge: bolts round the body and an electric orb at the face shooting small bolts, glowing skid marks, the electric splash and
    // the recoil flash.
    'Wild Charge': charge({
      type: 'electric',
      colors: ELECTRIC_COLORS,
      size: 1.6,
      recoil: true,
      minW: 16,
      lead: 'face',
      spark: true,
    }),
    // Body Slam: no element look; a slam, so streaks under it as it rises and a crater between the two on each hit.
    'Body Slam': charge({
      type: 'normal',
      size: 1.6,
      slam: true,
    }),
    // Liquidation: a water sheath and bubble round the runner, drops, a V wake on the ground and spray; the water splash on each hit.
    Liquidation: charge({
      type: 'water',
      colors: WATER_COLORS,
      size: 1.5,
    }),
    // Volt Tackle: the electric look on a wide run with spiral arcs round it, a big take-off and the recoil flash.
    'Volt Tackle': charge({
      type: 'electric',
      colors: ELECTRIC_COLORS,
      size: 1.9,
      recoil: true,
      wide: 1.15,
      spiral: true,
      minW: 19,
    }),
    // Waterfall: like Liquidation, a little wider.
    Waterfall: charge({
      type: 'water',
      colors: WATER_COLORS,
      size: 1.5,
      wide: 1.1,
    }),
    // Zen Headbutt: pink rings sent out ahead of the brow and a shell round it; the psychic splash (rings, circling stars).
    'Zen Headbutt': charge({
      type: 'psychic',
      colors: PSYCHIC_COLORS,
      size: 1.4,
      lead: 'brow',
    }),
    // Aerial Ace: a wind dash with wisps and wing trails; each hit is a cut with a glowing claw slash (glowSlash).
    'Aerial Ace': charge({
      colors: SKY_COLORS,
      el: 'wind',
      size: 1.1,
      style: 'speed',
      always: true,
      wings: true,
      onHit(use, kit, hit, palette, point, dir, scale) {
        glowSlash(kit, point, dir, kit.H(hit.t) * 0.8, palette, 0.5 + hit.n * 2.1, 18);
      },
    }),
    // Rapid Spin: spins like a top (flat arcs, a dark funnel, circling streaks) with no glow.
    'Rapid Spin': charge({
      type: 'normal',
      size: 1,
      spin: 'top',
      always: true,
      noRim: true,
    }),
    // Ice Spinner: a top spin with no glow, snow round it, a frost streak on the ground and circling ice shards; the ice splash.
    'Ice Spinner': charge({
      type: 'ice',
      colors: ICE_COLORS,
      size: 1.3,
      spin: 'top',
      always: true,
      noRim: true,
    }),
    // Skull Bash: no element look; a charge gathers at the brow, a big take-off, and each hit leaves a crater.
    'Skull Bash': charge({
      type: 'normal',
      size: 1.9,
      crater: true,
      lead: 'brow',
    }),
    // Flame Charge: the fire look, with the side trails from the wings.
    'Flame Charge': charge({
      type: 'fire',
      size: 1.2,
      wings: true,
    }),
    // Body Press: no element look (fighting is plain); a slam with a crater between the two.
    'Body Press': charge({
      type: 'fighting',
      size: 1.7,
      slam: true,
    }),
    // Sky Attack: the wind look in blue and gold, led by the beak, wing trails, a big take-off and a crater on each hit.
    'Sky Attack': charge({
      colors: SKY_ATTACK_COLORS,
      el: 'wind',
      size: 2.1,
      wide: 1.15,
      crater: true,
      lead: 'beak',
      wings: true,
    }),
    // High Horsepower: chunks hopping round its feet; every hit is heavy (bigger, with a crater), and a stomp at its own foot: a ring, dust
    // and gravel.
    'High Horsepower': charge({
      colors: GROUND_COLORS,
      el: 'ground',
      size: 1.6,
      crater: true,
      heavy: 0,
      onHit(use, kit, hit, palette, point, dir, scale) {
        const foot = kit.foot(use.f);
        ((foot.y = 0.8),
          kit.spawn(16, (progress) =>
            drawRing(
              kit,
              foot,
              Y_AXIS,
              (6 + 30 * easeOut(progress)) * scale,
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
          kit.billow(vec3(foot.x, 3, foot.z), 4, 5 * scale, DUST[0], DUST[1], 34, 8 * scale, 0.35, 0.6),
          kit.debris(vec3(foot.x, 2, foot.z), 4, 2.2, GRAVEL[0], GRAVEL[1], 30, {
            size: 2,
            up: 1.4,
            bounce: 0.4,
          }));
      },
    }),
    // Drill Run: a drill on the horn and chunks round its feet; while burrowed, a drill tip ploughing through the ground (drawBurrow).
    'Drill Run': charge({
      colors: GROUND_COLORS,
      el: 'ground',
      size: 1.4,
      spin: 'drill',
      lead: 'horn',
    }),
    // U-turn: a green dash (bug is plain) with wing trails; each hit a cut.
    'U-turn': charge({
      type: 'bug',
      colors: BUG_COLORS,
      size: 1.1,
      style: 'speed',
      always: true,
      wings: true,
    }),
    // Flying Press: the wind look (wind blades in the air) and a slam with a crater between the two.
    'Flying Press': charge({
      type: 'fighting',
      el: 'wind',
      size: 1.6,
      slam: true,
    }),
    // Double-Edge: no element look; a big take-off and the recoil flash.
    'Double-Edge': charge({
      type: 'normal',
      size: 1.8,
      recoil: true,
    }),
    // Bounce: the wind look; while hidden up in the sky, a marker on the target; it comes down as a slam with a crater.
    Bounce: charge({
      colors: SKY_COLORS,
      el: 'wind',
      size: 1.5,
      slam: true,
    }),
    // Gyro Ball: a steel-blue top spin with no glow and no element look.
    'Gyro Ball': charge({
      colors: STEEL_COLORS,
      el: 'plain',
      size: 1.5,
      spin: 'top',
      always: true,
      noRim: true,
    }),
    // Flame Wheel: rolls as a wheel of fire, embers and sparks thrown back where it touches the ground.
    'Flame Wheel': charge({
      type: 'fire',
      size: 1.3,
      spin: 'wheel',
    }),
    // Head Smash: huge, with chunks round its feet and a charge at the brow; each hit a huge crater, and the recoil flash.
    'Head Smash': charge({
      colors: ROCK_COLORS,
      el: 'ground',
      size: 2,
      crater: true,
      recoil: true,
      huge: true,
      lead: 'brow',
    }),
    // Aqua Jet: a water dash: the water sheath with speed lines and a path line; hits are cuts.
    'Aqua Jet': charge({
      type: 'water',
      colors: WATER_COLORS,
      size: 1.1,
      style: 'speed',
    }),
    // Fly: like Bounce, with the side trails from the wings.
    Fly: charge({
      colors: SKY_COLORS,
      el: 'wind',
      size: 1.5,
      slam: true,
      wings: true,
    }),
    // Raging Bull: glowing horns until it hits, an aura cone whenever it is not running (rage); on each hit a cone of light at the target
    // and two slashes crossing it.
    'Raging Bull': charge({
      colors: RAGING_BULL_COLORS,
      el: 'plain',
      size: 1.6,
      horns: true,
      rage: true,
      lead: 'horn',
      onHit(use, kit, hit, palette, point, dir, scale) {
        const target = hit.t,
          feet = kit.feet(target).setY(0),
          radius = target.radius || 12;
        kit.spawn(16, (progress) =>
          kit.cone(
            feet,
            null,
            radius * 1.2 * (1 + 0.5 * progress),
            kit.H(target) * 2.6 * easeOut(progress * 2),
            palette[1],
            palette[3],
            0.5 * (1 - progress) ** 1.3,
            {
              scroll: 4,
              erode: 0.3 + 0.6 * progress,
              hot: 0.15,
            },
          ),
        );
        for (const sign of [1, -1])
          kit.spawn(14, (progress) => {
            const quat = roll(show(dir), sign * 0.5 + Math.PI / 2),
              reach = kit.H(target) * 0.9;
            kit.slash(point.clone().add(vec3(0, reach * 0.2, 0)), quat, reach, palette[2], palette[0], 0.8 * (1 - progress * progress), {
              head: easeOut(progress * 3) * 1.1,
              tail: progress < 0.4 ? -0.2 : (progress - 0.4) * 1.5,
              hot: 0.4,
              scroll: 3,
              erode: progress * 0.5,
            });
          });
      },
    }),
    // Grassy Glide: a green streak on the ground from where it started (no skid marks) and leaves; the grass splash.
    'Grassy Glide': charge({
      type: 'grass',
      size: 1.2,
    }),
    // Accelerock: a quick dash with chunks hopping round its feet; hits are cuts.
    Accelerock: charge({
      colors: ROCK_COLORS,
      el: 'ground',
      size: 1.1,
      style: 'speed',
    }),
    // Facade: while the user has a status, the fire look in red; otherwise no element look, in the normal palette. Side trails from the
    // wings.
    Facade: charge({
      colors: (use) => (use.f.status ? FACADE_COLORS : null),
      type: 'normal',
      el: (use) => (use.f.status ? 'fire' : 'plain'),
      size: 1.2,
      wings: true,
    }),
    // Rollout: rolls as a wheel, gravel and sparks thrown back, chunks round its feet.
    Rollout: charge({
      colors: ROCK_COLORS,
      el: 'ground',
      size: 1.2,
      spin: 'wheel',
      always: true,
    }),
    // Heat Crash: the fire look and a slam with a crater between the two.
    'Heat Crash': charge({
      type: 'fire',
      size: 1.8,
      slam: true,
    }),
    // Wave Crash: a wide water rush, a big take-off and the recoil flash.
    'Wave Crash': charge({
      type: 'water',
      colors: WATER_COLORS,
      size: 1.9,
      wide: 1.2,
      recoil: true,
    }),
    // Tackle: a small plain charge.
    Tackle: charge({
      type: 'normal',
      size: 1,
    }),
    // Take Down: a plain charge with the recoil flash.
    'Take Down': charge({
      type: 'normal',
      size: 1.5,
      recoil: true,
    }),
    // Headbutt: a plain charge led by the brow.
    Headbutt: charge({
      type: 'normal',
      size: 1.2,
      lead: 'brow',
    }),
    // Flip Turn: a water dash; each hit a cut.
    'Flip Turn': charge({
      type: 'water',
      colors: WATER_COLORS,
      size: 1.2,
      style: 'speed',
      always: true,
    }),
  };
export { CUSTOM, charge };
