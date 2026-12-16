// apply-notes <notes.js>: { file: [[anchor, text]] }: inserts each text before its anchor (exactly one occurrence), in src/.
// Every file is checked before any is written, so a bad anchor leaves all files untouched.
const fs = require('fs'),
  path = require('path');
const results = [];
for (const [file, list] of Object.entries(require(path.resolve(process.argv[2])))) {
  let code = fs.readFileSync('src/' + file, 'utf8');
  for (const [anchor, text] of list) {
    const count = code.split(anchor).length - 1;
    if (count !== 1) throw new Error(`${file}: anchor found ${count} times: ${anchor}`);
    code = code.replace(anchor, () => text + anchor);
  }
  results.push([file, code]);
}
for (const [file, code] of results) fs.writeFileSync('src/' + file, code);
