// Patch 07-legend-moves: the moves of Calyrex's two riders, as in the Crown Tundra of Sword and Shield (the anime has not shown them).
//
//   Glacial Lance (on Glastrier)     a ring of cold light under it, shards whirling up; a lance of ice forms upright at its side in a
//                                    column of light, a gleam runs up it to a star at its tip. The steed turns and kicks it: it flies at the
//                                    target like a comet, snow flying up on both sides, and great crystals of ice shoot up where it strikes
//                                    and burst. Who stands close by is hit too.
//   Astral Barrage (on Spectrier)    a pool of violet mist spreads under it and small ghosts rise out of it; they shoot up and come down
//                                    round the target from all sides, each opening a dark marbled dome, and the last sets all of it ablaze.
//                                    Each foe there is struck four times, the last blow the hardest. They follow the target, slower than
//                                    that can run.
//
// (The engine has an Astral Barrage of its own, a whole scene with a herd of ghostly steeds, for Hoopa's finale; no Pokémon holds it.)

/** How tall a rider is drawn, px: the build it has in the engine is a small one's. */
const pbRiderTall = (f) => Math.max(pbAsDrawn(f).bodyH, f.bodyH) / 0.75;

/* -------------------------------------------------------------------------------------------------------------- Glacial Lance */

const PB_LANCE = {
  ice: { edge: [[66, 124, 212], 1], dark: [[126, 184, 244], 1], mid: [[196, 232, 255], 1], light: [[255, 255, 255], 1] }, // prettier-ignore
  wake: { far: [[40, 150, 255], 0.35], near: [[120, 226, 255], 0.6], core: [[240, 253, 255], 0.9] }, // prettier-ignore
  /** The crystals round the target: clear, their edges bright. */
  crystal: { edge: [[250, 254, 255], 0.95], lit: [[224, 245, 255], 0.78], pane: [[142, 208, 255], 0.5], deep: [[74, 146, 232], 0.58] }, // prettier-ignore
  /** [aside, high, wide, leaning out], shares of the whole; the last four stand before the target. */
  crystals: [[0, 1, 0.36, 0], [-0.5, 0.74, 0.27, -0.14], [0.52, 0.68, 0.28, 0.16], [-0.78, 0.44, 0.22, -0.34], [0.8, 0.5, 0.2, 0.32], [-0.26, 0.34, 0.2, -0.1], [0.34, 0.3, 0.22, 0.12]], // prettier-ignore
  stops: [[0, [255, 255, 255], 1], [0.4, [150, 236, 255], 1], [1, [40, 130, 236], 0]], // prettier-ignore
  snow: [[0, [255, 255, 255], 0.95], [0.6, [222, 240, 255], 0.8], [1, [170, 210, 250], 0]], // prettier-ignore
  chunks: {
    pictures: [
      ['   ww   ', '  wllm  ', ' wlllmm ', 'wllmmmdd', ' mmmddd ', '  mdd   '],
      ['  w ', ' wlm', 'wlmd', 'lmmd', ' md '],
      ['w   w', ' w w ', '  w  ', ' w w ', 'w   w'],
      ['wwll  ', ' wllmm', '  mmdd'],
    ],
    shades: { w: [[255, 255, 255], 1], l: [[208, 240, 255], 0.95], m: [[138, 202, 250], 0.9], d: [[78, 146, 226], 0.9] },
  },
};

/**
 * The lance of ice round (0, 0), its guard: `long` px from end to end, its tip along `turn`, as far out both ways as `grown` (0..1); a
 * gleam crosses it at `gleam` (its share of the length from the guard).
 */
function pbAddIceLance(px, turn, long, grown, gleam) {
  const STEP = 0.7, // px: the widest that leaves no hole in one that leans
    [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  for (let along = -0.42 * long * grown; along <= 0.58 * long * grown; along += STEP) {
    const u = along / long,
      // its blade, its guard that opens like a flower, the spike below
      half = long * (u > 0.12 ? 0.05 * ((0.58 - u) / 0.46) ** 0.7 : u > -0.05 ? pbLmLerp(0.15, 0.05, ((u + 0.05) / 0.17) ** 0.6) : u > -0.17 ? 0.15 : 0.04 * (1 + (u + 0.17) / 0.25)); // prettier-ignore
    for (let across = -half - 1; across <= half + 1; across += STEP) {
      const off = Math.abs(across);
      // (the guard ends in points)
      if (u <= -0.05 && u > -0.17 && off > long * 0.045 && Math.abs(((off / long) * 19) % 2 - 1) < (-0.05 - u) / 0.12) continue; // prettier-ignore
      px.add(
        off > half ? 'edge' : Math.abs(u - gleam) < 0.05 || across < -0.35 * half ? 'light' : across < 0.35 * half ? 'mid' : 'dark',
        Math.round(cos * along - sin * across),
        Math.round(sin * along + cos * across),
      );
    }
  }
}

/** A crystal of ice from (x, y) on the ground, `high` px up and `half` to each side, leaning by `lean` px a px: three faces to a point. */
function pbAddIcePrism(px, x, y, high, half, lean) {
  for (let up = 0; up <= high; up++) {
    const u = up / high,
      w = half * (u < 0.7 ? 0.8 + 0.2 * (u / 0.7) : (1 - u) / 0.3),
      left = Math.round(x + lean * up - w),
      right = Math.round(x + lean * up + w),
      [one, two] = [0.3, 0.72].map((share) => Math.round(pbLmLerp(left, right, share))),
      row = Math.round(y - up);
    px.add('lit', left + 1, row, one - left - 1);
    px.add('pane', one, row, two - one);
    px.add('deep', two, row, right - two);
    for (const at of [left, right, ...(u > 0.7 || up % 3 ? [one] : [])]) px.add('edge', at, row);
  }
}

/** A piece of ice round (x, y), turned by `turn`: `long` px to each end, `half` to each side, its faces as the crystals' it was of. */
function pbAddIceChunk(px, x, y, turn, long, half) {
  const STEP = 0.7, // px: the widest that leaves no hole in one that leans
    [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  for (let along = -long; along <= long; along += STEP) {
    const w = half * Math.min(1, (long - along) / (0.7 * long), (long + along) / (0.4 * long));
    for (let across = -w - 1; across <= w + 1; across += STEP)
      px.add(
        Math.abs(across) > w || Math.abs(along) > long - 1 ? 'edge' : across < -0.35 * half ? 'lit' : across < 0.3 * half ? 'pane' : 'deep',
        Math.round(x + cos * along - sin * across),
        Math.round(y + sin * along + cos * across),
      );
  }
}

/** The crystals, broken: great pieces tumble out on all sides and come down. */
function pbIceFliesApart(b, at, high, half) {
  const LIFE = 30;
  b.visual({
    layer: 'top',
    life: LIFE,
    draw(ctx, t, age) {
      const u = (age + 1) / LIFE,
        px = pbWaterPixels();
      for (let n = 0; n < 13; n++) {
        const [u1, u2, u3] = [1, 2, 3].map((i) => pbLmNoise(n * 7.1 + i * 31)),
          a = n * 2.4,
          far = half * (0.3 + (1.3 + 1.5 * u1) * pbLmEaseOut(u)),
          up = high * (0.35 + 0.5 * u2) + high * (1.5 * u3 * u - (1 + 1.4 * u3) * u * u),
          long = Math.min(26, half * (0.2 + 0.3 * u2 * u3 + 0.1 * u1));
        pbAddIceChunk(px, at.x + Math.cos(a) * far, at.y + Math.sin(a) * far * 0.45 - Math.max(2, up), a + (u1 - 0.5) * 9 * u, long, long * (0.45 + 0.25 * u1)); // prettier-ignore
      }
      px.draw(ctx, PB_LANCE.crystal, Math.min(1, 3 * (1 - u)));
    },
  });
}

/** Crystals shoot up round where the target is struck and close over it, then burst. */
function pbIceCloses(b, target, size, glow) {
  const at = { x: target.x, y: target.y },
    high = Math.max(target.bodyH * 1.55, size * 1.05) + target.z,
    half = Math.max(target.radius * 1.5, size * 0.55),
    [BREAKS, LIFE] = [4, 24]; // (the blow holds the picture still meanwhile: they burst as the target is thrown)
  for (const isFront of [false, true])
    b.visual({
      layer: 'depth',
      owner: 'arena',
      y: () => target.y + (isFront ? 1.6 : -0.6), // (its own y: the blow moves it, and further behind it they are not on its card in the 2.5D view)
      life: BREAKS,
      draw(ctx, t, age) {
        const px = pbWaterPixels();
        PB_LANCE.crystals.forEach(([aside, tall, wide, lean], n) => {
          const grown = pbLmEaseOut(Math.min(1, (age + 2 - n * 0.12) / 3));
          if (n > 2 === isFront && grown > 0) pbAddIcePrism(px, at.x + aside * half, at.y + (isFront ? 3 : 0), high * tall * grown, half * wide, lean);
        }); // prettier-ignore
        px.draw(ctx, PB_LANCE.crystal, 1);
      },
    });
  b.visual({
    layer: 'top',
    life: LIFE,
    draw(ctx, t, age) {
      const y = at.y - high * 0.45;
      if (age < BREAKS) return glow(ctx, at.x, y, half * 2.2, [150, 226, 255], 0.3 + (0.5 * age) / BREAKS);
      const u = (age - BREAKS) / (LIFE - BREAKS),
        scale = Math.max(1, half / 45),
        px = pbWaterPixels();
      pbAddStar(px, 0, 0, (half * 1.5) / scale, 9, pbLmEaseOut(Math.min(1, u * 3 + 0.3)), 5);
      ctx.save();
      ctx.translate(Math.round(at.x), Math.round(y));
      ctx.scale(scale, scale);
      px.draw(ctx, pbStrokeShades([60, 170, 255], [60, 170, 255], [140, 232, 255]), Math.min(1, 1.5 - 2.8 * u));
      ctx.restore();
      glow(ctx, at.x, y, half * 2.6, [170, 232, 255], 0.8 * (1 - u));
    },
    update(age) {
      if (age !== BREAKS) return;
      pbIceFliesApart(b, at, high, half);
      pbStormBursts(b, at, high, half, PB_LANCE.chunks);
      pbLmSparks(b, { x: at.x, y: at.y - high * 0.4 }, PB_LANCE.stops, 22, [2, 7]);
      b.fx.add({ x: at.x, y: at.y, life: 22, size: half * 0.5, size1: half * 2.5, stops: PB_LANCE.stops, shape: 'ring', layer: 'ground', width: 4, add: true, squash: 0.5 }); // prettier-ignore
      b.decals.frost(at.x, at.y, half * 0.8);
      for (let n = 0; n < 3; n++) b.decals.crack(at.x, at.y, half * 0.7, n * 2.1 + b.vrng.range(-0.4, 0.4));
      b.sfx('st27pc_ice_burst', 1, at.x);
      b.sfx('og11_glass_break', 0.8, at.x, 0.9);
      b.flash([200, 238, 255], 0.25, 6);
      b.shakeAdd(0.7);
    },
  });
}

function* pbGlacialLance(b, user, target, move, { glow }) {
  const tall = pbRiderTall(user),
    long = tall * 1.35,
    rng = b.vrng,
    [GATHER, KICKS] = [56, 9]; // (ticks; the kick's are the last of them)
  const lance = { side: 1, grown: 0, tips: 0, kicked: 0 };
  /** Its guard: it floats at the side its user faces, its lower point over the ground. */
  const beside = ({ facing }) => {
    if (Math.abs(Math.cos(facing)) > 0.2) lance.side = Math.sign(Math.cos(facing));
    return { x: user.x + lance.side * (user.radius + tall * 0.34), y: user.y + Math.sin(facing) * 6 - user.z - long * 0.42 - 4 };
  };
  const ground = b.visual({
    layer: 'ground',
    draw(ctx) {
      const k = Math.min(1, lance.grown * 2) * (1 - lance.kicked);
      if (k < 0.03 || user.hidden) return;
      ctx.save();
      for (const [r, rgb, alpha] of [[1, [90, 190, 255], 0.35], [0.84, [190, 236, 255], 0.5], [0.66, [255, 255, 255], 0.5]]) {
        ctx.fillStyle = pbLmRgba(rgb, alpha * k);
        ctx.beginPath();
        ctx.ellipse(user.x, user.y, tall * 0.8 * r * pbLmEaseOut(k), tall * 0.34 * r * pbLmEaseOut(k), 0, 0, Math.PI * 2);
        ctx.fill();
      } // prettier-ignore
      ctx.restore();
    },
  });
  try {
    yield* pbLmChargedOrb(b, user, target, move, glow, {
      from: beside,
      gather: GATHER,
      radius: long * 0.16,
      speed: 10.5,
      goesOn: true,
      stops: PB_LANCE.stops,
      gatherSfx: [['lg13r3c_cold_inhale', 0.8, 0.9], ['dbk_ice_form', 0.7, 0.9]], // prettier-ignore
      fireSfx: [['lm17_kick_hit', 1, 0.9], ['og11_gem_shatter', 0.7, 1.2]], // prettier-ignore
      hold: () => {}, // (it is in its kick already)
      follow: 9,
      hit: { frac: 1, kb: 4.5, hitstop: 12, shake: 1, punch: 0.25, fx: 'ice', burst: false },
      onGather(i) {
        lance.grown = pbLmEaseOut(Math.min(1, Math.max(0, (i - 8) / 26)));
        lance.tips = Math.max(0, (i - (GATHER - KICKS)) / (KICKS - 1));
        // shards whirl up round it
        const a = i * 0.9, far = tall * rng.range(0.55, 0.85); // prettier-ignore
        b.fx.add({ x: user.x + Math.cos(a) * far, y: user.y + Math.sin(a) * far * 0.42, vx: -Math.sin(a) * 1.6, vy: Math.cos(a) * 0.5, vz: rng.range(1.2, 2.6), life: rng.int(14, 24), size: rng.range(1.4, 2.6), stops: i % 3 ? PB_LANCE.stops : PB_LANCE.snow, shape: i % 3 ? 'streak' : 'star', stretch: 2.5, glow: 1 }); // prettier-ignore
        if (i === 40) b.sfx('lc45l_geo_chime', 0.9, user.x, 1.4);
        if (i === GATHER - KICKS) user.play(pbLmPose(user, 'Swing', 'Attack', 'Idle'), { speed: 1.5 });
      },
      drawOrb(ctx, p, r, t, { flying, user: { b: battle } }) {
        const px = pbWaterPixels(),
          way = pbLmAngle(p, pbLmBody(target));
        if (flying) {
          // the comet's tail, and it
          const back = Math.min(long * 1.9, pbLmDistance(p, lance.from) + long * 0.3),
            turn = lance.way;
          for (const [shade, thick, share] of [['far', 0.34, 1], ['near', 0.2, 0.85], ['core', 0.09, 0.7]])
            for (let off = (-thick * long) / 2; off <= (thick * long) / 2; off += 0.7)
              for (let along = 0; along < back * share * (1 - Math.abs((2 * off) / (thick * long))) ** 0.7; along += 0.7)
                px.add(shade, Math.round(-Math.cos(turn) * along - Math.sin(turn) * off), Math.round(-Math.sin(turn) * along + Math.cos(turn) * off)); // prettier-ignore
          const ice = pbWaterPixels();
          pbAddIceLance(ice, turn, long, 1, -1);
          glow(ctx, p.x, p.y, long * 0.8, [120, 220, 255], 0.55);
          ctx.save();
          ctx.translate(Math.round(p.x), Math.round(p.y));
          px.draw(ctx, PB_LANCE.wake, 1);
          ice.draw(ctx, PB_LANCE.ice, 1);
          ctx.restore();
          return;
        }
        // the column of light it forms in
        const up = long * 1.25,
          foot = p.y + long * 0.42 + 4,
          lit = Math.min(1, lance.grown * 1.5) * (1 - lance.tips);
        for (const [half, alpha] of [[0.3, 0.16], [0.2, 0.2], [0.1, 0.26]]) {
          const shine = ctx.createLinearGradient(0, foot, 0, foot - up);
          shine.addColorStop(0, pbLmRgba([90, 226, 250], alpha * lit));
          shine.addColorStop(1, pbLmRgba([60, 190, 255], 0));
          ctx.fillStyle = shine;
          // (round where it stands on the ground)
          const w = Math.round(half * long);
          for (let dx = -w; dx <= w; dx++) {
            const round = w * 0.4 * Math.sqrt(1 - (dx / (w + 0.5)) ** 2);
            ctx.fillRect(Math.round(p.x) + dx, Math.round(foot - up), 1, Math.round(up + round));
          }
        } // prettier-ignore
        const gleam = (battle.tick % 22) / 22 - 0.42,
          turn = -Math.PI / 2 + pbLmWrap(way + Math.PI / 2) * lance.tips ** 2;
        pbAddIceLance(px, turn, long, lance.grown, gleam);
        glow(ctx, p.x, p.y, long * 0.55, [130, 224, 255], 0.4 * lance.grown);
        ctx.save();
        ctx.translate(Math.round(p.x), Math.round(p.y));
        px.draw(ctx, PB_LANCE.ice, pbLmLerp(0.5, 1, lance.grown));
        // a star at its tip once it is whole
        const shines = lance.grown < 1 ? 0 : Math.sin(Math.PI * Math.min(1, Math.max(0, (r / (long * 0.16) - 0.6) / 0.3)));
        if (shines > 0.05) {
          const star = pbWaterPixels();
          for (const [angle, far] of [[0.35, 0.5], [0.35 + Math.PI / 2, 0.5], [1.13, 0.22], [1.13 + Math.PI / 2, 0.22]]) pbAddStroke(star, Math.cos(turn) * long * 0.57, Math.sin(turn) * long * 0.57, angle, long * far * shines, 5 * shines); // prettier-ignore
          star.draw(ctx, pbStrokeShades([90, 220, 255], [90, 220, 255], [190, 246, 255]), 1);
        }
        ctx.restore();
      },
      onFly(p) {
        if (!lance.from) {
          lance.from = { x: p.x, y: p.y };
          pbLanceKicked(b, p, long, glow);
        }
        lance.kicked = Math.min(1, lance.kicked + 0.12);
        lance.way = pbLmAngle(lance.last || lance.from, p);
        lance.last = { x: p.x, y: p.y };
        // snow flies up on both sides of its way
        const [cos, sin] = [Math.cos(lance.way), Math.sin(lance.way)];
        for (let n = 0; n < 8; n++) {
          const side = n % 2 ? 1 : -1, back = long * rng.range(-0.3, 0.3), fast = rng.range(0.5, 2.4); // prettier-ignore
          b.fx.add({ x: p.x - cos * back, y: p.y - sin * back + rng.range(4, 14), vx: -sin * side * fast - cos * rng.range(0, 1.5), vy: cos * side * fast * 0.45, vz: rng.range(0.2, 1.6), grav: 0.07, drag: 0.05, life: rng.int(12, 30), size: rng.range(1, 3.6), size1: 0.6, stops: n % 4 ? PB_LANCE.snow : PB_LANCE.stops, shape: n === 7 ? 'star' : n % 4 ? 'pxball' : 'px', add: false }); // prettier-ignore
        }
      },
      onHit() {
        pbIceCloses(b, target, tall, glow);
        for (const foe of pbLmFoesNear(b, user, target, target, tall))
          if (foe !== target) b.hit(user, foe, move, { frac: 1, kb: 3.5, kbAng: pbLmAngle(target, foe), hitstop: 6, shake: 0.5, fx: 'ice', burst: false }); // prettier-ignore
      },
    });
  } finally {
    ground.dead = true;
  }
}

/** The kick lands on the lance: a flash, splinters of ice, a thin ring that opens. */
function pbLanceKicked(b, { x, y }, long, glow) {
  const LIFE = 16;
  b.visual({
    layer: 'top',
    life: LIFE,
    draw(ctx, t, age) {
      const u = (age + 1) / LIFE,
        px = pbWaterPixels();
      pbAddStar(px, 0, 0, long * 0.6, 9, pbLmEaseOut(Math.min(1, u * 1.6)), 8);
      ctx.save();
      ctx.translate(Math.round(x), Math.round(y));
      px.draw(ctx, pbStrokeShades([60, 170, 255], [60, 170, 255], [170, 240, 255]), Math.min(1, 1.8 * (1 - u)));
      ctx.strokeStyle = pbLmRgba([70, 226, 246], 0.95 * (1 - u));
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, long * pbLmLerp(0.3, 0.85, pbLmEaseOut(u)), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      glow(ctx, x, y, long * 1.1, [170, 236, 255], 0.8 * (1 - u));
    },
  });
  pbLmSparks(b, { x, y }, PB_LANCE.stops, 20, [2, 6]);
  b.shakeAdd(0.4);
}

/* ------------------------------------------------------------------------------------------------------------- Astral Barrage */

const PB_ASTRAL = {
  pool: { deep: [[34, 10, 66], 0.6], mid: [[88, 36, 168], 0.55], pale: [[158, 100, 240], 0.55] }, // prettier-ignore
  ghost: { tail: [[126, 78, 244], 0.8], wisp: [[196, 164, 255], 0.85], dark: [[38, 8, 68], 0.96], mid: [[112, 30, 170], 0.96], rim: [[240, 92, 255], 1] }, // prettier-ignore
  /** In flight: a ring of light, and the stream behind it. */
  flies: { tail: [[132, 60, 255], 0.75], wisp: [[228, 196, 255], 0.95], dark: [[38, 8, 68], 0.96], mid: [[150, 50, 220], 0.96], rim: [[250, 170, 255], 1] }, // prettier-ignore
  dome: { dark: [[20, 6, 42], 0.84], mid: [[74, 26, 150], 0.84], light: [[160, 78, 252], 0.9], rim: [[214, 150, 255], 1] }, // prettier-ignore
  blaze: pbStrokeShades([170, 30, 220], [110, 40, 240], [250, 90, 250]),
  /** Its flames, as PB_FIRE_STYLES. */
  flames: [[[64, 12, 116], 0.5], [[126, 26, 204], 0.92], [[200, 44, 236], 1], [[250, 96, 250], 1], [[255, 172, 255], 1], [[255, 244, 255], 1]], // prettier-ignore
  stops: [[0, [255, 255, 255], 1], [0.35, [244, 130, 255], 1], [0.75, [130, 50, 240], 0.9], [1, [40, 10, 90], 0]], // prettier-ignore
};

/** A small ghost, `r` px its round head, its tail two strands that wave: `path` runs from its head to the end of its tail. */
function pbDrawAstralGhost(ctx, path, r, t, shades, alpha) {
  const px = pbWaterPixels(),
    last = path.length - 1;
  const [{ x, y }, next] = path,
    back = pbLmAngle(path[0], next);
  for (const [shade, thick, side, far] of [['tail', 0.62, 1, 1], ['tail', 0.46, -1, 0.62], ['wisp', 0.26, 1, 0.8]])
    for (let i = Math.round(last * far); i > 0; i--)
      for (let part = 0; part < 1; part += 0.34) {
        const v = (i - part) / (last * far),
          off = side * r * (0.3 + 0.35 * Math.sin(t * 0.4 - v * 5)) * Math.min(1, v * 2);
        pbAddDisc(px, shade, pbLmLerp(path[i].x, path[i - 1].x, part) - Math.sin(back) * off, pbLmLerp(path[i].y, path[i - 1].y, part) + Math.cos(back) * off, r * thick * (1 - v) ** 0.8); // prettier-ignore
      } // prettier-ignore
  for (let dy = -Math.ceil(r); dy <= r; dy++)
    for (let dx = -Math.ceil(r); dx <= r; dx++) {
      const far = Math.hypot(dx, dy) / r;
      if (far > 1) continue;
      const towardsTail = (dx * Math.cos(back) + dy * Math.sin(back)) / r;
      px.add(far > 1 - 1.5 / r && towardsTail < 0.8 ? 'rim' : towardsTail > 0.35 ? 'mid' : 'dark', Math.round(x) + dx, Math.round(y) + dy);
    }
  px.draw(ctx, shades, alpha);
}

/** A dark dome, `r` px to each side, opens where a ghost comes down, marbled with light that streams up over it. */
function pbAstralDome(b, at, r, seed, glow) {
  const LIFE = 22,
    size = Math.max(1, Math.round(r / 40)); // (a giant's in larger pixels)
  b.visual({
    layer: 'depth',
    owner: 'arena',
    y: () => at.y + 1.6,
    life: LIFE,
    draw(ctx, t, age) {
      const px = pbWaterPixels(),
        open = pbLmEaseOut(Math.min(1, (age + 1) / 7)) * (1 + 0.004 * age),
        wide = r * open,
        fades = Math.min(1, (LIFE - age) / 9),
        bright = pbLmLerp(0.62, 0.38, age / LIFE);
      pbAddAuraCells(px, size, wide, wide, (x, y) => {
        // (its foot is round: what shows of a ball that lies on the ground)
        const far = Math.hypot(x, y < 0 ? y : y * 3) / wide;
        if (far > 1) return null;
        if (far > 1 - (1.6 * size) / wide) return 'rim';
        const bulge = Math.sqrt(1 - (x / wide) ** 2) + 0.2,
          across = (x / size / 10) * (1.6 - bulge * 0.5) + seed * 7,
          down = y / size / (5 * bulge) + 60 + seed * 3 + age * 0.14,
          lit = pbFireNoise(across + 0.5 * Math.sin(down * 1.7), down) * 0.72 + pbFireNoise(across * 2.3 + 30, down * 2.1) * 0.28;
        return lit > bright + 0.08 ? 'light' : lit > bright ? 'mid' : 'dark';
      });
      ctx.save();
      ctx.translate(Math.round(at.x), Math.round(at.y));
      px.draw(ctx, PB_ASTRAL.dome, fades);
      ctx.strokeStyle = pbLmRgba([190, 110, 255], 0.8 * fades);
      ctx.lineWidth = 2 * size;
      ctx.beginPath();
      ctx.ellipse(0, 0, wide * (1.08 + 0.25 * (age / LIFE)), wide * (0.4 + 0.1 * (age / LIFE)), 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      glow(ctx, at.x, at.y - wide * 0.4, wide * 1.7, [130, 60, 255], 0.4 * fades);
    },
  });
  pbLmSparks(b, at, PB_ASTRAL.stops, 6, [1.5, 4.5]);
}

/** All of it blazes up: magenta flames, rings of light rising round them. */
function pbAstralBlazes(b, at, half, glow) {
  const [OPENS, BURNS, LIFE] = [7, 16, 38],
    size = Math.max(1, half / 50),
    wide = (half * 0.95) / size;
  /** How hot they are at (dx, dy) from the ground they stand on, `high` px up in the middle. */
  const heatOf = (high, seed) => (dx, dy) => {
    const u = Math.abs(dx) / wide;
    if (u >= 1) return -1;
    const round = Math.sqrt(1 - u * u);
    return dy > 0 ? 0.9 - dy / (wide * 0.34 * round) : 1.1 + (dy * 1.1) / (high * round * (0.55 + 0.75 * pbFireNoise(dx / 9 + seed, seed)));
  };
  b.visual({
    layer: 'top',
    life: LIFE,
    draw(ctx, t, age) {
      const px = pbWaterPixels(),
        u = (age + 1) / LIFE,
        y = at.y - half * 0.45,
        high = wide * 1.7 * pbLmEaseOut(Math.min(1, (age + 2) / OPENS)),
        bursts = (age + 1) / 9;
      ctx.save();
      ctx.translate(Math.round(at.x), Math.round(at.y));
      ctx.scale(size, size);
      pbDrawFire(
        ctx,
        0,
        0,
        heatOf(high, 5 + Math.floor(age / 5) * 3),
        high * 1.25,
        t,
        PB_FIRE_UP,
        3,
        Math.max(0, (age - BURNS) / (LIFE - BURNS)),
        PB_ASTRAL.flames,
      );
      if (bursts < 1) {
        pbAddStar(px, 0, (-half * 0.45) / size, (half * 1.15) / size, 12, pbLmEaseOut(Math.min(1, bursts * 1.4)), 11);
        px.draw(ctx, PB_ASTRAL.blaze, Math.min(1, 2 * (1 - bursts)));
      }
      ctx.restore();
      for (const [late, rgb, thick] of [[0, [236, 190, 255], 2.4], [0.16, [226, 60, 250], 1.6], [0.3, [150, 90, 255], 1.4]]) {
        const v = (u - late) / (1 - late);
        if (v <= 0) continue;
        ctx.strokeStyle = pbLmRgba(rgb, 0.95 * (1 - v));
        ctx.lineWidth = thick * size;
        ctx.beginPath();
        ctx.ellipse(at.x, at.y - half * 1.3 * pbLmEaseOut(v), half * (0.85 + 0.5 * v), half * (0.28 + 0.16 * v), 0, 0, Math.PI * 2);
        ctx.stroke();
      } // prettier-ignore
      glow(ctx, at.x, y, half * 2, [224, 80, 255], 0.75 * (1 - u));
    },
  });
  pbLmSparks(b, { x: at.x, y: at.y - half * 0.4 }, PB_ASTRAL.stops, 26, [2, 7]);
  b.fx.add({ x: at.x, y: at.y, life: 24, size: half * 0.5, size1: half * 2.3, stops: PB_ASTRAL.stops, shape: 'ring', layer: 'ground', width: 4, add: true, squash: 0.45 }); // prettier-ignore
}

function* pbAstralBarrage(b, user, target, move, { glow }) {
  const tall = pbRiderTall(user),
    rng = b.vrng,
    [GHOSTS, GATHER, EVERY, BLAZES] = [8, 46, 3, 12], // (ticks: gathering, between two ghosts, from the last one's dome to the blaze)
    FRACS = { 1: 0.15, 3: 0.2, 5: 0.2 }, // (the ghosts whose domes strike; the blaze has the rest)
    LAST = 0.45,
    r = tall * 0.15;
  const at = { x: target.x, y: target.y },
    half = Math.max(target.radius * 1.9, tall * 0.95);
  const pool = { k: 0, sinks: 0 };
  /** -1: still round its user; else how far it has flown (0..1), from `from`. */
  const ghosts = Array.from({ length: GHOSTS }, (_, n) => ({ n, turn: n * 2.4 + 0.5, flown: -1, rises: 0 }));
  const around = ({ n, turn, rises }, t) => ({
    x: user.x + Math.cos(turn) * tall * 0.95,
    y: user.y + Math.sin(turn) * tall * 0.4 - user.z - tall * (0.2 + 0.45 * pbLmNoise(n * 3.7)) * rises - 3 * Math.sin(t * 0.08 + n * 1.9),
  });
  /** Where it comes down: round the target, the last one on it. */
  const spotOf = ({ n }) => {
    const far = n === GHOSTS - 1 ? 0 : half * 0.62;
    return { x: at.x + Math.cos(n * 2.4 + 2) * far, y: at.y + Math.sin(n * 2.4 + 2) * far * 0.5 };
  };
  /** Up and out to its own side, then down from above. */
  const wayOf = (ghost, u) => {
    const { from, turn } = ghost,
      to = spotOf(ghost),
      v = 1 - u,
      over = { x: from.x + Math.cos(turn) * tall * 1.1, y: from.y - tall * (0.9 + 0.5 * pbLmNoise(ghost.n * 5.3)) },
      above = { x: to.x + Math.cos(turn) * half * 1.3, y: to.y - half * 2 };
    const blend = (axis) => v ** 3 * from[axis] + 3 * v * v * u * over[axis] + 3 * v * u * u * above[axis] + u ** 3 * to[axis];
    return { x: blend('x'), y: blend('y') };
  };
  const drawGhosts = (isFront) => (ctx, t) => {
    if (user.hidden) return;
    for (const ghost of ghosts) {
      if (ghost.flown >= 0 || ghost.rises <= 0.02 || Math.sin(ghost.turn) > 0 !== isFront) continue;
      const head = around(ghost, t),
        path = Array.from({ length: 9 }, (_, i) => ({ x: head.x - Math.cos(ghost.turn) * r * 0.16 * i + Math.sin(t * 0.13 + ghost.n * 2 + i * 0.5) * r * 0.09 * i, y: head.y + r * 0.36 * i * ghost.rises })); // prettier-ignore
      glow(ctx, head.x, head.y, r * 2.6, [200, 70, 255], 0.4 * ghost.rises);
      pbDrawAstralGhost(ctx, path, r * pbLmLerp(0.5, 1, ghost.rises), t, PB_ASTRAL.ghost, Math.min(1, ghost.rises * 1.5));
    }
  };
  const visuals = [
    b.visual({
      layer: 'ground',
      draw(ctx, t) {
        const k = pool.k * (1 - pool.sinks);
        if (k < 0.03 || user.hidden) return;
        const px = pbWaterPixels(),
          wide = tall * 1.25 * pbLmEaseOut(k);
        pbAddAuraCells(px, 1, wide, wide * 0.44, (x, y) => {
          const far = Math.hypot(x, y / 0.44) / wide,
            mist = pbFireNoise(x / 13 + 40 + t * 0.03, y / 4.5 + 80 - t * 0.02) - 0.75 * far ** 2;
          return far > 1 || mist < 0.02 ? null : mist > 0.48 ? 'pale' : mist > 0.3 ? 'mid' : 'deep';
        });
        ctx.save();
        ctx.translate(Math.round(user.x), Math.round(user.y));
        px.draw(ctx, PB_ASTRAL.pool, k);
        ctx.restore();
      },
    }),
    ...[false, true].map((isFront) => b.visual({ layer: 'depth', y: () => user.y + (isFront ? 1.6 : -0.6), draw: drawGhosts(isFront) })),
    b.visual({
      layer: 'top',
      draw(ctx, t) {
        for (const ghost of ghosts) {
          if (ghost.flown < 0 || ghost.flown >= 1) continue;
          const path = Array.from({ length: 12 }, (_, i) => wayOf(ghost, Math.max(0, ghost.flown - i * 0.028)));
          glow(ctx, path[0].x, path[0].y, r * 3.2, [214, 90, 255], 0.55);
          pbDrawAstralGhost(ctx, path, r, t, PB_ASTRAL.flies, 1);
        }
      },
    }),
  ];
  let facing = pbLmAngle(user, target),
    dealt = 0;
  const strikes = (frac, isLast) => {
    for (const foe of pbLmFoesNear(b, user, target, at, half * 0.7))
      dealt += b.hit(user, foe, move, { frac, kb: isLast ? 4 : 0, kbAng: isLast && foe !== target ? pbLmAngle(at, foe) : facing, hitstop: isLast ? 12 : 4, shake: isLast ? 1 : 0.4, punch: isLast ? 0.22 : 0, fx: 'ghost', stream: !isLast, burst: false, impact: isLast }) || 0; // prettier-ignore
  };
  pbThLooksUp(b, user, target, half * 2 + 20);
  try {
    // 1. The pool spreads, and ghosts rise out of it one after another.
    b.sfx('hh39b_dark_rise', 0.9, user.x);
    b.sfx('hh39f_ghost_light', 0.7, user.x, 0.8);
    pbThGathers(user);
    for (let i = 0; i < GATHER; i++) {
      facing = pbLmTurnTo(user, target, facing, 0.2);
      pool.k = Math.min(1, (i + 1) / 18);
      for (const ghost of ghosts) {
        ghost.rises = pbLmEaseOut(Math.min(1, Math.max(0, (i - 6 - ghost.n * 2.5) / 14)));
        ghost.turn += 0.006;
      }
      const a = rng.range(0, Math.PI * 2), far = tall * rng.range(0.2, 1.1); // prettier-ignore
      b.fx.add({ x: user.x + Math.cos(a) * far, y: user.y + Math.sin(a) * far * 0.42, vz: rng.range(0.5, 1.4), life: rng.int(18, 30), size: rng.range(1.2, 2.4), size1: 0.5, stops: PB_ASTRAL.stops, shape: 'px', glow: 1.5 }); // prettier-ignore
      if (i > 20 && i % 3 < 2) pbMtRim(user, [190, 110, 255]);
      b.dimT = 0.3 * Math.min(1, i / 14);
      yield;
    }
    // 2. They shoot up and come down round the target.
    b.threat(user, target, 'proj', null);
    pbThLetsGo(user);
    Object.assign(at, { x: target.x, y: target.y });
    const FLIES = Math.max(16, Math.min(28, Math.round(pbLmDistance(user, at) / 8))),
      last = (GHOSTS - 1) * EVERY + FLIES + BLAZES;
    for (let i = 0; i <= last; i++) {
      if (pbLmCanHit(target)) pbLmStep(b, at, pbLmAngle(at, target), Math.min(1.5, pbLmDistance(at, target)));
      pool.sinks = Math.min(1, i / 26);
      if (i === (GHOSTS - 1) * EVERY + 4) pbTfRest(user);
      for (const ghost of ghosts) {
        const age = i - ghost.n * EVERY;
        if (age < 0 || ghost.flown >= 1) continue;
        if (!age) {
          ghost.from = around(ghost, b.tick);
          b.sfx('og11_dark_whoosh', 0.55, user.x, 1.1 + 0.06 * ghost.n);
        }
        ghost.flown = Math.min(1, (age / FLIES) ** 1.25);
        if (ghost.flown < 1) continue;
        // 3. Each opens a dome.
        pbAstralDome(b, spotOf(ghost), half * (ghost.n === GHOSTS - 1 ? 0.95 : 0.55), ghost.n, glow);
        b.sfx('ghost', 0.6, at.x, 0.8 + 0.05 * ghost.n);
        b.shakeAdd(0.12);
        if (ghost.n in FRACS) strikes(FRACS[ghost.n], false);
      }
      b.dimT = 0.2;
      // 4. All of it blazes up.
      if (i === last) {
        pbAstralBlazes(b, at, half, glow);
        b.sfx('lg13r3f_dark_burst', 1, at.x);
        b.flash([226, 120, 255], 0.25, 7);
        b.shakeAdd(0.7);
        b.decals.scorch(at.x, at.y, half * 0.6);
        strikes(LAST, true);
      }
      yield;
    }
    if (!dealt) b.miss(target, move);
    for (let i = 0; i < 14; i++) yield;
  } finally {
    for (const visual of visuals) visual.dead = true;
    pbThLooksBack(b, user);
    user.freezeFrame = null;
  }
}
