// Patch 07-legend-moves: the signature moves of two legends of Sinnoh.
//
//   Magma Storm (Heatran)        as in Diamond and Pearl's 167th episode: its mouth glows, and a whirl of fire bursts out of it, wider the
//                                further it goes, bright bands winding round it. It closes round the target and stands over it, and leaves it
//                                in a ring of fire that burns it on, the engine's own (Fire Spin's).
//   Lunar Blessing (Cresselia)   as in Legends: Arceus: a pillar of pale green light stands round it, streaks of light, cyan and violet,
//                                sweep round it over the ground, and small crescent moons rise. It and its partner get back a quarter of
//                                their HP and are well again; four times a battle (edits.js), as the other healing moves have their limit.

/** Ticks, and px at the size of a usual Pokémon. wide: half as wide as the whirl is at the mouth and at its end; opens: it is out by then, leaves:
 *  its root leaves the mouth, blows: it is gone. */
const PB_MAGMA_STORM = { gathers: 36, opens: 13, leaves: 30, blows: 48, wide: [4, 30], past: 24, stands: 84 };

/** Its colours, red, green, blue and alpha, as hot as PB_FIRE_BANDS has them: yellow where other fires are white. */
const PB_MAGMA_BANDS = [[186, 30, 12, 115], [226, 58, 16, 242], [255, 104, 26, 255], [255, 164, 38, 255], [255, 222, 66, 255], [255, 248, 150, 255]]; // prettier-ignore

/**
 * A whirl of fire from p to q, seen from its side: a funnel, `from` to `to` px wide to each side of its middle, round which bright bands wind, bent
 * as its near side is, with darker fire between them. It keeps its picture, worked out every other tick, as a hand-drawn flame changes, and shown
 * with each call: draw(ctx, p, q, [from, to], t, {starts, ends, alpha, frays, slants}).
 *   starts  0..1: so much of it from p on is gone already; `ends`: as far as it has come
 *   frays   over so many px it comes apart in flames at its end; `slants`: how steeply its bands wind
 */
function pbFireFunnel() {
  const canvas = document.createElement('canvas'),
    shown = { step: -1, left: 0, top: 0, cell: 1 }; // (left, top: from p)
  const workOut = (p, q, [from, to], { starts, ends, frays, slants }) => {
    const { step } = shown,
      long = pbLmDistance(p, q) || 1,
      [ux, uy] = [(q.x - p.x) / long, (q.y - p.y) / long],
      room = Math.max(to * 1.3, frays * 1.8),
      cell = (shown.cell = to > 60 ? 2 : 1), // (round a giant one pixel of it is as big as two)
      left = (shown.left = Math.floor(Math.min(0, q.x - p.x) - room)),
      top = (shown.top = Math.floor(Math.min(0, q.y - p.y) - room)),
      wide = Math.ceil((Math.abs(q.x - p.x) + 2 * room) / cell),
      high = Math.ceil((Math.abs(q.y - p.y) + 2 * room) / cell);
    Object.assign(canvas, { width: wide, height: high });
    const g = canvas.getContext('2d'),
      image = g.createImageData(wide, high);
    for (let i = 0; i < wide * high; i++) {
      const [dx, dy] = [left + (i % wide) * cell, top + Math.floor(i / wide) * cell],
        along = dx * ux + dy * uy,
        aside = dy * ux - dx * uy,
        half = pbLmLerp(from, to, Math.max(0, Math.min(1, along / long)) ** 0.8),
        edge = 1 - (aside / half) ** 2;
      if (edge < -0.5 || along < starts * long - 8 || along > ends * long + frays * 1.8) continue;
      const near = Math.sqrt(Math.max(0, edge)),
        turn = 4.6 * Math.log(half + 6) + 0.6 * near + (slants * aside) / half - step * 0.085,
        bright = 1 - Math.abs(2 * (turn - Math.floor(turn)) - 1),
        licks = pbFireNoise(aside / 6 + 90, (along - step * 2.6) / 10 + 900) * 0.65 + pbFireNoise(aside / 3 + 60, (along - step * 3.4) / 5 + 900) * 0.35, // prettier-ignore
        // (bent at both ends as its bands are)
        root = (along - starts * long - half * 0.9 * (1 - near) * Math.min(1, starts * 6)) / 8,
        end = (ends * long - along - half * 0.8 * (1 - near)) / frays + 0.3,
        heat = Math.min(1, 1.5 * edge + 0.25) * (0.3 + 0.85 * bright) + (licks - 0.5) * (0.9 - 0.5 * near) + Math.min(0, root, end);
      let band = PB_FIRE_BANDS.length - 1;
      while (band >= 0 && heat <= PB_FIRE_BANDS[band][0]) band--;
      if (band >= 0) image.data.set(PB_MAGMA_BANDS[band], i * 4);
    }
    g.putImageData(image, 0, 0);
  };
  return (ctx, p, q, width, t, { starts = 0, ends = 1, alpha = 1, frays = 10, slants = 0.25 } = {}) => {
    if (ends <= starts || alpha <= 0.01) return;
    const step = Math.floor(t / 2) * 2;
    if (step !== shown.step) {
      shown.step = step;
      workOut(p, q, width, { starts, ends, frays, slants });
    }
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = alpha;
    ctx.drawImage(canvas, Math.round(p.x) + shown.left, Math.round(p.y) + shown.top, canvas.width * shown.cell, canvas.height * shown.cell);
    ctx.restore();
  };
}

/** The whirl stands over the target: behind it all of it, before it only so much that it is still seen in the fire. */
function pbMagmaWhirl(b, target, glow) {
  const { stands } = PB_MAGMA_STORM,
    at = { x: target.x, y: target.y, z: 0 },
    drawFunnel = pbFireFunnel(), // (one picture for both)
    shape = (age) => {
      if (!target.fainted && !target.hidden) Object.assign(at, { x: target.x, y: target.y, z: target.z });
      const up = pbLmEaseOut(Math.min(1, (age + 1) / 10)),
        out = Math.max(0, (age - stands + 30) / 30),
        foot = { x: at.x, y: at.y - at.z + 3 };
      return {
        foot,
        top: { x: at.x, y: foot.y - (target.bodyH * 1.6 + 22) * up },
        wide: [target.radius * 0.8 + 4, target.radius * 2 + 12],
        out,
      };
    };
  for (const isFront of [false, true])
    b.visual({
      layer: 'depth',
      owner: 'arena',
      pbFlame: false,
      y: () => at.y + (isFront ? 1.2 : -0.6), // (so near behind it is on its card in the 2.5D view)
      life: stands,
      draw(ctx, t, age) {
        const { foot, top, wide, out } = shape(age);
        if (!isFront) glow(ctx, foot.x, (foot.y + top.y) / 2, (foot.y - top.y) * 0.9, PB_FIRE_GLOW, 0.5 * (1 - out));
        // (it goes out from its foot up)
        drawFunnel(ctx, foot, top, wide, t, { starts: out, alpha: isFront ? 0.42 : 1, frays: 14, slants: 1.1 });
      },
      update(age) {
        if (isFront || age > stands - 20 || age % 2) return;
        const { foot, top, wide } = shape(age),
          u = b.vrng.range(0, 1);
        b.fx.add({
          ...{ x: foot.x + b.vrng.range(-1, 1) * pbLmLerp(...wide, u), y: pbLmLerp(foot.y, top.y, u) },
          ...{ vx: b.vrng.range(-1.2, 1.2), vy: -b.vrng.range(0.8, 2.2), turb: 0.2, life: b.vrng.int(18, 32) },
          ...{ size: b.vrng.range(1.2, 2.6), size1: 0.6, stops: PB_FIRE_EMBERS, shape: 'px' },
        });
      },
    });
}

function* pbMagmaStorm(b, user, target, move, { glow, trap }) {
  const rng = b.vrng,
    { gathers, opens, leaves, blows, wide, past } = PB_MAGMA_STORM,
    drawFunnel = pbFireFunnel(),
    storm = { age: -1, grown: 0, mouth: null, end: null };
  let facing = pbLmAngle(user, target);
  const spot = (raised) => pbLmOrbAtMouth(user, facing, 5 * storm.grown, raised);
  const visual = b.visual({
    layer: 'top',
    pbFlame: false, // drawn as fire already (patch 34 makes fire of the moves' other shapes)
    draw(ctx, t) {
      const { age, grown } = storm;
      if (age < 0) {
        if (user.hidden || grown < 0.05) return;
        const { x, y } = spot(true);
        glow(ctx, x, y, 10 + 26 * grown, PB_FIRE_GLOW, 0.65 * grown);
        pbDrawFire(ctx, x, y, (dx, dy) => pbFireBallHeat(dx, dy, 2 + 7 * grown, PB_FIRE_UP), 30, t, PB_FIRE_UP, 1.5);
        return;
      }
      const { mouth, end } = storm,
        ends = pbLmEaseOut(Math.min(1, (age + 1) / opens)),
        starts = Math.max(0, (age - leaves) / (blows - leaves));
      glow(ctx, pbLmLerp(mouth.x, end.x, ends * 0.7), pbLmLerp(mouth.y, end.y, ends * 0.7), 110, PB_FIRE_GLOW, 0.45 * (1 - starts));
      drawFunnel(ctx, mouth, end, wide, t, { starts, ends, alpha: Math.min(1, (blows - age) / 8) });
    },
  });
  try {
    // 1. Embers stream into its mouth, in which the magma boils up.
    user.play(pbLmPose(user, 'Charge', 'Idle'), { loop: true, speed: 0.7 });
    b.sfx('st27pd2_flame_inhale', 0.9, user.x, 0.8);
    b.sfx('fire_charge', 0.7, user.x, 0.7);
    for (let i = 0; i < gathers; i++) {
      facing = pbLmTurnTo(user, target, facing, 0.2);
      storm.grown = pbLmChargeGrowth(i, gathers);
      pbLmInflow(b, spot(true), PB_FIRE_EMBERS, { near: 18, far: 38 });
      b.dimT = 0.35 * Math.min(1, i / 16);
      yield;
    }
    // 2. The whirl bursts out, at the body of the target.
    b.threat(user, target, 'beam');
    pbLmHoldShot(user);
    b.sfx('dbk_fire_vortex', 1, user.x, 0.8);
    b.sfx('st27pd2_flame_roar', 1, user.x, 0.85);
    b.flash([255, 190, 110], 0.18, 6);
    b.shakeAdd(0.5);
    const far = Math.min(move.range[1], pbLmDistance(user, target)),
      at = pbLmBody(target),
      reach = { x: user.x + Math.cos(facing) * far, y: user.y + Math.sin(facing) * far }; // where it blows, if the target has leapt aside
    storm.mouth = pbLmOrbAtMouth(user, facing, 0, false);
    const aim = { x: reach.x, y: reach.y - (target.y - at.y) },
      long = pbLmDistance(storm.mouth, aim) || 1;
    storm.end = { x: aim.x + ((aim.x - storm.mouth.x) / long) * past, y: aim.y + ((aim.y - storm.mouth.y) / long) * past };
    let struck = false;
    for (let i = 0; i < blows; i++) {
      storm.age = i;
      user.kvx -= Math.cos(facing) * 0.06;
      if (i < leaves) b.shakeAdd(0.05);
      if (i % 2 === 0 && i < blows - 8) {
        const u = rng.range(0.1, 1),
          aside = rng.sign() * pbLmLerp(...wide, u);
        b.fx.add({
          ...{
            x: pbLmLerp(storm.mouth.x, storm.end.x, u) - Math.sin(facing) * aside,
            y: pbLmLerp(storm.mouth.y, storm.end.y, u) + Math.cos(facing) * aside,
          },
          ...{
            vx: Math.cos(facing) * 2 + rng.range(-0.6, 0.6),
            vy: Math.sin(facing) * 2 - rng.range(0.2, 1.4),
            turb: 0.2,
            life: rng.int(16, 30),
          },
          ...{ size: rng.range(1.2, 2.6), size1: 0.6, stops: PB_FIRE_EMBERS, shape: 'px' },
        });
      }
      if (i === opens - 2) {
        // 3. It closes round whoever is still in its way, and stands over them.
        struck = true;
        const aside = Math.abs(Math.sin(pbLmAngle(user, target) - facing)) * pbLmDistance(user, target);
        if (!pbLmCanHit(target) || aside > wide[1] + target.radius || pbLmDistance(user, reach) + 2 * past < pbLmDistance(user, target))
          b.miss(target, move);
        else {
          const before = target.hp;
          pbTfWhirlStrikes(b, user, target, move, trap, facing);
          if (target.hp < before) {
            pbMagmaWhirl(b, target, glow);
            b.sfx('dbk_fire_burst', 0.9, target.x, 0.9);
            b.decals.scorch(target.x, target.y, 26);
          }
        }
      }
      b.dimT = 0.35 * Math.max(0, 1 - i / opens);
      yield;
    }
    storm.age = blows;
    if (!struck) b.miss(target, move);
    pbLmReleaseShot(user);
    for (let i = 0; i < 14; i++) yield;
  } finally {
    visual.dead = true;
    user.freezeFrame = null;
  }
}

/* ------------------------------------------------------------------------------------------------------------------- Lunar Blessing */

const PB_LUNAR = {
  heals: 1 / 4,
  pillar: [84, 236, 220],
  /** The streaks, in turn. */
  streaks: [[[40, 206, 255], [214, 250, 255]], [[206, 70, 255], [250, 214, 255]]], // prettier-ignore
  moon: ['  www ', ' ww   ', 'www   ', 'ww    ', 'www   ', ' ww   ', '  www '],
  motes: [[0, [255, 255, 255], 0], [0.15, [255, 255, 255], 1], [0.6, [150, 244, 226], 0.9], [1, [120, 150, 255], 0]], // prettier-ignore
};

/** The pillar of light round `f`, `k` strong: rays standing in it, fading out towards its top and its sides. */
function pbDrawLunarPillar(ctx, { x, y }, half, high, t, k) {
  if (k <= 0.01) return;
  ctx.save();
  const side = Math.round(half);
  for (let dx = -side; dx <= side; dx++) {
    const u = dx / side,
      ray = 0.55 + 0.9 * (pbFireNoise(dx / 4 + 60, t * 0.02 + 60) - 0.5) + 0.35 * u * u, // (brightest along its sides, as a hollow one)
      foot = Math.round(y + Math.sqrt(1 - u * u) * half * 0.34),
      light = ctx.createLinearGradient(0, foot, 0, foot - high);
    light.addColorStop(0, pbLmRgba(PB_LUNAR.pillar, 0.62 * ray * k));
    light.addColorStop(0.55, pbLmRgba(PB_LUNAR.pillar, 0.34 * ray * k));
    light.addColorStop(1, pbLmRgba(PB_LUNAR.pillar, 0));
    ctx.fillStyle = light;
    ctx.fillRect(Math.round(x) + dx, Math.round(foot - high), 1, Math.round(high));
  }
  ctx.restore();
}

/** Streaks of light sweep round `f`, rising from the ground: the halves behind it or, `isFront`, before it. */
function pbDrawLunarStreaks(ctx, { x, y }, r, high, t, k, isFront) {
  const px = pbWaterPixels(),
    MANY = 9;
  for (let n = 0; n < MANY; n++) {
    const wide = r * (0.72 + 0.45 * pbLmNoise(n * 7.3 + 2)),
      head = n * 2.4 + t * 0.13,
      long = 1.7 + pbLmNoise(n * 3.1),
      steps = Math.ceil(long * wide * 1.3);
    for (let i = 0; i <= steps; i++) {
      const u = i / steps,
        a = head - long * u;
      if (Math.sin(a) > 0 !== isFront) continue;
      const half = (2.9 - (1.6 * n) / MANY) * Math.sin(Math.PI * Math.sqrt(u)) * k,
        at = [Math.round(x + Math.cos(a) * wide), Math.round(y + Math.sin(a) * wide * 0.36 - (n / MANY) ** 1.6 * high * 0.8 - (1 - u) * 7)];
      for (let d = -Math.round(half); d <= half; d++) px.add(`${Math.abs(d) < half - 0.9 ? 'core' : 'edge'}${n % 2}`, at[0], at[1] + d);
    }
  }
  const shades = Object.fromEntries(PB_LUNAR.streaks.flatMap(([edge, core], n) => [[`edge${n}`, [edge, 0.9]], [`core${n}`, [core, 1]]])); // prettier-ignore
  px.draw(ctx, shades, k);
}

/** Whom it blesses: itself and who fights beside it. */
const pbLunarBlessed = (b, user) => b.fighters.filter((f) => f === user || (f.side === user.side && pbLmCanHit(f)));

/** `f` gets back a quarter of its HP and is cured. */
function pbLmBlesses(b, f, cure) {
  pbLmHeal(b, f, Math.min(f.maxHp - f.hp, Math.round(f.maxHp * PB_LUNAR.heals)));
  if (!f.status && !(f.frozen > 0)) return;
  const { confusedT } = f;
  cure(b, f);
  f.confusedT = confusedT; // (that is no status condition)
  pbLmSay(b, f, `${f.name} IS WELL AGAIN!`, '#9af0e0', -10);
}

/** Worth it to the computer: for what it gives back, more if one of them is poisoned, burned or the like. */
const pbLunarBlessingWorth = (user) =>
  pbLunarBlessed(user.b, user).reduce((worth, f) => {
    const lost = 1 - f.hp / f.maxHp;
    return worth + (lost > PB_LUNAR.heals ? 130 * lost : 0) + (f.status ? 60 : 0);
  }, 0);

function* pbLunarBlessing(b, user, target, move, { glow, cure }) {
  const rng = b.vrng,
    light = { k: 0 },
    wide = Math.max(22, user.radius + 14),
    high = Math.max(80, user.bodyH * 2.6),
    foot = () => ({ x: user.x, y: user.y + 2 });
  const halves = [false, true].map((isFront) =>
    b.visual({
      layer: 'depth',
      y: () => user.y + (isFront ? 1.2 : -0.6), // (so near behind it is on its card in the 2.5D view)
      draw(ctx, t) {
        if (user.hidden) return;
        if (!isFront) glow(ctx, user.x, user.y - user.z - user.bodyH * 0.5, high * 0.7, [150, 220, 255], 0.5 * light.k);
        pbDrawLunarPillar(ctx, foot(), wide, high, t, light.k * (isFront ? 0.4 : 1));
        pbDrawLunarStreaks(ctx, foot(), wide * 1.15, high, t, light.k, isFront);
      },
    }),
  );
  /** A small crescent moon rises beside one of them. */
  const moon = (f) => {
    const [x, y] = [f.x + rng.sign() * (f.radius + rng.range(4, 24)), f.y + rng.range(-10, 8)],
      fast = rng.range(0.5, 0.9);
    b.visual({
      layer: 'top',
      life: 44,
      draw(ctx, t, age) {
        const px = pbWaterPixels(),
          [left, top] = [Math.round(x + 2 * Math.sin(age * 0.09)) - 3, Math.round(y - f.z - age * fast) - 3];
        PB_LUNAR.moon.forEach((row, dy) => [...row].forEach((dot, dx) => dot === 'w' && px.add('moon', left + dx, top + dy)));
        const shows = Math.min(1, age / 6, (44 - age) / 12);
        glow(ctx, left + 2, top + 3, 8, [150, 200, 255], 0.3 * shows);
        px.draw(ctx, { moon: [[255, 255, 255], 1] }, shows);
      },
    });
  };
  try {
    // 1. The light of the moon stands round it.
    user.play(pbLmPose(user, 'Charge', 'Idle'), { loop: true, speed: 0.6 });
    b.sfx('lc45l_geo_chime', 0.8, user.x, 1.25);
    b.sfx('twinkle', 0.6, user.x, 0.8);
    for (let i = 0; i < 46; i++) {
      light.k = pbLmEaseOut(Math.min(1, (i + 1) / 24));
      if (i > 8 && i % 6 === 0) moon(user);
      if (i % 2 === 0) pbLmInflow(b, pbLmBody(user), PB_LUNAR.motes, { near: 26, far: 48, life: 16 });
      yield;
    }
    // 2. The blessing comes over it and who fights beside it.
    b.flash([214, 244, 255], 0.2, 8);
    b.sfx('m8b_synth_heal', 0.9, user.x);
    b.fx.add({ x: user.x, y: user.y, life: 26, size: 8, size1: 90, stops: [[0, [214, 250, 255], 1], [0.4, [70, 214, 255], 0.8], [1, [206, 70, 255], 0]], shape: 'ring', layer: 'ground', width: 3, add: true, squash: 0.5 }); // prettier-ignore
    for (const f of pbLunarBlessed(b, user)) {
      pbLmBlesses(b, f, cure);
      for (let n = 0; n < 4; n++) moon(f);
      for (let n = 0; n < 14; n++)
        b.fx.add({
          ...{
            x: f.x + rng.range(-1, 1) * (f.radius + 8),
            y: f.y - f.z - rng.range(0, 1) * f.bodyH,
            vx: rng.range(-0.3, 0.3),
            vy: -rng.range(0.4, 1.2),
          },
          ...{ life: rng.int(24, 42), size: rng.range(1, 2), size1: 0.6, stops: PB_LUNAR.motes, shape: n % 3 ? 'px' : 'star' },
        });
    }
    for (let i = 0; i < 34; i++) {
      light.k = Math.min(1, (34 - i) / 20);
      yield;
    }
    user.play('Idle', { loop: true });
  } finally {
    for (const half of halves) half.dead = true;
  }
}
