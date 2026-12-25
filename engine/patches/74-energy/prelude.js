// Engine patch 74-energy: ENERGY, a battle played on one pool for all of a Pokémon's moves (edits.js). Only where b.pbUsesEnergy is set (the
// builder's "Năng lượng" switch); without it nothing here does anything.
//
// Every Pokémon has 100 and gets 10 of it back a second, 20 while it rests on the bench. A move takes what it is worth, by its cooldown,
// which it keeps: Ember 15, Flamethrower 30, Fire Blast 50, Hyper Beam 80. One that costs more than is left has to wait. Guard and Dodge
// take 10 each and give 20 when an attack is stopped or missed by them: at the right moment they pay for themselves, at a wrong one they
// are wasted. In the last moment before the blow they are perfect and give 40: a perfect Guard makes the attacker reel, after a perfect
// Dodge one's own next attack is let go in half the time. An attack that begins with all of the 100 hits harder. Basic attacks are free,
// and 10 are back in a second, so an empty Pokémon is in danger, not helpless. Each of the three has a sound of its own, and is counted
// (f.pbFeats) for the page's board after the battle.
//
// The computer saves up for a move that is only a little too dear yet, unless the foe is open now; it keeps away while it is empty and
// goes at a foe that is; it would rather have a Pokémon out that is full, and gives what is full to a strong move; after a perfect Dodge
// it strikes back at once. Nearly half of its guards and most of its dodges come in the last moment, as no person's would: only some of
// these are perfect, by its level. (Liking cheap moves more as it ran
// low won it nothing, 25 battles to 24, and few big ones were left to see.)

const PB_ENERGY = {
  most: 100,
  perTick: 10 / 60,
  // what a second of cooldown costs, and the least and the most a move may (in fives); a status move strikes nobody: half of it
  attack: { perSecond: 8, least: 10, most: 80 },
  status: { perSecond: 4, least: 10, most: 40 },
  // Guard and Dodge: what one takes, and what it gives when it was worth it; and how much faster energy comes back on the bench
  reflex: { costs: 10, earns: 20 },
  rests: 2,
  // perfect: a Guard that is up for no more than so many ticks when the blow comes, a Dodge that is still in its leap; what they give;
  // how long the attacker of such a Guard reels; and for how long after such a Dodge one's own attack is a quick one, ticks
  perfect: { within: 9, leaps: 11, earns: 40, reels: 36, counters: 90 },
  // how much harder an attack hits that began with all of the energy
  fullPower: 1.2,
  // the computer: how much it waits for when it saves up for a move, what counts as empty, and what that does to where it wants to go;
  // and what a full Pokémon is worth more than an empty one when it switches (one with all of its HP is worth 0.6 more than one with none)
  saves: 25,
  empty: 25,
  tired: { approach: 0.5, retreat: 1.7, hold: 0.5 },
  presses: { approach: 1.7, retreat: 0.4, bait: 0.5 },
  fresh: 1,
  // how many of its guards and dodges may be perfect: of one that fights for the player, then of the computer's levels 1 to 6
  perfects: [0.2, 0, 0.1, 0.2, 0.35, 0.5, 0.7],
};
/** The text over a Pokémon: energy it is given, and all of its energy in an attack (as bright as the bar of a full one). */
const PB_ENERGY_COLORS = { given: '#ffd23f', full: '#a6f1ff' };
/** What each feat sounds like ([sound, volume, pitch]): steel that rings, a power that rises, a zip past the ear. */
const PB_FEAT_SOUNDS = {
  guard: [
    ['mg54mc_gal_ting', 1, 0.9],
    ['ab42mc_sd_clang', 0.7, 1],
  ],
  full: [['lc45d_surge', 0.9, 1.3]],
  dodge: [['mf4_zip', 1.3, 1]],
};

/** What a move costs. */
function pbEnergyCost({ cat, cooldown }) {
  const { perSecond, least, most } = cat === 'status' || cat === 'stat' ? PB_ENERGY.status : PB_ENERGY.attack;
  return Math.max(least, Math.min(most, 5 * Math.round((((cooldown || 0) / 60) * perSecond) / 5)));
}

/** The energy a Pokémon has now. (Kept as what was left at a tick, so the bench needs no looking after.) */
function pbEnergyOf(b, f) {
  const { left, at, rests } = f.pbEnergy || { left: PB_ENERGY.most, at: b.tick };
  return Math.min(PB_ENERGY.most, left + (b.tick - at) * PB_ENERGY.perTick * (rests ? PB_ENERGY.rests : 1));
}

/** Takes energy from it (below 0), or gives it some; rests: whether it is on the bench from now on. */
function pbAddEnergy(b, f, amount, rests = f.pbEnergy?.rests) {
  f.pbEnergy = { left: Math.min(PB_ENERGY.most, pbEnergyOf(b, f) + amount), at: b.tick, rests };
}

/** How much of a move's cost it has, 0-1: 1 when it can pay, and always where battles have no energy. */
const pbEnergyFor = (b, f, move) => (b.pbUsesEnergy ? Math.min(1, pbEnergyOf(b, f) / pbEnergyCost(move)) : 1);

/** Whether the computer may plan a move: when it can pay, or soon if the foe is not open now (mode: the engine's, how the foe stands). */
const pbMayPlan = (b, f, move, mode) =>
  !b.pbUsesEnergy || pbEnergyCost(move) - pbEnergyOf(b, f) <= (mode === 'normal' ? PB_ENERGY.saves : 0);

const pbIsFull = (b, f) => !!b.pbUsesEnergy && pbEnergyOf(b, f) >= PB_ENERGY.most;

/** A move begins: takes its cost. @returns {boolean} false when it cannot pay, and the move must not begin */
function pbPaysFor(b, f, move) {
  if (!b.pbUsesEnergy) return true;
  if (pbEnergyFor(b, f, move) < 1) return false;
  // (kept for each of its moves: what it has thrown may land when the next one has begun)
  const isFull = pbIsFull(b, f) && move.power > 0;
  (f.pbFullPower ||= {})[move.name] = isFull;
  if (isFull) {
    pbEnergyText(b, f, 'FULL POWER!', PB_ENERGY_COLORS.full);
    b.glint(f);
    pbFeat(b, f, 'full');
  }
  if (move.power > 0) {
    f.pbHurriesUntil = b.tick <= f.pbCountersUntil ? b.tick + pbFiresAfter(move) / 2 : 0;
    f.pbCountersUntil = 0;
  }
  pbAddEnergy(b, f, -pbEnergyCost(move));
  return true;
}

/** How much harder this attack of its hits. */
const pbPowerOf = (b, f, move) => (b.pbUsesEnergy && f.pbFullPower?.[move.name] ? PB_ENERGY.fullPower : 1);

function pbEnergyText(b, f, text, color) {
  const { x, y } = O(f);
  b.text(x, y - 44, text, { kind: 'status', color, life: 50 });
}

/** A feat of its (PB_FEAT_SOUNDS) is heard, and counted. */
function pbFeat(b, f, name) {
  f.pbFeats = { ...f.pbFeats, [name]: (f.pbFeats?.[name] || 0) + 1 };
  for (const [sound, volume, pitch] of PB_FEAT_SOUNDS[name]) b.sfx(sound, volume, f.x, pitch);
}

/**
 * Every tick of a fight, for every place on the field: who has come in or gone to the bench, who reels from a perfect Guard, and
 * whether it can pay for a Guard or a Dodge. Everybody who asks for one (the engine, the computer, the page's buttons) goes by the
 * seat's guardReady and dodgeReady, so it is these that wait; the engine's other dashes share the second one, and are too much for a
 * second as well.
 * @param {object} b the engine's battle
 * @param {[object, object][]} places the engine's seats, each with its fighter
 */
function pbEnergyTick(b, places) {
  if (!b.pbUsesEnergy) return;
  for (const [seat, f] of places) {
    if (!seat || !f) continue;
    if (seat.pbOut !== f) {
      if (seat.pbOut) pbAddEnergy(b, seat.pbOut, 0, true);
      pbAddEnergy(b, f, 0, false);
      seat.pbOut = f;
    }
    if (f.pbReels) pbReel(b, f);
    if (pbEnergyOf(b, f) >= PB_ENERGY.reflex.costs) continue;
    for (const ready of ['guardReady', 'dodgeReady']) seat[ready] = Math.max(seat[ready] || 0, b.tick + 2);
  }
}

/** A Guard or a Dodge begins (pbEnergyTick has seen to it that it can be paid). */
function pbPaysReflex(b, f) {
  if (b.pbUsesEnergy) pbAddEnergy(b, f, -PB_ENERGY.reflex.costs);
}

/** A Guard or a Dodge was worth it. */
function pbEarnsReflex(b, f, amount = PB_ENERGY.reflex.earns) {
  if (!b.pbUsesEnergy) return;
  pbAddEnergy(b, f, amount);
  pbEnergyText(b, f, `+${amount} ENERGY`, PB_ENERGY_COLORS.given);
}

/** Whether what begins now may be perfect: a press of the player's always, by its timing alone; one of the computer's own now and then. */
const pbMayBePerfect = (b, seat, isPressed) => isPressed || b.rng.chance(PB_ENERGY.perfects[seat.bot ? (seat.level ?? 3) : 0]);

/** A Guard goes up: the player's, who has just pressed the button (seat.pbPressed, in vIt), or one of the computer's own. */
function pbGuards(b, f, seat) {
  if (!b.pbUsesEnergy) return;
  pbPaysReflex(b, f);
  f.pbGuard = { at: b.tick, mayBePerfect: pbMayBePerfect(b, seat, b.tick - seat.pbPressed <= 20) };
}

/** A Dodge begins (isPressed: the player's press of the button). */
function pbLeaps(b, f, seat, isPressed) {
  if (!b.pbUsesEnergy) return;
  pbPaysReflex(b, f);
  f.pbLeap = { at: b.tick, x: f.x, y: f.y, z: f.z, isPressed, mayBePerfect: pbMayBePerfect(b, seat, isPressed) };
}

/** A Guard stops its first attack (move: not known for one of fixed damage). */
function pbGuardStops(b, f, user, move) {
  if (!b.pbUsesEnergy) return;
  const { within, earns } = PB_ENERGY.perfect,
    isPerfect = f.pbGuard.mayBePerfect && b.tick - f.pbGuard.at <= within;
  pbEarnsReflex(b, f, isPerfect ? earns : undefined);
  if (!isPerfect) return;
  f.guardText = 'PERFECT GUARD!';
  pbFeat(b, f, 'guard');
  pbPerfectLook(b, f, user);
  if (user) user.pbReels = { move, from: f }; // (from the next tick on: a move cannot be broken off in the middle of its own blow)
}

/**
 * The attacker of a perfect Guard reels: its attack breaks off, and from close by it is thrown back, a big one by a small one hardly.
 * One that is at its next move already goes on.
 */
function pbReel(b, user) {
  const { move, from } = user.pbReels,
    isAttacking = user.action && user.actionIsMove;
  user.pbReels = null;
  if (user.fainted || user.recallT > 0 || user.megaing || user.rkGuarding || (user.hidden && !isAttacking)) return;
  if (isAttacking && move && user.lastMove?.name !== move.name) return;
  if (user.action) b.abort(user);
  user.hidden = false;
  user.stagger = Math.max(user.stagger || 0, PB_ENERGY.perfect.reels);
  const [dx, dy] = [user.x - from.x, user.y - from.y],
    far = Math.hypot(dx, dy) || 1,
    push = 4 * Math.min(1.5, from.radius / user.radius);
  if (far > user.radius + from.radius + 40) return;
  user.kvx += (dx / far) * push;
  user.kvy += (dy / far) * push;
}

/** The flash of a perfect Guard: a ring from its body, and sparks off it at the attacker. */
function pbPerfectLook(b, f, user) {
  const { x, y } = O(f),
    toUser = user ? Math.atan2(user.y - f.y, user.x - f.x) : f.ang,
    { vrng } = b;
  for (const [size, life, width] of [
    [f.radius * 2 + 26, 20, 4],
    [f.radius + 20, 14, 2],
  ])
    b.fx.add({ x, y, life, size: f.radius + 4, size1: size, stops: v0.white, shape: 'ring', width, squash: 0.8, add: true });
  const [frontX, frontY] = [x + Math.cos(toUser) * (f.radius + 4), y + Math.sin(toUser) * (f.radius + 4) * 0.7];
  b.fx.add({ x: frontX, y: frontY, life: 16, size: 11, size1: 0, stops: v0.white, shape: 'star', rot: 0.4, glow: 0.7 });
  for (let i = 0; i < 12; i++) {
    const way = toUser + vrng.range(-1, 1),
      speed = vrng.range(2, 4.5),
      out = vrng.range(4, 16); // (apart from the start: the blow holds everything still for a moment)
    b.fx.add({
      x: frontX + Math.cos(way) * out,
      y: frontY + Math.sin(way) * out * 0.8,
      vx: Math.cos(way) * speed,
      vy: Math.sin(way) * speed * 0.8,
      drag: 0.09,
      life: vrng.range(12, 22),
      size: vrng.range(2, 3.4),
      size1: 0,
      stops: v0.white,
      shape: 'star',
      rot: vrng.range(0, 3),
      glow: 0.4,
    });
  }
  b.flash([215, 240, 255], 0.2, 6);
  b.hitstopT = Math.max(b.hitstopT, 9);
}

/**
 * An attack misses it: once for every leap aside (dodgedFrom: the engine's, and patch 69's).
 * @returns {string | undefined} what is said over it instead of MISS
 */
function pbMisses(b, f) {
  const away = f?.dodgedFrom;
  if (!b.pbUsesEnergy || !away || away.pbEarned || b.tick > away.until) return;
  away.pbEarned = true;
  const { leaps, earns, counters } = PB_ENERGY.perfect,
    leap = f.pbLeap,
    isPerfect = leap?.mayBePerfect && b.tick - leap.at <= leaps;
  pbEarnsReflex(b, f, isPerfect ? earns : undefined);
  if (!isPerfect) return;
  f.pbCountersUntil = b.tick + counters;
  if (!leap.isPressed && f.ai) f.ai.nextAttack = Math.min(f.ai.nextAttack, b.tick + leaps); // (it strikes back as soon as it stands)
  pbFeat(b, f, 'dodge');
  pbLeapLook(b, f, leap);
  return 'PERFECT DODGE!';
}

/** The look of a perfect Dodge: the attack goes through what is left of it where it stood, and it is off in a row of afterimages. */
function pbLeapLook(b, f, { x, y, z }) {
  const light = [190, 235, 255];
  f.afterimage(light, 30, { x, y, z, alpha0: 0.9, tintA: 0.6 });
  b.visual({ owner: f, life: PB_ENERGY.perfect.leaps, update: () => void f.afterimage(light, 16, { alpha0: 0.55, tintA: 0.7 }) });
  b.fx.add({ x, y, life: 18, size: f.radius, size1: f.radius * 2 + 22, stops: v0.wind, shape: 'ring', layer: 'ground', width: 2 });
  b.hitstopT = Math.max(b.hitstopT, 9);
}

/** One step of what a Pokémon is doing; two of them until its attack is let go, while it strikes back after a perfect Dodge. */
function pbActs(f) {
  const { b, action } = f,
    step = pbActInSpace(f);
  if (!(b.tick < f.pbHurriesUntil) || !f.actionIsMove || step.done || f.action !== action) return step;
  if (b.tick % 2) f.afterimage([190, 235, 255], 12, { alpha0: 0.5, tintA: 0.7 });
  return pbActInSpace(f);
}

/**
 * What else adds to how gladly the computer has a Pokémon out: its energy, 0 at half of it; and pbEager, set by the page for one that is
 * better off going and coming back (Palafin).
 */
const pbFreshness = (f) => (f.b?.pbUsesEnergy ? (pbEnergyOf(f.b, f) / PB_ENERGY.most - 0.5) * PB_ENERGY.fresh : 0) + (f.pbEager || 0);

/** The battle stood still for `ticks` (a Mega Evolution): no energy for that time, as cooldowns do not run on in it. */
function pbEnergyWaits(f, ticks) {
  if (f?.pbEnergy) f.pbEnergy.at += ticks;
}

/** Where the computer wants to go between its moves (likes: the engine's weights): away while it is empty, at a foe that is. */
function pbEnergyMoves(b, f, foe, likes) {
  if (!b.pbUsesEnergy) return;
  const [own, theirs] = [pbEnergyOf(b, f), pbEnergyOf(b, foe)].map((energy) => energy < PB_ENERGY.empty);
  if (own === theirs) return;
  for (const [way, times] of Object.entries(own ? PB_ENERGY.tired : PB_ENERGY.presses)) likes[way] = (likes[way] || 0) * times;
}
