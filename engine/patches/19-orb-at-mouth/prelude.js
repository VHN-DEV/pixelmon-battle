// Engine patch 19-orb-at-mouth: where the engine's own gathering orbs sit. Each move is drawn for one species and borrowed by
// many others (gyarados:Hyper Beam by about a thousand), so an orb placed for the first one's body (its tail, a cannon, over its
// head) floated off the rest. As in the anime, a thrown ball (Shadow Ball, Energy Ball, ...) gathers between the hands of a
// species with real hands and just in front of the mouth otherwise, and a beam or breath gathers in front of the mouth. The
// move's own species keeps body parts it was drawn for (Blastoise's cannons, Pikachu's tail), but nothing gathers over a head.

/** Where a thrown ball of radius r gathers on fighter f. A species with real hands (pbHasHands, patch 15) holds it before its
 *  palms: its near edge a little ahead of the midpoint of its hands the way it faces, so even a ball larger than its body (some
 *  moves scale theirs by the user's height) stays off its face. Any other gathers it just in front of the tip of its head the
 *  way it faces (pbLmOrbAtMouth, patch 07, not raised: a gathering head is not thrown back). */
function pbBallSpot(f, r) {
  if (!pbHasHands(f)) return pbLmOrbAtMouth(f, f.ang, r, false);
  const rh = f.pt('rh'),
    lh = f.pt('lh'),
    ahead = r + 2;
  return {
    x: (rh.x + lh.x) / 2 + Math.cos(f.ang) * ahead,
    y: (rh.y + lh.y) / 2 + Math.sin(f.ang) * ahead * 0.5,
    behind: Math.sin(f.ang) < -0.45,
  };
}

/** Whether fighter f is of the species with national dex number dex, in any form: the species a move was drawn for keeps the
 *  body parts it gathers at (a cannon, a horn, a tail). */
function pbIsSpecies(f, dex) {
  return parseInt(f.spec?.dex, 10) === dex;
}

/** The points Blastoise's moves fire from, given as cannons (its cannons, or on another species its hands): kept on Blastoise;
 *  on any other species as many points, all just in front of its mouth (an orb of radius r there), so a move that fires one
 *  pulse from each still fires as many. */
function pbCannonsOrMouth(f, cannons, r) {
  if (pbIsSpecies(f, 9)) return cannons;
  const mouth = pbLmOrbAtMouth(f, f.ang, r, false);
  return cannons.map(() => ({ x: mouth.x, y: mouth.y }));
}

/** Where the fangs of a biting move drawn for Raticate's muzzle (its long front teeth glowing as it charges) hang from on a
 *  borrower: just inside the tip of its head the way it faces, where its mouth is. */
function pbFangSpot(f) {
  return pbLmOrbAtMouth(f, f.ang, -2 - 1.5 * f.scale, false);
}
