// Engine patch 54-mewtwo-moves: Mewtwo's basic attacks, the close combat its sheets draw (when it strikes, dashes in and dodges: patch
// 24-basic-attacks). Its palm, tail, claws and kicks, bursts of its power, and lightning round its body; and it dodges by blinking away.
// So do its Mega Evolutions, with the few blows drawn of them.

/** A burst of its power at `at`, on the ground. */
function pbMtGroundBurst(b, f, at) {
  const k = pbMtScale(f);
  pbMtBurst(b, 'burst.dark', { x: at.x, y: at.y - 10 * k }, { k: k * 1.1, ticks: 4, grow: 0.3 });
  b.fx.add({ x: at.x, y: at.y, life: 14, size: 6, size1: 34 * k, stops: PB_MT_STOPS.dark, shape: 'ring', layer: 'ground', width: 1.6 });
}

/** Lightning round its body, as long as BodySpark strikes. */
function pbMtBodySpark(b, f) {
  pbMtVisual(b, {
    layer: 'top',
    life: 17,
    draw: (ctx, t, age, fx) => f.anim === 'BodySpark' && !f.hidden && pbFxPieceAt(ctx, pbFxFrame(fx.aura.electric, t, 3), pbLmBody(f), pbMtScale(f)),
  });
}

/** (What each field says: patch 24, PB_LS_STRIKES.) */
const PB_MT_STRIKES = [
  { anim: 'PsiPalm', type: 'psychic', power: 40, hits: [[1, 0.2, 0.4], [3, 0.2, 0.4], [4, 0.2, 0.4], [5, 0.4, 2.4]], effect: (b, f) => pbMtBurst(b, 'spark.small', f.pt('rh'), { k: pbMtScale(f) * 0.7, ticks: 3 }), fx: 'dark' },
  { anim: 'TailLash', type: 'normal', power: 40, hits: [[3, 1, 3.8]], push: true },
  { anim: 'LowTail', type: 'normal', power: 30, hits: [[2, 1, 2]] },
  { anim: 'TailFlip', type: 'normal', power: 40, hits: [[4, 1, 2.2]], up: true },
  { anim: 'ClawDive', type: 'dark', power: 30, hits: [[3, 0.4, 0.8], [4, 0.6, 2.4]] },
  { anim: 'BackTail', type: 'normal', power: 40, hits: [[5, 0.4, 0.8], [6, 0.6, 3.8]], push: true },
  { anim: 'ClawKick', type: 'dark', power: 40, hits: [[2, 1, 2.8]] },
  { anim: 'FlipKick', type: 'fighting', power: 40, hits: [[6, 1, 3]] },
  { anim: 'BurstDown', type: 'psychic', cat: 'spec', power: 40, hits: [[2, 1, 3]], effect: (b, f) => pbMtGroundBurst(b, f, f), fx: 'dark', sfx: 'psychic' },
  { anim: 'LowBurst', type: 'psychic', cat: 'spec', power: 30, hits: [[2, 1, 2.4]], effect: (b, f) => pbMtGroundBurst(b, f, { x: f.x + Math.cos(f.ang) * 26 * pbMtScale(f), y: f.y + Math.sin(f.ang) * 14 * pbMtScale(f) }), fx: 'dark', sfx: 'psychic' },
  { anim: 'BodySpark', type: 'electric', cat: 'spec', power: 40, hits: [[1, 0.2, 0.3], [2, 0.2, 0.3], [3, 0.2, 0.3], [4, 0.4, 2.4]], effect: (b, f, foe, n) => n || pbMtBodySpark(b, f), fx: 'elec', sfx: 'zap' },
];

/** Its dodge: it blinks away as the engine's Pokémon that teleport do (`blink`), and opens out of a point of light where it comes back. */
function* pbMtBlinkAway(f, run, blink) {
  const dodge = blink(f.b, f, run);
  if (dodge.next().done) return;
  pbMtBlink(f.b, f, true, 5); // (it is at the dodge's end already)
  yield;
  yield* dodge;
}

const PB_MT_BASIC = { strikes: PB_MT_STRIKES, reach: 44, quick: { dodge: pbMtBlinkAway, 'dash-in': 'Drift', chase: 'PsyLunge' } };
const pbMtStrike = (name) => PB_MT_STRIKES.find(({ anim }) => anim === name);
const PB_MT_MEGA_BASIC = {
  ...PB_MT_BASIC,
  strikes: [
    { ...pbMtStrike('PsiPalm'), hits: [[1, 0.4, 0.8], [4, 0.6, 2.4]] }, // (their palm is out twice)
    { anim: 'PalmThrust', type: 'fighting', power: 40, hits: [[4, 1, 3.8]], push: true },
    pbMtStrike('BodySpark'),
  ],
}; // prettier-ignore
Object.assign(PB_BASIC_ATTACKS, { '0150': PB_MT_BASIC, '0150-0003': PB_MT_BASIC });
for (const dex of ['0150-0001', '0150-0002', '0150-0004', '0150-0008']) PB_BASIC_ATTACKS[dex] = PB_MT_MEGA_BASIC;
