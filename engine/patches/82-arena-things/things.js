// Engine patch 82-arena-things: rocks, blocks of ice, trees, pines, bushes and tall grass (grass.js) stand on the arenas out in the open,
// and moves act on them (docs/battle/tuong-tac-he.md, step 13).
//
// They stand among the engine's crates (battle.props.crates), so all that finds a crate finds them: blows, whoever runs or is thrown
// into them, Surf, winds, fires on the floor, the arena that turns. What a blow does goes by the type chart, a rock being of type Rock,
// ice Ice, a plant Grass, and by the move's power: they crack, or lose their leaves, before they break. Then there is what the matter does:
//   a rock glows in fire, and cracks when water or ice comes on it while it is hot
//   ice melts, sinks down and leaves a puddle; more ice mends it; it floats on Surf
//   a plant catches fire like a crate (57-elements, crates.js), from the side the fire came from; ice covers it with frost, and what is
//   frozen shatters; wind bends it and tears its leaves off; a tree is felled away from the blow
// Rocks, blocks of ice and trees stop what is shot straight at who stands behind them, if it is small enough to hide there, and wear by it as
// by any blow (57-elements, walls.js); bushes and grass stop nothing. The rules are the same in every view.

const PB_THINGS = {
  /** half: how near its middle one can come, battle units; tough: the power of the blows it takes; wide: its shadow; isOwn: it keeps its heat
   *  itself; covers: so far to each side it stops a shot. */
  rock: { types: ['rock'], name: 'ROCK', half: 13, high: 32, tough: 200, wide: 19, covers: 16, isOwn: true },
  ice: { types: ['ice'], name: 'ICE', half: 12, high: 36, tough: 120, wide: 17, covers: 14, floats: true, isOwn: true },
  /** Of plants: the heat that lights them, and the ticks they burn, as a crate's (PB_CRATE). */
  tree: { types: ['grass'], name: 'TREE', half: 5, high: 64, tough: 150, wide: 21, covers: 10, isPlant: true, lights: 26, burns: 520 },
  pine: { types: ['grass'], name: 'TREE', half: 5, high: 68, tough: 140, wide: 18, covers: 12, isPlant: true, lights: 22, burns: 460 },
  bush: { types: ['grass'], half: 9, high: 20, tough: 45, wide: 15, isPlant: true, lights: 16, burns: 230, isLow: true },
  /** loud: of its catching fire, where there are many. */
  grass: { types: ['grass'], half: 9, high: 13, tough: 22, wide: 0, isPlant: true, lights: 7, burns: 120, isLow: true, loud: 0.15 },
  /** (No thing that stands: puddles.js.) */
  puddle: { half: 24, isLow: true },
};

const PB_BLOWS = {
  /** A move strikes what stands beside its target this far off, battle units and more for its power, and, thrown from afar, what it flies over. */
  reach: [18, 6, 38],
  along: 9,
  /** The engine's impacts, by the square of their radius (beams make many small ones); a Pokémon 30 high thrown into it, for its speed; one that dashes into it. */
  impact: 0.04,
  thrown: 24,
  dashes: 40,
  /** Who is this much taller than the thing, or so many battle units wider to each side than what it covers, cannot hide behind it. */
  hides: { high: 1.25, wide: 6 },
  /** A shot it stops wears it so many times as much as a blow beside it. */
  stops: 1.6,
  /** One so many times as high as the thing walks it down. */
  tramples: 1.7,
  /** What is frozen, or hot and suddenly cooled, breaks so much more easily. */
  frozen: 2.2,
  /** Winds that cut. */
  mows: new Set(['Air Cutter', 'Razor Wind']),
  quench: 90,
};
const PB_ROCK_HEAT = { glows: 14, most: 80, settles: 0.13 };
/** Heat that melts a whole block; the sun, hail each tick; what ice brings back; when it is gone. */
const PB_ICE_MELTS = { heat: 150, sun: 1 / 2400, mends: 0.012, gone: 0.24 };
/** What of the frost on a plant, and of the wet, goes each tick; how much ice brings for each battle unit. */
const PB_THING_FROST = { settles: 1 / 1500, brings: 0.045, warms: 0.03 };

class PbThing {
  /**
   * @param {object} b the engine's battle
   * @param {'rock' | 'ice' | 'tree' | 'pine' | 'bush' | 'grass'} kind
   * @param {string} look its colours: of PB_ROCK_TONES, PB_LEAF_TONES, or 'ice'
   * @param {{ x: number, y: number }} spot
   * @param {number} seed
   */
  constructor(b, kind, look, { x, y }, seed) {
    Object.assign(this, PB_THINGS[kind], { b, kind, look, x, y, seed, alive: true, shake: 0 });
    Object.assign(this, {
      worn: 0,
      heat: 0,
      frost: 0,
      bare: 0,
      burnt: 0,
      left: 1,
      from: { x: 0, y: 0 },
      sway: { size: 0, at: 0, way: 1 },
      lean: null,
    });
    this.picture =
      kind === 'rock'
        ? pbPaintRock(seed, look)
        : kind === 'ice'
          ? pbPaintIce(seed)
          : kind === 'pine'
            ? pbPaintPine(seed, look === 'pine' && !!PB_THING_SNOWS[b.theme])
            : { tree: pbPaintTree, bush: pbPaintBush, grass: pbPaintGrass }[kind](seed, look);
    this.pieces = pbPieces(this.picture, seed, { bush: 8, grass: 4 }[kind] ?? 14);
  }

  get debris() {
    return pbDebrisOf(this.b);
  }

  get isFrozen() {
    return this.frost > 0.6;
  }

  /** How many times as easily as usual it breaks. */
  get frail() {
    return this.isPlant && this.isFrozen ? PB_BLOWS.frozen : 1;
  }

  /** The ink round its pieces. */
  get brokenEdge() {
    return this.isFrozen ? PB_FROST[1] : pbInks[this.look][this.kind === 'ice' ? 1 : 0];
  }

  get isWet() {
    return this.isPlant ? this.heat < -8 : (this.wetUntil || 0) > this.b.tick;
  }

  // ---- What reaches it

  /**
   * A blow: it shakes, wears, and breaks once it has had enough.
   * @param {?number} ang where it drives it, or null when it bursts from within
   * @param {number} power of a move that is neither good nor bad against it
   */
  struck(ang, power) {
    const { b, x, isPlant, tough } = this;
    if (!this.alive || power <= 0) return;
    const share = (power * this.frail) / tough;
    this.worn += share;
    this.swing(Math.min(1, 0.25 + share), ang);
    if (this.worn >= 1) return this.breakDown(ang, Math.min(1.5, 0.5 + share));
    if (isPlant) {
      this.bare = Math.min(0.8, this.bare + share * 0.55);
      this.debris.shed(this, Math.round(4 + 26 * share), ang, 0.8);
      b.sfx('ab42ma_rl_rustle', 0.5, x);
    } else {
      b.sfx(this.kind === 'ice' ? 'dbvc_ice_crack' : 'og11_rock_smash', 0.45, x, 1.2);
      for (let n = 0; n < 3 + 8 * share; n++) this.chip(n, ang);
    }
  }

  /** The engine's impact at it, or crash into it: where a move has just struck it that is the same blow. */
  jolted(ang, power) {
    if (this.struckAt !== this.b.tick) this.struck(ang, power);
  }

  /** Fire, ice or water at it (pbReachCrates), much as for a crate; whether that is all there is to it. A plant burns as a crate does. */
  touch(type, much, x, y) {
    if (type === 'fire') {
      this.frost = Math.max(0, this.frost - PB_THING_FROST.warms * much);
      if (!this.burning) this.from = { x: x - this.x, y: y - this.y };
      if (this.frost > 0.3) return true; // (the frost has to go first)
    }
    if (type === 'ice') this.freeze(much);
    if (this.isPlant) return false;
    if (this.kind === 'rock') this.warm(type, much);
    else this.melt(type, much);
    return true;
  }

  freeze(much) {
    if (this.kind === 'ice') return;
    const was = this.frost;
    this.frost = Math.min(1, was + PB_THING_FROST.brings * much);
    if (was <= 0.6 && this.isFrozen) this.b.sfx('dbk_ice_form', 0.5, this.x);
  }

  warm(type, much) {
    const { b, heat } = this,
      { glows, most } = PB_ROCK_HEAT;
    if (type === 'fire') {
      this.heat = Math.min(most, heat + PB_HEAT * much);
      return;
    }
    if (type === 'water') this.wetUntil = b.tick + 400;
    if (heat > glows) {
      // hot stone does not bear the cold
      b.sfx('steam', 0.7, this.x);
      for (let n = 0; n < 9; n++) pbCratePuff(b, this, n, PB_WATER_STOPS.steam, 6);
      this.heat = Math.max(0, heat - 3 * much);
      this.struck(null, (PB_BLOWS.quench * (heat - this.heat)) / 40);
    } else this.heat = Math.max(0, heat - much);
  }

  melt(type, much) {
    const { b } = this;
    if (type === 'ice') {
      this.left = Math.min(1, this.left + PB_ICE_MELTS.mends * much);
      this.worn = Math.max(0, this.worn - PB_ICE_MELTS.mends * much);
    } else if (type === 'fire') {
      this.left -= (PB_HEAT * much) / PB_ICE_MELTS.heat;
      for (let n = 0; n < 3; n++) pbCratePuff(b, this, n, PB_WATER_STOPS.steam, 4);
      if (b.tick - (this.hissedAt ?? -99) > 24) b.sfx('steam', 0.45, this.x);
      this.hissedAt = b.tick;
    }
    if (this.left < PB_ICE_MELTS.gone) this.melted();
  }

  melted() {
    const { b, x, y } = this;
    this.alive = false;
    b.wet(x, y, 16);
    b.sfx('splash', 0.4, x);
  }

  /** The wave of Surf (PbCargo) runs over it: stone, and what has roots, stands. @returns {boolean} whether it does */
  wash() {
    if (this.floats) return false;
    if (this.burning) pbCoolCrate(this.b, this, Infinity);
    if (!this.isPlant) this.warm('water', 30);
    else if (!this.washed) {
      this.debris.shed(this, 18, 0, 1.2);
      this.swing(1, 0);
    }
    this.washed = true;
    return true;
  }

  /** A wind blows over it, or its draught comes before it: that one is weaker and takes no leaves with it. */
  blown(angle, strength, isDraught) {
    if (!this.isPlant) return;
    this.push(Math.cos(angle) * strength * (isDraught ? 0.6 : 1), 0.12);
    if (isDraught || this.isFrozen || this.b.tick % 2) return;
    this.bare = Math.min(0.55, this.bare + 0.006 * strength);
    this.debris.shed(this, Math.ceil(6 * strength), angle, 3 * strength);
  }

  /** Something leans on it, to a side, -1 to 1: it gives way little by little, so much of the way each tick. */
  push(to, part) {
    const { tick } = this.b,
      was = this.lean && tick - this.lean.at < 50 ? this.lean.x : 0;
    this.lean = { x: was + (to - was) * part, at: tick };
  }

  /** Whoever comes to it: a wall to walk round, for a small one; to be thrown into, for any. */
  meet(f) {
    const { b, x, y, half, high } = this,
      dx = f.x - x,
      dy = (f.y - y) / 0.75,
      far = Math.hypot(dx, dy) || 0.01,
      reach = half + Math.min(12, f.radius * 0.45);
    if (far >= reach) return;
    const speed = Math.hypot(f.kvx || 0, f.kvy || 0);
    if (f.bodyH > high * PB_BLOWS.tramples && !f.flying) return this.struck(Math.atan2(-dy, -dx), Infinity);
    if (speed > 2 || f.ghost) {
      const use = `${f.actionSerial} ${speed > 2 && Math.floor(b.tick / 20)}`;
      if (this.metBy === use) return;
      this.metBy = use;
      this.struck(
        speed > 2 ? Math.atan2(f.kvy, f.kvx) : Math.atan2(-dy, -dx),
        (speed > 2 ? speed * PB_BLOWS.thrown : PB_BLOWS.dashes) * Math.max(0.5, Math.min(2, f.bodyH / 30)),
      );
      if (speed > 2 && this.alive && !this.isLow) [f.kvx, f.kvy] = [f.kvx * -0.25, f.kvy * -0.25]; // (it stood: they bounce off it)
      return;
    }
    if (this.isLow) {
      if (b.tick - this.sway.at > 30 && Math.hypot(f.mvx || 0, f.mvy || 0) > 0.3) {
        this.swing(0.5, Math.atan2(f.mvy, f.mvx));
        this.debris.shed(this, 2);
      }
      return;
    }
    // out of it, and on round it the way it is going: nobody stays stuck on it
    const step = reach - far,
      round = dx * (f.mvy || 0) - dy * (f.mvx || 0) < 0 ? -0.7 : 0.7;
    f.x += ((dx - dy * round) / far) * step;
    f.y += ((dy + dx * round) / far) * step * 0.75;
  }

  // ---- What it stops (57-elements, walls.js)

  stands() {
    return this.alive;
  }

  /** Where a shot from one Pokémon at another meets it, on the middle of its side (at its edge it would seem to strike who is behind it), or
   *  null: past it, over it, or at one too large to hide behind it. */
  between(user, target) {
    const { x, y, half, high, covers } = this,
      { hides } = PB_BLOWS;
    if (!this.alive || target.z + target.bodyH > high * hides.high || target.radius > covers + hides.wide) return null;
    const [dx, dy] = [target.x - user.x, (target.y - user.y) / 0.75],
      far = Math.hypot(dx, dy) || 1,
      k = ((x - user.x) * dx + ((y - user.y) / 0.75) * dy) / far ** 2,
      [low, top] = [user.z + user.bodyH * 0.5, target.z + target.bodyH * 0.4],
      z = low + (top - low) * k;
    if (k <= 0 || k >= 1 || z > high * 0.85 || pbFarFromWay(this, user, target) > covers) return null;
    return { wall: this, x: x - (dx / far) * half, y: y - (dy / far) * half * 0.75, z: Math.min(z, high * 0.5) };
  }

  /** How much of it a move, or part of one, wears away: 1 is the whole thing. */
  shareOf(user, { type, power }, part = 1) {
    return (PB_BLOWS.stops * part * power * this.b.typeEff(type, this.types) * this.frail) / this.tough;
  }

  /** Part of a shot strikes it. @returns {number} what of that goes on behind it, 0 to 1 */
  take(user, move, part) {
    const { b, name, x, y, high } = this,
      share = this.shareOf(user, move, part),
      rest = Math.max(0, 1 - (1 - this.worn) / (share || 1)),
      use = pbUseOf(b, user);
    if (this.toldOf !== use) b.text(x, y - high - 12, `THE ${name} TOOK THE HIT!`, { kind: 'status', color: '#e8c890', life: 60 });
    this.toldOf = use;
    this.lastTouch = { use, share, at: b.tick };
    this.struckAt = b.tick; // (the move's own impact there is the same blow: jolted)
    this.struck(Math.atan2(y - user.y, x - user.x), (share * this.tough) / this.frail);
    return rest;
  }

  // ---- How it ends

  breakDown(ang, force) {
    const { b, kind, x, y } = this;
    this.alive = false;
    this.repaint();
    b.cratesSmashed = (b.cratesSmashed || 0) + 1;
    b.shakeAdd(0.25);
    const { isFrozen } = this;
    if (this.isPlant && !isFrozen && !this.isLow && this.burnt < 0.4) {
      b.sfx('og11_wood_crack', 0.9, x, 0.8);
      this.debris.shed(this, 24, ang, 1);
      new PbFelled(this, ang);
      new PbStump(this);
      return;
    }
    b.sfx(kind === 'ice' || isFrozen ? 'shatter' : kind === 'rock' ? 'rock' : 'og11_wood_crack', 0.8, x);
    this.debris.breakUp(this, ang, force);
    if (this.isPlant && !isFrozen) this.debris.shed(this, 24, ang, 1);
    for (let n = 0; n < 14; n++) this.chip(n, ang);
    for (let n = 0; n < 6; n++) pbCratePuff(b, this, n, kind === 'ice' || isFrozen ? PB_WATER_STOPS.steam : PB_SMOKE, 4);
    if (kind === 'ice') b.wet(x, y, 12);
    if (this.isPlant && !this.isLow) new PbStump(this);
  }

  /** The floor has opened under it: ice that broke, a hole to the lava. */
  sink() {
    const { b, x } = this;
    this.alive = false;
    b.sfx('splash', 0.7, x);
    for (let n = 0; n < 10; n++) pbCratePuff(b, this, n, PB_WATER_STOPS.steam, 2);
  }

  /** The fire has eaten it (pbTendCrate): it falls in, to ash and embers. */
  burnDown() {
    const { b, x, y } = this;
    this.alive = false;
    this.burning = false;
    b.decals.blob(x, y, this.isLow ? 10 : 14, [16, 12, 10], 0.8, 0.3, 0.5);
    b.sfx('og11_wood_crack', 0.6, x, 0.8);
    for (let n = 0; n < 18; n++) pbCratePuff(b, this, n, n % 2 ? PB_SMOKE : PB_EMBER, 2 + (n % 5) * (this.isLow ? 2 : 6));
    if (!this.isLow) new PbStump(this);
  }

  /** A splinter flies off it. */
  chip(n, ang) {
    const { b, kind, x, y, high } = this,
      chance = (k) => pbCellHash(n, b.tick, k + Math.round(x)),
      way = ang === null ? 6.28 * chance(1) : ang + 2.4 * (chance(1) - 0.5),
      fast = 0.8 + 2 * chance(2),
      isIce = kind === 'ice' || this.isFrozen;
    b.fx.add({
      x: x + 14 * (chance(3) - 0.5),
      y: y + 2,
      z: high * (0.2 + 0.6 * chance(4)),
      vx: Math.cos(way) * fast,
      vy: Math.sin(way) * fast * 0.6,
      vz: 0.6 + 2 * chance(5),
      grav: 0.2,
      bounce: 0.3,
      life: 40 + 30 * chance(6),
      size: 1.5 + 1.5 * chance(7),
      stops: isIce ? PB_CHIPS.ice : kind === 'rock' ? v0.rock : v0.wood,
      shape: isIce || kind !== 'rock' ? 'shard' : 'px',
      rot: way,
      vrot: 0.4 * (chance(8) - 0.5),
      add: false,
    });
  }

  // ---- Its looks

  swing(size, ang) {
    this.sway = { size, at: this.b.tick, way: Math.cos(ang) < 0 ? -1 : 1 };
  }

  /** How it looks now: painted anew only when that has changed. */
  repaint() {
    const { b, picture, pieces, look, seed, kind, isPlant } = this,
      hot =
        kind === 'rock' ? Math.max(0, Math.min(1, (this.heat - PB_ROCK_HEAT.glows) / (PB_ROCK_HEAT.most - PB_ROCK_HEAT.glows - 10))) : 0,
      state = {
        cracks: isPlant ? 0 : this.worn <= 0.02 ? 0 : this.worn < 0.34 ? 1 : this.worn < 0.67 ? 2 : 3,
        hot: Math.round(hot * 12) / 12,
        frost: Math.round(this.frost * 8) / 8,
        wet: this.isWet ? 1 : 0,
        bare: Math.round(this.bare * 12) / 12,
        burnt: Math.round(this.burnt * 90) / 90,
        left: Math.round(this.left * 40) / 40,
        isLit: !!this.burning,
      },
      key = Object.values(state).join();
    if (key === this.paintedAs) return;
    this.paintedAs = key;
    if (state.burnt && !this.way) {
      // the fire starts where it was touched
      const { x, y } = this.from,
        far = Math.hypot(x, y) || 1;
      this.way = pbFireWay(picture, seed, {
        x: picture.wide * (0.5 + 0.36 * (x / far)),
        y: picture.foot * (this.isLow ? 0.7 : 0.62),
      });
      this.flames = this.placeFlames();
    }
    this.inks = pbPaintState(picture, { ...state, pieces, edge: pbInks[look][0], way: this.way }, seed);
    this.canvas = pbToCanvas(this.inks, picture.wide, picture.high, this.canvas);
  }

  /** Where flames stand on it, each from when the fire gets there: spots spread over it. */
  placeFlames() {
    const { picture, way, isLow, seed } = this,
      { wide, high, foot, inks } = picture,
      step = isLow ? 8 : 11,
      flames = [];
    for (let y = isLow ? 8 : 10; y < foot; y += step)
      for (let x = 4; x < wide - 2; x += step) {
        const spot = {
            x: Math.round(x + 5 * (pbCellHash(x, y, seed) - 0.5)),
            y: Math.min(high - 1, Math.round(y + 5 * (pbCellHash(y, x, seed) - 0.5))),
          },
          i = spot.y * wide + spot.x;
        if (inks[i]) flames.push({ ...spot, from: way[i], size: Math.floor(2.9 * pbCellHash(x, y, seed + 4)) });
      }
    return flames;
  }

  draw(ctx) {
    const { b, x, y, wide, kind, picture } = this;
    this.repaint();
    const { canvas } = this,
      left = Math.round(x - picture.wide / 2),
      top = Math.round(y - picture.foot);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = 'rgba(16, 10, 6, 0.32)';
    ctx.beginPath();
    ctx.ellipse(Math.round(x + 2), Math.round(y + 1), wide * (kind === 'ice' ? 0.8 + 0.2 * this.left : 1), wide * 0.3, 0, 0, 7);
    ctx.fill();
    ctx.globalAlpha = this.seenThrough();
    if (!this.isPlant) ctx.drawImage(canvas, left + this.trembles(), top);
    else
      for (let row = 0, tall = this.isLow ? 2 : 4; row < picture.high; row += tall)
        ctx.drawImage(
          canvas,
          0,
          row,
          picture.wide,
          tall,
          Math.round(left + this.bendsBy(picture.foot - row - tall / 2)),
          top + row + Math.round(this.dipsBy(picture.foot - row)),
          picture.wide,
          tall,
        );
    if (this.burning) this.drawFire(ctx, left, top);
    ctx.restore();
  }

  drawFire(ctx, left, top) {
    const { b, flames, burnt, picture, x, y, isLow, high } = this,
      big = Math.min(1, burnt * 8) * Math.min(1, (1 - burnt) * 4);
    B(ctx, x, y - high * 0.5, (isLow ? 26 : 46) * big, [255, 140, 50], 0.3);
    for (const [n, flame] of (flames || []).entries()) {
      const age = burnt - flame.from,
        grown = Math.min(1, age / 0.04, (0.19 - age) / 0.08);
      if (grown <= 0.1) continue;
      const tuft = pbTuftPicture(
          Math.max(0, flame.size - (isLow ? 1 : 0)),
          (Math.floor(b.tick / PB_TUFTS.ticks) + n * 5) % PB_TUFTS.frames,
        ),
        size = 0.3 + 0.42 * grown,
        w = tuft.width * size,
        h = tuft.height * size;
      ctx.drawImage(
        tuft,
        Math.round(left + flame.x + this.bendsBy(picture.foot - flame.y) - w / 2),
        Math.round(top + flame.y - h + 5 + PB_TUFTS.sizes[flame.size] * size),
        Math.round(w),
        Math.round(h),
      );
    }
  }

  /** So as not to hide who is behind it. */
  seenThrough() {
    const { b, x, y, high, picture } = this,
      hides =
        !this.isLow &&
        b.fighters.some((f) => f && !f.hidden && !f.fainted && f.y < y && f.y > y - high * 0.95 && Math.abs(f.x - x) < picture.wide * 0.42);
    this.shown = (this.shown ?? 1) + ((hides ? 0.5 : 1) - (this.shown ?? 1)) * 0.15;
    return this.shown;
  }

  trembles() {
    const { size, at } = this.sway,
      age = this.b.tick - at;
    return at && age < 16 ? Math.round(2.4 * size * Math.sin(age * 2.2) * (1 - age / 16)) : 0;
  }

  /** How far to a side a plant is, so high up: it sways in the air, swings after a blow, leans with a wind. */
  bendsBy(up) {
    const { b, high, sway, lean, seed, frost } = this,
      part = Math.max(0, up / high) ** 1.4,
      stiff = 1 - 0.9 * frost,
      age = b.tick - sway.at,
      swings = sway.at && age < 90 ? sway.way * sway.size * Math.min(7, high * 0.35) * Math.sin(age * 0.26) * Math.exp(-age / 24) : 0,
      blows = lean ? lean.x * Math.min(18, high) * this.leansStill * (1 + 0.25 * Math.sin(b.tick * 0.5)) : 0;
    return part * stiff * (0.9 * Math.sin(b.tick * 0.035 + seed) + swings + blows);
  }

  /** What is left of its leaning since nothing has pushed it any more, 1 to 0. */
  get leansStill() {
    return this.lean ? Math.max(0, 1 - (this.b.tick - this.lean.at) / 50) : 0;
  }

  /** How far down a low plant goes there as it leans: it does not get longer. */
  dipsBy(up) {
    return this.isLow && this.lean ? up * 0.42 * Math.min(1, Math.abs(this.lean.x)) * this.leansStill * (1 - this.frost) : 0;
  }

  /** Each tick. */
  tick() {
    const { b, kind } = this;
    if (b.tick % 20 === this.seed % 20 && !pbFloorAt(b, this.x, this.y)) return this.sink();
    this.frost = Math.max(0, this.frost - PB_THING_FROST.settles * (pbWeatherNow(b).lights < 1 ? 4 : 1));
    if (kind === 'rock') {
      this.heat = Math.max(0, this.heat - PB_ROCK_HEAT.settles);
      if (this.heat > 40 && b.tick % 14 === 0) pbCratePuff(b, this, 1, PB_SMOKE, 24);
    }
    if (kind === 'ice') {
      if (pbWeatherNow(b).lights < 1) this.left -= PB_ICE_MELTS.sun;
      if (this.left < PB_ICE_MELTS.gone) this.melted();
    }
    if (this.isPlant && !this.isLow && !this.frost && this.bare < 0.6 && !this.burnt && pbCellHash(b.tick, this.seed, 11) < 1 / 260)
      this.debris.shed(this, 1);
  }
}

const PB_CHIPS = {
  ice: [
    [0, [255, 255, 255], 1],
    [0.5, [186, 226, 250], 1],
    [1, [90, 156, 214], 0],
  ],
};

/** What is left of a plant: its foot, cut or charred. */
class PbStump {
  constructor(thing) {
    const { b, picture, burnt, seed, isLow } = thing,
      { theme } = b,
      { wide, foot, wood } = picture,
      cut = foot - 9,
      inks = new Uint32Array(wood.inks);
    if (!isLow) {
      inks.fill(0, 0, cut * wide);
      // the ring where it broke
      for (let i = cut * wide; i < (cut + 3) * wide; i++)
        if (inks[i] && pbCellHash(i % wide, 1, seed) < 0.9) inks[i] = pbInks.wood[burnt ? 1 : 4];
    }
    if (burnt) for (let i = 0; i < inks.length; i++) if (inks[i]) inks[i] = pbToneOf(PB_CHAR, pbLightOf(inks[i]) * 1.5);
    const canvas = pbToCanvas(inks, wide, picture.high);
    b.visual({
      layer: 'depth',
      owner: 'arena',
      y: () => thing.y - 4,
      draw: (ctx) => b.theme === theme && ctx.drawImage(canvas, Math.round(thing.x - wide / 2), Math.round(thing.y - foot)), // (not in Giratina's world)
      update() {},
    });
  }
}

// ---- What brings moves and things together

/** A move strikes a Pokémon, or misses it: it strikes the things about it too, and, thrown from afar, those it flies past. */
function pbStrikeThings(b, user, target, { type, power, cat, name }, part = 1) {
  if (!power || !user || !target) return;
  const [least, share, most] = PB_BLOWS.reach,
    radius = Math.min(most, least + power / share);
  for (const puddle of b.pbPuddles || []) puddle.splash(target, power * part);
  for (const thing of b.props.crates) {
    if (!thing.alive || !thing.struck) continue;
    // what these do, PbThing.touch and blown do
    const isMatter =
        (type === 'fire' && thing.kind !== 'rock') ||
        (type === 'ice' && thing.isPlant) ||
        (thing.kind === 'grass' && PB_WINDS.has(name) && !PB_BLOWS.mows.has(name)),
      dx = thing.x - target.x,
      dy = (thing.y - target.y) / 0.75,
      out = Math.hypot(dx, dy) / (radius * (thing.kind === 'grass' ? PB_GRASS.mown : 1) + thing.half),
      isQuake = name === 'Earthquake',
      isPassed = cat === 'spec' && pbFarFromWay(thing, user, target) < PB_BLOWS.along + thing.half,
      much = isQuake ? 0.7 : out < 1 ? 1 - 0.5 * out : isPassed ? 0.6 : 0;
    if (!much) continue;
    if (type === 'electric' && thing.isPlant) pbHeatCrate(b, thing, power * 0.22 * part * much);
    thing.struckAt = b.tick;
    if (isMatter) continue;
    thing.struck(
      isPassed ? Math.atan2(target.y - user.y, target.x - user.x) : Math.atan2(dy, dx),
      power * part * much * b.typeEff(type, thing.types),
    );
  }
}

/** How far a spot lies from the way between two others. */
function pbFarFromWay({ x, y }, from, to) {
  const [dx, dy] = [to.x - from.x, to.y - from.y],
    along = Math.max(0, Math.min(1, ((x - from.x) * dx + (y - from.y) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(x - from.x - dx * along, (y - from.y - dy * along) / 0.75);
}

/** A wind (57-elements, wind.js) runs over the things. */
function pbBlowThings(gale, t, isDraught) {
  for (const thing of gale.b.props.crates)
    if (thing.alive && thing.blown && gale.reaches(thing, t)) thing.blown(gale.angle, gale.strength, isDraught);
}

// ---- Where they stand

/** What stands on the arenas out in the open, by the engine's key: [kind, look, how many on the smallest]. Halls and marked courts stay clear. */
// prettier-ignore
const PB_ARENA_THINGS = {
  route103: [['tree', 'summer', 2], ['bush', 'summer', 2], ['rock', 'stone', 1], ['grass', 'summer', 2], ['puddle', '', 1]],
  route30: [['tree', 'summer', 2], ['bush', 'summer', 2], ['grass', 'summer', 2], ['puddle', '', 2]],
  ilexshrine: [['tree', 'forest', 3], ['bush', 'forest', 2], ['grass', 'forest', 2], ['puddle', '', 1]],
  forestclearing: [['tree', 'summer', 2], ['bush', 'summer', 1], ['rock', 'stone', 1], ['grass', 'summer', 1], ['puddle', '', 2]],
  belltower: [['tree', 'autumn', 2], ['bush', 'autumn', 2], ['grass', 'autumn', 2]],
  celadon55: [['bush', 'summer', 4]],
  stevencave: [['rock', 'stone', 3], ['puddle', '', 2]],
  cerulean: [['rock', 'stone', 2], ['puddle', '', 2]],
  dragonsden: [['rock', 'stone', 3], ['puddle', '', 2]],
  unownruins: [['rock', 'soil', 2]],
  cyllage: [['rock', 'soil', 3]],
  lavaridge: [['rock', 'soil', 3]],
  driftveil: [['rock', 'soil', 3]],
  sootoisle: [['rock', 'soil', 2]],
  shamouti: [['rock', 'soil', 2], ['bush', 'summer', 1]],
  ceriseisland: [['rock', 'hot', 3]],
  volcaniccrater: [['rock', 'hot', 3]],
  mtchimney: [['rock', 'hot', 3]],
  mtsilver: [['pine', 'pine', 2], ['rock', 'snow', 1], ['ice', 'ice', 1], ['puddle', '', 1]],
  mtsilver2: [['pine', 'pine', 1], ['rock', 'snow', 2]],
  snowpyramid: [['pine', 'pine', 2], ['rock', 'snow', 1], ['ice', 'ice', 1], ['puddle', '', 1]],
  snowbelle: [['ice', 'ice', 3]],
  icefall: [['ice', 'ice', 3], ['rock', 'snow', 1]],
  frozenrink: [['ice', 'ice', 3]],
};
/** The battle fields' (src/offline/js/field.js lays them; the Rock field has its own boulders). */
// prettier-ignore
const PB_FIELD_THINGS = {
  grass: [['tree', 'summer', 2], ['bush', 'summer', 2], ['grass', 'summer', 2], ['puddle', '', 1]],
  ice: [['ice', 'ice', 3]],
  lava: [['rock', 'hot', 2]],
};
/** Where the pines carry snow. */
const PB_THING_SNOWS = { mtsilver: true, mtsilver2: true, snowpyramid: true };

const PB_STREWN = {
  /** Battle units: from the edge, from each other, from where Pokémon come out and the middle; high things keep off a band along it, by this share of the arena. */
  edge: 26,
  apart: 54,
  spawns: 58,
  middle: 0.2,
  tries: 90,
  /** Arenas are larger for larger Pokémon (51-arena-sizes): so many more things at most. */
  most: 2,
};

/** Sets out the things of an arena, the same ones for the same battle. */
function pbStrewThings(b, recipe, seed) {
  const { W, H } = b,
    size = Math.min(PB_STREWN.most, Math.sqrt((W * H) / (480 * 240))),
    isLand = W >= H,
    spawns = (b.teams || []).map(({ spawn }) => spawn).filter(Boolean),
    things = [];
  let placed = 0;
  while (!pbLayTiles()); // (the puddles' floor, patch 09)
  recipe.forEach(([kind, look, count], n) => {
    for (let k = 0, set = 0; set < Math.round(count * size) && k < PB_STREWN.tries; k++) {
      // by turns in each quarter, so that neither side has more of them (where there is no room left in one, anywhere)
      const quarter = [0, 3, 1, 2][(placed + (seed & 3)) % 4],
        isAnywhere = k > PB_STREWN.tries / 2,
        shareOf = (salt, far) => (isAnywhere ? pbCellHash(k, n, seed + salt) : (pbCellHash(k, n, seed + salt) + far) / 2),
        x = PB_STREWN.edge + (W - 2 * PB_STREWN.edge) * shareOf(1, quarter & 1),
        y = PB_STREWN.edge + (H - 1.5 * PB_STREWN.edge) * shareOf(2, quarter >> 1),
        across = Math.abs((isLand ? y / H : x / W) - 0.5),
        { half, isPlant, isLow } = PB_THINGS[kind],
        isFree = (spot, far) => Math.hypot(spot.x - x, spot.y - y) > far,
        [least, more] = PB_PUDDLE.wide,
        broad = kind === 'puddle' ? (least + more * pbCellHash(k, n, seed + 3)) * size : 0;
      if (across < PB_STREWN.middle && (!isLow || !isFree({ x: W / 2, y: H / 2 }, PB_STREWN.spawns))) continue;
      if (!spawns.every((spot) => isFree(spot, PB_STREWN.spawns)) || !things.every((thing) => isFree(thing, PB_STREWN.apart + broad / 2)))
        continue;
      if (broad && Math.min(x, W - x, 2 * y, 2 * (H - y)) < broad + PB_PUDDLE.edge) continue;
      // it needs firm ground under and about it, and a plant some where plants grow
      const isGround = (atX, atY) => pbFloorAt(b, atX, atY) && !(isPlant && pbGrowthOf(b) && !pbGrowsAt(b, atX, atY)),
        rim = half + 8;
      if (![-rim, 0, rim].every((dx) => [-10, 0, 8].every((dy) => isGround(x + dx, y + dy)))) continue;
      const own = (seed * 31 + n * 7 + k) % 9973;
      if (broad) things.push(new PbPuddle(b, { x: Math.round(x), y: Math.round(y) }, broad, own));
      else if (kind !== 'grass') things.push(new PbThing(b, kind, look, { x: Math.round(x), y: Math.round(y) }, own));
      else
        PB_GRASS.rows.forEach((many, row) => {
          for (let i = 0; i < many; i++) {
            const seedOf = own + row * 10 + i,
              tuftX = Math.round(x + (i - (many - 1) / 2) * PB_GRASS.apart[0] + 5 * (pbCellHash(i, row, own) - 0.5)),
              tuftY = Math.round(y + (row - 1) * PB_GRASS.apart[1] + 4 * (pbCellHash(row, i, own + 1) - 0.5));
            if (isGround(tuftX, tuftY)) things.push(new PbTallGrass(b, kind, look, { x: tuftX, y: tuftY }, seedOf));
          }
        });
      set++;
      placed++;
    }
  });
  b.pbPuddles = things.filter((thing) => thing instanceof PbPuddle);
  b.props.crates = [...b.props.crates.filter((crate) => !crate.kind), ...things.filter((thing) => thing.kind)];
}

/** Called for each battle that is made (createBattle); battle.pbStrewField, once a battle field is laid (field.js): its floor is another one. */
function pbStrewArena(b, seed) {
  if (b.island || !b.props) return;
  const own = PB_ARENA_THINGS[b.theme];
  b.pbStrewField = (field) => pbStrewThings(b, own || PB_FIELD_THINGS[field] || [], seed);
  if (own) pbStrewThings(b, own, seed);
  b.visual({
    layer: 'ground',
    owner: 'arena',
    draw(ctx) {
      if (b.pbIs3DView !== true) for (const puddle of b.pbPuddles || []) puddle.draw(ctx);
    },
    update() {
      for (const puddle of b.pbPuddles || []) puddle.tick();
      for (const thing of b.props.crates) if (thing.alive && thing.kind) thing.tick();
    },
  });
}
