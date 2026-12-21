// Engine patch 27-hydro-pump-clash: every Hydro Pump struggles against a beam it meets.
//
// The engine clashes beams of its own list (b.beams, made by x5). Most of its Hydro Pumps are such beams; four are only drawn, and pass
// through the foe's beam: Ludicolo's, Greninja's, Kyogre's and Wailord's (Pelipper's, the one most Pokémon use, has the engine's own beam
// since its version of 2026-12-21). Their jets are now each
// backed by a beam (edits.js), so they clash like the others (patch 04-beam-clash; with a ball, patch 10-orb-clash). They keep their
// own drawing: where the jet starts, which way it points and how far it reaches are read from its beam, so that in a clash it ends where
// the two meet, also while the clash holds its user still.

/**
 * Backs a drawn jet with a beam.
 * @param {object} jet  the move's drawing state. From now on its mouth (mx, my; or x0, y0), angle (ang), length (len), end (x1, y1) and
 *   share of the way to its target (run) are the beam's
 * @param {object} beam  the engine's beam (x5)
 * @param {(beam: object) => number} visible  its length up to whatever stops it (the engine's V1)
 * @returns {object} the beam
 */
function pbJetBeam(jet, beam, visible) {
  const shared = (key) => ({ get: () => beam[key], set: (value) => (beam[key] = value) });
  Object.assign(beam, { x0: jet.mx, y0: jet.my, ang: jet.ang });
  Object.defineProperties(jet, {
    mx: shared('x0'),
    my: shared('y0'),
    x0: shared('x0'),
    y0: shared('y0'),
    ang: shared('ang'),
    len: { get: () => visible(beam) + (jet.cut || 0) }, // (Pelipper's is measured from `cut` px behind the mouth)
    x1: { get: () => beam.x0 + Math.cos(beam.ang) * visible(beam) },
    y1: { get: () => beam.y0 + Math.sin(beam.ang) * visible(beam) },
    run: { get: () => Math.min(1, visible(beam) / beam.block) },
  });
  return beam;
}

/** A tick of the jet: it shoots `step` px on, up to what it strikes or its full length, `reach` px from its mouth. */
function pbJetFlow(beam, reach, step) {
  beam.len = Math.min(beam.maxLen, beam.len + step);
  beam.block = reach;
}
