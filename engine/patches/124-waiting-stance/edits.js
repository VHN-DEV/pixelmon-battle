// Edits of engine patch 124-waiting-stance (prelude.js): the engine's vTt, the wait of Counter and Mirror Coat, and Metal Burst, which waits by
// itself. Each find must occur exactly once (engine/build.js).
module.exports = [
  {
    find: 'e.play(e.sp.anims.Charge?"Charge":"Idle",{loop:!0}),a.sfx("steam",.35,e.x,1.3)',
    replace: 'pbWsBegins(a,e),a.sfx("steam",.35,e.x,1.3)',
  },
  { find: 'r.k=Math.min(1,(f+1)/8),e.mvx=e.mvy=0,', replace: 'pbWsWaits(e,f),r.k=Math.min(1,(f+1)/8),e.mvx=e.mvy=0,' },
  { find: 'if(xee(a,e),o.broken||', replace: 'if(xee(a,e),e.freezeFrame=null,o.broken||' },
  // (the 2.5D view shows both as the 2D view does: it drew an orange cross ahead of whoever waited in Counter, a mirror in Mirror Coat, which
  // hid the guard and told the foe which of the two it was)
  { find: 'var tHe={name:"Counter",', replace: 'var tHe={drawnFlat:!0,name:"Counter",' },
  { find: 'var FEs={name:"Counter",', replace: 'var FEs={drawnFlat:!0,name:"Counter",' },
  { find: 'ave={name:"Mirror Coat",', replace: 'ave={drawnFlat:!0,name:"Mirror Coat",' },
  { find: 'DEs={name:"Mirror Coat",', replace: 'DEs={drawnFlat:!0,name:"Mirror Coat",' },
  // Metal Burst: as it begins; a tick of the wait; it strikes back; nothing struck it
  {
    find: 'e.play(z8(e,"Pose","Charge","Idle")),e.animT=0,a.sfx("blade",.9,e.x,.8)',
    replace: 'pbWsBegins(a,e,()=>l.shield>0||l.charge>0),e.animT=0,a.sfx("blade",.9,e.x,.8)',
  },
  { find: 'for(;x<c+30;x++){let A=y-e.hp;', replace: 'for(;x<c+30;x++){pbWsWaits(e,x);let A=y-e.hp;' },
  {
    find: 'l.ring=0,e.play(z8(e,"Swing","Strike","Attack")),e.animT=L0(e,e.anim,3),e.sx=1.15,e.sy=.88',
    replace: 'l.ring=0,e.freezeFrame=null,e.play(z8(e,"Swing","Strike","Attack")),e.animT=L0(e,e.anim,3),e.sx=1.15,e.sy=.88',
  },
  {
    find: 'f.dead=!0,u.dead=!0,e.sx=e.sy=1,e.play("Idle",{loop:!0}),yield*K(8);return}g.action&&a.abort(g)',
    replace: 'f.dead=!0,u.dead=!0,e.sx=e.sy=1,e.freezeFrame=null,e.play("Idle",{loop:!0}),yield*K(8);return}g.action&&a.abort(g)',
  },
  // its steel (metal-burst.js), in the 2.5D view too: the ball ahead of it for the two swords and their gold hub, lumps for the plates its shields
  // break into and for the blades round it and thrown
  { find: 'var Ure={name:"Metal Burst",', replace: 'var Ure={drawnFlat:!0,name:"Metal Burst",' },
  {
    find: 'A.rotate(L.rot),A.fillStyle=M7[0],A.fillRect(-2.6,-4,5.2,8),A.fillStyle=L.dull?M7[1]:M7[3],A.fillRect(-1.8,-3.2,3.6,6.4),A.restore()',
    replace: 'pbMbSteel(A,2.8,L.rot),A.restore()',
  },
  { find: 'r=()=>a5(O(e),o(),e.radius*.7),i=7,', replace: 'r=()=>a5(O(e),o(),e.radius*1.15),i=7,' },
  {
    find: 'for(let E of[-1,1]){A.save(),A.globalAlpha=Math.min(1,l.cross*1.5),A.translate(H.x,H.y+l.droop*6),A.rotate(R+E*(.75+C)+l.droop*.9*E);let D=(_*.035+(E+1)*.35)%1.6;$d5(A,15,2.4,l.hot,D),A.restore()}if(l.cross>.9&&l.droop<=0){let E=l.charge;A.fillStyle=M7[0],A.beginPath(),A.arc(H.x,H.y,2.4+E,0,Math.PI*2),A.fill(),A.fillStyle=E>0?"#fff4d0":"#c8a040",A.beginPath(),A.arc(H.x,H.y,1.5+E,0,Math.PI*2),A.fill()}}',
    replace: 'pbMbBall(A,H.x,H.y,l.charge,_)}',
  },
  { find: 'A.rotate(C+Math.PI/2),$d5(A,4.5,1.4,l.hot*.6,-1),', replace: 'pbMbSteel(A,2.6,C,l.hot*.4),' },
  {
    find: 'A.rotate(R),A.fillStyle="rgba(40,44,56,0.35)",A.fillRect(-I.len*3,-.6,I.len*2.2,1.2),A.fillStyle="rgba(230,236,250,0.6)",A.fillRect(-I.len*2.4,-.3,I.len*1.6,.6),$d5(A,I.len,1.6,0,(_*.12+I.len)%1.4),',
    replace: 'pbMbThrown(A,I.len*.5,R,Math.hypot(I.x-k.x,I.y-k.y),_),',
  },
];
