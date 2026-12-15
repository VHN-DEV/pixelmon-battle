// Rules of the mirror chamber's puzzle, without drawing. Beams from the sources A and B bounce off mirrors; stage 1 is solved
// when A lights crystal a and B lights crystal b. Then the risers (mirrors written 4–7, standing only in stage 2) come up and
// the beams must reach c and d to open the exit E. Walking into a mirror turns it a quarter, with every mirror of its group.
// parse() reads a floor plan (one string per row of tiles), newState() starts a game, tryMove() plays one move,
// replay() checks a whole solution ('U', 'D', 'L', 'R').

const DIRS = 'UDLR',
  MOVE_TO_RAY = [0, 2, 3, 1],
  CRYSTALS = 'abcd',
  // REF[mirror orientation][beam direction]: the direction the beam leaves in, or -1 when the mirror stops it
  REF = [
    [-1, 0, 3, -1],
    [-1, -1, 1, 0],
    [1, -1, -1, 2],
    [3, 2, -1, -1],
  ];
/**
 * Reads a floor plan: '#' wall, '@' start, 'E' exit, 'A'/'B' beam sources on the border, 'a'–'d' crystals, '0'–'7' mirrors
 * (orientation = digit & 3, riser when ≥ 4). groups: optional rows of letters, the same letter turns those mirrors together.
 */
function parse(rows, groups) {
  (Array.isArray(rows) || ((groups = rows.groups), (rows = rows.rows)), (groups = groups || []));
  const height = rows.length,
    width = Math.max(...rows.map((row) => row.length)),
    tileCount = width * height,
    walls = new Uint8Array(tileCount),
    crystalAt = new Uint8Array(tileCount),
    mirrors = [],
    orientations = [],
    risers = [],
    groupOf = [],
    sources = {},
    crystals = {};
  let start = -1,
    exit = -1;
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const char = rows[y][x] ?? '#',
        tile = y * width + x;
      if (((char === '#' || 'ABabcdE'.includes(char)) && (walls[tile] = 1), char >= '0' && char <= '7')) {
        (mirrors.push(tile), orientations.push(+char & 3), risers.push(+char >= 4 ? 1 : 0));
        const groupChar = (groups[y] || '')[x];
        groupOf.push(groupChar && /[a-z]/.test(groupChar) ? groupChar : null);
      }
      if ((char === '@' && (start = tile), char === 'E' && (exit = tile), char === 'A' || char === 'B')) {
        const direction = y === 0 ? 2 : y === height - 1 ? 0 : x === 0 ? 1 : 3;
        sources[char] = [tile, direction];
      }
      CRYSTALS.includes(char) && ((crystals[char] = tile), (crystalAt[tile] = CRYSTALS.indexOf(char) + 1));
    }
  const mirrorIndex = new Int16Array(tileCount).fill(-1);
  mirrors.forEach((tile, index) => (mirrorIndex[tile] = index));
  const linked = mirrors.map((tile, index) =>
    groupOf[index]
      ? groupOf.map((otherGroup, other) => (otherGroup === groupOf[index] ? other : -1)).filter((other) => other >= 0)
      : [index],
  );
  return {
    W: width,
    H: height,
    N: tileCount,
    rows: rows,
    wall: walls,
    cryAt: crystalAt,
    mirrors: mirrors,
    mo: orientations,
    riser: Uint8Array.from(risers),
    group: groupOf,
    linked: linked,
    mIdx: mirrorIndex,
    src: sources,
    cry: crystals,
    start: start,
    exit: exit,
    D: [-width, 1, width, -1],
    MD: [-width, width, -1, 1],
  };
}
// risers stand only in stage 2; the other mirrors always
const standing = (room, mirror, stage) => stage === 2 || !room.riser[mirror];
/** Follows both beams with the given mirror orientations: lit tiles, each beam's path, the crystals hit, whether the stage is done. */
function beams(room, orientations, stage = 1) {
  const lit = new Uint8Array(room.N),
    result = {
      lit: lit,
      hit: {
        A: null,
        B: null,
      },
      on: {
        a: false,
        b: false,
        c: false,
        d: false,
      },
      path: {},
    };
  for (const source of ['A', 'B']) {
    if (!room.src[source]) continue;
    let [tile, direction] = room.src[source];
    const path = [[tile, -1, direction]];
    for (let step = 0; step < 600; step++) {
      if (((tile += room.D[direction]), room.cryAt[tile])) {
        ((result.hit[source] = CRYSTALS[room.cryAt[tile] - 1]), path.push([tile, direction, -1]));
        break;
      }
      if (room.wall[tile]) {
        path.push([tile, direction, -1]);
        break;
      }
      const mirror = room.mIdx[tile];
      if (mirror >= 0 && standing(room, mirror, stage)) {
        const turned = REF[orientations[mirror]][direction];
        if (((lit[tile] = 1), path.push([tile, direction, turned]), turned < 0)) break;
        direction = turned;
        continue;
      }
      ((lit[tile] = 1), path.push([tile, direction, direction]));
    }
    result.path[source] = path;
  }
  const hit = result.hit;
  return (
    stage === 1
      ? ((result.on.a = hit.A === 'a'), (result.on.b = hit.B === 'b'))
      : ((result.on.c = hit.A === 'c'), (result.on.d = hit.B === 'd')),
    (result.done = stage === 1 ? result.on.a && result.on.b : result.on.c && result.on.d),
    result
  );
}
function newState(room) {
  const state = {
    p: room.start,
    o: room.mo.slice(),
    st: 1,
    steps: 0,
    turns: 0,
    solved: false,
    open: false,
  };
  return ((state.open = isOpen(room, state)), state);
}
// the exit opens when the stage-2 beams both reach their crystals
const isOpen = (room, state) => state.st === 2 && beams(room, state.o, 2).done;
/** What bumping a mirror does: the new orientations of its group, and whether that solves stage 1 (the risers then come up). */
function bumpResult(room, state, mirror) {
  const orientations = state.o.slice();
  for (const linkedMirror of room.linked[mirror]) orientations[linkedMirror] = (orientations[linkedMirror] + 1) % 4;
  const beamsNow = beams(room, orientations, state.st);
  return state.st === 1 && beamsNow.done
    ? {
        o: orientations,
        st: 2,
        lits: [beamsNow.lit, beams(room, orientations, 2).lit],
        rise: true,
      }
    : {
        o: orientations,
        st: state.st,
        lits: [beamsNow.lit],
        rise: false,
      };
}
/**
 * Why a move is refused, or null if allowed: 'done' (solved), 'edge', 'burn' (the turned mirror would send a beam onto the
 * player), 'plate' (a riser still down), 'door' (exit closed), 'wall', 'beam' (the tile is lit).
 */
function refusal(room, state, direction) {
  if (state.solved) return 'done';
  const from = state.p,
    to = from + room.MD[direction],
    column = from % room.W,
    toColumn = column + (direction === 2 ? -1 : direction === 3 ? 1 : 0);
  if (to < 0 || to >= room.N || toColumn < 0 || toColumn >= room.W) return 'edge';
  const mirror = room.mIdx[to];
  return mirror >= 0
    ? standing(room, mirror, state.st)
      ? bumpResult(room, state, mirror).lits.some((lit) => lit[from])
        ? 'burn'
        : null
      : 'plate'
    : to === room.exit
      ? state.open
        ? null
        : 'door'
      : room.wall[to]
        ? 'wall'
        : beams(room, state.o, state.st).lit[to]
          ? 'beam'
          : null;
}
/** Plays one move (walk, or bump a mirror) and returns what happened, or null if refused. */
function tryMove(room, state, direction) {
  if (refusal(room, state, direction)) return null;
  const from = state.p,
    to = from + room.MD[direction],
    mirror = room.mIdx[to],
    wasOpen = state.open;
  let turn = null,
    at = from,
    rose = false;
  if (mirror >= 0) {
    const bump = bumpResult(room, state, mirror),
      linkedMirrors = room.linked[mirror];
    ((turn = {
      tile: to,
      k: mirror,
      ks: linkedMirrors,
      from: linkedMirrors.map((index) => state.o[index]),
      to: linkedMirrors.map((index) => bump.o[index]),
    }),
      (state.o = bump.o),
      (rose = bump.rise),
      (state.st = bump.st),
      state.turns++,
      (state.open = isOpen(room, state)));
  } else ((state.p = at = to), state.steps++, to === room.exit && (state.solved = true));
  return {
    from: from,
    to: at,
    turn: turn,
    rise: rose,
    opened: !wasOpen && state.open,
    closed: wasOpen && !state.open,
    solved: state.solved,
  };
}
function replay(rows, moves) {
  const room = parse(rows),
    state = newState(room);
  for (let index = 0; index < moves.length; index++) {
    const direction = DIRS.indexOf(moves[index]);
    if (direction < 0 || !tryMove(room, state, direction))
      return {
        ok: false,
        solved: state.solved,
        st: state.st,
        steps: state.steps,
        turns: state.turns,
        at: index,
      };
  }
  return {
    ok: true,
    solved: state.solved,
    st: state.st,
    steps: state.steps,
    turns: state.turns,
    at: -1,
  };
}
/** The shortest walk to a tile over free, unlit tiles (breadth-first), as a list of directions, or null. */
function walkTo(room, state, target) {
  const lit = beams(room, state.o, state.st).lit,
    cameFrom = new Int32Array(room.N).fill(-2),
    queue = [state.p];
  cameFrom[state.p] = -1;
  const isFree = (tile) => (tile === room.exit ? state.open : !room.wall[tile] && room.mIdx[tile] < 0 && !lit[tile]);
  for (let index = 0; index < queue.length; index++) {
    const tile = queue[index];
    if (tile === target) break;
    if (tile !== room.exit)
      for (let direction = 0; direction < 4; direction++) {
        const next = tile + room.MD[direction];
        next >= 0 && next < room.N && cameFrom[next] === -2 && isFree(next) && ((cameFrom[next] = tile), queue.push(next));
      }
  }
  if (cameFrom[target] === -2) return null;
  const path = [];
  for (let tile = target; cameFrom[tile] !== -1; tile = cameFrom[tile]) path.push(room.MD.indexOf(tile - cameFrom[tile]));
  return path.reverse();
}
export { DIRS, MOVE_TO_RAY, REF, beams, bumpResult, isOpen, newState, parse, refusal, replay, standing, tryMove, walkTo };
