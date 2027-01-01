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
      'function hHt(a,e,s,t){if(pbGxSideEffect(a,e,s,t,{say:Ti,confuse:lt,status:S90,cure:Jvt,seat:xGa,layRocks:pbGxLayRocks(sA0,wi),' +
      'stage:Ti5,tormentTicks:mtt,trap:Bi5,sweep:ZWs}))return;' +
      'let n=t.name,l=lHt[n];if(l){',
  },
  // Three of them strike with a power of their own, whatever move they come from, and pass over the foe's ability, as Mold Breaker does.
  { find: 'let i=QAt(r?1:l.power,o.type)', replace: 'let i=!r&&o.pbPower||QAt(r?1:l.power,o.type)' },
  {
    find: 'LJ=(a,e)=>["Mold Breaker","Teravolt","Turboblaze"].includes(Ko(a))&&a!==e',
    replace: 'LJ=(a,e)=>(["Mold Breaker","Teravolt","Turboblaze"].includes(Ko(a))||pbGxIgnoresAbility(a))&&a!==e',
  },
  // The steel Copperajah's leaves floating: drawn, told and reckoned as steel where the engine has Stealth Rock's stones.
  {
    find: 'f80(c,y.x,y.y-y.z,y.r,y.rot,1,y.seed,IS,p)',
    replace: 'f80(c,y.x,y.y-y.z,y.r,y.rot,1,y.seed,h.pbSteel?PB_GX_METALS.steel:IS,p)',
  },
  {
    find: 'a.typeEff?a.typeEff("rock",s.types):1,n=Math.max(1,Math.round(s.maxHp*t*(a.rk&&',
    replace: 'a.typeEff?a.typeEff(e.pbSteel?"steel":"rock",s.types):1,n=Math.max(1,Math.round(s.maxHp*t*(a.rk&&',
  },
  { find: 'f80(f,M,k,g.r*1.1,m,1,g.seed,IS,0)', replace: 'f80(f,M,k,g.r*1.1,m,1,g.seed,e.pbSteel?PB_GX_METALS.steel:IS,0)' },
  { find: '`POINTED STONES DUG INTO ${s.name}!`', replace: '`${e.pbSteel?"SHARP STEEL BIT INTO":"POINTED STONES DUG INTO"} ${s.name}!`' },
  // Grimmsnarl's own drawing has the red clouds of a giant round it: the engine's would lie over its face.
  {
    find: 'let r=O(e),i=r.y-e.bodyH*.66-18,h=e.radius*.19',
    replace: 'if(e.spec.dex==="0861-0001")return;let r=O(e),i=r.y-e.bodyH*.66-18,h=e.radius*.19',
  },
  // The storm over a G-Max Move hangs at the top of the 2D picture, painted on the ground: seen in depth it lay there as a red strip.
  {
    find: 'h=U(Math.min(1,o*1.25));for(let f=0;f<3;f++){let u=l.w/(6+f*2)',
    replace: 'h=U(Math.min(1,o*1.25));if(a.pbIs3DView)return;for(let f=0;f<3;f++){let u=l.w/(6+f*2)',
  },
];
