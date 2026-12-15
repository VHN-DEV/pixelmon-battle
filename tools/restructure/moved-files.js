// The files moved out of vendor/pixelmon-battle (migrated.json) and the digest that pins each vendor copy, shared by the dev server's
// warning and tests/restructure/migrated.test.js. Line ends are normalised first, so Windows (CRLF checkouts) and Linux agree.
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');

const ROOT = path.join(__dirname, '..', '..');

/** SHA-256 of a file (path relative to the repository), CRLF read as LF. */
function fileSha256(relativePath) {
  const text = fs.readFileSync(path.join(ROOT, relativePath)).toString('latin1').replace(/\r\n/g, '\n');
  return createHash('sha256').update(text, 'latin1').digest('hex');
}

/** @returns {Array<{ from: string, to: string, check: string, vendorSha256: string }>} */
function movedFiles() {
  return JSON.parse(fs.readFileSync(path.join(__dirname, 'migrated.json'), 'utf8')).files;
}

/** The moved files whose vendor copy was edited after the move: such an edit never reaches the game. */
function editedVendorCopies() {
  return movedFiles().filter((entry) => fileSha256(entry.from) !== entry.vendorSha256);
}

module.exports = { fileSha256, movedFiles, editedVendorCopies };
