// Engine patch 07-legend-moves: the building blocks the charged signature moves share. A move gathers power at a point (the tip of
// the head, a core, a horn), holds its firing pose, draws an orb and a beam, and bursts where it lands; these do each step the same
// way for every move, in the battle's procedural pixel style. Used by beam-moves.js, orb-moves.js, strike-moves.js, ... (same patch).

/** Turns `facing` k of the way towards the target (when it can still be hit), faces the fighter that way; returns the new facing. */
function pbLmTurnTo(user, target, facing, k) {
  if (pbLmCanHit(target)) facing += pbLmWrap(pbLmAngle(user, target) - facing) * k;
  user.face(facing);
  return facing;
}

/** Holds the user in its firing pose: the Shoot frame the engine's beams use, or its attack pose where the sprite has no Shoot.
 *  Undo with pbLmReleaseShot (also in a finally). */
function pbLmHoldShot(user) {
  if (user.sp?.anims?.Shoot) {
    user.play('Shoot');
    user.freezeFrame = user.spec.shootPose ?? 2;
  } else user.play(pbLmPose(user, 'Attack', 'Idle'));
}

function pbLmReleaseShot(user) {
  user.freezeFrame = null;
  user.play('Idle', { loop: true });
}

/** A mote streaming in to `at` from a random spot round it, arriving as it dies (gathering power). */
function pbLmInflow(b, at, stops, { near = 16, far = 34, life = 11, size = [1.2, 2.4], shape = 'px', squash = 0.6 } = {}) {
  const rng = b.vrng,
    a = rng.range(0, Math.PI * 2),
    r = rng.range(near, far);
  b.fx.add({
    x: at.x + Math.cos(a) * r,
    y: at.y + Math.sin(a) * r * squash,
    vx: (-Math.cos(a) * r) / life,
    vy: (-Math.sin(a) * r * squash) / life,
    life,
    size: rng.range(size[0], size[1]),
    size1: 0.4,
    stops,
    shape,
    glow: 1,
  });
}

/**
 * A glowing orb: a soft halo, a rim, a bright core, and two arcs of light turning in it.
 * @param {CanvasRenderingContext2D} ctx
 * @param {{x: number, y: number}} p  its centre on screen
 * @param {number} r  its radius
 * @param {{halo: number[], rim: number[], core: number[], fill?: string}} colors  [r, g, b] each; fill: an opaque body colour
 *        drawn under the light (a dark orb), else the orb is all light
 * @param {number} t  the frame, for the turning arcs
 * @param {Function} glow  the engine's soft glow
 * @param {number} [alpha]
 */
function pbLmDrawOrb(ctx, p, r, colors, t, glow, alpha = 1) {
  if (alpha <= 0.01 || r <= 0.3) return;
  glow(ctx, p.x, p.y, r * 3.2, colors.halo, 0.55 * alpha);
  ctx.save();
  if (colors.fill) {
    ctx.globalAlpha = alpha;
    ctx.fillStyle = colors.fill;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalCompositeOperation = 'lighter';
  if (!colors.fill) {
    ctx.fillStyle = pbLmRgba(colors.rim, 0.75 * alpha);
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = pbLmRgba(colors.core, alpha);
    ctx.beginPath();
    ctx.arc(p.x, p.y, r * 0.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = pbLmRgba(colors.rim, 0.95 * alpha);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = pbLmRgba(colors.core, 0.8 * alpha);
  ctx.lineWidth = 1;
  for (const k of [0, Math.PI]) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, r * 0.7, t * 0.25 + k, t * 0.25 + k + 1.6);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * A straight beam from p to q: bands of light, widest first, with bright ripples running down it.
 * @param {number} width  the beam's base width; each band is `width * w` wide
 * @param {Array<[number, number[], number]>} bands  [w, [r, g, b], alpha], outer first
 * @param {number} t  the frame
 * @param {number} alpha
 * @param {number[]} [ripple]  the ripples' colour; none when left out
 */
function pbLmDrawBeam(ctx, p, q, width, bands, t, alpha, ripple) {
  const len = Math.hypot(q.x - p.x, q.y - p.y);
  if (alpha <= 0.01 || len < 1) return;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(Math.atan2(q.y - p.y, q.x - p.x));
  ctx.globalCompositeOperation = 'lighter';
  for (const [w, color, a] of bands) {
    const half = (width * w) / 2;
    ctx.fillStyle = pbLmRgba(color, a * alpha);
    ctx.beginPath();
    ctx.moveTo(0, -half * 0.7);
    ctx.lineTo(len, -half);
    ctx.arc(len, 0, half, -Math.PI / 2, Math.PI / 2);
    ctx.lineTo(0, half * 0.7);
    ctx.closePath();
    ctx.fill();
  }
  if (ripple) {
    ctx.fillStyle = pbLmRgba(ripple, 0.55 * alpha);
    for (let x = (t * 7) % 22; x < len; x += 22) ctx.fillRect(x, -width * 0.42, 6, width * 0.84);
  }
  ctx.restore();
}

/**
 * The burst where a blow lands: a flash of the screen, a ring along the ground, sparks flying out from the body.
 * @param {object} b  the battle
 * @param {object} target  the fighter struck
 * @param {{stops: Array, count?: number, speed?: number[], ring?: number, flash?: number[], shape?: string, size?: number[]}} o
 */
function pbLmBurst(b, target, { stops, count = 24, speed = [1, 4], ring = 50, flash, shape = 'glow', size = [2, 4.5] }) {
  const rng = b.vrng,
    at = pbLmBody(target);
  if (flash) b.flash(flash, 0.22, 6);
  if (ring)
    b.fx.add({
      x: target.x,
      y: target.y,
      life: 22,
      size: 6,
      size1: ring,
      stops,
      shape: 'ring',
      layer: 'ground',
      width: 3,
      add: true,
      squash: 0.5,
    });
  for (let i = 0; i < count; i++) {
    const a = rng.range(0, Math.PI * 2),
      s = rng.range(speed[0], speed[1]);
    b.fx.add({
      x: at.x,
      y: at.y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s * 0.7 - 0.4,
      drag: 0.06,
      life: rng.int(14, 28),
      size: rng.range(size[0], size[1]),
      size1: 0.5,
      stops,
      shape,
      glow: 1,
    });
  }
}

/** Fighters on the other side from `user` that can be hit and stand within `reach` of `at` (the main target first). */
function pbLmFoesNear(b, user, target, at, reach) {
  const foes = b.fighters.filter(
    (f) => f && f !== user && f.side !== user.side && pbLmCanHit(f) && pbLmDistance(f, at) <= reach + f.radius,
  );
  return foes.sort((f, g) => (g === target) - (f === target));
}

/** Its strongest attacking stat's category, for moves that hit with whichever is higher (Photon Geyser). */
const pbLmBestCategory = (f) => ((f.st?.atk || 0) > (f.st?.spa || 0) ? 'phys' : 'spec');

/** Makes the user rest after a move as the engine's Hyper Beam does ("MUST RECHARGE!"). */
function pbLmRecharge(b, user, ticks) {
  if (user.fainted) return;
  user.rechargeUntil = b.tick + ticks;
  pbLmSay(b, user, `${user.name} MUST RECHARGE!`, '#ffd27a');
}

/** The point `u` (0..1) of the way down a beam as pbLmChargedBeam draws it, from its tail to its end; `p` is where it leaves. */
function pbLmAlongBeam(p, state, u) {
  const d = state.len * (state.tail + (1 - state.tail) * u);
  return { x: p.x + Math.cos(state.ang) * d, y: p.y + Math.sin(state.ang) * d };
}

/** Shapes riding down a beam: drawOne(x, y) every `spacing` units from its tail to its end, moving `speed` units a tick. */
function pbLmBeamRiders(p, state, t, spacing, speed, drawOne) {
  const tail = state.len * state.tail;
  for (let d = tail + ((t * speed) % spacing); d < state.len; d += spacing)
    drawOne(p.x + Math.cos(state.ang) * d, p.y + Math.sin(state.ang) * d);
}
