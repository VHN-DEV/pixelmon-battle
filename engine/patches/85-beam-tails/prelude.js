// Engine patch 85-beam-tails: what is left of a beam stays at the mouth it came from.
//
// A move sets where its beam starts each tick while it fires. Once the beam is over its picture fades for some 6 to 20 ticks more from
// where it started last, and stood in the arena beside its user when that one was thrown back, flew on or walked off meanwhile. Here the
// start goes along with the user. A beam that is over strikes nobody: only the picture changes.
//
// The engine drops such a beam from its list at once; b.pbBeamTails holds it on, so that patch 39 goes on measuring it in its move's
// space. Without that the rest of the beam jumped elsewhere in the arena, whenever its user's effects are not of the usual size.

/** How long the picture of a beam that is over is followed, ticks, and a step of its user's too far to follow (it blinked away), px. */
const PB_BEAM_FADES = { ticks: 60, jump: 25 };

/** @param {object} b the engine's battle, its fighters moved, the beams that are over still in b.beams */
function pbBeamTailsFollow(b) {
  const tails = (b.pbBeamTails ||= new Map()); // beam -> where its user and its start were, and how long it is followed yet
  for (const beam of b.beams) if (beam.owner && !tails.has(beam)) tails.set(beam, { left: PB_BEAM_FADES.ticks });
  for (const [beam, was] of tails) {
    const { owner } = beam,
      [x, y] = [owner.x, owner.y - (owner.z || 0)],
      [dx, dy] = [x - was.x, y - was.y];
    if (!beam.alive) {
      if (!was.left--) {
        tails.delete(beam);
        continue;
      }
      was.stays ||= Math.hypot(dx, dy) > PB_BEAM_FADES.jump;
      // (some moves go on setting the start of a beam that is over)
      if (!was.stays && beam.x0 === was.x0 && beam.y0 === was.y0) {
        beam.x0 += dx;
        beam.y0 += dy;
      }
    }
    Object.assign(was, { x, y, x0: beam.x0, y0: beam.y0 });
  }
}
