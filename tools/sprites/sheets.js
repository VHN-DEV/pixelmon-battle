// What the sprite tools share about PMD sprite sheets (SpriteCollab's format): reading the markers of a frame, giving frames the
// outline the game's baked sheets have, and adding an animation to the files that describe a species' sheets.
const fs = require('node:fs');

const ROWS = 8; // the directions of a sheet, top to bottom: Down, DownRight, Right, UpRight, Up, UpLeft, Left, DownLeft
const OUTLINE = [26, 16, 24, 255]; // the 1 px line round a Pokémon in a baked sheet

const blankSheet = (width, height) => ({ width, height, data: new Uint8Array(width * height * 4) });

/** Markers of one frame as the engine reads them (its hte()): the last pixel of each colour, and the centroid of all. */
function readMarkers(img, w, h, col, row) {
  const found = {};
  let sx = 0, sy = 0, n = 0;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const o = (((row * h + y) * img.width) + col * w + x) * 4, [r, g, b, a] = img.data.subarray(o, o + 4);
      if (!a) continue;
      sx += x, sy += y, n++;
      if (r < 60 && g < 60 && b < 60) found.head = { x, y };
      else if (r > 180 && g < 90 && b < 90) found.lh = { x, y };
      else if (g > 180 && r < 90 && b < 90) found.center = { x, y };
      else if (b > 180 && r < 90 && g < 90) found.rh = { x, y };
    }
  found.centroid = n ? { x: sx / n, y: sy / n } : { x: w / 2, y: h / 2 };
  return found;
}

/** The markers of all frames of a w x h sheet, as a baked2 json keeps them: [direction][frame]. */
const markerGrid = (img, w, h) =>
  Array.from({ length: img.height / h }, (_, row) => Array.from({ length: img.width / w }, (__, col) => readMarkers(img, w, h, col, row)));

/**
 * A baked copy of a w x h sheet: every frame's edge pixels cleared, then 1 px of OUTLINE round what is left, never on those edge
 * pixels (as the site's bake: a body cut off at its frame's edge has no line drawn across the cut).
 */
function bakeSheet(img, w, h) {
  const out = blankSheet(img.width, img.height);
  const isInside = (x, y, left, top) => x > left && y > top && x < left + w - 1 && y < top + h - 1;
  const isBody = (x, y, left, top) => isInside(x, y, left, top) && img.data[(y * img.width + x) * 4 + 3] > 0;
  for (let y = 0; y < img.height; y++)
    for (let x = 0; x < img.width; x++) {
      const left = x - (x % w), top = y - (y % h), o = (y * img.width + x) * 4;
      if (isBody(x, y, left, top)) out.data.set(img.data.subarray(o, o + 4), o);
      else if (isInside(x, y, left, top) && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => isBody(x + dx, y + dy, left, top)))
        out.data.set(OUTLINE, o);
    }
  return out;
}

/** Rewrites a whole JSON file, only if it is compact JSON that round-trips (so nothing else in it changes). */
function editJson(file, change) {
  const text = fs.readFileSync(file, 'utf8'), data = JSON.parse(text);
  if (JSON.stringify(data) !== text) throw new Error(`${file} is not compact JSON: not rewriting it`);
  change(data);
  fs.writeFileSync(file, JSON.stringify(data));
}

/**
 * Changes one entry of a big table in place, as text: re-writing the whole file would reorder its number-like keys ("0384").
 */
function editJsonEntry(file, key, change) {
  let text = fs.readFileSync(file, 'utf8');
  const head = `"${key}":{`, start = text.indexOf(head);
  if (start < 0 || text.indexOf(head, start + 1) >= 0) throw new Error(`${file}: "${key}" not found once`);
  const from = start + head.length - 1;
  let end = from, depth = 0, inString = false;
  for (; end < text.length; end++) {
    const c = text[end];
    if (inString) c === '\\' ? end++ : c === '"' && (inString = false);
    else if (c === '"') inString = true;
    else if (c === '{') depth++;
    else if (c === '}' && --depth === 0) break;
  }
  const entry = JSON.parse(text.slice(from, end + 1));
  if (JSON.stringify(entry) !== text.slice(from, end + 1)) throw new Error(`${file}: "${key}" is not compact JSON`);
  change(entry);
  text = text.slice(0, from) + JSON.stringify(entry) + text.slice(end + 1);
  JSON.parse(text);
  fs.writeFileSync(file, text);
}

/** Writes one entry of a big table, in place where the table has it, at its end where not. */
function writeJsonEntry(file, key, value) {
  const text = fs.readFileSync(file, 'utf8');
  if (!text.includes(`"${key}":{`)) fs.writeFileSync(file, `${text.slice(0, -1)},"${key}":{}}`);
  editJsonEntry(file, key, (entry) => Object.assign(entry, value));
}

/**
 * Lists an animation in a sheet folder's AnimData.xml (SpriteCollab's description of the sheets), replacing an older one of its name.
 * @param {{ w: number, h: number, durations: number[], rush?: number, hit?: number, ret?: number, copyOf?: string }} anim  as in anims.json
 */
function addToAnimData(file, name, anim) {
  let xml = fs.readFileSync(file, 'utf8');
  const nl = xml.includes('\r\n') ? '\r\n' : '\n';
  xml = xml.replace(new RegExp(`\\s*<Anim>\\s*<Name>${name}</Name>[\\s\\S]*?</Anim>`), '');
  const index = Math.max(-1, ...[...xml.matchAll(/<Index>(\d+)<\/Index>/g)].map((m) => +m[1])) + 1;
  // Some sheets indent with tabs, some with spaces: one level is whatever </Anims> is indented by.
  const close = xml.match(/\r?\n([ \t]+)<\/Anims>/);
  if (!close) throw new Error(`${file}: </Anims> not found`);
  const pad = (depth) => close[1].repeat(depth);
  const tag = (label, value) => (value == null ? [] : [`${pad(3)}<${label}>${value}</${label}>`]);
  const block = [
    `${pad(2)}<Anim>`,
    ...tag('Name', name),
    ...tag('Index', index),
    ...(anim.copyOf ? tag('CopyOf', anim.copyOf) : [
      ...tag('FrameWidth', anim.w),
      ...tag('FrameHeight', anim.h),
      ...tag('RushFrame', anim.rush),
      ...tag('HitFrame', anim.hit),
      ...tag('ReturnFrame', anim.ret),
      `${pad(3)}<Durations>`,
      ...anim.durations.map((d) => `${pad(4)}<Duration>${d}</Duration>`),
      `${pad(3)}</Durations>`,
    ]),
    `${pad(2)}</Anim>`,
  ].join(nl);
  xml = xml.replace(close[0], `${nl}${block}${close[0]}`);
  fs.writeFileSync(file, xml);
}

/**
 * A drawing made smaller: each pixel takes the colour that covers most of its place on the old one, dark lines counting
 * double so that a thin one does not break.
 */
function shrink({ px, w, h }, scale) {
  const small = { w: Math.ceil(w * scale), h: Math.ceil(h * scale) };
  small.px = new Uint8Array(small.w * small.h * 4);
  const cover = (at, i) => Math.min((at + 1) / scale, i + 1) - Math.max(at / scale, i); // how much of old pixel i is under new pixel `at`
  for (let y = 0; y < small.h; y++)
    for (let x = 0; x < small.w; x++) {
      const votes = new Map();
      for (let sy = Math.floor(y / scale); sy < Math.min(h, (y + 1) / scale); sy++)
        for (let sx = Math.floor(x / scale); sx < Math.min(w, (x + 1) / scale); sx++) {
          const rgba = px.slice((sy * w + sx) * 4, (sy * w + sx) * 4 + 4), isLine = rgba[3] && rgba[0] + rgba[1] + rgba[2] < 60;
          votes.set(rgba.join(), (votes.get(rgba.join()) || 0) + cover(x, sx) * cover(y, sy) * (isLine ? 2 : 1));
        }
      small.px.set([...votes].sort((a, b) => b[1] - a[1])[0][0].split(',').map(Number), (y * small.w + x) * 4);
    }
  return small;
}

module.exports = { ROWS, blankSheet, readMarkers, markerGrid, bakeSheet, shrink, editJson, editJsonEntry, writeJsonEntry, addToAnimData };
