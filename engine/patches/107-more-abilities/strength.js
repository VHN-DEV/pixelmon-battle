// Engine patch 107-more-abilities: the abilities that change how hard a blow strikes, or how often it misses (prelude.js).

/** How much stronger or weaker a blow is for these abilities; eff: how effective its type is. */
function pbAbStrength(b, user, foe, move, eff) {
  const own = pbAbOf(user), guard = pbAbAgainst(foe, user), isPhysical = move.cat === 'phys', { isSound, terrainAt } = pbAbEngine; // prettier-ignore
  const isOut = (ability) => pbAbOut(b).some((f) => pbAbOf(f) === ability);
  let k = 1;

  // everybody on the field
  if (move.type === 'dark' && isOut('Dark Aura')) k *= isOut('Aura Break') ? 3 / 4 : 4 / 3;
  if (move.type === 'fairy' && isOut('Fairy Aura') && isOut('Aura Break')) k *= 9 / 16; // (the engine has counted the aura's 4/3)
  const [weakensGuard, weakensBlow] = isPhysical ? ['Sword of Ruin', 'Tablets of Ruin'] : ['Beads of Ruin', 'Vessel of Ruin'];
  if (isOut(weakensGuard) && pbAbOf(foe) !== weakensGuard) k *= 4 / 3;
  if (isOut(weakensBlow) && own !== weakensBlow) k *= 3 / 4;

  // who strikes, and its partner
  if (own === 'Neuroforce' && eff > 1) k *= 1.25;
  if (own === 'Punk Rock' && isSound(move)) k *= 1.3;
  if (own === 'Fire Mane' && move.type === 'fire') k *= 1.5;
  if (own === 'Rivalry' && user.types.some((type) => foe.types.includes(type))) k *= 1.25;
  if (own === 'Stakeout' && pbAbHasSwitchedIn(b, user, foe)) k *= 2;
  if (own === 'Hadron Engine' && !isPhysical && terrainAt(b, user.x, user.y) === 'electric') k *= 4 / 3;
  if (user.pbAbCharge && move.type === 'electric') k *= pbAbSpendsCharge(user, move) ? 2 : 1;
  for (const partner of pbAbPartners(b, user)) {
    const ability = pbAbOf(partner);
    if (ability === 'Power Spot' || (ability === 'Battery' && !isPhysical)) k *= 1.3;
    if (/^(Plus|Minus)$/.test(own) && /^(Plus|Minus)$/.test(ability) && !isPhysical) k *= 1.5;
  }

  // who is struck, and its partner
  if (guard === 'Punk Rock' && isSound(move)) k *= 0.5;
  if (guard === 'Aura Guard' && pbAbEngine.isContact(move)) k *= 0.5;
  if (guard === 'Tera Shell' && eff >= 1 && foe.hp >= foe.maxHp) {
    k *= 0.5 / eff;
    b[`eff_${user.side}:${move.name}:${user.lastUsed[move.name]}`] = true; // (nor is it told to be super effective)
    pbAbSay(b, foe, guard, '#c8f0ff');
  }
  for (const partner of pbAbPartners(b, foe)) if (pbAbAgainst(partner, user) === 'Friend Guard') k *= 0.75;
  return k;
}

/** Whether `foe` was switched in within the last turn, `user` already out; not one that comes in for a fainted one. */
const pbAbHasSwitchedIn = (b, user, foe) =>
  foe.rkInAt > (user.rkInAt ?? 0) &&
  b.tick - foe.rkInAt < PB_AB_TURN &&
  !b.faintLog?.some(({ t, side }) => side === foe.side && t <= foe.rkInAt && foe.rkInAt - t < 600);

/** Whether the charge of Wind Power is in this use of an Electric move: in the first one, all of it. */
function pbAbSpendsCharge(user, move) {
  const use = `${move.name}:${user.lastUsed[move.name]}`;
  user.pbAbCharge.use ??= use;
  if (user.pbAbCharge.use === use) return true;
  user.pbAbCharge = null;
  return false;
}

/** How a blow of `user` is aimed: Merciless strikes a poisoned foe where it hurts, keen eyes are not taken in by a decoy. */
function pbAbAims(user, foe, o) {
  const ability = pbAbOf(user);
  if (ability === 'Merciless' && foe.status === 'psn') return { ...o, alwaysCrit: true };
  return PB_AB_KEEN.has(ability) ? { ...o, noEvade: true } : o;
}

/** How many times as often the moves of `user` hit `foe`. */
const pbAbAccuracy = (b, user, foe) =>
  [user, ...pbAbPartners(b, user)].reduce(
    (k, f) => (pbAbOf(f) === 'Victory Star' ? k * 1.1 : k),
    pbAbOf(user) === 'Compound Eyes' ? 1.3 : 1,
  ) *
  ((3 - Math.min(0, foe.stages?.eva || 0)) / 3);

/**
 * Round each step of a move that misses by dice: the throw that says whether it hits (the engine's tables have its chance: true, the
 * chance to hit; false, to miss) falls well more often. Moves that never miss here (patch 67) are left alone.
 */
function pbAbSharpEye(b, move, user, foe) {
  if (!b.rk || !foe || foe === user) return null;
  const k = pbAbAccuracy(b, user, foe), throws = { ...pbAbEngine.throws[move.name], ...move.rkNgRolls }; // prettier-ignore
  if (k === 1) return null;
  for (const odds in PB_SURE_THROWS[move.name]) delete throws[odds];
  const dice = b.rng, { chance } = dice; // prettier-ignore
  dice.chance = function (odds, ...rest) {
    const hits = throws[odds];
    return chance.call(this, hits == null ? odds : hits ? Math.min(1, odds * k) : Math.max(0, 1 - (1 - odds) * k), ...rest);
  };
  return () => {
    dice.chance = chance;
  };
}

/** Mega Sol: round each step of its holder's moves, and each of their blows, the sun shines for them alone. @returns {?() => void} ends it */
function pbAbOwnSun(b, move, user) {
  if (!b.rk || pbAbOf(user) !== 'Mega Sol') return null;
  const { weather } = b.rk, own = { kind: 'sun', until: b.tick + 1, at: b.tick }; // prettier-ignore
  b.rk.weather = own;
  return () => {
    if (b.rk.weather === own) b.rk.weather = weather; // (or its move has brought another)
  };
}

/** Whether Quick Draw makes this step of an attack two (edits.js): three times in ten, for its first 24 ticks. use: the engine's notes of it. */
function pbAbDrawsQuick(b, user, move, use) {
  if (!b.rk || pbAbOf(user) !== 'Quick Draw' || !pbAbStrikes(move)) return false;
  if (use.pbQuickTill == null) {
    use.pbQuickTill = b.rng.chance(0.3) ? b.tick + 24 : 0;
    if (use.pbQuickTill) pbAbSay(b, user);
  }
  return b.tick < use.pbQuickTill;
}

/** Whether `f` is using a status move with Mycelium Might: no ability stands in its way. */
const pbAbIsUnimpeded = (f) => f?.actionIsMove && !pbAbStrikes(f.lastMove || {}) && pbAbOf(f) === 'Mycelium Might';

/** Round the first step of such a move: it takes a quarter longer to come back. */
function pbAbSlowSpores(b, move, user, foe, use) {
  if (b.rk && !use.pbIsSlowed && !pbAbStrikes(move) && pbAbOf(user) === 'Mycelium Might') {
    use.pbIsSlowed = true;
    pbAbEngine.delay(user, move.name, Math.round((move.cooldown || 0) / 4));
  }
  return null;
}
