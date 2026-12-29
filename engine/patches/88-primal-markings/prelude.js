// As in the anime, the markings on Primal Groudon and Primal Kyogre light up while they use a move, as if lava ran in Groudon's and golden
// light shone out of Kyogre's: they brighten, pulse, brightest with the move that is their own, and die away after it. Drawn over the
// sprite in its own pixels, as Lugia's plates are (patch 81-lugia-fins), with light in the shape of the markings round them; and again over
// the dark a big move casts on the arena, so that they shine in it.
// Lives in the engine module's scope (engine/build.js).

const PB_PRIMAL = {
  dexes: new Set(['0382-0001', '0383-0001', '0382p', '0383p']), // (the last two: the engine's own, which the first two's species turn into)
  signature: new Set(['Origin Pulse', 'Precipice Blades']),
  /** Up in so many ticks, down in so many. */
  up: 10,
  down: 24,
  /** How far their light reaches round them, px of the sheet. */
  reach: 4,
  /** The markings' colours on the sheets, normal and shiny, and how they light up: dim, brightest, and the light round them. */
  lit: {
    '254,249,187': [[255, 226, 92], [255, 253, 214], [255, 132, 20]], // Groudon's
    '255,127,39': [[255, 164, 48], [255, 232, 150], [255, 110, 16]], // the fire in its open jaws (patch 90's poses)
    '255,243,173': [[255, 228, 110], [255, 254, 226], [255, 190, 60]], // Kyogre's
    '245,194,107': [[255, 196, 64], [255, 240, 160], [255, 170, 40]],
    '119,182,225': [[120, 214, 255], [200, 248, 255], [60, 170, 255]], // their edges
    '76,140,167': [[64, 170, 235], [130, 222, 255], [40, 140, 255]],
    '247,223,95': [[255, 226, 80], [255, 248, 190], [255, 180, 40]], // the shiny one's
    '191,167,79': [[240, 186, 50], [255, 228, 120], [255, 160, 30]],
  },
};

/** One frame's light round its markings: put(x, y, [r, g, b, a]), from haloAt(x, y), the colour of the light a marking there gives, if any. */
function pbPrimalHalo(haloAt, w, h, put) {
  const { reach } = PB_PRIMAL;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let near = reach + 1,
        colour = null;
      for (let dy = -reach; dy <= reach; dy++)
        for (let dx = -reach; dx <= reach; dx++) {
          const away = Math.hypot(dx, dy),
            halo = away < near && x + dx >= 0 && y + dy >= 0 && x + dx < w && y + dy < h && haloAt(x + dx, y + dy);
          if (halo) (near = away), (colour = halo);
        }
      if (colour) put(x, y, [...colour, 255 * (1 - near / (reach + 1)) ** 2]);
    }
}

const pbPrimalMade = new WeakMap();

/** A sheet's markings lit, all else clear: [dim, brightest, the light round them]. Made once. */
function pbPrimalSheets({ sheet, w, h }) {
  if (pbPrimalMade.has(sheet)) return pbPrimalMade.get(sheet);
  const { width, height } = sheet,
    canvas = () => Object.assign(document.createElement('canvas'), { width, height }).getContext('2d'),
    source = canvas();
  source.drawImage(sheet, 0, 0);
  const px = source.getImageData(0, 0, width, height).data,
    outs = [0, 1, 2].map(() => source.createImageData(width, height)),
    litAt = (i) => px[i + 3] > 200 && PB_PRIMAL.lit[`${px[i]},${px[i + 1]},${px[i + 2]}`];
  for (let i = 0; i < px.length; i += 4) {
    const lit = litAt(i);
    if (lit) for (const k of [0, 1]) outs[k].data.set([...lit[k], 255], i);
  }
  for (let top = 0; top + h <= height; top += h)
    for (let left = 0; left + w <= width; left += w) {
      const indexOf = (x, y) => ((top + y) * width + left + x) * 4;
      pbPrimalHalo((x, y) => litAt(indexOf(x, y))?.[2], w, h, (x, y, colour) => outs[2].data.set(colour, indexOf(x, y)));
    }
  const made = outs.map((out) => {
    const to = canvas();
    to.putImageData(out, 0, 0);
    return to.canvas;
  });
  pbPrimalMade.set(sheet, made);
  return made;
}

/** Draws one of `now`'s sheets' makings (pbPrimalSheets) where its frame is, with the engine's frame drawer. */
const pbPrimalLay = (ctx, now, drawSprite, sheet, alpha) =>
  drawSprite(ctx, { ...now, a: Object.assign(Object.create(now.a), { sheet }) }, null, 0, alpha);

/** Called right after a fighter's sprite is drawn, as pbDrawFins (patch 81-lugia-fins), with the same. */
function pbDrawPrimalMarkings(ctx, f, now, drawSprite) {
  if (!PB_PRIMAL.dexes.has(f.spec?.dex) || !now.a?.sheet) return;
  const { tick, frame } = f.b,
    ticks = tick - (f.pbPrimalAt ?? tick),
    goal = f.fainted || f.hidden || !f.action || !f.actionIsMove ? 0 : PB_PRIMAL.signature.has(f.lastMove?.name) ? 1 : 0.8,
    was = f.pbPrimal || 0,
    k = goal > was ? Math.min(goal, was + ticks / PB_PRIMAL.up) : Math.max(goal, was - ticks / PB_PRIMAL.down);
  f.pbPrimal = k;
  f.pbPrimalAt = tick;
  if (k <= 0.01) return;
  const pulse = 0.5 + 0.5 * Math.sin(frame * 0.3),
    [dim, bright, halo] = pbPrimalSheets(now.a),
    draw = (sheet, alpha) => pbPrimalLay(ctx, now, drawSprite, sheet, alpha);
  // (their light first tints the body, else gold on Kyogre's blue turns pink, then a little of it is added on top)
  const light = k * (0.6 + 0.4 * pulse);
  draw(halo, 0.9 * light);
  draw(dim, Math.min(1, k / 0.5));
  draw(bright, k * (0.35 + 0.65 * pulse));
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  draw(halo, 0.2 * light);
  ctx.restore();
  f.pbPrimalShown = { frame, now, light };
}

/** Called right after the battle `b` has darkened the arena (b.dim, 0 to 1): the markings drawn this frame shine through it. */
function pbPrimalInDark(ctx, b, drawSprite) {
  for (const f of b.fighters) {
    if (f.pbPrimalShown?.frame !== b.frame) continue;
    // Not over one that stands before it: they fade as it comes near.
    const clear = b.fighters.reduce((least, o) => {
      const apart = Math.abs(o.x - f.x) - 0.6 * (o.bodyH + f.bodyH);
      return o === f || o.hidden || o.y < f.y ? least : Math.min(least, Math.max(0, apart / 30));
    }, 1);
    if (!clear) continue;
    const { now, light } = f.pbPrimalShown,
      [dim, , halo] = pbPrimalSheets(now.a),
      shine = clear * light * Math.min(1, 1.6 * b.dim);
    pbPrimalLay(ctx, now, drawSprite, halo, 0.5 * shine);
    pbPrimalLay(ctx, now, drawSprite, dim, shine);
  }
}
