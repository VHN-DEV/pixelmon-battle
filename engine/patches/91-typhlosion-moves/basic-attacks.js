// Engine patch 91-typhlosion-moves: Typhlosion's basic attacks, the close combat its sheet draws (when it strikes, dashes in and dodges:
// patch 24-basic-attacks): its arm, its claws, its head whipped round on its long neck, its feet, its whole body thrown or rolled up, and
// the fire of its collar and of its mouth; from further off a ball of fire. It dodges in a roll and gallops in on all fours.

/**
 * A strike's `starts`: as it reaches `frame` of `pose`, the pieces `name` ('effect.part') play once where `at` says it is then.
 * @param {{at: (f: object) => {x: number, y: number}, ticks?: number, k?: number, burns?: boolean}} how  burns: soft, as living fire
 */
const pbTyShows = (pose, frame, name, { at, ticks = 3, k = 1, burns = false }) => (b, f) => {
  const [effect, part] = name.split('.');
  let start = null;
  pbTyVisual(b, {
    layer: 'top',
    life: 70,
    pbFlame: burns && 'fire',
    draw: (ctx, t, age, fx) => {
      if (f.hidden) return;
      if (!start && f.anim === pose && f.frameIndex() >= frame) start = { age, at: at(f), flip: pbTySide(f) < 0 };
      const piece = start && fx[effect][part][Math.floor((age - start.age) / ticks)];
      if (piece) (burns ? pbFxFireAt : pbFxPieceAt)(ctx, piece, start.at, f.scale * k, { flip: start.flip });
    },
  });
};
/** A point `dx` forwards of its feet and `dy` over them, px of the sheet. */
const pbTyOff = (dx, dy) => (f) => ({ x: f.x + pbTySide(f) * dx * f.scale, y: f.y - f.z - dy * f.scale });

/** The ball of fire it throws at the foe with its head as HeadThrow strikes: it turns on itself, and bursts where it lands. */
function pbTyBall(b, f, foe) {
  const LANDS = 7, BURSTS = 12;
  let start = null;
  pbTyVisual(b, {
    layer: 'top',
    life: 70,
    draw: (ctx, t, age, { ball }) => {
      if (f.hidden) return;
      if (!start && f.anim === 'HeadThrow' && f.frameIndex() >= 3) start = { age, ...f.pt('head') };
      if (!start || age - start.age >= LANDS + BURSTS) return;
      const to = pbLmBody(foe), u = (age - start.age) / LANDS;
      if (u >= 1) return pbFxPieceAt(ctx, pbFxOnce(ball.burst, ((u - 1) * LANDS) / BURSTS), to, f.scale);
      pbFxPieceAt(ctx, pbFxFrame(ball.turning, age, 2), { x: pbLmLerp(start.x, to.x, u), y: pbLmLerp(start.y, to.y, u) }, f.scale * 0.9, { flip: pbTySide(f) < 0 });
    },
  });
}

const pbTyMouth = (f) => f.pt('head');

/** (What each field says: patch 24, PB_LS_STRIKES.) */
const PB_TY_STRIKES = [
  { anim: 'PalmSwing', type: 'fighting', power: 40, hits: [[1, 1, 2.8]], push: true, starts: pbTyShows('PalmSwing', 1, 'fist.arc', { at: pbTyOff(2, 20) }) },
  { anim: 'NeckWhip', type: 'normal', power: 40, hits: [[3, 1, 2.4]] },
  { anim: 'KneeFlare', type: 'fire', power: 30, hits: [[2, 1, 2]], up: true, fx: 'fire' },
  { anim: 'NeckFlare', type: 'fire', power: 40, hits: [[2, 1, 2.4]], up: true, starts: pbTyShows('NeckFlare', 1, 'pillar.up', { at: pbTyOff(18, 0), burns: true, ticks: 4 }), fx: 'fire' },
  { anim: 'FlareSpin', type: 'fire', power: 40, hits: [[4, 0.5, 0.6], [7, 0.5, 2.4]], fx: 'fire' },
  { anim: 'RingRoll', type: 'fire', power: 40, hits: [[3, 1, 2.6]], fx: 'fire' },
  { anim: 'CurlFlip', type: 'normal', power: 40, hits: [[3, 1, 2.2]], up: true },
  { anim: 'HindKick', type: 'fighting', power: 30, hits: [[1, 1, 2.4]] },
  { anim: 'Pounce', type: 'normal', power: 40, hits: [[2, 1, 2.8]], push: true },
  { anim: 'UpLeap', type: 'normal', power: 30, hits: [[3, 1, 2]], up: true },
  { anim: 'ArmDrop', type: 'fighting', power: 40, hits: [[1, 1, 2.4]] },
  { anim: 'CollarFlare', type: 'fire', power: 40, hits: [[1, 1, 3.2]], push: true, starts: pbTyShows('CollarFlare', 1, 'crown.up', { at: pbTyOff(0, -5), burns: true, ticks: 4 }), fx: 'fire' },
  { anim: 'FireBreath', type: 'fire', cat: 'spec', power: 40, hits: [[1, 1, 3]], push: true, starts: pbTyShows('FireBreath', 1, 'breath.out', { at: pbTyMouth, ticks: 5, k: 0.7 }), fx: 'fire' },
  { anim: 'FireBreath', type: 'fire', cat: 'spec', power: 30, hits: [[1, 1, 2.2]], starts: pbTyShows('FireBreath', 1, 'spark.burst', { at: pbTyMouth, ticks: 4 }), fx: 'fire', sfx: 'flame_start' },
  { anim: 'HeadThrow', type: 'fire', cat: 'spec', power: 30, hits: [[5, 1, 2.2]], push: true, reach: 60, starts: pbTyBall, fx: 'fire', sfx: 'flame_start' },
]; // prettier-ignore
const pbTyBasic = (claws) => ({ strikes: [...PB_TY_STRIKES, claws], reach: 38, quick: { dodge: 'BallRoll', 'dash-in': 'FourRun', chase: 'FourRun' } });
const PB_TY_BASIC = pbTyBasic({ anim: 'ClawRake', type: 'normal', power: 40, hits: [[2, 1, 2.4]] });
Object.assign(PB_BASIC_ATTACKS, { '0157': PB_TY_BASIC, '0157-0002': PB_TY_BASIC, '0157h': pbTyBasic({ anim: 'GhostRake', type: 'ghost', power: 40, hits: [[2, 1, 2.4]], fx: 'ghost' }) });
