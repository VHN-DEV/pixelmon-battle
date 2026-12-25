// The place in the engine's bundled code that patch 83-gather-power changes (index.js says what for): its think (WNa: a the battle, t the
// fighter). The find is text of patch 78's edits. Names are the bundle's. It must occur exactly once (engine/build.js).
module.exports = [
  {
    find: '||pbUsesAimed(a,t,xGa(a,t),LE0,AI1))return;',
    replace: '||(pbThinksOfGathering(a,t),pbUsesAimed(a,t,xGa(a,t),LE0,AI1)))return;',
  },
];
