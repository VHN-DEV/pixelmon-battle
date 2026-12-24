// Engine patch 75-new-own-looks: the looks of their own that the site drew for Beedrill, Ninetales, Swoobat and others (its releases w2
// and w4) keep the rules of the move they are a look of. See edits.js.

/**
 * The engine's Dragon Tail rule: the Pokémon hit is dragged out and another of its team comes in. Only its first Dragon Tail had it.
 * @param {boolean} guarded  the foe's Guard was up when the blow landed: it takes the hit but stops the drag
 */
function pbDragOut(b, user, foe, guarded) {
  if (guarded || foe.fainted) return;
  Object.assign(foe, {
    vz: Math.max(foe.vz || 0, 2.4),
    rkDragOut: b.tick,
    rkDragBy: user,
    rkDragUse: user.lastUsed?.['Dragon Tail'],
  });
}
