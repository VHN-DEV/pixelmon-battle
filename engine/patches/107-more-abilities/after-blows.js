// Engine patch 107-more-abilities: the abilities that act once a blow has landed (prelude.js).

/** Moves that give their user some of the damage they deal. */
const PB_AB_DRAINS = new Set(['Absorb', 'Mega Drain', 'Giga Drain', 'Drain Punch', 'Leech Life', 'Horn Leech', 'Dream Eater', 'Draining Kiss', 'Oblivion Wing', 'Parabolic Charge', 'Bitter Blade', 'Matcha Gotcha', 'Strength Sap']); // prettier-ignore

/** After a blow of `user` has taken `dealt` HP from `foe` (edits.js, beside the engine's own such abilities). */
function pbAbAfterBlow(b, user, foe, move, o, dealt) {
  const own = pbAbOf(user), ability = pbAbOf(foe), isDown = foe.fainted || foe.hp <= 0, { isFirst, raise } = pbAbEngine; // prettier-ignore
  const isContact = pbAbEngine.isContact(move, o) && !user.fainted;

  if (!isDown) {
    if (ability === 'Water Compaction' && move.type === 'water' && isFirst(foe, 'clay', user, move)) raise(b, foe, 'def', 2, ability);
    if (ability === 'Thermal Exchange' && move.type === 'fire' && isFirst(foe, 'heat', user, move)) raise(b, foe, 'atk', 1, ability);
    if (ability === 'Wind Power' && PB_AB_WINDS.has(move.name) && isFirst(foe, 'wind', user, move)) pbAbCharges(b, foe);
    if (ability === 'Anger Shell' && foe.hp <= foe.maxHp / 2 && foe.hp + dealt > foe.maxHp / 2) {
      pbAbSay(b, foe, ability, '#ff9a6a');
      pbAbActing(b, foe, () => {
        for (const stat of ['def', 'spd']) b.changeStage(foe, stat, -1);
        for (const stat of ['atk', 'spa', 'spe']) b.changeStage(foe, stat, 1);
      });
    }
    if (own === 'Parental Bond' && !o.pbIsSecond && !pbAbEngine.manyBlows.has(move.name) && isFirst(user, 'bond', user, move)) {
      (b.pbAbSecond ||= []).push({ at: b.tick + 14, user, foe, move });
    }
    if (own === 'Magician' && b.rkItems) pbAbSteals(b, user, foe, move);
  }
  if (ability === 'Spicy Spray' && !user.fainted && isFirst(foe, 'spice', user, move)) {
    pbAbActing(b, foe, () => b.applyStatus(b, user, 'brn') && pbAbSay(b, foe, ability, '#ff9a5a'));
  }
  if (ability === 'Cotton Down' && isFirst(foe, 'cotton', user, move)) {
    pbAbSay(b, foe, ability, '#f0f0ff');
    pbAbActing(b, foe, () => pbAbOut(b).forEach((other) => other !== foe && b.changeStage(other, 'spe', -1)));
  }
  if (ability === 'Seed Sower' && pbAbEngine.terrainAt(b, foe.x, foe.y) !== 'grassy' && isFirst(foe, 'seeds', user, move)) {
    pbAbEngine.layTerrain(b, foe, ability, pbAbEngine.terrains['Grassy Surge']);
  }
  if (isContact && ability === 'Lingering Aroma' && own !== 'Mummy' && !pbAbEngine.cannotCopy.has(own)) {
    user.rkMummy = true; // (the engine's, for an ability lost to its foe's)
    pbAbSay(b, foe, ability, '#c8e0a8');
  }
  if (isContact && !isDown && ability === 'Wandering Spirit' && own && own !== ability && !pbAbEngine.cannotCopy.has(own)) {
    [user.rkTrace, foe.rkTrace] = [ability, own];
    pbAbSay(b, foe, ability, '#c8a0ff');
    pbAbSay(b, user, own, '#c8a0ff');
  }
  if (!isDown) return;

  foe.pbAbFellAt = b.tick;
  for (const partner of pbAbPartners(b, foe)) if (pbAbOf(partner) === 'Receiver') pbAbReceives(b, partner);
  if (user.fainted) return;
  if (own === 'As One') raise(b, user, user.st.atk >= user.st.spa ? 'atk' : 'spa', 1, own);
  if (isContact && ability === 'Aftermath' && !pbAbOut(b).some((f) => pbAbOf(f) === 'Damp')) {
    pbAbSay(b, foe, ability, '#ff9a6a');
    pbAbEngine.burst(b, 'fire', foe.x, foe.y - foe.bodyH / 2, 1.6);
    b.sfx('explosion', 0.7, foe.x, 1.1);
    b.chip(user, Math.max(1, Math.round(user.maxHp / 4)), '#ff9a6a');
  }
  if (ability === 'Innards Out') {
    pbAbSay(b, foe, ability, '#ff8ac0');
    b.chip(user, Math.max(1, Math.round(dealt)), '#ff8ac0');
  }
}

/** Runs `act` as something `f` does: the engine asks b.actor whose doing it is. */
function pbAbActing(b, f, act) {
  const { actor } = b;
  b.actor = f;
  try {
    act();
  } finally {
    b.actor = actor;
  }
}

/** The second blow of Parental Bond, the child's: a quarter as hard, 14 ticks after its mother's (every tick). */
function pbAbStrikesTwice(b) {
  if (!b.pbAbSecond?.length) return;
  const due = b.pbAbSecond.filter(({ at }) => at <= b.tick);
  b.pbAbSecond = b.pbAbSecond.filter(({ at }) => at > b.tick);
  for (const { user, foe, move } of due) {
    if (b.over || !pbAbIsOut(user) || !pbAbIsOut(foe)) continue;
    const kbAng = Math.atan2(foe.y - user.y, foe.x - user.x);
    // (rkPerUse: the engine divides by it, for moves whose blows add up to less than the whole)
    pbAbActing(b, user, () => b.hit(user, foe, move, { frac: 0.25 * (move.rkPerUse || 1), kb: 1.2, kbAng, hitstop: 4, shake: 0.3, sureHit: true, pbIsSecond: true })); // prettier-ignore
  }
}

/** Magician takes the item of the one it strikes, if it has none itself; so does the move Thief (patch 110). */
function pbAbSteals(b, user, foe, move, how) {
  const item = pbAbEngine.itemOf(foe);
  if (!item || pbAbEngine.itemOf(user) || pbAbAgainst(foe, user) === 'Sticky Hold') return;
  pbAbEngine.knockOff(b, foe, user, `${move.name}@${user.lastUsed[move.name]}`);
  Object.assign(user, { rkItem: item, rkItemGone: false, rkItemSt: null });
  pbAbSay(b, user, how);
}

/** Whether `by`'s poison takes hold of Poison and Steel types too. */
const pbAbCorrodes = (by, status) => status === 'psn' && !!by && pbAbOf(by) === 'Corrosion';

/** After `f` has got a status (edits.js): the poison of Pecharunt confuses as well. */
function pbAbIsAfflicted(b, f, status) {
  if (status === 'psn' && b.actor && b.actor.side !== f.side && pbAbOf(b.actor) === 'Poison Puppeteer' && pbAbEngine.confuse(b, f))
    pbAbSay(b, b.actor, 'Poison Puppeteer', '#d890ff');
}

/**
 * Round each step of a move that drains a foe with Liquid Ooze: what it would have given its user hurts that instead. The user goes
 * through the step with half its HP at most, or one that lacks none would gain none, and lose none.
 */
function pbAbOoze(b, move, user, foe) {
  if (!b.rk || !foe || foe === user || !PB_AB_DRAINS.has(move.name) || pbAbAgainst(foe, user) !== 'Liquid Ooze') return null;
  const { hp } = user, start = Math.min(hp, user.maxHp / 2); // prettier-ignore
  user.hp = start;
  return () => {
    const drained = user.hp - start;
    user.hp = hp + Math.min(0, drained);
    if (drained <= 0 || user.fainted) return;
    pbAbSay(b, foe, 'Liquid Ooze', '#a8e060');
    b.chip(user, Math.max(1, Math.round(drained)), '#a8e060');
  };
}
