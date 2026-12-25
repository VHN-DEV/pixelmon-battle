// The places in the engine's bundled code that patch 82-arena-things changes (index.js says what for): the crates' own class (LC1) asks a
// thing (things.js) where it is one. Names are the bundle's: n, s, t, e a crate. Each find must occur exactly once (engine/build.js).
module.exports = [
  { find: 'l=QTt(a,e,s,n?mNa:t);if(n)', replace: 'l=QTt(a,e,s,n?mNa:t);pbStrewArena(l,e);if(n)' }, // (e: the battle's seed)
  {
    find: 'X(e,s,n.x,n.y)<t+Op/2&&this.smash(n,j(e,s,n.x,n.y))',
    replace: 'X(e,s,n.x,n.y)<t+(n.half||Op/2)&&this.smash(n,j(e,s,n.x,n.y),t*t*PB_BLOWS.impact)',
  },
  {
    find: 'smash(e,s){let t=this.b,n=t.vrng;e.alive=!1;',
    replace: 'smash(e,s,t){if(e.jolted)return e.jolted(s,t??Infinity);this.pbSmash(e,s)}pbSmash(e,s){let t=this.b,n=t.vrng;e.alive=!1;',
  },
  {
    find: 'if(!s.alive)continue;let t=X(e.x,e.y,s.x,s.y),n=Op/2+8;',
    replace: 'if(!s.alive)continue;if(s.meet){s.meet(e);continue}let t=X(e.x,e.y,s.x,s.y),n=Op/2+8;',
  },
  {
    find: 'draw(e,s=this.crates){for(let t of s)t.alive&&(',
    replace: 'draw(e,s=this.crates){for(let t of s)t.alive&&t.meet?t.draw(e):t.alive&&(',
  },
];
