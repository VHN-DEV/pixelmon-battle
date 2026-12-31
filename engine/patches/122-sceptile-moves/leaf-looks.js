// Engine patch 122-sceptile-moves: what Sceptile and Mega Sceptile do with the leaves of their arms, and its leaps (what each shows:
// prelude.js).

/* ------------------------------------------------------------------------------------------------------------ Leaf Blade */

/** The leaf of light on its wrist, `on` (0..1) of its full length: a bud, then a long blade. */
function pbSqDrawBlade(ctx, buds, f, on, glow, colour) {
  if (on <= 0.02 || f.hidden) return;
  const k = pbSqSize(f), at = pbSqWrist(f), isBud = on < 0.5; // prettier-ignore
  glow(ctx, at.x, at.y, (10 + 26 * on) * k, colour, 0.6 * on);
  pbFxPieceAt(ctx, buds[isBud ? 0 : 1], at, k * (isBud ? 0.3 + 1.4 * on : on), {
    flip: pbSvSide(f) < 0,
  });
}

/** Two broad arcs of light across the target, one after the other: what the leaves on its arms leave behind as it cuts through. */
function pbSqSlashes(b, target, size, way) {
  const LIFE = 18, CUT = 5, at = pbLmBody(target); // prettier-ignore
  [
    [0, 2.3, -3.6, 1],
    [3, way < 0 ? 3.6 : -0.5, 3, 0.8],
  ].forEach(([after, from, sweep, much]) => {
    // prettier-ignore
    const radius = (target.radius + 18 * size) * much;
    const draw = (ctx, t, age) => {
      if (age < after) return;
      const cut = sweep * pbLmEaseOut(Math.min(1, (age - after + 1) / CUT)), worn = Math.max(0, (age - after - CUT) / (LIFE - CUT)); // prettier-ignore
      pbDrawBlade(
        ctx,
        at.x,
        at.y,
        {
          radius,
          lead: from + cut,
          sweep: cut,
          thick: radius * 0.4,
          squash: 0.8,
          worn,
        },
        PB_SQ_BLADE,
      );
    };
    b.visual({ layer: 'top', owner: 'arena', life: LIFE + after, draw });
  });
}

function* pbSqLeafBlade(b, user, target, move, { clash, glow }) {
  const GATHER = 18, STEP = 9, SLIDES = 8, ENDS = 26, k = pbSqSize(user), leaf = { on: 0, cut: -1 }; // prettier-ignore
  let facing = pbLmAngle(user, target), clashed = false; // prettier-ignore
  const visual = pbSqVisual(b, {
    layer: 'top',
    draw: (ctx, t, age, { blade: { grows, arc } }) => {
      if (user.hidden) return;
      const flip = pbSvSide(user) < 0, at = pbSqWrist(user), { cut } = leaf; // prettier-ignore
      if (cut < 0) pbSqDrawBlade(ctx, grows, user, leaf.on, glow, PB_SQ_LIGHT);
      else if (cut < 3) pbFxPieceAt(ctx, grows[2], at, k, { flip });
      // the long arc behind it, back over the target, falling apart into leaves
      else if (cut < 20 && pbSqIsSideways(user)) pbFxPieceAt(ctx, arc[cut < 11 ? 0 : 1], at, k, { flip: !flip, alpha: (20 - cut) / 7 });
    },
  });
  try {
    // The leaf on its wrist lights up and grows into a long blade,
    b.sfx('nm3serp_blade_grow', 0.9, user.x, 1.05);
    for (let i = 0; i < GATHER; i++) {
      facing = pbLmTurnTo(user, target, facing, 0.25);
      if (i === GATHER - 4) {
        b.sfx('og11_clink', 0.4, user.x, 1.2);
        b.visual({ layer: 'top', owner: 'arena', life: 10, draw: (ctx, t, age) => pbDrawGlint(ctx, pbSqWrist(user).x, pbSqWrist(user).y, 22 * k * Math.sin((Math.PI * (age + 1)) / 11), PB_SQ_BLADE) });
      }
      pbZrHold(user, 'BladeSwing', i < 7 ? 0 : 1);
      leaf.on = pbLmChargeGrowth(i, GATHER);
      pbLmInflow(b, pbSqWrist(user), PB_DC_STOPS.leaf, { near: 12, far: 32, size: [1, 2] });
      b.dimT = Math.max(b.dimT || 0, (0.2 * i) / GATHER);
      yield;
    }
    if (!pbLmCanHit(target)) return;
    // it runs at the target with it trailing behind, and cuts right through,
    const far = pbLmDistance(user, target) + target.radius + user.radius + 16;
    facing = pbLmAngle(user, target);
    Object.assign(user, { melee: true, ghost: true });
    user.face(facing);
    b.threat(user, target, 'dash');
    b.sfx('dash', 1, user.x, 1.2);
    for (let gone = 0, i = 0; gone < far; gone += STEP, i++) {
      pbLmStep(b, user, facing, STEP);
      if (leaf.cut < 0) pbSqRuns(user, i);
      if (i % 2 === 0) user.afterimage(PB_SQ_LIGHT, 10);
      if (leaf.cut < 0 && pbLmCanHit(target) && pbLmDistance(user, target) < user.radius + target.radius + 22) {
        if (target.melee && target.action) {
          clashed = true;
          clash(b, user, target);
          break;
        }
        const size = Math.max(pbSvSize(user), target.bodyH / 40), at = pbLmBody(target); // prettier-ignore
        leaf.cut = 0;
        b.sfx('nm3serp_whip', 0.8, user.x, 1.1);
        pbSqSlashes(b, target, size, Math.cos(facing));
        const dealt = b.hit(user, target, move, { frac: 1, kb: 3.2, kbAng: facing, hitstop: 12, shake: 0.8, punch: 0.2, fx: 'leaf', burst: false, impact: true, light: 0.3, highCrit: true }) || 0;
        if (dealt > 0) {
          b.sfx('nm3serp_blade_hit', 1, target.x);
          b.sfx('hh39f_leaf_cut', 0.6, target.x);
          pbLmSparks(b, at, PB_DC_STOPS.leaf, 16);
          pbSvLeaves(b, at, 14, size, { near: 16, far: 58, long: 0.65 });
        }
      }
      if (leaf.cut >= 0) pbZrHold(user, 'BladeSwing', leaf.cut++ < 3 ? 2 : 3);
      yield;
    }
    if (leaf.cut < 0 && !clashed) b.miss(target, move);
    // and comes to a stand behind it, its back turned.
    user.melee = false;
    for (let i = 0; i < SLIDES + ENDS && !clashed; i++) {
      if (i < SLIDES) pbLmStep(b, user, facing, 4 - i * 0.5);
      if (i < SLIDES && i % 2 === 0) b.decals.scrape(user.x - Math.cos(facing) * 4, user.y + 2, user.x, user.y + 2);
      if (leaf.cut >= 0) leaf.cut++;
      leaf.on = 0;
      pbZrHold(user, 'BladeSwing', i < 4 ? 3 : i < 11 ? 4 : i < 22 ? 5 : 6);
      yield;
    }
    user.face(facing + Math.PI);
    pbTfRest(user);
  } finally {
    visual.dead = true;
    Object.assign(user, { melee: false, ghost: false, tilt: 0, freezeFrame: null });
  }
} // prettier-ignore

/* -------------------------------------------------------------------------------------------- Leaf Blade, Mega Sceptile's */

function* pbSqTwinBlades(b, user, target, move, helpers) {
  const GATHER = 30, ENDS = 40, k = pbSqSize(user), { glow } = helpers, twin = { on: 0, i: 0, step: 'whirls' }; // prettier-ignore
  const visual = pbSqVisual(b, {
    layer: 'top',
    draw: (ctx, t, age, { twin: { whirls, spread, run, cuts } }) => {
      if (user.hidden || twin.on <= 0.02) return;
      const at = pbSqWrist(user), side = pbSvSide(user), { i, step, on } = twin; // prettier-ignore
      // (the sheet has it look to the left as it whirls them, and to the right as it runs and cuts)
      if (step === 'whirls') {
        glow(ctx, at.x, at.y, 60 * k * on, PB_SQ_LIGHT, 0.5 * on);
        if (i < GATHER - 9) pbFxPieceAt(ctx, whirls[i < 6 ? 0 : i < 12 ? 1 : 1 + (Math.floor(i / 2) % 2)], at, k * (0.35 + 0.65 * on), { flip: Math.floor(i / 2) % 4 > 1, alpha: 0.4 + on });
        else pbFxPieceAt(ctx, spread[0], at, k, { flip: side > 0 });
      } else if (step === 'runs') pbFxPieceAt(ctx, run[0], at, k, { flip: side < 0 });
      else if (i < 22) pbFxPieceAt(ctx, cuts[i < 5 ? 0 : i < 12 ? 1 : 2], at, k, { flip: side < 0, alpha: (22 - i) / 7 });
    },
  });
  try {
    yield* pbMtCloseIn(b, user, target, move, helpers, {
      gather: GATHER,
      // Two leaves of light whirl over its head, faster and faster, and spread out;
      stand: (i) => {
        if (i === 0) b.sfx('nm3serp_blade_grow', 1, user.x, 0.9);
        if (i % 8 === 4) b.sfx('nm3serp_whip', 0.5, user.x, 1 + i / 60);
        if (i === GATHER - 9) b.sfx('og11_clink', 0.5, user.x);
        pbZrHold(user, 'BladesWhirl', i < GATHER - 9 ? 0 : 1);
        Object.assign(twin, { on: pbLmChargeGrowth(i, GATHER - 8), i });
        pbLmInflow(b, pbSqWrist(user), PB_DC_STOPS.leaf, { near: 18, far: 46, size: [1, 2.4] });
        b.dimT = Math.max(b.dimT || 0, (0.25 * i) / GATHER);
      },
      // it runs in low, one held up and one before it,
      rush: (i) => {
        twin.step = 'runs';
        pbZrHold(user, 'BladesRun', Math.floor(i / 3) % 2);
      },
      trail: PB_SQ_LIGHT,
      draw: () => {},
      // and cuts with both, one after the other.
      *strike(land, { facing }) {
        const size = Math.max(pbSvSize(user), target.bodyH / 40), side = pbSvSide(user); // prettier-ignore
        const cuts = { 2: { frac: 0.4, kb: 0.6, hitstop: 8, shake: 0.5, highCrit: true }, 7: { frac: 0.6, kb: 3.4, hitstop: 18, shake: 1.1, punch: 0.25, impact: true, highCrit: true } }; // prettier-ignore
        twin.step = 'cuts';
        for (let i = 0; i < ENDS; i++) {
          twin.i = i;
          pbZrHold(user, 'BladesCut', i < 5 ? 0 : i < 12 ? 1 : i < 24 ? 2 : 3);
          if (cuts[i]) {
            const isLast = i === 7; // prettier-ignore
            b.sfx('nm3serp_whip', 0.9, user.x, isLast ? 0.95 : 1.15);
            const dealt = land({ fx: 'leaf', burst: false, impact: false, light: 0.3, ...cuts[i] });
            pbSvCuts(b, target, size * (isLast ? 1.15 : 0.95), (side > 0) === isLast ? 2.3 : 0.85, (isLast ? -side : side) * 3.4);
            pbSvLeaves(b, pbLmBody(user), 5, size, { way: facing, near: 20, far: 60, long: 0.65 });
            if (dealt > 0) {
              b.sfx('nm3serp_blade_hit', 1, target.x, isLast ? 0.95 : 1.15);
              pbLmSparks(b, pbLmBody(target), PB_DC_STOPS.leaf, isLast ? 18 : 9);
              pbSvLeaves(b, pbLmBody(target), isLast ? 14 : 6, size, { near: 16, far: 58, long: 0.65 });
              if (isLast) b.flash([235, 255, 210], 0.12, 4);
            }
          }
          yield;
        }
      },
    });
    pbTfRest(user);
  } finally {
    visual.dead = true;
    user.freezeFrame = null;
  }
} // prettier-ignore

/* ----------------------------------------------------------------------------------------------------------- Trailblaze */

function* pbSqTrailblaze(b, user, target, move, { clash, glow }) {
  const GATHER = 14, LEAPS = 28, LANDS = 24, k = pbSqSize(user), size = pbSvSize(user), whirl = { on: 0, n: 0, at: user }; // prettier-ignore
  let facing = pbLmAngle(user, target), dealt = 0; // prettier-ignore
  const visuals = [
    // the leaves it goes up in, round it,
    ...[true, false].map((isBehind) =>
      b.visual({
        layer: 'depth',
        y: () => user.y + (isBehind ? -2 : 2),
        draw: (ctx, t) => whirl.on > 0.03 && !user.hidden && pbSvDrawLeaves(ctx, { x: user.x, y: user.y - user.z + 2 }, { tall: 34 * size, wide: 15 * size, long: 9 * size, count: 16, on: whirl.on }, t, isBehind),
      }),
    ),
    // and the wind it comes down in.
    pbSqVisual(b, {
      layer: 'depth',
      owner: 'arena',
      y: () => whirl.at.y + 3,
      draw: (ctx, t, age, { whirl: { turns } }) => {
        if (!whirl.n) return;
        glow(ctx, whirl.at.x, whirl.at.y - 8 * size, 40 * size, PB_SQ_LIGHT, 0.5 * whirl.alpha);
        pbFxPieceAt(ctx, turns[whirl.n - 1], { x: whirl.at.x, y: whirl.at.y + 3 }, whirl.k, { alpha: whirl.alpha, flip: Math.cos(facing) < 0 });
      },
    }),
  ];
  try {
    // It ducks into grass that shoots up round it,
    b.sfx('ar35md_leaf_whirl', 0.5, user.x, 1.1);
    for (let i = 0; i < GATHER; i++) {
      facing = pbLmTurnTo(user, target, facing, 0.3);
      pbZrHold(user, 'Ducks', i < 5 ? 0 : 1);
      whirl.on = pbLmChargeGrowth(i, GATHER);
      yield;
    }
    if (!pbLmCanHit(target)) return;
    // leaps out of it, up and over, and comes down on the target head first, spinning in a whirl of leaves.
    const from = { x: user.x, y: user.y }, high = 20 * size + target.bodyH * 0.6, gap = (user.radius + target.radius) * 0.75; // prettier-ignore
    user.melee = true;
    user.ghost = true;
    b.threat(user, target, 'dash');
    b.sfx('dash', 0.85, user.x, 1.2);
    pbSvLeaves(b, { x: user.x, y: user.y - 6 }, 10, size, { near: 10, far: 40, long: 0.65 });
    let to = target;
    for (let i = 0; i < LEAPS; i++) {
      const u = (i + 1) / LEAPS; // prettier-ignore
      if (pbLmCanHit(target) && u < 0.8) {
        facing = pbLmAngle(from, target);
        to = { x: target.x - Math.cos(facing) * gap, y: target.y - Math.sin(facing) * gap };
        user.face(facing);
      }
      const along = Math.min(1, u * 1.15); // prettier-ignore
      Object.assign(user, { x: pbLmLerp(from.x, to.x, along), y: pbLmLerp(from.y, to.y, along), z: high * Math.sin(Math.PI * u ** 0.85), vz: 0, kvx: 0, kvy: 0 });
      if (u < 0.4) pbZrHold(user, 'LeapsUp', u < 0.12 ? 0 : u < 0.26 ? 1 : 2);
      else if (u < 0.56) pbZrHold(user, 'TurnsOver', 0);
      else pbZrHold(user, 'SpinsDown', Math.floor(i / 2) % 4);
      if (i === Math.floor(LEAPS * 0.56)) b.sfx('ar35md_leaf_whirl', 0.8, user.x, 0.9);
      if (i % 3 === 0) user.afterimage(PB_SQ_LIGHT, 9);
      if (u > 0.7) Object.assign(whirl, { n: 1, at: { x: to.x + Math.cos(facing) * gap * 0.5, y: target.y }, k: pbSvCovers(user, target, 120, 0.55), alpha: (u - 0.7) / 0.3 });
      yield;
    }
    Object.assign(user, { z: 0, ghost: false });
    whirl.on = 0;
    if (pbLmCanHit(target) && pbLmDistance(user, target) < user.radius + target.radius + 26) {
      if (target.melee && target.action) return void clash(b, user, target);
      dealt = b.hit(user, target, move, { frac: 1, kb: 1.6, kbAng: facing, hitstop: 8, shake: 0.5, punch: 0.12, fx: 'spark', burst: false, impact: true, light: 0.3 }) || 0;
    }
    b.sfx('leaf', 0.8, target.x, 1.1);
    if (dealt && !user.fainted) {
      b.sfx('hit_heavy', 0.5, target.x, 1.3);
      pbLmSparks(b, pbLmBody(target), PB_DC_STOPS.leaf, 14);
      pbSvLeaves(b, pbLmBody(target), 14, Math.max(size, target.bodyH / 40), { near: 16, far: 56, long: 0.65 });
    } else if (!dealt) b.miss(target, move);
    for (let i = 0; i < LANDS; i++) {
      // (it goes on over its head and comes down on its feet)
      user.z = i < 13 ? 11 * size * Math.sin((Math.PI * i) / 13) : 0;
      user.vz = 0;
      if (i < 3) pbZrHold(user, 'SpinsDown', i);
      else pbZrHold(user, i < 7 ? 'TurnsOver' : i < 13 ? 'SlamDown' : 'Lands', i < 13 ? 0 : i < 18 ? 0 : 1);
      Object.assign(whirl, { n: i < 7 ? 2 : 3, alpha: Math.min(1, (LANDS - i) / 12) });
      if (i === 10 && dealt) pbLmStage(b, user, 'spe', 1, 'SPEED');
      yield;
    }
    pbTfRest(user);
  } finally {
    for (const visual of visuals) visual.dead = true;
    Object.assign(user, { melee: false, ghost: false, z: 0, tilt: 0, freezeFrame: null });
  }
} // prettier-ignore
