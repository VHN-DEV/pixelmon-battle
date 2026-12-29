// Edits of engine patch 93-zoroark-moves. Each find must occur exactly once in the engine as it stands when the edit is applied
// (engine/build.js).
module.exports = [
  {
    // next to patch 54's holder of moves, the one of this patch's new move
    find: 'pbAddMewtwoMoves(ca,{glow:B,multiplier:(a,e)=>Io(a,e)});',
    replace: 'pbAddMewtwoMoves(ca,{glow:B,multiplier:(a,e)=>Io(a,e)});pbAddZoroarkMoves(ca,{slam:D4,clash:_0});',
  },
];
