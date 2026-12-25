// Engine patch 79-more-gmax: Urshifu's G-Max Moves, one for each of its styles (their course: prelude.js, pbGxCast).
//
//   G-Max One Blow    Single Strike: black flames gather at its fist and everything goes dark, then a fist of shadow strikes, once.
//   G-Max Rapid Flow  Rapid Strike: water winds round it, its fists of water rain on the foe from every side, and one as large as a house
//                     comes down out of the storm.
//
// The engine has moves of these names, for one battle of its own: at a giant's size their fists were boxes.

const PB_GX_FISTS = {
  dark: ['#060003', '#24081a', '#471028', '#84203c', '#ff6a78'],
  glow: ['#1a0408', '#5a0c1c', '#d01c38', '#ff7a80', '#fff0f0'],
  water: ['#0a2a5c', '#1f74cc', '#4ab4f4', '#a8e6ff', '#ffffff'],
  /** Black flames, red where they are hottest: the bands of pbDrawFire, coolest first. */
  flames: [
    [[40, 4, 22], 0.5],
    [[14, 0, 10], 0.95],
    [[38, 4, 22], 1],
    [[110, 10, 36], 1],
    [[226, 40, 66], 1],
    [[255, 190, 186], 1],
  ],
};

/** A clenched fist striking the way `ang`, `size` px across: four folded fingers in front, the thumb over them, its arm behind it unless
 *  that is water which runs after it. */
function pbGxFist(ctx, x, y, size, ang, C, alpha, hasArm = false) {
  const ink = Math.max(0.035, 1.5 / size),
    block = (color, [bx, by, w, h, r], grow = 0) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.roundRect(bx - grow, by - grow, w + 2 * grow, h + 2 * grow, r + grow);
      ctx.fill();
    },
    arm = (color, grow, low, high) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      for (const [dx, dy] of [[-1.2, low * 0.62 - grow], [-0.4, low - grow], [-0.4, high + grow], [-1.2, high * 0.62 + grow]]) ctx.lineTo(dx, dy); // prettier-ignore
      ctx.fill();
    },
    palm = [-0.52, -0.5, 0.74, 1, 0.17],
    fingers = [0.52, 0.56, 0.54, 0.47].map((to, n) => [-0.06, -0.53 + n * 0.265, to + 0.06, 0.262, 0.115]);
  ctx.save();
  Object.assign(ctx, { globalAlpha: alpha });
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.scale(size, Math.cos(ang) < -0.01 ? -size : size); // (its thumb stays on top)
  if (hasArm) arm(C[0], ink, -0.36, 0.36);
  block(C[0], palm, ink);
  for (const finger of fingers) block(C[0], finger, ink);
  if (hasArm) {
    arm(C[1], 0, -0.36, 0.36);
    arm(C[2], 0, -0.3, 0.02);
  }
  block(C[1], palm);
  block(C[2], [-0.46, -0.45, 0.62, 0.52, 0.15]);
  for (const [bx, by, w, h, r] of fingers) {
    block(C[0], [bx, by, w, h, r]);
    block(C[1], [bx + ink * 0.5, by + ink * 0.5, w - ink, h - ink, r]);
    block(C[2], [bx + ink * 0.5, by + ink * 0.5, w - ink * 1.6, h * 0.62, r]);
    block(C[3], [bx + w * 0.5, by + h * 0.16, w * 0.36, h * 0.24, h * 0.12]);
  }
  ctx.save(); // the thumb, across the first two fingers
  ctx.translate(-0.3, -0.36);
  ctx.rotate(0.86);
  block(C[0], [-0.1, -0.13, 0.66, 0.27, 0.13], ink * 0.8);
  block(C[1], [-0.1, -0.13, 0.66, 0.27, 0.13]);
  block(C[2], [-0.07, -0.12, 0.6, 0.17, 0.085]);
  block(C[3], [0.28, -0.085, 0.2, 0.075, 0.037]);
  ctx.restore();
  ctx.restore();
}

function* pbGxOneBlow(cast) {
  const { b, user, target, s, kit, rng } = cast,
    C = PB_GX_FISTS.glow,
    at = () => pbGxSpot(user, [0.07, 0.3]), // the fist it holds back at its hip
    side = target.x >= user.x ? 1 : -1,
    size = 46 * s,
    flame = { r: 0, out: 0 },
    fist = { k: 0, x: 0, y: 0, ang: 0, a: 1, out: 0 },
    pillar = { k: 0, out: 0 };
  // The fist, and the black flames it trails.
  cast.add({
    layer: 'top',
    draw(ctx, t) {
      if (flame.r > 2) {
        const { x, y } = at();
        kit.glow(ctx, x, y, flame.r * 3.4, [255, 30, 60], 0.4);
        pbGxFire(ctx, x, y, flame.r, t, PB_FIRE_UP, { styles: PB_GX_FISTS.flames });
        kit.star(ctx, x, y, flame.r * (0.5 + 0.12 * Math.sin(t * 0.5)), C, 0.9, 4, 3, t * 0.04, 1);
      }
      if (fist.k <= 0.02 || fist.a <= 0.02) return;
      const wide = size * (0.35 + 0.65 * fist.k),
        back = { x: -Math.cos(fist.ang), y: -Math.sin(fist.ang) };
      kit.glow(ctx, fist.x, fist.y, wide * 2, [255, 24, 60], 0.45 * fist.a);
      pbGxFire(ctx, fist.x + back.x * wide * 0.55, fist.y + back.y * wide * 0.55, wide * 0.86, t, back, {
        styles: PB_GX_FISTS.flames,
        out: fist.out,
        reach: 3,
      });
      pbGxFist(ctx, fist.x, fist.y, wide, fist.ang, PB_GX_FISTS.dark, fist.a, true);
    },
  });
  // Darkness rises where it struck.
  cast.add({
    layer: 'top',
    draw(ctx, t) {
      if (pillar.k <= 0.02) return;
      const high = (target.bodyH + 120 * s) * pillar.k;
      kit.glow(ctx, target.x, target.y - high * 0.3, 60 * s, [255, 30, 60], 0.45 * (1 - pillar.out));
      for (const [dx, r] of [[-13, 15], [13, 15], [0, 22]]) pbGxFire(ctx, target.x + dx * s, target.y - r * 0.8 * s, r * s * (0.6 + 0.4 * pillar.k), t + dx, PB_FIRE_UP, { styles: PB_GX_FISTS.flames, out: pillar.out, tall: 1.5 + 1.6 * pillar.k * (dx ? 0.6 : 1), reach: 4 }); // prettier-ignore
    },
  });
  b.sfx('lg13r3a_dark_gather', 1, user.x, 0.75);
  b.sfx('mf4_rumble', 0.9, user.x, 0.8);
  yield* cast.wait(48, (i, k) => {
    kit.pose(user, 'Charge', Math.min(5, i >> 2));
    flame.r = 15 * s * (1 - (1 - k) ** 2);
    b.dimT = Math.max(b.dimT || 0, 0.38 + 0.34 * k);
    b.shakeAdd(0.02 + 0.04 * k);
    if (i % 12 === 4) b.decals.crack(user.x + rng.range(-1, 1) * user.radius, user.y + rng.range(-4, 8), 12 * s, rng.range(0, 6));
    pbGxSparks(cast, user.x + rng.range(-1, 1) * user.radius * 1.2, user.y, 1, C, { speed: 0.6, up: 4, shape: 'streak' });
  });
  // The shadow of its fist rises behind it. Not a sound.
  const rest = () => ({ x: user.x + side * user.radius * 0.4, y: user.y - user.z - user.bodyH * 0.8 }),
    aimed = () => Math.atan2(pbGxMiddle(cast).y - rest().y, pbGxMiddle(cast).x - rest().x);
  yield* cast.wait(24, (i, k) => {
    flame.r *= 0.9;
    fist.k = 1 - (1 - k) ** 3;
    fist.ang = aimed();
    const { x, y } = rest();
    fist.x = x - Math.cos(fist.ang) * 26 * s * k;
    fist.y = y - Math.sin(fist.ang) * 26 * s * k;
    b.dimT = Math.max(b.dimT || 0, 0.78);
  });
  const from = { x: fist.x, y: fist.y },
    to = pbGxMiddle(cast);
  flame.r = 0;
  b.sfx('gmxc_fist_giant', 1, user.x, 0.85);
  b.sfx('mf4_whoosh', 1, user.x, 0.6);
  yield* cast.wait(7, (i, k) => {
    kit.pose(user, 'Strike', Math.min(6, 2 + i));
    const u = k ** 2.2;
    fist.x = pbLmLerp(from.x, to.x - Math.cos(fist.ang) * size * 0.3, u);
    fist.y = pbLmLerp(from.y, to.y - Math.sin(fist.ang) * size * 0.3, u);
    b.dimT = Math.max(b.dimT || 0, 0.78);
  });
  b.flash([255, 60, 90], 0.45, 9);
  b.shakeAdd(1.4);
  b.punch(0.35);
  cast.last(1, {
    fx: 'dark',
    C,
    sounds: [
      ['gmxc_fist_hit', 1, 0.8],
      ['lg13r3d_dark_hit', 1, 0.8],
      ['og11_quake_sub', 1, 0.8],
    ],
  });
  b.decals.crater(target.x, target.y + 2, 22 * s);
  for (let n = 0; n < 7; n++) b.decals.crack(target.x + Math.cos(n * 0.9) * 12 * s, target.y + Math.sin(n * 0.9) * 6 * s, 26 * s, n * 0.9);
  kit.rubble(b, target.x, target.y, 18, kit.rockColors(b), 1.6 * s, { up: 3.6, life: 80 });
  pbGxSparks(cast, target.x, target.y, 36, C, { speed: 5.4, up: 5, shape: 'streak' });
  const rings = { at: b.tick };
  cast.add({
    layer: 'ground',
    draw(ctx) {
      for (const late of [0, 6, 12]) {
        const u = (b.tick - rings.at - late) / 24;
        if (u > 0 && u < 1)
          pbGxRing(
            ctx,
            target.x,
            target.y + 2,
            (20 + 130 * (1 - (1 - u) ** 2)) * s,
            0.46,
            [C[1], '#16020a', C[2]],
            1 - u,
            4.5 * s * (1 - 0.5 * u),
          );
      }
    },
  });
  yield* cast.wait(46, (i) => {
    kit.pose(user, 'Strike', 7);
    fist.out = pbGxClamp((i - 4) / 14);
    fist.a = 1 - pbGxClamp((i - 6) / 10);
    pillar.k = 1 - (1 - pbGxClamp(i / 12)) ** 2;
    pillar.out = pbGxClamp((i - 20) / 26);
    if (i < 24) b.shakeAdd(0.05);
  });
}

function* pbGxRapidFlow(cast) {
  const { b, user, target, s, kit, rng, storm } = cast,
    C = PB_GX_FISTS.water,
    at = () => pbGxSpot(user, [0.7, 0.85]), // the fist it punches with
    middle = () => pbGxMiddle(cast),
    FLY = 9,
    fists = [],
    swirl = { k: 0 };
  let clock = 0;
  // Water winds up round it from the ground, those halves of it that pass behind it drawn behind it.
  const winding = (front) => (ctx, t) => {
    if (swirl.k <= 0.03) return;
    for (const turn of [0, Math.PI]) {
      let run = [];
      const flush = () => {
        if (run.length > 2) pbWaterStream(ctx, run, (u) => 5.5 * s * (0.55 + 0.45 * Math.sin(u * Math.PI)), C, swirl.k, t);
        run = [];
      };
      for (let j = 0; j <= 40; j++) {
        const u = (j / 40) * swirl.k,
          a = turn + u * 8 - t * 0.16,
          r = user.radius * (1.25 - 0.35 * u) + 6 * s;
        if (Math.sin(a) > 0 === front)
          run.push({ x: user.x + Math.cos(a) * r, y: user.y + 4 + Math.sin(a) * r * 0.3 - u * user.bodyH * 1.15 });
        else flush();
      }
      flush();
    }
  };
  cast.add({ layer: 'depth', y: () => user.y - 6, draw: winding(false) });
  cast.add({ layer: 'top', draw: winding(true) });
  cast.add({
    layer: 'top',
    draw(ctx, t) {
      for (const { at: when, from, to, bend, size } of fists) {
        const u = (clock - when) / FLY;
        if (u <= 0 || u > 1.7) continue;
        // along a bow, faster and faster; its stream runs after it, and into the foe once it has struck
        const way = (v) => {
            const w = pbGxClamp(v) ** 1.5;
            return {
              x: pbLmLerp(from.x, to.x, w) + bend.x * Math.sin(w * Math.PI),
              y: pbLmLerp(from.y, to.y, w) + bend.y * Math.sin(w * Math.PI),
            };
          },
          tail = Math.max(0, u - 0.85),
          points = Array.from({ length: 12 }, (_, j) => way(pbLmLerp(tail, Math.min(1, u), j / 11))),
          here = way(u),
          before = way(Math.min(1, u) - 0.06);
        if (tail < 0.86) pbWaterStream(ctx, points, (v) => size * 0.44 * (0.2 + 0.8 * v), C, 1, t + when);
        if (u <= 1) pbGxFist(ctx, here.x, here.y, size * Math.min(1, 0.5 + u), Math.atan2(here.y - before.y, here.x - before.x), C, 1);
        else
          pbWaterSplash(ctx, to.x, to.y, Math.atan2(to.y - before.y, to.x - before.x), size * 0.9, C, pbGxClamp((1.7 - u) / 0.5), t + when);
      }
    },
  });
  b.sfx('lm17_water_swirl', 1, user.x, 0.75);
  yield* pbGxLaunch(cast, 'Charge', C, (i, k) => {
    clock++;
    swirl.k = 1 - (1 - k) ** 2;
  });
  // Blow upon blow, quicker and quicker.
  const blows = [2, 10, 17, 24, 30, 36, 41, 46, 51, 55, 59, 63, 67, 70, 73, 76];
  yield* cast.wait(88, (i) => {
    clock++;
    const every = i < 40 ? 8 : 5; // a punch takes so long, with one hand and the other
    kit.pose(user, Math.floor(i / every) % 2 ? 'Swing' : 'Strike', 3 + Math.floor(((i % every) / every) * 5));
    swirl.k = Math.max(0, swirl.k - 0.03);
    const n = blows.indexOf(i);
    if (n >= 0) {
      const from = at(),
        to = { x: middle().x + rng.range(-0.4, 0.4) * target.radius, y: middle().y + rng.range(-0.3, 0.3) * target.bodyH };
      fists.push({
        at: clock,
        from,
        to,
        size: rng.range(15, 20) * s,
        bend: { x: rng.range(-10, 34) * s * Math.sign(target.x - user.x || 1), y: rng.range(-58, 26) * s },
      });
      b.sfx('lm17_water_fist', 0.7, user.x, rng.range(0.9, 1.15));
    }
    const struck = blows.indexOf(i - FLY);
    if (struck < 0) return;
    b.shakeAdd(0.25);
    if (struck % 6 !== 2) {
      b.sfx('gmxb_splash_hit', 0.4, target.x, rng.range(1, 1.2));
      [target.sx, target.sy] = [0.92, 1.06];
      return;
    }
    cast.part(0.1, {
      fx: 'water',
      sounds: [
        ['rb9_water_hit', 0.8, 1],
        ['tmvepic_sub', 0.55, 1.1],
      ],
      squash: [0.84, 1.12],
    });
  });
  // The storm itself closes into a fist, and comes down.
  const fall = { k: 0, up: 1, a: 1 },
    size = 44 * s + target.bodyH * 0.4;
  cast.add({
    layer: 'top',
    draw(ctx, t) {
      if (fall.k <= 0.02 || fall.a <= 0.02) return;
      const grown = size * (0.4 + 0.6 * fall.k),
        y = pbLmLerp(target.y - size * 0.45, storm.bankPt().y + size * 0.35, fall.up),
        x = target.x + Math.sin(t * 1.8) * 1.4 * fall.up,
        top = storm.bankPt().y - 24 * s;
      kit.glow(ctx, x, y, grown * 1.7, [110, 200, 255], 0.5 * fall.a);
      const points = Array.from({ length: 12 }, (_, j) => ({
        x: x + Math.sin(t * 0.25 + j * 0.7) * 2,
        y: pbLmLerp(top, y - grown * 0.3, j / 11),
      }));
      pbWaterStream(ctx, points, (u) => grown * (0.34 + 0.1 * u), C, fall.a, t);
      pbGxFist(ctx, x, y, grown, Math.PI / 2, C, fall.a);
    },
  });
  kit.settle(user);
  b.sfx('rb9_water_charge', 1, target.x, 0.8);
  yield* cast.wait(26, (i, k) => {
    clock++;
    kit.pose(user, 'Charge', Math.min(5, i >> 2));
    fall.k = 1 - (1 - k) ** 2;
    b.shakeAdd(0.05 * k);
  });
  b.sfx('gmxc_fist_giant', 1, target.x, 1);
  yield* cast.wait(6, (i, k) => (clock++, kit.pose(user, 'Strike', 2 + i), (fall.up = 1 - k * k)));
  b.flash([190, 232, 255], 0.4, 8);
  cast.last(0.7, {
    fx: 'water',
    C,
    sounds: [
      ['rb9_water_crash', 1, 0.8],
      ['gmxc_fist_hit', 1, 0.9],
      ['gmxb_geyser_burst', 0.9, 0.85],
    ],
  });
  b.decals.crater(target.x, target.y + 2, 18 * s);
  pbGxCrown(cast, target.x, target.y, (target.radius + 24 * s) * 1.35, C);
  pbGxSparks(cast, target.x, target.y, 34, C, { speed: 5, up: 4.6, shape: 'streak' });
  yield* cast.wait(32, (i) => {
    clock++;
    fall.a = 1 - pbGxClamp((i - 2) / 10);
  });
}
