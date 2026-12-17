// Engine patch 15-borrowed-aim: the ray Focus Blast fires from a mouth (edits.js), drawn as patch 07's beams are.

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
