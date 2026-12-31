// Engine patch 127-floragato-moves: Floragato's flower on its vine: Seed Bomb, and its basic attacks (what each shows: prelude.js).

/** The vine from its paw to the flower, hanging the lower the closer the flower is (`long`: how far it reaches when it is taut). */
function pbFlDrawVine(ctx, from, to, long) {
  const slack = Math.max(0, long - Math.hypot(to.x - from.x, to.y - from.y)) * 0.45;
  ctx.save();
  ctx.lineCap = 'round';
  for (const [colour, width] of [['#0f3d1c', 2.2], ['#2fae4a', 1]]) {
    ctx.strokeStyle = colour;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.quadraticCurveTo((from.x + to.x) / 2, (from.y + to.y) / 2 + slack, to.x, to.y);
    ctx.stroke();
  }
  ctx.restore();
} // prettier-ignore

/* ------------------------------------------------------------------------------------------------------------ Seed Bomb */

/** A seed of the engine's Seed Bomb in the air, `user`'s flower on its vine (edits.js: in place of the engine's own drawing). */
function pbFlDrawBomb(ctx, seed, user, glow) {
  if (!PB_FL_FX.ready) return;
  const at = { x: seed.x, y: seed.y - seed.z }, k = seed.big ? 0.95 : 0.7; // prettier-ignore
  const paw = user.pt(seed.j % 2 ? 'lh' : 'rh');
  pbFlDrawVine(ctx, paw, at, Math.hypot(at.x - paw.x, at.y - paw.y) * 1.3);
  glow(ctx, at.x, at.y, 20 * k, [255, 130, 160], 0.45);
  pbFxPieceAt(ctx, PB_FL_FX.flower.bud[0], at, k, { angle: seed.rot });
}

/** It bursts into rings of pink, and petals (in place of the engine's flash and the pieces of its shell). */
function pbFlBlooms(b, x, y, power) {
  pbFlBurst(b, 'bloom.ring', { x, y }, { k: 0.5 * power, ticks: 7, grow: 0.3 });
  pbMcScatters(b, { x, y }, PB_FL_STOPS.petal, Math.round(9 * power), 3.2);
}

/** The engine's Seed Bomb: its paw goes back with the flower, and flings it, four times. */
function* pbFlSeedBomb(b, user, target, move, { plain }) {
  user.pbFlowers = true;
  try {
    yield* pbTfActed(user, plain, ({ pose, since }) => {
      if (pose === 'Charge') pbLsHold(user, 'Strike', 1);
      else pbLsHold(user, 'Strike', since < 2 ? 3 : since < 4 ? 4 : Math.min(7, 5 + Math.floor((since - 4) / 3)));
    });
  } finally {
    user.pbFlowers = false;
  }
}
pbFlSeedBomb.pbOwnSize = false; // (the engine's playing)
pbFlSeedBomb.drawnFlat = true;

/* -------------------------------------------------------------------------------------------------------- basic attacks */

/** How far its flower goes on its vine, px. */
const PB_FL_VINE = 66;

/** The flower goes out to the foe on its vine, and back, like a yo-yo (over its Strike pose, that has it in the paw before and after). */
function pbFlYoyo(b, f, foe) {
  const LEAVES = 8, OUT = 3, STAYS = 3, BACK = 4; // prettier-ignore
  b.sfx('whirl', 0.3, f.x, 1.7);
  pbFlVisual(b, {
    layer: 'top',
    life: LEAVES + OUT + STAYS + BACK,
    draw: (ctx, t, age, { flower }) => {
      if (f.hidden || f.anim !== 'Strike') return;
      const since = age - LEAVES, u = since < OUT ? since / OUT : 1 - (since - OUT - STAYS) / BACK; // prettier-ignore
      if (since < 0) return;
      const from = f.pt('rh'), body = pbLmBody(foe), way = Math.atan2(body.y - from.y, body.x - from.x); // prettier-ignore
      const long = Math.min(PB_FL_VINE + foe.radius, Math.max(12, Math.hypot(body.x - from.x, body.y - from.y) - foe.radius * 0.5)), far = long * Math.min(1, u); // prettier-ignore
      const at = { x: from.x + Math.cos(way) * far, y: from.y + Math.sin(way) * far };
      pbFlDrawVine(ctx, from, at, long);
      pbFxPieceAt(ctx, flower.bud[0], at, pbFlSize(f) * 1.1, { angle: age * 0.8 });
    },
  });
}

/** The flower goes round it on its vine as it turns. */
function pbFlSwings(b, f) {
  const start = f.ang - Math.PI * 1.2, way = Math.cos(f.ang) < 0 ? -1 : 1; // prettier-ignore
  b.sfx('whirl', 0.35, f.x, 1.4);
  const half = (isBehind) =>
    pbFlVisual(b, {
      layer: 'depth',
      y: () => f.y + (isBehind ? -1 : 1),
      life: 18,
      draw: (ctx, t, age, { flower }) => {
        const a = start + way * age * 0.42, long = 34 * f.scale * Math.min(1, age / 5, (18 - age) / 4); // prettier-ignore
        if (f.hidden || f.anim !== 'Swing' || Math.sin(a) < 0 !== isBehind) return;
        const from = pbLmBody(f), at = { x: from.x + Math.cos(a) * long, y: from.y + Math.sin(a) * long * 0.45 }; // prettier-ignore
        pbFlDrawVine(ctx, from, at, long);
        pbFxPieceAt(ctx, flower.bud[0], at, pbFlSize(f) * 1.1, { angle: a });
      },
    });
  half(true);
  half(false);
}

/** (What each field says: patch 24, PB_LS_STRIKES.) */
const PB_FL_STRIKES = [
  { anim: 'Strike', type: 'grass', power: 30, hits: [[4, 1, 2]], reach: PB_FL_VINE, starts: pbFlYoyo },
  { anim: 'Attack', type: 'normal', power: 30, hits: [[4, 1, 2]] },
  { anim: 'Swing', type: 'grass', power: 40, hits: [[5, 1, 2.8]], push: true, starts: pbFlSwings },
]; // prettier-ignore
PB_BASIC_ATTACKS['0907'] = { strikes: PB_FL_STRIKES, reach: 36, quick: { 'dash-in': 'Walk' } };
