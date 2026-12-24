// The places in the engine's bundled code that patch 73-teamwork changes (index.js says what for). Names are the bundle's.
// Each find must occur exactly once (engine/build.js).
module.exports = [
  // Whom it strikes (prs: a the battle, e the fighter, s its foes, i one of them).
  { find: 'a.tick<e.dbl.retargetAt)return;let n=a.rng,l=TD0(e)', replace: '!pbTeamNews(a,e,s)&&a.tick<e.dbl.retargetAt)return;let n=a.rng,l=TD0(e)' },
  { find: '+(i===e.foe?.35:0)-X(e.x,e.y,i.x,i.y)/500', replace: '+(i===e.foe?.35:0)+pbTeamAim(a,e,i)-X(e.x,e.y,i.x,i.y)/500' },
  // Where it goes between its moves (uue: a the fighter, e its foe, n the battle, s and t its step).
  {
    find: 'return n.tailwind14[a.side]>n.tick&&(o*=1.3),{vx:s,vy:t,sp:o}}',
    replace: '{let h=pbSurrounds(n,a,e);s+=h.x,t+=h.y}return n.tailwind14[a.side]>n.tick&&(o*=1.3),{vx:s,vy:t,sp:o}}',
  },
  // (jue, the hop after a move, to one side: a the fighter, e the battle, s its foe, r the way to it)
  {
    find: 'let L=j(a.x,a.y,e.W/2,e.H/2),C=Math.cos(xB(L-(r+Math.PI/2)))>0?1:-1',
    replace: 'let L=j(a.x,a.y,e.W/2,e.H/2),C=-Math.sign(pbTurnRound(e,a,s))||(Math.cos(xB(L-(r+Math.PI/2)))>0?1:-1)',
  },
  // When it strikes (jue: a the fighter, e the battle, s its foe, l its plans), and with what (zI1: a itself, t its target, c a move).
  { find: 'let u=l.plan;if(u&&e.tick>=l.nextAttack){', replace: 'pbUsesChance(e,a,s);let u=l.plan;if(u&&pbStrikesNow(e,a,s)){' },
  { find: '*pbWallTempts(a,t,c)', replace: '*pbWallTempts(a,t,c)*pbTeamTempts(a,t,c)' },
  { find: 'if(d=c.utility(a,t,o),e!=="normal"||d<=0)continue', replace: 'if(d=c.utility(a,t,o)*pbTeamTempts(a,t,c),e!=="normal"||d<=0)continue' },
];
