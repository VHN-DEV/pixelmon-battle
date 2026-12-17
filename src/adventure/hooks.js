// web/adventure/hooks.js: the area hooks (docs/adventure/HOOKS.md), the region's small events and secrets. Shared by the page
// (web/adventure/hookrun.js plays them) and the server (server/hooks.mjs checks them and hands out what they give).
// Here: the clock (time of day), the daily roll (weather, rotations), the hook spots on the maps, their special wild Pokémon,
// and the few items they add. Spots, people and finds use the maps' FINAL tiles (as the map objects and Asterra Maker do), never converted.

// ---- the clock (F1). Sondre chose 'fast' (2026-12-04): one game day every CLOCK.dayMin real minutes, the same for everyone.
// ('real', the player's own clock, is kept as an option.)
export const CLOCK = { mode: 'fast', dayMin: 120 };
const PHASES = [
  [5, 'dawn'],
  [7, 'day'],
  [18, 'dusk'],
  [20, 'night'],
]; // (from that hour on; before 5 it is night)
export function gameHour(now = Date.now(), tzMin = 0) {
  if (CLOCK.mode === 'real') {
    const d = new Date(now - tzMin * 60e3);
    return d.getUTCHours() + d.getUTCMinutes() / 60;
  } // (tzMin: Date#getTimezoneOffset() on the page)
  return (((now / 60e3) % CLOCK.dayMin) / CLOCK.dayMin) * 24;
}
export function phaseOf(hour) {
  let p = 'night';
  for (const [h, n] of PHASES) if (hour >= h) p = n;
  return p;
}
export const phaseAt = (now = Date.now(), tzMin = 0) => phaseOf(gameHour(now, tzMin));
export const isNight = (p) => p === 'night' || p === 'dusk';
// how dark an outdoor map is drawn (0 day .. 1 deep night), smooth through dawn and dusk
export function darkness(hour) {
  if (hour >= 7 && hour < 18) return 0;
  if (hour >= 18 && hour < 20) return ((hour - 18) / 2) * 0.66;
  if (hour >= 5 && hour < 7) return ((7 - hour) / 2) * 0.66;
  return 0.66;
}

// ---- the daily roll (F2): one seed a real day (as berry trees), the same on the page and the server
export const today = (now = Date.now()) => Math.floor(now / 86400000);
export function rnd(day, salt) {
  // a number in [0, 1) fixed by the day and a name
  let h = 2166136261 ^ day;
  for (const c of String(salt)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
export const pickDay = (day, salt, list) => list[Math.floor(rnd(day, salt) * list.length)];
// weather of the day for the areas that have one (an area not listed is always clear)
const WEATHER = {
  sparkfield: [['storm', 0.3]],
  route7: [['sandstorm', 0.35]],
  duneruins: [['sandstorm', 0.2]],
  mistral: [['fog', 0.5]],
  route9: [['wind', 0.4]],
  corriden: [['wind', 0.25]],
  frostmere: [['aurora', 0.3]],
  route11: [['aurora', 0.3]],
  cinderhorn: [['pulse', 0.3]],
  route4: [['rain', 1]],
};
export function weatherOf(area, day = today()) {
  let r = rnd(day, 'wx:' + area);
  for (const [w, p] of WEATHER[area] || []) {
    if (r < p) return w;
    r -= p;
  }
  return 'clear';
}
export const WINDS = ['north', 'east', 'south', 'west'];
export const windOf = (day = today()) => pickDay(day, 'wind', WINDS);

// ---- items the hooks add (merged into world.js ITEMS)
export const ITEMS = {
  bogcap: { name: 'Bog Cap', kind: 'misc', price: 0, desc: 'A spongy mushroom from Sourmire Bog. Smells of old socks.' },
  oddroot: { name: 'Odd Root', kind: 'misc', price: 0, desc: 'A twisted root that hums when you hold it to your ear.' },
  ironore: { name: 'Iron Ore', kind: 'misc', price: 0, desc: 'A lump of rusty ore. The old forge in Ironvale could make something of it.' },
  wrendrawing: {
    name: 'Old Drawing',
    kind: 'misc',
    price: 0,
    desc: "A crayon drawing from Wren's den: two kids and their Pokémon, side by side.",
  },
};

// ---- hook spots (things you face and press A on). run: the page's player (hookrun.js); the server checks by id.
export const SPOTS = [
  { id: 'well_thornwick', map: 'thornwick', x: 18, y: 31, w: 2, run: 'wishWell' }, // Thornwick B: the wishing well
  { id: 'cave_route2', map: 'route2', x: 45, y: 4, run: 'batCave' }, // Route 2 A: shout into the hollow at night
  { id: 'cauldron_sourmire', map: 'sourmire', x: 32, y: 14, run: 'bogBrew' }, // Sourmire A: the bog brew
];
export const spotById = (id) => SPOTS.find((s) => s.id === id);

// ---- special wild Pokémon the hooks start (F3). level [min, max]; repeat: 'once' (gone after a win or a catch) or 'daily'
export const EVENTS = {
  bats_route2: { keys: ['noibat', 'zubat'], level: [9, 12], repeat: 'daily', when: { night: true }, arena: 'stevencave', biome: 'cave' },
  well_thornwick: {
    keys: ['luvdisc', 'luvdisc', 'luvdisc', 'relicanth'],
    level: [26, 30],
    repeat: 'daily',
    arena: 'pyramidhall',
    biome: 'beach',
  },
};

// ---- the wishing well: a coin a day, a small gift; with a Water type along, sometimes a Pokémon jumps out
export const WELL = {
  price: 100,
  gifts: [
    ['oranberry', 3],
    ['potion', 2],
    ['stardust', 1],
    ['pearl', 1],
    ['superpotion', 1],
    ['nugget', 1],
  ],
  waterJump: 0.35,
};

// ---- the bog brew: the witch brews from three things found in the bog; what she makes changes by the day
export const BREW = {
  needs: { bogcap: 1, oddroot: 1, pechaberry: 1 },
  makes: [
    ['rarecandy', 1],
    ['moonstone', 1],
    ['duskstone', 1],
    ['shinystone', 1],
    ['rarecandy', 2],
  ],
};
export const brewOf = (day = today()) => pickDay(day, 'brew', BREW.makes);

// ---- people the hooks add (merged with world.js NPCS; placed by maps.js as side.js PLACE_NPCS). hook: talking runs that hook.
export const NPCS = {
  hook_bog_witch: {
    name: 'Morra',
    cls: 'Bog Witch',
    sprite: 'npc_psychic',
    walk: 'still',
    hook: 'bogBrew',
    lines: ['Heh. A visitor. The bog sends me so few.'],
  },
};
export const PLACE_NPCS = [{ map: 'sourmire', id: 'hook_bog_witch', x: 33, y: 14, face: 'left' }];
// things to find for the hooks (as side.js HIDDEN: a glint now and then, A on the spot)
export const HIDDEN = [
  ['sourmire', 6, 8, 'bogcap'],
  ['sourmire', 47, 23, 'bogcap'],
  ['sourmire', 7, 1, 'oddroot'],
  ['sourmire', 48, 30, 'oddroot'],
].map(([map, x, y, item]) => ({ map, id: `hook_${item}_${x}_${y}`, x, y, item, hidden: true, daily: true }));

// ---- the hooks' own sprites (web/adventure/kit/hooks/<name>.png, Asterra kit pipeline gen_hooks; slice approved by Sondre 2026-12-04).
// [w, h] in pixels, drawn bottom-centred on their tile. Glows and the lighthouse beam are drawn in code.
export const HOOK_SPRITES = {
  caravan_wagon: [64, 41],
  harness_pylon_off: [11, 62],
  harness_pylon_on: [11, 62],
  lantern_lit: [11, 32],
  lantern_unlit: [11, 32],
  lighthouse_lit: [32, 80],
  partner_stone_dark: [26, 44],
  partner_stone_lit: [26, 44],
  scarecrow: [30, 36],
  harness_machine_off: [28, 33],
  harness_machine_on: [28, 33],
  caravan_tent: [44, 42],
  campfire: [22, 24],
  storm_engine: [28, 41],
  storm_engine_on: [28, 41], // (batch B1, approved 2026-12-04)
  generator_on: [28, 24],
  steam_vent_active: [17, 46],
  forge_cold: [32, 40],
  forge_lit: [32, 40],
  moon_statue_dark: [15, 48],
  moon_statue_lit: [15, 48], // (batch B2, approved 2026-12-04)
  cloud_tanks_broken: [39, 36],
  cloud_tanks_fixed: [39, 36],
  raft: [48, 32],
  tide_pool_rocks: [44, 29],
  carved_tree: [42, 56],
  carved_tree_left: [42, 56],
  carved_tree_right: [42, 56],
  note_pad_blue: [20, 18],
  note_pad_red: [20, 18],
  note_pad_green: [20, 18],
  note_pad_yellow: [20, 18], // (cloud tanks + batch B3 part 1, approved 2026-12-04)
  toy_box: [29, 28],
  kite_stall: [39, 42],
  wind_sock: [24, 38],
  garden_gate: [60, 30],
  buoy: [21, 28],
  bottle: [26, 12],
  dig_spot: [18, 14],
}; // (B3 part 2, approved 2026-12-04)

// ======================================================================== the three region threads (HOOKS.md §1), all at once
// (Sondre 2026-12-04). Server-owned flags: thread:pylon:<route>, thread:stone:<route>, thread:caravan:*. Places are final tiles.

// ---- T1 Harness relay pylons: a wired-up Pokémon powers each one; beat or catch it and the pylon goes dark. Route 7's Lure
// Pylon (flag pylonOff) counts as one. All of them off opens the sealed vault at Highcrest Spire.
const WIRED = ['magnemite', 'electrike', 'elekid', 'klink', 'pichu', 'porygon']; // (Voltorb until it is in the game: HOOKS.md "Stand-ins")
export const PYLONS = {
  route2: { x: 19, y: 16, art: 'pylon', level: [7, 9] },
  route3: { x: 22, y: 14, art: 'machine', level: [11, 13] },
  route4: { x: 25, y: 23, art: 'pylon', level: [18, 20] },
  route5: { x: 22, y: 18, art: 'machine', level: [22, 24] },
  route8: { x: 26, y: 22, art: 'pylon', level: [35, 37] },
  route9: { x: 13, y: 19, art: 'machine', level: [43, 45] },
  route6: { x: 52, y: 22, art: 'pylon', level: [27, 29] },
  route10: { x: 33, y: 5, art: 'machine', level: [47, 49] },
  route11: { x: 7, y: 18, art: 'pylon', level: [51, 53] },
};
export const pylonOff = (flags, route) => (route === 'route7' ? !!flags?.pylonOff : !!flags?.['thread:pylon:' + route]);
export const PYLON_ROUTES = [...Object.keys(PYLONS), 'route7'];
export const pylonsOff = (flags) => PYLON_ROUTES.filter((r) => pylonOff(flags, r)).length;
export const VAULT = { map: 'stormcrest', gift: ['masterball', 1] };

// ---- T2 partner stones: an old carving of a person beside a Pokémon; touch it with a healthy Pokémon of its type along and
// it lights up and gives a gift. All lit, and the Champion beaten: a mythical Pokémon waits at Crown Spire.
export const STONES = {
  route1: { x: 11, y: 45, type: 'normal', gift: ['rarecandy', 1] },
  route2: { x: 36, y: 9, type: 'bug', gift: ['moonstone', 1] },
  route3: { x: 41, y: 4, type: 'grass', gift: ['leafstone', 1] },
  route4: { x: 18, y: 41, type: 'water', gift: ['waterstone', 1] },
  route5: { x: 41, y: 14, type: 'rock', gift: ['bigpearl', 1] },
  route7: { x: 41, y: 21, type: 'ground', gift: ['nugget', 1] },
  route8: { x: 13, y: 41, type: 'fire', gift: ['firestone', 1] },
  route9: { x: 25, y: 35, type: 'flying', gift: ['rarecandy', 2] },
  route11: { x: 9, y: 33, type: 'ice', gift: ['icestone', 1] },
  route6: { x: 16, y: 14, type: 'psychic', gift: ['dawnstone', 1] },
  route10: { x: 28, y: 14, type: 'dragon', gift: ['rarecandy', 3] },
};
export const stonesLit = (flags) => Object.keys(STONES).filter((r) => flags?.['thread:stone:' + r]).length;
export const MYTHIC = { map: 'crownspire', keys: ['articunoGRG'], champion: 'champion_calder' }; // (keys: the mythicals once they are in the game, HOOKS.md "Stand-ins")

// ---- T3 the travelling caravan: camps on one route a day (the same for everyone). A stall with the day's rare item, a rare
// Pokémon dozing by the fire, and a storyteller whose tale goes on with every day you visit. Seven visits: their secret camp.
export const CARAVAN = {
  camps: {
    route1: [2, 39],
    route2: [27, 11],
    route3: [60, 15],
    route4: [14, 6],
    route5: [60, 11],
    route7: [51, 25],
    route8: [24, 59],
    route9: [22, 24],
    route11: [22, 47],
    route6: [60, 42],
    route10: [69, 11],
  },
  stall: [
    ['rarecandy', 1, 2800],
    ['shinystone', 1, 3500],
    ['duskstone', 1, 3500],
    ['dawnstone', 1, 3500],
    ['ultraball', 5, 3000],
    ['maxrevive', 1, 3000],
    ['bigpearl', 1, 2000],
    ['moonstone', 1, 3000],
  ],
  rare: ['eevee', 'munchlax', 'riolu', 'dratini', 'beldum', 'gible', 'axew', 'larvesta', 'deino', 'goomy', 'jangmoo', 'bagon'],
  level: {
    route1: 6,
    route2: 9,
    route3: 13,
    route4: 20,
    route5: 24,
    route7: 32,
    route8: 37,
    route9: 46,
    route11: 54,
    route6: 28,
    route10: 49,
  }, // (the dozing Pokémon's level on each route)
  visitsForSecret: 7,
  secret: { map: 'glimmerglade', gift: ['eevee', 'riolu', 'dratini', 'gible'], level: 10 },
};
export const caravanRoute = (day = today()) => pickDay(day, 'caravan', Object.keys(CARAVAN.camps));
export const caravanStall = (day = today()) => pickDay(day, 'stall', CARAVAN.stall);
export const caravanRare = (day = today(), have = () => true) => {
  const l = CARAVAN.rare.filter(have);
  return l.length ? pickDay(day, 'rare', l) : null;
};
const TALE = [
  [
    'Sit, sit! Every night, a story. Tonight: how our caravan began.',
    'Long ago, a girl and her Ponyta pulled one little cart from town to town, trading songs for bread.',
  ],
  ['Ah, you found us again! Where was I...', "The girl's cart grew. A juggler joined, then a cook, then a man who could talk to Sneasel."],
  [
    "Back again? The fire's warm. Listen.",
    'One winter the passes froze. The troupe and their Pokémon huddled together for nine days, and nobody gave up.',
  ],
  [
    'You keep finding us! The road likes you.',
    "In spring, men in grey coats came, wanting to buy the troupe's Pokémon. The girl laughed and sent them away.",
  ],
  [
    'Pull up a log. This part is my favourite.',
    'The grey coats came back with machines. That night every Pokémon in the caravan sang, and the machines fell silent.',
  ],
  [
    'Six times! You might be one of us already.',
    'The girl grew old. Before the end, she hid a camp only true friends of the road could find.',
  ],
  [
    'Seven nights by our fire. That makes you family.',
    'The secret camp is in Glimmer Glade, where the crystal trees glow. Go there, and tell them the fire sent you.',
  ],
];
export const tale = (n) => TALE[Math.min(TALE.length, Math.max(1, n)) - 1];

// people the threads add (merged with world.js NPCS like the ones above)
Object.assign(NPCS, {
  hook_caravan_trader: {
    name: 'Pell',
    cls: 'Caravan Trader',
    sprite: 'npc_collector',
    walk: 'still',
    hook: 'caravanStall',
    lines: ['Wares from every road in Asterra!'],
  },
  hook_caravan_teller: {
    name: 'Old Brannoc',
    cls: 'Storyteller',
    sprite: 'npc_guitarist',
    walk: 'still',
    hook: 'caravanTale',
    lines: ['Every night, a story.'],
  },
  hook_caravan_secret: {
    name: 'Mira',
    cls: 'Caravan Leader',
    sprite: 'npc_clown',
    walk: 'still',
    hook: 'caravanSecret',
    lines: ['The fire sent you? Then welcome home.'],
  },
});
for (const [route, [x, y]] of Object.entries(CARAVAN.camps))
  PLACE_NPCS.push(
    { map: route, id: 'hook_caravan_trader', x: x + 4, y, face: 'down', caravan: true }, // (the stall: between the wagon and the tent)
    { map: route, id: 'hook_caravan_teller', x: x + 1, y: y + 2, face: 'right', caravan: true },
  );

// the threads' spots (A on them; the server checks each by id)
for (const [route, p] of Object.entries(PYLONS)) SPOTS.push({ id: 'pylon_' + route, map: route, x: p.x, y: p.y, run: 'pylon' });
for (const [route, p] of Object.entries(STONES))
  SPOTS.push({ id: 'stone_' + route, map: route, x: p.x, y: p.y, w: 2, run: 'partnerStone' });
for (const [route, [x, y]] of Object.entries(CARAVAN.camps))
  SPOTS.push({ id: 'fire_' + route, map: route, x: x + 4, y: y + 2, run: 'caravanFire', caravan: true });
// their special wild Pokémon
for (const [route, p] of Object.entries(PYLONS))
  EVENTS['pylon_' + route] = { keys: WIRED, level: p.level, repeat: 'once', sets: 'thread:pylon:' + route, arena: 'route30' };
EVENTS.vault_stormcrest = { keys: ['magnezoneD', 'porygon2', 'klinklang'], level: [58, 60], repeat: 'once', arena: 'spearpillar' };
EVENTS.mythic_crownspire = { keys: MYTHIC.keys, first: true, level: [60, 60], repeat: 'once', arena: 'spearpillar' }; // (first: the first of its keys the game has)
EVENTS.caravan_fire = { keys: CARAVAN.rare, level: [0, 0], repeat: 'daily', arena: 'route30', rare: true };

// ---- the hooks' things on the maps (drawn by ow.js each frame, solid where they stand): { x, y, w, img(flags) -> sprite name, here() }
export function propsFor(mapId) {
  const out = [],
    P = PYLONS[mapId],
    S = STONES[mapId],
    C = CARAVAN.camps[mapId];
  if (P)
    out.push({
      x: P.x,
      y: P.y,
      w: 1,
      img: (f) => `harness_${P.art}_${pylonOff(f, mapId) ? 'off' : 'on'}`,
      glow: (f) => (pylonOff(f, mapId) ? null : [0, P.art === 'pylon' ? -50 : -26, 14, '255,150,60']),
    });
  if (S)
    out.push({
      x: S.x,
      y: S.y,
      w: 2,
      img: (f) => (f?.['thread:stone:' + mapId] ? 'partner_stone_lit' : 'partner_stone_dark'),
      glow: (f) => (f?.['thread:stone:' + mapId] ? [0, -22, 22, '90,230,220'] : null),
    });
  if (C) {
    const here = () => caravanRoute() === mapId,
      [x, y] = C;
    out.push(
      { x, y, w: 4, img: () => 'caravan_wagon', here },
      { x: x + 5, y, w: 3, img: () => 'caravan_tent', here },
      { x: x + 4, y: y + 2, w: 1, img: () => 'campfire', here, glow: () => [0, -8, 26, '255,160,70'] },
    );
  }
  return out;
}
// the threads' ends: Highcrest's sealed vault (a Harness lock on the wall), Crown Spire's great partner stone, the secret camp
SPOTS.push(
  { id: 'vault_stormcrest', map: 'stormcrest', x: 16, y: 6, run: 'harnessVault' },
  { id: 'shrine_crownspire', map: 'crownspire', x: 14, y: 25, w: 2, run: 'mythicStone' },
  { id: 'fire_secret', map: 'glimmerglade', x: 15, y: 25, run: 'secretFire' },
);
PLACE_NPCS.push({ map: 'glimmerglade', id: 'hook_caravan_secret', x: 16, y: 24, face: 'left', showFlag: 'thread:caravan:secret' });
const ENDS = {
  stormcrest: [
    {
      x: 16,
      y: 6,
      w: 1,
      img: (f) => (f?.['thread:vault'] ? 'harness_machine_off' : 'harness_machine_on'),
      glow: (f) => (f?.['thread:vault'] ? null : [0, -22, 14, '255,150,60']),
    },
  ],
  crownspire: [
    {
      x: 14,
      y: 25,
      w: 2,
      img: (f) => (stonesLit(f) >= Object.keys(STONES).length ? 'partner_stone_lit' : 'partner_stone_dark'),
      glow: (f) => (stonesLit(f) >= Object.keys(STONES).length ? [0, -22, 26, '90,230,220'] : null),
    },
  ],
  glimmerglade: [
    { x: 11, y: 24, w: 3, img: () => 'caravan_tent', here: (f) => !!f?.['thread:caravan:secret'] },
    { x: 15, y: 25, w: 1, img: () => 'campfire', here: (f) => !!f?.['thread:caravan:secret'], glow: () => [0, -8, 26, '255,160,70'] },
  ],
};

// ======================================================================== per-area hooks with the approved sprites (HOOKS.md §2)
// Route 3 B: the scarecrow in the field walks at night (a Pokémon in disguise; once a night)
export const SCARECROW = { map: 'route3', x: 9, y: 19 };
// Fenmoor A: lantern night. Four lanterns round the pond; light them at night with a Fire type along. All four lit: the
// flames gather and a Ghost floats out (once a night). Lit lanterns are kept for the day in 'hook:lanterns' = '<day>:<bits>'.
export const LANTERNS = {
  map: 'fenmoor',
  at: [
    [20, 13],
    [35, 10],
    [19, 24],
    [12, 21],
  ],
};
export const lanternBits = (flags, day = today()) => {
  const v = String(flags?.['hook:lanterns'] || ''),
    [d, b] = v.split(':');
  return +d === day ? +b || 0 : 0;
};
export const lanternLit = (flags, i, day) => !!(lanternBits(flags, day) & (1 << i));
// Duskhollow B: the moon statue. At night, a Moon Stone set in its open hand lights it for good; the Pokémon that dance by it come out
export const MOON = { map: 'duskhollow', x: 32, y: 10, needs: 'moonstone' };
// Route 4 A: stop the rain. Team Harness's cloud tanks seed the clouds over Route 4; open the valve, beat what bursts out and
// the rain stops (for you) with a rainbow
export const TANKS = { map: 'route4', x: 18, y: 2 };
export const rainsOn = (map, flags) => map?.biome === 'rain' && !flags?.['hook:rainstop'];
SPOTS.push(
  { id: 'scarecrow_route3', map: SCARECROW.map, x: SCARECROW.x, y: SCARECROW.y, run: 'scarecrow' },
  ...LANTERNS.at.map(([x, y], i) => ({ id: 'lantern_fenmoor_' + i, map: LANTERNS.map, x, y, run: 'lantern' })),
  { id: 'moon_duskhollow', map: MOON.map, x: MOON.x, y: MOON.y, run: 'moonStatue' },
  { id: 'tanks_route4', map: TANKS.map, x: TANKS.x, y: TANKS.y, w: 2, run: 'cloudTanks' },
);
EVENTS.scarecrow_route3 = {
  keys: ['sudowoodo', 'nuzleaf', 'murkrow'],
  level: [12, 15],
  repeat: 'daily',
  when: { night: true },
  arena: 'route30',
};
EVENTS.lanterns_fenmoor = {
  keys: ['litwick', 'litwick', 'lampent'],
  level: [18, 21],
  repeat: 'daily',
  when: { night: true },
  arena: 'route30',
};
EVENTS.moon_duskhollow = {
  keys: ['clefairy', 'cleffa', 'flabebe'],
  level: [20, 23],
  repeat: 'once',
  when: { night: true },
  arena: 'route30',
};
EVENTS.tanks_route4 = { keys: ['castform', 'lotad', 'tympole'], level: [18, 20], repeat: 'once', sets: 'hook:rainstop', arena: 'route30' };
// Brackwater B: tide pools. At low tide (game hours 5-10, the morning) rocks by the beach stand clear of the water: once a
// day a find in the pools, and sometimes a rare Water Pokémon hiding in one
export const TIDE = {
  map: 'brackwater',
  x: 18,
  y: 45,
  w: 3,
  from: 5,
  to: 10,
  jump: 0.35,
  finds: [
    ['pearl', 1],
    ['oranberry', 2],
    ['stardust', 1],
    ['superpotion', 1],
    ['pearl', 2],
    ['bigpearl', 1],
  ],
};
export const lowTide = (hour) => hour >= TIDE.from && hour < TIDE.to;
// Echo Hollow B: Wren's old den in the Crystal Grotto (by "WREN WAS HERE"): a box of toys, a drawing, a memory
export const DEN = { map: 'echohollow_crystal', x: 7, y: 3, w: 2 };
// Corriden A: the wind of the day (windOf). The kite maker pays once a day for a Flying type that rides today's wind
export const KITE = {
  map: 'corriden',
  stall: [45, 17],
  sock: [51, 15],
  maker: [47, 17],
  pay: 600,
  types: { north: 'normal', east: 'fire', south: 'water', west: 'bug' },
}; // (the Flying type's other type: Pidgey and Starly ride the north wind, Fletchinder the east...)
SPOTS.push(
  { id: 'tide_brackwater', map: TIDE.map, x: TIDE.x, y: TIDE.y, w: TIDE.w, run: 'tidePool' },
  { id: 'den_echohollow', map: DEN.map, x: DEN.x, y: DEN.y, w: DEN.w, run: 'wrenDen' },
  { id: 'sock_corriden', map: KITE.map, x: KITE.sock[0], y: KITE.sock[1], run: 'windSock' },
);
EVENTS.tide_brackwater = {
  keys: ['staryu', 'chinchou', 'shellder', 'krabby', 'wimpod'],
  level: [5, 7],
  repeat: 'daily',
  arena: 'route30',
  biome: 'beach',
};
NPCS.hook_kite_maker = {
  name: 'Juniper',
  cls: 'Kite Maker',
  sprite: 'npc_artist',
  walk: 'still',
  hook: 'kiteMaker',
  lines: ['The wind decides everything here.'],
};
PLACE_NPCS.push({ map: KITE.map, id: 'hook_kite_maker', x: KITE.maker[0], y: KITE.maker[1], face: 'down' });
// Mossgrove A: the carved trees. Three trees with arrows cut in their bark, read in order (each points to the next), lead to a
// hidden clearing where a rare Pokémon waits (once). 'hook:carve' = how many read in order.
export const CARVED = {
  map: 'mossgrove',
  trees: [
    [16, 33, 'carved_tree_right'],
    [27, 31, 'carved_tree'],
    [29, 27, 'carved_tree_left'],
  ],
  clearing: [8, 22],
};
// Sparkfield A: restart the grid. Three dead generators, switched on in the right order (a note: "the cool one first, then the
// jar's, the giant's last"); a wrong one trips the breaker. All three: the lamps light and an Electric type bursts from a coil jar (once).
export const GRID = {
  map: 'sparkfield',
  gens: [
    [46, 6],
    [30, 9],
    [24, 8],
  ],
  order: [0, 1, 2],
};
// Ironvale A: the old forge. Someone sleeps in the cold forge (a Slugma); a Fire type lights it, and then it smiths Iron Ore
export const FORGE = {
  map: 'ironvale',
  x: 22,
  y: 6,
  w: 2,
  recipes: [
    { make: ['ultraball', 3], ore: 2 },
    { make: ['timerball', 3], ore: 2 },
    { make: ['thunderstone', 1], ore: 3 },
    { make: ['firestone', 1], ore: 3 },
  ],
};
SPOTS.push(
  ...CARVED.trees.map(([x, y], i) => ({ id: 'carve_mossgrove_' + i, map: CARVED.map, x, y, w: 3, run: 'carvedTree' })),
  { id: 'clearing_mossgrove', map: CARVED.map, x: CARVED.clearing[0], y: CARVED.clearing[1], run: 'clearing' },
  ...GRID.gens.map(([x, y], i) => ({ id: 'gen_sparkfield_' + i, map: GRID.map, x, y, w: 2, run: 'generator' })),
  { id: 'forge_ironvale', map: FORGE.map, x: FORGE.x, y: FORGE.y, w: FORGE.w, run: 'oldForge' },
);
EVENTS.clearing_mossgrove = { keys: ['stantler', 'zorua', 'pumpkaboo'], level: [16, 18], repeat: 'once', arena: 'route30', biome: 'woods' };
EVENTS.grid_sparkfield = { keys: ['tynamo', 'shinx', 'elekid', 'pichu'], level: [14, 17], repeat: 'once', arena: 'route30' };
EVENTS.forge_ironvale = { keys: ['numel', 'magby', 'litleo'], level: [36, 39], repeat: 'once', arena: 'route30' };
HIDDEN.push(
  ...[
    ['rustvein', 51, 4],
    ['rustvein', 27, 7],
    ['rustvein', 10, 16],
    ['rustvein', 23, 18],
    ['sparkfield', 15, 6],
    ['ironvale', 26, 8],
  ].map(([map, x, y]) => ({ map, id: `hook_ironore_${x}_${y}`, x, y, item: 'ironore', hidden: true, daily: true })),
);
// Route 8 A: steam vent jumps. Two vents set in the ground blast on a beat (STEAM.period ms, the last STEAM.blast ms of it);
// stand on one while it blasts and the steam throws you across the lava pool onto the ledge east of it (and back). On the ledge:
// a Rare Candy and a Full Restore (once) and a daily glint. Page only: the ledge's finds are ordinary map pickups.
export const STEAM = {
  map: 'route8',
  period: 5000,
  blast: 1400,
  rumble: 700,
  vents: [
    { x: 32, y: 63, to: [41, 62], face: 'right' },
    { x: 42, y: 63, to: [31, 64], face: 'left', off: 2500 },
  ],
};
const steamT = (v, now) => (now + (v.off || 0)) % STEAM.period;
export const ventBlasting = (v, now = Date.now()) => steamT(v, now) >= STEAM.period - STEAM.blast;
export const ventRumbling = (v, now = Date.now()) => {
  const t = steamT(v, now);
  return t >= STEAM.period - STEAM.blast - STEAM.rumble && t < STEAM.period - STEAM.blast;
};
export const steamVentAt = (map, x, y) => (map === STEAM.map ? STEAM.vents.find((v) => v.x === x && v.y === y) || null : null);
// map pieces the hooks add (pushed into the map's objects by maps.js, final tiles): the two jump vents
export const MAP_OBJECTS = { route8: STEAM.vents.map((v) => ({ kind: 'vent', x: v.x, y: v.y, w: 1, h: 1 })) };
HIDDEN.push(
  { map: 'route8', id: 'hook_r8ledge_rarecandy', x: 43, y: 61, item: 'rarecandy' },
  { map: 'route8', id: 'hook_r8ledge_fullrestore', x: 40, y: 63, item: 'fullrestore' },
  { map: 'route8', id: 'hook_stardust_43_60', x: 43, y: 60, item: 'stardust', hidden: true, daily: true },
);
// Glimmer Glade B: the mushroom ring. A ring of pale toadstools on the open ground north of the path (drawn in code by ow.js).
// Step into it at night and the glade turns to its mirror side for RING.ms: the same map, reflected and tinted, and its wild
// Pokémon are rare Fairies (more of them, RING.rate x the glade's rate). Once a night: 'hook:ring' = the day; the server keeps
// the mirror's end in 'hook:mirror' (ms) and checks it for every Fairy. caps: the toadstools, px from the ring tile's middle.
export const RING = {
  map: 'glimmerglade',
  x: 32,
  y: 19,
  ms: 60000,
  rate: 2,
  caps: [
    [0, -14],
    [-11, -10],
    [11, -10],
    [-17, 0],
    [17, 0],
    [-12, 11],
    [12, 11],
    [-4, 15],
    [5, 16],
  ],
};
export const mirrorOn = (flags, mapId, now = Date.now()) => mapId === RING.map && (+flags?.['hook:mirror'] || 0) > now;
SPOTS.push({ id: 'ring_glimmerglade', map: RING.map, x: RING.x, y: RING.y, run: 'mushroomRing', step: true }); // (step: stepping onto it runs it too)
EVENTS.ring_glimmerglade = {
  keys: ['impidimp', 'impidimp', 'tinkatink', 'tinkatink', 'mawile', 'comfey', 'mimikyu', 'sylveon'],
  level: [15, 18],
  repeat: 'daily',
  when: { night: true },
  arena: 'ilexshrine',
  biome: 'woods',
};
// Route 5 A: messages in bottles. Each day a bottle washes up somewhere on Route 5's shore; its note is a clue to something
// buried on a beach in Asterra. Read it and that day's dig spot shows; dig there (once a day) for the find. 'hook:bottle' = the
// day the bottle was read, 'hook:dig' = the day you dug.
export const BOTTLE = {
  map: 'route5',
  shore: [
    [5, 26],
    [35, 27],
    [66, 26],
  ],
  digs: [
    {
      map: 'route5',
      x: 14,
      y: 21,
      note: [
        '"I buried my best find on this very beach: Route 5, on the sand just west of the tall grass by the old pylon."',
        '-Tobin, beachcomber',
      ],
    },
    {
      map: 'brackwater',
      x: 52,
      y: 44,
      note: [
        '"My treasure sleeps on Brackwater\'s beach, east of the pier, where the sand runs toward the lighthouse."',
        '-a sailor who never came back for it',
      ],
    },
    {
      map: 'saltreach',
      x: 66,
      y: 42,
      note: ['"Saltreach\'s south shore, on the sand between the long pier and the lighthouse. Dig where it\'s quiet."', '-M.'],
    },
    {
      map: 'route6',
      x: 30,
      y: 41,
      note: [
        '"Out on Route 6 there is a little sand island, west of the deep dark water. I hid it there, where nobody walks."',
        '-a lonely Wingull keeper',
      ],
    },
    {
      map: 'pearlcove',
      x: 22,
      y: 44,
      note: [
        '"Pearl Cove\'s long south beach, toward its west end. X marks the spot... well, it would, if I\'d drawn one."',
        '-Captain Fen',
      ],
    },
  ],
  finds: [
    ['nugget', 1],
    ['bigpearl', 1],
    ['pearl', 3],
    ['stardust', 2],
    ['rarecandy', 1],
    ['waterstone', 1],
  ],
};
export const bottleAt = (day = today()) => Math.floor(rnd(day, 'bottle:shore') * BOTTLE.shore.length); // (which shore tile today's bottle lies on)
export const digOf = (day = today()) => Math.floor(rnd(day, 'bottle:dig') * BOTTLE.digs.length); // (which beach today's note points to)
SPOTS.push(
  ...BOTTLE.shore.map(([x, y], i) => ({
    id: 'bottle_route5_' + i,
    map: BOTTLE.map,
    x,
    y,
    run: 'bottle',
    when: (f) => bottleAt() === i && f?.['hook:bottle'] !== today(),
  })),
  ...BOTTLE.digs.map((d, i) => ({
    id: 'dig_' + i,
    map: d.map,
    x: d.x,
    y: d.y,
    run: 'digSpot',
    when: (f) => digOf() === i && f?.['hook:bottle'] === today() && f?.['hook:dig'] !== today(),
  })),
);
const night = () => isNight(phaseOf(ctx.hour ?? 12));
const AREA = {
  route3: [{ x: SCARECROW.x, y: SCARECROW.y, w: 1, img: () => 'scarecrow' }],
  fenmoor: LANTERNS.at.map(([x, y], i) => ({
    x,
    y,
    w: 1,
    img: (f) => (night() && lanternLit(f, i) ? 'lantern_lit' : 'lantern_unlit'),
    glow: (f) => (night() && lanternLit(f, i) ? [0, -24, 22, '255,190,90'] : null),
  })),
  duskhollow: [
    {
      x: MOON.x,
      y: MOON.y,
      w: 1,
      img: (f) => (f?.['hook:moon'] ? 'moon_statue_lit' : 'moon_statue_dark'),
      glow: (f) => (f?.['hook:moon'] && night() ? [0, -30, 26, '150,190,255'] : null),
    },
  ],
  route4: [{ x: TANKS.x, y: TANKS.y, w: 2, img: (f) => (f?.['hook:rainstop'] ? 'cloud_tanks_fixed' : 'cloud_tanks_broken') }],
  mossgrove: CARVED.trees.map(([x, y, img]) => ({ x, y, w: 3, img: () => img })),
  sparkfield: GRID.gens.map(([x, y], i) => ({
    x,
    y,
    w: 2,
    img: (f) => ((+f?.['hook:grid'] || 0) > GRID.order.indexOf(i) || f?.['hook:gridon'] ? 'generator_on' : 'generator_on#dim'),
    glow: (f) => ((+f?.['hook:grid'] || 0) > GRID.order.indexOf(i) || f?.['hook:gridon'] ? [0, -14, 16, '120,200,255'] : null),
  })),
  ironvale: [
    {
      x: FORGE.x,
      y: FORGE.y,
      w: FORGE.w,
      img: (f) => (f?.['hook:forge'] ? 'forge_lit' : 'forge_cold'),
      glow: (f) => (f?.['hook:forge'] ? [0, -14, 22, '255,140,50'] : null),
    },
  ],
  brackwater: [{ x: TIDE.x, y: TIDE.y, w: TIDE.w, img: () => 'tide_pool_rocks', here: () => lowTide(ctx.hour ?? 12) }],
  echohollow_crystal: [{ x: DEN.x, y: DEN.y, w: DEN.w, img: () => 'toy_box' }],
  corriden: [
    { x: KITE.stall[0], y: KITE.stall[1], w: 2, img: () => 'kite_stall' },
    { x: KITE.sock[0], y: KITE.sock[1], w: 1, img: () => 'wind_sock' },
  ],
  route8: STEAM.vents.map((v) => ({
    x: v.x,
    y: v.y,
    w: 1,
    pass: true,
    img: () => 'steam_vent_active',
    here: () => ventBlasting(v),
    glow: () => [0, -20, 18, '255,240,225'],
  })), // (pass: never solid, you stand on it)
};

AREA.route5 = BOTTLE.shore.map(([x, y], i) => ({
  x,
  y,
  w: 1,
  img: () => 'bottle',
  here: (f) => bottleAt() === i && f?.['hook:bottle'] !== today(),
}));
BOTTLE.digs.forEach((d, i) =>
  (AREA[d.map] ||= []).push({
    x: d.x,
    y: d.y,
    w: 1,
    img: () => 'dig_spot',
    here: (f) => digOf() === i && f?.['hook:bottle'] === today() && f?.['hook:dig'] !== today(),
  }),
);

const propsBase = propsFor;
export const propsOn = (mapId) => [...propsBase(mapId), ...(ENDS[mapId] || []), ...(AREA[mapId] || [])];
export const ctx = { flags: null, hour: null, sing: null, raise: 0, notes: [] }; // (sing, raise: the frog chorus's frog that croaks now and when its path rose, for ow.js to draw)   // (the page keeps the player's flags and the hour here, so a thing that comes and goes is solid only while it is there)
export const propHere = (p) => !p.here || p.here(ctx.flags);

// Sourmire B: the frog chorus. The old frog by the south-west pool croaks the day's tune (four calls); four frogs sit on lily
// pads round the pool, each with its own call. Press A on their pads in the tune's order (a wrong one and they all go quiet:
// start again) and a hidden path of pads rises across the water to the giant pad in the pool's middle, where the frogs'
// big one sits (once). 'hook:frog' = '<day>:<how many sung right>' (the tune changes daily); 'hook:frogpath': the path is up, for good.
// Places are final tiles: the pads in the water face land ('from', where you stand); the path is water made walkable.
export const FROGS = {
  map: 'sourmire',
  boss: [5, 24],
  len: 4,
  pads: [
    { x: 8, y: 24, from: [7, 24], call: 'ribbit', col: 'green' },
    { x: 10, y: 22, from: [9, 22], call: 'krok', col: 'orange' },
    { x: 13, y: 23, from: [14, 23], call: 'peep', col: 'blue' },
    { x: 3, y: 27, from: [2, 27], call: 'BRRUM', col: 'purple' },
  ],
  path: [
    [3, 28],
    [4, 28],
    [5, 28],
    [6, 28],
    [7, 28],
  ],
  king: [8, 28],
}; // (the giant pad: in open view, the islet further south sits under the edge trees)
export function frogSong(day = today()) {
  // the day's tune: pad indexes, never the same pad twice in a row
  const out = [];
  for (let i = 0; i < FROGS.len; i++) {
    let n = pickDay(day, 'frog' + i, [0, 1, 2, 3]);
    if (n === out[i - 1]) n = (n + 1) % 4;
    out.push(n);
  }
  return out;
}
export const frogSung = (flags, day = today()) => {
  const [d, n] = String(flags?.['hook:frog'] || '').split(':');
  return +d === day ? +n || 0 : 0;
};
export const frogWalk = (mapId, x, y, flags) =>
  mapId === FROGS.map && !!flags?.['hook:frogpath'] && FROGS.path.some(([a, b]) => a === x && b === y);
SPOTS.push(
  { id: 'frog_sourmire', map: FROGS.map, x: FROGS.boss[0], y: FROGS.boss[1], run: 'frogBoss' },
  ...FROGS.pads.map((p, i) => ({ id: 'lily_sourmire_' + i, map: FROGS.map, x: p.x, y: p.y, run: 'lilyPad' })),
  { id: 'king_sourmire', map: FROGS.map, x: FROGS.king[0], y: FROGS.king[1], run: 'frogKing' },
);
EVENTS.king_sourmire = { keys: ['politoed', 'toxicroak', 'seismitoad'], level: [23, 26], repeat: 'once', arena: 'route103', biome: 'rain' };
// drawn by ow.js in code (no sprite): the singing frogs on their pads, and the big one on its giant pad until it is met.
// code: ['frog', colour, size]; a prop is solid where it stands (the big frog: you face it to meet it)
AREA.sourmire = [
  ...FROGS.pads.map((p) => ({ x: p.x, y: p.y, w: 1, code: ['frog', p.col, 1], pad: true })),
  { x: FROGS.boss[0], y: FROGS.boss[1], w: 1, code: ['frog', 'green', 1.35], boss: true },
  { x: FROGS.king[0], y: FROGS.king[1], w: 1, code: ['frog', 'gold', 1.6], pad: true, here: (f) => !f?.['hookev:king_sourmire'] },
];

// Route 6 B: the buoy race (F6, the mini-game base: a clock and a count on the screen, a result at the end). Coach Marisol, on
// the middle island's west shore, starts you surfing at the gate; round the buoys in order (pass within a tile of each, the
// next one is ringed) and come back through the gate, between its two buoys. The clock counts the frames you could move in
// (the game moves a set distance a frame, so a faster screen is no faster), shown as seconds at 60 a second. Faster times win
// better prizes, each tier's once a day; the first gold ever adds a Water Stone. 'hook:buoy' = '<day>:<best tier today>',
// 'hook:buoybest' = your best time (frames), 'hook:buoygold' = the first gold given. Final tiles; the course is open sea ('q'),
// clear of the dive spots, the swimmers and the islands (tools/advareatest.mjs checks it).
export const BUOYS = {
  map: 'route6',
  marshal: [46, 25],
  start: [42, 25],
  gate: [
    [41, 23],
    [41, 27],
  ],
  buoys: [
    [40, 15],
    [62, 17],
    [66, 28],
    [52, 35],
    [38, 46],
    [22, 40],
    [22, 30],
  ],
  count: 150,
  limit: 75 * 60, // (the 3-2-1 countdown, and when the clock runs out: frames)
  tiers: [
    { name: 'Gold', frames: 30 * 60, prize: ['rarecandy', 1] },
    { name: 'Silver', frames: 38 * 60, prize: ['bigpearl', 1] },
    { name: 'Bronze', frames: 50 * 60, prize: ['pearl', 2] },
  ], // (a clean bot run: 24.8 s)
  firstGold: ['waterstone', 1],
};
export const buoyTier = (frames) => BUOYS.tiers.findIndex((t) => frames <= t.frames); // (-1: finished, but too slow for a prize)
export const buoyToday = (flags, day = today()) => {
  const [d, t] = String(flags?.['hook:buoy'] || '').split(':');
  return +d === day && t !== '' ? +t : 99;
};
// has the player reached the course's i-th mark: a buoy (within a tile of it), or last, the gate (the tiles between its buoys)
export function buoyReached(i, x, y) {
  const B = BUOYS;
  if (i < B.buoys.length) {
    const [bx, by] = B.buoys[i];
    return Math.max(Math.abs(x - bx), Math.abs(y - by)) <= 1;
  }
  const [[gx, g0], [, g1]] = B.gate;
  return i === B.buoys.length && x === gx && y > g0 && y < g1;
}
export const buoyMark = (i) => (i < BUOYS.buoys.length ? BUOYS.buoys[i] : [BUOYS.gate[0][0], (BUOYS.gate[0][1] + BUOYS.gate[1][1]) / 2]); // (where the i-th mark is, for the ring and the arrow)
// the fewest frames the course could take: straight lines from mark to mark, a tile short at each, at the surf speed
// (ow.js SURF, 1.5 px a frame, 16 px tiles). The server takes nothing faster than this.
export function buoyMinFrames() {
  let at = BUOYS.start,
    d = 0;
  for (let i = 0; i <= BUOYS.buoys.length; i++) {
    const m = buoyMark(i);
    d += Math.max(0, Math.hypot(m[0] - at[0], m[1] - at[1]) - 1);
    at = m;
  }
  return Math.floor((d * 16) / 1.5);
}
export const raceTime = (frames) => {
  const s = frames / 60;
  return `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`;
};
NPCS.hook_buoy_marshal = {
  name: 'Marisol',
  cls: 'Race Marshal',
  sprite: 'npc_ace_trainer_f',
  walk: 'still',
  hook: 'buoyMarshal',
  lines: ['Ahoy! Fancy a race round the buoys?'],
};
PLACE_NPCS.push({ map: BUOYS.map, id: 'hook_buoy_marshal', x: BUOYS.marshal[0], y: BUOYS.marshal[1], face: 'left' });
(AREA.route6 ||= []).push(...[...BUOYS.buoys, ...BUOYS.gate].map(([x, y]) => ({ x, y, w: 1, bob: true, img: () => 'buoy' }))); // (bob: they ride the swell, no shadow)

// Corriden B: follow the cat. A Meowth naps in the old town's lane. Talk to it and it pads off, looking back while you lag;
// keep within CAT.near tiles and it leads up the lanes, across the avenue, up the windmill hill's stairs to an ivy-covered door
// in the hill's north wall (the approved `garden_gate`), and slips under it: the door opens for good ('hook:cat'), onto the
// hidden walled garden (maps.js corriden_garden): a bench in the sun that rests your team, a gardener who teaches green moves,
// and the Meowth, asleep in the flowers. Lose it (CAT.lost tiles) and it goes back to its lane. Final tiles; path: corners of
// straight runs on open ground (tools/advareatest.mjs walks it).
export const CAT = {
  map: 'corriden',
  key: 'meowth',
  home: [11, 31],
  near: 3,
  lost: 10,
  sp: 1.15,
  path: [
    [13, 31],
    [13, 22],
    [10, 22],
    [10, 10],
    [12, 10],
    [12, 3],
    [13, 3],
  ],
  gate: { x: 12, y: 2, w: 4, door: [1, 2] },
  garden: 'corriden_garden',
  enter: [16, 14],
  out: [13, 3],
};
NPCS.hook_cat = { name: 'Meowth', cls: '', walk: 'still', hook: 'catFollow', lines: ['Meowth!'] };
NPCS.hook_garden_cat = {
  name: 'Meowth',
  cls: '',
  walk: 'still',
  lines: ['The Meowth is curled up asleep in the flowers.', 'It purrs when you scratch its ears.'],
};
NPCS.hook_gardener = {
  name: 'Fern',
  cls: 'Gardener',
  sprite: 'npc_parasol_lady',
  walk: 'still',
  tutor: { moves: ['cradily:Giga Drain', 'cradilyM8:Leech Seed', 'gourgeistM8:Synthesis', 'togekiss:Dazzling Gleam'], price: 1500 },
  lines: [
    "Oh! The cat brought you? Then you're welcome here.",
    "I grow moves as well as roses. For a little something, I'll teach your Pokémon one.",
  ],
};
PLACE_NPCS.push(
  { map: CAT.map, id: 'hook_cat', x: CAT.home[0], y: CAT.home[1], face: 'down', monKey: CAT.key, hideFlag: 'hook:cat' },
  { map: CAT.garden, id: 'hook_garden_cat', x: 22, y: 12, face: 'down', monKey: CAT.key },
  { map: CAT.garden, id: 'hook_gardener', x: 13, y: 9, face: 'right' },
);
SPOTS.push({ id: 'bench_garden', map: CAT.garden, x: 21, y: 8, w: 2, run: 'gardenBench' });
// the door: open ground in the map, solid but for its two door tiles, which are a warp that opens once the cat has led you there
(AREA.corriden ||= []).push({ x: CAT.gate.x, y: CAT.gate.y, w: CAT.gate.w, holes: CAT.gate.door, img: () => 'garden_gate' });
export const WARPS = {
  corriden: CAT.gate.door.map((i) => ({
    x: CAT.gate.x + i,
    y: CAT.gate.y,
    to: CAT.garden,
    tx: CAT.enter[0] + i - 1,
    ty: CAT.enter[1],
    face: 'up',
    flag: 'hook:cat',
    lines: ["An old wooden door, set in an ivy-covered wall. It won't budge.", 'A little gap at the bottom... just big enough for a cat.'],
  })),
};

// Thornwick A: the rotating bazaar stall (F2). Kesi, the curio trader by the bazaar's east stall, has one treasure a day (the
// same for everyone, one each a day): a stone the caravan doesn't carry, a bundle of balls, a sealed desert jar (what's inside
// is rolled when you open it) or a barter for things you found. No TMs: they are rewards and finds. 'hook:bazaar' = the day bought.
export const BAZAAR = {
  map: 'thornwick',
  stall: [18, 25],
  seller: [20, 25],
  offers: [
    { item: 'thunderstone', n: 1, price: 2500 },
    { item: 'icestone', n: 1, price: 2500 },
    { item: 'quickball', n: 5, price: 3500 },
    { item: 'timerball', n: 5, price: 3500 },
    { item: 'fullrestore', n: 2, price: 4500 },
    { item: 'duskball', n: 5, price: 3500 },
    {
      jar: [
        ['stardust', 2],
        ['pearl', 3],
        ['nugget', 1],
        ['bigpearl', 1],
        ['rarecandy', 1],
        ['shinystone', 1],
      ],
      price: 3000,
    },
    { trade: ['pearl', 3], item: 'bigpearl', n: 1 },
    { trade: ['stardust', 2], item: 'rarecandy', n: 1 },
  ],
};
export const bazaarOffer = (day = today()) => pickDay(day, 'bazaar', BAZAAR.offers);
NPCS.hook_bazaar = {
  name: 'Kesi',
  cls: 'Curio Trader',
  sprite: 'npc_socialite',
  walk: 'still',
  hook: 'bazaar',
  lines: ['Curios! One treasure a day!'],
};
PLACE_NPCS.push({ map: BAZAAR.map, id: 'hook_bazaar', x: BAZAAR.seller[0], y: BAZAAR.seller[1], face: 'left' });
SPOTS.push({ id: 'bazaar_thornwick', map: BAZAAR.map, x: BAZAAR.stall[0], y: BAZAAR.stall[1], w: 2, run: 'bazaar' }); // (the stall itself: A on it, the same as talking to Kesi)

// Mistral B: the bell tune (F7). Pull the bell tower's rope (A below the tower on the crag) and four of the town's wind chimes
// answer the great bell in the day's order (five notes, never the same chime twice running). Ring those chimes back in that
// order (A on a chime; a wrong one and the tune falls apart: start again). The whole tune, and the great bell rings on its own:
// the Wind Keeper leans out of his tower. The first tune ever: his gift; after that, a small gift once a day. The chimes
// already hang round town (the Chime Maker's: brass and copper in Chime Square, glass and silver on the terrace lips above).
// 'hook:bell' = '<day>:<how many rung right>', 'hook:bellgift' = the day of today's gift, 'hook:bellfirst' = the first tune played.
export const BELLS = {
  map: 'mistral',
  bell: { x: 49, y: 7, w: 3 },
  len: 5,
  chimes: [
    { x: 25, y: 31, from: [25, 32], face: 'up', name: 'brass', call: 'dong', pitch: 0.75, col: '#ffb02e' },
    { x: 40, y: 31, from: [40, 32], face: 'up', name: 'copper', call: 'dang', pitch: 1, col: '#ff7a3c' },
    { x: 26, y: 25, from: [26, 24], face: 'down', name: 'glass', call: 'ting', pitch: 1.26, col: '#6fe8ff' },
    { x: 43, y: 25, from: [43, 24], face: 'down', name: 'silver', call: 'tiing', pitch: 1.5, col: '#ffffff' },
  ], // (from: where you stand to ring it; the terrace chimes hang on the cliff's lip, rung from above)
  first: ['rarecandy', 3],
  daily: [
    ['stardust', 1],
    ['pearl', 2],
    ['ultraball', 3],
    ['rarecandy', 1],
    ['bigpearl', 1],
  ],
};
export function bellTune(day = today()) {
  const out = [];
  for (let i = 0; i < BELLS.len; i++) {
    let n = pickDay(day, 'bell' + i, [0, 1, 2, 3]);
    if (n === out[i - 1]) n = (n + 1) % 4;
    out.push(n);
  }
  return out;
}
export const bellRung = (flags, day = today()) => {
  const [d, n] = String(flags?.['hook:bell'] || '').split(':');
  return +d === day ? +n || 0 : 0;
};
SPOTS.push(
  { id: 'bell_mistral', map: BELLS.map, x: BELLS.bell.x, y: BELLS.bell.y, w: BELLS.bell.w, run: 'bellTower' },
  ...BELLS.chimes.map((c, i) => ({ id: 'chime_mistral_' + i, map: BELLS.map, x: c.x, y: c.y, run: 'windChime' })),
);

// Route 11 A: the ice slide (F7; code only: the route's frozen pond and the kit's ice crystals). A Nugget lies out on the pond, frozen
// into the ice among crystals. On ice you slide until something stops you (ow.js walk), so only the right slides reach it: in from
// the west shore, right (a crystal stops you), up (another), right: beside the ball. Every spot on the ice you can slide to can get
// back to the shore (tools/advareatest.mjs checks it, and that it takes three slides at least). The ball: a find, once.
export const ICE = {
  map: 'route11',
  prize: [20, 36],
  item: 'nugget',
  from: [13, 38],
  solution: ['right', 'up', 'right'],
  crystals: [
    [17, 40],
    [20, 35],
    [20, 38],
    [18, 38],
    [17, 35],
    [15, 36],
    [26, 39],
    [27, 38],
  ],
};
HIDDEN.push({ map: ICE.map, id: 'hook_iceslide_nugget', x: ICE.prize[0], y: ICE.prize[1], item: ICE.item, hidden: false });
MAP_OBJECTS[ICE.map] = [
  ...(MAP_OBJECTS[ICE.map] || []),
  ...ICE.crystals.map(([x, y]) => ({ kind: 'icecrystal', x, y, w: 1, h: 1, solid: true })),
];
