// Gives the legendary and mythical Pokémon of public/adventure/species.json the signature moves the engine already has, with
// their own animations: the engine plays them for its own versions of these Pokémon (mewtwoG, lugiaAT, dialgaDW, ...), but the
// species.json Pokémon only had moves from the shared library. Each move is added to the pool of the Pokémon, its forms and its
// skins (skins share their base's pool); its fields are the engine move's (type, category, power, cooldown; reach from its range).
// Moves the engine lacks are added to it by engine patch 07-legend-moves and held by its hidden species pbLegendMoves.
// Also common moves the engine lacks (engine patch 11-common-moves, held by pbCommonMoves; Lugia's: patch 21-lugia-moves, held by
// pbLugiaMoves), for the species that use them.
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
  crushGrip: ['regigigasRG:Crush Grip', 'normal', 'phys', 120, 420, 130, 'Grabs and crushes the target. The more HP the target has left, the stronger it is.'],
  moongeistBeam: ['pbLegendMoves:Moongeist Beam', 'ghost', 'spec', 100, 300, 260, 'Spreads its wings and fires a beam of moonlight at the target.'],
  dynamaxCannon: ['pbLegendMoves:Dynamax Cannon', 'dragon', 'spec', 100, 300, 260, 'Unleashes a strong red beam from its core.'],
  eternabeam: ['pbLegendMoves:Eternabeam', 'dragon', 'spec', 160, 900, 300, 'Its most powerful attack, a huge beam from its core. It must rest afterwards.'],
  prismaticLaser: ['pbLegendMoves:Prismatic Laser', 'psychic', 'spec', 160, 900, 300, 'Shoots powerful lasers using the power of a prism. It must rest afterwards.'],
  photonGeyser: ['pbLegendMoves:Photon Geyser', 'psychic', 'spec', 100, 300, 240, 'A great pillar of light. Hits with Attack or Sp. Atk, whichever is higher.'],
  mistBall: ['pbLegendMoves:Mist Ball', 'psychic', 'spec', 95, 360, 260, "Throws a ball of mistlike down at the target. Lowers the target's Sp. Atk."],
  psychoBoost: ['pbLegendMoves:Psycho Boost', 'psychic', 'spec', 140, 600, 260, 'Attacks with full power. Harshly lowers its own Sp. Atk.'],
  freezeShock: ['pbLegendMoves:Freeze Shock', 'ice', 'phys', 140, 600, 240, 'Hurls a block of ice charged with electricity. May paralyze the target.'],
  iceBurn: ['pbLegendMoves:Ice Burn', 'ice', 'spec', 140, 600, 240, 'Breathes an ultracold wind that wraps round the target. May burn it.'],
  nihilLight: ['pbLegendMoves:Nihil Light', 'dragon', 'spec', 100, 480, 260, 'Gathers its Cells into one core and fires a beam that holds the target still. Never misses.'],
  doomDesire: ['pbLegendMoves:Doom Desire', 'steel', 'spec', 140, 900, 300, 'Gathers light, then a concentrated bundle of it blasts the target. Never misses.'],
  sunsteelStrike: ['pbLegendMoves:Sunsteel Strike', 'steel', 'phys', 100, 300, 200, 'Gathers the power of the sun and slams into the target like a meteor.'],
  behemothBlade: ['pbLegendMoves:Behemoth Blade', 'steel', 'phys', 100, 300, 170, 'Becomes a gigantic sword and cuts the target.'],
  behemothBash: ['pbLegendMoves:Behemoth Bash', 'steel', 'phys', 100, 300, 170, 'Becomes a gigantic shield and slams into the target.'],
  doubleIronBash: ['pbLegendMoves:Double Iron Bash', 'steel', 'phys', 60, 300, 130, 'Spins its hex nut and punches twice. May make the target flinch.'],
  seedFlare: ['pbLegendMoves:Seed Flare', 'grass', 'spec', 120, 480, 200, "A shock wave from its body. May harshly lower the target's Sp. Def."],
  searingShot: ['pbLegendMoves:Searing Shot', 'fire', 'spec', 100, 300, 120, 'Torches everything around it in an inferno of scarlet flames. May burn.'],
  landsWrath: ['pbLegendMoves:Land\'s Wrath', 'ground', 'phys', 90, 300, 220, 'Gathers the energy of the land and strikes the foes with it.'],
  hyperspaceHole: ['pbLegendMoves:Hyperspace Hole', 'psychic', 'spec', 80, 300, 240, 'Goes through a ring, appears right next to the target and strikes. Never misses.'],
  hyperspaceFury: ['pbLegendMoves:Hyperspace Fury', 'dark', 'phys', 100, 360, 240, 'Punches the target from every side through its rings. Never misses; lowers its Defense.'],
  relicSong: ['pbLegendMoves:Relic Song', 'normal', 'spec', 75, 300, 140, 'Sings an ancient song to every foe near. May put them to sleep.'],
  geomancy: ['pbLegendMoves:Geomancy', 'fairy', 'status', 0, 900, 320, 'Absorbs energy, then sharply raises its Sp. Atk, Sp. Def and Speed.'],
  tailGlow: ['pbLegendMoves:Tail Glow', 'bug', 'status', 0, 600, 320, 'Its tail flickers with light. Drastically raises its Sp. Atk.'],
  heartSwap: ['pbLegendMoves:Heart Swap', 'psychic', 'status', 0, 600, 260, "Swaps its stat changes with the target's."],
  magmaStorm: ['pbLegendMoves:Magma Storm', 'fire', 'spec', 100, 420, 230, 'A maelstrom of fire bursts from its mouth and closes round the target, which burns on in it for a while.'],
  bleakwindStorm: ['pbLegendMoves:Bleakwind Storm', 'flying', 'spec', 100, 380, 220, 'Savage cold winds whirl up round the target and strike every foe in them four times. 30% chance to lower its Speed.'],
  sandsearStorm: ['pbLegendMoves:Sandsear Storm', 'ground', 'spec', 100, 380, 220, 'Searing sand whirls up round the target and strikes every foe in it four times. 20% chance to burn.'],
  springtideStorm: ['pbLegendMoves:Springtide Storm', 'fairy', 'spec', 100, 380, 220, 'Winds full of love and hate whirl up round the target and strike every foe in them four times. 30% chance to lower its Attack.'],
  naturesMadness: ["pbLegendMoves:Nature's Madness", 'fairy', 'spec', 0, 720, 220, "Hits with the force of nature. Takes half the target's current HP. A Guard cuts that to about a third. 12 s cooldown."],
  ruination: ['pbLegendMoves:Ruination', 'dark', 'spec', 0, 720, 220, "Summons a ruinous disaster. Takes half the target's current HP. A Guard cuts that to about a third. 12 s cooldown."],
  malignantChain: ['pbLegendMoves:Malignant Chain', 'poison', 'spec', 100, 300, 200, 'Pours toxins into the target by wrapping it in a corrosive chain. 50% chance to badly poison.'],
  psyblade: ['pbLegendMoves:Psyblade', 'psychic', 'phys', 80, 260, 170, 'Rends the target with an ethereal blade. 50% stronger on Electric Terrain.'],
  mightyCleave: ['pbLegendMoves:Mighty Cleave', 'rock', 'phys', 95, 300, 170, 'Wields the light that has gathered on its head to cleave the target. Goes through Protect.'],
  tachyonCutter: ['pbLegendMoves:Tachyon Cutter', 'steel', 'spec', 50, 300, 220, 'Launches particle blades at the target twice in a row. Never misses.'],
  mysticalPower: ['pbLegendMoves:Mystical Power', 'psychic', 'spec', 70, 300, 240, "Attacks by emitting a mysterious power. Raises the user's Sp. Atk."],
  dragonEnergy: ['regidragoRG:Dragon Energy', 'dragon', 'spec', 150, 660, 240, "Converts its life force into power. Weaker the lower the user's HP."],
  wickedBlow: ['urshifuM:Wicked Blow', 'dark', 'phys', 80, 240, 120, 'Having mastered the Dark style, strikes with one fierce blow. Always a critical hit.'],
  surgingStrikes: ['pbLegendMoves:Surging Strikes', 'water', 'phys', 75, 240, 120, 'Having mastered the Water style, strikes with a flowing motion three times in a row. Always critical hits.'],
  jungleHealing: ['pbLegendMoves:Jungle Healing', 'grass', 'status', 0, 600, 400, "Becomes one with the jungle, which restores a quarter of its HP and its partner's, and cures them."],
  glacialLance: ['pbLegendMoves:Glacial Lance', 'ice', 'phys', 120, 420, 240, 'Hurls a blizzard-cloaked icicle lance at the target. Who stands close by is hit too.'],
  astralBarrage: ['pbLegendMoves:Astral Barrage', 'ghost', 'spec', 120, 420, 240, 'Sends a frightful amount of small ghosts at the target and who stands close by.'],
  lunarBlessing: ['pbLegendMoves:Lunar Blessing', 'psychic', 'status', 0, 600, 400, "The light of the crescent moon restores a quarter of its HP and its partner's, and cures them."],
  // common moves (patch 11-common-moves)
  bind: ['pbCommonMoves:Bind', 'normal', 'phys', 15, 480, 120, 'Coils round the target and squeezes. It is bound: it cannot switch out and loses a little HP every 3 s.'],
  snapTrap: ['pbCommonMoves:Snap Trap', 'grass', 'phys', 35, 480, 180, 'A steel trap comes up under the target and snaps shut on it. It is caught: it cannot switch out and loses a little HP every 3 s.'],
  growth: ['pbCommonMoves:Growth', 'normal', 'status', 0, 600, 320, 'Its body grows. Raises Attack and Sp. Atk (sharply in harsh sunlight).'],
  hiddenPower: ['pbCommonMoves:Hidden Power', 'normal', 'spec', 60, 180, 200, 'Orbs of light circle it, then fly at the target together.'],
  fairyWind: ['pbCommonMoves:Fairy Wind', 'fairy', 'spec', 40, 120, 160, 'Stirs up a fairy wind and strikes the target with it.'],
  sweetKiss: ['pbCommonMoves:Sweet Kiss', 'fairy', 'status', 0, 600, 200, 'Blows a kiss with sweet, angelic cuteness. Confuses the target.'],
  echoedVoice: ['pbCommonMoves:Echoed Voice', 'normal', 'spec', 40, 120, 170, 'An echoing voice. Used again within 6 s it grows 40 stronger each time, up to 200.'],
  struggleBug: ['pbCommonMoves:Struggle Bug', 'bug', 'spec', 50, 160, 150, 'Resisting, it strikes every foe near. Lowers their Sp. Atk.'],
  rockThrow: ['pbCommonMoves:Rock Throw', 'rock', 'phys', 50, 160, 200, 'Lifts a rock from the ground and hurls it at the target.'],
  playNice: ['pbCommonMoves:Play Nice', 'normal', 'status', 0, 360, 220, 'Befriends the target, lowering its Attack. Never misses, even through Protect.'],
  storedPower: ['pbCommonMoves:Stored Power', 'psychic', 'spec', 20, 180, 220, 'Attacks with stored power: 20 more for each stage its stats are raised.'],
  viseGrip: ['pbCommonMoves:Vise Grip', 'normal', 'phys', 55, 150, 120, 'Grips the target from both sides with huge pincers and squeezes.'],
  // Typhlosion's (patch 91-typhlosion-moves)
  incinerate: ['pbTyphlosionMoves:Incinerate', 'fire', 'spec', 60, 200, 220, 'Spits three balls of fire at the target, one after another.'],
  inferno: ['pbTyphlosionMoves:Inferno', 'fire', 'spec', 100, 420, 190, 'Engulfs the target in an intense, dark fire. Always burns it.'],
  // Lugia's moves (patch 21-lugia-moves)
  teraBlast: ['pbLugiaMoves:Tera Blast', 'normal', 'spec', 80, 270, 300, 'Crosses its wings, then fires a huge beam of crystalline light.'],
  brine: ['pbLugiaMoves:Brine', 'water', 'spec', 65, 210, 220, 'A jet of salt water. Twice as strong on a target down to half its HP.'],
  chillingWater: ['pbLugiaMoves:Chilling Water', 'water', 'spec', 50, 180, 240, "Shoots freezing water into the sky that comes down on the target. Lowers the target's Attack."],
  ominousWind: ['pbLugiaMoves:Ominous Wind', 'ghost', 'spec', 60, 200, 240, 'Blasts the target with a repulsive wind. May raise all its own stats at once.'],
  psychicNoise: ['pbLugiaMoves:Psychic Noise', 'psychic', 'spec', 75, 260, 220, 'Attacks with unpleasant sound waves. The target cannot heal for 6 s.'],
  gust: ['pbLugiaMoves:Gust', 'flying', 'spec', 40, 120, 180, 'A whirlwind from its wings runs across and catches the target.'],
  scaleShot: ['pbLugiaMoves:Scale Shot', 'dragon', 'phys', 25, 330, 200, 'Spins through the target 2 to 5 times. Raises its own Speed, lowers its Defense.'],
  dive: ['pbLugiaMoves:Dive', 'water', 'phys', 80, 330, 220, 'Plunges out of sight, then bursts up under the target in a column of water.'],
  punishment: ['pbLugiaMoves:Punishment', 'dark', 'phys', 60, 240, 140, 'The more the target has raised its stats, the stronger it is: 20 more a stage, up to 200.'],
  secretPower: ['pbLugiaMoves:Secret Power', 'normal', 'phys', 70, 240, 150, 'Attacks with a secret power. May paralyze the target.'],
  bulldoze: ['pbLugiaMoves:Bulldoze', 'ground', 'phys', 60, 220, 170, 'Stomps down on the ground and strikes every foe near. Lowers their Speed.'],
  skyDrop: ['pbLugiaMoves:Sky Drop', 'flying', 'phys', 60, 300, 180, 'Takes the target into the sky, then drops it.'],
  telekinesis: ['pbLugiaMoves:Telekinesis', 'psychic', 'status', 0, 600, 240, 'Makes the target float, helpless, for 1.5 s.'],
  psychUp: ['pbLugiaMoves:Psych Up', 'normal', 'status', 0, 600, 400, "Takes on the target's stat changes."],
  whirlwind: ['pbLugiaMoves:Whirlwind', 'normal', 'status', 0, 480, 200, 'Blows the target away: another of its team comes in.'],
  safeguard: ['pbLugiaMoves:Safeguard', 'normal', 'status', 0, 900, 400, 'A mystical veil keeps its side from status conditions and confusion for 12 s.'],
  // Shadow Lugia's own (patch 119-shadow-lugia)
  shadowBlast: ['pbShadowLugiaMoves:Shadow Blast', 'dark', 'phys', 80, 270, 300, 'A wicked blade of air, formed with a shadowy aura. High critical hit ratio.'],
  shadowStorm: ['pbShadowLugiaMoves:Shadow Storm', 'dark', 'spec', 95, 330, 260, 'Whips up a vicious tornado with a shadowy aura. It rolls over the arena and whirls up every foe in its way.'],
  // Machamp's (patch 116-machamp-moves)
  submission: ['pbMachampMoves:Submission', 'fighting', 'phys', 80, 210, 115, 'Grips the target, rolls over and over with it and slams it down. The user takes 1/4 recoil.'],
  lowSweep: ['pbMachampMoves:Low Sweep', 'fighting', 'phys', 65, 180, 115, "Drops down and sweeps the target's legs from under it. Lowers the target's Speed."],
  vitalThrow: ['pbMachampMoves:Vital Throw', 'fighting', 'phys', 70, 200, 115, 'Lets the target come, seizes it and throws it down behind itself. Slow to start; never misses.'],
  // Mewtwo's moves (patch 54-mewtwo-moves)
  psywave: ['pbMewtwoMoves:Psywave', 'psychic', 'spec', 0, 240, 190, "Sends a whirlwind of psychic power at the target. Takes 9 to 27% of the target's HP, by chance."],
  teleport: ['pbMewtwoMoves:Teleport', 'psychic', 'status', 0, 240, 400, 'Vanishes, out of reach of every attack, and comes back behind the target.'],
  disable: ['pbMewtwoMoves:Disable', 'normal', 'status', 0, 600, 260, 'Its eyes glow red: the target cannot use its last move for 8 s.'],
  // Fennekin's, which the engine has (looks of its own: patch 60-fennekin-moves)
  ember: ['advVulpix:Ember', 'fire', 'spec', 40, 120, 150, 'Spits three puffs of small flames. Each has a small chance to burn.'],
  lightScreen: ['rkGrim:Light Screen', 'psychic', 'status', 0, 900, 400, 'Puts up a wall that halves special damage to your side for 12 s.'],
  ironTail: ['pikachu:Iron Tail', 'steel', 'phys', 100, 240, 80, 'Swings a steel-hard tail into the target. 30% chance to lower its Defense.'],
  // Braixen's (patch 61-braixen-moves)
  psybeam: ['masquerain:Psybeam', 'psychic', 'spec', 65, 156, 130, 'A peculiar ray. 10% chance to confuse the target.'],
  // Zeraora's: Zoroark's (patch 93-zoroark-moves), with its own claws (patch 95-zeraora-moves)
  furySwipes: ['pbZoroarkMoves:Fury Swipes', 'normal', 'phys', 18, 110, 120, 'Rakes with its claws 2 to 5 times in a row.'],
  // Scolipede's (patch 102-scolipede-moves)
  poisonTail: ['pbScolipedeMoves:Poison Tail', 'poison', 'phys', 50, 120, 80, 'Strikes with a venomous tail. Critical hits land more often; 10% chance to poison.'],
  // Purrloin's (patch 110-purrloin-moves): two the engine has for others, two it lacked
  sandAttack: ['advEevee:Sand Attack', 'ground', 'status', 0, 300, 160, 'Kicks sand in the target\'s face, lowering its Accuracy.'],
  attract: ['pbLopunnyMoves:Attract', 'normal', 'status', 0, 600, 200, 'Hearts stream over to the target and it falls in love: for a moment it forgets to fight.'],
  thief: ['pbPurrloinMoves:Thief', 'dark', 'phys', 60, 150, 120, 'Snatches at the target and leaps away, with the item it holds if the user holds none.'],
  assist: ['pbPurrloinMoves:Assist', 'normal', 'phys', 70, 210, 200, 'Calls one of its team to strike for it, with that one\'s type; if nobody is left, Meowth or Oshawott comes.'],
  // Snivy's (patch 113-snivy-moves): two the engine lacked, and those it has for others
  leafTornado: ['pbSnivyMoves:Leaf Tornado', 'grass', 'spec', 65, 168, 180, "Sends a whirlwind of sharp leaves after the target. 50% chance to lower its Accuracy."],
  wrap: ['pbSnivyMoves:Wrap', 'normal', 'phys', 15, 480, 120, 'Coils round the target and squeezes. It is bound: it cannot switch out and loses a little HP every 3 s.'],
  energyBall: ['grotleAP:Energy Ball', 'grass', 'spec', 90, 210, 200, "10% chance to lower the target's Sp. Def by 1."],
  grassKnot: ['raichu:Grass Knot', 'grass', 'spec', 80, 192, 200, 'Snares the target with grass and trips it. The heavier the target, the stronger: 20 power, up to 120 at 200 kg.'],
  grassPledge: ['pbDecidueyeMoves:Grass Pledge', 'grass', 'spec', 80, 300, 200, 'Strikes the ground: pillars of light run over to the target, and the greatest rises under it.'],
  slam: ['onix:Slam', 'normal', 'phys', 80, 300, 240, 'No additional effect.'],
  // Salandit's and Salazzle's (patch 120-salazzle-moves)
  venomDrench: ['pbSalazzleMoves:Venom Drench', 'poison', 'status', 0, 480, 200, 'A violet cloud rains venom on the target. If it is poisoned, its Attack, Sp. Atk and Speed fall; if not, the move fails.'],
  // Electric Pokémon's (patch 123-thunder-moves)
  thunderCage: ['pbThunderMoves:Thunder Cage', 'electric', 'spec', 80, 300, 210, 'Shuts the target in a cage of sparking electricity. It is trapped: it cannot switch out and loses a little HP every 3 s.'],
  wildboltStorm: ['pbThunderMoves:Wildbolt Storm', 'electric', 'spec', 100, 380, 220, 'A thunderous storm round the target: lightning strikes every foe in it four times. 20% chance to paralyze.'],
  eerieImpulse: ['pbThunderMoves:Eerie Impulse', 'electric', 'status', 0, 480, 200, "Waves of electricity from its body harshly lower the target's Sp. Atk."],
  // Genesect's, and others' that learn it by level (patch 126-genesect-moves)
  magnetBomb: ['pbGenesectMoves:Magnet Bomb', 'steel', 'phys', 60, 150, 200, 'Steel bombs stick to the target, draw together and go off. Never misses.'],
  // Sprigatito's and Rowlet's lines' (their looks: patch 127-floragato-moves)
  leafage: ['advRowlet:Leafage', 'grass', 'phys', 40, 110, 180, 'Sends leaves flying at the target.'],
  // Ralts's and Kirlia's: Gardevoir's (patch 89-gardevoir-moves)
  confusion: ['advRalts:Confusion', 'psychic', 'spec', 50, 130, 180, 'Twists the target with a psychic force. 10% chance to confuse.'],
  disarmingVoice: ['advRalts:Disarming Voice', 'fairy', 'spec', 40, 120, 200, "Sings a charming song that reaches the target's heart. Never misses."],
  taunt: ['crawdauntYT:Taunt', 'dark', 'status', 0, 360, 220, "Target can't use status moves its next 3 turns."],
  protect: ['weavile:Protect', 'normal', 'status', 0, 600, 400, 'Raises a dome that blocks every attack while it stands. Waits 7 s, and 3 s longer after each use (back to 7 s on a switch).'],
};
// Hidden Power of each type it can take (every type but Normal and Fairy): hiddenPowerFire, ...
const HIDDEN_POWER_TYPES = ['fighting', 'flying', 'poison', 'ground', 'rock', 'bug', 'ghost', 'steel', 'fire', 'water', 'grass', 'electric', 'psychic', 'ice', 'dragon', 'dark'];
const capitalized = (word) => word[0].toUpperCase() + word.slice(1);
for (const type of HIDDEN_POWER_TYPES)
  MOVES[`hiddenPower${capitalized(type)}`] = [`pbCommonMoves:Hidden Power ${capitalized(type)}`, type, 'spec', 60, 180, 200, `Hidden Power of the ${capitalized(type)} type: orbs of light circle it, then fly at the target together.`];

/** Pokémon (species.json keys; their skins follow) -> the moves they get. */
const GIVE = {
  mewtwo: ['psystrike', 'psywave', 'teleport', 'disable'], mewtwomegax: ['psywave', 'teleport', 'disable'], mewtwomegay: ['psystrike', 'psywave', 'teleport', 'disable'],
  lugia: ['aeroblast', 'teraBlast', 'brine', 'chillingWater', 'ominousWind', 'psychicNoise', 'gust', 'scaleShot', 'dive', 'punishment', 'secretPower',
    'bulldoze', 'skyDrop', 'telekinesis', 'psychUp', 'whirlwind', 'safeguard'],
  lugiashadow: ['shadowBlast', 'shadowStorm'],
  machop: ['submission', 'lowSweep', 'vitalThrow'], machokealtcolor: ['submission', 'lowSweep', 'vitalThrow'], // (Machoke itself is in public/roster.json)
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
  genesect: ['technoBlast', 'magnetBomb'],
  magnemite: ['magnetBomb'], magnetonaltcolor: ['magnetBomb'], probopass: ['magnetBomb'], // (Magneton, Magnezone and Probopass are in public/roster.json too)
  zeraora: ['plasmaFists', 'furySwipes'], zeraoramega: ['plasmaFists', 'furySwipes'],
  sirfetchd: ['meteorAssault'],
  silvally: ['multiAttack'],
  keldeo: ['secretSword'], keldeoresolute: ['secretSword'],
  kyurem: ['glaciate'], kyuremblack: ['glaciate', 'freezeShock'], kyuremwhite: ['glaciate', 'iceBurn'],
  kyuremblackskytemple: ['glaciate', 'freezeShock'], kyuremwhiteskytemple: ['glaciate', 'iceBurn'],
  diancie: ['diamondStorm'], dianciemega: ['diamondStorm'],
  victini: ['vCreate', 'searingShot'],
  yveltal: ['oblivionWing'],
  zygarde: ['thousandArrows', 'landsWrath'], zygarde10: ['thousandArrows', 'landsWrath'], zygardecomplete: ['thousandArrows', 'landsWrath'],
  zygardemega: ['thousandArrows', 'landsWrath', 'nihilLight'], zygardecompleteskytemple: ['thousandArrows', 'landsWrath'],
  zygardemegaskytemple: ['thousandArrows', 'landsWrath', 'nihilLight'],
  regigigas: ['crushGrip'],
  lunala: ['moongeistBeam'],
  eternatus: ['dynamaxCannon', 'eternabeam'], eternatuseternamax: ['dynamaxCannon', 'eternabeam'],
  necrozma: ['prismaticLaser', 'photonGeyser'], necrozmaultra: ['prismaticLaser', 'photonGeyser'],
  latias: ['mistBall'], latiasmega: ['mistBall'],
  heatran: ['magmaStorm'], heatranmega: ['magmaStorm'],
  cresselia: ['lunarBlessing'],
  tornadus: ['bleakwindStorm'], tornadustherian: ['bleakwindStorm'],
  landorus: ['sandsearStorm'], landorustherian: ['sandsearStorm'],
  enamorus: ['springtideStorm'], enamorustherian: ['springtideStorm'],
  wochien: ['ruination'], chienpao: ['ruination'], tinglu: ['ruination'], tinglutemp: ['ruination'], chiyu: ['ruination'],
  pecharunt: ['malignantChain'], ironleaves: ['psyblade'], ironboulder: ['mightyCleave'], ironcrown: ['tachyonCutter'],
  tapukoko: ['naturesMadness'], tapulele: ['naturesMadness'], tapubulu: ['naturesMadness'], tapufini: ['naturesMadness'],
  uxie: ['mysticalPower'], mesprit: ['mysticalPower'], azelf: ['mysticalPower'],
  regidrago: ['dragonEnergy'], urshifu: ['wickedBlow'], urshifurapidstrike: ['surgingStrikes'], zarude: ['jungleHealing'],
  calyrexicerider: ['glacialLance'], calyrexshadowrider: ['astralBarrage'],
  deoxys: ['psychoBoost'], deoxysattack: ['psychoBoost'], deoxysdefense: ['psychoBoost'], deoxysspeed: ['psychoBoost'],
  deoxysattackaltcolor: ['psychoBoost'], deoxysdefensealtcolor: ['psychoBoost'], deoxysspeedaltcolor: ['psychoBoost'],
  jirachi: ['doomDesire'],
  solgaleo: ['sunsteelStrike'],
  zaciancrownedsword: ['behemothBlade'],
  zamazentacrownedshield: ['behemothBash'],
  melmetal: ['doubleIronBash'],
  shaymin: ['seedFlare'], shayminsky: ['seedFlare'],
  hoopa: ['hyperspaceHole', 'hyperspaceFury'], hoopaunbound: ['hyperspaceHole', 'hyperspaceFury'],
  xerneas: ['geomancy'],
  manaphy: ['tailGlow', 'heartSwap'],
  meloetta: ['relicSong'], meloettapirouette: ['relicSong'],
  // common moves (patch 11-common-moves); Carnivine's (Bind, Growth) go in public/roster.json, not this file's
  unown: ['hiddenPower', ...HIDDEN_POWER_TYPES.map((type) => `hiddenPower${capitalized(type)}`)],
  spritzee: ['fairyWind', 'sweetKiss'], aromatisse: ['fairyWind', 'sweetKiss', 'echoedVoice'],
  blipbug: ['struggleBug'],
  fennekin: ['ember', 'lightScreen', 'ironTail'],
  braixen: ['ember', 'lightScreen', 'psybeam', 'hiddenPower'],
  mawilealtcolor: ['fairyWind'], mawilemega: ['fairyWind'], // (Mawile itself is in public/roster.json)
  typhlosionaltcolor: ['incinerate', 'inferno'], // (Typhlosion itself and Hisuian Typhlosion, that learns only Inferno, are in public/roster.json)
  scolipede: ['poisonTail'],
  purrloin: ['furySwipes', 'sandAttack', 'attract', 'thief', 'assist'],
  snivy: ['leafTornado', 'wrap', 'energyBall', 'grassKnot', 'grassPledge', 'ironTail', 'slam', 'attract', 'taunt', 'protect'], servine: ['leafTornado'],
  sprigatito: ['leafage'], floragato: ['leafage'], meowscarada: ['leafage'], rowlet: ['leafage'], dartrix: ['leafage'], // (Meowscarada and Decidueye are in public/roster.json too)
  ralts: ['confusion', 'disarmingVoice'], kirlia: ['confusion', 'disarmingVoice'],
  salandit: ['venomDrench'], salazzle: ['venomDrench'],
  regieleki: ['thunderCage'], thundurus: ['wildboltStorm'], thundurustherian: ['wildboltStorm'],
  // (Eerie Impulse: who learns it by level or from its parents in the games; Electrode, Lanturn and Ampharos are in public/roster.json too)
  voltorb: ['eerieImpulse'], electrode: ['eerieImpulse'], mareep: ['eerieImpulse'], flaaffy: ['eerieImpulse'], ampharosmega: ['eerieImpulse'],
  lanturnaltcolor: ['eerieImpulse'],
  // (Wrap: who uses it in the anime)
  ekans: ['wrap'], arbok: ['wrap'], lickitung: ['wrap'], lickilicky: ['wrap'], seviper: ['wrap'],
  stunfiskgalar: ['snapTrap'],
  stonjourner: ['rockThrow'],
  indeedee: ['playNice', 'storedPower'], indeedeefemale: ['playNice', 'storedPower'], indeedeealternatefemale: ['playNice', 'storedPower'],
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
