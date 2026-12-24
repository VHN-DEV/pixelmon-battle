// The places in the engine's bundled code that patch 74-energy changes (index.js says what for). Names are the bundle's.
// Each find must occur exactly once (engine/build.js).
module.exports = [
  // Whether a move may be used: the computer (mu0: a the fighter, e the move, pbPlans when it only plans it), and an order or an answer (LE0: a the battle, e the fighter, s the move).
  { find: 'function mu0(a,e){', replace: 'function mu0(a,e,pbPlans){' },
  {
    find: '!e.cooldown||a.b.tick-(a.lastUsed[e.name]??-1e9)>=d00(a,e.cooldown)}',
    replace: '(!e.cooldown||a.b.tick-(a.lastUsed[e.name]??-1e9)>=d00(a,e.cooldown))&&(pbPlans||pbEnergyFor(a.b,a,e)>=1)}',
  },
  { find: '>=(s.cooldown||0)&&!P90(a,e,s);', replace: '>=(s.cooldown||0)&&pbEnergyFor(a,e,s)>=1&&!P90(a,e,s);' },
  // A move begins (AI1: a the fighter, s the battle, e the move, t its plans), or one in its sleep (xIt: a the battle, e the fighter, t the move).
  {
    find: 'a.lastUsed[e.name]=s.tick,a.lastMove=e,',
    replace: 'if(!pbPaysFor(s,a,e)){t.plan=null;return}a.lastUsed[e.name]=s.tick,a.lastMove=e,',
  },
  { find: '(l&&(s.wantMove=null),e.lastUsed[t.name]=a.tick', replace: '(l&&(s.wantMove=null),pbPaysFor(a,e,t),e.lastUsed[t.name]=a.tick' },
  { find: 'l?.ingrained&&(l.ingrained+=e)', replace: 'pbEnergyWaits(l,e),l?.ingrained&&(l.ingrained+=e)' },
  // The computer's choice of a move (zI1: a itself, c a move, e how the foe stands), and where it goes (nis: s the battle, a itself, t its foe).
  { find: 'if(s.immuneAware&&TI1(c,t,a)||!mu0(a,c)||', replace: 'if(s.immuneAware&&TI1(c,t,a)||!pbMayPlan(s,a,c,e)||!mu0(a,c,!0)||' },
  // (it goes on moving about until the move it has planned can be paid. jue: a the fighter, e the battle, u its plan)
  { find: 'if(u&&pbStrikesNow(e,a,s)){', replace: 'if(u&&pbEnergyFor(e,a,u)>=1&&pbStrikesNow(e,a,s)){' },
  { find: 't.action&&(u.hold=(u.hold||0)+.6);', replace: 't.action&&(u.hold=(u.hold||0)+.6),pbEnergyMoves(s,a,t,u);' },
  // What the page's buttons show (u, o: a move): its cost, whether that is there, and how far it is from ready.
  {
    find: 'charge:RJ(n,u)||P90(a,n,u)?0:Math.min(1,',
    replace:
      'cost:a.pbUsesEnergy?pbEnergyCost(u):null,tired:pbEnergyFor(a,n,u)<1,charge:RJ(n,u)||P90(a,n,u)?0:Math.min(1,pbEnergyFor(a,n,u),',
  },
  {
    find: 'charge:RJ(s,o)||P90(a,s,o)?0:Math.min(1,',
    replace:
      'cost:a.pbUsesEnergy?pbEnergyCost(o):null,tired:pbEnergyFor(a,s,o)<1,charge:RJ(s,o)||P90(a,s,o)?0:Math.min(1,pbEnergyFor(a,s,o),',
  },
];
