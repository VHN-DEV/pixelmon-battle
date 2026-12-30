// Engine patch 14-kyogre-hydro-pump: the charge of Kyogre's Hydro Pump (the engine's WMe) drawn as a whirlpool at its mouth. The
// move's rules, timing and sounds stay the engine's own; edits.js says what else the patch changes.
//
// The engine gathered the water in five thick strands spiralling from the pool round Kyogre's body into a flat disc with a few arcs,
// laid over the head. Now, as the user remembers the anime, the orb is a vortex that draws the water in:
//   core    a ball of water seen face on: bands winding into a bright eye, a dark rim, a highlight up and back, shade down and front;
//   arms    spiral arms round it, turning round the axis the jet will fire along and winding inward, reaching further as it grows;
//   drops   drops drawn in along the arms;
//   spout   a thin waterspout twisting up into it from the pool under the mouth, a ring of foam where it leaves the water.
// It sits a small gap in front of the mouth (pbLmOrbAtMouth, patch 07). It is drawn in pixels (pbWaterPixels) in PB_WATER's colours
// (patch 09), as the sprites are.

/**
 * The vortex: core radius with no / full charge (times the user's size, at least 1); the arms' reach in core radii (no / full
 * charge); how much the arms' disc is narrowed along the way the user faces (it turns round the axis the jet will fire along, so
 * seen from the side it is a tall ellipse and does not reach back over the head); how fast the arms turn (radians a frame, for the
 * three of them together) and how tightly they wind; drops and spout strands.
 */
const PB_KYOGRE_VORTEX = { core: [1, 13], reach: [1.4, 2.1], squash: 0.55, spin: 0.3, twist: 1.5, drops: 16, strands: 3 };

/** The arms fade outward in three steps: their alpha near the core, half way, at the tips. */
const PB_KYOGRE_ARM_ALPHA = [0.95, 0.7, 0.4];

/** How the vortex's pixels are drawn ([colour, alpha] by shade, as pbWaterPixels draws them). */
const PB_KYOGRE_VORTEX_STYLES = {
  edge: [PB_WATER.edge, 1],
  deep: [PB_WATER.deep, 1],
  mid: [PB_WATER.mid, 1],
  light: [PB_WATER.light, 1],
  foam: [PB_WATER.foam, 1],
  ...Object.fromEntries(
    PB_KYOGRE_ARM_ALPHA.flatMap((alpha, step) => [
      [`armEdge${step}`, [PB_WATER.deep, alpha]],
      [`armLight${step}`, [PB_WATER.light, alpha]],
      [`armFoam${step}`, [PB_WATER.foam, alpha]],
    ]),
  ),
};

/** How the spout's pixels are drawn: its front light with running foam, its back deep and half clear. */
const PB_KYOGRE_SPOUT_STYLES = {
  back: [PB_WATER.deep, 0.45],
  front: [PB_WATER.light, 0.9],
  foam: [PB_WATER.foam, 0.95],
};

/**
 * Draws the charge of Kyogre's Hydro Pump on frame `t` in front of the user's mouth: `orb` (0..1) grows the whirlpool, `rise` (0..1)
 * raises the spout from the ground into it. `scale` is the user's size.
 */
function pbKyogreVortex(ctx, t, user, orb, rise, scale) {
  const V = PB_KYOGRE_VORTEX;
  const core = (V.core[0] + (V.core[1] - V.core[0]) * orb) * Math.max(1, scale * 0.6);
  const reach = core * (V.reach[0] + (V.reach[1] - V.reach[0]) * orb);
  const at = pbLmOrbAtMouth(user, user.ang, core, false);
  if (rise > 0.02) pbKyogreSpout(ctx, t, at, { x: at.x, y: user.y + 2 }, core, rise);
  if (orb <= 0.02) return;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const glow = ctx.createRadialGradient(at.x, at.y, 0, at.x, at.y, reach);
  glow.addColorStop(0, `rgba(120,200,255,${0.3 * orb})`);
  glow.addColorStop(1, 'rgba(120,200,255,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(at.x - reach, at.y - reach, reach * 2, reach * 2);
  ctx.restore();

  // The arms' disc: `ax` along the way the user faces (narrowed by squash), `ay` across it.
  const fx = Math.cos(user.ang), fy = Math.sin(user.ang);
  const pixels = pbWaterPixels(), turn = V.spin * t;
  const armStep = (d) => Math.min(2, Math.floor(((d - core) / (reach - core)) * 3));
  for (let y = Math.floor(at.y - reach); y <= Math.ceil(at.y + reach); y++)
    for (let x = Math.floor(at.x - reach); x <= Math.ceil(at.x + reach); x++) {
      const dx = x + 0.5 - at.x, dy = y + 0.5 - at.y, d = Math.hypot(dx, dy);
      if (d <= core) {
        pixels.add(pbKyogreCoreShade(dx, dy, d, Math.atan2(dy, dx), core, t), x, y);
        continue;
      }
      const ax = (dx * fx + dy * fy) / V.squash, ay = dy * fx - dx * fy, disc = Math.hypot(ax, ay);
      if (disc > reach) continue;
      // An arm's crest is where 3 * (angle - twist * ln(disc / core)) - turn is a whole turn: as `turn` grows it moves inward.
      const along = (disc - core) / (reach - core);
      const crest = Math.cos(3 * (Math.atan2(ay, ax) - V.twist * Math.log(disc / core)) - turn);
      const edge = 0.05 + 0.6 * along;
      if (crest <= edge - 0.18) continue;
      const shade = crest < edge ? 'armEdge' : crest > edge + 0.3 ? 'armFoam' : 'armLight';
      pixels.add(shade + armStep(disc), x, y);
    }
  // Drops ride the arms inward from their tips: on an arm's spiral, turning with it, closing on the core as `fall` goes 0 → 1.
  for (let i = 0; i < V.drops; i++) {
    const fall = (t * 0.03 + pbWaterHash(i * 7 + 1)) % 1, d = reach - (reach - core * 0.8) * fall;
    if (d <= core) continue;
    const angle = pbWaterHash(i * 13 + 5) * Math.PI * 2 + V.twist * Math.log(d / core) + turn / 3;
    const ax = Math.cos(angle) * d * V.squash, ay = Math.sin(angle) * d;
    pixels.add(`armFoam${armStep(d)}`, Math.round(at.x + ax * fx - ay * fy), Math.round(at.y + ax * fy + ay * fx));
  }
  pixels.draw(ctx, PB_KYOGRE_VORTEX_STYLES, Math.min(1, orb * 4));
}

/** The shade of a pixel of the vortex's core, (dx, dy) from its centre, `d` away at `angle`. */
function pbKyogreCoreShade(dx, dy, d, angle, core, t) {
  // Just begun, it is a bright drop: too small for a rim and bands.
  if (core < 3) return d < core * 0.5 ? 'foam' : 'light';
  if (d > core - 1.1) return 'edge';
  const r = d / core;
  if (r < 0.22) return 'foam';
  // Bands winding into the eye, turning faster than the arms; light from up and back (up-left on screen, -dx - dy).
  const band = Math.cos(3 * (angle - 1.2 * Math.log(r)) - 0.35 * t), lit = -(dx + dy) / (Math.SQRT2 * core);
  if (lit > 0.5 && r > 0.45 && r < 0.85 && band > -0.2) return 'foam';
  const shade = band > 0.5 ? 'light' : band > -0.2 ? 'mid' : 'deep';
  return lit < -0.55 && shade === 'mid' ? 'deep' : shade;
}

/**
 * A waterspout from `foot` (on the ground) up to the vortex at `top`: strands twisting round its axis, shown from the ground up to
 * `rise` of its height, and a ring of foam on the water round its foot.
 */
function pbKyogreSpout(ctx, t, top, foot, core, rise) {
  const height = foot.y - top.y;
  if (height < 4) return;
  const pixels = pbWaterPixels(), base = core * 0.6 + 2, steps = Math.ceil(height * 2);
  for (let strand = 0; strand < PB_KYOGRE_VORTEX.strands; strand++) {
    const start = (strand / PB_KYOGRE_VORTEX.strands) * Math.PI * 2;
    for (let k = 0; k <= steps * Math.min(1, rise); k++) {
      const u = k / steps, turn = start + u * 3.5 - t * 0.3, radius = base + (core * 0.4 - base) * u;
      const x = foot.x + (top.x - foot.x) * u + Math.cos(turn) * radius;
      const y = foot.y + (top.y - foot.y) * u + Math.sin(turn) * radius * 0.3;
      // Its front is the near side (sin > 0, lower on screen); foam runs up it in dashes.
      const front = Math.sin(turn) > 0, width = front ? (u < 0.6 ? 3 : 2) : 1;
      const shade = !front ? 'back' : (((u * 5 - t * 0.08 + strand * 0.37) % 1) + 1) % 1 < 0.3 ? 'foam' : 'front';
      pixels.add(shade, Math.round(x - width / 2), Math.round(y), width);
    }
  }
  for (let k = 0; k < 24; k++) {
    if (k % 3 === 0) continue;
    const angle = (k / 24) * Math.PI * 2 + t * 0.2;
    pixels.add('foam', Math.round(foot.x + Math.cos(angle) * (base + 2)), Math.round(foot.y + Math.sin(angle) * (base + 2) * 0.35));
  }
  pixels.draw(ctx, PB_KYOGRE_SPOUT_STYLES, Math.min(1, rise * 1.5));
}

/** Where a whale blows: the top of Kyogre's head on screen, three quarters of the way from its middle to its mouth, in the frame it is in. */
function pbKyogreBlowhole(f) {
  const a = f.anim_(f.anim),
    t = f.frameIndex(),
    row = f.dir < a.rows ? f.dir : 0,
    points = a.offs?.[row]?.[t];
  const mouth = f.pt('head'),
    middle = f.pt('center'),
    x = middle.x + (mouth.x - middle.x) * 0.75;
  const px = points?.head && points.center && a.sheet ? pbLmPixels(a.sheet) : null;
  if (!px) return { x, y: mouth.y - 2 };
  const column = t * a.w + Math.round(points.center.x + (points.head.x - points.center.x) * 0.75);
  let top = 0;
  while (top < points.head.y && px.data[((row * a.h + top) * px.width + column) * 4 + 3] < 100) top++;
  return { x, y: mouth.y + (top - points.head.y) * f.sy * f.scale + 2 };
}
