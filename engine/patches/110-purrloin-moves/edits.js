// Edits of engine patch 110-purrloin-moves. Each find must occur exactly once in the engine as it stands when the edit is applied
// (engine/build.js).
module.exports = [
  {
    // next to patch 106's holder of moves, the one of this patch's new moves
    find: 'pbAddMeowscaradaMoves(ca,{glow:B,beams:{make:x5,block:m5,visible:V1,touches:l5}});',
    replace: 'pbAddMeowscaradaMoves(ca,{glow:B,beams:{make:x5,block:m5,visible:V1,touches:l5}});pbAddPurrloinMoves(ca,{glow:B,clash:_0,mon:(e,f,o)=>cn(e,io(f),null,0,o),fxOf:t=>d2s[t]||"spark"});',
  },
];
