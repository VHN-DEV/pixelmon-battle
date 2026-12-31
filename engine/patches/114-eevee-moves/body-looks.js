// Engine patch 114-eevee-moves: what Eevee does with its body and its mouth (what each shows: prelude.js). Each keeps its move's own rules: the
// quarter of its damage it takes itself, the rest after Hyper Beam, how long the pane stands.

/* ------------------------------------------------------------------------------------------------------------- Take Down */

function* pbEvTakeDown(b, user, target, move, helpers) {
  const size = pbEvSize(user), { glow, slam } = helpers; // prettier-ignore
  const comet = (ctx, t, { comet: { rush } }, { power, facing, isFlying }, alpha) => {
    if (isFlying) pbFxPieceAt(ctx, pbFxFrame(rush, t, 2), pbTfMiddle(user), size * 1.4, { ...pbFxToward(facing), alpha: alpha * power });
  };
  yield* pbTfRush(b, user, target, move, helpers, {
    drawnWith: pbEvVisual,
    runs: true,
    sounds: ['ag31mc_td_charge', 'wind_loop'],
    stagger: 10,
    gather: 18,
    stand: (i) => {
      pbZrHold(user, 'Ducks', Math.floor(i / 5) % 2);
      pbLmInflow(b, pbTfMiddle(user), PB_EV_STOPS.gold, { near: 14, far: 30, size: [1, 2] });
      if (i % 6 === 0) pbEvBurst(b, 'dust.wisps', { x: user.x, y: user.y + 2 }, { k: size * 0.4, ticks: 5 });
    },
    rush: { speed: 7, ticks: 36, turn: 0.18, gap: 2 },
    fly: (i) => {
      pbZrHold(user, 'Charges', Math.floor(i / 2) % 3);
      if (i % 3 === 0) user.afterimage(PB_EV_GOLD, 8);
      if (i % 5 === 0) pbEvBurst(b, 'dust.wisps', { x: user.x, y: user.y + 2 }, { k: size * 0.5, ticks: 5 });
    },
    visual: { y: () => user.y - 1.5 },
    behind: (ctx, t, fx, state) => {
      const at = pbTfMiddle(user);
      glow(ctx, at.x, at.y, user.bodyH * 1.5, PB_EV_GOLD, 0.55 * state.power);
      if (!state.isFlying) return;
      // golden light streams off behind it (the fire of Snorlax's Pulverizing Pancake, patch 111)
      const flow = { x: -Math.cos(state.facing) * 1.5, y: -Math.sin(state.facing) * 1.5 - 0.3 };
      pbSxFire(ctx, at.x, at.y, user.bodyH * (0.35 + 0.5 * state.power), t, flow);
      comet(ctx, t, fx, state, 0.45);
    },
    over: (ctx, t, fx, state) => comet(ctx, t, fx, state, 0.2),
    blow: { kb: 5, hitstop: 13, shake: 0.9, punch: 0.2, fx: 'spark' },
    strike: ({ facing }) => {
      const at = pbLmBody(target);
      slam(b, target.x, target.y, 1, { ang: facing, sfx: false, ringCol: '#ffe88a' });
      pbLmSparks(b, at, PB_EV_STOPS.gold, 22, [2, 5]);
      b.fx.add({ ...at, life: 18, size: 8, size1: Math.max(48, target.bodyH * 1.6), stops: PB_EV_STOPS.gold, shape: 'ring', width: 3 });
      b.sfx('og11_stomp', 0.8, target.x);
    },
    leave: (i) =>
      i < 6 ? pbZrHold(user, 'BrowRam', 3 + Math.floor(i / 2)) : pbZrHold(user, 'TumblesBack', Math.min(1, Math.floor((i - 6) / 3))),
    after: (dealt) => {
      pbTfRecoil(b, user, dealt, 4);
      pbZrHold(user, 'Winces', 0);
    },
  });
}

/** (Dig's emergence, on the tick the engine has it come up: acted-looks.js.) */
function pbEvComesUp(b, user) {
  const k = pbEvShotSize(user), at = { x: user.x, y: user.y + 2 }; // prettier-ignore
  pbEvBurst(b, 'rocks.burst', { x: at.x, y: at.y - 8 * k }, { k: k * 1.5, ticks: 4, grow: 0.25 });
  pbEvBurst(b, 'dust.curls', { x: at.x, y: at.y }, { from: 1, k: k * 0.95, ticks: 5 });
}

/* ------------------------------------------------------------------------------------------------------------ Hyper Beam */

/** Its ball of light, of radius r: rose, or in other colours (the glow round it, then from its rim to its core). */
function pbEvDrawBall(ctx, p, r, glow, t, [halo, rim, body, core] = [PB_EV_ROSE, '#ff5ca0', '#ffb8dc', '#fff2fa']) {
  glow(ctx, p.x, p.y, r * 2.8, halo, 0.6);
  for (const [part, colour] of [
    [1, rim],
    [0.86, body],
    [0.72 + 0.05 * Math.sin(t * 0.7), core],
  ]) {
    // prettier-ignore
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r * part, 0, Math.PI * 2);
    ctx.fill();
  }
}

function* pbEvHyperBeam(b, user, target, move, helpers) {
  const e = pbEvShotSize(user) / 0.62, radius = 12 * e, k = e * 0.8, { glow } = helpers; // prettier-ignore
  const rings = (size) =>
    b.fx.add({ ...pbLmBody(target), life: 14, size: 8, size1: size * e, stops: PB_EV_STOPS.rose, shape: 'ring', width: 3 });
  yield* pbBlHyperBeam(b, user, target, move, helpers, {
    from: ({ orb, facing, fired }) => pbLmOrbAtMouth(user, facing, radius * (fired ? 0.2 : orb), false),
    orb: { colors: { halo: PB_EV_ROSE, rim: [255, 190, 224], core: [255, 255, 255] }, radius },
    width: 22 * e,
    stops: PB_EV_STOPS.rose,
    pose: ['Charge'],
    hold: () => {},
    gatherSfx: [['beam_charge', 1, 1]],
    fireSfx: [['beam', 1, 1], ['explosion', 0.5, 1]], // prettier-ignore
    onGather(i, { orb }) {
      pbZrHold(user, 'BeamStance', Math.min(3, Math.floor(i / 7)));
      b.shakeAdd(0.02 * orb);
    },
    drawOrb: (ctx, p, r, t, { fired }) => !fired && r > 0.5 && pbEvDrawBall(ctx, p, r, glow, t),
    drawBeam: (ctx, from, to, t, { tail }) => {
      if (!PB_EV_FX.ready) return;
      const { root, length, head } = PB_EV_FX.beam, way = pbLmAngle(from, to), far = pbLmDistance(from, to), beat = Math.sin(t * 0.9); // prettier-ignore
      for (let at = 0; at < far; at += 16 * e) glow(ctx, from.x + Math.cos(way) * at, from.y + Math.sin(way) * at, 28 * e, PB_EV_ROSE, 0.2);
      const thick = tail ? Math.max(0.15, 1 - tail) : 1; // (it thins out as it ends)
      pbFxBeam(ctx, from, to, k, {
        start: tail ? null : root[0],
        body: length[Math.floor(t / 2) % 2],
        end: head[Math.floor(t / 3) % 2],
        sy: (1 + 0.07 * beat) * thick,
      });
      // two strands of light wind round it
      ctx.lineWidth = 1.6 * e;
      for (const side of [-1, 1]) {
        ctx.strokeStyle = side < 0 ? 'rgba(255,255,255,0.8)' : 'rgba(255,150,200,0.8)';
        ctx.beginPath();
        for (let at = 14 * e; at < far - 6 * e; at += 3 * e) {
          const off = side * Math.sin(at / (11 * e) - t * 0.7) * 15 * e * thick;
          ctx.lineTo(from.x + Math.cos(way) * at - Math.sin(way) * off, from.y + Math.sin(way) * at + Math.cos(way) * off);
        }
        ctx.stroke();
      }
    },
    // it braces itself
    onFire(i, { ang, tail, end, len }) {
      pbZrHold(user, 'BeamStance', 4 + (Math.floor(i / 3) % 4));
      if (tail) return;
      if (i % 2 === 0) pbLmSparks(b, end, PB_EV_STOPS.rose, 3, [1.5, 4.5]);
      if (len > 10 && i % 3 === 0) b.decals.scorch(user.x + Math.cos(ang) * len * b.vrng.range(0.2, 1), user.y + Math.sin(ang) * len * b.vrng.range(0.2, 1), 4 * e); // prettier-ignore
      b.shakeAdd(0.07);
    },
    strikes: () => rings(40),
    bursts({ ang }) {
      rings(70);
      helpers.slam(b, target.x, target.y, 1.5, { ang, sfx: false, ringCol: '#ffb0d4' });
      b.flash([255, 210, 232], 0.3, 7);
      b.sfx('explosion', 0.9, target.x, 1.1);
    },
  });
  if (user.fainted) return;
  for (let i = 0; i < 80; i++) {
    pbZrHold(user, 'Dazed', Math.floor(i / 6) % 6);
    yield;
  }
  pbTfRest(user);
}
pbEvHyperBeam.pbEngineBeam = true;

/* --------------------------------------------------------------------------------------------------------------- Reflect */

/** The pane before it: rose glass, taller than it is, at a slant as the way it faces; `open` 0..1 how far it has risen, `shut` faded. */
function pbEvDrawPane(ctx, at, way, high, { open, shut, flash }, t) {
  const side = Math.cos(way) < 0 ? -1 : 1, wide = high * 0.42, slope = wide * 0.45 * side, rise = high * open, alpha = 1 - shut; // prettier-ignore
  const corners = [[-wide / 2, slope / 2], [wide / 2, -slope / 2], [wide / 2, -slope / 2 - rise], [-wide / 2, slope / 2 - rise]]; // prettier-ignore
  const trace = () => {
    ctx.beginPath();
    for (const [x, y] of corners) ctx.lineTo(at.x + x, at.y + y);
    ctx.closePath();
  };
  ctx.save();
  trace();
  ctx.fillStyle = pbLmRgba([255, 150, 206], (0.34 + 0.4 * flash) * alpha);
  ctx.fill();
  ctx.clip();
  // a sheen slides over it
  const slide = at.x - wide + (((t * 1.2) % 60) / 60) * wide * 2.4;
  ctx.fillStyle = pbLmRgba([255, 255, 255], 0.4 * alpha);
  ctx.beginPath();
  for (const [x, y] of [
    [0, 0],
    [wide * 0.28, 0],
    [wide * 0.28 + high * 0.4, -high * 1.4],
    [high * 0.4, -high * 1.4],
  ])
    // prettier-ignore
    ctx.lineTo(slide + x - high * 0.2, at.y + high * 0.2 + y);
  ctx.fill();
  ctx.restore();
  trace();
  ctx.strokeStyle = pbLmRgba([255, 236, 248], 0.95 * alpha);
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

/** What of Reflect is Eevee's (Gardevoir's, and its Light Screen: patch 89): which screen it is, its pose at tick i, the pane, its light, and what is said. */
const PB_EV_REFLECT = {
  kind: 'reflect',
  poses: (user, i) => pbZrHold(user, 'RearsUp', Math.min(2, Math.floor(i / 5))),
  drawPane: pbEvDrawPane,
  light: [255, 150, 206],
  stops: PB_EV_STOPS.rose,
  says: ['REFLECT RAISED PHYSICAL DEFENSE!', '#ffc8e2'],
};

function* pbEvReflect(b, user, target, move, { glow, screen }, look = PB_EV_REFLECT) {
  const SET = 28, STANDS = 34, pane = { open: 0, shut: 0, flash: 0 }, way = pbLmAngle(user, target), high = Math.max(28, user.bodyH * 1.9); // prettier-ignore
  const foot = () => ({ x: user.x + Math.cos(way) * (user.radius + 9), y: user.y + Math.sin(way) * (user.radius + 5) + 1 });
  const visual = b.visual({
    layer: 'depth',
    y: () => foot().y,
    draw: (ctx, t) => {
      if (user.hidden || pane.open <= 0 || pane.shut >= 1) return;
      const at = foot();
      glow(
        ctx,
        at.x,
        at.y - high * 0.5 * pane.open,
        high * (0.7 + 0.4 * pane.flash),
        look.light,
        (0.3 + 0.2 * pane.flash) * (1 - pane.shut),
      );
      look.drawPane(ctx, at, way, high, pane, t);
    },
  });
  try {
    user.face(way);
    b.sfx('psy_loop', 0.45, user.x, 1.1);
    for (let i = 0; i < STANDS + 8; i++) {
      look.poses(user, i);
      const at = foot();
      if (i < 16) pbLmInflow(b, { x: at.x, y: at.y - high * 0.4 }, look.stops, { near: 14, far: 34, size: [1.2, 2.4] });
      if (i === 12) b.sfx('dbme_reflect_set', 1, user.x);
      pane.open = pbLmEaseOut(Math.max(0, Math.min(1, (i - 9) / 11)));
      if (i === SET) {
        // it stands: it guards the whole side
        pane.flash = 1;
        screen(b, user, look.kind);
        pbLmSay(b, user, ...look.says);
        pbLmSparks(b, { x: at.x, y: at.y - high * 0.5 }, look.stops, 18, [1.5, 4]);
        b.sfx('shell_hit', 0.4, user.x, 1);
      }
      pane.flash *= 0.88;
      pane.shut = Math.max(0, (i - STANDS + 1) / 8);
      yield;
    }
    pbTfRest(user);
    for (let i = 0; i < 6; i++) yield;
  } finally {
    visual.dead = true;
    user.freezeFrame = null;
  }
}
