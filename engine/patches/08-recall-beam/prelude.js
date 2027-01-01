// Engine patch 08-recall-beam: the red beam that calls a Pokémon back into its Poké Ball, as in the anime.
//
// The engine's own recall (Hz for a switch, hw0 in the story's scripted battles) drew a thin straight line from the trainer's ball
// to the Pokémon, which stayed red at full size for the whole recall and then vanished at once. This one plays it as the anime does:
//   1. shot     the ball's button flashes and the light leaps out, not straight: it snakes its way to the Pokémon, and never stops waving
//   2. contact  from where it touches, energy runs over the whole Pokémon, white-hot where it has just got to, until only its shape is
//               left, boiling in white and red (pbPlasmaFill)
//   3. draw-in  the shape melts into lumps of that energy (pbPlasmaBody), which are sucked down the light one after the other
//   4. close    the last of it goes into the ball, which flashes
// Laid beside the anime's own recalls of Scizor, Lycanroc, Torracat (Sun & Moon), Boldore (Black & White).
// It takes PB_RECALL_TICKS, 0.6 s (the engine's 22 ticks were over before one saw it; its 15 and 16 in scripted battles stay); its rules are the engine's.
// The engine draws a Pokémon being recalled at recallT / 22 of its size, in the light pbRecallLight paints on it; here recallT follows
// pbRecallScale instead of staying at its start value. It stays above 0 until the recall ends, as the engine's checks of
// recallT > 0 (no thinking, no guarding, no being aimed at) need. The edits (edits.js) also draw it on its way to the ball (pbRecallPull).

/** How long a recall takes, ticks (60 a second). */
const PB_RECALL_TICKS = 36;
/** The phases, as fractions of the recall's length. */
const PB_RECALL = {
  shot: 0.14, // the beam's head reaches the Pokémon
  cover: [0.14, 0.32], // the light runs over it, from the side the beam touched
  shrink: [0.56, 0.82], // its shape shrinks to a point
  melt: [0.5, 0.6], // it swells into lumps of energy
  drawIn: [0.56, 0.88], // on its way down the light into the Poké Ball
  flash: 0.86, // the Poké Ball's closing flash, to the end
};

/** The light's snaking, in the battle's units: side to side reach on its way out, and held at both ends; wavelength; how fast it ripples (radians a tick). */
const PB_RECALL_WAVE = { reach: 5, held: 7, length: 30, ripple: 1.2 };
/** The lumps it melts into: how many, and how big the one in the middle and the ones at the edge are beside the Pokémon's body. */
const PB_RECALL_LUMPS = { count: 9, middle: 0.62, edge: 0.4 };

/** Colours [r, g, b]: the red light's outer glow, and its body. */
const PB_RECALL_RGB = { glow: [255, 36, 52], body: [255, 52, 60] };

/**
 * The energy a Pokémon turns into in a Poké Ball's light: patches that boil, drawn in px as big as its sprite's. shades: from its white-hot
 * parts to its darkest; rim: the edge of a body of it; glow: round that.
 */
const PB_PLASMA = { size: 48, patches: 15, pictures: 10, ticksEach: 2 };
const PB_PLASMA_RED = { shades: [[255, 246, 242], [255, 206, 206], [255, 128, 136], [246, 44, 66]], rim: [255, 74, 84], glow: [255, 36, 52] }; // prettier-ignore

const pbRecallClamp = (t) => Math.min(1, Math.max(0, t));
const pbRecallEaseOut = (t) => 1 - (1 - t) * (1 - t);
const pbRecallEaseIn = (t) => t * t;
const pbRecallSmooth = (t) => t * t * (3 - 2 * t);
const pbRecallRgba = ([r, g, b], a) => `rgba(${r},${g},${b},${pbRecallClamp(a)})`;
const pbRecallBody = (f) => ({ x: f.x, y: f.y - f.z - f.bodyH * 0.5 }); // the middle of its body (the engine's O())

/** How much of its size the Pokémon has left, at progress p (0..1) of the recall. */
function pbRecallScale(p) {
  const [from, to] = PB_RECALL.shrink;
  return 1 - 0.97 * pbRecallSmooth(pbRecallClamp((p - from) / (to - from)));
}

/** So much smaller is a Pokémon while it is a shape of light: what shows on it only at over 0.95 of its size (its aura, flames, fins) is not on the light. */
const PB_RECALL_LIT_SMALLER = 0.06;

/** How strong the light on the Pokémon is: none until the beam touches it, then all of it within 2 ticks (where it has got to: pbRecallLight). */
function pbRecallTint(age, life) {
  return 0.95 * pbRecallClamp((age - PB_RECALL.shot * life) / 2);
}

/** How far along the beam, 1 the Pokémon to 0 the Poké Ball, its light is at progress p of the recall. */
function pbRecallEnd(p) {
  const [from, to] = PB_RECALL.drawIn;
  return 1 - pbRecallEaseIn(pbRecallClamp((p - from) / (to - from)));
}

/** How far a Pokémon being recalled has been drawn towards the ball, px. mon.pbRecall: its recall so far (pbRecallRun, pbRecallDraw). */
function pbRecallPull(mon) {
  const { p = 0, ball } = mon.pbRecall || {};
  if (!ball) return { x: 0, y: 0 };
  const body = pbRecallBody(mon), gone = 1 - pbRecallEnd(p);
  return { x: (ball.x - body.x) * gone, y: (ball.y - body.y) * gone };
}

/** One picture of that energy, PB_PLASMA.size square, [r, g, b, a] each px: it goes on over its edges, and the last one leads into the first. */
function pbPlasmaPixels({ shades }, picture) {
  const { size, patches, pictures } = PB_PLASMA, data = new Uint8ClampedArray(size * size * 4), turn = (2 * Math.PI * picture) / pictures, across1 = (2 * Math.PI) / size;
  const spots = Array.from({ length: patches }, (_, i) => ({ // (the golden ratio's multiples: spread out, in no order)
    x: ((i * 0.618) % 1) * size + 4 * Math.cos(turn + i * 2.4),
    y: ((i + 0.5) / patches) * size + 4 * Math.sin((i % 2 ? turn : -turn) + i),
    wide: 5 + 4 * ((i * 0.382) % 1) + 1.5 * Math.sin(turn + i * 1.7),
  }));
  const apart = (from) => Array.from({ length: size }, (_, at) => (at - from - size * Math.round((at - from) / size)) ** 2); // (over the edge too)
  for (const spot of spots) (spot.across = apart(spot.x)), (spot.down = apart(spot.y));
  for (let y = 0, at = 0; y < size; y++)
    for (let x = 0; x < size; x++, at += 4) {
      const ragged = 1.1 * Math.sin((4 * x + 2 * y) * across1) + Math.sin((5 * y - 3 * x) * across1 + turn); // (whole turns: no seam)
      let deep = 0; // 1 the middle of a patch, 0 off it
      for (const spot of spots) deep = Math.max(deep, 1 - (Math.sqrt(spot.across[x] + spot.down[y]) + ragged) / spot.wide);
      const shade = shades[deep > 0.55 ? 3 : deep > 0.22 ? 2 : deep > 0 ? 1 : 0];
      data.set(shade, at), (data[at + 3] = 255);
    }
  return data;
}

/** The energy as it is at a tick, a fill that repeats; its pictures are drawn when first needed, and kept on its colours. */
function pbPlasmaPattern(colours, tick) {
  const { size, pictures, ticksEach } = PB_PLASMA, picture = Math.floor(tick / ticksEach) % pictures, drawn = (colours.drawn ||= []);
  if (!drawn[picture]) {
    const canvas = Object.assign(document.createElement('canvas'), { width: size, height: size }), paper = canvas.getContext('2d');
    paper.putImageData(new ImageData(pbPlasmaPixels(colours, picture), size, size), 0, 0);
    drawn[picture] = paper.createPattern(canvas, 'repeat'); // (not the caller's ctx: some only measure, and their patterns draw nothing)
  }
  return drawn[picture];
}

/** Fills what is clipped of a sprite's frame, or the path on ctx, with the energy; pixel: how big one px of it is. */
function pbPlasmaFill(ctx, colours, tick, pixel = 1, { x = 0, y = 0 } = {}) {
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(x, y); // (its patches go with what they are on)
  ctx.scale(pixel, pixel);
  ctx.fillStyle = pbPlasmaPattern(colours, tick);
  ctx.fill();
  ctx.restore();
}

/**
 * A body of that energy: its lumps melted into one, a bright rim round them, and a glow round that.
 * @param {{ x: number, y: number, r: number }[]} lumps
 * @param {number} fine  pbPlasmaFine
 */
function pbPlasmaBody(ctx, lumps, colours, tick, pixel, fine) {
  const lay = (more) => { // (bigger lumps laid under it, and not strokes along its edge: a third of the time)
    ctx.beginPath();
    for (const { x, y, r } of lumps) if (r > 0.3) ctx.moveTo(x + r + more, y), ctx.arc(x, y, r + more, 0, Math.PI * 2);
  };
  for (const [more, rgb, alpha] of [[4.5, colours.glow, 0.16], [2.75, colours.glow, 0.35], [1.3, colours.rim, 1]]) { // prettier-ignore
    lay(more * fine);
    ctx.fillStyle = pbRecallRgba(rgb, alpha);
    ctx.fill();
  }
  lay(0);
  pbPlasmaFill(ctx, colours, tick, pixel, lumps[0]);
}

/** How fine the edges and glows of energy are on a Pokémon: thinner on a small one, which they would hide. */
const pbPlasmaFine = (mon) => Math.min(1, Math.max(0.35, mon.bodyH / 32));

/** What is drawn next on ctx, a shape of light, glows close round its edge, which sets it off from any ground. */
function pbRecallGlow(ctx, rgb, strength) {
  const { a, b } = ctx.getTransform();
  ctx.shadowColor = pbRecallRgba(rgb, strength);
  ctx.shadowBlur = 5 * Math.hypot(a, b); // (in the canvas's own px, whatever its scale)
}

/**
 * The light on a Pokémon being recalled, as the engine's tint [r, g, b], painted over its shape (pbPaint): energy, boiling in white and
 * red, runs over it from the side of the ball, its edge ragged and white-hot.
 */
function pbRecallLight(mon) {
  const light = [...PB_RECALL_RGB.body], { p = 1, age = 0, ball } = mon.pbRecall || {};
  if (!ball) return light;
  const [from, to] = PB_RECALL.cover, covered = pbRecallClamp((p - from) / (to - from)), body = pbRecallBody(mon);
  light.pbGlow = PB_RECALL_RGB.glow;
  const away = Math.hypot(ball.x - body.x, ball.y - body.y) || 1, toX = (ball.x - body.x) / away, toY = (ball.y - body.y) / away;
  /** @param {{x: number, y: number}} feet  in the sheet's frame, px @param {number} w  the frame's size, px */
  light.pbPaint = (ctx, feet, strength, w, h) => {
    const middle = { x: feet.x, y: feet.y - (mon.bodyH * 0.5) / mon.scale }, reach = (Math.max(mon.bodyH * 0.5, mon.radius) * 1.3) / mon.scale;
    ctx.save();
    ctx.globalAlpha = strength;
    ctx.beginPath();
    if (covered >= 1) ctx.rect(0, 0, w, h);
    else {
      const edge = [], far = w + h, got = reach * (1 - 2 * covered); // got: how far towards the ball its edge still is
      for (let i = -8; i <= 8; i++) {
        const along = got + reach * 0.16 * Math.sin(i * 2.3 + p * 40), side = (i / 8) * reach * 1.6;
        edge.push({ x: middle.x + toX * along - toY * side, y: middle.y + toY * along + toX * side });
      }
      for (const { x, y } of edge) ctx.lineTo(x, y);
      for (const { x, y } of [edge.at(-1), edge[0]]) ctx.lineTo(x + toX * far, y + toY * far);
      ctx.closePath();
      pbPlasmaFill(ctx, PB_PLASMA_RED, age);
      pbRecallStroke(ctx, edge, Math.max(2, reach * 0.16), '#fff');
      return ctx.restore();
    }
    pbPlasmaFill(ctx, PB_PLASMA_RED, age);
    ctx.restore();
  };
  return light;
}

/**
 * The light as a line of points from the Poké Ball, at `age` ticks into a recall `life` ticks long.
 * On the way out its head (a fraction of the way along) snakes side to side, the ripple tied to the head; once it touches, it is held at
 * both ends and waves between them in longer bows, wider as the Pokémon is drawn in.
 * @param {{x: number, y: number}} from  the Poké Ball
 * @param {{x: number, y: number}} to  the middle of the Pokémon
 * @returns {{x: number, y: number}[]}
 */
function pbRecallPath(from, to, age, life) {
  const p = age / life, length = Math.hypot(to.x - from.x, to.y - from.y) || 1;
  const ux = (to.x - from.x) / length, uy = (to.y - from.y) / length; // along the beam, and -uy, ux across it
  const head = pbRecallEaseOut(pbRecallClamp(p / PB_RECALL.shot));
  const sinceContact = Math.max(0, (p - PB_RECALL.shot) * life), flying = Math.exp(-sinceContact / 1.2); // (its way out dies away)
  const { reach, length: wavelength, ripple } = PB_RECALL_WAVE, held = Math.min(PB_RECALL_WAVE.held, length * 0.1) * (1.6 - 0.6 * pbRecallEnd(p));
  const steps = Math.max(8, Math.ceil((length * head) / 1.5)), points = [];
  for (let i = 0; i <= steps; i++) {
    const u = (head * i) / steps, back = (head - u) * length; // back: its distance behind the head
    const wave = Math.sin((2 * Math.PI * back) / wavelength + age * ripple) + 0.18 * Math.sin((4.6 * Math.PI * back) / wavelength + age * ripple * 1.7 + 1);
    const side =
      flying * reach * Math.sin((p < PB_RECALL.shot ? Math.PI / 2 : Math.PI) * (head ? u / head : 0)) * wave +
      (1 - flying) * held * Math.sin(Math.PI * u) * Math.sin((2 * Math.PI * back) / (wavelength * 2.4) + age * ripple * 0.5);
    points.push({ x: from.x + ux * u * length - uy * side, y: from.y + uy * u * length + ux * side });
  }
  return points;
}

/**
 * The energy at progress p of the recall, as lumps (pbPlasmaBody): the light along the path, as far as it still has something to draw in,
 * and what the Pokémon melts into, each lump on its own way down it.
 * @param {{x: number, y: number}[]} path  from the ball to the middle of the Pokémon (pbRecallPath)
 */
function pbRecallLumps(mon, path, age, life) {
  const p = age / life, last = path.length - 1, { count, middle, edge } = PB_RECALL_LUMPS;
  const [melts, melted] = PB_RECALL.melt, [from, to] = PB_RECALL.drawIn, swollen = pbRecallClamp((p - melts) / (melted - melts));
  const wide = Math.max(mon.radius * 1.1, mon.bodyH * 0.35), high = mon.bodyH * 0.5, size = Math.sqrt(wide * high);
  const thick = Math.min(2.4, Math.max(1, Math.sqrt(mon.bodyH / 36))), lumps = [];
  let end = p < from ? 1 : 0;
  for (let i = 0; i < count; i++) {
    const late = 0.45 * (1 - ((i * 0.618) % 1)), way = pbRecallEaseIn(pbRecallClamp(((p - from) / (to - from) - late) / 0.55));
    if (way >= 1) continue;
    end = Math.max(end, 1 - way);
    if (!swollen) continue;
    const at = path[Math.round((1 - way) * last)], out = 0.62 * Math.sqrt(i / (count - 1)) * (1 - way);
    lumps.push({
      x: at.x + Math.cos(i * 2.4) * out * wide, // (the golden angle: evenly spread)
      y: at.y + Math.sin(i * 2.4) * out * high,
      r: size * (i ? edge : middle) * (0.5 + 0.5 * swollen) * (1 - 0.8 * way) * (1 + 0.12 * Math.sin(age * 1.1 + i * 2)),
    });
  }
  for (let i = 0; i <= end * last; i++) lumps.push({ ...path[i], r: thick * (1.7 + 0.6 * Math.sin(i * 0.21 - age * 1.3) + 0.2 * Math.sin(i * 0.47 + age)) });
  return lumps;
}

/** One stroke along the points. */
function pbRecallStroke(ctx, points, width, style) {
  ctx.lineWidth = width;
  ctx.strokeStyle = style;
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
  ctx.stroke();
}

/** A filled disc. */
function pbRecallDot(ctx, x, y, radius, rgb, alpha) {
  if (alpha <= 0.01 || radius <= 0) return;
  ctx.fillStyle = pbRecallRgba(rgb, alpha);
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
}

/** A soft round light, strongest in the middle. */
function pbRecallHalo(ctx, x, y, radius, rgb, alpha) {
  if (alpha <= 0.01 || radius <= 0) return;
  const light = ctx.createRadialGradient(x, y, 0, x, y, radius);
  light.addColorStop(0, pbRecallRgba(rgb, alpha * 0.75));
  light.addColorStop(0.45, pbRecallRgba(rgb, alpha * 0.4));
  light.addColorStop(1, pbRecallRgba(rgb, 0));
  ctx.fillStyle = light;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
}

/**
 * Draws the recall at `age` ticks of its `life`: the energy from the ball to the Pokémon and what that turns into, its glow, the flashes.
 * Painted over the scene, not added to it, so that the light stays red over a bright arena (added light washes out to white there).
 * @param {CanvasRenderingContext2D} ctx
 * @param {{x: number, y: number}} ball  the Poké Ball in the trainer's hand
 * @param {object} mon  the fighter being recalled
 */
function pbRecallDraw(ctx, age, life, ball, mon) {
  if (mon.pbRecall) {
    mon.pbRecall.ball = ball; // (only known here: the trainer's hand is where it was drawn)
    age = mon.pbRecall.age; // (the Pokémon's own, so that the light ends where it is)
  }
  const p = age / life, body = pbRecallBody(mon), { glow: red } = PB_RECALL_RGB, white = [255, 255, 255];
  const path = pbRecallPath(ball, body, age, life), head = path[path.length - 1];
  ctx.save();
  // the glow of the light the Pokémon has turned into, on its way to the ball
  const scale = pbRecallScale(p), lit = pbRecallTint(age, life), pull = pbRecallPull(mon);
  if (lit > 0 && scale > 0.05) pbRecallHalo(ctx, body.x + pull.x, body.y + pull.y, Math.max(8, mon.bodyH * 0.95, mon.radius * 1.6) * scale, red, 0.5 * lit);
  if (p < PB_RECALL.drawIn[1]) pbPlasmaBody(ctx, pbRecallLumps(mon, path, age, life), PB_PLASMA_RED, age, mon.scale, pbPlasmaFine(mon));
  if (p < PB_RECALL.shot) { // its head on its way
    pbRecallHalo(ctx, head.x, head.y, 7, red, 0.8);
    pbRecallDot(ctx, head.x, head.y, 2.2, white, 1);
  }
  // the Poké Ball: its button flashes as it fires, and it flashes as the light goes in
  if (p < 0.12) {
    pbRecallHalo(ctx, ball.x, ball.y, 6, red, 1 - p / 0.12);
    pbRecallDot(ctx, ball.x, ball.y, 1.6, white, 1 - p / 0.12);
  }
  if (p >= PB_RECALL.flash) {
    const k = (p - PB_RECALL.flash) / (1 - PB_RECALL.flash);
    pbRecallHalo(ctx, ball.x, ball.y, 15 - 5 * k, red, 1.2 * (1 - k));
    pbRecallHalo(ctx, ball.x, ball.y, 6, white, 1 - k);
    pbRecallDot(ctx, ball.x, ball.y, 2.5 * (1 - k) + 1, white, 1 - k);
  }
  ctx.restore();
}

/** The recall's ticks for the fighter: its size (recallT, above 0 throughout), how far it is (mon.pbRecall) and the light on it, tick by tick. */
function* pbRecallRun(mon, life) {
  try {
    for (let age = 0; age < life; age++) {
      mon.pbRecallTint = pbRecallTint(age, life);
      mon.recallT = Math.max(0.5, 22 * pbRecallScale(age / life) * (mon.pbRecallTint ? 1 - PB_RECALL_LIT_SMALLER : 1));
      mon.pbRecall = { ...mon.pbRecall, p: age / life, age };
      yield;
    }
  } finally {
    delete mon.pbRecallTint;
    delete mon.pbRecall;
  }
}
