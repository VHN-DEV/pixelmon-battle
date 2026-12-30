// Edits of engine patch 47-quick-arenas (what and why: prelude.js). Each find must occur exactly once (engine/build.js).
const TURNED = 'e.save(),s.flip&&(e.translate(o*2+l.cw,0),e.scale(-1,1));let f=o+(s.flip?-h:h)',
  IN_HALVES =
    'e.drawImage(l.cv,0,l.split,l.cw,l.chH-l.split,o,r+l.split,l.cw,l.chH-l.split),e.drawImage(l.cv,0,0,l.cw,l.split,f,r,l.cw,l.split)';

module.exports = [
  // the part of a battle's making that builds its arena (patch 28's pbLayArena: from its first line to its last)
  { find: '(this.pbLayArena=()=>(this.bounds=', replace: '(this.pbLayArena=()=>pbWithNativeMath(()=>(this.bounds=' },
  {
    find: 'this.theme==="cerulean"&&(this.decals.fadeOut=.95)))(),this.stands=',
    replace: 'this.theme==="cerulean"&&(this.decals.fadeOut=.95))))(),this.stands=',
  },
  // Lae, the stadium's floor: for an arena of the newer kind ($35) only the colours it sets, the arena paints its own floor next
  { find: 'ih5=!!s.graves;let t=ke(a*7919+13)', replace: 'ih5=!!s.graves;if($35(e))return null;let t=ke(a*7919+13)' },
  // silverconf, the cracks in its lava: a cell's points are found by a number, not by a text put together 25 times for every pixel
  {
    find: 'let w=Math.floor(v[0]/k)+","+Math.floor(v[1]/k);(M.get(w)||M.set(w,[]).get(w)).push(v)',
    replace: 'let w=Math.floor(v[0]/k)*4096+Math.floor(v[1]/k);(M.get(w)||M.set(w,[]).get(w)).push(v)',
  },
  { find: 'for(let W of M.get(_+E+","+(I+D))||[])', replace: 'for(let W of M.get((_+E)*4096+I+D)||[])' },
  // mastery54, which rock a pixel is on: none reaches further than 1.1 times its size (E), so the outline of one far away is not worked out
  {
    find: 'let D=R-L,W=(H-C)/.72,N=Math.atan2(W,D),b=E*(.8+.3*A1(N*3+L,C,1.3,5))',
    replace: 'let D=R-L,W=(H-C)/.72;if(D*D+W*W>E*E*1.3)continue;let N=Math.atan2(W,D),b=E*(.8+.3*A1(N*3+L,C,1.3,5))',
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
