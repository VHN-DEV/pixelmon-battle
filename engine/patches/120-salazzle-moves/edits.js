// Edits of engine patch 120-salazzle-moves. Each find must occur exactly once in the engine as it stands when the edit is applied
// (engine/build.js).
module.exports = [
  {
    // next to patch 116's holder of moves, the one of this patch's new move
    find: 'pbAddMachampMoves(ca,{clash:_0,dust:Q0});',
    replace: 'pbAddMachampMoves(ca,{clash:_0,dust:Q0});pbAddSalazzleMoves(ca,{glow:B});',
  },
  {
    // Cross Poison's cuts: crescents of venom (pbSzCrossPoison), not strokes of light
    find: 'jhs(a,y.x,y.y,i.slice(),o===1||h===1)',
    replace: '(e.pbSzCuts?pbSzCuts:jhs)(a,y.x,y.y,i.slice(),o===1||h===1,s)',
  },
];
