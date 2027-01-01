// Engine patch 57-elements: wind. The moves that are a wind (PB_WINDS) blow over the floor from their user to its target and on.
//
// How strong a wind is, beside how big a fire is, decides: a small fire goes out, a bigger one is fanned, its flames lean over and it
// catches on downwind (blaze.js); so with a burning crate, whose sparks fly. Smoke, steam, dust and gas are carried off, and the
// water that lies there is ruffled. The rules are the same in every view.

/** The winds, by the games' own list. A move that strikes blows as hard as its power (PB_GALE.full); the others so hard, 0..1. */
const PB_WINDS = new Map([
  ...'Aeroblast,Air Cutter,Bleakwind Storm,Blizzard,Fairy Wind,Gust,Heat Wave,Hurricane,Icy Wind,Max Airstream,Ominous Wind,Petal Blizzard,Razor Wind,Sandsear Storm,Shadow Storm,Silver Wind,Springtide Storm,Twister,Wildbolt Storm'
    .split(',')
    .map((name) => [name, null]),
  ['Defog', 0.8],
  ['Sandstorm', 0.7],
  ['Tailwind', 0.6],
  ['Whirlwind', 1],
]);

const PB_GALE = {
  /** The power of a wind of full strength (1). */
  full: 110,
  /** One that is no blow (a status move) begins so many ticks into the move. */
  waits: 26,
  /** It blows on so long, ticks, runs so far in each, and so far in all, battle units. */
  lasts: 44,
  speed: 11,
  reach: 200,
  /** Half its width: at no strength, and so much more at full strength. */
  half: [34, 44],
  /** A fire is put out by a wind so many times as strong as it is big (PbGale.sizeOf); a full-grown one of the widest is 1. */
  putsOut: 0.6,
  grown: 90,
  /** One it does not put out catches on downwind: the new fire's size, of the old one's, at no strength and so much more at full. */
  carries: [0.5, 0.4],
  /** What it brings to a burning crate, of the time that burns, and the flame its sparks are where they land. */
  fans: 0.1,
  sparks: { from: 16, radius: 15, flies: 26 },
  /** How hard it pushes puffs of smoke each tick. */
  pushes: 0.13,
  /** The small waves it raises on water: so many a tick at full strength; each lasts so long, ticks, runs so far in each and is so wide to either side, in blocks. */
  ripple: { many: 4, lasts: 26, speed: 0.9, wide: 4 },
};
const PB_RIPPLE_COLOR = 'rgba(214, 236, 252, 0.7)';

/** A Pokémon begins a move (the engine's callout): if that is a wind, it will blow. */
function pbRaiseWind(b, user, move) {
  if (!PB_WINDS.has(move?.name)) return;
  const gale = (user.pbGale = new PbGale(b, user, move));
  b.visual({ layer: 'ground', owner: 'arena', draw: (ctx) => void (b.pbIs3DView || gale.draw(ctx)), update: () => gale.tick() });
}

/** A move goes past its target (the engine's miss): a wind blows there all the same. */
function pbWindMisses(b, target, move) {
  for (const f of b.fighters) if (f && f !== target && f.pbGale?.move.name === move?.name) f.pbGale.blow(target);
}

class PbGale {
  constructor(b, user, move) {
    const strength = PB_WINDS.get(move.name) ?? Math.min(1, move.power / PB_GALE.full);
    Object.assign(this, { b, user, move, strength, calledAt: b.tick, blowsAt: null, met: new Set(), loose: [], ripples: [] });
  }

  /** It blows towards a spot, and has come so far already: a move that strikes, or misses, has just run up to there. */
  blow({ x, y }, isThere = true) {
    if (this.blowsAt != null) return;
    const { b } = this;
    this.aim({ x, y });
    this.blowsAt = b.tick;
    if (!isThere) this.from = 0;
    this.loose = b.fx.list.filter((p) => p.shape === 'pxpuff'); // (not the wind's own)
  }

  aim({ x, y }) {
    const { user } = this,
      [dx, dy] = [x - user.x, y - user.y];
    Object.assign(this, { x: user.x, y: user.y, angle: Math.atan2(dy, dx), from: Math.hypot(dx, dy) });
  }

  /** While the move is still on its way its draught is felt already: flames bend, water ripples. Never over yet. */
  bend() {
    const { b, user, strength } = this;
    this.aim(pbTargetOf(user) || user);
    for (const fire of b.pbBlaze?.fires || [])
      if (this.reaches(fire, 0)) fire.wind = { x: Math.cos(this.angle) * strength * 0.6, at: b.tick };
    pbBlowThings(this, 0, true);
    this.ruffle(0);
    return false;
  }

  /** Whether it is over. */
  tick() {
    const { b, user, strength } = this;
    if (this.blowsAt == null) {
      if (user.pbGale !== this || (!user.action && b.tick > this.calledAt + 1)) return true; // (the move was broken off)
      if (b.tick - this.calledAt < PB_GALE.waits) return false;
      if (this.move.power) return this.bend();
      this.blow(user.opp || user, false);
    }
    const t = b.tick - this.blowsAt;
    if (t > PB_GALE.lasts) return true;
    for (const fire of b.pbBlaze?.fires || []) if (this.meets(fire, t)) this.fan(fire);
    for (const crate of b.props.crates) if (crate.alive && crate.burning && this.meets(crate, t)) this.fanCrate(crate);
    pbBlowThings(this, t);
    b.pbDust?.blow(this, t);
    const push = PB_GALE.pushes * strength,
      [vx, vy] = [Math.cos(this.angle) * push, Math.sin(this.angle) * push];
    for (const p of b.fx.list) {
      if ((p.pbDrifts || this.loose.includes(p)) && this.reaches(p, t)) Object.assign(p, { vx: (p.vx || 0) + vx, vy: (p.vy || 0) + vy });
    }
    this.ruffle(t);
    return false;
  }

  /** How far from its user its front is after so many ticks. */
  runsTo(t) {
    return this.from + Math.min(PB_GALE.reach, t * PB_GALE.speed);
  }

  /** Whether a spot lies in the wind's way, which has run on for so many ticks. */
  reaches({ x, y }, t) {
    const dx = x - this.x,
      dy = y - this.y,
      along = dx * Math.cos(this.angle) + dy * Math.sin(this.angle),
      across = dy * Math.cos(this.angle) - dx * Math.sin(this.angle),
      [narrow, more] = PB_GALE.half;
    return along > -10 && along < this.runsTo(t) && Math.abs(across) < narrow + more * this.strength;
  }

  /** Whether it comes to a fire, or a burning crate, now for the first time; what it has lit itself burns on. */
  meets(thing, t) {
    if (thing.lit >= this.blowsAt || this.met.has(thing) || !this.reaches(thing, t)) return false;
    this.met.add(thing);
    return true;
  }

  /** How big a fire is, 0..1: by its width, and as far as it has grown, or has not burnt down. */
  sizeOf({ r, lit, burns }) {
    const age = this.b.tick - lit;
    return (r / PB_BLAZE.radius[1]) * Math.max(0.2, Math.min(1, age / PB_GALE.grown, (burns - age) / PB_GALE.grown));
  }

  fan(fire) {
    const { b, strength, angle, move } = this,
      { pbBlaze: blaze } = b;
    if (move.type !== 'fire' && this.sizeOf(fire) < strength * PB_GALE.putsOut) return blaze.blowOut(fire);
    fire.wind = { x: Math.cos(angle) * strength, at: b.tick };
    const [least, more] = PB_GALE.carries,
      r = fire.r * (least + more * strength),
      far = fire.r + r * 0.4,
      x = fire.x + Math.cos(angle) * far,
      y = fire.y + Math.sin(angle) * far;
    if (r >= PB_BLAZE.radius[0] && blaze.fires.length < PB_BLAZE.most && pbGrowsAt(b, x, y) && blaze.canBurn(x, y)) blaze.light(x, y, r);
  }

  fanCrate(crate) {
    const { b, strength, angle, move } = this,
      { fans, sparks } = PB_GALE;
    if (move.type !== 'fire' && (crate.heat || 0) / PB_CRATE.hottest < strength * PB_GALE.putsOut) return pbCoolCrate(b, crate, crate.heat);
    crate.burnt = (crate.burnt || 0) + fans * strength;
    const far = sparks.from + sparks.flies * strength,
      [x, y] = [crate.x + Math.cos(angle) * far, crate.y + Math.sin(angle) * far];
    for (let n = 0; n < 8; n++) {
      const ember = pbCratePuff(b, crate, n, PB_EMBER, 8);
      if (ember) Object.assign(ember, { vx: Math.cos(angle) * (1 + 2 * strength), vy: Math.sin(angle) * (1 + 2 * strength) - 0.3 });
    }
    pbReachCrates(b, x, y, sparks.radius, 'fire', strength);
    pbReachPlants(b, x, y, sparks.radius, 'fire', strength);
  }

  /** Small waves run before it over the water that lies in its way. */
  ruffle(t) {
    const { b, ripples, strength } = this,
      { half, ripple } = PB_GALE;
    while (ripples.length && b.tick - ripples[0].at > ripple.lasts) ripples.shift();
    for (let n = 0; n < ripple.many * strength; n++) {
      const chance = (k) => pbCellHash(b.tick, n + Math.floor(this.x), k),
        along = this.runsTo(t) * chance(1),
        across = (chance(2) - 0.5) * 2 * (half[0] + half[1] * strength),
        [ux, uy] = [Math.cos(this.angle), Math.sin(this.angle)];
      ripples.push({ x: this.x + ux * along - uy * across, y: this.y + uy * along + ux * across, ux, uy, at: b.tick });
    }
  }

  draw(ctx) {
    const { b, ripples } = this,
      { ripple } = PB_GALE;
    ctx.fillStyle = PB_RIPPLE_COLOR;
    for (const { x, y, ux, uy, at } of ripples) {
      const age = b.tick - at,
        wide = Math.round(ripple.wide * Math.min(1, age / 5, (ripple.lasts - age) / 8));
      for (let k = -wide; k <= wide; k++) {
        const behind = ripple.speed * age - k * k * 0.3, // (a crest: its ends hang back)
          px = Math.round(x + ux * behind - uy * k * 2),
          py = Math.round(y + (uy * behind + ux * k * 2) * 0.8);
        if (b.pbFlood?.holds(px, py) || pbPuddleAt(b, px, py) || b.sootoisle?.isWater(px, py)) ctx.fillRect(px, py, 2, 1.5);
      }
    }
  }
}
