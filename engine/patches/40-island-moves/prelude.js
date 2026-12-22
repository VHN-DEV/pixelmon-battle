// Engine patch 40-island-moves: on Royale's island every Pokémon uses its own moves.
//
// There the engine gave a Pokémon another's move of the same name (or type) wherever the text of its own had ".W" or ".H" in it: one
// that measures the arena would be laid over the whole island, 32000 a side. But of the 143 moves it took away, 82 only had a width or a
// height of their own, 41 only looked whether they had come to the arena's edge, and Charizard's Flamethrower came out purple. Now none
// is taken away: the few that do lay themselves over the arena (waves, rain, mist, spikes) take the ground round their user for it.
//
// The engine also draws some moves through a layer as large as the arena. A browser draws nothing on one as large as the island, so
// those were not seen there. On the island a layer covers what is in view.

/** How much ground a field-wide move takes on the island: battle units, a battle's arena (landscape). */
const PB_ISLAND_FIELD = { w: 440, h: 300 };
/** A wave's ends are out of view: past the arena's edge, or on the island this much further out (a share of its length, battle units). */
const PB_ISLAND_WAVE = 1.4;
const PB_ISLAND_WAVE_ENDS = 40;
/** What is in view on the island is taken in steps of this many battle units, so that a layer is not made anew at each zoom. */
const PB_VIEW_STEP = 128;

/**
 * The arena as a field-wide move sees it: all of it, or on Royale's island the ground round `at`.
 * @param {object} battle
 * @param {{ x: number, y: number }} at
 * @returns {object}  { x0, y0, x1, y1, w, h, corners }, with
 *   half: half the length of a wave across it; bounds: how far one goes that comes from the side; wide: the camera's view of it
 *   (battle.camWide)
 */
function pbFieldRound(battle, at) {
  const w = battle.island ? PB_ISLAND_FIELD.w / pbSpace : battle.W,
    h = battle.island ? PB_ISLAND_FIELD.h / pbSpace : battle.H,
    x0 = battle.island ? at.x - w / 2 : 0,
    y0 = battle.island ? at.y - h / 2 : 0,
    x1 = x0 + w,
    y1 = y0 + h,
    ends = PB_ISLAND_WAVE_ENDS / pbSpace;
  return {
    x0,
    y0,
    x1,
    y1,
    w,
    h,
    corners: [
      [x0, y0],
      [x1, y0],
      [x0, y1],
      [x1, y1],
    ],
    half: Math.hypot(w, h) * 0.65 * (battle.island ? PB_ISLAND_WAVE : 1),
    bounds: battle.island ? { minX: x0, minY: y0 - ends, maxX: x1, maxY: y1 + ends } : battle.bounds,
    wide: { x: x0 + w / 2, y: y0 + h / 2, l: w / 2 - 30, t: h / 2 + 10, b: h / 2 - 20 },
  };
}

/** The part of the arena worth drawing on, { x, y, w, h }: all of it, or on Royale's island what is in view (battle.rkView). */
function pbSeenArea(battle) {
  if (!battle.island) return { x: 0, y: 0, w: battle.W, h: battle.H };
  const { x0, y0, x1, y1 } = battle.rkView,
    /** From a step at or before `from`, over `to` whatever part of a step `from` is at. */
    span = (from, to) => [
      Math.floor(from / pbSpace / PB_VIEW_STEP) * PB_VIEW_STEP,
      (Math.ceil((to - from) / pbSpace / PB_VIEW_STEP) + 1) * PB_VIEW_STEP,
    ],
    [x, w] = span(x0, x1),
    [y, h] = span(y0, y1);
  return { x, y, w, h };
}
