// Pictures of every map of the map wheel (src/offline/js/map-data.js), drawn by the engine itself with nobody on the field: the
// arenas, and the battle fields laid on theirs. Run again when the engine gains an arena or a field's floor is painted anew.
// Run: node tools/maps/shoot-maps.js [key ...]     (no key: all of them)
// → public/assets/maps/<key>.webp, and thumbs.webp: all of them small on one sheet, in the order of their numbers
const fs = require('node:fs');
const path = require('node:path');
const { launchChrome } = require('../../tests/browser/chrome');
const { startTestServer } = require('../../tests/browser/test-server');

const OUTPUT_DIR = path.join(__dirname, '..', '..', 'public', 'assets', 'maps');
/** The pictures' size; what is shown round the field, in arena px; how long the battle runs first: the crowd and the water are under way. */
const SHOT = { width: 800, height: 450, quality: 0.82, above: 60, below: 20, beside: 20, ticks: 40 };
const THUMB = { size: 200, quality: 0.8 };

// The functions below run inside the page (sent as source text); pictures come back as data URLs.

async function listMapsInPage() {
  const { ARENAS } = await import('/shared/roster.js');
  const { allMaps } = await import('/offline/js/map-data.js');
  return allMaps(ARENAS).map(({ key, arena, field }) => ({ key, arena, field }));
}

async function drawMapInPage({ arena, field }, shot) {
  const engine = await import('/engine.bundle.js');
  const teams = ['red', 'blue'].map((trainer) => ({
    name: trainer,
    trainer,
    mons: ['pikachu'],
    moves: [engine.legalMoves('pikachu', [])],
    monBoons: [[]],
    gimmick: null,
    gimmicks: [],
    bot: true,
    level: 1,
  }));
  if (field) teams.arenaGrowth = (await import('/offline/js/field-data.js')).FIELDS[field].arenaGrowth; // (the water arena is a big one)
  await Promise.all([engine.loadRankedAssets(engine.battleKeys(teams)), engine.loadTrainers(['red', 'blue']), engine.loadArena(arena)]);
  const battle = engine.createBattle(await engine.loadRankedAssets([]), 7, teams, arena);
  const laid = field && (await import('/offline/js/field.js')).installField(battle, field);
  const canvas = document.createElement('canvas');
  const draw = engine.makeView(canvas, battle, { hud: false });
  for (let i = 0; i < shot.ticks; i++) engine.stepRanked(battle, []);
  // nobody in the picture
  battle.fighters.forEach((fighter) => (fighter.hidden = true));
  battle.teams.forEach((team) => (team.tr.x = team.tr.y = -9999));
  // the whole field and what stands round it, in the picture's shape
  const { W: width, H: height } = engine.LAYOUT;
  Object.assign(battle.cam, { x: battle.W / 2, y: (battle.H - shot.above + shot.below) / 2, ox: 0, oy: 0, vzf: 1, vdx: 0, vdy: 0 });
  battle.cam.z = Math.min(width / (battle.W + 2 * shot.beside), height / (battle.H + shot.above + shot.below));
  const picture = Object.assign(document.createElement('canvas'), { width: shot.width, height: shot.height });
  const context = picture.getContext('2d');
  context.imageSmoothingQuality = 'high';
  draw();
  context.drawImage(canvas, 0, 0, shot.width, shot.height);
  if (laid?.openAtOnce) {
    // (an arena of two fields: the first one in the left half, the second in the right)
    laid.openAtOnce();
    draw();
    context.drawImage(canvas, canvas.width / 2, 0, canvas.width / 2, canvas.height, shot.width / 2, 0, shot.width / 2, shot.height);
  }
  return picture.toDataURL('image/webp', shot.quality);
}

async function drawThumbsInPage(keys, thumb) {
  const { THUMBS } = await import('/offline/js/map-data.js');
  if (keys.length > THUMBS.columns * THUMBS.rows) throw new Error('more maps than the sheet holds: THUMBS.rows in map-data.js');
  const sheet = document.createElement('canvas');
  Object.assign(sheet, { width: THUMBS.columns * thumb.size, height: THUMBS.rows * thumb.size });
  const context = sheet.getContext('2d');
  context.imageSmoothingQuality = 'high';
  for (const [i, key] of keys.entries()) {
    const picture = new Image();
    picture.src = `/assets/maps/${key}.webp`;
    await picture.decode();
    const side = picture.height; // the middle of the picture, square
    const [x, y] = [(i % THUMBS.columns) * thumb.size, Math.floor(i / THUMBS.columns) * thumb.size];
    context.drawImage(picture, (picture.width - side) / 2, 0, side, side, x, y, thumb.size, thumb.size);
  }
  return sheet.toDataURL('image/webp', thumb.quality);
}

async function shootMaps(onlyKeys) {
  const server = await startTestServer();
  const chrome = await launchChrome();
  /** Runs fn(...args) in a fresh page of the server's. */
  const inPage = async (fn, ...args) => {
    const page = await chrome.newPage();
    try {
      await page.goto(`${server.url}/manifest.json`);
      return await page.evaluate(`(${fn})(${args.map((arg) => JSON.stringify(arg)).join(', ')})`);
    } finally {
      await page.close();
    }
  };
  const save = (name, dataUrl) => {
    const bytes = Buffer.from(dataUrl.split(',')[1], 'base64');
    fs.writeFileSync(path.join(OUTPUT_DIR, `${name}.webp`), bytes);
    console.log(`${name}.webp  ${Math.round(bytes.length / 1024)} KB`);
  };
  try {
    fs.mkdirSync(OUTPUT_DIR, { recursive: true });
    const maps = await inPage(listMapsInPage);
    const unknown = onlyKeys.filter((key) => !maps.some((map) => map.key === key));
    if (unknown.length) throw new Error(`no such map: ${unknown.join(', ')}`);
    for (const map of maps) if (!onlyKeys.length || onlyKeys.includes(map.key)) save(map.key, await inPage(drawMapInPage, map, SHOT));
    const keys = maps.map((map) => map.key);
    save('thumbs', await inPage(drawThumbsInPage, keys, THUMB));
  } finally {
    await chrome.close();
    server.stop();
  }
}

shootMaps(process.argv.slice(2)).catch((error) => {
  console.error(error);
  process.exit(1);
});
