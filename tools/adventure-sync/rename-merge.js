// Brings the site's changes to one of its adventure files into ours. Ours were laid out by Prettier and their short names made
// readable (restructure phase 2, batches 29-30), so a plain three-way merge conflicts wherever the site changed a line we renamed.
// Here the site's two versions (the one our file came from, and its new one) first get our names, binding by binding: a variable
// is the same one in both files where the code around it lines up token by token. Then git merge-file does the rest.
//
//   node tools/adventure-sync/rename-merge.js <site's base file> <site's new file> <our file> [<out file>]
//
// Writes the merge to <out file> (default: our file), with git's conflict markers where both sides changed the same lines, and
// prints how many there are. A name the new code adds keeps the site's spelling. Each renamed copy is parsed again and checked to
// mean the same program (every name still refers to what it did), or the script stops.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const prettier = require('prettier');
const { tokenize } = require('../engine-update/tokenize');
const { unchangedLines } = require('../engine-update/align-names');

const PRETTIER = { parser: 'babel', printWidth: 140, singleQuote: true }; // the repository's .prettierrc
const SKIP_KEYS = new Set(['type', 'start', 'end', 'loc', 'range', 'extra', 'comments', 'leadingComments', 'trailingComments', 'innerComments']);
const FUNCTIONS = new Set(['FunctionDeclaration', 'FunctionExpression', 'ArrowFunctionExpression', 'ObjectMethod', 'ClassMethod', 'ClassPrivateMethod']);

/**
 * Every name of a program that stands for a variable, and the variable it stands for (scopes as ES modules have them).
 * @returns {{ occurrences: { start: number, end: number, name: string, binding: object, shorthand: null | { kind: string, key: string } }[] }}
 *   binding: { id, name, global, top } (global: never declared here: window, document, ...; top: declared at the module's top); shorthand: a `{a}`, `import {a}` or
 *   `export {a}` whose name is also the key, which a rename must keep
 */
function analyse(ast) {
  const bindings = [];
  const declared = [];
  const references = [];
  const scopeOf = (parent, isFunction) => ({ parent, isFunction, names: new Map() });
  const functionScope = (scope) => {
    while (!scope.isFunction) scope = scope.parent;
    return scope;
  };
  const declare = (scope, node, shorthand = null) => {
    let binding = scope.names.get(node.name);
    if (!binding)
      scope.names.set(node.name, (binding = { id: bindings.length, name: node.name, global: false, top: !scope.parent })), bindings.push(binding);
    declared.push({ node, binding, shorthand });
  };

  // a pattern's names: declared in `target`, or (target null) assigned to, as in `({ a } = b)`
  function pattern(node, target, scope, shorthand = null) {
    if (!node) return;
    switch (node.type) {
      case 'Identifier':
        return target ? declare(target, node, shorthand) : references.push({ node, scope, shorthand });
      case 'ObjectPattern':
        for (const property of node.properties) {
          if (property.type === 'RestElement') pattern(property.argument, target, scope);
          else {
            if (property.computed) visit(property.key, scope);
            pattern(property.value, target, scope, property.shorthand ? { kind: 'prop', key: property.key.name } : null);
          }
        }
        return;
      case 'ArrayPattern':
        return node.elements.forEach((element) => pattern(element, target, scope));
      case 'RestElement':
        return pattern(node.argument, target, scope);
      case 'AssignmentPattern':
        pattern(node.left, target, scope, shorthand);
        return visit(node.right, scope);
      default:
        return visit(node, scope); // a member expression assigned to
    }
  }

  function fn(node, scope) {
    const inner = scopeOf(scope, true);
    if (node.type === 'FunctionExpression' && node.id) declare(inner, node.id);
    if ((node.type === 'ObjectMethod' || node.type.startsWith('Class')) && node.computed) visit(node.key, scope);
    node.params.forEach((param) => pattern(param, inner, inner));
    if (node.body.type === 'BlockStatement') node.body.body.forEach((statement) => visit(statement, inner));
    else visit(node.body, inner);
  }

  function children(node, scope) {
    for (const key of Object.keys(node)) {
      if (SKIP_KEYS.has(key)) continue;
      const value = node[key];
      if (Array.isArray(value)) value.forEach((child) => child && typeof child.type === 'string' && visit(child, scope));
      else if (value && typeof value.type === 'string') visit(value, scope);
    }
  }

  function visit(node, scope) {
    if (!node) return;
    if (FUNCTIONS.has(node.type)) {
      if (node.type === 'FunctionDeclaration' && node.id) declare(scope, node.id);
      return fn(node, scope);
    }
    switch (node.type) {
      case 'Identifier':
        return references.push({ node, scope, shorthand: null });
      case 'ImportDeclaration':
        for (const spec of node.specifiers) {
          const same = spec.type === 'ImportSpecifier' && spec.imported.name === spec.local.name;
          declare(scope, spec.local, same ? { kind: 'import', key: spec.imported.name } : null);
        }
        return;
      case 'ExportNamedDeclaration':
        if (node.declaration) visit(node.declaration, scope);
        if (!node.source)
          for (const spec of node.specifiers) {
            const same = spec.exported.name === spec.local.name;
            references.push({ node: spec.local, scope, shorthand: same ? { kind: 'export', key: spec.exported.name } : null });
          }
        return;
      case 'VariableDeclaration': {
        const target = node.kind === 'var' ? functionScope(scope) : scope;
        for (const declarator of node.declarations) pattern(declarator.id, target, scope), visit(declarator.init, scope);
        return;
      }
      case 'ClassDeclaration':
      case 'ClassExpression': {
        if (node.type === 'ClassDeclaration' && node.id) declare(scope, node.id);
        const inner = scopeOf(scope, false);
        if (node.type === 'ClassExpression' && node.id) declare(inner, node.id);
        visit(node.superClass, scope);
        for (const member of node.body.body) {
          if (FUNCTIONS.has(member.type)) fn(member, inner);
          else if (member.type === 'StaticBlock') member.body.forEach((statement) => visit(statement, scopeOf(inner, true)));
          else {
            if (member.computed) visit(member.key, inner);
            visit(member.value, inner);
          }
        }
        return;
      }
      case 'BlockStatement':
      case 'StaticBlock': {
        const inner = scopeOf(scope, false);
        return node.body.forEach((statement) => visit(statement, inner));
      }
      case 'ForStatement':
      case 'ForInStatement':
      case 'ForOfStatement': {
        const inner = scopeOf(scope, false);
        if (node.type === 'ForStatement') visit(node.init, inner), visit(node.test, inner), visit(node.update, inner);
        else {
          if (node.left.type === 'VariableDeclaration') visit(node.left, inner);
          else pattern(node.left, null, inner);
          visit(node.right, inner);
        }
        return visit(node.body, inner);
      }
      case 'CatchClause': {
        const inner = scopeOf(scope, false);
        pattern(node.param, inner, inner);
        return node.body.body.forEach((statement) => visit(statement, inner));
      }
      case 'SwitchStatement': {
        visit(node.discriminant, scope);
        const inner = scopeOf(scope, false);
        for (const branch of node.cases) visit(branch.test, inner), branch.consequent.forEach((statement) => visit(statement, inner));
        return;
      }
      case 'AssignmentExpression':
        pattern(node.left, null, scope);
        return visit(node.right, scope);
      case 'MemberExpression':
      case 'OptionalMemberExpression':
        visit(node.object, scope);
        if (node.computed) visit(node.property, scope);
        return;
      case 'ObjectExpression':
        for (const property of node.properties) {
          if (FUNCTIONS.has(property.type)) fn(property, scope);
          else if (property.type === 'SpreadElement') visit(property.argument, scope);
          else {
            if (property.computed) visit(property.key, scope);
            if (property.shorthand) references.push({ node: property.value, scope, shorthand: { kind: 'prop', key: property.key.name } });
            else visit(property.value, scope);
          }
        }
        return;
      case 'LabeledStatement':
        return visit(node.body, scope);
      case 'BreakStatement':
      case 'ContinueStatement':
      case 'MetaProperty':
      case 'PrivateName':
        return;
      default:
        return children(node, scope);
    }
  }

  const program = scopeOf(null, true);
  ast.program.body.forEach((statement) => visit(statement, program));
  const globals = new Map();
  const occurrences = declared.map(({ node, binding, shorthand }) => ({ node, binding, shorthand }));
  for (const { node, scope, shorthand } of references) {
    let binding = null;
    for (let at = scope; at && !binding; at = at.parent) binding = at.names.get(node.name);
    if (!binding) {
      binding = globals.get(node.name);
      if (!binding) globals.set(node.name, (binding = { id: bindings.length, name: node.name, global: true })), bindings.push(binding);
    }
    occurrences.push({ node, binding, shorthand });
  }
  return {
    bindings,
    occurrences: occurrences
      .map(({ node, binding, shorthand }) => ({ start: node.start, end: node.end, name: node.name, binding, shorthand }))
      .sort((a, b) => a.start - b.start),
  };
}

async function read(code) {
  const { ast } = await prettier.__debug.parse(code, PRETTIER);
  return { code, ast, ...analyse(ast) };
}

/** The tokens of a file (comments left out), a variable's name as "#": what two versions of a file are lined up by. */
function alignmentTokens(file) {
  let bare = file.code;
  for (const comment of file.ast.comments || []) bare = bare.slice(0, comment.start) + ' '.repeat(comment.end - comment.start) + bare.slice(comment.end);
  const at = new Map(file.occurrences.filter((o) => !o.binding.global).map((o) => [o.start, o]));
  return tokenize(bare).map((token) => ({ text: at.has(token.start) ? '#' : token.text.replace(/\s+/g, ' '), occurrence: at.get(token.start) }));
}

/**
 * The variables of `from` and `to` that are the same one, one to one: those most often in each other's place where the two line
 * up, the strongest pairs first (a variable the new code adds, seen once beside an old one, does not take that one's place).
 * sameAuthor: two versions of one file by the same hand (the site's), where a name kept most likely is the same variable: a
 * module-level one is matched by its name, and any other pair with one name counts one place more.
 */
function matchBindings(from, to, { sameAuthor = false } = {}) {
  const a = alignmentTokens(from);
  const b = alignmentTokens(to);
  const votes = new Map();
  for (const [i, j] of unchangedLines(a.map((t) => t.text), b.map((t) => t.text))) {
    const x = a[i].occurrence;
    const y = b[j].occurrence;
    if (!x || !y) continue;
    const count = votes.get(x.binding) || new Map();
    votes.set(x.binding, count.set(y.binding, (count.get(y.binding) || 0) + 1));
  }
  const score = (x, y, n) => n + (sameAuthor && x.name === y.name ? 1 : 0);
  const pairs = [...votes].flatMap(([x, count]) => [...count].map(([y, n]) => [x, y, score(x, y, n)])).sort((p, q) => q[2] - p[2]);
  const match = new Map();
  const used = new Set();
  if (sameAuthor) {
    const top = new Map(to.bindings.filter((y) => y.top).map((y) => [y.name, y]));
    for (const x of from.bindings) if (x.top && top.has(x.name)) match.set(x, top.get(x.name)), used.add(top.get(x.name));
  }
  for (const [x, y] of pairs) if (!match.has(x) && !used.has(y)) match.set(x, y), used.add(y);
  return match;
}

/** The file with each variable renamed by `nameOf` (binding -> name or undefined to keep it). */
function rename(file, nameOf) {
  let out = '';
  let at = 0;
  for (const o of file.occurrences) {
    const name = nameOf(o.binding);
    if (!name || name === o.name) continue;
    let text = name;
    if (o.shorthand?.kind === 'prop') text = `${o.shorthand.key}: ${name}`;
    else if (o.shorthand?.kind === 'import') text = `${o.shorthand.key} as ${name}`;
    else if (o.shorthand?.kind === 'export') text = `${name} as ${o.shorthand.key}`;
    out += file.code.slice(at, o.start) + text;
    at = o.end;
  }
  return out + file.code.slice(at);
}

/**
 * Whether `renamed` is the same program as `file`: its names in the same order, each standing for what it did.
 * @param {(binding: object) => string} finalName the name each variable got (to find who took a name)
 * @returns {null | object[]} null if it is; else the two variables of `file` a renaming mixed up
 */
async function findClash(file, renamed, finalName) {
  const again = await read(renamed);
  if (again.occurrences.length !== file.occurrences.length) throw new Error(`${file.occurrences.length} names became ${again.occurrences.length}`);
  const pairs = new Map();
  const back = new Map();
  for (let k = 0; k < file.occurrences.length; k++) {
    const o = file.occurrences[k];
    const n = again.occurrences[k];
    const was = pairs.get(o.binding);
    const from = back.get(n.binding);
    if (from && from !== o.binding) return [from, o.binding]; // two variables now one
    if ((was && was !== n.binding) || o.binding.global !== n.binding.global) {
      // its name now taken by another variable: the one that had that name's place before (or, not met yet, any with that name)
      const other = back.get(n.binding) || file.bindings.find((b) => b !== o.binding && !b.global && finalName(b) === n.name);
      return [o.binding, other].filter(Boolean);
    }
    pairs.set(o.binding, n.binding), back.set(n.binding, o.binding);
  }
  return null;
}

/**
 * `file` renamed by `nameOf`, where a clash makes one of the two variables give way: a name the site's new code brought (one
 * `nameOf` leaves) gets a number after it; of two names that both came from ours, the one used less keeps the site's.
 */
async function renameSafely(file, nameOf, label) {
  const override = new Map();
  const finalName = (binding) => (override.has(binding) ? override.get(binding) : nameOf(binding)) || binding.name;
  const taken = new Set(file.bindings.map((b) => b.name));
  const uses = (binding) => file.occurrences.filter((o) => o.binding === binding).length;
  for (let round = 0; round < 500; round++) {
    const text = rename(file, finalName);
    const clash = await findClash(file, text, finalName);
    if (!clash) return { text, gaveWay: [...override].map(([b, name]) => `${b.name}->${name}`) };
    const local = clash.filter((b) => !b.global);
    const own = local.find((b) => !nameOf(b) && !override.has(b));
    if (own) {
      let k = 2;
      while (taken.has(`${own.name}${k}`)) k++;
      taken.add(`${own.name}${k}`);
      override.set(own, `${own.name}${k}`);
    } else {
      const least = local.filter((b) => !override.has(b)).sort((a, b) => uses(a) - uses(b))[0];
      if (!least) throw new Error(`${label}: cannot sort out ${clash.map((b) => b.name).join(' / ')}`);
      override.set(least, least.name);
    }
  }
  throw new Error(`${label}: too many clashes`);
}

async function renameMerge(baseFile, newFile, oursFile, outFile = oursFile) {
  const [base, next, ours] = await Promise.all([baseFile, newFile, oursFile].map((f) => read(fs.readFileSync(f, 'utf8'))));
  const toOurs = matchBindings(base, ours); // base variable -> ours
  const toBase = matchBindings(next, base, { sameAuthor: true }); // new variable -> base
  const ourName = (binding) => (binding.global ? undefined : toOurs.get(binding)?.name);
  const baseRun = await renameSafely(base, ourName, 'base');
  const nextRun = await renameSafely(next, (binding) => (binding.global || !toBase.has(binding) ? undefined : ourName(toBase.get(binding))), 'new');
  const [baseRenamed, nextRenamed] = [baseRun.text, nextRun.text];

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'adventure-merge-'));
  const [b, n, o] = ['base.js', 'new.js', 'ours.js'].map((name) => path.join(dir, name));
  fs.writeFileSync(b, await prettier.format(baseRenamed, PRETTIER));
  fs.writeFileSync(n, await prettier.format(nextRenamed, PRETTIER));
  fs.copyFileSync(oursFile, o);
  let conflicts = 0;
  try {
    execFileSync('git', ['merge-file', '-L', 'ours', '-L', 'site base', '-L', 'site new', o, b, n]);
  } catch (error) {
    conflicts = error.status; // git merge-file exits with the number of conflicts
  }
  fs.copyFileSync(o, outFile);
  fs.rmSync(dir, { recursive: true, force: true });
  return {
    conflicts,
    renamed: toOurs.size,
    unmatched: base.bindings.filter((x) => !x.global && !toOurs.has(x)).map((x) => x.name),
    gaveWay: [...baseRun.gaveWay.map((x) => `base ${x}`), ...nextRun.gaveWay.map((x) => `new ${x}`)],
  };
}

if (require.main === module) {
  const [baseFile, newFile, oursFile, outFile] = process.argv.slice(2);
  if (!oursFile) {
    console.error("usage: node tools/adventure-sync/rename-merge.js <site's base file> <site's new file> <our file> [<out file>]");
    process.exit(2);
  }
  renameMerge(baseFile, newFile, oursFile, outFile).then(
    ({ conflicts, renamed, unmatched, gaveWay }) =>
      console.log(
        `${path.basename(oursFile)}: ${conflicts} conflicts (${renamed} variables matched${unmatched.length ? `, unmatched: ${unmatched.slice(0, 12).join(' ')}` : ''}` +
          `${gaveWay.length ? `; gave way: ${gaveWay.join(', ')}` : ''})`,
      ),
    (error) => {
      console.error(error.message);
      process.exit(1);
    },
  );
}

module.exports = { analyse, renameMerge };
