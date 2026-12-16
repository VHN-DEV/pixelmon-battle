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
// stay; only the wave itself is drawn anew, after a curling-wave effect: a face shading from a pale crest through blue to a teal
// foot, highlights flowing down it, a lip that pitches forward over it as a curtain of falling water with the dark hollow of the
// wave under it, round foam and spray on the crest; as the wave falls at the end its lip breaks up and drops. The flood behind it, its shadow, the
// smaller swell behind and its back are drawn as the engine drew them.

/** The wave's face, top to bottom: [position, colour], a pale crest over a blue body to a teal foot (the sprite sheet's colours). */
const PB_SURF_FACE = [
  [0, '#c4f2ff'],
  [0.1, '#62c8ff'],
  [0.45, '#2c84e6'],
  [0.78, '#1d5cc8'],
  [1, '#2aaecf'],
];

/**
 * Draws Surf's wave: the engine's draw callback for it, given its state.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} frame  the battle's frame count
 * @param {object} w  the wave: b (battle), user, S (s: how far it has run, h: height, lip, riding), I (the flood behind it: a, s0),
 *   P (point at (across, along)), hAt (height at (across, frame)), half (half its width), back (how deep its back is), full (its
 *   full height), clip (the rect it is drawn in), ux / uy (the way it runs), nx / ny (across it), fans (fans it carries), glow (B)
 */
function pbSurfDraw(ctx, frame, w) {
  const { b, user, S, I, P, hAt, half, back, full, clip, ux, uy, nx, ny, fans, glow } = w;
  if (S.h <= 0.5 && I.a <= 0) return;
  const path = (points) => {
    ctx.beginPath();
    points.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.closePath();
  };
  ctx.save();
  ctx.beginPath();
  ctx.rect(...clip);
  ctx.clip();
  // The flood it leaves behind, with lines of foam (the engine's).
  if (I.a > 0) {
    const from = Math.max(I.s0, S.s - 320);
    ctx.globalAlpha = 0.42 * I.a;
    ctx.fillStyle = '#2f7fe0';
    path([P(-half, S.s - back + 4), P(half, S.s - back + 4), P(half, from), P(-half, from)]);
    ctx.fill();
    ctx.globalAlpha = 0.5 * I.a;
    ctx.strokeStyle = '#d8f4ff';
    ctx.lineWidth = 1;
    for (let along = from + ((frame * 1.5) % 18); along < S.s - back; along += 18) {
      ctx.beginPath();
      for (let across = -half; across <= half; across += 14) {
        const p = P(across, along + Math.sin(across * 0.08 + along) * 3);
        across === -half ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  if (S.h > 0.5) {
    S.pbPeak = Math.max(S.pbPeak || 0, S.h);
    const crash = Math.max(0, 1 - S.h / S.pbPeak); // 0 while it builds and runs, toward 1 as it falls at the end
    // Its shadow on the ground ahead of it (the engine's).
    ctx.save();
    ctx.globalAlpha = Math.min(0.5, (S.h / full) * 0.5);
    const near = P(0, S.s), far = P(0, S.s + S.h * 0.55), shade = ctx.createLinearGradient(near.x, near.y, far.x, far.y);
    shade.addColorStop(0, 'rgba(6,14,40,0.9)');
    shade.addColorStop(1, 'rgba(6,14,40,0)');
    ctx.fillStyle = shade;
    path([P(-half, S.s), P(half, S.s), P(half, S.s + S.h * 0.55), P(-half, S.s + S.h * 0.55)]);
    ctx.fill();
    ctx.restore();
    // The smaller swell behind it (the engine's).
    for (let across = -half; across <= half; across += 2.5) {
      const height = S.h * 0.45 * (1 - Math.pow(Math.abs(across) / half, 6)) * (0.85 + 0.15 * Math.sin(across * 0.07 - frame * 0.25));
      if (height < 1) continue;
      const p = P(across, S.s - 150), x = Math.round(p.x), y = Math.round(p.y);
      ctx.fillStyle = '#1a5ad0';
      ctx.fillRect(x - 1, y - height, 4, height);
      ctx.fillStyle = '#e8f8ff';
      ctx.fillRect(x - 1, y - height - 2, 4, 3);
    }
    // Its back, sloping down behind it (the engine's).
    ctx.fillStyle = '#0f3486';
    for (let across = -half; across <= half; across += 2.5) {
      const height = hAt(across, frame);
      if (height < 1) continue;
      const top = P(across), foot = P(across, S.s - back);
      path([
        foot,
        { x: foot.x, y: foot.y - height * 0.25 },
        { x: top.x, y: top.y - height },
        { x: top.x + nx * 2.5, y: top.y + ny * 2.5 - height },
        { x: foot.x + nx * 2.5, y: foot.y + ny * 2.5 - height * 0.25 },
        { x: foot.x + nx * 2.5, y: foot.y + ny * 2.5 },
      ]);
      ctx.fill();
    }
    const lip = S.lip * (1 + crash), facing = uy > 0; // running down the screen, its face (and the hollow under its lip) is seen
    // Drawn smoothed: the engine's height has a fine ripple that would make its crest a saw (the ride and the hit keep it).
    const heightAt = (across) => (hAt(across - 6, frame) + hAt(across, frame) + hAt(across + 6, frame)) / 3;
    for (let across = -half; across <= half; across += 2.5) {
      const height = heightAt(across);
      if (height < 1) continue;
      const foot = P(across), x = Math.round(foot.x), y = Math.round(foot.y), top = y - height;
      // The face, with highlights flowing down it.
      const face = ctx.createLinearGradient(0, top, 0, y);
      for (const [at, color] of PB_SURF_FACE) face.addColorStop(at, color);
      ctx.globalAlpha = 1 - crash * 0.4;
      ctx.fillStyle = face;
      ctx.fillRect(x - 1, Math.round(top), 4, Math.ceil(height));
      ctx.globalAlpha = 0.3 * (1 - crash);
      ctx.fillStyle = '#d4f6ff';
      for (let i = 0; i < 2; i++) {
        const at = (frame * 1.6 + i * height * 0.5 + Math.sin(across * 0.045 + i) * 24) % height;
        if (at > height * 0.15) ctx.fillRect(x - 1, Math.round(top + at), 4, 2);
      }
      // The foot, where it meets the ground: a line of foam.
      ctx.globalAlpha = 0.9;
      ctx.fillStyle = '#e8fbff';
      if (pbWaterHash(Math.round(across / 2.5) + Math.floor(frame / 5) * 17) > 0.35) ctx.fillRect(x - 1, y - 2, 4, 2);
      // As it falls, the lip breaks up: whole stretches of it are gone, the rest drops lower.
      if (crash > 0 && pbWaterHash(Math.floor((across + half) / 12) * 7 + 3) < crash * 0.8) continue;
      // The lip, pitching forward: a curtain of falling water, streaked, its edge waving, drops falling from it; under it the
      // hollow of the wave, dark; on top foam, round where the crest breaks, and spray.
      const crest = { x: Math.round(x + ux * lip), y: Math.round(y + uy * lip - height + crash * 14 * pbWaterHash(across)) };
      const drop = Math.round(lip * 1.3 * (1 + 0.3 * Math.sin(across * 0.06 + frame * 0.04)) + 3);
      if (facing) {
        ctx.globalAlpha = 0.55 * (1 - crash);
        ctx.fillStyle = '#0b2e78';
        ctx.fillRect(crest.x - 1, crest.y + drop + 1, 4, Math.round(lip * 0.7) + 1);
      }
      ctx.globalAlpha = 0.95 * (1 - crash * 0.3);
      ctx.fillStyle = Math.round(across / 2.5) % 3 ? '#9fe2ff' : '#c8f0ff';
      ctx.fillRect(crest.x - 1, crest.y, 4, drop);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(crest.x - 1, crest.y - 3, 4, 4);
      ctx.fillRect(crest.x - 1, crest.y + drop - 1, 4, 1);
      const drip = pbWaterHash(Math.round(across / 2.5) * 5 + Math.floor(frame / 4));
      if (drip > 0.8) ctx.fillRect(crest.x + 1, crest.y + drop + 1 + Math.round(drip * 6), 1, 2);
      const surge = Math.sin(across * 0.21 + frame * 0.35) + Math.sin(across * 0.07 - frame * 0.2);
      if (surge > 0.6) {
        ctx.beginPath();
        ctx.arc(crest.x, crest.y - 3, 2.5 + surge * 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
      if (pbWaterHash(Math.round(across) * 13 + Math.floor(frame / 3)) > 0.86) ctx.fillRect(crest.x, crest.y - 8 - Math.round(6 * pbWaterHash(across + frame)), 1, 1);
    }
    ctx.globalAlpha = 1;
    if (S.riding) user.draw(ctx, b.scratch);
    // Fans swept up from the stands, riding it (the engine's).
    for (const fan of fans) {
      if (fan.done) continue;
      ctx.save();
      ctx.translate(Math.round(fan.x), Math.round(fan.y - fan.z));
      ctx.rotate(fan.rot);
      ctx.drawImage(fan.spr[Math.floor(frame / 4) % 2], -4.5, -6.5);
      ctx.restore();
    }
    const middle = P(0);
    glow(ctx, middle.x, middle.y - S.h * 0.6, half * 0.6, [80, 170, 255], 0.3);
  }
  ctx.restore();
}
