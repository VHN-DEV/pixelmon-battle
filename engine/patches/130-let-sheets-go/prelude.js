// Engine patch 130-let-sheets-go: the pictures of Pokémon that no battle needs any more are let go of.
//
// The engine keeps the sheets of every Pokémon it has loaded: each battle brings a dozen or more new ones, and a phone closes a page that
// takes too much memory. The page calls pbLetSheetsGo as it sets up a battle (src/offline/js/main.js, startBattle).

/** Whose sheets were asked for since pbLetSheetsGo was last called: by dex as the engine keeps them, the shiny ones with its mark (lee). */
const pbSheetsAsked = new Set();

/**
 * Forgets the sheets nobody asked for since this was last called: those of the battles before the last one set up. A battle under way
 * loses its own when it is called twice meanwhile, so nothing else may be using them.
 */
function pbLetSheetsGo() {
  const kinds = [
    [vi5, Yr.species, ''],
    [wi5, Yr.shiny, lee],
    [Si5, Yr.skins, ''],
  ];
  for (const [loads, sheets = {}, mark] of kinds) {
    for (const dex of [...loads.keys(), ...Object.keys(sheets)]) {
      if (pbSheetsAsked.has(dex + mark)) continue;
      loads.delete(dex);
      delete sheets[dex];
    }
  }
  pbSheetsAsked.clear();
}

/** Has the engine know these Pokémon, so that what they fight with can be built, without loading their sheets. @param {string[]} keys */
const pbMeetSpecies = async (keys) => WTt(keys, await qTt());
