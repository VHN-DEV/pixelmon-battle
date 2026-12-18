// Makes the shiny sheets of animations a species got after its shiny was baked. The colours are learnt from the sheets the species
// has both ways (assets/sprites/<dex>/<Anim>-Anim.png and baked2/shiny/<dex>/<Anim>.png, pixel for pixel the same drawing). Where
// one normal colour became several shiny ones, a pixel takes the one of the known place whose surroundings look most like its own.
// Colours the known sheets do not have (slashes, sweat drops) stay as they are, and are printed.
//
//   writes baked2/shiny/<dex>/<Anim>.png and the animation's markers in baked2/shiny/<dex>.json
//
// Run from the repository root: node tools/sprites/shiny-sheets.js <dex> <Anim> [<Anim> ...]
//   Raging Bolt: 1021 Walk Attack Charge Shoot Hurt Hop
//   Mega Sceptile: 0254-0001 Attack Strike Swing Shoot Charge Hurt Hop Double Sleep LeafStorm
const fs = require('node:fs');
const path = require('node:path');
const { readPng, writePng } = require('./png');
const { markerGrid, bakeSheet, editJson } = require('./sheets');

const [dex, ...wanted] = process.argv.slice(2);
if (!dex || !wanted.length) throw new Error('usage: node tools/sprites/shiny-sheets.js <dex> <Anim> [<Anim> ...]');
const PUBLIC = path.resolve(__dirname, '..', '..', 'public');
const normal = (file) => path.join(PUBLIC, 'assets/sprites', dex, file);
const shiny = (file) => path.join(PUBLIC, 'baked2/shiny', dex, file);

const frameSize = (anim) => {
  for (const table of ['assets/sprites/anims.json', 'adventure/anims.json']) {
    const entry = JSON.parse(fs.readFileSync(path.join(PUBLIC, table), 'utf8'))[dex];
    if (entry) return [entry.anims[anim].w, entry.anims[anim].h];
  }
  throw new Error(`${dex} is in neither animation table`);
};

const colourAt = (img, x, y) => {
  const o = (y * img.width + x) * 4;
  return x < 0 || y < 0 || x >= img.width || y >= img.height || !img.data[o + 3] ? null : img.data.subarray(o, o + 3).join();
};

// ---------- learning the colours ----------

const REACH = 3; // a place is told by the colours up to this far round it
const AROUND = [];
for (let dy = -REACH; dy <= REACH; dy++)
  for (let dx = -REACH; dx <= REACH; dx++) if (dx || dy) AROUND.push({ dx, dy, weight: 1 / Math.hypot(dx, dy) });
const surroundings = (img, x, y) => AROUND.map(({ dx, dy }) => colourAt(img, x + dx, y + dy));

const places = new Map(); // normal colour -> { shiny colour: [surroundings, ...] }, every place it was seen in
const known = fs.readdirSync(path.dirname(shiny('x'))).map((file) => path.basename(file, '.png'));
for (const anim of known.filter((name) => !wanted.includes(name))) {
  const from = readPng(normal(`${anim}-Anim.png`)), to = readPng(shiny(`${anim}.png`)), [w, h] = frameSize(anim);
  for (let y = 0; y < from.height; y++)
    for (let x = 0; x < from.width; x++) {
      const colour = colourAt(from, x, y);
      const onEdge = x % w === 0 || y % h === 0 || x % w === w - 1 || y % h === h - 1; // cleared or outlined when it was baked
      if (!colour || onEdge) continue;
      const seen = places.get(colour) ?? places.set(colour, {}).get(colour);
      (seen[colourAt(to, x, y)] ??= []).push(surroundings(from, x, y));
    }
}

/** The shiny colour of a pixel: where its colour has two or more, the one of the known place that looks most like its own. */
function shinyColour(from, x, y, colour) {
  const seen = Object.entries(places.get(colour));
  if (seen.length === 1) return seen[0][0];
  const own = surroundings(from, x, y);
  let best = null, least = Infinity;
  for (const [to, examples] of seen)
    for (const example of examples) {
      let unlike = 0;
      for (let i = 0; i < AROUND.length && unlike < least; i++) if (example[i] !== own[i]) unlike += AROUND[i].weight;
      if (unlike < least) [best, least] = [to, unlike];
    }
  return best;
}

// ---------- painting the new sheets ----------

for (const anim of wanted) {
  const from = readPng(normal(`${anim}-Anim.png`)), [w, h] = frameSize(anim);
  const painted = { ...from, data: from.data.slice() }, kept = new Set();
  for (let y = 0; y < from.height; y++)
    for (let x = 0; x < from.width; x++) {
      const colour = colourAt(from, x, y);
      if (!colour) continue;
      if (places.has(colour)) painted.data.set(shinyColour(from, x, y, colour).split(',').map(Number), (y * from.width + x) * 4);
      else kept.add(colour);
    }
  writePng(shiny(`${anim}.png`), bakeSheet(painted, w, h));
  const markers = (kind) => markerGrid(readPng(normal(`${anim}-${kind}.png`)), w, h);
  editJson(path.join(PUBLIC, 'baked2/shiny', `${dex}.json`), (all) => (all[anim] = { offs: markers('Offsets'), shad: markers('Shadow') }));
  console.log(`shiny ${dex}: ${anim}${kept.size ? ` (colours kept: ${[...kept].join(' ')})` : ''}`);
}
