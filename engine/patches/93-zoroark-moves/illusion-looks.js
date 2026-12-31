// Engine patch 93-zoroark-moves: Zoroark's illusions (what each shows: prelude.js). It is a pose of its own in each (`RaikouForm`, ...), so
// that it is hit, turned and measured as itself. Each keeps its move's own rules.

/** Whether it is light all over, turning into something else or back. */
const pbZrIsLight = (f) => (f.anim === 'ShapeShift' && f.frameIndex() >= 5) || (f.anim === 'ShapeBack' && f.frameIndex() < 2) || (/Form$/.test(f.anim) && f.frameIndex() < 2);

/** The playing `run` of a move in which it turns into something else: magenta light round it and off it meanwhile, as in the film. */
function* pbZrTurns(b, user, glow, run) {
  let light = 0, wasLight = false; // prettier-ignore
  const visual = pbZrVisual(b, {
    layer: 'depth',
    y: () => user.y - 0.6,
    draw: (ctx) => {
      const { x, y } = pbLmBody(user);
      if (light > 0.02 && !user.hidden) glow(ctx, x, y, user.bodyH * 1.1 * light, PB_ZR_LIGHT, 0.8 * light);
    },
  });
  try {
    while (!run.next().done) {
      const isLight = pbZrIsLight(user);
      light = pbLmLerp(light, isLight ? 1 : 0, 0.3);
      if (isLight) pbMtRim(user, PB_ZR_LIGHT);
      if (isLight && !wasLight) {
        b.sfx('twinkle', 0.6, user.x, 0.8);
        b.sfx('psychic', 0.4, user.x, 1.5);
        pbLmSparks(b, pbLmBody(user), PB_ZR_STOPS.illusion, 14, [0.8, 2.6]);
      }
      wasLight = isLight;
      yield;
    }
  } finally {
    run.return();
    visual.dead = true;
  }
}

/** The look of a move it does as something else: the engine's own playing, acted out. */
function pbZrAs(acts, adds) {
  const acted = pbDcActing(acts, adds, pbBzHasPoses(acts));
  function* look(b, user, target, move, helpers) {
    yield* pbZrTurns(b, user, helpers.glow, acted(b, user, target, move, helpers));
  }
  look.pbOwnSize = false;
  return look;
}

/* --------------------------------------------------------------------------------------------------------- Flamethrower */

/** Entei's fire bursting on the target each time it has taken some of it, but not more often than every 26 ticks. */
function pbZrBlazes(b, user, target) {
  let hp = target.hp, burst = -99;
  const LIFE = 110;
  b.visual({
    layer: 'top',
    life: LIFE,
    draw: () => {
      const took = target.hp < hp;
      hp = target.hp;
      if (!took || target.hidden || b.tick - burst < 26) return;
      burst = b.tick;
      const at = pbLmBody(target), k = pbZrCovers(user, target, 60, 2.2), TICKS = 4;
      pbZrVisual(b, {
        layer: 'top',
        owner: 'arena',
        pbFlame: 'fire',
        life: 7 * TICKS,
        draw: (ctx, t, age, { blaze }) => pbFxFireAt(ctx, pbFxOnce(blaze.burst, age / (7 * TICKS)), at, k),
      });
    },
  });
}

PB_ZR_LOOKS.Flamethrower = pbZrAs(
  [{ 0: ['ShapeShift', 2, 6, 3], 15: ['EnteiForm', 0, 4, 3], 28: ['EnteiForm', 5, 8, 4, true], 100: ['EnteiForm', 1, 1], 103: ['ShapeBack', 0, 2, 3] }],
  { 28: pbZrBlazes },
);

/* ---------------------------------------------------------------------------------------------------------- Thunderbolt */

/** What of Thunderbolt is its own (Pikachu's: patch 56): it gathers and strikes as Raikou. */
const PB_ZR_THUNDER = {
  from: (user) => user.pt('head'),
  gathers: (user, i) => {
    if (i < 15) pbZrHold(user, 'ShapeShift', 2 + Math.floor(i / 3));
    else pbZrHold(user, 'RaikouForm', i < 21 ? Math.floor((i - 15) / 3) : 2 + (Math.floor(i / 5) % 3));
  },
  fires: (user) => pbZrHold(user, 'RaikouForm', 5),
  rests: (user, i) => (i < 4 ? pbZrHold(user, 'RaikouForm', 1) : pbZrHold(user, 'ShapeBack', Math.min(3, Math.floor((i - 4) / 3)))),
};

function* pbZrThunderbolt(b, user, target, move, helpers) {
  // sparks pouring out of its mouth while it strikes
  const visual = pbZrVisual(b, {
    layer: 'top',
    draw: (ctx, t, age, { spark: { flow } }) => {
      if (user.hidden || user.anim !== 'RaikouForm' || user.frameIndex() !== 5) return;
      const at = user.pt('head'), way = pbLmAngle(at, pbLmBody(target));
      helpers.glow(ctx, at.x, at.y, 26 * user.scale, [120, 210, 255], 0.7);
      pbFxPieceAt(ctx, pbFxFrame(flow, t, 3), at, user.scale * 1.1, pbFxToward(way));
    },
  });
  try {
    yield* pbZrTurns(b, user, helpers.glow, pbPkThunderbolt(b, user, target, move, helpers, PB_ZR_THUNDER));
  } finally {
    visual.dead = true;
  }
}

/* ------------------------------------------------------------------------------------------------------------ Rain Dance */

/** Water thrown up on both sides of Suicune's feet. */
function pbZrSplashes(b, user) {
  pbZrBurst(b, 'splash.sides', { x: user.x, y: user.y + 2 }, { k: user.scale * 1.15, ticks: 7, grow: 0.25 });
  pbLsSplash(b, { x: user.x, y: user.y }, user.scale, 14);
  b.sfx('splash', 0.7, user.x, 1.1);
}

PB_ZR_LOOKS['Rain Dance'] = pbZrAs(
  [
    { 0: ['ShapeShift', 2, 6, 3], 15: ['SuicuneForm', 0, 6, 4] },
    { 0: ['SuicuneForm', 7, 8, 8, true] },
    { 0: ['SuicuneForm', 9, 10, 5], 10: ['SuicuneForm', 1, 1], 13: ['ShapeBack', 0, 3, 3] },
  ],
  { 26: pbZrSplashes, 44: pbZrSplashes, 60: pbZrSplashes, 75: pbZrSplashes },
);

/* --------------------------------------------------------------------------------------------------------------- Counter */

/** (Once hit: until then it waits in its guard, patch 124.) */
function* pbZrCounter(b, user, target, move, { plain }) {
  let isDoll = false;
  let was = null;
  yield* pbTfActed(
    user,
    plain,
    ({ i, pose, since }) => {
      user.tilt = 0;
      if (pose === 'Idle') return since || pbTfRest(user);
      // what was struck is a doll; as the smoke clears it is off it, a blur
      if (!!user.megaing !== isDoll) pbZrPuff(b, pbLmBody(user), user);
      isDoll = !!user.megaing;
      if (isDoll) return pbZrHold(user, 'DollForm', 3);
      if (pose === 'Walk') {
        const way = was ? Math.atan2(user.y - was.y, user.x - was.x) : user.ang;
        was = { x: user.x, y: user.y };
        return pbZrBlurs(user, way, i);
      }
      if (pose === 'Attack') return pbZrHold(user, 'SlideKick', since < 16 ? 1 : 2);
      pbZrHold(user, 'GuardArms', i < 5 ? 0 : 1);
    },
    true,
  );
}
pbZrCounter.pbOwnSize = false;
PB_ZR_LOOKS.Counter = pbZrOpenly(pbZrCounter);
PB_ZR_LOOKS.Counter.pbOwnSize = false;

/* ----------------------------------------------------------------------------------------------------------------- Taunt */

/** How it mocks the target (Gengar's: patch 66). */
function* pbZrMocks(b, user, target) {
  if (pbLmCanHit(target)) user.face(pbLmAngle(user, target));
  b.sfx('ghost', 0.4, user.x, 1.5);
  const acts = [['Haughty', 1, 14], ['Haughty', 3, 8], ['Luring', 0, 4], ['Luring', 1, 5], ['Luring', 0, 4], ['Luring', 1, 5], ['ShapeShift', 5, 3], ['ShapeShift', 6, 2], ['DollForm', 0, 2], ['DollForm', 1, 2], ['DollForm', 3, 14], ['ShapeBack', 0, 2], ['ShapeBack', 1, 3], ['ArmsFolded', 0, 4]]; // prettier-ignore
  for (const [pose, frame, ticks] of acts)
    for (let i = 0; i < ticks; i++) {
      pbZrHold(user, pose, frame);
      if (pose === 'DollForm' && ticks > 5) user.sy = 1 + 0.05 * Math.sin(i * 1.4); // (it giggles)
      yield;
    }
  user.sy = 1;
  b.sfx('twinkle', 0.4, user.x, 1.3);
}

function* pbZrTaunt(b, user, target, move, helpers) {
  yield* pbZrTurns(b, user, helpers.glow, pbGgTaunt(b, user, target, move, helpers, pbZrMocks));
}
