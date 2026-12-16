// Edits of engine patch 12-ko-freeze-moves: while the battle waits for a knocked-out Pokémon's replacement (the engine's KO freeze,
// b.rkKoFreeze), the fighters still out stood still, even one in the middle of a move, which then went on once the replacement was
// out: time seemed to stop. Now a fighter's move under way plays on to its end; nothing new starts (the original update only thinks
// when there is no action) and the freeze's other rules stay (b.hit on a fighter still out is dropped, no chip damage).
// DP is the engine's fighter class; `a` its own update. Each find must occur exactly once (engine/build.js).
module.exports = [
  {
    find: 'DP.prototype.update=function(){if(!(this.b.rkKoFreeze&&!this.hidden&&!this.fainted))return a.call(this);',
    replace:
      'DP.prototype.update=function(){if(!(this.b.rkKoFreeze&&!this.hidden&&!this.fainted)||this.action&&this.actionIsMove)return a.call(this);',
  },
];
