// Dev server: serves src/ (or dist/ with --dist), then public/, the first that has the file.
// /engine.bundle.js is built from engine/ (the PB Ranked engine and Pixelmon Battle's patches: engine/build.js); dist/ has it built.
// Run: npm run dev (src/)  or  npm run preview (build, then dist/)  →  http://localhost:8765
const http = require('http'), fs = require('fs'), os = require('os'), path = require('path');
const { buildEngine, engineInputs } = require('../engine/build');
const ROOT = path.join(__dirname, '..');
const PORT = Number(process.env.PORT) || 8765;   // (the tests start their own server on another port)
const DIST = process.argv.includes('--dist');
const ROOTS = [path.join(ROOT, DIST ? 'dist' : 'src'), path.join(ROOT, 'public')];

// the engine, built again whenever one of its files changed (a patch edited, added or removed). The last one is kept in the temp folder
// too, its first line telling what it was built from: a build takes some 10 s, and every browser test starts a server of its own
const KEPT = path.join(os.tmpdir(), `pixelmon-battle-engine-${ROOT.replace(/\W+/g, '-')}.js`);
let engine = '';
function currentEngine() {
  const head = `// ${engineInputs()}\n`;
  if (!engine.startsWith(head) && fs.existsSync(KEPT)) engine = fs.readFileSync(KEPT, 'utf8');
  if (engine.startsWith(head)) return engine;
  engine = head + buildEngine();
  const made = `${KEPT}.${process.pid}`;
  fs.writeFileSync(made, engine);
  try { fs.renameSync(made, KEPT); } catch { fs.rmSync(made); }   // (another server is reading the one before: the next builds it again)
  return engine;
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
