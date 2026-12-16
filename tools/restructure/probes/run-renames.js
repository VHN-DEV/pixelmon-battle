// run-renames <batch.js>: for each { file: renames } runs tools/restructure/convert.js rename, stopping at the first failure.
const fs = require('fs'),
  path = require('path'),
  { execFileSync } = require('child_process');
const batch = require(path.resolve(process.argv[2]));
for (const [file, renames] of Object.entries(batch)) {
  const json = path.join(path.dirname(path.resolve(process.argv[2])), 'renames', file.replace(/\//g, '_') + '.json');
  fs.mkdirSync(path.dirname(json), { recursive: true });
  fs.writeFileSync(json, JSON.stringify(renames));
  try {
    console.log(execFileSync(process.execPath, ['tools/restructure/convert.js', 'rename', file, json], { encoding: 'utf8' }).trim());
  } catch (e) {
    console.error(`FAILED ${file}: ${e.stderr}`);
    process.exit(1);
  }
}
