// Edits of engine patch 16-reshiram-flares: right after patch 07 adds its move holder (the engine's species table complete),
// pbAddReshiramFlares (prelude.js) puts the new flares on Reshiram, with the engine functions patch 07's moves get and the
// sprite's frame and frame drawer (io, cn). Each find must occur exactly once (engine/build.js).
module.exports = [
  {
    find: 'pbAddLegendMoves(ca,{glow:B,beams:{make:x5,block:m5,visible:V1,touches:l5},engine:{doomDesire:Ela}});',
    replace:
      'pbAddLegendMoves(ca,{glow:B,beams:{make:x5,block:m5,visible:V1,touches:l5},engine:{doomDesire:Ela}});pbAddReshiramFlares(ca,{glow:B,sprite:io,drawSprite:cn,beams:{make:x5,block:m5,visible:V1,touches:l5}});',
  },
];
