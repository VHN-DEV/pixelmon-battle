// The battle cards' pictures (src/offline/js/main.js cardArt): the animated Gen 5 sprites, front view, one a Pokémon's dex, as
// public/assets/cards/<dex>.gif, and shiny/<dex>.gif for those the game has a shiny of. Black and White's own for generations 1-5, the
// Smogon Sprite Project's in the same style after; from Pokémon Showdown, else from PokeAPI's set in that style (docs/ghi-cong.md credits both).
// One that nobody has drawn moving gets Showdown's still picture in that style, <dex>.png; a look nobody has drawn at all (most skins) gets no
// file: the run lists those, and skin-cards.js, alcremie-cards.js and tandemaus-cards.js make them after it, out of their Pokémon's. The Gigantamax forms a
// card offers are drawn in this style, by the same people, but do not move: <dex>.png, which form-art.js shows with movement of its own.
//
// Run from the repository root: node tools/sprites/card-art.js      (fetches only the files not there yet)
const fs = require('node:fs');
const path = require('node:path');

const PUBLIC = path.join(__dirname, '..', '..', 'public');
const CARDS = path.join(PUBLIC, 'assets', 'cards');
const SHOWDOWN = 'https://play.pokemonshowdown.com/sprites/';
// PokeAPI's files go by number; this list has them by Showdown's names
const POKEAPI_INDEX = 'https://vhn-dev.github.io/pokemon/client/pokeapi/index.json';
const DOWNLOADS_AT_ONCE = 12;

const toId = (text) => text.toLowerCase().replace(/[^a-z0-9]/g, '');

/** Our names of forms that Showdown names otherwise. */
const FORM_NAMES = {
  midday: '',
  p: '', // (a skin's key: SpriteCollab's drawing of the same look)
  totem: '',
  mtotem: '', // (kommooMtotem)
  tealmask: '',
  alolatotem: 'alola',
  female: 'f',
  alternatefemale: 'f',
  crownedsword: 'crowned',
  crownedshield: 'crowned',
  icerider: 'ice',
  shadowrider: 'shadow',
  sand: 'sandy',
  savannah: 'savanna',
};
/** Pokémon whose name does not tell which form they are. */
const BY_KEY = {
  lycanrocM: 'lycanroc-midnight',
  gastrodonAP: 'gastrodon-east',
  minior: 'minior-meteor',
  meowsticmega: 'meowstic-mmega',
  tatsugirimega: 'tatsugiri-curlymega',
  tatsugirimegastretchy: 'tatsugiri-stretchymega',
  tatsugirimegadroopy: 'tatsugiri-droopymega',
  miniorred: 'minior',
  maushold: 'maushold-four',
  mausholdthree: 'maushold',
  wishiwashi: 'wishiwashi-school', // (it fights as the school: main.js SIGS.wishiwashi)
  pichuspiky: 'pichu-spikyeared',
  taurospaldea: 'tauros-paldeacombat',
  basculinblue: 'basculin-bluestriped',
  basculinwhite: 'basculin-whitestriped',
};
/** The forms the engine turns a Pokémon into in battle that megasOf does not name, by their dex, for the cards that offer them. */
const BATTLE_FORMS = {
  '0003g': 'venusaur-gmax',
  '0006g': 'charizard-gmax',
  '0009g': 'blastoise-gmax',
  '0094g': 'gengar-gmax',
  '0658a': 'greninja-ash',
  '0801ms': 'magearna-silvermega',
};
/** Their shiny files have the normal colours, unlike the game's shinies: not taken, so the card shows the game's own shiny picture. */
const NOT_SHINY = new Set([
  'pangoro',
  'honedge',
  'inkay',
  'malamar',
  'castform-sunny',
  'castform-rainy',
  'castform-snowy',
  'minior-meteor',
]);

/**
 * Showdown's name for a Pokémon's look, whether or not it has a sprite of it. A form is named in the brackets of its name; a skin
 * only by its key, so one nobody else has (…altcolor) gives a name that no file goes by.
 * @param {{ key: string, name: string, skinOf?: string }} pokemon
 */
function spriteName({ key, name, skinOf }) {
  if (BY_KEY[key]) return BY_KEY[key];
  const [, species, bracket = ''] = name.match(/^(.*?)(?: \((.+)\))?$/);
  const base = toId(species);
  let form = skinOf ? key.toLowerCase().slice(base.length) : toId(bracket).replace(/(skytemple|alternate|mask)$/, '');
  form = form
    .replace(/gigantamax$/, 'gmax')
    .replace(/cap$/, '')
    .replace(/creamstrawberrysweet$/, 'cream')
    .replace(/swirlstrawberrysweet$/, 'swirl');
  form = FORM_NAMES[form] ?? form;
  return form ? `${base}-${form}` : base;
}

/** The Mega Evolutions the engine has for a Pokémon of the roster: [dex, Showdown's name] of each. Its X, Y and Z end their dex. */
function megasOf({ name, bond, megaLabel, megaDex, altMegaDex }) {
  const form = `${toId(name.replace(/ \(.*/, ''))}-${megaLabel === 'Primal' ? 'primal' : 'mega'}`;
  return [!bond && megaDex, altMegaDex]
    .filter((dex) => dex && !BATTLE_FORMS[dex])
    .map((dex) => [dex, `${form}${/[xyz]$/.exec(dex) || ''}`]);
}

async function get(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  return response;
}

/** Where each sprite is: Showdown's name -> URL, normal and shiny; and the still ones. */
async function findSprites() {
  const index = await (await get(POKEAPI_INDEX)).json();
  const listed = async (folder) => {
    const { base, files } = index[folder];
    const urls = new Map(Object.entries(files).map(([name, file]) => [name, base + file]));
    const page = await (await get(`${SHOWDOWN}${folder}/`)).text();
    for (const [, name] of page.matchAll(/href="\.\/([a-z0-9-]+)\.gif"/g)) urls.set(name, `${SHOWDOWN}${folder}/${name}.gif`);
    return urls;
  };
  const [normal, shiny] = await Promise.all([listed('gen5ani'), listed('gen5ani-shiny')]);
  const stillOnes = async (folder) => {
    const page = await (await get(`${SHOWDOWN}${folder}/`)).text();
    return new Map([...page.matchAll(/href="\.\/([a-z0-9-]+)\.png"/g)].map(([, name]) => [name, `${SHOWDOWN}${folder}/${name}.png`]));
  };
  const [still, stillShiny] = await Promise.all([stillOnes('gen5'), stillOnes('gen5-shiny')]);
  // (its skin in the colours of the shiny one)
  normal.set('magearna-silver', shiny.get('magearna'));
  normal.set('magearna-silvermega', shiny.get('magearna-mega'));
  return { normal, shiny, still, stillShiny };
}

/** Every Pokémon of the game, forms and skins too, the first of each dex. */
function readPokemon() {
  const read = (file) => Object.values(JSON.parse(fs.readFileSync(path.join(PUBLIC, file), 'utf8')));
  const byDex = new Map();
  for (const pokemon of [...read('roster.json'), ...read('adventure/species.json')])
    if (!byDex.has(pokemon.dex)) byDex.set(pokemon.dex, pokemon);
  return [...byDex.values()];
}

async function main() {
  const sprites = await findSprites();
  const shinyDex = JSON.parse(fs.readFileSync(path.join(PUBLIC, 'shiny.json'), 'utf8')).dex;
  const jobs = [];
  const without = [];
  const all = readPokemon();
  const looks = [
    ...all.map((pokemon) => [pokemon.dex, spriteName(pokemon), pokemon.key]),
    ...all.flatMap(megasOf),
    ...Object.entries(BATTLE_FORMS),
  ];
  for (const [dex, name, key = name] of looks) {
    if (BATTLE_FORMS[dex]?.endsWith('-gmax')) {
      jobs.push([`${SHOWDOWN}gen5/${name}.png`, `${dex}.png`], [`${SHOWDOWN}gen5-shiny/${name}.png`, `shiny/${dex}.png`]);
      continue;
    }
    const moves = sprites.normal.has(name);
    const [normal, shiny, type] = moves ? [sprites.normal, sprites.shiny, 'gif'] : [sprites.still, sprites.stillShiny, 'png'];
    if (!normal.has(name)) without.push(key);
    else jobs.push([normal.get(name), `${dex}.${type}`]);
    if (shiny.has(name) && !NOT_SHINY.has(name) && (shinyDex[dex]?.how ?? 'none') !== 'none')
      jobs.push([shiny.get(name), `shiny/${dex}.${type}`]);
  }
  fs.mkdirSync(path.join(CARDS, 'shiny'), { recursive: true });
  const wanted = jobs.filter(([, file]) => !fs.existsSync(path.join(CARDS, file)));
  const failed = [];
  const download = async () => {
    for (let job; (job = wanted.pop());) {
      const [url, file] = job;
      try {
        const bytes = Buffer.from(await (await get(url)).arrayBuffer());
        if (!['GIF', '\x89PN'].includes(bytes.toString('latin1', 0, 3))) throw new Error(`${url}: not a picture`);
        fs.writeFileSync(path.join(CARDS, file), bytes);
      } catch (error) {
        failed.push(error.message);
      }
    }
  };
  await Promise.all(Array.from({ length: DOWNLOADS_AT_ONCE }, download));
  console.log(`${jobs.length} pictures wanted, ${failed.length} failed`, failed.slice(0, 10));
  console.log(`${without.length} looks nobody has drawn: ${without.join(' ')}`);
  if (failed.length) process.exitCode = 1;
}

if (require.main === module) main();

module.exports = { spriteName };
