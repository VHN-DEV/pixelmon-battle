// Edits of engine patch 39-effect-size (prelude.js). Each find must occur exactly once in the engine as it stands when the edit is
// applied (engine/build.js).
module.exports = [
  // (every species is in the table by now)
  { find: 'pbMarkFixedReach(bT);', replace: 'pbMarkFixedReach(bT),pbMarkOwnSizeMoves(ca);' },
  // a fighter starts a move, and goes on with it
  { find: 'a.action=pbAimedAt(e,a.opp).run(s,a,a.opp)', replace: 'a.action=pbRunMove(s,a,e)' },
  // (for the page, where it has a fighter use a move out of turn, and for the 3D effects of the moves: src/view3d/moves/space.js)
  {
    find: '{let a=di.prototype.threat;di.prototype.threat=function(',
    replace:
      'di.prototype.pbRunMove=function(f,move){return pbRunMove(this,f,move)};di.prototype.pbInSpace=function(k,run){return pbInSpace(this,k,run)};{let a=di.prototype.threat;di.prototype.threat=function(',
  },
  { find: 'let s=this.action.next();e.actor=pbFlameNow=null', replace: 'let s=pbActInSpace(this);e.actor=pbFlameNow=null' },
  { find: 'this.z+=this.vz*e,this.vz-=.3*e', replace: 'this.z+=this.vz*e,this.vz-=pbGravityOf(this)*e' },
  { find: 'rgb:e,life:s,t:0,...t})}update(){', replace: 'rgb:e,life:s,t:0,...t}),pbTrailInArena(this)}update(){' },
  // the damage number is put beside who is hit after the hit is over: a text is the arena's
  { find: '(g.x=c,g.y=d,g.total=f,', replace: '(g.x=c*pbSpace,g.y=d*pbSpace,g.total=f,' },
  // a status it gives is the target's, at its own size
  { find: 'function bs(a,e,s,t={}){if(', replace: 'function bs(a,e,s,t={}){if(pbSpace!==1)return pbInSpace(a,1,()=>bs(a,e,s,t));if(' },
];
