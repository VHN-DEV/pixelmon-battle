// Edits of engine patch 111-snorlax-moves. Each find must occur exactly once in the engine as it stands when the edit is applied
// (engine/build.js).
module.exports = [
  {
    // next to patch 106's holder of moves, the one of this patch's new move
    find: 'pbAddMeowscaradaMoves(ca,{glow:B,beams:{make:x5,block:m5,visible:V1,touches:l5}});',
    replace:
      'pbAddMeowscaradaMoves(ca,{glow:B,beams:{make:x5,block:m5,visible:V1,touches:l5}});pbAddSnorlaxMoves(ca,{glow:B,slam:D4,dust:Q0});',
  },
];
