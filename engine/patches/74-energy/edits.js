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
  // An attack (t) that its user (e) began with all of its energy hits harder; and the computer gives that to a strong one (zI1, as above).
  { find: '*pbWetShock(this,s,t)));', replace: '*pbWetShock(this,s,t)*pbPowerOf(this,e,t)));' },
  { find: 'e==="free"&&(d*=(c.powerFor', replace: '(e==="free"||!c.utility&&pbIsFull(s,a))&&(d*=(c.powerFor' },
  // Guard and Dodge, each with a the battle and e the fighter: every tick before the guards; the player's press of the button (vIt); a
  // guard begins (pGa) and stops its first attack (VP1, called by hit and by moves of fixed damage; pbUser, pbMove: whose, which); the
  // player's dodge (aIt) and the computer's (DNa, h: what it has just begun); an attack misses e (miss).
  { find: 'a.rkKoFreeze||cIt(a)', replace: 'a.rkKoFreeze||(pbEnergyTick(a,rIt(a)),cIt(a))' },
  { find: '(e.wantGuard=a.tick,!0)', replace: '(e.wantGuard=e.pbPressed=a.tick,!0)' },
  { find: 'name:"guard",kind:"quick",manual:!See(s)}),', replace: 'name:"guard",kind:"quick",manual:!See(s)}),pbGuards(a,e,s),' },
  { find: 'function VP1(a,e,s){', replace: 'function VP1(a,e,s,pbUser,pbMove){' },
  { find: 'VP1(this,s,n.kbAng??0)', replace: 'VP1(this,s,n.kbAng??0,e,t)' },
  { find: 'VP1(a,e,s?Math.atan2(e.y-s.y,e.x-s.x):0)', replace: 'VP1(a,e,s?Math.atan2(e.y-s.y,e.x-s.x):0,s)' },
  { find: 'e.guardHits===1&&a.text(', replace: 'e.guardHits===1&&e.rkGuarding&&pbGuardStops(a,e,pbUser,pbMove),e.guardHits===1&&a.text(' },
  {
    find: 's.dodgeReady=a.tick+Uee,s.wantDodge=null}',
    replace: 's.dodgeReady=a.tick+Uee,pbLeaps(a,e,s,s.wantDodge!=null),s.wantDodge=null}',
  },
  { find: 'if(!l){s.dodgeReady=a.tick+Uee,', replace: 'if(!l){h.name==="dodge"&&pbLeaps(a,e,s,!1),s.dodgeReady=a.tick+Uee,' },
  { find: 's&&(this.missLog[s.name]=', replace: 'let pbSaid=pbMisses(this,e);s&&(this.missLog[s.name]=' },
  {
    find: 'this.text(n.x,n.y-18,"MISS",{kind:"miss",life:40})',
    replace:
      'pbSaid?this.text(n.x,n.y-30,pbSaid,{kind:"status",color:"#9fd8ff",life:40}):this.text(n.x,n.y-18,"MISS",{kind:"miss",life:40})',
  },
  // One step of what a Pokémon is doing (this: the fighter), two in a quick attack.
  { find: 'let s=pbActInSpace(this);', replace: 'let s=pbActs(this);' },
  // How gladly the computer has a Pokémon out (a) against a foe: every level's, and the Master's own.
  { find: 'return Yxe(a,e)-Yxe(e,a)+(a.hp/a.maxHp-.5)*.6}', replace: 'return Yxe(a,e)-Yxe(e,a)+(a.hp/a.maxHp-.5)*.6+pbFreshness(a)}' },
  { find: 'Bse$n209(e,a)+(a.hp/a.maxHp-.5)*.6;', replace: 'Bse$n209(e,a)+(a.hp/a.maxHp-.5)*.6+pbFreshness(a);' },
  // What the page shows of it: a Pokémon's energy, and what Guard and Dodge take.
  { find: 'Yi2 as dodgeReadyIn', replace: 'pbEnergyOf,PB_ENERGY,Yi2 as dodgeReadyIn' },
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
