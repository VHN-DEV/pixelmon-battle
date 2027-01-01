// Edits of engine patch 69-battle-wits (prelude.js). Each find must occur exactly once (engine/build.js).
module.exports = [
  // (every species is in the table by now)
  { find: 'pbMarkFixedReach(bT),', replace: 'pbMarkFixedReach(bT),pbMarkLetsGo(bT),' },
  // (for the page: Hoopa's rings, src/offline/js/hyperspace-hole.js)
  {
    find: 'di.prototype.pbRunMove=function(f,move)',
    replace: 'di.prototype.pbAttackOn=function(f){return pbAttackOn(this,f)};di.prototype.pbRunMove=function(f,move)',
  },
  // jue, the engine's thinking (a: the fighter, e: the battle, s: its foe): after the walls (patch 57), before its own answers.
  { find: 'let pbC=pbCoverPlan(e,a,s,zI1);', replace: 'let pbC=pbCoverPlan(e,a,s,zI1)||pbAnswer(e,a,zI1);' },
  { find: '{speed:PB_COVER.speed*xu0(a),len:pbC.len', replace: '{speed:(pbC.speed||PB_COVER.speed)*xu0(a),len:pbC.len' },
  // A leap aside evades an attack in a ranked battle too: the engine's own (jue), and the player's (aIt; a: the battle, e: the fighter).
  { find: 'e.lively&&(a.dodgedFrom={owner:L.owner,until:e.tick+26,shown:!1});', replace: '(e.lively||e.rk)&&(a.dodgedFrom={owner:L.owner,until:e.tick+26,shown:!1});' },
  { find: 'a.actionLog.push({t:a.tick,side:e.side,name:"dodge",kind:"quick",manual:!0}),', replace: 'pbDodges(a,e),a.actionLog.push({t:a.tick,side:e.side,name:"dodge",kind:"quick",manual:!0}),' },
  // The guard that goes up by itself (s: the fighter, t: a foe).
  { find: '||pbNeedsNoGuard(a,s,t))continue;', replace: '||pbNeedsNoGuard(a,s,t)||pbHasAnswer(s,t)||pbIsUnseen(s,t))continue;' },
  // hit(e: the user, s: the target, t: the move, n: how): a leap in the last moment, and what breaks on a body that wades through it.
  { find: 'let c=s.dodgedFrom;if(c&&c.owner===e&&this.tick<=c.until', replace: 'n.dry14||pbLeapAway(this,e,s,t);let c=s.dodgedFrom;if(c&&c.owner===e&&this.tick<=c.until' },
  { find: 'if(h.immune&&!f){if(n.dry14)return 0;', replace: 'if(h.immune&&!f){if(n.dry14)return 0;pbShrugOff(this,e,s,t);' },
  { find: 'if(d===0){if(n.dry14)return 0;let I="imm_"', replace: 'if(d===0){if(n.dry14)return 0;pbShrugOff(this,e,s,t);let I="imm_"' },
  { find: 'let v=(n.kb??1)*(s.frozen>0?.35:1)*(M?.3:1)', replace: 'let pbHeld=pbShrugOff(this,e,s,t),v=(n.kb??1)*(s.frozen>0?.35:1)*(M||pbHeld?.3:1)' },
  { find: 'n.flinch&&l.chance(n.flinch)&&!s.action?', replace: 'n.flinch&&l.chance(n.flinch)&&!s.action&&!pbHeld?' },
  { find: '!s.action&&!s.frozen&&!s.dodge&&(n.frac??1)>=.3&&(s.stagger=', replace: '!s.action&&!s.frozen&&!s.dodge&&!pbHeld&&(n.frac??1)>=.3&&(s.stagger=' },
  // The bow on which an attack splits (pbShrugOff) lies over the flames, which are drawn after everything else (patch 33).
  {
    find: 'for(let h of this.visuals)h.layer==="top"&&h.draw&&pbFlameVisual(this,e,"top",h,qH1);pbFlamesBurn(this,e,"top");',
    replace:
      'for(let h of this.visuals)h.layer==="top"&&h.draw&&!h.pbOver&&pbFlameVisual(this,e,"top",h,qH1);pbFlamesBurn(this,e,"top");for(let h of this.visuals)h.pbOver&&h.draw(e);',
  },
];
