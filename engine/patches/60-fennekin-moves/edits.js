// Edits of engine patch 60-fennekin-moves (what and why: prelude.js). Each find must occur exactly once in the engine as it stands when
// the edit is applied (engine/build.js).
module.exports = [
  {
    // one more of the engine's helpers for the looks of moves (patch 54): inflict(b, target, 'brn') gives a status, if it can have it
    find: 'trap:(b,user,target)=>HMs(b,user,target,Jze(user))}',
    replace: 'trap:(b,user,target)=>HMs(b,user,target,Jze(user)),inflict:bs}',
  },
];
