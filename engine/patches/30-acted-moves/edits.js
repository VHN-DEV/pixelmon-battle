// Edits of engine patch 30-acted-moves (what and why: prelude.js). Each find must occur exactly once (engine/build.js).
module.exports = [
  // every species is in the table by now, and the engine is about to wrap the moves of the ranked pools
  {
    find: 'for(let a of Object.keys(yi)){for(let e of yi[a].pool){let s=bT(e.id);s&&oee(s)}',
    replace: 'pbAddActedMoves(ca);for(let a of Object.keys(yi)){for(let e of yi[a].pool){let s=bT(e.id);s&&oee(s)}',
  },
];
