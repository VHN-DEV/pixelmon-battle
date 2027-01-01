// Engine patch 24-basic-attacks: a Pokémon whose sheet draws close combat (PB_BASIC_ATTACKS: Lugia's at the end of lugia.js, Mewtwo's in
// patch 54, Talonflame's in patch 55, Pikachu's in patch 56, Blastoise's in patch 59, Fennekin's in patch 60, Braixen's in patch
// 61, Delphox's in patch 64) fights up close with it between its moves.
//
// The engine gives every Pokémon a quick blow without a move (its "jab"), but only within 34 px of the foe's middle (a big Pokémon
// from its body's edge: patch 38), and never to a player's own Pokémon. These strike in the sheet's poses there too (pbBaJab), and have
// their own rule before it (pbBaMelee, asked each time one thinks), for whoever plays it, as long as it picks its moves itself:
//   beside the foe    it strikes now and then while a move is ready (as often as the engine's jab), at once while all are recharging;
//   away from it      in the pause after a move it may dash in and strike, the likelier the more of its moves are recharging (surely
//                     while all are), unless the foe is mid-move or it is nearly down itself.
// The strike is picked for the moment (pbBaPickStrike): by the foe's types, where each of the two is (in the air, on the ground),
// whether it needs room for its next move, and not the last one again. A strike deals what the engine's jab does, split over its hits.
// Its dash and its dodge are drawn in its own poses for them (pbBaQuick).

/** How near the foe a strike reaches, as the engine measures a blow's reach (its k1; its jab's is 32): a wing's or the tail's length. A
 *  Pokémon's own `reach` goes before it. */
const PB_BA_REACH = 60;
/** How far from the foe's middle it stands to strike, so that the wing or the tail meets the foe: this many times both their radii. */
const PB_BA_STAND = 1.35;
/** How fast it glides there while it strikes, px a tick. */
const PB_BA_GLIDE = 4;
/** It dashes in from no further than this, px, and not with less of its HP than this. */
const PB_BA_RUSH_FROM = 300;
const PB_BA_RUSH_MIN_HP = 0.25;
/** ... nor with a move ready in fewer ticks than this. */
const PB_BA_RUSH_PAUSE = 10;

/** The basic attacks and the poses of fighter `f`, if it has them (and they have loaded). */
function pbBaOf(f) {
  const own = PB_BASIC_ATTACKS[f.spec?.dex];
  return own && f.sp?.anims?.[own.strikes[0].anim] ? own : null;
}

/** How far fighter `f` strikes: the strike's own reach, its own, or everybody's. */
const pbBaReach = (f, strike) => strike?.reach || pbBaOf(f)?.reach || PB_BA_REACH;

/** The attack a strike lands as, for the engine's hit. */
const pbBaBlow = ({ type, cat = 'phys', power }) => ({ name: 'Strike', type, cat, power });

/**
 * The way it strikes: at the foe, but squarely sideways once the foe is more beside it than above or below. It stands a little lower than
 * the foe (pbBaStand), which up close to a small one would turn it to the sheet's slanted rows, where a blow is hard to make out.
 */
function pbBaAim(f, foe) {
  const way = Math.atan2(foe.y - f.y, foe.x - f.x);
  return Math.abs(Math.sin(way)) > Math.SQRT1_2 ? way : Math.cos(way) < 0 ? Math.PI : 0;
}

/**
 * Where it stands to strike the foe: beside it, as the sheet draws its blows sideways, and within its reach (a short one would not span a
 * giant's radius); nearer the viewer while flying, so as not to pass over it, and a touch nearer than a bigger one, whose picture would hide it.
 */
const pbBaStand = (f, foe) => ({
  x: foe.x + (f.x < foe.x ? -1 : 1) * Math.min((f.radius + foe.radius) * PB_BA_STAND, pbTouch(f, foe, pbBaReach(f)) - 3),
  y: foe.y + f.z * 0.7 + (foe.radius > f.radius ? 2 : 0),
});

/**
 * The strike for this moment, or null when none reaches the foe and can hurt it.
 * @param {boolean} needsRoom  whether its next move wants more distance
 * @param {number} [near]  how many times its reach a strike may be away (it glides the rest)
 */
function pbBaPickStrike(b, f, needsRoom, engine, near = 1) {
  const foe = f.opp, foeAbove = foe.z > f.z + 10;
  let best = null, bestScore = 0;
  for (const strike of pbBaOf(f).strikes) {
    if ((strike.air && !f.airborne) || (strike.ground && f.airborne)) continue;
    if (!engine.near(f, foe, pbBaReach(f, strike) * near) || engine.immune(pbBaBlow(strike), foe, f)) continue;
    const score =
      engine.effect(strike.type, foe.types) *
      b.rng.range(0.7, 1.3) *
      (strike.anim === f.pbLastStrike ? 0.3 : 1) *
      (strike.up && foeAbove ? 3 : 1) *
      (strike.push && needsRoom ? 1.6 : 1);
    if (score > bestScore) [best, bestScore] = [strike, score];
  }
  return best;
}

/**
 * A strike: it plays through, gliding beside the foe until its last hit (one with a reach of its own strikes from where it is); each
 * hit lands on its frame if the foe is in reach.
 */
function* pbBaStrike(b, f, strike, engine) {
  const blow = pbBaBlow(strike), { durations } = f.anim_(strike.anim), last = strike.hits[strike.hits.length - 1][0];
  const foe = f.opp;
  let landed = false;
  f.pbLastStrike = strike.anim;
  f.face(pbBaAim(f, foe));
  f.play(strike.anim);
  strike.starts?.(b, f, foe);
  for (let frame = 0; frame < durations.length; frame++) {
    const hit = strike.hits.find(([at]) => at === frame);
    if (hit) {
      strike.effect?.(b, f, foe, strike.hits.indexOf(hit));
      b.sfx(strike.sfx || 'slash', 0.35, f.x, strike.push ? 0.8 : 1.2);
      if (!foe.fainted && !foe.hidden && engine.near(f, foe, pbBaReach(f, strike))) {
        const heavy = frame === last;
        b.hit(f, foe, blow, { frac: hit[1], kb: hit[2], kbAng: f.ang, hitstop: heavy ? 5 : 3, shake: heavy ? 0.35 : 0.15, fx: strike.fx || 'spark' });
        landed = true;
      } else if (frame === last && !landed) b.miss(foe, blow);
    }
    for (let t = 0; t < durations[frame]; t++) {
      const to = pbBaStand(f, foe), far = Math.hypot(to.x - f.x, to.y - f.y);
      if (frame < last && far > 1 && !strike.reach) {
        const step = Math.min(1, PB_BA_GLIDE / far);
        f.x += (to.x - f.x) * step;
        f.y += (to.y - f.y) * step;
        f.face(pbBaAim(f, foe));
      }
      yield;
    }
  }
}

/** The engine's quick blow, `jab`: from a fighter with basic attacks, one of those if it reaches. */
function pbBaJab(b, f, jab, engine) {
  const strike = pbBaOf(f) && pbBaPickStrike(b, f, false, engine);
  return strike ? pbBaStrike(b, f, strike, engine) : jab;
}

/** Dashes up beside the foe, and strikes if it is still there. */
function* pbBaRush(b, f, engine) {
  const foe = f.opp, to = pbBaStand(f, foe), far = Math.hypot(to.x - f.x, to.y - f.y), len = Math.round(Math.min(34, Math.max(8, far / 6)));
  b.threat(f, foe, 'dash');
  // the engine's dash slows from its speed to a third of it: 0.675 of it on average
  yield* engine.dash(b, f, Math.atan2(to.y - f.y, to.x - f.x), { speed: far / (len * 0.675), len, exact: true, faceTarget: true });
  if (foe.fainted || foe.hidden || foe.underground) return;
  const strike = pbBaPickStrike(b, f, false, engine, 1.5);
  if (strike) yield* pbBaStrike(b, f, strike, engine);
}

/**
 * A fighter thinking of a basic attack, the foe `gap` away. `engine`: the engine's own functions (edits.js).
 * @returns {boolean} whether it started one
 */
function pbBaMelee(b, f, gap, engine) {
  const foe = f.opp, ai = f.ai, rng = b.rng;
  if (!pbBaOf(f) || foe.underground || b.tick < (ai.pbStrikeReady || 0)) return false;
  if (f.moves.length < 2) return false; // the player picks its moves: the engine leaves it only the picked one, or none
  const next = (ai.plan ||= engine.pick(f, ai.mode)); // its next move; null: they are all recharging
  const strike = pbBaPickStrike(b, f, !!next && next.range[0] > gap, engine);
  if (strike) {
    if (next && !rng.chance(0.12 + f.style.aggr * 0.08)) return false;
    ai.pbStrikeReady = b.tick + (next ? rng.int(50, 110) : rng.int(30, 60));
    engine.act(f, 'jab', pbBaStrike(b, f, strike, engine));
    return true;
  }
  if (engine.near(f, foe, pbBaReach(f))) return false; // beside it, with nothing that hurts it
  const used = f.lastUsed[f.lastMove?.name]; // when its last move began: one chance to dash in per move
  if (ai.pbPause !== used) {
    ai.pbPause = used;
    ai.pbRush = rng.chance(f.moves.filter((move) => !engine.ready(f, move)).length / f.moves.length);
  }
  if (next && !(ai.pbRush && b.tick < ai.nextAttack - PB_BA_RUSH_PAUSE)) return false;
  if (ai.pbWay?.way?.shoots) return false; // (77-ways-of-fighting: one that fights from afar stays there)
  if (gap > PB_BA_RUSH_FROM || f.hp < f.maxHp * PB_BA_RUSH_MIN_HP || (foe.action && foe.actionIsMove)) return false;
  ai.pbRush = false;
  ai.pbStrikeReady = b.tick + rng.int(40, 80);
  engine.act(f, 'jab', pbBaPosed(f, pbBaOf(f).quick['dash-in'], pbBaRush(b, f, engine))); // (as a 'dash-in' it would use up the player's dodge)
  return true;
}

/**
 * The engine's quick action `run` of kind `kind` ("dodge", "dash-in", ...) by fighter `f`, in its own way if it has one: a pose, or a
 * generator function given `f`, `run` and `blink` (the engine's FNa: its Pokémon that teleport play a dodge through it).
 */
function pbBaQuick(f, kind, run, blink) {
  const own = pbBaOf(f)?.quick[kind];
  return !own ? run : typeof own === 'function' ? own(f, run, blink) : pbBaPosed(f, own, run);
}

/** `run`, its first tick's anim replaced by `pose`. */
function* pbBaPosed(f, pose, run) {
  if (run.next().done) return;
  f.play(pose, { loop: true });
  yield;
  yield* run;
}
