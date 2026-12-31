// Engine patch 126-genesect-moves: Genesect's basic attacks, the close combat its sheet draws (when it strikes, dashes in and dodges: patch
// 24-basic-attacks): its claws, its feet, and quick shots of its cannon. It dashes in folded up.

/** A small ball out of its cannon as it kicks off the shot, on the foe as the blow lands. */
function pbGnQuickShot(b, f, foe) {
  const LEAVES = 3, LANDS = 8, k = pbGnSize(f) * 1.1; // prettier-ignore
  b.sfx('lg13r3b_cannon_blast', 0.35, f.x, 1.8);
  pbGnVisual(b, {
    layer: 'top',
    life: LANDS + 1,
    draw: (ctx, t, age, { shot }) => {
      const from = pbGnMuzzle(f), to = pbLmBody(foe), u = Math.max(0, (age - LEAVES) / (LANDS - LEAVES)); // prettier-ignore
      if (!f.hidden) pbFxPieceAt(ctx, pbFxFrame(shot.small, age, 2), { x: pbLmLerp(from.x, to.x, u), y: pbLmLerp(from.y, to.y, u) }, k, pbFxToward(pbLmAngle(from, to)));
    },
  });
} // prettier-ignore
/** It fires at the ground before its feet, and the shot splashes up under the foe. */
const pbGnSplashes = (b, f, foe) =>
  pbGnBurst(b, 'shot.splash', { x: foe.x, y: foe.y + 2 }, { k: Math.max(pbGnSize(f), foe.radius / 26), ticks: 3 });

/** (What each field says: patch 24, PB_LS_STRIKES.) */
const PB_GN_STRIKES = [
  { anim: 'ClawFlick', type: 'bug', power: 30, hits: [[2, 1, 2]] },
  { anim: 'ClawThrust', type: 'steel', power: 30, hits: [[2, 1, 2.4]] },
  { anim: 'TwinClaws', type: 'bug', power: 40, hits: [[2, 1, 2.8]], push: true },
  { anim: 'GearSpin', type: 'steel', power: 40, hits: [[1, 0.3, 0.6], [3, 0.3, 0.6], [5, 0.4, 2.4]] },
  { anim: 'SideKick', type: 'fighting', power: 40, hits: [[3, 1, 3]], push: true },
  { anim: 'CrouchSpin', type: 'steel', power: 30, hits: [[1, 0.5, 0.8], [3, 0.5, 2]] },
  { anim: 'HookUp', type: 'steel', power: 40, hits: [[3, 1, 2.4]], up: true },
  { anim: 'FootSweep', type: 'fighting', power: 30, hits: [[2, 1, 2]] },
  { anim: 'HeelDrop', type: 'fighting', power: 40, hits: [[1, 1, 2.2]] },
  { anim: 'FlipKick', type: 'fighting', power: 40, hits: [[2, 1, 2.6]], up: true },
  { anim: 'StompDown', type: 'steel', power: 40, hits: [[3, 1, 2.4]] },
  { anim: 'FiresDown', type: 'bug', cat: 'spec', power: 40, hits: [[1, 0.5, 0.8], [4, 0.5, 2.6]], effect: pbGnSplashes, fx: 'leaf' },
  { anim: 'AirShot', type: 'bug', cat: 'spec', power: 30, hits: [[2, 1, 2.4]], push: true, reach: 70, starts: pbGnQuickShot, fx: 'leaf' },
]; // prettier-ignore

for (const drive of ['', '-0001', '-0002', '-0003', '-0004'])
  PB_BASIC_ATTACKS[`0649${drive}`] = { strikes: PB_GN_STRIKES, reach: 32, quick: { dodge: 'RollsRound', 'dash-in': 'SpeedDash', chase: 'SpeedFlight' } }; // prettier-ignore
