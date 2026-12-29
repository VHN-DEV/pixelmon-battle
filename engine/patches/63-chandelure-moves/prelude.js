// Engine patch 63-chandelure-moves: Chandelure's moves drawn with the effects and the poses of XxAlexsmashxX's Smash sheet: the atlas
// public/assets/fx/chandelure-smash.png (tools/sprites/chandelure-smash-fx.js) and the extra poses of patch 25-sheet-art
// (tools/sprites/chandelure-smash.js). Its fire is a ghost's, as in the anime: violet with a pale heart, and it comes out of the flame on
// its head, that it tips forward. The shiny's flames are orange, and so is its fire (PB_CH_FIRES).
//
// None of its moves is new: each is a look of its own (PB_CH_LOOKS, patch 54) of a move it has, with the move's own name, power, range,
// cooldown and effects; for everybody else (Litwick and Lampent too) the move stays as it was.
//
//   fire (fire-looks.js)
//     Fire Blast      a ball grows before the flame it tips forward; thrown, it opens into a star of fire, and the great 大 burns.
//     Fire Spin       upside down it whirls like a rotor; the whirl of fire it fans runs across, and closes round the target.
//     Heat Wave       its body flares up three times, and each time a wall of fire rolls out over the ground, the last the highest.
//     Mystical Fire   it turns round among swirls of rosy fire; they fly off, circle the target, close in and burst.
//     Hyper Beam      it tips over, light packed into a ball before its flame, and rolls like a drill as the beam pours out.
//   flying into the target (rush-looks.js)
//     Flame Charge    arms first it drills through the air, that curls off it, and leaves the ground behind it burning.
//     Flare Blitz     the same as a meteor of ghost fire, that breaks out of the ground where it strikes.
//     Temper Flare    it climbs on its arms and stamps, red-hot, fire shooting up at each; then it throws itself at the target.
//   of the night (ghost-looks.js)
//     Shadow Ball     a ball of the dark packs itself before it, between its arms; it breaks up on the target into shadow.
//     Poltergeist     desks, chairs and plates rise round the target, and are flung into it one after another.
//     Will-O-Wisp     it turns round, and four ghost fires with an eye each light up about it; they drift over and burst on the target.
//     Taunt           it snickers at the target behind its arms, its eyes flashing.
//
// Its other moves (PB_CH_ACTS, acted-looks.js) are the engine's own playing, acted out in the sheet's poses; to some the sheet's effects
// are added: the flame of its head bursting (Overheat), ghostly light and souls out of the target (Hex), rings of its power (Night Shade,
// Curse), the two halves (Pain Split), the thread it hangs on (Payback)...
//
// Between its moves it fights up close in the sheet's poses too (basic-attacks.js).

/** The sheet's effects: cut down as its poses are, so that `scale` of its own draws them as large against it as the sheet does. */
const PB_CH_FX = pbFxAtlas('chandelure-smash');
const { visual: pbChVisual, burst: pbChBurst } = pbFxDrawnWith(PB_CH_FX);
/** The same, its fire orange. */
const PB_CH_SHINY_FX = pbFxAtlas('chandelure-smash-shiny');
/** The size of a pixel of the pieces that are not cut down (those drawn larger than on the sheet: plume, whirl, wave, bloom, room). */
const PB_CH_FINE = 0.6;

/** Particle colours. */
const PB_CH_STOPS = {
  ghost: [[0, [252, 245, 255], 1], [0.35, [190, 126, 255], 1], [0.75, [106, 40, 196], 0.95], [1, [44, 14, 96], 0]],
  night: [[0, [206, 160, 250], 1], [0.35, [112, 52, 190], 1], [0.75, [34, 16, 62], 0.95], [1, [14, 6, 28], 0]],
  rose: [[0, [255, 244, 252], 1], [0.4, [255, 142, 210], 1], [0.8, [186, 36, 140], 0.9], [1, [84, 12, 74], 0]],
}; // prettier-ignore
const PB_CH_ROSE = [250, 120, 206];
/** What the engine draws as orange fire, burning as its own does; and what it draws as violet, burning as the shiny's. */
PB_FLAME_COLORS.ghostly = { hues: PB_FLAME_COLORS.fire.hues, bands: PB_FLAME_COLORS.purple.bands };
PB_FLAME_COLORS.fiery = { hues: PB_FLAME_COLORS.purple.hues, bands: PB_FLAME_COLORS.fire.bands };

/**
 * Its fire, a ghost's or the shiny's: what draws with the sheet's effects in its colours (fx, visual, burst), which of patch 34's flames it
 * burns as (flame) and what feeds those (fuel), its particles (stops), its glow, the flash (light) and the ring (ring) where it strikes, the
 * word that tells of it (word), its bands as pbDrawFire paints them (styles, patch 33), and what its beam is lit with.
 */
const PB_CH_FIRES = {
  ghost: {
    fx: PB_CH_FX, ...pbFxDrawnWith(PB_CH_FX), flame: 'purple', fuel: ['rgb(150,74,246)', 'rgb(236,214,255)'], stops: PB_CH_STOPS.ghost, glow: [150, 84, 250], light: [206, 160, 255], ring: '#dcc0ff', word: '#c79bff',
    styles: PB_FLAME_COLORS.purple.bands.map(([, colour, alpha]) => [colour, alpha]),
    beam: { light: [250, 214, 250], glow: [226, 120, 240], ring: '#f3d2ff', stops: PB_CH_STOPS.rose },
  },
  shiny: {
    fx: PB_CH_SHINY_FX, ...pbFxDrawnWith(PB_CH_SHINY_FX), flame: 'fire', fuel: ['rgb(255,118,24)', 'rgb(255,242,180)'], stops: PB_FIRE_EMBERS, glow: PB_FIRE_GLOW, light: [255, 200, 130], ring: '#ffd9a8', word: '#ffb36b',
    styles: PB_FIRE_STYLES,
    beam: { light: [255, 236, 196], glow: [255, 140, 40], ring: '#ffe2b8', stops: PB_FIRE_EMBERS },
  },
}; // prettier-ignore
/** (Mystical Fire's is rosy, whoever's.) */
PB_CH_FIRES.rosy = { ...PB_CH_FIRES.ghost, flame: 'pink' };
const pbChFire = (f) => PB_CH_FIRES[f.rkShiny ? 'shiny' : 'ghost'];

const pbChHasPoses = (f) => !!f.sp?.anims?.HeadFire;

/** Puffs of `fire` (PB_CH_FIRES; pbTfPuffs, patch 55). */
const pbChPuffs = (b, fire, at, way, count, how) => pbTfPuffs(b, at, way, count, { fire: fire.flame, stops: fire.stops, ...how });

/** Fire of `r` round `at`, `long` times as long the way `way` points: what burns, for the living flames (patch 34). */
function pbChDrawFuel(ctx, { fuel }, at, r, way = 0, long = 1) {
  fuel.forEach((colour, i) => {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.ellipse(at.x, at.y, r * long * (1 - 0.4 * i), r * (0.92 - 0.42 * i), way, 0, Math.PI * 2);
    ctx.fill();
  });
}

/** Flames of the sheet's plume, `size` times it, breaking out of the ground at (x, y). */
function pbChPlume(b, fire, x, y, size, ticks = 5) {
  fire.visual(b, {
    layer: 'depth',
    y: () => y + 1,
    owner: 'arena',
    pbFlame: fire.flame,
    life: 5 * ticks,
    draw: (ctx, t, age, { plume }) => pbFxFireAt(ctx, pbFxFrame(plume.fire, age, ticks), { x, y }, size),
  });
}

/** Tongues of fire shooting up out of the ground at (x, y), before who stands there or, isBehind, behind them. */
function pbChSpikes(b, fire, x, y, size, { flip = false, isBehind = false } = {}) {
  fire.visual(b, {
    layer: 'depth',
    y: () => y + (isBehind ? -2 : 1),
    owner: 'arena',
    pbFlame: fire.flame,
    life: 15,
    draw: (ctx, t, age, { spikes }) => pbFxFireAt(ctx, pbFxFrame(spikes.up, age, 3), { x, y }, size, { flip }),
  });
}

/** A ring of its power opening round it, or of its heat. */
const pbChRing = (b, user, { burst } = PB_CH_FIRES.ghost, ring = 'ring.power') => burst(b, ring, pbTfMiddle(user), { k: user.scale * 1.15, ticks: 3 });

/** Chandelure's looks of moves, by the moves' names. */
const PB_CH_LOOKS = {
  'Fire Blast': pbChFireBlast,
  'Fire Spin': pbChFireSpin,
  'Heat Wave': pbChHeatWave,
  'Mystical Fire': pbChMysticalFire,
  'Hyper Beam': pbChHyperBeam,
  'Flame Charge': pbChFlameCharge,
  'Flare Blitz': pbChFlareBlitz,
  'Temper Flare': pbChTemperFlare,
  'Shadow Ball': pbChShadowBall,
  Poltergeist: pbChPoltergeist,
  'Will-O-Wisp': pbChWillOWisp,
  Taunt: pbChTaunt,
};
PB_OWN_LOOKS['0609'] = PB_CH_LOOKS;
