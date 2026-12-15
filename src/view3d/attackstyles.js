// Which attack animation a move plays in the 3D view. A move named in STYLE_MOVES gets that style; otherwise status moves
// power up, special moves breathe (beams) or cast, and physical moves follow their type (TYPE_STYLE), else a headbutt.

const STYLE_MOVES = {
    slash:
      'Aqua Cutter|Cross Poison|Crush Claw|Cut|Dragon Claw|Dual Wingbeat|Fury Cutter|Kowtow Cleave|Leaf Blade|Metal Claw|Night Slash|Outrage|Phantom Force|Rock Climb|Sacred Sword|Shadow Claw|Shadow Sneak|Slash|Spirit Break|Steel Wing|Vine Whip|Wing Attack|X-Scissor',
    punch:
      'Bone Rush|Brick Break|Bullet Punch|Close Combat|Counter|Crabhammer|Dizzy Punch|Drain Punch|Dynamic Punch|Feint|Fire Punch|Focus Punch|Force Palm|Foul Play|Hammer Arm|Ice Punch|Karate Chop|Knock Off|Lunge|Mach Punch|Meteor Mash|Payback|Poison Jab|Pursuit|Retaliate|Rock Smash|Seismic Toss|Shadow Punch|Sky Uppercut|Sucker Punch|Superpower|Throat Chop|Thunder Punch|Wood Hammer',
    tail: 'Aqua Tail|Drill Run|Flame Wheel|Gyro Ball|Ice Spinner|Iron Tail|Rapid Spin|Rollout|Triple Axel',
    kick: 'Blaze Kick|Double Kick|High Jump Kick|Low Kick',
    headbutt:
      'Accelerock|Acrobatics|Aerial Ace|Aqua Jet|Brave Bird|Double-Edge|Dragon Rush|Drill Peck|Extreme Speed|Facade|First Impression|Flame Charge|Flare Blitz|Flip Turn|Fury Attack|Giga Impact|Grassy Glide|Head Smash|Headbutt|Horn Attack|Iron Head|Liquidation|Megahorn|Play Rough|Quick Attack|Raging Bull|Skull Bash|Sky Attack|Tackle|Take Down|U-turn|Volt Tackle|Waterfall|Wave Crash|Wild Charge|Zen Headbutt',
    bite: 'Bite|Crunch|Draining Kiss|Fire Fang|Ice Fang|Leech Life|Lick|Poison Fang|Psychic Fangs|Thunder Fang',
    slam: 'Body Press|Body Slam|Bounce|Dig|Drum Beating|Earth Power|Earthquake|Fly|Flying Press|Frenzy Plant|Heat Crash|Heavy Slam|High Horsepower|Magnitude|Stone Edge',
    breath:
      'Blast Burn|Bug Buzz|Clanging Scales|Dark Pulse|Dragon Breath|Dragon Pulse|Flamethrower|Flash Cannon|Freeze-Dry|Giga Drain|Hydro Cannon|Hydro Pump|Hyper Beam|Hyper Voice|Ice Beam|Icy Wind|Leaf Storm|Metal Sound|Mud Shot|Overheat|Perish Song|Power Gem|Razor Wind|Scald|Silver Wind|Sing|Sleep Powder|Snipe Shot|Solar Beam|Spore|Supersonic|Water Gun',
    cast: 'Air Slash|Ancient Power|Aura Sphere|Bullet Seed|Confuse Ray|Dragon Darts|Dragon Rage|Egg Bomb|Electro Ball|Energy Ball|Extrasensory|Fire Blast|Focus Blast|Gear Grind|Gunk Shot|Hex|Hypnosis|Ice Shard|Leech Seed|Metronome|Mirror Move|Moonblast|Mud Bomb|Mystical Fire|Pain Split|Pay Day|Pin Missile|Pollen Puff|Psychic|Psycho Cut|Psyshock|Razor Leaf|Rock Wrecker|Seed Bomb|Shadow Ball|Shock Wave|Sludge Bomb|Sonic Boom|Spikes|Spit Up|Swift|Thunder Wave|Thunderbolt|Toxic|Toxic Spikes|Tri Attack|Water Pulse|Water Shuriken|Will-O-Wisp',
    powerup:
      'Agility|Amnesia|Autotomize|Boomburst|Calm Mind|Clangorous Soul|Cosmic Power|Curse|Dazzling Gleam|Discharge|Double Team|Dragon Dance|Explosion|Fiery Dance|Floral Healing|Focus Energy|Follow Me|Hail|Ingrain|Iron Defense|Lava Plume|Magnet Rise|Moonlight|Morning Sun|Nasty Plot|Night Daze|Petal Dance|Quiver Dance|Rain Dance|Recover|Rest|Roost|Sandstorm|Self-Destruct|Shell Smash|Shift Gear|Slack Off|Sleep Talk|Sludge Wave|Splash|Substitute|Sunny Day|Swords Dance|Synthesis|Tailwind',
    summon:
      'Avalanche|Blizzard|Draco Meteor|Eruption|Fire Spin|Future Sight|Heat Wave|Hurricane|Icicle Crash|Muddy Water|Petal Blizzard|Poltergeist|Rock Slide|Surf|Thunder|Water Spout|Whirlpool',
    guard: "Aurora Veil|King's Shield|Metal Burst|Mirror Coat|Protect|Reflect|Spiky Shield",
  },
  styleByMove = new Map();
for (const style in STYLE_MOVES) for (const move of STYLE_MOVES[style].split('|')) styleByMove.set(move, style);
const TYPE_STYLE = {
    fighting: 'punch',
    dragon: 'slash',
    dark: 'slash',
    steel: 'slash',
    bug: 'slash',
    ghost: 'slash',
    grass: 'slash',
    poison: 'punch',
    ground: 'slam',
    rock: 'slam',
  },
  styleOf = (move) => {
    if (!move) return null;
    const style = styleByMove.get(move.name);
    return (
      style ||
      (move.cat === 'status' ? 'powerup' : move.cat === 'spec' ? (move.beam ? 'breath' : 'cast') : TYPE_STYLE[move.type] || 'headbutt')
    );
  };
export { styleOf };
