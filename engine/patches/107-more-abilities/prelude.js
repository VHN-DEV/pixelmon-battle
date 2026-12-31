// Engine patch 107-more-abilities: the abilities that Pokémon have on their cards and that did nothing in battle. The engine runs an
// ability only when its own list (jja) names it, and 83 were missing from it; six more came with the Megas of Legends: Z-A and with
// Terapagos's Stellar Form. Those run here as they do in the games, in this battle's own time: a turn is 3.6 s, as for the engine's
// weather. What each does is told in src/shared/abilities.js.
//
// The files, by when an ability acts:
//   guards.js        keeps something off its holder: a status, a stat drop, a move, a blow, the weather, being held in battle
//   strength.js      changes how hard a blow strikes, or how often it misses
//   on-the-field.js  acts as its holder comes out, or while it is out, turn by turn; those about held items too
//   after-blows.js   acts once a blow has landed, or has knocked its target out
//
// Where the games' rule has nothing to act on here, the ability has the nearest thing to it, told so in its text: Rivalry (nobody has a
// gender in battle), Ball Fetch, Honey Gather (they act outside a battle in the games), Quick Draw and Mycelium Might (nobody takes turns).
// Friend Guard, Battery, Power Spot, Plus, Telepathy and Curious Medicine help a partner, and so act in Doubles only, as in the games.
// Fifteen more run by a mechanic of the game's own (main.js SIGS): Multitype, Power Construct, Commander ...
//
// The computer never chooses a move that fails against an ability (pbAbIsPointless), nor does one of its choices reach past Magnet Pull.
// Adventure battles run the site's own engine, without any of this.

/** The abilities this patch runs. */
const PB_ABILITIES = new Set([
  ...['Sweet Veil', 'Own Tempo', 'Magma Armor', 'Leaf Guard', 'Comatose', 'Thermal Exchange', 'Aroma Veil', 'Good as Gold', 'Overcoat', 'Dazzling', 'Damp', 'Keen Eye', 'Illuminate', "Mind's Eye", 'Suction Cups', 'Telepathy', 'Wind Rider', 'Sand Veil', 'Snow Cloak', 'Tangled Feet', 'Rock Head', 'Magnet Pull', 'Run Away', 'Simple'],
  ...['Rivalry', 'Neuroforce', 'Punk Rock', 'Stakeout', 'Merciless', 'Compound Eyes', 'Victory Star', 'Dark Aura', 'Aura Break', 'Sword of Ruin', 'Beads of Ruin', 'Tablets of Ruin', 'Vessel of Ruin', 'Tera Shell', 'Friend Guard', 'Battery', 'Power Spot', 'Plus', 'Minus', 'Parental Bond', 'Unseen Fist', 'Quick Draw', 'Mycelium Might'],
  ...['Psychic Surge', 'Grassy Surge', 'Misty Surge', 'Hadron Engine', 'Supersweet Syrup', 'Curious Medicine', 'Hospitality', 'Receiver', 'Forewarn', 'Shed Skin', 'Hydration', 'Healer', 'Bad Dreams', 'Ice Body', 'Honey Gather', 'Ball Fetch', 'Mimicry'],
  ...['Frisk', 'Unnerve', 'Pickup', 'Gluttony', 'Ripen', 'Cheek Pouch', 'Cud Chew', 'Sticky Hold', 'Magician'],
  ...['Aftermath', 'Innards Out', 'Anger Shell', 'Water Compaction', 'Cotton Down', 'Seed Sower', 'Wind Power', 'Lingering Aroma', 'Wandering Spirit', 'Liquid Ooze', 'Corrosion', 'Poison Puppeteer', 'As One'],
  ...['Dragonize', 'Fire Mane', 'Aura Guard', 'Spicy Spray', 'Mega Sol', 'Teraform Zero'],
]); // prettier-ignore

/** One of the games' turns, in ticks (3.6 s): the engine's weather lasts five of them. */
const PB_AB_TURN = 216;

/** What of the engine the rules use, by names one can read (edits.js, pbAbInstall). @type {object} */
let pbAbEngine = null;

/** The ability of fighter `f` in force now, traced or lost ones counted; null for one that does nothing. */
const pbAbOf = (f) => pbAbEngine.abilityOf(f);
/** The ability of `f` against what fighter `by` does: null when that sees past abilities (Mold Breaker). */
const pbAbAgainst = (f, by) => (by && by !== f && pbAbEngine.seesPast(by, f) ? null : pbAbOf(f));
const pbAbIsOut = (f) => !!f && !f.hidden && !f.fainted;
const pbAbOut = (b) => b.fighters.filter(pbAbIsOut);
const pbAbFoes = (b, f) => pbAbOut(b).filter((other) => other.side !== f.side);
/** Those fighting beside `f` (Doubles). */
const pbAbPartners = (b, f) => pbAbOut(b).filter((other) => other !== f && other.side === f.side);
/** Whether `move` is one that strikes, of `f` or of anybody. */
const pbAbStrikes = (move) => move.power > 0 && move.cat !== 'status' && move.cat !== 'stat';

/** The name of an ability over its holder, not again within 40 ticks. */
function pbAbSay(b, f, ability = pbAbOf(f), color = '#ffd76a') {
  if (f.pbAbSaid?.ability === ability && b.tick - f.pbAbSaid.at < 40) return;
  f.pbAbSaid = { ability, at: b.tick };
  pbAbEngine.say(b, f, ability, color);
}

/** `f` gets back `part` of its HP, the number over it. */
function pbAbHeal(b, f, part) {
  const before = f.hp;
  pbAbEngine.heal(f, part);
  if (f.hp > before && !f.hidden)
    b.text(f.x, f.y - f.bodyH - 6, `+${Math.round(f.hp - before)}`, { kind: 'dmg', life: 40, color: '#7aff8a' });
}

/** Cures `f` of its status, or thaws it. @returns {boolean} whether there was anything to cure */
function pbAbCure(b, f) {
  if (!f.status && !(f.frozen > 0)) return false;
  const { confusedT } = f; // (the engine's cure, a Lum Berry's, ends that too)
  pbAbEngine.cure(b, f);
  f.confusedT = confusedT;
  return true;
}

/** Puts the rules into the engine's battle. Called once, as the engine loads (edits.js). @param {object} engine see pbAbEngine */
function pbAbInstall(engine) {
  pbAbEngine = engine;
  const { hit, changeStage, chip, text } = engine.Battle.prototype;
  Object.assign(engine.Battle.prototype, {
    hit(user, foe, move, o = {}) {
      if (!this.rk || !user || !foe || user === foe || !move || o.dry14 || foe.fainted || foe.hidden)
        return hit.call(this, user, foe, move, o);
      if (pbAbTurnsAside(this, user, foe, move, o)) return undefined;
      this.pbAbHitting = (this.pbAbHitting || 0) + 1;
      const endSun = pbAbOwnSun(this, move, user);
      try {
        return hit.call(this, user, foe, move, pbAbAims(user, foe, o));
      } finally {
        endSun?.();
        this.pbAbHitting--;
      }
    },
    changeStage(f, stat, change) {
      if (!this.rk) return changeStage.call(this, f, stat, change);
      if (pbAbKeepsStat(this, f, stat, change)) return f.stages?.[stat] || 0;
      return changeStage.call(this, f, stat, pbAbOf(f) === 'Simple' ? change * 2 : change);
    },
    chip(f, damage, color) {
      if (!pbAbShrugsRecoil(this, f)) chip.call(this, f, damage, color);
    },
    text(x, y, words, ...rest) {
      if (words === 'HURT BY RECOIL!' && this.actor && pbAbShrugsRecoil(this, this.actor)) return { total: 0 };
      return text.call(this, x, y, words, ...rest);
    },
  });
  engine.aroundSteps.push(pbAbSharpEye, pbAbOoze, pbAbSlowSpores, pbAbOwnSun);
}
