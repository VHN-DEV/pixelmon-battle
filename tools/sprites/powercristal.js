// Cuts PowerCristal's "PMD custom sprites" sheets (deviantart.com/powercristal) into the game's animation sheets.
//
// A PowerCristal sheet draws each pose once per direction it has (usually five: the left-facing ones), in groups under a label
// ("Idle/Movement/Attack", "Special Attack", "Hurt", "Asleep"), on a flat background, with a portrait in a corner. The plan,
// tools/sprites/powercristal.json, says per Pokémon where each group is and which directions its rows are; this tool:
//   - finds the sprites of a group (the connected shapes in its region, read top to bottom, left to right: direction by direction,
//     frame by frame within a direction; where two touch on the sheet, the plan cuts them apart: "cuts");
//   - lines every frame of a direction up with the first idle frame by matching their pixels, so the body stays still while the
//     tail or the arms move, and the animations do not jump when the game switches between them;
//   - builds the game's sheet per animation: a column per frame, 8 rows (Down, DownRight, Right, UpRight, Up, UpLeft, Left,
//     DownLeft), the directions it lacks mirrored from the other side. There are no Offsets / Shadow sheets: the engine then stands
//     a frame on (w / 2, 0.75 h) of its cell, so each sprite's ground point is put exactly there;
//   - writes public/assets/sprites/<dex>/<Anim>-Anim.png and AnimData.xml, the dex's entry in public/adventure/anims.json and,
//     when the plan names one, the portrait (public/assets/portraits/<dex>_Normal.png).
// Run: node tools/sprites/powercristal.js [plan key...]   (no key: every Pokémon of the plan)
const fs = require('node:fs');
const path = require('node:path');
const { readPng, writePng } = require('./png');

const ROOT = path.join(__dirname, '..', '..');
const SOURCE_DIR = path.join(ROOT, 'docs', 'PowerCristal - PMD custom sprites');
const PLAN = JSON.parse(fs.readFileSync(path.join(__dirname, 'powercristal.json'), 'utf8'));
const GAME_ROWS = ['Down', 'DownRight', 'Right', 'UpRight', 'Up', 'UpLeft', 'Left', 'DownLeft'];
const MIRROR = { Down: 'Down', Up: 'Up', Left: 'Right', Right: 'Left', DownLeft: 'DownRight', DownRight: 'DownLeft', UpLeft: 'UpRight', UpRight: 'UpLeft' };
const BG_TOLERANCE = 24;   // (summed RGB distance from the background that still counts as background: the sheets are not quite flat)
const MERGE_GAP = 2;       // (how near a small shape must be to the sprite it belongs to; a group may ask for more, "gap")
const SMALL_SHAPE = 40;    // (pixels: fewer, a shape is a spark or a star of a sprite, not a sprite)
const SEARCH = 12;         // (how far, in pixels, a frame may be shifted to match the reference)
const PAD = 4;             // (empty pixels round the widest sprite of a cell)

/**
 * The sprites of a sheet region, in reading order: [{ x0, y0, x1, y1, pixels: [{ x, y, rgb }] }] (x1 / y1 inclusive).
 * cuts: lines no shape crosses, for two sprites drawn touching: ['x', at, from, to] between columns at - 1 and at, over rows
 * from..to; ['y', at, from, to] between rows at - 1 and at, over columns from..to.
 */
function findSprites(img, isInk, [rx0, ry0, rx1, ry1], gap = MERGE_GAP, cuts = []) {
  const crosses = (px, py, nx, ny) => cuts.some(([axis, at, from, to]) => (axis === 'x'
    ? (px < at) !== (nx < at) && Math.max(py, ny) >= from && Math.min(py, ny) <= to
    : (py < at) !== (ny < at) && Math.max(px, nx) >= from && Math.min(px, nx) <= to));
  const seen = new Uint8Array(img.width * img.height), shapes = [];
  for (let y = ry0; y <= ry1; y++) for (let x = rx0; x <= rx1; x++) {
    if (seen[y * img.width + x] || !isInk(x, y)) continue;
    const shape = { x0: x, y0: y, x1: x, y1: y, pixels: [] }, stack = [[x, y]];
    seen[y * img.width + x] = 1;
    while (stack.length) {
      const [px, py] = stack.pop();
      shape.pixels.push({ x: px, y: py });
      shape.x0 = Math.min(shape.x0, px); shape.x1 = Math.max(shape.x1, px); shape.y0 = Math.min(shape.y0, py); shape.y1 = Math.max(shape.y1, py);
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = px + dx, ny = py + dy;
        if (nx < rx0 || nx > rx1 || ny < ry0 || ny > ry1 || seen[ny * img.width + nx] || !isInk(nx, ny) || crosses(px, py, nx, ny)) continue;
        seen[ny * img.width + nx] = 1;
        stack.push([nx, ny]);
      }
    }
    shapes.push(shape);
  }
  // a small shape (a spark, a star, a detached fin) belongs to the nearest sprite within `gap` pixels; sprites never merge with
  // each other (on a tight sheet one's horns come within a pixel of the next one); a small shape with no sprite near is dropped
  const sprites = shapes.filter((s) => s.pixels.length >= SMALL_SHAPE);
  const apart = (a, b) => Math.max(a.x0 - b.x1, b.x0 - a.x1, a.y0 - b.y1, b.y0 - a.y1, 0);
  for (const bit of shapes.filter((s) => s.pixels.length < SMALL_SHAPE)) {
    const host = sprites.reduce((best, s) => (apart(s, bit) <= gap && (!best || apart(s, bit) < apart(best, bit)) ? s : best), null);
    if (!host) continue;
    Object.assign(host, { x0: Math.min(host.x0, bit.x0), y0: Math.min(host.y0, bit.y0), x1: Math.max(host.x1, bit.x1), y1: Math.max(host.y1, bit.y1) });
    host.pixels.push(...bit.pixels);
  }
  // reading order: a sprite is in a row when at least half its height is (a tall one may reach into the next row)
  sprites.sort((a, b) => a.y0 - b.y0);
  const rows = [];
  for (const s of sprites) {
    const row = rows.find((r) => Math.min(s.y1, r.y1) - Math.max(s.y0, r.y0) + 1 >= (s.y1 - s.y0 + 1) / 2);
    if (row) { row.items.push(s); row.y1 = Math.max(row.y1, s.y1); } else rows.push({ y0: s.y0, y1: s.y1, items: [s] });
  }
  const ordered = rows.flatMap((r) => r.items.sort((a, b) => a.x0 - b.x0));
  for (const s of ordered) for (const p of s.pixels) { const o = (p.y * img.width + p.x) * 4; p.rgb = [img.data[o], img.data[o + 1], img.data[o + 2]]; }
  return ordered;
}

/**
 * Where a sprite's ground point is, in sheet coordinates: lined up with the reference's by the shift that makes the most pixels
 * the same colour (its body), else (a pose too different, or no reference) the middle of its bottom edge.
 */
function groundPoint(sprite, ref) {
  const bottom = { x: Math.round((sprite.x0 + sprite.x1 + 1) / 2), y: sprite.y1 + 1 };
  if (!ref) return bottom;
  const at = new Map(ref.sprite.pixels.map((p) => [p.y * 65536 + p.x, p.rgb]));
  const t0x = ref.ground.x - bottom.x, t0y = ref.ground.y - bottom.y;
  let best = { score: -1 };
  for (let ty = t0y - SEARCH; ty <= t0y + SEARCH; ty++) for (let tx = t0x - SEARCH; tx <= t0x + SEARCH; tx++) {
    let score = 0;
    for (const p of sprite.pixels) {
      const c = at.get((p.y + ty) * 65536 + p.x + tx);
      if (c && c[0] === p.rgb[0] && c[1] === p.rgb[1] && c[2] === p.rgb[2]) score++;
    }
    if (score > best.score || (score === best.score && Math.abs(tx - t0x) + Math.abs(ty - t0y) < Math.abs(best.tx - t0x) + Math.abs(best.ty - t0y))) best = { score, tx, ty };
  }
  if (best.score < 0.35 * Math.min(sprite.pixels.length, ref.sprite.pixels.length)) return bottom;
  return { x: ref.ground.x - best.tx, y: ref.ground.y - best.ty };
}

/** A sprite as pixels round its ground point, mirrored if asked: [{ x, y, rgb }]. */
function placed(sprite, ground, mirror) {
  return sprite.pixels.map((p) => ({ x: mirror ? ground.x - p.x - 1 : p.x - ground.x, y: p.y - ground.y, rgb: p.rgb }));
}

function build(key) {
  const plan = PLAN[key];
  const img = readPng(path.join(SOURCE_DIR, plan.file));
  // the background: the colour at a region's top-left corner (a sheet may be in parts on different colours, Frillish's genders)
  const inkOn = ([x0, y0]) => {
    const at = (y0 * img.width + x0) * 4, bg = img.data.slice(at, at + 3);
    return (x, y) => {
      const o = (y * img.width + x) * 4;
      return Math.abs(img.data[o] - bg[0]) + Math.abs(img.data[o + 1] - bg[1]) + Math.abs(img.data[o + 2] - bg[2]) > BG_TOLERANCE;
    };
  };

  // each group's sprites: group.frames[frame][sheet direction] (a group drawn once for every direction: [frame][0])
  const groups = {};
  for (const [name, g] of Object.entries(plan.groups)) {
    const isInk = inkOn(g.region), dirs = g.oneDirection ? 1 : plan.dirs.length;
    const sprites = findSprites(img, isInk, g.region, g.gap, g.cuts);
    if (sprites.length !== g.frames * dirs)
      throw new Error(`${key} ${name}: ${sprites.length} sprites in the region, expected ${g.frames} frames x ${dirs} directions: ` +
        sprites.map((s) => `[${s.x0},${s.y0},${s.x1},${s.y1}]`).join(' '));
    groups[name] = Array.from({ length: g.frames }, (_, f) => Array.from({ length: dirs }, (__, d) => sprites[d * g.frames + f]));
  }

  // the reference of each sheet direction: the first frame the idle uses; every other frame's ground point lined up with it
  const idle = plan.anims.Idle, [idleGroup, idleFrame] = Array.isArray(idle.use[0]) ? idle.use[0] : [idle.group, idle.use[0]];
  const refs = plan.dirs.map((_, d) => {
    const sprite = groups[idleGroup][idleFrame][d];
    return { sprite, ground: groundPoint(sprite, null) };
  });
  const grounds = new Map();
  for (const [name, frames] of Object.entries(groups)) frames.forEach((dirs, f) => dirs.forEach((sprite, d) => {
    grounds.set(sprite, plan.groups[name].oneDirection ? groundPoint(sprite, null) : groundPoint(sprite, refs[d]));
  }));

  const dir = path.join(ROOT, 'public/assets/sprites', plan.dex), anims = {}, xml = [];
  fs.mkdirSync(dir, { recursive: true });
  for (const [anim, a] of Object.entries(plan.anims)) {
    if (a.use.length !== a.durations.length) throw new Error(`${key} ${anim}: ${a.use.length} frames, ${a.durations.length} durations`);
    // cells[frame][game row]: the sprite's pixels round its ground point. A frame: its number in the animation's group, or
    // [group, number] for one of another group (an idle drawn with one frame borrows a movement one)
    const cells = a.use.map((u) => GAME_ROWS.map((row) => {
      const [name, f] = Array.isArray(u) ? u : [a.group, u], frame = groups[name][f];
      if (plan.groups[name].oneDirection) return placed(frame[0], grounds.get(frame[0]), false);
      const drawn = plan.dirs.indexOf(row), d = drawn >= 0 ? drawn : plan.dirs.indexOf(MIRROR[row]);
      if (d < 0) throw new Error(`${key}: no ${row} or ${MIRROR[row]} row in the sheet`);
      return placed(frame[d], grounds.get(frame[d]), drawn < 0);
    }));
    const all = cells.flat(2);
    const left = Math.max(...all.map((p) => -p.x)), right = Math.max(...all.map((p) => p.x + 1));
    const up = Math.max(...all.map((p) => -p.y)), down = Math.max(0, ...all.map((p) => p.y + 1));
    const w = Math.ceil((2 * Math.max(left, right) + 2 * PAD) / 8) * 8;
    const h = Math.ceil(Math.max((up + PAD) / 0.75, (down + PAD) / 0.25) / 8) * 8;
    const gx = w / 2, gy = 0.75 * h, sheet = new Uint8Array(w * a.use.length * h * 8 * 4), sheetW = w * a.use.length;
    cells.forEach((rows, f) => rows.forEach((pixels, r) => {
      for (const p of pixels) {
        const x = f * w + gx + p.x, y = r * h + gy + p.y;
        if (x < f * w || x >= (f + 1) * w || y < r * h || y >= (r + 1) * h) throw new Error(`${key} ${anim}: a pixel outside its cell`);
        sheet.set([...p.rgb, 255], (y * sheetW + x) * 4);
      }
    }));
    writePng(path.join(dir, `${anim}-Anim.png`), { width: sheetW, height: h * 8, data: sheet });
    anims[anim] = { w, h, durations: a.durations, rush: null, hit: a.hit ?? null, ret: null, file: `${anim}-Anim.png` };
    xml.push([
      '    <Anim>', `      <Name>${anim}</Name>`, `      <FrameWidth>${w}</FrameWidth>`, `      <FrameHeight>${h}</FrameHeight>`,
      ...(a.hit != null ? [`      <HitFrame>${a.hit}</HitFrame>`] : []),
      '      <Durations>', ...a.durations.map((t) => `        <Duration>${t}</Duration>`), '      </Durations>', '    </Anim>',
    ].join('\n'));
    console.log(`${key} ${anim}: ${w}x${h}, ${a.use.length} frames`);
  }
  for (const stale of plan.remove || []) fs.rmSync(path.join(dir, stale), { force: true });
  for (const [anim, file] of Object.entries(plan.keep || {})) anims[anim] = file;   // (sheets of another source the dex keeps)
  fs.writeFileSync(path.join(dir, 'AnimData.xml'), '<?xml version="1.0"?>\n' +
    `<!-- from PowerCristal's PMD custom sprites (deviantart.com/powercristal), cut by tools/sprites/powercristal.js -->\n` +
    `<AnimData>\n  <ShadowSize>${plan.shadowSize}</ShadowSize>\n  <Anims>\n${xml.join('\n')}\n  </Anims>\n</AnimData>\n`);
  setAnimsEntry(path.join(ROOT, 'public/adventure/anims.json'), plan.dex, { shadowSize: plan.shadowSize, anims });
  if (plan.portrait) {
    const [px, py] = plan.portrait, size = 40, data = new Uint8Array(size * size * 4);
    for (let y = 0; y < size; y++) data.set(img.data.subarray(((py + y) * img.width + px) * 4, ((py + y) * img.width + px + size) * 4), y * size * 4);
    writePng(path.join(ROOT, 'public/assets/portraits', `${plan.dex}_Normal.png`), { width: size, height: size, data });
  }
}

/**
 * Puts a dex's entry in the big animation table, as text: re-writing the whole file would reorder its number-like keys.
 * An entry already there is replaced; a new one goes at the end.
 */
function setAnimsEntry(file, dex, entry) {
  let text = fs.readFileSync(file, 'utf8');
  const head = `"${dex}":{`, start = text.indexOf(head), json = JSON.stringify(entry);
  if (start >= 0) {
    if (text.indexOf(head, start + 1) >= 0) throw new Error(`${file}: "${dex}" twice`);
    const from = start + head.length - 1;
    let end = from, depth = 0, inString = false;
    for (; end < text.length; end++) {
      const c = text[end];
      if (inString) c === '\\' ? end++ : c === '"' && (inString = false);
      else if (c === '"') inString = true;
      else if (c === '{') depth++;
      else if (c === '}' && --depth === 0) break;
    }
    text = text.slice(0, from) + json + text.slice(end + 1);
  } else {
    const close = text.lastIndexOf('}');
    text = `${text.slice(0, close)},"${dex}":${json}${text.slice(close)}`;
  }
  if (JSON.stringify(JSON.parse(text)[dex]) !== json) throw new Error(`${file}: "${dex}" did not go in`);
  fs.writeFileSync(file, text);
}

if (require.main === module) {
  const keys = process.argv.slice(2);
  for (const key of keys.length ? keys : Object.keys(PLAN)) build(key);
}
module.exports = { findSprites, groundPoint };
