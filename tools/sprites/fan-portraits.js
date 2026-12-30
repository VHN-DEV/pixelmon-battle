// Portraits with the faces the game lacked, out of fans' sheets (docs/can-tai-pmd.txt has the links; the downloads are in docs/pmd-tai-ve).
// A sheet has SpriteCollab's order, five faces of 40 x 40 px a row.
//   Nidorino, by koshechkazlatovlaska: drawn over the games' own portrait, in other colours. Its Determined is put in the colours of the
//     game's Normal, and of the shiny and the Altcolor one: they are drawn alike to the pixel, so each colour tells what it becomes.
//   Linoone, by HeartTheGlaceon: all three faces, for one artist's Normal beside another's Pain would not look like the same Pokémon.
//
// Run from the repository root: node tools/sprites/fan-portraits.js   (it writes them again each time)
const path = require('node:path');
const { readPng, writePng } = require('./png');
const { editJson } = require('./sheets');

const ROOT = path.resolve(__dirname, '..', '..');
const PUBLIC = path.join(ROOT, 'public');
const SIZE = 40;
const PLACES = { Normal: [0, 0], Pain: [2, 0], Determined: [4, 1] }; // column and row on a sheet
const FACES = ['Normal', 'Determined', 'Pain']; // the order the game's lists have them in
const NORMAL = 'assets/portraits';
const SHINY = 'baked2/shiny/portraits';

/** Linoone's colours in its shiny look, as its old portrait has them. */
const LINOONE_SHINY = {
  '176,155,111': '217,129,66',
  '158,134,103': '199,109,53',
  '122,101,90': '157,84,42',
  '92,83,71': '122,71,30',
  '218,190,152': '219,188,154',
  '255,254,229': '255,249,238',
  '232,209,176': '232,205,177',
  '255,235,202': '255,235,208',
  '89,154,199': '247,204,2',
  '52,101,141': '158,132,105',
};
const LINOONE_EYE = new Set(['89,154,199', '52,101,141']);
const EARS = 14; // rows: over these the eye's blue is the sky's, round its ears
const NIDORINO = 'pmd_nidorino_portrait_sprites_by_koshechkazlatovlaska_digzn80.png';
const LINOONE = 'pmd_linoone_portraits_by_hearttheglaceon_diytlli.png';
/** alike: its colours are learnt from the Normal it has there; colours: they are these. */
const PORTRAITS = [
  { file: NIDORINO, dex: '0033', folder: NORMAL, faces: ['Determined'], alike: true },
  { file: NIDORINO, dex: '0033', folder: SHINY, faces: ['Determined'], alike: true },
  { file: NIDORINO, dex: '0033-0001', folder: NORMAL, faces: ['Determined'], alike: true },
  { file: LINOONE, dex: '0264', folder: NORMAL, faces: FACES },
  { file: LINOONE, dex: '0264', folder: SHINY, faces: FACES, colours: LINOONE_SHINY },
];

const colourAt = (img, i) => img.data.subarray(i * 4, i * 4 + 3).join();

function cut(sheet, face) {
  const [col, row] = PLACES[face],
    out = { width: SIZE, height: SIZE, data: new Uint8Array(SIZE * SIZE * 4) };
  for (let y = 0; y < SIZE; y++) {
    const from = ((row * SIZE + y) * sheet.width + col * SIZE) * 4;
    out.data.set(sheet.data.subarray(from, from + SIZE * 4), y * SIZE * 4);
  }
  return out;
}

/** What each colour of a portrait is in another one drawn alike; an error if they are not. */
function learn(from, to) {
  const colours = {};
  for (let i = 0; i < SIZE * SIZE; i++) {
    const own = colourAt(from, i),
      other = colourAt(to, i);
    if ((colours[own] ??= other) !== other) throw new Error(`not drawn alike: ${own} is ${colours[own]} and ${other}`);
  }
  return colours;
}

for (const { file, dex, folder, faces, alike, colours = {} } of PORTRAITS) {
  const sheet = readPng(path.join(ROOT, 'docs/pmd-tai-ve', file)),
    portrait = (face) => path.join(PUBLIC, folder, `${dex}_${face}.png`),
    turnsTo = alike ? learn(cut(sheet, 'Normal'), readPng(portrait('Normal'))) : colours;
  for (const face of faces) {
    const img = cut(sheet, face);
    for (let i = 0; i < SIZE * SIZE; i++) {
      const own = colourAt(img, i),
        isSky = turnsTo === LINOONE_SHINY && LINOONE_EYE.has(own) && i < EARS * SIZE;
      if (turnsTo[own] && !isSky) img.data.set(turnsTo[own].split(',').map(Number), i * 4);
    }
    writePng(portrait(face), img);
  }
  const add = (entry) => (entry.faces = FACES.filter((face) => faces.includes(face) || entry.faces.includes(face)));
  if (folder === SHINY) editJson(path.join(PUBLIC, 'shiny.json'), (all) => add(all.dex[dex]));
  else
    editJson(path.join(PUBLIC, 'adventure/species.json'), (all) =>
      Object.values(all)
        .filter((mon) => mon.dex === dex)
        .forEach(add),
    );
  console.log(`${folder}/${dex}: ${faces.join(', ')}`);
}
