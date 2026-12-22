// Edits of engine patch 40-island-moves (what and why: prelude.js). Each find must occur exactly once in the engine as it stands when
// the edit is applied (engine/build.js).
module.exports = [
  // no move is swapped for another's
  { find: 'u.rkIslandSwaps=Dqa(u,ca),Fqa(u)}', replace: 'Fqa(u)}' },
  // ---- the layers moves are drawn through
  {
    find: 'function I1(a,e){let s=Math.ceil(a.W+wQ*2),t=Math.ceil(a.H+wQ*2),n=N3e.get(e);',
    replace: 'function I1(a,e){let pbSeen=pbSeenArea(a),s=Math.ceil(pbSeen.w+wQ*2),t=Math.ceil(pbSeen.h+wQ*2),n=N3e.get(e);',
  },
  {
    find: 'n.g.setTransform(1,0,0,1,wQ,wQ)',
    replace: 'n.pbX=wQ-pbSeen.x,n.pbY=wQ-pbSeen.y,n.g.setTransform(1,0,0,1,n.pbX,n.pbY)',
  },
  {
    // (the engine has four more kinds of layer, for its stories' scenes, without a place of their own)
    find: 'let n=Math.max(0,Math.floor(a.box[0]+wQ)-2),l=Math.max(0,Math.floor(a.box[1]+wQ)-2),o=Math.min(a.w,Math.ceil(a.box[2]+wQ)+2),r=Math.min(a.h,Math.ceil(a.box[3]+wQ)+2)',
    replace:
      'let pbX=a.pbX??wQ,pbY=a.pbY??wQ,n=Math.max(0,Math.floor(a.box[0]+pbX)-2),l=Math.max(0,Math.floor(a.box[1]+pbY)-2),o=Math.min(a.w,Math.ceil(a.box[2]+pbX)+2),r=Math.min(a.h,Math.ceil(a.box[3]+pbY)+2)',
  },
  { find: 'a.drawImage(e.cv,-wQ,-wQ)', replace: 'a.drawImage(e.cv,-(e.pbX??wQ),-(e.pbY??wQ))' },
  // ---- Surf: Milotic's, which Lapras, Pikachu and Gyarados ride in their own ways
  { find: 'p=80,g=Math.hypot(a.W,a.H)*.65,', replace: 'p=80,pbField=pbFieldRound(a,e),g=pbField.half,' },
  { find: '[[0,0],[a.W,0],[0,a.H],[a.W,a.H]].map(([E,D])=>M(E,D))', replace: 'pbField.corners.map(([E,D])=>M(E,D))' },
  {
    find: 'a.camWide={x:a.W/2,y:a.H/2,l:a.W/2-30,t:a.H/2+10,b:a.H/2-20},e.play(e.sp.anims.Sound?',
    replace: 'a.camWide=pbField.wide,e.play(e.sp.anims.Sound?',
  },
  { find: '[[0,0],[a.W,0],[0,a.H],[a.W,a.H]].map(([E,D])=>d(E,D))', replace: 'pbFieldRound(a,e).corners.map(([E,D])=>d(E,D))' },
  { find: '[[0,0],[a.W,0],[0,a.H],[a.W,a.H]].map(([M,k])=>u(M,k))', replace: 'pbFieldRound(a,e).corners.map(([M,k])=>u(M,k))' },
  {
    // Dewgong's
    find: 'i=a.bounds.minY-10,h=a.bounds.maxY+6,f=Y(e.x-r*30,a.bounds.minX-20,a.bounds.maxX+20),u=r>0?a.bounds.maxX+40:a.bounds.minX-40,',
    replace: 'pbB=pbFieldRound(a,e).bounds,i=pbB.minY-10,h=pbB.maxY+6,f=Y(e.x-r*30,pbB.minX-20,pbB.maxX+20),u=r>0?pbB.maxX+40:pbB.minX-40,',
  },
  // ---- Muddy Water: Goodra's
  {
    find: 'y=64,p=Math.hypot(a.W,a.H)*.65,g=e.x,x=e.y,m=(W,N)=>(W-g)*i+(N-x)*h,M=[[0,0],[a.W,0],[0,a.H],[a.W,a.H]].map(',
    replace: 'y=64,pbField=pbFieldRound(a,e),p=pbField.half,g=e.x,x=e.y,m=(W,N)=>(W-g)*i+(N-x)*h,M=pbField.corners.map(',
  },
  { find: 'u:(W/6-.5)*a.W*.9+t.range(-10,10)', replace: 'u:(W/6-.5)*pbField.w*.9+t.range(-10,10)' },
  {
    find: 'a.camWide={x:a.W/2,y:a.H/2,l:a.W/2-30,t:a.H/2+10,b:a.H/2-20,owner:e},e.face(j(e.x,e.y,s.x,s.y)),e.play("Charge",{loop:!0})',
    replace: 'a.camWide={...pbField.wide,owner:e},e.face(j(e.x,e.y,s.x,s.y)),e.play("Charge",{loop:!0})',
  },
  { find: 'let N=(W/23-.5)*a.W*1.1,b=S(N,w.s-6)', replace: 'let N=(W/23-.5)*pbField.w*1.1,b=S(N,w.s-6)' },
  // ---- Rain Dance: Kingdra's. It falls over what is in view, each drop where it would fall if it rained on the whole island.
  { find: 'let A=e.W+80,_=-140,I=e.H+60,R=A- -80,', replace: 'let pbSeen=pbSeenArea(e),A=pbSeen.w+80,_=-140,I=pbSeen.h+60,R=A- -80,' },
  {
    find: 'D=-80+((E1(r,C,6)*R-p*E*.32)%R+R)%R,W=_+(E1(r,C,7)*H+p*E)%H,',
    replace: 'D=pbSeen.x-80+((E1(r,C,6)*R-p*E*.32-pbSeen.x)%R+R)%R,W=pbSeen.y+_+((E1(r,C,7)*H+p*E-pbSeen.y)%H+H)%H,',
  },
  {
    find: 'D=Math.round(E1(r,C,p/9|0)*e.W),W=Math.round(E1(r+1,C,p/9|0)*e.H)',
    replace: 'D=Math.round(pbSeen.x+E1(r,C,p/9|0)*pbSeen.w),W=Math.round(pbSeen.y+E1(r+1,C,p/9|0)*pbSeen.h)',
  },
  { find: 'y.fillRect(-100,-160,e.W+200,e.H+260)', replace: 'y.fillRect(pbSeen.x-100,pbSeen.y-160,pbSeen.w+200,pbSeen.h+260)' },
  // ---- Defog: the mist round Skarmory, and the wind that clears it
  { find: 'l=a.W,o=a.H,r={mist:0,', replace: 'pbField=pbFieldRound(a,e),l=pbField.w,o=pbField.h,r={mist:0,' },
  { find: 'x=p<l/2?-1:1;h.push({x:p,y:g,', replace: 'x=p<l/2?-1:1;h.push({x:pbField.x0+p,y:pbField.y0+g,' },
  {
    find: 'y.rect(-60,-60,l+120,o+120),k>2&&',
    replace: '(({x,y:top,w,h})=>y.rect(x-60,top-60,w+120,h+120))(pbSeenArea(a)),k>2&&',
  },
  { find: '...[[0,0],[l,0],[0,o],[l,o]].map(([z,A])=>', replace: '...pbField.corners.map(([z,A])=>' },
  // ---- what is strewn over the arena: the rubble Wailord's Body Slam shakes down
  {
    find: 'for(let g=0;g<3;g++)n.add({x:t.range(0,a.W),y:t.range(0,a.H),z:t.range(80,160)',
    replace:
      'let pbField=pbFieldRound(a,e);for(let g=0;g<3;g++)n.add({x:t.range(pbField.x0,pbField.x1),y:t.range(pbField.y0,pbField.y1),z:t.range(80,160)',
  },
  // ---- ... and in front of a side's trainer, who is far off on the island: there it is at the foe's feet
  { find: 'o=l?{x:T(a.W/2,l.spawn.x,.7),', replace: 'o=l&&!a.island?{x:T(a.W/2,l.spawn.x,.7),' },
  { find: 'o=l?{x:T(a.W/2,l.spawn.x,.75)', replace: 'o=l&&!a.island?{x:T(a.W/2,l.spawn.x,.75)' },
  { find: 'o=l?wi(a,T(a.W/2,l.spawn.x,.8)', replace: 'o=l&&!a.island?wi(a,T(a.W/2,l.spawn.x,.8)' },
  {
    // and it can be laid anywhere, as in a free-for-all: there are no sides there to go to
    find: 'if(a.royale?.ffa||!a.teams?.length)return!0;',
    replace: 'if(a.royale?.ffa||a.island||!a.teams?.length)return!0;',
  },
];
