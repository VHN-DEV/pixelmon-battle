// Edits of engine patch 43-bold-strikes (prelude.js says what it draws): in each move only what is drawn changes; its power, timing and
// hits are the engine's. What drew random numbers still does, so battles play out as before. In the 2.5D and 3D view (pbIs3DView) the
// engine's own drawing stays: that view has effects of its own round it.
// Each find must occur exactly once in the engine as patches 01-42 leave it (engine/build.js).
module.exports = [
  // ---- Power Gem: Ampharos's, which most borrow ----
  {
    find: '!d.done&&d.shown&&f5s(u,d.x,d.y,d.rot+c*.15,d.k)',
    replace: '!d.done&&d.shown&&(a.pbIs3DView?f5s(u,d.x,d.y,d.rot+c*.15,d.k):pbDrawPowerGem(u,d,ZO0(e),c,B))',
  },
  {
    find: 'a.sfx("shatter",.35,u.x,1.4),a.sfx("twinkle",.3,u.x,1.6)',
    replace: 'pbGemBreaks(a,u.x,u.y,u.k),a.sfx("shatter",.35,u.x,1.4),a.sfx("twinkle",.3,u.x,1.6)',
  },
  // Persian's gems: the one on its brow, and those it fires
  {
    find: 'bhe(w,P.x,P.y,z,',
    replace: '(a.pbIs3DView?bhe:pbDrawPersianGem)(w,P.x,P.y,z,',
  },
  {
    find: 'bhe(w,z.x,z.y,z.r,z.rot,z.k)',
    replace: '(a.pbIs3DView?bhe:pbDrawPersianGem)(w,z.x,z.y,z.r,z.rot,z.k)',
  },

  // ---- Iron Tail: Pikachu's, which most borrow ----
  {
    find: 'let o=()=>a5(O(e),e.ang+Math.PI,8);for(let f=0;f<18;f++){e.face(m0(e.ang,j(e.x,e.y,s.x,s.y),.2));',
    replace:
      'let pbTail=pbSteelTail(a,e),o=()=>a5(O(e),e.ang+Math.PI,8);for(let f=0;f<18;f++){pbTail.steel=(f+1)/18,e.face(m0(e.ang,j(e.x,e.y,s.x,s.y),.2));',
  },
  {
    find: 'u===8&&h(s.x,s.y-26,-Math.PI/2-1.2,2.4,16)',
    replace: 'u===8&&(pbOnlyIn3D(a,h(s.x,s.y-26,-Math.PI/2-1.2,2.4,16)),pbTail.isSwung=!0,pbSteelDrop(a,e,s))',
  },
  {
    find: 'u===5&&h(e.x,e.y-8,r-1.4,2.8,18)',
    replace: 'u===5&&(pbOnlyIn3D(a,h(e.x,e.y-8,r-1.4,2.8,18)),pbTail.isSwung=!0,pbSteelRound(a,e,s,r-1.4,2.8))',
  },
  {
    find: 'et(a,"spark",f.x,f.y-4,1.4)',
    replace: 'et(a,"spark",f.x,f.y-4,1.4),pbSteelStrikes(a,f.x,f.y-4)',
  },
  {
    find: 'a.sfx("shell_hit",1,f.x,.9),et(a,"spark",f.x,f.y,1.3)',
    replace: 'a.sfx("shell_hit",1,f.x,.9),et(a,"spark",f.x,f.y,1.3),pbSteelStrikes(a,f.x,f.y)',
  },

  // ---- Bug Buzz: Pheromosa's, which most borrow ----
  {
    find: 'mWe(u,d.x,d.y,d.r,d.ang,d.span,(5.2-1.8*y)*n*d.big,a0(wr0),p,d.seed,.75)',
    replace:
      '(a.pbIs3DView?mWe(u,d.x,d.y,d.r,d.ang,d.span,(5.2-1.8*y)*n*d.big,a0(wr0),p,d.seed,.75):pbDrawBuzzWave(u,d.x,d.y,d.r,d.ang,d.span,p,n*d.big))',
  },
  {
    // Three thin stars lay round the target.
    find: 'MWe(u,s,o.shake,c,n*1.5,wr0,3,4)',
    replace: '(a.pbIs3DView?MWe(u,s,o.shake,c,n*1.5,wr0,3,4):pbDrawBuzzShiver(u,s,o.shake,c))',
  },
  {
    // Masquerain's: it sends twice as many, one in two is drawn
    find: 'o2a(c,d.x,d.y+4*l,d.ang,d.r,(12-4*d.k)*l,.5+.12*d.k,zZ1,y,d.seed)',
    replace:
      'a.pbIs3DView?o2a(c,d.x,d.y+4*l,d.ang,d.r,(12-4*d.k)*l,.5+.12*d.k,zZ1,y,d.seed):d.seed%8||pbDrawBuzzWave(c,d.x,d.y,d.r,d.ang,.5+.12*d.k,y,l)',
  },

  // ---- Seed Bomb: Gourgeist's, which most borrow ----
  {
    find: 'y.live&&D3s(d,y.x,y.y-y.z,y.s,y.rot)',
    replace: 'y.live&&(a.pbIs3DView?D3s(d,y.x,y.y-y.z,y.s,y.rot):pbDrawSeedBomb(d,y,a.frame,B))',
  },
  {
    find: 'LK(a,e,s-4*t,9*t,[Tp,"#3a7a22","#b8e860","#f8ffe0"],7,9)',
    replace: 'pbOnlyIn3D(a,LK(a,e,s-4*t,9*t,[Tp,"#3a7a22","#b8e860","#f8ffe0"],7,9)),pbSeedBursts(a,e,s-4*t,t)',
  },
  {
    // The star of a burst: it gives back its visual, for pbOnlyIn3D.
    find: 'function LK(a,e,s,t,n,l=8,o=9){a.visual(',
    replace: 'function LK(a,e,s,t,n,l=8,o=9){return a.visual(',
  },

  // ---- Aqua Tail: Nidoking's ----
  {
    find: 'let u=16;for(let y=0;y<=u;y++){let p=nt(y/u),g=h+f*t0*p;e.face(g)',
    replace:
      'let pbSwung=!1;pbWaterSwing(a,e,f,()=>pbSwung);let u=16;for(let y=0;y<=u;y++){pbSwung=y===u;let p=nt(y/u),g=h+f*t0*p;e.face(g)',
  },

  // ---- Iron Head: Aegislash's, which most borrow ----
  {
    find: 'draw:(u,c)=>p4s(u,O(e),l.ang,l.L,l.W,l.a,c,e.radius*.7)',
    replace:
      'draw:(u,c)=>a.pbIs3DView?p4s(u,O(e),l.ang,l.L,l.W,l.a,c,e.radius*.7):l.a>.02&&pbDrawChargeProw(u,e,l.ang,l.L/30,e.melee,PB_STRIKE.steel,c)',
  },

  // ---- Take Down: Tauros's, which most borrow ----
  {
    find: 'o=x0(a,e,(y,p)=>nMs(y,e,l.bow,p)',
    replace: 'o=x0(a,e,(y,p)=>a.pbIs3DView?nMs(y,e,l.bow,p):pbDrawChargeProw(y,e,e.ang,l.bow,l.wakeOn,PB_STRIKE.gold,p)',
  },

  // ---- Poison Jab: Toxicroak's, which most borrow ----
  {
    find: 'Gre(d,p,l.k,Gc0,y,3.5),B(d,p.x,p.y,12,[190,80,240],.3*l.k)',
    replace:
      'a.pbIs3DView?(Gre(d,p,l.k,Gc0,y,3.5),B(d,p.x,p.y,12,[190,80,240],.3*l.k)):(pbDrawVenomHand(d,e,p,l.k,y),B(d,p.x,p.y,16,[190,80,240],.4*l.k))',
  },
  {
    find: 'let y=O(s),p=r;a.visual({layer:"top",owner:"arena",life:16,draw:(g,x,m)=>{',
    replace:
      'let y=O(s),p=r;pbVenomStrikes(a,s,y.x,y.y,p),a.visual({layer:"top",owner:"arena",life:16,draw:(g,x,m)=>{if(!a.pbIs3DView)return;',
  },
  // Nidoking's, with its horn
  {
    find: 'k(1.4,ws),k(1,"#7a2aa0"),k(.6,"#c060f0"),k(.22,"#ffe8ff")',
    replace:
      'a.pbIs3DView?(k(1.4,ws),k(1,"#7a2aa0"),k(.6,"#c060f0"),k(.22,"#ffe8ff")):pbDrawVenomSpikes(h,u.tx,u.ty,d,(y+12)*l.spike,13,1-l.spike)',
  },
  {
    find: 'let u=O(s);SA1(a,u.x,s.y,s.bodyH*.5,16,qP1,1.1,h)',
    replace: 'let u=O(s);pbVenomClings(a,s),SA1(a,u.x,s.y,s.bodyH*.5,16,qP1,1.1,h)',
  },
];
