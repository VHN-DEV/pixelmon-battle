// Edits of engine patch 29-stand-in-poses (what and why: prelude.js). Each find must occur exactly once (engine/build.js).

// The engine's helpers that hold a pose on some of its frames: (fighter, pose, from, to = from). One per batch of moves, all alike.
const HOLD_HELPERS = ['qe', 'Lu', 'G5', 'em', 'Ou', 'c0', 'JL', 'ov', 'K0', 'Mt', 'lu', 'ol', 'nc', 'Hh', 'yb', 'Sa0', 'a4', 'q30'];

module.exports = [
  ...HOLD_HELPERS.map((name) => ({
    find: `function ${name}(a,e,s,t=s){let n=a.sp.anims[e]?e:"Idle"`,
    replace: `function ${name}(a,e,s,t=s){[e,s,t]=pbHeldPoseFor(a,e,s,t);let n=a.sp.anims[e]?e:"Idle"`,
  })),
  // ... and the one that freezes it on a frame
  { find: 'function Q3(a,e,s){let t=', replace: 'function Q3(a,e,s){e=pbPoseFor(a,e);let t=' },
  // The fighter's own: play a pose, keep playing it, look up its timings
  { find: 'play(e,s={}){this.anim=this.sp.anims[e]', replace: 'play(e,s={}){[e,s]=pbPlayedPose(this,e,s);this.anim=this.sp.anims[e]' },
  { find: 'ensure(e,s){this.anim!==e||', replace: 'ensure(e,s){this.anim!==pbPoseFor(this,e)||' },
  { find: 'anim_(e){return this.sp.anims[e]||', replace: 'anim_(e){return this.sp.anims[pbPoseFor(this,e)]||' },
  // Pelipper's Hydro Pump and Spit Up wind up on frames late in its SpAttack, which a stand-in would take for the shot itself
  {
    find: 'r.scoop=0,qe(e,"SpAttack",9,11)',
    replace: 'r.scoop=0,qe(e,"SpAttack",e.sp.anims.SpAttack?9:0,11)',
  },
  {
    find: 'r.puddle=0,qe(e,"SpAttack",9,11)',
    replace: 'r.puddle=0,qe(e,"SpAttack",e.sp.anims.SpAttack?9:0,11)',
  },
];
