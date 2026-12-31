// Edits of engine patch 115-meowth-moves. Each find must occur exactly once in the engine as it stands when the edit is applied
// (engine/build.js).
module.exports = [
  {
    // next to patch 114's holder of moves, the one of this patch's new moves
    find: 'multiplier:(a,e)=>Io(a,e),colours:Cis,tidy:Fis});',
    replace: 'multiplier:(a,e)=>Io(a,e),colours:Cis,tidy:Fis});pbAddMeowthMoves(ca,{glow:B});',
  },
];
