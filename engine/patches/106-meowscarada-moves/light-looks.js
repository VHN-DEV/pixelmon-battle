// Engine patch 106-meowscarada-moves: Meowscarada's Dark Pulse and Tera Blast (what each shows: prelude.js).

/* ------------------------------------------------------------------------------------------------------------ Dark Pulse */

/** The outline of a flower of `lobes` petals, `r` from its middle to their tips, lying a little on the ground, as the sheet's rings. */
function pbMcFlowerPath(ctx, { x, y }, r, lobes, turn) {
  ctx.beginPath();
  for (let n = 0; n <= 96; n++) {
    const a = (n / 96) * Math.PI * 2, far = r * (0.8 + 0.2 * Math.abs(Math.sin((a * lobes) / 2 + turn))); // prettier-ignore
    ctx.lineTo(x + Math.cos(a) * far, y + Math.sin(a) * far * 0.62);
  }
  ctx.closePath();
}

// (The engine's rings: five, 4.2 px a tick, each strikes as it passes over the foe; the last ones die down before they are far.)
function* pbMcDarkPulse(b, user, target, move, { glow }) {
  const GATHERS = 26, COUNT = 5, GAP = 11, LASTS = 40, SPEED = 4.2, height = user.z, rings = [], charge = { power: 0 }; // prettier-ignore
  const middle = () => ({ x: user.x, y: user.y - user.z - user.bodyH * 0.45 });
  const visual = pbMcVisual(b, {
    layer: 'top',
    owner: 'arena',
    draw: (ctx, t, age, { ring: { open } }) => {
      for (const { x, y, r, age: gone, turn } of rings) {
        const u = gone / LASTS;
        if (u >= 1) continue;
        if (r < 18) {
          pbFxPieceAt(ctx, open[1], { x, y }, (r * 1.25) / 28, { alpha: 0.95 });
          continue;
        }
        ctx.save();
        ctx.globalAlpha *= Math.min(1, 2.2 * (1 - u));
        ctx.lineJoin = 'round';
        for (const [share, lobes, bands] of [
          [
            1,
            8,
            [
              ['rgba(30, 0, 52, 0.55)', 8],
              ['#8a08c8', 4.4],
              ['#c65cff', 1.4],
            ],
          ],
          [
            0.62,
            4,
            [
              ['rgba(60, 0, 50, 0.5)', 5.4],
              ['#d402b0', 2.8],
              ['#ff7ae6', 0.9],
            ],
          ],
        ])
          // prettier-ignore
          for (const [colour, wide] of bands) {
            pbMcFlowerPath(ctx, { x, y }, r * share, lobes, turn);
            ctx.strokeStyle = colour;
            ctx.lineWidth = Math.max(0.6, wide * (1 - 0.6 * u));
            ctx.stroke();
          }
        ctx.restore();
      }
      if (charge.power < 0.02 || user.hidden) return;
      const at = middle();
      glow(ctx, at.x, at.y, 40 * pbMcSize(user) * 2 * charge.power, [170, 20, 210], 0.45 * charge.power);
      if (charge.isGathering) pbFxPieceAt(ctx, open[0], pbMcPaw(user), pbMcSize(user) * charge.power, { angle: t * 0.05 });
    },
  });
  let dealt = 0;
  try {
    b.sfx('ghost', 0.9, user.x, 0.5);
    b.sfx('psy_loop', 0.7, user.x, 0.5);
    charge.isGathering = true;
    for (let i = 0; i < GATHERS; i++) {
      user.face(pbLmAngle(user, target));
      pbZrHold(user, 'CrossesArms', Math.min(1, Math.floor(i / 13)));
      charge.power = pbLmChargeGrowth(i, GATHERS);
      pbLmInflow(b, middle(), PB_MC_STOPS.night, { near: 18, far: 42 });
      pbGgNight(b, 0.45 * charge.power);
      yield;
    }
    charge.isGathering = false;
    b.threat(user, target, 'proj', {});
    for (let i = 0; i < 64 || (i < 82 && rings.some(({ hasHit, age }) => !hasHit && age < 36)); i++) {
      const isAloft = i < COUNT * GAP;
      pbZrHold(user, isAloft ? 'ToeSpin' : 'CrossesArms', isAloft ? Math.floor(i / 4) % 3 : 2);
      user.z = pbLmLerp(user.z, height + (isAloft ? 6 : 0), 0.25);
      if (i % GAP === 0 && isAloft) {
        // (as fast as it takes to be there in 32 ticks: patch 67)
        const at = middle(), speed = Math.min(13, Math.max(SPEED, Math.hypot(target.x - at.x, (target.y - 8 - at.y) / 0.62) / 32)); // prettier-ignore
        rings.push({ ...at, r: 8, speed, age: 0, turn: b.vrng.range(0, 3), hasHit: false });
        b.sfx('ghost', 0.6, user.x, 0.6 + (0.06 * i) / GAP);
        b.shakeAdd(0.2);
      }
      for (const ring of rings) {
        ring.age++;
        ring.r += ring.speed;
        if (ring.hasHit || target.hidden || Math.abs(Math.hypot(target.x - ring.x, (target.y - 8 - ring.y) / 0.62) - ring.r) >= 9) continue;
        ring.hasHit = true;
        dealt += b.hit(user, target, move, { frac: 0.2, kb: 2, kbAng: pbLmAngle(ring, target), hitstop: 5, shake: 0.45, fx: 'ghost', stream: true, flinch: 0.04 }) || 0; // prettier-ignore
        pbLmSparks(b, pbLmBody(target), PB_MC_STOPS.night, 9, [1.4, 3.8]);
      }
      charge.power = Math.max(0, charge.power - 0.016);
      pbGgNight(b, 0.45);
      yield;
    }
    if (!dealt && !rings.some(({ hasHit }) => hasHit)) b.miss(target, move);
    pbTfRest(user);
    for (let i = 0; i < 12; i++) yield;
  } finally {
    visual.dead = true;
    user.z = height;
    user.freezeFrame = null;
  }
}

/* ------------------------------------------------------------------------------------------------------------ Tera Blast */

function* pbMcTeraBlast(b, user, target, move, helpers) {
  const size = pbMcSize(user), CLOSES = 14, BREAKS = 22, GATHERS = 46, foot = () => ({ x: user.x, y: user.y - user.z + 3 }); // prettier-ignore
  const cover = pbMcCovers(user, user, 62, 1.6), beamSize = size * 1.15, crystals = { shown: 0 }; // prettier-ignore
  const visual = pbMcVisual(b, {
    layer: 'depth',
    y: () => user.y + 1,
    draw: (ctx, t, age, { tera: { crystal } }) => {
      if (!crystals.shown) return;
      // they shoot up out of the ground, round it
      const { x, y } = foot(), piece = crystal[0], h = piece.h * crystals.shown; // prettier-ignore
      pbFxPieceAt(ctx, { ...piece, h, py: h }, { x, y }, cover, {});
      helpers.glow(ctx, x, y - 40 * cover, 60 * cover, [90, 220, 255], 0.35 * crystals.shown);
    },
  });
  /** The pose of a tick of its gathering: within the crystals; crowned, the light in its paws. */
  const poses = (i) =>
    pbZrHold(user, i < CLOSES ? 'CrossesArms' : i < 32 ? 'TeraStand' : 'TeraCast', i < CLOSES ? 0 : i < 32 ? Math.floor(i / 5) % 3 : 0);
  try {
    yield* pbLmChargedBeam(b, user, target, { ...move, cat: pbLmBestCategory(user) }, helpers, {
      from: () => pbMcPaw(user),
      gather: GATHERS,
      fire: 40,
      width: 11 * size,
      orb: { colors: { halo: [96, 236, 120], rim: [176, 250, 150], core: [246, 255, 236] }, radius: 12 },
      stops: PB_MC_STOPS.crystal,
      hit: { frac: 1, kb: 3.4, hitstop: 12, shake: 0.8, punch: 0.16, fx: 'leaf', burst: false },
      pose: ['Charge', 'Idle'],
      gatherSfx: [['mega_xy_chime', 0.6, 0.9]],
      fireSfx: [['beam', 0.8, 1.1], ['og11_jet', 0.4, 1.2]], // prettier-ignore
      hold: () => {},
      onGather: (i) => {
        crystals.shown = i < BREAKS ? Math.min(1, (i + 1) / CLOSES) : 0;
        poses(i);
        if (i === 4) b.sfx('nm3raic_sprout', 0.6, user.x, 0.7);
        if (i !== BREAKS) return;
        pbMcBurst(b, 'tera.shell', foot(), { k: cover, ticks: 4 });
        pbLmSparks(b, pbLmBody(user), PB_MC_STOPS.crystal, 22, [2, 5]);
        b.flash([210, 246, 255], 0.2, 4);
        b.shakeAdd(0.35);
        b.sfx('shell_hit', 0.8, user.x, 1.5);
        b.sfx('twinkle', 0.7, user.x, 1.2);
      },
      onFire: (i) => pbZrHold(user, 'TeraCast', i < 3 ? 2 : 3 + (Math.floor(i / 5) % 2)),
      drawOrb: (ctx, at, r, t, state) => {
        if (!PB_MC_FX.ready || user.anim !== 'TeraCast') return;
        const { ball } = PB_MC_FX.tera, k = state.fired ? 1 : Math.max(0, (state.orb * GATHERS - 32) / (GATHERS - 32)); // prettier-ignore
        helpers.glow(ctx, at.x, at.y, 34 * size * k, [96, 236, 120], 0.6);
        if (!state.fired) pbFxPieceAt(ctx, pbFxFrame(ball, t, 3), at, size * 1.1 * k);
      },
      drawBeam: (ctx, from, end, t, state) => {
        if (!PB_MC_FX.ready) return;
        const { start, body, head, thin, thinBody } = PB_MC_FX.tera, n = Math.floor(t / 3) % 2, runsDry = Math.min(2, Math.floor(state.tail * 3)); // prettier-ignore
        pbFxBeam(ctx, from, end, beamSize, state.tail ? { start: thin[runsDry], body: thinBody[runsDry], alpha: 0.95 } : { start: start[n], body: body[n], end: head[n], alpha: 0.95 }); // prettier-ignore
      },
      onHit: (dealt, { end }) => {
        pbMcBurst(b, 'tera.shell', { x: target.x, y: target.y + 3 }, { k: pbMcCovers(user, target, 66, 2.2), ticks: 4, from: 1 });
        pbLmSparks(b, end, PB_MC_STOPS.crystal, 22, [2, 5.4]);
        b.sfx('shell_hit', 0.9, target.x, 1.2);
        b.flash([210, 250, 200], 0.14, 4);
      },
    });
    pbTfRest(user);
  } finally {
    visual.dead = true;
  }
}

/**
 * Adds the hidden species pbMeowscaradaMoves, the holder of the move the engine lacked, to the species table (as pbLugiaMoves: patch 21).
 * @param {object} table  the engine's species table
 * @param {{glow: Function, beams: object}} helpers  the engine's soft glow and its beams
 */
function pbAddMeowscaradaMoves(table, helpers) {
  const base = table.bisharp;
  if (!base) throw new Error('pbMeowscaradaMoves: no bisharp to base the move holder on');
  const teraBlast = {
    name: 'Tera Blast',
    type: 'grass', // (its Tera Type)
    cat: 'spec',
    power: 80,
    range: [40, 230],
    cooldown: 192,
    beam: true,
    pbEngineBeam: true,
    pbOwnSize: true, // (drawn to its user's size already: patch 39)
    *run(b, user, target) {
      yield* pbMcTeraBlast(b, user, target, this, helpers);
    },
  };
  table.pbMeowscaradaMoves = { ...base, moves: [teraBlast], locked: true, held: true, mega: undefined, megaAlt: undefined };
}
