// Engine patch 113-snivy-moves: what Snivy does with its vines (what each shows: prelude.js). In the anime they are two plain green vines
// that come out from under the yellow leaves at its shoulders; the sheet draws only their ends.

/**
 * A vine, pixel by pixel: from `from` to `tip`, leaving the one the way `out` points and coming to the other from where `back` points.
 * @returns {{x: number, y: number}[]} its line, a point about every pixel
 */
function pbSvVineLine(from, tip, out, back) {
  const [a, c] = [{ x: from.x + out.x, y: from.y + out.y }, { x: tip.x + back.x, y: tip.y + back.y }];
  const steps = Math.ceil(Math.hypot(a.x - from.x, a.y - from.y) + Math.hypot(c.x - a.x, c.y - a.y) + Math.hypot(tip.x - c.x, tip.y - c.y)) + 1;
  return Array.from({ length: steps + 1 }, (_, i) => {
    const u = i / steps, v = 1 - u, w = [v * v * v, 3 * v * v * u, 3 * v * u * u, u * u * u];
    return { x: w[0] * from.x + w[1] * a.x + w[2] * c.x + w[3] * tip.x, y: w[0] * from.y + w[1] * a.y + w[2] * c.y + w[3] * tip.y };
  });
}
/** Draws such a line as a vine of fighter `f`, as thick as fits its size and thinner at both ends; in finer pixels for a small one. */
function pbSvDrawVine(ctx, line, f) {
  const { edge, dark, light } = pbSvVineColours(f), k = pbSvVineScale(f), wide = Math.max(1.5, 2.2 * k), px = k < 0.8 ? 0.5 : 1, last = line.length - 1; // prettier-ignore
  const snap = (v) => Math.round(v / px) * px;
  for (const [colour, more, up] of [[edge, 2 * px, 0], [dark, 0, 0], [light, -wide * 0.65, -wide * 0.22]]) {
    ctx.fillStyle = pbLmRgba(colour, 1);
    line.forEach(({ x, y }, i) => {
      const size = Math.max(px, snap(wide * Math.min(1, 0.45 + (last - i) / 7, 0.45 + i / 7) + more));
      ctx.fillRect(snap(x - size / 2), snap(y - size / 2 + up), size, size);
    });
  }
}

const pbSvBetween = (a, c, u) => ({ x: pbLmLerp(a.x, c.x, u), y: pbLmLerp(a.y, c.y, u) });
/** A vine curled up over its head, ready to lash: how it leaves its shoulder, where it ends, how it comes there. */
const pbSvCurl = (f, n, on, t) => {
  const k = pbSvVineScale(f) * on, side = pbSvVineSide(f), sway = 1.5 * Math.sin(t * 0.35 + n * 2), way = n ? side : -side; // prettier-ignore
  // Seen from the side both lean the way it looks, from the front and from behind one to each side.
  const u = Math.min(1, Math.abs(Math.cos(f.ang)) * 2), lies = (sideways, front) => pbSvBetween(front, sideways, u); // prettier-ignore
  return {
    out: lies({ x: -side * (9 - 13 * n) * k, y: -(24 - 5 * n) * k }, { x: way * k, y: -25 * k }),
    tip: lies({ x: side * (10 + 9 * n + sway) * k, y: -(17 - 5 * n + sway) * k }, { x: way * (14 + sway) * k, y: -(17 + sway) * k }),
    back: lies({ x: side * (3 + 4 * n) * k, y: -13 * k }, { x: way * 2 * k, y: -13 * k }),
  };
};
/** Where vine `n` leaves its body: PB_SV_VINES. */
const pbSvShoulder = (f, n) => {
  const { toHead = 0, back = 0, up = 0, apart } = pbSvVinesFrom(f), { x, y } = pbSvBetween(f.pt('center'), f.pt('head'), toHead); // prettier-ignore
  const [cos, sin, k] = [Math.cos(f.ang), Math.sin(f.ang), pbSvVineScale(f)], off = pbLmLerp(...apart, Math.abs(sin)) * (n ? 1 : -1) * pbSvVineSide(f); // prettier-ignore
  return { x: x + (off - back * cos) * k, y: y - (up + back * 0.6 * sin) * k };
};

/**
 * Its two vines, drawn while `vines` lives: each {on: how far it has grown, u: how far it has come from over its head to `to`, bow: how
 * low it swings there; up and down the screen it swings out to its own side instead}. What a lash leaves in the air is the way its end has come in the last ticks.
 */
function pbSvVinesOf(b, user, vines) {
  return b.visual({
    layer: 'top',
    pbFlame: false,
    draw: (ctx, t) => {
      if (user.hidden) return;
      vines.forEach((vine, n) => {
        if (vine.on <= 0.05) return (vine.ways = []);
        const from = pbSvShoulder(user, n), curl = pbSvCurl(user, n, vine.on, t), over = { x: from.x + curl.tip.x, y: from.y + curl.tip.y }, { u, to = over, bow = 0 } = vine;
        const upright = Math.sin(user.ang) ** 2, bx = (n ? 0.6 : -0.6) * pbSvVineSide(user) * Math.abs(bow) * upright, by = bow * (1 - 0.8 * upright), swing = Math.sin(Math.PI * Math.min(1, u)); // prettier-ignore
        const tip = pbSvBetween(over, to, u), far = { x: to.x - from.x, y: to.y - from.y };
        Object.assign(tip, { x: tip.x + bx * swing, y: tip.y + by * swing });
        const out = pbSvBetween(curl.out, { x: far.x * 0.35 + bx * 0.5, y: far.y * 0.35 + by * 0.5 }, u), back = pbSvBetween(curl.back, { x: -far.x * 0.3 + bx * 0.35, y: -far.y * 0.3 + by * 0.35 }, u);
        const line = pbSvVineLine(from, tip, out, back);
        if (vine.ways.at(-1)?.t !== t) vine.ways.push({ t, line });
        vine.ways = vine.ways.filter((way) => t - way.t < 4);
        if (vine.isFast) {
          ctx.fillStyle = pbLmRgba(pbSvVineColours(user).light.map((c) => (c + 255) / 2), 0.4);
          ctx.beginPath();
          // (a crescent: it ends in a point where its end was first)
          const at = (part) => vine.ways.map(({ line }, i) => line[Math.floor((line.length - 1) * (1 - (part * i) / Math.max(1, vine.ways.length - 1)))]);
          for (const edge of [at(0), at(0.3).reverse()])
            edge.forEach((p, i) => {
              const q = pbSvBetween(p, edge[i + 1] || p, 0.5);
              ctx.quadraticCurveTo(p.x, p.y, q.x, q.y);
            });
          ctx.fill();
        }
        pbSvDrawVine(ctx, line, user);
      });
    },
  });
}

/* ------------------------------------------------------------------------------------------------------------- Vine Whip */

/** The crack of a lash at `at`: a star of light and leaves. */
function pbSvCracks(b, at, k, isLast) {
  const LIFE = 9;
  b.visual({ layer: 'top', owner: 'arena', life: LIFE, draw: (ctx, t, age) => pbDrawGlint(ctx, at.x, at.y, (isLast ? 15 : 11) * k * (1 - (age / LIFE) ** 2), PB_DC_BLADE) });
  pbSvLeaves(b, at, isLast ? 7 : 4, k, { far: 30, life: 24 });
  pbLmSparks(b, at, PB_DC_STOPS.leaf, isLast ? 10 : 6);
}

/** Holds it in frame `n` of the pose its vines grow and lash in (from 5 on); without the sheet's it stands by as they draw back. */
function pbSvVinePose(f, n) {
  const { throws } = pbSvVinesFrom(f);
  if (n > 7 && !f.sp?.anims?.CrossesArms) pbTfRest(f);
  else if (throws && n > 2) pbLsHold(f, 'Shoot', throws[Math.min(n, 5) - 3]);
  else pbZrHold(f, 'CrossesArms', n);
}

/** Draws the engine's vines `vines` ({side, tip, ctl, a}) as those of these looks, for one that has them (edits.js), leaning as it leans. */
function pbSvDrawsVault(ctx, user, vines) {
  if (!PB_OWN_LOOKS[(user.spec.dex || '').split('-')[0]]?.['Vine Whip']) return false;
  vines.forEach(({ tip, ctl, a }, n) => {
    if (a <= 0.05 || !tip) return;
    const at = pbSvShoulder(user, n), feet = user.y - user.z, cos = Math.cos(user.tilt), sin = Math.sin(user.tilt); // prettier-ignore
    const from = { x: user.x + (at.x - user.x) * cos - (at.y - feet) * sin, y: feet + (at.x - user.x) * sin + (at.y - feet) * cos }, bend = ctl || from;
    pbSvDrawVine(ctx, pbSvVineLine(from, tip, { x: (bend.x - from.x) * 0.67, y: (bend.y - from.y) * 0.67 }, { x: (bend.x - tip.x) * 0.67, y: (bend.y - tip.y) * 0.67 }), user);
  });
  return true;
}

function* pbSvVineWhip(b, user, target, move, { plain, vaults }) {
  // While the foe is in the middle of a shot most vault over it on their vines and strike from above: the engine's playing.
  if (move.runVault && vaults(b, user, target)) return yield* plain();
  const GATHER = 14, OUT = 7, BACK = 5, END = 14, k = pbSvVineScale(user);
  const vines = [0, 1].map(() => ({ on: 0, u: 0, ways: [] })), visual = pbSvVinesOf(b, user, vines);
  let facing = pbLmAngle(user, target), dealt = 0;
  const turns = () => (facing = pbLmTurnTo(user, target, facing, 0.3));
  try {
    // They grow out of its shoulders and curl up over its head,
    b.sfx('ab42ma_vw_out', 0.7, user.x);
    for (let i = 0; i < GATHER; i++) {
      turns();
      pbSvVinePose(user, Math.min(4, Math.floor(i / 3)));
      for (const vine of vines) vine.on = pbLmChargeGrowth(i, GATHER - 2);
      yield;
    }
    // and lash the target, one from above and one from the side.
    b.threat(user, target, 'proj', {});
    for (const [n, vine] of vines.entries()) {
      vine.bow = (n ? 20 : -34) * k;
      vine.isFast = true;
      b.sfx('ab42ma_vw_swish', 0.8, user.x, 1 + 0.1 * n);
      for (let i = 0; i < OUT; i++) {
        turns();
        pbSvVinePose(user, i < 2 ? 5 + n : 7);
        const to = pbLmCanHit(target) ? pbLmBody(target) : vine.to || { x: user.x + Math.cos(facing) * 80, y: user.y - 14 * k + Math.sin(facing) * 80 };
        vine.to = { x: to.x - Math.cos(facing) * target.radius * 0.3, y: to.y + (n ? 3 : -3) * k };
        vine.u = ((i + 1) / OUT) ** 1.7;
        yield;
      }
      if (pbLmCanHit(target)) {
        const got = b.hit(user, target, move, { frac: 0.5, kb: n ? 1.5 : 1, kbAng: facing, hitstop: n ? 7 : 5, shake: n ? 0.45 : 0.3, punch: 0.06, fx: 'leaf', burst: false, impact: !!n, tflash: 0, merge: true }) || 0;
        dealt += got;
        if (got) {
          b.sfx('ab42ma_vw_lash', 0.85, target.x, 1 + 0.08 * n);
          pbSvCracks(b, vine.to, Math.max(pbSvSize(user), target.bodyH / 36), !!n);
        }
      }
      for (let i = 0; i < BACK; i++) {
        vine.u = 1 - ((i + 1) / BACK) ** 1.4;
        vine.isFast = false;
        yield;
      }
    }
    if (!dealt) b.miss(target, move);
    for (let i = 0; i < END; i++) {
      pbSvVinePose(user, i < 5 ? 8 : 9);
      for (const vine of vines) vine.on = 1 - (i + 1) / END;
      yield;
    }
    pbTfRest(user);
  } finally {
    visual.dead = true;
    user.freezeFrame = null;
  }
}

/* ------------------------------------------------------------------------------------------------------------------ Wrap */

/** Of a sheet: the colour most of the back of its Pokémon has. */
const PB_BODY_COLOURS = new WeakMap();
/** The colour most of its back has: that of its species' entry is only its type's. */
function pbBodyColour(f) {
  const { sheet, w, h, rows } = f.anim_('Idle'), known = PB_BODY_COLOURS.get(sheet); // prettier-ignore
  if (known) return known;
  const { data } = pbReadPixels(sheet, 0, Math.min(4, rows - 1) * h, w, h), counts = {}; // prettier-ignore
  for (let i = 0; i < data.length; i += 4) {
    const rgb = data.subarray(i, i + 3);
    if (data[i + 3] > 200 && Math.max(...rgb) > 100) counts[rgb] = (counts[rgb] || 0) + 1; // (not its outline)
  }
  const [most = '192,160,96'] = Object.keys(counts).sort((a, c) => counts[c] - counts[a]);
  const colour = most.split(',').map(Number);
  PB_BODY_COLOURS.set(sheet, colour);
  return colour;
}
/** The shades of a vine of that colour, the outline first. */
function pbBodyShades(f) {
  const dark = pbBodyColour(f);
  return { edge: dark.map((c) => c * 0.4), dark, light: dark.map((c) => 255 - (255 - c) * 0.6) };
}

/** Wrap, for those who coil their own body round the target: Bind's playing (patch 11), in the colour of that body. */
function* pbWrap(b, user, target, move, helpers) {
  if (user.sp?.anims?.CrossesArms) return yield* pbSvWrap(b, user, target, move, helpers);
  yield* pbBind(b, user, target, move, helpers, { colors: pbBodyShades(user) });
}

/** ... for Snivy, whose vines do it from where it stands. */
function* pbSvWrap(b, user, target, move, helpers) {
  const GATHER = 10, OUT = 10, k = user.scale;
  const vines = [0, 1].map((n) => ({ on: 0, u: 0, bow: (n ? 16 : -22) * k, ways: [] })), visual = pbSvVinesOf(b, user, vines);
  let isHolding = false, loose = 0;
  const reaches = function* (aim) {
    b.sfx('ab42ma_vw_out', 0.7, user.x);
    for (let i = 0; i < GATHER; i++) {
      aim.facing = pbLmTurnTo(user, target, aim.facing, 0.3);
      pbZrHold(user, 'CrossesArms', Math.min(4, Math.floor(i / 2)));
      for (const vine of vines) vine.on = pbLmChargeGrowth(i, GATHER);
      yield;
    }
    b.threat(user, target, 'proj', {});
    b.sfx('ab42ma_vw_swish', 0.8, user.x, 0.9);
    for (let i = 0; i < OUT; i++) {
      aim.facing = pbLmTurnTo(user, target, aim.facing, 0.3);
      pbZrHold(user, 'CrossesArms', i < 3 ? 5 : 7);
      for (const vine of vines) Object.assign(vine, { to: pbLmBody(target), u: ((i + 1) / OUT) ** 1.5, isFast: true });
      yield;
    }
    for (const vine of vines) vine.isFast = false;
    return (isHolding = pbLmCanHit(target) && pbLmDistance(user, target) < move.range[1] + 60);
  };
  const run = pbBind(b, user, target, move, helpers, { colors: pbSvVineColours(user), reaches });
  try {
    while (!run.next().done) {
      // (Bind's playing puts it back in Idle once it lets go)
      if (isHolding && user.anim !== 'Idle') {
        const { x, y } = pbLmBody(target);
        vines.forEach((vine, n) => (vine.to = { x: x - Math.cos(user.ang) * target.radius * 0.9, y: y + (n ? 0.16 : -0.14) * target.bodyH }));
        pbZrHold(user, 'CrossesArms', 7);
      } else if (user.anim === 'Idle') {
        loose++;
        for (const vine of vines) Object.assign(vine, { on: Math.max(0, 1 - loose / 7), u: Math.max(0, 1 - loose / 5) });
      }
      yield;
    }
  } finally {
    run.return();
    visual.dead = true;
    user.freezeFrame = null;
  }
}

/* ------------------------------------------------------------------------------------------------------------ Leech Seed */

/**
 * Snivy's seed: `acts`, its poses in the engine's playing; `fx`, the atlas of what draws: the seed at `at` (flies; `t` ticks turned over), it
 * bursting open at the target's feet (opens), and what grips the target, `grown` ticks after that (grips).
 */
const PB_SV_SEEDS = {
  acts: [{ 0: ['CrossesArms', 0, 4, 4], 19: ['HoldsOut', 0, 0], 22: ['HoldsOut', 1, 5, 8], 46: ['CrossesArms', 1, 4, 5, true] }],
  fx: PB_SV_FX,
  flies: (ctx, { seed }, at, k, t) => pbFxPieceAt(ctx, pbFxFrame(seed.turns, t, 2), at, k),
  opens: (ctx, { seed }, at, k, u) => pbFxPieceAt(ctx, pbFxOnce(seed.opens, u), at, k),
  grips: (ctx, { seed: { tangle } }, user, target, grown, alpha) =>
    pbFxPieceAt(ctx, tangle[grown < 7 ? 0 : grown < 10 ? 1 : 2], { x: target.x, y: target.y - target.z + 2 }, pbSvCovers(user, target, 46, 0.45), { alpha }),
}; // prettier-ignore

/** The engine's playing of Leech Seed, its sounds, times and rules; but the seed, what grips the target and what comes back are as `look` has them. */
const pbSvSeeding = ({ acts, fx, flies, opens, grips }) => {
  const acting = pbZrActing(acts, undefined, '');
  function* leech(b, user, target, move, helpers) {
    const FLIES = 20, GRIPS = 32, DRAINS = 46, ENDS = 85, FADES = 10, PULL = 13, k = pbSvSize(user), { visual } = b; // prettier-ignore
    const run = acting(b, user, target, move, helpers);
    let i = -1, from = null, isFirst = true, isSeeded = false;
    const grip = (ctx, grown, alpha = 1) => pbLmCanHit(target) && grips(ctx, fx, user, target, grown, alpha);
    const drawSeed = (ctx, t) => {
      if (!PB_SV_FX.ready || !fx.ready || i < 0) return;
      const { ball } = PB_SV_FX;
      if (i < FLIES) {
        const { x, y } = user.pt('rh');
        if (!user.hidden) flies(ctx, fx, { x: x + pbSvSide(user) * 2 * k, y: y - 1 }, k * 0.8 * Math.min(1, (i + 1) / 10), t / 2);
      } else if (i < GRIPS) {
        const u = (i - FLIES + 1) / (GRIPS - FLIES), to = pbLmBody(target);
        if (from) flies(ctx, fx, { x: pbLmLerp(from.x, to.x, u), y: pbLmLerp(from.y, target.y - target.z, u) - 26 * k * Math.sin(Math.PI * u) }, k * 1.25, t);
      } else {
        // it bursts open at the target's feet, and grows up round it;
        const grown = i - GRIPS, goes = isSeeded ? 0 : Math.max(0, i - ENDS) / FADES;
        if (grown < 4) opens(ctx, fx, { x: target.x, y: target.y - target.z - 4 * k }, k * 1.3, grown / 4);
        else grip(ctx, grown, 1 - goes);
        // what it takes goes back to Snivy, three times.
        if (i < DRAINS || user.hidden || !pbLmCanHit(target)) return;
        const a = pbLmBody(target), c = pbLmBody(user);
        for (let n = 0; n < 9; n++) {
          const u = (i - DRAINS - Math.floor(n / 3) * PULL - (n % 3) * 3) / (PULL + 3);
          if (u <= 0 || u >= 1) continue;
          const side = (n % 3) - 1, at = { x: pbLmLerp(a.x, c.x, u), y: pbLmLerp(a.y, c.y, u) + (side * 9 - 6) * k * Math.sin(Math.PI * u) };
          helpers.glow(ctx, at.x, at.y, 9 * k, [140, 240, 110], 0.4);
          pbFxPieceAt(ctx, ball.grows[side ? 0 : 1], at, k * (side ? 0.8 : 0.6));
        }
      }
    };
    try {
      for (;;) {
        b.visual = (effect) => {
          // the first thing that it shows is the seed and all it does, the lasting one the vines that stay on the target
          const { life } = effect;
          if (isFirst && effect.draw) effect.draw = drawSeed;
          else if (effect.draw && effect.owner === 'arena' && life >= 100) {
            isSeeded = true;
            effect.draw = (ctx, t, age) => fx.ready && i >= ENDS && grip(ctx, age < life - 60 ? 9 : 6, Math.min(1, (life - age) / 30));
          }
          isFirst &&= !effect.draw;
          return visual.call(b, effect);
        };
        let done;
        try {
          ({ done } = run.next());
        } finally {
          b.visual = visual;
        }
        if (done) return;
        if (++i === FLIES) from = user.pt('rh');
        yield;
      }
    } finally {
      run.return();
    }
  }
  leech.pbOwnSize = false; // (the engine's playing)
  return leech;
};
PB_SV_LOOKS['Leech Seed'] = pbSvSeeding(PB_SV_SEEDS);
