// Builds src/ into dist/: every file in src/offline/js and src/offline/css minified to .min.js / .min.css, and the pages pointed at them; every
// other file of src/ (served at the web's original URL path) minified (.js, .css) or copied, keeping its name; and
// engine.bundle.js built from engine/ (engine/build.js).
// public/ is not copied: the dev server (--dist) and the APK serve it next to dist/.
// Run: npm run build
const fs = require('fs'), path = require('path'), { transformSync } = require('esbuild');
const { buildEngine } = require('../engine/build');
const SRC = path.join(__dirname, '..', 'src'), DIST = path.join(__dirname, '..', 'dist');
const kb = n => (n / 1024).toFixed(1).padStart(7) + ' KB';

// a module of ours imported from another ('/offline/js/name.js') is pointed at its .min file too, as the pages are below
const pointAtMin = (src, file) => src.replace(/(['"])\/offline\/js\/([\w-]+)\.js\1/g, (spec, q, name) => {
  if (!fs.existsSync(path.join(SRC, 'offline', 'js', `${name}.js`))) throw new Error(`${file}: ${spec} has no file in src/offline/js`);
  return `${q}/offline/js/${name}.min.js${q}`;
});

fs.rmSync(DIST, { recursive: true, force: true });
for (const loader of ['js', 'css']) {
  const dir = `offline/${loader}`;
  fs.mkdirSync(path.join(DIST, dir), { recursive: true });
  for (const f of fs.readdirSync(path.join(SRC, dir))) {
    // (they also import each other as './name.js': the same file, by its full path here)
    const text = fs.readFileSync(path.join(SRC, dir, f), 'utf8').replace(/(['"])\.\/(?=[\w-]+\.js\1)/g, '$1/offline/js/');
    const src = pointAtMin(text, f), out = f.replace(/\.(js|css)$/, '.min.$1');
    // no bundling and no format: imports stay as they are (the site's modules load at run time), top-level names are kept
    const { code } = transformSync(src, { loader, minify: true, sourcefile: f });
    fs.writeFileSync(path.join(DIST, dir, out), code);
    console.log(`${dir}/${out}`.padEnd(30), kb(Buffer.byteLength(src)), '→', kb(Buffer.byteLength(code)));
  }
}
for (const f of fs.readdirSync(SRC).filter(f => f.endsWith('.html'))) {
  const html = fs.readFileSync(path.join(SRC, f), 'utf8').replace(/"\/offline\/(js|css)\/([\w-]+)\.(js|css)"/g, (tag, dir, name, ext) => {
    const min = `/offline/${dir}/${name}.min.${ext}`;
    if (!fs.existsSync(path.join(DIST, min))) throw new Error(`${f}: ${tag} has no file in src/offline/${dir}`);
    return `"${min}"`;
  });
  fs.writeFileSync(path.join(DIST, f), html);
  console.log(f);
}
// the rest of src/: files at the paths the game asks for them (imports and fetches name them there), so names stay
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
const rest = walk(SRC).filter(file => {
  const [top, ...below] = path.relative(SRC, file).split(path.sep);
  return below.length ? !(top === 'offline' && ['js', 'css'].includes(below[0])) : !top.endsWith('.html');   // the pages and src/offline/js, src/offline/css are built above
});
for (const file of rest) {
  const rel = path.relative(SRC, file), out = path.join(DIST, rel), loader = path.extname(file).slice(1);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  if (loader === 'js' || loader === 'css') fs.writeFileSync(out, transformSync(pointAtMin(fs.readFileSync(file, 'utf8'), rel), { loader, minify: true, sourcefile: rel }).code);
  else fs.copyFileSync(file, out);
}
if (rest.length) console.log(`${rest.length} other files of src/`);
// the engine: not minified again, it ships minified; its patches' preludes stay readable
const engine = buildEngine();
fs.writeFileSync(path.join(DIST, 'engine.bundle.js'), engine);
console.log('engine.bundle.js'.padEnd(30), kb(Buffer.byteLength(engine)));
// one import without its file and the page stays empty: better no build than that one
for (const f of fs.readdirSync(path.join(DIST, 'offline', 'js'))) {
  for (const [, spec] of fs.readFileSync(path.join(DIST, 'offline', 'js', f), 'utf8').matchAll(/\b(?:from|import)\s*\(?\s*["'](\.{0,2}\/[^"'?]+\.js)/g)) {
    const file = path.posix.resolve('/offline/js', spec);
    if (![DIST, path.join(__dirname, '..', 'public')].some(root => fs.existsSync(path.join(root, file)))) throw new Error(`offline/js/${f}: imports ${spec}, which the build does not have`);
  }
}
