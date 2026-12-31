// Engine patch 119-shadow-lugia: Shadow Blast, the move only Shadow Lugia has (what it shows: prelude.js).

/** The sheet's effects are drawn this much smaller than it has them, as Lugia is in these poses. */
const PB_SL_SCALE = 0.6;
/** The cone: how far it opens to either side (of its length; the sheet's opens half as wide again and would fill the arena), the colours its
 *  edge goes through (the sheet's three), and how far out (of its half width) its light turns white. */
const PB_SL_CONE = { open: 0.32, edges: [[179, 118, 226], [200, 126, 255], [228, 137, 255]], white: 0.3, violet: 0.74 }; // prettier-ignore
const PB_SL_DARK = [54, 18, 73];
const PB_SL_STOPS = {
  /** the darkness that streams in to its beak, and off the blast */
  dark: [[0, [190, 120, 240], 1], [0.4, [108, 48, 150], 1], [1, [40, 12, 56], 0]],
  light: [[0, [255, 255, 255], 1], [0.4, [226, 170, 255], 1], [1, [130, 60, 200], 0]],
}; // prettier-ignore
const PB_SL_LIGHT = { colors: { halo: [170, 80, 255], rim: [226, 170, 255], core: [255, 255, 255] }, bands: [] };

/** The colour of the cone's edge at time `t`: from the first of its colours to the last and back. */
function pbSlEdge(t) {
  const { edges } = PB_SL_CONE, u = (1 - Math.cos(t * 0.26)) * 0.5 * (edges.length - 1), n = Math.min(edges.length - 2, Math.floor(u)); // prettier-ignore
  return edges[n].map((c, i) => Math.round(pbLmLerp(c, edges[n + 1][i], u - n)));
}

/** How far the wind tears the cone's edge out at `d` of its length (px): barbs like a feather's, streaming down it. */
const pbSlBarb = (d, t, side) => 1 + 0.16 * ((((d / 46 - t * 0.21 + side * 0.4) % 1) + 1) % 1) ** 2;

/**
 * The cone from its beak down to `end`, as the sheet draws it: violet at the edge, white within; its edge torn by the wind that streams down
 * it, blades of darkness whirling round it, a ball of darkness at its tip. It thins out towards its end, so that who is struck still shows.
 * @param {{x: number, y: number}} from @param {{x: number, y: number}} end
 * @param {number} open  0 a mere thread of light, 1 the whole cone
 * @param {number} k  how large the sheet's pieces are
 */
function pbSlDrawCone(ctx, fx, from, end, t, open, k) {
  const len = Math.hypot(end.x - from.x, end.y - from.y), wide = PB_SL_CONE.open * open, thread = 5 * k, edge = pbSlEdge(t); // prettier-ignore
  const { front, left, right, ball } = fx.blast, half = (d) => thread + d * wide, STEPS = 7, BLADES = 8, POINTS = 26; // prettier-ignore
  /** The blades before the cone (`isFront`) or those behind it, that show at its sides alone. */
  const blades = (isFront) => {
    for (let n = 0; n < BLADES; n++) {
      const u = (n / BLADES + t * 0.013) % 1, d = len * (0.12 + 0.8 * u), turn = n * 2.4 + t * 0.24, across = Math.cos(turn), r = half(d); // prettier-ignore
      if (Math.sin(turn) > 0 !== isFront) continue;
      const alpha = Math.min(1, 5 * (1 - u), 8 * u) * open;
      if (Math.abs(across) > 0.62) {
        const piece = (across < 0 ? left : right)[n % 3];
        pbFxPieceAt(ctx, piece, { x: across * (r + 2 * k), y: d }, Math.max(k, (r * 0.45) / piece.w), { alpha });
      } else if (isFront) {
        const piece = front[Math.min(front.length - 1, Math.floor(u * front.length))];
        pbFxPieceAt(ctx, piece, { x: across * r * 0.45, y: d }, Math.max(k, (r * 1.5) / piece.w), { alpha });
      }
    }
  };
  /** The light out to `z` of its half width. */
  const light = (z) => {
    ctx.beginPath();
    for (const side of [-1, 1])
      for (let i = 0; i <= POINTS; i++) {
        const d = (len * (side < 0 ? i : POINTS - i)) / POINTS;
        ctx.lineTo(side * half(d) * z * pbSlBarb(d, t, side), d);
      }
    ctx.fill();
  };
  ctx.save();
  ctx.translate(from.x, from.y);
  ctx.rotate(Math.atan2(end.y - from.y, end.x - from.x) - Math.PI / 2);
  // the ball of darkness, whole behind the cone: the sheet leaves out what its own cone hides
  if (open > 0.5) {
    ctx.fillStyle = pbLmRgba(PB_SL_DARK, 1);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 33 * k, Math.PI / 2 - 0.47, Math.PI / 2 + 0.47);
    ctx.fill();
    pbFxPieceAt(ctx, pbFxFrame(ball, t, 3), { x: 0, y: 0 }, k);
  }
  blades(false);
  // the light, one layer over the other from the violet edge in to the white, so that it is thickest in the middle
  for (let n = 0; n <= STEPS; n++) {
    const u = n / STEPS, colour = edge.map((c) => Math.round(pbLmLerp(c, 255, u ** 0.8))), fill = ctx.createLinearGradient(0, 0, 0, len); // prettier-ignore
    for (const [d, alpha] of n ? [[0, 1], [0.45, 0.7], [0.75, 0.24], [1, 0]] : [[0, 0.85], [0.6, 0.7], [1, 0]]) fill.addColorStop(d, pbLmRgba(colour, alpha)); // prettier-ignore
    ctx.fillStyle = fill;
    light(n ? pbLmLerp(PB_SL_CONE.violet, PB_SL_CONE.white, u) : 1);
  }
  // the wind streams down it, wound round it like the thread of a screw
  ctx.lineCap = 'round';
  for (let n = 0; n < 16; n++) {
    const u = (n * 0.37 + t * 0.04) % 1, turn = n * 2.1 + t * 0.2, alpha = open * Math.min(1, 4 * (1 - u), 6 * u); // prettier-ignore
    if (Math.sin(turn) < -0.1) continue;
    for (const [w, colour, a] of [
      [3.4, edge, 0.5],
      [1.3, n % 2 ? [120, 58, 176] : [255, 255, 255], 0.9],
    ]) {
      // prettier-ignore
      ctx.strokeStyle = pbLmRgba(colour, a * alpha);
      ctx.lineWidth = w * k * (0.5 + 0.7 * u);
      ctx.beginPath();
      for (let i = 0; i <= 8 && u + i * 0.03 <= 1; i++) {
        const d = len * (u + i * 0.03);
        ctx.lineTo(Math.cos(turn + i * 0.2) * half(d) * 0.97, d);
      }
      ctx.stroke();
    }
  }
  blades(true);
  ctx.restore();
}

/** How high it must be to have the target well below its beak (it is drawn from the front, and the cone goes down), and not behind its body. */
function pbSlHeight(user, target, home) {
  const beak = user.y - user.z - user.pt('head').y, over = user.y - pbLmBody(target).y, aside = Math.abs(user.x - target.x), k = user.scale * PB_SL_SCALE; // prettier-ignore
  const clear = pbLmLerp(24 * k, 0.55 * aside + 40 - beak, Math.min(1, aside / (60 * k)));
  return Math.min(home + 300, Math.max(home + 34 * k, over + clear));
}

function* pbShadowBlast(b, user, target, move, helpers) {
  const k = user.scale * PB_SL_SCALE, home = user.z, CLIMB = 18, GATHER = 44, FIRE = 62, rng = b.vrng; // prettier-ignore
  const beak = () => user.pt('head'), loop = `sl${user.side}`, { beams, glow, dust } = helpers; // prettier-ignore
  const visual = pbSlVisual(b, {
    layer: 'top',
    // the feathers of darkness that stand up round its beak as the light breaks out, and what is left of them after it
    draw: (ctx, t, age, { blast }) => {
      if (user.hidden || !shot.at) return;
      const p = beak(), since = b.tick - shot.at; // prettier-ignore
      if (since < 9) pbFxPieceAt(ctx, blast.crown[0], p, k * (1 + since / 14), { angle: shot.ang - Math.PI / 2, alpha: (9 - since) / 4 });
      if (shot.over && b.tick - shot.over < 14) pbFxPieceAt(ctx, pbFxOnce(blast.wisps, (b.tick - shot.over) / 14), p, k, { angle: shot.ang - Math.PI / 2 });
    },
  });
  const shot = { at: 0, over: 0, ang: Math.PI / 2, to: null, hasBitten: false };
  /** Where the blast bites into the ground: under the target. */
  const foot = (state) => ({ x: state.end.x, y: Math.max(state.end.y, Math.min(b.bounds.maxY, target.y)) });
  user.scripted = true;
  try {
    // It climbs on slow beats of its wings, till the target lies below it...
    pbLsHold(user, 'FrontBeat', 0);
    const height = pbSlHeight(user, target, home);
    b.camWide = {
      x: (user.x + target.x) / 2,
      y: (user.y + target.y) / 2,
      l: Math.abs(user.x - target.x) / 2 + 90,
      t: Math.abs(user.y - target.y) / 2 + height + user.bodyH,
      b: Math.abs(user.y - target.y) / 2 + 60,
      owner: user,
    };
    b.sfx('wing_flap', 1, user.x, 0.75);
    dust(b, user.x, user.y, 8, 1.6);
    for (let i = 0; i < CLIMB; i++) {
      user.face(pbLmAngle(user, target));
      pbLsHold(user, 'FrontBeat', Math.floor(i / 2) % 10);
      user.z = pbLmLerp(home, height, pbLmEaseOut((i + 1) / CLIMB));
      b.dimT = 0.2 * (i / CLIMB);
      yield;
    }
    // ... folds them before it, darkness whirling in to its beak, and flings them open: the blast.
    b.loopStart(loop, 'og11_wind_bed', 0.5, user.x);
    // Whoever stands in the white of the cone is struck, not only who is on the line down its middle.
    const inWhite = (beam, foe) => {
      const at = pbLmBody(foe), dx = at.x - beam.x0, dy = at.y - beam.y0, along = dx * Math.cos(beam.ang) + dy * Math.sin(beam.ang); // prettier-ignore
      return along > 0 && along < beams.visible(beam) && Math.abs(dy * Math.cos(beam.ang) - dx * Math.sin(beam.ang)) < foe.radius + along * PB_SL_CONE.open * PB_SL_CONE.white;
    };
    yield* pbLmChargedBeam(b, user, target, move, { ...helpers, beams: { ...beams, touches: (beam, foe) => beams.touches(beam, foe) || inWhite(beam, foe) } }, {
      from: beak,
      gather: GATHER,
      fire: FIRE,
      orb: { colors: PB_SL_LIGHT.colors, radius: 13 * k },
      stops: PB_SL_STOPS.dark,
      bands: PB_SL_LIGHT.bands,
      width: 14 * k,
      hit: { frac: 1, kb: 6, hitstop: 14, shake: 1.2, punch: 0.28, fx: 'dark', launch: 1.2, highCrit: true },
      gatherSfx: [['at32mc_ab_gather', 0.9, 0.75], ['lg13r3a_dark_gather', 0.9, 1]],
      fireSfx: [['at32mc_ab_fire', 1, 0.8], ['at32mc_ab_thud', 0.8, 0.8], ['og11_dark_whoosh', 0.9, 0.7]],
      onGather: (i, state) => {
        pbLsHold(user, 'WingsBurst', i < 6 ? 0 : i < 12 ? 1 : 2 + (Math.floor((i - 12) / 8) % 2));
        user.z = height + Math.sin(i * 0.12) * 2 * k;
        pbLmInflow(b, beak(), PB_SL_STOPS.dark, { near: 50 * k, far: 110 * k, life: 14, size: [1.6, 3.2] });
        b.dimT = 0.2 + 0.35 * state.orb;
      },
      hold: () => {
        shot.at = b.tick;
        pbLsHold(user, 'WingsBurst', 5);
        b.flash([226, 190, 255], 0.22, 6);
        b.sfx('screech', 0.9, user.x, 0.6);
      },
      onFire: (i, state) => {
        shot.ang = state.ang;
        pbLsHold(user, 'WingsBurst', state.tail > 0.5 ? 8 : i < 6 ? 5 : 6 + (Math.floor(i / 4) % 2));
        b.shakeAdd(0.07);
        if (state.len < state.reach - 1 && state.reach < Infinity) return;
        // it tears up the ground where it bites
        const at = foot(state), wide = state.len * PB_SL_CONE.open * 0.7; // prettier-ignore
        if (i % 8 === 0) b.fx.add({ x: at.x, y: at.y, life: 20, size: wide * 0.5, size1: wide * 1.9, stops: PB_SL_STOPS.dark, shape: 'ring', layer: 'ground', width: 3, squash: 0.42 });
        if (i % 3 === 0) dust(b, at.x + rng.range(-wide, wide), at.y + rng.range(-4, 6), 2, 1.4);
        if (i % 9 === 8) b.decals.crack(at.x + rng.range(-wide, wide) * 0.8, at.y + rng.range(-3, 8), rng.range(14, 26), rng.range(0, Math.PI * 2));
        for (let n = 0; n < 2; n++)
          b.fx.add({ x: at.x + rng.range(-wide, wide), y: at.y, vx: rng.range(-2.4, 2.4), vz: rng.range(1.5, 4.5), grav: 0.16, life: rng.int(14, 26), size: rng.range(1.6, 3.4), size1: 0.6, stops: n ? PB_SL_STOPS.dark : PB_SL_STOPS.light, shape: 'px', glow: 0.7 });
      },
      drawOrb: (ctx, p, r, t, state) => {
        if (!PB_SL_FX.ready || state.fired || state.orb <= 0.02) return;
        glow(ctx, p.x, p.y, r * 2.6, PB_SL_LIGHT.colors.halo, 0.5 * state.orb);
        pbFxPieceAt(ctx, pbFxFrame(PB_SL_FX.blast.swirl, t, 4), p, k * (0.45 + 0.75 * state.orb), { angle: -t * 0.05 });
        pbLmDrawOrb(ctx, p, r * 0.55, PB_SL_LIGHT.colors, t, glow, Math.min(1, state.orb * 1.5));
      },
      drawBeam: (ctx, p, end, t, state) => {
        if (!PB_SL_FX.ready) return;
        const since = b.tick - shot.at, opens = pbLmEaseOut(Math.min(1, Math.max(0, (since - 4) / 9))) * (1 - state.tail), at = state.end; // prettier-ignore
        // Past the target's body it goes on down to the ground.
        const down = Math.sin(state.ang), bites = state.len >= state.reach - 1, on = bites && down > 0.25 ? Math.min(140, Math.max(0, (target.y - at.y) / down)) : 0; // prettier-ignore
        // Once the target is down it stays where it bit, and does not run on over it.
        if (state.reach < Infinity || !shot.hasBitten) shot.to = { x: p.x + Math.cos(state.ang) * (state.len + on), y: p.y + Math.sin(state.ang) * (state.len + on) };
        shot.hasBitten ||= bites;
        const { to } = shot;
        pbSlDrawCone(ctx, PB_SL_FX, beak(), to, t, opens, k);
        if (state.tail) return;
        glow(ctx, to.x, to.y, (state.len * PB_SL_CONE.open + 20) * opens, PB_SL_LIGHT.colors.halo, 0.45);
      },
      onHit: (dealt, state) => {
        const at = foot(state);
        b.sfx('at32mc_ab_impact', 1, target.x, 0.8);
        b.sfx('dbv4m_dark_impact', 0.9, target.x);
        pbLmBurst(b, target, { stops: PB_SL_STOPS.light, count: 30, ring: 60 + 30 * k, flash: [214, 170, 255] });
        pbBreakGround(b, at.x, at.y + 1, Math.min(34, 13 * k + target.radius * 0.5));
      },
    });
    shot.over = b.tick;
    b.camWide = null;
    // It sinks back to where it flies.
    for (let i = 0; i < 14; i++) {
      user.z = pbLmLerp(height, home, (i + 1) / 14);
      yield;
    }
  } finally {
    visual.dead = true;
    user.scripted = false;
    b.loopStop(loop);
    if (b.camWide?.owner === user) b.camWide = null;
  }
} // prettier-ignore

/**
 * Adds the hidden species pbShadowLugiaMoves, the holder of both its moves, to the species table (as pbLugiaMoves: patch 21).
 * @param {object} table  the engine's species table
 * @param {{glow: Function, beams: object, dust: Function}} helpers  the engine's soft glow, beam functions and dust
 */
function pbAddShadowLugiaMoves(table, helpers) {
  const base = table.bisharp;
  if (!base) throw new Error('pbShadowLugiaMoves: no bisharp to base the move holder on');
  const shadowBlast = {
    ...{ name: 'Shadow Blast', type: 'dark', cat: 'phys', power: 80, range: [60, 300], cooldown: 270, highCrit: true },
    ...{ beam: true, pbEngineBeam: true, pbOwnSize: true }, // (drawn to its user's size already: patch 39)
    *run(b, user, target) {
      yield* pbShadowBlast(b, user, target, this, helpers);
    },
  };
  const shadowStorm = {
    ...{ name: 'Shadow Storm', type: 'dark', cat: 'spec', power: 95, range: [60, 260], cooldown: 330, pbOwnSize: true },
    *run(b, user, target) {
      yield* pbShadowStorm(b, user, target, this, helpers);
    },
  };
  table.pbShadowLugiaMoves = { ...base, moves: [shadowBlast, shadowStorm], locked: true, held: true, mega: undefined, megaAlt: undefined };
}
