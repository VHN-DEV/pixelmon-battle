// Edits of engine patch 14-kyogre-hydro-pump. Ranked Kyogre's pool names Wailord's Hydro Pump (wailordRS52, its numbers Pelipper's),
// whose jet leaves Wailord's mouth point (32 px back, 88 px down from the head of Wailord's huge sprite): on Kyogre it came from the
// ground below it, as wide as a whale's. The engine has a Hydro Pump of Kyogre's own (WMe, held by its story Kyogre kyogreH): a pool
// and walls of water rise round it, its lines glow, water gathers at its mouth, then the jet. Ranked Kyogre (and Primal Kyogre,
// whose moves are Kyogre's) now plays that one, the move's ranked numbers kept. In it the orb and the jet's start sat on the head
// point and hid the head: the charge is now a whirlpool drawing the water in (prelude.js), a small gap in front of the mouth, and the
// jet starts at the mouth (both placed with pbLmOrbAtMouth, patch 07).
// Each find must occur exactly once (engine/build.js).
module.exports = [
  {
    // The ranked species builder (rk_<key>_<n>): Kyogre's Hydro Pump is a copy of the pool's move running kyogreH's animation,
    // wrapped again by Eee (the ranked checks: Torment, move use, ...).
    // Its Water Spout, and Primal Kyogre's (ca[y]), comes out of the top of its head (spoutPt, as Wailord's does): it stood in the air before
    // its snout.
    find: 'S5e[a]&&(d.moves=d.moves.map(m=>lTt(a,m))),',
    replace:
      'S5e[a]&&(d.moves=d.moves.map(m=>lTt(a,m))),a==="kyogre"&&(d.spoutPt=pbKyogreBlowhole,ca[y]&&(ca[y].spoutPt=pbKyogreBlowhole),d.moves=d.moves.map(pbMove=>{let pbOwn=pbMove.name==="Hydro Pump"&&ca.kyogreH?.moves.find(m=>m.name===pbMove.name);if(!pbOwn)return pbMove;let pbCopy={...pbMove,rkSafe:!1,pbOwnSize:!0,run:pbOwn.rkOrig||pbOwn.run};return Eee(pbCopy),pbCopy})),',
  },
  {
    // The charge: a whirlpool in front of the mouth drawing the water in (pbKyogreVortex, prelude.js) where the engine drew five
    // strands from the pool into a flat disc on the head point (Ek). r.draw raises the spout, r.orb grows the whirlpool; o is the
    // user's size.
    find: 'd=a.visual({layer:"top",draw:(z,A)=>{if(e.hidden)return;let _=Ek(e);if(r.draw>.02)for(let I=0;I<5;I++){let R=I/5*t0+A*.06,H=[];for(let E=0;E<=12;E++){let D=E/12,W=R+D*2.4,N=f*r.pool*(1-D),b=30*D*D;H.push({x:T(i+Math.cos(W)*N,_.x,D*D),y:T(h+Math.sin(W)*N*.45-b,_.y,D*D)})}let L=Math.max(3,Math.round(13*r.draw)),C=H.slice(13-L);Q(z,C,E=>(.5+2.2*E*(1-E)*2)*r.draw,[[1.5,So[0]],[1,So[2]],[.4,So[4]]],.7)}if(r.orb>.02){let I=(6+9*r.orb)*Math.max(1,o*.6);B(z,_.x,_.y,I*4,[120,200,255],.5*r.orb),n0(z,_.x,_.y,I*1.1,So[0]),n0(z,_.x,_.y,I,So[1]),z.save(),z.lineCap="round";for(let R=0;R<4;R++){let H=-A*.5+R*t0/4;z.strokeStyle=R%2?So[3]:So[2],z.lineWidth=1.8,z.beginPath(),z.ellipse(_.x,_.y,I*.8,I*.65,H*.2,H,H+2.2),z.stroke()}z.restore(),n0(z,_.x,_.y,I*.38,So[4])}}})',
    replace: 'd=a.visual({layer:"top",draw:(z,A)=>{e.hidden||pbKyogreVortex(z,A,e,r.orb,r.draw,o)}})',
  },
  {
    // The whirlpool grows steadily from a drop to its full size through the charge (frames 10 to 46), where the engine's orb rose
    // from frame 18 with an ease-out (V0) and was half grown within a few frames.
    find: 'r.orb=V0(_1(z,18,g))',
    replace: 'r.orb=_1(z,10,g)',
  },
  {
    // It flies (patch 31): it comes down on its pool as the water rises, and floats on it until the jet is over. Without this the
    // engine set it on the ground from one tick to the next, and it was back up in the air, its pool left behind, while it still fired.
    find: 'e.z=6*fe(_1(z,4,30)),e.vz=0,LF(e,j(e.x,e.y,s.x,s.y)),z>g-12',
    replace: 'e.flying?e.hoverTarget=6:(e.z=6*fe(_1(z,4,30)),e.vz=0),LF(e,j(e.x,e.y,s.x,s.y)),z>g-12',
  },
  {
    find: 'yield;e.z=0,c.dead=!0;for(let z of u)z.dead=!0;let P=',
    replace: 'yield;e.flying||(e.z=0),c.dead=!0;for(let z of u)z.dead=!0;let P=',
  },
  {
    // The jet starts at the mouth: its round foaming start (0.9 of its width across) just touching the tip of the head, the way
    // the body looks (LF), which is at the foe over the ground. The engine turned the body after the jet's slant on the screen: down
    // at a foe close by it kept changing between two poses, and the jet hung under the chin.
    find: 'let x=j(Ek(e).x,Ek(e).y,O(s).x,O(s).y),m=a.rng.chance(.2)?a.rng.sign()*a.rng.range(.32,.45):0;r.ang=x+m,LF(e,x),',
    replace:
      'let x=j(Ek(e).x,Ek(e).y,O(s).x,O(s).y),m=a.rng.chance(.2)?a.rng.sign()*a.rng.range(.32,.45):0;r.ang=x+m,LF(e,j(e.x,e.y,s.x,s.y)),',
  },
  {
    find: 'for(let z=0;z<S;z++){let A=Ek(e);',
    replace: 'for(let z=0;z<S;z++){let A=pbLmOrbAtMouth(e,e.ang,r.W*.7,!1);',
  },
  {
    find: 'r.ang=Kx5(r.ang,_,m?.012:.08),LF(e,r.ang),z<8',
    replace: 'r.ang=Kx5(r.ang,_,m?.012:.08),LF(e,j0(s)?j(e.x,e.y,s.x,s.y):e.ang),z<8',
  },
];
