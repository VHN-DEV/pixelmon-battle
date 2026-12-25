// Edits of engine patch 79-more-gmax (what and why: prelude.js). Each find must occur exactly once (engine/build.js).
module.exports = [
  // The forms and their moves, right after the engine's own last one (Centiskorch): what is built from these tables comes later.
  {
    find: 'm0e.centiskorch="G-Max Centiferno";',
    replace:
      'm0e.centiskorch="G-Max Centiferno";pbAddGmaxForms({forms:jd0,moves:eE0,names:nO,dexes:x0e,moveNames:m0e},' +
      '{scaleOf:lB,storm:S4,gather:a1,hold:xs,letGo:oe,partHit:l0,lastHit:l1,release:i1,canHit:F,pose:H0,settle:O11,embers:n6,tintScreen:H5,' +
      'glow:B,disc:n0,ribbon:Q,star:J0,fruit:w25,stone:f80,rubble:L5,rockColors:_5,stopsOf:f0,rgbOf:y71,red:Ch,say:(b,f,text,color)=>Ti(b,f,text,color)});',
  },
  // What the moves do besides their damage; Volcalith's rocks hurt on, as the engine's three of that kind do.
  {
    find: '"G-Max Cannonade":["water","A VORTEX","#70b8ff"]}',
    replace: '"G-Max Cannonade":["water","A VORTEX","#70b8ff"],"G-Max Volcalith":["rock","GLOWING ROCKS","#ff9a5a"]}',
  },
  {
    find: 'function hHt(a,e,s,t){let n=t.name,l=lHt[n];if(l){',
    replace:
      'function hHt(a,e,s,t){if(pbGxSideEffect(a,e,s,t,{say:Ti,confuse:lt,status:S90,cure:Jvt,seat:xGa,layRocks:pbGxLayRocks(sA0,wi)}))return;' +
      'let n=t.name,l=lHt[n];if(l){',
  },
];
