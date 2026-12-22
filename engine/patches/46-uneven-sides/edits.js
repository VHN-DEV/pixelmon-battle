// Edits of engine patch 46-uneven-sides (what and why: prelude.js). Each find must occur exactly once (engine/build.js).
module.exports = [
  {
    find: 'if(s.some(g=>g.slots))return MNa(a,e,s,t,n);',
    replace: 'if(s.some(g=>g.slots))return pbSettleSides(MNa(a,e,pbFillSeats(s),t,n));',
  },
  // A side's third trainer: the colour of its HP plate, and of the mark at its Pokémon's feet (not in Royale, which has more seats)
  {
    find: 'e_t=[["#e8341c","#ff8a3d"],["#3a6ae8","#2fb8e8"]]',
    replace: 'e_t=[["#e8341c","#ff8a3d","#ffc23d"],["#3a6ae8","#2fb8e8","#9b6bff"]]',
  },
  { find: 'x1e=["#ff5a5a","#4aa0ff","#4cd97b","#ffd84a"]', replace: 'x1e=["#ff5a5a","#4aa0ff","#4cd97b","#ffd84a","#ff9fe0","#b78bff"]' },
  { find: 'if(!t||t.hidden||t.fainted||!x1e[n])return;', replace: 'if(!t||t.hidden||t.fainted||!x1e[n]||n>3&&e.royale)return;' },
  // ... aiming at it, and it among the foes you may aim at
  {
    find: 'target:e.target===0||e.target===1||a.royale?.ffa&&',
    replace: 'target:e.target===0||e.target===1||e.target===2||a.royale?.ffa&&',
  },
  { find: '[0,1].map(u=>{let c=zNa(a,e,u);', replace: '[0,1,2].map(u=>{let c=zNa(a,e,u);' },
  // On an upright screen the ball rows of three trainers go under each other: on one line they ran behind the clock
  { find: 'i+=y+34+(p&&p+6)}a.restore();', replace: '!F0.landscape&&n.length>2?(i=o+26,h+=36):i+=y+34+(p&&p+6)}a.restore();' },
];
