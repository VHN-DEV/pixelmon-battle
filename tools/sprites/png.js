// Minimal PNG reading and writing for the sprite tools, on Node's own zlib (the project has no image library).
// Reads 8-bit grey, RGB / RGBA and indexed PNGs (1, 2, 4 or 8 bits, with tRNS), not interlaced: what the PMD sprite sheets use.
// Writes 8-bit RGBA.
const fs = require('node:fs');
const zlib = require('node:zlib');

const SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

/**
 * @param {string} file
 * @returns {{ width: number, height: number, data: Uint8Array }}  data: RGBA, 4 bytes a pixel, rows top to bottom
 */
function readPng(file) {
  const buf = fs.readFileSync(file);
  if (!buf.subarray(0, 8).equals(SIGNATURE)) throw new Error(`${file}: not a PNG`);
  let width, height, depth, colorType, interlace, palette = null, alphas = null;
  const idat = [];
  for (let at = 8; at + 12 <= buf.length; ) { // (a few bytes left over after the last chunk are no harm)
    const len = buf.readUInt32BE(at), type = buf.toString('latin1', at + 4, at + 8), body = buf.subarray(at + 8, at + 8 + len);
    if (type === 'IHDR') [width, height, depth, colorType, interlace] = [body.readUInt32BE(0), body.readUInt32BE(4), body[8], body[9], body[12]];
    else if (type === 'PLTE') palette = body;
    else if (type === 'tRNS') alphas = body;
    else if (type === 'IDAT') idat.push(body);
    at += 12 + len;
  }
  if (interlace) throw new Error(`${file}: interlaced PNGs are not supported`);
  const channels = { 0: 1, 2: 3, 3: 1, 6: 4 }[colorType];
  if (!channels || (colorType !== 3 && depth !== 8)) throw new Error(`${file}: colour type ${colorType} / depth ${depth} not supported`);
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const bitsPerPixel = channels * depth, stride = Math.ceil((width * bitsPerPixel) / 8), step = Math.max(1, bitsPerPixel >> 3);
  const rows = unfilter(raw, height, stride, step);
  if (channels === 4) return { width, height, data: rows };
  const data = new Uint8Array(width * height * 4);
  if (colorType === 3 && depth === 8) { // (most sheets: a whole pixel at a time)
    const pixels = new Uint32Array(data.buffer), colours = new Uint8Array(256 * 4);
    for (let n = 0; n < 256; n++) colours.set([palette[n * 3], palette[n * 3 + 1], palette[n * 3 + 2], alphas && n < alphas.length ? alphas[n] : 255], n * 4);
    const pixelOf = new Uint32Array(colours.buffer);
    for (let i = 0; i < pixels.length; i++) pixels[i] = pixelOf[rows[i]];
    return { width, height, data };
  }
  for (let y = 0; y < height; y++) {
    const row = rows.subarray(y * stride, (y + 1) * stride);
    for (let x = 0; x < width; x++) {
      const o = (y * width + x) * 4;
      if (colorType === 3) {
        const index = (row[(x * depth) >> 3] >> (8 - depth - ((x * depth) & 7))) & ((1 << depth) - 1);
        for (let c = 0; c < 3; c++) data[o + c] = palette[index * 3 + c];
        data[o + 3] = alphas && index < alphas.length ? alphas[index] : 255;
      } else {
        for (let c = 0; c < 3; c++) data[o + c] = row[x * channels + (channels > 1 ? c : 0)];
        data[o + 3] = 255;
      }
    }
  }
  return { width, height, data };
}

/** Undoes PNG's per-row filters. */
function unfilter(raw, height, stride, step) {
  const out = new Uint8Array(height * stride);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)], src = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    if (filter > 4) throw new Error(`bad PNG filter ${filter}`);
    const at = y * stride, up = at - stride; // (each byte goes by those to its left, above it, and above that one)
    out.set(src, at);
    if (filter === 1) for (let i = step; i < stride; i++) out[at + i] += out[at + i - step];
    else if (filter === 2) for (let i = 0; y && i < stride; i++) out[at + i] += out[up + i];
    else if (filter === 3)
      for (let i = 0; i < stride; i++) out[at + i] += ((i >= step ? out[at + i - step] : 0) + (y ? out[up + i] : 0)) >> 1;
    else if (filter === 4)
      for (let i = 0; i < stride; i++) {
        const a = i >= step ? out[at + i - step] : 0, b = y ? out[up + i] : 0, c = y && i >= step ? out[up + i - step] : 0;
        const pa = Math.abs(b - c), pb = Math.abs(a - c), pc = Math.abs(a + b - 2 * c);
        out[at + i] += pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      }
  }
  return out;
}

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n >>> 0;
});
const crc32 = (bytes) => {
  let c = 0xffffffff;
  for (const b of bytes) c = CRC_TABLE[(c ^ b) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const chunk = (type, body) => {
  const head = Buffer.alloc(8), tail = Buffer.alloc(4), typed = Buffer.concat([Buffer.from(type, 'latin1'), body]);
  head.writeUInt32BE(body.length, 0);
  head.write(type, 4, 'latin1');
  tail.writeUInt32BE(crc32(typed), 0);
  return Buffer.concat([head, body, tail]);
};

/**
 * @param {string} file
 * @param {{ width: number, height: number, data: Uint8Array }} image  RGBA
 */
function writePng(file, { width, height, data }) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr.set([8, 6, 0, 0, 0], 8);
  const raw = Buffer.alloc(height * (width * 4 + 1));
  for (let y = 0; y < height; y++) raw.set(data.subarray(y * width * 4, (y + 1) * width * 4), y * (width * 4 + 1) + 1);
  fs.writeFileSync(file, Buffer.concat([SIGNATURE, chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]));
}

module.exports = { readPng, writePng, chunk, SIGNATURE };
