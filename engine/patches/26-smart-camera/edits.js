// Edits of engine patch 26-smart-camera (prelude.js): cam12, the Lumiose Conference's camera, for every battle with pbSmartCam set.
// Each find must occur exactly once (engine/build.js).
module.exports = [
  {
    // (vzf, vdx, vdy: Cerulean Cave's own way back for a Gyarados, left over when the page turns this on mid-battle)
    find: 'updateCamera(){if(this.lumiconf){this.cam12();return}',
    replace: 'updateCamera(){if(this.lumiconf||this.pbSmartCam){this.pbSmartCam&&(this.cam.vzf=1,this.cam.vdx=this.cam.vdy=0),this.cam12();return}',
  },
  {
    find: 't=VMt[F0.landscape?"l":"v"],n=this.camLive(),',
    replace: 't=this.pbSmartCam?pbCameraSettings(F0,this):VMt[F0.landscape?"l":"v"],n=this.camLive(),',
  },
  {
    find: 'let f=t.zMax,u=null,c=h.slice();',
    replace: 'let f=t.zMax,u=null,c=this.pbSmartCam?h.concat(pbCameraExtras(this)):h.slice();',
  },
  {
    find: 'z=Math.min(f,P(x,t.pad));this.cam12On||',
    replace: 'z=Math.min(f,t.nearest??1/0,P(x,t.pad));this.cam12On||',
  },
  {
    // (pbCameraExtras instead: the place a Pokémon comes out at would have to be in the frame at once)
    find: 'if(this.teams&&!this.over)for(let E of this.teams){let D=this.fighters[E.side];E.ctl&&!o(D)',
    replace: 'if(this.teams&&!this.over&&!this.pbSmartCam)for(let E of this.teams){let D=this.fighters[E.side];E.ctl&&!o(D)',
  },
  {
    find: '(c.push(this.lumiconf.stadiumBox()),f=9,g=.022)',
    replace: '(c.push((this.lumiconf||pbArenaFrame(this)).stadiumBox()),f=9,g=.022)',
  },
  {
    find: 'let E=this.lumiconf.G;c.push(',
    replace: 'let E=(this.lumiconf||pbArenaFrame(this)).G;c.push(',
  },
  {
    find: '}:this.lumiconf.stadiumBox()),f=9}',
    replace: '}:(this.lumiconf||pbArenaFrame(this)).stadiumBox()),f=9}',
  },
  {
    // Where it heads to, before the dead zone and the smoothing; keeping everybody in the frame comes after, so a Pokémon is never cut off.
    find: 'H=I-(S-s.cy)/A;if(this.camSnap)e.x=R,e.y=H;',
    replace: 'H=I-(S-s.cy)/A;if(this.pbSmartCam&&m&&([R,H]=pbCameraKeepIn(this,s,A,R,H)),this.camSnap)e.x=R,e.y=H;',
  },
  {
    find: 'e.imageSmoothingEnabled=!1,e.drawImage(this.ground,-t1,-t1),this.decals.flush()',
    replace: 'e.imageSmoothingEnabled=!1,pbPaintPast(e,this.ground,t1,s,t),e.drawImage(this.ground,-t1,-t1),this.decals.flush()',
  },
  // A shot a move widens (battle.camWide) narrows again when the move is broken off or cut short. Some moves (Draco Meteor, Thunder, Water
  // Spout) do not say whose it is, and it stayed to the end of the battle.
  {
    find: '||this.camWide.owner===e)&&(this.camWide=null)',
    replace: '||(this.camWide.owner||e)===e)&&(this.camWide=null)',
  },
  {
    // (a move that went on without its user, its shot already on the way)
    find: 'u){AHt(n.of,n.act);for(let y of n.vis)',
    replace: 'u){l.action||(a.camWide?.owner||l)!==l||(a.camWide=null);AHt(n.of,n.act);for(let y of n.vis)',
  },
];
