// Gives the legendary and mythical Pokémon of public/adventure/species.json the signature moves the engine already has, with
// their own animations: the engine plays them for its own versions of these Pokémon (mewtwoG, lugiaAT, dialgaDW, ...), but the
// species.json Pokémon only had moves from the shared library. Each move is added to the pool of the Pokémon, its forms and its
// skins (skins share their base's pool); its fields are the engine move's (type, category, power, cooldown; reach from its range).
// Moves the engine lacks are added to it by engine patch 07-legend-moves and held by its hidden species pbLegendMoves.
// Then run tools/species/set-defaults.js: the anime lists name these moves first, so they become default moves.
// Run: node tools/species/add-engine-moves.js (writes species.json in place; a move already in a pool is left as it is).
'use strict';

const fs = require('fs');
const path = require('path');

const SPECIES_FILE = path.join(__dirname, '..', '..', 'public', 'adventure', 'species.json');

/** The engine's moves: [id ("engine species:move"), type, category, power, cooldown, longest reach, description]. */
const MOVES = {
  psystrike: ['mewtwoG:Psystrike', 'psychic', 'spec', 100, 240, 170, 'Materializes an odd psychic wave and strikes the target with it. Never misses.'],
  aeroblast: ['lugiaAT:Aeroblast', 'flying', 'spec', 100, 360, 300, 'Fires a vacuum-like blast of wind from its mouth in a long beam.'],
  sacredFire: ['enteiAT:Sacred Fire', 'fire', 'phys', 100, 360, 230, 'Engulfs the target in mystical, sacred flames.'],
  lusterPurge: ['latiosAT:Luster Purge', 'psychic', 'spec', 95, 360, 260, 'Lets loose a burst of light at the target.'],
  precipiceBlades: ['groudonP:Precipice Blades', 'ground', 'phys', 120, 540, 230, 'Raises huge blades of stone from the ground under the target.'],
  originPulse: ['kyogreP:Origin Pulse', 'water', 'spec', 110, 540, 220, 'Fires countless beams of glowing deep-blue light.'],
  darkVoid: ['darkraiAT:Dark Void', 'dark', 'status', 0, 600, 260, 'Drags the target into a world of total darkness, putting it to sleep.'],
  roarOfTime: ['dialgaDW:Roar of Time', 'dragon', 'spec', 150, 420, 300, 'Blasts the target with power that distorts even time.'],
  spacialRend: ['palkiaDW:Spacial Rend', 'dragon', 'spec', 100, 300, 280, 'Tears the space around the target.'],
  shadowForce: ['giratinaDW:Shadow Force', 'ghost', 'phys', 120, 360, 300, 'Vanishes into the shadows, then strikes from nowhere. Never misses.'],
  shadowForceOrigin: ['giratinaODW:Shadow Force', 'ghost', 'phys', 120, 360, 300, 'Vanishes into the shadows, then strikes from nowhere. Never misses.'],
  judgment: ['arceusDW:Judgment', 'normal', 'spec', 100, 300, 280, 'Rains countless beams of light down on the target.'],
  judgmentDragon: ['arceusDracoDW:Judgment', 'dragon', 'spec', 100, 300, 280, 'Rains countless beams of light down on the target.'],
  judgmentGhost: ['arceusSpookyDW:Judgment', 'ghost', 'spec', 100, 300, 280, 'Rains countless beams of light down on the target.'],
  blueFlare: ['reshiram:Blue Flare', 'fire', 'spec', 130, 480, 190, 'Engulfs the target in an intense, beautiful blue flame.'],
  fusionFlare: ['reshiram:Fusion Flare', 'fire', 'spec', 100, 300, 210, 'Hurls an enormous ball of white fire at the target.'],
  boltStrike: ['zekrom:Bolt Strike', 'electric', 'phys', 130, 480, 180, 'Wraps itself in a great charge of electricity and rams the target.'],
  fusionBolt: ['zekrom:Fusion Bolt', 'electric', 'phys', 100, 300, 170, 'Throws its body, crackling with electricity, at the target.'],
  technoBlast: ['genesectJJ:Techno Blast', 'normal', 'spec', 120, 420, 170, 'Fires a beam of light from the cannon on its back.'],
  plasmaFists: ['zeraoraJJ:Plasma Fists', 'electric', 'phys', 100, 220, 120, 'Punches with fists wrapped in crackling plasma.'],
  meteorAssault: ['sirfetchd:Meteor Assault', 'fighting', 'phys', 150, 900, 230, 'Charges with its leek like a meteor. Very slow to come back.'],
  multiAttack: ['silvally:Multi-Attack', 'normal', 'phys', 120, 240, 240, 'Cloaks itself in a great energy and slams into the target.'],
  glaciate: ['pbLegendMoves:Glaciate', 'ice', 'spec', 65, 300, 220, 'Blows freezing cold air at the target, freezing the ground, and lowers its Speed.'],
  diamondStorm: ['pbLegendMoves:Diamond Storm', 'rock', 'phys', 100, 360, 200, 'Whips up a storm of diamonds at the target. May sharply raise its Defense.'],
  vCreate: ['pbLegendMoves:V-create', 'fire', 'phys', 180, 660, 170, 'A V of fire on its forehead, it rams the target. Lowers its own Defense, Sp. Def and Speed.'],
  oblivionWing: ['pbLegendMoves:Oblivion Wing', 'flying', 'spec', 80, 330, 240, "Absorbs the target's HP with a red beam. Heals 3/4 of the damage dealt."],
  thousandArrows: ['pbLegendMoves:Thousand Arrows', 'ground', 'phys', 90, 360, 240, 'Rains arrows on the target. Hits Pokémon in the air and brings them down.'],
  secretSword: ['pbLegendMoves:Secret Sword', 'fighting', 'spec', 85, 260, 150, 'Its horn grows into a long blade of light, and it charges in and cuts the target.'],
};

/** Pokémon (species.json keys; their skins follow) -> the moves they get. */
const GIVE = {
  mewtwo: ['psystrike'], mewtwomegay: ['psystrike'],
  lugia: ['aeroblast'],
  hooh: ['sacredFire'], entei: ['sacredFire'],
  latios: ['lusterPurge'], latiosmega: ['lusterPurge'],
  groudon: ['precipiceBlades'], groudonprimal: ['precipiceBlades'],
  kyogre: ['originPulse'], kyogreprimal: ['originPulse'],
  darkrai: ['darkVoid'], darkraimega: ['darkVoid'],
  dialga: ['roarOfTime'], dialgaorigin: ['roarOfTime'],
  palkia: ['spacialRend'], palkiaorigin: ['spacialRend'],
  giratina: ['shadowForce'], giratinaorigin: ['shadowForceOrigin'], giratinaoriginalternate: ['shadowForceOrigin'],
  arceus: ['judgment'], arceusdragon: ['judgmentDragon'], arceusghost: ['judgmentGhost'],
  reshiram: ['blueFlare', 'fusionFlare'], kyuremwhite: ['fusionFlare'], kyuremwhiteskytemple: ['fusionFlare'],
  zekrom: ['boltStrike', 'fusionBolt'], kyuremblack: ['fusionBolt'], kyuremblackskytemple: ['fusionBolt'],
  genesect: ['technoBlast'],
  zeraora: ['plasmaFists'], zeraoramega: ['plasmaFists'],
  sirfetchd: ['meteorAssault'],
  silvally: ['multiAttack'],
  keldeo: ['secretSword'], keldeoresolute: ['secretSword'],
  kyurem: ['glaciate'], kyuremblack: ['glaciate'], kyuremwhite: ['glaciate'], kyuremblackskytemple: ['glaciate'], kyuremwhiteskytemple: ['glaciate'],
  diancie: ['diamondStorm'], dianciemega: ['diamondStorm'],
  victini: ['vCreate'],
  yveltal: ['oblivionWing'],
  zygarde: ['thousandArrows'], zygarde10: ['thousandArrows'], zygardecomplete: ['thousandArrows'], zygardemega: ['thousandArrows'],
  zygardecompleteskytemple: ['thousandArrows'], zygardemegaskytemple: ['thousandArrows'],
};

/** The picker's reach label for a move reaching `far` (as the pool's other moves are labelled). */
const reachOf = (cat, far) => (cat === 'status' ? null : far <= 115 ? 'close' : far <= 180 ? 'mid' : 'long');

function main() {
  const species = JSON.parse(fs.readFileSync(SPECIES_FILE, 'utf8'));
  let added = 0;
  for (const [key, moves] of Object.entries(GIVE)) {
    if (!species[key]) throw new Error(`no ${key} in species.json`);
    const entries = [species[key], ...Object.values(species).filter((entry) => entry.skinOf === key)];
    for (const move of moves) {
      const [id, type, cat, power, cd, far, desc] = MOVES[move];
      const name = id.slice(id.indexOf(':') + 1);
      for (const entry of entries) {
        if (entry.pool.some((m) => m.name === name)) continue;
        entry.pool.push({ id, name, type, cat, power, cd, reach: reachOf(cat, far), desc });
        added++;
      }
    }
  }
  fs.writeFileSync(SPECIES_FILE, JSON.stringify(species));
  console.log(`${added} moves added to pools`);
}

main();
