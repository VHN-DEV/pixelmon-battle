// The water arena's change of field as it is seen, after the Pokémon Arena 2D trailer (Big Kid Nation), second for second: the stadium's
// lights go out one section after the other, latches open along the seam of the grass pitch, steam blows out of it, its halves slide
// apart under the deck over a pit (pool-pit.js), jets shoot out of the pool's pipes and the water runs in from both ends, low at first;
// where its fronts meet the foam flies, then it rises to the deck, the platforms with it, and the lights come on again.
// pool-change.js runs it and says when what happens in the battle. It is drawn over the arena's floor, in the hole in the deck only.
import { hash, noise, smoothstep } from '/offline/js/field-paint.js';
import { waterPath } from '/offline/js/pool-ice.js';
import { stillWater } from '/offline/js/pool-paint.js';
import { paintPit, pitDepth } from '/offline/js/pool-pit.js';
import { packed, PIXEL, pixelPicture } from '/offline/js/pool-pixels.js';
import { PoolSurface } from '/offline/js/pool-water.js';

/** When what begins, ticks (60 a second): the lights go out, the latches open, the steam, the halves slide, the water comes, its fronts
 *  meet, it rises to the deck; from `swap` on the pool itself is drawn (pool.js); the lights come on; all is over. */
export const OPENING = { lightsOut: 54, latches: 132, steam: 168, slide: 216, apart: 288, water: 312, meet: 384, rise: 390, full: 450, swap: 452, lightsOn: 480, over: 530 };

/** px on an arena this long; a longer one's are bigger as much. */
const FINE_LONG = 1440;
/** The lights: so many sections from left to right, going out one every so many ticks, each glowing warm for a moment first; coming on
 *  faster, one of them flickering. How dark it is then round the pool and over it. */
const LIGHTS = { sections: 6, outEvery: 8, warmTicks: 6, onEvery: 4, flickers: 4, flicker: [5, 11], round: 'rgba(4, 7, 18, 0.73)', warm: 'rgba(120, 62, 24, 0.55)', over: 0.45 };
/** The rim round the hole is lit as what is in it, px. */
const RIM_PX = 18;
/** The seam: steel, half as wide as this, px, lit along both edges, and latches this far apart, opening from both ends, a pair every so
 *  many ticks. */
const SEAM = { half: 4, latches: 8, apart: 104, every: 9, slides: 8, appears: 14 };
const STEEL = { rail: 'rgb(80, 94, 93)', lit: 'rgb(135, 154, 142)', edge: 'rgb(233, 239, 242)', shade: 'rgba(3, 5, 9, 0.5)', shadePx: 12 };
const LATCH = { outline: 'rgb(12, 14, 18)', left: 'rgb(46, 50, 58)', right: 'rgb(98, 102, 110)', bolt: 'rgb(240, 196, 88)', shut: 'rgb(226, 62, 58)', open: 'rgb(130, 226, 200)' };
/** Steam: a nozzle every so many px along the edge of each half, those of the one between those of the other, so many puffs from it a tick:
 *  how far aside one leaves, px, how fast it goes up and to the right, px a tick, how long it lasts, how big it is when it leaves and when
 *  it is gone, px. */
const STEAM = { apart: 74, puffs: 1.5, aside: [-9, 6], rise: [1.6, 3.4], drift: [-0.2, 0.62], life: [20, 38], size: [5, 16], alpha: 0.38, colour: 'rgb(204, 210, 215)' };
/** The water's fronts: ragged by so many px, in long waves and in small steps; the line of foam along them, the churned water behind it
 *  and how far squares of it fly ahead, PIXELs; so many squares to a front. */
const FRONT = { waves: 16, wavePx: 30, steps: 7, stepPx: 5, line: [1.5, 5], churn: 14, ahead: 32, squares: 44, flies: 26 };
/** Where they meet: so many squares of foam, spreading from so far to each side to so far, PIXELs, gone after so many ticks. */
const MEETING = { squares: 1700, from: 11, to: 24, ticks: 74 };
const FOAM = [packed(238, 244, 248, 0.96), packed(206, 224, 238, 0.92)];
const CHURNED = packed(178, 208, 232, 0.72);
/** The foam's picture: this wide, PIXELs, the front (or the middle) at so many from its left. */
const FOAM_WIDE = 64;
const FRONT_AT = 26;
/** The jets: how fast they shoot out, ticks; how far below the water's far edge they strike it, px, when it is low and when it is full;
 *  how much those near the ends lean to the middle, px for the whole arena's width; how wide they are; the foam where they strike. */
const JETS = { out: 9, strike: [59, 20], lean: 93, wide: 15, splash: [34, 12.5], dies: 40, stream: 'rgba(185, 215, 235, 0.42)', core: 'rgba(236, 246, 252, 0.6)', foam: 'rgba(195, 215, 235, 0.8)' };
/** The platforms on the pit's floor, unlit; their shadows there; the stands' stone seen from the pit, and their shadow on low water. */
const UNLIT = 'rgba(10, 8, 8, 0.71)';
const PIT_SHADOW = 'rgba(3, 5, 9, 0.5)';
const STAND_SIDE = { colour: 'rgb(74, 68, 62)', line: 'rgb(34, 30, 34)', px: 9 };
const STAND_SHADOW = 'rgba(8, 26, 70, 0.14)';

const clamp01 = t => Math.min(1, Math.max(0, t));
const between = ([from, to], t) => from + (to - from) * t;
const newCanvas = (width, height) => Object.assign(document.createElement('canvas'), { width, height });

/** The box of whole pixels round the hole. */
function boxOf({ pool }) {
  const x = Math.floor(pool.x0), y = Math.floor(pool.y0);
  return { x, y, width: Math.ceil(pool.x1) - x, height: Math.ceil(pool.y1) - y };
}

/**
 * Paints what the opening shows besides the two floors, in steps, as floorPainting does (pool-paint.js).
 * @param {import('/offline/js/pool-plan.js').PoolPlan} plan
 * @param {{ painting: HTMLCanvasElement, platforms: { whole: HTMLCanvasElement }[] }} pictures the pool's (pool.js, makePool)
 * @yields {undefined} after each step
 * @returns {Generator<undefined, { pit: HTMLCanvasElement, wall: HTMLCanvasElement, water: HTMLCanvasElement, unlit: HTMLCanvasElement[] }>}
 *   wall: the pool's own below its rim; water: all of it, under the stands too; unlit: the platforms in the dark
 */
export function* paintOpening(plan, { painting, platforms }) {
  const box = boxOf(plan), bare = waterPath({ ...plan, stands: [] }), margin = (painting.width - Math.ceil(plan.width)) / 2;
  const pit = paintPit(plan);
  yield;
  const cut = (path, rule) => {
    const canvas = newCanvas(box.width, box.height), context = canvas.getContext('2d');
    context.translate(-box.x, -box.y);
    context.save();
    context.clip(path, rule);
    context.drawImage(painting, -margin, -margin);
    context.restore();
    return [canvas, context];
  };
  const aboveWater = new Path2D();
  aboveWater.rect(0, 0, plan.width, plan.height);
  aboveWater.addPath(bare);
  const [wall] = cut(aboveWater, 'evenodd'), [water, context] = cut(bare);
  yield;
  context.clip(bare);
  const reach = Math.ceil(plan.wall + (8 * plan.long) / 720);   // (the stand's own shadow on the still water, pool-paint.js, goes with it)
  for (const stand of plan.stands) {
    const x = Math.floor(Math.max(stand.x0, plan.pool.x0)), y = Math.floor(Math.max(stand.y0, plan.pool.y0));
    const width = Math.ceil(Math.min(stand.x1 + reach, plan.pool.x1)) - x, height = Math.ceil(Math.min(stand.y1 + reach, plan.pool.y1)) - y;
    context.drawImage(stillWater(plan, x, y, width, height), x, y);
    yield;
  }
  const unlit = platforms.map(({ whole }) => {
    const canvas = newCanvas(whole.width, whole.height), dark = canvas.getContext('2d');
    dark.drawImage(whole, 0, 0);
    dark.globalCompositeOperation = 'source-atop';
    dark.fillStyle = UNLIT;
    dark.fillRect(0, 0, canvas.width, canvas.height);
    return canvas;
  });
  return { pit, wall, water, unlit };
}

/** The pitch as it is now, with all that moves have left on it, as a picture: it goes with its halves. */
export function pitchPicture(b, plan) {
  const { x, y, width, height } = boxOf(plan), canvas = newCanvas(width, height), context = canvas.getContext('2d'), { ground, decals } = b;
  context.translate(-x, -y);
  context.drawImage(ground, (plan.width - ground.width) / 2, (plan.height - ground.height) / 2);
  decals.flush();
  context.drawImage(decals.canvas, 0, 0);
  const out = b.fighters.filter(f => f && !f.hidden);   // (as if nobody were on it: the glow under a Gigantamax one goes with that, not with the grass)
  for (const f of out) f.hidden = true;
  for (const visual of b.visuals) if (visual.layer === 'ground' && visual.draw && !visual.dead) { context.save(); visual.draw(context, b.frame, visual.age); context.restore(); }
  for (const f of out) f.hidden = false;
  return canvas;
}

export class PoolOpening {
  /**
   * @param {import('/offline/js/pool.js').PoolArena} pool the pool it opens to, not shown yet
   * @param {import('/offline/js/field-liquid.js').FieldLiquid} liquid its water
   * @param {object} scenery from paintOpening
   * @param {HTMLCanvasElement} pitch from pitchPicture
   */
  constructor(pool, liquid, scenery, pitch) {
    const { plan } = pool, { width, height, long, pool: hole } = plan;
    Object.assign(this, { pool, liquid, scenery, pitch, plan, time: 0, steam: [], box: boxOf(plan), scale: long / FINE_LONG, depth: pitDepth(plan) - plan.wall });
    const bare = { ...plan, stands: [] };   // (low, the water goes on under the stands)
    this.hole = waterPath({ ...plan, wall: 0 });
    this.water = waterPath(bare);
    this.surface = new PoolSurface(liquid.waves, bare, pool.grid);
    // (along the arena, from the far or the left end on, the pitch parts and the water comes; across it the seam runs)
    this.upright = height > width;
    this.along = this.upright ? { from: hole.y0, to: hole.y1 } : { from: hole.x0, to: hole.x1 };
    this.across = this.upright ? { from: hole.x0, to: hole.x1 } : { from: hole.y0, to: hole.y1 };
    this.middle = (this.along.from + this.along.to) / 2;
    this.foam = pixelPicture(FOAM_WIDE, Math.ceil((this.across.to - this.across.from) / PIXEL));
  }

  /** How far the halves have slid from the middle, px: all the way under the deck at half the pool's length. */
  get gap() {
    const t = (clamp01((this.time - OPENING.slide) / (OPENING.apart - OPENING.slide)) * 1.047);
    return Math.min(1, 0.62 * t + 0.32 * t * t) * (this.along.to - this.middle);
  }

  /** How much lower than when the pool is full the water lies, px. */
  get low() {
    return this.depth * (1 - smoothstep((this.time - OPENING.rise) / (OPENING.full - OPENING.rise)));
  }

  /** Where the water's two fronts are along the arena: each from its end to the middle. */
  get fronts() {
    const t = clamp01((this.time - OPENING.water) / (OPENING.meet - OPENING.water)), share = t * (1.25 - 0.25 * t), { from, to } = this.along;
    const far = this.upright ? from + this.plan.wall + this.low : from, middle = (far + to) / 2;
    return [far + (middle - far) * share, to - (to - middle) * share];
  }

  tick() {
    const { time } = this, { across, scale } = this;
    this.time++;
    for (const puff of this.steam) { puff.age++; puff.right += puff.drift; puff.up += puff.rise; puff.rise *= 0.97; }
    this.steam = this.steam.filter(puff => puff.age < puff.life);
    if (time >= OPENING.steam && time < OPENING.apart) {
      const apart = STEAM.apart * scale;
      for (const side of [-1, 1]) for (let at = across.from + apart * (0.5 + side * 0.25); at < across.to; at += apart) for (let more = STEAM.puffs; Math.random() < more; more--) this.puff(side, at);
    }
    if (time < OPENING.water || time >= OPENING.swap) return;
    this.liquid.tick();
    this.pool.tick();
    if (time === OPENING.meet) for (let at = across.from; at < across.to; at += 40 * scale) this.liquid.press(...this.floorAt(this.middle, at), 26 * scale, 5);
  }

  /** A point of the floor by how far along and across the arena it is. */
  floorAt(along, across) {
    return this.upright ? [across, along] : [along, across];
  }

  /** A puff of steam from a place on the edge of a half (side: -1, 1): it goes with that. */
  puff(side, across) {
    const { scale } = this, any = range => between(range, Math.random());
    this.steam.push({ side, across, right: any(STEAM.aside) * scale, up: any([-3, 3]) * scale, drift: any(STEAM.drift) * scale, rise: any(STEAM.rise) * scale, age: 0, life: any(STEAM.life) });
  }

  // ---------- on the floor ----------

  /** context: in floor px. */
  draw(context, frame) {
    const { time } = this, smoothing = context.imageSmoothingEnabled;
    context.save();
    context.imageSmoothingEnabled = false;
    if (time < OPENING.swap) {
      context.clip(this.hole, 'evenodd');
      if (time > OPENING.slide) this.drawPit(context, frame);
      if (time < OPENING.apart) this.drawHalves(context);
      if (time > OPENING.slide) this.drawStandSides(context);
    }
    if (time >= OPENING.water) this.drawJets(context);
    context.restore();
    this.drawSteam(context);
    context.imageSmoothingEnabled = smoothing;
  }

  /** Drawn from here on in px along and across the arena, whichever way it is held. */
  turned(context) {
    if (this.upright) context.transform(0, 1, 1, 0, 0, 0);
  }

  /** The two halves of the pitch, each as far out as it has slid, with the seam's rails and latches on their edges. */
  drawHalves(context) {
    const { gap, box, pitch, middle, along, across, time } = this, length = across.to - across.from, seen = clamp01((time - OPENING.lightsOut) / SEAM.appears);
    for (const side of [-1, 1]) {
      context.save();
      const strip = (from, wide, colour, alpha = 1) => {
        context.save();
        this.turned(context);
        context.globalAlpha = alpha;
        context.fillStyle = colour;
        context.fillRect(middle + side * (gap + from) - (side < 0 ? wide : 0), across.from, wide, length);
        context.restore();
      };
      if (gap) strip(-STEEL.shadePx, STEEL.shadePx, STEEL.shade);
      const half = new Path2D(), [from, to] = side < 0 ? [along.from, middle - gap] : [middle + gap, along.to];
      if (to > from) { const [x, y] = this.floorAt(from, across.from), [wide, high] = this.floorAt(to - from, length); half.rect(x, y, wide, high); }
      context.clip(half);
      const [x, y] = this.floorAt(side * gap, 0);
      context.drawImage(pitch, box.x + x, box.y + y);
      strip(0, SEAM.half, STEEL.rail, seen);
      strip(SEAM.half - PIXEL, PIXEL, STEEL.lit, seen);
      if (gap) strip(0, PIXEL, STEEL.edge);
      context.restore();
    }
    if (seen === 1) this.drawLatches(context);
  }

  /** Latches hold the halves together; open, each one's bolt is drawn back into the first half, and the latch goes with that. */
  drawLatches(context) {
    const { gap, middle, across, time, scale } = this, centre = (across.from + across.to) / 2;
    context.save();
    this.turned(context);
    const put = (colour, x, y, wide, high) => { context.fillStyle = colour; context.fillRect(x, y, wide, high); };
    for (let i = 0; i < SEAM.latches; i++) {
      const fromEnd = Math.min(i, SEAM.latches - 1 - i), since = time - OPENING.latches - fromEnd * SEAM.every, drawn = clamp01(since / SEAM.slides), lamp = since > 0 ? LATCH.open : LATCH.shut;
      const x = Math.round((middle - gap) / PIXEL) * PIXEL, y = Math.round((centre + (i - (SEAM.latches - 1) / 2) * SEAM.apart * scale) / PIXEL) * PIXEL;
      put(LATCH.outline, x - 9, y - 6, gap ? 9 : 18, 12);
      put(LATCH.left, x - 7, y - 4, 7, 8);
      if (!gap) put(LATCH.right, x + 1, y - 4, 6, 8);
      put(LATCH.outline, x - 6 - drawn * 6, y - 1, 9, 4);
      put(LATCH.bolt, x - 5 - drawn * 7, y, 8, 2);
      put(lamp, x - 5, y - 4, PIXEL, PIXEL);
      if (!gap) put(lamp, x + 4, y - 4, PIXEL, PIXEL);
      // (a puff as it opens)
      if (since >= 0 && since < 14) { context.globalAlpha = 0.4 * (1 - since / 14); put(STEAM.colour, x - 4 - since * 0.3, y - 6 - since * 0.5, 7 + since * 0.4, 6 + since * 0.3); context.globalAlpha = 1; }
    }
    context.restore();
  }

  /** The pit, and what has come of the water into it. */
  drawPit(context, frame) {
    const { box, scenery, low, time, plan, pool } = this, isFlooding = time >= OPENING.water, [first, second] = this.fronts;
    context.drawImage(scenery.pit, box.x, box.y);
    context.drawImage(scenery.wall, box.x, box.y);
    const isAfloat = ({ x, y, rx, ry }) => { const [at, half] = this.upright ? [y + low, ry] : [x, rx]; return isFlooding && (at - half < first || at + half > second); };
    plan.platforms.forEach((platform, i) => { if (!isAfloat(platform)) this.drawOnFloor(context, platform, i); });
    if (!isFlooding) return;
    context.save();
    if (time < OPENING.meet) context.clip(this.flooded([first, second]));
    context.translate(0, low);
    context.drawImage(scenery.water, box.x, box.y);
    this.surface.draw(context, frame);
    context.fillStyle = STAND_SHADOW;
    for (const { x0, x1, y1 } of plan.stands) context.fillRect(x0, y1 - low, x1 - x0 + 8, low);
    context.restore();
    context.save();
    context.translate(0, low);
    context.imageSmoothingEnabled = true;
    for (const platform of pool.platforms) if (isAfloat(platform)) pool.drawAfloat(context, platform, frame);
    context.imageSmoothingEnabled = false;
    context.clip(this.water);
    context.translate(0, -low);
    if (time < OPENING.meet) { this.drawFront(context, first, 1, 1); this.drawFront(context, second, -1, 2); }
    else if (time < OPENING.meet + MEETING.ticks) this.drawMeeting(context, first);
    context.restore();
  }

  /** A platform on the pit's floor, in the dark. */
  drawOnFloor(context, { x, y, rx, ry, wall }, i) {
    const { picture } = this.pool.platforms[i], canvas = this.scenery.unlit[i], fine = picture.whole.width / (2 * picture.x), down = this.depth;
    context.fillStyle = PIT_SHADOW;
    context.beginPath();
    context.ellipse(x + 5, y + down + wall + 5, rx + 2, ry + 1, 0, 0, Math.PI * 2);
    context.fill();
    context.imageSmoothingEnabled = true;
    context.drawImage(canvas, x - picture.x, y + down - picture.y, canvas.width / fine, canvas.height / fine);
    context.imageSmoothingEnabled = false;
  }

  /** The stands hang over the pit: their near side shows. */
  drawStandSides(context) {
    const px = STAND_SIDE.px * this.scale;
    for (const { x0, x1, y1 } of this.plan.stands) {
      context.fillStyle = STAND_SIDE.colour; context.fillRect(x0, y1, x1 - x0, px);
      context.fillStyle = STAND_SIDE.line; context.fillRect(x0, y1 + px, x1 - x0, 1);
    }
  }

  // ---------- the water coming in ----------

  /** How far a front runs ahead at a row of it, PIXELs: ragged, and never the same for long. seed: which front. */
  raggedAt(row, seed) {
    const { time } = this, { waves, wavePx, steps, stepPx } = FRONT;
    return Math.round((noise(row, time * 0.35, wavePx / PIXEL, seed + 200) - 0.5) * (waves / PIXEL) + (noise(row, time * 0.8, stepPx / PIXEL, seed + 210) - 0.5) * (steps / PIXEL));
  }

  /** What the water covers so far: from each end to its front. */
  flooded(fronts) {
    const path = new Path2D(), { across, along } = this;
    fronts.forEach((front, i) => {
      const side = i ? -1 : 1, end = i ? along.to + 9 : along.from - 9;
      path.moveTo(...this.floorAt(end, across.from));
      for (let row = 0; row < this.foam.height; row += 2) {
        const at = front + side * this.raggedAt(row, i + 1) * PIXEL;
        path.lineTo(...this.floorAt(at, across.from + row * PIXEL));
        path.lineTo(...this.floorAt(at, across.from + (row + 2) * PIXEL));
      }
      path.lineTo(...this.floorAt(end, across.to + 9));
      path.closePath();
    });
    return path;
  }

  /** A front's foam: a thick broken line, churned water behind it, squares thrown ahead. side: 1: it runs from the first end, -1: from the other. */
  drawFront(context, front, side, seed) {
    const { foam: { pixels, width, height }, time } = this, beat = time >> 2;
    pixels.fill(0);
    for (let row = 0; row < height; row++) {
      const edge = FRONT_AT + this.raggedAt(row & ~1, seed), thick = between(FRONT.line, noise(row, beat * 3, 4, seed + 220) ** 1.4), far = FRONT.churn * (0.4 + noise(row, beat * 2, 9, seed + 230));
      for (let column = Math.max(0, Math.floor(edge - thick - far)); column <= edge; column++) {
        const behind = edge - column;
        if (behind < thick) pixels[row * width + column] = FOAM[hash(column, row, beat) > 0.8 ? 1 : 0];
        else if (hash(column >> 1, row, beat + seed * 50) < 0.7 * (1 - (behind - thick) / far)) pixels[row * width + column] = hash(column, row, 240) > 0.5 ? CHURNED : FOAM[1];
      }
    }
    for (let n = 0; n < FRONT.squares; n++) {
      const turn = Math.floor((time + n * 7) / FRONT.flies), part = ((time + n * 7) % FRONT.flies) / FRONT.flies, row = Math.floor(hash(n, turn, seed + 250) * height);
      this.square(FRONT_AT + 3 + Math.round((0.15 + part) * hash(n, turn, seed + 260) * FRONT.ahead), row - Math.round(part * (1 - part) * 14 * hash(n, turn, 261)), hash(n, turn, 262) > 0.45 ? 2 : 1);
    }
    this.showFoam(context, front, side, FRONT_AT);
  }

  /** Where the fronts have met: foam all along the middle, spreading and breaking up. */
  drawMeeting(context, middle) {
    const { foam: { pixels, height } } = this, part = (this.time - OPENING.meet) / MEETING.ticks, spread = between([MEETING.from, MEETING.to], part);
    pixels.fill(0);
    for (let n = 0; n < MEETING.squares; n++) {
      if (hash(n, 1, 270) < part * 1.15) continue;
      const aside = (hash(n, 2, 271) + hash(n, 3, 272) - 1) * spread;
      this.square(Math.round(FOAM_WIDE / 2 + aside), Math.floor(hash(n, 4, 273) * height), hash(n, 5, 274) > 0.55 - part * 0.3 ? 1 : 2);
    }
    this.showFoam(context, middle, 1, FOAM_WIDE / 2);
  }

  /** A square of foam in its picture, so many PIXELs wide. */
  square(column, row, size) {
    const { pixels, width, height } = this.foam, colour = FOAM[(column + row) % 5 ? 0 : 1];
    for (let y = Math.max(0, row); y < Math.min(height, row + size); y++) for (let x = Math.max(0, column); x < Math.min(width, column + size); x++) pixels[y * width + x] = colour;
  }

  /** The foam's picture laid along a line across the arena. at: the picture's column on the line. */
  showFoam(context, line, side, at) {
    const { foam, across } = this;
    foam.show();
    context.save();
    this.turned(context);
    context.translate(Math.round(line / PIXEL) * PIXEL, across.from);
    context.scale(side * PIXEL, PIXEL);
    context.drawImage(foam.canvas, -at, 0);
    context.restore();
  }

  /** The jets that fill the pool, from the pipes under its far rim, bending towards the middle, a disc of foam where each strikes the water. */
  drawJets(context) {
    const { plan, time, scale, low, depth } = this, out = Math.min(1, (time - OPENING.water) / JETS.out), left = 1 - clamp01((time - OPENING.full) / JETS.dies);
    if (left <= 0) return;
    const top = plan.pool.y0 + 2, bottom = plan.pool.y0 + plan.wall + low + between([JETS.strike[1], JETS.strike[0]], low / depth) * scale * left, end = top + (bottom - top) * out;
    for (const { x } of plan.pipes) {
      const lean = (0.5 - x / plan.width) * JETS.lean * scale * (low / depth), sway = Math.sin(time * 0.7 + x) * 0.8, foot = x + lean * out + sway;
      if (out === 1) {
        context.fillStyle = JETS.foam;
        context.beginPath();
        context.ellipse(foot, bottom, JETS.splash[0] * scale * left * (1 + Math.sin(time * 0.9 + x) * 0.04), JETS.splash[1] * scale * left, 0, 0, Math.PI * 2);
        context.fill();
        context.fillStyle = 'rgba(238, 244, 248, 0.9)';
        for (let n = 0; n < 9; n++) {
          const beat = (time >> 2) + n * 31, angle = hash(n, beat, 280) * Math.PI * 2, away = (1 + hash(n, beat, 281) * 0.5) * scale * left;
          context.fillRect(Math.round((foot + Math.cos(angle) * JETS.splash[0] * away) / PIXEL) * PIXEL, Math.round((bottom + Math.sin(angle) * JETS.splash[1] * away) / PIXEL) * PIXEL, PIXEL, PIXEL);
        }
      }
      for (const [wide, colour] of [[1, JETS.stream], [0.66, JETS.stream], [0.26, JETS.core]]) {
        context.lineWidth = JETS.wide * scale * wide * (0.6 + 0.4 * left);
        context.strokeStyle = colour;
        context.beginPath();
        context.moveTo(x, top);
        context.quadraticCurveTo(x + (foot - x) * 0.25, top + (end - top) * 0.45, foot, end);
        context.stroke();
      }
    }
  }

  drawSteam(context) {
    context.save();
    context.fillStyle = STEAM.colour;
    for (const { side, across, right, up, age, life } of this.steam) {
      const part = age / life, size = between(STEAM.size, Math.sqrt(part)) * this.scale, [x, y] = this.floorAt(this.middle + side * (this.gap + 2), across);
      context.globalAlpha = STEAM.alpha * (1 - part) ** 0.7;
      context.fillRect(Math.round(x + right - size / 2), Math.round(y - up - size / 2), Math.round(size), Math.round(size));
    }
    context.restore();
  }

  // ---------- the lights ----------

  /** The dark over the arena and whoever is in it. context: in floor px. */
  drawDark(context) {
    const { time, plan: { width, height, pool } } = this, { sections, outEvery, warmTicks, onEvery, flickers, flicker } = LIGHTS;
    if (time < OPENING.lightsOut) return;
    const far = 3 * Math.max(width, height), margin = width * 0.16, wide = (width + 2 * margin) / sections;
    const lit = { x0: pool.x0 - RIM_PX, y0: pool.y0 - RIM_PX, x1: pool.x1 + RIM_PX, y1: pool.y1 + RIM_PX };
    let dark = 0;
    for (let i = 0; i < sections; i++) {
      const since = time - OPENING.lightsOut - i * outEvery, back = time - OPENING.lightsOn - i * onEvery, isBack = back >= 0 && !(i === flickers && back >= flicker[0] && back < flicker[1]);
      if (since < 0 || isBack) continue;
      dark++;
      const x0 = i ? i * wide - margin : -far, x1 = i < sections - 1 ? (i + 1) * wide - margin : far;
      context.beginPath();
      context.rect(x0, -far, x1 - x0, 2 * far);
      const from = Math.max(x0, lit.x0), to = Math.min(x1, lit.x1);
      if (to > from) context.rect(from, lit.y0, to - from, lit.y1 - lit.y0);
      context.fillStyle = since < warmTicks ? LIGHTS.warm : LIGHTS.round;
      context.fill('evenodd');
    }
    context.fillStyle = `rgba(4, 7, 18, ${(LIGHTS.over * dark) / sections})`;
    context.fillRect(lit.x0, lit.y0, lit.x1 - lit.x0, lit.y1 - lit.y0);
  }
}
