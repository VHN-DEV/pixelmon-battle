// Engine patch 82-arena-things: the pictures of what stands on the arenas: rocks, blocks of ice, trees, bushes, tall grass.
//
// They are painted here, a pixel to a battle unit as the engine's own arenas are, each from a seed, so that no two are alike. A picture
// is not flat: beside its colours it keeps which part of the thing each pixel is of (a facet, a clump of leaves, wood), for that is what
// breaks off, burns or melts (states.js).

/** Colours from the outline to the lightest. */
const PB_ROCK_TONES = {
  soil: ['#3a2a24', '#6e5140', '#987456', '#c09a70', '#e0c094', '#f6e2bc'],
  stone: ['#26262e', '#4a4c58', '#6c7080', '#9298a6', '#b8bec8', '#e0e6ea'],
  hot: ['#1c1214', '#3a2826', '#56403a', '#766058', '#988278', '#bcaa9e'],
  snow: ['#28304a', '#48546e', '#68788e', '#8e9fb0', '#b6c6d2', '#e2ecf2'],
};
const PB_BLOCK_TONES = ['#2c5c9c', '#5a9cd6', '#86c0ea', '#b2dcf6', '#daf2fd', '#ffffff'];
const PB_SNOW_TONES = ['#8ea6cc', '#bccfe6', '#dfeaf6', '#ffffff'];
const PB_WOOD_TONES = ['#2c1a18', '#553526', '#7c5236', '#a5744a', '#cb9c66'];
const PB_LEAF_TONES = {
  summer: ['#10302e', '#1c5140', '#2f7a4a', '#55a352', '#8dc95e', '#c6e884'],
  forest: ['#0b2a2e', '#174844', '#236655', '#378660', '#58a568', '#8ac67e'],
  autumn: ['#4c1a18', '#8e3420', '#c45a22', '#e6872e', '#f8b848', '#fde48a'],
  pine: ['#0c2430', '#153e40', '#20594c', '#357858', '#5a9a6a', '#8cbf86'],
};

/** What part of a thing a pixel is of; from PB_PART.facet on: that facet, or that clump of leaves. */
const PB_PART = { none: 0, wood: 1, snow: 2, facet: 8 };

const pbInk = (hex) =>
  (0xff000000 | (parseInt(hex.slice(5, 7), 16) << 16) | (parseInt(hex.slice(3, 5), 16) << 8) | parseInt(hex.slice(1, 3), 16)) >>> 0;
const pbInks = Object.fromEntries(
  Object.entries({ ...PB_ROCK_TONES, ...PB_LEAF_TONES, ice: PB_BLOCK_TONES, fallen: PB_SNOW_TONES, wood: PB_WOOD_TONES }).map(
    ([name, tones]) => [name, tones.map(pbInk)],
  ),
);

/** Where the light comes from (up is less y), as in the engine's arenas: from above, on the left, before the picture. */
const PB_LIGHT = [-0.46, -0.72, 0.52];
const pbLit = (x, y, z) => x * PB_LIGHT[0] + y * PB_LIGHT[1] + z * PB_LIGHT[2];

/**
 * An empty picture.
 * @param {number} wide
 * @param {number} high
 * @param {number} foot how far down it the thing stands on the floor, at its middle
 */
function pbBlank(wide, high, foot) {
  return { wide, high, foot, inks: new Uint32Array(wide * high), parts: new Uint8Array(wide * high) };
}

/** Darkens the rim of all that is painted: a pixel with nothing beside it. */
function pbOutline({ wide, high, inks, parts }, inkOf) {
  const rim = [];
  for (let i = 0; i < inks.length; i++) {
    if (!inks[i]) continue;
    const x = i % wide,
      y = (i / wide) | 0;
    if (!x || !y || x === wide - 1 || y === high - 1 || !inks[i - 1] || !inks[i + 1] || !inks[i - wide] || !inks[i + wide]) rim.push(i);
  }
  for (const i of rim) inks[i] = inkOf(parts[i], i);
}

/**
 * Stones cut by flat facets, or blocks of ice: each lump is what a few planes leave between them.
 * @param {number} seed
 * @param {number} wide
 * @param {number} high
 * @param {{ x: number, y: number, r: number, tall: number }[]} lumps from the back one to the front one, in shares of the picture's half width
 * @param {number[]} tones
 * @param {number} bright the tone of a facet the light runs along
 */
function pbPaintLumps(seed, wide, high, lumps, tones, bright) {
  const picture = pbBlank(wide, high, high - 4),
    { inks, parts } = picture,
    half = wide / 2 - 1;
  let part = PB_PART.facet;
  lumps.forEach((lump, n) => {
    const chance = (k) => pbCellHash(k, n, seed),
      planes = [];
    // walls all round, and slopes above them; the ones that look up are wide
    for (let k = 0; k < 8; k++) {
      const a = (6.2832 * (k + 0.7 * chance(k))) / 8,
        steep = 0.35 + 0.5 * chance(k + 20);
      planes.push([Math.cos(a) * (1 - 0.3 * steep), Math.sin(a) * (1 - 0.3 * steep), steep, 0.74 + 0.22 * chance(k + 40)]);
    }
    planes.push([0.5 * (chance(60) - 0.5), -0.5, 0.82, 0.66 + 0.1 * chance(61)], [0.5 * (chance(62) - 0.5), 0.16, 0.94, 0.72]);
    const cx = wide / 2 + lump.x * half,
      cy = picture.foot + lump.y * half,
      r = lump.r * half;
    for (let y = 0; y < high; y++)
      for (let x = 0; x < wide; x++) {
        const px = (x + 0.5 - cx) / r,
          py = (y + 0.5 - cy) / (r * lump.tall) + 0.72; // (the middle of the lump is over its foot)
        if (y + 0.5 > cy + r * 0.2 * Math.sqrt(Math.max(0, 1 - px * px))) continue; // (its foot is round)
        let near = Infinity,
          next = Infinity,
          at = 0;
        planes.forEach(([a, b, c, d], k) => {
          const z = (d - a * px - b * py) / c;
          if (z < near) [next, near, at] = [near, z, k];
          else if (z < next) next = z;
        });
        if (near <= 0) continue;
        const [a, b, c] = planes[at],
          size = Math.hypot(a, b, c),
          i = y * wide + x,
          low = Math.max(0, (y - cy + r * 0.25) / (r * 0.5)); // (darker by the floor)
        let tone = bright + 2.6 * pbLit(a / size, b / size, c / size) - 0.9 * low;
        if (next - near < 0.045)
          tone += 1; // the edge between two facets catches the light
        else if (pbCellHash(x >> 1, y, seed + 5) < 0.05) tone -= 1;
        inks[i] = tones[Math.max(1, Math.min(5, Math.round(tone)))];
        parts[i] = part + at;
      }
    part += planes.length;
  });
  // where a lump stands before another there is a dark line
  const was = parts.slice();
  for (let i = wide; i < inks.length - 1; i++) {
    const lumpOf = (p) => ((p - PB_PART.facet) / 10) | 0;
    if (inks[i] && was[i - wide] && lumpOf(was[i]) > lumpOf(was[i - wide])) inks[i - wide] = tones[1];
  }
  pbOutline(picture, () => tones[0]);
  return picture;
}

const pbPaintRock = (seed, kind) => {
  const side = pbCellHash(1, 2, seed) < 0.5 ? -1 : 1,
    picture = pbPaintLumps(
      seed,
      42,
      40,
      [
        { x: side * 0.1, y: -0.16, r: 0.74, tall: 1.05 },
        { x: -side * 0.5, y: -0.04, r: 0.46, tall: 0.86 },
        { x: side * 0.6, y: 0.03, r: 0.36, tall: 0.72 },
      ],
      pbInks[kind],
      1.85,
    );
  if (kind === 'snow') pbSnowOn(picture, seed, 5);
  return picture;
};

/** A block of ice: like the stones, but standing up, and one sees into it. */
function pbPaintIce(seed) {
  const side = pbCellHash(1, 2, seed) < 0.5 ? -1 : 1,
    picture = pbPaintLumps(
      seed,
      40,
      46,
      [
        { x: -side * 0.36, y: -0.12, r: 0.5, tall: 1.25 },
        { x: side * 0.16, y: -0.06, r: 0.68, tall: 1.42 },
        { x: -side * 0.52, y: 0.04, r: 0.34, tall: 0.9 },
      ],
      pbInks.ice,
      1.35,
    ),
    { inks, wide } = picture;
  // glints run down across it, and bubbles stand in it
  for (let i = 0; i < inks.length; i++) {
    if (!inks[i] || inks[i] === pbInks.ice[0]) continue;
    const x = i % wide,
      y = (i / wide) | 0,
      streak = (x * 2 + y + seed * 7) % 41;
    if (streak < 3 && pbCellHash(x + y, 3, seed) < 0.86) inks[i] = pbInks.ice[streak === 1 ? 5 : 4];
    else if (pbCellHash(x, y, seed + 9) < 0.012) inks[i] = pbInks.ice[5];
  }
  return picture;
}

/** Lays snow on all that looks up: so many pixels deep. */
function pbSnowOn({ wide, inks, parts }, seed, deep) {
  for (let x = 0; x < wide; x++) {
    let left = 0;
    for (let i = x; i < inks.length; i += wide) {
      if (!inks[i]) {
        left = 0;
        continue;
      }
      if (i >= wide && !inks[i - wide]) left = Math.round(deep * (0.55 + 0.75 * pbCellHash(x >> 1, i >> 6, seed + 3)));
      if (left <= 0) continue;
      inks[i] = pbInks.fallen[left === 1 ? 1 : left > 3 ? 3 : 2];
      parts[i] = PB_PART.snow;
      left--;
    }
  }
}

/** A trunk with its roots, and the boughs in the crown, which show once the leaves are gone. */
function pbPaintWood(picture, seed, { thick, top, boughs }) {
  const { wide, foot, inks, parts } = picture,
    mid = wide / 2,
    put = (x, y, tone) => {
      const i = Math.round(y) * wide + Math.round(x);
      if (i < 0 || i >= inks.length || x < 0 || x >= wide) return;
      inks[i] = pbInks.wood[Math.max(0, Math.min(4, tone))];
      parts[i] = PB_PART.wood;
    },
    limb = (x0, y0, x1, y1, from, to) => {
      const long = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 1.5);
      for (let n = 0; n <= long; n++) {
        const k = n / long,
          half = (from + (to - from) * k) / 2,
          x = x0 + (x1 - x0) * k + Math.sin(k * 5 + seed) * 0.8,
          y = y0 + (y1 - y0) * k;
        for (let d = -half; d <= half; d += 0.7) {
          const across = half > 0.6 ? d / half : -0.3,
            grain = pbCellHash(Math.round(x + d), (y / 3) | 0, seed) < 0.22 ? 1 : 0;
          put(
            x + d,
            y + (Math.abs(x1 - x0) > Math.abs(y1 - y0) ? d * 0.8 : 0),
            across < -0.45 ? 4 - grain : across < 0.15 ? 3 - grain : across < 0.6 ? 2 : 1,
          );
        }
      }
    };
  for (const [x, y, from] of boughs) limb(mid, from, mid + x, y, thick * 0.42, 1);
  limb(mid, foot - 1, mid + 0.5, top, thick, thick * 0.5);
  // the roots spread at its foot
  for (const [x, y] of [
    [-1, 0.6],
    [1, 0.4],
    [-0.45, 1.6],
    [0.6, 1.7],
  ])
    limb(mid + x * thick * 0.3, foot - 4, mid + x * thick * 1.05, foot + y, thick * 0.45, 1);
}

/**
 * Leaves in clumps, each lit as a ball, the crown as a whole as well.
 * @param {{ x: number, y: number, r: number }[]} clumps their middles and sizes, pixels; a later one stands before those it covers
 */
function pbPaintLeaves(picture, seed, clumps, tones) {
  const { wide, high, inks, parts } = picture,
    x0 = Math.min(...clumps.map(({ x, r }) => x - r)),
    x1 = Math.max(...clumps.map(({ x, r }) => x + r)),
    y0 = Math.min(...clumps.map(({ y, r }) => y - r)),
    y1 = Math.max(...clumps.map(({ y, r }) => y + r)),
    from = new Uint8Array(inks.length);
  for (let y = 0; y < high; y++)
    for (let x = 0; x < wide; x++) {
      let best = -Infinity,
        at = -1;
      clumps.forEach(({ x: cx, y: cy, r }, n) => {
        const [dx, dy] = [x + 0.5 - cx, y + 0.5 - cy],
          // leaves stand out of its edge
          edge = r * (0.94 + 0.13 * pbCellHash(Math.round((Math.atan2(dy, dx) + 4) * r * 0.42), n, seed)),
          left = edge * edge - dx * dx - dy * dy;
        if (left <= 0) return;
        const near = Math.sqrt(left) + n * 1.1;
        if (near > best) [best, at] = [near, n];
      });
      if (at < 0) continue;
      const { x: cx, y: cy, r } = clumps[at],
        [nx, ny] = [(x + 0.5 - cx) / r, (y + 0.5 - cy) / r],
        [gx, gy] = [(2 * (x - x0)) / (x1 - x0) - 1, (2 * (y - y0)) / (y1 - y0) - 1],
        own = pbLit(nx, ny, Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny))),
        whole = pbLit(gx, gy, Math.sqrt(Math.max(0, 1 - gx * gx - gy * gy))),
        // leaves lie over each other like scales: the upper edge of each catches the light, between them it is dark
        row = Math.floor(y / 3),
        column = Math.floor((x + (row & 1) * 2) / 4),
        [u, v] = [(x + (row & 1) * 2) % 4, y % 3],
        leaf = pbCellHash(column, row, seed + 1) - 0.5,
        i = y * wide + x,
        tone =
          1.95 +
          1.8 * own +
          1.2 * whole +
          leaf * 1.3 +
          (v === 0 && (u === 1 || u === 2) ? 0.55 : v === 2 && (u === 0 || u === 3) ? -0.75 : 0);
      inks[i] = tones[Math.max(1, Math.min(5, Math.round(tone)))];
      parts[i] = PB_PART.facet + at;
      from[i] = at + 1;
    }
  // where one clump stands before another the one behind is in its shade
  for (let i = wide; i < inks.length - wide; i++)
    if (from[i] && [i + 1, i - 1, i + wide].some((j) => from[j] > from[i])) inks[i] = tones[Math.max(0, tones.indexOf(inks[i]) - 2)];
  pbOutline(picture, (part, i) => (from[i] ? tones[0] : inks[i]));
}

/** A tree with a round crown. */
function pbPaintTree(seed, tones) {
  const picture = pbBlank(58, 72, 67),
    chance = (k) => pbCellHash(k, 7, seed),
    mid = picture.wide / 2;
  pbPaintWood(picture, seed, {
    thick: 9,
    top: 26,
    boughs: [
      [-17, 30, 46],
      [16, 27, 44],
      [-10, 15, 36],
      [9, 12, 34],
      [0, 8, 30],
    ],
  });
  pbOutline(picture, () => pbInks.wood[0]);
  picture.wood = { inks: picture.inks.slice(), parts: picture.parts.slice() }; // (what is under the leaves)
  // from the back and the top to the front and below
  const clumps = [
    [0, 13, 11],
    [-11, 18, 10.5],
    [12, 18, 10],
    [-18, 29, 9.5],
    [18, 29, 9.5],
    [1, 25, 12],
    [-9, 37, 10.5],
    [10, 37, 10.5],
    [0, 40, 8],
  ].map(([x, y, r], n) => ({
    x: mid + x + 3 * (chance(n) - 0.5),
    y: y + 3 * (chance(n + 20) - 0.5),
    r: r * (0.93 + 0.14 * chance(n + 40)),
  }));
  pbPaintLeaves(picture, seed, clumps, pbInks[tones]);
  return picture;
}

/** A pine: boughs in tiers, their needles hanging, snow on them in the cold. */
function pbPaintPine(seed, isSnowy) {
  const picture = pbBlank(44, 74, 70),
    { wide, inks, parts } = picture,
    mid = wide / 2,
    tones = pbInks.pine,
    TIERS = 5;
  pbPaintWood(picture, seed, {
    thick: 6,
    top: 12,
    boughs: [
      [-12, 54, 50],
      [12, 53, 49],
      [-10, 42, 38],
      [10, 41, 37],
      [-7, 30, 26],
      [7, 29, 25],
    ],
  });
  pbOutline(picture, () => pbInks.wood[0]);
  picture.wood = { inks: inks.slice(), parts: parts.slice() };
  for (let tier = TIERS - 1; tier >= 0; tier--) {
    const top = 2 + tier * 10.5,
      long = 17 + tier * 2.2,
      half = 7 + tier * 3.2;
    for (let x = 0; x < wide; x++) {
      const out = (x + 0.5 - mid) / half;
      if (Math.abs(out) >= 1) continue;
      const from = top + Math.abs(out) * long * 0.62,
        // it ends in tufts of needles that hang lower at the middle of each
        tuft = Math.abs((((x + tier * 3) % 6) - 2.5) / 2.5),
        to = top + long * (0.74 + 0.2 * Math.abs(out)) + 3.4 * (1 - tuft) + 1.5 * pbCellHash(x, tier, seed);
      for (let y = Math.floor(from); y <= to; y++) {
        const i = y * wide + x,
          down = (y - from) / Math.max(1, to - from),
          tone = 3.9 - 2.5 * down - 1.25 * out + 0.9 * (pbCellHash(x, y >> 1, seed + tier) - 0.5) - (tuft > 0.7 ? 0.7 : 0);
        if (i < 0 || i >= inks.length) continue;
        inks[i] = tones[Math.max(1, Math.min(5, Math.round(tone)))];
        parts[i] = PB_PART.facet + tier;
        if (y >= to - 1) inks[i] = tones[0];
        else if (isSnowy && y - from < 2.4 + 6.5 * pbCellHash(x >> 1, tier, seed + 8) * (1.05 - Math.abs(out))) {
          inks[i] = pbInks.fallen[out > 0.4 ? 1 : y - from < 3 ? 3 : 2];
          parts[i] = PB_PART.snow;
        }
      }
    }
  }
  pbOutline(picture, (part, i) => (part === PB_PART.wood ? inks[i] : part === PB_PART.snow ? pbInks.fallen[0] : tones[0]));
  return picture;
}

/** A bush: a few low clumps. */
function pbPaintBush(seed, tones) {
  const picture = pbBlank(34, 26, 23),
    chance = (k) => pbCellHash(k, 9, seed);
  pbPaintWood(picture, seed, {
    thick: 3,
    top: 14,
    boughs: [
      [-9, 11, 20],
      [9, 10, 20],
      [-4, 7, 18],
      [4, 6, 18],
    ],
  });
  picture.wood = { inks: picture.inks.slice(), parts: picture.parts.slice() };
  const clumps = [
    [0, 9, 8],
    [-8, 13, 7.5],
    [8, 13, 7.5],
    [-3, 17, 7],
    [5, 17.5, 6.5],
  ].map(([x, y, r], n) => ({ x: 17 + x + 2 * (chance(n) - 0.5), y: y + chance(n + 20) - 0.5, r: r * (0.92 + 0.16 * chance(n + 40)) }));
  pbPaintLeaves(picture, seed, clumps, pbInks[tones]);
  return picture;
}

/** A tuft of tall grass: blades that part and droop at their tips. What fire or a blow leaves of it (wood) is stubble. */
function pbPaintGrass(seed, tones) {
  const picture = pbBlank(28, 19, 16),
    { wide, foot, inks, parts } = picture,
    inkOf = pbInks[tones],
    mid = wide / 2,
    chance = (k) => pbCellHash(k, 11, seed),
    BLADES = 11,
    BEHIND = 5,
    dot = (x, y, tone, part) => {
      const i = Math.round(y) * wide + Math.round(x);
      if (x < 0 || x > wide - 1 || y < 0) return;
      inks[i] = inkOf[Math.max(0, Math.min(5, Math.round(tone)))];
      parts[i] = part;
    },
    /** It stands on a round spot: at its sides, and at its back, its blades come out of the floor higher up. */
    floorAt = (x) => foot - 3.2 * ((x - mid) / 9) ** 2;
  // the stubble: the feet of the blades, cut slantwise
  for (const [row, half] of [8, 9, 7].entries())
    for (let x = mid - half + (row & 1); x < mid + half; x += 2) {
      const tall = 2 + Math.floor(3 * chance(x + 60 + row * 30));
      for (let n = 0; n < tall; n++)
        dot(x + (n > 2 ? 1 : 0), floorAt(x) - 4 + 2 * row - n, n === tall - 1 ? 3.4 : n ? 1.6 : 0.6, PB_PART.wood);
    }
  picture.wood = { inks: inks.slice(), parts: parts.slice() };
  for (let n = 0; n < BLADES; n++) {
    // the ones behind first: they are longer; from the sides to the middle, each leaning outwards
    const isBehind = n < BEHIND,
      many = isBehind ? BEHIND : BLADES - BEHIND,
      k = isBehind ? n : n - BEHIND,
      out = ((k % 2 ? 1 : -1) * (many - k - (k % 2 ? 0 : 1) + 0.4 * chance(n))) / many,
      from = mid + 8 * out,
      tall = (isBehind ? 12.5 : 9.5) + 3 * chance(n + 20) - 2.5 * Math.abs(out),
      droop = 5 * out + 3 * (chance(n + 40) - 0.5),
      part = PB_PART.facet + n;
    for (let up = 0; up <= tall; up += 0.5) {
      const share = up / tall,
        x = from + droop * share ** 2,
        y = floorAt(from) - (isBehind ? 2 : 0) - up + Math.max(0, share - 0.75) * Math.abs(droop) * 1.4,
        tone = (isBehind ? 0.3 : 0.8) + 4 * share ** 0.8 - 0.6 * Math.max(0, out);
      if (share < 0.7) dot(x + 1, y, tone - 1.1, part); // its shaded side
      dot(x, y, tone, part);
    }
  }
  return picture;
}
