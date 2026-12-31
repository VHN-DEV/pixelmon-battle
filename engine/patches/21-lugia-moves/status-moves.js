// Engine patch 21-lugia-moves: the moves without a blow (what each shows: prelude.js), and how much each is worth to the AI.

/* ----------------------------------------------------------------------------------------------------------- Telekinesis */

/** How high the target is lifted, and for how many ticks it hangs there. */
const PB_TK = { height: 46, ticks: 90 };

const pbTelekinesisWorth = (user, target) => (target.sub || target.stagger > 0 || target.pbLifted ? 0 : 50);

/** What holds the target up, `alpha` strong: flares turning under it, the sheet's. */
const PB_LS_LIFTS = {
  visual: pbLsVisual,
  draw: (ctx, { sphere }, target, k, t, alpha) => {
    const at = pbLmBody(target);
    sphere.flare.forEach((flare, i) =>
      pbFxPieceAt(ctx, flare, { x: at.x, y: at.y + target.bodyH * (0.5 - i * 0.35) + 2 * Math.sin(t * 0.2 + i) }, k * (0.55 + 0.08 * Math.sin(t * 0.3 + i * 2)), { alpha }),
    );
  },
};

/** The target rises and hangs helpless, then drops, what holds it drawn round it (`look`: another Pokémon's, patch 89). It outlives the move, so it can be struck. */
function pbLsLift(b, user, target, look = PB_LS_LIFTS) {
  const k = user.scale, { height, ticks } = PB_TK;
  target.pbLifted = true;
  pbLmSay(b, target, `${target.name} WAS HURLED INTO THE AIR!`, '#ffb0f0');
  look.visual(b, {
    layer: 'depth',
    y: () => target.y - 1,
    owner: 'arena',
    update: (age) => {
      const over = age >= ticks || !pbLmCanHit(target) || !b.fighters.includes(target);
      if (!over) pbLsCarry(b, target, target.x, target.y, height * Math.min(1, age / 16) + 2 * Math.sin(age * 0.15));
      else {
        target.pbLifted = false;
        target.stagger = Math.min(target.stagger, 12);
        target.vz = -1;
      }
      return over;
    },
    draw: (ctx, t, age, fx) => look.draw(ctx, fx, target, k, t, Math.min(1, age / 8, (ticks - age) / 10)),
  });
}

function* pbTelekinesis(b, user, target, move) {
  const k = user.scale, sphere = { grow: 0, at: null, facing: pbLmAngle(user, target) };
  const vis = pbLsVisual(b, {
    layer: 'top',
    draw: (ctx, t, age, fx) => {
      if (user.hidden) return;
      const at = sphere.at || pbLmOrbAtMouth(user, sphere.facing, 13 * k * sphere.grow, true);
      if (sphere.grow > 0.02) pbFxPieceAt(ctx, pbFxFrame(fx.sphere.ball, t, 4), at, k * sphere.grow);
    },
  });
  try {
    // A sphere grows at its mouth, its wings drawn in...
    b.sfx('psy_loop', 0.6, user.x);
    b.sfx('e18_eyeflash', 0.6, user.x);
    for (let i = 0; i < 34; i++) {
      pbLsHold(user, 'PsyCast', i < 8 ? 0 : 1);
      sphere.facing = pbLmTurnTo(user, target, sphere.facing, 0.2);
      sphere.grow = pbLmChargeGrowth(i, 34);
      pbLmInflow(b, pbLmOrbAtMouth(user, sphere.facing, 13 * k * sphere.grow, true), PB_LS_PSYCHIC);
      b.dimT = 0.25 * Math.min(1, i / 10);
      yield;
    }
    // ...and floats over to the target on an arc as they sweep open.
    const from = pbLmOrbAtMouth(user, sphere.facing, 13 * k, false);
    b.sfx('m8b_psy_launch', 0.8, user.x);
    for (let i = 1; i <= 18; i++) {
      pbLsHold(user, 'PsyCast', Math.min(5, 2 + Math.floor(i / 4)));
      const u = i / 18, to = pbLmBody(target);
      sphere.at = { x: pbLmLerp(from.x, to.x, u), y: pbLmLerp(from.y, to.y, u) - 34 * Math.sin(u * Math.PI) };
      yield;
    }
    sphere.grow = 0;
    if (!pbLmCanHit(target) || target.protecting || target.sub) b.miss(target, move);
    else {
      b.sfx('m8b_psy_whoosh', 0.9, target.x);
      pbLmBurst(b, target, { stops: PB_LS_PSYCHIC, count: 18, ring: 40 });
      pbLsLift(b, user, target);
    }
    vis.dead = true;
    pbLmReleaseShot(user);
    for (let i = 0; i < 8; i++) yield;
  } finally {
    vis.dead = true;
    user.freezeFrame = null;
  }
}

/* -------------------------------------------------------------------------------------------------------------- Psych Up */

/** Worth as much as the target's stat changes are better than its own, as Heart Swap (patch 07). */
const pbPsychUpWorth = (user, target) => pbHeartSwapWorth(user, target);

function* pbPsychUp(b, user, target, move) {
  const k = user.scale, halo = { on: null, u: 0, rise: 0 }, TRIP = 26;
  const head = (f) => pbLmHeadTip(f, { x: 0, y: -1 }) || f.pt('head');
  const vis = pbLsVisual(b, {
    layer: 'top',
    draw: (ctx, t, age, fx) => {
      const rings = fx.halo.ring, last = rings.length - 1;
      if (halo.on === 'target') pbFxPieceAt(ctx, rings[Math.round(last * (1 - halo.u))], head(target), k, { alpha: halo.u * 2 }); // it closes over the target's head
      if (halo.on === 'across') {
        const from = head(target), to = head(user);
        pbFxPieceAt(ctx, rings[0], { x: pbLmLerp(from.x, to.x, halo.u), y: pbLmLerp(from.y, to.y, halo.u) - 30 * Math.sin(halo.u * Math.PI) }, k);
      }
      if (halo.on === 'user') pbFxPieceAt(ctx, pbFxOnce(rings, halo.u), head(user), k, { alpha: 2 - 2 * halo.u }); // and rises off its own
    },
  });
  try {
    user.face(pbLmAngle(user, target));
    b.sfx('lg13r3d_psy_gather', 0.7, user.x);
    const gone = !pbLmCanHit(target);
    // A halo comes down over the target's head...
    halo.on = gone ? null : 'target';
    for (let i = 0; i < 24; i++) {
      pbLsHold(user, 'Halo', i < 4 ? 0 : 1);
      halo.u = (i + 1) / 24;
      yield;
    }
    // ...crosses over to the user...
    if (!gone) {
      halo.on = 'across';
      b.sfx('m8b_psy_whoosh', 0.7, target.x, 1.2);
      for (let i = 0; i < TRIP; i++) {
        halo.u = (i + 1) / TRIP;
        yield;
      }
    }
    // ...and sinks in: it has taken on the target's stat changes.
    if (gone || !pbLmCanHit(target)) b.miss(target, move);
    else {
      user.stages = { ...target.stages };
      pbLmSay(b, user, `${user.name} COPIED ${target.name}'S STAT CHANGES!`, '#ffd27a');
      b.sfx('twinkle', 0.8, user.x);
      pbLmBurst(b, user, { stops: PB_LS_PSYCHIC, count: 16, ring: 36, speed: [0.6, 2] });
    }
    halo.on = 'user';
    for (let i = 0; i < 20; i++) {
      halo.u = (i + 1) / 20;
      yield;
    }
    pbLmReleaseShot(user);
  } finally {
    vis.dead = true;
    user.freezeFrame = null;
  }
}

/* ------------------------------------------------------------------------------------------------------------- Whirlwind */

/** Worth blowing away: a foe that has raised its stats, while its team has another to come in. */
const pbWhirlwindWorth = (user, target) => {
  const bench = user.b?.rk?.sides?.[target.side]?.mons || user.b?.teams?.[target.side]?.mons || [];
  if (!bench.some((mon) => mon && mon !== target && !mon.fainted)) return 0;
  const raised = Object.values(target.stages || {}).reduce((sum, n) => sum + Math.max(0, n || 0), 0);
  return raised ? 40 + 30 * raised : 12;
};

function* pbWhirlwind(b, user, target, move) {
  yield* pbLsThrowWhirl(b, user, target, move, {
    frames: 'sand',
    height: 70 * user.scale,
    stops: PB_CM_DUST,
    sfx: 'mf4_typhoon',
    onReach: (way) => {
      if (target.protecting || target.sub) return void b.miss(target, move);
      if (target.action) b.abort(target);
      Object.assign(target, { kvx: Math.cos(way) * 7, kvy: Math.sin(way) * 5, stagger: Math.max(target.stagger || 0, 26) });
      target.vz = Math.max(target.vz || 0, 2.6);
      b.sfx('wind', 0.9, target.x);
      // the engine's Dragon Tail rule: dragged out, another of its team comes in (nothing more where it is the last)
      Object.assign(target, { rkDragOut: b.tick, rkDragBy: user, rkDragUse: user.lastUsed?.[move.name] });
    },
  });
}

/* ------------------------------------------------------------------------------------------------------------- Safeguard */

/** How long Safeguard holds, ticks: as long as the engine's Reflect. */
const PB_SG_TICKS = 720;

/** Whether fighter `f` is under its side's Safeguard (asked by edits.js before any status or confusion); it says so. */
function pbSafeguarded(b, f) {
  if (!((b.pbSafeguard?.[f.side] || 0) > b.tick) || b.actor === f) return false;
  pbLmSay(b, f, 'PROTECTED BY SAFEGUARD!', '#ffc8f8');
  return true;
}

const pbSafeguardWorth = (user, target) => {
  if ((user.b?.pbSafeguard?.[user.side] || 0) > user.b?.tick || user.hp / user.maxHp < 0.4) return 0;
  return target.moves?.some((m) => m.cat === 'status') ? 45 : 14;
};

/** The sheet's "Guarding" panel: its size in sheet pixels, how many times that it is drawn, how far ahead it stands (of the user's radius),
 *  how steeply its upper and lower edges run, and its colours (its translucent fill, its rim, its shine). */
const PB_LS_PANEL = { w: 41, h: 27, size: 1.3, ahead: 0.6, slope: 0, fill: 'rgba(206,121,220,0.62)', rim: '#672675', shine: '#ffeafe' };

/**
 * The panel over the front of fighter `f`, drawn in sheet pixels.
 * @param {number} open  0..1: a pale flash growing to its size, then the panel whole; `shut` 0..1: it narrows to its front edge
 * @param {object} [panel]  PB_LS_PANEL, or another (Reflect's: patch 70)
 */
function pbLsDrawPanel(ctx, f, way, open, shut, t, panel = PB_LS_PANEL) {
  const { w, h, size, ahead, slope, fill, rim, shine } = panel, k = f.scale * size, c = pbLmBody(f);
  const left = Math.round(-w / 2 + w * shut), right = Math.round(w / 2), top = -Math.round(h / 2);
  if (left >= right || open <= 0) return;
  ctx.save();
  ctx.translate(c.x + Math.cos(way) * f.radius * ahead, c.y + Math.sin(way) * f.radius * 0.25);
  ctx.scale((Math.cos(way) < 0 ? -1 : 1) * k, k); // its front edge at +x
  ctx.transform(1, slope, 0, 1, 0, 0);
  if (open < 1) {
    ctx.fillStyle = shine;
    ctx.globalAlpha *= 0.85;
    ctx.fillRect((-w * open) / 2, (-h * open) / 2, w * open, h * open);
  } else {
    ctx.fillStyle = fill;
    ctx.fillRect(left, top, right - left, h);
    // two stripes of shine leaning back, running across every 50 ticks
    const span = w + h + 12, run = ((t * span) / 50) % span - h - 6;
    ctx.fillStyle = shine;
    for (let y = 0; y < h; y++)
      for (const [from, width] of [[0, 4], [7, 2]]) {
        const x = Math.round(run) - right + y + from, x0 = Math.max(left, x), x1 = Math.min(right, x + width);
        if (x1 > x0) ctx.fillRect(x0, top + y, x1 - x0, 1);
      }
    ctx.fillStyle = rim;
    ctx.fillRect(left, top, right - left, 1);
    ctx.fillRect(left, top + h - 1, right - left, 1);
    ctx.fillRect(left, top, 1, h);
    ctx.fillRect(right - 1, top, 1, h);
  }
  ctx.restore();
}

function* pbSafeguard(b, user, target) {
  const panel = { open: 0, shut: 0 }, way = pbLmAngle(user, target);
  const team = b.fighters.filter((f) => f && f.side === user.side && pbLmCanHit(f));
  const vis = b.visual({
    layer: 'top',
    draw: (ctx, t) => {
      for (const f of team) if (!f.hidden) pbLsDrawPanel(ctx, f, way, panel.open, panel.shut, t);
    },
  });
  try {
    user.face(way);
    user.play(pbLmPose(user, 'Charge', 'Idle'), { loop: true, speed: 0.7 });
    pbLsHold(user, 'Guard', 0);
    b.sfx('dbme_reflect_set', 0.8, user.x, 1.1);
    for (let i = 0; i < 10; i++) {
      panel.open = (i + 1) / 10;
      yield;
    }
    b.sfx('shell_hit', 0.5, user.x, 1.4);
    (b.pbSafeguard ||= [0, 0])[user.side] = b.tick + PB_SG_TICKS;
    for (const f of team) pbLmBurst(b, f, { stops: PB_LS_ROSE, count: 14, ring: 40, speed: [0.6, 2] });
    pbLmSay(b, user, `${user.name}'S TEAM IS CLOAKED IN A MYSTICAL VEIL!`, '#ffc8f8');
    for (let i = 0; i < 44; i++) yield;
    for (let i = 0; i < 10; i++) {
      panel.shut = (i + 1) / 10;
      yield;
    }
    pbLmReleaseShot(user);
  } finally {
    vis.dead = true;
    user.freezeFrame = null;
  }
}
