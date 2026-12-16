// make-brief <name> <other> <scratchDir> [note]: prints the agent brief for src/view3d/moves/custom/<name>.js (run convert.js
// format on it first). <other> is the file the parallel agent edits; <scratchDir> is where the agent keeps its scratch files; the
// optional note (a fact the lead has verified) goes right after the imports. Save the brief to a file and tell the agent to read it.
const fs = require('fs'),
  path = require('path');
const ROOT = path.resolve(__dirname, '../../..');
const [name, other, S, note = ''] = process.argv.slice(2);
const rel = `view3d/moves/custom/${name}.js`;
const src = fs.readFileSync(path.join(ROOT, 'src', rel), 'utf8');
const lines = src.split('\n').length;
const imports = src
  .split('\n')
  .filter((l) => l.startsWith('import'))
  .join('\n');
const exp = (src.match(/export \{[^}]*\}/) || [''])[0];
console.log(`You are making one minified game module readable, with zero change in behaviour. Repo: d:\\Projects\\pixelmon-battle (Windows; use the Bash tool with POSIX syntax; always start commands with \`cd /d/Projects/pixelmon-battle &&\`). File: src/${rel} (already formatted with Prettier from vendor/pixelmon-battle/${rel}; ~${lines} lines). It holds custom 3D move effects (export CUSTOM: move name → definition) and the local helpers they share. Its imports:
${imports}
Its export: ${exp}
${note ? note + '\n' : ''}
Context you should read first:
- src/view3d/moves/kit.js (readable): the Kit every move draws with (its methods, V vectors, easing helpers, TYPE palettes).
- src/view3d/moves/custom/v2.js and src/view3d/moves/custom/rend.js (readable): finished move files in the house style; match their header, JSDoc and per-move comments. v2.js also shows good names for the small vector/quaternion helpers that most custom files repeat (flat direction to target, perpendicular, facing quaternions…): reuse those names when a helper here does the same thing.
- src/view3d/moves/arch.js (readable): the archetype builders, if this file imports any.
- vendor/pixelmon-battle/view3d/moves/index.js (minified, short): how a move definition is driven. A def may have start(use, kit), frame(use, kit) each frame, hit(use, kit, hit), miss(use, kit, hit), end(use, kit), hideLights/hideParticles/keep(visual, use), hideGround(visual), hide, linger (frames kept after the end, default 150), track (fills use.blobs/use.parts from the 2D visuals), away. use = { id, f (user fighter), t (target), name, move, def, action, start, ended, hits, data (the def's own state), seed, blobs, parts, beam (the user's longest live 2D beam), age, live, away, missed }.

Hard rules:
- Do NOT change logic. Only rename local bindings (variables, functions, params, classes, import locals) and add comments. Never rename object property names, method names, move names (CUSTOM keys) or export names (\`export { ... as X }\` names must stay).
- Touch only src/${rel} plus scratch files under ${S}/${name}/ (create that folder). Run NO git commands at all, not even read-only ones. Do not run \`convert.js format\`. Do not edit vendor/, tools/, migrated.json or any other src file (another agent is editing src/view3d/moves/custom/${other}.js at the same time).
- At the end \`node tools/restructure/convert.js check ${rel}\` must print "src/${rel}: same program as the vendor file".

Tools:
- List bindings: \`node tools/restructure/probes/bindings.js ${rel} [maxLen]\` prints "line:name kind" per binding (line = declaration line in the current file). With maxLen 3 you get only the short names.
- Rename: write a JSON map and run \`node tools/restructure/convert.js rename ${rel} <map.json>\`. Keys are "name" (only if unique in the file) or "line:name"; values are the new name, or an array of names when one key matches several bindings. The tool refuses clashes and shadowing in either direction and writes nothing on refusal; pick another name and rerun. It reprints the file, so line numbers shift after each successful run: re-list bindings before the next map. Previous agents built the map with a helper: see tools/restructure/probes/examples/renames-dolledit.js (at(line, 'old names', 'new names')); copy that pattern into a renames file in your folder (its module.exports = { '${rel}': map }) and run \`node tools/restructure/probes/run-renames.js <your renames file>\` (it writes the JSON map next to it and calls convert.js rename).
- After adding comments: \`npx prettier --write src/${rel}\`, then the check, then \`awk 'length > 140 && /^\\s*(\\/\\/|\\*|\\/\\*)/' src/${rel}\` must print nothing (wrap comment lines at 140).

Naming: professional, descriptive camelCase names that say what the value is; UPPER_CASE for module constants. Import locals follow the house convention: \`import * as THREE\` for the three bundle; from kit.js \`V as vec3, pal as paletteOf, mixc as mixColor\` and the other kit exports (clamp01, ease, easeOut…) under their own names; arch.js builders by their export names. Short names only for real coordinates/loop indices (x, y, z, i, j, dx, dy) and a/b in sort comparators. The standard hook params are \`use\` and \`kit\` (and \`hit\`). Understand each function before naming it; names must be true.

Comments (English, plain words, short sentences, no hype; they matter a lot to the owner): a header (what the module is, the moves it covers, the local helpers); JSDoc for each non-trivial helper; for each move in CUSTOM a short comment saying what the effect looks like over time (start, frames, hits, end); \`//\` notes for non-obvious blocks and magic numbers. Every claim must be true of the code; do not guess. If you find dead or odd code, describe it plainly in a comment and leave it.

Report back briefly: the check result, how many short names remain (and why they are fine), and anything you were unsure about or found wrong.`);
