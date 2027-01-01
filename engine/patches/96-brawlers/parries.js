// Engine patch 96-brawlers: what a Pokémon that fights with its body does with an attack that comes at it. Two more ways out, beside those
// of patch 69-battle-wits, which reads the attack and weighs them:
//   swat   a ball that is not too strong for it: it strikes as the ball arrives, with its fist, claw, wing or tail, and the ball flies off
//          to the side and bursts;
//   catch  a foe that comes at it with a blow of its own: one that can grapple (bout.js) stands ready for it, catches it, swings it round
//          and throws it.
// Either stops the attack, and stands for a guard: it takes a guard's energy and its wait, and gives what a guard gives. A swatted ball hurts
// nobody any more; a throw does what one basic attack does.

const PB_PARRY = {
  /** What each is worth beside the other ways (PB_WITS.worth): it would rather swat a ball than leap out of its way. */
  worth: { swat: 2, catch: 1.2 },
  /** It stops what is no stronger than a blow of its own of this power would be (pbStrength, as two attacks that struggle are weighed). */
  holds: 120,
  /** It strikes at the ball so many ticks before that is there, and stands ready for a foe so many before; it waits so long at the most. */
  comes: 9,
  stands: 16,
  waits: 80,
  /** It catches a foe whose body is so near, battle units: one that lashes at it from there it pulls to itself. */
  grabs: 110,
  /** A ball knocked away flies so fast, px a tick, so far to the side of where it came from (radians). */
  flies: 5,
  aside: 1.3,
};
/** The balls that do not have the colour of their type. */
const PB_BALL_COLOURS = { 'Aura Sphere': [90, 170, 255], 'Focus Blast': [150, 210, 255] };
/** Blows struck from where their user stands, with vines: caught only by one that is close enough as it is. */
const PB_LASHES = new Set(['Vine Whip', 'Power Whip']);
/** The strike it swats a ball with: of its body, not of what it fires, where it is now; one that pushes away before others. Or undefined. */
function pbSwatOf(f) {
  const fits = (pbBaOf(f)?.strikes || []).filter(
    ({ cat, reach, air, ground }) => cat !== 'spec' && !reach && !(air && !f.airborne) && !(ground && f.airborne),
  );
  return fits.find(({ push }) => push) || fits[0];
}

/** The ball of an attack in flight at a Pokémon, or undefined. */
const pbBallOf = (b, { user, began }, f) =>
  b.threats.findLast((one) => one.owner === user && one.target === f && one.t0 >= began && one.obj?.x != null)?.obj;

/** The ways of patch 69 (pbWayOut) that only its body gives it, for an attack that arrives in so many ticks. */
function pbBodyWays(b, f, { user, move }, hits) {
  const seat = xGa(b, f),
    { worth, holds } = PB_PARRY,
    stops = (type) => pbStrength(f, holds, { cat: 'phys', type }, t1s) >= pbStrength(user, move.power, move, t1s);
  if (!pbBaOf(f) || (seat.noAutoGuard && !seat.bot) || b.tick + hits < (seat.guardReady || 0)) return [];
  const swat = !move.beam && pbCanBeMet(move) && pbSwatOf(f);
  if (swat && stops(swat.type)) return [{ name: 'swat', worth: worth.swat }];
  const comesNear = !PB_LASHES.has(move.name) || pbGap(f, user) < PB_PARRY.grabs,
    isBlow = (move.contact || move.melee) && !PB_AWAY[move.name] && comesNear;
  return isBlow && !f.airborne && pbCanGrab(f, user) && stops('fighting') ? [{ name: 'catch', worth: worth.catch }] : [];
}

/** Begins to swat or to catch, in the place of a guard. */
function pbParries(b, f, attack, way) {
  pbDone(f);
  if (f.action) b.abort(f); // (a hop or a dash of its own)
  xGa(b, f).guardReady = b.tick + wee;
  pbPaysReflex(b, f);
  const parry = { ...attack, way, met: false };
  f.pbParry = parry;
  _j(f, way, way === 'swat' ? pbSwats(b, f, parry) : pbStandsReady(b, f, parry));
  parry.own = f.action;
  return {};
}

Object.assign(PB_ANSWERS, {
  swat: (b, f, attack, way, hits, sees) =>
    sees == null || sees > PB_PARRY.comes || !pbBallOf(b, attack, f) ? pbBides(b, f) : pbParries(b, f, attack, 'swat'),
  catch: (b, f, attack, way, hits) => (hits > PB_PARRY.stands ? pbBides(b, f) : pbParries(b, f, attack, 'catch')),
});

/**
 * An attack arrives (hit): whether the target stops it with its body, now or since its last blow. One that meant to and did not see it come
 * does so now, if it could guard.
 */
function pbMeetsBlow(b, user, f, move) {
  const parry = f.pbParry;
  if (parry && parry.user === user && parry.action === user.action && parry.move.name === move.name) {
    if (f.action === parry.own && (parry.way === 'swat' || pbIsInReach(f, user))) parry.met = true;
    return parry.met;
  }
  const way = b.rk && pbWayOf(f, user);
  if ((way !== 'swat' && way !== 'catch') || !uGa(b, f, xGa(b, f)) || (way === 'catch' && !pbIsInReach(f, user))) return false;
  pbParries(b, f, pbAttackOn(b, f), way);
  f.pbParry.met = true;
  return true;
}

/** Moves whose user crashes and hurts itself when they do not hit: caught, they count as a hit (hit gives back a damage). */
const PB_CRASHES = new Set(['High Jump Kick']);

/** Whether this attack of its foe's is one it has stopped: it has not missed then, as the move itself takes it (miss), nor struck. */
const pbHasStopped = (f, move) => !!f?.pbParry?.met && f.pbParry.action === f.pbParry.user.action && f.pbParry.move.name === move?.name;

/**
 * Whom what else an attack does comes upon (a stage lost, a status, ice, confusion): its own user, if f sends it back. (b.actor: the engine's,
 * whose turn it is to act.)
 */
const pbSufferer = (b, f) => (f?.pbParry?.sendsBack && f.pbParry.user === b.actor && f.pbParry.action === b.actor.action ? b.actor : f);

/** Whether a foe that strikes at it can be grabbed: it is there itself, on the ground or nearly, and close by. */
const pbIsInReach = (f, user) => !user.hidden && !user.underground && user.z < 40 && pbGap(f, user) < PB_PARRY.grabs;

/** It strikes at the ball: its blow falls as that arrives. */
function* pbSwats(b, f, parry) {
  const strike = pbSwatOf(f),
    lands = L0(f, strike.anim, strike.hits[0][0]);
  f.face(pbBaAim(f, parry.user));
  pbComesAt(f, strike, PB_PARRY.comes);
  for (let t = 0; !parry.met; t++) {
    if (t > PB_PARRY.waits || parry.user.action !== parry.action) return;
    if (pbBallOf(b, parry, f) && pbSeesIt(b, parry, f) <= 1) break;
    f.animT = Math.min(f.animT, lands - 1); // (its arm is back until then)
    yield;
  }
  parry.met = true;
  f.animT = lands;
  pbKnocksAway(b, f, parry, strike);
  yield* pbWaits(f.anim_(strike.anim).total - lands);
}

/** It stands ready for a foe that comes at it, and catches it as that strikes (pbMeetsBlow). */
function* pbStandsReady(b, f, parry) {
  f.play('Charge', { loop: true });
  for (let t = 0; !parry.met; t++) {
    if (t > PB_PARRY.waits || parry.user.action !== parry.action) return;
    f.face(pbBaAim(f, parry.user));
    yield;
  }
  pbEarnsReflex(b, f);
  yield* pbThrows(b, f, parry.user);
}

/**
 * The ball is off: its move is over, and what flies away in its stead, to the side that has more room, bounces once and bursts. (kye, IM and
 * mt1, the engine's own for its story battles: what a ball looks like, a copy of it, and that copy's flight.)
 */
function pbKnocksAway(b, f, parry, strike) {
  const { user, move } = parry,
    ball = pbBallOf(b, parry, f),
    toUser = Math.atan2(user.y - f.y, user.x - f.x),
    { x, y } = ball || { x: f.x + Math.cos(toUser) * f.radius, y: f.y - f.z - f.bodyH / 2 },
    way = toUser + pbRoomierSide(b, f, user) * PB_PARRY.aside,
    look = kye(user, move, 'proj'),
    rgb = PB_BALL_COLOURS[move.name] || look.rgb,
    copy = IM(b, { ...look, rgb }, x, f.y, Math.max(6, f.y - y), {
      vx: Math.cos(way) * PB_PARRY.flies,
      vy: Math.sin(way) * PB_PARRY.flies * 0.75,
      vz: 2.4,
      vr: 0.45,
      trail: 1,
    });
  mt1(b, copy, { grav: 0.17, bounce: 1, k: 1 });
  if (ball) pbOrbCancelled.add(ball);
  pbStopAttack(b, user);
  pbEarnsReflex(b, f);
  b.text(x, f.y - f.z - f.bodyH - 14, 'SWATTED AWAY!', { kind: 'clash', life: 45, color: rgb });
  b.sfx(strike.sfx || 'slash', 0.5, x, 0.8);
  b.sfx('lm17_swat', 0.9, x);
  et(b, 'spark', x, y, 1.2);
  b.hitstopT = Math.max(b.hitstopT, 5);
  b.shakeAdd(0.3);
}
