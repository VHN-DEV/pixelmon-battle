// Floating Pokémon, as in the anime: the ones that drift above the ground instead of walking on it (the Gastly line, Magnemite,
// Porygon, Bronzor, the lake trio, the Tapus, Unown…) and the winged ones that are always in the air (Zubat, Venomoth, Cutiefly…)
// are lifted off the ground and bob there. Only their look: one that floats here but is not Flying-type and has no Levitate is
// still hit by Ground moves, as in the games (Earthquake on Magnemite).
// The engine already flies or lifts the ones it gives `flies`, `soar` or `hover` (birds, Mew, Rayquaza…); they are left as they are.
// Used by main.js: installHover at the battle's start (its tick every frame).

/** National Pokédex numbers of the species that float, in every form. */
const FLOATERS = new Set([
  // ghosts and spirits
  92, 93, 200, 429, 353, 355, 477, 425, 478, 562, 592, 593, 608, 609, 679, 680, 681, 708, 854, 855, 885, 886, 1012, 1013,
  // gas, magnets, machines and stones
  81, 82, 462, 109, 110, 137, 233, 474, 343, 344, 337, 338, 374, 375, 436, 437, 479, 599, 600, 601, 602, 603, 604, 707, 774, 989,
  // psychic and mythical floaters
  150, 151, 201, 251, 358, 433, 362, 292, 455, 380, 381, 385, 386, 480, 481, 482, 488, 491, 494, 577, 578, 579, 720, 785, 786, 787,
  788, 789, 790, 792, 793, 798, 800, 803, 804, 890, 898, 955,
  // always on the wing
  12, 15, 41, 42, 169, 49, 165, 166, 193, 267, 269, 313, 314, 329, 414, 415, 416, 527, 714, 742, 743, 797, 873,
]);

/** Single forms that float when the species' other forms stand: Giratina's Origin Forme, Meloetta's Aria Forme. */
const FLOATING_FORMS = new Set(['0487o', '0487-0001', '0487-0003', '0648']);

/** How high they float (the engine's own floaters: Mew 10, Castform 10, Claydol 8; a flier cruises at 15). */
const HOVER_HEIGHT = 12;

/** @param {string} dex a spec's sprite id ('0479', '0479-0002', '0094m') */
export const floats = dex => FLOATING_FORMS.has(dex) || FLOATERS.has(parseInt(dex, 10));

/**
 * Lifts the floaters as they come out (and as they change form: a new spec).
 * @param {object} b the engine's battle
 * @returns {{ tick: () => void }} tick: once per engine tick
 */
export function installHover(b) {
  const seen = new WeakSet();
  function tick() {
    for (const f of b.fighters) {
      const spec = f?.spec;
      if (!spec || seen.has(spec)) continue;
      seen.add(spec);
      if (spec.dex && !spec.flies && !spec.soar && !spec.hover && floats(spec.dex)) spec.hover = HOVER_HEIGHT;
    }
  }
  return { tick };
}
