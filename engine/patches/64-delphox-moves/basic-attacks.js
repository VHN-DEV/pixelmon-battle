// Engine patch 64-delphox-moves: Delphox's basic attacks, the close combat its sheet draws (when it strikes, dashes in and dodges: patch
// 24-basic-attacks): swings of its stick, alight or not, heat out of its robe, the power of its mind; from further off the stick itself,
// that comes back to it. It dodges by floating back.

/** pbFkStrikeFx (patch 60) with this sheet's effects. */
const pbDxStrikeFx = (b, f, anim, after, life, draw, more) => pbFkStrikeFx(b, f, anim, after, life, (ctx, age) => PB_DX_FX.ready && draw(ctx, age, PB_DX_FX), more);

/** A jet of fire shoots up off the end of the raised stick. */
const pbDxSkyJet = (b, f) =>
  pbDxStrikeFx(b, f, 'StickRaise', 9, 12, (ctx, age, { jet }) => pbFxPieceAt(ctx, pbFxOnce(jet.up, age / 12), pbDxTip(f), pbFkSize(f) * 0.8, { flip: Math.cos(f.ang) < 0 }));

/** Rays of heat all round it, as it opens its robe. */
const pbDxHeatBurst = (b, f) =>
  pbDxStrikeFx(b, f, 'RobeOpen', 5, 14, (ctx, age, { rays }) => pbFxPieceAt(ctx, pbFxOnce(rays.burst, age / 14), pbTfMiddle(f), pbFkSize(f) * 0.6, { alpha: (14 - age) / 5 }));

/** A mandala opens before its hand. */
const pbDxPalm = (b, f) =>
  pbDxStrikeFx(b, f, 'MindPush', 8, 12, (ctx, age, { mandala }) => pbFxPieceAt(ctx, pbFxOnce(mandala.opening, age / 12), { x: f.x + (f.radius + 12) * (Math.cos(f.ang) < 0 ? -1 : 1), y: pbTfMiddle(f).y }, pbFkSize(f) * 0.6));

/** It strikes the ground with its stick, and fire breaks out of it under the foe. */
const pbDxGeyser = (b, f, foe) =>
  pbDxStrikeFx(b, f, 'StickPlant', 7, 14, (ctx, age, { geyser }) => pbFxPieceAt(ctx, pbFxOnce(geyser.fire, age / 14), { x: foe.x, y: foe.y + 3 }, pbFkSize(f) * 0.9));

/** The burning stick it throws spins to the foe, strikes it, and spins back. */
function pbDxBoomerang(b, f, foe) {
  const LEAVES = 4, LANDS = 8, BACK = 17, from = pbDxTip(f);
  pbDxStrikeFx(b, f, 'StickHurl', LEAVES, BACK - LEAVES, (ctx, age, { stick }) => {
    const to = pbLmBody(foe), goes = LANDS - LEAVES, isGoing = age < goes, hand = isGoing ? from : pbTfMiddle(f), u = isGoing ? age / goes : 1 - (age - goes) / (BACK - LANDS);
    pbFxPieceAt(ctx, pbFxFrame(stick.flying, age, 2), { x: pbLmLerp(hand.x, to.x, u), y: pbLmLerp(hand.y, to.y, u) + (isGoing ? -7 : 7) * Math.sin(Math.PI * u) }, f.scale * 0.6);
  });
}

/** (What each field says: patch 24, PB_LS_STRIKES.) */
const PB_DX_STRIKES = [
  { anim: 'TorchSlash', type: 'fire', power: 40, hits: [[1, 0.4, 0.6], [2, 0.6, 2.4]], starts: pbBxStrewn('TorchSlash'), fx: 'fire', sfx: 'flame_start' },
  { anim: 'TorchChop', type: 'fire', power: 40, hits: [[1, 0.4, 0.6], [2, 0.6, 2.4]], starts: pbBxStrewn('TorchChop'), fx: 'fire', sfx: 'flame_start' },
  { anim: 'TorchScoop', type: 'fire', power: 40, hits: [[1, 0.7, 0.6], [2, 0.3, 2.2]], up: true, starts: pbBxStrewn('TorchScoop'), fx: 'fire', sfx: 'flame_start' },
  { anim: 'TorchCircle', type: 'fire', power: 40, hits: [[1, 0.5, 0.6], [2, 0.5, 2.4]], starts: pbBxStrewn('TorchCircle'), fx: 'fire', sfx: 'flame_start' },
  { anim: 'StickRaise', type: 'fire', cat: 'spec', power: 40, hits: [[3, 1, 3]], up: true, starts: pbDxSkyJet, fx: 'fire', sfx: 'flame_start' },
  { anim: 'RobeOpen', type: 'fire', cat: 'spec', power: 40, hits: [[1, 1, 3.8]], push: true, starts: pbDxHeatBurst, fx: 'fire', sfx: 'flame_start' },
  { anim: 'StickPlant', type: 'fire', cat: 'spec', power: 40, hits: [[3, 1, 2.6]], reach: 60, starts: pbDxGeyser, fx: 'fire', sfx: 'flame_start' },
  { anim: 'MindPush', type: 'psychic', cat: 'spec', power: 40, hits: [[2, 1, 3.6]], push: true, starts: pbDxPalm, fx: 'psychic', sfx: 'm8b_psy_hit' },
  { anim: 'StickHurl', type: 'fire', power: 30, hits: [[2, 1, 2]], reach: 60, starts: pbDxBoomerang, fx: 'fire' },
  { anim: 'StickSlash', type: 'normal', power: 40, hits: [[1, 0.4, 0.6], [2, 0.6, 2.4]] },
  { anim: 'StickWhirl', type: 'normal', power: 40, hits: [[1, 0.4, 0.6], [3, 0.6, 2.4]] },
  { anim: 'StickScoop', type: 'normal', power: 40, hits: [[1, 0.7, 0.6], [2, 0.3, 2.2]], up: true },
  { anim: 'StickPoke', type: 'normal', power: 30, hits: [[2, 1, 2.4]] },
  { anim: 'StickChop', type: 'normal', power: 40, hits: [[1, 0.4, 0.6], [2, 0.6, 2.6]] },
  { anim: 'StickWheel', type: 'normal', power: 40, hits: [[1, 0.3, 0.4], [2, 0.3, 0.4], [3, 0.4, 2.2]] },
  { anim: 'LowSweep', type: 'normal', power: 40, hits: [[2, 1, 2.4]] },
]; // prettier-ignore

PB_BASIC_ATTACKS['0655'] = { strikes: PB_DX_STRIKES, reach: 36, quick: { dodge: 'FloatBack', 'dash-in': 'Glide', chase: 'Glide' } };
