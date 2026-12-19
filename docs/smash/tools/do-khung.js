// node docs/battle/cong-cu/do-khung.js <sheet.png> <out.png> x y w h [minPixels=120]
// The drawings in a region of a sheet, as [x, y, w, h] boxes left to right (pixels not the background, joined 8 ways, boxes within
// 2 px merged), for a pose table such as tools/sprites/lugia-smash.js's; out.png shows the region 3x with each box outlined.
const { readPng, writePng } = require('../../../tools/sprites/png');
const [file, out, ...region] = process.argv.slice(2);
const sheet = readPng(file), [X, Y, W, H, MIN = 120] = region.map(Number);
const at = (x, y) => sheet.data.subarray((y * sheet.width + x) * 4, (y * sheet.width + x) * 4 + 3).join();
const BACKGROUND = at(0, 0);
const bg = (x, y) => at(x, y) === BACKGROUND;
const seen = new Uint8Array(W * H), boxes = [];
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  if (seen[y * W + x] || bg(X + x, Y + y)) continue;
  let x0 = x, x1 = x, y0 = y, y1 = y, n = 0; const st = [[x, y]]; seen[y * W + x] = 1;
  while (st.length) { const [cx, cy] = st.pop(); n++; x0 = Math.min(x0, cx); x1 = Math.max(x1, cx); y0 = Math.min(y0, cy); y1 = Math.max(y1, cy);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const nx = cx + dx, ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H || seen[ny * W + nx] || bg(X + nx, Y + ny)) continue; seen[ny * W + nx] = 1; st.push([nx, ny]); } }
  boxes.push({ x0, x1, y0, y1, n });
}
let merged = true;
while (merged) { merged = false;
  for (let i = 0; i < boxes.length && !merged; i++) for (let j = i + 1; j < boxes.length && !merged; j++) { const a = boxes[i], b = boxes[j];
    if (a.x0 - 2 <= b.x1 && b.x0 - 2 <= a.x1 && a.y0 - 2 <= b.y1 && b.y0 - 2 <= a.y1) {
      boxes[i] = { x0: Math.min(a.x0, b.x0), x1: Math.max(a.x1, b.x1), y0: Math.min(a.y0, b.y0), y1: Math.max(a.y1, b.y1), n: a.n + b.n }; boxes.splice(j, 1); merged = true; } } }
const big = boxes.filter((b) => b.n >= MIN).sort((a, b) => a.x0 - b.x0);
console.log(JSON.stringify(big.map((b) => [X + b.x0, Y + b.y0, b.x1 - b.x0 + 1, b.y1 - b.y0 + 1])));
const K = 3, img = { width: W * K, height: H * K, data: new Uint8Array(W * K * H * K * 4) };
for (let y = 0; y < H * K; y++) for (let x = 0; x < W * K; x++) { const o = ((Y + Math.floor(y / K)) * sheet.width + X + Math.floor(x / K)) * 4; img.data.set(sheet.data.subarray(o, o + 4), (y * img.width + x) * 4); }
for (const b of big) for (let x = b.x0 * K; x <= b.x1 * K + K - 1; x++) for (const y of [b.y0 * K, b.y1 * K + K - 1]) img.data.set([255, 0, 0, 255], (y * img.width + x) * 4);
for (const b of big) for (let y = b.y0 * K; y <= b.y1 * K + K - 1; y++) for (const x of [b.x0 * K, b.x1 * K + K - 1]) img.data.set([255, 0, 0, 255], (y * img.width + x) * 4);
writePng(out, img);
