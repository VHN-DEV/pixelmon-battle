// Engine patch 91-typhlosion-moves: Typhlosion's and Hisuian Typhlosion's moves drawn with the effects and the poses of XxAlexsmashxX's
// Smash sheets of the two: the atlas public/assets/fx/typhlosion-smash.png (tools/sprites/typhlosion-smash-fx.js) and the extra poses of
// patch 25-sheet-art (tools/sprites/typhlosion-smash.js).
//
// Most are a look of its own (PB_TY_LOOKS, patch 54) of a move it has, with the move's own name, power, range, cooldown and effects; for
// everybody else the move stays as it was. (Typhlosion's old Eruption struck with half as much again as its stated 150, its rocks on top of
// a whole blow; now with 150, as Hisui's.) Two are new, moves it learns in the games that the engine lacks, for what on the sheet fitted
// none it had (new-moves.js).
//
//   fire (fire-looks.js)
//     Eruption        the fire on its collar shoots up in a column and throws out molten rocks, that come down on the target. Hisui's is
//                     violet, a ghost's.
//     Overheat        fire breaks out of the ground round it, higher and higher; then it lets all of it out in one great blaze.
//     Lava Plume      it turns on the spot, its collar flaring: clouds of burning ash roll out all round it, and lumps of them fly at the target.
//     Blast Burn      it strikes the ground: a fissure of fire runs to the target, and a whirl of fire winds up round it out of a column.
//     Fire Spin       it turns in a whirl of fire, that runs over to the target and winds up round it.
//   new (new-moves.js)
//     Incinerate      it spits three balls of fire, one after another, that burst on the target.
//     Inferno         thick, dark red fire rolls out of its mouth over the ground, piles up over the target, and leaves it burning.
//   up close (rush-looks.js)
//     Flame Wheel     it curls up, and rolls at the target in a wheel of fire, Hisui's violet.
//     Flare Blitz     it leaps at the target in a comet of fire, that blows up on it; it is hurt itself.
//     Flame Charge    fire breaks out of the ground round it, and it runs at the target on all fours, a comet of fire. It is faster for it.
//     Focus Punch     rings of light close in on its fist; then one straight punch, a crescent of light behind it.
//     Dynamic Punch   the same with a fist of fire, that blows up on the target.
//     Fire Punch      quicker, fire shooting up out of the ground on both sides of the target.
//   the night (ghost-looks.js)
//     Infernal Parade ghost fires light up one by one and dance round Hisuian Typhlosion, then file off to the target.
//     Will-O-Wisp     Hisui's: five of those ghost fires drift over one by one, and burst on the target.
//     Shadow Ball     a ball of night at its mouth, that bursts in rings.
//     Shadow Claw     claws of shadow, up and down again through the target.
//
// Its other moves (acted-looks.js) are the engine's own playing, acted out in the sheet's poses, some with its fire added.
//
// Between its moves it fights up close in the sheet's poses too (basic-attacks.js).

/** The sheet's effects. */
const PB_TY_FX = pbFxAtlas('typhlosion-smash');
const { visual: pbTyVisual, burst: pbTyBurst } = pbFxDrawnWith(PB_TY_FX);

const pbTyIsHisui = (f) => f.spec.dex === '0157h';

/** What Eruption and Flame Wheel burn as (as PB_CH_FIRES, patch 63), and the sheet's `column` and `wheel` of it: Hisui's is a ghost's fire. */
const PB_TY_FIRE = { ...PB_CH_FIRES.shiny, column: 'up', wheel: 'round' }, PB_TY_GHOST_FIRE = { ...PB_CH_FIRES.ghost, column: 'violet', wheel: 'violet', stops: PB_GG_STOPS.wisp };

/** Which way it faces on screen: 1 to the right, -1 to the left. */
const pbTySide = (f) => (Math.cos(f.ang) < 0 ? -1 : 1);

/** Where the fire on its neck burns: behind its mouth, in the sheet's poses. */
function pbTyCollar(f) {
  const { x, y } = f.pt('head');
  return { x: x - pbTySide(f) * 13 * f.scale, y: y - 2 * f.scale };
}

/** Frames of the sheet's fire played once on the ground at (x, y), `ticks` each: it burns, soft. */
function pbTyGroundFire(b, name, x, y, k, { ticks = 4, flip = false, flame = 'fire', from = 0 } = {}) {
  const [effect, part] = name.split('.');
  pbTyVisual(b, {
    layer: 'depth',
    y: () => y,
    owner: 'arena',
    pbFlame: flame,
    life: 4 * ticks,
    draw(ctx, t, age, fx) {
      const piece = fx[effect][part][from + Math.floor(age / ticks)];
      if (piece) pbFxFireAt(ctx, piece, { x, y }, k, { flip });
    },
  });
}

/** Fire breaking out of the ground all round it, `power` (0..1) high: the sheet's crown. Drawn behind it. */
function pbTyDrawCrown(ctx, { crown }, f, power, t, size = 1) {
  if (power > 0.05) pbFxFireAt(ctx, crown.up[Math.min(2, Math.floor(power * 3))], { x: f.x, y: f.y + 5 * f.scale }, f.scale * size * (1 + 0.06 * Math.sin(t * 0.9)), { flip: t % 8 < 4 });
}

/** Smoke off its collar, whose fire has gone out. */
const PB_TY_SMOKE = [[0, [120, 112, 110], 0.6], [1, [70, 66, 70], 0]]; // prettier-ignore
const pbTySmoke = (b, f) => b.fx.add({ x: pbTyCollar(f).x + b.vrng.range(-4, 4), y: pbTyCollar(f).y, vx: b.vrng.range(-0.15, 0.15), vy: -0.5, drag: 0.02, life: b.vrng.int(26, 40), size: 1.8, size1: 5.5, stops: PB_TY_SMOKE, shape: 'pxpuff', add: false });

/** It is spent for `ticks`: its collar goes out, smoking, and it gets its breath back. */
function* pbTyIsSpent(b, user, ticks) {
  b.sfx('steam', 0.5, user.x, 0.8);
  for (let i = 0; i < ticks; i++) {
    if (i < 14) pbLsHold(user, 'CollarOut', Math.floor(i / 5));
    else pbLsHold(user, 'Panting', Math.floor(i / 7) % 3);
    if (i > 4 && i % 5 === 0) pbTySmoke(b, user);
    yield;
  }
}

/** Typhlosion's looks of moves, by the moves' names. */
const PB_TY_LOOKS = {
  Eruption: pbTyEruption,
  Overheat: pbTyOverheat,
  'Lava Plume': pbTyLavaPlume,
  'Blast Burn': pbTyBlastBurn,
  'Fire Spin': pbTyFireSpin,
  'Flame Wheel': pbTyFlameWheel,
  'Flare Blitz': pbTyFlareBlitz,
  'Flame Charge': pbTyFlameCharge,
  'Focus Punch': pbTyFocusPunch,
  'Dynamic Punch': pbTyDynamicPunch,
  'Fire Punch': pbTyFirePunch,
  'Shadow Ball': pbTyShadowBall,
  'Shadow Claw': pbTyShadowClaw,
};
/** Hisuian Typhlosion's. */
const PB_TY_HISUI_LOOKS = { ...PB_TY_LOOKS, 'Infernal Parade': pbTyInfernalParade, 'Will-O-Wisp': pbTyWillOWisp };
PB_OWN_LOOKS['0157'] = PB_TY_LOOKS;
PB_OWN_LOOKS['0157h'] = PB_TY_HISUI_LOOKS;
