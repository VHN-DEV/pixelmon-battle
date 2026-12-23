// The water arena's splashes and clouds, after those of the Pokémon Arena 2D trailer (Big Kid Nation), drawn anew here: a body falling
// in throws up a crown of thin blades of water out of a star of light; one leaping out leaves a tall ragged column behind it; a blow
// on the water sends white water flying its way; fire over the water leaves cotton puffs of steam. Round them all drops, small plus
// signs, and mist, pale discs that rise and widen.
// Drawing only: field.js and field-liquid.js say what happened and where, pool.js passes it on. What stands up is a visual of the
// engine's, sorted by depth with the Pokémon; what lies on the water (the star) is drawn by pool.js, under the platforms.
import { hash } from '/offline/js/field-paint.js';
import { keyed, packed, PIXEL, pixelPicture } from '/offline/js/pool-pixels.js';

/** The floor is seen at a slant: what lies flat on the water is this much shorter up and down than across. */
const FLAT = 0.5;
/** Splashes smaller than this, px, are drawn in pixels half as big. */
const FINE_UNDER = { crown: 26, column: 22 };
/** What is painted anew is so every other tick. */
const REPAINT_TICKS = 2;

/** The crown: how many blades of water for each pixel of its ring's radius, at least and at most, and half how wide each is at its foot,
 *  beside the way to the next. By age in ticks, beside that radius: how wide the ring is, how high its blades stand, how far their tips
 *  lean out (beside their height). */
const CROWN = {
  perPixel: 0.95, least: 20, most: 38, half: 4.1, life: 54,
  ring: [[0, 0.6], [12, 0.92], [18, 1], [36, 1.22], [54, 1.34]],
  height: [[0, 0.12], [5, 0.45], [12, 1.4], [18, 1.7], [24, 1.6], [36, 1], [42, 0.75], [54, 0]],
  lean: [[0, 0.02], [12, 0.2], [18, 0.3], [36, 0.34], [54, 0.4]],
};
/** A blade: how much narrower it is at its blunt tip, how it bends (this power of the way up), up to where its white core reaches and where across it lies. */
const BLADE = { narrows: 0.76, bend: 1.7, core: { to: 0.87, left: -0.56, right: 0.12 } };
const BLADE_COLOURS = { core: packed(242, 249, 255), light: packed(160, 215, 252), edge: packed(82, 154, 224) };
/** Its picture round the middle of the ring, beside the radius: to each side, above and below. */
const CROWN_REACH = { aside: 2, above: 2.75, below: 1 };

/** The star of light where a heavy body strikes: how many rays, how far they reach beside the crown's radius, how long it shows, ticks. */
const STAR = { rays: 11, reach: 2.3, inner: 0.95, life: 12, tones: [['rgb(150, 190, 240)', 0.55, 1], ['rgb(236, 246, 255)', 0.75, 0.68]] };

/** The column one leaping out draws up behind it, a spire, beside the body's width: how high (for one so wide, px; a greater one's is lower,
 *  by this power of its width) and half how wide at its foot; how much lower its sides are, by the way out to this power; how deep the
 *  white of its top and sides is, beside its height; and by age, how much of its height stands. */
const COLUMN = { life: 50, high: 3.4, highFor: 26, lower: 0.35, half: 0.64, sides: 0.56, out: 1.6, rim: 0.17, standing: [[0, 0.1], [3, 0.7], [7, 1], [16, 0.95], [34, 0.5], [50, 0]], widening: [[0, 0.7], [18, 1.05], [50, 1.12]] };
/** Its colours: its rim, then from its top to its foot, and the white specks and foam in it. */
const FALLS = { rim: packed(222, 231, 246, 0.96), body: [packed(176, 210, 236, 0.95), packed(160, 200, 232, 0.95), packed(142, 190, 230, 0.95), packed(112, 170, 226, 0.95)], white: packed(250, 254, 255) };

/** Drops: how they fall, px a tick²; how long at most, ticks. */
const DROP = { gravity: 0.16, life: 70 };
/** The white water a blow throws up, beside its width: how many ragged spikes it has, how high it stands and how far it leans the blow's way;
 *  by age in ticks, how wide it has grown and how much of it is left, the rest gone pixel by pixel. Its colours: core, patches, foot. */
const BURST = {
  life: 34, spikes: [9, 13], high: 0.95, lean: 0.24, foot: 0.2,
  grown: [[0, 0.55], [4, 1], [12, 1.08], [34, 1.2]], left: [[0, 1], [9, 0.97], [18, 0.62], [34, 0]],
  colours: [packed(250, 253, 255), packed(196, 226, 250), packed(134, 186, 236)],
};
/** Its drops: how fast they fly the blow's way, to every side and up, px a tick; and the flat dashes of foam about its foot: how many, how wide, px. */
const BURST_DROPS = { ahead: [0, 1.5], aside: 1, up: [1.6, 4.6], sizes: [1, 3] };
const FOAM = { dashes: 18, wide: [2, 6], life: 40 };
/** Water thrown off all round from up in the air: how fast it flies out and up, px a tick; how big its drops are, px. */
const SHOWER = { out: [0.6, 5.4], up: [-1.2, 3.4], sizes: [2, 11], life: 90 };
/** Mist: its discs' alpha at first, and how long they last, ticks. */
const MIST = { alpha: 0.3, life: 92, pixels: 15 };
/** Steam: how long a puff stays, ticks; by age how big it is beside its full size; from when on it turns blue. */
const STEAM = { life: 72, size: [[0, 0.4], [7, 1], [46, 0.95], [72, 0.3]], blueFrom: 44, rise: 0.22, across: 40, down: 36, kinds: 4 };

const random = (from, to) => from + Math.random() * (to - from);

// ---------- small pictures, made once ----------

/** A picture from rows of signs, each a colour. */
function stamp(rows, colours) {
  const picture = pixelPicture(Math.max(...rows.map(row => row.length)), rows.length);
  rows.forEach((row, y) => [...row].forEach((sign, x) => { if (colours[sign]) picture.pixels[y * picture.width + x] = colours[sign]; }));
  picture.show();
  return picture.canvas;
}

/** A pale disc with a stepped edge. */
function disc(size, colour) {
  const picture = pixelPicture(size, size), middle = size / 2;
  for (let y = 0, i = 0; y < size; y++) for (let x = 0; x < size; x++, i++) if ((x + 0.5 - middle) ** 2 + (y + 0.5 - middle) ** 2 < middle * middle) picture.pixels[i] = colour;
  picture.show();
  return picture.canvas;
}

/** A puff of steam: a few balls of cotton, white where the light falls on them, lilac under them, with a fringe of loose pixels. blue: as it thins out. */
function puff(blue) {
  const { across, down } = STEAM, picture = pixelPicture(across, down);
  const tones = blue ? [packed(196, 214, 240, 0.8), packed(158, 186, 226, 0.75), packed(128, 162, 212, 0.7)] : [packed(252, 253, 255), packed(222, 226, 240), packed(180, 188, 216)];
  const balls = [[0.5, 0.56, 0.3], [0.29, 0.6, 0.2], [0.72, 0.6, 0.21], [0.42, 0.34, 0.2], [0.62, 0.32, 0.17]].map(([x, y, r]) => [(x + random(-0.05, 0.05)) * across, (y + random(-0.05, 0.05)) * down, r * random(0.9, 1.1) * across * 0.92]);
  for (let y = 0, i = 0; y < down; y++)
    for (let x = 0; x < across; x++, i++) {
      let least = Infinity, light = 0;
      for (const [bx, by, r] of balls) {
        const dx = x + 0.5 - bx, dy = y + 0.5 - by, out = Math.sqrt(dx * dx + dy * dy) - r;
        if (out < least) { least = out; light = (-dy * 0.8 - dx * 0.45) / r; }
      }
      if (least < 0) picture.pixels[i] = tones[light > -0.05 ? 0 : light > -0.55 ? 1 : 2];
      else if (least < 2.4 && (x + y) % 2 === 0) picture.pixels[i] = tones[1];
    }
  picture.show();
  return picture.canvas;
}

let pictures = null;
const makePictures = () => ({
  drop: stamp([' o ', 'oo#', ' b '], { o: packed(226, 246, 255), '#': packed(140, 206, 248), b: packed(52, 108, 190) }),
  square: stamp(['ww', 'wl'], { w: packed(250, 254, 255), l: packed(158, 208, 248) }),
  blob: stamp([' ooo ', 'owwlo', 'owllo', 'olllb', ' obb '], { o: packed(206, 240, 254, 0.95), w: packed(255, 255, 255), l: packed(126, 204, 240, 0.85), b: packed(74, 152, 214, 0.95) }),
  mist: disc(MIST.pixels, packed(208, 214, 234)),
  steam: Array.from({ length: STEAM.kinds }, () => [puff(false), puff(true)]),
});

export class PoolSplashes {
  /**
   * @param {object} b the engine's battle; its visual() before field-marks.js hooks it, which takes some of what is drawn on the floor for marks
   * @param {(x: number, y: number) => boolean} isWater
   */
  constructor(b, isWater) {
    pictures ??= makePictures();
    this.b = b;
    this.isWater = isWater;
    this.visual = b.visual.bind(b);
    this.stars = [];   // on the water now: { x, y, radius, rays, bornAt }
  }

  /** Something drawn standing at a place: draw(context, age). y: how near it is, for the order of depth (a function, when it moves). */
  stand(life, y, draw) {
    this.visual({
      layer: 'depth', owner: 'arena', life, y: typeof y === 'function' ? y : () => y,
      draw: (context, frame, age) => { context.save(); context.imageSmoothingEnabled = false; draw(context, age); context.restore(); },
    });
  }

  /**
   * A body falls into the water.
   * @param {number} radius of the crown's ring, px
   * @param {boolean} [softly] it goes under from the surface: no flash, no mist
   */
  fall(x, y, radius, softly) {
    if (radius > 26 && !softly) this.flash(x, y, radius);
    this.crown(x, y, radius);
    this.drops(x, y, radius, Math.round(14 + radius * 0.5), 1);
    if (radius > 18 && !softly) this.mist(x, y, radius, 20);
  }

  /** The star of light on the water where something heavy strikes it. */
  flash(x, y, radius) {
    this.stars.push({ x, y, radius, bornAt: this.b.tick, rays: Array.from({ length: STAR.rays * 2 }, (_, i) => (i % 2 ? random(0.8, 1.1) * STAR.inner : random(0.72, 1.08) * STAR.reach)), turn: random(0, 1) });
  }

  /**
   * One leaps out of the water.
   * @param {number} width its body's, px
   */
  leap(x, y, width) {
    this.column(x, y, width);
    this.drops(x, y, width * 0.8, Math.round(10 + width * 0.5), 1.25);
    this.mist(x, y - width * 0.4, width * 0.8, 14);
  }

  crown(x, y, radius) {
    const fine = radius < FINE_UNDER.crown ? 2 : 1, R = radius * fine, count = Math.round(Math.max(CROWN.least, Math.min(CROWN.most, R * CROWN.perPixel))), aside = Math.ceil(R * CROWN_REACH.aside), above = Math.ceil(R * CROWN_REACH.above), below = Math.ceil(R * CROWN_REACH.below);
    const halves = [0, 1].map(() => pixelPicture(2 * aside, above + below));   // (its far blades, drawn before the body in it, and its near ones, after)
    const blades = Array.from({ length: count }, (_, i) => {
      const angle = ((i + random(-0.35, 0.35)) / count) * Math.PI * 2, isTall = i % 7 === 3;
      return { cos: Math.cos(angle), sin: Math.sin(angle), high: isTall ? random(0.95, 1.12) : random(0.52, 0.82), half: (R / count) * CROWN.half * (isTall ? random(1.15, 1.35) : random(0.85, 1.1)), aside: random(-0.05, 0.05), late: random(0, 4) };
    }).filter(({ cos, sin }) => this.isWater(x + cos * radius, y + sin * radius * FLAT)).sort((a, b) => a.sin - b.sin);
    let painted = -1;
    const paint = age => {
      for (const { pixels } of halves) pixels.fill(0);
      for (const { cos, sin, high, half, aside: sway, late } of blades) {
        const time = Math.max(0, age - late), ring = keyed(CROWN.ring, time) * R, height = keyed(CROWN.height, time) * R * high, lean = keyed(CROWN.lean, time) * height;
        blade(halves[sin < 0 ? 0 : 1], aside + cos * ring, above + sin * ring * FLAT, height, half, cos * lean + sway * height, sin * lean * FLAT);
      }
      for (const half of halves) half.show();
    };
    halves.forEach(({ canvas }, near) => this.stand(CROWN.life, near ? y + radius * FLAT : y - 1, (context, age) => {
      if (Math.floor(age / REPAINT_TICKS) !== painted) { painted = Math.floor(age / REPAINT_TICKS); paint(age); }
      context.drawImage(canvas, x - aside / fine, y - above / fine, canvas.width / fine, canvas.height / fine);
    }));
  }

  column(x, y, width) {
    const fine = (width < FINE_UNDER.column ? 2 : 1) / PIXEL, high = Math.ceil(width * COLUMN.high * Math.min(1, COLUMN.highFor / width) ** COLUMN.lower * fine), half = Math.ceil(width * COLUMN.half * fine), aside = Math.ceil(half * 1.3), below = 3;
    const picture = pixelPicture(2 * aside, high + below), ragged = Array.from({ length: 2 * aside }, () => random(-0.045, 0.045));
    let painted = -1;
    const paint = age => {
      const { pixels, width: across, height: down } = picture, standing = keyed(COLUMN.standing, age), wide = half * keyed(COLUMN.widening, age), climbed = Math.round(age * 2.2 * fine);
      pixels.fill(0);
      for (let column = 0; column < across; column++) {
        const out = Math.abs(column + 0.5 - aside) / wide;
        if (out > 1) continue;
        const top = standing * high * (1 - COLUMN.sides * out ** COLUMN.out + ragged[column]), rim = top - COLUMN.rim * high * standing * (1 - out * 0.7);
        for (let up = -Math.round((1 - out * out) * below); up < Math.min(high, top); up++) {
          const row = up - climbed, speck = hash(column, row >> 1, 61), grain = hash(column, row, 62), part = up / (standing * high);
          const isFoam = up < 10 * fine && hash(column + row, row >> 1, 63) > 0.55, body = FALLS.body[Math.min(3, Math.floor((1 - part) * 3.4 + grain * 0.9))];
          pixels[(down - below - 1 - up) * across + column] = out > 0.86 || up > rim ? FALLS.rim : isFoam || speck > 0.955 || grain > 0.97 ? FALLS.white : body;
        }
      }
      picture.show();
    };
    this.stand(COLUMN.life, y - 1, (context, age) => {   // (behind the one that leaps)
      if (Math.floor(age / REPAINT_TICKS) !== painted) { painted = Math.floor(age / REPAINT_TICKS); paint(age); }
      context.globalAlpha = Math.min(1, (COLUMN.life - age) / 10);
      context.drawImage(picture.canvas, x - aside / fine, y - high / fine, picture.width / fine, picture.height / fine);
    });
  }

  /** Drops thrown up all round, each a small plus sign, light above and dark below. force: how high they fly. */
  drops(x, y, reach, count, force) {
    const size = reach < FINE_UNDER.column ? 0.75 : 1, up = Math.sqrt(reach) * 0.62 * force;
    const drops = Array.from({ length: count }, () => {
      const angle = random(0, Math.PI * 2), out = random(0.1, 1), vz = up * random(0.6, 1.5);
      return { x: x + Math.cos(angle) * reach * out * 0.8, y: y + Math.sin(angle) * reach * out * 0.8 * FLAT, vx: Math.cos(angle) * random(0.1, 0.03 * reach), vy: Math.sin(angle) * random(0.05, 0.015 * reach), vz, late: random(0, 9) };
    });
    this.stand(DROP.life, y + reach * FLAT + 1, (context, age) => {
      for (const { x: fromX, y: fromY, vx, vy, vz, late } of drops) {
        const time = age - late, z = vz * time - (DROP.gravity * time * time) / 2;
        if (time < 0 || z < 0) continue;
        context.drawImage(pictures.drop, fromX + vx * time - 1.5 * size, fromY + vy * time - z - 1.5 * size, 3 * size, 3 * size);
      }
    });
  }

  /**
   * Water thrown off all round from something that stands in the air: round drops, great and small.
   * @param {number} reach half as wide as that is, px
   * @param {[number, number]} high from how low to how high it stands, px over the water
   */
  shower(x, y, reach, high, count) {
    const drops = Array.from({ length: count }, (_, i) => {
      const angle = random(0, Math.PI * 2), speed = random(...SHOWER.out);
      return { x: x + Math.cos(angle) * reach, y: y + Math.sin(angle) * reach * FLAT, z: random(...high), vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed * FLAT, vz: random(...SHOWER.up), size: SHOWER.sizes[0] + (SHOWER.sizes[1] - SHOWER.sizes[0]) * (i / count) ** 3 };
    });
    this.stand(SHOWER.life, y + reach + 3, (context, age) => {
      for (const { x: fromX, y: fromY, z: fromZ, vx, vy, vz, size } of drops) {
        const z = fromZ + vz * age - (DROP.gravity * age * age) / 2;
        if (z > 0) context.drawImage(pictures.blob, Math.round(fromX + vx * age - size / 2), Math.round(fromY + vy * age - z - size / 2), size, size);
      }
    });
  }

  /** Pale discs of mist to both sides, rising and widening. */
  mist(x, y, reach, count) {
    this.rising(y + reach * FLAT + 2, Array.from({ length: count }, (_, i) => ({ x: x + (i % 2 ? 1 : -1) * reach * random(0.35, 1.5), y: y - reach * random(-0.1, 0.75), r: reach * random(0.26, 0.46), rise: random(0.1, 0.32), drift: (i % 2 ? 1 : -1) * random(0.02, 0.16), late: random(4, 22) })));
  }

  /** One soft cloud of mist, discs over one another. size: half as wide as it is, px; life: how long it lasts, ticks. */
  cloud(x, y, size, life = MIST.life) {
    const drift = random(-0.1, 0.1);
    this.rising(y + size, Array.from({ length: 9 }, () => ({ x: x + random(-0.6, 0.6) * size, y: y - random(-0.25, 0.45) * size, r: size * random(0.4, 0.62), rise: random(0.12, 0.22), drift: drift + random(-0.03, 0.03), late: random(0, 8) })), life);
  }

  /** Discs of mist: { x, y, r, rise and drift, px a tick, late, ticks }. */
  rising(nearness, discs, life = MIST.life) {
    this.stand(life + 22, nearness, (context, age) => {
      for (const { x: fromX, y: fromY, r, rise, drift, late } of discs) {
        const time = age - late, part = time / life;
        if (part < 0 || part >= 1) continue;
        const wide = r * (0.7 + part * 1.1);
        context.globalAlpha = MIST.alpha * Math.min(1, time / 6) * (1 - part);
        context.drawImage(pictures.mist, fromX + drift * time - wide, fromY - rise * time - wide, wide * 2, wide * 2);
      }
    });
  }

  /**
   * A blow strikes a body in the water: a ragged mass of white water flies up, leaning the blow's way, and goes to pieces; square drops
   * out of it, foam about its foot.
   * @param {number} dx the blow's way, a unit
   * @param {number} dy
   * @param {number} size how wide the mass is, px
   */
  burst(x, y, dx, dy, size) {
    this.throwUp(x, y, dx, size);
    const force = Math.sqrt(size / 60), bits = Array.from({ length: Math.round(10 + size * 0.45) }, () => ({
      left: random(-0.3, 0.3) * size, wide: Math.round(random(...BURST_DROPS.sizes)) * PIXEL, vz: random(...BURST_DROPS.up) * force,
      vx: (dx * random(...BURST_DROPS.ahead) + random(-1, 1) * BURST_DROPS.aside) * force, vy: (dy * random(...BURST_DROPS.ahead) + random(-1, 1) * BURST_DROPS.aside) * force * FLAT,
    }));
    const foam = Array.from({ length: FOAM.dashes }, () => ({ angle: random(0, Math.PI * 2), out: random(0.42, 0.72) * size, wide: Math.round(random(...FOAM.wide)) * PIXEL }));
    this.stand(DROP.life, y + 2, (context, age) => {
      context.globalAlpha = Math.max(0, 1 - age / FOAM.life);
      context.fillStyle = 'rgb(226, 242, 255)';
      for (const { angle, out, wide } of foam) context.fillRect(Math.round((x + Math.cos(angle) * out * (1 + age / 90) - wide / 2) / PIXEL) * PIXEL, Math.round((y + Math.sin(angle) * out * (1 + age / 90) * FLAT) / PIXEL) * PIXEL, wide, PIXEL);
      context.globalAlpha = 1;
      for (const { left, wide, vx, vy, vz } of bits) {
        const z = 3 + vz * age - (DROP.gravity * age * age) / 2;
        if (z > 0) context.drawImage(pictures.square, x + left + vx * age - wide / 2, y + vy * age - z - wide / 2, wide, wide);
      }
    });
  }

  /** The mass of white water of a blow. */
  throwUp(x, y, dx, size) {
    const across = Math.ceil((size * 1.5) / PIXEL), high = Math.ceil((size * BURST.high * 1.5) / PIXEL), foot = Math.ceil((size * BURST.foot) / PIXEL), picture = pixelPicture(across, high + foot);
    const count = Math.round(random(...BURST.spikes)), spikes = Array.from({ length: count }, () => random(0.68, 1.12)), seed = Math.floor(random(0, 1e6)), half = size / 2 / PIXEL;
    let painted = -1;
    const paint = age => {
      const grown = keyed(BURST.grown, age) * half, left = keyed(BURST.left, age), { pixels } = picture, [core, patch, rim] = BURST.colours;
      pixels.fill(0);
      for (let row = 0, i = 0; row < picture.height; row++)
        for (let column = 0; column < across; column++, i++) {
          const up = (high - row - 0.5) / BURST.high / 1.15, aside = column + 0.5 - across / 2 - dx * BURST.lean * Math.max(0, up);
          // (how far out it is on its way to the outline, whose spikes and notches take turns round it)
          const at = ((Math.atan2(up, aside) / (Math.PI * 2) + 1) * count) % count, near = Math.floor(at), share = Math.abs(at - near - 0.5) * 2, spike = spikes[near] * (1 - 0.34 * share);
          const out = Math.sqrt(aside * aside + up * up * (up < 0 ? 5 : 1)) / (grown * spike);
          if (out > 1 || hash(column, row, seed) > left * (1.25 - out * 0.3)) continue;
          const light = hash(column >> 1, row >> 1, seed + 1) * 0.5 + (1 - out) * 0.75 + (up < 0 ? -0.35 : 0.1);
          pixels[i] = light > 0.52 ? core : light > 0.28 ? patch : rim;
        }
      picture.show();
    };
    this.stand(BURST.life, y + 1, (context, age) => {
      if (Math.floor(age / REPAINT_TICKS) !== painted) { painted = Math.floor(age / REPAINT_TICKS); paint(age); }
      context.drawImage(picture.canvas, x - (across * PIXEL) / 2, y - high * PIXEL, across * PIXEL, picture.height * PIXEL);
    });
  }

  /** Fire over the water: a puff of steam. size: how wide, px. */
  steam(x, y, size) {
    const [white, blue] = pictures.steam[Math.floor(random(0, STEAM.kinds))], flip = Math.random() < 0.5 ? -1 : 1, drift = random(-0.08, 0.08);
    this.stand(STEAM.life, y + size * 0.3, (context, age) => {
      const wide = size * keyed(STEAM.size, age), high = (wide * STEAM.down) / STEAM.across, turned = Math.max(0, (age - STEAM.blueFrom) / (STEAM.life - STEAM.blueFrom));
      context.translate(x + drift * age, y - age * STEAM.rise);
      context.scale(flip, 1);
      for (const [canvas, alpha] of [[white, 1 - turned], [blue, turned]]) {
        if (alpha <= 0) continue;
        context.globalAlpha = 0.94 * alpha * (turned > 0.7 ? (1 - turned) / 0.3 : 1);
        context.drawImage(canvas, -wide / 2, -high * 0.8, wide, high);
      }
    });
  }

  /** What lies on the water: the stars. context: in floor px. */
  drawFlat(context) {
    const { tick } = this.b;
    this.stars = this.stars.filter(({ bornAt }) => tick - bornAt < STAR.life);
    for (const { x, y, radius, rays, turn, bornAt } of this.stars) {
      const age = tick - bornAt, grown = Math.min(1, 0.55 + age / 6), fade = Math.min(1, (STAR.life - age) / 5);
      for (const [colour, alpha, part] of STAR.tones) {
        context.beginPath();
        rays.forEach((reach, i) => { const angle = ((i + turn) / rays.length) * Math.PI * 2, out = radius * reach * grown * (i % 2 ? 1 : part); context.lineTo(x + Math.cos(angle) * out, y + Math.sin(angle) * out * FLAT * 1.15); });
        context.closePath();
        context.globalAlpha = alpha * fade;
        context.fillStyle = colour;
        context.fill();
      }
    }
    context.globalAlpha = 1;
  }
}

/** One blade of a crown: its foot at (x, y), so high, half so wide at the foot, its tip leaning so far; white left of its middle, blue lines at its edges. */
function blade({ pixels, width, height: down }, x, y, height, half, leanX, leanY) {
  const rows = Math.ceil(height), { core } = BLADE;
  for (let row = 0, below = Math.round(y) + 1; row < rows; row++) {
    const part = row / rows, bend = part ** BLADE.bend, middle = x + leanX * bend, wide = Math.max(0.6, half * (1 - BLADE.narrows * part ** 1.15)), top = Math.round(y - row + leanY * bend);
    const from = Math.max(0, Math.round(middle - wide)), to = Math.min(width - 1, Math.round(middle + wide));
    // (one that leans away from you is longer than its rows: each row reaches down to the last)
    for (let at = Math.max(0, top); at < Math.min(down, Math.max(top + 1, below)); at++)
      for (let column = from; column <= to; column++) {
        const across = (column - middle) / wide;
        pixels[at * width + column] = (column === from || column === to) && to - from > 2 ? BLADE_COLOURS.edge : part < core.to && across > core.left && across < core.right ? BLADE_COLOURS.core : BLADE_COLOURS.light;
      }
    below = top;
  }
}
