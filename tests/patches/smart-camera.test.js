// The 2D battles' bigger arenas (engine/patches/02-mon-size) and the camera that follows the Pokémon on them (26-smart-camera):
// how close it goes in, what it takes in, and that the shot stays over the arena.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '../..');
const read = (file) => fs.readFileSync(path.join(root, 'engine/patches', file), 'utf8');
const { pbArenaLayout, pbCameraSettings, pbCameraExtras, pbCameraKeepIn, PB_CAMERA_CLOSEST } = new Function(
  ['02-mon-size/heights.js', '02-mon-size/prelude.js', '26-smart-camera/prelude.js'].map(read).join('\n') +
    '; return { pbArenaLayout, pbCameraSettings, pbCameraExtras, pbCameraKeepIn, PB_CAMERA_CLOSEST };',
)();

const LAYOUT = { worldW: 480, worldH: 240 };
const widthWith = (dex, growth) => pbArenaLayout(LAYOUT, [dex], growth).worldW;

test('a battle that asks for room gets a bigger arena, at most twice as wide, or twice as much as it asks for', () => {
  const pikachu = '0025', steelix = '0208';
  assert.equal(widthWith(pikachu), 480, 'its own size unless asked');
  assert.equal(widthWith(pikachu, 0.5), 720);
  assert.equal(widthWith(steelix, 0.5), 960, 'a giant: never over twice');
  assert.equal(widthWith(pikachu, 2), 1440, 'the water arena');
  assert.equal(widthWith(steelix, 2), 1920, 'a giant there');
  assert.equal(pbArenaLayout(LAYOUT, [steelix], 0, 'lumiconf').worldW, 480, 'the Lumiose Conference: its stadium has one size');
});

test('it goes in close on small Pokémon and stays back for a giant', () => {
  const WIDE = { W: 1920, H: 1080, landscape: true };
  const closest = (...heights) => pbCameraSettings(WIDE, { fighters: heights.map((bodyH) => ({ bodyH })) }).zMax;
  assert.equal(closest(10, 20), PB_CAMERA_CLOSEST.wide);
  assert.ok(closest(10, 195) < 2, 'Steelix beside Pikachu');
  assert.equal(pbCameraSettings(WIDE, { fighters: [{ bodyH: 195, hidden: true }, { bodyH: 10 }] }).zMax, PB_CAMERA_CLOSEST.wide, 'a giant in its ball');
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
