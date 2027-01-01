// Battle fields, as the anime's Pokémon League fields a roulette picks before a battle: water with a few islands, ice, lava, rock,
// grass. A field changes a battle as weather does: where each Pokémon can stand (water and lava hold back those that cannot swim,
// fly or walk on lava: they hop the gaps, wade the shallows, and swim back to the shore when knocked in), how hard moves hit, and
// moves change the field (Ice freezes water into floes, Fire melts ice and crust and burns grass, Water cools lava). Swimmers swim
// half under and dive to dodge; Suicune and its kind run on the water; Groudon boils away the water it steps on, its magma cooling into rock.
// The water answers all of it (field-liquid.js): splashes, waves, wakes; a heavy blow breaks through ice.
// The water arena ('pool') is two fields, one after the other (pool-change.js): the grass field on a stadium's pitch (pool-pitch.js), then,
// once that has opened, the water field in the pool under it, with floating platforms (pool.js): their rules, floors and a look of their own.
// The arenas painted as one picture (engine patch 41) are battle fields too: their floor is the picture itself, of grass, planks, ice or
// rock (arena-floor.js), which burns, breaks through to the water or the lava under it, and lights up.
// Used by main.js: installField once the battle is made on FIELD_ARENA or on one of those, its tick each engine tick, its status for the field tag.
// Hooks into the engine's own: b.terrain (each fighter each tick, after it moves), b.hit, b.frost / b.wet / b.fireAt / b.impactAt
// (where moves touch the ground), b.props.onFrost (slippery ground), b.sootoisle.isWater (the engine splashes on water instead of
// cracking it), a fighter's underground flag (every hit but Earthquake's misses it), the Silver Conference's rocks (the boulders).
import { ArenaAir, buildArenaGrid } from '/offline/js/arena-floor.js';
import { wayRound } from '/offline/js/field-ambush.js';
import { FieldBelow } from '/offline/js/field-below.js';
import { BREAK, GROUND, buildFieldGrid, hopStretch, isLiquid } from '/offline/js/field-grid.js';
import { canDive, canSwim, fliesOver, huntsFromBelow, livesInWater, makesLand, runsOnWater, shunsWater, walksOnLava } from '/offline/js/field-fit.js';
import { FIELDS, FIELD_RULES as RULES } from '/offline/js/field-data.js';
import { IceSheet, IceWays } from '/offline/js/field-ice.js';
import { FieldLiquid } from '/offline/js/field-liquid.js';
import { installFieldMarks } from '/offline/js/field-marks.js';
import { drawFieldMotion, paintField, paintOnPicture, pickSparkles } from '/offline/js/field-paint.js';
import { FieldStorm, isStorm } from '/offline/js/field-storm.js';
import { drawSwimming, loadSplashArt, sprayBehind } from '/offline/js/field-swim.js';
import { PoolArena } from '/offline/js/pool.js';
import { FieldChange } from '/offline/js/pool-change.js';
import { PitchArena } from '/offline/js/pool-pitch.js';

/** Higher than this, a Pokémon is off the ground (a hop, a jump) and may pass over anything, px. */
const AIRBORNE_Z = 2;
/** How high a Pokémon that crosses water in the air, but walks on land, glides over it (hover.js's floaters' height), px. */
const GLIDE_HEIGHT = 12;
/** The engine's own pull down on a jump (vz lost a tick). */
const ENGINE_GRAVITY = 0.3;
/** A hop lands this far past the edge of the far shore, px. */
const HOP_OVERSHOOT_PX = 8;
/** A hop farther than RULES.hopRangePx (on a bigger floor, from platform to platform on the water arena) rises this much faster for each px more. */
const LONG_HOP_LIFT = 0.018;
/** One that lives in the water leaps from a platform back into it this fast upwards, px a tick. */
const LEAP_ON_LIFT = 3.6;
/** A Pokémon coming down from a leap over water or lava steers to ground this near, px. */
const LANDING_REACH_PX = 70;
/** How far a Pokémon in the water or lava looks for the shore, px. */
const SHORE_SEARCH_PX = 240;
/** A diver: this much of its body under the surface; one that is attacking rises to this much. */
const DIVE_DEPTH_OF_BODY = 1.8;
const ACTING_DEPTH_OF_BODY = 0.14;
/** A Pokémon this big (the engine's radius, px) makes a splash of size 1; heavier ones bigger, lighter ones smaller, within limits: the
 *  water arena's splashes grow with its giants. */
const SPLASH_BODY_RADIUS = 15;
const SPLASH_SIZES = { least: 0.7, most: 1.5, mostInPool: 4 };
/** A flier lower than this over the water beats rings into it, this often: px, ticks. */
const DOWNWASH_HEIGHT = 60;
const DOWNWASH_EVERY_TICKS = 14;
/** A runner's steps on the water, this often, ticks; its spray is full at this speed, px a tick, and follows the speed this fast. */
const STEP_EVERY_TICKS = 6;
const FULL_SPRAY_SPEED = 1;
const SPRAY_EASE = 0.15;
/** How fast a swimmer's depth follows where it should be, a tick. */
const DEPTH_EASE = 0.2;
/** Only threats younger than this make a swimmer dive (the engine keeps old ones in its list), ticks. */
const FRESH_THREAT_TICKS = 30;
/** A flier plunging into the water to dive: how fast it comes down, px a tick, at least, and in how many ticks from however high; how long it may take. */
const PLUNGE_SPEED = 3;
const PLUNGE_TICKS = 14;
const PLUNGE_MAX_TICKS = 30;
/** How wide a way of ice is to each side, px, at least (field-ice.js): over a lake, and over the bigger pool. */
const ICE_WAY_HALF = { lake: 18, pool: 32 };
/** Groudon boils the water round it this often, ticks. */
const LAND_MAKING_EVERY_TICKS = 3;
/** A boulder hit by a Pokémon thrown faster than this breaks. */
const BOULDER_BREAK_SPEED = 3;
/** What changed on the floor is painted again in so many bands across it, one a tick, by turns: a Blizzard changes a good part of it at once. */
const BANDS = 4;
/** Painting a box looks at so much round it too, px: two boxes are painted as one when that takes no more. */
const LOOKED_AT_PX = 40;
/** An explosion's radius over this is the splash's size on water or lava. */
const IMPACT_PER_SPLASH = 18;
/** Fire playing on water gives off a puff of steam this often, ticks. */
const STEAM_EVERY_TICKS = 5;
const SPARKLE_COUNT = 260;
/** The attacks that find a diver under the water: a quake (the engine's rule), electricity (engine patch 57-elements, shock.js), but for
 *  a fist full of it, and for Ground types; and the two that move the water itself, as in the games: they bring it up at once. */
const QUAKES = new Set(['Earthquake', 'Magnitude']);
const CHURNS = new Set(['Surf', 'Whirlpool']);
const SHAKES_ALL = new Set([...QUAKES, ...CHURNS]);
const findsDivers = (move, f) => !!move && (QUAKES.has(move.name) || CHURNS.has(move.name) || (move.type === 'electric' && move.cat === 'spec' && move.power > 0 && !f.types?.includes('ground')));
/** One it finds there shows through the water in these colours by turns, two ticks each, for so many ticks; then it bursts out. */
const SHOCKED_DIVER = { colours: ['rgba(255, 236, 110, 0.9)', 'rgba(24, 40, 78, 0.9)'], ticks: 14 };
/** A move that shocks many times (Thunderbolt) draws its arcs on the water this often at most, ticks. */
const SHOCK_GAP_TICKS = 12;
/** At most one sound of a kind this often, ticks. */
const SOUND_GAP_TICKS = 20;

const STEAM = [[0, [244, 244, 244], 0.55], [1, [214, 214, 214], 0]];
const ROCK_CHIPS = [[0, [204, 172, 130], 1], [1, [118, 94, 70], 0]];
const ICE_CHIPS = [[0, [255, 255, 255], 1], [1, [150, 215, 255], 0]];
const WOOD_CHIPS = [[0, [214, 172, 118], 1], [1, [112, 74, 48], 0]];
const BUBBLE = [[0, [255, 230, 140], 1], [1, [255, 110, 40], 0]];

/** Fire thaws ice over a smaller circle than it scorches (a Flamethrower cuts a channel, not a lake). */
const THAW_SHARE = 0.6;
/** What burns when Fire strikes it. */
const BURNS = new Set([GROUND.GRASS, GROUND.WOOD]);
/** Of a fire's radius, how far its ash covers the ground whole. */
const ASH_COVERS = 0.75;
/** A picture arena's floor breaks into holes of this size at least and at most, px, and not again for so many ticks; a move that breaks it
 *  as a crater does has at least this reach (landingRadius: power 85 and more), and opens a hole this share of it wide. */
const HOLE_PX = [15, 27];
const HOLE_GAP_TICKS = 150;
const STRONG_REACH_PX = 32;
const STRONG_HOLE_SHARE = 0.7;
/** A mark the engine stamps on an arena's ground reaches this far, px: a hole under it is painted again. */
const STAMP_REACH_PX = 52;
/** What engine patch 09's water (its PB_FLOORS) takes a GROUND for, when a wave leaves some on the field; the land is of the field's own kind. */
const FLOOR_OF_GROUND = {
  [GROUND.WATER]: 'liquid', [GROUND.LAVA]: 'liquid', [GROUND.WALL]: 'liquid', [GROUND.ICE]: 'ice', [GROUND.CRUST]: 'hot', [GROUND.WOOD]: 'shore', [GROUND.GRASS]: 'soil', [GROUND.SCORCHED]: 'soil',
};
const FLOOR_OF_LAND = { lava: 'hot', rock: 'stone', water: 'shore' };
/** A move's reach on the floor where it lands, px, by its power. */
/** A quake, or a wave through the lake, shakes all the ice this far round its target, px. An explosion strikes ice with so much power for each px of its radius. */
const SHAKEN_PX = 130;
const POWER_PER_PX = 1.6;
/** How thick the ice is that frost leaves where it touches the water. */
const FROST_THICK = 0.3;
/** A species whose weight is not known weighs so many kg for each px of its radius. */
const KG_PER_RADIUS = 5;
/** The computer's Pokémon leaps off ice this near to breaking. */
const LEAPS_OFF_AT = 0.5;
/** A diver the ice has closed over breaks out after so many ticks, or when the blizzard is over, through a hole so many times its radius wide, px at least. */
const BREAKS_OUT = { after: 45, wide: 1.25, least: 16 };
const landingRadius = move => Math.min(38, Math.max(18, 18 + (move.power || 40) / 6));
/** Whether a player steers this fighter by hand (Manual). */
const isSteered = ({ rk }, { side, dblFi }) => { const seat = rk?.doubles ? rk.seats?.[dblFi] : rk?.sides?.[side]; return !!seat?.manual && !seat.bot; };
/** A share of a fighter's max HP, at least 1. */
const shareOf = (f, share) => Math.max(1, Math.round(f.maxHp * share));
const unionBox = (a, b) => ({ x0: Math.min(a.x0, b.x0), y0: Math.min(a.y0, b.y0), x1: Math.max(a.x1, b.x1), y1: Math.max(a.y1, b.y1) });
const costOf = ({ x0, y0, x1, y1 }) => (x1 - x0 + 2 * LOOKED_AT_PX) * (y1 - y0 + 2 * LOOKED_AT_PX);
const noBoxes = () => Array.from({ length: BANDS }, () => []);

/** How a fighter gets about, from its species and its own types (not the types a move gave it: Soak does not teach to swim) and the
 *  engine's flags. Read each time: a Mega or form change can change it. */
function traitsOf(f) {
  const types = f.spec?.types || f.types || [], mon = { types, dex: f.spec?.dex };
  return {
    swims: canSwim(mon), dives: canDive(mon), finned: livesInWater(mon), runs: runsOnWater(mon), shuns: shunsWater(mon), makesLand: makesLand(mon), onLava: walksOnLava(mon),
    skates: types.includes('ice'), flies: !!(f.flies || f.spec?.soar || f.spec?.hover || f.spec?.levitate || fliesOver(mon)),
  };
}

/** One that walks on land but crosses water in the air (Gengar, Hawlucha…) glides low over a field's water or lava instead of setting
 *  foot in it; one that swims (Gyarados) stays in the water. */
const shouldGlide = ({ flies, spec }) => !flies && !spec.soar && !spec.hover && fliesOver(spec) && !canSwim(spec);

class BattleField {
  /** @param {object} [made] the water arena's pool, made beforehand (pool.js, makePool) */
  constructor(b, kind, floor, made) {
    this.b = b;
    this.shown = FIELDS[kind] ?? FIELDS.pool;   // how the page shows it
    this.pitch = kind === 'pitch' ? new PitchArena(b) : null;   // the water arena's two fields: the grass field's rules on a pitch, then the water field's in a pool
    this.pool = kind === 'pool' ? new PoolArena(b, made, {
      freeze: (x, y, radius) => this.touchGround(x, y, radius, 'ice'),
      dive: f => this.startDive(f, this.stateOf(f), null, false, f.action), surface: f => this.endDive(f, this.stateOf(f), true),
      stateOf: f => this.stateOf(f), isBelow: () => !!this.below?.isOn, breakIce: (x, y, radius) => { if (this.grid.at(x, y) === GROUND.ICE) this.breakFloor(x, y, radius); },
    }) : null;
    this.kind = kind = this.pool ? 'water' : this.pitch ? 'grass' : kind;
    this.floor = floor;                // a picture arena's floor (arena-floor.js), none on the fields laid on FIELD_ARENA
    this.grid = (this.pool ?? this.pitch)?.grid ?? (floor ? buildArenaGrid(floor, this.arenaPicture()) : buildFieldGrid(kind, b.W, b.H, (Math.random() * 2 ** 31) >>> 0));
    this.holes = [];                   // broken in a picture arena's floor: { x, y, r, until } (until: a hole of lava has cooled)
    this.nextHoleAt = 0;
    this.states = new WeakMap();      // fighter → its state on the field (see stateOf)
    this.seenThreats = new WeakSet();  // the engine's threats, and the foes' moves (their action), a swimmer has answered
    this.sparkles = pickSparkles(this.grid, SPARKLE_COUNT, 7);
    this.hooked = new WeakSet();       // the fighters (and specs) given their hooks on the field
    this.dirty = noBoxes();            // the floor's boxes to paint again, by its bands
    this.turns = 0;
    this.soundAt = {};
    this.setUpArena();
    this.below = this.kind === 'water' && !floor ? new FieldBelow(b, { grid: this.grid, liquid: this.liquid, marks: this.marks, pool: this.pool, stateOf: f => this.stateOf(f), endDive: (...how) => this.endDive(...how), steam: (...where) => this.steam(...where) }) : null;   // the fight under the water, once both have dived
    this.hookMovement();
    this.hookHits();
    this.hookGround();
  }

  /** The arena under the field: the floor painted, the Silver Conference's rocks kept as boulders (rock) or cleared, the water's splashes. */
  setUpArena() {
    const { b } = this, { visual } = b;   // (before the marks' own hook: what the field draws is no mark of a move)
    if (b.silverconf && this.kind === 'rock') { this.boulders = b.silverconf.rocks; this.broken = new Set(); }
    this.placeBoulders();
    if (this.kind === 'water' || this.kind === 'ice') b.sootoisle ??= { isWater: (x, y) => this.grid.at(x, y) === GROUND.WATER };
    if (b.ground && !this.floor && !this.pool && !this.pitch) paintField(b.ground, this.grid, this.kind);
    if (this.kind === 'water' || this.kind === 'ice' || this.kind === 'lava') {
      loadSplashArt();
      this.liquid = new FieldLiquid(b, this.grid, this.kind === 'lava' ? 'lava' : 'water', this.floor?.ground === GROUND.WOOD ? 'hole' : undefined, this.pool);
      this.marks = installFieldMarks(b, this.grid, this.liquid, (x, y, radius) => this.breakFloor(x, y, radius));
      this.iceWays = new IceWays(b, (x, y, radius, thick, source) => this.touchGround(x, y, radius, 'ice', thick, source), this.pool ? ICE_WAY_HALF.pool : ICE_WAY_HALF.lake);
      if (this.kind !== 'lava') this.ice = new IceSheet(this.grid, this.kind !== 'ice');
      if (this.ice) this.grid.thicknessAt = (x, y) => this.ice.thicknessAt(x, y);
    }
    if (this.kind !== 'lava') this.storm = new FieldStorm(b, this.grid, (x, y, radius, thick, source) => this.freeze(x, y, radius, thick, source), !this.pool);
    if (this.pool) this.pool.snow = this.storm.canvas;
    if (this.floor) { this.air = new ArenaAir(b, this.floor); this.takeArena(); }
    visual?.call(b, { layer: 'ground', owner: 'arena', draw: (context, frame) => {
      if (this.grid.gone) return;
      this.liquid?.draw(context, frame);
      this.storm?.draw(context);
      this.pool?.draw(context, frame);
      this.ice?.draw(context);
      drawFieldMotion(context, frame, this.grid, this.sparkles);
      this.air?.draw(context, frame);
    } });
  }

  /** A picture arena's floor as the engine has painted it: the picture, before any move. */
  arenaPicture() {
    const { W, H, pa: { clean } } = this.b, pad = Math.round((clean.width - W) / 2);
    return clean.getContext('2d').getImageData(pad, pad, W, H);
  }

  /** Follows the picture arena the engine shows: a new one when the phone was turned, none while Giratina's world lies in its place. What
   *  moves have done to the floor is painted on it again. */
  takeArena() {
    const { b, grid } = this, arena = b.pa;
    if (!arena && !grid.gone) for (const f of b.fighters) if (f) { this.endDive(f, this.stateOf(f), false); this.states.delete(f); }
    grid.gone = !arena;
    if (!arena || arena === this.arena) return;
    this.arena = arena;
    const picture = this.arenaPicture(), { scar } = arena;
    this.sheet = { picture, painted: new Uint8Array(grid.cells.length) };
    this.air.layOut(picture);
    this.liquid?.layOut();
    this.marks?.layOut();
    this.dirty = noBoxes();
    this.paint({ x0: 0, y0: 0, x1: grid.width, y1: grid.height });
    // (the engine's stamp where a blow lands: none on water or lava, and none left over a hole beside it)
    arena.scar = (x, y, ...rest) => {
      if (isLiquid(grid.at(x, y))) return;
      scar.call(arena, x, y, ...rest);
      if (this.liquid?.exists) this.markDirty({ x0: x - STAMP_REACH_PX, y0: y - STAMP_REACH_PX, x1: x + STAMP_REACH_PX, y1: y + STAMP_REACH_PX });
    };
  }

  placeBoulders() {
    const arena = this.b.silverconf;
    if (!arena) return;
    arena.rocks = this.boulders || [];
    if (this.boulders) arena.test = { heat: 0, steam: 0, broken: this.broken };   // (the arena draws a broken rock as rubble)
  }

  /**
   * The arena went to its other layout, the phone having been turned (engine patch 28-turn-arena): the floor goes with it, as the moves have left it.
   * @param {(spot: { x: number, y: number }) => { x: number, y: number }} turned where a place of the old arena is on the new one
   */
  turn(turned) {
    const { b, grid, kind } = this;
    this.below?.comeUp();
    for (const thing of [...this.holes, ...this.boulders || []]) Object.assign(thing, turned(thing));
    this.placeBoulders();
    if (this.pool) this.pool.turn(); else grid.turn(b.W, b.H);
    if (this.iceWays) this.iceWays.ways = [];   // (their moves were given up)
    this.ice?.turn(b.tick);
    this.storm?.layOut();
    this.sparkles = pickSparkles(grid, SPARKLE_COUNT, 7);
    this.states = new WeakMap();   // (their moves were given up, and with them their dives and leaps)
    this.dirty = noBoxes();
    if (this.floor) return this.takeArena();
    if (this.pitch) { this.pitch.layOut(); return this.paint({ x0: 0, y0: 0, x1: grid.width, y1: grid.height }); }
    if (b.ground && !this.pool) paintField(b.ground, grid, kind);
    this.liquid?.layOut();
    this.marks?.layOut();
  }

  /** How big a splash a fighter makes. */
  splashOf(f) {
    return Math.min(this.pool ? SPLASH_SIZES.mostInPool : SPLASH_SIZES.most, Math.max(SPLASH_SIZES.least, (f.radius || SPLASH_BODY_RADIUS) / SPLASH_BODY_RADIUS));
  }

  /** A fighter's state: safe (its last spot it may stand on), depth and medium (how sunk it is drawn), ease (how fast its depth follows, if not as usual), tint (its shape's colour under the water, if not as usual), isClear (the water is: a diver shows in it), bob (how high the waves lift it), onSurface (it stands on the water), spray (how strong a runner's spray is, 0..1), landing (where its leap comes down), dive, timers. */
  stateOf(f) {
    let state = this.states.get(f);
    if (!state) this.states.set(f, (state = { safe: null, depth: 0, medium: 'water', isClear: !!this.pool, bob: 0, spray: 0, onSurface: false, landing: null, dive: null, plunge: null, action: null, actionAt: 0, floundering: false, wasAirborne: false }));
    return state;
  }

  /** Whether a fighter may stand on a spot of the floor: water only for swimmers, runners and waders in the shallows (none of those that shun it); lava only for those who walk on it. */
  mayStand(f, traits, kind, x, y) {
    if (kind === GROUND.WALL || (this.pool && traits.finned && kind === GROUND.LAND)) return false;
    if (kind === GROUND.WATER) return traits.swims || traits.runs || (!traits.shuns && this.grid.depthAt(x, y) <= f.bodyH * RULES.wadeDepthOfBody);
    if (kind === GROUND.LAVA) return traits.onLava;
    return true;
  }

  hookMovement() {
    const { b } = this, terrain = b.terrain;
    b.terrain = f => { terrain?.(f); this.keepOnField(f); };
    const onFrost = b.props?.onFrost?.bind(b.props);
    if (onFrost) b.props.onFrost = (x, y) => onFrost(x, y) || this.grid.at(x, y) === GROUND.ICE;   // (ice: knocked back, it slides on)
  }

  /** The engine's terrain hook, each fighter each tick after it has moved: keeps it where it may stand. */
  keepOnField(f) {
    if (!f || f.hidden || f.fainted || f.scripted) return;
    const traits = traitsOf(f), state = this.stateOf(f);
    if (this.below?.isOn) return this.below.keep(f, state);
    if (f.underground && !state.dive) return;   // (the engine's own Dig or Dive: under the floor, it comes up where it will)
    if (this.boulders) this.pushOutOfBoulders(f);
    if (f.z > AIRBORNE_Z) { state.wasAirborne = true; if (!traits.flies || state.landing) this.steerLanding(f, traits, state); return; }
    state.landing = null;
    if (this.pool && traits.finned && this.pool.swimmers.isOut(f)) return this.leapOn(f, state);
    if (traits.makesLand) this.makeLand(f, state);
    const kind = this.grid.at(f.x, f.y);
    if (this.mayStand(f, traits, kind, f.x, f.y)) return this.walkOn(f, traits, state, kind);
    if (traits.flies) return this.liftOff(f);
    const safe = state.safe, safeStill = safe && this.mayStand(f, traits, this.grid.at(safe.x, safe.y), safe.x, safe.y);
    const knocked = Math.hypot(f.kvx || 0, f.kvy || 0) > RULES.thrownSpeed;
    if (state.wasAirborne && !knocked && this.leapBack(f, traits, state)) return;
    const thrown = knocked || state.wasAirborne || state.floundering;
    state.wasAirborne = false;
    if (thrown || !safeStill) return this.flounder(f, traits, state, kind);
    if (!this.tryHop(f, traits, state)) { f.x = safe.x; f.y = safe.y; }
  }

  /** In the air: a leap comes down where it was aimed, or, when it would end in water or lava, on the nearest ground; a Pokémon knocked out of the air falls where it falls. */
  steerLanding(f, traits, state) {
    if (Math.hypot(f.kvx || 0, f.kvy || 0) > RULES.thrownSpeed) { state.landing = null; return; }
    if (!state.landing && (f.vz || 0) <= 0 && !this.mayStand(f, traits, this.grid.at(f.x, f.y), f.x, f.y))
      state.landing = this.grid.nearest(f.x, f.y, (kind, x, y) => this.mayStand(f, traits, kind, x, y), LANDING_REACH_PX);
    if (!state.landing) return;
    const speed = f.vz || 0, lands = f.z + speed <= AIRBORNE_Z;
    const ticksLeft = lands ? 1 : Math.max(1, (speed + Math.sqrt(speed * speed + 2 * ENGINE_GRAVITY * f.z)) / ENGINE_GRAVITY);
    f.x += (state.landing.x - f.x) / ticksLeft; f.y += (state.landing.y - f.y) / ticksLeft;
  }

  /** On ground it may stand on: remembered as safe; faster or slower by what the ground is to it. Coming down in water, a splash. */
  walkOn(f, traits, state, kind) {
    if (state.wasAirborne && kind === GROUND.WATER) this.liquid?.splash(f.x, f.y, this.splashOf(f) * (traits.runs ? 0.6 : 1));
    else if (state.wasAirborne) this.pool?.land(f.x, f.y, f.radius);
    if (kind === GROUND.ICE) this.standOnIce(f, traits, state, state.wasAirborne);
    state.safe = { x: f.x, y: f.y };
    state.wasAirborne = false;
    state.floundering = false;
    state.shore = null;
    if (f.action) return;
    if (this.pool && kind === GROUND.WATER && traits.dives && !traits.runs) return this.pool.swimmers.swim(f, !!state.dive, traits.finned);
    const change = this.paceChange(traits, kind);
    if (change) { f.x += (f.mvx || 0) * change; f.y += (f.mvy || 0) * change; }
  }

  /** How much faster or slower a Pokémon goes on a ground, of its speed. */
  paceChange(traits, kind) {
    const inWater = kind === GROUND.WATER;
    return inWater && traits.runs ? RULES.runSpeedBonus
      : inWater && traits.dives ? RULES.swimSpeedBonus
      : inWater && traits.swims ? -RULES.paddleSlowdown
      : inWater ? -RULES.wadeSlowdown
      : kind === GROUND.ICE && traits.skates ? RULES.swimSpeedBonus : 0;
  }

  /** A flier that came down on water or lava (knocked out of the air) takes to the air again. */
  liftOff(f) {
    if (f.flies && !f.flying && !f.action) f.setFlying?.(true);
  }

  /**
   * A fighter's own hooks on the field, once each: drawn sunk when it swims; a flier does not set down where it cannot stand (the
   * engine's wish to land waits for land, except in a cut-in: a Mega Evolution lands it); one that swims too (Lugia) bursts out of
   * the water as it takes off, but one that lives in it (Kyogre) only now and then; one that walks but can cross water in the air glides.
   */
  hookFighter(f) {
    if (f.spec && !this.hooked.has(f.spec) && this.liquid && shouldGlide(f)) f.spec.hover = GLIDE_HEIGHT;
    if (f.spec) this.hooked.add(f.spec);
    if (this.hooked.has(f)) return;
    this.hooked.add(f);
    if (this.liquid && f.spec && runsOnWater(f.spec)) sprayBehind(this.b, f, fighter => this.stateOf(fighter).spray);
    if (this.marks) drawSwimming(f, fighter => this.swimOf(fighter), this.marks.drawInLiquid);
    this.pool?.carry(f);
    const setFlying = f.setFlying, field = this;
    if (typeof setFlying !== 'function') return;
    f.setFlying = function (on) {
      const kind = field.grid.at(this.x, this.y), traits = traitsOf(this);
      if (on && field.below?.isOn) return;   // (under the water it swims)
      if (on && !this.flying && traits.finned && kind === GROUND.WATER && Math.random() >= RULES.finnedTakesOff) return;
      if (!on && this.flying && !field.b.cinematic && !field.mayStand(this, traits, kind, this.x, this.y)) return;
      if (on && !this.flying && this.z <= AIRBORNE_Z + 4 && isLiquid(kind)) field.liquid?.splash(this.x, this.y, field.splashOf(this) * 1.3, 'leap');
      return setFlying.call(this, on);
    };
  }

  /**
   * Walking into water or lava it cannot cross: a hop to the far side when it is within reach, as Pokémon leap from platform to
   * platform in the anime. The hop is the engine's own jump (vz); steerLanding brings it down just past the far edge. On the water arena
   * the gaps are wide and the platforms small: it hops to the one that lies nearest its way, when none is straight ahead.
   * @returns {boolean} it hopped
   */
  tryHop(f, traits, state) {
    const speed = Math.hypot(f.mvx || 0, f.mvy || 0);
    if (f.action || speed < 0.35 || this.b.tick < (state.hopReadyAt || 0)) return false;
    const dx = f.mvx / speed, dy = f.mvy / speed, { safe } = state, range = this.pool?.plan.hopRange ?? RULES.hopRangePx * hopStretch(this.grid.width, this.grid.height);
    const gap = this.grid.reachAcross(safe.x, safe.y, dx, dy, range, (kind, x, y) => this.mayStand(f, traits, kind, x, y));
    const aside = gap == null ? this.pool?.platformToward(safe.x, safe.y, dx, dy) : null;
    if (gap == null && !aside) return false;
    state.hopReadyAt = this.b.tick + RULES.hopCooldownTicks;
    f.x = safe.x; f.y = safe.y;
    const past = { x: safe.x + dx * (gap + HOP_OVERSHOOT_PX), y: safe.y + dy * (gap + HOP_OVERSHOOT_PX) };
    this.leapTo(f, aside ?? (this.mayStand(f, traits, this.grid.at(past.x, past.y), past.x, past.y) ? past : { x: safe.x + dx * gap, y: safe.y + dy * gap }));
    return true;
  }

  /** It leaps from where it is to a spot, as high as that is far (also off its trainer's stand, once the water arena's field has changed). */
  leapTo(f, landing) {
    this.stateOf(f).landing = landing;
    f.vz = RULES.hopLiftSpeed + Math.max(0, Math.hypot(landing.x - f.x, landing.y - f.y) - RULES.hopRangePx) * LONG_HOP_LIFT;
    f.sx = 0.85; f.sy = 1.2;
  }

  /**
   * Its own lunge at a foe came down in water or lava: it kicks off and leaps back to the nearest ground.
   * @returns {boolean} it leapt
   */
  leapBack(f, traits, state) {
    if (this.b.tick < (state.hopReadyAt || 0)) return false;
    const landing = this.grid.nearest(f.x, f.y, (kind, x, y) => this.mayStand(f, traits, kind, x, y), LANDING_REACH_PX);
    if (!landing) return false;
    state.hopReadyAt = this.b.tick + RULES.hopCooldownTicks;
    state.landing = landing;
    f.vz = RULES.hopLiftSpeed;
    f.z = AIRBORNE_Z + 1;
    if (isLiquid(this.grid.at(f.x, f.y))) this.liquid?.splash(f.x, f.y, this.splashOf(f) * 0.6, 'leap');   // (it may have come down on a platform's side)
    return true;
  }

  /** One that lives in the water has come down on a platform of the water arena: once its move is over it leaps on, back into the water. */
  leapOn(f, state) {
    if (f.action || f.stagger > 0 || Math.hypot(f.kvx || 0, f.kvy || 0) > RULES.thrownSpeed) return;
    const landing = this.pool.swimmers.waterAhead(f, state.safe);
    if (!landing) return;
    state.landing = landing;
    f.vz = LEAP_ON_LIFT;
    f.z = AIRBORNE_Z + 1;
  }

  /** Knocked (or set down) where it cannot stand: it struggles to the nearest shore; lava burns it on the way. */
  flounder(f, traits, state, kind) {
    const medium = kind === GROUND.LAVA ? 'lava' : 'water';
    if (!state.floundering) { state.floundering = true; state.shore = null; this.fallIn(f, state, medium); }
    const accepts = (k, x, y) => this.mayStand(f, traits, k, x, y), shore = state.shore;
    if (!shore || !accepts(this.grid.at(shore.x, shore.y), shore.x, shore.y)) state.shore = this.grid.nearest(f.x, f.y, accepts, SHORE_SEARCH_PX);
    if (!state.shore) { if (state.safe) { f.x = state.safe.x; f.y = state.safe.y; } return; }
    const dx = state.shore.x - f.x, dy = state.shore.y - f.y, distance = Math.hypot(dx, dy) || 1;
    const step = Math.min(distance, RULES.flounderSpeedPx);
    f.x += (dx / distance) * step; f.y += (dy / distance) * step;
    f.mvx = (f.mvx || 0) * 0.5; f.mvy = (f.mvy || 0) * 0.5; f.kvx = (f.kvx || 0) * 0.6; f.kvy = (f.kvy || 0) * 0.6;
    if (this.b.tick % 5 === 0) this.liquid?.press(f.x + (Math.random() - 0.5) * f.radius, f.y, f.radius, 1.6);   // (its thrashing)
    if (medium === 'lava' && this.b.tick - state.lavaHurtAt >= RULES.lavaTickTicks) { state.lavaHurtAt = this.b.tick; this.b.chip?.(f, shareOf(f, RULES.lavaTickShare)); }
  }

  fallIn(f, state, medium) {
    const { b } = this, y = f.y - (f.bodyH || 30) - 14;
    this.liquid?.splash(f.x, f.y, this.splashOf(f));
    if (medium === 'water') {
      b.text?.(f.x, y, 'IT FELL INTO THE WATER!', { kind: 'status', color: '#8fd0ff', life: 60 });
      return;
    }
    b.chip?.(f, shareOf(f, RULES.lavaEntryShare));
    if (!f.status) b.applyStatus?.(b, f, 'brn');
    state.lavaHurtAt = b.tick;
    b.text?.(f.x, y, 'BURNED BY THE LAVA!', { kind: 'status', color: '#ff9a50', life: 70 });
  }

  /** Groudon: the water round its feet (and where it is stepping) boils away in clouds of steam, its magma cooling into rock. */
  makeLand(f, state) {
    if (this.b.tick < (state.landAt || 0)) return;
    state.landAt = this.b.tick + LAND_MAKING_EVERY_TICKS;
    const radius = f.radius * RULES.landMakerRadiusOfBody * (/PRIMAL/i.test(f.name || '') ? RULES.primalLandMakerScale : 1);
    const ahead = { x: f.x + (f.mvx || 0) * 8, y: f.y + (f.mvy || 0) * 8 };
    const boxes = [f, ahead].map(({ x, y }) => this.grid.change(x, y, radius, 'magma')).filter(Boolean);   // (null where there was no water)
    if (!boxes.length) return;
    for (const box of boxes) this.markDirty(box);
    this.steam(ahead.x, ahead.y, radius, 4);
    this.sound('steam', 'steam', 0.5, f.x);
  }

  /** Each tick, before the engine steps: swimming, diving, the floor's effects on whoever stands on it, repainting. */
  tick() {
    if (this.floor) this.takeArena();
    if (this.grid.gone) return;
    this.air?.tick();
    this.below?.tick();
    for (const f of this.b.fighters) {
      if (!f) continue;
      this.hookFighter(f);
      const state = this.stateOf(f);
      if (f.hidden || f.fainted) { this.endDive(f, state, false); state.depth = 0; continue; }
      if (f.action !== state.action) { state.action = f.action; state.actionAt = this.b.tick; }
      this.storm?.watch(f, this.b.tick - state.actionAt);
      const traits = traitsOf(f);
      if (this.below?.isOn) { this.updateDepth(f, traits, state); continue; }
      this.updateDive(f, traits, state);
      this.updateDepth(f, traits, state);
      this.applyFloor(f, traits);
    }
    this.iceWays?.tick();
    this.storm?.tick();
    this.ice?.tick(this.b.tick, this.b.fighters.filter(f => f && !f.hidden && f.z <= AIRBORNE_Z && !this.below?.isOn), (x, y, radius) => this.thaw(x, y, radius));
    this.tickHoles();
    this.tickLava();
    this.liquid?.tick();
    this.pool?.tick();
    for (const box of this.dirty[this.turns++ % BANDS].splice(0)) this.paint(box);
  }

  /** All that is still to be painted again, at once. */
  repaint() {
    for (const box of this.dirty.flatMap(boxes => boxes.splice(0))) this.paint(box);
  }

  /** The floor drawn again in a box where it changed, and its water, marks and waves with it. */
  paint(box) {
    if (this.floor) paintOnPicture([this.arena.ground, this.arena.clean], this.grid, this.kind, this.sheet, box);
    else if (this.pitch) paintOnPicture([this.b.ground], this.grid, this.kind, this.pitch.sheet, box);
    else if (!this.pool) paintField(this.b.ground, this.grid, this.kind, box);
    this.marks?.refresh(box);
    this.liquid?.refresh(box);
  }

  /** How a fighter is drawn sunk, for drawSwimming. */
  swimOf(f) {
    const state = this.states.get(f);
    return state && (state.depth > 0.5 || state.onSurface) ? state : null;
  }

  /** How deep a fighter floats: swimmers half under, divers below, waders to the water's depth, those knocked in struggling; runners on top. */
  updateDepth(f, traits, state) {
    const kind = this.grid.at(f.x, f.y), onSurface = f.z <= AIRBORNE_Z;
    const inWater = onSurface && kind === GROUND.WATER, inLava = onSurface && kind === GROUND.LAVA && state.floundering;
    f.pbIsOverWater = kind === GROUND.WATER; // (Pelipper skims it: engine patch 31-flight)
    let target = 0;
    if (state.dive || this.below?.isOn) target = f.bodyH * DIVE_DEPTH_OF_BODY;
    else if (inWater && !traits.runs && !(traits.flies && !traits.swims && !state.floundering))   // (a flier skims over it)
      target = traits.swims || state.floundering
        ? f.bodyH * (f.action ? ACTING_DEPTH_OF_BODY : traits.swims && !traits.dives ? RULES.paddleDepthOfBody : RULES.swimDepthOfBody)
        : Math.min(this.grid.depthAt(f.x, f.y), f.bodyH * RULES.wadeDepthOfBody);
    else if (inLava) target = f.bodyH * RULES.swimDepthOfBody;
    state.medium = inLava ? 'lava' : 'water';
    state.depth += (target - state.depth) * (state.ease ?? DEPTH_EASE);
    if (!target && state.depth < 0.5) state.depth = 0;
    state.bob = inWater && !state.dive && !this.below?.isOn && this.liquid ? this.liquid.liftAt(f.x, f.y, this.b.frame ?? this.b.tick) : 0;
    state.onSurface = inWater && traits.runs && state.depth <= 0.5;
    const spray = inWater && traits.runs ? Math.min(1, Math.hypot(f.mvx || 0, f.mvy || 0) / FULL_SPRAY_SPEED) : 0;
    state.spray += (spray - state.spray) * SPRAY_EASE;
    if (kind === GROUND.WATER) this.stirWater(f, traits, state, inWater);
  }

  /** The waves a Pokémon makes: a swimmer's wake, a runner's steps and spray, the beat of a low flier's wings. */
  stirWater(f, traits, state, inWater) {
    const { b, liquid } = this, speed = Math.hypot(f.mvx || 0, f.mvy || 0), isUnder = state.dive || this.below?.isOn;
    if (!liquid) return;
    if (!inWater || (traits.flies && !traits.swims)) {
      if (f.flying && f.z < DOWNWASH_HEIGHT && b.tick % DOWNWASH_EVERY_TICKS === 0) liquid.press(f.x, f.y, f.radius * 1.6, 1.6 * (1 - f.z / DOWNWASH_HEIGHT));
      return;
    }
    if (traits.runs) {
      if (speed > 0.4 && b.tick % STEP_EVERY_TICKS === 0) liquid.press(f.x, f.y, f.radius * 0.6, 1.6);
      return;
    }
    if (speed > 0.3 && b.tick % 2 === 0) liquid.press(f.x, f.y, f.radius * (isUnder ? 1.3 : 0.9), Math.min(1.6, speed * (isUnder ? 0.3 : 0.7)));
  }

  /** A swimmer in deep water dives under an attack coming at it and comes up when it is over, or in the shallows; now and then it
   *  dives with no attack coming, swims along under the water, and comes up after a while or to use a move. One in the air that
   *  swims too (Lugia) plunges from there, and bursts out of the water back into the air. */
  updateDive(f, traits, state) {
    const { b } = this, overWater = this.grid.at(f.x, f.y) === GROUND.WATER, inWater = f.z <= AIRBORNE_Z && overWater, depth = this.grid.depthAt(f.x, f.y);
    if (state.dive) {
      const { dive } = state, { owner, ownerAction, minUntil, move } = dive, attackOver = owner && b.tick >= minUntil && owner.action !== ownerAction;
      const isUnderIce = !!this.ice && f.z <= AIRBORNE_Z && this.grid.at(f.x, f.y) === GROUND.ICE;
      dive.iceAt = isUnderIce ? dive.iceAt ?? b.tick : null;
      // Ice has closed over it: it waits there until the blizzard is over, then breaks through; one on its way to its foe goes on below.
      if (isUnderIce && this.storm?.blows && !f.action && !(f.frozen > 0)) return;
      const breaksOut = isUnderIce && !move && !f.pbSneaks && b.tick >= dive.iceAt + BREAKS_OUT.after;
      const tooShallow = depth < RULES.diveMinDepthPx / 2, { colours } = SHOCKED_DIVER;
      if (state.dive.isShocked) state.tint = colours[(b.tick >> 1) % colours.length];
      if (b.tick >= state.dive.until || attackOver || tooShallow || (f.action ?? null) !== move || !(inWater || isUnderIce) || breaksOut || f.frozen > 0) this.endDive(f, state, true);
      else if (b.tick % 9 === 0) this.liquid?.press(f.x + (Math.random() - 0.5) * f.radius, f.y + (Math.random() - 0.5) * 6, 5, -0.9);   // (its bubbles)
      return;
    }
    if (state.plunge) return this.plungeOn(f, state, inWater, overWater);
    if (!traits.dives || traits.runs || !overWater || depth < RULES.diveMinDepthPx || f.action || f.frozen > 0) return;
    if (!inWater && !f.flying) return;
    const goesAfter = !!this.below?.follows(f);   // (its foe has dived: field-below.js)
    if (!goesAfter && b.tick < (state.diveReadyAt || 0)) return;
    if (b.fighters.some(foe => foe && foe.side !== f.side && foe.action && foe.actionIsMove && findsDivers(foe.lastMove, f))) return;   // (no way out of that)
    const attacker = this.attackerOf(f);
    if (!attacker && (b.phase !== 'fight' || (!f.pbHides && !goesAfter && Math.random() >= RULES.roamDiveChance))) return;   // (now and then it dives of its own accord, or to hide: patch 77)
    if (inWater) return this.startDive(f, state, attacker, false);
    state.plunge = { attacker, until: b.tick + PLUNGE_MAX_TICKS, speed: Math.max(PLUNGE_SPEED, f.z / PLUNGE_TICKS) };
    f.setFlying?.(false);
  }

  /** Falling out of the air into the water, to dive there; given up when it takes too long, or land or a move comes first. */
  plungeOn(f, state, inWater, overWater) {
    const { attacker, until, speed } = state.plunge;
    if (f.action || !overWater || this.b.tick > until) { state.plunge = null; return; }
    if (!inWater) { f.z = Math.max(0, f.z - speed); return; }
    state.plunge = null;
    this.startDive(f, state, attacker, true);
  }

  /** attacker: whose attack it dives under; none when it dives of its own accord. move: the action it does so in; any other ends the dive. */
  startDive(f, state, attacker, fromAir, move = null) {
    const { b } = this, longest = attacker ? RULES.diveMaxTicks : RULES.roamDiveTicks;
    state.dive = { move, since: b.tick, owner: attacker, ownerAction: attacker?.action, minUntil: b.tick + RULES.diveMinTicks, until: b.tick + longest, fromAir };
    f.underground = true;
    f.ghost = true;
    this.liquid?.splash(f.x, f.y, this.splashOf(f) * (fromAir ? 1.3 : 0.8), fromAir ? 'fall' : 'dip');
    if (attacker) b.text?.(f.x, f.y - (f.bodyH || 30) * 0.5 - 20, 'DIVE!', { kind: 'status', color: '#8fd0ff', life: 45 });
  }

  /** The foe whose attack is coming at a fighter, each attack once: from the engine's threats, or a foe that has just begun one at it. */
  attackerOf(f) {
    const { b } = this;
    const threat = (b.threats || []).find(t => t.target === f && t.owner && t.owner !== f && !this.seenThreats.has(t) && b.tick >= t.t0 && b.tick - t.t0 < FRESH_THREAT_TICKS);
    if (threat) { this.seenThreats.add(threat); return threat.owner; }
    const foe = b.fighters.find(other => other && other.side !== f.side && other.action && other.lastMove?.power > 0 && !this.seenThreats.has(other.action) &&
      b.tick - this.stateOf(other).actionAt < FRESH_THREAT_TICKS && (!b.doubles || (other.foe ?? other.opp) === f));
    if (foe) this.seenThreats.add(foe.action);
    return foe;
  }

  /** Whether it goes back under the water all the time to come at its foe from there (Lugia). */
  huntsBelow(f) {
    return huntsFromBelow({ dex: f.spec?.dex });
  }

  /** Back up from a dive: bursting out of the water in a column of spray, or quietly when it left the field. */
  endDive(f, state, burst) {
    if (!state.dive) return;
    const { fromAir, isShocked } = state.dive;
    if (isShocked) state.tint = undefined;
    state.dive = null;
    state.diveReadyAt = this.b.tick + (this.huntsBelow(f) ? RULES.hunterCooldownTicks : RULES.diveCooldownTicks);
    f.underground = false;
    f.ghost = false;
    if (!burst) return;
    if (this.ice && this.grid.at(f.x, f.y) === GROUND.ICE) {
      this.breakFloor(f.x, f.y, Math.max(BREAKS_OUT.least, f.radius * BREAKS_OUT.wide));
      this.b.text?.(f.x, f.y - (f.bodyH || 30) * 0.5 - 20, 'IT BREAKS THE ICE!', { kind: 'status', color: '#c8f0ff', life: 50 });
    }
    this.liquid?.splash(f.x, f.y, this.splashOf(f) * 1.5, 'leap');
    this.b.shakeAdd?.(0.15);
    if (fromAir && !f.action) f.setFlying?.(true);
  }

  /**
   * The way of a diver round its foe to where its move reaches that one from the side or from behind, or null. On the water arena a blow
   * of the body has its own (pool-swim.js, strike).
   * @param {{ round: number, ticks: number, walks: number }} wants how far round, radians; how long at most; how fast it walks, px a tick
   * @returns {?{ spots: { x: number, y: number }[], pace: number, times: number, brakes: number, near: number }} pace: how many times as fast as it walks
   *   its steps are, times: how many times as far each takes it there, brakes: how soon it slows down at the end, near: so near it has come there, px
   */
  wayRound(f, foe, { cat, range: [least, most] }, { round, ticks, walks }) {
    const { grid, pool, b: { bounds } } = this;
    if (pool && cat === 'phys') return null;
    const how = pool ? { pace: 1, ...pool.swimmers.pace } : { pace: RULES.ambushPace, times: 1 + RULES.swimSpeedBonus, brakes: 1, near: 9 }, need = Math.max(RULES.diveMinDepthPx, Math.min(RULES.ambushRoomPx, f.radius * 0.6)) + 2;
    const isDeep = (x, y) => x > bounds.minX && x < bounds.maxX && y > bounds.minY && y < bounds.maxY && grid.at(x, y) === GROUND.WATER && grid.depthAt(x, y) >= need && (!pool || pool.swimmers.isOpen(f, x, y));
    const nearest = Math.max(least + 6, f.radius + foe.radius + 14), wants = { range: [nearest, Math.max(nearest, most * 0.85)], round, longest: ticks * walks * how.pace * how.times };
    const from = grid.nearest(f.x, f.y, (kind, x, y) => isDeep(x, y), this.huntsBelow(f) ? RULES.hunterRunPx : RULES.ambushRunPx);   // (from the shore it runs into the water)
    const way = from && wayRound({ isDeep, width: grid.width, height: grid.height }, from, foe, wants);
    return way && { ...way, ...how, spots: Math.hypot(from.x - f.x, from.y - f.y) > 1 ? [from, ...way.spots] : way.spots };
  }

  /** Electricity has found one under the water: it lights up there, and out it comes. */
  shockUp(f) {
    const { dive } = this.stateOf(f), { b } = this;
    if (!dive || dive.isShocked) return;
    Object.assign(dive, { isShocked: true, until: b.tick + SHOCKED_DIVER.ticks });
    this.liquid?.splash(f.x, f.y, this.splashOf(f) * 0.7, 'dip');
    b.text?.(f.x, f.y + 34, 'THE WATER CARRIED THE SHOCK!', { kind: 'status', color: '#ffe63c', life: 50 });   // (below: the damage stands above it)
  }

  /** A wave or a whirlpool has caught one under the water: it is out of it at once, and goes where the move takes it. */
  churnUp(f, { name }) {
    const state = this.stateOf(f);
    if (!state.dive) return;
    this.endDive(f, state, true);
    if (name === 'Surf') this.b.text?.(f.x, f.y + 34, 'THE WAVE SWEPT IT UP!', { kind: 'status', color: '#8fd0ff', life: 50 });   // (the engine says that a whirlpool holds it)
  }

  /** What the floor does to whoever stands on it: grass heals Grass types (its fires are engine patch 57's: hookGround). */
  applyFloor(f, traits) {
    const { b } = this, grounded = f.z <= AIRBORNE_Z && !traits.flies, kind = this.grid.at(f.x, f.y);
    if (this.kind === 'grass' && grounded && kind === GROUND.GRASS && f.types?.includes('grass') && f.hp < f.maxHp && b.tick % RULES.grassHealTicks === 0) {
      const heal = Math.min(f.maxHp - f.hp, shareOf(f, RULES.grassHealShare));
      f.hp += heal;
      f.hpChip = Math.max(f.hpChip ?? f.hp, f.hp);
      b.text?.(f.x, f.y - 30, '+' + heal, { kind: 'dmg', life: 40, color: '#7aff8a' });
    }
  }

  hookHits() {
    const { b } = this, { hit, miss } = b;
    b.hit = (attacker, target, move, opts) => {
      if (!move || !target) return hit.call(b, attacker, target, move, opts);
      target = target.pbCaught?.() || target;   // (whom an aimed move has caught: patch 78)
      if (this.boulders && this.blocksShot(attacker, target, move, opts)) return;
      this.followIce(attacker, target, move);
      const factor = this.damageFactor(attacker, target, move), hpBefore = target.hp;
      const result = hit.call(b, attacker, target, move, factor === 1 ? opts : { ...opts, mul14: (opts?.mul14 ?? 1) * factor });
      if (this.below?.isOn) { if (target.hp < hpBefore) this.below.struck(attacker, target, move); return result; }
      if (!opts?.dry14 && target.hp < hpBefore) {
        this.touchGround(target.x, target.y, landingRadius(move), move.type, undefined, attacker?.action);
        this.air?.answer(move.type);
        if (target.z <= AIRBORNE_Z) this.stirByHit(attacker, target, move);
        if (move.type !== 'ice') this.strikeIce(target.x, target.y, SHAKES_ALL.has(move.name) ? SHAKEN_PX : landingRadius(move), (move.power || 40) * (opts?.frac ?? 1));
        if (move.type === 'electric') this.shockUp(target);
        if (CHURNS.has(move.name)) this.churnUp(target, move);
      }
      return result;
    };
    // An Ice move that misses goes over the water all the same; one thrown from afar comes down in it.
    if (typeof miss === 'function') b.miss = (target, move, ...rest) => {
      if (move?.type === 'ice' && target) {
        const user = b.actor && b.actor !== target ? b.actor : b.fighters.find(f => f && f !== target && f.opp === target);
        this.followIce(user, target, move);
        if (move.cat === 'phys' && !move.contact && !move.melee) this.touchGround(target.x, target.y, landingRadius(move), 'ice', undefined, user?.action);
      }
      return miss.call(b, target, move, ...rest);
    };
  }

  /** An Ice move freezes its way over the water; a Blizzard the whole of it (field-storm.js). */
  followIce(user, target, move) {
    if (!(this.storm && isStorm(move)) && !this.below?.isOn) this.iceWays?.follow(user, target, move);
  }

  /** A blow on a Pokémon in the water: the water round it heaves, harder the stronger the move; electricity runs out over it. */
  stirByHit(attacker, target, move) {
    this.liquid?.press(target.x, target.y, target.radius * 1.4, Math.min(4, (move.power || 20) / 28));
    if (this.grid.at(target.x, target.y) === GROUND.WATER) this.pool?.strike(attacker, target, move);
    if (move.type === 'electric' && this.b.tick - (this.shockedAt ?? -1e9) > SHOCK_GAP_TICKS) { this.shockedAt = this.b.tick; this.liquid?.shock(target.x, target.y, move.power); }
  }

  /** How the field changes a move's damage. */
  damageFactor(attacker, target, move) {
    const inWater = this.below?.isOn || (target.z <= AIRBORNE_Z && this.grid.at(target.x, target.y) === GROUND.WATER);
    let factor = 1;
    if (inWater && move.type === 'electric') factor *= RULES.waterShockBoost;
    if (inWater && move.type === 'fire') factor *= RULES.waterFireDamping;
    if (this.kind === 'lava' && move.type === 'fire') factor *= RULES.lavaFireBoost;
    if (this.kind === 'grass' && move.type === 'grass' && attacker?.types?.includes('grass') && this.grid.at(attacker.x, attacker.y) === GROUND.GRASS) factor *= RULES.grassBoost;
    if (this.kind === 'rock' && (target.types?.includes('rock') || target.types?.includes('ground'))) factor *= RULES.rockBulk;
    return factor;
  }

  /** The engine's own calls where moves touch the ground: Ice leaves frost, Water puddles, Fire scorch marks; explosions. */
  hookGround() {
    const { b } = this;
    b.pbGroundAt = (x, y) => {
      const { grid, kind } = this, isOff = x < 0 || y < 0 || x >= grid.width || y >= grid.height;
      if (grid.gone) return null;
      return isOff && kind === 'water' ? 'liquid' : FLOOR_OF_GROUND[grid.at(x, y)] ?? FLOOR_OF_LAND[kind] ?? 'soil';   // (off a lake there is its rim: nothing stays on it)
    };
    // Electricity runs through the lake (patch 57-elements, shock.js): where that is, and how it looks where a move comes down in it.
    b.pbLakeAt = (x, y) => (this.grid.gone ? null : this.grid.at(x, y) === GROUND.WATER);
    b.pbDives = f => { const { dives, runs } = traitsOf(f); return dives && !runs && !this.below?.isOn && b.tick >= (this.stateOf(f).diveReadyAt || 0); };   // (who can hide in it now: patch 77-ways-of-fighting)
    b.pbIsDiving = f => !!this.stateOf(f).dive;
    b.pbHuntsBelow = f => this.huntsBelow(f);
    b.pbFindsDivers = findsDivers;
    b.pbFieldTimes = (f, foe, move) => this.damageFactor(f, foe, move);   // (the computer knows it: patch 77)
    b.pbPaceAt = (f, x, y) => {   // (and how fast one gets on there, of its speed; 0: it cannot stand there)
      const traits = traitsOf(f), kind = this.grid.gone ? GROUND.LAND : this.grid.at(x, y);
      return traits.flies ? 1 : this.mayStand(f, traits, kind, x, y) ? 1 + this.paceChange(traits, kind) : 0;
    };
    // One that comes at its foe from below (patch 77, ambush.js): its way there, staying below, the water over it, and out.
    b.pbWayRound = (f, foe, move, wants) => this.wayRound(f, foe, move, wants);
    b.pbStaysUnder = (f, ticks) => { const { dive } = this.stateOf(f); if (dive) Object.assign(dive, { owner: null, until: Math.max(dive.until, b.tick + ticks) }); };
    b.pbBoils = f => {   // (bubbles come up over it here and there: small rings and drops)
      const angle = Math.random() * Math.PI * 2, out = Math.sqrt(Math.random()) * f.radius;
      if (b.tick % 2) this.liquid?.sink(f.x + Math.cos(angle) * out, f.y + Math.sin(angle) * out * 0.6, 1.5);
    };
    b.pbBurstsOut = f => this.endDive(f, this.stateOf(f), true);
    b.pbShockLake = (x, y, power) => this.liquid?.shock(x, y, power);
    // Fire on grass (or a deck's planks) is the engine's (patch 57-elements, blaze.js); what has burnt is scorched earth from then on, under its ash.
    b.pbGrowsAt = (x, y) => !this.grid.gone && BURNS.has(this.grid.at(x, y));
    b.pbBurnt = ({ x, y, r }) => {
      const reach = r * ASH_COVERS;
      for (const ground of BURNS) this.grid.replaceIn(x, y, reach, ground, GROUND.SCORCHED);
      this.markDirty({ x0: x - reach, y0: y - reach, x1: x + reach, y1: y + reach });
    };
    const after = (name, then) => {
      const original = b[name];
      if (typeof original === 'function') b[name] = (x, y, r, ...rest) => { const out = original.call(b, x, y, r, ...rest); if (!this.below?.isOn) then(x, y, r || 0); return out; };
    };
    const wet = b.wet;
    if (typeof wet === 'function') b.wet = (x, y, ...rest) => (isLiquid(this.grid.at(x, y)) ? undefined : wet.call(b, x, y, ...rest));   // (no puddle on a lake)
    after('frost', (x, y, r) => this.touchGround(x, y, Math.max(12, r * 1.6), 'ice'));
    after('wet', (x, y, r) => this.touchGround(x, y, Math.max(12, r * 1.6), 'water'));
    after('fireAt', (x, y, r) => this.touchGround(x, y, Math.max(10, r), 'fire'));
    if (this.ice) after('impactAt', (x, y, r) => b.actor?.lastMove?.type !== 'ice' && this.strikeIce(x, y, r, r * POWER_PER_PX));
    if (this.boulders) after('impactAt', (x, y, r) => r >= RULES.boulderSmashImpactPx && this.smashBouldersNear(x, y, r));
    if (this.liquid) after('impactAt', (x, y, r) => {
      if (!this.liquid.isAt(x, y)) return;
      if (this.pool) this.pool.explode(x, y, r, b.actor?.lastMove?.type); else this.liquid.splash(x, y, Math.min(2, r / IMPACT_PER_SPLASH));
    });
  }

  /** A move of a type landing on the floor: Ice freezes water, Fire melts ice and crust, Water cools lava; Fighting, Ground and Rock break boulders. */
  touchGround(x, y, radius, type, thick, source) {
    if (this.below?.isOn) return;   // (the water is over them)
    if (type === 'fire' || type === 'water') this.storm?.clear(x, y, radius);
    if (type === 'ice' && this.ice) {
      if (this.freeze(x, y, radius, thick, source)) this.changeEffects(x, y, radius, type);
    } else if (type === 'ice' || type === 'fire' || type === 'water') {
      const box = type === 'fire' && this.kind !== 'lava' ? this.grid.change(x, y, radius * THAW_SHARE, 'thaw') : this.grid.change(x, y, radius, type);
      if (box) { this.markDirty(box); this.storm?.refresh(box); this.changeEffects(x, y, radius, type); }
      if (type === 'fire' && this.grid.at(x, y) === GROUND.WATER && this.b.tick % STEAM_EVERY_TICKS === 0) this.steam(x, y, radius * 0.6, 3);   // (fire on water hisses)
    }
    if (radius >= STRONG_REACH_PX && this.floor?.erupts?.includes(type)) this.breakFloor(x, y, radius * STRONG_HOLE_SHARE);
    if (this.boulders && (type === 'fighting' || type === 'ground' || type === 'rock')) this.smashBouldersNear(x, y, radius * 0.6);
  }

  /**
   * The water in a circle freezes over, or the ice there grows thicker.
   * @param {number} [thick] see field-ice.js
   * @param {object} [source] the move's use that does it
   * @returns {boolean} whether water froze
   */
  freeze(x, y, radius, thick = FROST_THICK, source = this.b.actor?.action || 'frost') {
    if (!this.ice) return false;
    this.pool?.frost(x, y, radius);
    const box = this.ice.freeze(x, y, radius, thick, source, this.b.tick);
    if (box) this.markDirty(box);
    return !!box?.count;
  }

  /** A blow, or an explosion, lands on ice: thin ice breaks, thicker cracks. */
  strikeIce(x, y, radius, power) {
    for (const hole of this.ice?.strike(x, y, radius, power) || []) this.breakFloor(hole.x, hole.y, hole.radius);
  }

  /** A Pokémon stands on ice a move has made, or has come down on it (landed): too heavy for it, it breaks through. The computer's leaps
   *  off when it is about to, if it cannot swim. */
  standOnIce(f, traits, state, landed) {
    const { ice, b } = this, kg = f.spec?.weight || f.radius * KG_PER_RADIUS;
    if (!ice || traits.flies || traits.runs || state.dive || ice.carries(f.x, f.y, kg)) return;
    if (ice.bear(f.x, f.y, kg, landed)) {
      this.breakFloor(f.x, f.y, Math.max(BREAKS_OUT.least, f.radius));
      return;
    }
    if (ice.wornAt(f.x, f.y) < LEAPS_OFF_AT || traits.swims || f.action || b.tick < (state.hopReadyAt || 0) || isSteered(b, f)) return;
    const firm = this.grid.nearest(f.x, f.y, (kind, x, y) => this.mayStand(f, traits, kind, x, y) && (kind !== GROUND.ICE || ice.carries(x, y, kg)), LANDING_REACH_PX);
    if (!firm) return;
    const { x, y } = f;
    state.hopReadyAt = b.tick + RULES.hopCooldownTicks;
    this.leapTo(f, firm);
    this.breakFloor(x, y, Math.max(BREAKS_OUT.least, f.radius));   // (its push breaks what was left of it)
  }

  /** Ice that moves have left melts. */
  thaw(x, y, radius) {
    const box = this.grid.change(x, y, radius, 'thaw');
    if (!box) return;
    this.markDirty(box);
    this.storm?.refresh(box);
    this.liquid?.press(x, y, radius * 0.6, 0.8);
  }

  /** A heavy blow goes through ice: a hole with water in it, the broken ice thrown up. So it does through a picture arena's planks, and
   *  through its rock to the lava; that floor holds once it has its share of holes. */
  breakFloor(x, y, radius) {
    const { b, floor } = this, ground = this.grid.at(x, y), how = ground === GROUND.ICE ? BREAK.ICE : floor?.breaks?.[ground];
    if (!how) return;
    if (how !== BREAK.ICE) {
      if (this.holes.length >= floor.holes || b.tick < this.nextHoleAt) return;
      radius = Math.min(HOLE_PX[1], Math.max(HOLE_PX[0], radius));
    }
    const box = this.grid.change(x, y, radius, how);
    if (!box) return;
    if (how !== BREAK.ICE) {
      this.nextHoleAt = b.tick + HOLE_GAP_TICKS;
      this.holes.push({ x, y, r: radius, until: floor.closesAfter ? b.tick + floor.closesAfter : Infinity });
    }
    this.pool?.ice.strew(x, y, radius, b.tick);
    this.storm?.refresh(box);
    this.paint(box);
    this.liquid.splash(x, y, Math.min(1.6, radius / IMPACT_PER_SPLASH));
    const [chips, shape, sound] = how === BREAK.PLANKS ? [WOOD_CHIPS, 'shard', 'rock'] : how === BREAK.ROCK ? [ROCK_CHIPS, 'px', 'rock'] : [ICE_CHIPS, 'shard', 'freeze'];
    this.burst(x, y, chips, 14, shape);
    this.sound('ice', sound, 0.6, x);
  }

  /** The lava that came up through a picture arena's rock cools over after a while, or at once under Water or Ice. */
  tickHoles() {
    for (const hole of this.holes.filter(({ until }) => this.b.tick >= until)) {
      this.holes.splice(this.holes.indexOf(hole), 1);
      const box = this.grid.change(hole.x, hole.y, hole.r * 1.5, 'water');
      if (!box) continue;
      this.markDirty(box);
      this.puff(hole.x, hole.y, hole.r, STEAM, 6);
    }
  }

  changeEffects(x, y, radius, type) {
    if (type === 'ice' && this.kind !== 'lava') {
      this.puff(x, y, radius, ICE_CHIPS, 6, 'shard');
      this.sound('ice', 'freeze', 0.5, x);
      return;
    }
    this.steam(x, y, radius, 6);
    this.sound('steam', this.kind === 'lava' && type !== 'fire' ? 'lm17_sizzle' : 'steam', 0.5, x);
  }

  /** Lava bubbles now and then, popping on its surface. */
  tickLava() {
    if (this.kind !== 'lava' || this.b.tick % 6) return;
    const spot = this.sparkles[Math.floor(Math.random() * this.sparkles.length)];
    if (!spot || this.grid.at(spot.x, spot.y) !== GROUND.LAVA) return;
    this.b.fx?.add({ x: spot.x, y: spot.y, life: 18, size: 2, size1: 7, stops: BUBBLE, shape: 'ring', layer: 'ground', width: 1, add: true });
    for (let i = 0; i < 3; i++)
      this.b.fx?.add({ x: spot.x, y: spot.y, z: 1, vx: (Math.random() - 0.5) * 0.8, vy: (Math.random() - 0.5) * 0.4, vz: 1 + Math.random() * 1.5, grav: 0.12,
        life: 18, size: 1.5, stops: BUBBLE, shape: 'px', add: true });
  }

  /** Rock field: a boulder stands in the way of whoever walks into it; a Pokémon thrown into it hard breaks it. */
  pushOutOfBoulders(f) {
    if (f.z > 10) return;
    this.boulders.forEach((rock, index) => {
      if (this.broken.has(index)) return;
      const reach = rock.r * 0.9 + f.radius * 0.3, dx = f.x - rock.x, dy = (f.y - rock.y) * 2;   // (its foot is an ellipse half as deep as wide)
      const distance = Math.hypot(dx, dy) / reach;
      if (distance >= 1 || distance < 0.01) return;
      if (Math.hypot(f.kvx || 0, f.kvy || 0) > BOULDER_BREAK_SPEED) { this.smashBoulder(index); f.kvx *= 0.5; f.kvy *= 0.5; return; }
      f.x = rock.x + dx / distance; f.y = rock.y + dy / 2 / distance;
    });
  }

  /** Rock field: a boulder between a ranged move's user and its target takes the hit and breaks (melee moves go round it). */
  blocksShot(attacker, target, move, opts) {
    if (!attacker || attacker.melee || opts?.dry14 || !(move.power > 0) || (attacker.z > 20 && target.z > 20)) return false;
    const ax = attacker.x, ay = attacker.y, dx = target.x - ax, dy = target.y - ay, length2 = dx * dx + dy * dy || 1;
    const index = this.boulders.findIndex((rock, i) => {
      if (this.broken.has(i)) return false;
      const along = ((rock.x - ax) * dx + (rock.y - ay) * dy) / length2;
      return along > 0.12 && along < 0.88 && Math.hypot(ax + dx * along - rock.x, ay + dy * along - rock.y) < rock.r * 0.8;
    });
    if (index < 0) return false;
    this.smashBoulder(index);
    const rock = this.boulders[index];
    this.b.text?.(rock.x, rock.y - rock.r - 24, 'THE ROCK TOOK THE HIT!', { kind: 'status', color: '#e8c890', life: 60 });
    return true;
  }

  smashBouldersNear(x, y, radius) {
    this.boulders.forEach((rock, index) => { if (!this.broken.has(index) && Math.hypot(x - rock.x, y - rock.y) < radius + rock.r * 0.6) this.smashBoulder(index); });
  }

  smashBoulder(index) {
    const rock = this.boulders[index];
    this.broken.add(index);
    this.burst(rock.x, rock.y - rock.r * 0.4, ROCK_CHIPS, 18, 'px');
    this.b.sfx?.('rock', 0.8, rock.x);
    this.b.shakeAdd?.(0.3);
  }

  /** Chips flying out of something broken, bouncing where they land. */
  burst(x, y, stops, count, shape) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2, speed = 1 + Math.random() * 2.6;
      this.b.fx?.add({ x, y, z: 6, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed * 0.6, vz: 1.5 + Math.random() * 3,
        grav: 0.22, bounce: 0.3, life: 40 + Math.floor(Math.random() * 40), size: 2 + Math.random() * 2, stops, shape, rot: angle, vrot: 0.2, add: false });
    }
  }

  /** Water boiling away in a circle. */
  steam(x, y, radius, count) {
    if (this.pool) this.pool.steam(x, y, radius); else this.puff(x, y, radius, STEAM, count);
  }

  /** A few particles rising in a circle: steam, ice chips. */
  puff(x, y, radius, stops, count, shape = 'pxpuff') {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2, reach = Math.random() * radius;
      this.b.fx?.add({ x: x + Math.cos(angle) * reach, y: y + Math.sin(angle) * reach * 0.6, vx: (Math.random() - 0.5) * 0.4, vy: -0.3 - Math.random() * 0.5,
        life: 30 + Math.floor(Math.random() * 20), size: 3, size1: shape === 'pxpuff' ? 11 : 0.5, stops, shape, add: false });
    }
  }

  sound(group, name, volume, x) {
    if (this.b.tick - (this.soundAt[group] ?? -1e9) < SOUND_GAP_TICKS) return;
    this.soundAt[group] = this.b.tick;
    this.b.sfx?.(name, volume, x);
  }

  markDirty({ x0, y0, x1, y1 }) {
    const high = this.grid.height / BANDS;
    for (let band = Math.max(0, Math.floor(y0 / high)); band < BANDS && band * high < y1; band++) {
      let grown = { x0, y0: Math.max(y0, band * high), x1, y1: Math.min(y1, (band + 1) * high) };
      this.dirty[band] = this.dirty[band].filter(other => {
        const both = unionBox(grown, other);
        if (costOf(both) > costOf(grown) + costOf(other)) return true;
        grown = both;
        return false;
      });
      this.dirty[band].push(grown);
    }
  }

  status() {
    if (this.grid.gone) return null;
    if (this.floor) return { kind: this.kind, icon: this.floor.icon, label: this.floor.label, seconds: null, color: this.floor.color, help: this.floor.help };
    const { icon, name, color, help } = this.shown;
    if (this.below?.isOn) return { kind: this.kind, icon: '🫧', label: 'Dưới nước', seconds: null, color, help };
    return { kind: this.kind, icon, label: name, seconds: null, color, help };
  }
}

/**
 * Lays a field over a battle and runs its rules.
 * @param {object} b the engine's battle, made on FIELD_ARENA, or on the floor's arena
 * @param {'water'|'ice'|'lava'|'rock'|'grass'|'pool'|'stone'} kind
 * @param {import('/offline/js/arena-floor.js').ArenaFloor} [floor] a picture arena's own floor
 * @returns {{ tick: () => void, turn: (turned: (spot: { x: number, y: number }) => { x: number, y: number }) => void,
 *   status: () => ({ kind: string, icon: string, label: string, seconds: null, color: string, help: string }), isChanging: boolean,
 *   openAtOnce?: () => void }}
 *   tick: once per engine tick, before it steps; turn: the arena has just turned; status: the field for the tag over the arena;
 *   isChanging: one field is giving way to another, the arena is not to be turned; openAtOnce: of an arena of two fields, its second one
 */
export function installField(b, kind, floor) {
  const field = kind === 'pool' ? new FieldChange(b, (stage, made) => new BattleField(b, stage, null, made)) : new BattleField(b, kind, floor);
  b.pbStrewField?.(kind);   // (what stands on it, engine patch 82-arena-things: only now is it known where its water and lava are)
  return { tick: () => field.tick(), turn: turned => field.turn(turned), status: () => field.status(), get isChanging() { return !!field.isChanging; }, openAtOnce: field.openAtOnce && (() => field.openAtOnce()) };
}
