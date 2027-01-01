// Engine patch 92-legends-aura: the spirits of Sinnoh's lakes: Uxie, Mesprit and Azelf, knowledge, emotion and willpower. What is drawn for no
// one else, and their looks (looks.js has the others').

/** As over the lake each of them sleeps in, rings run out under it wherever it floats; they are smaller than what they stir. */
function pbDrawAuraRipples(ctx, f, { power: { k } }, rgb) {
  const LASTS = 90,
    many = 3,
    reach = Math.max(20, f.bodyH) * pbLmLerp(0.9, 2, pbAuraSurge(k));
  if (!pbFloorAt(f.b, f.x, f.y)) return;
  ctx.save();
  ctx.translate(Math.round(f.x), Math.round(f.y));
  ctx.scale(1, 0.46);
  for (let n = 0; n < many; n++) {
    const u = (f.b.frame / LASTS + n / many) % 1;
    for (const [wide, colour, alpha] of [
      [2.6, rgb, 0.4],
      [1, [255, 255, 255], 0.55],
    ]) {
      // prettier-ignore
      Object.assign(ctx, { strokeStyle: `rgb(${colour})`, lineWidth: wide, globalAlpha: alpha * Math.sin(Math.PI * u ** 0.6) * Math.min(1, 1.6 * k) * (f.alpha ?? 1) }); // prettier-ignore
      ctx.beginPath();
      ctx.arc(0, 0, reach * (0.15 + 0.85 * u), 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** In a move the lights of all three circle it, yellow, pink and blue, for they are one being, and a thread of light joins them. */
const PB_LAKE_LIGHTS = [[255, 226, 70], [255, 130, 200], [90, 190, 255]]; // prettier-ignore
function pbDrawLakeLights(ctx, f, { power }, glow, isFront) {
  const surge = pbAuraSurge(power.k),
    turned = pbAuraTurned(power, [0.01, 0.07], isFront),
    r = Math.max(20, f.bodyH) * surge;
  if (!surge) return;
  const middle = f.y - f.z - f.bodyH * 0.5,
    lights = PB_LAKE_LIGHTS.map((rgb, n) => {
      const turn = turned + (n / 3) * Math.PI * 2;
      return { rgb, depth: Math.sin(turn), x: f.x + Math.cos(turn) * r, y: middle + Math.sin(turn) * r * 0.42 };
    });
  ctx.save();
  if (!isFront) {
    Object.assign(ctx, { globalAlpha: 0.5 * surge * (f.alpha ?? 1), strokeStyle: '#fff', lineWidth: 1 });
    ctx.beginPath();
    for (const { x, y } of lights) ctx.lineTo(x, y);
    ctx.closePath();
    ctx.stroke();
  }
  for (const { rgb, depth, x, y } of lights) {
    if (depth > 0 !== isFront) continue;
    glow(ctx, x, y, 8, rgb, 0.8 * surge * (f.alpha ?? 1));
    ctx.globalAlpha = surge * (f.alpha ?? 1);
    for (const [colour, size] of [
      [`rgb(${rgb})`, 2],
      ['#fff', 1],
    ]) {
      // prettier-ignore
      ctx.fillStyle = colour;
      ctx.beginPath();
      ctx.arc(x, y, size, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

/** `fire`: the light of its mind (pbMindFire). The gem on its brow and those on its tails shine red, and blaze in a move. */
const pbLakeLook = (fire) => {
  const motes = pbAuraGlitter(fire.light);
  return {
    gems: { colours: new Set(['255,63,0']), least: 1 },
    behind(ctx, f, now, shown, glow) {
      shown.power.reach = 2 * Math.max(20, f.bodyH); // (wider than its card in 2.5D)
      pbDrawAuraRipples(ctx, f, shown, fire.light);
      pbAuraLight(ctx, f, shown.power, glow, fire.light, 0.6);
      // (soft light, as round Latias)
      pbDrawAuraStream(ctx, f, now, shown, fire.shades, { up: -1, length: [7, 14], hot: [0.3, 0.85], pace: 0.5, sway: 1.5, rough: 0.35, seen: [-0.5, 1] }); // prettier-ignore
      pbDrawLakeLights(ctx, f, shown, glow, false);
    },
    before(ctx, f, now, shown, glow) {
      pbDrawAuraLights(ctx, f, now, pbAuraGemsIn(shown, [255, 70, 30]), glow);
      pbDrawLakeLights(ctx, f, shown, glow, true);
    },
    sheds: (f, now, shown) =>
      pbAuraSheds(f, now, shown, 10, (at, u) => ({ ...pbCrystal(shown.power, at, u), vy: -0.15 - 0.2 * u, stops: motes }), 'outline'),
  };
};
const PB_LAKE_YELLOW = pbMindFire([255, 176, 0], [255, 218, 60], [255, 246, 190]);

Object.assign(PB_AURA_LOOKS, {
  '0480': pbLakeLook(PB_LAKE_YELLOW),
  '0481': pbLakeLook(PB_MIND_PINK),
  '0482': pbLakeLook(PB_MIND_SKY),
});
