// Engine patch 09-water-moves: Ice against a wave (Surf; prelude.js draws the wave, floor-water.js the water it leaves).
//
// An Ice move of the other side that meets the wave, or the Pokémon riding it, chills it by how strong it is beside the wave
// (PbWaveFrost). Too little only leaves some ice on it that breaks off; what several bring adds up. Once it is enough the wave is over:
// ice runs over it from where it was struck, it stands there with its rider stuck on top, cracks, and comes down in pieces (PbIceWave).
// The rider falls, and is dazed. The rules are the same in every view; the picture of the ice is only in the 2D view, the others show
// its splinters.

const PB_WAVE_FROST = {
  /** How strong an Ice move must be to freeze the wave, of the wave's own strength (both by pbStrength). */
  needs: 0.6,
  /** A wave lower than this, battle units, is still only gathering. */
  leastHigh: 20,
  /** What lies from so far behind the wave's front to so far before it is in the wave, battle units. */
  reach: [-20, 14],
  /** Ticks: the ice runs over the wave; it stands; how long its rider is dazed after the fall. */
  spreads: 18,
  stands: 24,
  dazes: 50,
};
/** The computer answers a wave with such a move so often, and begins when the front is from so far to so near behind the wave's user, battle units: most need about 35 ticks. */
const PB_ICE_ANSWER = { far: -165, near: -100, chance: 0.6 };

/** How cold a wave is. */
class PbWaveFrost {
  /**
   * @param {object} b the engine's battle
   * @param {object} user whose wave it is
   * @param {object} target
   * @param {object} wave the wave's visual; its wave14 is what the engine tells of it (w: { s: how far it has run, h: height, riding, … })
   */
  constructor(b, user, target, wave) {
    Object.assign(this, { b, user, target, wave, S: wave.wave14.w, chill: 0, met: new WeakMap(), asked: new WeakSet() });
    b.pbWaves = [...(b.pbWaves || []).filter((other) => !other.wave.dead), this];
    wave.update = () => void this.watch();
  }

  /** How far a spot is before the wave's front (less than 0: behind it), and how far to its side. */
  placeOf(x, y) {
    const { ox, oy, ux, uy, nx, ny } = this.wave.wave14;
    return { ahead: (x - ox) * ux + (y - oy) * uy - this.S.s, across: (x - ox) * nx + (y - oy) * ny };
  }

  /** Whether the wave can still freeze. */
  isOpen() {
    return !this.S.ice && !this.wave.dead && this.S.h > PB_WAVE_FROST.leastHigh;
  }

  /** How much of what it takes to freeze this wave a foe's move brings. */
  shareOf(foe, move) {
    const surf = pbOrbMove(this.user);
    return pbStrength(foe, move.power, move, t1s) / (PB_WAVE_FROST.needs * pbStrength(this.user, surf.power, surf, t1s));
  }

  /** A foe's move reaches a spot. */
  touch(foe, x, y) {
    const { ahead, across } = this.placeOf(x, y),
      [behind, before] = PB_WAVE_FROST.reach;
    if (ahead > behind && ahead < before && Math.abs(across) < this.wave.wave14.half) this.meet(foe, pbOrbMove(foe), across);
  }

  /** A foe's move is in the wave, at that place along it. Each use of a move counts once. */
  meet(foe, move, across) {
    if (!this.isOpen() || foe.side === this.user.side || move.type !== 'ice' || !move.power) return;
    if (this.met.get(foe) === foe.actionSerial) return;
    this.met.set(foe, foe.actionSerial);
    this.chill += this.shareOf(foe, move);
    if (this.chill < 1) pbIceSplinters(this, across, 30, 14);
    else this.freeze(across);
  }

  /** Every tick: the beams that reach into the wave, and the balls in it. */
  watch() {
    const { b, user } = this;
    if (!this.isOpen()) return;
    for (const beam of b.beams) {
      if (!beam.alive || beam.owner.side === user.side) continue;
      const from = this.placeOf(beam.x0, beam.y0),
        to = this.placeOf(beam.x0 + Math.cos(beam.ang) * V1(beam), beam.y0 + Math.sin(beam.ang) * V1(beam));
      if (from.ahead <= 0 || to.ahead > 0) continue;
      this.meet(beam.owner, pbOrbMove(beam.owner), from.across + ((to.across - from.across) * from.ahead) / (from.ahead - to.ahead));
    }
    for (const { kind, owner, obj } of b.threats) if (kind === 'proj' && obj?.x != null && owner.action) this.touch(owner, obj.x, obj.y);
  }

  /** The wave turns to ice: what is left of the move for its user is pbRideIce. */
  freeze(across) {
    const { b, S, user, target, wave } = this,
      { x, y } = wave.wave14.pos(across);
    S.ice = { at: b.tick, across };
    if (S.carry > 0) Object.assign(target, { tilt: 0, vz: -1 }); // it drops whom it carries
    b.audio.push({ f: b.frame, loop: 'stop', id: 'surf' + user.side }); // (b.loops keeps it: some species' waves crash, as water, once it is gone)
    b.sfx('freeze', 1, x, 0.8);
    b.text(x, y - S.h - 16, 'THE WAVE FROZE!', { kind: 'clash', life: 70 });
    b.flash([205, 238, 255], 0.25, 6);
    b.hitstopT = Math.max(b.hitstopT || 0, 6);
    b.shakeAdd(0.3);
    new PbIceWave(this);
  }
}

/** The Pokémon that is acting spreads frost at a spot. */
function pbIceTouches(b, x, y) {
  if (b.actor) for (const wave of b.pbWaves || []) wave.touch(b.actor, x, y);
}

/** A move strikes a Pokémon: if that is riding a wave, so is the move in the wave. */
function pbIceStrikes(b, foe, rider, move) {
  b.pbWaves?.find(({ user, S }) => user === rider && S.riding)?.meet(foe, move, rider.ride ?? 0);
}

/**
 * How the computer answers a wave: with an Ice move that would freeze it, if it has one ready. It is asked every tick, and makes up its mind
 * once a wave.
 * @param {(f: object, move: object) => boolean} isReady
 * @returns {object | undefined} the move
 */
function pbIceAnswer(b, f, foe, isReady) {
  const { far, near, chance } = PB_ICE_ANSWER,
    frost = b.pbWaves?.find((wave) => wave.user === foe && wave.isOpen());
  if (!frost || frost.asked.has(f) || frost.S.s < far || frost.S.s > near) return;
  frost.asked.add(f);
  const away = Math.hypot(f.x - foe.x, f.y - foe.y);
  const move = f.moves.find(
    (m) => m.type === 'ice' && m.power && away <= m.range[1] && isReady(f, m) && !b.aiBlock12?.(f, m) && frost.shareOf(f, m) >= 1,
  );
  if (move && b.rng.chance(chance)) return move;
}

/** Splinters of ice spring off a wave, round a place along it, as far as so wide. Every view shows them. */
function pbIceSplinters({ b, S, wave }, across, wide, many) {
  const rng = b.vrng,
    { pos, ux, uy } = wave.wave14;
  for (let n = 0; n < many; n++) {
    const { x, y } = pos(across + rng.range(-wide, wide)),
      isBig = n % 3 === 0;
    b.fx.add({
      x,
      y: y + rng.range(-2, 4),
      z: rng.range(0.1, 1) * S.h,
      vx: ux * rng.range(0.3, 2) + rng.range(-1.6, 1.6),
      vy: uy * rng.range(0.3, 2) + rng.range(-0.5, 0.5),
      vz: rng.range(0, 3),
      grav: 0.2,
      bounce: 0.35,
      life: rng.int(40, 80),
      size: isBig ? rng.range(3.5, 6) : rng.range(1.4, 3),
      stops: OCa, // the engine's: those of the ice that comes off a frozen Pokémon
      shape: 'shard',
      rot: rng.range(0, 6),
      vrot: rng.range(-0.35, 0.35),
      add: false,
    });
  }
  b.sfx('shatter', Math.min(1, many / 40), pos(across).x);
}

/**
 * The rest of Surf for its user once the wave is ice, in place of the engine's: stuck on top while it stands, then the fall.
 * @param {PbWaveFrost} frost
 */
function* pbRideIce(frost) {
  const { b, user, wave, S } = frost,
    { x, y, z } = user,
    { spreads, stands, dazes } = PB_WAVE_FROST,
    isRiding = S.riding;
  for (let t = 0; t < spreads + stands; t++) {
    const struggles = isRiding && t > spreads ? Math.sin(t * 1.7) * 0.8 : 0;
    Object.assign(user, { x: x + struggles, y, z, vz: 0, kvx: 0, kvy: 0 });
    b.dimT = 0.22; // (as dark as the engine keeps it while the wave runs)
    yield;
  }
  pbIceSplinters(frost, S.ice.across, 170, 60);
  b.sfx('explosion', 0.5, x, 1.5);
  b.shakeAdd(0.8);
  b.hitstopT = Math.max(b.hitstopT || 0, 8);
  b.loopStop('surf' + user.side);
  wave.dead = true;
  S.riding = false;
  Object.assign(b, { camWide: null, dimT: 0 });
  Object.assign(user, { x, ghost: false, freezeFrame: null, ride: null, sx: 1, tilt: 0 });
  user.release();
  if (!isRiding) return yield* K(14); // (the engine's wait after Surf)
  user.play('Hurt', { loop: true });
  while (user.z > 0) yield;
  const { minX, maxX, minY, maxY } = b.bounds;
  Object.assign(user, { x: Y(user.x, minX, maxX), y: Y(user.y, minY, maxY), stagger: dazes });
  Q0(b, user.x, user.y, 6);
  b.sfx('land', 0.8, user.x);
  b.shakeAdd(0.2);
}

const PB_ICE_WALL = {
  /** The wall is made of what is in the picture, and so much more round it, battle units. */
  margin: 60,
  /** Its plates are so many times the size of those on the floor (PB_FLOOD_TILES.plates). */
  plate: 2,
  /** Ticks: it stands whole for so long before it cracks; the pieces come off one after the other in so many; they lie from … to … */
  whole: 8,
  comesDown: 10,
  lies: [90, 220],
  /** The last ticks of a piece on the floor, in which it melts away. */
  melts: 40,
  grav: 0.22,
  /** How many of the pieces stay on the floor; the others burst on it. */
  stay: 0.45,
};
/** Ice from its depths to its rime. */
const PB_ICE_TONES = [
  [44, 104, 176],
  [84, 152, 216],
  [128, 190, 238],
  [170, 216, 248],
  [212, 238, 254],
  [255, 255, 255],
].map((rgb) => pbPacked([...rgb, 1]));

/** A wave of ice, in the 2D view: a wall of plates cut out of the wave's own picture, then its pieces. */
class PbIceWave {
  /** @param {PbWaveFrost} frost */
  constructor(frost) {
    const { b, wave } = frost,
      drawWater = wave.draw;
    Object.assign(this, { b, frost, drawWater, plates: null, brokeAt: null });
    // the water shows until the ice covers it
    wave.draw = (...args) => (b.pbIs3DView || !this.plates || this.age() < PB_WAVE_FROST.spreads) && drawWater(...args);
    const isOver = () => this.brokeAt != null && b.tick - this.brokeAt > this.lasts;
    pbVisual2D(b, { layer: 'ground', owner: 'arena', draw: (ctx) => this.drawFallen(ctx), update: isOver });
    pbVisual2D(b, { layer: 'top', owner: 'arena', draw: (ctx, frame) => this.draw(ctx, frame), update: () => this.update() || isOver() });
  }

  /** Ticks since the wave froze. */
  age() {
    return this.b.tick - this.frost.S.ice.at;
  }

  update() {
    const { b, frost, brokeAt, plates } = this;
    if (brokeAt == null) {
      this.freezeFloor();
      if (frost.wave.dead) this.brokeAt = b.tick; // (its rider, or a knock-out, has ended the move)
    } else
      for (const plate of plates || []) {
        const t = b.tick - brokeAt - plate.delay;
        if (!plate.lies && t >= plate.lands && t < plate.lands + 1) this.burst(plate);
      }
  }

  /** The water at the wave's foot, and behind it, freezes with it. */
  freezeFloor() {
    const { b, frost } = this,
      { S, wave } = frost,
      { pos, half } = wave.wave14,
      t = this.age();
    if (t > PB_WAVE_FROST.spreads || t % 3) return;
    for (const side of [-1, 1]) {
      const { x, y } = pos(S.ice.across + (side * half * t) / PB_WAVE_FROST.spreads / 2, S.s - 20);
      for (const water of [b.pbFlood, ...(b.pbPuddles || [])]) water?.touch(x, y, 44, 'ice');
    }
  }

  /** Cuts the wave as it looks now, as far as it is in the picture, into plates. */
  cut(ctx, frame) {
    const { b, frost } = this,
      { S, wave, user } = frost,
      { ox, oy, ux, uy, pos } = wave.wave14,
      { margin, plate: size, whole, comesDown, grav, stay, lies } = PB_ICE_WALL,
      { spreads, stands } = PB_WAVE_FROST;
    const { a, d, e, f } = ctx.getTransform(),
      left = Math.floor(-e / a - margin),
      wide = Math.ceil(ctx.canvas.width / a + 2 * margin),
      footAt = (x) => oy + (S.s - (x - ox) * ux) / uy,
      feet = [footAt(left), footAt(left + wide)];
    const top = Math.floor(Math.max(-f / d - margin, Math.min(...feet) - S.h * 1.1 - 30)),
      high = Math.ceil(Math.min((ctx.canvas.height - f) / d + margin, Math.max(...feet) + 8)) - top;
    if (high < 1) return [];

    const water = this.paintWater(left, top, wide, high, frame);
    pbIcicles(water, wide, high, S);

    // which plate each pixel is of
    const tile = pbFloodTiles.plates,
      across = Math.ceil(wide / size) + 256, // (a plate's middle can lie past the picture, but no further than its tile tells: 128 either way)
      plateAt = new Int16Array(across * (Math.ceil(high / size) + 256)),
      ids = new Int16Array(wide * high),
      plates = [];
    for (let y = 0, i = 0; y < high; y++)
      for (let x = 0; x < wide; x++, i++) {
        if (water[i] >>> 24 < 200) continue; // (spray and the glow round the wave)
        const px = Math.floor(x / size),
          py = Math.floor(y / size),
          cell = (py & (tile.high - 1)) * tile.wide + (px & (tile.wide - 1)),
          middle = (py + tile.toY[cell] + 128) * across + px + tile.toX[cell] + 128;
        const id = (plateAt[middle] ||= plates.push({ x0: x, y0: y, x1: x, y1: y }));
        const plate = plates[id - 1];
        ids[i] = id;
        plate.x0 = Math.min(plate.x0, x);
        plate.x1 = Math.max(plate.x1, x);
        plate.y1 = y;
      }
    if (!plates.length) return plates;

    // their pictures, one beside the other: whole, and below that cracked
    const boxWide = Math.max(...plates.map((p) => p.x1 - p.x0)) + 1,
      boxHigh = Math.max(...plates.map((p) => p.y1 - p.y0)) + 1,
      columns = Math.ceil(Math.sqrt(plates.length)),
      rows = Math.ceil(plates.length / columns);
    const sheet = Object.assign(document.createElement('canvas'), { width: columns * boxWide, height: 2 * rows * boxHigh }),
      sheetContext = sheet.getContext('2d'),
      image = sheetContext.createImageData(sheet.width, sheet.height),
      pixels = new Uint32Array(image.data.buffer),
      lastTone = PB_ICE_TONES.length - 1;
    for (let y = 0, i = 0; y < high; y++)
      for (let x = 0; x < wide; x++, i++) {
        const id = ids[i];
        if (!id) continue;
        const plate = plates[id - 1],
          rgb = water[i],
          light = (0.3 * (rgb & 255) + 0.59 * ((rgb >> 8) & 255) + 0.11 * ((rgb >> 16) & 255)) / 255;
        const gleams = (x + y + 6 * Math.sin(y * 0.1)) % 118 < 13 ? 1 : 0, // light runs slantwise over it
          tone = (light - 0.18) * 6.4 + 0.9 * (pbCellHash(id, 0, 1) - 0.5) + gleams;
        const isRim = ids[i + 1] !== id || ids[i + wide] !== id,
          isShadow = ids[i - 1] !== id || ids[i - wide] !== id;
        const at = (Math.floor((id - 1) / columns) * boxHigh + y - plate.y0) * sheet.width + ((id - 1) % columns) * boxWide + x - plate.x0;
        const toneOf = (v) => PB_ICE_TONES[Math.max(0, Math.min(lastTone, Math.floor(v)))];
        pixels[at] = toneOf(tone);
        pixels[at + rows * boxHigh * sheet.width] = isRim ? PB_ICE_TONES[lastTone] : toneOf(isShadow ? tone - 1.6 : tone);
      }
    sheetContext.putImageData(image, 0, 0);
    Object.assign(this, { sheet, crackedBelow: rows * boxHigh });

    // when each freezes, cracks and falls, from where the wave was struck outwards, and how it flies
    const struck = pos(S.ice.across),
      outOf = ({ x, y }) => Math.hypot(x - struck.x, (y - struck.y + S.h / 2) * 1.4);
    plates.forEach((p, n) => {
      const chance = (k) => pbCellHash(n, S.ice.at, k);
      Object.assign(p, { sx: (n % columns) * boxWide, sy: Math.floor(n / columns) * boxHigh, w: p.x1 - p.x0 + 1, h: p.y1 - p.y0 + 1 });
      Object.assign(p, { x: left + p.x0 + p.w / 2, y: top + p.y0 + p.h / 2 });
      p.out = outOf(p);
      p.ground = Math.max(p.y, footAt(p.x));
      p.vx = ux + 1.8 * (chance(1) - 0.5);
      p.vy = uy * (0.2 + 1.1 * chance(2));
      p.vz = 2.6 * chance(3) - 0.5;
      p.spin = 0.3 * (chance(4) - 0.5);
      p.lands = (p.vz + Math.sqrt(p.vz ** 2 + 2 * grav * (p.ground - p.y))) / grav;
      const floor = pbFloorAt(b, p.x + p.vx * p.lands, p.ground + p.vy * p.lands);
      p.lies = floor && chance(5) < stay ? (lies[0] + (lies[1] - lies[0]) * chance(6)) / (floor.boils ? floor.runs : 1) : 0;
    });
    const furthest = Math.max(...plates.map((p) => p.out));
    plates.forEach((p, n) => {
      const part = p.out / furthest,
        late = pbCellHash(n, S.ice.at, 7);
      p.freezes = part * (spreads - 4) + 4 * late;
      p.cracks = spreads + whole + part * (stands - whole - 6) + 6 * late;
      p.delay = Math.floor(part * comesDown + 6 * late);
      p.vx += (2.2 * (p.x - struck.x)) / furthest;
    });
    this.lasts = Math.ceil(Math.max(...plates.map((p) => p.delay + p.lands + p.lies))) + 1;
    return plates;
  }

  /** The pixels of the wave as it looks now, without its rider. */
  paintWater(left, top, wide, high, frame) {
    const { user } = this.frost,
      own = Object.getOwnPropertyDescriptor(user, 'draw'),
      canvas = Object.assign(document.createElement('canvas'), { width: wide, height: high }),
      ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.translate(-left, -top);
    user.draw = () => {};
    try {
      this.drawWater(ctx, frame);
    } finally {
      delete user.draw;
      if (own) Object.defineProperty(user, 'draw', own);
    }
    return new Uint32Array(ctx.getImageData(0, 0, wide, high).data.buffer);
  }

  /** A piece bursts on the floor. */
  burst(plate) {
    const { b } = this,
      { x, y } = this.placeOf(plate, plate.lands);
    for (let n = 0; n < 2; n++) {
      const chance = (k) => pbCellHash(Math.floor(plate.x) + n, Math.floor(plate.y), k);
      b.fx.add({
        x: x + 8 * (chance(1) - 0.5),
        y,
        z: 1,
        vx: 2.4 * (chance(2) - 0.5),
        vy: 1.2 * (chance(3) - 0.5),
        vz: 0.8 + 1.4 * chance(4),
        grav: 0.2,
        bounce: 0.3,
        life: 18 + 20 * chance(5),
        size: 1.5 + 2 * chance(6),
        stops: OCa,
        shape: 'shard',
        rot: 6 * chance(7),
        vrot: 0.5 * (chance(8) - 0.5),
        add: false,
      });
    }
  }

  /** Where a piece is so many ticks after it came off: on the floor, and how high above that. */
  placeOf({ x, y, ground, vx, vy, vz }, t) {
    return { x: x + vx * t, y: ground + vy * t, z: ground - y + vz * t - (PB_ICE_WALL.grav * t * t) / 2 };
  }

  /** Draws a plate's picture round the origin. */
  stamp(ctx, { sx, sy, w, h }, isCracked, x = -w / 2, y = -h / 2) {
    ctx.drawImage(this.sheet, sx, sy + (isCracked ? this.crackedBelow : 0), w, h, x, y, w, h);
  }

  draw(ctx, frame) {
    const { b, frost, brokeAt } = this;
    this.plates ||= this.cut(ctx, frame);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    if (brokeAt == null) this.drawWall(ctx, frost);
    else
      for (const plate of this.plates) {
        const t = Math.max(0, b.tick - brokeAt - plate.delay);
        if (t >= plate.lands) continue;
        const { x, y, z } = this.placeOf(plate, t);
        ctx.save();
        ctx.translate(x, y - z);
        ctx.rotate(plate.spin * t);
        this.stamp(ctx, plate, true);
        ctx.restore();
      }
    if (brokeAt == null) ctx.globalAlpha = 0.45; // what the wave carries (patch 57) shows through the ice, then falls out of it
    frost.wave.pbCargo?.draw(ctx);
    ctx.restore();
  }

  drawWall(ctx, { b, S, user, wave }) {
    const age = this.age();
    if (age >= PB_WAVE_FROST.spreads && S.riding && !wave.dead) user.draw(ctx, b.scratch); // (till then the water draws it)
    for (const plate of this.plates) {
      if (age < plate.freezes) continue;
      const shoots = age < plate.freezes + 4; // its edges flash as it freezes
      this.stamp(ctx, plate, shoots || age >= plate.cracks, plate.x - plate.w / 2, plate.y - plate.h / 2);
    }
  }

  /** The pieces that lie on the floor. */
  drawFallen(ctx) {
    const { b, brokeAt, plates } = this;
    if (brokeAt == null || !plates) return;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    for (const plate of plates) {
      const left = plate.lands + plate.lies - (b.tick - brokeAt - plate.delay);
      if (left <= 0 || left > plate.lies) continue;
      const { x, y } = this.placeOf(plate, plate.lands),
        size = Math.min(1, left / PB_ICE_WALL.melts);
      ctx.save();
      ctx.translate(Math.round(x), Math.round(y));
      ctx.scale(0.9 * size, 0.5 * size); // lying flat
      ctx.rotate(plate.spin * plate.lands);
      this.stamp(ctx, plate, true);
      ctx.restore();
    }
    ctx.restore();
  }
}

/** Icicles hang from under the wave's lip: painted into its pixels, light on their left side. */
function pbIcicles(water, wide, high, { h, lip }) {
  const LIGHT = pbPacked([255, 255, 255, 1]),
    DARK = pbPacked([176, 214, 244, 1]);
  for (let n = 0, x = 4; x < wide - 4; n++, x += 5 + Math.floor(10 * pbCellHash(n, 0, 21))) {
    let crest = 0;
    while (crest < high && water[crest * wide + x] >>> 24 < 200) crest++;
    const from = crest + 5 + Math.round(lip * 0.8),
      long = (6 + 26 * pbCellHash(n, 1, 21) ** 2) * Math.min(1, h / 100);
    for (let y = 0; y < long && from + y < high; y++) {
      const half = Math.round(2.4 * (1 - y / long));
      for (let dx = -half; dx <= half; dx++) water[(from + y) * wide + x + dx] = dx < half ? LIGHT : DARK;
    }
  }
}
