// Pokémon pbranked.com draws for one battle of its own (a Mega nobody can pick, a trainer's Coalossal), with every battle animation:
// their sheets for the picker's Pokémon. The site has no shiny ones: these are painted here, each colour moved as the nearest colour of
// Pokémon Showdown's sprite of the Pokémon moves from its normal look to its shiny one.
//
// Run from the repository root: node tools/sprites/site-sheets.js <site> <showdown> [id ...]
//   site: <site>/<site's dex>/<Anim>-Anim, -Offsets, -Shadow.png and AnimData.xml (pbranked.com/assets/sprites)
//   showdown: showdown.js's folder
//   id: by Showdown's name, only these
const fs = require('node:fs');
const path = require('node:path');
const { readPng, writePng } = require('./png');
const { bakeSheet, markerGrid } = require('./sheets');
const { readSprite, coloursOf } = require('./showdown');

const PUBLIC = path.resolve(__dirname, '..', '..', 'public');
/** By Showdown's name: dex, the picker's; site, the site's sprite id; without: a sheet left out (Mega Staraptor's Hover only stands: it flies
 *  on another, engine patch 31-flight). */
const SITE_SHEETS = {
  coalossal: { dex: '0839', site: '0839' },
  'pidgeot-mega': { dex: '0018-0001', site: '0018m' },
  'staraptor-mega': { dex: '0398-0001', site: '0398m', without: 'Hover' },
  'barbaracle-mega': { dex: '0689-0001', site: '0689m' },
  'scizor-mega': { dex: '0212-0001', site: '0212m' },
  'abomasnow-mega': { dex: '0460-0001', site: '0460m' },
  'urshifu-gmax': { dex: '0892-0002', site: '0892gs' },
  'urshifu-rapidstrikegmax': { dex: '0892-0003', site: '0892g' },
};

/** Paints a sheet's colours as they are when it is shiny. turnsTo: the sprite's colours, normal -> shiny, [r, g, b]. */
function painted(sheet, turnsTo) {
  const known = new Map(),
    data = Uint8Array.from(sheet.data);
  const shinyOf = (rgb) => {
    let best,
      least = Infinity;
    for (const pair of turnsTo) {
      const apart = pair[0].reduce((sum, c, i) => sum + (c - rgb[i]) ** 2, 0);
      if (apart < least) [best, least] = [pair, apart];
    }
    return rgb.map((c, i) => Math.max(0, Math.min(255, c + best[1][i] - best[0][i])));
  };
  for (let i = 0; i < data.length; i += 4) {
    if (!data[i + 3]) continue;
    const rgb = [data[i], data[i + 1], data[i + 2]],
      key = rgb.join();
    if (!known.has(key)) known.set(key, shinyOf(rgb));
    data.set(known.get(key), i);
  }
  return { ...sheet, data };
}

function make(siteFolder, showdownFolder, id) {
  const { dex, site, without } = SITE_SHEETS[id],
    from = path.join(siteFolder, site),
    to = path.join(PUBLIC, 'assets/sprites', dex),
    shinyTo = path.join(PUBLIC, 'baked2/shiny', dex);
  const table = JSON.parse(fs.readFileSync(path.join(PUBLIC, 'assets/sprites/anims.json'), 'utf8'))[site],
    turnsTo = coloursOf(...['front', 'front-shiny'].map((side) => readSprite(showdownFolder, side, id)));
  delete table.anims[without];
  fs.mkdirSync(to, { recursive: true });
  fs.mkdirSync(shinyTo, { recursive: true });
  for (const file of fs.readdirSync(from))
    if (!file.startsWith(`${without}-`)) fs.copyFileSync(path.join(from, file), path.join(to, file));
  const markers = {};
  for (const { file, w, h } of Object.values(table.anims)) {
    const name = file.replace('-Anim.png', ''),
      sheet = (kind) => readPng(path.join(from, `${name}-${kind}.png`));
    if (markers[name]) continue;
    writePng(path.join(shinyTo, `${name}.png`), bakeSheet(painted(sheet('Anim'), turnsTo), w, h));
    markers[name] = { offs: markerGrid(sheet('Offsets'), w, h), shad: markerGrid(sheet('Shadow'), w, h) };
  }
  fs.writeFileSync(path.join(PUBLIC, 'baked2/shiny', `${dex}.json`), JSON.stringify(markers));
  const file = path.join(PUBLIC, 'adventure/anims.json'),
    all = JSON.parse(fs.readFileSync(file, 'utf8'));
  all[dex] = table;
  fs.writeFileSync(file, JSON.stringify(all));
  console.log(`${id} ${dex}: ${Object.keys(table.anims).join(', ')}`);
}

module.exports = { SITE_SHEETS };
if (require.main === module) {
  const [site, showdown, ...ids] = process.argv.slice(2);
  for (const id of ids.length ? ids : Object.keys(SITE_SHEETS)) make(site, showdown, id);
}
