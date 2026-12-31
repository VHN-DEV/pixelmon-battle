// Beams, pulses and breaths (patch 19-orb-at-mouth, see edits.js): the orb they fire from gathers just in front of the mouth
// (pbLmOrbAtMouth, patch 07, not raised), on every species; the move's own species keeps the body part it was drawn for.
module.exports = [
  {
    // Charge Beam (meowstic:Charge Beam, borrowed by some 300): the ball grew over the head, between the ears, and the beam left
    // from there. The ball gathers in front of the mouth, the arcs from the ears running to it, and the beam leaves from it.
    find: 'let y=tE(e),p=Fj5(e,6);',
    replace: 'let y=tE(e),p=pbLmOrbAtMouth(e,e.ang,(1+5.5*r.ball)*n,!1);',
  },
  {
    // Draco Meteor (salamence and salamenceL, borrowed by some 110, and dragapultM8L): the ringed orb sat on the head before
    // it was shot into the sky. It gathers in front of the mouth, by its rings' reach (1.8 times its radius) clear of the face.
    find: 'r=()=>{let w=e.pt("head");return{x:w.x+Math.cos(e.ang)*4,y:w.y-2}}',
    replace: 'r=()=>pbLmOrbAtMouth(e,e.ang,o.r*1.8,!1)',
  },
  {
    // Draco Meteor (goodraM8D): the same.
    find: 'i=()=>{let P=Qj0(e);return{x:P.x+Math.cos(e.ang)*4,y:P.y-3}}',
    replace: 'i=()=>pbLmOrbAtMouth(e,e.ang,r.r*1.8,!1)',
  },
  {
    // Draco Meteor (garchompM8C): the same.
    find: 'i=()=>{let H=aIs(e);return{x:H.x+Math.cos(e.ang)*5,y:H.y-1}}',
    replace: 'i=()=>pbLmOrbAtMouth(e,e.ang,r.r*1.8,!1)',
  },
  {
    // Draco Meteor (hydreigonM8I): the orb sat on the main head, fed by the side heads; it gathers in front of the main mouth.
    find: 'let z=pG0(e)[0];r.x=z.x,r.y=z.y-2,',
    replace: 'let z=pbLmOrbAtMouth(e,e.ang,r.r*1.8,!1);r.x=z.x,r.y=z.y,',
  },
  {
    // Draco Meteor (archaludon): the red orb hung over the head; it gathers in front of the mouth.
    find: 'r=()=>{let u=Tf0(e,1),c=DU1(e);return{x:T(u.x,c.x,.3),y:Math.min(u.y,c.y)-4*n}}',
    replace: 'r=()=>pbLmOrbAtMouth(e,e.ang,8*n*o.orb,!1)',
  },
  {
    // Draco Meteor (flygonNM): the orb hung 9 over the head; it gathers in front of the mouth.
    find: 'f=()=>{let v=e.pt("head");return{x:v.x-Math.cos(e.ang)*2*l,y:v.y-9*l}}',
    replace: 'f=()=>pbLmOrbAtMouth(e,e.ang,(1+12*h.orb)*l,!1)',
  },
  {
    // Dragon Pulse (serperior:Dragon Pulse): Serperior gathers it at its mouth; on anyone else it hung over the head.
    find: 'r=()=>{let f=ZKe(e),u=Tb1(e),c=Math.atan2(f.y-u.y,f.x-u.x);',
    replace: 'r=()=>{if(!pbIsSpecies(e,497))return pbLmOrbAtMouth(e,e.ang,(1+5.5*o.orb)*n,!1);let f=ZKe(e),u=Tb1(e),c=Math.atan2(f.y-u.y,f.x-u.x);',
  },
  {
    // Aurora Beam (dewgong:Aurora Beam, borrowed by some 35): Dewgong fires it from its horn; on anyone else the glint and the
    // beam's root sat over the head. They are in front of the mouth.
    find: 'let i=()=>_X1(e),h=()=>{',
    replace: 'let i=()=>pbIsSpecies(e,87)?_X1(e):pbLmOrbAtMouth(e,e.ang,4*o,!1),h=()=>{',
  },
  {
    // Ice Beam (raticate:Ice Beam, borrowed by some 25): the frost gathers on Raticate's incisors; on anyone else it crusted the
    // top of the head. It gathers in front of the mouth.
    find: 'let y=Uh0(e),p=vV(e),',
    replace: 'let y=pbIsSpecies(e,20)?Uh0(e):pbLmOrbAtMouth(e,e.ang,2*e.scale,!1),p=vV(e),',
  },
  {
    // Hydro Pump (squirtle:Hydro Pump): the water ball sat on the head point, over the face. It gathers in front of the mouth.
    find: 'let k=KA(e,2.4);B(m,k.x,k.y,12*n*i.charge',
    replace: 'let k=pbLmOrbAtMouth(e,e.ang,(1.2+2.8*i.charge)*n,!1);B(m,k.x,k.y,12*n*i.charge',
  },
  {
    find: 'let k=KA(e,2.4);if(m%2===0)',
    replace: 'let k=pbLmOrbAtMouth(e,e.ang,(1.2+2.8*i.charge)*n,!1);if(m%2===0)',
  },
  {
    // Hydro Pump (politoed:Hydro Pump): Politoed's cheeks swell with the gulped water; on anyone else the two green swellings
    // hung on the chest. Only Politoed's swell.
    find: 'chargeDraw(a,e,s,t,n){let l=Math.max',
    replace: 'chargeDraw(a,e,s,t,n){if(!pbIsSpecies(e,186))return;let l=Math.max',
  },
  {
    // Hydro Pump (pelipperNM:Hydro Pump, borrowed by Lugia and others): Pelipper fills the pouch under its bill and fires from
    // the bill. On anyone else the pouch hung beside the head, and the jet's foaming mouth, as wide as the jet, covered the
    // head. Only Pelipper's pouch fills; a borrower scoops the water up to its mouth and fires from just in front of it.
    find: 'draw:(A,_)=>Rk5(A,e,r.pouch,_,l,r.wob)',
    replace: 'draw:(A,_)=>pbIsSpecies(e,279)&&Rk5(A,e,r.pouch,_,l,r.wob)',
  },
  {
    find: 'let b=FG(e,.9),$=[];',
    replace: 'let b=pbIsSpecies(e,279)?FG(e,.9):pbLmOrbAtMouth(e,e.ang,0,!1),$=[];',
  },
  {
    // Where the jet is drawn from (r.mx, r.my); it still hits from the bill point _ (as the engine's beam for a clash starts there).
    // r.cut is how much nearer the target the drawn jet starts, so its end stays on the target.
    find: 'let _=FG(e);r.mx=_.x,r.my=_.y;',
    replace:
      'let _=FG(e),pbM=pbIsSpecies(e,279)?_:pbLmOrbAtMouth(e,e.ang,Math.min(5,r.W*.85),!1);r.mx=pbM.x,r.my=pbM.y,r.cut=(pbM.x-_.x)*Math.cos(r.ang)+(pbM.y-_.y)*Math.sin(r.ang);',
  },
  {
    find: 'if(r.jet<=.02||r.len<3)return;let I=Math.cos(r.ang),R=Math.sin(r.ang),H=r.len,',
    replace: 'if(r.jet<=.02||r.len<3)return;let I=Math.cos(r.ang),R=Math.sin(r.ang),H=Math.max(3,r.len-(r.cut||0)),',
  },
  {
    // Aeroblast (Lugia's own): the wind streams, the gathering orb and the beam's muzzle orb were centred 9 ahead of the head
    // point, over Lugia's head. They gather, and the beam leaves, in front of the mouth (the orb's ring reaches 1.6 times its
    // radius).
    find: 'let x=E20(e);for(let m=0;m<14;m++)',
    replace: 'let x=pbLmOrbAtMouth(e,e.ang,(3+12*o.orb)*1.6,!1);for(let m=0;m<14;m++)',
  },
  {
    find: 'let x=E20(e),m=3+12*o.orb;',
    replace: 'let m=3+12*o.orb,x=pbLmOrbAtMouth(e,e.ang,m*1.6,!1);',
  },
  {
    find: 'let x=E20(e);if(Z9s(p,x.x,x.y',
    replace: 'let x=pbLmOrbAtMouth(e,e.ang,o.W*.85,!1);if(Z9s(p,x.x,x.y',
  },
  {
    // Dark Pulse (blastoiseB:Dark Pulse): Blastoise gathers a dark orb at each cannon and fires a pulse from each; on anyone else
    // the orbs sat at the hand points, on the back or the legs of most. They gather, and the pulses leave, in front of the mouth
    // (pbCannonsOrMouth, prelude.js).
    find: 'i.k>.02&&bn0(e).forEach(',
    replace: 'i.k>.02&&pbCannonsOrMouth(e,bn0(e),4).forEach(',
  },
  {
    find: 'for(let k of bn0(e)){let v=t.range(0,qn)',
    replace: 'for(let k of pbCannonsOrMouth(e,bn0(e),4)){let v=t.range(0,qn)',
  },
  {
    find: 'let M=bn0(e),k=M[0];for(let v=0;v<(o?1:M.length);v++)',
    replace: 'let M=pbCannonsOrMouth(e,bn0(e),4),k=M[0];for(let v=0;v<(o?1:M.length);v++)',
  },
  {
    // Thunderbolt (dragapultL:Thunderbolt): Dragapult charges a glow at each horn tip; on anyone else they hung over the head.
    // Theirs is one glow in front of the mouth, where the bolt leaves.
    find: 'let h=aS0(e,-1,1),f=aS0(e,1,1),u=Math.floor(i/2);',
    replace: 'let h=pbIsSpecies(e,887)?aS0(e,-1,1):pbLmOrbAtMouth(e,e.ang,(1+3.5*l.k)*n,!1),f=pbIsSpecies(e,887)?aS0(e,1,1):h,u=Math.floor(i/2);',
  },
  {
    find: 'let c=aS0(e,u,1);a.fx.add(',
    replace: 'let c=pbIsSpecies(e,887)?aS0(e,u,1):pbLmOrbAtMouth(e,e.ang,(1+3.5*l.k)*n,!1);a.fx.add(',
  },
  {
    // Thunderbolt (electabuzz:Thunderbolt): Electabuzz knots the lightning between its antennae; on anyone else the knot and the
    // arcs hung over the head. Theirs knot in front of the mouth, the arcs from either side of it.
    find: 'let f=hK0(e),u=wE5(e),c=Math.floor(h/2);',
    replace: 'let u=pbIsSpecies(e,125)?wE5(e):pbLmOrbAtMouth(e,e.ang,(1+4.7*o.knot)*l,!1),f=pbIsSpecies(e,125)?hK0(e):[{x:u.x-3*l,y:u.y-3*l},{x:u.x+3*l,y:u.y-3*l}],c=Math.floor(h/2);',
  },
  {
    find: 'd%2===0){let p=wE5(e),g=t.range(0,q);',
    replace: 'd%2===0){let p=pbIsSpecies(e,125)?wE5(e):pbLmOrbAtMouth(e,e.ang,(1+4.7*o.knot)*l,!1),g=t.range(0,q);',
  },
  {
    find: 'd%3===0){let y=hK0(e)[d%2];',
    replace: 'd%3===0){let y=pbIsSpecies(e,125)?hK0(e)[d%2]:pbLmOrbAtMouth(e,e.ang,(1+4.7*o.knot)*l,!1);',
  },
  {
    // Tri Attack (dodrio:Tri Attack, borrowed by some 150): Dodrio lights fire, ice and lightning at its three heads; on anyone
    // else the three hung over the head. Theirs keep their spacing, centred in front of the mouth.
    find: 'var Kn0=(a,e=5)=>X2e(a).map(s=>a5(s,a.ang,e))',
    replace: 'var Kn0=(a,e=5)=>{let s=X2e(a).map(t=>a5(t,a.ang,e));if(pbIsSpecies(a,85))return s;let m=pbLmOrbAtMouth(a,a.ang,4,!1);return s.map(t=>({x:t.x-s[1].x+m.x,y:t.y-s[1].y+m.y}))}',
  },
  {
    // Hyper Beam (hydreigon:Hyper Beam): Hydreigon gathers an orb at each of its three heads, the side ones feeding the main
    // one or firing beams of their own; on anyone else the side orbs hung off the hand points, over and under the head of a
    // species without hands. On anyone else all three sit in front of the mouth, so the beams, as many as before, leave
    // from there.
    find: 'function dq0(a){let e=O(a),',
    replace: 'function dq0(a){if(!pbIsSpecies(a,635)){let m=pbLmOrbAtMouth(a,a.ang,5,!1);return[m,{x:m.x,y:m.y},{x:m.x,y:m.y}]}let e=O(a),',
  },
  {
    // Ice Beam (raticate:Ice Beam): Raticate's whiskers and incisors frost over; they were drawn on anyone using it. Only
    // Raticate's are.
    find: 'Rp1(c,e,o.wh,d,["#0a2440","#5aa8e0","#a8e4ff","#d8f4ff","#ffffff"]),Ip1(c,e,o.k,IQs,1.05),',
    replace: 'pbIsSpecies(e,20)&&(Rp1(c,e,o.wh,d,["#0a2440","#5aa8e0","#a8e4ff","#d8f4ff","#ffffff"]),Ip1(c,e,o.k,IQs,1.05)),',
  },
  {
    // Ice Beam (pheromosaJJ:Ice Beam): a strip of ice lay on the ground under the beam, of its colours and nearly its width, and
    // looked like a second beam. It is not drawn; the frost on the ground and the shards at the end stay.
    find: 'layer:"ground",owner:"arena",life:400,draw:(y,p,g)=>{let x=o.lane;',
    replace: 'layer:"none",owner:"arena",life:400,draw:(y,p,g)=>{let x=o.lane;',
  },
  {
    // ... and it leaves from the kicking foot, which is elsewhere in each direction Pheromosa is drawn in: between two of them the
    // aim from one foot turned it to the other and back, every tick. It turns once the beam has swung on by 22.5°.
    find: 'o.rot+=.3,e.face(x),e.tilt=T(e.tilt,-y*.22,.2)',
    replace: 'o.rot+=.3,Math.cos(x-(o.pbFaced??=e.ang))<Math.cos(Math.PI/8)?e.face(o.pbFaced=x):e.ang=x,e.tilt=T(e.tilt,-y*.22,.2)',
  },
  {
    // ... and says where its foot is, for the 2.5D view, whose beam is drawn apart (src/view3d/moves/kit.js, mouth).
    find: 'zWe={name:"Ice Beam",',
    replace: 'zWe={name:"Ice Beam",pbShotFrom:f=>iN(f),',
  },
  {
    // Sludge Bomb (gengar:Sludge Bomb, borrowed by some 210): the sludge bubbled and was launched from the middle of the head.
    // It bubbles at, and is launched from, the mouth.
    find: 'let c=dQ(e);u%2===0&&n.add(',
    replace: 'let c=pbLmOrbAtMouth(e,e.ang,4,!1);u%2===0&&n.add(',
  },
  {
    find: 'r=dQ(e),i=[];',
    replace: 'r=pbLmOrbAtMouth(e,e.ang,4,!1),i=[];',
  },
];
