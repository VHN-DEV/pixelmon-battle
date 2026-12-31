// Edits of engine patch 116-machamp-moves. Each find must occur exactly once in the engine as it stands when the edit is applied
// (engine/build.js).
module.exports = [
  {
    // next to patch 115's holder of moves, the one of this patch's new moves
    find: 'pbAddMeowthMoves(ca,{glow:B});',
    replace: 'pbAddMeowthMoves(ca,{glow:B});pbAddMachampMoves(ca,{clash:_0,dust:Q0});',
  },
];
