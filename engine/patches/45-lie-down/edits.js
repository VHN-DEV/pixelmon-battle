// Edits of engine patch 45-lie-down (what and why: prelude.js). Each find must occur exactly once (engine/build.js).
module.exports = [
  // Fainted while the battle goes on. It springs back from its landing (the engine squashes one that hits the ground), as the others do
  {
    find: 'this.faintT=(this.faintT||0)+1,this.animT++,this.sp.anims.Faint||(this.sy=Math.max(.55,1-this.faintT*.02)),',
    // ... and the white flash of the last blow goes out: the engine left it lying there white
    replace: 'this.animT++,this.flashT=Math.max(0,this.flashT-1),this.sx=T(this.sx,1,.12),this.sy=T(this.sy,1,.12),pbLieDown(this),',
  },
  // ... and once it is over: the last one, and any that fainted just before it
  {
    find: '!s.sp.anims.Faint&&!s.customFall12&&(s.sy=Math.max(.55,1-e*.02),s.tilt=Math.min(1.2,e*.05)*(s.ang>Math.PI/2||s.ang<-Math.PI/2?-1:1)),',
    replace: 's.customFall12||this.fighters.forEach(f=>f?.fainted&&pbLieDown(f)),',
  },
  // ... and its winner, when the recoil of its own last move brings it down too
  { find: 't.sp.anims.Faint||(t.sy=Math.max(.55,1-l*.02),t.tilt=Math.min(1.2,l*.05)),', replace: 'pbLieDown(t),' },
];
