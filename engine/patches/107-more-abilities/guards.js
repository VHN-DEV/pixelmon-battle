// Engine patch 107-more-abilities: the abilities that keep something off their holder (prelude.js).

const PB_AB_POWDERS = new Set(['Spore', 'Sleep Powder', 'Stun Spore', 'Poison Powder', 'Cotton Spore', 'Rage Powder', 'Magic Powder']); // prettier-ignore
const PB_AB_MIND_MOVES = new Set(['Taunt', 'Torment', 'Encore', 'Disable', 'Attract', 'Heal Block']);
const PB_AB_BLASTS = new Set(['Explosion', 'Self-Destruct', 'Misty Explosion', 'Mind Blown']);
const PB_AB_WINDS = new Set(['Air Cutter', 'Bleakwind Storm', 'Blizzard', 'Fairy Wind', 'Gust', 'Heat Wave', 'Hurricane', 'Icy Wind', 'Petal Blizzard', 'Sandsear Storm', 'Springtide Storm', 'Twister', 'Whirlwind', 'Wildbolt Storm']); // prettier-ignore
/** Moves whose recoil Rock Head shrugs off; not a kick that crashes. */
const PB_AB_RECOILS = new Set(['Double-Edge', 'Brave Bird', 'Flare Blitz', 'Wild Charge', 'Head Smash', 'Take Down', 'Volt Tackle', 'Wood Hammer', 'Head Charge', 'Submission', 'Wave Crash', 'Light of Ruin']); // prettier-ignore
const PB_AB_PROTECTS = new Set(['Protect', 'Detect', "King's Shield", 'Spiky Shield', 'Baneful Bunker', 'Silk Trap', 'Obstruct', 'Burning Bulwark']); // prettier-ignore
/** Those whose accuracy nothing lowers, and that see through an evasive foe. */
const PB_AB_KEEN = new Set(['Keen Eye', 'Illuminate', "Mind's Eye"]);
/** Whom a sandstorm, and hail, do not wear down besides the types they spare. */
const PB_AB_WEATHERPROOF = { sand: ['Overcoat', 'Sand Veil', 'Sand Rush', 'Sand Force'], hail: ['Overcoat', 'Snow Cloak', 'Ice Body'] };

/** Whether an ability keeps `status` off `f`, beyond those the engine's own list has (edits.js, IRt). */
function pbAbKeepsStatus(b, f, status) {
  const guards = (ability) => (holder) => pbAbAgainst(holder, b.actor) === ability;
  const holder =
    (status === 'slp' && pbAbPartners(b, f).find(guards('Sweet Veil'))) ||
    (pbAbEngine.weatherOf(b) === 'sun' && [f].find(guards('Leaf Guard')));
  if (holder) pbAbSay(b, holder);
  return !!holder;
}

function pbAbKeepsConfusion(b, f) {
  if (pbAbAgainst(f, b.actor) !== 'Own Tempo') return false;
  pbAbSay(b, f);
  return true;
}

function pbAbKeepsThawed(b, f) {
  const ability = f && pbAbAgainst(f, b.actor);
  const isKept =
    ['Magma Armor', 'Comatose', 'Purifying Salt'].includes(ability) || (ability === 'Leaf Guard' && pbAbEngine.weatherOf(b) === 'sun');
  if (isKept) pbAbSay(b, f);
  return isKept;
}

/** Whether an ability keeps `f`'s `stat` from being lowered by somebody else; rkIntimAt: the tick Intimidate was announced on. */
function pbAbKeepsStat(b, f, stat, change) {
  if (change >= 0 || !b.actor || b.actor === f) return false;
  const ability = pbAbAgainst(f, b.actor);
  const isKept = (stat === 'acc' && PB_AB_KEEN.has(ability)) || (stat === 'atk' && ability === 'Own Tempo' && b.rkIntimAt === b.tick);
  if (isKept) pbAbSay(b, f);
  return isKept;
}

/** The holder of the ability `move` of `user` fails against before it has begun, or null. */
function pbAbStops(b, user, foe, move) {
  const holder = (fighters, ability) => fighters.find((f) => pbAbAgainst(f, user) === ability) || null;
  if (PB_AB_BLASTS.has(move.name)) return holder(pbAbOut(b), 'Damp');
  if (!foe || foe.side === user.side || !pbAbIsOut(foe)) return null;
  const side = [foe, ...pbAbPartners(b, foe)];
  if (PB_AB_MIND_MOVES.has(move.name) && holder(side, 'Aroma Veil')) return holder(side, 'Aroma Veil');
  if (pbAbEngine.strikesFirst.has(move.name)) return holder(side, 'Dazzling');
  if (PB_AB_POWDERS.has(move.name) && holder([foe], 'Overcoat')) return foe;
  const isAtFoe = pbAbEngine.foeMoves.has(move.name) && !(move.name === 'Curse' && !user.types.includes('ghost'));
  return isAtFoe ? holder([foe], 'Good as Gold') : null;
}

/** Whether `move` fails so, told on the arena (edits.js: as it begins). */
function pbAbFails(b, user, foe, move) {
  const holder = pbAbStops(b, user, foe, move);
  if (holder) pbAbSay(b, holder);
  return !!holder;
}

/** Whether the computer had better not use `move`: it would fail, or do nothing, because of an ability. */
function pbAbIsPointless(b, user, foe, move) {
  if (pbAbStops(b, user, foe, move)) return true;
  if (!foe || !pbAbIsOut(foe)) return false;
  if (PB_AB_PROTECTS.has(move.name)) return pbAbOf(foe) === 'Unseen Fist';
  if (['Double Team', 'Minimize'].includes(move.name)) return PB_AB_KEEN.has(pbAbOf(foe));
  const ability = pbAbAgainst(foe, user), status = pbAbEngine.statusOf[move.name]; // prettier-ignore
  if (ability === 'Wind Rider') return PB_AB_WINDS.has(move.name);
  if (ability === 'Own Tempo') return status === 'confuse';
  if (ability === 'Leaf Guard') return !!status && status !== 'confuse' && pbAbEngine.weatherOf(b) === 'sun';
  return !!pbAbEngine.statusGuards[ability]?.includes(status);
}

/**
 * Whether a blow does not touch `foe`: a partner's, read by Telepathy; the wind that carries Wind Rider; one that misses it, hidden in the
 * sand or the snow, or staggering (one throw of the dice for each use of a move).
 */
function pbAbTurnsAside(b, user, foe, move, o) {
  const ability = pbAbAgainst(foe, user), { isFirst } = pbAbEngine; // prettier-ignore
  if (user.side === foe.side) {
    if (ability === 'Telepathy') pbAbSay(b, foe);
    return ability === 'Telepathy';
  }
  if (ability === 'Wind Rider' && PB_AB_WINDS.has(move.name)) {
    if (isFirst(foe, 'wind', user, move)) pbAbEngine.raise(b, foe, 'atk', 1, ability);
    return true;
  }
  const weather = pbAbEngine.weatherOf(b);
  const odds =
    (ability === 'Sand Veil' && weather === 'sand') || (ability === 'Snow Cloak' && weather === 'hail')
      ? 0.2
      : ability === 'Tangled Feet' && foe.confusedT > 0
        ? 0.5
        : 0;
  if (!odds || o.sureHit || o.fixed != null || !pbAbStrikes(move) || pbAbOf(user) === 'No Guard') return false;
  if (isFirst(foe, 'veil', user, move)) {
    foe.pbAbSlips = b.rng.chance(odds);
    if (foe.pbAbSlips) (b.miss(foe, move), pbAbSay(b, foe));
  }
  return foe.pbAbSlips;
}

/** Whether the weather that wears others down spares `f`; Ice Body gets HP back out of the hail (edits.js: every 3 s). */
function pbAbBraves(b, f, weather) {
  const ability = pbAbOf(f);
  if (ability === 'Ice Body' && weather === 'hail') pbAbHeal(b, f, 1 / 16);
  return PB_AB_WEATHERPROOF[weather].includes(ability);
}

/** Whether what `f` is about to lose is the recoil of its own move, and it has a Rock Head: not while a blow lands (Rough Skin). */
function pbAbShrugsRecoil(b, f) {
  const shrugs =
    !!b.rk && b.actor === f && !b.pbAbHitting && f.actionIsMove && PB_AB_RECOILS.has(f.lastMove?.name) && pbAbOf(f) === 'Rock Head';
  if (shrugs) pbAbSay(b, f);
  return shrugs;
}
