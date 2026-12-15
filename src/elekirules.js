// Rules of the electric chamber's puzzle, without drawing: parse() reads a floor plan (one string per row of tiles), newState() starts a game,
// tryMove() plays one move, replay() checks a whole solution ('U', 'D', 'L', 'R', and 'X' to restart).
// Plates are lowercase letters. Stepping on a plate flips it and the plates wired to it ("a>b": a flips b too, "a=b": both
// ways); a lit plate cannot be stepped on, and the exit (E) opens once every plate is lit. # wall, @ start.

const DIRS = 'UDLR';
/** room: the floor plan rows, or { rows, wires }. Plates are numbered in letter order; tog[i] is the mask plate i flips. */
function parse(room, wires) {
  const rows = Array.isArray(room) ? room : room.rows,
    wireList = (Array.isArray(room) ? wires : room.wires) || [],
    height = rows.length,
    width = Math.max(...rows.map((row) => row.length)),
    tileCount = width * height,
    walls = new Uint8Array(tileCount),
    plateIndex = new Int8Array(tileCount).fill(-1),
    plates = [];
  let start = -1,
    exit = -1;
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const char = rows[y][x] ?? '#',
        tile = y * width + x;
      char === '#'
        ? (walls[tile] = 1)
        : char === 'E'
          ? ((exit = tile), (walls[tile] = 1))
          : char === '@'
            ? (start = tile)
            : char >= 'a' && char <= 'z' && plates.push([char, tile]);
    }
  plates.sort((first, second) => (first[0] < second[0] ? -1 : 1));
  const names = plates.map((plate) => plate[0]),
    cells = plates.map((plate) => plate[1]),
    plateCount = names.length;
  cells.forEach((cell, index) => {
    plateIndex[cell] = index;
  });
  const toggles = names.map((name, index) => 2 ** index),
    links = [];
  for (const wire of wireList) {
    const from = names.indexOf(wire[0]),
      to = names.indexOf(wire[2]),
      isTwoWay = wire[1] === '=';
    if (from < 0 || to < 0 || from === to || (wire[1] !== '>' && wire[1] !== '=')) throw new Error('bad wire ' + wire);
    ((toggles[from] |= 2 ** to),
      isTwoWay && (toggles[to] |= 2 ** from),
      links.push({
        a: from,
        b: to,
        two: isTwoWay,
      }));
  }
  return {
    W: width,
    H: height,
    N: tileCount,
    wall: walls,
    pidx: plateIndex,
    cell: cells,
    name: names,
    np: plateCount,
    full: plateCount ? 2 ** plateCount - 1 : 0,
    tog: toggles,
    links: links,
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
    presses: 0,
    restarts: 0,
    solved: false,
  };
}
/** Whether every plate is lit. */
const isOpen = (room, state) => state.m === room.full,
  /** Whether a plate is lit in a mask. */
  isLit = (room, mask, plate) => Math.floor(mask / 2 ** plate) % 2 === 1,
  /** The plates pressing a plate flips: itself first. */
  flips = (room, plate) => {
    const flipped = [plate];
    for (let other = 0; other < room.np; other++) other !== plate && isLit(room, room.tog[plate], other) && flipped.push(other);
    return flipped;
  };
/** Why a move cannot be made: 'done' (already out), 'wall', 'door' (exit still closed), 'lit', or null when it can. */
function refusal(room, from, direction, mask) {
  if (from === room.exit) return 'done';
  const column = from % room.W;
  if ((direction === 2 && column === 0) || (direction === 3 && column === room.W - 1)) return 'wall';
  const to = from + room.MD[direction];
  if (to < 0 || to >= room.N) return 'wall';
  if (to === room.exit) return mask === room.full ? null : 'door';
  if (room.wall[to]) return 'wall';
  const plate = room.pidx[to];
  return plate >= 0 && isLit(room, mask, plate) ? 'lit' : null;
}
/** Where a move leads, the plate it presses (or -1) and the mask after it, or null when refused. */
function look(room, from, direction, mask) {
  if (refusal(room, from, direction, mask)) return null;
  const to = from + room.MD[direction],
    press = to === room.exit ? -1 : room.pidx[to];
  return {
    to: to,
    press: press,
    m: press >= 0 ? (mask ^ room.tog[press]) >>> 0 : mask,
  };
}
/** Makes a move and says what changed (plates flipped, lit and darkened, exit opened, solved), or null. */
function tryMove(room, state, direction) {
  if (state.solved) return null;
  const step = look(room, state.p, direction, state.m);
  if (!step) return null;
  const from = state.p,
    wasOpen = isOpen(room, state),
    maskBefore = state.m;
  ((state.p = step.to), (state.m = step.m), state.steps++);
  const flipped = step.press >= 0 ? flips(room, step.press) : [];
  return (
    step.press >= 0 && state.presses++,
    state.p === room.exit && (state.solved = true),
    {
      from: from,
      to: step.to,
      press: step.press,
      flipped: flipped,
      lit: flipped.filter((plate) => !isLit(room, maskBefore, plate)),
      dark: flipped.filter((plate) => isLit(room, maskBefore, plate)),
      opened: !wasOpen && isOpen(room, state),
      solved: state.solved,
    }
  );
}
function restartState(room, state) {
  ((state.p = room.start), (state.m = 0), (state.steps = 0), (state.presses = 0), (state.solved = false), state.restarts++);
}
function replay(rows, moves, wires) {
  const room = parse(rows, wires),
    state = newState(room),
    result = (ok, at) => ({
      ok: ok,
      solved: state.solved,
      steps: state.steps,
      presses: state.presses,
      restarts: state.restarts,
      m: state.m,
      p: state.p,
      at: at,
    });
  for (let index = 0; index < moves.length; index++) {
    if (moves[index] === 'X') {
      restartState(room, state);
      continue;
    }
    const direction = DIRS.indexOf(moves[index]);
    if (direction < 0 || !tryMove(room, state, direction)) return result(false, index);
  }
  return result(true, -1);
}
export { DIRS, flips, isLit, isOpen, look, newState, parse, refusal, replay, restartState, tryMove };
