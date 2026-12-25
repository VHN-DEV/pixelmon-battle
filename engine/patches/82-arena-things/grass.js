// Engine patch 82-arena-things: tall grass, in patches of tufts. It hides the feet of whoever stands in it and gives way to them, a wind
// runs through it, a blow mows it down to stubble, fire eats its way from tuft to tuft, and frozen it breaks like glass.

const PB_GRASS = {
  /** A patch: the tufts in each of its rows, from the back one, and how far they stand apart, battle units. */
  rows: [4, 5, 4],
  apart: [14, 9],
  /** Of how far a blow strikes what stands there, how far it mows. */
  mown: 0.5,
  /** One that burns heats those so near it, so much every few ticks. */
  spreads: { every: 8, far: 20, heat: 3 },
  /** Ticks between two rustles, or two sounds of many tufts mown at once. */
  quiet: 9,
};

class PbTallGrass extends PbThing {
  /** A blow that does not mow it bends it. */
  struck(ang, power) {
    if (!this.alive || power <= 0) return;
    if (power * (this.isFrozen ? PB_BLOWS.frozen : 1) >= this.tough) return this.breakDown(ang, 0.8);
    this.swing(1, ang ?? 0);
    this.rustle(0.4);
  }

  /** Whoever goes through it parts it. */
  meet(f) {
    const { b, x, y, half, high } = this,
      dx = f.x - x,
      reach = half + Math.min(26, f.radius * 0.7);
    if (Math.hypot(dx, (f.y - y) / 0.75) >= reach || (f.z || 0) > high) return;
    this.push((dx > 0 ? -1.3 : 1.3) * (1 - 0.6 * (Math.abs(dx) / reach)), 0.3);
    if (Math.hypot(f.mvx || 0, f.mvy || 0) > 0.3 && b.tick % 40 === this.seed % 40) {
      this.debris.shed(this, 1);
      this.rustle(0.25);
    }
  }

  /** One sound for all the tufts that rustle, or are mown, at once. */
  rustle(loud, sound = 'ab42ma_rl_rustle') {
    const { b, debris } = this;
    if (b.tick - (debris.heardAt ?? -99) < PB_GRASS.quiet) return;
    debris.heardAt = b.tick;
    b.sfx(sound, loud, this.x);
  }

  breakDown(ang, force) {
    this.repaint();
    this.alive = false;
    if (this.isFrozen) {
      this.rustle(0.6, 'shatter');
      this.debris.breakUp(this, ang, force);
      for (let n = 0; n < 5; n++) this.chip(n, ang ?? 0);
    } else {
      this.rustle(0.6);
      this.debris.shed(this, 9, ang ?? 0, 1.5);
    }
    new PbStump(this);
  }

  burnDown() {
    const { b, x, y } = this;
    this.alive = this.burning = false;
    b.decals.blob(x, y - 3, 9, [16, 12, 10], 0.55, 0.3, 0.5);
    for (let n = 0; n < 4; n++) pbCratePuff(b, this, n, n % 2 ? PB_SMOKE : PB_EMBER, 2);
    new PbStump(this);
  }

  tick() {
    super.tick();
    const { b, x, y, seed } = this,
      { every, far, heat } = PB_GRASS.spreads;
    if (!this.burning || b.tick % every !== seed % every) return;
    for (const other of b.props.crates)
      if (other.alive && other.kind === 'grass' && !other.burning && Math.hypot(other.x - x, other.y - y) < far) {
        other.from = { x: x - other.x, y: y - other.y };
        pbHeatCrate(b, other, heat);
      }
  }
}
