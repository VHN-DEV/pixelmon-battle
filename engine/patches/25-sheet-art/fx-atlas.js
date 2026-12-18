// Engine patch 25-sheet-art: effects cut from a sprite sheet. An atlas is public/assets/fx/<name>.png with <name>.json beside it:
// { <effect>: { <part>: [piece, ...] } }, each piece [x, y, w, h, pivot x, pivot y] in the image (a part is an animation's frames).
// tools/sprites/lugia-smash-fx.js cuts one; docs/battle/nang-cap-pokemon.md says how.
//
// The pieces are drawn at `k` battle units a sheet pixel; a fighter's own `scale` draws them as large against it as the sheet does.

/**
 * An atlas, loading: once it is `ready`, atlas.<effect>.<part> is its list of pieces. Until then the moves draw nothing of it.
 * @param {string} name
 * @returns {{ready: boolean}}
 */
function pbFxAtlas(name) {
  const atlas = { ready: false };
  if (typeof Image === 'undefined') return atlas;
  const img = new Image(), drawn = new Promise((done, fail) => ((img.onload = done), (img.onerror = fail)));
  img.src = `assets/fx/${name}.png`;
  Promise.all([fetch(`assets/fx/${name}.json`).then((r) => r.json()), drawn])
    .then(([effects]) => {
      for (const parts of Object.values(effects))
        for (const part of Object.keys(parts)) parts[part] = parts[part].map(([x, y, w, h, px, py]) => ({ img, x, y, w, h, px, py }));
      Object.assign(atlas, effects, { ready: true });
    })
    .catch(() => {});
  return atlas;
}

/** The frame of `list` showing at time `t` (ticks), each frame `ticks` long, looping. */
function pbFxFrame(list, t, ticks) {
  return list[Math.floor(Math.max(0, t) / ticks) % list.length];
}

/** The frame of `list` at `u` (0..1) of its one playing. */
function pbFxOnce(list, u) {
  return list[Math.min(list.length - 1, Math.floor(Math.max(0, u) * list.length))];
}

/** Draws `piece` with its pivot at (x, 0) in the current transform, `s` times its size. */
function pbFxPiece(ctx, piece, x = 0, s = 1) {
  ctx.drawImage(piece.img, piece.x, piece.y, piece.w, piece.h, x - piece.px * s, -piece.py * s, piece.w * s, piece.h * s);
}

/**
 * Draws `piece` with its pivot at `at` ({x, y}).
 * @param {number} k  battle units a sheet pixel
 * @param {{angle?: number, alpha?: number, flip?: boolean}} [how]  turned by `angle`; flip: mirrored left to right (before turning)
 */
function pbFxPieceAt(ctx, piece, at, k, { angle = 0, alpha = 1, flip = false } = {}) {
  if (alpha <= 0 || k <= 0) return;
  ctx.save();
  ctx.globalAlpha *= Math.min(1, alpha);
  ctx.imageSmoothingEnabled = false;
  ctx.translate(at.x, at.y);
  if (angle) ctx.rotate(angle);
  ctx.scale(flip ? -k : k, k);
  pbFxPiece(ctx, piece);
  ctx.restore();
}

/**
 * A beam of pieces on the line from `from` to `to`: `start` with its pivot on `from`, `body` tiled from the start's right end (or
 * `bodyFrom` sheet pixels along, if further) to the end's left end, `end` with its pivot on `to`, `endScale` times its size (smaller
 * on a beam too short for it, so that it does not reach back behind `from`). Any of the three may be left out. `sy`: how many times
 * the sheet's thickness.
 */
function pbFxBeam(ctx, from, to, k, { start, body, end, sy = 1, alpha = 1, endScale = 1, bodyFrom = 0 }) {
  const len = Math.hypot(to.x - from.x, to.y - from.y) / k;
  if (end) endScale = Math.min(endScale, len / end.px);
  ctx.save();
  ctx.globalAlpha *= Math.max(0, alpha);
  ctx.imageSmoothingEnabled = false;
  ctx.translate(from.x, from.y);
  ctx.rotate(Math.atan2(to.y - from.y, to.x - from.x));
  ctx.scale(k, k * sy);
  if (body) {
    const a = Math.max(bodyFrom, start ? start.w - start.px - 1 : 0), b = end ? len - end.px * endScale + 1 : len;
    // the tiles overlap by a pixel, so that no seam shows between them once turned
    for (let x = a; x < b; x += body.w - 1) {
      const w = Math.min(body.w, b - x);
      ctx.drawImage(body.img, body.x, body.y, w, body.h, x, -body.py, w, body.h);
    }
  }
  if (start) pbFxPiece(ctx, start);
  if (end) pbFxPiece(ctx, end, len, endScale);
  ctx.restore();
}

/**
 * Frames played once over `at` ({x, y}) as a blow lands, `ticks` each, the last third fading.
 * @param {{k: number, ticks?: number, angle?: number, flip?: boolean, grow?: number}} how  grow: how much larger they end
 */
function pbFxBurst(b, frames, at, { k, ticks = 3, angle = 0, flip = false, grow = 0 }) {
  const life = frames.length * ticks;
  b.visual({
    layer: 'top',
    owner: 'arena',
    life,
    draw: (ctx, t, age) => pbFxPieceAt(ctx, pbFxOnce(frames, age / life), at, k * (1 + (grow * age) / life), { angle, flip, alpha: (3 * (life - age)) / life }),
  });
}
