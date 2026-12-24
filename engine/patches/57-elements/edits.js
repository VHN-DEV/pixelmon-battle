// The places in the engine's bundled code that patch 57-elements changes (index.js says what for): the battle's own notes of where a move
// burns, freezes, wets and strikes also go to pbReachGround. Names are the bundle's: this is the battle, e.x / e.y or e, s a spot, t its
// radius. Some finds are text of patch 09's edits. Each find must occur exactly once (engine/build.js).
module.exports = [
  { find: 'fireAt(e,s,t){this.props.fireAt(e,s,t)}', replace: 'fireAt(e,s,t){pbReachGround(this,e,s,t,"fire"),this.props.fireAt(e,s,t)}' },
  { find: 'frost(e,s,t){pbIceTouches(this,e,s),', replace: 'frost(e,s,t){pbIceTouches(this,e,s),pbReachGround(this,e,s,t,"ice"),' },
  {
    find: 'wet(e,s,t){this.decals.wet(e,s,t),this.props',
    replace: 'wet(e,s,t){pbReachGround(this,e,s,t,"water"),this.decals.wet(e,s,t),this.props',
  },
  {
    find: 'hit(e,s,t,n){if(n?.dry14||pbIceStrikes(this,e,s,t),',
    replace: 'hit(e,s,t,n){let pbW=pbPastWalls(this,e,s,t,n);if(!pbW)return;[s,n]=pbW;if(n?.dry14||(pbIceStrikes(this,e,s,t),pbStrikeGround(this,e,s,t,n?.frac)),',
  },
  // The computer and the walls (cover.js; jue: a the fighter, e the battle, s its foe, l its plans, p and g where it steps).
  {
    find: 'for(let L of e.threats){if(L.target!==a||L.seen||e.tick<L.t0||(L.seen=!0',
    replace:
      'let pbC=pbCoverPlan(e,a,s,zI1);if(pbC){if(pbC.move)return AI1(a,pbC.move);' +
      'if(pbC.name)return _j(a,pbC.name,DB(e,a,pbC.ang,{speed:PB_COVER.speed*xu0(a),len:pbC.len,roll:a.airborne,faceTarget:!0}));return}' +
      'for(let L of e.threats){if(L.target!==a||L.seen||e.tick<L.t0||(L.seen=!0',
  },
  { find: 'if(n.get(t)===t.actionSerial)continue;', replace: 'if(n.get(t)===t.actionSerial||pbNeedsNoGuard(a,s,t))continue;' }, // (the guard that goes up by itself: s the fighter, t a foe)
  { find: 'if(e.doubles){let L=uue(a,s,p,g);', replace: '{let L=pbKeepNear(e,a,s);L&&(p+=L.x,g+=L.y)}if(e.doubles){let L=uue(a,s,p,g);' },
  // Behind a wall Surf's wave is open; its rider leaps the gap.
  { find: 'e.z=_(e.ride,a.frame)-6', replace: 'e.z=Math.max(_(e.ride,a.frame),S.lees?S.h*.85:0)-6' },
  { find: '_=(E,D)=>S.h*(1-Math.pow(Math.abs(E)/g,6))*(.88+', replace: '_=(E,D)=>S.h*pbLeeOf(S,E)*(1-Math.pow(Math.abs(E)/g,6))*(.88+' },
  { find: 'if(!S.hit&&S.riding&&!s.hidden&&D<=S.s+6&&', replace: 'if(!S.hit&&S.riding&&!s.hidden&&!pbIsInLee(S,D,W)&&D<=S.s+6&&' },
  {
    find: 'this.theme==="cerulean"&&(this.decals.fadeOut=.95)',
    replace: 'this.theme==="cerulean"&&(this.decals.fadeOut=.95),pbWatchScorches(this)',
  },
  // Mud: whoever wades through it walks slower, led by the computer or by hand.
  { find: '*(a.status==="par"?.5:1);function j_t(a)', replace: '*(a.status==="par"?.5:1)*pbMudSlows(a);function j_t(a)' },
  // The winds, the powders and the walls: a move that strikes blows or raises one from then on (pbStrikeGround), and so does one that misses.
  { find: 'callout(e,s){this.callouts[this.doubles?', replace: 'callout(e,s){pbRaiseWind(this,e,s),pbThrowDust(this,e,s),this.callouts[this.doubles?' },
  { find: 'miss(e,s){if(e?.rodAt9!=null', replace: 'miss(e,s){if(pbIsWalled(this,e))return;pbWindMisses(this,e,s),pbShockMisses(this,e,s),pbRaiseWall(this,pbWhoMissed(this,e),e,s);if(e?.rodAt9!=null' },
  // What the engine does at each step of a move, for a quake against those underground: so for a bolt, a beam or a wave against those who dive.
  {
    find: 'zf.push((a,e,s)=>{if(!rba.has(e.name))return null;',
    replace: 'zf.push((a,e,s)=>e.cat==="spec"?pbReachesDivers(a,e,s):null);zf.push((a,e,s)=>{if(!rba.has(e.name))return null;',
  },
  // Electricity in water: what stands there takes more of it, and the computer (zI1: a itself, t its target, c a move) knows.
  { find: '*(this.story?aEa(this,t.type,s,e):1)*(n.mul14??1)', replace: '*(this.story?aEa(this,t.type,s,e):1)*(n.mul14??1)*pbWetShock(this,s,t)' },
  { find: '*(c.name==="Knock Off"&&globalThis.rkKnockable?.(t)?2:1)}', replace: '*(c.name==="Knock Off"&&globalThis.rkKnockable?.(t)?2:1)*pbWetTempts(a,t,c)*pbWashTempts(a,t,c)*pbDustTempts(a,t,c)*pbWallTempts(a,t,c)}' },
  // Sticky Web, Ariados's (Qct) and Galvantula's (but): one that a wave tears off or a fire burns holds nobody, and looks it.
  ...[
    { name: 'Qct', shadow: 'Jct', silk: 'SE', end: ',s.wound>=1){', then: ',s.wound>=1&&!s.pbEnds){', open: 'if(' },
    { name: 'but', shadow: 'Nut', silk: 'ew', end: '}});for', then: '}});for', open: '' },
  ].flatMap(({ name, shadow, silk, end, then, open }) => {
    const start = `function ${name}(a,e,s){a.visual({layer:"ground",owner:"arena",life:s.life,update:t=>{`,
      web = `vQ0(t,s.x+1.5,s.y+2,s.R,s.sq,s.grow,s.wound,o*.3,n,s.seed,${shadow},s.s*1.3),vQ0(t,s.x,s.y,s.R,s.sq,s.grow,s.wound,o,n,s.seed,${silk},s.s*1.3)`;
    return [
      { find: start, replace: `${start}if(s.pbEnds)return pbTendDeadWeb(a,s);` },
      { find: `${open}${web}${end}`, replace: `${open}pbDrawWeb(t,a,s,()=>{${web}})${then}` },
    ];
  }),
  // The crates: how they look, and that a wave carries them off, where the engine's broke some at random. Without them a wave only stirs what
  // floats there: no wave breaks a boulder (the Rock field's do from a blow of 16 on: field-data.js, boulderSmashImpactPx).
  { find: 'e.drawImage(G75,Math.round(t.x-Op/2-1),Math.round(t.y-Op-1))', replace: 'pbDrawCrate(e,t,G75,this.b)' },
  { find: 'S.frost=new PbWaveFrost(a,e,s,R)', replace: 'S.frost=new PbWaveFrost(a,e,s,R),new PbCargo(a,R)' },
  {
    find: 'a.impactAt(Y(N.x,2,a.W-2),Y(N.y,2,a.H-2),20)}a.shakeAdd(.05+.04*E)',
    replace: 'a.props.crates.length||a.impactAt(Y(N.x,2,a.W-2),Y(N.y,2,a.H-2),15)}a.shakeAdd(.05+.04*E)',
  },
  {
    // A fighter of the computer's that stands in a grass fire dashes out of it before anything else but its answer to a move (jue: a the
    // fighter, e the battle, l its plans).
    find: 'let i=e.beams.find(L=>L.alive&&L.owner===s);if(i&&!i.answered){i.answered=!0;let L=a.moves.find(C=>C.beam&&mu0(a,C)&&!(C.finisher',
    replace:
      'let pbOut=e.tick>=l.dashReady?e.pbBlaze?.wayOut(a):null;' +
      'if(pbOut!=null)return l.dashReady=e.tick+d00(a,60),_j(a,"escape",DB(e,a,pbOut,{speed:4.8*xu0(a),len:12,faceTarget:!0}));' +
      'let i=e.beams.find(L=>L.alive&&L.owner===s);if(i&&!i.answered){i.answered=!0;let L=a.moves.find(C=>C.beam&&mu0(a,C)&&!(C.finisher',
  },
];
