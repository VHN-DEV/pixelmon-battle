// The card pictures of skins nobody has drawn for a card, made by tools/sprites/skin-cards.js, alcremie-cards.js and tandemaus-cards.js: every
// skin has one; and the way of recolouring, tried on shinies too, whose real pictures are there to compare with.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { readGif } = require('../../tools/sprites/gif.js');
const {
  OWN_SHAPE,
  CARDS,
  toLab,
  normalSheet,
  shinySheet,
  sheetsOf,
  learnColours,
  recolourFrames,
  readPokemon,
} = require('../../tools/sprites/skin-cards.js');

const shinies = JSON.parse(fs.readFileSync(path.join(__dirname, '../../public/shiny.json'), 'utf8')).dex;
const card = (file) => readGif(path.join(CARDS, `${file}.gif`));

test('every skin has a picture for its card, and its shiny one', () => {
  const has = (file) => ['gif', 'png'].some((type) => fs.existsSync(path.join(CARDS, `${file}.${type}`)));
  const without = [...readPokemon().values()].filter(({ key, dex, skinOf }) => {
    const hasShiny = (shinies[dex]?.how ?? 'none') !== 'none';
    return skinOf && !OWN_SHAPE.has(key) && !(has(dex) && (!hasShiny || has(`shiny/${dex}`)));
  });
  assert.deepStrictEqual(
    without.map(({ key }) => key),
    [],
  );
});

test('the skins without a picture are those the game does not offer', () => {
  const main = fs.readFileSync(path.join(__dirname, '../../src/offline/js/main.js'), 'utf8');
  const [, hidden] = main.match(/HIDDEN_SKINS = new Set\(\[(.+?)\]\)/);
  assert.deepStrictEqual(hidden.match(/\w+/g), [...OWN_SHAPE]);
});

test("Mewtwo's cloak is on every frame, and leaves its face free", () => {
  const [cloaked, drawn] = [card('0150-0007'), card('0150')];
  const isBrown = (data, i) => data[i * 4 + 3] && data[i * 4] > data[i * 4 + 2] * 1.5 && data[i * 4 + 1] > data[i * 4 + 2];
  for (const [f, { data }] of cloaked.frames.entries()) {
    const places = Array.from({ length: data.length / 4 }, (_, i) => i);
    const browns = places.filter((i) => isBrown(data, i));
    assert.ok(browns.length > 600, `frame ${f}: ${browns.length} pixels of cloak`);
    const isFace = (i) => i % drawn.width < 34 && i < 18 * drawn.width;
    assert.ok(
      places.filter(isFace).every((i) => data[i * 4 + 1] === drawn.frames[f].data[i * 4 + 1]),
      `frame ${f}: the face`,
    );
  }
});

test("a skin's picture moves as its Pokémon's does, in its own colours", () => {
  const pokemon = readPokemon();
  for (const key of ['dialgaprimal', 'mewtwoshadow', 'umbreonaltcolor', 'alcremierubycreamstarsweet']) {
    const { dex, skinOf } = pokemon.get(key);
    const [made, drawn] = [card(dex), card(pokemon.get(skinOf).dex)];
    assert.deepStrictEqual([made.width, made.height, made.frames.length], [drawn.width, drawn.height, drawn.frames.length], key);
    assert.notDeepStrictEqual(made.frames[0].data, drawn.frames[0].data, key);
  }
});

/** Pictures of one row of pixels. */
const row = (...colours) => ({ width: colours.length, height: 1, data: Uint8Array.from(colours.flatMap((rgb) => [...rgb, 255])) });
const [GREEN, TEAL, LEAF] = [
  [159, 207, 111],
  [93, 152, 144],
  [124, 196, 77],
];
const recoloured = (picture, ...sheets) => {
  const [{ data }] = recolourFrames([{ data: row(...picture).data, ms: 100 }], learnColours(sheets));
  return picture.map((_, i) => toLab(data.subarray(i * 4, i * 4 + 3)));
};
const gap = (one, other) => Math.hypot(...one.map((v, i) => v - other[i]));

test('a picture that had the colour of the skin all along keeps it', () => {
  const [made] = recoloured([TEAL], [row(GREEN), row(TEAL)]);
  assert.ok(gap(made, toLab(TEAL)) < 0.01);
  const [changed] = recoloured([GREEN], [row(GREEN), row(TEAL)]);
  assert.ok(gap(changed, toLab(TEAL)) < 0.01);
});

test('where one colour of the sheets becomes two, each part of the picture takes the one it is nearer to', () => {
  const sheets = [row(GREEN, GREEN, GREEN, GREEN), row(TEAL, TEAL, LEAF, LEAF)];
  const [body, leaf] = recoloured([TEAL, LEAF], sheets);
  assert.ok(gap(body, toLab(TEAL)) < 0.02 && gap(leaf, toLab(LEAF)) < 0.02);
});

/** How far apart two frames are in colour, on average. */
function apart(one, other) {
  let sum = 0,
    drawn = 0;
  for (let o = 0; o < one.length; o += 4) {
    if (!one[o + 3] || !other[o + 3]) continue;
    sum += gap(...[one, other].map((data) => toLab(data.subarray(o, o + 3))));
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
    const [made] = recolourFrames(normal, learnColours(sheetsOf(dex, dex, normalSheet, shinySheet)));
    before += apart(normal[0].data, real);
    after += apart(made.data, real);
  }
  assert.ok(after < before * 0.65, `${(after / 10).toFixed(3)} from them, ${(before / 10).toFixed(3)} before`);
});

test('sheets that are not the same drawing are refused', () => {
  assert.throws(() => learnColours(sheetsOf('0006', '0009')), /not the same drawing/);
});
