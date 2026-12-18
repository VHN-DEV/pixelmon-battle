// Edits of engine patch 21-lugia-smash-moves: where Aeroblast (Q9s, lugiaAT's) and Pelipper's Hydro Pump (Mvs, pelipperNM's) draw,
// the Smash skin draws the sheet's pieces instead (prelude.js). Each find must occur exactly once (engine/build.js); some are
// patch 19's text (19-orb-at-mouth), which comes first.
module.exports = [
  {
    // Aeroblast's gathering orb and its ring: the sheet's sparkle instead (the bloom under it stays).
    find: 'p.restore(),c5(p,x.x,x.y,m,OL,.95,g*2,o.orb,{spin:.3,seams:5});let M=eu(x.x-m*1.6,x.y,x.x+m*1.6,x.y,m*1.1,1.5,g*.5,24,.4);for(let k of M.front)Q(p,k,()=>1,[[1.5,OL[0]],[1,OL[3]]],o.orb)}',
    replace:
      'p.restore();if(pbLsSmash(e))pbLsSpark(p,e,x,o.orb,g);else{c5(p,x.x,x.y,m,OL,.95,g*2,o.orb,{spin:.3,seams:5});let M=eu(x.x-m*1.6,x.y,x.x+m*1.6,x.y,m*1.1,1.5,g*.5,24,.4);for(let k of M.front)Q(p,k,()=>1,[[1.5,OL[0]],[1,OL[3]]],o.orb)}}',
  },
  {
    // Aeroblast's spiral tube and muzzle orb: the sheet's beam instead; its head is where it strikes, so the engine's dark-edged
    // sparks there go (its light there stays).
    find: 'if(Z9s(p,x.x,x.y,o.ex,o.ey,o.W,OL,o.jet,g),c5(p,x.x,x.y,o.W*.85,OL,o.jet,g*3,1,{spin:.4,seams:3}),o.blast>.02){p.save(),p.globalCompositeOperation="lighter",B(p,o.ex,o.ey,50+o.W*4,[200,230,255],.4*o.blast),p.restore();for(let m=0;m<9;m++){',
    replace:
      'if(pbLsSmash(e)?pbLsAeroblast(p,e,o,g):(Z9s(p,x.x,x.y,o.ex,o.ey,o.W,OL,o.jet,g),c5(p,x.x,x.y,o.W*.85,OL,o.jet,g*3,1,{spin:.4,seams:3})),o.blast>.02){p.save(),p.globalCompositeOperation="lighter",B(p,o.ex,o.ey,50+o.W*4,[200,230,255],.4*o.blast),p.restore();for(let m=0;m<(pbLsSmash(e)?0:9);m++){',
  },
  {
    // Hydro Pump: how far the gathering has gone (r.pbOrb, 0..1) through its two parts, drawing the water up (d ticks) and rearing
    // back (14 ticks), for the orb that grows at the mouth.
    find: 'r.scoop=Math.sin(Y5(z,2,d)*Math.PI)*1.1,r.pouch=A*1.55,',
    replace: 'r.scoop=Math.sin(Y5(z,2,d)*Math.PI)*1.1,r.pouch=A*1.55,r.pbOrb=(z+1)/(d+14),',
  },
  {
    find: 'r.pouch=1.55+.08*Math.sin(z*1.7),',
    replace: 'r.pouch=1.55+.08*Math.sin(z*1.7),r.pbOrb=(d+1+z)/(d+14),',
  },
  {
    // Hydro Pump's jet (its muzzle, tube and head): the sheet's orb, jet and foam instead; the water drawn up from the ground stays.
    find: 'if(r.jet<=.02||r.len<3)return;let _=Math.cos(r.ang),I=Math.sin(r.ang),R=Math.max(3,r.len-(r.cut||0)),',
    replace:
      'if(pbLsSmash(e)){pbLsHydroPump(z,e,r,A);return}if(r.jet<=.02||r.len<3)return;let _=Math.cos(r.ang),I=Math.sin(r.ang),R=Math.max(3,r.len-(r.cut||0)),',
  },
  {
    // Aeroblast as patch 04's clashing beam (pbBeam): the sheet's sparkle and beam there too (pbLsClash), not the engine's plain one.
    find: 'let p=s30(e);if(o.k>.02&&!d&&B(g,p.x,p.y,(6+12*o.k)*sc,rgb,.7*o.k),!d||o.fire<=.02)return;',
    replace: 'let p=s30(e);if(o.k>.02&&!d&&B(g,p.x,p.y,(6+12*o.k)*sc,rgb,.7*o.k),pbLsClash(g,e,mv,o,d,fr)||!d||o.fire<=.02)return;',
  },
];
