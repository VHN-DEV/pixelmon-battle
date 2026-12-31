// What the tools that build a Pokémon's extra poses from XxAlexsmashxX's Smash-style sheets share (lugia-smash.js, mewtwo-smash.js; the
// steps for another Pokémon: docs/battle/nang-cap-pokemon.md): cutting a pose out of a sheet, laying the poses out as one of the
// engine's sheets, and writing them. The sheets are kept in docs/smash:
// in da-them those whose Pokémon has them in the game, in chua-them those still to be done.
//
// A sheet has the engine's 8 directions down and the frames across. Most poses are drawn from the side only: those serve DownRight and
// Right, mirrored for Left and DownLeft, while Down, UpRight, Up and UpLeft show the PMD sprite's own frames (`pmd`).
// Baked as the engine bakes a sheet: each frame's edge cleared, then a 1 px outline of rgb(26,16,24) round the body (not round the
// effects drawn with it).
const fs = require('node:fs');
const path = require('node:path');
const { readPng, writePng } = require('./png');
const { enlarge } = require('./posing');
const { markerGrid, shrink, writeJsonEntry } = require('./sheets');

const ROOT = path.resolve(__dirname, '..', '..');
const OUTLINE = [26, 16, 24];
const LINE = '0,0,0'; // PMD's lines, within the outline
const LIFT = 8; // how far above the ground a flying pose's foot line is
const ROWS = ['Down', 'DownRight', 'Right', 'UpRight', 'Up', 'UpLeft', 'Left', 'DownLeft'];
const FROM_BEHIND = new Set(['UpRight', 'Up', 'UpLeft']);
const PMD_ROWS = new Set(['Down', 'UpRight', 'Up', 'UpLeft']);
const isMirrored = (row) => row >= 4; // Up, UpLeft, Left, DownLeft
const quarter = (v) => Math.round(v * 4) / 4;

const smashSheet = (name) => readPng(['da-them', 'chua-them'].map((folder) => path.join(ROOT, 'docs/smash', folder, name)).find(fs.existsSync));

/** Clears the drawings of `pose` (px, w, h) that are not joined to its largest one. */
function keepLargest({ px, w, h }) {
  const part = new Int32Array(w * h), sizes = [0];
  for (let start = 0; start < w * h; start++) {
    if (part[start] || !px[start * 4 + 3]) continue;
    const id = sizes.length, queue = [start];
    let size = 0;
    part[start] = id;
    while (queue.length) {
      const i = queue.pop(), x = i % w, y = (i - x) / w;
      size++;
      for (let yy = Math.max(0, y - 1); yy <= Math.min(h - 1, y + 1); yy++)
        for (let xx = Math.max(0, x - 1); xx <= Math.min(w - 1, x + 1); xx++) {
          const n = yy * w + xx;
          if (!part[n] && px[n * 4 + 3]) (part[n] = id), queue.push(n);
        }
    }
    sizes.push(size);
  }
  const largest = sizes.indexOf(Math.max(...sizes));
  part.forEach((id, i) => id !== largest && px.fill(0, i * 4, i * 4 + 4));
}

/**
 * A pose cut from a sheet: its pixels, which of them are the body's, its centroid, head and hand (or wing) points, and how far its
 * lowest pixel is above the ground (`rise`, negative below it).
 * @param {{img: object, toColour: (colour: string) => ?string, isBody: (colour: string) => boolean,
 *          head: (px: Uint8Array, w: number, h: number, pose: object) => number[][]}} sheet
 *   the picture; what a colour of it ('r,g,b') becomes, or nothing where it is dropped (the background, an effect); which of the
 *   colours it becomes are the body's; and the pixels ([x, y]) whose middle is the head
 * @param {number[]} box  [x, y, w, h] on the sheet
 * @param {object} [pose]  base: the y of the ground, where it is not the pose's lowest pixel; left: it faces left; clean: only what is
 *   joined to the body; scale: how many times its size on the sheet; hand: between which parts of the height its hand is, the body's
 *   front-most pixel there (handBehind: its rear-most); more, for the sheet's `head`
 */
function cutPose({ img, toColour, isBody, head }, [x0, y0, w, h], pose = {}) {
  const { base = y0 + h, left = false, clean = false, scale = 1, hand: [handTop, handEnd] = [0.35, 0.65], handBehind = false } = pose;
  let px = new Uint8Array(w * h * 4), rise = base - (y0 + h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const o = ((y0 + y) * img.width + x0 + x) * 4, colour = img.data[o + 3] && toColour(img.data.subarray(o, o + 3).join());
      if (colour) px.set([...colour.split(',').map(Number), 255], (y * w + x) * 4);
    }
  if (clean) keepLargest({ px, w, h });
  if (scale !== 1) ({ px, w, h } = (scale < 1 ? shrink : enlarge)({ px, w, h }, scale)), (rise = Math.round(rise * scale));
  const body = new Uint8Array(w * h);
  let sumX = 0, sumY = 0, count = 0, hand = null;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const o = (y * w + x) * 4;
      if (!px[o + 3] || !isBody(px.subarray(o, o + 3).join())) continue;
      body[y * w + x] = 1;
      sumX += x;
      sumY += y;
      count++;
      const ahead = (at) => (left !== handBehind ? -at : at);
      if (y >= h * handTop && y <= h * handEnd && (!hand || ahead(x) > ahead(hand.x))) hand = { x, y };
    }
  const top = head(px, w, h, pose);
  if (!top.length) throw new Error(`pose ${[x0, y0]}: no head found`);
  const mean = (i) => top.reduce((sum, p) => sum + p[i], 0) / top.length;
  return { w, h, px, body, left, rise, centroid: { x: sumX / count, y: sumY / count }, head: { x: mean(0), y: mean(1) }, hand };
}

/**
 * The middle of a pose's trunk: the body's centroid, each pixel counting as much as the body is thick there, so that a tail or an arm
 * swung out does not shift the Pokémon.
 */
function trunk({ w, h, body }) {
  let layer = body, x = 0, y = 0, sum = 0;
  while (layer.some(Boolean)) {
    layer.forEach((on, i) => on && ((x += i % w), (y += Math.floor(i / w)), sum++));
    const inside = layer;
    layer = inside.map((on, i) => on && i % w > 0 && i % w < w - 1 && inside[i - 1] && inside[i + 1] && inside[i - w] && inside[i + w] ? 1 : 0);
  }
  return { x: x / sum, y: y / sum };
}

/** The engine's bake of one cell: its edge cleared, then every clear pixel next to one of the body (4 ways) painted OUTLINE. */
function bakeCell(img, isBody, cx, cy, w, h) {
  const index = (x, y) => (cy + y) * img.width + cx + x;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!x || !y || x === w - 1 || y === h - 1) img.data.fill(0, index(x, y) * 4, index(x, y) * 4 + 4);
  const body = (x, y) => x >= 0 && y >= 0 && x < w && y < h && isBody[index(x, y)] && img.data[index(x, y) * 4 + 3] > 0;
  const edge = [];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (!img.data[index(x, y) * 4 + 3] && (body(x - 1, y) || body(x + 1, y) || body(x, y - 1) || body(x, y + 1))) edge.push(index(x, y) * 4);
  for (const o of edge) img.data.set([...OUTLINE, 255], o);
}

/** Every {x, y} point of a marker entry, moved by (dx, dy). */
const moveMarkers = (entry, dx, dy) => Object.fromEntries(Object.entries(entry).map(([key, p]) => [key, p && { x: p.x + dx, y: p.y + dy }]));

/**
 * One of the engine's sheets made of poses: frames across, the 8 directions down, its cell size and its markers. Markers: the pose's
 * head; center and centroid at its centroid; the hands (rh, lh) at its hand point and that point mirrored; the end of its tail, if the
 * pose tells it (tail); points it gives itself, also in place of those (marks); the ground (shad) under the centroid at the foot line.
 * @param {string} name
 * @param {object} spec  its line in a tool's POSES table. One of: `side` (poses drawn from the side) with `pmd` ({ anim, frames }: what
 *   its other rows take; without it all its rows are the side pose), `viewer` (facing the viewer, the same every way; with `pmd`, not
 *   from behind) or `front` and `back`. ticks: how long each frame lasts; hit: the frame it strikes on; flying: drawn LIFT above the ground; turned: the poses
 *   strike to the left
 * @param {{poses: (row: object, behind: ?string, spec: object) => object[], table: object, pmdSheet: (anim: string) => object,
 *          pmdMarkers: (anim: string) => {offs: object[][], shad: object[][]}}} look
 *   the poses (cutPose) of a row; and the PMD sprite's: its table of anims, a sheet of it, and the markers of that sheet
 */
function buildPose(name, spec, { poses, table, pmdSheet, pmdMarkers }) {
  const { ticks, hit = null, flying = false, turned = false, pmd: pmdSource } = spec;
  const sideways = poses(spec.side || spec.viewer || spec.front, null, spec), behind = spec.back && poses(spec.back, 'back', spec);
  for (const row of [sideways, behind, pmdSource?.frames]) if (row && row.length !== ticks.length) throw new Error(`${name}: ${row.length} poses for ${ticks.length} frames`);
  const source = pmdSource && table[pmdSource.anim], pmd = source && pmdSheet(source.copyOf || pmdSource.anim), marks = source && pmdMarkers(source.copyOf || pmdSource.anim);
  // a cell that holds every pose, its centroid on the middle, the foot line 3 px from the bottom (as PMD's), and PMD's cell
  const lift = flying ? LIFT : 0, all = [...sideways, ...(behind || [])];
  const below = Math.max(0, ...all.map((p) => -p.rise - lift));
  const even = (v) => 2 * Math.ceil(v / 2);
  const w = even(Math.max(source?.w || 0, ...all.map((p) => 2 * Math.max(p.centroid.x, p.w - p.centroid.x) + 6)));
  const h = even(Math.max(source?.h || 0, ...all.map((p) => p.h + p.rise + lift + below + 6)));
  const ground = h - 3 - below, pmdRows = spec.viewer ? FROM_BEHIND : PMD_ROWS;
  const img = { width: w * ticks.length, height: h * ROWS.length, data: new Uint8Array(w * ticks.length * h * ROWS.length * 4) };
  const isBody = new Uint8Array(img.width * img.height), offs = [], shad = [];
  ROWS.forEach((direction, row) => {
    offs.push([]);
    shad.push([]);
    ticks.forEach((_, col) => {
      if (pmd && pmdRows.has(direction)) {
        const from = pmdSource.frames[col], own = row * source.h < pmd.height ? row : 0; // (some have one direction for all)
        const dx = Math.round((w - source.w) / 2), dy = h - source.h - Math.max(0, Math.round((h - source.h) / 2));
        for (let y = 0; y < source.h; y++)
          for (let x = 0; x < source.w; x++) {
            const s = ((own * source.h + y) * pmd.width + from * source.w + x) * 4, i = (row * h + y + dy) * img.width + col * w + x + dx;
            if (!pmd.data[s + 3]) continue;
            img.data.set([...pmd.data.subarray(s, s + 3), 255], i * 4);
            isBody[i] = 1;
          }
        bakeCell(img, isBody, col * w, row * h, w, h);
        offs[row].push(moveMarkers(marks.offs[own][from], dx, dy));
        shad[row].push(moveMarkers(marks.shad[own][from], dx, dy));
        return;
      }
      const pose = (behind && FROM_BEHIND.has(direction) ? behind : sideways)[col];
      const mirror = !spec.viewer && (isMirrored(row) !== turned) !== pose.left;
      const top = ground - lift - pose.rise - pose.h, left = Math.round(w / 2 - pose.centroid.x);
      for (let y = 0; y < pose.h; y++)
        for (let x = 0; x < pose.w; x++) {
          const s = y * pose.w + x;
          if (!pose.px[s * 4 + 3]) continue;
          const i = (row * h + top + y) * img.width + col * w + (mirror ? w - 1 - (left + x) : left + x);
          img.data.set(pose.px.subarray(s * 4, s * 4 + 4), i * 4);
          isBody[i] = pose.body[s];
        }
      bakeCell(img, isBody, col * w, row * h, w, h);
      const place = (p) => ({ x: quarter(mirror ? w - 1 - (left + p.x) : left + p.x), y: quarter(top + p.y) });
      const centroid = place(pose.centroid), hand = place(pose.hand);
      offs[row].push({ head: place(pose.head), center: centroid, lh: { x: quarter(2 * centroid.x - hand.x), y: hand.y }, rh: hand, centroid, ...(pose.tail && { tail: place(pose.tail) }), ...Object.fromEntries(Object.entries(pose.marks || {}).map(([mark, p]) => [mark, place(p)])) });
      shad[row].push({ centroid: { x: centroid.x, y: ground } });
    });
  });
  return { name, img, w, h, markers: { offs, shad }, durations: ticks, hit };
}

/** A sprite of the Adventure's as buildPose takes it, and its line in the table of anims: { species, table, pmdSheet, pmdMarkers }. */
function pmdSprite(dex, table = 'public/adventure/anims.json') {
  const species = JSON.parse(fs.readFileSync(path.join(ROOT, table), 'utf8'))[dex];
  const picture = (anim, kind) => readPng(path.join(ROOT, `public/assets/sprites/${dex}/${anim}-${kind}.png`));
  const markers = (anim, kind) => markerGrid(picture(anim, kind), species.anims[anim].w, species.anims[anim].h);
  return { species, table: species.anims, pmdSheet: (anim) => picture(anim, 'Anim'), pmdMarkers: (anim) => ({ offs: markers(anim, 'Offsets'), shad: markers(anim, 'Shadow') }) };
}

/**
 * A baked PMD sprite as buildPose takes it: its line in the table of anims, its sheets without the outline the bake gave them (buildPose
 * draws it again), its markers.
 */
function bakedSprite(dex, table) {
  const species = JSON.parse(fs.readFileSync(path.join(ROOT, table), 'utf8'))[dex], outline = OUTLINE.join();
  const markers = JSON.parse(fs.readFileSync(path.join(ROOT, `public/baked2/${dex}.json`), 'utf8'));
  const fileOf = (anim) => species.anims[anim].file.replace('-Anim.png', ''); // (some are kept under another name: v2Idle)
  const pmdSheet = (anim) => {
    const pmd = readPng(path.join(ROOT, `public/baked2/${dex}/${fileOf(anim)}.png`));
    for (let o = 0; o < pmd.data.length; o += 4) if (pmd.data.subarray(o, o + 3).join() === outline) pmd.data[o + 3] = 0;
    return pmd;
  };
  return { species, table: species.anims, pmdSheet, pmdMarkers: (anim) => markers[fileOf(anim)] };
}

/** `count` frames of a PMD anim: its blow on the pose's (`hit`), those before and after it spread evenly. */
function beside({ durations, hit: blow }, count, hit) {
  const last = durations.length - 1;
  if (hit == null || blow == null) return Array.from({ length: count }, (_, i) => (count > 1 ? Math.round((i * last) / (count - 1)) : blow ?? 0));
  return Array.from({ length: count }, (_, i) => (i <= hit ? Math.round((i * blow) / Math.max(1, hit)) : blow + Math.round(((i - hit) * (last - blow)) / (count - 1 - hit))));
}

/**
 * A frame `scale` times its size (less than 1), as a picture of its own with 1 px round it. The line round it is left out as it is made
 * smaller, or it would be there in some places and not in others, and drawn after, where the sheet has one.
 * @param {{w: number, h: number, scale: number, colourAt: (x: number, y: number) => ?string, isEdge: (x: number, y: number) => boolean,
 *          lineWeight: number, clearWeight?: number}} frame
 *   the colour ('r,g,b') a pixel of it is drawn in, or nothing (also where `isEdge`: that line's pixels); how much a pixel of a LINE
 *   within it counts, and a clear one (less than 1: an arm 2 px thin is not lost)
 */
function drawSmall({ w, h, scale, colourAt, isEdge, lineWeight, clearWeight = 1 }) {
  const small = { w: Math.ceil(w * scale) + 2, h: Math.ceil(h * scale) + 2 }, data = new Uint8Array(small.w * small.h * 4);
  const put = (x, y, colour) => data.set([...colour.split(',').map(Number), 255], (y * small.w + x) * 4), covered = (cell, i) => Math.min((cell + 1) / scale, i + 1) - Math.max(cell / scale, i);
  for (let y = 0; y < small.h - 2; y++)
    for (let x = 0; x < small.w - 2; x++) {
      const votes = new Map();
      for (let v = Math.floor(y / scale); v < Math.min(h, (y + 1) / scale); v++)
        for (let u = Math.floor(x / scale); u < Math.min(w, (x + 1) / scale); u++) {
          const colour = colourAt(u, v);
          votes.set(colour, (votes.get(colour) || 0) + covered(x, u) * covered(y, v) * (colour === LINE ? lineWeight : colour ? 1 : clearWeight));
        }
      const most = [...votes].sort((a, b) => b[1] - a[1])[0]?.[0];
      if (most) put(x + 1, y + 1, most);
    }
  const isThere = (x, y) => x >= 0 && y >= 0 && x < small.w && y < small.h && data[(y * small.w + x) * 4 + 3], outline = [];
  const hadLine = (x, y) => {
    for (let v = Math.floor((y - 1.5) / scale); v < (y + 0.5) / scale; v++) for (let u = Math.floor((x - 1.5) / scale); u < (x + 0.5) / scale; u++) if (isEdge(u, v)) return true; // prettier-ignore
    return false;
  };
  for (let y = 0; y < small.h; y++) for (let x = 0; x < small.w; x++) if (!isThere(x, y) && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => isThere(x + dx, y + dy)) && hadLine(x, y)) outline.push([x, y]); // prettier-ignore
  for (const [x, y] of outline) put(x, y, LINE);
  return { width: small.w, height: small.h, data };
}

/** The pixels ('x,y') of a frame that what a blow leaves in the air covers: of its colours (`smear`), and joined to the background through them. */
function smearOf({ box: [x0, y0, w, h], smear = [] }, at, background) {
  const AROUND = [[1, 0], [-1, 0], [0, 1], [0, -1]], found = new Set(), next = []; // prettier-ignore
  const isOut = (x, y) => x < x0 || y < y0 || x >= x0 + w || y >= y0 + h || at(x, y) === background;
  const take = (x, y) => isOut(x, y) || found.has(`${x},${y}`) || !smear.includes(at(x, y)) || (found.add(`${x},${y}`), next.push([x, y]));
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) if (AROUND.some(([dx, dy]) => isOut(x + dx, y + dy))) take(x, y);
  while (next.length) for (const [x, y] of next.splice(0)) for (const [dx, dy] of AROUND) take(x + dx, y + dy);
  return found;
}

/** `img` with each colour of the map `colours` ('r,g,b' → [r, g, b]) in the one it stands for. */
function recolour(img, colours) {
  const out = { ...img, data: Uint8Array.from(img.data) };
  for (let o = 0; o < out.data.length; o += 4) {
    const to = out.data[o + 3] && colours.get(out.data.subarray(o, o + 3).join());
    if (to) out.data.set(to, o);
  }
  return out;
}

/**
 * Writes looks' sheets and markers under public/baked2 (a shiny one's in shiny/) and their tables of frames.
 * @param {{dex: string, shiny?: boolean, built: object[], colours?: Map<string, number[]>, species: object}[]} looks
 *   the dex they are kept under, its sheets (buildPose), what to recolour, and the table entry of the PMD sprite they join
 * @param {string} [table]  the table their frames are written in: the Adventure's, or for a species of the site's own its table
 */
function writeLooks(looks, table = 'public/adventure/anims.json') {
  for (const { dex, shiny, built, colours } of looks) {
    const folder = path.join(ROOT, 'public/baked2', shiny ? 'shiny' : '', dex);
    fs.rmSync(folder, { recursive: true, force: true });
    fs.mkdirSync(folder, { recursive: true });
    for (const { name, img } of built) writePng(path.join(folder, `${name}.png`), colours ? recolour(img, colours) : img);
    fs.writeFileSync(`${folder}.json`, JSON.stringify(Object.fromEntries(built.map(({ name, markers }) => [name, markers]))));
  }
  for (const { dex, built, species } of looks)
    writeJsonEntry(path.join(ROOT, table), dex, { ...species, anims: Object.fromEntries(built.map(({ name, w, h, durations, hit }) => [name, { w, h, durations, rush: null, hit, ret: null, file: `${name}-Anim.png` }])) });
}

module.exports = { ROOT, OUTLINE, smashSheet, cutPose, trunk, buildPose, pmdSprite, bakedSprite, beside, drawSmall, smearOf, recolour, writeLooks };
