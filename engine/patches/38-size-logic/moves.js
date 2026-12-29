// The moves of engine patch 38-size-logic (prelude.js) whose reach is part of their drawing, and those that are shot from afar.

/**
 * Attacks that fly or stream to their foe, by name: whoever uses them, they reach at least PB_SHOT_LEAST px. The engine's ranges are from
 * its own arena, 440 px wide; on ours (1100 px and more) an Ice Beam that has to be fired from 74 px looks like a punch. Not in the list:
 * what bursts out round its user (Discharge, Dazzling Gleam), sounds, and what grabs or drains (Hex, Giga Drain).
 */
const PB_SHOTS = new Set([
  ...['Air Cutter', 'Air Slash', 'Ancient Power', 'Aura Sphere', 'Aurora Beam', 'Bubble Beam', 'Bullet Seed', 'Charge Beam', 'Dark Pulse'],
  ...['Dragon Breath', 'Dragon Pulse', 'Dragon Rage', 'Ember', 'Energy Ball', 'Eruption', 'Extrasensory', 'Fairy Wind', 'Fickle Beam'],
  ...['Fire Blast', 'Flamethrower', 'Flash Cannon', 'Focus Blast', 'Freeze-Dry', 'Gunk Shot', 'Hydro Pump', 'Hydro Steam', 'Hyper Beam'],
  ...['Ice Beam', 'Icicle Spear', 'Icy Wind', 'Infernal Parade', 'Leaf Storm', 'Light of Ruin', 'Moonblast', 'Mud Bomb', 'Mud Shot'],
  ...[
    'Mystical Fire',
    'Pin Missile',
    'Power Gem',
    'Psybeam',
    'Psychic',
    'Psycho Cut',
    'Psystrike',
    'Pyro Ball',
    'Razor Leaf',
    'Razor Wind',
  ],
  ...['Rock Blast', 'Rock Wrecker', 'Scald', 'Seed Bomb', 'Shadow Ball', 'Signal Beam', 'Sludge Bomb', 'Solar Beam', 'Spike Cannon'],
  ...['Spit Up', 'Steam Eruption', 'Swift', 'Techno Blast', 'Thunder', 'Thunderbolt', 'Tri Attack', 'Triple Arrows', 'Twister'],
  ...['Water Gun', 'Water Pulse', 'Water Spout'],
]);
const PB_SHOT_LEAST = 180;
const pbIsShot = (move) => move?.power > 0 && PB_SHOTS.has(move.name);

/**
 * Shots whose flight ends before that, by pool id: how far each is drawn, px of its own space (patch 39-effect-size). One used on a foe
 * further off is drawn as much larger as it takes to get there (pbScaleFrom). Beams need no entry (pbBeamLength).
 * shortcut: measured on 2026-12-29 on the shots then in the game; a new shot with a flight of its own that falls short of 180 px, or
 * of a giant from the end of its range, needs one.
 */
const PB_DRAWN_TO = {
  'aegislashL:Flash Cannon': 230,
  'alakazam:Psychic': 140,
  'altariaL:Dragon Breath': 190,
  'ampharos:Thunderbolt': 155,
  'arcanineGG48:Fire Blast': 220,
  'aurorusM8:Freeze-Dry': 140,
  'bulbasaur:Razor Leaf': 235,
  'butterfree:Air Slash': 210,
  'butterfree:Psychic': 135,
  'charizardAG:Dragon Rage': 185,
  'claydolM8ST:Psychic': 135,
  'crobat:Air Slash': 185,
  'dragapultL:Thunderbolt': 145,
  'dragonair:Thunderbolt': 160,
  'dragonair:Twister': 170,
  'espeon:Psychic': 160,
  'espeon:Shadow Ball': 215,
  'galladeSP:Psycho Cut': 165,
  'gengarD:Thunderbolt': 240,
  'goodraA:Ice Beam': 190,
  'ironValiant:Psycho Cut': 165,
  'jolteonLC45:Pin Missile': 225,
  'jynx:Shadow Ball': 230,
  'ludicoloNM:Ice Beam': 235,
  'magmarAG:Fire Blast': 210,
  'magnezoneDW1:Thunderbolt': 200,
  'malamar:Psycho Cut': 160,
  'malamarLC45:Psycho Cut': 240,
  'miloticM8:Scald': 270,
  'pelipperNM:Hydro Pump': 220,
  'solrock:Psychic': 135,
  'spiritomb:Dark Pulse': 270,
  'vanilluxeNH47:Icy Wind': 270,
  'weezingH:Flamethrower': 225,
  'weezingH:Thunderbolt': 170,
};

/**
 * Attacks whose animation covers a set distance however far their range says they reach (a lunge of so many steps, a ring that opens
 * so wide), by pool id: they are used from nearer on a giant, whose edge is further from its middle (pbFarOn), and one that does not
 * grow with its user (patch 39-effect-size) is used by a big Pokémon at the engine's own range, or it would strike short of its foe.
 * shortcut: measured on 2026-12-22 on the giants (1.25 times the usual size and more) and the moves then in the game; measure again
 * with tools/size-logic/reach-probe.js when a giant, or a move one can have, is added.
 */
const PB_FIXED_REACH = [
  'altariaL:Dragon Breath',
  'articunoGRG:Future Sight',
  'articunoRG:Freeze-Dry',
  'aurorusM8:Freeze-Dry',
  'bellibolt:Discharge',
  'bewear:Superpower',
  'bisharp:Metal Burst',
  'blastoiseB:Water Pulse',
  'breloomNM:Bullet Seed',
  'bruteBonnet:Crunch',
  'cameruptH:Earthquake',
  'cameruptH:Flamethrower',
  'cameruptH:Flash Cannon',
  'charizardM8:Focus Blast',
  'charizardR:Thunder Punch',
  'claydol:Self-Destruct',
  'crobatG:Heat Wave',
  'darkraiAT:Dream Eater',
  'darmanitan:Hammer Arm',
  'darmanitan:Rock Slide',
  'dragapultL:Thunderbolt',
  'druddigonI:Fire Punch',
  'espeon:Psychic',
  'exeggutorD:Solar Beam',
  'gardevoir:Future Sight',
  'gardevoirD:Hyper Voice',
  'gibleAT:Tackle',
  'groudon:Earthquake',
  'hydreigonM8I:Flash Cannon',
  'ironJugulis:Air Slash',
  'ironJugulis:Dark Pulse',
  'ironThorns:Earthquake',
  'lopunny:Dizzy Punch',
  'magnezoneD:Discharge',
  'magnezoneD:Flash Cannon',
  'magnezoneD:Thunderbolt',
  'malamar:Psycho Cut',
  'mamoswine:Ice Fang',
  'nidoking:Aqua Tail',
  'nidoking:Earthquake',
  'nidoking:Poison Jab',
  'nidoking:Throat Chop',
  'pbLegendMoves:Behemoth Blade',
  'pbLegendMoves:Glaciate',
  'pbLegendMoves:Oblivion Wing',
  'pbLegendMoves:Sunsteel Strike',
  'pbLugiaMoves:Bulldoze',
  'pbLugiaMoves:Dive',
  'pheromosaJJ:Bug Buzz',
  'pidgeot:Hurricane',
  'ragingBolt:Thunderbolt',
  'ragingBolt:Thunderclap',
  'regiceRG:Blizzard',
  'regigigasRG:Crush Grip',
  'rhydon:Drill Run',
  'rillaboomL:High Horsepower',
  'rillaboomL:Knock Off',
  'rkMoves1127:Expanding Force',
  'rkMoves1127:Meteor Beam',
  'rkMoves1127:Rising Voltage',
  'scyther:Brick Break',
  'spiritomb:Dark Pulse',
  'spiritomb:Silver Wind',
  'spiritombVR44:Dark Pulse',
  'steelixD:Earthquake',
  'swampertYT:Endeavor',
  'tentacruelH:Sludge Wave',
  'togekiss:Dazzling Gleam',
  'torkoal:Overheat',
  'torterra:Wood Hammer',
  'toxicroak:Drain Punch',
  'toxicroak:Sucker Punch',
  'victreebel:Power Whip',
  'wailord:Surf',
  'weezingH:Thunderbolt',
];
