// Edits of engine patch 21-lugia-moves: next to patch 11's call that adds the move holder pbCommonMoves, pbAddLugiaMoves (prelude.js)
// adds pbLugiaMoves, the holder of this patch's moves, with patch 07's helpers; and what two of its moves change in the engine's
// rules. Each find must occur exactly once (engine/build.js).
module.exports = [
  {
    find: 'pbAddCommonMoves(ca,{glow:B,confuse:lt,dust:Q0});',
    replace: 'pbAddCommonMoves(ca,{glow:B,confuse:lt,dust:Q0});pbAddLugiaMoves(ca,{glow:B,beams:{make:x5,block:m5,visible:V1,touches:l5}});',
  },
  {
    // bs, a status condition given: not under Safeguard (its own, Rest's, is)
    find: 'if(a.rk&&!t.self&&globalThis.rkStatusBlock?.(a,e,s))return!1;',
    replace: 'if(!t.self&&pbSafeguarded(a,e)||a.rk&&!t.self&&globalThis.rkStatusBlock?.(a,e,s))return!1;',
  },
  {
    // lt, confusion
    find: 'function lt(a,e){if(e.confusedT>0||e.fainted||e.hidden||',
    replace: 'function lt(a,e){if(e.confusedT>0||e.fainted||e.hidden||pbSafeguarded(a,e)||',
  },
  {
    // mGa, a Pokémon dragged out by Dragon Tail: or blown away by Whirlwind
    find: '`DRAGON TAIL! ${n.name} WAS DRAGGED OUT!`',
    replace: '`${n.rkDragBy?.lastMove?.name==="Whirlwind"?`WHIRLWIND! ${n.name} WAS BLOWN AWAY!`:`DRAGON TAIL! ${n.name} WAS DRAGGED OUT!`}`',
  },
];
