// Mega Stones and Max Soup in the world (Sondre 2026-12-19: "scatter around mega stones throughout the region. Some pickups, some given
// by trainers. Could do the same with gmax. But they won't work until the mega bracelet and stuff is given to the player").
// Every stone sits where its Pokémon can already be caught, or later; the Frontier Exchange keeps only EXCHANGE_STONES (the eight
// highest-BST Megas that are not a starter's). The rest are found here (visible pickups, maps.js adds them to each map's items, in
// the built map's own tiles) or given (STONE_GIFTS: NPCS with give, and Ashby's gym reward). The server takes a stone or a Max Soup
// from a pickup only if it is one of these spots (server/adventure.mjs advPickup).
// The tiles were picked by a reachability pass over each built map (a nook far from the ways in), then checked in the page with the
// game's own blocked(): each can be reached, and none cuts off any other tile (tools/megapage.mjs).
export const MEGA_SPOTS = [
  { id: 'mega_route4_raichunitex', map: 'route4', x: 39, y: 59, item: 'raichunitex' },
  { id: 'mega_route4_swampertite', map: 'route4', x: 9, y: 16, item: 'swampertite' },
  { id: 'mega_sparkfield_raichunitey', map: 'sparkfield', x: 6, y: 23, item: 'raichunitey' },
  { id: 'mega_sparkfield_manectite', map: 'sparkfield', x: 31, y: 30, item: 'manectite' },
  { id: 'mega_mistral_alakazite', map: 'mistral', x: 4, y: 45, item: 'alakazite' },
  { id: 'mega_mirrormere_galladite', map: 'mirrormere', x: 1, y: 30, item: 'galladite' },
  { id: 'mega_mirrormere_delphoxite', map: 'mirrormere', x: 1, y: 16, item: 'delphoxite' },
  { id: 'mega_sourmire_gengarite', map: 'sourmire', x: 29, y: 6, item: 'gengarite' },
  { id: 'mega_sourmire_maxsoup', map: 'sourmire', x: 51, y: 12, item: 'maxsoup' },
  { id: 'mega_duskhollow_greninjite', map: 'duskhollow', x: 2, y: 1, item: 'greninjite' },
  { id: 'mega_glimmerglade_gardevoirite', map: 'glimmerglade', x: 6, y: 8, item: 'gardevoirite' },
  { id: 'mega_glimmerglade_venusaurite', map: 'glimmerglade', x: 19, y: 6, item: 'venusaurite' },
  { id: 'mega_glimmerglade_maxsoup', map: 'glimmerglade', x: 23, y: 15, item: 'maxsoup' },
  { id: 'mega_mossgrove_sceptilite', map: 'mossgrove', x: 39, y: 42, item: 'sceptilite' },
  { id: 'mega_mossgrove_maxsoup', map: 'mossgrove', x: 46, y: 41, item: 'maxsoup' },
  { id: 'mega_echohollow_crystal_mawilite', map: 'echohollow_crystal', x: 8, y: 2, item: 'mawilite' },
  { id: 'mega_route6_blastoisinite', map: 'route6', x: 62, y: 42, item: 'blastoisinite' },
  { id: 'mega_route6_sharpedonite', map: 'route6', x: 33, y: 39, item: 'sharpedonite' },
  { id: 'mega_route8_skarmorite', map: 'route8', x: 9, y: 50, item: 'skarmorite' },
  { id: 'mega_route8_charizarditex', map: 'route8', x: 13, y: 42, item: 'charizarditex' },
  { id: 'mega_cinderhorn_houndoominite', map: 'cinderhorn', x: 24, y: 7, item: 'houndoominite' },
  { id: 'mega_cinderhorn_charizarditey', map: 'cinderhorn', x: 45, y: 12, item: 'charizarditey' },
  { id: 'mega_wyrmscale_blazikenite', map: 'wyrmscale', x: 5, y: 30, item: 'blazikenite' },
  { id: 'mega_rustvein_excadrite', map: 'rustvein', x: 46, y: 11, item: 'excadrite' },
  { id: 'mega_route10_altarianite', map: 'route10', x: 37, y: 15, item: 'altarianite' },
  { id: 'mega_stormcrest_eelektrossite', map: 'stormcrest', x: 23, y: 18, item: 'eelektrossite' },
  { id: 'mega_hoarfrostcave_glalitite', map: 'hoarfrostcave', x: 9, y: 3, item: 'glalitite' },
  { id: 'mega_hoarfrostcave_maxsoup', map: 'hoarfrostcave', x: 36, y: 9, item: 'maxsoup' },
  { id: 'mega_breakstone_lucarionite', map: 'breakstone', x: 50, y: 30, item: 'lucarionite' },
  { id: 'mega_route9_maxsoup', map: 'route9', x: 3, y: 28, item: 'maxsoup' },
  { id: 'mega_victoryroad_maxsoup', map: 'victoryroad', x: 23, y: 20, item: 'maxsoup' },
];
export const EXCHANGE_STONES = [
  'dragoninite',
  'tyranitarite',
  'metagrossite',
  'garchompite',
  'floettite',
  'gyaradosite',
  'aggronite',
  'golisopite',
];
// who gives the rest (for the docs and the tests: the gifts themselves are NPCS[...].give and GYMS.emberfall.reward.gift)
export const STONE_GIFTS = {
  cameruptite: 'leader_ashby',
  steelixite: 'ironvale_foreman',
  froslassite: 'frostmere_elder',
  lopunnite: 'pearlcove_kid',
};
export const spotOf = (id) => MEGA_SPOTS.find((s) => s.id === id) || null;
