// Dev server: serves src/ (or dist/ with --dist), then public/, the first that has the file. vendor/pixelmon-battle/ is no longer
// served: every file of it is in src/ or public/ (tools/restructure/migrated.json).
// /engine.bundle.js is built from engine/ (the PB Ranked engine and Pixelmon Battle's patches: engine/build.js); dist/ has it built.
// Run: npm run dev (src/)  or  npm run preview (build, then dist/)  →  http://localhost:8765
const http = require('http'), fs = require('fs'), path = require('path');
const { buildEngine, engineInputsChangedAt } = require('../engine/build');
const { editedVendorCopies } = require('../tools/restructure/moved-files');
const ROOT = path.join(__dirname, '..');
const PORT = Number(process.env.PORT) || 8765;   // (the tests start their own server on another port)
const DIST = process.argv.includes('--dist');
const ROOTS = [path.join(ROOT, DIST ? 'dist' : 'src'), path.join(ROOT, 'public')];

// shortcut: only while vendor/pixelmon-battle/ is still in the repository (tools/restructure); goes when it is deleted
for (const { from, to } of editedVendorCopies()) console.warn(`WARNING: ${from} was edited after it moved to ${to}. The game uses ${to}, so that edit has no effect: make it there.`);

// the engine, built again whenever one of its files changed (a patch edited, added or removed)
let engine = { inputsAt: -1, code: '' };
function currentEngine() {
  const inputsAt = engineInputsChangedAt();
  if (inputsAt !== engine.inputsAt) engine = { inputsAt, code: buildEngine() };
  return engine.code;
}
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.css': 'text/css',
  '.png': 'image/png', '.webp': 'image/webp', '.gif': 'image/gif', '.svg': 'image/svg+xml', '.xml': 'text/xml', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg',
  '.wav': 'audio/wav', '.wasm': 'application/wasm', '.woff2': 'font/woff2' };

http.createServer((req, res) => {
  let rel;
  try { rel = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { return res.writeHead(400).end(); }
  if (rel === '/') rel = '/index.html';
  if (rel.split('/').includes('..') || rel.includes('\0')) return res.writeHead(400).end();
  if (!DIST && rel === '/engine.bundle.js') {
    let code;
    try { code = currentEngine(); } catch (e) { console.error(e.message); return res.writeHead(500, { 'Content-Type': 'text/plain' }).end(e.message); }
    return res.writeHead(200, { 'Content-Type': TYPES['.js'] }).end(code);
  }
  const file = ROOTS.map(r => path.join(r, rel)).find(f => fs.statSync(f, { throwIfNoEntry: false })?.isFile());
  if (!file) { console.log('404', rel); return res.writeHead(404).end(); }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
}).listen(PORT, '127.0.0.1', () => console.log(`Pixelmon Battle: http://localhost:${PORT}`));
