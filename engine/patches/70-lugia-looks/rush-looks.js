// Engine patch 70-lugia-looks: the moves Lugia flies into the target with, spinning like a drill (what each shows: prelude.js).

/** How far ahead of the middle of its spinning body, in atlas pixels, the shock front sits: round its neck, the head poking through. */
const PB_LS_FRONT_AHEAD = 16;
/** How many ticks it already spins on the spot before it is off: from close by the rush itself is over in a moment. */
const PB_LS_REVS = 8;

/**
 * A rush (pbTfRush) in which its body, seen from above, spins behind a shock front in place of its sprite.
 * @param {object} look  pbTfRush's gather, stand, rush, blow, strike, after; and
 * @param {(fx: object) => object[]} look.front  the front's frames: it opens, two full ones, it breaks up in two
 * @param {number} look.size  how many times the sheet's the front is
 * @param {number[]} look.light  its glow
 * @param {(i: number, at: {x: number, y: number}, way: number) => void} look.trail  what it leaves behind, each tick of the rush
 */
function* pbLsDrill(b, user, target, move, helpers, { front, size, light, stand, trail, strike, ...look }) {
  const k = user.scale, spin = { on: false, at: null, way: 0 };
  const ahead = (at) => ({ x: at.x + Math.cos(spin.way) * PB_LS_FRONT_AHEAD * k, y: at.y + Math.sin(spin.way) * PB_LS_FRONT_AHEAD * k });
  /** Its spinning body in place of its sprite, turned `way`; `i` counts the ticks. */
  const whirl = (i, at, way) => {
    Object.assign(spin, { at, way });
    pbLsHold(user, 'Roll', Math.floor(i / 2) % 4);
    // (the 2.5D view shows no 2D effect of a move it has its own for: there it rolls)
    spin.on = PB_LS_FX.ready && !b.pbIs3DView;
    user.alpha = spin.on ? 0 : 1;
  };
  /** Its sprite is back, and the front breaks up. */
  const stop = () => {
    if (!spin.on) return;
    spin.on = false;
    user.alpha = 1;
    if (PB_LS_FX.ready) pbFxBurst(b, front(PB_LS_FX).slice(-2), ahead(spin.at), { k: k * size, ticks: 5, angle: spin.way, grow: 0.35 });
  };
  try {
    yield* pbTfRush(b, user, target, move, helpers, {
      ...look,
      drawnWith: pbLsVisual,
      sounds: ['dash', 'hyper_loop'],
      stand(i, state) {
        stand(i, state);
        if (i >= look.gather - PB_LS_REVS) whirl(i, pbLmBody(user), pbLmAngle(pbLmBody(user), pbLmBody(target)));
      },
      fly(i) {
        const at = pbLmBody(user);
        whirl(i, at, i ? Math.atan2(at.y - spin.at.y, at.x - spin.at.x) : spin.way); // (as it goes on screen: down, too)
        trail(i, at, spin.way);
      },
      behind: (ctx, t, fx, { power }) => {
        const at = pbLmBody(user);
        helpers.glow(ctx, at.x, at.y, user.bodyH * (0.8 + 0.5 * power), light, 0.5 * power);
      },
      over: (ctx, t, fx, { isFlying }) => {
        if (!spin.on) return;
        const at = pbLmBody(user), frames = front(fx), n = frames.length;
        pbFxPieceAt(ctx, pbFxFrame(pbLsSpinBody(user, fx), t, 2), at, k, { angle: spin.way });
        // (the front opens as it is off)
        pbFxPieceAt(ctx, isFlying ? pbFxFrame(frames.slice(n - 4, n - 2), t, 3) : frames[0], ahead(at), k * size, { angle: spin.way });
      },
      strike(state) {
        stop();
        strike(state, pbLmBody(target));
      },
      leave(i) {
        stop();
        pbLsHold(user, 'Roll', Math.min(3, Math.floor(i / 3)));
      },
    });
  } finally {
    user.alpha = 1;
  }
}

/* ----------------------------------------------------------------------------------------------------------- Dragon Rush */

function* pbLsDragonRush(b, user, target, move, helpers) {
  const k = user.scale, ROAR = 10;
  yield* pbLsDrill(b, user, target, move, helpers, {
    front: (fx) => fx.rush.arc,
    size: 0.85,
    light: [190, 70, 220],
    gather: 30,
    stand: (i, { power }) => {
      if (i === 0) {
        b.sfx('dragon_charge', 0.9, user.x, 0.9);
        b.sfx('roar', 0.6, user.x, 0.8);
      }
      if (i < ROAR) pbLsHold(user, 'Howl', 1 + (Math.floor(i / 3) % 2));
      else pbLsHold(user, 'RiseSpin', 1 + (Math.floor((i - ROAR) / 2) % 8));
      // the violet light it spins up in runs round and up it
      if (i >= ROAR)
        for (let n = 0; n < 3; n++) {
          const a = (i - ROAR) * 0.55 + (n * Math.PI * 2) / 3, r = user.bodyH * 0.45;
          b.fx.add({ x: user.x + Math.cos(a) * r, y: user.y + Math.sin(a) * r * 0.35, z: user.z + user.bodyH * (0.1 + 0.9 * power), vx: -Math.sin(a) * 3, vy: Math.cos(a), life: 14, size: 4, size1: 1, stops: PB_LS_ROSE, shape: 'streak', stretch: 3, glow: 1 });
        }
      for (let n = 0; n < 2; n++) pbLmInflow(b, pbLmBody(user), PB_LS_ROSE, { near: user.bodyH * 0.6, far: user.bodyH * 1.3, size: [1.6, 3.2] });
      b.dimT = Math.max(b.dimT || 0, 0.25 * power);
    },
    rush: { speed: 9, ticks: 44, turn: 0.12, gap: 4 },
    trail: (i, at, way) => {
      const back = 40 * k;
      if (i % 4 === 3 && PB_LS_FX.ready) pbFxBurst(b, PB_LS_FX.rush.arc.slice(-2), { x: at.x - Math.cos(way) * back, y: at.y - Math.sin(way) * back }, { k: k * 0.7, ticks: 5, angle: way, grow: -0.3 });
      for (const side of [-1, 1])
        b.fx.add({ x: at.x - Math.cos(way) * back * 0.6 - Math.sin(way) * side * 14 * k, y: at.y - Math.sin(way) * back * 0.6 + Math.cos(way) * side * 14 * k, vx: -Math.cos(way) * 2, vy: -Math.sin(way) * 2, life: 16, size: 3.4, size1: 0.5, stops: PB_LS_ROSE, shape: 'px', glow: 1 });
      if (i % 2 === 0) helpers.dust(b, user.x, user.y, 2, 1.3);
    },
    blow: { kb: 6, hitstop: 14, shake: 1, punch: 0.25, fx: 'dragon', launch: 2.5, flinch: 0.2 },
    strike: ({ facing }, at) => {
      pbStrikeBurst(b, at.x, at.y, Math.max(34, target.bodyH * 1.2), PB_STRIKE.venom, { spikes: 9 });
      pbLmBurst(b, target, { stops: PB_LS_ROSE, count: 30, ring: 80, speed: [1.5, 5.5], size: [2, 3.6], shape: 'px' });
      helpers.slam(b, target.x, target.y, 1.4, { ang: facing, sfx: false, ringCol: '#f0b8ff' });
      b.flash([240, 190, 255], 0.28, 6);
      b.sfx('skull_impact', 1, target.x, 0.8);
      b.sfx('roar', 0.5, user.x, 1);
    },
    after: () => {},
  });
}

/* ------------------------------------------------------------------------------------------------------------ Brave Bird */

function* pbLsBraveBird(b, user, target, move, helpers) {
  const k = user.scale, height = user.z, GATHER = 30, CLIMBS = 16;
  const blueFire = (at, way, count, how) => pbTfPuffs(b, at, way, count, { fire: 'blue', stops: PB_TF_STOPS.blue, layer: 'ground', ...how });
  yield* pbLsDrill(b, user, target, move, helpers, {
    front: (fx) => fx.spin.front.slice(1), // (without the first: it is there at once)
    size: 0.85,
    light: [70, 160, 255],
    gather: GATHER,
    stand: (i, { power }) => {
      user.scripted = true;
      user.z = height + 42 * pbLmEaseOut((i + 1) / GATHER);
      if (i < CLIMBS) pbLsHold(user, 'Flap', Math.floor(i / 2.4) % 4);
      else pbLsHold(user, 'RiseSpin', 1 + (Math.floor((i - CLIMBS) / 3) % 2)); // its wings folded round it
      if (i % 9 === 0 && i < CLIMBS) {
        b.sfx('wing_flap', 0.9, user.x, 0.9);
        helpers.dust(b, user.x, user.y, 8, 1.6);
      }
      if (i === CLIMBS) {
        b.sfx('fire_charge', 0.7, user.x, 0.8);
        b.sfx('screech', 0.6, user.x, 0.8);
      }
      if (i >= CLIMBS) blueFire(pbLmBody(user), -Math.PI / 2, 3, { spread: user.bodyH * 0.4, size: [4, 7] });
      pbLmInflow(b, pbLmBody(user), PB_TF_STOPS.blue, { near: user.bodyH * 0.6, far: user.bodyH * 1.2, size: [1.6, 3] });
      b.dimT = Math.max(b.dimT || 0, 0.15 * power);
    },
    rush: { speed: 9.5, ticks: 38, turn: 0.15, gap: 2 },
    trail: (i, at, way) => {
      // the fire streams off its flanks and burns on behind it
      for (const side of [-1, 0, 1]) {
        const back = (side ? 8 : 34) * k, off = side * 17 * k;
        blueFire({ x: at.x - Math.cos(way) * back - Math.sin(way) * off, y: at.y - Math.sin(way) * back + Math.cos(way) * off }, way + Math.PI, 3, { speed: 2.6, spread: 4 * k, size: [5, 9], life: [10, 18] });
      }
      if (user.z < 20 && i % 2 === 0) helpers.dust(b, user.x, user.y, 2, 1.4);
    },
    blow: { kb: 6, hitstop: 14, shake: 1, punch: 0.22, fx: 'wind', launch: 3 },
    strike: ({ facing }, at) => {
      blueFire(at, facing, 22, { speed: 2.4, spread: 16, size: [4, 8], life: [14, 26], layer: 'top' });
      pbLmBurst(b, target, { stops: PB_TF_STOPS.blue, count: 26, ring: 80, speed: [1.5, 5.5], size: [1.8, 3.2], shape: 'px', flash: [190, 230, 255] });
      helpers.slam(b, target.x, target.y, 1.5, { ang: facing, sfx: false, chunks: 10 });
      b.decals.crater(target.x, target.y + 1, 14);
      b.sfx('mf4_crash', 0.9, target.x, 0.85);
      b.sfx('skull_impact', 0.8, target.x, 0.9);
    },
    after: (dealt) => pbTfRecoil(b, user, dealt),
  });
}
