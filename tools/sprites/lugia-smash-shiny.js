// The shiny colours of XxAlexsmashxX's sheet "Lugia - Sprite sheet - Credits desc", shared by lugia-smash.js (the Smash skin's
// sprites) and lugia-smash-fx.js (its move effects): the sheet draws its normal and its shiny Lugia side by side in the same pose.
const SHINY_ICONS = { normal: [2344, 2896], shiny: [2394, 2896], w: 44, h: 56 };
const BACKGROUND = '145,142,255';

/** Each normal colour ('r,g,b') of the sheet's normal Lugia to the colour ([r, g, b]) most often under it on its shiny Lugia. */
function learnShiny(sheet) {
  const colourAt = (x, y) => {
    const o = (y * sheet.width + x) * 4;
    return `${sheet.data[o]},${sheet.data[o + 1]},${sheet.data[o + 2]}`;
  };
  const counts = new Map();
  const { normal, shiny, w, h } = SHINY_ICONS;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const from = colourAt(normal[0] + x, normal[1] + y);
      if (from === BACKGROUND) continue;
      const to = colourAt(shiny[0] + x, shiny[1] + y), seen = counts.get(from) || new Map();
      seen.set(to, (seen.get(to) || 0) + 1);
      counts.set(from, seen);
    }
  return new Map([...counts].map(([from, seen]) => [from, [...seen].sort((a, b) => b[1] - a[1])[0][0].split(',').map(Number)]));
}

module.exports = { learnShiny };
