// Edits of engine patch 95-zeraora-moves. Each find must occur exactly once in the engine as it stands when the edit is applied
// (engine/build.js).
module.exports = [
  // a blow of blue lightning (a hit's `fx`: 'blueelec', as the engine's 'bluefire' beside its 'fire'): the sparks, the bolts, the light...
  {
    find: 'else if(e==="elec"){for(let h=0;h<12*n;h++){let f=i(1.6),u=o.range(2,5)*n;r.add({x:s,y:t,vx:Math.cos(f)*u,vy:Math.sin(f)*u,drag:.15,life:o.int(6,12),size:1.6,stops:v0.elec,shape:"streak",stretch:2.4,glow:2})}for(let h=0;h<3;h++)H3(a,s,t,o.range(0,Math.PI*2),o.range(10,18)*n,o.int(4,7));r.add({x:s,y:t,life:8,size:7*n,size1:1,stops:v0.white,shape:"star",rot:o.range(0,1)}),a.addLight(s,t,34*n,[255,230,90],.9,6)}',
    replace:
      'else if(e==="elec"||e==="blueelec"){let pbBlue=e==="blueelec";for(let h=0;h<12*n;h++){let f=i(1.6),u=o.range(2,5)*n;r.add({x:s,y:t,vx:Math.cos(f)*u,vy:Math.sin(f)*u,drag:.15,life:o.int(6,12),size:1.6,stops:pbBlue?PB_ZE_BLUE.stops:v0.elec,shape:"streak",stretch:2.4,glow:2})}for(let h=0;h<3;h++)H3(a,s,t,o.range(0,Math.PI*2),o.range(10,18)*n,o.int(4,7),pbBlue?{rgb:PB_ZE_BLUE.light}:{});r.add({x:s,y:t,life:8,size:7*n,size1:1,stops:v0.white,shape:"star",rot:o.range(0,1)}),a.addLight(s,t,34*n,pbBlue?PB_ZE_BLUE.light:[255,230,90],.9,6)}',
  },
  // ... and it sounds as any blow of lightning
  { find: 'S==="elec"?(this.sfx("zap"', replace: 'S==="elec"||S==="blueelec"?(this.sfx("zap"' },
  // the ground its Electric Terrain leaves (blue-ink.js): the colour on it, and the bolts that run over it
  { find: 'y=ci5[d.kind]', replace: 'y=pbZeIsZone(d)?PB_ZE_ZONE:ci5[d.kind]' },
  { find: 't(n,{x:l.x,y:l.y,at:l.born,until:l.until})', replace: 't(pbZeIsZone(l)?pbZeBlueInk(n):n,{x:l.x,y:l.y,at:l.born,until:l.until})' },
];
