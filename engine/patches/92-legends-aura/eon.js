// Engine patch 92-legends-aura: Latias and Latios. Their down is like glass and bends the light, which is how they hide from sight; they fly
// faster than a jet, and their minds are one. What is drawn for no one else, and their looks (looks.js has the others').

/** Light breaks in its down: a band of all the colours slides over its body, now and then at rest, one after the other in a move. Moved on by
 *  pbAuraTurned. */
function pbDrawAuraPrism(ctx, f, now, { power, row, frame }) {
  const WIDE = 0.75, // of its height
    { w, h } = frame,
    tall = f.bodyH / f.scale,
    at = (power.turned % 1) * 3 - 1,
    canvas = (power.prism ||= document.createElement('canvas')),
    small = canvas.getContext('2d');
  if (at < -WIDE || at > 1 + WIDE) return;
  Object.assign(canvas, { width: w, height: h });
  // it lies aslant, as the light falls
  const left = w / 2 + (at - 0.5) * tall * 1.5,
    band = small.createLinearGradient(left - tall * WIDE * 0.5, h / 2, left + tall * WIDE * 0.5, h / 2 + tall * 0.4);
  PB_SPECTRUM.forEach((rgb, n) => {
    const u = (n + 1) / (PB_SPECTRUM.length + 1);
    band.addColorStop(u, `rgba(${rgb.map((part) => Math.round(pbLmLerp(part, 255, 0.35)))},${Math.sin(Math.PI * u)})`);
  });
  for (const [u, rgb] of [[0, PB_SPECTRUM[0]], [1, PB_SPECTRUM.at(-1)]]) band.addColorStop(u, `rgba(${rgb},0)`); // prettier-ignore
  small.fillStyle = band;
  small.fillRect(0, 0, w, h);
  small.globalCompositeOperation = 'destination-in';
  small.drawImage(pbAuraLitPicture(frame, [255, 255, 255]), 0, 0);
  pbOnSprite(ctx, now, row, () => {
    ctx.globalAlpha = (f.alpha ?? 1) * 0.6 * Math.min(1, 2 * power.k);
    ctx.drawImage(canvas, -PB_AURA.pad, -PB_AURA.pad);
  });
}

/** All of the two but their outlines: the white, then Latias's red, Latios's blue and their Megas' violet, normal and shiny. */
const PB_EON_DOWN = new Set([
  ...['255,255,255', '215,223,223', '222,222,222', '175,183,191', '180,187,193', '127,143,151', '148,140,148', '71,103,111'],
  ...['159,0,0', '215,63,0', '255,135,95', '197,119,14', '250,162,19', '255,231,28'],
  ...['31,159,231', '0,103,183', '127,207,255', '74,189,156', '26,147,111', '121,242,209'],
  ...['113,112,214', '75,62,165', '40,26,136', '166,156,235', '120,172,8', '89,125,2', '51,87,1', '165,206,44'],
]);
/** A colour of the spectrum for each bit of down that comes off it. */
const PB_DOWN_GLINTS = PB_SPECTRUM.map((rgb) => pbAuraGlitter(rgb.map((part) => pbLmLerp(part, 255, 0.3))));

/** `fire`, `shinyFire`: the power of its mind (pbMindFire); the way it flew shines in the same colour, `long` times its height. */
const pbEonLook = (fire, shinyFire, long) => {
  const trailOf = ({ light }) => ({
      colours: [
        light,
        light.map((part) => pbLmLerp(part, 255, 0.55)),
        [255, 255, 255],
        light.map((part) => pbLmLerp(part, 255, 0.55)),
        light,
      ],
      trail: { ...PB_RAINBOW.trail, long, wide: [0.34, 0.1], strong: 0.5 },
    }),
    [trail, shinyTrail] = [fire, shinyFire].map(trailOf);
  return {
    reach: 0, // (light, not warmth)
    gleams: PB_EON_DOWN,
    behind(ctx, f, now, shown, glow) {
      shown.power.reach = f.bodyH * long; // (its card in 2.5D is as wide)
      pbDrawRainbowTrail(ctx, f, shown.power, f.rkShiny ? shinyTrail : trail);
      pbAuraTurned(shown.power, [-0.002, 0.016], false);
      // soft light round it, not licking flames: a red Latias would seem to burn
      const { shades, light } = f.rkShiny ? shinyFire : fire;
      pbAuraLight(ctx, f, shown.power, glow, light, 0.5);
      pbDrawAuraStream(ctx, f, now, shown, shades, { up: -1, length: [7, 13], hot: [0.35, 0.85], pace: 0.5, sway: 1.5, rough: 0.35, seen: [-0.5, 1] }); // prettier-ignore
    },
    before: pbDrawAuraPrism,
    sheds(f, now, shown) {
      pbRainbowStep(f, shown.power);
      pbAuraSheds(
        f,
        now,
        shown,
        8,
        (at, u) => ({
          ...pbCrystal(shown.power, at, u),
          size: 0.8 + 0.7 * u,
          stops: PB_DOWN_GLINTS[Math.floor(u * PB_DOWN_GLINTS.length)],
        }),
        'outline',
      );
    },
  };
};
const PB_MIND_RED = pbMindFire([255, 48, 96], [255, 120, 156], [255, 216, 228]),
  PB_MIND_GOLD = pbMindFire([255, 150, 20], [255, 196, 70], [255, 240, 190]),
  PB_MIND_GREEN = pbMindFire([20, 190, 130], [84, 226, 176], [212, 255, 238]),
  PB_MIND_VIOLET = pbMindFire([104, 64, 255], [156, 126, 255], [226, 216, 255]),
  PB_MIND_LIME = pbMindFire([110, 190, 10], [168, 226, 60], [236, 255, 196]);

Object.assign(PB_AURA_LOOKS, {
  '0380': pbEonLook(PB_MIND_RED, PB_MIND_GOLD, 2.4),
  '0380-0001': pbEonLook(PB_MIND_VIOLET, PB_MIND_LIME, 2.4),
  '0381': pbEonLook(PB_MIND_BLUE, PB_MIND_GREEN, 3.2),
  '0381-0001': pbEonLook(PB_MIND_VIOLET, PB_MIND_LIME, 3.2),
});
