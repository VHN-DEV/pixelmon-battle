// Engine patch 35-water-shapes: the engine's Water moves are drawn as water, each kind with its own shape.
//
// The engine drew nearly all its water with a few shared shapes meant for anything: a tube with hard chevrons running along it, a thorn
// (a splash was a ring of them, so it looked like ice crystals), a pointed petal and a flat strip for a wave. While a Water move draws
// (moves.js says which), each of those shapes is drawn by its water counterpart here instead; where, when and how large stays the
// engine's. Drawing only: no random numbers are used and no part of the battle changes.
//
//   tube    a jet when it runs straight (white core, long streaks rushing along it), else a stream (currents that follow its bends)
//   thorn, petal   a tongue of water: a sheet that thins to a curling tip, with the drops that have left it
//   strip   a wave: from before, a steep face under a lip of foam; from its side, a crest that curls over a hollow
//   ball    an orb of turning water

/** The kind of water of the move that is being drawn ('water' or 'mud'), or null (edits.js). */
let pbWaterNow = null;

/** A smooth 0..1 noise along a line. */
function pbWaterWobble(at, seed) {
  const cell = Math.floor(at),
    ease = (at - cell) * (at - cell) * (3 - 2 * (at - cell));
  return pbWaterHash(cell + seed * 57) * (1 - ease) + pbWaterHash(cell + 1 + seed * 57) * ease;
}

/** The round lobes of foam along a line, 0..1, with gaps between some. */
function pbWaterLobes(at, seed) {
  const cell = Math.floor(at),
    big = pbWaterHash(cell + seed * 31);
  return big < 0.18 ? 0 : (0.4 + 0.6 * big) * Math.sqrt(Math.sin(Math.PI * (at - cell)));
}

/** Is this palette (hex colours, dark to light) the water of the move being drawn? */
const pbIsWater = (() => {
  const known = new WeakMap();
  const hueOf = (color) => {
    if (typeof color !== 'string' || color[0] !== '#') return null;
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16)),
      max = Math.max(r, g, b),
      range = max - Math.min(r, g, b);
    if (range < 24) return null;
    return (60 * (max === r ? (g - b) / range : max === g ? 2 + (b - r) / range : 4 + (r - g) / range) + 360) % 360;
  };
  return (palette) => {
    if (!pbWaterNow || !Array.isArray(palette)) return false;
    if (!known.has(palette)) {
      const hue = hueOf(palette[1]) ?? hueOf(palette[2]);
      known.set(palette, hue === null ? null : hue > 165 && hue < 250 ? 'water' : hue > 12 && hue < 55 ? 'mud' : null);
    }
    return known.get(palette) === 'water' || known.get(palette) === pbWaterNow;
  };
})();

/** Fills circles ([x, y, radius], ...) in one go. */
function pbWaterDots(ctx, dots, color, alpha) {
  if (!dots.length) return;
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  for (const [x, y, r] of dots) {
    ctx.moveTo(x + r, y);
    ctx.arc(x, y, r, 0, Math.PI * 2);
  }
  ctx.fill();
}

/**
 * A path cut evenly: points with where they are, the way across it (nx, ny), how far along (s) and half the width there (r, its ends
 * rounded); the list also has its length (`long`), `cuts` and `widest`. Null if it is too short to draw.
 */
function pbWaterPath(points, halfWidth) {
  const lengths = [0];
  for (let i = 1; i < points.length; i++)
    lengths.push(lengths[i - 1] + Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y));
  const length = lengths.at(-1);
  if (!(length >= 2)) return null;
  const cuts = Math.max(6, Math.min(120, Math.round(length / 3))),
    line = [];
  for (let i = 0, p = 0; i <= cuts; i++) {
    const s = (length * i) / cuts;
    while (p < points.length - 2 && lengths[p + 1] < s) p++;
    const part = Math.min(1, (s - lengths[p]) / (lengths[p + 1] - lengths[p] || 1)),
      [a, b] = [points[p], points[p + 1]];
    line.push({ x: a.x + (b.x - a.x) * part, y: a.y + (b.y - a.y) * part, s, r: Math.max(0, halfWidth((p + part) / (points.length - 1))) });
  }
  let widest = 0;
  line.forEach((point, i) => {
    const before = line[Math.max(0, i - 1)],
      after = line[Math.min(cuts, i + 1)],
      size = Math.hypot(after.x - before.x, after.y - before.y) || 1;
    Object.assign(point, { nx: (before.y - after.y) / size, ny: (after.x - before.x) / size });
    widest = Math.max(widest, point.r);
  });
  for (const point of line) {
    const end = Math.min(1, Math.min(point.s, length - point.s) / (widest * 0.8) + 0.12);
    point.r *= Math.sqrt(1 - (1 - end) ** 2);
  }
  return Object.assign(line, { long: length, cuts, widest });
}

/** Does that path run straight, and far for its width? */
function pbIsJet(line) {
  const { long: length, cuts, widest } = line;
  return Math.hypot(line[cuts].x - line[0].x, line[cuts].y - line[0].y) > length * 0.965 && length > widest * 3;
}

/**
 * Fills a path's body in one colour.
 * @param {{ run: number, long: number }} flow  how far the water has been carried, and how long its waves are
 * @param {number} scale  its part of the width
 * @param {number} toward  how far it is moved to the lit side, in widths
 * @param {number} wave  how much its edges wave
 */
function pbWaterBody(ctx, line, flow, color, alpha, scale, toward, wave, seed) {
  const lit = line[line.cuts >> 1].ny > 0 ? -1 : 1, // which side of it is up
    side = (point, way) => {
      const at = (point.s - flow.run) / flow.long + 300,
        edge = 1 + wave * (2 * pbWaterWobble(at, seed + way) - 1 + pbWaterWobble(at * 2.6, seed + way + 3) - 0.5),
        off = point.r * (way * scale * edge + lit * toward);
      ctx.lineTo(point.x + point.nx * off, point.y + point.ny * off);
    };
  ctx.beginPath();
  for (const point of line) side(point, 1);
  for (let i = line.cuts; i >= 0; i--) side(line[i], -1);
  ctx.closePath();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.fill();
}

/** Bands of water winding round a path, seen on its near side only: thick in the middle and gone at its edges. */
function pbWaterTwist(ctx, line, pitch, bands, alpha, run) {
  const { long: length, cuts, widest } = line;
  for (let i = -1; i < length / pitch + 1; i++)
    for (const [shift, color, a, thick] of bands) {
      const from = (i + shift + (run % pitch) / pitch) * pitch,
        steps = 12,
        near = [],
        far = [];
      for (let k = 0; k <= steps; k++) {
        const part = k / steps,
          s = from + part * pitch * 0.62;
        if (s < 0 || s > length) continue;
        const point = line[Math.round((s / length) * cuts)],
          across = point.r * -Math.cos(part * Math.PI) * 0.86,
          half = Math.min(point.r, widest) * thick * Math.sin(part * Math.PI) ** 0.8;
        near.push([point.x + point.nx * (across - half), point.y + point.ny * (across - half)]);
        far.unshift([point.x + point.nx * (across + half), point.y + point.ny * (across + half)]);
      }
      if (near.length < 3) continue;
      ctx.beginPath();
      for (const [x, y] of [...near, ...far]) ctx.lineTo(x, y);
      ctx.closePath();
      ctx.globalAlpha = alpha * a;
      ctx.fillStyle = color;
      ctx.fill();
    }
}

/**
 * Foam boiling along both edges of a path and carried with it: lobes as high as `high`, and drops torn off them.
 * @param {number} run  how far it has been carried
 */
function pbWaterEdgeFoam(ctx, line, high, colors, alpha, run) {
  const lobe = 3.5 + high * 2.2;
  for (const [color, scale, lift] of [
    [colors[0], 1, 0],
    [colors[1], 0.62, 0.12],
  ]) {
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.beginPath();
    for (const way of [1, -1]) {
      const inner = [];
      line.forEach(({ x, y, nx, ny, r, s }, i) => {
        // (finer than the path is cut: the lobes are small)
        const next = line[Math.min(line.length - 1, i + 1)];
        for (const part of [0, 0.5]) {
          const at = s + (next.s - s) * part,
            top = Math.min(1, r / 3) * high * scale * pbWaterLobes((at - run) / lobe + 500 + way * 0.37, 40 + way),
            [px, py] = [x + (next.x - x) * part, y + (next.y - y) * part];
          const out = way * (r * 0.95 + high * lift + top);
          if (i || part) ctx.lineTo(px + nx * out, py + ny * out);
          else ctx.moveTo(px + nx * out, py + ny * out);
          if (!part) inner.push([x + nx * way * (r * 0.95 - high * 0.3 * scale), y + ny * way * (r * 0.95 - high * 0.3 * scale)]);
        }
      });
      for (const [x, y] of inner.reverse()) ctx.lineTo(x, y);
      ctx.closePath();
    }
    ctx.fill();
  }
  const torn = [];
  for (let i = 0; i < line.long / 9; i++) {
    const s = (((i * 9 + pbWaterHash(i + 9) * 9 + run) % line.long) + line.long) % line.long, // (a clock may run backwards)
      point = line[Math.round((s / line.long) * line.cuts)],
      off = (i % 2 ? 1 : -1) * (point.r + high * (0.6 + 2.2 * pbWaterHash(i * 5 + 2) ** 2));
    torn.push([point.x + point.nx * off, point.y + point.ny * off, 0.4 + 0.22 * high * pbWaterHash(i * 5 + 4)]);
  }
  pbWaterDots(ctx, torn, colors[1], alpha * 0.9);
}

/**
 * Water running along a path, in place of the engine's tube (its y0).
 * @param {{ x: number, y: number }[]} points  from where it comes to where it goes
 * @param {(at: number) => number} halfWidth  at 0..1 of the path
 * @param {string[]} palette  edge, body, light, pale, white
 * @param {number} t  frames, for its flow
 */
function pbWaterStream(ctx, points, halfWidth, palette, alpha, t) {
  const line = pbWaterPath(points, halfWidth);
  if (!line) return;
  const { long: length, cuts, widest } = line;
  if (widest < 0.4) return;
  const jet = pbIsJet(line),
    speed = jet ? 7 : 2.6,
    flow = { run: t * speed, long: jet ? 26 : 15 },
    fill = (color, a, ...shape) => pbWaterBody(ctx, line, flow, color, alpha * a, ...shape);
  ctx.save();
  if (widest < 1.6) {
    fill(palette[2], 0.95, 1.1, 0, 0.1, 5);
    fill(palette[4], 0.9, 0.5, 0.2, 0.1, 7);
    ctx.restore();
    return;
  }
  fill(palette[3], 0.28, 1.22, 0, 0.2, 1); // spray round it
  fill(palette[1], 0.96, 1, 0, 0.13, 5);
  fill(palette[2], 1, 0.8, 0.1, 0.13, 9);
  fill(palette[3], jet ? 0.95 : 0.6, jet ? 0.52 : 0.34, jet ? 0.06 : 0.34, 0.22, 13);
  if (jet) fill('#ffffff', 0.95, 0.26, 0.06, 0.3, 17);
  // Currents: long thin streaks that run along it, following its bends.
  const at = (s) => line[Math.max(0, Math.min(cuts, Math.round((s / length) * cuts)))],
    streaks = Math.max(4, Math.min(30, Math.round((length * Math.sqrt(widest)) / 26)));
  for (let i = 0; i < streaks; i++) {
    const lane = (pbWaterHash(i * 3 + 1) * 2 - 1) * 0.84,
      size = (jet ? 26 : 16) * (0.6 + pbWaterHash(i * 3 + 2)),
      head = (pbWaterHash(i * 3 + 3) * (length + size) + t * speed * (0.8 + 0.5 * pbWaterHash(i + 40))) % (length + size),
      pale = i % 3,
      steps = 6;
    const thick = Math.max(0.35, Math.min(1.5, widest * 0.085)) * (pale ? 1 : 1.5);
    ctx.beginPath();
    for (let k = 0; k <= 2 * steps; k++) {
      const part = k <= steps ? k / steps : (2 * steps - k) / steps,
        s = head - size * part;
      const point = at(Math.max(0, Math.min(length, s))),
        off = point.r * lane + (k <= steps ? 1 : -1) * thick * Math.sin(part * Math.PI);
      ctx.lineTo(point.x + point.nx * off, point.y + point.ny * off);
    }
    ctx.globalAlpha = alpha * (pale ? 0.85 : 0.5);
    ctx.fillStyle = pale === 1 ? '#ffffff' : pale ? palette[3] : palette[1];
    ctx.fill();
  }
  if (widest > 2.4) pbWaterEdgeFoam(ctx, line, Math.min(3, 0.7 + widest * 0.16), [palette[3], '#ffffff'], alpha, t * speed * 0.8);
  ctx.restore();
  ctx.globalAlpha = 1;
}

/**
 * A tongue of water thrown up from (x, y), in place of the engine's thorn (its i0, yp0) and petal (its uo): a sheet that thins to a
 * curling tip, with the drops that have left it.
 * @param {{ x: number, y: number }} tip  how far it reaches from there
 * @param {number} half  half its foot's width
 * @param {string[]} colors  body, light, pale
 */
function pbWaterTongue(ctx, x, y, tip, half, colors, alpha) {
  const size = Math.hypot(tip.x, tip.y) || 1,
    [ux, uy] = [tip.x / size, tip.y / size],
    seed = Math.round(Math.atan2(uy, ux) * 9 + half * 5),
    way = Math.abs(ux) > 0.12 ? Math.sign(ux) : pbWaterHash(seed) < 0.5 ? 1 : -1, // it curls outward
    curl = (0.16 + 0.2 * pbWaterHash(seed + 1)) * size;
  /** Its middle line: it leaves straight and bends over more and more. */
  const at = (v) => ({ x: x + ux * size * v + way * curl * v * v * v, y: y + uy * size * v + (uy < 0 ? curl * 0.5 * v ** 4 : 0) });
  const steps = 10,
    foot = Math.min(half, size * 0.42),
    wide = (v) => foot * ((1 - v) ** 1.35 + 0.16 * (1 - v ** 6)) + 0.3;
  const shape = (scale, shift, reach) => {
    ctx.beginPath();
    for (const edge of [1, -1])
      for (let i = 0; i <= steps; i++) {
        const v = ((edge > 0 ? i : steps - i) / steps) * reach,
          p = at(v),
          q = at(v + 0.02),
          far = Math.hypot(q.x - p.x, q.y - p.y) || 1,
          off = wide(v) * (edge * scale + shift);
        ctx.lineTo(p.x - ((q.y - p.y) / far) * off, p.y + ((q.x - p.x) / far) * off);
      }
    ctx.closePath();
  };
  const lit = way * (uy < 0 ? 1 : -1) * 0.3; // its outer, upper side catches the light
  ctx.save();
  for (const [color, scale, shift, reach] of half < 1.2
    ? [[colors[1], 1, 0, 1]]
    : [
        [colors[0], 1, 0, 1],
        [colors[1], 0.66, lit * 0.6, 0.94],
        [colors[2], 0.2, lit * 1.7, 0.86],
      ]) {
    shape(scale, shift, reach);
    Object.assign(ctx, { globalAlpha: alpha, fillStyle: color });
    ctx.fill();
  }
  const r = Math.min(2.4, 0.4 + foot * 0.3),
    drops = [1.12, 1.3].map((v, i) => {
      const p = at(v);
      return [p.x + (pbWaterHash(seed + i) - 0.5) * foot, p.y + (pbWaterHash(seed + i + 5) - 0.5) * foot, r * (1 - 0.4 * i)];
    });
  pbWaterDots(ctx, drops, colors[1], alpha);
  ctx.restore();
}

/** An orb of turning water, in place of the engine's ball (its c5). `charge`: 0..1, how bright its heart is. */
function pbWaterOrb(ctx, x, y, radius, palette, alpha, t, charge) {
  const disc = (r, color, a, dx = 0, dy = 0) => pbWaterDots(ctx, [[x + dx, y + dy, r]], color, alpha * a);
  ctx.save();
  ctx.beginPath();
  for (let i = 0; i <= 28; i++) {
    const a = (i / 28) * Math.PI * 2,
      r = radius * (1.04 + 0.09 * (pbWaterWobble((i % 28) / 3.5 + 8, Math.floor(t / 5)) - 0.5));
    ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  ctx.globalAlpha = alpha;
  ctx.fillStyle = palette[1];
  ctx.fill();
  disc(radius * 0.84, palette[2], 1, -radius * 0.08, -radius * 0.1);
  // Currents turning round it: arcs of circles seen at a slant.
  ctx.lineCap = 'round';
  for (let i = 0; i < 5; i++) {
    const turn = t * 0.16 + (i * Math.PI * 2) / 5,
      tilt = 0.5 + i * 0.7;
    ctx.globalAlpha = alpha * 0.75;
    ctx.strokeStyle = i % 2 ? '#ffffff' : palette[3];
    ctx.lineWidth = Math.max(0.6, radius * 0.1);
    ctx.beginPath();
    ctx.ellipse(x, y, radius * 0.82, radius * (0.25 + 0.1 * i), tilt, turn, turn + 1.5);
    ctx.stroke();
  }
  disc(radius * (0.18 + 0.3 * charge), '#ffffff', 0.55 + 0.4 * charge);
  disc(radius * 0.16, '#ffffff', 0.95, -radius * 0.42, -radius * 0.46);
  ctx.restore();
  ctx.globalAlpha = 1;
}

/** Where the orb gathering at a Pokémon's mouth is, and its radius r: it grows with `charge`, 0..1. */
function pbWaterMouth(user, charge) {
  const r = 2 + 8 * charge;
  return { ...pbLmOrbAtMouth(user, user.ang, r), r };
}

/**
 * A strand of water drawn from the ground at `from` ({x, y, bend}) into `to`: its head runs ahead and its tail follows, so that nothing
 * is left behind in the air. `k`: 0..1, its way there.
 */
function pbWaterSip(ctx, from, to, k, half, palette, t) {
  const tail = Math.max(0, k * 1.6 - 0.6);
  if (k - tail < 0.03) return;
  const [dx, dy] = [to.x - from.x, to.y - from.y],
    size = Math.hypot(dx, dy) || 1,
    points = Array.from({ length: 13 }, (_, i) => {
      const v = tail + ((k - tail) * i) / 12,
        bow = Math.sin(v * Math.PI) * from.bend * 1.3;
      return { x: from.x + dx * v - (dy / size) * bow, y: from.y + dy * v + (dx / size) * bow - Math.sin(v * Math.PI) * 10 };
    });
  pbWaterStream(ctx, points, (at) => half * (0.25 + 0.75 * at), palette, 1, t);
}

/** A pool on the ground, in place of the engine's polygon (its Hs): a soft shore, rings spreading over it, light on it. */
function pbWaterPool(ctx, x, y, radius, alpha, palette, t, seed) {
  const shore = (scale, dy) => {
    ctx.beginPath();
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * Math.PI * 2,
        r =
          radius * scale * (0.96 + 0.07 * Math.sin(a * 2 + seed) + 0.05 * Math.sin(a * 5 + seed * 3) + 0.015 * Math.sin(a * 4 + t * 0.08));
      ctx.lineTo(x + Math.cos(a) * r, y + dy + Math.sin(a) * r * 0.46);
    }
    ctx.closePath();
  };
  ctx.save();
  for (const [color, scale, a, dy] of [
    [palette[1], 1, 0.55, 0],
    [palette[2], 0.88, 0.5, 0.5],
    [palette[3], 0.5, 0.22, -radius * 0.05],
  ]) {
    shore(scale, dy);
    Object.assign(ctx, { globalAlpha: alpha * a, fillStyle: color });
    ctx.fill();
  }
  shore(1, 0);
  ctx.clip();
  for (let i = 0; i < 2; i++) {
    const age = (t / 46 + i / 2) % 1;
    Object.assign(ctx, { globalAlpha: alpha * 0.7 * (1 - age), strokeStyle: palette[3], lineWidth: 1 });
    ctx.beginPath();
    ctx.ellipse(x, y, radius * age, radius * age * 0.46, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  Object.assign(ctx, { globalAlpha: alpha * 0.8, strokeStyle: palette[4], lineWidth: 1, lineCap: 'round' });
  for (let i = 0; i < 4; i++) {
    const w = radius * (0.08 + 0.12 * pbWaterHash(i + seed)),
      px = x + (pbWaterHash(i * 3 + seed) - 0.5) * radius * 1.2 + Math.sin(t * 0.05 + i) * 1.5,
      py = y + (pbWaterHash(i * 5 + seed) - 0.5) * radius * 0.5;
    ctx.beginPath();
    ctx.moveTo(px - w, py);
    ctx.lineTo(px + w, py);
    ctx.stroke();
  }
  ctx.restore();
  ctx.globalAlpha = 1;
}

/** Water running down a soaked body from (x, y), in place of bars: beads that slide, each with a short wet trail. */
function pbWaterDrips(ctx, x, y, size, palette, alpha, t) {
  for (let i = 0; i < 7; i++) {
    const clock = t / 34 + pbWaterHash(i * 3),
      age = clock % 1,
      turn = Math.floor(clock),
      px = x + (pbWaterHash(i + turn * 9) - 0.5) * 15 * size,
      py = y + (pbWaterHash(i * 7 + turn) - 0.6) * 8 * size + 13 * size * age * age,
      r = (0.7 + 0.5 * pbWaterHash(i + 5)) * size,
      a = alpha * Math.min(1, 4 * age, 3 * (1 - age));
    Object.assign(ctx, { globalAlpha: a * 0.7, strokeStyle: palette[2], lineWidth: r * 0.9, lineCap: 'round' });
    ctx.beginPath();
    ctx.moveTo(px, py - 5 * size * age);
    ctx.lineTo(px, py);
    ctx.stroke();
    pbWaterDots(ctx, [[px, py, r]], palette[2], a);
    pbWaterDots(ctx, [[px - r * 0.25, py - r * 0.3, r * 0.45]], '#ffffff', a);
  }
  ctx.globalAlpha = 1;
}

/** A ring of spray round a jet, in place of the engine's toothed one (its QO1). */
function pbWaterRing(ctx, x, y, angle, half, alpha, t, seed) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  Object.assign(ctx, { globalAlpha: alpha * 0.6, strokeStyle: '#e6f8ff', lineWidth: Math.max(0.8, half * 0.1) });
  ctx.beginPath();
  ctx.ellipse(0, 0, half * 0.3, half * 1.1, 0, -Math.PI / 2, Math.PI / 2);
  ctx.stroke();
  const dots = Array.from({ length: 8 }, (_, i) => {
    const a = (i / 7 - 0.5) * Math.PI,
      out = 1.1 + 0.25 * pbWaterHash(i + seed + Math.floor(t / 4));
    return [Math.cos(a) * half * 0.3, Math.sin(a) * half * out, 0.4 + 0.7 * pbWaterHash(i * 3 + seed)];
  });
  pbWaterDots(ctx, dots, '#ffffff', alpha * 0.9);
  ctx.restore();
  ctx.globalAlpha = 1;
}

/**
 * A wave, in place of the engine's strip of profiles (its yD), from the same description of it.
 * @param {object} wave  base (its foot and the way it runs, {x, y, nx, ny}, at -1..1 along it), h (its height there), lip (0..1: how far
 *   its crest pitches over), P (colours: body, face and foam, each dark to light), N (how finely it is cut), tk (frames), a (alpha)
 */
function pbWaterWave(ctx, { base, h, lip = 1, P: colors, N = 40, tk: t = 0, a: alpha = 1, seed = 0 }) {
  const lipAt = typeof lip === 'function' ? lip : () => lip,
    [one, other] = [base(-1), base(1)],
    tall = Math.max(...Array.from({ length: 21 }, (_, i) => h(i / 10 - 1))),
    across = Math.abs(other.x - one.x) < tall * 1.1, // it comes straight across the screen: its side is seen
    fine = across ? N : Math.max(N, Math.min(170, Math.round(Math.abs(other.x - one.x) / 3.5)));
  if (tall <= 1 || alpha <= 0.02) return;
  const lobe = (Math.abs(other.x - one.x) / fine / tall) * 18, // how far one cut is from the next, in eighteenths of its height
    cuts = Array.from({ length: fine + 1 }, (_, k) => {
      const u = (k / fine) * 2 - 1,
        { x, y, nx, ny } = base(u),
        i = across ? k : k * lobe;
      let height = Math.max(0, h(u) * (0.92 + 0.16 * pbWaterWobble(i / 5 + t * 0.05, seed)));
      // (its near end does not sink to the ground, or its side would not be seen)
      if (across && u * (other.y - one.y) > 0) height = Math.max(height, tall * 0.94);
      /** A point of its profile: `out` ahead of its foot and `up` over the ground, both in heights of the wave. */
      const at = (out, up) => ({ x: x + nx * out * height, y: y + ny * out * height * 0.38 - up * height });
      return { i, k, u, x, y, height, at, lip: lipAt(u), nx, ny };
    }).filter((cut) => cut.height > 1);
  if (cuts.length < 2) return;
  ctx.save();
  if (across) pbWaterWaveSide(ctx, cuts, colors, alpha, t, seed);
  else pbWaterWaveFront(ctx, cuts, colors, alpha, t, seed);
  const spray = [];
  for (const cut of cuts) {
    if (pbWaterHash(cut.k * 7 + seed) < (across ? 0.6 : 0.75)) continue;
    const fly = (t * 0.035 + pbWaterHash(cut.k + seed)) % 1,
      p = cut.at(0.1 + 0.35 * fly, 1.06 + 0.5 * fly - 0.75 * fly * fly);
    spray.push([p.x + 4 * (pbWaterHash(cut.k) - 0.5), p.y, Math.max(0.5, tall * 0.016) * (1.2 - fly)]);
  }
  pbWaterDots(ctx, spray, colors.foam[3], alpha * 0.95);
  ctx.restore();
  ctx.globalAlpha = 1;
}

/** Traces a smooth line through the middles of these points ([x, y], ...), going on from the path so far. */
function pbWaterCurve(ctx, points) {
  for (let i = 0; i < points.length - 1; i++) {
    const [a, b] = [points[i], points[i + 1]],
      last = i === points.length - 2;
    ctx.quadraticCurveTo(a.x, a.y, last ? b.x : (a.x + b.x) / 2, last ? b.y : (a.y + b.y) / 2);
  }
}

/** A wave seen from its side: its back rises to a crest that curls over a hollow, and currents follow that bend. */
function pbWaterWaveSide(ctx, cuts, colors, alpha, t, seed) {
  // Points of the profile at 0 (the back of the wave) to 1 (the hollow under the curl), from the foot to the lip's tip.
  const run = (cut, depth) => {
    const { lip } = cut,
      [reach, drop] = [0.3 + 0.34 * lip, 0.94 - 0.42 * lip * lip];
    const back = [[-1.25 + 0.4 * cut.u ** 2, 0], [-0.85 + 0.2 * cut.u ** 2, 0.16], [-0.52, 0.5], [-0.26, 0.86], [0.02, 1.02], [0.26 + 0.1 * lip, 1 - 0.06 * lip], [reach, drop]], // prettier-ignore
      front = [[0.34, 0], [0.16, 0.1], [0.02, 0.32], [-0.02, 0.56], [0.06, 0.76], [0.2 + 0.06 * lip, 0.83 - 0.06 * lip], [reach, drop]]; // prettier-ignore
    return back.map(([out, up], k) => cut.at(out + (front[k][0] - out) * depth, up + (front[k][1] - up) * depth));
  };
  const far = [...cuts].sort((a, b) => a.y - b.y),
    near = far.at(-1),
    strip = (cut, from, to, color, a = 1) => {
      const [one, other] = [run(cut, from), run(cut, to).reverse()];
      ctx.beginPath();
      ctx.moveTo(one[0].x, one[0].y);
      pbWaterCurve(ctx, one);
      ctx.lineTo(other[0].x, other[0].y);
      pbWaterCurve(ctx, other);
      ctx.closePath();
      Object.assign(ctx, { globalAlpha: alpha * a, fillStyle: color });
      ctx.fill();
    };
  far.forEach((cut, k) => strip(cut, 0, 1, colors.body[Math.min(2, Math.floor((k / far.length) * 3))]));
  // The near side, from its pale back to the dark hollow.
  const sway = (k) => 0.05 * Math.sin(t * 0.09 + k * 2);
  strip(near, 0, 0.2 + sway(0), colors.face[3]);
  strip(near, 0.2 + sway(0), 0.48 + sway(1), colors.face[2]);
  strip(near, 0.48 + sway(1), 0.78 + sway(2), colors.face[1]);
  strip(near, 0.78 + sway(2), 1, colors.face[0]);
  for (let i = 0; i < 9; i++) {
    const depth = 0.08 + 0.1 * i + 0.03 * Math.sin(t * 0.07 + i),
      path = run(near, depth),
      from = (t * 0.02 * (1 + 0.4 * pbWaterHash(i + seed)) + pbWaterHash(i * 3 + seed)) % 1.3,
      line = Array.from({ length: 8 }, (_, k) => {
        const v = Math.max(0, Math.min(1, from - 0.3 + (0.3 * k) / 7)) * (path.length - 1),
          cell = Math.min(path.length - 2, Math.floor(v));
        return {
          x: path[cell].x + (path[cell + 1].x - path[cell].x) * (v - cell),
          y: path[cell].y + (path[cell + 1].y - path[cell].y) * (v - cell),
        };
      });
    Object.assign(ctx, {
      globalAlpha: alpha * 0.85,
      strokeStyle: i % 3 ? colors.face[4] : '#ffffff',
      lineWidth: Math.max(0.8, near.height * 0.026 * (1.3 - depth)),
      lineCap: 'round',
    });
    ctx.beginPath();
    ctx.moveTo(line[0].x, line[0].y);
    pbWaterCurve(ctx, line);
    ctx.stroke();
  }
  // Foam thrown off every crest, thickest at the lip; claws of it reach down from the near one; more where the foot meets the ground.
  for (const [color, scale] of [
    [colors.foam[1], 1],
    [colors.foam[3], 0.66],
  ]) {
    ctx.beginPath();
    const inner = far.map((cut, k) => {
      const path = run(cut, 0),
        [ridge, lip] = [path[4], path[6]],
        puff = cut.height * 0.13 * (0.5 + pbWaterLobes((k / far.length) * 7 + t * 0.03, seed + 3)) * scale;
      ctx.lineTo(lip.x + cut.nx * puff, lip.y + puff * 0.3);
      return { x: ridge.x + (lip.x - ridge.x) * (1 - scale * 0.7) - cut.nx * puff * 0.6, y: ridge.y - cut.height * 0.02 * scale };
    });
    for (const { x, y } of inner.reverse()) ctx.lineTo(x, y);
    ctx.closePath();
    Object.assign(ctx, { globalAlpha: alpha, fillStyle: color });
    ctx.fill();
  }
  // Where it runs over the ground: foam along its near foot, and before it.
  const under = run(near, 0)[0],
    ahead = near.at(0.34, 0);
  for (const [color, scale] of [
    [colors.foam[1], 1],
    [colors.foam[3], 0.6],
  ]) {
    ctx.beginPath();
    for (const way of [-1, 1])
      for (let i = 0; i <= 30; i++) {
        const v = (way < 0 ? i : 30 - i) / 30,
          high =
            near.height *
            0.1 *
            Math.sin(Math.PI * (0.08 + 0.84 * v)) *
            (0.3 + pbWaterLobes(v * 9 + 60 + way * t * 0.04, seed + way)) *
            scale;
        ctx.lineTo(under.x + (ahead.x - under.x) * v, under.y + (ahead.y - under.y) * v + way * high * (way > 0 ? 0.5 : 1));
      }
    ctx.closePath();
    Object.assign(ctx, { globalAlpha: alpha, fillStyle: color });
    ctx.fill();
  }
  const foot = far
    .filter((cut) => cut.k % 2)
    .map((cut) => {
      const p = cut.at(0.32, 0);
      return [p.x + cut.nx * 5 * (pbWaterHash(cut.k + 3) - 0.5), p.y - 1, cut.height * (0.025 + 0.035 * pbWaterHash(cut.k + seed))];
    });
  const tip = run(near, 0)[6];
  for (let i = 0; i < 4; i++) {
    const length = near.height * (0.1 + 0.1 * pbWaterWobble(t * 0.08 + i * 3, seed));
    pbWaterTongue(
      ctx,
      tip.x - near.nx * near.height * 0.09 * i,
      tip.y - near.height * (0.02 + 0.07 * i),
      { x: near.nx * length * (0.7 - 0.2 * i), y: length * (0.9 + 0.12 * i) },
      near.height * 0.05,
      [colors.foam[1], colors.foam[2], colors.foam[3]],
      alpha,
    );
  }
  pbWaterDots(ctx, foot, colors.foam[3], alpha);
}

/** A wave seen from before or behind: a steep side in bands, water climbing it, and a lip of foam that breaks over its face. */
function pbWaterWaveFront(ctx, cuts, colors, alpha, t, seed) {
  const facing = cuts[cuts.length >> 1].ny > -0.25; // its face is seen, else its back
  const band = (from, to, color, a = 1) => {
    ctx.beginPath();
    for (const cut of cuts) {
      const p = from(cut);
      ctx.lineTo(p.x, p.y);
    }
    for (let i = cuts.length - 1; i >= 0; i--) {
      const p = to(cuts[i]);
      ctx.lineTo(p.x, p.y);
    }
    ctx.closePath();
    Object.assign(ctx, { globalAlpha: alpha * a, fillStyle: color });
    ctx.fill();
  };
  /** The face leans in under the crest; the back slopes away behind it. */
  const face = (cut, up) => cut.at(0.16 - 0.2 * Math.sin(Math.min(1, up) * Math.PI * 0.8) + 0.06 * up, up),
    back = (cut, up) => cut.at(-0.5 * (1 - up ** 1.6) + 0.04, up),
    side = facing ? face : back,
    shades = facing ? colors.face : colors.body;
  if (facing) band((cut) => back(cut, 0), (cut) => back(cut, 1), colors.body[1]); // prettier-ignore
  else band((cut) => face(cut, 0), (cut) => face(cut, 1), colors.face[0]); // prettier-ignore
  // Its side in bands, deep at the foot, pale under the crest; their edges roll along it.
  [0, 0.16, 0.36, 0.58, 0.8].forEach((from, k) => {
    const edge = (cut) =>
      side(
        cut,
        k && from + 0.2 * (pbWaterWobble(cut.i / 4 + k * 9 - t * 0.04, seed + k) - 0.5) + 0.03 * Math.sin(cut.i * 0.7 + k * 2 + t * 0.06),
      );
    band(edge, (cut) => side(cut, 1), shades[k]);
  });
  // Water drawn up its side, leaning over as it climbs.
  for (let i = 0; i < cuts.at(-1).i - cuts[0].i; i++) {
    const cut = cuts[Math.floor(pbWaterHash(i * 3 + seed) * cuts.length)],
      top = (pbWaterHash(i * 3 + 1) + t * 0.022 * (0.7 + 0.6 * pbWaterHash(i))) % 1.3,
      from = Math.max(0.03, top - 0.34),
      to = Math.min(0.95, top),
      lean = cut.height * 0.16 * (pbWaterHash(i + 60) - 0.35);
    if (to <= from) continue;
    const [a, b, c] = [from, (from + to) / 2, to].map((up) => side(cut, up)),
      half = Math.max(0.5, cut.height * 0.014);
    Object.assign(ctx, { globalAlpha: alpha * 0.7, fillStyle: i % 3 ? shades[4] : '#ffffff' });
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.quadraticCurveTo(b.x - half, b.y, c.x + lean, c.y);
    ctx.quadraticCurveTo(b.x + half, b.y, a.x, a.y);
    ctx.fill();
  }
  const tip = (cut) => cut.at(0.04 + 0.3 * cut.lip, 1 - 0.22 * cut.lip),
    lobes = (cut, size, seedOf, every = 2.6) => cut.height * size * pbWaterLobes(cut.i / every + t * 0.03, seedOf);
  if (facing) {
    band(tip, (cut) => face(cut, 0.56 - 0.1 * cut.lip), colors.face[0], 0.45); // the hollow under its lip
    band((cut) => cut.at(0, 1), tip, shades[3]); // the lip, pale: light comes through it
    band((cut) => cut.at(0, 1), (cut) => cut.at(0.02 + 0.12 * cut.lip, 1 - 0.07 * cut.lip), shades[4]); // prettier-ignore
  }
  // The foam it breaks into: one mass along the lip, its under edge in claws, its top in lobes of two sizes.
  const edge = facing ? tip : (cut) => cut.at(0.04, 0.97),
    claw = (cut) => cut.height * (facing ? 0.2 : 0.1) * (0.35 + 0.65 * cut.lip) * pbWaterLobes(cut.i / 2.4 + t * 0.02, seed + 12) ** 1.5;
  for (const [color, scale, drop] of [
    [colors.foam[1], 1, 0.02],
    [colors.foam[3], 0.6, 0],
  ])
    band(
      (cut) => {
        const p = edge(cut);
        return { x: p.x, y: p.y - (lobes(cut, 0.11, seed + 5) + lobes(cut, 0.06, seed + 7, 1.3) + cut.height * 0.02) * scale };
      },
      (cut) => {
        const p = edge(cut);
        return { x: p.x, y: p.y + (claw(cut) + cut.height * 0.03) * scale + cut.height * drop };
      },
      color,
    );
  band(
    (cut) => {
      const p = face(cut, 0);
      return { x: p.x, y: p.y - lobes(cut, 0.09, seed + 8, 1.6) };
    },
    (cut) => {
      const p = face(cut, 0);
      return { x: p.x, y: p.y + lobes(cut, 0.05, seed + 8, 1.6) };
    },
    colors.foam[2],
    0.9,
  );
}

/** A ball of churning foam. */
function pbWaterFoamBall(ctx, x, y, radius, palette, alpha, t) {
  for (const [color, scale] of [
    [palette[3], 1],
    ['#ffffff', 0.72],
  ]) {
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * Math.PI * 2,
        r = radius * scale * (0.82 + 0.3 * pbWaterLobes((i / 40) * 8, 60 + Math.floor(t / 5)));
      ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    }
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/**
 * A splash that keeps bursting while water strikes there: tongues and drops thrown back round a ball of foam.
 * @param {number} angle  the way the water came
 */
function pbWaterSplash(ctx, x, y, angle, size, palette, alpha, t) {
  const drops = [];
  for (let i = 0; i < 9; i++) {
    const clock = t / 15 + pbWaterHash(i + 3),
      age = clock % 1,
      turn = Math.floor(clock),
      a = angle + Math.PI + (pbWaterHash(i * 7 + turn * 13) - 0.5) * 4.2,
      reach = size * (0.8 + 0.8 * pbWaterHash(i + turn * 5)) * Math.min(1, age * 2.2),
      fall = size * 0.9 * age * age,
      foot = { x: x + Math.cos(a) * size * (0.3 + 0.5 * age), y: y + Math.sin(a) * size * (0.3 + 0.5 * age) + fall * 0.6 };
    pbWaterTongue(
      ctx,
      foot.x,
      foot.y,
      { x: Math.cos(a) * reach, y: Math.sin(a) * reach * 0.85 + fall * 0.4 },
      1.2 + size * 0.22 * (1.05 - age),
      [palette[1], palette[2], palette[4]],
      alpha * Math.min(1, 2.4 * (1 - age)),
    );
    drops.push([
      x + Math.cos(a + 0.35) * reach * (1.3 + age),
      y + Math.sin(a + 0.35) * reach * (1.1 + age) + fall * 1.6,
      size * 0.075 * (1.4 - age),
    ]);
  }
  pbWaterDots(ctx, drops, palette[3], alpha * 0.95);
  pbWaterFoamBall(ctx, x, y, size * 0.72, palette, alpha, t);
  ctx.globalAlpha = 1;
}

/**
 * A jet under pressure (Hydro Pump, Hydro Cannon): a column of water twisting as it rushes, white at its heart, foam boiling off its
 * edges, bursting where it strikes.
 * @param {ReturnType<typeof pbWaterPath>} line
 * @param {number} space  how many times as wide as `line` its user's effects are (patch 39)
 */
function pbWaterJet(ctx, line, palette, alpha, t, space) {
  // It leaves the mouth narrow, and the widest ones are drawn a little slimmer than the engine's, which hid both Pokémon. A giant's is
  // no wider than its length allows, or it would be a blob up close.
  for (const point of line) {
    const r = Math.min(point.r * space, Math.max(point.r, line.long / 4));
    point.r = (r > 10 ? 10 + (r - 10) * 0.45 : r) * Math.min(1, 0.42 + point.s / 70);
  }
  line.widest = Math.max(...line.map((point) => point.r));
  const { long: length, cuts, widest } = line,
    speed = 8,
    [start, end] = [line[0], line[cuts]],
    angle = Math.atan2(end.y - start.y, end.x - start.x),
    flow = { run: t * speed, long: widest * 2.2 + 8 },
    fill = (color, a, ...shape) => pbWaterBody(ctx, line, flow, color, alpha * a, ...shape);
  const at = (s) => line[Math.max(0, Math.min(cuts, Math.round((s / length) * cuts)))];
  ctx.save();
  fill(palette[3], 0.3, 1.3, 0, 0.26, 1); // the mist round it
  fill(palette[1], 1, 1.02, 0, 0.15, 5);
  fill(palette[2], 1, 0.84, 0.07, 0.16, 9);
  const bands = [
    [0, palette[1], 0.75, 0.2],
    [0.45, palette[3], 0.9, 0.15],
  ];
  pbWaterTwist(ctx, line, widest * 7, bands, alpha, t * speed * 0.8);
  fill(palette[3], 0.75, 0.42, 0.06, 0.3, 13);
  fill('#ffffff', 0.95, 0.24, 0.06, 0.4, 17);
  // Streaks rushing along it.
  for (let i = 0; i < Math.min(26, (length * Math.sqrt(widest)) / 34); i++) {
    const size = 14 + 26 * pbWaterHash(i * 3 + 2),
      lane = (pbWaterHash(i * 3 + 1) * 2 - 1) * 0.8,
      head = (pbWaterHash(i * 3 + 3) * (length + size) + t * speed * (1 + 0.5 * pbWaterHash(i + 40))) % (length + size),
      [a, b] = [at(Math.max(0, Math.min(length, head - size))), at(Math.min(length, head))];
    Object.assign(ctx, {
      globalAlpha: alpha * 0.8,
      strokeStyle: i % 3 ? '#ffffff' : palette[3],
      lineWidth: Math.max(0.6, widest * 0.06),
      lineCap: 'round',
    });
    ctx.beginPath();
    ctx.moveTo(a.x + a.nx * a.r * lane, a.y + a.ny * a.r * lane);
    ctx.lineTo(b.x + b.nx * b.r * lane, b.y + b.ny * b.r * lane);
    ctx.stroke();
  }
  pbWaterEdgeFoam(ctx, line, Math.min(4.5, 0.8 + widest * 0.24), [palette[3], '#ffffff'], alpha, t * speed * 0.7);
  ctx.restore();
  pbWaterFoamBall(ctx, start.x, start.y, start.r + 1.5, palette, alpha, t);
  pbWaterSplash(ctx, end.x, end.y, angle, Math.min(16, widest * 1.1, length * 0.14), palette, alpha, t);
}

/** A jet of drops thrown out of a hit, in place of the engine's bent tube (its gMe): along `path`, thinning behind its head. */
function pbWaterSpurt(ctx, path, half, palette, alpha, t) {
  const head = path.at(-1);
  pbWaterStream(ctx, path, (at) => half * (0.2 + 0.8 * at), palette, alpha, t);
  pbWaterDots(ctx, [[head.x, head.y, half * 1.05]], palette[2], alpha);
  pbWaterDots(ctx, [[head.x - half * 0.3, head.y - half * 0.35, half * 0.45]], '#ffffff', alpha);
}

/** A ring of foam running out over the ground, in place of the engine's outlined shock ring (its x1). */
function pbWaterRipple(ctx, x, y, radius, flat, alpha, width, t) {
  for (const [color, scale, a] of [
    ['#a2dcfa', 1, 0.55],
    ['#ffffff', 0.5, 0.9],
  ]) {
    ctx.beginPath();
    for (const way of [1, -1])
      for (let i = 0; i <= 64; i++) {
        const angle = (way * i * Math.PI) / 32,
          r = Math.max(0, radius + way * width * scale * (0.25 + 0.75 * pbWaterLobes(((i % 64) / 64) * 26 + 80, 90)));
        ctx.lineTo(x + Math.cos(angle) * r, y + Math.sin(angle) * r * flat);
      }
    Object.assign(ctx, { globalAlpha: alpha * a, fillStyle: color });
    ctx.fill('evenodd');
  }
  ctx.globalAlpha = 1;
}

/** A straight wave running at `angle` from (x, y), in place of the engine's solid wall of profiles (its xGe and yEs). */
function pbWaterWall(ctx, x, y, angle, half, height, curl, alpha, t, seed) {
  const [nx, ny] = [Math.cos(angle), Math.sin(angle)];
  pbWaterWave(ctx, {
    base: (u) => ({ x: x - ny * u * half, y: y + nx * u * half * 0.34, nx, ny }),
    h: (u) => height * (1 - Math.abs(u) ** 3 * 0.75),
    lip: 0.35 + 0.65 * curl,
    P: PB_WATER_WALL,
    tk: t,
    a: alpha,
    seed,
  });
}
const PB_WATER_WALL = {
  body: ['#123c78', '#1c5ca6', '#2f82cc', '#58aee6', '#9bd8f6'],
  face: ['#174a8e', '#2168b6', '#3a92d8', '#6cc0ee', '#b4e6fa'],
  foam: ['#7fb6de', '#bfe2f5', '#ffffff', '#ffffff'],
};

/** A tail swung inside a spiral of water (Aqua Tail), in place of the engine's ribbed sleeve and net (its Qke). */
function pbWaterTail(ctx, points, size, alpha, t) {
  const palette = PB_WATER_SPIRAL,
    line = pbWaterPath(points, (at) => size * 0.5 * (0.45 + 0.75 * Math.sin(Math.min(1, at * 1.1) * Math.PI * 0.62)));
  if (!line) return;
  const { widest, cuts } = line,
    flow = { run: t * 3.4, long: 18 },
    fill = (color, a, ...shape) => pbWaterBody(ctx, line, flow, color, alpha * a, ...shape);
  ctx.save();
  if (alpha < 0.5) {
    fill(palette[2], 0.8, 0.8, 0, 0.2, 5); // where it has just been
    ctx.restore();
    ctx.globalAlpha = 1;
    return;
  }
  fill(palette[3], 0.3, 1.25, 0, 0.26, 1);
  fill(palette[1], 0.7, 1, 0, 0.18, 5);
  fill(palette[2], 0.65, 0.8, 0.1, 0.18, 9);
  const bands = [
    [0, palette[1], 0.8, 0.3],
    [0.3, palette[3], 0.95, 0.26],
    [0.36, '#ffffff', 0.95, 0.12],
    [0.7, palette[4], 0.9, 0.12],
  ];
  pbWaterTwist(ctx, line, widest * 3.4, bands, alpha, flow.run);
  pbWaterEdgeFoam(ctx, line, 1 + widest * 0.2, [palette[3], '#ffffff'], alpha, flow.run);
  ctx.restore();
  const [before, tip] = [line[cuts - 3], line[cuts]];
  pbWaterSplash(ctx, tip.x, tip.y, Math.atan2(before.y - tip.y, before.x - tip.x), widest * 0.95, palette, alpha, t);
}
const PB_WATER_SPIRAL = ['#123c78', '#1f6fc4', '#3f9fe8', '#a4e0fb', '#e8faff'];

/**
 * The water a Pokémon rams its way through (Liquidation), in place of the engine's smooth shell (its rW0): a bow wave before it and
 * water torn back past its sides. (x, y) is its front; `over` the part drawn over the Pokémon, thin enough to see it through.
 */
function pbWaterCloak(ctx, x, y, angle, length, half, alpha, t, palette, over) {
  const [ux, uy] = [Math.cos(angle), Math.sin(angle)],
    points = Array.from({ length: 12 }, (_, i) => ({ x: x - ux * length * (i / 11), y: y - uy * length * (i / 11) })),
    line = pbWaterPath(points, (at) => half * 1.1 * (at < 0.3 ? Math.sqrt(at / 0.3) : 1 - 0.75 * ((at - 0.3) / 0.7) ** 1.5) + 1);
  if (!line) return;
  const flow = { run: t * 6, long: 16 },
    fill = (color, a, ...shape) => pbWaterBody(ctx, line, flow, color, alpha * a, ...shape);
  ctx.save();
  if (!over) {
    fill(palette[3], 0.3, 1.3, 0, 0.3, 1);
    fill(palette[1], 0.95, 1.05, 0, 0.24, 5);
    fill(palette[2], 0.9, 0.82, 0.08, 0.24, 9);
  } else fill(palette[2], 0.25, 0.95, 0, 0.2, 9);
  const bands = over
    ? [[0.3, palette[3], 0.75, 0.12]]
    : [
        [0, palette[1], 0.7, 0.2],
        [0.45, palette[3], 0.9, 0.16],
      ];
  pbWaterTwist(ctx, line, Math.max(16, half * 2.4), bands, alpha, flow.run);
  pbWaterEdgeFoam(ctx, line, Math.min(4, 1 + half * 0.2), [palette[3], '#ffffff'], alpha, flow.run);
  // The bow wave: foam pushed up before it, thrown back to both sides.
  const bow = (scale, color, a) => {
    ctx.beginPath();
    for (const way of [1, -1])
      for (let i = 0; i <= 14; i++) {
        const v = (way > 0 ? i : 14 - i) / 7 - 1,
          thick = half * 0.34 * scale * (1 - v * v * 0.8) * (0.8 + 0.5 * pbWaterLobes(v * 4 + 50 - t * 0.5 * Math.sign(v), 70)),
          back = half * 0.9 * v * v - (way > 0 ? thick : -thick * 0.3),
          wide = v * half * 1.15;
        ctx.lineTo(x - ux * back - uy * wide, y - uy * back + ux * wide);
      }
    ctx.closePath();
    Object.assign(ctx, { globalAlpha: alpha * a, fillStyle: color });
    ctx.fill();
  };
  bow(1.25, palette[3], 0.95);
  bow(0.8, '#ffffff', 1);
  ctx.restore();
  ctx.globalAlpha = 1;
}

/** A sweep of water along an arc (Flip Turn's tail), in place of the engine's layered crescent (its hvs). */
function pbWaterSweep(ctx, x, y, radius, from, to, thick, alpha, t) {
  const points = Array.from({ length: 27 }, (_, i) => {
    const a = from + ((to - from) * i) / 26;
    return { x: x + Math.cos(a) * radius, y: y + Math.sin(a) * radius };
  });
  pbWaterStream(
    ctx,
    points,
    (at) => thick * 0.5 * Math.sin(Math.PI * Math.min(1, at * 1.05)) ** 0.5 * (0.18 + 0.82 * at ** 1.3),
    PB_WATER_SPIRAL,
    alpha,
    t,
  );
}

/** The wake of a Pokémon swimming through the ground (Flip Turn), in place of the engine's outlined channel (its J_e): oldest point first. */
function pbWaterWake(ctx, path, half, alpha, t) {
  const line = pbWaterPath(path, (at) => half * (0.35 + 0.5 * at));
  if (!line) return;
  const flow = { run: t * 1.2, long: 14 },
    palette = PB_WATER_SPIRAL;
  ctx.save();
  pbWaterBody(ctx, line, flow, palette[1], alpha * 0.5, 1.15, 0, 0.3, 1);
  pbWaterBody(ctx, line, flow, palette[2], alpha * 0.75, 0.75, 0, 0.3, 5);
  pbWaterBody(ctx, line, flow, palette[3], alpha * 0.6, 0.3, 0, 0.7, 9);
  pbWaterEdgeFoam(ctx, line, Math.min(2.2, half * 0.3), [palette[3], '#ffffff'], alpha * 0.8, flow.run);
  ctx.restore();
  ctx.globalAlpha = 1;
}

/** What the shapes of the visual being looked over are (pbWaterVisual), or null while one is drawn. */
let pbWaterSeen = null;

/** The engine's tube: see pbWaterStream. */
function pbWaterTube(ctx, points, halfWidth, palette, alpha, t) {
  // (looked over in its move's space, patch 39, where its width is asked for; drawn afterwards in the arena's. What is a jet is told by
  // the width its author gave it.)
  if (pbWaterSeen)
    pbWaterSeen.push({
      line: pbWaterPath(
        points.map(({ x, y }) => ({ x: x * pbSpace, y: y * pbSpace })),
        halfWidth,
      ),
      space: pbSpace,
      palette,
      alpha,
      t,
    });
  else pbWaterStream(ctx, points, halfWidth, palette, alpha, t);
}

/** The engine's straight beams of pixels with chevrons on them (its xVs, F8s and G6s), from (x0, y0) to (x1, y1), as wide as `width`. */
function pbWaterBeam(ctx, x0, y0, x1, y1, width, t, alpha) {
  if (alpha <= 0.02) return;
  const ends = [
    { x: x0, y: y0 },
    { x: x1, y: y1 },
  ];
  pbWaterTube(ctx, ends, (at) => (width / 2) * (1 + 0.2 * at), PB_WATER_SPIRAL, alpha, t);
}

/** The spout a Pokémon throws at the sky for rain, in place of the engine's string of balls (in its lcs): from (x, from) up to `to`. */
function pbWaterSpout(ctx, x, from, to, alpha, t) {
  const points = Array.from({ length: 24 }, (_, i) => ({
    x: x + Math.sin(t * 0.2 + i * 0.5) * (i / 12),
    y: from + ((to - from) * i) / 23,
  }));
  pbWaterTube(ctx, points, (at) => 3.2 + 6.5 * at, PB_WATER_SPIRAL, alpha, t);
}

/** A canvas nothing is drawn on. */
const pbNoCanvas = (() => {
  let blank = null;
  return () => {
    if (blank) return blank;
    blank = { canvas: { width: 0, height: 0 } };
    const gradient = { addColorStop() {} };
    for (const name of Object.getOwnPropertyNames(CanvasRenderingContext2D.prototype)) {
      const { value } = Object.getOwnPropertyDescriptor(CanvasRenderingContext2D.prototype, name);
      if (typeof value === 'function') blank[name] = /^create/.test(name) ? () => gradient : () => {};
    }
    blank.getTransform = () => new DOMMatrix();
    return blank;
  };
})();

/** The jets a visual draws (pbWaterJetsOf). */
function pbWaterJets(battle, visual) {
  const tubes = (pbWaterSeen = []);
  visual.draw(pbNoCanvas(), battle.frame, visual.age);
  pbWaterSeen = null;
  return pbWaterJetsOf(tubes);
}

/**
 * The jets among a visual's tubes: the widest, most solid tube of each bundle of long straight tubes (drawn over each other from one
 * place: a glow round a core), and the straight tubes that run into one of those where it starts, however short (Blastoise's two
 * cannons feeding its Hydro Pump). Two jets fired side by side from two places stay two.
 */
function pbWaterJetsOf(tubes) {
  const straight = [];
  for (const { line, space, palette, alpha, t } of tubes.sort((a, b) => b.alpha - a.alpha))
    if (line && line.widest >= 2.2 && pbIsJet(line)) straight.push({ line, middle: line[line.cuts >> 1], space, palette, alpha, t });
  const near = (a, b, distance) => Math.hypot(a.x - b.x, a.y - b.y) < distance,
    alongside = (jet, tube) => near(jet.middle, tube.middle, jet.line.widest + tube.line.widest),
    bundled = (jet, tube) =>
      alongside(jet, tube) &&
      [jet.line[0], jet.line[jet.line.cuts]].some((end) => near(end, tube.line[0], (jet.line.widest + tube.line.widest) / 2)),
    jets = [];
  for (const tube of straight) if (tube.line.long >= 26 && !jets.some((jet) => bundled(jet, tube))) jets.push(tube);
  const feeders = straight.filter(
    (tube) =>
      !jets.includes(tube) && jets.some((jet) => near(jet.line[0], tube.line[tube.line.cuts], jet.line.widest) && !alongside(jet, tube)),
  );
  return jets.concat(feeders);
}

/**
 * Draws one of a Water move's visuals. One that holds jets is drawn as those and nothing else: what the engine put on them is left out.
 * A Surf's wave (wave14, the engine's mark) stays as drawn: the tubes in it are the humps of the Gyarados that rides it.
 */
function pbWaterVisual(battle, ctx, visual, wipe) {
  pbWaterNow = visual.wave14 ? null : visual.pbFlame;
  const wiped = wipe(ctx, visual, battle),
    jets = pbWaterNow ? pbWaterJets(battle, visual) : [];
  if (jets.length) for (const { line, space, palette, alpha, t } of jets) pbWaterJet(ctx, line, palette, alpha, t, space);
  else visual.draw(ctx, battle.frame, visual.age);
  if (wiped) ctx.restore();
  pbWaterNow = null;
}
