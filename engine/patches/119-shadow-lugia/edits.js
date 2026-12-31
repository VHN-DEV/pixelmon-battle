// Edits of engine patch 119-shadow-lugia. Each find must occur exactly once in the engine as it stands when the edit is applied
// (engine/build.js).
module.exports = [
  {
    // next to patch 116's holder of moves, the one of Shadow Lugia's
    find: 'pbAddMachampMoves(ca,{clash:_0,dust:Q0});',
    replace:
      'pbAddMachampMoves(ca,{clash:_0,dust:Q0});pbAddShadowLugiaMoves(ca,{glow:B,beams:{make:x5,block:m5,visible:V1,touches:l5},dust:Q0});',
  },
];
