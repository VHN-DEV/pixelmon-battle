// Engine patch 11-common-moves: Snap Trap, Galarian Stunfisk's signature move, after Pokémon Sword and Shield. A glint runs over the
// steel teeth of its fins, it hops and snaps shut; a glint opens on the ground under the target, a trap of bright steel comes up there in
// a cloud of dust, its jaws open, and snaps shut in a burst of green. The trap holds the target as Bind does and stays on its legs for as
// long.
//
// The trap is drawn pixel by pixel (pbDrawShape, patch 43) out of polygons in three dimensions: x along its axle, d on the ground towards
// the one who looks on, h up. It is as wide as its target needs, never less than PB_SNAP.least.

const PB_SNAP = {
  steel: pbCmShades([44, 50, 66], [122, 132, 154], [186, 196, 212], [226, 232, 242], [255, 255, 255]),
  glint: pbCmShades([190, 240, 120], [190, 240, 120], [216, 250, 160], [255, 255, 235], [255, 255, 255]),
  shard: pbCmShades([26, 92, 36], [64, 166, 62], [126, 224, 98], [202, 255, 166], [255, 255, 240]),
  green: [150, 240, 110],
  word: '#c8f0a0',
  least: 15,
  most: 70,
  /** How far it is shut on the legs of the one it holds, and as it bites. */
  holds: 0.4,
  bites: 0.65,
  /** The ticks at which its teeth glint, it hops, it snaps shut; the ground glints; the trap comes up, its jaws spring, they are shut. */
  at: { hop: 8, lands: 22, glint: 16, rises: 34, springs: 46, shut: 49, ends: 64 },
};

/** Colours for pbDrawShape: [outline, dark side, body, lit side, highlight]. (Patch 43, whose pbStrikeStyles this is, comes later.) */
function pbCmShades(...colors) {
  return colors.map((color) => [color, 1]);
}

/** Parts of the trap drawn before, by size, opening and part: a grid of shades each. */
const pbSnapParts = new Map();

/**
 * A part of the trap, with its outline, as a grid of shades (-1 where it is not).
 * @param {number} r  half the length of its axle, whole px
 * @param {number} shut  0 wide open .. 1 shut
 * @param {'back'|'front'|'axle'} part
 */
function pbSnapPart(r, shut, part) {
  const key = `${r} ${Math.round(shut * 8)} ${part}`;
  if (pbSnapParts.has(key)) return pbSnapParts.get(key);
  const wide = 2 * Math.ceil(r * 1.3) + 3,
    top = Math.ceil(r * 1.5) + 2,
    grid = { left: -(wide - 1) / 2, top: -top, wide, high: top + Math.ceil(r * 0.9) + 3 };
  grid.shades = new Int8Array(grid.wide * grid.high).fill(-1);
  /** Fills a polygon of points [x, y] with a shade. */
  const fill = (points, shade) => {
    for (let row = 0; row < grid.high; row++) {
      const y = row + grid.top + 0.01,
        cuts = [];
      points.forEach(([x0, y0], n) => {
        const [x1, y1] = points[(n + 1) % points.length];
        if (y0 > y !== y1 > y) cuts.push(x0 + ((y - y0) / (y1 - y0)) * (x1 - x0));
      });
      cuts.sort((a, z) => a - z);
      for (let n = 0; n + 1 < cuts.length; n += 2)
        for (let x = Math.round(cuts[n]); x <= Math.round(cuts[n + 1]); x++) {
          const column = x - grid.left;
          if (column >= 0 && column < grid.wide) grid.shades[row * grid.wide + column] = shade;
        }
    }
  };
  const disc = (x, y, rx, ry, shade) =>
    fill(Array.from({ length: 12 }, (_, n) => [x + rx * Math.cos((n * Math.PI) / 6), y + ry * Math.sin((n * Math.PI) / 6)]), shade); // prettier-ignore
  if (part === 'axle') {
    const half = Math.max(1, r * 0.06);
    fill([[-r, -half], [r, -half], [r, half], [-r, half]], 2); // prettier-ignore
    fill([[-r, -half], [r, -half], [r, -half + 1], [-r, -half + 1]], 4); // prettier-ignore
    for (const x of [-r, r]) (disc(x, 0, r * 0.13, r * 0.21, 1), disc(x - r * 0.03, -r * 0.03, r * 0.08, r * 0.13, 3));
  } else {
    const side = part === 'front' ? 1 : -1,
      raised = 0.12 + 1.22 * shut, // the angle of the jaw to the ground
      leans = 0.1 + 1.25 * shut, // the teeth of a shut jaw point down into it
      [cos, sin, cosLean, sinLean] = [Math.cos(raised), Math.sin(raised), Math.cos(leans), Math.sin(leans)];
    /** The point `along` px up its band and teeth from its rim at the angle `turn` (0 the hinge on the right, PI that on the left). */
    const at = (turn, along) => {
      const out = [Math.cos(turn), side * Math.sin(turn) * cos, Math.sin(turn) * sin],
        up = [0, -side * sin, cos],
        [x, d, h] = out.map((v, axis) => v * r + (up[axis] * cosLean - v * sinLean) * along);
      return [x, d * 0.5 - h * 0.92];
    };
    const PIECES = 16,
      TEETH = 5,
      band = r * 0.24;
    for (let n = 0; n < TEETH; n++) {
      const middle = (Math.PI * (n + 0.5)) / TEETH,
        half = (Math.PI / TEETH) * 0.48,
        tip = at(middle, r * 0.62);
      fill([at(middle + half, band * 0.8), tip, at(middle, band * 0.8)], 4);
      fill([at(middle, band * 0.8), tip, at(middle - half, band * 0.8)], 2);
    }
    for (let n = 0; n < PIECES; n++) {
      const [from, to] = [n, n + 1].map((i) => (Math.PI * i) / PIECES),
        light = Math.cos(from - 2.1); // (it comes from the upper left)
      fill([at(from, 0), at(to, 0), at(to, band), at(from, band)], light > 0.8 ? 4 : light > 0.3 ? 3 : light > -0.3 ? 2 : 1);
    }
  }
  const { shades } = grid,
    isSteel = (n) => shades[n] > 0;
  for (let n = grid.wide; n < shades.length - grid.wide; n++)
    if (shades[n] < 0 && (isSteel(n - 1) || isSteel(n + 1) || isSteel(n - grid.wide) || isSteel(n + grid.wide))) shades[n] = 0;
  pbSnapParts.set(key, grid);
  return grid;
}

/** Draws a part of `trap` ({ x, y, lift, r, px, shut, shake, worn }): px, how large its pixels are; worn, 0..1 of it has crumbled away. */
function pbSnapDraw(ctx, trap, part, t) {
  const { px } = trap,
    r = Math.round(trap.r / px);
  if (r < 3 || trap.worn >= 1) return;
  const { left, top, wide, high, shades } = pbSnapPart(r, trap.shut, part);
  const shadeAt = (dx, dy) => (trap.worn && pbLmNoise(dx * 7.3 + dy * 131.7) < trap.worn ? -1 : shades[(dy - top) * wide + dx - left]);
  ctx.save();
  ctx.translate(trap.x + Math.sin(t * 2.4) * trap.shake, trap.y - trap.lift);
  ctx.scale(px, px);
  pbDrawShape(ctx, 0, 0, [left, top, left + wide - 1, top + high - 1], shadeAt, PB_SNAP.steel);
  ctx.restore();
}

/** Shows `trap` round whoever stands in it (the 2.5D view draws on a Pokémon's card, behind it, what is up to 1 px behind it), until isDone
 *  (asked every tick) says so. @returns {object[]} its visuals */
const pbSnapShow = (b, trap, isDone = () => false) =>
  [['back', 'axle'], ['front']].map((parts, n) =>
    b.visual({
      layer: 'depth',
      y: () => trap.y + (n ? 1 : -0.5),
      update: () => isDone(n),
      draw: (ctx, t) => {
        for (const part of parts) pbSnapDraw(ctx, trap, part, t);
      },
    }),
  );

/** The grey dust round the trap as it comes up and as it goes: at its rim, so that it does not hide it. */
function pbSnapDust(b, { x, y, lift, r }, count) {
  const rng = b.vrng;
  for (let n = 0; n < count; n++) {
    const a = ((n + rng.range(-0.3, 0.3)) / count) * Math.PI * 2,
      far = rng.range(0.95, 1.2) * r;
    b.fx.add({
      x: x + Math.cos(a) * far,
      y: y - lift + Math.sin(a) * far * 0.55,
      vx: Math.cos(a) * r * rng.range(0.02, 0.05),
      vy: Math.sin(a) * r * 0.02 - rng.range(0.05, 0.3),
      drag: 0.05,
      life: rng.int(14, 26),
      size: r * rng.range(0.1, 0.18),
      size1: r * rng.range(0.18, 0.3),
      stops: PB_CM_SMOKE,
      shape: 'pxpuff',
      add: false,
    });
  }
}
const PB_CM_SMOKE = [
  [0, [196, 190, 192], 0.8],
  [0.6, [150, 144, 150], 0.55],
  [1, [120, 116, 124], 0],
];

/** The trap stays on the legs of `f` for as long as `hold` (pbCmHold) lasts, biting as it takes HP; then it is gone in a cloud of dust. */
function pbSnapStays(b, f, hold, trap) {
  const small = Math.max(PB_SNAP.least * 0.7, trap.r * 0.7);
  let { left } = hold;
  pbSnapShow(b, trap, (n) => {
    if (n) return trap.worn >= 1;
    const isHeld = f.rkTrap === hold && !f.fainted && b.fighters.includes(f);
    if (isHeld) {
      Object.assign(trap, {
        x: f.x,
        y: f.y,
        lift: f.z,
        r: pbLmLerp(trap.r, small, 0.12),
        shake: trap.shake * 0.85,
        shut: pbLmLerp(trap.shut, PB_SNAP.holds, 0.15),
      });
      if (hold.left < left) {
        left = hold.left;
        Object.assign(trap, { shake: 1.6, shut: PB_SNAP.bites });
        b.sfx('aa12b_jaw_snap', 0.5, f.x, 1.2);
      }
    } else {
      if (!trap.worn) pbSnapDust(b, trap, 12);
      trap.worn = Math.min(1, trap.worn + 0.08);
    }
    return trap.worn >= 1;
  });
}

function* pbSnapTrap(b, user, target, move, { glow, dust }) {
  const { at } = PB_SNAP,
    rng = b.vrng,
    base = user.z,
    ground = { x: target.x, y: target.y, k: 0, ring: 0 },
    r = Math.round(Math.max(PB_SNAP.least, Math.min(PB_SNAP.most, target.radius * 1.3 + 5))),
    trap = { x: 0, y: 0, lift: 0, r: 0, px: Math.max(1, Math.round(r / 30)), shut: 0, shake: 0, worn: 0 },
    shards = [];
  let teeth = 0,
    dealt = 0;
  const drawGlint = (ctx, x, y, size) => {
    glow(ctx, x, y, size * 1.1, PB_SNAP.green, 0.55);
    pbDrawGlint(ctx, x, y, size, PB_SNAP.glint);
  };
  const visuals = [
    b.visual({
      layer: 'top',
      draw: (ctx) => {
        if (teeth > 0.05 && !user.hidden) {
          const mouth = pbLmMouth(user, user.ang);
          drawGlint(ctx, mouth.x, mouth.y, Math.max(5, user.bodyH * 0.7) * teeth);
        }
        for (const { x, y, a, long, k } of shards) if (k < 1) pbDrawCrystal(ctx, x, y, long * (1 - k * 0.7), Math.max(2.5, long * 0.36 * (1 - k * 0.5)), a, PB_SNAP.shard); // prettier-ignore
      },
    }),
    b.visual({
      layer: 'ground',
      draw: (ctx, t) => {
        if (ground.k <= 0.05) return;
        ctx.save();
        ctx.strokeStyle = pbLmRgba([235, 255, 210], 0.9 * ground.k);
        ctx.lineWidth = 1.2;
        ctx.setLineDash([r * 0.5, r * 0.22]);
        ctx.lineDashOffset = t * 0.8;
        ctx.beginPath();
        ctx.ellipse(ground.x, ground.y, r * 1.25 * ground.ring, r * 0.62 * ground.ring, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
        drawGlint(ctx, ground.x, ground.y, r * 0.85 * ground.k);
      },
    }),
    ...pbSnapShow(b, trap),
  ];
  let stays = false;
  try {
    b.threat(user, target, 'ground');
    for (let i = 0; i < at.ends; i++) {
      // The steel teeth of its fins glint; it hops and snaps shut.
      if (i < at.lands) {
        user.face(pbLmAngle(user, target));
        user.play(pbLmPose(user, 'Charge', 'Idle'), { loop: true });
      }
      if (i === 0) b.sfx('og11ma_glint', 0.7, user.x, 1.2);
      teeth = i < at.lands ? Math.min(1, (i + 1) / 7) : Math.max(0, teeth - 0.2);
      if (i >= at.hop && i < at.lands) {
        const u = (i - at.hop + 1) / (at.lands - at.hop);
        user.z = base + Math.sin(Math.PI * u) * Math.max(6, user.bodyH * 0.9);
        user.sy = 1 + 0.12 * Math.sin(Math.PI * u);
        user.sx = 2 - user.sy;
      }
      if (i === at.lands) {
        user.z = base;
        user.play(pbLmPose(user, 'Attack', 'Idle'));
        b.sfx('dbmc_jaw_snap', 0.8, user.x);
        if (base < 1) dust(b, user.x, user.y, 5, 1);
      }
      if (i >= at.lands) {
        const shut = Math.max(0, 1 - Math.max(0, i - at.shut) / 10);
        user.sx = 1 + 0.16 * shut;
        user.sy = 1 - 0.24 * shut;
      }
      // A glint opens on the ground under the target, and goes with it until the trap comes up.
      if (i >= at.glint && i < at.rises && pbLmCanHit(target) && pbLmDistance(user, target) <= move.range[1] * 1.25)
        Object.assign(ground, { x: target.x, y: target.y });
      if (i === at.glint) b.sfx('lor_glint', 0.7, ground.x);
      if (i >= at.glint) {
        ground.k = i < at.rises ? Math.min(1, (i - at.glint + 1) / 8) : Math.max(0, ground.k - 0.2);
        ground.ring = pbLmEaseOut(Math.min(1, (i - at.glint + 1) / 12));
      }
      // The trap comes up there, its jaws open, dust and clods round it...
      if (i === at.rises) {
        Object.assign(trap, { x: ground.x, y: ground.y });
        b.sfx('hh39n_rock_lift', 0.7, trap.x, 1.2);
        b.sfx('aa12pb_steel_clang', 0.4, trap.x, 1.3);
        b.decals.crack(trap.x, trap.y, r * 0.9, rng.range(0, Math.PI));
        dust(b, trap.x, trap.y, 10, 1.3);
        pbSnapDust(b, { ...trap, r }, 14);
      }
      if (i >= at.rises && i < at.springs) trap.r = r * pbLmEaseOut(Math.min(1, (i - at.rises + 1) / 6));
      // ... and snaps shut on the target, up to where it flies.
      if (i >= at.springs) {
        const u = Math.min(1, (i - at.springs + 1) / (at.shut - at.springs));
        trap.shut = u;
        if (!stays && pbLmCanHit(target) && pbLmDistance(trap, target) < target.radius + r) trap.lift = target.z * u;
      }
      if (i === at.shut) {
        b.sfx('ag31pb_mc_clamp', 1, trap.x);
        b.sfx('lg13r3d_iron_clang', 0.6, trap.x, 1.1);
        trap.shake = 1.5;
        const isCaught = pbLmCanHit(target) && pbLmDistance(trap, target) < target.radius + r * 0.8,
          isBehindDoll = !!target.sub;
        if (isCaught)
          dealt = b.hit(user, target, move, { frac: 1, kb: 0, kbAng: pbLmAngle(user, target), hitstop: 10, shake: 0.6, punch: 0.18 }) || 0;
        if (dealt > 0) {
          b.sfx('leaf', 0.7, trap.x, 1.1);
          for (let n = 0; n < 20; n++) {
            const a = (n / 20) * Math.PI * 2 + rng.range(-0.14, 0.14);
            shards.push({
              x: trap.x + Math.cos(a) * r * 1.05,
              y: trap.y - trap.lift - r * 0.45 + Math.sin(a) * r * 0.8,
              a,
              v: r * rng.range(0.1, 0.2),
              long: r * rng.range(0.35, 0.65),
              k: 0,
            });
          }
          const hold = !isBehindDoll && pbCmHold(b, user, target);
          if (hold) {
            pbLmSay(b, target, `${target.name} WAS CAUGHT IN A SNAP TRAP!`, PB_SNAP.word);
            stays = true;
            for (const vis of visuals.slice(2)) vis.dead = true;
            pbSnapStays(b, target, hold, trap);
          }
        } else if (!isCaught) b.miss(target, move);
      }
      if (i > at.shut) {
        for (const shard of shards) {
          shard.x += Math.cos(shard.a) * shard.v;
          shard.y += Math.sin(shard.a) * shard.v * 0.8;
          shard.v *= 0.9;
          shard.k = Math.min(1, shard.k + 0.07);
        }
        // Shut on nothing, or on one that cannot be held, it goes again in a cloud of dust.
        if (!stays) {
          trap.shake *= 0.8;
          if (i === at.shut + 5) pbSnapDust(b, trap, 14);
          if (i > at.shut + 5) trap.worn = Math.min(1, trap.worn + 0.13);
        }
      }
      yield;
    }
    user.play('Idle', { loop: true });
  } finally {
    for (const vis of visuals) vis.dead = true;
    user.z = base;
    user.sx = user.sy = 1;
  }
}
