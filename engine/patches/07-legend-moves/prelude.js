// Engine patch 07-legend-moves: legendaries' signature moves the PB Ranked engine does not have, drawn in its own procedural style.
//
// Secret Sword (Keldeo), as in the anime "Kyurem vs. the Sword of Justice": Keldeo's horn grows into a long blade of light and it
// cuts the target in one sweeping slash.
//   1. draw     facing the target, its horn lights up and a blade of light grows out of it, raised and cocked to one side; motes of
//               light stream into the blade, a ring of water light spreads under Keldeo
//   2. charge   it rushes in, leaving afterimages, until the target is within the blade's reach (the target is warned and may dodge)
//   3. slash    the blade sweeps across in a wide arc that leaves a crescent of light; as it crosses the target it cuts it: a line of
//               light across the target flares and fades, with a flash, spray, and streaks of light along the cut
//   4. sheathe  the blade shrinks back into the horn
// Its rules are the games': a special Fighting move of power 85. (The games' "it hits the target's Defense" has no counterpart in this
// engine, whose Psyshock and Psystrike do not have it either.)
//
// More moves, with helpers they share (pbLmMouth, pbLmStage, ...), are in signature-moves.js.
//
// The moves live on a hidden species, pbLegendMoves (as the engine's own moves of 11/27 live on rkMoves1127); a Pokémon's move pool
// names them "pbLegendMoves:<move>". The edit (edits.js) adds pbLegendMoves to the engine's species table next to rkMoves1127.

/** Blade colours [r, g, b]: a white-hot core in a pale cyan light with a blue aura, Keldeo's water. */
const PB_SS_COLORS = { core: [255, 255, 255], light: [196, 244, 255], aura: [80, 200, 255], deep: [36, 112, 224] };

/** Particle colour ramps (the engine's fx stops: [position, [r, g, b], alpha]). */
const PB_SS_STOPS = {
  light: [[0, [255, 255, 255], 1], [0.3, [196, 244, 255], 1], [0.7, [80, 200, 255], 0.9], [1, [36, 112, 224], 0]],
  water: [[0, [236, 250, 255], 1], [0.5, [120, 204, 255], 1], [1, [40, 120, 210], 0]],
};

/** The blade's length at full size, in the battle's units (Keldeo itself is about 30 tall). */
const PB_SS_BLADE = 64;

/** Phase lengths in ticks (60 a second): about 1.1 s in all, plus the hit's own pause. */
const PB_SS_TICKS = { draw: 26, charge: 16, slash: 10, sheathe: 14, rest: 8 };

const pbLmLerp = (a, b, t) => a + (b - a) * t;
const pbLmEaseOut = (t) => 1 - (1 - t) ** 3;
/** How grown a charging orb is on tick i of an n-tick gathering: steadily from nothing to full on the last tick (the user wants
 *  every charge to grow small to large through the whole charge; an ease-out made the orb pop in half grown). */
const pbLmChargeGrowth = (i, n) => Math.min(1, (i + 1) / n);
const pbLmRgba = ([r, g, b], a) => `rgba(${r},${g},${b},${Math.max(0, Math.min(1, a))})`;
const pbLmWrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const pbLmAngle = (from, to) => Math.atan2(to.y - from.y, to.x - from.x);
const pbLmDistance = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);
const pbLmBody = (f) => ({ x: f.x, y: f.y - f.z - f.bodyH * 0.5 }); // where a fighter's body is drawn (the engine's O())
const pbLmCanHit = (f) => !!f && !f.hidden && !f.fainted && !f.underground && !f.skyHide; // the engine's Qr()
const pbLmPose = (f, ...names) => names.find((name) => f.sp?.anims?.[name]) || 'Idle'; // the first pose its sprite has
/** A stable 0..1 noise, for flicker in drawing code (which must not use the battle's random numbers). */
const pbLmNoise = (n) => {
  const s = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return s - Math.floor(s);
};

/** Moves a fighter d along angle a, kept inside the arena. */
function pbLmStep(b, f, a, d) {
  f.x = Math.min(b.bounds.maxX, Math.max(b.bounds.minX, f.x + Math.cos(a) * d));
  f.y = Math.min(b.bounds.maxY, Math.max(b.bounds.minY, f.y + Math.sin(a) * d));
}

/** Where the horn is on screen: ahead of the body's centre, near the top of the head. */
function pbSsHorn(f, facing) {
  return { x: f.x + Math.cos(facing) * f.radius * 0.55, y: f.y + Math.sin(facing) * f.radius * 0.45 - f.z - f.bodyH * 0.8 };
}

/**
 * The blade's tip on screen.
 * @param {{x: number, y: number}} hilt  the horn
 * @param {number} facing  the way Keldeo faces (radians, on the ground)
 * @param {number} sweep  how far the blade is turned from that, along the ground (radians; the sign is the side)
 * @param {number} raise  how far it is tilted up off the ground (radians)
 * @param {number} length  its length
 */
function pbSsTip(hilt, facing, sweep, raise, length) {
  const a = facing + sweep, flat = Math.cos(raise) * length;
  return { x: hilt.x + Math.cos(a) * flat, y: hilt.y + Math.sin(a) * flat * 0.8 - Math.sin(raise) * length };
}

/** The blade of light from the horn (blade.H) to its tip (blade.T): aura, light and core, crackling along its edge. */
function pbSsDrawBlade(ctx, blade, t, glow) {
  if (blade.a <= 0.01) return;
  const { H, T } = blade, length = Math.hypot(T.x - H.x, T.y - H.y);
  if (length < 1) return;
  const half = 2.6 + 0.5 * Math.sin(t * 0.5);
  const shape = (w) => {
    ctx.beginPath();
    ctx.moveTo(0, -w * 0.55);
    ctx.lineTo(length * 0.8, -w);
    ctx.lineTo(length, 0);
    ctx.lineTo(length * 0.8, w);
    ctx.lineTo(0, w * 0.55);
    ctx.closePath();
  };
  ctx.save();
  ctx.translate(H.x, H.y);
  ctx.rotate(Math.atan2(T.y - H.y, T.x - H.x));
  ctx.globalCompositeOperation = 'lighter';
  for (const [w, color, a] of [[2.4, PB_SS_COLORS.aura, 0.35], [1.4, PB_SS_COLORS.light, 0.75], [0.55, PB_SS_COLORS.core, 1]]) {
    ctx.fillStyle = pbLmRgba(color, a * blade.a);
    shape(half * w);
    ctx.fill();
  }
  // Crackle: short jagged sparks that jump along the edge each few ticks.
  ctx.strokeStyle = pbLmRgba(PB_SS_COLORS.light, 0.9 * blade.a);
  ctx.lineWidth = 0.8;
  const frame = Math.floor(t / 3);
  for (let i = 0; i < 3; i++) {
    const at = length * (0.15 + 0.7 * pbLmNoise(frame * 7 + i)), side = pbLmNoise(frame * 13 + i) < 0.5 ? -1 : 1;
    ctx.beginPath();
    ctx.moveTo(at, side * half);
    ctx.lineTo(at + 3, side * (half + 2.5));
    ctx.lineTo(at + 5, side * (half + 1));
    ctx.lineTo(at + 8, side * (half + 3.5));
    ctx.stroke();
  }
  ctx.restore();
  glow(ctx, H.x, H.y, 9 + 2 * Math.sin(t * 0.4), PB_SS_COLORS.aura, 0.6 * blade.a);
  glow(ctx, T.x, T.y, 6, PB_SS_COLORS.light, 0.5 * blade.a);
}

/** The crescent the blade leaves as it sweeps: a band along the outer part of the blade, fading over 12 ticks. */
function pbSsDrawTrail(ctx, trail, now) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 1; i < trail.length; i++) {
    const p = trail[i - 1], q = trail[i], fade = Math.max(0, 1 - (now - q.t) / 12);
    if (fade <= 0) continue;
    for (const [from, color, a] of [[0.55, PB_SS_COLORS.aura, 0.35], [0.82, PB_SS_COLORS.light, 0.6]]) {
      ctx.fillStyle = pbLmRgba(color, a * fade);
      ctx.beginPath();
      ctx.moveTo(pbLmLerp(p.H.x, p.T.x, from), pbLmLerp(p.H.y, p.T.y, from));
      ctx.lineTo(p.T.x, p.T.y);
      ctx.lineTo(q.T.x, q.T.y);
      ctx.lineTo(pbLmLerp(q.H.x, q.T.x, from), pbLmLerp(q.H.y, q.T.y, from));
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();
}

/** The ring of water light under Keldeo as it draws the blade: two ellipses and four short spokes, turning slowly. */
function pbSsDrawRing(ctx, x, y, ring, t) {
  if (ring.a <= 0.01 || ring.r <= 1) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = pbLmRgba(PB_SS_COLORS.aura, 0.7 * ring.a);
  ctx.lineWidth = 1.4;
  for (const k of [1, 0.7]) {
    ctx.beginPath();
    ctx.ellipse(x, y, ring.r * k, ring.r * k * 0.5, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.strokeStyle = pbLmRgba(PB_SS_COLORS.light, 0.8 * ring.a);
  for (let i = 0; i < 4; i++) {
    const a = t * 0.03 + (i * Math.PI) / 2;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * ring.r * 0.75, y + Math.sin(a) * ring.r * 0.375);
    ctx.lineTo(x + Math.cos(a) * ring.r * 1.1, y + Math.sin(a) * ring.r * 0.55);
    ctx.stroke();
  }
  ctx.restore();
}

/** The cut on a hit: a line of light across the target that flares and fades, a flash, spray, and streaks of light along the cut. */
function pbSsImpact(b, target, facing, side, glow) {
  const rng = b.vrng, fx = b.fx, at = pbLmBody(target);
  // The cut runs across the way the blade travelled, tilted a little with the sweep.
  const cut = facing + (Math.PI / 2) * side + 0.35 * side, ux = Math.cos(cut), uy = Math.sin(cut) * 0.8, reach = target.radius + 16;
  b.visual({
    layer: 'top',
    life: 26,
    draw: (ctx, t, age) => {
      const k = age < 4 ? age / 4 : Math.max(0, 1 - (age - 4) / 22), grow = Math.min(1, (age + 1) / 3);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      for (const [w, color, a] of [[7, PB_SS_COLORS.aura, 0.4], [3.5, PB_SS_COLORS.light, 0.8], [1.4, PB_SS_COLORS.core, 1]]) {
        ctx.strokeStyle = pbLmRgba(color, a * k);
        ctx.lineWidth = w * (age < 4 ? 1 : 0.4 + 0.6 * k);
        ctx.beginPath();
        ctx.moveTo(at.x - ux * reach * grow, at.y - uy * reach * grow);
        ctx.lineTo(at.x + ux * reach * grow, at.y + uy * reach * grow);
        ctx.stroke();
      }
      ctx.restore();
      glow(ctx, at.x, at.y, 26 * k, PB_SS_COLORS.light, 0.5 * k);
    },
  });
  b.flash([210, 245, 255], 0.2, 6);
  b.sfx('skull_impact', 0.8, target.x, 0.9);
  b.sfx('splash', 0.7, target.x, 1.2);
  b.sfx('hit_heavy', 1, target.x, 0.85);
  fx.add({ x: target.x, y: target.y, life: 20, size: 6, size1: 56, stops: PB_SS_STOPS.light, shape: 'ring', layer: 'ground', width: 3, add: true, squash: 0.5 });
  for (let i = 0; i < 18; i++) {
    const along = rng.range(-1, 1) * reach, out = rng.sign(), speed = rng.range(2, 5);
    fx.add({
      x: at.x + ux * along,
      y: at.y + uy * along,
      vx: ux * out * speed + Math.cos(facing) * 1.5,
      vy: uy * out * speed + Math.sin(facing) * 1.2,
      drag: 0.08,
      life: rng.int(10, 20),
      size: rng.range(1.3, 2.2),
      stops: PB_SS_STOPS.light,
      shape: 'streak',
      stretch: 2.6,
      add: true,
      glow: 1,
    });
  }
  for (let i = 0; i < 22; i++) {
    const a = facing + rng.range(-1.2, 1.2), speed = rng.range(1, 3.2);
    fx.add({
      x: target.x,
      y: target.y,
      z: target.z + target.bodyH * 0.5,
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed * 0.6,
      vz: rng.range(1.5, 4.5),
      grav: 0.22,
      life: rng.int(22, 38),
      size: rng.range(1.2, 2.2),
      stops: PB_SS_STOPS.water,
      shape: 'px',
      glow: 1,
    });
  }
}

/**
 * Secret Sword's run(): see the top of this file.
 * @param {object} b  the battle
 * @param {object} user  Keldeo
 * @param {object} target  the foe it aims at
 * @param {object} move  the move (for b.hit and b.miss)
 * @param {{ glow: Function }} helpers  the engine's soft glow (its B())
 */
function* pbSecretSword(b, user, target, move, { glow }) {
  const rng = b.vrng, fx = b.fx, side = rng.range(0, 1) < 0.5 ? 1 : -1;
  let facing = pbLmAngle(user, target), sweep = -1.2 * side, raise = 0.95, length = 0;
  const blade = { H: pbSsHorn(user, facing), T: pbSsHorn(user, facing), a: 0 }, trail = [], ring = { a: 0, r: 0 };
  const place = () => {
    blade.H = pbSsHorn(user, facing);
    blade.T = pbSsTip(blade.H, facing, sweep, raise, length);
  };
  const turnToTarget = (k) => {
    if (pbLmCanHit(target)) facing += pbLmWrap(pbLmAngle(user, target) - facing) * k;
    user.face(facing);
  };
  const top = b.visual({ layer: 'top', draw: (ctx, t) => (pbSsDrawTrail(ctx, trail, b.tick), pbSsDrawBlade(ctx, blade, t, glow)) });
  const ground = b.visual({ layer: 'ground', draw: (ctx, t) => pbSsDrawRing(ctx, user.x, user.y, ring, t) });
  user.melee = true;
  try {
    // 1. draw
    user.play(pbLmPose(user, 'Charge', 'Idle'), { loop: true, speed: 0.8 });
    b.sfx('blade', 0.8, user.x, 0.7);
    b.sfx('beam_charge', 0.4, user.x, 1.4);
    for (let i = 0; i < PB_SS_TICKS.draw; i++) {
      turnToTarget(0.2);
      const k = pbLmEaseOut(Math.min(1, i / 18));
      length = PB_SS_BLADE * k;
      blade.a = Math.min(1, i / 4);
      ring.a = Math.min(1, i / 8);
      ring.r = 10 + 16 * k;
      place();
      if (i % 2 === 0)
        for (let n = 0; n < 2; n++) {
          const u = rng.range(0.2, 1), x = pbLmLerp(blade.H.x, blade.T.x, u), y = pbLmLerp(blade.H.y, blade.T.y, u);
          const a = rng.range(0, Math.PI * 2), r = rng.range(16, 30);
          fx.add({ x: x + Math.cos(a) * r, y: y + Math.sin(a) * r, vx: (-Math.cos(a) * r) / 10, vy: (-Math.sin(a) * r) / 10, life: 10, size: rng.range(1.2, 2), size1: 0.5, stops: PB_SS_STOPS.light, shape: 'px', add: false, glow: 1 });
        }
      if (i === 14) b.sfx('twinkle', 0.6, user.x, 1.2);
      b.dimT = 0.25 * Math.min(1, i / 10);
      yield;
    }
    // 2. charge
    ground.dead = true;
    b.threat(user, target, 'dash');
    b.sfx('dash', 0.8, user.x, 0.9);
    b.sfx('whirl', 0.6, user.x, 1.2);
    user.play(pbLmPose(user, 'Walk', 'Idle'), { loop: true, speed: 2 });
    for (let i = 0; i < PB_SS_TICKS.charge && pbLmCanHit(target) && pbLmDistance(user, target) > length * 0.85 + target.radius; i++) {
      turnToTarget(0.35);
      pbLmStep(b, user, facing, 6);
      user.kvx *= 0.5;
      user.kvy *= 0.5;
      if (i % 2 === 0) user.afterimage(PB_SS_COLORS.aura, 9);
      raise = pbLmLerp(raise, 0.5, 0.3);
      place();
      b.dimT = 0.3;
      yield;
    }
    // 3. slash: across from the side it was cocked to; the cut lands as the blade crosses the line to the target.
    user.play(pbLmPose(user, 'Attack', 'Idle'));
    b.sfx('slash', 1, user.x, 0.75);
    b.sfx('whirl', 0.8, user.x, 1.4);
    let crossed = false, dealt = 0;
    for (let i = 1; i <= PB_SS_TICKS.slash; i++) {
      const u = i / PB_SS_TICKS.slash, e = 0.5 - 0.5 * Math.cos(u * Math.PI);
      sweep = pbLmLerp(-1.25 * side, 1.45 * side, e);
      raise = pbLmLerp(0.5, 0.05, Math.min(1, u * 2));
      length = PB_SS_BLADE * (1 + 0.12 * Math.sin(u * Math.PI));
      pbLmStep(b, user, facing, 2.5 * (1 - u));
      place();
      trail.push({ H: { ...blade.H }, T: { ...blade.T }, t: b.tick });
      if (!crossed && sweep * side >= 0) {
        crossed = true;
        if (pbLmCanHit(target) && pbLmDistance(user, target) <= length + target.radius + 8) {
          dealt = b.hit(user, target, move, { frac: 1, kb: 5, kbAng: facing, hitstop: 14, shake: 1, punch: 0.26, fx: 'spark', launch: 1.2 }) || 0;
          if (dealt > 0) pbSsImpact(b, target, facing, side, glow);
        }
      }
      b.dimT = 0.3;
      yield;
    }
    if (!dealt) b.miss(target, move);
    // 4. sheathe
    user.play('Idle', { loop: true });
    for (let i = 0; i < PB_SS_TICKS.sheathe; i++) {
      const u = (i + 1) / PB_SS_TICKS.sheathe;
      length = PB_SS_BLADE * (1 - pbLmEaseOut(u));
      blade.a = 1 - u;
      sweep = pbLmLerp(sweep, 0.6 * side, 0.2);
      raise = pbLmLerp(raise, 0.9, 0.2);
      place();
      if (i % 3 === 0) fx.add({ x: blade.T.x, y: blade.T.y, vy: -0.4, life: 14, size: 2, size1: 0.5, stops: PB_SS_STOPS.light, shape: 'star', glow: 1 });
      yield;
    }
    for (let i = 0; i < PB_SS_TICKS.rest; i++) yield;
  } finally {
    top.dead = ground.dead = true;
    user.melee = false;
  }
}

/**
 * Nihil Light (Mega Zygarde), the engine's own from its finale (edits.js). Its beam holds the target still: cut short (the engine drops
 * the action, nothing of it runs on), the target is let go.
 */
function* pbNihilLight(b, user, target, move, { engine }) {
  const run = engine.nihilLight.run.call(move, b, user, target),
    action = user.action;
  let hold = null;
  b.visual({
    layer: 'ground',
    owner: 'arena',
    update() {
      if (user.action === action && !user.fainted) return false;
      if (hold && target.action === hold) b.abort(target);
      user.sx = user.sy = target.sx = target.sy = 1;
      return true;
    },
  });
  for (;;) {
    const before = target.action;
    if (run.next().done) return;
    if (!hold && target.scripted && target.action !== before) hold = target.action;
    yield;
  }
}

/**
 * Adds pbLegendMoves, the hidden species that holds this patch's moves, to the engine's species table (as its Bya() adds rkMoves1127).
 * @param {object} table  the engine's species table
 * @param {{ glow: Function, beams: object, trap: Function, cure: Function, surgingStrikes: object, engine: { doomDesire: object, nihilLight: object } }} helpers  engine functions
 *        the moves draw and fire beams with, hold a foe in a ring of fire (b, user, foe) and rid one of its status (b, f), and engine moves to hold
 */
function pbAddLegendMoves(table, helpers) {
  const base = table.bisharp;
  if (!base) throw new Error('pbLegendMoves: no bisharp to base the move holder on');
  // [name, type, category, power, range, cooldown, run, flags]: the games' type, category and power; range and cooldown as the
  // engine's moves of that power have them. Flags: BEAM, a move that fires one of the engine's beams (so it clashes; its AI and
  // patch 04 treat it as a beam); ORB, one that hurls a projectile (the engine counts it as no contact and keeps its aim on the foe).
  const BEAM = { beam: true, pbEngineBeam: true },
    ORB = { projectile: true },
    OWN_SIZE = { pbOwnSize: true }; // (drawn to size already: patch 39)
  const moves = [
    ['Secret Sword', 'fighting', 'spec', 85, [20, 150], 260, pbSecretSword],
    ['Glaciate', 'ice', 'spec', 65, [40, 220], 300, pbGlaciate],
    ['Diamond Storm', 'rock', 'phys', 100, [30, 200], 360, pbDiamondStorm],
    ['V-create', 'fire', 'phys', 180, [20, 170], 660, pbVCreate],
    ['Oblivion Wing', 'flying', 'spec', 80, [40, 240], 330, pbOblivionWing],
    ['Thousand Arrows', 'ground', 'phys', 90, [40, 240], 360, pbThousandArrows],
    ['Moongeist Beam', 'ghost', 'spec', 100, [40, 260], 300, pbMoongeistBeam, BEAM],
    ['Dynamax Cannon', 'dragon', 'spec', 100, [40, 260], 300, pbDynamaxCannon, BEAM],
    ['Eternabeam', 'dragon', 'spec', 160, [40, 300], 900, pbEternabeam, BEAM],
    ['Prismatic Laser', 'psychic', 'spec', 160, [40, 300], 900, pbPrismaticLaser, BEAM],
    ['Photon Geyser', 'psychic', 'spec', 100, [30, 240], 300, pbPhotonGeyser],
    ['Mist Ball', 'psychic', 'spec', 95, [40, 260], 360, pbMistBall, ORB],
    ['Psycho Boost', 'psychic', 'spec', 140, [40, 260], 600, pbPsychoBoost, ORB],
    ['Freeze Shock', 'ice', 'phys', 140, [40, 240], 600, pbFreezeShock, ORB],
    ['Ice Burn', 'ice', 'spec', 140, [40, 240], 600, pbIceBurn, BEAM],
    ['Sunsteel Strike', 'steel', 'phys', 100, [20, 200], 300, pbSunsteelStrike],
    ['Behemoth Blade', 'steel', 'phys', 100, [20, 170], 300, pbBehemothBlade],
    ['Behemoth Bash', 'steel', 'phys', 100, [20, 170], 300, pbBehemothBash],
    ['Double Iron Bash', 'steel', 'phys', 60, [20, 130], 300, pbDoubleIronBash],
    ['Seed Flare', 'grass', 'spec', 120, [30, 200], 480, pbSeedFlare],
    ['Searing Shot', 'fire', 'spec', 100, [20, 120], 300, pbSearingShot],
    ["Land's Wrath", 'ground', 'phys', 90, [30, 220], 300, pbLandsWrath],
    ['Hyperspace Hole', 'psychic', 'spec', 80, [30, 240], 300, pbHyperspaceHole, { sureHit: true }],
    ['Hyperspace Fury', 'dark', 'phys', 100, [40, 240], 360, pbHyperspaceFury, { sureHit: true }],
    ['Nihil Light', 'dragon', 'spec', 100, [40, 260], 480, pbNihilLight, { sureHit: true, pbShare: 6 * 0.028 + 0.05 }],
    ['Relic Song', 'normal', 'spec', 75, [20, 140], 300, pbRelicSong],
    ['Geomancy', 'fairy', 'status', 0, [40, 320], 900, pbGeomancy, { utility: pbLmBoostWorth('spa', 4) }],
    ['Tail Glow', 'bug', 'status', 0, [40, 320], 600, pbTailGlow, { utility: pbLmBoostWorth('spa', 3) }],
    ['Heart Swap', 'psychic', 'status', 0, [40, 260], 600, pbHeartSwap, { utility: pbHeartSwapWorth }],
    ['Magma Storm', 'fire', 'spec', 100, [40, 230], 420, pbMagmaStorm],
    ['Lunar Blessing', 'psychic', 'status', 0, [0, 400], 600, pbLunarBlessing, { utility: pbLunarBlessingWorth }],
    ['Bleakwind Storm', 'flying', 'spec', 100, [40, 220], 380, pbForceStorm, OWN_SIZE],
    ['Sandsear Storm', 'ground', 'spec', 100, [40, 220], 380, pbForceStorm, OWN_SIZE],
    ['Springtide Storm', 'fairy', 'spec', 100, [40, 220], 380, pbForceStorm, OWN_SIZE],
    ["Nature's Madness", 'fairy', 'spec', 0, [0, 220], 720, pbNaturesMadness, { ...OWN_SIZE, sureHit: true, utility: pbMadnessWorth }],
    ['Ruination', 'dark', 'spec', 0, [0, 220], 720, pbRuination, { ...OWN_SIZE, sureHit: true, utility: pbMadnessWorth }],
    ['Malignant Chain', 'poison', 'spec', 100, [30, 200], 300, pbMalignantChain, OWN_SIZE],
    ['Psyblade', 'psychic', 'phys', 80, [20, 170], 260, pbBladeRun, OWN_SIZE],
    ['Mighty Cleave', 'rock', 'phys', 95, [20, 170], 300, pbBladeRun, OWN_SIZE],
    ['Tachyon Cutter', 'steel', 'spec', 50, [40, 220], 300, pbTachyonCutter, { ...OWN_SIZE, sureHit: true }],
    ['Mystical Power', 'psychic', 'spec', 70, [40, 240], 300, pbMysticalPower, { ...ORB, ...OWN_SIZE }],
    ['Jungle Healing', 'grass', 'status', 0, [0, 400], 600, pbJungleHealing, { ...OWN_SIZE, utility: pbLunarBlessingWorth }],
    ['Glacial Lance', 'ice', 'phys', 120, [40, 240], 420, pbGlacialLance, { ...ORB, ...OWN_SIZE }],
    ['Astral Barrage', 'ghost', 'spec', 120, [40, 240], 420, pbAstralBarrage, { ...ORB, ...OWN_SIZE }],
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
  // The engine's own moves that no holder has, as they are (their animations are the engine's). Surging Strikes had its critical hits
  // in its power (112): now it has the games' power, three blows of 25, and each is critical. It also left its user counted as striking.
  const { surgingStrikes, engine } = helpers;
  if (engine?.doomDesire) moves.push({ ...engine.doomDesire });
  if (surgingStrikes)
    moves.push({
      ...{ ...surgingStrikes, power: 75, alwaysCrit: true },
      *run(b, user, target) {
        try {
          yield* surgingStrikes.run.call(this, b, user, target);
        } finally {
          user.melee = false;
        }
      },
    });
  table.pbLegendMoves = { ...base, name: 'Keldeo', moves, locked: true, held: true, mega: undefined, megaAlt: undefined };
}
