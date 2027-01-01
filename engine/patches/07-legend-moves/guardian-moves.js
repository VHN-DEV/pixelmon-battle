// Patch 07-legend-moves: Nature's Madness, the move of the four guardian deities of Alola.
//
// As in the anime (EP1087, Tapu Koko's) and in Sword and Shield: rings of light spread on the ground under the Tapu, blue and orange stars
// rise; a field of pink and violet light opens under the target, pink bolts leap round it, and the power of nature shoots up out of the
// ground in columns of light. It takes half of the HP the target has left, as the engine's Super Fang does, with that move's cooldown.

const PB_MADNESS = {
  /** The light on the ground (pbDrawAuraTerrain): the Tapu's own, whose rim is orange, and the field under the target. */
  rings: [[255, 150, 60], [255, 96, 170], [255, 220, 240]], // prettier-ignore
  field: [[150, 60, 230], [255, 90, 190], [255, 206, 250]], // prettier-ignore
  /** The columns, in turn: their light and their middle. */
  columns: [[[255, 84, 186], [255, 232, 250]], [[170, 92, 255], [238, 226, 255]], [[96, 206, 255], [228, 250, 255]]], // prettier-ignore
  stars: [[[0, [255, 255, 255], 1], [0.4, [110, 196, 255], 1], [1, [60, 110, 255], 0]], [[0, [255, 255, 255], 1], [0.4, [255, 190, 90], 1], [1, [255, 110, 40], 0]]], // prettier-ignore
  bolt: [255, 110, 200],
};

/** Worth it to the computer as Super Fang is: for what there is to take. */
const pbMadnessWorth = (user, target) => (!target ? 0 : target.hp > target.maxHp * 0.6 ? 55 : target.hp > target.maxHp * 0.3 ? 25 : 5);

/** The blow that takes half of the HP left, a good third of that through a Guard (as the engine's Super Fang). `how`: b.hit's options of the move's own. */
function pbTakesHalf(b, user, target, move, how) {
  const half = Math.floor(target.hp / 2) * (b.rk ? (globalThis.rkFixedGuard?.(b, target, user) ?? 1) : 1);
  b.hit(user, target, move, { frac: 1, fixed: Math.max(1, Math.round(half)), sureHit: true, kb: 1.5, hitstop: 12, shake: 0.8, punch: 0.16, launch: 1.6, burst: false, ...how }); // prettier-ignore
}

/** A column of light shoots up out of the ground at `at`, `half` px to each side, `high` up. */
function pbMadnessColumn(b, at, half, high, [light, core], glow) {
  const LIFE = 20;
  b.visual({
    layer: 'depth',
    owner: 'arena',
    y: () => at.y,
    life: LIFE,
    draw(ctx, t, age) {
      const u = (age + 1) / LIFE,
        tall = Math.round(high * pbLmEaseOut(Math.min(1, u * 2.2))),
        wide = half * Math.sin(Math.PI * Math.min(1, 0.2 + u * 0.8)),
        x = Math.round(at.x);
      glow(ctx, x, at.y, half * 3, light, 0.6 * (1 - u));
      for (const [share, rgb, alpha] of [[1, light, 0.45], [0.66, light, 0.9], [0.34, core, 1]]) {
        const w = Math.max(1, Math.round(wide * share)),
          shine = ctx.createLinearGradient(0, at.y, 0, at.y - tall);
        shine.addColorStop(0, pbLmRgba(rgb, alpha));
        shine.addColorStop(0.6, pbLmRgba(rgb, alpha * 0.85));
        shine.addColorStop(1, pbLmRgba(rgb, 0));
        ctx.fillStyle = shine;
        // (round where it comes out of the ground)
        for (let dx = -w; dx <= w; dx++) ctx.fillRect(x + dx, Math.round(at.y - tall), 1, tall + Math.round(w * 0.45 * Math.sqrt(1 - (dx / (w + 0.5)) ** 2)));
      } // prettier-ignore
    },
  });
}

function* pbNaturesMadness(b, user, target, move, { glow }) {
  const GATHER = 40, ERUPTS = 46, HIT = 20, rng = b.vrng; // prettier-ignore
  const wide = Math.max(target.radius * 2.2, user.bodyH, 40), high = Math.max(target.bodyH * 1.5, 56) + target.z; // prettier-ignore
  const at = { x: target.x, y: target.y }, lit = { rings: 0, field: 0, power: 0 }; // prettier-ignore
  /** Light on the ground round `spot`, `r` px wide: a Tapu's terrain (patch 92), of other colours. */
  const ground = (ctx, spot, r, k, colours) =>
    k > 0.02 && pbDrawAuraTerrain(ctx, { b, x: spot.x, y: spot.y, bodyH: r / 1.5, alpha: k }, { power: { k: 1 } }, colours);
  const visuals = [
    b.visual({
      layer: 'ground',
      owner: 'arena',
      draw(ctx) {
        if (!user.hidden) ground(ctx, user, user.bodyH * 1.5 * pbLmLerp(0.3, 1, lit.rings), lit.power, PB_MADNESS.rings);
        ground(ctx, at, wide * pbLmLerp(0.2, 1, lit.field), lit.field, PB_MADNESS.field);
      },
    }),
    b.visual({
      layer: 'top',
      draw(ctx) {
        if (user.hidden) return;
        const { x, y } = pbLmBody(user);
        glow(ctx, x, y, user.bodyH * 1.3, [255, 140, 200], 0.5 * lit.power);
        if (lit.field <= 0.5 || target.hidden) return;
        // pink bolts leap round the target
        for (let n = 0; n < 5; n++) {
          const beat = Math.floor((b.tick + n * 3) / 7) * 5 + n * 31, [u1, u2] = [1, 2].map((i) => pbLmNoise(beat + i * 13)); // prettier-ignore
          if (u1 > 0.6) continue;
          const turn = n * 2.5 + u2, from = { x: at.x + Math.cos(turn) * wide * 0.9, y: at.y + Math.sin(turn) * wide * 0.4 }, up = high * (0.35 + 0.5 * u2); // prettier-ignore
          const points = Array.from({ length: 7 }, (_, i) => ({
            x: from.x + (i % 6 ? (pbLmNoise(beat + i * 7) - 0.5) * up * 0.42 : 0),
            y: from.y - up * (i % 6 ? i / 6 + (pbLmNoise(beat + i * 17) - 0.5) * 0.12 : i / 6),
          }));
          pbTbPixelBolt(ctx, user, points, PB_MADNESS.bolt, lit.field);
        }
      },
    }),
  ];
  const star = (spot, r) => {
    const a = rng.range(0, Math.PI * 2), far = Math.sqrt(rng.range(0, 1)) * r; // prettier-ignore
    b.fx.add({ x: spot.x + Math.cos(a) * far, y: spot.y + Math.sin(a) * far * 0.45, vx: 0, vy: -rng.range(0.4, 1.4), life: rng.int(18, 34), size: rng.range(1.6, 3.4), size1: 0.5, stops: PB_MADNESS.stars[rng.int(0, 1)], shape: 'star', glow: 1.8 }); // prettier-ignore
  };
  let facing = pbLmAngle(user, target);
  pbThLooksUp(b, user, target, high + 30);
  try {
    // 1. It calls on the power of the land: rings of light spread under it, stars rise.
    b.sfx('m8b_psy_form', 0.9, user.x, 0.8);
    b.sfx('twinkle', 0.7, user.x, 0.7);
    pbThGathers(user);
    for (let i = 0; i < GATHER; i++) {
      facing = pbLmTurnTo(user, target, facing, 0.2);
      lit.power = pbLmChargeGrowth(i, GATHER);
      lit.rings = (i % 20) / 20;
      if (i % 20 > 12) lit.power *= 1 - ((i % 20) - 12) / 9;
      if (i % 2 === 0) star(user, user.bodyH * 1.2);
      b.dimT = 0.35 * Math.min(1, i / 20, (GATHER - i) / 10); // (light again as the columns come: it would grey them)
      yield;
    }
    // 2. The field opens under the target, and stays where it is.
    b.threat(user, target, 'proj', null);
    pbThLetsGo(user);
    Object.assign(at, { x: target.x, y: target.y });
    b.sfx('og11_quake_sub', 0.9, at.x);
    b.sfx('m8b_psy_launch', 0.9, at.x, 0.8);
    for (let i = 0; i < ERUPTS; i++) {
      lit.power = Math.max(0, 1 - i / 16);
      lit.field = pbLmEaseOut(Math.min(1, (i + 1) / 12)) * Math.min(1, (ERUPTS - i) / 10);
      if (i % 2 === 0) star(at, wide);
      // 3. Columns of light shoot up out of it, a great one under the target.
      if (i >= 10 && i < ERUPTS - 14 && i % 3 === 1) {
        const a = i * 2.4, far = wide * (0.45 + 0.4 * rng.range(0, 1)); // prettier-ignore
        pbMadnessColumn(b, { x: at.x + Math.cos(a) * far, y: at.y + Math.sin(a) * far * 0.45 }, rng.range(3, 5.5) * Math.max(1, wide / 60), high * rng.range(0.7, 1.1), PB_MADNESS.columns[i % 9 === 1 ? 2 : i % 2], glow); // prettier-ignore
        b.sfx('m8b_psy_burst', 0.35, at.x, 0.9 + i / 90);
      }
      if (i === HIT - 2) {
        pbMadnessColumn(b, { x: at.x, y: at.y - 0.6 }, Math.max(12, target.radius * 1.15), high * 1.35, PB_MADNESS.columns[0], glow);
        b.sfx('m8b_psy_burst', 1, at.x, 0.7);
      }
      if (i === HIT) {
        b.flash([255, 190, 235], 0.22, 6);
        b.shakeAdd(0.7);
        const isIn = pbLmCanHit(target) && pbLmDistance(at, target) < wide + target.radius * 0.5;
        if (!isIn) b.miss(target, move);
        else {
          pbTakesHalf(b, user, target, move, { kbAng: facing, fx: 'psychic' });
          pbLmSparks(b, pbLmBody(target), PB_MADNESS.stars[0], 10);
          pbLmSparks(b, pbLmBody(target), PB_MADNESS.stars[1], 10);
        }
      }
      if (i >= HIT && i % 4 < 2 && pbLmCanHit(target)) pbMtRim(target, [255, 150, 220]);
      yield;
    }
    pbTfRest(user);
    for (let i = 0; i < 8; i++) yield;
  } finally {
    for (const visual of visuals) visual.dead = true;
    pbThLooksBack(b, user);
    user.freezeFrame = null;
  }
}
