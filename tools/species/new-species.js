// Adds the Pokémon and forms the game lacked beside poke2darena.com's (2026-12-22, docs/poke2darena.md) to public/adventure/species.json,
// with their shiny entry (public/shiny.json), portraits and real height (engine patch 02-mon-size, heights.js). An entry already there
// is made again. Their sheets come first: tools/sprites/showdown.js and site-sheets.js; Totem Pokémon and the starters of Let's Go use their species' own.
//
// Run from the repository root: node tools/species/new-species.js <folder> [id ...]      (only those; without any, all of them)
//   folder: pokedex.json and learnsets.json (play.pokemonshowdown.com/data), portraits/<dex>_<Face>.png and shiny_<dex>_<Face>.png
//   (SpriteCollab's)
// Default moves: the rule of set-defaults.js, for these entries only (it would choose again for every Pokémon). A skin keeps its base's.
'use strict';

const fs = require('fs');
const path = require('path');
const { readPng } = require('../sprites/png');
const { SPRITES } = require('../sprites/showdown');
const { SITE_SHEETS } = require('../sprites/site-sheets');
const { pickDefaults, moveRarity } = require('./set-defaults');

const PUBLIC = path.join(__dirname, '..', '..', 'public');
const SPECIES_FILE = path.join(PUBLIC, 'adventure', 'species.json');
const SHINY_FILE = path.join(PUBLIC, 'shiny.json');
const HEIGHTS_FILE = path.join(__dirname, '..', '..', 'engine', 'patches', '02-mon-size', 'heights.js');
const FACES = ['Normal', 'Determined', 'Pain'];
const slug = (text) => text.toLowerCase().replace(/[^a-z0-9]/g, '');

// from: the ranked fighter (public/roster.json) whose build and voice the engine gives it, as every species.json Pokémon has.
// over: px its idle sprite shows over its head (wings, an arm, spikes), which are no part of a Pokédex height.
// stands: m, where it stands less tall than its Pokédex height (docs/battle/kich-thuoc.csv).
/** New species, by Showdown's name. */
const SPECIES = {
  simisear: { from: 'simipour' },
  blitzle: { from: 'zebstrika' },
  throh: { from: 'hariyama', over: 7 },
  tirtouga: { from: 'carracosta' },
  shelmet: { from: 'wormadam' },
  trumbeak: { from: 'swellow' },
  gumshoos: { from: 'raticate' },
  shiinotic: { from: 'whimsicott' },
  coalossal: { from: 'golemAG' },
  mrrime: { from: 'mrmime' },
  wochien: { from: 'gastrodonAP' },
  chienpao: { from: 'persian' },
  oranguru: { from: 'slakingNM', stands: 1.05 },
  zarude: { from: 'rillaboomL' },
  squawkabilly: { from: 'swellow' },
  maschiff: { from: 'mightyenaH' },
  mabosstiff: { from: 'mightyenaH' },
  shroodle: { from: 'raticate' },
  brambleghast: { from: 'whimsicott' },
  toedscruel: { from: 'dugtrio' },
  klawf: { from: 'crabominable', stands: 1 },
  rabsca: { from: 'shedinjaNM' },
  flamigo: { from: 'swanna' },
  okidogi: { from: 'pangoro', over: 15 },
  ironboulder: { from: 'terrakion' },
  ironcrown: { from: 'virizion', over: 12 },
  gimmighoul: { from: 'mimikyu' },
  stunfiskgalar: { from: 'dugtrio', stands: 0.45 }, // (0.7 m long)
};
/** Forms that fight as themselves: base, the game's key of their species; moves: those only the form has; first: those its default set
 *  starts with; ability: the hidden one, where only that sets it apart; isSecond: a Mega of one the engine already has another of (engine
 *  patch 42-new-forms). */
const FORMS = {
  'beedrill-mega': { base: 'beedrill', form: 'Mega', over: 12 },
  'pidgeot-mega': { base: 'pidgeot', form: 'Mega' },
  'staraptor-mega': { base: 'staraptor', form: 'Mega' },
  'barbaracle-mega': { base: 'barbaracle', form: 'Mega' },
  'victreebel-mega': { base: 'victreebel', form: 'Mega' },
  'starmie-mega': { base: 'starmie', form: 'Mega' },
  'pinsir-mega': { base: 'pinsir', form: 'Mega' },
  'meganium-mega': { base: 'meganium', form: 'Mega' },
  'feraligatr-mega': { base: 'feraligatrD', key: 'feraligatrmega', form: 'Mega', over: 28 },
  'heracross-mega': { base: 'heracross', form: 'Mega', over: 35 },
  'garchomp-mega': { base: 'garchomp', form: 'Mega', isSecond: true },
  'heatran-mega': { base: 'heatran', form: 'Mega' },
  'emboar-mega': { base: 'emboar', form: 'Mega', over: 24 },
  'audino-mega': { base: 'audino', form: 'Mega' },
  'scolipede-mega': { base: 'scolipede', form: 'Mega' },
  'chandelure-mega': { base: 'chandelure', form: 'Mega' },
  'golurk-mega': { base: 'golurk', form: 'Mega' },
  'chesnaught-mega': { base: 'chesnaughtM8N', key: 'chesnaughtmega', form: 'Mega', over: 12 },
  'pyroar-mega': { base: 'pyroar', form: 'Mega' },
  'malamar-mega': { base: 'malamar', form: 'Mega' },
  'scovillain-mega': { base: 'scovillain', form: 'Mega' },
  'glimmora-mega': { base: 'glimmora', form: 'Mega' },
  'baxcalibur-mega': { base: 'baxcalibur', form: 'Mega', over: 25 },
  'meowstic-mmega': { base: 'meowstic', form: 'Mega' },
  'lucario-megaz': { base: 'lucario', form: 'Mega Z', isSecond: true },
  'ampharos-mega': { base: 'ampharos', form: 'Mega' },
  'scizor-mega': { base: 'scizorJJ', key: 'scizormega', form: 'Mega' },
  'salamence-mega': { base: 'salamence', form: 'Mega', over: 5 },
  'abomasnow-mega': { base: 'abomasnow', form: 'Mega', over: 5 },
  'mewtwo-megax': { base: 'mewtwo', form: 'Mega X' },
  'necrozma-duskmane': { base: 'necrozma', form: 'Dusk Mane', moves: ['Sunsteel Strike', 'Iron Head', 'Metal Claw'], over: 9 },
  'necrozma-dawnwings': { base: 'necrozma', form: 'Dawn Wings', moves: ['Moongeist Beam', 'Shadow Ball', 'Shadow Claw'] },
  'calyrex-ice': {
    base: 'calyrex',
    form: 'Ice Rider',
    from: 'gogoat',
    moves: ['Icicle Crash', 'Icicle Spear', 'High Horsepower', 'Close Combat', 'Blizzard'],
  },
  'calyrex-shadow': {
    base: 'calyrex',
    form: 'Shadow Rider',
    from: 'gogoat',
    moves: [
      'Shadow Ball',
      'Hex',
      'Phantom Force',
      'Night Shade',
      'Dark Pulse',
      'Nasty Plot',
      'Confuse Ray',
      'Will-O-Wisp',
      'Pain Split',
      'Double Kick',
    ],
    first: ['Shadow Ball', 'Psychic', 'Dark Pulse'],
  },
  'darmanitan-galarzen': { base: 'darmanitangalar', key: 'darmanitangalarzen', form: 'Galar Zen' },
  'terapagos-stellar': { base: 'terapagos', form: 'Stellar' },
  // (Terastallized, with each of its masks; main.js SIGS.ogerpon)
  'ogerpon-tealtera': { base: 'ogerpon', form: 'Teal Tera' },
  'ogerpon-wellspringtera': { base: 'ogerponwellspring', form: 'Wellspring Tera', key: 'ogerponwellspringtera' },
  'ogerpon-hearthflametera': { base: 'ogerponhearthflame', form: 'Hearthflame Tera', key: 'ogerponhearthflametera' },
  'ogerpon-cornerstonetera': { base: 'ogerponcornerstone', form: 'Cornerstone Tera', key: 'ogerponcornerstonetera' },
  'oinkologne-f': { base: 'oinkologne', form: 'Female' },
  'squawkabilly-yellow': { base: 'squawkabilly', form: 'Yellow', ability: 'Sheer Force' },
  'squawkabilly-white': { base: 'squawkabilly', form: 'White', ability: 'Sheer Force' },
};
/** The same Pokémon looking different (Pikachu's caps, Furfrou's trims): base, its key; skin, the look's name; dex: the sprite id of one
 *  whose sheets are its base's in other colours; isAlike: nothing but a mark under its foot is different, it is drawn as its base. */
const SKINS = {
  ...Object.fromEntries(
    ['Original', 'Hoenn', 'Sinnoh', 'Unova', 'Kalos', 'Alola', 'Partner', 'World'].map((cap) => [
      `pikachu-${cap.toLowerCase()}`,
      { base: 'pikachu', skin: `${cap} Cap` },
    ]),
  ),
  'pikachu-rockstar': { base: 'pikachu', skin: 'Rock Star', over: 14 },
  'pikachu-belle': { base: 'pikachu', skin: 'Belle', over: 13 },
  'pikachu-popstar': { base: 'pikachu', skin: 'Pop Star', over: 13 },
  'pikachu-phd': { base: 'pikachu', skin: 'PhD', over: 9 },
  ...Object.fromEntries(
    ['Heart', 'Star', 'Diamond', 'Debutante', 'Matron', 'Dandy', 'La Reine', 'Pharaoh'].map((trim) => [
      `furfrou-${slug(trim)}`,
      { base: 'furfrou', skin: trim },
    ]),
  ),
  'squawkabilly-blue': { base: 'squawkabilly', skin: 'Blue' },
  'zarude-dada': { base: 'zarude', skin: 'Dada' },
  'dudunsparce-threesegment': { base: 'dudunsparce', skin: 'Three-Segment', stands: 2.7 }, // (4.5 m long: its head as large as the other's)
  // (a Mega wears the look its Pokémon wore, by the name of their skins: main.js inSkin; tools/sprites/tatsugiri-megas.js draws these)
  'tatsugiri-stretchymega': { base: 'tatsugirimega', skin: 'Stretchy', dex: '0978-0004' },
  'tatsugiri-droopymega': { base: 'tatsugirimega', skin: 'Droopy', dex: '0978-0005' },
  'sinistea-antique': { base: 'sinistea', skin: 'Antique', isAlike: true },
  'polteageist-antique': { base: 'polteageist', skin: 'Antique', isAlike: true },
  'poltchageist-artisan': { base: 'poltchageist', skin: 'Artisan', isAlike: true },
  'sinistcha-masterpiece': { base: 'sinistcha', skin: 'Masterpiece', isAlike: true },
};
/** A skin's own look of the Mega the engine gives its Pokémon: the skin's key, by Showdown's name of that Mega. */
const MEGA_LOOKS = { 'magearna-originalmega': 'magearnaoriginal' };
/** Alola's Totem Pokémon: their species, larger (Showdown's height of each). Their sheets are its own: engine patch 42-new-forms. */
const TOTEMS = [
  'raticatealola',
  'marowakalola',
  'gumshoos',
  'vikavolt',
  'ribombee',
  'araquanid',
  'lurantis',
  'togedemaru',
  'mimikyu',
  'kommooM',
  'salazzle',
];
/** Forms that look exactly as their species, with stats or an ability of their own; dex: the sprite id of one of another size, whose
 *  sheets are its species' (engine patch 42-new-forms, as for the Totem Pokémon). */
const LOOKALIKES = {
  pikachustarter: { base: 'pikachu', form: 'Starter' },
  eeveestarter: { base: 'eevee', form: 'Starter' },
  rockruffdusk: { base: 'rockruff', form: 'Own Tempo' },
  gourgeistsmall: { base: 'gourgeist', form: 'Small', dex: '0711-0001' },
  gourgeistlarge: { base: 'gourgeist', form: 'Large', dex: '0711-0002' },
  gourgeistsuper: { base: 'gourgeist', form: 'Super', dex: '0711-0003' },
};

const generation = (num) => [151, 251, 386, 493, 649, 721, 809, 905, 1025].findIndex((last) => num <= last) + 1;

/** The first frame of a front sheet: its height in px, and the size of its frame. */
function idleOf(dex, anims) {
  const { w, h } = anims[dex].anims.Idle,
    { width, data } = readPng(path.join(PUBLIC, 'assets/sprites', dex, 'Idle-Anim.png')),
    rows = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (data[(y * width + x) * 4 + 3]) rows.push(y);
  return { w, h, tall: Math.max(...rows) - Math.min(...rows) + 1 };
}

/** Puts lines in one of heights.js's tables where their dex belongs (the tables go up by dex), over the older ones of that dex. */
function setHeights(lines) {
  let text = fs.readFileSync(HEIGHTS_FILE, 'utf8');
  const start = text.indexOf('var PB_SIZE = {'),
    end = text.indexOf('\n};', start),
    order = ([, dex]) => (/^'/.test(dex) ? [1, dex] : [0, dex.padStart(5)]);
  const table = text.slice(start, end).split('\n'),
    dexOf = (line) => line.match(/^ {2}('[^']+'|\d+):/);
  for (const [dex, value] of lines) {
    const line = `  ${/^[1-9]\d*$/.test(dex) ? dex : `'${dex}'`}: ${value}`,
      mine = order(dexOf(line)),
      kept = table.findIndex((l) => dexOf(l)?.[1] === dexOf(line)[1]);
    if (kept >= 0) table[kept] = line;
    else {
      const after = table.findIndex((l) => dexOf(l) && order(dexOf(l)).join() > mine.join());
      table.splice(after < 0 ? table.length : after, 0, line);
    }
  }
  text = text.slice(0, start) + table.join('\n') + text.slice(end);
  fs.writeFileSync(HEIGHTS_FILE, text);
}

function main(folder, ids) {
  const wanted = (table) => Object.entries(table).filter(([id]) => !ids.length || ids.includes(id));
  const read = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
  const dexData = read(path.join(folder, 'pokedex.json')),
    learnsets = read(path.join(folder, 'learnsets.json'));
  const species = read(SPECIES_FILE),
    roster = Object.fromEntries(read(path.join(PUBLIC, 'roster.json')).map((entry) => [entry.key, entry])),
    shiny = read(SHINY_FILE),
    anims = read(path.join(PUBLIC, 'adventure/anims.json'));
  const heights = [],
    sizes = require('vm').runInNewContext(`${fs.readFileSync(HEIGHTS_FILE, 'utf8')};PB_SIZE`),
    mine = [],
    startsWith = {}; // by key: the moves its default set starts with

  // every move by name, as most Pokémon have it (the engine has several of some, one a fighter's own); one of our own that a single
  // species has is acted in poses only that one's sheets have (Scolipede's Poison Tail): nobody else gets it
  const seen = {},
    moves = {};
  for (const { num, pool = [] } of [...Object.values(roster), ...Object.values(species)])
    for (const move of pool) {
      const known = ((seen[move.name] ||= {})[move.id] ||= { move, times: 0, users: new Set() });
      known.times++;
      known.users.add(num);
    }
  const isShared = ({ move, users }) => !move.id.startsWith('pb') || users.size > 1;
  for (const [name, all] of Object.entries(seen))
    moves[slug(name)] = Object.values(all)
      .filter(isShared)
      .sort((a, b) => b.times - a.times)[0]?.move;
  const byName = (a, b) => (a.name < b.name ? -1 : 1);
  const learned = (id) => {
    const own = Object.keys(learnsets[id]?.learnset || {}),
      { prevo } = dexData[id];
    return prevo ? [...own, ...learned(slug(prevo))] : own;
  };

  /** The portraits there are of it, put in place. */
  const faces = (dex, isShiny) =>
    FACES.filter((face) => {
      const file = path.join(folder, 'portraits', `${isShiny ? 'shiny_' : ''}${dex}_${face}.png`);
      if (!fs.existsSync(file)) return false;
      fs.copyFileSync(file, path.join(PUBLIC, isShiny ? 'baked2/shiny/portraits' : 'assets/portraits', `${dex}_${face}.png`));
      return true;
    });
  const facts = ({ types, baseStats, weightkg, abilities, evos }) => ({
    types: types.map((type) => type.toLowerCase()),
    stats: baseStats,
    weight: weightkg,
    ability: abilities[0].replace(/ \(.*/, ''),
    abilityDesc: '',
    nfe: !!evos,
  });
  const add = (entry) => {
    species[entry.key] = { ...entry, mega: null, adventure: false, pmd: true, shiny: false };
    mine.push(entry.key);
  };
  /** What a Showdown sprite gives an entry, and its shiny look and height. */
  const drawn = (id, over = 0, stands) => {
    const { dex } = SPRITES[id] || SITE_SHEETS[id],
      { w, h, tall } = idleOf(dex, anims),
      { heightm } = dexData[slug(id)] || dexData[id.split('-')[0]]; // (a trim of Furfrou's has no entry)
    // (its height is its head's: over it, the sprite shows more)
    const note = stands ? ` // stands ${stands} m` : over ? ` // ${heightm} m to its head` : '';
    heights.push([dex, `[${+(((stands || heightm) * tall) / (tall - over)).toFixed(2)}, ${tall}],${note}`]);
    if (fs.existsSync(path.join(PUBLIC, 'baked2/shiny', `${dex}.json`)))
      shiny.dex[dex] = { how: 'sprite + portrait', from: 'play.pokemonshowdown.com', faces: faces(dex, true) };
    return { dex, faces: faces(dex), idleH: h, idleVis: tall, icon: { file: `assets/sprites/${dex}/Idle-Anim.png`, w, h } };
  };
  /** What a base's sheets in other colours give an entry: the base's size. */
  const recoloured = (dex, parent) => {
    heights.push([dex, `[${sizes[parent.dex].join(', ')}],`]);
    shiny.dex[dex] = { how: 'sprite + portrait', from: parent.dex, faces: faces(dex, true) };
    return { dex, faces: faces(dex), icon: { ...parent.icon, file: `assets/sprites/${dex}/Idle-Anim.png` } };
  };
  /** A species' entry without what belongs to the Adventure or to its own forms. */
  const baseOf = (key) => {
    const { evolvesTo, evolveLevel, evolveItem, evolveHow, catchRate, legend, credit, gmax, bond, altMega, ...base } =
      roster[key] || species[key];
    return { ...base, from: roster[key] ? key : base.from };
  };

  for (const [id, { from, over, stands }] of wanted(SPECIES)) {
    const { name, num } = dexData[id],
      pool = [...new Set(learned(id))]
        .map((move) => moves[move])
        .filter(Boolean)
        .sort(byName);
    // (a region's own form is a card of its own, "Stunfisk (Galar)")
    add({
      key: id,
      name: name.replace(/-(Galar)$/, ' ($1)'),
      num,
      gen: generation(num),
      ...facts(dexData[id]),
      ...drawn(id, over, stands),
      from,
      pool,
    });
  }
  for (const [id, { base, form, key = slug(base + form), from, moves: more = [], first, ability, over, isSecond }] of wanted(FORMS)) {
    const parent = baseOf(base),
      extra = more.map((name) => moves[slug(name)]).filter((move) => move && !parent.pool.some((own) => own.name === move.name));
    add({
      key,
      name: `${parent.name.replace(/ \(.+/, '')} (${form})`,
      num: parent.num,
      gen: parent.gen,
      ...facts(dexData[slug(id)]),
      ...(ability && { ability }),
      nfe: false,
      ...drawn(id, over),
      from: from || parent.from,
      pool: [...parent.pool, ...extra].sort(byName),
      ...(isSecond ? { altMegaOf: base } : {}),
    });
    startsWith[key] = first;
  }
  for (const [id, { base, skin, over, stands, dex, isAlike }] of wanted(SKINS)) {
    const parent = baseOf(base),
      look = isAlike ? {} : dex ? recoloured(dex, parent) : drawn(id, over, stands);
    add({ ...parent, key: base + slug(skin), ...look, skinOf: base, skin });
  }
  for (const [id, skin] of wanted(MEGA_LOOKS)) {
    const { dex, faces: megaFaces, idleH, idleVis } = drawn(id);
    Object.assign(species[skin], { megaDex: dex, megaFaces, megaIdleH: idleH, megaIdleVis: idleVis });
  }
  for (const base of TOTEMS.filter((key) => !ids.length || ids.includes(key))) {
    const parent = baseOf(base),
      id = Object.keys(dexData).find((name) => name.endsWith('totem') && dexData[name].num === parent.num),
      dex = `${parent.dex}-t`,
      [metres, px] =
        sizes[parent.dex] ||
        heights
          .find(([own]) => own === parent.dex)[1]
          .match(/[\d.]+/g)
          .map(Number);
    const usual = dexData[id.replace('totem', '')].heightm;
    heights.push([
      dex,
      `[${+((metres * dexData[id].heightm) / usual).toFixed(2)}, ${px}], // Totem: ${dexData[id].heightm} m, not ${usual}`,
    ]);
    shiny.dex[dex] = { how: 'sprite', from: parent.dex, faces: [] };
    add({ ...parent, key: `${base}totem`, dex, faces: [], weight: dexData[id].weightkg, skinOf: base, skin: 'Totem' });
  }
  for (const [id, { base, form, dex }] of wanted(LOOKALIKES)) {
    const parent = baseOf(base);
    add({ ...parent, key: id, name: `${parent.name} (${form})`, ...facts(dexData[id]), nfe: parent.nfe, ...(dex && { dex, faces: [] }) });
    if (!dex) continue;
    heights.push([dex, `[${dexData[id].heightm}, ${sizes[parent.dex][1]}],`]);
    shiny.dex[dex] = { how: 'sprite', from: parent.dex, faces: [] };
  }

  const rarity = moveRarity([...Object.values(roster), ...Object.values(species).filter((entry) => !entry.skinOf)]);
  for (const key of mine) if (!species[key].skinOf) species[key].defaults = pickDefaults(species[key], rarity, startsWith[key]);
  for (const key of mine)
    if (species[key].skinOf && mine.includes(species[key].skinOf)) species[key].defaults = species[species[key].skinOf].defaults;
  fs.writeFileSync(SPECIES_FILE, JSON.stringify(species));
  fs.writeFileSync(SHINY_FILE, JSON.stringify(shiny));
  setHeights(heights);
  for (const key of mine) {
    const { name, skin, dex, types, pool, defaults } = species[key],
      named = defaults.map((own) => pool.find((move) => move.id === own)?.name);
    console.log(`${key}: ${name}${skin ? ` / ${skin}` : ''} ${dex} ${types.join('/')}, ${pool.length} moves: ${named.join(', ')}`);
  }
}

module.exports = { TOTEMS };
if (require.main === module) main(process.argv[2], process.argv.slice(3));
