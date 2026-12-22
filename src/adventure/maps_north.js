// Adventure maps: the region's north and east (docs/adventure/REGION.md): Route 8 "Scorch Ridge", Mt. Cinderhorn, Emberfall,
// Rustvein Mine, Ironvale City, Route 9 "Gale Cliffs", Mistral Heights, Route 10 "Cloudway" (the sky route), Highcrest Spire,
// Route 11 "Hoarfrost Pass", Hoarfrost Cavern, Frostmere, Victory Road and the Crown Spire (the League). No imports: maps.js
// calls this with its helpers { build, center, mart, gym } and adds what it returns to MAPS. Tiles: docs/adventure/CONTRACT.md.
export default function northMaps({ build, center, mart, gym }) {
  // a small house inside: furniture, its people, the way out to (ex, ey) in town
  // (the blind judges, 2026-12-06: "room names promise places the art does not deliver": these rooms get their thing, roomart.js)
  const OWN_ROOMS = {
    emberfall_bath: [
      { kind: 'bath', x: 1, y: 5, w: 4, h: 2 },
      { kind: 'bucket', x: 6, y: 6, w: 1, h: 1 },
      { kind: 'stool', x: 7, y: 6, w: 1, h: 1 },
      { kind: 'bucket', x: 0, y: 7, w: 1, h: 1 },
      { kind: 'screen', x: 0, y: 2, w: 2, h: 1 },
      { kind: 'bench', x: 4, y: 2, w: 3, h: 1 },
      { kind: 'towels', x: 8, y: 2, w: 1, h: 1 },
    ], // (a hot spring, a changing screen, towels: no hearth, vase or house plant. Round 4)
    mistral_tower: [
      { kind: 'bell', x: 3, y: 4, w: 2, h: 1 },
      { kind: 'gears', x: 0, y: 2, w: 2, h: 1 },
      { kind: 'ladder', x: 8, y: 2, w: 1, h: 1 },
      { kind: 'crate', x: 0, y: 5, w: 1, h: 1 },
      { kind: 'crate', x: 0, y: 6, w: 1, h: 1 },
      { kind: 'ropecoil', x: 1, y: 6, w: 1, h: 1 },
      { kind: 'sacks', x: 6, y: 6, w: 2, h: 1 },
      { kind: 'ropecoil', x: 8, y: 6, w: 1, h: 1 },
    ], // (the bell's works, a ladder up, crates and rope: no bookcase, sofa or doily table. Round 4)
    frostmere_house1: [
      { kind: 'iceswan', x: 3, y: 4, w: 2, h: 1 },
      { kind: 'iceflake', x: 0, y: 6, w: 2, h: 1 },
      { kind: 'iceblock', x: 0, y: 2, w: 2, h: 1 },
      { kind: 'icework', x: 3, y: 2, w: 1, h: 1 },
      { kind: 'workbench', x: 5, y: 2, w: 2, h: 1 },
      { kind: 'crate', x: 8, y: 2, w: 1, h: 1 },
      { kind: 'bucket', x: 8, y: 6, w: 1, h: 1 },
    ], // (three different carvings and a block under the saw: no fridge or stove. Round 4)
    thornwick_house1: [
      { kind: 'deskdr', x: 2, y: 4, w: 2, h: 1 },
      { kind: 'cabinet', x: 0, y: 2, w: 1, h: 1 },
      { kind: 'cabinet', x: 1, y: 2, w: 1, h: 1 },
      { kind: 'shelf', x: 3, y: 2, w: 2, h: 1 },
      { kind: 'cot', x: 7, y: 2, w: 2, h: 2 },
      { kind: 'plant', x: 8, y: 6, w: 1, h: 1 },
      { kind: 'bench', x: 0, y: 6, w: 3, h: 1 },
    ],
  };
  // furnitureLayout shifts which of the five furnished rooms below a house gets: [(furnitureLayout + id length) % 5]
  const house = (id, town, ex, ey, npcs, name = 'House', furnitureLayout = 0) =>
    build({
      id,
      name,
      w: 9,
      h: 9,
      indoor: true,
      fill: '_',
      room: 'house',
      roomFloor: { emberfall_bath: 'tile', mistral_tower: 'stone', frostmere_house1: 'frost' }[id], // (room: Gemini's town house template)
      paint(rect) {
        rect('W', 0, 0, 9, 2);
        rect('D', 4, 8, 1, 1);
      },
      // (2026-12-06: furniture at the size of the people who live here, roomart.js; five rooms, each filled: a study, a bedroom, a hearth
      //  room, a kitchen, a sitting room. Row 2 is against the back wall; the middle of the floor stays open for whoever lives here.)
      objects: (
        OWN_ROOMS[id] ||
        [
          [
            { kind: 'shelf', x: 0, y: 2, w: 2, h: 1 },
            { kind: 'shelf', x: 2, y: 2, w: 2, h: 1 },
            { kind: 'table', x: 2, y: 4, w: 2, h: 1 },
            { kind: 'plant', x: 8, y: 2, w: 1, h: 1 },
            { kind: 'vase', x: 5, y: 2, w: 1, h: 1 },
            { kind: 'sofa', x: 0, y: 6, w: 2, h: 1 },
            { kind: 'rug', x: 5, y: 6, w: 2, h: 1, flat: true },
          ],
          [
            { kind: 'tv', x: 0, y: 2, w: 2, h: 1 },
            { kind: 'shelf', x: 3, y: 2, w: 2, h: 1 },
            { kind: 'bed', x: 7, y: 2, w: 2, h: 2 },
            { kind: 'rug', x: 2, y: 6, w: 2, h: 1, flat: true },
            { kind: 'sofa', x: 0, y: 4, w: 2, h: 1 },
            { kind: 'plant', x: 8, y: 6, w: 1, h: 1 },
            { kind: 'vase', x: 6, y: 2, w: 1, h: 1 },
          ],
          [
            { kind: 'shelf', x: 6, y: 2, w: 2, h: 1 },
            { kind: 'bench', x: 0, y: 5, w: 3, h: 1 },
            { kind: 'plant', x: 0, y: 2, w: 1, h: 1 },
            { kind: 'fireplace', x: 2, y: 2, w: 2, h: 1 },
            { kind: 'table', x: 6, y: 7, w: 2, h: 1 },
            { kind: 'vase', x: 8, y: 2, w: 1, h: 1 },
            { kind: 'rug', x: 3, y: 4, w: 2, h: 1, flat: true },
          ],
          [
            { kind: 'stove', x: 1, y: 2, w: 2, h: 1 },
            { kind: 'fridge', x: 0, y: 2, w: 1, h: 1 },
            { kind: 'dining', x: 4, y: 4, w: 2, h: 1 },
            { kind: 'plant', x: 8, y: 2, w: 1, h: 1 },
            { kind: 'shelf', x: 5, y: 2, w: 2, h: 1 },
            { kind: 'sofa', x: 0, y: 6, w: 2, h: 1 },
          ],
          [
            { kind: 'fireplace', x: 6, y: 2, w: 2, h: 1 },
            { kind: 'sofa', x: 1, y: 4, w: 2, h: 1 },
            { kind: 'rug', x: 4, y: 5, w: 2, h: 1, flat: true },
            { kind: 'vase', x: 0, y: 2, w: 1, h: 1 },
            { kind: 'shelf', x: 2, y: 2, w: 2, h: 1 },
            { kind: 'table', x: 1, y: 7, w: 2, h: 1 },
            { kind: 'plant', x: 8, y: 6, w: 1, h: 1 },
          ],
        ][(furnitureLayout + id.length) % 5]
      ).concat([{ kind: 'mat', x: 3, y: 8, w: 2, h: 1, flat: true }]),
      npcs,
      warps: [{ x: 4, y: 8, to: town, tx: ex, ty: ey, face: 'down' }],
    });
  // the marts' stock: SHOP_MID in Emberfall and Ironvale, SHOP_HIGH in Mistral and Frostmere, each with its town's own items added
  const SHOP_MID = [
    'greatball',
    'ultraball',
    'superpotion',
    'hyperpotion',
    'revive',
    'fullheal',
    'escaperope',
    'superrepel',
    'netball',
    'duskball',
    'sitrusberry',
  ];
  const SHOP_HIGH = [
    'ultraball',
    'hyperpotion',
    'maxpotion',
    'fullrestore',
    'revive',
    'fullheal',
    'maxrepel',
    'quickball',
    'timerball',
    'repeatball',
    'sitrusberry',
  ];
  // the maps built here, by id: returned to maps.js, which adds them to MAPS
  const maps = {};

  // ---------------------------------------------------------------- Route 8 "Scorch Ridge": the ash road climbing to Emberfall
  maps.route8 = build({
    scale: 1.25,
    id: 'route8',
    name: 'Route 8',
    w: 40,
    h: 60,
    area: 'route8',
    biome: 'volcano',
    weather: 'ash',
    arena: 'spearpillar',
    paint(rect, { blob, line }) {
      rect('x', 0, 0, 40, 60);
      blob('.', 20, 30, 15.5, 29.5, 4, 0.16);
      rect('.', 18, 56, 3.2, 4);
      rect('.', 18, 0, 4, 4); // the ridge: a ragged valley between rock walls (3.2: at scale 1.25 the south mouth stays 4 tiles, columns 23-26, onto Thornwick's 4-tile gate)
      blob('x', 6, 12, 3, 4, 1);
      blob('x', 33, 44, 3, 5, 2);
      blob('x', 31, 8, 3, 3, 3);
      line(
        'p',
        [
          [19, 60],
          [19, 52],
          [15, 46],
          [13, 38],
          [16, 31],
          [22, 27],
          [25, 19],
          [22, 12],
          [19, 6],
          [19, -1],
        ],
        2,
      );
      line(
        'p',
        [
          [17, 33],
          [24, 33],
          [30, 33],
          [33, 31],
        ],
        2,
      );
      blob('x', 33, 28, 3, 2.5, 5);
      rect('D', 34, 30, 1, 1);
      rect('p', 34, 31, 1, 1); // the side path up to Cinderhorn's lower mouth
      blob('a', 9, 50, 4.5, 3.5, 6);
      blob('a', 26, 40, 4, 3, 7);
      blob('a', 17, 17, 4, 3, 8);
      blob('a', 29, 21, 3, 3, 9);
      blob('a', 27, 5, 2.5, 2.5, 10);
      blob('a', 9, 28, 3, 2.5, 11);
      blob('x', 3.5, 17, 4, 2.6, 15); // (Gemini replica, blind rounds 1-3: the north-west ledge reaches further south, its cliff over the lava pool)
      blob('l', 9, 36, 3.5, 2.6, 12, 0.35);
      blob('l', 29, 50, 3, 3.5, 13, 0.35);
      blob('l', 9.5, 20.5, 2.2, 2.4, 14, 0.35); // (the pool at the foot of that cliff, as Gemini's)
      line(
        'l',
        [
          [9, 38],
          [11, 41],
          [10, 44],
        ],
        1.6,
      ); // (1.6: two tiles wide at scale 1.25, as Gemini's stream)
      rect('L', 13, 43, 6, 1);
      rect('S', 21, 56);
      rect('S', 21, 3);
    },
    objects: [
      { kind: 'spire', x: 6, y: 41, w: 1, h: 1 },
      { kind: 'spire', x: 8, y: 40, w: 1, h: 1 },
      { kind: 'spire', x: 30, y: 26, w: 1, h: 1 },
      { kind: 'spire', x: 10, y: 9, w: 1, h: 1 },
      { kind: 'spire', x: 28, y: 14, w: 1, h: 1 },
      { kind: 'spire', x: 24, y: 46, w: 1, h: 1 },
      { kind: 'spire', x: 11, y: 24, w: 1, h: 1 },
      { kind: 'vent', x: 16, y: 50, w: 1, h: 1 },
      { kind: 'vent', x: 23, y: 22, w: 1, h: 1 },
      { kind: 'vent', x: 12, y: 31, w: 1, h: 1 },
      { kind: 'vent', x: 30, y: 37, w: 1, h: 1 },
      { kind: 'vent', x: 25, y: 9, w: 1, h: 1 },
      { kind: 'bigdeadtree', x: 30, y: 55, w: 1, h: 1 },
      { kind: 'bigdeadtree', x: 13, y: 6, w: 1, h: 1 },
      { kind: 'bigdeadtree', x: 21, y: 37, w: 1, h: 1 },
      { kind: 'deadtree', x: 7, y: 47, w: 1, h: 1 },
      { kind: 'cavemouth', x: 34, y: 30, w: 1, h: 1 },
    ],
    npcs: [
      { id: 'route8_hiker_flint', x: 16, y: 49, face: 'right', trainer: true },
      { id: 'route8_kindler_blaise', x: 16, y: 40, face: 'left', trainer: true },
      { id: 'route8_beauty_sienna', x: 21, y: 24, face: 'down', trainer: true },
      { id: 'route8_ace_marisol', x: 22, y: 16, face: 'right', trainer: true },
      { id: 'route8_clown_pepper', x: 16, y: 8, face: 'right', trainer: true },
    ],
    items: [
      { id: 'firestone', x: 23, y: 23, item: 'firestone', hidden: true },
      { id: 'burnheal', x: 6, y: 52, item: 'burnheal' },
      { id: 'superrepel', x: 27, y: 6, item: 'superrepel' },
    ],
    signs: [
      { x: 21, y: 56, text: ['ROUTE 8 "SCORCH RIDGE"', 'North: Emberfall.  South: Thornwick.  Mind the hot rocks!'] },
      { x: 21, y: 3, text: ['EMBERFALL AHEAD', 'Hot springs, red lanterns, a fiery gym.'] },
    ],
    warps: [{ x: 34, y: 30, to: 'cinderhorn', tx: 5, ty: 41, face: 'up' }],
    south: { to: 'thornwick', dx: 9 },
    north: { to: 'emberfall', dx: 7 },
    west: { to: 'wyrmscale', dy: -12 },
    carve: [['.', 0, 21, 4, 2.8]], // (type homes; 2.8: at scale 1.25 four rows, as Wyrmscale's opening)
  });

  // ---------------------------------------------------------------- Mt. Cinderhorn: inside and up the volcano to the crater
  maps.cinderhorn = build({
    scale: 1.25,
    id: 'cinderhorn',
    name: 'Mt. Cinderhorn',
    w: 44,
    h: 44,
    area: 'cinderhorn',
    biome: 'volcano',
    rope: true,
    weather: 'ash',
    onEnter: 'calmCrater',
    arena: 'stevencave',
    paint(rect, { blob, line }) {
      rect('x', 0, 0, 44, 44);
      blob('v', 22, 23, 19.5, 19.5, 2, 0.14);
      rect('v', 4, 40, 3, 4);
      rect('v', 1, 24, 4, 3);
      line(
        'l',
        [
          [-1, 31],
          [8, 30],
          [16, 32],
          [26, 30],
          [34, 32],
          [45, 30],
        ],
        3,
      );
      line(
        'p',
        [
          [11, 27],
          [11, 35],
        ],
        3,
      );
      line(
        'p',
        [
          [33, 27],
          [33, 35],
        ],
        3,
      ); // a river of lava, two rock bridges
      line(
        'l',
        [
          [-1, 19],
          [10, 18],
          [20, 20],
          [30, 18],
          [45, 20],
        ],
        2,
      );
      line(
        'p',
        [
          [21, 16],
          [21, 23],
        ],
        3,
      );
      blob('x', 22, 9, 11, 6.5, 3, 0.12);
      blob('v', 22, 9, 9, 5, 3, 0.1);
      blob('l', 22, 8, 6, 3, 4, 0.3);
      rect('v', 21, 13, 3, 4); // the crater: its rim, its floor, the lava lake, the way in from the south
      blob('u', 9, 37, 5, 2.5, 5);
      blob('u', 30, 37, 5, 3, 6);
      blob('u', 9, 24, 5, 2.5, 7);
      blob('u', 34, 24, 4, 3, 8);
      blob('u', 8, 11, 2.5, 4, 9);
      rect('D', 5, 42, 1, 1);
      rect('v', 5, 41, 1, 1);
      rect('D', 2, 25, 1, 1);
      rect('v', 3, 25, 2, 1);
      rect('S', 4, 42);
      rect('S', 2, 24); // (the posts by the two ways out: signs below)
    },
    objects: [
      { kind: 'spire', x: 17, y: 38, w: 1, h: 1 },
      { kind: 'spire', x: 37, y: 12, w: 1, h: 1 },
      { kind: 'spire', x: 7, y: 15, w: 1, h: 1 },
      { kind: 'spire', x: 26, y: 26, w: 1, h: 1 },
      { kind: 'vent', x: 22, y: 26, w: 1, h: 1 },
      { kind: 'vent', x: 36, y: 38, w: 1, h: 1 },
      { kind: 'vent', x: 14, y: 12, w: 1, h: 1 },
      { kind: 'vent', x: 30, y: 13, w: 1, h: 1 },
      { kind: 'vent', x: 6, y: 34, w: 1, h: 1 },
      { kind: 'deadtree', x: 40, y: 27, w: 1, h: 1 },
      { kind: 'deadtree', x: 4, y: 21, w: 1, h: 1 },
    ],
    npcs: [
      { id: 'cinderhorn_hiker_rocco', x: 20, y: 36, face: 'left', trainer: true },
      { id: 'calm_grunt_c1', x: 33, y: 25, face: 'down', trainer: true },
      { id: 'calm_grunt_c2', x: 13, y: 24, face: 'up', trainer: true },
      { id: 'calm_hale_1', x: 22, y: 14, face: 'down', trainer: true },
      // REGION step 9: Rusk carts the crater's Fire types to the airship; the crates break open in the battle (POST_GYM3.md)
      {
        id: 'cinderhorn_crate_numel',
        x: 20,
        y: 12,
        face: 'down',
        walk: 'still',
        monKey: 'numel',
        caged: true,
        hideWhenBeaten: 'calm_hale_1',
        name: 'Numel',
        lines: ['A Numel dozes in a Team Harness crate. Its hump is barely warm.', 'A label reads: "HEAT. FOR THE ENGINE."'],
      },
      {
        id: 'cinderhorn_crate_torkoal',
        x: 24,
        y: 12,
        face: 'down',
        walk: 'still',
        monKey: 'torkoal',
        caged: true,
        hideWhenBeaten: 'calm_hale_1',
        name: 'Torkoal',
        lines: ['A Torkoal puffs sad little smoke rings through the bars.'],
      },
      {
        id: 'cinderhorn_free_numel',
        x: 19,
        y: 16,
        face: 'down',
        walk: 'wander',
        monKey: 'numel',
        showBeaten: 'calm_hale_1',
        name: 'Numel',
        lines: ['Numel: Nuuu-mel!', 'It rolls happily in the warm ash.'],
      },
      {
        id: 'cinderhorn_free_torkoal',
        x: 25,
        y: 16,
        face: 'down',
        walk: 'wander',
        monKey: 'torkoal',
        showBeaten: 'calm_hale_1',
        name: 'Torkoal',
        lines: ['Torkoal: Kooo!', 'It puffs one big, proud smoke ring.'],
      },
      {
        id: 'legend_ember',
        x: 22,
        y: 13,
        face: 'down',
        legend: { key: 'moltresRG' },
        showBeaten: 'champion_calder',
        hideFlag: 'legend:legend_ember',
        lines: ['Moltres! Its flames light the whole crater.', 'It spreads its wings and dives at you!'],
      },
    ],
    items: [
      { id: 'tm_rockslide', x: 34, y: 38, item: 'tm_rockslide' },
      { id: 'revive', x: 8, y: 10, item: 'revive' },
      { id: 'ultraball', x: 39, y: 23, item: 'ultraball', hidden: true },
    ],
    warps: [
      { x: 5, y: 42, to: 'route8', tx: 34, ty: 31, face: 'down' },
      { x: 2, y: 25, to: 'emberfall', tx: 49, ty: 9, face: 'down' },
    ],
    // stairs from Route 8's way in up onto the plateau: at scale 1.25 the rock between them closed, so the cave mouth only led
    // into a walled pocket and back, and nobody inside could get to it ("Cave entrance vanished", forum 2026-12-18..20)
    carve: [['=', 5, 39, 2, 1]],
    // the two ways out are worn stones in the floor, and players walked past them ("the grey rock, they teleport you"): a post at each
    signs: [
      { x: 4, y: 42, text: ['WAY OUT: ROUTE 8', 'Step on the worn stone to go back down to Scorch Ridge.'] },
      { x: 2, y: 24, text: ['WAY OUT: EMBERFALL', 'Step on the worn stone to go down to Emberfall.'] },
    ],
  });

  // ---------------------------------------------------------------- Emberfall: the hot-spring town at the volcano's foot (gym 5, Fire)
  // Rebuilt 2026-11-28 (Sondre: "bigger towns, more dynamic mapping"; heights as in the Gemini repaints): three terraces stepping up
  // toward the volcano, each behind a 3-row cliff band with stone stairs. Lower town (rows 32-41): the gate, the Center and Mart, the
  // lantern plaza with a footbath. The bath quarter (rows 21-28): the wooden bath house, the public pool the hot fall drops into, the
  // egg-boiling pool, the mine gate west. The spring terrace (rows 3-17): the Spring Keeper's pool (it heals) spilling over the lip,
  // the lookout under the lava seep (a ledge down), the cave east into Mt. Cinderhorn; above it the gym, set into a niche in the
  // rock face up its own stairs.
  maps.emberfall = build({
    scale: 1.25,
    id: 'emberfall',
    name: 'Emberfall',
    w: 54,
    h: 44,
    biome: 'volcano',
    arena: 'templesinnoh',
    fly: { x: 9, y: 39 },
    paint(rect, { blob }) {
      rect('x', 0, 0, 54, 3);
      rect('x', 0, 0, 2, 44);
      rect('x', 52, 0, 2, 44);
      rect('x', 0, 42, 54, 2); // the mountain behind, the town's rock rim
      rect('Q', 25, 40, 4, 4);
      rect('x', 0, 21, 4, 4);
      rect('Q', 0, 25, 2, 3); // the gates: south to Route 8 (x 25-28), west into Rustvein Mine (rows 25-27, cut under the rock)
      // the gym's niche in the rock face, its apron, the ledge's face and stairs down to the spring terrace
      rect('x', 17, 0, 20, 12);
      rect('.', 22, 3, 10, 7);
      rect('Q', 18, 10, 18, 2);
      rect('x', 17, 12, 20, 3);
      rect('=', 26, 12, 3, 3);
      // the spring terrace: the Spring Keeper's pool in a black stone surround, its overflow running to the lip
      rect('Q', 4, 7, 10, 9);
      rect('w', 5, 8, 8, 7);
      rect('w', 8, 15, 2, 3);
      blob('l', 40, 4, 2.8, 1.5, 7, 0.3);
      rect('f', 37, 6, 7, 1); // the lava seep under the mountain, a rail along it
      rect('L', 37, 14, 11, 1); // the lookout under the seep: hop down to the street (the way up is by the cave path)
      rect('x', 46, 3, 6, 6);
      rect('D', 49, 8, 1, 1);
      rect('Q', 48, 9, 2, 6); // the cave into Mt. Cinderhorn, its path down
      rect('Q', 14, 15, 37, 2);
      rect('Q', 21, 17, 3, 1);
      rect('Q', 48, 17, 3, 1); // the terrace street, to the two stairs
      // the terrace's face: stairs down west and east, the hot fall between
      rect('x', 2, 18, 50, 3);
      rect('=', 21, 18, 3, 3);
      rect('=', 48, 18, 3, 3);
      rect('F', 8, 18, 2, 3);
      // the bath quarter: the public pool under the fall, the egg pool, the street from the mine gate east
      rect('Q', 4, 21, 10, 5);
      rect('w', 5, 21, 8, 4);
      rect('Q', 26, 21, 6, 4);
      rect('w', 27, 22, 4, 2);
      rect('Q', 0, 26, 51, 2);
      rect('Q', 21, 21, 3, 5);
      rect('Q', 48, 21, 3, 5);
      rect('Q', 25, 28, 4, 1);
      // the bath quarter's face and the main stairs down
      rect('x', 2, 29, 50, 3);
      rect('=', 25, 29, 4, 3);
      // the lower town: the lantern plaza with a footbath, the street, the gate road
      rect('Q', 18, 32, 17, 6);
      rect('w', 31, 34, 3, 2);
      rect('Q', 3, 38, 48, 2);
      rect('S', 24, 40);
      rect('S', 24, 11);
      rect('S', 3, 28);
      rect('S', 47, 15);
      rect('S', 14, 8);
    },
    objects: [
      { kind: 'center', x: 6, y: 33, w: 6, h: 5, door: 3 },
      { kind: 'mart', x: 13, y: 34, w: 4, h: 4, door: 1 },
      { kind: 'gym', style: 'fire', x: 22, y: 3, w: 10, h: 7, door: 5 },
      { kind: 'bighouse', style: 'bathhouse', x: 14, y: 22, w: 7, h: 4, door: 3 }, // the old bath house
      { kind: 'house', style: 'duskcottage', x: 36, y: 22, w: 5, h: 4, door: 2, roof: 'orange' },
      { kind: 'house', style: 'duskcottage', x: 42, y: 22, w: 5, h: 4, door: 2, roof: 'red' },
      { kind: 'house', style: 'duskcottage', x: 37, y: 34, w: 5, h: 4, door: 2, roof: 'red' },
      { kind: 'house', style: 'duskcottage', x: 44, y: 34, w: 5, h: 4, door: 2, roof: 'orange' },
      { kind: 'house', style: 'duskcottage', x: 6, y: 3, w: 5, h: 4, door: 2, roof: 'red' }, // the Spring Keeper's lodge
      { kind: 'cavemouth', x: 49, y: 8, w: 1, h: 1 },
      { kind: 'minecart', x: 2, y: 28, w: 1, h: 1 },
      { kind: 'crates', x: 7, y: 28, w: 1, h: 1 },
      // red lanterns along the streets and stairs, and either side of the cave
      { kind: 'emberlantern', x: 24, y: 28, w: 1, h: 1 },
      { kind: 'emberlantern', x: 29, y: 28, w: 1, h: 1 },
      { kind: 'emberlantern', x: 18, y: 37, w: 1, h: 1 },
      { kind: 'emberlantern', x: 34, y: 37, w: 1, h: 1 },
      { kind: 'emberlantern', x: 24, y: 41, w: 1, h: 1 },
      { kind: 'emberlantern', x: 29, y: 41, w: 1, h: 1 },
      { kind: 'emberlantern', x: 20, y: 17, w: 1, h: 1 },
      { kind: 'emberlantern', x: 24, y: 17, w: 1, h: 1 },
      { kind: 'emberlantern', x: 25, y: 11, w: 1, h: 1 },
      { kind: 'emberlantern', x: 29, y: 11, w: 1, h: 1 },
      { kind: 'emberlantern', x: 47, y: 17, w: 1, h: 1 },
      { kind: 'emberlantern', x: 47, y: 9, w: 1, h: 1 },
      { kind: 'emberlantern', x: 50, y: 9, w: 1, h: 1 },
      { kind: 'emberlantern', x: 3, y: 8, w: 1, h: 1 },
      { kind: 'emberlantern', x: 3, y: 14, w: 1, h: 1 },
      { kind: 'emberlantern', x: 4, y: 36, w: 1, h: 1 },
      { kind: 'emberlantern', x: 2, y: 25, w: 1, h: 1 },
      { kind: 'flag', x: 19, y: 10, w: 1, h: 1 },
      { kind: 'flag', x: 34, y: 10, w: 1, h: 1 },
      // steam off the pools and the ground
      { kind: 'steam', x: 7, y: 10, flat: true },
      { kind: 'steam', x: 10, y: 13, flat: true },
      { kind: 'steam', x: 7, y: 23, flat: true },
      { kind: 'steam', x: 11, y: 22, flat: true },
      { kind: 'steam', x: 29, y: 23, flat: true },
      { kind: 'steam', x: 32, y: 35, flat: true },
      { kind: 'vent', x: 4, y: 7, w: 1, h: 1 },
      { kind: 'vent', x: 13, y: 13, w: 1, h: 1 },
      { kind: 'vent', x: 4, y: 24, w: 1, h: 1 },
      { kind: 'vent', x: 13, y: 21, w: 1, h: 1 },
      { kind: 'vent', x: 26, y: 24, w: 1, h: 1 },
      { kind: 'vent', x: 34, y: 34, w: 1, h: 1 },
      { kind: 'vent', x: 43, y: 7, w: 1, h: 1 },
      { kind: 'vent', x: 12, y: 40, w: 1, h: 1 },
      { kind: 'vent', x: 40, y: 28, w: 1, h: 1 },
      { kind: 'laundry', x: 32, y: 25, w: 3, h: 1 },
      { kind: 'stall', x: 24, y: 23, w: 2, h: 1 },
      { kind: 'deadtree', x: 4, y: 41, w: 1, h: 1 },
      { kind: 'deadtree', x: 49, y: 41, w: 1, h: 1 },
      { kind: 'deadtree', x: 15, y: 4, w: 1, h: 1 },
      { kind: 'deadtree', x: 10, y: 28, w: 1, h: 1 },
      { kind: 'spire', x: 44, y: 4, w: 1, h: 1 },
      { kind: 'spire', x: 38, y: 41, w: 1, h: 1 },
      { kind: 'spire', x: 16, y: 41, w: 1, h: 1 },
      { kind: 'spire', x: 46, y: 28, w: 1, h: 1 },
      { kind: 'spire', x: 51, y: 13, w: 1, h: 1 },
      { kind: 'parkbench', x: 15, y: 10, w: 2, h: 1 },
      { kind: 'stonelantern', x: 15, y: 7, w: 1, h: 1 },
      { kind: 'stonelantern', x: 15, y: 13, w: 1, h: 1 }, // the springs' bench and stone lanterns
      { kind: 'orerock', x: 38, y: 11, w: 2, h: 1 },
      { kind: 'parkbench', x: 42, y: 9, w: 2, h: 1 }, // the lookout under the seep
      { kind: 'parkbench', x: 15, y: 28, w: 2, h: 1 },
      { kind: 'parkbench', x: 34, y: 28, w: 2, h: 1 },
      { kind: 'orerock', x: 19, y: 28, w: 2, h: 1 },
      { kind: 'crates', x: 43, y: 28, w: 1, h: 1 }, // the walk along the bath quarter's lip
      { kind: 'orerock', x: 2, y: 33, w: 2, h: 1 },
      { kind: 'parkbench', x: 19, y: 40, w: 2, h: 1 },
      { kind: 'orerock', x: 33, y: 40, w: 2, h: 1 },
      { kind: 'parkbench', x: 43, y: 40, w: 2, h: 1 },
      { kind: 'stall', x: 43, y: 32, w: 2, h: 1 },
      { kind: 'crates', x: 50, y: 33, w: 1, h: 1 },
    ],
    npcs: [
      { id: 'emberfall_springs', x: 13, y: 11, face: 'left', walk: 'still' },
      { id: 'emberfall_egg_cook', x: 32, y: 23, face: 'left', walk: 'turn' },
      { id: 'emberfall_stone_girl', x: 40, y: 7, face: 'up', walk: 'turn' },
      { id: 'emberfall_elder', x: 45, y: 11, face: 'left', walk: 'still' },
      { id: 'rival_4', x: 27, y: 34, face: 'down', trainer: true, hideBeaten: true },
      {
        id: 'emberfall_lantern_maker',
        x: 21,
        y: 36,
        face: 'right',
        walk: 'turn',
        sprite: 'npc_artist',
        name: 'Lantern Maker',
        lines: [
          'Every red lantern in Emberfall is mine. Paper, ash glue and a little Fire-type spark.',
          "They glow all night without oil. Don't ask how. Trade secret.",
        ],
        says: [{ if: { beaten: 'leader_ashby' }, lines: ["You beat Ashby? I'm hanging a lantern for you on the gym stairs tonight!"] }],
      },
      {
        id: 'emberfall_bather',
        x: 6,
        y: 25,
        face: 'up',
        walk: 'still',
        sprite: 'npc_beauty',
        name: 'Bather',
        lines: [
          "The water falls from the Spring Keeper's pool up top. Hotter up there, softer down here.",
          'I come every day after work. My Torkoal comes for the steam.',
        ],
      },
      {
        id: 'emberfall_miner',
        x: 5,
        y: 28,
        face: 'left',
        walk: 'turn',
        sprite: 'npc_pokefan_m',
        name: 'Miner',
        lines: [
          'West is Rustvein Mine. The old rails run all the way under the hills to Ironvale.',
          'Bring a light. It gets dark in the deep drifts.',
        ],
        says: [
          {
            if: { badges: 5 },
            lines: [
              "Carts rolling in the mine at night again. Not ours. Not anyone's I know.",
              'If you go west, keep your eyes open in the back tunnel.',
            ],
          },
        ],
      },
    ],
    items: [
      { id: 'fullheal', x: 4, y: 14, item: 'fullheal', hidden: true },
      { id: 'hyperpotion', x: 2, y: 41, item: 'hyperpotion', hidden: true },
    ],
    warps: [
      { x: 9, y: 37, to: 'emberfall_center', tx: 6, ty: 8, face: 'up' },
      { x: 14, y: 37, to: 'emberfall_mart', tx: 5, ty: 7, face: 'up' },
      {
        x: 27,
        y: 9,
        to: 'emberfall_gym',
        tx: 25,
        ty: 25,
        face: 'up',
        beaten: 'rival_4',
        lines: ['Wren: Hey! Not so fast!', 'Wren: Ashby can wait. Come and find me by the south gate first.'],
      },
      { x: 17, y: 25, to: 'emberfall_bath', tx: 4, ty: 7, face: 'up' },
      { x: 38, y: 25, to: 'emberfall_house1', tx: 4, ty: 7, face: 'up' },
      { x: 39, y: 37, to: 'emberfall_house2', tx: 4, ty: 7, face: 'up' },
      { x: 49, y: 8, to: 'cinderhorn', tx: 3, ty: 25, face: 'right' },
    ],
    signs: [
      { x: 24, y: 40, text: ['EMBERFALL', 'Soak in the springs, warm your heart.'] },
      { x: 24, y: 11, text: ['EMBERFALL GYM', 'Leader: Ashby. "Feel the heat!"'] },
      { x: 3, y: 28, text: ['RUSTVEIN MINE', 'West. Old rails to Ironvale City. Bring a light.'] },
      { x: 47, y: 15, text: ['MT. CINDERHORN', 'Up the path, the cave climbs to the crater. Hot rocks, hot tempers.'] },
      { x: 14, y: 8, text: ["THE KEEPER'S SPRING", 'The first spring of Emberfall. Ask the Keeper for a soak: it heals all.'] },
      { x: 44, y: 25, text: ['The door is locked. Wet towels hang by the step.'] },
      { x: 46, y: 37, text: ['The door is locked. "Gone to the springs."'] },
      { x: 8, y: 6, text: ["The Spring Keeper's lodge. The door is shut; a bell hangs by it."] },
    ],
    south: { to: 'route8', dx: -7 },
    west: {
      to: 'rustvein',
      dy: -7,
      badges: 5,
      lines: ['A miner is blocking the tunnel road.', '"The old mine roads are open only to trainers with Emberfall\'s badge."'],
    },
  });
  Object.assign(maps, {
    emberfall_center: center('emberfall_center', 'emberfall', 9, 38, 'Emberfall Pokémon Center'),
    emberfall_mart: mart('emberfall_mart', 'emberfall', 14, 38, SHOP_MID.concat(['burnheal', 'firestone']), 'Emberfall Mart'),
    // vents in rows that puff on a beat (the beat is coming; for now they are walls of steam to wind between)
    // Emberfall Gym, a code replica of Gemini's Gym 5 screens (Sondre 2026-11-28: "I think for the gyms we should use the same gemini method
    // for creating the rooms and stuff"): Ashby's forge hall. Gemini's 33 x 18 screen spaced 1.5x as Gyms 1-4 and drawn straight onto the
    // 50 x 27 grid. An outer hall round a ring wall; inside it a walk round the forge pit, and in the middle Ashby's round platform with
    // the forge, ringed by a lava moat. The way spirals in: west up the outer hall (two rows of fire vents), up the stairs through the ring
    // wall, east along the north walk (a grid of vents), south down the east walk (a row of vents, the bridge over the lava channel), west
    // along the south walk and up the stairs over the moat. The west walk is a lava pit, the outer hall's east side walled off.
    // Tiles: 'x' the low brick walls, 'l' lava, '!' a fire vent (each row on its own beat), '=' stairs and bridges.
    emberfall_gym: build({
      id: 'emberfall_gym',
      name: 'Emberfall Gym',
      w: 50,
      h: 27,
      indoor: true,
      fill: 'W',
      floor: 'fire',
      paint: (rect) =>
        [
          'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW', // 0
          'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW', // 1
          'WWW___________________________________________WWWW', // 2
          'WW_____________________________________________WWW', // 3
          'W_________________xxxxxxxxxxxxxx________________WW', // 4
          'W______________xxxx!!!_________xxxx______________W', // 5
          'W___________xxx___!!!!_____________xxx___________W', // 6
          'W_________xx________xxxxxxxxxx________xx_________W', // 7
          'W________==_______xxllllllllllxx_______xx________W', // 8
          'W_______==_______xllllllllllllllx_______xx_______W', // 9
          'W______xx_______xllll________llllx!!!!!!!xx______W', // 10
          'W______xllllllllxlll__________lllx________x______W', // 11
          'W_____xxllllllllxlll__________lllx________xx_____W', // 12
          'W!!!!!xlllllllllxlll__________lllx_________x_____W', // 13
          'W_____xxllllllllxlll__________lllxllll==llxx_____W', // 14
          'W______xllllllllxllll________llllxllll==llx______W', // 15
          'W______xxllllllllxllllll===lllllx________xx______W', // 16
          'W_______xxlllllll_xxllll===lllxx________xx_______W', // 17
          'W!!!!!!!!xxllllll___xxxx===xxx_________xx________W', // 18
          'W_________xxlllll_____________________xx_________W', // 19
          'W___________xxxll__________________xxx___________W', // 20
          'W______________xxxx____________xxxx______________W', // 21
          'W_________________xxxxxxxxxxxxxx________________WW', // 22
          'WW___________________________xx________________WWW', // 23
          'WWW__________________________xx_______________WWWW', // 24
          'WWWWWWWWWWWWWWWWWWWWWWW_____WWWWWWWWWWWWWWWWWWWWWW', // 25
          'WWWWWWWWWWWWWWWWWWWWWWWWWDWWWWWWWWWWWWWWWWWWWWWWWW', // 26
        ].forEach((row, y) =>
          [...row].forEach((tile, x) => {
            if (tile !== 'W') rect(tile, x, y);
          }),
        ),
      ring: [25, 13.5, 18.1, 9.1],
      pit: [25, 13, 9, 5.9], // (the ring wall and the forge pit's wall as true ellipses, in tiles, for the painter)
      // stages (POST_GYM3.md section 4): a burn sends you to the start of the stretch you are on; the guide's hint by the furthest reached
      stages: [
        { x: 0, y: 0, w: 9, h: 23, start: [4, 21] },
        { x: 9, y: 2, w: 24, h: 8, start: [10, 8] },
        { x: 33, y: 8, w: 8, h: 11, start: [37, 8] },
        { x: 17, y: 16, w: 22, h: 6, start: [33, 19] },
      ], // (each inside its own stretch: the west hall, the north walk (and the hall behind it), the east walk, the south walk)
      objects: [
        { kind: 'forge', x: 24, y: 10, w: 2, h: 1 },
        { kind: 'anvil', x: 21, y: 12, w: 1, h: 1 },
        { kind: 'orerock', x: 28, y: 12, w: 1, h: 1 },
        { kind: 'statue', x: 22, y: 24, w: 1, h: 1 },
        { kind: 'statue', x: 28, y: 24, w: 1, h: 1 },
        { kind: 'mat', x: 24, y: 25, w: 3, h: 1, flat: true },
        { kind: 'crates', x: 46, y: 5, w: 1, h: 1 },
        { kind: 'minecart', x: 45, y: 20, w: 1, h: 1 },
        { kind: 'crates', x: 2, y: 4, w: 1, h: 1 },
        { kind: 'orerock', x: 1, y: 9, w: 1, h: 1 },
        { kind: 'orerock', x: 48, y: 11, w: 1, h: 1 },
        { kind: 'orerock', x: 47, y: 16, w: 1, h: 1 },
        { kind: 'orerock', x: 12, y: 2, w: 1, h: 1 },
        { kind: 'crates', x: 38, y: 2, w: 1, h: 1 },
      ], // (coal heaps and crates along the hall's walls, as Gemini's)
      signs: [
        { x: 22, y: 24, text: ['A statue of the Pokémon League.', 'Challengers who beat this gym get their names written here.'] },
        { x: 28, y: 24, text: ['A statue of the Pokémon League.', 'Challengers who beat this gym get their names written here.'] },
      ],
      warps: [{ x: 25, y: 26, to: 'emberfall', tx: 27, ty: 10, face: 'down' }],
      npcs: [
        {
          id: 'emberfall_gym_guide',
          x: 26,
          y: 23,
          face: 'left',
          walk: 'still',
          name: 'Gym Guide',
          sprite: 'npc_pokefan_m',
          lines: ['Hey, challenger! Ashby waits at the forge, in the middle of the hall. You get there the long way round.'],
          stageLines: [
            [
              'Hey, challenger! Ashby waits at the forge, in the middle. You get there the long way round: west, up the stairs, then all the way round the ring.',
              "Fire vents everywhere, each row on its own beat. Cross while it's dark. Get burned and you're back at the start of that stretch.",
            ],
            [
              'You made it up the stairs! The north walk has a whole grid of vents.',
              "Each row of the grid flares on its own beat. Pick the row that's dark and go.",
            ],
            [
              'The east walk now: one long row of vents, then the bridge over the lava.',
              'Wait for the row to go dark. The bridge is safe.',
            ],
            ['Almost there! The stairs over the moat lead up to Ashby. Go get that badge!'],
          ],
        }, // (the gym's guide by the door: POST_GYM3.md step 10)
        { id: 'emberfall_gym_cole', x: 3, y: 15, face: 'right', trainer: true },
        { id: 'emberfall_gym_saffi', x: 27, y: 5, face: 'left', trainer: true },
        { id: 'emberfall_gym_brann', x: 38, y: 17, face: 'up', trainer: true },
        { id: 'leader_ashby', x: 25, y: 12, face: 'down', trainer: true },
      ],
    }),
    emberfall_bath: house(
      'emberfall_bath',
      'emberfall',
      17,
      26,
      [
        {
          id: 'emberfall_bath_keeper',
          x: 5,
          y: 4,
          face: 'left',
          walk: 'still',
          sprite: 'npc_maid',
          name: 'Bath Keeper',
          lines: [
            'Welcome to the old bath house! The water comes straight from the mountain.',
            'Some say Fire Pokémon are born in the springs. I say they just like warm feet.',
          ],
        },
      ],
      'Bath House',
      3,
    ), // (3: the hearth and the bench, not a bedroom; the blind visual review, 2026-12-06)
    emberfall_house1: house(
      'emberfall_house1',
      'emberfall',
      38,
      26,
      [{ id: 'emberfall_tutor', x: 4, y: 4, face: 'down', walk: 'still' }],
      'House',
      0,
    ),
    emberfall_house2: house(
      'emberfall_house2',
      'emberfall',
      39,
      38,
      [
        {
          id: 'emberfall_house_kid',
          x: 5,
          y: 5,
          face: 'right',
          walk: 'wander',
          sprite: 'npc_school_kid_f',
          lines: ["When the mountain rumbles, Mom says it's just snoring.", 'Mountains snore. Did you know that?'],
        },
      ],
      'House',
      1,
    ),
  });

  // ---------------------------------------------------------------- Rustvein Mine: a long old mine between Emberfall and Ironvale
  maps.rustvein = build({
    id: 'rustvein',
    name: 'Rustvein Mine',
    w: 60,
    h: 40,
    area: 'rustvein',
    biome: 'cave',
    arena: 'stevencave',
    dark: true, // (dark: the Glow Lantern, REGION)
    paint(rect, { blob, line }) {
      rect('C', 0, 0, 60, 40);
      line(
        'c',
        [
          [-1, 19],
          [8, 19],
          [14, 17],
          [22, 19],
          [30, 20],
          [38, 18],
          [46, 19],
          [54, 19],
          [60, 19],
        ],
        3,
      ); // the main drift, east to west
      line(
        'c',
        [
          [9, 18],
          [9, 12],
          [11, 7],
          [18, 6],
          [26, 8],
        ],
        3,
      );
      line(
        'c',
        [
          [27, 8],
          [27, 16],
          [26, 24],
          [28, 31],
          [36, 31],
          [46, 31],
        ],
        3,
      );
      line(
        'c',
        [
          [46, 31],
          [46, 24],
          [46, 19],
        ],
        3,
      );
      blob('c', 18, 27, 6, 4, 1);
      blob('c', 38, 12, 7, 4, 2);
      blob('c', 54, 8, 4.5, 5, 3);
      blob('c', 6, 30, 4, 5, 4);
      line(
        'c',
        [
          [18, 21],
          [18, 24],
        ],
        3,
      );
      line(
        'c',
        [
          [31, 13],
          [33, 12],
        ],
        2,
      );
      line(
        'c',
        [
          [48, 12],
          [51, 10],
        ],
        2,
      );
      line(
        'c',
        [
          [6, 21],
          [6, 26],
        ],
        2,
      );
      blob('u', 18, 27, 4, 2.5, 5);
      blob('u', 38, 12, 4.5, 2, 6);
      blob('u', 33, 31, 4, 1.2, 7);
      blob('u', 6, 31, 2.5, 3, 8);
      blob('u', 54, 8, 2.5, 3, 9);
      blob('u', 9, 11, 1.2, 3, 10);
      line(
        'p',
        [
          [0, 20],
          [14, 18],
          [30, 21],
          [46, 20],
          [60, 20],
        ],
        1,
      );
      line(
        'p',
        [
          [27, 9],
          [27, 30],
        ],
        1,
      ); // the old rails
      blob('w', 40, 33, 2.5, 1.2, 11, 0.3);
      rect('R', 49, 11, 1, 1);
    },
    objects: [
      { kind: 'stalagmite', x: 22, y: 29, w: 1, h: 1 },
      { kind: 'stalagmite', x: 44, y: 14, w: 1, h: 1 },
      { kind: 'stalagmite', x: 11, y: 15, w: 1, h: 1 },
      { kind: 'stalagmite', x: 41, y: 30, w: 1, h: 1 },
      { kind: 'stalagmite', x: 15, y: 25, w: 1, h: 1 },
      { kind: 'stalagmite', x: 57, y: 11, w: 1, h: 1 },
      { kind: 'crystal', x: 35, y: 10, w: 1, h: 1 },
      { kind: 'crystal', x: 4, y: 33, w: 1, h: 1 },
      { kind: 'lantern', x: 20, y: 18, w: 1, h: 1 },
      { kind: 'lantern', x: 40, y: 18, w: 1, h: 1 },
    ],
    npcs: [
      { id: 'rustvein_worker_jax', x: 16, y: 18, face: 'down', trainer: true },
      { id: 'rustvein_worker_bel', x: 37, y: 18, face: 'down', trainer: true },
      { id: 'rustvein_hiker_sal', x: 26, y: 14, face: 'right', trainer: true },
      { id: 'rustvein_ace_nia', x: 36, y: 32, face: 'up', trainer: true },
    ],
    items: [
      { id: 'tm_thunderbolt', x: 20, y: 28, item: 'tm_thunderbolt' },
      { id: 'nugget', x: 42, y: 12, item: 'nugget' },
      { id: 'maxrepel', x: 55, y: 7, item: 'maxrepel', hidden: true },
    ],
    east: { to: 'emberfall', dy: 7 },
    west: { to: 'ironvale', dy: 8 },
  });

  // ---------------------------------------------------------------- Ironvale City: a forge city in a canyon (gym 6, Steel)
  // Rebuilt 2026-11-28 (Sondre: "bigger towns, more dynamic mapping"; heights as in the Gemini repaints): a gorge splits the town,
  // the canal at its foot, the north wall's rock face 3 rows tall, three iron bridges across it. North of the gorge, Foundry
  // Heights: the old foundry where Team Harness built the Engine (its yard, smokestacks), the road north to Route 9, and the gym, a
  // steel works on its own raised deck behind a 3-row wall, up its own stairs. South of the gorge, Hammer Row: the Center and Mart,
  // the forge plaza with the smithy, the rail tunnel east into Rustvein Mine. Below Hammer Row's wall (two stairs down), the lower
  // ward: workers' houses, the rail yard and the south gate to Breakstone Quarry.
  maps.ironvale = build({
    scale: 1.25,
    id: 'ironvale',
    name: 'Ironvale City',
    w: 54,
    h: 46,
    arena: 'silph51',
    fly: { x: 7, y: 31 },
    paint(rect) {
      rect('x', 0, 0, 54, 3);
      rect('x', 0, 0, 2, 46);
      rect('x', 52, 0, 2, 46);
      rect('x', 0, 43, 54, 3); // the canyon's rock rim
      rect('Q', 25, 0, 4, 16);
      rect('Q', 20, 41, 6, 5); // the gates: north to Route 9 (x 25-28), south to Breakstone (x 20-25)
      // the gym deck: a raised platform north-east behind a 3-row wall, its stairs down to Foundry Row
      rect('x', 32, 3, 2, 11);
      rect('x', 32, 11, 20, 3);
      rect('Q', 36, 10, 13, 1);
      rect('=', 41, 11, 3, 3);
      // Foundry Heights: the old foundry's yard raised behind its own wall, stairs down from its door; the street along the gorge's lip,
      // a rail along the lip
      rect('x', 23, 3, 2, 11);
      rect('x', 2, 11, 23, 3);
      rect('Q', 3, 10, 20, 1);
      rect('=', 10, 11, 3, 3);
      rect('Q', 3, 14, 48, 2);
      rect('f', 2, 16, 50, 1);
      // the gorge: its north wall, the canal at its foot, three iron bridges across (west, the avenue, east)
      rect('x', 0, 17, 54, 3);
      rect('w', 0, 20, 54, 3);
      for (const [bridgeX, bridgeWidth] of [
        [9, 3],
        [25, 4],
        [40, 3],
      ]) {
        rect('B', bridgeX, 17, bridgeWidth, 6);
        rect('Q', bridgeX, 16, bridgeWidth, 1);
        rect('Q', bridgeX, 23, bridgeWidth, 1);
      }
      // Hammer Row: the rail along the south bank, Canal Street, the forge plaza, Hammer Row's street, the rail tunnel east
      rect('f', 2, 23, 7, 1);
      rect('f', 12, 23, 13, 1);
      rect('f', 29, 23, 11, 1);
      rect('f', 43, 23, 5, 1);
      rect('Q', 3, 24, 45, 2);
      rect('Q', 17, 26, 12, 5);
      rect('Q', 3, 31, 45, 2);
      rect('x', 48, 23, 4, 3);
      rect('x', 48, 29, 4, 4);
      rect('Q', 44, 24, 4, 5);
      rect('Q', 44, 26, 10, 3);
      // Hammer Row's wall and the two stairs down to the lower ward
      rect('x', 2, 33, 50, 3);
      rect('=', 23, 33, 3, 3);
      rect('=', 43, 33, 3, 3);
      // the lower ward: the stair foot walks, the street, the rail yard
      rect('Q', 23, 36, 3, 5);
      rect('Q', 43, 36, 3, 5);
      rect('Q', 3, 41, 48, 2);
      rect('S', 29, 3);
      rect('S', 14, 10);
      rect('S', 40, 10);
      rect('S', 16, 29);
      rect('S', 47, 29);
      rect('S', 22, 40);
    },
    objects: [
      { kind: 'bighouse', style: 'foundry', x: 6, y: 4, w: 10, h: 6, door: 5, roof: 'slate' }, // the old foundry
      { kind: 'gym', style: 'steel', x: 37, y: 3, w: 10, h: 7, door: 5 },
      { kind: 'center', x: 4, y: 26, w: 6, h: 5, door: 3 },
      { kind: 'mart', x: 11, y: 27, w: 4, h: 4, door: 1 },
      { kind: 'house', style: 'smithy', x: 30, y: 26, w: 6, h: 4, door: 2, roof: 'red' }, // the smithy
      // the lower ward's workers' houses: stone and dark boards
      { kind: 'house', style: 'smithy', x: 5, y: 37, w: 5, h: 4, door: 2, roof: 'slate' },
      { kind: 'house', style: 'duskcottage', x: 11, y: 37, w: 5, h: 4, door: 2, roof: 'red' },
      { kind: 'house', style: 'duskcottage', x: 30, y: 37, w: 6, h: 4, door: 3, roof: 'slate' },
      { kind: 'house', style: 'smithy', x: 37, y: 37, w: 5, h: 4, door: 2, roof: 'red' },
      // Foundry Heights: smokestacks, the yard's crates and carts, tanks and pylons by the gym deck
      // the foundry's yard: its two stacks against the east wall, scrap and crates left lying, an ore cart run off its rails
      { kind: 'smokestack', x: 16, y: 8, w: 1, h: 1 },
      { kind: 'smokestack', x: 18, y: 8, w: 1, h: 1 },
      { kind: 'crates', x: 20, y: 5, w: 1, h: 1 },
      { kind: 'crates', x: 21, y: 9, w: 1, h: 1 },
      { kind: 'minecart', x: 3, y: 9, w: 1, h: 1 },
      { kind: 'crates', x: 3, y: 6, w: 1, h: 1 },
      { kind: 'orerock', x: 19, y: 3, w: 2, h: 1 },
      { kind: 'gear', x: 17, y: 4, w: 1, h: 1 },
      { kind: 'gear', x: 4, y: 4, w: 1, h: 1 },
      // the steel works' deck: stacks and the boiler round the gym, a tank and a pylon below it by the road north
      { kind: 'tank', x: 29, y: 6, w: 2, h: 1 },
      { kind: 'pylon', x: 30, y: 10, w: 1, h: 1 },
      { kind: 'generator', x: 48, y: 6, w: 2, h: 1 },
      { kind: 'smokestack', x: 35, y: 6, w: 1, h: 1 },
      { kind: 'smokestack', x: 50, y: 4, w: 1, h: 1 },
      { kind: 'forge', x: 34, y: 9, w: 2, h: 1 },
      { kind: 'flag', x: 36, y: 9, w: 1, h: 1 },
      { kind: 'flag', x: 47, y: 9, w: 1, h: 1 },
      { kind: 'streetlamp', x: 31, y: 13, w: 1, h: 1 },
      { kind: 'crates', x: 50, y: 14, w: 1, h: 1 },
      { kind: 'parkbench', x: 2, y: 14, w: 1, h: 1 },
      // Hammer Row: the forge plaza (a forge, anvils, a smokestack), lamps along the rail, the tunnel's cart
      { kind: 'forge', x: 18, y: 26, w: 2, h: 1 },
      { kind: 'forge', x: 26, y: 26, w: 2, h: 1 },
      { kind: 'anvil', x: 20, y: 28, w: 1, h: 1 },
      { kind: 'anvil', x: 26, y: 28, w: 1, h: 1 },
      { kind: 'crates', x: 17, y: 30, w: 1, h: 1 },
      { kind: 'gear', x: 23, y: 29, w: 1, h: 1 },
      { kind: 'orerock', x: 17, y: 28, w: 1, h: 1 },
      { kind: 'parkbench', x: 2, y: 24, w: 1, h: 1 },
      { kind: 'crates', x: 2, y: 31, w: 1, h: 1 },
      { kind: 'streetlamp', x: 10, y: 30, w: 1, h: 1 },
      { kind: 'streetlamp', x: 29, y: 30, w: 1, h: 1 },
      { kind: 'streetlamp', x: 44, y: 30, w: 1, h: 1 },
      { kind: 'tank', x: 38, y: 27, w: 2, h: 1 },
      { kind: 'crates', x: 41, y: 28, w: 1, h: 1 },
      { kind: 'crates', x: 42, y: 27, w: 1, h: 1 },
      { kind: 'minecart', x: 50, y: 27, w: 1, h: 1 },
      // the lower ward: the rail yard's carts and crates, lamps, a bench by the stairs
      { kind: 'minecart', x: 47, y: 38, w: 1, h: 1 },
      { kind: 'crates', x: 49, y: 37, w: 1, h: 1 },
      { kind: 'crates', x: 50, y: 39, w: 1, h: 1 },
      { kind: 'orerock', x: 46, y: 36, w: 2, h: 1 },
      { kind: 'parkbench', x: 18, y: 38, w: 2, h: 1 },
      { kind: 'streetlamp', x: 17, y: 40, w: 1, h: 1 },
      { kind: 'streetlamp', x: 27, y: 40, w: 1, h: 1 },
      { kind: 'crates', x: 27, y: 37, w: 1, h: 1 },
      { kind: 'crates', x: 2, y: 41, w: 1, h: 1 },
      { kind: 'orerock', x: 51, y: 41, w: 1, h: 1 },
    ],
    npcs: [
      { id: 'ironvale_engineer', x: 23, y: 27, face: 'down', walk: 'turn' },
      { id: 'ironvale_kid', x: 16, y: 42, face: 'left', walk: 'wander' },
      { id: 'ironvale_foreman', x: 16, y: 10, face: 'left', walk: 'still' },
      { id: 'ironvale_collector', x: 29, y: 41, face: 'right', walk: 'turn' },
      {
        id: 'ironvale_warden',
        x: 24,
        y: 15,
        face: 'right',
        walk: 'turn',
        sprite: 'npc_policeman',
        name: 'Bridge Warden',
        lines: [
          'Three bridges cross the gorge, and I check every rivet on every one. Every morning.',
          'The canal down there runs straight out of Rustvein Mine. Cold enough to quench a sword.',
        ],
        says: [
          { if: { beaten: 'leader_vale' }, lines: ['You beat Vale? She built the east bridge herself, you know. Welded it in one night.'] },
        ],
      },
      {
        id: 'ironvale_stoker',
        x: 19,
        y: 28,
        face: 'up',
        walk: 'turn',
        sprite: 'npc_pokefan_m',
        name: 'Stoker',
        lines: ['Keep back from the forge, kid. The sparks jump.', 'A Magcargo keeps the coals hot. Best worker on Hammer Row.'],
        says: [
          {
            if: { flag: 'calmFoundry' },
            lines: [
              "You saw it too, didn't you? The old foundry roof opened and that grey thing flew east.",
              'Ironvale steel, holding it up. I feel sick about it.',
            ],
          },
        ],
      },
      {
        id: 'ironvale_railman',
        x: 46,
        y: 27,
        face: 'left',
        walk: 'turn',
        sprite: 'npc_youngster',
        name: 'Rail Worker',
        lines: [
          'This tunnel runs east into Rustvein Mine. The old ore rails go all the way to Emberfall.',
          "Mind the carts. They don't stop for anyone.",
        ],
      },
      {
        id: 'ironvale_watcher',
        x: 49,
        y: 9,
        face: 'up',
        walk: 'turn',
        sprite: 'npc_lass',
        name: 'Sky Watcher',
        lines: ['You can see the whole gorge from the gym deck. And the sky, when the smoke clears.'],
        says: [
          {
            if: { flag: 'calmFoundry' },
            lines: ['I saw it go! A huge machine on roaring fans, heading east toward Highcrest Spire.', 'Nobody believes me. Do you?'],
          },
        ],
      },
    ],
    items: [
      { id: 'ultraball', x: 3, y: 4, item: 'ultraball', hidden: true },
      { id: 'nugget', x: 51, y: 38, item: 'nugget', hidden: true },
    ],
    warps: [
      { x: 7, y: 30, to: 'ironvale_center', tx: 6, ty: 8, face: 'up' },
      { x: 12, y: 30, to: 'ironvale_mart', tx: 5, ty: 7, face: 'up' },
      { x: 42, y: 9, to: 'ironvale_gym', tx: 25, ty: 25, face: 'up' },
      { x: 32, y: 29, to: 'ironvale_house1', tx: 4, ty: 7, face: 'up' },
      { x: 7, y: 40, to: 'ironvale_house2', tx: 4, ty: 7, face: 'up' },
      { x: 33, y: 40, to: 'ironvale_house3', tx: 4, ty: 7, face: 'up' },
      { x: 11, y: 9, to: 'ironvale_foundry', tx: 7, ty: 11, face: 'up' },
    ],
    signs: [
      { x: 16, y: 29, text: ['IRONVALE CITY', 'Where the hammers never stop ringing.'] },
      { x: 40, y: 10, text: ['IRONVALE GYM', 'Leader: Vale. "Forged, not born."'] },
      { x: 14, y: 10, text: ['THE OLD FOUNDRY', 'Closed for years. Keep out. (Someone has cut the chain.)'] },
      { x: 29, y: 3, text: ['ROUTE 9', 'North: the Gale Cliffs, up to Mistral Heights.'] },
      { x: 47, y: 29, text: ['RUSTVEIN MINE', 'East, through the rail tunnel. Old ore rails to Emberfall.'] },
      { x: 22, y: 40, text: ['THE LOWER WARD', 'Up the stairs: Hammer Row, the Center and the forges.'] },
      { x: 13, y: 40, text: ['The door is locked. Someone is hammering inside.'] },
      { x: 39, y: 40, text: ['The door is locked. A row of muddy boots stands by it.'] },
    ],
    east: { to: 'rustvein', dy: -8 },
    north: {
      to: 'route9',
      dx: -3,
      badges: 6,
      lines: [
        'A guard is standing at the mountain pass.',
        '"The pass to Mistral is for trainers with six badges. Come back with Ironvale\'s badge!"',
      ],
    },
    south: { to: 'breakstone', dx: -4 },
  });
  Object.assign(maps, {
    ironvale_center: center('ironvale_center', 'ironvale', 7, 31, 'Ironvale Pokémon Center'),
    ironvale_mart: mart('ironvale_mart', 'ironvale', 12, 31, SHOP_MID.concat(['thunderstone', 'duskstone', 'lightball']), 'Ironvale Mart'),
    // Ironvale Gym, a code replica of Gemini's Gym 6 screens (Sondre 2026-11-28: "I think for the gyms we should use the same gemini method
    // for creating the rooms and stuff"): Vale's steel works, Gemini's 33 x 18 screen spaced 1.5x as Gyms 1-5 and drawn straight onto the
    // 50 x 27 grid. The entrance hall under a catwalk; the furnace room west (an open scrap pit); the press room in the middle; the
    // loading dock east (an upper deck up its stairs); Vale's round platform at the top behind a chained drawbridge. Three blue plates
    // lower the drawbridge, only in order: I in the furnace room, II in the press room, III on the dock (map.switches, as Thornwick's
    // switch-stones; map.plates draws them as plates and the bridge as a drawbridge). The belts carry you one way: from the furnace
    // room through the wall into the press room, and from the dock back into the entrance hall; the catwalk joins the press room and
    // the dock. Tiles: 'x' railings and the dock's deck edge, '=' the catwalk and stairs, 'V' a drop, '&' the drawbridge, '<' '>' belts.
    ironvale_gym: build({
      id: 'ironvale_gym',
      name: 'Ironvale Gym',
      w: 50,
      h: 27,
      indoor: true,
      fill: 'W',
      floor: 'steel',
      paint: (rect) =>
        [
          'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW', // 0
          'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW', // 1
          'W_____________WWW_________________WWWW___________W', // 2
          'W_____________WWW_________________WWWW___________W', // 3
          'W_____________WWW_________________WWWW___________W', // 4
          'W_____________WWW_________________WWWW___________W', // 5
          'W_____________WWWWWWWWWW&&&WWWWWWWWWWW___________W', // 6
          'W_____________WWWWWWWWWW&&&WWWWWWWWWWW___________W', // 7
          'W_____________WWWWWWWWWW&&&WWWWWWWWWWW___________W', // 8
          'W_____________WWWWWW_______________WWW___________W', // 9
          'W_____________WWWWWW_______________WWW___________W', // 10
          'W_____________WWWWWW_______________WWW___________W', // 11
          'W_____________WWWWWW_______________WWWxx==xxxxxxxW', // 12
          'W_____________WWWWWW_______________WWW___________W', // 13
          'W________>>>>>>>>>>>_______________WWW___________W', // 14
          'W_____________WWWWWW_______________WWW___________W', // 15
          'W_____________WWWWWW==================___________W', // 16
          'W_______VVVV__WWWWWxxxxxxxxxxxxxxxxxxW___________W', // 17
          'W_______VVVV__W______________________W___________W', // 18
          'W_______VVVV__W______________________W___________W', // 19
          'W_______VVVV__W______________________W___________W', // 20
          'W_____________W______________________W___________W', // 21
          'W____________________________________W___________W', // 22
          'W_____________________________<<<<<<<<<<<<<<<<<__W', // 23
          'W_____________W______________________W___________W', // 24
          'W_____________W______________________W___________W', // 25
          'WWWWWWWWWWWWWWWWWWWWWWWWWDWWWWWWWWWWWWWWWWWWWWWWWW', // 26
        ].forEach((row, y) =>
          [...row].forEach((tile, x) => {
            if (tile !== 'W') rect(tile, x, y);
          }),
        ),
      plates: true,
      switches: [
        { x: 11, y: 9 },
        { x: 27, y: 12 },
        { x: 45, y: 24 },
      ],
      switchText: {
        thing: 'blue plate',
        marks: ['I', 'II', 'III'],
        bounce: 'clicked down, then sprang back up',
        stay: 'clicked down and locked',
        last: 'CLANK... CLANK... The chains rattled, and the drawbridge came down!',
      },
      objects: [
        { kind: 'forge', x: 2, y: 2, w: 2, h: 1 },
        { kind: 'forge', x: 6, y: 2, w: 2, h: 1 },
        { kind: 'machine', x: 22, y: 9, w: 2, h: 1 },
        { kind: 'machine', x: 30, y: 9, w: 2, h: 1 },
        { kind: 'crates', x: 1, y: 24, w: 1, h: 1 },
        { kind: 'orerock', x: 12, y: 24, w: 1, h: 1 },
        { kind: 'crates', x: 47, y: 3, w: 1, h: 1 },
        { kind: 'crates', x: 38, y: 2, w: 1, h: 1 },
        { kind: 'minecart', x: 47, y: 18, w: 1, h: 1 },
        { kind: 'anvil', x: 20, y: 2, w: 1, h: 1 },
        { kind: 'statue', x: 22, y: 24, w: 1, h: 1 },
        { kind: 'statue', x: 28, y: 24, w: 1, h: 1 },
        { kind: 'mat', x: 24, y: 25, w: 3, h: 1, flat: true },
      ],
      signs: [
        { x: 22, y: 24, text: ['A statue of the Pokémon League.', 'Challengers who beat this gym get their names written here.'] },
        { x: 28, y: 24, text: ['A statue of the Pokémon League.', 'Challengers who beat this gym get their names written here.'] },
      ],
      warps: [{ x: 25, y: 26, to: 'ironvale', tx: 42, ty: 10, face: 'down' }],
      npcs: [
        {
          id: 'ironvale_gym_guide',
          x: 26,
          y: 22,
          face: 'down',
          walk: 'still',
          name: 'Gym Guide',
          sprite: 'npc_pokefan_m',
          lines: [
            'Yo, future champ! Vale waits up top, past the drawbridge. It only comes down for the three blue plates, pressed I, II, III.',
            'Plate I is in the furnace room, west. The belts carry you the rest of the way. They only go one way, mind!',
          ],
        }, // (the gym's guide by the door: POST_GYM3.md step 10)
        { id: 'ironvale_gym_hamm', x: 6, y: 12, face: 'right', trainer: true },
        { id: 'ironvale_gym_ferris', x: 32, y: 13, face: 'left', trainer: true },
        { id: 'ironvale_gym_tilde', x: 44, y: 8, face: 'down', trainer: true },
        { id: 'leader_vale', x: 25, y: 3, face: 'down', trainer: true },
      ],
    }),
    ironvale_house1: house(
      'ironvale_house1',
      'ironvale',
      32,
      30,
      [{ id: 'ironvale_smith', x: 6, y: 4, face: 'left', walk: 'still' }],
      'Smithy',
      2,
    ),
    ironvale_house2: house(
      'ironvale_house2',
      'ironvale',
      7,
      41,
      [
        {
          id: 'ironvale_mum',
          x: 2,
          y: 5,
          face: 'right',
          walk: 'turn',
          sprite: 'npc_lady',
          lines: ['My husband works at the steel works. He comes home sparkling.', 'Literally. Metal dust. I sweep a lot.'],
        },
      ],
      'House',
      1,
    ),
    ironvale_house3: house(
      'ironvale_house3',
      'ironvale',
      33,
      41,
      [
        {
          id: 'ironvale_oldman',
          x: 6,
          y: 4,
          face: 'left',
          walk: 'still',
          sprite: 'npc_gentleman',
          lines: ['The old foundry has been closed for years.', 'But lately I hear machines in there at night...'],
        },
      ],
      'House',
      0,
    ),
    ironvale_foundry: build({
      id: 'ironvale_foundry',
      name: 'Old Foundry',
      w: 15,
      h: 13,
      indoor: true,
      fill: '_',
      floor: 'steel',
      onEnter: 'calmFoundry',
      paint(rect) {
        rect('W', 0, 0, 15, 2);
        rect('D', 7, 12, 1, 1);
        rect('W', 3, 6, 3, 1);
        rect('W', 9, 6, 3, 1);
      },
      objects: [
        { kind: 'machine', x: 1, y: 2, w: 2, h: 1 },
        { kind: 'machine', x: 12, y: 2, w: 2, h: 1 },
        { kind: 'machine', x: 6, y: 2, w: 2, h: 1 },
        { kind: 'mat', x: 6, y: 12, w: 3, h: 1, flat: true },
      ],
      npcs: [
        { id: 'calm_grunt_i1', x: 4, y: 8, face: 'right', trainer: true },
        { id: 'calm_grunt_i2', x: 10, y: 4, face: 'down', trainer: true },
        { id: 'ironvale_corran', x: 7, y: 4, face: 'down', showBeaten: 'calm_vesk' },
      ], // (after the climax: Corran reopens the foundry, POST_GYM3.md section 8)
      items: [{ id: 'rarecandy', x: 13, y: 9, item: 'rarecandy', hidden: true }],
      warps: [{ x: 7, y: 12, to: 'ironvale', tx: 11, ty: 10, face: 'down' }],
    }),
  });

  // ---------------------------------------------------------------- Route 9 "Gale Cliffs": windy ledges up to Mistral Heights
  maps.route9 = build({
    id: 'route9',
    name: 'Route 9',
    w: 36,
    h: 64,
    area: 'route9',
    arena: 'mtsilver',
    weather: 'fog',
    paint(rect, { blob, line }) {
      // (art pass 2026-11-27: ragged cliff walls, ledges that wander, a winding path)
      rect('x', 0, 0, 3, 64);
      rect('x', 33, 0, 3, 64);
      rect('x', 3, 0, 13, 2);
      rect('x', 20, 0, 13, 2);
      rect('x', 3, 54, 3, 10);
      rect('x', 28, 0, 5, 12);
      for (const [y, seed] of [
        [8, 1],
        [18, 2],
        [30, 3],
        [42, 4],
        [52, 5],
        [60, 6],
      ]) {
        blob('x', 3, y, 1.8, 2.5, seed, 0.4);
        blob('x', 33, y + 4, 1.8, 2.8, seed + 7, 0.4);
      }
      // a ledge row (L) under a rock row, running east for length tiles; where the sine says so it dips a row, rock filling above
      const ledge = (startX, length, y, seed) => {
        for (let i = 0; i < length; i++) {
          const x = startX + i,
            dip = Math.sin(x * 0.55 + seed) > 0.35 ? 1 : 0;
          rect('x', x, y + dip, 1, 1);
          rect('L', x, y + 1 + dip, 1, 1);
          if (dip) rect('x', x, y, 1, 1);
        }
      };
      ledge(3, 18, 46, 1);
      ledge(14, 19, 34, 2);
      ledge(3, 20, 22, 3);
      ledge(12, 16, 10, 4);
      line(
        'p',
        [
          [23, 63],
          [23, 49],
          [24.5, 44],
          [24.5, 39],
          [17, 36.5],
          [9, 35],
          [8.5, 27],
          [15, 24.5],
          [22.5, 22],
          [22.5, 15],
          [19, 12.5],
          [17.5, 8],
          [17.5, 0],
        ],
        2,
      );
      line(
        'w',
        [
          [5, 26],
          [5, 29],
          [5.5, 33],
        ],
        3,
      );
      blob('w', 5.5, 35, 2.6, 1.8, 11, 0.2); // a waterfall and its pool
      rect('g', 26, 52, 6, 8);
      rect('g', 10, 40, 10, 5);
      rect('g', 26, 38, 6, 6);
      rect('g', 12, 27, 8, 6);
      rect('g', 25, 14, 6, 6);
      rect('g', 4, 13, 6, 7);
      rect('g', 6, 3, 8, 6);
      rect('R', 15, 57, 1, 1);
      rect('R', 29, 28, 1, 1);
      rect('S', 25, 60);
      rect('x', 3, 63, 19, 1);
      rect('x', 26, 63, 7, 1); // (south opening: columns 22-25)
    },
    objects: [{ kind: 'icerock', x: 11, y: 56, w: 2, h: 1 }],
    npcs: [
      { id: 'route9_birdkeeper_ola', x: 21, y: 54, face: 'right', trainer: true },
      { id: 'route9_blackbelt_toma', x: 20, y: 39, face: 'up', trainer: true },
      { id: 'route9_psychic_ivo', x: 10, y: 30, face: 'left', trainer: true },
      { id: 'route9_hiker_gord', x: 20, y: 26, face: 'up', trainer: true },
      { id: 'route9_ace_corin', x: 20, y: 9, face: 'down', trainer: true },
    ],
    items: [
      { id: 'tm_earthquake', x: 30, y: 33, item: 'tm_earthquake' },
      { id: 'revive', x: 29, y: 50, item: 'revive' },
      { id: 'ultraball', x: 11, y: 6, item: 'ultraball', hidden: true },
    ],
    signs: [{ x: 25, y: 60, text: ['ROUTE 9 "GALE CLIFFS"', 'North: Mistral Heights. Strong winds. Hold on to your hat!'] }],
    south: { to: 'ironvale', dx: 3 },
    north: { to: 'mistral', dx: 8 },
  });

  // ---------------------------------------------------------------- Mistral Heights: a white town on a cliff above the clouds (gym 7, Psychic)
  // Rebuilt 2026-11-28 (Sondre: "bigger towns, more dynamic mapping"; heights as in the Gemini repaints): terraces stepping up the
  // peak, each behind a 3-row cliff band with stone stairs, the sea of clouds below them east and south ('~', solid), a stone
  // parapet where each terrace ends over it. The Gate Ward at the foot (the stairs up out of the clouds from Route 9, the gate
  // plaza, homes, a lookout deck you hop down from); Chime Terrace (the road in from Mirrormere, the Center and Mart, Chime
  // Square); the Gale Walk (white homes, the watchers' outcrop, the Cloudway's launch pier off the east edge); the Heights (the gym
  // on its ledge, the wind garden, the Wind Keeper's hall); and above it all the bell tower on its crag, the top of the town.
  maps.mistral = build({
    scale: 1.25,
    id: 'mistral',
    name: 'Mistral Heights',
    w: 54,
    h: 48,
    arena: 'belltower',
    weather: 'fog',
    fly: { x: 10, y: 31 },
    paint(rect) {
      rect('~', 0, 0, 54, 48); // the sea of clouds under everything; the town's rock laid over it
      rect('x', 0, 0, 46, 3);
      rect('x', 0, 0, 2, 47); // the peak behind, the west rim
      // the Heights (rows 3-10): the gym's ledge, the wind garden, the Wind Keeper's hall; the bell tower's crag (rows 3-6) above
      // them up its own stairs; the Heights' face below, two stairs down
      rect('.', 2, 3, 42, 8);
      rect('x', 44, 3, 1, 8);
      rect('Q', 3, 10, 41, 1);
      rect('Q', 31, 9, 3, 1);
      rect('x', 35, 3, 1, 4);
      rect('Q', 36, 3, 8, 4);
      rect('x', 35, 7, 9, 3);
      rect('=', 36, 7, 2, 3);
      rect('x', 2, 11, 43, 3);
      rect('=', 7, 11, 3, 3);
      rect('=', 31, 11, 3, 3);
      // the Gale Walk (rows 14-20): white homes, the walk east to the Cloudway's launch pier (off the east edge, rows 17-19), the
      // watchers' outcrop below the pier (rows 21-22)
      rect('.', 2, 14, 46, 7);
      rect('Q', 2, 18, 46, 2);
      rect('Q', 7, 14, 3, 4);
      rect('Q', 31, 14, 3, 4);
      rect('x', 48, 14, 2, 2);
      rect('Q', 48, 16, 2, 5);
      rect('Q', 50, 17, 4, 3); // the launch pier, out over the clouds
      rect('Q', 26, 20, 3, 1);
      rect('Q', 39, 20, 3, 1);
      rect('.', 43, 21, 6, 2);
      rect('x', 49, 21, 1, 2);
      rect('x', 2, 21, 40, 3);
      rect('x', 42, 21, 1, 2);
      rect('x', 42, 23, 8, 3);
      rect('=', 26, 21, 3, 3);
      rect('=', 39, 21, 3, 3);
      // Chime Terrace (rows 24-32): the road in from Mirrormere (west, rows 24-25), the Center and Mart, Chime Square, Chime Street
      rect('.', 2, 24, 40, 9);
      rect('.', 42, 26, 7, 7);
      rect('x', 49, 24, 1, 9);
      rect('Q', 0, 24, 6, 2);
      rect('Q', 6, 24, 14, 1);
      rect('Q', 4, 24, 2, 7);
      rect('Q', 2, 30, 47, 2);
      rect('Q', 20, 24, 13, 6);
      rect('Q', 39, 24, 3, 6);
      rect('x', 2, 33, 48, 3);
      rect('=', 29, 33, 3, 3);
      // the Gate Ward (rows 36-43): the gate plaza, the lookout deck east (a ledge down to the street), homes west
      rect('.', 2, 36, 44, 8);
      rect('x', 46, 36, 1, 8);
      rect('Q', 18, 36, 14, 8);
      rect('Q', 2, 41, 44, 2);
      rect('L', 32, 39, 14, 1);
      // the south rim: the cliff drops into the clouds; the stairs down to Route 9 (x 24-27) cut through it
      rect('x', 0, 44, 47, 3);
      rect('=', 24, 44, 4, 4);
      rect(',', 3, 15, 3, 2);
      rect(',', 15, 3, 3, 2);
      rect(',', 25, 3, 3, 2);
      rect(',', 16, 8, 2, 1);
      rect(',', 2, 28, 2, 2);
      rect(',', 39, 40, 4, 1);
      rect(',', 10, 20, 3, 1);
      rect(',', 33, 32, 3, 1);
      rect(',', 35, 38, 3, 1); // flowers
      rect('S', 21, 43);
      rect('S', 32, 43);
      rect('S', 47, 16);
      rect('S', 13, 9);
      rect('S', 28, 9);
      rect('S', 2, 26);
    },
    objects: [
      { kind: 'gym', style: 'psychic', x: 4, y: 3, w: 9, h: 7, door: 4 },
      { kind: 'bighouse', style: 'whitehome', x: 29, y: 3, w: 6, h: 6, door: 3, roof: 'slate' }, // the Wind Keeper's hall at the tower's foot
      { kind: 'mistraltower', x: 39, y: 5, w: 3, h: 2 }, // the bell tower on its crag
      { kind: 'center', x: 7, y: 25, w: 6, h: 5, door: 3 },
      { kind: 'mart', x: 14, y: 26, w: 4, h: 4, door: 1 },
      { kind: 'house', style: 'whitehome', x: 34, y: 26, w: 5, h: 4, door: 2, roof: 'blue' },
      { kind: 'house', style: 'whitehome', x: 43, y: 26, w: 6, h: 4, door: 3, roof: 'blue' },
      { kind: 'house', style: 'whitehome', x: 13, y: 14, w: 5, h: 4, door: 2, roof: 'blue' },
      { kind: 'house', style: 'whitehome', x: 21, y: 14, w: 5, h: 4, door: 2, roof: 'slate' },
      { kind: 'house', style: 'whitehome', x: 4, y: 37, w: 5, h: 4, door: 2, roof: 'slate' },
      { kind: 'house', style: 'whitehome', x: 11, y: 37, w: 6, h: 4, door: 3, roof: 'blue' },
      // the Heights: the gym's flags, the wind garden's fountain and benches, the crag's bench
      { kind: 'flag', x: 3, y: 9, w: 1, h: 1 },
      { kind: 'flag', x: 13, y: 7, w: 1, h: 1 },
      { kind: 'fountain', x: 18, y: 5, w: 6, h: 2 },
      { kind: 'parkbench', x: 19, y: 8, w: 2, h: 1 },
      { kind: 'parkbench', x: 23, y: 8, w: 2, h: 1 },
      { kind: 'parkbench', x: 42, y: 3, w: 2, h: 1 },
      { kind: 'streetlamp', x: 27, y: 8, w: 1, h: 1 },
      // the Gale Walk: lamps, a bench in the west corner, lamps by the pier
      { kind: 'parkbench', x: 2, y: 14, w: 2, h: 1 },
      { kind: 'parkbench', x: 36, y: 15, w: 2, h: 1 },
      { kind: 'parkbench', x: 41, y: 15, w: 2, h: 1 },
      { kind: 'streetlamp', x: 11, y: 17, w: 1, h: 1 },
      { kind: 'streetlamp', x: 29, y: 17, w: 1, h: 1 },
      { kind: 'streetlamp', x: 45, y: 17, w: 1, h: 1 },
      { kind: 'streetlamp', x: 49, y: 20, w: 1, h: 1 },
      // Chime Square: the fortune teller's stall, a well, a bench, planters
      { kind: 'stall', x: 21, y: 27, w: 2, h: 1 },
      { kind: 'well', x: 26, y: 27, w: 2, h: 1 },
      { kind: 'parkbench', x: 30, y: 28, w: 2, h: 1 },
      { kind: 'planter', x: 20, y: 29, w: 1, h: 1 },
      { kind: 'planter', x: 32, y: 29, w: 1, h: 1 },
      { kind: 'streetlamp', x: 19, y: 29, w: 1, h: 1 },
      { kind: 'streetlamp', x: 42, y: 29, w: 1, h: 1 },
      // the Gate Ward: the lookout deck's benches and flag, planters, lamps by the gate stairs
      { kind: 'parkbench', x: 34, y: 36, w: 2, h: 1 },
      { kind: 'parkbench', x: 42, y: 36, w: 2, h: 1 },
      { kind: 'flag', x: 45, y: 36, w: 1, h: 1 },
      { kind: 'planter', x: 33, y: 38, w: 1, h: 1 },
      { kind: 'streetlamp', x: 23, y: 43, w: 1, h: 1 },
      { kind: 'streetlamp', x: 28, y: 43, w: 1, h: 1 },
      { kind: 'planter', x: 18, y: 36, w: 1, h: 1 },
      { kind: 'planter', x: 31, y: 36, w: 1, h: 1 },
      // wind chimes: on the lips of the terraces, in the square, on the Heights and the crag
      ...[
        [24, 9],
        [37, 3],
        [4, 20],
        [21, 20],
        [34, 20],
        [3, 32],
        [17, 32],
        [38, 32],
        [5, 43],
        [40, 43],
        [20, 25],
        [32, 25],
        [38, 36],
        [44, 21],
      ].map(([x, y]) => ({ kind: 'windchime', x, y, w: 1, h: 1 })),
    ],
    npcs: [
      { id: 'mistral_fortune', x: 23, y: 27, face: 'left', walk: 'still' },
      { id: 'mistral_cloudwatcher', x: 47, y: 22, face: 'right', walk: 'still' },
      { id: 'mistral_kid', x: 28, y: 28, face: 'left', walk: 'wander' },
      { id: 'rival_5', x: 26, y: 40, face: 'down', trainer: true, hideBeaten: true },
      {
        id: 'mistral_chimemaker',
        x: 31,
        y: 25,
        face: 'left',
        walk: 'turn',
        sprite: 'npc_artist',
        name: 'Chime Maker',
        lines: [
          'Every house in Mistral hangs one of my chimes. Glass for the east wind, brass for the north.',
          'When they all ring at once, a storm is coming up the cliffs.',
        ],
        says: [
          {
            if: { beaten: 'leader_seren' },
            lines: ["Seren told me you'd win. She tells me most things before they happen. It gets tiresome."],
          },
        ],
      },
      {
        id: 'mistral_porter',
        x: 23,
        y: 41,
        face: 'down',
        walk: 'turn',
        sprite: 'npc_pokefan_m',
        name: 'Stair Porter',
        lines: [
          "Three hundred steps up from the Gale Cliffs, through the cloud. I carry the Mart's crates up every one.",
          'Mistral has no road. Only stairs.',
        ],
        says: [{ if: { has: 'skysaddle' }, lines: ['A Sky Saddle? So you just fly up now. My knees hate you a little.'] }],
      },
      {
        id: 'mistral_bellringer',
        x: 37,
        y: 5,
        face: 'right',
        walk: 'turn',
        sprite: 'npc_school_kid_m',
        name: 'Bell Ringer',
        lines: [
          "I ring the bell at dawn and dusk. In fog like this, it's how the flyers find the town.",
          'The Wind Keeper lives in the hall below the tower. He hardly comes out.',
        ],
        says: [{ if: { flag: 'got_skysaddle' }, lines: ["He gave you the Saddle! I'll ring you out when you take off from the pier."] }],
      },
      {
        id: 'mistral_pilgrim',
        x: 15,
        y: 10,
        face: 'down',
        walk: 'turn',
        sprite: 'npc_lass',
        name: 'Pilgrim',
        lines: ["They say Seren's gym is a hall of fog and mirrors. The pads only show the way to a calm mind."],
        says: [{ if: { beaten: 'leader_seren' }, lines: ['You found your way through the fog? Then the mirrors liked you.'] }],
      },
      {
        id: 'mistral_kiteflyer',
        x: 40,
        y: 37,
        face: 'right',
        walk: 'turn',
        sprite: 'npc_youngster',
        name: 'Kite Flyer',
        lines: [
          "Best wind in the region, right here on the deck. My kite's been up since breakfast.",
          "If I let go, it'd land on Highcrest Spire. Probably.",
        ],
        says: [{ if: { badges: 8 }, lines: ['Eight badges! I tied a ribbon to my kite for you. Look up.'] }],
      },
    ],
    items: [
      { id: 'moonstone', x: 42, y: 6, item: 'moonstone', hidden: true },
      { id: 'quickball', x: 46, y: 21, item: 'quickball' },
      { id: 'stardust', x: 44, y: 38, item: 'stardust', hidden: true },
    ],
    warps: [
      { x: 10, y: 29, to: 'mistral_center', tx: 6, ty: 8, face: 'up' },
      { x: 15, y: 29, to: 'mistral_mart', tx: 5, ty: 7, face: 'up' },
      { x: 8, y: 9, to: 'mistral_gym', tx: 9, ty: 17, face: 'up' },
      { x: 32, y: 8, to: 'mistral_tower', tx: 4, ty: 7, face: 'up' },
      { x: 36, y: 29, to: 'mistral_house1', tx: 4, ty: 7, face: 'up' },
      { x: 46, y: 29, to: 'mistral_house2', tx: 4, ty: 7, face: 'up' },
    ],
    signs: [
      { x: 21, y: 43, text: ['MISTRAL HEIGHTS', 'The town above the clouds.'] },
      { x: 47, y: 16, text: ['THE CLOUDWAY', 'Only trainers with a Sky Saddle and a Flying-type may take off here.'] },
      { x: 13, y: 9, text: ['MISTRAL GYM', 'Leader: Seren. "The fog clears for a calm mind."'] },
      { x: 28, y: 9, text: ["THE WIND KEEPER'S HALL", 'Under the bell tower. Knock, and wait.'] },
      { x: 32, y: 43, text: ['ROUTE 9', 'Down the stairs: the Gale Cliffs, to Ironvale City.'] },
      { x: 2, y: 26, text: ['MIRRORMERE', 'West, across the bridge.'] },
      { x: 15, y: 17, text: ['The door is locked. A wind chime rings over it.'] },
      { x: 23, y: 17, text: ['The door is locked. Kite string is tied to the latch.'] },
      { x: 6, y: 40, text: ['The door is locked. "Gone to ring the bell."'] },
      { x: 14, y: 40, text: ['The door is locked. Someone is humming inside.'] },
    ],
    south: { to: 'route9', dx: -8 },
    west: { to: 'mirrormere', dy: -14 },
    east: {
      to: 'route10',
      dy: -4,
      needs: 'fly',
      lines: [
        'The clouds stretch out below the cliff, all the way to the horizon.',
        'You would need a Sky Saddle and a Flying-type Pokémon to ride them.',
      ],
      beaten: 'rival_5',
      notYet: ['Wren: Hey! Before we fly, one battle. For luck!', 'Wren is waiting by the south road.'],
    }, // (POST_GYM3.md: Wren's battle before the Cloudway can't be skipped)
  });
  Object.assign(maps, {
    mistral_center: center('mistral_center', 'mistral', 10, 30, 'Mistral Pokémon Center'),
    mistral_mart: mart('mistral_mart', 'mistral', 15, 30, SHOP_HIGH.concat(['moonstone', 'dawnstone', 'shinystone']), 'Mistral Mart'), // (the stones the towns' clerks were written with: POST_GYM3.md)
    // the hall of teleport pads in the fog (pads: coming; for now a maze of low walls)
    mistral_gym: gym('mistral_gym', 'mistral', 8, 10, {
      name: 'Mistral Gym',
      w: 19,
      h: 19,
      floor: 'psychic',
      paint: (rect) => {
        rect('W', 0, 12, 19, 1);
        rect('W', 0, 7, 19, 1);
        rect('W', 0, 4, 19, 1);
        for (const [x, y] of [
          [2, 13],
          [9, 13],
          [16, 13],
          [2, 8],
          [9, 8],
          [16, 8],
          [16, 5],
          [16, 3],
        ])
          rect('*', x, y, 1, 1);
      },
      people: [
        {
          id: 'mistral_gym_guide',
          x: 5,
          y: 16,
          face: 'right',
          walk: 'still',
          name: 'Gym Guide',
          sprite: 'npc_pokefan_m',
          lines: [
            "Hello, challenger. Seren's rooms are joined only by the pads.",
            'Not every pad leads on. The mirrors on the walls tell you which ones do!',
          ],
        }, // (the gym's guide by the door: POST_GYM3.md step 10)
        { id: 'mistral_gym_esme', x: 5, y: 10, face: 'right', trainer: true },
        { id: 'mistral_gym_lior', x: 13, y: 10, face: 'left', trainer: true },
        { id: 'mistral_gym_mimi', x: 6, y: 6, face: 'right', trainer: true },
        { id: 'leader_seren', x: 9, y: 2, face: 'down', trainer: true },
      ],
    }),
    mistral_tower: house(
      'mistral_tower',
      'mistral',
      32,
      9,
      [{ id: 'mistral_windkeeper', x: 6, y: 3, face: 'down', walk: 'still' }],
      'Bell Tower',
      2,
    ),
    mistral_house1: house(
      'mistral_house1',
      'mistral',
      36,
      30,
      [{ id: 'mistral_tutor', x: 6, y: 4, face: 'left', walk: 'still' }],
      'House',
      0,
    ),
    mistral_house2: house(
      'mistral_house2',
      'mistral',
      46,
      30,
      [
        {
          id: 'mistral_house_gran',
          x: 6,
          y: 5,
          face: 'left',
          walk: 'turn',
          sprite: 'npc_lady',
          lines: ['On clear days you can see Crown Spire from my window.', 'Clear days are rare up here. I mostly see fog. Lovely fog.'],
        },
      ],
      'House',
      1,
    ),
  });

  // the Psychic gym's teleport pads (rooms sealed by walls; the mirrors' hints are the signs): some lead on, some send you back
  maps.mistral_gym.pads = [
    { x: 2, y: 13, tx: 2, ty: 10 },
    { x: 9, y: 13, tx: 9, ty: 16 },
    { x: 16, y: 13, tx: 16, ty: 10 },
    { x: 2, y: 8, tx: 3, ty: 15 },
    { x: 9, y: 8, tx: 9, ty: 6 },
    { x: 16, y: 8, tx: 3, ty: 11 },
    { x: 16, y: 5, tx: 12, ty: 3 },
    { x: 16, y: 3, tx: 9, ty: 16 },
  ];
  maps.mistral_gym.signs = [
    ...(maps.mistral_gym.signs || []),
    { x: 0, y: 13, text: ['A mirror. In it, the left and right pads glow; the middle one is dark.'] },
    { x: 0, y: 8, text: ['A mirror. Only the middle pad shines in it.'] },
  ];

  // ---------------------------------------------------------------- Route 10 "Cloudway": the sky route, flown on a Flying-type
  maps.route10 = build({
    id: 'route10',
    name: 'Route 10 Cloudway',
    w: 80,
    h: 30,
    area: 'route10',
    biome: 'sky',
    arena: 'towerroof53',
    // REGION step 12: wind currents carry you along fast in one direction (Gym 1's fan lanes, always running); both blow east,
    // towards Highcrest; the rows beside them are the way back
    fans: { gust1: { on: true, lanes: [['>', 1, 13, 15, 1]] }, gust2: { on: true, lanes: [['>', 43, 21, 15, 1]] } },
    paint(rect, { blob, line }) {
      // (art pass 2026-11-27: a winding cloud road with puffy rest banks, not square corridors)
      // the tall cloud banks first (wild Pokémon hide in them), then the road and its rest platforms over them
      blob('Z', 8, 9, 6, 3, 1);
      blob('Z', 9, 18, 5, 3, 2);
      blob('Z', 27, 11, 5, 2.5, 3);
      blob('Z', 46, 17, 6, 3, 4);
      blob('Z', 47, 4, 5, 2.5, 5);
      blob('Z', 66, 6, 6, 3, 6);
      blob('Z', 68, 17, 5, 2.5, 7);
      line(
        'z',
        [
          [0, 14],
          [7, 14],
          [13, 13],
          [19, 11],
          [23, 8],
          [29, 6],
          [35, 7],
          [39, 11],
          [41, 16],
          [45, 20],
          [51, 21],
          [56, 20],
          [59, 16],
          [63, 13],
          [70, 12],
          [79, 13],
        ],
        3,
      );
      line(
        'z',
        [
          [24, 8],
          [25, 9],
          [26, 12],
          [28, 14],
        ],
        2,
      );
      line(
        'z',
        [
          [54, 21],
          [57, 22],
        ],
        2,
      );
      line(
        'z',
        [
          [66, 13],
          [67, 17],
          [69, 21],
        ],
        2,
      );
      blob('z', 12, 13, 4, 2.2, 8, 0.2);
      blob('z', 31, 6, 4, 2, 9, 0.2);
      blob('z', 40, 16, 3, 2.5, 10, 0.2);
      blob('z', 51, 21, 4, 2, 11, 0.2);
      blob('z', 67, 12, 4, 2, 12, 0.2);
      blob('z', 29, 14, 3, 1.6, 13, 0.2);
      blob('z', 69, 21, 3, 1.6, 14, 0.2);
    },
    objects: [
      { kind: 'islet', x: 28, y: 20, w: 4, h: 2, v: 0 },
      { kind: 'islet', x: 50, y: 7, w: 4, h: 2, v: 1 },
      { kind: 'islet', x: 72, y: 23, w: 4, h: 2, v: 2 },
      { kind: 'islet', x: 8, y: 25, w: 4, h: 2, v: 1 },
    ], // (v: which of the three islands, skyart.js)
    npcs: [
      { id: 'route10_birdkeeper_hal', x: 12, y: 13, face: 'down', trainer: true },
      { id: 'route10_skyrider_aria', x: 20, y: 11, face: 'left', trainer: true },
      { id: 'route10_skyrider_bastian', x: 31, y: 5, face: 'down', trainer: true },
      { id: 'route10_watcher_pell', x: 40, y: 17, face: 'left', trainer: true },
      { id: 'route10_beauty_ciel', x: 67, y: 12, face: 'down', trainer: true },
    ],
    items: [
      { id: 'maxrepel', x: 25, y: 9, item: 'maxrepel' },
      { id: 'ultraball', x: 58, y: 19, item: 'ultraball' },
      { id: 'rarecandy', x: 69, y: 21, item: 'rarecandy' },
    ],
    // (the Ultra Ball was at (57,22), in the cloud pocket under the east lane's end: the lane is its only way in and carries you
    //  past, "how tf i am supposed to collect this pokeball?", forum 2026-12-20 INDIA56; now beside the lane's end. Same id: a
    //  save that has it keeps it, the rest can pick it up)
    west: { to: 'mistral', dy: 4 },
    east: { to: 'stormcrest', dy: 6 },
  });

  // ---------------------------------------------------------------- Highcrest Spire: the black peak above the clouds (Team Harness's base; map id stays 'stormcrest')
  maps.stormcrest = build({
    id: 'stormcrest',
    name: 'Highcrest Spire',
    w: 30,
    h: 40,
    area: 'stormcrest',
    biome: 'sky',
    arena: 'spearpillar',
    onEnter: 'calmSpire',
    paint(rect) {
      rect('Z', 2, 4, 26, 33);
      rect('.', 2, 4, 3, 4);
      rect('.', 25, 4, 3, 4);
      rect('.', 2, 33, 4, 4);
      rect('.', 24, 33, 4, 4);
      rect('z', 0, 18, 6, 3);
      rect('v', 8, 6, 14, 28);
      rect('v', 6, 10, 18, 20);
      rect('x', 9, 6, 12, 1);
      rect('x', 7, 12, 1, 14);
      rect('x', 22, 12, 1, 14);
      rect('p', 6, 19, 9, 1);
      rect('p', 14, 8, 2, 26);
      rect('p', 10, 28, 10, 2);
      rect('p', 9, 14, 12, 2);
      rect('D', 15, 3, 1, 1);
      rect('v', 14, 4, 3, 2);
    },
    objects: [
      { kind: 'bighouse', x: 16, y: 20, w: 6, h: 5, door: 2, roof: 'slate' },
      { kind: 'machine', x: 10, y: 7, w: 2, h: 1 },
      { kind: 'machine', x: 18, y: 7, w: 2, h: 1 },
      { kind: 'spire', x: 8, y: 31, w: 1, h: 1 },
      { kind: 'spire', x: 21, y: 31, w: 1, h: 1 },
      /* Team Harness's base: banners up the climb and their Harness Engine on the top terrace */
      { kind: 'calmbanner', x: 13, y: 31, w: 1, h: 1 },
      { kind: 'calmbanner', x: 16, y: 31, w: 1, h: 1 },
      { kind: 'calmbanner', x: 13, y: 22, w: 1, h: 1 },
      { kind: 'calmbanner', x: 8, y: 17, w: 1, h: 1 },
      { kind: 'calmbanner', x: 21, y: 17, w: 1, h: 1 },
      { kind: 'calmbanner', x: 12, y: 10, w: 1, h: 1 },
      { kind: 'calmbanner', x: 18, y: 10, w: 1, h: 1 },
      { kind: 'engine', x: 17, y: 4, w: 5, h: 2 },
    ],
    npcs: [
      { id: 'vet_teo', x: 9, y: 11, face: 'right', trainer: true, showBeaten: 'champion_calder' },
      { id: 'vet_maple', x: 20, y: 11, face: 'left', trainer: true, showBeaten: 'champion_calder' }, // (the post-game veterans: rematch.js)
      { id: 'calm_grunt_s1', x: 10, y: 19, face: 'left', trainer: true },
      { id: 'calm_grunt_s2', x: 16, y: 26, face: 'up', trainer: true },
      { id: 'calm_grunt_s3', x: 12, y: 16, face: 'right', trainer: true },
      { id: 'calm_admins', x: 15, y: 12, face: 'down', trainer: true },
      { id: 'calm_vesk', x: 15, y: 8, face: 'down', trainer: true, hideBeaten: true },
      { id: 'stormcrest_alden', x: 13, y: 7, face: 'right', walk: 'still', showBeaten: 'calm_vesk' },
      {
        id: 'legend_storm',
        x: 16,
        y: 5,
        face: 'down',
        legend: { key: 'zapdosRG' },
        showBeaten: 'champion_calder',
        hideFlag: 'legend:legend_storm',
        lines: ['Zapdos! Lightning dances over its feathers.', 'It cries out and the clouds answer!'],
      },
      {
        id: 'legend_sky',
        x: 14,
        y: 4,
        face: 'down',
        legend: { key: 'rayquaza' },
        showBeaten: 'champion_calder',
        showCaught: ['moltresRG', 'zapdosRG', 'articunoRG'],
        hideFlag: 'legend:legend_sky',
        lines: ['The sky splits open above the Spire.', 'Rayquaza coils down out of the clouds, its roar shaking the summit!'],
      },
    ],
    items: [
      { id: 'maxrevive', x: 14, y: 5, item: 'maxrevive' },
      { id: 'fullrestore', x: 9, y: 29, item: 'fullrestore' },
    ],
    warps: [
      {
        x: 15,
        y: 3,
        to: 'route11',
        tx: 20,
        ty: 2,
        face: 'down',
        lines: ['The wind howls over the edge. Something still holds you back.'],
        needs: 'fly',
        beaten: 'calm_vesk',
      },
    ], // (POST_GYM3.md: no gliding away from the climax)
    signs: [{ x: 18, y: 24, text: ['A steel door with a grey Team Harness symbol. It is locked tight.'] }],
    west: { to: 'route10', dy: -6 },
  });

  // ---------------------------------------------------------------- Route 11 "Hoarfrost Pass": snow, a frozen lake, the way down to Frostmere
  maps.route11 = build({
    id: 'route11',
    name: 'Route 11',
    w: 40,
    h: 60,
    area: 'route11',
    biome: 'snow',
    weather: 'snow',
    arena: 'mtsilver',
    paint(rect, { blob, line }) {
      // (art pass 2026-11-27: a ragged pine edge, pine clumps, a winding trail in the snow)
      rect('P', 0, 0, 40, 2);
      rect('P', 0, 0, 3, 60);
      rect('P', 37, 0, 3, 60);
      rect('P', 3, 2, 5, 6);
      rect('P', 30, 2, 7, 4);
      rect('P', 3, 50, 4, 10);
      rect('P', 33, 48, 4, 12);
      rect('P', 14, 20, 3, 4);
      blob('P', 4, 25, 2.2, 4, 1, 0.35);
      blob('P', 36, 16, 2.4, 4.5, 2, 0.35);
      blob('P', 3, 45, 2, 3, 3, 0.35);
      blob('P', 36, 38, 2.2, 3.5, 4, 0.35);
      blob('P', 8, 6, 2, 2.5, 5, 0.3);
      blob('P', 33, 6, 2, 2, 6, 0.3);
      blob('P', 16, 22, 2.5, 2.8, 7, 0.3);
      rect('.', 18, 58, 4, 2);
      line(
        'p',
        [
          [20, 2],
          [20, 8],
          [16, 12.5],
          [11, 16],
          [10.5, 24],
          [12, 30.5],
          [20, 31],
          [30.5, 31.5],
          [31, 38],
          [30, 44.5],
          [22, 45],
          [19.5, 50],
          [19.5, 59],
        ],
        2,
      );
      blob('i', 20, 38, 6.5, 4.3, 8, 0.16); // the frozen lake: slide across
      blob('w', 28, 17, 4.3, 3.3, 9, 0.2); // the icy pond (surf)
      rect('x', 32, 20, 5, 3);
      rect('D', 34, 22, 1, 1);
      rect('p', 34, 23, 1, 7);
      rect('Y', 4, 38, 8, 8);
      rect('Y', 22, 48, 8, 6);
      rect('Y', 23, 6, 6, 5);
      rect('Y', 4, 14, 5, 8);
      rect('Y', 13, 24, 6, 4);
      rect('R', 8, 34, 1, 1);
      rect('R', 29, 40, 1, 1);
      rect('S', 21, 56);
      rect('P', 7, 59, 11, 1);
      rect('P', 22, 59, 11, 1);
    },
    objects: [
      { kind: 'icerock', x: 26, y: 36, w: 2, h: 1 },
      { kind: 'icecrystal', x: 6, y: 30, w: 1, h: 1 },
      { kind: 'icecrystal', x: 33, y: 10, w: 1, h: 1 },
      { kind: 'cavemouth', x: 34, y: 22, w: 1, h: 1 },
    ],
    npcs: [
      { id: 'route11_skier_bree', x: 21, y: 9, face: 'left', trainer: true },
      { id: 'route11_hiker_brum', x: 13, y: 18, face: 'left', trainer: true },
      { id: 'route11_boarder_zed', x: 24, y: 28, face: 'down', trainer: true },
      { id: 'route11_beauty_neve', x: 29, y: 38, face: 'right', trainer: true },
      { id: 'route11_ace_halden', x: 22, y: 51, face: 'left', trainer: true },
    ],
    items: [
      { id: 'icestone', x: 13, y: 33, item: 'icestone' },
      { id: 'hyperpotion', x: 29, y: 46, item: 'hyperpotion' },
      { id: 'maxrevive', x: 5, y: 47, item: 'maxrevive', hidden: true },
    ],
    warps: [{ x: 34, y: 22, to: 'hoarfrostcave', tx: 20, ty: 38, face: 'up' }],
    signs: [{ x: 21, y: 56, text: ['ROUTE 11 "HOARFROST PASS"', 'South: Frostmere. The lake is frozen: slide carefully!'] }],
    north: ['Jagged peaks and deep snow. There is no way back up from here.'],
    south: { to: 'frostmere', dx: 7 },
  });

  // ---------------------------------------------------------------- Hoarfrost Cavern: blue ice caves with sliding floors
  maps.hoarfrostcave = build({
    id: 'hoarfrostcave',
    name: 'Hoarfrost Cavern',
    w: 40,
    h: 40,
    area: 'hoarfrostcave',
    biome: 'cave',
    arena: 'snowpyramid',
    paint(rect) {
      rect('C', 0, 0, 40, 40);
      rect('c', 3, 3, 34, 34);
      rect('C', 3, 3, 6, 5);
      rect('C', 30, 3, 7, 6);
      rect('C', 3, 30, 5, 7);
      rect('C', 32, 31, 5, 6);
      rect('i', 8, 16, 24, 12);
      rect('C', 13, 19, 1, 1);
      rect('C', 22, 23, 1, 1);
      rect('C', 27, 18, 1, 1);
      rect('C', 17, 26, 1, 1); // the slide floor and its stopping rocks
      rect('u', 4, 9, 8, 6);
      rect('u', 28, 10, 8, 5);
      rect('u', 5, 28, 10, 6);
      rect('u', 24, 30, 8, 5);
      rect('w', 14, 4, 12, 4);
      rect('c', 19, 37, 3, 3);
      rect('D', 20, 39, 1, 1);
      rect('R', 33, 16, 1, 1);
    },
    objects: [
      { kind: 'icecrystal', x: 10, y: 4, w: 1, h: 1 },
      { kind: 'icecrystal', x: 34, y: 12, w: 1, h: 1 },
      { kind: 'icecrystal', x: 6, y: 25, w: 1, h: 1 },
      { kind: 'icecrystal', x: 29, y: 34, w: 1, h: 1 },
      { kind: 'icerock', x: 4, y: 20, w: 2, h: 1 },
      { kind: 'icerock', x: 34, y: 26, w: 2, h: 1 },
    ],
    npcs: [
      { id: 'hoarfrostcave_skier_lumi', x: 12, y: 13, face: 'right', trainer: true },
      { id: 'hoarfrostcave_hiker_bjorn', x: 27, y: 29, face: 'up', trainer: true },
      {
        id: 'legend_frost',
        x: 20,
        y: 9,
        face: 'down',
        legend: { key: 'articunoRG' },
        showBeaten: 'champion_calder',
        hideFlag: 'legend:legend_frost',
        lines: ['Articuno rests over the frozen falls. Snow drifts from its wings.', 'It turns its cold eyes on you!'],
      },
    ],
    items: [
      { id: 'iceheal', x: 9, y: 34, item: 'iceheal' },
      { id: 'rarecandy', x: 30, y: 15, item: 'rarecandy' },
    ],
    warps: [{ x: 20, y: 39, to: 'route11', tx: 34, ty: 23, face: 'down' }],
  });

  // ---------------------------------------------------------------- Frostmere: a cosy snow town by a frozen lake (gym 8, Ice)
  // Rebuilt 2026-11-28 (Sondre: "bigger towns, more dynamic mapping"; heights as in the Gemini repaints): a town stepped down a
  // snowy valley side from the pass, each level behind a 3-row band of frosted granite with stone stairs. The Pass Landing at the
  // top (the road down from Route 11, the Snow Elder's lodge, the Ice Sculptor's studio and its fenced sculpture yard, the lookout
  // walk along the lip) and, raised above it on its own rise, the ice gym; Hearth Square below (the Victory Road gatehouse on the
  // west road, the Center and Mart, the square with its bonfire and cocoa stand, log homes, the woodyard); and at the foot the
  // Lakeside (a home, the sledding hill with its hop-down ledge, the frozen lake with its fishing holes and the ice fisher's spit).
  maps.frostmere = build({
    scale: 1.25,
    id: 'frostmere',
    name: 'Frostmere',
    w: 54,
    h: 46,
    biome: 'snow',
    weather: 'snow',
    arena: 'mtsilver2',
    fly: { x: 11, y: 26 },
    paint(rect, { blob }) {
      rect('P', 0, 0, 54, 2);
      rect('P', 0, 0, 2, 46);
      rect('P', 52, 0, 2, 46); // the pine woods round the valley
      rect('p', 25, 0, 4, 16); // the road down from the pass (Route 11)
      // the gym's rise (rows 2-9, x 33-51): the ice gym, ice blocks; its face below (rows 10-12), its west side (x 31-32)
      rect('x', 31, 2, 2, 11);
      rect('x', 33, 10, 19, 3);
      rect('=', 39, 10, 3, 3);
      rect('p', 39, 9, 3, 1);
      // the Pass Landing (rows 2-15): the Elder's lodge, the studio, the fenced sculpture yard, the lookout walk along the lip
      rect('P', 2, 2, 3, 3);
      rect('P', 2, 5, 1, 3);
      rect('P', 29, 2, 2, 4);
      rect('P', 20, 2, 4, 2);
      rect('P', 21, 4, 2, 1);
      rect('p', 7, 8, 18, 1);
      rect('p', 2, 13, 26, 1);
      rect('p', 28, 13, 20, 2);
      rect('p', 34, 15, 3, 1);
      rect('f', 6, 9, 10, 1);
      rect('f', 18, 9, 4, 1);
      rect('f', 6, 9, 1, 4);
      rect('f', 21, 9, 1, 4);
      rect('f', 6, 12, 7, 1);
      rect('f', 15, 12, 7, 1); // the sculpture yard's fence (gates north and south)
      rect('x', 2, 16, 50, 3);
      rect('=', 25, 16, 4, 3);
      rect('=', 34, 16, 3, 3);
      // Hearth Square (rows 19-31): the west road to the gate (rows 24-26 at the edge), the Center and Mart, the square across the
      // street, log homes, the woodyard east
      rect('p', 0, 24, 2, 1);
      rect('p', 0, 25, 52, 2);
      rect('Q', 20, 20, 15, 12);
      rect('p', 5, 27, 3, 5);
      rect('f', 44, 20, 8, 1);
      rect('P', 47, 28, 5, 4);
      rect('P', 2, 19, 2, 2);
      rect('x', 2, 32, 50, 3);
      rect('=', 5, 32, 3, 3);
      rect('=', 26, 32, 3, 3);
      // the Lakeside (rows 35-43): a home west, the sledding hill (a shelf under the band: stairs up, a ledge to hop down), the lake
      rect('x', 14, 35, 1, 5);
      rect('x', 24, 35, 1, 3);
      rect('x', 15, 37, 4, 3);
      rect('=', 16, 37, 2, 3);
      rect('L', 19, 37, 5, 1);
      blob('i', 38.5, 38.9, 13.2, 3.0, 11, 0.12);
      rect('.', 19, 42, 33, 2); // the frozen lake, a snow shore south of it
      rect('.', 35, 36, 3, 2);
      rect('.', 36, 38, 1, 1); // the ice fisher's spit
      for (const [x, y] of [
        [36, 39],
        [30, 39],
        [43, 38],
        [47, 40],
        [33, 41],
        [41, 41],
      ])
        rect('w', x, y, 1, 1); // fishing holes
      rect('p', 5, 35, 3, 6);
      rect('p', 8, 40, 3, 1);
      rect('P', 2, 42, 12, 2);
      rect('P', 2, 41, 3, 1);
      rect('P', 14, 42, 4, 2);
      rect('P', 50, 35, 2, 2);
      rect('P', 0, 44, 54, 2);
      rect('S', 24, 4);
      rect('S', 29, 7);
      rect('S', 38, 9);
      rect('S', 7, 24);
      rect('S', 32, 22);
      rect('S', 25, 31);
      rect('S', 13, 7);
      rect('S', 20, 35);
    },
    objects: [
      { kind: 'gym', style: 'ice', x: 36, y: 2, w: 9, h: 7, door: 4 },
      { kind: 'flag', x: 35, y: 8, w: 1, h: 1 },
      { kind: 'flag', x: 45, y: 8, w: 1, h: 1 },
      { kind: 'icecrystal', x: 33, y: 3, w: 1, h: 1 },
      { kind: 'icecrystal', x: 34, y: 6, w: 1, h: 1 },
      { kind: 'icerock', x: 47, y: 4, w: 2, h: 1 },
      { kind: 'icerock', x: 49, y: 7, w: 2, h: 1 },
      { kind: 'icerock', x: 46, y: 9, w: 2, h: 1 },
      { kind: 'icecrystal', x: 50, y: 3, w: 1, h: 1 },
      { kind: 'parkbench', x: 47, y: 2, w: 2, h: 1 },
      // the Pass Landing: the Elder's lodge, the studio, the sculpture yard, the lookout walk
      { kind: 'house', style: 'lodge', x: 14, y: 3, w: 6, h: 4, door: 3, roof: 'snow' },
      { kind: 'house', style: 'lodge', x: 5, y: 3, w: 5, h: 4, door: 2, roof: 'red' },
      { kind: 'icecrystal', x: 8, y: 10, w: 1, h: 1 },
      { kind: 'icerock', x: 10, y: 11, w: 2, h: 1 },
      { kind: 'icecrystal', x: 19, y: 10, w: 1, h: 1 },
      { kind: 'snowman', x: 13, y: 10, w: 1, h: 1 },
      { kind: 'icecrystal', x: 17, y: 11, w: 1, h: 1 },
      { kind: 'parkbench', x: 21, y: 6, w: 2, h: 1 },
      { kind: 'parkbench', x: 5, y: 14, w: 2, h: 1 },
      { kind: 'parkbench', x: 12, y: 14, w: 2, h: 1 },
      { kind: 'parkbench', x: 19, y: 14, w: 2, h: 1 },
      { kind: 'lantern', x: 9, y: 14, w: 1, h: 1 },
      { kind: 'lantern', x: 23, y: 14, w: 1, h: 1 },
      { kind: 'lantern', x: 24, y: 2, w: 1, h: 1 },
      { kind: 'lantern', x: 29, y: 9, w: 1, h: 1 },
      { kind: 'lantern', x: 30, y: 14, w: 1, h: 1 },
      { kind: 'lantern', x: 44, y: 14, w: 1, h: 1 },
      { kind: 'parkbench', x: 48, y: 14, w: 2, h: 1 },
      // Hearth Square: the gatehouse, the Center, the Mart, the bonfire, the cocoa stand, benches, lamps, the well
      { kind: 'house', style: 'gatehouse', x: 2, y: 20, w: 5, h: 4, door: 2, roof: 'slate' },
      { kind: 'flag', x: 2, y: 24, w: 1, h: 1 },
      { kind: 'streetlamp', x: 2, y: 27, w: 1, h: 1 },
      { kind: 'center', x: 8, y: 20, w: 6, h: 5, door: 3 },
      { kind: 'mart', x: 15, y: 21, w: 4, h: 4, door: 2 },
      { kind: 'sparkfire', x: 24, y: 22, w: 1, h: 1 },
      { kind: 'parkbench', x: 21, y: 21, w: 2, h: 1 },
      { kind: 'parkbench', x: 21, y: 23, w: 2, h: 1 },
      { kind: 'parkbench', x: 26, y: 20, w: 2, h: 1 },
      { kind: 'stall', x: 30, y: 22, w: 2, h: 1 },
      { kind: 'steam', x: 31, y: 22, flat: true },
      { kind: 'streetlamp', x: 20, y: 24, w: 1, h: 1 },
      { kind: 'streetlamp', x: 33, y: 24, w: 1, h: 1 },
      { kind: 'streetlamp', x: 20, y: 28, w: 1, h: 1 },
      { kind: 'streetlamp', x: 33, y: 28, w: 1, h: 1 },
      { kind: 'well', x: 29, y: 29, w: 2, h: 1 },
      { kind: 'parkbench', x: 22, y: 29, w: 2, h: 1 },
      { kind: 'house', style: 'lodge', x: 37, y: 21, w: 6, h: 4, door: 3, roof: 'red' },
      { kind: 'crates', x: 44, y: 23, w: 2, h: 1 },
      { kind: 'crates', x: 48, y: 21, w: 2, h: 1 },
      { kind: 'crates', x: 50, y: 23, w: 2, h: 1 },
      { kind: 'house', style: 'lodge', x: 9, y: 27, w: 5, h: 4, door: 2, roof: 'green' },
      { kind: 'snowman', x: 16, y: 28, w: 1, h: 1 },
      { kind: 'house', style: 'lodge', x: 39, y: 27, w: 6, h: 4, door: 3, roof: 'snow' },
      { kind: 'parkbench', x: 36, y: 28, w: 2, h: 1 },
      { kind: 'laundry', x: 45, y: 27, w: 2, h: 1 },
      // the Lakeside: a home, the sledding hill, the fisher's gear and stores, a bench on the shore
      { kind: 'house', style: 'lodge', x: 8, y: 36, w: 5, h: 4, door: 2, roof: 'snow' },
      { kind: 'laundry', x: 2, y: 37, w: 2, h: 1 },
      { kind: 'crates', x: 32, y: 35, w: 2, h: 1 },
      { kind: 'lantern', x: 34, y: 35, w: 1, h: 1 },
      { kind: 'icefishing', x: 37, y: 37, w: 1, h: 1 },
      { kind: 'icefishing', x: 29, y: 38, w: 1, h: 1 },
      { kind: 'parkbench', x: 44, y: 35, w: 2, h: 1 },
      { kind: 'lantern', x: 25, y: 38, w: 1, h: 1 },
      { kind: 'parkbench', x: 21, y: 41, w: 2, h: 1 },
    ],
    npcs: [
      { id: 'frostmere_cocoa', x: 30, y: 21, face: 'down', walk: 'still' },
      { id: 'frostmere_elder', x: 25, y: 22, face: 'left', walk: 'still' },
      { id: 'frostmere_kid', x: 18, y: 30, face: 'left', walk: 'wander' },
      { id: 'frostmere_stone', x: 36, y: 38, face: 'down', walk: 'still' },
      {
        id: 'frostmere_gateguard',
        x: 3,
        y: 27,
        face: 'up',
        walk: 'still',
        sprite: 'npc_policeman',
        name: 'Gate Guard',
        lines: [
          'West of here is the gate to Victory Road. Only trainers with all eight badges go through.',
          'The last one who tried with seven came back wearing a Snorunt as a hat.',
        ],
        says: [
          { if: { badges: 8 }, lines: ['Eight badges. I counted twice. The road west is yours. Good luck up there.'] },
          { if: { beaten: 'champion_calder' }, lines: ["The Champion, through my gate. I'll be telling that one for years."] },
        ],
      },
      {
        id: 'frostmere_skater',
        x: 45,
        y: 39,
        face: 'left',
        walk: 'still',
        sprite: 'npc_lass',
        name: 'Skater',
        lines: [
          'I practise on the lake before the gym opens. Isolde laps me three times a morning.',
          'Inside her gym the whole floor is a rink. You go until something stops you.',
        ],
        says: [{ if: { beaten: 'leader_isolde' }, lines: ['You beat Isolde? On HER ice? I need to sit down. Carefully.'] }],
      },
      {
        id: 'frostmere_glider',
        x: 27,
        y: 4,
        face: 'down',
        walk: 'turn',
        sprite: 'npc_pokefan_m',
        name: 'Glider',
        lines: [
          'I glided down from Highcrest onto the pass, then walked the rest. My knees prefer the gliding.',
          'Frostmere looks like a snow globe from up there.',
        ],
        says: [
          { if: { has: 'skysaddle' }, lines: ['A Sky Saddle! Then you know. Highcrest to the pass in one long breath.'] },
          {
            if: { flag: 'hallOfFame', not: 'legend:legend_storm' },
            lines: [
              'Gliding off Highcrest last week, I heard thunder. Not a cloud in the sky.',
              'It came from the very top of the Spire. I landed early that day.',
            ],
          },
        ],
      }, // (a rumour: secrets.js)
      {
        id: 'frostmere_carver',
        x: 15,
        y: 11,
        face: 'left',
        walk: 'turn',
        sprite: 'npc_artist',
        name: 'Apprentice Carver',
        lines: [
          'Every piece in this yard is ice. They last all year. Up here, so does winter.',
          'The snowman is mine. It is supposed to be a Walrein.',
        ],
        says: [{ if: { beaten: 'leader_isolde' }, lines: ['The master wants to carve you next. Hold still for about a week?'] }],
      },
      {
        id: 'frostmere_sledder',
        x: 21,
        y: 35,
        face: 'down',
        walk: 'wander',
        sprite: 'npc_school_kid_f',
        name: 'Sledder',
        lines: ["Up the steps, then whoosh! Down the drop! You can't climb back up that way, so go round."],
      },
      {
        id: 'frostmere_woodcutter',
        x: 46,
        y: 23,
        face: 'left',
        walk: 'turn',
        sprite: 'npc_gentleman',
        name: 'Woodcutter',
        lines: [
          'Every house in Frostmere burns pine. I split enough for the bonfire every night.',
          'The cocoa stand gets the first armful. Priorities.',
        ],
        says: [
          { if: { badges: 8 }, lines: ['Heading for Victory Road? Take a warm coat. The cave is colder than the lake.'] },
          { if: { beaten: 'champion_calder' }, lines: ['Back from the League, Champion? Sit by the bonfire. Even you look cold.'] },
        ],
      },
    ],
    items: [
      { id: 'nugget', x: 2, y: 11, item: 'nugget', hidden: true },
      { id: 'fullheal', x: 49, y: 36, item: 'fullheal', hidden: true },
    ],
    warps: [
      { x: 11, y: 24, to: 'frostmere_center', tx: 6, ty: 8, face: 'up' },
      { x: 17, y: 24, to: 'frostmere_mart', tx: 5, ty: 7, face: 'up' },
      { x: 40, y: 8, to: 'frostmere_gym', tx: 9, ty: 19, face: 'up' },
      { x: 17, y: 6, to: 'frostmere_house1', tx: 4, ty: 7, face: 'up' },
      { x: 40, y: 24, to: 'frostmere_house2', tx: 4, ty: 7, face: 'up' },
      { x: 10, y: 39, to: 'frostmere_house3', tx: 4, ty: 7, face: 'up' },
    ],
    signs: [
      { x: 7, y: 24, text: ['THE VICTORY ROAD GATE', 'West. Only trainers with all eight badges may pass.'] },
      { x: 24, y: 4, text: ['FROSTMERE', 'Warm hearths by a frozen lake.'] },
      { x: 29, y: 7, text: ['ROUTE 11 "HOARFROST PASS"', 'North, up the road: the pass and Hoarfrost Cavern.'] },
      { x: 38, y: 9, text: ['FROSTMERE GYM', 'Leader: Isolde. "Keep your balance. I won\'t."'] },
      { x: 13, y: 7, text: ['THE ICE STUDIO', 'Carvings and lessons. The yard is open to visitors.'] },
      { x: 25, y: 31, text: ['THE LAKE', 'Down the steps. Frozen all year. Fishing holes are for fishing, not falling.'] },
      { x: 32, y: 22, text: ['HOT COCOA', 'Free for anyone who came down from the pass.'] },
      { x: 20, y: 35, text: ['THE SLED RUN', 'Up the steps, down the drop. One way only!'] },
      { x: 7, y: 6, text: ["The Snow Elder's lodge. The door is locked: he is down by the bonfire."] },
      { x: 4, y: 23, text: ['THE GATEHOUSE', 'The door is locked. The guard is out on the road.'] },
      { x: 11, y: 30, text: ['The door is locked. The smell of soup comes from inside.'] },
      { x: 42, y: 30, text: ['The door is locked. A Snorunt is asleep on the step.'] },
    ],
    north: { to: 'route11', dx: -7 },
    west: {
      to: 'victoryroad',
      dy: 6,
      badges: 8,
      lines: ['A guard stands at the gate.', '"Victory Road is for trainers with all eight badges. Come back when you have them!"'],
    },
  });
  Object.assign(maps, {
    frostmere_center: center('frostmere_center', 'frostmere', 11, 25, 'Frostmere Pokémon Center'),
    frostmere_mart: mart('frostmere_mart', 'frostmere', 17, 25, SHOP_HIGH.concat(['iceheal', 'hotcocoa', 'icestone']), 'Frostmere Mart'),
    // the ice rink: you slide until something stops you
    frostmere_gym: gym('frostmere_gym', 'frostmere', 40, 9, {
      name: 'Frostmere Gym',
      w: 19,
      h: 21,
      floor: 'ice',
      paint: (rect) => {
        rect('i', 1, 3, 17, 14);
        rect('W', 4, 14, 1, 1);
        rect('W', 14, 12, 1, 1);
        rect('W', 3, 8, 1, 1);
        rect('W', 12, 6, 1, 1);
        rect('W', 16, 9, 1, 1);
        rect('W', 7, 4, 1, 1);
        rect('_', 8, 3, 3, 2);
      },
      people: [
        {
          id: 'frostmere_gym_guide',
          x: 5,
          y: 18,
          face: 'right',
          walk: 'still',
          name: 'Gym Guide',
          sprite: 'npc_pokefan_m',
          lines: [
            'Brr! Challenger! Once you step on the ice, you slide until something stops you.',
            "Look for the rough stones before you start. They're your brakes!",
          ],
        }, // (the gym's guide by the door: POST_GYM3.md step 10)
        { id: 'frostmere_gym_aspen', x: 2, y: 17, face: 'right', trainer: true },
        { id: 'frostmere_gym_kip', x: 16, y: 17, face: 'left', trainer: true },
        { id: 'frostmere_gym_frida', x: 15, y: 4, face: 'left', trainer: true },
        { id: 'leader_isolde', x: 9, y: 2, face: 'down', trainer: true },
      ],
    }),
    frostmere_house1: house(
      'frostmere_house1',
      'frostmere',
      17,
      7,
      [{ id: 'frostmere_tutor', x: 7, y: 4, face: 'left', walk: 'still' }],
      'Ice Studio',
      2,
    ),
    frostmere_house2: house(
      'frostmere_house2',
      'frostmere',
      40,
      25,
      [
        {
          id: 'frostmere_house_dad',
          x: 5,
          y: 5,
          face: 'left',
          walk: 'turn',
          sprite: 'npc_gentleman',
          lines: [
            'We keep the fire going day and night. The Snorunt sit closer to it than we do.',
            'Want some soup? No? More for the Snorunt, then.',
          ],
        },
      ],
      'House',
      1,
    ),
    frostmere_house3: house(
      'frostmere_house3',
      'frostmere',
      10,
      40,
      [
        {
          id: 'frostmere_house_girl',
          x: 4,
          y: 5,
          face: 'left',
          walk: 'wander',
          sprite: 'npc_school_kid_f',
          lines: ['Isolde can skate backwards AND battle at the same time.', 'I can only do one. Mostly the falling part.'],
        },
      ],
      'House',
      0,
    ),
  });

  // ---------------------------------------------------------------- Victory Road: the last cave
  maps.victoryroad = build({
    id: 'victoryroad',
    name: 'Victory Road',
    w: 60,
    h: 60,
    area: 'victoryroad',
    biome: 'cave',
    arena: 'cerulean',
    dark: true, // (dark: Flash, REGION step 14)
    paint(rect) {
      rect('C', 0, 0, 60, 60);
      rect('c', 44, 29, 16, 5);
      rect('c', 44, 10, 4, 22);
      rect('c', 26, 10, 20, 4);
      rect('c', 26, 10, 4, 30);
      rect('c', 10, 36, 20, 4);
      rect('c', 10, 18, 4, 22);
      rect('c', 8, 2, 4, 18);
      rect('c', 10, 18, 14, 3);
      rect('c', 32, 40, 20, 12);
      rect('c', 14, 44, 14, 12);
      rect('c', 34, 16, 8, 10);
      rect('c', 49, 4, 8, 8);
      rect('c', 2, 24, 8, 10);
      rect('w', 36, 42, 12, 7);
      rect('w', 16, 47, 8, 5); // the underground lake
      rect('u', 33, 17, 6, 6);
      rect('u', 15, 45, 4, 6);
      rect('u', 50, 5, 6, 5);
      rect('u', 3, 25, 6, 7);
      rect('u', 45, 13, 2, 12);
      rect('u', 27, 24, 2, 10);
      rect('u', 12, 26, 2, 8);
      rect('R', 28, 12, 1, 1);
      rect('R', 11, 30, 1, 1);
      rect('x', 30, 36, 6, 1);
      rect('L', 30, 37, 6, 1);
      rect('D', 10, 0, 1, 1);
      rect('c', 10, 1, 1, 1);
      rect('C', 58, 29, 2, 1);
      rect('C', 58, 33, 2, 1);
      rect('c', 47, 8, 3, 2);
      rect('c', 28, 40, 5, 3);
      rect('c', 36, 14, 2, 2); // (the east mouth: rows 30-32; the chambers' passages)
      // "every field item is needed" (REGION step 14; POST_GYM3.md step 9) along the one way through:
      rect('w', 44, 25, 4, 3); // an underground stream across the east corridor: Surf
      rect('C', 26, 35, 2, 1);
      rect('C', 29, 35, 1, 1);
      rect('R', 28, 35, 1, 1); // a cracked rock in a one-tile gap: the Smash Glove
      rect('C', 10, 21, 2, 1);
      rect('C', 13, 21, 1, 1); // a one-tile gap under a boulder at the top of the west climb: Strength
    },
    objects: [
      { kind: 'crystal', x: 40, y: 18, w: 1, h: 1 },
      { kind: 'crystal', x: 20, y: 52, w: 1, h: 1 },
      { kind: 'crystal', x: 54, y: 9, w: 1, h: 1 },
      { kind: 'stalagmite', x: 48, y: 50, w: 1, h: 1 },
      { kind: 'stalagmite', x: 4, y: 31, w: 1, h: 1 },
      { kind: 'stalagmite', x: 35, y: 50, w: 1, h: 1 },
      { kind: 'stalagmite', x: 22, y: 37, w: 1, h: 1 },
    ],
    npcs: [
      { id: 'vet_rook', x: 52, y: 5, face: 'down', trainer: true, showBeaten: 'champion_calder' },
      { id: 'vet_ines', x: 54, y: 8, face: 'left', trainer: true, showBeaten: 'champion_calder' }, // (the depths: the post-game veterans)
      { id: 'victoryroad_guard', x: 56, y: 29, face: 'left', walk: 'still' },
      { id: 'vr_ace_dorian', x: 45, y: 20, face: 'down', trainer: true },
      { id: 'vr_ace_celeste', x: 36, y: 11, face: 'left', trainer: true },
      { id: 'vr_veteran_orla', x: 27, y: 30, face: 'down', trainer: true },
      { id: 'vr_blackbelt_ryo', x: 18, y: 37, face: 'left', trainer: true },
      { id: 'vr_dragontamer_sorrel', x: 11, y: 24, face: 'down', trainer: true },
      { id: 'rival_6', x: 10, y: 4, face: 'down', trainer: true, hideBeaten: true },
    ],
    items: [
      { id: 'maxrevive', x: 54, y: 6, item: 'maxrevive' },
      { id: 'fullrestore', x: 4, y: 26, item: 'fullrestore' },
      { id: 'maxpotion', x: 50, y: 50, item: 'maxpotion' },
      { id: 'rarecandy', x: 34, y: 24, item: 'rarecandy', hidden: true },
    ],
    warps: [
      {
        x: 10,
        y: 0,
        to: 'crownspire',
        tx: 15,
        ty: 27,
        face: 'up',
        beaten: 'rival_6',
        lines: ["Wren: There you are. I've been waiting.", "Wren: You don't get to the League without going through me. One last time!"],
      },
    ], // (Wren's last battle can't be stepped round: POST_GYM3.md)
    boulders: [{ x: 12, y: 20 }], // (Strength: push it up out of the gap, then go round)
    east: { to: 'frostmere', dy: -6 },
  });

  // ---------------------------------------------------------------- Crown Spire: the League. A lobby, then five rooms climbed in order
  maps.crownspire = build({
    id: 'crownspire',
    name: 'Crown Spire',
    w: 30,
    h: 30,
    indoor: true,
    fill: '_',
    floor: 'center',
    arena: 'championroom',
    paint(rect) {
      rect('W', 0, 0, 30, 2);
      rect('D', 15, 29, 1, 1);
      rect('W', 0, 2, 2, 28);
      rect('W', 28, 2, 2, 28);
      rect('D', 15, 1, 1, 1);
    },
    objects: [
      { kind: 'counter', x: 3, y: 5, w: 7, h: 1 },
      { kind: 'counter', x: 19, y: 5, w: 7, h: 1 },
      { kind: 'statue', x: 12, y: 3, w: 1, h: 1 },
      { kind: 'statue', x: 18, y: 3, w: 1, h: 1 },
      { kind: 'plant', x: 2, y: 27, w: 1, h: 1 },
      { kind: 'plant', x: 27, y: 27, w: 1, h: 1 },
      { kind: 'bench', x: 5, y: 16, w: 2, h: 1 },
      { kind: 'bench', x: 23, y: 16, w: 2, h: 1 },
      { kind: 'rugc', x: 12, y: 18, w: 5, h: 3, flat: true },
      { kind: 'mat', x: 14, y: 29, w: 3, h: 1, flat: true },
      { kind: 'pc', x: 26, y: 2, w: 1, h: 1 },
    ],
    npcs: [
      { id: 'crownspire_nurse', x: 6, y: 4, face: 'down', walk: 'still' },
      { id: 'crownspire_clerk', x: 22, y: 4, face: 'down', walk: 'still' },
      { id: 'crownspire_guard', x: 14, y: 3, face: 'down', walk: 'still' },
      { id: 'crownspire_tutor', x: 4, y: 12, face: 'right', walk: 'still' },
      { id: 'crownspire_fan', x: 24, y: 12, face: 'left', walk: 'turn' },
      { id: 'crownspire_mom', x: 10, y: 22, face: 'right', walk: 'still' },
    ],
    signs: [
      { x: 26, y: 2, pc: true },
      { x: 12, y: 3, text: ['"Those who climb the Crown Spire carry the hopes of all Asterra."'] },
      { x: 18, y: 3, text: ['"Those who climb the Crown Spire carry the hopes of all Asterra."'] },
    ],
    warps: [
      { x: 15, y: 29, to: 'victoryroad', tx: 10, ty: 1, face: 'down' },
      { x: 15, y: 1, to: 'league_petra', tx: 9, ty: 19, face: 'up' },
    ],
  });
  // the five rooms: grand halls, one battle each, the door on to the next behind the trainer, no way back. Each in its member's
  // theme: Petra's stone hall, Morrow's dark hall of candles, Bryn's hall with water channels, Ottilie's dragon temple, the Champion's sky room
  const room = (id, name, { floor, wall, banner, who, next, paint, deco = [] }) =>
    build({
      id,
      name,
      w: 19,
      h: 21,
      indoor: true,
      fill: '_',
      floor,
      wall,
      banner,
      arena: 'championroom',
      paint(rect) {
        rect('W', 0, 0, 19, 2);
        rect('W', 0, 2, 1, 19);
        rect('W', 18, 2, 1, 19);
        if (next) rect('D', 9, 1, 1, 1);
        paint?.(rect);
      },
      objects: [
        { kind: 'carpet', x: 8, y: 19, w: 3, h: 1, flat: true },
        { kind: 'brazier', x: 3, y: 4, w: 1, h: 1 },
        { kind: 'brazier', x: 15, y: 4, w: 1, h: 1 },
        { kind: 'brazier', x: 3, y: 15, w: 1, h: 1 },
        { kind: 'brazier', x: 15, y: 15, w: 1, h: 1 },
        { kind: 'statue', x: 6, y: 3, w: 1, h: 1 },
        { kind: 'statue', x: 12, y: 3, w: 1, h: 1 },
        ...deco,
      ],
      npcs: [{ id: who, x: 9, y: 5, face: 'down', trainer: true }],
      warps: next
        ? [
            {
              x: 9,
              y: 1,
              to: next,
              tx: 9,
              ty: 19,
              face: 'up',
              beaten: who,
              lines: ['The great door is sealed.', 'It opens only for a trainer who has won this hall.'],
            },
          ]
        : [],
    }); // (POST_GYM3.md: no walking past a member)
  Object.assign(maps, {
    league_petra: room('league_petra', "Petra's Stone Hall", {
      floor: 'stone',
      wall: 'stone',
      banner: [150, 120, 80],
      who: 'elite_petra',
      next: 'league_morrow',
      deco: [
        { kind: 'pillar', x: 2, y: 8, w: 1, h: 1 },
        { kind: 'pillar', x: 16, y: 8, w: 1, h: 1 },
        { kind: 'pillar', x: 2, y: 12, w: 1, h: 1 },
        { kind: 'pillar', x: 16, y: 12, w: 1, h: 1 },
        { kind: 'icerock', x: 4, y: 18, w: 2, h: 1 },
        { kind: 'icerock', x: 13, y: 18, w: 2, h: 1 },
      ],
    }),
    league_morrow: room('league_morrow', "Morrow's Candle Hall", {
      floor: 'dark',
      wall: 'dark',
      banner: [120, 60, 160],
      who: 'elite_morrow',
      next: 'league_bryn',
      deco: [
        { kind: 'lantern', x: 2, y: 8, w: 1, h: 1 },
        { kind: 'lantern', x: 16, y: 8, w: 1, h: 1 },
        { kind: 'lantern', x: 2, y: 12, w: 1, h: 1 },
        { kind: 'lantern', x: 16, y: 12, w: 1, h: 1 },
        { kind: 'crystal', x: 4, y: 18, w: 1, h: 1 },
        { kind: 'crystal', x: 14, y: 18, w: 1, h: 1 },
      ],
    }),
    league_bryn: room('league_bryn', "Bryn's Waterfall Hall", {
      floor: 'water',
      wall: 'marble',
      banner: [60, 120, 200],
      who: 'elite_bryn',
      next: 'league_ottilie',
      paint: (rect) => {
        rect('w', 1, 7, 3, 12);
        rect('w', 15, 7, 3, 12);
      },
    }),
    league_ottilie: room('league_ottilie', "Ottilie's Dragon Temple", {
      floor: 'ground',
      wall: 'stone',
      banner: [180, 60, 50],
      who: 'elite_ottilie',
      next: 'league_champion',
      deco: [
        { kind: 'spire', x: 2, y: 9, w: 1, h: 1 },
        { kind: 'spire', x: 16, y: 9, w: 1, h: 1 },
        { kind: 'spire', x: 2, y: 14, w: 1, h: 1 },
        { kind: 'spire', x: 16, y: 14, w: 1, h: 1 },
      ],
    }),
    league_champion: build({
      id: 'league_champion',
      name: "The Champion's Room",
      w: 19,
      h: 21,
      indoor: true,
      fill: '_',
      floor: 'marble',
      wall: 'marble',
      banner: [240, 200, 72],
      arena: 'championroom',
      paint(rect) {
        rect('W', 0, 0, 19, 2);
        rect('W', 0, 2, 1, 19);
        rect('W', 18, 2, 1, 19);
        rect('w', 1, 9, 2, 8);
        rect('w', 16, 9, 2, 8);
      },
      objects: [
        { kind: 'carpet', x: 8, y: 19, w: 3, h: 1, flat: true },
        { kind: 'statue', x: 4, y: 3, w: 1, h: 1 },
        { kind: 'statue', x: 14, y: 3, w: 1, h: 1 },
        { kind: 'flag', x: 6, y: 4, w: 1, h: 1 },
        { kind: 'flag', x: 12, y: 4, w: 1, h: 1 },
        { kind: 'brazier', x: 3, y: 6, w: 1, h: 1 },
        { kind: 'brazier', x: 15, y: 6, w: 1, h: 1 },
        { kind: 'brazier', x: 3, y: 18, w: 1, h: 1 },
        { kind: 'brazier', x: 15, y: 18, w: 1, h: 1 },
        { kind: 'pillar', x: 5, y: 12, w: 1, h: 1 },
        { kind: 'pillar', x: 13, y: 12, w: 1, h: 1 },
      ],
      npcs: [
        { id: 'champion_calder', x: 9, y: 5, face: 'down', trainer: true },
        {
          id: 'league_hof',
          x: 7,
          y: 4,
          face: 'down',
          walk: 'still',
          showBeaten: 'champion_calder',
          sprite: 'turo',
          name: 'Prof. Alden',
          scene: 'hof',
        },
      ],
    }), // (the Hall of Fame, then home: ow.js runScene('hof'))
  });
  return maps;
}
