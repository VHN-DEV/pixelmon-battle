// Adventure maps: the region's south and west (docs/adventure/REGION.md): Echo Hollow, Route 3 "Breezeway Fields", Mossgrove
// Woods, Fenmoor, Route 4 "Rainmere Marsh", Route 5 "Gullwing Coast", Saltreach City, Route 6 "Brine Channel", the Sunken Reef,
// Pearlcove, Route 7 "Sunscour Desert", the Dune Ruins and Thornwick, with their gyms, Centers, Marts and houses. No imports:
// maps.js calls this with its helpers { build, center, mart, gym } and adds what it returns to MAPS. Tiles: docs/adventure/CONTRACT.md.
//
// Connections (both sides agree):  corriden east <-> route3 west (dy 8 / -8)   route3 east <-> mossgrove west (dy 6 / -6)
//   mossgrove east (the stone bridge, rows 4-6) <-> fenmoor west (rows 26-28; dy 22 / -22)   fenmoor south <-> route4 north (dx -6 / 6)
//   route4 south <-> route5 north (dx -10 / 10)   route5 east <-> saltreach west (dy 4 / -4)   saltreach south <-> route6 north (by sea, dx 6 / -6)
//   route6 west <-> pearlcove east (by sea, dy -10 / 10)   route6 dark water 'h' -> sunkenreef (same tile; light sand patches warp back up)
//   saltreach east <-> route7 west (dy 30 / -30)   route7 north <-> thornwick south (dx -22 / 22)   thornwick north -> route8 (dx 0)
//   route2's cave mouth <-> echohollow (10,23)   thornwick's ruin gate (37,19) <-> duneruins (20,39)
export default function southMaps({ build, center, mart, gym }) {
  // ---------------------------------------------------------------- drawing helpers (all deterministic)
  // a number in [0, 1) from two integers and a seed: the same input always gives the same number
  const hash = (x, y, seed) => {
    let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed | 0, 1442695041)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  // smooth noise along a line, in [0, 1): a hashed value every period steps, eased between them (smoothstep)
  const smoothNoise = (i, seed, period = 3) => {
    const cell = Math.floor(i / period),
      fraction = i / period - cell,
      eased = fraction * fraction * (3 - 2 * fraction),
      start = hash(cell, 7, seed),
      end = hash(cell + 1, 7, seed);
    return start + (end - start) * eased;
  };
  // a ragged band along one side: tree lines, cliffs, shores. side n/s/w/e, from a0 to a1 along it, `at` = the outer row/column
  const raggedBand = (rect, tile, side, a0, a1, at, base, vary, seed = 1) => {
    for (let i = a0; i < a1; i++) {
      const depth = base + Math.round(smoothNoise(i, seed) * vary);
      if (side === 'n') rect(tile, i, at, 1, depth);
      else if (side === 's') rect(tile, i, at - depth + 1, 1, depth);
      else if (side === 'w') rect(tile, at, i, depth, 1);
      else rect(tile, at - depth + 1, i, depth, 1);
    }
  };
  // an irregular round patch (ponds, grass, clearings, islands)
  const blob = (rect, tile, cx, cy, rx, ry, seed = 1, jitter = 0.35) => {
    for (let y = Math.ceil(cy - ry); y <= Math.floor(cy + ry); y++) {
      const relativeY = (y - cy) / (ry + 0.5);
      if (Math.abs(relativeY) >= 1) continue;
      const halfWidth = (rx + 0.5) * Math.sqrt(1 - relativeY * relativeY) * (1 - jitter / 2 + jitter * smoothNoise(y + 40, seed, 2)),
        offset = (smoothNoise(y, seed + 9, 3) - 0.5) * jitter * rx;
      const x0 = Math.round(cx + offset - halfWidth),
        x1 = Math.round(cx + offset + halfWidth) - 1;
      if (x1 >= x0) rect(tile, x0, y, x1 - x0 + 1, 1);
    }
  };
  // a path through points (diagonal stretches become staircases the painter rounds off); w = its width
  const trail = (rect, tile, pts, w = 2) => {
    for (let k = 1; k < pts.length; k++) {
      const [x0, y0] = pts[k - 1],
        [x1, y1] = pts[k],
        steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
      for (let i = 0; i <= steps; i++) rect(tile, Math.round(x0 + ((x1 - x0) * i) / steps), Math.round(y0 + ((y1 - y0) * i) / steps), w, w);
    }
  };
  // a path cut through woods: open ground either side of it
  const lane = (rect, pts, w = 2, margin = 1, tile = 'p', open = '.') => {
    trail(
      rect,
      open,
      pts.map(([x, y]) => [x - margin, y - margin]),
      w + margin * 2,
    );
    trail(rect, tile, pts, w);
  };
  // shorthands for the objects, trainers and people of the maps below (more: any other fields)
  const makeObject = (kind, x, y, w = 1, h = 1, more) => ({ kind, x, y, w, h, ...more });
  const makeTrainer = (id, x, y, face, more) => ({ id, x, y, face, trainer: true, ...more }); // a trainer
  const makeNpc = (id, x, y, face, walk = 'still', more) => ({ id, x, y, face, walk, ...more }); // a person
  // a sign that reads one line (a locked door's)
  const locked = (x, y, what = 'The door is locked.') => ({ x, y, text: [what] });
  // interiors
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
  // a house inside: a 9x9 room whose door leads back to (ex, ey) in town; furnitureLayout picks one of the four furnished rooms
  // below (OWN_ROOMS first); extra: more fields for build(), extra.more more objects
  const house = (id, town, ex, ey, npcs, name = 'House', furnitureLayout = 0, extra = {}) =>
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
      // (2026-12-06: furniture at the size of the people who live here, roomart.js; four rooms, each filled. Row 2 is against the back
      //  wall; the middle of the floor stays open for whoever lives here.)
      objects: (
        OWN_ROOMS[id] ||
        [
          [
            makeObject('shelf', 0, 2, 2, 1),
            makeObject('tv', 3, 2, 2, 1),
            makeObject('table', 2, 4, 2, 1),
            makeObject('plant', 8, 2),
            makeObject('sofa', 0, 6, 2, 1),
            makeObject('rug', 5, 6, 2, 1, { flat: true }),
          ],
          [
            makeObject('tv', 0, 2, 2, 1),
            makeObject('shelf', 3, 2, 2, 1),
            makeObject('bed', 7, 2, 2, 2),
            makeObject('rug', 2, 5, 2, 1, { flat: true }),
            makeObject('table', 6, 7, 2, 1),
            makeObject('plant', 8, 6),
            makeObject('vase', 6, 2),
          ],
          [
            makeObject('shelf', 6, 2, 2, 1),
            makeObject('bench', 0, 5, 3, 1),
            makeObject('plant', 0, 2),
            makeObject('fireplace', 2, 2, 2, 1),
            makeObject('table', 4, 4, 2, 1),
            makeObject('vase', 8, 2),
          ],
          [
            makeObject('shelfl', 0, 2, 3, 1),
            makeObject('table', 5, 6, 2, 1),
            makeObject('plant', 8, 3),
            makeObject('plant', 0, 6),
            makeObject('sofa', 4, 2, 2, 1),
            makeObject('vase', 7, 2),
            makeObject('rug', 1, 4, 2, 1, { flat: true }),
          ],
        ][furnitureLayout % 4]
      ).concat([makeObject('mat', 3, 8, 2, 1, { flat: true })], extra.more || []), // (extra.more: a room's own extra pieces)
      npcs,
      warps: [{ x: 4, y: 8, to: town, tx: ex, ty: ey, face: 'down' }],
      ...extra,
    });
  // a Pokémon Center and a Mart (maps.js center() and mart()) with their own nurse and clerk
  const centerWithNurse = (id, town, ex, ey, name, nurse) => {
    const map = center(id, town, ex, ey, name);
    map.npcs[0] = makeNpc(nurse, 6, 2, 'down');
    return map;
  };
  const martWithClerk = (id, town, ex, ey, items, name, clerk) => {
    const map = mart(id, town, ex, ey, items, name);
    map.npcs[0] = makeNpc(clerk, map.npcs[0].x, map.npcs[0].y, 'down');
    return map;
  }; // (where mart() puts its clerk, behind the counter: the fixed 3,3 was inside the two-tile counter, blind judge 2026-12-06)
  const guide = (id, x, y, lines) => ({ id, x, y, face: 'right', walk: 'still', name: 'Gym Guide', sprite: 'npc_pokefan_m', lines });
  // the maps built here, by id: returned to maps.js, which adds them to MAPS
  const maps = {};

  // ================================================================ Echo Hollow: a small cave off Route 2
  maps.echohollow = build({
    scale: 1.25,
    id: 'echohollow',
    name: 'Echo Hollow',
    w: 30,
    h: 24,
    area: 'echohollow',
    biome: 'cave',
    arena: 'stevencave',
    fill: 'C',
    paint(rect) {
      blob(rect, 'c', 15, 12, 12, 9, 3, 0.25);
      blob(rect, 'c', 7, 17, 5, 4, 4);
      blob(rect, 'c', 23, 7, 5, 4, 5);
      blob(rect, 'c', 6, 6, 4, 3, 6);
      rect('c', 9, 19, 3, 4);
      rect('D', 10, 23, 1, 1); // the way out (south)
      blob(rect, 'C', 15, 11, 3, 2, 7, 0.5);
      rect('C', 15, 9, 1, 1); // the rock pillar in the middle (the loop runs round it)
      blob(rect, 'u', 6, 7, 3, 2, 8);
      blob(rect, 'u', 22, 15, 3, 2, 9);
      blob(rect, 'u', 21, 5, 3, 1, 10);
      blob(rect, 'u', 9, 13, 2, 2, 11);
      blob(rect, 'w', 25, 8, 2, 2, 12, 0.2); // a shallow pool in the corner
      blob(rect, 'C', 3, 14, 1, 1, 13);
      rect('C', 13, 3, 4, 2);
      rect('C', 27, 13, 2, 3);
      rect('S', 12, 20);
      // (cave benchmark 2026-11-27) a raised rock shelf in the north-west with stone stairs up, a worn path winding round the pillar
      // (cave review) a real raised shelf: a rock block 3 deep along the west wall, stairs cut into its south face up to its top
      rect('x', 2, 9, 7, 3);
      rect('x', 3, 8, 5, 1);
      rect('c', 3, 6, 4, 2);
      rect('=', 5, 10, 2, 2);
      rect('c', 5, 8, 2, 2);
      trail(
        rect,
        'p',
        [
          [10, 23],
          [10, 19],
          [9, 15],
          [10, 12],
          [12, 8],
          [17, 6],
          [22, 9],
          [23, 14],
          [20, 18],
          [14, 19],
          [10, 19],
        ],
        2,
      );
      rect('D', 10, 23, 1, 1);
      rect('D', 17, 3, 1, 1); // (world life) the dark crack in the north wall: the Crystal Grotto, with a light
    },
    objects: [
      makeObject('lightshaft', 15, 15),
      makeObject('lightshaft', 6, 6),
      makeObject('stalagmite', 19, 19),
      makeObject('stalagmite', 26, 17),
      makeObject('stalagmite', 10, 4),
      makeObject('crystal', 24, 11),
      makeObject('crystal', 18, 3),
      makeObject('crystal', 5, 19),
      makeObject('stalagmite', 20, 12),
      makeObject('stalagmite', 6, 13),
      makeObject('crystal', 3, 16),
      makeObject('cavemouth', 17, 3),
    ],
    npcs: [
      makeTrainer('echohollow_hiker_dale', 7, 16, 'right'),
      makeTrainer('echohollow_picnicker_rue', 21, 9, 'down'), // (playtest 2026-11-27: the cave was empty, and the gym guide sends you here for Rock types)
      // world life (docs/adventure/WORLD_LIFE.md): people whose lines follow the story
      makeNpc('echohollow_listener', 28, 12, 'left', 'turn', {
        name: 'Dr. Ilse',
        sprite: 'npc_psychic', // a sound scientist: the Harness "quiet" is soaking up the echoes
        lines: [
          'Shh. I study echoes. Echo Hollow used to answer twelve times. This month it only answers four.',
          "It's as if something out there is soaking the sound up. Like a sponge. A big, grey sponge.",
        ],
        says: [
          {
            if: { beaten: 'calm_grunt_w2' },
            lines: [
              'The day the big windmill on Breezeway Fields turned again, the echoes jumped from four to nine!',
              'Wind and sound are cousins, you know. Whoever stopped that wheel was stealing both.',
            ],
          },
          {
            if: { badges: 4 },
            lines: [
              "Feel that cold draught by the north wall? There's a crack there. It goes somewhere big. I can hear it.",
              "Far too dark for me. But you carry a light now, don't you?",
            ],
          },
          {
            if: { flag: 'pick:echohollow_crystal:echohollow_crystal_stardust' },
            lines: [
              'You went in the crack?! What did it sound like? ...It SANG? Crystals that sing!',
              'Twelve echoes, I bet. Twelve! I knew it. My paper writes itself.',
            ],
          },
        ],
      }),
      makeNpc('echohollow_shout_kid', 14, 21, 'up', 'turn', {
        name: 'Tobin',
        sprite: 'npc_school_kid_m', // practising his shout
        lines: ['HELLOOO! ...hellooo... hellooo...', "I'm practising my shout. When I'm a famous trainer I'll need a really big \"GO!\""],
        says: [
          {
            if: { beaten: 'echohollow_picnicker_rue' },
            lines: ["Did Rue's Whismur scream at you too?", 'My ears are STILL going "eeeee". Is that an echo or is that just me now?'],
          },
          { if: { badges: 2 }, lines: ['TWO BADGES! ...two badges... two badges...', 'See? Even the cave is impressed.'] },
          {
            if: { badges: 8 },
            lines: [
              "CHAMPION... no wait, you're not one yet. ...not yet... not yet...",
              'Ha! The cave says "not yet". Go on, prove it wrong!',
            ],
          },
          { if: { beaten: 'champion_calder' }, lines: ['CHAMPION! ...champion... CHAMPION!', 'See? The cave finally agrees.'] },
        ],
      }),
      makeNpc('echohollow_quitter', 4, 4, 'down', 'still', {
        name: 'Fenn',
        sprite: 'npc_harness_grunt',
        showBeaten: 'calm_grunt_w2', // a Team Harness grunt who walked out after the windmill
        lines: [
          "...Oh. It's you. The windmill kid.",
          'I quit, okay? After you beat us I came in here to think. The cave keeps saying "everyone works" back at me. In MY voice.',
          "Turns out I don't like how that sounds.",
        ],
        says: [
          {
            if: { beaten: 'calm_dree_1' },
            lines: [
              'You beat Admin Sable too? At the weather tower?',
              'Sable was the one who said I\'d "make a fine part". A part! Like a gear!',
              "...Thanks. Really. Don't tell anyone I said that. The echoes already know.",
            ],
          },
          {
            if: { badges: 8 },
            lines: [
              "I give tours of Echo Hollow now. It's free. Nobody comes.",
              "You can be my first. ...This is a rock. That's also a rock. Tour over. Five stars?",
            ],
          },
        ],
      }),
    ],
    items: [
      { id: 'escaperope', x: 11, y: 6, item: 'escaperope' },
      { id: 'rarecandy', x: 15, y: 8, item: 'rarecandy', hidden: true },
      { id: 'echohollow_hidden_pool', x: 28, y: 7, item: 'stardust', hidden: true }, // round the far side of the pool
      { id: 'echohollow_hidden_shelf', x: 1, y: 9, item: 'superpotion', hidden: true }, // the slot between the west wall and the rock shelf
      { id: 'echohollow_hidden_nook', x: 1, y: 18, item: 'repel', hidden: true },
    ], // the south-west nook behind the crystal
    signs: [
      { x: 12, y: 20, text: ['ECHO HOLLOW', '...ECHO... echo... echo...'] },
      {
        x: 24,
        y: 11,
        text: [
          'A smooth pale stone hums softly. People call it the echo stone.',
          'You say your name into it...',
          '"{player}..."   "...{player}..."   "......{player}!"',
          'It says it back three times, and each time it sounds a little more impressed.',
        ],
      },
    ], // (an easter egg: the echo stone)
    warps: [
      { x: 10, y: 23, to: 'route2', tx: 36, ty: 4, face: 'down' },
      {
        x: 17,
        y: 3,
        to: 'echohollow_crystal',
        tx: 7,
        ty: 9,
        face: 'up',
        needs: 'flash',
        lines: ['A cold draught blows out of a crack in the rock.', 'It is pitch black in there. A light would help...'],
      },
    ],
  });
  // the Crystal Grotto (world life): behind Echo Hollow's dark crack, a room of singing crystals. Needs the Glow Lantern (Flash).
  maps.echohollow_crystal = build({
    id: 'echohollow_crystal',
    name: 'Crystal Grotto',
    w: 15,
    h: 11,
    area: 'echohollow_crystal',
    biome: 'cave',
    arena: 'stevencave',
    fill: 'C',
    paint(rect) {
      blob(rect, 'c', 7, 5, 6, 3.4, 61, 0.15);
      rect('c', 6, 7, 3, 3);
      rect('D', 7, 10, 1, 1);
      blob(rect, 'u', 4, 4, 1.5, 1, 62);
      blob(rect, 'u', 10, 6, 1.5, 1, 63);
      rect('C', 0, 0, 1, 11);
    },
    objects: [
      makeObject('crystal', 7, 2),
      makeObject('crystal', 3, 3),
      makeObject('crystal', 11, 3),
      makeObject('crystal', 2, 6),
      makeObject('crystal', 12, 6),
      makeObject('crystal', 9, 7),
      makeObject('lightshaft', 7, 5),
    ],
    items: [
      { id: 'echohollow_crystal_stardust', x: 4, y: 6, item: 'stardust', n: 2 },
      { id: 'echohollow_crystal_hidden', x: 12, y: 4, item: 'rarecandy', hidden: true },
    ],
    signs: [
      {
        x: 7,
        y: 2,
        text: [
          'A great crystal, taller than you. You tap it.',
          'It rings a clear, high note... and every crystal in the room answers, one after another.',
          'Twelve echoes. You count them.',
        ],
      },
      {
        x: 11,
        y: 3,
        text: [
          'Someone has scratched letters into the crystal:',
          '"WREN WAS HERE. FIRST."',
          'Under it, smaller: "(tell {player} I was first)"',
        ],
      }, // (an easter egg: the rival got here before you)
      { x: 2, y: 6, text: ["Your reflection in the crystal is holding up a Champion's trophy.", "...You blink. It's just you again."] },
    ],
    warps: [{ x: 7, y: 10, to: 'echohollow', tx: 17, ty: 4, face: 'down' }],
  });

  // ================================================================ Route 3 "Breezeway Fields": windmills on a gentle hill
  maps.route3 = build({
    scale: 1.25,
    id: 'route3',
    name: 'Route 3',
    w: 60,
    h: 30,
    area: 'route3',
    arena: 'route30',
    paint(rect) {
      raggedBand(rect, 'T', 'n', 0, 60, 0, 2, 3, 11);
      raggedBand(rect, 'T', 's', 0, 60, 29, 2, 3, 12);
      raggedBand(rect, 'T', 'w', 0, 30, 0, 1, 2, 13);
      raggedBand(rect, 'T', 'e', 0, 30, 59, 1, 2, 14);
      // the hill: low cliffs on its sides, a ledge along its foot (hop down), the fork path climbs through the gap
      rect('T', 16, 3, 2, 8);
      rect('T', 15, 4, 1, 4);
      rect('T', 45, 3, 2, 8);
      rect('T', 47, 5, 1, 4);
      rect('L', 18, 10, 11, 1);
      rect('L', 32, 10, 13, 1);
      rect('T', 16, 10, 2, 1);
      rect('T', 45, 10, 2, 1);
      rect('x', 17, 9, 1, 2);
      rect('x', 45, 9, 1, 2);
      blob(rect, ',', 24, 8, 2, 1, 15);
      blob(rect, ',', 37, 8, 3, 1, 16);
      blob(rect, ',', 42, 5, 1, 1, 17);
      // tall grass
      blob(rect, 'g', 7, 7, 4, 3, 18);
      blob(rect, 'g', 10, 10, 3, 2, 19);
      blob(rect, 'g', 7, 25, 5, 2, 20);
      blob(rect, 'g', 14, 23, 3, 3, 21);
      blob(rect, 'g', 24, 23, 5, 2, 22);
      blob(rect, 'g', 30, 25, 3, 2, 23);
      blob(rect, 'g', 51, 6, 4, 3, 24);
      blob(rect, 'g', 54, 9, 3, 2, 25);
      // the side meadow, ringed by trees, a small tree (Cut) in its gate
      blob(rect, 'T', 50, 23, 8, 6, 26, 0.15);
      blob(rect, '.', 50, 23, 6, 4, 27, 0.15);
      blob(rect, 'g', 51, 24, 4, 2, 28);
      rect('.', 50, 17, 1, 1);
      rect('t', 50, 18, 1, 1);
      blob(rect, 'w', 38, 22, 3, 2, 29, 0.2);
      rect('T', 35, 11, 3, 2);
      rect('T', 4, 12, 2, 1);
      rect('T', 23, 11, 1, 1);
      blob(rect, ',', 4, 15, 2, 1, 30);
      blob(rect, ',', 34, 21, 2, 1, 31);
      blob(rect, ',', 21, 19, 2, 1, 32);
      rect('T', 13, 26, 2, 2);
      rect('T', 33, 26, 2, 2);
      rect('T', 2, 3, 2, 2);
      rect('T', 56, 26, 2, 2);
      // the road east, and the fork up to the big windmill
      trail(
        rect,
        'p',
        [
          [0, 18],
          [11, 18],
          [15, 14],
          [27, 14],
          [31, 16],
          [41, 16],
          [45, 14],
          [59, 14],
        ],
        3,
      );
      trail(
        rect,
        'p',
        [
          [29, 14],
          [29, 11],
          [30, 8],
          [30, 6],
        ],
        2,
      );
      rect('p', 30, 5, 1, 1);
      rect('.', 0, 18, 2, 3);
      rect('S', 4, 17);
      rect('S', 28, 8);
      rect('S', 55, 12);
      rect('f', 22, 8, 5, 1);
    },
    objects: [
      makeObject('bighouse', 27, 2, 6, 4, { door: 3, roof: 'red' }), // the big windmill (door 30,5)
      makeObject('windmill', 21, 6, 2, 2),
      makeObject('windmill', 40, 5, 2, 2), // two small windmills
      makeObject('reeds', 34, 22),
      makeObject('reeds', 34, 20),
      makeObject('reeds', 40, 24),
      makeObject('pondlily', 37, 22, 2, 1, { flat: true }),
    ],
    npcs: [
      makeTrainer('route3_jogger_milo', 8, 16, 'down'),
      makeTrainer('route3_youngster_cal', 20, 12, 'down'),
      makeTrainer('route3_lass_wynne', 24, 19, 'up'),
      makeTrainer('route3_pokefan_greta', 37, 19, 'up'),
      makeTrainer('route3_artist_paz', 33, 8, 'left'),
      makeNpc('route3_miller', 32, 6, 'left', 'turn', { showBeaten: 'calm_grunt_w2' }),
      makeNpc('route3_miller_worried', 32, 6, 'left', 'turn', { hideWhenBeaten: 'calm_grunt_w2' }),
      // world life (docs/adventure/WORLD_LIFE.md): the Day-Care family and a farmer, whose lines follow the story
      makeNpc('route3_daycare_man', 32, 12, 'down', 'still', {
        name: 'Day-Care Man',
        sprite: 'npc_gentleman',
        lines: [
          'My wife runs the Day-Care. I mostly run after our daughter, Clover.',
          'She found a "moon rock" up in the gap in the trees, at the very top of the west field. Then she lost it up there again. Of course.',
        ],
        says: [
          {
            if: { beaten: 'calm_grunt_w2' },
            lines: [
              'Hear that? Whoosh, whoosh. The big windmill is turning again.',
              'Every Pokémon in our care perked right up. Clover says it was you. ...Was it you?',
            ],
          },
          {
            if: { flag: 'pick:route3:route3_hidden_moonstone' },
            lines: [
              "You found Clover's moon rock? That's a real Moon Stone, you know. Keep it.",
              'She\'s forgotten all about it anyway. Now it\'s "Eevee this, Eevee that" from dawn to dusk.',
            ],
          },
          {
            if: { badges: 8 },
            lines: [
              'Eight badges! A trainer like you left a Pokémon with us once, years ago. Came back a Champion.',
              "...It was my wife. She doesn't talk about it. She says the Day-Care is harder.",
            ],
          },
        ],
      }),
      makeNpc('route3_daycare_girl', 34, 13, 'left', 'turn', {
        name: 'Clover',
        sprite: 'npc_school_kid_f', // a show-me quest (the server reads her gift from world.js NPCS)
        give: { item: 'waterstone', n: 1, flag: 'show_eevee_daycare', need: { mon: 'eevee' } },
        lines: [
          "I'm Clover! Mum and Dad look after everybody's Pokémon. But we've NEVER had an Eevee.",
          'Have you got an Eevee? Can I see it? Pleeease?',
        ],
        need: ['No Eevee? ...Okay. Dad says they hide in the tall grass on Hollow Way, back past Corriden.'],
        after: [
          "It's SO fluffy! And it can turn into seven different things! Or eight! I forget!",
          'Keep that stone. Dad says it makes some water Pokémon evolve. Not Eevee, though. Eevee is perfect already.',
        ],
      }),
      makeNpc('route3_farmer', 26, 17, 'up', 'turn', {
        name: 'Farmer Esk',
        sprite: 'npc_pokefan_m',
        lines: [
          'No wind in the big windmill, no flour. No flour, no bread. No bread, no farmer Esk.',
          "And my Miltank won't give milk when she's fretting. Everybody's fretting.",
        ],
        says: [
          {
            if: { beaten: 'calm_grunt_w2' },
            lines: [
              "The sails are turning! I could kiss that windmill. I won't. Hobb is very protective of it.",
              "Folk say a young trainer chased the grey coats out. Bread's on me next time you pass.",
            ],
          },
          {
            if: { badges: 2 },
            lines: [
              "Two badges? Then you've met Bram's bugs in Fenmoor.",
              'They ate my cabbages once. All of them. In one night. I respect it, honestly.',
            ],
          },
          {
            if: { beaten: 'calm_dree_1' },
            lines: [
              'The rain came back over Rainmere and my wheat is standing tall again.',
              "Grey coats stealing the wind, grey coats stealing the rain... What's next, the sunshine?",
            ],
          },
        ],
      }),
    ],
    items: [
      { id: 'greatball', x: 53, y: 24, item: 'greatball' },
      { id: 'superpotion', x: 26, y: 6, item: 'superpotion' },
      { id: 'route3_hidden_moonstone', x: 9, y: 2, item: 'moonstone', hidden: true }, // Clover's "moon rock", in the gap at the top of the west field
      { id: 'route3_hidden_corner', x: 2, y: 5, item: 'repel', hidden: true }, // the west field's far corner
      { id: 'route3_hidden_pond', x: 42, y: 20, item: 'netball', hidden: true },
    ], // the pond's east bank
    signs: [
      { x: 4, y: 17, text: ['ROUTE 3 "BREEZEWAY FIELDS"', 'West: Corriden City.  East: Mossgrove Woods.'] },
      { x: 28, y: 8, text: ['THE BIG WINDMILL', 'It grinds the grain for all of Corriden. The sails have stopped...'] },
      { x: 55, y: 12, text: ['MOSSGROVE WOODS AHEAD', 'Stay on the trail!'] },
      locked(21, 7, 'The small mill is locked. Its sails creak in the breeze.'),
      locked(41, 6, 'The small mill is locked. Its sails creak in the breeze.'),
      {
        x: 23,
        y: 11,
        text: [
          'A heart is carved into the bark: "HOBB + MAE".',
          'Under it, newer: "the summer the big wheel went up".',
          'And under that, in a kid\'s wobbly letters: "CLOVER + EEVEE (soon)".',
        ],
      },
    ], // (an easter egg: the old tree)
    warps: [{ x: 30, y: 5, to: 'route3_windmill', tx: 5, ty: 7, face: 'up' }],
    west: { to: 'corriden', dy: 11 },
    east: { to: 'mossgrove', dy: 6 },
    south: { to: 'sparkfield', dx: -5 },
    carve: [['.', 23, 20, 2, 10]], // (type homes: Sparkfield south)
  });
  // inside the big windmill: the Harness Clamp locking the gears, two grunts
  maps.route3_windmill = build({
    id: 'route3_windmill',
    name: 'Big Windmill',
    w: 11,
    h: 9,
    indoor: true,
    onEnter: 'calmWindmill',
    fill: '_',
    floor: 'ground',
    room: 'mill',
    gapX: 80, // (a replica of Gemini's room, Sondre 2026-11-30)
    paint(rect) {
      rect('W', 0, 0, 11, 2);
      rect('D', 5, 8, 1, 1);
    },
    objects: [
      makeObject('machine', 4, 2, 4, 1),
      makeObject('sacks', 0, 2, 2, 1),
      makeObject('toolrack', 9, 2, 2, 1),
      makeObject('table', 1, 6, 2, 1),
      makeObject('mat', 4, 8, 3, 1, { flat: true }),
    ], // (machine: the gear and the axle running on to column 8)
    npcs: [makeTrainer('calm_grunt_w1', 5, 4, 'down'), makeTrainer('calm_grunt_w2', 8, 5, 'left')],
    signs: [
      {
        x: 4,
        y: 2,
        text: ['A steel clamp is locked round the gears: the "Harness Clamp".', 'A Team Harness sticker on it says: "EVERYONE WORKS."'],
      },
      { x: 5, y: 2, text: ['The clamp holds fast. The great wheel does not turn.'] },
    ],
    warps: [{ x: 5, y: 8, to: 'route3', tx: 30, ty: 6, face: 'down' }],
  });

  // ================================================================ Mossgrove Woods: winding trails between big old trees
  maps.mossgrove = build({
    scale: 1.25,
    id: 'mossgrove',
    name: 'Mossgrove Woods',
    w: 48,
    h: 40,
    area: 'mossgrove',
    biome: 'woods',
    arena: 'ilexshrine',
    fill: 'T',
    paint(rect) {
      // clearings
      blob(rect, '.', 6, 21, 6, 4, 31, 0.25);
      blob(rect, '.', 22, 22, 8, 6, 32, 0.25);
      blob(rect, '.', 17, 8, 7, 5, 33, 0.25);
      blob(rect, '.', 35, 12, 5, 5, 34, 0.25);
      blob(rect, '.', 33, 31, 8, 5, 35, 0.25);
      blob(rect, '.', 11, 31, 6, 5, 36, 0.25);
      blob(rect, '.', 30, 4, 4, 2, 37);
      blob(rect, '.', 6, 8, 4, 3, 38, 0.25);
      blob(rect, '.', 22, 35, 4, 2, 39);
      // the stream from the north, the pool it ends in, open banks
      trail(
        rect,
        '.',
        [
          [38, 0],
          [39, 3],
          [39, 9],
          [41, 13],
          [43, 15],
        ],
        4,
      );
      blob(rect, '.', 44, 18, 4, 4, 40);
      trail(
        rect,
        'w',
        [
          [39, 0],
          [40, 3],
          [40, 9],
          [42, 13],
          [44, 15],
        ],
        2,
      );
      blob(rect, 'w', 45, 18, 2, 2, 41, 0.2);
      // tall grass in the clearings
      blob(rect, 'g', 18, 24, 3, 2, 42);
      blob(rect, 'g', 27, 20, 2, 2, 43);
      blob(rect, 'g', 14, 7, 3, 2, 44);
      blob(rect, 'g', 36, 14, 2, 2, 45);
      blob(rect, 'g', 6, 8, 2, 1, 46);
      blob(rect, 'g', 31, 33, 4, 2, 47);
      blob(rect, 'g', 39, 30, 2, 2, 48);
      blob(rect, 'g', 11, 33, 3, 2, 49);
      blob(rect, 'g', 4, 23, 2, 1, 50);
      blob(rect, 'g', 21, 36, 2, 1, 51);
      // the trails: west gate -> the central clearing -> north -> over the stone bridge east; loops south-east and south-west
      lane(rect, [
        [0, 20],
        [7, 20],
        [11, 23],
        [16, 23],
        [21, 20],
        [21, 15],
        [19, 11],
        [22, 7],
        [28, 5],
        [34, 4],
      ]);
      lane(rect, [
        [24, 22],
        [29, 27],
        [34, 29],
        [38, 26],
        [38, 17],
        [36, 13],
        [37, 9],
        [37, 6],
      ]);
      lane(rect, [
        [11, 24],
        [10, 29],
        [12, 33],
        [18, 35],
        [26, 34],
        [30, 30],
        [31, 28],
      ]);
      lane(rect, [
        [12, 8],
        [8, 9],
      ]);
      lane(rect, [
        [17, 9],
        [12, 8],
      ]);
      rect('p', 34, 4, 14, 3);
      rect('.', 34, 3, 13, 1);
      rect('.', 34, 7, 6, 1);
      // the Cut shortcut from the central clearing to the east clearing
      trail(
        rect,
        '.',
        [
          [28, 17],
          [32, 13],
        ],
        2,
      );
      rect('t', 29, 15, 2, 2);
      rect('x', 41, 3, 1, 1);
      rect('x', 41, 7, 1, 1);
      rect('x', 38, 3, 1, 1);
      rect('x', 38, 7, 1, 1); // the stone bridge's posts
      rect('T', 22, 21, 1, 1);
      rect('T', 8, 30, 1, 1);
      rect('T', 33, 10, 1, 1);
      rect('T', 15, 31, 2, 1);
      rect('T', 35, 33, 1, 1);
      rect('T', 13, 11, 1, 1);
      rect('.', 0, 20, 3, 3);
      rect('T', 0, 0, 1, 20);
      rect('T', 0, 23, 1, 17);
      rect('T', 47, 7, 1, 33); // (edges: only the two gates go on)
      rect('S', 3, 19);
      rect('S', 42, 8);
      trail(
        rect,
        '.',
        [
          [17, 8],
          [16, 5],
          [17, 2],
          [17, 0],
        ],
        2,
      );
      rect('S', 15, 4); // (type homes: the hidden trail north to Glimmer Glade)
      rect('.', 42, 29, 3, 3);
      rect(',', 43, 29, 2, 1);
      rect('R', 41, 30); // (world life) a mossy hollow behind a boulder east of the south-east grass: the Smash Glove opens it
    },
    objects: [
      makeObject('deadtree', 9, 29),
      makeObject('deadtree', 27, 32),
      makeObject('deadtree', 16, 11),
      makeObject('deadtree', 4, 18),
      makeObject('deadtree', 40, 22),
      makeObject('deadtree', 24, 17),
      makeObject('reeds', 41, 17),
      makeObject('reeds', 46, 20),
      makeObject('reeds', 43, 21),
      makeObject('reeds', 40, 12),
      makeObject('reeds', 39, 11),
      makeObject('boglily', 44, 18, 2, 1, { flat: true }),
    ],
    npcs: [
      makeTrainer('mossgrove_bugcatcher_ned', 14, 21, 'down'),
      makeTrainer('mossgrove_bugcatcher_ivy', 23, 13, 'left'),
      makeTrainer('mossgrove_breeder_hana', 30, 25, 'down'),
      makeTrainer('mossgrove_psychic_lune', 17, 32, 'down'),
      makeTrainer('mossgrove_collector_bert', 36, 8, 'up'),
      makeNpc('mossgrove_old_man', 22, 19, 'down'),
      // world life (docs/adventure/WORLD_LIFE.md): people whose lines follow the story, and a lost picnic
      makeNpc('mossgrove_picnicker', 23, 24, 'up', 'turn', {
        name: 'Picnicker Bess',
        sprite: 'npc_lass', // a small side quest: the snack her Oddish buried
        lines: [
          'My Oddish buried our picnic snack again! It ALWAYS buries things right next to a dead tree.',
          'There are dead trees EVERYWHERE in here. Could you keep an eye out?',
        ],
        says: [
          {
            if: { flag: 'pick:mossgrove:mossgrove_hidden_snack' },
            lines: [
              'You found our snack? Oddish, say sorry!',
              "...It is not sorry. Keep the berries. They've been in the dirt, and Oddish thinks they're planted now.",
            ],
          },
        ],
      }),
      makeNpc('mossgrove_postman', 31, 4, 'left', 'turn', {
        name: 'Postman Rook',
        sprite: 'npc_pokefan_m',
        lines: [
          'Mail for Fenmoor! Over the stone bridge, every morning, rain or shine.',
          'Last week some folk in grey coats came through with a big crate stamped "QUIET". They went east, toward the marsh.',
        ],
        says: [
          {
            if: { beaten: 'calm_grunt_w2' },
            lines: [
              "Heard a young trainer chased the grey coats out of Hobb's windmill.",
              'Two of them came running back through here that night. One was crying. I gave him a stamp. Seemed to help.',
            ],
          },
          {
            if: { beaten: 'calm_dree_1' },
            lines: [
              "The Weather Tower let the rain go! The marsh is filling up again. My letters are soggy, and I've never been happier.",
              'If that was you too, I owe you a stamp. A nice one. With a Pelipper on it.',
            ],
          },
          {
            if: { badges: 8 },
            lines: [
              'Eight badges! I\'ve got a letter here addressed to "the next Champion".',
              "...It's blank inside. I think it's waiting for you to write it.",
            ],
          },
          {
            if: { beaten: 'champion_calder' },
            lines: [
              'That letter to "the next Champion"? I\'ve delivered it. You\'re holding the pen now.',
              'Write something good. Everyone in Asterra will read it.',
            ],
          },
        ],
      }),
      makeNpc('mossgrove_lost_kid', 35, 17, 'down', 'wander', {
        name: 'Camper Nim',
        sprite: 'npc_youngster',
        lines: ['I followed a Combee off the trail and now every tree looks the same.', "I'm not lost. I'm exploring. In circles."],
        says: [
          {
            if: { beaten: 'mossgrove_bugcatcher_ivy' },
            lines: [
              'Ivy told me the trick: follow the stream, and it takes you to the bridge.',
              "I followed the stream. It took me to the stream. ...I'm still exploring.",
            ],
          },
          {
            if: { badges: 2 },
            lines: ['Bram from Fenmoor came by. He said I\'m "a natural forest dweller".', "I think that's a nice way of saying lost."],
          },
        ],
      }),
    ],
    items: [
      { id: 'netball', x: 8, y: 31, item: 'netball' },
      { id: 'sitrusberry', x: 34, y: 10, item: 'sitrusberry', hidden: true },
      { id: 'mossgrove_hidden_snack', x: 25, y: 17, item: 'oranberry', n: 3, hidden: true }, // Bess's snack, by the dead tree north of the central clearing
      { id: 'mossgrove_hidden_corner', x: 4, y: 5, item: 'duskball', hidden: true }, // the north-west clearing's far corner
      { id: 'mossgrove_hidden_south', x: 24, y: 37, item: 'superpotion', hidden: true }, // the far end of the south trail
      { id: 'mossgrove_hollow', x: 43, y: 30, item: 'rarecandy' },
    ], // behind the boulder (Smash Glove)
    signs: [
      { x: 3, y: 19, text: ['MOSSGROVE WOODS', 'The old wood. Stay on the trail and mind the bug nets!'] },
      { x: 42, y: 8, text: ['FENMOOR: over the stone bridge, east.'] },
      { x: 15, y: 4, text: ['North: Glimmer Glade.', 'A faint shimmer between the trees.'] },
      {
        x: 9,
        y: 29,
        text: [
          "A hollow dead tree. Something is carved inside, where the rain can't reach:",
          '"BUG TYPES ARE UNDERRATED.  -B"',
          'Below it, in different handwriting: "agreed  -Ivy, age 9"',
        ],
      },
    ], // (an easter egg: Bram's carving)
    west: { to: 'route3', dy: -6 },
    east: { to: 'fenmoor', dy: 26 },
    north: { to: 'glimmerglade', dx: -8 },
  });

  // ================================================================ the type homes 2-7 (2026-11-27, Sondre approved the plan and Glimmer Glade)
  // Sparkfield Substation (Electric), south of Route 3. Rebuilt 2026-11-27 as a replica of Gemini's blind Electric design (Sondre: "Yes all
  // of these look great and we should try and recreate them"): one screen, 40 x 23 tiles. A storm-lit meadow in the west, with
  // yellow crackling brush, scorched earth split by glowing cracks, silver storm-struck trees, lamp posts, a rusted pylon and glass
  // coil jars. In the east a river drops down three waterfalls through dark cliffs, past two water wheels and an old generator.
  maps.sparkfield = build({
    scale: 1.6,
    id: 'sparkfield',
    name: 'Sparkfield Substation',
    w: 34,
    h: 20,
    area: 'sparkfield',
    arena: 'route30',
    fill: '.', // (one game screen: 33.3 x 18.75 tiles)
    paint(rect) {
      rect('~', 0, 0, 17, 3);
      blob(rect, '~', 8.5, 2.6, 8.5, 0.9, 446, 0.35);
      rect('T', 18, 0, 6, 3);
      rect('T', 0, 4, 2, 3);
      rect('T', 0, 7, 1, 2);
      rect('T', 0, 11, 2, 2);
      rect('T', 0, 13, 1, 2);
      rect('T', 0, 15, 2, 5);
      rect('T', 2, 18, 4, 2);
      rect('T', 6, 19, 3, 1);
      rect('T', 30, 0, 4, 3);
      rect('T', 32, 3, 2, 2); // the forest round the edges
      rect('T', 32, 12, 2, 3);
      rect('T', 32, 15, 2, 5);
      rect('T', 11, 19, 2, 1);
      lane(
        rect,
        [
          [0, 9],
          [4, 9],
          [8, 10],
          [12, 9],
          [16, 7],
        ],
        2,
        0,
      );
      lane(
        rect,
        [
          [15, 9],
          [15, 13],
          [16, 17],
        ],
        2,
        0,
      ); // the dirt track up to the dome, and down round the band's end to the lower ground
      blob(rect, 'e', 12, 6.5, 2.6, 1.1, 431, 0.3);
      blob(rect, 'e', 7.5, 11, 2.2, 1.1, 432, 0.3);
      blob(rect, 'e', 9.5, 15.6, 4.4, 2.1, 433, 0.25);
      blob(rect, 'e', 12.5, 17.6, 3.2, 1.2, 450, 0.3);
      blob(rect, 'e', 5, 16.6, 2, 1.2, 434, 0.3); // scorched earth
      blob(rect, 'g', 7, 6, 2.6, 1.9, 435, 0.25);
      blob(rect, 'g', 13, 11.7, 2.2, 1.4, 436, 0.25); // yellow brush (the wild Pokémon)
      blob(rect, 'p', 28.5, 15.6, 1.7, 1.1, 437, 0.3);
      // three levels (Sondre 2026-11-28: the replicas keep Gemini's raised ground): the forest rim in the north that the top fall comes over,
      // the middle level (the west meadow, the dome and the upper pool), and the lower ground south of the cliff band (the pocket with the
      // second dome, the lower pool, the generator yard). The band's west end slopes into the meadow; stone stairs climb it east of the river.
      rect('x', 23, 0, 3, 4);
      rect('x', 29, 0, 3, 4);
      rect('F', 26, 0, 3, 4); // the north rim and the top fall
      rect('w', 26, 4, 3, 1);
      rect('w', 25, 5, 4, 1);
      rect('w', 24, 6, 4, 1);
      rect('w', 23, 7, 3, 1); // the upper river, slanting down to the lip
      rect('x', 17, 8, 6, 4);
      rect('x', 17, 12, 1, 2);
      rect('x', 26, 8, 8, 4);
      rect('=', 30, 8, 2, 4);
      rect('F', 23, 8, 3, 4); // the cliff band, the stairs, the middle fall
      blob(rect, 'w', 23.8, 13, 2.6, 1.3, 439, 0.25); // the lower pool
      rect('x', 20, 15, 2, 5);
      rect('x', 25, 15, 2, 5);
      rect('F', 22, 15, 3, 3);
      rect('w', 22, 18, 3, 2); // the canyon and the bottom fall
      for (const [flowerX, flowerY] of [
        [15, 4],
        [5, 12],
        [2, 13],
        [11, 13],
        [14, 14],
        [16, 16],
        [28, 7],
        [31, 13],
        [29, 18],
        [8, 18],
        [17, 19],
        [3, 6],
      ])
        rect(',', flowerX, flowerY); // small flowers in the grass
      rect('.', 18, 0, 2, 3);
      rect('S', 17, 3);
    },
    wires: [
      [206, 14, 184, 45],
      [258, 14, 296, 48],
      [258, 14, 520, 52],
      [206, 14, 50, 70],
    ], // (overhead, in world pixels: from the pylon's lower crossarm to the lamp, the coil jar, the tank)
    cables: [
      [
        [13.8, 6],
        [12.4, 5.8],
        [11.4, 5.5],
      ],
      [
        [15.3, 6],
        [16.6, 6.4],
        [17.3, 6],
      ],
      [
        [19.4, 6.4],
        [20.7, 6],
        [21.7, 6],
      ],
      [
        [19.8, 7.1],
        [21, 7.6],
        [22.1, 7.5],
      ],
      [
        [17.2, 12.5],
        [16.6, 13.4],
        [17.1, 14.4],
      ],
      [
        [18.5, 12.3],
        [19.6, 12.9],
      ],
      [
        [1.5, 9.6],
        [3.4, 11.2],
        [3.5, 12.2],
      ],
      [
        [15.5, 12.6],
        [17.2, 12.7],
      ],
      [
        [28, 5.8],
        [29.7, 6.3],
        [31.4, 5.9],
      ],
      [
        [28.6, 14.3],
        [29.9, 14.4],
        [30.6, 13.6],
      ],
    ],
    objects: [
      makeObject('bigpylon', 13, 5, 3, 1),
      makeObject('streetlamp', 11, 5),
      makeObject('streetlamp', 3, 12),
      makeObject('streetlamp', 15, 12),
      makeObject('streetlamp', 28, 5),
      makeObject('stormtree', 4, 5),
      makeObject('stormtree', 15, 18),
      makeObject('stormtree', 20, 3),
      makeObject('stormtree', 31, 18),
      makeObject('coiljar', 17, 6, 3, 1),
      makeObject('coiljar', 18, 12),
      makeObject('coiljar', 9, 17, 3, 1),
      makeObject('greyrocks', 2, 7, 3, 1),
      makeObject('sparknest', 2, 8, 3, 1),
      makeObject('sparknest', 3, 14, 3, 1),
      makeObject('orerock', 7, 13),
      makeObject('orerock', 9, 13),
      makeObject('greyrocks', 4, 17, 2, 1),
      makeObject('orerock', 9, 5, 2, 1),
      makeObject('orerock', 7, 11),
      makeObject('orerock', 6, 15, 2, 1),
      makeObject('orerock', 7, 16),
      makeObject('orerock', 10, 11),
      makeObject('orerock', 2, 10),
      makeObject('orerock', 12, 17),
      makeObject('orerock', 29, 6),
      makeObject('orerock', 9, 14),
      makeObject('stone', 5, 9),
      makeObject('stone', 13, 13),
      makeObject('stone', 4, 15),
      makeObject('sparkplant', 8, 4),
      makeObject('sparkplant', 12, 4),
      makeObject('sparkplant', 4, 11),
      makeObject('sparkplant', 14, 16),
      makeObject('sparkplant', 12, 18),
      makeObject('sparkplant', 13, 17),
      makeObject('sparkplant', 22, 3),
      makeObject('sparkplant', 30, 5),
      makeObject('sparkplant', 27, 17),
      makeObject('sparkplant', 28, 18),
      makeObject('sparkplant', 16, 18),
      makeObject('sparkplant', 25, 18),
      makeObject('sparkplant', 2, 15),
      makeObject('sparkplant', 31, 7),
      makeObject('sparkplant', 26, 7),
      makeObject('gear', 14, 7, 1, 1, { flat: true }),
      makeObject('gear', 16, 7, 1, 1, { flat: true }),
      makeObject('gear', 16, 18, 1, 1, { flat: true }),
      makeObject('gear', 18, 18, 1, 1, { flat: true }),
      makeObject('gear', 30, 14, 1, 1, { flat: true }),
      makeObject('waterwheel', 24, 6),
      makeObject('waterwheel', 27, 4),
      makeObject('gear', 27, 12, 1, 1, { flat: true }),
      makeObject('stone', 28, 13),
      makeObject('sparkplant', 29, 12),
      makeObject('orerock', 27, 12),
      makeObject('gear', 25, 15, 1, 1, { flat: true }),
      makeObject('stone', 24, 5),
      makeObject('stone', 22, 12),
      makeObject('stone', 20, 13),
      makeObject('stone', 19, 18),
      makeObject('generator', 27, 14, 3, 1),
      makeObject('tank', 31, 6, 3, 1),
      makeObject('sparkfire', 28, 7),
    ],
    npcs: [makeTrainer('spark_engineer_ohm', 10, 9, 'down'), makeTrainer('spark_youngster_dash', 16, 15, 'up')],
    items: [{ id: 'spark_thunderstone', x: 13, y: 15, item: 'thunderstone' }],
    signs: [
      { x: 17, y: 3, text: ['SPARKFIELD SUBSTATION', 'Danger: high voltage. Electric Pokémon only beyond this point. (Nobody listens.)'] },
    ],
    north: { to: 'route3', dx: 5 },
  });
  // Duskhollow (Dark), west of Route 4. Rebuilt 2026-11-28 as a replica of Gemini's blind Dark design (Sondre 2026-11-27: "Yes all of
  // these look great and we should try and recreate them"; 2026-11-28: "Most of the gemini images include elevated surfaces we need to
  // make sure that our replicas respect this"): one screen, 34 x 20, at night. Two raised levels: the north-west rock shelf with the
  // old cave mouth and a stone lantern (stone stairs down its face into the fenced field of dark tall grass), and the north-east
  // shelf with the lit cottage (stairs down its face to the river path). Between them two giant gnarled trees frame a moonlit gap,
  // and below them the moon shrine: a crescent statue on a cracked stone plaza, four double lamps, white flowers, mushrooms.
  // A dirt path runs along the bottom, a cobbled walk goes south between stone lanterns, a misty river crosses the east under a
  // stone bridge.
  maps.duskhollow = build({
    scale: 1.6,
    id: 'duskhollow',
    name: 'Duskhollow',
    w: 34,
    h: 20,
    area: 'duskhollow',
    biome: 'woods',
    arena: 'ilexshrine',
    fill: '.',
    paint(rect, { line }) {
      // the north-west shelf: the rock wall with the cave mouth behind, the shelf top, its face (stairs at 4-6), the west strip and its own face
      rect('x', 2, 0, 9, 4);
      rect('x', 10, 0, 2, 4);
      rect('x', 7, 6, 1, 3);
      rect('x', 8, 5, 2, 3);
      rect('x', 10, 4, 2, 3);
      rect('=', 4, 6, 3, 3);
      rect('x', 0, 6, 4, 6); // (the west strip is a middle tier: its grass top over a face down the left edge)   // (the face steps up to the north-east, as Gemini's diagonal)
      // the giant trees and the moonlit gap between them (the night sky and the dark wood behind: '~', solid)
      rect('~', 12, 0, 11, 4);
      rect('g', 16, 3, 3, 4);
      // the north-east shelf: rocks behind and beside the cottage, its face (stairs at 24-25), the river's bank
      rect('x', 23, 0, 9, 2);
      rect('x', 23, 2, 2, 6);
      rect('x', 29, 2, 3, 4);
      rect('x', 31, 6, 1, 2);
      rect('p', 26, 6, 2, 2);
      rect('p', 25, 7, 1, 1);
      rect('x', 23, 8, 8, 3);
      rect('=', 25, 8, 2, 3);
      rect('T', 32, 0, 2, 3);
      rect('x', 31, 3, 3, 4);
      // the fenced field of dark tall grass (a gate at its south-east corner)
      rect('g', 7, 9, 4, 5);
      rect('g', 4, 10, 3, 4);
      rect('g', 8, 8, 3, 1);
      rect('f', 3, 14, 9, 1);
      rect('f', 11, 7, 1, 7);
      rect('f', 3, 12, 1, 2);
      rect('.', 10, 14, 1, 1);
      // the moon shrine: cracked paving round a grass circle, white flowers by the statue, a cobbled walk south
      rect('Q', 13, 10, 2, 1);
      rect('Q', 12, 11, 3, 4);
      rect('Q', 19, 10, 2, 1);
      rect('Q', 19, 11, 3, 4);
      rect('Q', 15, 12, 4, 3);
      rect(',', 15, 9, 1, 3);
      rect(',', 18, 9, 1, 2);
      rect(',', 18, 11, 1, 1);
      rect('b', 12, 8);
      rect('b', 22, 8);
      // the paths: along the bottom, up to the cottage stairs, over the bridge to Route 4
      line(
        'p',
        [
          [0, 16],
          [5, 15.5],
          [11, 15.6],
          [16, 16],
          [21, 15.4],
          [24, 13.5],
          [27.5, 14.5],
        ],
        2,
      );
      line(
        'p',
        [
          [25.5, 11],
          [25, 13.5],
        ],
        2,
      );
      trail(
        rect,
        'p',
        [
          [26, 14],
          [27, 14],
        ],
        2,
      );
      rect('p', 31, 14, 2, 3);
      rect('p', 33, 15, 1, 2);
      rect('Q', 16, 17, 2, 3);
      // the river: down from the north-east corner, under the bridge, out the bottom
      for (const [y, x0, x1] of [
        [7, 32, 33],
        [8, 31, 33],
        [9, 31, 33],
        [10, 29, 32],
        [11, 29, 32],
        [12, 28, 31],
        [13, 28, 30],
        [14, 28, 30],
        [15, 28, 30],
        [16, 27, 30],
        [17, 26, 29],
        [18, 25, 29],
        [19, 24, 28],
      ])
        rect('w', x0, y, x1 - x0 + 1, 1);
      rect('B', 28, 14, 3, 2);
      // the woods round the bottom and the far east
      rect('b', 0, 17, 3, 2);
      rect('b', 4, 17, 2, 2);
      rect('T', 0, 19, 6, 1);
      rect('b', 6, 19, 3, 1);
      rect('b', 9, 17, 2, 2);
      rect('T', 9, 19, 4, 1);
      rect('b', 21, 17, 2, 2);
      rect('b', 24, 18, 1, 1);
      rect('T', 21, 19, 4, 1);
      rect('b', 25, 19, 1, 1);
      rect('b', 31, 17, 3, 2);
      rect('T', 31, 19, 3, 1);
      rect('T', 30, 19, 1, 1);
      rect('T', 33, 13, 1, 2);
      rect('T', 33, 10, 1, 1);
      rect('S', 30, 6);
    },
    objects: [
      makeObject('duskcottage', 25, 2, 4, 4), // (the cottage: its door stays shut, a sign on it)
      makeObject('duskcave', 4, 3, 3, 1),
      makeObject('stonelantern', 3, 4),
      makeObject('stonelantern', 1, 13),
      makeObject('stonelantern', 14, 18),
      makeObject('stonelantern', 19, 18),
      makeObject('gnarlbigl', 12, 4, 4, 3),
      makeObject('gnarlbigr', 19, 4, 4, 3),
      makeObject('gnarl', 0, 3, 2, 2),
      makeObject('gnarl', 0, 12),
      makeObject('gnarl', 33, 11),
      makeObject('gnarl', 7, 18),
      makeObject('duskrocks', 11, 18, 2, 1),
      makeObject('duskrocks', 3, 18),
      makeObject('duskrocks', 23, 17),
      makeObject('gnarl', 25, 17),
      makeObject('moonstatue', 16, 10, 2, 1),
      makeObject('twinlamp', 13, 8),
      makeObject('twinlamp', 20, 8),
      makeObject('twinlamp', 13, 14),
      makeObject('twinlamp', 20, 14),
      makeObject('shroomb', 19, 8, 1, 1, { flat: true }),
      makeObject('shroomt', 21, 8, 1, 1, { flat: true }),
      makeObject('shroomb', 12, 14, 1, 1, { flat: true }),
      makeObject('shroomp', 21, 14, 1, 1, { flat: true }),
      makeObject('duskrocks', 23, 3, 2, 1),
      makeObject('duskrocks', 29, 4, 2, 1),
      makeObject('duskrocks', 29, 1, 2, 1),
      ...['fireflies'].flatMap((kind) =>
        [
          [6, 12],
          [25, 12],
          [31, 16],
          [2, 7],
          [22, 17],
          [17, 5],
        ].map(([x, y]) => makeObject(kind, x, y, 1, 1, { flat: true })),
      ),
    ],
    npcs: [makeTrainer('dusk_hexmaniac_nyx', 8, 15, 'right'), makeTrainer('dusk_punk_rook', 23, 14, 'left')],
    items: [{ id: 'dusk_duskstone', x: 8, y: 4, item: 'duskstone' }],
    signs: [
      { x: 30, y: 6, text: ['DUSKHOLLOW', 'The sun never quite reaches this wood.'] },
      ...[4, 5, 6].map((x) => ({ x, y: 3, text: ['An old cave mouth, choked with fallen rock.', 'Nothing gets through.'] })), // (it looked like a way in: "a visible cave can't be reached", (7,6), forum 2026-12-18)
      locked(26, 5, 'The cottage door is locked. A candle burns in the window.'),
      locked(27, 5, 'The cottage door is locked. A candle burns in the window.'),
    ],
    upper: [
      [0, 0, 12, 9],
      [23, 0, 9, 8],
      [31, 3, 3, 4],
    ], // (the raised levels, for the painter's moonlit tops)
    east: { to: 'route4', dy: 15 },
  });
  // Sourmire Bog (Poison), east of Route 4. Rebuilt 2026-11-28 as a replica of Gemini's blind Poison design (Sondre 2026-11-27: "Yes
  // all of these look great and we should try and recreate them"; 2026-11-28: "Most of the gemini images include elevated surfaces we
  // need to make sure that our replicas respect this"): one screen, 34 x 20. Toxic pools: purple in the west and the middle, a bright
  // green one in the east fed by a purple stream from the north. A raised wooden boardwalk on posts comes in from Route 4 in the west,
  // turns south between the pool and the dark reeds, then runs east across the water, with a dock south. The raised island in the
  // east (earth banks over the water) holds the witch's moss-roofed cottage (door shut), a bubbling cauldron, potions, crates, the
  // sign; wooden steps climb its south bank from a landing off the boardwalk. Giant glowing mushrooms, pitcher plants, lantern posts,
  // lily pads, frogs and sludge blobs; mossy swamp trees round the edges.
  maps.sourmire = build({
    scale: 1.6,
    id: 'sourmire',
    name: 'Sourmire Bog',
    w: 34,
    h: 20,
    area: 'sourmire',
    biome: 'rain',
    arena: 'route103',
    fill: '.',
    paint(rect) {
      const row = (tile, y, x0, x1) => rect(tile, x0, y, x1 - x0 + 1, 1);
      // the swamp trees round the edges
      rect('T', 0, 0, 3, 2);
      rect('T', 6, 0, 2, 1);
      rect('T', 10, 0, 3, 1);
      rect('T', 31, 0, 3, 2);
      rect('T', 0, 8, 2, 2);
      rect('T', 33, 17, 1, 3);
      // the west pool (purple), its lower lobe round the big mushroom's islet
      for (const [y, x0, x1] of [
        [9, 3, 8],
        [10, 3, 8],
        [11, 3, 8],
        [12, 6, 8],
        [13, 6, 8],
        [14, 6, 8],
        [15, 5, 8],
        [16, 2, 9],
        [17, 2, 9],
        [18, 2, 6],
        [19, 2, 6],
        [18, 9, 9],
        [19, 9, 9],
      ])
        row('w', y, x0, x1);
      // the middle channel (purple): from the north reeds down past the reed bed, under the boardwalk and out the bottom
      rect('w', 15, 2, 2, 4);
      rect('w', 13, 6, 4, 1);
      rect('w', 12, 7, 5, 4);
      rect('w', 17, 1, 6, 1);
      rect('w', 15, 10, 2, 4);
      rect('w', 17, 11, 2, 3);
      row('w', 18, 16, 23);
      row('w', 19, 16, 23);
      // the stream from the north and the green pool round the island, south to the boardwalk
      rect('w', 23, 0, 4, 2);
      row('w', 2, 17, 31);
      rect('w', 28, 3, 4, 4);
      rect('w', 29, 7, 3, 7);
      rect('w', 32, 5, 1, 2);
      rect('w', 28, 14, 1, 1);
      rect('w', 15, 14, 14, 2);
      // tall reeds: between the boardwalk's turns, below it, the top centre, purple reeds in the south-east
      rect('g', 12, 10, 3, 6);
      rect('g', 11, 18, 5, 2);
      rect('g', 13, 0, 10, 1);
      rect('g', 13, 1, 4, 1);
      rect('g', 13, 2, 2, 3);
      rect('g', 26, 18, 3, 2);
      // the island: raised ground (its top 18-25 x 4-6, 19-27 x 8-10), earth banks all round ('x'), the south bank three rows tall over
      // the water, stepping in at the south-west corner; wooden steps with handrails up its south bank at 20-21, at that corner
      rect('x', 17, 3, 9, 1);
      rect('x', 17, 4, 1, 4);
      rect('x', 17, 8, 2, 3);
      rect('x', 26, 3, 1, 4);
      rect('w', 27, 3, 1, 4);
      rect('x', 26, 7, 3, 1);
      rect('x', 28, 8, 1, 3);
      rect('w', 28, 11, 1, 3);
      rect('x', 19, 11, 9, 3);
      rect('=', 20, 11, 2, 3);
      rect('p', 30, 16, 3, 2);
      for (const [flowerX, flowerY] of [
        [30, 14],
        [32, 15],
        [31, 19],
        [29, 18],
        [2, 12],
        [1, 5],
        [8, 5],
        [32, 10],
        [3, 3],
      ])
        rect(',', flowerX, flowerY);
      // the boardwalk (raised on posts): in from the west, south between the pool and the reeds, east over the water; the landing to
      // the island's steps, the dock south
      rect('B', 0, 6, 12, 2);
      rect('B', 10, 8, 2, 8);
      rect('B', 10, 16, 19, 2);
      rect('B', 19, 14, 2, 2);
      rect('B', 21, 14, 1, 1);
      rect('B', 24, 18, 2, 2);
      rect('S', 24, 10);
    },
    objects: [
      makeObject('witchcottage', 19, 4, 7, 5),
      makeObject('cauldron', 20, 9),
      makeObject('potionstump', 19, 9),
      makeObject('crates', 26, 9, 2, 1),
      makeObject('herbrack', 26, 8),
      makeObject('bigshroomp', 4, 4, 2, 1),
      makeObject('bigshroomt', 9, 3),
      makeObject('bigshroomp', 7, 19, 2, 1),
      makeObject('bigshroomt', 0, 18),
      makeObject('shroomp', 2, 4, 1, 1, { flat: true }),
      makeObject('shroomp', 6, 5, 1, 1, { flat: true }),
      makeObject('shroomb', 11, 3, 1, 1, { flat: true }),
      makeObject('shroomb', 1, 15, 1, 1, { flat: true }),
      makeObject('shroomp', 10, 18, 1, 1, { flat: true }),
      makeObject('shroomb', 29, 19, 1, 1, { flat: true }),
      makeObject('pitcher', 13, 5),
      makeObject('pitcher', 3, 14, 2, 1),
      makeObject('boglamp', 11, 5),
      makeObject('boglamp', 9, 9),
      makeObject('boglamp', 29, 14),
      makeObject('berrybush', 7, 4, 2, 1),
      makeObject('berrybush', 0, 13, 2, 1),
      makeObject('berrybush', 29, 1, 2, 1),
      makeObject('berrybush', 32, 4, 2, 1),
      makeObject('berrybush', 32, 7, 2, 1),
      makeObject('frog', 3, 15, 1, 1, { flat: true }),
      makeObject('frogo', 30, 15, 1, 1, { flat: true }),
      makeObject('sludge', 12, 5),
      makeObject('sludge', 23, 10, 1, 1, { flat: true }),
      makeObject('sludge', 30, 18),
      makeObject('sludge', 7, 15, 1, 1, { flat: true }),
      makeObject('mosstree', 1, 11, 1, 1),
      makeObject('mosstree', 33, 12, 1, 1),
      makeObject('mosstree', 32, 19, 1, 1),
      makeObject('mosstree', 1, 3, 1, 1),
      makeObject('mosstree', 7, 2, 1, 1),
      makeObject('mosstree', 12, 3, 1, 1),
      makeObject('boglily', 4, 10, 2, 1, { flat: true }),
      makeObject('boglily', 7, 12, 2, 1, { flat: true }),
      makeObject('boglily', 3, 17, 2, 1, { flat: true }),
      makeObject('boglily', 14, 8, 2, 1, { flat: true }),
      makeObject('boglily', 15, 12, 2, 1, { flat: true }),
      makeObject('boglily', 19, 19, 2, 1, { flat: true }),
      makeObject('boglily', 30, 6, 2, 1, { flat: true }),
      makeObject('boglily', 22, 2, 2, 1, { flat: true }),
      makeObject('boglily', 27, 15, 2, 1, { flat: true }),
      makeObject('bubbles', 6, 17),
      makeObject('bubbles', 13, 7),
      makeObject('bubbles', 18, 14),
      makeObject('bubbles', 30, 10),
      makeObject('bubbles', 26, 14),
      makeObject('bubbles', 20, 18),
      ...[
        [13, 8],
        [5, 18],
        [24, 14],
        [30, 11],
        [16, 12],
        [26, 15],
        [8, 10],
      ].map(([x, y]) => makeObject('bogdome', x, y, 1, 1, { flat: true })),
    ],
    npcs: [makeTrainer('sour_scientist_fen', 10, 12, 'down'), makeTrainer('sour_fisher_mort', 25, 19, 'up')],
    items: [{ id: 'sour_toxicorb', x: 27, y: 10, item: 'fullheal' }],
    signs: [
      { x: 24, y: 10, text: ['SOURMIRE BOG', 'Warning: the water is not water.'] },
      locked(22, 8, 'The cottage door is shut tight. Something bubbles inside.'),
    ],
    upper: [[17, 3, 13, 11]], // (the island, for the painter)
    west: { to: 'route4', dy: 14 },
  });
  // Wyrmscale Canyon (Dragon), west of Route 8. Rebuilt 2026-11-28 as a replica of Gemini's blind Dragon design (Sondre 2026-11-27: "Yes
  // all of these look great and we should try and recreate them"; 2026-11-28: "Most of the gemini images include elevated surfaces we
  // need to make sure that our replicas respect this"): one screen, 34 x 20, a green canyon in daylight. Three levels: the high shrine
  // plateau in the west (a coiled dragon statue on a stone plaza, dragon-headed pillars, braziers, tall grass behind it under the
  // mountain, two old pines) whose south face drops to the lower meadow by stone stairs at 8-10; a waterfall from the north into a
  // pool sunk between the plateau and the dragon hall's ledge, crossed by a stone bridge with wooden rails (rows 9-10); the hall's
  // ledge in the east (a pagoda with a teal tiled roof) runs out to the exit. Below the bridge the river runs down a gorge between
  // a grass shelf and the ledge's own lower shelf, round a rock outcrop and over a second fall. Young dragons perch on the rocks.
  maps.wyrmscale = build({
    scale: 1.6,
    id: 'wyrmscale',
    name: 'Wyrmscale Canyon',
    w: 34,
    h: 20,
    area: 'wyrmscale',
    biome: 'woods',
    arena: 'pyramidhall',
    fill: '.',
    paint(rect) {
      // the grid, row by row: ~ sky, x rock (cliff faces and tops), = stone stairs, w water, F falls, B the bridge, Q paving, g tall grass, T trees
      const rows = [
        '~~~~~~~~xxxxxxxxxxFFFxxxxxxxxxxxxx', // 0  the mountain, the rocks either side of the fall, the cliffs behind the hall
        '~~~~~~~~xxxxxxxxxxFFFxxxxxxxxxxxxx', // 1
        '~~~~~~~~xxxxxxxxxxFFFxxxxxxxxxxxxx', // 2
        '~~~~~~~~xxxxxxxxxxFFFxxxxxxxxxxxxx', // 3
        'TTxx...ggggg..xxxxFFFx.........xxx', // 4  the plateau's back: tall grass under the mountain
        'TTxx...ggggg...wwwwwwx.........xxx', // 5  the pool under the fall
        'TTxx...ggggg...xwwwwwxx........xxx', // 6
        'TTxx.QQQQQQQQ..xxwwwwxx........xxx', // 7  the shrine plaza
        'TTxx.QQQQQQQQ...xwwwwxx..QQ....xxx', // 8  the walk in front of the hall
        'TTxx.QQQQQQQQQQQQBBBBBBQQQQ.......', // 9  the bridge (the exit to Route 8: rows 9-10 at the east edge)
        'TTxx.QQQQQQQQQQQQBBBBBBQQQ........', // 10
        'TTxx.QQQQQQQQ......wwwwxxxxxxxxxxx', // 11 the gorge: the shelf's back face, the river, the ledge's face
        'TTxx.QQQQQQQQ......wwwwxxxxxxxxxxx', // 12
        'TTxxxxxx===xxxxx...wwwwxxxxxxxxxxx', // 13
        'TTxxxxxx===xxxxx..ggwwwww........T', // 14 the plateau's south face, the stairs; the grass shelf; the bank under the hall ledge
        'TTxxxxxx===xxxxx....wwwwwww......T', // 15
        'TTggggg.QQQS.=xxxxxxxwwwwwwwwww..T', // 16 the shelf's face; the outcrop
        'TTT.....QQQ..=xxxxxxxFFwwwwwwwww.T', // 17 the lower meadow, a narrow stair down beside the sign; the second fall
        'TTT.....QQQ..=xxxxxxxFFwwwwwwwwwwT', // 18
        'TTT.....QQQ..=xxxxxxxFFwwwwwwwwwwT', // 19
      ];
      rows.forEach((row, y) =>
        [...row].forEach((tile, x) => {
          if (tile !== '.') rect(tile, x, y);
        }),
      );
      for (const [flowerX, flowerY] of [
        [14, 8],
        [14, 12],
        [3, 6],
        [13, 12],
        [24, 7],
        [28, 10],
        [4, 19],
        [12, 18],
        [30, 9],
      ])
        rect(',', flowerX, flowerY); // small flowers
      rect('b', 3, 18);
      rect('b', 4, 18); // bushes on the quarry floor
      rect('b', 6, 19);
      rect('b', 7, 19);
      rect('b', 12, 19); // bushes in the lower meadow
    },
    objects: [
      makeObject('dragonstatue', 8, 8, 3, 2),
      makeObject('dragonpillar', 5, 6),
      makeObject('dragonpillar', 12, 6),
      makeObject('dragonpillar', 4, 11),
      makeObject('wyrmbrazier', 4, 7),
      makeObject('wyrmbrazier', 13, 7),
      makeObject('wyrmbrazier', 6, 13),
      makeObject('wyrmbrazier', 12, 13),
      makeObject('dragonhall', 25, 3, 6, 5),
      makeObject('wyrmpine', 4, 5),
      makeObject('wyrmpine', 14, 6),
      makeObject('wyrmround', 17, 15),
      makeObject('wyrmgold', 17, 19),
      makeObject('wyrmgold', 33, 4),
      makeObject('wyrmgold', 1, 10),
      makeObject('wyrmgold', 1, 19),
      makeObject('wyrmfir', 1, 6),
      makeObject('wyrmfir', 0, 14),
      makeObject('wyrmfir', 1, 17),
      makeObject('wyrmfir', 28, 15),
      makeObject('wyrmfir', 33, 16),
      makeObject('stone', 6, 4),
      makeObject('stone', 18, 14),
      makeObject('stone', 12, 18),
      makeObject('stone', 3, 16),
      makeObject('stone', 29, 9),
      makeObject('stone', 26, 14),
      makeObject('stone', 31, 15),
      makeObject('dragono', 21, 4),
      makeObject('dragonb', 32, 5),
      makeObject('cragdragon', 30, 15),
      makeObject('isletdragon', 23, 17, 4, 2),
    ],
    npcs: [makeTrainer('wyrm_dragontamer_vex', 23, 6, 'down'), makeTrainer('wyrm_acetrainer_saga', 5, 17, 'right')],
    items: [{ id: 'wyrm_dragonscale', x: 15, y: 12, item: 'fullheal' }],
    signs: [
      { x: 11, y: 16, text: ['WYRMSCALE CANYON', 'Dragons nest here. Keep to the canyon floor.'] },
      locked(27, 7, 'The hall doors are shut. Something large breathes on the other side.'),
    ],
    upper: [
      [2, 3, 17, 11],
      [21, 3, 13, 8],
    ], // (the raised levels, for the painter)
    east: { to: 'route8', dy: 12 },
  });
  // Breakstone Quarry (Fighting), south of Ironvale. Rebuilt 2026-11-28 as a replica of Gemini's blind Fighting design (Sondre
  // 2026-11-27: "Yes all of these look great and we should try and recreate them"; 2026-11-28: "Most of the gemini images include
  // elevated surfaces we need to make sure that our replicas respect this"): one screen, 34 x 20, a quarry of terraces on an autumn
  // afternoon. Levels: the dojo terrace on top (the dojo, a punching-bag frame, stone weights; the way in from Ironvale), its rock
  // face (rows 8-10 in the west, 6-8 in the middle) down to the training ground by stone stairs at 11-13; the training ground (the
  // stone sparring ring with four lanterns, a second bag frame under the face, wooden posts, the tall grass); its own face (rows
  // 16-18 / 17-19) down to the quarry floor by stairs at 7-8. In the east a waterfall drops between rock walls into a pool at the
  // training ground's level, crossed on wooden posts (row 14) to the east bank; the pool spills over a second fall at the bottom.
  maps.breakstone = build({
    scale: 1.6,
    id: 'breakstone',
    name: 'Breakstone Quarry',
    w: 34,
    h: 20,
    area: 'breakstone',
    arena: 'stevencave',
    fill: '.',
    paint(rect) {
      // the grid, row by row: x rock (faces and walls), = stone stairs, p dirt, g tall grass, Q the ring's paving, f fence, w water, F falls, B posts in the water
      const rows = [
        '................ppp...x....FFFx...', // 0  the dojo terrace (the dojo stands on 4-15 x 0-5); the way in from Ironvale (16-18); the high plateau west of the fall (23-26)
        '................ggp...x....FFFx...', // 1
        '................ggp...xxxxxFFFx...', // 2  the plateau's face (rows 2-4)
        '...........pppppppppppxxxxxFFFx...', // 3  the yard
        '...........pppppSpppppxxxxxFFFx...', // 4
        '..pp.......ppppppppppp...xxFFFxxxx', // 5  the yard runs east onto a shoulder (22-24) under the plateau; the gorge wall beside the fall (25-26) runs on down
        '.ppppppppppppppppxxxxxxxxxxFFFxxxx', // 6  the middle face (17-26 on row 6, 15-26 below)
        '....fffffff====xxxxxxxxxxxxFFFxxxx', // 7  the fence on the west lip; the stairs down (11-14, slanting right); the west face below it (rows 8-10)
        'xxxxxxxxxxx====xxxxxxxxxxxxFFFxx..', // 8
        'xxxxxxxxxxxx===S.........xxFFFxxxx', // 9  the training ground under the middle face
        'xxxxxxxxxxx...QQQQQQQ....wwwwwwxxx', // 10 the pool under the fall (25-30); the east face (30-33, rows 5-10)
        '.ggggg........QQQQQQQ....wwwwww...', // 11 the sparring ring (14-20 x 10-14); the tall grass
        '.ggggg..pppp..QQQQQQQpp..wwwwww...', // 12 the east bank (31-33, rows 11-19)
        '.ggggg.pppppppQQQQQQQpp..BBBBBB...', // 13 the wooden posts across the pool (rows 13-14)
        'fffff...ppppppQQQQQQQ....BBBBBB...', // 14 the fence on the lower west lip
        'xxxxxxxx===fppppppppp...xwwwwww...', // 15 the lower face (rows 15-17 / 17-19), the stairs down it on the diagonal (6-10)
        'xxxxxxx===xx.ffffffff...xxwwwww...', // 16
        'xxxxxx===xxxxxxxxxxxxxxxxxFFFFx...', // 17 the second fall
        '.....pppp..xxxxxxxxxxxxxxxFFFFx...', // 18 the quarry floor (0-10, rows 18-19)
        '.....pppp..xxxxxxxxxxxxxxxFFFFx...', // 19
      ];
      rows.forEach((row, y) =>
        [...row].forEach((tile, x) => {
          if (tile !== '.') rect(tile, x, y);
        }),
      );
      for (const [flowerX, flowerY] of [
        [18, 9],
        [22, 10],
        [2, 7],
        [24, 14],
        [32, 15],
        [13, 15],
        [6, 12],
        [21, 3],
      ])
        rect(',', flowerX, flowerY); // small flowers
    },
    objects: [
      makeObject('dojo', 4, 0, 12, 6),
      makeObject('bagframe', 18, 3, 4, 1),
      makeObject('bagframe3', 19, 9, 3, 1),
      makeObject('brklantern', 14, 10),
      makeObject('brklantern', 20, 10),
      makeObject('brklantern', 14, 14),
      makeObject('brklantern', 20, 14),
      makeObject('wingpost', 1, 6),
      makeObject('wingpost', 2, 5),
      makeObject('wingpost', 3, 6),
      makeObject('wingpost', 7, 11),
      makeObject('wingpost', 8, 11),
      makeObject('wingpost', 9, 11),
      makeObject('cairn', 22, 5),
      makeObject('cairn', 21, 4),
      makeObject('cairn', 23, 15),
      makeObject('cairn', 32, 16),
      makeObject('cairn', 9, 18),
      makeObject('crackrock', 10, 11),
      makeObject('stone', 17, 9),
      makeObject('stone', 0, 12),
      makeObject('stone', 24, 16),
      makeObject('stone', 31, 18),
      makeObject('stone', 10, 18),
      makeObject('monkrock', 23, 12, 2, 1),
      makeObject('monkrock', 31, 3, 2, 1),
      makeObject('monk', 32, 12),
      makeObject('brkmaple', 2, 4),
      makeObject('brkmaple', 20, 2),
      makeObject('brkred', 33, 8),
      makeObject('brkred', 22, 18),
      makeObject('brkmaple', 1, 18),
      makeObject('wyrmfir', 0, 4),
      makeObject('wyrmfir', 3, 1),
      makeObject('traineer', 13, 6),
      makeObject('cairn', 12, 16),
      makeObject('stone', 27, 16),
      makeObject('stone', 30, 12),
      makeObject('stone', 25, 12),
      makeObject('wyrmfir', 23, 9),
      makeObject('wyrmfir', 32, 0),
      makeObject('wyrmfir', 25, 1),
      makeObject('trainee', 19, 4),
      makeObject('stone', 23, 13),
      makeObject('brkfir', 12, 18),
      makeObject('brkfir', 19, 19),
      makeObject('brkboulder', 28, 18),
      makeObject('brkboulder', 25, 17),
      makeObject('wyrmfir', 33, 18),
    ],
    npcs: [makeTrainer('break_blackbelt_kano', 16, 12, 'right'), makeTrainer('break_battlegirl_rin', 18, 12, 'left')],
    items: [{ id: 'break_protein', x: 32, y: 14, item: 'fullheal' }],
    signs: [
      { x: 15, y: 9, text: ['BREAKSTONE QUARRY', 'Ironvale stone, and the toughest Pokémon in Asterra.'] },
      { x: 16, y: 4, text: ['BREAKSTONE DOJO', 'Train hard. Break stone. Bow before you enter the ring.'] },
      locked(11, 5, 'The dojo doors are barred. Someone inside is shouting through their kata.'),
    ],
    upper: [
      [0, 0, 23, 8],
      [30, 0, 4, 5],
    ], // (the raised levels, for the painter)
    north: { to: 'ironvale', dx: 4 },
  });
  // Mirrormere (Psychic), west of Mistral Heights. Rebuilt 2026-11-28 as a replica of Gemini's blind Psychic design (Sondre 2026-11-27:
  // "Yes all of these look great and we should try and recreate them"; 2026-11-28: "Most of the gemini images include elevated surfaces
  // we need to make sure that our replicas respect this"): one screen, 34 x 20, a lavender terrace garden in soft pastel light.
  // Three levels: a high rim in the top-left corner (old trees, its face running diagonally down to the west edge); the temple terrace
  // (a domed observatory with a purple roof, white columns and stained glass, a stargazer at his telescope, amethyst crystals, the
  // west meadow of blue-lilac tall grass, a paved walk, benches) with a nook north-east of the temple; and the garden below it (a
  // sage meditating on a stone plinth under the terrace face, a rune circle of white marble with a gold inlay, floating mossy rocks,
  // standing crystals in rings, tall grass in the north-east, a sparkling pond feeding a stream that runs south under a white arched
  // bridge to Mistral, flower planters, crystal lamps). Stairs: the terrace down to the garden at 15-17 (rows 8-10, a slanting flight), the west meadow
  // down to the garden at 9 (rows 14-16), the garden's south face down off the screen at 16-17 (rows 17-19).
  maps.mirrormere = build({
    scale: 1.6,
    id: 'mirrormere',
    name: 'Mirrormere',
    w: 34,
    h: 20,
    area: 'mirrormere',
    arena: 'belltower',
    fill: '.',
    paint(rect) {
      // the grid, row by row: x rock (faces), = stone stairs, g tall grass, w water, B the bridge, Q paving (the walks, the rune circle)
      const rows = [
        'xxxxxxxxxxxxxxxx....T............T', // 0  the high rim (top-left: solid, the painter draws its top and one diagonal face), its face behind the temple (8-15); the nook (16-19) and its east side (20, a thin face)
        'xxxxxxxxxxxxxxxx....Tggg.........T', // 1  the tall grass in the north-east
        'xxxxxxxxxxxxxxxx....Tggg.........T', // 2
        'xxxxxxxxxxxxxxxx..xxxggggggg.....T', // 3  the rim's diagonal face; the temple terrace (the temple stands on 8-15)
        'xxxxxxxxx.........xxxggggggwwww..T', // 4  the nook's face (18-20, rows 3-5); the pond
        'xxxxxxx...........xxxggggggwwwwwwT', // 5
        'xxxxx............x...ggggggwwwwwwT', // 6
        'xxxx.............x.........wwwwwwT', // 7  the terrace's east side face (17, rows 6-8)
        'xxgggggg.xxxxxx==x.........wwwwwwT', // 8  the terrace's south face (9-14, rows 8-10), the stairs slanting down to the right (15-17); the west meadow's tall grass
        'xggggggg.xxxxxx===..........wwww.T', // 9
        '.ggggggg.xxxxxxx==..........BBBBB.', // 10 the bridge (29-31, rows 10-11): the way to Mistral
        '.gggggggT...................BBBBB.', // 11
        '.gggggggT...................wwww.T', // 12 the meadow's east edge (8, rows 11-12: solid, no face shown, as Gemini's)
        '........=...................wwww.T', // 13
        'QQQQQQ..=...................wwww.T', // 14 the meadow's walk and its stairs down to the garden (8, rows 13-15)
        'QQQQQQ..=..................wwwww.T', // 15
        '...gggggx..................wwwww.T', // 16
        '...gggggxxxxxxxx==xxxxxxxxwwwwww.T', // 17 the garden's south face (10-25, rows 17-19), the stairs down off the screen (16-17)
        '...gggggxxxxxxxx==xxxxxxxxwwwwwggT', // 18
        '...gggggxxxxxxxx==xxxxxxxxwwwwwggT', // 19
      ];
      rows.forEach((row, y) =>
        [...row].forEach((tile, x) => {
          if (tile !== '.') rect(tile, x, y);
        }),
      ); // (T: the east edge's trees, drawn as pieces)
      rect('Q', 11, 13, 2, 1);
      rect('Q', 10, 14, 8, 2);
      rect('Q', 15, 16, 3, 1); // the cream walk from the sage's plinth to the south stairs
      rect('Q', 18, 9, 9, 6); // the rune circle (the painter draws its ellipse)
      for (const [flowerX, flowerY] of [
        [12, 7],
        [14, 7],
        [19, 13],
        [26, 13],
        [32, 9],
        [32, 14],
        [24, 8],
      ])
        rect(',', flowerX, flowerY); // small flowers
    },
    objects: [
      makeObject('mmtemple', 8, 4, 8, 3, { dy: 9 }),
      makeObject('mmscope', 10, 7),
      makeObject('mmtreer', 1, 4),
      makeObject('mmtreel', 4, 2),
      makeObject('mmtreel', 17, 3),
      makeObject('mmtreep', 0, 10),
      makeObject('mmtreer', 7, 12),
      makeObject('mmtreel', 0, 18),
      makeObject('mmtreeb', 3, 19),
      makeObject('mmtreer', 30, 3),
      makeObject('mmtreeb', 32, 4),
      makeObject('mmtreeb', 33, 8),
      makeObject('mmtreep', 33, 16),
      makeObject('mmcrystal', 4, 7),
      makeObject('mmcrystal', 6, 5),
      makeObject('mmcrystal', 0, 3),
      makeObject('mmcrystal', 18, 1),
      makeObject('mmcrystal', 19, 8),
      makeObject('mmcrystal', 20, 8),
      makeObject('mmcrystal', 22, 0),
      makeObject('mmcrystal', 27, 9),
      makeObject('mmcrystal', 32, 6),
      makeObject('mmcrystal', 10, 11),
      makeObject('mmcrystal', 13, 11),
      makeObject('mmcrystal', 10, 16),
      makeObject('mmcrystal', 2, 16),
      makeObject('mmcrystal', 32, 17),
      makeObject('mmsage', 11, 12, 2, 1),
      makeObject('mmpot', 10, 12),
      makeObject('mmpot', 13, 12),
      makeObject('mmdesk', 14, 12, 2, 1),
      makeObject('mmdesk', 25, 2, 2, 1),
      makeObject('mmtopiary', 15, 11),
      makeObject('mmlamp', 15, 7),
      makeObject('mmlamp', 6, 12),
      makeObject('mmlamp', 14, 16),
      makeObject('mmlamp', 18, 16),
      makeObject('mmbench', 0, 12, 2, 1),
      makeObject('mmurn', 2, 12),
      makeObject('mmdesk', 3, 12, 2, 1),
      makeObject('mmplanter', 11, 16, 2, 1),
      makeObject('mmplanter', 19, 16, 2, 1),
      makeObject('mmplaque', 21, 16, 2, 1),
      makeObject('mmplanter', 23, 16, 2, 1),
      makeObject('mmobelisk', 22, 7),
      makeObject('mmobelisk', 22, 15),
      makeObject('mmrock', 19, 8),
      makeObject('mmrock', 25, 8),
      makeObject('mmrock', 19, 13),
      makeObject('mmrock', 25, 13),
      ...[
        [28, 6],
        [29, 6],
        [30, 8],
        [28, 8],
        [27, 17],
        [29, 14],
        [30, 18],
        [28, 16],
      ].map(([x, y]) => makeObject('mmlily', x, y, 1, 1, { flat: true })),
      ...[
        [13, 7],
        [16, 7],
        [16, 6],
        [18, 11],
        [18, 12],
        [19, 14],
        [20, 15],
        [21, 14],
        [27, 12],
        [26, 11],
        [6, 14],
        [6, 15],
      ].map(([x, y]) => makeObject('mmstones', x, y, 1, 1, { flat: true })),
    ],
    npcs: [
      makeTrainer('mirror_psychic_lumen', 5, 13, 'right'),
      makeTrainer('mirror_medium_sorrel', 23, 15, 'left'),
      makeNpc('mirror_stargazer', 9, 7, 'right', 'still', {
        name: 'Stargazer',
        sprite: 'npc_gentleman',
        lines: ['The dome is shut by day. At night I watch the stars from out here.', 'On a still night the pond holds them all.'],
      }),
    ],
    items: [{ id: 'mirror_twistedspoon', x: 18, y: 2, item: 'fullheal' }],
    signs: [
      { x: 21, y: 16, text: ['MIRRORMERE', 'Be still, and the lake will show you the sky.'] },
      { x: 22, y: 16, text: ['MIRRORMERE', 'Be still, and the lake will show you the sky.'] },
      locked(11, 6, 'The observatory doors are shut. Faint chimes ring inside.'),
      locked(12, 6, 'The observatory doors are shut. Faint chimes ring inside.'),
    ],
    upper: [
      [0, 0, 18, 9],
      [0, 9, 9, 11],
      [16, 0, 4, 4],
    ], // (the raised levels, for the painter)
    east: { to: 'mistral', dy: 14 },
  });

  // ================================================================ Glimmer Glade (type homes): the Fairy home
  // Rebuilt 2026-11-28 as a replica of Gemini's blind Fairy design (Sondre 2026-11-27: "Yes all of these look great and we should try and
  // recreate them"): one screen, 34 x 20. A sunny fairy hamlet in a ring of cherry, lilac and green trees: two lilac-roofed cottages in the
  // west, a rose-roofed one in the north-east, a white fountain with a glowing orb in a ring of lupins, cream cobble lanes, giant spotted
  // toadstools, green crystals, tall grass, and a stream from the north-east into a lily pond, crossed by an arched stone bridge.
  // No cliffs: the only raised things are the bridge (its deck humped over the water), the fountain's rim and the stream's thin banks.
  maps.glimmerglade = build({
    scale: 1.6,
    id: 'glimmerglade',
    name: 'Glimmer Glade',
    w: 34,
    h: 20,
    area: 'glimmerglade',
    biome: 'woods',
    arena: 'ilexshrine',
    fill: '.',
    paint(rect) {
      // the grid, row by row: T trees and bushes (drawn as pieces), Q the cobble lanes, g tall grass, w the stream, B the bridge, f fences, , flowers, S signs
      const rows = [
        'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT', // 0  the crowns along the top
        'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT', // 1
        'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT', // 2
        'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT', // 3
        'TTTTTTTTTTTT.........TTTTTTTTTTTTT', // 4  the nook behind the bench, under the fairy lights
        'TTTT.......................ffffTTT', // 5  the lilac cottage (5-10), the bench and planters (15-18), the toadstools (19-20), the rose cottage (22-26), its garden fence
        'TTTT........QQ.......S.....,,,fTTT', // 6
        'TTTT.......SQQ.............,,,fTTT', // 7
        'TTT....QQQQQQQQ..............,fwww', // 8  the stream comes in from the east; the lane to the lilac cottage's door
        'TTT........QQQQ.......gggg..wwwwww', // 9  the fountain (15-18, rows 9-11) in its ring of lupins; tall grass in the north-east
        'TTT.........QQ.......ggggg.wwwwwwT', // 10
        'TTT.....ffffQQ.......gggwwwwwww..T', // 11 the garden fence of the lower cottage
        'TTT.....,,,fQQ..........wwwww....T', // 12
        'TT......,,,fQQQ.....QQQBBBBBB....T', // 13 the bridge (23-28, rows 13-14), humped over the stream
        'TT.......SffQQQQQQQQQQQBBBBBB.....', // 14 the lane east to the bridge; the sign
        'TT.........QQQ....gggg..wwwww.....', // 15 the lower cottage (2-8, rows 13-15)
        'TT.........QQ..ggggggg.wwwwww....T', // 16
        'TTTffff........gggggg.wwwwwww..TTT', // 17
        'TTTTTTTTT..TTTTTTTTwwwwwwwwwwTTTTT', // 18 the way south to Mossgrove (9-10)
        'TTTTTTTTT..TTTTTTTTwwwwwwwwwwTTTTT', // 19
      ];
      rows.forEach((row, y) =>
        [...row].forEach((tile, x) => {
          if (tile !== '.') rect(tile, x, y);
        }),
      );
    },
    objects: [
      makeObject('glcottage', 5, 5, 6, 3, { dy: 6 }),
      makeObject('glcottagep', 22, 5, 5, 2, {
        dy: 8,
        block: [
          [-1, 0],
          [5, 0],
        ],
      }),
      makeObject('glcottage2', 2, 13, 7, 3, { dy: 8, block: [[1, -2, 5, 2]] }), // (block: the eaves and the lower cottage's roof, open ground you could walk behind: Discord 2026-12-01, "can go through house")
      makeObject('gltrellis', 11, 5),
      makeObject('glarbor', 4, 8),
      makeObject('glfountain', 15, 9, 4, 3, { dy: -2 }),
      makeObject('glcrystal', 13, 4, 1, 1, { dy: 6 }),
      makeObject('glplanter', 15, 5),
      makeObject('glbench', 16, 5, 2, 1),
      makeObject('glplanter', 18, 5),
      makeObject('gllights', 18, 4, 1, 1, { dy: 14 }),
      makeObject('glshroomr', 19, 4, 2, 1, { dy: 8 }),
      makeObject('glshrooml', 20, 5),
      makeObject('gllamp', 21, 4),
      makeObject('glbench', 25, 8, 2, 1),
      makeObject('glshrooml', 3, 9),
      makeObject('toadstool', 3, 10),
      makeObject('glshroomp', 2, 16),
      makeObject('glshroomt', 31, 12, 1, 1, { dy: 4 }),
      makeObject('glcrystal', 10, 10),
      makeObject('crystal', 32, 12),
      ...[
        [15, 8],
        [18, 8],
        [14, 9],
        [14, 10],
        [14, 11],
        [15, 12],
        [18, 12],
        [19, 11],
        [19, 10],
        [19, 9],
        [22, 12],
        [22, 15],
        [29, 12],
        [29, 15],
        [30, 17],
        [9, 12],
        [10, 13],
        [8, 13],
        [10, 12],
        [28, 7],
        [16, 12],
        [17, 12],
        [16, 8],
        [17, 8],
      ].map(([x, y]) => makeObject('glflowers', x, y)),
      // the trees and bushes round the glade (their crowns over the T tiles)
      makeObject('glgreen', 0, 2, 1, 1, { dy: 8 }),
      makeObject('glpink', 2, 5, 1, 1, { dy: 6 }),
      makeObject('gllilac', 17, 2, 1, 1, { dy: 2 }),
      makeObject('glgreen', 7, 3, 1, 1, { dy: 12 }),
      makeObject('gllilac', 11, 3, 1, 1, { dy: 8 }),
      makeObject('glpink', 15, 4, 1, 1, { dy: 10 }),
      makeObject('glgreen', 20, 3, 1, 1, { dy: 14 }),
      makeObject('glpink', 24, 3),
      makeObject('gllilac', 28, 3, 1, 1, { dy: 10 }),
      makeObject('glgreen', 31, 5, 1, 1, { dy: 10 }),
      makeObject('gllilac', 33, 6, 1, 1, { dy: 4 }),
      makeObject('glpink', 1, 9, 1, 1, { dy: 6 }),
      makeObject('glgreen', 0, 13),
      makeObject('glbush', 0, 16),
      makeObject('glbush', 1, 19),
      makeObject('glbush', 5, 19),
      makeObject('glpink', 13, 19, 1, 1, { dy: 40 }),
      makeObject('glbush', 16, 19),
      makeObject('glbush', 29, 19),
      makeObject('glpink', 32, 19, 1, 1, { dy: 22 }),
      makeObject('glpink', 33, 12),
      ...[
        [26, 16],
        [25, 18],
        [27, 18],
        [28, 10],
        [30, 9],
        [27, 11],
      ].map(([x, y], i) => makeObject('mmlily', x, y, 1, 1, { flat: true })),
      ...[
        [25, 7],
        [24, 7],
        [23, 8],
        [22, 8],
        [21, 9],
        [20, 10],
        [7, 16],
        [8, 16],
        [8, 17],
        [9, 17],
        [10, 17],
        [9, 18],
        [10, 18],
        [29, 14],
        [30, 13],
        [31, 14],
        [32, 13],
        [33, 14],
        [30, 14],
      ].map(([x, y]) => makeObject('glstones', x, y, 1, 1, { flat: true })),
      makeObject('glimmer', 6, 9),
      makeObject('glimmer', 20, 7),
      makeObject('glimmer', 27, 9),
      makeObject('glimmer', 12, 10),
      makeObject('glimmer', 24, 11),
    ],
    npcs: [
      makeTrainer('glimmer_fairytale_posy', 19, 6, 'down'),
      makeTrainer('glimmer_gentleman_fenwick', 13, 8, 'down'),
      makeNpc('glimmer_flowergirl', 11, 16, 'down', 'turn'),
    ],
    items: [{ id: 'glade_pinkbow', x: 31, y: 15, item: 'fullheal' }],
    signs: [
      { x: 9, y: 14, text: ['GLIMMER GLADE', 'Where the fairies live. Please walk softly.'] },
      { x: 11, y: 7, text: ['LILAC COTTAGE'] },
      { x: 21, y: 6, text: ['ROSE COTTAGE'] },
      locked(7, 7, 'The door is locked. Someone inside is singing.'),
      locked(25, 6, 'The door is locked. It smells of baking.'),
      locked(5, 15, 'Nobody answers. A lantern glows in the window.'),
    ],
    south: { to: 'mossgrove', dx: 8 },
  });

  // ================================================================ Fenmoor: a village on stilts over the misty water
  // Fenmoor (rebuilt 2026-11-27, the benchmark): a stilt village in the marsh. The dry west bank holds the Center, the Mart and the
  // lamplighter's lanes; plank boardwalks on stilts run out over the water to houses on their own decks; the great hollow tree of
  // the gym stands on its island in the north; reeds, lily pads and moss banks between. West: Mossgrove. South: Route 4.
  maps.fenmoor = build({
    scale: 1.25,
    id: 'fenmoor',
    name: 'Fenmoor',
    w: 56,
    h: 44,
    biome: 'woods',
    arena: 'ilexshrine',
    fly: { x: 11, y: 18 },
    paint(rect, { line, onto }) {
      rect('T', 0, 0, 56, 44);
      blob(rect, '.', 12, 22, 10, 17, 71, 0.12);
      blob(rect, '.', 30, 8, 9, 5, 72, 0.12); // the dry bank, the gym's island
      blob(rect, 'w', 36, 27, 18, 14, 73, 0.12);
      blob(rect, 'w', 24, 17, 6, 6, 74, 0.15);
      rect('w', 22, 36, 30, 4); // the marsh water
      blob(rect, '.', 30, 8, 8, 4.5, 75, 0.1);
      blob(rect, '.', 46, 14, 3, 2, 76);
      blob(rect, '.', 27, 30, 2, 1.4, 77);
      blob(rect, '.', 49, 34, 2.5, 1.5, 78); // the island, moss banks
      rect('.', 0, 29, 6, 5);
      rect('.', 29, 40, 6, 4); // the ways in (west 30-32, south 30-33)
      line(
        'p',
        [
          [0, 31],
          [8, 31],
          [12, 28],
          [13, 20],
          [12, 12],
          [16, 8],
          [24, 8],
        ],
        2,
      ); // the bank's main lane, up to the island
      line(
        'p',
        [
          [13, 24],
          [8, 24],
          [5, 21],
        ],
        1,
      );
      line(
        'p',
        [
          [12, 15],
          [7, 15],
          [6, 13],
        ],
        1,
      );
      line(
        'p',
        [
          [10, 34],
          [14, 37],
          [24, 38],
          [31, 39],
          [31, 44],
        ],
        2,
      );
      // boardwalks over the water (planks on stilts)
      line(
        'B',
        [
          [18, 22],
          [26, 22],
          [34, 22],
          [42, 22],
          [48, 20],
        ],
        2,
        'w',
      );
      line(
        'B',
        [
          [30, 13],
          [30, 22],
          [30, 30],
          [31, 36],
        ],
        2,
        'w',
      );
      line(
        'B',
        [
          [42, 22],
          [42, 30],
          [46, 32],
        ],
        2,
        'w',
      );
      line(
        'B',
        [
          [24, 30],
          [36, 30],
        ],
        2,
        'w',
      );
      line(
        'B',
        [
          [48, 20],
          [48, 15],
        ],
        2,
        'w',
      );
      // the houses' decks
      onto('B', 34, 14, 7, 6);
      onto('B', 44, 24, 7, 6);
      onto('B', 20, 24, 7, 5);
      onto('B', 37, 31, 7, 5);
      blob(rect, ',', 6, 10, 2, 1.2, 79);
      blob(rect, ',', 4, 27, 1.6, 1, 80);
      blob(rect, ',', 31, 5, 2.4, 1.2, 81);
      rect(',', 16, 33, 3, 1);
      rect('f', 2, 34, 6, 1);
      rect('f', 2, 37, 6, 1);
      rect('f', 2, 35, 1, 2);
      rect(',', 3, 35, 4, 2); // the lamplighter's garden
      rect('T', 0, 26, 1, 4);
      rect('T', 0, 33, 1, 3);
      rect('T', 29, 41, 1, 3);
      rect('T', 34, 41, 1, 3); // (the gates: west 30-32, south 30-33)
      rect('S', 15, 30, 0.8, 0.8);
      rect('S', 26, 9, 0.8, 0.8);
      rect('S', 33, 41, 0.8, 0.8);
      rect('R', 18, 12, 0.8, 0.8);
      rect('T', 7, 30);
      rect('w', 24, 31, 1, 1); // (0.8: the signposts and the rock stay one tile at scale 1.25)
      line(
        'p',
        [
          [29.6, 8],
          [29.6, 11],
          [30.8, 13.4],
        ],
        1,
      ); // (Gemini replica: the worn trail from the gym's door down to its pier, kept at scale 1.25)
    },
    objects: [
      makeObject('center', 3, 12, 6, 5, { door: 3 }),
      makeObject('mart', 4, 19, 4, 4, { door: 1 }),
      makeObject('gym', 26, 1, 9, 7, { door: 4, roof: 'green', style: 'forest' }),
      makeObject('house', 35, 14, 5, 4, { door: 2, roof: 'teal' }),
      makeObject('house', 45, 24, 5, 4, { door: 2, roof: 'orange' }),
      makeObject('house', 21, 24, 5, 4, { door: 2, roof: 'purple' }),
      makeObject('house', 38, 31, 5, 4, { door: 2, roof: 'slate' }),
      makeObject('bighouse', 15, 33, 6, 4, { door: 3, roof: 'green' }),
      makeObject('house', 3, 25, 5, 4, { door: 2, roof: 'red' }),
      makeObject('reeds', 22, 19),
      makeObject('reeds', 27, 27),
      makeObject('reeds', 50, 33),
      makeObject('reeds', 19, 20),
      makeObject('reeds', 46, 13),
      makeObject('reeds', 34, 26),
      makeObject('reeds', 52, 22),
      makeObject('reeds', 26, 36),
      makeObject('boglily', 24, 16, 2, 1, { flat: true }),
      makeObject('boglily', 36, 25, 2, 1, { flat: true }),
      makeObject('boglily', 46, 36, 2, 1, { flat: true }),
      makeObject('boglily', 27, 33, 2, 1, { flat: true }),
      makeObject('boglily', 39, 10, 2, 1, { flat: true }),
      makeObject('boglily', 51, 27, 2, 1, { flat: true }),
      makeObject('lantern', 11, 27),
      makeObject('lantern', 14, 17),
      makeObject('lantern', 17, 21),
      makeObject('lantern', 22, 9),
    ],
    warps: [
      { x: 6, y: 16, to: 'fenmoor_center', tx: 6, ty: 8, face: 'up' },
      { x: 5, y: 22, to: 'fenmoor_mart', tx: 5, ty: 7, face: 'up' },
      { x: 30, y: 7, to: 'fenmoor_gym', tx: 16, ty: 16, face: 'up' },
      { x: 37, y: 17, to: 'fenmoor_house1', tx: 4, ty: 7, face: 'up' },
      { x: 47, y: 27, to: 'fenmoor_house2', tx: 4, ty: 7, face: 'up' },
    ],
    npcs: [
      makeNpc('fenmoor_hiker', 32, 10, 'down'),
      makeNpc('fenmoor_rain_girl', 18, 22, 'down', 'turn'),
      makeNpc('fenmoor_lantern_keeper', 9, 35, 'right'),
      makeNpc('fenmoor_kid', 10, 26, 'down', 'wander'),
      makeNpc('fenmoor_boatman', 30, 26, 'left', 'turn', {
        name: 'Boardwalk Keeper',
        sprite: 'npc_gentleman',
        lines: [
          'I mend these boardwalks plank by plank.',
          'The marsh used to lap right up to them. Now look: the water is lower every week.',
        ],
      }),
      makeNpc('fenmoor_netter', 46, 29, 'up', 'turn', {
        sprite: 'npc_school_kid_m',
        lines: ["I fish for Surskit off the deck. They skate on the water like it's ice!"],
      }),
    ],
    items: [{ id: 'awakening', x: 49, y: 34, item: 'awakening', hidden: true }],
    signs: [
      { x: 15, y: 30, text: ['FENMOOR', 'Lanterns in the mist. Mind your step on the boardwalks.'] },
      { x: 26, y: 9, text: ['FENMOOR GYM', 'Leader: Bram. "Small wings, big hearts."'] },
      { x: 33, y: 41, text: ['South: Route 4, Rainmere Marsh.'] },
      locked(23, 27, 'Nobody answers. A lantern glows in the window.'),
      locked(5, 28, 'The door is locked. Wet boots stand outside.'),
      locked(40, 34, 'The door is locked. A Net Ball hangs on the door like a wreath.'),
      locked(18, 36, 'The door is locked. Someone inside is humming.'),
    ],
    west: { to: 'mossgrove', dy: -26 },
    south: {
      to: 'route4',
      dx: -12,
      badges: 2,
      lines: [
        'A marsh ranger is standing on the boardwalk.',
        '"The marsh past here is no place for beginners. Come back with Fenmoor\'s badge."',
      ],
    },
  });
  maps.fenmoor_center = centerWithNurse('fenmoor_center', 'fenmoor', 6, 17, 'Fenmoor Pokémon Center', 'fenmoor_nurse');
  maps.fenmoor_mart = martWithClerk(
    'fenmoor_mart',
    'fenmoor',
    5,
    23,
    ['pokeball', 'greatball', 'netball', 'potion', 'superpotion', 'antidote', 'parlyzheal', 'awakening', 'burnheal', 'escaperope', 'repel'],
    'Fenmoor Mart',
    'fenmoor_clerk',
  );
  maps.fenmoor_house1 = house('fenmoor_house1', 'fenmoor', 37, 18, [makeNpc('fenmoor_namer', 6, 4, 'left')], 'Stilt House', 0, {
    room: 'stilt',
  }); // (rooms: replicas of Gemini's, Sondre 2026-11-30)
  maps.fenmoor_house2 = house('fenmoor_house2', 'fenmoor', 47, 28, [makeNpc('fenmoor_tutor', 2, 5, 'right')], 'Lantern House', 3, {
    room: 'lantern',
  });
  // the Bug gym, "the Canopy Web": a code replica of Gemini's Gym 2 screens (Sondre 2026-11-28: "I think for the gyms we should
  // use the same gemini method for creating the rooms and stuff"; research/advstyle/pieces/gym_2_fenmoor/{overview,floor,canopy}).
  // Positions are Gemini's screen in tiles (33 x 18), spaced out 1.5x (docs/adventure/SPACING.md), as Corriden Gym. Two floors
  // inside a hollow tree: the mossy root floor (terraces with bark faces, stairs and ladders) and the canopy (stumps at different
  // heights over the dark, joined by vine bridges). Green vines hold; a brown one snaps and drops you to the same spot on the root
  // floor; ringing a bell flower swaps the colours of the vines it names. The canopy's vines start as Bram left them, every climb.
  // tools/advgymsolve.mjs checks both floors together; tools/advgym2test.mjs climbs it in the game.
  // The root floor: the bottom path by the door, the centre clearing on its bank, the root nook under the trunk, the west terraces
  // (the top-left one with its ladder and stairs), the east terraces climbing to the trunk stairs and the ladder up the trunk wall.
  maps.fenmoor_gym = gym('fenmoor_gym', 'fenmoor', 30, 8, {
    scale: 1.5,
    name: 'Fenmoor Gym',
    w: 33,
    h: 18,
    floor: 'leaf',
    paint: (rect, { blob }) => {
      rect('W', 0, 0, 33, 18);
      blob('_', 16.5, 16.5, 14.2, 2.5, 201, 0.1);
      rect('_', 4, 15, 25, 3);
      rect('_', 2, 14, 3, 3); // the bottom path
      blob('x', 16.6, 6.9, 2.2, 1.3, 203, 0.1);
      blob('_', 16.6, 5.0, 2.0, 1.2, 204, 0.1);
      rect('=', 15.4, 6, 1, 2.6); // the root nook under the trunk
      blob('x', 15.5, 12.2, 5.2, 2.2, 205, 0.1);
      blob('_', 15.5, 10.4, 4.8, 2.3, 206, 0.1);
      rect('_', 10, 9, 3, 2);
      rect('=', 16, 12.4, 1, 2.6); // the centre clearing, its stairs down
      blob('x', 24.6, 7.8, 5.2, 1.4, 207, 0.1);
      blob('_', 24.6, 5.8, 5.2, 1.5, 208, 0.1);
      rect('_', 19, 4.6, 4, 2.4);
      rect('_', 27.6, 4.8, 1.8, 1.2); // the east upper terrace
      rect('=', 19.4, 1, 1.4, 3.6);
      rect('W', 20.2, 1, 0.6, 1);
      rect('=', 28.4, 1, 0.6, 3.8); // the trunk stairs, the ladder up the trunk wall
      rect('=', 24.4, 7.4, 1.4, 2.4); // stairs down to the east middle terrace
      blob('x', 27, 11.6, 3.4, 1.3, 209, 0.1);
      blob('_', 27, 10.2, 3.4, 1.2, 210, 0.1);
      rect('=', 27, 11.2, 1.4, 3.8); // the east middle terrace, its stairs down
      blob('x', 21.8, 13.2, 1.7, 1.2, 211, 0.1);
      blob('_', 21.6, 11.8, 1.8, 1.1, 212, 0.1);
      rect('_', 19.6, 11, 2, 1.4);
      rect('x', 23.2, 9.8, 0.8, 3.4); // the east nook off the clearing, a root between
      blob('x', 8.5, 7.0, 4.6, 1.5, 213, 0.1);
      blob('_', 8.5, 5.0, 4.6, 1.5, 214, 0.1);
      rect('=', 10.8, 6.8, 0.8, 2.4);
      rect('=', 5, 6.8, 1, 2.4); // the top-left terrace, its ladder and stairs
      blob('x', 5.2, 11.8, 3.0, 1.3, 215, 0.1);
      blob('_', 5.2, 10.2, 3.0, 1.2, 216, 0.1);
      rect('=', 2.8, 11.2, 0.8, 3); // the west terrace, its ladder down
      rect('D', 16, 17, 1, 1);
    },
    items: [
      { id: 'fenmoor_gym_nook', x: 16.6, y: 4.6, item: 'superpotion' },
      { id: 'fenmoor_gym_west', x: 3.6, y: 9.6, item: 'revive' },
    ],
    warps: [
      { x: 19.4, y: 1, to: 'fenmoor_gym_canopy', tx: 16.2, ty: 16.4, face: 'up' },
      { x: 28.4, y: 1, to: 'fenmoor_gym_canopy', tx: 27.6, ty: 16.4, face: 'up' },
    ],
    gymStart: [16, 16],
    gymGoal: [19.4, 1],
    people: [
      makeTrainer('fenmoor_gym_wes', 29.6, 9.8, 'left'),
      guide('fenmoor_gym_guide', 13, 16, [
        "Hey, challenger! Bram's up in the canopy, in his nest at the top of the tree.",
        'Green vines hold. Brown vines snap, and down you go! Ring a bell flower and the vines it names swap colours. Bug types hate Fire, Flying and Rock!',
      ]),
    ],
    objects: [
      makeObject('fenladder', 28.4, 1, 0.6, 3.8, { grow: true, flat: true }),
      makeObject('fenladder', 10.8, 6.8, 0.8, 2.4, { grow: true, flat: true }),
      makeObject('fenladder', 2.8, 11.2, 0.8, 3, { grow: true, flat: true }),
    ],
  });
  // the canopy: Bram's leaf nest at the top middle on the great trunk; the centre stump (two lobes, a step between) below it;
  // the west stumps (top, middle, bottom: stairs and a ladder down the trunks), the east stumps (top, middle, bottom: stairs),
  // the bottom-middle stump where the trunk stairs come up, a plank bridge to the west. Vines: a (bottom to centre), b (centre to
  // the nest), c (top-west to centre), d (middle-west to centre), e (bottom to bottom-east), f (the nest to top-east), g (centre
  // to top-east), h (centre to middle-east). Bells: on the top-west, middle-west, centre, top-east and middle-east stumps.
  maps.fenmoor_gym_canopy = build({
    scale: 1.5,
    id: 'fenmoor_gym_canopy',
    name: 'Fenmoor Gym Canopy',
    w: 33,
    h: 18,
    indoor: true,
    fill: 'V',
    floor: 'leaf',
    paint(rect, { blob }) {
      rect('x', 13.6, 2, 6.6, 6); // the great trunk under the nest
      blob('x', 16.5, 3.0, 4.2, 1.8, 301, 0.08);
      blob('_', 16.5, 1.3, 4.2, 1.7, 302, 0.08); // N, the nest
      blob('x', 7.0, 7.3, 2.6, 1.5, 303, 0.1);
      blob('_', 7.0, 5.5, 2.6, 1.4, 304, 0.1); // TL
      blob('x', 26.8, 7.8, 2.6, 2.0, 305, 0.1);
      blob('_', 26.8, 5.4, 2.6, 1.4, 306, 0.1); // TR
      blob('x', 19.7, 10.3, 2.6, 1.5, 307, 0.1);
      blob('_', 19.7, 8.5, 2.6, 1.4, 308, 0.1); // C2, the centre's high lobe
      blob('x', 14.6, 11.1, 2.9, 1.6, 309, 0.1);
      blob('_', 14.6, 9.4, 2.9, 1.5, 310, 0.1); // C1, the centre's low lobe
      rect('x', 17.2, 7.4, 0.8, 3.6);
      rect('=', 17.2, 8.6, 0.8, 0.8); // the step between the lobes
      blob('x', 4.8, 12.1, 3.0, 1.5, 311, 0.1);
      blob('_', 4.8, 10.4, 3.0, 1.5, 312, 0.1); // LM
      blob('x', 28.4, 12.5, 2.5, 1.4, 313, 0.1);
      blob('_', 28.4, 11.0, 2.5, 1.3, 314, 0.1); // RM
      rect('B', 8.6, 15.6, 4, 2); // the plank bridge
      blob('_', 16.2, 16.8, 4.2, 1.9, 315, 0.08);
      blob('_', 5.8, 16.4, 3.3, 1.9, 316, 0.1);
      blob('_', 27.8, 16.5, 3.6, 1.9, 317, 0.1); // B, BL, BR
      rect('=', 6, 6.6, 1, 2.8);
      rect('=', 4.4, 11.7, 0.8, 3.2);
      rect('=', 27, 12, 1.4, 2.8);
    }, // TL-LM stairs, LM-BL ladder, RM-BR stairs
    vines: {
      a: {
        green: false,
        tag: '#f0c040',
        pts: [
          [15.8, 10.6],
          [15.8, 15.4],
        ],
      },
      b: {
        green: false,
        tag: '#e86a9a',
        pts: [
          [18.8, 2.2],
          [18.8, 7.8],
        ],
      },
      c: {
        green: false,
        tag: '#60c8f0',
        pts: [
          [9.0, 5.6],
          [13.4, 8.4],
        ],
      },
      d: {
        green: true,
        tag: '#b080f0',
        pts: [
          [7.2, 10.4],
          [13.4, 10.4],
        ],
      },
      e: {
        green: true,
        tag: '#f08a3a',
        pts: [
          [19.6, 16.8],
          [25.0, 16.8],
        ],
      },
      f: {
        green: false,
        tag: '#f4f4f4',
        pts: [
          [20.2, 1.2],
          [25.0, 4.6],
        ],
      },
      g: {
        green: false,
        tag: '#40d0a0',
        pts: [
          [21.2, 7.6],
          [25.4, 6.2],
        ],
      },
      h: {
        green: false,
        tag: '#e04848',
        pts: [
          [21.6, 9.6],
          [26.6, 11.2],
        ],
      },
    },
    bells: [
      { x: 5.6, y: 4.6, swap: ['b', 'd'], color: 'cyan' },
      { x: 2.8, y: 9.6, swap: ['a', 'c'], color: 'cyan' },
      { x: 20.6, y: 9.0, swap: ['g', 'h'], color: 'cyan' },
      { x: 28.4, y: 4.6, swap: ['f', 'c'], color: 'pink' },
      { x: 29.8, y: 10.4, swap: ['g', 'a'], color: 'pink' },
    ],
    fallTo: 'fenmoor_gym',
    fallLines: ['SNAP! The brown vine gave way and you tumbled to the root floor below!'],
    objects: [
      { kind: 'fennest', grow: true, x: 12.2, y: 0, w: 8.6, h: 3.2, flat: true },
      { kind: 'fenladder', grow: true, x: 4.4, y: 11.7, w: 0.8, h: 3.2, flat: true },
    ],
    warps: [
      { x: 16.2, y: 17.4, to: 'fenmoor_gym', tx: 19.4, ty: 2.4, face: 'down' },
      { x: 27.6, y: 17.4, to: 'fenmoor_gym', tx: 28.4, ty: 2.4, face: 'down' },
    ],
    gymStart: [16.2, 16.4],
    gymGoal: [16.5, 0.8],
    npcs: [makeTrainer('fenmoor_gym_lark', 3.2, 11.2, 'right'), makeTrainer('leader_bram', 16.5, 0.8, 'down')],
  });

  // ================================================================ Route 4 "Rainmere Marsh": boardwalks, reeds, pools, the weather tower
  maps.route4 = build({
    scale: 1.25,
    id: 'route4',
    name: 'Route 4',
    w: 40,
    h: 60,
    area: 'route4',
    biome: 'rain',
    weather: 'rain',
    arena: 'route103',
    fill: 'w',
    paint(rect) {
      raggedBand(rect, 'T', 'w', 0, 60, 0, 3, 3, 71);
      raggedBand(rect, 'T', 'e', 0, 60, 39, 3, 3, 72);
      raggedBand(rect, 'T', 'n', 0, 40, 0, 2, 2, 73);
      raggedBand(rect, 'T', 's', 0, 40, 59, 2, 2, 74);
      // muddy islands in the shallow marsh water
      blob(rect, '.', 19, 4, 7, 4, 75);
      blob(rect, '.', 13, 13, 6, 4, 76);
      blob(rect, '.', 27, 10, 5, 3, 77);
      blob(rect, '.', 22, 24, 8, 6, 78);
      blob(rect, '.', 12, 33, 5, 3, 79);
      blob(rect, '.', 31, 37, 2, 1, 80, 0.1);
      blob(rect, '.', 18, 42, 6, 4, 81);
      blob(rect, '.', 28, 47, 5, 3, 82);
      blob(rect, '.', 12, 51, 5, 3, 83);
      blob(rect, '.', 18, 56, 7, 3, 84);
      blob(rect, '.', 32, 20, 3, 2, 85);
      blob(rect, '.', 30, 54, 3, 2, 86);
      // the dry path along the west bank (cracked rocks block it: Smash Glove)
      trail(
        rect,
        '.',
        [
          [10, 14],
          [6, 18],
          [5, 26],
          [6, 36],
          [9, 44],
          [10, 50],
        ],
        2,
      );
      rect('R', 6, 22, 2, 1);
      rect('R', 7, 42, 2, 1);
      // tall grass on the islands
      blob(rect, 'g', 22, 4, 2, 1, 87);
      blob(rect, 'g', 13, 13, 3, 2, 88);
      blob(rect, 'g', 28, 9, 2, 1, 89);
      blob(rect, 'g', 26, 20, 2, 1, 90);
      blob(rect, 'g', 16, 26, 2, 2, 91);
      blob(rect, 'g', 11, 33, 3, 1, 92);
      blob(rect, 'g', 21, 43, 3, 2, 93);
      blob(rect, 'g', 29, 47, 2, 1, 94);
      blob(rect, 'g', 10, 51, 2, 2, 95);
      blob(rect, 'g', 32, 20, 2, 1, 96);
      // the boardwalk south (north gate columns 18-21, south gate columns 16-19)
      trail(
        rect,
        'p',
        [
          [19, 0],
          [19, 5],
          [15, 11],
          [15, 16],
          [19, 20],
          [19, 30],
          [16, 34],
          [16, 42],
          [18, 48],
          [17, 53],
          [17, 59],
        ],
        2,
      );
      blob(rect, '.', 24, 27, 5, 3, 97, 0.15);
      rect('.', 21, 29, 7, 3);
      rect('p', 18, 0, 4, 2);
      rect('p', 16, 57, 4, 3);
      rect('p', 21, 29, 4, 2); // (the spur to the tower door)
      rect(',', 26, 26, 2, 1);
      rect(',', 21, 55, 2, 1);
      rect('S', 21, 3, 0.8, 0.8); // (0.8: the signpost stays one tile at scale 1.25)
      rect('T', 0, 0, 18, 1);
      rect('T', 22, 0, 18, 1);
      rect('T', 0, 59, 16, 1);
      rect('T', 20, 59, 20, 1); // (only the two gates go on) r('S', 15, 56); r('S', 21, 27);
    },
    objects: [
      makeObject('house', 22, 23, 5, 6, { door: 2, roof: 'slate', brick: true }), // the weather tower (door 24,28; Gemini's c0_r1 / c1_r1 draw it as this slate cottage, a red-brick chimney: brick)
      makeObject('reeds', 13, 9),
      makeObject('reeds', 8, 13),
      makeObject('reeds', 24, 13),
      makeObject('reeds', 30, 12),
      makeObject('reeds', 15, 21),
      makeObject('reeds', 28, 28),
      makeObject('reeds', 8, 32),
      makeObject('reeds', 14, 35),
      makeObject('reeds', 13, 41),
      makeObject('reeds', 23, 40),
      makeObject('reeds', 24, 48),
      makeObject('reeds', 32, 48),
      makeObject('reeds', 7, 31),
      makeObject('reeds', 6, 31),
      makeObject('reeds', 15, 52),
      makeObject('reeds', 25, 57),
      makeObject('reeds', 12, 4),
      makeObject('reeds', 34, 21),
      makeObject('boglily', 9, 8, 2, 1, { flat: true }),
      makeObject('boglily', 31, 15, 2, 1, { flat: true }),
      makeObject('boglily', 9, 25, 2, 1, { flat: true }),
      makeObject('boglily', 27, 36, 2, 1, { flat: true }),
      makeObject('boglily', 33, 31, 2, 1, { flat: true }),
      makeObject('boglily', 22, 50, 2, 1, { flat: true }),
      makeObject('boglily', 31, 42, 2, 1, { flat: true }),
      makeObject('boglily', 9, 39, 2, 1, { flat: true }),
      makeObject('boglily', 25, 15, 2, 1, { flat: true }),
    ],
    npcs: [
      makeTrainer('route4_fisherman_gil', 21, 18, 'left'),
      makeTrainer('route4_parasol_ines', 13, 16, 'right'),
      makeTrainer('route4_guitarist_rex', 21, 40, 'left'),
      makeTrainer('route4_breeder_fern', 13, 34, 'right'),
      makeTrainer('route4_schoolkid_ada', 16, 52, 'right'),
      makeTrainer('calm_grunt_m1', 23, 31, 'up'),
      makeTrainer('calm_grunt_m2', 26, 30, 'left'),
      // set free when Sable is beaten (the crates in the weather tower): playing by the tower door
      makeNpc('route4_free_tympole', 22, 29, 'down', 'wander', {
        monKey: 'tympole',
        showBeaten: 'calm_dree_1',
        name: 'Tympole',
        lines: ['Tympole: Bloop!', 'It hums a happy little tune in a puddle.'],
      }),
      makeNpc('route4_free_lotad', 27, 29, 'down', 'wander', {
        monKey: 'lotad',
        showBeaten: 'calm_dree_1',
        name: 'Lotad',
        lines: ['Lotad: Lo-lo!', 'Its leaf is standing up straight again.'],
      }),
      makeNpc('route4_free_croagunk', 21, 30, 'down', 'wander', {
        monKey: 'croagunk',
        showBeaten: 'calm_dree_1',
        name: 'Croagunk',
        lines: ['Croagunk: Croak!', 'It puffs its cheeks at you. That might be a thank-you.'],
      }),
      // the marsh's people (GYM3_RELEASE.md: Route 4 had none); their lines follow the silence and Sable
      makeNpc('route4_marsh_painter', 17, 15, 'right'),
      makeNpc('route4_frog_kid', 15, 40, 'down', 'wander'),
      makeNpc('route4_ferryman', 19, 53, 'up'),
    ],
    items: [
      { id: 'superpotion', x: 31, y: 37, item: 'superpotion' },
      { id: 'bigpearl', x: 5, y: 30, item: 'bigpearl', hidden: true },
    ],
    signs: [
      { x: 21, y: 3, text: ['ROUTE 4 "RAINMERE MARSH"', 'North: Fenmoor.  South: Route 5.'] },
      { x: 15, y: 56, text: ['ROUTE 4 "RAINMERE MARSH"', 'It used to rain here every day.'] },
      { x: 21, y: 27, text: ['RAINMERE WEATHER TOWER', "Measuring the marsh's rain since 1924."] },
    ],
    warps: [{ x: 24, y: 28, to: 'route4_tower', tx: 5, ty: 7, face: 'up' }],
    north: { to: 'fenmoor', dx: 12 },
    south: { to: 'route5', dx: -10 },
    west: { to: 'duskhollow', dy: -19, fixed: true },
    east: { to: 'sourmire', dy: -14 },
    carve: [
      ['.', 0, 30, 5, 2],
      ['.', 33, 20, 7, 2],
    ], // (type homes)   (west dy, fixed: the scaled rows 38-39 land on Duskhollow's dry opening, rows 19-20, not in its pool)
  });
  maps.route4_tower = build({
    id: 'route4_tower',
    name: 'Weather Tower',
    w: 11,
    h: 9,
    indoor: true,
    onEnter: 'calmTower',
    fill: '_',
    floor: 'steel',
    room: 'tower',
    gapX: 90, // (a replica of Gemini's room, Sondre 2026-11-30)
    paint(rect) {
      rect('W', 0, 0, 11, 2);
      rect('D', 5, 8, 1, 1);
    },
    objects: [
      makeObject('machine', 1, 2, 2, 1),
      makeObject('machine', 8, 2, 2, 1),
      makeObject('pc', 5, 1),
      makeObject('shelfl', 0, 7, 2, 1),
      makeObject('mat', 4, 8, 3, 1, { flat: true }),
      makeObject('crate', 1, 4, 1, 1, { sortUp: 6 }),
      makeObject('crate', 3, 5, 1, 1, { sortUp: 6 }),
      makeObject('crateb', 7, 5, 1, 1, { sortUp: 6 }),
    ], // (crates: the marsh Pokémon are drawn in them while caged; sortUp: behind them)
    npcs: [
      makeTrainer('calm_dree_1', 5, 3, 'down'),
      makeNpc('route4_scientist', 9, 5, 'left'),
      // the marsh's Pokémon in Team Harness's crates (REGION step 6) until Sable is beaten; then they are outside, home again
      makeNpc('route4_crate_tympole', 1, 4, 'down', 'still', {
        monKey: 'tympole',
        caged: true,
        hideWhenBeaten: 'calm_dree_1',
        name: 'Tympole',
        lines: ['A Tympole is shut in a crate. It blinks at you through the bars.', 'A label reads: "STOCK: MARSH. DO NOT FEED."'],
      }),
      makeNpc('route4_crate_lotad', 3, 5, 'down', 'still', {
        monKey: 'lotad',
        caged: true,
        hideWhenBeaten: 'calm_dree_1',
        name: 'Lotad',
        lines: ['A Lotad sits in a crate. Its leaf is drooping.'],
      }),
      makeNpc('route4_crate_croagunk', 7, 5, 'down', 'still', {
        monKey: 'croagunk',
        caged: true,
        hideWhenBeaten: 'calm_dree_1',
        name: 'Croagunk',
        lines: ['A Croagunk glares out of its crate. It does not look happy about this.'],
      }),
    ],
    signs: [
      { x: 1, y: 2, text: ['Cloud tanks. They are full of grey, rumbling rain clouds.'] },
      { x: 8, y: 2, text: ['A rain gauge. The needle has not moved in a week.'] },
    ],
    warps: [{ x: 5, y: 8, to: 'route4', tx: 24, ty: 29, face: 'down' }],
  });

  // ================================================================ Route 5 "Gullwing Coast": a sunny beach going east
  maps.route5 = build({
    scale: 1.25,
    id: 'route5',
    name: 'Route 5',
    w: 60,
    h: 30,
    area: 'route5',
    biome: 'beach',
    arena: 'shamouti',
    paint(rect) {
      raggedBand(rect, 'T', 'n', 0, 60, 0, 2, 3, 101);
      raggedBand(rect, 'T', 'w', 0, 22, 0, 2, 2, 102);
      raggedBand(rect, 's', 'n', 0, 60, 13, 3, 3, 103);
      rect('s', 0, 16, 60, 8); // the beach
      raggedBand(rect, 'w', 's', 0, 60, 29, 7, 3, 104);
      raggedBand(rect, 'q', 's', 0, 60, 29, 3, 2, 105); // the sea
      blob(rect, 'w', 13, 23, 6, 3, 106);
      blob(rect, 'w', 47, 23, 4, 2, 107); // two bays
      rect('T', 24, 3, 4, 2);
      rect('T', 22, 2, 2, 2);
      rect('T', 50, 2, 5, 3);
      rect('T', 51, 5, 3, 1);
      rect('R', 28, 4, 0.8, 0.8);
      rect('R', 49, 5, 0.8, 0.8);
      rect('R', 2, 21, 0.8, 0.8); // tree clumps, rocks
      // rock pools on the sand
      rect('w', 32, 18, 2, 2);
      rect('w', 33, 17, 1, 1);
      rect('R', 31, 18, 0.8, 0.8);
      rect('R', 34, 16, 0.8, 0.8);
      rect('R', 34, 19, 0.8, 0.8);
      rect('R', 32, 20, 0.8, 0.8);
      // beach grass
      blob(rect, 'g', 18, 18, 4, 2, 110);
      blob(rect, 'g', 37, 9, 4, 3, 111);
      blob(rect, 'g', 51, 18, 4, 2, 112);
      blob(rect, 'g', 19, 7, 3, 3, 113);
      blob(rect, 'g', 4, 12, 2, 2, 114);
      // the path: down from Route 4 (columns 6-9), then east along the shore
      trail(
        rect,
        'p',
        [
          [6, 0],
          [7, 6],
          [11, 11],
          [25, 11],
          [29, 13],
          [40, 13],
          [44, 11],
          [59, 11],
        ],
        3,
      );
      rect('p', 6, 0, 4, 2);
      rect('B', 41, 20, 1.6, 8); // the little pier, planks from the sand (it used to start in the water, cut off from the beach) out to its pilings (Gemini replica)
      raggedBand(rect, 'T', 'e', 0, 11, 59, 2, 2, 115);
      raggedBand(rect, 'x', 'e', 14, 30, 59, 3, 3, 116); // (the east edge: only the road goes on)
      rect('S', 10, 4, 0.8, 0.8);
      rect('S', 56, 9, 0.8, 0.8); // (0.8: rocks and signposts stay one tile at scale 1.25)
    },
    objects: [
      makeObject('palm', 3, 17),
      makeObject('palm', 9, 15),
      makeObject('palm', 23, 16),
      makeObject('palm', 28, 19),
      makeObject('palm', 39, 17),
      makeObject('palm', 45, 16),
      makeObject('palm', 55, 17),
      makeObject('palm', 14, 15),
      makeObject('palm', 58, 15),
      makeObject('reeds', 12, 8),
      makeObject('reeds', 30, 7),
    ],
    npcs: [
      makeTrainer('route5_beauty_coral', 18, 15, 'up'),
      makeTrainer('route5_jogger_tad', 27, 8, 'down'),
      makeTrainer('route5_twins_lu_li', 36, 16, 'up'),
      makeTrainer('route5_parasol_odette', 47, 15, 'up'),
      makeTrainer('route5_policeman_hobb', 53, 8, 'down'),
      makeNpc('route5_beachcomber', 8, 18, 'down', 'turn'),
      makeNpc('route5_pier_fisher', 41, 27, 'down'),
      makeNpc('route5_cyclist', 47, 9, 'down', 'turn'),
    ], // (townspeople, WORLD_LIFE.md)
    items: [
      { id: 'pearl', x: 30, y: 18, item: 'pearl' },
      { id: 'netball', x: 35, y: 18, item: 'netball' },
      { id: 'stardust', x: 55, y: 19, item: 'stardust', hidden: true },
    ],
    signs: [
      { x: 10, y: 4, text: ['ROUTE 5 "GULLWING COAST"', 'North: Route 4.  East: Saltreach City.'] },
      { x: 56, y: 9, text: ['SALTREACH CITY', 'Follow the lighthouse!'] },
    ],
    north: { to: 'route4', dx: 10 },
    east: { to: 'saltreach', dy: 9 },
  });

  // ================================================================ Saltreach City: the harbour, the market street, the lighthouse point
  // Saltreach City (rebuilt 2026-11-27, the benchmark): the harbour of the south wind. Districts: the old town round a paved
  // market square (the Center, the Mart, market stalls, a fountain), the hill quarter of houses on a raised terrace to the north
  // (stairs up), the harbour front with the fish market, the docks, piers and the water gym, and the lighthouse on its rocky
  // point in the east. West: Route 5. East (up the cliff road): Route 7. South over the water: Route 6.
  maps.saltreach = build({
    scale: 1.25,
    id: 'saltreach',
    name: 'Saltreach City',
    w: 66,
    h: 52,
    biome: 'beach',
    arena: 'aetherdeck',
    fly: { x: 12, y: 23 },
    paint(rect, { line }) {
      rect('T', 0, 0, 66, 52);
      blob(rect, '.', 32, 22, 30, 15, 141, 0.1);
      rect('.', 2, 4, 60, 30);
      rect('s', 0, 33, 66, 4);
      raggedBand(rect, 's', 'n', 0, 66, 31, 1, 2, 142); // the beach along the harbour
      rect('w', 0, 37, 66, 15);
      raggedBand(rect, 'w', 'n', 0, 66, 36, 1, 2, 143);
      rect('q', 0, 45, 66, 7);
      raggedBand(rect, 'q', 'n', 0, 66, 43, 1, 3, 144);
      // the hill quarter: a raised terrace (cliff face along row 12), stairs up from the square
      rect('x', 2, 2, 62, 2);
      raggedBand(rect, 'x', 'n', 2, 64, 12, 1, 1, 145);
      rect('x', 2, 12, 15, 1);
      rect('x', 20, 12, 30, 1);
      rect('x', 53, 12, 4, 1);
      rect('=', 17, 12, 3, 1);
      rect('=', 50, 12, 3, 1);
      // the east cliffs and the road up to Route 7
      rect('x', 58, 4, 8, 6);
      rect('x', 60, 13, 6, 18);
      rect('x', 58, 14, 2, 4);
      line(
        'Q',
        [
          [46, 21],
          [52, 17],
          [56, 13],
          [60, 11],
          [66, 11],
        ],
        3,
      );
      // streets: the avenue from Route 5 (rows 20-22), the market square, down to the harbour, the docks
      rect('Q', 0, 20, 50, 3);
      blob(rect, 'Q', 22, 18, 7, 4, 146, 0.08);
      rect('Q', 32, 22, 3, 12);
      rect('Q', 8, 22, 2, 11);
      rect('p', 2, 33, 58, 2);
      rect('p', 6, 6, 52, 2);
      line(
        'p',
        [
          [18, 8],
          [18, 12],
        ],
        2,
      );
      line(
        'p',
        [
          [51, 8],
          [51, 12],
        ],
        2,
      );
      // piers out over the water (the paths across water become planks)
      rect('p', 12, 35, 1.6, 9);
      rect('p', 26, 35, 1.6, 7);
      rect('B', 44, 35, 3, 5);
      rect('B', 40, 40, 11, 3); /* (the gym pier: a wide deck) */ /* (1.6: the two piers stay 2 planks wide at scale 1.25) */
      // the rocky point with the lighthouse
      blob(rect, 'x', 59, 36, 4.5, 2.6, 147, 0.2);
      blob(rect, 's', 54, 34, 4, 2, 148);
      rect('.', 56, 33, 3, 2);
      rect('x', 65, 31, 1, 5); // (rocks close the beach at the east edge: walking off it went round the Road Guards onto Route 7's road)
      // greens, flowers, hedges, trees
      rect('T', 4, 4, 2, 2);
      rect('T', 30, 4, 2, 2);
      rect('T', 56, 8, 2, 2);
      rect('T', 2, 26, 2, 3);
      rect('T', 42, 26, 2, 2);
      blob(rect, ',', 14, 9, 2, 1, 149);
      blob(rect, ',', 37, 9, 2, 1.2, 150);
      blob(rect, ',', 3, 17, 1.6, 1, 151);
      blob(rect, ',', 52, 27, 2, 1, 152);
      rect('b', 26, 25, 4, 1);
      rect('b', 36, 15, 4, 1);
      rect('T', 0, 17, 1, 3);
      rect('T', 0, 23, 1, 3); // (the west gate: rows 20-22)
      rect('S', 3, 19, 0.8, 0.8);
      rect('S', 31, 31, 0.8, 0.8);
      rect('S', 21, 25, 0.8, 0.8);
      rect('S', 56, 16, 0.8, 0.8);
      rect('S', 17, 14, 0.8, 0.8); // (0.8: the signposts stay one tile at scale 1.25)
    },
    objects: [
      makeObject('center', 4, 14, 6, 5, { door: 3 }),
      makeObject('mart', 12, 15, 4, 4, { door: 1 }),
      makeObject('house', 22, 7, 5, 4, { door: 2, roof: 'blue' }),
      makeObject('house', 8, 7, 5, 4, { door: 2, roof: 'teal' }),
      makeObject('bighouse', 34, 7, 6, 4, { door: 3, roof: 'blue' }),
      makeObject('house', 44, 7, 5, 4, { door: 2, roof: 'red' }),
      makeObject('house', 13, 26, 5, 4, { door: 2, roof: 'blue' }),
      makeObject('bighouse', 20, 26, 6, 4, { door: 3, roof: 'teal' }), // the Old Sailor's house, the bike shop
      makeObject('house', 36, 15, 5, 4, { door: 2, roof: 'slate' }),
      makeObject('gym', 36, 24, 9, 7, { door: 4, roof: 'teal', style: 'water' }),
      makeObject('house', 48, 24, 5, 4, { door: 2, roof: 'blue' }),
      makeObject('lighthouse', 58, 35, 2, 2),
      makeObject('fountain', 20, 17, 6, 2),
      makeObject('stall', 2, 31, 2, 1),
      makeObject('stall', 16, 31, 2, 1),
      makeObject('stall', 29, 31, 2, 1),
      makeObject('stallflowers', 25, 21, 2, 1),
      makeObject('palm', 2, 30),
      makeObject('palm', 21, 31),
      makeObject('palm', 47, 32),
      makeObject('palm', 54, 31),
      makeObject('palm', 30, 13),
      makeObject('palm', 6, 30),
      makeObject('palm', 42, 14),
      makeObject('lantern', 11, 23),
      makeObject('lantern', 31, 23),
      makeObject('lantern', 45, 19),
      makeObject('lantern', 30, 32),
      makeObject('lantern', 18, 16),
      makeObject('lantern', 27, 16),
      makeObject('flag', 46, 39),
    ],
    warps: [
      { x: 7, y: 18, to: 'saltreach_center', tx: 6, ty: 8, face: 'up' },
      { x: 13, y: 18, to: 'saltreach_mart', tx: 5, ty: 7, face: 'up' },
      {
        x: 40,
        y: 30,
        to: 'saltreach_gym',
        tx: 16,
        ty: 16,
        face: 'up',
        beaten: 'rival_3',
        lines: [
          'Wren: Hey! Over here, by the market!',
          "Wren: You're not going in to Maris before we battle. That's the rule now. My rule.",
        ],
      },
      { x: 15, y: 29, to: 'saltreach_house1', tx: 4, ty: 7, face: 'up' }, // (the playthrough walked past Wren: the gym waits for the battle)
      { x: 23, y: 29, to: 'saltreach_bikeshop', tx: 4, ty: 7, face: 'up' },
      { x: 24, y: 10, to: 'saltreach_house2', tx: 4, ty: 7, face: 'up' },
    ],
    npcs: [
      makeTrainer('rival_3', 30, 21, 'left', { hideBeaten: true }),
      // the road to Route 7 stays shut until the Tide Badge (GYM3_RELEASE.md: the story's order)
      makeNpc('saltreach_gate_crew', 63, 10, 'left', 'still', { hideWhenBeaten: 'leader_maris' }),
      makeNpc('saltreach_gate_keeper', 63, 11, 'left', 'still', { hideWhenBeaten: 'leader_maris' }),
      makeNpc('saltreach_gate_crew', 63, 12, 'left', 'still', { hideWhenBeaten: 'leader_maris' }),
      makeNpc('saltreach_harbormaster', 27, 34, 'down'),
      makeNpc('saltreach_lighthouse', 55, 35, 'right', 'turn'),
      makeNpc('saltreach_fisher', 13, 43, 'down', 'turn'),
      makeNpc('saltreach_sailor_kid', 26, 23, 'down', 'wander'),
      {
        id: 'saltreach_stall',
        x: 26,
        y: 20,
        face: 'down',
        walk: 'still',
        name: 'Stall Keeper',
        sprite: 'npc_waitress',
        lines: [
          'Krabby cakes! Seaweed rolls! Fresh from the harbour!',
          "...The market's been quiet since the wind dropped. Fewer boats, fewer fish.",
        ],
        says: [
          {
            if: { flag: 'hallOfFame', undone: 'caravan' },
            lines: [
              'A caravan came through again. Moves road to road, one camp a day.',
              'Their storyteller says if you visit often enough, they show you the camp nobody finds.',
            ],
          },
        ],
      },
      {
        id: 'saltreach_fishmonger',
        x: 17,
        y: 33,
        face: 'down',
        walk: 'still',
        name: 'Fishmonger',
        sprite: 'npc_pokefan_m',
        lines: ["Fresh catch! Well... yesterday's catch. The boats barely sail with no wind."],
      },
      {
        id: 'saltreach_hill_gran',
        x: 30,
        y: 9,
        face: 'down',
        walk: 'turn',
        sprite: 'npc_lady',
        lines: ['From the hill you can see the whole harbour.', 'On a clear day, Pearlcove island floats on the horizon like a pearl.'],
      },
      {
        id: 'saltreach_dock_kid',
        x: 45,
        y: 41,
        face: 'down',
        walk: 'wander',
        sprite: 'npc_school_kid_m',
        lines: ['The gym leader Maris swims out to the island and back every morning!'],
      },
    ],
    items: [{ id: 'pearl', x: 12, y: 43, item: 'pearl', hidden: true }],
    signs: [
      { x: 3, y: 19, text: ['SALTREACH CITY', 'The harbour of the south wind.'] },
      { x: 31, y: 31, text: ['SALTREACH GYM', 'Leader: Maris. "Go with the flow!"'] },
      { x: 21, y: 25, text: ['WAVE WHEELS BIKE SHOP', '"Faster than a Rapidash!"'] },
      { x: 56, y: 16, text: ['EAST: Route 7, the Sunscour Desert.', 'Carry water!'] },
      { x: 17, y: 14, text: ['THE HILL QUARTER', 'Mind the stairs.'] }, // (at the foot of the stairs: at scale 1.25 its old spot in the ledge's rocks could not be reached)
      locked(10, 10, 'The door is locked. Fishing nets hang out to dry.'),
      locked(37, 10, 'The door is locked. Seagulls nest on the roof.'),
      locked(46, 10, 'The door is locked.'),
      locked(38, 18, 'The door is locked. A ship in a bottle sits in the window.'),
      locked(50, 27, 'The door is locked. Wet footprints lead inside.'),
    ],
    west: { to: 'route5', dy: -11, fixed: true },
    east: {
      to: 'route7',
      dy: 36,
      fixed: true,
      badges: 3,
      lines: [
        'A dock worker is guarding the cliff road.',
        '"Rockfalls on the cliff road! Only trainers with Saltreach\'s badge go through."',
      ],
    },
    south: { to: 'route6', dx: -3 }, // (fixed at scale 1.25: the avenue, rows 25-28, onto Route 5's road; the cliff road, rows 12-15, onto Route 7's (rows 48-50 since Route 7's own scale 1.25); the open water on both edges is longer than either road and would win the automatic match)
  });
  if (maps.saltreach.scaledBy) {
    const [guardX, guardY] = maps.saltreach.pt(63, 10); // (scale 1.25 widens the cliff road to four rows: a fourth Road Guard on its top row, so the gate still shuts all of it)
    maps.saltreach.npcs.push(makeNpc('saltreach_gate_crew', guardX, guardY - 1, 'left', 'still', { hideWhenBeaten: 'leader_maris' }));
  }
  maps.saltreach_center = centerWithNurse('saltreach_center', 'saltreach', 7, 19, 'Saltreach Pokémon Center', 'saltreach_nurse');
  maps.saltreach_mart = martWithClerk(
    'saltreach_mart',
    'saltreach',
    13,
    19,
    [
      'pokeball',
      'greatball',
      'netball',
      'diveball',
      'superpotion',
      'antidote',
      'parlyzheal',
      'awakening',
      'burnheal',
      'iceheal',
      'escaperope',
      'repel',
      'superrepel',
      'waterstone',
    ],
    'Saltreach Mart',
    'saltreach_clerk',
  );
  maps.saltreach_house1 = house(
    'saltreach_house1',
    'saltreach',
    15,
    30,
    [makeNpc('saltreach_tutor', 6, 4, 'left')],
    "Old Sailor's House",
    2,
    {
      room: 'sailor',
      more: [makeObject('rope', 7, 3, 1, 1, { flat: true }), makeObject('nets', 6, 7, 3, 2)],
    },
  ); // (a replica of Gemini's room, Sondre 2026-11-30: a net, a barrel and rope in the corner)
  maps.saltreach_house2 = house(
    'saltreach_house2',
    'saltreach',
    24,
    11,
    [
      {
        id: 'saltreach_house2_wife',
        x: 2,
        y: 5,
        face: 'right',
        walk: 'turn',
        name: "Fisher's Wife",
        sprite: 'npc_lady',
        lines: ['My husband fishes off the long pier every day.', 'He says the Magikarp are bigger this year. He says that every year.'],
      },
    ],
    'House',
    1,
  );
  maps.saltreach_bikeshop = build({
    id: 'saltreach_bikeshop',
    name: 'Wave Wheels',
    w: 11,
    h: 9,
    indoor: true,
    fill: '_',
    room: 'bike',
    gapX: 64, // (a replica of Gemini's room, Sondre 2026-11-30)
    paint(rect) {
      rect('W', 0, 0, 11, 2);
      rect('D', 4, 8, 1, 1);
    },
    objects: [
      makeObject('counter', 3, 3, 4, 1),
      makeObject('shelfl', 8, 2, 3, 1),
      makeObject('shelf', 0, 2, 2, 1),
      makeObject('machine', 8, 5, 2, 1),
      makeObject('plant', 0, 7),
      /* (2026-12-06: the counter at the player's size, wheels and bells in the cases, roomart.js) */ makeObject('mat', 3, 8, 3, 1, {
        flat: true,
      }),
      makeObject('bikel', 0, 5),
      makeObject('biker', 10, 7),
    ],
    npcs: [makeNpc('saltreach_bikeshop', 5, 2, 'down')], // (x 5: at x 2 the parts box on the counter covered him, blind judge 2026-12-06)
    signs: [
      { x: 8, y: 5, text: ['A shiny new bicycle on a stand. Wheee!'] },
      { x: 9, y: 5, text: ['A shiny new bicycle on a stand. Wheee!'] },
    ],
    warps: [{ x: 4, y: 8, to: 'saltreach', tx: 23, ty: 30, face: 'down' }],
  });
  // the Water gym, "the Sluice Hall": a code replica of Gemini's Gym 3 screens (Sondre 2026-11-28: "I think for the gyms we should
  // use the same gemini method for creating the rooms and stuff"; research/advstyle/pieces/gym_3_saltreach/{overview,basins-low,
  // basins-high}). Positions are Gemini's screen in tiles (33 x 18), spaced out 1.5x (docs/adventure/SPACING.md), as Gyms 1 and 2.
  // A stone hall of three sunken basins, each edged in its colour (blue, green, red), between raised stone columns. A walkway runs
  // along each basin's floor. Low water: the walkways are dry, and you go down into a basin and up out of it only by stairs (a bare
  // rim is a drop). High water: the walkways drown, and the crates tied along them float up level with the rim: you step from the
  // rim to a crate and crate to crate. Sluice wheels set the water: the blue wheel the blue basin; the great valve on the dais
  // (under the three gauge tanks) the green and the red basins at once; the red wheel the red basin. The water stands as Maris
  // left it on every visit. tools/advgymsolve.mjs checks every water state; tools/advgym3test.mjs plays the clear in the game.
  // The hall: the south hall by the door, the west room's left walk and the blue wheel; the blue basin with the round well in it;
  // the west column (Abe) and its stairs up to the dais; the green basin with its L walkway, the stairs down the dais face and the
  // wooden steps up to the east ledge; the east column (Doug) and its long flight; the red basin and its north rim (the red wheel);
  // the east walk, where Maris waits in the doorway.
  maps.saltreach_gym = gym('saltreach_gym', 'saltreach', 40, 31, {
    scale: 1.5,
    name: 'Saltreach Gym',
    w: 33,
    h: 18,
    floor: 'water',
    paint: (rect, { blob }) => {
      rect('W', 0, 0, 33, 18);
      rect('_', 1.3, 14.7, 30.7, 2.6);
      rect('W', 1.3, 16.7, 0.7, 0.6);
      rect('W', 31.3, 16.7, 0.7, 0.6); // the south hall, its corners cut
      rect('_', 1.3, 4.7, 1.4, 10);
      rect('_', 1.3, 4.7, 4.7, 1.3);
      rect('x', 6, 5.3, 0.7, 0.7); // the west room's left walk and north strip, the sluice's foot
      rect('V', 2.7, 6, 7.3, 8.7);
      rect('x', 2.7, 6, 7.3, 1.3); // the blue basin, its north face
      blob('x', 6.33, 9.7, 2.9, 2.4, 401, 0.02);
      blob('V', 6.33, 9.7, 2.1, 1.7, 402, 0.02); // the round well (map.well below: its true shape)
      rect('&', 6, 8.7, 0.7, 5.3);
      rect('&', 6.7, 13.3, 3.3, 0.7);
      rect('=', 6, 14, 0.7, 0.7); // its walkway into the well, the branch to the west column, the stairs
      rect('_', 6.7, 4.7, 3.3, 1.3);
      rect('_', 10, 4.7, 2, 9.3);
      rect('x', 10, 14, 2, 0.7); // the west column (its top strip), its foot
      rect('=', 12, 4.7, 1.3, 1.3);
      rect('x', 12, 6, 1.3, 0.7);
      rect('_', 13.3, 4.7, 6.7, 2);
      rect('W', 20, 4.7, 0.7, 3); // the stairs up to the dais, the dais, the pipe stack
      rect('V', 12, 6.7, 8.7, 8);
      rect('x', 12, 6.7, 8.7, 1.3); // the green basin, the dais face
      rect('=', 14.7, 6.7, 0.7, 1.3);
      rect('&', 14.7, 8, 0.7, 5.3);
      rect('&', 12, 12.7, 7, 0.6);
      rect('=', 18.7, 10, 0.6, 2.7); // stairs down the dais face, the L walkway, the wooden steps
      rect('_', 17.3, 8, 3.4, 2); // the east ledge
      rect('_', 20.7, 4.7, 2, 9.3);
      rect('x', 20.7, 14, 2, 0.7);
      rect('=', 21.3, 5.3, 1.4, 2.7);
      rect('W', 22.7, 4.7, 0.6, 1.3); // the east column, its foot, its long flight
      rect('V', 22.7, 6, 8, 8.7);
      rect('x', 22.7, 6, 8, 1.3);
      rect('_', 23.3, 4.7, 7.4, 1.3); // the red basin, its north face, its north rim
      rect('=', 28, 6, 0.7, 1.3);
      rect('&', 28, 7.3, 0.7, 1.4);
      rect('&', 23.3, 8.7, 7.4, 0.6);
      rect('=', 22.7, 8.7, 0.6, 0.6); // the stairs down from the north rim, the walkway, the stairs from the east column
      rect('_', 30.7, 7.3, 1.3, 6);
      rect('x', 30.7, 13.3, 1.3, 1.4);
      rect('_', 32, 6.7, 0.7, 2); // the east walk, its foot, Maris's doorway
      rect('D', 16, 17, 1, 1);
    },
    pools: {
      blue: { high: false, color: '#3f6fc0', area: [2.7, 6, 7.3, 8.7] },
      green: { high: true, color: '#3f9a52', area: [12, 6.7, 8.7, 8] },
      red: { high: true, color: '#c8403c', area: [22.7, 6, 8, 8.7] },
    },
    // the crates float along the walkways at high water (at low water a mooring ring on the walkway marks each one's place)
    crates: [
      [6, 13.3],
      [6.7, 13.3],
      [7.3, 13.3],
      [8, 13.3],
      [8.7, 13.3],
      [9.3, 13.3],
      [12, 12.7],
      [12.7, 12.7],
      [16.7, 12.7],
      [17.3, 12.7],
      [23.3, 8.7],
      [24, 8.7],
      [28, 7.3],
      [28, 8],
      [28, 8.7],
      [28.7, 8.7],
      [29.3, 8.7],
      [30, 8.7],
    ],
    piers: [
      [10, 10.7, 2, 3.3],
      [20.7, 11.3, 2, 2.7],
    ], // (the wooden piers on the two columns, drawn by the painter)
    well: [6.33, 9.7, 2.9, 2.4], // (the round well's middle and radii, in Gemini's tiles)
    wheels: [
      { x: 6, y: 4.7, pools: ['blue'] },
      { x: 16.7, y: 6, pools: ['green', 'red'], great: true },
      { x: 26, y: 4.7, pools: ['red'] },
    ],
    objects: [{ kind: 'salttanks', grow: true, flat: true, x: 14.7, y: 1.3, w: 4, h: 3.3 }],
    items: [
      { id: 'saltreach_gym_well', x: 6, y: 8.7, item: 'superpotion' },
      { id: 'saltreach_gym_ledge', x: 19.3, y: 8.7, item: 'netball' },
    ],
    gymStart: [16, 16],
    // (after Maris, steps down from the foot of the east walk to the south hall, 2026-12-18 "can't leave the gym after beating the
    // leader": with the water as she left it the red basin's crates lead only back to its north rim, and the way on from there is to
    // drain it at the red wheel, which nothing said; the stairs skip nothing, they only lead out)
    warps: [
      {
        x: 30.7,
        y: 12.7,
        to: 'saltreach_gym',
        tx: 30.7,
        ty: 15,
        face: 'down',
        beaten: 'leader_maris',
        lines: ['Steps down to the hall.', 'They are for challengers who have beaten Maris.'],
      },
      {
        x: 31.3,
        y: 12.7,
        to: 'saltreach_gym',
        tx: 31.3,
        ty: 15,
        face: 'down',
        beaten: 'leader_maris',
        lines: ['Steps down to the hall.', 'They are for challengers who have beaten Maris.'],
      },
    ],
    people: [
      makeTrainer('saltreach_gym_nell', 2, 9.3, 'right'),
      makeTrainer('saltreach_gym_abe', 10.7, 8, 'left'),
      makeTrainer('saltreach_gym_doug', 21.3, 10.7, 'down'),
      makeTrainer('leader_maris', 32, 7.3, 'left'),
      guide('saltreach_gym_guide', 12.7, 16, [
        'Yo, challenger! Maris waits in the far east doorway, past the red basin.',
        'Low water: walk the walkways, in and out by the stairs. High water: hop the floating crates! The wheels set the water. Grass and Electric moves make a big splash here!',
      ]),
    ],
  });

  // ================================================================ Route 6 "Brine Channel": open sea, islets, four dark patches over the reef
  const DIVE_SPOTS = [
    [20, 18],
    [35, 27],
    [46, 10],
    [10, 33],
  ]; // dark round patches (4x4 less the corners); the reef below has a light sand patch on the same tiles
  const patch = (rect, tile, x, y) => {
    rect(tile, x, y - 1, 2, 1);
    rect(tile, x - 1, y, 4, 2);
    rect(tile, x, y + 2, 2, 1);
  };
  maps.route6 = build({
    scale: 1.25,
    id: 'route6',
    name: 'Route 6',
    w: 60,
    h: 40,
    area: 'route6',
    biome: 'beach',
    arena: 'sootoisle',
    fill: 'q',
    dive: { to: 'sunkenreef' },
    // (Gemini replica: the bright cyan lagoons the painter draws over the shallows here, [cx, cy, rx, ry] in tiles before the scaling)
    lagoons: [
      [13.5, 10, 7, 4.2],
      [25, 31, 5.5, 4],
      [57.2, 27.6, 3.4, 2.4],
      [57.8, 5.4, 4, 3.8, 0.85],
    ], // (the last: a glow only over the open sea under the north-east cliff, its reef kept: blind round 3)
    paint(rect) {
      raggedBand(rect, 'w', 'n', 0, 60, 0, 3, 3, 131); // shallows below Saltreach
      blob(rect, 'w', 57, 27.6, 2.6, 1.6, 144); // (Gemini replica: the pool at the foot of the big east cliff, shallow and bright)
      rect('x', 0, 0, 2, 8);
      rect('x', 2, 0, 1, 4);
      rect('x', 55, 0, 5, 2);
      rect('x', 57, 2, 3, 2);
      rect('x', 3, 0, 4, 1);
      rect('x', 58, 20, 2, 7);
      rect('x', 57, 22, 1, 3); // rocky coast at the corners
      // islets with shallows round them
      blob(rect, 'w', 14, 10, 5, 3, 132);
      blob(rect, 's', 14, 10, 3, 2, 133);
      blob(rect, 'w', 41, 20, 6, 4, 134);
      blob(rect, 's', 41, 20, 4, 3, 135);
      blob(rect, '.', 42, 20, 2, 1, 136);
      blob(rect, 'w', 25, 31, 4, 3, 137);
      blob(rect, 's', 25, 31, 2, 2, 138);
      blob(rect, 'w', 51, 34, 5, 3, 139);
      blob(rect, 's', 51, 34, 3, 2, 140);
      blob(rect, 'w', 32, 7, 3, 2, 141);
      rect('x', 31, 7, 3, 1);
      rect('x', 32, 6, 2, 1);
      rect('x', 33, 8, 1, 1);
      blob(rect, 'w', 7, 24, 3, 2, 142);
      rect('x', 6, 24, 3, 1);
      rect('x', 7, 23, 1, 1);
      rect('x', 7, 25, 2, 1);
      blob(rect, 'w', 54, 12, 3, 2, 143);
      rect('x', 53, 12, 3, 1);
      rect('x', 54, 11, 2, 1);
      for (const [x, y] of DIVE_SPOTS) patch(rect, 'h', x, y);
      rect('q', 0, 10, 1, 30); // (the west edge: open sea to Pearlcove)
      rect('F', 57, 24, 1, 3); // (Gemini replica: a small waterfall down the big east cliff's south-west face into its pool)
    },
    objects: [makeObject('palm', 13, 9), makeObject('palm', 43, 19), makeObject('palm', 50, 33), makeObject('reeds', 26, 30)],
    npcs: [
      makeTrainer('route6_swimmer_kai', 18, 5, 'down'),
      makeTrainer('route6_swimmer_rena', 29, 15, 'left'),
      makeTrainer('route6_swimmer_finn', 44, 30, 'up'),
      makeTrainer('route6_sailor_brigg', 15, 11, 'down'),
      makeTrainer('route6_beauty_opal', 40, 21, 'left'),
    ],
    items: [
      { id: 'bigpearl', x: 25, y: 31, item: 'bigpearl' },
      { id: 'diveball', x: 22, y: 19, item: 'diveball' },
    ],
    north: { to: 'saltreach', dx: 3 },
    west: { to: 'pearlcove', dy: -2 },
  });

  // ================================================================ Sunken Reef: the seabed under Route 6 (same size: dive spots map 1:1)
  maps.sunkenreef = build({
    id: 'sunkenreef',
    name: 'Sunken Reef',
    w: 60,
    h: 40,
    area: 'sunkenreef',
    biome: 'underwater',
    arena: 'sootorim',
    fill: 'o',
    paint(rect) {
      raggedBand(rect, 'O', 'n', 0, 60, 0, 2, 3, 151);
      raggedBand(rect, 'O', 's', 0, 60, 39, 2, 3, 152);
      raggedBand(rect, 'O', 'w', 0, 40, 0, 2, 3, 153);
      raggedBand(rect, 'O', 'e', 0, 40, 59, 2, 3, 154);
      // coral ridges that make channels
      blob(rect, 'O', 14, 12, 4, 2, 155);
      blob(rect, 'O', 30, 9, 3, 3, 156);
      blob(rect, 'O', 40, 24, 3, 2, 157);
      blob(rect, 'O', 22, 30, 2, 3, 158);
      blob(rect, 'O', 52, 20, 2, 4, 159);
      blob(rect, 'O', 6, 22, 2, 2, 160);
      rect('O', 26, 22, 1, 4);
      rect('O', 44, 5, 5, 1);
      // kelp beds
      blob(rect, 'K', 9, 7, 4, 3, 161);
      blob(rect, 'K', 27, 14, 3, 2, 162);
      blob(rect, 'K', 15, 26, 4, 3, 163);
      blob(rect, 'K', 38, 33, 5, 2, 164);
      blob(rect, 'K', 50, 13, 3, 3, 165);
      blob(rect, 'K', 33, 19, 2, 2, 166);
      for (const [x, y] of DIVE_SPOTS) {
        rect('o', x - 2, y - 2, 6, 6);
        patch(rect, 's', x, y);
      } // the light patches under the dark water
      rect('o', 46, 27, 12, 9);
      rect('x', 49, 29, 7, 3);
      rect('x', 50, 28, 5, 1);
      rect('D', 52, 31, 1, 1); // the Tide Shrine: a stone hall in the far corner
    },
    objects: [
      makeObject('wreck', 26, 17, 4, 1),
      makeObject('cavemouth', 52, 31),
      makeObject('pillar', 48, 31),
      makeObject('pillar', 56, 31),
      makeObject('pillar', 47, 34),
      makeObject('pillar', 57, 34),
    ], // the wreck of the Marigold; the Tide Shrine
    npcs: [makeTrainer('sunkenreef_diver_mo', 12, 18, 'right'), makeTrainer('sunkenreef_diver_suki', 43, 15, 'down')],
    items: [
      { id: 'pearl1', x: 6, y: 13, item: 'pearl' },
      { id: 'pearl2', x: 45, y: 29, item: 'pearl' },
      { id: 'rarecandy', x: 16, y: 27, item: 'rarecandy', hidden: true },
    ],
    signs: [
      locked(28, 17, 'The wreck of the Marigold. A dark hole in the hull leads inside.'),
      { x: 51, y: 31, text: ['THE TIDE SHRINE', 'The sea keeps what the wind forgets.'] },
    ],
    warps: [
      ...DIVE_SPOTS.map(([x, y]) => ({ x, y, to: 'route6', tx: x - 2, ty: y, face: 'left' })),
      { x: 27, y: 18, to: 'sunkenreef_wreck', tx: 6, ty: 7, face: 'up' },
      { x: 52, y: 31, to: 'sunkenreef_shrine', tx: 4, ty: 7, face: 'up' },
    ],
  });
  maps.sunkenreef_wreck = build({
    id: 'sunkenreef_wreck',
    name: 'The Marigold',
    w: 13,
    h: 9,
    indoor: true,
    fill: '_',
    floor: 'stone',
    biome: 'underwater',
    paint(rect) {
      rect('W', 0, 0, 13, 2);
      rect('W', 6, 2, 1, 4);
      rect('D', 6, 8, 1, 1);
    },
    objects: [
      makeObject('shelf', 0, 1, 2, 2),
      makeObject('table', 2, 5, 2, 1),
      makeObject('shelfl', 9, 2, 2, 1),
      makeObject('bed', 11, 4, 1, 2),
      makeObject('mat', 5, 8, 3, 1, { flat: true }),
    ],
    npcs: [makeTrainer('sunkenreef_hunter_gus', 9, 5, 'left')],
    items: [{ id: 'bigpearl', x: 1, y: 3, item: 'bigpearl' }],
    signs: [{ x: 2, y: 5, text: ['A table set for dinner, a hundred years ago. Spoons everywhere.'] }],
    warps: [{ x: 6, y: 8, to: 'sunkenreef', tx: 27, ty: 19, face: 'down' }],
  });
  maps.sunkenreef_shrine = build({
    id: 'sunkenreef_shrine',
    name: 'Tide Shrine',
    w: 9,
    h: 9,
    indoor: true,
    fill: '_',
    floor: 'water',
    biome: 'underwater',
    paint(rect) {
      rect('W', 0, 0, 9, 2);
      rect('D', 4, 8, 1, 1);
    },
    objects: [
      makeObject('statue', 2, 2),
      makeObject('statue', 6, 2),
      makeObject('rugc', 2, 4, 5, 3, { flat: true }),
      makeObject('mat', 3, 8, 3, 1, { flat: true }),
    ],
    items: [{ id: 'masterball', x: 4, y: 3, item: 'masterball' }],
    signs: [
      { x: 2, y: 2, text: ['An old bell hangs in the shrine. "Ring for the tide," the carving says.'] },
      { x: 6, y: 2, text: ['"The sea keeps what the wind forgets."'] },
    ],
    warps: [{ x: 4, y: 8, to: 'sunkenreef', tx: 52, ty: 32, face: 'down' }],
  });

  // ================================================================ Pearlcove: the divers' island
  // Pearlcove (rebuilt 2026-11-27, the benchmark): the island of divers. A village round a sandy square (the Center, the Mart,
  // the pearl market), stilt huts on decks in the lagoon reached by boardwalks, the divers' jetty running out east, a rocky
  // headland to the north with palms, and an old shipwreck half sunk in the shallows: the island's landmark. East: Route 6 (Surf).
  maps.pearlcove = build({
    scale: 1.25,
    id: 'pearlcove',
    name: 'Pearlcove',
    w: 50,
    h: 42,
    area: 'pearlcove',
    biome: 'beach',
    arena: 'ceriseisland',
    fill: 'q',
    fly: { x: 14, y: 18 },
    paint(rect, { line }) {
      blob(rect, 'w', 22, 21, 22, 18, 171, 0.1);
      blob(rect, 's', 22, 21, 19, 16, 172, 0.12);
      blob(rect, '.', 19, 18, 13, 9, 173, 0.15);
      blob(rect, 'x', 16, 6, 6, 3, 179, 0.25);
      blob(rect, '.', 16, 9, 6, 2, 180, 0.2); // the rocky headland (north)
      blob(rect, 'w', 33, 28, 7, 5, 174, 0.15); // the lagoon (the stilt huts stand in it)
      blob(rect, 'w', 8, 33, 5, 3, 181, 0.2); // the shallows where the wreck lies
      blob(rect, 'g', 6, 23, 2.5, 3, 175);
      blob(rect, 'g', 26, 9, 3, 1.4, 176);
      blob(rect, 'g', 18, 31, 3, 1.4, 177);
      blob(rect, 'g', 36, 14, 2.5, 2, 178);
      rect('p', 8, 20, 30, 2);
      rect('p', 18, 22, 2, 9);
      rect('p', 12, 17, 1, 3);
      rect('p', 19, 17, 1, 3);
      rect('p', 26, 22, 2, 5);
      rect('p', 26, 27, 4, 1);
      rect('p', 37, 18, 11, 2); // the divers' jetty out east
      line(
        'p',
        [
          [13, 21],
          [10, 25],
          [9, 29],
        ],
        1,
      );
      line(
        'p',
        [
          [24, 17],
          [22, 12],
          [17, 10],
        ],
        1,
      );
      blob(rect, 'Q', 19, 21, 6, 3, 182, 0.08); // the square, paved with crushed shell (over the lanes)
      blob(rect, ',', 6, 15, 2, 1.2, 183);
      blob(rect, ',', 30, 15, 1.6, 1, 184);
      rect('S', 10, 19);
      rect('S', 24, 23);
    },
    objects: [
      makeObject('center', 9, 12, 6, 5, { door: 3 }),
      makeObject('mart', 17, 13, 4, 4, { door: 2 }),
      makeObject('house', 4, 24, 5, 4, { door: 2, roof: 'teal' }),
      makeObject('house', 30, 23, 4, 4, { door: 2, roof: 'sand' }),
      makeObject('house', 35, 26, 4, 4, { door: 2, roof: 'orange' }),
      makeObject('house', 29, 30, 4, 4, { door: 2, roof: 'teal' }), // stilt huts in the lagoon
      makeObject('bighouse', 23, 13, 6, 4, { door: 3, roof: 'sand' }), // the pearl market
      makeObject('wreck', 5, 32, 5, 2),
      makeObject('stall', 14, 23, 2, 1),
      makeObject('stall', 22, 18, 2, 1),
      makeObject('palm', 6, 12),
      makeObject('palm', 27, 11),
      makeObject('palm', 11, 30),
      makeObject('palm', 21, 34),
      makeObject('palm', 38, 16),
      makeObject('palm', 4, 19),
      makeObject('palm', 30, 8),
      makeObject('palm', 12, 8),
      makeObject('palm', 20, 7),
      makeObject('lantern', 16, 19),
      makeObject('lantern', 24, 19),
      makeObject('flag', 46, 17),
    ],
    warps: [
      { x: 12, y: 16, to: 'pearlcove_center', tx: 6, ty: 8, face: 'up' },
      { x: 19, y: 16, to: 'pearlcove_mart', tx: 5, ty: 7, face: 'up' },
      { x: 6, y: 27, to: 'pearlcove_house1', tx: 4, ty: 7, face: 'up' },
      { x: 32, y: 26, to: 'pearlcove_house2', tx: 4, ty: 7, face: 'up' },
    ],
    npcs: [
      makeNpc('pearlcove_diver_elder', 45, 18, 'right'),
      makeNpc('pearlcove_ferry', 41, 18, 'down'),
      makeNpc('pearlcove_pearl_buyer', 26, 18, 'down'),
      makeNpc('pearlcove_shell_lady', 15, 25, 'down', 'turn'),
      makeNpc('pearlcove_kid', 20, 26, 'down', 'wander'),
      makeNpc('pearlcove_wreck_watcher', 11, 31, 'left', 'turn', {
        name: 'Old Diver',
        sprite: 'npc_gentleman',
        lines: [
          'That wreck was the Marigold. She sank in a storm when I was a boy.',
          "Storms take things. But the reef grew back over her, and now it's full of life.",
        ],
        says: [
          {
            if: { flag: 'hallOfFame' },
            lines: [
              'Some nights there are lights out west, past the reef. An island, the sailors say.',
              'Folk who go there come back talking about towers, and battles that never end. Strong trainers, all of them.',
            ],
          },
        ],
      }),
      makeNpc('pearlcove_headland_girl', 16, 10, 'down', 'turn', {
        sprite: 'npc_lass',
        lines: ['From up here you can see Saltreach across the water. On calm days the sea looks like glass.'],
      }),
    ],
    items: [{ id: 'diveball', x: 22, y: 34, item: 'diveball', hidden: true }], // (22: at scale 1.25 beside the palm, not under it: at 21 it lay in the palm's tile)
    signs: [
      { x: 10, y: 19, text: ['PEARLCOVE', 'The island of divers. Leave your boots at the door.'] },
      { x: 24, y: 23, text: ['PEARL MARKET', 'Pearls bought and sold. Big Pearls a speciality!'] },
      locked(26, 16, 'The pearl market is closed for lunch. "Back at the next tide."'),
      locked(37, 29, 'The hut is locked. A wetsuit hangs on the rail.'),
      locked(31, 33, 'The hut is locked. Shells line the windowsill.'),
    ],
    east: { to: 'route6', dy: 2 },
  });
  if (maps.pearlcove.scaledBy) {
    const pearlcove = maps.pearlcove,
      jettyEndY = pearlcove.pt(37, 18)[1],
      flag = pearlcove.objects.find((object) => object.kind === 'flag'),
      elder = pearlcove.npcs.find((npc) => npc.id === 'pearlcove_diver_elder');
    flag.y = jettyEndY - 1;
    elder.y = jettyEndY;
  } // (scale 1.25 rounds rows 17 and 18 to 21 and 23: the flag and Ondine follow the jetty's end, as before, not into the water a row short of it)
  maps.pearlcove_center = centerWithNurse('pearlcove_center', 'pearlcove', 12, 17, 'Pearlcove Pokémon Center', 'pearlcove_nurse');
  maps.pearlcove_mart = martWithClerk(
    'pearlcove_mart',
    'pearlcove',
    19,
    17,
    ['greatball', 'diveball', 'netball', 'superpotion', 'fullheal', 'repel'],
    'Pearlcove Mart',
    'pearlcove_clerk',
  );
  maps.pearlcove_house1 = house('pearlcove_house1', 'pearlcove', 6, 28, [makeNpc('pearlcove_tutor', 6, 4, 'left')], 'Reef School', 3);
  maps.pearlcove_house2 = house(
    'pearlcove_house2',
    'pearlcove',
    32,
    27,
    [
      {
        id: 'pearlcove_hut_diver',
        x: 2,
        y: 5,
        face: 'right',
        walk: 'turn',
        name: 'Young Diver',
        sprite: 'npc_beauty',
        lines: [
          'Ondine at the end of the jetty taught every diver on this island.',
          'They say there is a shrine on the seabed, older than the island itself.',
        ],
      },
    ],
    'Stilt Hut',
    1,
  );

  // ================================================================ Farwind Isle: the Battle Frontier (the post-game plan, Sondre
  // 2026-12-10 "Yes, start"). West of Pearlcove by the ferry, after the Hall of Fame. A windy sand island: the Windward Tower up
  // the north path, the Pokémon Center, the Exchange (BP), the ferry jetty on the east shore. No wild Pokémon here.
  maps.farwind = build({
    id: 'farwind',
    name: 'Farwind Isle',
    w: 40,
    h: 30,
    biome: 'beach',
    arena: 'ceriseisland',
    fill: 'w',
    fly: { x: 20, y: 20 },
    paint(rect) {
      blob(rect, 's', 20, 16, 16, 12, 201, 0.12);
      blob(rect, '.', 19, 14, 12, 8.5, 202, 0.16);
      blob(rect, ',', 9, 21, 2, 1.2, 203);
      blob(rect, ',', 29, 8, 1.6, 1, 204);
      blob(rect, ',', 30, 21, 1.6, 1, 205);
      rect('p', 6, 18, 28, 2);
      rect('p', 19, 9, 2, 9);
      rect('B', 34, 18, 5, 2); // the main street, the north path, the jetty
      rect('Q', 16, 17, 8, 4); // the square
      rect('S', 15, 21);
      rect('S', 22, 10);
      blob(rect, 's', 20, 25, 15, 4.6, 206, 0.1); // the south shore, widened for the two southern halls
      rect('p', 15, 20, 2, 7);
      rect('p', 23, 20, 2, 7);
      rect('p', 8, 26, 24, 1); // paths round to their doors (they face the sea)
      rect('S', 18, 15);
      rect('S', 18, 21);
    },
    objects: [
      makeObject('gym', 15, 2, 9, 7, { door: 4, roof: 'slate', style: 'water' }),
      makeObject('center', 6, 11, 6, 5, { door: 3 }),
      makeObject('mart', 26, 12, 4, 4, { door: 2 }),
      makeObject('palm', 5, 8),
      makeObject('palm', 33, 9),
      makeObject('palm', 5, 24),
      makeObject('palm', 34, 24),
      makeObject('palm', 26, 6),
      makeObject('palm', 12, 6),
      makeObject('lantern', 14, 17),
      makeObject('lantern', 25, 17),
      makeObject('flag', 38, 17),
      // the other three halls (Sondre 2026-12-10 "Yes, start them"): the Rental Hall north of the street, the Long Road and the Mirror Hall on the south shore
      makeObject('bighouse', 12, 11, 6, 4, { door: 3, roof: 'red' }),
      makeObject('bighouse', 8, 22, 6, 4, { door: 3, roof: 'green' }),
      makeObject('bighouse', 26, 22, 6, 4, { door: 3, roof: 'blue' }),
    ],
    warps: [
      { x: 19, y: 8, to: 'farwind_tower', tx: 6, ty: 12, face: 'up' },
      { x: 9, y: 15, to: 'farwind_center', tx: 6, ty: 8, face: 'up' },
      { x: 28, y: 15, to: 'farwind_exchange', tx: 7, ty: 7, face: 'up' },
      { x: 15, y: 14, to: 'farwind_rental', tx: 6, ty: 10, face: 'up' },
      { x: 11, y: 25, to: 'farwind_longroad', tx: 6, ty: 10, face: 'up' },
      { x: 29, y: 25, to: 'farwind_mirror', tx: 6, ty: 10, face: 'up' },
    ],
    npcs: [
      makeNpc('farwind_ferry', 37, 18, 'left'),
      makeNpc('farwind_greeter', 22, 19, 'down', 'turn'),
      makeNpc('farwind_old_sailor', 31, 21, 'left', 'turn'),
      makeNpc('farwind_kid', 20, 23, 'down', 'wander'),
      makeTrainer('vet_nadia', 16, 17, 'right', { showBeaten: 'champion_calder' }),
      makeTrainer('vet_otto', 23, 20, 'left', { showBeaten: 'champion_calder' }),
      makeTrainer('rival_farwind', 33, 16, 'down', { showBeaten: 'champion_calder' }),
      makeNpc('farwind_calder', 22, 12, 'left'),
    ], // (Calder: the Key Stone after a symbol)
    signs: [
      { x: 15, y: 21, text: ['FARWIND ISLE', 'The Battle Frontier. Where the wind carries the strong.'] },
      { x: 22, y: 10, text: ['WINDWARD TOWER', 'Seven battles a set. Lv. 50, three Pokémon. How far can you climb?'] },
      { x: 18, y: 15, text: ['RENTAL HALL', "Battle with Pokémon you rent. Win, and swap one for your opponent's."] },
      {
        x: 18,
        y: 21,
        text: [
          'SOUTH: THE LONG ROAD and THE MIRROR HALL',
          'The Long Road: five battles without rest.',
          'The Mirror Hall: teams from Pixelmon Battle.',
        ],
      },
    ],
  });
  maps.farwind_center = centerWithNurse('farwind_center', 'farwind', 9, 16, 'Farwind Pokémon Center', 'farwind_nurse');
  maps.farwind_exchange = (() => {
    const map = mart('farwind_exchange', 'farwind', 28, 16, [], 'Battle Exchange');
    map.npcs[0] = makeNpc('farwind_exchange_clerk', map.npcs[0].x, map.npcs[0].y, 'down');
    map.signs = [
      { x: 8, y: 2, text: ['Held items, polished and ready.', 'Every one of them was won in the Tower once.'] },
      { x: 12, y: 2, text: ['Stones and candy, priced in BP.'] },
    ];
    return map;
  })();
  maps.farwind_tower = (() => {
    const map = gym('farwind_tower', 'farwind', 19, 9, {
      name: 'Windward Tower',
      w: 13,
      h: 14,
      floor: 'stone',
      people: [makeNpc('farwind_tower_desk', 6, 3, 'down'), makeNpc('farwind_tower_fan', 2, 8, 'right', 'turn')],
      objects: [
        { kind: 'counter', x: 4, y: 4, w: 5, h: 1 },
        { kind: 'plant', x: 0, y: 2, w: 1, h: 1 },
        { kind: 'plant', x: 12, y: 2, w: 1, h: 1 },
        { kind: 'bench', x: 9, y: 8, w: 3, h: 1 },
      ],
    });
    map.signs = [
      { x: 4, y: 11, text: ['The names of those who reached the Tower Brain are carved here.', 'There is a lot of empty stone.'] },
      {
        x: 8,
        y: 11,
        text: [
          'WINDWARD TOWER RULES',
          'Choose three Pokémon. Every Pokémon fights at Lv. 50, healed before each battle.',
          'Win seven in a row to clear a set. A loss ends your streak.',
        ],
      },
    ];
    return map;
  })();

  // the other halls: one room each, a desk across a counter, the Brain's spot behind it (the Brain is met in battle, server/frontier.mjs)
  const hallRoom = (id, ex, ey, name, desk, fan, floor, signs) => {
    const map = gym(id, 'farwind', ex, ey, {
      name,
      w: 13,
      h: 12,
      floor,
      people: [makeNpc(desk, 6, 3, 'down'), makeNpc(fan, 2, 7, 'right', 'turn')],
      objects: [
        { kind: 'counter', x: 4, y: 4, w: 5, h: 1 },
        { kind: 'plant', x: 0, y: 2, w: 1, h: 1 },
        { kind: 'plant', x: 12, y: 2, w: 1, h: 1 },
        { kind: 'bench', x: 9, y: 7, w: 3, h: 1 },
      ],
    });
    map.signs = signs;
    return map;
  };
  maps.farwind_rental = hallRoom('farwind_rental', 15, 15, 'Rental Hall', 'farwind_rental_desk', 'farwind_rental_fan', 'wood', [
    {
      x: 8,
      y: 9,
      text: [
        'RENTAL HALL RULES',
        'Rent three of six. Every Pokémon fights at Lv. 50.',
        "Win, and you may swap one rental for one of your opponent's.",
      ],
    },
  ]);
  maps.farwind_longroad = hallRoom('farwind_longroad', 11, 26, 'The Long Road', 'farwind_longroad_desk', 'farwind_longroad_fan', 'stone', [
    {
      x: 8,
      y: 9,
      text: [
        'THE LONG ROAD',
        'Five battles a road. Nothing heals between them, but you may take one berry.',
        'Clear a road and rest. How many roads can you walk?',
      ],
    },
  ]);
  maps.farwind_mirror = hallRoom('farwind_mirror', 29, 26, 'Mirror Hall', 'farwind_mirror_desk', 'farwind_mirror_fan', 'tile', [
    {
      x: 8,
      y: 9,
      text: [
        'MIRROR HALL',
        'Every team here was used by a real Pixelmon Battle player.',
        'Beat seven in a row and the hall shows you yourself.',
      ],
    },
  ]);

  // ================================================================ Route 7 "Sunscour Desert": dunes, cacti, half-buried ruins, the Lure Pylon
  maps.route7 = build({
    scale: 1.25,
    id: 'route7',
    name: 'Route 7',
    w: 60,
    h: 50,
    area: 'route7',
    biome: 'desert',
    weather: 'sand',
    arena: 'pyramidhall',
    fill: 'd',
    paint(rect) {
      raggedBand(rect, 'x', 'w', 0, 50, 0, 2, 4, 181);
      raggedBand(rect, 'x', 'e', 0, 50, 59, 2, 4, 182);
      raggedBand(rect, 'x', 's', 0, 60, 49, 2, 3, 183);
      raggedBand(rect, 'x', 'n', 0, 60, 0, 2, 3, 184);
      rect('R', 6, 20, 2, 1);
      rect('R', 31, 45, 1, 1);
      rect('R', 54, 38, 1, 1);
      rect('R', 26, 9, 1, 1);
      rect('R', 16, 28, 1, 1); // sun-baked rocks
      // the Lure Pylon's dune (north-east): cliffs, a ledge along its foot, a way up on its west side
      rect('x', 45, 3, 1, 9);
      rect('x', 56, 3, 1, 9);
      rect('L', 46, 12, 10, 1);
      rect('x', 44, 12, 2, 1);
      rect('x', 56, 12, 2, 1);
      rect('d', 45, 7, 1, 2);
      // desert grass
      blob(rect, 'y', 8, 28, 5, 3, 185);
      blob(rect, 'y', 22, 43, 6, 3, 186);
      blob(rect, 'y', 46, 37, 6, 4, 187);
      blob(rect, 'y', 14, 12, 5, 4, 188);
      blob(rect, 'y', 51, 22, 4, 5, 189);
      blob(rect, 'y', 28, 22, 4, 3, 190);
      blob(rect, 'y', 33, 7, 3, 2, 191);
      blob(rect, 'y', 6, 40, 3, 2, 192);
      // cacti
      for (const [x, y] of [
        [4, 33],
        [7, 34],
        [12, 22],
        [19, 26],
        [21, 27],
        [24, 38],
        [30, 41],
        [36, 44],
        [40, 28],
        [43, 30],
        [12, 46],
        [52, 44],
        [54, 30],
        [27, 5],
        [21, 8],
        [9, 16],
        [37, 12],
        [32, 27],
        [18, 33],
        [48, 26],
        [6, 9],
        [36, 36],
      ])
        rect('k', x, y, 1, 1);
      // the road: in from Saltreach (west, rows 38-40), east across the sands, then north to Thornwick (columns 40-43)
      trail(
        rect,
        'p',
        [
          [0, 38],
          [9, 38],
          [15, 34],
          [27, 34],
          [33, 30],
          [33, 23],
          [39, 17],
          [39, 8],
          [40, 0],
        ],
        3,
      );
      rect('p', 40, 0, 3.2, 3); // (3.2: at scale 1.25 the road's mouth stays 4 tiles wide, columns 50-53, onto Thornwick's 4-tile gate; 4 would round to 5 and its last column would lead into Thornwick's rock)
      trail(
        rect,
        'p',
        [
          [42, 9],
          [45, 8],
        ],
        2,
      ); // up onto the pylon dune
      rect('R', 20, 16, 1, 1);
      rect('R', 51, 41, 2, 1);
      rect('R', 26, 46, 1, 1);
      rect('S', 4, 36);
      rect('S', 42, 4);
    },
    objects: [
      makeObject('machine', 50, 6, 2, 1), // the Lure Pylon
      makeObject('pillar', 16, 18),
      makeObject('pillar', 19, 19),
      makeObject('ruinwall', 15, 21, 3, 1),
      makeObject('pillar', 25, 18),
      makeObject('ruinwall', 23, 15, 3, 1), // half-buried ruins
      makeObject('pillar', 47, 31),
      makeObject('ruinwall', 49, 33, 3, 1),
      makeObject('deadtree', 8, 44),
      makeObject('deadtree', 11, 43),
      makeObject('deadtree', 14, 44), // the old ship's ribs
      makeObject('bigdeadtree', 31, 13),
      makeObject('pillar', 54, 16),
      makeObject('ruinwall', 50, 17, 3, 1),
      makeObject('palm', 56, 45),
      makeObject('pillar', 6, 5),
      makeObject('pillar', 11, 6),
      makeObject('ruinwall', 7, 7, 3, 1),
      makeObject('deadtree', 44, 42),
      makeObject('deadtree', 23, 47),
    ],
    npcs: [
      makeTrainer('route7_hiker_dunn', 11, 34, 'down'),
      makeTrainer('route7_ruinmaniac_theo', 21, 20, 'down'),
      makeTrainer('route7_camper_sol', 29, 31, 'down'),
      makeTrainer('route7_picnicker_kit', 36, 27, 'left'),
      makeTrainer('route7_ace_rourke', 42, 18, 'left'),
      makeTrainer('calm_grunt_d1', 48, 8, 'left'),
      makeTrainer('calm_grunt_d2', 52, 9, 'down'),
    ],
    items: [
      { id: 'nugget', x: 11, y: 45, item: 'nugget' },
      { id: 'quickball', x: 53, y: 25, item: 'quickball' },
      { id: 'stardust', x: 18, y: 21, item: 'stardust', hidden: true },
    ],
    signs: [
      { x: 4, y: 36, text: ['ROUTE 7 "SUNSCOUR DESERT"', 'West: Saltreach City.  North: Thornwick.', 'Travellers: carry water!'] },
      { x: 42, y: 4, text: ['THORNWICK: the oasis town, just north.'] },
      {
        x: 50,
        y: 6,
        pylon: true,
        text: ['A tall humming pylon with the Team Harness logo. It calls in a low tone that makes Pokémon wander towards the crates.'],
      },
      {
        x: 51,
        y: 6,
        pylon: true,
        text: ['A tall humming pylon with the Team Harness logo. It calls in a low tone that makes Pokémon wander towards the crates.'],
      },
    ], // (pylon: ow.js pylonSign, the big red switch)
    west: { to: 'saltreach', dy: -28 },
    north: {
      to: 'thornwick',
      dx: -13,
      beaten: ['calm_grunt_d1', 'calm_grunt_d2'],
      notYet: ['Team Harness grunts have roped off the road north.', "You'll have to beat the two grunts nearby to get through."],
    }, // (SIMTEST_1205 #5: the grunts guard the road)
  });

  // ================================================================ Dune Ruins: sandstone halls under the dunes
  maps.duneruins = build({
    scale: 1.25,
    id: 'duneruins',
    name: 'Dune Ruins',
    w: 40,
    h: 40,
    area: 'duneruins',
    biome: 'cave',
    arena: 'pyramidhall',
    fill: 'C',
    paint(rect) {
      // the upper hall (murals) and the way in from Thornwick
      rect('c', 6, 25, 28, 12);
      rect('c', 9, 24, 22, 1);
      rect('c', 8, 37, 24, 1);
      rect('c', 19, 37, 2, 3);
      rect('D', 20, 39, 1, 1);
      blob(rect, 'u', 9, 34, 2, 1, 201);
      blob(rect, 'u', 30, 34, 2, 1, 202);
      rect('D', 20, 24, 1, 1); // the stairs down (Glow Lantern)
      // the lower halls (dark): west, east, and the deepest hall north, joined by corridors with cracked rocks
      rect('c', 4, 11, 11, 9);
      rect('c', 25, 11, 11, 9);
      rect('c', 14, 2, 12, 8);
      rect('c', 15, 14, 10, 2);
      rect('c', 19, 16, 2, 4);
      rect('D', 20, 19, 1, 1);
      rect('c', 9, 7, 2, 4);
      rect('c', 9, 6, 6, 2);
      rect('c', 30, 7, 2, 4);
      rect('c', 26, 6, 6, 2);
      rect('R', 12, 6, 1, 2);
      rect('R', 28, 6, 1, 2);
      blob(rect, 'u', 8, 15, 3, 2, 203);
      blob(rect, 'u', 31, 16, 3, 2, 204);
      blob(rect, 'u', 20, 4, 3, 1, 205);
      rect('C', 6, 12, 1, 1);
      rect('C', 34, 12, 1, 1);
      for (const [x, y, w, h] of [
        [6, 25, 2, 2],
        [32, 25, 2, 3],
        [6, 33, 1, 3],
        [33, 31, 1, 4],
        [4, 11, 2, 2],
        [13, 18, 2, 2],
        [25, 18, 2, 1],
        [34, 17, 2, 3],
        [14, 2, 2, 2],
        [24, 8, 2, 2],
        [7, 36, 2, 2],
        [30, 36, 3, 2],
      ])
        rect('C', x, y, w, h); // (ragged hall corners)
      rect('S', 17, 25, 0.8, 0.8); // (0.8: at scale 1.25 the carved letters stay one tile, (21,31); 1 would round to 2x2 and draw four boards)
    },
    objects: [
      makeObject('pillar', 10, 28),
      makeObject('pillar', 14, 28),
      makeObject('pillar', 25, 28),
      makeObject('pillar', 29, 28),
      makeObject('pillar', 10, 32),
      makeObject('pillar', 14, 32),
      makeObject('pillar', 25, 32),
      makeObject('pillar', 29, 32),
      makeObject('ruinwall', 8, 25, 3, 1),
      makeObject('ruinwall', 12, 25, 3, 1),
      makeObject('ruinwall', 25, 25, 3, 1),
      makeObject('ruinwall', 29, 25, 3, 1),
      makeObject('pillar', 16, 3),
      makeObject('pillar', 23, 3),
      makeObject('ruinwall', 5, 12, 3, 1),
      makeObject('ruinwall', 32, 13, 3, 1),
      makeObject('stalagmite', 12, 18),
      makeObject('stalagmite', 28, 18),
      makeObject('crystal', 18, 8),
    ],
    npcs: [
      makeTrainer('duneruins_psychic_mara', 26, 30, 'left'),
      makeTrainer('duneruins_ruinmaniac_ezra', 10, 17, 'right'),
      makeTrainer('duneruins_hexmaniac_vada', 28, 13, 'down'),
    ],
    items: [
      { id: 'duskball', x: 5, y: 19, item: 'duskball' },
      { id: 'rarecandy', x: 33, y: 19, item: 'rarecandy' },
      { id: 'tm_shadowball', x: 20, y: 3, item: 'tm_shadowball' },
    ],
    signs: [
      { x: 17, y: 25, text: ['Old letters carved in the stone:', '"Partners, not masters. So Asterra was built."'] },
      ...[8, 9, 10].map((x) => ({ x, y: 25, text: ['A mural: people and Machop raising a windmill, side by side.'] })),
      ...[12, 13, 14].map((x) => ({ x, y: 25, text: ['A mural: fishers and Wingull guiding boats into a harbour.'] })),
      ...[25, 26, 27].map((x) => ({ x, y: 25, text: ['A mural: miners and Drilbur digging deep under a mountain.'] })),
      ...[29, 30, 31].map((x) => ({
        x,
        y: 25,
        text: ['A mural: people under a still, grey sky. The fields are dry. The rivers are gone.'],
      })),
    ],
    warps: [
      { x: 20, y: 39, to: 'thornwick', tx: 54, ty: 32, face: 'down' },
      {
        x: 20,
        y: 24,
        to: 'duneruins',
        tx: 20,
        ty: 18,
        face: 'up',
        needs: 'flash',
        lines: ['Stairs lead down into pitch darkness.', "You can't see a thing. A light would help..."],
      },
      { x: 20, y: 19, to: 'duneruins', tx: 20, ty: 25, face: 'down' },
    ],
  });

  // ================================================================ Thornwick: the oasis town round a shrinking pool
  // Thornwick (rebuilt 2026-11-27, the benchmark): the oasis town. A walled sandstone town round a palm-ringed oasis: the bazaar
  // street of awnings and stalls (west), the Center and Mart on the plaza, a residential quarter of flat-roofed houses (south),
  // the gym behind a low wall of boulders (north-east), and the ruins quarter by the gate to the Dune Ruins (east). The
  // old sandstone wall rings it; gates north (Route 8) and south (Route 7).
  maps.thornwick = build({
    scale: 1.25,
    id: 'thornwick',
    name: 'Thornwick',
    w: 56,
    h: 46,
    biome: 'desert',
    arena: 'pyramidhall',
    fill: 'd',
    fly: { x: 13, y: 18 },
    paint(rect) {
      raggedBand(rect, 'x', 'w', 0, 46, 0, 2, 2, 211);
      raggedBand(rect, 'x', 'e', 0, 46, 55, 3, 2, 212);
      raggedBand(rect, 'x', 'n', 0, 56, 0, 2, 2, 213);
      raggedBand(rect, 'x', 's', 0, 56, 45, 1, 2, 214);
      // the oasis: grass round a sand ring round the pool, palms
      blob(rect, 'G', 30, 24, 10, 7, 215, 0.22);
      blob(rect, 's', 30, 24, 7.5, 5, 216, 0.22);
      blob(rect, 'w', 30, 24, 5, 3, 217, 0.18);
      // a low wall of boulders before the gym (north-east), the road through it (Gemini replica, blind round 8: a free-standing wall, no terrace or stairs)
      rect('x', 36, 13, 16, 0.8);
      rect('Q', 43, 13, 3, 1); // (0.8: at scale 1.25 the wall stays one row (16); round 9: Gemini's wall is under a tile tall)
      // streets: the main road gate to gate, the bazaar street, the plaza, the ruins road
      trail(
        rect,
        'Q',
        [
          [27, 46],
          [27, 38],
          [20, 33],
          [18, 22],
          [20, 13],
          [27, 7],
          [27, 0],
        ],
        3,
      );
      rect('Q', 6, 17, 12, 3);
      blob(rect, 'Q', 14, 26, 5, 3, 218, 0.1);
      rect('Q', 6, 33, 22, 2);
      rect('Q', 40, 31, 15, 2);
      trail(
        rect,
        'Q',
        [
          [28, 10],
          [44, 10],
          [44, 13],
        ],
        2,
      );
      rect('p', 9, 14, 1, 3);
      rect('p', 15, 14, 1, 3);
      rect('p', 8, 20, 1, 2);
      rect('p', 9, 36, 1, 2);
      rect('Q', 27, 0, 3.2, 4);
      rect('Q', 27, 42, 3.2, 4); // (the gates: 4 wide, as the routes'; 3.2: at scale 1.25 they stay 4 (columns 34-37), 4 rounded to 5 and its last column led into the neighbours' rock)
      rect('x', 51, 26, 5, 4);
      rect('x', 52, 30, 3, 1);
      rect('x', 55, 30, 1, 3);
      rect('x', 51, 33, 5, 3);
      rect('Q', 51, 31, 3, 2);
      rect('D', 54, 31, 1, 1);
      rect('p', 54, 32, 1, 1); // (Thornwick, Gemini replica c1_r1: the outcrop's face comes down to the ruins road, the cave mouth set into it: (52-54,30) rock)
      for (const [x, y] of [
        [3, 22],
        [4, 24],
        [3, 26],
        [48, 40],
        [50, 41],
        [49, 38],
        [16, 41],
        [18, 42],
        [37, 42],
        [46, 6],
        [49, 8],
        [4, 6],
        [20, 5],
        [34, 5],
      ])
        rect('k', x, y, 1, 1);
      rect('S', 30, 43);
      rect('S', 46, 11);
      rect('S', 50, 30);
      rect('S', 12, 23);
    },
    objects: [
      makeObject('center', 7, 9, 6, 5, { door: 2 }),
      makeObject('mart', 14, 10, 4, 4, { door: 1 }),
      makeObject('gym', 40, 3, 9, 7, { door: 4, roof: 'sand', style: 'sand' }),
      makeObject('house', 4, 29, 5, 4, { door: 2, roof: 'sand' }),
      makeObject('house', 11, 28, 5, 4, { door: 2, roof: 'sand' }),
      makeObject('house', 18, 37, 5, 4, { door: 2, roof: 'orange' }),
      makeObject('house', 39, 33, 5, 4, { door: 2, roof: 'sand' }),
      makeObject('bighouse', 44, 20, 6, 4, { door: 3, roof: 'sand' }),
      makeObject('house', 4, 37, 5, 4, { door: 2, roof: 'orange' }),
      makeObject('stall', 6, 16, 2, 1),
      makeObject('stall', 10, 16, 2, 1),
      makeObject('stall', 14, 20, 2, 1),
      makeObject('stall', 6, 20, 2, 1),
      makeObject('well', 14, 25, 2, 1),
      makeObject('palm', 24, 18),
      makeObject('palm', 36, 20),
      makeObject('palm', 23, 28),
      makeObject('palm', 37, 28),
      makeObject('palm', 30, 18),
      makeObject('palm', 29, 31),
      makeObject('palm', 42, 14),
      makeObject('palm', 51, 14),
      makeObject('pillar', 50, 24),
      makeObject('pillar', 47, 27),
      makeObject('ruinwall', 46, 34, 3, 1),
      makeObject('cavearch', 54, 31, 1, 1, { block: [[-1, 0]], door: 0 }),
      makeObject('lantern', 22, 15),
      makeObject('lantern', 22, 32),
      makeObject('lantern', 34, 32),
      makeObject('flag', 39, 10),
      makeObject('flag', 49, 10),
    ], // (cavearch: Thornwick, Gemini replica, the Dune Ruins' way in a big stone-framed arch in the outcrop's face)
    warps: [
      { x: 9, y: 13, to: 'thornwick_center', tx: 6, ty: 8, face: 'up' },
      { x: 15, y: 13, to: 'thornwick_mart', tx: 5, ty: 7, face: 'up' },
      { x: 44, y: 9, to: 'thornwick_gym', tx: 32, ty: 25, face: 'up' },
      { x: 6, y: 32, to: 'thornwick_house1', tx: 4, ty: 7, face: 'up' },
      { x: 41, y: 36, to: 'thornwick_house2', tx: 4, ty: 7, face: 'up' },
      { x: 54, y: 31, to: 'duneruins', tx: 20, ty: 38, face: 'up' },
    ], // (the arch's own tile is its way in, door: 0: it stood solid over its warp, "can't enter the cave" at (68,40), 2026-12-17)
    npcs: [
      makeNpc('thornwick_water_seller', 11, 19, 'down'),
      makeNpc('thornwick_elder', 21, 24, 'right'),
      makeNpc('thornwick_cactus_kid', 48, 39, 'down', 'wander'),
      makeNpc('thornwick_rug_seller', 7, 19, 'down', 'still', {
        name: 'Rug Seller',
        sprite: 'npc_gentleman',
        lines: ['Rugs! Woven from Mareep wool, dyed in sand colours. Every one tells a story.'],
      }),
      makeNpc('thornwick_guard', 27, 42, 'up', 'turn', {
        name: 'Gate Guard',
        sprite: 'npc_policeman',
        lines: [
          'The south gate. The desert road runs to Saltreach.',
          "The sandstorms are weaker every year. The dunes have nearly stopped moving. Strange, isn't it?",
        ],
      }),
      makeNpc('thornwick_ruin_kid', 47, 30, 'right', 'wander', {
        sprite: 'npc_school_kid_m',
        lines: ['Dr. Sefa says the ruins are older than the oasis!'],
      }),
    ],
    items: [{ id: 'timerball', x: 38, y: 26, item: 'timerball', hidden: true }],
    signs: [
      { x: 30, y: 43, text: ['THORNWICK', 'The oasis town. Please do not swim in the drinking water.'] },
      { x: 46, y: 11, text: ['THORNWICK GYM', 'Leader: Thorne. "Stand your ground."'] },
      { x: 50, y: 30, text: ['DUNE RUINS', 'Danger: dark halls, loose rocks. Ask Dr. Sefa before going in.'] },
      { x: 12, y: 23, text: ['THE BAZAAR', 'Water, rugs, spices, sun hats.'] },
      locked(13, 31, 'The door is locked. Sand has drifted against it.'),
      locked(20, 40, 'The door is locked. A clay pot of cacti by the step.'),
      locked(47, 23, 'The door is locked. "Gone to the oasis."'),
      locked(6, 40, 'The door is locked.'),
    ],
    south: { to: 'route7', dx: 13 },
    north: {
      to: 'route8',
      dx: -9,
      badges: 4,
      lines: [
        'A desert scout is blocking the trail north.',
        '"The volcano trail is too hot for beginners. Earn Thornwick\'s badge first!"',
      ],
    },
  });
  maps.thornwick_center = centerWithNurse('thornwick_center', 'thornwick', 9, 14, 'Thornwick Pokémon Center', 'thornwick_nurse');
  maps.thornwick_mart = martWithClerk(
    'thornwick_mart',
    'thornwick',
    15,
    14,
    [
      'greatball',
      'ultraball',
      'quickball',
      'timerball',
      'superpotion',
      'hyperpotion',
      'freshwater',
      'fullheal',
      'escaperope',
      'superrepel',
    ],
    'Thornwick Mart',
    'thornwick_clerk',
  );
  maps.thornwick_house1 = house(
    'thornwick_house1',
    'thornwick',
    6,
    33,
    [makeNpc('thornwick_archaeologist', 6, 4, 'left')],
    "Dr. Sefa's House",
    0,
  );
  maps.thornwick_house2 = house(
    'thornwick_house2',
    'thornwick',
    41,
    37,
    [makeNpc('thornwick_tutor', 6, 5, 'left')],
    "Sand Sage's House",
    2,
  );
  // the Ground gym, "the Sinking Floor": a code replica of Gemini's Gym 4 screens (Sondre 2026-11-28: "I think for the gyms we
  // should use the same gemini method for creating the rooms and stuff"; research/advstyle/pieces/gym_4_thornwick/{overview,upper,
  // lower}). Gemini's 33 x 18 screen spaced out 1.5x as Gyms 1-3, drawn straight onto the 50 x 27 grid in rows: the ring, the
  // breaks in it and the tunnels below are curved and one tile matters (every swirl must land you in the right tunnel), so
  // here a row of letters reads better than rectangles. Two floors. Above: a broken ring of sandstone ledges round a sunken pit of
  // still sand, Thorne's raised platform in the pit and a stone bridge across to it, its deck sunk in the sand until it is raised.
  // Below: lantern-lit tunnels and chambers, fossils in the walls, a sand pile under every swirl. Swirling sand ('%': the two
  // vortices in the pit and the three breaks in the ring) drops you to the same spot on the floor below; a dig mound below lifts you
  // to a fixed spot on a ledge (a warp with mound: true). The plain pressure stones each open a new pit the first time you step on
  // them; the three switch-stones (one, two and three marks) take only in order (east, north, west), and the third raises the
  // bridge. The stones stand as you left them while you are in the gym, on either floor and over a reload; walking in through the
  // front door finds them as Thorne left them (none pressed, the bridge down). tools/advgymsolve.mjs searches both floors over every
  // stone state; tools/advgym4test.mjs plays the clear in the game.
  // Upper floor: W rock and desert above, _ ledge top (ring, platform), x the face of a ledge or the pit's lip, s the pit's still
  // sand, % swirling sand, = stairs, & the bridge deck, D the door. The ring: the south-west arc (the door, the bridge's foot, the
  // third stone) runs unbroken from the south-east crack round to the north-west break; the north ledge (the second stone) between
  // the north-west and north-east breaks; the east ledge (the first stone) between the north-east break and the south-east crack.
  // Stairs from the north ledge into the north pit (its vortex), from the south arc into the south pit (its vortex).
  maps.thornwick_gym = build({
    id: 'thornwick_gym',
    name: 'Thornwick Gym',
    w: 50,
    h: 27,
    indoor: true,
    fill: 'W',
    floor: 'sand',
    paint: (rect) =>
      [
        'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW',
        'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW',
        'WWWWWWWWWWWWWWWWWW______________WWWWWWWWWWWWWWWWWW',
        'WWWWWWWWWWWWWW%%________________%%x_WWWWWWWWWWWWWW',
        'WWWWWWWWWWW__%%%________________%%x____WWWWWWWWWWW', // 5
        'WWWWWWWWWW___%%%____xxxxxxxxxx_%%%x_____WWWWWWWWWW',
        'WWWWWWWW_____%%%xx==xxxxxxxxxxxxxxx_______WWWWWWWW',
        'WWWWWWW______%xxxx==xxxssssxxxxxxxxx_______WWWWWWW',
        'WWWWWW_______xxxxssssssssssx_______xx_______WWWWWW',
        'WWWWW_______xxxssssssssssxx&_______xxx_______WWWWW', // 10
        'WWWWW______xxssssssssssxx&&&_______xxxx______WWWWW',
        'WWWWW______xss%%sssssxx&&&&xxxxxxxxxxsx______WWWWW',
        'WWWW_______xss%%sssxx&&&&xxxxxxxxxxxxsx_______WWWW',
        'WWWW_______xsssssxx&&&&xxsssssssssssssx_______WWWW',
        'WWWWx______xssssx&&&&xxsssssssssssssssx______xWWWW', // 15
        'WWWWW_______xsssx&&xxssssssssssssssssx_______WWWWW',
        'WWWWWx_______xxsx==xssssssssss%%sssxx_______xWWWWW',
        'WWWWWWx________xx==xssssssssss%%ssx________xWWWWWW',
        'WWWWWWxx___________xxssssssssxxxx%%%%%%%%%xxWWWWWW',
        'WWWWWWWxx____________xxxx==xx____%%%%%%%%xxWWWWWWW', // 20
        'WWWWWWWWWxx____________________________xxWWWWWWWWW',
        'WWWWWWWWWWxxx________________________xxxWWWWWWWWWW',
        'WWWWWWWWWWWWxxxx__________________xxxxWWWWWWWWWWWW',
        'WWWWWWWWWWWWWWWxxxxxxx______xxx___xWWWWWWWWWWWWWWW',
        'WWWWWWWWWWWWWWWWWWWWxxxxxxxxxxW___WWWWWWWWWWWWWWWW', // 25
        'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW___WWWWWWWWWWWWWWWW',
        'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWDWWWWWWWWWWWWWWWWW',
      ].forEach((row, y) =>
        [...row].forEach((tile, x) => {
          if (tile !== 'W') rect(tile, x, y);
        }),
      ),
    ring: [25, 12.7, 20.6, 10.9], // (the ring's outer edge as a true ellipse, in tiles: the painter rounds it)
    fallTo: 'thornwick_gym_b1',
    fallLines: ['The sand swirled and swallowed you! Down, down... onto a soft pile of sand on the floor below.'],
    // pressure stones: the east ledge's opens a pit in the ledge beside it (down to the north tunnels); the south arc's two open pits
    // in the south pit (one down to the fossil nook, one down to the north tunnels' tail)
    stones: [
      { x: 42, y: 13, opens: [[40, 10, 2, 2]] },
      { x: 30, y: 20, opens: [[21, 17, 2, 2]] },
      { x: 22, y: 22, opens: [[26, 14, 2, 2]] },
    ],
    switches: [
      { x: 42, y: 9 },
      { x: 24, y: 3 },
      { x: 7, y: 9 },
    ],
    // stages (the guide's hint by the furthest reached): the south-west arc, the east ledge, the north ledge, Thorne's platform
    stages: [
      { x: 0, y: 6, w: 34, h: 21, start: [32, 24] },
      { x: 34, y: 3, w: 13, h: 15, start: [41, 7] },
      { x: 16, y: 2, w: 18, h: 4, start: [21, 3] },
      { x: 28, y: 8, w: 7, h: 3, start: [31, 10] },
    ],
    warps: [{ x: 32, y: 26, to: 'thornwick', tx: 44, ty: 10, face: 'down' }],
    items: [],
    npcs: [
      makeTrainer('leader_thorne', 31, 8, 'down'),
      makeTrainer('thornwick_gym_boone', 22, 20, 'right'),
      makeTrainer('thornwick_gym_rosa', 28, 3, 'left'),
      {
        id: 'thornwick_gym_guide',
        x: 29,
        y: 22,
        face: 'right',
        walk: 'still',
        name: 'Gym Guide',
        sprite: 'npc_pokefan_m',
        lines: ['Hey, champ-to-be! Thorne waits on his platform, over the bridge. But the bridge is sunk in the sand!'],
        stageLines: [
          [
            'Hey, champ-to-be! Thorne waits on his platform, but his bridge is sunk in the sand.',
            'Three switch-stones raise it: one mark, two marks, three marks, in that order. Swirling sand drops you to the floor below. Try the south pit!',
            "Thorne's Ground types hate Water and Grass. Bring some!",
          ],
          [
            'You found the first stone? Nice! Now, the plain stones open new pits. A new pit means a new place to land.',
            'Every tunnel down there has a dig mound. Climb in and it lifts you somewhere up here.',
          ],
          [
            'Two stones down! The third has three marks, on the west side by the bridge.',
            'The north pit drops you into the west tunnels. Their mound comes up by the third stone.',
          ],
          ['The bridge is up! Go get him, champ!'],
        ],
      },
    ],
  });
  // Lower floor (the tunnels): W rock (its face drawn wherever floor lies below it), _ floor, = stairs. The west tunnels (under the
  // north-west break and the north pit's vortex: the shelf, its stairs down, the chamber with the mound up to the third stone); the
  // north tunnels (under the north-east break, the east ledge's new pit and the tail under the south pit: the mound up to the north
  // ledge, Dale's ladder up to the door once he is beaten); the south-east chamber (under the south pit's vortex and the south-east
  // crack: the mound up to the east ledge); the fossil nook (under the south arc's new pit: an item, a mound back up).
  maps.thornwick_gym_b1 = build({
    id: 'thornwick_gym_b1',
    name: 'Thornwick Gym',
    w: 50,
    h: 27,
    indoor: true,
    fill: 'W',
    floor: 'sand',
    paint: (rect) =>
      [
        'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW',
        'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW',
        'WWWWWW________WWWWWWWWWWWWWWWWWW____WWWWWWWWWWWWWW',
        'WWWW____________WWWW_________________WWWWWWWWWWWWW',
        'WWW______________WW___________________WWWWWWWWWWWW', // 5
        'WWW______________WW____________________WWWWWWWWWWW',
        'WWWW____________WWW_____________________WWWWWWWWWW',
        'WWWWWW________WWWWWW______WWWWWW_________WWWWWWWWW',
        'WWWWWWW==WWWWWWWWWWWWW_____WWWWWWWWW__________WWWW',
        'WWWWWWW==WWWWWWWWWWWWW_____WWWWWWWWWW_________WWWW', // 10
        'WWWW__________WWWWWWWWW_____WWWWWWWWWW________WWWW',
        'WW______________WWWWWWW_____WWWWWWWWWW________WWWW',
        'WW____WW________WWWWWWWW____WWWWWWWWWWWWWWWWWWWWWW',
        'WW____WW________WWWWWWWW____WWWWWWWWWWWWWWWWWWWWWW',
        'WW______________WWWWWWWW____WWWWW________WWWWWWWWW', // 15
        'WWW____________WWWWWWWWWW___WW______________WWWWWW',
        'WWWWWW______WWWWWWWWWWWWWWWWW________________WWWWW',
        'WWWWWWWWWWWWWWWWWWW_____WWWW__________________WWWW',
        'WWWWWWWWWWWWWWWWWWW_____WWWW__________________WWWW',
        'WWWWWWWWWWWWWWWWWWW_____WWWW__________________WWWW', // 20
        'WWWWWWWWWWWWWWWWWWW_____WWWWW___________WW___WWWWW',
        'WWWWWWWWWWWWWWWWWWWWW_WWWWWWWW__________WW__WWWWWW',
        'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW__________WWWWWWWW',
        'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW',
        'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW', // 25
        'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW',
        'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW',
      ].forEach((row, y) =>
        [...row].forEach((tile, x) => {
          if (tile !== 'W') rect(tile, x, y);
        }),
      ),
    warps: [
      { x: 44, y: 17, to: 'thornwick_gym', tx: 41, ty: 7, face: 'down', mound: true },
      { x: 20, y: 4, to: 'thornwick_gym', tx: 21, ty: 3, face: 'down', mound: true },
      { x: 3, y: 14, to: 'thornwick_gym', tx: 8, ty: 13, face: 'down', mound: true },
      { x: 20, y: 18, to: 'thornwick_gym', tx: 19, ty: 21, face: 'down', mound: true },
      {
        x: 43,
        y: 8,
        to: 'thornwick_gym',
        tx: 36,
        ty: 21,
        face: 'down',
        ladder: true,
        beaten: 'thornwick_gym_dale',
        lines: ['A rope ladder, pulled up and tied off out of reach.', "Dale's, by the look of it. Beat him and he'll let it down."],
      },
    ],
    items: [
      { id: 'thornwick_gym_nook', x: 23, y: 19, item: 'hyperpotion' },
      { id: 'thornwick_gym_shelf', x: 4, y: 3, item: 'fullheal' },
    ],
    npcs: [makeTrainer('thornwick_gym_dale', 29, 5, 'left')],
  });
  return maps;
}
