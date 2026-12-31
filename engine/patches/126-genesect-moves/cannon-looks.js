// Engine patch 126-genesect-moves: what Genesect fires from its cannon (what each shows: prelude.js). Each keeps its move's own rules: the
// reach, the damage and how often it strikes, the rest it takes after.

/* ---------------------------------------------------------------------------------------------------------- Techno Blast */

const PB_GN_STOPS = {
  plain: [[0, [255, 255, 255], 1], [0.35, [255, 176, 255], 1], [0.75, [206, 50, 226], 0.95], [1, [84, 22, 140], 0]],
  douse: PB_BL_STOPS.water,
  shock: PB_MT_STOPS.bolt,
  burn: PB_FIRE_EMBERS,
  chill: [[0, [255, 255, 255], 1], [0.5, [214, 214, 255], 1], [1, [140, 130, 220], 0]],
}; // prettier-ignore

/**
 * How the film shows Techno Blast without a Drive and with each: its light; the rings that run along the beam (their edge, their middle);
 * what it strikes in (b.hit's fx); and `leaves`, what comes off the beam at `at`, a tick: at its end, or (`isAllAlong`) anywhere on it, its edges too.
 */
const PB_GN_DRIVES = {
  plain: { halo: [232, 110, 255], rings: ['#5c1ea0', '#d8a4ff'], fx: 'spark' },
  douse: { halo: [90, 214, 255], rings: ['#3cb4e6', '#e6fbff'], fx: 'water', leaves: (b, at, way) => pbBlDrops(b, at, 2, { way: way + Math.PI, speed: [1.4, 3.6], spread: 1.1 }) },
  shock: { halo: [255, 236, 90], rings: ['#3aa0ff', '#7ad0ff', '#f2fbff'], fx: 'elec' },
  burn: { halo: [255, 160, 50], rings: ['#f07818', '#ffe678'], fx: 'fire', isAllAlong: true, leaves: (b, at, way) => pbTfPuffs(b, at, way, 3, { speed: 2.4, spread: 3, size: [3.4, 6], life: [9, 16] }) },
  chill: { halo: [206, 206, 255], rings: ['#9a90e0', '#f4f2ff'], fx: 'ice', isAllAlong: true, leaves: (b, { x, y }, way) => b.fx.add({ x, y, vx: Math.cos(way) * 2, vy: Math.sin(way) * 2 - 0.3, life: 16, size: 2.4, size1: 0.6, stops: PB_GN_STOPS.chill, shape: 'star', glow: 1 }) },
}; // prettier-ignore
const PB_GN_DRIVE_OF = { '0649-0001': 'douse', '0649-0002': 'shock', '0649-0003': 'burn', '0649-0004': 'chill' };

/** The rings round its beam, running along it, `half` its width: the halves of them behind it, or before it (`isFront`). Of lightning they are
 *  bolts, which wind round it. */
function pbGnRings(ctx, p, state, t, half, colours, isFront) {
  const side = isFront ? 1 : -1, isLightning = colours.length > 2; // prettier-ignore
  let n = 0;
  pbLmBeamRiders(p, state, t, half * 2.6, 5, (x, y) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(state.ang);
    if (isLightning) pbMtDrawBolt(ctx, { x: -side * half * 0.6, y: -half * 1.5 }, { x: side * half * 0.6, y: half * 1.5 }, t, 0.8, n++, false, colours);
    else
      for (const [colour, width] of [[colours[0], 0.34], [colours[1], 0.14]]) {
        ctx.strokeStyle = colour;
        ctx.lineWidth = half * width;
        ctx.beginPath();
        ctx.ellipse(0, 0, half * 0.55, half * 1.55, 0, (-side * Math.PI) / 2, (side * Math.PI) / 2);
        ctx.stroke();
      }
    ctx.restore();
  });
} // prettier-ignore

function* pbGnTechnoBlast(b, user, target, move, helpers) {
  const drive = PB_GN_DRIVE_OF[user.spec.dex] || 'plain', { halo, rings, fx, leaves, isAllAlong } = PB_GN_DRIVES[drive], stops = PB_GN_STOPS[drive]; // prettier-ignore
  const k = pbGnSize(user), size = k * 0.8, whole = move.rkPerUse ?? 1, FIRES = 72, BLOWS = 5; // prettier-ignore
  const pulse = { frac: whole / BLOWS, kb: 1.1, hitstop: 3, shake: 0.3, punch: 0.06, fx, stream: true };
  /** Half the beam's width at time `t`: it swells as it leaves. */
  const half = (t, { beam }) => 34 * size * (0.55 + 0.35 * beam) * (1 + 0.05 * Math.sin(t * 1.3));
  let blows = 0;
  const strikes = (state) => {
    const { end } = state, isLast = ++blows === BLOWS;
    b.sfx(isLast ? 'jj34me_tb_finale' : 'jj34me_tb_tick', isLast ? 1 : 0.65, target.x, isLast ? 1 : 0.95 + 0.05 * blows);
    pbLmSparks(b, end, stops, isLast ? 26 : 8, [1.4, 4.4]);
    if (!isLast) return;
    pbLmBurst(b, target, { stops, count: 26, ring: 58, flash: halo });
    b.decals.scorch(target.x, target.y + 1, 9 * k);
  };
  yield* pbBlShoots(b, user, target, move, helpers, {
    from: () => pbGnMuzzle(user),
    gather: 74,
    fire: FIRES,
    orb: { colors: { halo, rim: halo, core: [255, 255, 255] }, radius: 11 * k },
    width: 40 * size,
    stops,
    pose: ['TakesAim', 'Charge'],
    hold: () => {},
    gatherSfx: [['jj34me_tb_lock', 0.75, 1], ['jj34me_tb_charge', 1, 1]],
    fireSfx: [['jj34me_tb_fire', 1, 1], ['jj34me_tb_beam', 0.85, 1]],
    hit: pulse,
    again: { count: BLOWS - 2, every: 14, hit: pulse },
    strikes,
    onGather(i, { orb }) {
      pbGnAims(user, i);
      if (i % 18 === 17) b.sfx('jj34me_tb_bank', 0.4 + 0.3 * orb, user.x, 0.9 + 0.2 * orb);
      b.shakeAdd(0.02 * orb);
    },
    // white light over the muzzle, its glow in the Drive's colour (as in the film)
    drawOrb: (ctx, p, r, t, { fired }) => {
      if (r < 0.5 || fired) return;
      const beat = r * (1 + 0.06 * Math.sin(t * 0.9));
      helpers.glow(ctx, p.x, p.y, beat * 4.2, halo, 0.9);
      pbLmDrawOrb(ctx, p, beat, { halo, rim: halo, core: [255, 255, 255], fill: '#ffffff' }, t, helpers.glow);
    },
    under: (ctx, t, state) => state.beam > 0.5 && pbGnRings(ctx, pbGnMuzzle(user), state, t, half(t, state), rings, false),
    drawBeam: (ctx, from, end, t, state) => {
      if (!PB_GN_FX.ready) return;
      const { muzzle, body, head } = PB_GN_FX[drive], sy = half(t, state) / (34 * size);
      helpers.glow(ctx, from.x, from.y, 34 * k * (1 - state.tail), halo, 0.7);
      pbFxBeam(ctx, from, end, size, { start: state.tail ? null : muzzle[0], body: pbFxFrame(body, t, 1), end: head[0], sy });
    },
    over: (ctx, t, state) => state.beam > 0.5 && pbGnRings(ctx, pbGnMuzzle(user), state, t, half(t, state), rings, true),
    onFire(i, state) {
      const { ang, end, tail, len, reach } = state;
      if (tail > 0.6) pbMtHold(user, 'LowersCannon', 0);
      else pbGnFires(user, i);
      if (i === 0) {
        b.flash([244, 240, 255], 0.35, 6);
        b.punch(0.2);
        b.shakeAdd(0.7);
      }
      // (its blast pushes it back over the ground)
      if (i < 16) pbLmStep(b, user, ang + Math.PI, 3 * 0.82 ** i);
      b.shakeAdd(0.045);
      if (!tail && len > 10) {
        if (leaves && (isAllAlong || i % 2 === 0)) {
          const u = isAllAlong ? b.vrng.range(0.1, 1) : 1, off = isAllAlong ? b.vrng.range(-1, 1) * half(i, state) : 0, p = pbLmAlongBeam(pbGnMuzzle(user), state, u); // prettier-ignore
          leaves(b, { x: p.x - Math.sin(ang) * off, y: p.y + Math.cos(ang) * off }, ang);
        }
        if (i % 3 === 0) pbLmSparks(b, end, stops, 2, [1.2, 3.4]);
      }
      if (i !== FIRES - PB_BEAM_TAIL - 1 || blows !== BLOWS - 1 || !pbLmCanHit(target) || len < reach - 6) return;
      b.hit(user, target, move, { frac: whole / BLOWS, kb: 7.2, kbAng: ang, hitstop: 20, shake: 1.3, punch: 0.34, fx, impact: true, burst: false });
      strikes(state);
    },
  });
  // the cannon steams, and it gets up
  for (let i = 0; i < 40; i++) {
    pbGgPlay(user, 'LowersCannon', i, 0, 2, 13);
    if (i % 5 === 0) { const { x, y } = pbGnMuzzle(user); b.fx.add({ x, y, vx: 0, vy: -0.8, life: 24, size: 3, size1: 6, stops: PB_BZ_STEAM, shape: 'pxpuff', add: false }); } // prettier-ignore
    yield;
  }
  pbTfRest(user);
} // prettier-ignore

/* ----------------------------------------------------------------------------------------------------------- Energy Ball */

function* pbGnEnergyBall(b, user, target, move, { glow }) {
  const k = pbGnSize(user), radius = 14 * k, { light, stops } = PB_GN_GREEN; // prettier-ignore
  let flown = 0;
  yield* pbLmChargedOrb(b, user, target, move, glow, {
    from: ({ facing, k: grown }) => { const at = pbGnMuzzle(user), ahead = radius * grown * 0.8; return { x: at.x + Math.cos(facing) * ahead, y: at.y + Math.sin(facing) * ahead }; },
    gather: 32,
    radius,
    speed: 6.5,
    stops,
    follow: 16,
    pose: ['TakesAim', 'Charge'],
    hit: { frac: 1, kb: 2.8, hitstop: 11, shake: 0.7, punch: 0.16, fx: 'leaf', burst: false, impact: true },
    gatherSfx: [['jj34me_tb_charge', 0.5, 1.5]],
    fireSfx: [['lg13r3b_cannon_blast', 0.6, 1.4], ['wave', 0.4, 1.1]],
    onGather: (i) => pbGnAims(user, i * 1.6),
    hold: () => pbGnFires(user, 0),
    onFly(p) {
      if (flown++ < 16) pbGnFires(user, flown);
      if (flown % 2) pbLmInflow(b, p, stops, { near: 1, far: 8, life: 12, size: [1.2, 2.4] });
    },
    drawOrb(ctx, p, r, t, { k: grown, flying, facing }) {
      if (!PB_GN_FX.ready || r < 0.6) return;
      const { small, big, flies } = PB_GN_FX.shot;
      glow(ctx, p.x, p.y, r * 2.8, light, 0.7);
      if (flying) return pbFxPieceAt(ctx, pbFxFrame(flies, t, 3), p, k, pbFxToward(p.way = flying.way ?? pbLmAngle(user, target)));
      const isSmall = grown < 0.6;
      pbFxPieceAt(ctx, pbFxFrame(isSmall ? small : big, t, 3), p, (r / (isSmall ? 10 : 17)), pbFxToward(facing));
    },
    onHit(dealt, at, state) {
      const way = pbLmAngle(user, at);
      // (it bursts back flat from what it struck)
      pbGnBurst(b, 'shot.splash', { x: at.x + Math.cos(way) * radius, y: at.y + Math.sin(way) * radius }, { k: k * 1.25, ticks: 3, angle: way - Math.PI / 2 });
      pbLmSparks(b, at, stops, 16, [1.4, 4.2]);
      pbLmBurst(b, target, { stops, count: 14, ring: 40, flash: light });
      if (dealt > 0 && target.hp > 0 && b.rng.chance(0.1)) pbLmStage(b, target, 'spd', -1, 'SP. DEF');
    },
  });
  pbTfRest(user);
} // prettier-ignore

/* ---------------------------------------------------------------------------------------------------------- Flash Cannon */

/** Mawile's (patch 71), out of its cannon. */
const PB_GN_SILVER = {
  ...PB_MW_CANNON,
  size: (f) => pbGnSize(f) * 1.5,
  mouth: pbGnMuzzle,
  pose: ['TakesAim', 'Charge'],
  opens: pbGnAims,
  fires: (f, i, tail) => (tail > 0.6 ? pbMtHold(f, 'LowersCannon', 0) : pbGnFires(f, i)),
};
function* pbGnFlashCannon(b, user, target, move, helpers) {
  yield* pbMwFlashCannon(b, user, target, move, helpers, PB_GN_SILVER);
}
pbGnTechnoBlast.pbEngineBeam = pbGnFlashCannon.pbEngineBeam = true;
