// Engine patch 131-quick-arenas: three arenas that took four to seven times as long to draw as the others, which a phone could not keep up
// with: the Distortion World (its falls, rising from the islands), the Temple of Sinnoh (its rift) and Sootopolis City (the lake's waves).
//
// They look as they did. What is out of the picture is left out, the falls and the waves set how strong a colour is as a number (the
// engine wrote a new colour for each dot of theirs, which the canvas then has to read), and the rift is painted a few of its rows at a time.

/** The rift is painted again in so many pictures, every so many-th row of it in each. */
const PB_RIFT_TURNS = 4;

/** Whether a fall is in the picture, `view` across and down from its middle (hw, hh); it rises `high` px from (x, y), its drops a little more. */
const pbIsFallSeen = (x, y, wide, high, view) => Math.abs(x) < view.hw + wide * 2 + 8 && y > -view.hh - 10 && y - high * 1.3 < view.hh;

/** The water of a fall that rises `high` px from (x, y), in the engine's colours: rows of water, lighter ones running up it, and darker sides. */
function pbDrawFall(ctx, x, y, wide, high, time, phase) {
  const rgb = ([r, g, b]) => `rgb(${r},${g},${b})`,
    light = rgb(Pt.waterL),
    water = rgb(Pt.water),
    rows = [],
    { globalAlpha } = ctx;
  for (let i = 0; i < high; i++) {
    const share = i / high,
      width = Math.round(wide * (1 + share * 0.5)),
      left = x - (width >> 1) + Math.round(Math.sin(i * 0.08 + time * 2 + phase) * share * 2),
      strength = Math.pow(1 - share, 1.4) * globalAlpha,
      isLight = (i + time * 40 + phase * 30) % 9 < 3;
    ctx.fillStyle = isLight ? light : water;
    ctx.globalAlpha = strength * (isLight ? 0.85 : 0.7);
    ctx.fillRect(left, y - i, width, 1);
    rows.push([left, width, strength]);
  }
  ctx.fillStyle = rgb(Pt.waterD);
  rows.forEach(([left, width, strength], i) => {
    ctx.globalAlpha = strength * 0.8;
    ctx.fillRect(left - 1, y - i, 1, 1);
    ctx.fillRect(left + width, y - i, 1, 1);
  });
  ctx.globalAlpha = globalAlpha;
}

/**
 * A wave on the lake of Sootopolis City, `long` px along the lake's waves through (x, y): its shadow, its back and, on a strong one, a crest.
 * @param {number} strength  0 to 1, how far it has risen
 * @param {number} calm      how much of its colour it has: less on the calm lake
 */
function pbDrawWave(ctx, x, y, long, { strength, calm, hasCrest, isSplashing }) {
  const dots = [];
  for (let along = -long / 2; along <= long / 2; along += 2)
    dots.push([along, Ii(x + along * aP1.x), Ii(y + along * aP1.y - Math.sin((along / long + 0.5) * Math.PI) * 2)]);
  const { globalAlpha } = ctx;
  ctx.fillStyle = 'rgb(6,22,58)';
  ctx.globalAlpha = 0.42 * strength * calm * globalAlpha;
  for (const [, left, top] of dots) ctx.fillRect(left, top + 2, 2, 2);
  ctx.fillStyle = 'rgb(176,214,242)';
  ctx.globalAlpha = 0.7 * strength * calm * globalAlpha;
  for (const [, left, top] of dots) ctx.fillRect(left, top, 2, 2);
  if (hasCrest) {
    ctx.fillStyle = 'rgb(250,252,255)';
    ctx.globalAlpha = 0.9 * strength * globalAlpha;
    for (const [along, left, top] of dots) {
      if (Math.abs(along) >= long * 0.28) continue;
      ctx.fillRect(left, top - 2, 2, 2);
      if (isSplashing && Math.abs(along) < 3) ctx.fillRect(left - 2, top - 4, 4, 2);
    }
  }
  ctx.globalAlpha = globalAlpha;
}
