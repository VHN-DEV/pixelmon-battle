// Mega Tatsugiri of the Droopy and the Stretchy Form, out of SpriteCollab's of the Curly Form (0978-0003): the same three on the same
// plate, but the one that evolved lies in the middle and the other two beside it, each in its own colours (Pokémon HOME). Nobody has drawn
// those two (checked 2026-12-31); so small, the three have nearly one shape, so the sheet is recoloured.
//
// Run from the repository root: node tools/sprites/tatsugiri-megas.js
// It writes the sheets, plain and shiny, and their entries in public/adventure/anims.json; the Pokémon themselves: tools/species/new-species.js.
const fs = require('node:fs');
const path = require('node:path');
const { readPng, writePng } = require('./png');
const { writeJsonEntry } = require('./sheets');

const PUBLIC = path.join(__dirname, '..', '..', 'public');
const TABLE = path.join(PUBLIC, 'adventure/anims.json');
const CURLY = '0978-0003';

/** Each one's colours, plain and shiny (its own sheets have them): its body, its shade, its belly, the belly's shade, its gleam. */
const COLOURS = {
  curly: {
    plain: { body: '243,116,50', shade: '191,61,6', belly: '255,192,162', under: '220,129,115', gleam: '255,159,93' },
    shiny: { body: '151,87,63', shade: '128,56,44', belly: '243,116,50', under: '191,61,6', gleam: '191,120,94' },
  },
  droopy: {
    plain: { body: '255,6,100', shade: '165,12,94', belly: '246,101,146', under: '217,0,89', gleam: '250,107,245' },
    shiny: { body: '255,255,255', shade: '181,199,210', belly: '235,241,241', under: '200,214,214', gleam: '255,255,255' },
  },
  stretchy: {
    plain: { body: '255,247,0', shade: '204,159,0', belly: '255,255,143', under: '223,183,0', gleam: '255,255,143' },
    shiny: { body: '243,116,50', shade: '191,61,6', belly: '235,155,109', under: '191,84,45', gleam: '255,223,113' },
  },
};
/** Whose place each takes on the Curly Form's plate: Curly's is the middle. */
const MEGAS = {
  '0978-0004': { curly: 'stretchy', stretchy: 'droopy', droopy: 'curly' },
  '0978-0005': { curly: 'droopy', stretchy: 'curly', droopy: 'stretchy' },
};

/**
 * Which of the three a pixel of the Curly Form's sheet belongs to, and which of its colours it has: null for the plate, the rice, the
 * grass and the roe. The plate shares Droopy's shade and gleam, the roe Curly's body and shade: those keep their colour in the shiny
 * sheet, where the three change theirs.
 */
function partOf(plain, shiny) {
  for (const [who, looks] of Object.entries(COLOURS))
    for (const [part, colour] of Object.entries(looks.plain)) if (colour === plain && shiny !== plain) return [who, part];
  return null;
}

function make(dex, places) {
  const from = path.join(PUBLIC, 'assets/sprites', CURLY),
    to = path.join(PUBLIC, 'assets/sprites', dex),
    shinyFrom = path.join(PUBLIC, 'baked2/shiny', CURLY),
    shinyTo = path.join(PUBLIC, 'baked2/shiny', dex);
  for (const [source, target] of [
    [from, to],
    [shinyFrom, shinyTo],
  ])
    fs.cpSync(source, target, { recursive: true });
  fs.copyFileSync(`${shinyFrom}.json`, `${shinyTo}.json`);
  for (const file of fs.readdirSync(shinyFrom)) {
    const plain = readPng(path.join(from, file.replace('.png', '-Anim.png'))),
      shiny = readPng(path.join(shinyFrom, file)),
      out = { plain: Uint8Array.from(plain.data), shiny: Uint8Array.from(shiny.data) };
    if (plain.data.length !== shiny.data.length) throw new Error(`${file}: the shiny sheet has another size`);
    for (let at = 0; at < plain.data.length; at += 4) {
      if (!plain.data[at + 3]) continue;
      const found = partOf(plain.data.subarray(at, at + 3).join(), shiny.data.subarray(at, at + 3).join());
      if (found) for (const look of ['plain', 'shiny']) out[look].set(COLOURS[places[found[0]]][look][found[1]].split(',').map(Number), at);
    }
    writePng(path.join(to, file.replace('.png', '-Anim.png')), { ...plain, data: out.plain });
    writePng(path.join(shinyTo, file), { ...shiny, data: out.shiny });
  }
  writeJsonEntry(TABLE, dex, JSON.parse(fs.readFileSync(TABLE, 'utf8'))[CURLY]);
  console.log(`${dex}: ${fs.readdirSync(shinyTo).length} animations`);
}

for (const [dex, places] of Object.entries(MEGAS)) make(dex, places);
