// Builds the engine the game loads at /engine.bundle.js: the PB Ranked engine as it ships (pb-ranked/engine.bundle.js, never edited
// by hand) with Pixelmon Battle's patches (patches/index.js): their preludes on top, then the engine's own code with their edits.
// pb-ranked/engine.bundle.js is the site's engine of 2027-01-01 with its minified names put back to those of the version the patches
// were first written against wherever the code is the same (tools/engine-update/align-names.js): the same code, renamed one to one.
// Used by scripts/dev-server.js (built when /engine.bundle.js is asked for) and scripts/build.js (written to dist/).
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');

const ORIGINAL = path.join(__dirname, 'pb-ranked', 'engine.bundle.js');
const ORIGINAL_SHA256 = '19153a6e4f3365ebbda84e23b3c3f6f3070efb9fec6c92ed80ce13c4e525675c'; // with LF line ends
const PATCHES_DIR = path.join(__dirname, 'patches');

const readText = (file) => fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n'); // git may check files out with CRLF

/** The patch list, read again from disk each time, so an edited patch shows on the next build without a restart. */
function loadPatches() {
  for (const cached of Object.keys(require.cache)) if (cached.startsWith(PATCHES_DIR + path.sep)) delete require.cache[cached];
  return require(PATCHES_DIR);
}

function readOriginal() {
  const code = readText(ORIGINAL);
  if (createHash('sha256').update(code).digest('hex') !== ORIGINAL_SHA256) {
    throw new Error(`${ORIGINAL} is not the PB Ranked engine as it ships: change the engine with a patch (engine/patches/), not there`);
  }
  return code;
}

function applyEdits(code, patch) {
  patch.edits.forEach(({ find, replace }, index) => {
    const at = code.indexOf(find);
    const problem = at === -1 ? 'not found' : code.indexOf(find, at + 1) !== -1 ? 'found more than once' : null;
    if (problem) throw new Error(`engine patch ${patch.name}, edit ${index + 1} of ${patch.edits.length}: its find text is ${problem}`);
    code = code.slice(0, at) + replace + code.slice(at + find.length);
  });
  return code;
}

/**
 * @param {object[]} [patches]  defaults to every patch of patches/index.js
 * @returns {string} the patched engine, an ES module
 */
function buildEngine(patches = loadPatches()) {
  let code = readOriginal();
  for (const patch of patches) code = applyEdits(code, patch);
  const preludes = patches.flatMap((patch) =>
    (patch.prelude || []).map((file) => `// ---- engine patch ${patch.name}: ${path.basename(file)}\n${readText(file)}`),
  );
  return `${preludes.join('\n')}\n${code}`;
}

/** Tells the state of the files the engine is built from (their sizes and times of change), for callers that keep a built copy. */
function engineInputs() {
  const walk = (dir) =>
    fs
      .readdirSync(dir, { withFileTypes: true })
      .flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));
  const states = [ORIGINAL, __filename, ...walk(PATCHES_DIR)].map((file) => {
    const { size, mtimeMs } = fs.statSync(file);
    return `${file} ${size} ${mtimeMs}`;
  });
  return createHash('sha256').update(states.join('\n')).digest('hex');
}

module.exports = { buildEngine, loadPatches, engineInputs };
