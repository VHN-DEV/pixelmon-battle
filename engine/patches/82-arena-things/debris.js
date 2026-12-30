// Engine patch 82-arena-things: what comes off the things of an arena: leaves that flutter down, and the pieces a rock, a block of ice or
// a frozen tree breaks into, which tumble, bounce, and lie there until the battle ends; ice melts. A tree that is felled tips over (PbFelled).

const PB_DEBRIS = {
  /** What falls, battle units a tick, and what is left of its speed after a bounce. */
  grav: 0.24,
  bounce: 0.34,
  /** Ticks a piece lies there before it becomes part of the floor (or melts), and in how many it, or a leaf, fades. */
  lies: 150,
  fades: 40,
  /** Leaves in the air at once, at most, and how fast they sink. */
  leaves: 160,
  sinks: 0.42,
};

class PbDebris {
  constructor(b) {
    Object.assign(this, { b, pieces: [], leaves: [] });
    b.visual({ layer: 'top', owner: 'arena', draw: (ctx) => this.draw(ctx), update: () => void this.tick() });
  }

  /**
   * A thing falls to pieces.
   * @param {PbThing} thing
   * @param {?number} ang where the blow drives them, or null when it bursts from within
   * @param {number} force 0 (it falls in) to about 1.5
   */
  breakUp(thing, ang, force) {
    const { b } = this,
      { picture, inks, pieces, seed } = thing;
    for (const [n, { cut, canvas, x, y }] of pbCutUp(inks, picture, pieces, thing.brokenEdge).entries()) {
      const chance = (k) => pbCellHash(n, seed, k + 90),
        // each flies away from the middle, and on with the blow
        out = Math.atan2(y + picture.foot * 0.4, x),
        fast = ang === null ? 0 : force * (0.5 + 1.5 * chance(1)),
        burst = force * (ang === null ? 1.5 : 0.7);
      this.pieces.push({
        canvas,
        cut: thing.kind !== 'ice' && cut,
        x: thing.x + x,
        y: thing.y + 3 * (chance(2) - 0.5),
        z: Math.max(0, -y - canvas.height / 2),
        vx: Math.cos(ang) * fast + Math.cos(out) * burst,
        vy: (Math.sin(ang) * fast + 0.5 * (chance(3) - 0.3)) * 0.7,
        vz: force * (0.7 + 1.9 * chance(4)),
        turn: 0,
        spin: 0.36 * (chance(5) - 0.5) * (0.4 + force),
        until: b.tick + PB_DEBRIS.lies * (thing.isLow ? 0.4 : 1) + 60 * chance(6),
      });
    }
  }

  /** Leaves come off a crown: so many, blown that way. */
  shed(thing, many, ang = 0, fast = 0) {
    const { b, leaves } = this,
      { picture, look, x, y, high } = thing;
    for (let n = 0; n < many && leaves.length < PB_DEBRIS.leaves; n++) {
      const chance = (k) => pbCellHash(n, b.tick, k + Math.round(x));
      leaves.push({
        ink: PB_LEAF_TONES[look][2 + Math.floor(3.4 * chance(1))],
        x: x + picture.wide * 0.8 * (chance(2) - 0.5),
        y: y + 5 * (chance(3) - 0.5),
        z: high * (0.42 + 0.5 * chance(4)),
        vx: Math.cos(ang) * fast * (0.4 + chance(5)),
        vy: Math.sin(ang) * fast * (0.4 + chance(5)) * 0.7,
        phase: 6.28 * chance(6),
        until: Infinity,
      });
    }
  }

  tick() {
    const { b } = this,
      { grav, bounce, sinks } = PB_DEBRIS;
    for (const piece of this.pieces) {
      if (piece.z <= 0 && !piece.vz) continue;
      piece.vz -= grav;
      piece.x += piece.vx;
      piece.y += piece.vy;
      piece.z += piece.vz;
      piece.turn += piece.spin;
      if (piece.z > 0) continue;
      piece.z = 0;
      piece.vz = piece.vz < -1.1 ? -piece.vz * bounce : 0;
      piece.vx *= piece.vz ? 0.6 : 0;
      piece.vy *= piece.vz ? 0.6 : 0;
      piece.spin *= 0.5;
    }
    for (const leaf of this.leaves) {
      if (leaf.z <= 0) continue;
      leaf.z = Math.max(0, leaf.z - sinks * (0.7 + 0.5 * Math.sin(b.tick * 0.11 + leaf.phase)));
      leaf.x += leaf.vx + 0.45 * Math.sin(b.tick * 0.09 + leaf.phase);
      leaf.y += leaf.vy;
      leaf.vx *= 0.97;
      leaf.vy *= 0.97;
      if (!leaf.z) leaf.until = b.tick + 90 + 20 * leaf.phase;
    }
    const isThere = ({ until }) => b.tick < until;
    for (const { cut, canvas, x, y, turn } of this.pieces.filter((piece) => piece.cut && !isThere(piece)))
      pbLeaveOnFloor(b, cut, canvas.width, canvas.height, x, y - canvas.height / 2, turn);
    this.pieces = this.pieces.filter(isThere);
    this.leaves = this.leaves.filter(isThere);
  }

  draw(ctx) {
    const { b, pieces, leaves } = this,
      { fades } = PB_DEBRIS;
    if (!pieces.length && !leaves.length) return;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    for (const { cut, canvas, x, y, z, turn, until } of pieces) {
      ctx.globalAlpha = cut ? 1 : Math.min(1, (until - b.tick) / fades);
      if (z > 1) {
        ctx.fillStyle = 'rgba(16, 10, 6, 0.25)';
        ctx.fillRect(Math.round(x - canvas.width * 0.4), Math.round(y - 1), Math.round(canvas.width * 0.8), 3);
      }
      ctx.save();
      ctx.translate(Math.round(x), Math.round(y - z - canvas.height / 2));
      ctx.rotate(turn);
      ctx.drawImage(canvas, -canvas.width / 2, -canvas.height / 2);
      ctx.restore();
    }
    for (const { ink, x, y, z, phase, until } of leaves) {
      ctx.globalAlpha = Math.min(1, (until - b.tick) / fades);
      ctx.fillStyle = ink;
      const isFlat = z > 0 && Math.sin(b.tick * 0.16 + phase * 2) > 0;
      ctx.fillRect(Math.round(x), Math.round(y - z), isFlat ? 3 : 2, isFlat ? 1 : 2);
    }
    ctx.restore();
  }
}

/** Dust off the floor, lighter than smoke. */
const PB_DUST_PUFF = [
  [0, [214, 200, 170], 0],
  [0.25, [196, 180, 150], 0.5],
  [1, [170, 156, 132], 0],
];

/** Ticks a felled tree takes to come down. */
const PB_FELLED = { falls: 38 };

/** A tree that has been felled: it tips over away from the blow, comes down in a burst of leaves and dust, and lies there. */
class PbFelled {
  constructor(thing, ang) {
    const { b, x, y } = thing,
      way = Math.abs(Math.cos(ang)) > 0.2 ? Math.sign(Math.cos(ang)) : pbCellHash(Math.round(x), 1, 2) < 0.5 ? -1 : 1;
    Object.assign(this, { thing, way, at: b.tick });
    b.visual({
      layer: 'depth',
      owner: 'arena',
      y: () => thing.y,
      draw: (ctx) => this.draw(ctx, b.tick - this.at),
      update: () => void this.tick(b.tick - this.at),
    });
  }

  tick(age) {
    const { thing, way } = this,
      { b, x, y, high } = thing,
      { falls } = PB_FELLED;
    if (age === falls) {
      b.sfx('og11_thud', 0.8, x + way * high * 0.5);
      b.shakeAdd(0.3);
      for (let n = 0; n < 12; n++) pbCratePuff(b, { x: x + way * high * (0.3 + 0.8 * (n / 12)), y: y + 16 }, n, PB_DUST_PUFF, 0);
      for (let n = 0; n < 5; n++)
        pbDebrisOf(b).shed({ ...thing, x: x + way * high * (0.45 + 0.12 * n), high: 16, picture: { wide: 22 } }, 7);
    }
  }

  draw(ctx, age) {
    const { thing, way } = this,
      { x, y, canvas, picture, high } = thing,
      { falls } = PB_FELLED,
      down = Math.min(1, age / falls),
      // slowly at first, as it tears loose, then faster and faster; it springs back a little
      spring = age > falls ? 0.05 * Math.exp(-(age - falls) / 7) * Math.abs(Math.sin((age - falls) * 0.35)) : 0,
      turn = way * (Math.PI / 2) * (down ** 2.6 - spring) * 0.97;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = 'rgba(16, 10, 6, 0.28)';
    ctx.beginPath();
    ctx.ellipse(Math.round(x + (way * high * down) / 2), Math.round(y + 2), 12 + (high / 2) * down, 6, 0, 0, 7);
    ctx.fill();
    ctx.translate(Math.round(x), Math.round(y - 7)); // (its foot stays on the stump)
    ctx.rotate(turn);
    ctx.drawImage(canvas, 0, 0, canvas.width, picture.foot - 6, -canvas.width / 2, 6 - picture.foot, canvas.width, picture.foot - 6);
    ctx.restore();
  }
}

const pbDebrisOf = (b) => (b.pbDebris ||= new PbDebris(b));
