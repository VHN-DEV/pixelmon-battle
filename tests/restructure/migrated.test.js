// Every file moved out of vendor/pixelmon-battle (tools/restructure/migrated.json) must still match its vendor original:
// - the vendor copy is frozen once moved: a change there would silently stop reaching the game (src/ wins), so it must be ported;
// - the moved copy behaves the same: same bytes, or the same canonical form (docs/restructure-plan.md, checks 4.1 and 4.4).
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { canonicalize } = require('../equivalence/canonicalize');

const ROOT = path.join(__dirname, '..', '..');
const MANIFEST = path.join(ROOT, 'tools', 'restructure', 'migrated.json');
const sha256 = (file) =>
  createHash('sha256')
    .update(fs.readFileSync(path.join(ROOT, file)))
    .digest('hex');
const readText = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8');

const { files } = JSON.parse(fs.readFileSync(MANIFEST, 'utf8'));

test('moved files still match their vendor originals', async (t) => {
  for (const entry of files) {
    await t.test(entry.to, () => {
      assert.strictEqual(
        sha256(entry.from),
        entry.vendorSha256,
        `${entry.from} changed after it moved to ${entry.to}: port the change to ${entry.to}, then update vendorSha256`,
      );
      if (entry.check === 'bytes') assert.strictEqual(sha256(entry.to), entry.vendorSha256, `${entry.to} is no longer byte-identical`);
      else if (entry.check === 'ast')
        assert.ok(
          canonicalize(readText(entry.from)) === canonicalize(readText(entry.to)),
          `${entry.to} no longer has the canonical form of ${entry.from}`,
        );
      else assert.fail(`${entry.to}: unknown check "${entry.check}"`);
    });
  }
});
