// Engine patch 96-brawlers: a bout, two Pokémon fighting hand to hand.
//
// As Primeape does in the anime's tournament of fighters (episode 29): it blocks one kick of Hitmonlee after another and strikes back, and
// Machop catches its foot, swings it round and throws it. Two that both have basic attacks now and then make up their minds to it: neither
// begins another move, they run at each other as soon as both have their hands free, and strike by turns, quicker than they would alone.
// The other one takes each blow on its guard, or strikes too, and fist meets fist; none of that hurts. The last blow gets through, or one
// that can grapple catches it and throws the other. A bout deals what one basic attack does, however long it is. It is over at once when
// anybody else strikes one of the two or the player gives an order.

const PB_BOUT = {
  /** Two no farther apart than this make up their minds to one this often; if not, they do not think of it again for so many ticks. */
  from: 150,
  chance: 0.6,
  asks: 60,
  /** So many ticks they wait for it without beginning a move, and so many go by until the next one. */
  waits: 100,
  rests: [300, 540],
  /** They run at each other this fast, for so many ticks at the most (something may stand between them). */
  runs: 5.5,
  runsFor: 40,
  /** How many blows it has, and how often two of them meet. */
  blows: [3, 5],
  meets: 0.35,
  /** So many ticks each blow is seen coming, and seen to have landed. */
  comes: 9,
  stays: 4,
  /** The last blow is caught this often, if the other one can; it swings one no wider than so many times itself, for so many ticks. */
  catches: 0.6,
  wide: 1.5,
  swings: 28,
  /** A throw over its back (108-incineroar-moves) needs so much room behind it. */
  behind: 80,
};
/** Those that catch and throw: they wrestle, or do so in the anime (by the number their sprites' names start with). */
const PB_GRAPPLERS = new Set(['0057', '0068', '0214', '0448', '0701', '0727']);
/** What a throw lands as: nobody grabs hold of a ghost. */
const pbThrowBlow = (f, foe) => {
  const blow = { name: 'Strike', type: 'fighting', cat: 'phys', power: 40 };
  return TI1(blow, foe, f) ? { ...blow, type: 'normal' } : blow;
};
/** Whether a Pokémon could catch this foe's blow and throw it. */
const pbCanGrab = (f, foe) =>
  PB_GRAPPLERS.has(f.spec.dex.slice(0, 4)) && foe.radius <= f.radius * PB_BOUT.wide && !TI1(pbThrowBlow(f, foe), foe, f);
/** The strike of a Pokémon for this moment (patch 24), its foe within so many times its reach. */
const pbBoutPick = (b, f, near) => pbBaPickStrike(b, f, false, { near: k1, immune: TI1, effect: Io }, near);

/** Whether a Pokémon could fight hand to hand now: on its feet, with nothing else to do, and nobody has told it what to do. */
const pbIsFreeToBox = (b, f) =>
  !f.action && !f.hidden && !f.fainted && !f.underground && !f.airborne && !(f.z > 4) && !(f.stagger > 0) && !(f.frozen > 0) &&
  f.status !== 'slp' && !f.pbGathers && !!pbBaOf(f) && !pbIsTold(b, f); // prettier-ignore

/** Whether two that could box have made up their minds to: asked each time one of them thinks. */
function pbWantsBout(b, two) {
  if (two.every(({ ai }) => b.tick < ai.pbBoutUntil)) return true;
  if (
    !two.every(
      (f) => pbBaOf(f) && !pbIsTold(b, f) && !f.ai.pbWay?.way?.shoots && b.tick >= (f.ai.pbBoutReady || 0) && pbBoutPick(b, f, Infinity),
    )
  )
    return false;
  const wants = b.rng.chance(PB_BOUT.chance);
  for (const { ai } of two) {
    ai.pbBoutReady = b.tick + (wants ? b.rng.int(...PB_BOUT.rests) : PB_BOUT.asks);
    if (!wants) continue;
    ai.pbBoutUntil = b.tick + PB_BOUT.waits;
    ai.nextAttack = Math.max(ai.nextAttack, ai.pbBoutUntil);
  }
  return wants;
}

/** Begins a bout between a fighter that thinks and its foe, if both are up to it. */
function pbBeginsBout(b, f) {
  const two = [f, f.opp];
  if (!b.rk || f.opp?.opp !== f || Math.hypot(f.opp.x - f.x, f.opp.y - f.y) > PB_BOUT.from || !pbWantsBout(b, two)) return false;
  if (!two.every((one) => pbIsFreeToBox(b, one))) return false;
  const bout = { two, striker: b.rng.chance(0.5) ? f : f.opp, left: b.rng.int(...PB_BOUT.blows), hp: f.hp + f.opp.hp };
  for (const one of two) {
    one.ai.pbBoutUntil = 0;
    _j(one, 'bout', pbBoxes(b, bout, one)); // (as a 'jab' the computer's trainer would break it off for its next move)
  }
  bout.actions = two.map((one) => one.action);
  return true;
}

/** Whether both are still at it. */
const pbBoutGoesOn = (b, { two, actions, hp }) =>
  two.every((f, n) => f.action === actions[n] && !f.fainted && !f.hidden && !(f.frozen > 0) && !pbIsTold(b, f)) &&
  two[0].hp + two[1].hp >= hp;

/** One of the two: it strikes when it is its turn; what it does under the other's blow, that one says. */
function* pbBoxes(b, bout, f) {
  const foe = bout.two.find((one) => one !== f);
  yield; // (the other one has begun too)
  yield* pbRunsIn(b, bout, f, foe);
  while (pbBoutGoesOn(b, bout)) {
    if (bout.caught === foe) return yield* pbThrows(b, f, foe);
    if (bout.striker === f) yield* pbBoutBlow(b, bout, f, foe);
    else yield;
  }
}

/** Runs at the other one, who does the same, until they are in reach. */
function* pbRunsIn(b, bout, f, foe) {
  for (let t = 0; t < PB_BOUT.runsFor && pbBoutGoesOn(b, bout) && !k1(f, foe, pbBaReach(f)); t++) {
    if (!t) f.play('Walk', { loop: true });
    const way = Math.atan2(foe.y - f.y, foe.x - f.x);
    f.face(pbBaAim(f, foe));
    f.x += Math.cos(way) * PB_BOUT.runs;
    f.y += Math.sin(way) * PB_BOUT.runs;
    if (t % 4 === 0) f.afterimage([255, 240, 220], 8);
    yield;
  }
}

/** Where a blow of one meets the other. */
const pbBetween = (f, foe) => ({ x: (f.x + foe.x) / 2, y: (f.y - f.z - f.bodyH * 0.5 + foe.y - foe.z - foe.bodyH * 0.5) / 2 });

/** A pose of a strike, so that its first hit falls in so many ticks. @returns {number} the ticks until then */
function pbComesAt(f, { anim, hits }, ticks) {
  const lands = L0(f, anim, hits[0][0]);
  f.play(anim);
  f.pbLastStrike = anim;
  f.animT = Math.max(0, lands - ticks);
  return Math.min(lands, ticks);
}

/** A blow of the bout. */
function* pbBoutBlow(b, bout, f, foe) {
  const strike = pbBoutPick(b, f, 3),
    isLast = !--bout.left,
    isCaught = isLast && pbCanGrab(foe, f) && b.rng.chance(PB_BOUT.catches),
    theirs = !isLast && b.rng.chance(PB_BOUT.meets) && pbBoutPick(b, foe, 3);
  if (!strike) return void (f.action = null); // (it has been blown out of reach)
  f.face(pbBaAim(f, foe));
  foe.face(pbBaAim(foe, f));
  const comes = pbComesAt(f, strike, PB_BOUT.comes);
  if (theirs) pbComesAt(foe, theirs, comes);
  else foe.play('Charge', { loop: true }); // (its arms before its body)
  for (let t = 0; t < comes; t++) {
    const to = pbBaStand(f, foe),
      far = Math.hypot(to.x - f.x, to.y - f.y),
      step = Math.min(1, PB_BA_GLIDE / (far || 1));
    f.x += (to.x - f.x) * step;
    f.y += (to.y - f.y) * step;
    yield;
    if (!pbBoutGoesOn(b, bout)) return;
  }
  if (isCaught) {
    bout.caught = f;
    yield;
    return;
  }
  if (isLast) {
    b.sfx(strike.sfx || 'slash', 0.4, f.x, 0.8);
    b.abort(foe);
    b.hit(f, foe, pbBaBlow(strike), { frac: 1, kb: 4.4, kbAng: f.ang, hitstop: 8, shake: 0.55, fx: strike.fx || 'spark', launch: 1.6 });
    yield* pbWaits(f.anim_(strike.anim).total - f.animT);
    return;
  }
  const { x, y } = pbBetween(f, foe),
    push = theirs ? 1.8 : 1.1;
  et(b, 'spark', x, y, theirs ? 1.3 : 0.7);
  b.sfx(theirs ? 'clash' : 'slash', theirs ? 0.5 : 0.35, x, theirs ? 1.2 : 0.75);
  b.hitstopT = Math.max(b.hitstopT, theirs ? 4 : 2);
  b.shakeAdd(theirs ? 0.25 : 0.12);
  foe.kvx += Math.cos(f.ang) * push;
  foe.kvy += Math.sin(f.ang) * push;
  if (theirs) ((f.kvx -= Math.cos(f.ang) * push), (f.kvy -= Math.sin(f.ang) * push));
  yield* pbWaits(PB_BOUT.stays);
  bout.striker = foe;
}

function* pbWaits(ticks) {
  for (let t = 0; t < ticks; t++) yield;
}

/** It has caught the other's blow: it swings that one round itself, once or once and a half, and throws it where there is more room; or, if
 *  it has a throw of its own (`throws` of its basic attacks) and room behind it, that. */
function* pbThrows(b, f, foe) {
  const from = Math.atan2(foe.y - f.y, foe.x - f.x),
    far = (f.radius + foe.radius) * 1.1,
    room = (way) => (Math.cos(way) > 0 ? b.bounds.maxX - f.x : f.x - b.bounds.minX),
    round = Math.PI * (room(from) >= room(from + Math.PI) ? 2 : 3),
    { x, y } = pbBetween(f, foe);
  pbStopAttack(b, foe);
  b.text(x, y - f.bodyH * 0.5 - 10, 'CAUGHT!', { kind: 'clash', life: 45 });
  b.sfx('ag31mb_st_grab', 0.8, x);
  b.hitstopT = Math.max(b.hitstopT, 5);
  const { throws } = pbBaOf(f);
  if (throws && room(from + Math.PI) > PB_BOUT.behind) return yield* throws(b, f, foe, from);
  f.play('Charge', { loop: true });
  let way = from,
    apart = Math.hypot(foe.x - f.x, foe.y - f.y);
  for (let t = 1; t <= PB_BOUT.swings; t++) {
    if (foe.fainted || foe.hidden) return;
    const part = t / PB_BOUT.swings;
    way = from + round * part * (0.4 + 0.6 * part); // (faster and faster)
    apart += (far - apart) * 0.4; // (it draws it to itself)
    foe.x = f.x + Math.cos(way) * apart;
    foe.y = f.y + Math.sin(way) * apart * 0.55;
    nI(foe, 10 * part);
    foe.stagger = Math.max(foe.stagger, 8);
    f.face(way);
    if (t % 3 === 0) foe.afterimage([255, 240, 220], 8);
    yield;
  }
  const { anim } = pbBaOf(f).strikes[0];
  f.face(way);
  pbComesAt(f, pbBaOf(f).strikes[0], 0);
  b.sfx('dash', 0.6, f.x, 0.8);
  b.hit(f, foe, pbThrowBlow(f, foe), { frac: 1, kb: 8, kbAng: way, hitstop: 7, shake: 0.6, fx: 'spark', launch: 3.2 });
  yield* pbWaits(f.anim_(anim).total - f.animT);
}
