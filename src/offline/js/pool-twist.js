// A twist of water, as the one Lugia rises from the sea in: in the second film, on its way up to Articuno, Zapdos and Moltres (open rings
// of white water turn round it), and in Pokémon Journeys (bright blue, dark down one side, its edges pale and frayed; it is thrown off in
// torn crescents as Lugia spreads its wings). Drawn anew here, pixel by pixel, the way the waterspout of the Pokémon Arena 2D trailer is
// (pool-whirl.js): fine streaks of light and dark water winding up it, threads of white among them, what is behind it showing through.
// It runs along any line: under the water it curves after Lugia, upright it is a column. Its lightest streaks are a picture of their own,
// drawn over whoever is in it. Drawing only: pool-leap.js says where it runs and when it is torn.
import { hash } from '/offline/js/field-paint.js';
import { keyed, loosePatches, packed, PIXEL, pixelPicture } from '/offline/js/pool-pixels.js';

/** The twist is painted along its line in steps, PIXELs: along it, and across. */
const STEP = { along: 0.6, across: 0.7 };
/** How flat a round of it is seen: its nearer side lies so much lower, beside half its width. */
const FLAT = 0.34;
/** Its streaks: how far one climbs for each PIXEL round the twist, over the water and under it; how drawn out and how fine they are: steps on
 *  the loose patches for each PIXEL round it, up it, and from one streak to the next. */
const STREAKS = { climb: { over: 0.9, under: 2.4 }, round: 0.55, up: 0.4, fine: 3 };
/** Threads of white among them: one every so many PIXELs, so wide beside that, in bits so long, of which so many show. */
const THREADS = { every: 23, wide: 0.065, bit: 11, shown: 0.5 };
/** Its light from its left side to its right (-1..1), added to the patches (0..255): dark down the left, bright beside that, pale at both edges. */
const LIGHT = [[-1, 58], [-0.88, 10], [-0.64, -62], [-0.38, -14], [-0.08, 26], [0.24, 10], [0.6, -36], [0.86, 4], [1, 58]];
/** How light a streak is for each tone from the darkest on, up to that; from which on they pass before whoever is in the twist. */
const TONES = [84, 108, 134, 162, 200], FRONT_FROM = 4;
/** Its edge frays from here to here, beside half its width. */
const EDGE = { from: 0.86, to: 1.2 };

/** A ring of water round it: a bundle of strands so far apart, PIXELs, each with ends of its own over so much of the ring; the tones they take
 *  by turns, by the ring's own, and behind the twist. */
const RING = {
  strand: 1.25, frayed: 0.42, far: ['far', 'far', 'dim', 'far'],
  strands: { white: ['white', 'white', 'pale', 'white'], navy: ['navy', 'deep', 'navy', 'azure'], azure: ['azure', 'sky', 'deep', 'azure'], sky: ['sky', 'white', 'sky', 'azure'] },
};

/** Its colours over the water and under it, dark to light, and how much each hides of what is behind it; and those of its rings behind it. */
const LOOKS = {
  over: { navy: [18, 62, 150, 0.94], deep: [28, 100, 194, 0.9], azure: [46, 142, 224, 0.88], sky: [92, 190, 242, 0.88], pale: [168, 226, 250, 0.94], white: [246, 252, 255, 1], far: [146, 198, 236, 0.9], dim: [98, 162, 218, 0.8] },
  under: { navy: [10, 50, 120, 0.3], deep: [22, 84, 164, 0.32], azure: [58, 134, 206, 0.4], sky: [112, 182, 232, 0.5], pale: [176, 220, 246, 0.72], white: [238, 249, 255, 0.95], far: [110, 168, 220, 0.6], dim: [74, 132, 196, 0.5] },
};
const TONE_NAMES = ['navy', 'deep', 'azure', 'sky', 'pale', 'white'];

const TURN = Math.PI * 2;
/** Its light looked up by place: so many steps to either side of its middle for half its width. */
const LIGHT_STEPS = 48, LIGHT_MIDDLE = Math.ceil(LIGHT_STEPS * EDGE.to) + 1, LIGHTS = Int16Array.from({ length: 2 * LIGHT_MIDDLE + 1 }, (_, i) => keyed(LIGHT, (i - LIGHT_MIDDLE) / LIGHT_STEPS));
/** Loose numbers, 0..1, looked up by place. */
const LOOSE = Float32Array.from({ length: 256 }, (_, i) => hash(i, 1, 152));
/** The colours of each look ready for a picture's pixels. */
const COLOURS = Object.fromEntries(Object.entries(LOOKS).map(([look, tones]) => [look, Object.fromEntries(Object.entries(tones).map(([tone, colour]) => [tone, packed(...colour)]))]));
/** What is left of it when it is torn falls in sheets so wide, PIXELs, some so much sooner than others, px. */
const SHEETS = { wide: 3, apart: 90 };

/**
 * @typedef {object} Ring of water round the twist, all sizes in floor px
 * @property {number} at      where on its line it begins, from its tip on; climb: how much farther along it ends
 * @property {number} climb
 * @property {(half: number) => number} radius  where the twist is half so wide
 * @property {number} from    where it begins, turns round the line; long: how far round it goes
 * @property {number} long
 * @property {number} wide    of the bundle at its middle; it narrows to both ends
 * @property {number} seed
 * @property {number} [flat]  how flat a round of it is seen, if not as the twist's
 * @property {string} [tone]  its colour (RING.strands), if it is not white
 */

export class WaterTwist {
  /**
   * @param {number} width its picture's, floor px
   * @param {number} height
   */
  constructor(width, height) {
    const across = Math.ceil(width / PIXEL), down = Math.ceil(height / PIXEL);
    this.back = pixelPicture(across, down);    // its body, and what of its rings is behind it
    this.front = pixelPicture(across, down);   // its lightest streaks and what of the rings passes before it (and before whoever is in it)
  }

  /**
   * Sets the line it is painted along.
   * @param {number} length floor px
   * @param {(along: number) => [number, number, number]} place so far from its tip: x and y in the picture, and half its width there, floor px
   */
  along(length, place) {
    const count = Math.max(2, Math.ceil(length / PIXEL / STEP.along)), line = { count, x: new Float32Array(count), y: new Float32Array(count), half: new Float32Array(count), dx: new Float32Array(count), dy: new Float32Array(count) };
    for (let i = 0; i < count; i++) {
      const [x, y, half] = place(i * STEP.along * PIXEL);
      line.x[i] = x / PIXEL; line.y[i] = y / PIXEL; line.half[i] = half / PIXEL;
    }
    for (let i = 0; i < count; i++) {   // (its way there, from its tip on: over a few steps, so that it bends smoothly)
      const a = Math.max(0, i - 3), b = Math.min(count - 1, i + 3), dx = line.x[b] - line.x[a], dy = line.y[b] - line.y[a], away = Math.sqrt(dx * dx + dy * dy) || 1;
      line.dx[i] = dx / away; line.dy[i] = dy / away;
    }
    this.line = line;
  }

  /**
   * Paints it along its line.
   * @param {object} how
   * @param {'over'|'under'} how.look above the water or in it
   * @param {number} how.climbed how far its streaks have moved along it towards its tip, floor px
   * @param {Ring[]} how.rings
   * @param {number} [how.thins] from this part of its length on it comes apart into single streaks, down to none at its end
   * @param {number} [how.gone] so much of its body is gone from its tip on, floor px
   * @param {number} [how.falling] how far the rest has come apart into falling sheets, 0..1
   */
  paint({ look, climbed, rings, thins = 1, gone = 0, falling = 0 }) {
    const colours = COLOURS[look], { back, front } = this;
    back.pixels.fill(0);
    front.pixels.fill(0);
    for (const ring of rings) this.paintRing(back, ring, colours, false);
    this.paintBody(colours, STREAKS.climb[look], climbed / PIXEL, thins, gone / PIXEL, (SHEETS.apart / PIXEL) * falling);
    for (const ring of rings) this.paintRing(front, ring, colours, true);
    back.show();
    front.show();
  }

  paintBody(colours, climb, climbed, thins, gone, apart) {
    const { back: { pixels, width, height }, front, line: { count, x, y, half, dx, dy } } = this, patches = loosePatches(), tones = TONE_NAMES.map(name => colours[name]), { white } = colours, fray = 235 / (EDGE.to - EDGE.from);
    for (let i = 0, more = 0; i < count; ) {
      const next = Math.min(count - 1, i + 1), between = Math.ceil(Math.abs(half[next] - half[i]) / STEP.across) || 1;   // (where it widens fast its steps are finer)
      const wide = half[i] + ((half[next] - half[i]) * more) / between, along = (i + more / between) * STEP.along, atX = x[i] + ((x[next] - x[i]) * more) / between, atY = y[i] + ((y[next] - y[i]) * more) / between, wayX = dx[i], wayY = dy[i];
      if (++more >= between) { more = 0; i++; }
      if (wide < 0.5) continue;
      const moved = along + climbed, part = i / count, least = part > thins ? (235 * (part - thins)) / (1 - thins) : 0, steps = Math.ceil((2 * EDGE.to * wide) / STEP.across);
      for (let step = 0; step <= steps; step++) {
        const out = EDGE.to * ((2 * step) / steps - 1), side = out < 0 ? -out : out, across = out * wide, round = across * (1 + 0.45 * out * out), wound = moved + round * climb;
        const patch = patches[(((wound * STREAKS.fine) | 0) & 127) * 128 + (((round * STREAKS.round + moved * STREAKS.up) | 0) & 127)];
        if (patch < least || (side > EDGE.from && patch < (side - EDGE.from) * fray)) continue;
        const low = side < 1 ? Math.sqrt(1 - out * out) * wide * FLAT : 0;
        if (gone > 0 && along + low < gone + 6 * LOOSE[across & 255] + apart * LOOSE[(across / SHEETS.wide) & 255]) continue;
        const column = Math.round(atX + wayY * across + wayX * low), row = Math.round(atY - wayX * across + wayY * low);
        if (column < 0 || row < 0 || column >= width || row >= height) continue;
        const light = patch + LIGHTS[LIGHT_MIDDLE + Math.round(out * LIGHT_STEPS)], thread = wound / THREADS.every, which = Math.floor(thread);
        let tone = 0;
        while (tone < TONES.length && light > TONES[tone]) tone++;
        const isThread = thread - which < THREADS.wide && hash(which, Math.floor((round + moved * 0.3) / THREADS.bit), 155) < THREADS.shown;
        (isThread || tone >= FRONT_FROM ? front.pixels : pixels)[row * width + column] = isThread ? white : tones[tone];
      }
    }
  }

  /** The half of a ring that is nearer (isNear), or the other: an open round of water, like the stroke of a dry brush. */
  paintRing({ pixels, width, height }, { at, climb, radius, from, long, wide, seed, flat = FLAT, tone = 'white' }, colours, isNear) {
    const { count, x, y, half, dx, dy } = this.line, stepAt = part => Math.max(0, Math.min(count - 1, Math.round((at + climb * part) / PIXEL / STEP.along))), radiusAt = i => radius(half[i] * PIXEL) / PIXEL;
    const thick = (wide / PIXEL) * (isNear ? 1 : 0.8), steps = Math.ceil((long * TURN * Math.max(radiusAt(stepAt(0)), radiusAt(stepAt(0.5)), radiusAt(stepAt(1)))) / STEP.along), by = isNear || tone !== 'white' ? RING.strands[tone] : RING.far;
    const most = Math.ceil(thick / 2 / RING.strand) + 1, strands = Array.from({ length: 2 * most + 1 }, (_, i) => ({ start: RING.frayed * hash(i, seed, 156), end: 1 - RING.frayed * hash(i, seed, 157), colour: colours[by[Math.floor(hash(i, seed, 158) * by.length)]] }));
    let lastX = 0, lastY = 0, hereX = 0, hereY = 0, near = 0;
    for (let step = -1; step <= steps + 1; step++) {
      const part = step / steps, angle = (from + long * part) * TURN, along = (at + climb * part) / PIXEL, i = stepAt(part), R = radiusAt(i);
      const across = Math.cos(angle) * R, nextNear = Math.sin(angle), low = nextNear * R * flat + along - i * STEP.along;   // (before its tip, or past its end, it goes on straight)
      const nextX = x[i] + dy[i] * across + dx[i] * low, nextY = y[i] - dx[i] * across + dy[i] * low;
      if (step > 0 && near >= 0 === isNear) {
        const here = Math.min(1, Math.max(0, part - 1 / steps)), wayX = nextX - lastX, wayY = nextY - lastY, way = Math.sqrt(wayX * wayX + wayY * wayY) || 1, sideX = -wayY / way, sideY = wayX / way, full = thick * Math.sin(Math.PI * here);
        for (let out = -full / 2; out <= full / 2; out += STEP.across) {
          const { start, end, colour } = strands[Math.floor(out / RING.strand) + most];
          if (here < start || here > end) continue;
          const column = Math.round(hereX + sideX * out), row = Math.round(hereY + sideY * out);
          if (column >= 0 && row >= 0 && column < width && row < height) pixels[row * width + column] = colour;
        }
      }
      lastX = hereX; lastY = hereY; hereX = nextX; hereY = nextY; near = nextNear;
    }
  }
}
