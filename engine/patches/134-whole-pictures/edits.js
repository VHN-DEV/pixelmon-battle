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
  // Sludge Bomb of Accelgor and Beedrill, used by a giant: the same with the ball's shadow, nothing from 67 px on
  {
    find: 'p.ellipse(x.gx,x.gy,x.r*(.6+.4*(1-x.z/40)),x.r*.3,0,0,q)',
    replace: 'p.ellipse(x.gx,x.gy,x.r*Math.max(0,.6+.4*(1-x.z/40)),x.r*.3,0,0,q)',
  },
  // Gengar's own Shadow Ball: one that reached nobody still sent its six ghostly hands, from the corner of the arena to the target
  { find: 'else a.miss(s,t)}else{if(o.hands++,F(s)){', replace: 'else a.miss(s,t),o.hands=-99}else{if(o.hands++,F(s)){' },
  // makeBridge3D, a fighter's card in the 2.5D view: in one flat colour (its third argument) for the picture of a heavy blow, as drawImpact has it in 2D
  {
    find: 'card(r,i){o(r,()=>i.draw(r,s.scratch))}',
    replace:
      'card(r,i,h){o(r,()=>{if(!h)return i.draw(r,s.scratch);let f=io(i);rv1(r,s.scratch,f.a,f.i,i.dir,i.x,i.y,i.z,i.sx*i.scale,i.sy*i.scale,i.tilt,h,1,1)})}',
  },
];
