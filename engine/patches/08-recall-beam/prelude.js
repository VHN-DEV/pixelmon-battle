// Engine patch 08-recall-beam: the red beam that calls a Pokémon back into its Poké Ball, as in the anime.
//
// The engine's own recall (Hz for a switch, hw0 in the story's scripted battles) drew a thin straight line from the trainer's ball
// to the Pokémon, which stayed red at full size for the whole recall and then vanished at once. This one plays it as the anime does:
//   1. shot     the ball's button flashes and the beam leaps out, not straight: its head snakes its way to the Pokémon
//   2. contact  as the head touches the Pokémon the beam snaps straight (a last wobble) and stays straight; red and white light runs
//               from there over the whole Pokémon, white-hot where it has just got to, until only its shape is left
//   3. draw-in  sparks of that light run down the beam to the ball; the shape is drawn in along the beam, shrinking, the last of it a
//               ball of light, and the beam follows it in
//   4. close    the light goes into the ball, which flashes
// The recall's length and rules stay the engine's own (22 ticks, 15 fast, 16 in the story's battles): only its look changes.
// The engine draws a Pokémon being recalled at recallT / 22 of its size, in the light pbRecallLight paints on it; here recallT follows
// pbRecallScale instead of staying at its start value. It stays above 0 until the recall ends, as the engine's checks of
// recallT > 0 (no thinking, no guarding, no being aimed at) need. The edits (edits.js) also draw it on its way to the ball (pbRecallPull).

/** The phases, as fractions of the recall's length. */
const PB_RECALL = {
  shot: 0.2, // the beam's head reaches the Pokémon
  cover: [0.2, 0.42], // the light runs over it, from the side the beam touched
  shrink: [0.48, 0.76], // its shape shrinks to a point
  sparks: [0.3, 0.72], // sparks run down the beam
  drawIn: [0.48, 0.84], // on its way down the beam into the Poké Ball
  orb: 0.64, // the ball of light it ends as shows
  flash: 0.82, // the Poké Ball's closing flash, to the end
};

/** The beam's snaking on its way out, in the battle's units: side to side reach, wavelength, and how fast it ripples (radians a tick). */
const PB_RECALL_WAVE = { reach: 5, length: 30, ripple: 1.2 };

/** Colours [r, g, b]: the red light's outer glow, its body, its white-hot core. */
const PB_RECALL_RGB = { glow: [255, 36, 36], body: [255, 52, 46], core: [255, 232, 222] };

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

/** What is drawn next on ctx, a shape of light, glows close round its edge, which sets it off from any ground. */
function pbRecallGlow(ctx, rgb, strength) {
  const { a, b } = ctx.getTransform();
  ctx.shadowColor = pbRecallRgba(rgb, strength);
  ctx.shadowBlur = 5 * Math.hypot(a, b); // (in the canvas's own px, whatever its scale)
}

/**
 * The light on a Pokémon being recalled, as the engine's tint [r, g, b], painted over its shape (pbPaint) in red and white: a white-hot
 * edge runs over it from the side of the ball; behind it its shape is red, and nearly white in the middle.
 */
function pbRecallLight(mon) {
  const { body: red, core } = PB_RECALL_RGB, light = [...red], { p = 1, ball } = mon.pbRecall || {};
  if (!ball) return light;
  const [from, to] = PB_RECALL.cover, covered = pbRecallClamp((p - from) / (to - from)), body = pbRecallBody(mon);
  light.pbGlow = PB_RECALL_RGB.glow;
  const away = Math.hypot(ball.x - body.x, ball.y - body.y) || 1, toX = (ball.x - body.x) / away, toY = (ball.y - body.y) / away;
  /** @param {{x: number, y: number}} feet  in the sheet's frame, px */
  light.pbPaint = (ctx, feet, strength) => {
    const x = feet.x, y = feet.y - (mon.bodyH * 0.5) / mon.scale, reach = (Math.max(mon.bodyH * 0.5, mon.radius) * 1.3) / mon.scale;
    if (covered >= 1) {
      const whole = ctx.createRadialGradient(x, y, 0, x, y, reach);
      whole.addColorStop(0, pbRecallRgba(core, strength));
      whole.addColorStop(0.45, pbRecallRgba([255, 158, 146], strength));
      whole.addColorStop(0.95, pbRecallRgba(red, strength));
      return whole;
    }
    const edge = ctx.createLinearGradient(x + toX * reach, y + toY * reach, x - toX * reach, y - toY * reach);
    edge.addColorStop(0, pbRecallRgba(red, strength));
    edge.addColorStop(Math.max(0, covered - 0.35), pbRecallRgba(red, strength));
    edge.addColorStop(covered, pbRecallRgba([255, 255, 255], strength));
    edge.addColorStop(Math.min(1, covered + 0.06), pbRecallRgba(red, 0));
    return edge;
  };
  return light;
}

/**
 * The beam as a line of points from the Poké Ball, at `age` ticks into a recall `life` ticks long.
 * On the way out its head (a fraction of the way along) snakes side to side, the ripple tied to the head; once it touches, the beam
 * is held at both ends and its snaking dies away in a damped wobble. While the Pokémon is drawn in, the beam ends at it.
 * @param {{x: number, y: number}} from  the Poké Ball
 * @param {{x: number, y: number}} to  the middle of the Pokémon
 * @returns {{x: number, y: number}[]}
 */
function pbRecallPath(from, to, age, life) {
  const p = age / life, length = Math.hypot(to.x - from.x, to.y - from.y) || 1;
  const ux = (to.x - from.x) / length, uy = (to.y - from.y) / length; // along the beam, and -uy, ux across it
  const flying = p < PB_RECALL.shot;
  const head = flying ? pbRecallEaseOut(p / PB_RECALL.shot) : 1;
  const end = Math.min(head, pbRecallEnd(p));
  const sinceContact = (p - PB_RECALL.shot) * life; // ticks
  const { reach, length: wavelength, ripple } = PB_RECALL_WAVE;
  const steps = Math.max(8, Math.ceil((length * end) / 1.5)), points = [];
  for (let i = 0; i <= steps; i++) {
    const u = (end * i) / steps, back = (head - u) * length; // back: its distance behind the head
    const wave = Math.sin((2 * Math.PI * back) / wavelength + age * ripple) + 0.18 * Math.sin((4.6 * Math.PI * back) / wavelength + age * ripple * 1.7 + 1);
    const side = flying
      ? reach * Math.sin((Math.PI / 2) * (head ? u / head : 0)) * wave
      : reach * Math.sin(Math.PI * u) * Math.exp(-sinceContact / 1.2) * Math.cos(sinceContact * 1.8) * wave;
    points.push({ x: from.x + ux * u * length - uy * side, y: from.y + uy * u * length + ux * side });
  }
  return points;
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
 * Draws the recall at `age` ticks of its `life`: the beam, the light round the Pokémon, the sparks, the ball of light, the flashes.
 * Painted over the scene, not added to it, so that the light stays red over a bright arena (added light washes out to white there).
 * @param {CanvasRenderingContext2D} ctx
 * @param {{x: number, y: number}} ball  the Poké Ball in the trainer's hand
 * @param {object} mon  the fighter being recalled
 */
function pbRecallDraw(ctx, frame, age, life, ball, mon) {
  if (mon.pbRecall) {
    mon.pbRecall.ball = ball; // (only known here: the trainer's hand is where it was drawn)
    age = mon.pbRecall.p * life; // (the Pokémon's own, so that the beam ends where it is)
  }
  const p = age / life, body = pbRecallBody(mon), { glow: red, body: bodyRgb, core } = PB_RECALL_RGB, white = [255, 255, 255];
  const points = pbRecallPath(ball, body, age, life), head = points[points.length - 1];
  const shimmer = 0.88 + 0.12 * Math.sin(frame * 1.3);
  ctx.save();
  ctx.lineCap = ctx.lineJoin = 'round';
  if (p < PB_RECALL.flash) {
    pbRecallStroke(ctx, points, 7, pbRecallRgba(red, 0.3 * shimmer));
    pbRecallStroke(ctx, points, 3.4, pbRecallRgba(bodyRgb, 0.95));
    pbRecallStroke(ctx, points, 1.5, pbRecallRgba(core, shimmer));
  }
  const contact = (p - PB_RECALL.shot) * life; // ticks since the beam touched
  if (contact < 0) { // the beam's head on its way
    pbRecallHalo(ctx, head.x, head.y, 5, red, 0.8);
    pbRecallDot(ctx, head.x, head.y, 1.4, white, 1);
  }
  // the glow of the light the Pokémon has turned into, on its way to the ball
  const scale = pbRecallScale(p), lit = pbRecallTint(age, life);
  if (lit > 0 && scale > 0.05) pbRecallHalo(ctx, head.x, head.y, Math.max(8, mon.bodyH * 0.95, mon.radius * 1.6) * scale, red, 0.5 * lit);
  // sparks running down the beam to the ball
  const [sparksFrom, sparksTo] = PB_RECALL.sparks;
  if (p > sparksFrom && p < sparksTo)
    for (let i = 0; i < 5; i++) {
      const u = 1 - ((age * 0.12 + i / 5) % 1), at = points[Math.round(u * (points.length - 1))];
      pbRecallDot(ctx, at.x, at.y, 1.3, core, Math.sin(Math.PI * u));
    }
  // the ball of light it ends as
  if (p >= PB_RECALL.orb && p < PB_RECALL.drawIn[1]) {
    pbRecallHalo(ctx, head.x, head.y, 8, red, 0.8);
    pbRecallDot(ctx, head.x, head.y, 3.2, bodyRgb, 1);
    pbRecallDot(ctx, head.x, head.y, 1.6, white, 1);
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
      mon.pbRecall = { ...mon.pbRecall, p: age / life };
      yield;
    }
  } finally {
    delete mon.pbRecallTint;
    delete mon.pbRecall;
  }
}
