// Rules of the ice chamber's puzzle, without drawing: the player slides on ice until something stops them, and must break all thin
// ice before the exit opens. Thin ice breaks once the player walks off it; stepping on broken ice is a fall back to the start.
// Floor plans are rows of characters: # wall, ~ ice, x thin ice, @ start, E exit, anything else snow (stops a slide).
// A room is the parsed plan; a state is the player's position (p), the broken thin ice (m, one bit per thin tile) and counters.

// the moves of a replay, in direction order: up, down, left, right
const DIRS = 'UDLR',
  UP = 0,
  DOWN = 1,
  LEFT = 2,
  RIGHT = 3,
  TILE = {
    WALL: 0,
    SNOW: 1,
    ICE: 2,
    THIN: 3,
  };
/** Parses a floor plan into a room: tiles (t) row by row, W x H, its thin tiles and the step of each direction (MD). */
function parse(rows) {
  const height = rows.length,
    width = Math.max(...rows.map((row) => row.length)),
    tileCount = width * height,
    tiles = new Uint8Array(tileCount),
    thinIndex = new Int16Array(tileCount).fill(-1),
    thinTiles = [];
  let start = -1,
    exit = -1;
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const char = rows[y][x] ?? '#',
        tile = y * width + x;
      ((tiles[tile] = char === '#' ? 0 : char === '~' ? 2 : char === 'x' ? 3 : 1),
        char === 'x' && ((thinIndex[tile] = thinTiles.length), thinTiles.push(tile)),
        char === '@' && (start = tile),
        char === 'E' && (exit = tile));
    }
  const thinCount = thinTiles.length;
  return {
    W: width,
    H: height,
    N: tileCount,
    t: tiles,
    thinIdx: thinIndex,
    thin: thinTiles,
    n: thinCount,
    full: thinCount ? 2 ** thinCount - 1 : 0,
    start: start,
    exit: exit,
    MD: [-width, width, -1, 1],
  };
}
function newState(room) {
  return {
    p: room.start,
    m: 0,
    steps: 0,
    falls: 0,
    solved: false,
  };
}
/** The exit is open once all thin ice is broken. */
const isOpen = (room, state) => state.m === room.full,
  /** Whether that tile is thin ice already broken in this mask. */
  isHole = (room, brokenMask, tile) => room.thinIdx[tile] >= 0 && ((brokenMask >> room.thinIdx[tile]) & 1) === 1;
/**
 * Where a move from a tile would end, without making it: null when blocked (a wall, the edge, the closed exit, or already out),
 * otherwise the tiles slid over (path), where it stops (to), the mask after it, the thin tile it broke by leaving (broke, or -1)
 * and whether it fell through broken ice.
 */
function look(room, from, direction, brokenMask) {
  const step = room.MD[direction],
    column = from % room.W;
  if ((direction === 2 && column === 0) || (direction === 3 && column === room.W - 1)) return null;
  const isBlocked = (tile) =>
    tile < 0 || tile >= room.N || room.t[tile] === 0 || (tile === room.exit && brokenMask !== room.full) || from === room.exit;
  let at = from + step;
  if (isBlocked(at)) return null;
  const fromThin = room.thinIdx[from],
    mask = fromThin >= 0 ? brokenMask | (1 << fromThin) : brokenMask,
    broke = fromThin >= 0 ? from : -1,
    path = [];
  for (;;) {
    // onto broken ice: a fall
    if ((path.push(at), room.thinIdx[at] >= 0 && (mask >> room.thinIdx[at]) & 1))
      return {
        to: at,
        path: path,
        m: mask,
        broke: broke,
        fell: true,
      };
    if (room.t[at] !== 2)
      return {
        to: at,
        path: path,
        m: mask,
        broke: broke,
        fell: false,
      };
    const previous = at;
    if (((at = previous + step), isBlocked(at) || (direction >= 2 && Math.floor(at / room.W) !== Math.floor(previous / room.W))))
      return {
        to: previous,
        path: path,
        m: mask,
        broke: broke,
        fell: false,
      };
  }
}
/** Makes a move: updates the state and says what happened (a fall restarts the room and counts one fall), or null. */
function tryMove(room, state, direction) {
  if (state.solved) return null;
  const slide = look(room, state.p, direction, state.m);
  if (!slide) return null;
  const from = state.p,
    wasOpen = isOpen(room, state);
  return slide.fell
    ? ((state.p = room.start),
      (state.m = 0),
      (state.steps = 0),
      state.falls++,
      {
        from: from,
        to: slide.to,
        path: slide.path,
        broke: slide.broke,
        fell: true,
        opened: false,
        solved: false,
      })
    : ((state.p = slide.to),
      (state.m = slide.m),
      state.steps++,
      state.p === room.exit && (state.solved = true),
      {
        from: from,
        to: slide.to,
        path: slide.path,
        broke: slide.broke,
        fell: false,
        opened: !wasOpen && isOpen(room, state),
        solved: state.solved,
      });
}
function restartState(room, state) {
  ((state.p = room.start), (state.m = 0), (state.steps = 0), (state.solved = false));
}
/** Plays moves ('U', 'D', 'L', 'R', 'X' to restart) on a fresh room: whether all were legal, and the end state's counters. */
function replay(rows, moves) {
  const room = parse(rows),
    state = newState(room);
  for (let index = 0; index < moves.length; index++) {
    if (moves[index] === 'X') {
      restartState(room, state);
      continue;
    }
    const direction = DIRS.indexOf(moves[index]);
    if (direction < 0 || !tryMove(room, state, direction))
      return {
        ok: false,
        solved: state.solved,
        steps: state.steps,
        falls: state.falls,
        at: index,
      };
  }
  return {
    ok: true,
    solved: state.solved,
    steps: state.steps,
    falls: state.falls,
    at: -1,
  };
}
export { DIRS, TILE, isHole, isOpen, look, newState, parse, replay, restartState, tryMove };
