// Engine patch 89-gardevoir-moves: Gardevoir's basic attacks, the close combat its sheet draws (when it strikes, dashes in and dodges: patch
// 24-basic-attacks): its palms, that spark violet, its arms, that leave arcs of violet light, a kick out of its gown, its gown itself,
// spinning like a top, its heels, and a burst of stars. It dodges as a white shape that is gone and comes back beside it (the sheet's
// Teleport), and glides in.

/** The sheet's light beside it as it strikes: Absol's (patch 86), with this sheet's effects. */
const pbGvShows = (pose, frame, name, how) => (b, f) => pbAbShows(pose, frame, name, { ...how, visual: pbGvVisual })(b, f);

/** (What each field says: patch 24, PB_LS_STRIKES.) */
const PB_GV_STRIKES = [
  { anim: 'PalmPush', type: 'psychic', cat: 'spec', power: 40, hits: [[2, 1, 2.2]], starts: pbGvShows('PalmPush', 2, 'palm.spark', { dx: 40, dy: 27 }), fx: 'dark', sfx: 'm8b_psy_hit' },
  { anim: 'AirPalm', type: 'psychic', cat: 'spec', power: 40, hits: [[3, 1, 2.2]], up: true, starts: pbGvShows('AirPalm', 3, 'palm.spark', { dx: 38, dy: 40 }), fx: 'dark', sfx: 'm8b_psy_hit' },
  { anim: 'GlidePush', type: 'psychic', cat: 'spec', power: 40, hits: [[1, 1, 2.8]], push: true, starts: pbGvShows('GlidePush', 1, 'palm.spark', { dx: 40, dy: 28, k: 1.2 }), fx: 'dark', sfx: 'm8b_psy_hit' },
  { anim: 'StarPoint', type: 'fairy', cat: 'spec', power: 40, hits: [[4, 1, 2.8]], push: true, starts: pbGvShows('StarPoint', 4, 'star.burst', { dx: 48, dy: 28 }), fx: 'dark', sfx: 'twinkle' },
  { anim: 'KneelPush', type: 'psychic', power: 40, hits: [[2, 1, 1.8]], starts: pbGvShows('KneelPush', 2, 'palm.spark', { dx: 36, dy: 16 }) },
  { anim: 'ArmSweep', type: 'normal', power: 40, hits: [[1, 1, 2]], starts: pbGvShows('ArmSweep', 1, 'palm.arc', { dx: 26, dy: 36, ticks: 6 }) },
  { anim: 'AirSlashDown', type: 'normal', power: 40, hits: [[1, 1, 2]], starts: pbGvShows('AirSlashDown', 1, 'palm.arc', { dx: 24, dy: 40, ticks: 6 }) },
  { anim: 'OverSweep', type: 'normal', power: 40, hits: [[2, 1, 2.2]], up: true, starts: pbGvShows('OverSweep', 1, 'palm.up', { dx: 10, dy: 52, ticks: 7 }) },
  { anim: 'AirSweep', type: 'normal', power: 40, hits: [[2, 1, 2.2]], up: true, starts: pbGvShows('AirSweep', 1, 'palm.up', { dx: 10, dy: 54, ticks: 7 }) },
  { anim: 'GownKick', type: 'normal', power: 40, hits: [[2, 1, 2.6]], push: true },
  { anim: 'HeelDrop', type: 'normal', power: 40, hits: [[1, 1, 2.2]] },
  { anim: 'GownSpin', type: 'fairy', power: 40, hits: [[3, 0.25, 0.3], [5, 0.25, 0.3], [7, 0.5, 2.6]] },
]; // prettier-ignore
/** Mega Gardevoir's: a palm of the sheet's, and its own sheets' blows. */
const PB_GV_MEGA_STRIKES = [
  { anim: 'HookPunch', type: 'psychic', cat: 'spec', power: 40, hits: [[3, 1, 2.8]], push: true, starts: pbGvShows('HookPunch', 3, 'palm.spark', { dx: 40, dy: 27, k: 1.2 }), fx: 'dark', sfx: 'm8b_psy_hit' },
  { anim: 'Attack', type: 'normal', power: 40, hits: [[3, 1, 2]] },
  { anim: 'Swing', type: 'fairy', power: 40, hits: [[5, 1, 2.6]] },
]; // prettier-ignore

/** Its dodge: it blinks away as the engine's Pokémon that teleport do (`blink`), a white shape as it goes and as it comes back. */
function* pbGvBlinkAway(f, run, blink) {
  f.play('FadeOut');
  f.freezeFrame = 3;
  const dodge = blink(f.b, f, run), { done } = dodge.next();
  f.freezeFrame = null;
  if (done) return;
  f.play('FadeIn'); // (it is at the dodge's end already)
  yield;
  yield* dodge;
}

Object.assign(PB_BASIC_ATTACKS, {
  '0282': { strikes: PB_GV_STRIKES, reach: 36, quick: { dodge: pbGvBlinkAway, 'dash-in': 'GlideRun', chase: 'GlideRun' } },
  '0282m': { strikes: PB_GV_MEGA_STRIKES, reach: 36, quick: { dodge: (f, run, blink) => blink(f.b, f, run), 'dash-in': 'Walk', chase: 'Walk' } },
});
