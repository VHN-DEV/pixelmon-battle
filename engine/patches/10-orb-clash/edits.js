// Edits of engine patch 10-orb-clash: the battle's resolveClashes (as patch 04-beam-clash wraps it) also lets projectiles that meet
// another attack struggle (pbResolveOrbClashes, prelude.js), every tick and in every kind of battle; fighters (DP) are held still while
// their ball struggles (pbHoldStrugglers). B is the engine's soft glow, hI1 its colour of each type, pbClashVis patch 04's beam clash
// contact, t1s a fighter's attacking stat for a category (with its stages). Each find must occur exactly once (engine/build.js).
module.exports = [
  {
    find: 'di.prototype.resolveClashes=function(){if(a.call(this),!this.rk)return;',
    replace:
      'pbHoldStrugglers(DP);di.prototype.resolveClashes=function(){if(a.call(this),pbResolveOrbClashes(this,{glow:B,typeColor:hI1,clashVis:pbClashVis,attackStat:t1s}),!this.rk)return;',
  },
];
