// Edits of engine patch 47-quick-arenas (what and why: prelude.js). Each find must occur exactly once (engine/build.js).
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
];
