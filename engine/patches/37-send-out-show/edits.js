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
  // ---- the send-out (__) ----
  // the field first says where this Pokémon comes out (src/offline/js/pool.js)
  { find: 'function*__(a,e,s,t=!1,n={}){s.spec.giant&&(', replace: 'function*__(a,e,s,t=!1,n={}){a.pbBeforeSendOut?.(e,s),s.spec.giant&&(' },
  // the ball flies all the way out to the spot
  {
    find: 'h.x=T(f.x,i.x,y),h.y=T(f.y,i.y,y),h.z=14+Math.sin(y*Math.PI)*46-y*14',
    replace: 'pbSendOutRed(a,s)?pbSendOutBallPath(h,f,i,y,s):(h.x=T(f.x,i.x,y),h.y=T(f.y,i.y,y),h.z=14+Math.sin(y*Math.PI)*46-y*14)',
  },
  // and opens there, staying until it is back in the trainer's hand
  { find: 'l.anim="idle",h.open=!0,h.z=6,', replace: 'l.anim="idle",h.open=!0,h.z=pbSendOutRed(a,s)?h.z:6,' },
  { find: 'c=a.visual({layer:"top",life:u+(n.fast?7:12),', replace: 'c=a.visual({layer:"top",life:u+(pbSendOutRed(a,s)?999:n.fast?7:12),' },
  // no white burst over the close-up: the light where it opens is the beam's red, and soft
  {
    find: 'a.sfx("land",.5,i.x,1.4),et(a,"spark",i.x,i.y-10,1.4),',
    replace: 'a.sfx("land",.5,i.x,1.4),pbSendOutRed(a,s)||et(a,"spark",i.x,i.y-10,1.4),',
  },
  {
    find: 'a.addLight(i.x,i.y-12,40,[255,255,255],.9,10),s.spec.giant',
    replace:
      'pbSendOutRed(a,s)?a.addLight(i.x,i.y-12,40,PB_SEND_OUT_RED,.35,PB_SEND_OUT.appear):a.addLight(i.x,i.y-12,40,[255,255,255],.9,10),s.spec.giant',
  },
  // the red beam and the red shape, in place of the white pop; or its own way out (mon.pbEntry): until it is out, here, and the rest below
  {
    find: 'yield*p6s(a,e,s,i);return}s.x=i.x,s.y=i.y,s.z=0,s.vz=0,s.kvx=s.kvy=0,s.mvx=s.mvy=0,s.hidden=!1,s.appearT=16,',
    replace:
      'yield*p6s(a,e,s,i);return}let pbEntry=s.pbEntry?pbSendOutEntry(e,s,h,c):null;if(pbEntry)for(;pbEntry.next().value!=="out";)yield;s.x=i.x,s.y=i.y,s.z=0,s.vz=0,s.kvx=s.kvy=0,s.mvx=s.mvy=0,s.hidden=!1,s.appearT=pbEntry?0:pbSendOutOn(a)?pbSendOutAppear(a,s,h):16,',
  },
  // then the ball goes back to the trainer's hand
  {
    find: 'yield*D00(n.fast?5:8),c.dead=!0,ed5(a,e,s)',
    replace: 'yield*(pbEntry??(pbSendOutOn(a)?pbSendOutBallBack(e,h):D00(n.fast?5:8))),c.dead=!0,ed5(a,e,s)',
  },
  // ---- the fighter: its red shape ----
  {
    find: 'this.appearT>0?(n=[255,255,255],l=this.appearT/16,o=1-this.appearT/16*.8):',
    replace: 'this.pbAppearLook?([n,l,o]=this.pbAppearLook):this.appearT>0?(n=[255,255,255],l=this.appearT/16,o=1-this.appearT/16*.8):',
  },
  {
    find: 'if(this.appearT>0&&this.appearT--,this.fainted&&!e.over)',
    replace:
      'if(this.appearT>0&&this.appearT--,this.pbAppearT>0&&(this.pbAppearT--,this.pbAppearLook=this.pbAppearT>0?pbSendOutLook(this):null),this.fainted&&!e.over)',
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
