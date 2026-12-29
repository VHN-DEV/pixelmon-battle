// Edits of engine patch 38-size-logic (prelude.js). Each find must occur exactly once in the engine as it stands when the edit is
// applied (engine/build.js).
module.exports = [
  // ---- steps
  {
    // a ranked fighter's walking and flying speed, set from its Speed stat
    find: 'n=s?t:Math.max(t,.85);e.style=',
    replace: 'n=(s?t:Math.max(t,.85))*pbPaceOf(e.spec);e.style=',
  },
  {
    // a Battle Royale bot walking to the next place it goes to...
    find: 'let H=(.55+this.st.spe/260)*(k||w?1.6:.85)',
    replace: 'let H=(.55+this.st.spe/260)*(k||w?1.6:.85)*pbPaceOf(this.spec)',
  },
  {
    // ... and wandering in a free-for-all
    find: 'p(this,A.x,A.y,(.55+this.st.spe/260)*.8)',
    replace: 'p(this,A.x,A.y,(.55+this.st.spe/260)*.8*pbPaceOf(this.spec))',
  },
  {
    find: 'e?this.ensure("Walk",{loop:!0,speed:s}):this.ensure("Idle",{loop:!0})}setFlying',
    replace: 'e?this.ensure("Walk",{loop:!0,speed:s/pbStepOf(this.spec)}):this.ensure("Idle",{loop:!0})}setFlying',
  },
  // ---- reach
  // (every species is in the table by now)
  { find: 'pbMarkWaterMoves(ca);', replace: 'pbMarkWaterMoves(ca),pbMarkFixedReach(bT);' },
  {
    // the moves of the fighter built for a team (its Mega, G-Max and other forms each their own)
    find: 'm&&ca[m]&&$At(ca[m],r)}return nee.get(f)}',
    replace:
      'm&&ca[m]&&$At(ca[m],r);for(let m of[c,d.mega,d.megaAlt,d.soloKey39,d.gmaxForm])m&&ca[m]&&(ca[m].moves=pbReachOf(ca[m]))}return nee.get(f)}',
  },
  {
    // a fighter thinking: how far its foe is...
    find: 'l=a.ai,o=X(a.x,a.y,s.x,s.y),r=j(',
    replace: 'l=a.ai,o=pbGap(a,s),r=j(',
  },
  {
    // ... picking its next move...
    find: 'l=a.ai,o=X(a.x,a.y,t.x,t.y),r=a.encoreYT',
    replace: 'l=a.ai,o=pbGap(a,t),r=a.encoreYT',
  },
  {
    // ... whether the move it picked reaches...
    find: 'let[L,C]=u.range;if(o>=L&&o<=C)return AI1(a,u)',
    replace: 'let[L,C]=u.range;if(C=pbFarOn(u,s),o>=L&&o<=C)return AI1(a,u)',
  },
  {
    // ... a big one's quick blow, which its own body kept out of reach...
    find: 'if(o<34&&!s.fainted',
    replace: 'if(o<34+pbSpan(a)&&!s.fainted',
  },
  {
    // ... the move a player asked for...
    find: 'r=Math.hypot(o.x-s.x,o.y-s.y),[i,h]=n.range',
    replace: 'r=pbGap(s,o),[i,h]=n.range',
  },
  {
    // ... the buttons lit when a move is in range, in singles...
    find: 'let n=t&&!t.hidden?Math.hypot(t.x-s.x,t.y-s.y):null,l=a.rk.sides[e].wantMove?.name',
    replace: 'let n=t&&!t.hidden?pbGap(s,t):null,l=a.rk.sides[e].wantMove?.name',
  },
  {
    // ... and in Doubles...
    find: 'h=r(i)?Math.hypot(i.x-n.x,i.y-n.y):null,f=l.wantMove?.name',
    replace: 'h=r(i)?pbGap(n,i):null,f=l.wantMove?.name',
  },
  {
    // ... and the move it uses
    find: 'a.action=e.run(s,a,a.opp)',
    replace: 'a.action=pbAimedAt(e,a.opp).run(s,a,a.opp)',
  },
  {
    // a beam is as long as its range asks
    find: 'power:t,len:0,maxLen:n,cut:1/0,x0:0',
    replace: 'power:t,len:0,maxLen:pbBeamLength(a,e,n),cut:1/0,x0:0',
  },
  {
    // Glalie's Freeze-Dry, a stream but not one of the engine's beams: as long as its range too
    find: 'p={...n,power:n.power*tr1(s)},g=175*l;',
    replace: 'p={...n,power:n.power*tr1(s)},g=Math.max(175*l,n.range[1]+PB_SHOT_SPARE);',
  },
  {
    // Breloom's Bullet Seed: a seed flies as far as its range too, and a big user's, 20 px a step, does not jump over a small foe
    find: 'X(k.x,k.y,v.x,v.y)<s.radius*.7+3;(w||k.trav>200*n)&&',
    replace: 'X(k.x,k.y,v.x,v.y)<Math.max(s.radius*.7+3,k.v*.6);(w||k.trav>Math.max(200*n,l.range[1]+PB_SHOT_SPARE))&&',
  },
  {
    find: 'k1=(a,e,s)=>Math.hypot(e.x-a.x,e.y-a.y)<s+Math.max(0,a.radius+e.radius-25)',
    replace: 'k1=(a,e,s)=>Math.hypot(e.x-a.x,e.y-a.y)<pbTouch(a,e,s)',
  },
  {
    find: 'face(e){this.ang=e;',
    replace: 'face(e){e=pbFacing(this,e);this.ang=e;',
  },
  // ---- dodges and dashes
  {
    find: 'let n=a.vrng,l=t.speed??4.6,o=t.len??11,r=e.airborne;',
    replace: 'let n=a.vrng,[l,o]=pbDashOf(a,e,t),r=e.airborne;',
  },
  {
    find: 'e.play(r?"Hover":"Walk",{loop:!0,speed:r?2.4:3})',
    replace: 'e.play(r?"Hover":"Walk",{loop:!0,speed:r?2.4:3/pbStepOf(e.spec)})',
  },
  {
    find: 'if(!L.owner?.lastMove?.sureHit&&t.chance(D))',
    replace: 'if(!L.owner?.lastMove?.sureHit&&t.chance(D/Math.max(1,pbPaceOf(a.spec))))',
  },
  // ---- blows
  {
    find: 'for(let[s,t]of TRt)if(e<=s)return t',
    replace: 'if(e<=100)return pbLightKnockback(e);for(let[s,t]of TRt)if(e<=s)return t',
  },
  {
    find: 'R<1&&(t={...t,kb:(t.kb??1)*R',
    replace: 'R!==1&&(t={...t,kb:(t.kb??1)*R',
  },
  // ---- balls that burst at the edge of the foe's body: what they strike is as large as that body
  {
    // Fire Blast (Moltres's, that most fire Pokémon and many others use)
    find: 'X(p.x,p.y,O(s).x,O(s).y)<32',
    replace: 'X(p.x,p.y,O(s).x,O(s).y)<Math.max(32,s.radius+14)',
  },
  {
    // Fire Blast (Arcanine's)
    find: 'x=gt(s)&&X(y.x,y.y,g.x,g.y)<28',
    replace: 'x=gt(s)&&X(y.x,y.y,g.x,g.y)<Math.max(28,s.radius+14)',
  },
];
