// Every file moved out of vendor/pixelmon-battle (tools/restructure/migrated.json) must still match its vendor original:
// - the vendor copy is frozen once moved: a change there would silently stop reaching the game, so it must be ported;
// - the moved copy behaves the same: same bytes (check "bytes"), or the same canonical form (check "ast"). Check "superseded": the
//   vendor file is replaced by something built (the engine: engine/build.js), proven the same program once when it moved
//   (tools/restructure/verify-engine-patches.js) and kept so by the golden runs; only the freeze is checked here. Check "changed":
//   the moved copy was edited on purpose after the move (a feature or a fix), so only the freeze is checked.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { canonicalize } = require('../equivalence/canonicalize');
const { fileSha256, movedFiles } = require('../../tools/restructure/moved-files');

const ROOT = path.join(__dirname, '..', '..');
const readText = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8');
const IF_INTENDED = 'if that edit is intended, set its check to "changed" in tools/restructure/migrated.json';

test('moved files still match their vendor originals', async (t) => {
  for (const entry of movedFiles()) {
    await t.test(entry.to, () => {
      assert.strictEqual(
        fileSha256(entry.from),
        entry.vendorSha256,
        `${entry.from} changed after it moved to ${entry.to}: port the change to ${entry.to}, then restore ${entry.from}`,
      );
      if (entry.check === 'bytes')
        assert.strictEqual(fileSha256(entry.to), entry.vendorSha256, `${entry.to} is no longer byte-identical: ${IF_INTENDED}`);
      else if (entry.check === 'ast') {
        assert.ok(
          canonicalize(readText(entry.from)) === canonicalize(readText(entry.to)),
          `${entry.to} no longer has the canonical form of ${entry.from}: ${IF_INTENDED}`,
        );
      } else assert.ok(['superseded', 'changed'].includes(entry.check), `${entry.to}: unknown check "${entry.check}"`);
    });
  }
});
