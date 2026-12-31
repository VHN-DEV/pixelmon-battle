// The poses from the Smash-style sheets (tools/sprites/mewtwo-smash.js, mewtwo-megas.js, talonflame-smash.js, pikachu-smash.js, fennekin-smash.js,
// braixen-smash.js, delphox-smash.js, decidueye-smash.js, blastoise-smash.js, chandelure-smash.js, blaziken-smash.js, garchomp-smash.js,
// gengar-smash.js, mawile-smash.js, absol-smash.js, corviknight-smash.js, gardevoir-smash.js, typhlosion-smash.js,
// zoroark-smash.js, zeraora-smash.js, lucario-smash.js, iron-valiant-smash.js, tinkaton-smash.js, scolipede-smash.js, lopunny-smash.js, meowscarada-smash.js,
// incineroar-smash.js, luxray-smash.js, purrloin-smash.js, snorlax-smash.js, eevee-smash.js, snivy-smash.js, meowth-smash.js, machamp-smash.js, reuniclus-smash.js, sceptile-smash.js, hypno-smash.js, genesect-smash.js), and those from Jhony Ryu's (weather-trio-poses.js), beside the sprite they join:
// the same colours, the same size in every frame, the feet on the same ground, so that the Pokémon neither swells, shrinks nor drops as
// it goes from one to the other.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { readPng } = require('../../tools/sprites/png.js');
const { bakeSheet } = require('../../tools/sprites/sheets.js');

const publicFile = (...parts) => path.join(__dirname, '../../public', ...parts);
const readJson = (...parts) => JSON.parse(fs.readFileSync(publicFile(...parts), 'utf8'));
const table = { ...readJson('assets/sprites/anims.json'), ...readJson('adventure/anims.json') };
const SIDE_ROWS = [1, 2, 6, 7]; // drawn from the sheets; the others are the sprite's own frames, but for those facing the viewer (ArmsOpen)
// How many times Idle's pixels a frame may have: Mega Mewtwo Y's long tail streams behind it;
// Talonflame spreads both wings at the viewer, and in one frame they are the blur of a blow; Pikachu curls up into a ball, and leaps, its
// feet as high as the third number; Fennekin, turning round, is seen from its narrow front and back, and its tail of steel is not in Idle's colours;
// Braixen stands with its arms folded and its stick in its tail, and holds the stick out, its tail spread, as it rides on it;
// Decidueye stands with its wings shut about it, and spreads them wide; sinking into its shadow there is little of it;
// Blastoise draws itself into its shell, and turns cartwheels with all its limbs out; Chandelure is half its arms: they fold up under it, reach out
// full length, and hang or strike far under the ground's line it floats over, as deep as the fourth number; it dwindles away as it vanishes, and hops down off its arms.
// Delphox sits down, spreads its robe wide, and is drawn half from the front where PMD's Idle is its narrow side; Mega Delphox's robe streams out behind it, and its torches fly about.
// Blaziken curls up as it leaps and rolls, and its fastest blows are a blur, or its foot is hidden in the fire on it.
// Garchomp digs itself in until only its fin is out, and comes out again head first; it curls up as it turns over, and spreads its long fins, whose claws draw white arcs.
// Gengar's ears and arms sweep out in its strikes, and it leaps as its shadow bursts out of it; it shrinks to nothing, and spins up out of its shadow.
// Mawile's jaws, bigger than itself, swing out before it, behind it and over its head, and hide it as it hops.
// Absol curls up into a ball as it rolls and turns over, and has won sitting up on a rock, Mega Absol sitting with its wings spread.
// Corviknight stands upright, its wings shut, and spreads them wide; seen from its narrow front and back it turns on itself.
// Gardevoir stands in a long gown, seen from its narrow front and back as it turns, and leaps and floats, its feet as high as the third number.
// Typhlosion curls up into a ball, runs on all fours, and its collar bursts into flames as high as itself.
// Zoroark curls up into a ball as it rolls, lies down, and part of it is a blur in its kicks.
// Zeraora curls up into a ball as it rolls, crouches, and is a blur or a flash as it dashes.
// Lucario curls up into a ball as it rolls and turns over.
// Tinkaton's hammer, larger than itself, comes down before its feet, and lifts them off the ground as it swings it up.
// Scolipede turns somersaults to strike with its tail.
// Lopunny's ears swing in broad arcs of light, not in Idle's colours, that hide it, or fly out wide; it curls up as it rolls.
// Incineroar, seen from the side narrower in Idle, spreads its thick arms wide, and leaps as high as the third number.
// Luxray, sitting with its head turned in Idle, is a streak as it darts past, and stretches out long; it leaps as high as the third number.
// Purrloin strikes with its tail in a somersault, as high as the third number, and shrinks to a ball of light.
// Snorlax, seen from its narrow side in Idle, spreads its arms wide, and leaps as high as the third number.
// Snivy's vines reach out long, it curls up as it turns over, its tail before it, and leaps as high as the third number.
// Hypno, hunched and narrow in Idle, throws out its arms and a leg as its heel comes down, and curls up into a ball as it rolls.
// Genesect folds up to fly, its cannon over it, crouches as low as that to spin, and leaps as high as the third number.
// Sceptile rolls up into a ball round its thick tail, is a blur as it dodges, and leaps as high as the third number.
// Machamp, seen from its narrow side in Idle, spreads its four arms wide, rolls up into a ball, and leaps as high as the third number.
// Primal Groudon's tail and Primal Kyogre's fins lie before their shadow, in PMD's Idle too.
const SIZES = [0.7, 1.45], SIZES_GENESECT = [0.6, 1.45, 11], SIZES_GROUDON = [0.7, 1.45, 11, -10], SIZES_KYOGRE = [0.7, 1.45, 11, -18], SIZES_MEOWTH = [0.6, 1.8, 14], SIZES_MACHAMP = [0.28, 1.8, 14], SIZES_REUNICLUS = [0.45, 2.2, 15], SIZES_Y = [0.9, 1.5], SIZES_BIRD = [0.45, 2.1], SIZES_PIKACHU = [0.55, 1.45, 14], SIZES_FENNEKIN = [0.45, 1.45], SIZES_BRAIXEN = [0.7, 1.95], SIZES_DECIDUEYE = [0.4, 2.6], SIZES_BLASTOISE = [0.55, 1.45], SIZES_CHANDELURE = [0.3, 1.7, 17, -30], SIZES_BLAZIKEN = [0.45, 1.6], SIZES_DELPHOX = [0.6, 1.9], SIZES_GARCHOMP = [0.65, 1.8], SIZES_GENGAR = [0.65, 1.95, 17], SIZES_MAWILE = [0.65, 1.45], SIZES_ABSOL = [0.65, 1.6], SIZES_CORVIKNIGHT = [0.55, 2.6], SIZES_GARDEVOIR = [0.6, 1.55, 13], SIZES_TYPHLOSION = [0.6, 1.8, 13], SIZES_ZOROARK = [0.5, 1.5, 13], SIZES_ZERAORA = [0.5, 1.5, 13], SIZES_LUCARIO = [0.5, 1.5, 13], SIZES_IRON_VALIANT = [0.5, 1.5, 13], SIZES_TINKATON = [0.55, 1.45, 21, -27], SIZES_SCOLIPEDE = [0.5, 1.7, 30], SIZES_LOPUNNY = [0.3, 1.9, 14], SIZES_MEOWSCARADA = [0.5, 1.6, 14], SIZES_INCINEROAR = [0.5, 1.8, 19], SIZES_LUXRAY = [0.45, 1.6, 14], SIZES_PURRLOIN = [0.48, 1.5, 21], SIZES_EEVEE = [0.5, 1.6, 12], SIZES_SNORLAX = [0.6, 1.95, 19], SIZES_SNIVY = [0.45, 1.65, 23], SIZES_SCEPTILE = [0.48, 1.75, 14], SIZES_HYPNO = [0.45, 2.05, 14]; // prettier-ignore
const LOOKS = [
  ['Mewtwo', '0150', 'baked2/0150s', SIZES],
  ['shiny Mewtwo', '0150', 'baked2/shiny/0150s', SIZES],
  ['Shadow Mewtwo', '0150-0003', 'baked2/0150-0003s', SIZES],
  ['Mega Mewtwo Y', '0150-0002', 'baked2/0150-0002s', SIZES_Y],
  ['shiny Mega Mewtwo Y', '0150-0002', 'baked2/shiny/0150-0002s', SIZES_Y],
  ['Shadow Mega Mewtwo Y', '0150-0008', 'baked2/0150-0008s', SIZES_Y],
  ['Talonflame', '0663', 'baked2/0663s', SIZES_BIRD],
  ['shiny Talonflame', '0663', 'baked2/shiny/0663s', SIZES_BIRD],
  ['Pikachu', '0025', 'baked2/0025s', SIZES_PIKACHU],
  ['shiny Pikachu', '0025', 'baked2/shiny/0025s', SIZES_PIKACHU],
  ['female Pikachu', '0025-f', 'baked2/0025-fs', SIZES_PIKACHU],
  ['shiny female Pikachu', '0025-f', 'baked2/shiny/0025-fs', SIZES_PIKACHU],
  ['Cosplay Pikachu', '0025-0007', 'baked2/0025-0007s', SIZES_PIKACHU],
  ['shiny Cosplay Pikachu', '0025-0007', 'baked2/shiny/0025-0007s', SIZES_PIKACHU],
  ['Fennekin', '0653', 'baked2/0653s', SIZES_FENNEKIN],
  ['shiny Fennekin', '0653', 'baked2/shiny/0653s', SIZES_FENNEKIN],
  ['Braixen', '0654', 'baked2/0654s', SIZES_BRAIXEN],
  ['shiny Braixen', '0654', 'baked2/shiny/0654s', SIZES_BRAIXEN],
  ['Delphox', '0655', 'baked2/0655s', SIZES_DELPHOX],
  ['shiny Delphox', '0655', 'baked2/shiny/0655s', SIZES_DELPHOX],
  ['Mega Delphox', '0655m', 'baked2/0655ms', SIZES_DELPHOX],
  ['shiny Mega Delphox', '0655m', 'baked2/shiny/0655ms', SIZES_DELPHOX],
  ['Decidueye', '0724', 'baked2/0724s', SIZES_DECIDUEYE],
  ['shiny Decidueye', '0724', 'baked2/shiny/0724s', SIZES_DECIDUEYE],
  ['Chandelure', '0609', 'baked2/0609s', SIZES_CHANDELURE],
  ['shiny Chandelure', '0609', 'baked2/shiny/0609s', SIZES_CHANDELURE],
  ['Blastoise', '0009', 'baked2/0009s', SIZES_BLASTOISE],
  ['shiny Blastoise', '0009', 'baked2/shiny/0009s', SIZES_BLASTOISE],
  ['the skin of Blastoise', '0009-0004', 'baked2/0009-0004s', SIZES_BLASTOISE],
  ['Mega Blastoise', '0009m', 'baked2/0009ms', SIZES_BLASTOISE],
  ['shiny Mega Blastoise', '0009m', 'baked2/shiny/0009ms', SIZES_BLASTOISE],
  ['Blaziken', '0257', 'baked2/0257s', SIZES_BLAZIKEN],
  ['shiny Blaziken', '0257', 'baked2/shiny/0257s', SIZES_BLAZIKEN],
  ['female Blaziken', '0257-f', 'baked2/0257-fs', SIZES_BLAZIKEN],
  ['shiny female Blaziken', '0257-f', 'baked2/shiny/0257-fs', SIZES_BLAZIKEN],
  ['Alternate Blaziken', '0257-0002', 'baked2/0257-0002s', SIZES_BLAZIKEN],
  ['Mega Blaziken', '0257m', 'baked2/0257ms', SIZES_BLAZIKEN],
  ['shiny Mega Blaziken', '0257m', 'baked2/shiny/0257ms', SIZES_BLAZIKEN],
  ['Garchomp', '0445', 'baked2/0445s', SIZES_GARCHOMP],
  ['shiny Garchomp', '0445', 'baked2/shiny/0445s', SIZES_GARCHOMP],
  ['female Garchomp', '0445-f', 'baked2/0445-fs', SIZES_GARCHOMP],
  ['shiny female Garchomp', '0445-f', 'baked2/shiny/0445-fs', SIZES_GARCHOMP],
  ['Altcolor Garchomp', '0445-0003', 'baked2/0445-0003s', SIZES_GARCHOMP],
  ['female Altcolor Garchomp', '0445-0003-f', 'baked2/0445-0003-fs', SIZES_GARCHOMP],
  ['Mega Garchomp', '0445z', 'baked2/0445zs', SIZES_GARCHOMP],
  ['shiny Mega Garchomp', '0445z', 'baked2/shiny/0445zs', SIZES_GARCHOMP],
  ['Gengar', '0094', 'baked2/0094s', SIZES_GENGAR],
  ['shiny Gengar', '0094', 'baked2/shiny/0094s', SIZES_GENGAR],
  ['Mega Gengar', '0094m', 'baked2/0094ms', SIZES_GENGAR],
  ['shiny Mega Gengar', '0094m', 'baked2/shiny/0094ms', SIZES_GENGAR],
  ['Mawile', '0303', 'baked2/0303s', SIZES_MAWILE],
  ['shiny Mawile', '0303', 'baked2/shiny/0303s', SIZES_MAWILE],
  ['Altcolor Mawile', '0303-0003', 'baked2/0303-0003s', SIZES_MAWILE],
  ['shiny Altcolor Mawile', '0303-0003', 'baked2/shiny/0303-0003s', SIZES_MAWILE],
  ['Absol', '0359', 'baked2/0359s', SIZES_ABSOL],
  ['shiny Absol', '0359', 'baked2/shiny/0359s', SIZES_ABSOL],
  ['Alternate Absol', '0359-0004', 'baked2/0359-0004s', SIZES_ABSOL],
  ['Mega Absol', '0359m', 'baked2/0359ms', SIZES_ABSOL],
  ['shiny Mega Absol', '0359m', 'baked2/shiny/0359ms', SIZES_ABSOL],
  ['Corviknight', '0823', 'baked2/0823s', SIZES_CORVIKNIGHT],
  ['shiny Corviknight', '0823', 'baked2/shiny/0823s', SIZES_CORVIKNIGHT],
  ['Gardevoir', '0282', 'baked2/0282s', SIZES_GARDEVOIR],
  ['shiny Gardevoir', '0282', 'baked2/shiny/0282s', SIZES_GARDEVOIR],
  ['Mega Gardevoir', '0282m', 'baked2/0282ms', SIZES_GARDEVOIR],
  ['shiny Mega Gardevoir', '0282m', 'baked2/shiny/0282ms', SIZES_GARDEVOIR],
  ['Typhlosion', '0157', 'baked2/0157s', SIZES_TYPHLOSION],
  ['shiny Typhlosion', '0157', 'baked2/shiny/0157s', SIZES_TYPHLOSION],
  ['Altcolor Typhlosion', '0157-0002', 'baked2/0157-0002s', SIZES_TYPHLOSION],
  ['shiny Altcolor Typhlosion', '0157-0002', 'baked2/shiny/0157-0002s', SIZES_TYPHLOSION],
  ['Hisuian Typhlosion', '0157h', 'baked2/0157hs', SIZES_TYPHLOSION],
  ['shiny Hisuian Typhlosion', '0157h', 'baked2/shiny/0157hs', SIZES_TYPHLOSION],
  ['Zoroark', '0571', 'baked2/0571s', SIZES_ZOROARK],
  ['shiny Zoroark', '0571', 'baked2/shiny/0571s', SIZES_ZOROARK],
  ['Zeraora', '0807', 'baked2/0807s', SIZES_ZERAORA],
  ['shiny Zeraora', '0807', 'baked2/shiny/0807s', SIZES_ZERAORA],
  ['Lucario', '0448', 'baked2/0448s', SIZES_LUCARIO],
  ['shiny Lucario', '0448', 'baked2/shiny/0448s', SIZES_LUCARIO],
  ['Alternate Lucario', '0448-0003', 'baked2/0448-0003s', SIZES_LUCARIO],
  ['Iron Valiant', '1006', 'baked2/1006s', SIZES_IRON_VALIANT],
  ['shiny Iron Valiant', '1006', 'baked2/shiny/1006s', SIZES_IRON_VALIANT],
  ['Tinkaton', '0959', 'baked2/0959s', SIZES_TINKATON],
  ['shiny Tinkaton', '0959', 'baked2/shiny/0959s', SIZES_TINKATON],
  ['Scolipede', '0545', 'baked2/0545s', SIZES_SCOLIPEDE],
  ['shiny Scolipede', '0545', 'baked2/shiny/0545s', SIZES_SCOLIPEDE],
  ['Lopunny', '0428', 'baked2/0428s', SIZES_LOPUNNY],
  ['shiny Lopunny', '0428', 'baked2/shiny/0428s', SIZES_LOPUNNY],
  ['Mega Lopunny', '0428m', 'baked2/0428ms', SIZES_LOPUNNY],
  ['shiny Mega Lopunny', '0428m', 'baked2/shiny/0428ms', SIZES_LOPUNNY],
  ['Meowscarada', '0908', 'baked2/0908s', SIZES_MEOWSCARADA],
  ['shiny Meowscarada', '0908', 'baked2/shiny/0908s', SIZES_MEOWSCARADA],
  ['Incineroar', '0727', 'baked2/0727s', SIZES_INCINEROAR],
  ['shiny Incineroar', '0727', 'baked2/shiny/0727s', SIZES_INCINEROAR],
  ['Luxray', '0405', 'baked2/0405s', SIZES_LUXRAY],
  ['shiny Luxray', '0405', 'baked2/shiny/0405s', SIZES_LUXRAY],
  ['Altcolor Luxray', '0405-0001', 'baked2/0405-0001s', SIZES_LUXRAY],
  ['shiny Altcolor Luxray', '0405-0001', 'baked2/shiny/0405-0001s', SIZES_LUXRAY],
  ['Purrloin', '0509', 'baked2/0509s', SIZES_PURRLOIN],
  ['shiny Purrloin', '0509', 'baked2/shiny/0509s', SIZES_PURRLOIN],
  ['Snorlax', '0143', 'baked2/0143s', SIZES_SNORLAX],
  ['shiny Snorlax', '0143', 'baked2/shiny/0143s', SIZES_SNORLAX],
  ['Altcolor Snorlax', '0143-0002', 'baked2/0143-0002s', SIZES_SNORLAX],
  ['Eevee', '0133', 'baked2/0133s', SIZES_EEVEE],
  ['shiny Eevee', '0133', 'baked2/shiny/0133s', SIZES_EEVEE],
  ['Alternate Eevee', '0133-0002', 'baked2/0133-0002s', SIZES_EEVEE],
  ['Meowth', '0052', 'baked2/0052s', SIZES_MEOWTH],
  ['shiny Meowth', '0052', 'baked2/shiny/0052s', SIZES_MEOWTH],
  ['Alolan Meowth', '0052-0001', 'baked2/0052-0001s', SIZES_MEOWTH],
  ['shiny Alolan Meowth', '0052-0001', 'baked2/shiny/0052-0001s', SIZES_MEOWTH],
  ['Machamp', '0068', 'baked2/0068s', SIZES_MACHAMP],
  ['shiny Machamp', '0068', 'baked2/shiny/0068s', SIZES_MACHAMP],
  ['Reuniclus', '0579', 'baked2/0579s', SIZES_REUNICLUS],
  ['shiny Reuniclus', '0579', 'baked2/shiny/0579s', SIZES_REUNICLUS],
  ['Hypno', '0097', 'baked2/0097s', SIZES_HYPNO],
  ['shiny Hypno', '0097', 'baked2/shiny/0097s', SIZES_HYPNO],
  ['Genesect', '0649', 'baked2/0649s', SIZES_GENESECT],
  ['shiny Genesect', '0649', 'baked2/shiny/0649s', SIZES_GENESECT],
  ...['Douse', 'Shock', 'Burn', 'Chill'].map((drive, n) => [`Genesect with the ${drive} Drive`, `0649-000${n + 1}`, `baked2/0649-000${n + 1}s`, SIZES_GENESECT]),
  ['Snivy', '0495', 'baked2/0495s', SIZES_SNIVY],
  ['shiny Snivy', '0495', 'baked2/shiny/0495s', SIZES_SNIVY],
  ['Sceptile', '0254', 'baked2/0254s', SIZES_SCEPTILE],
  ['shiny Sceptile', '0254', 'baked2/shiny/0254s', SIZES_SCEPTILE],
  ['Mega Sceptile', '0254m', 'baked2/0254ms', SIZES_SCEPTILE],
  ['shiny Mega Sceptile', '0254m', 'baked2/shiny/0254ms', SIZES_SCEPTILE],
  ['Primal Groudon', '0383-0001', 'baked2/0383-0001s', SIZES_GROUDON],
  ['shiny Primal Groudon', '0383-0001', 'baked2/shiny/0383-0001s', SIZES_GROUDON],
  ['Primal Kyogre', '0382-0001', 'baked2/0382-0001s', SIZES_KYOGRE],
  ['shiny Primal Kyogre', '0382-0001', 'baked2/shiny/0382-0001s', SIZES_KYOGRE],
];

/** The Idle of a look, baked: its colours, and in each row how many pixels it has. */
function idleOf(dex, folder) {
  const { Idle } = table[dex].anims, isShiny = folder.includes('shiny'), own = publicFile('assets/sprites', dex, Idle.file);
  // (some species of the site come baked only: Mega Blastoise)
  const sheet = isShiny || !fs.existsSync(own) ? readPng(publicFile('baked2', isShiny ? 'shiny' : '', dex, Idle.file.replace('-Anim', ''))) : bakeSheet(readPng(own), Idle.w, Idle.h);
  const colours = new Set();
  for (let o = 0; o < sheet.data.length; o += 4) if (sheet.data[o + 3]) colours.add(sheet.data.subarray(o, o + 3).join());
  return { colours, size: SIDE_ROWS.map((row) => pixels(sheet, Idle, row, 0, colours).length) };
}

/** The pixels of a frame that have one of `colours`: [x, y]. */
function pixels(sheet, { w, h }, row, col, colours) {
  const found = [];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const o = ((row * h + y) * sheet.width + col * w + x) * 4;
      if (sheet.data[o + 3] && colours.has(sheet.data.subarray(o, o + 3).join())) found.push([x, y]);
    }
  return found;
}

for (const [name, dex, folder, [least, most, highest = 11, lowest = -9]] of LOOKS)
  test(`${name}: every pose is its sprite's size, on its ground, with all its markers`, () => {
    const poses = table[`${dex}s`].anims, markers = readJson(`${folder}.json`), idle = idleOf(dex, folder), off = [];
    assert.deepStrictEqual(Object.keys(markers), Object.keys(poses));
    for (const [pose, spec] of Object.entries(poses)) {
      const sheet = readPng(publicFile(folder, `${pose}.png`)), frames = spec.durations.length;
      assert.deepStrictEqual([sheet.width, sheet.height], [spec.w * frames, spec.h * 8], pose);
      SIDE_ROWS.forEach((row, i) => {
        for (let col = 0; col < frames; col++) {
          const { head, center, lh, rh } = markers[pose].offs[row][col], ground = markers[pose].shad[row][col].centroid.y, body = pixels(sheet, spec, row, col, idle.colours);
          assert.ok(head && center && lh && rh, `${pose}, row ${row}, frame ${col}: markers`);
          const ratio = body.length / idle.size[i], feet = ground - Math.max(...body.map(([, y]) => y));
          if (pose === 'ComeBack' && col === 0) continue; // Chandelure comes back out of a line of light
          if (/^(Burrow|FinSwim|BurstOut|RiseOut|Win)$/.test(pose) && dex.startsWith('0445') && ratio < least && ratio > 0) continue; // Garchomp half in the ground
          if (/^(FadeOut|FadeIn|GownSpin|HairWhip|BackWhip)$/.test(pose) && dex === '0282' && ratio < least) continue; // Gardevoir is a white shape as it teleports, a blur as it spins and whips its hair
          if (/^(Shrinking|DrillUp)$/.test(pose) && dex === '0094' && ratio < least && ratio > 0) continue; // Gengar half in its shadow
          if (/^(LightLeap|BlurDash|ShapeShift|ShapeBack|\w+Form)$/.test(pose) && dex === '0571' && ratio < least) continue; // Zoroark is light, a blur, or something else
          if (/^(LineDash|FlashOut|FlashUp)$/.test(pose) && dex === '0807' && ratio < least) continue; // Zeraora is a blur, or lightning
          if (/^(BlurDash|BoltDash)$/.test(pose) && dex === '0908' && ratio < least) continue; // Meowscarada is a blur
          if (pose === 'LandsFlat' && col < 2 && dex.startsWith('0143')) continue; // Snorlax behind the dust it throws up
          if (pose === 'Burrows' && col === 2 && dex === '0545') continue; // only the end of Scolipede's tail is still above the ground
          if (ratio < least || ratio > most || feet < lowest || feet > highest) off.push(`${pose}, row ${row}, frame ${col}: ${ratio.toFixed(2)} times Idle's pixels, feet ${feet.toFixed(1)} px up`);
        }
      });
    }
    assert.deepStrictEqual(off, []);
  });

test('Talonflame breathes fire out of its beak: its head marker is at the front of its body', () => {
  const markers = readJson('baked2/0663s.json');
  for (const pose of ['FireBreath', 'Screech', 'WingSlash'])
    for (const row of SIDE_ROWS)
      markers[pose].offs[row].forEach(({ head, center }, col) => assert.ok((head.x - center.x) * (row < 4 ? 1 : -1) >= 5, `${pose}, row ${row}, frame ${col}`));
});
