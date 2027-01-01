// Edits of engine patch 37-send-out-show (prelude.js says why). Each find must occur exactly once in the engine as patches 01-36
// leave it (engine/build.js).
module.exports = [
  // ---- the show's turns ----
  // the engine sends both leads out at tick 50: the show begins then
  {
    find: 'this.tick===50))for(let s of this.teams)s.ctl=__(this,s,s.mons[0],!0);',
    replace: 'this.tick===50)){for(let s of this.teams)s.ctl=__(this,s,s.mons[0],!0);pbSendOutBegin(this)}',
  },
  // a team's send-out waits for its side's turn; the show moves on after them
  {
    find: 'function Jxe(a){for(let e of a.teams)e.ctl&&e.ctl.next().done&&(e.ctl=null),e.tr.t++;',
    replace: 'function Jxe(a){for(let e of a.teams)pbSendOutHeld(a,e)||e.ctl&&e.ctl.next().done&&(e.ctl=null),e.tr.t++;pbSendOutStep(a);',
  },
  // ---- each Pokémon's ball, as the page names it: team.balls, beside team.nicks (singles; battles of places) ----
  { find: 'k.rkNick=s[m].nicks?.[v]||null,', replace: 'k.rkNick=s[m].nicks?.[v]||null,k.pbBall=s[m].balls?.[v],' },
  { find: 'g.rkNick=d.nicks?.[p]||null,', replace: 'g.rkNick=d.nicks?.[p]||null,g.pbBall=d.balls?.[p],' },
  // ---- the send-out (__) ----
  // the field first says where this Pokémon comes out (src/offline/js/pool.js)
  {
    find: 'function*__(a,e,s,t=!1,n={}){s.spec.giant&&(',
    replace: 'function*__(a,e,s,t=!1,n={}){a.pbBeforeSendOut?.(e,s),s.spec.giant&&(',
  },
  // the ball flies out to where it opens, and is drawn as one that can (poke-ball.js)
  {
    find: 'h.x=T(f.x,i.x,y),h.y=T(f.y,i.y,y),h.z=14+Math.sin(y*Math.PI)*46-y*14,h.rot+=.5,',
    replace: 'pbSendOutBallPath(h,f,i,y,s),',
  },
  {
    find: 'c=a.visual({layer:"top",life:u+(n.fast?7:12),draw:d=>f6s(d,h.x,h.y-h.z,h.rot,h.open,e.rkBall)});',
    replace: 'c=a.visual({layer:"top",owner:"arena",draw:d=>pbDrawPokeBall(d,h,pbBallKindOf(e,s))});',
  },
  // it opens there, and from then on goes its own way, back to the trainer's hand; in place of the engine's white burst, ring and stars
  // the only light is the ball's own (pbSendOutAppear)
  {
    find: 'l.anim="idle",h.open=!0,h.z=6,a.sfx("twinkle",.6,i.x,.9),a.sfx("land",.5,i.x,1.4),et(a,"spark",i.x,i.y-10,1.4),a.fx.add({x:i.x,y:i.y,life:20,size:4,size1:34,stops:v0.white,shape:"ring",layer:"ground",width:2.5});for(let d=0;d<12;d++){let y=o.range(0,Math.PI*2),p=o.range(.8,2.4);a.fx.add({x:i.x,y:i.y-12,vx:Math.cos(y)*p,vy:Math.sin(y)*p,drag:.06,life:o.int(14,24),size:o.range(1.5,3),size1:0,stops:v0.spark,shape:"star",rot:y,glow:1.5})}if(a.addLight(i.x,i.y-12,40,[255,255,255],.9,10),s.spec.giant)',
    replace: 'l.anim="idle",pbSendOutBallOpens(e,h,c),a.sfx("twinkle",.6,i.x,.9),a.sfx("land",.5,i.x,1.4);if(s.spec.giant)',
  },
  // the beam and the shape of light, in place of the white pop; or its own way out (mon.pbEntry): until it is out, here, and the rest below
  {
    find: 'yield*p6s(a,e,s,i);return}s.x=i.x,s.y=i.y,s.z=0,s.vz=0,s.kvx=s.kvy=0,s.mvx=s.mvy=0,s.hidden=!1,s.appearT=16,',
    replace:
      'yield*p6s(a,e,s,i);return}let pbEntry=s.pbEntry?pbSendOutEntry(s,h,c):null;if(pbEntry)for(;pbEntry.next().value!=="out";)yield;s.x=i.x,s.y=i.y,s.z=0,s.vz=0,s.kvx=s.kvy=0,s.mvx=s.mvy=0,s.hidden=!1,s.appearT=pbEntry?0:16,pbEntry||(pbTakesWing(s),pbSendOutAppear(a,s,h)),',
  },
  // the show waits until the ball is back in the trainer's hand; a battle goes on after the engine's own ticks
  {
    find: 'yield*D00(n.fast?5:8),c.dead=!0,ed5(a,e,s)',
    replace: 'yield*(pbEntry??D00(pbSendOutOn(a)?PB_SEND_OUT.opens+PB_SEND_OUT.appear:n.fast?5:8)),ed5(a,e,s)',
  },
  // ---- the fighter: its shape of light, unless it is called back meanwhile (patch 08) ----
  {
    find: 'this.appearT>0?(n=[255,255,255],l=this.appearT/16,o=1-this.appearT/16*.8):',
    replace:
      'this.pbAppearLook&&!(this.recallT>0)?([n,l,o]=this.pbAppearLook):this.appearT>0?(n=[255,255,255],l=this.appearT/16,o=1-this.appearT/16*.8):',
  },
  // (no afterimages of it meanwhile: they have its full size, so one that moves at once was seen before it had come out)
  { find: '(f.alpha0??.5)*(f.hold', replace: '(this.pbAppearLook?0:f.alpha0??.5)*(f.hold' },
  {
    find: 'if(this.appearT>0&&this.appearT--,this.fainted&&!e.over)',
    replace: 'if(this.appearT>0&&this.appearT--,pbSendOutLookStep(this),this.fainted&&!e.over)',
  },
  // (the same while a knock-out holds the others still)
  {
    find: 'return a.call(this);this.appearT>0&&this.appearT--,this.flashT=',
    replace: 'return a.call(this);this.appearT>0&&this.appearT--,pbSendOutLookStep(this),this.flashT=',
  },
  // its shadow grows with it, and goes with it when it is called back
  {
    find: 'let s=(6+3*this.sp.shadowSize)*this.scale,t=pbShadowShare(this);',
    replace: 'let s=(6+3*this.sp.shadowSize)*this.scale*(this.recallT>0?this.recallT/22:this.pbAppearLook?.[2]??1),t=pbShadowShare(this);',
  },
  // ---- the camera and the overlay ----
  {
    find: 'updateCamera(){if(this.lumiconf||this.pbSmartCam){',
    replace: 'updateCamera(){if(pbSendOutCamera(this,ge()))return;if(this.lumiconf||this.pbSmartCam){',
  },
  {
    find: 'pbDrawVersus(a,e,F0,r),pbDrawCutIns(a,e,F0,r)}',
    replace: 'pbDrawVersus(a,e,F0,r),pbDrawCutIns(a,e,F0,r),pbDrawSendOutShow(a,e,F0,r)}',
  },
];
