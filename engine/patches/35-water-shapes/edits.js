// Edits of engine patch 35-water-shapes (what and why: prelude.js). Each find must occur exactly once (engine/build.js).
module.exports = [
  { find: 'pbMarkFlameMoves(ca);', replace: 'pbMarkFlameMoves(ca),pbMarkWaterMoves(ca);' },
  // the tube
  {
    find: 'function y0(a,e,s,t,n=1,l=0,o={}){if(e.length<2||n<=.02)return;',
    replace:
      'function y0(a,e,s,t,n=1,l=0,o={}){if(e.length<2||n<=.02)return;if(pbIsWater(t))return pbWaterTube(a,e,typeof s=="function"?s:()=>s,t,n,l);',
  },
  // the thorn
  {
    find: 'function i0(a,e,s,t,n,l,o,r=1,i=0){if(n<.6||r<=.02)return;',
    replace:
      'function i0(a,e,s,t,n,l,o,r=1,i=0){if(n<.6||r<=.02)return;if(pbIsWater(o))return pbWaterTongue(a,e,s,{x:Math.cos(t)*n,y:Math.sin(t)*n},l,[o[1],o[2],o[4]],r);',
  },
  // the petal
  {
    find: 'function uo(a,e,s,t,n,l,o,r=1){if(t<1||r<=.02)return;',
    replace:
      'function uo(a,e,s,t,n,l,o,r=1){if(t<1||r<=.02)return;if(pbIsWater(o))return pbWaterTongue(a,e,s,{x:l*t,y:-t},n,[o[1],o[2],o[4]],r);',
  },
  // the ball
  {
    find: 'function c5(a,e,s,t,n,l=1,o=0,r=1,i={}){if(t<.8||l<=.02)return;',
    replace: 'function c5(a,e,s,t,n,l=1,o=0,r=1,i={}){if(t<.8||l<=.02)return;if(pbIsWater(n))return pbWaterOrb(a,e,s,t,n,l,o,r);',
  },
  // the ring round a jet
  {
    find: 'function QO1(a,e,s,t,n,l,o=0,r=0){if(l<=.02||n<1)return;',
    replace: 'function QO1(a,e,s,t,n,l,o=0,r=0){if(l<=.02||n<1)return;if(pbWaterNow)return pbWaterRing(a,e,s,t,n,l,r,o);',
  },
  // the strip
  { find: 'function yD(a,e){let s=e.N??40,', replace: 'function yD(a,e){if(pbWaterNow)return pbWaterWave(a,e);let s=e.N??40,' },
  // ---- Wailord's Hydro Pump: the water it draws in runs into an orb at its mouth, where stiff pipes hung in the air ----
  {
    find: 'let x=XI0(e),m=pra({x:g.x,y:g.y},{x:T(g.x,x.x,g.k),y:T(g.y,x.y,g.k)},8,g.bend);y0(u,m,M=>(1.2+1.6*M)*g.w,Nb,g.a*.9,c,{ribs:3,speed:.12,crest:!1})}if(r.pull>.02){let g=XI0(e);B(u,g.x,g.y,40,GZ1,.35*r.pull)}',
    replace:
      'let x=XI0(e),m=pra({x:g.x,y:g.y},{x:T(g.x,x.x,g.k),y:T(g.y,x.y,g.k)},8,g.bend);pbWaterNow?pbWaterSip(u,g,pbWaterMouth(e,r.pull),g.k,g.w*1.1,Nb,c):y0(u,m,M=>(1.2+1.6*M)*g.w,Nb,g.a*.9,c,{ribs:3,speed:.12,crest:!1})}if(r.pull>.02){let g=pbWaterNow?pbWaterMouth(e,r.pull):XI0(e);B(u,g.x,g.y,40,GZ1,.35*r.pull);pbWaterNow&&pbWaterOrb(u,g.x,g.y,g.r,Nb,1,c,r.pull)}',
  },
  // the burst (a spiked star)
  {
    find: 'function _e(a,e,s,t,n,l=1,o=10,r=0,i=0,h=.85){if(t<1||l<=.02)return;',
    replace:
      'function _e(a,e,s,t,n,l=1,o=10,r=0,i=0,h=.85){if(t<1||l<=.02)return;if(pbWaterNow)return pbWaterFoamBall(a,e,s,t*.8,n,l,i*9);',
  },
  // the strip's shadow, a dark slab as deep as the wave is high
  { find: 'function uD(a,e,s=.4){', replace: 'function uD(a,e,s=.4){if(pbWaterNow){let t=e.h;e={...e,h:n=>t(n)*.4}}' },
  // the thorn with a curl
  {
    find: 'function yp0(a,e,s,t,n,l,o,r,i=1){if(i<=.02||n<1)return;',
    replace:
      'function yp0(a,e,s,t,n,l,o,r,i=1){if(i<=.02||n<1)return;if(pbIsWater(r))return pbWaterTongue(a,e,s,{x:Math.cos(t)*n,y:Math.sin(t)*n},l,[r[1],r[2],r[4]],i);',
  },
  // the pool
  {
    find: 'function Hs(a,e,s,t,n,l,o=0,r=0){if(t<1||n<=.02)return;',
    replace: 'function Hs(a,e,s,t,n,l,o=0,r=0){if(t<1||n<=.02)return;if(pbIsWater(l))return pbWaterPool(a,e,s,t,n,l,o,r);',
  },
  // the water left on what it struck
  {
    find: 'else if(t==="wet"){for(let x=0;x<7;x++){let m=y+(G(f,x)-.5)*16*n,',
    replace: 'else if(t==="wet"&&pbWaterNow)pbWaterDrips(u,y,p,n,Nb,g,d);else if(t==="wet"){for(let x=0;x<7;x++){let m=y+(G(f,x)-.5)*16*n,',
  },
  // the solid waves of Slowbro and Poliwrath
  ...['xGe(a,e,s,t,n,l,o,r,i,h)', 'yEs(a,e,s,t,n,l,o,r,i,h)'].map((head) => ({
    find: `function ${head}{if(l<1||r<=.02)return;`,
    replace: `function ${head}{if(l<1||r<=.02)return;if(pbWaterNow)return pbWaterWall(a,e,s,t,n,l,o,r,i,h);`,
  })),
  // Milotic's Aqua Tail
  {
    find: 'function Qke(a,e,s,t,n){if(e.length<2)return;',
    replace: 'function Qke(a,e,s,t,n){if(e.length<2)return;if(pbWaterNow)return pbWaterTail(a,e,s,t,n);',
  },
  // Sharpedo's Liquidation
  {
    find: 'function rW0(a,e,s,t,n,l,o,r,i=yo,h=1,f=!1){if(o<=.02||n<2)return;',
    replace: 'function rW0(a,e,s,t,n,l,o,r,i=yo,h=1,f=!1){if(o<=.02||n<2)return;if(pbIsWater(i))return pbWaterCloak(a,e,s,t,n,l,o,r,i,f);',
  },
  // Swampert's Flip Turn
  {
    find: 'function hvs(a,e,s,t,n,l,o,r,i,h){if(r<=.02||Math.abs(l-n)<.05)return;',
    replace: 'function hvs(a,e,s,t,n,l,o,r,i,h){if(r<=.02||Math.abs(l-n)<.05)return;if(pbWaterNow)return pbWaterSweep(a,e,s,t,n,l,o,r,i);',
  },
  {
    find: 'function J_e(a,e,s,t,n,l){if(t<=.02||e.length<3)return;',
    replace: 'function J_e(a,e,s,t,n,l){if(t<=.02||e.length<3)return;if(pbWaterNow)return pbWaterWake(a,e,s,t,n);',
  },
  {
    find: 'function ivs(a,e,s,t,n,l,o,r=1){if(n<=.02||t<1||r<=.02)return;',
    replace: 'function ivs(a,e,s,t,n,l,o,r=1){if(n<=.02||t<1||r<=.02)return;if(pbWaterNow)return pbWaterPool(a,e,s,t*r*1.1,n,Cn,l,o);',
  },
  // the thorns, jets and rings of a hit
  {
    find: 'Lo1=(a,e,s,t,n,l,o,r)=>{if(t<1||r<=.02)return;',
    replace: 'Lo1=(a,e,s,t,n,l,o,r)=>{if(t<1||r<=.02)return;if(pbIsWater(o))return pbWaterTongue(a,e,s,{x:l*t,y:-t},n,[o[1],o[2],o[4]],r);',
  },
  {
    find: '-Math.sin(d*Math.PI*.8)*n*.45+d*d*n*.15})}Q(a,f,',
    replace: '-Math.sin(d*Math.PI*.8)*n*.45+d*d*n*.15})}if(pbIsWater(o))return pbWaterSpurt(a,f,l,o,r,h*30);Q(a,f,',
  },
  {
    find: 'function x1(a,e,s,t,n,l,o=18,r=2.5,i=.5,h="ground"){a.visual({layer:h,owner:"arena",life:o,draw:(f,u,c)=>{let d=c/o,y=T(t,n,r1(d)),p=1-d;',
    replace:
      'function x1(a,e,s,t,n,l,o=18,r=2.5,i=.5,h="ground"){a.visual({layer:h,owner:"arena",life:o,draw:(f,u,c)=>{let d=c/o,y=T(t,n,r1(d)),p=1-d;if(pbWaterNow)return pbWaterRipple(f,e,s,y,i,p,r,c);',
  },
  // the beams of pixels of some Hydro Pumps
  ...['xVs(a,e,s,t,n,l,o,r=1)', 'F8s(a,e,s,t,n,l,o,r=1,i=0)', 'G6s(a,e,s,t,n,l,o,r=1)'].map((head) => ({
    find: `function ${head}{`,
    replace: `function ${head}{if(pbWaterNow)return pbWaterBeam(a,e,s,t,n,l,o,r);`,
  })),
  // Bellibolt's copy of the strip and of its shadow, and Raichu's wave (drawn whole with its back half)
  { find: 'function Ega(a,e){', replace: 'function Ega(a,e){if(pbWaterNow)return pbWaterWave(a,e);' },
  { find: 'function Oga(a,e,s=.4){', replace: 'function Oga(a,e,s=.4){if(pbWaterNow){let t=e.h;e={...e,h:n=>t(n)*.4}}' },
  {
    find: 'function j3a(a,e,s,t,n,l,o,r,i,h,f,u=0,c=.5,d=1,y=1.5){if(r<=.02||d<=.02)return;',
    replace:
      'function j3a(a,e,s,t,n,l,o,r,i,h,f,u=0,c=.5,d=1,y=1.5){if(r<=.02||d<=.02)return;if(pbWaterNow)return h==="back"?pbWaterWall(a,e,s,Math.atan2(n,t),l,o*r,c,d,i,u):void 0;',
  },
  // Mantine's Hydro Pump: the spouts round it, what its jet leaves on the ground, and the pool under its target
  {
    find: 'function Ex(a,e,s,t,n,l,o,r=1){if(t<1||r<=.02)return;',
    replace:
      'function Ex(a,e,s,t,n,l,o,r=1){if(t<1||r<=.02)return;if(pbIsWater(o))return pbWaterTongue(a,e,s,{x:l*t,y:-t},n,[o[1],o[2],o[4]],r);',
  },
  {
    find: 'if(o.wake.length<2)return;let v=k>200?(260-k)/60:1;Q(m,o.wake,',
    replace: 'if(o.wake.length<2)return;let v=k>200?(260-k)/60:1;pbWaterNow?pbWaterWake(m,o.wake,7*l,v,M):Q(m,o.wake,',
  },
  {
    find: 'u=t*h*(.55+.45*f),c=Math.min(1,f*1.4),d=(y,p,g)=>{o.globalAlpha=c*g,',
    replace: 'u=t*h*(.55+.45*f),c=Math.min(1,f*1.4);if(pbWaterNow)return pbWaterPool(o,e,s,u,c,gx0,r,l);let d=(y,p,g)=>{o.globalAlpha=c*g,',
  },
  // Goodra's Rain Dance
  { find: 'y=T(o,r,c),p=22;', replace: 'y=T(o,r,c),p=22;if(pbWaterNow)return pbWaterSpout(h,l,o,y,d,f);' },
];
