// Engine patch 86-absol-moves: Absol's basic attacks, the close combat its sheet draws (when it strikes, dashes in and dodges: patch
// 24-basic-attacks): its claws, its horn swung, thrust and tossed up, its tail, turning head over heels, stone it tears up out of the
// ground, and a dark pulse from its body. It dodges in a roll and gallops in.

/**
 * A strike's `starts`: as Absol reaches `frame` of `pose`, the pieces `name` ('effect.part') play once beside it, `dx` forwards of its feet
 * and `dy` over them (px of the sheet), `k` times the sheet's size; behind: behind its body. (visual: what draws them, another atlas's: patch 89.)
 */
const pbAbShows = (pose, frame, name, { dx, dy, k = 1, ticks = 3, behind = false, visual }) => (b, f) => {
  const [effect, part] = name.split('.');
  let since = null;
  (visual || pbAbVisual)(b, {
    layer: behind ? 'depth' : 'top',
    y: () => f.y - 1,
    life: 70,
    draw: (ctx, t, age, fx) => {
      if (f.hidden || (since === null && f.anim !== pose)) return;
      if (since === null && f.frameIndex() >= frame) since = age;
      const piece = since !== null && fx[effect][part][Math.floor((age - since) / ticks)], size = pbAbBody(f), side = Math.cos(f.ang) < 0 ? -1 : 1;
      if (piece) pbFxPieceAt(ctx, piece, { x: f.x + side * dx * size, y: f.y - f.z - dy * size }, size * k, { flip: side < 0 });
    },
  });
};

/** Stones out of the ground as Absol reaches `frame` of `pose`: a stone of `part` at each of `at`, px of the sheet forwards of its feet, leaning away from it. */
const pbAbTearsUp = (pose, frame, part, at) => (b, f) =>
  b.visual({
    layer: 'ground',
    life: 60,
    draw() {},
    update: () => {
      if (f.hidden || f.anim !== pose) return true;
      if (f.frameIndex() < frame) return false;
      const size = pbAbBody(f), way = Math.cos(f.ang) < 0 ? -1 : 1;
      for (const dx of at) pbAbStone(b, part, f.x + way * dx * size, f.y - 1, way * dx < 0 ? Math.PI : 0, size * 1.1, 6);
      return true;
    },
  });

/** (What each field says: patch 24, PB_LS_STRIKES.) */
const PB_AB_STRIKES = [
  { anim: 'PawSwipe', type: 'normal', power: 40, hits: [[3, 1, 1.8]], starts: pbAbShows('PawSwipe', 3, 'claws.down', { dx: 36, dy: 28 }), sfx: 'claw' },
  { anim: 'PawRake', type: 'normal', power: 40, hits: [[2, 1, 1.8]], starts: pbAbShows('PawRake', 2, 'claws.hook', { dx: 36, dy: 24 }), sfx: 'claw' },
  { anim: 'PawTap', type: 'normal', power: 30, hits: [[2, 1, 1.4]], starts: pbAbShows('PawTap', 2, 'claws.up', { dx: 34, dy: 20 }), sfx: 'claw' },
  { anim: 'DashClaw', type: 'dark', power: 40, hits: [[2, 1, 2.4]], starts: pbAbShows('DashClaw', 2, 'claws.down', { dx: 40, dy: 26, k: 1.1 }), sfx: 'claw' },
  { anim: 'HornTurn', type: 'dark', power: 40, hits: [[6, 1, 2.6]] },
  { anim: 'HornCleave', type: 'dark', power: 40, hits: [[4, 1, 2.6]], push: true },
  { anim: 'HornGore', type: 'dark', power: 40, hits: [[5, 1, 2.8]], push: true, starts: pbAbShows('HornGore', 5, 'blow.shock', { dx: 38, dy: 26 }) },
  { anim: 'HornJab', type: 'dark', power: 40, hits: [[2, 1, 2]], up: true, starts: pbAbShows('HornJab', 2, 'blow.spark', { dx: 20, dy: 64, ticks: 4 }) },
  { anim: 'HornArc', type: 'dark', power: 40, hits: [[4, 1, 2.2]], up: true },
  { anim: 'HornWheel', type: 'dark', power: 40, hits: [[4, 0.5, 0.6], [7, 0.5, 2.2]], up: true },
  { anim: 'TailScythe', type: 'dark', power: 40, hits: [[4, 1, 2.6]] },
  { anim: 'CurlPulse', type: 'dark', cat: 'spec', power: 40, hits: [[1, 1, 2.8]], push: true, starts: pbAbShows('CurlPulse', 0, 'blow.ring', { dx: 0, dy: 26, k: 1.25, behind: true }), fx: 'dark' },
  { anim: 'StoneLift', type: 'rock', power: 40, hits: [[3, 1, 2.8]], push: true, starts: pbAbTearsUp('StoneLift', 3, 'column', [46]), fx: 'rock' },
  { anim: 'PawStomp', type: 'rock', power: 40, hits: [[4, 1, 2.8]], push: true, starts: pbAbTearsUp('PawStomp', 4, 'slab', [40, -40]), fx: 'rock' },
]; // prettier-ignore
/** Mega Absol's: its own sheets' blows. */
const PB_AB_MEGA_BASIC = {
  strikes: [
    { anim: 'Attack', type: 'normal', power: 40, hits: [[3, 1, 2]], starts: pbAbShows('Attack', 3, 'claws.down', { dx: 36, dy: 28 }), sfx: 'claw' },
    { anim: 'Swing', type: 'dark', power: 40, hits: [[5, 1, 2.8]], push: true },
  ],
  reach: 36,
  quick: { dodge: 'Hop', 'dash-in': 'Walk', chase: 'Walk' },
}; // prettier-ignore
const PB_AB_BASIC = { strikes: PB_AB_STRIKES, reach: 36, quick: { dodge: 'DodgeRoll', 'dash-in': 'Gallop', chase: 'Gallop' } };
Object.assign(PB_BASIC_ATTACKS, { '0359': PB_AB_BASIC, '0359-0004': PB_AB_BASIC, '0359m': PB_AB_MEGA_BASIC, '0359-0001': PB_AB_MEGA_BASIC });
