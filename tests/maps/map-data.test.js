// The maps of the wheel before a battle (src/offline/js/map-data.js): an arena the engine gains needs its line in ARENA_INFO and its
// picture, or it is a bare colour on the wheel. Missing one: write the line, then run node tools/maps/shoot-maps.js.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { launchChrome } = require('../browser/chrome');
const { startTestServer } = require('../browser/test-server');

const ROOT = path.join(__dirname, '../..');

test('every map of the wheel has its own number and name, what is known of it, and its picture', async () => {
  const server = await startTestServer();
  const chrome = await launchChrome({ width: 800, height: 600 });
  try {
    const page = await chrome.newPage();
    await page.goto(`${server.url}/manifest.json`);
    const { maps, thumbs, extra } = await page.evaluate(`(async () => {
      const { allMaps, ARENA_INFO, THUMBS } = await import('/offline/js/map-data.js');
      const { ARENAS } = await import('/engine.bundle.js');
      const keys = ARENAS.map((arena) => arena.key);
      return { maps: allMaps(ARENAS), thumbs: THUMBS, extra: Object.keys(ARENA_INFO).filter((key) => !keys.includes(key)) };
    })()`);
    assert.ok(maps.length >= 60, `${maps.length} maps`);
    assert.deepStrictEqual(
      maps.map((map) => map.no),
      maps.map((map, i) => i + 1),
    );
    assert.strictEqual(new Set(maps.map((map) => map.name)).size, maps.length, 'two maps of the same name');
    assert.deepStrictEqual(
      maps.filter((map) => !map.region || !map.about).map((map) => map.key),
      [],
      'nothing known of these',
    );
    assert.deepStrictEqual(
      maps.filter((map) => !fs.existsSync(path.join(ROOT, 'public', map.picture))).map((map) => map.key),
      [],
      'no picture of these',
    );
    assert.ok(thumbs.columns * thumbs.rows >= maps.length, 'the sheet of small pictures is full');
    assert.deepStrictEqual(extra, [], 'the engine has no such arenas');
  } finally {
    await chrome.close();
    server.stop();
  }
});
