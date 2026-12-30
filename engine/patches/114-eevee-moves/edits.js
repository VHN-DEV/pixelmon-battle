// Edits of engine patch 114-eevee-moves. Each find must occur exactly once in the engine as it stands when the edit is applied
// (engine/build.js).
module.exports = [
  {
    // next to patch 111's holder of moves, the one of this patch's new moves
    find: 'pbAddSnorlaxMoves(ca,{glow:B,slam:D4,dust:Q0,clash:_0});',
    replace: 'pbAddSnorlaxMoves(ca,{glow:B,slam:D4,dust:Q0,clash:_0});pbAddEeveeMoves(ca,{glow:B,slam:D4});',
  },
  {
    // Extreme Evoboost is a move that raises stats, for the computer...
    find: '"Geomancy","Hone Claws"',
    replace: '"Geomancy","Extreme Evoboost","Hone Claws"',
  },
  {
    // ... and for the rule of how many a stay it may use of them
    find: '"Aurora Veil","No Retreat"]),TGa=',
    replace: '"Aurora Veil","No Retreat","Extreme Evoboost"]),TGa=',
  },
  {
    // ... itself only once, as a Z-Move
    find: 'ORt=new Set(["First Impression","Fake Out"])',
    replace: 'ORt=new Set(["First Impression","Fake Out","Extreme Evoboost"])',
  },
];
