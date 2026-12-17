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
  const hsh = (a, b, s) => {
    let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(s | 0, 1442695041)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  const wav = (i, s, p = 3) => {
    const k = Math.floor(i / p),
      t = i / p - k,
      u = t * t * (3 - 2 * t),
      a = hsh(k, 7, s),
      b = hsh(k + 1, 7, s);
    return a + (b - a) * u;
  };
  // a ragged band along one side: tree lines, cliffs, shores. side n/s/w/e, from a0 to a1 along it, `at` = the outer row/column
  const rag = (r, ch, side, a0, a1, at, base, vary, s = 1) => {
    for (let i = a0; i < a1; i++) {
      const d = base + Math.round(wav(i, s) * vary);
      if (side === 'n') r(ch, i, at, 1, d);
      else if (side === 's') r(ch, i, at - d + 1, 1, d);
      else if (side === 'w') r(ch, at, i, d, 1);
      else r(ch, at - d + 1, i, d, 1);
    }
  };
  // an irregular round patch (ponds, grass, clearings, islands)
  const blob = (r, ch, cx, cy, rx, ry, s = 1, j = 0.35) => {
    for (let y = Math.ceil(cy - ry); y <= Math.floor(cy + ry); y++) {
      const t = (y - cy) / (ry + 0.5);
      if (Math.abs(t) >= 1) continue;
      const half = (rx + 0.5) * Math.sqrt(1 - t * t) * (1 - j / 2 + j * wav(y + 40, s, 2)),
        off = (wav(y, s + 9, 3) - 0.5) * j * rx;
      const x0 = Math.round(cx + off - half),
        x1 = Math.round(cx + off + half) - 1;
      if (x1 >= x0) r(ch, x0, y, x1 - x0 + 1, 1);
    }
  };
  // a path through points (diagonal stretches become staircases the painter rounds off); w = its width
  const trail = (r, ch, pts, w = 2) => {
    for (let k = 1; k < pts.length; k++) {
      const [x0, y0] = pts[k - 1],
        [x1, y1] = pts[k],
        n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
      for (let i = 0; i <= n; i++) r(ch, Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n), w, w);
    }
  };
  // a path cut through woods: open ground either side of it
  const lane = (r, pts, w = 2, m = 1, ch = 'p', open = '.') => {
    trail(
      r,
      open,
      pts.map(([x, y]) => [x - m, y - m]),
      w + m * 2,
    );
    trail(r, ch, pts, w);
  };
  const O = (kind, x, y, w = 1, h = 1, more) => ({ kind, x, y, w, h, ...more });
  const T_ = (id, x, y, face, more) => ({ id, x, y, face, trainer: true, ...more }); // a trainer
  const N_ = (id, x, y, face, walk = 'still', more) => ({ id, x, y, face, walk, ...more }); // a person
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
  const house = (id, town, ex, ey, npcs, name = 'House', furn = 0, extra = {}) =>
    build({
      id,
      name,
      w: 9,
      h: 9,
      indoor: true,
      fill: '_',
      room: 'house',
      roomFloor: { emberfall_bath: 'tile', mistral_tower: 'stone', frostmere_house1: 'frost' }[id], // (room: Gemini's town house template)
      paint(r) {
        r('W', 0, 0, 9, 2);
        r('D', 4, 8, 1, 1);
      },
      // (2026-12-06: furniture at the size of the people who live here, roomart.js; four rooms, each filled. Row 2 is against the back
      //  wall; the middle of the floor stays open for whoever lives here.)
      objects: (
        OWN_ROOMS[id] ||
        [
          [
            O('shelf', 0, 2, 2, 1),
            O('tv', 3, 2, 2, 1),
            O('table', 2, 4, 2, 1),
            O('plant', 8, 2),
            O('sofa', 0, 6, 2, 1),
            O('rug', 5, 6, 2, 1, { flat: true }),
          ],
          [
            O('tv', 0, 2, 2, 1),
            O('shelf', 3, 2, 2, 1),
            O('bed', 7, 2, 2, 2),
            O('rug', 2, 5, 2, 1, { flat: true }),
            O('table', 6, 7, 2, 1),
            O('plant', 8, 6),
            O('vase', 6, 2),
          ],
          [
            O('shelf', 6, 2, 2, 1),
            O('bench', 0, 5, 3, 1),
            O('plant', 0, 2),
            O('fireplace', 2, 2, 2, 1),
            O('table', 4, 4, 2, 1),
            O('vase', 8, 2),
          ],
          [
            O('shelfl', 0, 2, 3, 1),
            O('table', 5, 6, 2, 1),
            O('plant', 8, 3),
            O('plant', 0, 6),
            O('sofa', 4, 2, 2, 1),
            O('vase', 7, 2),
            O('rug', 1, 4, 2, 1, { flat: true }),
          ],
        ][furn % 4]
      ).concat([O('mat', 3, 8, 2, 1, { flat: true })], extra.more || []), // (extra.more: a room's own extra pieces)
      npcs,
      warps: [{ x: 4, y: 8, to: town, tx: ex, ty: ey, face: 'down' }],
      ...extra,
    });
  const ctr = (id, town, ex, ey, name, nurse) => {
    const m = center(id, town, ex, ey, name);
    m.npcs[0] = N_(nurse, 6, 2, 'down');
    return m;
  };
  const mrt = (id, town, ex, ey, items, name, clerk) => {
    const m = mart(id, town, ex, ey, items, name);
    m.npcs[0] = N_(clerk, m.npcs[0].x, m.npcs[0].y, 'down');
    return m;
  }; // (where mart() puts its clerk, behind the counter: the fixed 3,3 was inside the two-tile counter, blind judge 2026-12-06)
  const guide = (id, x, y, lines) => ({ id, x, y, face: 'right', walk: 'still', name: 'Gym Guide', sprite: 'npc_pokefan_m', lines });
  const M = {};

  // ================================================================ Echo Hollow: a small cave off Route 2
  M.echohollow = build({
    scale: 1.25,
    id: 'echohollow',
    name: 'Echo Hollow',
    w: 30,
    h: 24,
    area: 'echohollow',
    biome: 'cave',
    arena: 'stevencave',
    fill: 'C',
    paint(r) {
      blob(r, 'c', 15, 12, 12, 9, 3, 0.25);
      blob(r, 'c', 7, 17, 5, 4, 4);
      blob(r, 'c', 23, 7, 5, 4, 5);
      blob(r, 'c', 6, 6, 4, 3, 6);
      r('c', 9, 19, 3, 4);
      r('D', 10, 23, 1, 1); // the way out (south)
      blob(r, 'C', 15, 11, 3, 2, 7, 0.5);
      r('C', 15, 9, 1, 1); // the rock pillar in the middle (the loop runs round it)
      blob(r, 'u', 6, 7, 3, 2, 8);
      blob(r, 'u', 22, 15, 3, 2, 9);
      blob(r, 'u', 21, 5, 3, 1, 10);
      blob(r, 'u', 9, 13, 2, 2, 11);
      blob(r, 'w', 25, 8, 2, 2, 12, 0.2); // a shallow pool in the corner
      blob(r, 'C', 3, 14, 1, 1, 13);
      r('C', 13, 3, 4, 2);
      r('C', 27, 13, 2, 3);
      r('S', 12, 20);
      // (cave benchmark 2026-11-27) a raised rock shelf in the north-west with stone stairs up, a worn path winding round the pillar
      // (cave review) a real raised shelf: a rock block 3 deep along the west wall, stairs cut into its south face up to its top
      r('x', 2, 9, 7, 3);
      r('x', 3, 8, 5, 1);
      r('c', 3, 6, 4, 2);
      r('=', 5, 10, 2, 2);
      r('c', 5, 8, 2, 2);
      trail(
        r,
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
      r('D', 10, 23, 1, 1);
      r('D', 17, 3, 1, 1); // (world life) the dark crack in the north wall: the Crystal Grotto, with a light
    },
    objects: [
      O('lightshaft', 15, 15),
      O('lightshaft', 6, 6),
      O('stalagmite', 19, 19),
      O('stalagmite', 26, 17),
      O('stalagmite', 10, 4),
      O('crystal', 24, 11),
      O('crystal', 18, 3),
      O('crystal', 5, 19),
      O('stalagmite', 20, 12),
      O('stalagmite', 6, 13),
      O('crystal', 3, 16),
      O('cavemouth', 17, 3),
    ],
    npcs: [
      T_('echohollow_hiker_dale', 7, 16, 'right'),
      T_('echohollow_picnicker_rue', 21, 9, 'down'), // (playtest 2026-11-27: the cave was empty, and the gym guide sends you here for Rock types)
      // world life (docs/adventure/WORLD_LIFE.md): people whose lines follow the story
      N_('echohollow_listener', 28, 12, 'left', 'turn', {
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
      N_('echohollow_shout_kid', 14, 21, 'up', 'turn', {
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
            lines: ["CHAMPION... no wait, you're not yet. ...not yet... not yet...", 'Ha! The cave says "not yet". Go on, prove it wrong!'],
          },
        ],
      }),
      N_('echohollow_quitter', 4, 4, 'down', 'still', {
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
  M.echohollow_crystal = build({
    id: 'echohollow_crystal',
    name: 'Crystal Grotto',
    w: 15,
    h: 11,
    area: 'echohollow_crystal',
    biome: 'cave',
    arena: 'stevencave',
    fill: 'C',
    paint(r) {
      blob(r, 'c', 7, 5, 6, 3.4, 61, 0.15);
      r('c', 6, 7, 3, 3);
      r('D', 7, 10, 1, 1);
      blob(r, 'u', 4, 4, 1.5, 1, 62);
      blob(r, 'u', 10, 6, 1.5, 1, 63);
      r('C', 0, 0, 1, 11);
    },
    objects: [
      O('crystal', 7, 2),
      O('crystal', 3, 3),
      O('crystal', 11, 3),
      O('crystal', 2, 6),
      O('crystal', 12, 6),
      O('crystal', 9, 7),
      O('lightshaft', 7, 5),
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
  M.route3 = build({
    scale: 1.25,
    id: 'route3',
    name: 'Route 3',
    w: 60,
    h: 30,
    area: 'route3',
    arena: 'route30',
    paint(r) {
      rag(r, 'T', 'n', 0, 60, 0, 2, 3, 11);
      rag(r, 'T', 's', 0, 60, 29, 2, 3, 12);
      rag(r, 'T', 'w', 0, 30, 0, 1, 2, 13);
      rag(r, 'T', 'e', 0, 30, 59, 1, 2, 14);
      // the hill: low cliffs on its sides, a ledge along its foot (hop down), the fork path climbs through the gap
      r('T', 16, 3, 2, 8);
      r('T', 15, 4, 1, 4);
      r('T', 45, 3, 2, 8);
      r('T', 47, 5, 1, 4);
      r('L', 18, 10, 11, 1);
      r('L', 32, 10, 13, 1);
      r('T', 16, 10, 2, 1);
      r('T', 45, 10, 2, 1);
      r('x', 17, 9, 1, 2);
      r('x', 45, 9, 1, 2);
      blob(r, ',', 24, 8, 2, 1, 15);
      blob(r, ',', 37, 8, 3, 1, 16);
      blob(r, ',', 42, 5, 1, 1, 17);
      // tall grass
      blob(r, 'g', 7, 7, 4, 3, 18);
      blob(r, 'g', 10, 10, 3, 2, 19);
      blob(r, 'g', 7, 25, 5, 2, 20);
      blob(r, 'g', 14, 23, 3, 3, 21);
      blob(r, 'g', 24, 23, 5, 2, 22);
      blob(r, 'g', 30, 25, 3, 2, 23);
      blob(r, 'g', 51, 6, 4, 3, 24);
      blob(r, 'g', 54, 9, 3, 2, 25);
      // the side meadow, ringed by trees, a small tree (Cut) in its gate
      blob(r, 'T', 50, 23, 8, 6, 26, 0.15);
      blob(r, '.', 50, 23, 6, 4, 27, 0.15);
      blob(r, 'g', 51, 24, 4, 2, 28);
      r('.', 50, 17, 1, 1);
      r('t', 50, 18, 1, 1);
      blob(r, 'w', 38, 22, 3, 2, 29, 0.2);
      r('T', 35, 11, 3, 2);
      r('T', 4, 12, 2, 1);
      r('T', 23, 11, 1, 1);
      blob(r, ',', 4, 15, 2, 1, 30);
      blob(r, ',', 34, 21, 2, 1, 31);
      blob(r, ',', 21, 19, 2, 1, 32);
      r('T', 13, 26, 2, 2);
      r('T', 33, 26, 2, 2);
      r('T', 2, 3, 2, 2);
      r('T', 56, 26, 2, 2);
      // the road east, and the fork up to the big windmill
      trail(
        r,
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
        r,
        'p',
        [
          [29, 14],
          [29, 11],
          [30, 8],
          [30, 6],
        ],
        2,
      );
      r('p', 30, 5, 1, 1);
      r('.', 0, 18, 2, 3);
      r('S', 4, 17);
      r('S', 28, 8);
      r('S', 55, 12);
      r('f', 22, 8, 5, 1);
    },
    objects: [
      O('bighouse', 27, 2, 6, 4, { door: 3, roof: 'red' }), // the big windmill (door 30,5)
      O('windmill', 21, 6, 2, 2),
      O('windmill', 40, 5, 2, 2), // two small windmills
      O('reeds', 34, 22),
      O('reeds', 34, 20),
      O('reeds', 40, 24),
      O('pondlily', 37, 22, 2, 1, { flat: true }),
    ],
    npcs: [
      T_('route3_jogger_milo', 8, 16, 'down'),
      T_('route3_youngster_cal', 20, 12, 'down'),
      T_('route3_lass_wynne', 24, 19, 'up'),
      T_('route3_pokefan_greta', 37, 19, 'up'),
      T_('route3_artist_paz', 33, 8, 'left'),
      N_('route3_miller', 32, 6, 'left', 'turn', { showBeaten: 'calm_grunt_w2' }),
      N_('route3_miller_worried', 32, 6, 'left', 'turn', { hideWhenBeaten: 'calm_grunt_w2' }),
      // world life (docs/adventure/WORLD_LIFE.md): the Day-Care family and a farmer, whose lines follow the story
      N_('route3_daycare_man', 32, 12, 'down', 'still', {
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
      N_('route3_daycare_girl', 34, 13, 'left', 'turn', {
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
          'Keep that stone. Dad says it turns an Eevee into a fish. A nice fish.',
        ],
      }),
      N_('route3_farmer', 26, 17, 'up', 'turn', {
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
  M.route3_windmill = build({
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
    paint(r) {
      r('W', 0, 0, 11, 2);
      r('D', 5, 8, 1, 1);
    },
    objects: [
      O('machine', 4, 2, 4, 1),
      O('sacks', 0, 2, 2, 1),
      O('toolrack', 9, 2, 2, 1),
      O('table', 1, 6, 2, 1),
      O('mat', 4, 8, 3, 1, { flat: true }),
    ], // (machine: the gear and the axle running on to column 8)
    npcs: [T_('calm_grunt_w1', 5, 4, 'down'), T_('calm_grunt_w2', 8, 5, 'left')],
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
  M.mossgrove = build({
    scale: 1.25,
    id: 'mossgrove',
    name: 'Mossgrove Woods',
    w: 48,
    h: 40,
    area: 'mossgrove',
    biome: 'woods',
    arena: 'ilexshrine',
    fill: 'T',
    paint(r) {
      // clearings
      blob(r, '.', 6, 21, 6, 4, 31, 0.25);
      blob(r, '.', 22, 22, 8, 6, 32, 0.25);
      blob(r, '.', 17, 8, 7, 5, 33, 0.25);
      blob(r, '.', 35, 12, 5, 5, 34, 0.25);
      blob(r, '.', 33, 31, 8, 5, 35, 0.25);
      blob(r, '.', 11, 31, 6, 5, 36, 0.25);
      blob(r, '.', 30, 4, 4, 2, 37);
      blob(r, '.', 6, 8, 4, 3, 38, 0.25);
      blob(r, '.', 22, 35, 4, 2, 39);
      // the stream from the north, the pool it ends in, open banks
      trail(
        r,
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
      blob(r, '.', 44, 18, 4, 4, 40);
      trail(
        r,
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
      blob(r, 'w', 45, 18, 2, 2, 41, 0.2);
      // tall grass in the clearings
      blob(r, 'g', 18, 24, 3, 2, 42);
      blob(r, 'g', 27, 20, 2, 2, 43);
      blob(r, 'g', 14, 7, 3, 2, 44);
      blob(r, 'g', 36, 14, 2, 2, 45);
      blob(r, 'g', 6, 8, 2, 1, 46);
      blob(r, 'g', 31, 33, 4, 2, 47);
      blob(r, 'g', 39, 30, 2, 2, 48);
      blob(r, 'g', 11, 33, 3, 2, 49);
      blob(r, 'g', 4, 23, 2, 1, 50);
      blob(r, 'g', 21, 36, 2, 1, 51);
      // the trails: west gate -> the central clearing -> north -> over the stone bridge east; loops south-east and south-west
      lane(r, [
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
      lane(r, [
        [24, 22],
        [29, 27],
        [34, 29],
        [38, 26],
        [38, 17],
        [36, 13],
        [37, 9],
        [37, 6],
      ]);
      lane(r, [
        [11, 24],
        [10, 29],
        [12, 33],
        [18, 35],
        [26, 34],
        [30, 30],
        [31, 28],
      ]);
      lane(r, [
        [12, 8],
        [8, 9],
      ]);
      lane(r, [
        [17, 9],
        [12, 8],
      ]);
      r('p', 34, 4, 14, 3);
      r('.', 34, 3, 13, 1);
      r('.', 34, 7, 6, 1);
      // the Cut shortcut from the central clearing to the east clearing
      trail(
        r,
        '.',
        [
          [28, 17],
          [32, 13],
        ],
        2,
      );
      r('t', 29, 15, 2, 2);
      r('x', 41, 3, 1, 1);
      r('x', 41, 7, 1, 1);
      r('x', 38, 3, 1, 1);
      r('x', 38, 7, 1, 1); // the stone bridge's posts
      r('T', 22, 21, 1, 1);
      r('T', 8, 30, 1, 1);
      r('T', 33, 10, 1, 1);
      r('T', 15, 31, 2, 1);
      r('T', 35, 33, 1, 1);
      r('T', 13, 11, 1, 1);
      r('.', 0, 20, 3, 3);
      r('T', 0, 0, 1, 20);
      r('T', 0, 23, 1, 17);
      r('T', 47, 7, 1, 33); // (edges: only the two gates go on)
      r('S', 3, 19);
      r('S', 42, 8);
      trail(
        r,
        '.',
        [
          [17, 8],
          [16, 5],
          [17, 2],
          [17, 0],
        ],
        2,
      );
      r('S', 15, 4); // (type homes: the hidden trail north to Glimmer Glade)
      r('.', 42, 29, 3, 3);
      r(',', 43, 29, 2, 1);
      r('R', 41, 30); // (world life) a mossy hollow behind a boulder east of the south-east grass: the Smash Glove opens it
    },
    objects: [
      O('deadtree', 9, 29),
      O('deadtree', 27, 32),
      O('deadtree', 16, 11),
      O('deadtree', 4, 18),
      O('deadtree', 40, 22),
      O('deadtree', 24, 17),
      O('reeds', 41, 17),
      O('reeds', 46, 20),
      O('reeds', 43, 21),
      O('reeds', 40, 12),
      O('reeds', 39, 11),
      O('boglily', 44, 18, 2, 1, { flat: true }),
    ],
    npcs: [
      T_('mossgrove_bugcatcher_ned', 14, 21, 'down'),
      T_('mossgrove_bugcatcher_ivy', 23, 13, 'left'),
      T_('mossgrove_breeder_hana', 30, 25, 'down'),
      T_('mossgrove_psychic_lune', 17, 32, 'down'),
      T_('mossgrove_collector_bert', 36, 8, 'up'),
      N_('mossgrove_old_man', 22, 19, 'down'),
      // world life (docs/adventure/WORLD_LIFE.md): people whose lines follow the story, and a lost picnic
      N_('mossgrove_picnicker', 23, 24, 'up', 'turn', {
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
      N_('mossgrove_postman', 31, 4, 'left', 'turn', {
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
              'The Weather Tower lets the rain fall normally again! My letters arrive dry for the first time in months.',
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
        ],
      }),
      N_('mossgrove_lost_kid', 35, 17, 'down', 'wander', {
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
  M.sparkfield = build({
    scale: 1.6,
    id: 'sparkfield',
    name: 'Sparkfield Substation',
    w: 34,
    h: 20,
    area: 'sparkfield',
    arena: 'route30',
    fill: '.', // (one game screen: 33.3 x 18.75 tiles)
    paint(r) {
      r('~', 0, 0, 17, 3);
      blob(r, '~', 8.5, 2.6, 8.5, 0.9, 446, 0.35);
      r('T', 18, 0, 6, 3);
      r('T', 0, 4, 2, 3);
      r('T', 0, 7, 1, 2);
      r('T', 0, 11, 2, 2);
      r('T', 0, 13, 1, 2);
      r('T', 0, 15, 2, 5);
      r('T', 2, 18, 4, 2);
      r('T', 6, 19, 3, 1);
      r('T', 30, 0, 4, 3);
      r('T', 32, 3, 2, 2); // the forest round the edges
      r('T', 32, 12, 2, 3);
      r('T', 32, 15, 2, 5);
      r('T', 11, 19, 2, 1);
      lane(
        r,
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
        r,
        [
          [15, 9],
          [15, 13],
          [16, 17],
        ],
        2,
        0,
      ); // the dirt track up to the dome, and down round the band's end to the lower ground
      blob(r, 'e', 12, 6.5, 2.6, 1.1, 431, 0.3);
      blob(r, 'e', 7.5, 11, 2.2, 1.1, 432, 0.3);
      blob(r, 'e', 9.5, 15.6, 4.4, 2.1, 433, 0.25);
      blob(r, 'e', 12.5, 17.6, 3.2, 1.2, 450, 0.3);
      blob(r, 'e', 5, 16.6, 2, 1.2, 434, 0.3); // scorched earth
      blob(r, 'g', 7, 6, 2.6, 1.9, 435, 0.25);
      blob(r, 'g', 13, 11.7, 2.2, 1.4, 436, 0.25); // yellow brush (the wild Pokémon)
      blob(r, 'p', 28.5, 15.6, 1.7, 1.1, 437, 0.3);
      // three levels (Sondre 2026-11-28: the replicas keep Gemini's raised ground): the forest rim in the north that the top fall comes over,
      // the middle level (the west meadow, the dome and the upper pool), and the lower ground south of the cliff band (the pocket with the
      // second dome, the lower pool, the generator yard). The band's west end slopes into the meadow; stone stairs climb it east of the river.
      r('x', 23, 0, 3, 4);
      r('x', 29, 0, 3, 4);
      r('F', 26, 0, 3, 4); // the north rim and the top fall
      r('w', 26, 4, 3, 1);
      r('w', 25, 5, 4, 1);
      r('w', 24, 6, 4, 1);
      r('w', 23, 7, 3, 1); // the upper river, slanting down to the lip
      r('x', 17, 8, 6, 4);
      r('x', 17, 12, 1, 2);
      r('x', 26, 8, 8, 4);
      r('=', 30, 8, 2, 4);
      r('F', 23, 8, 3, 4); // the cliff band, the stairs, the middle fall
      blob(r, 'w', 23.8, 13, 2.6, 1.3, 439, 0.25); // the lower pool
      r('x', 20, 15, 2, 5);
      r('x', 25, 15, 2, 5);
      r('F', 22, 15, 3, 3);
      r('w', 22, 18, 3, 2); // the canyon and the bottom fall
      for (const [fx, fy] of [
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
        r(',', fx, fy); // small flowers in the grass
      r('.', 18, 0, 2, 3);
      r('S', 17, 3);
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
      O('bigpylon', 13, 5, 3, 1),
      O('streetlamp', 11, 5),
      O('streetlamp', 3, 12),
      O('streetlamp', 15, 12),
      O('streetlamp', 28, 5),
      O('stormtree', 4, 5),
      O('stormtree', 15, 18),
      O('stormtree', 20, 3),
      O('stormtree', 31, 18),
      O('coiljar', 17, 6, 3, 1),
      O('coiljar', 18, 12),
      O('coiljar', 9, 17, 3, 1),
      O('greyrocks', 2, 7, 3, 1),
      O('sparknest', 2, 8, 3, 1),
      O('sparknest', 3, 14, 3, 1),
      O('orerock', 7, 13),
      O('orerock', 9, 13),
      O('greyrocks', 4, 17, 2, 1),
      O('orerock', 9, 5, 2, 1),
      O('orerock', 7, 11),
      O('orerock', 6, 15, 2, 1),
      O('orerock', 7, 16),
      O('orerock', 10, 11),
      O('orerock', 2, 10),
      O('orerock', 12, 17),
      O('orerock', 29, 6),
      O('orerock', 9, 14),
      O('stone', 5, 9),
      O('stone', 13, 13),
      O('stone', 4, 15),
      O('sparkplant', 8, 4),
      O('sparkplant', 12, 4),
      O('sparkplant', 4, 11),
      O('sparkplant', 14, 16),
      O('sparkplant', 12, 18),
      O('sparkplant', 13, 17),
      O('sparkplant', 22, 3),
      O('sparkplant', 30, 5),
      O('sparkplant', 27, 17),
      O('sparkplant', 28, 18),
      O('sparkplant', 16, 18),
      O('sparkplant', 25, 18),
      O('sparkplant', 2, 15),
      O('sparkplant', 31, 7),
      O('sparkplant', 26, 7),
      O('gear', 14, 7, 1, 1, { flat: true }),
      O('gear', 16, 7, 1, 1, { flat: true }),
      O('gear', 16, 18, 1, 1, { flat: true }),
      O('gear', 18, 18, 1, 1, { flat: true }),
      O('gear', 30, 14, 1, 1, { flat: true }),
      O('waterwheel', 24, 6),
      O('waterwheel', 27, 4),
      O('gear', 27, 12, 1, 1, { flat: true }),
      O('stone', 28, 13),
      O('sparkplant', 29, 12),
      O('orerock', 27, 12),
      O('gear', 25, 15, 1, 1, { flat: true }),
      O('stone', 24, 5),
      O('stone', 22, 12),
      O('stone', 20, 13),
      O('stone', 19, 18),
      O('generator', 27, 14, 3, 1),
      O('tank', 31, 6, 3, 1),
      O('sparkfire', 28, 7),
    ],
    npcs: [T_('spark_engineer_ohm', 10, 9, 'down'), T_('spark_youngster_dash', 16, 15, 'up')],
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
  M.duskhollow = build({
    scale: 1.6,
    id: 'duskhollow',
    name: 'Duskhollow',
    w: 34,
    h: 20,
    area: 'duskhollow',
    biome: 'woods',
    arena: 'ilexshrine',
    fill: '.',
    paint(r, { line }) {
      // the north-west shelf: the rock wall with the cave mouth behind, the shelf top, its face (stairs at 4-6), the west strip and its own face
      r('x', 2, 0, 9, 4);
      r('x', 10, 0, 2, 4);
      r('x', 7, 6, 1, 3);
      r('x', 8, 5, 2, 3);
      r('x', 10, 4, 2, 3);
      r('=', 4, 6, 3, 3);
      r('x', 0, 6, 4, 6); // (the west strip is a middle tier: its grass top over a face down the left edge)   // (the face steps up to the north-east, as Gemini's diagonal)
      // the giant trees and the moonlit gap between them (the night sky and the dark wood behind: '~', solid)
      r('~', 12, 0, 11, 4);
      r('g', 16, 3, 3, 4);
      // the north-east shelf: rocks behind and beside the cottage, its face (stairs at 24-25), the river's bank
      r('x', 23, 0, 9, 2);
      r('x', 23, 2, 2, 6);
      r('x', 29, 2, 3, 4);
      r('x', 31, 6, 1, 2);
      r('p', 26, 6, 2, 2);
      r('p', 25, 7, 1, 1);
      r('x', 23, 8, 8, 3);
      r('=', 25, 8, 2, 3);
      r('T', 32, 0, 2, 3);
      r('x', 31, 3, 3, 4);
      // the fenced field of dark tall grass (a gate at its south-east corner)
      r('g', 7, 9, 4, 5);
      r('g', 4, 10, 3, 4);
      r('g', 8, 8, 3, 1);
      r('f', 3, 14, 9, 1);
      r('f', 11, 7, 1, 7);
      r('f', 3, 12, 1, 2);
      r('.', 10, 14, 1, 1);
      // the moon shrine: cracked paving round a grass circle, white flowers by the statue, a cobbled walk south
      r('Q', 13, 10, 2, 1);
      r('Q', 12, 11, 3, 4);
      r('Q', 19, 10, 2, 1);
      r('Q', 19, 11, 3, 4);
      r('Q', 15, 12, 4, 3);
      r(',', 15, 9, 1, 3);
      r(',', 18, 9, 1, 2);
      r(',', 18, 11, 1, 1);
      r('b', 12, 8);
      r('b', 22, 8);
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
        r,
        'p',
        [
          [26, 14],
          [27, 14],
        ],
        2,
      );
      r('p', 31, 14, 2, 3);
      r('p', 33, 15, 1, 2);
      r('Q', 16, 17, 2, 3);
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
        r('w', x0, y, x1 - x0 + 1, 1);
      r('B', 28, 14, 3, 2);
      // the woods round the bottom and the far east
      r('b', 0, 17, 3, 2);
      r('b', 4, 17, 2, 2);
      r('T', 0, 19, 6, 1);
      r('b', 6, 19, 3, 1);
      r('b', 9, 17, 2, 2);
      r('T', 9, 19, 4, 1);
      r('b', 21, 17, 2, 2);
      r('b', 24, 18, 1, 1);
      r('T', 21, 19, 4, 1);
      r('b', 25, 19, 1, 1);
      r('b', 31, 17, 3, 2);
      r('T', 31, 19, 3, 1);
      r('T', 30, 19, 1, 1);
      r('T', 33, 13, 1, 2);
      r('T', 33, 10, 1, 1);
      r('S', 30, 6);
    },
    objects: [
      O('duskcottage', 25, 2, 4, 4), // (the cottage: its door stays shut, a sign on it)
      O('duskcave', 4, 3, 3, 1),
      O('stonelantern', 3, 4),
      O('stonelantern', 1, 13),
      O('stonelantern', 14, 18),
      O('stonelantern', 19, 18),
      O('gnarlbigl', 12, 4, 4, 3),
      O('gnarlbigr', 19, 4, 4, 3),
      O('gnarl', 0, 3, 2, 2),
      O('gnarl', 0, 12),
      O('gnarl', 33, 11),
      O('gnarl', 7, 18),
      O('duskrocks', 11, 18, 2, 1),
      O('duskrocks', 3, 18),
      O('duskrocks', 23, 17),
      O('gnarl', 25, 17),
      O('moonstatue', 16, 10, 2, 1),
      O('twinlamp', 13, 8),
      O('twinlamp', 20, 8),
      O('twinlamp', 13, 14),
      O('twinlamp', 20, 14),
      O('shroomb', 19, 8, 1, 1, { flat: true }),
      O('shroomt', 21, 8, 1, 1, { flat: true }),
      O('shroomb', 12, 14, 1, 1, { flat: true }),
      O('shroomp', 21, 14, 1, 1, { flat: true }),
      O('duskrocks', 23, 3, 2, 1),
      O('duskrocks', 29, 4, 2, 1),
      O('duskrocks', 29, 1, 2, 1),
      ...['fireflies'].flatMap((k) =>
        [
          [6, 12],
          [25, 12],
          [31, 16],
          [2, 7],
          [22, 17],
          [17, 5],
        ].map(([x, y]) => O(k, x, y, 1, 1, { flat: true })),
      ),
    ],
    npcs: [T_('dusk_hexmaniac_nyx', 8, 15, 'right'), T_('dusk_punk_rook', 23, 14, 'left')],
    items: [{ id: 'dusk_duskstone', x: 8, y: 4, item: 'duskstone' }],
    signs: [
      { x: 30, y: 6, text: ['DUSKHOLLOW', 'The sun never quite reaches this wood.'] },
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
  M.sourmire = build({
    scale: 1.6,
    id: 'sourmire',
    name: 'Sourmire Bog',
    w: 34,
    h: 20,
    area: 'sourmire',
    biome: 'rain',
    arena: 'route103',
    fill: '.',
    paint(r) {
      const row = (ch, y, x0, x1) => r(ch, x0, y, x1 - x0 + 1, 1);
      // the swamp trees round the edges
      r('T', 0, 0, 3, 2);
      r('T', 6, 0, 2, 1);
      r('T', 10, 0, 3, 1);
      r('T', 31, 0, 3, 2);
      r('T', 0, 8, 2, 2);
      r('T', 33, 17, 1, 3);
      // the west pool (purple), its lower lobe round the big mushroom's islet
      for (const [y, a, b] of [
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
        row('w', y, a, b);
      // the middle channel (purple): from the north reeds down past the reed bed, under the boardwalk and out the bottom
      r('w', 15, 2, 2, 4);
      r('w', 13, 6, 4, 1);
      r('w', 12, 7, 5, 4);
      r('w', 17, 1, 6, 1);
      r('w', 15, 10, 2, 4);
      r('w', 17, 11, 2, 3);
      row('w', 18, 16, 23);
      row('w', 19, 16, 23);
      // the stream from the north and the green pool round the island, south to the boardwalk
      r('w', 23, 0, 4, 2);
      row('w', 2, 17, 31);
      r('w', 28, 3, 4, 4);
      r('w', 29, 7, 3, 7);
      r('w', 32, 5, 1, 2);
      r('w', 28, 14, 1, 1);
      r('w', 15, 14, 14, 2);
      // tall reeds: between the boardwalk's turns, below it, the top centre, purple reeds in the south-east
      r('g', 12, 10, 3, 6);
      r('g', 11, 18, 5, 2);
      r('g', 13, 0, 10, 1);
      r('g', 13, 1, 4, 1);
      r('g', 13, 2, 2, 3);
      r('g', 26, 18, 3, 2);
      // the island: raised ground (its top 18-25 x 4-6, 19-27 x 8-10), earth banks all round ('x'), the south bank three rows tall over
      // the water, stepping in at the south-west corner; wooden steps with handrails up its south bank at 20-21, at that corner
      r('x', 17, 3, 9, 1);
      r('x', 17, 4, 1, 4);
      r('x', 17, 8, 2, 3);
      r('x', 26, 3, 1, 4);
      r('w', 27, 3, 1, 4);
      r('x', 26, 7, 3, 1);
      r('x', 28, 8, 1, 3);
      r('w', 28, 11, 1, 3);
      r('x', 19, 11, 9, 3);
      r('=', 20, 11, 2, 3);
      r('p', 30, 16, 3, 2);
      for (const [fx, fy] of [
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
        r(',', fx, fy);
      // the boardwalk (raised on posts): in from the west, south between the pool and the reeds, east over the water; the landing to
      // the island's steps, the dock south
      r('B', 0, 6, 12, 2);
      r('B', 10, 8, 2, 8);
      r('B', 10, 16, 19, 2);
      r('B', 19, 14, 2, 2);
      r('B', 21, 14, 1, 1);
      r('B', 24, 18, 2, 2);
      r('S', 24, 10);
    },
    objects: [
      O('witchcottage', 19, 4, 7, 5),
      O('cauldron', 20, 9),
      O('potionstump', 19, 9),
      O('crates', 26, 9, 2, 1),
      O('herbrack', 26, 8),
      O('bigshroomp', 4, 4, 2, 1),
      O('bigshroomt', 9, 3),
      O('bigshroomp', 7, 19, 2, 1),
      O('bigshroomt', 0, 18),
      O('shroomp', 2, 4, 1, 1, { flat: true }),
      O('shroomp', 6, 5, 1, 1, { flat: true }),
      O('shroomb', 11, 3, 1, 1, { flat: true }),
      O('shroomb', 1, 15, 1, 1, { flat: true }),
      O('shroomp', 10, 18, 1, 1, { flat: true }),
      O('shroomb', 29, 19, 1, 1, { flat: true }),
      O('pitcher', 13, 5),
      O('pitcher', 3, 14, 2, 1),
      O('boglamp', 11, 5),
      O('boglamp', 9, 9),
      O('boglamp', 29, 14),
      O('berrybush', 7, 4, 2, 1),
      O('berrybush', 0, 13, 2, 1),
      O('berrybush', 29, 1, 2, 1),
      O('berrybush', 32, 4, 2, 1),
      O('berrybush', 32, 7, 2, 1),
      O('frog', 3, 15, 1, 1, { flat: true }),
      O('frogo', 30, 15, 1, 1, { flat: true }),
      O('sludge', 12, 5),
      O('sludge', 23, 10, 1, 1, { flat: true }),
      O('sludge', 30, 18),
      O('sludge', 7, 15, 1, 1, { flat: true }),
      O('mosstree', 1, 11, 1, 1),
      O('mosstree', 33, 12, 1, 1),
      O('mosstree', 32, 19, 1, 1),
      O('mosstree', 1, 3, 1, 1),
      O('mosstree', 7, 2, 1, 1),
      O('mosstree', 12, 3, 1, 1),
      O('boglily', 4, 10, 2, 1, { flat: true }),
      O('boglily', 7, 12, 2, 1, { flat: true }),
      O('boglily', 3, 17, 2, 1, { flat: true }),
      O('boglily', 14, 8, 2, 1, { flat: true }),
      O('boglily', 15, 12, 2, 1, { flat: true }),
      O('boglily', 19, 19, 2, 1, { flat: true }),
      O('boglily', 30, 6, 2, 1, { flat: true }),
      O('boglily', 22, 2, 2, 1, { flat: true }),
      O('boglily', 27, 15, 2, 1, { flat: true }),
      O('bubbles', 6, 17),
      O('bubbles', 13, 7),
      O('bubbles', 18, 14),
      O('bubbles', 30, 10),
      O('bubbles', 26, 14),
      O('bubbles', 20, 18),
      ...[
        [13, 8],
        [5, 18],
        [24, 14],
        [30, 11],
        [16, 12],
        [26, 15],
        [8, 10],
      ].map(([x, y]) => O('bogdome', x, y, 1, 1, { flat: true })),
    ],
    npcs: [T_('sour_scientist_fen', 10, 12, 'down'), T_('sour_fisher_mort', 25, 19, 'up')],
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
  M.wyrmscale = build({
    scale: 1.6,
    id: 'wyrmscale',
    name: 'Wyrmscale Canyon',
    w: 34,
    h: 20,
    area: 'wyrmscale',
    biome: 'woods',
    arena: 'pyramidhall',
    fill: '.',
    paint(r) {
      // the grid, row by row: ~ sky, x rock (cliff faces and tops), = stone stairs, w water, F falls, B the bridge, Q paving, g tall grass, T trees
      const G = [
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
      G.forEach((row, y) =>
        [...row].forEach((ch, x) => {
          if (ch !== '.') r(ch, x, y);
        }),
      );
      for (const [fx, fy] of [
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
        r(',', fx, fy); // small flowers
      r('b', 3, 18);
      r('b', 4, 18); // bushes on the quarry floor
      r('b', 6, 19);
      r('b', 7, 19);
      r('b', 12, 19); // bushes in the lower meadow
    },
    objects: [
      O('dragonstatue', 8, 8, 3, 2),
      O('dragonpillar', 5, 6),
      O('dragonpillar', 12, 6),
      O('dragonpillar', 4, 11),
      O('wyrmbrazier', 4, 7),
      O('wyrmbrazier', 13, 7),
      O('wyrmbrazier', 6, 13),
      O('wyrmbrazier', 12, 13),
      O('dragonhall', 25, 3, 6, 5),
      O('wyrmpine', 4, 5),
      O('wyrmpine', 14, 6),
      O('wyrmround', 17, 15),
      O('wyrmgold', 17, 19),
      O('wyrmgold', 33, 4),
      O('wyrmgold', 1, 10),
      O('wyrmgold', 1, 19),
      O('wyrmfir', 1, 6),
      O('wyrmfir', 0, 14),
      O('wyrmfir', 1, 17),
      O('wyrmfir', 28, 15),
      O('wyrmfir', 33, 16),
      O('stone', 6, 4),
      O('stone', 18, 14),
      O('stone', 12, 18),
      O('stone', 3, 16),
      O('stone', 29, 9),
      O('stone', 26, 14),
      O('stone', 31, 15),
      O('dragono', 21, 4),
      O('dragonb', 32, 5),
      O('cragdragon', 30, 15),
      O('isletdragon', 23, 17, 4, 2),
    ],
    npcs: [T_('wyrm_dragontamer_vex', 23, 6, 'down'), T_('wyrm_acetrainer_saga', 5, 17, 'right')],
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
  M.breakstone = build({
    scale: 1.6,
    id: 'breakstone',
    name: 'Breakstone Quarry',
    w: 34,
    h: 20,
    area: 'breakstone',
    arena: 'stevencave',
    fill: '.',
    paint(r) {
      // the grid, row by row: x rock (faces and walls), = stone stairs, p dirt, g tall grass, Q the ring's paving, f fence, w water, F falls, B posts in the water
      const G = [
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
      G.forEach((row, y) =>
        [...row].forEach((ch, x) => {
          if (ch !== '.') r(ch, x, y);
        }),
      );
      for (const [fx, fy] of [
        [18, 9],
        [22, 10],
        [2, 7],
        [24, 14],
        [32, 15],
        [13, 15],
        [6, 12],
        [21, 3],
      ])
        r(',', fx, fy); // small flowers
    },
    objects: [
      O('dojo', 4, 0, 12, 6),
      O('bagframe', 18, 3, 4, 1),
      O('bagframe3', 19, 9, 3, 1),
      O('brklantern', 14, 10),
      O('brklantern', 20, 10),
      O('brklantern', 14, 14),
      O('brklantern', 20, 14),
      O('wingpost', 1, 6),
      O('wingpost', 2, 5),
      O('wingpost', 3, 6),
      O('wingpost', 7, 11),
      O('wingpost', 8, 11),
      O('wingpost', 9, 11),
      O('cairn', 22, 5),
      O('cairn', 21, 4),
      O('cairn', 23, 15),
      O('cairn', 32, 16),
      O('cairn', 9, 18),
      O('crackrock', 10, 11),
      O('stone', 17, 9),
      O('stone', 0, 12),
      O('stone', 24, 16),
      O('stone', 31, 18),
      O('stone', 10, 18),
      O('monkrock', 23, 12, 2, 1),
      O('monkrock', 31, 3, 2, 1),
      O('monk', 32, 12),
      O('brkmaple', 2, 4),
      O('brkmaple', 20, 2),
      O('brkred', 33, 8),
      O('brkred', 22, 18),
      O('brkmaple', 1, 18),
      O('wyrmfir', 0, 4),
      O('wyrmfir', 3, 1),
      O('traineer', 13, 6),
      O('cairn', 12, 16),
      O('stone', 27, 16),
      O('stone', 30, 12),
      O('stone', 25, 12),
      O('wyrmfir', 23, 9),
      O('wyrmfir', 32, 0),
      O('wyrmfir', 25, 1),
      O('trainee', 19, 4),
      O('stone', 23, 13),
      O('brkfir', 12, 18),
      O('brkfir', 19, 19),
      O('brkboulder', 28, 18),
      O('brkboulder', 25, 17),
      O('wyrmfir', 33, 18),
    ],
    npcs: [T_('break_blackbelt_kano', 16, 12, 'right'), T_('break_battlegirl_rin', 18, 12, 'left')],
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
  M.mirrormere = build({
    scale: 1.6,
    id: 'mirrormere',
    name: 'Mirrormere',
    w: 34,
    h: 20,
    area: 'mirrormere',
    arena: 'belltower',
    fill: '.',
    paint(r) {
      // the grid, row by row: x rock (faces), = stone stairs, g tall grass, w water, B the bridge, Q paving (the walks, the rune circle)
      const G = [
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
      G.forEach((row, y) =>
        [...row].forEach((ch, x) => {
          if (ch !== '.') r(ch, x, y);
        }),
      ); // (T: the east edge's trees, drawn as pieces)
      r('Q', 11, 13, 2, 1);
      r('Q', 10, 14, 8, 2);
      r('Q', 15, 16, 3, 1); // the cream walk from the sage's plinth to the south stairs
      r('Q', 18, 9, 9, 6); // the rune circle (the painter draws its ellipse)
      for (const [fx, fy] of [
        [12, 7],
        [14, 7],
        [19, 13],
        [26, 13],
        [32, 9],
        [32, 14],
        [24, 8],
      ])
        r(',', fx, fy); // small flowers
    },
    objects: [
      O('mmtemple', 8, 4, 8, 3, { dy: 9 }),
      O('mmscope', 10, 7),
      O('mmtreer', 1, 4),
      O('mmtreel', 4, 2),
      O('mmtreel', 17, 3),
      O('mmtreep', 0, 10),
      O('mmtreer', 7, 12),
      O('mmtreel', 0, 18),
      O('mmtreeb', 3, 19),
      O('mmtreer', 30, 3),
      O('mmtreeb', 32, 4),
      O('mmtreeb', 33, 8),
      O('mmtreep', 33, 16),
      O('mmcrystal', 4, 7),
      O('mmcrystal', 6, 5),
      O('mmcrystal', 0, 3),
      O('mmcrystal', 18, 1),
      O('mmcrystal', 19, 8),
      O('mmcrystal', 20, 8),
      O('mmcrystal', 22, 0),
      O('mmcrystal', 27, 9),
      O('mmcrystal', 32, 6),
      O('mmcrystal', 10, 11),
      O('mmcrystal', 13, 11),
      O('mmcrystal', 10, 16),
      O('mmcrystal', 2, 16),
      O('mmcrystal', 32, 17),
      O('mmsage', 11, 12, 2, 1),
      O('mmpot', 10, 12),
      O('mmpot', 13, 12),
      O('mmdesk', 14, 12, 2, 1),
      O('mmdesk', 25, 2, 2, 1),
      O('mmtopiary', 15, 11),
      O('mmlamp', 15, 7),
      O('mmlamp', 6, 12),
      O('mmlamp', 14, 16),
      O('mmlamp', 18, 16),
      O('mmbench', 0, 12, 2, 1),
      O('mmurn', 2, 12),
      O('mmdesk', 3, 12, 2, 1),
      O('mmplanter', 11, 16, 2, 1),
      O('mmplanter', 19, 16, 2, 1),
      O('mmplaque', 21, 16, 2, 1),
      O('mmplanter', 23, 16, 2, 1),
      O('mmobelisk', 22, 7),
      O('mmobelisk', 22, 15),
      O('mmrock', 19, 8),
      O('mmrock', 25, 8),
      O('mmrock', 19, 13),
      O('mmrock', 25, 13),
      ...[
        [28, 6],
        [29, 6],
        [30, 8],
        [28, 8],
        [27, 17],
        [29, 14],
        [30, 18],
        [28, 16],
      ].map(([x, y]) => O('mmlily', x, y, 1, 1, { flat: true })),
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
      ].map(([x, y]) => O('mmstones', x, y, 1, 1, { flat: true })),
    ],
    npcs: [
      T_('mirror_psychic_lumen', 5, 13, 'right'),
      T_('mirror_medium_sorrel', 23, 15, 'left'),
      N_('mirror_stargazer', 9, 7, 'right', 'still', {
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
  M.glimmerglade = build({
    scale: 1.6,
    id: 'glimmerglade',
    name: 'Glimmer Glade',
    w: 34,
    h: 20,
    area: 'glimmerglade',
    biome: 'woods',
    arena: 'ilexshrine',
    fill: '.',
    paint(r) {
      // the grid, row by row: T trees and bushes (drawn as pieces), Q the cobble lanes, g tall grass, w the stream, B the bridge, f fences, , flowers, S signs
      const G = [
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
      G.forEach((row, y) =>
        [...row].forEach((ch, x) => {
          if (ch !== '.') r(ch, x, y);
        }),
      );
    },
    objects: [
      O('glcottage', 5, 5, 6, 3, { dy: 6 }),
      O('glcottagep', 22, 5, 5, 2, {
        dy: 8,
        block: [
          [-1, 0],
          [5, 0],
        ],
      }),
      O('glcottage2', 2, 13, 7, 3, { dy: 8, block: [[1, -2, 5, 2]] }), // (block: the eaves and the lower cottage's roof, open ground you could walk behind: Discord 2026-12-01, "can go through house")
      O('gltrellis', 11, 5),
      O('glarbor', 4, 8),
      O('glfountain', 15, 9, 4, 3, { dy: -2 }),
      O('glcrystal', 13, 4, 1, 1, { dy: 6 }),
      O('glplanter', 15, 5),
      O('glbench', 16, 5, 2, 1),
      O('glplanter', 18, 5),
      O('gllights', 18, 4, 1, 1, { dy: 14 }),
      O('glshroomr', 19, 4, 2, 1, { dy: 8 }),
      O('glshrooml', 20, 5),
      O('gllamp', 21, 4),
      O('glbench', 25, 8, 2, 1),
      O('glshrooml', 3, 9),
      O('toadstool', 3, 10),
      O('glshroomp', 2, 16),
      O('glshroomt', 31, 12, 1, 1, { dy: 4 }),
      O('glcrystal', 10, 10),
      O('crystal', 32, 12),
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
      ].map(([x, y]) => O('glflowers', x, y)),
      // the trees and bushes round the glade (their crowns over the T tiles)
      O('glgreen', 0, 2, 1, 1, { dy: 8 }),
      O('glpink', 2, 5, 1, 1, { dy: 6 }),
      O('gllilac', 17, 2, 1, 1, { dy: 2 }),
      O('glgreen', 7, 3, 1, 1, { dy: 12 }),
      O('gllilac', 11, 3, 1, 1, { dy: 8 }),
      O('glpink', 15, 4, 1, 1, { dy: 10 }),
      O('glgreen', 20, 3, 1, 1, { dy: 14 }),
      O('glpink', 24, 3),
      O('gllilac', 28, 3, 1, 1, { dy: 10 }),
      O('glgreen', 31, 5, 1, 1, { dy: 10 }),
      O('gllilac', 33, 6, 1, 1, { dy: 4 }),
      O('glpink', 1, 9, 1, 1, { dy: 6 }),
      O('glgreen', 0, 13),
      O('glbush', 0, 16),
      O('glbush', 1, 19),
      O('glbush', 5, 19),
      O('glpink', 13, 19, 1, 1, { dy: 40 }),
      O('glbush', 16, 19),
      O('glbush', 29, 19),
      O('glpink', 32, 19, 1, 1, { dy: 22 }),
      O('glpink', 33, 12),
      ...[
        [26, 16],
        [25, 18],
        [27, 18],
        [28, 10],
        [30, 9],
        [27, 11],
      ].map(([x, y], i) => O('mmlily', x, y, 1, 1, { flat: true })),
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
      ].map(([x, y]) => O('glstones', x, y, 1, 1, { flat: true })),
      O('glimmer', 6, 9),
      O('glimmer', 20, 7),
      O('glimmer', 27, 9),
      O('glimmer', 12, 10),
      O('glimmer', 24, 11),
    ],
    npcs: [
      T_('glimmer_fairytale_posy', 19, 6, 'down'),
      T_('glimmer_gentleman_fenwick', 13, 8, 'down'),
      N_('glimmer_flowergirl', 11, 16, 'down', 'turn'),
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
  M.fenmoor = build({
    scale: 1.25,
    id: 'fenmoor',
    name: 'Fenmoor',
    w: 56,
    h: 44,
    biome: 'woods',
    arena: 'ilexshrine',
    fly: { x: 11, y: 18 },
    paint(r, { line, onto }) {
      r('T', 0, 0, 56, 44);
      blob(r, '.', 12, 22, 10, 17, 71, 0.12);
      blob(r, '.', 30, 8, 9, 5, 72, 0.12); // the dry bank, the gym's island
      blob(r, 'w', 36, 27, 18, 14, 73, 0.12);
      blob(r, 'w', 24, 17, 6, 6, 74, 0.15);
      r('w', 22, 36, 30, 4); // the marsh water
      blob(r, '.', 30, 8, 8, 4.5, 75, 0.1);
      blob(r, '.', 46, 14, 3, 2, 76);
      blob(r, '.', 27, 30, 2, 1.4, 77);
      blob(r, '.', 49, 34, 2.5, 1.5, 78); // the island, moss banks
      r('.', 0, 29, 6, 5);
      r('.', 29, 40, 6, 4); // the ways in (west 30-32, south 30-33)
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
      blob(r, ',', 6, 10, 2, 1.2, 79);
      blob(r, ',', 4, 27, 1.6, 1, 80);
      blob(r, ',', 31, 5, 2.4, 1.2, 81);
      r(',', 16, 33, 3, 1);
      r('f', 2, 34, 6, 1);
      r('f', 2, 37, 6, 1);
      r('f', 2, 35, 1, 2);
      r(',', 3, 35, 4, 2); // the lamplighter's garden
      r('T', 0, 26, 1, 4);
      r('T', 0, 33, 1, 3);
      r('T', 29, 41, 1, 3);
      r('T', 34, 41, 1, 3); // (the gates: west 30-32, south 30-33)
      r('S', 15, 30, 0.8, 0.8);
      r('S', 26, 9, 0.8, 0.8);
      r('S', 33, 41, 0.8, 0.8);
      r('R', 18, 12, 0.8, 0.8);
      r('T', 7, 30);
      r('w', 24, 31, 1, 1); // (0.8: the signposts and the rock stay one tile at scale 1.25)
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
      O('center', 3, 12, 6, 5, { door: 3 }),
      O('mart', 4, 19, 4, 4, { door: 1 }),
      O('gym', 26, 1, 9, 7, { door: 4, roof: 'green', style: 'forest' }),
      O('house', 35, 14, 5, 4, { door: 2, roof: 'teal' }),
      O('house', 45, 24, 5, 4, { door: 2, roof: 'orange' }),
      O('house', 21, 24, 5, 4, { door: 2, roof: 'purple' }),
      O('house', 38, 31, 5, 4, { door: 2, roof: 'slate' }),
      O('bighouse', 15, 33, 6, 4, { door: 3, roof: 'green' }),
      O('house', 3, 25, 5, 4, { door: 2, roof: 'red' }),
      O('reeds', 22, 19),
      O('reeds', 27, 27),
      O('reeds', 50, 33),
      O('reeds', 19, 20),
      O('reeds', 46, 13),
      O('reeds', 34, 26),
      O('reeds', 52, 22),
      O('reeds', 26, 36),
      O('boglily', 24, 16, 2, 1, { flat: true }),
      O('boglily', 36, 25, 2, 1, { flat: true }),
      O('boglily', 46, 36, 2, 1, { flat: true }),
      O('boglily', 27, 33, 2, 1, { flat: true }),
      O('boglily', 39, 10, 2, 1, { flat: true }),
      O('boglily', 51, 27, 2, 1, { flat: true }),
      O('lantern', 11, 27),
      O('lantern', 14, 17),
      O('lantern', 17, 21),
      O('lantern', 22, 9),
    ],
    warps: [
      { x: 6, y: 16, to: 'fenmoor_center', tx: 6, ty: 8, face: 'up' },
      { x: 5, y: 22, to: 'fenmoor_mart', tx: 5, ty: 7, face: 'up' },
      { x: 30, y: 7, to: 'fenmoor_gym', tx: 16, ty: 16, face: 'up' },
      { x: 37, y: 17, to: 'fenmoor_house1', tx: 4, ty: 7, face: 'up' },
      { x: 47, y: 27, to: 'fenmoor_house2', tx: 4, ty: 7, face: 'up' },
    ],
    npcs: [
      N_('fenmoor_hiker', 32, 10, 'down'),
      N_('fenmoor_rain_girl', 18, 22, 'down', 'turn'),
      N_('fenmoor_lantern_keeper', 9, 35, 'right'),
      N_('fenmoor_kid', 10, 26, 'down', 'wander'),
      N_('fenmoor_boatman', 30, 26, 'left', 'turn', {
        name: 'Boardwalk Keeper',
        sprite: 'npc_gentleman',
        lines: [
          'I mend these boardwalks plank by plank.',
          'The marsh used to lap right up to them. Now look: the water is lower every week.',
        ],
      }),
      N_('fenmoor_netter', 46, 29, 'up', 'turn', {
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
  M.fenmoor_center = ctr('fenmoor_center', 'fenmoor', 6, 17, 'Fenmoor Pokémon Center', 'fenmoor_nurse');
  M.fenmoor_mart = mrt(
    'fenmoor_mart',
    'fenmoor',
    5,
    23,
    ['pokeball', 'greatball', 'netball', 'potion', 'superpotion', 'antidote', 'parlyzheal', 'awakening', 'burnheal', 'escaperope', 'repel'],
    'Fenmoor Mart',
    'fenmoor_clerk',
  );
  M.fenmoor_house1 = house('fenmoor_house1', 'fenmoor', 37, 18, [N_('fenmoor_namer', 6, 4, 'left')], 'Stilt House', 0, { room: 'stilt' }); // (rooms: replicas of Gemini's, Sondre 2026-11-30)
  M.fenmoor_house2 = house('fenmoor_house2', 'fenmoor', 47, 28, [N_('fenmoor_tutor', 2, 5, 'right')], 'Lantern House', 3, {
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
  M.fenmoor_gym = gym('fenmoor_gym', 'fenmoor', 30, 8, {
    scale: 1.5,
    name: 'Fenmoor Gym',
    w: 33,
    h: 18,
    floor: 'leaf',
    paint: (r, { blob }) => {
      r('W', 0, 0, 33, 18);
      blob('_', 16.5, 16.5, 14.2, 2.5, 201, 0.1);
      r('_', 4, 15, 25, 3);
      r('_', 2, 14, 3, 3); // the bottom path
      blob('x', 16.6, 6.9, 2.2, 1.3, 203, 0.1);
      blob('_', 16.6, 5.0, 2.0, 1.2, 204, 0.1);
      r('=', 15.4, 6, 1, 2.6); // the root nook under the trunk
      blob('x', 15.5, 12.2, 5.2, 2.2, 205, 0.1);
      blob('_', 15.5, 10.4, 4.8, 2.3, 206, 0.1);
      r('_', 10, 9, 3, 2);
      r('=', 16, 12.4, 1, 2.6); // the centre clearing, its stairs down
      blob('x', 24.6, 7.8, 5.2, 1.4, 207, 0.1);
      blob('_', 24.6, 5.8, 5.2, 1.5, 208, 0.1);
      r('_', 19, 4.6, 4, 2.4);
      r('_', 27.6, 4.8, 1.8, 1.2); // the east upper terrace
      r('=', 19.4, 1, 1.4, 3.6);
      r('W', 20.2, 1, 0.6, 1);
      r('=', 28.4, 1, 0.6, 3.8); // the trunk stairs, the ladder up the trunk wall
      r('=', 24.4, 7.4, 1.4, 2.4); // stairs down to the east middle terrace
      blob('x', 27, 11.6, 3.4, 1.3, 209, 0.1);
      blob('_', 27, 10.2, 3.4, 1.2, 210, 0.1);
      r('=', 27, 11.2, 1.4, 3.8); // the east middle terrace, its stairs down
      blob('x', 21.8, 13.2, 1.7, 1.2, 211, 0.1);
      blob('_', 21.6, 11.8, 1.8, 1.1, 212, 0.1);
      r('_', 19.6, 11, 2, 1.4);
      r('x', 23.2, 9.8, 0.8, 3.4); // the east nook off the clearing, a root between
      blob('x', 8.5, 7.0, 4.6, 1.5, 213, 0.1);
      blob('_', 8.5, 5.0, 4.6, 1.5, 214, 0.1);
      r('=', 10.8, 6.8, 0.8, 2.4);
      r('=', 5, 6.8, 1, 2.4); // the top-left terrace, its ladder and stairs
      blob('x', 5.2, 11.8, 3.0, 1.3, 215, 0.1);
      blob('_', 5.2, 10.2, 3.0, 1.2, 216, 0.1);
      r('=', 2.8, 11.2, 0.8, 3); // the west terrace, its ladder down
      r('D', 16, 17, 1, 1);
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
      T_('fenmoor_gym_wes', 29.6, 9.8, 'left'),
      guide('fenmoor_gym_guide', 13, 16, [
        "Hey, challenger! Bram's up in the canopy, in his nest at the top of the tree.",
        'Green vines hold. Brown vines snap, and down you go! Ring a bell flower and the vines it names swap colours. Bug types hate fire and flying!',
      ]),
    ],
    objects: [
      O('fenladder', 28.4, 1, 0.6, 3.8, { grow: true, flat: true }),
      O('fenladder', 10.8, 6.8, 0.8, 2.4, { grow: true, flat: true }),
      O('fenladder', 2.8, 11.2, 0.8, 3, { grow: true, flat: true }),
    ],
  });
  // the canopy: Bram's leaf nest at the top middle on the great trunk; the centre stump (two lobes, a step between) below it;
  // the west stumps (top, middle, bottom: stairs and a ladder down the trunks), the east stumps (top, middle, bottom: stairs),
  // the bottom-middle stump where the trunk stairs come up, a plank bridge to the west. Vines: a (bottom to centre), b (centre to
  // the nest), c (top-west to centre), d (middle-west to centre), e (bottom to bottom-east), f (the nest to top-east), g (centre
  // to top-east), h (centre to middle-east). Bells: on the top-west, middle-west, centre, top-east and middle-east stumps.
  M.fenmoor_gym_canopy = build({
    scale: 1.5,
    id: 'fenmoor_gym_canopy',
    name: 'Fenmoor Gym Canopy',
    w: 33,
    h: 18,
    indoor: true,
    fill: 'V',
    floor: 'leaf',
    paint(r, { blob }) {
      r('x', 13.6, 2, 6.6, 6); // the great trunk under the nest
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
      r('x', 17.2, 7.4, 0.8, 3.6);
      r('=', 17.2, 8.6, 0.8, 0.8); // the step between the lobes
      blob('x', 4.8, 12.1, 3.0, 1.5, 311, 0.1);
      blob('_', 4.8, 10.4, 3.0, 1.5, 312, 0.1); // LM
      blob('x', 28.4, 12.5, 2.5, 1.4, 313, 0.1);
      blob('_', 28.4, 11.0, 2.5, 1.3, 314, 0.1); // RM
      r('B', 8.6, 15.6, 4, 2); // the plank bridge
      blob('_', 16.2, 16.8, 4.2, 1.9, 315, 0.08);
      blob('_', 5.8, 16.4, 3.3, 1.9, 316, 0.1);
      blob('_', 27.8, 16.5, 3.6, 1.9, 317, 0.1); // B, BL, BR
      r('=', 6, 6.6, 1, 2.8);
      r('=', 4.4, 11.7, 0.8, 3.2);
      r('=', 27, 12, 1.4, 2.8);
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
    npcs: [T_('fenmoor_gym_lark', 3.2, 11.2, 'right'), T_('leader_bram', 16.5, 0.8, 'down')],
  });

  // ================================================================ Route 4 "Rainmere Marsh": boardwalks, reeds, pools, the weather tower
  M.route4 = build({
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
    paint(r) {
      rag(r, 'T', 'w', 0, 60, 0, 3, 3, 71);
      rag(r, 'T', 'e', 0, 60, 39, 3, 3, 72);
      rag(r, 'T', 'n', 0, 40, 0, 2, 2, 73);
      rag(r, 'T', 's', 0, 40, 59, 2, 2, 74);
      // muddy islands in the shallow marsh water
      blob(r, '.', 19, 4, 7, 4, 75);
      blob(r, '.', 13, 13, 6, 4, 76);
      blob(r, '.', 27, 10, 5, 3, 77);
      blob(r, '.', 22, 24, 8, 6, 78);
      blob(r, '.', 12, 33, 5, 3, 79);
      blob(r, '.', 31, 37, 2, 1, 80, 0.1);
      blob(r, '.', 18, 42, 6, 4, 81);
      blob(r, '.', 28, 47, 5, 3, 82);
      blob(r, '.', 12, 51, 5, 3, 83);
      blob(r, '.', 18, 56, 7, 3, 84);
      blob(r, '.', 32, 20, 3, 2, 85);
      blob(r, '.', 30, 54, 3, 2, 86);
      // the dry path along the west bank (cracked rocks block it: Smash Glove)
      trail(
        r,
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
      r('R', 6, 22, 2, 1);
      r('R', 7, 42, 2, 1);
      // tall grass on the islands
      blob(r, 'g', 22, 4, 2, 1, 87);
      blob(r, 'g', 13, 13, 3, 2, 88);
      blob(r, 'g', 28, 9, 2, 1, 89);
      blob(r, 'g', 26, 20, 2, 1, 90);
      blob(r, 'g', 16, 26, 2, 2, 91);
      blob(r, 'g', 11, 33, 3, 1, 92);
      blob(r, 'g', 21, 43, 3, 2, 93);
      blob(r, 'g', 29, 47, 2, 1, 94);
      blob(r, 'g', 10, 51, 2, 2, 95);
      blob(r, 'g', 32, 20, 2, 1, 96);
      // the boardwalk south (north gate columns 18-21, south gate columns 16-19)
      trail(
        r,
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
      blob(r, '.', 24, 27, 5, 3, 97, 0.15);
      r('.', 21, 29, 7, 3);
      r('p', 18, 0, 4, 2);
      r('p', 16, 57, 4, 3);
      r('p', 21, 29, 4, 2); // (the spur to the tower door)
      r(',', 26, 26, 2, 1);
      r(',', 21, 55, 2, 1);
      r('S', 21, 3, 0.8, 0.8); // (0.8: the signpost stays one tile at scale 1.25)
      r('T', 0, 0, 18, 1);
      r('T', 22, 0, 18, 1);
      r('T', 0, 59, 16, 1);
      r('T', 20, 59, 20, 1); // (only the two gates go on) r('S', 15, 56); r('S', 21, 27);
    },
    objects: [
      O('house', 22, 23, 5, 6, { door: 2, roof: 'slate', brick: true }), // the weather tower (door 24,28; Gemini's c0_r1 / c1_r1 draw it as this slate cottage, a red-brick chimney: brick)
      O('reeds', 13, 9),
      O('reeds', 8, 13),
      O('reeds', 24, 13),
      O('reeds', 30, 12),
      O('reeds', 15, 21),
      O('reeds', 28, 28),
      O('reeds', 8, 32),
      O('reeds', 14, 35),
      O('reeds', 13, 41),
      O('reeds', 23, 40),
      O('reeds', 24, 48),
      O('reeds', 32, 48),
      O('reeds', 7, 31),
      O('reeds', 6, 31),
      O('reeds', 15, 52),
      O('reeds', 25, 57),
      O('reeds', 12, 4),
      O('reeds', 34, 21),
      O('boglily', 9, 8, 2, 1, { flat: true }),
      O('boglily', 31, 15, 2, 1, { flat: true }),
      O('boglily', 9, 25, 2, 1, { flat: true }),
      O('boglily', 27, 36, 2, 1, { flat: true }),
      O('boglily', 33, 31, 2, 1, { flat: true }),
      O('boglily', 22, 50, 2, 1, { flat: true }),
      O('boglily', 31, 42, 2, 1, { flat: true }),
      O('boglily', 9, 39, 2, 1, { flat: true }),
      O('boglily', 25, 15, 2, 1, { flat: true }),
    ],
    npcs: [
      T_('route4_fisherman_gil', 21, 18, 'left'),
      T_('route4_parasol_ines', 13, 16, 'right'),
      T_('route4_guitarist_rex', 21, 40, 'left'),
      T_('route4_breeder_fern', 13, 34, 'right'),
      T_('route4_schoolkid_ada', 16, 52, 'right'),
      T_('calm_grunt_m1', 23, 31, 'up'),
      T_('calm_grunt_m2', 26, 30, 'left'),
      // set free when Sable is beaten (the crates in the weather tower): playing by the tower door
      N_('route4_free_tympole', 22, 29, 'down', 'wander', {
        monKey: 'tympole',
        showBeaten: 'calm_dree_1',
        name: 'Tympole',
        lines: ['Tympole: Bloop!', 'It hums a happy little tune in a puddle.'],
      }),
      N_('route4_free_lotad', 27, 29, 'down', 'wander', {
        monKey: 'lotad',
        showBeaten: 'calm_dree_1',
        name: 'Lotad',
        lines: ['Lotad: Lo-lo!', 'Its leaf is standing up straight again.'],
      }),
      N_('route4_free_croagunk', 21, 30, 'down', 'wander', {
        monKey: 'croagunk',
        showBeaten: 'calm_dree_1',
        name: 'Croagunk',
        lines: ['Croagunk: Croak!', 'It puffs its cheeks at you. That might be a thank-you.'],
      }),
      // the marsh's people (GYM3_RELEASE.md: Route 4 had none); their lines follow the silence and Sable
      N_('route4_marsh_painter', 17, 15, 'right'),
      N_('route4_frog_kid', 15, 40, 'down', 'wander'),
      N_('route4_ferryman', 19, 53, 'up'),
    ],
    items: [
      { id: 'superpotion', x: 31, y: 37, item: 'superpotion' },
      { id: 'bigpearl', x: 5, y: 30, item: 'bigpearl', hidden: true },
    ],
    signs: [
      { x: 21, y: 3, text: ['ROUTE 4 "RAINMERE MARSH"', 'North: Fenmoor.  South: Route 5.'] },
      { x: 15, y: 56, text: ['ROUTE 4 "RAINMERE MARSH"', 'It has rained here every day for a hundred years.'] },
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
  M.route4_tower = build({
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
    paint(r) {
      r('W', 0, 0, 11, 2);
      r('D', 5, 8, 1, 1);
    },
    objects: [
      O('machine', 1, 2, 2, 1),
      O('machine', 8, 2, 2, 1),
      O('pc', 5, 1),
      O('shelfl', 0, 7, 2, 1),
      O('mat', 4, 8, 3, 1, { flat: true }),
      O('crate', 1, 4, 1, 1, { sortUp: 6 }),
      O('crate', 3, 5, 1, 1, { sortUp: 6 }),
      O('crateb', 7, 5, 1, 1, { sortUp: 6 }),
    ], // (crates: the marsh Pokémon are drawn in them while caged; sortUp: behind them)
    npcs: [
      T_('calm_dree_1', 5, 3, 'down'),
      N_('route4_scientist', 9, 5, 'left'),
      // the marsh's Pokémon in Team Harness's crates (REGION step 6) until Sable is beaten; then they are outside, home again
      N_('route4_crate_tympole', 1, 4, 'down', 'still', {
        monKey: 'tympole',
        caged: true,
        hideWhenBeaten: 'calm_dree_1',
        name: 'Tympole',
        lines: ['A Tympole is shut in a crate. It blinks at you through the bars.', 'A label reads: "STOCK: MARSH. DO NOT FEED."'],
      }),
      N_('route4_crate_lotad', 3, 5, 'down', 'still', {
        monKey: 'lotad',
        caged: true,
        hideWhenBeaten: 'calm_dree_1',
        name: 'Lotad',
        lines: ['A Lotad sits in a crate. Its leaf is drooping.'],
      }),
      N_('route4_crate_croagunk', 7, 5, 'down', 'still', {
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
  M.route5 = build({
    scale: 1.25,
    id: 'route5',
    name: 'Route 5',
    w: 60,
    h: 30,
    area: 'route5',
    biome: 'beach',
    arena: 'shamouti',
    paint(r) {
      rag(r, 'T', 'n', 0, 60, 0, 2, 3, 101);
      rag(r, 'T', 'w', 0, 22, 0, 2, 2, 102);
      rag(r, 's', 'n', 0, 60, 13, 3, 3, 103);
      r('s', 0, 16, 60, 8); // the beach
      rag(r, 'w', 's', 0, 60, 29, 7, 3, 104);
      rag(r, 'q', 's', 0, 60, 29, 3, 2, 105); // the sea
      blob(r, 'w', 13, 23, 6, 3, 106);
      blob(r, 'w', 47, 23, 4, 2, 107); // two bays
      r('T', 24, 3, 4, 2);
      r('T', 22, 2, 2, 2);
      r('T', 50, 2, 5, 3);
      r('T', 51, 5, 3, 1);
      r('R', 28, 4, 0.8, 0.8);
      r('R', 49, 5, 0.8, 0.8);
      r('R', 2, 21, 0.8, 0.8); // tree clumps, rocks
      // rock pools on the sand
      r('w', 32, 18, 2, 2);
      r('w', 33, 17, 1, 1);
      r('R', 31, 18, 0.8, 0.8);
      r('R', 34, 16, 0.8, 0.8);
      r('R', 34, 19, 0.8, 0.8);
      r('R', 32, 20, 0.8, 0.8);
      // beach grass
      blob(r, 'g', 18, 18, 4, 2, 110);
      blob(r, 'g', 37, 9, 4, 3, 111);
      blob(r, 'g', 51, 18, 4, 2, 112);
      blob(r, 'g', 19, 7, 3, 3, 113);
      blob(r, 'g', 4, 12, 2, 2, 114);
      // the path: down from Route 4 (columns 6-9), then east along the shore
      trail(
        r,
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
      r('p', 6, 0, 4, 2);
      r('B', 41, 20, 1.6, 8); // the little pier, planks from the sand (it used to start in the water, cut off from the beach) out to its pilings (Gemini replica)
      rag(r, 'T', 'e', 0, 11, 59, 2, 2, 115);
      rag(r, 'x', 'e', 14, 30, 59, 3, 3, 116); // (the east edge: only the road goes on)
      r('S', 10, 4, 0.8, 0.8);
      r('S', 56, 9, 0.8, 0.8); // (0.8: rocks and signposts stay one tile at scale 1.25)
    },
    objects: [
      O('palm', 3, 17),
      O('palm', 9, 15),
      O('palm', 23, 16),
      O('palm', 28, 19),
      O('palm', 39, 17),
      O('palm', 45, 16),
      O('palm', 55, 17),
      O('palm', 14, 15),
      O('palm', 58, 15),
      O('reeds', 12, 8),
      O('reeds', 30, 7),
    ],
    npcs: [
      T_('route5_beauty_coral', 18, 15, 'up'),
      T_('route5_jogger_tad', 27, 8, 'down'),
      T_('route5_twins_lu_li', 36, 16, 'up'),
      T_('route5_parasol_odette', 47, 15, 'up'),
      T_('route5_policeman_hobb', 53, 8, 'down'),
      N_('route5_beachcomber', 8, 18, 'down', 'turn'),
      N_('route5_pier_fisher', 41, 27, 'down'),
      N_('route5_cyclist', 47, 9, 'down', 'turn'),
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
  M.saltreach = build({
    scale: 1.25,
    id: 'saltreach',
    name: 'Saltreach City',
    w: 66,
    h: 52,
    biome: 'beach',
    arena: 'aetherdeck',
    fly: { x: 12, y: 23 },
    paint(r, { line }) {
      r('T', 0, 0, 66, 52);
      blob(r, '.', 32, 22, 30, 15, 141, 0.1);
      r('.', 2, 4, 60, 30);
      r('s', 0, 33, 66, 4);
      rag(r, 's', 'n', 0, 66, 31, 1, 2, 142); // the beach along the harbour
      r('w', 0, 37, 66, 15);
      rag(r, 'w', 'n', 0, 66, 36, 1, 2, 143);
      r('q', 0, 45, 66, 7);
      rag(r, 'q', 'n', 0, 66, 43, 1, 3, 144);
      // the hill quarter: a raised terrace (cliff face along row 12), stairs up from the square
      r('x', 2, 2, 62, 2);
      rag(r, 'x', 'n', 2, 64, 12, 1, 1, 145);
      r('x', 2, 12, 15, 1);
      r('x', 20, 12, 30, 1);
      r('x', 53, 12, 4, 1);
      r('=', 17, 12, 3, 1);
      r('=', 50, 12, 3, 1);
      // the east cliffs and the road up to Route 7
      r('x', 58, 4, 8, 6);
      r('x', 60, 13, 6, 18);
      r('x', 58, 14, 2, 4);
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
      r('Q', 0, 20, 50, 3);
      blob(r, 'Q', 22, 18, 7, 4, 146, 0.08);
      r('Q', 32, 22, 3, 12);
      r('Q', 8, 22, 2, 11);
      r('p', 2, 33, 58, 2);
      r('p', 6, 6, 52, 2);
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
      r('p', 12, 35, 1.6, 9);
      r('p', 26, 35, 1.6, 7);
      r('B', 44, 35, 3, 5);
      r('B', 40, 40, 11, 3); /* (the gym pier: a wide deck) */ /* (1.6: the two piers stay 2 planks wide at scale 1.25) */
      // the rocky point with the lighthouse
      blob(r, 'x', 59, 36, 4.5, 2.6, 147, 0.2);
      blob(r, 's', 54, 34, 4, 2, 148);
      r('.', 56, 33, 3, 2);
      r('x', 65, 31, 1, 5); // (rocks close the beach at the east edge: walking off it went round the Road Guards onto Route 7's road)
      // greens, flowers, hedges, trees
      r('T', 4, 4, 2, 2);
      r('T', 30, 4, 2, 2);
      r('T', 56, 8, 2, 2);
      r('T', 2, 26, 2, 3);
      r('T', 42, 26, 2, 2);
      blob(r, ',', 14, 9, 2, 1, 149);
      blob(r, ',', 37, 9, 2, 1.2, 150);
      blob(r, ',', 3, 17, 1.6, 1, 151);
      blob(r, ',', 52, 27, 2, 1, 152);
      r('b', 26, 25, 4, 1);
      r('b', 36, 15, 4, 1);
      r('T', 0, 17, 1, 3);
      r('T', 0, 23, 1, 3); // (the west gate: rows 20-22)
      r('S', 3, 19, 0.8, 0.8);
      r('S', 31, 31, 0.8, 0.8);
      r('S', 21, 25, 0.8, 0.8);
      r('S', 56, 16, 0.8, 0.8);
      r('S', 17, 14, 0.8, 0.8); // (0.8: the signposts stay one tile at scale 1.25)
    },
    objects: [
      O('center', 4, 14, 6, 5, { door: 3 }),
      O('mart', 12, 15, 4, 4, { door: 1 }),
      O('house', 22, 7, 5, 4, { door: 2, roof: 'blue' }),
      O('house', 8, 7, 5, 4, { door: 2, roof: 'teal' }),
      O('bighouse', 34, 7, 6, 4, { door: 3, roof: 'blue' }),
      O('house', 44, 7, 5, 4, { door: 2, roof: 'red' }),
      O('house', 13, 26, 5, 4, { door: 2, roof: 'blue' }),
      O('bighouse', 20, 26, 6, 4, { door: 3, roof: 'teal' }), // the Old Sailor's house, the bike shop
      O('house', 36, 15, 5, 4, { door: 2, roof: 'slate' }),
      O('gym', 36, 24, 9, 7, { door: 4, roof: 'teal', style: 'water' }),
      O('house', 48, 24, 5, 4, { door: 2, roof: 'blue' }),
      O('lighthouse', 58, 35, 2, 2),
      O('fountain', 20, 17, 6, 2),
      O('stall', 2, 31, 2, 1),
      O('stall', 16, 31, 2, 1),
      O('stall', 29, 31, 2, 1),
      O('stallflowers', 25, 21, 2, 1),
      O('palm', 2, 30),
      O('palm', 21, 31),
      O('palm', 47, 32),
      O('palm', 54, 31),
      O('palm', 30, 13),
      O('palm', 6, 30),
      O('palm', 42, 14),
      O('lantern', 11, 23),
      O('lantern', 31, 23),
      O('lantern', 45, 19),
      O('lantern', 30, 32),
      O('lantern', 18, 16),
      O('lantern', 27, 16),
      O('flag', 46, 39),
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
      T_('rival_3', 30, 21, 'left', { hideBeaten: true }),
      // the road to Route 7 stays shut until the Tide Badge (GYM3_RELEASE.md: the story's order)
      N_('saltreach_gate_crew', 63, 10, 'left', 'still', { hideWhenBeaten: 'leader_maris' }),
      N_('saltreach_gate_keeper', 63, 11, 'left', 'still', { hideWhenBeaten: 'leader_maris' }),
      N_('saltreach_gate_crew', 63, 12, 'left', 'still', { hideWhenBeaten: 'leader_maris' }),
      N_('saltreach_harbormaster', 27, 34, 'down'),
      N_('saltreach_lighthouse', 55, 35, 'right', 'turn'),
      N_('saltreach_fisher', 13, 43, 'down', 'turn'),
      N_('saltreach_sailor_kid', 26, 23, 'down', 'wander'),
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
  if (M.saltreach.scaledBy) {
    const [gx, gy] = M.saltreach.pt(63, 10); // (scale 1.25 widens the cliff road to four rows: a fourth Road Guard on its top row, so the gate still shuts all of it)
    M.saltreach.npcs.push(N_('saltreach_gate_crew', gx, gy - 1, 'left', 'still', { hideWhenBeaten: 'leader_maris' }));
  }
  M.saltreach_center = ctr('saltreach_center', 'saltreach', 7, 19, 'Saltreach Pokémon Center', 'saltreach_nurse');
  M.saltreach_mart = mrt(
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
  M.saltreach_house1 = house('saltreach_house1', 'saltreach', 15, 30, [N_('saltreach_tutor', 6, 4, 'left')], "Old Sailor's House", 2, {
    room: 'sailor',
    more: [O('rope', 7, 3, 1, 1, { flat: true }), O('nets', 6, 7, 3, 2)],
  }); // (a replica of Gemini's room, Sondre 2026-11-30: a net, a barrel and rope in the corner)
  M.saltreach_house2 = house(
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
  M.saltreach_bikeshop = build({
    id: 'saltreach_bikeshop',
    name: 'Wave Wheels',
    w: 11,
    h: 9,
    indoor: true,
    fill: '_',
    room: 'bike',
    gapX: 64, // (a replica of Gemini's room, Sondre 2026-11-30)
    paint(r) {
      r('W', 0, 0, 11, 2);
      r('D', 4, 8, 1, 1);
    },
    objects: [
      O('counter', 3, 3, 4, 1),
      O('shelfl', 8, 2, 3, 1),
      O('shelf', 0, 2, 2, 1),
      O('machine', 8, 5, 2, 1),
      O('plant', 0, 7),
      /* (2026-12-06: the counter at the player's size, wheels and bells in the cases, roomart.js) */ O('mat', 3, 8, 3, 1, { flat: true }),
      O('bikel', 0, 5),
      O('biker', 10, 7),
    ],
    npcs: [N_('saltreach_bikeshop', 5, 2, 'down')], // (x 5: at x 2 the parts box on the counter covered him, blind judge 2026-12-06)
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
  M.saltreach_gym = gym('saltreach_gym', 'saltreach', 40, 31, {
    scale: 1.5,
    name: 'Saltreach Gym',
    w: 33,
    h: 18,
    floor: 'water',
    paint: (r, { blob }) => {
      r('W', 0, 0, 33, 18);
      r('_', 1.3, 14.7, 30.7, 2.6);
      r('W', 1.3, 16.7, 0.7, 0.6);
      r('W', 31.3, 16.7, 0.7, 0.6); // the south hall, its corners cut
      r('_', 1.3, 4.7, 1.4, 10);
      r('_', 1.3, 4.7, 4.7, 1.3);
      r('x', 6, 5.3, 0.7, 0.7); // the west room's left walk and north strip, the sluice's foot
      r('V', 2.7, 6, 7.3, 8.7);
      r('x', 2.7, 6, 7.3, 1.3); // the blue basin, its north face
      blob('x', 6.33, 9.7, 2.9, 2.4, 401, 0.02);
      blob('V', 6.33, 9.7, 2.1, 1.7, 402, 0.02); // the round well (map.well below: its true shape)
      r('&', 6, 8.7, 0.7, 5.3);
      r('&', 6.7, 13.3, 3.3, 0.7);
      r('=', 6, 14, 0.7, 0.7); // its walkway into the well, the branch to the west column, the stairs
      r('_', 6.7, 4.7, 3.3, 1.3);
      r('_', 10, 4.7, 2, 9.3);
      r('x', 10, 14, 2, 0.7); // the west column (its top strip), its foot
      r('=', 12, 4.7, 1.3, 1.3);
      r('x', 12, 6, 1.3, 0.7);
      r('_', 13.3, 4.7, 6.7, 2);
      r('W', 20, 4.7, 0.7, 3); // the stairs up to the dais, the dais, the pipe stack
      r('V', 12, 6.7, 8.7, 8);
      r('x', 12, 6.7, 8.7, 1.3); // the green basin, the dais face
      r('=', 14.7, 6.7, 0.7, 1.3);
      r('&', 14.7, 8, 0.7, 5.3);
      r('&', 12, 12.7, 7, 0.6);
      r('=', 18.7, 10, 0.6, 2.7); // stairs down the dais face, the L walkway, the wooden steps
      r('_', 17.3, 8, 3.4, 2); // the east ledge
      r('_', 20.7, 4.7, 2, 9.3);
      r('x', 20.7, 14, 2, 0.7);
      r('=', 21.3, 5.3, 1.4, 2.7);
      r('W', 22.7, 4.7, 0.6, 1.3); // the east column, its foot, its long flight
      r('V', 22.7, 6, 8, 8.7);
      r('x', 22.7, 6, 8, 1.3);
      r('_', 23.3, 4.7, 7.4, 1.3); // the red basin, its north face, its north rim
      r('=', 28, 6, 0.7, 1.3);
      r('&', 28, 7.3, 0.7, 1.4);
      r('&', 23.3, 8.7, 7.4, 0.6);
      r('=', 22.7, 8.7, 0.6, 0.6); // the stairs down from the north rim, the walkway, the stairs from the east column
      r('_', 30.7, 7.3, 1.3, 6);
      r('x', 30.7, 13.3, 1.3, 1.4);
      r('_', 32, 6.7, 0.7, 2); // the east walk, its foot, Maris's doorway
      r('D', 16, 17, 1, 1);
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
    people: [
      T_('saltreach_gym_nell', 2, 9.3, 'right'),
      T_('saltreach_gym_abe', 10.7, 8, 'left'),
      T_('saltreach_gym_doug', 21.3, 10.7, 'down'),
      T_('leader_maris', 32, 7.3, 'left'),
      guide('saltreach_gym_guide', 12.7, 16, [
        'Yo, challenger! Maris waits in the far east doorway, past the red basin.',
        'Low water: walk the walkways, in and out by the stairs. High water: hop the floating crates! The wheels set the water. Grass and Electric moves make a big splash here!',
      ]),
    ],
  });

  // ================================================================ Route 6 "Brine Channel": open sea, islets, four dark patches over the reef
  const DIVE = [
    [20, 18],
    [35, 27],
    [46, 10],
    [10, 33],
  ]; // dark round patches (4x4 less the corners); the reef below has a light sand patch on the same tiles
  const patch = (r, ch, x, y) => {
    r(ch, x, y - 1, 2, 1);
    r(ch, x - 1, y, 4, 2);
    r(ch, x, y + 2, 2, 1);
  };
  M.route6 = build({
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
    paint(r) {
      rag(r, 'w', 'n', 0, 60, 0, 3, 3, 131); // shallows below Saltreach
      blob(r, 'w', 57, 27.6, 2.6, 1.6, 144); // (Gemini replica: the pool at the foot of the big east cliff, shallow and bright)
      r('x', 0, 0, 2, 8);
      r('x', 2, 0, 1, 4);
      r('x', 55, 0, 5, 2);
      r('x', 57, 2, 3, 2);
      r('x', 3, 0, 4, 1);
      r('x', 58, 20, 2, 7);
      r('x', 57, 22, 1, 3); // rocky coast at the corners
      // islets with shallows round them
      blob(r, 'w', 14, 10, 5, 3, 132);
      blob(r, 's', 14, 10, 3, 2, 133);
      blob(r, 'w', 41, 20, 6, 4, 134);
      blob(r, 's', 41, 20, 4, 3, 135);
      blob(r, '.', 42, 20, 2, 1, 136);
      blob(r, 'w', 25, 31, 4, 3, 137);
      blob(r, 's', 25, 31, 2, 2, 138);
      blob(r, 'w', 51, 34, 5, 3, 139);
      blob(r, 's', 51, 34, 3, 2, 140);
      blob(r, 'w', 32, 7, 3, 2, 141);
      r('x', 31, 7, 3, 1);
      r('x', 32, 6, 2, 1);
      r('x', 33, 8, 1, 1);
      blob(r, 'w', 7, 24, 3, 2, 142);
      r('x', 6, 24, 3, 1);
      r('x', 7, 23, 1, 1);
      r('x', 7, 25, 2, 1);
      blob(r, 'w', 54, 12, 3, 2, 143);
      r('x', 53, 12, 3, 1);
      r('x', 54, 11, 2, 1);
      for (const [x, y] of DIVE) patch(r, 'h', x, y);
      r('q', 0, 10, 1, 30); // (the west edge: open sea to Pearlcove)
      r('F', 57, 24, 1, 3); // (Gemini replica: a small waterfall down the big east cliff's south-west face into its pool)
    },
    objects: [O('palm', 13, 9), O('palm', 43, 19), O('palm', 50, 33), O('reeds', 26, 30)],
    npcs: [
      T_('route6_swimmer_kai', 18, 5, 'down'),
      T_('route6_swimmer_rena', 29, 15, 'left'),
      T_('route6_swimmer_finn', 44, 30, 'up'),
      T_('route6_sailor_brigg', 15, 11, 'down'),
      T_('route6_beauty_opal', 40, 21, 'left'),
    ],
    items: [
      { id: 'bigpearl', x: 25, y: 31, item: 'bigpearl' },
      { id: 'diveball', x: 22, y: 19, item: 'diveball' },
    ],
    north: { to: 'saltreach', dx: 3 },
    west: { to: 'pearlcove', dy: -2 },
  });

  // ================================================================ Sunken Reef: the seabed under Route 6 (same size: dive spots map 1:1)
  M.sunkenreef = build({
    id: 'sunkenreef',
    name: 'Sunken Reef',
    w: 60,
    h: 40,
    area: 'sunkenreef',
    biome: 'underwater',
    arena: 'sootorim',
    fill: 'o',
    paint(r) {
      rag(r, 'O', 'n', 0, 60, 0, 2, 3, 151);
      rag(r, 'O', 's', 0, 60, 39, 2, 3, 152);
      rag(r, 'O', 'w', 0, 40, 0, 2, 3, 153);
      rag(r, 'O', 'e', 0, 40, 59, 2, 3, 154);
      // coral ridges that make channels
      blob(r, 'O', 14, 12, 4, 2, 155);
      blob(r, 'O', 30, 9, 3, 3, 156);
      blob(r, 'O', 40, 24, 3, 2, 157);
      blob(r, 'O', 22, 30, 2, 3, 158);
      blob(r, 'O', 52, 20, 2, 4, 159);
      blob(r, 'O', 6, 22, 2, 2, 160);
      r('O', 26, 22, 1, 4);
      r('O', 44, 5, 5, 1);
      // kelp beds
      blob(r, 'K', 9, 7, 4, 3, 161);
      blob(r, 'K', 27, 14, 3, 2, 162);
      blob(r, 'K', 15, 26, 4, 3, 163);
      blob(r, 'K', 38, 33, 5, 2, 164);
      blob(r, 'K', 50, 13, 3, 3, 165);
      blob(r, 'K', 33, 19, 2, 2, 166);
      for (const [x, y] of DIVE) {
        r('o', x - 2, y - 2, 6, 6);
        patch(r, 's', x, y);
      } // the light patches under the dark water
      r('o', 46, 27, 12, 9);
      r('x', 49, 29, 7, 3);
      r('x', 50, 28, 5, 1);
      r('D', 52, 31, 1, 1); // the Tide Shrine: a stone hall in the far corner
    },
    objects: [
      O('wreck', 26, 17, 4, 1),
      O('cavemouth', 52, 31),
      O('pillar', 48, 31),
      O('pillar', 56, 31),
      O('pillar', 47, 34),
      O('pillar', 57, 34),
    ], // the wreck of the Marigold; the Tide Shrine
    npcs: [T_('sunkenreef_diver_mo', 12, 18, 'right'), T_('sunkenreef_diver_suki', 43, 15, 'down')],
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
      ...DIVE.map(([x, y]) => ({ x, y, to: 'route6', tx: x - 2, ty: y, face: 'left' })),
      { x: 27, y: 18, to: 'sunkenreef_wreck', tx: 6, ty: 7, face: 'up' },
      { x: 52, y: 31, to: 'sunkenreef_shrine', tx: 4, ty: 7, face: 'up' },
    ],
  });
  M.sunkenreef_wreck = build({
    id: 'sunkenreef_wreck',
    name: 'The Marigold',
    w: 13,
    h: 9,
    indoor: true,
    fill: '_',
    floor: 'stone',
    biome: 'underwater',
    paint(r) {
      r('W', 0, 0, 13, 2);
      r('W', 6, 2, 1, 4);
      r('D', 6, 8, 1, 1);
    },
    objects: [
      O('shelf', 0, 1, 2, 2),
      O('table', 2, 5, 2, 1),
      O('shelfl', 9, 2, 2, 1),
      O('bed', 11, 4, 1, 2),
      O('mat', 5, 8, 3, 1, { flat: true }),
    ],
    npcs: [T_('sunkenreef_hunter_gus', 9, 5, 'left')],
    items: [{ id: 'bigpearl', x: 1, y: 3, item: 'bigpearl' }],
    signs: [{ x: 2, y: 5, text: ['A table set for dinner, a hundred years ago. Spoons everywhere.'] }],
    warps: [{ x: 6, y: 8, to: 'sunkenreef', tx: 27, ty: 19, face: 'down' }],
  });
  M.sunkenreef_shrine = build({
    id: 'sunkenreef_shrine',
    name: 'Tide Shrine',
    w: 9,
    h: 9,
    indoor: true,
    fill: '_',
    floor: 'water',
    biome: 'underwater',
    paint(r) {
      r('W', 0, 0, 9, 2);
      r('D', 4, 8, 1, 1);
    },
    objects: [O('statue', 2, 2), O('statue', 6, 2), O('rugc', 2, 4, 5, 3, { flat: true }), O('mat', 3, 8, 3, 1, { flat: true })],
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
  M.pearlcove = build({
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
    paint(r, { line }) {
      blob(r, 'w', 22, 21, 22, 18, 171, 0.1);
      blob(r, 's', 22, 21, 19, 16, 172, 0.12);
      blob(r, '.', 19, 18, 13, 9, 173, 0.15);
      blob(r, 'x', 16, 6, 6, 3, 179, 0.25);
      blob(r, '.', 16, 9, 6, 2, 180, 0.2); // the rocky headland (north)
      blob(r, 'w', 33, 28, 7, 5, 174, 0.15); // the lagoon (the stilt huts stand in it)
      blob(r, 'w', 8, 33, 5, 3, 181, 0.2); // the shallows where the wreck lies
      blob(r, 'g', 6, 23, 2.5, 3, 175);
      blob(r, 'g', 26, 9, 3, 1.4, 176);
      blob(r, 'g', 18, 31, 3, 1.4, 177);
      blob(r, 'g', 36, 14, 2.5, 2, 178);
      r('p', 8, 20, 30, 2);
      r('p', 18, 22, 2, 9);
      r('p', 12, 17, 1, 3);
      r('p', 19, 17, 1, 3);
      r('p', 26, 22, 2, 5);
      r('p', 26, 27, 4, 1);
      r('p', 37, 18, 11, 2); // the divers' jetty out east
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
      blob(r, 'Q', 19, 21, 6, 3, 182, 0.08); // the square, paved with crushed shell (over the lanes)
      blob(r, ',', 6, 15, 2, 1.2, 183);
      blob(r, ',', 30, 15, 1.6, 1, 184);
      r('S', 10, 19);
      r('S', 24, 23);
    },
    objects: [
      O('center', 9, 12, 6, 5, { door: 3 }),
      O('mart', 17, 13, 4, 4, { door: 2 }),
      O('house', 4, 24, 5, 4, { door: 2, roof: 'teal' }),
      O('house', 30, 23, 4, 4, { door: 2, roof: 'sand' }),
      O('house', 35, 26, 4, 4, { door: 2, roof: 'orange' }),
      O('house', 29, 30, 4, 4, { door: 2, roof: 'teal' }), // stilt huts in the lagoon
      O('bighouse', 23, 13, 6, 4, { door: 3, roof: 'sand' }), // the pearl market
      O('wreck', 5, 32, 5, 2),
      O('stall', 14, 23, 2, 1),
      O('stall', 22, 18, 2, 1),
      O('palm', 6, 12),
      O('palm', 27, 11),
      O('palm', 11, 30),
      O('palm', 21, 34),
      O('palm', 38, 16),
      O('palm', 4, 19),
      O('palm', 30, 8),
      O('palm', 12, 8),
      O('palm', 20, 7),
      O('lantern', 16, 19),
      O('lantern', 24, 19),
      O('flag', 46, 17),
    ],
    warps: [
      { x: 12, y: 16, to: 'pearlcove_center', tx: 6, ty: 8, face: 'up' },
      { x: 19, y: 16, to: 'pearlcove_mart', tx: 5, ty: 7, face: 'up' },
      { x: 6, y: 27, to: 'pearlcove_house1', tx: 4, ty: 7, face: 'up' },
      { x: 32, y: 26, to: 'pearlcove_house2', tx: 4, ty: 7, face: 'up' },
    ],
    npcs: [
      N_('pearlcove_diver_elder', 45, 18, 'right'),
      N_('pearlcove_ferry', 41, 18, 'down'),
      N_('pearlcove_pearl_buyer', 26, 18, 'down'),
      N_('pearlcove_shell_lady', 15, 25, 'down', 'turn'),
      N_('pearlcove_kid', 20, 26, 'down', 'wander'),
      N_('pearlcove_wreck_watcher', 11, 31, 'left', 'turn', {
        name: 'Old Diver',
        sprite: 'npc_gentleman',
        lines: [
          'That wreck was the Gale Runner. She sank in a storm when I was a boy.',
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
      N_('pearlcove_headland_girl', 16, 10, 'down', 'turn', {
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
  if (M.pearlcove.scaledBy) {
    const P = M.pearlcove,
      jy = P.pt(37, 18)[1],
      f = P.objects.find((o) => o.kind === 'flag'),
      e = P.npcs.find((n) => n.id === 'pearlcove_diver_elder');
    f.y = jy - 1;
    e.y = jy;
  } // (scale 1.25 rounds rows 17 and 18 to 21 and 23: the flag and Ondine follow the jetty's end, as before, not into the water a row short of it)
  M.pearlcove_center = ctr('pearlcove_center', 'pearlcove', 12, 17, 'Pearlcove Pokémon Center', 'pearlcove_nurse');
  M.pearlcove_mart = mrt(
    'pearlcove_mart',
    'pearlcove',
    19,
    17,
    ['greatball', 'diveball', 'netball', 'superpotion', 'fullheal', 'repel'],
    'Pearlcove Mart',
    'pearlcove_clerk',
  );
  M.pearlcove_house1 = house('pearlcove_house1', 'pearlcove', 6, 28, [N_('pearlcove_tutor', 6, 4, 'left')], 'Reef School', 3);
  M.pearlcove_house2 = house(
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
  M.farwind = build({
    id: 'farwind',
    name: 'Farwind Isle',
    w: 40,
    h: 30,
    biome: 'beach',
    arena: 'ceriseisland',
    fill: 'w',
    fly: { x: 20, y: 20 },
    paint(r) {
      blob(r, 's', 20, 16, 16, 12, 201, 0.12);
      blob(r, '.', 19, 14, 12, 8.5, 202, 0.16);
      blob(r, ',', 9, 21, 2, 1.2, 203);
      blob(r, ',', 29, 8, 1.6, 1, 204);
      blob(r, ',', 30, 21, 1.6, 1, 205);
      r('p', 6, 18, 28, 2);
      r('p', 19, 9, 2, 9);
      r('B', 34, 18, 5, 2); // the main street, the north path, the jetty
      r('Q', 16, 17, 8, 4); // the square
      r('S', 15, 21);
      r('S', 22, 10);
      blob(r, 's', 20, 25, 15, 4.6, 206, 0.1); // the south shore, widened for the two southern halls
      r('p', 15, 20, 2, 7);
      r('p', 23, 20, 2, 7);
      r('p', 8, 26, 24, 1); // paths round to their doors (they face the sea)
      r('S', 18, 15);
      r('S', 18, 21);
    },
    objects: [
      O('gym', 15, 2, 9, 7, { door: 4, roof: 'slate', style: 'water' }),
      O('center', 6, 11, 6, 5, { door: 3 }),
      O('mart', 26, 12, 4, 4, { door: 2 }),
      O('palm', 5, 8),
      O('palm', 33, 9),
      O('palm', 5, 24),
      O('palm', 34, 24),
      O('palm', 26, 6),
      O('palm', 12, 6),
      O('lantern', 14, 17),
      O('lantern', 25, 17),
      O('flag', 38, 17),
      // the other three halls (Sondre 2026-12-10 "Yes, start them"): the Rental Hall north of the street, the Long Road and the Mirror Hall on the south shore
      O('bighouse', 12, 11, 6, 4, { door: 3, roof: 'red' }),
      O('bighouse', 8, 22, 6, 4, { door: 3, roof: 'green' }),
      O('bighouse', 26, 22, 6, 4, { door: 3, roof: 'blue' }),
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
      N_('farwind_ferry', 37, 18, 'left'),
      N_('farwind_greeter', 22, 19, 'down', 'turn'),
      N_('farwind_old_sailor', 31, 21, 'left', 'turn'),
      N_('farwind_kid', 20, 23, 'down', 'wander'),
      T_('vet_nadia', 16, 17, 'right', { showBeaten: 'champion_calder' }),
      T_('vet_otto', 23, 20, 'left', { showBeaten: 'champion_calder' }),
      T_('rival_farwind', 33, 16, 'down', { showBeaten: 'champion_calder' }),
      N_('farwind_calder', 22, 12, 'left'),
    ], // (Calder: the Key Stone after a symbol)
    signs: [
      { x: 15, y: 21, text: ['FARWIND ISLE', 'The Battle Frontier. Where the wind carries the strong.'] },
      { x: 22, y: 10, text: ['WINDWARD TOWER', 'Seven battles a set. Lv. 50, three Pokémon. How far can you climb?'] },
      { x: 18, y: 15, text: ['RENTAL HALL', "Battle with Pokémon you rent. Win, and swap for your rival's."] },
      { x: 18, y: 21, text: ['SOUTH: THE LONG ROAD and THE MIRROR HALL', 'Five battles without rest. Teams from Pixelmon Battle.'] },
    ],
  });
  M.farwind_center = ctr('farwind_center', 'farwind', 9, 16, 'Farwind Pokémon Center', 'farwind_nurse');
  M.farwind_exchange = (() => {
    const m = mart('farwind_exchange', 'farwind', 28, 16, [], 'Battle Exchange');
    m.npcs[0] = N_('farwind_exchange_clerk', m.npcs[0].x, m.npcs[0].y, 'down');
    m.signs = [
      { x: 8, y: 2, text: ['Held items, polished and ready.', 'Every one of them was won in the Tower once.'] },
      { x: 12, y: 2, text: ['Stones and candy, priced in BP.'] },
    ];
    return m;
  })();
  M.farwind_tower = (() => {
    const m = gym('farwind_tower', 'farwind', 19, 9, {
      name: 'Windward Tower',
      w: 13,
      h: 14,
      floor: 'stone',
      people: [N_('farwind_tower_desk', 6, 3, 'down'), N_('farwind_tower_fan', 2, 8, 'right', 'turn')],
      objects: [
        { kind: 'counter', x: 4, y: 4, w: 5, h: 1 },
        { kind: 'plant', x: 0, y: 2, w: 1, h: 1 },
        { kind: 'plant', x: 12, y: 2, w: 1, h: 1 },
        { kind: 'bench', x: 9, y: 8, w: 3, h: 1 },
      ],
    });
    m.signs = [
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
    return m;
  })();

  // the other halls: one room each, a desk across a counter, the Brain's spot behind it (the Brain is met in battle, server/frontier.mjs)
  const hallRoom = (id, ex, ey, name, desk, fan, floor, signs) => {
    const m = gym(id, 'farwind', ex, ey, {
      name,
      w: 13,
      h: 12,
      floor,
      people: [N_(desk, 6, 3, 'down'), N_(fan, 2, 7, 'right', 'turn')],
      objects: [
        { kind: 'counter', x: 4, y: 4, w: 5, h: 1 },
        { kind: 'plant', x: 0, y: 2, w: 1, h: 1 },
        { kind: 'plant', x: 12, y: 2, w: 1, h: 1 },
        { kind: 'bench', x: 9, y: 7, w: 3, h: 1 },
      ],
    });
    m.signs = signs;
    return m;
  };
  M.farwind_rental = hallRoom('farwind_rental', 15, 15, 'Rental Hall', 'farwind_rental_desk', 'farwind_rental_fan', 'wood', [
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
  M.farwind_longroad = hallRoom('farwind_longroad', 11, 26, 'The Long Road', 'farwind_longroad_desk', 'farwind_longroad_fan', 'stone', [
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
  M.farwind_mirror = hallRoom('farwind_mirror', 29, 26, 'Mirror Hall', 'farwind_mirror_desk', 'farwind_mirror_fan', 'tile', [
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
  M.route7 = build({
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
    paint(r) {
      rag(r, 'x', 'w', 0, 50, 0, 2, 4, 181);
      rag(r, 'x', 'e', 0, 50, 59, 2, 4, 182);
      rag(r, 'x', 's', 0, 60, 49, 2, 3, 183);
      rag(r, 'x', 'n', 0, 60, 0, 2, 3, 184);
      r('R', 6, 20, 2, 1);
      r('R', 31, 45, 1, 1);
      r('R', 54, 38, 1, 1);
      r('R', 26, 9, 1, 1);
      r('R', 16, 28, 1, 1); // sun-baked rocks
      // the Lure Pylon's dune (north-east): cliffs, a ledge along its foot, a way up on its west side
      r('x', 45, 3, 1, 9);
      r('x', 56, 3, 1, 9);
      r('L', 46, 12, 10, 1);
      r('x', 44, 12, 2, 1);
      r('x', 56, 12, 2, 1);
      r('d', 45, 7, 1, 2);
      // desert grass
      blob(r, 'y', 8, 28, 5, 3, 185);
      blob(r, 'y', 22, 43, 6, 3, 186);
      blob(r, 'y', 46, 37, 6, 4, 187);
      blob(r, 'y', 14, 12, 5, 4, 188);
      blob(r, 'y', 51, 22, 4, 5, 189);
      blob(r, 'y', 28, 22, 4, 3, 190);
      blob(r, 'y', 33, 7, 3, 2, 191);
      blob(r, 'y', 6, 40, 3, 2, 192);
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
        r('k', x, y, 1, 1);
      // the road: in from Saltreach (west, rows 38-40), east across the sands, then north to Thornwick (columns 40-43)
      trail(
        r,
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
      r('p', 40, 0, 3.2, 3); // (3.2: at scale 1.25 the road's mouth stays 4 tiles wide, columns 50-53, onto Thornwick's 4-tile gate; 4 would round to 5 and its last column would lead into Thornwick's rock)
      trail(
        r,
        'p',
        [
          [42, 9],
          [45, 8],
        ],
        2,
      ); // up onto the pylon dune
      r('R', 20, 16, 1, 1);
      r('R', 51, 41, 2, 1);
      r('R', 26, 46, 1, 1);
      r('S', 4, 36);
      r('S', 42, 4);
    },
    objects: [
      O('machine', 50, 6, 2, 1), // the Lure Pylon
      O('pillar', 16, 18),
      O('pillar', 19, 19),
      O('ruinwall', 15, 21, 3, 1),
      O('pillar', 25, 18),
      O('ruinwall', 23, 15, 3, 1), // half-buried ruins
      O('pillar', 47, 31),
      O('ruinwall', 49, 33, 3, 1),
      O('deadtree', 8, 44),
      O('deadtree', 11, 43),
      O('deadtree', 14, 44), // the old ship's ribs
      O('bigdeadtree', 31, 13),
      O('pillar', 54, 16),
      O('ruinwall', 50, 17, 3, 1),
      O('palm', 56, 45),
      O('pillar', 6, 5),
      O('pillar', 11, 6),
      O('ruinwall', 7, 7, 3, 1),
      O('deadtree', 44, 42),
      O('deadtree', 23, 47),
    ],
    npcs: [
      T_('route7_hiker_dunn', 11, 34, 'down'),
      T_('route7_ruinmaniac_theo', 21, 20, 'down'),
      T_('route7_camper_sol', 29, 31, 'down'),
      T_('route7_picnicker_kit', 36, 27, 'left'),
      T_('route7_ace_rourke', 42, 18, 'left'),
      T_('calm_grunt_d1', 48, 8, 'left'),
      T_('calm_grunt_d2', 52, 9, 'down'),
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
  M.duneruins = build({
    scale: 1.25,
    id: 'duneruins',
    name: 'Dune Ruins',
    w: 40,
    h: 40,
    area: 'duneruins',
    biome: 'cave',
    arena: 'pyramidhall',
    fill: 'C',
    paint(r) {
      // the upper hall (murals) and the way in from Thornwick
      r('c', 6, 25, 28, 12);
      r('c', 9, 24, 22, 1);
      r('c', 8, 37, 24, 1);
      r('c', 19, 37, 2, 3);
      r('D', 20, 39, 1, 1);
      blob(r, 'u', 9, 34, 2, 1, 201);
      blob(r, 'u', 30, 34, 2, 1, 202);
      r('D', 20, 24, 1, 1); // the stairs down (Glow Lantern)
      // the lower halls (dark): west, east, and the deepest hall north, joined by corridors with cracked rocks
      r('c', 4, 11, 11, 9);
      r('c', 25, 11, 11, 9);
      r('c', 14, 2, 12, 8);
      r('c', 15, 14, 10, 2);
      r('c', 19, 16, 2, 4);
      r('D', 20, 19, 1, 1);
      r('c', 9, 7, 2, 4);
      r('c', 9, 6, 6, 2);
      r('c', 30, 7, 2, 4);
      r('c', 26, 6, 6, 2);
      r('R', 12, 6, 1, 2);
      r('R', 28, 6, 1, 2);
      blob(r, 'u', 8, 15, 3, 2, 203);
      blob(r, 'u', 31, 16, 3, 2, 204);
      blob(r, 'u', 20, 4, 3, 1, 205);
      r('C', 6, 12, 1, 1);
      r('C', 34, 12, 1, 1);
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
        r('C', x, y, w, h); // (ragged hall corners)
      r('S', 17, 25, 0.8, 0.8); // (0.8: at scale 1.25 the carved letters stay one tile, (21,31); 1 would round to 2x2 and draw four boards)
    },
    objects: [
      O('pillar', 10, 28),
      O('pillar', 14, 28),
      O('pillar', 25, 28),
      O('pillar', 29, 28),
      O('pillar', 10, 32),
      O('pillar', 14, 32),
      O('pillar', 25, 32),
      O('pillar', 29, 32),
      O('ruinwall', 8, 25, 3, 1),
      O('ruinwall', 12, 25, 3, 1),
      O('ruinwall', 25, 25, 3, 1),
      O('ruinwall', 29, 25, 3, 1),
      O('pillar', 16, 3),
      O('pillar', 23, 3),
      O('ruinwall', 5, 12, 3, 1),
      O('ruinwall', 32, 13, 3, 1),
      O('stalagmite', 12, 18),
      O('stalagmite', 28, 18),
      O('crystal', 18, 8),
    ],
    npcs: [
      T_('duneruins_psychic_mara', 26, 30, 'left'),
      T_('duneruins_ruinmaniac_ezra', 10, 17, 'right'),
      T_('duneruins_hexmaniac_vada', 28, 13, 'down'),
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
  M.thornwick = build({
    scale: 1.25,
    id: 'thornwick',
    name: 'Thornwick',
    w: 56,
    h: 46,
    biome: 'desert',
    arena: 'pyramidhall',
    fill: 'd',
    fly: { x: 13, y: 18 },
    paint(r) {
      rag(r, 'x', 'w', 0, 46, 0, 2, 2, 211);
      rag(r, 'x', 'e', 0, 46, 55, 3, 2, 212);
      rag(r, 'x', 'n', 0, 56, 0, 2, 2, 213);
      rag(r, 'x', 's', 0, 56, 45, 1, 2, 214);
      // the oasis: grass round a sand ring round the pool, palms
      blob(r, 'G', 30, 24, 10, 7, 215, 0.22);
      blob(r, 's', 30, 24, 7.5, 5, 216, 0.22);
      blob(r, 'w', 30, 24, 5, 3, 217, 0.18);
      // a low wall of boulders before the gym (north-east), the road through it (Gemini replica, blind round 8: a free-standing wall, no terrace or stairs)
      r('x', 36, 13, 16, 0.8);
      r('Q', 43, 13, 3, 1); // (0.8: at scale 1.25 the wall stays one row (16); round 9: Gemini's wall is under a tile tall)
      // streets: the main road gate to gate, the bazaar street, the plaza, the ruins road
      trail(
        r,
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
      r('Q', 6, 17, 12, 3);
      blob(r, 'Q', 14, 26, 5, 3, 218, 0.1);
      r('Q', 6, 33, 22, 2);
      r('Q', 40, 31, 15, 2);
      trail(
        r,
        'Q',
        [
          [28, 10],
          [44, 10],
          [44, 13],
        ],
        2,
      );
      r('p', 9, 14, 1, 3);
      r('p', 15, 14, 1, 3);
      r('p', 8, 20, 1, 2);
      r('p', 9, 36, 1, 2);
      r('Q', 27, 0, 3.2, 4);
      r('Q', 27, 42, 3.2, 4); // (the gates: 4 wide, as the routes'; 3.2: at scale 1.25 they stay 4 (columns 34-37), 4 rounded to 5 and its last column led into the neighbours' rock)
      r('x', 51, 26, 5, 4);
      r('x', 52, 30, 3, 1);
      r('x', 55, 30, 1, 3);
      r('x', 51, 33, 5, 3);
      r('Q', 51, 31, 3, 2);
      r('D', 54, 31, 1, 1);
      r('p', 54, 32, 1, 1); // (Thornwick, Gemini replica c1_r1: the outcrop's face comes down to the ruins road, the cave mouth set into it: (52-54,30) rock)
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
        r('k', x, y, 1, 1);
      r('S', 30, 43);
      r('S', 46, 11);
      r('S', 50, 30);
      r('S', 12, 23);
    },
    objects: [
      O('center', 7, 9, 6, 5, { door: 2 }),
      O('mart', 14, 10, 4, 4, { door: 1 }),
      O('gym', 40, 3, 9, 7, { door: 4, roof: 'sand', style: 'sand' }),
      O('house', 4, 29, 5, 4, { door: 2, roof: 'sand' }),
      O('house', 11, 28, 5, 4, { door: 2, roof: 'sand' }),
      O('house', 18, 37, 5, 4, { door: 2, roof: 'orange' }),
      O('house', 39, 33, 5, 4, { door: 2, roof: 'sand' }),
      O('bighouse', 44, 20, 6, 4, { door: 3, roof: 'sand' }),
      O('house', 4, 37, 5, 4, { door: 2, roof: 'orange' }),
      O('stall', 6, 16, 2, 1),
      O('stall', 10, 16, 2, 1),
      O('stall', 14, 20, 2, 1),
      O('stall', 6, 20, 2, 1),
      O('well', 14, 25, 2, 1),
      O('palm', 24, 18),
      O('palm', 36, 20),
      O('palm', 23, 28),
      O('palm', 37, 28),
      O('palm', 30, 18),
      O('palm', 29, 31),
      O('palm', 42, 14),
      O('palm', 51, 14),
      O('pillar', 50, 24),
      O('pillar', 47, 27),
      O('ruinwall', 46, 34, 3, 1),
      O('cavearch', 54, 31, 1, 1, { block: [[-1, 0]] }),
      O('lantern', 22, 15),
      O('lantern', 22, 32),
      O('lantern', 34, 32),
      O('flag', 39, 10),
      O('flag', 49, 10),
    ], // (cavearch: Thornwick, Gemini replica, the Dune Ruins' way in a big stone-framed arch in the outcrop's face)
    warps: [
      { x: 9, y: 13, to: 'thornwick_center', tx: 6, ty: 8, face: 'up' },
      { x: 15, y: 13, to: 'thornwick_mart', tx: 5, ty: 7, face: 'up' },
      { x: 44, y: 9, to: 'thornwick_gym', tx: 32, ty: 25, face: 'up' },
      { x: 6, y: 32, to: 'thornwick_house1', tx: 4, ty: 7, face: 'up' },
      { x: 41, y: 36, to: 'thornwick_house2', tx: 4, ty: 7, face: 'up' },
      { x: 54, y: 31, to: 'duneruins', tx: 20, ty: 38, face: 'up' },
    ],
    npcs: [
      N_('thornwick_water_seller', 11, 19, 'down'),
      N_('thornwick_elder', 21, 24, 'right'),
      N_('thornwick_cactus_kid', 48, 39, 'down', 'wander'),
      N_('thornwick_rug_seller', 7, 19, 'down', 'still', {
        name: 'Rug Seller',
        sprite: 'npc_gentleman',
        lines: ['Rugs! Woven from Mareep wool, dyed in sand colours. Every one tells a story.'],
      }),
      N_('thornwick_guard', 27, 42, 'up', 'turn', {
        name: 'Gate Guard',
        sprite: 'npc_policeman',
        lines: [
          'The south gate. The desert road runs to Saltreach.',
          "Without the sandstorms the dunes have stopped moving. Strange, isn't it?",
        ],
      }),
      N_('thornwick_ruin_kid', 47, 30, 'right', 'wander', {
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
  M.thornwick_center = ctr('thornwick_center', 'thornwick', 9, 14, 'Thornwick Pokémon Center', 'thornwick_nurse');
  M.thornwick_mart = mrt(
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
  M.thornwick_house1 = house('thornwick_house1', 'thornwick', 6, 33, [N_('thornwick_archaeologist', 6, 4, 'left')], "Dr. Sefa's House", 0);
  M.thornwick_house2 = house('thornwick_house2', 'thornwick', 41, 37, [N_('thornwick_tutor', 6, 5, 'left')], "Sand Sage's House", 2);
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
  M.thornwick_gym = build({
    id: 'thornwick_gym',
    name: 'Thornwick Gym',
    w: 50,
    h: 27,
    indoor: true,
    fill: 'W',
    floor: 'sand',
    paint: (r) =>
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
        [...row].forEach((ch, x) => {
          if (ch !== 'W') r(ch, x, y);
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
      T_('leader_thorne', 31, 8, 'down'),
      T_('thornwick_gym_boone', 22, 20, 'right'),
      T_('thornwick_gym_rosa', 28, 3, 'left'),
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
  M.thornwick_gym_b1 = build({
    id: 'thornwick_gym_b1',
    name: 'Thornwick Gym',
    w: 50,
    h: 27,
    indoor: true,
    fill: 'W',
    floor: 'sand',
    paint: (r) =>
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
        [...row].forEach((ch, x) => {
          if (ch !== 'W') r(ch, x, y);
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
    npcs: [T_('thornwick_gym_dale', 29, 5, 'left')],
  });
  return M;
}
