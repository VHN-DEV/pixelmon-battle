// The picture of a fight under the water (field-below.js), after the anime's: foam rushes up over the screen, and behind it lies the bottom
// of the lake: blue sand with ripples and weed, the islands' feet as rocks (the pool's tiles and the shadows of its platforms), light from
// above that plays over it all and falls in shafts, bubbles that rise from whoever moves; foam again, and they are up.
// Drawing only, in the engine's own layers.
import { GROUND } from '/offline/js/field-grid.js';
import { hash, mix, smoothstep } from '/offline/js/field-paint.js';
import { PIXEL, loosePatches, packed, pixelPicture } from '/offline/js/pool-pixels.js';

/** The foam takes so many ticks up the screen, and as many to be gone. */
export const COVERS = 13;
/** The bottom is painted so far past the arena, px, fading into the dark. */
const PAD = 80;
const DARK = [8, 34, 84];
const SAND = { shallow: [126, 186, 196], deep: [38, 98, 160], ripple: 14, speck: 20 };
const TILES = { colour: [52, 126, 188], line: [36, 100, 164], side: 28, wall: [30, 84, 148] };
const ROCK = { top: [70, 108, 138], light: [104, 148, 168], face: [30, 58, 96], foot: [18, 42, 80], high: 18, shadow: 12 };
/** Light from above on the bottom: how wide its net is, how bright, how fast each of its two layers drifts, px a frame. */
const NET = { alpha: 0.17, line: 10, drift: [[0.22, 0.1], [-0.16, 0.14]] };
/** The shafts: [where along the screen, how wide, turn]; each is laid in strips one in the other, so that its sides are soft. */
const SHAFTS = [[0.1, 0.09, 0.4], [0.3, 0.05, 1.7], [0.48, 0.12, 2.9], [0.7, 0.06, 4.4], [0.88, 0.1, 5.3]];
const SOFT = [1, 0.8, 0.6, 0.4, 0.2];
const WEED = { spacing: 74, chance: 0.4, blades: 4, colours: ['#1d6f6a', '#2a8f72', '#17566a'] };
/** Bubbles: at most so many; one rises so fast, px a tick; one that swims leaves one every so many ticks, as big as is usual when its radius is
 *  `body`, up to so many times as big; so many come up from the bottom a tick. */
const BUBBLES = { most: 170, rise: 0.9, trail: 5, body: 18, biggest: 2.2, bottom: 0.3 };
const BUBBLE_SIZES = [2, 3, 4, 6];

/** A round picture of so many pixels across, full or as a ring with a glint. */
const discs = new Map();
function disc(across, isBubble) {
  const key = isBubble ? -across : across;
  if (discs.has(key)) return discs.get(key);
  const picture = pixelPicture(across, across), middle = (across - 1) / 2;
  for (let y = 0; y < across; y++)
    for (let x = 0; x < across; x++) {
      const out = Math.hypot(x - middle, y - middle), isRim = out > across / 2 - 1.1;
      if (out > across / 2 - 0.1) continue;
      picture.pixels[y * across + x] = !isBubble ? packed(isRim ? 206 : 246, isRim ? 236 : 253, 255) : isRim || across < 4 ? packed(214, 244, 255, 0.9) : packed(190, 232, 255, x < middle && y < middle ? 0.8 : 0.18);
    }
  picture.show();
  discs.set(key, picture.canvas);
  return picture.canvas;
}

/** The net of light on the bottom: a tile whose sides meet, bright where smooth noise crosses its middle. */
let net = null;
function lightNet() {
  if (net) return net;
  const patches = loosePatches(), side = Math.sqrt(patches.length), picture = pixelPicture(side, side);
  patches.forEach((value, i) => {
    const light = Math.max(0, 1 - Math.abs(value - 128) / NET.line);
    if (light) picture.pixels[i] = packed(206, 246, 255, Math.round(light * 3) / 3);
  });
  picture.show();
  return (net = picture.canvas);
}

/** What of the world the picture shows, px. */
function seen(context) {
  const { a, d, e, f } = context.getTransform(), { width, height } = context.canvas, x0 = -e / a, y0 = -f / d;
  return { x0, y0, wide: width / a, high: height / d };
}

export class BelowView {
  /** @param {object} b the engine's battle. field: see FieldBelow */
  constructor(b, field) {
    Object.assign(this, { b, field, bottom: null, work: null, weed: [], bubbles: [], foamAt: null, layers: [] });
  }

  /** The foam sets out from the bottom of the screen. */
  cover() {
    this.foamAt = 0;
    this.b.visual?.({ layer: 'top', owner: 'arena', pbOver: true, life: 2 * COVERS + 4, draw: context => this.drawFoam(context, this.b.frame) });
    this.b.sfx?.('splash', 0.5, undefined, 0.6);
  }

  /** Whether it covers the whole screen. */
  get isCovered() {
    return this.foamAt >= COVERS;
  }

  /** The bottom comes in the place of the water. */
  open() {
    const { b } = this;
    this.prepare(Infinity);
    this.bubbles = [];
    this.layers = [{ layer: 'ground', draw: (context, frame) => this.drawBottom(context, frame) }, { layer: 'top', draw: (context, frame) => this.drawWater(context, frame) }];
    for (const layer of this.layers) b.visual?.(Object.assign(layer, { owner: 'arena' }));
  }

  close() {
    for (const layer of this.layers) layer.dead = true;
    if (this.foamAt === null) this.cover();
    this.foamAt = COVERS;   // (it covers everything now, however suddenly they came up)
  }

  /** The floor has changed: its bottom is painted anew the next time. */
  forget() {
    this.bottom = this.work = null;
  }

  /** Paints the bottom, or as much of what is left of it as it can in so many ms. */
  prepare(most) {
    const until = performance.now() + most;
    while (!this.bottom && performance.now() < until) {
      this.work ??= this.paint();
      const { done, value } = this.work.next();
      if (done) this.bottom = value;
    }
  }

  tick(isBelow) {
    if (this.foamAt !== null && ++this.foamAt > 2 * COVERS) this.foamAt = null;
    if (!isBelow) return;
    const { b, bubbles } = this;
    for (const f of b.fighters) {
      if (!f || f.hidden) continue;
      const isBusy = f.action ? 2 : Math.hypot(f.mvx || 0, f.mvy || 0) > 0.4 ? 1 : 0.4;
      if (Math.random() < isBusy / BUBBLES.trail) this.bubble(f.x, f.y, 1, f.radius, f.z + Math.random() * (f.bodyH || 30), Math.min(BUBBLES.biggest, Math.max(1, f.radius / BUBBLES.body)));
    }
    if (Math.random() < BUBBLES.bottom) this.bubble(b.cam.x, b.cam.y, 1, Math.min(b.W, b.H) * 0.7);
    for (const bubble of bubbles) { bubble.z += bubble.speed; bubble.age++; }
    this.bubbles = bubbles.filter(({ age, life }) => age < life);
  }

  /** So many bubbles rise from round a point. */
  bubble(x, y, count, reach, z = 0, times = 1) {
    for (let i = 0; i < count && this.bubbles.length < BUBBLES.most; i++) {
      const angle = Math.random() * Math.PI * 2, out = Math.sqrt(Math.random()) * reach, size = Math.round(times * BUBBLE_SIZES[Math.floor(Math.random() ** 2 * BUBBLE_SIZES.length)]);
      this.bubbles.push({ x: x + Math.cos(angle) * out, y: y + Math.sin(angle) * out * 0.6, z, size, speed: BUBBLES.rise * (0.7 + Math.random() * 0.9) * (0.7 + size * 0.12), age: 0, life: 50 + Math.random() * 70, turn: Math.random() * 6 });
    }
  }

  // ---------- the bottom ----------

  /** The bottom of the lake or the pool, as the floor over it is now, a row at a time. */
  *paint() {
    const { grid, pool } = this.field, { width, height } = grid, picture = pixelPicture(Math.ceil((width + 2 * PAD) / PIXEL), Math.ceil((height + 2 * PAD) / PIXEL));
    const patches = loosePatches(), side = Math.sqrt(patches.length), patchAt = (x, y) => patches[(y % side) * side + (x % side)] / 255;
    const isRock = pool ? (x, y) => grid.at(x, y) === GROUND.WALL || (grid.at(x, y) === GROUND.LAND && !pool.platformAt(x, y)) : (x, y) => grid.at(x, y) === GROUND.LAND;
    const depthAt = (x, y) => (grid.at(x, y) === GROUND.WATER ? Math.min(1, grid.depthAt(x, y) / 48) : 1);
    this.weed = [];
    for (let row = 0, i = 0; row < picture.height; row++, yield)
      for (let column = 0; column < picture.width; column++, i++) {
        const x = column * PIXEL - PAD, y = row * PIXEL - PAD, past = Math.max(-x, -y, x - width, y - height, 0), inX = Math.max(0, Math.min(width - 1, x)), inY = Math.max(0, Math.min(height - 1, y));
        const loose = patchAt(column, row), grain = hash(column, row, 91);
        let colour;
        if (isRock(inX, inY)) colour = pool ? this.wallColour(x, y, loose) : this.rockColour(isRock, inX, inY, column, row, loose, grain);
        else {
          colour = pool ? this.tileColour(x, y, loose) : this.sandColour(depthAt(inX, inY), column, row, loose, grain);
          let shade = 0;
          for (let up = 4; up <= ROCK.shadow && !shade; up += 4) if (isRock(inX, inY - up)) shade = 0.45 * (1 - up / (ROCK.shadow + 4));
          colour = mix(colour, ROCK.foot, shade);
        }
        colour = mix(colour, DARK, smoothstep(past / PAD));
        picture.pixels[i] = packed(Math.round(colour[0]), Math.round(colour[1]), Math.round(colour[2]));
      }
    picture.show();
    if (!pool)
      for (let y = WEED.spacing / 2; y < height; y += WEED.spacing)
        for (let x = WEED.spacing / 2; x < width; x += WEED.spacing) {
          const spot = { x: x + (hash(x, y, 93) - 0.5) * WEED.spacing, y: y + (hash(x, y, 94) - 0.5) * WEED.spacing * 0.8, seed: hash(x, y, 95) };
          if (hash(x, y, 92) < WEED.chance && !isRock(spot.x, spot.y) && !isRock(spot.x, spot.y - 14)) this.weed.push(spot);
        }
    return picture.canvas;
  }

  sandColour(depth, column, row, loose, grain) {
    const ripple = Math.sin((row + loose * 22) * 0.85) > 0.72 ? SAND.ripple : 0, speck = grain > 0.985 ? SAND.speck : grain < 0.012 ? -SAND.speck : 0;
    return mix(SAND.shallow, SAND.deep, smoothstep(depth) * (0.86 + loose * 0.28)).map(value => value + ripple + speck);
  }

  tileColour(x, y, loose) {
    const isLine = (((x % TILES.side) + TILES.side) % TILES.side) < PIXEL || (((y % TILES.side) + TILES.side) % TILES.side) < PIXEL;
    return isLine ? TILES.line : TILES.colour.map(value => value + loose * 18 - 9);
  }

  wallColour(x, y, loose) {
    return ((y % 14) + 14) % 14 < PIXEL ? TILES.line : TILES.wall.map(value => value + loose * 16 - 8);
  }

  /** An island's foot, seen from above: a rock with a steep face on its near side. */
  rockColour(isRock, x, y, column, row, loose, grain) {
    let down = PIXEL;
    while (down <= ROCK.high && isRock(x, y + down)) down += PIXEL;
    if (down <= ROCK.high) return mix(ROCK.foot, ROCK.face, down / ROCK.high + (hash(column >> 1, 0, 96) - 0.5) * 0.7);
    const isEdge = !isRock(x - 3, y) || !isRock(x + 3, y) || !isRock(x, y - 3) || down <= ROCK.high + 2 * PIXEL;
    return isEdge ? ROCK.light : mix(ROCK.face, ROCK.top, 0.35 + loose * 0.9).map(value => value + (grain > 0.94 ? 16 : 0));
  }

  drawBottom(context, frame) {
    const { x0, y0, wide, high } = seen(context), { bottom, field: { pool } } = this;
    context.save();
    context.fillStyle = `rgb(${DARK})`;
    context.fillRect(x0 - 40, y0 - 40, wide + 80, high + 80);
    context.imageSmoothingEnabled = false;
    context.drawImage(bottom, -PAD, -PAD, bottom.width * PIXEL, bottom.height * PIXEL);
    if (pool) {
      context.fillStyle = 'rgba(8, 36, 88, 0.42)';
      for (const { x, y, rx, ry } of pool.platforms) {
        context.beginPath();
        context.ellipse(x + Math.sin(frame * 0.02 + x) * 3, y + 12, rx, ry, 0, 0, Math.PI * 2);
        context.fill();
      }
    }
    this.drawWeed(context, frame, x0, y0, wide, high);
    context.globalCompositeOperation = 'lighter';
    context.globalAlpha = NET.alpha;
    for (const [driftX, driftY] of NET.drift) {
      const pattern = context.createPattern(lightNet(), 'repeat');
      pattern.setTransform(new DOMMatrix([PIXEL, 0, 0, PIXEL, frame * driftX, frame * driftY]));
      context.fillStyle = pattern;
      context.fillRect(x0 - 40, y0 - 40, wide + 80, high + 80);
    }
    context.restore();
  }

  drawWeed(context, frame, x0, y0, wide, high) {
    for (const { x, y, seed } of this.weed) {
      if (x < x0 - 30 || x > x0 + wide + 30 || y < y0 - 10 || y > y0 + high + 50) continue;
      for (let blade = 0; blade < WEED.blades; blade++) {
        const foot = x + (blade - (WEED.blades - 1) / 2) * 5, tall = 5 + ((seed * 97 + blade * 5) % 5);
        context.fillStyle = WEED.colours[(blade + Math.floor(seed * 3)) % WEED.colours.length];
        for (let i = 0; i < tall; i++) context.fillRect(Math.round((foot + Math.sin(frame * 0.035 + seed * 20 + blade + i * 0.45) * i * 0.8) / PIXEL) * PIXEL, Math.round(y) - i * 4, i < tall - 2 ? 4 : 2, 4);
      }
    }
  }

  // ---------- the water round them ----------

  drawWater(context, frame) {
    const { x0, y0, wide, high } = seen(context), middle = [x0 + wide / 2, y0 + high / 2], reach = Math.max(wide, high);
    context.save();
    context.fillStyle = 'rgba(22, 96, 176, 0.2)';
    context.fillRect(x0 - 40, y0 - 40, wide + 80, high + 80);
    const dark = context.createRadialGradient(...middle, reach * 0.26, ...middle, reach * 0.66);
    dark.addColorStop(0, 'rgba(4, 22, 66, 0)');
    dark.addColorStop(1, 'rgba(4, 22, 66, 0.62)');
    context.fillStyle = dark;
    context.fillRect(x0 - 40, y0 - 40, wide + 80, high + 80);
    context.globalCompositeOperation = 'lighter';
    const light = context.createLinearGradient(0, y0, 0, y0 + high * 0.85);
    light.addColorStop(0, 'rgba(150, 224, 255, 0.075)');
    light.addColorStop(1, 'rgba(120, 200, 255, 0)');
    context.fillStyle = light;
    for (const [at, width, turn] of SHAFTS) {
      const left = x0 + wide * (at + Math.sin(frame * 0.008 + turn) * 0.03), broad = wide * width * (0.8 + 0.3 * Math.sin(frame * 0.013 + turn * 2)), slant = -high * 0.28;
      for (const part of SOFT) {
        const half = (broad / 2) * part, middle = left + broad / 2;
        context.beginPath();
        context.moveTo(middle - half, y0 - 40);
        context.lineTo(middle + half, y0 - 40);
        context.lineTo(middle + half * 2.4 + slant, y0 + high * 0.85);
        context.lineTo(middle - half * 2.4 + slant, y0 + high * 0.85);
        context.fill();
      }
    }
    context.globalCompositeOperation = 'source-over';
    context.imageSmoothingEnabled = false;
    for (const { x, y, z, size, age, life, turn } of this.bubbles) {
      const across = size * PIXEL;
      context.globalAlpha = Math.min(1, age / 6, (life - age) / 12);
      context.drawImage(disc(size, true), Math.round(x + Math.sin(age * 0.12 + turn) * 3 - size), Math.round(y - z - size), across, across);
    }
    context.restore();
  }

  /** Foam from the bottom of the screen to its top, then gone from the bottom up. */
  drawFoam(context, frame) {
    if (this.foamAt === null) return;
    const { x0, y0, wide, high } = seen(context), unit = wide / 26, sizes = [9, 12, 16].map(across => disc(across, false));
    const top = y0 + high - (high + 3 * unit) * Math.min(1, this.foamAt / COVERS), foot = y0 + high + 2 * unit - (high + 5 * unit) * Math.max(0, this.foamAt / COVERS - 1);
    context.save();
    context.imageSmoothingEnabled = false;
    const body = context.createLinearGradient(0, y0, 0, y0 + high);
    body.addColorStop(0, 'rgb(214, 242, 255)');
    body.addColorStop(1, 'rgb(120, 196, 240)');
    context.fillStyle = body;
    context.fillRect(x0 - unit, top, wide + 2 * unit, Math.max(0, foot - top));
    const dot = (x, y, across, i) => context.drawImage(sizes[i % 3], x - across / 2, y - across / 2, across, across);
    for (let i = -1; i < 40; i++) {
      const x = x0 + i * unit * 0.7;
      dot(x, top + Math.sin(i * 2.1 + frame * 0.3) * unit * 0.5, unit * (1.6 + hash(i, 1, 97)), i + 3);
      dot(x, foot + Math.sin(i * 1.7 - frame * 0.3) * unit * 0.5, unit * (1.4 + hash(i, 2, 97)), i + 4);
    }
    for (let i = 0; i < 46; i++) {
      const y = y0 + high * (1.1 - ((hash(i, 3, 97) + this.foamAt * 0.045 * (0.6 + hash(i, 4, 97))) % 1.2));
      if (y > top && y < foot) dot(x0 + wide * hash(i, 5, 97), y, unit * (0.3 + hash(i, 6, 97) * 0.8), i);
    }
    context.restore();
  }
}
