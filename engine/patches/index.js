// Pixelmon Battle's changes to the PB Ranked engine, applied in this order by engine/build.js to engine/pb-ranked/engine.bundle.js.
//
// A patch is { name, summary, prelude?, edits }:
// - prelude: files of readable code put at the top of the engine, before its own code (the patch's helpers and data);
// - edits: [{ find, replace }] in the engine's minified code, each find occurring exactly once when it is applied. They name the
//   engine's minified functions (FDa, Gi2, ...), so a new version of the PB Ranked engine means checking every patch again.
//
// To change the engine: add a patch (or edit one) here, never engine/pb-ranked/. The dev server rebuilds the engine on the next load.
const path = require('node:path');

const fileOf = (...parts) => path.join(__dirname, ...parts);

module.exports = [
  {
    name: '01-asterra-rename',
    summary: "The adventure's region is called Asterra, not Hollen: the region's arena flag and fields, and its texts.",
    edits: require('./01-asterra-rename/edits'),
  },
  {
    name: '02-mon-size',
    summary: 'Every Pokémon is drawn at its real height on one scale (1.7 m = 36 px, giants compressed), trainers to match.',
    prelude: [fileOf('02-mon-size', 'heights.js'), fileOf('02-mon-size', 'prelude.js')],
    edits: require('./02-mon-size/edits'),
  },
  {
    name: '03-held-gimmicks',
    summary: 'Each Pokémon holds its own Mega Stone, Orb or Max Soup, used once; Primal Kyogre / Groudon; any number of legends.',
    prelude: [fileOf('03-held-gimmicks', 'prelude.js')],
    edits: require('./03-held-gimmicks/edits'),
  },
  {
    // Beams: beam-looking moves in PB_BEAMY whose animation only draws (no x5 beam) fire pbBeam, a real beam in their type's colour,
    // when the foe is firing or charging a beam at them (pbFiringAt); a foe already mid such a move that has not hit yet is switched to
    // pbBeam too (pbConvert), and Ice Beam / Dragon Pulse take their "beam" variant then. Otherwise a move keeps its own animation.
    // Clashes (ranked battles, b.rk, only): while a fighter's beam is in a clash (resolveClashes marks its owner pbClashAt), its move runs
    // every other tick, at most 90 held ticks a move, so a beam struggle lasts up to about 1.5 s longer. A clash starts where the two
    // beams really meet; its point is pulled to the middle over its first 30 ticks and sways back and forth; both beams are drawn aimed
    // at it; the side offset allowed is 34 (60 to keep a clash going); when it ends the winning beam advances 14 a tick from the clash
    // point. pbClashVis draws the contact point: a white-hot pulsing core in a two-tone bloom, a flare sheet across the beams, crawling
    // arcs, shockwave rings and dust; fire against water or ice sends steam rising (clashFx's own steam rises too).
    name: '04-beam-clash',
    summary: 'Beam-looking moves fire real beams against a beam, and beams that meet clash in a longer back-and-forth struggle.',
    edits: require('./04-beam-clash/edits'),
  },
  {
    // Rayquaza's Dragon Ascent as in the anime: it climbs, an aura runs down its body, it turns and dives straight as a spear with a
    // comet streak, passes through and curves to a stop. Its rules and numbers are the engine's own. See prelude.js.
    name: '05-dragon-ascent',
    summary: "Rayquaza's Dragon Ascent: climb, aura, a spear-straight comet dive through the target, a curving stop.",
    prelude: [fileOf('05-dragon-ascent', 'prelude.js')],
    edits: require('./05-dragon-ascent/edits'),
  },
  {
    name: '06-shiny-forms',
    summary: "A shiny fighter's set of shiny dex ids is kept on it (rkShinyDex), so the forms the page runs show shiny too.",
    edits: require('./06-shiny-forms/edits'),
  },
  {
    // Legendaries' signature moves the engine lacks, in its own procedural style, held by a hidden species, pbLegendMoves, that move
    // pools name ("pbLegendMoves:Secret Sword"). Keldeo's Secret Sword: a blade of light from its horn, a charge, one sweeping cut.
    name: '07-legend-moves',
    summary: "Legendaries' missing signature moves (Keldeo's Secret Sword), held by the hidden species pbLegendMoves.",
    prelude: [fileOf('07-legend-moves', 'prelude.js')],
    edits: require('./07-legend-moves/edits'),
  },
];
