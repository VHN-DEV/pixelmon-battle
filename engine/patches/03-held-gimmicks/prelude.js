// Engine patch 03-held-gimmicks: each Pokémon has its own Mega Stone, Orb or Gigantamax, used once.
//
// Of those that can Gigantamax only one a trainer does so, once a battle, as in the anime and the games; your partner in Doubles, which
// the computer commands, leaves that to you (pbLeavesBand).
// A team brings gimmicks: [{ kind: 'mega', mon, form }] (team.gimmick, the engine's old single one, still works). In singles a
// side's gimmick, megaDone and wantMega become those of the Pokémon it has out (pbSide); in battles of places (Doubles, Tag team) a
// seat's gimmick is the one held by the Pokémon it has out (pbSeat). Kyogre and Groudon are not in roster.json, so not in the
// engine's species table: they get an entry, with the engine's own kyogreP / groudonP as their "Mega", so they can Primal Revert.
// A skin has the stones of the Pokémon it is a look of (pbSkinStones).
// A bot's Pokémon with several forms turns into the one that does best on the foe it has before it then (pbPickForm).
// Teams may bring any number of legends: the engine's check (a 600+ legend takes the team's gimmick and the others' Mega is
// dropped) always allows them now. The engine calls these helpers where it builds sides and seats (edits.js).

/**
 * A team's held gimmicks, cleaned: Mega Stones / Orbs / Gigantamax ({ kind: 'mega' }) of one of the team's own Pokémon, at most one
 * per Pokémon (the first listed wins).
 * @param {object} team  { gimmicks?: object[], gimmick?: object, mons: string[] }
 * @returns {Array<{ kind: 'mega', mon: number, form?: string, others?: string[] }>}  mon: the holder's index in team.mons; others: the
 *   forms it may be asked for in form's place (pbChooseForm)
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
 * Battles of places: a trainer has one Dynamax Band, so once one of the team has Gigantamaxed, done is true for all that could. One that
 * faints before it does so (the engine calls that done too) leaves it to the others.
 * @param {Array<{ mon: object, form?: string, done: boolean }>} list  a trainer's gimmicks, mon: the fighter
 * @returns {object[]} the list; isBandGone: another of the team has Gigantamaxed
 */
function pbOneBand(list) {
  let worn = false;
  for (let item of list) {
    let isUsed = false; // (by itself, or it fainted first)
    Object.defineProperty(item, 'done', {
      get: () => isUsed || (worn && item.form === 'gmax'),
      set(done) {
        if (!done) return;
        isUsed = true;
        worn ||= item.form === 'gmax' && !item.mon.fainted;
      },
      enumerable: true,
    });
    Object.defineProperty(item, 'isBandGone', { get: () => worn });
  }
  return list;
}

/**
 * Has a Pokémon turn into another of its forms than the one its team came with (Mega Charizard X, Y, its Gigantamax), before it does.
 * @param {{ form?: string, pbPlain: object }} item  its gimmick; pbPlain: its spec as it was before the form was chosen, with all of them
 * @param {object} mon  the fighter
 * @param {string} form  '' its Mega, 'alt' its other one, 'gmax'
 */
function pbChooseForm(item, mon, form) {
  const { mega, megaAlt, gmaxForm, bond } = item.pbPlain;
  item.form = form;
  mon.spec = { ...mon.spec, mega: form === 'gmax' ? gmaxForm : form === 'alt' ? megaAlt : mega, bond: form ? undefined : bond };
}

/** What its short time takes off a Gigantamax beside a Mega, which stays to the end of the battle: it shrinks back after three blows. */
const PB_GIANT_SHARE = 0.85;

/**
 * How well a form does against a foe, as a trainer in the anime would see it: its best hit over the foe's best on it (type matchups, STAB,
 * attack over defense) and a little speed.
 * @param {object} battle
 * @param {object} spec  the form's species entry, with its moves
 * @param {object} foe  the fighter
 * @returns {number} the higher the better, for comparing the forms of one Pokémon
 */
function pbFormScore(battle, spec, foe) {
  const best = (moves, from, on) =>
    Math.max(
      1,
      ...moves
        .filter(({ power, cat }) => power > 0 && (cat === 'phys' || cat === 'spec'))
        .map(
          ({ power, type, cat }) =>
            power *
            battle.typeEff(type, on.types) *
            (from.types.includes(type) ? 1.5 : 1) *
            (cat === 'phys' ? from.base.atk / on.base.def : from.base.spa / on.base.spd),
        ),
    );
  const score = (best(spec.moves, spec, foe.spec) / Math.sqrt(best(foe.moves, foe.spec, spec))) * (spec.base.spe / 100) ** 0.25;
  return spec.rkGmax ? score * PB_GIANT_SHARE : score;
}

/**
 * Battles of places: whether the one in this seat, your partner, leaves your Dynamax Band to another of your team that can still Gigantamax:
 * which one does so is for you to choose.
 * @param {{ bot: boolean, player: { bot: boolean, gimmick: object[] } }} seat  bot: the computer commands it; gimmick: its trainer's (pbOneBand)
 * @param {object} mon  the fighter in it
 */
const pbLeavesBand = (seat, mon) =>
  seat.bot &&
  !seat.player.bot &&
  seat.player.gimmick.some(
    (item) => item.mon !== mon && !item.mon.fainted && !item.done && [item.form, ...(item.others || [])].includes('gmax'),
  );

/**
 * The computer's Pokémon is about to turn: into the one of its forms (pbGimmicks: form, others) that does best on `foe`.
 * @param {object} [seat]  its seat, in a battle of places
 * @returns {boolean} whether there is one it may turn into
 */
function pbPickForm(battle, item, mon, foe, seat) {
  const isBandLeft = !!seat && pbLeavesBand(seat, mon);
  if (!item.others?.length || !foe) return !(isBandLeft && item.form === 'gmax');
  const { mega, megaAlt, gmaxForm } = item.pbPlain,
    keys = { '': mega, alt: megaAlt, gmax: item.isBandGone || isBandLeft ? undefined : gmaxForm },
    score = (form) => pbFormScore(battle, battle.speciesTable[keys[form]], foe),
    forms = [item.form || '', ...item.others].filter((form) => battle.speciesTable[keys[form]]);
  if (forms.length)
    pbChooseForm(
      item,
      mon,
      forms.reduce((best, form) => (score(form) > score(best) ? form : best)),
    );
  return forms.length > 0;
}

/**
 * Singles: turns a side's gimmick, megaDone and wantMega into those of the Pokémon it has out.
 * @param {object} side           the engine's side; gets `gimmicks`, and `gimmick` / `megaDone` / `wantMega` as accessors
 * @param {object[]} list         the team's gimmicks (pbGimmicks)
 * @param {() => number} monOut   index of the Pokémon the side has out
 * @param {() => boolean} isDown  whether that one has fainted: asked to use its item, it did not get to (the engine calls that done too)
 * @returns {object} the side
 */
function pbSide(side, list, monOut, isDown) {
  let used = new Set(), // the Pokémon that have used their item
    bandWorn = false, // one of them has Gigantamaxed: a trainer has one Dynamax Band, for one Pokémon a battle
    wantedBy = -1; // the Pokémon whose player asked to use its item, -1 none
  side.gimmicks = list;
  for (const item of list) Object.defineProperty(item, 'isBandGone', { get: () => bandWorn, configurable: true }); // (the same list in the next battle)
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
        return !item || used.has(item.mon) || (bandWorn && item.form === 'gmax');
      },
      set(done) {
        let item = this.gimmick;
        if (!item || !done) return;
        used.add(item.mon);
        bandWorn ||= item.form === 'gmax' && !isDown();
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

/**
 * Gives a skin (adventure/species.json: a look of a Pokémon, skinOf) what its Pokémon turns into: its Megas and its Gigantamax. What
 * its entry has of its own stays; sheets of its own for the Mega (Magearna in its Original Color, megaDex) make it a Mega of its own.
 * @param {string} key  the skin's
 * @param {object} skin  its entry; gets the fields
 * @param {Record<string, object>} pokemon  the engine's roster, by key
 * @param {Record<string, string>} giants  Pokémon → the key of its Gigantamax; gets the skin
 * @param {Record<string, object>} specs  what the engine fights with, by key; gets that Mega
 */
function pbSkinStones(key, skin, pokemon, giants, specs) {
  const mega = pokemon[skin.skinOf]?.mega;
  if (mega && specs[mega] && skin.megaDex && skin.megaDex !== pokemon[skin.skinOf].megaDex) {
    skin.mega = `${key}Mega`;
    specs[skin.mega] = { ...specs[mega], dex: skin.megaDex };
  }
  for (const [field, value] of Object.entries(pokemon[skin.skinOf] || {})) if (/^(mega|altMega|bond)/.test(field)) skin[field] ??= value;
  if (giants[skin.skinOf]) giants[key] = giants[skin.skinOf];
}

/** Primal Kyogre / Groudon's sprites ship under their pmd-sprites dex folders. */
var PB_DEX_DIR = { '0382p': '0382-0001', '0383p': '0383-0001' };
