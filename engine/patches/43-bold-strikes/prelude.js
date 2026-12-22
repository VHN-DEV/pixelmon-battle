// Engine patch 43-bold-strikes: eight moves nearly every Pokémon borrows drew thin lines and specks that were lost beside the
// Pokémon. They get a shape that tells the move at a glance, drawn here pixel by pixel with an outline, a shaded side and a lit one:
//
//   Power Gem    cut crystals circle the user, fly points first and break on the target
//   Iron Tail    the tail turns to steel, then a curved blade of steel follows its swing
//   Bug Buzz     saw-toothed waves of sound in two colours, spreading
//   Seed Bomb    big glowing seeds that burst out of their shells
//   Aqua Tail    a sickle of water round Nidoking's swing (the others' was drawn anew by patch 35)
//   Iron Head    a prow of steel before the head, parting the air
//   Take Down    a golden prow that grows with the speed of the charge
//   Poison Jab   three spikes of venom; drops of it cling to who was hit
//
// Only the drawing is new: the moves' rules, timing and numbers are the engine's (edits.js), and nothing here draws from the battle's
// random numbers. Shapes fade by wearing away, not by turning see-through, as a drawn effect does. Species with a drawing of their own
// keep it. Uses pbWaterPixels (patch 09), pbLmNoise (patch 07) and pbFireNoise (patch 33).
//
// All this is for the 2D view. The 2.5D and 3D view (src/view3d), which has its own effects for these moves, says so on the battle while
// it draws (b.pbIs3DView), and the engine's old drawings are shown there. A battle can go from one view to the other, so each drawing asks
// when it draws; the battle itself goes on the same in both.

/** Adds a visual that only the 2D view shows. */
const pbVisual2D = (b, visual) => b.visual({ ...visual, draw: (...args) => void (b.pbIs3DView || visual.draw(...args)) });
/** Keeps a visual of the engine's for the 2.5D and 3D view alone. */
function pbOnlyIn3D(b, visual) {
  const { draw } = visual;
  visual.draw = (...args) => void (b.pbIs3DView && draw(...args));
}

/** Colours of a shape, each painted over the ones before it: [outline, dark side, body, lit side, highlight]. */
const pbStrikeStyles = (...colors) => colors.map((color) => [color, 1]);
const PB_STRIKE = {
  rose: pbStrikeStyles([84, 10, 46], [176, 26, 88], [255, 84, 140], [255, 178, 206], [255, 255, 255]),
  ice: pbStrikeStyles([16, 52, 92], [40, 126, 190], [112, 204, 246], [206, 242, 255], [255, 255, 255]),
  steel: pbStrikeStyles([26, 34, 54], [84, 100, 134], [150, 170, 204], [216, 228, 246], [255, 255, 255]),
  gold: pbStrikeStyles([92, 44, 10], [204, 112, 20], [250, 178, 48], [255, 228, 134], [255, 255, 244]),
  water: pbStrikeStyles([18, 60, 120], [31, 111, 196], [63, 159, 232], [164, 224, 251], [255, 255, 255]),
  venom: pbStrikeStyles([46, 8, 66], [122, 26, 164], [184, 70, 232], [236, 170, 255], [255, 246, 255]),
  buzz: pbStrikeStyles([26, 58, 14], [70, 150, 34], [140, 220, 60], [216, 255, 130], [255, 255, 230]),
  amber: pbStrikeStyles([86, 52, 8], [190, 130, 20], [246, 196, 52], [255, 236, 140], [255, 255, 230]),
  seed: pbStrikeStyles([30, 40, 12], [58, 112, 34], [112, 178, 58], [200, 236, 118], [255, 255, 224]),
  blast: pbStrikeStyles([92, 120, 20], [176, 196, 40], [250, 214, 64], [255, 244, 150], [255, 255, 255]),
};

/**
 * Draws a shape pixel by pixel.
 * @param {number} x, y  what the shape is measured from
 * @param {number[]} box  [left, top, right, bottom] of the shape from there
 * @param {(dx: number, dy: number) => number} shadeAt  which of the styles a pixel has, -1 for none
 * @param {[number[], number][]} styles
 */
function pbDrawShape(ctx, x, y, [left, top, right, bottom], shadeAt, styles) {
  const pixels = pbWaterPixels(),
    x0 = Math.floor(left),
    width = Math.ceil(right) - x0 + 1,
    row = new Int8Array(width),
    cx = Math.round(x) + x0,
    cy = Math.round(y);
  for (let dy = Math.floor(top); dy <= bottom; dy++) {
    let highest = -1;
    for (let i = 0; i < width; i++) highest = Math.max(highest, (row[i] = shadeAt(x0 + i, dy)));
    // Each shade lies under the lighter ones, so that no seam shows between two.
    for (let shade = 0; shade <= highest; shade++)
      for (let i = 0, from = -1; i <= width; i++) {
        const isIn = i < width && row[i] >= shade;
        if (isIn && from < 0) from = i;
        else if (!isIn && from >= 0) {
          pixels.add(shade, cx + from, cy + dy, i - from);
          from = -1;
        }
      }
  }
  pixels.draw(ctx, styles, 1);
}
/** The box round everything nearer than `reach`. */
const pbBoxOf = (reach) => [-reach, -reach, reach, reach];

/** A cut crystal, pointed at both ends, lying along `angle`; the side turned up catches the light. */
function pbDrawCrystal(ctx, x, y, length, width, angle, styles) {
  const cos = Math.cos(angle),
    sin = Math.sin(angle),
    half = length / 2,
    shoulder = half * 0.35,
    up = cos >= 0 ? 1 : -1;
  if (length < 2) return;
  const widthAt = (along) => (Math.abs(along) <= shoulder ? 1 : 1 - (Math.abs(along) - shoulder) / (half - shoulder)) * (width / 2);
  const shadeAt = (dx, dy) => {
    const along = dx * cos + dy * sin,
      across = (dy * cos - dx * sin) * up,
      w = widthAt(along);
    if (Math.abs(across) > w) return Math.abs(across) <= w + 1.1 && Math.abs(along) <= half + 1 ? 0 : -1;
    const side = across / Math.max(w, 1);
    if (along > shoulder) return side < 0.15 ? 3 : 2; // the facets of the tip
    if (side < -0.45) return Math.abs(along) < shoulder * 0.8 ? 4 : 3;
    return side < 0.3 ? 2 : 1;
  };
  pbDrawShape(ctx, x, y, pbBoxOf(half + 2), shadeAt, styles);
}

/** A tail of light behind something that flies along `angle`, torn towards its end. */
function pbDrawStreak(ctx, x, y, angle, length, width, styles, t) {
  const cos = Math.cos(angle),
    sin = Math.sin(angle);
  const shadeAt = (dx, dy) => {
    const back = -(dx * cos + dy * sin),
      across = dy * cos - dx * sin;
    if (back < 0 || back > length) return -1;
    const w = (width / 2) * (1 - back / length) * (0.7 + 0.6 * pbFireNoise(across / 2 + 9, (back + t * 5) / 5));
    const depth = 1 - Math.abs(across) / Math.max(w, 0.5);
    return depth < 0 ? -1 : depth > 0.6 ? 3 : depth > 0.25 ? 2 : 1;
  };
  pbDrawShape(ctx, x, y, pbBoxOf(length), shadeAt, styles);
}

/** A glint: a star of four thin points. */
function pbDrawGlint(ctx, x, y, size, styles) {
  if (size < 1) return;
  const shadeAt = (dx, dy) => {
    const near = Math.min(Math.abs(dx), Math.abs(dy)),
      far = Math.max(Math.abs(dx), Math.abs(dy)),
      w = (1 - far / size) * size * 0.22;
    return far > size + 0.5 ? -1 : near <= w ? 4 : near <= w + 1 ? 2 : -1;
  };
  pbDrawShape(ctx, x, y, pbBoxOf(size + 1), shadeAt, styles);
}

/**
 * A curved blade, the trace of something swung round (x, y): it ends in a sharp tip where the swing has come to and thins out behind.
 * @param {object} blade
 * @param {number} blade.radius  of its outer edge
 * @param {number} blade.lead  the angle its tip has come to
 * @param {number} blade.sweep  how far it reaches back from there; negative for a swing the other way round
 * @param {number} blade.thick  at its thickest
 * @param {number} [blade.squash]  1 upright, less for a swing along the ground
 * @param {number} [blade.worn]  0..1: how much has worn away, from the back
 */
function pbDrawBlade(ctx, x, y, { radius, lead, sweep, thick, squash = 1, worn = 0 }, styles) {
  const turn = Math.sign(sweep) || 1,
    long = Math.abs(sweep) * (1 - 0.75 * worn),
    full = thick * (1 - worn);
  if (long < 0.05 || full < 0.6) return;
  const shadeAt = (dx, dy) => {
    const r = Math.hypot(dx, dy / squash);
    if (r > radius + 1.2 || r < radius - thick - 1.2) return -1;
    let behind = ((lead - Math.atan2(dy / squash, dx)) * turn) % (2 * Math.PI);
    if (behind < 0) behind += 2 * Math.PI;
    const at = behind / long; // 0 at the tip, 1 where it ends
    if (at > 1) return -1;
    const w = full * (at < 0.22 ? Math.sin((at / 0.22) * (Math.PI / 2)) ** 0.7 : ((1 - at) / 0.78) ** 0.6);
    // the tip curves out to the edge of the swing, the back thins towards it
    const depth = (radius - r) / Math.max(w, 0.4);
    if (depth < 0 || depth > 1) return (depth < 0 ? r - radius : radius - w - r) <= 1.2 && w > 0.8 ? 0 : -1;
    return depth < 0.24 ? 4 : depth < 0.5 ? 3 : depth < 0.78 ? 2 : 1;
  };
  pbDrawShape(ctx, x, y, [-radius - 2, -(radius + 2) * squash, radius + 2, (radius + 2) * squash], shadeAt, styles);
}

/**
 * The air parted by a charge: a prow with its nose at (x, y), its two sides swept back past the charger and torn into streaks.
 * @param {number} half  how far each side reaches out
 * @param {number} thick  at the nose
 * @param {number} trail  how far the streaks reach back
 */
function pbDrawProw(ctx, x, y, angle, { half, thick, trail }, styles, t) {
  if (half < 3) return;
  const cos = Math.cos(angle),
    sin = Math.sin(angle);
  const shadeAt = (dx, dy) => {
    const along = dx * cos + dy * sin,
      across = dy * cos - dx * sin,
      out = Math.abs(across) / half; // 0 at the nose, 1 at the end of a side
    if (out > 1) return -1;
    const front = -half * 1.25 * out ** 1.35,
      w = thick * (1 - out) ** 0.6 + 1.2,
      depth = (front - along) / w;
    if (depth < 0) return depth * w > -1.2 ? 0 : -1;
    if (depth <= 1) return depth < 0.2 ? 4 : depth < 0.48 ? 3 : depth < 0.78 ? 2 : 1;
    // streaks torn off its back, flowing away
    const gone = (front - w - along) / (trail * (0.35 + 0.65 * out));
    if (gone > 1 || out < 0.2) return -1;
    const streak = pbFireNoise(across / 1.6 + 50, (along + t * 7) / 16);
    return streak > 0.5 + 0.4 * gone ? (streak > 0.72 ? 3 : 2) : -1;
  };
  pbDrawShape(ctx, x, y, pbBoxOf(half * 1.3 + thick + trail), shadeAt, styles);
}

/**
 * A blow landing: a star of spikes that shrinks as a broken ring runs out from it.
 * @param {object} b  the battle
 * @param {number} size  how far the ring runs
 */
function pbStrikeBurst(b, x, y, size, styles, { life = 13, spikes = 7 } = {}) {
  const seed = Math.round(x * 7 + y * 13);
  pbVisual2D(b, {
    layer: 'top',
    owner: 'arena',
    life,
    draw: (ctx, t, age) => {
      const u = Math.min(1, (age + 1) / life),
        ring = size * (1 - (1 - u) ** 2.4),
        ringWidth = 3.2 * (1 - u) + 0.6,
        star = size * 0.85 * (1 - u) ** 0.7;
      const shadeAt = (dx, dy) => {
        const r = Math.hypot(dx, dy);
        if (r > size + 3) return -1;
        const turn = ((Math.atan2(dy, dx) / (2 * Math.PI) + 1) * spikes) % spikes,
          spike = Math.floor(turn),
          reach = star * (0.6 + 0.6 * pbLmNoise(seed + spike)),
          // half the width of the spike there against how far off its middle line the pixel is
          off = (Math.abs(turn - spike - 0.5) * r * 2 * Math.PI) / spikes,
          w = Math.max(0, 1 - r / reach) * reach * 0.3;
        if (r < star * 0.42) return r < star * 0.26 ? 4 : 3; // its heart
        if (off <= w) return off < w * 0.45 ? 4 : 3;
        if (r < reach && off <= w + 1.2) return 1;
        const onRing = Math.abs(r - ring);
        if (onRing > ringWidth / 2) return -1;
        return pbLmNoise(seed + 31 + Math.floor(turn * 3)) < 0.75 * u ? -1 : onRing < ringWidth / 4 ? 4 : 2;
      };
      pbDrawShape(ctx, x, y, pbBoxOf(size + 3), shadeAt, styles);
    },
  });
}

/** Pieces thrown out by a blow: `draw(ctx, piece, x, y, turn)` draws each. They fly out, fall and shrink; the same for the same place. */
function pbScatter(b, x, y, count, speed, life, draw) {
  const seed = Math.round(x * 3 + y * 5);
  const pieces = Array.from({ length: count }, (_, i) => {
    const angle = ((i + pbLmNoise(seed + i)) / count) * 2 * Math.PI,
      v = speed * (0.55 + 0.75 * pbLmNoise(seed + i + 40));
    return { i, vx: Math.cos(angle) * v, vy: Math.sin(angle) * v * 0.8 - speed * 0.35, turn: angle, spin: pbLmNoise(seed + i + 80) - 0.5 };
  });
  pbVisual2D(b, {
    layer: 'top',
    owner: 'arena',
    life,
    draw: (ctx, t, age) => {
      const far = 2 + (1 - 0.94 ** age) / 0.06; // slowed by the air; they start a little apart
      for (const piece of pieces)
        draw(ctx, piece, x + piece.vx * far, y + piece.vy * far + 0.035 * age * age, piece.turn + piece.spin * age * 0.5, 1 - age / life);
    },
  });
}

// ---- Power Gem ----

const pbGemStyles = (i) => (i % 2 ? PB_STRIKE.ice : PB_STRIKE.rose);
/** How large its crystals are, how long they grow, and how far they fly until they are on the engine's path. */
const PB_GEM = { length: 15, width: 8, growTicks: 14, drift: 30 };

/**
 * One of the six crystals: it grows upright in a ring round the user (`centre`), then flies points first with two splinters behind it.
 * The engine has them in a row over the head, where crystals of this size would lie on each other: on its way each one drifts over
 * from its place in the ring to the engine's path.
 */
function pbDrawPowerGem(ctx, gem, centre, t, glow) {
  const styles = pbGemStyles(gem.k),
    isFlying = gem.vx !== undefined;
  gem.pbSeen ??= t;
  if (!isFlying) {
    const place = -Math.PI / 2 + (gem.k * Math.PI) / 3 + t * 0.035;
    gem.pbAside = { x: centre.x + Math.cos(place) * 24 - gem.x, y: centre.y + Math.sin(place) * 18 - gem.y };
  }
  const aside = isFlying ? Math.max(0, 1 - gem.trav / PB_GEM.drift) : 1,
    x = gem.x + (gem.pbAside?.x ?? 0) * aside,
    y = gem.y + (gem.pbAside?.y ?? 0) * aside;
  const grown = isFlying ? 1 : Math.min(1, (t - gem.pbSeen + 1) / PB_GEM.growTicks),
    size = grown * (2 - grown), // quick at first
    angle = isFlying ? Math.atan2(gem.vy, gem.vx) : -Math.PI / 2 + Math.sin(t * 0.12 + gem.k) * 0.25;
  glow(ctx, x, y, 16 * size, styles[2][0], 0.5);
  if (isFlying) {
    pbDrawStreak(ctx, x, y, angle, 26, 7, styles, t);
    for (const [back, side] of [
      [13, 5],
      [18, -4],
    ])
      pbDrawCrystal(
        ctx,
        x - Math.cos(angle) * back - Math.sin(angle) * side,
        y - Math.sin(angle) * back + Math.cos(angle) * side,
        7,
        4,
        angle,
        pbGemStyles(gem.k + 1),
      );
  }
  pbDrawCrystal(ctx, x, y, PB_GEM.length * size, PB_GEM.width * size, angle, styles);
  if (!isFlying && (t + gem.k * 7) % 24 < 6) pbDrawGlint(ctx, x + 2, y - 4, 5 * size, styles);
}

/** Persian's: the gem on its brow, or one of those it fires (radius r, turned by `turn`), in one of three colours. */
function pbDrawPersianGem(ctx, x, y, r, turn, kind) {
  pbDrawCrystal(ctx, x, y, r * 2.6, r * 1.7, turn, [PB_STRIKE.rose, PB_STRIKE.venom, PB_STRIKE.gold][kind] || PB_STRIKE.rose);
}

/** A crystal breaking on the target. */
function pbGemBreaks(b, x, y, kind) {
  pbStrikeBurst(b, x, y, 17, pbGemStyles(kind));
  pbScatter(b, x, y, 6, 2.6, 20, (ctx, { i }, px, py, turn, left) =>
    pbDrawCrystal(ctx, px, py, 8 * left + 1, 4.5 * left + 1, turn, pbGemStyles(kind + i)),
  );
}

// ---- Iron Tail ----

/** The steel its tail turns to: a blade curved round behind the user while it gathers and, tilted with it, as it jumps. */
function pbSteelTail(b, user) {
  const tail = { steel: 0, isSwung: false };
  pbVisual2D(b, {
    layer: 'top',
    update: () => tail.isSwung,
    draw: (ctx, t) => {
      if (user.hidden || tail.steel <= 0.05) return;
      const side = Math.cos(user.ang) >= 0 ? 1 : -1,
        radius = user.radius + 13,
        behind = (side > 0 ? Math.PI : 0) + (user.tilt || 0),
        x = user.x,
        y = user.y - user.z - user.bodyH * 0.5,
        lead = behind + side * 0.75;
      pbDrawBlade(ctx, x, y, { radius, lead, sweep: side * 1.9 * tail.steel, thick: 8 * tail.steel }, PB_STRIKE.steel);
      if (t % 16 < 8) pbDrawGlint(ctx, x + Math.cos(lead) * radius, y + Math.sin(lead) * radius, 3 + 4 * tail.steel, PB_STRIKE.steel);
    },
  });
  return tail;
}

/**
 * The blade of steel that follows the tail's swing round (x, y).
 * @param {number} from  the angle it starts at
 * @param {number} sweep  how far it swings, negative the other way round
 * @param {number} [squash]  less than 1 for a swing along the ground
 */
function pbSteelSwing(b, x, y, radius, from, sweep, squash = 1) {
  const swing = 6, // ticks
    life = 18;
  pbVisual2D(b, {
    layer: 'top',
    owner: 'arena',
    life,
    draw: (ctx, t, age) => {
      const swung = 1 - (1 - Math.min(1, (age + 1) / swing)) ** 2,
        lead = from + sweep * swung,
        worn = Math.max(0, (age - swing) / (life - swing));
      pbDrawBlade(ctx, x, y, { radius, lead, sweep: sweep * swung, thick: radius * 0.5, squash, worn }, PB_STRIKE.steel);
      if (age < 12)
        pbDrawGlint(ctx, x + Math.cos(lead) * radius, y + Math.sin(lead) * radius * squash, 9 * (1 - age / 14), PB_STRIKE.steel);
    },
  });
}

/** Brought down on the target from above, over the user's own head: the blade ends on the target. */
function pbSteelDrop(b, user, target) {
  const side = Math.cos(user.ang) >= 0 ? 1 : -1,
    x = user.x - side * 4,
    ty = target.y - target.z - target.bodyH * 0.45,
    y = Math.min(ty, user.y - user.bodyH * 0.5) - 10,
    lead = Math.atan2(ty - y, target.x - x);
  pbSteelSwing(b, x, y, Math.max(34, Math.hypot(target.x - x, ty - y) + 6), lead - side * 2.7, side * 2.8);
}

/** Swung round along the ground: `from` and `sweep` are the engine's angles. */
function pbSteelRound(b, user, target, from, sweep) {
  const radius = Math.max(34, Math.hypot(target.x - user.x, target.y - user.y) + 6);
  pbSteelSwing(b, user.x, user.y - user.bodyH * 0.4, radius, from, sweep, 0.6);
}

/** Steel striking home. */
function pbSteelStrikes(b, x, y) {
  pbStrikeBurst(b, x, y, 26, PB_STRIKE.steel, { life: 15, spikes: 9 });
  pbScatter(b, x, y, 9, 3.4, 18, (ctx, piece, px, py, turn, left) =>
    pbDrawStreak(ctx, px, py, turn, 9 * left + 1, 3, PB_STRIKE.gold, piece.i),
  );
}

// ---- Bug Buzz ----

/** The teeth of a wave: how wide and how deep each is, px, for a wave of the usual size; and how flat the wave lies. */
const PB_BUZZ = { wide: 19, deep: 5.5, squash: 0.75 };

/**
 * One wave of sound: a saw-toothed arc of green round where it came from, an amber one within it.
 * @param {number} half  half the angle it spans
 * @param {number} left  1 when new, 0 when gone
 * @param {number} scale  the user's size to the usual one
 */
function pbDrawBuzzWave(ctx, x, y, radius, angle, half, left, scale) {
  if (radius < 4 || left <= 0.25) return; // (thinner than this it breaks up into dots)
  const { squash } = PB_BUZZ,
    size = Math.max(0.9, scale), // smaller teeth run together
    teeth = Math.max(3, Math.round((2 * half * radius) / PB_BUZZ.wide / size)),
    deep = Math.min(PB_BUZZ.deep * size, radius * 0.2),
    /** The arc at `r`, its line w thick. */
    arc = (r, w, styles) => {
      const ends = [-1, -0.5, 0, 0.5, 1].map((at) => angle + at * half),
        reach = r + deep + w + 1,
        low = Math.max(0, r - deep - w - 1),
        xs = ends.flatMap((a) => [Math.cos(a) * reach, Math.cos(a) * low]),
        ys = ends.flatMap((a) => [Math.sin(a) * reach * squash, Math.sin(a) * low * squash]);
      const shadeAt = (dx, dy) => {
        const far = Math.hypot(dx, dy / squash);
        if (far > reach || far < low) return -1;
        let off = Math.atan2(dy / squash, dx) - angle;
        if (off > Math.PI) off -= 2 * Math.PI;
        else if (off < -Math.PI) off += 2 * Math.PI;
        const at = off / half; // -1..1 along the arc
        if (Math.abs(at) > 1) return -1;
        const tooth = Math.abs((((at + 1) * teeth) % 2) - 1) * 2 - 1,
          thick = w * (1 - at * at * 0.75),
          depthIn = Math.abs(far - r - tooth * deep) / thick;
        return depthIn > 1 ? (depthIn * thick - thick < 1.2 && w > 1 ? 0 : -1) : depthIn < 0.3 ? 4 : depthIn < 0.65 ? 3 : 2;
      };
      pbDrawShape(ctx, x, y, [Math.min(...xs) - 1, Math.min(...ys) - 1, Math.max(...xs) + 1, Math.max(...ys) + 1], shadeAt, styles);
    };
  // The amber one goes first: where waves run into each other, on the target, one line of each is enough.
  if (radius > 26 && left > 0.6) arc(radius - 10 * size, 2.2 * size * left, PB_STRIKE.amber);
  arc(radius, 4 * size * left, PB_STRIKE.buzz);
}

/** Who hears it shakes: an arc of the same teeth shivers on each side of the target, `strength` 0..1. */
function pbDrawBuzzShiver(ctx, target, strength, t) {
  if (target.hidden) return;
  const teeth = 11,
    span = 0.75, // each arc reaches so far up and down, rad
    radius = target.bodyH * 0.6 + 5 + 3 * Math.sin(t * 1.4),
    deep = 3,
    thickest = 0.6 + 1.8 * strength;
  const shadeAt = (dx, dy) => {
    const far = Math.hypot(dx, dy);
    if (Math.abs(far - radius) > deep + thickest + 1.2) return -1;
    const angle = Math.atan2(dy, Math.abs(dx)),
      thick = thickest * (1 - (angle / span) ** 2);
    if (thick < 0.3) return -1;
    const at = ((angle / Math.PI + 1) * teeth) % 2,
      off = Math.abs(far - radius - (Math.abs(at - 1) * 2 - 1) * deep) / thick;
    return off > 1 ? ((off - 1) * thick < 1.1 ? 0 : -1) : off < 0.4 ? 3 : 2;
  };
  pbDrawShape(ctx, target.x, target.y - target.z - target.bodyH * 0.5, pbBoxOf(radius + deep + thickest + 2), shadeAt, PB_STRIKE.buzz);
}

// ---- Seed Bomb ----

/** A seed in the air: round and shelled, a seam of light round its middle, hot sparks streaming behind it. (x, y) is on the screen. */
function pbDrawSeedBomb(ctx, seed, t, glow) {
  const x = seed.x,
    y = seed.y - seed.z,
    r = seed.big ? 7 : 5.4,
    angle = Math.atan2(seed.vy - seed.vz, seed.vx),
    cos = Math.cos(seed.rot),
    sin = Math.sin(seed.rot);
  glow(ctx, x, y, r * 3, [255, 214, 90], 0.5);
  pbDrawStreak(ctx, x, y, angle, r * 4.2, r * 1.9, PB_STRIKE.gold, t);
  const shadeAt = (dx, dy) => {
    const along = (dx * cos + dy * sin) / 1.25,
      across = dy * cos - dx * sin,
      far = Math.hypot(along, across) / r;
    if (far > 1) return (far - 1) * r < 1.2 ? 0 : -1;
    if (Math.abs(along) < 0.13 * r) return 4; // the seam it will burst along
    const light = (-dx * 0.6 - dy * 0.8) / r;
    return light > 0.62 ? 4 : light > 0.2 ? 3 : light > -0.4 ? 2 : 1;
  };
  pbDrawShape(ctx, x, y, pbBoxOf(r * 1.25 + 2), shadeAt, PB_STRIKE.seed);
}

/** It bursts: a flash, a ring, and the pieces of its shell. */
function pbSeedBursts(b, x, y, power) {
  pbStrikeBurst(b, x, y, 26 * power, PB_STRIKE.blast, { life: 16, spikes: 8 });
  pbScatter(b, x, y, 5, 3 * power, 26, (ctx, piece, px, py, turn, left) => {
    const r = (3.6 + (piece.i % 3)) * (0.35 + 0.65 * left),
      cos = Math.cos(turn),
      sin = Math.sin(turn);
    const shadeAt = (dx, dy) => {
      const along = dx * cos + dy * sin,
        far = Math.hypot(dx, dy) / r;
      if (along < -0.2 * r) return -1; // half a shell
      return far > 1 ? ((far - 1) * r < 1 ? 0 : -1) : far > 0.6 ? 2 : 1;
    };
    pbDrawShape(ctx, px, py, pbBoxOf(r + 1), shadeAt, PB_STRIKE.seed);
  });
}

// ---- Aqua Tail (Nidoking's) ----

/** The water its tail carries once round it; the visual watches the user turn. Ends when `isDone()`. */
function pbWaterSwing(b, user, turn, isDone) {
  const from = user.ang + Math.PI;
  let swung = 0,
    last = user.ang,
    worn = 0;
  pbVisual2D(b, {
    layer: 'top',
    owner: 'arena',
    update: () => {
      let step = user.ang - last;
      last = user.ang;
      step = Math.atan2(Math.sin(step), Math.cos(step));
      swung += Math.max(0, step * turn);
      if (isDone()) worn += 0.12;
      return worn >= 1;
    },
    draw: (ctx, t) => {
      const radius = user.bodyH * 0.55 + 16,
        lead = from + turn * swung,
        x = user.x,
        y = user.y - user.bodyH * 0.3,
        squash = 0.6,
        sweep = turn * Math.min(swung, 3.4);
      pbDrawBlade(ctx, x, y, { radius, lead, sweep, thick: 13, squash, worn }, PB_STRIKE.water);
      // drops thrown off its outer edge, more as it gets longer
      for (let i = 0; i < 9 * (Math.abs(sweep) / 3.4); i++) {
        const back = (i / 9) * 3.4,
          out = radius + 2 + ((t * 0.9 + i * 5) % 9),
          angle = lead - turn * back;
        if (worn < 0.5) pbDrawDrop(ctx, x + Math.cos(angle) * out, y + Math.sin(angle) * out * squash, 1.6 - i * 0.08, PB_STRIKE.water);
      }
    },
  });
}

/** A drop, round with one lit pixel. */
function pbDrawDrop(ctx, x, y, r, styles) {
  if (r < 0.5) return;
  const shadeAt = (dx, dy) => {
    const far = Math.hypot(dx, dy);
    return far > r + 0.9 ? -1 : far > r ? 0 : dx <= -r * 0.2 && dy <= -r * 0.2 && far > r * 0.2 ? 4 : 2;
  };
  pbDrawShape(ctx, x, y, pbBoxOf(r + 1), shadeAt, styles);
}

// ---- Iron Head and Take Down ----

/** The prow before a charging Pokémon: `power` 0..1, `isCharging` once it is on its way. */
function pbDrawChargeProw(ctx, user, angle, power, isCharging, styles, t) {
  if (power <= 0.04 || user.hidden) return;
  const half = (user.bodyH * 0.75 + 8) * (0.35 + 0.65 * power),
    tilt = user.tilt || 0,
    ground = user.y - user.z,
    /** Where a point of the body is as it leans into the charge: it is turned about its feet. (pt() is of the body upright.) */
    leaning = (x, y) => ({ x: x * Math.cos(tilt) - y * Math.sin(tilt), y: x * Math.sin(tilt) + y * Math.cos(tilt) }),
    upright = user.pt('head'),
    middle = leaning(0, -user.bodyH * 0.5),
    head = leaning(upright.x - user.x, upright.y - ground),
    cx = user.x + middle.x,
    cy = ground + middle.y,
    headAt = (head.x - middle.x) * Math.cos(angle) + (head.y - middle.y) * Math.sin(angle),
    reach = Math.max(user.radius, user.bodyH * 0.5, headAt + 5) + 12, // clear of the face
    x = cx + Math.cos(angle) * reach,
    y = cy + Math.sin(angle) * reach;
  pbDrawProw(ctx, x, y, angle, { half, thick: 4 + 9 * power, trail: isCharging ? 30 : 5 }, styles, t);
  if (!isCharging && power > 0.75) pbDrawGlint(ctx, x, y, 6 + 3 * Math.sin(t * 0.5), styles);
}

// ---- Poison Jab ----

/** Spikes of venom from (x, y): the middle one `length` long, one to each side of it. `worn` 0..1 thins them away. */
function pbDrawVenomSpikes(ctx, x, y, angle, length, width, worn) {
  for (const [turn, long] of [
    [-0.3, 0.66],
    [0.3, 0.66],
    [0, 1],
  ]) {
    const cos = Math.cos(angle + turn),
      sin = Math.sin(angle + turn),
      reach = length * long,
      wide = (width / 2) * (turn ? 0.7 : 1) * (1 - worn);
    if (wide < 0.6) continue;
    const shadeAt = (dx, dy) => {
      const along = dx * cos + dy * sin,
        across = Math.abs(dy * cos - dx * sin);
      if (along < reach * worn * 0.8 || along > reach) return -1;
      const w = wide * Math.min(1, (along / reach) * 5 + 0.35) * (1 - along / reach) ** 0.75;
      return across > w ? (across <= w + 1.1 ? 0 : -1) : across < w * 0.3 ? 4 : across < w * 0.62 ? 3 : across < w * 0.85 ? 2 : 1;
    };
    pbDrawShape(ctx, x, y, pbBoxOf(reach + 1), shadeAt, PB_STRIKE.venom);
  }
}

/** The striking hand: venom gathers round it in a drop, then goes before it as spikes while it lunges. `power` 0..1. */
function pbDrawVenomHand(ctx, user, hand, power, t) {
  if (power <= 0.02 || user.hidden) return;
  if (user.melee) return pbDrawVenomSpikes(ctx, hand.x, hand.y, user.ang, 24, 9, 0);
  for (let i = 0; i < 3; i++) {
    const angle = t * 0.16 + (i * 2 * Math.PI) / 3; // blades of it wind in round the hand
    pbDrawBlade(ctx, hand.x, hand.y, { radius: 11 - 3 * power, lead: angle, sweep: 1.3, thick: 3 }, PB_STRIKE.venom);
  }
  pbDrawDrop(ctx, hand.x, hand.y, (4.4 + 0.5 * Math.sin(t * 0.8)) * power, PB_STRIKE.venom);
}

/** The jab lands at (x, y): the spikes go through the target. */
function pbVenomStrikes(b, target, x, y, angle) {
  const back = 14;
  pbVisual2D(b, {
    layer: 'top',
    owner: 'arena',
    life: 16,
    draw: (ctx, t, age) =>
      pbDrawVenomSpikes(
        ctx,
        x - Math.cos(angle) * back,
        y - Math.sin(angle) * back,
        angle,
        44 + Math.min(age, 4) * 5,
        13,
        Math.max(0, (age - 5) / 11),
      ),
  });
  pbVenomClings(b, target);
}

/** Drops of venom cling to who was jabbed and run down it. */
function pbVenomClings(b, target) {
  const drops = [
    [-0.3, 0.62, 2.4],
    [0.24, 0.72, 2],
    [-0.06, 0.45, 2.9],
    [0.32, 0.4, 2.2],
    [-0.24, 0.3, 1.8],
  ].map(([dx, dy, r], i) => ({ dx, dy, r, late: i * 3 }));
  const life = 72;
  pbVisual2D(b, {
    layer: 'top',
    owner: 'arena',
    life,
    draw: (ctx, t, age) => {
      if (target.hidden || target.fainted) return;
      for (const { dx, dy, r, late } of drops) {
        const run = Math.max(0, age - 12 - late) / life;
        pbDrawRunningDrop(
          ctx,
          target.x + dx * target.bodyH,
          target.y - target.z - target.bodyH * Math.max(0.05, dy - run * 0.5),
          r * Math.min(1, (age + 1) / 4) * (1 - Math.max(0, age - life + 16) / 16),
          target.bodyH * run * 0.3,
        );
      }
    },
  });
}

/** A drop of venom with the wet track it has run down behind it, `track` px long. */
function pbDrawRunningDrop(ctx, x, y, r, track) {
  const shadeAt = (dx, dy) => (Math.abs(dx) < 0.6 && dy < 0 && dy > -track - r ? 2 : -1);
  pbDrawShape(ctx, x, y, [-1, -track - r, 1, 0], shadeAt, PB_STRIKE.venom);
  pbDrawDrop(ctx, x, y, r, PB_STRIKE.venom);
}
