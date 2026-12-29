// Engine patch 93-zoroark-moves: Zoroark's basic attacks, the close combat its sheet draws (when it strikes, dashes in and dodges: patch
// 24-basic-attacks): its palm, its claws from below, ahead and above, its feet, and Zorua that bites out of its mane; from further off a
// ball of shadow. It dodges in a roll and runs in low.

/** The ball of shadow it throws at the foe as OrbToss strikes. */
function pbZrBall(b, f, foe) {
  const LANDS = 7;
  let start = null;
  pbZrVisual(b, {
    layer: 'top',
    life: 70,
    draw: (ctx, t, age, { ball: { orb } }) => {
      if (f.hidden) return;
      if (!start && f.anim === 'OrbToss' && f.frameIndex() >= 1) start = { age, ...f.pt('rh') };
      const u = start ? (age - start.age) / LANDS : 1, to = pbLmBody(foe); // prettier-ignore
      if (u < 1) pbFxPieceAt(ctx, pbFxFrame(orb, age, 2), { x: pbLmLerp(start.x, to.x, u), y: pbLmLerp(start.y, to.y, u) }, f.scale, { flip: Math.cos(f.ang) < 0 });
    },
  });
}

/** (What each field says: patch 24, PB_LS_STRIKES.) */
const PB_ZR_STRIKES = [
  { anim: 'PalmJab', type: 'fighting', power: 40, hits: [[1, 1, 2.8]], push: true },
  { anim: 'LowRake', type: 'dark', power: 40, hits: [[1, 1, 2.2]] },
  { anim: 'LungeRake', type: 'dark', power: 40, hits: [[1, 0.5, 0.6], [2, 0.5, 2.4]] },
  { anim: 'RoundKick', type: 'fighting', power: 40, hits: [[2, 1, 2.6]] },
  { anim: 'SlideKick', type: 'fighting', power: 30, hits: [[1, 1, 2.4]], push: true },
  { anim: 'AirRake', type: 'dark', power: 40, hits: [[1, 1, 2.2]] },
  { anim: 'ZoruaPeek', type: 'dark', power: 30, hits: [[3, 1, 2]], up: true },
  { anim: 'OverArcs', type: 'ghost', power: 40, hits: [[2, 0.5, 0.6], [3, 0.5, 2.2]], up: true, fx: 'ghost' },
  { anim: 'LowSwipe', type: 'dark', power: 30, hits: [[3, 1, 2]] },
  { anim: 'DiveRake', type: 'dark', power: 40, hits: [[2, 1, 2.6]] },
  { anim: 'RiseRake', type: 'ghost', power: 40, hits: [[1, 1, 2.4]], up: true, fx: 'ghost' },
  { anim: 'OrbToss', type: 'ghost', cat: 'spec', power: 30, hits: [[1, 1, 2.2]], push: true, reach: 60, starts: pbZrBall, fx: 'ghost', sfx: 'ghost' },
]; // prettier-ignore
PB_BASIC_ATTACKS['0571'] = { strikes: PB_ZR_STRIKES, reach: 36, quick: { dodge: 'BodyRoll', 'dash-in': 'SwiftRun', chase: 'SwiftRun' } };
