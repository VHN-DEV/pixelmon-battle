// Draws the Pixelmon Battle logo: a 32×32 pixel-art badge (the letters PB over a red and a blue beam clashing in a spark),
// scaled up without smoothing. Run: node scripts/make-logo.js → public/branding/logo_160.png and the Android launcher icon.
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const N = 32, ROOT = path.join(__dirname, '..');
const C = {
  K: [11, 13, 22], H: [52, 58, 120], D: [18, 21, 46],                    // outline, the badge's top highlight and bottom shade
  M: [40, 30, 68], N: [26, 36, 84],                                       // the badge: a red side and a blue side
  W: [255, 255, 255], w: [200, 205, 230],                                 // letters, their lower half
  R: [224, 72, 63], r: [255, 150, 130], g: [96, 36, 74],                  // red beam, its core, its glow
  B: [63, 111, 220], b: [150, 190, 255], h: [34, 62, 140], L: [214, 245, 49],
};
const px = Array.from({ length: N }, () => Array(N).fill(null));
const set = (x, y, c) => { if (x >= 0 && y >= 0 && x < N && y < N) px[y][x] = c; };

// the badge: a rounded square with a dark outline, lit from the top
const inside = (x, y, r = 5) => { const cx = Math.min(Math.max(x, r), N - 1 - r), cy = Math.min(Math.max(y, r), N - 1 - r); return (x - cx) ** 2 + (y - cy) ** 2 <= r * r + 1; };
for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (inside(x, y)) {
  const edge = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => !inside(x + dx, y + dy));
  set(x, y, edge ? 'K' : !inside(x, y - 2) ? 'H' : !inside(x, y + 2) ? 'D' : x < 16 ? 'M' : 'N');
}

// the letters, with a dark outline and shadow on the outside only, so their holes keep the badge's colour
const P = ['########..', '#########.', '###....###', '###....###', '###....###', '#########.', '########..', '###.......', '###.......', '###.......', '###.......', '###.......'];
const Bg = ['########..', '#########.', '###....###', '###....###', '###...###.', '########..', '#########.', '###....###', '###....###', '###....###', '#########.', '########..'];
const TOP = 4;
for (const [glyph, left] of [[P, 4], [Bg, 18]]) {
  const h = glyph.length, w = glyph[0].length, on = (i, j) => glyph[j]?.[i] === '#';
  const out = new Set(), todo = [[-2, -2]];
  while (todo.length) {
    const [i, j] = todo.pop(), k = `${i},${j}`;
    if (i < -2 || j < -2 || i > w + 1 || j > h + 1 || out.has(k) || on(i, j)) continue;
    out.add(k); todo.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]);
  }
  for (let j = -1; j <= h; j++) for (let i = -1; i <= w; i++)
    if (out.has(`${i},${j}`) && [[1, 0], [-1, 0], [0, 1], [0, -1], [-1, -1]].some(([dx, dy]) => on(i + dx, j + dy))) set(left + i, TOP + j, 'K');
  glyph.forEach((row, j) => [...row].forEach((ch, i) => ch === '#' && set(left + i, TOP + j, j < 7 ? 'W' : 'w')));
}

// two beams meeting in the middle, red from the left and blue from the right, each with a glow above and below
for (let x = 2; x <= 29; x++) for (let y = 20; y <= 25; y++) {
  const red = x < 16, core = y === 22 || y === 23, glow = y === 20 || y === 25;
  if (glow && (x < 5 || x > 26)) continue;
  if ((x === 2 || x === 29) && !core) continue;   // rounded ends
  set(x, y, red ? (glow ? 'g' : core ? 'r' : 'R') : (glow ? 'h' : core ? 'b' : 'B'));
}
// the spark where they clash: a lime diamond with a white heart, and a few flying pixels
for (let y = 17; y <= 28; y++) {
  const half = 6 - Math.abs(y - 22.5) - 0.5;
  for (let x = 0; x < N; x++) {
    const d = Math.abs(x - 15.5);
    if (d <= half) set(x, y, d <= half - 2 ? 'W' : 'L');
  }
}
for (const [x, y, c] of [[6, 18, 'L'], [25, 27, 'L'], [9, 27, 'W'], [23, 18, 'W'], [4, 26, 'r'], [27, 19, 'b']]) set(x, y, c);

// PNG writer (RGBA, no filter), so no image library is needed
const crcTable = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc = buf => { let c = ~0; for (const b of buf) c = crcTable[(c ^ b) & 255] ^ (c >>> 8); return ~c >>> 0; };
const chunk = (type, data) => { const out = Buffer.alloc(12 + data.length); out.writeUInt32BE(data.length); out.write(type, 4); data.copy(out, 8); out.writeUInt32BE(crc(out.subarray(4, 8 + data.length)), 8 + data.length); return out; };
function png(scale) {
  const size = N * scale, raw = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const c = px[Math.floor(y / scale)][Math.floor(x / scale)], o = y * (size * 4 + 1) + 1 + x * 4;
    if (c) { raw.set(C[c], o); raw[o + 3] = 255; }
  }
  const head = Buffer.alloc(13); head.writeUInt32BE(size); head.writeUInt32BE(size, 4); head.set([8, 6, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

for (const [file, scale] of [['public/branding/logo_160.png', 5], ['android/app/src/main/res/mipmap-xxhdpi/ic_launcher.png', 5]]) {
  fs.writeFileSync(path.join(ROOT, file), png(scale));
  console.log(file);
}
if (process.argv.includes('--preview')) console.log(px.map(r => r.map(c => c || '.').join('')).join('\n'));
