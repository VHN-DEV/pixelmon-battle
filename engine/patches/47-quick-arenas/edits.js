// Edits of engine patch 47-quick-arenas (what and why: prelude.js). Each find must occur exactly once (engine/build.js).
const TURNED = 'e.save(),s.flip&&(e.translate(o*2+l.cw,0),e.scale(-1,1));let f=o+(s.flip?-h:h)',
  IN_HALVES =
    'e.drawImage(l.cv,0,l.split,l.cw,l.chH-l.split,o,r+l.split,l.cw,l.chH-l.split),e.drawImage(l.cv,0,0,l.cw,l.split,f,r,l.cw,l.split)';

// The noise most arenas are painted with: 25 of them have a copy of it, by its name, and of the sum behind its corners (pbNoise)
const NOISES = {
  ...{ Wae: 'y7', aS1: 'kB', YT: 'j9', $m: '_3', Ls: 'ra', jJ: 'uw', kH: 'uh', In0: 'Bl', GJ: 'To', gc0: 'qc', H35: '$9', SB: 'Kg' },
  ...{ A1: 'C0', c45: 'D2', uO: '_4', V90: 'Lt', Ne: 'i5', de1: 'Ga', On0: 'Ct', zO0: 'Dh', c7: 'wf', vt: 'sa', $2: 'hs' },
  ...{ xS1: 'qJ', Pn0: 'G9' },
};
const copyOf = (noise, corner) =>
  `${noise}=(a,e,s,t${noise === 'xS1' || noise === 'Pn0' ? '=0' : ''})=>{` +
  'let n=a/s,l=e/s,o=Math.floor(n),r=Math.floor(l),i=n-o,h=l-r,f=i*i*(3-2*i),u=h*h*(3-2*h),' +
  `c=${corner}(o,r,t),d=${corner}(o+1,r,t),y=${corner}(o,r+1,t),p=${corner}(o+1,r+1,t);return c+(d-c)*f+(y-c)*u+(c-d-y+p)*f*u}`;

module.exports = [
  ...Object.entries(NOISES).map(([noise, corner]) => ({ find: copyOf(noise, corner), replace: `${noise}=pbNoise` })),
  // the part of a battle's making that builds its arena (patch 28's pbLayArena: from its first line to its last)
  { find: '(this.pbLayArena=()=>(this.bounds=', replace: '(this.pbLayArena=()=>pbWithNativeMath(()=>(this.pbIsUnpainted=!0,this.bounds=' },
  {
    find: 'this.theme==="cerulean"&&(this.decals.fadeOut=.95)))(),this.stands=',
    replace: 'this.theme==="cerulean"&&(this.decals.fadeOut=.95))))(),this.stands=',
  },
  // and its first picture, in 2D or in depth: ten arenas paint themselves then
  {
    find: 'h=e.vrng.get();try{o()}finally{e.vrng.set(h),i()}}',
    replace: 'h=e.vrng.get();try{pbDrawBattle(e,o)}finally{e.vrng.set(h),i()}}',
  },
  {
    find: 'h=aae(s);try{return r()}finally{h(),s.vrng.set(i)}}',
    replace: 'h=aae(s);try{return pbDrawBattle(s,r)}finally{h(),s.vrng.set(i)}}',
  },
  // Lae, the stadium's floor: for an arena of the newer kind ($35) only the colours it sets, the arena paints its own floor next
  { find: 'ih5=!!s.graves;let t=ke(a*7919+13)', replace: 'ih5=!!s.graves;if($35(e))return null;let t=ke(a*7919+13)' },
  // silverconf, the cracks in its lava: the points near a pixel are gathered once for its cell, not by 25 texts put together for every pixel
  {
    find: 'let w=Math.floor(v[0]/k)+","+Math.floor(v[1]/k);(M.get(w)||M.set(w,[]).get(w)).push(v)',
    replace: 'let w=Math.floor(v[0]/k)*4096+Math.floor(v[1]/k);(M.get(w)||M.set(w,[]).get(w)).push(v)',
  },
  {
    find: 'for(let E=-2;E<=2;E++)for(let D=-2;D<=2;D++)for(let W of M.get(_+E+","+(I+D))||[]){',
    replace: 'for(let W of pbPointsRound(M,_,I)){',
  },
  // mastery54, which rock a pixel is on: none reaches further than 1.1 times its size (E), so the outline of one far away is not worked out
  {
    find: 'let D=R-L,W=(H-C)/.72,N=Math.atan2(W,D),b=E*(.8+.3*A1(N*3+L,C,1.3,5))',
    replace: 'let D=R-L,W=(H-C)/.72;if(D*D+W*W>E*E*1.3)continue;let N=Math.atan2(W,D),b=E*(.8+.3*A1(N*3+L,C,1.3,5))',
  },
  // snowpyramid, how trodden its snow is: nothing is added to what is trodden already, nor by a trail further off than 12 px
  {
    find: 'o=jl(.5+l/10);for(let r of this.P.trails)for(let i=0;i+1<r.length;i++){let[h,f]=r[i],[u,c]=r[i+1],d=u-h',
    replace:
      'o=jl(.5+l/10);if(o===1)return 1;for(let r of this.P.trails)for(let i=0;i+1<r.length;i++){let[h,f]=r[i],[u,c]=r[i+1];' +
      'if(e-12>Math.max(h,u)||e+12<Math.min(h,u)||s-12>Math.max(f,c)||s+12<Math.min(f,c))continue;let d=u-h',
  },
  // and how high it lies: a tree or a rock heaps it up no further than 9 px below and above its foot
  {
    find: 'for(let r of this.props||[]){let i=Math.hypot(',
    replace: 'for(let r of this.props||[]){if(Math.abs(s-r.y-3)>=9)continue;let i=Math.hypot(',
  },
  // belltower, the evening light on every pixel: without seven lists of three numbers made for each
  {
    find:
      ',S=[o[k],o[k+1],o[k+2]];S=[S[0]*.98+4,S[1]*.8+2,S[2]*.6+10],S=JP(S,[255,140,50],.12*(1-v)),S=JP(eVa(S,1-.12*v),[100,72,128],.14*v),' +
      'w>0&&(S=JP(S,[S[0]*.42+18,S[1]*.36+14,S[2]*.5+40],(this.land?.62:.5)*w)),o[k]=S[0],o[k+1]=S[1],o[k+2]=S[2]}',
    replace: ';pbDuskOn(o,k,v,(this.land?.62:.5)*w)}',
  },
  // The trees of three woods (pbDrawWoodTree), hundreds to two thousand in view in every frame: Ilex Shrine, one with lanterns and one
  // with a house. In the first two frost or snow is drawn over them, on a canvas turned round as before, only while there is any.
  {
    find: `n*1.2);${TURNED};${IN_HALVES};let u=this.frostAt(s.x,s.y+4);if(u>.02){`,
    replace: `n*1.2);pbDrawWoodTree(e,l,s.flip,o,r,h);let u=this.frostAt(s.x,s.y+4);if(u>.02){${TURNED};`,
  },
  { find: 'e.fillRect(g+1,x,1,Math.max(1,p-2))}}e.restore()}', replace: 'e.fillRect(g+1,x,1,Math.max(1,p-2))}e.restore()}}' },
  {
    find: `n*1.5);${TURNED},u=this.capA;${IN_HALVES},u>.01&&(`,
    replace: `n*1.5);pbDrawWoodTree(e,l,s.flip,o,r,h);let u=this.capA;if(u>.01){${TURNED};`,
  },
  { find: ',f,r,l.cw,l.split)),e.restore()}', replace: ',f,r,l.cw,l.split),e.restore()}}' },
  {
    find:
      'e.save(),s.flip&&(e.translate(l*2+n.cw,0),e.scale(-1,1)),e.drawImage(n.cv,0,n.split,n.cw,n.chH-n.split,l,o+n.split,n.cw,n.chH-n.split),' +
      'e.drawImage(n.cv,0,0,n.cw,n.split,l+(s.flip?-i:i),o,n.cw,n.split),e.restore()}drawGrassRow',
    replace: 'pbDrawWoodTree(e,n,s.flip,l,o,i)}drawGrassRow',
  },
];
