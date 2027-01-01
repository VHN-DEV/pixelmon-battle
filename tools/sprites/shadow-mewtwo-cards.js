// The gold of Shadow Mewtwo and its two Mega Evolutions on their card pictures (skin-cards.js): the end of the tail, and with Mega X the tips
// of the horns. Their Pokémon's picture has the colours of the whole tail there, so it is found by its place.

/** The purples of the tail's picture, and the whites of the horns', as gold. */
const GOLD = {
  '57,32,82': [122, 62, 34],
  '57,33,82': [122, 62, 34],
  '106,49,156': [203, 115, 52],
  '107,49,156': [203, 115, 52],
  '148,65,189': [253, 162, 66],
  '148,66,189': [253, 162, 66],
  '180,74,238': [255, 216, 96],
  '181,74,239': [255, 216, 96],
  '131,123,156': [203, 115, 52],
  '180,172,197': [253, 162, 66],
  '222,213,230': [255, 196, 84],
  '238,230,238': [255, 216, 96],
};
const PURPLES = Object.keys(GOLD).slice(0, 8);
const WHITES = Object.keys(GOLD).slice(8);
const BRIGHTEST = ['180,74,238', '181,74,239'];

/** The first pixel, from the top, of some colours in some columns. */
function topmost({ rgb, w }, colours, from, to) {
  return rgb.findIndex((colour, i) => i % w >= from && i % w < to && colours.includes(colour));
}

const beside = (i, w) => [i - 1, i + 1, i - w, i + w];

/** The pixels of some colours that lie within so many steps of one, without leaving them, and nearer to it than to any of the others. */
function around({ rgb, w }, start, colours, steps = Infinity, others = []) {
  const reached = new Map([...others.map((i) => [i, { step: 0 }]), [start, { step: 0, isOurs: true }]]);
  for (const [i, { step, isOurs }] of reached)
    for (const next of step < steps ? beside(i, w) : [])
      if (!reached.has(next) && colours.includes(rgb[next])) reached.set(next, { step: step + 1, isOurs });
  return [...reached.keys()].filter((i) => reached.get(i).isOurs);
}

/** Where the gold lies on a frame, by skin. */
const PLACES = {
  // the tail is thin but for its end, the thick part farthest to the right
  mewtwoshadow({ rgb, w }) {
    const square = (i) => [i, ...beside(i, w), ...beside(i - w, w).slice(0, 2), ...beside(i + w, w).slice(0, 2)];
    const thick = rgb.map((_, i) => (square(i).every((j) => PURPLES.includes(rgb[j])) ? 'thick' : ''));
    const parts = [];
    for (let i = 0; i < thick.length; i++) if (thick[i] && !parts.flat().includes(i)) parts.push(around({ rgb: thick, w }, i, ['thick']));
    const right = (part) => Math.max(...part.map((i) => i % w));
    const end = parts.filter((part) => part.length > 4).reduce((one, other) => (right(other) > right(one) ? other : one));
    return [...new Set(end.flatMap(square))];
  },
  // the tail ends in a knob, its highest point, right of the head; the horns are the highest points left and right on the head
  mewtwomegaxshadow: (frame) => [
    ...around(frame, topmost(frame, PURPLES, 36, frame.w), PURPLES, 9),
    ...around(frame, topmost(frame, WHITES, 0, 26), WHITES, 6),
    ...around(frame, topmost(frame, WHITES, 26, 36), WHITES, 6),
  ],
  // the tail's end shines; the feet and fingers it passes have its colours, and touch the white of the limbs
  mewtwomegayshadow(frame) {
    const { rgb, w } = frame;
    const limbs = rgb.flatMap((colour, i) => (PURPLES.includes(colour) && beside(i, w).some((j) => WHITES.includes(rgb[j])) ? [i] : []));
    return around(frame, topmost(frame, BRIGHTEST, 0, w), PURPLES, 20, limbs);
  },
};

/** The frames of a skin's picture with their gold; those of any other skin as they are. */
function gild(key, frames, made, w) {
  const place = PLACES[key];
  if (!place) return made;
  return made.map(({ data, ms }, f) => {
    const from = frames[f].data;
    const rgb = Array.from({ length: from.length / 4 }, (_, i) => (from[i * 4 + 3] ? from.subarray(i * 4, i * 4 + 3).join() : ''));
    for (const i of place({ rgb, w })) data.set(GOLD[rgb[i]], i * 4);
    return { data, ms };
  });
}

module.exports = { IS_GILDED: new Set(Object.keys(PLACES)), gild };
