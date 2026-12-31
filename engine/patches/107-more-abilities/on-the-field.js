// Engine patch 107-more-abilities: the abilities that act as their holder comes out, or while it is out (prelude.js). The terrains of the
// Surge abilities and of Hadron Engine are the engine's, of a kind with Electric Surge (edits.js, iee).

/** Abilities that are only announced as their holder comes out: what they do goes on as long as it is out. */
const PB_AB_ANNOUNCED = { 'Dark Aura': '#b088ff', 'Aura Break': '#7ae0a0', 'Sword of Ruin': '#ff9a8a', 'Beads of Ruin': '#ffa060', 'Tablets of Ruin': '#a8d880', 'Vessel of Ruin': '#d8b888', Unnerve: '#c8a0ff', 'As One': '#c8d8ff' }; // prettier-ignore

/** Runs every tick of a fight, after the engine's own abilities (edits.js). */
function pbAbTick(b) {
  for (const f of pbAbOut(b)) {
    const ability = pbAbOf(f), entry = `${f.rkInAt} ${ability}`; // prettier-ignore
    if (f.rkIn && f.pbAbEntry !== entry) {
      f.pbAbEntry = entry; // (a Mega Evolution, or an ability it takes over, counts as coming out with it)
      if (ability) pbAbComesOut(b, f, ability);
    }
    pbAbFeelsWind(b, f, ability);
    pbAbMimics(b, f, ability);
    if (!b.rkKoFreeze && f.rkOnField > 0 && f.rkOnField % PB_AB_TURN === 0) pbAbTurnEnds(b, f, ability);
    if (f.pbAbCud && b.tick >= f.pbAbCud.at) pbAbChewsAgain(b, f);
  }
  if (!b.rkKoFreeze) pbAbStrikesTwice(b);
}

function pbAbComesOut(b, f, ability) {
  const { tell, nameOfItem } = pbAbEngine, foes = pbAbFoes(b, f), partners = pbAbPartners(b, f); // prettier-ignore
  if (PB_AB_ANNOUNCED[ability]) pbAbSay(b, f, ability, PB_AB_ANNOUNCED[ability]);
  if (ability === 'Comatose') tell(b, f, `${f.name} IS DROWSING!`, '#c8d8ff');
  if (ability === 'Frisk') {
    for (const foe of foes.filter((other) => other.rkItem && !other.rkItemGone)) {
      pbAbSay(b, f);
      tell(b, foe, `HOLDS: ${nameOfItem(foe.rkItem).toUpperCase()}!`, '#e8d8a8');
    }
  }
  if (ability === 'Forewarn' && foes.length) {
    const strongest = foes.flatMap((foe) => foe.moves).reduce((a, move) => (move.power > a.power ? move : a));
    pbAbSay(b, f);
    tell(b, f, `WARNED OF ${strongest.name.toUpperCase()}!`, '#ffb4ff');
  }
  if (ability === 'Supersweet Syrup' && !f.pbAbSyrup) {
    f.pbAbSyrup = true; // (once a battle)
    pbAbSay(b, f, ability, '#ffb060');
    for (const foe of foes) {
      b.changeStage(foe, 'eva', -1);
      tell(b, foe, 'EVASIVENESS FELL!', '#ffb0a0');
    }
  }
  if (ability === 'Curious Medicine' && partners.length) {
    pbAbSay(b, f);
    // (what the weather and Slow Start do to its Speed is kept in the same place, and stays)
    for (const partner of partners) for (const stat in partner.stages) partner.stages[stat] = stat === 'spe' ? (partner.rkWxSpe || 0) + (partner.rkSlowSpe || 0) : 0; // prettier-ignore
  }
  if (ability === 'Hospitality') {
    const guest = pbAbMostHurt(b, f, partners);
    if (guest) {
      pbAbSay(b, f, ability, '#a8e890');
      tell(b, f, `${guest.name} DRANK THE TEA!`, '#a8e890');
      pbAbHeal(b, guest, 1 / 4);
    }
  }
  if (ability === 'Receiver') pbAbReceives(b, f);
  if (ability === 'Teraform Zero' && (pbAbEngine.weatherOf(b) || b.rkTerrains?.length)) {
    for (const one of [b.rk.weather, b.weather14, ...(b.rkTerrains || [])]) if (one) one.until = b.tick;
    pbAbSay(b, f, ability, '#c8f0ff');
    tell(b, f, 'WEATHER AND TERRAIN ARE GONE!', '#c8f0ff');
  }
  if (ability === 'Ball Fetch') {
    const seat = pbAbEngine.seatOf(b, f);
    if (seat) seat.lastSwitch -= pbAbEngine.SWITCH_WAIT / 2;
    pbAbSay(b, f);
  }
}

/** Whom an ability for its partner helps: that, in Doubles, or the one of its team that is hurt most, waiting in its ball. */
const pbAbMostHurt = (b, f, partners) =>
  (partners.length ? partners : pbAbEngine.teamOf(b, f).filter((mate) => mate !== f))
    .filter((mate) => !mate.fainted && mate.hp > 0 && mate.hp < mate.maxHp)
    .sort((a, z) => a.hp / a.maxHp - z.hp / z.maxHp)[0];

/** Receiver takes over the ability of the one of its team that fainted last. */
function pbAbReceives(b, f) {
  const fallen = pbAbEngine.teamOf(b, f).filter((mate) => mate !== f && mate.fainted).sort((a, z) => (z.pbAbFellAt || 0) - (a.pbAbFellAt || 0)); // prettier-ignore
  const ability = fallen.map((mate) => pbAbOf(mate)).find((name) => name && !pbAbEngine.cannotCopy.has(name));
  if (!ability) return;
  f.rkTrace = ability;
  pbAbSay(b, f, `Receiver: ${ability}`, '#c8a0ff');
}

function pbAbTurnEnds(b, f, ability) {
  if (ability === 'Shed Skin' && b.rng.chance(1 / 3) && pbAbCure(b, f)) pbAbSay(b, f);
  if (ability === 'Hydration' && pbAbEngine.weatherOf(b) === 'rain' && pbAbCure(b, f)) pbAbSay(b, f, ability, '#9ac8ff');
  if (ability === 'Healer') {
    const partners = pbAbPartners(b, f), mates = partners.length ? partners : pbAbEngine.teamOf(b, f); // prettier-ignore
    const ill = mates.find((mate) => mate !== f && !mate.fainted && (mate.status || mate.frozen > 0));
    if (ill && b.rng.chance(0.3) && pbAbCure(b, ill)) {
      pbAbSay(b, f, ability, '#ffb8e0');
      pbAbEngine.tell(b, f, `${ill.name} WAS CURED!`, '#ffb8e0');
    }
  }
  if (ability === 'Bad Dreams') {
    for (const foe of pbAbFoes(b, f)) {
      if (foe.status !== 'slp') continue;
      pbAbSay(b, f, ability, '#a080ff');
      b.chip(foe, Math.max(1, Math.round(foe.maxHp / 8)), '#a080ff');
    }
  }
  if (ability === 'Honey Gather' && f.rkOnField % (3 * PB_AB_TURN) === 0 && f.hp < f.maxHp) {
    pbAbSay(b, f, ability, '#ffc840');
    pbAbHeal(b, f, 1 / 16);
  }
  if (ability === 'Pickup' && b.rkItems) pbAbPicksUp(b, f);
}

/** A tailwind behind its side: Wind Rider's Attack rises, Wind Power is charged. */
function pbAbFeelsWind(b, f, ability) {
  const isBlowing = b.rk.tailwind?.[f.side] > b.tick;
  if (isBlowing && !f.pbAbInWind) {
    if (ability === 'Wind Rider') pbAbEngine.raise(b, f, 'atk', 1, ability);
    if (ability === 'Wind Power') pbAbCharges(b, f);
  }
  f.pbAbInWind = isBlowing;
}

/** What Mimicry turns into on each terrain: its type, and the colour it is told in. */
const PB_AB_MIMICS = { electric: ['electric', '#ffe14a'], grassy: ['grass', '#8ae07a'], misty: ['fairy', '#ffb8e8'], psychic: ['psychic', '#ff9ae0'] }; // prettier-ignore

/** Mimicry: of the type of the terrain it stands on; off it, or without the ability, of its own again. */
function pbAbMimics(b, f, ability) {
  const [type, color] = (ability === 'Mimicry' && PB_AB_MIMICS[pbAbEngine.terrainAt(b, f.x, f.y)]) || [];
  if (type === f.pbAbMimicked) return;
  f.pbAbOwnTypes ||= f.types;
  f.types = type ? [type] : f.pbAbOwnTypes;
  f.pbAbMimicked = type;
  if (type) pbAbSay(b, f, `Mimicry: ${type}`, color);
}

function pbAbCharges(b, f) {
  f.pbAbCharge = {};
  pbAbSay(b, f, 'Wind Power', '#f2f56a');
}

// ---- held items: only in battles that have them (the builder's "Vật phẩm bổ trợ")

/** Whether a foe keeps `f` too nervous to eat its berry. */
const pbAbIsUnnerved = (b, f) => pbAbFoes(b, f).some((foe) => ['Unnerve', 'As One'].includes(pbAbOf(foe)));
/** Below how much of its HP `f` eats its Sitrus Berry, of `usual`; and how much more that gives it. */
const pbAbHunger = (f, usual) => (pbAbOf(f) === 'Gluttony' ? 0.75 : usual);
const pbAbRipens = (f) => (pbAbOf(f) === 'Ripen' ? 2 : 1);

/** After `f` has eaten its berry (edits.js). */
function pbAbHasEaten(b, f, berry) {
  if (pbAbOf(f) === 'Cheek Pouch') (pbAbSay(b, f), pbAbHeal(b, f, 1 / 3));
  if (pbAbOf(f) === 'Cud Chew') f.pbAbCud = { berry, at: b.tick + PB_AB_TURN };
}

function pbAbChewsAgain(b, f) {
  const { berry } = f.pbAbCud;
  f.pbAbCud = null;
  pbAbSay(b, f, 'Cud Chew', '#9ef0a0');
  if (berry === 'sitrusberry') pbAbHeal(b, f, 1 / 4);
  else pbAbEngine.cure(b, f);
}

/** An item somebody else has used up, picked up by one that has none: once a battle. */
function pbAbPicksUp(b, f) {
  if (f.pbAbPicked || (f.rkItem && !f.rkItemGone)) return;
  const user = pbAbOut(b).find((other) => other !== f && other.rkItem && other.rkItemGone && !other.rkItemLost);
  if (!user) return;
  Object.assign(f, { pbAbPicked: true, rkItem: user.rkItem, rkItemGone: false });
  pbAbSay(b, f);
  pbAbEngine.tellItem(b, f, f.rkItem, 'PICKED UP', '#9ef0a0');
}
