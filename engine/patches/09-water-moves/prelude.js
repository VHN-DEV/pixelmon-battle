// Engine patch 09-water-moves: Whirlpool drawn as a water tornado. Its rules, timing and sounds stay the engine's own; only the
// pictures change.
//
// Whirlpool (the engine's DCe). The engine drew a flat whirlpool on the ground under the target. Now, where the wave reaches the
// target, a water tornado rises around it, as in a pixel-art tornado effect:
//   1. rise     from a splash at the target's feet a funnel grows up (narrow foot, flared skirt, wide mouth), spinning
//   2. spin     spiral bands run round it, a ring of white foam churns on its mouth, spray flies off; its front has gaps so the
//               trapped Pokémon shows through
//   3. burst    when the move ends the funnel sinks and bursts: blobs and drops of water thrown out, falling, a splash ring
//   4. hold     while the target stays trapped (ranked battles: about 10 s) a low swirl of water keeps spinning round it
// The engine draws its whirlpool in two parts, "floor" (on the ground layer, behind fighters) and "lip" (just in front of the
// target): the tornado's back wall and the inside of its mouth go in the floor, its front wall and foam in the lip.
// The edits (edits.js) make Whirlpool draw with pbWhirlTornado / pbWhirlCollar and end with pbWhirlBurst.

/** Water colours [r, g, b]: deep to foam, as in the tornado sprite sheet. */
const PB_WATER = {
  edge: [12, 38, 92],
  inner: [12, 44, 96],
  shadow: [16, 60, 124],
  deep: [24, 82, 170],
  mid: [44, 132, 220],
  light: [112, 196, 250],
  foam: [228, 248, 255],
};

/** Particle colour ramps (the engine's fx stops: [position, [r, g, b], alpha]). */
const PB_WATER_STOPS = {
  drop: [[0, [234, 252, 255], 1], [0.4, [140, 214, 255], 1], [1, [30, 96, 176], 0.2]],
  foam: [[0, [255, 255, 255], 1], [0.6, [200, 240, 255], 0.8], [1, [140, 214, 255], 0]],
  steam: [[0, [255, 255, 255], 0.2], [0.15, [255, 255, 255], 0.75], [0.5, [244, 248, 250], 0.45], [1, [232, 238, 242], 0]],
};

/** A stable 0..1 hash of an integer, for flicker and spray in drawing code (which must not use the battle's random numbers). */
const pbWaterHash = (n) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

/**
 * Pixels collected by shade and drawn in one fill per shade. Runs of one shade along a row are one rect, which keeps a
 * tornado of some thousand pixels to a few hundred rects.
 */
function pbWaterPixels() {
  const runs = new Map();
  return {
    /** A run of `w` pixels from (x, y). */
    add(shade, x, y, w = 1) {
      if (w <= 0) return;
      if (!runs.has(shade)) runs.set(shade, []);
      runs.get(shade).push(x, y, w);
    },
    /** Draws every shade: `styles` maps a shade to [colour, alpha]. */
    draw(ctx, styles, alpha) {
      for (const [shade, list] of runs) {
        const [color, a] = styles[shade];
        if (a * alpha <= 0.01) continue;
        ctx.globalAlpha = Math.min(1, a * alpha);
        ctx.fillStyle = `rgb(${color[0]},${color[1]},${color[2]})`;
        ctx.beginPath();
        for (let i = 0; i < list.length; i += 3) ctx.rect(list[i], list[i + 1], list[i + 2], 1);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    },
  };
}

/** How the front wall's shades are drawn: its deep bands are thin and its body half clear, so the Pokémon inside shows through. */
const PB_WHIRL_FRONT = {
  edge: [PB_WATER.edge, 0.9],
  0: [PB_WATER.deep, 0.18],
  1: [PB_WATER.mid, 0.5],
  2: [PB_WATER.light, 0.72],
  3: [PB_WATER.foam, 0.92],
};
/** How the back wall, the inside of the mouth and the ground splash are drawn. */
const PB_WHIRL_BACK = {
  0: [PB_WATER.shadow, 0.6],
  1: [PB_WATER.deep, 0.6],
  inner: [PB_WATER.inner, 0.8],
  2: [PB_WATER.light, 0.8],
  3: [PB_WATER.foam, 0.9],
};

/**
 * A water tornado on (x, y), in the engine's whirlpool drawing call: (ctx, x, y, radius, k, frame, part, scale).
 * @param {number} radius  its mouth's half-width at full size (battle units)
 * @param {number} k  0..1: grows with it (rising from a splash), shrinks with it (sinking)
 * @param {number} frame  the battle's frame count, for the spin
 * @param {'floor'|'lip'} part  the back wall (ground layer) or the front wall (in front of the target)
 * @param {number} ratio  its height over its radius
 */
function pbWhirlDraw(ctx, x, y, radius, k, frame, part, ratio) {
  if (k <= 0.02 || radius < 1) return;
  const grow = 1 - (1 - Math.min(1, k)) ** 2, height = Math.max(2, radius * ratio * grow), front = part !== 'floor';
  const widthAt = (v) => radius * (0.4 + 0.6 * grow) * (0.24 + 0.86 * v ** 1.4 + 0.32 * Math.max(0, 1 - v / 0.12));
  const swayAt = (v) => Math.sin(frame * 0.11 + v * 3.2) * 2.2 * v;
  const spin = frame * 0.3, px = pbWaterPixels();
  // The walls, row by row up from the ground: a spinning cylinder's front (or, behind, its inside), lit from the upper left.
  for (let row = 0; row <= height; row++) {
    const v = row / height, half = widthAt(v), cx = x + swayAt(v), py = Math.round(y - row);
    const left = Math.round(cx - half), right = Math.round(cx + half);
    let start = left, run = null;
    for (let p = left; p <= right + 1; p++) {
      let shade = null;
      if (p <= right) {
        const u = Math.max(-1, Math.min(1, (p - cx) / half)), angle = Math.asin(u);
        const band = 0.5 + 0.5 * Math.sin(angle * 3 + v * 10 + (front ? -spin : spin));
        const lit = 1 - u * u * 0.7 - (u > 0 ? 0.2 * u : 0), value = lit * 0.5 + band * 0.5;
        shade = value < 0.45 ? 0 : value < 0.7 ? 1 : value < 0.88 ? 2 : 3;
        if (!front) shade = Math.min(1, shade);
        else if (p === left || p === right) shade = 'edge'; // the dark outline of the game's pixel art
      }
      if (shade !== run) {
        if (run !== null) px.add(run, start, py, p - start);
        start = p;
        run = shade;
      }
    }
  }
  // The mouth: its inside (behind), and a ring of churning foam round its rim, cresting in small waves.
  const top = { x: x + swayAt(1), y: y - height }, rx = widthAt(1), ry = rx * 0.32;
  if (!front)
    for (let dy = -Math.floor(ry); dy <= ry; dy++) {
      const half = rx * 0.9 * Math.sqrt(Math.max(0, 1 - (dy / ry) ** 2));
      px.add('inner', Math.round(top.x - half), Math.round(top.y + dy), Math.round(half * 2));
    }
  const steps = Math.max(24, Math.round(rx * 4));
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * Math.PI * 2 + spin * 0.5, inFront = Math.sin(a) > 0;
    if (inFront !== front) continue;
    const crest = Math.max(0, Math.sin(a * 6 - frame * 0.4)) * 2;
    const rimX = Math.round(top.x + Math.cos(a) * rx), rimY = Math.round(top.y + Math.sin(a) * ry);
    px.add(3, rimX, rimY - Math.round(crest), 1);
    px.add(crest > 1 ? 3 : 2, rimX, rimY + 1, 1);
  }
  // The splash round its foot, on the ground.
  const footX = widthAt(0) * 1.7, footY = footX * 0.35;
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2 - spin * 0.4, inFront = Math.sin(a) > 0;
    if (inFront !== front || pbWaterHash(i + Math.floor(frame / 4) * 31) < 0.3) continue;
    px.add(i % 3 ? 2 : 3, Math.round(x + Math.cos(a) * footX), Math.round(y + Math.sin(a) * footY), 2);
  }
  // Spray flung off the walls, circling with them.
  for (let i = 0; i < 16; i++) {
    const v = pbWaterHash(i * 3 + 1), a = pbWaterHash(i * 3 + 2) * Math.PI * 2 + spin * (0.6 + 0.5 * pbWaterHash(i));
    if (Math.sin(a) > 0 !== front) continue;
    const r = widthAt(v) + 2 + 4 * pbWaterHash(i * 7 + Math.floor(frame / 6));
    px.add(pbWaterHash(i + frame) < 0.5 ? 3 : 2, Math.round(x + swayAt(v) + Math.cos(a) * r), Math.round(y - v * height + Math.sin(a) * r * 0.35), 1);
  }
  const fade = Math.min(1, k * 1.5);
  px.draw(ctx, front ? PB_WHIRL_FRONT : PB_WHIRL_BACK, fade);
}

/** Whirlpool's own tornado, tall: its height is 2.4 times its radius. */
const pbWhirlTornado = (ctx, x, y, radius, k, frame, part) => pbWhirlDraw(ctx, x, y, radius, k, frame, part, 2.4);
/** The low swirl that stays round a trapped Pokémon (the engine's rkWhirlTrap draws it). */
const pbWhirlCollar = (ctx, x, y, radius, k, frame, part) => pbWhirlDraw(ctx, x, y, radius, k, frame, part, 1.25);

/** The tornado's end: it bursts into blobs and drops of water thrown out and falling, and a ring of foam on the ground. */
function pbWhirlBurst(b, x, y, scale) {
  const rng = b.vrng, fx = b.fx, height = 27 * 2.4 * scale;
  for (let i = 0; i < 36; i++) {
    const a = rng.range(0, Math.PI * 2), speed = rng.range(1, 3.4), big = i < 10;
    fx.add({
      x: x + Math.cos(a) * 8 * scale,
      y: y + Math.sin(a) * 3 * scale,
      z: rng.range(0.3, 1) * height,
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed * 0.45,
      vz: rng.range(0.5, 3),
      grav: 0.2,
      life: rng.int(24, 40),
      size: (big ? rng.range(2.8, 4) : rng.range(1.2, 2.2)) * scale,
      size1: big ? 1.2 : 0.4,
      stops: PB_WATER_STOPS.drop,
      shape: 'px',
      add: false,
    });
  }
  fx.add({ x, y, life: 24, size: 8 * scale, size1: 46 * scale, stops: PB_WATER_STOPS.foam, shape: 'ring', layer: 'ground', width: 3, add: false, squash: 0.45 });
}

// Surf (the engine's Zg, Milotic's, the one most Pokémon use). The engine's wave, its path across the arena, the ride and its hit
// stay; it is drawn as Lapras's is (the engine's BJs): a face in bands, with foam and falling water on it, under a curling lip of foam.
// Lapras, Pikachu and Gyarados ride the same wave in their own ways. It goes on past the arena's edges, beyond which the smart camera
// sees, and the water it leaves runs over the floor behind it (floor-water.js).

/** How many times longer than the engine's a wave so high is drawn, so that its ends stay out of view; they go down first when it falls. */
const pbSurfLong = (height) => 2 * Math.min(1, 0.3 + height / 50);

/**
 * How deep a wave so high is, front to back (battle units): so little that its crest hides its back everywhere. (At the engine's 80 the
 * back lay there as a dark slab once the wave fell.) One that runs up the screen (uy < 0) has none: its back would face us.
 */
const pbSurfDepth = (height, uy) => (uy < 0 ? 0 : height * 0.45);

/**
 * The list the engine puts a wave's columns in, 2.5 px wide each (F: where one stands). By their numbers they are all there, foam and drops
 * pick theirs so; a loop over the list (for … of) passes those in the picture only. A wave is up to 2700 px long, and every column is a dozen rectangles.
 * @param {CanvasRenderingContext2D} ctx what the wave is drawn on
 * @param {object} b the engine's battle
 */
function pbWaveColumns(ctx, b) {
  const columns = [];
  if (b.pbIs3DView) return columns;
  const { left, right } = pbInPicture(ctx); // (patch 129)
  // (a column's crest leans over, its foam stands out)
  columns[Symbol.iterator] = () => columns.filter(({ F }) => F.x > left - 40 && F.x < right + 40).values();
  return columns;
}

/**
 * Draws Surf's wave: the engine's draw callback for it, given its state.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} frame  the battle's frame count
 * @param {object} w  the wave: b (battle), user, S (s: how far it has run, h: height, lip, riding), I (the water behind it: a, s0), P
 *   (point at (across, along)), hAt (height at (across, frame)), half (half its width), ux / uy (the way it runs), fans (fans it carries)
 */
function pbSurfDraw(ctx, frame, { b, user, S, I, P, hAt, half, ux, uy, fans }) {
  const isDraining = S.s > I.s0 + 5 && I.a < 1; // (I.a is 0 too before the wave starts running)
  BJs(
    ctx,
    b,
    user,
    { w: S, pos: P, hAt, half: half * pbSurfLong(S.h), ux, uy },
    { s0: I.s0, endAt: isDraining ? b.tick - 150 * (1 - I.a) : null }, // (its foam goes in 150 ticks from there)
    frame,
  );
  // Fans swept up from the stands, riding it (the engine's).
  for (const fan of fans) {
    if (fan.done) continue;
    ctx.save();
    ctx.translate(Math.round(fan.x), Math.round(fan.y - fan.z));
    ctx.rotate(fan.rot);
    ctx.drawImage(fan.spr[Math.floor(frame / 4) % 2], -4.5, -6.5);
    ctx.restore();
  }
}
