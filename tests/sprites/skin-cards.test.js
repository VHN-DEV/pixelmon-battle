// The card pictures made by tools/sprites/skin-cards.js: every skin of its list has one, with the frames of its Pokémon's; and the way of
// recolouring, tried on shinies, whose real pictures are there to compare with.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { readGif } = require('../../tools/sprites/gif.js');
const { SKINS, CARDS, toLab, shinySheet, sheetsOf, learnColours, recolourFrames } = require('../../tools/sprites/skin-cards.js');

const species = JSON.parse(fs.readFileSync(path.join(__dirname, '../../public/adventure/species.json'), 'utf8'));
const roster = JSON.parse(fs.readFileSync(path.join(__dirname, '../../public/roster.json'), 'utf8'));
const card = (file) => readGif(path.join(CARDS, `${file}.gif`));

test("every skin of the list has its picture, as long as its Pokémon's", () => {
  for (const key of SKINS) {
    const { dex, skinOf } = species[key];
    const base = (roster.find((p) => p.key === skinOf) || species[skinOf]).dex;
    const [made, drawn] = [card(dex), card(base)];
    assert.deepStrictEqual([made.width, made.height, made.frames.length], [drawn.width, drawn.height, drawn.frames.length], key);
    assert.notDeepStrictEqual(made.frames[0].data, drawn.frames[0].data, `${key}: in its own colours`);
  }
});

/** How far apart two frames are in colour, on average. */
function apart(one, other) {
  let sum = 0,
    drawn = 0;
  for (let o = 0; o < one.length; o += 4) {
    if (!one[o + 3] || !other[o + 3]) continue;
    const [a, b] = [one, other].map((data) => toLab(data.subarray(o, o + 3)));
    sum += Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    drawn++;
  }
  return sum / drawn;
}

// (on average: some shinies are not the same colours on the sheets as on the cards, whose artists differ)
test('Pokémon recoloured from their shiny sheets come close to their real shiny pictures', () => {
  let before = 0,
    after = 0;
  for (const dex of ['0006', '0009', '0059', '0130', '0143', '0149', '0376', '0384', '0448', '0483']) {
    const normal = card(dex).frames.slice(0, 1),
      real = card(`shiny/${dex}`).frames[0].data;
    const [made] = recolourFrames(normal, learnColours(sheetsOf(dex, dex, shinySheet)));
    before += apart(normal[0].data, real);
    after += apart(made.data, real);
  }
  assert.ok(after < before * 0.7, `${(after / 10).toFixed(3)} from them, ${(before / 10).toFixed(3)} before`);
});

test('sheets that are not the same drawing are refused', () => {
  assert.throws(() => learnColours(sheetsOf('0006', '0009', shinySheet)), /not the same drawing/);
});
