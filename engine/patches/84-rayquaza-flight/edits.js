// Edits of engine patch 84-rayquaza-flight (what and why: flight.js). Each find must occur exactly once (engine/build.js).
module.exports = [
  { find: 'if(this.appearT>0&&this.appearT--,', replace: 'if(pbRqStep(this),this.appearT>0&&this.appearT--,' },
  // what moves lay over a Pokémon (glows, outlines, tints) copies its frame through this
  { find: 'io=a=>({a:a.anim_(a.anim),i:a.frameIndex(),r:a.dir,', replace: 'io=a=>({...a.pbRq&&pbRqShown(a)||{a:a.anim_(a.anim),i:a.frameIndex()},r:a.dir,' },
  // the black and white picture of a heavy blow
  { find: 'let h=i.anim_(i.anim);rv1(e,this.scratch,h,i.frameIndex(),i.dir,', replace: 'let h=io(i);rv1(e,this.scratch,h.a,h.i,i.dir,' },
  { find: 'pt(e){let s=this.anim_(this.anim),', replace: 'pt(e){let live=pbRqMark(this,e);if(live)return live;let s=this.anim_(this.anim),' },
  { find: 'afterimage(e,s,t={}){let n=this.anim_(this.anim),l=this.spec.drawAs?.(this,n)||null,o=l?l.a:n;', replace: 'afterimage(e,s,t={}){let n=this.anim_(this.anim),l=this.spec.drawAs?.(this,n)||null,o=l?pbRqStill(l.a):n;' },
];
