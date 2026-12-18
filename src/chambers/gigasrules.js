// Rules of the Regigigas chamber's puzzle, without drawing. Each hall has some of the five Regis; the player moves one at a
// time and the others wait. A Regi moves one tile, and keeps sliding on ice. Each has its power:
//   Regirock (R) pushes boulders, which slide on ice and fill holes;
//   Regice (I) does not crack the cracked floor (a cracked tile breaks into a hole when another Regi steps off it);
//   Registeel (S) turns a mirror by walking into it, and can cross beams;
//   Regieleki (K) can cross lit panels;
//   Regidrago (D) moves like a snake and grows by eating orbs; only it holds plates down (head or body).
// Beams from emitters turn on mirrors, light the panels they cross and the crystals they hit. Plates, crystals, panels and
// Regis on their pedestals are switches; gates open when the switches of their channel are on, and channel 0 opens the exit.
// A hall is won when every Regi has left through the exit (or, for goal 'seal', when the exit opens).

const NAMES = {
    R: 'Regirock',
    I: 'Regice',
    S: 'Registeel',
    K: 'Regieleki',
    D: 'Regidrago',
  },
  // the cast's order, and PICK: the keys of a replay that switch to a Regi
  ORDER = 'RISKD',
  PICK = {
    r: 'R',
    i: 'I',
    s: 'S',
    k: 'K',
    d: 'D',
  },
  DIRS = 'UDLR',
  TILE = {
    FLOOR: 0,
    WALL: 1,
    ICE: 2,
    CRACK: 3,
    HOLE: 4,
    PLATE: 5,
    GATE: 6,
    EXIT: 7,
    CRYSTAL: 8,
    EMIT: 9,
    PANEL: 10,
  },
  EMITTER_DIRS = {
    '>': 3,
    '<': 2,
    v: 1,
    '^': 0,
  };
/**
 * Reads a hall: rows of tiles ('#' wall, '~' ice, 'x' cracked floor, 'o' hole, '$' boulder, '&' boulder on ice, '/' and '\\'
 * mirrors, '<' '>' '^' 'v' emitters, '*' crystal, 'p' plate, 'a'–'h' panels, 'G' gate, 'X' exit, '+' orb, a cast letter: that
 * Regi, '1'–'9': Regidrago's body, ' ' or '.' floor), plus col (a channel digit per tile), wires (panels that toggle others),
 * ped (pedestals), cast, goal and lockPed.
 */
function parse(hall) {
  const rows = hall.rows,
    height = rows.length,
    width = Math.max(...rows.map((row) => row.length)),
    tileCount = width * height,
    kind = new Uint8Array(tileCount),
    channel = new Int8Array(tileCount).fill(-1),
    crackIndex = new Int8Array(tileCount).fill(-1),
    holeIndex = new Int8Array(tileCount).fill(-1),
    panelIndex = new Int8Array(tileCount).fill(-1),
    mirrorIndex = new Int8Array(tileCount).fill(-1),
    orbIndex = new Int8Array(tileCount).fill(-1),
    cast = [...hall.cast],
    castIndex = {};
  cast.forEach((name, index) => (castIndex[name] = index));
  const positions = cast.map(() => -1),
    bodyTiles = [],
    boulders = [],
    mirrors = [],
    emitters = [],
    panels = [];
  let crackCount = 0,
    holeCount = 0,
    orbCount = 0;
  const mirrorStart = [];
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const char = rows[y][x] ?? '#',
        tile = y * width + x,
        channelChar = hall.col?.[y]?.[x];
      if ((channelChar >= '0' && channelChar <= '9' && (channel[tile] = +channelChar), char === '#')) kind[tile] = TILE.WALL;
      else if (char === '~') kind[tile] = TILE.ICE;
      else if (char === 'x') ((kind[tile] = TILE.CRACK), (crackIndex[tile] = crackCount++));
      else if (char === 'o') ((kind[tile] = TILE.HOLE), (holeIndex[tile] = holeCount++));
      else if (char === '$') boulders.push(tile);
      else if (char === '&') ((kind[tile] = TILE.ICE), boulders.push(tile));
      else if (char === '/' || char === '\\')
        ((mirrorIndex[tile] = mirrors.length), mirrors.push(tile), mirrorStart.push(char === '/' ? 0 : 1));
      else if (char in EMITTER_DIRS) ((kind[tile] = TILE.EMIT), emitters.push([tile, EMITTER_DIRS[char]]));
      else if (char === '*') kind[tile] = TILE.CRYSTAL;
      else if (char === 'p') kind[tile] = TILE.PLATE;
      else if (char >= 'a' && char <= 'h') ((kind[tile] = TILE.PANEL), panels.push([char, tile]));
      else if (char === 'G') kind[tile] = TILE.GATE;
      else if (char === 'X') ((kind[tile] = TILE.EXIT), (channel[tile] = 0));
      else if (char === '+') orbIndex[tile] = orbCount++;
      else if (char in castIndex) positions[castIndex[char]] = tile;
      else if (char >= '1' && char <= '9') bodyTiles[+char - 1] = tile;
      else if (char !== ' ' && char !== '.') throw new Error(`unknown tile '${char}' at ${x},${y}`);
    }
  for (const name of cast) if (positions[castIndex[name]] < 0) throw new Error('cast member not placed: ' + name);
  panels.sort((first, second) => (first[0] < second[0] ? -1 : 1));
  const panelNames = panels.map((panel) => panel[0]),
    panelTiles = panels.map((panel) => panel[1]);
  panelTiles.forEach((tile, index) => (panelIndex[tile] = index));
  const toggles = panelNames.map((name, index) => 1 << index);
  for (const wire of hall.wires || []) {
    const from = panelNames.indexOf(wire[0]),
      to = panelNames.indexOf(wire[2]);
    if (from < 0 || to < 0) throw new Error('bad wire ' + wire);
    ((toggles[from] |= 1 << to), wire[1] === '=' && (toggles[to] |= 1 << from));
  }
  const switches = [[], [], [], []];
  for (let tile = 0; tile < tileCount; tile++)
    channel[tile] >= 0 &&
      (kind[tile] === TILE.PLATE
        ? switches[channel[tile]].push(['plate', tile])
        : kind[tile] === TILE.CRYSTAL
          ? switches[channel[tile]].push(['crystal', tile])
          : kind[tile] === TILE.PANEL && switches[channel[tile]].push(['panel', tile, panelIndex[tile]]));
  const pedestals = {};
  for (const [name, [x, y]] of Object.entries(hall.ped || {})) {
    const tile = y * width + x;
    ((pedestals[name] = tile), switches[channel[tile] >= 0 ? channel[tile] : 0].push(['ped', tile, castIndex[name]]));
  }
  const gateChannel = new Int8Array(tileCount).fill(-1);
  for (let tile = 0; tile < tileCount; tile++) kind[tile] === TILE.GATE && (gateChannel[tile] = channel[tile] >= 0 ? channel[tile] : 1);
  const level = {
      d: hall,
      W: width,
      H: height,
      N: tileCount,
      kind: kind,
      colr: channel,
      crk: crackIndex,
      hol: holeIndex,
      pidx: panelIndex,
      mid: mirrorIndex,
      orbI: orbIndex,
      cast: cast,
      ci: castIndex,
      nc: crackCount,
      nh: holeCount,
      no: orbCount,
      np: panelNames.length,
      pname: panelNames,
      pcell: panelTiles,
      tog: toggles,
      mirrors: mirrors,
      mInit: mirrorStart,
      emit: emitters,
      sw: switches,
      ped: pedestals,
      gateCol: gateChannel,
      lockPed: !!hall.lockPed,
      D: [-width, width, -1, 1],
      goal: hall.goal || 'leave',
      R: castIndex.R ?? -1,
      I: castIndex.I ?? -1,
      S: castIndex.S ?? -1,
      K: castIndex.K ?? -1,
      Dg: castIndex.D ?? -1,
    },
    start = {
      p: positions,
      body: bodyTiles.filter((tile) => tile !== void 0),
      b: boulders.sort((first, second) => first - second),
      br: 0,
      fh: 0,
      mr: 0,
      lit: 0,
      orb: 0,
      seal: 0,
    };
  return (settle(level, start), (level.start = start), (level.startKey = encodeState(level, start)), level);
}
/** A state as a short string (one character per number), to compare and store states. */
function encodeState(level, state) {
  const codes = state.p.map((position) => position + 1);
  return (
    codes.push(
      state.body.length,
      ...state.body,
      state.b.length,
      ...state.b,
      state.br,
      state.fh,
      state.mr,
      state.lit,
      state.orb,
      state.seal,
    ),
    String.fromCharCode(...codes)
  );
}
function decodeState(level, key) {
  let cursor = 0;
  const castCount = level.cast.length,
    read = () => key.charCodeAt(cursor++),
    positions = [];
  for (let index = 0; index < castCount; index++) positions.push(read() - 1);
  const bodyLength = read(),
    body = [];
  for (let index = 0; index < bodyLength; index++) body.push(read());
  const boulderCount = read(),
    boulders = [];
  for (let index = 0; index < boulderCount; index++) boulders.push(read());
  return {
    p: positions,
    body: body,
    b: boulders,
    br: read(),
    fh: read(),
    mr: read(),
    lit: read(),
    orb: read(),
    seal: read(),
  };
}
// a state: p (each Regi's tile, -1 once out), body (Regidrago's), b (boulders), and bit sets of broken cracks (br),
// filled holes (fh), turned mirrors (mr), lit panels (lit), eaten orbs (orb), and whether the exit is open (seal)
const copyState = (state) => ({
    p: state.p.slice(),
    body: state.body.slice(),
    b: state.b.slice(),
    br: state.br,
    fh: state.fh,
    mr: state.mr,
    lit: state.lit,
    orb: state.orb,
    seal: state.seal,
  }),
  fillIndex = (level, tile) => (level.kind[tile] === TILE.HOLE ? level.hol[tile] : level.nh + level.crk[tile]),
  // tile checks against a state: an open hole, a filled one, a broken crack, a mirror's orientation, a lit panel, an orb
  holeAt = (level, state, tile) =>
    (level.kind[tile] === TILE.HOLE && !((state.fh >> level.hol[tile]) & 1)) ||
    (level.kind[tile] === TILE.CRACK && (state.br >> level.crk[tile]) & 1 && !((state.fh >> fillIndex(level, tile)) & 1)),
  filledAt = (level, state, tile) =>
    (level.kind[tile] === TILE.HOLE || (level.kind[tile] === TILE.CRACK && (state.br >> level.crk[tile]) & 1)) &&
    ((state.fh >> fillIndex(level, tile)) & 1) === 1,
  brokenAt = (level, state, tile) => level.kind[tile] === TILE.CRACK && ((state.br >> level.crk[tile]) & 1) === 1,
  mirrorAt = (level, state, tile) => (level.mid[tile] < 0 ? -1 : level.mInit[level.mid[tile]] ^ ((state.mr >> level.mid[tile]) & 1)),
  panelLit = (level, state, tile) => level.pidx[tile] >= 0 && ((state.lit >> level.pidx[tile]) & 1) === 1,
  orbLeft = (level, state, tile) => level.orbI[tile] >= 0 && !((state.orb >> level.orbI[tile]) & 1);
/**
 * What a state looks like: what occupies each tile (2 body, 3 boulder, 10 + n a Regi), the tiles the beams cross, the crystals
 * hit and the panels lit; with withPaths, each beam's path for drawing.
 */
function scan(level, state, withPaths = false) {
  const { N: tileCount, kind: kind, D: offsets } = level,
    occupied = new Int8Array(tileCount);
  state.p.forEach((tile, index) => {
    tile >= 0 && (occupied[tile] = 10 + index);
  });
  for (const tile of state.body) occupied[tile] = 2;
  for (const tile of state.b) occupied[tile] = 3;
  const beam = new Uint8Array(tileCount),
    crystalHit = new Uint8Array(tileCount),
    litPanels = [],
    paths = withPaths ? [] : null;
  for (const [start, direction] of level.emit) {
    let tile = start,
      dir = direction,
      steps = 0;
    const path = withPaths
      ? [
          {
            i: start,
            d: dir,
          },
        ]
      : null;
    for (; steps++ < 4 * tileCount && ((tile += offsets[dir]), !(tile < 0 || tile >= tileCount));) {
      const tileKind = kind[tile];
      if (tileKind === TILE.WALL || tileKind === TILE.EMIT || (tileKind === TILE.EXIT && !state.seal)) {
        path?.push({
          i: tile,
          d: dir,
          stop: 'wall',
        });
        break;
      }
      if (tileKind === TILE.CRYSTAL) {
        ((crystalHit[tile] = 1),
          path?.push({
            i: tile,
            d: dir,
            stop: 'crystal',
          }));
        break;
      }
      if (tileKind === TILE.GATE && !gateOpenAt(level, state, tile, occupied, crystalHit)) {
        path?.push({
          i: tile,
          d: dir,
          stop: 'gate',
        });
        break;
      }
      if (occupied[tile]) {
        path?.push({
          i: tile,
          d: dir,
          stop: 'thing',
        });
        break;
      }
      const mirror = level.mid[tile];
      if (mirror >= 0) {
        const out = (level.mInit[mirror] ^ ((state.mr >> mirror) & 1)) === 0 ? [3, 2, 1, 0][dir] : [2, 3, 0, 1][dir];
        (path?.push({
          i: tile,
          d: dir,
          out: out,
          mirror: true,
        }),
          (dir = out),
          (beam[tile] = 1));
        continue;
      }
      ((beam[tile] = 1),
        path?.push({
          i: tile,
          d: dir,
        }),
        tileKind === TILE.PANEL && litPanels.push(level.pidx[tile]));
    }
    paths?.push(path);
  }
  return {
    occ: occupied,
    beam: beam,
    hitC: crystalHit,
    litBy: litPanels,
    paths: paths,
  };
}
function gateOpenAt(level, state, tile, occupied, crystalHit) {
  return channelOn(level, state, level.gateCol[tile], occupied, crystalHit);
}
/** Whether every switch of a channel is on (a channel without switches is on only if it is channel 0, the exit). */
function channelOn(level, state, channel, occupied, crystalHit) {
  const switches = level.sw[channel];
  if (!switches.length) return channel === 0;
  for (const [type, tile, extra] of switches)
    if (type === 'plate') {
      if (occupied[tile] !== 2 && !(level.Dg >= 0 && state.p[level.Dg] === tile)) return false;
    } else if (type === 'crystal') {
      if (!crystalHit[tile]) return false;
    } else if (type === 'panel') {
      if (!((state.lit >> extra) & 1)) return false;
    } else if (type === 'ped' && state.p[extra] !== tile) return false;
  return true;
}
function gatesOpen(level, state, scanned = scan(level, state)) {
  return [0, 1, 2, 3].map((channel) => channelOn(level, state, channel, scanned.occ, scanned.hitC));
}
function switchOn(level, state, entry, scanned = scan(level, state)) {
  const [type, tile, extra] = entry;
  return type === 'plate'
    ? scanned.occ[tile] === 2 || (level.Dg >= 0 && state.p[level.Dg] === tile)
    : type === 'crystal'
      ? !!scanned.hitC[tile]
      : type === 'panel'
        ? ((state.lit >> extra) & 1) === 1
        : state.p[extra] === tile;
}
/** Lights the panels the beams reach and opens the exit when channel 0 turns on, until nothing changes. */
function settle(level, state) {
  for (let round = 0; round < 3; round++) {
    const scanned = scan(level, state);
    let changed = false;
    for (const panel of scanned.litBy) (state.lit >> panel) & 1 || ((state.lit |= 1 << panel), (changed = true));
    if ((!state.seal && channelOn(level, state, 0, scanned.occ, scanned.hitC) && ((state.seal = 1), (changed = true)), !changed)) break;
  }
}
// a Regi on its own pedestal can't move again when the hall locks pedestals
const isStone = (level, state, member) => level.lockPed && state.p[member] >= 0 && level.ped[level.cast[member]] === state.p[member];
/** The state after moving a Regi one way, or null if it cannot move. */
function move(level, state, member, direction, scanned = scan(level, state)) {
  if (state.p[member] < 0 || (level.lockPed && level.ped[level.cast[member]] === state.p[member])) return null;
  const { kind: kind, D: offsets, N: tileCount } = level,
    delta = offsets[direction],
    gates = gatesOpen(level, state, scanned),
    result = copyState(state),
    isDrago = member === level.Dg,
    name = level.cast[member],
    blocked = (tile) =>
      tile < 0 ||
      tile >= tileCount ||
      kind[tile] === TILE.WALL ||
      kind[tile] === TILE.EMIT ||
      kind[tile] === TILE.CRYSTAL ||
      (kind[tile] === TILE.GATE && !gates[level.gateCol[tile]]) ||
      (kind[tile] === TILE.EXIT && !result.seal) ||
      holeAt(level, result, tile) ||
      level.mid[tile] >= 0,
    isLitPanel = (tile) => kind[tile] === TILE.PANEL && (result.lit >> level.pidx[tile]) & 1,
    crack = (tile, by) => {
      kind[tile] === TILE.CRACK && by !== 'I' && !((result.br >> level.crk[tile]) & 1) && (result.br |= 1 << level.crk[tile]);
    },
    stepOnPanel = (tile) => {
      if (kind[tile] === TILE.PANEL) {
        const panel = level.pidx[tile];
        (result.lit >> panel) & 1 || (result.lit = (result.lit | (1 << panel)) ^ (level.tog[panel] & ~(1 << panel)));
      }
    };
  if (isDrago) {
    const head = result.p[member],
      target = head + delta;
    if (target < 0 || target >= tileCount || level.mid[target] >= 0) return null;
    const eatsOrb = level.orbI[target] >= 0 && !((result.orb >> level.orbI[target]) & 1),
      tail = result.body.length ? result.body[result.body.length - 1] : -1;
    if (
      (result.body.length && target === result.body[0]) ||
      blocked(target) ||
      (scanned.occ[target] && !(scanned.occ[target] === 2 && target === tail && !eatsOrb)) ||
      scanned.beam[target] ||
      isLitPanel(target)
    )
      return null;
    if (kind[target] === TILE.EXIT) return ((result.p[member] = -1), (result.body = []), settle(level, result), result);
    if ((eatsOrb && (result.orb |= 1 << level.orbI[target]), result.body.unshift(head), !eatsOrb)) {
      const dropped = result.body.pop();
      dropped !== target && crack(dropped, 'D');
    }
    return ((result.p[member] = target), stepOnPanel(target), settle(level, result), result);
  }
  let at = result.p[member],
    moved = false,
    firstStep = true;
  const occupied = scanned.occ.slice();
  occupied[at] = 0;
  for (let stepCount = 0; stepCount < 64; stepCount++) {
    const target = at + delta;
    if (target < 0 || target >= tileCount) break;
    const mirror = level.mid[target];
    if (mirror >= 0) {
      if (name === 'S' && firstStep) return ((result.mr ^= 1 << mirror), settle(level, result), result);
      break;
    }
    if (occupied[target] === 3) {
      if (name !== 'R' || !firstStep) break;
      const boulder = result.b.indexOf(target);
      let boulderAt = target + delta,
        boulderEnd = target;
      const blocksBoulder = (tile) =>
        tile < 0 ||
        tile >= tileCount ||
        occupied[tile] ||
        level.mid[tile] >= 0 ||
        [TILE.WALL, TILE.EMIT, TILE.CRYSTAL, TILE.PANEL, TILE.EXIT].includes(kind[tile]) ||
        (kind[tile] === TILE.GATE && !gates[level.gateCol[tile]]);
      if (blocksBoulder(boulderAt)) break;
      let fellIn = false;
      for (let pushCount = 0; pushCount < 64; pushCount++) {
        if (holeAt(level, result, boulderAt)) {
          (crack(boulderEnd, 'b'), (result.fh |= 1 << fillIndex(level, boulderAt)), (fellIn = true));
          break;
        }
        if ((crack(boulderEnd, 'b'), (boulderEnd = boulderAt), kind[boulderAt] !== TILE.ICE)) break;
        const ahead = boulderAt + delta;
        if (blocksBoulder(ahead) && !holeAt(level, result, ahead)) break;
        boulderAt = ahead;
      }
      if (
        (fellIn ? result.b.splice(boulder, 1) : ((result.b[boulder] = boulderEnd), result.b.sort((first, second) => first - second)),
        (occupied[target] = 0),
        fellIn || (occupied[boulderEnd] = 3),
        crack(at, name),
        (at = target),
        (moved = true),
        (firstStep = false),
        stepOnPanel(target),
        kind[target] !== TILE.ICE)
      )
        break;
      continue;
    }
    if (occupied[target] || blocked(target) || (scanned.beam[target] && name !== 'S') || (isLitPanel(target) && name !== 'K')) break;
    if (kind[target] === TILE.EXIT) return ((result.p[member] = -1), crack(at, name), settle(level, result), result);
    if ((crack(at, name), (at = target), (moved = true), (firstStep = false), stepOnPanel(target), kind[target] !== TILE.ICE)) break;
  }
  return moved ? ((result.p[member] = at), settle(level, result), result) : null;
}
/** Every move from a state, as [Regi letter + direction, new state key]. */
function successors(level, key) {
  const state = decodeState(level, key),
    scanned = scan(level, state),
    moves = [];
  for (let member = 0; member < level.cast.length; member++)
    for (let direction = 0; direction < 4; direction++) {
      const after = move(level, state, member, direction, scanned);
      after && moves.push([level.cast[member] + DIRS[direction], encodeState(level, after)]);
    }
  return moves;
}
const wonState = (level, state) => (level.goal === 'seal' ? !!state.seal : state.p.every((position) => position < 0));
function won(level, key) {
  return wonState(level, decodeState(level, key));
}
/** A game of one hall: the level, the state, the Regi in play, and counts of steps, switches and restarts. */
function newHall(hall, level = parse(hall)) {
  return {
    L: level,
    s: copyState(level.start),
    act: 0,
    steps: 0,
    swaps: 0,
    restarts: 0,
    solved: false,
  };
}
const nextActive = (level, state, from) => {
  for (let offset = 0; offset < level.cast.length; offset++) {
    const member = (from + offset) % level.cast.length;
    if (state.p[member] >= 0) return member;
  }
  return from;
};
function pick(game, name) {
  const member = game.L.ci[name];
  return member == null || game.s.p[member] < 0 || game.solved ? false : (member !== game.act && ((game.act = member), game.swaps++), true);
}
function step(game, direction) {
  if (game.solved) return null;
  const next = move(game.L, game.s, game.act, direction);
  if (!next) return null;
  const previous = game.s;
  return (
    (game.s = next),
    game.steps++,
    next.p[game.act] < 0 && (game.act = nextActive(game.L, next, game.act)),
    wonState(game.L, next) && (game.solved = true),
    {
      from: previous,
      to: next,
    }
  );
}
function restartHall(game) {
  ((game.s = copyState(game.L.start)), (game.act = 0), game.restarts++, (game.solved = false));
}
/** Checks a solution of one hall: 'U', 'D', 'L', 'R' move, a Regi's lowercase letter switches to it, 'X' restarts. */
function replay(hall, moves, level = parse(hall)) {
  const game = newHall(hall, level);
  for (let index = 0; index < moves.length; index++) {
    const command = moves[index];
    let ok;
    if (command === 'X') (restartHall(game), (ok = true));
    else if (command in PICK) ok = pick(game, PICK[command]);
    else {
      const direction = DIRS.indexOf(command);
      ok = direction >= 0 && !!step(game, direction);
    }
    if (!ok)
      return {
        ok: false,
        solved: game.solved,
        steps: game.steps,
        swaps: game.swaps,
        restarts: game.restarts,
        at: index,
      };
  }
  return {
    ok: true,
    solved: game.solved,
    steps: game.steps,
    swaps: game.swaps,
    restarts: game.restarts,
    at: -1,
  };
}
/** Checks the solutions of a series of halls, separated by '|'. */
function replayAll(halls, solution) {
  const parts = Array.isArray(solution) ? solution : String(solution).split('|'),
    total = {
      ok: true,
      solved: false,
      halls: 0,
      steps: 0,
      swaps: 0,
      restarts: 0,
      at: -1,
    };
  if (parts.length > halls.length)
    return {
      ...total,
      ok: false,
      at: halls.length,
    };
  for (let index = 0; index < parts.length; index++) {
    const result = replay(halls[index], parts[index]);
    if (((total.steps += result.steps), (total.swaps += result.swaps), (total.restarts += result.restarts), !result.ok))
      return {
        ...total,
        ok: false,
        at: index,
      };
    if (!result.solved) {
      if (index < parts.length - 1)
        return {
          ...total,
          ok: false,
          at: index,
        };
      break;
    }
    total.halls++;
  }
  return ((total.solved = total.halls === halls.length), total);
}
export {
  DIRS,
  NAMES,
  ORDER,
  PICK,
  TILE as T,
  brokenAt,
  copyState,
  decodeState as dec,
  encodeState as enc,
  scan as env,
  filledAt,
  gatesOpen,
  holeAt,
  isStone,
  mirrorAt,
  move,
  newHall,
  orbLeft,
  panelLit,
  parse,
  pick,
  replay,
  replayAll,
  restartHall,
  step,
  successors,
  switchOn,
  won,
  wonState,
};
