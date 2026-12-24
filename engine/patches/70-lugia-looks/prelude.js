// Engine patch 70-lugia-looks: six moves Lugia has from other Pokémon, drawn for it with the effects and the poses of its Smash sheet
// (patch 21-lugia-moves: PB_LS_FX, public/assets/fx/lugia-smash.png). As the engine draws them they did not suit it: made for somebody
// small, for somebody else's colours, or with Lugia standing still.
//
// None of them is new: each is a look of its own (PB_LS_LOOKS, patch 54) of the move, with the move's own name, power, range, cooldown and
// effects; for everybody else the move stays as it was. Shadow Lugia and the shiny ones have them too.
//
//   it flies into the target (rush-looks.js)
//     Dragon Rush   it roars, spins up in violet light and drills at the target behind the sheet's shock front.
//     Brave Bird    it climbs on heavy wingbeats, folds its wings and drills down at the target, blue fire streaming off it.
//   from afar (cast-looks.js)
//     Thunder Wave  it rears back and cracks a lash of golden lightning at the target, which it winds round.
//     Water Pulse   a ball of water grows at its beak and streams at the target, sending out rings, and more where it bursts.
//     Hurricane     its wings raise a white whirlwind round the target, as high as itself, that carries it round and throws it out.
//     Reflect       a wall of golden glass, the sheet's "Guarding" panel, stands up before it.
//
// Its other moves keep the engine's looks. Where the new moves of patch 21 use the same pieces, these differ in colour, size and course.

/** Colours of its particles: from the first tick of one to its last. */
const PB_LS_STOPS = {
  gold: [[0, [255, 255, 255], 1], [0.4, [255, 226, 130], 1], [1, [230, 150, 40], 0]],
  storm: [[0, [255, 255, 255], 0.95], [0.5, [196, 230, 250], 0.85], [1, [110, 160, 215], 0]],
}; // prettier-ignore

/** Lugia's looks of moves, by the moves' names. */
const PB_LS_LOOKS = {
  'Dragon Rush': pbLsDragonRush,
  'Brave Bird': pbLsBraveBird,
  'Thunder Wave': pbLsThunderWave,
  'Water Pulse': pbLsWaterPulse,
  Hurricane: pbLsHurricane,
  Reflect: pbLsReflect,
};
PB_OWN_LOOKS['0249'] = PB_LS_LOOKS;
