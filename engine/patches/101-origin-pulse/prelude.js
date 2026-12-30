// Engine patch 101-origin-pulse: Kyogre's Origin Pulse is beams, not threads. The engine drew each of its "countless beams" as a line
// 5 px wide; in the anime (Evolutions 6, episode 1223) they are broad shafts of white and cyan light that leave a point of light by
// Kyogre's body narrow and widen all the way to their blunt, ragged ends. When they fly, whom they hit and how hard is the engine's.

/** Half a beam's width where it starts and at its end, px. */
const PB_OP_HALF = [2.5, 9];
/** Its layers, outside in: [share of its width, colour, alpha]. */
const PB_OP_LAYERS = [
  [1.6, [20, 80, 255], 0.35],
  [1, [70, 190, 255], 0.75],
  [0.62, [225, 250, 255], 1],
];

/**
 * One beam, from ray.x0, ray.y0 to (x, y), where its end has got to; light is added to what is there.
 * @param {number} alpha
 * @param {Function} glow  the engine's soft glow
 */
function pbOpDrawBeam(ctx, ray, x, y, alpha, glow) {
  const long = Math.hypot(x - ray.x0, y - ray.y0);
  if (alpha <= 0.01 || long < 2) return;
  ctx.save();
  ctx.translate(ray.x0, ray.y0);
  ctx.rotate(Math.atan2(y - ray.y0, x - ray.x0));
  for (const [share, [r, g, b], a] of PB_OP_LAYERS) {
    const [near, far] = PB_OP_HALF.map((half) => half * share * (0.6 + 0.4 * alpha));
    ctx.fillStyle = `rgba(${r},${g},${b},${a * alpha})`;
    ctx.beginPath();
    ctx.moveTo(0, -near);
    ctx.lineTo(long, -far);
    // (its end: a blunt head, torn into three)
    for (const [ahead, side] of [
      [0.5, -0.75],
      [0.15, -0.4],
      [0.9, 0],
      [0.15, 0.4],
      [0.5, 0.75],
    ])
      ctx.lineTo(long + far * ahead, far * side);
    ctx.lineTo(long, far);
    ctx.lineTo(0, near);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  glow(ctx, ray.x0, ray.y0, 11, [120, 205, 255], alpha);
  glow(ctx, x, y, 20, [90, 180, 255], 0.7 * alpha);
}
