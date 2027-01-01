// The places in the engine's bundled code that patch 77-ways-of-fighting changes (index.js says what for). Some finds are text of the edits
// of patches 57, 69 and 73. Names are the bundle's. Each find must occur exactly once (engine/build.js).
module.exports = [
  // Its steps (jue: a the fighter, e the battle, s its foe, l its plans, u its move, o the gap, p and g the direction, x the speed).
  {
    find: 'if(l.mode!=="normal"&&(p=Math.cos(r)*m,g=Math.sin(r)*m,x*=1.5)',
    replace: 'if(l.mode==="normal"){let L=pbStepsOf(e,a,s,u,o);L&&(p=L.x,g=L.y,x*=L.k)}if(l.mode!=="normal"&&(p=Math.cos(r)*m,g=Math.sin(r)*m,x*=1.5)',
  },
  // One that comes at its foe from below does nothing else (ambush.js). One hidden under the water of a field stays there while its foe
  // strikes: a leap or a move would bring it up (field.js, updateDive).
  {
    find: 'let pbC=pbCoverPlan(e,a,s,zI1)||pbAnswer(e,a,zI1);',
    replace: 'let pbL=pbAmbush(e,a,s);if(pbL)return pbL.move?AI1(a,pbL.move):void 0;if(s.action&&s.actionIsMove&&pbLiesLow(a,s))return pbSwimsUnder(e,a,s);let pbC=pbCoverPlan(e,a,s,zI1)||pbAnswer(e,a,zI1)||pbBreaksAway(e,a,s);',
  },
  { find: 'function aIt(a,e,s){if(e.megaing)return;', replace: 'function aIt(a,e,s){if(e.megaing||s?.bot&&pbLiesLow(e,e.opp))return;' },
  // (nor does it raise its guard there by reflex: cIt)
  { find: '||pbIsUnseen(s,t))continue;', replace: '||pbIsUnseen(s,t)||pbLiesLow(s,t))continue;' },
  { find: '*pbWallTempts(a,t,c)*pbTeamTempts(a,t,c)', replace: '*pbWallTempts(a,t,c)*pbTeamTempts(a,t,c)*pbWayTempts(a,t,c)' },
  // Where it looks while its foe is under the water; a move turns it to that one.
  { find: 'if(a.face(m0(a.ang,r,.22)),l.chain){', replace: 'if(pbWatches(e,a,s,r),l.chain){' },
  { find: 'function AI1(a,e){let s=a.b,t=a.ai;', replace: 'function AI1(a,e){let s=a.b,t=a.ai;pbTurnsTo(a,e);' },
  { find: 'let i=e.beams.find(L=>L.alive&&L.owner===s);if(i&&!i.answered)', replace: 'if(pbLooksAbout(e,a,s))return;let i=e.beams.find(L=>L.alive&&L.owner===s);if(i&&!i.answered)' },
  // It does not strike at one under the water with a move that goes over it there; it gets room for a shot, lets its foe begin, and steps
  // out from behind a rock (57-elements, cover.js).
  { find: 'if(u&&pbEnergyFor(e,a,u)>=1&&pbStrikesNow(e,a,s)){', replace: 'if(u&&pbEnergyFor(e,a,u)>=1&&!pbWaitsForDiver(e,a,s)&&pbStrikesNow(e,a,s)&&!pbGainsRoom(e,a,s)&&!pbLetsFoeBegin(e,a,s)&&!pbStepsOut(e,a,s)){' },
  // The player's Pokémon that waits for an order has no moves while the engine leads it (MIt): its steps go by those it knows.
  { find: 'e.moves=r?[r]:[];try{DNa(a,e,s,t)}finally{e.moves=i}', replace: 'e.pbMoves=i;e.moves=r?[r]:[];try{DNa(a,e,s,t)}finally{e.moves=i,e.pbMoves=null}' },
];
