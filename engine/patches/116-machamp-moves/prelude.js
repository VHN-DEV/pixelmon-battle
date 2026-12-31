// Engine patch 116-machamp-moves: Machamp's moves drawn with the effects and the poses of XxAlexsmashxX's Smash sheets "Machamp" and
// "Machamp - New movements": the atlas public/assets/fx/machamp-smash.png (tools/sprites/machamp-smash-fx.js) and the extra poses of patch
// 25-sheet-art (tools/sprites/machamp-smash.js). Its Gigantamax form is not on them, and stays as it was.
//
// Each is a look of its own (PB_MH_LOOKS, patch 54) of a move it has, with the move's own name, power, range, cooldown and effects; for
// everybody else the move stays as it was. What the anime's Machamp do goes before the sheets.
//
//   its fists (fist-looks.js)
//     Karate Chop    the edge of its hand draws a great crescent of blue and white light.
//     Cross Chop     two of its arms, crossed, glow white-hot, and cut a golden X into the foe.
//     Dynamic Punch  its four fists catch light; one strikes at the end of a comet.
//     Fire, Ice and Thunder Punch   a wide hook, its fist trailing flames, cold or lightning.
//     Close Combat   golden fists everywhere at once, then an uppercut that draws a golden arc.
//   its strength (strength-looks.js)
//     Focus Energy   it draws itself up in blue light that rises round it.
//     Superpower     it flushes red, and its four arms strike faster than the eye can follow.
//     Smack Down     it heaves a boulder over its head and hurls it; it goes to pieces on the foe.
//   the moves the engine lacked (new-moves.js)
//     Submission     it grips the foe, rolls over and over with it, and slams it down; it hurts itself too.
//     Low Sweep      it drops down and sweeps the foe's legs from under it, whose Speed falls.
//     Vital Throw    it lets the foe come, seizes it, lifts it over its head and throws it behind it. It never misses.
//     (Machop and Machoke have the three too, and Poliwrath Submission, in poses of their own sheets that come close: PB_MT_STAND_INS.)
//   the engine's own playing, acted out in the sheets' poses (acted-looks.js)
//     its other moves; the air it pushes before it as it charges; Focus Punch with a blue arc.
//
// Between its moves it fights up close in the sheets' poses too (basic-attacks.js).

/** The sheets' effects. */
const PB_MH_FX = pbFxAtlas('machamp-smash');
const { visual: pbMhVisual, burst: pbMhBurst } = pbFxDrawnWith(PB_MH_FX);

/** Battle units a pixel of them, so that they are as large beside it as on the sheet (its poses are cut down as much: SCALE, machamp-smash.js). */
const pbMhSize = (f) => f.scale * 0.62;
/** How many times the sheet's size what is `size` px large there is to be, to cover fighter `f`: no more than three times. */
const pbMhCovers = (user, f, size) => Math.min(3, Math.max(pbMhSize(user), (Math.max(f.bodyH, f.radius * 2) * 1.1) / size));

/** What stands in for its poses on others that have its new moves: Machop, Machoke, Poliwrath (pbMtStandIn, patch 54). */
Object.assign(PB_MT_STAND_INS, { GuardArms: ['Idle'], Sprints: ['Walk'], SeizesIt: ['Strike', 'Punch', 'Attack'], RollsUp: ['Hurt', 'Idle'], ThrowsOver: ['Strike', 'Punch', 'Attack'], LowSpin: ['Kick', 'Swing', 'Attack'], Hoists: ['Charge'], ThrowsDown: ['Swing', 'Attack'] }); // prettier-ignore
Object.assign(PB_MT_BLOWS, { SeizesIt: 2, ThrowsOver: 4, LowSpin: 1, ThrowsDown: 1 });

/** The fist it strikes with: the sheets' poses mark it. */
const pbMhFist = (f) => f.pt('rh');
/** Its feet, where the pieces cut with its body are held. */
const pbMhFeet = (f) => ({ x: f.x, y: f.y - f.z });
/** How high its hands are as it holds something up (Hoists). */
const pbMhReach = (f) => 64 * pbMhSize(f);
const pbMhIsLeft = (f) => Math.cos(f.ang) < 0;
/** `across` and `up` px of the sheet from its feet, the way it looks. */
const pbMhAt = (f, across, up) => ({ x: f.x + (pbMhIsLeft(f) ? -1 : 1) * across * pbMhSize(f), y: f.y - f.z - up * pbMhSize(f) });

/** Its four fists as it stands with them drawn back (FistsLit), px of the sheet across and up from its feet. */
const PB_MH_FISTS = [[-23, 43], [-19, 35], [17, 48], [15, 38]]; // prettier-ignore

/** Colours of what flies off its effects: from the first tick of a particle to its last. */
const PB_MH_STOPS = {
  gold: [[0, [255, 255, 244], 1], [0.4, [255, 226, 120], 1], [1, [232, 140, 30], 0]],
  blue: [[0, [255, 255, 255], 1], [0.4, [150, 220, 255], 1], [1, [40, 110, 230], 0]],
  red: [[0, [255, 240, 226], 1], [0.4, [255, 126, 84], 1], [1, [170, 30, 20], 0]],
  stone: [[0, [201, 169, 104], 1], [0.6, [121, 113, 62], 1], [1, [96, 71, 36], 0]],
}; // prettier-ignore

/** The bands of the light its fists and its body burn in (pbDrawFire's `styles`), coolest first. */
const PB_MH_GOLD_LIGHT = [[[222, 128, 24], 0.4], [[246, 176, 56], 0.8], [[255, 214, 104], 1], [[255, 238, 172], 1], [[255, 251, 228], 1], [[255, 255, 255], 1]]; // prettier-ignore
const PB_MH_BLUE_LIGHT = [[[24, 70, 190], 0.3], [[50, 120, 240], 0.5], [[104, 180, 255], 0.65], [[172, 222, 255], 0.75], [[226, 246, 255], 0.85], [[255, 255, 255], 0.9]]; // prettier-ignore

/** A ball of soft light round a fist at `at`, `r` px wide, streaming a little the way `flow` points; `power`: 0..1, how much of it there is. */
function pbMhDrawLight(ctx, at, r, t, power, styles = PB_MH_GOLD_LIGHT, flow = PB_FIRE_UP) {
  if (power <= 0.03 || r <= 0) return;
  pbDrawFire(
    ctx,
    at.x,
    at.y,
    (dx, dy) => 1.5 * pbFireHeat(dx, dy, r, flow, 1.35),
    r * 2,
    t,
    flow,
    0.8,
    1 - Math.min(1, power * 2.5),
    styles,
  );
}

/** Two golden arms of light, crossed at `at`, each `long` long and `thick` thick: white-hot within, as in the anime. */
function pbMhDrawCross(ctx, at, long, thick, alpha) {
  if (alpha <= 0 || long <= 0) return;
  ctx.save();
  ctx.globalAlpha *= Math.min(1, alpha);
  ctx.lineCap = 'round';
  for (const [colour, wide] of [
    ['rgba(255, 176, 48, 0.4)', 2.2],
    ['#ffd76a', 1.5],
    ['#fffbe6', 1],
  ])
    for (const way of [-0.95, -2.19]) {
      const dx = (Math.cos(way) * long) / 2, dy = (Math.sin(way) * long) / 2; // prettier-ignore
      ctx.strokeStyle = colour;
      ctx.lineWidth = thick * wide;
      ctx.beginPath();
      ctx.moveTo(at.x - dx, at.y - dy);
      ctx.lineTo(at.x + dx, at.y + dy);
      ctx.stroke();
    }
  ctx.restore();
}

/** Bits of its boulder fly off `at`, `up` px over the ground; `speed`: how fast. */
function pbMhCrumbles(b, at, up, k, count, speed) {
  const rng = b.vrng, bits = Array.from({ length: count }, (_, n) => ({ n, x: at.x, y: at.y, z: up, vx: rng.range(-1, 1) * speed, vy: rng.range(-0.5, 0.5) * speed, vz: rng.range(0.4, 1.3) * speed, spin: rng.range(-0.25, 0.25) })); // prettier-ignore
  const LASTS = 70;
  pbMhVisual(b, {
    layer: 'depth',
    owner: 'arena',
    life: LASTS,
    y: () => at.y + 4,
    update: () => {
      for (const bit of bits) {
        bit.vz -= 0.22;
        bit.x += bit.vx;
        bit.y += bit.vy;
        bit.z += bit.vz;
        if (bit.z <= 0) Object.assign(bit, { z: 0, vz: bit.vz < -1 ? -0.35 * bit.vz : 0, vx: bit.vx * 0.6, vy: bit.vy * 0.6, spin: bit.spin * 0.6 });
      }
    },
    draw: (ctx, t, age, { rock }) => {
      for (const { n, x, y, z, spin } of bits) pbFxPieceAt(ctx, rock.bits[n % rock.bits.length], { x, y: y - z }, k, { angle: spin * age, alpha: (LASTS - age) / 16 });
    },
  });
} // prettier-ignore

/** Machamp's looks of moves, by the moves' names. */
const PB_MH_LOOKS = {
  'Karate Chop': pbMhKarateChop,
  'Cross Chop': pbMhCrossChop,
  'Dynamic Punch': pbMhDynamicPunch,
  'Fire Punch': pbMhHooks('fire'),
  'Ice Punch': pbMhHooks('ice'),
  'Thunder Punch': pbMhHooks('thunder'),
  'Close Combat': pbMhCloseCombat,
  'Focus Energy': pbMhFocusEnergy,
  Superpower: pbMhSuperpower,
  'Smack Down': pbMhSmackDown,
};
PB_OWN_LOOKS['0068'] = PB_MH_LOOKS;
