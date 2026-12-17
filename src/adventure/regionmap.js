// The region map's picture and its places, made from the game's own maps (so it is always the real Asterra): every outdoor map
// is set where its edges put it (walking off one lands on the next), drawn small from its real tiles (two tiles to a pixel:
// paths, water, woods, sand, rock, roofs), and the land between is filled in: woods, hills, dunes, snow, cloud, the sea round it.
// Plain arithmetic, no canvas: it also runs in Node, to look at the map without a browser.
//   buildRegion(MAPS) -> { w, h, data (RGBA), nodes: [{ id, name, kind, x, y, r: [x0, y0, x1, y1] }], links: [[idA, idB]], flight }
const S = 0.5,
  PAD = 14; // pixels per tile; the sea round the land
// The frozen north is reached by air (from Highcrest Spire's top) and has no edge to walk in by: it is set here, north of the
// middle of the land, west of the cloud towns. (A world-design choice, Sondre's to change: one line.)
const NORTH = { frostmere: [232, 22] };
// places entered through a door, marked at that door: [the map the door is on, the place]
const DOORS = [
  ['route2', 'echohollow'],
  ['thornwick', 'duneruins'],
  ['route8', 'cinderhorn'],
  ['route11', 'hoarfrostcave'],
  ['victoryroad', 'crownspire'],
];
const HOUSE = /^(house|bighouse|center|mart|gym|lab|duskcottage|witchcottage|glcottage|dojo|dragonhall|mmtemple|lighthouse|windmill)/;
const hex = (c) => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
const C = Object.fromEntries(
  Object.entries({
    deep: '#2b4f9e',
    sea: '#3767bd',
    shal: '#4f8cd8',
    foam: '#b6dcf4',
    wave: '#5d95dc',
    grass: '#74c44e',
    grass2: '#69b946',
    tall: '#3f9c3c',
    wood: '#2f7c38',
    wood2: '#256631',
    wood3: '#48963f',
    path: '#ecd592',
    pave: '#cfc8b6',
    plank: '#b88a54',
    sand: '#f3e6ae',
    dune: '#ecd28a',
    dune2: '#dcbd72',
    dgrass: '#c2ac5c',
    drock: '#b3854f',
    drock2: '#916a3d',
    rock: '#96907f',
    rock2: '#77715f',
    rock3: '#b4ae9c',
    ash: '#75615a',
    ash2: '#69564f',
    vrock: '#4b3b37',
    vrock2: '#3a2c2a',
    lava: '#f4691f',
    lava2: '#ffb238',
    cwall: '#4a403a',
    cfloor: '#8a7964',
    snow: '#f3f7fb',
    snow2: '#dfe8f2',
    ice: '#bfe6f6',
    pine: '#3d7d6b',
    srock: '#9aa6b8',
    cloud: '#f6f9ff',
    cloud2: '#dde8f8',
    skyway: '#c9d2e4',
    roof: '#d8402c',
    roofc: '#f0f0f0',
    roofm: '#3c6edc',
    roofg: '#f2b632',
    wall: '#f4ead4',
    bog: '#5d8f4a',
    bogw: '#3f6f8f',
  }).map(([k, v]) => [k, hex(v)]),
);
// what a tile is, for the picture: w water, p path, q paving, b planks, h a roof (set from the objects), then the ground kinds
const WATER = 'wqhF',
  kindOf = (ch, biome) =>
    WATER.includes(ch)
      ? 'w'
      : ch === 'p'
        ? 'p'
        : ch === 'Q' || ch === '='
          ? 'q'
          : ch === 'B'
            ? 'b'
            : ch === 'T'
              ? 'T'
              : ch === 'P'
                ? 'P'
                : ch === 'x' || ch === 'R' || ch === 'k' || ch === 'L'
                  ? 'x'
                  : 'gyYau'.includes(ch)
                    ? 'g'
                    : ch === 's'
                      ? 's'
                      : ch === 'l'
                        ? 'l'
                        : ch === 'i'
                          ? 'i'
                          : ch === 'C'
                            ? 'C'
                            : ch === 'c'
                              ? 'c'
                              : ch === '~'
                                ? '~'
                                : ch === 'Z' || ch === 'z' || (ch === 'v' && biome === 'sky')
                                  ? 'Z'
                                  : '.';
const RANK = 'hpqbwlTPxCZgis.c~'; // which kind a pixel shows when its four tiles differ: roads and roofs first
const hash = (x, y) => {
  let n = (x * 374761393 + y * 668265263) | 0;
  n = ((n ^ (n >>> 13)) * 1274126177) | 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};
const vnoise = (x, y) => {
  const xi = Math.floor(x),
    yi = Math.floor(y),
    fx = x - xi,
    fy = y - yi,
    u = fx * fx * (3 - 2 * fx),
    v = fy * fy * (3 - 2 * fy);
  return (hash(xi, yi) * (1 - u) + hash(xi + 1, yi) * u) * (1 - v) + (hash(xi, yi + 1) * (1 - u) + hash(xi + 1, yi + 1) * u) * v;
};

// where every outdoor map sits, in tiles: breadth first from Brackwater along the edges, then the north
export function layout(MAPS) {
  const pos = {},
    q = [];
  const put = (id, x, y) => {
    if (!MAPS[id] || pos[id]) return;
    pos[id] = [x, y];
    q.push(id);
  };
  const run = () => {
    while (q.length) {
      const id = q.shift(),
        m = MAPS[id],
        [x, y] = pos[id];
      for (const side of ['north', 'south', 'east', 'west']) {
        const E = m[side],
          n = E?.to && MAPS[E.to];
        if (!n) continue;
        const dx = E.dx || 0,
          dy = E.dy || 0;
        if (side === 'north') put(E.to, x - dx, y - n.h);
        else if (side === 'south') put(E.to, x - dx, y + m.h);
        else if (side === 'east') put(E.to, x + m.w, y - dy);
        else put(E.to, x - n.w, y - dy);
      }
    }
  };
  put('brackwater', 0, 383);
  run();
  for (const [id, [x, y]] of Object.entries(NORTH)) {
    put(id, x, y);
    run();
  }
  // Farwind Isle (the Battle Frontier) is reached by the ferry from Pearlcove and has no edge either: out at sea, west of it
  if (pos.pearlcove && MAPS.farwind) {
    const [px, py] = pos.pearlcove;
    put('farwind', px - MAPS.farwind.w - 58, py + 4);
    run();
  }
  let x0 = 1e9,
    y0 = 1e9,
    x1 = -1e9,
    y1 = -1e9;
  for (const [id, [x, y]] of Object.entries(pos)) {
    const m = MAPS[id];
    x0 = Math.min(x0, x);
    y0 = Math.min(y0, y);
    x1 = Math.max(x1, x + m.w);
    y1 = Math.max(y1, y + m.h);
  }
  for (const id of Object.keys(pos)) {
    pos[id][0] -= x0;
    pos[id][1] -= y0;
  }
  return { pos, tw: x1 - x0, th: y1 - y0 };
}

export function buildRegion(MAPS) {
  const { pos, tw, th } = layout(MAPS),
    W = Math.ceil(tw * S) + PAD * 2,
    H = Math.ceil(th * S) + PAD * 2;
  const kind = new Array(W * H).fill(null),
    bio = new Array(W * H).fill(null),
    roofOf = new Uint8Array(W * H); // per pixel: what it is, in which biome
  const areas = Object.keys(pos).map((id) => ({ id, m: MAPS[id], x: pos[id][0], y: pos[id][1] }));
  for (const { m, x: ax, y: ay } of areas) {
    const biome = m.biome || 'plain',
      roofs = new Map();
    for (const o of m.objects || []) {
      const k = HOUSE.exec(o.kind || '');
      if (!k) continue;
      const t = k[1] === 'center' ? 2 : k[1] === 'mart' ? 3 : k[1] === 'gym' ? 4 : 1;
      for (let j = o.y; j < o.y + (o.h || 1); j++) for (let i = o.x; i < o.x + (o.w || 1); i++) roofs.set(j * m.w + i, t);
    }
    for (let py = Math.floor(ay * S); py < Math.ceil((ay + m.h) * S); py++)
      for (let px = Math.floor(ax * S); px < Math.ceil((ax + m.w) * S); px++) {
        let best = null,
          roof = 0;
        for (let j = 0; j < 2; j++)
          for (let i = 0; i < 2; i++) {
            const tx = Math.floor(px / S) + i - ax,
              ty = Math.floor(py / S) + j - ay;
            if (tx < 0 || ty < 0 || tx >= m.w || ty >= m.h) continue;
            const r = roofs.get(ty * m.w + tx),
              k = r ? 'h' : kindOf(m.at(tx, ty), biome);
            if (r) roof = r;
            if (best == null || RANK.indexOf(k) < RANK.indexOf(best)) best = k;
          }
        if (best == null) continue;
        const o = (py + PAD) * W + px + PAD;
        kind[o] = best;
        bio[o] = biome;
        roofOf[o] = roof;
      }
  }
  // the land between the maps: each empty pixel takes after the nearest map pixel, if that is land and near enough (the coast wobbles)
  const src = new Int32Array(W * H).fill(-1),
    dist = new Float32Array(W * H).fill(1e9);
  let ring = [];
  for (let o = 0; o < W * H; o++)
    if (kind[o]) {
      src[o] = o;
      dist[o] = 0;
      ring.push(o);
    }
  while (ring.length) {
    const next = [];
    for (const o of ring) {
      const x = o % W,
        y = (o - x) / W;
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
        [1, 1],
        [-1, 1],
        [1, -1],
        [-1, -1],
      ]) {
        const X = x + dx,
          Y = y + dy;
        if (X < 0 || Y < 0 || X >= W || Y >= H) continue;
        const n = Y * W + X,
          s = src[o],
          sx = s % W,
          sy = (s - sx) / W,
          d = Math.hypot(X - sx, Y - sy);
        if (d < dist[n] - 0.01 && d < 16) {
          dist[n] = d;
          src[n] = s;
          next.push(n);
        }
      }
    }
    ring = next;
  }
  const land = new Uint8Array(W * H),
    wild = new Array(W * H).fill(null);
  for (let o = 0; o < W * H; o++) {
    const x = o % W,
      y = (o - x) / W;
    if (kind[o]) {
      land[o] = kind[o] === 'w' || kind[o] === '~' ? 0 : 1;
      continue;
    }
    const s = src[o];
    if (s < 0) continue;
    const k = kind[s],
      b = bio[s];
    if (k === 'w' || (k === '~' && b !== 'sky')) continue;
    const reach = b === 'sky' ? 5 + 5 * vnoise(x / 6, y / 6) : 4 + 9 * vnoise(x / 9 + 40, y / 9 + 7);
    if (dist[o] <= reach) {
      land[o] = 1;
      wild[o] = b;
    }
  }
  // the open sea: every bit of water the outer sea reaches (a harbour, a sea route), so it is shaded as one sea; a lake stays a lake
  const open = new Uint8Array(W * H);
  {
    let r1 = [];
    for (let o = 0; o < W * H; o++)
      if (!land[o] && !kind[o]) {
        open[o] = 1;
        r1.push(o);
      }
    while (r1.length) {
      const nx = [];
      for (const o of r1) {
        const x = o % W,
          y = (o - x) / W;
        for (const [dx, dy] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ]) {
          const X = x + dx,
            Y = y + dy;
          if (X < 0 || Y < 0 || X >= W || Y >= H) continue;
          const n = Y * W + X;
          if (!open[n] && !land[n] && bio[n] !== 'sky' && bio[n] !== 'rain') {
            open[n] = 1;
            nx.push(n);
          }
        }
      }
      r1 = nx;
    }
  }
  // paint
  const data = new Uint8ClampedArray(W * H * 4),
    put = (o, c) => {
      data[o * 4] = c[0];
      data[o * 4 + 1] = c[1];
      data[o * 4 + 2] = c[2];
      data[o * 4 + 3] = 255;
    };
  const seaDist = new Float32Array(W * H).fill(99);
  {
    let r2 = [];
    for (let o = 0; o < W * H; o++)
      if (land[o]) {
        seaDist[o] = 0;
        r2.push(o);
      }
    for (let d = 1; d <= 6 && r2.length; d++) {
      const nx = [];
      for (const o of r2) {
        const x = o % W,
          y = (o - x) / W;
        for (const [dx, dy] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ]) {
          const X = x + dx,
            Y = y + dy;
          if (X < 0 || Y < 0 || X >= W || Y >= H) continue;
          const n = Y * W + X;
          if (seaDist[n] > d) {
            seaDist[n] = d;
            nx.push(n);
          }
        }
      }
      r2 = nx;
    }
  }
  // (drawn as a map, not as the tiles shrunk: flat land in two broad tones per kind of country, woods and peaks in soft clumps, roads,
  //  bridges, streets and water kept where they really run, and no roofs, tall-grass patches or single-pixel specks. The blind judges,
  //  2026-12-06 round 4: "roofs, paths and props become noisy specks, and towns are hard to tell from terrain")
  const woods = (x, y) => (vnoise(x / 5 + 3, y / 5) < 0.42 ? C.wood2 : C.wood),
    pines = (x, y) => (vnoise(x / 3.2, y / 3.2 + 5) < 0.46 ? C.pine : vnoise(x / 6, y / 6) < 0.4 ? C.snow2 : C.snow);
  const GROUND = {
    plain: ['grass', 'grass2'],
    woods: ['grass2', 'grass'],
    rain: ['bog', 'grass2'],
    beach: ['grass', 'grass2'],
    desert: ['dune', 'sand'],
    volcano: ['ash', 'ash2'],
    cave: ['cfloor', 'cfloor'],
    sky: ['skyway', 'skyway'],
    snow: ['snow', 'snow2'],
    underwater: ['shal', 'sea'],
  };
  const ROCK = {
    desert: ['dune2', 'dune2'],
    volcano: ['vrock', 'vrock2'],
    snow: ['srock', 'rock2'],
    sky: ['cloud2', 'skyway'],
    cave: ['cwall', 'vrock2'],
  };
  const ground = (x, y, b) => {
    const G = GROUND[b] || GROUND.plain;
    return C[vnoise(x / 9, y / 9) < 0.5 ? G[0] : G[1]];
  };
  for (let o = 0; o < W * H; o++) {
    const x = o % W,
      y = (o - x) / W,
      k = kind[o],
      b = bio[o] || wild[o] || 'plain';
    let c;
    if (open[o]) {
      const sd = seaDist[o];
      c = sd <= 1 ? C.foam : sd <= 3 ? C.shal : sd <= 5 ? C.sea : vnoise(x / 30, y / 30) < 0.42 ? C.deep : C.sea;
    } // the open sea: lighter by the shore
    else if (k === 'w' || (k == null && !land[o])) c = b === 'rain' ? (vnoise(x / 4, y / 4) < 0.5 ? C.bogw : C.sea) : C.shal;
    else if (k === '~' || k === 'Z') c = vnoise(x / 5, y / 5) < 0.35 ? C.cloud2 : C.cloud;
    else if (k === 'p') c = b === 'snow' ? C.srock : b === 'volcano' || b === 'cave' ? C.dune2 : C.path;
    else if (k === 'q') c = C.pave;
    else if (k === 'b') c = C.plank;
    else if (k === 'l') c = C.lava;
    else if (k === 'i') c = C.ice;
    else if (k === 's') c = C.sand;
    else if (k === 'C') c = C.cwall;
    else if (k === 'c') c = C.cfloor;
    else if (k === 'T') c = b === 'snow' ? pines(x, y) : woods(x, y);
    else if (k === 'P') c = pines(x, y);
    else if (k === 'x') {
      const R = ROCK[b] || ['rock', 'rock2'];
      c = C[vnoise(x / 4 + 9, y / 4) < 0.45 ? R[1] : R[0]];
    } else if (k === 'h' || k === 'g' || k === '.')
      c = ground(x, y, b); // (a house, tall grass and open ground are all the country they stand in)
    else {
      // the wilds between the maps, after their neighbour: woods, hills, dunes, peaks, cloud
      const n = vnoise(x / 4, y / 4);
      if (b === 'sky') c = vnoise(x / 5, y / 5) < 0.35 ? C.cloud2 : C.cloud;
      else if (b === 'desert') c = n < 0.26 ? C.dune2 : vnoise(x / 2.5, y / 7) < 0.4 ? C.dune : C.sand;
      else if (b === 'volcano' || b === 'cave') c = n < 0.45 ? C.vrock2 : C.vrock;
      else if (b === 'snow') c = n < 0.38 ? pines(x, y) : vnoise(x / 6, y / 6) < 0.4 ? C.snow2 : C.snow;
      else c = n > 0.74 ? (vnoise(x / 2, y / 2) < 0.5 ? C.rock2 : C.rock) : woods(x, y);
    }
    put(o, c);
  }
  // the places
  const px = (v) => Math.round(v * S) + PAD,
    nodes = [],
    links = [];
  const kindOfMap = (id, m) => (m.fly || id === 'brackwater' ? 'town' : /^route\d/.test(id) ? 'route' : 'place');
  for (const { id, m, x, y } of areas) {
    const k = kindOfMap(id, m),
      cx = k === 'town' && m.fly ? x + m.fly.x : x + m.w / 2,
      cy = k === 'town' && m.fly ? y + m.fly.y : y + m.h / 2;
    nodes.push({ id, name: m.name, kind: k, x: px(cx), y: px(cy), r: [px(x), px(y), px(x + m.w), px(y + m.h)] });
    for (const side of ['north', 'south', 'east', 'west']) {
      const to = m[side]?.to;
      if (to && pos[to] && id < to) links.push([id, to]);
    }
  }
  for (const [on, id] of DOORS) {
    const m = MAPS[on],
      d = MAPS[id],
      w = (m?.warps || []).find((w) => w.to === id);
    if (!m || !d || !w || !pos[on]) continue;
    const X = px(pos[on][0] + w.x + 0.5),
      Y = px(pos[on][1] + w.y + 0.5);
    nodes.push({ id, name: d.name, kind: id === 'crownspire' ? 'league' : 'cave', x: X, y: Y, r: [X - 3, Y - 3, X + 3, Y + 3], door: on });
  }
  // the towns' marks: a little house, white under a red roof, inked (the League's roof is gold); a cave is a dark mouth
  const INK = hex('#1c1f3a'),
    dot = (x, y, c) => {
      if (x >= 0 && y >= 0 && x < W && y < H) put(y * W + x, c);
    };
  const HOUSE_PIC = ['....I....', '...IRI...', '..IRRRI..', '.IRRRRRI.', 'IRRRRRRRI', 'IIWWWWWII', '.IWWDWWI.', '.IWWDWWI.', '.IIIIIII.'];
  for (const n of nodes) {
    if (n.kind === 'town' || n.kind === 'league') {
      const g = n.kind === 'league',
        col = { I: INK, R: g ? C.roofg : C.roof, W: hex('#ffffff'), D: g ? hex('#b5791c') : hex('#3a4a8c') };
      HOUSE_PIC.forEach((row, j) =>
        [...row].forEach((ch, i) => {
          if (ch !== '.') dot(n.x + i - 4, n.y + j - 4, col[ch]);
        }),
      );
    } else if (n.kind === 'cave') {
      for (let j = -2; j <= 1; j++)
        for (let i = -2; i <= 2; i++) {
          if (j === -2 && Math.abs(i) === 2) continue;
          dot(n.x + i, n.y + j, j >= -1 && Math.abs(i) <= 1 ? hex('#15131c') : hex('#8a8474'));
        }
    }
  }
  const sp = nodes.find((n) => n.id === 'stormcrest'),
    r11 = nodes.find((n) => n.id === 'route11');
  return {
    w: W,
    h: H,
    data,
    nodes,
    links,
    flight:
      sp && r11
        ? [
            [sp.x, sp.r[1] + 3],
            [r11.x, r11.r[1] + 2],
          ]
        : null,
  };
}
