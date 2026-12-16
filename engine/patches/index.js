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
    // pools name ("pbLegendMoves:Secret Sword"): Secret Sword (prelude.js); Glaciate, Diamond Storm, V-create, Oblivion Wing and
    // Thousand Arrows (signature-moves.js). Also: the engine's Luster Purge gathers its orb at Latios's mouth (edits.js).
    name: '07-legend-moves',
    summary: "Legendaries' missing signature moves (Secret Sword, Glaciate, Diamond Storm, V-create, ...), held by pbLegendMoves; Luster Purge's orb at the mouth.",
    prelude: [fileOf('07-legend-moves', 'prelude.js'), fileOf('07-legend-moves', 'signature-moves.js')],
    edits: require('./07-legend-moves/edits'),
  },
  {
    // The recall as in the anime: a beam that snakes out of the ball and snaps straight on the Pokémon, which turns to red light,
    // shrinks and runs back down the beam into the ball. The recall's length and rules are the engine's own. See prelude.js.
    name: '08-recall-beam',
    summary: 'Recall: the red beam snakes out, snaps straight on the Pokémon, and draws it back into the ball as red light.',
    prelude: [fileOf('08-recall-beam', 'prelude.js')],
    edits: require('./08-recall-beam/edits'),
  },
  {
    // Water moves redrawn after pixel-art water effects, their rules and timing kept: Whirlpool rises as a spinning water tornado
    // round the target, bursts at the end, and a low swirl stays round a trapped Pokémon; Surf's wave curls over with a
    // foaming lip that breaks as it lands. See prelude.js.
    name: '09-water-moves',
    summary: 'Whirlpool: a water tornado rises round the target, bursts, and a low swirl holds a trapped Pokémon. Surf: a curling wave whose foaming lip breaks as it lands.',
    prelude: [fileOf('09-water-moves', 'prelude.js')],
    edits: require('./09-water-moves/edits'),
  },
];
