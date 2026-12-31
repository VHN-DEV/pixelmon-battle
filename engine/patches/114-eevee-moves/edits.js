// Edits of engine patch 114-eevee-moves. Each find must occur exactly once in the engine as it stands when the edit is applied
// (engine/build.js).
module.exports = [
  {
    // next to patch 111's holder of moves, the one of this patch's new moves
    find: 'pbAddSnorlaxMoves(ca,{glow:B,slam:D4,dust:Q0,clash:_0});',
    replace:
      'pbAddSnorlaxMoves(ca,{glow:B,slam:D4,dust:Q0,clash:_0});pbAddEeveeMoves(ca,{glow:B,slam:D4,multiplier:(a,e)=>Io(a,e),colours:Cis,tidy:Fis});',
  },
  {
    // Extreme Evoboost is a move that raises stats, for the computer...
    find: '"Geomancy","Hone Claws"',
    replace: '"Geomancy","Extreme Evoboost","Hone Claws"',
  },
  {
    // ... and for the rule of how many a stay it may use of them
    find: '"Aurora Veil","No Retreat"]),TGa=',
    replace: '"Aurora Veil","No Retreat","Extreme Evoboost"]),TGa=',
  },
  {
    // ... itself only once, as a Z-Move
    find: 'ORt=new Set(["First Impression","Fake Out"])',
    replace: 'ORt=new Set(["First Impression","Fake Out","Extreme Evoboost"])',
  },
  {
    // Helping Hand (b.hit; a: who strikes, s: the move)
    find: '*pbAbStrength(this,a,e,{...s,type:r},f),',
    replace: '*pbAbStrength(this,a,e,{...s,type:r},f)*pbEvHelps(this,a,s),',
  },
  {
    // Mirror Move broke off on a move the target has a look of its own of (patch 54): that is played in the target's poses
    find: 'return e&&e.run&&e.name!=="Mirror Move"?e:null}',
    replace: 'return e&&e.run&&e.name!=="Mirror Move"?e.pbCommon||e:null}',
  },
  {
    // Gogoat's Horn Leech broke off when another Pokémon used it by Copycat or Mirror Move: no leaf-green fur for the leaves to fall from
    find: 'function w_a(a,e,s,t,n=Js0){',
    replace: 'function w_a(a,e,s,t,n=Js0){if(!e.length)return;',
  },
];
