// The fight under the water of a battle field, as in the anime: once both Pokémon have dived, the picture goes down after them, and they
// fight there, by their usual rules, until they need air, one of them is beaten, or a move takes them up; then both burst out again.
// Down there nobody hides nor hangs in the air: they swim in the deep water, round the islands and platforms; Fire is as weak and Electric
// as strong as on one that swims. The computer's Pokémon, and yours, goes down after a foe that has dived, as often as not.
// Used by field.js (the water field and the water arena's pool), one Pokémon against one; the picture is field-below-view.js.
import { FIELD_RULES as RULES } from '/offline/js/field-data.js';
import { canDive, runsOnWater } from '/offline/js/field-fit.js';
import { GROUND } from '/offline/js/field-grid.js';
import { BelowView } from '/offline/js/field-below-view.js';

/** One goes down after its foe when that one has been under for so many ticks, this likely; both down, they stay so long, at least and at most, and so long more until a move is over;
 *  then nobody goes down after another for so long. */
const TIMES = { notices: 20, follows: 0.65, least: 480, most: 720, late: 150, again: 600 };
/** How far one that a blow has thrown on the rocks looks for deep water, px, and how fast it slides back into it, px a tick. */
const BACK = { reach: 240, speed: 4 };
/** They leap out of the water this fast upwards, px a tick. */
const LEAP = 4.2;
/** While one is under and the other could follow, the bottom is painted, so many ms a tick. */
const PAINTS = 3;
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
   * @param {import('/offline/js/pool.js').PoolArena} [field.pool]
   * @param {(f: object) => object} field.stateOf a fighter's state on the field (field.js)
   * @param {(f: object, state: object, burst: boolean) => void} field.endDive
   */
  constructor(b, field) {
    this.b = b;
    this.field = field;
    this.view = new BelowView(b, field);
    this.asked = new WeakMap();   // fighter → the foe's dive it has made up its mind about
    this.readyAt = 0;
    this.divers = null;           // the two of them, from when the picture goes down until it is up again
    this.stage = 'above';         // 'sinking' (the picture is about to go down), 'below', 'rising'
  }

  /** Whether they fight under the water now. */
  get isOn() {
    return this.stage === 'below' || this.stage === 'rising';
  }

  /** Whether the picture is on its way down with them, or they are there: how they swim is no longer the field's to say. */
  get holds() {
    return this.stage !== 'above';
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
    const { b, view, field } = this, pair = this.pair();
    view.tick(this.isOn);
    if (this.stage === 'above') {
      if (pair?.some(f => field.stateOf(f).dive) && pair.every(({ spec }) => canDive(spec) && !runsOnWater(spec))) view.prepare(PAINTS);
      if (!b.cinematic && pair?.every(f => this.isDown(f))) { this.divers = pair; this.stage = 'sinking'; view.cover(); }
    } else if (this.stage === 'sinking') {
      if (!pair?.every(f => field.stateOf(f).dive && this.stays(f))) this.stage = 'above';   // (something has driven one out)
      else if (view.isCovered) this.goDown();
      else view.prepare(2 * PAINTS);
    } else {
      const isOver = !pair?.every(f => this.divers.includes(f) && this.stays(f)) || (b.cinematic && !pair.some(f => f.action && f.actionIsMove));   // (a Mega Evolution's scene, not one of a move's own)
      if (isOver || (this.stage === 'rising' && view.isCovered)) return this.comeUp();
      if (this.stage === 'below' && b.tick >= this.until && (pair.every(f => !f.action) || b.tick >= this.until + TIMES.late)) { this.stage = 'rising'; view.cover(); }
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

  goDown() {
    const { b, field, divers } = this;
    this.stage = 'below';
    this.until = b.tick + TIMES.least + Math.random() * (TIMES.most - TIMES.least);
    this.hideAbove();
    field.liquid.under = (x, y, size) => this.view.bubble(x, y, size * 6, size * 14);   // (nothing splashes down there)
    for (const f of divers) {
      const state = field.stateOf(f);
      Object.assign(state, { tookToIt: state.dive.fromAir, dive: null, depth: 0, bob: 0, spray: 0, onSurface: false, safe: { x: f.x, y: f.y } });
      f.underground = f.ghost = f.flying = false;
    }
    const [one, other] = divers;
    this.view.open();
    b.text?.((one.x + other.x) / 2, (one.y + other.y) / 2 - 40, 'UNDERWATER BATTLE!', { kind: 'status', color: '#9fe4ff', life: 70 });
  }

  /** What is above the water is not seen from below: the trainers, the stadium's own people, the weather. */
  hideAbove() {
    const { b } = this;
    this.trainersHidden = b.trHidden14;
    b.trHidden14 = true;
    if (b.silverconf) b.silverconf.items = () => [];
    this.skies = (b.visuals ?? []).filter(({ sky, draw }) => sky && draw).map(visual => ({ visual, draw: visual.draw }));
    for (const { visual } of this.skies) visual.draw = null;
  }

  showAbove() {
    const { b } = this;
    b.trHidden14 = this.trainersHidden;
    if (b.silverconf) delete b.silverconf.items;
    for (const { visual, draw } of this.skies) visual.draw = draw;
  }

  /** Up again, at once: whoever still fights bursts out of the water. */
  comeUp() {
    if (!this.isOn) { this.stage = 'above'; return; }
    const { b, field, view } = this;
    this.stage = 'above';
    this.readyAt = b.tick + TIMES.again;
    this.showAbove();
    field.liquid.under = null;
    view.close();
    for (const f of this.divers) {
      if (f.hidden || f.fainted) continue;
      const state = field.stateOf(f);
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
