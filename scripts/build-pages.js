// Builds the GitHub Pages site into _site/:
// - dist/ (src/ minified) and public/, merged the way the dev server serves them;
// - shiny sheets and 3D models are left out and the PNGs packed tighter (shrink-pngs.js), because Pages allows 1 GB a site;
// - every root path ("/assets/…", '/roster.js') is moved under the repository's folder (/pixelmon-battle/…),
//   because a project site is served from a sub-folder. The source in the repository keeps its root paths.
// Run: npm run pages  (BASE=/name/ for another folder; the GitHub workflow sets it from the repository's name)
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '..'), OUT = path.join(ROOT, '_site');
const BASE = (process.env.BASE || '/pixelmon-battle/').replace(/\/?$/, '/');
const LEAVE_OUT = ['baked2/shiny/', 'assets/cards/shiny/', 'models3d/'];   // 691 MB + 75 MB + 221 MB. Without them the builder shows no ✨ and no 3D (src/offline/js/main.js)
const LIMIT = 1024 ** 3;
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);

execFileSync(process.execPath, [path.join(__dirname, 'build.js')], { stdio: 'inherit' });
fs.rmSync(OUT, { recursive: true, force: true });
// lowest layer first: dist/ replaces public/'s files of the same name (as in scripts/dev-server.js)
for (const layer of ['public', 'dist']) {
  const from = path.join(ROOT, layer);
  fs.cpSync(from, OUT, { recursive: true, filter: f => !LEAVE_OUT.some(x => `${path.relative(from, f).replace(/\\/g, '/')}/`.startsWith(x)) });
}

execFileSync(process.execPath, [path.join(__dirname, 'shrink-pngs.js'), OUT], { stdio: 'inherit' });   // (some 380 MB less, the same pixels)

// no shiny sheets: an empty list, so nothing offers or asks for them (the engine draws the normal colours)
const shinyFile = path.join(OUT, 'shiny.json');
fs.writeFileSync(shinyFile, JSON.stringify({ ...JSON.parse(fs.readFileSync(shinyFile, 'utf8')), dex: {} }));

// root paths → BASE: only quoted strings and CSS url() that start with one of the site's own top-level names, so a "/" used
// for anything else (split('/'), regular expressions) is left alone
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const TOP = [...new Set(['public', 'dist'].flatMap(l => fs.readdirSync(path.join(ROOT, l))))].map(esc).join('|');   // from the layers, not _site, so a left-out folder (models3d) still moves under BASE and 404s there
const quoted = new RegExp(`(["'\`])\\/(?=(?:${TOP})(?:[/"'\`?#]))`, 'g'), cssUrl = new RegExp(`url\\((["']?)\\/(?=(?:${TOP})[/"')?#])`, 'g');
let rewritten = 0, bytes = 0, files = 0;
for (const f of walk(OUT)) {
  files++; bytes += fs.statSync(f).size;
  if (!/\.(html|js|mjs|css|json)$/.test(f)) continue;
  const before = fs.readFileSync(f, 'utf8'), after = before.replace(quoted, `$1${BASE}`).replace(cssUrl, `url($1${BASE}`);
  if (after !== before) { fs.writeFileSync(f, after); rewritten++; }
}
const manifest = path.join(OUT, 'manifest.json');   // the installed app opens inside the sub-folder too
fs.writeFileSync(manifest, JSON.stringify({ ...JSON.parse(fs.readFileSync(manifest, 'utf8')), start_url: BASE, scope: BASE }, null, 2));

console.log(`_site: ${files} files, ${(bytes / 1048576).toFixed(0)} MB, ${rewritten} files moved under ${BASE}`);
if (bytes > LIMIT) throw new Error(`_site is ${(bytes / 1048576).toFixed(0)} MB: GitHub Pages allows 1 GB. Leave more out (LEAVE_OUT).`);
