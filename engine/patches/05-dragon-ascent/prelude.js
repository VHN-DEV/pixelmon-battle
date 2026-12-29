// Engine patch 05-dragon-ascent: Rayquaza's Dragon Ascent, played as in the anime.
//
// The engine's own version (its move Xt1) flew out of sight, put a marker over the target and dropped straight down on it in soft
// green puffs. This one keeps the move's rules and numbers (power, range, cooldown, who it hits and how hard, the dodge warning, the
// user's Def / Sp. Def falling after a hit) and plays it as the anime does, in the battle's pixel style:
//   1. coil     it gathers itself (its Charge pose), facing the target
//   2. ascent   it shoots straight up (Ascend pose), the camera widening to keep it in view, speed lines and wind under it
//   3. aura     an aura in its colour runs down its body from head to tail and stays on it
//   4. turn     it rolls smoothly round until it faces the way the dive sets off (the "spiral" variant curls a full turn first)
//   5. dive     body held straight as a spear (its Dive sheets, made by tools/sprites/rayquaza-dive.js), it comes down at a slant,
//               faster and faster, a long comet streak behind it: straight through a target in the air; at one on the ground in a
//               curve that bottoms out at it (a straight line would drive it into the ground)
//   6. impact   hit: where it meets the target a light flares up as it closes in and bursts as it goes through (white-hot core,
//               yellow-white and green bloom, rays, the floor lit under it), white flash, pixel shockwave, sparks, shake.
//               Dodged: no light, no flash, nothing hit, it just goes on.
//   7. pull-out it carries on past the spot with the dive's speed, U-turns to one side (a turn up the screen is a climb: "and up
//               again"), its body curving, slows to a stop with its head coming round to the target, and eases down to hovering
// The dive and the pull-out are one path measured by its length on screen, so the speed and the heading never jump; at speed,
// copies of it fill the stretch it crossed since the last frame.
// Its energy is the anime's: green flames round a yellow-white core (Mega Rayquaza's core a warmer gold). A version without the Ascend / Dive sheets uses Walk / Attack.
// Rayquaza and Mega Rayquaza (shiny or not) play it as a film instead (pbDragonAscentFilm): frames rendered from their 3D models by
// tools/sprites/dragon-ascent/export.py, with the same rules. Its other looks (Altcolor) play it as above.
// The edit (edits.js) makes the move's run() call pbDragonAscent.

/** Energy colours [r, g, b], as in the anime: aura (outer green flame), light (inner lime), core (the hottest, yellow-white). */
const PB_DA_COLORS = {
  normal: { aura: [52, 214, 84], light: [168, 255, 112], core: [246, 255, 204] },
  mega: { aura: [36, 196, 92], light: [190, 250, 96], core: [255, 244, 170] },
};

/** How high it climbs: the camera widens to keep it in view, as in the anime's wide shot of the sky. */
const PB_DA_PEAK = 150;

/** The pull-out's size at full scale, in the battle's units: how far it carries on past the spot, the radius of its U-turn. */
const PB_DA_HOOK = { carry: 40, radius: 40 };

/** Phase lengths in ticks (60 a second): with the settling after, about 1.4 s, plus the hit's own pause. */
const PB_DA_TICKS = { coil: 8, ascent: 12, aura: 8, turn: 8, dive: 11, pullout: 24 };

const pbDaLerp = (a, b, t) => a + (b - a) * t;
const pbDaRgba = ([r, g, b], a) => `rgba(${r},${g},${b},${Math.min(1, a)})`;
const pbDaBody = (f) => ({ x: f.x, y: f.y - f.z - f.bodyH * 0.5 }); // where its body is drawn (the engine's O())
const pbDaAt = (a, b, t) => ({ x: pbDaLerp(a.x, b.x, t), y: pbDaLerp(a.y, b.y, t), z: pbDaLerp(a.z, b.z, t) });

/** The point at t (0..1) on the cubic Bézier curve through p0..p3 ({x, y, z} each). */
function pbDaCubic([p0, p1, p2, p3], t) {
  const s = 1 - t, w = [s * s * s, 3 * s * s * t, 3 * s * t * t, t * t * t];
  const sum = (k) => w[0] * p0[k] + w[1] * p1[k] + w[2] * p2[k] + w[3] * p3[k];
  return { x: sum('x'), y: sum('y'), z: sum('z') };
}

/**
 * The dive and the pull-out as one path through the spot it aims at, sampled by its length on screen so that it can be travelled
 * at any speed without a jump. Down to the spot: straight at a target in the air; at one on the ground a curve that bottoms out
 * level there. Then on the way it came and round a U-turn to the side with more room, ending heading back toward the spot.
 * @param {{x: number, y: number}} hit  the spot
 * @param {{x: number, y: number, z: number}} from  where the dive starts
 * @param {number|null} airZ  the height it meets a target in the air at; null for a target on the ground
 * @param {{ low: number, bodyH: number, bounds: object }} o  the lowest height it flies at, its body's height, the arena
 */
function pbDaPlanPath(hit, from, airZ, { low, bodyH, bounds }) {
  const run = Math.hypot(hit.x - from.x, hit.y - from.y) || 1, ux = (hit.x - from.x) / run, uy = (hit.y - from.y) / run;
  const meet = { x: hit.x, y: hit.y, z: airZ ?? low };
  const dive = airZ != null
    ? [from, pbDaAt(from, meet, 1 / 3), pbDaAt(from, meet, 2 / 3), meet]
    : [from, pbDaAt(from, meet, 0.4), { x: hit.x - ux * run * 0.3, y: hit.y - uy * run * 0.3, z: low }, meet];
  // The pull-out is shaped on screen. A step up the screen is made as a climb (the sky always has room, and it is the anime's
  // "and up again"); a step down the screen covers ground toward the viewer. Its heading on screen as it gets there:
  const sx = meet.x - from.x, sy = airZ != null ? meet.y - meet.z - (from.y - from.z) : meet.y - from.y, sl = Math.hypot(sx, sy) || 1;
  const hx = airZ != null ? sx / sl : ux, hy = airZ != null ? sy / sl : uy;
  const lift = (x, y) => ({ x, y: Math.max(0, y), z: Math.max(0, -y) }); // a step of 1 on screen, as a move in the world
  const move = (p, v, d) => ({ x: p.x + v.x * d, y: p.y + v.y * d, z: p.z + v.z * d });
  /**
   * On the way it arrived for a moment, then a half circle (radius r on screen) to one side, ending heading back. A cubic's half
   * circle has its controls 4/3 r out. Where the arena is tight it all shrinks (k) to fit: a tighter, quicker turn.
   */
  const hook = (k, side) => {
    const r = PB_DA_HOOK.radius * k, ahead = lift(hx, hy), across = lift(-hy * side, hx * side);
    const a = move(meet, ahead, PB_DA_HOOK.carry * k), c = move(a, across, 2 * r);
    return [
      [meet, pbDaAt(meet, a, 1 / 3), pbDaAt(meet, a, 2 / 3), a],
      [a, move(a, ahead, (4 / 3) * r), move(c, ahead, (4 / 3) * r), c],
    ];
  };
  const inside = (p) => p.x >= bounds.minX && p.x <= bounds.maxX && p.y >= bounds.minY && p.y <= bounds.maxY;
  const N = 40, fits = (parts) => parts.every((part) => Array.from({ length: 9 }, (_, i) => pbDaCubic(part, i / 8)).every(inside));
  /** The biggest hook (k of full size) that fits in the arena turning to that side. */
  const room = (side) => {
    let k = 1;
    while (k > 0.1 && !fits(hook(k, side))) k *= 0.9;
    return k;
  };
  const [k, side] = [[room(1), 1], [room(-1), -1]].reduce((best, s) => (s[0] > best[0] ? s : best)); // the roomier side
  const points = [];
  for (let i = 0; i <= N; i++) points.push(pbDaCubic(dive, i / N));
  for (const part of hook(k, side)) for (let i = 1; i <= N; i++) points.push(pbDaCubic(part, i / N));
  const screen = points.map((p) => [p.x, p.y - p.z - bodyH * 0.5]), dist = [0];
  for (let i = 1; i < screen.length; i++) dist.push(dist[i - 1] + Math.hypot(screen[i][0] - screen[i - 1][0], screen[i][1] - screen[i - 1][1]));
  return { points, screen, dist, impact: dist[N], total: dist.at(-1) };
}

/** Where it is on the path once it has covered d of its length (clamped to the path). */
function pbDaPointAt(path, d) {
  const { points, dist } = path, at = Math.max(0, Math.min(path.total, d));
  let i = 1;
  while (i < dist.length - 1 && dist[i] < at) i++;
  return pbDaAt(points[i - 1], points[i], (at - dist[i - 1]) / (dist[i] - dist[i - 1] || 1));
}

/** Which way it heads on screen at d along the path. */
function pbDaHeadingAt(path, d) {
  const a = pbDaPointAt(path, d - 3), c = pbDaPointAt(path, d + 3);
  return Math.atan2(c.y - c.z - (a.y - a.z), c.x - a.x);
}

/**
 * Square pixels snapped to the sprites' pixel grid (unit), filled at once so overlapping squares do not stack their alpha.
 * @param {Array<[number, number, number]>} points  [x, y, size]
 */
function pbDaBlocks(ctx, points, rgb, alpha, unit) {
  if (alpha <= 0.02 || !points.length) return;
  ctx.fillStyle = pbDaRgba(rgb, alpha);
  ctx.beginPath();
  for (const [x, y, size] of points) {
    const n = Math.max(1, Math.round(size / unit)) * unit;
    ctx.rect(Math.round((x - n / 2) / unit) * unit, Math.round((y - n / 2) / unit) * unit, n, n);
  }
  ctx.fill();
}

/** A pixel ellipse on the ground (rx across, half that deep). */
function pbDaRing(ctx, x, y, rx, rgb, alpha, unit) {
  const count = Math.max(12, Math.ceil((2 * Math.PI * rx) / unit));
  const points = Array.from({ length: count }, (_, i) => {
    const a = (i / count) * Math.PI * 2;
    return [x + Math.cos(a) * rx, y + Math.sin(a) * rx * 0.5, unit];
  });
  pbDaBlocks(ctx, points, rgb, alpha, unit);
}

/** A tapered streak along points [x, y], thin at the first and w wide at the last: aura, light and core layers. */
function pbDaStreak(ctx, s, colors, unit) {
  const p = s.points, at = [0];
  if (p.length < 2 || s.k <= 0.02) return;
  for (let i = 1; i < p.length; i++) at.push(at[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
  const len = at.at(-1), outer = [], inner = [], core = [];
  if (len < 2) return;
  for (let i = 1; i < p.length; i++) {
    const [x0, y0] = p[i - 1], [x1, y1] = p[i], seg = at[i] - at[i - 1];
    for (let d = 0; d < seg; d += unit) {
      const f = (at[i - 1] + d) / len, x = x0 + ((x1 - x0) * d) / seg, y = y0 + ((y1 - y0) * d) / seg, w = s.w * (0.15 + 0.85 * f * f);
      outer.push([x, y, w]);
      inner.push([x, y, w * 0.55]);
      if (f > 0.3) core.push([x, y, w * 0.22]);
    }
  }
  pbDaBlocks(ctx, outer, colors.aura, 0.45 * s.k, unit);
  pbDaBlocks(ctx, inner, colors.light, 0.8 * s.k, unit);
  pbDaBlocks(ctx, core, colors.core, s.k, unit);
}

/** Its sky effects, drawn just behind it: the take-off and comet streaks and the speed lines. */
function pbDaDrawSky(ctx, st, colors, unit) {
  if (st.rise) pbDaStreak(ctx, st.rise, colors, unit);
  if (st.comet) pbDaStreak(ctx, st.comet, colors, unit);
  for (const l of st.lines) {
    const k = 1 - l.age / l.life, points = [];
    for (let d = 0; d < l.len; d += unit) points.push([l.x + l.ux * d, l.y + l.uy * d, unit]);
    pbDaBlocks(ctx, points, l.core ? colors.core : colors.light, 0.85 * k, unit);
  }
}

/**
 * The light where it meets the target, drawn over everything: as it closes in, a glint that grows (glint 0..1); then the burst, at
 * its brightest at once (held there while the hit freezes the battle), spreading out and fading: a white-hot core, a yellow-white
 * and green bloom, and rays along and across its dive.
 */
function pbDaDrawLight(ctx, st, colors) {
  const at = st.contact;
  if (!at) return;
  const f = st.burst ? st.burst.age / st.burst.life : 0;
  const k = st.burst ? (1 - f) ** 1.5 : 0.7 * st.glint;
  if (k <= 0.02) return;
  const glow = (radius, stops) => {
    const g = ctx.createRadialGradient(at.x, at.y, 0, at.x, at.y, radius);
    for (const [pos, rgb, a] of stops) g.addColorStop(pos, pbDaRgba(rgb, a));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(at.x, at.y, radius, 0, Math.PI * 2);
    ctx.fill();
  };
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const size = st.burst ? 1 + 0.6 * f : 0.35 + 0.4 * st.glint;
  glow(84 * size, [[0, colors.core, 0.9 * k], [0.35, colors.light, 0.45 * k], [1, colors.aura, 0]]);
  glow(26 * size, [[0, [255, 255, 255], k], [0.5, [255, 255, 255], 0.8 * k], [1, colors.core, 0]]);
  // rays: long ones along and across the dive, short ones between, turning a little as they fade
  for (let i = 0; i < 8; i++) {
    const a = at.ang + (i * Math.PI) / 4 + f * 0.35, long = i % 2 === 0;
    const len = (long ? 130 : 64) * size, w = (long ? 4 : 2.5) * (0.5 + 0.5 * k);
    const cx = Math.cos(a), cy = Math.sin(a);
    const ray = ctx.createLinearGradient(at.x, at.y, at.x + cx * len, at.y + cy * len);
    ray.addColorStop(0, pbDaRgba([255, 255, 255], k));
    ray.addColorStop(0.4, pbDaRgba(colors.core, 0.8 * k));
    ray.addColorStop(1, pbDaRgba(colors.light, 0));
    ctx.fillStyle = ray;
    ctx.beginPath();
    ctx.moveTo(at.x - cy * w, at.y + cx * w);
    ctx.lineTo(at.x + cx * len, at.y + cy * len);
    ctx.lineTo(at.x + cy * w, at.y - cx * w);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/** Its ground effects: the warning ring under the target, the impact's shockwave. */
function pbDaDrawFloor(ctx, st, colors, unit) {
  const m = st.mark;
  if (m.k > 0.02) {
    pbDaRing(ctx, m.x, m.y, 12 + 2 * Math.sin(m.t * 0.5), colors.aura, 0.8 * m.k, unit);
    pbDaRing(ctx, m.x, m.y, 5, colors.light, 0.6 * m.k, unit);
  }
  if (st.wave) {
    const f = st.wave.age / 16;
    if (f < 1) {
      pbDaRing(ctx, st.wave.x, st.wave.y, 8 + 58 * f, colors.aura, 0.9 * (1 - f), unit);
      pbDaRing(ctx, st.wave.x, st.wave.y, 4 + 40 * f, colors.core, 1 - f, unit);
    }
  }
}

/**
 * The films, by the sprite they stand in for (Rayquaza's, Mega Rayquaza's): an atlas of frames (each Rayquaza with what it carries,
 * and the blast at the target, as crops) in its colours and one in its shiny colours, packed the same, and their JSON (the frame
 * time, the phases, the hit frame, the meeting point, the trail, each frame's crops, head (its distance along the flight) and body
 * centre, in the film's pixels), all made by tools/sprites/dragon-ascent/export.py. Loaded once; until they are in, the move plays
 * as above. The Mega's tail ends stream out from its body: lean: how far ahead of that centre the body stands as the aura comes; lift: how
 * far above it as it leaves.
 */
const PB_DA_FILMS = { '0384': { name: 'normal', lean: 0, lift: 0 }, '0384-0001': { name: 'mega', lean: 18, lift: 25 } };
if (typeof Image !== 'undefined') {
  for (const film of Object.values(PB_DA_FILMS)) {
    for (const [key, file] of [['img', ''], ['shiny', '-shiny']]) {
      const img = new Image();
      img.onload = () => (film[key] = img);
      img.src = `assets/fx/dragon-ascent-${film.name}${file}.png`;
    }
    fetch(`assets/fx/dragon-ascent-${film.name}.json`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => (film.data = data && { ...data, lean: film.lean, lift: film.lift }))
      .catch(() => {});
  }
}

/** The trail's colours: a lime line, green under it. */
const PB_DA_TRAIL = [[168, 255, 112], [60, 210, 80]];

/**
 * A Rayquaza that the battle draws live (engine patch 84-rayquaza-flight) gathers itself and shoots up as it is, its body following its
 * head, to where the film dives from; there it goes over into the film, as both stand upright and the aura covers it. After the hit it
 * comes out of it the same way, `out` frames into the pull-out, as the aura leaves it. fade: ticks from one to the other.
 */
const PB_DA_LIVE = { out: 19, fade: 5 };

/** How long the trail takes to fade after the hit, in film frames. */
const PB_DA_TRAIL_FADE = 34;

/**
 * Dragon Ascent as a film (film: its JSON, atlas: its frames): its sprite hidden, the frames drawn where it is, then where it will
 * meet the target, so that the dive comes down on it: the climb stretched (or shrunk) to get there, and mirrored for a target on its
 * left. The rules are the move's (pbDragonAscent): the warning as the aura comes, the spot fixed as the dive starts, whoever is
 * there then hit, its defenses falling.
 */
function* pbDragonAscentFilm(b, user, target, move, film, atlas) {
  const rng = b.vrng;
  const k = user.scale; // battle units per film pixel: its pixels are its sprite's
  const at = Object.fromEntries(film.phases.map(([name, first]) => [name, { first }]));
  const last = film.frames.length - 1, lerp = pbDaLerp, lim = b.bounds;
  const isLive = pbRqIsLive(user), middle = isLive ? PB_RQ_LIFT * k : user.bodyH * 0.5; // its body's, above its feet
  /** Where it dives from, for a dive to that side; and how far out of the arena that is. */
  const topAt = (to) => target.x - to * k * (film.target[0] - film.frames[at.aura.first].centre[0] - film.lean);
  const outAt = (to) => Math.max(0, lim.minX - topAt(to), topAt(to) - lim.maxX);
  let side = Math.sign(target.x - user.x) || 1;
  if (isLive && outAt(-side) < outAt(side)) side = -side; // (it flies there itself: over the target, to dive back at it)
  const goes = isLive ? Math.sign(topAt(side) - user.x) || side : side;
  /** Where the film's origin lands when its point (sx, sy) is put on the battle's (x, y). */
  const origin = (x, y, [sx, sy]) => ({ x: x - side * k * sx, y: y - k * sy });
  const start = { x: user.x, y: user.y - user.z - middle }, home = origin(start.x, start.y, film.frames[0].centre), y0 = user.y;
  const toTarget = () => {
    const c = pbDaBody(target);
    return { ...origin(c.x, c.y, film.target), ground: target.y };
  };
  let aim = toTarget(), hit = null, reached = [], frame = -1, fade = 0;
  // the climb is stretched from the user's place to the target's: the film's origin moves from one to the other as its head climbs
  // to the top (by the head's distance along its flight, so the climb is drawn longer or shorter, and nothing slides as it hovers)
  const top = film.frames[at.loop.first - 1].head, bottom = film.frames[0].head;
  /** The film's origin at frame i. */
  const originAt = (i) => {
    // (drawn live it is there as the film takes over: upright, the film's would slide)
    const way = Math.min(1, Math.max(0, isLive ? (i - at.climb.first) / (at.aura.first - at.climb.first) : (film.frames[i].head - bottom) / (top - bottom)));
    const w = isLive ? way * way * (3 - 2 * way) : way;
    return { x: lerp(home.x, aim.x, w), y: lerp(home.y, aim.y, w), ground: lerp(y0, aim.ground, w) };
  };
  const toBattle = (o, [px, py]) => ({ x: o.x + side * k * px, y: o.y + k * py });
  const cam = { ...start, l: 60, t: 60 };

  /** Draws a crop [atlas x, y, w, h, film x, y] in the film's place, mirrored as it flies. */
  const crop = (ctx, o, [ax, ay, w, h, x, y], alpha) => {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.imageSmoothingEnabled = false;
    ctx.translate(o.x, o.y);
    ctx.scale(side * k, k);
    ctx.drawImage(atlas, ax, ay, w, h, x, y, w, h);
    ctx.restore();
  };
  /** The trail across the sky: its nose's places through the dive so far, one film pixel thick, fading after the hit. */
  const trail = (ctx, o, i) => {
    const pts = film.trail.slice(0, Math.max(0, i - at.dive.first + 1));
    const alpha = i < film.hit ? 1 : 1 - (i - film.hit) / PB_DA_TRAIL_FADE;
    if (pts.length < 2 || alpha <= 0) return;
    ctx.save();
    ctx.translate(o.x, o.y);
    ctx.scale(side * k, k);
    PB_DA_TRAIL.forEach((rgb, row) => {
      ctx.fillStyle = pbDaRgba(rgb, alpha);
      ctx.beginPath();
      for (let j = 1; j < pts.length; j++) {
        const [x0, y0p] = pts[j - 1], [x1, y1] = pts[j], n = Math.ceil(Math.hypot(x1 - x0, y1 - y0p));
        for (let s = 0; s < n; s++) ctx.rect(Math.round(x0 + ((x1 - x0) * s) / n), Math.round(y0p + ((y1 - y0p) * s) / n) + row, 1, 1);
      }
      ctx.fill();
    });
    ctx.restore();
  };
  const sky = b.visual({
    layer: 'depth',
    y: () => user.y + 1,
    draw: (ctx) => {
      if (frame < 0) return;
      const i = Math.min(frame, last), o = originAt(i), f = film.frames[i];
      trail(ctx, o, i);
      if (f.body) crop(ctx, o, f.body, fade);
    },
  });
  const blast = b.visual({
    layer: 'top',
    draw: (ctx) => {
      const i = Math.min(frame, last), f = film.frames[i];
      // the glint as it closes in only over the target still there; the blast only on a hit
      const shown = i < film.hit ? hit && Math.hypot(target.x - hit.x, target.y - hit.y) < target.radius + 16 : reached.length > 0;
      if (frame >= 0 && f?.blast && shown) crop(ctx, originAt(i), f.blast, 1);
    },
  });

  user.scripted = true;
  user.face(Math.atan2(target.y - user.y, target.x - user.x));
  if (isLive) user.play('Walk', { loop: true });
  b.sfx('dragon_charge', 0.9, user.x, 0.8);
  /** Drawn live before and after the film: it turns to the side the film shows it from, then its head goes up. */
  const live = (i) => {
    const isOut = i >= at.pull.first + PB_DA_LIVE.out, step = 1 / PB_DA_LIVE.fade;
    fade = isOut ? Math.max(0, fade - step) : i < at.aura.first ? 0 : Math.min(1, fade + step);
    user.alpha = !isOut && fade === 1 ? 0 : 1; // (the film fades in and out over it: neither is ever seen through)
    const up = isOut ? 1 : Math.min(1, Math.max(0, (i - at.climb.first) / 8));
    if (!isOut || fade > 0) user.pbRqLed = (goes > 0 ? 0 : Math.PI) - (goes * up * Math.PI) / 2;
    if (!isOut) return;
    user.face(Math.atan2(target.y - user.y, target.x - user.x));
    if (user.pbRq) return;
    user.play('Idle', { loop: true });
    pbRqStep(user); // (at once: it has not been in sight, and would show the sheet for a tick)
  };
  for (let t = 0; ; t++) {
    const i = Math.floor((t * 1000) / 60 / film.ms);
    if (i > last) break;
    for (let j = frame + 1; j <= i; j++) {
      // what happens as each frame comes up (several when a frame is shorter than a tick)
      if (j === at.climb.first) b.sfx('whirl', 0.8, user.x, 1.1), b.sfx('dash', 0.9, user.x, 0.9);
      if (j === at.aura.first) b.threat(user, target, 'dash'), b.sfx('dragon_charge', 0.8, user.x, 1.3);
      if (j === at.dive.first) {
        hit = { x: target.x, y: target.y }; // the spot is fixed: moving away from it now dodges
        b.sfx('whirl', 1, hit.x, 1.6);
        b.sfx('dash', 1, hit.x, 0.7);
      }
      if (j === film.hit) {
        reached = b.fighters.filter((f) => f !== user && !f.hidden && !f.fainted && Math.hypot(f.x - hit.x, f.y - hit.y) < f.radius + 16);
        if (reached.length) {
          b.addLight(hit.x, hit.y, 90, PB_DA_COLORS[/MEGA/i.test(user.name) ? 'mega' : 'normal'].light, 1, 30);
          b.sfx('explosion', 1, hit.x, 0.8);
          b.sfx('skull_impact', 0.9, hit.x, 0.8);
          b.flash([255, 255, 255], 0.3, 6);
          b.shakeAdd(0.9);
          b.punch(0.22);
          for (const f of b.fighters) {
            if (f === user || f.hidden || f.fainted) continue;
            const d = Math.hypot(f.x - hit.x, f.y - hit.y), away = Math.atan2(f.y - hit.y, f.x - hit.x);
            if (d < f.radius + 16) b.hit(user, f, move, { frac: 1, kb: 4.5, kbAng: away + (d < 2 ? rng.range(0, 6) : 0), hitstop: 12, shake: 0.8, fx: 'dragon', launch: 3, punch: 0.2 });
            else if (d < 70) (f.kvx += Math.cos(away) * 1.5), (f.kvy += Math.sin(away) * 1.5);
          }
          if (Math.min(hit.x, b.W - hit.x, hit.y, b.H - hit.y) < 40) b.splashCrowd(hit.x, hit.y, 1);
        } else b.sfx('whirl', 0.9, hit.x, 1.9);
      }
    }
    frame = i;
    if (isLive) live(i);
    else (fade = Math.min(1, (t + 1) / 6)), (user.alpha = 1 - fade); // its sprite fades into the film
    if (!hit) {
      // until the dive the meeting point follows the target, smoothly
      const next = toTarget();
      aim = { x: lerp(aim.x, next.x, 0.2), y: lerp(aim.y, next.y, 0.2), ground: lerp(aim.ground, next.ground, 0.2) };
    }
    if (i >= at.dive.first && i < film.hit) b.dimT = 0.3;
    // its place in the battle follows the film's body, for the camera, its HP bar and whoever aims at it
    // (live between two of its frames too: they are 30 ms apart)
    const now = isLive && user.alpha ? Math.min(last, (t * 1000) / 60 / film.ms) : i, [c0, c1] = [film.frames[i].centre, film.frames[Math.ceil(now)].centre];
    // (drawn live it goes over into the film, and out of it, where the film's body stands, not at the centre of it all)
    const near = (from, to, until, gone) => (isLive ? Math.max(0, Math.min(1, (now - from) / (to - from), (gone - now) / (gone - until))) : 0), out = at.pull.first + PB_DA_LIVE.out;
    const lean = film.lean * near(at.climb.first, at.aura.first, at.loop.first - 10, at.loop.first), lift = film.lift * near(out - 10, out, out + 4, out + 18);
    const o = originAt(now), c = toBattle(o, [lerp(c0[0], c1[0], now - i) + lean, lerp(c0[1], c1[1], now - i) - lift]);
    user.x = Math.min(lim.maxX, Math.max(lim.minX, c.x));
    user.y = Math.min(lim.maxY, Math.max(lim.minY, o.ground));
    user.z = Math.max(0, user.y - c.y - middle);
    // the camera keeps it, where it started and the target in view, eased
    const pts = [start, pbDaBody(target), c];
    for (const key of ['body', 'blast']) {
      const r = film.frames[i][key];
      if (r) pts.push(toBattle(o, [r[4], r[5]]), toBattle(o, [r[4] + r[2], r[5] + r[3]]));
    }
    const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
    const box = { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2, l: (Math.max(...xs) - Math.min(...xs)) / 2 + 16, t: (Math.max(...ys) - Math.min(...ys)) / 2 + 16 };
    for (const key of ['x', 'y', 'l', 't']) cam[key] = lerp(cam[key], box[key], t ? 0.15 : 1);
    b.camWide = { x: cam.x, y: cam.y, l: cam.l, t: cam.t, b: cam.t, owner: user };
    yield;
  }

  // back to its sprite: the film's last frame fades into it, looking at the target
  user.face(Math.atan2(target.y - user.y, target.x - user.x));
  if (!isLive) user.play('Idle', { loop: true });
  for (let t = 0; t < 8; t++) {
    if (!isLive) (fade = 1 - (t + 1) / 8), (user.alpha = 1 - fade);
    yield;
  }
  sky.dead = blast.dead = true;
  if (b.camWide?.owner === user) b.camWide = null;
  user.scripted = false;
  const z1 = user.z, settled = user.spec.hover || 0;
  if (reached.length) {
    b.changeStage(user, 'def', -1);
    b.changeStage(user, 'spd', -1);
    const c = pbDaBody(user);
    b.text(c.x, c.y - 36, `${user.name}'S DEFENSES FELL!`, { kind: 'status', color: '#9ab8ff', life: 60 });
  } else b.miss(target, move);
  for (let t = 0; t < 14; t++) {
    const f = (t + 1) / 14;
    user.z = pbDaLerp(z1, settled, f * f * (3 - 2 * f));
    yield;
  }
}

/**
 * Dragon Ascent's run(): a generator stepped once a tick by the engine.
 * @param {object} b       the battle
 * @param {object} user    the fighter using it
 * @param {object} target  the fighter it is aimed at
 * @param {object} move    the move (for b.hit / b.miss)
 * @param {{ pickVariant: Function }} engine  the engine's r5 (its variant picker, which the callouts read)
 */
function* pbDragonAscent(b, user, target, move, engine) {
  const film = PB_DA_FILMS[user.sp?.dex], atlas = film && (user.rkShiny ? film.shiny : film.img);
  if (film?.data && atlas) return yield* pbDragonAscentFilm(b, user, target, move, film.data, atlas);
  const T = PB_DA_TICKS, rng = b.vrng, fx = b.fx;
  const variant = engine.pickVariant(b, user, [['comet', 1.2], ['spiral', 0.8]]);
  const colors = /MEGA/i.test(user.name) ? PB_DA_COLORS.mega : PB_DA_COLORS.normal;
  const pose = (name, fallback) => (user.sp?.anims?.[name] ? name : fallback);
  const unit = Math.min(1, Math.max(0.4, user.scale || 1)); // one sprite pixel, in the battle's units
  const sparks = [[0, colors.core, 1], [0.45, colors.light, 1], [1, colors.aura, 0]];
  const st = { rise: null, comet: null, lines: [], wave: null, mark: { x: target.x, y: target.y, k: 0, t: 0 }, contact: null, glint: 0, burst: null };
  const heat = [user.heatRgb, user.heatTint || 0], action = user.action;
  let done = false, aura = 0;
  const restore = () => ([user.heatRgb, user.heatTint] = heat);

  b.visual({ layer: 'depth', y: () => user.y - 0.5, draw: (ctx) => pbDaDrawSky(ctx, st, colors, unit) });
  b.visual({ layer: 'ground', draw: (ctx) => pbDaDrawFloor(ctx, st, colors, unit) });
  b.visual({ layer: 'top', draw: (ctx) => pbDaDrawLight(ctx, st, colors) });
  // the engine drops the user's visuals when its move is cut short, but not the tint on its body: this one, owned by the battle, puts
  // the tint back then
  b.visual({ owner: b, update: () => done || (user.action !== action && (restore(), true)) });

  /** Once a tick: the aura on its body, its afterimages and particles, and the effects' ageing. */
  const tick = ({ trail = 0, wind = 0 } = {}) => {
    user.heatRgb = colors.light;
    user.heatTint = 0.38 * aura;
    if (aura > 0.05) {
      const grow = 1.12; // a slightly bigger copy in the aura's colour under it: a glowing outline
      user.afterimage(colors.aura, 3, { sx: user.sx * user.scale * grow, sy: user.sy * user.scale * grow, z: user.z - user.bodyH * 0.5 * (grow - 1), alpha0: 0.75 * aura, tintA: 1 });
    }
    if (trail) user.afterimage(colors.aura, trail);
    for (let i = 0; i < wind; i++)
      fx.add({ x: user.x + rng.range(-10, 10), y: user.y, z: user.z + rng.range(0, user.bodyH), vz: -rng.range(1, 3), life: rng.int(8, 14), size: rng.range(1, 2), size1: 0.5, stops: sparks, shape: 'px', glow: 1 });
    for (const l of st.lines) l.age++;
    st.lines = st.lines.filter((l) => l.age < l.life);
    st.mark.t++;
    if (st.wave) st.wave.age++;
    if (st.burst) st.burst.age++;
  };
  /** A short speed line at (x, y) pointing (ux, uy). */
  const line = (x, y, ux, uy, len, core = false) => st.lines.push({ x, y, ux, uy, len, life: 7, age: 0, core });

  // 1. coil
  user.scripted = true;
  user.face(Math.atan2(target.y - user.y, target.x - user.x));
  user.play(pose('Charge', 'Idle'), { loop: true });
  b.sfx('dragon_charge', 0.9, user.x, 0.8);
  const home = { x: user.x, y: user.y, z: user.z };
  for (let i = 0; i < T.coil; i++) {
    user.z = home.z - 3 * Math.sin(((i + 1) / T.coil) * Math.PI);
    tick();
    yield;
  }

  // 2. ascent
  const peak = PB_DA_PEAK;
  user.face(-Math.PI / 2);
  user.play(pose('Ascend', 'Walk'), { loop: true, speed: 2 });
  b.sfx('whirl', 0.8, user.x, 1.1);
  b.sfx('dash', 0.9, user.x, 0.9);
  const z0 = user.z;
  st.rise = { points: [[home.x, home.y - z0], [home.x, home.y - z0]], w: user.bodyH * 0.22, k: 1 };
  for (let i = 0; i < T.ascent; i++) {
    const f = 1 - (1 - ((i + 1) / T.ascent) ** 2) ** 3; // up to full speed in a few ticks, slowing near the top
    user.z = pbDaLerp(z0, peak, f);
    st.rise.points[1][1] = user.y - user.z;
    for (let k = 0; k < 2; k++) line(user.x + rng.range(-14, 14), user.y - user.z + rng.range(0, 16), 0, 1, rng.range(6, 14));
    tick({ trail: 8, wind: 2 });
    yield;
  }

  // 3. aura: runs down its body from the head, its tint and outline growing with it; the target is warned
  b.threat(user, target, 'dash');
  b.sfx('dragon_charge', 0.8, user.x, 1.3);
  for (let i = 0; i < T.aura; i++) {
    const f = (i + 1) / T.aura;
    aura = f;
    user.z = peak + 1.5 * Math.sin(f * Math.PI * 2); // a breath, back where it started for the turn
    for (let k = 0; k < 4; k++)
      fx.add({ x: user.x + rng.range(-8, 8), y: user.y, z: user.z + user.bodyH * (1.1 - f * rng.range(0, 1.1)), vx: rng.range(-0.6, 0.6), vz: rng.range(-0.5, 0.8), life: rng.int(10, 18), size: rng.range(1, 2.2), size1: 0.5, stops: sparks, shape: 'px', glow: 1 });
    st.rise.k = 1 - f;
    st.mark.k = f;
    st.mark.x = pbDaLerp(st.mark.x, target.x, 0.2);
    st.mark.y = pbDaLerp(st.mark.y, target.y, 0.2);
    tick();
    yield;
  }
  st.rise = null;

  const lean = (angle) => {
    user.face(angle);
    user.tilt = angle - Math.round(angle / (Math.PI / 4)) * (Math.PI / 4); // the sheet has 8 directions: lean the rest of the way
  };

  // 4. turn: from facing up round to the way the dive sets off, eased in and out, turning toward the target's side (the spiral
  // variant curls a full turn more). The path is planned again each tick while the marker follows the target, then kept.
  const dir = Math.sign(target.x - home.x) || 1, from = { x: home.x, y: home.y, z: peak };
  const low = 8, lim = b.bounds;
  const plan = () => {
    const airZ = target.z > 20 ? Math.max(low, target.z + (target.bodyH - user.bodyH) * 0.5) : null; // body to body
    return pbDaPlanPath(st.mark, from, airZ, { low, bodyH: user.bodyH, bounds: lim });
  };
  let path = plan();
  const turnTicks = variant === 'spiral' ? T.turn + 6 : T.turn; // the extra full turn, at the same pace
  for (let i = 0; i < turnTicks; i++) {
    const f = (i + 1) / turnTicks, eased = f * f * (3 - 2 * f);
    st.mark.x = pbDaLerp(st.mark.x, target.x, 0.2);
    st.mark.y = pbDaLerp(st.mark.y, target.y, 0.2);
    path = plan();
    const aim = pbDaHeadingAt(path, 0), end = dir > 0 ? aim : aim - 2 * Math.PI, extra = variant === 'spiral' ? 2 * Math.PI * dir : 0;
    lean(pbDaLerp(-Math.PI / 2, end + extra, eased));
    user.x = home.x - dir * 6 * Math.sin(f * Math.PI); // a small curl back before the dive
    user.z = peak + 6 * Math.sin(f * Math.PI);
    tick();
    yield;
  }

  // 5. dive: straight as a spear, faster and faster all the way down
  const hit = { x: st.mark.x, y: st.mark.y };
  const gaze = { ...hit }; // what its head turns to at the end: follows the target smoothly (a hit target is still flying)
  let covered = 0;
  /**
   * Puts it d along the path, leaning along it (look: 0..1 of the way from that heading round to the sheet's direction nearest the
   * target, where its lean comes to nothing by itself), with copies on the stretch crossed since the last tick and the streak behind.
   */
  const travel = (d, look = 0) => {
    const p = pbDaPointAt(path, d);
    user.x = Math.min(lim.maxX, Math.max(lim.minX, p.x));
    user.y = Math.min(lim.maxY, Math.max(lim.minY, p.y));
    user.z = p.z;
    gaze.x = pbDaLerp(gaze.x, target.x, 0.12);
    gaze.y = pbDaLerp(gaze.y, target.y, 0.12);
    const heading = pbDaHeadingAt(path, d), eighth = Math.PI / 4;
    const toTarget = Math.round(Math.atan2(gaze.y - user.y, gaze.x - user.x) / eighth) * eighth;
    lean(heading + Math.atan2(Math.sin(toTarget - heading), Math.cos(toTarget - heading)) * look);
    const step = d - covered, copies = Math.min(4, Math.floor(step / 10)); // a fast move reads as one sweep, not hops
    for (let j = 1; j <= copies; j++) {
      const q = pbDaPointAt(path, covered + (step * j) / (copies + 1));
      user.afterimage(colors.light, 5, { x: q.x, y: q.y, z: q.z, alpha0: 0.4, tintA: 0.7 });
    }
    covered = d;
    st.comet.points = path.screen.filter((_, i) => path.dist[i] < d).concat([[p.x, p.y - p.z - user.bodyH * 0.5]]);
  };
  user.play(pose('Dive', 'Attack'), { loop: true });
  b.sfx('whirl', 1, hit.x, 1.6);
  b.sfx('dash', 1, hit.x, 0.7);
  st.comet = { points: [], w: user.bodyH * 0.45, k: 1 };
  aura = 1;
  const ease = 1.6, speed = (ease * path.impact) / T.dive; // its speed when it gets there
  for (let i = 0; i < T.dive; i++) {
    const d = path.impact * ((i + 1) / T.dive) ** ease;
    travel(d);
    const c = pbDaBody(user), ax = Math.cos(user.ang), ay = Math.sin(user.ang);
    for (let k = 0; k < 3; k++) {
      const back = rng.range(4, 26), side = rng.range(-10, 10);
      line(c.x - ax * back - ay * side, c.y - ay * back + ax * side, -ax, -ay, rng.range(8, 18), k === 0);
    }
    st.mark.k = 1 - d / path.impact;
    const near = Math.hypot(target.x - hit.x, target.y - hit.y) < target.radius + 16;
    st.glint = near ? Math.max(0, (d / path.impact - 0.6) / 0.4) ** 2 : 0;
    st.contact = { ...pbDaBody(target), ang: user.ang };
    b.dimT = 0.3;
    tick({ trail: 10, wind: 3 });
    yield;
  }

  // 6. impact: those it reaches are hit (as the engine's move: within reach of the spot, others near it pushed); none: it goes on
  const reached = b.fighters.filter((f) => f !== user && !f.hidden && !f.fainted && Math.hypot(f.x - hit.x, f.y - hit.y) < f.radius + 16);
  if (reached.length) {
    st.contact = { ...pbDaBody(reached.includes(target) ? target : reached[0]), ang: user.ang };
    st.burst = { age: 0, life: 26 };
    b.addLight(hit.x, hit.y, 90, colors.light, 1, 30); // the floor lit under it
    for (let i = 0; i < 10; i++) {
      const a = rng.range(0, Math.PI * 2), sp = rng.range(2, 5);
      fx.add({ x: st.contact.x, y: st.contact.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, drag: 0.08, life: rng.int(14, 24), size: rng.range(2, 3.5), stops: sparks, shape: 'star', rot: a, glow: 2 });
    }
    b.sfx('explosion', 1, hit.x, 0.8);
    b.sfx('skull_impact', 0.9, hit.x, 0.8);
    b.flash([255, 255, 255], 0.3, 6);
    b.shakeAdd(0.9);
    b.punch(0.22);
    st.wave = { x: hit.x, y: hit.y, age: 0 };
    for (let i = 0; i < 36; i++) {
      const a = rng.range(0, Math.PI * 2), sp = rng.range(1.5, 4);
      fx.add({ x: hit.x, y: hit.y, z: 6, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.6, vz: rng.range(1, 5), grav: 0.2, life: rng.int(18, 32), size: rng.range(1.2, 2.4), size1: 0.6, stops: sparks, shape: 'px', glow: 1 });
    }
    for (const f of b.fighters) {
      if (f === user || f.hidden || f.fainted) continue;
      const d = Math.hypot(f.x - hit.x, f.y - hit.y), away = Math.atan2(f.y - hit.y, f.x - hit.x);
      if (d < f.radius + 16) b.hit(user, f, move, { frac: 1, kb: 4.5, kbAng: away + (d < 2 ? rng.range(0, 6) : 0), hitstop: 12, shake: 0.8, fx: 'dragon', launch: 3, punch: 0.2 });
      else if (d < 70) (f.kvx += Math.cos(away) * 1.5), (f.kvy += Math.sin(away) * 1.5);
    }
    if (Math.min(hit.x, b.W - hit.x, hit.y, b.H - hit.y) < 40) b.splashCrowd(hit.x, hit.y, 1);
  } else {
    st.glint = 0;
    b.sfx('whirl', 0.9, hit.x, 1.9);
  }

  // 7. pull-out: round the U-turn from the dive's speed to a stop (an ease-out whose start speed is the dive's, so it does not
  // jump; but with little room, against a wall, the impact takes most of its speed); the body straight while fast, curved once it
  // turns, its head coming round to the target as it stops
  const rest = path.total - path.impact, brake = Math.min(4, Math.max(1.5, (speed * T.pullout) / (rest || 1)));
  for (let i = 0; i < T.pullout; i++) {
    const f = (i + 1) / T.pullout, settle = Math.max(0, (f - 0.6) / 0.4);
    travel(path.impact + rest * (1 - (1 - f) ** brake), settle * settle * (3 - 2 * settle));
    if (i === Math.round(T.pullout * 0.4)) user.play(pose('Ascend', 'Walk'), { loop: true });
    aura = Math.min(1, 2 * (1 - f));
    st.comet.k = 1 - f;
    tick({ trail: f < 0.5 ? 8 : 0 });
    yield;
  }
  user.tilt = 0;
  user.face(Math.atan2(gaze.y - user.y, gaze.x - user.x));
  user.play('Idle', { loop: true });
  done = true;
  restore();
  user.scripted = false;
  const z1 = user.z, settled = user.spec.hover || 0;
  if (reached.length) {
    b.changeStage(user, 'def', -1);
    b.changeStage(user, 'spd', -1);
    const at = pbDaBody(user);
    b.text(at.x, at.y - 36, `${user.name}'S DEFENSES FELL!`, { kind: 'status', color: '#9ab8ff', life: 60 });
  } else b.miss(target, move);
  // down to its hovering height, eased, before the engine takes it back (the engine's own settling would start at full speed)
  for (let i = 0; i < 14; i++) {
    const f = (i + 1) / 14;
    user.z = pbDaLerp(z1, settled, f * f * (3 - 2 * f));
    yield;
  }
}
