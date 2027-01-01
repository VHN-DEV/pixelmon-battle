// Engine patch 129-sharp-views: the view draws the whole layout at whatever size its canvas has now (prelude.js tells why), and what
// copies the screen takes and puts back the right part of it at every size.
const IN_PIXELS = 'setTransform(new DOMMatrix())'; // (a matrix is left as it is, numbers are in the layout's px: patch 76)

module.exports = [
  // makeView: the numbers of setTransform are the layout's, whatever the canvas's size is at each picture
  {
    find:
      'if(delete n.setTransform,delete n.resetTransform,t<1){let r=CanvasRenderingContext2D.prototype.setTransform.bind(n);' +
      'n.setTransform=(i,h,f,u,c,d)=>typeof i=="object"?r(i):r(i*t,h*t,f*t,u*t,c*t,d*t),n.resetTransform=()=>r(t,0,0,t,0,0)}return function(){',
    replace: 'pbCountInLayout(n);return function(){',
  },
  {
    find: 'function o(){CJ(e),t<1&&n.resetTransform();let r=e.vrng.get();',
    replace: 'function o(){CJ(e),n.pbFineness=a.width/F0.W,n.resetTransform();let r=e.vrng.get();',
  },

  // the two helpers that run a drawing in the layout's px and hand it the transform it was called under
  { find: 'function cF0(a,e){let s=a.getTransform();', replace: 'function cF0(a,e){let s=pbLayoutTransform(a);' },
  { find: 'function Qc0(a,e){let s=a.getTransform();', replace: 'function Qc0(a,e){let s=pbLayoutTransform(a);' },

  // the colours coming apart, the lens of a wave, the world gone grey: Dialga, Palkia, Giratina and Xerneas
  { find: 'r.drawImage(l,s.x,s.y,t,n,0,0,t,n)', replace: 'pbDrawScreen(r,a,s.x,s.y,t,n,0,0,t,n)' },
  { find: 'u.drawImage(h,o.x,o.y,r,i,0,0,r,i)', replace: 'pbDrawScreen(u,a,o.x,o.y,r,i,0,0,r,i)' },
  { find: 'W.drawImage(I,_.x,_.y,C,E,0,0,C,E)', replace: 'pbDrawScreen(W,v,_.x,_.y,C,E,0,0,C,E)' },
  // the world tilted, cut in two and torn into strips: Palkia
  { find: 'p.drawImage(M,k.x,k.y,k.w,k.h,-k.w/2,-k.h/2,k.w,k.h)', replace: 'pbDrawScreen(p,p,k.x,k.y,k.w,k.h,-k.w/2,-k.h/2,k.w,k.h)' },
  { find: 'p.drawImage(k,v.x,v.y,v.w,v.h,v.x+E*P+R*P*.2,', replace: 'pbDrawScreen(p,p,v.x,v.y,v.w,v.h,v.x+E*P+R*P*.2,' },
  { find: 'p.drawImage(M,k.x,S,k.w,P,k.x+z,S,k.w,P)', replace: 'pbDrawScreen(p,p,k.x,S,k.w,P,k.x+z,S,k.w,P)' },
  // the air that wavers: both looks of Trick Room, the whole screen in strips 12 px high
  ...[
    ['m3s', 'function M3s('],
    ['_mt', 'var iCa='],
  ].flatMap(([name, next]) => [
    {
      find: `function ${name}(a,e,s){if(e<.3)return;let t=ge(),n=a.canvas,`,
      replace: `function ${name}(a,e,s){if(e<.3)return;let t=ge(),n=pbCopyScreen(a),`,
    },
    {
      find: `r&&a.drawImage(n,t.x,o,t.w,l,t.x+r,o,t.w,l)}a.restore()}${next}`,
      replace: `r&&pbDrawScreen(a,n,t.x,o,t.w,l,t.x+r,o,t.w,l)}a.restore()}${next}`,
    },
  ]),
  // the heat over Torkoal's shell (Overheat), in strips as high as a pixel of the picture
  {
    find: 'i=a.canvas,h=Math.abs(r.a)||1,f=Math.round(r.a*(e-t/2)+r.e)',
    replace: 'i=pbCopyScreen(a).canvas,h=Math.abs(r.a)||1,f=Math.round(r.a*(e-t/2)+r.e)',
  },
  // the rings of a shock that bend the whole picture
  { find: 'w.drawImage(f,m,k,M-m,v-k,0,0,M-m,v-k)', replace: 'pbDrawScreen(w,a,m,k,M-m,v-k,0,0,M-m,v-k)' },
  // the white the whole picture fades to: Light of Ruin
  {
    find: 'let s=a.canvas.width,t=a.canvas.height,n=a.createRadialGradient(s/2,t/2,',
    replace: 'let s=F0.W,t=F0.H,n=a.createRadialGradient(s/2,t/2,',
  },
  // the ring of a heavy blow, whose middle is drawn twice more, a little larger
  { find: 'i.drawImage(p,0,0),i.setTransform(1,0,0,1,0,0)}catch{}', replace: `i.drawImage(p,0,0),i.${IN_PIXELS}}catch{}` },
  // the wall of sand that crosses the arena, drawn on a canvas of its own as large as the screen's
  { find: 'i.setTransform(1,0,0,1,0,0),i.globalAlpha=vss', replace: `i.${IN_PIXELS},i.globalAlpha=vss` },

  // copies of the whole screen, put back over it
  {
    find: 'a.filter=e,a.globalAlpha=s,a.drawImage(n,0,0),a.restore()}function aas(',
    replace: 'a.filter=e,a.globalAlpha=s,a.drawImage(n,0,0,F0.W,F0.H),a.restore()}function aas(',
  },
  {
    find: 'a.translate(-e,-s),a.drawImage(o,0,0),a.restore()}a.restore()}function sas(',
    replace: 'a.translate(-e,-s),a.drawImage(o,0,0,F0.W,F0.H),a.restore()}a.restore()}function sas(',
  },
  { find: 'a.drawImage(n,0,0,t.width,t.height,0,0,t.width,t.height)})}var WS0=', replace: 'a.drawImage(n,0,0,F0.W,F0.H)})}var WS0=' },
  {
    find: 'a.closePath(),a.clip(),a.drawImage(d,0,0),a.restore();let w=i.x+x*u*v+p*u*.3*v',
    replace: 'a.closePath(),a.clip(),a.drawImage(d,0,0,F0.W,F0.H),a.restore();let w=i.x+x*u*v+p*u*.3*v',
  },

  { find: 'a.drawImage(h,f*y*p+c*y*.5*p,u*y*p+d*y*.5*p)', replace: 'a.drawImage(h,f*y*p+c*y*.5*p,u*y*p+d*y*.5*p,F0.W,F0.H)' },
  { find: 'e.drawImage(f,0,0),e.restore(),Mg5(e,t,', replace: 'e.drawImage(f,0,0,F0.W,F0.H),e.restore(),Mg5(e,t,' },

  // what stands at a place of the screen: what an island shows of itself, the clouds of Kingdra's Rain Dance, the trainer's Pokédex in
  // the Viridian Gym, the score at a change of field
  { find: 'view(e){let s=e.getTransform(),t=ge(),n=s.inverse()', replace: 'view(e){let s=pbLayoutTransform(e),t=ge(),n=s.inverse()' },
  { find: 'M=y.getTransform(),k=ge(),v=(k.y+k.h*.17-M.f)/M.d', replace: 'M=pbLayoutTransform(y),k=ge(),v=(k.y+k.h*.17-M.f)/M.d' },
  {
    find: 'let o=e.getTransform(),r=Math.max(4,Math.round(o.a)),i=o.transformPoint({x:l.x,y:l.y-30})',
    replace: 'let o=pbLayoutTransform(e),r=Math.max(4,Math.round(o.a)),i=o.transformPoint({x:l.x,y:l.y-30})',
  },
  { find: 'f=h.w*r,u=h.h*r,c=e.canvas.width,d=e.canvas.height,y=this.land?', replace: 'f=h.w*r,u=h.h*r,c=F0.W,d=F0.H,y=this.land?' },
  { find: 'let l=ge(),o=e.canvas.width,r=e.canvas.height,i=o>r,h=c3(n/10)', replace: 'let l=ge(),o=F0.W,r=F0.H,i=o>r,h=c3(n/10)' },
];
