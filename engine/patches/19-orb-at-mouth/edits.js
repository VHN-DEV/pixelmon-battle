// Edits of engine patch 19-orb-at-mouth (prelude.js says why): each move's gathering orb moved to where pbBallSpot (thrown
// balls, balls.js) or pbLmOrbAtMouth (beams, pulses and breaths, beams.js) puts it, and no larger on a big user than on the
// move's own species (sizes.js); Meowstic's ear effects rise from a borrower's mouth (ears.js) and Raticate's whiskers and teeth show on Raticate only (raticate.js); the site's own-species moves (own-moves.js). tools/legend-moves/probes/orb-place.js measures where an orb sits against the mouth. Each find must occur exactly once in the engine as patches 01-18 leave it
// (engine/build.js).
module.exports = [...require('./balls'), ...require('./beams'), ...require('./sizes'), ...require('./ears'), ...require('./raticate'), ...require('./own-moves')];
