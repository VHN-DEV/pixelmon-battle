// Edits of engine patch 36-distortion-world (prelude.js): a battle can open Giratina's world in place of its arena.
// Each find must occur exactly once (engine/build.js); this one is patch 28's.
module.exports = [
  {
    find: 'this.pbTurnArena=()=>pbTurnArena(this),',
    replace: 'this.pbTurnArena=()=>pbTurnArena(this),this.pbOpenDistortionWorld=()=>pbOpenDistortionWorld(this),',
  },
];
