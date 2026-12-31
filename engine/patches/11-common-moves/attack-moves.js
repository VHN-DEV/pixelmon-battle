// Engine patch 11-common-moves: the attacks, after how the anime shows them, in the battle's pixel style (prelude.js holds them).
//
//   Bind          it closes in and coils round the target (vines for a Grass type), squeezing; the target stays bound: it cannot
//                 switch out and loses 1/32 of its HP every 3 s, four times, or until the binder leaves (the engine's Sand Tomb
//                 trap, rkTrap).
//   Vise Grip     it closes in and huge pincers clamp the target from both sides and squeeze.
//   Rock Throw    it lifts a rock from the ground over its head and hurls it in an arc.
//   Hidden Power  it glows; orbs of light of the move's type circle it, gather before it and fly at the target together. One move
//                 for every type: "Hidden Power Fire" is fire, the plain one Normal.
//   Fairy Wind    a gust of pink, sparkling wind blows at the target.
//   Echoed Voice  rings of sound from its mouth; used again within a few seconds it echoes louder: 40 power more each time, up to 200.
//   Struggle Bug  it struggles, its body lit pale green, and lets out waves of bug energy that hit every foe near; their Sp. Atk -1.
//   Stored Power  an orb for each stage its stats are raised circles it, each in its stat's colour; they merge into a psychic orb
//                 and it fires it: 20 power, 20 more for each raised stage.

const PB_CM_ROCK = { face: '#a08048', light: '#d8c08a', dark: '#5a4224', edge: '#2e2010' };
const PB_CM_DUST = [
  [0, [240, 225, 190], 0.9],
  [0.5, [200, 170, 120], 0.6],
  [1, [150, 120, 80], 0],
];

/**
 * Something hurled at the target: it appears at `from` and grows there (gathered), then flies at it, turning a little after it,
 * and strikes on reaching it; reported to the battle as it flies (fighters dodge it; projectiles that meet it clash, patch 10).
 * @param {object} o
 * @param {(t: number) => {x: number, y: number}} o.from  where it gathers, for the tick of gathering
 * @param {number} o.gather  ticks of gathering; o.radius its full radius; o.speed its speed a tick
 * @param {(ctx, p, r, t, k) => void} o.draw  draws it at p, radius r; k: how far it has flown, 0..1 (0 while gathered)
 * @param {number} [o.arc]  the height of the arc it flies in (a throw), 0 for straight
 * @param {object} o.hit  b.hit's options (kbAng is filled in); o.power: the power it hits with (the move's when left out)
 * @param {(i: number) => void} [o.onGather]; {(p) => void} [o.onFly]; {(dealt: number, at) => void} [o.onHit]
 * @returns {Generator<void, number>} the damage dealt
 */
function* pbCmHurl(b, user, target, move, o) {
  const state = { p: null, k: 0, grow: 0 };
  const vis = b.visual({
    layer: 'top',
    draw: (ctx, t) => {
      if (state.p) o.draw(ctx, { x: state.p.x, y: state.p.y - Math.sin(Math.PI * state.k) * (o.arc || 0) }, o.radius, t, state.k);
      else if (state.grow > 0.01 && !user.hidden) o.draw(ctx, o.from(state.i), o.radius * state.grow, t, 0);
    },
  });
  let dealt = 0;
  try {
    for (let i = 0; i < o.gather; i++) {
      state.i = i;
      state.grow = pbLmEaseOut(Math.min(1, (i + 1) / (o.gather * 0.7)));
      if (pbLmCanHit(target)) user.face(pbLmAngle(user, target));
      o.onGather?.(i);
      yield;
    }
    const p = { ...o.from(o.gather), r: o.radius };
    b.threat(user, target, 'proj', p);
    state.p = p;
    let heading = pbLmAngle(p, pbLmBody(target));
    const start = pbLmDistance(p, pbLmBody(target)) || 1,
      maxTicks = Math.ceil((move.range[1] + 60) / o.speed);
    for (let i = 0; i < maxTicks; i++) {
      if (pbLmCanHit(target)) {
        const to = pbLmBody(target);
        heading += pbLmWrap(pbLmAngle(p, to) - heading) * 0.12;
        if (pbLmDistance(p, to) <= target.radius + o.radius + o.speed) {
          dealt = pbCmHitAt(b, user, target, move, o.power ?? move.power, { ...o.hit, kbAng: heading });
          if (dealt > 0) o.onHit?.(dealt, { ...p });
          break;
        }
        state.k = Math.min(1, 1 - pbLmDistance(p, to) / start);
      }
      p.x += Math.cos(heading) * o.speed;
      p.y += Math.sin(heading) * o.speed;
      o.onFly?.(p);
      yield;
    }
    state.p = null;
    if (!dealt) b.miss(target, move);
  } finally {
    vis.dead = true;
  }
  return dealt;
}

/* ------------------------------------------------------------------------------------------------------------------ Bind */

/** Coils round a fighter: `turns` loops up its body, tightened by `squeeze` (0..1); the half behind it or the half before it. */
function pbCmDrawCoils(ctx, f, colors, squeeze, alpha, front, t) {
  const at = pbLmBody(f),
    rx = Math.max(8, f.radius * 1.15) * (1 - 0.25 * squeeze),
    h = f.bodyH * 0.7;
  ctx.save();
  ctx.lineCap = 'round';
  for (let n = 0; n < 3; n++) {
    const y = at.y + h * (0.35 - n * 0.35) + Math.sin(t * 0.25 + n) * 0.6;
    // (vines are as thin round a large target as on their way to it)
    const { edge, dark, light, isThin } = colors,
      wide = isThin ? 2.2 : Math.max(3, f.bodyH * 0.12);
    for (const [width, color] of [...(edge ? [[wide + 1.5, edge]] : []), [wide, dark], [wide / (edge ? 3 : 2), light]]) {
      ctx.strokeStyle = pbLmRgba(color, alpha);
      ctx.lineWidth = width;
      ctx.beginPath();
      // the near half of a loop runs below its middle line, the far half above
      ctx.ellipse(at.x, y, rx, rx * 0.32, -0.12, front ? 0 : Math.PI, front ? Math.PI : Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** The colours of what it coils round the target: a grass type's vines, or its body. */
const pbCmCoilColors = (f) =>
  f.types?.includes('grass') ? { dark: [46, 120, 52], light: [130, 210, 100] } : { dark: [150, 120, 70], light: [236, 214, 160] };

/** Holds `target` by the engine's Sand Tomb trap: no switching; 1/32 of its HP every 180 ticks, four times; it ends when `user` leaves.
 *  @returns {object|null} the trap, or null for one that is held already or cannot be hit */
function pbCmHold(b, user, target) {
  if (!pbLmCanHit(target) || target.rkTrap || target.trapYTB || target.trap31) return null;
  return (target.rkTrap = { kind: 'sand', by: user, until: b.tick + 180 * 4 + 2, next: b.tick + 180, left: 4 });
}

/** `reaches` (aim): what brings its coils to the target, and says whether it got there, instead of it running up (Snivy's vines, patch 113). */
function* pbBind(b, user, target, move, { glow }, { colors = pbCmCoilColors(user), reaches = null } = {}) {
  const coil = { k: 0, squeeze: 0, on: null };
  const coils = (front) =>
    b.visual({
      layer: 'depth',
      y: () => (coil.on?.y ?? 0) + (front ? 1 : -1),
      draw: (ctx, t) => {
        if (coil.on && coil.k > 0.01 && !coil.on.hidden) pbCmDrawCoils(ctx, coil.on, colors, coil.squeeze, coil.k, front, t);
      },
    });
  const back = coils(false),
    front = coils(true),
    aim = { facing: pbLmAngle(user, target) };
  const runsUp = function* () {
    user.melee = true;
    b.threat(user, target, 'dash');
    user.play(pbLmPose(user, 'Walk', 'Idle'), { loop: true, speed: 2 });
    return yield* pbLmChargeAt(b, user, target, aim, { speed: 6, ticks: 22, gap: 6 });
  };
  let dealt = 0;
  try {
    // It closes in on the target...
    const reached = yield* (reaches || runsUp)(aim);
    if (reached) {
      // ...coils round it and squeezes, three times, the target's body pressed thin.
      user.play(pbLmPose(user, 'Attack', 'Idle'));
      b.sfx('gf55me_v_wrap', 0.9, target.x);
      coil.on = target;
      for (let i = 0; i < 10; i++) {
        coil.k = (i + 1) / 10;
        yield;
      }
      for (let squeeze = 0; squeeze < 3 && pbLmCanHit(target); squeeze++) {
        b.sfx('hh39b_squeeze', 0.7, target.x, 1 + squeeze * 0.08);
        for (let i = 0; i < 12; i++) {
          coil.squeeze = Math.sin((Math.PI * (i + 1)) / 12);
          target.sx = 1 - 0.12 * coil.squeeze;
          target.sy = 1 + 0.06 * coil.squeeze;
          yield;
        }
      }
      target.sx = target.sy = 1;
      if (pbLmCanHit(target))
        dealt = b.hit(user, target, move, { frac: 1, kb: 0.5, kbAng: aim.facing, hitstop: 8, shake: 0.4, punch: 0.1 }) || 0;
      const trap = dealt > 0 && pbCmHold(b, user, target);
      if (trap) {
        pbLmSay(b, target, `${target.name} WAS SQUEEZED BY ${user.name}!`, '#e0c080');
        pbCmBoundCoils(b, target, colors, trap);
      }
    }
    if (!dealt) b.miss(target, move);
    user.play('Idle', { loop: true });
    for (let i = 0; i < 8; i++) {
      coil.k = Math.max(0, coil.k - 0.13);
      yield;
    }
  } finally {
    back.dead = front.dead = true;
    target.sx = target.sy = 1;
    user.melee = false;
  }
}

/** A loose coil stays round a bound fighter, faint, for as long as the trap holds it. */
function pbCmBoundCoils(b, f, colors, trap) {
  let k = 0;
  const holds = () => f.rkTrap === trap && !f.fainted && b.fighters.includes(f);
  for (const front of [false, true])
    b.visual({
      layer: 'depth',
      y: () => f.y + (front ? 1 : -1),
      update: () => {
        k = holds() ? Math.min(0.55, k + 0.05) : k - 0.05;
        return k <= 0;
      },
      draw: (ctx, t) => {
        if (!f.hidden) pbCmDrawCoils(ctx, f, colors, 0.2 + 0.1 * Math.sin(t * 0.1), k, front, t);
      },
    });
}

/* ------------------------------------------------------------------------------------------------------------- Vise Grip */

/** One pincer: a curved claw from its hinge at (x, y), opening `open` (0 shut .. 1 wide), facing `side` (-1 left, 1 right). */
function pbCmDrawPincer(ctx, x, y, size, open, side, alpha) {
  const lean = side * (0.25 + open * 0.9);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(lean);
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  ctx.moveTo(-size * 0.22 * side, size * 0.5);
  ctx.quadraticCurveTo(-size * 0.55 * side, -size * 0.2, 0, -size * 0.75);
  ctx.quadraticCurveTo(-size * 0.12 * side, -size * 0.2, size * 0.22 * side, size * 0.5);
  ctx.closePath();
  ctx.fillStyle = '#e8e0d0';
  ctx.strokeStyle = '#4a4038';
  ctx.lineWidth = Math.max(1, size * 0.08);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.fillRect(-size * 0.2 * side - 1, -size * 0.2, 2, size * 0.25);
  ctx.restore();
}

function* pbViseGrip(b, user, target, move, { glow }) {
  const grip = { k: 0, open: 1 };
  const vis = b.visual({
    layer: 'top',
    draw: (ctx) => {
      if (grip.k <= 0.01 || target.hidden) return;
      const at = pbLmBody(target),
        size = Math.max(14, target.bodyH * 0.9),
        gap = target.radius * 0.5 + size * 0.35 * grip.open;
      pbCmDrawPincer(ctx, at.x - gap, at.y + size * 0.15, size, grip.open, -1, grip.k);
      pbCmDrawPincer(ctx, at.x + gap, at.y + size * 0.15, size, grip.open, 1, grip.k);
    },
  });
  const aim = { facing: pbLmAngle(user, target) };
  user.melee = true;
  let dealt = 0;
  try {
    b.threat(user, target, 'dash');
    user.play(pbLmPose(user, 'Walk', 'Idle'), { loop: true, speed: 2 });
    const reached = yield* pbLmChargeAt(b, user, target, aim, { speed: 7, ticks: 20, gap: 6 });
    if (reached) {
      // Huge pincers open round the target...
      user.play(pbLmPose(user, 'Attack', 'Idle'));
      b.sfx('ab42mb_ps_clamp', 0.5, target.x, 1.3);
      for (let i = 0; i < 8; i++) {
        grip.k = (i + 1) / 8;
        yield;
      }
      // ...snap shut and squeeze.
      for (let i = 0; i < 4; i++) {
        grip.open = 1 - (i + 1) / 4;
        yield;
      }
      if (pbLmCanHit(target)) {
        b.sfx('ag31pb_mc_clamp', 1, target.x);
        dealt = b.hit(user, target, move, { frac: 1, kb: 2, kbAng: aim.facing, hitstop: 12, shake: 0.6, punch: 0.2 }) || 0;
        if (dealt) pbLmSparks(b, pbLmBody(target), pbCmStops([255, 240, 200]), 14);
      }
      for (let i = 0; i < 12; i++) {
        target.sx = 1 - 0.1 * Math.sin((Math.PI * i) / 12);
        yield;
      }
      target.sx = 1;
    }
    if (!dealt) b.miss(target, move);
    user.play('Idle', { loop: true });
    for (let i = 0; i < 8; i++) {
      grip.k = Math.max(0, grip.k - 0.13);
      grip.open = Math.min(1, grip.open + 0.1);
      yield;
    }
  } finally {
    vis.dead = true;
    target.sx = 1;
    user.melee = false;
  }
}

/* ------------------------------------------------------------------------------------------------------------ Rock Throw */

/** A rough rock, turned by `spin`. */
function pbCmDrawRock(ctx, p, r, spin) {
  const n = 7;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(spin);
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2,
      rr = r * (0.8 + 0.25 * pbLmNoise(i * 3.7));
    i ? ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr * 0.85) : ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr * 0.85);
  }
  ctx.closePath();
  ctx.fillStyle = PB_CM_ROCK.face;
  ctx.fill();
  ctx.lineWidth = Math.max(1, r * 0.15);
  ctx.strokeStyle = PB_CM_ROCK.edge;
  ctx.stroke();
  ctx.fillStyle = PB_CM_ROCK.light;
  ctx.beginPath();
  ctx.ellipse(-r * 0.25, -r * 0.3, r * 0.35, r * 0.2, -0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PB_CM_ROCK.dark;
  ctx.beginPath();
  ctx.ellipse(r * 0.3, r * 0.3, r * 0.3, r * 0.16, 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function* pbRockThrow(b, user, target, move) {
  const rng = b.vrng,
    r = Math.max(4, Math.min(12, user.bodyH * 0.28));
  // over its head, a little ahead
  const overHead = () => {
    const head = user.pt('head');
    return { x: head.x, y: head.y - r - 4 };
  };
  user.face(pbLmAngle(user, target));
  user.play(pbLmPose(user, 'Charge', 'Idle'), { loop: true });
  b.sfx('hh39n_rock_lift', 0.8, user.x);
  // It tears a rock from the ground (dust) and lifts it up over its head, then hurls it in an arc.
  for (let i = 0; i < 6; i++)
    b.fx.add({
      x: user.x + rng.range(-8, 8),
      y: user.y,
      vx: rng.range(-0.6, 0.6),
      vy: -rng.range(0.2, 0.8),
      life: 20,
      size: 3,
      size1: 7,
      stops: PB_CM_DUST,
      shape: 'px',
    });
  try {
    const dealt = yield* pbCmHurl(b, user, target, move, {
      from: (i) => {
        const top = overHead(),
          k = pbLmEaseOut(Math.min(1, i / 14));
        return { x: pbLmLerp(user.x, top.x, k), y: pbLmLerp(user.y, top.y, k) };
      },
      gather: 18,
      radius: r,
      speed: 6,
      arc: 26,
      draw: (ctx, p, rr, t) => pbCmDrawRock(ctx, p, rr, t * 0.25),
      hit: { frac: 1, kb: 2.5, hitstop: 9, shake: 0.5, punch: 0.15 },
      onGather: (i) => {
        if (i === 15) {
          user.play(pbLmPose(user, 'Attack', 'Shoot', 'Idle'));
          b.sfx('hh39n_rock_throw', 0.8, user.x);
        }
      },
      onHit: (n, at) => {
        b.sfx('hh39n_rock_hit', 0.9, target.x);
        // the rock breaks into chips and dust
        for (let i = 0; i < 10; i++) {
          const a = rng.range(0, Math.PI * 2),
            s = rng.range(1, 3.2);
          b.fx.add({
            x: at.x,
            y: at.y,
            vx: Math.cos(a) * s,
            vy: Math.sin(a) * s - 1.2,
            ay: 0.18,
            life: rng.int(14, 24),
            size: rng.range(1.5, 2.8),
            size1: 1,
            stops: [
              [0, [216, 192, 138], 1],
              [1, [90, 66, 36], 1],
            ],
            shape: 'px',
          });
        }
        for (let i = 0; i < 5; i++)
          b.fx.add({
            x: at.x + rng.range(-6, 6),
            y: at.y + rng.range(-4, 4),
            vx: rng.range(-0.5, 0.5),
            vy: -0.3,
            life: 22,
            size: 4,
            size1: 10,
            stops: PB_CM_DUST,
            shape: 'px',
          });
      },
    });
    user.play('Idle', { loop: true });
    for (let i = 0; i < 8; i++) yield;
    return dealt;
  } finally {
    user.freezeFrame = null;
  }
}

/* ---------------------------------------------------------------------------------------------------------- Hidden Power */

/** `count` orbs of light round (x, y), turning; `spread` their distance from it. */
function pbCmDrawOrbRing(ctx, x, y, count, spread, r, spin, rgb, alpha, glow) {
  for (let n = 0; n < count; n++) {
    const a = spin + (n / count) * Math.PI * 2,
      ox = x + Math.cos(a) * spread,
      oy = y + Math.sin(a) * spread * 0.45;
    glow(ctx, ox, oy, r * 2.6, rgb, 0.55 * alpha);
    ctx.fillStyle = pbLmRgba(pbCmLighten(rgb, 0.75), alpha);
    ctx.beginPath();
    ctx.arc(ox, oy, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function* pbHiddenPower(b, user, target, move, { glow }) {
  const rgb = pbCmTypeRgb(move.type),
    orb = Math.max(3, Math.min(5, user.bodyH * 0.14)),
    spread = Math.max(18, user.radius * 1.8);
  const aura = { k: 0 };
  const vis = b.visual({
    layer: 'top',
    draw: (ctx) => {
      if (!user.hidden && aura.k > 0.01) glow(ctx, pbLmBody(user).x, pbLmBody(user).y, Math.max(14, user.bodyH * 0.7), rgb, 0.35 * aura.k);
    },
  });
  try {
    user.play(pbLmPose(user, 'Charge', 'Idle'), { loop: true, speed: 0.7 });
    b.sfx('lc45i_psy_charge', 0.6, user.x, 1.2);
    // Orbs of light circle its body, then close in before it and fly at the target together, still turning.
    const before = (i) => {
      const at = pbLmBody(user),
        ahead = Math.min(1, Math.max(0, (i - 20) / 10));
      return { x: at.x + Math.cos(user.ang ?? 0) * (user.radius + 6) * ahead, y: at.y - 2 * ahead };
    };
    let gathered = 0;
    const dealt = yield* pbCmHurl(b, user, target, move, {
      from: before,
      gather: 30,
      radius: orb * 2.4,
      speed: 5.5,
      draw: (ctx, p, r, t, k) => {
        const tight = k > 0 ? 0.35 : Math.max(0.35, 1 - Math.max(0, gathered - 20) / 10);
        pbCmDrawOrbRing(ctx, p.x, p.y, 6, spread * tight * (r / (orb * 2.4)), orb, t * 0.18, rgb, 1, glow);
      },
      hit: { frac: 1, kb: 2, hitstop: 8, shake: 0.4, punch: 0.12 },
      onGather: (i) => {
        gathered = i;
        aura.k = Math.min(1, (i + 1) / 8);
        if (i === 26) {
          pbLmHoldShot(user);
          b.sfx('m8b_psy_launch', 0.6, user.x, 1.2);
        }
      },
      onFly: () => {
        aura.k = Math.max(0, aura.k - 0.1);
      },
      onHit: () => {
        b.sfx('lc45i_psy_hit', 0.8, target.x, 1.1);
        pbLmBurst(b, target, { stops: pbCmStops(rgb), count: 18, speed: [1, 3], ring: 32 });
      },
    });
    for (let i = 0; i < 8; i++) yield;
    return dealt;
  } finally {
    vis.dead = true;
    pbLmReleaseShot(user);
  }
}

/* ------------------------------------------------------------------------------------------------------------ Fairy Wind */

const PB_FAIRY_WIND = { pink: [255, 160, 210], light: [255, 230, 245] };

function* pbFairyWind(b, user, target, move, { glow }) {
  const rng = b.vrng,
    gust = { k: -1, ang: pbLmAngle(user, target), from: null, len: 0 };
  // the gust: curling streaks of pink wind blowing from it to the target
  const vis = b.visual({
    layer: 'top',
    draw: (ctx, t) => {
      if (gust.k < 0 || !gust.from) return;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      for (let n = 0; n < 4; n++) {
        const head = Math.min(1, gust.k * 1.4 - n * 0.08),
          tail = Math.max(0, head - 0.45);
        if (head <= 0) continue;
        const side = (n - 1.5) * 5,
          wave = (u) => Math.sin(u * 9 + t * 0.3 + n) * (3 + u * 6);
        ctx.strokeStyle = pbLmRgba(n % 2 ? PB_FAIRY_WIND.pink : PB_FAIRY_WIND.light, 0.75 * (1 - Math.max(0, gust.k - 0.7) / 0.3));
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let u = tail; u <= head + 0.001; u += 0.04) {
          const d = gust.len * u,
            off = side * (0.4 + u) + wave(u),
            x = gust.from.x + Math.cos(gust.ang) * d - Math.sin(gust.ang) * off,
            y = gust.from.y + Math.sin(gust.ang) * d + Math.cos(gust.ang) * off * 0.6;
          u === tail ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      ctx.restore();
    },
  });
  let dealt = 0;
  try {
    user.face(gust.ang);
    pbLmHoldShot(user);
    b.sfx('dbj_wind_gust', 0.8, user.x, 1.3);
    b.sfx('lv46md_pr_sparkle', 0.5, user.x);
    gust.from = pbLmMouth(user, gust.ang);
    gust.len = pbLmDistance(gust.from, pbLmBody(target)) + 10;
    for (let i = 0; i < 26; i++) {
      gust.k = (i + 1) / 26;
      // sparkles ride the wind
      const d = gust.len * Math.min(1, gust.k * 1.2) * rng.range(0.5, 1);
      b.fx.add({
        x: gust.from.x + Math.cos(gust.ang) * d + rng.range(-6, 6),
        y: gust.from.y + Math.sin(gust.ang) * d + rng.range(-5, 5),
        vx: Math.cos(gust.ang) * 2,
        vy: Math.sin(gust.ang) * 2 - 0.2,
        life: 16,
        size: rng.range(1.5, 2.6),
        size1: 0.5,
        stops: pbCmStops(PB_FAIRY_WIND.pink),
        shape: 'star',
        glow: 1,
      });
      if (i === 12 && pbLmCanHit(target) && pbLmDistance(user, target) <= move.range[1] + target.radius) {
        dealt = b.hit(user, target, move, { frac: 1, kb: 2.5, kbAng: gust.ang, hitstop: 6, shake: 0.3, punch: 0.1 }) || 0;
        if (dealt) pbLmBurst(b, target, { stops: pbCmStops(PB_FAIRY_WIND.pink), count: 14, speed: [0.8, 2.4], ring: 0, shape: 'star' });
      }
      yield;
    }
    if (!dealt) b.miss(target, move);
  } finally {
    vis.dead = true;
    pbLmReleaseShot(user);
  }
  for (let i = 0; i < 8; i++) yield;
  return dealt;
}

/* ---------------------------------------------------------------------------------------------------------- Echoed Voice */

/** Ticks after an Echoed Voice within which the next one echoes louder. */
const PB_ECHO_WINDOW = 360;

function* pbEchoedVoice(b, user, target, move, { glow }) {
  // used again soon after, it echoes louder: 40, 80, ... up to 200 power
  const echo = (user.pbEchoAt ?? -1e9) > b.tick - PB_ECHO_WINDOW ? Math.min(5, (user.pbEchoN || 1) + 1) : 1;
  const waves = [],
    rgb = [255, 240, 200];
  const vis = b.visual({
    layer: 'top',
    draw: (ctx) => {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const w of waves) {
        if (w.a <= 0.01) continue;
        ctx.strokeStyle = pbLmRgba(rgb, w.a);
        ctx.lineWidth = 1.5 + echo * 0.6;
        ctx.beginPath();
        ctx.arc(w.x, w.y, w.r, w.ang - 0.7, w.ang + 0.7);
        ctx.stroke();
      }
      ctx.restore();
    },
  });
  let dealt = 0;
  try {
    const ang = pbLmAngle(user, target);
    user.face(ang);
    user.play(pbLmPose(user, 'Charge', 'Idle'), { loop: true });
    for (let i = 0; i < 10; i++) yield;
    pbLmHoldShot(user);
    b.sfx('lg13l_voice', 0.6 + echo * 0.08, user.x, 1.25 - echo * 0.05);
    if (echo > 1) pbLmSay(b, user, `ECHO ×${echo}`, '#ffe6a0');
    // rings of sound from its mouth, more of them and broader the louder it echoes
    const from = pbLmMouth(user, ang),
      reach = pbLmDistance(from, pbLmBody(target)) + 16;
    for (let i = 0; i < 30; i++) {
      if (i % Math.max(2, 6 - echo) === 0 && i < 18) waves.push({ x: from.x, y: from.y, r: 4, ang, a: 0.9, back: false });
      for (const w of waves) {
        w.r += 5;
        w.a = 0.9 * (1 - w.r / reach) + (w.back ? 0 : 0.1);
      }
      if (i === 8 && pbLmCanHit(target) && pbLmDistance(user, target) <= move.range[1] + target.radius) {
        dealt = pbCmHitAt(b, user, target, move, 40 * echo, {
          frac: 1,
          kb: 1 + echo * 0.5,
          kbAng: ang,
          hitstop: 6,
          shake: 0.2 + echo * 0.1,
        });
        // the echo: fainter rings bounce back off the target
        if (dealt) {
          const at = pbLmBody(target);
          for (let n = 0; n < echo; n++) waves.push({ x: at.x, y: at.y, r: 2 + n * 6, ang: ang + Math.PI, a: 0.5, back: true });
        }
      }
      yield;
    }
    user.pbEchoAt = b.tick;
    user.pbEchoN = echo;
    if (!dealt) b.miss(target, move);
  } finally {
    vis.dead = true;
    pbLmReleaseShot(user);
  }
  return dealt;
}

/* ---------------------------------------------------------------------------------------------------------- Struggle Bug */

const PB_STRUGGLE_BUG = { green: [190, 240, 110], light: [240, 255, 200] };

function* pbStruggleBug(b, user, target, move, { glow }) {
  const rng = b.vrng,
    lit = { k: 0 },
    x0 = user.x;
  const vis = b.visual({
    layer: 'top',
    draw: (ctx, t) => {
      if (user.hidden || lit.k <= 0.01) return;
      const at = pbLmBody(user);
      glow(ctx, at.x, at.y, Math.max(14, user.bodyH * 0.75), PB_STRUGGLE_BUG.green, 0.5 * lit.k * (0.8 + 0.2 * Math.sin(t * 0.9)));
    },
  });
  let dealt = 0;
  try {
    // It struggles, shaking, its body lit pale green...
    user.face(pbLmAngle(user, target));
    user.play(pbLmPose(user, 'Charge', 'Hurt', 'Idle'), { loop: true, speed: 1.4 });
    b.sfx('ag31pb_buzz', 0.7, user.x);
    for (let i = 0; i < 22; i++) {
      lit.k = Math.min(1, (i + 1) / 6);
      user.x = x0 + (i % 2 ? 1.5 : -1.5);
      yield;
    }
    user.x = x0;
    // ...and lets out waves of bug energy: they hit every foe near, and sap their Sp. Atk.
    b.sfx('eg53mc_bb_buzz', 0.8, user.x, 1.1);
    const reach = move.range[1];
    for (let i = 0; i < 10; i++) {
      if (i % 4 === 0)
        b.fx.add({
          x: user.x,
          y: user.y,
          life: 24,
          size: 8,
          size1: reach,
          stops: [
            [0, PB_STRUGGLE_BUG.light, 0.9],
            [0.4, PB_STRUGGLE_BUG.green, 0.8],
            [1, PB_STRUGGLE_BUG.green, 0],
          ],
          shape: 'ring',
          width: 3 - i * 0.2,
          add: true,
          squash: 0.5,
        });
      yield;
    }
    for (const foe of pbLmFoesNear(b, user, target, user, reach)) {
      const hit = b.hit(user, foe, move, { frac: 1, kb: 1.5, kbAng: pbLmAngle(user, foe), hitstop: 5, shake: 0.25 }) || 0;
      dealt += hit;
      if (hit > 0) {
        for (let i = 0; i < 8; i++) {
          const at = pbLmBody(foe);
          b.fx.add({
            x: at.x + rng.range(-8, 8),
            y: at.y + rng.range(-8, 8),
            vx: rng.range(-1, 1),
            vy: rng.range(-1, 1),
            life: 16,
            size: 2,
            size1: 0.5,
            stops: pbCmStops(PB_STRUGGLE_BUG.green),
            shape: 'px',
            glow: 1,
          });
        }
        if (pbLmCanHit(foe)) pbLmStage(b, foe, 'spa', -1, 'SP. ATK');
      }
    }
    if (!dealt) b.miss(target, move);
    user.play('Idle', { loop: true });
    for (let i = 0; i < 12; i++) {
      lit.k = Math.max(0, lit.k - 0.09);
      yield;
    }
  } finally {
    vis.dead = true;
    if (Math.abs(user.x - x0) <= 1.5) user.x = x0; // (cut short while shaking)
  }
  return dealt;
}

/* ---------------------------------------------------------------------------------------------------------- Stored Power */

/** Each stat's colour, for the orbs of its raised stages. */
const PB_STORED_POWER_RGB = {
  atk: [255, 110, 80],
  def: [255, 190, 70],
  spa: [200, 110, 255],
  spd: [110, 220, 140],
  spe: [90, 200, 255],
  acc: [255, 255, 160],
  eva: [230, 230, 255],
};

function* pbStoredPower(b, user, target, move, { glow }) {
  const raised = Object.entries(user.stages || {}).flatMap(([stat, n]) =>
    n > 0 && PB_STORED_POWER_RGB[stat] ? Array(n).fill(PB_STORED_POWER_RGB[stat]) : [],
  );
  const psychic = pbCmTypeRgb('psychic'),
    count = raised.length,
    orb = Math.max(2.5, Math.min(5, user.bodyH * 0.1)),
    big = orb * (1.6 + Math.min(count, 10) * 0.25);
  const ring = { k: 0, merge: 0 };
  const vis = b.visual({
    layer: 'top',
    draw: (ctx, t) => {
      if (user.hidden || ring.k <= 0.01) return;
      // an orb in its stat's colour for each raised stage, circling it and closing in
      const at = pbLmBody(user),
        spread = Math.max(14, user.radius * 1.6) * (1 - ring.merge);
      raised.forEach((rgb, n) => {
        const a = t * 0.15 + (n / count) * Math.PI * 2,
          x = at.x + Math.cos(a) * spread,
          y = at.y + Math.sin(a) * spread * 0.45,
          alpha = ring.k * (1 - ring.merge);
        glow(ctx, x, y, orb * 2.8, rgb, 0.75 * alpha);
        ctx.fillStyle = pbLmRgba(pbCmLighten(rgb, 0.5), alpha);
        ctx.beginPath();
        ctx.arc(x, y, orb * 0.8, 0, Math.PI * 2);
        ctx.fill();
      });
      glow(ctx, at.x, at.y, Math.max(14, user.bodyH * 0.7), psychic, 0.3 * ring.k);
    },
  });
  try {
    user.play(pbLmPose(user, 'Charge', 'Idle'), { loop: true, speed: 0.7 });
    b.sfx('lc45i_psy_charge', 0.7, user.x);
    if (count) pbLmSay(b, user, `+${count}`, '#d8a8ff');
    const dealt = yield* pbCmHurl(b, user, target, move, {
      from: () => {
        const at = pbLmBody(user);
        return { x: at.x + Math.cos(user.ang ?? 0) * (user.radius + big), y: at.y };
      },
      gather: 32,
      radius: big,
      speed: 6,
      power: 20 + 20 * count,
      draw: (ctx, p, r, t, k) => {
        if (k === 0 && ring.merge < 0.5) return;
        pbLmDrawOrb(ctx, p, r, { halo: psychic, rim: pbCmLighten(psychic, 0.3), core: [255, 240, 250] }, t, glow);
      },
      hit: {
        frac: 1,
        kb: 2 + Math.min(count, 6) * 0.4,
        hitstop: 8 + Math.min(count, 6),
        shake: 0.3 + Math.min(count, 6) * 0.08,
        punch: 0.15,
      },
      onGather: (i) => {
        ring.k = Math.min(1, (i + 1) / 8);
        ring.merge = Math.max(0, (i - 18) / 12);
        if (i === 28) {
          pbLmHoldShot(user);
          b.sfx('m8b_psy_launch', 0.8, user.x);
        }
      },
      onFly: () => {
        ring.k = Math.max(0, ring.k - 0.12);
      },
      onHit: () => {
        b.sfx('lc45i_psy_hit', 0.9, target.x);
        pbLmBurst(b, target, { stops: pbCmStops(psychic), count: 16 + Math.min(count, 10) * 2, speed: [1, 3.5], ring: 36 + count * 4 });
      },
    });
    for (let i = 0; i < 8; i++) yield;
    return dealt;
  } finally {
    vis.dead = true;
    pbLmReleaseShot(user);
  }
}
