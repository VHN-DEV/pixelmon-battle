// Edits of engine patch 07-legend-moves: right after the engine adds its own move holder rkMoves1127 (Bya), pbAddLegendMoves (prelude.js)
// adds pbLegendMoves, the holder of this patch's moves. Passed to it: B, the engine's soft glow; its beam functions (x5 makes a beam
// in b.beams, m5 stops it on a fighter's body, V1 is its length as seen, l5 whether it reaches a fighter), so this patch's beams are
// the engine's own and clash; Ela, its Doom Desire, a move no holder of its species table has (its Jirachi, jirachiEG, is not
// there), held by pbLegendMoves as it is; HMs, the ring of fire of its Fire Spin, and Jvt, which cures a
// fighter. Each find must occur exactly once (engine/build.js).
module.exports = [
  {
    find: 'Hya(ca);Bya(ca);',
    replace:
      'Hya(ca);Bya(ca);pbAddLegendMoves(ca,{glow:B,beams:{make:x5,block:m5,visible:V1,touches:l5},trap:(...a)=>HMs(...a,Jze(a[1])),cure:Jvt,surgingStrikes:oxe,engine:{doomDesire:Ela,nihilLight:Eie}});',
  },
  {
    // Lunar Blessing and Jungle Healing heal a quarter, four times a battle: as much as the engine's healing moves, half twice.
    find: 'qw1={"Parting Shot":3}',
    replace: 'qw1={"Parting Shot":3,"Lunar Blessing":4,"Jungle Healing":4}',
  },
  {
    // Dragon Energy (Regidrago) left a straight red strip on the ground under its beam, which looked like a second one: the ground is
    // burnt where the beam strikes instead.
    find: 'x.push({x:T(M,v,P),y:T(k,w,P)+3})}jqs(a,x,(2+2.5*r)*n)}',
    replace: '}a.decals.scorch(v,w,(16+14*r)*n)}',
  },
  {
    // Nihil Light is a finisher of the engine's finale: each blow takes a set part of the target's HP. As a move (pbShare: what its
    // blows add up to) each is that part of the move's own damage.
    find: 'function ey0(a,e,s,t,n,l={}){return!s||s.hidden||s.fainted?0:l0(a,e,s,t,{fixed:Math.max(1,Math.round(s.maxHp*n*(a.opK11??1))),',
    replace:
      'function ey0(a,e,s,t,n,l={}){return!s||s.hidden||s.fainted?0:l0(a,e,s,t,{...t.pbShare?{frac:n/t.pbShare}:{fixed:Math.max(1,Math.round(s.maxHp*n*(a.opK11??1)))},',
  },
  {
    // Patch 04-beam-clash swaps a beam-looking move (PB_BEAMY, which names Moongeist Beam, Eternabeam, ...) for its plain beam when the
    // foe is firing at the user, unless the move is known to fire a real beam; this patch's beam moves (pbEngineBeam) always do.
    find: 'real=(k.beam||PB_MADE.has(fn))&&!k.variant',
    replace: 'real=(k.beam||PB_MADE.has(fn)||!!mv.pbEngineBeam)&&!k.variant',
  },
  {
    // Luster Purge (Latios): the orb gathered at its chest while it reared its head up. It now gathers a small gap in front of
    // the tip of its head: raised while it rears up (RearUp), level once it dives at the target (pbLmOrbAtMouth,
    // signature-moves.js; the orb's radius is (1 + 11 * orb) * scale, see below), and is let go from there.
    find: 'f=()=>{let P=e.pt("center");return{x:P.x+Math.cos(e.ang)*22*e.scale,y:P.y-6*e.scale}}',
    replace: 'f=()=>pbLmOrbAtMouth(e,e.ang,(1+11*Math.min(1.3,r.orb))*Math.max(1,e.scale),e.anim==="RearUp")',
  },
  {
    // Luster Purge's orb grows steadily from frame 8 to the end of its 44-frame gathering (pbLmChargeGrowth's rule), where it rose
    // with an ease-out (V0) and was half grown within a few frames.
    find: 'r.orb=V0(_1(P,8,d))',
    replace: 'r.orb=_1(P,8,d)',
  },
  {
    // ... from a dot: radius (1 + 11 * orb) * scale, where it started at 3 (the same 12 when fully gathered).
    find: 'let A=(3+9*Math.min(1.3,r.orb))*Math.max(1,e.scale);B(P,r.ox,r.oy,A*5',
    replace: 'let A=(1+11*Math.min(1.3,r.orb))*Math.max(1,e.scale);B(P,r.ox,r.oy,A*5',
  },
  {
    // Hoopa's rings as its moves draw them (hoopa-rings.js), for the page's own mechanic (src/offline/js/hyperspace-hole.js).
    find: 'this.visuals=[],this.lights=[]',
    replace: 'this.pbDrawRing=pbDrawRing,this.visuals=[],this.lights=[]',
  },
  // Hyperspace Fury goes through the rings, and the others are shot or hurled: they make no contact, as in the games (the engine's list of
  // physical moves that do not).
  {
    find: 'sRt=new Set(["Aqua Cutter",',
    replace:
      'sRt=new Set(["Aqua Cutter","Hyperspace Fury","Glacial Lance","Attack Order","Diamond Storm","Fling","Flower Trick",' +
      '"Freeze Shock","Land\'s Wrath","Leafage","Sacred Fire",',
  },
];
