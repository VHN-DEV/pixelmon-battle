// Edits of engine patch 96-brawlers (prelude.js, bout.js, parries.js). Each find must occur exactly once (engine/build.js).
module.exports = [
  // jue, a fighter thinking in a battle: a bout goes before a basic attack of its own (patch 24-basic-attacks).
  { find: 'pbBaMelee(e,a,o,{act:_j', replace: 'pbBeginsBout(e,a)||pbBaMelee(e,a,o,{act:_j' },
  // hit (e: the user, s: the target, t: the move, n: how): before a leap in the last moment (patch 69-battle-wits).
  {
    find: 'n.dry14||pbLeapAway(this,e,s,t);',
    replace: 'if(!n.dry14&&pbMeetsBlow(this,e,s,t))return PB_CRASHES.has(t.name)?1:void 0;n.dry14||pbLeapAway(this,e,s,t);',
  },
  // Close Combat of Infernape, which most Pokémon have, in the version that throws the foe (s): it grabs hold before it strikes, and is
  // caught as it does.
  {
    find: ',s.ghost=!0;let h=s.x,f=s.y,u=e.ang+Math.PI,c=e.x+Math.cos(u)*24,d=e.y+Math.sin(u)*24,y=s.action;a.abort(s),s.stagger=60;',
    replace:
      ';if(pbMeetsBlow(a,e,s,this)){yield*K(30);return}s.ghost=!0;let h=s.x,f=s.y,u=e.ang+Math.PI,c=e.x+Math.cos(u)*24,d=e.y+Math.sin(u)*24,y=s.action;a.abort(s),s.stagger=60;',
  },
  // miss (e: the target, s: the move): nothing is said of a miss, nor counted, where the target has stopped the attack itself.
  { find: 'miss(e,s){if(pbIsWalled(this,e))return;', replace: 'miss(e,s){if(pbIsWalled(this,e)||pbHasStopped(e,s))return;' },
  // the battle's list of hits (i: the target, h: the move), which the 2.5D view draws an impact for: not for such an attack.
  {
    find: 'return a.rkHits.push({id:++a.rkHitN,at:a.frame,user:r,t:i,',
    replace: 'return pbHasStopped(i,h)||a.rkHits.push({id:++a.rkHitN,at:a.frame,user:r,t:i,',
  },
];
