// Gives a new build of the PB Ranked engine the minified names of the build our patches were written against, wherever the code is
// the same, so that engine/patches/ keep their anchors (their find texts name the engine's minified functions and variables).
//
// How: both builds are cut into tokens (tokenize.js) and into short lines (after each ";", "{" and "}"), with every variable's name
// written as "#"; git's histogram diff lines the two up. On each line the diff finds unchanged, the variable names stand in the same
// places, which pairs each new name with an old one. The new build is then renamed by that pairing, applied to every variable
// name alike (a one-to-one renaming, so the code means the same); the site's new code keeps its own names, renamed further only
// where one of them is taken by an old name.
//
// Usage: node --max-old-space-size=8192 tools/engine-update/align-names.js <old engine> <new engine> <out> [<report.json>]
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { tokenize } = require('./tokenize');

const LINE_ENDS = new Set([';', '{', '}']);

/**
 * Reads an engine build into its alignment lines and its variable names.
 * @param {string} code
 * @returns {{ lines: string[], lineIds: number[], ids: { start: Int32Array, end: Int32Array, shorthand: Uint8Array, names: string[] } }}
 *   lines: each line's tokens with variable names as "#"; lineIds[k]: index of line k's first variable name in ids
 */
function readBuild(code) {
  const tokens = tokenize(code);
  const idCount = tokens.reduce((n, t) => n + (t.kind === 'id'), 0);
  const ids = { start: new Int32Array(idCount), end: new Int32Array(idCount), shorthand: new Uint8Array(idCount), names: new Array(idCount) };
  const lines = [];
  const lineIds = [0];
  let line = [];
  let idIndex = 0;
  for (const t of tokens) {
    if (t.kind === 'id') {
      ids.start[idIndex] = t.start;
      ids.end[idIndex] = t.end;
      ids.shorthand[idIndex] = t.shorthand ? 1 : 0;
      ids.names[idIndex++] = t.text;
      line.push('#');
    } else line.push(t.text.replace(/\n/g, '\\n'));
    if (t.kind === 'punct' && LINE_ENDS.has(t.text)) {
      lines.push(line.join(' '));
      lineIds.push(idIndex);
      line = [];
    }
  }
  lines.push(line.join(' '));
  lineIds.push(idIndex);
  return { lines, lineIds, ids };
}

/** The pairs of line numbers (old, new) git's diff finds unchanged, 0-based. */
function unchangedLines(oldLines, newLines) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'engine-align-'));
  const oldFile = path.join(dir, 'old.txt');
  const newFile = path.join(dir, 'new.txt');
  fs.writeFileSync(oldFile, oldLines.join('\n') + '\n');
  fs.writeFileSync(newFile, newLines.join('\n') + '\n');
  let diff;
  try {
    diff = execFileSync('git', ['diff', '--no-index', '--histogram', '-U0', '--no-color', oldFile, newFile], { maxBuffer: 1 << 30, encoding: 'utf8' });
  } catch (error) {
    diff = error.stdout; // git diff exits 1 when the files differ
  }
  fs.rmSync(dir, { recursive: true, force: true });
  const pairs = [];
  let oldAt = 0;
  let newAt = 0;
  const keepUntil = (oldEnd) => {
    while (oldAt < oldEnd) pairs.push([oldAt++, newAt++]);
  };
  for (const m of diff.matchAll(/^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/gm)) {
    const [oldStart, oldCount, newStart, newCount] = [+m[1], m[2] == null ? 1 : +m[2], +m[3], m[4] == null ? 1 : +m[4]];
    // with -U0, a hunk that only adds lines names the line before it (a count of 0); otherwise its first line
    keepUntil(oldCount === 0 ? oldStart : oldStart - 1);
    oldAt += oldCount;
    newAt += newCount;
    if (newCount === 0) newAt = newStart; // a hunk that only removes lines names the new line before it
    else newAt = newStart - 1 + newCount;
  }
  keepUntil(oldLines.length);
  return pairs;
}

/** For each new name, how often each old name stands in its place on unchanged lines. */
function countPairs(oldBuild, newBuild, pairs) {
  const counts = new Map();
  for (const [o, n] of pairs) {
    if (oldBuild.lines[o] !== newBuild.lines[n]) throw new Error(`lines ${o + 1} / ${n + 1} paired but not the same: the diff was misread`);
    const oldFirst = oldBuild.lineIds[o];
    const newFirst = newBuild.lineIds[n];
    const count = newBuild.lineIds[n + 1] - newFirst;
    for (let k = 0; k < count; k++) {
      const newName = newBuild.ids.names[newFirst + k];
      const oldName = oldBuild.ids.names[oldFirst + k];
      let byOld = counts.get(newName);
      if (!byOld) counts.set(newName, (byOld = new Map()));
      byOld.set(oldName, (byOld.get(oldName) || 0) + 1);
    }
  }
  return counts;
}

/**
 * The renaming of the new build: each new name to the old name most often in its place, one to one; a new name nothing pairs
 * with keeps its own unless an old name took it, then gets a fresh one.
 * @returns {{ rename: Map<string, string>, mixed: object[] }} mixed: new names that stood for more than one old name
 */
function chooseRenaming(counts, newNames, oldNames) {
  const best = [];
  const mixed = [];
  for (const [newName, byOld] of counts) {
    const ranked = [...byOld].sort((a, b) => b[1] - a[1]);
    const total = ranked.reduce((n, [, c]) => n + c, 0);
    best.push({ newName, oldName: ranked[0][0], count: ranked[0][1] });
    if (ranked.length > 1) mixed.push({ newName, total, olds: ranked.slice(0, 5) });
  }
  // the strongest pairings first, so an old name goes to the new name that stands in its place most often
  best.sort((a, b) => b.count - a.count);
  const rename = new Map();
  const taken = new Set();
  for (const { newName, oldName } of best) {
    if (taken.has(oldName)) continue;
    rename.set(newName, oldName);
    taken.add(oldName);
  }
  const allNames = new Set([...newNames, ...oldNames]);
  let fresh = 0;
  for (const name of new Set(newNames)) {
    if (rename.has(name)) continue;
    if (!taken.has(name)) {
      rename.set(name, name);
      taken.add(name);
      continue;
    }
    let candidate;
    do candidate = `${name}$n${fresh++}`;
    while (allNames.has(candidate) || taken.has(candidate));
    rename.set(name, candidate);
    taken.add(candidate);
  }
  return { rename, mixed };
}

/** The new build's code with every variable name renamed; a shorthand `{a}` keeps its key: `{a:b}`. */
function applyRenaming(code, ids, rename) {
  const parts = [];
  let at = 0;
  for (let k = 0; k < ids.names.length; k++) {
    const name = ids.names[k];
    const to = rename.get(name);
    if (to === name) continue;
    parts.push(code.slice(at, ids.start[k]), ids.shorthand[k] ? `${name}:${to}` : to);
    at = ids.end[k];
  }
  parts.push(code.slice(at));
  return parts.join('');
}

function main() {
  const [oldPath, newPath, outPath, reportPath] = process.argv.slice(2);
  if (!outPath) throw new Error('usage: align-names.js <old engine> <new engine> <out> [<report.json>]');
  const read = (file) => fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
  const newCode = read(newPath);
  const oldBuild = readBuild(read(oldPath));
  const newBuild = readBuild(newCode);
  const pairs = unchangedLines(oldBuild.lines, newBuild.lines);
  const counts = countPairs(oldBuild, newBuild, pairs);
  const { rename, mixed } = chooseRenaming(counts, newBuild.ids.names, oldBuild.ids.names);
  fs.writeFileSync(outPath, applyRenaming(newCode, newBuild.ids, rename));
  const renamed = [...rename].filter(([a, b]) => a !== b);
  const summary = {
    lines: { old: oldBuild.lines.length, new: newBuild.lines.length, unchanged: pairs.length },
    names: { new: new Set(newBuild.ids.names).size, paired: counts.size, renamed: renamed.length, mixed: mixed.length },
  };
  console.log(JSON.stringify(summary));
  if (reportPath) fs.writeFileSync(reportPath, JSON.stringify({ summary, mixed: mixed.sort((a, b) => b.total - a.total), renamed }, null, 1));
}

if (require.main === module) main();

module.exports = { readBuild, unchangedLines, countPairs, chooseRenaming, applyRenaming };
