// Custom 3D moves, family F: 42 status moves (stat boosts, heals, shields, walls, weather and a few odd ones). The moves:
// - power (a stat boost: an aura on the user, then a finale with chevrons once a stat stage changes): Dragon Dance, Nasty Plot,
//   Calm Mind, Iron Defense, Focus Energy, Shell Smash, Curse, Clangorous Soul, Magnet Rise, Double Team, Cosmic Power, Amnesia,
//   Shift Gear, Quiver Dance, Agility and Autotomize.
// - heal (a column of light on the user, then a burst when its HP goes up): Morning Sun, Recover, Roost, Synthesis, Rest,
//   Moonlight, Slack Off, Floral Healing and Ingrain.
// - dome (a see-through dome of small rings around the user): Protect, King's Shield and Spiky Shield. wall (a glowing panel in
//   front of the user): Reflect. weather (a cloud, sun or sandstorm over the field): Rain Dance, Sunny Day, Sandstorm and Hail.
// - Defs of their own: Aurora Veil, Mirror Coat, Counter, Metal Burst, Substitute, Tailwind, Follow Me, Splash and Sleep Talk.
// Who uses it: moves/table.js merges CUSTOM into both MOVES3D and MOVES3D_V2 (after custom/v2.js, v2b.js and famA–famE, before
// famG.js and rend.js), and no file merged later defines these moves again, so all 42 defs are the ones moves/index.js plays in the
// game. The file also exports helpers: famH.js imports power, heal, wall and auraOf; chevrons, dome and weather are imported by no
// other file.
// Most builders hand the move's own look to a callback: power and heal call opts.sig(use, kit, state) every frame (the draw*
// function of each move below), dome calls opts.extra(use, kit, info). state and info are plain objects with short keys; see
// power, heal and dome for what each key holds.
// Local helpers: axes and rotations (X_AXIS, Y_AXIS, Z_AXIS, DOWN, TAU, yAxisTo, basisQuat, cameraQuat), shared drawings
// (FULL_SWEEP, drawRing, solidTube, solidBall, drawAura, drawInflow, drawGroundRing, drawCross, drawZ, sleepZs, shatterBurst,
// pulseBurst, drawPlate, drawAfterimage, drawEye, drawGear, drawMagnet, drawSun, drawWing, drawPanel, drawDoll, drawCloud,
// drawStream, splashBurst), small helpers (paletteFor, endProgress, stageKey, userSizeOf, fighterPoints, shake, darken, feetY,
// hasHighHand, browPoint, handsOrChest, wingPoints, onHitTaken, domeShape), the builders and their parts (chevrons, playFinale,
// power, healBurst, heal, dome, wall, weather, auraOf) and the colours (named for their colour; a *_CHEVRONS value is a list of
// colour pairs, one per column of chevrons). Not used: overCrown, EMBER_COLORS, CORNFLOWER_COLORS and LILAC_COLORS.
// paletteFor is the same as in custom/a.js, d.js and famE.js; yAxisTo and FULL_SWEEP as in famE.js; basisQuat as in custom/c.js;
// userSizeOf and feetY as in famA.js. sizeOf, cuts, beamNow, punch and zig come from custom/v2.js.
// Each move is a set of hooks (see moves/index.js: use is the move in progress, with user f, target t, data, seed, age, live,
// hits, ended). A palette is [main, light, hot (near white), dark], like the kit's TYPE palettes; a colour pair is [colorA, colorB]
// for one kit drawing.

import * as THREE from '/vendor/three/three.bundle.js';
import { V as vec3, pal as paletteOf, clamp01, ease, easeOut, mixc as mixColor } from '/view3d/moves/kit.js';
import { aim, facing, show, roll, perp, after } from '/view3d/moves/arch.js';
import { sizeOf, cuts, beamNow, punch, zig } from '/view3d/moves/custom/v2.js';
// Axes, a full turn and white.
const X_AXIS = new THREE.Vector3(1, 0, 0),
  Y_AXIS = new THREE.Vector3(0, 1, 0),
  Z_AXIS = new THREE.Vector3(0, 0, 1),
  DOWN = new THREE.Vector3(0, -1, 0),
  TAU = Math.PI * 2,
  WHITE = [255, 255, 255],
  // The palette of a builder's def: opts.colors, else the palette of opts.type, else of the move's own type.
  paletteFor = (opts, use) => opts.colors || paletteOf(opts.type || use.move?.type),
  // A rotation that turns +y to dir.
  yAxisTo = (dir) => new THREE.Quaternion().setFromUnitVectors(Y_AXIS, dir),
  // The rotation whose local x, y and z axes are xAxis, yAxis and zAxis.
  basisQuat = (xAxis, yAxis, zAxis) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(xAxis, yAxis, zAxis)),
  // Mesh head and tail options that show the whole shape, none of it swept away.
  FULL_SWEEP = {
    head: 9,
    tail: -9,
  },
  /**
   * A ring of radius around pos, square to axis. With kit.hoop (and neither opts.thick nor opts.mode 4) it is a hoop opts.w thick
   * (default 0.14 of the radius, at least 1); otherwise the kit's flat 'ring' mesh in opts.mode (0). Additive unless opts.add is
   * false; opts: hot (0.4), scroll (0.8), erode, seed, tileU (mesh only). Not drawn at radius 0.3 or less, or alpha 0.01 or less.
   * The Y_AXIS object itself is passed on as no axis (level).
   */
  drawRing = (kit, pos, axis, radius, colorA, colorB, alpha, opts = {}) => {
    radius > 0.3 && alpha > 0.01 && kit.hoop && !opts.thick && opts.mode !== 4
      ? kit.hoop(pos, axis === Y_AXIS ? null : axis, radius, opts.w ?? Math.max(1, radius * 0.14), colorA, colorB, alpha, {
          add: opts.add !== false,
          hot: opts.hot ?? 0.4,
          scroll: opts.scroll ?? 0.8,
          erode: opts.erode ?? 0,
          seed: opts.seed ?? 0,
        })
      : radius > 0.3 &&
        alpha > 0.01 &&
        kit.shape('ring', pos, [radius, 1, radius], axis === Y_AXIS ? null : yAxisTo(axis), colorA, colorB, alpha, {
          add: opts.add !== false,
          mode: opts.mode ?? 0,
          ...FULL_SWEEP,
          scroll: opts.scroll ?? 0.8,
          tileU: opts.tileU ?? 1,
          tileV: 1,
          seed: opts.seed ?? 0,
          hot: opts.hot ?? 0.4,
          erode: opts.erode ?? 0,
        });
  },
  /**
   * A solid tube (mode 4, not additive) from from to to, radius thick; its texture repeats every 20 units of length (at least half
   * a time). opts: seed, erode. Skipped under 0.3 long or at alpha 0.01 or less.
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
        tileU: Math.max(0.5, length / 20),
        tileV: 1,
        seed: opts.seed ?? 0,
        hot: 0,
        erode: opts.erode ?? 0,
      }));
  },
  // A solid ball (mode 4, not additive) of size (a number or [x, y, z]) at pos, turned by quat (null for none).
  solidBall = (kit, pos, size, quat, colorA, colorB, alpha, seed = 0) =>
    kit.shape('ball', pos, size, quat, colorA, colorB, alpha, {
      add: false,
      mode: 4,
      scroll: 0,
      tileU: 1,
      tileV: 1,
      seed: seed,
      hot: 0,
      erode: 0,
    }),
  // How far the fade after the move's end has gone: 0 while it is live, then 1 after frames frames (and more after that).
  endProgress = (use, kit, frames) => (use.live ? 0 : (kit.frame - use.ended) / frames),
  // The fighter's stat stages as one string (the name and value of each non-zero stage); it changes when a stage does.
  stageKey = (fighter) => {
    const stages = fighter.stages || {};
    let key = '';
    for (const stat in stages) stages[stat] && (key += stat + stages[stat]);
    return key;
  },
  // How big effects on a fighter should be: its height (kit.H) over 38, kept within 0.85–1.8.
  userSizeOf = (kit, fighter) => Math.max(0.85, Math.min(1.8, kit.H(fighter) / 38)),
  // Colour pairs of the chevrons (RED_COLORS rise for a stat going up, BLUE_COLORS fall for one going down) and of the heals: GREEN_COLORS
  // (the default heal palette), LIME_COLORS (heal dots and sparkles), AMBER_COLORS (the default heal column, and Follow Me).
  RED_COLORS = [
    [255, 86, 64],
    [255, 190, 160],
  ],
  BLUE_COLORS = [
    [60, 130, 255],
    [170, 210, 255],
  ],
  GREEN_COLORS = [
    [70, 210, 100],
    [150, 245, 150],
    [220, 255, 210],
    [20, 120, 50],
  ],
  LIME_COLORS = [
    [210, 255, 140],
    [90, 200, 70],
  ],
  AMBER_COLORS = [
    [236, 176, 60],
    [255, 224, 150],
  ],
  // Points on a fighter, read fresh each call: c (body centre), base (the height of its feet), H (its height), top (8 over its
  // head) and g (on the ground under it, 0.7 over its feet).
  fighterPoints = (kit, fighter) => {
    const centre = kit.body(fighter),
      base = Math.max(0, fighter.z || 0),
      height = kit.H(fighter);
    return {
      c: centre,
      base: base,
      H: height,
      top: vec3(centre.x, base + height + 8, centre.z),
      g: vec3(centre.x, base + 0.7, centre.z),
    };
  },
  // Shakes the camera (kit.cam, if there is one) unless strength is tiny; capped at 1. Like shake in v2.js, but with no pos.
  shake = (kit, strength) => {
    try {
      strength > 0.02 && kit.cam?.(Math.min(1, strength));
    } catch {}
  },
  // color mixed share of the way toward a near black, for the dark backing behind glowing shapes.
  darken = (color, share = 0.6) => mixColor(color, [6, 4, 14], share),
  // The height of a fighter's feet: its jump height z, never below 0.
  feetY = (fighter) => Math.max(0, fighter.z || 0),
  // Whether the fighter's hand (kit.hand: the one nearer its opponent) is more than 0.3 of its height above its feet. The model needs
  // hand anchors and a foot anchor (footL or footR). Unlike hasHighHand in famE.js, it measures the nearer hand, not the right one.
  hasHighHand = (kit, fighter) =>
    !kit.hasHands(fighter) || !(kit.at(fighter, 'footL') || kit.at(fighter, 'footR'))
      ? false
      : kit.hand(fighter).y - feetY(fighter) > kit.H(fighter) * 0.3,
  // The brow: 0.45 of the way from the face (kit.head) to the crown (kit.crown, the top of the body without a crown anchor).
  browPoint = (kit, fighter) => kit.head(fighter).lerp(kit.crown(fighter), 0.45),
  // The crown raised by lift. Not used.
  overCrown = (kit, fighter, lift) => kit.crown(fighter).add(vec3(0, lift, 0)),
  // Where a guard is held: midway between the two hand anchors (or the one there is) when a hand is held high (hasHighHand), else
  // the chest.
  handsOrChest = (kit, fighter) => {
    if (hasHighHand(kit, fighter)) {
      const right = kit.at(fighter, 'handR'),
        left = kit.at(fighter, 'handL');
      return right && left ? right.lerp(left, 0.5) : right || left;
    }
    return kit.chest(fighter);
  },
  /**
   * A rotation that stands a shape drawn in its local x–y plane up to face the camera from pos: its z axis points to the camera
   * but tipped toward level (the height of that direction cut to 0.35), its x axis is level and its y axis leans up.
   */
  cameraQuat = (kit, pos) => {
    const towardCam = kit.toCam(pos);
    ((towardCam.y *= 0.35), towardCam.normalize());
    const side = new THREE.Vector3().crossVectors(Y_AXIS, towardCam).normalize();
    return basisQuat(side, new THREE.Vector3().crossVectors(towardCam, side), towardCam);
  },
  // The fighter's wing anchors [left, right] (the one it has twice when it has only one), or null without wings. famC.js wingPoints
  // needs both.
  wingPoints = (kit, fighter) => {
    const left = kit.at(fighter, 'wingL'),
      right = kit.at(fighter, 'wingR');
    return left || right ? [left || right, right || left] : null;
  };
/**
 * Stat chevrons on fighter, delay frames from now, for 44 frames: rows rows of "^" chevrons rise from low on its body to over its
 * head (with down, "v" chevrons fall from over its head to its middle), one column per colour pair in columnColors, side by side
 * along quat's x axis (the outer columns a little lower and later; each row starts a little after the one before). Each arm is a
 * solid dark tube with a thin glowing one in front of it (toward the camera), with a bloom at the point. They fade in over 3 frames
 * and out after 72%.
 */
function chevrons(kit, fighter, quat, rows = 1, columnColors = [RED_COLORS, RED_COLORS, RED_COLORS], down = false, delay = 0) {
  after(kit, delay, () =>
    kit.spawn(44, (progress, age) => {
      const { c: centre, H: height } = fighterPoints(kit, fighter),
        scale = userSizeOf(kit, fighter) * 1.15,
        side = vec3(1, 0, 0).applyQuaternion(quat),
        columns = columnColors.length,
        pointSign = down ? -1 : 1,
        fade = progress < 0.72 ? Math.min(1, age / 3) : 1 - (progress - 0.72) / 0.28,
        towardCam = kit.toCam(centre);
      for (let row = 0; row < rows; row++)
        for (let column = 0; column < columns; column++) {
          const offset = column - (columns - 1) / 2,
            travel = clamp01(progress * 1.25 - row * 0.16 - Math.abs(offset) * 0.06);
          if (travel <= 0) continue;
          const rise = down ? height * 1.05 - height * 1 * easeOut(travel) : -height * 0.35 + height * 1.25 * easeOut(travel),
            halfWidth = 7 * scale,
            middle = centre
              .clone()
              .addScaledVector(side, offset * 16 * scale)
              .add(vec3(0, rise - Math.abs(offset) * 4 * scale, 0)),
            tip = middle.clone().add(vec3(0, pointSign * 5.5 * scale, 0)),
            alpha = fade * Math.min(1, travel * 4),
            colors = columnColors[column],
            camOffset = towardCam.clone().multiplyScalar(2.6 * scale);
          for (const sideSign of [-1, 1]) {
            const armEnd = middle
              .clone()
              .addScaledVector(side, sideSign * halfWidth)
              .add(vec3(0, -pointSign * 3.5 * scale, 0));
            (kit.tube(armEnd, tip, 3.2 * scale, colors[0], darken(colors[0], 0.75), alpha, {
              add: false,
              hot: 0,
              scroll: 0,
              tileU: 0.5,
            }),
              kit.tube(armEnd.clone().add(camOffset), tip.clone().add(camOffset), 0.9 * scale, colors[1], colors[0], 0.7 * alpha, {
                hot: 0.2,
                scroll: 2,
                tileU: 0.5,
              }));
          }
          kit.bloom(tip, 8 * scale, colors[0], 0.2 * alpha);
        }
    }),
  );
}
/**
 * One frame of the aura around a fighter (state: c, H, base, Rf, grow, as power builds it). aura holds colour pairs: ca/cb (the
 * sheath), la/lb (the flames and the light), sa/sb (the streaks); dark (a pair) puts eight dark puffs rising around the body in
 * place of the sheath; sheath scales the sheath's alpha; n is the number of flames (6). Draws the sheath (a faint cone from the
 * ground), n flame tongues circling the feet, six streaks rising and a light.
 */
function drawAura(kit, state, aura, alpha) {
  const { c: centre, H: height, base: base, Rf: radius, grow: grow } = state,
    frame = kit.frame,
    ground = vec3(centre.x, base + 0.7, centre.z);
  if (alpha <= 0.02) return;
  if (aura.dark)
    for (let i = 0; i < 8; i++) {
      const phase = (frame * 0.03 + i / 8) % 1,
        angle = i * 0.785 + frame * 0.02,
        reach = radius * (1.05 + 0.3 * phase);
      kit.puff(
        vec3(centre.x + Math.cos(angle) * reach, base + height * 1.3 * phase, centre.z + Math.sin(angle) * reach),
        (8 + 10 * phase) * (0.8 + 0.2 * grow) * Math.max(1, height / 40),
        aura.dark[0],
        aura.dark[1],
        0.7 * alpha * Math.min(1, phase * 5) * (1 - phase),
        0.2 + 0.6 * phase,
        i + frame * 0.02,
      );
    }
  else
    kit.cone(
      ground,
      null,
      radius * 1.65,
      height * (1.1 + 0.5 * grow),
      aura.ca,
      aura.cb,
      (0.05 + 0.05 * grow) * alpha * (aura.sheath ?? 1),
      {
        scroll: 2.6,
        erode: 0.7,
        hot: 0,
        tileU: 1.2,
      },
    );
  const tongues = aura.n ?? 6;
  for (let i = 0; i < tongues; i++) {
    const angle = (i * TAU) / tongues + frame * 0.05,
      phase = (frame * 0.07 + i * 0.37) % 1,
      tongueHeight = (12 + 14 * grow) * (0.6 + 0.6 * phase) * (height / 40 + 0.4);
    kit.lick(
      vec3(centre.x + Math.cos(angle) * radius * 1.25, base + tongueHeight * 0.5, centre.z + Math.sin(angle) * radius * 1.25),
      6 + 4 * grow,
      tongueHeight,
      aura.la,
      aura.lb,
      0.38 * alpha * (1 - phase),
      0.25 + 0.6 * phase,
    );
  }
  for (let i = 0; i < 6; i++) {
    const rise = (frame * 2.2 + i * 17) % (height * 1.6);
    kit.streak(
      vec3(centre.x + Math.cos(i * 2.4) * radius * 1.3, base + rise, centre.z + Math.sin(i * 2.4) * radius * 1.3),
      Y_AXIS,
      9,
      1.3,
      aura.sa,
      aura.sb,
      0.7 * alpha * (1 - rise / (height * 1.6)),
    );
  }
  kit.light(centre, aura.la, 0.45 * alpha, 80);
}
// After power's finale the aura fades out between 24 and this many frames.
const FINALE_FADE_END = 76;
/**
 * One frame of count streaks (colors: [colorA, colorB]) flying in to the fighter's centre from all round (state: c, Rf, fr, s,
 * seed), each from up to 4.4 radii away, brightest midway; every other one has a dot ahead of it.
 */
function drawInflow(kit, state, colors, alpha, count = 10) {
  if (alpha <= 0.02) return;
  const { c: centre, Rf: radius, fr: frame, s: size, seed: seed } = state;
  for (let i = 0; i < count; i++) {
    const offset = kit.rnd(seed, i),
      far = 1 - ((frame * 0.04 * (0.8 + 0.4 * offset) + offset) % 1),
      angle = (i * TAU) / count + offset * 0.6 + far * 1.3,
      elevation = -0.15 + 0.95 * kit.rnd(seed, i + 30),
      dir = vec3(Math.cos(angle) * Math.cos(elevation), Math.sin(elevation), Math.sin(angle) * Math.cos(elevation)),
      distance = radius * (1 + 3.4 * far) + 6,
      fade = alpha * Math.min(1, (1 - far) * 3) * Math.min(1, far * 5);
    (kit.streak(
      centre.clone().addScaledVector(dir, distance),
      dir.clone().negate(),
      (10 + 14 * far) * size,
      1.5 * size,
      colors[0],
      colors[1],
      0.85 * fade,
    ),
      i % 2 === 0 &&
        kit.part('dot', centre.clone().addScaledVector(dir, distance * 0.9), 1.5 * size, colors[0], colors[1], fade, {
          add: true,
        }));
  }
}
/**
 * One frame of the ring on the ground under a power or heal user: three level hoops (a dark wide one, a bright one, an inner one
 * turning the other way; without kit.hoop a wave instead), a faint pool, six short glowing ticks round the rim (not on lite) and
 * a wave that shrinks in from 1.6 radii every 25 frames.
 */
function drawGroundRing(kit, pos, radius, colorA, colorB, alpha, frame) {
  if (alpha <= 0.02) return;
  // kit.hoop with no axis (level), or null without kit.hoop.
  const flatHoop = kit.hoop
    ? (hoopPos, hoopRadius, thickness, hoopColorA, hoopColorB, hoopAlpha, hoopOpts) =>
        kit.hoop(hoopPos, null, hoopRadius, thickness, hoopColorA, hoopColorB, hoopAlpha, hoopOpts)
    : null;
  if (
    (flatHoop
      ? (flatHoop(pos, radius * 1.18, 3.2, darken(colorB, 0.45), darken(colorB, 0.75), 0.75 * alpha, {
          add: false,
          hot: 0,
          scroll: 0,
        }),
        flatHoop(pos, radius * 1.12, 1.8, colorA, colorB, 0.9 * alpha, {
          scroll: 1.2,
          hot: 0.55,
        }),
        flatHoop(pos, radius * 0.78, 1.2, colorA, colorB, 0.6 * alpha, {
          scroll: -0.8,
          hot: 0.4,
          head: 2.4,
          tail: 0.2,
        }))
      : kit.wave(pos, radius * 1.15, colorA, colorB, 0.4 * alpha, {
          scroll: 1.2,
          hot: 0.5,
        }),
    kit.pool(pos, radius * 1.05, colorB, colorB, 0.12 * alpha, {
      add: true,
      erode: 0.55,
      scroll: 0.6,
      hot: 0.2,
    }),
    !kit.lite)
  )
    for (let i = 0; i < 6; i++) {
      const angle = (i * TAU) / 6 + frame * 0.012,
        dir = vec3(Math.cos(angle), 0, Math.sin(angle));
      kit.crack(
        pos.clone().addScaledVector(dir, radius * 0.84),
        pos.clone().addScaledVector(dir, radius * 1.04),
        1.6,
        colorA,
        colorB,
        0.75 * alpha,
        {
          add: true,
          hot: 0.5,
          scroll: 0,
          erode: 0,
        },
      );
    }
  const phase = (frame * 0.04) % 1;
  kit.wave(pos, radius * (1.6 - 0.55 * phase), colorA, colorB, 0.35 * alpha * phase, {
    erode: 0.3,
    hot: 0.5,
  });
}
// A plus sign at pos: two tubes 2 × size long along quat's x and y axes. glowing: additive and thin; false: solid and thicker (the
// dark backing drawn behind a glowing one).
function drawCross(kit, pos, quat, size, colorA, colorB, alpha, glowing = true) {
  const xAxis = vec3(1, 0, 0).applyQuaternion(quat),
    yAxis = vec3(0, 1, 0).applyQuaternion(quat),
    tubeOpts = glowing
      ? {
          hot: 0.25,
          scroll: 1,
          tileU: 0.4,
        }
      : {
          add: false,
          hot: 0,
          scroll: 0,
          tileU: 0.4,
        };
  (kit.tube(
    pos.clone().addScaledVector(xAxis, -size),
    pos.clone().addScaledVector(xAxis, size),
    size * (glowing ? 0.36 : 0.5),
    colorA,
    colorB,
    alpha,
    tubeOpts,
  ),
    kit.tube(
      pos.clone().addScaledVector(yAxis, -size),
      pos.clone().addScaledVector(yAxis, size),
      size * (glowing ? 0.36 : 0.5),
      colorA,
      colorB,
      alpha,
      tubeOpts,
    ));
}
/**
 * A sleep "Z" 2 × size wide at pos in the plane of xAxis and yAxis: its top, diagonal and bottom strokes are each a solid dark blue
 * tube (1.7 × width) one unit behind (against xAxis × yAxis) and a light blue glowing tube width thick.
 */
function drawZ(kit, pos, xAxis, yAxis, size, alpha, width = 0.8) {
  const corner = (x, y) =>
      pos
        .clone()
        .addScaledVector(xAxis, x * size)
        .addScaledVector(yAxis, y * size),
    back = new THREE.Vector3().crossVectors(xAxis, yAxis).multiplyScalar(-1);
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
    (kit.tube(corner(...from).add(back), corner(...to).add(back), width * 1.7, [70, 80, 200], [20, 24, 90], alpha, {
      add: false,
      hot: 0,
      scroll: 0,
      tileU: 0.4,
    }),
      kit.tube(corner(...from), corner(...to), width, [200, 210, 255], [110, 130, 255], alpha, {
        hot: 0.3,
        scroll: 0,
        tileU: 0.4,
      }));
}
// One frame of three sleep Zs (drawZ) drifting up from 6 over the fighter's head and off along quat's x axis, growing and fading in
// and out; each takes about 62 frames (frame sets where they are).
function sleepZs(kit, fighter, quat, frame, alpha) {
  const start = kit.head(fighter).add(vec3(0, 6, 0)),
    xAxis = vec3(1, 0, 0).applyQuaternion(quat),
    yAxis = vec3(0, 1, 0).applyQuaternion(quat);
  for (let i = 0; i < 3; i++) {
    const phase = (frame * 0.016 + i / 3) % 1,
      size = (4 + 8 * phase) * userSizeOf(kit, fighter);
    drawZ(
      kit,
      start
        .clone()
        .addScaledVector(xAxis, 4 + 14 * phase)
        .addScaledVector(yAxis, 30 * phase),
      xAxis,
      yAxis,
      size,
      alpha * Math.min(1, 5 * phase) * (1 - phase * phase),
      1 + 0.8 * phase,
    );
  }
}
/**
 * A shield breaking around pos (its base): for life frames count glowing shards fly out from a shell radius wide and height tall,
 * slow down and fall (never below 1); the shell grows and fades over 14 frames; a flare and light at 0.6 of the height, the kit's
 * shards, a small shake and a level hoop that widens on the ground over 12 frames.
 */
function shatterBurst(kit, pos, radius, height, palette, count = 24, life = 34) {
  const centre = pos.clone();
  (kit.spawn(life, (progress, age, seed) => {
    for (let i = 0; i < count; i++) {
      const angle = kit.rnd(seed, i) * TAU,
        elevation = kit.rnd(seed, i + 40) * 1.3,
        dir = vec3(Math.cos(angle) * Math.cos(elevation), Math.sin(elevation), Math.sin(angle) * Math.cos(elevation)),
        speed = 1.6 + 1.8 * kit.rnd(seed, i + 80),
        travel = (1 - Math.pow(0.92, age)) / 0.08,
        point = vec3(
          centre.x + dir.x * (radius + speed * travel),
          centre.y + dir.y * height + speed * travel * dir.y * 0.6 - 0.06 * age * age,
          centre.z + dir.z * (radius + speed * travel),
        );
      point.y < 1 && (point.y = 1);
      const size = 3.2 + 3.2 * kit.rnd(seed, i + 120);
      kit.part('shard', point, size, palette[1], palette[0], (1 - progress) ** 1.2, {
        add: true,
        w: size * 1.2,
        h: size * 2.6,
        rot: angle + age * 0.3 * kit.srnd(seed, i + 9),
      });
    }
  }),
    kit.spawn(14, (progress) =>
      kit.shell(
        centre,
        [radius * (1 + 0.25 * progress), height * (1 + 0.25 * progress), radius * (1 + 0.25 * progress)],
        palette[1],
        palette[0],
        0.5 * (1 - progress),
        {
          erode: 0.35 + 0.6 * progress,
          scroll: 1,
          hot: 0.3,
        },
      ),
    ),
    kit.spawn(8, (progress) => {
      (kit.flare(
        vec3(centre.x, centre.y + height * 0.6, centre.z),
        26 * (0.6 + 0.6 * easeOut(progress)),
        palette[1],
        palette[0],
        0.6 * (1 - progress * progress),
        0.4,
      ),
        kit.light(vec3(centre.x, centre.y + height * 0.6, centre.z), palette[1], 0.8 * (1 - progress), 100));
    }),
    kit.shards?.(vec3(centre.x, centre.y + height * 0.5, centre.z), kit.lite ? 8 : 16, 3.4, palette, 44, {
      up: 0.6,
      size: 3.6,
      spread: 1,
    }),
    shake(kit, 0.18),
    kit.spawn(12, (progress) =>
      kit.hoop?.(
        vec3(centre.x, 0.9, centre.z),
        null,
        radius * (1 + 0.6 * easeOut(progress)),
        2.4 * (1 - progress * 0.6),
        palette[1],
        palette[0],
        0.8 * (1 - progress),
        {
          hot: 0.4,
          erode: progress * 0.4,
        },
      ),
    ));
}
/**
 * Calls fn(hit) for each new entry of the board's hit list (kit.b.rkHits) in which another fighter hits use's user (misses left
 * out). use.data.hid keeps the newest hit id seen; on the first call it starts from the hits that landed before the last frame, so
 * a hit of this frame or the last still counts. Errors in fn are ignored.
 */
function onHitTaken(use, kit, fn) {
  const data = use.data,
    hits = kit.b?.rkHits || [];
  if (data.hid == null) {
    data.hid = 0;
    for (const hit of hits) hit.at < kit.frame - 1 && (data.hid = Math.max(data.hid, hit.id));
  }
  for (const hit of hits)
    if (hit.id > data.hid && ((data.hid = hit.id), hit.t === use.f && hit.user && hit.user !== use.f && !hit.miss))
      try {
        fn(hit);
      } catch {}
}
// A block flash at pos: two rings widening square to axis (the second a little later) over 18 frames, a white flare, bloom and
// light for 7 frames and nine sparks thrown along axis.
function pulseBurst(kit, pos, axis, palette, scale = 1) {
  const centre = pos.clone(),
    ringAxis = axis.clone();
  (kit.spawn(18, (progress) => {
    for (let i = 0; i < 2; i++) {
      const share = clamp01(progress * 1.3 - i * 0.25);
      share <= 0 ||
        drawRing(kit, centre, ringAxis, (3 + 24 * easeOut(share)) * scale, palette[2], palette[0], 0.85 * (1 - share) ** 1.3, {
          hot: 0.6,
          scroll: 1.5,
          erode: share * 0.4,
        });
    }
  }),
    kit.spawn(7, (progress) => {
      (kit.flare(centre, 14 * scale * (0.6 + 0.7 * easeOut(progress)), WHITE, palette[1], 0.85 * (1 - progress * progress), progress * 2),
        kit.bloom(centre, 12 * scale, palette[0], 0.25 * (1 - progress)),
        kit.light(centre, palette[1], 0.9 * (1 - progress), 90));
    }),
    kit.sparks(centre, 9, 3.6, palette[2], palette[1], 16, {
      dir: ringAxis,
      spread: 0.9,
      len: 6,
      w: 1.5,
    }));
}
/**
 * power's finale, once per use (data.fin keeps its frame): a shake, then 2 frames later a burst on the user in opts.flash (else
 * the palette): flares, bloom and light over its head, two hoops widening toward the camera (round the body and over the head),
 * a fading shell, sparks, a ground wave with a dark rim, a column of light shooting up, ten rising streaks and embers. Then the
 * chevrons: opts.up rows rising (1 by default, none for 0) in opts.upCols after 4 frames, and opts.down rows falling in
 * opts.downCols after 22. opts.big scales the burst, opts.flashK its brightness and opts.lightK its light; opts.fin(use, kit,
 * palette, fighterPoints) adds the move's own finale (errors ignored).
 */
function playFinale(use, kit, opts, palette) {
  const data = use.data,
    user = use.f;
  if (data.fin != null) return;
  data.fin = kit.frame;
  const radius = user.radius || 12,
    quat = cameraQuat(kit, kit.body(user)),
    flashColors = opts.flash || palette,
    scale = userSizeOf(kit, user),
    big = opts.big ?? 1,
    flashStrength = opts.flashK ?? 1;
  if (
    (shake(kit, 0.3 * big),
    after(kit, 2, () => {
      (kit.spawn(8, (progress) => {
        const { top: top } = fighterPoints(kit, user);
        (kit.flare(
          top,
          30 * scale * big * (0.5 + 0.8 * easeOut(progress)),
          flashColors[2] || WHITE,
          flashColors[1],
          0.7 * flashStrength * (1 - progress * progress),
          0.3,
        ),
          kit.flare(
            top,
            20 * scale * big * (0.6 + 0.7 * easeOut(progress)),
            flashColors[1],
            flashColors[0],
            0.65 * flashStrength * (1 - progress),
            1.08,
          ),
          kit.bloom(top, 22 * scale, flashColors[0], 0.24 * flashStrength * (1 - progress)),
          kit.light(top, flashColors[1], (1 - progress) * (opts.lightK ?? 1), 120));
      }),
        kit.spawn(16, (progress) => {
          const { c: centre, top: top } = fighterPoints(kit, user),
            grow = easeOut(progress);
          for (const [pos, fromRadius, toRadius, thickness] of [
            [centre, radius * 1.1, radius * 1.1 + 46 * scale * big, 3.2],
            [top, 6, 30 * scale * big, 2.2],
          ])
            kit.hoop?.(
              pos,
              kit.toCam(pos),
              fromRadius + (toRadius - fromRadius) * grow,
              thickness * scale * (1 - 0.6 * progress),
              flashColors[1],
              flashColors[0],
              0.85 * (1 - progress) ** 1.3,
              {
                hot: 0.5,
                scroll: 2,
                erode: progress * 0.4,
              },
            );
        }),
        kit.spawn(14, (progress) =>
          kit.shell(
            fighterPoints(kit, user).c,
            radius * 1.3 + 30 * scale * big * easeOut(progress),
            flashColors[0],
            flashColors[3] || flashColors[0],
            0.28 * flashStrength * (1 - progress) ** 1.5,
            {
              erode: 0.3 + 0.55 * progress,
              scroll: 1.5,
              hot: 0,
            },
          ),
        ),
        kit.sparks(fighterPoints(kit, user).top, 14, 3.6, flashColors[2] || WHITE, flashColors[0], 20, {
          up: 0.3,
          len: 7,
          w: 1.7,
          bounce: true,
        }),
        kit.spawn(22, (progress) => {
          const { g: ground } = fighterPoints(kit, user),
            waveRadius = 8 + 52 * scale * big * easeOut(progress);
          (kit.wave(ground, waveRadius, flashColors[1], flashColors[0], 0.75 * (1 - progress) ** 1.3, {
            erode: progress * 0.5,
          }),
            kit.hoop?.(
              ground,
              null,
              waveRadius * 1.06,
              2.6 * scale * (1 - 0.5 * progress),
              darken(flashColors[0], 0.4),
              darken(flashColors[3] || flashColors[0], 0.7),
              0.6 * (1 - progress) ** 1.4,
              {
                add: false,
                hot: 0,
                scroll: 0,
              },
            ));
        }),
        kit.spawn(22, (progress) => {
          const { g: ground, H: height } = fighterPoints(kit, user),
            length = height * 2.6 * easeOut(progress * 1.6),
            width = radius * 1.4 * (1 - 0.4 * progress);
          (kit.tube(
            ground,
            vec3(ground.x, ground.y + length, ground.z),
            width,
            flashColors[1],
            flashColors[0],
            0.28 * flashStrength * (1 - progress) ** 1.2,
            {
              scroll: 4,
              head: 1,
              tail: -0.3,
              erode: 0.35 + 0.5 * progress,
              hot: 0.1,
            },
          ),
            kit.tube(
              ground,
              vec3(ground.x, ground.y + length * 0.85, ground.z),
              width * 0.4,
              flashColors[2] || flashColors[1],
              flashColors[1],
              0.3 * flashStrength * (1 - progress) ** 1.5,
              {
                scroll: 6,
                head: 1,
                tail: -0.3,
                erode: 0.2 + 0.6 * progress,
                hot: 0.4,
              },
            ));
        }),
        kit.spawn(24, (progress, age, seed) => {
          const { g: ground, H: height } = fighterPoints(kit, user);
          for (let i = 0; i < 10; i++) {
            const angle = i * 0.63 + kit.rnd(seed, i),
              rise = height * 2.3 * easeOut(progress) * (0.3 + 0.7 * kit.rnd(seed, i + 20));
            kit.streak(
              vec3(ground.x + Math.cos(angle) * radius * 1.5, ground.y + rise, ground.z + Math.sin(angle) * radius * 1.5),
              Y_AXIS,
              14 + 8 * kit.rnd(seed, i + 40),
              1.6,
              flashColors[2] || WHITE,
              flashColors[0],
              0.85 * (1 - progress),
            );
          }
        }),
        kit.embers?.(fighterPoints(kit, user).c, kit.lite ? 6 : 12, flashColors, 80, {
          spread: radius * 1.2,
          rise: 0.45,
          size: 1.4 * scale,
        }));
    }),
    opts.up !== 0 && chevrons(kit, user, quat, opts.up ?? 1, opts.upCols || [RED_COLORS, RED_COLORS, RED_COLORS], false, 4),
    opts.down && chevrons(kit, user, quat, opts.down, opts.downCols || [BLUE_COLORS, BLUE_COLORS, BLUE_COLORS], true, 22),
    opts.fin)
  )
    try {
      opts.fin(use, kit, palette, fighterPoints(kit, user));
    } catch {}
}
/**
 * Builds a stat-boost def. opts: colors or type (the palette), aura (drawAura's colours; auraOf(palette) by default), ring (the
 * ground ring's [colorA, colorB]), inC (the inflow streak colours), rimC and rimK (the user's rim glow colours and strength),
 * lightK, sig(use, kit, state) (the move's own look, drawn every frame), noFinOnEnd, and the finale's options (see playFinale).
 * While the move is live the user stands in its aura (drawAura) over a ground ring (drawGroundRing), with streaks flying in
 * (drawInflow) until the finale, a rim glow from frame 10 and a glow pool. The finale plays once the user's stat stages change
 * (stageKey), or at the end of the move unless opts.noFinOnEnd; for 14 frames after it the aura, rim and ring flare up, and from 24
 * to 76 frames after it everything fades out. Without a finale it all fades over 16 frames after the end. The 2D move's lights
 * and particles are hidden.
 * state (for sig): c, base, H (fighterPoints), Rf (the user's radius), a (alpha), grow (0–1 over 30 frames), g (ground point),
 * fr (frame), C (palette), dir (aim), q (cameraQuat at the body), R (ground ring radius), fin (the finale frame or null), since
 * (frames since it, or -1), s (userSizeOf) and seed.
 */
const power = (opts = {}) => ({
    hideLights: () => true,
    hideParticles: () => true,
    frame(use, kit) {
      const data = use.data,
        user = use.f,
        frame = kit.frame,
        palette = paletteFor(opts, use);
      // data.k0: the stage key when the move started.
      (data.k0 === void 0 && (data.k0 = stageKey(user)),
        use.live && data.fin == null && use.age > 1 && stageKey(user) !== data.k0 && playFinale(use, kit, opts, palette));
      const since = data.fin != null ? frame - data.fin : -1,
        fade = data.fin != null ? clamp01((since - 24) / (FINALE_FADE_END - 24)) : endProgress(use, kit, 16);
      if (fade >= 1 || fade < 0 || (!use.live && (user.hidden || user.fainted))) return;
      const { c: centre, base: base, H: height } = fighterPoints(kit, user),
        radius = user.radius || 12,
        alpha = Math.min(1, use.age / 8) * (1 - fade),
        grow = Math.min(1, use.age / 30),
        ground = vec3(centre.x, base + 0.7, centre.z),
        dir = aim(kit, use),
        state = {
          c: centre,
          base: base,
          H: height,
          Rf: radius,
          a: alpha,
          grow: grow,
          g: ground,
          fr: frame,
          C: palette,
          dir: dir,
          q: cameraQuat(kit, centre),
          R: radius * 1.5 + 10,
          fin: data.fin,
          since: since,
          s: userSizeOf(kit, user),
          seed: use.seed,
        },
        aura = opts.aura || {
          ca: palette[0],
          cb: palette[3],
          la: palette[1],
          lb: palette[0],
          sa: palette[2],
          sb: palette[0],
        };
      data.fin == null &&
        use.live &&
        drawInflow(kit, state, opts.inC || [aura.sa, aura.sb, aura.sa, aura.sb], alpha * Math.min(1, use.age / 14), kit.lite ? 6 : 10);
      const flash = data.fin != null ? Math.max(0, 1 - since / 14) : 0;
      (drawAura(kit, state, aura, alpha * (data.fin != null ? Math.max(0.6, 1 - since / 50) : 0.75 + 0.25 * grow) * (1 + 0.4 * flash)),
        (data.fin != null || use.age > 10) &&
          kit.rim?.(
            user,
            opts.rimC || [aura.la, aura.ca, aura.la, aura.cb],
            (data.fin != null ? 0.14 + 0.26 * flash : 0.1 * grow) * alpha * (opts.rimK ?? 1),
            {
              light: false,
              scroll: 1.6,
            },
          ),
        kit.glowPool?.(ground, state.R * 1.4, aura.la, (0.16 + 0.14 * flash) * alpha),
        kit.light(vec3(centre.x, base + 3, centre.z), aura.la, (0.55 + 0.4 * flash) * alpha * (opts.lightK ?? 1), 90));
      // The ground ring is dimmer while the user is more than 8 off the ground.
      const ringColors = opts.ring || [palette[1], palette[0]];
      (drawGroundRing(
        kit,
        vec3(centre.x, 0.7, centre.z),
        state.R * (1 + 0.15 * flash),
        ringColors[0],
        ringColors[1],
        alpha * (base > 8 ? 0.7 : 1),
        frame,
      ),
        opts.sig && opts.sig(use, kit, state));
    },
    end(use, kit) {
      use.data.fin == null && !opts.noFinOnEnd && playFinale(use, kit, opts, paletteFor(opts, use));
    },
  }),
  // Not used.
  EMBER_COLORS = [
    [255, 92, 52],
    [255, 170, 96],
    [255, 236, 200],
    [150, 20, 50],
  ],
  // Clangorous Soul's aura.
  DRAGON_COLORS = paletteOf('dragon'),
  // Dragon Dance: its flames (purple and royal blue) and the dark smoke round its feet.
  PURPLE_COLORS = [
    [124, 70, 255],
    [176, 136, 255],
    [232, 216, 255],
    [40, 14, 120],
  ],
  ROYAL_BLUE_COLORS = [
    [64, 112, 255],
    [136, 176, 255],
    [214, 230, 255],
    [16, 30, 120],
  ],
  SMOKE_COLORS = [
    [52, 34, 110],
    [12, 8, 34],
  ];
/**
 * Dragon Dance (power's sig): three flames (two purple, one royal blue) spiral up round the user from its feet to over its head,
 * each lap leaving a fresh trail and every third frame shedding a flame lick that drifts up; the spin speeds up as the move goes on
 * and after the finale, and the flames keep going for 12 frames after it. Six dark puffs of smoke rise round the feet. At the
 * finale (once, data.burst): three flame trails spiral up and out from over the head for 20 frames, with a blaze there.
 */
function drawDragonDance(use, kit, state) {
  const { c: centre, base: base, H: height, Rf: radius, a: alpha, fr: frame, s: size } = state,
    data = use.data,
    orbit = radius * 1.3 + 7,
    climb = height * 1.55 + 14,
    flash = state.fin != null ? Math.max(0, 1 - state.since / 18) : 0;
  data.spin = (data.spin || 0) + 0.15 + 0.16 * flash + 0.05 * Math.min(1, use.age / 30);
  const active = use.live || (state.since >= 0 && state.since < 12);
  for (let i = 0; i < 3 && active; i++) {
    const travel = use.age * (0.026 + 0.02 * flash) + i / 3,
      phase = travel % 1,
      lap = Math.floor(travel),
      angle = data.spin + (i * TAU) / 3,
      reach = orbit * (1.12 - 0.38 * phase),
      flameY = base + 3 + climb * phase,
      point = vec3(centre.x + Math.cos(angle) * reach, flameY, centre.z + Math.sin(angle) * reach),
      colors = i === 1 ? ROYAL_BLUE_COLORS : PURPLE_COLORS,
      fade = alpha * Math.min(1, phase * 7) * Math.min(1, (1 - phase) * 5);
    if (
      (kit.lite ||
        kit.trail(`ddk${use.id}_${i}_${lap}`, point, 8.5 * size, darken(colors[0], 0.55), colors[3], 14, {
          add: false,
        }),
      kit.trail(`dd${use.id}_${i}_${lap}`, point, 6 * size, colors[1], colors[0], 20),
      fade > 0.05 &&
        (kit.flame(point, 6 * size, colors[1], colors[0], 0.7 * fade, 0.15, frame * 0.1 + i),
        kit.flare(point, 6 * size, colors[2], colors[1], 0.45 * fade, frame * 0.2 + i),
        kit.bloom(point, 10 * size, colors[0], 0.16 * fade)),
      (frame + i) % 3 === 0 && fade > 0.2)
    ) {
      const anchor = point.clone(),
        drift = vec3(-Math.sin(angle), 0, Math.cos(angle)).multiplyScalar(0.35);
      kit.spawn(18, (progress, age) =>
        kit.lick(
          anchor.clone().add(vec3(drift.x * age, age * 0.6, drift.z * age)),
          6 * size * (1 - progress * 0.4),
          12 * size * (1 - progress * 0.3),
          colors[1],
          colors[3],
          0.6 * (1 - progress),
          0.2 + 0.7 * progress,
        ),
      );
    }
  }
  for (let i = 0; i < 6; i++) {
    const phase = (frame * 0.025 + i / 6) % 1,
      angle = -data.spin * 0.5 + i * 1.05,
      reach = orbit * (1.1 + 0.3 * phase);
    kit.puff(
      vec3(centre.x + Math.cos(angle) * reach, base + 2 + 18 * phase, centre.z + Math.sin(angle) * reach),
      (8 + 8 * phase) * size,
      SMOKE_COLORS[0],
      SMOKE_COLORS[1],
      0.6 * alpha * Math.min(1, phase * 5) * (1 - phase),
      0.2 + 0.6 * phase,
      i + frame * 0.02,
    );
  }
  if (state.fin != null && !data.burst) {
    data.burst = true;
    const top = vec3(centre.x, base + climb, centre.z);
    for (let i = 0; i < 3; i++) {
      const angle = data.spin + (i * TAU) / 3,
        trailKey = `ddp${use.id}_${i}`;
      kit.spawn(20, (progress, age) => {
        const grow = easeOut(progress),
          point = vec3(
            top.x + Math.cos(angle + age * 0.3) * orbit * (0.4 + 0.9 * grow),
            top.y + 40 * size * grow,
            top.z + Math.sin(angle + age * 0.3) * orbit * (0.4 + 0.9 * grow),
          ),
          colors = i === 1 ? ROYAL_BLUE_COLORS : PURPLE_COLORS;
        (kit.trail(trailKey, point, 6 * size * (1 - progress * 0.5), colors[1], colors[0], 14),
          kit.flame(point, 6 * size * (1 - progress), colors[1], colors[0], 0.8 * (1 - progress), 0.2 + 0.6 * progress, age));
      });
    }
    kit.blaze(top, 8, 9 * size, PURPLE_COLORS[1], PURPLE_COLORS[3], 22, orbit, 0.6);
  }
}
// Nasty Plot.
const VIOLET_COLORS = [
    [176, 60, 200],
    [236, 120, 220],
    [255, 220, 250],
    [60, 20, 80],
  ],
  SHADOW_VIOLET_COLORS = [
    [60, 36, 76],
    [18, 8, 26],
  ];
/**
 * Nasty Plot (power's sig): six violet wisps circle the user's head and two glints twinkle at its eyes. From frame 3 a sly face
 * grows over its head (over 14 frames), facing the camera: two slanted eyes (blades) and a wide grin (a curve of tubes), each with a
 * dark backing, a faint stem of light from the brow up to it with wisps climbing it, and a gleam that runs along the grin every 26
 * frames. A dark pool lies under the user. For 16 frames after the finale the face is bigger and brighter and the gleam stays lit.
 */
function drawNastyPlot(use, kit, state) {
  const { c: centre, H: height, a: alpha, fr: frame, s: size, Rf: radius } = state,
    user = use.f,
    head = kit.head(user);
  for (let i = 0; i < 6; i++) {
    const angle = frame * 0.09 + i * 1.047,
      reach = radius * 0.9 + 6 + 3 * Math.sin(frame * 0.13 + i),
      point = vec3(head.x + Math.cos(angle) * reach, head.y + 4 + Math.sin(frame * 0.11 + i * 2) * 4, head.z + Math.sin(angle) * reach);
    kit.part('wisp', point, 6 * size, VIOLET_COLORS[1], VIOLET_COLORS[3], 0.8 * alpha, {
      add: true,
      w: 22 * size,
      h: 8 * size,
      axis: vec3(-Math.sin(angle), 0.2, Math.cos(angle)),
    });
  }
  const flash = state.fin != null ? Math.max(0, 1 - state.since / 16) : 0,
    grow = easeOut((use.age - 3) / 14) * (1 + 0.25 * flash),
    faceSize = Math.max(26, height * 0.62) * grow,
    quat = state.q,
    forward = vec3(0, 0, 1).applyQuaternion(quat),
    right = vec3(1, 0, 0).applyQuaternion(quat),
    up = vec3(0, 1, 0).applyQuaternion(quat),
    brow = browPoint(kit, user),
    crown = kit.crown(user);
  for (const side of [-1, 1]) {
    const eye = head
      .clone()
      .addScaledVector(vec3(1, 0, 0).applyQuaternion(quat), side * Math.max(2.5, radius * 0.18))
      .add(vec3(0, 1.5, 0));
    kit.part(
      'glint',
      eye,
      (3 + 4 * flash) * size,
      [255, 214, 250],
      VIOLET_COLORS[0],
      (0.55 + 0.45 * flash) * alpha * (0.7 + 0.3 * Math.sin(frame * 0.5 + side)),
      {
        add: true,
        rot: frame * 0.05,
      },
    );
  }
  if (faceSize > 1) {
    const faceCentre = vec3(
        crown.x,
        Math.max(crown.y, state.base + height * 0.85) + 6 + faceSize * 0.6 + Math.sin(frame * 0.07) * 1.5,
        crown.z,
      ),
      back = forward.clone().multiplyScalar(-1.6);
    for (let i = 0; i < 4; i++) {
      const phase = (use.age * 0.05 + i / 4) % 1,
        point = brow
          .clone()
          .lerp(faceCentre, phase)
          .addScaledVector(vec3(1, 0, 0).applyQuaternion(quat), Math.sin(phase * 7 + i * 1.6) * 3 * size);
      kit.part('wisp', point, 5 * size, VIOLET_COLORS[1], VIOLET_COLORS[3], 0.7 * alpha * Math.sin(phase * Math.PI), {
        add: true,
        w: 10 * size,
        h: 16 * size,
        axis: Y_AXIS,
      });
    }
    kit.tube(
      brow,
      faceCentre.clone().addScaledVector(up, -faceSize * 0.45),
      1.6 * size,
      VIOLET_COLORS[1],
      VIOLET_COLORS[0],
      0.35 * alpha * Math.min(1, grow),
      {
        hot: 0.2,
        scroll: 3,
        erode: 0.45,
        tileU: 1.2,
      },
    );
    // A point on the grin, along -1 (left end) to 1 (right end): lowest in the middle, curling up at both ends.
    const grinPoint = (along) =>
      faceCentre
        .clone()
        .addScaledVector(right, faceSize * 0.72 * along)
        .addScaledVector(up, -faceSize * 0.5 + faceSize * 0.42 * along * along * (1 + 0.15 * along * along));
    for (let i = 0; i < 8; i++) {
      const from = -1 + i / 4,
        to = from + 0.25,
        taper = 1 - 0.55 * Math.abs((from + to) / 2),
        start = grinPoint(from),
        end = grinPoint(to);
      (kit.tube(
        start.clone().add(back),
        end.clone().add(back),
        faceSize * 0.1 * taper + 1,
        darken(VIOLET_COLORS[0], 0.5),
        VIOLET_COLORS[3],
        0.9 * alpha,
        {
          add: false,
          hot: 0,
          scroll: 0,
          tileU: 0.4,
        },
      ),
        kit.tube(start, end, faceSize * 0.06 * taper + 0.5, VIOLET_COLORS[1], VIOLET_COLORS[0], 0.95 * alpha, {
          hot: 0.3 + 0.3 * flash,
          scroll: 1,
          tileU: 0.4,
        }));
    }
    for (const side of [-1, 1]) {
      const outer = faceCentre
          .clone()
          .addScaledVector(right, side * faceSize * 0.62)
          .addScaledVector(up, faceSize * 0.42),
        inner = faceCentre
          .clone()
          .addScaledVector(right, side * faceSize * 0.14)
          .addScaledVector(up, faceSize * 0.2);
      // A slanted eye: high at the outside, low toward the middle.
      (kit.blade(
        outer.clone().add(back),
        inner.clone().add(back),
        faceSize * 0.3,
        darken(VIOLET_COLORS[0], 0.5),
        VIOLET_COLORS[3],
        0.9 * alpha,
        {
          add: false,
          face: forward,
          hot: 0,
          scroll: 0,
        },
      ),
        kit.blade(outer, inner, faceSize * 0.2, VIOLET_COLORS[1], VIOLET_COLORS[0], 0.95 * alpha, {
          face: forward,
          hot: 0.4 + 0.3 * flash,
          scroll: 1.5,
        }));
    }
    const gleamPhase = (use.age % 26) / 26,
      gleam = Math.max(gleamPhase < 0.3 ? Math.sin((gleamPhase / 0.3) * Math.PI) : 0, flash);
    if (gleam > 0.02) {
      const gleamPoint = faceCentre
        .clone()
        .addScaledVector(right, faceSize * (0.6 * Math.cos(gleamPhase * 9)))
        .addScaledVector(up, -faceSize * 0.45);
      kit.part('glint', gleamPoint, 7 * size * (0.6 + 0.6 * gleam), WHITE, VIOLET_COLORS[1], 0.9 * gleam * alpha, {
        add: true,
        rot: gleamPhase * 3,
      });
    }
    kit.bloom(faceCentre, faceSize * 1.2, VIOLET_COLORS[0], (0.12 + 0.12 * flash) * alpha);
  }
  (kit.pool(vec3(centre.x, 0.8, centre.z), radius * 2.2 + 8, SHADOW_VIOLET_COLORS[0], SHADOW_VIOLET_COLORS[1], 0.6 * alpha, {
    erode: 0.35,
  }),
    kit.bloom(brow, 8 * size, VIOLET_COLORS[0], (0.14 + 0.14 * flash) * alpha));
}
// Calm Mind.
const PINK_COLORS = [
    [222, 64, 176],
    [250, 136, 214],
    [255, 214, 242],
    [104, 16, 96],
  ],
  PERIWINKLE_COLORS = [
    [84, 116, 255],
    [156, 186, 255],
  ];
/**
 * An eye at pos in the plane of quat's x and y axes, 2 × size wide, open by open (0–1; at least 0.06): a faint lens shell, two lids
 * (curves of tubes with a dark backing) and, once open passes 0.25, a growing iris (an orb with a ring round it), a dark pupil and a
 * white highlight; then a ring round the whole eye and a bloom. frame is not used.
 */
function drawEye(kit, pos, quat, size, open, alpha, frame, palette = PINK_COLORS, irisColors = PERIWINKLE_COLORS) {
  const forward = vec3(0, 0, 1).applyQuaternion(quat),
    right = vec3(1, 0, 0).applyQuaternion(quat),
    up = vec3(0, 1, 0).applyQuaternion(quat),
    back = forward.clone().multiplyScalar(-1.5),
    openness = Math.max(0.06, open);
  kit.shell(pos, [size * 0.95, size * 0.42 * openness, size * 0.2], palette[0], palette[3], 0.42 * alpha, {
    q: quat,
    scroll: 0.8,
    hot: 0,
    erode: 0.18,
  });
  // A point on a lid (1 upper, -1 lower), along -1 to 1 from corner to corner.
  const lidPoint = (along, lid) =>
    pos
      .clone()
      .addScaledVector(right, size * along)
      .addScaledVector(up, lid * size * 0.46 * openness * (1 - along * along));
  for (const lid of [1, -1])
    for (let i = 0; i < 6; i++) {
      const from = -1 + i / 3,
        to = from + 1 / 3,
        start = lidPoint(from, lid),
        end = lidPoint(to, lid);
      (kit.tube(start.clone().add(back), end.clone().add(back), size * 0.085 + 0.8, darken(palette[0], 0.5), palette[3], 0.9 * alpha, {
        add: false,
        hot: 0,
        scroll: 0,
        tileU: 0.4,
      }),
        kit.tube(start, end, size * 0.042 + 0.4, palette[1], palette[0], 0.95 * alpha, {
          hot: 0.35,
          scroll: 1,
          tileU: 0.4,
        }));
    }
  if (open > 0.25) {
    const irisCentre = pos.clone().addScaledVector(forward, size * 0.08),
      irisOpen = (open - 0.25) / 0.75,
      irisSize = size * 0.3 * irisOpen;
    (kit.orb(irisCentre, irisSize, irisColors[0], darken(irisColors[0], 0.55), 0.95 * alpha, {
      add: false,
      hot: 0,
      scroll: 0.6,
    }),
      drawRing(kit, irisCentre.clone().addScaledVector(forward, 0.5), forward, irisSize, irisColors[1], irisColors[0], 0.8 * alpha, {
        w: Math.max(0.8, irisSize * 0.18),
        hot: 0.4,
        scroll: 1.5,
      }),
      kit.orb(irisCentre.clone().addScaledVector(forward, irisSize * 0.55), irisSize * 0.42, [30, 8, 50], [8, 0, 16], alpha, {
        add: false,
        hot: 0,
      }),
      kit.flare(
        irisCentre
          .clone()
          .addScaledVector(forward, irisSize * 0.9)
          .addScaledVector(right, irisSize * 0.3)
          .addScaledVector(up, irisSize * 0.3),
        irisSize * 0.5,
        WHITE,
        irisColors[1],
        0.7 * alpha,
        0.3,
      ));
  }
  (drawRing(kit, pos, forward, size * 1.35, palette[1], palette[0], 0.45 * alpha, {
    scroll: 1,
    hot: 0.3,
  }),
    kit.bloom(pos, size * 1.5, palette[0], 0.1 * alpha));
}
/**
 * Calm Mind (power's sig): pink and periwinkle rings rise and narrow round the user, eight dots circle it, and a third eye glows on
 * its brow (a flare and a ring facing the camera). From frame 6 a big eye (drawEye) opens over its head over 14 frames, joined to
 * the brow by a beam with dots running up it, ringed by two rings and six circling dots. Three waves spread slowly from its feet.
 * For 16 frames after the finale the third eye and the big eye are bigger.
 */
function drawCalmMind(use, kit, state) {
  const { c: centre, base: base, H: height, Rf: radius, a: alpha, fr: frame, q: quat, s: size } = state,
    user = use.f;
  for (let i = 0; i < 4; i++) {
    const phase = (use.age * 0.011 + i / 4) % 1,
      ringY = base + 2 + height * 1.2 * phase,
      ringRadius = (radius * 1.5 + 8) * (1 - 0.25 * phase);
    drawRing(
      kit,
      vec3(centre.x, ringY, centre.z),
      Y_AXIS,
      ringRadius,
      i % 2 ? PERIWINKLE_COLORS[1] : PINK_COLORS[1],
      i % 2 ? PERIWINKLE_COLORS[0] : PINK_COLORS[0],
      0.75 * alpha * Math.min(1, phase * 6) * (1 - phase),
      {
        w: 1.6 * size,
        scroll: 0.4 * (i % 2 ? -1 : 1),
        hot: 0.4,
      },
    );
  }
  for (let i = 0; i < 8; i++) {
    const angle = i * 0.785 + frame * 0.025,
      dotY = base + height * (0.4 + 0.25 * Math.sin(frame * 0.05 + i * 1.3));
    kit.part(
      'dot',
      vec3(centre.x + Math.cos(angle) * (radius * 1.6 + 8), dotY, centre.z + Math.sin(angle) * (radius * 1.6 + 8)),
      1.6 * size,
      PINK_COLORS[2],
      PERIWINKLE_COLORS[0],
      0.8 * alpha,
      {
        add: true,
      },
    );
  }
  const brow = browPoint(kit, user),
    crown = kit.crown(user),
    flash = state.fin != null ? Math.max(0, 1 - state.since / 16) : 0,
    open = easeOut((use.age - 6) / 14),
    eyeSize = Math.max(13, height * 0.3) * (1 + 0.3 * flash),
    eyePos = vec3(crown.x, Math.max(crown.y, base + height * 0.85) + 10 + eyeSize * 0.6 + Math.sin(frame * 0.07) * 1.5, crown.z),
    forward = vec3(0, 0, 1).applyQuaternion(state.q),
    grow = easeOut(use.age / 8),
    towardCam = kit.toCam(brow),
    thirdEye = brow.clone().addScaledVector(towardCam, 1.5);
  (kit.flare(thirdEye, (5 + 5 * flash) * size * grow, PINK_COLORS[2], PINK_COLORS[0], (0.6 + 0.3 * flash) * alpha, frame * 0.02),
    kit.part('dot', thirdEye, 2.2 * size * grow, PERIWINKLE_COLORS[1], PERIWINKLE_COLORS[0], 0.9 * alpha, {
      add: true,
    }),
    kit.bloom(brow, 9 * size, PINK_COLORS[0], 0.18 * alpha),
    drawRing(
      kit,
      thirdEye,
      towardCam,
      5.5 * size * grow * (1 + 0.15 * Math.sin(frame * 0.2)),
      PERIWINKLE_COLORS[1],
      PERIWINKLE_COLORS[0],
      0.7 * alpha,
      {
        w: 1.1 * size,
        hot: 0.4,
        scroll: 1,
      },
    ));
  const stemTop = eyePos.clone().add(vec3(0, -eyeSize * 0.55, 0));
  kit.tube(thirdEye, stemTop, 1.4 * size, PERIWINKLE_COLORS[1], PERIWINKLE_COLORS[0], 0.45 * alpha * open, {
    hot: 0.3,
    scroll: -2.5,
    erode: 0.3,
    tileU: 1,
  });
  for (let i = 0; i < 3; i++) {
    const phase = (use.age * 0.045 + i / 3) % 1;
    kit.part(
      'dot',
      thirdEye.clone().lerp(stemTop, phase),
      1.8 * size,
      PINK_COLORS[2],
      PERIWINKLE_COLORS[0],
      0.9 * alpha * open * Math.sin(phase * Math.PI),
      {
        add: true,
      },
    );
  }
  (drawEye(kit, eyePos, state.q, eyeSize, open, alpha, frame),
    drawRing(
      kit,
      eyePos.clone().addScaledVector(forward, -1),
      forward,
      eyeSize * 1.85 * (0.6 + 0.4 * open),
      PERIWINKLE_COLORS[1],
      PERIWINKLE_COLORS[0],
      0.7 * alpha,
      {
        w: 1.3 * size,
        hot: 0.4,
        scroll: -0.6,
      },
    ),
    drawRing(
      kit,
      eyePos.clone().addScaledVector(forward, -2),
      forward,
      eyeSize * 1.65 * (0.6 + 0.4 * open),
      darken(PINK_COLORS[0], 0.55),
      PINK_COLORS[3],
      0.55 * alpha,
      {
        w: 3 * size,
        add: false,
        hot: 0,
        scroll: 0,
      },
    ));
  const right = vec3(1, 0, 0).applyQuaternion(state.q),
    up = vec3(0, 1, 0).applyQuaternion(state.q);
  for (let i = 0; i < 6; i++) {
    const angle = (i * TAU) / 6 + frame * 0.03;
    kit.part(
      'dot',
      eyePos
        .clone()
        .addScaledVector(right, Math.cos(angle) * eyeSize * 1.85)
        .addScaledVector(up, Math.sin(angle) * eyeSize * 1.85),
      2 * size,
      PINK_COLORS[2],
      PINK_COLORS[0],
      0.9 * alpha * open,
      {
        add: true,
      },
    );
  }
  for (let i = 0; i < 3; i++) {
    const phase = (use.age * 0.012 + i / 3) % 1;
    kit.wave(
      vec3(centre.x, base + 0.8, centre.z),
      radius * (1 + 3.4 * phase),
      PERIWINKLE_COLORS[1],
      PERIWINKLE_COLORS[0],
      0.55 * alpha * (1 - phase),
      {
        erode: 0.25 + 0.4 * phase,
        scroll: 0.3,
      },
    );
  }
}
// Steel and iron: STEEL_COLORS (Iron Defense's sparks and glints, Shift Gear's ground ring), IRON_COLORS (Iron Defense, Shift Gear,
// Autotomize and Metal Burst), PLATE_COLORS (the solid plates of drawPlate and Autotomize's chips), SPARK_GOLD (sparks and gold trim).
// CORNFLOWER_COLORS is not used.
const STEEL_COLORS = [
    [130, 150, 190],
    [190, 206, 234],
    [236, 244, 255],
    [52, 64, 100],
  ],
  IRON_COLORS = [
    [54, 86, 142],
    [96, 132, 190],
    [255, 204, 104],
    [16, 22, 40],
  ],
  PLATE_COLORS = [
    [112, 126, 152],
    [30, 36, 50],
  ],
  CORNFLOWER_COLORS = [
    [110, 150, 230],
    [180, 210, 255],
    [236, 244, 255],
    [40, 70, 160],
  ],
  SPARK_GOLD = [255, 214, 110];
// A flat solid plate (the kit's 'strip' mesh, mode 4) centred on pos and facing along dir (level): width wide across dir and length
// long along side × dir (upright when dir is level).
function drawPlate(kit, pos, dir, width, length, colorA, colorB, alpha) {
  const side = vec3(-dir.z, 0, dir.x).normalize(),
    normal = new THREE.Vector3().crossVectors(side, dir),
    corner = pos.clone().addScaledVector(side, -width / 2);
  kit.shape('strip', corner, [width, 1, length], basisQuat(side, dir, normal), colorA, colorB, alpha, {
    add: false,
    mode: 4,
    scroll: 0,
    tileU: 1,
    tileV: 1,
    seed: 0.2,
    hot: 0,
    erode: 0,
  });
}
/**
 * Iron Defense (power's sig): two rows of seven iron plates (drawPlate) swirl in from far round the user and close into a suit of
 * armour round its body over 16 frames. Once closed: a clang (once, data.clang: a shake, a hoop toward the camera, a ground wave,
 * sparks and a flare), then a ring of light sweeps up the armour about every 29 frames, a glow pool lies under it and glints
 * flash at random spots on it.
 */
function drawIronDefense(use, kit, state) {
  const { c: centre, base: base, H: height, Rf: radius, a: alpha, fr: frame, s: size } = state,
    data = use.data,
    close = easeOut(use.age / 16),
    shellRadius = radius * 1.2 + 5,
    plates = 7,
    closed = use.age >= 16;
  for (let row = 0; row < 2; row++)
    for (let i = 0; i < plates; i++) {
      const angle = (i * TAU) / plates + row * 0.45 + (1 - close) * 1.4,
        reach = shellRadius * (1 + 2.4 * (1 - close)),
        dir = vec3(Math.cos(angle), 0, Math.sin(angle)),
        plateHeight = height * 0.5,
        plateWidth = ((shellRadius * TAU) / plates) * 0.92;
      drawPlate(
        kit,
        vec3(centre.x + dir.x * reach, base + plateHeight * (0.5 + row) + (1 - close) * (row ? 18 : -2), centre.z + dir.z * reach),
        dir,
        plateWidth,
        plateHeight * 0.96,
        PLATE_COLORS[0],
        PLATE_COLORS[1],
        alpha,
      );
    }
  if (closed) {
    if (!data.clang) {
      ((data.clang = frame), shake(kit, 0.3));
      const clangAt = vec3(centre.x, base + height * 0.55, centre.z);
      (kit.spawn(12, (progress) =>
        kit.hoop?.(
          clangAt,
          kit.toCam(clangAt),
          shellRadius * (1.1 + 1.4 * easeOut(progress)),
          2.6 * (1 - 0.6 * progress),
          IRON_COLORS[1],
          IRON_COLORS[0],
          0.85 * (1 - progress) ** 1.3,
          {
            hot: 0.5,
            scroll: 2,
          },
        ),
      ),
        kit.spawn(16, (progress) =>
          kit.wave(
            vec3(centre.x, base + 0.8, centre.z),
            shellRadius + 30 * easeOut(progress),
            IRON_COLORS[1],
            IRON_COLORS[0],
            0.8 * (1 - progress),
            {
              erode: progress * 0.5,
            },
          ),
        ),
        kit.sparks(vec3(centre.x, base + height * 0.5, centre.z), 14, 3.6, SPARK_GOLD, STEEL_COLORS[1], 16, {
          up: 0.4,
          len: 6,
        }),
        kit.spawn(6, (progress) =>
          kit.flare(
            vec3(centre.x, base + height * 0.55, centre.z),
            24 * size * (0.6 + 0.6 * easeOut(progress)),
            IRON_COLORS[2],
            IRON_COLORS[1],
            0.2 * (1 - progress * progress),
            0.4,
          ),
        ));
    }
    const sweep = ((use.age - 16) * 0.035) % 1;
    (drawRing(
      kit,
      vec3(centre.x, base + sweep * height * 1.02, centre.z),
      Y_AXIS,
      shellRadius * 1.06,
      IRON_COLORS[2],
      IRON_COLORS[0],
      0.8 * alpha * Math.sin(sweep * Math.PI),
      {
        w: 2.2,
        hot: 0.4,
        scroll: 2,
      },
    ),
      kit.glowPool?.(vec3(centre.x, 0, centre.z), shellRadius * 2, IRON_COLORS[0], 0.2 * alpha));
    for (let i = 0; i < 3; i++) {
      const phase = (frame * 0.05 + i * 0.33) % 1,
        angle = i * 2.1 + frame * 0.03;
      phase < 0.25 &&
        kit.flare(
          vec3(
            centre.x + Math.cos(angle) * shellRadius * 1.02,
            base + height * (0.25 + 0.6 * kit.rnd(use.seed, i + Math.floor(frame / 20))),
            centre.z + Math.sin(angle) * shellRadius * 1.02,
          ),
          7 * size,
          WHITE,
          STEEL_COLORS[1],
          0.8 * alpha * Math.sin((phase / 0.25) * Math.PI),
          i,
        );
    }
  }
}
/**
 * An afterimage of a fighter centred on pos, radius wide and height tall: a faint dark orb in a shell, cut by horizontal streaks
 * (across the camera's view) that jitter each frame (frame and seed pick the jitter), and a dark puff on the ground under it.
 */
function drawAfterimage(kit, pos, radius, height, palette, alpha, frame, seed) {
  if (alpha <= 0.02) return;
  const towardCam = kit.toCam(pos),
    side = vec3(-towardCam.z, 0, towardCam.x).normalize(),
    lines = kit.lite ? 5 : 8;
  (kit.orb(pos, [radius * 0.8, height * 0.46, radius * 0.8], darken(palette[0], 0.35), palette[3], 0.35 * alpha, {
    add: false,
    hot: 0,
    erode: 0.35,
    scroll: 1.5,
  }),
    kit.shell(pos, [radius * 0.88, height * 0.5, radius * 0.88], palette[0], palette[3], 0.3 * alpha, {
      scroll: 1.5,
      erode: 0.3,
      hot: 0,
    }));
  for (let i = 0; i < lines; i++) {
    const level = -1 + (2 * (i + 0.5)) / lines,
      halfLength = radius * 0.95 * Math.sqrt(Math.max(0.08, 1 - level * level * 0.85)),
      jitter = kit.srnd(frame + seed * 7, i) * radius * 0.25,
      point = pos
        .clone()
        .addScaledVector(side, jitter)
        .add(vec3(0, level * height * 0.46, 0));
    kit.streak(point, side, halfLength * 2.4, (height / lines) * 0.8, i % 3 ? palette[1] : palette[2], palette[0], alpha);
  }
  kit.puff(vec3(pos.x, 1.2, pos.z), radius * 0.8, [20, 30, 60], [8, 10, 24], 0.35 * alpha, 0.3, seed);
}
// Agility.
const SKY_COLORS = [
  [80, 150, 255],
  [150, 200, 255],
  [220, 236, 255],
  [20, 50, 160],
];
/**
 * Agility (power's sig): twelve sky-blue streaks race round the user's lower body. While the move is live, every 7 frames an
 * afterimage (drawAfterimage) appears beside the user, on alternate sides and a little behind, and fades over 12 frames with a
 * flare at first; a streak joins it to the user for 6 frames.
 */
function drawAgility(use, kit, state) {
  const { c: centre, base: base, H: height, Rf: radius, a: alpha, fr: frame, s: size, dir: dir } = state,
    user = use.f,
    side = perp(dir);
  for (let i = 0; i < 12; i++) {
    const angle = frame * 0.32 + i * 0.524,
      lineY = base + 2 + (i % 3) * height * 0.18,
      reach = radius * 1.4 + 5 + (i % 2) * 4;
    kit.streak(
      vec3(centre.x + Math.cos(angle) * reach, lineY, centre.z + Math.sin(angle) * reach),
      vec3(-Math.sin(angle), 0, Math.cos(angle)),
      18 + 6 * (i % 3),
      1.6,
      SKY_COLORS[2],
      SKY_COLORS[0],
      0.8 * alpha,
    );
  }
  if (use.live && use.age % 7 === 3) {
    const sideSign = ((use.age / 7) | 0) % 2 ? 1 : -1,
      offset = side
        .clone()
        .multiplyScalar(sideSign * (radius * 2 + 10))
        .addScaledVector(dir, -6),
      ghostPos = kit.body(user).add(offset),
      ghostHeight = height,
      ghostRadius = radius;
    (kit.spawn(12, (progress, age) => {
      (drawAfterimage(kit, ghostPos, ghostRadius, ghostHeight, SKY_COLORS, 0.9 * (1 - progress), kit.frame, sideSign + 3),
        progress < 0.3 &&
          kit.flare(
            ghostPos.clone().add(vec3(0, ghostHeight * 0.25, 0)),
            9,
            SKY_COLORS[1],
            SKY_COLORS[0],
            0.6 * (1 - progress / 0.3),
            progress,
          ));
    }),
      kit.spawn(6, (progress) =>
        kit.streak(
          ghostPos.clone().lerp(kit.body(user), 0.5),
          offset.clone().normalize().negate(),
          offset.length(),
          2.2,
          SKY_COLORS[2],
          SKY_COLORS[0],
          0.8 * (1 - progress),
        ),
      ));
  }
}
// Quiver Dance: BUTTERFLY_COLORS (lime, pink and yellow; its palette) and WING_COLORS (the upper wings pink, the lower ones lime).
const BUTTERFLY_COLORS = [
    [176, 220, 70],
    [255, 170, 214],
    [255, 240, 150],
    [96, 140, 30],
  ],
  WING_COLORS = [
    [255, 110, 196],
    [150, 220, 60],
  ];
/**
 * Quiver Dance (power's sig): butterfly wings (drawWing) beat behind the user's back, an upper pink one and a lower lime one on each
 * side, their tips sweeping out and in; on a model with wings the upper wings reach to its wing anchors and do not beat. Every third
 * frame each wing sheds glittering dust (stars and dots) that falls for 26 frames.
 */
function drawQuiverDance(use, kit, state) {
  const { c: centre, base: base, H: height, Rf: radius, a: alpha, fr: frame, s: size, dir: dir } = state,
    side = perp(dir),
    root = centre
      .clone()
      .addScaledVector(dir, -radius * 0.4)
      .add(vec3(0, height * 0.18, 0)),
    span = Math.max(20, height * 0.75),
    flap = 0.55 + 0.45 * Math.sin(use.age * 0.36),
    // Straight back from the user (the add and the scaled side add nothing). Not used.
    backDir = dir
      .clone()
      .multiplyScalar(-0.55)
      .add(vec3(0, 0, 0))
      .addScaledVector(side, 0)
      .normalize(),
    wings = wingPoints(kit, use.f);
  for (const sideSign of [-1, 1])
    for (let lower = 0; lower < 2; lower++) {
      const lift = lower ? -0.45 : 0.85,
        reach = lower ? 0.62 : 1,
        wingAnchor = wings && !lower ? (sideSign < 0 ? wings[0] : wings[1]) : null,
        tip = wingAnchor
          ? wingAnchor.clone()
          : root
              .clone()
              .addScaledVector(side, sideSign * span * reach * flap)
              .add(vec3(0, lift * span * 0.8, 0))
              .addScaledVector(dir, -span * 0.5 * (1 - flap)),
        color = lower ? WING_COLORS[1] : WING_COLORS[0];
      if (
        (drawWing(
          kit,
          root.clone().addScaledVector(side, sideSign * 2),
          tip,
          dir,
          size,
          [color, darken(color, 0.7), mixColor(color, WHITE, 0.45)],
          alpha * (lower ? 0.8 : 1),
          0.8,
        ),
        (frame + lower + (sideSign > 0 ? 2 : 0)) % 3 === 0)
      ) {
        const dustFrom = root.clone().lerp(tip, 0.6 + 0.4 * kit.rnd(frame, lower + sideSign * 3));
        kit.spawn(26, (progress, age) =>
          kit.part(
            age % 6 < 3 ? 'star' : 'dot',
            dustFrom.clone().add(vec3(Math.sin(age * 0.2 + lower) * 3, -age * 0.55, 0)),
            (1.4 + 0.8 * kit.rnd(frame, lower)) * size,
            BUTTERFLY_COLORS[2],
            color,
            (1 - progress) * (0.6 + 0.4 * Math.sin(age * 0.9)),
            {
              add: true,
              rot: age * 0.2,
            },
          ),
        );
      }
    }
  kit.bloom(root, span * 0.6, WING_COLORS[0], 0.08 * alpha);
}
// Shell Smash.
const SHELL_COLORS = [
    [128, 86, 54],
    [44, 26, 14],
  ],
  SHELL_GLOW = [255, 150, 60],
  ORANGE_COLORS = [
    [255, 150, 70],
    [255, 210, 140],
    [255, 246, 220],
    [170, 70, 20],
  ];
/**
 * Shell Smash (power's sig), until the finale: two rows of seven brown shell plates (drawPlate) close in round the user over 10
 * frames, with a flat rock lid on top. Over 30 frames the shell strains: the plates throb and jitter more and more, and once the
 * strain passes 0.3 orange light glows through the gaps between them; a dim orange light grows inside. At the finale the shell is
 * gone (breakShell bursts it). data is not used.
 */
function drawShellSmash(use, kit, state) {
  const { c: centre, base: base, H: height, Rf: radius, a: alpha, fr: frame, s: size } = state,
    data = use.data;
  if (state.fin != null) return;
  const close = easeOut(use.age / 10),
    strain = Math.min(1, use.age / 30),
    shellRadius = radius * 1.25 + 6,
    throb = 1 + 0.1 * strain * Math.abs(Math.sin(frame * 0.9));
  for (let row = 0; row < 2; row++)
    for (let i = 0; i < 7; i++) {
      const angle = (i * TAU) / 7 + row * 0.45,
        dir = vec3(Math.cos(angle), 0, Math.sin(angle)),
        reach = shellRadius * throb * (1 + 1.8 * (1 - close)),
        jitter = strain * 1.3;
      if (
        (drawPlate(
          kit,
          vec3(
            centre.x + dir.x * reach + kit.srnd(frame, i + row * 9) * jitter,
            base + height * 0.5 * (0.5 + row) + kit.srnd(frame, i + 30) * jitter,
            centre.z + dir.z * reach,
          ),
          dir,
          ((shellRadius * TAU) / 7) * 0.98,
          height * 0.5,
          SHELL_COLORS[0],
          SHELL_COLORS[1],
          alpha,
        ),
        strain > 0.3)
      ) {
        const gapAngle = angle + TAU / 14,
          gap = vec3(
            centre.x + Math.cos(gapAngle) * shellRadius * 1.02,
            base + height * 0.5 * (0.5 + row),
            centre.z + Math.sin(gapAngle) * shellRadius * 1.02,
          );
        kit.tube(
          gap.clone().add(vec3(0, -height * 0.24, 0)),
          gap.clone().add(vec3(0, height * 0.24, 0)),
          1.1,
          ORANGE_COLORS[0],
          ORANGE_COLORS[3],
          0.7 * (strain - 0.3) * alpha * (0.6 + 0.4 * Math.sin(frame * 0.8 + i)),
          {
            hot: 0.3,
            scroll: 3,
          },
        );
      }
    }
  (kit.rock(
    vec3(centre.x, base + height * 1.02, centre.z),
    [shellRadius * 1.1, 4, shellRadius * 1.1],
    SHELL_COLORS[0],
    SHELL_COLORS[1],
    alpha,
    {
      yaw: 0.3,
    },
  ),
    kit.light(centre, SHELL_GLOW, 0.25 * strain * alpha, 70));
}
// Shell Smash's own finale (opts.fin): the shell bursts at the user's centre: brown debris flies out and bounces, a shake, an orange
// blaze, a hit effect with smoke and a white flare. palette and the height in points are not used.
function breakShell(use, kit, palette, points) {
  const { c: centre, H: height } = points,
    user = use.f,
    shellRadius = (user.radius || 12) * 1.25 + 6,
    scale = userSizeOf(kit, user);
  (kit.debris(centre.clone(), 26, 4.4, SHELL_COLORS[0], SHELL_COLORS[1], 56, {
    size: 6.5 * scale,
    up: 0.9,
    bounce: 0.4,
  }),
    shake(kit, 0.5),
    kit.blaze(centre, 10, 10 * scale, ORANGE_COLORS[1], ORANGE_COLORS[3], 22, shellRadius * 1.3, 0.4),
    kit.strikeHit(centre, ORANGE_COLORS, 1.6 * scale, null, {
      smoke: true,
    }),
    kit.spawn(8, (progress) =>
      kit.flare(centre, 34 * scale * (0.6 + 0.6 * easeOut(progress)), WHITE, ORANGE_COLORS[1], 0.8 * (1 - progress * progress), 0.2),
    ));
}
// Cosmic Power.
const COSMIC_COLORS = [
    [120, 100, 230],
    [180, 170, 255],
    [255, 244, 200],
    [40, 26, 110],
  ],
  NIGHT_COLORS = [
    [30, 24, 70],
    [8, 6, 24],
  ];
// Cosmic Power (power's sig): a night-dark pool under the user; sixteen twinkling stars fall in toward it from far off (every third
// with a streak), and a small planet with a tilted ring circles it at 0.6 of its height.
function drawCosmicPower(use, kit, state) {
  const { c: centre, base: base, H: height, Rf: radius, a: alpha, fr: frame, s: size } = state;
  kit.pool(vec3(centre.x, 0.7, centre.z), radius * 2.6 + 14, NIGHT_COLORS[0], NIGHT_COLORS[1], 0.7 * alpha, {
    erode: 0.3,
  });
  for (let i = 0; i < 16; i++) {
    const pace = kit.rnd(use.seed, i),
      offset = kit.rnd(use.seed, i + 30),
      phase = (frame * 0.018 * (0.8 + 0.4 * pace) + offset) % 1,
      angle = i * 2.4,
      elevation = 0.2 + pace * 1.1,
      distance = (radius + 8) * (1 + 3.4 * (1 - phase)),
      dir = vec3(Math.cos(angle) * Math.cos(elevation), Math.sin(elevation) * 0.7, Math.sin(angle) * Math.cos(elevation)),
      point = centre.clone().addScaledVector(dir, distance);
    (kit.part(
      'star',
      point,
      (2.4 + 2.4 * (1 - phase)) * size,
      COSMIC_COLORS[2],
      COSMIC_COLORS[1],
      alpha * Math.min(1, phase * 4) * (0.6 + 0.4 * Math.sin(frame * 0.4 + i)),
      {
        add: true,
        rot: frame * 0.05 + i,
      },
    ),
      i % 3 === 0 && kit.streak(point, dir.clone().negate(), 10, 1.2, COSMIC_COLORS[2], COSMIC_COLORS[0], 0.6 * alpha * phase));
  }
  const orbitAngle = frame * 0.07,
    planet = vec3(
      centre.x + Math.cos(orbitAngle) * (radius * 1.7 + 8),
      base + height * 0.6,
      centre.z + Math.sin(orbitAngle) * (radius * 1.7 + 8),
    );
  (solidBall(kit, planet, 4 * size, null, [230, 150, 100], [110, 60, 40], alpha),
    drawRing(kit, planet, vec3(0.3, 1, 0.2).normalize(), 7.5 * size, [255, 220, 170], [170, 120, 80], 0.8 * alpha, {
      hot: 0.3,
    }),
    kit.bloom(centre, radius * 2, COSMIC_COLORS[0], 0.12 * alpha));
}
// Shift Gear.
const GEAR_COLORS = [
    [132, 142, 164],
    [36, 40, 54],
  ],
  BRASS_COLORS = [
    [224, 186, 96],
    [110, 80, 30],
  ];
// A gear at pos, square to quat's z axis: a solid ring (drawRing in mode 4) of radius in colors (a pair), a brass hub and teeth
// solid tubes from 0.9 to 1.22 of the radius, turned by turn (radians).
function drawGear(kit, pos, quat, radius, teeth, turn, colors, alpha) {
  const axis = vec3(0, 0, 1).applyQuaternion(quat),
    right = vec3(1, 0, 0).applyQuaternion(quat),
    up = vec3(0, 1, 0).applyQuaternion(quat);
  (drawRing(kit, pos, axis, radius, colors[0], colors[1], alpha, {
    add: false,
    mode: 4,
    scroll: 0,
    hot: 0,
  }),
    kit.shape('disc', pos, [radius * 0.3, 1, radius * 0.3], yAxisTo(axis), BRASS_COLORS[0], BRASS_COLORS[1], alpha, {
      add: false,
      mode: 4,
      ...FULL_SWEEP,
      scroll: 0,
      tileU: 1,
      tileV: 1,
      hot: 0,
    }));
  for (let i = 0; i < teeth; i++) {
    const angle = turn + (i * TAU) / teeth,
      dir = right.clone().multiplyScalar(Math.cos(angle)).addScaledVector(up, Math.sin(angle));
    solidTube(
      kit,
      pos.clone().addScaledVector(dir, radius * 0.9),
      pos.clone().addScaledVector(dir, radius * 1.22),
      radius * 0.13,
      colors[0],
      colors[1],
      alpha,
    );
  }
}
/**
 * Shift Gear (power's sig): two meshing gears (drawGear) turn behind the user's back, facing the camera: a big one with nine teeth
 * and a small one with six that turns the other way 1.5 times as fast. They spin faster and faster as the move goes on. While the
 * move is live, gold sparks fly from where they meet every third frame; a flare there brightens as the spin builds.
 */
function drawShiftGear(use, kit, state) {
  const { c: centre, base: base, H: height, Rf: radius, a: alpha, fr: frame, q: quat, s: size, dir: dir } = state,
    right = vec3(1, 0, 0).applyQuaternion(quat),
    bigRadius = Math.max(13, height * 0.4),
    smallRadius = bigRadius * 0.62,
    spin = use.age * 0.04 + use.age * use.age * 9e-4,
    bigCentre = centre
      .clone()
      .addScaledVector(dir, -radius * 0.6)
      .add(vec3(0, height * 0.55, 0))
      .addScaledVector(right, -bigRadius * 0.55),
    smallCentre = bigCentre
      .clone()
      .addScaledVector(right, (bigRadius + smallRadius) * 1.08)
      .add(vec3(0, smallRadius * 0.4, 0));
  (drawGear(kit, bigCentre, quat, bigRadius, 9, spin, GEAR_COLORS, alpha),
    drawGear(kit, smallCentre, quat, smallRadius, 6, -spin * 1.5 + 0.3, GEAR_COLORS, alpha));
  const contact = bigCentre.clone().lerp(smallCentre, bigRadius / (bigRadius + smallRadius));
  (use.live &&
    frame % 3 === 0 &&
    kit.sparks(contact, 4, 3.2, SPARK_GOLD, [255, 140, 40], 12, {
      up: 0.6,
      len: 5,
      w: 1.3,
    }),
    kit.flare(contact, 4 + 2 * Math.sin(frame * 0.9), WHITE, SPARK_GOLD, 0.6 * alpha * Math.min(1, spin / 3), frame * 0.3));
}
// Focus Energy.
const FOCUS_COLORS = [
    [255, 140, 50],
    [255, 206, 130],
    [255, 246, 222],
    [190, 60, 20],
  ],
  SCARLET_COLORS = [
    [255, 70, 60],
    [140, 16, 20],
  ];
/**
 * Focus Energy (power's sig): twelve orange streaks fly in to the user, and a red crosshair hangs over its head facing the camera
 * (a dark ring behind a red one, a small orange inner ring and four ticks), slowly turning and narrowing over 26 frames as the user
 * focuses. At the finale it stops square at 45° and, for 12 frames, flares brighter and a little smaller.
 */
function drawFocusEnergy(use, kit, state) {
  const { c: centre, base: base, H: height, Rf: radius, a: alpha, fr: frame, q: quat, s: size } = state;
  for (let i = 0; i < 12; i++) {
    const far = 1 - ((frame * 0.06 + kit.rnd(use.seed, i)) % 1),
      angle = i * 0.524,
      elevation = kit.srnd(use.seed, i + 20) * 0.8,
      dir = vec3(Math.cos(angle) * Math.cos(elevation), Math.sin(elevation) * 0.8 + 0.15, Math.sin(angle) * Math.cos(elevation)),
      distance = radius * (1.1 + 3 * far);
    kit.streak(
      centre.clone().addScaledVector(dir, distance),
      dir.clone().negate(),
      10 + 10 * far,
      1.6,
      FOCUS_COLORS[2],
      FOCUS_COLORS[0],
      0.85 * alpha * (1 - far * 0.4),
    );
  }
  const flash = state.fin != null ? Math.max(0, 1 - state.since / 12) : 0,
    sightRadius = (12 + 16 * (1 - easeOut(use.age / 26))) * (1 - 0.15 * flash),
    crown = kit.crown(use.f),
    sight = vec3(crown.x, Math.max(crown.y, base + height * 0.85) + 12 + sightRadius * size, crown.z),
    forward = vec3(0, 0, 1).applyQuaternion(quat),
    spunQuat = roll(quat, state.fin != null ? Math.PI / 4 : frame * 0.04),
    right = vec3(1, 0, 0).applyQuaternion(spunQuat),
    up = vec3(0, 1, 0).applyQuaternion(spunQuat),
    back = forward.clone().multiplyScalar(-1.2);
  (drawRing(
    kit,
    sight.clone().add(back),
    forward,
    sightRadius * size * 1.04,
    darken(SCARLET_COLORS[0], 0.5),
    SCARLET_COLORS[1],
    0.8 * alpha,
    {
      w: 3.6 * size,
      add: false,
      hot: 0,
      scroll: 0,
    },
  ),
    drawRing(kit, sight, forward, sightRadius * size, SCARLET_COLORS[0], SCARLET_COLORS[1], 0.95 * alpha, {
      w: 1.8 * size,
      hot: 0.4 + 0.4 * flash,
      scroll: 1,
    }),
    drawRing(kit, sight, forward, sightRadius * size * 0.45, FOCUS_COLORS[1], FOCUS_COLORS[0], 0.8 * alpha, {
      w: 1.2 * size,
      hot: 0.4,
      scroll: -1,
    }));
  for (const arm of [right, up, right.clone().negate(), up.clone().negate()])
    (kit.tube(
      sight
        .clone()
        .addScaledVector(arm, sightRadius * size * 0.6)
        .add(back),
      sight
        .clone()
        .addScaledVector(arm, sightRadius * size * 1.5)
        .add(back),
      1.9 * size,
      darken(SCARLET_COLORS[0], 0.5),
      SCARLET_COLORS[1],
      0.8 * alpha,
      {
        add: false,
        hot: 0,
        scroll: 0,
        tileU: 0.4,
      },
    ),
      kit.tube(
        sight.clone().addScaledVector(arm, sightRadius * size * 0.6),
        sight.clone().addScaledVector(arm, sightRadius * size * 1.5),
        1.1 * size,
        SCARLET_COLORS[0],
        SCARLET_COLORS[1],
        0.95 * alpha,
        {
          hot: 0.4,
          tileU: 0.4,
        },
      ));
  (kit.flare(sight, (4 + 14 * flash) * size, FOCUS_COLORS[2], SCARLET_COLORS[0], (0.6 + 0.3 * flash) * alpha, frame * 0.1),
    kit.bloom(sight, sightRadius * size * 1.4, SCARLET_COLORS[0], 0.12 * alpha));
}
// Curse.
const LAVENDER_COLORS = [
    [130, 90, 220],
    [180, 150, 255],
    [236, 226, 255],
    [50, 26, 110],
  ],
  GLOOM_COLORS = [
    [50, 30, 80],
    [14, 6, 26],
  ];
/**
 * Curse (power's sig): seven lavender flames rise and fade on a wide circle around the user over a dark pool, four wisps circle
 * at mid height, and a skull grows in over the head from frame 4, bobbing and rocking. At the finale the skull swells and glows
 * for 16 frames.
 */
function drawCurse(use, kit, state) {
  const { c: centre, base: base, H: height, Rf: radius, a: alpha, fr: frame, s: size } = state;
  for (let i = 0; i < 7; i++) {
    const angle = i * 0.9 + frame * 0.03,
      phase = (frame * 0.05 + i * 0.29) % 1,
      point = vec3(centre.x + Math.cos(angle) * radius * 1.5, base + 4 + phase * 14, centre.z + Math.sin(angle) * radius * 1.5);
    (kit.lick(
      point,
      6 * size,
      14 * size * (1 - phase * 0.4),
      LAVENDER_COLORS[1],
      LAVENDER_COLORS[3],
      0.6 * alpha * (1 - phase),
      0.2 + 0.6 * phase,
    ),
      kit.part('dot', point.clone().add(vec3(0, 8, 0)), 1.2, LAVENDER_COLORS[2], LAVENDER_COLORS[0], 0.7 * alpha * (1 - phase), {
        add: true,
      }));
  }
  kit.pool(vec3(centre.x, 0.8, centre.z), radius * 2, GLOOM_COLORS[0], GLOOM_COLORS[1], 0.7 * alpha, {
    erode: 0.3,
  });
  const flash = state.fin != null ? Math.max(0, 1 - state.since / 16) : 0,
    skullSize = Math.max(22, height * 0.55) * easeOut((use.age - 4) / 14) * (1 + 0.25 * flash),
    crown = kit.crown(use.f),
    skullPos = vec3(crown.x, Math.max(crown.y, base + height * 0.85) + 8 + skullSize + Math.sin(frame * 0.08) * 2, crown.z);
  skullSize > 1 &&
    (kit.bloom(skullPos, skullSize * 1.6, LAVENDER_COLORS[0], (0.1 + 0.12 * flash) * alpha),
    kit.part('skull', skullPos, skullSize, LAVENDER_COLORS[0], LAVENDER_COLORS[3], 0.95 * alpha, {
      add: false,
      rot: Math.sin(frame * 0.05) * 0.12,
    }),
    kit.part('skull', skullPos, skullSize * 1.02, LAVENDER_COLORS[1], LAVENDER_COLORS[0], (0.12 + 0.3 * flash) * alpha, {
      add: true,
      rot: Math.sin(frame * 0.05) * 0.12,
    }));
  for (let i = 0; i < 4; i++) {
    const angle = -frame * 0.06 + i * 1.57,
      point = vec3(
        centre.x + Math.cos(angle) * (radius + 9),
        base + height * 0.6 + Math.sin(frame * 0.1 + i) * 4,
        centre.z + Math.sin(angle) * (radius + 9),
      );
    kit.part('wisp', point, 6 * size, LAVENDER_COLORS[1], LAVENDER_COLORS[3], 0.6 * alpha, {
      add: true,
      w: 14 * size,
      h: 6 * size,
      axis: vec3(-Math.sin(angle), 0.3, Math.cos(angle)),
    });
  }
}
// Clangorous Soul.
const GOLD_COLORS = [
    [236, 190, 70],
    [255, 228, 140],
    [255, 250, 224],
    [150, 100, 20],
  ],
  RAINBOW_CHEVRONS = [
    [
      [255, 90, 70],
      [255, 190, 170],
    ],
    [
      [255, 160, 60],
      [255, 220, 150],
    ],
    [
      [255, 222, 70],
      [255, 244, 170],
    ],
    [
      [110, 220, 110],
      [190, 255, 190],
    ],
    [
      [90, 160, 255],
      [190, 220, 255],
    ],
  ];
/**
 * Clangorous Soul (power's sig): six gold scales circle the user and beat like a drum every 16 frames: they snap in close, then
 * drift back out, and the ring turns a step each beat. On each beat while the move is live a gold shell and ground ring burst out
 * from the user with a flare.
 */
function drawClangorousSoul(use, kit, state) {
  const { c: centre, base: base, H: height, Rf: radius, a: alpha, fr: frame, s: size } = state,
    beat = (use.age % 16) / 16,
    pull = beat < 0.35 ? easeOut(beat / 0.35) : 1 - ease((beat - 0.35) / 0.65),
    reach = (radius + 8) * (2.2 - 1.3 * pull),
    turn = Math.floor(use.age / 16) * 0.5;
  for (let i = 0; i < 6; i++) {
    const angle = (i * TAU) / 6 + turn,
      point = vec3(
        centre.x + Math.cos(angle) * reach,
        base + height * (0.4 + 0.25 * Math.sin(i * 2.1)),
        centre.z + Math.sin(angle) * reach,
      );
    (kit.part('shard', point, 4 * size, GOLD_COLORS[2], GOLD_COLORS[0], alpha, {
      add: true,
      w: 7 * size,
      h: 11 * size,
      rot: angle,
    }),
      kit.rock(point, [3.4 * size, 4.6 * size, 1.6 * size], GOLD_COLORS[0], GOLD_COLORS[3], alpha, {
        yaw: -angle,
        seed: i * 0.2,
      }));
  }
  if (use.live && use.age % 16 === 6) {
    const pulseAt = centre.clone();
    (kit.spawn(16, (progress) => {
      (kit.shell(pulseAt, (radius + 4) * (1 + 2.6 * easeOut(progress)), GOLD_COLORS[0], GOLD_COLORS[3], 0.26 * (1 - progress) ** 1.4, {
        erode: 0.45 + 0.45 * progress,
        scroll: 2,
        hot: 0,
      }),
        drawRing(kit, pulseAt, Y_AXIS, (radius + 6) * (1 + 3 * easeOut(progress)), GOLD_COLORS[2], GOLD_COLORS[0], 0.8 * (1 - progress), {
          erode: progress * 0.4,
        }));
    }),
      kit.flare(pulseAt, 18 * size, WHITE, GOLD_COLORS[1], 0.7, frame));
  }
}
// Magnet Rise.
const MAGNET_RED_COLORS = [
    [226, 60, 50],
    [90, 16, 14],
  ],
  MAGNET_TIP_COLORS = [
    [230, 236, 244],
    [110, 118, 134],
  ],
  ELECTRIC_COLORS = paletteOf('electric');
/** Draws a horseshoe magnet in the quat's x–y plane: a red bar on top, two red legs and silver tips pointing down. */
function drawMagnet(kit, pos, quat, size, alpha) {
  const point = (x, y) => pos.clone().add(vec3(x * size, y * size, 0).applyQuaternion(quat));
  solidTube(kit, point(-2.6, 2.6), point(2.6, 2.6), 1.5 * size, MAGNET_RED_COLORS[0], MAGNET_RED_COLORS[1], alpha);
  for (const x of [-2.6, 2.6])
    (solidTube(kit, point(x, 3.6), point(x, -1.2), 1.5 * size, MAGNET_RED_COLORS[0], MAGNET_RED_COLORS[1], alpha),
      solidTube(kit, point(x, -1.2), point(x, -3.4), 1.55 * size, MAGNET_TIP_COLORS[0], MAGNET_TIP_COLORS[1], alpha));
}
/**
 * Magnet Rise (power's sig): three magnets circle the user at mid height, bobbing, each shooting a small bolt to the ground below it
 * every 6 frames, while four electric rings keep spreading out under the user and sinking from its feet level to the ground.
 */
function drawMagnetRise(use, kit, state) {
  const { c: centre, base: base, H: height, Rf: radius, a: alpha, fr: frame, s: size } = state,
    orbit = radius * 1.5 + 8;
  for (let i = 0; i < 3; i++) {
    const angle = use.age * 0.09 + (i * TAU) / 3,
      magnetPos = vec3(
        centre.x + Math.cos(angle) * orbit,
        base + height * 0.55 + Math.sin(use.age * 0.13 + i * 2) * 3,
        centre.z + Math.sin(angle) * orbit,
      );
    (drawMagnet(kit, magnetPos, new THREE.Quaternion().setFromAxisAngle(Y_AXIS, -angle + Math.PI / 2), 1.8 * size, alpha),
      (frame + i * 2) % 6 === 0 &&
        zig(
          kit,
          magnetPos.clone().add(vec3(0, -4.5 * size, 0)),
          vec3(magnetPos.x * 0.7 + centre.x * 0.3, 1, magnetPos.z * 0.7 + centre.z * 0.3),
          0.6,
          WHITE,
          ELECTRIC_COLORS[0],
          frame + i * 7,
          4,
          4,
          0.9 * alpha,
        ));
  }
  for (let i = 0; i < 4; i++) {
    const phase = (use.age * 0.045 + i / 4) % 1;
    drawRing(
      kit,
      vec3(centre.x, Math.max(1, base * (1 - phase) + 1), centre.z),
      Y_AXIS,
      orbit * (0.4 + 0.7 * phase),
      ELECTRIC_COLORS[1],
      ELECTRIC_COLORS[3],
      0.6 * alpha * Math.min(1, 5 * phase) * (1 - phase),
      {
        hot: 0.5,
        scroll: 1.5,
      },
    );
  }
}
/**
 * Autotomize (power's sig): while the move is live, every 4 frames up to frame 44 a steel chip breaks off a random side of the body,
 * tumbles out in an arc, lands flat and fades. From frame 18 eight grey speed lines whirl round the user at three heights.
 * user is not used.
 */
function drawAutotomize(use, kit, state) {
  const { c: centre, base: base, H: height, Rf: radius, a: alpha, fr: frame, s: size } = state,
    user = use.f;
  if (use.live && use.age % 4 === 1 && use.age < 44) {
    const angle = kit.rnd(use.seed, use.age) * TAU,
      start = vec3(
        centre.x + Math.cos(angle) * radius * 0.9,
        base + height * (0.4 + 0.5 * kit.rnd(use.seed, use.age + 9)),
        centre.z + Math.sin(angle) * radius * 0.9,
      ),
      driftX = Math.cos(angle) * 0.9,
      driftZ = Math.sin(angle) * 0.9,
      chipSeed = use.seed + use.age;
    kit.spawn(60, (progress, age) => {
      let chipY = start.y + 1.2 * age - 0.11 * age * age,
        landed = false;
      chipY < 2 && ((chipY = 2), (landed = true));
      const travel = Math.min(age, 22),
        point = vec3(start.x + driftX * travel, chipY, start.z + driftZ * travel),
        fade = progress > 0.75 ? (1 - progress) / 0.25 : 1;
      kit.rock(point, [8 * size, 2.2 * size, 6.5 * size], PLATE_COLORS[0], PLATE_COLORS[1], fade, {
        yaw: angle + (landed ? 0 : age * 0.3),
        pitch: landed ? 0 : age * 0.25,
        seed: (chipSeed % 9) * 0.1,
      });
    });
  }
  if (use.age > 18)
    for (let i = 0; i < 8; i++) {
      const angle = frame * 0.35 + i * 0.785,
        reach = radius * 1.4 + 4,
        lineY = base + 3 + (i % 3) * height * 0.22;
      kit.streak(
        vec3(centre.x + Math.cos(angle) * reach, lineY, centre.z + Math.sin(angle) * reach),
        vec3(-Math.sin(angle), 0, Math.cos(angle)),
        16,
        1.5,
        IRON_COLORS[1],
        IRON_COLORS[0],
        0.8 * alpha * Math.min(1, (use.age - 18) / 8),
      );
    }
}
// Double Team.
const AZURE_COLORS = [
  [90, 140, 255],
  [160, 200, 255],
  [230, 240, 255],
  [30, 60, 170],
];
/**
 * Double Team (power's sig): five blue afterimages (drawAfterimage) slide out from the user over 12 frames onto a slowly turning
 * circle, flickering, each with a yellow glint at head height, a ripple at its feet and a streak back towards the user every
 * other pair of frames.
 */
function drawDoubleTeam(use, kit, state) {
  const { c: centre, base: base, H: height, Rf: radius, a: alpha, fr: frame, s: size } = state,
    spread = easeOut(use.age / 12);
  for (let i = 0; i < 5; i++) {
    const angle = (i * TAU) / 5 + 0.5 + frame * 0.03,
      distance = (radius * 2.6 + 14) * spread,
      clonePos = vec3(centre.x + Math.cos(angle) * distance, base + height * 0.5, centre.z + Math.sin(angle) * distance),
      flicker = (frame + i * 3) % 8 < 5 ? 1 : 0.3;
    (drawAfterimage(kit, clonePos, radius, height, AZURE_COLORS, alpha * flicker, frame, i),
      kit.flare(clonePos.clone().add(vec3(0, height * 0.3, 0)), 4 * size, [255, 240, 140], AZURE_COLORS[1], 0.6 * alpha * flicker, i),
      kit.wave(vec3(clonePos.x, 0.8, clonePos.z), radius * 0.9, AZURE_COLORS[1], AZURE_COLORS[3], 0.35 * alpha * flicker, {
        hot: 0.4,
      }),
      (frame + i) % 4 < 2 &&
        kit.streak(
          centre.clone().lerp(clonePos, 0.5),
          clonePos.clone().sub(centre).normalize(),
          distance,
          1.6,
          AZURE_COLORS[2],
          AZURE_COLORS[0],
          0.6 * alpha,
        ));
  }
}
// Amnesia.
const PALE_BLUE_COLORS = [
  [110, 170, 255],
  [190, 220, 255],
  [240, 248, 255],
  [50, 90, 200],
];
/**
 * Amnesia (power's sig): six bubbles drift up from the head, spiralling out, and pop into rings; a pale blue question mark grows
 * over the head in 10 frames and bobs there, facing the camera (a hook of tubes over a dark outline, and a dot).
 */
function drawAmnesia(use, kit, state) {
  const { c: centre, base: base, H: height, Rf: radius, a: alpha, fr: frame, q: quat, s: size } = state,
    user = use.f,
    head = kit.head(user);
  for (let i = 0; i < 6; i++) {
    const offset = kit.rnd(use.seed, i),
      phase = (use.age * 0.012 * (0.8 + 0.4 * offset) + offset) % 1,
      angle = i * 1.05 + phase * 2,
      point = vec3(head.x + Math.cos(angle) * (6 + 22 * phase), head.y + 4 + 26 * phase, head.z + Math.sin(angle) * (6 + 22 * phase));
    phase < 0.9
      ? kit.part('bubble', point, (2.5 + 4 * phase) * size, PALE_BLUE_COLORS[2], PALE_BLUE_COLORS[0], alpha * Math.min(1, phase * 6), {
          add: true,
        })
      : kit.part('ring', point, (6 + 30 * (phase - 0.9)) * size, PALE_BLUE_COLORS[2], PALE_BLUE_COLORS[0], alpha * (1 - phase) * 8, {
          add: true,
        });
  }
  const markSize = Math.max(13, height * 0.3) * easeOut(use.age / 10),
    crown = kit.crown(user),
    markPos = vec3(crown.x, Math.max(crown.y, base + height * 0.85) + 10 + markSize * 1.5 + Math.sin(frame * 0.08) * 2, crown.z),
    right = vec3(1, 0, 0).applyQuaternion(quat),
    up = vec3(0, 1, 0).applyQuaternion(quat),
    back = vec3(0, 0, -1.5).applyQuaternion(quat);
  if (markSize > 2) {
    const points = [];
    for (let i = 0; i <= 8; i++) {
      const angle = Math.PI * (1 - (i / 8) * 1.45),
        hookRadius = markSize * 0.55;
      points.push(
        markPos
          .clone()
          .addScaledVector(right, Math.cos(angle) * hookRadius)
          .addScaledVector(up, markSize * 0.45 + Math.sin(angle) * hookRadius),
      );
    }
    points.push(markPos.clone().addScaledVector(up, -markSize * 0.35));
    for (let i = 0; i + 1 < points.length; i++)
      (kit.tube(
        points[i].clone().add(back),
        points[i + 1].clone().add(back),
        markSize * 0.17 + 0.8,
        darken(PALE_BLUE_COLORS[0], 0.5),
        PALE_BLUE_COLORS[3],
        0.9 * alpha,
        {
          add: false,
          hot: 0,
          scroll: 0,
          tileU: 0.4,
        },
      ),
        kit.tube(points[i], points[i + 1], markSize * 0.1 + 0.4, PALE_BLUE_COLORS[1], PALE_BLUE_COLORS[0], 0.95 * alpha, {
          hot: 0.3,
          scroll: 1,
          tileU: 0.4,
        }));
    const dotPos = markPos.clone().addScaledVector(up, -markSize * 0.85);
    (solidBall(kit, dotPos.clone().add(back), markSize * 0.19, null, darken(PALE_BLUE_COLORS[0], 0.5), PALE_BLUE_COLORS[3], alpha),
      kit.orb(dotPos, markSize * 0.13, PALE_BLUE_COLORS[1], PALE_BLUE_COLORS[0], 0.95 * alpha, {
        hot: 0.3,
      }),
      kit.bloom(markPos, markSize * 1.4, PALE_BLUE_COLORS[0], 0.12 * alpha));
  }
}
/**
 * The burst heal plays each time the user gains HP: a light shake, then for up to 34 frames a shell and a ground ripple spread out,
 * a camera-facing ring opens, the head and body flash, a column of light shoots up, a plus sign rises over the head and lime motes
 * spiral up and out. opts.pulseC sets its colours (green by default).
 */
function healBurst(use, kit, opts) {
  const user = use.f,
    scale = userSizeOf(kit, user),
    quat = cameraQuat(kit, kit.body(user)),
    palette = opts.pulseC || GREEN_COLORS,
    radius = user.radius || 12;
  (shake(kit, 0.14),
    kit.spawn(16, (progress) => {
      const { c: centre } = fighterPoints(kit, user);
      kit.shell(centre, radius * 1.5 + 30 * easeOut(progress) * scale, palette[0], palette[3], 0.12 * (1 - progress) ** 1.5, {
        erode: 0.45 + 0.45 * progress,
        scroll: 1.2,
        hot: 0,
      });
    }),
    kit.spawn(22, (progress) => {
      const { g: ground } = fighterPoints(kit, user),
        waveRadius = 8 + 46 * easeOut(progress) * scale;
      (kit.wave(ground, waveRadius, palette[1], palette[0], 0.75 * (1 - progress) ** 1.3, {
        erode: progress * 0.5,
      }),
        kit.hoop?.(
          ground,
          null,
          waveRadius * 1.05,
          2.2 * scale * (1 - 0.5 * progress),
          darken(palette[0], 0.4),
          darken(palette[3], 0.6),
          0.55 * (1 - progress) ** 1.4,
          {
            add: false,
            hot: 0,
            scroll: 0,
          },
        ));
    }),
    kit.spawn(14, (progress) => {
      const { c: centre } = fighterPoints(kit, user);
      kit.hoop?.(
        centre,
        kit.toCam(centre),
        radius + 34 * scale * easeOut(progress),
        2.4 * scale * (1 - 0.6 * progress),
        palette[1],
        palette[0],
        0.8 * (1 - progress) ** 1.3,
        {
          hot: 0.5,
          scroll: 2,
        },
      );
    }),
    kit.spawn(10, (progress) => {
      const crown = kit.crown(user);
      (kit.flare(
        crown,
        16 * scale * (0.6 + 0.6 * easeOut(progress)),
        palette[2] || palette[1],
        palette[1],
        0.6 * (1 - progress * progress),
        0.3,
      ),
        kit.bloom(crown, 14 * scale, palette[0], 0.2 * (1 - progress)));
    }),
    kit.spawn(9, (progress) => {
      const { c: centre } = fighterPoints(kit, user);
      (kit.bloom(centre, 22 * scale, palette[0], 0.07 * (1 - progress)), kit.light(centre, palette[1], 1 - progress, 110));
    }),
    kit.spawn(22, (progress) => {
      const { g: ground, H: height } = fighterPoints(kit, user),
        length = height * 2.2 * easeOut(progress * 1.5);
      kit.tube(
        ground,
        vec3(ground.x, ground.y + length, ground.z),
        radius * 1.5 * (1 - 0.4 * progress),
        palette[0],
        palette[3],
        0.1 * (1 - progress) ** 1.2,
        {
          scroll: 4,
          head: 1,
          tail: -0.3,
          erode: 0.35 + 0.5 * progress,
          hot: 0.1,
        },
      );
    }),
    kit.spawn(34, (progress) => {
      const crown = kit.crown(user),
        plusPos = vec3(crown.x, Math.max(crown.y, feetY(user) + kit.H(user) * 0.85) + 8, crown.z)
          .clone()
          .add(vec3(0, 6 + 10 * easeOut(progress), 0)),
        plusSize = 7.5 * scale * (0.6 + 0.4 * easeOut(progress * 3)),
        fade = progress < 0.6 ? 1 : 1 - (progress - 0.6) / 0.4,
        towardCam = kit.toCam(plusPos);
      (drawCross(
        kit,
        plusPos.clone().addScaledVector(towardCam, -1.5),
        quat,
        plusSize * 1.12,
        darken(palette[0], 0.55),
        darken(palette[3], 0.7),
        fade,
        false,
      ),
        drawCross(kit, plusPos, quat, plusSize, mixColor(palette[0], palette[1], 0.5), palette[0], fade));
    }),
    kit.spawn(34, (progress, age, seed) => {
      const { c: centre, H: height } = fighterPoints(kit, user);
      for (let i = 0; i < 14; i++) {
        const angle = i * 0.449 + kit.rnd(seed, i) + age * 0.04,
          reach = radius * (0.8 + 1.4 * easeOut(progress)),
          dotY = centre.y - height * 0.3 + height * 1.3 * progress * (0.5 + 0.5 * kit.rnd(seed, i + 9));
        kit.part(
          i % 3 ? 'dot' : 'glint',
          vec3(centre.x + Math.cos(angle) * reach, dotY, centre.z + Math.sin(angle) * reach),
          (i % 3 ? 1.6 : 3.4) * scale,
          LIME_COLORS[0],
          LIME_COLORS[1],
          1 - progress,
          {
            add: true,
            rot: age * 0.1,
          },
        );
      }
    }));
}
/**
 * Builds a healing def. opts: colors (state.C; green by default), pulseC (healBurst's and the rim glow's colours), shaft (false for
 * no light shaft or halo), shaftC (the shaft's colours; amber by default), ring (the ground ring's [colorA, colorB]) and
 * sig(use, kit, state) (the move's own look, drawn every frame).
 * While the move runs, a faint shaft of light falls on the user with motes streaking down it, a halo sinks onto its head in 20
 * frames and sheds sparkles, lime motes rise round the body, two small plus signs float up beside it and a ground ring glows under
 * it; until the first burst, motes also stream in (drawInflow). Each time the user's HP rises (or the battle's heal count goes up
 * while the move is live or up to 6 frames after it ends) healBurst plays, at most once per 10 frames, and the ring, rim and head
 * flare glow brighter for 50 frames. After the end the shaft and halo fade over 16 frames; the rest fades from 30 to 86 frames after
 * the last burst, or over 18 frames if there was none. Nothing is drawn after the end if the user is hidden or fainted. The 2D
 * move's lights and particles are hidden.
 * state (for sig): c, base, H (fighterPoints), Rf (the user's radius), a (alpha), g (ground point), fr (frame), C (palette), dir
 * (aim), q (cameraQuat at the body), R (ground ring radius), s (userSizeOf), grow (0–1 over 30 frames), seed, since (frames since
 * the last burst, or -1) and glow (1 at a burst, down to 0 over 50 frames).
 */
const heal = (opts = {}) => ({
    hideLights: () => true,
    hideParticles: () => true,
    frame(use, kit) {
      const data = use.data,
        user = use.f,
        frame = kit.frame,
        palette = opts.colors || GREEN_COLORS,
        heals = kit.b?.heals || 0;
      (data.hp == null && ((data.hp = user.hp), (data.nh = heals)),
        (user.hp > data.hp + 0.5 || ((use.live || frame - use.ended < 6) && heals > data.nh)) &&
          frame - (data.pulse ?? -99) > 10 &&
          ((data.pulse = frame), healBurst(use, kit, opts)),
        (data.hp = user.hp),
        (data.nh = heals));
      const since = data.pulse != null ? frame - data.pulse : -1,
        fade = use.live ? 0 : data.pulse != null ? clamp01((since - 30) / 56) : endProgress(use, kit, 18),
        shaftFade = use.live ? 1 : 1 - clamp01(endProgress(use, kit, 16));
      if (fade >= 1 || fade < 0 || (!use.live && (user.hidden || user.fainted))) return;
      const { c: centre, base: base, H: height } = fighterPoints(kit, user),
        radius = user.radius || 12,
        alpha = Math.min(1, use.age / 8) * (1 - fade),
        ground = vec3(centre.x, base + 0.7, centre.z),
        dir = aim(kit, use),
        size = userSizeOf(kit, user),
        ringRadius = radius * 1.4 + 6,
        glow = since >= 0 ? Math.max(0, 1 - since / 50) : 0,
        state = {
          c: centre,
          base: base,
          H: height,
          Rf: radius,
          a: alpha,
          g: ground,
          fr: frame,
          C: palette,
          dir: dir,
          q: cameraQuat(kit, centre),
          R: ringRadius,
          s: size,
          grow: Math.min(1, use.age / 30),
          seed: use.seed,
          since: since,
          glow: glow,
        },
        shaftColors = opts.shaftC || AMBER_COLORS;
      if (opts.shaft !== false) {
        const shaftHeight = height * 2.6 + 80,
          shaftTop = vec3(centre.x, base + shaftHeight, centre.z),
          shaftAlpha = Math.min(1, use.age / 12) * shaftFade;
        kit.cone(ground, null, ringRadius * 1.25, shaftHeight, shaftColors[0], darken(shaftColors[0], 0.3), 0.05 * alpha * shaftAlpha, {
          scroll: -1.2,
          erode: 0.62,
          hot: 0,
          tileU: 1.5,
        });
        const crownTop = kit.crown(user).add(vec3(0, 3, 0));
        (kit.tube(shaftTop, crownTop, ringRadius * 0.5, shaftColors[0], darken(shaftColors[0], 0.25), 0.08 * alpha * shaftAlpha, {
          scroll: -3,
          erode: 0.45,
          hot: 0,
          tileU: 2,
        }),
          kit.tube(shaftTop, crownTop, ringRadius * 0.14, shaftColors[1], shaftColors[0], 0.12 * alpha * shaftAlpha, {
            scroll: -5,
            erode: 0.25,
            hot: 0.05,
            tileU: 3,
          }),
          kit.bloom(shaftTop, 30, shaftColors[0], 0.2 * alpha * shaftAlpha),
          kit.flare(shaftTop, 18 * size, shaftColors[1], shaftColors[0], 0.45 * alpha * shaftAlpha, frame * 0.01));
        for (let i = 0; i < 8; i++) {
          const rand = kit.rnd(use.seed, i + 70),
            fallY = shaftHeight - ((use.age * (2.2 + 1.4 * rand) + rand * shaftHeight) % shaftHeight),
            angle = i * 0.785 + rand,
            reach = ringRadius * 0.7 * kit.rnd(use.seed, i + 90);
          kit.streak(
            vec3(centre.x + Math.cos(angle) * reach, base + fallY, centre.z + Math.sin(angle) * reach),
            DOWN,
            16 * size,
            1.4 * size,
            shaftColors[1],
            shaftColors[0],
            0.6 * alpha * shaftAlpha * Math.min(1, fallY / 10),
          );
        }
        (kit.pool(ground, ringRadius * 1.1, shaftColors[0], shaftColors[0], 0.14 * alpha * shaftAlpha, {
          add: true,
          erode: 0.5,
          scroll: 0.4,
          hot: 0.1,
        }),
          kit.glowPool?.(ground, ringRadius * 1.8, shaftColors[0], 0.2 * alpha),
          kit.light(vec3(centre.x, base + height + 26, centre.z), shaftColors[1], 0.45 * alpha * shaftAlpha, 110));
      }
      if (opts.shaft !== false) {
        const crown = kit.crown(user),
          descend = easeOut(use.age / 20) * shaftFade,
          haloRadius = Math.max(7, radius * 0.55);
        (drawRing(
          kit,
          vec3(crown.x, crown.y + 3 + 24 * (1 - descend), crown.z),
          Y_AXIS,
          haloRadius * (1.5 - 0.5 * descend),
          shaftColors[1],
          shaftColors[0],
          0.85 * alpha * Math.max(0.25, descend),
          {
            w: 1.7 * size,
            hot: 0.45,
            scroll: 1.2,
          },
        ),
          kit.flare(
            crown.clone().add(vec3(0, 2, 0)),
            (6 + 8 * glow) * size,
            shaftColors[1],
            shaftColors[0],
            (0.35 + 0.3 * glow) * alpha * descend,
            frame * 0.01,
          ),
          kit.bloom(crown, 12 * size, shaftColors[0], 0.16 * alpha * descend));
        for (let i = 0; i < 7; i++) {
          const phase = (use.age * 0.028 + i / 7) % 1,
            angle = i * 0.9 + use.seed + phase * 1.5,
            reach = radius * (0.35 + 0.8 * phase),
            point = vec3(
              crown.x + Math.cos(angle) * reach,
              crown.y + 2 - (crown.y - base) * phase * 0.95,
              crown.z + Math.sin(angle) * reach,
            );
          kit.part('dot', point, 1.7 * size, shaftColors[1], LIME_COLORS[1], 0.85 * alpha * descend * Math.sin(phase * Math.PI), {
            add: true,
          });
        }
      }
      use.live &&
        data.pulse == null &&
        drawInflow(kit, state, [LIME_COLORS[0], LIME_COLORS[1]], alpha * Math.min(1, use.age / 12), kit.lite ? 6 : 10);
      for (let i = 0; i < 12; i++) {
        const rand = kit.rnd(use.seed, i),
          span = height * 1.4,
          rise = (use.age * (0.7 + 0.6 * rand) + rand * span) % span,
          angle = i * 0.524 + use.age * 0.03,
          reach = radius * (0.6 + 0.8 * kit.rnd(use.seed, i + 30));
        kit.part(
          'dot',
          vec3(centre.x + Math.cos(angle) * reach, base + rise, centre.z + Math.sin(angle) * reach),
          (1.3 + 0.8 * rand) * size,
          i % 3 ? LIME_COLORS[0] : shaftColors[1],
          LIME_COLORS[1],
          alpha * Math.min(1, 3 * (1 - rise / span)) * Math.min(1, rise / 6),
          {
            add: true,
          },
        );
      }
      for (let i = 0; i < 2; i++) {
        const phase = (use.age * 0.022 + i / 2) % 1,
          angle = i * 2.6 + 0.7;
        drawCross(
          kit,
          vec3(centre.x + Math.cos(angle) * radius * 1.1, base + height * (0.2 + 0.9 * phase), centre.z + Math.sin(angle) * radius * 1.1),
          state.q,
          3.6 * size,
          mixColor(GREEN_COLORS[0], GREEN_COLORS[1], 0.5),
          GREEN_COLORS[0],
          alpha * Math.min(1, phase * 5) * (1 - phase),
        );
      }
      (kit.rim?.(user, opts.pulseC || GREEN_COLORS, (0.07 * state.grow + 0.2 * glow) * alpha, {
        light: false,
        scroll: 1.2,
      }),
        drawGroundRing(
          kit,
          vec3(centre.x, 0.7, centre.z),
          ringRadius * (1 + 0.12 * glow),
          (opts.ring || GREEN_COLORS)[1],
          (opts.ring || GREEN_COLORS)[0],
          alpha,
          frame,
        ),
        opts.sig && opts.sig(use, kit, state));
    },
  }),
  SUN_COLORS = [
    [255, 196, 60],
    [255, 230, 130],
    [255, 250, 220],
    [230, 130, 20],
  ];
/**
 * Draws a small sun at pos: a glowing ball in a shell and a camera-facing ring, a pulsing flare, and eight flickering rays in the
 * quat's x–y plane that turn slowly. Also lights the scene.
 */
function drawSun(kit, pos, radius, frame, alpha, quat) {
  (kit.orb(pos, radius, SUN_COLORS[1], SUN_COLORS[0], 0.95 * alpha, {
    scroll: 1,
    hot: 0.35,
  }),
    kit.shell(pos, radius * 1.15, SUN_COLORS[0], SUN_COLORS[3], 0.75 * alpha, {
      scroll: 1.4,
      erode: 0.1,
      hot: 0,
    }),
    kit.hoop?.(pos, kit.toCam(pos), radius * 1.32, radius * 0.12, SUN_COLORS[1], SUN_COLORS[3], 0.8 * alpha, {
      hot: 0.3,
      scroll: 1,
    }),
    kit.bloom(pos, radius * 3, SUN_COLORS[0], 0.2 * alpha),
    kit.flare(pos, radius * 1.9 * (1 + 0.08 * Math.sin(frame * 0.4)), SUN_COLORS[1], SUN_COLORS[0], 0.36 * alpha, frame * 0.01));
  const right = vec3(1, 0, 0).applyQuaternion(quat),
    up = vec3(0, 1, 0).applyQuaternion(quat);
  for (let i = 0; i < 8; i++) {
    const angle = i * 0.785 + frame * 0.015,
      dir = right.clone().multiplyScalar(Math.cos(angle)).addScaledVector(up, Math.sin(angle));
    kit.cone(
      pos.clone().addScaledVector(dir, radius * 1.25),
      dir,
      radius * 0.32,
      radius * (0.9 + 0.35 * Math.sin(frame * 0.2 + i * 2.4)),
      SUN_COLORS[1],
      SUN_COLORS[0],
      0.8 * alpha,
      {
        hot: 0.5,
        scroll: 2,
      },
    );
  }
  kit.light(pos, SUN_COLORS[1], 0.8 * alpha, 140);
}
/** Morning Sun (heal's sig): a sun (drawSun) rises over the head in 18 frames, growing, and swells after each heal burst. */
function drawMorningSun(use, kit, state) {
  const { c: centre, base: base, H: height, a: alpha, fr: frame, q: quat, s: size, glow: glow } = state,
    rise = easeOut(use.age / 18),
    sunPos = vec3(centre.x, base + height + 16 + 14 * rise, centre.z);
  (drawSun(kit, sunPos, 10 * size * (0.5 + 0.5 * rise) * (1 + 0.25 * glow), frame, alpha, quat),
    kit.glowPool?.(state.g, state.R * 2.2, SUN_COLORS[0], 0.18 * alpha));
}
/**
 * Synthesis (heal's sig): a bright flare hangs high over the head while ten leaves circle the user, drifting up, over a green glow.
 * quat is not used.
 */
function drawSynthesis(use, kit, state) {
  const { c: centre, base: base, H: height, Rf: radius, a: alpha, fr: frame, q: quat, s: size } = state;
  (kit.bloom(vec3(centre.x, base + height + 40, centre.z), 30, SUN_COLORS[0], 0.18 * alpha),
    kit.flare(vec3(centre.x, base + height + 40, centre.z), 14 * size, WHITE, SUN_COLORS[1], 0.4 * alpha, frame * 0.01));
  for (let i = 0; i < 10; i++) {
    const angle = frame * 0.05 + i * 0.628,
      leafY = base + height * (0.15 + 0.85 * ((i * 0.37 + frame * 0.008) % 1)),
      reach = radius * 1.5 + 6 + 4 * Math.sin(i),
      point = vec3(centre.x + Math.cos(angle) * reach, leafY, centre.z + Math.sin(angle) * reach);
    kit.part('leaf', point, 5 * size, [176, 240, 110], [40, 130, 40], 0.95 * alpha, {
      add: false,
      rot: angle * 2 + frame * 0.1,
    });
  }
  (kit.bloom(centre, radius * 1.6, [110, 220, 80], 0.1 * alpha), kit.glowPool?.(state.g, state.R * 2, [120, 230, 90], 0.2 * alpha));
}
// Moonlight.
const MOON_COLORS = [
    [255, 236, 170],
    [255, 248, 214],
    [255, 255, 240],
    [214, 160, 220],
  ],
  FAIRY_COLORS = paletteOf('fairy');
/**
 * Moonlight (heal's sig): a pale crescent moon facing the camera rises over the head in 18 frames (a dark pink outline, the moon
 * and a faint wider halo), with six stars twinkling round it. The moon swells after each heal burst.
 */
function drawMoonlight(use, kit, state) {
  const { c: centre, base: base, H: height, a: alpha, fr: frame, q: quat, s: size, glow: glow } = state,
    rise = easeOut(use.age / 18),
    moonPos = vec3(centre.x, base + height + 22 + 18 * rise, centre.z),
    moonSize = 15 * size * (1 + 0.2 * glow);
  (kit.slash(
    moonPos.clone().addScaledVector(kit.toCam(moonPos), -2),
    roll(quat, Math.PI + 0.35),
    moonSize * 1.06,
    darken(FAIRY_COLORS[0], 0.5),
    FAIRY_COLORS[3],
    0.85 * alpha,
    {
      add: false,
      head: 1.2,
      tail: -0.3,
      hot: 0,
      scroll: 0,
      width: 0.42,
    },
  ),
    kit.slash(moonPos, roll(quat, Math.PI + 0.35), moonSize, MOON_COLORS[1], MOON_COLORS[3], 0.95 * alpha, {
      head: 1.2,
      tail: -0.3,
      hot: 0.6,
      scroll: 0.3,
      flat: 1,
    }),
    kit.slash(moonPos, roll(quat, Math.PI + 0.35), moonSize * 1.15, MOON_COLORS[0], FAIRY_COLORS[0], 0.4 * alpha, {
      head: 1.2,
      tail: -0.3,
      hot: 0,
      scroll: 0.6,
      erode: 0.3,
    }),
    kit.bloom(moonPos, moonSize * 2.6, FAIRY_COLORS[0], 0.2 * alpha),
    kit.light(moonPos, MOON_COLORS[1], 0.6 * alpha, 130));
  for (let i = 0; i < 6; i++) {
    const angle = i * 1.047 + frame * 0.02,
      reach = moonSize * 2.2,
      twinkle = 0.5 + 0.5 * Math.sin(frame * 0.3 + i * 2.1);
    kit.part(
      'star',
      moonPos.clone().add(vec3(Math.cos(angle) * reach, Math.sin(angle) * reach * 0.6, Math.sin(angle * 1.3) * 5)),
      2.2 * size * twinkle,
      MOON_COLORS[2],
      FAIRY_COLORS[1],
      alpha * twinkle,
      {
        add: true,
        rot: i,
      },
    );
  }
}
/**
 * Recover (heal's sig): two strands of green motes spiral up round the body, and while the move is live ten green streaks fly in
 * to the body from all sides.
 */
function drawRecover(use, kit, state) {
  const { c: centre, a: alpha, s: size, Rf: radius, fr: frame, base: base, H: height } = state;
  for (let strand = 0; strand < 2; strand++)
    for (let i = 0; i < 9; i++) {
      const phase = (use.age * 0.012 + i / 9) % 1,
        angle = phase * TAU * 1.6 + strand * Math.PI + frame * 0.05,
        point = vec3(centre.x + Math.cos(angle) * radius * 1.2, base + 2 + phase * height * 1.3, centre.z + Math.sin(angle) * radius * 1.2);
      kit.part('dot', point, 2 * size, GREEN_COLORS[2], GREEN_COLORS[0], alpha * Math.min(1, phase * 6) * (1 - phase), {
        add: true,
      });
    }
  if (!use.live) return;
  const inflow = Math.min(1, use.age / 16) * alpha;
  for (let i = 0; i < 10; i++) {
    const phase = (frame * 0.05 + i / 10) % 1,
      angle = i * 2.4 + use.seed,
      distance = (radius * 2.4 + 16) * (1 - phase),
      dir = vec3(Math.cos(angle), Math.sin(angle * 1.7) * 0.6, Math.sin(angle)).normalize();
    kit.streak(
      centre.clone().addScaledVector(dir, distance),
      dir.clone().negate(),
      8 + 6 * phase,
      1.5,
      GREEN_COLORS[2],
      GREEN_COLORS[0],
      0.85 * inflow * phase,
    );
  }
  kit.bloom(centre, 12 * size, GREEN_COLORS[0], 0.08 * inflow);
}
// Roost.
const FEATHER_COLORS = [
    [236, 242, 255],
    [130, 160, 220],
  ],
  ROOST_WING_COLORS = [
    [80, 140, 250],
    [22, 46, 140],
    [180, 214, 255],
  ];
/**
 * Roost (heal's sig): twelve white feathers drift down round the user, and two shimmering blue wings (drawWing) spread from its back.
 * When the model has wing points (wingPoints) each wing reaches out through one of them; otherwise they stick out to the sides and
 * fold up and back over 24 frames. Their feathers shorten a little over those frames either way.
 */
function drawRoost(use, kit, state) {
  const { c: centre, base: base, H: height, Rf: radius, a: alpha, fr: frame, s: size } = state,
    fallHeight = height * 1.6 + 12,
    featherShape = 'feather';
  for (let i = 0; i < 12; i++) {
    const pace = kit.rnd(use.seed, i + 60),
      offset = kit.rnd(use.seed, i + 80),
      featherY = fallHeight - ((use.age * (0.6 + 0.4 * pace) + offset * fallHeight) % fallHeight),
      sway = Math.sin(use.age * 0.12 + i * 1.9),
      angle = i * 0.52 + pace,
      reach = radius * (0.7 + 1 * offset);
    kit.part(
      featherShape,
      vec3(centre.x + Math.cos(angle) * reach + sway * 5, base + featherY, centre.z + Math.sin(angle) * reach),
      6 * size,
      FEATHER_COLORS[0],
      FEATHER_COLORS[1],
      alpha * Math.min(1, featherY / 8),
      {
        add: false,
        w: 6 * size,
        h: 15 * size,
        rot: sway * 0.8 + 0.3,
      },
    );
  }
  const spread = easeOut(use.age / 24),
    side = perp(state.dir),
    root = centre
      .clone()
      .addScaledVector(state.dir, -radius * 0.35)
      .add(vec3(0, height * 0.12, 0)),
    span = Math.max(22, height * 0.8),
    wings = wingPoints(kit, use.f);
  for (const sideSign of [-1, 1]) {
    let wingTip, wingRoot;
    if (wings) {
      const anchor = sideSign < 0 ? wings[0] : wings[1];
      wingRoot = root.clone().lerp(anchor, 0.12);
      const toAnchor = anchor.clone().sub(wingRoot),
        anchorDistance = toAnchor.length();
      wingTip = wingRoot
        .clone()
        .addScaledVector(toAnchor.multiplyScalar(1 / Math.max(0.001, anchorDistance)), Math.max(span * 0.75, anchorDistance * 1.4));
    } else
      ((wingRoot = root.clone().addScaledVector(side, sideSign * radius * 0.3)),
        (wingTip = wingRoot
          .clone()
          .addScaledVector(side, sideSign * span * (1 - 0.35 * spread))
          .add(vec3(0, span * (0.35 + 0.25 * spread), 0))
          .addScaledVector(state.dir, -span * 0.25 * spread)));
    drawWing(kit, wingRoot, wingTip, state.dir, size, ROOST_WING_COLORS, alpha * (0.75 + 0.25 * Math.sin(use.age * 0.2)), 1 - 0.3 * spread);
  }
  kit.bloom(root, span * 0.5, ROOST_WING_COLORS[2], 0.08 * alpha);
}
/**
 * Draws a feathered wing along root → tip: a glowing bone with a flare at the tip, and 7 feathers (5 on lite) hanging down and back
 * from dir, longer towards the tip. colors: [main, dark, light]; spread scales the feather length. Skipped when the wing is
 * shorter than 3 or nearly transparent.
 */
function drawWing(kit, root, tip, dir, size, colors, alpha, spread = 1) {
  const span = tip.clone().sub(root),
    length = span.length();
  if (length < 3 || alpha <= 0.02) return;
  const along = span.clone().multiplyScalar(1 / length),
    droop = dir
      .clone()
      .multiplyScalar(-0.75)
      .add(vec3(0, -0.65, 0));
  droop.addScaledVector(along, -droop.dot(along)).normalize();
  const face = new THREE.Vector3().crossVectors(along, droop).normalize(),
    feathers = kit.lite ? 5 : 7;
  for (let i = 0; i < feathers; i++) {
    const share = 0.2 + (0.8 * i) / (feathers - 1),
      featherRoot = root.clone().addScaledVector(along, length * share),
      featherLength = length * (0.4 + 0.55 * share) * spread,
      featherDir = droop
        .clone()
        .addScaledVector(along, 0.15 + 0.85 * share * share)
        .normalize(),
      featherTip = featherRoot.clone().addScaledVector(featherDir, featherLength);
    (kit.blade(
      featherRoot.clone().addScaledVector(face, -0.8),
      featherTip.clone().addScaledVector(face, -0.8),
      featherLength * 0.36,
      darken(colors[0], 0.45),
      colors[1],
      0.9 * alpha,
      {
        add: false,
        face: face,
        hot: 0,
        scroll: 0,
      },
    ),
      kit.blade(featherRoot, featherRoot.clone().lerp(featherTip, 0.94), featherLength * 0.2, colors[2], colors[0], 0.55 * alpha, {
        face: face,
        hot: 0.25,
        scroll: 1.2,
      }));
  }
  (kit.tube(root, tip, 1.7 * size, colors[2], colors[0], 0.85 * alpha, {
    hot: 0.4,
    scroll: 2,
    tileU: 0.6,
  }),
    kit.flare(tip, 5 * size, WHITE, colors[2], 0.5 * alpha, 0.2));
}
// Not used.
const LILAC_COLORS = [
  [170, 190, 255],
  [214, 226, 255],
];
/** Rest (heal's sig): Zs drift up from the sleeping user (sleepZs). */
function drawRest(use, kit, state) {
  const { a: alpha, q: quat } = state;
  sleepZs(kit, use.f, quat, use.age, alpha);
}
/** Slack Off (heal's sig): slower, fainter Zs (sleepZs) and six puffs of dust round the user's feet. */
function drawSlackOff(use, kit, state) {
  const { c: centre, base: base, Rf: radius, a: alpha, q: quat, s: size, fr: frame } = state;
  sleepZs(kit, use.f, quat, use.age * 0.7, alpha * 0.8);
  for (let i = 0; i < 6; i++) {
    const angle = i * 1.047 + frame * 0.01;
    kit.puff(
      vec3(centre.x + Math.cos(angle) * radius * 0.9, base + 2.5, centre.z + Math.sin(angle) * radius * 0.9),
      7 * size,
      [250, 240, 250],
      [200, 180, 210],
      0.6 * alpha,
      0.15,
      i,
    );
  }
}
// Floral Healing.
const BLOSSOM_COLORS = [
  [255, 150, 200],
  [255, 214, 236],
  [255, 246, 250],
  [200, 70, 140],
];
/**
 * Floral Healing (heal's sig): a pink flower opens flat on the ground under the user in 18 frames (eight big petals, six small
 * ones and a yellow centre), and eight petals float up round the body.
 */
function drawFloralHealing(use, kit, state) {
  const { c: centre, base: base, H: height, Rf: radius, a: alpha, fr: frame, s: size } = state,
    open = easeOut(use.age / 18),
    flowerPos = vec3(centre.x, base + 1.2, centre.z),
    petalLength = (radius * 2.2 + 18) * open;
  for (let i = 0; i < 8; i++) {
    const angle = i * 0.785 + frame * 0.005,
      tip = vec3(flowerPos.x + Math.cos(angle) * petalLength, flowerPos.y + 1.5 * open, flowerPos.z + Math.sin(angle) * petalLength);
    kit.blade(flowerPos, tip, petalLength * 0.5, BLOSSOM_COLORS[1], BLOSSOM_COLORS[0], 0.75 * alpha, {
      face: Y_AXIS,
      hot: 0.3,
      scroll: 0.3,
    });
  }
  for (let i = 0; i < 6; i++) {
    const angle = i * 1.047 + 0.4,
      tip = vec3(flowerPos.x + Math.cos(angle) * petalLength * 0.6, flowerPos.y + 2, flowerPos.z + Math.sin(angle) * petalLength * 0.6);
    kit.blade(flowerPos, tip, petalLength * 0.32, BLOSSOM_COLORS[2], BLOSSOM_COLORS[1], 0.6 * alpha, {
      face: Y_AXIS,
      hot: 0.5,
      scroll: 0.3,
    });
  }
  kit.orb(vec3(flowerPos.x, flowerPos.y + 2, flowerPos.z), 4 * size * open, [255, 236, 120], [255, 180, 60], 0.8 * alpha, {
    hot: 0.5,
  });
  for (let i = 0; i < 8; i++) {
    const rand = kit.rnd(use.seed, i),
      rise = (use.age * (0.8 + rand) + rand * height * 1.4) % (height * 1.4),
      angle = i * 0.785 + use.age * 0.04;
    kit.part(
      'petal',
      vec3(centre.x + Math.cos(angle) * radius * 1.3, base + rise, centre.z + Math.sin(angle) * radius * 1.3),
      3.2 * size,
      BLOSSOM_COLORS[1],
      BLOSSOM_COLORS[0],
      alpha * (1 - rise / (height * 1.4)),
      {
        add: false,
        rot: frame * 0.08 + i,
      },
    );
  }
}
// Ingrain.
const ROOT_COLORS = [
  [150, 106, 60],
  [64, 40, 20],
];
/**
 * Ingrain (heal's sig): six roots grow out along the ground from under the user in 24 frames, each in four bending segments with a
 * green glow along the first two and a leaf at the tip, and a lime mote keeps running in towards the user along each root's line.
 * From frame 10 motes also climb from the feet to the chest, where a green flare glows; the user gets a green rim glow and a glow
 * pool. base is not used.
 */
function drawIngrain(use, kit, state) {
  (kit.glowPool?.(state.g, state.R * 2.2, [90, 210, 70], 0.2 * state.a),
    kit.rim?.(use.f, GREEN_COLORS, 0.16 * state.a * state.grow, {
      light: false,
    }));
  {
    const chest = kit.chest(use.f),
      feet = kit.feet(use.f),
      flow = state.a * clamp01((use.age - 10) / 14);
    if (flow > 0.02) {
      for (let i = 0; i < 8; i++) {
        const phase = (use.age * 0.035 + i / 8) % 1,
          angle = i * 0.785 + phase * 2.2,
          reach = (use.f.radius || 12) * 0.7 * (1 - 0.7 * phase),
          point = vec3(
            feet.x + (chest.x - feet.x) * phase + Math.cos(angle) * reach,
            feet.y + 2 + (chest.y - feet.y - 2) * phase,
            feet.z + (chest.z - feet.z) * phase + Math.sin(angle) * reach,
          );
        kit.part('dot', point, 2 * state.s, LIME_COLORS[0], LIME_COLORS[1], flow * Math.min(1, (1 - phase) * 4) * Math.min(1, phase * 5), {
          add: true,
        });
      }
      (kit.flare(chest, (6 + 2 * Math.sin(state.fr * 0.2)) * state.s, LIME_COLORS[0], GREEN_COLORS[0], 0.45 * flow, state.fr * 0.02),
        kit.bloom(chest, 10 * state.s, GREEN_COLORS[0], 0.18 * flow));
    }
  }
  const { c: centre, base: base, Rf: radius, a: alpha, fr: frame, s: size } = state,
    ground = vec3(centre.x, 0, centre.z),
    grow = easeOut(use.age / 24),
    roots = 6;
  for (let i = 0; i < roots; i++) {
    const angle = (i * TAU) / roots + kit.rnd(use.seed, i) * 0.5;
    let joint = vec3(ground.x + Math.cos(angle) * radius * 0.5, 1.2, ground.z + Math.sin(angle) * radius * 0.5),
      heading = angle;
    const segments = 4,
      grown = grow * segments;
    for (let j = 0; j < segments && j < grown; j++) {
      const segmentGrow = Math.min(1, grown - j);
      heading += kit.srnd(use.seed, i * 10 + j) * 0.6;
      const segmentLength = (18 + 7 * kit.rnd(use.seed, i * 10 + j + 5)) * segmentGrow * size,
        next = vec3(
          joint.x + Math.cos(heading) * segmentLength,
          1 + 1.4 * Math.abs(Math.sin(j * 1.3 + i)),
          joint.z + Math.sin(heading) * segmentLength,
        );
      (solidTube(kit, joint, next, (4.6 - j * 0.8) * size, ROOT_COLORS[0], ROOT_COLORS[1], alpha),
        j < 2 &&
          kit.crack(
            joint.clone().setY(joint.y + 2.4 * size),
            next.clone().setY(next.y + 2.4 * size),
            1.4 * size,
            LIME_COLORS[0],
            [60, 180, 60],
            0.8 * alpha,
            {
              add: true,
              hot: 0.4,
              scroll: -2,
              erode: 0,
            },
          ),
        (joint = next));
    }
    grown >= segments &&
      kit.part('leaf', joint.clone().setY(4 * size), 5 * size, [150, 230, 90], [40, 120, 40], alpha, {
        add: false,
        rot: angle + Math.sin(frame * 0.05 + i) * 0.3,
      });
    const phase = (frame * 0.03 + i / roots) % 1,
      reach = (radius * 0.5 + grown * 20 * size) * (1 - phase);
    kit.part(
      'dot',
      vec3(ground.x + Math.cos(angle) * reach, 3, ground.z + Math.sin(angle) * reach),
      2.2 * size,
      LIME_COLORS[0],
      LIME_COLORS[1],
      alpha * (0.4 + 0.6 * phase),
      {
        add: true,
      },
    );
  }
}
/**
 * The size of a protective dome round a fighter, scaled by grow (0–1): g is its centre (the body, a little towards dir), R its
 * radius and Hh its half height.
 */
function domeShape(kit, fighter, grow, dir) {
  const radius = fighter.radius || 12,
    height = kit.H(fighter),
    centre = kit.body(fighter).addScaledVector(dir, radius * 0.18),
    domeRadius = (radius * 1.6 + 9) * grow,
    domeHalfHeight = (height * 0.64 + 9) * grow;
  return {
    g: centre,
    R: domeRadius,
    Hh: domeHalfHeight,
  };
}
// [elevation in radians, cell count] for each row of cell rings on the dome.
const DOME_BANDS = [
    [-0.55, 6],
    [-0.05, 8],
    [0.5, 7],
    [1.05, 4],
  ],
  /**
   * Builds a protect-style dome def. opts: colors or type (the palette), extra(use, kit, info) (drawn every frame), onBlock(use,
   * kit, hit, palette, point, normal) (called for each blocked hit) and noRim (no glow ring where the dome meets the ground).
   * While the move is live a see-through dome (domeShape) grows round the user in 7 frames, covered in rows of small cell rings
   * (DOME_BANDS) that slowly turn, with a ring sweeping up it every 25 frames, glints flashing at random spots and a light
   * inside. At frame 7 the screen shakes and a ring and ground ripple burst out. Each hit the user takes while it is up makes the
   * dome flash for 10 frames and a pulse (pulseBurst) burst from the point facing the attacker. Nothing is drawn after the end; the
   * end hook shatters the dome (shatterBurst). The 2D move's lights and particles are hidden.
   * info (for extra): g (centre), R, Hh (domeShape), a (fade-in), C (palette), fr (frame), fl (hit flash), f (the user) and dir
   * (aim).
   */
  dome = (opts = {}) => ({
    hideLights: () => true,
    hideParticles: () => true,
    frame(use, kit) {
      const data = use.data,
        user = use.f,
        frame = kit.frame,
        palette = paletteFor(opts, use),
        dir = aim(kit, use),
        { g: centre, R: radius, Hh: halfHeight } = domeShape(kit, user, easeOut(use.age / 7), dir),
        // core is the same vector as centre, not a copy.
        core = centre;
      if (
        (use.live &&
          onHitTaken(use, kit, (hit) => {
            data.blk = frame;
            const toAttacker = kit.body(hit.user).sub(core);
            ((toAttacker.y *= 0.6), toAttacker.normalize());
            const normal = vec3(toAttacker.x / radius, toAttacker.y / halfHeight, toAttacker.z / radius).normalize(),
              point = vec3(centre.x + toAttacker.x * radius, centre.y + toAttacker.y * halfHeight, centre.z + toAttacker.z * radius);
            (pulseBurst(kit, point, normal, palette, userSizeOf(kit, user)),
              opts.onBlock && opts.onBlock(use, kit, hit, palette, point, normal));
          }),
        !use.live)
      )
        return;
      ((data.R = radius), (data.Hh = halfHeight), (data.g = centre.clone()));
      const fadeIn = Math.min(1, use.age / 4),
        flash = data.blk != null ? Math.max(0, 1 - (frame - data.blk) / 10) : 0,
        floorY = 0.8;
      (kit.shell(centre, [radius, halfHeight, radius], palette[0], palette[3], (0.26 + 0.35 * flash) * fadeIn, {
        scroll: 0.5,
        erode: 0.12,
        hot: 0.4 * flash,
        tileU: 3,
        tileV: 2,
      }),
        kit.shell(centre, [radius * 1.02, halfHeight * 1.02, radius * 1.02], palette[0], palette[3], 0.12 * fadeIn, {
          scroll: -0.3,
          erode: 0.55,
          hot: 0,
          tileU: 2,
          tileV: 1.5,
          seed: 0.4,
        }));
      let band = 0;
      for (const [elevation, count] of DOME_BANDS) {
        for (let i = 0; i < count; i++) {
          const angle = (i * TAU) / count + band * 0.5 + frame * 0.004 * (band % 2 ? -1 : 1),
            unitX = Math.cos(angle) * Math.cos(elevation),
            unitY = Math.sin(elevation),
            unitZ = Math.sin(angle) * Math.cos(elevation),
            normal = vec3(unitX / radius, unitY / halfHeight, unitZ / radius).normalize(),
            point = vec3(centre.x + unitX * radius, centre.y + unitY * halfHeight, centre.z + unitZ * radius);
          if (point.y < floorY + 2) continue;
          const cellRadius = Math.min((radius * Math.cos(elevation) * TAU) / count, halfHeight * 0.6) * 0.46;
          (drawRing(kit, point, normal, cellRadius, palette[1], palette[0], (0.75 + 0.25 * flash) * fadeIn, {
            w: Math.max(1, cellRadius * 0.12),
            scroll: 1,
            hot: 0.3 + 0.3 * flash,
            erode: 0,
          }),
            kit.lite ||
              drawRing(
                kit,
                point.clone().addScaledVector(normal, -0.6),
                normal,
                cellRadius * 1.04,
                darken(palette[0], 0.5),
                palette[3],
                0.45 * fadeIn,
                {
                  w: Math.max(1.4, cellRadius * 0.2),
                  add: false,
                  hot: 0,
                  scroll: 0,
                },
              ));
        }
        band++;
      }
      const floorShare = (centre.y - floorY) / halfHeight,
        footRadius = floorShare < 0.97 ? radius * Math.sqrt(1 - floorShare * floorShare) : 0;
      (!opts.noRim &&
        footRadius > 4 &&
        (drawRing(kit, vec3(centre.x, 0.9, centre.z), Y_AXIS, footRadius * 1.03, palette[1], palette[0], 0.95 * fadeIn, {
          w: 2.2,
          scroll: 1,
          hot: 0.5,
        }),
        drawRing(kit, vec3(centre.x, 0.7, centre.z), Y_AXIS, footRadius * 1.1, darken(palette[0], 0.5), palette[3], 0.6 * fadeIn, {
          w: 3.5,
          add: false,
          hot: 0,
          scroll: 0,
        }),
        kit.pool(vec3(centre.x, 0.6, centre.z), footRadius, palette[0], palette[3], 0.2 * fadeIn, {
          add: true,
          erode: 0.5,
          scroll: 0.3,
        })),
        kit.glowPool?.(vec3(centre.x, 0, centre.z), radius * 1.5, palette[0], 0.2 * fadeIn));
      const sweep = (use.age * 0.04) % 1,
        sweepShare = -1 + 2 * sweep,
        sweepY = centre.y + sweepShare * halfHeight * 0.96;
      sweepY > floorY + 1 &&
        drawRing(
          kit,
          vec3(centre.x, sweepY, centre.z),
          Y_AXIS,
          radius * Math.sqrt(Math.max(0.02, 1 - sweepShare * sweepShare)) * 1.01,
          palette[1],
          palette[0],
          0.8 * fadeIn * Math.sin(sweep * Math.PI),
          {
            w: 2,
            hot: 0.6,
            scroll: 2,
          },
        );
      for (let i = 0; i < 4; i++) {
        const phase = ((frame + i * 9) % 36) / 36;
        if (phase > 0.3) continue;
        const cycle = Math.floor((frame + i * 9) / 36),
          angle = kit.rnd(use.seed + cycle, i) * TAU,
          elevation = -0.4 + 1.5 * kit.rnd(use.seed, i + cycle * 7),
          point = vec3(
            centre.x + Math.cos(angle) * Math.cos(elevation) * radius * 1.01,
            centre.y + Math.sin(elevation) * halfHeight * 1.01,
            centre.z + Math.sin(angle) * Math.cos(elevation) * radius * 1.01,
          );
        point.y > floorY + 2 &&
          kit.part('glint', point, 6 * userSizeOf(kit, user), palette[2], palette[1], 0.9 * fadeIn * Math.sin((phase / 0.3) * Math.PI), {
            add: true,
            rot: i,
          });
      }
      if (use.age === 7) {
        shake(kit, 0.15);
        const pulseAt = core.clone();
        kit.spawn(14, (progress) => {
          (kit.wave(vec3(pulseAt.x, 0.9, pulseAt.z), radius + 30 * easeOut(progress), palette[1], palette[0], 0.8 * (1 - progress), {
            erode: progress * 0.5,
          }),
            kit.hoop?.(
              pulseAt,
              kit.toCam(pulseAt),
              radius * (1 + 0.5 * easeOut(progress)),
              2.4 * (1 - 0.6 * progress),
              palette[1],
              palette[0],
              0.7 * (1 - progress) ** 1.3,
              {
                hot: 0.5,
                scroll: 2,
              },
            ));
        });
      }
      (kit.light(vec3(centre.x, centre.y + halfHeight * 0.2, centre.z), palette[1], 0.45 * fadeIn + 0.5 * flash, 100),
        opts.extra &&
          opts.extra(use, kit, {
            g: centre,
            R: radius,
            Hh: halfHeight,
            a: fadeIn,
            C: palette,
            fr: frame,
            fl: flash,
            f: user,
            dir: dir,
          }));
    },
    end(use, kit) {
      const data = use.data;
      data.R && shatterBurst(kit, data.g || kit.body(use.f), data.R, data.Hh, paletteFor(opts, use));
    },
  }),
  // Protect's dome; King's Shield's dome and glint; the King's Shield itself.
  JADE_COLORS = [
    [40, 200, 140],
    [120, 250, 200],
    [220, 255, 240],
    [8, 90, 64],
  ],
  ROYAL_COLORS = [
    [60, 96, 168],
    [116, 156, 220],
    [236, 210, 140],
    [14, 22, 50],
  ],
  SHIELD_COLORS = [
    [112, 126, 152],
    [30, 36, 50],
  ];
/**
 * King's Shield (dome's extra): an oval grey shield stands in front of the user facing the foe, with a gold cross on it and a gold
 * glow round it that flares when a hit is blocked; a glint flashes near its top for 6 frames of every 24. centre and halfHeight
 * are not used.
 */
function drawKingsShield(use, kit, info) {
  const { g: centre, R: radius, Hh: halfHeight, a: alpha, fr: frame, fl: flash, f: user, dir: dir } = info,
    scale = userSizeOf(kit, user),
    quat = show(dir),
    forward = vec3(0, 0, 1).applyQuaternion(quat),
    right = vec3(1, 0, 0).applyQuaternion(quat),
    up = vec3(0, 1, 0).applyQuaternion(quat),
    shieldPos = kit
      .body(user)
      .addScaledVector(dir, radius * 1.08)
      .add(vec3(0, 2, 0)),
    shieldSize = Math.max(11, kit.H(user) * 0.3);
  (kit.shape('ball', shieldPos, [shieldSize, shieldSize * 1.35, 2.4 * scale], quat, SHIELD_COLORS[0], SHIELD_COLORS[1], alpha, {
    add: false,
    mode: 4,
    scroll: 0,
    tileU: 1,
    tileV: 1,
    hot: 0,
    erode: 0,
  }),
    kit.tube(
      shieldPos
        .clone()
        .addScaledVector(up, shieldSize * 1.05)
        .addScaledVector(forward, 2.5 * scale),
      shieldPos
        .clone()
        .addScaledVector(up, -shieldSize * 1.05)
        .addScaledVector(forward, 2.5 * scale),
      1.6 * scale,
      SPARK_GOLD,
      [180, 120, 30],
      alpha,
      {
        hot: 0.5,
        scroll: 1,
        tileU: 0.5,
      },
    ),
    kit.tube(
      shieldPos
        .clone()
        .addScaledVector(right, -shieldSize * 0.8)
        .addScaledVector(up, shieldSize * 0.3)
        .addScaledVector(forward, 2.5 * scale),
      shieldPos
        .clone()
        .addScaledVector(right, shieldSize * 0.8)
        .addScaledVector(up, shieldSize * 0.3)
        .addScaledVector(forward, 2.5 * scale),
      1.6 * scale,
      SPARK_GOLD,
      [180, 120, 30],
      alpha,
      {
        hot: 0.5,
        scroll: 1,
        tileU: 0.5,
      },
    ),
    kit.shell(shieldPos, [shieldSize * 1.12, shieldSize * 1.5, 3.2 * scale], SPARK_GOLD, [180, 110, 30], (0.2 + 0.5 * flash) * alpha, {
      q: quat,
      scroll: 1,
      hot: 0.1,
    }),
    frame % 24 < 6 &&
      kit.flare(
        shieldPos
          .clone()
          .addScaledVector(right, shieldSize * 0.4)
          .addScaledVector(up, shieldSize * 0.6)
          .addScaledVector(forward, 3),
        8 * scale,
        WHITE,
        ROYAL_COLORS[1],
        0.7 * alpha * Math.sin(((frame % 24) / 6) * Math.PI),
        0.3,
      ));
}
// Spiky Shield's dome and thorns.
const SPIKY_COLORS = [
    [56, 168, 64],
    [120, 220, 110],
    [214, 255, 196],
    [14, 66, 22],
  ],
  THORN_COLORS = [
    [196, 170, 96],
    [70, 52, 22],
  ];
/**
 * Spiky Shield (dome's extra): sixteen thorns stick out of the dome at four heights (none near the ground), growing up to 35% longer
 * while a blocked hit flashes. frame is not used.
 */
function drawSpikyShield(use, kit, info) {
  const { g: centre, R: radius, Hh: halfHeight, a: alpha, fr: frame, fl: flash, f: user } = info,
    scale = userSizeOf(kit, user);
  for (let i = 0; i < 16; i++) {
    const angle = i * 2.4 + 0.3,
      elevation = -0.4 + (i % 4) * 0.45,
      unitX = Math.cos(angle) * Math.cos(elevation),
      unitY = Math.sin(elevation),
      unitZ = Math.sin(angle) * Math.cos(elevation),
      normal = vec3(unitX / radius, unitY / halfHeight, unitZ / radius).normalize(),
      point = vec3(centre.x + unitX * radius, centre.y + unitY * halfHeight, centre.z + unitZ * radius),
      length = (21 + 8 * kit.rnd(use.seed, i)) * scale * (1 + 0.35 * flash);
    point.y < 3 ||
      kit.spire(point.clone().addScaledVector(normal, -3), normal, 4.4 * scale, length, THORN_COLORS[0], THORN_COLORS[1], alpha, {
        seed: i * 0.1,
      });
  }
}
// Reflect.
const HONEY_COLORS = [
  [255, 200, 90],
  [255, 232, 160],
  [255, 250, 226],
  [210, 130, 30],
];
/**
 * Draws a see-through wall panel centred on pos and facing dir (kept upright): a flat shell, a 3 × 3 grid of small rings, an oval
 * glowing rim (12 segments) with a dark backing, and a light. edgeColors, if given, colours the rim segments in turn. A side panel
 * (isSide) has only the four corner rings and an 8-segment rim with no backing; the backing is also left out on lite. flash (0–1)
 * brightens it. frame is not used.
 */
function drawPanel(kit, pos, dir, width, height, palette, alpha, flash, frame, edgeColors = null, isSide = false) {
  const across = perp(dir),
    depth = Math.max(2.2, width * 0.16);
  kit.shell(pos, [width / 2, height / 2, depth], palette[0], palette[3], (0.2 + 0.35 * flash) * alpha, {
    q: basisQuat(across, Y_AXIS, dir.clone().negate()),
    scroll: 0.6,
    hot: 0.2 + 0.4 * flash,
    tileU: 3,
    tileV: 2,
  });
  for (let column = 0; column < 3; column++)
    for (let row = 0; row < 3; row++) {
      if (isSide && (column === 1 || row === 1)) continue;
      const point = pos
        .clone()
        .addScaledVector(across, (column - 1) * width * 0.27)
        .add(vec3(0, (row - 1) * height * 0.26, 0))
        .addScaledVector(dir, 1);
      drawRing(kit, point, dir, Math.min(width, height) * 0.12, palette[1], palette[0], (0.5 + 0.5 * flash) * alpha, {
        scroll: 1,
        hot: 0.3,
      });
    }
  const segments = isSide ? 8 : 12;
  let previous = null;
  for (let i = 0; i <= segments; i++) {
    const angle = (i / segments) * TAU,
      point = pos
        .clone()
        .addScaledVector(across, Math.cos(angle) * width * 0.52)
        .add(vec3(0, Math.sin(angle) * height * 0.52, 0));
    (previous &&
      !kit.lite &&
      !isSide &&
      kit.tube(
        previous.clone().addScaledVector(dir, -1.2),
        point.clone().addScaledVector(dir, -1.2),
        2.6,
        darken(palette[0], 0.5),
        palette[3],
        0.7 * alpha,
        {
          add: false,
          hot: 0,
          scroll: 0,
          tileU: 0.4,
        },
      ),
      previous &&
        kit.tube(
          previous,
          point,
          1.5,
          edgeColors ? edgeColors[i % edgeColors.length] : palette[2],
          palette[0],
          alpha * (0.85 + 0.15 * flash),
          {
            hot: 0.6,
            scroll: 2,
            tileU: 0.4,
          },
        ),
      (previous = point));
  }
  kit.light(pos, palette[1], 0.4 * alpha + 0.5 * flash, 90);
}
/**
 * Builds a screen-wall def (Reflect). opts: colors or type (the palette).
 * While the move is live it keeps the user's aim, feet, height and radius in use.data. A panel (drawPanel) is cast from the user's
 * raised hand (hasHighHand) or chest, sliding out over 9 frames to stand 16 beyond the user's radius ahead of it: for 14 frames
 * streaks run from the source to the panel's edge and the source (and both hands, if raised) flares. Once it is a fifth of the
 * way out two side panels follow, turned 0.96 rad each way. A glowing line marks the wall's foot on the ground, and at frame 9 the
 * wall flashes. Each hit the user takes while it shows makes it flash for 10 frames and a pulse (pulseBurst) burst near its
 * middle. Everything fades over 36 frames after the end; 30 frames after the end, shards rain down where the wall stood for 16
 * frames. The 2D move's lights are hidden, and so are its particles while the user has a use running.
 */
const wall = (opts = {}) => ({
    hideLights: () => true,
    hideParticles: (particle, use) => !!use,
    frame(use, kit) {
      const data = use.data,
        user = use.f,
        frame = kit.frame,
        palette = paletteFor(opts, use),
        fade = endProgress(use, kit, 36);
      if (
        fade >= 1 ||
        fade < 0 ||
        (use.live && ((data.dir = aim(kit, use)), (data.at = kit.feet(user)), (data.H = kit.H(user)), (data.R = user.radius || 12)),
        !data.dir)
      )
        return;
      const grow = easeOut(use.age / 9),
        width = Math.max(34, data.R * 3) * grow,
        height = Math.max(34, data.H * 1.25) * grow,
        wallCentre = data.at
          .clone()
          .addScaledVector(data.dir, data.R + 16)
          .add(vec3(0, height * 0.5 + 1, 0)),
        alpha = Math.min(1, use.age / 4) * (1 - fade);
      onHitTaken(use, kit, (hit) => {
        data.blk = frame;
        const flashPoint = wallCentre.clone().add(vec3(kit.srnd(frame, 1) * width * 0.25, kit.srnd(frame, 2) * height * 0.25, 0));
        pulseBurst(kit, flashPoint, data.dir, palette, 1);
      });
      const flash = data.blk != null ? Math.max(0, 1 - (frame - data.blk) / 10) : 0;
      if (use.live) {
        const handHigh = hasHighHand(kit, user);
        ((data.src = handHigh ? kit.hand(user) : kit.chest(user)), (data.hu = handHigh));
      }
      const source = data.src || wallCentre,
        cast = 1 - clamp01(use.age / 14),
        panelCentre = source.clone().lerp(wallCentre, grow),
        scale = userSizeOf(kit, user);
      if (
        use.live &&
        (kit.flare(source, (5 + 7 * cast) * scale, palette[2], palette[0], (0.4 + 0.4 * cast) * alpha, frame * 0.05),
        kit.bloom(source, 10 * scale, palette[0], 0.16 * alpha),
        data.hu)
      ) {
        const left = kit.at(user, 'handL'),
          right = kit.at(user, 'handR');
        for (const hand of [right, left])
          hand &&
            hand.distanceTo(source) > 2 &&
            kit.flare(hand, (4 + 5 * cast) * scale, palette[2], palette[0], (0.35 + 0.35 * cast) * alpha, frame * 0.05 + 1);
      }
      if (cast > 0.02)
        for (let i = 0; i < 6; i++) {
          const angle = (i / 6) * TAU + frame * 0.1,
            edge = panelCentre
              .clone()
              .addScaledVector(perp(data.dir), Math.cos(angle) * width * 0.45)
              .add(vec3(0, Math.sin(angle) * height * 0.45, 0));
          kit.streak(
            source.clone().lerp(edge, 0.5),
            edge.clone().sub(source).normalize(),
            source.distanceTo(edge),
            1.6,
            palette[2],
            palette[0],
            0.8 * alpha * cast,
          );
        }
      if ((drawPanel(kit, panelCentre, data.dir, width, height, palette, alpha, flash, frame), grow > 0.2))
        for (const sideSign of [-1, 1]) {
          const turn = sideSign * 0.96,
            sideDir = data.dir.clone().applyAxisAngle(Y_AXIS, turn),
            reach = data.R + 16,
            middle = data.at.clone().add(vec3(0, height * 0.5 + 1, 0)),
            sidePos = middle.clone().addScaledVector(sideDir, reach * 1.05);
          drawPanel(
            kit,
            source.clone().lerp(sidePos, grow),
            sideDir,
            width * 0.78,
            height * 0.9,
            palette,
            alpha * 0.9,
            flash,
            frame,
            null,
            true,
          );
        }
      const across = perp(data.dir);
      (kit.crack(
        wallCentre
          .clone()
          .addScaledVector(across, -width * 0.55)
          .setY(0.8),
        wallCentre
          .clone()
          .addScaledVector(across, width * 0.55)
          .setY(0.8),
        5,
        palette[1],
        palette[0],
        0.8 * alpha,
        {
          add: true,
          hot: 0.6,
          scroll: 1,
        },
      ),
        use.age === 9 &&
          kit.spawn(10, (progress) =>
            kit.flare(wallCentre, 30 * (0.6 + 0.6 * easeOut(progress)), WHITE, palette[1], 0.6 * (1 - progress * progress), 0.4),
          ));
    },
    end(use, kit) {
      const data = use.data;
      if (!data.dir) return;
      const palette = paletteFor(opts, use),
        wallBase = data.at.clone().addScaledVector(data.dir, data.R + 16);
      after(kit, 30, () =>
        kit.spawn(16, (progress, age, seed) => {
          for (let i = 0; i < 14; i++) {
            const point = wallBase
              .clone()
              .add(vec3(kit.srnd(seed, i) * 18, 6 + kit.rnd(seed, i + 9) * 30 - age * 0.6, kit.srnd(seed, i + 20) * 18));
            kit.part('shard', point, 3, palette[1], palette[0], 1 - progress, {
              add: true,
              w: 3,
              h: 7,
              rot: i + age * 0.2,
            });
          }
        }),
      );
    },
  }),
  AURORA_COLORS = [
    [60, 236, 150],
    [60, 190, 255],
    [150, 120, 255],
    [255, 120, 210],
  ],
  FROST_COLORS = [
    [150, 230, 255],
    [210, 246, 255],
    [246, 252, 255],
    [70, 150, 220],
  ],
  /**
   * Aurora Veil: while the move is live it keeps the user's feet, height and radius. Twenty-six aurora curtains rise round the
   * user over 16 frames, waving in height and shifting through green, blue, violet and pink as they slowly turn. Inside are a faint
   * blue shell, rings on the ground and at the curtains' top, a glow pool, glints at random spots and rising snowflakes. Each hit
   * the user takes while the move is live makes the shell flash for 10 frames and a frost pulse (pulseBurst) burst on the
   * attacker's side. Everything fades over 30 frames after the end. Lights and particles are hidden as for wall.
   */
  AURORA_VEIL = {
    hideLights: () => true,
    hideParticles: (particle, use) => !!use,
    frame(use, kit) {
      const data = use.data,
        user = use.f,
        frame = kit.frame,
        fade = endProgress(use, kit, 30);
      if (
        fade >= 1 ||
        fade < 0 ||
        (use.live && ((data.g = kit.feet(user)), (data.H = kit.H(user)), (data.Rf = user.radius || 12)), !data.g)
      )
        return;
      const base = data.g,
        veilRadius = data.Rf * 1.9 + 14,
        veilHeight = data.H * 1.6 + 26,
        grow = easeOut(use.age / 16),
        alpha = Math.min(1, use.age / 8) * (1 - fade);
      use.live &&
        onHitTaken(use, kit, (hit) => {
          data.blk = frame;
          const dir = kit.body(hit.user).sub(base).setY(0).normalize();
          pulseBurst(kit, vec3(base.x + dir.x * veilRadius, base.y + veilHeight * 0.4, base.z + dir.z * veilRadius), dir, FROST_COLORS, 1);
        });
      const flash = data.blk != null ? Math.max(0, 1 - (frame - data.blk) / 10) : 0;
      for (let i = 0; i < 26; i++) {
        const angle = (i * TAU) / 26 + frame * 0.006,
          wobble = Math.sin(frame * 0.11 + i * 0.7),
          reach = veilRadius + wobble * 4,
          curtainHeight = veilHeight * grow * (0.55 + 0.3 * Math.sin(frame * 0.05 + i * 1.3)),
          hue = ((i / 26) * 4 + frame * 0.01) % 4,
          hueIndex = Math.floor(hue),
          color = mixColor(AURORA_COLORS[hueIndex], AURORA_COLORS[(hueIndex + 1) % 4], hue - hueIndex);
        kit.streak(
          vec3(base.x + Math.cos(angle) * reach, base.y + 2 + curtainHeight * 0.5, base.z + Math.sin(angle) * reach),
          Y_AXIS,
          curtainHeight,
          14,
          color,
          darken(color, 0.45),
          0.8 * alpha,
        );
      }
      (kit.shell(
        base,
        [veilRadius * 0.92, veilHeight * 0.75 * grow, veilRadius * 0.92],
        [60, 150, 230],
        [30, 50, 150],
        (0.1 + 0.35 * flash) * alpha,
        {
          scroll: 0.4,
          erode: 0.3,
          hot: 0.35 * flash,
        },
      ),
        drawRing(kit, vec3(base.x, 0.9, base.z), Y_AXIS, veilRadius * 1.02, AURORA_COLORS[0], AURORA_COLORS[1], 0.9 * alpha, {
          w: 2.2,
          scroll: 1,
          hot: 0.4,
        }),
        drawRing(kit, vec3(base.x, 0.7, base.z), Y_AXIS, veilRadius * 1.09, [20, 60, 110], [8, 20, 50], 0.6 * alpha, {
          w: 3.5,
          add: false,
          hot: 0,
          scroll: 0,
        }),
        kit.glowPool?.(base, veilRadius * 1.6, AURORA_COLORS[1], 0.2 * alpha));
      for (let i = 0; i < 3; i++) {
        const phase = ((frame + i * 11) % 33) / 33;
        if (phase < 0.3) {
          const angle = kit.rnd(use.seed + Math.floor((frame + i * 11) / 33), i) * TAU,
            point = vec3(
              base.x + Math.cos(angle) * veilRadius * 0.92,
              base.y + veilHeight * (0.2 + 0.5 * kit.rnd(use.seed, i + Math.floor((frame + i * 11) / 33))),
              base.z + Math.sin(angle) * veilRadius * 0.92,
            );
          kit.part('glint', point, 7, WHITE, AURORA_COLORS[1], 0.9 * alpha * Math.sin((phase / 0.3) * Math.PI), {
            add: true,
          });
        }
      }
      kit.pool(vec3(base.x, 0.6, base.z), veilRadius, AURORA_COLORS[0], AURORA_COLORS[2], 0.16 * alpha, {
        add: true,
        erode: 0.5,
        scroll: 0.3,
      });
      for (let i = 0; i < 10; i++) {
        const rand = kit.rnd(use.seed, i),
          rise = (use.age * (0.7 + rand) + rand * veilHeight) % veilHeight,
          angle = i * 0.63 + use.age * 0.03;
        kit.part(
          'snow',
          vec3(base.x + Math.cos(angle) * veilRadius * 0.7, base.y + rise, base.z + Math.sin(angle) * veilRadius * 0.7),
          2.4,
          WHITE,
          FROST_COLORS[0],
          alpha * (1 - rise / veilHeight),
          {
            add: true,
            rot: frame * 0.05 + i,
          },
        );
      }
      {
        const topY = base.y + veilHeight * grow * 0.85;
        (drawRing(
          kit,
          vec3(base.x, topY, base.z),
          Y_AXIS,
          veilRadius * 1.02,
          AURORA_COLORS[0],
          darken(AURORA_COLORS[0], 0.4),
          0.8 * alpha,
          {
            w: 2.4,
            hot: 0.4,
            scroll: 1.4,
          },
        ),
          drawRing(
            kit,
            vec3(base.x, topY - 4, base.z),
            Y_AXIS,
            veilRadius * 0.98,
            AURORA_COLORS[2],
            darken(AURORA_COLORS[2], 0.4),
            0.7 * alpha,
            {
              w: 2,
              hot: 0.4,
              scroll: -1.2,
            },
          ));
      }
      kit.light(vec3(base.x, base.y + veilHeight * 0.5, base.z), AURORA_COLORS[1], 0.45 * alpha, 130);
    },
  },
  RAINBOW_COLORS = [
    [255, 90, 90],
    [255, 170, 60],
    [255, 236, 90],
    [110, 230, 120],
    [90, 190, 255],
    [130, 110, 255],
    [226, 120, 255],
  ],
  MIRROR_COLORS = [
    [70, 110, 210],
    [130, 170, 240],
    [210, 226, 255],
    [20, 34, 110],
  ],
  PSYCHIC_COLORS = paletteOf('psychic'),
  /**
   * Mirror Coat follows the stance the battle keeps on the user (user.mirrorCoat: taken when it took a hit of its kind, broken when
   * the other kind broke it; data.mc keeps the last one seen). While the move is live it keeps a mirror panel (drawPanel) in front
   * of the user, growing in over 6 frames, with a rainbow rim that cycles, a white shine sweeping across it and a rainbow ripple at
   * the user's feet. Once it has taken a hit, rainbow motes spiral into it and, until it fires back, it swells by up to a quarter
   * over 50 frames. If the stance broke the mirror shatters once (shatterBurst and sparks) and is gone. If the move ends with no hit
   * fired back, the mirror sinks into the ground over 14 frames. Hits the user takes while live flash it and burst a pulse there.
   * Nothing is drawn more than 40 frames after the end. The 2D move's lights and particles are hidden.
   * Each hit: for 20 frames a beam (beamNow) runs from the mirror to the target, with four rainbow lines twisting round it, an
   * impact at the target and three rainbow ground rings 3 frames apart. data.fired is set but not read.
   */
  MIRROR_COAT = {
    hideLights: () => true,
    hideParticles: () => true,
    frame(use, kit) {
      const data = use.data,
        user = use.f,
        frame = kit.frame;
      user.mirrorCoat && (data.mc = user.mirrorCoat);
      const coat = data.mc;
      if (
        (use.live &&
          ((data.dir = aim(kit, use)),
          (data.m = kit.body(user).addScaledVector(data.dir, (user.radius || 12) + 14)),
          (data.W = Math.max(22, (user.radius || 12) * 2)),
          (data.Hh = Math.max(32, kit.H(user) * 1.15))),
        !data.dir || (!use.live && frame - use.ended > 40))
      )
        return;
      const width = data.W,
        height = data.Hh,
        centre = data.m,
        swell = coat?.taken && !use.hits.length ? 1 + 0.25 * Math.min(1, (frame - (data.t1 ??= frame)) / 50) : 1;
      if (
        (use.live &&
          onHitTaken(use, kit, (hit) => {
            ((data.blk = frame), pulseBurst(kit, centre, data.dir, MIRROR_COLORS, 1));
          }),
        coat?.broken)
      ) {
        data.shat ||
          ((data.shat = true),
          shatterBurst(kit, centre.clone().add(vec3(0, -height * 0.5, 0)), width * 0.5, height * 0.6, MIRROR_COLORS, 30, 36),
          kit.sparks(centre, 12, 4, WHITE, RAINBOW_COLORS[4], 18, {
            dir: data.dir,
            spread: 1,
          }));
        return;
      }
      if (!use.live) {
        if (use.hits.length) return;
        const sink = (frame - use.ended) / 14;
        sink < 1 &&
          drawPanel(
            kit,
            centre.clone().add(vec3(0, -height * 0.4 * sink, 0)),
            data.dir,
            width,
            height * (1 - sink),
            MIRROR_COLORS,
            1 - sink,
            0,
            frame,
            RAINBOW_COLORS,
          );
        return;
      }
      const flash = data.blk != null ? Math.max(0, 1 - (frame - data.blk) / 10) : 0,
        grow = easeOut(use.age / 6);
      drawPanel(
        kit,
        centre,
        data.dir,
        width * grow * swell,
        height * grow * swell,
        MIRROR_COLORS,
        1,
        Math.max(flash, swell - 1),
        frame,
        RAINBOW_COLORS.map((color, index) => RAINBOW_COLORS[(index + (frame >> 2)) % 7]),
      );
      const across = perp(data.dir),
        shine = (((frame * 0.03) % 1) - 0.5) * width * 1.3;
      if (
        (Math.abs(shine) < width * 0.4 &&
          kit.streak(
            centre.clone().addScaledVector(across, shine).addScaledVector(data.dir, 2.5),
            vec3(0.3, 1, 0).normalize(),
            height * 0.6,
            3,
            WHITE,
            MIRROR_COLORS[1],
            0.6,
          ),
        coat?.taken)
      ) {
        for (let i = 0; i < 7; i++) {
          const angle = frame * 0.25 + i * 0.9,
            reach = 30 * (1 - ((frame * 0.05 + i / 7) % 1));
          kit.part(
            'dot',
            centre
              .clone()
              .addScaledVector(across, Math.cos(angle) * reach)
              .add(vec3(0, Math.sin(angle) * reach, 0)),
            2.2,
            RAINBOW_COLORS[i],
            RAINBOW_COLORS[i],
            0.9,
            {
              add: true,
            },
          );
        }
        kit.bloom(centre, width, PSYCHIC_COLORS[0], 0.2);
      }
      kit.wave(kit.feet(user).setY(0.8), (user.radius || 12) * 1.7, RAINBOW_COLORS[(frame >> 2) % 7], MIRROR_COLORS[3], 0.7);
    },
    hit(use, kit, hit) {
      const data = use.data,
        target = hit.t,
        from = data.m || kit.body(use.f),
        to = kit.body(target),
        scale = sizeOf(kit, target),
        dir = to.clone().sub(from).normalize(),
        quat = new THREE.Quaternion().setFromUnitVectors(Z_AXIS, dir);
      ((data.fired = kit.frame),
        kit.spawn(20, (progress, age) => {
          const alpha = 1 - progress * progress;
          beamNow(kit, {}, MIRROR_COLORS, from, to, 6 * (1 - 0.4 * progress), kit.frame, use.seed, alpha);
          for (let i = 0; i < 7; i += 2) {
            const angle = (i * TAU) / 7 + age * 0.5,
              offset = vec3(Math.cos(angle) * 4, Math.sin(angle) * 4, 0).applyQuaternion(quat);
            kit.tube(from.clone().add(offset), to.clone().add(offset), 1.1, RAINBOW_COLORS[i], RAINBOW_COLORS[i], alpha * 0.8, {
              hot: 0.4,
              scroll: 4,
            });
          }
        }),
        kit.strikeHit(to, PSYCHIC_COLORS, 1.4 * scale, dir));
      for (let i = 0; i < 3; i++)
        after(kit, i * 3, () =>
          kit.spawn(18, (progress) =>
            kit.wave(
              vec3(to.x, 0.8, to.z),
              6 + (30 + i * 10) * easeOut(progress),
              RAINBOW_COLORS[i * 2],
              RAINBOW_COLORS[i * 2 + 1],
              0.8 * (1 - progress),
              {
                erode: progress * 0.5,
              },
            ),
          ),
        );
    },
  },
  FIGHTING_COLORS = paletteOf('fighting'),
  CRIMSON_COLORS = [
    [255, 70, 50],
    [150, 20, 16],
  ],
  // Counter's strike back: a fighting-type punch (punch in v2.js).
  COUNTER_PUNCH = punch({
    type: 'fighting',
    size: 1.3,
  }),
  /**
   * Counter: while the move is live and has not hit back yet, an X guard of two thick bars in fighting-type colours crosses in
   * front of the user (growing over 6 frames) before a pulsing arc, with a red flare in front, a red ripple and pool at its feet
   * and a fighting aura (drawAura). Each hit it takes bursts a pulse (pulseBurst) at the guard; data.blk is set but not read.
   * Each hit back: a flash on the user and two punch impacts (COUNTER_PUNCH.hit), the second 4 frames later. The 2D move's lights
   * and particles are hidden.
   */
  COUNTER = {
    hideLights: () => true,
    hideParticles: () => true,
    frame(use, kit) {
      const user = use.f,
        frame = kit.frame;
      if (!use.live || use.hits.length) return;
      const data = use.data,
        dir = aim(kit, use),
        quat = show(dir),
        right = vec3(1, 0, 0).applyQuaternion(quat),
        radius = user.radius || 12,
        height = kit.H(user),
        scale = userSizeOf(kit, user),
        guard = handsOrChest(kit, user).addScaledVector(dir, radius * 0.45),
        grow = easeOut(use.age / 6),
        armLength = Math.max(20, height * 0.6) * grow,
        pulse = 0.5 + 0.5 * Math.sin(use.age * 0.5);
      onHitTaken(use, kit, (hit) => {
        ((data.blk = frame), pulseBurst(kit, guard, dir, FIGHTING_COLORS, scale));
      });
      for (const sideSign of [-1, 1]) {
        const armDir = vec3(0, 1, 0)
          .addScaledVector(right, sideSign * 0.8)
          .normalize();
        (solidTube(
          kit,
          guard.clone().addScaledVector(armDir, -armLength),
          guard.clone().addScaledVector(armDir, armLength),
          4.6 * scale,
          FIGHTING_COLORS[0],
          FIGHTING_COLORS[3],
          1,
        ),
          kit.tube(
            guard.clone().addScaledVector(armDir, -armLength).addScaledVector(dir, 3),
            guard.clone().addScaledVector(armDir, armLength).addScaledVector(dir, 3),
            1.2 * scale,
            FIGHTING_COLORS[2],
            FIGHTING_COLORS[0],
            0.7,
            {
              hot: 0.6,
            },
          ));
      }
      (kit.slash(
        guard.clone().addScaledVector(dir, -4),
        roll(facing(dir), Math.PI / 2),
        height * 0.7,
        FIGHTING_COLORS[1],
        FIGHTING_COLORS[0],
        0.45 + 0.2 * pulse,
        {
          head: 1.2,
          tail: -0.3,
          hot: 0.3,
          scroll: 1.5,
          erode: 0.2,
        },
      ),
        kit.flare(guard.clone().addScaledVector(dir, 4), (5 + 3 * pulse) * scale, WHITE, CRIMSON_COLORS[0], 0.7, frame * 0.05));
      const feet = kit.feet(user).setY(0.8);
      (kit.wave(feet, radius * (1.5 + 0.3 * pulse), CRIMSON_COLORS[0], CRIMSON_COLORS[1], 0.85),
        kit.pool(feet, radius * 1.6, CRIMSON_COLORS[0], CRIMSON_COLORS[1], 0.25, {
          add: true,
          erode: 0.5,
        }),
        drawAura(
          kit,
          {
            c: kit.body(user),
            H: height,
            base: Math.max(0, user.z || 0),
            Rf: radius,
            grow: Math.min(1, use.age / 30),
          },
          {
            ca: FIGHTING_COLORS[0],
            cb: FIGHTING_COLORS[3],
            la: FIGHTING_COLORS[1],
            lb: FIGHTING_COLORS[0],
            sa: FIGHTING_COLORS[2],
            sb: FIGHTING_COLORS[0],
            n: 5,
          },
          0.6,
        ));
    },
    hit(use, kit, hit) {
      const user = use.f;
      (kit.spawn(8, (progress) =>
        kit.flare(kit.body(user), 22 * (0.6 + 0.6 * easeOut(progress)), WHITE, CRIMSON_COLORS[0], 0.7 * (1 - progress * progress), 0.3),
      ),
        COUNTER_PUNCH.hit(use, kit, hit),
        after(kit, 4, () =>
          COUNTER_PUNCH.hit(use, kit, {
            ...hit,
            n: hit.n + 1,
          }),
        ));
    },
  },
  // Metal Burst's follow-up: two crossed steel cuts.
  METAL_BURST_CUTS = cuts({
    colors: IRON_COLORS,
    cross: true,
    n: 2,
    size: 1.2,
    power: 1.3,
  }),
  /**
   * Metal Burst: while the move is live, two steel blades with gold hilts cross in front of the user (fading in over 5 frames), six
   * steel plates (drawPlate) circle its body, bobbing, rings and a spreading ripple mark the ground and a glint flashes above the
   * blades for 5 frames of every 18. Each hit the user takes bursts a pulse (pulseBurst) at the blades. Each hit back: seven steel
   * blades fly from the user's hands to points on the target in 6 frames, trailing streaks, and 6 frames later two crossed cuts
   * land (METAL_BURST_CUTS). The 2D move's lights and particles are hidden.
   */
  METAL_BURST = {
    hideLights: () => true,
    hideParticles: () => true,
    frame(use, kit) {
      if (!use.live) return;
      const data = use.data,
        user = use.f,
        frame = kit.frame,
        body = kit.body(user),
        height = kit.H(user),
        orbit = (user.radius || 12) * 1.5 + 6,
        dir = aim(kit, use),
        quat = show(dir),
        right = vec3(1, 0, 0).applyQuaternion(quat),
        grow = Math.min(1, use.age / 5),
        scale = userSizeOf(kit, user),
        guard = handsOrChest(kit, user).addScaledVector(dir, (user.radius || 12) * 0.45 + 4);
      onHitTaken(use, kit, (hit) => {
        ((data.blk = frame), pulseBurst(kit, guard, dir, IRON_COLORS, scale));
      });
      for (const sideSign of [-1, 1]) {
        const bladeDir = vec3(0, 1, 0)
            .addScaledVector(right, sideSign * 0.62)
            .normalize(),
          halfLength = height * 0.85;
        (kit.blade(
          guard.clone().addScaledVector(bladeDir, -halfLength),
          guard.clone().addScaledVector(bladeDir, halfLength),
          9 * scale,
          IRON_COLORS[1],
          IRON_COLORS[0],
          0.9 * grow,
          {
            face: dir,
            hot: 0.15,
            scroll: 1,
          },
        ),
          kit.blade(
            guard
              .clone()
              .addScaledVector(bladeDir, -halfLength * 1.03)
              .addScaledVector(dir, -1.5),
            guard
              .clone()
              .addScaledVector(bladeDir, halfLength * 1.03)
              .addScaledVector(dir, -1.5),
            13 * scale,
            darken(IRON_COLORS[0], 0.4),
            IRON_COLORS[3],
            0.8 * grow,
            {
              face: dir,
              add: false,
              hot: 0,
              scroll: 0,
            },
          ),
          kit.tube(
            guard
              .clone()
              .addScaledVector(bladeDir, -halfLength * 0.75)
              .addScaledVector(right, -sideSign * 0.1),
            guard
              .clone()
              .addScaledVector(bladeDir, -halfLength * 0.75)
              .addScaledVector(vec3(1, 0, 0).applyQuaternion(quat), sideSign * 6),
            1.4 * scale,
            SPARK_GOLD,
            [150, 100, 30],
            grow,
            {
              hot: 0.5,
            },
          ));
      }
      for (let i = 0; i < 6; i++) {
        const angle = frame * 0.07 + (i * TAU) / 6,
          plateDir = vec3(Math.cos(angle), 0, Math.sin(angle));
        drawPlate(
          kit,
          vec3(
            body.x + plateDir.x * orbit,
            body.y - height * 0.15 + Math.sin(frame * 0.1 + i * 2) * height * 0.2,
            body.z + plateDir.z * orbit,
          ),
          plateDir,
          10 * scale,
          13 * scale,
          PLATE_COLORS[0],
          PLATE_COLORS[1],
          grow,
        );
      }
      const feet = kit.feet(user).setY(0.8),
        phase = (use.age * 0.08) % 1;
      (drawRing(kit, feet, Y_AXIS, orbit * 1.15, IRON_COLORS[1], IRON_COLORS[0], 0.85 * grow, {
        w: 2.2,
        hot: 0.4,
      }),
        drawRing(kit, vec3(feet.x, 0.7, feet.z), Y_AXIS, orbit * 1.22, darken(IRON_COLORS[0], 0.4), IRON_COLORS[3], 0.6 * grow, {
          w: 3.4,
          add: false,
          hot: 0,
          scroll: 0,
        }),
        kit.wave(feet, orbit * (1.1 + 0.8 * phase), IRON_COLORS[1], IRON_COLORS[0], 0.45 * grow * (1 - phase), {
          erode: 0.3,
          hot: 0.4,
        }),
        kit.glowPool?.(feet, orbit * 1.6, IRON_COLORS[0], 0.2 * grow),
        frame % 18 < 5 &&
          kit.flare(
            guard.clone().add(vec3(0, height * 0.3, 0)),
            7 * scale,
            WHITE,
            IRON_COLORS[1],
            0.7 * grow * Math.sin(((frame % 18) / 5) * Math.PI),
            0.4,
          ));
    },
    hit(use, kit, hit) {
      const user = use.f,
        target = hit.t,
        from = handsOrChest(kit, user),
        to = kit.body(target),
        scale = sizeOf(kit, target),
        seed = use.seed + hit.n * 31,
        side = perp(
          aim(kit, {
            f: user,
            t: target,
          }),
        );
      for (let i = 0; i < 7; i++) {
        const start = from
            .clone()
            .addScaledVector(side, (i - 3) * 5)
            .add(vec3(0, kit.srnd(seed, i + 20) * 8, 0)),
          end = to
            .clone()
            .addScaledVector(side, kit.srnd(seed, i) * 10 * scale)
            .add(vec3(0, kit.srnd(seed, i + 9) * 10 * scale, 0));
        kit.spawn(16, (progress, age) => {
          const travel = easeOut(Math.min(1, age / 6)),
            point = start.clone().lerp(end, travel),
            dir = end.clone().sub(start).normalize(),
            fade = progress > 0.6 ? 1 - (progress - 0.6) / 0.4 : 1;
          (kit.blade(point.clone().addScaledVector(dir, -12), point, 3.4, IRON_COLORS[2], IRON_COLORS[0], fade, {
            face: Y_AXIS,
            hot: 0.6,
          }),
            age < 6 && kit.streak(point.clone().addScaledVector(dir, -10), dir, 22, 1.6, WHITE, IRON_COLORS[1], 0.8));
        });
      }
      after(kit, 6, () => METAL_BURST_CUTS.hit(use, kit, hit));
    },
  },
  // The Substitute doll's cloth and its eyes.
  DOLL_COLORS = [
    [250, 236, 200],
    [150, 120, 80],
  ],
  EYE_COLORS = [
    [40, 30, 30],
    [10, 8, 8],
  ];
/**
 * Draws the Substitute doll standing on base and facing dir: a body, a head, two ears, two dark eyes, two feet and a mouth line.
 * widthScale and heightScale stretch it (the proxy's sx and sy).
 */
function drawDoll(kit, base, dir, scale, widthScale, heightScale, alpha) {
  const yaw = Math.atan2(-dir.z, dir.x),
    yawQuat = new THREE.Quaternion().setFromAxisAngle(Y_AXIS, yaw),
    forward = dir.clone().multiplyScalar(1),
    side = perp(dir);
  solidBall(
    kit,
    base.clone().add(vec3(0, 9 * scale * heightScale, 0)),
    [8 * scale * widthScale, 9 * scale * heightScale, 7.5 * scale * widthScale],
    yawQuat,
    DOLL_COLORS[0],
    DOLL_COLORS[1],
    alpha,
    0.1,
  );
  const headPos = base
    .clone()
    .add(vec3(0, 21 * scale * heightScale, 0))
    .addScaledVector(forward, 1.5 * scale);
  solidBall(
    kit,
    headPos,
    [7 * scale * widthScale, 6.4 * scale * heightScale, 6.4 * scale * widthScale],
    yawQuat,
    DOLL_COLORS[0],
    DOLL_COLORS[1],
    alpha,
    0.3,
  );
  for (const sideSign of [-1, 1])
    (kit.spire(
      headPos
        .clone()
        .addScaledVector(side, sideSign * 3.6 * scale)
        .add(vec3(0, 4 * scale, 0)),
      vec3(sideSign * 0.35 * side.x, 1, sideSign * 0.35 * side.z).normalize(),
      2 * scale,
      7 * scale,
      DOLL_COLORS[0],
      DOLL_COLORS[1],
      alpha,
      {
        seed: 0.2,
      },
    ),
      solidBall(
        kit,
        headPos
          .clone()
          .addScaledVector(forward, 5.6 * scale)
          .addScaledVector(side, sideSign * 2.6 * scale)
          .add(vec3(0, 0.8 * scale, 0)),
        1.1 * scale,
        null,
        EYE_COLORS[0],
        EYE_COLORS[1],
        alpha,
      ),
      solidBall(
        kit,
        base
          .clone()
          .addScaledVector(side, sideSign * 4.2 * scale)
          .add(vec3(0, 2 * scale, 0)),
        [2.6 * scale, 2.2 * scale, 3 * scale],
        yawQuat,
        DOLL_COLORS[0],
        DOLL_COLORS[1],
        alpha,
        0.5,
      ));
  kit.crack(
    headPos
      .clone()
      .addScaledVector(forward, 6 * scale)
      .addScaledVector(side, -2.5 * scale)
      .add(vec3(0, -3 * scale, 0)),
    headPos
      .clone()
      .addScaledVector(forward, 6 * scale)
      .addScaledVector(side, 2.5 * scale)
      .add(vec3(0, -3 * scale, 0)),
    0.8 * scale,
    [90, 40, 30],
    [40, 10, 10],
    alpha,
  );
}
/**
 * Substitute: the doll stays for as long as the battle keeps one (user.sub with user.subProxy, the doll's place: x, y on the field
 * and z its height), so the use lingers for 36000 frames. Before the doll appears, while the move is live, red motes spiral up and
 * out from the user with a red rim glow and white ripples at its feet. When the doll appears it pops up over 8 frames in a puff of
 * smoke, a ripple and a flare, and for 16 frames a red link with motes runs from the user's chest to it. The doll
 * faces the target, glows red and has a ring at its feet; it is hidden while the user is hidden. When the battle drops it, it
 * bursts in smoke, scraps and a flare where it last stood, and the use draws nothing more (data.over). If no doll came, the use
 * stops 20 frames after the end. The 2D move's lights and particles are hidden.
 */
const SUBSTITUTE = {
    linger: 36e3,
    hideLights: () => true,
    hideParticles: () => true,
    frame(use, kit) {
      const data = use.data,
        user = use.f,
        frame = kit.frame,
        proxy = user.sub && user.subProxy ? user.subProxy : null;
      if (data.over) return;
      if (proxy) {
        const scale = Math.max(1.1, Math.min(1.8, kit.H(user) / 28)),
          dollBase = vec3(proxy.x, Math.max(0, proxy.z || 0), proxy.y);
        data.up ||
          ((data.up = frame),
          kit.billow(dollBase.clone().setY(6), 8, 7, [236, 236, 240], [150, 150, 160], 34, 14, 0.4, 0.8),
          kit.spawn(16, (progress) =>
            kit.wave(vec3(dollBase.x, 0.8, dollBase.z), 6 + 34 * easeOut(progress), WHITE, DOLL_COLORS[0], 0.8 * (1 - progress), {
              erode: progress * 0.5,
            }),
          ),
          kit.spawn(8, (progress) =>
            kit.flare(
              dollBase.clone().setY(14),
              20 * (0.6 + 0.6 * easeOut(progress)),
              WHITE,
              DOLL_COLORS[0],
              0.7 * (1 - progress * progress),
              0.3,
            ),
          ));
        {
          const link = (frame - data.up) / 16;
          if (link < 1 && !user.hidden) {
            const chest = kit.chest(user),
              dollChest = dollBase.clone().add(vec3(0, 12 * scale, 0)),
              dir = dollChest.clone().sub(chest),
              length = dir.length();
            if (length > 2) {
              (dir.multiplyScalar(1 / length),
                kit.tube(chest, dollChest, 2.2 * (1 - link), [255, 170, 150], [220, 60, 60], 0.6 * (1 - link), {
                  hot: 0.4,
                  scroll: 4,
                  erode: 0.3,
                }));
              for (let i = 0; i < 5; i++) {
                const phase = (link * 2 + i / 5) % 1;
                kit.part('dot', chest.clone().addScaledVector(dir, length * phase), 2.4, [255, 200, 180], [220, 60, 60], 0.9 * (1 - link), {
                  add: true,
                });
              }
              kit.flare(chest, 8 * (1 - link), [255, 200, 180], [220, 60, 60], 0.6 * (1 - link), frame * 0.1);
            }
          }
        }
        const pop = easeOut((frame - data.up) / 8),
          faceDir = vec3(use.t.x - proxy.x, 0, use.t.y - proxy.y);
        if (
          (faceDir.lengthSq() < 1 && faceDir.set(1, 0, 0),
          faceDir.normalize(),
          drawDoll(kit, dollBase, faceDir, scale * pop, proxy.sx || 1, proxy.sy || 1, user.hidden ? 0 : 1),
          (data.last = dollBase.clone()),
          (data.s = scale),
          !user.hidden)
        ) {
          const glowCentre = dollBase.clone().add(vec3(0, 13 * scale * pop, 0)),
            pulse = 0.5 + 0.5 * Math.sin(frame * 0.12);
          (kit.shell(
            glowCentre,
            [11 * scale * pop, 15 * scale * pop, 11 * scale * pop],
            [255, 120, 110],
            [180, 40, 50],
            (0.16 + 0.08 * pulse) * pop,
            {
              scroll: 1,
              erode: 0.3,
              hot: 0,
            },
          ),
            drawRing(kit, vec3(dollBase.x, 0.9, dollBase.z), Y_AXIS, 13 * scale * pop, [255, 150, 130], [200, 50, 50], 0.7 * pop, {
              w: 1.8,
              hot: 0.4,
              scroll: 1,
            }),
            kit.light(glowCentre, [255, 170, 150], 0.4 * pop, 60));
        }
        return;
      }
      if (data.up) {
        data.over = true;
        const popAt = data.last.clone().setY(12 * data.s);
        (kit.billow(popAt, 8, 7, [236, 236, 240], [150, 150, 160], 34, 12, 0.4, 0.8),
          kit.debris(popAt, 10, 2.4, DOLL_COLORS[0], DOLL_COLORS[1], 34, {
            size: 2.6,
          }),
          kit.spawn(8, (progress) =>
            kit.flare(popAt, 22 * (0.6 + 0.6 * easeOut(progress)), WHITE, DOLL_COLORS[0], 0.7 * (1 - progress * progress), 0.3),
          ));
        return;
      }
      if (!use.live) {
        frame - use.ended > 20 && (data.over = true);
        return;
      }
      const body = kit.body(user),
        radius = user.radius || 12,
        height = kit.H(user),
        grow = Math.min(1, use.age / 6);
      for (let i = 0; i < 10; i++) {
        const phase = (frame * 0.045 + i / 10) % 1,
          angle = i * 0.628 + frame * 0.1,
          reach = radius * (0.6 + 1.6 * phase);
        kit.part(
          'dot',
          vec3(body.x + Math.cos(angle) * reach, body.y - height * 0.2 + phase * height * 0.9, body.z + Math.sin(angle) * reach),
          3 * (1 - phase * 0.5),
          [255, 120, 100],
          [200, 40, 40],
          grow * (1 - phase * 0.6),
          {
            add: true,
          },
        );
      }
      kit.rim?.(
        user,
        [
          [220, 60, 60],
          [255, 130, 110],
        ],
        0.18 * grow,
        {
          light: false,
        },
      );
      const ripple = (use.age * 0.07) % 1;
      kit.wave(kit.feet(user).setY(0.8), radius * (1 + 1.4 * ripple), WHITE, DOLL_COLORS[0], 0.7 * (1 - ripple), {
        erode: 0.2,
      });
    },
  },
  // Weather: cloud colours by kind, rain, sand and hail.
  CLOUD_COLORS = {
    rain: [
      [66, 78, 110],
      [22, 26, 44],
    ],
    hail: [
      [150, 164, 190],
      [60, 70, 96],
    ],
    sand: [
      [200, 170, 120],
      [110, 84, 52],
    ],
  },
  WATER_COLORS = paletteOf('water'),
  SAND_COLORS = [
    [226, 168, 84],
    [130, 84, 34],
  ],
  ICE_COLORS = paletteOf('ice'),
  HAIL_COLORS = [
    [232, 244, 255],
    [120, 160, 210],
  ];
/**
 * Draws a puffy cloud round centre: sixteen puffs spread over a flat disc (bigger and higher in the middle), slowly turning and
 * drifting, and five darker puffs underneath. colors: [light, dark].
 */
function drawCloud(kit, centre, radius, seed, alpha, frame, colors) {
  for (let i = 0; i < 16; i++) {
    const sizeRand = kit.rnd(seed, i),
      reachRand = kit.rnd(seed, i + 20),
      angle = i * 2.4 + sizeRand + frame * 0.004,
      reach = radius * Math.sqrt(reachRand),
      point = vec3(
        centre.x + Math.cos(angle) * reach * 1.2 + Math.sin(frame * 0.03 + i) * 2.5,
        centre.y + kit.srnd(seed, i + 40) * radius * 0.12 + (1 - reach / radius) * radius * 0.16,
        centre.z + Math.sin(angle) * reach,
      );
    kit.puff(
      point,
      radius * (0.4 + 0.26 * sizeRand) * (1 - (0.25 * reach) / radius),
      colors[0],
      colors[1],
      0.92 * alpha,
      0.12,
      i * 0.7 + frame * 0.004,
    );
  }
  for (let i = 0; i < 5; i++) {
    const angle = i * 1.257 + seed + frame * 0.006;
    kit.puff(
      vec3(centre.x + Math.cos(angle) * radius * 0.5, centre.y - radius * 0.2, centre.z + Math.sin(angle) * radius * 0.4),
      radius * 0.42,
      mixColor(colors[1], [0, 0, 0], 0.2),
      mixColor(colors[1], [0, 0, 0], 0.5),
      0.88 * alpha,
      0.2,
      i,
    );
  }
}
/**
 * Draws a stream of energy rising from from to to: a scrolling tube with eight motes spiralling along it (half of them trailing
 * streaks), a flare and bloom at from and a bloom at to. colors: [main, light]. Skipped when faint or shorter than 4.
 */
function drawStream(kit, from, to, colors, alpha, frame, scale) {
  if (alpha <= 0.02) return;
  const dir = to.clone().sub(from),
    length = dir.length();
  if (length < 4) return;
  dir.multiplyScalar(1 / length);
  const side = perp(dir.y > 0.99 ? vec3(1, 0, 0) : vec3(dir.x, 0, dir.z).normalize()),
    normal = new THREE.Vector3().crossVectors(dir, side);
  kit.tube(from, to, 1.8 * scale, colors[1], colors[0], 0.5 * alpha, {
    hot: 0.3,
    scroll: -4,
    erode: 0.35,
    tileU: 1.5,
  });
  for (let i = 0; i < 8; i++) {
    const phase = (frame * 0.05 + i / 8) % 1,
      angle = phase * 9 + i * 0.8,
      reach = (3 + 6 * phase) * scale,
      point = from
        .clone()
        .addScaledVector(dir, length * phase)
        .addScaledVector(side, Math.cos(angle) * reach)
        .addScaledVector(normal, Math.sin(angle) * reach);
    (kit.part('dot', point, 2.2 * scale, colors[1], colors[0], alpha * Math.sin(phase * Math.PI), {
      add: true,
    }),
      i % 2 === 0 && kit.streak(point, dir, 12 * scale, 1.4 * scale, colors[1], colors[0], 0.7 * alpha * Math.sin(phase * Math.PI)));
  }
  (kit.flare(from, (7 + 3 * Math.sin(frame * 0.5)) * scale, colors[1], colors[0], 0.6 * alpha, frame * 0.05),
    kit.bloom(from, 10 * scale, colors[0], 0.2 * alpha),
    kit.bloom(to, 26, colors[0], 0.2 * alpha));
}
/**
 * Builds a weather def. opts.kind: 'sun', 'rain', 'sand' or 'hail'. While the move is live it keeps the user's spot, height, radius
 * and aim; the area grows over 24 frames and the weather spreads out from frame 14. After the end it fades over 50 frames while
 * the area widens further.
 * - sun: a sun (drawSun) rises over the user with a big soft flare and lifts away as it fades; six faint beams fall from it to the
 *   ground round the user, over a warm pool with motes rising.
 * - sand: a twister of sand whirls round the user, fading fast after the end, with sand streaks spiralling up it; sand puffs rise
 *   and spread, streaks circle wide over the area, six big dust puffs circle and a sandy pool lies under it all.
 * - rain and hail: a cloud (drawCloud) gathers high in front of the user, its puffs drawing in over the first 20 frames; rain falls
 *   (72 streaks, splashing at the ground, over a dark pool with ripples) or hail (48 chunks that burst into flakes at the ground,
 *   over a frosty pool). Lite draws a little over half as many. Rain also adds a cool light.
 * For sun, rain and hail a stream (drawStream) runs from the user's head up to the sun or cloud for the first 26 frames and fades by
 * frame 40. The 2D move's lights and particles are hidden while the user has a use running.
 */
const weather = (opts = {}) => ({
    hideLights: (light, use) => !!use,
    hideParticles: (particle, use) => !!use,
    frame(use, kit) {
      const data = use.data,
        user = use.f,
        frame = kit.frame,
        fade = endProgress(use, kit, 50);
      if (
        fade >= 1 ||
        fade < 0 ||
        (use.live && ((data.g = kit.feet(user).setY(0)), (data.H = kit.H(user)), (data.Rf = user.radius || 12), (data.dir = aim(kit, use))),
        !data.g)
      )
        return;
      const base = data.g,
        height = data.H,
        grow = easeOut(use.age / 24),
        alpha = Math.min(1, use.age / 6) * (1 - fade * fade),
        spread = clamp01((use.age - 14) / 16),
        areaRadius = 60 + 60 * grow + 120 * easeOut(fade * 1.4),
        sky = vec3(base.x, height + 52 + 10 * grow, base.z),
        seed = use.seed,
        scale = Math.max(0.9, Math.min(1.5, height / 38));
      if (opts.kind === 'sun') {
        const sunPos = vec3(base.x, height + 46 + 14 * grow + 30 * fade, base.z),
          sunRadius = (6 + 7 * grow) * scale,
          streamAlpha = use.live ? Math.min(1, use.age / 4) * clamp01(1 - (use.age - 26) / 14) : 0;
        (drawStream(kit, kit.crown(user).add(vec3(0, 2, 0)), sunPos, SUN_COLORS, streamAlpha * alpha, use.age, scale),
          drawSun(kit, sunPos, sunRadius, frame, alpha, show(data.dir)),
          kit.flare(sunPos, sunRadius * 5 * (0.8 + 0.2 * Math.sin(frame * 0.3)), WHITE, SUN_COLORS[1], 0.35 * alpha, frame * 0.005));
        for (let i = 0; i < 6; i++) {
          const angle = i * 1.047 + frame * 0.01,
            beamEnd = vec3(base.x + Math.cos(angle) * areaRadius * 0.5, 0.5, base.z + Math.sin(angle) * areaRadius * 0.5);
          kit.tube(sunPos, beamEnd, 4 + 3 * Math.sin(frame * 0.1 + i), SUN_COLORS[1], SUN_COLORS[0], 0.1 * alpha * spread, {
            hot: 0.2,
            scroll: -2,
            erode: 0.4,
          });
        }
        kit.pool(vec3(base.x, 0.6, base.z), areaRadius * 0.7, SUN_COLORS[1], SUN_COLORS[3], 0.3 * alpha * spread, {
          add: true,
          erode: 0.45,
          scroll: 0.2,
        });
        for (let i = 0; i < 12; i++) {
          const rand = kit.rnd(seed, i),
            rise = (frame * (0.6 + 0.5 * rand) + rand * 60) % 60,
            angle = i * 0.52 + rand,
            reach = areaRadius * 0.6 * kit.rnd(seed, i + 30);
          kit.part(
            'dot',
            vec3(base.x + Math.cos(angle) * reach, rise, base.z + Math.sin(angle) * reach),
            1.6,
            SUN_COLORS[2],
            SUN_COLORS[0],
            0.8 * alpha * spread * (1 - rise / 60),
            {
              add: true,
            },
          );
        }
        kit.light(vec3(base.x, height + 30, base.z), SUN_COLORS[1], 1 * alpha, 220);
        return;
      }
      const cloudColors = CLOUD_COLORS[opts.kind],
        cloudRadius = (20 + 22 * grow) * scale * (1 + 0.3 * easeOut(fade * 1.4));
      if (opts.kind === 'sand') {
        {
          const twisterAlpha = (use.live ? Math.min(1, use.age / 10) : 1 - clamp01(fade * 3)) * alpha,
            twisterHeight = height * 1.6 + 40,
            twisterRadius = data.Rf + 6;
          if (twisterAlpha > 0.02) {
            (kit.cone(
              vec3(base.x, twisterHeight + 2, base.z),
              DOWN,
              twisterRadius * 2.6,
              twisterHeight,
              darken(SAND_COLORS[0], 0.15),
              SAND_COLORS[1],
              0.6 * twisterAlpha,
              {
                add: false,
                scroll: 3,
                erode: 0.45,
                hot: 0,
                tileU: 2,
              },
            ),
              kit.cone(
                vec3(base.x, twisterHeight * 0.85, base.z),
                DOWN,
                twisterRadius * 2,
                twisterHeight * 0.85,
                SAND_COLORS[1],
                darken(SAND_COLORS[1], 0.4),
                0.45 * twisterAlpha,
                {
                  add: false,
                  scroll: 4.5,
                  erode: 0.55,
                  hot: 0,
                  tileU: 1.5,
                },
              ));
            for (let i = 0; i < 14; i++) {
              const phase = (frame * 0.02 + i / 14) % 1,
                angle = frame * 0.25 + i * 2.1 + phase * 6,
                reach = twisterRadius * (1 + 1.6 * phase),
                rise = 3 + twisterHeight * phase;
              kit.streak(
                vec3(base.x + Math.cos(angle) * reach, rise, base.z + Math.sin(angle) * reach),
                vec3(-Math.sin(angle), 0.25, Math.cos(angle)).normalize(),
                18 + 10 * phase,
                2,
                [255, 220, 150],
                SAND_COLORS[1],
                0.85 * twisterAlpha * Math.sin(phase * Math.PI),
              );
            }
          }
        }
        for (let i = 0; i < 22; i++) {
          const rand = kit.rnd(seed, i),
            phase = (frame * 0.012 * (0.8 + 0.4 * rand) + rand) % 1,
            rise = phase * (height * 1.6 + 30),
            angle = frame * 0.16 + i * 1.7,
            reach = (data.Rf + 6 + rise * 0.45) * (1 + 1.5 * spread * rand);
          kit.puff(
            vec3(base.x + Math.cos(angle) * reach, rise + 3, base.z + Math.sin(angle) * reach),
            (7 + 8 * phase) * scale,
            SAND_COLORS[0],
            SAND_COLORS[1],
            0.8 * alpha * Math.min(1, phase * 5) * (1 - phase),
            0.2 + 0.5 * phase,
            i + frame * 0.02,
          );
        }
        for (let i = 0; i < 18; i++) {
          const rand = kit.rnd(seed, i + 50),
            reachRand = kit.rnd(seed, i + 80),
            angle = frame * (0.05 + 0.04 * rand) + i * 0.35,
            reach = areaRadius * (0.3 + 0.7 * reachRand),
            streakY = 3 + 30 * rand;
          kit.streak(
            vec3(base.x + Math.cos(angle) * reach, streakY, base.z + Math.sin(angle) * reach),
            vec3(-Math.sin(angle), 0, Math.cos(angle)),
            26 + 16 * reachRand,
            2,
            [255, 214, 140],
            SAND_COLORS[1],
            0.8 * alpha * spread,
          );
        }
        for (let i = 0; i < 6; i++) {
          const angle = frame * 0.03 + i * 1.047,
            reach = areaRadius * 0.6;
          kit.puff(
            vec3(base.x + Math.cos(angle) * reach, 8, base.z + Math.sin(angle) * reach),
            16 * scale,
            SAND_COLORS[0],
            SAND_COLORS[1],
            0.45 * alpha * spread,
            0.3,
            i + frame * 0.01,
          );
        }
        kit.pool(vec3(base.x, 0.6, base.z), areaRadius * 0.5, SAND_COLORS[0], SAND_COLORS[1], 0.4 * alpha, {
          erode: 0.4,
          scroll: 0.5,
        });
        return;
      }
      const cloudPos = vec3(base.x, sky.y, base.z).addScaledVector(data.dir, 34 + 20 * grow);
      if (
        (drawCloud(kit, cloudPos, cloudRadius * (0.6 + 0.4 * grow), seed, alpha * (1 - easeOut(fade * 1.6)), frame, cloudColors),
        use.age < 20)
      )
        for (let i = 0; i < 6; i++) {
          const angle = i * 1.047 + seed,
            reach = cloudRadius * (3 - 2 * grow);
          kit.puff(
            vec3(base.x + Math.cos(angle) * reach, sky.y + 4, base.z + Math.sin(angle) * reach),
            cloudRadius * 0.35,
            cloudColors[0],
            cloudColors[1],
            0.7 * alpha * (1 - grow),
            0.2,
            i,
          );
        }
      {
        const streamAlpha = use.live ? Math.min(1, use.age / 4) * clamp01(1 - (use.age - 26) / 14) : 0;
        drawStream(
          kit,
          kit.crown(user).add(vec3(0, 2, 0)),
          cloudPos.clone().add(vec3(0, -cloudRadius * 0.2, 0)),
          opts.kind === 'rain'
            ? [
                [70, 140, 255],
                [160, 210, 255],
              ]
            : [
                [110, 190, 255],
                [200, 236, 255],
              ],
          streamAlpha * alpha,
          use.age,
          scale,
        );
      }
      opts.kind === 'rain' && kit.light(vec3(base.x, sky.y - 10, base.z), [140, 170, 230], 0.4 * alpha, 150);
      const drops = ((opts.kind === 'rain' ? 72 : 48) * (kit.lite ? 0.55 : 1)) | 0,
        fallRadius = Math.min(areaRadius * 1.4, cloudRadius * 1.3 + 110 * spread + 120 * easeOut(fade * 1.4)),
        topY = sky.y - 6;
      for (let i = 0; i < drops; i++) {
        const rand = kit.rnd(seed, i + 100),
          reachRand = kit.rnd(seed, i + 200),
          angle = rand * TAU,
          reach = fallRadius * Math.sqrt(reachRand),
          dropX = base.x + Math.cos(angle) * reach,
          dropZ = base.z + Math.sin(angle) * reach,
          speed = opts.kind === 'rain' ? 4.6 : 3,
          dropY = topY - ((frame * speed * (0.8 + 0.4 * rand) + reachRand * topY) % topY),
          dropAlpha = alpha * spread;
        if (dropAlpha <= 0.02) break;
        opts.kind === 'rain'
          ? (kit.streak(vec3(dropX, dropY, dropZ), DOWN, 16, 1.4, [200, 224, 255], WATER_COLORS[0], 0.8 * dropAlpha),
            dropY < 7 &&
              (kit.part('drop', vec3(dropX + 1.5, 2 + (7 - dropY) * 0.5, dropZ), 1.6, [230, 244, 255], WATER_COLORS[0], 0.8 * dropAlpha, {
                add: false,
              }),
              kit.part('drop', vec3(dropX - 1.5, 1.5 + (7 - dropY) * 0.3, dropZ), 1.2, [230, 244, 255], WATER_COLORS[0], 0.7 * dropAlpha, {
                add: false,
              })))
          : (dropY > 3
              ? kit.part('chunk', vec3(dropX, dropY, dropZ), 2.6, HAIL_COLORS[0], HAIL_COLORS[1], dropAlpha, {
                  add: false,
                  rot: frame * 0.2 + i,
                })
              : kit.part('snow', vec3(dropX, 2, dropZ), 3.4 * (1 - dropY / 3) + 1, WHITE, ICE_COLORS[0], 0.8 * dropAlpha, {
                  add: true,
                  rot: i,
                }),
            i % 4 === 0 && kit.streak(vec3(dropX, dropY + 6, dropZ), DOWN, 9, 1, WHITE, ICE_COLORS[0], 0.5 * dropAlpha));
      }
      if (opts.kind === 'rain') {
        kit.pool(vec3(base.x, 0.5, base.z), fallRadius * 0.9, [80, 120, 180], [30, 50, 90], 0.35 * alpha * spread, {
          erode: 0.4,
          scroll: 0.3,
        });
        for (let i = 0; i < 3; i++) {
          const phase = (frame * 0.03 + i / 3) % 1;
          kit.wave(
            vec3(base.x + kit.srnd(seed, i) * fallRadius * 0.4, 0.8, base.z + kit.srnd(seed, i + 5) * fallRadius * 0.4),
            4 + 16 * phase,
            WATER_COLORS[1],
            WATER_COLORS[0],
            0.6 * alpha * spread * (1 - phase),
          );
        }
      } else
        kit.pool(vec3(base.x, 0.5, base.z), fallRadius * 0.7, [220, 236, 255], [120, 160, 210], 0.3 * alpha * spread, {
          erode: 0.55 - 0.15 * spread,
          scroll: 0.1,
        });
    },
  }),
  // Tailwind.
  WIND_COLORS = [
    [190, 226, 255],
    [236, 248, 255],
    [255, 255, 255],
    [110, 160, 230],
  ],
  /**
   * Tailwind: while the move is live it keeps the user's spot, aim, height and radius. Thirty wind streaks (every third with a
   * wisp) blow along the aim through a 180-long lane round the user that widens over 20 frames, and three arrow marks slide along
   * the ground the same way. Streaks also pour forward from the user's wings (wingPoints; else two points beside its body), which
   * leave trails (not on lite) and glow, until the fade is 60% done. Eight wisps circle the user at rising heights. Everything
   * fades over 30 frames after the end. Lights and particles are hidden as for wall.
   */
  TAILWIND = {
    hideLights: () => true,
    hideParticles: (particle, use) => !!use,
    frame(use, kit) {
      const data = use.data,
        user = use.f,
        frame = kit.frame,
        fade = endProgress(use, kit, 30);
      if (
        fade >= 1 ||
        fade < 0 ||
        (use.live && ((data.g = kit.feet(user).setY(0)), (data.dir = aim(kit, use)), (data.H = kit.H(user)), (data.Rf = user.radius || 12)),
        !data.g)
      )
        return;
      const base = data.g,
        dir = data.dir,
        side = perp(dir),
        alpha = Math.min(1, use.age / 8) * (1 - fade),
        spread = 50 + data.Rf * 2,
        laneLength = 180,
        widen = easeOut(use.age / 20);
      for (let i = 0; i < 30; i++) {
        const rand = kit.rnd(use.seed, i),
          lengthRand = kit.rnd(use.seed, i + 40),
          phase = (frame * 0.018 * (0.8 + 0.5 * rand) + lengthRand) % 1,
          point = base
            .clone()
            .addScaledVector(dir, (phase - 0.45) * laneLength)
            .addScaledVector(side, kit.srnd(use.seed, i + 80) * spread * widen)
            .add(vec3(0, 3 + rand * (data.H * 1.4 + 10), 0)),
          strength = alpha * Math.min(1, phase * 5) * Math.min(1, (1 - phase) * 5);
        (kit.streak(point, dir, 26 + 20 * lengthRand, 1.4 + rand, WIND_COLORS[2], WIND_COLORS[0], 0.75 * strength),
          i % 3 === 0 &&
            kit.part('wisp', point.clone().addScaledVector(dir, -12), 7, WIND_COLORS[1], WIND_COLORS[3], 0.5 * strength, {
              add: true,
              w: 30,
              h: 8,
              axis: dir,
            }));
      }
      for (let i = 0; i < 3; i++) {
        const phase = (frame * 0.02 + i / 3) % 1,
          tip = base
            .clone()
            .addScaledVector(dir, (phase - 0.4) * laneLength)
            .setY(1.2),
          strength = alpha * Math.min(1, phase * 4) * Math.min(1, (1 - phase) * 4);
        for (const sideSign of [-1, 1])
          kit.crack(
            tip
              .clone()
              .addScaledVector(dir, -12)
              .addScaledVector(side, sideSign * 16),
            tip,
            4,
            WIND_COLORS[1],
            WIND_COLORS[0],
            0.8 * strength,
            {
              add: true,
              hot: 0.6,
              scroll: 1.5,
            },
          );
      }
      if (use.live || fade < 0.6) {
        const wings = wingPoints(kit, user),
          body = kit.body(user),
          across = perp(dir);
        (
          wings || [
            body
              .clone()
              .addScaledVector(across, -data.Rf * 1.1)
              .add(vec3(0, data.H * 0.3, 0)),
            body
              .clone()
              .addScaledVector(across, data.Rf * 1.1)
              .add(vec3(0, data.H * 0.3, 0)),
          ]
        ).forEach((anchor, index) => {
          (kit.lite || kit.trail(`tw${use.id}_${index}`, anchor, 3.2, WIND_COLORS[1], WIND_COLORS[3], 14),
            kit.flare(anchor, 4, WIND_COLORS[2], WIND_COLORS[0], 0.5 * alpha, frame * 0.1 + index));
          for (let i = 0; i < 5; i++) {
            const phase = (frame * 0.045 + i / 5 + index * 0.1) % 1,
              point = anchor
                .clone()
                .addScaledVector(dir, (phase - 0.1) * 90)
                .add(vec3(0, -phase * 6, 0))
                .addScaledVector(across, (index ? 1 : -1) * phase * 10),
              strength = alpha * Math.min(1, phase * 6) * (1 - phase);
            (kit.streak(point, dir, 22 + 14 * phase, 1.6 + phase, WIND_COLORS[2], WIND_COLORS[0], 0.85 * strength),
              i % 2 === 0 &&
                kit.part('wisp', point.clone().addScaledVector(dir, -10), 6, WIND_COLORS[1], WIND_COLORS[3], 0.55 * strength, {
                  add: true,
                  w: 24,
                  h: 7,
                  axis: dir,
                }));
          }
        });
      }
      for (let i = 0; i < 8; i++) {
        const angle = frame * 0.14 + i * 0.785,
          reach = data.Rf * 1.4 + 6,
          wispY = data.H * (0.2 + 0.1 * i);
        kit.part(
          'wisp',
          vec3(base.x + Math.cos(angle) * reach, wispY, base.z + Math.sin(angle) * reach),
          6,
          WIND_COLORS[1],
          WIND_COLORS[3],
          0.5 * alpha,
          {
            add: true,
            w: 18,
            h: 6,
            axis: vec3(-Math.sin(angle), 0.3, Math.cos(angle)),
          },
        );
      }
    },
  },
  // Follow Me's arrow and ripples.
  CORAL_COLORS = [
    [255, 80, 80],
    [255, 180, 170],
    [255, 240, 236],
    [160, 20, 30],
  ],
  /**
   * Follow Me: a spotlight falls on the user (a faint amber cone of light, a pool and a light over it), a red arrow bobs over its head
   * pointing down at it, and three red ripples close in on it along the ground. It fades in over 8 frames and out over 16 after the
   * end. The 2D move's lights and particles are hidden.
   */
  FOLLOW_ME = {
    hideLights: () => true,
    hideParticles: () => true,
    frame(use, kit) {
      const user = use.f,
        frame = kit.frame,
        fade = endProgress(use, kit, 16);
      if (fade >= 1 || fade < 0) return;
      const { c: centre, base: base, H: height, g: ground } = fighterPoints(kit, user),
        radius = (user.radius || 12) * 1.4 + 6,
        alpha = Math.min(1, use.age / 8) * (1 - fade),
        scale = userSizeOf(kit, user),
        quat = cameraQuat(kit, kit.body(user)),
        right = vec3(1, 0, 0).applyQuaternion(quat);
      (kit.cone(ground, null, radius * 1.3, height * 2.6 + 80, AMBER_COLORS[1], AMBER_COLORS[0], 0.13 * alpha, {
        scroll: -1,
        erode: 0.5,
        hot: 0,
      }),
        kit.pool(ground, radius * 1.3, AMBER_COLORS[1], AMBER_COLORS[0], 0.45 * alpha, {
          add: true,
          erode: 0.3,
        }),
        kit.light(vec3(centre.x, base + height + 30, centre.z), AMBER_COLORS[1], 0.9 * alpha, 140));
      const arrowTip = vec3(centre.x, base + height + 10 + 4 * Math.abs(Math.sin(frame * 0.15)), centre.z),
        arm = 7 * scale;
      for (const sideSign of [-1, 1])
        kit.tube(
          arrowTip
            .clone()
            .addScaledVector(right, sideSign * arm)
            .add(vec3(0, arm, 0)),
          arrowTip,
          2.2 * scale,
          CORAL_COLORS[1],
          CORAL_COLORS[0],
          alpha,
          {
            hot: 0.6,
            tileU: 0.5,
          },
        );
      (kit.tube(
        arrowTip.clone().add(vec3(0, arm * 0.4, 0)),
        arrowTip.clone().add(vec3(0, arm * 2.2, 0)),
        2 * scale,
        CORAL_COLORS[1],
        CORAL_COLORS[0],
        alpha,
        {
          hot: 0.6,
          tileU: 0.5,
        },
      ),
        kit.bloom(arrowTip, 10 * scale, CORAL_COLORS[0], 0.25 * alpha));
      for (let i = 0; i < 3; i++) {
        const phase = (use.age * 0.03 + i / 3) % 1;
        kit.wave(vec3(ground.x, 0.8, ground.z), radius * (1 + 5 * (1 - phase)), CORAL_COLORS[1], CORAL_COLORS[0], 0.7 * alpha * phase, {
          erode: 0.2 + 0.4 * (1 - phase),
        });
      }
    },
  };
/**
 * A splash on the ground at pos: count drops leap up and fall back over 28 frames (hidden once they reach the ground), and a ripple
 * and wet pool spread over 20 frames.
 */
function splashBurst(kit, pos, radius, count = 12) {
  const base = vec3(pos.x, 1.5, pos.z);
  (kit.spawn(28, (progress, age, seed) => {
    for (let i = 0; i < count; i++) {
      const angle = kit.rnd(seed, i) * TAU,
        rand = kit.rnd(seed, i + 20),
        speed = 2 + 1.5 * kit.rnd(seed, i + 40),
        dir = vec3(Math.cos(angle) * (0.5 + 0.5 * rand), 0.9 + 0.8 * rand, Math.sin(angle) * (0.5 + 0.5 * rand)),
        drop = base.clone().addScaledVector(dir, speed * age * 0.6);
      ((drop.y -= 0.17 * age * age * 0.5),
        !(drop.y < 0.8) &&
          kit.part(i % 3 ? 'drop' : 'dot', drop, 1.8 + kit.rnd(seed, i + 60), [236, 248, 255], WATER_COLORS[0], 1 - progress * progress, {
            add: false,
          }));
    }
  }),
    kit.spawn(20, (progress) => {
      (kit.wave(vec3(pos.x, 0.8, pos.z), radius * (0.8 + 1.6 * easeOut(progress)), WATER_COLORS[1], WATER_COLORS[0], 0.8 * (1 - progress), {
        erode: progress * 0.5,
      }),
        kit.pool(vec3(pos.x, 0.6, pos.z), radius * 1.4, WATER_COLORS[0], WATER_COLORS[3], 0.5 * (1 - progress), {
          erode: 0.3 + 0.4 * progress,
        }));
    }));
}
/**
 * Splash: while the move is live five drops circle the user, a big splash (splashBurst) bursts when it lands from more than 3 up,
 * and a small one (8 drops) every 19 frames while it stays on the ground. At the end a single drop slides down from over its head
 * for 30 frames, fading. The 2D move's lights and particles are hidden.
 */
const SPLASH = {
    hideLights: () => true,
    hideParticles: () => true,
    frame(use, kit) {
      const data = use.data,
        user = use.f,
        frame = kit.frame;
      if (!use.live) return;
      const jump = user.z || 0,
        feet = kit.feet(user).setY(0),
        radius = (user.radius || 12) * 1.2;
      jump > 3
        ? (data.air = true)
        : data.air
          ? ((data.air = false), (data.last = frame), splashBurst(kit, feet, radius))
          : frame - (data.last ?? -99) > 18 && ((data.last = frame), splashBurst(kit, feet, radius, 8));
      for (let i = 0; i < 5; i++) {
        const angle = i * 1.257 + frame * 0.08;
        kit.part(
          'drop',
          vec3(feet.x + Math.cos(angle) * radius, Math.max(0, jump) + kit.H(user) * 0.6, feet.z + Math.sin(angle) * radius),
          1.6,
          [236, 248, 255],
          WATER_COLORS[0],
          0.6,
          {
            add: false,
          },
        );
      }
    },
    end(use, kit) {
      const user = use.f,
        dropStart = kit.head(user).add(vec3(0, 10, 0));
      kit.spawn(30, (progress) =>
        kit.part('drop', dropStart.clone().add(vec3(0, -10 * progress, 0)), 3, [236, 248, 255], WATER_COLORS[0], 1 - progress, {
          add: false,
        }),
      );
    },
  },
  /**
   * Sleep Talk: Zs drift up from the sleeping user (sleepZs) and a thought bubble hangs beside its head, joined by three small
   * bubbles, with four dots circling in it in a move type's colours that change every 12 frames (fire, water, electric, grass,
   * psychic, fighting). It fades in over 6 frames and out over 14 after the end. The 2D move's lights and particles are hidden.
   */
  SLEEP_TALK = {
    hideLights: () => true,
    hideParticles: () => true,
    frame(use, kit) {
      const user = use.f,
        frame = kit.frame,
        fade = endProgress(use, kit, 14);
      if (fade >= 1 || fade < 0) return;
      const alpha = Math.min(1, use.age / 6) * (1 - fade),
        quat = cameraQuat(kit, kit.head(user)),
        right = vec3(1, 0, 0).applyQuaternion(quat),
        scale = userSizeOf(kit, user),
        head = kit.head(user);
      sleepZs(kit, user, quat, use.age, alpha);
      const bubble = head
        .clone()
        .addScaledVector(right, -14 * scale)
        .add(vec3(0, 18 * scale, 0));
      kit.orb(bubble, [12 * scale, 9 * scale, 6 * scale], [236, 240, 255], [170, 180, 230], 0.9 * alpha, {
        add: false,
        q: quat,
        hot: 0.1,
        scroll: 0.2,
      });
      for (let i = 0; i < 3; i++)
        kit.orb(
          head
            .clone()
            .addScaledVector(right, -(4 + i * 3) * scale)
            .add(vec3(0, (6 + i * 3.5) * scale, 0)),
          (1 + i * 0.6) * scale,
          [236, 240, 255],
          [170, 180, 230],
          0.9 * alpha,
          {
            add: false,
            hot: 0,
          },
        );
      const typeName = ['fire', 'water', 'electric', 'grass', 'psychic', 'fighting'][Math.floor(use.age / 12) % 6],
        palette = paletteOf(typeName);
      for (let i = 0; i < 4; i++) {
        const angle = frame * 0.2 + i * 1.57;
        kit.part(
          'dot',
          bubble
            .clone()
            .addScaledVector(right, Math.cos(angle) * 6 * scale)
            .add(vec3(0, Math.sin(angle) * 4 * scale, 0))
            .addScaledVector(vec3(0, 0, 1).applyQuaternion(quat), 6.5 * scale),
          2 * scale,
          palette[1],
          palette[0],
          alpha,
          {
            add: true,
          },
        );
      }
    },
  },
  // Dragon Dance's aura (drawAura): a purple sheath and streaks and eight blue-to-purple flames.
  DRAGON_DANCE_AURA = {
    ca: PURPLE_COLORS[0],
    cb: PURPLE_COLORS[3],
    la: ROYAL_BLUE_COLORS[1],
    lb: PURPLE_COLORS[3],
    sa: PURPLE_COLORS[2],
    sb: PURPLE_COLORS[0],
    n: 8,
  },
  // drawAura colours from a palette: the sheath [0]/[3], the flames [1]/[0] and the streaks [2]/[0], then overrides.
  auraOf = (palette, overrides = {}) => ({
    ca: palette[0],
    cb: palette[3],
    la: palette[1],
    lb: palette[0],
    sa: palette[2],
    sb: palette[0],
    ...overrides,
  }),
  // Chevron columns (chevrons' columnColors): three columns of the same pair ([0] is the pair alone).
  VIOLET_CHEVRONS = [
    [
      [200, 90, 255],
      [236, 190, 255],
    ],
    [
      [200, 90, 255],
      [236, 190, 255],
    ],
    [
      [200, 90, 255],
      [236, 190, 255],
    ],
  ],
  GREEN_CHEVRONS = [
    [
      [100, 220, 140],
      [190, 255, 210],
    ],
    [
      [100, 220, 140],
      [190, 255, 210],
    ],
    [
      [100, 220, 140],
      [190, 255, 210],
    ],
  ],
  YELLOW_CHEVRONS = [
    [
      [255, 230, 80],
      [255, 246, 190],
    ],
    [
      [255, 230, 80],
      [255, 246, 190],
    ],
    [
      [255, 230, 80],
      [255, 246, 190],
    ],
  ],
  ORANGE_CHEVRONS = [
    [
      [255, 160, 60],
      [255, 220, 160],
    ],
    [
      [255, 160, 60],
      [255, 220, 160],
    ],
    [
      [255, 160, 60],
      [255, 220, 160],
    ],
  ],
  // The 42 moves. Each sig function above describes the move's own look; the builders (power, heal, dome, wall, weather) add the
  // rest.
  CUSTOM = {
    // Stat boosts (power) with their sigs. Dragon Dance: purple aura, a bigger finale, one row of red, yellow and red chevrons.
    'Dragon Dance': power({
      colors: PURPLE_COLORS,
      aura: DRAGON_DANCE_AURA,
      ring: [PURPLE_COLORS[1], PURPLE_COLORS[3]],
      flash: PURPLE_COLORS,
      rimC: PURPLE_COLORS,
      big: 1.2,
      sig: drawDragonDance,
      upCols: [RED_COLORS, YELLOW_CHEVRONS[0], RED_COLORS],
    }),
    // Violet aura with dark puffs instead of a sheath; two rows of violet chevrons.
    'Nasty Plot': power({
      colors: VIOLET_COLORS,
      aura: auraOf(VIOLET_COLORS, {
        dark: SHADOW_VIOLET_COLORS,
        n: 6,
      }),
      ring: [VIOLET_COLORS[1], VIOLET_COLORS[3]],
      sig: drawNastyPlot,
      up: 2,
      upCols: VIOLET_CHEVRONS,
    }),
    // Soft pink aura with four flames; one row of violet, green and violet chevrons.
    'Calm Mind': power({
      colors: PINK_COLORS,
      rimK: 0.6,
      aura: auraOf(PINK_COLORS, {
        n: 4,
        sheath: 0.6,
      }),
      ring: [PERIWINKLE_COLORS[1], PERIWINKLE_COLORS[0]],
      sig: drawCalmMind,
      upCols: [VIOLET_CHEVRONS[0], GREEN_CHEVRONS[0], VIOLET_CHEVRONS[0]],
    }),
    // Faint steel aura, a smaller finale; two rows of orange chevrons.
    'Iron Defense': power({
      colors: IRON_COLORS,
      flash: IRON_COLORS,
      big: 0.85,
      lightK: 0.45,
      rimK: 0.4,
      aura: auraOf(IRON_COLORS, {
        n: 4,
        sheath: 0.3,
      }),
      ring: [IRON_COLORS[1], IRON_COLORS[0]],
      sig: drawIronDefense,
      up: 2,
      upCols: ORANGE_CHEVRONS,
    }),
    // Orange aura; no chevrons.
    'Focus Energy': power({
      colors: FOCUS_COLORS,
      rimK: 0.4,
      lightK: 0.6,
      aura: auraOf(FOCUS_COLORS, {
        n: 5,
        sheath: 0.35,
      }),
      ring: [FOCUS_COLORS[1], FOCUS_COLORS[0]],
      sig: drawFocusEnergy,
      up: 0,
    }),
    // Orange flames with no sheath; the shell breaks at the finale (breakShell); two rows of red, violet and yellow chevrons
    // rise and one row of blue falls.
    'Shell Smash': power({
      colors: ORANGE_COLORS,
      rimK: 0.5,
      aura: auraOf(ORANGE_COLORS, {
        n: 3,
        sheath: 0,
      }),
      ring: [ORANGE_COLORS[1], ORANGE_COLORS[3]],
      sig: drawShellSmash,
      fin: breakShell,
      up: 2,
      upCols: [RED_COLORS, VIOLET_CHEVRONS[0], YELLOW_CHEVRONS[0]],
      down: 1,
      downCols: [BLUE_COLORS, BLUE_COLORS],
    }),
    // Lavender aura with dark puffs; one row of red and orange chevrons rises and one blue row falls.
    Curse: power({
      colors: LAVENDER_COLORS,
      flashK: 0.6,
      rimK: 0.6,
      aura: auraOf(LAVENDER_COLORS, {
        dark: GLOOM_COLORS,
        n: 6,
      }),
      ring: [LAVENDER_COLORS[1], LAVENDER_COLORS[3]],
      sig: drawCurse,
      upCols: [RED_COLORS, ORANGE_CHEVRONS[0]],
      down: 1,
      downCols: [
        [
          [60, 130, 255],
          [170, 210, 255],
        ],
      ],
    }),
    // Dragon aura with gold flames; one row of five rainbow chevrons.
    'Clangorous Soul': power({
      colors: GOLD_COLORS,
      flash: [
        [236, 170, 40],
        [255, 214, 110],
        [255, 240, 190],
        [140, 80, 10],
      ],
      rimK: 0.5,
      aura: auraOf(DRAGON_COLORS, {
        la: GOLD_COLORS[1],
        lb: GOLD_COLORS[0],
      }),
      ring: [GOLD_COLORS[1], DRAGON_COLORS[0]],
      sig: drawClangorousSoul,
      upCols: RAINBOW_CHEVRONS,
    }),
    // Electric aura, a smaller finale; no chevrons.
    'Magnet Rise': power({
      colors: ELECTRIC_COLORS,
      flash: [
        [250, 196, 30],
        [255, 226, 110],
        [255, 244, 190],
        [150, 96, 0],
      ],
      big: 0.8,
      rimK: 0.3,
      flashK: 0.45,
      lightK: 0.45,
      aura: auraOf(ELECTRIC_COLORS, {
        n: 4,
        sheath: 0.5,
      }),
      ring: [ELECTRIC_COLORS[1], ELECTRIC_COLORS[3]],
      sig: drawMagnetRise,
      up: 0,
    }),
    // Blue aura, a smaller finale; one pale blue chevron.
    'Double Team': power({
      colors: AZURE_COLORS,
      rimK: 0.3,
      flashK: 0.25,
      big: 0.8,
      flash: [
        [40, 80, 220],
        [90, 140, 250],
        [170, 200, 255],
        [14, 28, 110],
      ],
      aura: auraOf(AZURE_COLORS, {
        n: 4,
        sheath: 0.5,
      }),
      ring: [AZURE_COLORS[1], AZURE_COLORS[3]],
      sig: drawDoubleTeam,
      upCols: [
        [
          [150, 200, 255],
          [220, 236, 255],
        ],
      ],
    }),
    // Cosmic aura; one row of orange and green chevrons.
    'Cosmic Power': power({
      colors: COSMIC_COLORS,
      rimK: 0.5,
      flashK: 0.6,
      aura: auraOf(COSMIC_COLORS, {
        n: 4,
        sheath: 0.5,
      }),
      ring: [COSMIC_COLORS[1], COSMIC_COLORS[3]],
      sig: drawCosmicPower,
      upCols: [ORANGE_CHEVRONS[0], GREEN_CHEVRONS[0]],
    }),
    // Pale blue aura; two rows of green chevrons.
    Amnesia: power({
      colors: PALE_BLUE_COLORS,
      rimK: 0.4,
      flashK: 0.6,
      aura: auraOf(PALE_BLUE_COLORS, {
        n: 4,
        sheath: 0.4,
      }),
      ring: [PALE_BLUE_COLORS[1], PALE_BLUE_COLORS[3]],
      sig: drawAmnesia,
      up: 2,
      upCols: GREEN_CHEVRONS,
    }),
    // Steel aura with amber flames; two rows of red and yellow chevrons.
    'Shift Gear': power({
      colors: IRON_COLORS,
      flashK: 0.6,
      rimK: 0.5,
      lightK: 0.6,
      aura: auraOf(paletteOf('steel'), {
        la: [255, 200, 120],
        lb: [220, 120, 40],
        n: 5,
      }),
      ring: [STEEL_COLORS[1], STEEL_COLORS[3]],
      sig: drawShiftGear,
      up: 2,
      upCols: [RED_COLORS, YELLOW_CHEVRONS[0]],
    }),
    // Butterfly aura; one row of violet, green and yellow chevrons.
    'Quiver Dance': power({
      colors: BUTTERFLY_COLORS,
      rimK: 0.5,
      aura: auraOf(BUTTERFLY_COLORS, {
        la: WING_COLORS[0],
        lb: BUTTERFLY_COLORS[0],
      }),
      ring: [WING_COLORS[0], BUTTERFLY_COLORS[3]],
      sig: drawQuiverDance,
      upCols: [VIOLET_CHEVRONS[0], GREEN_CHEVRONS[0], YELLOW_CHEVRONS[0]],
    }),
    // Sky blue aura; two rows of yellow chevrons.
    Agility: power({
      colors: SKY_COLORS,
      rimK: 0.5,
      flashK: 0.55,
      aura: auraOf(SKY_COLORS, {
        n: 4,
        sheath: 0.5,
      }),
      ring: [SKY_COLORS[1], SKY_COLORS[3]],
      sig: drawAgility,
      up: 2,
      upCols: YELLOW_CHEVRONS,
    }),
    // Steel aura; two rows of yellow chevrons.
    Autotomize: power({
      colors: IRON_COLORS,
      rimK: 0.5,
      aura: auraOf(IRON_COLORS, {
        n: 4,
        sheath: 0.5,
      }),
      ring: [IRON_COLORS[1], IRON_COLORS[0]],
      sig: drawAutotomize,
      up: 2,
      upCols: YELLOW_CHEVRONS,
    }),
    // Heals (heal) with their sigs; green bursts and an amber shaft unless set. Morning Sun: orange bursts.
    'Morning Sun': heal({
      sig: drawMorningSun,
      pulseC: [
        [255, 170, 40],
        [255, 216, 110],
        [255, 244, 210],
        [190, 90, 10],
      ],
    }),
    Recover: heal({
      sig: drawRecover,
    }),
    // Blue shaft.
    Roost: heal({
      sig: drawRoost,
      shaftC: [
        [120, 170, 250],
        [200, 224, 255],
      ],
    }),
    Synthesis: heal({
      sig: drawSynthesis,
    }),
    // Blue-violet shaft.
    Rest: heal({
      sig: drawRest,
      shaftC: [
        [110, 120, 240],
        [190, 200, 255],
      ],
    }),
    // Violet shaft and pink bursts.
    Moonlight: heal({
      sig: drawMoonlight,
      shaftC: [
        [190, 140, 240],
        [236, 210, 255],
      ],
      pulseC: [
        [230, 120, 200],
        [255, 190, 230],
        [255, 236, 248],
        [140, 40, 120],
      ],
    }),
    'Slack Off': heal({
      sig: drawSlackOff,
    }),
    // Pink shaft, ground ring and bursts.
    'Floral Healing': heal({
      sig: drawFloralHealing,
      ring: BLOSSOM_COLORS,
      shaftC: [
        [240, 120, 180],
        [255, 200, 230],
      ],
      pulseC: BLOSSOM_COLORS,
    }),
    // No shaft or halo.
    Ingrain: heal({
      sig: drawIngrain,
      shaft: false,
    }),
    // Domes (dome): Protect is a plain jade dome; the other two add their extra.
    Protect: dome({
      colors: JADE_COLORS,
    }),
    "King's Shield": dome({
      colors: ROYAL_COLORS,
      extra: drawKingsShield,
    }),
    'Spiky Shield': dome({
      colors: SPIKY_COLORS,
      extra: drawSpikyShield,
    }),
    // A honey-gold wall (wall).
    Reflect: wall({
      colors: HONEY_COLORS,
    }),
    // Defs of their own, described above.
    'Aurora Veil': AURORA_VEIL,
    'Mirror Coat': MIRROR_COAT,
    Counter: COUNTER,
    'Metal Burst': METAL_BURST,
    Substitute: SUBSTITUTE,
    // Weather (weather), one kind each.
    'Rain Dance': weather({
      kind: 'rain',
    }),
    'Sunny Day': weather({
      kind: 'sun',
    }),
    Sandstorm: weather({
      kind: 'sand',
    }),
    Hail: weather({
      kind: 'hail',
    }),
    // More defs of their own.
    Tailwind: TAILWIND,
    'Follow Me': FOLLOW_ME,
    Splash: SPLASH,
    'Sleep Talk': SLEEP_TALK,
  };
export { CUSTOM, auraOf, chevrons, dome, heal, power, wall, weather };
