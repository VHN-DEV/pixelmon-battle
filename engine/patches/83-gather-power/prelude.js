// Engine patch 83-gather-power: one that is about to lose runs from its foe until its strongest attack is back, then turns round with it.
//
// It buys time: until the attack's cooldown is over and, where battles have energy (74-energy), until there is enough for it. The attack
// then hits as hard as it always does, and nobody runs faster than in any other chase (80-lively-pace); the foe is after it to not let it
// have that time (pbWayToFight). Each Pokémon does it once a battle, with a quarter of its HP or less, when its foe is clearly better off
// and nothing it has ready comes near the attack it waits for. The computer's do it, and the player's on Auto; it still dodges, guards and
// dives meanwhile, and stops as soon as the player gives it an order.
// Light in the colour of the attack's type streams into the Pokémon and grows round it; a flash says that the attack is back.

const PB_GATHER = {
  /** It does with this part of its HP or less, if its foe has so much more left, as a part of its own. */
  low: 0.25,
  behind: 0.1,
  /** It waits so many ticks for the attack, at least and at most, and only if what is ready does less than this part of it. */
  waits: [40, 240],
  instead: 0.7,
  /** How often it thinks of it, by the level of its seat (1 to 6), and one that fights for the player; else again after so many ticks. */
  sees: [0, 0.2, 0.4, 0.6, 0.75, 0.9, 1],
  seesForPlayer: 0.8,
  asks: 90,
  /** Once the attack is back it has so many ticks to land it; after them it fights on as before. */
  strikes: 240,
};
/** Attacks that fell their user: nobody runs for its life to use one. */
const PB_LAST_ACTS = new Set(['Explosion', 'Final Gambit', 'Misty Explosion', 'Self-Destruct']);

/** The attack it waits for: { move, takes, waits }, the one that does most to this foe and is not forbidden now, or undefined. */
function pbStrongestOf(b, f, foe) {
  let best;
  for (const move of f.pbMoves || f.moves) {
    if (!(move.power > 0) || PB_LAST_ACTS.has(move.name) || TI1(move, foe, f) || P90(b, f, move) || b.aiBlock12?.(f, move)) continue;
    const takes = pbTakes(f, foe, move);
    if (!best || takes > best.takes) best = { move, takes, waits: pbReadyIn(f, move) };
  }
  return best;
}

/** Whether it runs from its foe until the attack is back. */
const pbRunsToGather = (b, f) => !!f.pbGathers && !f.pbGathers.isReady && !pbIsTold(b, f);

/** How much of the wait is over, 0-1. (Energy it spends on a Guard meanwhile makes it longer.) */
const pbGathered = (f, { move, whole, isReady }) => (isReady ? 1 : Math.max(0, Math.min(1, 1 - pbReadyIn(f, move) / whole)));

/** Whether it begins now: { move, waits }, or undefined. */
function pbWantsToGather(b, f, foe) {
  const { low, behind, waits, instead, sees, seesForPlayer, asks } = PB_GATHER,
    share = f.hp / f.maxHp;
  if (b.phase !== 'fight' || f.pbHasGathered || share > low || foe.hp / foe.maxHp < share + behind) return;
  if (f.hidden || f.fainted || f.status === 'slp' || f.spec.soar || foe.hidden || foe.fainted) return;
  if (pbIsTold(b, f) || b.tick < (f.ai.pbGatherAsks || 0) || pbGap(f, foe) > PB_WAYS.fights || pbIsBold(b, f)) return;
  const best = pbStrongestOf(b, f, foe),
    { best: now } = pbMightOf(f, foe);
  if (!best || best.waits < waits[0] || best.waits > waits[1] || now >= 1 || now > best.takes * instead) return;
  f.ai.pbGatherAsks = b.tick + asks;
  if (b.rng.chance(pbSeatChance(b, f, sees, seesForPlayer))) return best;
}

/** Each time it thinks: whether it begins, holds its attacks, or has the one it waited for back. */
function pbThinksOfGathering(b, f) {
  const { ai, opp: foe } = f;
  if (!b.rk || !xGa(b, f) || !foe) return;
  if (!f.pbGathers) {
    const best = pbWantsToGather(b, f, foe);
    if (!best) return;
    const { move, waits } = best;
    f.pbHasGathered = true;
    f.pbGathers = { move, since: b.tick, whole: waits, until: b.tick + waits + PB_GATHER.strikes, isReady: false };
    pbShowGathering(b, f, f.pbGathers);
    return;
  }
  const { since, until } = f.pbGathers,
    move = f.moves.find(({ name }) => name === f.pbGathers.move.name); // (another one of that name after a change of form)
  if (!move || f.lastUsed[move.name] >= since || b.tick > until || TI1(move, foe, f) || pbIsTold(b, f)) {
    f.pbGathers = null;
    return;
  }
  if (!f.pbGathers.isReady && pbReadyIn(f, move) <= 0) {
    f.pbGathers.isReady = true;
    ai.pbWay = null; // (it sizes the duel up again, with the attack it has now)
    if (ai.pbChase) ai.pbChase.until = b.tick;
  }
  if (f.pbGathers.isReady) {
    ai.plan = move;
    ai.nextAttack = Math.min(ai.nextAttack, b.tick);
    ai.jabReady = Math.max(ai.jabReady || 0, b.tick + 2); // (no quick blow in its place)
  } else for (const wait of ['nextAttack', 'jabReady', 'chaseReady']) ai[wait] = Math.max(ai[wait] || 0, b.tick + 2);
}

/** Its way of fighting meanwhile (pbSizesUp): away from its foe, out of reach. */
function pbGathersAway(b, f, foe) {
  const way = { name: 'away', reach: pbMightOf(foe, f).reach, own: 90, isInDanger: true };
  f.ai.pbWay = { foe, isSpent: true, until: b.tick, way };
  return way;
}

const PB_GATHER_LOOK = {
  /** The light flares up behind its body in its own shape: [so much wider, so much taller, how bright, how pale], when all of it is there;
   *  behind one taller than `tall` px no further than behind that one. */
  tall: 60,
  flares: [
    [0.34, 0.55, 0.4, 0],
    [0.2, 0.3, 0.6, 0.25],
    [0.09, 0.12, 0.8, 0.6],
  ],
  /** Motes stream into it from so far away, px beside its radius, and sparks rise off it: one every so many ticks, at first and at last. */
  motes: { from: [30, 52], every: [4, 1], lasts: [14, 22] },
  sparks: { every: [9, 3], lasts: [14, 24] },
  /** Its sound comes again after so many ticks, higher each time as it fills up. */
  hums: 38,
};

/** The look of it, as long as it gathers and until it lets its attack go. */
function pbShowGathering(b, f, gathers) {
  const { tall, flares, motes, sparks, hums } = PB_GATHER_LOOK,
    { move, since } = gathers,
    { vrng } = b,
    rgb = pbCmTypeRgb(move.type),
    pale = pbCmLighten(rgb, 0.55),
    drawnIn = [
      [0, rgb, 0],
      [0.3, rgb, 0.9],
      [1, pale, 1],
    ],
    rising = [
      [0, pale, 1],
      [0.5, rgb, 0.8],
      [1, rgb, 0],
    ],
    isDue = (age, [first, last], k) => age % Math.round(first + (last - first) * k) === 0,
    isOver = () => f.pbGathers !== gathers || f.fainted || !xGa(b, f) || f.lastUsed[move.name] >= since;
  let wasReady = false;
  const { x: overX, y: overY } = O(f);
  b.text(overX, overY - Math.max(44, f.bodyH * 0.5 + 14), 'BUYING TIME!', { kind: 'status', color: `rgb(${pale})`, life: 60 });
  b.visual({
    layer: 'ground',
    owner: 'arena', // (what is its own is gone when an attack of its breaks off)
    draw(ctx) {
      if (isOver() || f.hidden || f.underground) return;
      const k = pbGathered(f, gathers),
        size = f.radius * 1.5 + 10;
      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.scale(1, 0.55);
      B(ctx, 0, 0, size * (1.3 + 0.7 * k), rgb, 0.35 + 0.4 * k);
      // how much there is of it: a ring at its feet that closes
      for (const [width, color] of [
        [4.5, 'rgba(12, 14, 28, 0.45)'],
        [2.5, `rgb(${pale})`],
      ]) {
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.beginPath();
        ctx.arc(0, 0, size, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k);
        ctx.stroke();
      }
      ctx.restore();
    },
    update() {
      if (isOver()) {
        if (f.pbGathers === gathers) f.pbGathers = null; // (its attack is on its way, or it was called back, or is down)
        return true;
      }
      if (f.hidden || f.underground) return false;
      const age = b.tick - since,
        k = pbGathered(f, gathers),
        slim = Math.min(1, tall / f.bodyH);
      if (gathers.isReady && !wasReady) {
        wasReady = true;
        b.glint(f);
        b.sfx('lc45d_surge', 0.9, f.x, 1.3);
      } else if (!gathers.isReady && age % hums === 0) b.sfx('beam_charge', 0.35 + 0.35 * k, f.x, 0.8 + 0.6 * k);
      if (age % 2 === 0)
        for (const [wider, taller, bright, white] of flares)
          f.afterimage(pbCmLighten(rgb, white), 3, {
            sx: f.sx * f.scale * (1 + slim * wider * (0.4 + 0.6 * k)),
            sy: f.sy * f.scale * (1 + slim * taller * (0.35 + 0.65 * k) * vrng.range(0.6, 1.15)),
            alpha0: bright * (0.55 + 0.45 * k),
            tintA: 1,
          });
      const { x, y } = O(f);
      if (!gathers.isReady && isDue(age, motes.every, k)) {
        const ang = vrng.range(0, Math.PI * 2),
          far = f.radius + vrng.range(...motes.from),
          life = vrng.int(...motes.lasts),
          [dx, dy] = [Math.cos(ang) * far, Math.sin(ang) * far * 0.8];
        b.fx.add({
          ...{ x: x + dx, y: y + dy, vx: f.mvx - dx / life, vy: f.mvy - dy / life },
          ...{ life, size: 2.6 + 1.6 * k, size1: 1.2, stops: drawnIn, glow: 0.5 },
        });
      }
      if (isDue(age, sparks.every, k))
        b.fx.add({
          ...{ x: f.x + vrng.range(-1, 1) * f.radius, y: f.y - vrng.range(0, 0.6) * f.bodyH - (f.z || 0), vy: -vrng.range(1, 2.2) },
          ...{ life: vrng.int(...sparks.lasts), size: vrng.range(1.6, 3), size1: 0.6, stops: rising, shape: 'px', glow: 0.6 },
        });
      return false;
    },
  });
}
