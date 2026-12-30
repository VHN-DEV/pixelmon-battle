// Engine patch 92-legends-aura: the lava of Groudon, which "expands the lands". Wherever it goes on foot, lava spills out ahead of it, and
// the ground it has passed over is molten rock, that cools: plates of black crust grow on it, the seams between them glow longest. Cold, it is
// black rock, part of the arena's floor until the battle ends. Primal Groudon stands in more of it, and it lasts longer.
//
// Whoever stands in it while it is hot is hurt a little, may be burned and wades slowly: not Fire types, not Groudon itself or who is on its
// side, nor who flies or floats. The computer's Pokémon walk round it and leap out of it, but for one that is about to strike by hand.
// Its heat does what fire does to ice, to water that lies about and to walls of ice; on a floor of ice or snow the trees close by burn too.
// Where grass grows it lights nothing: a grass fire would hurt Groudon's own side.
//
// The battle keeps one field of it (battle.pbLava) in cells, each with the tick at which it is cold. The picture of it is painted anew every
// few ticks and drawn in one piece: a phone would not keep up with its cells one by one.

/** By the sprite's dex. wide: half as wide as it stands in, times its radius; runs: a tongue of lava runs ahead of it every so many ticks as it
 *  walks, rests: and as it stands; stays: ticks until it is cold. */
const PB_LAVA_FROM = {
  '0383': { wide: 1.2, runs: 9, rests: 45, stays: 330 },
  '0383-0001': { wide: 1.6, runs: 6, rests: 20, stays: 540 },
};
PB_LAVA_FROM['0383p'] = PB_LAVA_FROM['0383-0001']; // (the engine's own Primal Groudon)

const PB_LAVA = {
  /** px of the arena a cell; how flat it lies; it is painted every so many ticks; a floor is looked at again after so many. */
  cell: 4,
  flat: 0.5,
  paints: 3,
  looks: 20,
  /** Plates of crust swim on it from the start, so much of the pattern; with so many ticks left they begin to close over it; so many ticks after it is
   *  cold it becomes part of the floor, all that has since the last time at once, every so many ticks. */
  open: 0.93,
  crusts: 250,
  fades: 30,
  hardens: 60,
  /** A tongue: how fast it starts, times its owner's radius, what it keeps of that a tick, how thick it is, how far it strays to a side, how long it runs. */
  tongue: { fast: 0.16, keeps: 0.95, thick: 0.4, strays: 0.8, lasts: 36 },
  /** It heats what it reaches every so many ticks; ice, which lies over it, it melts so many times as far as it is wide itself. */
  heats: 7,
  melts: 1.5,
  /** It is hot until so many ticks before it is cold: then the crust bears. Who stands in it loses this share of the whole HP every so many
   *  ticks, is burned with this chance each time, and is so much slower in it. (It is little beside a grass fire's 1/16: Groudon fights at close
   *  quarters, and its foe stands in lava for a quarter of the battle, mostly as it uses its own moves.) */
  bears: 130,
  hurts: 1 / 120,
  hurtsEvery: 90,
  burnChance: 0.02,
  slows: 0.2,
  /** The computer's Pokémon look so far ahead for it, px, and keep to the way out they have chosen for so many ticks. */
  sees: 26,
  leaves: 20,
};
/** What it glows by, a wave that runs through it. */
const PB_LAVA_WAVE = Float32Array.from({ length: 64 }, (_, n) => 0.5 + 0.5 * Math.sin((n / 32) * Math.PI));
/** Cold: from which part of a plate on (0: a seam, 1: its middle) it has which colour. */
const PB_LAVA_ROCK = [[0, [17, 12, 14]], [0.13, [70, 60, 58]], [0.27, [44, 37, 38]], [0.7, [52, 44, 44]]]; // prettier-ignore
/** Its colours, from the coldest: crust, the crust's rim, red, orange, gold, white hot. */
const PB_LAVA_TONES = [[27, 20, 23], [70, 30, 24], [186, 40, 12], [240, 104, 22], [255, 178, 52], [255, 240, 172]]; // prettier-ignore

/** Plates and the seams between them, 0 on a seam to 1 in the middle of a plate, on a square that repeats. */
const PB_LAVA_PLATES = (() => {
  const SIZE = 64,
    PLATES = 58,
    at = new Float32Array(SIZE * SIZE),
    middles = Array.from({ length: PLATES }, (_, n) => [pbCellHash(n, 1, 383) * SIZE, pbCellHash(n, 2, 383) * SIZE]),
    apart = (a, b) => Math.min(Math.abs(a - b), SIZE - Math.abs(a - b));
  for (let i = 0; i < at.length; i++) {
    let [near, next] = [Infinity, Infinity];
    for (const [x, y] of middles) {
      const far = Math.hypot(apart(x, i % SIZE), apart(y, Math.floor(i / SIZE)) * 1.7) + 1.2 * pbCellHash(i, 3, 383); // (flat, as the ground is seen, and ragged)
      if (far < near) [near, next] = [far, near];
      else if (far < next) next = far;
    }
    at[i] = Math.min(1, Math.max(0, next - near) / 6.5);
  }
  return { at, mask: SIZE - 1, SIZE };
})();

/**
 * The tone of a cell, -1 for none.
 * @param {number} left ticks until it is cold, less than 0 once it is
 * @param {number} plate 0 on a seam to 1 in the middle of a plate
 * @param {number} glow how much brighter it glows this moment, 0 to 1
 */
function pbLavaTone(left, plate, glow) {
  if (left <= -PB_LAVA.fades) return -1;
  const open = Math.min(1, Math.max(0, left) / PB_LAVA.crusts), // how much of a plate is still molten
    seam = open * PB_LAVA.open;
  if (plate >= seam) return plate < seam + 0.12 && left > 0 ? 1 : 0;
  const heat = 0.7 * (1 - plate / seam) + 0.5 * open + 0.25 * glow;
  return heat > 1.32 ? 5 : heat > 1.05 ? 4 : heat > 0.72 ? 3 : 2;
}

const pbLavaSide = (side) => 1 << ((side || 0) & 7);

class PbLavaField {
  constructor(b) {
    const { cell } = PB_LAVA,
      [wide, high] = [Math.ceil(b.W / cell), Math.ceil(b.H / cell)];
    Object.assign(this, { b, W: b.W, H: b.H, wide, high, cold: new Int32Array(wide * high), from: new Uint8Array(wide * high) });
    Object.assign(this, { tongues: [], box: null, hurtAt: new WeakMap() });
    Object.assign(this, { floors: new Int32Array(Math.ceil(wide / 4) * Math.ceil(high / 4)), picture: null });
    this.visual = b.visual({ layer: 'ground', owner: 'arena', update: () => this.tick(), draw: (ctx) => this.draw(ctx) });
  }

  /** Whether there is ground at a cell: neither water nor a lake of lava. Asked 16 px by 16, now and then: a floor may change. */
  isFloor(column, row) {
    const { b, floors, wide } = this,
      { cell, looks } = PB_LAVA,
      at = (row >> 2) * Math.ceil(wide / 4) + (column >> 2);
    if (!floors[at] || b.tick - Math.abs(floors[at]) > looks) {
      const [x, y] = [((column | 3) - 1) * cell, ((row | 3) - 1) * cell];
      floors[at] = pbFloorAt(b, x, y) ? b.tick + 1 : -b.tick - 1;
    }
    return floors[at] > 0;
  }

  /** Whether it is hot at a spot, and not only of the Groudon on that one's own side. (`from`: a bit for each side.) */
  isHotFor({ side }, x, y) {
    const { b, cold, from, wide, high } = this,
      [column, row] = [Math.round(x / PB_LAVA.cell), Math.round(y / PB_LAVA.cell)],
      i = row * wide + column;
    return (
      column >= 0 && row >= 0 && column < wide && row < high && cold[i] - b.tick > PB_LAVA.bears && (from[i] & ~pbLavaSide(side)) !== 0
    );
  }

  /** What it does to one that stands in it. */
  scorch(f) {
    const { b, hurtAt } = this,
      { hurts, hurtsEvery, burnChance } = PB_LAVA;
    if (!pbIsInLava(f) || b.tick - (hurtAt.get(f) ?? -1e9) < hurtsEvery) return;
    hurtAt.set(f, b.tick);
    b.chip(f, Math.max(1, Math.round(f.maxHp * hurts)));
    if (!f.status && b.rng.chance(burnChance)) b.applyStatus(b, f, 'brn');
  }

  /** The ground melts round a spot, `r` px to each side, and is cold after so many ticks, sooner at its uneven rim; `side`: whose lava it is. */
  melt(x, y, r, stays, side) {
    const { b, cold, from, wide, high } = this,
      { cell, flat } = PB_LAVA,
      { at, mask, SIZE } = PB_LAVA_PLATES,
      [rx, ry] = [r / cell, (r * flat) / cell],
      [midX, midY] = [x / cell, y / cell],
      [x0, x1] = [Math.max(0, Math.floor(midX - rx)), Math.min(wide - 1, Math.ceil(midX + rx))],
      [y0, y1] = [Math.max(0, Math.floor(midY - ry)), Math.min(high - 1, Math.ceil(midY + ry))];
    let melts = false;
    for (let row = y0; row <= y1; row++)
      for (let column = x0; column <= x1; column++) {
        const far = Math.hypot((column - midX) / rx, (row - midY) / ry) + 0.28 * at[(row & mask) * SIZE + (column & mask)];
        if (far > 1 || !this.isFloor(column, row)) continue;
        const i = row * wide + column;
        if (cold[i] <= b.tick) from[i] = 0;
        from[i] |= pbLavaSide(side);
        cold[i] = Math.max(cold[i], b.tick + Math.round(stays * (1 - 0.4 * far * far)));
        melts = true;
      }
    if (!melts) return false;
    const { box } = this;
    this.box = box ? [Math.min(box[0], x0), Math.min(box[1], y0), Math.max(box[2], x1), Math.max(box[3], y1)] : [x0, y0, x1, y1];
    return true;
  }

  tick() {
    const { b } = this,
      { tongue, flat, paints, heats } = PB_LAVA;
    this.tongues = this.tongues.filter((run) => {
      run.ang += 0.09 * Math.sin(b.tick * 0.21 + run.sways);
      run.x += Math.cos(run.ang) * run.speed;
      run.y += Math.sin(run.ang) * run.speed * (0.5 + flat / 2);
      run.speed *= tongue.keeps;
      if (b.tick % heats === 0) pbLavaHeats(b, run.x, run.y, run.r);
      return --run.left > 0 && this.melt(run.x, run.y, run.r * (0.55 + (0.45 * run.left) / tongue.lasts), run.stays, run.side);
    });
    if (b.phase === 'fight') for (const f of b.fighters) if (f) this.scorch(f);
    if (b.tick % paints === 0) this.paint();
    if (!this.box && !this.tongues.length) this.end();
  }

  end() {
    this.visual.dead = true;
    if (this.b.pbLava === this) this.b.pbLava = null;
  }

  paint() {
    const { b, box, cold, wide, high } = this;
    if (!box) return;
    if (!this.picture) {
      const canvas = new OffscreenCanvas(wide, high),
        ctx = canvas.getContext('2d', { willReadFrequently: true }),
        image = ctx.createImageData(wide, high);
      this.picture = { canvas, ctx, image, pixels: new Uint32Array(image.data.buffer) };
    }
    const { ctx, image, pixels } = this.picture,
      { at, mask, SIZE } = PB_LAVA_PLATES,
      hardens = b.tick % PB_LAVA.hardens === 0,
      [x0, y0, x1, y1] = box,
      tones = PB_LAVA_TONES.map((rgb) => pbPacked([...rgb, 1]));
    let hot = null;
    for (let row = y0; row <= y1; row++) {
      const sways = b.tick * 0.45 + 20 * Math.sin(row * 0.4 + b.tick * 0.02);
      for (let column = x0, i = row * wide + x0; column <= x1; column++, i++) {
        if (!cold[i]) continue;
        const plate = at[(row & mask) * SIZE + (column & mask)],
          tone = pbLavaTone(cold[i] - b.tick, plate, PB_LAVA_WAVE[(sways + column * 3) & 63]);
        if (tone < 0 && hardens) {
          if (this.isFloor(column, row)) pbHardenLava(b, column, row, plate);
          cold[i] = pixels[i] = 0;
        } else {
          pixels[i] = tones[Math.max(0, tone)];
          hot ||= [column, row, column, row];
          if (column < hot[0]) hot[0] = column;
          if (column > hot[2]) hot[2] = column;
          hot[3] = row;
        }
      }
    }
    ctx.putImageData(image, 0, 0, x0, y0, x1 - x0 + 1, y1 - y0 + 1);
    this.box = hot;
  }

  draw(ctx) {
    if (!this.box || !this.picture) return;
    const { cell } = PB_LAVA,
      [x0, y0, x1, y1] = this.box,
      [w, h] = [x1 - x0 + 1, y1 - y0 + 1];
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.picture.canvas, x0, y0, w, h, x0 * cell, y0 * cell, w * cell, h * cell);
    ctx.restore();
  }
}

/** Lava that is cold is rock: one cell of it, laid on the marks the floor has already, under those still to come. */
function pbHardenLava(b, column, row, plate) {
  const { cell } = PB_LAVA,
    [, rgb] = PB_LAVA_ROCK.findLast(([from]) => plate >= from);
  for (let y = row * cell; y < (row + 1) * cell; y++)
    for (let x = column * cell; x < (column + 1) * cell; x++) {
      const grain = 14 * pbCellHash(x, y, 39) - 7;
      b.decals.px(x, y, [rgb[0] + grain, rgb[1] + grain, rgb[2] + grain], 0.93, true);
    }
}

/** What its heat does where it lies: ice melts and water boils off, as under any fire. */
function pbLavaHeats(b, x, y, r) {
  if (pbFloorAt(b, x, y)?.freezes) return b.fireAt(x, y, r * PB_LAVA.melts);
  for (const water of [b.pbFlood, ...(b.pbPuddles || [])]) water?.touch(x, y, r, 'fire', 0.2);
  b.pbWalls?.warm(x, y, r, 0.2);
}

/** Every tick, for each fighter, before it moves: Groudon on foot stands in lava, and tongues of it run ahead the way it goes. Not on
 *  Royale's island, 32000 px each way: a field of all of it would take 256 MB. */
function pbPourLava(f) {
  const from = PB_LAVA_FROM[f.spec?.dex],
    { b } = f;
  if (!from || b.island || f.hidden || f.fainted || f.underground || f.frozen > 0 || f.z > 3) return;
  if (b.pbLava && (b.pbLava.W !== b.W || b.pbLava.H !== b.H)) b.pbLava.end(); // (another arena, or this one turned with the phone)
  const lava = (b.pbLava ||= new PbLavaField(b)),
    walks = Math.hypot(f.mvx, f.mvy) > 0.35,
    way = walks ? Math.atan2(f.mvy, f.mvx) : f.ang,
    { tongue, heats } = PB_LAVA;
  if (b.tick % 2 === 0) lava.melt(f.x, f.y + 2, f.radius * from.wide, from.stays, f.side);
  const turn = Math.floor(b.tick / (walks ? from.runs : from.rests));
  if (b.tick % (walks ? from.runs : from.rests) === 0) {
    const side = (2 * pbCellHash(turn, f.side || 0, 77) - 1) * tongue.strays;
    lava.tongues.push({
      ...{ x: f.x + Math.cos(way + side) * f.radius * 0.6, y: f.y + 2 + Math.sin(way + side) * f.radius * 0.3 },
      ...{ ang: way + side * 0.6, speed: f.radius * tongue.fast * (walks ? 1 : 0.6), r: f.radius * tongue.thick * from.wide },
      ...{ left: tongue.lasts, stays: from.stays, sways: turn * 1.7, side: f.side },
    });
  }
  if (b.tick % heats === 0) pbLavaHeats(b, f.x, f.y + 2, f.radius * from.wide);
}

/** Whether lava would hurt it: on its feet, neither a Fire type nor a Groudon. */
const pbFearsLava = (f) => !!f.b?.pbLava && aAt(f) && !f.types.includes('fire') && !PB_LAVA_FROM[f.spec?.dex];
const pbIsInLava = (f) => pbFearsLava(f) && f.b.pbLava.isHotFor(f, f.x, f.y);

/** How fast one can walk where it is, 1 on firm ground. */
const pbLavaSlows = (f) => (pbIsInLava(f) ? 1 - PB_LAVA.slows : 1);

/** Whether it is on its way to a strike by hand, and minds no lava. */
const pbGoesToStrike = (f) => (f.ai?.plan?.cat === 'phys' && pbStrikesSoon(f, 40)) || pbRunsTo(f.b, f) !== null;

const PB_EIGHT_WAYS = Array.from({ length: 8 }, (_, n) => (n * Math.PI) / 4);

/** Which way one of the computer's gets out of the lava it stands in soonest, rather away from its foe; null for one that stands in none, or
 *  is about to strike by hand. */
function pbLavaWayOut(f) {
  if (!pbIsInLava(f) || pbGoesToStrike(f)) return null;
  const { b, opp: foe, pbLavaExit: chosen } = f;
  if (b.tick < chosen?.until) return chosen.way;
  const away = Math.atan2(f.y - foe.y, f.x - foe.x),
    ways = PB_EIGHT_WAYS.map((turn) => away + turn).sort((one, other) => Math.cos(other - away) - Math.cos(one - away)),
    isFree = (way, far) => {
      const [x, y] = [f.x + Math.cos(way) * far, f.y + Math.sin(way) * far];
      return x > 20 && y > 20 && x < b.W - 20 && y < b.H - 20 && !b.pbLava.isHotFor(f, x, y);
    },
    far = [30, 55, 80].find((px) => ways.some((way) => isFree(way, px))),
    way = far ? ways.find((one) => isFree(one, far)) : away;
  f.pbLavaExit = { way, until: b.tick + PB_LAVA.leaves };
  return way;
}

/** Where one of the computer's walks that wants to go along (x, y): out of the lava it stands in; along the edge of what lies in its way,
 *  always to the side it has begun with; it waits where there is no way round. */
function pbRoundLava(f, x, y) {
  if (!pbFearsLava(f) || pbGoesToStrike(f)) return [x, y];
  const { pbLavaExit: exit } = f,
    out = f.b.tick < exit?.until ? exit.way : pbLavaWayOut(f), // (on, once it is out: it does not turn round at the very edge)
    wish = Math.hypot(x, y);
  if (out !== null) return [Math.cos(out), Math.sin(out)];
  if (wish < 0.1) return [x, y];
  const line = Math.atan2(y, x),
    far = f.radius + PB_LAVA.sees,
    side = f.pbLavaRound || 1;
  for (const turn of [0, 0.5, -0.5, 1, -1, 1.5, -1.5, 2, -2]) {
    const way = line + turn * side;
    if (f.b.pbLava.isHotFor(f, f.x + Math.cos(way) * far, f.y + Math.sin(way) * far)) continue;
    if (turn < 0) f.pbLavaRound = -side;
    return [Math.cos(way) * wish, Math.sin(way) * wish];
  }
  return [0, 0];
}
