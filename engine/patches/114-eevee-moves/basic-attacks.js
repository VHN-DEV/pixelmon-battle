// Engine patch 114-eevee-moves: Eevee's basic attacks, the close combat its sheet draws (when it strikes, dashes in and dodges: patch
// 24-basic-attacks): its head, its tail, its paws, its teeth and its whole small body. It dodges in a tumble and scampers in.

/** Yellow rings of sound ring out of its mouth, up into the foe. */
const pbEvCries = (b, f) =>
  pbEvBurst(b, 'ring.cry', f.pt('head'), { k: pbEvSize(f) * 1.1, ticks: 5, grow: 0.5, flip: Math.cos(f.ang) < 0 });
/** Dust curls up on either side of where it lands, or a heap of it. */
const pbEvCurls = (b, f) => pbEvBurst(b, 'dust.curls', { x: f.x, y: f.y + 2 }, { from: 1, k: pbEvSize(f) * 0.7, ticks: 3 });
const pbEvHeaps = (b, f) => {
  const at = { x: f.x, y: f.y + 2 }, k = pbEvSize(f) * 0.8; // prettier-ignore
  pbEvBurst(b, 'dust.heap', at, { k, ticks: 6 });
  pbEvBurst(b, 'dust.wisps', at, { k: k * 1.15, ticks: 6 });
};

/** (What each field says: patch 24, PB_LS_STRIKES.) */
const PB_EV_STRIKES = [
  { anim: 'HeadLunge', type: 'normal', power: 30, hits: [[3, 1, 2.2]] },
  { anim: 'TailRound', type: 'normal', power: 30, hits: [[3, 0.5, 0.6], [9, 0.5, 2.2]] },
  { anim: 'BrowRam', type: 'normal', power: 40, hits: [[3, 1, 2.8]], push: true },
  { anim: 'TailSnap', type: 'normal', power: 30, hits: [[2, 0.5, 0.5], [4, 0.5, 2.2]] },
  { anim: 'TailArch', type: 'normal', power: 30, hits: [[4, 1, 2.2]], up: true },
  { anim: 'Frenzy', type: 'normal', power: 40, hits: [[2, 0.25, 0.3], [5, 0.25, 0.3], [8, 0.5, 2.4]] },
  { anim: 'FlatDrop', type: 'normal', power: 40, hits: [[2, 1, 2.4]], effect: pbEvHeaps },
  { anim: 'CryUp', type: 'normal', power: 30, hits: [[3, 1, 2.2]], up: true, effect: pbEvCries },
  { anim: 'PawPounce', type: 'dark', power: 30, hits: [[2, 0.4, 0.4], [3, 0.6, 2.2]] },
  { anim: 'SomerSlam', type: 'normal', power: 40, hits: [[6, 1, 2.6]] },
  { anim: 'BoundKick', type: 'normal', power: 30, hits: [[4, 1, 2.4]], push: true, effect: pbEvCurls },
]; // prettier-ignore

for (const dex of ['0133', '0133-f', '0133-0002', '0133-0002-f'])
  PB_BASIC_ATTACKS[dex] = { strikes: PB_EV_STRIKES, reach: 34, quick: { dodge: 'SideTumble', 'dash-in': 'Scampers', chase: 'Scampers' } };
