// Engine patch 63-chandelure-moves: Chandelure's moves that are the engine's own playing, acted out in the poses of its sheet, some with
// the sheet's effects added (what each shows: prelude.js).

/** @type {Record<string, (object | null)[]>} for each move the poses, as pbPkActing (patch 56) takes them */
const PB_CH_ACTS = {
  'Calm Mind': [{ 0: ['RiseUp', 0, 2, 4], 12: ['CalmFloat', 0, 1, 14, true] }],
  'Confuse Ray': [{ 0: ['CalmFloat', 0, 1, 10, true], 30: ['PulseOpen', 0, 5, 5] }],
  Curse: [{ 0: ['PulseOpen', 0, 1, 14] }, { 0: ['PulseOpen', 2, 5, 9] }],
  'Dark Pulse': [{ 0: ['PulseOpen', 0, 1, 17], 36: ['PulseOpen', 2, 5, 4], 55: ['PulseOpen', 2, 5, 4], 74: ['PulseOpen', 2, 5, 4], 91: ['PulseOpen', 2, 5, 5] }],
  'Double Team': [{ 0: ['FadeOut', 0, 2, 4], 12: ['TurnRound', 0, 5, 4, true], 68: ['ComeBack', 0, 2, 4] }],
  'Dream Eater': [{ 0: ['Reach', 0, 2, 7] }, { 0: ['Reach', 3, 5, 6] }],
  'Energy Ball': [{ 0: ['Reach', 0, 2, 8] }, { 0: ['Reach', 3, 5, 7] }],
  Facade: [{ 0: ['RiseUp', 0, 2, 4], 14: ['LowSlide', 0, 2, 4] }, { 0: ['FlameChop', 0, 3, 3] }, { 0: ['FlameChop', 4, 5, 8] }],
  Flamethrower: [{ 0: ['HeadFire', 0, 2, 7] }, { 0: ['HeadFire', 3, 4, 5, true] }, { 0: ['HeadFire', 5, 6, 5] }],
  'Giga Impact': [{ 0: ['RiseUp', 0, 2, 7], 24: ['DrillRush', 1, 9, 2, true] }, { 0: ['DrillRush', 1, 9, 2, true] }, { 0: ['BackToss', 1, 4, 6] }],
  Haze: [{ 0: ['PulseOpen', 0, 1, 9] }, { 0: ['PulseOpen', 2, 5, 6] }],
  Hex: [{ 0: ['CalmFloat', 0, 1, 8, true] }, { 0: ['Reach', 0, 2, 5] }, { 0: ['Reach', 3, 5, 9] }],
  'Night Shade': [{ 0: ['PulseOpen', 0, 1, 12, true], 96: ['PulseOpen', 2, 5, 8] }],
  Overheat: [{ 0: ['RiseUp', 0, 1, 8], 16: ['CrownBurst', 0, 1, 12, true] }, { 0: ['CrownBurst', 0, 1, 5, true] }, { 0: ['CrownBurst', 2, 3, 12, true], 38: ['CrownBurst', 4, 6, 5] }],
  'Pain Split': [{ 0: ['RiseUp', 0, 2, 6] }, { 0: ['TurnRound', 0, 5, 5, true] }],
  Payback: [{ 0: ['RiseUp', 0, 2, 6] }, { 0: ['ThreadSwing', 0, 1, 4] }, { 0: ['ThreadSwing', 2, 4, 4] }],
  Protect: [{ 0: ['RiseUp', 0, 2, 4], 12: ['CalmFloat', 0, 1, 12, true] }],
  Psychic: [{ 0: ['RiseUp', 0, 2, 4], 12: ['CalmFloat', 0, 1, 8, true] }, { 0: ['PulseOpen', 2, 5, 6] }],
  'Shock Wave': [{ 0: ['PulseOpen', 0, 3, 3] }, { 0: ['PulseOpen', 3, 5, 5] }],
  'Solar Beam': [{ 0: ['HeadFire', 0, 2, 4], 12: ['HeadFire', 3, 4, 8, true] }, { 0: ['HeadFire', 3, 4, 5, true] }],
  'Sunny Day': [{ 0: ['SkyBeam', 0, 2, 6], 18: ['SkyBeam', 3, 4, 9, true] }],
  Toxic: [{ 0: ['Reach', 0, 2, 7] }, { 0: ['Reach', 3, 5, 10] }],
  Trailblaze: [{ 0: ['LowSlide', 0, 1, 6] }, { 0: ['LowSlide', 2, 3, 4] }, { 0: ['LowSlide', 4, 6, 4] }],
  'Trick Room': [{ 0: ['TurnRound', 0, 5, 5, true] }, { 0: ['PulseOpen', 2, 5, 5], 20: ['WideSpin', 0, 7, 4, true] }, { 0: ['PulseOpen', 2, 5, 6] }],
  'Will-O-Wisp': [{ 0: ['RiseUp', 0, 2, 5], 15: ['CalmFloat', 0, 1, 10, true] }, { 0: ['PulseOpen', 2, 5, 6], 24: ['CalmFloat', 0, 1, 12, true] }],
}; // prettier-ignore

/** The swirl of two halves turning over a fighter. */
const pbChHalves = (b, f) => pbChBurst(b, 'halves.swirl', pbLmBody(f), { k: pbFkSize(f) * 1.1, ticks: 4 });

/** An effect of the sheet's on Chandelure while it plays a move: draw(ctx, age, fx), for `life` ticks. */
const pbChOn = (b, user, life, layer, draw) =>
  pbChFire(user).visual(b, { layer, y: () => user.y - 1, life, draw: (ctx, t, age, fx) => !user.hidden && draw(ctx, age, fx) });

/** What is added to those: at which tick of the move. */
const PB_CH_ADDS = {
  Curse: { 33: (b, user) => pbChRing(b, user) },
  'Double Team': {
    8: (b, user) => pbChBurst(b, 'gone.ring', pbTfMiddle(user), { k: user.scale * 1.3, ticks: 4 }),
    70: (b, user) => pbChBurst(b, 'here.flash', pbTfMiddle(user), { k: user.scale * 1.3, ticks: 4 }),
  },
  'Night Shade': { 97: (b, user) => pbChRing(b, user), 106: (b, user) => pbChRing(b, user) },
  // the flame of its head bursts, and is out for a while
  Overheat: {
    57(b, user) {
      const { x, y } = pbTfMiddle(user), k = user.scale;
      pbChOn(b, user, 27, 'top', (ctx, age, { crown }) => pbFxPieceAt(ctx, pbFxOnce(crown.fire, age / 27), { x, y: y - 8 * k }, k * 1.5));
      pbChPuffs(b, pbChFire(user), { x, y: y - 14 * k }, -Math.PI / 2, 8, { speed: 1.8, spread: 6 });
    },
  },
  'Pain Split': {
    22(b, user, target) {
      pbChHalves(b, user);
      if (pbLmCanHit(target)) pbChHalves(b, target);
    },
  },
  // the thread it hangs on
  Payback: {
    20: (b, user) =>
      pbChOn(b, user, 60, 'depth', (ctx, age, { thread }) => {
        if (user.anim !== 'ThreadSwing') return;
        const { x, y } = pbTfMiddle(user), k = user.scale, { h } = thread.line[0];
        for (let n = 0; n < 6; n++) pbFxPieceAt(ctx, thread.line[0], { x, y: y - (12 + n * (h - 1)) * k }, k, { alpha: 1 - n / 6 });
      }),
  },
}; // prettier-ignore

for (const [name, acts] of Object.entries(PB_CH_ACTS)) PB_CH_LOOKS[name] = pbDcActing(acts, PB_CH_ADDS[name], pbChHasPoses);

/** A look in which the engine's violet fire, and its glow, sparks and light, are those of the shiny when that one uses it. */
function pbChInItsColour(look) {
  function* coloured(b, user, target, move, helpers) {
    const run = look(b, user, target, move, helpers), { stops, glow } = pbChFire(user);
    /** What a glow is drawn as: an image that lights up what is under it. */
    const lit = (draw) => (ctx, ...rest) => {
      ctx.drawImage = (image, ...at) => {
        const { globalCompositeOperation, globalAlpha } = ctx, [x, y, w, h] = at;
        delete ctx.drawImage;
        if (globalCompositeOperation === 'lighter') helpers.glow(ctx, x + w / 2, y + h / 2, w / 2, glow, globalAlpha);
        else ctx.drawImage(image, ...at);
        ctx.drawImage = own;
      };
      const own = ctx.drawImage;
      try {
        draw(ctx, ...rest);
      } finally {
        delete ctx.drawImage;
      }
    };
    try {
      for (let isDone = false; !isDone; ) {
        if (!user.rkShiny) return yield* run;
        const [visuals, sparks, lights] = [b.visuals, b.fx.list, b.lights].map(({ length }) => length);
        if (pbFlameNow === 'purple') pbFlameNow = 'fiery'; // (patch 34 marks with it what the move adds now)
        isDone = run.next().done;
        for (const visual of b.visuals.slice(visuals)) if (visual.draw && visual.pbFlame === 'fiery') visual.draw = lit(visual.draw);
        for (const spark of b.fx.list.slice(sparks)) if (spark.pbFlame === 'fiery' && spark.shape === 'px') spark.stops = stops;
        for (const light of b.lights.slice(lights)) light.rgb = glow;
        if (!isDone) yield;
      }
    } finally {
      run.return();
    }
  }
  coloured.pbOwnSize = look.pbOwnSize;
  return coloured;
}
for (const name of ['Flamethrower', 'Overheat', 'Will-O-Wisp']) PB_CH_LOOKS[name] = pbChInItsColour(PB_CH_LOOKS[name]);

/** Ghostly light breaks out of the ground under a target, and small souls rise from it. */
function pbChHaunt(b, target) {
  const { x, y } = target, e = pbFkSize(target), LIFE = 34;
  pbChBurst(b, 'bloom.light', { x, y: y + 2 }, { k: e * PB_CH_FINE * 0.85, ticks: 5 });
  pbChVisual(b, {
    layer: 'top',
    owner: 'arena',
    life: LIFE,
    draw(ctx, t, age, { soul }) {
      for (let n = 0; n < 5; n++) {
        const a = (n / 5) * Math.PI * 2 + 0.6, u = (age - n * 2) / (LIFE - 8);
        if (u < 0) continue;
        const at = { x: x + Math.cos(a) * (target.radius + 5) + 3 * Math.sin(t * 0.2 + n), y: y + Math.sin(a) * 6 - 6 - 30 * u };
        pbFxPieceAt(ctx, pbFxFrame(soul.flame, t + n, 4), at, e, { alpha: 3 * (1 - u) });
      }
    },
  });
}

/** Hex haunts its target as it strikes, whenever that is. */
const pbChHexActed = PB_CH_LOOKS.Hex;
function* pbChHex(b, user, target, move, helpers) {
  const run = pbChHexActed(b, user, target, move, helpers);
  let { hp } = target;
  try {
    while (!run.next().done) {
      if (target.hp < hp) pbChHaunt(b, target);
      ({ hp } = target);
      yield;
    }
  } finally {
    run.return();
  }
}
pbChHex.pbOwnSize = false;
PB_CH_LOOKS.Hex = pbChHex;
