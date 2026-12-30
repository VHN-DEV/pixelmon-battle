// Edits of engine patch 106-meowscarada-moves. Each find must occur exactly once in the engine as it stands when the edit is applied
// (engine/build.js).
module.exports = [
  {
    // next to patch 102's holder of moves, the one of this patch's new move
    find: 'pbAddScolipedeMoves(ca,{glow:B,slam:D4,clash:_0,stone:f80,pickVariant:r5});',
    replace:
      'pbAddScolipedeMoves(ca,{glow:B,slam:D4,clash:_0,stone:f80,pickVariant:r5});pbAddMeowscaradaMoves(ca,{glow:B,beams:{make:x5,block:m5,visible:V1,touches:l5}});',
  },
];
