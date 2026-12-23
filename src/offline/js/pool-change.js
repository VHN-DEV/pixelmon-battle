// The water arena is two fields, as in the Pokémon Arena 2D trailer (Big Kid Nation): a battle begins on its grass pitch (pool-pitch.js),
// and once a side has lost half its team (or at once, when each side has one Pokémon) the pitch opens and the battle goes on in the pool
// under it (pool.js). This keeps the one field, makes the other beforehand, and runs the change: the battle stands still meanwhile
// (engine patch 48-field-change), whoever is still up goes to its trainer and leaps back in once the water is there, the camera follows,
// the announcer's lines, the sounds. What is seen of it is pool-opening.js's. Used by field.js, installField.
import { GROUND } from '/offline/js/field-grid.js';
import { makePool } from '/offline/js/pool.js';
import { OPENING, paintOpening, pitchPicture, PoolOpening } from '/offline/js/pool-opening.js';
import { keyed } from '/offline/js/pool-pixels.js';
import { teamsOf } from '/offline/js/pool-stage.js';

/** The pool is made on the side, so many ms a tick: before the battle has begun, and during it. */
const MAKING_MS = { before: 10, during: 3 };
/** The moves going on when the field is to change have so long to end by themselves, ticks. */
const WAIT_TICKS = 240;
/** Without the page's send-out show the first Pokémon come out at this tick. */
const FIRST_SEND_OUT_TICK = 50;
/** Those still up leap back in; the battle's own signs and camera are back; and it goes on, once they have landed: ticks into the change. */
const BACK = 462;
const SIGNS_BACK = 494;
const GOES_ON = 508;
/** Where they wait, on their trainers' stands: so far from the edge over the pool, part of the arena's length, and how far apart two are, part
 *  of the stand's width. */
const STAND = { inside: 0.02, apart: 0.63 };
/** They get there in so many ticks at most, and walk at least so fast, px a tick; one in the air flies back in so many. */
const WALK = { ticks: 140, back: 60, least: 2.4 };
/** One that cannot walk (asleep, frozen) is taken off in the dark and is back when the lights come on: it fades over so many ticks. */
const TAKEN = { from: 84, back: OPENING.swap + 6, ticks: 24 };
/** The camera: how close, beside a view of the whole arena, by the change's ticks; that view's share of the screen; how fast it follows. */
const CAMERA = {
  zooms: [[84, 1], [132, 1.38], [168, 1.38], [228, 1.62], [258, 1.62], [324, 1.33], [366, 1.2], [402, 1.12], [460, 1]],
  whole: { width: 1.22, height: 1.3 }, below: 0.02, zoomEase: 0.1, ease: 0.12,
};
/** The battle's own signs fade over so many ticks. */
const SIGNS_FADE = 15;
/** The announcer's lines, as in the trailer: when they show, how low on the arena, their letters' height, part of its width and px at most. */
const LINES = [{ from: 0, to: 66, text: "It's time for a field change!" }, { from: 318, to: 474, text: 'Are you ready for a water battle?' }];
const LINE = { at: 0.86, size: 1 / 21, most: 62, fade: 6, font: 'Rubik' };

/** What is heard when: [tick, sound, volume, rate], and what goes on for a while: [from, to, sound, volume]. */
const SOUNDS = [
  ...Array.from({ length: 6 }, (_, i) => [OPENING.lightsOut + i * 8, 'og11ma_lock', 0.5, 0.8 - i * 0.03]),
  ...Array.from({ length: 4 }, (_, i) => [OPENING.latches + i * 9, 'nm3arch_clank', 0.5, 1.25 + i * 0.06]),
  [OPENING.steam, 'dbk_steam_boom', 0.6, 1.1], [OPENING.slide, 'og11_slide_collapse', 0.45, 0.8], [OPENING.apart - 4, 'nm3arch_clank', 0.8, 0.6],
  [OPENING.water, 'dbv4b_surf_heave', 0.8, 1], [OPENING.meet, 'dbmb_wave_slam', 0.8, 1],
  [OPENING.lightsOn, 'og11ma_lock', 0.6, 1.1], [OPENING.lightsOn + 12, 'og11ma_lock', 0.6, 1.2],
];
const NOISES = [[OPENING.steam, OPENING.apart, 'd18a_gas_hiss', 0.35], [OPENING.slide, OPENING.apart, 'og11_rumble_loop', 0.7], [OPENING.water, OPENING.full + 20, 'water_loop', 0.7]];
const CHEERS = [[4, 0.6], [OPENING.water, 0.7], [OPENING.lightsOn + 8, 1]];

const clamp01 = t => Math.min(1, Math.max(0, t));

/** Everything the change needs, made in steps. */
function* makeAll(b, plan) {
  const made = yield* makePool(b, plan);
  return { ...made, scenery: yield* paintOpening(plan, made.pictures) };
}

/** What moves have left on the pitch goes with it: marks, puddles, frost, spikes and webs. */
function clearPitch(b, grid) {
  const { decals } = b, marks = new Uint32Array(decals.img.data.buffer), width = Math.min(decals.W, grid.width), height = Math.min(decals.H, grid.height);
  for (let row = 0; row < height; row++) for (let column = 0; column < width; column++) if (grid.cells[row * grid.width + column] !== GROUND.LAND) marks[row * decals.W + column] = 0;
  decals.dirty = true;
  for (const list of [b.props?.puddles, b.props?.frost]) if (list) list.length = 0;
  if (b.spikes) b.spikes = [[], []];
  if (b.toxicSpikes) b.toxicSpikes = [null, null];
  for (const webs of [b._b20Web, b._b10dWeb]) webs?.forEach((web, side) => { if (web) { web.life = web.wound = 0; webs[side] = null; } });
}

export class FieldChange {
  /**
   * @param {object} b the engine's battle, just made
   * @param {(kind: 'pitch'|'pool', made?: object) => object} lay lays one of the two fields over the battle (field.js, BattleField)
   */
  constructor(b, lay) {
    this.b = b;
    this.lay = lay;
    this.visual = b.visual;   // (before the pool's marks cut what is drawn on the floor by the last move)
    this.opening = null;
    this.field = lay('pitch');
    this.startMaking();
    b.pbFieldHolds = this.sides.every(mons => mons.length === 1);
    this.heldAt = 0;
  }

  /** The Pokémon of each side. */
  get sides() {
    const teams = teamsOf(this.b);
    return [0, 1].map(side => teams.filter(team => team.side === side).flatMap(({ mons }) => mons));
  }

  get isChanging() {
    return !!(this.b.pbFieldHolds || this.opening);
  }

  status() {
    return this.field.status();
  }

  /** The arena has turned with the phone (never while the field changes). */
  turn(turned) {
    this.field.turn(turned);
    if (this.field.pitch) this.startMaking();
  }

  startMaking() {
    this.making = makeAll(this.b, this.field.pitch.plan);
    this.made = null;
  }

  /** Goes on making the pool for so long. */
  make(ms) {
    for (const until = performance.now() + ms; !this.made && performance.now() < until;) {
      const { done, value } = this.making.next();
      if (done) this.made = value;
    }
  }

  /** Each tick, before the engine steps. */
  tick() {
    const { b, opening } = this;
    if (opening) this.play(opening);
    if (!opening || opening.time > OPENING.swap) this.field.tick();
    if (opening || this.field.pool) return;
    this.make(b.phase === 'fight' ? MAKING_MS.during : MAKING_MS.before);
    if (b.over) { b.pbFieldHolds = false; return; }
    if (!b.pbFieldHolds && this.isDue()) { b.pbFieldHolds = true; this.heldAt = b.tick; }
    if (b.pbFieldHolds && this.isReady()) this.begin();
  }

  /** Whether a side has lost half its team, and has some left. */
  isDue() {
    return this.b.phase === 'fight' && this.sides.some(mons => {
      const fallen = mons.filter(mon => mon.fainted).length;
      return fallen < mons.length && fallen >= Math.max(1, Math.floor(mons.length / 2));
    });
  }

  /** Whether nothing is going on any more: the fallen are back in their balls, nobody is coming out, no move is on. */
  isReady() {
    const { b } = this;
    if (b.phase !== 'fight') return b.pbSendOut ? b.pbSendOut.stage === 'send' : b.tick > FIRST_SEND_OUT_TICK;
    const out = b.fighters.filter(f => f && !f.hidden);
    if (b.cinematic || b.teams.some(({ tr }) => tr.anim === 'throw') || out.some(f => f.fainted || f.megaing || f.appearT > 0 || f.recallT > 0)) return false;
    const busy = out.filter(f => f.action);
    if (busy.length && b.tick - this.heldAt < WAIT_TICKS) return false;
    for (const f of busy) b.abort(f);
    return true;
  }

  // ---------- the change ----------

  begin() {
    const { b, field, visual } = this, { plan } = field.pitch;
    this.make(Infinity);
    for (const fire of field.b.pbBlaze?.fires || []) field.b.pbBlaze.end(fire);
    if (field.dirty) field.repaint();
    const pitch = pitchPicture(b, plan);
    this.next = this.lay('pool', this.made);
    this.next.grid.gone = true;   // (its rules wait until its water is there)
    clearPitch(b, field.grid);
    const opening = (this.opening = new PoolOpening(this.next.pool, this.next.liquid, this.made.scenery, pitch));
    this.shown = [
      visual.call(b, { layer: 'ground', owner: 'arena', draw: (context, frame) => opening.draw(context, frame) }),
      visual.call(b, { layer: 'top', owner: 'arena', draw: context => opening.drawDark(context) }),
    ];
    b.noBars19 = true;   // (the engine's signs fade without its film bars)
    b.pbFieldCamera = area => this.moveCamera(area);
    b.pbFieldOverlay = (context, layout, area) => this.drawLine(context, area);
    const out = (this.out = b.fighters.filter(f => f && !f.hidden && !f.fainted));
    this.helpless = out.filter(f => f.status === 'slp' || f.frozen > 0);   // (the engine keeps them still: no action, a frozen one's would never end)
    for (const f of out) {
      f.kvx = f.kvy = 0;
      if (this.helpless.includes(f)) continue;
      const beside = out.filter(({ side }) => side === f.side), across = 0.5 + (beside.indexOf(f) - (beside.length - 1) / 2) * STAND.apart, inside = STAND.inside * plan.long;
      const { x0, y0, x1, y1 } = plan.stands[f.side], spot = plan.height > plan.width
        ? { x: x0 + (x1 - x0) * across, y: f.side ? y1 - inside : y0 + inside } : { x: f.side ? x0 + inside : x1 - inside, y: y0 + (y1 - y0) * across };
      Object.assign(f, { action: this.goAndComeBack(f, spot), actionIsMove: true, actionSerial: (f.actionSerial || 0) + 1 });
    }
  }

  play(opening) {
    const { b, next } = this, { time } = opening;
    for (const [at, name, volume, rate] of SOUNDS) if (time === at) b.sfx?.(name, volume, b.W / 2, rate);
    for (const [from, to, name, volume] of NOISES) { if (time === from) b.loopStart?.('field-' + name, name, volume, b.W / 2); if (time === to) b.loopStop?.('field-' + name); }
    for (const [at, much] of CHEERS) if (time === at) b.cheer?.(much);
    opening.tick();
    if (time < SIGNS_BACK) b.cut = { k: clamp01(Math.min(time, SIGNS_BACK - time) / SIGNS_FADE) };
    for (const f of this.helpless) this.take(f, time);
    if (time === OPENING.swap) this.swap(next);
    if (time === SIGNS_BACK) { b.noBars19 = false; b.cut = b.pbFieldCamera = b.pbFieldOverlay = null; }
    if (time >= GOES_ON && !this.out.some(f => f.action)) b.pbFieldHolds = false;
    if (time < OPENING.over || b.pbFieldHolds) return;
    for (const visual of this.shown) visual.dead = true;
    this.opening = this.made = this.making = null;
  }

  /** The pool takes the pitch's place, its rules too. */
  swap(next) {
    next.pool.showFloor();
    this.field.grid.gone = true;
    next.grid.gone = false;
    next.liquid.quake = 0;
    this.field = next;
  }

  /** Opens the pool without the scene, before anyone is out: for its picture (tools/maps/shoot-maps.js) and for tests. */
  openAtOnce() {
    this.make(Infinity);
    this.swap(this.lay('pool', this.made));
    this.b.pbFieldHolds = false;
  }

  // ---------- those still up ----------

  /** Its action while the field changes: to its trainer's stand, there until the water is in, then back onto its ball or into the water: a leap,
   *  or, in the air, a flight. */
  *goAndComeBack(f, spot) {
    const { b, opening } = this;
    yield* this.go(f, spot, WALK.ticks);
    while (opening.time < BACK) { f.face(Math.atan2(b.H / 2 - f.y, b.W / 2 - f.x)); f.moveAnim(false); yield; }
    if (f.flying) return yield* this.go(f, this.placeOf(f), WALK.back);
    this.next.leapTo(f, this.placeOf(f));
    do yield; while (f.vz && f.z > 0);
  }

  /** It walks (or flies) to a spot in so many ticks at most. */
  *go(f, spot, ticks) {
    const speed = Math.max(WALK.least, Math.hypot(spot.x - f.x, spot.y - f.y) / ticks);
    for (let left = Infinity; left > speed;) {
      const dx = spot.x - f.x, dy = spot.y - f.y;
      left = Math.hypot(dx, dy) || 1;
      f.x += (dx / left) * Math.min(speed, left);
      f.y += (dy / left) * Math.min(speed, left);
      f.ghost = true;   // (nothing left flying about hits it)
      f.face(Math.atan2(dy, dx));
      f.moveAnim(true, Math.min(2.6, 0.6 + speed * 0.5));
      yield;
    }
  }

  /** Where one of those out is in the pool: on its trainer's ball, or in the water beside it. */
  placeOf(f) {
    const team = teamsOf(this.b).find(({ mons }) => mons.includes(f));
    this.next.pool.placeFor(team, f);
    return team.spawn;
  }

  /** One that cannot walk fades out in the dark, and in again at its place in the pool. */
  take(f, time) {
    if (time === TAKEN.from + TAKEN.ticks) Object.assign(f, this.placeOf(f));
    f.alpha = time < TAKEN.back ? 1 - clamp01((time - TAKEN.from) / TAKEN.ticks) : clamp01((time - TAKEN.back) / TAKEN.ticks);
  }

  // ---------- the camera and the lines ----------

  /** @param {{ w: number, h: number }} area the arena's part of the canvas, px */
  moveCamera(area) {
    const { b } = this, { cam, W, H } = b, { whole, zooms, below, zoomEase, ease } = CAMERA;
    const zoom = Math.min(area.w / (W * whole.width), area.h / (H * whole.height)) * keyed(zooms, this.opening.time);
    cam.zoom *= Math.exp(Math.log(zoom / cam.zoom) * zoomEase);
    cam.x += (W / 2 - cam.x) * ease;
    cam.y += (H * (0.5 + below) - cam.y) * ease;
    Object.assign(cam, { z: cam.zoom, ox: 0, oy: 0, vzf: 1, vdx: 0, vdy: 0, trauma: 0 });
    b.camSnap = false;
    return true;
  }

  /** The announcer's line now. context: in px of the canvas. */
  drawLine(context, area) {
    const { time } = this.opening, line = LINES.find(({ from, to }) => time >= from && time < to);
    if (!line) return;
    const size = Math.min(LINE.most, area.w * LINE.size);
    context.save();
    context.globalAlpha = Math.min(1, (time - line.from + 1) / LINE.fade, (line.to - time) / LINE.fade);
    Object.assign(context, { font: `800 ${size}px ${LINE.font}`, textAlign: 'center', textBaseline: 'middle', lineJoin: 'round', lineWidth: size * 0.2, strokeStyle: '#0b0d16', fillStyle: '#ffffff' });
    const y = area.y + area.h * LINE.at;
    context.strokeText(line.text, area.cx, y);
    context.fillText(line.text, area.cx, y);
    context.restore();
  }
}
