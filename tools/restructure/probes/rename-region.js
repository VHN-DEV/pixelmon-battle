// rename-region <path> <base.js> <renames.js> <out.js> [notes.js]: lets several agents work on one big file at once, each on its own
// region. Applies a renames file (module.exports = { '<path>': map }, keys "line:name" by the lines of base.js, as in
// examples/renames-dolledit.js) to the base copy, then, if given, a notes file (module.exports = { '<path>': [[anchor, text]] },
// each text inserted before its anchor, which must occur exactly once in the renamed text, as in examples/notes-dolledit.js).
// Writes out.js, laid out by Prettier, only if it is still the same program as vendor/pixelmon-battle/<path>. src/ is not touched:
// the lead merges the regions' renames and notes and applies them to src/<path> with convert.js rename and apply-notes.js.
const fs = require('fs'),
  path = require('path');
const prettier = require('prettier');
const { renameBindings, firstDifference } = require('../convert.js');
const { canonicalize } = require('../../../tests/equivalence/canonicalize');

(async () => {
  const [urlPath, baseFile, renamesFile, outFile, notesFile] = process.argv.slice(2);
  if (!outFile) throw new Error('usage: node tools/restructure/probes/rename-region.js <path> <base.js> <renames.js> <out.js> [notes.js]');
  const renames = require(path.resolve(renamesFile))[urlPath];
  if (!renames) throw new Error(`${renamesFile} has no renames for ${urlPath}`);
  let code = await renameBindings(fs.readFileSync(baseFile, 'utf8'), renames);
  if (notesFile)
    for (const [anchor, text] of require(path.resolve(notesFile))[urlPath] || []) {
      const count = code.split(anchor).length - 1;
      if (count !== 1) throw new Error(`notes: anchor found ${count} times: ${anchor}`);
      code = code.replace(anchor, () => text + anchor);
    }
  const options = await prettier.resolveConfig(path.join(__dirname, '../../../src/any.js'));
  code = await prettier.format(code, { ...options, parser: 'babel' });
  const vendor = fs.readFileSync(path.join(__dirname, '../../../vendor/pixelmon-battle', urlPath), 'utf8');
  const difference = firstDifference(canonicalize(vendor), canonicalize(code));
  if (difference) throw new Error(`${outFile} not written: it would not be the same program as the vendor file.\n${difference}`);
  fs.writeFileSync(outFile, code);
  console.log(`${outFile}: ${Object.keys(renames).length} renames${notesFile ? ' and the notes' : ''} applied, same program as the vendor file`);
})().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
