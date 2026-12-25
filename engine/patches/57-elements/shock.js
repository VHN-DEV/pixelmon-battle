// Engine patch 57-elements: electricity runs through water: the puddles of a wave, the pools of a splash, soaked ground, a lake.
//
// An Electric move that strikes a Pokémon with its feet in water, or comes down beside one there, runs on through that water, as far as
// it is strong: along its channels, not over dry ground nor ice. Whoever else stands in it is struck as well, less the further off: a
// partner too, as by Surf, but not the one that used the move; Ground types feel nothing (the engine's hit sees to that). What stands
// in water takes more from the move itself. Who dives in a battle field's lake is no safer there: it reaches them as well, and drives them
// up (pbReachesDivers; field.js, shockUp). The rules are the same in every view.

const PB_SHOCK = {
  /** What stands in water takes so many times as much from an Electric move (the battle fields' lakes have their own: field-data.js). */
  wet: 1.25,
  /** The computer likes an Electric move so many times as much against such a target. */
  tempts: 1.5,
  /** What it brings to the others in the water, of the move, close by; at the end of its reach so much less. */
  share: 0.4,
  fades: 0.5,
  /** How far it runs, battle units: at no power, and for each unit of the move's. It goes so far a tick, and the water stays live so long. */
  reach: 30,
  perPower: 0.6,
  speed: 9,
  lasts: 36,
  /** A bolt that misses comes down beside its target: so many ticks later the water brings it there. */
  missWaits: 10,
  /** The water is looked at in spots so far apart, battle units. */
  step: 5,
  /** Ground so wet (PbSoak) lets it through. */
  soaked: 0.3,
};
/** Its bolts: another set every so many ticks; for each so many spots of water one, at most so many; how crooked they are, in steps; the pixels they are drawn in. */
const PB_SHOCK_LOOK = { anew: 3, spotsPerBolt: 16, bolts: 14, strays: { thin: 0.55, thick: 1.3 }, pixel: 0.8, fades: 12, shimmers: 0.16 };
const PB_SHOCK_BOLT = ['#e8a400', '#ffe63c', '#ffffff'];
const PB_SHOCK_THREAD = ['#ffc81e', '#fffbd0'];
const PB_SHOCK_LIGHT = [255, 226, 96];
const PB_SHOCK_SPARKS = [
  [0, [255, 255, 230], 1],
  [0.5, [255, 226, 96], 1],
  [1, [240, 170, 0], 0],
];

/** Whether water lies at a spot, not ice: where a wave has run only its puddles count (patch 09), elsewhere all that is wet enough (mud.js). */
function pbWaterAt(b, x, y) {
  const { pbFlood: flood, pbSoak: soak } = b;
  if (pbLakeAt(b, x, y) || pbPoolAt(b, x, y) || pbPuddleAt(b, x, y)) return true;
  return flood?.covers(x, y) ? flood.holds(x, y) : (soak?.at(x, y) || 0) >= PB_SHOCK.soaked;
}

/** Where the feet of a Pokémon are in water, or null: a big one reaches it from further off. One that dives in a lake is in it, too. */
function pbFeetInWater(b, f) {
  if (
    !f ||
    (f.underground && !b.pbIsDiving?.(f)) ||
    f.flying ||
    !(aAt(f) || (f.z <= 2 && !f.hidden && !f.fainted && pbLakeAt(b, f.x, f.y)))
  )
    return null;
  for (let n = 0; n < 9; n++) {
    const out = n ? f.radius * 0.6 : 0,
      spot = { x: f.x + Math.cos((n * Math.PI) / 4) * out, y: f.y + Math.sin((n * Math.PI) / 4) * out * 0.6 };
    if (pbWaterAt(b, spot.x, spot.y)) return spot;
  }
  return null;
}

const pbIsElectric = ({ type, cat, power }) => type === 'electric' && cat !== 'status' && power > 0;

/** How many times as much a move does to a target for the water it stands in (the engine's damage). */
function pbWetShock(b, target, move) {
  if (!pbIsElectric(move) || b.pbLakeAt?.(target.x, target.y)) return 1;
  return pbFeetInWater(b, target) ? PB_SHOCK.wet : 1;
}

/** How many times as much the computer likes a move for that: not if its partner stands in water as well. */
function pbWetTempts(user, target, move) {
  const { b, side } = user;
  if (!pbIsElectric(move) || !pbFeetInWater(b, target)) return 1;
  return b.fighters.some((f) => f && f !== user && f.side === side && pbFeetInWater(b, f)) ? 1 : PB_SHOCK.tempts;
}

/**
 * Water hides nobody from electricity, nor from a wave or a whirlpool in it: while such a move strikes, those who dive in a lake count as
 * above the water (the engine does so for a quake).
 * @returns {(() => void) | null} puts those under again whom it has not brought up
 */
function pbReachesDivers(b, move, user) {
  const divers = b.fighters.filter(
    (f) => f && f !== user && f.underground && b.pbIsDiving?.(f) && (pbIsElectric(move) || b.pbFindsDivers(move, f)),
  );
  if (!divers.length) return null;
  for (const f of divers) f.underground = false;
  return () => divers.forEach((f) => (f.underground = b.pbIsDiving(f)));
}

/** An Electric move strikes a Pokémon, or goes past it: the first time it meets water in one use, it runs through that. */
function pbShockWater(b, user, target, move, isMiss = false) {
  if (!user || user === target || !pbIsElectric(move)) return;
  const use = `${move.name}:${user.lastUsed[move.name] ?? user.actionSerial}`;
  if (user.pbShock?.use !== use) user.pbShock = { use, struck: new Set(), current: null };
  const { pbShock: shock } = user;
  const spot = !shock.current && pbFeetInWater(b, target);
  if (spot) shock.current = new PbCurrent(b, user, move, spot, shock.struck);
  if (!isMiss) return void shock.struck.add(target);
  shock.struck.delete(target); // (the engine's hit may find only then that it misses)
  const { current } = shock;
  if (current?.bornAt !== b.tick) return;
  current.bornAt += PB_SHOCK.missWaits;
  b.pbShockLake?.(current.x, current.y, move.power); // (one that strikes in a field's lake is drawn there already)
}

/** A move goes past its target (the engine's miss): a bolt or a beam comes down there, a fist or a fang does not. */
function pbShockMisses(b, target, move) {
  if (move?.cat === 'spec') pbShockWater(b, pbWhoMissed(b, target), target, move, true);
}
function pbWhoMissed({ actor, fighters }, target) {
  return actor && actor !== target ? actor : fighters.find((f) => f && f !== target && f.opp === target);
}

/**
 * The spots of water electricity comes to from (x, y), nearest first: { x, y, far: the way it runs there, from: the spot before it, isShore }.
 * It takes the shortest way, a little crooked.
 */
function pbCurrentThrough(b, x, y, reach) {
  const { step } = PB_SHOCK,
    known = new Map(),
    isWater = (column, row) => {
      const key = `${column},${row}`;
      if (!known.has(key)) known.set(key, pbWaterAt(b, x + column * step, y + row * step));
      return known.get(key);
    };
  const spots = [],
    met = new Set(),
    waiting = [[{ column: 0, row: 0, far: 0, from: null }]]; // by how far they are, in whole units
  for (let far = 0; far < waiting.length; far++)
    for (const next of waiting[far] || []) {
      const { column, row } = next,
        key = `${column},${row}`;
      if (met.has(key)) continue;
      met.add(key);
      Object.assign(next, { x: x + column * step, y: y + row * step, isShore: false });
      spots.push(next);
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue;
          if (!isWater(column + dx, row + dy)) {
            next.isShore = true;
            continue;
          }
          const on = next.far + step * Math.hypot(dx, dy / 0.8) * (0.85 + 0.3 * pbCellHash(column + dx, row + dy, 91));
          if (on <= reach) (waiting[Math.floor(on)] ||= []).push({ column: column + dx, row: row + dy, far: on, from: next });
        }
    }
  return spots;
}

/** Electricity running through water. */
class PbCurrent {
  /**
   * @param {object} b the engine's battle
   * @param {object} user whose move it is
   * @param {object} move
   * @param {{ x: number, y: number }} spot where it enters the water
   * @param {Set<object>} struck whom the move itself strikes: they feel no more of it through the water
   */
  constructor(b, user, move, spot, struck) {
    const reach = PB_SHOCK.reach + PB_SHOCK.perPower * move.power;
    Object.assign(this, { b, user, move, struck, reach, ...spot, bornAt: b.tick, felt: new Set(), bolts: [], drawnAt: -1 });
    this.spots = pbCurrentThrough(b, spot.x, spot.y, reach);
    this.isDrawn = !b.pbLakeAt?.(spot.x, spot.y); // (a field's lake draws its own)
    b.sfx('zap', 0.6, spot.x, 0.8);
    b.visual({ layer: 'ground', owner: 'arena', draw: (ctx) => void (this.isDrawn && this.draw(ctx)), update: () => this.tick() });
  }

  get age() {
    return this.b.tick - this.bornAt;
  }

  /** The nearest spot of its water, as far as it has come, that a Pokémon stands on. */
  under(f) {
    const front = this.age * PB_SHOCK.speed,
      wide = Math.max(PB_SHOCK.step, f.radius * 0.7);
    return this.spots.find((spot) => spot.far <= front && Math.hypot(spot.x - f.x, (spot.y - f.y) / 0.6) < wide);
  }

  tick() {
    const { b, user, struck, felt } = this;
    for (const f of b.fighters) {
      if (!f || f === user || struck.has(f) || felt.has(f) || !pbFeetInWater(b, f)) continue;
      const spot = this.under(f);
      if (spot) this.strike(f, spot);
    }
    if (this.isDrawn) this.sparkle();
    return this.age >= PB_SHOCK.lasts;
  }

  strike(f, { x, y, far, from }) {
    const { b, user, move } = this,
      putUnder = pbReachesDivers(b, move, user);
    this.felt.add(f);
    b.hit(
      user,
      f,
      { ...move, contact: false, melee: false },
      {
        frac: PB_SHOCK.share * (1 - PB_SHOCK.fades * (far / this.reach)),
        kb: 0.6,
        kbAng: from ? Math.atan2(y - from.y, x - from.x) : 0,
        hitstop: 3,
        shake: 0.2,
        fx: 'elec',
        sureHit: true,
        spreadEcho: true, // (in Doubles it strikes a partner as well, and is not passed on again)
      },
    );
    putUnder?.();
  }

  /** Sparks leap off the water where it has come to. */
  sparkle() {
    const { b, spots, age } = this,
      come = spots.findLastIndex(({ far }) => far <= age * PB_SHOCK.speed) + 1;
    if (age > PB_SHOCK.lasts - PB_SHOCK_LOOK.fades) return;
    for (let n = 0; n < Math.min(3, come / 20); n++) {
      const chance = (k) => pbCellHash(b.tick, n, k),
        { x, y } = spots[Math.floor(chance(92) * come)];
      b.fx.add({
        x,
        y,
        z: 1,
        vx: chance(93) - 0.5,
        vy: 0.4 * (chance(94) - 0.5),
        vz: 1 + 1.6 * chance(95),
        grav: 0.16,
        life: 14 + 8 * chance(96),
        size: 1.5,
        stops: PB_SHOCK_SPARKS,
        shape: 'px',
        add: true,
      });
    }
  }

  /** Which bolts are seen now: from where it entered the water to spots it has come to, those under a Pokémon it strikes the thickest. */
  strew() {
    const { b, spots, felt, age } = this,
      { spotsPerBolt, bolts } = PB_SHOCK_LOOK,
      come = spots.filter(({ x, y, far }) => far <= age * PB_SHOCK.speed && pbWaterAt(b, x, y)), // (the water runs off meanwhile)
      live = new Set(come),
      turn = Math.floor(age / PB_SHOCK_LOOK.anew);
    const ends = Array.from({ length: Math.min(bolts, Math.ceil(come.length / spotsPerBolt)) }, (_, n) => {
      const nth = 1 - 0.75 * pbCellHash(turn, n, 97) ** 1.5; // (most run right to where it has come)
      return come[Math.floor(nth * (come.length - 1))];
    });
    const strays = (spot, k) => (pbCellHash(spot.column + 64 * turn, spot.row, k) - 0.5) * 2 * PB_SHOCK.step,
      drawn = new Set(),
      wayTo = (end, far) => {
        const way = [];
        for (let spot = end; live.has(spot); spot = spot.from) {
          way.push({ x: spot.x + far * strays(spot, 98), y: spot.y + far * strays(spot, 99) });
          if (drawn.has(spot)) break; // (another has come this way: it branches off there)
          drawn.add(spot);
        }
        return way;
      };
    const struck = [...felt].map((f) => this.under(f)).filter(Boolean);
    const { thin, thick } = PB_SHOCK_LOOK.strays;
    this.bolts = [
      ...struck.map((end) => ({ way: wayTo(end, thick), isThin: false })),
      ...ends.map((end) => ({ way: wayTo(end, thin), isThin: true })),
    ];
    this.gleams = come.filter((spot, n) => pbCellHash(turn, n, 100) < PB_SHOCK_LOOK.shimmers * (spot.isShore ? 2.5 : 1));
    this.drawnAt = turn;
  }

  draw(ctx) {
    const { age, x, y, reach } = this,
      { anew, pixel, fades } = PB_SHOCK_LOOK;
    const shows = Math.min(1, (PB_SHOCK.lasts - age) / fades);
    if (age < 0 || shows <= 0) return;
    if (Math.floor(age / anew) !== this.drawnAt) this.strew();
    ctx.save();
    B(ctx, x, y, Math.min(reach, 20 + age * PB_SHOCK.speed) * 0.8, PB_SHOCK_LIGHT, 0.34 * shows);
    ctx.globalAlpha = shows;
    ctx.fillStyle = PB_SHOCK_THREAD[1];
    for (const spot of this.gleams) ctx.fillRect(Math.round(spot.x) - 2, Math.round(spot.y), 4, 1);
    for (const { way, isThin } of this.bolts) pbMtDrawLightning(ctx, way, pixel, isThin, isThin ? PB_SHOCK_THREAD : PB_SHOCK_BOLT);
    ctx.restore();
  }
}
