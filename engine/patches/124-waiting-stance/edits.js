// Edits of engine patch 124-waiting-stance (prelude.js): the engine's vTt, the wait of Counter and Mirror Coat. Each find must occur exactly
// once (engine/build.js).
module.exports = [
  {
    find: 'e.play(e.sp.anims.Charge?"Charge":"Idle",{loop:!0}),a.sfx("steam",.35,e.x,1.3)',
    replace: 'pbWsBegins(a,e),a.sfx("steam",.35,e.x,1.3)',
  },
  { find: 'r.k=Math.min(1,(f+1)/8),e.mvx=e.mvy=0,', replace: 'pbWsWaits(e,f),r.k=Math.min(1,(f+1)/8),e.mvx=e.mvy=0,' },
  { find: 'if(xee(a,e),o.broken||', replace: 'if(xee(a,e),e.freezeFrame=null,o.broken||' },
  // (the 2.5D view shows both as the 2D view does: it drew an orange cross ahead of whoever waited in Counter, a mirror in Mirror Coat, which
  // hid the guard and told the foe which of the two it was)
  { find: 'var tHe={name:"Counter",', replace: 'var tHe={drawnFlat:!0,name:"Counter",' },
  { find: 'var FEs={name:"Counter",', replace: 'var FEs={drawnFlat:!0,name:"Counter",' },
  { find: 'ave={name:"Mirror Coat",', replace: 'ave={drawnFlat:!0,name:"Mirror Coat",' },
  { find: 'DEs={name:"Mirror Coat",', replace: 'DEs={drawnFlat:!0,name:"Mirror Coat",' },
];
