// Edits of engine patch 61-braixen-moves (what and why: prelude.js). Each find must occur exactly once in the engine as it stands when
// the edit is applied (engine/build.js).
module.exports = [
  {
    // one more of the helpers for the looks of moves (patch 54): beams, the beam functions pbLmChargedBeam wants
    find: 'inflict:bs}',
    replace: 'inflict:bs,beams:{make:x5,block:m5,visible:V1,touches:l5}}',
  },
];
