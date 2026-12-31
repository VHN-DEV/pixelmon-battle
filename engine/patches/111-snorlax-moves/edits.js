// Edits of engine patch 111-snorlax-moves. Each find must occur exactly once in the engine as it stands when the edit is applied
// (engine/build.js).
module.exports = [
  {
    // next to patch 106's holder of moves, the one of this patch's new moves
    find: 'pbAddMeowscaradaMoves(ca,{glow:B,beams:{make:x5,block:m5,visible:V1,touches:l5}});',
    replace:
      'pbAddMeowscaradaMoves(ca,{glow:B,beams:{make:x5,block:m5,visible:V1,touches:l5}});pbAddSnorlaxMoves(ca,{glow:B,slam:D4,dust:Q0,clash:_0});',
  },
  // (rkW3: the engine's holder of the moves its release w3 gave to all who can learn them)
  { find: 'Zva(ca);', replace: 'Zva(ca);pbSxKickForOthers(ca,{glow:B,slam:D4,dust:Q0,clash:_0});' },
  {
    // asleep: Snore beside Sleep Talk
    find: 'let t=!e.action&&e.moves.find(o=>o.whileAsleep),n=e.opp;',
    replace: 'let t=!e.action&&pbAsleepMove(a,e,s,LE0),n=e.opp;',
  },
];
