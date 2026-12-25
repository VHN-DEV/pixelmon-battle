// Engine patch 36-distortion-world: Giratina pulls the battle into its world (src/offline/js/distortion-world.js). The engine's own
// Distortion World arena is built in place of the one the battle is on, at its size and the way it is held (patch 28's pbLayArena
// builds it), and taken away again: the arena before comes back as it was, with the marks moves left on it. The Pokémon and the
// trainers keep their places. battle.pbOpenDistortionWorld() returns the function that closes it.

/** The arenas' own objects, which the engine draws whenever they are there (this.X && this.X.drawUnder ...): the arena before's are put
 * away while the world is open. */
var PB_ARENA_OBJECTS = ['cave', 'champ', 'castle', 'lumiose', 'indigo', 'cerulean', 'lumiconf', 'aether', 'arena14', 'unovaleague', 'wyndon',
  'areazero', 'lilyvalley', 'silverconf', 'route30', 'belltower', 'spearpillar', 'distortionworld', 'route103', 'mastery54', 'celadon55', 'pa',
  'sootorim', 'shamouti', 'flarelabs', 'templesinnoh', 'towerroof53', 'ceriseisland', 'silph51', 'ilexshrine', 'viridiangym', 'nsroom',
  'pyramidhall', 'snowpyramid', 'stage'];

/**
 * Builds Giratina's world in place of a battle's arena, between two ticks.
 * @param {object} battle  a ranked battle, not in the world already
 * @returns {() => void} puts the arena before back
 */
function pbOpenDistortionWorld(battle) {
  let was = { theme: battle.theme, trainerArena: battle.trainerArena, bounds: battle.bounds, ground: battle.ground, decals: battle.decals,
    light: GE0, landscape: F0.landscape, crates: battle.props.crates, puddles: battle.pbPuddles, W: battle.W, H: battle.H, objects: {} };
  for (let name of PB_ARENA_OBJECTS) if (battle[name]) { was.objects[name] = battle[name]; battle[name] = null; }
  battle.props.crates = [], battle.pbPuddles = [];   // (what stands and lies on the arena stays in the real world)
  Object.assign(battle, { theme: 'distortionworld', trainerArena: true });   // (the engine's list has it among the trainers' arenas)
  battle.pbLayArena();
  return () => {
    battle.distortionworld = null;
    Object.assign(battle, { theme: was.theme, trainerArena: was.trainerArena });
    battle.props.crates = was.crates;
    battle.pbPuddles = was.puddles;
    Object.assign(battle, was.objects);
    if (F0.landscape !== was.landscape) {   // (the phone was turned in the world: its floor built anew, the new way)
      for (let spot of [...was.crates, ...(was.puddles || [])]) Object.assign(spot, pbTurnedSpot(spot, was, battle, was.landscape));
      return battle.pbLayArena();
    }
    Object.assign(battle, { bounds: was.bounds, ground: was.ground, decals: was.decals });
    Xw1(was.light);
  };
}
