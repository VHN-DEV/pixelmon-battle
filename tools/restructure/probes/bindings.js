// Lists bindings of a src/ module as "line:name kind", grouped per scope line, to plan renames.
const fs = require('fs');
const parser = require(process.cwd() + '/node_modules/@babel/parser');
const traverse = require(process.cwd() + '/node_modules/@babel/traverse').default;
const file = process.argv[2],
  maxLen = +(process.argv[3] || 99);
const ast = parser.parse(fs.readFileSync('src/' + file, 'utf8'), { sourceType: 'module' });
const out = [];
traverse(ast, {
  Scope(path) {
    for (const [name, b] of Object.entries(path.scope.bindings)) {
      if (name.length > maxLen || (b.path.scope !== path.scope && false)) continue;
      if (b.scope !== path.scope) continue;
      out.push([b.identifier.loc.start.line, name, b.kind]);
    }
  },
});
const seen = new Set();
out
  .sort((a, b) => a[0] - b[0])
  .forEach(([l, n, k]) => {
    const key = l + ':' + n;
    if (!seen.has(key)) {
      seen.add(key);
      console.log(key, k);
    }
  });
