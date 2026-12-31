// The 3D move tables: MOVES3D and MOVES3D_V2 map a move name to its def (the hooks moves/index.js drives; it picks MOVES3D when
// env.blocks is set, else MOVES3D_V2). Both are built with Object.assign from the move files below, so when two files define the
// same name the one merged later wins:
//   MOVES3D:    famH, ARCH_MOVES, a–h, v2, v2b, famA–famG, rend
//   MOVES3D_V2: famH, v2, v2b, famA–famG, rend
// ARCH_MOVES (281 moves built from the arch.js archetypes) and the custom files a–h are all defined again by files merged after
// them, so none of their defs ends up in MOVES3D, and MOVES3D_V2 leaves them out. As a result both tables hold the same 378
// names, each mapped to the def of the same file; only the order of their keys differs (checked by parsing the vendor files).
// ARCH_MOVES is still built when the module loads.
// A palette is [main, light, hot (near white), dark], like the kit's TYPE palettes.

import {
  strike,
  beam,
  orb,
  quake,
  erupt,
  storm,
  sky,
  buff,
  dash,
  wave,
  cast,
  shield,
  drain,
  nova,
  psy,
  zap,
  cone,
  sound,
  shots,
  flatIfOwn,
} from '/view3d/moves/arch.js';
// Palettes of ARCH_MOVES. Blue: Sacred Sword, Force Palm, Aura Sphere.
const BLUE_COLORS = [
    [60, 150, 255],
    [140, 210, 255],
    [236, 250, 255],
    [20, 70, 190],
  ],
  // Orange: Giga Impact, Hyper Beam.
  ORANGE_COLORS = [
    [255, 150, 70],
    [255, 210, 150],
    [255, 250, 230],
    [200, 80, 30],
  ],
  // Mud brown: Mud Shot, Mud Bomb, Surf, Muddy Water.
  MUD_COLORS = [
    [140, 100, 60],
    [186, 150, 100],
    [230, 210, 170],
    [90, 60, 34],
  ],
  // Wood brown with leaf green: Wood Hammer, Frenzy Plant, Drum Beating.
  WOOD_COLORS = [
    [150, 104, 56],
    [110, 180, 70],
    [220, 240, 170],
    [90, 60, 30],
  ],
  // Sand: Sandstorm.
  SAND_COLORS = [
    [214, 186, 120],
    [236, 216, 160],
    [255, 246, 214],
    [160, 130, 80],
  ],
  // Ice: Icicle Crash, Avalanche, Blizzard, Freeze-Dry, Hail.
  ICE_COLORS = [
    [200, 236, 255],
    [255, 255, 255],
    [255, 255, 255],
    [130, 190, 240],
  ],
  // Pink petals with a green dark: Petal Blizzard, Petal Dance, Floral Healing.
  PETAL_COLORS = [
    [255, 140, 190],
    [255, 196, 222],
    [255, 240, 246],
    [120, 200, 90],
  ],
  // Gold: Pollen Puff, Swift, Pay Day, Supersonic, Morning Sun, Sunny Day, Reflect.
  GOLD_COLORS = [
    [255, 204, 40],
    [255, 232, 130],
    [255, 252, 220],
    [200, 140, 0],
  ],
  // Healing green: Recover, Roost, Rest, Slack Off, Synthesis.
  HEAL_COLORS = [
    [110, 230, 130],
    [190, 255, 190],
    [240, 255, 240],
    [40, 160, 80],
  ],
  // Lava: Earth Power, Lava Plume, Explosion, Self-Destruct, Eruption.
  LAVA_COLORS = [
    [255, 90, 20],
    [255, 170, 40],
    [255, 240, 170],
    [90, 30, 20],
  ],
  // Bone white: Bone Rush.
  BONE_COLORS = [
    [236, 230, 210],
    [255, 252, 240],
    [255, 255, 255],
    [170, 160, 140],
  ];
// The custom move files, each a CUSTOM map of move name to def.
import { CUSTOM as aMoves } from '/view3d/moves/custom/a.js';
import { CUSTOM as bMoves } from '/view3d/moves/custom/b.js';
import { CUSTOM as cMoves } from '/view3d/moves/custom/c.js';
import { CUSTOM as dMoves } from '/view3d/moves/custom/d.js';
import { CUSTOM as eMoves } from '/view3d/moves/custom/e.js';
import { CUSTOM as fMoves } from '/view3d/moves/custom/f.js';
import { CUSTOM as gMoves } from '/view3d/moves/custom/g.js';
import { CUSTOM as hMoves } from '/view3d/moves/custom/h.js';
import { CUSTOM as v2Moves } from '/view3d/moves/custom/v2.js';
import { CUSTOM as v2bMoves } from '/view3d/moves/custom/v2b.js';
import { CUSTOM as famAMoves } from '/view3d/moves/custom/famA.js';
import { CUSTOM as famBMoves } from '/view3d/moves/custom/famB.js';
import { CUSTOM as famCMoves } from '/view3d/moves/custom/famC.js';
import { CUSTOM as famDMoves } from '/view3d/moves/custom/famD.js';
import { CUSTOM as famEMoves } from '/view3d/moves/custom/famE.js';
import { CUSTOM as famFMoves } from '/view3d/moves/custom/famF.js';
import { CUSTOM as famGMoves } from '/view3d/moves/custom/famG.js';
import { CUSTOM as famHMoves } from '/view3d/moves/custom/famH.js';
import { CUSTOM as rendMoves } from '/view3d/moves/custom/rend.js';
// Moves built from the arch.js archetypes, each with its type, kind and options. Every one of them is defined again by a
// custom file merged later into MOVES3D (see the header), so none of these defs is looked up.
const ARCH_MOVES = {
    'Dragon Claw': strike({
      type: 'dragon',
      kind: 'claw',
    }),
    'Shadow Claw': strike({
      type: 'ghost',
      kind: 'claw',
    }),
    'Metal Claw': strike({
      type: 'steel',
      kind: 'claw',
    }),
    'Crush Claw': strike({
      type: 'normal',
      kind: 'claw',
      size: 1.2,
    }),
    Slash: strike({
      type: 'normal',
      kind: 'slash',
    }),
    Cut: strike({
      type: 'normal',
      kind: 'slash',
    }),
    'Fury Cutter': strike({
      type: 'bug',
      kind: 'slash',
      n: 2,
    }),
    'Leaf Blade': strike({
      type: 'grass',
      kind: 'slash',
      n: 2,
      size: 1.15,
    }),
    'Night Slash': strike({
      type: 'dark',
      kind: 'slash',
      n: 2,
    }),
    'X-Scissor': strike({
      type: 'bug',
      kind: 'cross',
    }),
    'Cross Poison': strike({
      type: 'poison',
      kind: 'cross',
    }),
    'Aqua Cutter': strike({
      type: 'water',
      kind: 'slash',
      n: 2,
    }),
    Retaliate: strike({
      type: 'normal',
      kind: 'claw',
    }),
    'Knock Off': strike({
      type: 'dark',
      kind: 'slash',
      size: 1.2,
    }),
    'Vine Whip': strike({
      type: 'grass',
      kind: 'slash',
    }),
    'Steel Wing': strike({
      type: 'steel',
      kind: 'cross',
    }),
    'Wing Attack': strike({
      type: 'flying',
      kind: 'cross',
    }),
    'Dual Wingbeat': strike({
      type: 'flying',
      kind: 'slash',
    }),
    'Sacred Sword': strike({
      type: 'fighting',
      kind: 'chop',
      size: 1.5,
      colors: BLUE_COLORS,
    }),
    'Kowtow Cleave': strike({
      type: 'dark',
      kind: 'chop',
      size: 1.4,
    }),
    'Foul Play': strike({
      type: 'dark',
      kind: 'slash',
    }),
    Pursuit: strike({
      type: 'dark',
      kind: 'slash',
    }),
    Feint: strike({
      type: 'normal',
      kind: 'slash',
    }),
    'Phantom Force': strike({
      type: 'ghost',
      kind: 'slash',
      size: 1.3,
      n: 2,
    }),
    'Shadow Sneak': strike({
      type: 'ghost',
      kind: 'slash',
    }),
    'Spirit Break': strike({
      type: 'fairy',
      kind: 'cross',
      size: 1.1,
    }),
    Payback: strike({
      type: 'dark',
      kind: 'slash',
      size: 1.1,
    }),
    'Iron Tail': strike({
      type: 'steel',
      kind: 'chop',
      size: 1.2,
    }),
    'Aqua Tail': strike({
      type: 'water',
      kind: 'chop',
      size: 1.2,
    }),
    'Brick Break': strike({
      type: 'fighting',
      kind: 'chop',
    }),
    'Karate Chop': strike({
      type: 'fighting',
      kind: 'chop',
    }),
    'Throat Chop': strike({
      type: 'dark',
      kind: 'chop',
    }),
    'Hammer Arm': strike({
      type: 'fighting',
      kind: 'chop',
      size: 1.4,
    }),
    Crabhammer: strike({
      type: 'water',
      kind: 'chop',
      size: 1.4,
    }),
    'Wood Hammer': strike({
      colors: WOOD_COLORS,
      kind: 'chop',
      size: 1.6,
    }),
    'Bone Rush': strike({
      colors: BONE_COLORS,
      kind: 'chop',
    }),
    'Low Kick': strike({
      type: 'fighting',
      kind: 'slash',
    }),
    'Rock Climb': strike({
      type: 'rock',
      kind: 'chop',
    }),
    'Close Combat': strike({
      type: 'fighting',
      kind: 'fist',
    }),
    Superpower: strike({
      type: 'fighting',
      kind: 'fist',
      size: 1.4,
    }),
    'Meteor Mash': strike({
      type: 'steel',
      kind: 'fist',
      size: 1.35,
      power: 1.3,
    }),
    'Thunder Punch': strike({
      type: 'electric',
      kind: 'fist',
    }),
    'Fire Punch': strike({
      type: 'fire',
      kind: 'fist',
    }),
    'Ice Punch': strike({
      type: 'ice',
      kind: 'fist',
    }),
    'Bullet Punch': strike({
      type: 'steel',
      kind: 'fist',
      size: 0.85,
    }),
    'Mach Punch': strike({
      type: 'fighting',
      kind: 'fist',
      size: 0.85,
    }),
    'Dizzy Punch': strike({
      type: 'normal',
      kind: 'fist',
    }),
    'Dynamic Punch': strike({
      type: 'fighting',
      kind: 'fist',
      size: 1.4,
      power: 1.5,
    }),
    'Focus Punch': strike({
      type: 'fighting',
      kind: 'fist',
      size: 1.6,
      power: 1.6,
    }),
    'Force Palm': strike({
      type: 'fighting',
      kind: 'fist',
      colors: BLUE_COLORS,
    }),
    'Shadow Punch': strike({
      type: 'ghost',
      kind: 'fist',
    }),
    'Sky Uppercut': strike({
      type: 'fighting',
      kind: 'fist',
      size: 1.2,
    }),
    'Sucker Punch': strike({
      type: 'dark',
      kind: 'fist',
    }),
    'Rock Smash': strike({
      type: 'fighting',
      kind: 'fist',
    }),
    'Seismic Toss': strike({
      type: 'fighting',
      kind: 'fist',
      size: 1.3,
    }),
    'Drain Punch': drain({
      type: 'fighting',
      kind: 'fist',
      orb: 'grass',
    }),
    'Blaze Kick': strike({
      type: 'fire',
      kind: 'thrust',
    }),
    'Double Kick': strike({
      type: 'fighting',
      kind: 'thrust',
      size: 0.9,
    }),
    'High Jump Kick': strike({
      type: 'fighting',
      kind: 'thrust',
      size: 1.4,
      power: 1.4,
    }),
    'Triple Axel': strike({
      type: 'ice',
      kind: 'thrust',
    }),
    'Fury Attack': strike({
      type: 'normal',
      kind: 'thrust',
      size: 0.8,
    }),
    'Poison Jab': strike({
      type: 'poison',
      kind: 'thrust',
    }),
    Lunge: strike({
      type: 'bug',
      kind: 'thrust',
    }),
    'First Impression': strike({
      type: 'bug',
      kind: 'thrust',
      size: 1.3,
    }),
    Megahorn: strike({
      type: 'bug',
      kind: 'thrust',
      size: 1.6,
      power: 1.4,
    }),
    'Horn Attack': strike({
      type: 'normal',
      kind: 'thrust',
    }),
    Lick: strike({
      type: 'ghost',
      kind: 'thrust',
      size: 0.8,
    }),
    Crunch: strike({
      type: 'dark',
      kind: 'bite',
    }),
    Bite: strike({
      type: 'dark',
      kind: 'bite',
      size: 0.85,
    }),
    'Fire Fang': strike({
      type: 'fire',
      kind: 'bite',
    }),
    'Ice Fang': strike({
      type: 'ice',
      kind: 'bite',
    }),
    'Thunder Fang': strike({
      type: 'electric',
      kind: 'bite',
    }),
    'Poison Fang': strike({
      type: 'poison',
      kind: 'bite',
    }),
    'Psychic Fangs': strike({
      type: 'psychic',
      kind: 'bite',
      size: 1.3,
    }),
    'Leech Life': drain({
      type: 'bug',
      kind: 'bite',
      orb: 'grass',
    }),
    'Play Rough': strike({
      type: 'fairy',
      kind: 'cross',
      size: 1.2,
    }),
    'Extreme Speed': dash({
      type: 'normal',
      style: 'speed',
    }),
    'Quick Attack': dash({
      type: 'normal',
      style: 'speed',
      size: 1,
    }),
    Accelerock: dash({
      type: 'rock',
      style: 'speed',
      size: 1.1,
    }),
    'Aerial Ace': dash({
      type: 'flying',
      style: 'speed',
      size: 1.1,
    }),
    Acrobatics: dash({
      type: 'flying',
      style: 'speed',
      size: 1.3,
    }),
    'U-turn': dash({
      type: 'bug',
      style: 'speed',
      size: 1.1,
    }),
    Tackle: dash({
      type: 'normal',
      style: 'speed',
      size: 1,
    }),
    Facade: dash({
      type: 'normal',
      style: 'aura',
      size: 1.2,
    }),
    Headbutt: dash({
      type: 'normal',
      style: 'aura',
      size: 1.2,
    }),
    'Take Down': dash({
      type: 'normal',
      style: 'aura',
      size: 1.5,
    }),
    'Double-Edge': dash({
      type: 'normal',
      style: 'aura',
      size: 1.8,
    }),
    'Giga Impact': dash({
      colors: ORANGE_COLORS,
      style: 'aura',
      size: 2.2,
    }),
    'Skull Bash': dash({
      type: 'normal',
      style: 'aura',
      size: 1.9,
    }),
    'Raging Bull': dash({
      type: 'normal',
      style: 'aura',
      size: 1.6,
    }),
    Outrage: dash({
      type: 'dragon',
      style: 'fire',
      size: 1.6,
    }),
    'Dragon Rush': dash({
      type: 'dragon',
      style: 'aura',
      size: 1.7,
    }),
    'Iron Head': dash({
      type: 'steel',
      style: 'aura',
      size: 1.4,
    }),
    'Zen Headbutt': dash({
      type: 'psychic',
      style: 'aura',
      size: 1.4,
    }),
    'Head Smash': dash({
      type: 'rock',
      style: 'aura',
      size: 2,
      slam: true,
    }),
    'Flare Blitz': dash({
      type: 'fire',
      style: 'fire',
      size: 1.8,
    }),
    'Flame Charge': dash({
      type: 'fire',
      style: 'fire',
      size: 1.2,
    }),
    'Flame Wheel': dash({
      type: 'fire',
      style: 'fire',
      size: 1.3,
    }),
    'Heat Crash': dash({
      type: 'fire',
      style: 'fire',
      size: 1.8,
      slam: true,
    }),
    'Volt Tackle': dash({
      type: 'electric',
      style: 'bolt',
      size: 1.9,
    }),
    'Wild Charge': dash({
      type: 'electric',
      style: 'bolt',
      size: 1.6,
    }),
    'Aqua Jet': dash({
      type: 'water',
      style: 'aura',
      size: 1.1,
    }),
    'Flip Turn': dash({
      type: 'water',
      style: 'aura',
      size: 1.2,
    }),
    Liquidation: dash({
      type: 'water',
      style: 'aura',
      size: 1.5,
    }),
    Waterfall: dash({
      type: 'water',
      style: 'aura',
      size: 1.5,
    }),
    'Wave Crash': dash({
      type: 'water',
      style: 'aura',
      size: 1.9,
    }),
    'Grassy Glide': dash({
      type: 'grass',
      style: 'aura',
      size: 1.2,
    }),
    'Brave Bird': dash({
      type: 'flying',
      style: 'aura',
      size: 1.9,
    }),
    'Sky Attack': dash({
      type: 'flying',
      style: 'aura',
      size: 2.1,
    }),
    Fly: dash({
      type: 'flying',
      style: 'aura',
      size: 1.5,
      slam: true,
    }),
    Bounce: dash({
      type: 'flying',
      style: 'aura',
      size: 1.5,
      slam: true,
    }),
    'Body Slam': dash({
      type: 'normal',
      style: 'aura',
      size: 1.6,
      slam: true,
    }),
    'Body Press': dash({
      type: 'fighting',
      style: 'aura',
      size: 1.7,
      slam: true,
    }),
    'Heavy Slam': dash({
      type: 'steel',
      style: 'aura',
      size: 1.9,
      slam: true,
    }),
    'Flying Press': dash({
      type: 'fighting',
      style: 'aura',
      size: 1.6,
      slam: true,
    }),
    'High Horsepower': dash({
      type: 'ground',
      style: 'aura',
      size: 1.6,
      slam: true,
    }),
    'Drill Peck': dash({
      type: 'flying',
      style: 'drill',
      size: 1.3,
    }),
    'Drill Run': dash({
      type: 'ground',
      style: 'drill',
      size: 1.4,
    }),
    'Gyro Ball': dash({
      type: 'steel',
      style: 'drill',
      size: 1.5,
    }),
    'Ice Spinner': dash({
      type: 'ice',
      style: 'drill',
      size: 1.3,
    }),
    'Rapid Spin': dash({
      type: 'normal',
      style: 'drill',
      size: 1,
    }),
    Rollout: dash({
      type: 'rock',
      style: 'drill',
      size: 1.2,
    }),
    Flamethrower: beam({
      type: 'fire',
      style: 'fire',
    }),
    'Ice Beam': beam({
      type: 'ice',
      style: 'ray',
      w: 4.5,
    }),
    'Hyper Beam': beam({
      colors: ORANGE_COLORS,
      style: 'ray',
      w: 8,
    }),
    'Solar Beam': beam({
      type: 'grass',
      style: 'ray',
      w: 8,
      colors: [
        [190, 240, 80],
        [240, 255, 150],
        [255, 255, 230],
        [80, 180, 50],
      ],
    }),
    'Flash Cannon': beam({
      type: 'steel',
      style: 'ray',
      w: 5.5,
    }),
    'Dragon Pulse': beam({
      type: 'dragon',
      style: 'pulse',
      w: 5.5,
    }),
    'Dark Pulse': beam({
      type: 'dark',
      style: 'pulse',
      w: 5,
    }),
    'Hydro Pump': beam({
      type: 'water',
      style: 'stream',
      w: 7,
    }),
    'Hydro Cannon': beam({
      type: 'water',
      style: 'stream',
      w: 10,
    }),
    'Water Gun': beam({
      type: 'water',
      style: 'stream',
      w: 4,
    }),
    Scald: beam({
      type: 'water',
      style: 'stream',
      w: 5.5,
    }),
    'Snipe Shot': beam({
      type: 'water',
      style: 'ray',
      w: 3,
    }),
    'Mud Shot': beam({
      colors: MUD_COLORS,
      style: 'stream',
      w: 5,
    }),
    'Giga Drain': beam({
      type: 'grass',
      style: 'pulse',
      w: 4,
    }),
    'Dragon Breath': beam({
      type: 'dragon',
      style: 'fire',
      w: 6,
    }),
    'Power Gem': beam({
      type: 'rock',
      style: 'ray',
      w: 4,
      colors: [
        [255, 120, 200],
        [255, 200, 240],
        [255, 255, 255],
        [140, 80, 220],
      ],
    }),
    'Blast Burn': beam({
      type: 'fire',
      style: 'fire',
      w: 10,
    }),
    Overheat: beam({
      type: 'fire',
      style: 'fire',
      w: 9,
    }),
    'Razor Wind': beam({
      type: 'flying',
      style: 'wind',
      w: 6,
    }),
    'Silver Wind': beam({
      type: 'bug',
      style: 'wind',
      w: 6,
      colors: [
        [214, 224, 236],
        [240, 246, 255],
        [255, 255, 255],
        [150, 170, 200],
      ],
    }),
    'Icy Wind': beam({
      type: 'ice',
      style: 'wind',
      w: 6,
    }),
    Thunderbolt: zap({
      type: 'electric',
    }),
    'Shock Wave': zap({
      type: 'electric',
      w: 2,
    }),
    'Shadow Ball': orb({
      type: 'ghost',
      r: 7,
      burst: 1.4,
    }),
    'Aura Sphere': orb({
      colors: BLUE_COLORS,
      r: 7.5,
      burst: 1.5,
    }),
    Moonblast: orb({
      type: 'fairy',
      r: 9,
      burst: 1.5,
    }),
    'Fire Blast': orb({
      type: 'fire',
      r: 10,
      burst: 1.9,
    }),
    'Sludge Bomb': orb({
      type: 'poison',
      r: 7,
      burst: 1.4,
    }),
    'Focus Blast': orb({
      type: 'fighting',
      r: 10,
      burst: 1.8,
    }),
    'Energy Ball': orb({
      type: 'grass',
      r: 7.5,
      burst: 1.4,
    }),
    'Electro Ball': orb({
      type: 'electric',
      r: 7,
      burst: 1.4,
    }),
    'Dragon Rage': orb({
      type: 'dragon',
      r: 7,
      burst: 1.3,
    }),
    'Water Pulse': orb({
      type: 'water',
      r: 7,
      burst: 1.3,
    }),
    'Mud Bomb': orb({
      colors: MUD_COLORS,
      shape: 'rock',
      r: 6.5,
      burst: 1.2,
    }),
    'Gunk Shot': orb({
      type: 'poison',
      shape: 'rock',
      r: 9,
      burst: 1.6,
    }),
    'Egg Bomb': orb({
      type: 'normal',
      shape: 'rock',
      r: 7,
      burst: 1.6,
    }),
    'Pollen Puff': orb({
      colors: GOLD_COLORS,
      r: 8,
      burst: 1.3,
    }),
    'Rock Wrecker': orb({
      type: 'rock',
      shape: 'rock',
      r: 14,
      burst: 2.2,
    }),
    'Water Shuriken': orb({
      type: 'water',
      shape: 'shuriken',
      r: 7,
      multi: true,
      burst: 0.9,
    }),
    'Air Slash': orb({
      type: 'flying',
      shape: 'blade',
      r: 10,
      multi: true,
      burst: 0.9,
    }),
    'Psycho Cut': orb({
      type: 'psychic',
      shape: 'blade',
      r: 9,
      multi: true,
      burst: 0.9,
    }),
    'Sonic Boom': orb({
      type: 'normal',
      shape: 'blade',
      r: 8,
    }),
    'Tri Attack': orb({
      type: 'normal',
      shape: 'tri',
      r: 9,
      burst: 1.4,
    }),
    'Gear Grind': orb({
      type: 'steel',
      shape: 'gear',
      r: 9,
      multi: true,
      burst: 1,
    }),
    'Seed Bomb': orb({
      type: 'grass',
      shape: 'rock',
      r: 5,
      multi: true,
      burst: 1,
    }),
    'Dragon Darts': orb({
      type: 'dragon',
      shape: 'arrow',
      r: 7,
      multi: true,
      burst: 1,
    }),
    'Mystical Fire': erupt({
      type: 'fire',
      add: true,
      dust: false,
      n: 9,
      h: 1.6,
    }),
    'Will-O-Wisp': cast({
      type: 'fire',
      n: 3,
      colors: [
        [90, 150, 255],
        [170, 210, 255],
        [240, 250, 255],
        [40, 70, 200],
      ],
    }),
    'Bullet Seed': shots({
      type: 'grass',
      shape: 'seed',
      r: 3,
    }),
    'Pin Missile': shots({
      type: 'bug',
      shape: 'spike',
      r: 2.4,
    }),
    'Ice Shard': shots({
      type: 'ice',
      shape: 'spike',
      r: 2.8,
    }),
    Swift: shots({
      colors: GOLD_COLORS,
      shape: 'star',
      r: 5,
      add: true,
    }),
    Psyshock: shots({
      type: 'psychic',
      shape: 'spike',
      r: 2.8,
      add: true,
    }),
    'Pay Day': shots({
      colors: GOLD_COLORS,
      shape: 'coin',
      r: 4,
    }),
    'Ancient Power': shots({
      type: 'rock',
      shape: 'box',
      r: 4,
    }),
    'Razor Leaf': shots({
      type: 'grass',
      shape: 'leaf',
      r: 5,
    }),
    Metronome: shots({
      type: 'normal',
      shape: 'star',
      r: 4,
      add: true,
    }),
    'Mirror Move': shots({
      type: 'flying',
      shape: 'star',
      r: 4,
      add: true,
    }),
    'Spit Up': shots({
      type: 'normal',
      shape: 'ball',
      r: 5,
    }),
    Earthquake: quake({
      type: 'ground',
    }),
    Magnitude: quake({
      type: 'ground',
    }),
    'Stone Edge': erupt({
      type: 'rock',
      n: 8,
      h: 1.4,
    }),
    'Earth Power': erupt({
      colors: LAVA_COLORS,
      n: 8,
      h: 1.1,
    }),
    Dig: erupt({
      type: 'ground',
      n: 6,
      h: 0.8,
    }),
    'Frenzy Plant': erupt({
      colors: WOOD_COLORS,
      n: 10,
      h: 1.8,
      wide: 0.24,
    }),
    'Drum Beating': erupt({
      colors: WOOD_COLORS,
      n: 7,
      h: 1.3,
      wide: 0.24,
    }),
    'Night Daze': nova({
      type: 'dark',
      R: 120,
    }),
    'Sludge Wave': nova({
      type: 'poison',
      R: 110,
    }),
    'Lava Plume': nova({
      colors: LAVA_COLORS,
      R: 80,
    }),
    Discharge: nova({
      type: 'electric',
      R: 80,
    }),
    Boomburst: nova({
      type: 'normal',
      R: 90,
    }),
    'Dazzling Gleam': nova({
      type: 'fairy',
      R: 80,
    }),
    Explosion: nova({
      colors: LAVA_COLORS,
      R: 110,
      kind: 'boom',
    }),
    'Self-Destruct': nova({
      colors: LAVA_COLORS,
      R: 100,
      kind: 'boom',
    }),
    Surf: wave({
      type: 'water',
    }),
    'Muddy Water': wave({
      colors: MUD_COLORS,
      foam: [220, 200, 160],
    }),
    Thunder: sky({
      type: 'electric',
      kind: 'bolt',
      size: 1.3,
    }),
    'Draco Meteor': sky({
      type: 'dragon',
      kind: 'meteor',
      n: 3,
    }),
    'Future Sight': sky({
      type: 'psychic',
      kind: 'light',
    }),
    'Rock Slide': sky({
      type: 'rock',
      kind: 'rocks',
    }),
    'Icicle Crash': sky({
      colors: ICE_COLORS,
      kind: 'rocks',
    }),
    Avalanche: sky({
      colors: ICE_COLORS,
      kind: 'rocks',
      n: 4,
    }),
    Eruption: sky({
      colors: LAVA_COLORS,
      kind: 'meteor',
      n: 2,
    }),
    'Water Spout': sky({
      type: 'water',
      kind: 'meteor',
      n: 2,
    }),
    Poltergeist: sky({
      type: 'ghost',
      kind: 'rocks',
      n: 4,
    }),
    Blizzard: storm({
      colors: ICE_COLORS,
      type: 'ice',
      onHit: 'ice',
      n: 90,
    }),
    Hurricane: storm({
      type: 'flying',
      n: 80,
      spin: 0.2,
      shape: 'bar',
      R: 40,
      H: 80,
    }),
    'Heat Wave': storm({
      type: 'fire',
      n: 70,
      onHit: 'fire',
      fall: 1.2,
    }),
    'Petal Blizzard': storm({
      colors: PETAL_COLORS,
      n: 80,
      spin: 0.16,
      add: false,
      R: 36,
    }),
    'Petal Dance': storm({
      colors: PETAL_COLORS,
      n: 60,
      spin: 0.14,
      add: false,
      R: 30,
    }),
    'Fire Spin': storm({
      type: 'fire',
      n: 60,
      spin: 0.22,
      R: 24,
      H: 56,
      fall: 1.4,
    }),
    Whirlpool: storm({
      type: 'water',
      n: 60,
      spin: 0.22,
      R: 26,
      H: 36,
      fall: 0.5,
      add: false,
    }),
    'Fiery Dance': storm({
      type: 'fire',
      n: 50,
      spin: 0.18,
      R: 26,
      onHit: 'fire',
      fall: 1.2,
    }),
    'Freeze-Dry': cone({
      colors: ICE_COLORS,
      add: true,
      onHit: 'ice',
      n: 70,
    }),
    'Leaf Storm': cone({
      type: 'grass',
      shape: 'bar',
      n: 80,
      spread: 0.34,
    }),
    'Sleep Powder': cone({
      type: 'grass',
      n: 40,
      speed: 1.6,
      size: 1.6,
      add: true,
      colors: [
        [150, 230, 120],
        [220, 255, 180],
        [255, 255, 255],
        [60, 150, 60],
      ],
    }),
    Spore: cone({
      type: 'grass',
      n: 40,
      speed: 1.6,
      size: 1.6,
      add: true,
      colors: [
        [230, 210, 120],
        [255, 240, 180],
        [255, 255, 255],
        [150, 130, 60],
      ],
    }),
    'Hyper Voice': sound({
      type: 'normal',
      wide: 0.34,
    }),
    'Bug Buzz': sound({
      type: 'bug',
    }),
    'Clanging Scales': sound({
      type: 'dragon',
      wide: 0.36,
    }),
    'Metal Sound': sound({
      type: 'steel',
      n: 6,
    }),
    Supersonic: sound({
      type: 'normal',
      n: 6,
      colors: GOLD_COLORS,
    }),
    Sing: sound({
      type: 'fairy',
      shape: 'note',
      n: 6,
      speed: 0.02,
    }),
    'Perish Song': sound({
      type: 'ghost',
      shape: 'note',
      n: 6,
      speed: 0.02,
      wide: 0.5,
    }),
    Psychic: psy({
      type: 'psychic',
    }),
    Extrasensory: psy({
      type: 'psychic',
    }),
    Hex: psy({
      type: 'ghost',
    }),
    'Draining Kiss': drain({
      base: psy,
      type: 'fairy',
      orb: 'fairy',
    }),
    Hypnosis: cast({
      type: 'psychic',
      shape: 'ring',
      n: 4,
    }),
    'Confuse Ray': cast({
      type: 'ghost',
      n: 3,
    }),
    'Thunder Wave': cast({
      type: 'electric',
      shape: 'bolt',
      n: 3,
    }),
    Toxic: cast({
      type: 'poison',
      shape: 'drop',
      n: 3,
    }),
    'Leech Seed': cast({
      type: 'grass',
      shape: 'seed',
      n: 3,
    }),
    'Pain Split': cast({
      type: 'normal',
      shape: 'heart',
      n: 2,
    }),
    Spikes: cast({
      type: 'ground',
      shape: 'tri',
      n: 5,
      T: 26,
    }),
    'Toxic Spikes': cast({
      type: 'poison',
      shape: 'tri',
      n: 5,
      T: 26,
    }),
    'Swords Dance': buff({
      type: 'steel',
      shape: 'sword',
      n: 4,
    }),
    'Dragon Dance': buff({
      type: 'dragon',
      shape: 'fang',
      n: 3,
    }),
    'Calm Mind': buff({
      type: 'psychic',
      shape: 'eye',
      n: 3,
    }),
    'Nasty Plot': buff({
      type: 'dark',
      shape: 'skull',
      n: 3,
    }),
    Agility: buff({
      type: 'psychic',
      shape: 'arrow',
      n: 3,
    }),
    Amnesia: buff({
      type: 'psychic',
      shape: null,
    }),
    Autotomize: buff({
      type: 'steel',
      shape: 'arrow',
      n: 3,
    }),
    'Clangorous Soul': buff({
      type: 'dragon',
      shape: 'star',
      n: 5,
    }),
    'Cosmic Power': buff({
      type: 'psychic',
      shape: 'star',
      n: 5,
    }),
    Curse: buff({
      type: 'ghost',
      shape: 'skull',
      n: 3,
    }),
    'Double Team': buff({
      type: 'normal',
      shape: null,
    }),
    'Focus Energy': buff({
      type: 'fighting',
      shape: 'star',
      n: 3,
    }),
    'Iron Defense': buff({
      type: 'steel',
      shape: 'shield',
      n: 3,
    }),
    'Quiver Dance': buff({
      type: 'bug',
      shape: 'wing',
      n: 4,
    }),
    'Shell Smash': buff({
      type: 'normal',
      shape: 'star',
      n: 5,
    }),
    'Shift Gear': buff({
      type: 'steel',
      shape: 'gear',
      n: 3,
    }),
    'Magnet Rise': buff({
      type: 'electric',
      shape: 'bolt',
      n: 3,
      arrows: false,
    }),
    Substitute: buff({
      type: 'normal',
      shape: null,
      arrows: false,
    }),
    Ingrain: buff({
      type: 'grass',
      shape: 'leaf',
      n: 4,
      arrows: false,
    }),
    Splash: buff({
      type: 'water',
      shape: 'drop',
      n: 3,
      arrows: false,
    }),
    'Sleep Talk': buff({
      type: 'normal',
      shape: 'zzz',
      n: 3,
      arrows: false,
    }),
    'Follow Me': buff({
      type: 'normal',
      shape: 'arrow',
      n: 3,
      arrows: false,
    }),
    Tailwind: buff({
      type: 'flying',
      shape: 'wing',
      n: 4,
      arrows: false,
    }),
    Recover: buff({
      colors: HEAL_COLORS,
      shape: 'plus',
      n: 4,
      arrows: false,
    }),
    Roost: buff({
      colors: HEAL_COLORS,
      shape: 'wing',
      n: 3,
      arrows: false,
    }),
    Rest: buff({
      colors: HEAL_COLORS,
      shape: 'zzz',
      n: 3,
      arrows: false,
    }),
    'Slack Off': buff({
      colors: HEAL_COLORS,
      shape: 'zzz',
      n: 3,
      arrows: false,
    }),
    Moonlight: buff({
      type: 'fairy',
      shape: 'moon',
      n: 3,
      arrows: false,
    }),
    'Morning Sun': buff({
      colors: GOLD_COLORS,
      shape: 'sun',
      n: 3,
      arrows: false,
    }),
    Synthesis: buff({
      colors: HEAL_COLORS,
      shape: 'leaf',
      n: 4,
      arrows: false,
    }),
    'Floral Healing': buff({
      colors: PETAL_COLORS,
      shape: 'heart',
      n: 4,
      arrows: false,
    }),
    'Rain Dance': buff({
      type: 'water',
      shape: 'drop',
      n: 5,
      arrows: false,
    }),
    'Sunny Day': buff({
      colors: GOLD_COLORS,
      shape: 'sun',
      n: 4,
      arrows: false,
    }),
    Sandstorm: buff({
      colors: SAND_COLORS,
      shape: 'cloud',
      n: 4,
      arrows: false,
    }),
    Hail: buff({
      colors: ICE_COLORS,
      shape: 'gem',
      n: 5,
      arrows: false,
    }),
    Protect: shield({
      type: 'grass',
      colors: [
        [80, 220, 160],
        [150, 255, 210],
        [230, 255, 245],
        [30, 140, 100],
      ],
    }),
    "King's Shield": shield({
      type: 'steel',
      shape: 'shield',
    }),
    'Spiky Shield': shield({
      type: 'grass',
      shape: 'shield',
    }),
    Counter: shield({
      type: 'fighting',
    }),
    'Mirror Coat': shield({
      type: 'psychic',
    }),
    'Metal Burst': shield({
      type: 'steel',
    }),
    Reflect: shield({
      type: 'psychic',
      colors: GOLD_COLORS,
    }),
    'Aurora Veil': shield({
      type: 'ice',
    }),
  },
  // The table for env.blocks: everything, later files winning.
  MOVES3D = Object.assign(
    {},
    famHMoves,
    ARCH_MOVES,
    aMoves,
    bMoves,
    cMoves,
    dMoves,
    eMoves,
    fMoves,
    gMoves,
    hMoves,
    v2Moves,
    v2bMoves,
    famAMoves,
    famBMoves,
    famCMoves,
    famDMoves,
    famEMoves,
    famFMoves,
    famGMoves,
    rendMoves,
  ),
  // The default table: without ARCH_MOVES and a–h, which changes no entry (see the header).
  MOVES3D_V2 = Object.assign(
    {},
    famHMoves,
    v2Moves,
    v2bMoves,
    famAMoves,
    famBMoves,
    famCMoves,
    famDMoves,
    famEMoves,
    famFMoves,
    famGMoves,
    rendMoves,
  );
// Those whose own look (engine patches 54 and later) shows what no def here does, Machamp's crescent, cross and comet first of all: in the
// 2.5D view it stays as the 2D view draws it.
for (const name of ['Close Combat', 'Cross Chop', 'Dynamic Punch', 'Focus Energy', 'Karate Chop', 'Smack Down', 'Superpower'])
  MOVES3D_V2[name] = flatIfOwn(MOVES3D_V2[name]);
export { MOVES3D, MOVES3D_V2 };
