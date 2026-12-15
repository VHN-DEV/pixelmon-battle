// Quick chat: the phrases a player can say before (pre) and after (post) a battle. In the settings a player picks SAY_SLOTS of
// each kind to show as buttons, and may say SAY_MAX of them each time (before, then after a battle).
const PHRASES = {
    pre: [
      'Good luck! Have fun!',
      'Hello!',
      "Let's battle!",
      'Nice team!',
      'Good luck!',
      'Bring it on!',
      'Go easy on me!',
      "I'm new here!",
      "Let's go!",
      'Ready!',
    ],
    post: [
      'GG',
      'Good fight!',
      'Well played!',
      'Close one!',
      'Nice moves!',
      'That was fun!',
      'Thanks!',
      "You're good!",
      'Wow!',
      'See you next time!',
    ],
  },
  SAY_SLOTS = 4;
/**
 * The phrases a player picked for one kind, as indexes into PHRASES[kind]: the saved picks when they are valid (whole numbers in
 * range, no repeats, at most SAY_SLOTS), otherwise the first SAY_SLOTS phrases.
 */
function sayPicks(savedPicks, kind) {
  const phraseCount = PHRASES[kind].length,
    saved = Array.isArray(savedPicks?.[kind]) ? savedPicks[kind] : [],
    picks = [...new Set(saved.filter((index) => Number.isInteger(index) && index >= 0 && index < phraseCount))].slice(0, SAY_SLOTS);
  return picks.length ? picks : [...Array(SAY_SLOTS).keys()];
}
const SAY_MAX = 2,
  /** Quick chat is off in practice and tower battles, and in Battle Royale. */
  sayAllowed = (mode, format) => mode !== 'practice' && mode !== 'tower' && format !== 'royale';
export { PHRASES, SAY_MAX, SAY_SLOTS, sayAllowed, sayPicks };
