// Patch 07-legend-moves: the blades of light of the Paradox Pokémon that came after the Swords of Justice, as in Scarlet and Violet.
//
//   Psyblade (Iron Leaves)        it runs through the target, and a stroke of pink light, red along one edge and blue along the other, stays
//                                 across it over a nebula; that folds into a star. Half as strong again on Electric Terrain.
//   Mighty Cleave (Iron Boulder)  its outline lights up gold, a cross of light glints on its horn; it charges and cleaves the ground with the
//                                 target: sparks and rocks fly up along the crack. A Protect does not hold it.
//   Tachyon Cutter (Iron Crown)   both its horns fling a pair of cyan crescents, and then once more; they fly after the target, never miss,
//                                 and cross in it.
//
// The blade on the brow itself is the aura's (pbDrawAuraBlade, patch 92), which grows `user.pbBladeGrows` times as long here.

/** Colours of a stroke of light (pbAddStroke): its glow on either side, its edge, its middle. */
const pbStrokeShades = (over, under, edge, core = [255, 255, 255]) => ({ over: [over, 0.45], under: [under, 0.45], edge: [edge, 0.95], core: [core, 1] }); // prettier-ignore
const PB_NEON = {
  psychic: pbStrokeShades([255, 40, 70], [60, 80, 255], [255, 84, 226]),
  /** The nebula behind Psyblade's stroke, its rim first. */
  nebula: { rim: [[214, 30, 90], 0.5], blue: [[62, 48, 226], 0.72], violet: [[150, 54, 236], 0.8], pink: [[244, 110, 246], 0.85], star: [[255, 255, 255], 1] }, // prettier-ignore
  psychicStops: [[0, [255, 255, 255], 1], [0.35, [255, 150, 244], 1], [0.75, [214, 50, 214], 0.9], [1, [70, 20, 150], 0]], // prettier-ignore
  rings: [[[0, [255, 236, 250], 1], [1, [255, 90, 210], 0]], [[0, [255, 255, 220], 1], [1, [255, 216, 70], 0]]], // prettier-ignore
  gold: pbStrokeShades([255, 150, 30], [255, 110, 10], [255, 196, 50], [255, 252, 220]),
  goldStops: [[0, [255, 255, 236], 1], [0.35, [255, 214, 90], 1], [0.75, [250, 130, 24], 0.95], [1, [150, 40, 6], 0]], // prettier-ignore
  rocks: [[0, [255, 190, 90], 1], [0.3, [150, 108, 78], 1], [0.85, [96, 70, 56], 1], [1, [70, 54, 46], 0]], // prettier-ignore
  cyan: pbStrokeShades([40, 180, 220], [40, 180, 220], [96, 244, 246]),
  cyanStops: [[0, [255, 255, 255], 1], [0.4, [150, 250, 250], 1], [1, [24, 150, 190], 0]], // prettier-ignore
};

/** A stroke of light round (x, y), pointed at both ends: `long` px along `turn`, `thick` in its middle, its ends bent back by `bow` px. */
function pbAddStroke(px, x, y, turn, long, thick, bow = 0) {
  const STEP = 0.7, // px: the widest that leaves no hole in one that leans
    [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  for (let along = -long / 2; along <= long / 2; along += STEP) {
    const u = (2 * along) / long,
      w = (thick / 2) * (1 - u * u);
    for (let off = -w - 2; off <= w + 2; off += STEP) {
      const across = off + bow * u * u,
        far = Math.abs(off);
      px.add(far > w + 0.8 ? (off < 0 ? 'over' : 'under') : far > 0.5 * w ? 'edge' : 'core', Math.round(x + cos * along - sin * across), Math.round(y + sin * along + cos * across)); // prettier-ignore
    }
  }
}

/** A star of light round (x, y): `many` rays of up to `r` px out of its middle, `open` (0..1) of the way out. */
function pbAddStar(px, x, y, r, many, open, seed = 0) {
  for (let n = 0; n < many; n++) {
    const a = ((n + 0.5 * pbLmNoise(n * 3.1 + seed)) / many) * Math.PI * 2,
      long = r * (0.45 + 0.55 * pbLmNoise(n * 7.3 + seed)) * open,
      middle = long * 0.5 + r * 0.25 * open ** 3;
    pbAddStroke(px, x + Math.cos(a) * middle, y + Math.sin(a) * middle * 0.9, a, long, (r / 9) * (1.3 - open * 0.8));
  }
}

/** Where a blade's light goes out from: its brow. */
const pbNeonBrow = (f, facing) => pbSsHorn(f, facing);

/* ------------------------------------------------------------------------------------------------ The two that run at the target */

/** Psyblade's stroke, its nebula and its star, across the target. */
function pbPsybladeCuts(b, target, facing, glow) {
  const at = pbLmBody(target),
    feet = target.y,
    r = Math.max(36, target.bodyH * 0.95, target.radius * 1.6),
    size = Math.max(1, r / 60), // px of its pixels
    LIFE = 34,
    // (along the way it ran, but never level: a cut)
    turn = Math.atan2(Math.sin(facing) * 0.5, Math.cos(facing)) + (Math.cos(facing) < 0 ? 0.3 : -0.3);
  const inPixels = (ctx, draw) => {
    ctx.save();
    ctx.translate(Math.round(at.x), Math.round(at.y));
    ctx.scale(size, size);
    draw(r / size);
    ctx.restore();
  };
  b.visual({
    layer: 'depth',
    owner: 'arena',
    y: () => feet - 0.6,
    life: LIFE,
    draw: (ctx, t, age) =>
      inPixels(ctx, (far) => {
        const CELL = 2,
          px = pbWaterPixels(),
          open = pbLmEaseOut(Math.min(1, (age + 1) / 7)),
          gone = Math.max(0, (age - 12) / 10);
        for (let y = -far; y <= far; y += CELL)
          for (let x = -far * 1.3; x <= far * 1.3; x += CELL) {
            const near = 1 - Math.hypot(x / 1.3, y) / (far * open) - gone,
              cloud = near + 1.1 * (pbFireNoise(x / 15 + 60, y / 15 + 60 - age * 0.05) - 0.5);
            if (cloud < 0.06) continue;
            const hue = pbFireNoise(x / 10 + 200 + age * 0.03, y / 10 + 200);
            const shade = pbLmNoise(Math.round(x) * 7.1 + Math.round(y) * 3.3) > 0.985 ? 'star' : cloud < 0.16 ? 'rim' : hue > 0.6 ? 'pink' : hue > 0.42 ? 'violet' : 'blue'; // prettier-ignore
            for (let row = 0; row < CELL; row++) px.add(shade, Math.round(x), Math.round(y) + row, CELL);
          }
        px.draw(ctx, PB_NEON.nebula, 1);
      }),
  });
  b.visual({
    layer: 'top',
    life: LIFE,
    draw(ctx, t, age) {
      inPixels(ctx, (far) => {
        const px = pbWaterPixels(),
          stays = Math.max(0, 1 - Math.max(0, age - 4) / 14);
        if (stays > 0) pbAddStroke(px, 0, 0, turn, far * 4.2 * pbLmEaseOut(Math.min(1, (age + 1) / 4)), 1 + (far / 4.2) * stays, far * 0.1);
        if (age >= 12) pbAddStar(px, 0, 0, far * 1.15, 13, pbLmEaseOut(Math.min(1, (age - 11) / 9)));
        px.draw(ctx, PB_NEON.psychic, Math.min(1, (LIFE - age) / 10));
      });
      glow(ctx, at.x, at.y, r * 1.5, [240, 120, 255], 0.5 * Math.min(1, (LIFE - age) / 16));
    },
  });
  for (let n = 0; n < 16; n++) {
    const a = b.vrng.range(0, Math.PI * 2),
      speed = b.vrng.range(1, 3.6);
    b.fx.add({ x: at.x + Math.cos(a) * r * 0.6, y: at.y + Math.sin(a) * r * 0.5, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed * 0.8, drag: 0.03, life: b.vrng.int(18, 36), size: 1.5 * size, size1: b.vrng.range(2.5, 5) * size, stops: PB_NEON.rings[n % 2], shape: 'ring', width: 1.2, add: true }); // prettier-ignore
  }
  pbLmSparks(b, at, PB_NEON.psychicStops, 18, [2, 6]);
}

/** Mighty Cleave's stroke, and the ground that breaks up under the target. */
function pbMightyCleaves(b, target, facing, glow) {
  const rng = b.vrng,
    at = pbLmBody(target),
    r = Math.max(34, target.bodyH * 0.9, target.radius * 1.5),
    size = Math.max(1, r / 60),
    LIFE = 30,
    [ahead, across] = [Math.cos(facing), Math.sin(facing)],
    from = { x: target.x - ahead * r * 0.9, y: target.y - across * r * 0.9 },
    to = { x: target.x + ahead * r * 1.7, y: target.y + across * r * 1.7 };
  if (target.z < 12) b.decals.crack(from.x, from.y, pbLmDistance(from, to), facing);
  b.visual({
    layer: 'ground',
    owner: 'arena',
    life: LIFE + 16,
    draw(ctx, t, age) {
      if (target.z > 12 && age < 2) return;
      const px = pbWaterPixels(),
        fade = Math.min(1, (LIFE + 16 - age) / 24);
      pbAddCrack(px, from, to, Math.min(1, (age + 1) / 5), size * 1.3);
      px.draw(ctx, { lip: [[255, 140, 30], 0.6], crack: [[255, 250, 200], 1] }, fade);
      glow(ctx, target.x, target.y, r * 1.5, [255, 180, 60], 0.5 * fade);
    },
  });
  b.visual({
    layer: 'top',
    life: LIFE,
    draw(ctx, t, age) {
      const px = pbWaterPixels(),
        stays = Math.max(0, 1 - Math.max(0, age - 3) / 15),
        side = ahead < 0 ? -1 : 1;
      if (!stays) return;
      ctx.save();
      ctx.translate(Math.round(at.x), Math.round(at.y));
      ctx.scale(size, size);
      // down and across, from over its head to the ground ahead
      pbAddStroke(
        px,
        0,
        0,
        side > 0 ? 0.75 : Math.PI - 0.75,
        (r / size) * 3.3 * pbLmEaseOut(Math.min(1, (age + 1) / 4)),
        1 + 15 * stays,
        side * -16,
      );
      if (age < 9) pbAddStar(px, 0, (r / size) * 0.3, (r / size) * 0.9, 8, Math.min(1, (age + 1) / 6), 5);
      px.draw(ctx, PB_NEON.gold, Math.min(1, stays * 1.8));
      ctx.restore();
      glow(ctx, at.x, at.y, r * 1.4, [255, 200, 90], 0.55 * stays);
    },
  });
  for (let n = 0; n < 46; n++) {
    const u = rng.range(0, 1),
      [x, y] = [pbLmLerp(from.x, to.x, u), pbLmLerp(from.y, to.y, u)];
    // fountains of sparks along the crack, and the rocks it throws up
    if (n < 32) b.fx.add({ x, y, vx: rng.range(-1, 1) + ahead * 1.2, vy: -rng.range(3, 8.5), drag: 0.07, life: rng.int(10, 24), size: rng.range(1.3, 2.6) * size, stops: PB_NEON.goldStops, shape: 'streak', stretch: 3.4, glow: 1.5 }); // prettier-ignore
    else b.fx.add({ x, y, z: 2, vx: rng.range(-2, 2) + ahead, vy: rng.range(-0.8, 0.8), vz: rng.range(3, 6.5), grav: 0.26, life: rng.int(26, 42), size: rng.range(2.5, 5.5) * size, stops: PB_NEON.rocks, shape: 'shard', rot: rng.range(0, 6), add: false }); // prettier-ignore
  }
}

const PB_BLADE_RUNS = {
  Psyblade: {
    ...{ rim: [255, 84, 226], image: [255, 120, 236], stops: PB_NEON.psychicStops, grows: 1.5 },
    /** It runs on, past the target. */
    passes: true,
    frac: (b, user) => (pbAbEngine.terrainAt(b, user.x, user.y) === 'electric' ? 1.5 : 1),
    cuts: pbPsybladeCuts,
    blow: { fx: 'spark', kb: 0.5 },
    sounds: { gathers: ['hh39f_blade_draw', 'm8b_psy_form'], cuts: ['nl56f_lu_slash', 'm8b_psy_burst'] },
  },
  'Mighty Cleave': {
    ...{ rim: [255, 200, 70], image: [255, 190, 70], stops: PB_NEON.goldStops, grows: 1.7 },
    glint: true,
    breaks: pbHfBreakProtect,
    cuts: pbMightyCleaves,
    blow: { fx: 'rock', kb: 5, launch: 1.4 },
    sounds: { gathers: ['hh39f_blade_draw', 'lc45l_geo_chime'], cuts: ['st27pc_heavy_slam', 'lg13r3d_rock_erupt'] },
  },
};

function* pbBladeRun(b, user, target, move, { glow }) {
  const look = PB_BLADE_RUNS[move.name], GATHER = 26, aim = { facing: pbLmAngle(user, target) }; // prettier-ignore
  let glints = 0;
  const glint = b.visual({
    layer: 'top',
    draw(ctx) {
      if (!glints || user.hidden) return;
      // a cross of light on its horn
      const px = pbWaterPixels(),
        { x, y } = pbNeonBrow(user, aim.facing),
        k = Math.sin(Math.PI * glints);
      for (const [turn, long] of [[0, 2], [Math.PI / 2, 1.1]]) pbAddStroke(px, 0, 0, turn, user.bodyH * long * k, 4 * k); // prettier-ignore
      ctx.save();
      ctx.translate(Math.round(x), Math.round(y));
      px.draw(ctx, PB_NEON.gold, 1);
      ctx.restore();
      glow(ctx, x, y, user.bodyH * 0.9 * k, [255, 214, 110], 0.8);
    },
  });
  let dealt = 0;
  user.melee = true;
  try {
    // 1. The blade on its brow grows.
    pbThGathers(user);
    b.sfx(look.sounds.gathers[0], 1, user.x);
    b.sfx(look.sounds.gathers[1], 0.6, user.x, 1.2);
    for (let i = 0; i < GATHER; i++) {
      aim.facing = pbLmTurnTo(user, target, aim.facing, 0.25);
      user.pbBladeGrows = pbLmLerp(0.4, look.grows, pbLmEaseOut(pbLmChargeGrowth(i, GATHER)));
      pbLmInflow(b, pbNeonBrow(user, aim.facing), look.stops, { near: 10, far: 32 });
      if (i % 3 < 2) pbMtRim(user, look.rim);
      if (look.glint) glints = Math.max(0, (i - 10) / (GATHER - 10));
      b.dimT = 0.14 * Math.min(1, i / 10);
      yield;
    }
    glints = 0;
    // 2. It runs at the target.
    b.threat(user, target, 'dash');
    b.sfx('dash', 1, user.x, 0.9);
    user.play(pbLmPose(user, 'Walk', 'Idle'), { loop: true, speed: 2.2 });
    const onStep = (i) => {
      user.afterimage(look.image, 9);
      pbMtRim(user, look.rim);
      if (i % 2 === 0) b.fx.add({ x: user.x, y: user.y, vx: -Math.cos(aim.facing) * 1.5, vy: -0.4, life: 14, size: 2.2, size1: 0.6, stops: look.stops, shape: 'px', glow: 1.5 }); // prettier-ignore
      b.dimT = 0.14;
    };
    const reached = yield* pbLmChargeAt(b, user, target, aim, { speed: 9.5, ticks: 20, gap: 10, onStep });
    // 3. It cuts.
    user.play(pbLmPose(user, 'Attack', 'Idle'));
    const CUTS = 9,
      goes = look.passes && reached ? 2 * (user.radius + target.radius) + 40 : 10;
    for (let i = 0; i < CUTS; i++) {
      pbLmStep(b, user, aim.facing, goes / CUTS);
      if (look.passes && reached) user.afterimage(look.image, 9);
      if (i === 3 && reached && pbLmCanHit(target)) {
        look.breaks?.(b, target);
        const { frac = () => 1, blow, sounds } = look;
        dealt = b.hit(user, target, move, { frac: frac(b, user), kbAng: aim.facing, hitstop: 14, shake: 1, punch: 0.25, burst: false, ...blow }) || 0; // prettier-ignore
        if (dealt) {
          b.flash(look.rim, 0.2, 5);
          for (const [n, name] of sounds.cuts.entries()) b.sfx(name, 1 - 0.2 * n, target.x);
          look.cuts(b, target, aim.facing, glow);
        }
      }
      yield;
    }
    if (!dealt) b.miss(target, move);
    // 4. The blade sinks back.
    pbTfRest(user);
    for (let i = 0; i < 16; i++) {
      user.pbBladeGrows = pbLmLerp(look.grows, 0.4, (i + 1) / 16);
      yield;
    }
  } finally {
    glint.dead = true;
    user.melee = false;
    delete user.pbBladeGrows;
    pbTfRest(user);
  }
}

/* ------------------------------------------------------------------------------------------------------------- Tachyon Cutter */

function* pbTachyonCutter(b, user, target, move, { glow }) {
  const size = Math.max(1, user.bodyH / 44);
  let facing = pbLmAngle(user, target);
  // flight: how far the crescents have come (0..1), from `from` to the target
  const cut = { flight: -1, from: null, blow: 0 };
  const crescents = b.visual({
    layer: 'top',
    draw(ctx) {
      if (cut.flight < 0) return;
      const at = pbLmBody(target),
        way = pbLmAngle(cut.from, at),
        far = pbLmDistance(cut.from, at);
      // each with those it was a moment ago behind it
      for (const [ago, alpha] of [[0.34, 0.2], [0.2, 0.35], [0.09, 0.55], [0, 1]]) {
        const px = pbWaterPixels();
        for (const side of [-1, 1]) {
          const u = cut.flight - ago - (side > 0 ? 0.12 : 0);
          if (u < 0) continue;
          const off = side * (5 + 12 * Math.sin(Math.PI * u)),
            [x, y] = [cut.from.x + Math.cos(way) * far * u - Math.sin(way) * off, cut.from.y + Math.sin(way) * far * u + Math.cos(way) * off * 0.7];
          pbAddStroke(px, x / size, y / size, way + Math.PI / 2 + side * 0.25, 40, 6, 15);
        }
        ctx.save();
        ctx.scale(size, size);
        px.draw(ctx, PB_NEON.cyan, alpha);
        ctx.restore();
      } // prettier-ignore
      glow(ctx, pbLmLerp(cut.from.x, at.x, cut.flight), pbLmLerp(cut.from.y, at.y, cut.flight), 34 * size, [90, 240, 246], 0.45);
    },
  });
  /** They cross in it. */
  const crosses = (isLast) => {
    const at = pbLmBody(target),
      r = Math.max(30, target.bodyH * 0.8, target.radius * 1.4) * (isLast ? 1.2 : 1),
      big = Math.max(1, r / 60),
      LIFE = 20;
    b.visual({
      layer: 'top',
      life: LIFE,
      draw(ctx, t, age) {
        const px = pbWaterPixels(),
          stays = 1 - age / LIFE,
          open = pbLmEaseOut(Math.min(1, (age + 1) / 4));
        for (const turn of [0.8, Math.PI - 0.8]) pbAddStroke(px, 0, 0, turn + (isLast ? 0.25 : 0), ((2.7 * r) / big) * open, 1 + 9 * stays);
        pbAddStar(px, 0, 0, r / big, 12, pbLmEaseOut(Math.min(1, (age + 1) / 9)), isLast ? 9 : 2);
        ctx.save();
        ctx.translate(Math.round(at.x), Math.round(at.y));
        ctx.scale(big, big);
        px.draw(ctx, PB_NEON.cyan, Math.min(1, stays * 1.7));
        ctx.restore();
        glow(ctx, at.x, at.y, r * 1.5, [130, 246, 250], 0.55 * stays);
      },
    });
    pbLmSparks(b, at, PB_NEON.cyanStops, isLast ? 26 : 16, [2, 7]);
  };
  try {
    for (const blow of [0, 1]) {
      const GATHER = blow ? 12 : 24;
      // 1. Its horns light up and grow.
      pbThGathers(user);
      b.sfx('hh39f_blade_draw', 0.9, user.x, 1.25);
      for (let i = 0; i < GATHER; i++) {
        facing = pbLmTurnTo(user, target, facing, 0.3);
        user.pbBladeGrows = pbLmLerp(0.6, 1.7, pbLmEaseOut(pbLmChargeGrowth(i, GATHER)));
        if (i % 2 === 0) pbMtRim(user, [110, 246, 250]);
        pbLmInflow(b, pbNeonBrow(user, facing), PB_NEON.cyanStops, { near: 10, far: 28 });
        b.dimT = 0.14;
        yield;
      }
      if (!pbLmCanHit(target)) break;
      // 2. They fling the crescents, faster than light.
      b.threat(user, target, 'proj', null);
      pbThLetsGo(user);
      b.sfx('nl56f_lu_slash', 0.9, user.x, 1.3);
      cut.from = pbNeonBrow(user, facing);
      const FLIES = Math.max(5, Math.min(14, Math.round(pbLmDistance(user, target) / 14)));
      for (let i = 0; i < FLIES; i++) {
        cut.flight = (i + 1) / FLIES;
        user.pbBladeGrows = Math.max(0.3, 1.7 - i * 0.35);
        b.dimT = 0.14;
        yield;
      }
      cut.flight = -1;
      // 3. They cross in the target.
      if (!pbLmCanHit(target)) break;
      const isLast = blow === 1;
      if (
        b.hit(user, target, move, {
          frac: 1,
          sureHit: true,
          kb: isLast ? 4 : 1,
          kbAng: facing,
          hitstop: isLast ? 12 : 8,
          shake: isLast ? 0.9 : 0.5,
          punch: isLast ? 0.2 : 0.1,
          fx: 'steel',
          burst: false,
        })
      ) {
        // prettier-ignore
        b.flash([190, 250, 255], isLast ? 0.22 : 0.14, 5);
        b.sfx('aa12pb_steel_clang', 0.9, target.x, isLast ? 0.95 : 1.2);
        b.sfx('slash', 0.9, target.x, isLast ? 1 : 1.2);
        crosses(isLast);
      }
      for (let i = 0; i < 6; i++) yield;
    }
    pbTfRest(user);
    for (let i = 0; i < 12; i++) yield;
  } finally {
    crescents.dead = true;
    delete user.pbBladeGrows;
    pbTfRest(user);
  }
}
