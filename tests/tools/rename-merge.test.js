// tools/adventure-sync/rename-merge.js: the site's change to a function lands in ours under our readable names.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { renameMerge } = require('../../tools/adventure-sync/rename-merge');

test('a line the site added comes over with our names, and our own lines stay', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rename-merge-test-'));
  const file = (name, code) => (fs.writeFileSync(path.join(dir, name), code), path.join(dir, name));
  const base = file('base.js', 'export function hp(m, n) {\n  const t = m.hp + n;\n  return Math.min(1, t);\n}\n');
  const next = file('new.js', 'export function hp(m, n) {\n  const t = m.hp + n;\n  if (m.fnt) return 0;\n  return Math.min(1, t);\n}\n');
  const ours = file('ours.js', '// healing\nexport function healedHp(mon, amount) {\n  const total = mon.hp + amount;\n  return Math.min(1, total);\n}\n');
  const out = path.join(dir, 'out.js');
  try {
    const { conflicts } = await renameMerge(base, next, ours, out);
    assert.equal(conflicts, 0);
    assert.equal(
      fs.readFileSync(out, 'utf8'),
      '// healing\nexport function healedHp(mon, amount) {\n  const total = mon.hp + amount;\n  if (mon.fnt) return 0;\n  return Math.min(1, total);\n}\n',
    );
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
