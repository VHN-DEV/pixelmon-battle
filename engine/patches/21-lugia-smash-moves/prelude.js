// Engine patch 21-lugia-smash-moves: Lugia's "Smash" skin (0249s, species lugiasmash) fires its moves as XxAlexsmashxX's sheet draws
// them (the atlas public/assets/fx/lugia-smash.png and .json, cut by tools/sprites/lugia-smash-fx.js):
//   Aeroblast (lugiaAT's): while it gathers, the sheet's sparkle twinkles at its mouth in place of the engine's orb (the wind streams
//     drawn in stay); then the sheet's Final Smash beam in place of the engine's spiral tube: a burst at the mouth, the beam opening
//     out of it (its flare at the mouth, its body, its head breaking over the target, flickering between the sheet's two frames),
//     and as it fades the sheet's four ever thinner frames.
//   Hydro Pump (pelipperNM's): the sheet's orb of water grows at its mouth while it draws the water up, then its jet, in three frames,
//     runs from the orb to the foaming head at the jet's end in place of the engine's tube; as the jet ends, its tail runs out from
//     the orb to the head.
//   Shadow Ball (espeon's): the sheet's swirling dark ball in place of the engine's, as it gathers and as it flies.
//   Water Pulse (blastoiseB's): the sheet's ball of water (its B move), drawn out at the mouth as it gathers and streaming behind
//     the ball the way it flies, straight or lobbed.
//   Thunder Wave (ampharos's): B + Down's electric lash, a spark at the mouth and the zigzag stretched to the bolt's tip, and its
//     crystal burst over the target as the bolt lands.
//   Future Sight (articunoGRG's): B + Down's marking sphere grows at the mouth and flies on an arc to the target, flaring there
//     (in place of the engine's afterimages rising); as the strike comes, the sphere hangs over the target, drops onto it and
//     bursts, its flares spreading.
//   Twister (dragonair's) and Sandstorm (dugtrio's): the sheet's whirlwind, of wind and of sand, in place of the engine's funnel.
//   Calm Mind (articunoGRG's): the sheet's halo comes down onto the head as it gathers and rises off it as the eyes flash.
//   Brave Bird (crobat's) and Dragon Rush (garchomp's): the sheet's spinning dash: while it charges, Lugia's sprite is hidden for
//     the sheet's body spinning as it flies (seen from above), behind the sheet's shock front, cyan for Brave Bird, pink for Dragon
//     Rush, in place of the engine's arrow of wind or light; the front breaks up as it lands.
//   Zen Headbutt (zekrom's) and Dragon Tail (rkMoves1127's): as the blow lands, the sheet's streaks over it, magenta (its spinning
//     aerial, marked Zen Headbutt) and white (its Dragon Tail).
//   Reflect (ribombee's): the sheet's "Guarding" panel before the user in place of the engine's curved wall.
// Rules, timing, sounds, particles and hits stay the engine's; only the drawing changes (and the sprite hidden while it spins), and
// only for the skin. Until the atlas has loaded the engine draws its own.
// The pieces are drawn at the sprite's own scale (the fighter's scale: battle units a sheet pixel), as the sheet's artist sized them
// against Lugia (the beams smaller, see their scales below), and turned along the beam (the sheet draws them left to right).

const PB_LS_DEX = '0249s';

/** The beams are drawn this much smaller than the sheet's: drawn to scale, they fill half the arena. */
const PB_LS_AEROBLAST_SCALE = 0.6;
const PB_LS_HYDRO_SCALE = 0.9;

/** The atlas (img) and its pieces (data: { aeroblast: {...}, hydroPump: {...}, ... }, each piece [x, y, w, h, pivot x, pivot y]). */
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
 * further) to the end's left end, `end` with its pivot on `to`, `endScale` times its size (smaller on a beam too short for it, so
 * that it does not reach back behind `from`). Any of the three may be left out.
 */
function pbLsBeam(ctx, from, to, k, { start, body, end, sy = 1, alpha = 1, endScale = 1, bodyFrom = 0 }) {
  const len = Math.hypot(to.x - from.x, to.y - from.y) / k;
  if (end) endScale = Math.min(endScale, len / end[4]);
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
  const fx = PB_LS_FX.data.aeroblast, k = f.scale * PB_LS_AEROBLAST_SCALE;
  const from = pbLmOrbAtMouth(f, f.ang, 0, false), to = { x: o.ex, y: o.ey };
  if (o.jet < 1) {
    const i = Math.min(3, Math.floor((1 - o.jet) * 4));
    pbLsBeam(ctx, from, to, k, { start: fx.fadeFlare[i], body: fx.fadeBody[i], alpha: Math.min(1, o.jet * 4) });
    return;
  }
  const n = Math.floor(t / 3) % 2;
  pbLsBeam(ctx, from, to, k, { start: fx.flare[n], body: fx.body[n], end: fx.head[n], sy: o.W / 21 });
  if (o.W < 16) pbLsBeam(ctx, from, to, k, { start: fx.start[0] }); // the burst at the mouth as it opens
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
  const fx = PB_LS_FX.data.aeroblast, from = pbLmOrbAtMouth(f, f.ang, 0, false), k = f.scale * PB_LS_AEROBLAST_SCALE;
  const to = { x: d.x0 + Math.cos(d.ang) * length, y: d.y0 + Math.sin(d.ang) * length };
  if (!d.alive) {
    const i = Math.min(3, Math.floor((1 - o.fire) * 4));
    pbLsBeam(ctx, from, to, k, { start: fx.fadeFlare[i], body: fx.fadeBody[i], alpha: Math.min(1, o.fire * 4) });
    return true;
  }
  const n = Math.floor(t / 3) % 2;
  pbLsBeam(ctx, from, to, k, { start: fx.flare[n], body: fx.body[n], end: fx.head[n], sy: o.fire });
  if (o.fire < 0.7) pbLsBeam(ctx, from, to, k, { start: fx.start[0] });
  return true;
}

/** Draws `piece` turned by `angle` with its pivot at `at`, `k` battle units a sheet pixel. */
function pbLsPieceTurned(ctx, piece, at, angle, k) {
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(at.x, at.y);
  ctx.rotate(angle);
  ctx.scale(k, k);
  pbLsPiece(ctx, piece, 0);
  ctx.restore();
}

/** Shadow Ball's ball of radius `r` at (x, y): the sheet's dark ball, flickering between its two frames. */
function pbLsShadowBall(ctx, x, y, r, t) {
  const ball = pbLsFrame(PB_LS_FX.data.shadowBall.ball, t, 4);
  pbLsPieceAt(ctx, ball, { x, y }, (2.2 * r) / ball[2]); // a little wider than the engine's ball, as the sheet's glows past its edge
}

/**
 * Water Pulse's ball `w` (x, y, z, r: its radius, growing while it gathers) as the sheet's ball of water with its trail behind it:
 * pointing the way the user faces while it gathers (the sheet's small first frame), then the way it flies (its next two frames).
 */
function pbLsWaterPulse(ctx, f, w, t) {
  const at = { x: w.x, y: w.y - w.z }, last = w.pbAt;
  w.pbAt = at;
  if (last && Math.hypot(at.x - last.x, at.y - last.y) > 2) {
    w.pbFlying = true;
    w.pbAng = Math.atan2(at.y - last.y, at.x - last.x);
  }
  const blob = PB_LS_FX.data.waterPulse.blob, piece = w.pbFlying ? blob[1 + (Math.floor(t / 4) % 2)] : blob[0];
  pbLsPieceTurned(ctx, piece, at, w.pbFlying ? w.pbAng : f.ang, (1.2 * w.r) / (piece[3] / 2));
}

/**
 * Thunder Wave: the sheet's electric lash, its spark at the user's mouth and its bolt stretched out to the wave `w` (x, y on the
 * ground) as it crawls to the target, coming down from the mouth's height to a small Pokémon's middle.
 */
function pbLsZap(ctx, f, w, t) {
  const bolt = pbLsFrame(PB_LS_FX.data.zap.bolt, t, 3), [ax, ay, width, height, px, py] = bolt, k = f.scale;
  const from = pbLmOrbAtMouth(f, f.ang, 0, false), to = { x: w.x, y: w.y - Math.min(14, f.y - from.y) };
  const length = Math.hypot(to.x - from.x, to.y - from.y) / k, cut = Math.round(px + 12); // the spark ends 12 px right of its middle
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(from.x, from.y);
  ctx.rotate(Math.atan2(to.y - from.y, to.x - from.x));
  ctx.scale(k, k);
  if (length > cut - px) ctx.drawImage(PB_LS_FX.img, ax + cut, ay, width - cut, height, cut - px, -py, length - (cut - px), height);
  ctx.drawImage(PB_LS_FX.img, ax, ay, cut, height, -px, -py, cut, height);
  ctx.restore();
}

/** Where Thunder Wave strikes, the sheet's crystal burst on the target `s` for 24 ticks: it shoots up, flickers, and fades. */
function pbLsZapBurst(b, f, s) {
  b.visual({
    layer: 'top',
    owner: 'arena',
    life: 24,
    draw: (ctx, t, age) => {
      if (s.hidden) return;
      ctx.save();
      ctx.globalAlpha *= Math.min(1, (24 - age) / 8);
      pbLsPieceAt(ctx, pbLsFrame(PB_LS_FX.data.zap.burst, age, 3), { x: s.x, y: s.y - s.z + 2 }, f.scale * Math.min(1, 0.5 + age / 8));
      ctx.restore();
    },
  });
}

/**
 * Future Sight's casting (o: the move's state, pbK: how far it has gathered, 0..1; pbShot: when and at whom it was let go): the
 * sheet's sphere grows at the mouth, spinning through its frames, then flies to the target in 14 ticks and marks it with the
 * sheet's flares, from the widest to the thinnest. `t`: the draw's time, `tick`: the battle's.
 */
function pbLsFutureSight(ctx, f, o, t, tick) {
  const fx = PB_LS_FX.data.sphere, k = f.scale, shot = o.pbShot;
  if (!shot) {
    const s = o.pbK || 0;
    if (s > 0.02) pbLsPieceAt(ctx, pbLsFrame(fx.ball, t, 4), pbLmOrbAtMouth(f, f.ang, 13 * k * s, false), k * s);
    return;
  }
  const age = tick - shot.at, target = { x: shot.target.x, y: shot.target.y - shot.target.z - shot.target.bodyH * 0.5 };
  if (age < 14) {
    const u = age / 14, from = shot.from;
    pbLsPieceAt(ctx, pbLsFrame(fx.ball, t, 3), { x: from.x + (target.x - from.x) * u, y: from.y + (target.y - from.y) * u - 30 * k * Math.sin(u * Math.PI) }, k);
  } else if (age < 23) {
    pbLsPieceAt(ctx, fx.flare[Math.min(2, Math.floor((age - 14) / 3))], target, k * 1.3);
  }
}

/**
 * Future Sight striking the target at `m` (its body's middle), `g` ticks from the strike (from -50): the sheet's sphere appears
 * over it, grows and drops onto it over the last 8 ticks; then it bursts (its ringed and its bright frame) and its flares
 * spread across the target, fading.
 */
function pbLsFutureStrike(ctx, f, m, g, t) {
  const fx = PB_LS_FX.data.sphere, k = f.scale, high = m.y - 32 * k;
  if (g < 0) {
    const fade = Math.min(1, (g + 50) / 16), drop = Math.max(0, (g + 8) / 8);
    ctx.save();
    ctx.globalAlpha *= fade;
    pbLsPieceAt(ctx, pbLsFrame(fx.ball, t, 4), { x: m.x, y: high + (m.y - high) * drop * drop }, k * (0.6 + 0.6 * fade));
    ctx.restore();
    return;
  }
  const u = g / 24;
  ctx.save();
  ctx.globalAlpha *= 1 - u;
  pbLsPieceAt(ctx, fx.ball[g < 6 ? 2 : 4], m, k * (1.2 + 1.4 * u));
  fx.flare.forEach((flare, i) => pbLsPieceAt(ctx, flare, { x: m.x, y: m.y + (i - 1) * 9 * k * (1 + u) }, k * (1 + u)));
  ctx.restore();
}

/**
 * One of the sheet's whirlwinds (`frames`, turning every 3 ticks) standing at (x, y), `h` high, its top `lean` across per unit up,
 * `wide` times as wide as its height makes it.
 */
function pbLsWhirl(ctx, frames, x, y, h, t, lean = 0, wide = 1) {
  const piece = pbLsFrame(frames, t, 3), s = h / piece[3];
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(x, y);
  ctx.transform(1, 0, -lean, 1, 0, 0);
  ctx.scale(s * wide, s);
  pbLsPiece(ctx, piece, 0);
  ctx.restore();
}

/** Twister's whirlwind `w` (x, y, H: its height, lean, k: how far it has risen or died down) as the sheet's whirlwind of wind. */
function pbLsTwister(ctx, w, t) {
  if (w.k <= 0.03 || w.H < 2) return;
  ctx.save();
  ctx.globalAlpha *= Math.min(1, 1.5 * w.k);
  pbLsWhirl(ctx, PB_LS_FX.data.whirl.wind, w.x, w.y, w.H, t, w.lean);
  ctx.restore();
}

/**
 * Sandstorm's funnel `o` (x, y, k: how far it has risen, burst: from 1 as it bursts to 2) as the sheet's whirlwind of sand, the
 * engine's size: 50 high, as it bursts a little higher, much wider and fading.
 */
function pbLsSandstorm(ctx, o, t) {
  if (o.k <= 0.02) return;
  const burst = Math.max(0, o.burst - 1);
  ctx.save();
  ctx.globalAlpha *= Math.min(1, o.k * 1.2) * (o.burst > 1 ? Math.max(0, 1 - burst) : 1);
  pbLsWhirl(ctx, PB_LS_FX.data.whirl.sand, o.x, o.y, 50 * o.k * (1 + burst * 0.3), t, 0, 1 + burst * 1.2);
  ctx.restore();
}

/**
 * Calm Mind's halo over the head of `f`, from the move's state `o` (pbK: how far it has gathered, ring: the tick its eyes flash or
 * -1): while it gathers, the sheet's frames backwards, a small ring high up coming down and widening onto the head; it stays there
 * until the eyes flash, then rises off it and shrinks away (the frames forwards).
 */
function pbLsCalmMind(ctx, f, o, tick) {
  const rings = PB_LS_FX.data.halo.ring, last = rings.length - 1, k = o.pbK || 0;
  let i, alpha = 1;
  if (o.ring >= 0) {
    const age = tick - o.ring;
    if (age >= 3 * rings.length) return;
    i = Math.floor(age / 3);
    alpha = 1 - age / (3 * rings.length);
  } else {
    if (k <= 0) return;
    i = Math.max(0, last - Math.floor(k * rings.length));
    alpha = Math.min(1, k * 4);
  }
  ctx.save();
  ctx.globalAlpha *= alpha;
  pbLsPieceAt(ctx, rings[i], pbLmHeadTip(f, { x: 0, y: -1 }) || f.pt('head'), f.scale);
  ctx.restore();
}


/** How far ahead of the middle of the spinning body (sheet pixels, the way it goes) the shock front sits: as the sheet draws Dragon
 *  Rush, round the front of the body, the head poking through it. */
const PB_LS_FRONT_AHEAD = 20;

/** Where the shock front of fighter `f` spinning the way `ang` points sits. */
function pbLsFrontAt(f, ang) {
  const c = f.pt('center'), d = PB_LS_FRONT_AHEAD * f.scale;
  return { x: c.x + Math.cos(ang) * d, y: c.y + Math.sin(ang) * d };
}

/**
 * The sheet's spinning dash of fighter `f` charging the way `ang` points, since tick `at` (`k`: its strength, 0..1): Lugia's
 * spinning body seen from above (in the shiny colours for a shiny) in place of its sprite, which the move hides, and round its
 * front the shock `fronts` (n frames: growing, the two full ones, then the two breaking up): the first frame, then flickering
 * between the full ones.
 */
function pbLsSpinDash(ctx, f, fronts, ang, at, t, k = 1) {
  const fx = PB_LS_FX.data.spin, n = fronts.length;
  ctx.save();
  ctx.globalAlpha *= k;
  pbLsPieceTurned(ctx, pbLsFrame(f.rkShiny ? fx.bodyShiny : fx.body, t, 2), f.pt('center'), ang, f.scale);
  pbLsPieceTurned(ctx, t - at < 3 ? fronts[0] : pbLsFrame([fronts[n - 4], fronts[n - 3]], t, 2), pbLsFrontAt(f, ang), ang, f.scale);
  ctx.restore();
}

/** A spinning dash of fighter `f` landing, `ang` the way it went: its shock `fronts` break up (their last two frames). */
function pbLsFrontBreak(b, f, fronts, ang) {
  const at = pbLsFrontAt(f, ang), n = fronts.length;
  b.visual({
    layer: 'top',
    owner: 'arena',
    life: 10,
    draw: (ctx, t, age) => {
      ctx.save();
      ctx.globalAlpha *= 1 - age / 10;
      pbLsPieceTurned(ctx, fronts[age < 5 ? n - 2 : n - 1], { x: at.x + Math.cos(ang) * age, y: at.y + Math.sin(ang) * age }, ang, f.scale);
      ctx.restore();
    },
  });
}

/**
 * The sheet's swipe `frames` played over `at` ({x, y}) as a blow lands the way `ang` points, `ticks` a frame, mirrored when the
 * sheet's runs the other way (`runsLeft`: it runs to the left).
 */
function pbLsSlash(b, f, frames, at, ang, ticks, runsLeft) {
  const k = f.scale, flip = Math.cos(ang) < 0 !== runsLeft;
  b.visual({
    layer: 'top',
    owner: 'arena',
    life: frames.length * ticks,
    draw: (ctx, t, age) => {
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.translate(at.x, at.y);
      ctx.scale(flip ? -k : k, k);
      pbLsPiece(ctx, frames[Math.min(frames.length - 1, Math.floor(age / ticks))], 0);
      ctx.restore();
    },
  });
}

/** The sheet's "Guarding" panel: its size in sheet pixels and its colours (its translucent fill, its rim, its shine). */
const PB_LS_GUARD = { w: 41, h: 27, fill: 'rgba(206,121,220,0.62)', rim: '#672675', shine: '#ffeafe' };

/**
 * Reflect's screen `t` (k: how far it is up, ring: its flash as it sets, fading; shrink: how far it has gone) as the sheet's
 * "Guarding" panel over the front of the user, toward `ang`, drawn in sheet pixels: a pale flash of its size, growing, then the
 * translucent pink panel with its dark rim and two shine stripes running across it; as it goes it narrows to its front edge.
 */
function pbLsGuard(ctx, f, t, ang, frame) {
  const { w, h, fill, rim, shine } = PB_LS_GUARD, k = f.scale * 1.2, c = f.pt('center');
  const front = Math.cos(ang) < 0 ? -1 : 1, left = Math.round(-w / 2 + w * t.shrink);
  if (left >= w / 2) return;
  ctx.save();
  ctx.translate(c.x + Math.cos(ang) * f.radius * 0.5, c.y + Math.sin(ang) * f.radius * 0.25);
  ctx.scale(front * k, k); // the panel's front edge at +x
  ctx.globalAlpha *= 1 - Math.max(0, t.shrink - 0.6) / 0.4;
  const top = -Math.round(h / 2), right = Math.round(w / 2);
  if (t.k < 0.25) {
    const s = 0.5 + 2 * t.k; // the flash grows to the panel's size
    ctx.fillStyle = shine;
    ctx.fillRect(-w * s / 2, -h * s / 2, w * s, h * s);
  } else {
    ctx.fillStyle = fill;
    ctx.fillRect(left, top, right - left, h);
    // the shine: two stripes leaning back, running across every 50 ticks
    const run = ((frame * (w + h + 12)) / 50) % (w + h + 12) - h - 6;
    ctx.fillStyle = shine;
    for (let y = 0; y < h; y++) {
      for (const [from, width] of [[0, 4], [7, 2]]) {
        const x = -right + Math.round(run) + y + from, x0 = Math.max(left, x), x1 = Math.min(right, x + width);
        if (x1 > x0) ctx.fillRect(x0, top + y, x1 - x0, 1);
      }
    }
    if (t.ring > 0) {
      ctx.save();
      ctx.globalAlpha *= t.ring * 0.7;
      ctx.fillRect(left, top, right - left, h);
      ctx.restore();
    }
    ctx.fillStyle = rim;
    ctx.fillRect(left, top, right - left, 1);
    ctx.fillRect(left, top + h - 1, right - left, 1);
    ctx.fillRect(left, top, 1, h);
    ctx.fillRect(right - 1, top, 1, h);
  }
  ctx.restore();
}
