// Edits of engine patch 113-snivy-moves. Each find must occur exactly once in the engine as it stands when the edit is applied
// (engine/build.js).
module.exports = [
  {
    // next to patch 106's holder of moves, the one of this patch's new moves
    find: 'pbAddMeowscaradaMoves(ca,{glow:B,beams:{make:x5,block:m5,visible:V1,touches:l5}});',
    replace: 'pbAddMeowscaradaMoves(ca,{glow:B,beams:{make:x5,block:m5,visible:V1,touches:l5}});pbAddSnivyMoves(ca,{glow:B});',
  },
  {
    // Serperior's Leaf Storm raised the Sp. Atk of whoever used it, as if everybody had Serperior's Contrary: Snivy's and Servine's falls by
    // 2, as in the games and as their cards say (changeStage turns it round for one with Contrary itself).
    find: ':(a.changeStage(e,s,2),Ib1(a,e,"CONTRARY! SP. ATK +2","#c8f080",24))}',
    replace: ':pbLmStage(a,e,s,-2,"SP. ATK")}',
  },
];
