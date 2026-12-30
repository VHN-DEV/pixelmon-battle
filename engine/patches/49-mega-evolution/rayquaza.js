// Engine patch 49-mega-evolution: Rayquaza's Mega Evolution, as in the second Mega Evolution special of the anime. No trainer calls it and
// no strand ties it to a Key Stone: its power is that of the meteorites in its own body. It throws its head back and roars at the sky, its
// body shines from within, streams of pale golden light burst out of it, sweep round it in wide loops and close in on it, and in them it
// turns into light. From there on it goes as every other one (pbMegaEvolution, prelude.js).

/** The streams: where round it each begins (radians), how far round it goes and how wide, how open its loops are seen (0: from the side) and
 *  how they lean, and from where to where it climbs, in heights of the body below (+) and above its middle. No two are alike. */
const PB_RAYQUAZA_STREAMS = [
  { from: 0.4, round: 5.6, wide: 1.05, open: 0.5, leans: 0.16, low: 0.12, high: -0.3 },
  { from: 2.7, round: 6.6, wide: 0.72, open: 0.62, leans: -0.34, low: 0.1, high: -0.45 },
  { from: 4.6, round: 5, wide: 0.88, open: 0.36, leans: -0.1, low: -0.2, high: -0.6 },
];

/** Its power breaking out `now` ticks into the link: the streams round the body `tall` high about `at`, those before it (`isFront`) or behind
 *  it, in pixels as large as the sprite's (`grain`). */
function pbDrawRayquazaStreams(ctx, at, tall, grain, now, t, isFront) {
  const { meet, pull } = PB_MEGA_LINK,
    out = pbMegaEase(now / meet), // how much of each has come out of the body
    drawnIn = pbMegaPart(now, pull, PB_MEGA_TICKS.link) ** 1.5,
    size = tall * pbLmLerp(1, 0.34, drawnIn),
    sheet = pbLightSheet(...[at.x - size * 1.4, at.y - size * 1.6, at.x + size * 1.4, at.y + size].map((edge) => edge / grain));
  for (const [i, { from, round, wide, open, leans, low, high }] of PB_RAYQUAZA_STREAMS.entries()) {
    const steps = Math.ceil((size * wide * round) / grain);
    for (let n = 0; n <= steps * out; n++) {
      const u = n / steps,
        angle = from + u * round - t * 0.06,
        depth = Math.sin(angle);
      if (depth > 0 !== isFront) continue;
      const far = size * wide * (0.45 + 0.55 * Math.sin(Math.PI * u)) * (1 + 0.1 * Math.sin(u * 11 + t * 0.09 + i * 2)),
        x = (at.x + Math.cos(angle) * far) / grain,
        y = (at.y + size * pbLmLerp(low, high, u) + (depth * open + Math.cos(angle) * leans) * far) / grain,
        // thick where it comes near, thin at its ends
        r = (1.9 + 0.6 * depth) * Math.min(1, (steps * out - n) / 40, 0.1 + n / 40);
      sheet.dot(x, y, r);
      // sparks fly off it
      const spark = pbLmNoise(n * 3.1 + i * 57 + Math.floor(t / 3) * 7.7);
      if (spark > 0.76) sheet.stamp(x + (pbLmNoise(n + i * 91) - 0.5) * 18, y + (pbLmNoise(n * 1.7 + i * 33) - 0.5) * 18, 0, spark > 0.9 ? 5 : 3);
    }
  }
  ctx.save();
  ctx.scale(grain, grain);
  sheet.draw(ctx, PB_MEGA_STARLIGHT);
  ctx.restore();
}
