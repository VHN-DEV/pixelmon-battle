// Edits of engine patch 81-lugia-fins: right after the turbines' light (patch 17-turbine-glow) on a fighter's sprite, the light of Lugia's
// plates (pbDrawFins, prelude.js). Each find must occur exactly once (engine/build.js).
module.exports = [
  {
    find: 'pbDrawTurbineGlow(e,this,{...io(this),z:h},cn,B),',
    replace: 'pbDrawTurbineGlow(e,this,{...io(this),z:h},cn,B),!r&&o>.95&&pbDrawFins(e,this,{...io(this),z:h},cn,B),',
  },
];
