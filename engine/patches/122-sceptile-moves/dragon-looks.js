// Engine patch 122-sceptile-moves: Dragon Pulse, as the small sheet draws it: light gathers in Sceptile's hand behind it; it flings it up, and
// it becomes a dragon of violet light that goes up in an arc, comes down on the target and bursts.

/** The way each of the sheet's drawings of the dragon heads, to the right (`flies`). */
const PB_SQ_DRAGON_WAYS = [-1.4, -0.85, 0, 0.75, 1];
const PB_SQ_DRAGON_LIGHT = [206, 110, 255];
const PB_SQ_DRAGON_STOPS = [[0, [255, 255, 255], 1], [0.4, [236, 170, 255], 1], [1, [160, 50, 230], 0]]; // prettier-ignore

/** The dragon with its nose at `at`, heading the way `way`: the drawing that comes nearest to it, turned the rest of the way. */
function pbSqDrawDragon(ctx, flies, at, k, way, isLeft) {
  const to = isLeft ? Math.PI - way : way, off = PB_SQ_DRAGON_WAYS.map((own) => pbLmWrap(to - own)); // prettier-ignore
  const n = off.reduce((best, _, i) => (Math.abs(off[i]) < Math.abs(off[best]) ? i : best), 0);
  pbFxPieceAt(ctx, flies[n], at, k, { angle: isLeft ? -off[n] : off[n], flip: isLeft });
}

/** What it bursts into at the target's feet, as large as the target. */
function pbSqDragonBursts(b, target, size) {
  const TICKS = [4, 5, 6, 6], LIFE = 21, at = { x: target.x, y: target.y - target.z + 2 }; // prettier-ignore
  pbSqVisual(b, {
    layer: 'top',
    owner: 'arena',
    life: LIFE,
    draw: (ctx, t, age, { dragon: { bursts } }) => {
      let n = 0;
      for (let left = age; n < 3 && left >= TICKS[n]; n++) left -= TICKS[n];
      pbFxPieceAt(ctx, bursts[n], at, size * (n ? 1 : 0.8 + 0.05 * age), { alpha: (LIFE - age) / 6 });
    },
  });
}

function* pbSqDragonPulse(b, user, target, move, { glow }) {
  const GATHER = 32, SPEED = 7, k = pbSqSize(user); // prettier-ignore
  let from = null, way = 0, far = 1, isLeft = false, flown = 0; // prettier-ignore
  /** How far up the dragon is, `gone` px on its way (less up or down the screen, where it would turn round), and its nose there. */
  const lift = (gone) =>
    gone < far ? Math.min(62, 14 * k + far * 0.34) * (0.35 + 0.65 * Math.abs(Math.cos(way))) * Math.sin((Math.PI * gone) / far) : 0;
  const nose = (gone, p) => ({ x: p.x, y: p.y - lift(gone) });
  yield* pbLmChargedOrb(b, user, target, move, glow, {
    from: () => pbSqWrist(user),
    gather: GATHER,
    radius: 10 * k,
    speed: SPEED,
    stops: PB_SQ_DRAGON_STOPS,
    follow: 22,
    hit: { frac: 1, kb: 2.2, hitstop: 15, shake: 0.95, punch: 0.21, fx: 'dragon', burst: false, impact: true },
    gatherSfx: [['m8sc_drag_charge', 0.85, 1], ['dragon_charge', 0.35, 0.9]],
    fireSfx: [['m8sc_drag_fire', 1, 1], ['m8sc_sub_hum', 0.4, 0.85]],
    onGather: (i) => pbZrHold(user, 'LoosesDragon', i < GATHER - 6 ? Math.floor(i / 6) % 2 : 2),
    hold: () => pbZrHold(user, 'LoosesDragon', 3),
    onFly(p) {
      if (!from) {
        from = pbSqWrist(user);
        way = pbLmAngle(from, pbLmBody(target));
        far = Math.max(1, pbLmDistance(from, pbLmBody(target)) - target.radius);
        isLeft = Math.cos(way) < 0;
      }
      flown++;
      pbZrHold(user, 'LoosesDragon', flown < 4 ? 3 : flown < 14 ? 4 : flown < 19 ? 5 : 6);
      const at = nose(pbLmDistance(from, p), p);
      pbLmInflow(b, at, PB_SQ_DRAGON_STOPS, { near: 1, far: 12 * k, life: 16, size: [1, 2.2] });
      b.addLight(at.x, at.y, 40 * k, PB_SQ_DRAGON_LIGHT, 0.4, 1);
    },
    drawOrb(ctx, p, r, t, { k: grown, flying }) {
      if (!PB_SQ_FX.ready) return;
      const { star, sparks, flies } = PB_SQ_FX.dragon;
      if (!flying) {
        glow(ctx, p.x, p.y, 26 * k * grown, PB_SQ_DRAGON_LIGHT, 0.8);
        pbFxPieceAt(ctx, star[0], p, k * 1.1 * grown, { angle: Math.floor(t / 3) * 0.9 });
        return;
      }
      if (!from) return;
      if (flown < 10) pbFxPieceAt(ctx, flown < 4 ? star[0] : sparks[flown < 7 ? 0 : 1], from, k * 1.2, { flip: isLeft });
      const gone = pbLmDistance(from, p), at = nose(gone, p), next = nose(gone + SPEED, { x: p.x + Math.cos(way) * SPEED, y: p.y + Math.sin(way) * SPEED }); // prettier-ignore
      glow(ctx, at.x, at.y, 34 * k, PB_SQ_DRAGON_LIGHT, 0.6);
      pbSqDrawDragon(ctx, flies, at, k * 1.3 * Math.min(1, 0.45 + flown * 0.09), pbLmAngle(at, next), isLeft);
    },
    onHit() {
      const size = Math.max(k * 1.3, (target.bodyH * 1.25) / 40);
      b.sfx('m8sc_drag_hit', 1, target.x, 0.92);
      b.sfx('skull_impact', 0.3, target.x, 0.82);
      b.flash([214, 150, 255], 0.2, 5);
      pbSqDragonBursts(b, target, size);
      pbLmBurst(b, target, { stops: PB_SQ_DRAGON_STOPS, count: 22, ring: 46, speed: [1.5, 4] });
      for (let n = 0; n < 4; n++) b.decals.crack(target.x, target.y + 1, 14 * size, (n / 4) * Math.PI * 2 + 0.4);
    },
  }); // prettier-ignore
  pbTfRest(user);
}
