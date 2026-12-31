// Engine patch 60-fennekin-moves: Fennekin's moves drawn with the effects and the poses of XxAlexsmashxX's Smash sheet: the atlas
// public/assets/fx/fennekin-smash.png (tools/sprites/fennekin-smash-fx.js) and the extra poses of patch 25-sheet-art
// (tools/sprites/fennekin-smash.js). What its sheet has in common with Talonflame's (a whirl of fire, a breath) is drawn from that atlas.
//
// Each is a look of its own (PB_FK_LOOKS, patch 54) of a move the engine has, with the move's own name, power, range, cooldown and
// effects; for everybody else the move stays as it was. Ember, Light Screen and Iron Tail, which it learns in the games, are in its pool
// for the sheet's sake (tools/species/add-engine-moves.js).
//
//   fire (fire-looks.js)
//     Fire Blast      a small sun, bands of gold round it, grows before its mouth and flies off as a burning star, the sheet's 大; where
//                     it lands the great 大 of patch 33 stands in a plume of fire.
//     Flame Charge    it catches fire and runs, a comet: what it runs over burns.
//     Fire Spin       it curls up and spins in a whirl of fire, that runs across to the target and closes round it (as Talonflame's).
//     Ember           as in the anime: golden sparks out of its open mouth, in three puffs.
//     Will-O-Wisp     swirling balls of ghost fire, blue and violet, circle it, drift over one by one, and burst on the target.
//   other moves (other-looks.js)
//     Light Screen    braced, its eyes shut, it puts up a pane of light, a gleam running over it.
//     Iron Tail       its tail gleams; it turns on itself and brings the tail round like a steel blade.
//
// Its other moves (PB_FK_ACTS, other-looks.js) are the engine's own playing, acted out in the sheet's poses: Flamethrower, Psychic,
// Psyshock, Solar Beam, Sunny Day, Grass Knot, Agility, Calm Mind.
//
// Between its moves it fights up close in the sheet's poses too (basic-attacks.js).

/** The sheet's effects. */
const PB_FK_FX = pbFxAtlas('fennekin-smash');
const { visual: pbFkVisual, burst: pbFkBurst } = pbFxDrawnWith(PB_FK_FX);

/** Particle colours. */
const PB_FK_STOPS = {
  ghost: [[0, [244, 252, 255], 1], [0.35, [130, 190, 255], 1], [0.75, [92, 60, 208], 0.9], [1, [40, 20, 120], 0]], // Will-O-Wisp's fire
  violet: [[0, [255, 255, 255], 1], [0.4, [230, 160, 244], 1], [1, [150, 70, 190], 0]], // the power of its mind
}; // prettier-ignore
const PB_FK_VIOLET = [206, 121, 220];

/** How large the fire is that leaves it: as large as the engine's own would be from one so small (patch 39), not as its body. */
const pbFkSize = (f) => pbEffectScale(f.spec, {});

/** The end of its tail, held up behind it. */
const pbFkTail = (f) => ({ x: f.x - (Math.cos(f.ang) < 0 ? -1 : 1) * 10 * f.scale, y: f.y - f.z - 17 * f.scale });

/** The sheet's plume of fire and smoke breaking out of the ground at (x, y), `k` battle units a sheet pixel. */
function pbFkPlume(b, x, y, k) {
  const TICKS = 6;
  pbFkVisual(b, {
    layer: 'depth',
    y: () => y - 1,
    owner: 'arena',
    pbFlame: 'fire',
    life: 5 * TICKS,
    draw: (ctx, t, age, { plume }) => pbFxFireAt(ctx, pbFxFrame(plume.fire, age, TICKS), { x, y }, k),
  });
}

/** Fennekin's looks of moves, by the moves' names. */
const PB_FK_LOOKS = {
  'Fire Blast': pbFkFireBlast,
  'Flame Charge': pbFkFlameCharge,
  'Fire Spin': pbFkFireSpin,
  Ember: pbFkEmber,
  'Will-O-Wisp': pbFkWillOWisp,
  'Light Screen': pbFkLightScreen,
  'Iron Tail': pbFkIronTail,
};
PB_OWN_LOOKS['0653'] = PB_FK_LOOKS;
// Pombon's too are the small sun that opens into a star (XxAlexsmashxX's sheet of Gecqua draws it doing so) and the golden sparks, in its poses.
PB_OWN_LOOKS['1029'] = {
  'Fire Blast': (b, user, target, move, helpers) => pbFkFireBlast(b, user, target, move, helpers, PB_POMBON_BLAST),
  Ember: (b, user, target, move, helpers) => pbFkEmber(b, user, target, move, helpers, PB_POMBON_EMBERS),
};
for (const look of [pbFkFireBlast, pbFkEmber, ...Object.values(PB_OWN_LOOKS['1029'])]) look.drawnFlat = true; // (the 2.5D view would show its own fire)
