// Engine patch 60-fennekin-moves: Fennekin's looks of moves that are not fire's, and the moves that stay as the engine plays them, acted
// out in the sheet's poses (what each shows: prelude.js).

/* ---------------------------------------------------------------------------------------------------------- Light Screen */

const PB_FK_GLEAM = [0, 1, 2, 1, 2, 3, 4]; // the pane's frames

/** What of Light Screen is Fennekin's (Braixen's: patch 61): its poses, for tick i of its power rising and of the screen standing; and the
 *  screen at `u` (0..1) of its time. */
const PB_FK_SCREEN = {
  braces: (user, i) => pbLsHold(user, 'Focus', Math.floor(i / 4) % 4),
  holds: (user, i) => pbLsHold(user, 'Focus', Math.floor(i / 5) % 4),
  draw: (ctx, { pane }, at, k, u, flip) => pbFxPieceAt(ctx, pane.light[PB_FK_GLEAM[Math.floor(u * PB_FK_GLEAM.length)]], at, k, { alpha: 0.75, flip }),
};

function* pbFkLightScreen(b, user, target, move, { glow, screen }, look = PB_FK_SCREEN) {
  const e = pbFkSize(user), RISES = 18, STANDS = 42;
  let facing = pbLmAngle(user, target), since = null;
  const place = () => {
    const { x, y } = pbLmBody(user), ahead = user.radius + 20 * e;
    return { x: x + Math.cos(facing) * ahead, y: y + Math.sin(facing) * ahead * 0.6 };
  };
  const visual = pbFkVisual(b, {
    layer: 'top',
    draw: (ctx, t, age, fx) => {
      if (since === null || user.hidden) return;
      const on = b.tick - since, at = place();
      if (on >= STANDS) return;
      glow(ctx, at.x, at.y, 26 * e, PB_FK_VIOLET, 0.35);
      look.draw(ctx, fx, at, e * (0.5 + 0.4 * pbLmEaseOut(Math.min(1, (on + 1) / 8))), on / STANDS, Math.cos(facing) < 0);
    },
  });
  try {
    b.sfx('psy_loop', 0.5, user.x, 1.2);
    for (let i = 0; i < RISES; i++) {
      if (target !== user) facing = pbLmTurnTo(user, target, facing, 0.25);
      look.braces(user, i);
      if (i % 2) pbMtRim(user, PB_FK_VIOLET);
      pbLmInflow(b, place(), PB_FK_STOPS.violet, { near: 10, far: 28 });
      yield;
    }
    since = b.tick;
    b.sfx('m8b_psy_form', 0.7, user.x, 1.2);
    b.sfx('shell_hit', 0.5, user.x, 1.3);
    for (let i = 0; i < STANDS; i++) {
      look.holds(user, i);
      if (i === 8) {
        const { x, y } = pbLmBody(user);
        screen(b, user, 'light');
        b.text(x, y - 40, 'LIGHT SCREEN RAISED SP. DEF!', { kind: 'status', color: '#ecc8f4', life: 70 });
        b.sfx('buff', 0.7, user.x);
      }
      yield;
    }
    pbTfRest(user);
    for (let i = 0; i < 6; i++) yield;
  } finally {
    visual.dead = true;
    user.freezeFrame = null;
  }
}

/* ------------------------------------------------------------------------------------------------------------- Iron Tail */

function* pbFkIronTail(b, user, target, move, helpers) {
  const k = user.scale, { glow, slam } = helpers;
  yield* pbMtCloseIn(b, user, target, move, helpers, {
    gather: 18,
    stand: (i) => {
      if (i === 0) b.sfx('shell_hit', 0.4, user.x, 1.6);
      if (i === 8) b.sfx('twinkle', 0.5, user.x, 0.7);
      pbLsHold(user, 'Focus', Math.floor(i / 4) % 4);
      pbLmInflow(b, pbFkTail(user), PB_MT_STEEL, { near: 8, far: 22 });
    },
    rush: (i) => pbLsHold(user, 'Sprint', Math.floor(i / 2) % 7),
    trail: [215, 225, 245],
    draw: (ctx, t, fx, { power }) => {
      if (user.anim === 'SteelTurn') return;
      const at = pbFkTail(user);
      glow(ctx, at.x, at.y, 14 * k * power, [225, 235, 255], 0.75);
      if (t % 14 < 9) pbDrawGlint(ctx, at.x, at.y, 11 * k * (power - 0.25), PB_STRIKE.steel);
    },
    *strike(land, state) {
      const { facing } = state, side = Math.cos(facing) < 0 ? -1 : 1;
      yield* pbMtPlay(user, 'SteelTurn', {
        1: () => b.sfx('whirl', 0.7, user.x, 1.5),
        // round it goes, and the tail with it
        3: () => {
          const from = pbTfMiddle(user);
          pbSteelSwing(b, from.x, from.y, Math.max(22 * k, pbLmDistance(from, pbLmBody(target))), facing - side * 2.4, side * 2.7, 0.5);
        },
        4: () => {
          const at = pbLmBody(target);
          if (land({ frac: 1, kb: 3.8, hitstop: 12, shake: 0.9, punch: 0.18, fx: 'spark' }) <= 0) return;
          pbSteelStrikes(b, at.x, at.y);
          pbLmSparks(b, at, PB_MT_STEEL, 14);
          slam(b, target.x, target.y, 0.7, { ang: facing, sfx: false });
          b.sfx('shell_hit', 1, target.x, 0.9);
          b.sfx('skull_impact', 0.6, target.x, 1.5);
        },
        6: () => (state.power = 0),
      });
    },
  });
  for (let i = 0; i < 8; i++) yield;
}

/* --------------------------------------------------------------------------------------------- acted out (PB_PK_ACTS, patch 56) */

/** What it does for each pose the engine's playing puts it in, as PB_PK_ACTS. */
const PB_FK_ACTS = {
  Flamethrower: [{ 0: ['FlameBreath', 0, 0] }, null, { 0: ['FlameBreath', 1, 3, 6] }, { 0: ['FlameBreath', 4, 7, 4, true], 88: ['FlameBreath', 0, 0] }],
  Psychic: [{ 0: ['MindLift', 0, 1, 4] }, null, { 0: ['MindLift', 2, 3, 6, true] }, { 0: ['FireCast', 2, 4, 4] }],
  Psyshock: [{ 0: ['MindLift', 0, 3, 6] }, { 0: ['FireCast', 3, 4, 4, true] }, { 0: ['Snap', 1, 2, 4] }],
  'Solar Beam': [{ 0: ['SkyBark', 0, 3, 7] }, { 0: ['FireCast', 2, 4, 2], 6: ['FlameBreath', 4, 7, 4, true], 80: ['FlameBreath', 0, 0] }],
  'Sunny Day': [{ 0: ['SkyBark', 0, 1, 12], 24: ['SkyBark', 2, 3, 8, true] }],
  'Grass Knot': [{ 0: ['LowSpit', 0, 0] }, null, { 0: ['LowSpit', 1, 2, 10, true], 50: ['RiseUp', 0, 4, 6], 80: ['Focus', 0, 3, 5, true] }],
  Agility: [{ 0: ['TurnRound', 0, 6, 2], 14: ['Sprint', 0, 6, 1, true] }],
  'Calm Mind': [{ 0: ['Stretch', 0, 3, 4], 16: ['LieCalm', 0, 1, 24], 76: ['Stretch', 4, 6, 5] }],
}; // prettier-ignore

/** The thick of a Flamethrower where it leaves `mouth(user)`, while it breathes it out in the pose `pose`: for tick `i` of the move. */
const pbFkBreath = (pose, mouth) => (b, user, i) => {
  const FROM = 27, LASTS = 88;
  if (i !== FROM) return;
  pbTfVisual(b, {
    layer: 'top',
    pbFlame: 'fire',
    life: LASTS,
    // (broken off, it is in the pose no longer)
    draw: (ctx, t, age, { breath }) =>
      user.anim === pose && !user.hidden && pbFxFireAt(ctx, pbFxFrame(breath.fire, t, 3), mouth(user), user.scale * 0.8, { ...pbFxToward(user.ang), alpha: Math.min(1, age / 4, (LASTS - age) / 5) }),
  });
};

/** What the sheet adds to a move acted out so, at tick `i` of it. */
const PB_FK_ADDS = {
  Flamethrower: pbFkBreath('FlameBreath', (user) => pbLmMouth(user, user.ang)),
  Psychic: (b, user, i) => i > 6 && i < 110 && pbMtRim(user, PB_FK_VIOLET),
  Psyshock: (b, user, i) => i < 84 && pbMtRim(user, PB_FK_VIOLET),
  'Sunny Day': (b, user, i) => i === 36 && pbFkBurst(b, 'burst.up', user.pt('head'), { k: user.scale * 0.9, ticks: 4 }),
};

/** Gives `looks` the moves acted out as `acts` (PB_PK_ACTS) says, with what `adds` draws besides; `pose`: one it has only once its own have
 *  loaded. */
function pbFkActOut(looks, acts, adds, pose) {
  for (const [name, parts] of Object.entries(acts)) {
    const act = pbPkActing(parts, (f) => !!f.sp?.anims?.[pose]), add = adds[name];
    looks[name] = add
      ? function* (b, user, target, move, helpers) {
          const run = act(b, user, target, move, helpers);
          try {
            for (let i = 0; !run.next().done; i++) {
              add(b, user, i);
              yield;
            }
          } finally {
            run.return(); // (broken off: the move cleans up after itself)
          }
        }
      : act;
    looks[name].pbOwnSize = false;
  }
}
pbFkActOut(PB_FK_LOOKS, PB_FK_ACTS, PB_FK_ADDS, 'FireCast');
