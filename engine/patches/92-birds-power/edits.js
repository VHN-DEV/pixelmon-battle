// Edits of engine patch 92-birds-power: right before a fighter's sprite is drawn, what the legendary birds' power looks like behind them
// (pbDrawBirdBehind, prelude.js), and right after it, after the light of the Primal forms' markings (patch 88-primal-markings), what it
// looks like before them (pbDrawBirdBefore). Not while they are frozen, sent out or called back. Each find must occur exactly once
// (engine/build.js).
module.exports = [
  {
    find: 'if(r&&qCa(e,this,this.b.frame),',
    replace: 'if(!r&&o>.95&&pbDrawBirdBehind(e,this,{...io(this),z:h},B),r&&qCa(e,this,this.b.frame),',
  },
  {
    find: '!r&&o>.95&&pbDrawPrimalMarkings(e,this,{...io(this),z:h},cn),',
    replace: '!r&&o>.95&&(pbDrawPrimalMarkings(e,this,{...io(this),z:h},cn),pbDrawBirdBefore(e,this,{...io(this),z:h},B)),',
  },
];
