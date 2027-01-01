// The 2D battles' bigger arenas (engine/patches/02-mon-size) and the camera that follows the Pokémon on them (26-smart-camera):
// how close it goes in, what it takes in, and that the shot stays over the arena.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { launchChrome } = require('../browser/chrome');
const { startTestServer } = require('../browser/test-server');
const { setUpDuels } = require('../browser/duels');

const root = path.join(__dirname, '../..');
const read = (file) => fs.readFileSync(path.join(root, 'engine/patches', file), 'utf8');
const { pbArenaLayout, pbCameraSettings, pbCameraExtras, pbCameraKeepIn, pbPaintPast, PB_CAMERA_CLOSEST, PB_CAMERA_NEAREST } = new Function(
  ['02-mon-size/heights.js', '02-mon-size/prelude.js', '26-smart-camera/prelude.js'].map(read).join('\n') +
    '; return { pbArenaLayout, pbCameraSettings, pbCameraExtras, pbCameraKeepIn, pbPaintPast, PB_CAMERA_CLOSEST, PB_CAMERA_NEAREST };',
)();

const LAYOUT = { worldW: 480, worldH: 240 };
const widthWith = (dex, growth) => pbArenaLayout(LAYOUT, [dex], growth).worldW;

test('an arena has three sizes, and the tallest Pokémon of the battle picks one', () => {
  const pikachu = '0025', snorlax = '0143', gyarados = '0130', wailord = '0321', gmaxGengar = '0094g';
  assert.deepEqual([pikachu, snorlax, gyarados, wailord, gmaxGengar].map((dex) => widthWith(dex)), [480, 480, 720, 960, 960], 'its own size, for the smallest');
  assert.deepEqual([pikachu, snorlax, gyarados, wailord, gmaxGengar].map((dex) => widthWith(dex, 1.5)), [1200, 1200, 1440, 1680, 1680], 'a 2D battle');
  assert.deepEqual([pikachu, gyarados, wailord].map((dex) => widthWith(dex, 2)), [1440, 1680, 1920], 'the water arena');
  assert.equal(pbArenaLayout(LAYOUT, [pikachu, undefined, wailord, gyarados], 0.5).worldW, 1200, 'the tallest of all, one with no dex code left out');
  // the Lumiose Conference is 800 px wide at its own size, as roomy as the others' small one
  const conference = (dex) => pbArenaLayout({ worldW: 800, worldH: 400 }, [dex], 0.5, 'lumiconf').worldW;
  assert.deepEqual([pikachu, gyarados, wailord].map(conference), [800, 1067, 1333]);
});

test('it goes in close on small Pokémon and stays back for a big one, whose sprite would turn into blocks', () => {
  const WIDE = { W: 1920, H: 1080, landscape: true }, LARGE = { W: 1200, H: 600 };
  const PIKACHU = { bodyH: 8, scale: 0.4 }, CHARIZARD = { bodyH: 51, scale: 1.7 }, LUGIA = { bodyH: 163, scale: 3.3 };
  const settings = (...fighters) => pbCameraSettings(WIDE, { ...LARGE, fighters });
  assert.equal(settings(PIKACHU, PIKACHU).zMax, PB_CAMERA_CLOSEST.wide);
  const { zMax, nearest } = settings(PIKACHU, CHARIZARD);
  assert.ok(zMax < PB_CAMERA_CLOSEST.wide && zMax * CHARIZARD.scale <= PB_CAMERA_NEAREST.battle.block + 1e-9, 'one pixel of its sprite');
  assert.equal(nearest, zMax, "the engine's own close-ups (a KO) go no nearer");
  assert.ok(settings(PIKACHU, LUGIA).zMax < 2, 'a giant');
  assert.ok(1920 / settings(LUGIA, { bodyH: 400, scale: 9 }).zMax <= LARGE.W + 80 + 1e-9, 'however big, no more than the arena is shown');
  assert.equal(settings({ ...LUGIA, hidden: true }, PIKACHU).zMax, PB_CAMERA_CLOSEST.wide, 'a giant in its ball');
});

test('a trainer is in the shot only while acting', () => {
  const acting = { ctl: {}, tr: { x: 14, y: 120 } }, idle = { ctl: null, tr: { x: 700, y: 120 } };
  assert.deepEqual(pbCameraExtras({ teams: [acting, idle] }).map((box) => box.x0), [-2]);
  assert.deepEqual(pbCameraExtras({ teams: [acting, idle], over: true }), [], 'the battle is over');
  const called = { x: 50, y: 80, radius: 10, bodyH: 40 };
  assert.deepEqual(pbCameraExtras({ teams: [idle], pbBeside: new Set([called]) }), [{ x0: 40, x1: 60, y0: 40, y1: 94 }], "one at Hoopa's side");
});

test('the shot stays over the arena, or over its middle when it shows more than all of it', () => {
  const arena = { W: 720, H: 360 }, view = { w: 1920, h: 1080, cx: 960, cy: 540 };
  const [x, y] = pbCameraKeepIn(arena, view, 4, 10, 350);
  assert.ok(x - view.cx / 4 >= -40 && x - view.cx / 4 < 0, 'the left edge');
  assert.ok(y + (view.h - view.cy) / 4 <= arena.H + 24, 'the bottom edge');
  assert.equal(pbCameraKeepIn(arena, view, 1, 10, 350)[0], arena.W / 2);
});

test("the Pokémon are kept clear of the page's own buttons, as far as the arena is painted", () => {
  const SIDEWAYS = { W: 1920, H: 887, landscape: true }, UPRIGHT = { W: 1080, H: 2337 }, ARENA = { W: 720, H: 360 };
  const PIKACHU = { bodyH: 8, scale: 0.4 }, WAILORD = { bodyH: 137, scale: 1.05 };
  const safe = (layout, corner, zoom, fighter = PIKACHU) =>
    pbCameraSettings(layout, { ...ARENA, fighters: [fighter], cam: { zoom }, pbCovered: corner && { left: 127, right: 0, corner: { side: 'right', ...corner } } }).safe;
  const plain = safe(SIDEWAYS, null, 3), beside = safe(SIDEWAYS, { w: 537, h: 400 }, 3);
  assert.deepEqual([plain.x0, plain.x1], [40, 1880], 'a page without buttons over the arena');
  assert.deepEqual([beside.x0, beside.x1, beside.y1], [127, 1920 - 537, plain.y1], 'sideways: beside the team and the moves');
  const lefty = safe(SIDEWAYS, { side: 'left', w: 537, h: 400 }, 3);
  assert.deepEqual([lefty.x0, lefty.x1], [537, 1880], 'the moves on the left');
  const above = safe(UPRIGHT, { w: 653, h: 487 }, 3);
  assert.deepEqual([above.x1, above.y1], [1080 - 40, 2337 - 487], 'upright: above the moves');
  const giant = safe(SIDEWAYS, { w: 537, h: 400 }, 1, WAILORD);
  assert.ok(giant.x1 > beside.x1 && 1920 - giant.x1 + WAILORD.bodyH <= 360, 'from far off the shot would show black past what is painted');
});

test('where the shot takes in more than is painted, the ground goes on as its mirror image', () => {
  const ground = { width: 1000, height: 1000 }, view = { x: 0, y: 0, w: 400, h: 800, cx: 200, cy: 400 }; // (painted from -360 to 640)
  const painted = (z) => {
    const mirrors = [];
    pbPaintPast({ save() {}, restore() {}, drawImage() {}, transform: (...matrix) => mirrors.push(matrix) }, ground, 360, { x: 140, y: 140, z }, view);
    return mirrors;
  };
  assert.deepEqual(painted(1), [], 'a shot that stays over what is painted');
  const [below, above, ...more] = painted(0.5); // (from y = -660 to 940)
  const rowSeen = ([, , , sy, , ty], y) => (y - ty) / sy; // (the row of the ground that lies there)
  assert.deepEqual([rowSeen(below, 640), rowSeen(below, 700), rowSeen(above, -360), rowSeen(above, -400)], [638, 578, -358, -318]);
  assert.equal(more.length, 0, 'nothing at the sides, which are painted');
  assert.equal(painted(0.3).length, 4);
});

/** Runs in the page: the shot while the move is under way, after it is broken off, and after its user faints. */
function widenedInPage(form, id) {
  const { engine, duel, start } = window, steps = (b, n) => { for (let i = 0; i < n; i++) engine.stepRanked(b, []); };
  const halfway = () => {
    const set = duel(form, id, { chance: true }), { b, user, foe, moves } = set;
    start(b, user, foe, moves[0]);
    for (let i = 0; i < 400 && !b.camWide; i++) steps(b, 1);
    return { ...set, isWide: !!b.camWide };
  };
  const broken = halfway(), fainted = halfway();
  broken.b.abort(broken.user);
  steps(broken.b, 200);
  Object.assign(fainted.user, { hp: 0 });
  fainted.b.down(fainted.foe, fainted.user);
  steps(fainted.b, 200);
  return [broken.isWide, !!broken.b.camWide, !!fainted.b.camWide];
}

test('a shot widened for a move narrows when the move is broken off, or its user faints', { timeout: 120_000 }, async () => {
  const server = await startTestServer(), chrome = await launchChrome();
  try {
    const page = await chrome.newPage();
    await page.goto(`${server.url}/manifest.json`);
    await page.evaluate(`(${setUpDuels})(['salamence', 'raikou'], ['slowbro'])`);
    for (const [form, id] of [['salamence', 'salamence:Draco Meteor'], ['raikou', 'raikou:Thunder']])
      assert.deepEqual(await page.evaluate(`(${widenedInPage})('${form}', '${id}')`), [true, false, false], id);
  } finally {
    await chrome.close();
    server.stop();
  }
});
