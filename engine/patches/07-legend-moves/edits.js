// Edits of engine patch 07-legend-moves: right after the engine adds its own move holder rkMoves1127 (Bya), pbAddLegendMoves (prelude.js)
// adds pbLegendMoves, the holder of this patch's moves. Passed to it: B, the engine's soft glow; its beam functions (x5 makes a beam
// in b.beams, m5 stops it on a fighter's body, V1 is its length as seen, l5 whether it reaches a fighter), so this patch's beams are
// the engine's own and clash; Ela, its Doom Desire, a move no holder of its species table has (its Jirachi, jirachiEG, is not
// there), held by pbLegendMoves as it is. Each find must occur exactly once (engine/build.js).
module.exports = [
  {
    find: 'Hya(ca);Bya(ca);',
    replace: 'Hya(ca);Bya(ca);pbAddLegendMoves(ca,{glow:B,beams:{make:x5,block:m5,visible:V1,touches:l5},engine:{doomDesire:Ela}});',
  },
  {
    // Patch 04-beam-clash swaps a beam-looking move (PB_BEAMY, which names Moongeist Beam, Eternabeam, ...) for its plain beam when the
    // foe is firing at the user, unless the move is known to fire a real beam; this patch's beam moves (pbEngineBeam) always do.
    find: 'real=(k.beam||PB_MADE.has(fn))&&!k.variant',
    replace: 'real=(k.beam||PB_MADE.has(fn)||!!mv.pbEngineBeam)&&!k.variant',
  },
  {
    // Luster Purge (Latios): the orb gathered at its chest while it reared its head up. It now gathers a small gap in front of
    // the tip of its head: raised while it rears up (RearUp), level once it dives at the target (pbLmOrbAtMouth,
    // signature-moves.js; the orb's radius is (3 + 9 * orb) * scale), and is let go from there.
    find: 'f=()=>{let P=e.pt("center");return{x:P.x+Math.cos(e.ang)*22*e.scale,y:P.y-6*e.scale}}',
    replace: 'f=()=>pbLmOrbAtMouth(e,e.ang,(3+9*Math.min(1.3,r.orb))*Math.max(1,e.scale),e.anim==="RearUp")',
  },
];
