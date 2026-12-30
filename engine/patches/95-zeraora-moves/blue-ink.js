// Engine patch 95-zeraora-moves: what the engine draws yellow of Zeraora's lightning is drawn in its own blue: Shock Wave, Rising Voltage,
// Electric Terrain and the ground that is electric after it (edits.js). They play as the engine has them; only the colours are others.
// The 2.5D and 3D views have effects of their own of most electric moves: they ask the move for its colours too (`pbTint`, patch 54).

/** Yellow, from orange to yellow green, as the blue that is as light and as strong; any other colour, brown dust too, as it is. [r, g, b] */
function pbZeBlue(rgb) {
  const [low, mid, high] = rgb.slice(0, 3).sort((a, b) => a - b),
    isYellow = rgb[2] === low && mid >= 0.55 * high && (mid - low > 0.35 * high || high > 240);
  return isYellow ? [low, mid, high] : rgb;
}

/** ... a colour of the canvas: '#rrggbb' or 'rgba(r,g,b,a)'. */
const pbZeBlueStyle = (style) =>
  typeof style !== 'string'
    ? style // (a gradient, whose colours are blue already)
    : style
        .replace(/^#([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i, (_, ...hex) => `rgb(${pbZeBlue(hex.slice(0, 3).map((part) => parseInt(part, 16)))})`)
        .replace(/^(rgba?\()\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/, (_, name, ...rgb) => name + pbZeBlue(rgb.slice(0, 3).map(Number)));

/** ... a picture: the engine's soft lights are pictures, one for each colour. */
const pbZeBluePictures = new WeakMap();
function pbZeBluePicture(picture) {
  let blue = pbZeBluePictures.get(picture);
  if (!blue) {
    blue = Object.assign(document.createElement('canvas'), { width: picture.width, height: picture.height });
    const ctx = blue.getContext('2d');
    ctx.drawImage(picture, 0, 0);
    const image = ctx.getImageData(0, 0, blue.width, blue.height);
    for (let i = 0; i < image.data.length; i += 4) image.data.set(pbZeBlue([...image.data.subarray(i, i + 3)]), i);
    ctx.putImageData(image, 0, 0);
    pbZeBluePictures.set(picture, blue);
  }
  return blue;
}

/** A canvas context that draws on `ctx`, yellow as blue. */
const pbZeBlueInk = (ctx) =>
  new Proxy(ctx, {
    set: (to, name, value) => Reflect.set(to, name, /^(fill|stroke)Style$/.test(name) ? pbZeBlueStyle(value) : value),
    get: (to, name) => {
      const own = to[name];
      if (typeof own !== 'function') return own;
      if (name === 'drawImage') return (picture, ...at) => to.drawImage(pbZeBluePicture(picture), ...at);
      if (!/^create(Linear|Radial)Gradient$/.test(name)) return own.bind(to);
      return (...at) => {
        const gradient = to[name](...at),
          { addColorStop } = gradient;
        gradient.addColorStop = (u, colour) => addColorStop.call(gradient, u, pbZeBlueStyle(colour));
        return gradient;
      };
    },
  });

const pbZeBlueStops = new WeakMap();
/** A particle's colours over its life ([age, [r, g, b], alpha]), the same list each time, blue. */
function pbZeStopsInBlue(stops) {
  if (!pbZeBlueStops.has(stops)) pbZeBlueStops.set(stops, stops.map(([age, rgb, alpha]) => [age, pbZeBlue(rgb), alpha])); // prettier-ignore
  return pbZeBlueStops.get(stops);
}

/** The look `look`, all it shows in blue: each of its steps draws, sheds and lights up through these. */
function pbZeInBlue(look) {
  function* blue(b, user, target, move, helpers) {
    const run = look(b, user, target, move, helpers);
    /** One step of it; what it calls of the battle is put back at once. */
    const step = () => {
      const { visual, flash, addLight } = b, { add } = b.fx; // prettier-ignore
      b.visual = (effect) => {
        const { draw } = effect;
        if (draw) effect.draw = (ctx, ...now) => draw.call(effect, pbZeBlueInk(ctx), ...now);
        return visual.call(b, effect);
      };
      b.flash = (rgb, ...rest) => flash.call(b, pbZeBlue(rgb), ...rest);
      b.addLight = (x, y, r, rgb, ...rest) => addLight.call(b, x, y, r, pbZeBlue(rgb), ...rest);
      b.fx.add = (part) => add.call(b.fx, part.stops ? { ...part, stops: pbZeStopsInBlue(part.stops) } : part);
      try {
        return run.next();
      } finally {
        Object.assign(b, { visual, flash, addLight });
        b.fx.add = add;
      }
    };
    try {
      while (!step().done) yield;
    } finally {
      run.return();
    }
  }
  return Object.assign(blue, look);
}
for (const name of ['Shock Wave', 'Rising Voltage', 'Electric Terrain']) PB_ZE_LOOKS[name] = pbZeInBlue(PB_ZE_LOOKS[name]);

/** Its lightning in the 2.5D and 3D views, whose effects of these moves are yellow. */
for (const name of [
  ...['Thunder Punch', 'Spark', 'Wild Charge', 'Volt Switch', 'Discharge', 'Thunder', 'Thunderbolt', 'Electro Ball', 'Thunder Wave'],
  ...['Shock Wave', 'Rising Voltage', 'Electric Terrain'],
])
  PB_ZE_LOOKS[name].pbTint = pbZeBlue;

/** Whether the electric ground `zone` is Zeraora's. */
const pbZeIsZone = (zone) => zone.kind === 'electric' && zone.owner?.spec?.dex?.startsWith('0807');
const PB_ZE_ZONE = { rgb: [52, 180, 250], line: [170, 236, 255] };
