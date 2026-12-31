// Edits of engine patch 123-thunder-moves. Each find must occur exactly once in the engine as it stands when the edit is applied
// (engine/build.js).
module.exports = [
  {
    // next to patch 116's holder of moves, the one of this patch's
    find: 'pbAddMachampMoves(ca,{clash:_0,dust:Q0});',
    replace: 'pbAddMachampMoves(ca,{clash:_0,dust:Q0});pbAddThunderMoves(ca,{glow:B,dust:Q0});',
  },
];
