// Engine patch 87-corviknight-moves: Corviknight's basic attacks, the close combat its sheet draws (when it strikes, dashes in and dodges:
// patch 24-basic-attacks): its beak and its wings, on the ground, and in the air its wings, a roll, and a dive head first, turning like a
// drill. It dodges to the side, and flies in with its wings beating.

/** A strike it stands in: it alights for it, and as it reaches `frame` of `pose`, `shows` (b, f) plays. */
const pbCkStanding = (pose, frame, shows) => (b, f) => {
  pbCkAlights(f);
  if (shows) pbCkAsItReaches(b, f, pose, frame, shows);
};
/** `shows` (b, f) as it reaches `frame` of `pose`, if it gets there. */
function pbCkAsItReaches(b, f, pose, frame, shows) {
  b.visual({
    layer: 'ground',
    life: 70,
    draw() {},
    update: () => {
      if (f.hidden || f.anim !== pose) return true;
      if (f.frameIndex() < frame) return false;
      shows(b, f);
      return true;
    },
  });
}

/** The whirlwind of Talonflame's sheet, which is this one's too, round it as it turns on itself. */
const pbCkWhirl = (b, f) => {
  let on = 0;
  pbTfVisual(b, {
    layer: 'top',
    life: 60,
    draw: (ctx, t, age, { whirl }) => {
      if (f.hidden || f.anim !== 'Twirl') return;
      const n = f.frameIndex();
      on = pbLmLerp(on, n > 1 && n < 7 ? 1 : 0, 0.3);
      pbFxPieceAt(ctx, whirl.wind[on < 0.6 ? Math.floor(on * 5) : 3 + (Math.floor(t / 3) % 2)], { x: f.x, y: f.y - f.z + 4 * f.scale }, f.scale, { alpha: 0.85 * on });
    },
  });
};

/** (What each field says: patch 24, PB_LS_STRIKES.) */
const PB_CK_STRIKES = [
  // on the ground
  { anim: 'BeakJab', type: 'flying', power: 40, hits: [[3, 1, 2.2]], starts: pbCkStanding('BeakJab') },
  { anim: 'BeakRise', type: 'flying', power: 40, hits: [[4, 1, 2.4]], up: true, starts: pbCkStanding('BeakRise') },
  { anim: 'LowBeak', type: 'flying', power: 30, hits: [[1, 1, 1.8]], starts: pbCkStanding('LowBeak') },
  { anim: 'WingRise', type: 'flying', power: 40, hits: [[3, 1, 2.6]], up: true, starts: pbCkStanding('WingRise') },
  { anim: 'SteelRise', type: 'steel', power: 40, hits: [[3, 1, 2.8]], up: true, starts: pbCkStanding('SteelRise'), sfx: 'blade' },
  { anim: 'RingBurst', type: 'steel', cat: 'spec', power: 40, hits: [[3, 1, 3.4]], push: true, starts: pbCkStanding('RingBurst') },
  { anim: 'GustBeat', type: 'flying', cat: 'spec', power: 40, hits: [[4, 1, 3.4]], push: true, starts: pbCkStanding('GustBeat', 4, (b, f) => pbCkSweep(b, f, 1.1)), fx: 'wind', sfx: 'wing_flap' },
  // in the air
  { anim: 'WingCross', type: 'flying', power: 40, hits: [[3, 1, 2.8]], air: true },
  { anim: 'SteelSpin', type: 'steel', power: 40, hits: [[3, 1, 2.8]], air: true, sfx: 'blade' },
  { anim: 'Twirl', type: 'flying', power: 40, hits: [[2, 0.2, 0.3], [4, 0.2, 0.3], [6, 0.6, 2.4]], air: true, starts: pbCkWhirl, fx: 'wind' },
  { anim: 'BarrelRoll', type: 'normal', power: 40, hits: [[2, 0.4, 0.6], [4, 0.6, 2.2]], air: true },
  { anim: 'DrillDown', type: 'flying', power: 40, hits: [[2, 0.2, 0.3], [4, 0.2, 0.3], [6, 0.6, 2.8]], air: true, starts: (b, f) => pbCkAsItReaches(b, f, 'DrillDown', 6, (b, f) => (pbCkAlights(f), pbCkDust(b, f))) },
]; // prettier-ignore

PB_BASIC_ATTACKS['0823'] = { strikes: PB_CK_STRIKES, reach: 40, quick: { dodge: 'SideStep', 'dash-in': 'Sprint', chase: 'Sprint' } };
