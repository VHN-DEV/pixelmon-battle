// Engine patch 59-blastoise-moves: Blastoise's basic attacks, the close combat its sheet draws (when it strikes, dashes in and dodges:
// patch 24-basic-attacks): its arms and claws, its skull, its shell and its feet, all of them heavy; from further off a slug of water out
// of a cannon. It dodges by rolling away in its shell. (Mega Blastoise has no poses for it: it strikes as the engine has it.)

/** What a blow of its splits the air with, 'effect.part' of the sheet, at the foe. */
const pbBlSplitsAir = (name, size) => (b, f, foe) => {
  const at = pbLmBody(foe), way = foe.x < f.x ? Math.PI : 0;
  pbBlBurst(b, name, { x: at.x + Math.cos(way) * foe.radius * 0.6, y: at.y }, { k: f.scale * size, ticks: 3, ...pbFxToward(way) });
};
const pbBlKicks = pbBlSplitsAir('hit.kick', 0.45), pbBlClaws = pbBlSplitsAir('claw.sweep', 0.5);

/** The slug of water: out of its cannons as they are level in CannonJab, at the foe as that strikes. */
function pbBlSlug(b, f, foe) {
  const LEAVES = 6, LANDS = 10;
  let from = null;
  pbBlVisual(b, {
    layer: 'top',
    life: LANDS + 1,
    draw: (ctx, t, age, { bullet }) => {
      if (age < LEAVES || f.anim !== 'CannonJab' || f.hidden) return;
      from ||= pbBlMuzzles(f)[0];
      const to = pbLmBody(foe), u = (age - LEAVES + 1) / (LANDS - LEAVES + 1), at = { x: pbLmLerp(from.x, to.x, u), y: pbLmLerp(from.y, to.y, u) };
      pbFxPieceAt(ctx, pbFxFrame(bullet.water, t, 2), at, f.scale * 0.6, pbFxToward(pbLmAngle(from, to)));
    },
  });
}

/** (What each field says: patch 24, PB_LS_STRIKES.) */
const PB_BL_STRIKES = [
  { anim: 'ArmSwat', type: 'normal', power: 40, hits: [[1, 0.5, 0.8], [3, 0.5, 2.4]] },
  { anim: 'ClawSwipe', type: 'normal', power: 40, hits: [[2, 1, 2.6]], effect: pbBlClaws },
  { anim: 'HeadDip', type: 'normal', power: 30, hits: [[2, 1, 2]] },
  { anim: 'HeadToss', type: 'normal', power: 30, hits: [[2, 1, 2]], up: true },
  { anim: 'HeelFlip', type: 'fighting', power: 40, hits: [[2, 1, 2.4]], up: true, effect: pbBlKicks },
  { anim: 'DropKick', type: 'fighting', power: 40, hits: [[3, 1, 3]], effect: pbBlKicks },
  { anim: 'BellyLeap', type: 'normal', power: 40, hits: [[2, 1, 2.8]] },
  { anim: 'BackSweep', type: 'normal', power: 40, hits: [[3, 1, 3.6]], push: true },
  { anim: 'HandSpin', type: 'normal', power: 40, hits: [[3, 0.5, 0.6], [5, 0.5, 2.6]] },
  { anim: 'ShellSpin', type: 'normal', power: 40, hits: [[4, 0.3, 0.4], [6, 0.3, 0.4], [8, 0.4, 2.8]] },
  { anim: 'SlamDown', type: 'normal', power: 40, hits: [[4, 1, 2.8]] },
  { anim: 'CannonJab', type: 'water', cat: 'spec', power: 30, hits: [[4, 1, 2.8]], push: true, reach: 60, starts: pbBlSlug, fx: 'water', sfx: 'splash' },
]; // prettier-ignore

const PB_BL_BASIC = { strikes: PB_BL_STRIKES, reach: 40, quick: { dodge: 'ShellRoll', 'dash-in': 'SprayRun', chase: 'SprayRun' } };
Object.assign(PB_BASIC_ATTACKS, { '0009': PB_BL_BASIC, '0009-0004': PB_BL_BASIC });
