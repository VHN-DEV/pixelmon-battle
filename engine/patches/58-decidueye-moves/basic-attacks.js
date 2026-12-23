// Engine patch 58-decidueye-moves: Decidueye's basic attacks, the close combat its sheet draws (when it strikes, dashes in and dodges:
// patch 24-basic-attacks): its wings, a quill twirled round them, its talons, its cloak thrown open on a ring of the night; from further
// off a quill off its bow.

/** The quill, off the bow and at the foe as QuillShot strikes. */
function pbDcQuill(b, f, foe) {
  const LEAVES = 14, LANDS = 17, from = pbTfMiddle(f);
  pbDcVisual(b, {
    layer: 'top',
    life: LANDS,
    draw: (ctx, t, age, { quill }) => {
      if (age < LEAVES - 6 || f.anim !== 'QuillShot' || f.hidden) return;
      const to = pbLmBody(foe), way = pbLmAngle(from, to), start = 14 * f.scale, u = Math.max(0, (age - LEAVES) / (LANDS - LEAVES));
      const r = pbLmLerp(start, pbLmDistance(from, to), u);
      pbFxPieceAt(ctx, quill.level[0], { x: from.x + Math.cos(way) * r, y: from.y + Math.sin(way) * r }, f.scale, pbFxToward(way));
    },
  });
}

/** The ring of the night that bursts off it as its cloak flies open. */
function pbDcShedsNight(b, f) {
  const WAITS = 7, LIFE = 31;
  pbDcVisual(b, {
    layer: 'top',
    life: LIFE,
    draw: (ctx, t, age, { dark }) => age >= WAITS && f.anim === 'CloakOpen' && !f.hidden && pbFxPieceAt(ctx, pbFxOnce(dark.ring, (age - WAITS) / (LIFE - WAITS)), pbTfMiddle(f), f.scale * PB_DC_FINE * (1 + (0.6 * (age - WAITS)) / LIFE)),
  });
}

/** (What each field says: patch 24, PB_LS_STRIKES.) */
const PB_DC_STRIKES = [
  { anim: 'WingCross', type: 'flying', power: 40, hits: [[3, 1, 2.4]] },
  { anim: 'WingRise', type: 'flying', power: 40, hits: [[1, 1, 2.2]], up: true },
  { anim: 'QuillTwirl', type: 'grass', power: 40, hits: [[3, 0.3, 0.4], [5, 0.3, 0.4], [7, 0.4, 2.2]] },
  { anim: 'TalonKick', type: 'normal', power: 40, hits: [[3, 1, 2.6]] },
  { anim: 'SlideKick', type: 'normal', power: 30, hits: [[2, 1, 2]] },
  { anim: 'WingBeat', type: 'flying', power: 30, hits: [[1, 1, 1.8]], up: true },
  { anim: 'TalonDive', type: 'flying', power: 40, hits: [[1, 1, 2.6]] },
  { anim: 'KickFlurry', type: 'normal', power: 40, hits: [[1, 0.4, 0.6], [3, 0.6, 2.4]] },
  { anim: 'CloakOpen', type: 'ghost', cat: 'spec', power: 40, hits: [[1, 1, 3.6]], push: true, starts: pbDcShedsNight, fx: 'ghost', sfx: 'ghost' },
  { anim: 'QuillShot', type: 'grass', power: 30, hits: [[4, 1, 2.2]], push: true, reach: 60, starts: pbDcQuill, fx: 'leaf', sfx: 'slash' },
]; // prettier-ignore

PB_BASIC_ATTACKS['0724'] = { strikes: PB_DC_STRIKES, reach: 40, quick: { dodge: 'FadeAway', 'dash-in': 'Sprint', chase: 'Sprint' } };
