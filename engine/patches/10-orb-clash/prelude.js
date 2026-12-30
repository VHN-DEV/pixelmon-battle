// Engine patch 10-orb-clash: a projectile that meets an attack of the other side in the air struggles against it, as attacks do in
// the anime. Two balls of energy that touch, or a ball and a beam, stop where they meet and push against each other for about two
// seconds, in a two-coloured clash ("CLASH!") that sways back and forth. Their strengths are weighed as the engine weighs damage (power,
// attacking stat, same-type bonus: pbStrength). Of about equal strength (within PB_ORB_CLASH.even of each other) neither gives way and
// both burst at the end ("CANCELLED OUT!"); otherwise the weaker first rallies and pushes back, then the stronger drives the meeting
// point toward the weaker side, blasts through ("OVERPOWERED!") and goes on. (Two beams struggle in the engine's resolveClashes, as
// patch 04-beam-clash extends it.) A beaten attack's move is stopped (pbStopAttack), so it neither hits nor goes on drawing.
//
// The engine has no list of projectiles in flight, but its projectile moves tell the battle where their ball is: b.threat(user,
// target, 'proj', ball) with the ball's screen position (ball.x, ball.y), which its dodging fighters read. pbResolveOrbClashes, run
// every tick from the battle's resolveClashes (edits.js), looks for such balls in flight that touch another one or a beam (b.beams).
// A ball is in flight while its user is still acting and it moved since the tick before. Patch 07-legend-moves' orb moves report their
// orbs the same way. During a struggle a ball's user is held still (pbHoldStrugglers), so its move neither moves nor ends the ball,
// and the ball is put where the struggle is each tick; a beam's user is held too, and its beam is cut short at the meeting point
// (beam.cut), so it reaches no further, while the struggle lasts.

const PB_ORB_CLASH = {
  /** Radius of a projectile that does not give one (ball.r), in screen units. */
  radius: 8,
  /** Of two strengths within this ratio of each other, neither wins: both cancel out. */
  even: 1.25,
  /** A projectile is in flight at most this many ticks after its move reported it. */
  maxAge: 240,
  /** It must have moved at least this far since the last tick to count as flying. */
  minStep: 0.3,
  /** Two balls flying past each other this close (beyond their radii, in screen units) meet. */
  reach: 6,
  /** Attacks fired head-on at each other's users meet wherever they pass, though they fly at different heights (their users' mouths
   * are): this much apart across their path (in screen units), and half the taller user's height more. */
  lane: 12,
  /** Ticks a ball takes to settle into the struggle's line from where it met the other attack. */
  settle: 8,
  /** Half the width of a beam a ball can touch, in screen units. */
  beamHalfWidth: 7,
  /** Ticks two attacks of about equal strength push against each other before both burst. */
  evenTicks: 110,
  /** Ticks the stronger of two attacks takes to break through: by a hair, and by far (strengths twice as far apart as `even` or more). */
  closeTicks: 96,
  farTicks: 66,
  /** Screen units the stronger pushes the meeting point back by the time it breaks through: by a hair, and by far. */
  closeLead: 20,
  farLead: 46,
  /** How far the weaker pushes back when it rallies, as a share of the stronger's lead. */
  rally: 0.35,
  /** Screen units the meeting point sways back and forth while neither gives way. */
  sway: 7,
};

/** Where each reported ball was last tick, to tell a ball in flight from one held or spent; balls already beaten; balls and beams
 * struggling. */
const pbOrbLastSeen = new WeakMap();
const pbOrbCancelled = new WeakSet();
const pbStruggling = new WeakSet();
/** The struggles going on in each battle. */
const pbStruggles = new WeakMap();
let pbStruggleSerial = 0;

/** The projectiles in flight this tick: [{ threat, ball, owner, r, from }], `from` where the ball was the tick before. */
function pbFlyingOrbs(b) {
  const flying = [];
  for (const threat of b.threats) {
    const ball = threat.obj,
      owner = threat.owner;
    if (threat.kind !== 'proj' || !ball || ball.x == null || pbOrbCancelled.has(ball)) continue;
    const last = pbOrbLastSeen.get(ball);
    pbOrbLastSeen.set(ball, { x: ball.x, y: ball.y, tick: b.tick });
    if (!owner?.action || owner.fainted || pbStruggling.has(ball) || b.tick - threat.t0 > PB_ORB_CLASH.maxAge) continue;
    if (!last || last.tick !== b.tick - 1 || Math.hypot(ball.x - last.x, ball.y - last.y) < PB_ORB_CLASH.minStep) continue;
    flying.push({ threat, ball, owner, r: ball.r ?? ball.sz ?? PB_ORB_CLASH.radius, from: last });
  }
  return flying;
}

/** A ball leaves its user, whose move told of it only as it began: from now on the battle knows where it is. */
function pbBallFlies(b, user, ball) {
  const threat = b.threats.findLast((one) => one.owner === user && one.kind === 'proj');
  if (threat) threat.obj = ball;
}

/** The move a fighter is using now (patch 04 notes it on the fighter in ranked battles; else its last move). */
const pbOrbMove = (f) => f.pbMove || f.lastMove || { power: 60, type: 'normal', cat: 'spec' };

/**
 * How hard an attack pushes in a struggle, weighed as the engine weighs its damage: the move's power, its user's attacking stat
 * (Attack or Sp. Atk, with its stages) and same-type bonus. So a strong Pokémon's lesser move can hold a weaker one's greater move.
 */
function pbStrength(f, power, move, attackStat) {
  return power * attackStat(f, move.cat === 'phys' ? 'phys' : 'spec') * (f.types?.includes(move.type) ? 1.5 : 1);
}

/** One side of a struggle: a ball or a beam, its user, the action that fired it, the move's power and type and the side's strength. */
function pbStruggleSide(owner, power, more, { attackStat }) {
  const move = pbOrbMove(owner);
  power = power || move.power || 60;
  return { owner, action: owner.action, power, type: move.type || 'normal', strength: pbStrength(owner, power, move, attackStat), ...more };
}

/** A side whose attack is over: its user fainted or moved on, its beam ended, or its ball burnt out (see pbPlaceBall). */
const pbSideGone = (side) => side.owner.fainted || side.owner.action !== side.action || (side.beam && !side.beam.alive) || side.spent;

/**
 * Where a struggling ball goes each tick. Some of the engine's balls fly on in their visual's update, which a held user does not stop:
 * such a ball moves a step from where it was put, so it is put back each tick, and the distance it has flown (ball.trav, or
 * ball.travelled), by which it burns out, is kept as it was when the struggle began. One that stops moving burnt out all the same.
 */
function pbPlaceBall(side, x, y) {
  const ball = side.ball;
  if (side.placed) {
    const moved = Math.hypot(ball.x - side.placed.x, ball.y - side.placed.y) > 0.5;
    if (moved) side.flies = true;
    else if (side.flies) side.spent = true;
  } else side.flown = { trav: ball.trav, travelled: ball.travelled };
  for (const key of ['trav', 'travelled']) if (typeof side.flown[key] === 'number') ball[key] = side.flown[key];
  ball.x = x;
  ball.y = y;
  side.placed = { x, y };
}

/** How far apart across their path two head-on attacks may pass and still meet (see PB_ORB_CLASH.lane). */
const pbLane = (f1, f2) => PB_ORB_CLASH.lane + 0.5 * Math.max(f1.bodyH || 0, f2.bodyH || 0);

/**
 * Where two balls fired head-on at each other's users meet, or null: along the line between their users (on the ground) they have
 * reached each other this tick, whatever height each flies at.
 */
function pbHeadOnMeet(one, two) {
  const d = Math.hypot(two.owner.x - one.owner.x, two.owner.y - one.owner.y) || 1,
    ux = (two.owner.x - one.owner.x) / d,
    uy = (two.owner.y - one.owner.y) / d;
  const along = (p) => (p.x - one.owner.x) * ux + (p.y - one.owner.y) * uy,
    across = (p) => (p.y - one.owner.y) * ux - (p.x - one.owner.x) * uy,
    touch = one.r + two.r;
  const now1 = along(one.ball),
    now2 = along(two.ball),
    was1 = along(one.from),
    was2 = along(two.from);
  if (now1 <= was1 || now2 >= was2) return null; // not flying at each other
  if (now1 + touch < now2 || was1 > was2 + touch) return null; // not met yet, or met before this tick
  if (Math.abs(across(one.ball) - across(two.ball)) > touch + pbLane(one.owner, two.owner)) return null;
  return { x: (one.ball.x + two.ball.x) / 2, y: (one.ball.y + two.ball.y) / 2 };
}

/** Where two balls came closest over the last tick, both flying straight: { gap, x, y }. They may have passed each other in it. */
function pbClosestPass(one, two) {
  const dx = one.from.x - two.from.x,
    dy = one.from.y - two.from.y,
    ex = one.ball.x - one.from.x - (two.ball.x - two.from.x),
    ey = one.ball.y - one.from.y - (two.ball.y - two.from.y),
    k = ex * ex + ey * ey ? Math.min(1, Math.max(0, -(dx * ex + dy * ey) / (ex * ex + ey * ey))) : 1,
    at = (orb) => ({ x: orb.from.x + (orb.ball.x - orb.from.x) * k, y: orb.from.y + (orb.ball.y - orb.from.y) * k });
  const p = at(one),
    q = at(two);
  return { gap: Math.hypot(dx + ex * k, dy + ey * k), x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
}

/** How far along a beam a ball touches it, or null if it does not. A ball flying back down the beam at its user meets it head-on. */
function pbBallOnBeam(orb, beam) {
  const cos = Math.cos(beam.ang),
    sin = Math.sin(beam.ang),
    along = (p) => (p.x - beam.x0) * cos + (p.y - beam.y0) * sin;
  const now = along(orb.ball),
    across = Math.abs(-(orb.ball.x - beam.x0) * sin + (orb.ball.y - beam.y0) * cos),
    reach = Math.min(beam.len, beam.cut ?? Infinity, beam.block ?? Infinity),
    lane = now < along(orb.from) ? pbLane(orb.owner, beam.owner) : 0;
  return now > 0 && now <= reach + orb.r && across <= orb.r + PB_ORB_CLASH.beamHalfWidth + lane ? now : null;
}

/**
 * Starts struggles between attacks of opposite sides that meet, and plays out those going on. Called every tick, after the engine
 * has clashed its beams.
 * @param {object} b  the battle
 * @param {{glow: Function, typeColor: Object<string, number[]>, clashVis: Function, attackStat: Function}} helpers  the engine's
 *   soft glow, type colours, patch 04's beam clash contact (pbClashVis) and a fighter's attacking stat for a category, with its stages
 */
function pbResolveOrbClashes(b, helpers) {
  if (!pbStruggles.has(b)) pbStruggles.set(b, []);
  const struggles = pbStruggles.get(b),
    flying = pbFlyingOrbs(b),
    foes = (one, two) => one.owner !== two.owner && one.owner.side !== two.owner.side;
  for (let i = 0; i < flying.length; i++) {
    const one = flying[i];
    if (pbStruggling.has(one.ball)) continue;
    // A ball meets another ball, head-on or flying past close by (they struggle there, on the line between their users)...
    const meeting = (other) =>
      pbHeadOnMeet(one, other) || (pbClosestPass(one, other).gap <= one.r + other.r + PB_ORB_CLASH.reach && pbClosestPass(one, other));
    const two = flying.find((other, j) => j > i && !pbStruggling.has(other.ball) && foes(one, other) && meeting(other));
    if (two) {
      const meet = meeting(two),
        ang = Math.atan2(two.owner.y - one.owner.y, two.owner.x - one.owner.x),
        [sideOne, sideTwo] = [one, two].map((orb) => pbStruggleSide(orb.owner, 0, orb, helpers));
      const axis = { x0: meet.x - Math.cos(ang) * one.r, y0: meet.y - Math.sin(ang) * one.r, ang, at: one.r };
      struggles.push(pbStartStruggle(b, sideOne, sideTwo, axis));
      continue;
    }
    // ...or a beam (the beam is side one, its origin the struggle's)
    for (const beam of b.beams) {
      if (!beam.alive || !beam.owner || pbStruggling.has(beam) || !(beam.cut === Infinity || beam.cut == null) || !foes(one, beam))
        continue;
      const along = pbBallOnBeam(one, beam);
      if (along == null) continue;
      struggles.push(
        pbStartStruggle(b, pbStruggleSide(beam.owner, beam.power, { beam }, helpers), pbStruggleSide(one.owner, 0, one, helpers), {
          x0: beam.x0,
          y0: beam.y0,
          ang: beam.ang,
          at: Math.max(12, along - one.r),
        }),
      );
      break;
    }
  }
  pbStruggles.set(
    b,
    struggles.filter((s) => pbStruggleGoesOn(b, s, helpers)),
  );
  pbBeamClashEnds(b, helpers);
}

/** The engine's beam clashes going on last tick in each battle: key → { x, y, n, l } (where they meet, the two beams). */
const pbBeamClashesSeen = new WeakMap();

/**
 * Two beams that run out together in a clash (both their moves ended on the same tick) burst where they met, as two attacks of equal
 * strength do in the anime, instead of just fading out. If one outlasts the other, it drives on (patch 04-beam-clash).
 */
function pbBeamClashEnds(b, helpers) {
  const seen = pbBeamClashesSeen.get(b) || new Map(),
    now = new Map();
  for (const [key, clash] of b.clashes) {
    const [p, q] = key.split('-'),
      n = b.beams.find((beam) => beam.id == p),
      l = b.beams.find((beam) => beam.id == q);
    if (n && l) now.set(key, { x: n.x0 + (l.x0 - n.x0) * clash.s, y: n.y0 + (l.y0 - n.y0) * clash.s, n, l });
  }
  for (const [key, { x, y, n, l }] of seen) {
    if (now.has(key) || n.alive || l.alive || !n.owner || !l.owner) continue;
    const side = (beam) => ({ type: pbOrbMove(beam.owner).type || beam.kind, power: beam.power || 60 });
    pbOrbClashBurst(b, x, y, side(n), side(l), true, helpers);
  }
  pbBeamClashesSeen.set(b, now);
}

/**
 * The meeting of two attacks: a struggle along an axis from (x0, y0) at angle ang, side one behind, side two ahead; the meeting point
 * is `at` along it.
 */
function pbStartStruggle(b, one, two, axis) {
  const s = {
    one,
    two,
    ...axis,
    from: axis.at,
    t: 0,
    phase: b.vrng.range(0, Math.PI * 2),
    clash: { s: 0.5, t: 0 },
    sound: `pbStruggle${++pbStruggleSerial}`,
  };
  // How it plays out, as anime struggles do: both hold, swaying back and forth; the weaker rallies and pushes back, then the stronger
  // gains and breaks through at the end. Of about equal strength neither gains: the clash swells until both burst.
  const ratio = Math.max(one.strength, two.strength) / Math.min(one.strength, two.strength),
    far = Math.min(1, Math.max(0, (ratio - PB_ORB_CLASH.even) / PB_ORB_CLASH.even));
  s.even = ratio <= PB_ORB_CLASH.even;
  s.ticks = Math.round(s.even ? PB_ORB_CLASH.evenTicks : PB_ORB_CLASH.closeTicks + (PB_ORB_CLASH.farTicks - PB_ORB_CLASH.closeTicks) * far);
  s.lead = s.even
    ? 0
    : Math.sign(one.strength - two.strength) * (PB_ORB_CLASH.closeLead + (PB_ORB_CLASH.farLead - PB_ORB_CLASH.closeLead) * far);
  for (const side of [one, two]) {
    pbStruggling.add(side.ball || side.beam);
    if (side.ball) side.met = { x: side.ball.x, y: side.ball.y }; // where it settles from
  }
  const x = s.x0 + Math.cos(s.ang) * s.at,
    y = s.y0 + Math.sin(s.ang) * s.at;
  if (b.frame - (b.lastClashText ?? -1e9) > 50) {
    b.lastClashText = b.frame;
    b.text(x, y - 20, 'CLASH!', { kind: 'clash', life: 60 });
  }
  b.sfx('clash', 1, x);
  b.loopStart(s.sound, 'clash_loop', 0.5, x);
  b.cheer(0.7);
  b.hitstopT = Math.max(b.hitstopT || 0, 6);
  b.punch(0.15);
  b.shakeAdd(0.5);
  return s;
}

/** One tick of a struggle; false once it is over. */
function pbStruggleGoesOn(b, s, helpers) {
  const { one, two } = s;
  if (one.beam) {
    // the beam's user may still turn it: the struggle follows its beam
    s.x0 = one.beam.x0;
    s.y0 = one.beam.y0;
    s.ang = one.beam.ang;
  }
  // An attack that ended in the middle of it ends the struggle early, its outcome still decided by strength
  if (++s.t >= s.ticks || pbSideGone(one) || pbSideGone(two)) return pbEndStruggle(b, s, helpers);
  const u = s.t / s.ticks,
    rally = PB_ORB_CLASH.rally * Math.sin(Math.PI * Math.min(1, Math.max(0, (u - 0.12) / 0.4))),
    gain = Math.max(0, (u - 0.45) / 0.55) ** 2,
    sway = PB_ORB_CLASH.sway * ((1 - 0.6 * gain) * Math.sin(s.t * 0.1 + s.phase) + 0.4 * Math.sin(s.t * 0.27 + s.phase * 2));
  s.at = s.from + s.lead * (gain - rally) + sway;
  if (one.beam) {
    // its user held still, the beam is drawn out to the meeting point by the struggle
    s.at = Math.max(12, Math.min(one.beam.maxLen ?? Infinity, s.at));
    one.beam.len = Math.max(one.beam.len, s.at);
  }
  b.shakeAdd(0.01 + 0.05 * u * u);
  const cos = Math.cos(s.ang),
    sin = Math.sin(s.ang),
    x = s.x0 + cos * s.at,
    y = s.y0 + sin * s.at,
    settled = 1 - (1 - Math.min(1, s.t / PB_ORB_CLASH.settle)) ** 3;
  // each ball pressed against the other attack, shaking, eased in from where it met it
  const place = (side, sign) => {
    const px = x + cos * side.r * 0.75 * sign + b.vrng.range(-1, 1),
      py = y + sin * side.r * 0.75 * sign + b.vrng.range(-1, 1);
    pbPlaceBall(side, side.met.x + (px - side.met.x) * settled, side.met.y + (py - side.met.y) * settled);
  };
  if (one.ball) place(one, -1);
  else one.beam.cut = Math.min(one.beam.cut ?? Infinity, s.at);
  place(two, 1);
  for (const side of [one, two]) side.owner.pbStruggleAt = b.tick;
  // The contact: patch 04's beam clash contact, between two stand-ins for beams on the struggle's axis
  const stand = (side, sign) => ({
    x0: x + cos * 40 * sign,
    y0: y + sin * 40 * sign,
    owner: side.owner,
    kind: side.beam?.kind ?? side.type,
    power: side.power,
  });
  const near = Math.hypot(x - one.owner.x, y - one.owner.y),
    far = Math.hypot(x - two.owner.x, y - two.owner.y);
  s.clash.t = s.t;
  s.clash.s = Math.min(0.9, Math.max(0.1, near / (near + far || 1)));
  const n = stand(one, -1),
    l = stand(two, 1);
  helpers.clashVis(b, s.clash, n, l, x, y);
  b.clashFx(x, y, n.kind, l.kind, s.ang);
  return true;
}

/** Stops an attack for good. (b.abort alone lets what a move has already let go fly on without its user, in a ranked battle: rkRel.) */
function pbStopAttack(b, user) {
  user.rkRel = null;
  b.abort(user);
}

/** The end of a struggle: the weaker attack, or both, burst and stop; the stronger goes on. Returns false. */
function pbEndStruggle(b, s, helpers) {
  const { one, two, even } = s,
    losers = even ? [one, two] : [one.strength < two.strength ? one : two];
  for (const side of [one, two]) pbStruggling.delete(side.ball || side.beam);
  for (const loser of losers) {
    if (loser.ball) pbOrbCancelled.add(loser.ball);
    if (!pbSideGone(loser)) pbStopAttack(b, loser.owner);
  }
  b.loopStop(s.sound);
  pbOrbClashBurst(b, s.clash.px ?? s.x0, s.clash.py ?? s.y0, one, two, even, helpers);
  return false;
}

/**
 * Holds a fighter still while its attack struggles: its action does not run (a ball neither moves nor ends, a beam does not run
 * out) until pbResolveOrbClashes stops noting the struggle on it (f.pbStruggleAt).
 * @param {Function} Fighter  the engine's fighter class
 */
function pbHoldStrugglers(Fighter) {
  const update = Fighter.prototype.update,
    idle = function* () {
      for (;;) yield;
    };
  Fighter.prototype.update = function () {
    const action = this.action;
    if (!action || !(this.pbStruggleAt >= this.b.tick - 1)) return update.call(this);
    const held = idle();
    this.action = held;
    update.call(this);
    if (this.action === held) this.action = action;
  };
}

/** The blast where a struggle ends: a flash, a white-hot core in both attacks' colours, shock rings and sparks. */
function pbOrbClashBurst(b, x, y, one, two, even, { glow, typeColor }) {
  const rng = b.vrng;
  const colors = [typeColor[one.type] || [255, 240, 220], typeColor[two.type] || [255, 240, 220]];
  const size = 14 + Math.min(16, (one.power + two.power) / 16);
  b.text(x, y - 22, even ? 'CANCELLED OUT!' : 'OVERPOWERED!', { kind: 'clash', life: 60 });
  b.sfx('explosion', 0.8, x, 1.1);
  b.sfx('clash', 0.8, x);
  b.flash([255, 245, 230], 0.22, 6);
  b.shakeAdd(0.5);
  b.hitstopT = Math.max(b.hitstopT || 0, 6);
  b.visual({
    layer: 'top',
    owner: 'arena',
    life: 26,
    draw: (ctx, t, age) => {
      const u = age / 26,
        k = 1 - u;
      glow(ctx, x - 4, y, size * (1.2 + u), colors[0], 0.6 * k);
      glow(ctx, x + 4, y, size * (1.2 + u), colors[1], 0.6 * k);
      glow(ctx, x, y, size * 0.7 * (1 - u * 0.5), [255, 255, 255], 0.95 * k);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let n = 0; n < 2; n++) {
        const r = size * (0.5 + 2.4 * Math.min(1, u * 1.3 + n * 0.15));
        ctx.strokeStyle = `rgba(${colors[n].join(',')},${0.8 * k})`;
        ctx.lineWidth = 2.5 * k + 0.5;
        ctx.beginPath();
        ctx.ellipse(x, y, r, r * 0.8, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    },
  });
  for (let n = 0; n < 24; n++) {
    const a = rng.range(0, Math.PI * 2),
      s = rng.range(1.5, 4.5),
      rgb = colors[n % 2];
    b.fx.add({
      x,
      y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s * 0.8,
      drag: 0.06,
      life: rng.int(12, 24),
      size: rng.range(1.2, 2.2),
      stops: [
        [0, [255, 255, 255], 1],
        [0.4, rgb, 1],
        [1, rgb, 0],
      ],
      shape: 'streak',
      stretch: 2.5,
      glow: 1,
    });
  }
}
