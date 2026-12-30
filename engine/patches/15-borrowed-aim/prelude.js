// Engine patch 15-borrowed-aim: which species have hands (the rest gather the borrowed moves at the mouth, edits.js), where they
// hold Focus Blast, and the ray Focus Blast fires from a mouth, drawn as patch 07's beams are.

/**
 * Species with real hands, by national dex number: the Pokédex's body shapes with arms (PokeAPI pokemon-shape 4 "arms", 6
 * "upright", 12 "humanoid"). They gather a borrowed Flash Cannon or Focus Blast between their hands, as the move's own species
 * does; the rest (wings, quadrupeds, serpents, ...) at the mouth.
 */
const PB_HANDED_DEX = new Set(
  `4-9,26-28,31,34-36,39-40,44-45,48,54-57,61-69,74-76,80-81,88-89,93-94,96-97,104-108,112-113,115,122,124-127,141,143,149-151,
   155,158-160,173-176,180-190,192,195,199,209-210,214-217,235-242,246,248,251-254,256-257,259-260,271-272,274-275,280-282,286,
   288-289,293-297,299,302-303,306-308,311-317,325-327,331-332,335,343-344,348,352,354-356,358,360-361,371,375,377-379,383,
   385-386,390-395,400-401,406-409,424-428,433,437,439-440,443-448,453-454,459-467,474-475,477-478,480-482,484,486,489-491,
   494-496,499-502,505,511-516,518,529-534,536-539,541-542,547,553-554,559-560,562,565,568-569,571,574-576,579,588-591,605-606,
   608-613,617,619-625,631,635,641-642,644-646,648-652,654-655,657-660,669-671,674-675,677-678,682-683,685,694-697,701-702,706,
   708,719-720,727,753-754,756,760,762-763,765-766,768,775-777,783-788,795-803,806-807,809-815,817-820,839,848-849,857,859-864,
   866,875-877,880-881,884,886-887,891-895,898,903,905,907-910,912-914,920,922-923,929-930,934-937,939,945,951-952,956-959,
   974-975,979,983,985,991-993,995-998,1000,1006-1007,1009,1014-1015,1017-1018`
    .split(/[\s,]+/)
    .flatMap((range) => {
      const [from, to = from] = range.split('-').map(Number);
      return Array.from({ length: to - from + 1 }, (_, i) => from + i);
    })
);

/** Whether a fighter's species has real hands (its dex, e.g. "0448" or "0130s", read as a number). */
const pbHasHands = (f) => PB_HANDED_DEX.has(parseInt(f.spec?.dex, 10));

/** Focus Blast held by a species with hands (Charizard holds it over its head): the midpoint of its hands, pushed out the way it
 *  faces by most of the ball's radius `r`, so the ball sits before its palms and not over its chest and face. */
function pbFbBeforePalms(f, r) {
  const rh = f.pt('rh'),
    lh = f.pt('lh');
  return {
    x: (rh.x + lh.x) / 2 + Math.cos(f.ang) * r * 0.8,
    y: (rh.y + lh.y) / 2 + Math.sin(f.ang) * r * 0.5,
    behind: Math.sin(f.ang) < -0.45,
  };
}

/** The ray: its width, its bands outside in ([width share, colour, alpha], as pbLmDrawBeam takes them), its ripples' colour. */
const PB_FB_RAY = {
  width: 12,
  bands: [
    [2.6, [40, 110, 230], 0.35],
    [1.6, [120, 190, 255], 0.7],
    [0.6, [240, 250, 255], 1],
  ],
  ripple: [210, 235, 255],
  halo: [150, 210, 255],
};

/**
 * While Focus Blast's ball struggles with another attack (10-orb-clash) its user stands still, and its trail with it: a thrown ball has
 * none then, or it would hang in the air where the ball no longer is, and the ray from a mouth goes on to where the ball is pushed.
 * @param {object} o  the move's state (see pbFbDrawRay); orb: the ball
 */
function pbFbTrail({ orb, wake, mouth }) {
  if (!orb || !pbStruggling.has(orb)) return;
  if (!mouth) wake.length = 0;
  else if (wake.length) Object.assign(wake.at(-1), { x: orb.x, y: orb.y });
}

/**
 * Focus Blast fired from a mouth: a ray of blue-white aura from the ball held there (from where the ball was when the trail
 * began, once the ball is gone) to its head (the trail's last point, where the unseen thrown ball is), flaring at its head; it
 * fades as the trail fades once it has struck. The ball is drawn over it after (edits.js), hiding where they meet.
 * @param {CanvasRenderingContext2D} ctx
 * @param {{wake: {x: number, y: number, a: number}[], held: {x: number, y: number} | null, r: number}} o  the move's state: its
 *        trail from the mouth out, the ball held at the mouth and its radius
 * @param {number} t  the frame
 * @param {Function} glow  the engine's glow
 */
function pbFbDrawRay(ctx, o, t, glow) {
  const trail = o.wake,
    end = trail[trail.length - 1],
    alpha = trail[0].a,
    from = o.held && o.r > 0.4 ? o.held : trail[0];
  pbLmDrawBeam(ctx, from, end, PB_FB_RAY.width * (0.9 + 0.1 * Math.sin(t * 0.7)), PB_FB_RAY.bands, t, alpha, PB_FB_RAY.ripple);
  glow(ctx, end.x, end.y, PB_FB_RAY.width * 2.4, PB_FB_RAY.halo, 0.6 * alpha);
}
