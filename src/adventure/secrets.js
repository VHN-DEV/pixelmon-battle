// The quiet signs that Asterra isn't finished (the post-game plan, part 3; Sondre 2026-12-10 "Yes, start"). No list of tasks:
// empty slots, counts with a total, faint marks on the Town Map and people talking. What each sign reads, in one place:
//   the three threads (web/adventure/hooks.js): every Harness pylon off, every partner stone lit, the caravan's secret camp
//   the three legendary birds (maps: an npc with `legend`, gone once met: flag legend:<id>)
//   the Battle Frontier's four symbols (flag symbol:<facility>; the Frontier comes next, so for now four empty outlines)
//   five stars for the big milestones
// The trainer card's second face and the Journey page after the League draw these (menu.js); the Town Map marks the places
// that still hold something (townmap.js, ow.js); a few people's lines change with them (ow.js meets: { undone }).
import { pylonOff, PYLON_ROUTES, STONES, stonesLit, CARAVAN } from '/adventure/hooks.js';

export const SYMBOLS = [
  ['tower', 'Windward Tower'],
  ['rental', 'Rental Hall'],
  ['longroad', 'the Long Road'],
  ['mirror', 'Mirror Hall'],
];
export const LEGENDS = [
  ['legend_ember', 'Moltres'],
  ['legend_storm', 'Zapdos'],
  ['legend_frost', 'Articuno'],
];
export const THREADS = [
  ['pylons', 'Every pylon dark'],
  ['stones', 'Every stone lit'],
  ['caravan', "The caravan's camp"],
];

// is a thread still unfinished?
export function undone(flags = {}, thread) {
  if (thread === 'pylons') return PYLON_ROUTES.some((route) => !pylonOff(flags, route));
  if (thread === 'stones') return stonesLit(flags) < Object.keys(STONES).length;
  if (thread === 'caravan') return !flags['thread:caravan:secret'];
  return false;
}
// a legendary bird met, a Frontier symbol won (from the save's flags)
export const legendMet = (flags = {}, id) => !!flags['legend:' + id];
export const symbolWon = (flags = {}, id) => !!flags['symbol:' + id];

// the five stars: [won, what it is] (the title is shown only once it is won)
export function stars(save = {}, dexTotal = 0) {
  const flags = save.flags || {},
    caught = Object.keys(save.dex?.caught || {}).length;
  return [
    [!!flags.hallOfFame, 'Champion of Asterra'],
    [!!dexTotal && caught >= dexTotal, 'Every Pokémon caught'],
    [THREADS.every(([thread]) => !undone(flags, thread)), "Asterra's old stories, all of them"],
    [LEGENDS.every(([id]) => legendMet(flags, id)), 'The three birds met'],
    [SYMBOLS.every(([id]) => symbolWon(flags, id)), 'All four Frontier symbols'],
  ];
}

// the maps that still hold something unfinished (after the League only): a pylon still humming, a stone still dark, a legend
// not yet met. MAPS: the page's maps (a legend is an npc with `legend` and a hideFlag).
export function unfinishedMaps(flags = {}, MAPS = {}) {
  const out = new Set();
  if (!flags.hallOfFame) return out;
  for (const route of PYLON_ROUTES) if (!pylonOff(flags, route)) out.add(route);
  for (const route of Object.keys(STONES)) if (!flags['thread:stone:' + route]) out.add(route);
  for (const map of Object.values(MAPS))
    for (const npc of map.npcs || []) if (npc.legend && npc.hideFlag && !flags[npc.hideFlag]) out.add(map.id);
  return out;
}
export const CARAVAN_VISITS = CARAVAN.visitsForSecret;
