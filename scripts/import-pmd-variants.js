// Imports PMD SpriteCollab variants (alternate colours, genders...) of Pokémon the game already has, as skins of them: a skin looks
// different but fights as its base does. For each variant it copies the sprite sheets into public/assets/sprites/<dex>/, adds its
// animation table to public/adventure/anims.json (read from its AnimData.xml) and an entry to public/adventure/species.json made from
// the base's (or from a skin of the base already there).
// Run: node scripts/import-pmd-variants.js <SpriteCollab checkout> <variants.json>
//   variants.json: [{ "id": "0474-0001", "path": "sprite/0474/0001", "base": "porygonz", "form": "Altcolor" }, ...]
//   (id: the dex the game will know it by; path: its folder in the checkout; base: the roster key of its Pokémon; form: its name)
// A variant already there (same dex, or a skin of the same base with the same name) is left as it is.
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const SPRITES = path.join(ROOT, 'public', 'assets', 'sprites');
const SPECIES_FILE = path.join(ROOT, 'public', 'adventure', 'species.json');
const ANIMS_FILE = path.join(ROOT, 'public', 'adventure', 'anims.json');

const slug = s => s.toLowerCase().replace(/[^a-z0-9]/g, '');

/**
 * Reads a SpriteCollab AnimData.xml into the game's animation table (as anims.json keeps it): only the animations whose sheet is there.
 * @param {string} xml the file's text
 * @param {(file: string) => boolean} hasSheet whether a sheet (e.g. 'Walk-Anim.png') is in the folder
 * @returns {{ shadowSize: number, anims: object }} each animation: { w, h, durations, rush, hit, ret, file, copyOf? }
 */
function readAnimData(xml, hasSheet) {
  const num = (block, tag) => { const m = block.match(new RegExp(`<${tag}>(-?\\d+)</${tag}>`)); return m ? +m[1] : null; };
  const own = {}, order = [];   // (order: [name, the animation it is drawn as, or null], as the file lists them)
  for (const [, block] of xml.matchAll(/<Anim>([\s\S]*?)<\/Anim>/g)) {
    const name = block.match(/<Name>(\w+)<\/Name>/)[1], copyOf = block.match(/<CopyOf>(\w+)<\/CopyOf>/)?.[1] || null;
    order.push([name, copyOf]);
    if (copyOf) continue;
    own[name] = {
      w: num(block, 'FrameWidth'), h: num(block, 'FrameHeight'),
      durations: [...block.matchAll(/<Duration>(\d+)<\/Duration>/g)].map(m => +m[1]),
      rush: num(block, 'RushFrame'), hit: num(block, 'HitFrame'), ret: num(block, 'ReturnFrame'), file: `${name}-Anim.png`,
    };
  }
  const anims = {};
  for (const [name, of] of order) {
    const drawn = own[of || name];
    if (drawn && hasSheet(drawn.file)) anims[name] = of ? { ...drawn, copyOf: of } : drawn;
  }
  return { shadowSize: num(xml, 'ShadowSize') ?? 1, anims };
}

function main() {
  const [checkout, listFile] = process.argv.slice(2);
  if (!checkout || !listFile) { console.error('usage: node scripts/import-pmd-variants.js <SpriteCollab checkout> <variants.json>'); process.exit(1); }
  const variants = JSON.parse(fs.readFileSync(listFile, 'utf8'));
  const species = JSON.parse(fs.readFileSync(SPECIES_FILE, 'utf8')), anims = JSON.parse(fs.readFileSync(ANIMS_FILE, 'utf8'));
  const entries = Object.values(species);
  let added = 0;
  for (const v of variants) {
    const src = path.join(checkout, v.path);
    const template = species[v.base] || entries.find(e => e.skinOf === v.base);
    const known = anims[v.id] || entries.some(e => e.skinOf === v.base && slug(e.skin || '') === slug(v.form));
    if (known) { console.log(`skip ${v.id} ${v.base} ${v.form}: already there`); continue; }
    if (!template) { console.log(`skip ${v.id}: no data for ${v.base} to copy`); continue; }
    if (!fs.existsSync(path.join(src, 'AnimData.xml'))) { console.log(`skip ${v.id}: no AnimData.xml in ${src}`); continue; }
    const table = readAnimData(fs.readFileSync(path.join(src, 'AnimData.xml'), 'utf8'), f => fs.existsSync(path.join(src, f))), idle = table.anims.Idle;
    if (!idle) { console.log(`skip ${v.id}: no Idle animation`); continue; }
    // the sheets: AnimData.xml and every PNG of the folder (not its sub-folders: those are other variants)
    const out = path.join(SPRITES, v.id);
    fs.mkdirSync(out, { recursive: true });
    for (const f of fs.readdirSync(src)) if (f === 'AnimData.xml' || f.endsWith('.png')) fs.copyFileSync(path.join(src, f), path.join(out, f));
    anims[v.id] = table;
    const key = slug(template.name) + slug(v.form);
    species[key] = {
      ...template, key, dex: v.id, skinOf: v.base, from: template.from || v.base, skin: v.form, faces: [], pmd: true, shiny: false,
      idleH: idle.h, icon: { file: `assets/sprites/${v.id}/Idle-Anim.png`, w: idle.w, h: idle.h },
    };
    added++;
    console.log(`added ${key} (${v.id}): ${Object.keys(table.anims).length} animations`);
  }
  if (!added) return console.log('nothing new');
  fs.writeFileSync(SPECIES_FILE, JSON.stringify(species));
  fs.writeFileSync(ANIMS_FILE, JSON.stringify(anims));
  console.log(`${added} variants added`);
}

module.exports = { readAnimData };
if (require.main === module) main();
