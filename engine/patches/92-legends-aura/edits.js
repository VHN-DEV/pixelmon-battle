// Edits of engine patch 92-legends-aura: right before a fighter's sprite is drawn, what a legendary Pokémon's power looks like behind it
// (pbDrawAuraBehind, prelude.js), and right after it, after the light of the Primal forms' markings (patch 88-primal-markings), what it
// looks like before it (pbDrawAuraBefore). Not while it is frozen, sent out or called back. Each find must occur exactly once
// (engine/build.js).
module.exports = [
  // Groudon's lava (lava.js): once a tick, before it moves
  { find: 'update(){let e=this.b;if(!this.hidden){', replace: 'update(){let e=this.b;pbPourLava(this);if(!this.hidden){' },
  // Who wades through it is slower, led by the computer or by hand, like one in mud; the computer's dash out of it as out of a grass fire, and
  // walk round it (57-elements, 80-lively-pace)
  { find: '*pbOwnPace(a);function j_t(a)', replace: '*pbOwnPace(a)*pbLavaSlows(a);function j_t(a)' },
  { find: 'e.pbBlaze?.wayOut(a):null;', replace: '(e.pbBlaze?.wayOut(a)??pbLavaWayOut(a)):null;' },
  {
    find: '{let L=pbKeepNear(e,a,s);L&&(p+=L.x,g+=L.y)}',
    replace: '{let L=pbKeepNear(e,a,s);L&&(p+=L.x,g+=L.y)}[p,g]=pbRoundLava(a,p,g);',
  },
  {
    find: 'if(r&&qCa(e,this,this.b.frame),',
    replace: 'if(!r&&o>.95&&pbDrawAuraBehind(e,this,{...io(this),z:h},B),r&&qCa(e,this,this.b.frame),',
  },
  {
    find: '!r&&o>.95&&pbDrawPrimalMarkings(e,this,{...io(this),z:h},cn),',
    replace: '!r&&o>.95&&(pbDrawPrimalMarkings(e,this,{...io(this),z:h},cn),pbDrawAuraBefore(e,this,{...io(this),z:h},B)),',
  },
];
