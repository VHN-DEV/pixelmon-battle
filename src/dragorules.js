// Rules of the dragon chamber's puzzle, without drawing: parse() reads a floor plan (one string per row of tiles), newState() starts a game,
// tryMove() plays one move, replay() checks a whole solution ('U', 'D', 'L', 'R', and 'X' to restart).
// The player is a snake: @ is its head, 1-9 its body in order. Eating an orb (*) makes it one longer. # wall, f flames (passable
// only for some Pokémon types: options.pass), p plates (the gates g are open while the snake lies on a plate), q twin tiles,
// E exit: open once every orb is eaten and the snake covers every twin tile.

const DIRS = 'UDLR';
/** Parses a floor plan: the kind of each tile, its solid ones, orbs, plates, gates, flames, twins, start, body and exit. */
function parse(rows, options = {}) {
  const pass = new Set(options.pass || []),
    height = rows.length,
    width = Math.max(...rows.map((row) => row.length)),
    tileCount = width * height,
    kind = [],
    solid = new Uint8Array(tileCount),
    orbIndex = new Int16Array(tileCount).fill(-1),
    orbs = [],
    plates = [],
    gates = [],
    flames = [],
    twins = [],
    body = [];
  let start = -1,
    exit = -1;
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const char = rows[y][x] ?? '#',
        tile = y * width + x;
      ((kind[tile] = (char >= '1' && char <= '9') || char === '@' ? ' ' : char),
        char === '#'
          ? (solid[tile] = 1)
          : char === 'f'
            ? (flames.push(tile), pass.has('f') || (solid[tile] = 1))
            : char === '*'
              ? ((orbIndex[tile] = orbs.length), orbs.push(tile))
              : char === 'p'
                ? plates.push(tile)
                : char === 'q'
                  ? twins.push(tile)
                  : char === 'g'
                    ? gates.push(tile)
                    : char === 'E'
                      ? (exit = tile)
                      : char === '@'
                        ? (start = tile)
                        : char >= '1' && char <= '9' && (body[+char - 1] = tile));
    }
  const orbCount = orbs.length;
  return {
    W: width,
    H: height,
    N: tileCount,
    kind: kind,
    solid: solid,
    orbIdx: orbIndex,
    orbs: orbs,
    plates: plates,
    gates: gates,
    flames: flames,
    twins: twins,
    n: orbCount,
    full: orbCount ? 2 ** orbCount - 1 : 0,
    start: start,
    body0: body,
    exit: exit,
    pass: pass,
    MD: [-width, width, -1, 1],
  };
}
function newState(room) {
  return {
    head: room.start,
    body: room.body0.slice(),
    m: 0,
    steps: 0,
    restarts: 0,
    solved: false,
  };
}
/** Whether the snake covers that tile. */
const isOnSnake = (state, tile) => tile === state.head || state.body.includes(tile),
  /** How many twin tiles the snake covers. */
  twinsHeld = (room, state) => room.twins.filter((twin) => isOnSnake(state, twin)).length,
  isOpen = (room, state) => state.m === room.full && twinsHeld(room, state) === room.twins.length,
  gateOpen = (room, state) => room.plates.some((plate) => plate === state.head || state.body.includes(plate)),
  /** Whether that tile held an orb that is eaten. */
  eaten = (room, state, tile) => room.orbIdx[tile] >= 0 && ((state.m >> room.orbIdx[tile]) & 1) === 1,
  /** Whether that tile has an orb still to eat. */
  orbAt = (room, state, tile) => room.orbIdx[tile] >= 0 && !eaten(room, state, tile);
/**
 * Where a move leads and why it cannot be made: 'done', 'wall', 'flame', 'exit' (not open), 'gate', 'body' (into itself: the tail
 * moves away first unless the move eats an orb), or null when it can.
 */
function look(room, state, direction) {
  const to = state.head + room.MD[direction];
  if (state.solved)
    return {
      to: to,
      why: 'done',
    };
  if (to < 0 || to >= room.N || room.kind[to] === '#')
    return {
      to: to,
      why: 'wall',
    };
  if (room.solid[to])
    return {
      to: to,
      why: room.kind[to] === 'f' ? 'flame' : 'wall',
    };
  if (to === room.exit && !isOpen(room, state))
    return {
      to: to,
      why: 'exit',
    };
  if (room.kind[to] === 'g' && !gateOpen(room, state))
    return {
      to: to,
      why: 'gate',
    };
  const eats = orbAt(room, state, to),
    blocking = eats ? state.body.length : state.body.length - 1;
  for (let index = 0; index < blocking; index++)
    if (state.body[index] === to)
      return {
        to: to,
        why: 'body',
      };
  return {
    to: to,
    why: null,
  };
}
/** Makes a move and says what changed (orb eaten, tail freed, gate and twins before and after, exit opened or closed). */
function tryMove(room, state, direction) {
  const ahead = look(room, state, direction);
  if (ahead.why) return null;
  const from = state.head,
    to = ahead.to,
    eats = orbAt(room, state, to),
    gateWas = gateOpen(room, state),
    wasOpen = isOpen(room, state),
    twinsWas = twinsHeld(room, state);
  state.body.unshift(from);
  const tail = eats ? -1 : state.body.pop();
  (eats && (state.m |= 1 << room.orbIdx[to]), (state.head = to), state.steps++, to === room.exit && (state.solved = true));
  const isOpenNow = !state.solved && isOpen(room, state);
  return {
    from: from,
    to: to,
    dir: direction,
    ate: eats ? to : -1,
    tail: tail,
    gateWas: gateWas,
    gateNow: gateOpen(room, state),
    twinsWas: twinsWas,
    twinsNow: twinsHeld(room, state),
    opened: !wasOpen && isOpenNow,
    closed: wasOpen && !isOpenNow && !state.solved,
    solved: state.solved,
  };
}
function restartState(room, state) {
  ((state.head = room.start),
    (state.body = room.body0.slice()),
    (state.m = 0),
    (state.steps = 0),
    (state.solved = false),
    state.restarts++);
}
function replay(rows, moves, options = {}) {
  const room = parse(rows, options),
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
        restarts: state.restarts,
        at: index,
        len: state.body.length,
      };
  }
  return {
    ok: true,
    solved: state.solved,
    steps: state.steps,
    restarts: state.restarts,
    at: -1,
    len: state.body.length,
  };
}
/** FNV-1a hash of a string (32-bit). */
const fnv1a = (text) => {
    let hash = 2166136261;
    for (const char of text) ((hash ^= char.charCodeAt(0)), (hash = Math.imul(hash, 16777619) >>> 0));
    return hash;
  },
  /** The tile kinds the team may pass: those whose hashes include one of its types (keys: kind → hashes). */
  passKinds = (types, keys) =>
    Object.keys(keys || {}).filter((kind) => (types || []).some((type) => keys[kind].includes(fnv1a(String(type).toLowerCase()))));
/** The types of the roster entry with that dex number (or Mega dex), or []. */
function typesOfDex(entries, dex) {
  const dexText = String(dex);
  return (entries.find((entry) => entry.dex === dexText) || entries.find((entry) => entry.megaDex === dexText))?.types?.slice() || [];
}
export { DIRS, eaten, gateOpen, isOpen, look, newState, orbAt, parse, passKinds, replay, restartState, tryMove, twinsHeld, typesOfDex };
