// The 2D battles' bigger arenas (engine/patches/02-mon-size) and the camera that follows the Pokémon on them (26-smart-camera):
// how close it goes in, what it takes in, and that the shot stays over the arena.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '../..');
const read = (file) => fs.readFileSync(path.join(root, 'engine/patches', file), 'utf8');
const { pbArenaLayout, pbCameraSettings, pbCameraExtras, pbCameraKeepIn, PB_CAMERA_CLOSEST, PB_CAMERA_NEAREST } = new Function(
  ['02-mon-size/heights.js', '02-mon-size/prelude.js', '26-smart-camera/prelude.js'].map(read).join('\n') +
    '; return { pbArenaLayout, pbCameraSettings, pbCameraExtras, pbCameraKeepIn, PB_CAMERA_CLOSEST, PB_CAMERA_NEAREST };',
)();

const LAYOUT = { worldW: 480, worldH: 240 };
const widthWith = (dex, growth) => pbArenaLayout(LAYOUT, [dex], growth).worldW;

test('an arena has three sizes, and the tallest Pokémon of the battle picks one', () => {
  const pikachu = '0025', snorlax = '0143', gyarados = '0130', steelix = '0208', gmaxGengar = '0094g';
  assert.deepEqual([pikachu, snorlax, gyarados, steelix, gmaxGengar].map((dex) => widthWith(dex)), [480, 480, 720, 960, 960], 'its own size, for the smallest');
  assert.deepEqual([pikachu, snorlax, gyarados, steelix, gmaxGengar].map((dex) => widthWith(dex, 0.5)), [720, 720, 960, 1200, 1200], 'a 2D battle');
  assert.deepEqual([pikachu, gyarados, steelix].map((dex) => widthWith(dex, 2)), [1440, 1680, 1920], 'the water arena');
  assert.equal(pbArenaLayout(LAYOUT, [pikachu, undefined, steelix, gyarados], 0.5).worldW, 1200, 'the tallest of all, one with no dex code left out');
  // the Lumiose Conference is 800 px wide at its own size, as roomy as the others' small one
  const conference = (dex) => pbArenaLayout({ worldW: 800, worldH: 400 }, [dex], 0.5, 'lumiconf').worldW;
  assert.deepEqual([pikachu, gyarados, steelix].map(conference), [800, 1067, 1333]);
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
});

test('the shot stays over the arena, or over its middle when it shows more than all of it', () => {
  const arena = { W: 720, H: 360 }, view = { w: 1920, h: 1080, cx: 960, cy: 540 };
  const [x, y] = pbCameraKeepIn(arena, view, 4, 10, 350);
  assert.ok(x - view.cx / 4 >= -40 && x - view.cx / 4 < 0, 'the left edge');
  assert.ok(y + (view.h - view.cy) / 4 <= arena.H + 24, 'the bottom edge');
  assert.equal(pbCameraKeepIn(arena, view, 1, 10, 350)[0], arena.W / 2);
});
