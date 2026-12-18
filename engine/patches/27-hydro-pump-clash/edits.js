// Edits of engine patch 27-hydro-pump-clash (what and why: prelude.js). In each jet's loop, where it grew its drawn length (its `len`, or
// `run`), its beam grows instead, made on the first tick (x5; V1 is a beam's length up to what stops it); the beam ends with the loop.
// Each find must occur exactly once (engine/build.js).
module.exports = [
  // Pelipper's
  {
    find: 'r.len=Math.min(D,r.len+24*l)',
    replace: 'r.beam||=pbJetBeam(r,x5(a,e,n.type,n.power,w),V1),pbJetFlow(r.beam,D-r.cut,24*l)',
  },
  {
    find: 'a.loopStop("nmPHP"+e.side),a.sfx(',
    replace: 'r.beam.alive=!1,a.loopStop("nmPHP"+e.side),a.sfx(',
  },
  // Ludicolo's
  {
    find: 'o.len=Math.min(E,o.len+22*l)',
    replace: 'o.beam||=pbJetBeam(o,x5(a,e,n.type,n.power,g),V1),pbJetFlow(o.beam,E,22*l)',
  },
  {
    find: 'a.loopStop("nmLHP"+e.side),a.sfx(',
    replace: 'o.beam.alive=!1,a.loopStop("nmLHP"+e.side),a.sfx(',
  },
  // Kyogre's
  {
    find: 'r.len=Math.min(C,r.len+17);let E=j0(s)&&!m',
    replace: 'r.beam||=pbJetBeam(r,x5(a,e,this.type,this.power,w),V1),pbJetFlow(r.beam,C,17);let E=j0(s)&&!m',
  },
  {
    find: 'a.loopStop("d18eHP"+e.side),a.sfx(',
    replace: 'r.beam.alive=!1,a.loopStop("d18eHP"+e.side),a.sfx(',
  },
  // Greninja's: out at its full length at once; it strikes once it reaches its target
  {
    find: 'h.x0=k.x,h.y0=k.y,h.x1=k.x+Math.cos(p)*P,h.y1=k.y+Math.sin(p)*P',
    replace: 'h.mx=k.x,h.my=k.y,h.ang=p,h.beam||=pbJetBeam(h,x5(a,e,n.type,n.power,210),V1),pbJetFlow(h.beam,P,210)',
  },
  {
    find: 'S&&tu(s)&&M>2){if(h.fan=',
    replace: 'S&&tu(s)&&M>2&&h.run===1){if(h.fan=',
  },
  {
    find: 'a.loopStop("jj34map"+e.side),!x',
    replace: 'h.beam.alive=!1,a.loopStop("jj34map"+e.side),!x',
  },
  // Wailord's: `run` is how much of the way to its target (r.A to r.P) it is; it fades from tick 38
  {
    find: 'fra={name:"Hydro Pump",type:"water",cat:"spec",power:110,range:[60,260],',
    replace: 'fra={name:"Hydro Pump",type:"water",cat:"spec",power:110,beam:!0,range:[60,260],',
  },
  {
    // ... from its mouth: a point measured on Wailord's own big sprite, below the ground on any other (Palkia, Wailmer, ...), so that
    // the two beams were not in line
    find: 'XI0=a=>a.anim==="Shoot"?',
    replace: 'XI0=a=>a.spec.dex!=="0321w"?pbLmOrbAtMouth(a,a.ang,14,!1):a.anim==="Shoot"?',
  },
  {
    // the streams it drew in are gone once it fires: they hung in the air beside the jet
    find: 'r.pull=0,r.A=XI0(e),',
    replace: 'r.pull=0,i.length=0,r.A=XI0(e),',
  },
  {
    find: 'r.run=Math.min(1,r.run+.16),r.w=',
    replace: 'r.w=',
  },
  {
    find: 'o&&i2(s)&&(r.P=lP(e,s,.55)),d<30&&(',
    replace:
      'o&&i2(s)&&(r.P=lP(e,s,.55)),r.mx=r.A.x,r.my=r.A.y,r.ang=j(r.A.x,r.A.y,r.P.x,r.P.y),r.beam||=pbJetBeam(r,x5(a,e,n.type,n.power,400),V1),d<38?pbJetFlow(r.beam,X(r.A.x,r.A.y,r.P.x,r.P.y),.16*X(r.A.x,r.A.y,r.P.x,r.P.y)):r.beam.alive=!1,d<30&&(',
  },
  {
    find: 'let d={x:T(r.A.x,r.P.x,r.run),y:T(r.A.y,r.P.y,r.run)},y=pra(r.A,d,18,',
    replace: 'let d={x:r.x1,y:r.y1},y=pra(r.A,d,18,',
  },
];
