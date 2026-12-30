// Engine patch 97-lucario-moves: Lucario plays its moves in the poses of XxAlexsmashxX's sheet "Lucario SSF2" (patch 25-sheet-art;
// tools/sprites/lucario-smash.js): the engine's own playing, acted out (acted-looks.js). The sheet draws no effects, and the engine
// drew most of those of its moves for Lucario itself: they stay as they are. What it fires leaves its paws, as in the anime: it gathers
// the ball between them, at its hip or, a large one, before it, and thrusts both palms at the target. Alternate Lucario has the poses in
// its colours; Mega Lucario, of another body, plays the engine's.
//
// Between its moves it fights up close in the sheet's poses too (basic-attacks.js).

/** @type {Object<string, PbOwnLook>}  its looks by move (patch 54, PB_OWN_LOOKS) */
const PB_LC_LOOKS = {};
PB_OWN_LOOKS['0448'] = PB_LC_LOOKS;
