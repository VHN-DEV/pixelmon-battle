// Edits of engine patch 103-lopunny-moves. Each find must occur exactly once in the engine as it stands when the edit is applied
// (engine/build.js).
module.exports = [
  {
    // next to patch 93's holder of moves, the one of this patch's new move
    find: 'pbAddZoroarkMoves(ca,{slam:D4,clash:_0});',
    replace: 'pbAddZoroarkMoves(ca,{slam:D4,clash:_0});pbAddLopunnyMoves(ca,{glow:B});',
  },
];
