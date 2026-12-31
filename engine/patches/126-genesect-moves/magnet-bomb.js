// Engine patch 126-genesect-moves: Magnet Bomb, which the engine lacked: steel, 60, and it cannot miss, as in the games. Three steel balls
// fly round to the target from three sides and stick to it, glowing blue as Magnezone's do in the anime; then the field between them closes on
// it in rays, and they go off. Genesect shoots them from its cannon; who has none, from where its shots leave it.
//
// A hidden species, pbGenesectMoves, holds it; move pools name it (tools/species/add-engine-moves.js).

const PB_GN_FIELD = { light: [110, 180, 255], stops: [[0, [255, 255, 255], 1], [0.4, [190, 230, 255], 1], [0.8, [72, 150, 246], 0.95], [1, [30, 70, 180], 0]] }; // prettier-ignore

/** Where ball `n` sticks to fighter `f`: ahead of its body, at its back, on its head. */
function pbGnSpot(f, n) {
  const { x, y } = pbLmBody(f), a = [2.6, 0.5, 4.5][n]; // prettier-ignore
  return { x: x + Math.cos(a) * f.radius * 0.75, y: y + Math.sin(a) * f.bodyH * 0.32 };
}

function* pbMagnetBomb(b, user, target, move, { glow }) {
  const BOMBS = 3, FIRST = 14, EVERY = 6, SPEED = 6.5, CLOSES = 26, size = Math.max(0.6, pbGnSize(user) * 1.3); // prettier-ignore
  const wide = Math.max(target.radius * 1.9, target.bodyH * 0.8, 22) / 52, bombs = []; // (how many times the sheet's size the field is)
  const from = (facing) => (user.sp?.anims?.ShootsMagnet ? pbGnMuzzle(user) : pbLmOrbAtMouth(user, facing, 5 * size, false));
  let facing = pbLmAngle(user, target), closes = 0, dealt = 0; // prettier-ignore
  const visual = pbGnVisual(b, {
    layer: 'top',
    draw: (ctx, t, age, { magnet }) => {
      if (closes && !target.hidden) pbFxPieceAt(ctx, pbFxOnce(magnet.ring.slice(0, 6), closes), pbLmBody(target), wide, { alpha: 0.9 });
      bombs.forEach((p, n) => {
        const { x, y } = p.isStuck ? pbGnSpot(target, n) : p;
        glow(ctx, x, y, 15 * size * (1 + closes), PB_GN_FIELD.light, 0.6);
        // (a ring of light round each as it flies; stuck, it flares up faster and faster)
        const isLit = !p.isStuck || (closes ? Math.sin(closes * closes * 60) > 0 : t % 8 < 4);
        pbFxPieceAt(ctx, isLit ? magnet.ring[7] : magnet.bomb[0], { x, y }, size);
      });
    },
  });
  try {
    b.sfx('st27pc2_steel_lock', 0.6, user.x, 1.1);
    for (let i = 0; i < FIRST; i++) {
      facing = pbLmTurnTo(user, target, facing, 0.3);
      pbGgPlay(user, 'ShootsMagnet', i, 0, 2, 5);
      pbLmInflow(b, from(facing), PB_GN_FIELD.stops, { near: 10, far: 24 });
      yield;
    }
    b.threat(user, target, 'proj');
    // One after another they leave it, spread out, and swing round to the target...
    for (let i = 0; i < 90 && (bombs.length < BOMBS || bombs.some((p) => !p.isStuck)); i++) {
      facing = pbLmTurnTo(user, target, facing, 0.1);
      const n = i / EVERY;
      if (n < BOMBS && i % EVERY === 0) {
        const at = from(facing);
        bombs.push({ ...at, way: facing + [-0.9, 0.9, -0.2][n], gone: 0, isStuck: false });
        b.sfx('lg13r3b_cannon_blast', 0.45, user.x, 1.6 + 0.1 * n);
        pbLmSparks(b, at, PB_GN_FIELD.stops, 5, [1, 3]);
      }
      pbGgPlay(user, 'ShootsMagnet', i, 3, 6, EVERY - 1);
      bombs.forEach((p, m) => {
        if (p.isStuck) return;
        const to = pbGnSpot(target, m), left = pbLmDistance(p, to);
        p.way += pbLmWrap(pbLmAngle(p, to) - p.way) * Math.min(1, 0.08 + p.gone++ * 0.02);
        p.x += Math.cos(p.way) * Math.min(SPEED, left);
        p.y += Math.sin(p.way) * Math.min(SPEED, left);
        if (p.gone % 2) pbLmInflow(b, p, PB_GN_FIELD.stops, { near: 1, far: 5, life: 10, size: [1, 2] });
        if (left > SPEED || !pbLmCanHit(target)) return;
        p.isStuck = true;
        b.sfx('at32md_id_clang', 0.5, target.x, 1.5 + 0.15 * m);
        pbLmSparks(b, to, PB_GN_FIELD.stops, 6, [1, 3]);
      });
      yield;
    }
    // ... stick to it, and draw together...
    b.sfx('elec_charge', 0.6, target.x, 0.8);
    for (let i = 0; i < CLOSES && bombs.every((p) => p.isStuck) && !target.fainted; i++) {
      closes = (i + 1) / CLOSES;
      pbGgPlay(user, 'LowersCannon', i, 0, 2, 9);
      yield;
    }
    // ... and go off.
    if (closes === 1 && pbLmCanHit(target)) {
      const at = pbLmBody(target);
      dealt = b.hit(user, target, move, { frac: 1, kb: 3, kbAng: facing, hitstop: 12, shake: 0.9, punch: 0.2, fx: 'spark', sureHit: true, burst: false, impact: true }) || 0;
      pbGnBurst(b, 'magnet.pulse', at, { k: wide * 1.15, ticks: 3, from: 2 });
      pbLmBurst(b, target, { stops: PB_GN_FIELD.stops, count: 24, ring: 52, flash: PB_GN_FIELD.light });
      b.sfx('explosion', 0.55, at.x, 1.35);
    }
    bombs.length = closes = 0;
    if (!dealt) b.miss(target, move);
    pbTfRest(user);
    for (let i = 0; i < 12; i++) yield;
  } finally {
    visual.dead = true;
    user.freezeFrame = null;
  }
} // prettier-ignore

/**
 * Adds the hidden species pbGenesectMoves, the holder of the move, to the species table (as pbLugiaMoves: patch 21).
 * @param {object} table  the engine's species table
 * @param {{glow: Function}} helpers  the engine's glow
 */
function pbAddGenesectMoves(table, helpers) {
  const base = table.bisharp;
  if (!base) throw new Error('pbGenesectMoves: no bisharp to base the move holder on');
  const magnetBomb = {
    name: 'Magnet Bomb',
    type: 'steel',
    cat: 'phys',
    power: 60,
    range: [30, 200],
    cooldown: 150,
    sureHit: true,
    pbOwnSize: true, // (drawn to size already: patch 39)
    *run(b, user, target) {
      yield* pbMagnetBomb(b, user, target, this, helpers);
    },
  };
  table.pbGenesectMoves = { ...base, moves: [magnetBomb], locked: true, held: true, mega: undefined, megaAlt: undefined };
}
