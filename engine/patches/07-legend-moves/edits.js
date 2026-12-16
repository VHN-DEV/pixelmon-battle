// Edits of engine patch 07-legend-moves: right after the engine adds its own move holder rkMoves1127 (Bya), pbAddLegendMoves (prelude.js)
// adds pbLegendMoves, the holder of this patch's moves. B is the engine's soft glow. Each find must occur exactly once (engine/build.js).
module.exports = [
  {
    find: 'Hya(ca);Bya(ca);',
    replace: 'Hya(ca);Bya(ca);pbAddLegendMoves(ca,{glow:B});',
  },
];
