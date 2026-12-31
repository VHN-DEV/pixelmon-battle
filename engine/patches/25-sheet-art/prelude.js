// Engine patch 25-sheet-art: what a Pokémon given the art of another sprite sheet needs (docs/battle/nang-cap-pokemon.md): more poses,
// here, and the sheet's effects, in fx-atlas.js.
//
// A Pokémon that keeps its own sprite can have more poses, kept under a dex of their own (public/baked2/<dex>.json and <dex>/<Pose>.png,
// shiny ones in public/baked2/shiny; the table of their frames in public/adventure/anims.json for a species of species.json, in
// public/assets/sprites/anims.json for a ranked one). As a battle loads its sprite, the poses join it, so a move plays one by its name:
// f.play('FinalSmash'). They need names the engine does not use: an engine move plays any anim of its own it finds (Roar, RearUp,
// Stomp, ...). One named Win is played by itself: by the winner, as the battle ends.

/** Each dex with extra poses: the dex they are kept under. */
const PB_EXTRA_POSES = {
  '0249': '0249s', // Lugia: tools/sprites/lugia-smash.js
  '0249-0001': '0249-0001s', // Shadow Lugia
  '0150': '0150s', // Mewtwo: tools/sprites/mewtwo-smash.js
  '0150-0003': '0150-0003s', // Shadow Mewtwo
  '0150-0002': '0150-0002s', // Mega Mewtwo Y: tools/sprites/mewtwo-megas.js
  '0150-0008': '0150-0008s', // Shadow Mega Mewtwo Y
  '0663': '0663s', // Talonflame: tools/sprites/talonflame-smash.js
  '0025': '0025s', // Pikachu: tools/sprites/pikachu-smash.js
  '0025-f': '0025-fs', // its female
  '0025-0007': '0025-0007s', // Cosplay Pikachu
  '0653': '0653s', // Fennekin: tools/sprites/fennekin-smash.js
  '0654': '0654s', // Braixen: tools/sprites/braixen-smash.js
  '0655': '0655s', // Delphox: tools/sprites/delphox-smash.js
  '0655m': '0655ms', // Mega Delphox
  '0609': '0609s', // Chandelure: tools/sprites/chandelure-smash.js
  '0724': '0724s', // Decidueye: tools/sprites/decidueye-smash.js
  '0009': '0009s', // Blastoise: tools/sprites/blastoise-smash.js
  '0009-0004': '0009-0004s', // its skin
  '0009m': '0009ms', // Mega Blastoise
  '0257': '0257s', // Blaziken: tools/sprites/blaziken-smash.js
  '0257-f': '0257-fs', // its female
  '0257-0002': '0257-0002s', // Alternate Blaziken
  '0257m': '0257ms', // Mega Blaziken
  '0445': '0445s', // Garchomp: tools/sprites/garchomp-smash.js
  '0445-f': '0445-fs', // its female
  '0445-0003': '0445-0003s', // Altcolor Garchomp
  '0445-0003-f': '0445-0003-fs', // its female
  '0445z': '0445zs', // Mega Garchomp
  '0094': '0094s', // Gengar: tools/sprites/gengar-smash.js
  '0094m': '0094ms', // Mega Gengar
  '0094-0001': '0094ms', // Mega Gengar out of the Adventure's species: the same art
  '0303': '0303s', // Mawile: tools/sprites/mawile-smash.js
  '0303-0003': '0303-0003s', // Altcolor Mawile
  '0359': '0359s', // Absol: tools/sprites/absol-smash.js
  '0359-0004': '0359-0004s', // Alternate Absol
  '0359m': '0359ms', // Mega Absol
  '0359-0001': '0359ms', // Mega Absol out of the Adventure's species: the same art
  '0823': '0823s', // Corviknight: tools/sprites/corviknight-smash.js
  '0282': '0282s', // Gardevoir: tools/sprites/gardevoir-smash.js
  '0282m': '0282ms', // Mega Gardevoir
  '0157': '0157s', // Typhlosion: tools/sprites/typhlosion-smash.js
  '0157-0002': '0157-0002s', // Altcolor Typhlosion
  '0157h': '0157hs', // Hisuian Typhlosion
  '0571': '0571s', // Zoroark: tools/sprites/zoroark-smash.js
  '0807': '0807s', // Zeraora: tools/sprites/zeraora-smash.js
  '0448': '0448s', // Lucario: tools/sprites/lucario-smash.js
  '0448-0003': '0448-0003s', // Alternate Lucario
  1006: '1006s', // Iron Valiant: tools/sprites/iron-valiant-smash.js
  '0959': '0959s', // Tinkaton: tools/sprites/tinkaton-smash.js
  '0545': '0545s', // Scolipede: tools/sprites/scolipede-smash.js
  '0428': '0428s', // Lopunny: tools/sprites/lopunny-smash.js
  '0428m': '0428ms', // Mega Lopunny
  '0908': '0908s', // Meowscarada: tools/sprites/meowscarada-smash.js
  '0727': '0727s', // Incineroar: tools/sprites/incineroar-smash.js
  '0405': '0405s', // Luxray: tools/sprites/luxray-smash.js
  '0405-f': '0405s', // its female, the same art
  '0495': '0495s', // Snivy: tools/sprites/snivy-smash.js
  '0254': '0254s', // Sceptile: tools/sprites/sceptile-smash.js
  '0254m': '0254ms', // Mega Sceptile
  '0254-0001': '0254ms', // Mega Sceptile out of the Adventure's species: the same art
  '0509': '0509s', // Purrloin: tools/sprites/purrloin-smash.js
  '0052': '0052s', // Meowth: tools/sprites/meowth-smash.js
  '0052-0001': '0052-0001s', // Alolan Meowth
  '0068': '0068s', // Machamp: tools/sprites/machamp-smash.js
  '0405-0001': '0405-0001s', // Altcolor Luxray
  '0405-0001-f': '0405-0001s',
  '0143': '0143s', // Snorlax: tools/sprites/snorlax-smash.js
  '0143-0002': '0143-0002s', // Altcolor Snorlax
  '0133': '0133s', // Eevee: tools/sprites/eevee-smash.js
  '0133-f': '0133s', // its female, the same art
  '0133-0002': '0133-0002s', // Alternate Eevee
  '0133-0002-f': '0133-0002s',
  '0382-0001': '0382-0001s', // Primal Kyogre: tools/sprites/weather-trio-poses.js
  '0382p': '0382-0001s', // the engine's own, the same art
  '0383-0001': '0383-0001s', // Primal Groudon
  '0383p': '0383-0001s',
  '0579': '0579s', // Reuniclus: tools/sprites/reuniclus-smash.js
  '0097': '0097s', // Hypno: tools/sprites/hypno-smash.js
  '0649': '0649s', // Genesect: tools/sprites/genesect-smash.js
  '0649-0001': '0649-0001s', // with the Douse Drive
  '0649-0002': '0649-0002s', // with the Shock Drive
  '0649-0003': '0649-0003s', // with the Burn Drive
  '0649-0004': '0649-0004s', // with the Chill Drive
};

/**
 * A dex's sprite with its extra poses added.
 * @param {(dex: string, tables: object, from?: string) => Promise<{anims: object}>} load  the engine's sheet loader (Bee)
 * @param {string} dex
 * @param {object} tables  every dex's table of anims
 * @param {string} [from]  the folder they are in, where not the normal ones'
 */
async function pbWithExtraPoses(load, dex, tables, from) {
  // (YFa: the Adventure's tables, which the engine reads only for a battle with a Pokémon of species.json: Primal Kyogre's poses are there)
  const extraPoses = async (extra) => {
    const known = !extra || tables[extra] ? tables : await YFa();
    return known[extra] && load(extra, known, from);
  };
  const [own, more] = await Promise.all([load(dex, tables, from), extraPoses(PB_EXTRA_POSES[dex])]);
  return more ? { ...own, anims: { ...more.anims, ...own.anims } } : own;
}
