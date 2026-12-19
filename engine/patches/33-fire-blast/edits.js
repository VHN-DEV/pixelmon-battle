// Edits of engine patch 33-fire-blast (prelude.js says what it draws): in Moltres's Fire Blast, the one most Pokémon borrow, the
// drawing and the gathering pose change; its power, timing, flight, hit and burn are the engine's. Each find must occur exactly
// once in the engine as patches 01-32 leave it (engine/build.js).
module.exports = [
  {
    // The ball gathers in front of the mouth, not over the head.
    find: 'let r=()=>{let M=Vd1(e);return{x:M.x+Math.cos(e.ang)*14,y:M.y-10}},i=x0(a,e,(M,k)=>{if(QD(M,e,o.hot*(.9+.1*Math.sin(k*.8)),[255,236,150],"flame",.55)',
    // Only Moltres is fire itself: the engine's white-hot tint of every orange pixel bleached a borrower's whole body.
    replace:
      'let pbWings=pbIsSpecies(e,146),r=()=>pbFireBlastSpot(e,o.orb,!pbWings),i=x0(a,e,(M,k)=>{if(!pbWings)return;if(QD(M,e,o.hot*(.9+.1*Math.sin(k*.8)),[255,236,150],"flame",.55)',
  },
  {
    // The engine's ribbons, beads and spiked star after this return are no longer drawn.
    find: 'draw:(M,k)=>{if(o.pour>.02&&o.orb>.02&&!o.ball)for(let[v,w]of db1(e).entries())',
    replace: 'draw:(M,k)=>{return pbDrawFireBlast(M,k,o,e.ang,B);if(o.pour>.02&&o.orb>.02&&!o.ball)for(let[v,w]of db1(e).entries())',
  },
  {
    // Moltres beats its wings as it gathers; any other draws a deep breath.
    find: 'e.play("Swing"),e.freezeFrame=1,a.sfx("lt36mc_fb_charge",1.1,e.x)',
    replace: 'pbWings?(e.play("Swing"),e.freezeFrame=1):e.play(pbLmPose(e,"Charge"),{loop:!0,speed:.7}),a.sfx("lt36mc_fb_charge",1.1,e.x)',
  },
  {
    find: 'let k=Math.floor(M/6)%2;e.freezeFrame=M>40?2:k?3:1,o.fan=k,',
    replace: 'let k=pbWings?Math.floor(M/6)%2:0;pbWings&&(e.freezeFrame=M>40?2:k?3:1),o.fan=k,',
  },
  {
    find: 'M%6===0&&(a.sfx("wing_flap",.5+.4*o.orb,e.x,.75),e0(a,Math.PI/2,1+2*o.orb));for(let w of db1(e))if(t.chance(.7)){let S=j(w.x,w.y,o.ox,o.oy),P=t.range(2,3.5);',
    replace:
      'pbWings&&M%6===0&&(a.sfx("wing_flap",.5+.4*o.orb,e.x,.75),e0(a,Math.PI/2,1+2*o.orb));pbLmInflow(a,v,PB_FIRE_EMBERS,{near:18,far:40});for(let w of pbWings?db1(e):[])if(t.chance(.7)){let S=j(w.x,w.y,o.ox,o.oy),P=t.range(2,3.5);',
  },
  {
    // It leaves level with the mouth, the head now stretched at the target.
    find: 'e.animT=L0(e,e.anim,6),o.pour=0,e.sx=1.16,e.sy=.88;let c=O(s),d=j(o.ox,o.oy,c.x+s.mvx*10,c.y+s.mvy*10);e.kvx-=Math.cos(d)*1.6,e.kvy-=Math.sin(d)*1.6,a.sfx("lt36mc_fb_throw"',
    replace:
      'e.animT=L0(e,e.anim,6),{x:o.ox,y:o.oy}=pbFireBlastSpot(e,1,!1),o.pour=0,e.sx=1.16,e.sy=.88;let c=O(s),d=j(o.ox,o.oy,c.x+s.mvx*10,c.y+s.mvy*10);e.kvx-=Math.cos(d)*1.6,e.kvy-=Math.sin(d)*1.6,a.sfx("lt36mc_fb_throw"',
  },
  {
    // Its trail is fire, without the grey discs of smoke.
    find: 'o.tr.length>16&&o.tr.shift(),M%3===0&&n.add({x:y.x,y:y.y,vx:-y.vx*.15,vy:-.3,life:t.int(26,40),size:3,size1:9,stops:DS,shape:"pxpuff",add:!1});',
    replace: 'o.tr.length>16&&o.tr.shift();',
  },
  {
    // In place of the spiked star on five tubes, two thick rings on the ground, and rocks, dirt and grey discs of smoke flying before
    // the fire: 大, over the target where the blast struck it.
    find: 'DWs(a,p.x,g,d),_s(a,p.x,g,150,Wi,26,7),_s(a,p.x,g,100,Qd1,20,4),w0(a,p.x,g,14,{s:1.2,up:2.2,life:160}),B4(a,p.x,g,10,40,2,2.6),Ln(a,p.x,g,6,4,1.3,DS),',
    replace: 'pbFireBlastBurst(a,p.direct?O(s):p,g,B),',
  },
];
