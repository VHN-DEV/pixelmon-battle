// Edits of engine patch 126-genesect-moves. Each find must occur exactly once in the engine as it stands when the edit is applied
// (engine/build.js).
module.exports = [
  {
    // next to patch 123's holder of moves, the one of this patch's
    find: 'pbAddThunderMoves(ca,{glow:B,dust:Q0});',
    replace: 'pbAddThunderMoves(ca,{glow:B,dust:Q0});pbAddGenesectMoves(ca,{glow:B});',
  },
];
