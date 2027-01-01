// Engine patch 57-elements: how the computer uses the walls (walls.js), its own or its foe's, and the rocks and trees of the arenas
// (82-arena-things).
//
// A Pokémon at which fire or water is coming runs behind a wall that is near enough and strong enough, holds still there until it is over,
// and meanwhile shoots what goes over the wall or through it; behind a rock, a block of ice or a tree from any shot it stops. It counts how
// much the wall still takes: just before it breaks, or when it has broken, it leaps out of the way. Between moves it stays near a wall if its
// foe has fire or water that hurts it badly; one that fights from afar waits behind a rock for its turn (77-ways-of-fighting asks
// pbNearestCover), and steps out from behind it to shoot, or round one its foe hides behind (pbStepsOut). The engine's thinking (jue) asks
// pbCoverPlan first, and pbKeepNear for its steps. Whom the player steers does none of it.

const PB_COVER = {
  /** So far it runs to a wall, battle units: from a shot, and from a wave, which takes its time. */
  reach: { shot: 80, wave: 150 },
  /** It stands so far behind the wall. */
  behind: 8,
  /** It trusts a wall that takes so many more touches like the last one. */
  touches: 2.5,
  /** So many ticks after the last touch it is over, whatever its user still does. */
  over: 20,
  /** Its dash: so far a tick at first (DB slows it down: over the whole way about two thirds), at least and at most so many ticks. */
  speed: 4.8,
  ticks: [6, 22],
  /** It dashes no shorter way than this, battle units, and runs so many times as fast as it walks. */
  leastDash: 14,
  runs: 1.7,
  /** Between moves: a wall so near draws it, so strongly beside its other steps, if it has less than this part of its HP or is weak to it. */
  near: 130,
  draws: 1.6,
  hurt: 0.4,
  /** It steps aside from what stands in the way of its shot, for so many ticks at most; then it shoots at it, or chooses another move. */
  steps: 45,
};

/** The shot a foe is sending at a Pokémon that a wall or a rock would stop: { user, move, wave: Surf's, once it runs }, or undefined. */
function pbDangerTo(b, f) {
  for (const user of b.fighters) {
    if (!user?.action || !user.actionIsMove || user.side === f.side) continue;
    const move = pbOrbMove(user);
    if ((pbFliesLow(move) || pbFliesStraight(move)) && !user.melee && pbTargetOf(user) === f) return { user, move };
    if (move.name !== 'Surf') continue;
    const frost = b.pbWaves?.find((one) => one.user === user && !one.wave.dead && !one.S.ice);
    if (frost?.placeOf(f.x, f.y).ahead > 0) return { user, move, wave: frost.wave.wave14 };
  }
}

/** The wall a Pokémon at a spot has between itself and a danger, or undefined. */
function pbWallBefore(b, { user, move, wave }, at) {
  if (!wave) return pbCoverOf(b, user, at, move)?.wall;
  return b.pbWalls?.walls.find((wall) => {
    const [dx, dy] = [at.x - wall.x, at.y - wall.y],
      past = (dx * wave.ux + dy * wave.uy) / PB_WALL.lee;
    return wall.stands() && past > 0 && past < 1 && Math.abs(dx * wave.nx + dy * wave.ny) < wall.wideAcross(wave) * (1 - past) - 4;
  });
}

/** Whether a Pokémon need not guard against this foe: a wall stands between them, or it is leaping aside as the wall breaks. */
function pbNeedsNoGuard(b, f, foe) {
  const danger = pbDangerTo(b, f);
  return danger?.user === foe && (b.tick < f.ai.pbLeapsTill || !!pbWallBefore(b, danger, f));
}

/** Whether a wall takes what is coming, or at least the next few touches of it. */
function pbWallHolds(b, wall, { user, move }) {
  if (wall === PB_ICE_WAVE_WALL) return true;
  const share = wall.shareOf(user, move),
    left = wall.covers ? 1 - wall.worn : wall.left; // (a rock, a tree)
  if (move.name === 'Surf') return share <= PB_WALL.overruns * left;
  if (share <= left) return true;
  const { use, share: last } = wall.lastTouch || {},
    touch = use === pbUseOf(b, user) ? last : move.beam ? 0 : share; // (a stream comes in many touches, anything else in one)
  return left > touch * PB_COVER.touches;
}

/** The nearest spot behind a wall that takes what is coming, or undefined: { x, y: where to run now, far: the whole way there }. */
function pbNearestCover(b, f, danger) {
  const { user, wave } = danger,
    spots = [],
    isInside = ({ x, y }) => x > 20 && x < b.W - 20 && y > 20 && y < b.H - 20;
  for (const thing of wave ? [] : pbShelters(b)) {
    if (thing.burning || !pbWallHolds(b, thing, danger)) continue;
    const ang = Math.atan2(thing.y - user.y, thing.x - user.x),
      off = thing.half + Math.min(12, f.radius * 0.45) + PB_COVER.behind / 2, // (as near as it lets one come: PbThing.meet)
      [x, y] = [thing.x + Math.cos(ang) * off, thing.y + Math.sin(ang) * off * 0.75],
      { z, bodyH, radius } = f;
    if (isInside({ x, y }) && pbWallBefore(b, danger, { x, y, z, bodyH, radius })) spots.push({ x, y, far: Math.hypot(x - f.x, y - f.y) });
  }
  for (const wall of b.pbWalls?.walls || []) {
    if (!wall.stands() || !pbWallHolds(b, wall, danger)) continue;
    const ang = wave ? Math.atan2(wave.uy, wave.ux) : Math.atan2(wall.y - user.y, wall.x - user.x),
      off = PB_WALL.deep + f.radius * 0.3 + PB_COVER.behind,
      spot = { x: wall.x + Math.cos(ang) * off, y: wall.y + Math.sin(ang) * off, z: f.z, bodyH: f.bodyH };
    if (!isInside(spot) || !pbWallBefore(b, danger, spot)) continue; // (one as tall as a house is not hidden there)
    // not through the wall itself, but round its nearer end
    const by = (one) => Math.hypot(one.x - f.x, one.y - f.y) + Math.hypot(spot.x - one.x, spot.y - one.y),
      past = 1 + (PB_WALL.deep + f.radius * 0.3 + PB_COVER.behind) / PB_WALL.half,
      ends = [-past, past].map((along) => wall.placeOf({ along, off: 0 })).sort((one, other) => by(one) - by(other)),
      { x, y } = wall.crossedBy(f, spot) == null ? spot : ends[0];
    spots.push({ x, y, far: by({ x, y }) });
  }
  return spots.sort((one, other) => one.far - other.far)[0];
}

/**
 * What a Pokémon of the computer's does about the walls at this moment, or null.
 * @param {object} b the engine's battle
 * @param {object} f
 * @param {object} foe
 * @param {(f: object) => object} pick the engine's choice of a move
 * @returns {{ move?: object, name?: string, ang?: number, len?: number } | null} a move, a dash, or neither (it stands or runs: done here)
 */
function pbCoverPlan(b, f, foe, pick) {
  const seat = xGa(b, f);
  if ((!b.pbWalls?.walls.length && !b.pbWaves?.length && !pbShelters(b).length) || (seat?.wantMove && !seat.bot)) return null;
  const { ai } = f,
    danger = pbDangerTo(b, f);
  // a shot of its own that a wall has come to stand in the way of: it thinks again, once
  const inWay = ai.plan && pbCoverOf(b, f, foe, ai.plan)?.wall;
  if (inWay && ai.pbInWay !== inWay) Object.assign(ai, { pbInWay: inWay, plan: null });
  if (!danger) return null;
  const use = pbUseOf(b, danger.user),
    wall = pbWallBefore(b, danger, f);
  if (wall?.lastTouch?.use === use && b.tick > wall.lastTouch.at + PB_COVER.over) return null;
  if (wall && pbWallHolds(b, wall, danger)) {
    ai.pbHides = use;
    for (const threat of b.threats) if (threat.owner === danger.user && threat.target === f) threat.seen = true;
    const move = (ai.plan ||= pick(f)),
      far = move && Math.hypot(foe.x - f.x, foe.y - f.y),
      shoots = move && move.cat !== 'phys' && b.tick >= ai.nextAttack && far >= move.range[0] && far <= move.range[1];
    return shoots && !pbCoverOf(b, f, foe, move) ? { move } : pbRunTo(f, f);
  }
  if (ai.pbHides === use && !danger.wave) {
    const leap = pbHurryTo(b, f, pbSpotAside(b, f, danger.user), 'dodge');
    if (leap.name) Object.assign(ai, { pbHides: null, pbLeapsTill: b.tick + leap.len });
    return leap;
  }
  const spot = pbNearestCover(b, f, danger);
  if (!spot || spot.far > PB_COVER.reach[danger.wave ? 'wave' : 'shot']) return null;
  return pbHurryTo(b, f, spot, 'escape');
}

/** It dashes there if it can dash again (all dashes share one wait: the engine's dodgeReady), else it runs. */
function pbHurryTo(b, f, spot, name) {
  const { speed, ticks, leastDash } = PB_COVER,
    far = Math.hypot(spot.x - f.x, spot.y - f.y);
  if (far < leastDash || b.tick < (xGa(b, f)?.dodgeReady || 0)) return pbRunTo(f, spot);
  const len = Math.max(ticks[0], Math.min(ticks[1], Math.round(far / (speed * 0.67))));
  return { name, ang: Math.atan2(spot.y - f.y, spot.x - f.x), len };
}

/** One step there; where it stands already, it holds still. */
function pbRunTo(f, { x, y }) {
  const walks = f.airborne ? f.style.airSpeed : f.style.speed,
    far = Math.hypot(x - f.x, y - f.y),
    fast = Math.min(far, PB_COVER.runs * walks * globalThis.rkWalkK(f, walks));
  f.mvx = far && ((x - f.x) / far) * fast;
  f.mvy = far && ((y - f.y) / far) * fast;
  f.x += f.mvx;
  f.y += f.mvy;
  f.moveAnim(fast > 0.25, PB_COVER.runs);
  return {};
}

/** A spot out of the line of a shot, to the side where there is more room. */
function pbSpotAside(b, f, user) {
  const line = Math.atan2(f.y - user.y, f.x - user.x),
    room = ({ x, y }) => Math.min(x, b.W - x, y, b.H - y),
    [one, other] = [-1, 1].map((side) => ({
      x: f.x + 45 * Math.cos(line + (side * Math.PI) / 2),
      y: f.y + 45 * Math.sin(line + (side * Math.PI) / 2),
    }));
  return room(one) > room(other) ? one : other;
}

/** Which way a wall draws a Pokémon of the computer's between its moves, or null. */
function pbKeepNear(b, f, foe) {
  if ((!b.pbWalls?.walls.length && !pbShelters(b).length) || b.tick >= f.ai.nextAttack) return null;
  const move = foe.moves.find(
      (one) => (pbFliesLow(one) || pbFliesStraight(one)) && (Io(one.type, f.types) > 1 || f.hp < f.maxHp * PB_COVER.hurt),
    ),
    spot = move && pbNearestCover(b, f, { user: foe, move });
  if (!spot || spot.far > PB_COVER.near) return null;
  const k = (PB_COVER.draws * Math.min(1, spot.far / 15)) / (spot.far || 1);
  return { x: (spot.x - f.x) * k, y: (spot.y - f.y) * k };
}

/**
 * Whether one whose turn has come holds its shot back, as a rock or a tree is in its way, and steps aside from that first (pbAsideOf): out from
 * behind its own, or round the one its foe hides behind.
 */
function pbStepsOut(b, f, foe) {
  const { ai } = f;
  if (!b.rk || ai.mode !== 'normal' || pbIsTold(b, f) || !pbThingInWay(b, f, foe)) return false;
  if (ai.pbOut?.turn !== ai.nextAttack) ai.pbOut = { turn: ai.nextAttack, until: b.tick + PB_COVER.steps };
  return b.tick < ai.pbOut.until;
}

/** The rock or tree that would stop the move a Pokémon is about to use, or undefined. (A wall is too long to step round.) */
function pbThingInWay(b, f, foe) {
  const wall = f.ai.plan && pbCoverOf(b, f, foe, f.ai.plan)?.wall;
  return wall?.covers ? wall : undefined;
}

/** To which side it steps, -1 or 1 (of its way to its foe), or 0 when it does not: away from the middle of what is in its way. */
function pbAsideOf(b, f, foe) {
  const { pbOut, nextAttack } = f.ai,
    thing = pbOut?.turn === nextAttack && b.tick < pbOut.until && pbThingInWay(b, f, foe);
  if (!thing) return 0;
  // (the same side as long as it goes round the same thing)
  if (pbOut.thing !== thing)
    Object.assign(pbOut, { thing, side: (foe.x - f.x) * (thing.y - f.y) - (foe.y - f.y) * (thing.x - f.x) > 0 ? -1 : 1 });
  return pbOut.side;
}
