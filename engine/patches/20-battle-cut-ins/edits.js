// Edits of engine patch 20-battle-cut-ins (prelude.js says why): the ranked overlay (its drawOverlay over the engine's, fr5) draws
// the VS opening and then the cut-ins, both under the result banner (Dwt), in the engine's layout (F0) over its arena (ge()).
// The 3D view's HUD draws this overlay too. Each find must occur exactly once in the engine as patches 01-19 leave it
// (engine/build.js).
module.exports = [
  {
    find: 'try{fr5.call(this,a)}finally{e.banner=s,t?e.fightAt19=n:delete e.fightAt19}s&&!s.rkHide&&Dwt(a,e)};',
    replace:
      'try{fr5.call(this,a)}finally{e.banner=s,t?e.fightAt19=n:delete e.fightAt19}{let r=ge();pbDrawVersus(a,e,F0,r),pbDrawCutIns(a,e,F0,r)}s&&!s.rkHide&&Dwt(a,e)};',
  },
];
