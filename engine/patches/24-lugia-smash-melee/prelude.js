// Engine patch 24-lugia-smash-melee: Lugia's "Smash" skin (0249s, PB_LS_DEX of patch 21) fights up close with its sheet's basic
// attacks (sprites: tools/sprites/lugia-smash.js EXTRA).
//
// The engine gives every Pokémon a quick blow without a move (its "jab"), but only within 34 px of the foe's middle, where Lugia's
// own body keeps it out, and never to a player's own Pokémon. The skin has its own rule instead (pbLsMelee, asked each time it
// thinks, before the engine's jab), for whoever plays it, as long as it picks its moves itself:
//   beside the foe    it strikes now and then while a move is ready (as often as the engine's jab), at once while all are recharging;
//   away from it      in the pause after a move it may dash in and strike, the likelier the more of its moves are recharging (surely
//                     while all are), unless the foe is mid-move or it is nearly down itself.
// The strike is picked for the moment (pbLsPickStrike): by the foe's types, where each of the two is (in the air, on the ground),
// whether it needs room for its next move, and not the last one again. A strike deals what the engine's jab does, split over its hits.
// Its dash is drawn with the sheet's run, its dodge with the sheet's roll (pbLsQuick).

/** How near the foe a strike reaches, as the engine measures a blow's reach (its k1; its jab's is 32): a wing's or the tail's length. */
const PB_LS_STRIKE_REACH = 60;
/** How far from the foe's middle it stands to strike, so that the wing or the tail meets the foe: this many times both their radii. */
const PB_LS_STRIKE_STAND = 1.35;
/** How fast it glides there while it strikes, px a tick. */
const PB_LS_STRIKE_GLIDE = 4;
/** It dashes in from no further than this, px, and not with less of its HP than this. */
const PB_LS_RUSH_FROM = 300;
const PB_LS_RUSH_MIN_HP = 0.25;
/** ... nor with a move ready in fewer ticks than this. */
const PB_LS_RUSH_PAUSE = 10;

/**
 * The basic attacks: the anim, the blow's type and power, and its hits: [frame, share of the damage, knockback].
 * air / ground: only while Lugia is flying / standing; up: best against a foe above it; push: throws the foe back.
 */
const PB_LS_STRIKES = [
  { anim: 'WingCombo', type: 'normal', power: 40, hits: [[2, 0.3, 0.8], [6, 0.3, 0.8], [9, 0.4, 2.6]] },
  { anim: 'TailSweep', type: 'normal', power: 40, hits: [[5, 0.4, 0.8], [6, 0.6, 4]], push: true },
  { anim: 'LowHeadbutt', type: 'psychic', power: 30, hits: [[3, 1, 2.8]], ground: true },
  { anim: 'HeadWhip', type: 'psychic', power: 30, hits: [[3, 0.6, 0.8], [5, 0.4, 2.2]], ground: true, up: true },
  { anim: 'Somersault', type: 'normal', power: 40, hits: [[3, 0.3, 0.6], [5, 0.3, 0.6], [7, 0.4, 2.4]], air: true },
  { anim: 'TailThrust', type: 'dragon', power: 40, hits: [[7, 0.7, 0.8], [8, 0.3, 4]], air: true, push: true },
  { anim: 'TailDrop', type: 'normal', power: 40, hits: [[3, 0.5, 0.8], [4, 0.5, 2.6]], air: true },
];

/** The sheet's poses for the engine's quick actions. */
const PB_LS_QUICK_POSES = { dodge: 'Roll', 'dash-in': 'Run', chase: 'Run' };

/** The attack a strike lands as, for the engine's hit. */
const pbLsBlow = ({ type, power }) => ({ name: 'Strike', type, cat: 'phys', power });

/** Where it stands to strike the foe: beside it, as the sheet draws its blows sideways; nearer the viewer while flying, so as not to pass over it. */
const pbLsStand = (f, foe) => ({
  x: foe.x + (f.x < foe.x ? -1 : 1) * (f.radius + foe.radius) * PB_LS_STRIKE_STAND,
  y: foe.y + f.z * 0.7,
});

/** The strike for this moment, or null when none can hurt the foe. `needsRoom`: its next move wants more distance. */
function pbLsPickStrike(b, f, needsRoom, engine) {
  const foe = f.opp, foeAbove = foe.z > f.z + 10;
  let best = null, bestScore = 0;
  for (const strike of PB_LS_STRIKES) {
    if ((strike.air && !f.airborne) || (strike.ground && f.airborne) || engine.immune(pbLsBlow(strike), foe, f)) continue;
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

/** A strike: it plays through, gliding beside the foe until its last hit; each hit lands on its frame if the foe is in reach. */
function* pbLsStrike(b, f, strike, engine) {
  const blow = pbLsBlow(strike), { durations } = f.anim_(strike.anim), last = strike.hits[strike.hits.length - 1][0];
  const foe = f.opp, aim = () => Math.atan2(foe.y - f.y, foe.x - f.x);
  let landed = false;
  f.pbLastStrike = strike.anim;
  f.face(aim());
  f.play(strike.anim);
  for (let frame = 0; frame < durations.length; frame++) {
    const hit = strike.hits.find(([at]) => at === frame);
    if (hit) {
      b.sfx('slash', 0.35, f.x, strike.push ? 0.8 : 1.2);
      if (!foe.fainted && !foe.hidden && engine.near(f, foe, PB_LS_STRIKE_REACH)) {
        const heavy = frame === last;
        b.hit(f, foe, blow, { frac: hit[1], kb: hit[2], kbAng: f.ang, hitstop: heavy ? 5 : 3, shake: heavy ? 0.35 : 0.15, fx: 'spark' });
        landed = true;
      } else if (frame === last && !landed) b.miss(foe, blow);
    }
    for (let t = 0; t < durations[frame]; t++) {
      const to = pbLsStand(f, foe), far = Math.hypot(to.x - f.x, to.y - f.y);
      if (frame < last && far > 1) {
        const step = Math.min(1, PB_LS_STRIKE_GLIDE / far);
        f.x += (to.x - f.x) * step;
        f.y += (to.y - f.y) * step;
        f.face(aim());
      }
      yield;
    }
  }
}

/** Dashes up beside the foe, and strikes if it is still there. */
function* pbLsRush(b, f, engine) {
  const foe = f.opp, to = pbLsStand(f, foe), far = Math.hypot(to.x - f.x, to.y - f.y), len = Math.round(Math.min(34, Math.max(8, far / 6)));
  b.threat(f, foe, 'dash');
  // the engine's dash slows from its speed to a third of it: 0.675 of it on average
  yield* engine.dash(b, f, Math.atan2(to.y - f.y, to.x - f.x), { speed: far / (len * 0.675), len, faceTarget: true });
  if (foe.fainted || foe.hidden || foe.underground || !engine.near(f, foe, PB_LS_STRIKE_REACH * 1.5)) return; // (it glides the rest)
  const strike = pbLsPickStrike(b, f, false, engine);
  if (strike) yield* pbLsStrike(b, f, strike, engine);
}

/**
 * The skin thinking of a basic attack, the foe `gap` away. `engine`: the engine's own functions (edits.js).
 * @returns {boolean} whether it started one
 */
function pbLsMelee(b, f, gap, engine) {
  const foe = f.opp, ai = f.ai, rng = b.rng;
  if (f.spec?.dex !== PB_LS_DEX || foe.underground || b.tick < (ai.pbStrikeReady || 0)) return false;
  if (f.moves.length < 2) return false; // the player picks its moves: the engine leaves it only the picked one, or none
  const next = (ai.plan ||= engine.pick(f, ai.mode)); // its next move; null: they are all recharging
  if (engine.near(f, foe, PB_LS_STRIKE_REACH)) {
    if (next && !rng.chance(0.12 + f.style.aggr * 0.08)) return false;
    const strike = pbLsPickStrike(b, f, !!next && next.range[0] > gap, engine);
    if (!strike) return false;
    ai.pbStrikeReady = b.tick + (next ? rng.int(50, 110) : rng.int(30, 60));
    engine.act(f, 'jab', pbLsStrike(b, f, strike, engine));
    return true;
  }
  const used = f.lastUsed[f.lastMove?.name]; // when its last move began: one chance to dash in per move
  if (ai.pbPause !== used) {
    ai.pbPause = used;
    ai.pbRush = rng.chance(f.moves.filter((move) => !engine.ready(f, move)).length / f.moves.length);
  }
  if (next && !(ai.pbRush && b.tick < ai.nextAttack - PB_LS_RUSH_PAUSE)) return false;
  if (gap > PB_LS_RUSH_FROM || f.hp < f.maxHp * PB_LS_RUSH_MIN_HP || (foe.action && foe.actionIsMove)) return false;
  ai.pbRush = false;
  ai.pbStrikeReady = b.tick + rng.int(40, 80);
  engine.act(f, 'jab', pbLsPosed(f, 'Run', pbLsRush(b, f, engine))); // (as a 'dash-in' it would use up the player's dodge)
  return true;
}

/** The engine's quick action `run` of kind `kind` ("dodge", "dash-in", ...) by fighter `f`, in the sheet's pose for it if it has one. */
function pbLsQuick(f, kind, run) {
  const pose = f.spec?.dex === PB_LS_DEX && PB_LS_QUICK_POSES[kind];
  return pose ? pbLsPosed(f, pose, run) : run;
}

/** `run`, its first tick's anim replaced by `pose`. */
function* pbLsPosed(f, pose, run) {
  if (run.next().done) return;
  f.play(pose, { loop: true });
  yield;
  yield* run;
}
