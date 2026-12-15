// Builds src/ into dist/: every file in src/js and src/css minified to .min.js / .min.css, and the pages pointed at them.
// public/ and vendor/pixelmon-battle/ are not copied: the dev server (--dist) and the APK serve them next to dist/.
// Run: npm run build
const fs = require('fs'), path = require('path'), { transformSync } = require('esbuild');
const SRC = path.join(__dirname, '..', 'src'), DIST = path.join(__dirname, '..', 'dist');
const kb = n => (n / 1024).toFixed(1).padStart(7) + ' KB';

fs.rmSync(DIST, { recursive: true, force: true });
for (const dir of ['js', 'css']) {
  fs.mkdirSync(path.join(DIST, dir), { recursive: true });
  for (const f of fs.readdirSync(path.join(SRC, dir))) {
    // a module of ours imported from another ('/js/name.js') is pointed at its .min file too, as the pages are below
    const src = fs.readFileSync(path.join(SRC, dir, f), 'utf8').replace(/(['"])\/js\/([\w-]+)\.js\1/g, (spec, q, name) => {
      if (!fs.existsSync(path.join(SRC, 'js', `${name}.js`))) throw new Error(`${f}: ${spec} has no file in src/js`);
      return `${q}/js/${name}.min.js${q}`;
    }), out = f.replace(/\.(js|css)$/, '.min.$1');
    // no bundling and no format: imports stay as they are (the site's modules load at run time), top-level names are kept
    const { code } = transformSync(src, { loader: dir, minify: true, sourcefile: f });
    fs.writeFileSync(path.join(DIST, dir, out), code);
    console.log(`${dir}/${out}`.padEnd(30), kb(Buffer.byteLength(src)), '→', kb(Buffer.byteLength(code)));
  }
}
for (const f of fs.readdirSync(SRC).filter(f => f.endsWith('.html'))) {
  const html = fs.readFileSync(path.join(SRC, f), 'utf8').replace(/"\/(js|css)\/([\w-]+)\.(js|css)"/g, (tag, dir, name, ext) => {
    const min = `/${dir}/${name}.min.${ext}`;
    if (!fs.existsSync(path.join(DIST, min))) throw new Error(`${f}: ${tag} has no file in src/${dir}`);
    return `"${min}"`;
  });
  fs.writeFileSync(path.join(DIST, f), html);
  console.log(f);
}
