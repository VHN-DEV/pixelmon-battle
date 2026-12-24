// Engine patch 64-delphox-moves: Delphox's moves drawn with the effects and the poses of XxAlexsmashxX's Smash sheet: the atlas
// public/assets/fx/delphox-smash.png (tools/sprites/delphox-smash-fx.js) and the extra poses of patch 25-sheet-art
// (tools/sprites/delphox-smash.js). What its sheet has in common with Fennekin's and Braixen's, by the same artist, is patch 60's and 61's.
//
// Its fire is made by the power of its mind out of the flame at the end of its stick: whirls of it, never a breath. In that flame it sees
// what is to come. Mega Delphox rides a great burning branch, and its two torches fly round it as if alive: so it plays the same moves.
//
// Each is a look of its own (PB_DX_LOOKS, patch 54) of a move the engine has, with the move's own name, power, range, cooldown and
// effects; for everybody else the move stays as it was. Ember, which it learns in the games, is in its pool for the sheet's sake
// (public/roster.json).
//
//   fire (fire-looks.js)
//     Mystical Fire   it draws rings of gold in the air with the stick, one behind the other, and rosy flames shoot through them.
//     Fire Blast      a small sun grows over the raised stick; it brings the stick down, and the sun flies off as Fennekin's burning star.
//     Fire Spin       it lifts the stick: a ring lights up on the ground round the target, and a whirl of fire winds up out of it.
//     Flame Charge    it glides in the coat of a great flame.
//     Overheat        all its fire in one great twisted stream out of the end of the stick; it is spent afterwards.
//     Heat Wave       it opens its robe three times, and each time rays of heat burst out all round it.
//     Ember           swings of the stick, each sending off small whirling fires.
//     Will-O-Wisp     Fennekin's ghost fires, lit over the raised stick.
//   its mind (mind-looks.js)
//     Psyshock        Braixen's ring and darts of light.
//     Psybeam         a thin violet ray out of the end of the stick, a ball of light at each end.
//     Expanding Force a mandala of points of light opens over the raised stick, and then, great, over the target.
//     Dazzling Gleam  it opens its robe: a ball of light swells before its chest and breaks out in spikes.
//     Light Screen    Fennekin's pane of light, put up from within the folded robe.
//
// Its other moves (PB_DX_ACTS, acted-looks.js) are the engine's own playing, acted out in the sheet's poses. Those the engine made for
// Delphox itself (Flamethrower, Psychic, Shadow Ball, Grass Knot, Nasty Plot) draw it a stick to do them with: where the pose has one
// already, they use that (pbDxStick, edits.js).
//
// Between its moves it fights up close in the sheet's poses too (basic-attacks.js).

/** The sheet's effects. */
const PB_DX_FX = pbFxAtlas('delphox-smash');
const { visual: pbDxVisual, burst: pbDxBurst } = pbFxDrawnWith(PB_DX_FX);

/** Mystical Fire's colours. */
const PB_DX_ROSE = [[0, [255, 246, 250], 1], [0.35, [255, 160, 222], 1], [0.75, [216, 56, 170], 0.9], [1, [110, 12, 90], 0]]; // prettier-ignore
/** The steam off it when it is spent. */
const PB_DX_STEAM = [[0, [255, 250, 240], 0.5], [1, [150, 140, 140], 0]]; // prettier-ignore

const pbDxIsMega = (f) => f.spec.dex === '0655m';

/** Holds it in frame `n` of a pose; Mega Delphox, which has few of them, in that of its torches flying round it. */
function pbDxHold(f, pose, n) {
  if (f.sp?.anims?.[pose]) pbLsHold(f, pose, n);
  else pbLsHold(f, 'MindRise', Math.floor(f.b.tick / 5) % 5);
}

/** Holds it in one frame after another of a pose, each `ticks` long: that of tick `i` of `first` to `last`. */
const pbDxPlay = (f, pose, i, first, last, ticks = 3) => pbDxHold(f, pose, Math.min(last, first + Math.floor(i / ticks)));

/** The end of its stick, where its fire burns; Mega Delphox's burns before its chest, between the torches. */
function pbDxTip(f) {
  if (!pbDxIsMega(f)) return f.pt('tip');
  const { x, y } = pbLmBody(f), ahead = f.radius + 4 * f.scale;
  return { x: x + Math.cos(f.ang) * ahead, y: y + Math.sin(f.ang) * ahead * 0.6 };
}

/** The end of its stick, in a pose the sheet draws one in: for the engine's own moves of Delphox (edits.js). */
const pbDxStick = (f) => f.spec.dex === '0655' && /^(Stick|Torch|LowSweep)/.test(f.anim) && pbDxTip(f);

/** Its fire burning at the end of the stick, `size` strong. */
function pbDxFlame(b, f, size, layer = 'top') {
  if (!f.hidden) pbTfPuffs(b, pbDxTip(f), -Math.PI / 2, 1, { speed: 0.7, spread: 1.5 * size, size: [2.2 * size, 3.4 * size], life: [7, 12], layer });
}

/** Delphox's looks of moves, by the moves' names. Mega Delphox has them too (the engine hands it Delphox's moves), but for the six
 *  the site has drawn for it, with its two torches: Mystical Fire, Flamethrower, Psychic, Shadow Ball, Grass Knot and Nasty Plot. */
const PB_DX_LOOKS = {
  'Mystical Fire': pbDxMysticalFire,
  'Fire Blast': pbDxFireBlast,
  'Fire Spin': pbDxFireSpin,
  'Flame Charge': pbDxFlameCharge,
  Overheat: pbDxOverheat,
  'Heat Wave': pbDxHeatWave,
  Ember: pbDxEmber,
  'Will-O-Wisp': pbDxWillOWisp,
  Psyshock: pbDxPsyshock,
  Psybeam: pbDxPsybeam,
  'Expanding Force': pbDxExpandingForce,
  'Dazzling Gleam': pbDxDazzlingGleam,
  'Light Screen': pbDxLightScreen,
};
PB_OWN_LOOKS['0655'] = PB_DX_LOOKS;
