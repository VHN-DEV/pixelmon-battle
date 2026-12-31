// Writes the PNGs of a folder again with a palette, in place: the same pixels in about 40% of the bytes, as pixel art has few colours.
// scripts/build-pages.js runs it on _site/, which is over GitHub Pages' 1 GB without it. Never on public/: every sheet would change in git.
// Run: node scripts/shrink-pngs.js <folder>
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), zlib = require('node:zlib');
const { Worker, isMainThread, workerData } = require('node:worker_threads');
const { readPng, chunk, SIGNATURE } = require('../tools/sprites/png');

const MIN_BYTES = 8 * 1024;   // (a fifth of the files, and four fifths of the bytes)
const COLOUR_CHUNKS = new Set(['gAMA', 'cHRM', 'iCCP', 'sRGB']);   // how the browser is to read the colours: kept as they are

function colourChunks(file) {
  const png = fs.readFileSync(file), kept = [];
  for (let at = 8; at + 12 <= png.length; ) {
    const end = at + 12 + png.readUInt32BE(at);
    if (COLOUR_CHUNKS.has(png.toString('latin1', at + 4, at + 8))) kept.push(png.subarray(at, end));
    at = end;
  }
  return kept;
}

/** The file's picture as an indexed PNG, every pixel as it was (transparent ones too); null when it has more than 256 colours. */
function indexedPng(file) {
  const { width, height, data } = readPng(file);
  const pixels = new DataView(data.buffer, data.byteOffset, data.byteLength), colours = new Map(), index = new Uint8Array(width * height);
  for (let i = 0; i < index.length; i++) {
    const rgba = pixels.getUint32(i * 4);
    let n = colours.get(rgba);
    if (n === undefined) {
      if (colours.size === 256) return null;
      colours.set(rgba, (n = colours.size));
    }
    index[i] = n;
  }
  const depth = [1, 2, 4, 8].find(bits => colours.size <= 2 ** bits), stride = Math.ceil((width * depth) / 8) + 1;   // (+ 1: each row's filter byte, none)
  const rows = Buffer.alloc(stride * height), palette = Buffer.alloc(colours.size * 3), alphas = Buffer.alloc(colours.size), header = Buffer.alloc(13);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) rows[y * stride + 1 + ((x * depth) >> 3)] |= index[y * width + x] << (8 - depth - ((x * depth) & 7));
  for (const [rgba, n] of colours) {
    palette.writeUIntBE(rgba >>> 8, n * 3, 3);
    alphas[n] = rgba & 255;
  }
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.set([depth, 3], 8);
  return Buffer.concat([SIGNATURE, chunk('IHDR', header), ...colourChunks(file), chunk('PLTE', palette), chunk('tRNS', alphas),
    chunk('IDAT', zlib.deflateSync(rows, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

function shrink(files) {
  for (const file of files) {
    let smaller;
    try { smaller = indexedPng(file); } catch (e) { console.warn(`left as it is: ${e.message}`); }   // (a kind of PNG readPng does not read)
    if (smaller && smaller.length < fs.statSync(file).size) fs.writeFileSync(file, smaller);
  }
}

if (!isMainThread) shrink(workerData);
else if (require.main === module) {
  const files = fs.readdirSync(process.argv[2], { recursive: true }).map(f => path.join(process.argv[2], f)).filter(f => f.endsWith('.png') && fs.statSync(f).size >= MIN_BYTES);
  const bytes = () => files.reduce((sum, f) => sum + fs.statSync(f).size, 0), before = bytes(), threads = os.availableParallelism();
  Promise.all(Array.from({ length: threads }, (_, t) => new Promise((done, fail) =>
    new Worker(__filename, { workerData: files.filter((_, i) => i % threads === t) }).on('error', fail).on('exit', done))))
    .then(() => console.log(`${files.length} PNGs: ${(before / 1048576).toFixed(0)} → ${(bytes() / 1048576).toFixed(0)} MB`));
}
module.exports = { indexedPng };
