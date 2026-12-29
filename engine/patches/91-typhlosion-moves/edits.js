// Edits of engine patch 91-typhlosion-moves. Each find must occur exactly once in the engine as it stands when the edit is applied
// (engine/build.js).
module.exports = [
  {
    // next to patch 54's holder of moves, the one of this patch's new moves
    find: 'pbAddMewtwoMoves(ca,{glow:B,multiplier:(a,e)=>Io(a,e)});',
    replace: 'pbAddMewtwoMoves(ca,{glow:B,multiplier:(a,e)=>Io(a,e)});pbAddTyphlosionMoves(ca,{glow:B,slam:D4});',
  },
];
