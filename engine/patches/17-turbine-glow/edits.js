// Edits of engine patch 17-turbine-glow: right after a fighter's sprite is drawn (and its species' own drawOver), its turbine's
// light (pbDrawTurbineGlow, prelude.js), on its frame as drawn (io, its height `h` less any sinking), with the engine's frame
// drawer (cn) and additive glow (B). Each find must occur exactly once (engine/build.js).
module.exports = [
  {
    find: 'this.spec.drawOver&&!r&&o>.95&&this.spec.drawOver(e,this),',
    replace:
      'this.spec.drawOver&&!r&&o>.95&&this.spec.drawOver(e,this),!r&&o>.95&&pbDrawTurbineGlow(e,this,{...io(this),z:h},cn,B),',
  },
];
