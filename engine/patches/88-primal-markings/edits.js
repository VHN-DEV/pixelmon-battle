// Edits of engine patch 88-primal-markings: right after the light of Lugia's plates (patch 81-lugia-fins) on a fighter's sprite, the light
// of the Primal forms' markings (pbDrawPrimalMarkings, prelude.js), and right after the engine darkens the arena for a big move, that light
// again (pbPrimalInDark). Each find must occur exactly once (engine/build.js).
module.exports = [
  {
    find: 'pbDrawFins(e,this,{...io(this),z:h},cn,B),',
    replace: 'pbDrawFins(e,this,{...io(this),z:h},cn,B),!r&&o>.95&&pbDrawPrimalMarkings(e,this,{...io(this),z:h},cn),',
  },
  {
    find: 'this.dim>.01&&(e.fillStyle=`rgba(8,2,18,${this.dim})`,e.fillRect(-t1,-t1,this.W+t1*2,this.H+t1*2)),',
    replace: 'this.dim>.01&&(e.fillStyle=`rgba(8,2,18,${this.dim})`,e.fillRect(-t1,-t1,this.W+t1*2,this.H+t1*2),pbPrimalInDark(e,this,cn)),',
  },
];
