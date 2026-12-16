// Edits of engine patch 11-common-moves: next to patch 07's call that adds the move holder pbLegendMoves, pbAddCommonMoves
// (prelude.js) adds pbCommonMoves, the holder of this patch's moves. Passed to it: B, the engine's soft glow, and lt, its confusion
// (lt(b, f) confuses f and says so; false when f is confused already). Each find must occur exactly once (engine/build.js).
module.exports = [
  {
    find: 'pbAddLegendMoves(ca,{',
    replace: 'pbAddCommonMoves(ca,{glow:B,confuse:lt});pbAddLegendMoves(ca,{',
  },
];
