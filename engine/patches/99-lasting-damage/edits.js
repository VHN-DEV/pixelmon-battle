// Edits of engine patch 99-lasting-damage (what and why: prelude.js). Each find must occur exactly once (engine/build.js).

/** What an arena did after each new mark: it laid its clean floor, half seen through, over the old ones. ctx: its floor's canvas. */
const mends = (ctx) =>
  'let l=this.marks.filter(o=>o.heal<3);if(l.length>20)for(let o of l.slice(0,l.length-20)){o.heal++;' +
  `let r=this.${ctx};r.save(),r.globalAlpha=.45,r.drawImage(this.clean,o.X0,o.Y0,o.w,o.h,o.X0,o.Y0,o.w,o.h),r.restore()}`;

module.exports = [
  // the marks all arenas share
  {
    find:
      'px(e,s,t,n){if(e=Math.round(e),s=Math.round(s),e<0||s<0||e>=this.W||s>=this.H||n<=0)return;let l=this.img.data,o=(s*this.W+e)*4,' +
      'r=l[o+3]/255,i=n+r*(1-n);for(let h=0;h<3;h++)l[o+h]=(t[h]*n+l[o+h]*r*(1-n))/i;l[o+3]=i*255,this.dirty=!0}',
    replace:
      'px(e,s,t,n,l=pbMarkLasts(t)){if(e=Math.round(e),s=Math.round(s),e<0||s<0||e>=this.W||s>=this.H||n<=0)return;' +
      'pbLayMark(this,(s*this.W+e)*4,t,n,l)}',
  },
  {
    find: 'flush(){this.dirty&&(this.g.putImageData(this.img,0,0),this.dirty=!1)}',
    replace: 'flush(){this.dirty&&(pbPaintMarks(this),this.dirty=!1)}',
  },
  {
    find:
      'fade(e){let s=this.img.data;if(this.fadeOut){e=this.fadeOut;for(let t=3;t<s.length;t+=4)s[t]&&(s[t]=Math.max(0,Math.floor(s[t]*e)-1))}' +
      'else for(let t=3;t<s.length;t+=4)s[t]&&(s[t]=s[t]*e);this.dirty=!0}',
    replace: 'fade(e){pbFadeMarks(this,this.fadeOut||e)}',
  },
  // where a move broke the ground without a mark
  { find: 'this.tick%30===0&&this.decals.fade(.975)', replace: 'pbMarkImpact(this),this.tick%30===0&&this.decals.fade(.975)' },
  {
    find: 'h.push({x:g.x,y:g.y,h:t.range(16,26)*x',
    replace: 'pbBreakGround(a,g.x,g.y,3+h.length%4),h.push({x:g.x,y:g.y,h:t.range(16,26)*x',
  },
  {
    find: 'i.push({x:y.x,y:y.y,h:t.range(16,26)*p',
    replace: 'pbBreakGround(a,y.x,y.y,3+i.length%4),i.push({x:y.x,y:y.y,h:t.range(16,26)*p',
  },
  // arenas that stamp marks of their own
  {
    find: `return s}scar(e,s,t,n){this.stamp(e,s,this.kindOf(t),n,1);${mends('g')}`,
    replace: 'return s}scar(e,s,t,n){this.stamp(e,s,this.kindOf(t),n,1);',
  },
  { find: `this.kindOf(t,n),n,1);${mends('g')}`, replace: 'this.kindOf(t,n),n,1);' },
  { find: `this.kindOf(t),n);${mends('g')}`, replace: 'this.kindOf(t),n);' },
  { find: `this.scars++;${mends('dctx')}`, replace: 'this.scars++;' },
  // the crystal cave, in its four drawings: ticks until a mark began to fade
  { find: 'lS1=240,', replace: 'lS1=1/0,' },
  { find: 'this.scars=(this.scars||[]).filter(k=>o-k.f<lS1+kh5)', replace: 'this.scars=pbLayTogether(this.scars||[])' },
  { find: 'T5e=240,', replace: 'T5e=1/0,' },
  { find: 'F5e=240,', replace: 'F5e=1/0,' },
  { find: '_=240,I=300,R=GBa(', replace: '_=1/0,I=300,R=GBa(' },
  // the snow field: ticks until new snow began to cover a mark; it kept thirty at a time
  { find: 'Gle=1500,', replace: 'Gle=1/0,' },
  { find: 'this.scarOk(h,f)&&y.length<30&&', replace: 'this.scarOk(h,f)&&y.length<60&&' },
];
