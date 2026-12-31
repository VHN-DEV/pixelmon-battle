// Eight Pokémon somebody has drawn Pokémon Mystery Dungeon sprites of, not in SpriteCollab yet (2026-12-31). Two other fan games
// have them from its Discord server, free to use, not for profit, with credit to their artists (docs/ghi-cong.md):
//   Vivid Worlds (github.com/poooooby/wilds-of-hoenn, release v2.4.7): Idle, Walk, Attack, Hop, Hurt and Sleep, normal and shiny, from
//     the front, the back and the two sides; on the ways between those a Pokémon is seen from its side (as Mega Ampharos is);
//   Pokémon Auto Chess (github.com/keldaanCommunity/pokemonAutoChess, app/public/src/assets/pokemons): Okidogi from all eight sides, with a
//     Shoot of its own; its shiny colours are those of the first.
// Neither has the markers of SpriteCollab's sheets: the mouths are read off the standing drawings and looked for in the others.
// The blow is Attack's; the animations nobody drew (Shoot, Charge, Swing, Double, Rotate) posing.js makes out of the drawings.
// The mod's Squawkabilly is the green one: the blue, the yellow and the white are its finished sheets in their own colours (PLUMAGES), so
// they are made after it, and need neither folder (put - for both).
//
// Run from the repository root: node tools/sprites/vivid-worlds.js <Vivid Worlds, unpacked> <folder with Auto Chess's 1014.png, .json> [name ...]
const fs = require('node:fs');
const path = require('node:path');
const { readPng, writePng } = require('./png');
const { addToAnimData, editJsonEntry } = require('./sheets');
const { PUBLIC, makeAnimations } = require('./posing');
const { commonShadow } = require('./showdown');

const FRONT = 0,
  SIDE = 1,
  BACK = 2,
  OTHER_SIDE = 3; // the mod's rows
/** The engine's directions, by row, each as the mod's row it shows. */
const FOUR = [FRONT, SIDE, SIDE, SIDE, BACK, OTHER_SIDE, OTHER_SIDE, OTHER_SIDE];
/** Which way a blow takes a Pokémon that is seen from the side but goes up or down as well: to the front 1, to the back -1. */
const SLANT = [0, 1, 0, -1, 0, -1, 0, 1];
/** Where the mod keeps an animation: its folder there, and its atlas. */
const DRAWN = {
  Idle: ['idle', 'idle'],
  Walk: ['walk', 'walk'],
  Attack: ['attack', 'attack'],
  Hop: ['hop', 'hop'],
  Hurt: ['hurt', 'hurt'],
  Sleep: ['sleep', 'scene'],
};
const HOP_LANDS = 9;

/** Okidogi's fists as it strikes (`turned` below), where they are not beside its body. */
const OKIDOGI_FISTS = [
  ,
  [
    [5, 24],
    [27, 21],
  ],
  [
    [24, 20],
    [27, 18],
  ],
  ,
  ,
  ,
  [
    [3, 19],
    [5, 21],
  ],
  [
    [4, 20],
    [26, 24],
  ],
];

/**
 * dex; key: the game's name for it; mouth: from the ground point it stands on, px, on the first Idle frame of each of the mod's rows
 * (from behind: the top of its head); blow: Attack's frames where it goes for the foe, hits, and turns back; shadow: SpriteCollab's size;
 * hands: as mouth, [left, right] on the drawing; those without are a quarter of its width off its middle;
 * turned: drawings too unlike the standing one to find its mouth or hands on, as { of: animation, from, to: frames, mouth, hands }, both from
 *   the left top of its body; mouth: from the front, the side and the back; hands: [left, right] by the sheet's row; what is left out is found;
 * wings: drawings of its wings beating, [animation, frame], the posed animations are made of (a flier strikes in the air), two frames each; hover: Attack's
 * frames it flies on, for one whose Walk is on its feet.
 */
const SHEETS = {
  simisear: {
    dex: '0514',
    mouth: [
      [-1, -12],
      [5, -12],
      [-1, -19],
      [-6, -12],
    ],
    blow: [1, 3, 6],
    shadow: 1,
  },
  blitzle: {
    dex: '0522',
    mouth: [
      [-1, -6],
      [11, -8],
      [-1, -17],
      [-12, -8],
    ],
    turned: [
      { of: 'Attack', from: 0, to: 1, mouth: [, [17, 9]] }, // (it rears)
      { of: 'Hop', from: 1, to: 4, mouth: [, [17, 9]] },
    ],
    blow: [1, 3, 6],
    shadow: 1,
  },
  tirtouga: {
    dex: '0564',
    mouth: [
      [-1, 1],
      [15, -4],
      [-1, -15],
      [-16, -4],
    ],
    blow: [1, 3, 6],
    shadow: 1,
  },
  shelmet: {
    dex: '0616',
    mouth: [
      [-1, -3],
      [9, -6],
      [-1, -12],
      [-10, -6],
    ],
    blow: [1, 3, 6],
    shadow: 1,
  },
  squawkabilly: {
    dex: '0931',
    mouth: [
      [0, -9],
      [9, -10],
      [0, -16],
      [-9, -10],
    ],
    turned: [{ of: 'Attack', from: 4, to: 11, mouth: [[13, 17]] }], // (it dives, its back to us)
    blow: [3, 5, 8],
    shadow: 1,
    wings: [
      ['Attack', 0],
      ['Attack', 1],
    ],
    hover: { frames: [0, 1, 2, 3], durations: [5, 5, 5, 5] },
  },
  mabosstiff: {
    dex: '0943',
    mouth: [
      [0, -3],
      [18, -6],
      [1, -24],
      [-18, -6],
    ],
    blow: [1, 3, 6],
    shadow: 2,
  },
  flamigo: {
    dex: '0973',
    mouth: [
      [0, -21],
      [11, -21],
      [0, -26],
      [-11, -21],
    ],
    turned: [
      { of: 'Attack', from: 1, to: 1, mouth: [, [29, 19]] }, // (its wings up)
      { of: 'Attack', from: 3, to: 3, mouth: [, [29, 8]] }, // (its wings down)
      { of: 'Attack', from: 5, to: 5, mouth: [, [29, 19]] },
      {
        of: 'Attack',
        from: 6,
        to: 12,
        mouth: [
          [19, 30],
          [31, 20],
          [16, 2],
        ],
      }, // (it dives, its neck stretched out)
      { of: 'Attack', from: 13, to: 14, mouth: [, [29, 19]] },
      { of: 'Walk', from: 1, to: 2, mouth: [, [29, 19]] },
      { of: 'Walk', from: 4, to: 5, mouth: [, [29, 8]] },
      { of: 'Hop', from: 1, to: 4, mouth: [, [29, 8]] },
      { of: 'Hop', from: 5, to: 9, mouth: [, , [18, 2]] },
    ],
    blow: [5, 7, 10],
    shadow: 1,
    wings: [
      ['Walk', 0],
      ['Walk', 1],
      ['Walk', 3],
      ['Walk', 4],
    ],
  },
  okidogi: {
    dex: '1014',
    isAutoChess: true,
    mouth: [
      [1, -17],
      [4, -19],
      [6, -20],
      [8, -21],
      [0, -24],
      [-3, -24],
      [-7, -20],
      [-5, -19],
    ],
    hands: [
      [
        [-11, -4],
        [12, -4],
      ],
      [
        [-10, -4],
        [8, -8],
      ],
      [
        [0, -4],
        [2, -5],
      ],
      [
        [-8, -12],
        [9, -5],
      ],
      [
        [-11, -4],
        [12, -4],
      ],
      [
        [-9, -5],
        [8, -12],
      ],
      [
        [-2, -5],
        [0, -4],
      ],
      [
        [-8, -8],
        [10, -5],
      ],
    ],
    turned: [
      { of: 'Attack', from: 2, to: 8, hands: OKIDOGI_FISTS },
      { of: 'Shoot', from: 5, to: 11, hands: OKIDOGI_FISTS },
    ],
    blow: [1, 3, 6],
    // (its 13th drawing is its 5th again, but for the chain on the wrong side in two directions: the 5th is shown)
    shoot: { frames: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 4], durations: [2, 2, 2, 6, 2, 2, 2, 2, 2, 2, 2, 2, 2], hit: 3, ret: 5 },
    shadow: 2,
  },
};

/** The green Squawkabilly's feathers: lit, brightest, in the shade. All else (crest, beak, feet, white parts) is the same on all four. */
const GREEN = [
  [88, 157, 47],
  [100, 218, 44],
  [44, 74, 32],
];
/** Those of the others, in the same order, after PokeRogue's drawings of them. Shiny ones keep their feathers (only crest, beak and feet change). */
const PLUMAGES = {
  squawkabillyblue: {
    dex: '0931-0001',
    feathers: [
      [52, 89, 152],
      [44, 129, 218],
      [32, 51, 74],
    ],
  },
  squawkabillyyellow: {
    dex: '0931-0002',
    feathers: [
      [169, 148, 35],
      [223, 236, 26],
      [79, 67, 27],
    ],
  },
  squawkabillywhite: {
    dex: '0931-0003',
    feathers: [
      [137, 145, 145],
      [193, 202, 202],
      [91, 94, 94],
    ],
  },
};

/**
 * One drawing, before its markers are known.
 * @typedef {{ w: number, h: number, looks: { normal: Uint8Array, shiny: Uint8Array }, ground: { x: number, y: number } }} Drawing
 */

const pictures = new Map();
const picture = (file) => pictures.get(file) || pictures.set(file, readPng(file)).get(file);
const parse = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));

/** An animation of the mod's: { durations, rows: Drawing[][] }, a row for each of its directions (Sleep: one). */
function fromVividWorlds(folder, dex, animation) {
  const [name, atlas] = DRAWN[animation],
    number = String(+dex),
    { cols, ch, ax, ay, durations, rows = 4 } = parse(path.join(folder, 'assets/pmd/index.json')).dex[number][name],
    { dirs, shards, palette } = parse(path.join(folder, `assets/atlas/pmd_${atlas}.json`)),
    colours = picture(path.join(folder, palette.file)),
    sheet = (look) => dirs[`assets/pmd/${name}`][`${number}-${look}.png`];
  const [shard, left, top, width, height, normalRow] = sheet('normal'),
    looks = { normal: normalRow, shiny: sheet('shiny')[5] },
    // (every pixel is the number of a colour in its palette's row)
    img = picture(path.join(folder, shards[shard].file)),
    w = Math.round(width / cols);
  const drawing = (row, col) => {
    const cut = (paletteRow) => {
      const out = new Uint8Array(w * ch * 4);
      for (let y = 0; y < ch; y++)
        for (let x = 0; x < w; x++) {
          const colour = img.data[((top + row * ch + y) * img.width + left + col * w + x) * 4],
            at = (paletteRow * colours.width + colour) * 4;
          out.set(colours.data.subarray(at, at + 4), (y * w + x) * 4);
        }
      return out;
    };
    const ground = { x: Math.floor(ax), y: Math.floor(ay) };
    return { w, h: ch, looks: { normal: cut(looks.normal), shiny: cut(looks.shiny) }, ground };
  };
  return {
    durations,
    rows: Array.from({ length: Math.min(rows, Math.round(height / ch)) }, (_, row) => durations.map((__, col) => drawing(row, col))),
  };
}

/** The rows of an animation of Auto Chess's, `frames` its drawings to show, all eight directions; shiny: Map, normal colour -> shiny. */
function fromAutoChess(folder, dex, animation, frames, shiny) {
  const img = picture(path.join(folder, `${dex}.png`)),
    [atlas] = parse(path.join(folder, `${dex}.json`)).textures;
  const drawing = (row, col) => {
    const { frame, sourceSize, spriteSourceSize } = atlas.frames.find(
        (f) => f.filename === `Normal/${animation}/Anim/${row}/${String(col).padStart(4, '0')}`,
      ),
      { w, h } = sourceSize,
      looks = { normal: new Uint8Array(w * h * 4), shiny: new Uint8Array(w * h * 4) };
    for (let y = 0; y < frame.h; y++)
      for (let x = 0; x < frame.w; x++) {
        const from = ((frame.y + y) * img.width + frame.x + x) * 4,
          rgba = [...img.data.subarray(from, from + 4)],
          at = ((spriteSourceSize.y + y) * w + spriteSourceSize.x + x) * 4;
        if (!rgba[3]) continue;
        const turned = shiny.get(rgba.join());
        if (!turned) throw new Error(`${dex} ${animation}: no shiny colour for ${rgba}`);
        (looks.normal.set(rgba, at), looks.shiny.set(turned, at));
      }
    return { w, h, looks, ground: { x: w / 2, y: h / 2 + 4 } }; // (where SpriteCollab's sheets have it)
  };
  return Array.from({ length: animation === 'Sleep' ? 1 : 8 }, (_, row) => frames.map((col) => drawing(row, col)));
}

/** What the mod turns a Pokémon's colours to when it is shiny. */
function shinyColours(animations) {
  const turnsTo = new Map();
  for (const { normal, shiny } of Object.values(animations).flatMap(({ rows }) => rows.flat().map(({ looks }) => looks)))
    for (let i = 0; i < normal.length; i += 4)
      if (normal[i + 3]) turnsTo.set(normal.subarray(i, i + 4).join(), [...shiny.subarray(i, i + 4)]);
  return turnsTo;
}

/** Where a drawing's body is; middle: half of its pixels on either side, so that a thin chain, leg or line of a hit does not move it. */
const bodyOf = ({ w, h, looks: { normal } }) => {
  const xs = [],
    ys = [];
  for (let i = 0; i < w * h; i++) if (normal[i * 4 + 3]) (xs.push(i % w), ys.push(Math.floor(i / w)));
  for (const line of [xs, ys]) line.sort((a, b) => a - b);
  const half = xs.length >> 1;
  return { left: xs[0], right: xs.at(-1), top: ys[0], bottom: ys.at(-1), middle: { x: xs[half], y: ys[half] } };
};

/** Where a spot of one drawing (from its ground point) is on another: the place whose surroundings are most like it, near where its body has gone. */
function find(from, spot, to) {
  const HALF = 4,
    FAR = 1.5, // what a px away from there counts against how unlike it is
    was = bodyOf(from).middle,
    is = bodyOf(to).middle,
    start = { x: from.ground.x + spot[0], y: from.ground.y + spot[1] },
    likely = { x: start.x + is.x - was.x, y: start.y + is.y - was.y },
    at = ({ w, h, looks }, x, y) => (x < 0 || y < 0 || x >= w || y >= h || !looks.normal[(y * w + x) * 4 + 3] ? null : (y * w + x) * 4);
  let best = likely,
    least = Infinity;
  for (let y = 0; y < to.h; y++)
    for (let x = 0; x < to.w; x++) {
      if (at(to, x, y) === null) continue;
      let sum = FAR * Math.hypot(x - likely.x, y - likely.y);
      for (let dy = -HALF; dy <= HALF && sum < least; dy++)
        for (let dx = -HALF; dx <= HALF; dx++) {
          const a = at(from, start.x + dx, start.y + dy),
            b = at(to, x + dx, y + dy);
          if (a === null && b === null) continue;
          if (a === null || b === null) sum += 1;
          else for (let c = 0; c < 3; c++) sum += Math.abs(from.looks.normal[a + c] - to.looks.normal[b + c]) / 765;
        }
      if (sum < least) ((least = sum), (best = { x, y }));
    }
  return best;
}

/** A drawing with its markers, as posing.js takes it: those `told`, the others found from `first`, the standing one they are known on. */
function marked(drawing, first, mouth, hands, told) {
  const { left, right, middle } = bodyOf(drawing),
    aside = Math.round((right - left + 1) / 4),
    [lh, rh] = hands
      ? hands.map((spot) => find(first, spot, drawing))
      : [
          { x: middle.x - aside, y: middle.y },
          { x: middle.x + aside, y: middle.y },
        ];
  return { ...drawing, marks: { center: middle, head: told.head || find(first, mouth, drawing), lh, rh, ...told } };
}

/** The markers the table tells of a drawing in the mod's `row`. */
function toldMarks({ turned = [] }, animation, row, frame, drawing) {
  const { mouth, hands } = turned.find(({ of, from, to }) => of === animation && frame >= from && frame <= to) || {},
    { left, right, top } = bodyOf(drawing),
    head = mouth?.[row === OTHER_SIDE ? SIDE : row],
    marks = {};
  if (head) marks.head = { x: row === OTHER_SIDE ? right - head[0] : left + head[0], y: top + head[1] };
  if (hands?.[row]) [marks.lh, marks.rh] = hands[row].map(([x, y]) => ({ x: left + x, y: top + y }));
  return marks;
}

/**
 * The frames of an animation by the engine's rows. In a blow (Attack) a Pokémon seen from the side goes the way of its row: as far as its
 * drawing goes ahead, but slantwise.
 */
function byRow({ rows }, first, look, animation) {
  const { mouth, hands } = look,
    drawn = rows.map((row, r) => row.map((d, i) => marked(d, first[r], mouth[r], hands?.[r], toldMarks(look, animation, r, i, d))));
  if (rows.length === 1) return FOUR.map(() => drawn[0]);
  if (rows.length === 8) return drawn;
  return FOUR.map((from, row) =>
    drawn[from].map((still) => {
      if (animation !== 'Attack' || !SLANT[row]) return still;
      const ahead = bodyOf(still).middle.x - still.ground.x - (bodyOf(drawn[from][0]).middle.x - drawn[from][0].ground.x),
        { x, y } = still.ground;
      return {
        ...still,
        ground: { x: x + Math.round(ahead * (1 - Math.SQRT1_2)), y: y - Math.round(Math.abs(ahead) * Math.SQRT1_2) * SLANT[row] },
      };
    }),
  );
}

/** Tells species.json the frame of its Idle and its height there: the Adventure's menus cut its picture by them. */
function tellSpecies(key, { w, h }, tall) {
  const file = path.join(PUBLIC, 'adventure/species.json'),
    species = parse(file);
  Object.assign(species[key], { idleH: h, idleVis: tall, icon: { ...species[key].icon, w, h } });
  fs.writeFileSync(file, JSON.stringify(species));
}

function make(name, vividWorlds, autoChess) {
  const look = SHEETS[name],
    { dex, blow, hover, wings, shoot } = look,
    animations = Object.fromEntries(Object.keys(DRAWN).map((animation) => [animation, fromVividWorlds(vividWorlds, dex, animation)]));
  if (look.isAutoChess) {
    const shiny = shinyColours(animations);
    animations.Shoot = shoot;
    for (const [animation, own] of Object.entries(animations))
      animations[animation] = { ...own, rows: fromAutoChess(autoChess, dex, animation, own.frames || [...own.durations.keys()], shiny) };
  }
  const first = animations.Idle.rows.map((row) => row[0]),
    size = (({ top, bottom }) => bottom - top + 1)(bodyOf(first[FRONT])),
    shadow = commonShadow();
  const [rush, hit, ret] = blow,
    timing = {
      Attack: { rush, hit, ret },
      Hop: { hit: HOP_LANDS },
      Sleep: { rows: 1 },
      ...(shoot ? { Shoot: { hit: shoot.hit, ret: shoot.ret } } : {}),
    };
  const rowsOf = Object.fromEntries(Object.entries(animations).map(([animation, own]) => [animation, byRow(own, first, look, animation)]));

  for (const folder of ['assets/sprites', 'baked2/shiny']) fs.rmSync(path.join(PUBLIC, folder, dex), { recursive: true, force: true });
  fs.rmSync(path.join(PUBLIC, 'baked2/shiny', `${dex}.json`), { force: true });
  const anims = {};
  const write = (animation, rows, { durations, ...rest }) =>
    Object.assign(
      anims,
      makeAnimations(
        dex,
        rows.map((row) => row.map((still) => ({ ...still, isStep: true }))),
        { size, shadow, animations: { [animation]: { durations, ...rest, poses: durations.map((_, still) => ({ still })) } } },
      ),
    );
  for (const [animation, { durations }] of Object.entries(animations))
    write(animation, rowsOf[animation], { durations, ...timing[animation] });
  if (hover) {
    // (the first two beats of its attack, before it goes for the foe)
    const beat = byRow({ rows: animations.Attack.rows.map((row) => hover.frames.map((i) => row[i])) }, first, look, 'Hover');
    write('Hover', beat, { durations: hover.durations });
  }
  const standing = (wings?.flatMap((beat) => [beat, beat]) || [['Idle', 0]]).map(([animation, frame]) =>
    rowsOf[animation].map((row) => row[frame]),
  );
  Object.assign(
    anims,
    makeAnimations(
      dex,
      FOUR.map((_, row) => standing.map((rows) => rows[row])),
      { size, shadow, skip: [...Object.keys(anims), 'Strike'] },
    ),
  );
  anims.Strike = { ...anims.Attack, copyOf: 'Attack' };

  const xml = path.join(PUBLIC, 'assets/sprites', dex, 'AnimData.xml');
  fs.writeFileSync(
    xml,
    `<?xml version="1.0" ?>\n<AnimData>\n\t<ShadowSize>${look.shadow}</ShadowSize>\n\t<Anims>\n\t</Anims>\n</AnimData>\n`,
  );
  for (const [animation, line] of Object.entries(anims)) addToAnimData(xml, animation, line);
  editJsonEntry(path.join(PUBLIC, 'adventure/anims.json'), dex, (entry) => Object.assign(entry, { shadowSize: look.shadow, anims }));
  tellSpecies(name, anims.Idle, size);
  console.log(`${name} ${dex}: ${size} px tall, ${Object.keys(anims).length} animations`);
}

/** Makes a plumage out of the green Squawkabilly's sheets: its feathers in other colours, the rest of the files as they are. */
function recolour(name) {
  const { dex, feathers } = PLUMAGES[name],
    green = SHEETS.squawkabilly.dex,
    turnsTo = new Map(GREEN.map((colour, i) => [colour.join(), feathers[i]]));
  for (const folder of ['assets/sprites', 'baked2/shiny']) {
    const from = path.join(PUBLIC, folder, green),
      to = path.join(PUBLIC, folder, dex);
    fs.rmSync(to, { recursive: true, force: true });
    fs.cpSync(from, to, { recursive: true });
    for (const file of fs.readdirSync(to)) {
      if (!file.endsWith('.png') || /-(Offsets|Shadow)\.png$/.test(file)) continue;
      const sheet = readPng(path.join(to, file));
      for (let i = 0; i < sheet.data.length; i += 4) {
        const colour = turnsTo.get(sheet.data.subarray(i, i + 3).join());
        if (colour) sheet.data.set(colour, i);
      }
      writePng(path.join(to, file), sheet);
    }
  }
  fs.copyFileSync(path.join(PUBLIC, 'baked2/shiny', `${green}.json`), path.join(PUBLIC, 'baked2/shiny', `${dex}.json`));

  const table = path.join(PUBLIC, 'adventure/anims.json'),
    { idleH, idleVis, icon } = parse(path.join(PUBLIC, 'adventure/species.json')).squawkabilly;
  editJsonEntry(table, dex, (entry) => Object.assign(entry, parse(table)[green]));
  tellSpecies(name, { w: icon.w, h: idleH }, idleVis);
  console.log(`${name} ${dex}: ${green} recoloured`);
}

module.exports = { VIVID_SHEETS: { ...SHEETS, ...PLUMAGES } };
if (require.main === module) {
  const [vividWorlds, autoChess, ...names] = process.argv.slice(2);
  for (const name of names.length ? names : Object.keys({ ...SHEETS, ...PLUMAGES }))
    if (PLUMAGES[name]) recolour(name);
    else make(name, vividWorlds, autoChess);
}
