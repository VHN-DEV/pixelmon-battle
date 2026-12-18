// Engine patch 21-lugia-smash-moves: Lugia's "Smash" skin (0249s, species lugiasmash) fires its moves as XxAlexsmashxX's sheet draws
// them (the atlas public/assets/fx/lugia-smash.png and .json, cut by tools/sprites/lugia-smash-fx.js):
//   Aeroblast (lugiaAT's): while it gathers, the sheet's sparkle twinkles at its mouth in place of the engine's orb (the wind streams
//     drawn in stay); then the sheet's Final Smash beam in place of the engine's spiral tube: a burst at the mouth, the beam opening
//     out of it (its flare at the mouth, its body, its head breaking over the target, flickering between the sheet's two frames),
//     and as it fades the sheet's four ever thinner frames.
//   Hydro Pump (pelipperNM's): the sheet's orb of water grows at its mouth while it draws the water up, then its jet, in three frames,
//     runs from the orb to the foaming head at the jet's end in place of the engine's tube; as the jet ends, its tail runs out from
//     the orb to the head.
// Rules, timing, sounds, particles and hits stay the engine's; only the drawing changes, and only for the skin. Until the atlas has
// loaded the engine draws its own.
// The pieces are drawn at the sprite's own scale (the fighter's scale: battle units a sheet pixel), as the sheet's artist sized them
// against Lugia, and turned along the beam (the sheet draws them left to right).

const PB_LS_DEX = '0249s';

/** Hydro Pump's pieces are drawn this much bigger than the sheet's: drawn to scale, its jet is a thread beside the engine's. */
const PB_LS_HYDRO_SCALE = 1.5;

/** The atlas (img) and its pieces (data: { aeroblast: {...}, hydroPump: {...} }, each piece [x, y, w, h, pivot x, pivot y]). */
const PB_LS_FX = {};
if (typeof Image !== 'undefined') {
  const img = new Image();
  img.onload = () => (PB_LS_FX.img = img);
  img.src = 'assets/fx/lugia-smash.png';
  fetch('assets/fx/lugia-smash.json')
    .then((r) => (r.ok ? r.json() : null))
    .then((data) => (PB_LS_FX.data = data))
    .catch(() => {});
}

/** Whether fighter `f` is the Smash skin and its effects have loaded. */
const pbLsSmash = (f) => f.spec?.dex === PB_LS_DEX && !!PB_LS_FX.img && !!PB_LS_FX.data;

/** The frame of `list` showing at time `t` (ticks), each frame `ticks` long, looping. */
const pbLsFrame = (list, t, ticks) => list[Math.floor(Math.max(0, t) / ticks) % list.length];

/** Draws `piece` with its pivot at (x, 0) in the current transform, `s` times its size. */
function pbLsPiece(ctx, [ax, ay, w, h, px, py], x, s = 1) {
  ctx.drawImage(PB_LS_FX.img, ax, ay, w, h, x - px * s, -py * s, w * s, h * s);
}

/** Draws `piece` with its pivot at `at` ({x, y}), `k` battle units a sheet pixel. */
function pbLsPieceAt(ctx, piece, at, k) {
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(at.x, at.y);
  ctx.scale(k, k);
  pbLsPiece(ctx, piece, 0);
  ctx.restore();
}

/**
 * A beam of the sheet's pieces on the line from `from` to `to` ({x, y}), `k` battle units a sheet pixel, `sy` times the sheet's
 * thickness: `start` with its pivot on `from`, `body` tiled from the start's right end (or `bodyFrom` sheet pixels along, if
 * further) to the end's left end, `end` with its pivot on `to`, `endScale` times its size. Any of the three may be left out.
 */
function pbLsBeam(ctx, from, to, k, { start, body, end, sy = 1, alpha = 1, endScale = 1, bodyFrom = 0 }) {
  const len = Math.hypot(to.x - from.x, to.y - from.y) / k;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.imageSmoothingEnabled = false;
  ctx.translate(from.x, from.y);
  ctx.rotate(Math.atan2(to.y - from.y, to.x - from.x));
  ctx.scale(k, k * sy);
  if (body) {
    const a = Math.max(bodyFrom, start ? start[2] - start[4] - 1 : 0), b = end ? len - end[4] * endScale + 1 : len;
    // the tiles overlap by a pixel, so that no seam shows between them once turned
    for (let x = a; x < b; x += body[2] - 1) {
      const w = Math.min(body[2], b - x);
      ctx.drawImage(PB_LS_FX.img, body[0], body[1], w, body[3], x, -body[5], w, body[3]);
    }
  }
  if (start) pbLsPiece(ctx, start, 0);
  if (end) pbLsPiece(ctx, end, len, endScale);
  ctx.restore();
}

/** Aeroblast's gathering sparkle at `at`, `s` (0..1) of its full size. */
function pbLsSpark(ctx, f, at, s, t) {
  if (s > 0.02) pbLsPieceAt(ctx, pbLsFrame(PB_LS_FX.data.aeroblast.spark, t, 3), at, f.scale * s);
}

/**
 * Aeroblast's beam, from the tip of its mouth to the move's end point. `o`: the move's state (jet: 1 while it fires, then fading
 * to 0; W: its width, opening to 21, 23 in the dive; ex, ey: its end).
 */
function pbLsAeroblast(ctx, f, o, t) {
  const fx = PB_LS_FX.data.aeroblast, from = pbLmOrbAtMouth(f, f.ang, 0, false), to = { x: o.ex, y: o.ey };
  if (o.jet < 1) {
    const i = Math.min(3, Math.floor((1 - o.jet) * 4));
    pbLsBeam(ctx, from, to, f.scale, { start: fx.fadeFlare[i], body: fx.fadeBody[i], alpha: Math.min(1, o.jet * 4) });
    return;
  }
  const n = Math.floor(t / 3) % 2;
  pbLsBeam(ctx, from, to, f.scale, { start: fx.flare[n], body: fx.body[n], end: fx.head[n], sy: o.W / 21 });
  if (o.W < 16) pbLsBeam(ctx, from, to, f.scale, { start: fx.start[0] }); // the burst at the mouth as it opens
}

/**
 * Pelipper's Hydro Pump as the skin fires it. `r`: the move's state (pbOrb: how far the gathering has gone, 0..1, set by edits.js;
 * jet: 1 while it fires, then down to 0.5 as its tail runs out (tail 0..1); len: its length from the bill point; mx, my and cut:
 * where the engine draws it from and how much nearer the end that is; ang: its way; head: 1, 1.35 while it pounds the target).
 */
function pbLsHydroPump(ctx, f, r, t) {
  const fx = PB_LS_FX.data.hydroPump, k = f.scale * PB_LS_HYDRO_SCALE, orb = pbLsFrame(fx.orb, t, 4), radius = 17 * k; // the orb's
  if (r.jet <= 0.02) {
    const s = Math.min(1, r.pbOrb || 0);
    if (s > 0.02) pbLsPieceAt(ctx, orb, pbLmOrbAtMouth(f, f.ang, radius * s, false), k * s);
    return;
  }
  if (r.len < 3) return;
  const from = pbLmOrbAtMouth(f, f.ang, radius, false), along = Math.max(3, r.len - (r.cut || 0));
  const to = { x: r.mx + Math.cos(r.ang) * along, y: r.my + Math.sin(r.ang) * along };
  const n = fx.orb.indexOf(orb), length = Math.hypot(to.x - from.x, to.y - from.y) / k;
  pbLsBeam(ctx, from, to, k, {
    start: r.tail > 0 ? null : orb,
    body: fx.body[n],
    end: fx.head[n],
    endScale: r.head,
    alpha: r.jet,
    bodyFrom: r.tail * length,
  });
}

/**
 * Aeroblast turned into the engine's clashing beam (patch 04's pbBeam: when the foe is firing a beam at Lugia, or answers its
 * Aeroblast with one), drawn as the sheet's too: the sparkle while it charges (`o.k`, 0..1), then the beam from the mouth to where
 * the engine's beam `d` ends (the clash point while they struggle), opening as `o.fire` rises and thinning as it falls once `d` is
 * spent. Returns whether it drew, so that the engine's plain beam is not drawn as well.
 */
function pbLsClash(ctx, f, mv, o, d, t) {
  if (mv.name !== 'Aeroblast' || !pbLsSmash(f)) return false;
  if (!d) {
    if (o.k > 0.02) pbLsSpark(ctx, f, pbLmOrbAtMouth(f, f.ang, (3 + 12 * o.k) * 1.6, false), o.k, t);
    return true;
  }
  const length = Math.min(d.len, d.cut, d.block ?? Infinity); // the engine's V1(d)
  if (o.fire <= 0.02 || length < 3) return true;
  const fx = PB_LS_FX.data.aeroblast, from = pbLmOrbAtMouth(f, f.ang, 0, false);
  const to = { x: d.x0 + Math.cos(d.ang) * length, y: d.y0 + Math.sin(d.ang) * length };
  if (!d.alive) {
    const i = Math.min(3, Math.floor((1 - o.fire) * 4));
    pbLsBeam(ctx, from, to, f.scale, { start: fx.fadeFlare[i], body: fx.fadeBody[i], alpha: Math.min(1, o.fire * 4) });
    return true;
  }
  const n = Math.floor(t / 3) % 2;
  pbLsBeam(ctx, from, to, f.scale, { start: fx.flare[n], body: fx.body[n], end: fx.head[n], sy: o.fire });
  if (o.fire < 0.7) pbLsBeam(ctx, from, to, f.scale, { start: fx.start[0] });
  return true;
}
