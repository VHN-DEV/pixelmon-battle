// Turns one Pokémon of an 8-direction sprite sheet (the kind laid out as Asleep and Hurt on the left, then the columns Idle (1 frame),
// Movement (3) and Attack/Special Attack (2), each with one row per direction in the order down, up, left, right, down-left,
// down-right, up-left, up-right) into a SpriteCollab folder: <Name>-Anim.png, -Offsets.png and -Shadow.png sheets and AnimData.xml,
// which scripts/import-pmd-variants.js then adds to the game as a skin.
// Run: node tools/sprites/sheet-to-spritecollab.js <sheet.png> <top> <bottom> <out folder> [<direction>=<x>,<y> ...]
//   top, bottom: the rows of the sheet that hold this Pokémon (a sheet may hold several, one under another)
//   direction=x,y: where the head is in that direction's sprites (from their top left) when it shows no eye (e.g. upleft=31,16)
// Each sprite is found as one piece of pixels that are not the sheet's background (its most common colour). Its ground point (where
// it stands: the shadow's middle, which the engine draws the frame at) is the middle of its width, GROUND_RAISE of its height above
// its lowest pixel; its head (the Offsets sheet's black pixel, the engine's pt('head')) is the middle of its eyes (and crest).
const fs = require('node:fs');
const path = require('node:path');
const { readPng, writePng } = require('./png.js');

/** The sheet's direction rows, top to bottom. */
const SHEET_DIRECTIONS = ['down', 'up', 'left', 'right', 'downleft', 'downright', 'upleft', 'upright'];
/** The sheet's direction rows, as SpriteCollab orders them (down, down-right, right, up-right, up, up-left, left, down-left). */
const SHEET_ROW_OF_DIRECTION = [0, 5, 3, 7, 1, 6, 2, 4];
/** The columns of the sheet, by the left edge of their sprites (px). */
const COLUMNS = {
  idle: [175, 215],
  walk: [
    [280, 335],
    [360, 400],
    [440, 485],
  ],
  attack: [
    [550, 600],
    [625, 665],
  ],
  left: [0, 170],
};
const MIN_SPRITE_PIXELS = 300; // (smaller pieces are labels)
const PORTRAIT_HEIGHT = 50; // (the corner above Asleep)
const GROUND_RAISE = 0.18;
/** Eye colours, brightest first; a dim one counts only as a few pixels (more of it is a glow, as White Kyurem's when it attacks). */
const EYE_YELLOW = [0xf8, 0xe8, 0x08];
const EYE_YELLOW_DIM = [0xe8, 0xb8, 0x38];
const MAX_DIM_EYE_PIXELS = 6;
/** The engine's shadow for ShadowSize 2 (taken from a SpriteCollab sheet): [dx, dy, r, g, b] around its middle. */
const SHADOW_SIZE = 2;
const SHADOW = shadowShape(path.join(__dirname, '..', '..', 'public', 'assets', 'sprites', '0646', 'Idle-Shadow.png'), 80, 80);

/** The animations written, each as frames of the sheet's columns, with their durations (ticks) and hit frame. */
const ANIMATIONS = {
  Walk: { frames: ['walk0', 'walk1', 'walk2', 'walk1'], durations: [8, 8, 8, 8] },
  Attack: { frames: ['attack0', 'attack1'], durations: [10, 18], hit: 1 },
  Sleep: { frames: ['sleep0', 'sleep1'], durations: [30, 35], oneRow: true },
  Hurt: { frames: ['hurt'], durations: [10] },
  Idle: { frames: ['idle', 'walk1'], durations: [40, 24] }, // (the first step's rise, as a breath)
};
/** Poses the engine plays that the sheet has no frames of, drawn as another animation. */
const COPIES = { Strike: 'Attack', Shoot: 'Attack', Charge: 'Attack', Swing: 'Attack', Double: 'Attack', RearUp: 'Attack' };

function main() {
  const [sheetFile, top, bottom, out, ...headArgs] = process.argv.slice(2);
  if (!out) {
    console.error('usage: node tools/sprites/sheet-to-spritecollab.js <sheet.png> <top> <bottom> <out folder> [<direction>=<x>,<y> ...]');
    process.exit(1);
  }
  const heads = Object.fromEntries(headArgs.map((arg) => arg.split('=')).map(([dir, at]) => [dir, at.split(',').map(Number)]));
  const unknown = Object.keys(heads).filter((dir) => !SHEET_DIRECTIONS.includes(dir));
  if (unknown.length) throw new Error(`unknown direction ${unknown.join(', ')}: one of ${SHEET_DIRECTIONS.join(', ')}`);
  const sheet = readPng(sheetFile);
  const sprites = findSprites(sheet).filter((s) => s.y0 >= +top && s.y1 < +bottom);
  const frames = framesByColumn(sprites, +top);
  for (const [name, list] of Object.entries(frames))
    if (!name.startsWith('sleep')) list.forEach((s, row) => (s.head = heads[SHEET_DIRECTIONS[row]]));
  fs.mkdirSync(out, { recursive: true });
  const xml = [];
  for (const [name, anim] of Object.entries(ANIMATIONS)) {
    const rows = anim.oneRow
      ? [[...anim.frames.map((f) => frames[f][0])]]
      : SHEET_ROW_OF_DIRECTION.map((r) => anim.frames.map((f) => frames[f][r]));
    const size = writeSheets(sheet, rows, path.join(out, name));
    xml.push({ name, ...size, durations: anim.durations, hit: anim.hit });
    console.log(`${name}: ${rows.length} rows of ${rows[0].length} frames, ${size.w}x${size.h}`);
  }
  fs.writeFileSync(path.join(out, 'AnimData.xml'), animData(xml));
}

/** The sheet's sprites: pieces of 8-connected pixels that are not the background, big enough not to be text. */
function findSprites(sheet) {
  const { width: W, height: H, data } = sheet;
  const bg = mostCommonColor(data);
  const isBg = (i) => data[i * 4] === bg[0] && data[i * 4 + 1] === bg[1] && data[i * 4 + 2] === bg[2];
  const seen = new Uint8Array(W * H);
  const sprites = [];
  for (let start = 0; start < W * H; start++) {
    if (seen[start] || isBg(start)) continue;
    const stack = [start];
    const pixels = [];
    seen[start] = 1;
    while (stack.length) {
      const i = stack.pop();
      const x = i % W;
      const y = (i / W) | 0;
      pixels.push(i);
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const j = (y + dy) * W + x + dx;
          if (x + dx >= 0 && y + dy >= 0 && x + dx < W && y + dy < H && !seen[j] && !isBg(j)) {
            seen[j] = 1;
            stack.push(j);
          }
        }
    }
    const xs = pixels.map((i) => i % W);
    const ys = pixels.map((i) => (i / W) | 0);
    const box = { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys), pixels };
    if (pixels.length >= MIN_SPRITE_PIXELS && box.x1 - box.x0 < 200) sprites.push(box);
  }
  return sprites;
}

function mostCommonColor(data) {
  const counts = new Map();
  for (let i = 0; i < data.length; i += 4) {
    const key = (data[i] << 16) | (data[i + 1] << 8) | data[i + 2];
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  const key = [...counts].sort((a, b) => b[1] - a[1])[0][0];
  return [key >> 16, (key >> 8) & 255, key & 255];
}

/** The sprites of each column, top to bottom (sheet rows): idle, walk0..2, attack0..1, sleep0..1 and hurt (the left side's
 * first row is Asleep, its two frames left to right; then Hurt, two directions a row, in the sheet's direction order). */
function framesByColumn(sprites, top) {
  const within = (s, [a, b]) => s.x0 >= a && s.x0 < b;
  const column = (range) => sprites.filter((s) => within(s, range)).sort((a, b) => a.y0 + a.y1 - b.y0 - b.y1);
  const frames = { idle: column(COLUMNS.idle) };
  COLUMNS.walk.forEach((range, i) => (frames[`walk${i}`] = column(range)));
  COLUMNS.attack.forEach((range, i) => (frames[`attack${i}`] = column(range)));
  const left = column(COLUMNS.left).filter((s) => s.y0 >= top + PORTRAIT_HEIGHT); // (not the portrait in the corner)
  const pairs = [];
  for (let i = 0; i < left.length; i += 2) pairs.push(left.slice(i, i + 2).sort((a, b) => a.x0 - b.x0));
  [frames.sleep0, frames.sleep1] = pairs[0].map((s) => [s]);
  frames.hurt = pairs.slice(1).flat();
  for (const [name, list] of Object.entries(frames)) {
    const want = name.startsWith('sleep') ? 1 : 8;
    if (list.length !== want) throw new Error(`column ${name}: ${list.length} sprites, not ${want}`);
  }
  return frames;
}

/**
 * Writes <base>-Anim.png, -Offsets.png and -Shadow.png: one row per direction, one frame per sprite, every frame the same size, each
 * sprite with its ground point at the same place in its frame.
 * @returns {{ w: number, h: number }} the frame size
 */
function writeSheets(sheet, rows, base) {
  const all = rows.flat();
  const raise = (s) => Math.round((s.y1 - s.y0 + 1) * GROUND_RAISE);
  const w = 2 * Math.ceil((Math.max(...all.map((s) => s.x1 - s.x0 + 1)) + 6) / 2);
  const groundY = Math.max(...all.map((s) => s.y1 - s.y0 + 1 - raise(s))) + 2;
  const h = groundY + Math.max(6, ...all.map(raise)) + 3;
  const cols = rows[0].length;
  const anim = blank(w * cols, h * rows.length);
  const offsets = blank(w * cols, h * rows.length);
  const shadow = blank(w * cols, h * rows.length);
  rows.forEach((row, r) =>
    row.forEach((s, c) => {
      const left = c * w + Math.round(w / 2 - (s.x1 - s.x0 + 1) / 2);
      const topY = r * h + groundY + raise(s) - (s.y1 - s.y0 + 1);
      for (const i of s.pixels)
        put(anim, left + (i % sheet.width) - s.x0, topY + ((i / sheet.width) | 0) - s.y0, [...sheet.data.subarray(i * 4, i * 4 + 3), 255]);
      const head = headOf(sheet, s);
      put(offsets, Math.round(left + head[0]), Math.round(topY + head[1]), [0, 0, 0, 255]);
      put(offsets, left + Math.round((s.x1 - s.x0) / 2), topY + Math.round((s.y1 - s.y0) / 2), [0, 255, 0, 255]);
      for (const [dx, dy, ...rgb] of SHADOW) put(shadow, c * w + w / 2 + dx, r * h + groundY + dy, [...rgb, 255]);
    }),
  );
  writePng(`${base}-Anim.png`, anim);
  writePng(`${base}-Offsets.png`, offsets);
  writePng(`${base}-Shadow.png`, shadow);
  return { w, h };
}

/** Where a sprite's head is, from its top left: the middle of its eyes; else the head given for its direction; else the middle of
 * its top. */
function headOf(sheet, s) {
  const ofColor = (rgb) => s.pixels.filter((i) => rgb.every((v, k) => sheet.data[i * 4 + k] === v));
  const bright = ofColor(EYE_YELLOW);
  const dim = ofColor(EYE_YELLOW_DIM);
  const eyes = bright.length ? bright : dim.length <= MAX_DIM_EYE_PIXELS ? dim : [];
  if (!eyes.length) return s.head || [(s.x1 - s.x0) / 2, 2];
  const mean = (f) => eyes.reduce((sum, i) => sum + f(i), 0) / eyes.length;
  return [mean((i) => i % sheet.width) - s.x0, mean((i) => (i / sheet.width) | 0) - s.y0];
}

const blank = (width, height) => ({ width, height, data: new Uint8Array(width * height * 4) });
function put(image, x, y, rgba) {
  if (x < 0 || y < 0 || x >= image.width || y >= image.height) return;
  image.data.set(rgba, (y * image.width + x) * 4);
}

/** The shadow pixels of a SpriteCollab Shadow sheet's first frame, around their middle (which falls between pixels: hence the +0.5). */
function shadowShape(file, w, h) {
  const png = readPng(file);
  const pixels = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (png.data[(y * png.width + x) * 4 + 3]) pixels.push([x, y]);
  const mx = pixels.reduce((a, [x]) => a + x, 0) / pixels.length;
  const my = pixels.reduce((a, [, y]) => a + y, 0) / pixels.length;
  return pixels.map(([x, y]) => [
    Math.round(x - mx - 0.5),
    Math.round(y - my - 0.5),
    ...png.data.subarray((y * png.width + x) * 4, (y * png.width + x) * 4 + 3),
  ]);
}

function animData(anims) {
  const own = anims.map(
    (a, index) => `    <Anim>
      <Name>${a.name}</Name>
      <Index>${index}</Index>
      <FrameWidth>${a.w}</FrameWidth>
      <FrameHeight>${a.h}</FrameHeight>${a.hit != null ? `\n      <HitFrame>${a.hit}</HitFrame>` : ''}
      <Durations>
${a.durations.map((d) => `        <Duration>${d}</Duration>`).join('\n')}
      </Durations>
    </Anim>`,
  );
  const copies = Object.entries(COPIES).map(
    ([name, of]) => `    <Anim>\n      <Name>${name}</Name>\n      <CopyOf>${of}</CopyOf>\n    </Anim>`,
  );
  return `<?xml version="1.0"?>\n<AnimData>\n  <ShadowSize>${SHADOW_SIZE}</ShadowSize>\n  <Anims>\n${[...own, ...copies].join('\n')}\n  </Anims>\n</AnimData>\n`;
}

main();
