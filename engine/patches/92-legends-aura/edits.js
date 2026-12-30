// Edits of engine patch 92-legends-aura: right before a fighter's sprite is drawn, what a legendary Pokémon's power looks like behind it
// (pbDrawAuraBehind, prelude.js), and right after it, after the light of the Primal forms' markings (patch 88-primal-markings), what it
// looks like before it (pbDrawAuraBefore). Not while it is frozen, sent out or called back. Each find must occur exactly once
// (engine/build.js).
module.exports = [
  // Groudon's lava (lava.js): once a tick, before it moves
  { find: 'update(){let e=this.b;if(!this.hidden){', replace: 'update(){let e=this.b;pbPourLava(this);if(!this.hidden){' },
  {
    find: 'if(r&&qCa(e,this,this.b.frame),',
    replace: 'if(!r&&o>.95&&pbDrawAuraBehind(e,this,{...io(this),z:h},B),r&&qCa(e,this,this.b.frame),',
  },
  {
    find: '!r&&o>.95&&pbDrawPrimalMarkings(e,this,{...io(this),z:h},cn),',
    replace: '!r&&o>.95&&(pbDrawPrimalMarkings(e,this,{...io(this),z:h},cn),pbDrawAuraBefore(e,this,{...io(this),z:h},B)),',
  },
];
