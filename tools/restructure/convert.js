// Phase 2 of the restructure (docs/restructure-plan.md): makes a minified vendor module readable in src/, at the URL it is served
// at, in steps that are each proven not to change what the code does. A command writes the src/ copy only if it still has the
// vendor file's canonical form (tests/equivalence/canonicalize.js): names, layout and comments may change, nothing else.
//
//   node tools/restructure/convert.js format <path>                 vendor/pixelmon-battle/<path> → src/<path>, laid out by Prettier
//   node tools/restructure/convert.js rename <path> <renames.json>  renames local bindings, e.g. { "e": "ability", "12:t": "target" }
//   node tools/restructure/convert.js check <path>                  the canonical comparison alone (after comments written by hand)
//
// <path> is the URL path, e.g. abilities.js or view3d/colour.js. A rename key is a binding's name, or "line:name" when that name is
// declared more than once (the line in src/<path> as it is before the command); several on one line take an array of new names,
// left to right: { "51:t": ["arena", "species"] }. format also registers the file in
// tools/restructure/migrated.json with check "ast", so npm test keeps proving it.
const fs = require('node:fs');
const path = require('node:path');
const prettier = require('prettier');
const { parse } = require('@babel/parser');
const traverse = require('@babel/traverse').default;
const generate = require('@babel/generator').default;
const { canonicalize } = require('../../tests/equivalence/canonicalize');
const { fileSha256 } = require('./moved-files');

const ROOT = path.join(__dirname, '..', '..');
const VENDOR = 'vendor/pixelmon-battle';
const MIGRATED = path.join(__dirname, 'migrated.json');
const PARSE_OPTIONS = { sourceType: 'module', allowAwaitOutsideFunction: true };

/**
 * Prints a parsed module with Prettier's layout (the project's .prettierrc). Strings are written with their characters, not the
 * minifier's escapes ('Pok\xE9mon' becomes 'Pokémon'): the same values, so the same canonical form.
 */
async function print(ast) {
  traverse(ast, { StringLiteral: (nodePath) => void delete nodePath.node.extra });
  const { code } = generate(ast, { jsescOption: { minimal: true } });
  const options = await prettier.resolveConfig(path.join(ROOT, 'src', 'any.js'));
  return prettier.format(code, { ...options, parser: 'babel' });
}

/**
 * Lays a module out with Prettier, and spells the minifier's !0 / !1 as true / false (the canonical form counts them equal).
 * For minified code only: the Babel round trip drops the source's line breaks, so Prettier then opens every object on its own
 * lines. A hand-written file (src/adventure/*.js, batch 29) is laid out by running Prettier on its text, then checked.
 */
async function formatModule(code) {
  const ast = parse(code, PARSE_OPTIONS);
  traverse(ast, {
    UnaryExpression(nodePath) {
      const { operator, argument } = nodePath.node;
      if (operator === '!' && argument.type === 'NumericLiteral' && (argument.value === 0 || argument.value === 1)) {
        nodePath.replaceWith({ type: 'BooleanLiteral', value: argument.value === 0 });
      }
    },
  });
  return print(ast);
}

/**
 * Renames local bindings; every reference follows (Babel's scope analysis). Refuses a new name that is already declared where the
 * binding is used, or used there as a global: the rename would make a reference point somewhere else.
 * @param {string} code
 * @param {Record<string, string>} renames  "name" or "line:name" → new name
 */
async function renameBindings(code, renames) {
  const ast = parse(code, PARSE_OPTIONS);
  const scopes = new Set();
  traverse(ast, { Scopable: (nodePath) => void scopes.add(nodePath.scope) });
  const programScope = [...scopes].find((scope) => scope.path.isProgram());
  const allBindings = [...scopes].flatMap((scope) => Object.values(scope.bindings));

  // find every binding first: the line numbers name the file as it was read. Several bindings of one name on one line take an
  // array of new names, left to right.
  const targets = Object.entries(renames).flatMap(([key, newNames]) => {
    const [, line, name] = key.match(/^(?:(\d+):)?(.+)$/);
    const found = allBindings
      .filter((b) => b.identifier.name === name && (!line || b.identifier.loc.start.line === Number(line)))
      .sort((a, b) => a.identifier.start - b.identifier.start);
    const wanted = [newNames].flat();
    if (found.length !== wanted.length) {
      const lines = allBindings.filter((b) => b.identifier.name === name).map((b) => b.identifier.loc.start.line);
      throw new Error(
        `"${key}": ${found.length} bindings match, ${wanted.length} names given (${name} is declared at lines ${lines.join(', ') || 'none'})`,
      );
    }
    return found.map((binding, i) => ({ key, binding, newName: wanted[i] }));
  });
  // every identifier as written, before anything is renamed: the result is the source with only the renamed ones rewritten, so a
  // hand-written file keeps its layout (printing the tree again would put every object literal on lines of its own)
  const written = new Map();
  traverse(ast, { Identifier: (nodePath) => void written.set(nodePath.node, { name: nodePath.node.name, key: nodePath.key }) });
  // through unique temporary names first, so a new name may be one another target is giving up: { a: 'y', y: 'replay' }
  targets.forEach(({ binding }, i) => binding.scope.rename(binding.identifier.name, `__renaming${i}__`));
  for (const { key, binding, newName } of targets) {
    const usedAt = [binding.path, ...binding.referencePaths, ...binding.constantViolations];
    const clash = usedAt.map((p) => p.scope.getBinding(newName)).find((other) => other && other !== binding);
    if (clash) throw new Error(`"${key}" → ${newName}: ${newName} is already declared at line ${clash.identifier.loc?.start.line}`);
    if (programScope.globals[newName]) throw new Error(`"${key}" → ${newName}: the module uses the global ${newName}`);
    binding.scope.rename(binding.identifier.name, newName);
  }
  const options = await prettier.resolveConfig(path.join(ROOT, 'src', 'any.js'));
  return prettier.format(rewriteNames(code, written), { ...options, parser: 'babel' });
}

/**
 * The source with each renamed identifier rewritten where it is written. A shorthand writes two identifiers in one place, and its
 * public half keeps its name: { a } becomes { a: count }, export { a } becomes export { count as a }, import { a } becomes
 * import { a as count }.
 */
function rewriteNames(code, written) {
  const atStart = new Map(); // start offset → the identifiers written there
  for (const [node, before] of written) atStart.set(node.start, [...(atStart.get(node.start) || []), { node, ...before }]);
  const edits = [];
  for (const [start, identifiers] of atStart) {
    const renamed = identifiers.find(({ node, name }) => node.name !== name);
    if (!renamed) continue;
    const kept = identifiers.find(({ node, name }) => node.name === name),
      newName = renamed.node.name,
      oldName = renamed.name;
    const text = !kept
      ? newName
      : kept.key === 'exported'
        ? `${newName} as ${oldName}`
        : kept.key === 'imported'
          ? `${oldName} as ${newName}`
          : `${oldName}: ${newName}`;
    edits.push([start, renamed.node.end, text]);
  }
  let result = code;
  for (const [start, end, text] of edits.sort((a, b) => b[0] - a[0])) result = result.slice(0, start) + text + result.slice(end);
  return result;
}

/** Where two canonical forms first differ, with some context, or null when they are the same. */
function firstDifference(expected, actual) {
  if (expected === actual) return null;
  let at = 0;
  while (expected[at] === actual[at]) at++;
  const around = (text) => text.slice(Math.max(0, at - 120), at + 120);
  return `canonical forms differ at character ${at}:\n  vendor: …${around(expected)}…\n  src:    …${around(actual)}…`;
}

const vendorPath = (urlPath) => `${VENDOR}/${urlPath}`;
const srcPath = (urlPath) => `src/${urlPath}`;
const read = (relativePath) => fs.readFileSync(path.join(ROOT, relativePath), 'utf8');

/** Writes src/<path> only if it keeps the vendor file's canonical form. */
function writeIfEquivalent(urlPath, code) {
  const difference = firstDifference(canonicalize(read(vendorPath(urlPath))), canonicalize(code));
  if (difference) throw new Error(`${srcPath(urlPath)} not written: it would not be the same program as the vendor file.\n${difference}`);
  fs.mkdirSync(path.dirname(path.join(ROOT, srcPath(urlPath))), { recursive: true });
  fs.writeFileSync(path.join(ROOT, srcPath(urlPath)), code);
}

/** Records src/<path> in migrated.json with check "ast", replacing a "bytes" entry from phase 1. */
function registerMove(urlPath) {
  const list = JSON.parse(fs.readFileSync(MIGRATED, 'utf8'));
  const entry = { from: vendorPath(urlPath), to: srcPath(urlPath), check: 'ast', vendorSha256: fileSha256(vendorPath(urlPath)) };
  const index = list.files.findIndex((e) => e.from === entry.from);
  if (index >= 0) list.files[index] = entry;
  else list.files.push(entry);
  fs.writeFileSync(MIGRATED, JSON.stringify(list, null, 2) + '\n');
}

const COMMANDS = {
  async format(urlPath) {
    const existing = path.join(ROOT, srcPath(urlPath));
    if (fs.existsSync(existing) && fileSha256(srcPath(urlPath)) !== fileSha256(vendorPath(urlPath))) {
      throw new Error(`${srcPath(urlPath)} exists and is not a plain copy of the vendor file: format would overwrite work on it`);
    }
    writeIfEquivalent(urlPath, await formatModule(read(vendorPath(urlPath))));
    registerMove(urlPath);
    return `formatted ${srcPath(urlPath)}`;
  },
  async rename(urlPath, renamesFile) {
    const renames = JSON.parse(fs.readFileSync(renamesFile, 'utf8'));
    writeIfEquivalent(urlPath, await renameBindings(read(srcPath(urlPath)), renames));
    return `renamed ${Object.keys(renames).length} bindings in ${srcPath(urlPath)}`;
  },
  async check(urlPath) {
    const difference = firstDifference(canonicalize(read(vendorPath(urlPath))), canonicalize(read(srcPath(urlPath))));
    if (difference) throw new Error(difference);
    return `${srcPath(urlPath)}: same program as the vendor file`;
  },
};

if (require.main === module) {
  const [command, ...args] = process.argv.slice(2);
  if (!COMMANDS[command] || !args[0]) {
    console.error('usage: node tools/restructure/convert.js format|rename|check <path> [renames.json]');
    process.exit(2);
  }
  // A leading slash (the URL form, /view3d/fx3d.js) would double the slash in the paths written to migrated.json.
  COMMANDS[command](args[0].replace(/^\/+/, ''), ...args.slice(1)).then(console.log, (error) => {
    console.error(error.message);
    process.exit(1);
  });
}

module.exports = { formatModule, renameBindings, firstDifference };
