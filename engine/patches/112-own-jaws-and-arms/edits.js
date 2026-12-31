// Edits of engine patch 112-own-jaws-and-arms (prelude.js). Each find must occur exactly once in the engine as it stands when the edit is
// applied (engine/build.js).
module.exports = [
  // ---- Crunch: Yve, Brute Bonnet's, which most borrow ----
  {
    find: '*run(a,e,s){let t=wx(a),n=a.fx,l=VC1(e),o={k:0,a:0,open:0,jx:0,jy:0,ja:0,jL:0,shut:.2,phase:"wind"},r=x0(a,e,(g,x)=>Uve(g,e,o.k,x),',
    replace:
      '*run(a,e,s){let t=wx(a),n=pbOjParticles(a.fx,e,cG),l=VC1(e),o={k:0,a:0,open:0,jx:0,jy:0,ja:0,jL:0,shut:.2,phase:"wind"},r=x0(a,e,(g,x)=>pbOjIsCap(e)?Uve(g,e,o.k,x):pbOjFangs(g,e,o.k,x,B),',
  },
  {
    find: 'if(o.a<=.02)return;B(g,o.jx+Math.cos(o.ja)*o.jL*.5,o.jy,o.jL*1.6,[190,90,120],.38*o.a),Hve(',
    replace:
      'if(o.a<=.02)return;if(!pbOjIsCap(e)){pbOjJaws(g,o,x,B);return}B(g,o.jx+Math.cos(o.ja)*o.jL*.5,o.jy,o.jL*1.6,[190,90,120],.38*o.a),Hve(',
  },
  // the shadow in them, the shape it leaves behind as it rushes in, the ring of the blow
  {
    find: 'm.addColorStop(.65,"rgba(44,8,14,0.5)"),m.addColorStop(1,"rgba(70,16,22,0)")',
    replace:
      'm.addColorStop(.65,pbOjIsCap(e)?"rgba(44,8,14,0.5)":"rgba(26,8,44,0.5)"),m.addColorStop(1,pbOjIsCap(e)?"rgba(70,16,22,0)":"rgba(44,16,70,0)")',
  },
  {
    find: 'e.afterimage([150,50,70],10,{tintA:.55,alpha0:.4}),g%2===0&&(n.add({x:e.x,y:e.y+2*l,',
    replace: 'e.afterimage(pbOjIsCap(e)?[150,50,70]:[96,48,160],10,{tintA:.55,alpha0:.4}),g%2===0&&(n.add({x:e.x,y:e.y+2*l,',
  },
  {
    find: 'e$(a,s.x,s.y+1,1*l,{ang:e.ang,ringCol:"#e07a6a",P:WM,sfx:!1}),$F(a,g.x,g.y,16,v60,1.2*l,e.ang+Math.PI,1.3)',
    replace:
      'e$(a,s.x,s.y+1,1*l,{ang:e.ang,ringCol:pbOjIsCap(e)?"#e07a6a":"#c88cff",P:WM,sfx:!1}),$F(a,g.x,g.y,16,v60,1.2*l,e.ang+Math.PI,1.3)',
  },
  {
    find: 'stops:cG,shape:"soft",add:!1})}),a.loopStop("bbcrunch"+e.side)',
    replace: 'stops:pbOjIsCap(e)?cG:PB_OJ_WISPS,shape:"soft",add:!1})}),a.loopStop("bbcrunch"+e.side)',
  },
  {
    find: 'a.sfx("og11_rock_smash",.3,g.x,.65),a.flash([70,16,24],.3,6)',
    replace: 'a.sfx("og11_rock_smash",.3,g.x,.65),a.flash(pbOjIsCap(e)?[70,16,24]:[44,16,70],.3,6)',
  },
  // ---- Hammer Arm: rie, Darmanitan's; its light is blue as that of its Zen Mode for everybody else ----
  {
    find: 'l=!!e.zenOn,o=l?yQ:O5s,r=l?[150,200,255]:[255,160,70],i={k:0,theta:Math.PI/2,L:8,',
    replace: 'l=!!e.zenOn||!pbOjIsArm(e),o=l?yQ:O5s,r=l?[150,200,255]:[255,160,70],i={k:0,theta:Math.PI/2,L:8,',
  },
  // where its fist is: the shoulder tells whose it is, and _k0 answers
  {
    find: 'return{x:M.x-Math.sin(i.dir)*k,y:M.y-e.bodyH*.2+Math.cos(i.dir)*k*.5}},f=a.visual({layer:"top",draw:(M,k)=>{if(i.smear.length>1)',
    replace:
      'return{x:M.x-Math.sin(i.dir)*k,y:M.y-e.bodyH*.2+Math.cos(i.dir)*k*.5,pbUser:pbOjIsArm(e)?null:e,pbArm:i}},f=a.visual({layer:"top",draw:(M,k)=>{if(i.smear.length>1)',
  },
  {
    find: 'u=a.x+n*i+o*f,c=a.y+(l*i+r*f)*.85;return{x:u,y:c-h,gx:u,gy:c+14}}',
    replace: 'u=a.x+n*i+o*f,c=a.y+(l*i+r*f)*.85,pbAt={x:u,y:c-h,gx:u,gy:c+14};return a.pbUser?pbOjFistAt(a,pbAt,t):pbAt}',
  },
  {
    find: 'i.k>0&&V5s(M,h(),i.dir,i.L,i.theta,i.k,k,l,i.sq,i.jit)}});e.play("Charge",{loop:!0}),a.sfx(l?"psy_loop":"fire_charge",.8,e.x,.7)',
    replace:
      'i.k>0&&(pbOjIsArm(e)?V5s(M,h(),i.dir,i.L,i.theta,i.k,k,l,i.sq,i.jit):pbOjArm(M,e,_k0(h(),i.dir,i.L,i.theta),i,k,B))}});e.play("Charge",{loop:!0}),a.sfx(pbOjIsArm(e)?l?"psy_loop":"fire_charge":"beam_charge",.8,e.x,.7)',
  },
  {
    find: 'M%6===0&&a.sfx("flame_start",.3,e.x,1.1-M*.01),e.sx=T(e.sx,.92,.15)',
    replace: 'M%6===0&&pbOjIsArm(e)&&a.sfx("flame_start",.3,e.x,1.1-M*.01),e.sx=T(e.sx,.92,.15)',
  },
  // ---- Water Gun: gSe, Buizel's, which most borrow: the float round its neck swells ----
  { find: 'if(Bxs(x,e,l.sac),l.ball>.03)', replace: 'if(pbOjIsFloat(e)&&Bxs(x,e,l.sac),l.ball>.03)' },
];
