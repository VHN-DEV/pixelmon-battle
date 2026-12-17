// Prints a module in a canonical form: every local name replaced by one numbered in order of appearance, comments, formatting,
// quote style and number spelling dropped. Two modules with the same canonical form differ only in names and layout, so they behave
// the same, the proof each "format / rename / comment" step of the restructure needs (docs/restructure-plan.md, check 4.1).
// Names that can be seen from outside are kept: globals, exported declarations, property keys, import / export names.
// Not covered: code that reads a function's .name or source text (Function.prototype.toString).
const { createHash } = require('node:crypto');
const { parse } = require('@babel/parser');
const traverse = require('@babel/traverse').default;
const generate = require('@babel/generator').default;

const PARSE_OPTIONS = { sourceType: 'module', allowAwaitOutsideFunction: true, errorRecovery: false };

/**
 * @param {string} code  an ES module's source
 * @returns {string}     its canonical form: one line, compact
 */
function canonicalize(code) {
  const ast = parse(code, PARSE_OPTIONS);
  normalizeTree(ast);
  traverse.cache.clear(); // the next walk must build its scopes on the mutated tree
  renameLocals(ast);
  return generate(ast, { comments: false, compact: true, jsescOption: { minimal: true } }).code;
}

// Spellings that mean the same thing are made to look the same:
// - raw spelling of strings and numbers, kept parentheses (node.extra);
// - property keys: `a`, `"a"` and `'a'` name the same property, and `1`, `1.0`, `"1"` too, so every plain key becomes a string;
// - the parser may hand one Identifier object to two places (`{ a }`, `import { a }`, `export { a }`): renaming the local half
//   must not rename the public half, so each gets its own object.
// - strings longer than LONG_STRING are replaced by their SHA-256: still an exact comparison, but the engine's ~19 MB of embedded
//   data is not printed twice (a NUL-prefixed digest cannot be mistaken for a real string of the game);
// - the minifier's `!0` / `!1` are always `true` / `false`, so readable code may spell them out.
const KEYED = new Set(['ObjectProperty', 'ObjectMethod', 'ClassProperty', 'ClassMethod', 'ClassAccessorProperty']);
const LONG_STRING = 256;
const propertyName = (key) => (key.type === 'Identifier' ? key.name : String(key.value));
const digest = (text) => `\0sha256:${createHash('sha256').update(text).digest('hex')}`;

function normalizeTree(ast) {
  const copy = (node) => ({ type: 'Identifier', name: node.name });
  traverse(ast, {
    noScope: true,
    enter({ node }) {
      delete node.extra;
      if (node.type === 'UnaryExpression' && node.operator === '!' && node.argument.type === 'NumericLiteral' && node.argument.value <= 1) {
        const value = node.argument.value === 0;
        for (const key of Object.keys(node)) if (!['start', 'end', 'loc'].includes(key)) delete node[key];
        Object.assign(node, { type: 'BooleanLiteral', value });
      }
      if (node.type === 'StringLiteral' && node.value.length > LONG_STRING) node.value = digest(node.value);
      else if (node.type === 'TemplateElement' && node.value.raw.length > LONG_STRING) {
        node.value = { raw: digest(node.value.raw).replace(/\0/, '\\0'), cooked: null };
      }
      if (KEYED.has(node.type) && !node.computed && node.key.type !== 'PrivateName') {
        node.shorthand = false;
        node.key = { type: 'StringLiteral', value: propertyName(node.key) };
      } else if (node.type === 'ImportSpecifier') node.imported = copy(node.imported);
      else if (node.type === 'ExportSpecifier') node.exported = copy(node.exported);
    },
  });
}

function renameLocals(ast) {
  const canonicalByBinding = new Map();
  const canonicalByLabel = new Map(); // LabeledStatement node → its canonical label
  const renames = []; // [node, name]: applied after the walk, because scope and label lookups go by the old names

  traverse(ast, {
    Identifier(path) {
      if (!(path.isReferencedIdentifier() || path.isBindingIdentifier())) return; // property keys, labels, imported names
      if (path.key === 'exported') return; // `export { a as b }`: Babel counts b as a binding, but it is the public name
      const binding = path.scope.getBinding(path.node.name);
      if (!binding || isExportedDeclaration(binding)) return; // globals and exported declarations keep their public name
      let canonical = canonicalByBinding.get(binding);
      if (!canonical) canonicalByBinding.set(binding, (canonical = `_${canonicalByBinding.size}`));
      renames.push([path.node, canonical]);
    },
    LabeledStatement(path) {
      const canonical = `L${canonicalByLabel.size}`;
      canonicalByLabel.set(path.node, canonical);
      renames.push([path.node.label, canonical]);
    },
    // break / continue name the nearest enclosing statement with that label
    'BreakStatement|ContinueStatement'(path) {
      const label = path.node.label;
      if (!label) return;
      const target = path.findParent((p) => p.isLabeledStatement() && p.node.label.name === label.name);
      renames.push([label, canonicalByLabel.get(target.node)]);
    },
  });

  for (const [node, name] of renames) node.name = name;
}

function isExportedDeclaration(binding) {
  if (binding.kind === 'module') return false; // an import: its local name is free to change
  if (!binding.scope.path.isProgram()) return false; // the params and locals of an exported function are free to change too
  let path = binding.path;
  while (path && !path.isProgram()) {
    if (path.isExportNamedDeclaration()) return true;
    if (path.isExportDefaultDeclaration()) return false; // `export default function f` is reached as "default", not "f"
    path = path.parentPath;
  }
  return false;
}

module.exports = { canonicalize };
