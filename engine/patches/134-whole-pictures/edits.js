// Edits of engine patch 134-whole-pictures (what and why: prelude.js). Each find must occur exactly once (engine/build.js).
module.exports = [
  // makeView: each picture (the rest of this line: patch 129)
  { find: 'function o(){CJ(e),', replace: 'function o(){CJ(e),pbCleanSlate(n),' },
  // Wailord's Surf, used by a small Pokémon: the rings round its feet waver by more than they measure
  { find: 'let x=l.r*(.45+.25*g)+Math.sin(p*.2+g)*2;', replace: 'let x=Math.max(0,l.r*(.45+.25*g)+Math.sin(p*.2+g)*2);' },
  // Smack Down, used by a giant: the rock's shadow is smaller the higher it is held, and at 160 px it was nothing
  {
    find: 'h.ellipse(r.x,r.y+1,o*(1-r.h/160),o*.4*(1-r.h/160),0,0,oc)',
    replace: 'h.ellipse(r.x,r.y+1,o*Math.max(0,1-r.h/160),o*.4*Math.max(0,1-r.h/160),0,0,oc)',
  },
];
