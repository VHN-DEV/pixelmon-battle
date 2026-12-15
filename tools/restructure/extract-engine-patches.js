// One-time tool of the restructure (docs/restructure-plan.md, engine option B): turns the commits that edited
// vendor/pixelmon-battle/engine.bundle.js in place into find / replace edits, one patch per commit, written to
// engine/patches/<patch>/edits.js. The header those commits kept at the top of the engine (notes and pb* helpers) is left out:
// it becomes each patch's readable prelude.js. Replaying the edits is checked against every commit before anything is written.
// Run: node tools/restructure/extract-engine-patches.js
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { execFileSync } = require('node:child_process');

const ROOT = path.join(__dirname, '..', '..');
const ENGINE = 'vendor/pixelmon-battle/engine.bundle.js';
const BODY_START = 'var Hba=Object.defineProperty'; // the engine's own first statement; anything above it is the patches' header
const MIN_CONTEXT = 24;
const CONTEXT_STEP = 16;
const PATCH_COMMITS = [
  { commit: '333a58fad', name: '01-asterra-rename' },
  { commit: 'e9e25b5f8', name: '02-mon-size' },
  { commit: '0cb1f0f30', name: '03-held-gimmicks' },
  { commit: '0f26343fc', name: '04-beam-clash' },
  { commit: '3ce670477', name: '05-signature-forms' },
];

const git = (...args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
const engineBodyAt = (commit) => {
  const text = git('show', `${commit}:${ENGINE}`).replace(/\r\n/g, '\n');
  return text.slice(text.indexOf(BODY_START));
};
const tokensOf = (text) => text.split(/(?<=[;\n])/); // statement-sized pieces, so git's line diff finds the changes fast
const asDiffLine = (token) => token.replace(/\n/g, '\u0001'); // one token per line for git, whatever newlines it holds
const offsetsOf = (tokens) => tokens.reduce((offsets, token) => (offsets.push(offsets.at(-1) + token.length), offsets), [0]);

// Changed regions between two texts: [beforeStart, beforeEnd, afterStart, afterEnd], trimmed to the characters that differ.
function changedRegions(before, after) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'engine-diff-'));
  const beforeTokens = tokensOf(before);
  const afterTokens = tokensOf(after);
  fs.writeFileSync(path.join(dir, 'a'), beforeTokens.map(asDiffLine).join('\n'));
  fs.writeFileSync(path.join(dir, 'b'), afterTokens.map(asDiffLine).join('\n'));
  let diff = '';
  try {
    git('diff', '--no-index', '-U0', path.join(dir, 'a'), path.join(dir, 'b'));
  } catch (error) {
    diff = error.stdout; // git diff --no-index exits 1 when the files differ
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
  const beforeOffsets = offsetsOf(beforeTokens);
  const afterOffsets = offsetsOf(afterTokens);
  const regions = [];
  for (const [, a, n = '1', b, m = '1'] of diff.matchAll(/^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/gm)) {
    const beforeFrom = +n === 0 ? +a : +a - 1; // a pure insertion is reported after line a
    const afterFrom = +m === 0 ? +b : +b - 1;
    let [s1, e1, s2, e2] = [
      beforeOffsets[beforeFrom],
      beforeOffsets[beforeFrom + +n],
      afterOffsets[afterFrom],
      afterOffsets[afterFrom + +m],
    ];
    while (s1 < e1 && s2 < e2 && before[s1] === after[s2]) (s1++, s2++);
    while (e1 > s1 && e2 > s2 && before[e1 - 1] === after[e2 - 1]) (e1--, e2--);
    regions.push([s1, e1, s2, e2]);
  }
  return regions;
}

const occursOnce = (text, part) => {
  const at = text.indexOf(part);
  return at !== -1 && text.indexOf(part, at + 1) === -1;
};

// Edits that turn `before` into `after`, each `find` found exactly once in the text as it stands when the edit is applied.
function editsBetween(before, after) {
  const regions = changedRegions(before, after);
  const edits = [];
  let state = before;
  for (const [s1, e1, s2, e2] of regions) {
    const removed = before.slice(s1, e1);
    const inserted = after.slice(s2, e2);
    for (let context = MIN_CONTEXT; ; context += CONTEXT_STEP) {
      const left = before.slice(Math.max(0, s1 - context), s1);
      const right = before.slice(e1, e1 + context);
      const find = left + removed + right;
      if (!occursOnce(state, find)) {
        if (s1 - context <= 0 && e1 + context >= before.length) throw new Error('no unique context');
        continue;
      }
      const replace = left + inserted + right;
      edits.push({ find, replace });
      state = state.replace(find, () => replace);
      break;
    }
  }
  if (state !== after) throw new Error('replaying the edits does not give the commit back');
  return edits;
}

const toModule = (patch, edits) =>
  `// Edits of engine patch ${patch.name}, extracted from commit ${patch.commit} by tools/restructure/extract-engine-patches.js.\n` +
  `// Each find must occur exactly once in the engine as it stands when the edit is applied (engine/build.js).\n` +
  `module.exports = ${JSON.stringify(edits, null, 2)};\n`;

function extractAll() {
  let previous = '25b05fa89';
  for (const patch of PATCH_COMMITS) {
    const edits = editsBetween(engineBodyAt(previous), engineBodyAt(patch.commit));
    const dir = path.join(ROOT, 'engine', 'patches', patch.name);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'edits.js'), toModule(patch, edits));
    console.log(`${patch.name}: ${edits.length} edits from ${patch.commit}`);
    previous = patch.commit;
  }
}

if (require.main === module) extractAll();

module.exports = { engineBodyAt, changedRegions, editsBetween };
