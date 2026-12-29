// Engine patch 38-size-logic: how far a Pokémon walks, reaches, dodges and is thrown follows its size.
//
// Patch 02 draws every Pokémon at its real height, but the engine moved them all alike: Pikachu's step carried it as far as
// Wailord's, a beam reached 160 px from the middle of either, and a dodge of 34 px did not clear a giant's own body. Here:
//   steps    a big Pokémon takes long, slow ones and a small one short, quick ones (pbStepOf); it also gets on a little faster or
//            slower (pbPaceOf), little enough that the Speed stat still decides who is the faster;
//   reach    a move's range is counted from the edge of the bodies, not from their middles (pbSpan), and grows a little with its
//            user (pbReachOf), but for the attacks drawn to a set distance (moves.js); a shot reaches 180 px whoever fires it (PB_SHOTS); small ones have to come closer to touch each other (pbTouch);
//   dodges   and dashes are short and quick for a small one, long enough to get out of the way for a big one, which dodges less;
//   blows    throw a very light Pokémon further (PB_LIGHT_KNOCKBACK); the engine already throws a heavy one less.
// All of it is measured against a Pokémon of 1.7 m, for which nothing changes. The edits (edits.js) call these where the engine
// sets a fighter's speed, builds its moves, measures a distance, dashes and hits.

/** The height, px, the engine's own speeds and ranges suit: 1.7 m. */
const PB_USUAL_PX = 36;
/** The body radius, px, of a Pokémon about that tall. */
const PB_USUAL_RADIUS = 11;
/** Two bodies touch at this share of their radii (the engine's physics). */
const PB_TOUCH_SHARE = 0.8;
/** Two small bodies whose radii add up to less than this have to come closer than others to strike, by this share of what is missing. */
const PB_SMALL_PAIR = 22;
const PB_SMALL_PAIR_SHARE = 0.6;
/** ... but never closer than this, px: the engine keeps two bodies 18 px apart. */
const PB_CLOSEST_TOUCH = 21;
/** A shot gets that much further than its foe or its range, px. */
const PB_SHOT_SPARE = 10;
/** How much further a blow throws a Pokémon of up to so many kg. */
const PB_LIGHT_KNOCKBACK = [
  [5, 1.3],
  [10, 1.2],
  [20, 1.1],
];

/**
 * A factor that grows with a Pokémon's drawn height, 1 for one of 1.7 m.
 * @param {object} spec  its species entry: dex, rkGiant
 * @param {number} power  how fast it grows: 1 would be in proportion to the height
 * @param {number} least  its value for the smallest
 * @param {number} most  its value for the tallest
 */
function pbBySize(spec, power, least, most) {
  const metres = pbDrawnMetres(spec?.dex);
  if (!metres) return 1;
  return Math.min(most, Math.max(least, ((pbHeightPx(metres) * (spec.rkGiant || 1)) / PB_USUAL_PX) ** power));
}

/** How many times the usual speed it gets on at, and the usual range its moves reach. */
const pbPaceOf = (spec) => pbBySize(spec, 1 / 4, 0.85, 1.5);
/** How many times longer than usual one step of its lasts. */
const pbStepOf = (spec) => pbBySize(spec, 1 / 3, 0.6, 2.2);

/** How much further than a usual body's its own keeps others away, px: what a range counted from its edge adds to one from its middle. */
const pbSpan = (body) => PB_TOUCH_SHARE * Math.max(0, (body?.radius || 0) - PB_USUAL_RADIUS);

/** The distance from fighter f to its foe as a move's range counts it: to the foe's edge. */
const pbGap = (f, foe) => Math.hypot(foe.x - f.x, foe.y - f.y) - pbSpan(foe);

/** A copy of a move with another range (its other fields, and the class it may have, kept). */
const pbWithRange = (move, range) => Object.assign(Object.create(Object.getPrototypeOf(move)), move, { range });

/**
 * The moves of a species as it uses them: their range from its body's edge, times its pace; a move that may be used from anywhere
 * near (0) still may. The move as it was is kept in pbPlain, for one that copies it (Sketch).
 * @param {object} spec  its species entry, with its moves
 * @returns {object[]} its moves, those whose range changes copied
 */
function pbReachOf(spec) {
  const pace = pbPaceOf(spec),
    span = pbSpan(pbSizeOf(spec)),
    isBig = pace > 1 || span > 0;
  return spec.moves.map((move) => {
    const size = pbEffectScale(spec, move);
    // (one drawn to a set distance covers more ground if it grows with its user)
    const isSet = isBig && move.pbFixedReach && size === 1,
      least = pbIsShot(move) ? PB_SHOT_LEAST : 0;
    if (!move.range || (isSet && move.range[1] >= least)) return move;
    const [near, far] = move.range,
      reach = isSet ? 1 : size === 1 ? pace : Math.min(pace, size);
    return Object.assign(pbWithRange(move, [near && near * Math.min(1, reach) + span, Math.max(far * reach, least) + span]), {
      pbPlain: move,
    });
  });
}

/** Marks the attacks of PB_FIXED_REACH and PB_DRAWN_TO (moves.js); copies of a move keep the mark. moveOf: the engine's own, a move by its pool id. */
function pbMarkFixedReach(moveOf) {
  for (const id of PB_FIXED_REACH) {
    const move = moveOf(id);
    if (move) move.pbFixedReach = true;
  }
  for (const id in PB_DRAWN_TO) {
    const move = moveOf(id);
    if (move) move.pbDrawnTo = PB_DRAWN_TO[id];
  }
}

/**
 * From how far, by pbGap, a fighter uses `move` on `foe`. An attack drawn to a set distance does not reach further to a big foe, so it
 * goes nearer first; not nearer than the middle of its range, for a short blow lands from there on any body.
 */
function pbFarOn(move, foe) {
  const [near, far] = move.range;
  return move.pbFixedReach ? Math.max((near + far) / 2, far - pbSpan(foe)) : far;
}

/** A move about to be used on `foe`: it reaches that much further to a big one, whose edge is nearer than its middle. */
function pbAimedAt(move, foe) {
  const span = move.range && foe ? pbSpan(foe) : 0;
  return span ? pbWithRange(move, [move.range[0], move.range[1] + span]) : move;
}

/**
 * How long a beam of fighter f may get, whose move asks for `length`: a big one's in proportion, and a shot's (PB_SHOTS) as far as that
 * reaches, for many are drawn to the shorter range the engine gave them.
 */
function pbBeamLength(b, f, length) {
  if (!b.rk || !f) return length;
  const move = f.lastMove,
    foe = pbTargetOf(f),
    span = foe ? pbSpan({ radius: foe.radius * pbSpace }) : 0,
    shot = pbIsShot(move) ? (move.range[1] + span) / pbSpace + PB_SHOT_SPARE : 0;
  return Math.max(length * (pbSpace === 1 ? Math.max(1, pbPaceOf(f.spec)) : 1), shot);
}

/** How near two fighters have to be for a blow whose reach is `reach` px between two of the usual size (the engine's k1). */
function pbTouch(f, foe, reach) {
  const radii = f.radius + foe.radius;
  if (radii >= PB_SMALL_PAIR) return reach + Math.max(0, radii - 25);
  return Math.max(Math.min(reach, PB_CLOSEST_TOUCH / pbSpace), reach - (PB_SMALL_PAIR - radii) * PB_SMALL_PAIR_SHARE);
}

/**
 * The engine's dash (a dodge, a hop, a dash in or out) for the size of who makes it: a small one's is shorter in time, a big one's
 * both faster and longer.
 * @param {{ speed?: number, len?: number, exact?: boolean }} dash  px a tick and ticks; exact: it goes to a given spot, leave it so
 * @returns {number[]} [speed, len]
 */
function pbDashOf(b, f, { speed = 4.6, len = 11, exact }) {
  const size = !b.rk || exact || pbSpace !== 1 ? 1 : pbBySize(f.spec, 1 / 2, 0.65, 2.2);
  return size < 1 ? [speed, Math.round(len * size)] : [speed * Math.sqrt(size), Math.round(len * Math.sqrt(size))];
}

/** How much further than usual a blow throws a Pokémon of `weight` kg (0: unknown). */
const pbLightKnockback = (weight) => (weight > 0 && PB_LIGHT_KNOCKBACK.find(([kg]) => weight <= kg)?.[1]) || 1;

/**
 * The way a fighter turns when a move asks it to face `angle`. A beam leaves its mouth, which on a giant is high up and far ahead:
 * aimed at a small foe close by it points almost straight down, and turning that way would bring the mouth, and the beam with it,
 * somewhere else. So a fighter whose own beam slopes away from its foe keeps facing the foe over the ground.
 */
function pbFacing(f, angle) {
  const foe = pbTargetOf(f);
  if (!foe || !f.b.beams?.some((beam) => beam.alive && beam.owner === f && beam.ang === angle)) return angle;
  const ground = Math.atan2(foe.y - f.y, foe.x - f.x);
  return Math.cos(angle - ground) < Math.cos(Math.PI / 8) ? ground : angle;
}
