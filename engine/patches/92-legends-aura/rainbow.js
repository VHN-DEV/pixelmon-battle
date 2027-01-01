// Engine patch 92-legends-aura: Ho-Oh's light. It is gold all over as Ash sees it in the first episode, and "leaves a rainbow behind as it
// flies" (its Pokédex). Light, not fire: nothing licks or flickers, no edge is hard. It stands in golden light before the bow of a rainbow, and
// another lies along the way it has just flown, gone where it hangs still.
const PB_RAINBOW = {
  /** From the outside in, as in the sky. */
  colours: [[255, 84, 76], [255, 156, 52], [255, 232, 84], [80, 222, 124], [76, 150, 255], [164, 100, 255]], // prettier-ignore
  /** Of its radius, `size` times its height at rest and at full power: how strong the gold is so far out, and the bow from its inner to its outer
   *  edge, which is whole down to the first of `ends`, its height as a share of the picture's, and gone at the second. */
  halo: {
    gold: [[0, 0.95], [0.35, 0.6], [0.65, 0.2], [0.9, 0]], // prettier-ignore
    bow: [0.62, 1],
    ends: [0.16, 0.6],
    strong: [0.2, 0.62], // the bow
    size: [0.95, 1.2],
    seen: [0.4, 0.95], // the gold
  },
  trail: { ticks: 75, long: 2, wide: [0.5, 0.7], strong: 0.7, coarse: 4 }, // long, wide (at its body, at the end): times its height
};

/** The golden light and the bow as pictures, painted once. */
const pbRainbowPictures = (() => {
  const R = 96;
  let pictures = null;
  const paint = (ctx, light, stops) => {
    for (const [at, rgb, alpha] of stops) light.addColorStop(at, `rgba(${rgb},${alpha})`);
    ctx.fillStyle = light;
    ctx.fillRect(0, 0, 2 * R, 2 * R);
  };
  return () => {
    if (pictures) return pictures;
    const { halo, colours } = PB_RAINBOW,
      [gold, bow] = [0, 1].map(() => Object.assign(document.createElement('canvas'), { width: 2 * R, height: 2 * R }).getContext('2d')),
      round = () => bow.createRadialGradient(R, R, 0, R, R, R),
      [inner, outer] = halo.bow,
      placeOf = (n) => pbLmLerp(outer, inner, (n + 1) / (colours.length + 1)),
      black = [0, 0, 0];
    paint(gold, round(), halo.gold.map(([at, alpha]) => [at, [255, 210, 84], alpha])); // prettier-ignore
    paint(bow, round(), [[outer, colours[0], 0], ...colours.map((rgb, n) => [placeOf(n), rgb, 1]), [inner, colours.at(-1), 0]]);
    bow.globalCompositeOperation = 'destination-in';
    paint(bow, bow.createLinearGradient(0, 0, 0, 2 * R), [[halo.ends[0], black, 1], [halo.ends[1], black, 0]]); // prettier-ignore
    return (pictures = { gold: gold.canvas, bow: bow.canvas });
  };
})();

const pbHeartOf = (f) => ({ x: f.x, y: f.y - f.z - f.bodyH * 0.5 });

/** Once a tick: where it is, the newest first; it starts anew where it was put somewhere else. */
function pbRainbowStep(f, power) {
  const at = pbHeartOf(f),
    path = (power.path ||= []);
  if (path.length && pbLmDistance(path[0], at) > f.bodyH) path.length = 0;
  path.unshift(at);
  path.length = Math.min(path.length, PB_RAINBOW.trail.ticks);
}

/** The way it has flown, no further back than the rainbow is long (`trail`): points at least 3 px apart, each with the way across. */
function pbRainbowWay(f, path, trail = PB_RAINBOW.trail) {
  const way = [];
  let far = 0;
  for (const at of path) {
    const last = way.at(-1),
      step = last ? pbLmDistance(last, at) : 0;
    if (last && step < 3) continue;
    far += step;
    if (far > trail.long * f.bodyH) break;
    way.push({ ...at, far });
  }
  return way.map((at, n) => {
    const [before, after] = [way[Math.max(0, n - 1)], way[Math.min(way.length - 1, n + 1)]],
      long = pbLmDistance(before, after) || 1;
    return { ...at, across: { x: (before.y - after.y) / long, y: (after.x - before.x) / long } };
  });
}

/** 0 to 1: how plain the rainbow along its way is. */
const pbRainbowSeen = (f, way) => Math.min(1, (way.at(-1)?.far || 0) / f.bodyH);

/** The rainbow (or light of other `colours`) along its way: painted small and shown large, so that its colours run into each other; fainter the
 *  further from it. */
function pbDrawRainbowTrail(ctx, f, power, { colours, trail } = PB_RAINBOW) {
  const way = pbRainbowWay(f, power.path || [], trail),
    far = way.at(-1)?.far || 0,
    seen = pbRainbowSeen(f, way);
  if (seen < 0.2) return;
  const { coarse } = trail,
    half = (f.bodyH * trail.wide[1]) / 2 + coarse,
    left = Math.min(...way.map((at) => at.x)) - half,
    top = Math.min(...way.map((at) => at.y)) - half,
    w = Math.ceil((Math.max(...way.map((at) => at.x)) + half - left) / coarse),
    h = Math.ceil((Math.max(...way.map((at) => at.y)) + half - top) / coarse),
    canvas = (power.trail ||= document.createElement('canvas'));
  Object.assign(canvas, { width: w, height: h });
  const small = canvas.getContext('2d'),
    reach = Math.max(...way.map((at) => pbLmDistance(at, way[0])));
  small.setTransform(1 / coarse, 0, 0, 1 / coarse, -left / coarse, -top / coarse);
  // (its upper side is red, as in the sky, whichever way it flies)
  const upper = way.reduce((sum, { across }) => sum + across.y, 0) < 0 ? 1 : -1;
  colours.forEach((rgb, n) => {
    const light = small.createRadialGradient(way[0].x, way[0].y, 0, way[0].x, way[0].y, reach),
      side = (share) => way.map((at) => pbRainbowEdge(f, at, far, upper * (0.5 - share), trail));
    for (const [at, alpha] of [[0, 1], [0.35, 0.8], [1, 0]]) light.addColorStop(at, `rgba(${rgb},${alpha})`); // prettier-ignore
    small.fillStyle = light;
    small.beginPath();
    for (const { x, y } of [...side(n / colours.length), ...side((n + 1) / colours.length).reverse()]) small.lineTo(x, y);
    small.fill();
  });
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.globalAlpha = trail.strong * seen * (f.alpha ?? 1);
  ctx.drawImage(canvas, left, top, w * coarse, h * coarse);
  ctx.restore();
}

/** A point on the line that runs along its way so far to one side of it: `aside` -0.5 to 0.5 of the rainbow's width there. */
function pbRainbowEdge(f, at, far, aside, trail) {
  const wide = f.bodyH * pbLmLerp(...trail.wide, at.far / far) * aside;
  return { x: at.x + at.across.x * wide, y: at.y + at.across.y * wide };
}

/** What stands round it: its golden light, and the bow behind it, which is gone where the other rainbow lies; brighter with its power. */
function pbDrawRainbowHalo(ctx, f, { k, path = [] }) {
  const { size, seen, strong } = PB_RAINBOW.halo,
    { gold, bow } = pbRainbowPictures(),
    { x, y } = pbHeartOf(f),
    r = f.bodyH * pbLmLerp(...size, k) * (1 + 0.02 * Math.sin(f.b.frame * 0.05)),
    shows = Math.min(1, 3 * k) * (f.alpha ?? 1);
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.globalAlpha = pbLmLerp(...seen, k) * shows;
  ctx.drawImage(gold, x - r, y - r, 2 * r, 2 * r);
  ctx.globalAlpha = pbLmLerp(...strong, k) * shows * (1 - pbRainbowSeen(f, pbRainbowWay(f, path)));
  ctx.drawImage(bow, x - r, y - r, 2 * r, 2 * r);
  ctx.restore();
}
