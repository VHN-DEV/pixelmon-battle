// Puts sheets whose drawing is right and whose colours are off into the colours of the official pictures (Pokémon HOME's, from PokeAPI),
// colour by colour: not a pixel of the drawing moves.
//
//   Kyurem          its body was a brownish grey; the shiny's a greenish one, its ice violet
//   Black Kyurem    the shiny's ice, violet as well
//   White Kyurem    its ice was sage green and its body beige, as on its Black 2 and White 2 sprite; the shiny's ice a deep blue
//   Ultra Necrozma  its portraits were brown: gold, as its body is (jhony-ryu-megas.js)
//
// The Classic skins of Kyurem (0646-0101 to 0646-0103) keep the old colours. The engine looks for some of these: patches 17-turbine-glow
// (White Kyurem's turbine and ice) and 92-legends-aura (PB_KYUREM_ICE).
//
// Run from the repository root, also after these sheets were fetched anew: node tools/sprites/official-colours.js   (again: nothing changes)
const fs = require('node:fs');
const path = require('node:path');
const { readPng, writePng } = require('./png');

const PUBLIC = path.join(__dirname, '../../public');

/** The shiny's ice, of Kyurem and of Black Kyurem, light to dark. */
const SHINY_ICE = {
  '211,211,235': [231, 238, 252],
  '192,177,218': [199, 211, 241],
  '152,134,182': [150, 171, 214],
  '80,75,103': [74, 86, 122],
};

const WHITE_KYUREM = {
  ...{ '176,200,184': [178, 222, 238], '136,152,144': [130, 180, 204], '80,96,96': [66, 104, 122] }, // its ice
  ...{ '184,176,152': [180, 183, 188], '144,136,120': [144, 148, 155], '96,96,96': [100, 103, 110], '48,48,40': [46, 48, 54] }, // its body
};
const WHITE_KYUREM_SHINY = { '138,192,237': [199, 215, 243], '132,148,230': [148, 173, 216], '126,123,212': [80, 94, 134] };

/** What was which colour, by the folder in public/ and the files of it. */
const PLANS = [
  { of: 'assets/sprites/0646', files: /-Anim\.png$/, to: { '160,152,152': [156, 159, 164], '136,128,128': [131, 134, 139], '104,96,96': [100, 103, 108] } },
  {
    of: 'baked2/shiny/0646',
    to: {
      ...SHINY_ICE,
      ...{ '213,242,240': [231, 238, 252], '175,213,228': [199, 211, 241] }, // (some of its ice was the normal one's)
      ...{ '108,126,126': [96, 126, 139], '93,105,105': [76, 102, 114], '69,81,81': [54, 77, 86], '40,49,48': [33, 47, 54] },
    },
  },
  ...['0646-0001', '0646-0007'].map((dex) => ({ of: `baked2/shiny/${dex}`, to: SHINY_ICE })),
  ...['0646-0002', '0646-0006'].flatMap((dex) => [
    { of: `assets/sprites/${dex}`, files: /-Anim\.png$/, to: WHITE_KYUREM },
    { of: `baked2/shiny/${dex}`, to: WHITE_KYUREM_SHINY },
  ]),
  {
    of: 'assets/portraits',
    files: /^0800-0003_/,
    to: {
      ...{ '244,242,226': [253, 252, 243], '242,227,151': [255, 249, 150], '220,201,150': [243, 228, 158] }, // its white, and that in shade
      ...{ '214,181,109': [253, 220, 74], '188,149,73': [226, 182, 36], '171,113,45': [184, 134, 12], '125,82,39': [120, 86, 4] },
    },
  },
]; // prettier-ignore

for (const { of, files = /\.png$/, to } of PLANS) {
  const names = fs.readdirSync(path.join(PUBLIC, of)).filter((name) => files.test(name));
  let changed = 0;
  for (const name of names) {
    const file = path.join(PUBLIC, of, name), img = readPng(file), { data } = img; // prettier-ignore
    let isChanged = false;
    for (let i = 0; i < data.length; i += 4) {
      const now = data[i + 3] && to[data.subarray(i, i + 3).join()];
      if (now) (data.set(now, i), (isChanged = true));
    }
    if (isChanged) (writePng(file, img), changed++);
  }
  console.log(`${of}: ${changed} of ${names.length} pictures`);
}
