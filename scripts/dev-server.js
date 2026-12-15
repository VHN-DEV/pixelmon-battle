// Dev server: serves src/ (or dist/ with --dist), then public/, then vendor/pixelmon-battle/, the first that has the file.
// Run: npm run dev (src/)  or  npm run preview (build, then dist/)  →  http://localhost:8765
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const PORT = Number(process.env.PORT) || 8765;   // (the tests start their own server on another port)
const ROOTS = [path.join(ROOT, process.argv.includes('--dist') ? 'dist' : 'src'), path.join(ROOT, 'public'), path.join(ROOT, 'vendor', 'pixelmon-battle')];
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.css': 'text/css',
  '.png': 'image/png', '.webp': 'image/webp', '.gif': 'image/gif', '.svg': 'image/svg+xml', '.xml': 'text/xml', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg',
  '.wav': 'audio/wav', '.wasm': 'application/wasm', '.woff2': 'font/woff2' };

http.createServer((req, res) => {
  let rel;
  try { rel = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { return res.writeHead(400).end(); }
  if (rel === '/') rel = '/index.html';
  if (rel.split('/').includes('..') || rel.includes('\0')) return res.writeHead(400).end();
  const file = ROOTS.map(r => path.join(r, rel)).find(f => fs.statSync(f, { throwIfNoEntry: false })?.isFile());
  if (!file) { console.log('404', rel); return res.writeHead(404).end(); }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
}).listen(PORT, '127.0.0.1', () => console.log(`Pixelmon Battle: http://localhost:${PORT}`));
