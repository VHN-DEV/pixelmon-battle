// Engine patch 127-floragato-moves: Leafage and Magical Leaf (what each shows: prelude.js).

/* -------------------------------------------------------------------------------------------- Leafage, Sprigatito's line */

function* pbFlLeafage(b, user, target, move, { glow }) {
  const GATHERS = 16, FLIES = 7, GAP = 6, SHARES = [0.3, 0.3, 0.4], POURS = FLIES + SHARES.length * GAP, DRIES = 9; // prettier-ignore
  const size = pbFlSize(user), acts = pbFlActsOf(user), leaves = pbFlLeaves(b, 76), whirl = { power: 0 }; // prettier-ignore
  // (from the paw on, `long` px the way `way` points; head, tail: 0..1, how far it has got and how much of it has gone by)
  const stream = { from: null, way: 0, long: 0, head: 0, tail: 0 };
  const halfAt = (u) => size * (5 + 27 * u);
  const on = (u, off) => ({
    x: stream.from.x + Math.cos(stream.way) * stream.long * u - Math.sin(stream.way) * off,
    y: stream.from.y + Math.sin(stream.way) * stream.long * u + Math.cos(stream.way) * off,
  });
  const visuals = [
    ...pbFlWhirls(b, user, whirl, leaves.slice(0, 16), (ctx, at, way, leaf, fx) => pbFlDrawLeaf(ctx, fx, at, way, 11 * size * leaf.size, leaf.n % 3)),
    pbFlVisual(b, {
      layer: 'top',
      draw: (ctx, t, age, fx) => {
        if (whirl.power > 0.02 && !user.hidden)
          for (let n = 0; n < 4; n++) {
            // (glints round it as it gathers power)
            const lit = Math.sin(Math.PI * ((t / 16 + n * 0.37) % 1)), a = n * 1.9 + Math.floor(t / 16 + n * 0.37) * 2.3; // prettier-ignore
            pbFxPieceAt(ctx, fx.spark.glint[0], { x: user.x + Math.cos(a) * 24 * size, y: user.y - user.z - user.bodyH * (0.5 + 0.55 * Math.sin(a)) }, size * 1.3 * lit * whirl.power); // prettier-ignore
          }
        const { from, head, tail } = stream;
        if (!from || tail >= 1) return;
        const end = on(1, 0), POINTS = 16; // prettier-ignore
        // the light they fly in, that thins out at its end: the sheet's two greens
        for (const [share, colour] of [[1, '196, 255, 104'], [0.6, '236, 255, 228']]) {
          const light = ctx.createLinearGradient(from.x, from.y, end.x, end.y);
          light.addColorStop(0, `rgba(${colour}, 0.75)`);
          light.addColorStop(0.65, `rgba(${colour}, 0.5)`);
          light.addColorStop(1, `rgba(${colour}, 0)`);
          ctx.fillStyle = light;
          ctx.beginPath();
          for (let n = 0; n < POINTS * 2; n++) {
            const side = n < POINTS ? 1 : -1, u = pbLmLerp(tail, head, (side > 0 ? n : POINTS * 2 - 1 - n) / (POINTS - 1)); // prettier-ignore
            const at = on(u, side * share * halfAt(u) * Math.sqrt(Math.min(1, (u - tail) * 9)) * (1 + 0.07 * Math.sin(u * 16 - t * 0.8 + side)));
            ctx.lineTo(at.x, at.y);
          }
          ctx.fill();
        }
        glow(ctx, from.x, from.y, 15 * size, [214, 255, 140], 0.7 * (1 - tail));
        for (const leaf of leaves) {
          const u = (leaf.at + t * 0.06 * leaf.turns) % 1;
          if (u < tail || u > head) continue;
          pbFlDrawLeaf(ctx, fx, on(u, leaf.off * halfAt(u) * 1.1), stream.way + 0.7 * Math.sin(t * 0.35 + leaf.at * 40), 11 * size * leaf.size, leaf.n % 3); // prettier-ignore
        }
      },
    }),
  ]; // prettier-ignore
  /** Whether the target stands in the stream: how far along it, and how far beside its middle. */
  const isIn = () => {
    if (!pbLmCanHit(target)) return false;
    const body = pbLmBody(target), dx = body.x - stream.from.x, dy = body.y - stream.from.y, cos = Math.cos(stream.way), sin = Math.sin(stream.way); // prettier-ignore
    const along = dx * cos + dy * sin, r = Math.max(target.radius, target.bodyH / 2); // prettier-ignore
    return along > -r && along < stream.long + r && Math.abs(dy * cos - dx * sin) < halfAt(Math.min(1, Math.max(0, along / stream.long))) + r * 0.8;
  }; // prettier-ignore
  let facing = pbLmAngle(user, target), dealt = 0;
  try {
    b.sfx('leaf', 0.6, user.x, 1.3);
    for (let i = 0; i < GATHERS; i++) {
      facing = pbLmTurnTo(user, target, facing, 0.25);
      acts.whirls(user, i);
      whirl.power = Math.min(1, (i + 1) / 9);
      yield;
    }
    b.threat(user, target, 'proj', {});
    b.sfx('ar35md_leaf_throw', 0.6, user.x, 1.1);
    b.sfx('whirl', 0.5, user.x, 1.4);
    for (let i = 1; i <= POURS + DRIES; i++) {
      if (i <= POURS) facing = pbLmTurnTo(user, target, facing, 0.08);
      user.face(facing);
      acts.casts(user, i);
      stream.from = acts.from(user, facing);
      const body = pbLmBody(target), way = pbLmCanHit(target) ? Math.atan2(body.y - stream.from.y, body.x - stream.from.x) : facing; // prettier-ignore
      if (i === 1) Object.assign(stream, { way, long: Math.hypot(body.x - stream.from.x, body.y - stream.from.y) + Math.max(target.radius, target.bodyH / 2) + 34 * size }); // prettier-ignore
      else if (i <= POURS) stream.way += pbLmWrap(way - stream.way) * 0.08; // (it can be stepped out of)
      stream.head = Math.min(1, i / FLIES);
      stream.tail = Math.max(0, (i - POURS) / DRIES);
      whirl.power = Math.max(0, 1 - i / 6);
      const n = (i - FLIES) / GAP;
      if (n in SHARES && isIn()) {
        const isLast = n === SHARES.length - 1;
        dealt += b.hit(user, target, move, { frac: SHARES[n], kb: isLast ? 1.6 : 0.2, kbAng: facing, hitstop: isLast ? 7 : 2, shake: isLast ? 0.4 : 0.12, fx: 'leaf', stream: !isLast, burst: false, impact: isLast }) || 0; // prettier-ignore
        pbMcScatters(b, body, PB_FL_STOPS.leaf, isLast ? 14 : 5, isLast ? 3.4 : 2.4);
        b.sfx('leaf', isLast ? 0.8 : 0.45, target.x, 1.1 + 0.08 * n);
      }
      yield;
    }
    if (!dealt) b.miss(target, move);
    pbTfRest(user);
    for (let i = 0; i < 8; i++) yield;
  } finally {
    for (const visual of visuals) visual.dead = true;
    user.freezeFrame = null;
  }
}
pbFlLeafage.drawnFlat = true; // (the 2.5D view would show leaves of its own instead)

/* ----------------------------------------------------------------------------------- Magical Leaf, Sprigatito and Floragato */

const PB_FL_MINT = ['#38c480', '#b4ffce', '#ffffff'];

function* pbFlMagicalLeaf(b, user, target, move, { glow }) {
  const GATHERS = 36, FLIES = 16, HITS = 5, GAP = 6, POURS = FLIES + HITS * GAP, DRIES = 14; // prettier-ignore
  const size = pbFlSize(user), acts = pbFlActsOf(user), leaves = pbFlLeaves(b, 130), whirl = { power: 0 }; // prettier-ignore
  const ribbon = { from: null, to: null, head: 0, tail: 0 };
  const halfAt = (u) => size * (9 + 20 * u);
  /** The ribbon at `u`, 0..1, `off` px beside its middle: it rises over its user, and comes down on the target from above. */
  const on = (u, off = 0) => {
    const { from, to } = ribbon, way = Math.atan2(to.y - from.y, to.x - from.x), high = Math.min(78, 34 + Math.hypot(to.x - from.x, to.y - from.y) * 0.3); // prettier-ignore
    const p = [from, { x: from.x - Math.cos(way) * 26, y: from.y - high }, { x: to.x - Math.cos(way) * 14, y: to.y - high * 1.25 }, to], v = 1 - u; // prettier-ignore
    const along = (axis) => v ** 3 * p[0][axis] + 3 * v * v * u * p[1][axis] + 3 * v * u * u * p[2][axis] + u ** 3 * p[3][axis];
    const slope = (axis) => v * v * (p[1][axis] - p[0][axis]) + 2 * v * u * (p[2][axis] - p[1][axis]) + u * u * (p[3][axis] - p[2][axis]);
    const a = Math.atan2(slope('y'), slope('x'));
    return { x: along('x') - Math.sin(a) * off, y: along('y') + Math.cos(a) * off, a };
  };
  const drawLeaf = (ctx, at, way, leaf) => pbMcDrawSliver(ctx, at, way, 15 * size * leaf.size, PB_FL_MINT);
  const visuals = [
    ...pbFlWhirls(b, user, whirl, leaves.slice(0, 26), drawLeaf),
    pbFlVisual(b, {
      layer: 'top',
      draw: (ctx, t) => {
        if (whirl.power > 0.02 && !user.hidden) glow(ctx, user.x, user.y - user.z - user.bodyH / 2, user.bodyH * 0.9, [150, 255, 190], 0.35 * whirl.power);
        const { from, head, tail } = ribbon, POINTS = 22; // prettier-ignore
        if (!from || tail >= 1) return;
        for (const [share, colour] of [[1, 'rgba(90, 226, 150, 0.32)'], [0.62, 'rgba(180, 255, 206, 0.5)'], [0.26, 'rgba(250, 255, 250, 0.8)']]) {
          ctx.fillStyle = colour;
          ctx.beginPath();
          for (let n = 0; n < POINTS * 2; n++) {
            const side = n < POINTS ? 1 : -1, u = pbLmLerp(tail, head, (side > 0 ? n : POINTS * 2 - 1 - n) / (POINTS - 1)); // prettier-ignore
            const at = on(u, side * share * halfAt(u) * (1 + 0.15 * Math.sin(u * 15 - t * 0.6 + side)));
            ctx.lineTo(at.x, at.y);
          }
          ctx.fill();
        }
        for (const leaf of leaves) {
          const u = (leaf.at + t * 0.045 * leaf.turns) % 1;
          if (u < tail || u > head) continue;
          const at = on(u, leaf.off * halfAt(u) * 1.3);
          drawLeaf(ctx, at, at.a + 0.6 * Math.sin(t * 0.3 + leaf.at * 40), leaf);
        }
      },
    }),
  ]; // prettier-ignore
  let facing = pbLmAngle(user, target), dealt = 0;
  try {
    b.sfx('leaf', 0.8, user.x, 1.1);
    b.sfx('whirl', 0.5, user.x, 1.3);
    for (let i = 0; i < GATHERS; i++) {
      facing = pbLmTurnTo(user, target, facing, 0.12);
      acts.whirls(user, i);
      whirl.power = Math.min(1, i / 12);
      if (i % 12 === 6) b.sfx('leaf', 0.4, user.x, 1.4);
      yield;
    }
    b.sfx('og11_jet', 0.4, user.x, 1.5);
    b.threat(user, target, 'proj', {});
    for (let i = 1; i <= POURS + DRIES; i++) {
      const isThere = pbLmCanHit(target), body = pbLmBody(target); // prettier-ignore
      facing = pbLmTurnTo(user, target, facing, 0.2);
      acts.casts(user, i);
      ribbon.from = acts.from(user, facing);
      // (it comes down where the target is: these leaves never miss)
      if (isThere) ribbon.to = ribbon.to ? { x: pbLmLerp(ribbon.to.x, body.x, 0.4), y: pbLmLerp(ribbon.to.y, body.y, 0.4) } : body;
      else ribbon.to ||= { x: user.x + Math.cos(facing) * 90, y: ribbon.from.y + Math.sin(facing) * 90 };
      ribbon.head = Math.min(1, i / FLIES);
      ribbon.tail = Math.max(0, (i - POURS) / DRIES);
      whirl.power = Math.max(0, 1 - i / 10);
      const n = (i - FLIES) / GAP;
      if (n >= 0 && n < HITS && n % 1 === 0 && isThere) {
        const isLast = n === HITS - 1;
        dealt += b.hit(user, target, move, { frac: 1 / HITS, kb: isLast ? 2.2 : 0.3, kbAng: facing, hitstop: isLast ? 10 : 2, shake: isLast ? 0.6 : 0.15, punch: isLast ? 0.14 : 0, fx: 'leaf', stream: !isLast, burst: false, impact: isLast }) || 0; // prettier-ignore
        pbMcScatters(b, body, PB_FL_STOPS.mint, isLast ? 18 : 6, isLast ? 3.6 : 2.4);
        b.sfx('leaf', isLast ? 0.9 : 0.5, target.x, 1.1 + 0.05 * n);
      }
      yield;
    }
    if (!dealt) b.miss(target, move);
    pbTfRest(user);
    for (let i = 0; i < 8; i++) yield;
  } finally {
    for (const visual of visuals) visual.dead = true;
    user.freezeFrame = null;
  }
}
pbFlMagicalLeaf.drawnFlat = true;

/* ------------------------------------------------------------------------------------------------- Leafage, Rowlet's line */

const PB_FL_GLOWING = ['#1f9a50', '#74f59a', '#eaffee'];

function* pbFlRowletsLeafage(b, user, target, move, { glow }) {
  const GATHERS = 22, COUNT = 8, GAP = 3, FLIES = 13, HITS_EVERY = 2; // prettier-ignore
  const size = pbFlSize(user), acts = pbFlActsOf(user), leaves = pbFlLeaves(b, COUNT), whirl = { power: 0 }, long = 34 * size; // prettier-ignore
  const flying = []; // {from, to, side, age}
  const draw = (ctx, at, way, k = 1) => {
    glow(ctx, at.x, at.y, long * 0.9 * k, [110, 255, 150], 0.5);
    pbMcDrawSliver(ctx, at, way, long * k, PB_FL_GLOWING);
  };
  /** A leaf on its way, `u` of it: out to its side, and in on the target. */
  const on = ({ from, to, side }, u) => {
    const out = Math.sin(Math.PI * u) * side * 26, way = Math.atan2(to.y - from.y, to.x - from.x); // prettier-ignore
    return { x: pbLmLerp(from.x, to.x, u) - Math.sin(way) * out, y: pbLmLerp(from.y, to.y, u) + Math.cos(way) * out };
  };
  const visuals = [
    ...pbFlWhirls(b, user, whirl, leaves, (ctx, at, way) => draw(ctx, at, way, whirl.power)),
    pbFlVisual(b, {
      layer: 'top',
      draw: (ctx, t) => {
        if (whirl.power > 0.02 && !user.hidden)
          for (let n = 0; n < 3; n++) {
            // (the wind it whirls up)
            ctx.strokeStyle = `rgba(226, 255, 240, ${0.4 * whirl.power})`;
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.ellipse(user.x, user.y - user.z - user.bodyH * (0.15 + 0.35 * n), (22 + 6 * n) * size * 1.4, (22 + 6 * n) * size * 0.5, 0, t * 0.3 + n * 2, t * 0.3 + n * 2 + 4.2);
            ctx.stroke();
          }
        for (const leaf of flying) {
          const u = leaf.age / FLIES;
          if (u >= 1) continue;
          const at = on(leaf, u), next = on(leaf, u + 0.05); // prettier-ignore
          draw(ctx, at, Math.atan2(next.y - at.y, next.x - at.x));
        }
      },
    }),
  ]; // prettier-ignore
  let facing = pbLmAngle(user, target), dealt = 0;
  try {
    b.sfx('whirl', 0.6, user.x, 1.3);
    for (let i = 0; i < GATHERS; i++) {
      facing = pbLmTurnTo(user, target, facing, 0.25);
      acts.whirls(user, i);
      whirl.power = Math.min(1, (i + 1) / 14);
      yield;
    }
    b.threat(user, target, 'proj', {});
    for (let i = 0; i <= (COUNT - 1) * GAP + FLIES; i++) {
      if (i < COUNT * GAP) facing = pbLmTurnTo(user, target, facing, 0.2);
      acts.casts(user, i);
      whirl.power = Math.max(0, 1 - i / 8);
      if (i % GAP === 0 && flying.length < COUNT) {
        const from = acts.from(user, facing), side = flying.length % 2 ? 1 : -1; // prettier-ignore
        flying.push({ from, to: pbLmCanHit(target) ? pbLmBody(target) : { x: from.x + Math.cos(facing) * 110, y: from.y + Math.sin(facing) * 110 }, side: side * (0.5 + 0.5 * (leaves[flying.length].at)), age: -1 }); // prettier-ignore
        if (side < 0) b.sfx('ar35md_leaf_throw', 0.4, user.x, 1.3 + 0.03 * i);
      }
      flying.forEach((leaf, n) => {
        if (++leaf.age !== FLIES) return;
        const body = pbLmBody(target);
        if (!pbLmCanHit(target) || Math.hypot(body.x - leaf.to.x, body.y - leaf.to.y) > Math.max(target.radius, target.bodyH / 2) + 9) return;
        pbMcScatters(b, leaf.to, PB_FL_STOPS.leaf, 4, 2.4);
        if ((n + 1) % HITS_EVERY) return; // (a pair of them is one blow)
        const isLast = n === COUNT - 1;
        dealt += b.hit(user, target, move, { frac: HITS_EVERY / COUNT, kb: isLast ? 1.5 : 0.2, kbAng: facing, hitstop: isLast ? 7 : 2, shake: isLast ? 0.4 : 0.12, fx: 'leaf', stream: !isLast, burst: false, impact: isLast }) || 0; // prettier-ignore
        b.sfx('ar35md_leaf_cut', isLast ? 0.7 : 0.4, target.x, 1.2 + 0.05 * n);
      });
      yield;
    }
    if (!dealt) b.miss(target, move);
    pbTfRest(user);
    for (let i = 0; i < 8; i++) yield;
  } finally {
    for (const visual of visuals) visual.dead = true;
    user.freezeFrame = null;
  }
}
pbFlRowletsLeafage.drawnFlat = true;
