// Reads a GIF's frames, on nothing but Node (the project has no image library): what the sprite tools need to cut animated sprites.
const fs = require('node:fs');

/** Undoes GIF's LZW: the colour numbers of a frame, `count` of them. */
function unpack(bytes, minBits, count) {
  const out = new Uint8Array(count),
    clear = 1 << minBits,
    end = clear + 1;
  const prefix = new Uint16Array(4096),
    suffix = new Uint8Array(4096),
    stack = new Uint8Array(4097);
  let bits = minBits + 1,
    next = end + 1,
    last = -1,
    first = 0,
    held = 0,
    heldBits = 0,
    at = 0;
  for (let i = 0; i < clear; i++) suffix[i] = i;
  for (const byte of bytes) {
    held |= byte << heldBits;
    heldBits += 8;
    while (heldBits >= bits) {
      const code = held & ((1 << bits) - 1);
      held >>= bits;
      heldBits -= bits;
      if (code === clear) {
        ((bits = minBits + 1), (next = end + 1), (last = -1));
        continue;
      }
      if (code === end) return out;
      let walk = code,
        depth = 0;
      if (last >= 0 && code >= next) ((stack[depth++] = first), (walk = last));
      while (walk > end) ((stack[depth++] = suffix[walk]), (walk = prefix[walk]));
      first = suffix[walk];
      stack[depth++] = first;
      while (depth && at < count) out[at++] = stack[--depth];
      if (last >= 0 && next < 4096) {
        ((prefix[next] = last), (suffix[next] = first));
        if (++next === 1 << bits && bits < 12) bits++;
      }
      last = code;
    }
  }
  return out;
}

/**
 * @param {string} file
 * @returns {{ width: number, height: number, frames: { data: Uint8Array, ms: number }[] }}  data: the whole picture then, RGBA
 */
function readGif(file) {
  const buf = fs.readFileSync(file);
  if (!/^GIF8[79]a/.test(buf.toString('latin1', 0, 6))) throw new Error(`${file}: not a GIF`);
  const width = buf.readUInt16LE(6),
    height = buf.readUInt16LE(8),
    frames = [];
  let at = 13,
    shared = null,
    clearIndex = -1,
    dispose = 0,
    ms = 100;
  const palette = (flags) => {
    const size = 3 * (2 << (flags & 7)),
      colours = buf.subarray(at, at + size);
    at += size;
    return colours;
  };
  const blocks = () => {
    const parts = [];
    for (let size; (size = buf[at++]); at += size) parts.push(buf.subarray(at, at + size));
    return Buffer.concat(parts);
  };
  if (buf[10] & 0x80) shared = palette(buf[10]);
  let picture = new Uint8Array(width * height * 4);
  while (at < buf.length) {
    const kind = buf[at++];
    if (kind === 0x3b) break;
    if (kind === 0x21) {
      const label = buf[at++],
        body = blocks();
      if (label === 0xf9) ((dispose = (body[0] >> 2) & 7), (ms = body.readUInt16LE(1) * 10), (clearIndex = body[0] & 1 ? body[3] : -1));
      continue;
    }
    if (kind !== 0x2c) throw new Error(`${file}: broken at byte ${at}`);
    const [left, top, w, h] = [0, 2, 4, 6].map((o) => buf.readUInt16LE(at + o)),
      flags = buf[at + 8];
    at += 9;
    const colours = flags & 0x80 ? palette(flags) : shared,
      minBits = buf[at++],
      indices = unpack(blocks(), minBits, w * h);
    const before = picture.slice(),
      rows = [];
    if (flags & 0x40)
      for (const [from, step] of [
        [0, 8],
        [4, 8],
        [2, 4],
        [1, 2],
      ])
        for (let y = from; y < h; y += step) rows.push(y);
    for (let i = 0; i < indices.length; i++) {
      const y = rows.length ? rows[(i / w) | 0] : (i / w) | 0,
        x = i % w,
        colour = indices[i];
      if (colour === clearIndex) continue;
      picture.set([colours[colour * 3], colours[colour * 3 + 1], colours[colour * 3 + 2], 255], ((top + y) * width + left + x) * 4);
    }
    frames.push({ data: picture, ms });
    picture = dispose === 3 ? before : picture.slice();
    if (dispose === 2) for (let y = top; y < top + h; y++) picture.fill(0, (y * width + left) * 4, (y * width + left + w) * 4);
  }
  return { width, height, frames };
}

module.exports = { readGif };
