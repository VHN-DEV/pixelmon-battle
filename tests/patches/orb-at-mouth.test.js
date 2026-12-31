// Where a ball or a beam starts on one that holds its head up and looks at us (engine patch 07-legend-moves, pbLmOrbAtMouth): at its head,
// not at its belly or feet, which are the drawing's edge on the way it faces. Mega Gyarados and Mega Swampert stand like that.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const source = fs.readFileSync(path.join(__dirname, '../../engine/patches/07-legend-moves/signature-moves.js'), 'utf8');
const EDGE = { x: 100, y: 140 }; // the drawing's edge, looked for from the head the way it faces: its feet
const pbLmOrbAtMouth = new Function(`${source}\npbLmHeadTip = () => (${JSON.stringify(EDGE)});\nreturn pbLmOrbAtMouth;`)();

/** One whose head is at (100, `headY`), its body's centre at (100, 100), facing us (dir 0) or to the right (dir 2). */
const fighter = (dir, headY) => ({
  dir,
  pt: (name) => ({ x: 100, y: name === 'head' ? headY : 100 }),
  anim_: () => ({ offs: [[{ head: { x: 0, y: headY }, center: { x: 0, y: 100 } }]] }),
});

test('a beam leaves the mouth of one that stands and looks at us', () => {
  const down = Math.PI / 2;
  assert.strictEqual(Math.round(pbLmOrbAtMouth(fighter(0, 60), down, 4, false).y), 66, 'at the head, its radius + 2 in front of it');
  assert.strictEqual(
    Math.round(pbLmOrbAtMouth(fighter(0, 120), down, 4, false).y),
    146,
    'one that hangs its head: at the tip of its snout',
  );
  assert.strictEqual(Math.round(pbLmOrbAtMouth(fighter(2, 60), 0, 4, false).y), 140, 'one that looks aside: at the tip as before');
});
