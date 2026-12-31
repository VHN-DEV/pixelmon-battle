// The fight under the water of a battle field, as in the anime: once both Pokémon have dived they fight down there, by their usual rules,
// until they need air, one of them is beaten, or a move takes them up; then both burst out again. From above only their two dark shapes
// show, and their moves dimly through the water; now and then a move breaks out through the surface (field-below-view.js draws it so).
// Down there nobody hides nor hangs in the air: they swim in the deep water, round the islands and platforms; Fire is as weak and Electric
// as strong as on one that swims. The computer's Pokémon, and yours, goes down after a foe that has dived, as often as not.
// Used by field.js (the water field and the water arena's pool), one Pokémon against one.
import { FIELD_RULES as RULES } from '/offline/js/field-data.js';
import { GROUND } from '/offline/js/field-grid.js';
import { DROPS } from '/offline/js/field-swim.js';
import { BelowView } from '/offline/js/field-below-view.js';

/** One goes down after its foe when that one has been under for so many ticks, this likely; both down, they stay so long, at least and at most, and so long more until a move is over;
 *  then nobody goes down after another for so long. */
const TIMES = { notices: 20, follows: 0.65, least: 300, most: 420, late: 150, again: 600 };
/** How far one that a blow has thrown on the rocks looks for deep water, px, and how fast it slides back into it, px a tick. */
const BACK = { reach: 240, speed: 4 };
/** They leap out of the water this fast upwards, px a tick. */
const LEAP = 4.2;
/** How likely a move breaks out through the surface, and one of such power or more; how big a splash it throws up where it strikes, for each unit of power, at most. */
const OUT = { chance: 0.25, strong: 90, strongChance: 0.5, perPower: 0.013, most: 1.7 };
/** A blow under the water heaves the surface over it, px for each unit of power, at most, and sends up so many bubbles. */
const HEAVE = { perPower: 0.035, most: 4, bubbles: 7 };
/** In the pool's clear water their shapes are darker than a diver's, to stand out from their moves. */
const POOL_SHAPE = 'rgba(4, 12, 40, 0.9)';
/** What is done in no move stays down. */
const DEEP = Object.freeze({ isOut: false, isFire: false });
/** The moves that come down out of the sky, or shoot up into it: once they have gathered they are over the water, and strike down through it. */
const FROM_SKY = new Set(['Thunder', 'Wildbolt Storm', 'Draco Meteor', 'Rock Slide', 'Rock Tomb', 'Icicle Crash', 'Water Spout']);
/** The windup of a move that names none, ticks. */
const WINDUP = 34;
/** Fire goes out under the water, and what comes of it is boiling water: from the end of its windup that shoots so far a tick, px; every so many ticks
 *  a puff of steam comes up over its way, and so many bubbles a tick. */
const BOILS = { speed: 9, steamEvery: 5, puff: 16, bubbles: 2 };
/** The moves that need the sky or the surface, or that dig: they take both up. */
const ABOVE = new Set([
  'Surf', 'Muddy Water', 'Whirlpool', 'Dive', 'Dig', 'Fly', 'Bounce', 'Sky Attack', 'Sky Drop', 'Dragon Ascent', 'Rain Dance', 'Sunny Day', 'Sandstorm', 'Hail', 'Snowscape', 'Chilly Reception', 'Blizzard',
]);

export class FieldBelow {
  /**
   * @param {object} b the engine's battle
   * @param {object} field
   * @param {import('/offline/js/field-grid.js').FieldGrid} field.grid
   * @param {import('/offline/js/field-liquid.js').FieldLiquid} field.liquid
   * @param {{ mask: HTMLCanvasElement }} [field.marks] (field-marks.js)
   * @param {import('/offline/js/pool.js').PoolArena} [field.pool]
   * @param {(f: object) => object} field.stateOf a fighter's state on the field (field.js)
   * @param {(f: object, state: object, burst: boolean) => void} field.endDive
   * @param {(x: number, y: number, radius: number, puffs: number) => void} field.steam
   */
  constructor(b, field) {
    this.b = b;
    this.field = field;
    this.asked = new WeakMap();   // fighter → the foe's dive it has made up its mind about
    this.uses = new WeakMap();    // a move being used (the fighter's action) → { isOut: it is over the water, from outAt on, isFire, isSettled: whether it breaks out through the surface, charged: the tick its charge is over }
    this.readyAt = 0;
    this.isAbove = false;         // what is drawn just now is on the surface, whoever does it
    this.divers = null;           // the two of them, while they fight under the water
    field.liquid.below = this;
    if (field.marks) new BelowView(b, field.marks.mask, this);
  }

  /** Whether they fight under the water now. */
  get isOn() {
    return !!this.divers;
  }

  /** The two that fight each other, when there are only two on the field. */
  pair() {
    const { b } = this, out = b.fighters.filter(f => f && !f.hidden && !f.fainted);
    return b.phase === 'fight' && out.length === 2 && out[0].side !== out[1].side ? out : null;
  }

  isDeep(x, y) {
    const { grid } = this.field;
    return grid.at(x, y) === GROUND.WATER && grid.depthAt(x, y) >= RULES.diveMinDepthPx / 2;
  }

  /** Whether it dives now because its foe has: it makes up its mind once for each time that one goes under of its own accord. */
  follows(f) {
    const { b, asked } = this, foe = b.tick >= this.readyAt && this.pair()?.find(other => other !== f), dive = foe && this.field.stateOf(foe).dive;
    if (!dive || dive.move || dive.owner || b.tick - dive.since < TIMES.notices || asked.get(f) === dive) return false;
    asked.set(f, dive);
    return Math.random() < TIMES.follows;
  }

  tick() {
    const { b, field: { liquid } } = this, pair = this.pair();
    if (!this.isOn) {
      if (!b.cinematic && pair?.every(f => this.isDown(f))) this.goDown(pair);
      return;
    }
    const isOver = !pair?.every(f => this.divers.includes(f) && this.stays(f)) || (b.cinematic && !pair.some(f => f.action && f.actionIsMove));   // (a Mega Evolution's scene, not one of a move's own)
    if (isOver || (b.tick >= this.until && (pair.every(f => !f.action) || b.tick >= this.until + TIMES.late))) return this.comeUp();
    for (const f of pair) {
      if (b.tick % 9 === 0) liquid.press(f.x + (Math.random() - 0.5) * f.radius, f.y + (Math.random() - 0.5) * 6, 5, -0.9);   // (their bubbles)
      if (this.useOf(f).isFire) this.boil(f, pair.find(other => other !== f));
    }
  }

  /** Whether nothing takes one up: ice, or a move of its own. */
  stays(f) {
    return !(f.frozen > 0) && !(f.action && f.actionIsMove && ABOVE.has(f.lastMove?.name));
  }

  /** Whether one swims under the open water, in no move, nor driven out of it. */
  isDown(f) {
    const { dive } = this.field.stateOf(f);
    return !!dive && !dive.move && !dive.isShocked && !f.action && !(f.frozen > 0) && this.isDeep(f.x, f.y);
  }

  goDown(pair) {
    const { b, field } = this, [one, other] = pair;
    this.divers = pair;
    this.until = b.tick + TIMES.least + Math.random() * (TIMES.most - TIMES.least);
    for (const f of pair) {
      const state = field.stateOf(f);
      Object.assign(state, { tookToIt: state.dive.fromAir, dive: null, tint: field.pool ? POOL_SHAPE : undefined, bob: 0, spray: 0, onSurface: false, safe: { x: f.x, y: f.y } });
      f.underground = f.ghost = f.flying = false;
    }
    b.text?.((one.x + other.x) / 2, (one.y + other.y) / 2 - 40, 'UNDERWATER BATTLE!', { kind: 'status', color: '#9fe4ff', life: 70 });
  }

  /** The move one is using. */
  useOf({ action, actionIsMove, lastMove }) {
    if (!action || !actionIsMove || !lastMove) return DEEP;
    if (!this.uses.has(action)) {
      const { b } = this, isFromSky = FROM_SKY.has(lastMove.name), isFire = lastMove.type === 'fire' && lastMove.power > 0, charged = b.tick + (lastMove.windup ?? WINDUP);
      this.uses.set(action, { isFire, isSettled: isFromSky || isFire || lastMove.type === 'ice', charged, outAt: isFromSky ? charged : Infinity, get isOut() { return b.tick >= this.outAt; } });   // (ice would freeze the surface it broke through)
    }
    return this.uses.get(action);
  }

  /** Fire under the water: the water boils along its way, bubbles and steam come up over it. */
  boil(user, foe) {
    const { b, field: { liquid } } = this, { range } = user.lastMove, dx = foe.x - user.x, dy = foe.y - user.y, far = Math.hypot(dx, dy) || 1;
    const front = Math.min(far, range?.[1] ?? far, (b.tick - this.useOf(user).charged) * BOILS.speed);
    if (front <= 0) return;
    const at = Math.random() * front, x = user.x + (dx / far) * at, y = user.y + (dy / far) * at;
    if (!liquid.isAt(x, y)) return;
    liquid.press(x, y, 7, -1.2);
    this.bubble(x, y, 9, BOILS.bubbles);
    if (b.tick % BOILS.steamEvery === 0) this.onSurface(() => this.field.steam(x, y, BOILS.puff, 1));
  }

  /** Whose move what is drawn from now on belongs to, null when it is not under the water; done by nobody (a burn that smoulders on), it is there when its place is near one of the two. */
  useAt(spot) {
    if (!this.isOn || this.isAbove) return null;
    if (this.b.actor) return this.useOf(this.b.actor);
    return !spot || this.divers.some(f => Math.hypot(f.x - spot.x, f.y - spot.y) < f.radius * 3) ? DEEP : null;
  }

  /** How much lower the bodies lie, as shapes in the water, than they stand, px: half their height. */
  get sink() {
    return this.divers.reduce((sum, f) => sum + (f.bodyH || 0) / 4, 0);
  }

  /** Whether what one does now stays under the water. */
  hides(user) {
    return this.isOn && !(user && this.useOf(user).isOut);
  }

  /** Does something that shows on the surface. */
  onSurface(act) {
    this.isAbove = true;
    act();
    this.isAbove = false;
  }

  /** A blow under the water: the surface over it heaves and foams. power: the move's. */
  heave(x, y, power) {
    this.field.liquid.press(x, y, 14 + power * 0.12, -Math.min(HEAVE.most, power * HEAVE.perPower));
    this.bubble(x, y, 10 + power * 0.16, HEAVE.bubbles);
  }

  /** So many bubbles burst on the surface round a point. */
  bubble(x, y, reach, count) {
    const { b } = this;
    this.onSurface(() => {
      for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2, out = Math.sqrt(Math.random()) * reach;
        b.fx?.add({ x: x + Math.cos(angle) * out, y: y + Math.sin(angle) * out * 0.6, life: 14 + Math.random() * 22, size: 1, size1: 2 + Math.random() * 3, stops: DROPS.water, shape: 'ring', width: 1, add: false });
      }
    });
  }

  /** One of them has been hit: now and then, settled by the first blow of a move, that breaks out through the surface there and throws the water up;
   *  electricity runs out over the water in any case, and fire makes it steam. */
  struck(attacker, target, move) {
    const { liquid } = this.field, { x, y } = target, power = move.power || 40, use = attacker ? this.useOf(attacker) : DEEP;
    if (use !== DEEP && !use.isSettled) {
      use.isSettled = true;
      if (Math.random() < (power >= OUT.strong ? OUT.strongChance : OUT.chance)) use.outAt = this.b.tick;
    }
    this.heave(x, y, power);
    this.onSurface(() => {
      if (use.isOut) liquid.splash(x, y, Math.min(OUT.most, power * OUT.perPower), 'leap');
      if (move.type === 'electric') liquid.shock(x, y, power);
      if (move.type === 'fire') this.field.steam(x, y, target.radius, 3);
    });
  }

  /** Up again, at once: whoever still fights bursts out of the water. */
  comeUp() {
    if (!this.isOn) return;
    const { b, field, divers } = this;
    this.divers = null;
    this.readyAt = b.tick + TIMES.again;
    for (const f of divers) {
      const state = field.stateOf(f);
      state.tint = undefined;
      if (f.hidden || f.fainted) continue;
      state.dive = { fromAir: state.tookToIt, move: null };
      field.endDive(f, state, field.grid.at(f.x, f.y) === GROUND.WATER);
      if (!f.action && !f.flying) f.vz = LEAP;
    }
  }

  /** The engine has moved it: it swims on in the deep water; the rocks stop it, but not in the midst of a move. */
  keep(f, state) {
    const { grid, pool } = this.field;
    Object.assign(state, { landing: null, wasAirborne: false, floundering: false });
    if (f.action) return;
    f.flying = false;   // (a move may have lifted it on its wings)
    if (this.isDeep(f.x, f.y)) {
      state.safe = { x: f.x, y: f.y };
      if (pool) return pool.swimmers.swim(f, false, true);
      const x = f.x + (f.mvx || 0) * RULES.swimSpeedBonus, y = f.y + (f.mvy || 0) * RULES.swimSpeedBonus;
      if (this.isDeep(x, y)) { f.x = x; f.y = y; }
      return;
    }
    const { safe } = state;
    if (Math.hypot(f.x - safe.x, f.y - safe.y) < BACK.speed * 3) {   // (it swims along them)
      const [spot] = [{ x: f.x, y: safe.y }, { x: safe.x, y: f.y }, safe].filter(({ x, y }) => this.isDeep(x, y));
      if (spot) Object.assign(f, { x: spot.x, y: spot.y });
      return;
    }
    const back = grid.nearest(f.x, f.y, (kind, x, y) => this.isDeep(x, y), BACK.reach) ?? safe, far = Math.hypot(back.x - f.x, back.y - f.y) || 1, step = Math.min(1, BACK.speed / far);
    f.x += (back.x - f.x) * step;
    f.y += (back.y - f.y) * step;
  }
}
