// Engine patch 112-own-jaws-and-arms: Crunch, Hammer Arm and Water Gun without a body part of the Pokémon the engine drew them for. Some 340
// Pokémon bit with Brute Bonnet's red cap and its green teeth, out of the head of 66 grew Darmanitan's orange arm, and some 240 wore Buizel's
// orange float as they gathered water. Those keep theirs (Floatzel too); for everybody else, after the anime:
//   Crunch      its fangs flash, and jaws of dark energy, their edges glowing magenta, close on the target (Hydreigon's in EP1235,
//               Krookodile's in EP1017).
//   Hammer Arm  its own arm glows white, with a light-blue edge, and comes down on the target (Ursaring's in EP653, Golurk's in EP1127).
//   Water Gun   just the ball of water before its mouth, and the jet.
// The rules, the times and the poses are the engine's: only what it draws is another (edits.js).

/** Dark wisps, in place of the spores that drift off Brute Bonnet: a particle's colours over its life. */
const PB_OJ_WISPS = [[0, [150, 96, 214], 0], [0.12, [122, 70, 186], 0.6], [0.6, [64, 32, 110], 0.4], [1, [26, 12, 48], 0]]; // prettier-ignore

/** Whether fighter `f` bites with Brute Bonnet's cap, strikes with Darmanitan's arm, or has Buizel's float: its own. */
const pbOjIsCap = (f) => pbFpIs(f, '0986');
const pbOjIsArm = (f) => pbFpIs(f, '0555');
const pbOjIsFloat = (f) => pbFpIs(f, '0418') || pbFpIs(f, '0419');

/** The particles of the battle, `spores` of anybody but Brute Bonnet as dark wisps. */
const pbOjParticles = (fx, user, spores) =>
  pbOjIsCap(user) ? fx : { add: (piece) => fx.add(piece.stops === spores ? { ...piece, stops: PB_OJ_WISPS } : piece) };

/** Its own fangs flash, `power` (0..1) strong. */
function pbOjFangs(ctx, f, power, t, glow) {
  if (power <= 0.03 || f.hidden) return;
  const head = f.pt('head'), s = f.scale * f.sx, x = head.x + Math.cos(f.ang) * 3 * s, y = head.y + Math.sin(f.ang) * 1.5 * s + 2 * s; // prettier-ignore
  const long = (3 + 6 * power) * s * (0.85 + 0.15 * Math.sin(t * 0.7)), thin = 0.9 * s; // prettier-ignore
  glow(ctx, x, y, 15 * s * power, [176, 84, 255], 0.55 * power);
  glow(ctx, x, y, 6 * s * power, [255, 255, 255], 0.7 * power);
  ctx.fillStyle = pbLmRgba([255, 255, 255], power);
  for (const [w, h] of [
    [long, thin],
    [thin, long * 0.8],
  ]) // prettier-ignore
  {
    ctx.beginPath();
    ctx.moveTo(x - w, y);
    ctx.lineTo(x, y - h);
    ctx.lineTo(x + w, y);
    ctx.lineTo(x, y + h);
    ctx.fill();
  }
}

/** How long the six fangs of a jaw are, from its hinge to its tip, by the length of the jaw. */
const PB_OJ_FANGS = [0.13, 0.2, 0.16, 0.2, 0.31, 0.17];

/**
 * The jaws of dark energy.
 * @param {object} jaws  the engine's: jx, jy: their hinge, ja: the way they reach, jL: how far, open: how wide (0..1), a: how opaque
 */
function pbOjJaws(ctx, { jx, jy, ja, jL, open, a }, t, glow) {
  const along = { x: Math.cos(ja), y: Math.sin(ja) * 0.72 }, across = { x: -Math.sin(ja), y: Math.cos(ja) * 0.72 }; // prettier-ignore
  const gap = jL * (0.2 + 0.44 * open), flicker = 0.85 + 0.15 * Math.sin(t * 0.6); // prettier-ignore
  /** The spot `u` jaws' lengths from the hinge, `off` px to side `side` of their middle. */
  const at = (u, off, side) => [jx + along.x * u * jL + across.x * off * side, jy + along.y * u * jL + across.y * off * side];
  /** How far the gum is from the middle there: together at the hinge, wide apart soon after. */
  const gum = (u) => gap * (0.3 + 0.7 * Math.sin(Math.min(1, Math.max(0, u) * 1.7) * Math.PI * 0.5));
  ctx.save();
  glow(ctx, ...at(0.5, 0, 1), jL * 1.4, [160, 56, 236], 0.45 * a);
  ctx.fillStyle = pbLmRgba([12, 3, 24], 0.5 * a);
  ctx.beginPath();
  ctx.ellipse(...at(0.5, 0, 1), jL * 0.52, Math.max(2, gap), Math.atan2(along.y, along.x), 0, Math.PI * 2);
  ctx.fill();
  ctx.lineJoin = 'round';
  for (const side of [-1, 1]) {
    const steps = Array.from({ length: 14 }, (_, i) => i * 0.08);
    ctx.beginPath();
    ctx.moveTo(...at(-0.06, gum(0) * 0.5, side));
    for (const u of steps) ctx.lineTo(...at(u, gum(u) + jL * (0.08 + 0.17 * Math.sin(Math.PI * (0.12 + 0.76 * u))), side));
    for (const u of [...steps].reverse()) ctx.lineTo(...at(u, gum(u), side));
    ctx.closePath();
    ctx.fillStyle = pbLmRgba([22, 6, 40], 0.95 * a);
    ctx.fill();
    for (const [width, colour, alpha] of [
      [5, [168, 40, 255], 0.35],
      [2, [232, 96, 255], 0.95],
    ]) // prettier-ignore
    {
      ctx.strokeStyle = pbLmRgba(colour, alpha * a * flicker);
      ctx.lineWidth = width;
      ctx.stroke();
    }
    for (const [n, long] of PB_OJ_FANGS.entries()) {
      const u = 0.12 + n * 0.165;
      for (const [part, colour] of [
        [1, [186, 120, 255]],
        [0.68, [255, 250, 255]],
      ]) // prettier-ignore
      {
        ctx.fillStyle = pbLmRgba(colour, a);
        ctx.beginPath();
        ctx.moveTo(...at(u - 0.075 * part, gum(u) + 1, side));
        ctx.lineTo(...at(u + 0.03, gum(u) - long * jL * (0.35 + 0.65 * part), side));
        ctx.lineTo(...at(u + 0.075 * part, gum(u) + 1, side));
        ctx.fill();
      }
    }
  }
  ctx.restore();
}

/** The hand it strikes with, the one farther back, and the shoulder of that arm, between hand and head. */
function pbOjHand(user) {
  const back = (p) => (user.x - p.x) * Math.cos(user.ang) + (user.y - p.y) * Math.sin(user.ang), right = user.pt('rh'), left = user.pt('lh'), head = user.pt('head'); // prettier-ignore
  const hand = back(right) >= back(left) ? right : left;
  return { hand, shoulder: { x: pbLmLerp(hand.x, head.x, 0.45), y: pbLmLerp(hand.y, head.y, 0.45) } };
}

/**
 * Where its fist is: its own hand while it gathers its strength; from there up, as far as an arm of its own reaches, and down in the swing the
 * engine has the arm do, out to the spot it strikes.
 * @param {{pbUser: object, pbArm: object}} root  pbArm: the engine's state of the arm (out, added here: how far it is out of the hand, 0..1)
 * @param {{x: number, y: number, gx: number, gy: number}} fist  where the engine has it (gx, gy: the spot on the ground, where it strikes)
 * @param {number} raised  the angle the arm is raised by
 */
function pbOjFistAt({ pbUser: user, pbArm: arm }, fist, raised) {
  arm.out = Math.max(arm.out || 0, Math.min(1, (raised - Math.PI / 2 - 0.1) / 1.05));
  const { hand, shoulder } = pbOjHand(user), reach = 1 - 0.48 * Math.min(1, Math.max(0, raised) / (Math.PI / 2)); // prettier-ignore
  const to = (axis) => pbLmLerp(hand[axis], pbLmLerp(shoulder[axis], fist[axis], reach), arm.out);
  return { ...fist, x: to('x'), y: to('y') };
}

/** Its own arm in white light, from its shoulder to `fist`; `arm`: the engine's state of it (k: how grown it is, sq: how flat it strikes). */
function pbOjArm(ctx, user, fist, arm, t, glow) {
  const { shoulder } = pbOjHand(user), out = arm.out || 0, k = Math.min(1.14, arm.k) * (1 + 0.05 * Math.sin(t * 0.8)); // prettier-ignore
  const r = (3 + 2.2 * out) * Math.min(1.8, Math.max(0.8, user.bodyH / 27)) * k, at = { x: fist.x + arm.jit.x, y: fist.y + arm.jit.y }; // prettier-ignore
  const way = Math.atan2(at.y - shoulder.y, at.x - shoulder.x), long = Math.hypot(at.x - shoulder.x, at.y - shoulder.y) * out; // prettier-ignore
  glow(ctx, at.x, at.y, r * 4.5, [120, 190, 255], 0.6 * Math.min(1, k));
  ctx.save();
  ctx.translate(at.x, at.y);
  ctx.rotate(way);
  ctx.lineCap = 'round';
  // the blue edge, and the white in it
  for (const [wider, colour] of [
    [1.5, [112, 184, 255]],
    [0.4, [206, 232, 255]],
    [-0.8, [255, 255, 255]],
  ]) // prettier-ignore
  {
    const edge = wider * Math.min(1, k);
    ctx.fillStyle = ctx.strokeStyle = pbLmRgba(colour, Math.min(1, k * 1.2));
    if (long > 2) {
      ctx.lineWidth = Math.max(0.5, (r * 0.62 + edge) * 2);
      ctx.beginPath();
      ctx.moveTo(-long, 0);
      ctx.lineTo(-r * 0.5, 0);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.ellipse(0, 0, (r + edge) * arm.sq, (r + edge) / arm.sq, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // its fingers, closed
  ctx.strokeStyle = pbLmRgba([112, 184, 255], 0.9 * out);
  ctx.lineWidth = 0.9;
  for (const finger of [-0.42, 0, 0.42]) {
    ctx.beginPath();
    ctx.moveTo(r * 0.25, finger * r);
    ctx.lineTo(r * 0.85, finger * r * 0.9);
    ctx.stroke();
  }
  ctx.restore();
}
