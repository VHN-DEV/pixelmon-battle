// The adventure's side content (docs/ADVENTURE.md "Side content"), kept apart from the region's main data (world.js) and maps:
// fishing with three rods, berry trees that grow back each day, the Day-Care on Route 3, wild Pokémon you can see walking in
// some places, and more hidden items. The server (server/adventure.mjs) and the overworld (ow.js) both read this file; maps.js
// places the people, trees and items on the maps when it loads.

export const ITEMS = {
  oldrod: { name: 'Old Rod', kind: 'key', price: 0, desc: 'Fish in any water you face. Only Magikarp and friends bite.' },
  goodrod: { name: 'Good Rod', kind: 'key', price: 0, desc: 'A better rod: more kinds of Pokémon bite.' },
  superrod: { name: 'Super Rod', kind: 'key', price: 0, desc: 'The best rod. Strong Pokémon bite.' },
  pechaberry: { name: 'Pecha Berry', kind: 'status', price: 0, cures: ['psn', 'tox'], desc: 'A sweet berry. Heals poison.' },
  cheriberry: { name: 'Cheri Berry', kind: 'status', price: 0, cures: ['par'], desc: 'A spicy berry. Heals paralysis.' },
  rawstberry: { name: 'Rawst Berry', kind: 'status', price: 0, cures: ['brn'], desc: 'A bitter berry. Heals a burn.' },
  chestoberry: { name: 'Chesto Berry', kind: 'status', price: 0, cures: ['slp'], desc: 'A dry berry. Wakes a Pokémon up.' },
  aspearberry: { name: 'Aspear Berry', kind: 'status', price: 0, cures: ['frz'], desc: 'A sour berry. Thaws a frozen Pokémon.' },
};
export const RODS = ['superrod', 'goodrod', 'oldrod']; // (the best one in the bag is used)
// what bites: per rod, fresh water (lakes, marsh, rivers) or the sea (beach, reef)
export const FISH = {
  oldrod: {
    fresh: [
      { key: 'magikarpNM', min: 5, max: 10, w: 80 },
      { key: 'poliwag', min: 5, max: 10, w: 20 },
    ],
    sea: [
      { key: 'magikarpNM', min: 5, max: 10, w: 70 },
      { key: 'tentacool', min: 5, max: 10, w: 30 },
    ],
  },
  goodrod: {
    fresh: [
      { key: 'poliwag', min: 15, max: 22, w: 45 },
      { key: 'feebas', min: 15, max: 20, w: 25 },
      { key: 'barboach', min: 15, max: 22, w: 20 },
      { key: 'magikarpNM', min: 15, max: 20, w: 10 },
    ],
    sea: [
      { key: 'horsea', min: 15, max: 22, w: 35 },
      { key: 'krabby', min: 15, max: 22, w: 30 },
      { key: 'shellder', min: 15, max: 22, w: 25 },
      { key: 'tentacool', min: 15, max: 22, w: 10 },
    ],
  },
  superrod: {
    fresh: [
      { key: 'gyarados', min: 30, max: 40, w: 15 },
      { key: 'whiscash', min: 30, max: 40, w: 25 },
      { key: 'poliwhirl', min: 30, max: 40, w: 25 },
      { key: 'feebas', min: 25, max: 30, w: 20 },
      { key: 'poliwag', min: 28, max: 32, w: 15 },
    ],
    sea: [
      { key: 'seadra', min: 30, max: 40, w: 30 },
      { key: 'kingler', min: 30, max: 40, w: 25 },
      { key: 'tentacruelH', min: 30, max: 40, w: 35 },
      { key: 'gyarados', min: 30, max: 40, w: 10 },
    ],
  },
};
/** The water a map's biome fishes in, a key of FISH[rod]: 'sea' on beach and underwater maps, else 'fresh'. */
export const fishWater = (biome) => (['beach', 'underwater'].includes(biome) ? 'sea' : 'fresh');
// berry trees: map, tile, berry; picked once a day (2-3 berries)
export const BERRY_TREES = [
  ['route1', 18, 63, 'oranberry'],
  ['route1', 22, 14, 'pechaberry'],
  ['route2', 29, 4, 'cheriberry'],
  ['route2', 38, 9, 'oranberry'],
  ['route3', 11, 4, 'sitrusberry'],
  ['route3', 25, 12, 'chestoberry'],
  ['route4', 14, 3, 'pechaberry'],
  ['route4', 30, 37, 'oranberry'],
  ['route5', 13, 4, 'rawstberry'],
  ['route5', 31, 11, 'sitrusberry'],
  ['mossgrove', 27, 3, 'cheriberry'],
  ['mossgrove', 18, 18, 'sitrusberry'],
  ['route8', 22, 5, 'rawstberry'],
  ['route8', 27, 25, 'oranberry'],
  ['route9', 4, 3, 'chestoberry'],
  ['route9', 11, 34, 'sitrusberry'],
  ['route11', 9, 3, 'aspearberry'],
  ['route11', 32, 28, 'sitrusberry'],
].map(([map, x, y, berry]) => ({ map, x, y, berry }));
/** The day number (whole days since 1970, UTC) of a time in ms: a berry tree picked on an earlier day is ripe again. */
export const berryDay = (now = Date.now()) => Math.floor(now / 86400000);
// the Day-Care: one Pokémon stays and gains 1 XP for each step you walk; taking it back costs 100 plus 100 a level gained
export const DAYCARE = { map: 'route3', x: 33, y: 12, xpPerStep: 1, base: 100, perLevel: 100 };
// wild Pokémon you can see in these places (from the area's own grass list): walk into one to battle it
export const VISIBLE_WILD = { route3: 3, mossgrove: 4, route7: 3, route11: 3, route9: 3 };
// the people who hand out the rods and run the Day-Care (NPCS entries; ow.js treats `daycare` itself)
export const NPCS = {
  side_fisher_old: {
    name: 'Fisherman Ned',
    sprite: 'npc_pokefan_m',
    walk: 'still',
    lines: ['Nothing beats the quiet of fishing by the shore.', 'Here, take my spare rod! Face any water and fish.'],
    give: { item: 'oldrod' },
    after: ['Old Rods only hook the small ones. Keep at it!'],
  },
  side_fisher_good: {
    name: 'Fisherwoman Coral',
    sprite: 'npc_beauty',
    walk: 'still',
    lines: ['The harbour is full of Pokémon if you have the right rod.', "You have a fisher's look about you. This Good Rod is yours!"],
    give: { item: 'goodrod' },
    after: ['Horsea and Krabby love the harbour walls.'],
  },
  side_fisher_super: {
    name: 'Old Salt Marlow',
    sprite: 'npc_gentleman',
    walk: 'still',
    lines: ['Fifty years I have fished these waters.', 'Take my Super Rod. The big ones are waiting for you!'],
    give: { item: 'superrod' },
    after: ['Gyarados bite in the deep. Mind your fingers!'],
  },
  side_daycare: {
    name: 'Day-Care Lady',
    sprite: 'npc_lady',
    walk: 'still',
    daycare: true,
    lines: ['I run the Day-Care. I can raise a Pokémon for you while you travel.'],
  },
};
export const PLACE_NPCS = [
  { map: 'brackwater', id: 'side_fisher_old', x: 31, y: 36, face: 'down' },
  { map: 'saltreach', id: 'side_fisher_good', x: 25, y: 28, face: 'down' },
  { map: 'pearlcove', id: 'side_fisher_super', x: 42, y: 17.6, face: 'down' }, // (17.6: Pearlcove is spaced out 1.25x, and row 17 would land a row short of the jetty, row 18 a row onto it; this lands just above it, as before)
  { map: DAYCARE.map, id: 'side_daycare', x: DAYCARE.x, y: DAYCARE.y, face: 'down' },
];
// more hidden items (A on the spot finds them; a faint glint gives them away now and then)
export const HIDDEN = [
  ['route2', 26, 3, 'superpotion'],
  ['route3', 39, 2, 'greatball'],
  ['route3', 40, 25, 'superpotion'],
  ['route5', 30, 2, 'pearl'],
  ['route7', 9, 2, 'stardust'],
  ['route7', 57, 39, 'ultraball'],
  ['mossgrove', 42, 7, 'revive'],
  ['mossgrove', 3, 18, 'pearl'],
  ['echohollow', 10, 3, 'escaperope'],
  ['rustvein', 58, 5, 'greatball'],
  ['rustvein', 4, 34, 'rarecandy'],
  ['cinderhorn', 16, 5, 'firestone'],
  ['cinderhorn', 7, 32, 'fullheal'],
  ['victoryroad', 35, 37, 'maxrevive'],
  ['duneruins', 16, 2, 'stardust'],
  ['duneruins', 30, 24, 'nugget'],
].map(([map, x, y, item]) => ({ map, id: `side_${item}_${x}_${y}`, x, y, item, hidden: true }));
