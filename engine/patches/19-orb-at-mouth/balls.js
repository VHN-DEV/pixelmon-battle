// Thrown balls (patch 19-orb-at-mouth, see edits.js): between real hands, else in front of the mouth (pbBallSpot, prelude.js).
module.exports = [
  {
    // Shadow Ball (espeon:Shadow Ball, borrowed by some 480 species): one ball, or three for its barrage, floated over the head.
    // They gather at pbBallSpot as they grow over the 34-tick charge: the one ball there, the three on a small arc round it
    // opening the way the user faces.
    find: 'let u=Bd5(e);o.forEach((c,d)=>{let y=o.length>1?-Math.PI/2+(d-1)*.9:-Math.PI/2;c.x=u.x+Math.cos(y)*(o.length>1?14:10)+Math.cos(e.ang)*4,c.y=u.y+Math.sin(y)*10-4,c.r=(f+1)/34*c.max}',
    replace: 'let pbK=(f+1)/34,u=pbBallSpot(e,o.length>1?4.5*pbK+6:8*pbK);o.forEach((c,d)=>{let y=e.ang+(d-1)*1.1;c.x=u.x+(o.length>1?Math.cos(y)*6:0),c.y=u.y+(o.length>1?Math.sin(y)*6*.8:0),c.r=pbK*c.max}',
  },
  {
    // Energy Ball (grotleAP and torterraAP:Energy Ball, borrowed by some 450): the ball sat ahead of the head point, by its own
    // size, far before the body of a species with hands. It gathers at pbBallSpot, and stays there through the lunge before the
    // throw, edging out by up to 3.
    find: 'let W=Wl1(s,2),N=a.ball*(.6+.6*C)+2;if(i.x=W.x+W.ca*N,i.y=W.y+W.sa*N*.5-1,',
    replace: 'let W=pbBallSpot(s,a.ball*C);if(i.x=W.x,i.y=W.y,',
  },
  {
    find: 'let E=Wl1(s,2),D=a.ball*1.2+2+C*3;i.x=E.x+E.ca*D,i.y=E.y+E.sa*D*.5-1,yield}',
    replace: 'let E=pbBallSpot(s,a.ball+C*3);i.x=E.x,i.y=E.y,yield}',
  },
  {
    // Weather Ball (castform:Weather Ball, borrowed by some 230): the ball grew over the head, the streaks swirling into it. It
    // gathers at pbBallSpot, the streaks round it, the sparks drawn in from round it, and is thrown up from there.
    find: 'let d=G81(e);I2a(u,d.x,d.y-(3+5*i.k)*n,(1+3.6*i.k)*n,o,Math.min(1,i.k*1.5),c);for(let y=0;y<4;y++){let p=(c*.06+y/4)%1,g=y*1.7+c*.05,x=(16-13*p)*n;i0(u,d.x+Math.cos(g)*x,d.y-6*n+Math.sin(g)*x*.6,',
    replace: 'let d=pbBallSpot(e,(1+3.6*i.k)*n);I2a(u,d.x,d.y,(1+3.6*i.k)*n,o,Math.min(1,i.k*1.5),c);for(let y=0;y<4;y++){let p=(c*.06+y/4)%1,g=y*1.7+c*.05,x=(16-13*p)*n;i0(u,d.x+Math.cos(g)*x,d.y+Math.sin(g)*x*.6,',
  },
  {
    find: 'let x=G81(e),m=t.range(0,q),M=t.range(10,18)*n;a.fx.add({x:x.x+Math.cos(m)*M,y:x.y-6*n+Math.sin(m)*M*.6',
    replace: 'let x=pbBallSpot(e,4.6*n),m=t.range(0,q),M=t.range(10,18)*n;a.fx.add({x:x.x+Math.cos(m)*M,y:x.y+Math.sin(m)*M*.6',
  },
  {
    // The thrown ball starts 8 above u: u is set 8 below the spot.
    find: 'let u=G81(e);i.ball={x:u.x,y:u.y-8*n,r:5.2*n}',
    replace: 'let u=pbBallSpot(e,5.2*n);u.y+=8*n;i.ball={x:u.x,y:u.y-8*n,r:5.2*n}',
  },
  {
    // Electro Ball (pikachuA:Electro Ball, borrowed by some 90): Pikachu flips and gathers it at the tip of its tail, as in the
    // anime; on anyone else it hung where a tail would be. Theirs gathers at pbBallSpot through the same flip.
    find: 'let P=oH1(e),z=e.tilt;if(o.r=1+11*S,o.x=P.x+Math.sin(z)*6,o.y=P.y-Math.cos(z)*6*.5,',
    replace: 'let P=oH1(e),z=e.tilt,pbTail=pbIsSpecies(e,25),pbAt=pbTail?P:pbBallSpot(e,1+11*S);if(o.r=1+11*S,o.x=pbTail?P.x+Math.sin(z)*6:pbAt.x,o.y=pbTail?P.y-Math.cos(z)*6*.5:pbAt.y,',
  },
  {
    // The thrown Electro Ball flew from over the user's feet, the ball jumping there from where it gathered; it leaves from there.
    find: 'y=Math.max(30,X(e.x,e.y,s.x,s.y)),p=e.x,g=e.y,x=p,m=g,M=0;',
    replace: 'y=Math.max(30,X(e.x,e.y,s.x,s.y)),p=o.x,g=e.y,x=p,m=g,M=0;',
  },
  {
    // Moonblast (gardevoir:Moonblast, borrowed by some 60): in its orb form the orb hung 20 over the body's centre, on the face
    // of most. It gathers at pbBallSpot, under the moon in the sky (kept); the moon over the target in its other form is kept.
    find: 'if(l==="orb")o.x=m.x,o.y=m.y-20,o.r=7*(x+1)/40;',
    replace: 'if(l==="orb"){let pbAt=pbBallSpot(e,o.r);o.x=pbAt.x,o.y=pbAt.y,o.r=7*(x+1)/40}',
  },
  {
    // Electro Ball (plusle:Electro Ball, borrowed by some 14): the ball hung between the hands, on the head of a species without
    // them. It gathers at pbBallSpot (before Plusle's own palms), the sparks drawn in from round it, and is thrown from there.
    find: 'let c=LZ1(e);r(f,c.x,c.y-3*n,(1+6*o.k)*n,o.k,u)',
    replace: 'let c=pbBallSpot(e,(1+6*o.k)*n);r(f,c.x,c.y,(1+6*o.k)*n,o.k,u)',
  },
  {
    find: 'let m=LZ1(e),M=t.range(0,q),k=t.range(9,16)*n;',
    replace: 'let m=pbBallSpot(e,7*n*o.k),M=t.range(0,q),k=t.range(9,16)*n;',
  },
  {
    find: 'let f=LZ1(e),u=7*n;o.ball={x:f.x,y:f.y-2*n,r:u}',
    replace: 'let f=pbBallSpot(e,7*n),u=7*n;o.ball={x:f.x,y:f.y,r:u}',
  },
  {
    // Shadow Ball (meowstic:Shadow Ball, borrowed by some 20): the eyed ball grew over the head, fed by streams from the eyes.
    // It gathers at pbBallSpot (before Meowstic's own palms), the streams running to it there.
    find: 'let g=(p+1)/30,x=Fj5(e,8);',
    replace: 'let g=(p+1)/30,x=pbBallSpot(e,r.r);',
  },
  {
    // Pollen Puff (ribombee:Pollen Puff, borrowed by some 80): Ribombee carries the puff under its body; on anyone else it hung
    // over the belly. Theirs gathers at pbBallSpot, and is hoisted and thrown from there as Ribombee's is.
    find: 'i=()=>{let H=O(e),L=Math.cos(e.ang),C=Math.sin(e.ang);return{x:H.x+L*4*e.scale,y:H.y+4*e.scale+C*2*e.scale}}',
    replace: 'i=()=>{if(!pbIsSpecies(e,743))return pbBallSpot(e,r.r);let H=O(e),L=Math.cos(e.ang),C=Math.sin(e.ang);return{x:H.x+L*4*e.scale,y:H.y+4*e.scale+C*2*e.scale}}',
  },
  {
    // Aura Sphere (blastoiseB:Aura Sphere): Blastoise gathers it at its cannon; on anyone else it sat over the hand points, on the
    // head of a species without hands. Theirs gathers at pbBallSpot.
    find: 'k=rd5(e);h.x=k.x+Math.cos(e.ang)*(3+h.r*.6),h.y=k.y+Math.sin(e.ang)*1.5-1,',
    replace: 'k=pbIsSpecies(e,9)?{x:rd5(e).x+Math.cos(e.ang)*(3+h.r*.6),y:rd5(e).y+Math.sin(e.ang)*1.5-1}:pbBallSpot(e,h.r);h.x=k.x,h.y=k.y,',
  },
  {
    // Moonblast (sylveon:Moonblast): the moon rose 40 over the head on the feelers. It gathers at pbBallSpot, the feelers
    // reaching to it there.
    find: 'r=()=>{let S=e.pt("head");return{x:S.x-Math.cos(e.ang)*2,y:S.y-40*e.scale}}',
    replace: 'r=()=>pbBallSpot(e,o.r)',
  },
  {
    // Moonblast (fezandipiti:Moonblast): the moon hung over the head. It gathers at pbBallSpot.
    find: 'i=()=>{let c=GK5(e);return{x:c.x-f1(e)*2*l,y:c.y-(8+4*r.moon)*l}}',
    replace: 'i=()=>pbBallSpot(e,(3+8*r.moon)*l)',
  },
  {
    // Moonblast (whimsicott:Moonblast): the orb hung over the head. It gathers at pbBallSpot.
    find: 'i=()=>{let c=FJ0(e);return{x:c.x+f1(e)*8*l,y:c.y-9*l}}',
    replace: 'i=()=>pbBallSpot(e,(2+7*r.orb)*l)',
  },
  {
    // Moonblast (altariaLC45:Moonblast): the moon rose 14 over the top of the body. It gathers at pbBallSpot: over the ground
    // under the user (its shadow there), as high as the spot.
    find: 'r.r=7*n*Math.max(0,(d-6)/26),r.x=e.x,r.y=e.y,r.z=e.z+e.bodyH+14*n,',
    replace: 'r.r=7*n*Math.max(0,(d-6)/26),r.m=pbBallSpot(e,r.r),r.x=r.m.x,r.y=e.y,r.z=e.y-r.m.y,',
  },
  {
    // Focus Blast (ursaring:Focus Blast): the ball was raised over the head and the hands. It gathers at pbBallSpot.
    find: 'let H=XE5(e),L=b1(e,"head");o.x=H.x,o.y=e.y,o.z=e.y-Math.min(H.y,L.y)+o.r+3*t,',
    replace: 'let H=pbBallSpot(e,o.r),L=b1(e,"head");o.x=H.x,o.y=e.y,o.z=e.y-H.y,',
  },
  {
    // Focus Blast (accelgorJJ:Focus Blast): held before the hand points, over the body of a species without hands; it gathers at
    // pbBallSpot except on Accelgor.
    find: 'o.held=gB1(e,4+3*w)',
    replace: 'o.held=pbIsSpecies(e,617)?gB1(e,4+3*w):pbBallSpot(e,o.r)',
  },
  {
    // Shadow Ball (delcatty:Shadow Ball): Delcatty gathers the ball at its tail tip and slings it with a lash of the tail. On
    // anyone else the ball hangs at pbBallSpot, the dark streams running to it there, and is thrown from there without the tail.
    find: 'o.whip>=0&&K1t(h,e,',
    replace: 'o.whip>=0&&pbIsSpecies(e,301)&&K1t(h,e,',
  },
  {
    find: 'o.drain>.03){let u=CX0(e);',
    replace: 'o.drain>.03){let u=pbIsSpecies(e,301)?CX0(e):pbBallSpot(e,(1.5+5*o.k)*n);',
  },
  {
    find: 'let u=o.whip>=0?OZ1(e,o.whip).tip:CX0(e),c=(1.5+5*o.k)*n;',
    replace: 'let c=(1.5+5*o.k)*n,u=!pbIsSpecies(e,301)?pbBallSpot(e,c):o.whip>=0?OZ1(e,o.whip).tip:CX0(e);',
  },
  {
    find: 'let k=CX0(e),v=t.range(0,q),w=t.range(10,18)*n;',
    replace: 'let k=pbIsSpecies(e,301)?CX0(e):pbBallSpot(e,(1.5+5*o.k)*n),v=t.range(0,q),w=t.range(10,18)*n;',
  },
  {
    find: 'let h=OZ1(e,o.whip).tip,f=6.5*n;',
    replace: 'let f=6.5*n,h=pbIsSpecies(e,301)?OZ1(e,o.whip).tip:pbBallSpot(e,f);',
  },
  {
    // Shadow Ball (dusclopsEG53:Shadow Ball): held before the belly, on the body of most; it gathers at pbBallSpot except on
    // Dusclops.
    find: 'let o=()=>{let d=O(e);return{x:d.x+Math.cos(e.ang)*6*n,y:d.y+4*n+Math.sin(e.ang)*3*n}}',
    replace: 'let o=()=>{if(!pbIsSpecies(e,356))return pbBallSpot(e,(3+6*l.ball)*n);let d=O(e);return{x:d.x+Math.cos(e.ang)*6*n,y:d.y+4*n+Math.sin(e.ang)*3*n}}',
  },
  {
    // Energy Ball (butterfree:Energy Ball): Butterfree gathers it before its body between the wings; on anyone else it hung over
    // the head. Theirs gathers at pbBallSpot.
    find: 'let x=QQs(e,n);if(o.on=!0,o.x=x.x,o.y=x.y,',
    replace: 'let x=pbIsSpecies(e,12)?QQs(e,n):pbBallSpot(e,o.r);if(o.on=!0,o.x=x.x,o.y=x.y,',
  },
];
