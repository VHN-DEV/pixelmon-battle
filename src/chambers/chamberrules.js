// Rules of the rock chamber's puzzle, without drawing: parse() reads a floor plan (one string per row of tiles), newState() starts a game,
// tryMove() plays one move, replay() checks a whole solution ('U', 'D', 'L', 'R', and 'X' to restart).
// # wall, @ start, E exit, $ boulder, ^ hole, 1-3 buttons and a-c gates of groups 1-3: a group's gates are open while
// each of its buttons has a boulder on it. The player pushes boulders (unless options.push is false); a boulder pushed into a hole
// fills it, and the player cannot walk into an open hole.

const DIRS = 'UDLR';
/** Parses a floor plan: walls, buttons and gates by group, holes, boulders (sorted), start and exit. */
function parseRoom(rows, options = {}) {
  const height = rows.length,
    width = Math.max(...rows.map((row) => row.length)),
    tileCount = width * height,
    walls = new Uint8Array(tileCount),
    buttonGroup = new Int8Array(tileCount).fill(-1),
    gateGroup = new Int8Array(tileCount).fill(-1),
    holeIndex = new Int8Array(tileCount).fill(-1),
    boulders = [];
  let start = -1,
    exit = -1,
    holeCount = 0;
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const char = rows[y][x] ?? '#',
        tile = y * width + x;
      char === '#'
        ? (walls[tile] = 1)
        : char === '@'
          ? (start = tile)
          : char === 'E'
            ? (exit = tile)
            : char === '$'
              ? boulders.push(tile)
              : char === '^'
                ? (holeIndex[tile] = holeCount++)
                : '123'.includes(char)
                  ? (buttonGroup[tile] = +char - 1)
                  : 'abc'.includes(char) && (gateGroup[tile] = 'abc'.indexOf(char));
    }
  const groups = [0, 1, 2].map((group) => {
    const buttons = [];
    for (let tile = 0; tile < tileCount; tile++) buttonGroup[tile] === group && buttons.push(tile);
    return buttons;
  });
  return {
    W: width,
    H: height,
    N: tileCount,
    wall: walls,
    btn: buttonGroup,
    gate: gateGroup,
    holeIdx: holeIndex,
    nh: holeCount,
    boulders: boulders.sort((first, second) => first - second),
    start: start,
    exit: exit,
    groups: groups,
    D: [-width, width, -1, 1],
    noPush: options.push === false,
  };
}
function newState(room) {
  const boulderAt = new Uint8Array(room.N);
  for (const boulder of room.boulders) boulderAt[boulder] = 1;
  return {
    p: room.start,
    bAt: boulderAt,
    filled: 0,
    steps: 0,
    pushes: 0,
    solved: false,
  };
}
/** For each group, whether its gates are open (it has buttons and a boulder on each). */
const gatesOpen = (room, state) => room.groups.map((buttons) => buttons.length > 0 && buttons.every((tile) => state.bAt[tile])),
  /** Whether that tile is a hole not filled yet. */
  isOpenHole = (room, state, tile) => room.holeIdx[tile] >= 0 && !((state.filled >> room.holeIdx[tile]) & 1),
  // the same test, under the name the chamber imports
  isHoleOpen = isOpenHole;
/** Makes a move (pushing a boulder ahead if there is one) and says what happened: the push, gates opened and closed, solved. */
function tryMove(room, state, direction) {
  if (state.solved) return null;
  const step = room.D[direction],
    from = state.p,
    to = from + step,
    column = from % room.W,
    toColumn = column + (direction === 2 ? -1 : direction === 3 ? 1 : 0);
  if (to < 0 || to >= room.N || toColumn < 0 || toColumn >= room.W) return null;
  const gatesBefore = gatesOpen(room, state);
  let push = null;
  if (state.bAt[to]) {
    if (room.noPush) return null;
    const pushTo = to + step,
      pushColumn = toColumn + (direction === 2 ? -1 : direction === 3 ? 1 : 0);
    if (
      pushTo < 0 ||
      pushTo >= room.N ||
      pushColumn < 0 ||
      pushColumn >= room.W ||
      room.wall[pushTo] ||
      state.bAt[pushTo] ||
      (room.gate[pushTo] >= 0 && !gatesBefore[room.gate[pushTo]])
    )
      return null;
    ((state.bAt[to] = 0),
      isOpenHole(room, state, pushTo)
        ? ((state.filled |= 1 << room.holeIdx[pushTo]),
          (push = {
            from: to,
            to: pushTo,
            fell: true,
          }))
        : ((state.bAt[pushTo] = 1),
          (push = {
            from: to,
            to: pushTo,
            fell: false,
          })),
      state.pushes++);
  } else if (room.wall[to] || isOpenHole(room, state, to) || (room.gate[to] >= 0 && !gatesBefore[room.gate[to]])) return null;
  ((state.p = to), state.steps++);
  const gatesAfter = gatesOpen(room, state),
    opened = [],
    closed = [];
  for (let group = 0; group < 3; group++)
    (gatesAfter[group] && !gatesBefore[group] && opened.push(group), !gatesAfter[group] && gatesBefore[group] && closed.push(group));
  return (
    to === room.exit && (state.solved = true),
    {
      from: from,
      to: to,
      push: push,
      opened: opened,
      closed: closed,
      solved: state.solved,
    }
  );
}
function replay(rows, moves, options) {
  const room = parseRoom(rows, options),
    state = newState(room);
  for (let index = 0; index < moves.length; index++) {
    const direction = DIRS.indexOf(moves[index]);
    if (direction < 0 || !tryMove(room, state, direction))
      return {
        ok: false,
        solved: state.solved,
        steps: state.steps,
        pushes: state.pushes,
        at: index,
      };
  }
  return {
    ok: true,
    solved: state.solved,
    steps: state.steps,
    pushes: state.pushes,
    at: -1,
  };
}
/** The shortest list of moves (direction indexes) that walks to a tile without pushing anything, or null. */
function walkTo(room, state, target) {
  const gates = gatesOpen(room, state),
    cameFrom = new Int32Array(room.N).fill(-2),
    queue = [state.p];
  cameFrom[state.p] = -1;
  const isFree = (tile) =>
    !room.wall[tile] && !state.bAt[tile] && !isOpenHole(room, state, tile) && (room.gate[tile] < 0 || gates[room.gate[tile]]);
  for (let index = 0; index < queue.length; index++) {
    const tile = queue[index];
    if (tile === target) break;
    for (let direction = 0; direction < 4; direction++) {
      const next = tile + room.D[direction];
      next >= 0 && next < room.N && cameFrom[next] === -2 && isFree(next) && ((cameFrom[next] = tile), queue.push(next));
    }
  }
  if (cameFrom[target] === -2) return null;
  const path = [];
  for (let tile = target; cameFrom[tile] !== -1; tile = cameFrom[tile]) path.push(room.D.indexOf(tile - cameFrom[tile]));
  return path.reverse();
}
export { DIRS, gatesOpen, isHoleOpen, newState, parseRoom, replay, tryMove, walkTo };
