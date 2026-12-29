// Engine patch 58-decidueye-moves: Decidueye's other moves are the engine's own playing, acted out in the poses of the Smash sheet
// (pbPkActing, patch 56), some with the sheet's effects added.

/** (What each entry says: patch 56, PB_PK_ACTS.) */
const PB_DC_WRAPS = { 0: ['CloakGuard', 0, 1, 7] }, PB_DC_THROWS_OPEN = { 0: ['CloakOpen', 0, 1, 5] }, PB_DC_CALLS = { 0: ['WingRaise', 0, 6, 6] }; // prettier-ignore
const PB_DC_FLIES_AT = { 0: ['Sprint', 0, 1, 4, true] }, PB_DC_CUTS = { 0: ['WingCross', 2, 5, 3] }, PB_DC_HOVERS = { 0: ['HoverBeat', 1, 7, 3, true] }; // prettier-ignore
const PB_DC_AIMS = { 0: ['CrossFling', 0, 0] }, PB_DC_FLINGS = { 0: ['CrossFling', 1, 1] }, PB_DC_FLAPS = { 0: ['LeafFlap', 0, 4, 4] }; // prettier-ignore
const PB_DC_ROLLS = { 0: ['LoopBack', 5, 7, 3, true] }, PB_DC_DIVES = { 0: ['TalonDive', 1, 1] }, PB_DC_BEATS = { 0: ['WingBeat', 1, 4, 3] }; // prettier-ignore
const PB_DC_KICKS = { 0: ['LeapKick', 3, 3] }, PB_DC_CROUCHES = { 0: ['SlideKick', 0, 1, 7] }, PB_DC_WINDS_UP = { 0: ['WingCall', 0, 2, 5] }; // prettier-ignore
const PB_DC_TWIRLS = { 0: ['QuillTwirl', 3, 7, 2, true] };

const PB_DC_ACTS = {
  // its wings, its talons, its whole body
  Acrobatics: [{ 0: ['SkyLeap', 0, 1, 7] }, PB_DC_ROLLS, null, PB_DC_DIVES, PB_DC_ROLLS, PB_DC_DIVES, PB_DC_ROLLS, PB_DC_DIVES, PB_DC_ROLLS, null],
  'Aerial Ace': [PB_DC_WRAPS, { 0: ['SteelCut', 0, 1, 5] }],
  'Fury Attack': [{ 0: ['QuillTwirl', 0, 7, 2] }, PB_DC_TWIRLS, null, null], // (it strikes two to five times)
  'Knock Off': [PB_DC_WINDS_UP, PB_DC_FLIES_AT, PB_DC_CUTS],
  'Shadow Claw': [PB_DC_WINDS_UP, { 0: ['TalonKick', 1, 3, 3] }, { 0: ['KickFlurry', 0, 1, 4] }, PB_DC_WRAPS],
  'Low Kick': [{ 0: ['SlideKick', 0, 1, 6] }, { 0: ['SlideKick', 2, 2] }],
  'U-turn': [{ 0: ['LoopBack', 0, 1, 5] }, { 0: ['LoopBack', 2, 4, 4] }, { 0: ['LoopBack', 5, 8, 4] }],
  Facade: [PB_DC_FLIES_AT, { 0: ['TalonKick', 2, 3, 3] }, PB_DC_FLIES_AT],
  'Giga Impact': [PB_DC_CALLS, { 0: ['BraveDive', 1, 1] }, PB_DC_WRAPS],
  'Sky Attack': [{ 0: ['WingRaise', 0, 6, 4], 28: ['HoverBeat', 1, 7, 2, true], 76: ['TalonDive', 1, 1] }, PB_DC_CROUCHES],
  'Sucker Punch': [{ 0: ['FadeAway', 0, 3, 2] }, PB_DC_CUTS],
  Tackle: [PB_DC_CROUCHES, PB_DC_KICKS, null, PB_DC_WRAPS],
  'Take Down': [PB_DC_CROUCHES, PB_DC_FLIES_AT, null, PB_DC_KICKS, null, PB_DC_WRAPS],
  Trailblaze: [PB_DC_CROUCHES, PB_DC_FLIES_AT, PB_DC_KICKS, PB_DC_WRAPS],
  'Solar Blade': [PB_DC_CALLS, PB_DC_FLIES_AT, PB_DC_WINDS_UP, { 0: ['WingCross', 3, 5, 4] }, PB_DC_WRAPS],
  // what it throws and shoots
  'Air Cutter': [PB_DC_AIMS, null, PB_DC_FLINGS, PB_DC_WRAPS],
  'Air Slash': [PB_DC_WINDS_UP, PB_DC_CUTS, PB_DC_FLAPS, { 0: ['CrossFling', 0, 1, 5] }, PB_DC_CUTS, PB_DC_FLAPS],
  'Psycho Cut': [{ 0: ['WingCall', 0, 2, 12] }, { 0: ['WingCross', 3, 5, 3] }, null, { 0: ['LeafFlap', 1, 4, 3] }, PB_DC_CUTS, { 0: ['CrossFling', 0, 1, 5] }],
  'Razor Leaf': [{ 0: ['LeafFlap', 0, 0], 18: ['LeafFlap', 1, 4, 3, true] }],
  'Magical Leaf': [PB_DC_TWIRLS, PB_DC_WINDS_UP, PB_DC_FLAPS, { 0: ['WingCall', 0, 2, 3] }, { 0: ['CrossFling', 0, 1, 5] }],
  'Bullet Seed': [{ 0: ['QuillShot', 1, 5, 4, true] }, null, null, null, null],
  'Seed Bomb': [PB_DC_WRAPS, { 0: ['LeafFlap', 0, 0] }, PB_DC_CUTS, PB_DC_FLAPS, { 0: ['CrossFling', 0, 1, 5] }, PB_DC_WRAPS],
  'Energy Ball': [PB_DC_AIMS, PB_DC_FLINGS, PB_DC_WRAPS],
  'Shadow Ball': [PB_DC_AIMS, PB_DC_FLINGS],
  'Smack Down': [{ 0: ['WingCall', 0, 2, 3] }, null, { 0: ['WingCall', 3, 6, 3] }, PB_DC_WRAPS],
  Swift: [PB_DC_WINDS_UP, PB_DC_CUTS],
  Toxic: [PB_DC_AIMS, PB_DC_FLINGS],
  'Hyper Beam': [{ 0: ['WingRaise', 0, 6, 11] }, PB_DC_FLINGS, PB_DC_WRAPS],
  'Solar Beam': [{ 0: ['WingRaise', 0, 6, 10] }, PB_DC_FLINGS],
  // what it calls up
  Hurricane: [PB_DC_HOVERS, PB_DC_FLINGS, PB_DC_HOVERS],
  'Grass Knot': [{ 0: ['WingCall', 0, 2, 4] }, null, { 0: ['WingCall', 3, 6, 6] }, PB_DC_WRAPS],
  'Night Shade': [{ 0: ['CloakGuard', 0, 1, 12], 34: ['CloakOpen', 0, 1, 6] }, PB_DC_WRAPS],
  Hex: [PB_DC_WRAPS, { 0: ['WingRaise', 3, 6, 9] }, PB_DC_THROWS_OPEN, PB_DC_WRAPS],
  Poltergeist: [PB_DC_CALLS, { 0: ['WingCall', 1, 2, 8], 34: ['CrossFling', 0, 1, 5] }, PB_DC_WRAPS],
  'Giga Drain': [{ 0: ['CloakGuard', 0, 1, 8], 24: ['WingRaise', 4, 6, 9, true] }],
  'Rain Dance': [PB_DC_CALLS, PB_DC_HOVERS, null],
  'Sunny Day': [{ 0: ['WingRaise', 0, 6, 6], 48: ['HoverBeat', 1, 7, 4, true] }],
  'Grassy Terrain': [{ 0: ['WingRaise', 0, 4, 5] }, { 0: ['CloakOpen', 1, 1] }],
  Tailwind: [{ 0: ['WingBeat', 0, 0] }, PB_DC_BEATS, PB_DC_BEATS, PB_DC_BEATS, PB_DC_WRAPS],
  Defog: [{ 0: ['WingRaise', 0, 4, 4] }, PB_DC_HOVERS, PB_DC_WRAPS],
  // no blow
  Synthesis: [{ 0: ['HoverBeat', 0, 4, 4] }, PB_DC_CALLS, { 0: ['HoverBeat', 4, 8, 5] }],
  Roost: [{ 0: ['HoverBeat', 4, 8, 3] }, PB_DC_WRAPS, { 0: ['Sleep', 0, 1, 20, true] }, { 0: ['CloakGuard', 1, 1] }, PB_DC_THROWS_OPEN],
  Protect: [{ 0: ['CloakGuard', 0, 1, 4] }],
  'Light Screen': [{ 0: ['CloakOpen', 0, 0], 20: ['CloakOpen', 1, 1] }],
  'Double Team': [{ 0: ['FadeAway', 0, 3, 4, true] }],
  'Swords Dance': [{ 0: ['QuillTwirl', 0, 7, 2] }, PB_DC_TWIRLS, { 0: ['CloakOpen', 0, 0], 24: ['CloakOpen', 1, 1] }],
  'Nasty Plot': [PB_DC_WRAPS, PB_DC_THROWS_OPEN],
  Curse: [PB_DC_WRAPS, PB_DC_THROWS_OPEN, PB_DC_WRAPS],
  Haze: [PB_DC_WRAPS, PB_DC_THROWS_OPEN, PB_DC_WRAPS],
  'Confuse Ray': [{ 0: ['CloakOpen', 0, 0], 14: ['CloakOpen', 1, 1] }],
}; // prettier-ignore

/* ------------------------------------------------------------------------------------------------------- the effects added */

/** `list` of the sheet's pieces played through once, `ticks` each, `behind` fighter `f` or before it, on the ground or `up` that high. */
function pbDcAround(b, f, [effect, part], { k = 1, ticks = 4, behind = false, grow = 0, up = -2 } = {}) {
  const life = PB_DC_FX.ready ? PB_DC_FX[effect][part].length * ticks : 0;
  pbDcVisual(b, {
    layer: 'depth',
    y: () => f.y + (behind ? -1 : 1),
    life,
    draw: (ctx, t, age, fx) => !f.hidden && pbFxPieceAt(ctx, pbFxOnce(fx[effect][part], age / life), { x: f.x, y: f.y - f.z - up }, f.scale * PB_DC_FINE * k * (1 + (grow * age) / life), { alpha: (3 * (life - age)) / life }),
  });
}

/** A pillar of leaf green light standing on the ground at `at` (a fighter, or a place), `tiles` pieces high over its foot. */
function pbDcPillar(b, at, k, { tiles = 3, life = 44 } = {}) {
  pbDcVisual(b, {
    layer: 'depth',
    y: () => at.y - 1,
    owner: 'arena',
    life,
    draw: (ctx, t, age, { pillar }) => {
      const foot = pbFxOnce(pillar.foot, age / life), tile = pbFxOnce(pillar.up, age / life);
      for (let n = tiles; n >= 0; n--) pbFxPieceAt(ctx, n ? tile : foot, { x: at.x, y: at.y + 2 - (n ? foot.h + (n - 1) * tile.h : 0) * k }, k, { alpha: 0.8 * (1 - n / (tiles + 1)) });
    },
  });
}

/** The meadow opens: rings of grass run out over the ground, and a pillar of light stands on it for a while. */
function pbDcMeadow(b, user) {
  const k = user.scale;
  pbDcAround(b, user, ['meadow', 'ring'], { k: 1.3, ticks: 6, grow: 0.9 });
  pbDcLeaves(b, { x: user.x, y: user.y - 4 }, 16, k, { far: 70, life: 46 });
  pbDcPillar(b, user, k);
}

/** Light, leaves rising in it, on both sides of it for `life` ticks. */
function pbDcColumn(b, user, life = 72) {
  pbDcVisual(b, {
    layer: 'depth',
    y: () => user.y - 1,
    life,
    draw: (ctx, t, age, { column }) => pbFxPieceAt(ctx, column.light[0], { x: user.x, y: user.y + 2 }, user.scale * 1.05, { flip: t % 12 < 6, alpha: 0.75 * Math.min(1, age / 10, (life - age) / 14) }),
  });
}

/** A whirl of wind lying over the ground runs from it at the target, and a ring of wind opens where it beat its wings. */
function pbDcGale(b, user, target) {
  const LIFE = 30, k = user.scale, from = { x: user.x, y: user.y }, way = target ? pbLmAngle(user, target) : user.ang;
  pbDcBurst(b, 'ring.wind', { x: user.x, y: user.y - 2 }, { k: k * 1.1, ticks: 4, grow: 0.4 });
  pbDcVisual(b, {
    layer: 'depth',
    y: () => from.y + 1,
    owner: 'arena',
    life: LIFE,
    draw: (ctx, t, age, { gale }) => {
      const r = (12 + 4.2 * age) * k;
      pbFxPieceAt(ctx, pbFxFrame(gale.lying, t, 4), { x: from.x + Math.cos(way) * r, y: from.y + Math.sin(way) * r }, k * PB_DC_FINE * (0.8 + age / LIFE), { flip: Math.cos(way) < 0, alpha: Math.min(0.85, (1.6 * (LIFE - age)) / LIFE) });
    },
  });
}

/** Small vines shoot up round the target's feet and curl over them. */
function pbDcVines(b, user, target) {
  const LIFE = 42, wide = Math.max(8, target.radius);
  for (let n = 0; n < 6; n++) {
    const a = (n / 6) * Math.PI * 2 + 0.4, late = n * 2;
    pbDcVisual(b, {
      layer: 'depth',
      y: () => target.y + Math.sin(a) * wide * 0.5,
      owner: 'arena',
      life: LIFE + late,
      draw: (ctx, t, age, { vine }) => {
        if (age < late || target.hidden) return;
        const at = { x: target.x + Math.cos(a) * wide, y: target.y + Math.sin(a) * wide * 0.5 + 1 };
        pbFxPieceAt(ctx, pbFxOnce(vine.green, (age - late) / LIFE), at, user.scale * 0.85, { flip: Math.cos(a) > 0 });
      },
    });
  }
}

const pbDcRoundOfWind = (b, user) => pbDcBurst(b, 'ring.wind', pbTfMiddle(user), { k: user.scale * 0.9, ticks: 4, grow: 0.5 });
const pbDcNight = (b, user) => pbDcAround(b, user, ['dark', 'ring'], { k: 1.7, ticks: 4, behind: true, grow: 0.7, up: user.bodyH * 0.6 });
const pbDcDust = (b, user) => pbDcBurst(b, 'dust.dash', { x: user.x - Math.cos(user.ang) * 6 * user.scale, y: user.y + 1 }, { k: user.scale, ticks: 3, flip: Math.cos(user.ang) < 0 });

/** The effects added to a move, by the tick of its playing they come at: (b, user, target) => void. */
const PB_DC_ADDS = {
  'Grassy Terrain': { 27: pbDcMeadow },
  Synthesis: { 21: pbDcColumn },
  Tailwind: { 15: pbDcGale, 28: pbDcGale, 41: pbDcGale },
  Defog: { 20: pbDcGale, 34: pbDcGale },
  Hurricane: { 2: (b, user) => pbDcAround(b, user, ['gale', 'rising'], { k: 1.5, ticks: 7 }) },
  'Grass Knot': { 26: pbDcVines },
  'Night Shade': { 36: pbDcNight, 52: pbDcNight, 68: pbDcNight },
  Acrobatics: { 16: pbDcRoundOfWind, 53: pbDcRoundOfWind, 80: pbDcRoundOfWind, 103: pbDcRoundOfWind },
  'Low Kick': { 12: pbDcDust },
  Trailblaze: { 15: pbDcDust },
  'Take Down': { 21: pbDcDust },
};

/** A move acted out as `acts` say, with what `adds` says added, if it has the poses (hasPoses). */
function pbDcActing(acts, adds = {}, hasPoses = pbDcHasPoses) {
  const acted = pbPkActing(acts, hasPoses);
  function* look(b, user, target, move, helpers) {
    const run = acted(b, user, target, move, helpers);
    try {
      for (let i = 1; !run.next().done; i++) {
        adds[i]?.(b, user, target);
        yield;
      }
    } finally {
      run.return();
      user.melee = false; // (the engine's Fire Punch of Druddigon leaves it on)
    }
  }
  look.pbOwnSize = false;
  return look;
}
for (const [name, acts] of Object.entries(PB_DC_ACTS)) PB_DC_LOOKS[name] = pbDcActing(acts, PB_DC_ADDS[name]);
