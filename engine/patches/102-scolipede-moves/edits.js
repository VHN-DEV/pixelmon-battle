// Edits of engine patch 102-scolipede-moves. Each find must occur exactly once in the engine as it stands when the edit is applied
// (engine/build.js).
module.exports = [
  {
    // next to patch 93's holder of moves, the one of this patch's new move
    find: 'pbAddZoroarkMoves(ca,{slam:D4,clash:_0});',
    replace: 'pbAddZoroarkMoves(ca,{slam:D4,clash:_0});pbAddScolipedeMoves(ca,{glow:B,slam:D4,clash:_0,stone:f80,pickVariant:r5});',
  },
];
