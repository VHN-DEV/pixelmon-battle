// Engine patch 03-held-gimmicks: each Pokémon has its own Mega Stone, Orb or Gigantamax, used once.
//
// A team brings gimmicks: [{ kind: 'mega', mon, form }] (team.gimmick, the engine's old single one, still works). In singles a
// side's gimmick, megaDone and wantMega become those of the Pokémon it has out (pbSide); in battles of places (Doubles, Tag team) a
// seat's gimmick is the one held by the Pokémon it has out (pbSeat). Kyogre and Groudon are not in roster.json, so not in the
// engine's species table: they get an entry, with the engine's own kyogreP / groudonP as their "Mega", so they can Primal Revert.
// Teams may bring any number of legends: the engine's check (a 600+ legend takes the team's gimmick and the others' Mega is
// dropped) always allows them now. The engine calls these helpers where it builds sides and seats (edits.js).

/**
 * A team's held gimmicks, cleaned: Mega Stones / Orbs / Gigantamax ({ kind: 'mega' }) of one of the team's own Pokémon, at most one
 * per Pokémon (the first listed wins).
 * @param {object} team  { gimmicks?: object[], gimmick?: object, mons: string[] }
 * @returns {Array<{ kind: 'mega', mon: number, form?: string }>}  mon: the holder's index in team.mons
 */
function pbGimmicks(team) {
  let list = Array.isArray(team?.gimmicks) ? team.gimmicks : team?.gimmick ? [team.gimmick] : [];
  return list.filter(
    (item, index) =>
      item?.kind === 'mega' &&
      Number.isInteger(item.mon) &&
      item.mon >= 0 &&
      item.mon < (team.mons?.length || 0) &&
      list.findIndex((other) => other?.mon === item.mon) === index,
  );
}

/**
 * Whether a Pokémon's gimmick takes the place of its held item: a stone or an Orb does; Gigantamax does not, whose Dynamax Band is on
 * its trainer's wrist.
 * @param {object[]} list  the team's gimmicks (pbGimmicks)
 * @param {*} mon          the Pokémon, as the list names it
 */
const pbInHand = (list, mon) => !!list?.some((item) => item.mon === mon && item.form !== 'gmax');

/**
 * Singles: turns a side's gimmick, megaDone and wantMega into those of the Pokémon it has out.
 * @param {object} side           the engine's side; gets `gimmicks`, and `gimmick` / `megaDone` / `wantMega` as accessors
 * @param {object[]} list         the team's gimmicks (pbGimmicks)
 * @param {() => number} monOut   index of the Pokémon the side has out
 * @returns {object} the side
 */
function pbSide(side, list, monOut) {
  let used = new Set(), // the Pokémon that have used their item
    wantedBy = -1; // the Pokémon whose player asked to use its item, -1 none
  side.gimmicks = list;
  return Object.defineProperties(side, {
    gimmick: {
      get() {
        let mon = monOut();
        return list.find((item) => item.mon === mon) || null;
      },
      // the engine's own Mega list (kEt) sets the side's gimmick each tick; here it follows the Pokémon out, so that is ignored
      set() {},
      enumerable: true,
      configurable: true,
    },
    megaDone: {
      get() {
        let item = this.gimmick;
        return !item || used.has(item.mon);
      },
      set(done) {
        let item = this.gimmick;
        item && done && used.add(item.mon);
      },
      enumerable: true,
      configurable: true,
    },
    wantMega: {
      get() {
        return wantedBy >= 0 && wantedBy === monOut() && !this.megaDone;
      },
      set(want) {
        wantedBy = want ? monOut() : -1;
      },
      enumerable: true,
      configurable: true,
    },
  });
}

/**
 * Battles of places (Doubles, Tag team): a seat's gimmick is the one held by the Pokémon it has out.
 * @param {object} seat
 * @param {object[]} list          the team's gimmicks (pbGimmicks)
 * @param {object} battle          the battle; battle.fighters[fighterIndex] is the Pokémon the seat has out
 * @param {number} fighterIndex
 * @returns {object} the seat
 */
function pbSeat(seat, list, battle, fighterIndex) {
  return Object.defineProperty(seat, 'gimmick', {
    get() {
      return list.find((item) => item.mon === battle.fighters[fighterIndex]) || null;
    },
    enumerable: true,
    configurable: true,
  });
}

/** Primal Kyogre / Groudon's sprites ship under their pmd-sprites dex folders. */
var PB_DEX_DIR = { '0382p': '0382-0001', '0383p': '0383-0001' };
