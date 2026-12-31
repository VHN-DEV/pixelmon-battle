// Engine patch 95-zeraora-moves: what a move of the engine's shows, drawn in other colours: Zeraora's lightning in blue (blue-ink.js) and
// Ivy Cudgel in those of Ogerpon's mask (patch 128). It plays as the engine has it.

/**
 * @param {(rgb: number[]) => number[]} recolour  [r, g, b] as it is to be drawn
 * @returns {{ink: (ctx: CanvasRenderingContext2D) => CanvasRenderingContext2D, inInk: (look: Function) => Function}}
 *   ink: a canvas context that draws on `ctx` in those colours; inInk: the look `look`, all it shows in them
 */
function pbRecolouring(recolour) {
  /** A colour of the canvas: '#rrggbb' or 'rgba(r,g,b,a)'. */
  const recolourStyle = (style) =>
    typeof style !== 'string'
      ? style // (a gradient, whose colours are the others already)
      : style
          .replace(
            /^#([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i,
            (_, ...hex) => `rgb(${recolour(hex.slice(0, 3).map((part) => parseInt(part, 16)))})`,
          )
          .replace(/^(rgba?\()\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/, (_, name, ...rgb) => name + recolour(rgb.slice(0, 3).map(Number)));

  /** A picture: the engine's soft lights are pictures, one for each colour. */
  const pictures = new WeakMap();
  const recolourPicture = (picture) => {
    let other = pictures.get(picture);
    if (!other) {
      other = Object.assign(document.createElement('canvas'), { width: picture.width, height: picture.height });
      const ctx = other.getContext('2d');
      ctx.drawImage(picture, 0, 0);
      const image = ctx.getImageData(0, 0, other.width, other.height);
      for (let i = 0; i < image.data.length; i += 4) image.data.set(recolour([...image.data.subarray(i, i + 3)]), i);
      ctx.putImageData(image, 0, 0);
      pictures.set(picture, other);
    }
    return other;
  };

  const ink = (ctx) =>
    new Proxy(ctx, {
      set: (to, name, value) => Reflect.set(to, name, /^(fill|stroke)Style$/.test(name) ? recolourStyle(value) : value),
      get: (to, name) => {
        const own = to[name];
        if (typeof own !== 'function') return own;
        if (name === 'drawImage') return (picture, ...at) => to.drawImage(recolourPicture(picture), ...at);
        if (!/^create(Linear|Radial)Gradient$/.test(name)) return own.bind(to);
        return (...at) => {
          const gradient = to[name](...at),
            { addColorStop } = gradient;
          gradient.addColorStop = (u, colour) => addColorStop.call(gradient, u, recolourStyle(colour));
          return gradient;
        };
      },
    });

  const stopsOf = new WeakMap();
  /** A particle's colours over its life ([age, [r, g, b], alpha]), the same list each time. */
  const recolourStops = (stops) => {
    if (!stopsOf.has(stops)) stopsOf.set(stops, stops.map(([age, rgb, alpha]) => [age, recolour(rgb), alpha])); // prettier-ignore
    return stopsOf.get(stops);
  };

  /** The look `look`, all it shows in the other colours: each of its steps draws, sheds and lights up through these. */
  const inInk = (look) => {
    function* inked(b, user, target, move, helpers) {
      const run = look(b, user, target, move, helpers);
      /** One step of it; what it calls of the battle is put back at once. */
      const step = () => {
        const { visual, flash, addLight } = b, { add } = b.fx; // prettier-ignore
        b.visual = (effect) => {
          const { draw } = effect;
          if (draw) effect.draw = (ctx, ...now) => draw.call(effect, ink(ctx), ...now);
          return visual.call(b, effect);
        };
        b.flash = (rgb, ...rest) => flash.call(b, recolour(rgb), ...rest);
        b.addLight = (x, y, r, rgb, ...rest) => addLight.call(b, x, y, r, recolour(rgb), ...rest);
        b.fx.add = (part) => add.call(b.fx, part.stops ? { ...part, stops: recolourStops(part.stops) } : part);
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
    return Object.assign(inked, look);
  };
  return { ink, inInk };
}
