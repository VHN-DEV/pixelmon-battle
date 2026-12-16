// Edits of engine patch 07-legend-moves: right after the engine adds its own move holder rkMoves1127 (Bya), pbAddLegendMoves (prelude.js)
// adds pbLegendMoves, the holder of this patch's moves. B is the engine's soft glow. Each find must occur exactly once (engine/build.js).
module.exports = [
  {
    find: 'Hya(ca);Bya(ca);',
    replace: 'Hya(ca);Bya(ca);pbAddLegendMoves(ca,{glow:B});',
  },
  {
    // Luster Purge (Latios): the orb gathered at its chest while it reared its head up. It now gathers a small gap in front of
    // the tip of its head: raised while it rears up (RearUp), level once it dives at the target (pbLmOrbAtMouth,
    // signature-moves.js; the orb's radius is (3 + 9 * orb) * scale), and is let go from there.
    find: 'f=()=>{let P=e.pt("center");return{x:P.x+Math.cos(e.ang)*22*e.scale,y:P.y-6*e.scale}}',
    replace: 'f=()=>pbLmOrbAtMouth(e,e.ang,(3+9*Math.min(1.3,r.orb))*Math.max(1,e.scale),e.anim==="RearUp")',
  },
];
