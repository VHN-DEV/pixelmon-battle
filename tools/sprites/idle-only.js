// Gives battle animations to the Pokémon whose PMD sheets stop at one standing frame a direction (nobody at SpriteCollab has drawn
// the rest yet, checked 2026-12-22), made out of that frame by posing.js. An animation drawn by hand is kept; when SpriteCollab gains
// one, copy it over the made one and take its name off the species' line here.
//
// Run from the repository root: node tools/sprites/idle-only.js [dex ...]   (it writes the made ones again each time)
// It starts from the Idle in the folder: to make them anew, first bring back the one-frame Idle from git (before 2026-12-22), or the
// breathing one is taken for it.
const fs = require('node:fs');
const path = require('node:path');
const { readPng } = require('./png');
const { readMarkers, editJsonEntry, addToAnimData } = require('./sheets');
const { PUBLIC, ROWS, makeAnimations } = require('./posing');

/** By dex: the animations drawn by hand (their one-frame Idle is not one: it is made to breathe). */
const DRAWN = {
  '0683': ['Rotate'], // Aromatisse
  '0733': ['Rotate'], // Toucannon
  '0879': ['Walk', 'Rotate'], // Copperajah
  '0929': ['Rotate'], // Dolliv
  '0945': ['Rotate'], // Grafaiai
  '0948': ['Walk', 'Sleep', 'Rotate', 'Swing', 'Double'], // Toedscool
  '0990': ['Sleep', 'Rotate'], // Iron Treads
  1003: ['Rotate'], // Ting-Lu
  '0006-0003': ['Rotate'], // Gigantamax Charizard
  '0358-0001': ['Rotate'], // Mega Chimecho
  '0358-0003': ['Rotate'],
  '0560-0001': ['Walk', 'Attack', 'Sleep', 'Swing', 'Double', 'Rotate'], // Mega Scrafty
  '0869-0063': ['Rotate'], // Gigantamax Alcremie
};
const TABLE = path.join(PUBLIC, 'adventure/anims.json');

/** The one frame a species stands in, in every direction, as posing.js takes it. */
function standing(dex, { w, h }) {
  const sheet = (kind) => readPng(path.join(PUBLIC, 'assets/sprites', dex, `Idle-${kind}.png`));
  const normal = sheet('Anim'),
    offsets = sheet('Offsets'),
    shadows = sheet('Shadow'),
    shinyFile = path.join(PUBLIC, 'baked2/shiny', dex, 'Idle.png'),
    shiny = fs.existsSync(shinyFile) ? readPng(shinyFile) : null;
  const cut = ({ data, width }, row) => {
    const out = new Uint8Array(w * h * 4);
    for (let y = 0; y < h; y++) out.set(data.subarray((row * h + y) * width * 4, ((row * h + y) * width + w) * 4), y * w * 4);
    return out;
  };
  return Array.from({ length: ROWS }, (_, row) => {
    const middle = readMarkers(shadows, w, h, 0, row).centroid,
      { center, head = center, lh = center, rh = center } = readMarkers(offsets, w, h, 0, row);
    return [
      {
        w,
        h,
        looks: { normal: cut(normal, row), shiny: shiny && cut(shiny, row) },
        ground: { x: Math.floor(middle.x), y: Math.floor(middle.y) },
        marks: { center, head, lh, rh },
      },
    ];
  });
}

/** A shadow's pixels round its middle, as SpriteCollab draws it. */
function shadowOf(dex, { w, h }) {
  const img = readPng(path.join(PUBLIC, 'assets/sprites', dex, 'Idle-Shadow.png')),
    { x: mx, y: my } = readMarkers(img, w, h, 0, 0).centroid,
    found = [];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const colour = [...img.data.subarray((y * img.width + x) * 4, (y * img.width + x) * 4 + 4)];
      if (colour[3]) found.push({ x: x - Math.floor(mx), y: y - Math.floor(my), colour });
    }
  return found;
}

/** The body's height, px: it stands to the right, as most drawings are measured. */
function tallOf(stills, { w, h }) {
  const pixels = stills[2][0].looks.normal,
    rows = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (pixels[(y * w + x) * 4 + 3]) rows.push(y);
  return Math.max(...rows) - Math.min(...rows) + 1;
}

function make(dex) {
  const dir = path.join(PUBLIC, 'assets/sprites', dex),
    table = JSON.parse(fs.readFileSync(TABLE, 'utf8'))[dex],
    { Idle } = table.anims;
  const stills = standing(dex, Idle),
    size = tallOf(stills, Idle);
  const made = makeAnimations(dex, stills, { size, shadow: shadowOf(dex, Idle), skip: DRAWN[dex] });
  editJsonEntry(TABLE, dex, (entry) => Object.assign(entry.anims, made));
  for (const [name, anim] of Object.entries(made)) addToAnimData(path.join(dir, 'AnimData.xml'), name, anim);
  // the builder's little picture is the first frame of Idle, whose frames are another size now
  const file = path.join(PUBLIC, 'adventure/species.json'),
    species = JSON.parse(fs.readFileSync(file, 'utf8'));
  for (const mon of Object.values(species))
    if (mon.dex === dex) ((mon.idleH = made.Idle.h), mon.icon && Object.assign(mon.icon, { w: made.Idle.w, h: made.Idle.h }));
  fs.writeFileSync(file, JSON.stringify(species));
  console.log(`${dex}: ${Object.keys(made).join(', ')} (${size} px tall)`);
}

module.exports = { DRAWN, TABLE, standing, shadowOf, tallOf };
if (require.main === module) for (const dex of process.argv[2] ? process.argv.slice(2) : Object.keys(DRAWN)) make(dex);
