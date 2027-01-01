// Summoning rings: Hoopa's golden rings (not the move Hyperspace Hole, which hits through one), as in the movie "Hoopa and the Clash
// of Ages". One button; the rings do what the moment needs (ringPlan), as Arceus's Multitype picks its type:
//  - redirect: an attack flying at Hoopa goes into a ring before it and comes out of another at its user's back, onto its user. This has a
//    wait of its own: a summon does not stand in its way, and a foe that has met it once is careful with such attacks (engine patch 77);
//  - rescue (Doubles, Tag team): an ally an attack is coming at drops through a ring and comes out of another behind Hoopa;
//  - send off: a foe that has come close falls through a ring and comes out of another far away: Hoopa fights from afar;
//  - banish (Hoopa Unbound only, a while after it comes out, then once in a long while): a ring opens behind the foe and pulls it
//    through, out of the battle for good, as Lugia is sent back to the sea in the movie (it counts as knocked out by Hoopa);
//  - summon: a legendary picked at random comes through a ring and fights beside Hoopa for a while (SUMMON_STAY_TICKS), up to three
//    of them at once (POSTS), each at a post of its own round Hoopa, which it follows; each of its moves Hoopa sends into a ring
//    before it and out of another behind the foe; then it backs into a ring and is gone. Under Hoopa's control it fights weaker than
//    it does on its own (SUMMON_POWER).
// Hoopa itself never goes through its rings: in the movie it cannot.
// Used by main.js: the keys whose sprites a battle with Hoopa loads, and tickRings (what the button would do, and does once pressed;
// a bot's choice). Depends on the engine's battle object (visual, fx, text, sfx, abort, threats, beams, hit, down; a move's own run, which
// hits through b.hit) and on its fighter class, reached through Hoopa's own fighter since engine.bundle.js does not export it.

import { watchDrawing } from '/view3d/recorder.js';

/** The legendaries Hoopa Unbound calls through its rings in the movie (roster keys). */
export const SUMMON_KEYS = ['groudon', 'kyogre', 'rayquaza', 'lugia', 'dialga', 'palkia', 'giratina', 'regigigas', 'latios', 'latias', 'kyurem', 'reshiram', 'zekrom'];

/** A summoned legendary's Attack and Sp. Atk against its own: under Hoopa's control it is weaker. */
const SUMMON_POWER = 0.4;
const SUMMON_STAY_TICKS = 1800;   // (30 s; the engine runs 60 ticks a second)
const SUMMON_PAUSE_TICKS = 240;   // (between two of its moves)
/** Where the summoned stand, one each: how far on the side of Hoopa away from the foe, and down the screen. None right before Hoopa or the
 * foe, which a giant would hide. */
const POSTS = [[.1, -1.1], [1.2, -.3], [1, .6]];
/** How many can be out at once. */
export const MOST_SUMMONS = POSTS.length;

/** Ticks the rings rest after each use, counted from its end (a summon's: once the legendary has stepped out); after sending an attack back
 * only for the next one. */
const RING_REST_TICKS = { summon: 360, redirect: 480, rescue: 600, sendOff: 120, banish: 1500 };
/** Banishing: not before Hoopa has been out this long, nor again before this long. */
const BANISH_WAIT_TICKS = 2700;
const BANISH_REST_TICKS = 5400;
/** Sending a foe off: one that is so near, px between their edges; how far from Hoopa it comes out; and not again before this long. */
const SEND_OFF = { near: 100, far: 300, rest: 600 };
/** It opens its rings for an attack so many ticks after that has begun: the quickest arrive a moment later. */
const SEEN_TICKS = 10;
/** What goes through rings, besides the engine's shots (patch 38: PB_SHOTS) and beams; and which of those does not: it falls from the sky, grips
 * from afar or is everywhere at once. */
export const FLIES_TOO = new Set(['Armor Cannon', 'Diamond Storm', 'Dragon Darts', 'Electro Ball', 'Electro Shot', 'Flower Trick', 'Freezing Glare', 'Fusion Flare', 'Glacial Lance', 'Gust', 'Hidden Power', 'Ice Shard', 'Incinerate', 'Luster Purge', 'Magical Leaf', 'Magnet Bomb', 'Mist Ball', 'Mystical Power', 'Ominous Wind', 'Overheat', 'Pollen Puff', 'Psycho Boost', 'Rock Throw', 'Shock Wave', 'Silver Wind', 'Smack Down', 'Snipe Shot', 'Sonic Boom', 'Tachyon Cutter', 'Venoshock', 'Water Shuriken', 'Weather Ball', 'Zap Cannon']);
const FLIES_NOT = new Set(['Doom Desire', 'Eruption', 'Extrasensory', 'Psychic', 'Roar of Time', 'Thunder', 'Water Spout']);
/** How far past Hoopa what an attack draws still goes through the ring, px. */
const PORTAL_ROOM = 110;
/** How hard what comes back pushes its user, towards Hoopa: this part of what it would push Hoopa. */
const SENT_BACK_PUSH = .15;
const HOOPA_UNBOUND_DEX = '0720-0001';

/** Each use's word on the button and over Hoopa. */
export const RING_USES = { summon: 'Triệu hồi', redirect: 'Phản đòn', rescue: 'Cứu đồng đội', sendOff: 'Đẩy ra xa', banish: 'Trục xuất' };

/** The mechanic's name and its description for the button and the team editor. */
export const SUMMONING_RINGS = {
  name: 'Vòng triệu hồi',
  desc: `Một nút, Hoopa tự dùng vòng vàng (cổng không gian) theo tình huống, như trong phim Hoopa and the Clash of Ages. Chiêu bắn xa đang bay tới Hoopa: chui vào vòng trước mặt Hoopa rồi ra từ vòng sau lưng kẻ tấn công, đánh trúng chính nó bằng sức của nó (${RING_REST_TICKS.redirect / 60} giây một lần, không phải chờ lượt triệu hồi). Đồng đội sắp trúng đòn (đấu đôi): kéo qua vòng về sau lưng Hoopa. Đối thủ áp sát: rơi qua vòng rồi hiện ra ở chỗ xa, không mất máu (${SEND_OFF.rest / 60} giây một lần). Hoopa Unbound: trục xuất đối thủ qua vòng, đối thủ mất hẳn Pokémon đó (chỉ khi Hoopa đã ở trên sân ${BANISH_WAIT_TICKS / 60} giây, hồi ${BANISH_REST_TICKS / 60} giây). Còn lại: gọi một Pokémon huyền thoại ngẫu nhiên ở lại đánh cùng Hoopa ${SUMMON_STAY_TICKS / 60} giây, tối đa ${MOST_SUMMONS} Pokémon cùng lúc; chiêu của nó đi vào một vòng nhỏ và ra từ vòng sau lưng đối thủ. Nó chỉ còn ${Math.round(SUMMON_POWER * 100)}% sức tấn công. Hồi ${RING_REST_TICKS.summon / 60} giây sau mỗi lần gọi, ${RING_REST_TICKS.sendOff / 60}–${RING_REST_TICKS.banish / 60} giây sau các cách khác. Hoopa không tự đi qua vòng được.`,
};

const RING_OPEN_TICKS = 16;
const MAX_ATTACK_TICKS = 300;   // (a move still running by then is cut short)
const POST_GAP_PX = 30;         // (between Hoopa and one at its post, besides their own sizes)
const SUMMON_HP = 1e6;          // (a summon never faints: recoil from its move would count a knock-out for Hoopa's side)
const SPARK_STOPS = [[0, [255, 255, 255], 1], [.4, [255, 220, 110], 1], [1, [255, 170, 40], 0]];

const angleTo = (a, c) => Math.atan2(c.y - a.y, c.x - a.x);
const canStrike = f => !!f && !f.fainted && !f.hidden;
const rgbOf = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
/** The box round a box seen through a matrix. */
const boxThrough = (m, [left, top, right, bottom]) => {
  const xs = [], ys = [];
  for (const [x, y] of [[left, top], [right, top], [left, bottom], [right, bottom]]) { xs.push(m.a * x + m.c * y + m.e); ys.push(m.b * x + m.d * y + m.f); }
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
};
const inBounds = (b, x, y) => ({ x: Math.min(b.bounds.maxX - 20, Math.max(b.bounds.minX + 20, x)), y: Math.min(b.bounds.maxY - 10, Math.max(b.bounds.minY + 10, y)) });
// A ring is as big as what goes through it (its radius here):
/** a fighter: a little taller than its body */
const ringSize = f => Math.min(120, Math.max(10, (f.bodyH || 30) * .55));
/** a ball (a projectile of radius r): a rim around it */
const ballRingSize = r => r * 1.4 + 3;
/** a move whose size is not known (a beam, or a ball not yet out): by its power */
const moveRingSize = move => Math.min(30, Math.max(10, 8 + (move?.power || 60) * .1));
/** Ticks of nothing (a fighter held still while the rings work), as an action. */
const holdFor = ticks => (function* () { for (let i = 0; i < ticks; i++) yield; })();
function hold(f, ticks, pose = 'Idle') {
  f.action = holdFor(ticks); f.actionIsMove = false; f.actionSerial = (f.actionSerial || 0) + 1;
  f.play?.(pose, { loop: true });   // (the engine plays Idle for a pose the sprite lacks)
}

/**
 * One engine tick of a Hoopa's rings: what a press would do now (rg.plan: ringPlan), and a use asked for (your press, or a bot's: at
 * once to turn an attack back, save an ally or banish; a summon once the rings are ready, at once at level 5 … 4 s later at 1) starts
 * once Hoopa can act and the rings have rested. A summon's legendary: at random, not one out.
 * @param {object} b the engine's battle
 * @param {object} hoopa Hoopa's fighter
 * @param {object} rg its rings' state (newRings)
 * @param {{ summons: object[], foe: object, isOnItsOwn: boolean, typeColor: (type: string) => string, isShot: (move: object) => boolean }} opts
 *   summons: the legendaries it can call (their specs, their sprites loaded); foe: the one it faces, or null; typeColor: a type's colour
 *   ('#rrggbb'); isShot: the engine's own
 */
export function tickRings(b, hoopa, rg, { summons, foe, isOnItsOwn, typeColor, isShot }) {
  rg.allies = rg.allies.filter(({ isGone }) => !isGone);
  if (rg.use?.done) {
    const rest = RING_REST_TICKS[rg.use.kind];
    if (rg.use.kind === 'redirect') rg.redirectAt = b.tick + rest; else Object.assign(rg, { rest, readyAt: b.tick + rest });
    rg.use = null;
  }
  if (hoopa.fainted || !b.fighters.includes(hoopa)) { rg.want = false; rg.plan = null; rg.outSince = null; return; }
  if (b.frame < b.fightStart) return;
  rg.outSince ??= b.tick;
  const out = new Set([...b.fighters, ...rg.allies.map(({ ally }) => ally)].map(f => f?.spec?.dex));
  const pool = rg.allies.length < MOST_SUMMONS ? summons.filter(({ dex }) => !out.has(dex)) : [];
  const goesThrough = move => move.power > 0 && b.typeEff(move.type, hoopa.types) > 0 && !FLIES_NOT.has(move.name) && (isShot(move) || move.beam || FLIES_TOO.has(move.name));
  hoopa.pbSendsBack = rg.hasSentBack && !rg.use && b.tick >= rg.redirectAt ? goesThrough : null;   // (what its foe had better not use: engine patch 77)
  rg.plan = rg.use ? null : ringPlan(b, hoopa, rg, foe, pool.length > 0, goesThrough);
  const isDue = { redirect: plan => b.tick >= plan.attack.began + SEEN_TICKS, summon: () => b.tick >= rg.readyAt + 60 * (5 - rg.level) };
  if (isOnItsOwn) rg.want = !!rg.plan && ringsAreReady(b, rg) && (isDue[rg.plan.use]?.(rg.plan) ?? true);
  if (!rg.want || !rg.plan || hoopa.hidden || hoopa.action || hoopa.megaing || b.cinematic || !ringsAreReady(b, rg)) return;
  if (rg.plan.use === 'banish') rg.banishAt = b.tick + BANISH_REST_TICKS;
  if (rg.plan.use === 'sendOff') rg.sendOffAt = b.tick + SEND_OFF.rest;
  if (rg.plan.use === 'redirect') rg.hasSentBack = true;
  rg.want = false;
  rg.use = startRingUse(b, hoopa, rg, pool[Math.floor(Math.random() * pool.length)], typeColor);
}

/** Whether what the rings would do now need not wait: an attack goes back while they rest from a summon too. */
export const ringsAreReady = (b, rg) => rg.plan?.use === 'redirect' || b.tick >= rg.readyAt;

/** A Hoopa's rings before the battle. @param {number} level a bot's (1-5) */
export const newRings = level => ({ level, readyAt: 0, rest: 1, want: false, use: null, allies: [], plan: null, outSince: null, banishAt: 0, sendOffAt: 0, redirectAt: 0, hasSentBack: false });

/**
 * What Hoopa's rings would do now (the button shows it; a bot's press does it), or null.
 * @param {object} b the engine's battle
 * @param {object} hoopa Hoopa's fighter
 * @param {object} rg its rings' state (outSince: the tick it came out; banishAt, sendOffAt, redirectAt: when it may banish, send a foe off or
 *   an attack back again)
 * @param {object} foe the foe it faces, or null
 * @param {boolean} canSummon whether there is a legendary to call
 * @param {(move: object) => boolean} goesThrough whether an attack can go through rings
 * @returns {{ use: string, foe?: object, attack?: object, ally?: object } | null}
 */
function ringPlan(b, hoopa, rg, foe, canSummon, goesThrough) {
  const attack = b.tick >= rg.redirectAt && b.pbAttackOn(hoopa);
  if (attack && canStrike(attack.user) && goesThrough(attack.move)) return { use: 'redirect', attack };
  const flying = t => t.kind === 'proj' ? Number.isFinite(t.obj?.x) : b.beams.some(bm => bm.owner === t.owner && bm.alive && !bm.hit);
  const live = t => (t.kind === 'proj' || t.kind === 'beam') && b.tick - t.t0 < 60 && t.owner && t.owner.side !== hoopa.side && t.owner.action && canStrike(t.owner) && t.owner.lastMove?.power > 0 && flying(t);
  const ally = b.fighters.find(x => x && x !== hoopa && x.side === hoopa.side && canStrike(x) && b.threats.some(t => t.target === x && live(t)));
  if (ally) return { use: 'rescue', ally };
  if (!foe) return null;
  const banishable = hoopa.spec?.dex === HOOPA_UNBOUND_DEX && rg.outSince != null && b.tick - rg.outSince >= BANISH_WAIT_TICKS && b.tick >= (rg.banishAt ?? 0);
  if (banishable) return { use: 'banish', foe };
  // (not out of the middle of a move of its own; and a legendary beside Hoopa goes first)
  const isNear = canStrike(foe) && !(foe.action && foe.actionIsMove) && Math.hypot(foe.x - hoopa.x, foe.y - hoopa.y) - foe.radius - hoopa.radius < SEND_OFF.near;
  if (isNear && b.tick >= rg.sendOffAt && (rg.allies.length || !canSummon)) return { use: 'sendOff', foe };
  return canSummon ? { use: 'summon', foe } : null;
}

/**
 * Uses Hoopa's rings as their plan says (ringPlan). spec: the legendary to call, for a summon.
 * @returns {{ kind: string, label: string, done: boolean }} the use, done once the rings are free again
 */
function startRingUse(b, hoopa, rg, spec, typeColor) {
  const { plan } = rg;
  b.text?.(hoopa.x, hoopa.y - (hoopa.bodyH || 30) - 12, `${RING_USES[plan.use]}!`, { kind: 'status', color: '#ffe6a0', life: 50 });
  b.sfx?.('og11ma_glint', .6, hoopa.x, .6);
  if (plan.use === 'summon') return startSummon(b, hoopa, rg, spec, typeColor);
  const use = { kind: plan.use, label: RING_USES[plan.use], done: false };
  const life = { redirect: () => redirect(b, hoopa, plan.attack), rescue: () => rescue(b, hoopa, plan.ally), sendOff: () => sendOff(b, hoopa, plan.foe), banish: () => banish(b, hoopa, plan.foe) }[plan.use]();
  b.visual({ layer: 'top', update: () => { if (b.done || b.over || life.next().done) { life.return(); use.done = true; } return use.done; }, draw: () => {} });
  return use;
}

// ---------- the rings ----------

/** A ring, drawn among the fighters by its foot's y until it is gone: x, y its foot; size its radius; lift: the height of its
 * middle when it floats (null: it stands on the ground); facing: the way things go through it (an angle on the ground); open 0..1. */
function addRing(b, x, y, size, lift = null, facing = 0) {
  const ring = { x, y, size, lift, open: 0, gone: false, t: 0, shownOpen: 0, facing };
  // (its y is no function: the 2.5D view takes one that is for an aura of whoever stands in that row, and draws it on that one's card)
  b.visual({ layer: 'depth', get y() { return ring.y - 1; }, update: () => { ring.t++; sparkle(b, ring); return ring.gone || b.done; }, draw: ctx => drawRing(ctx, b, ring) });
  return ring;
}
/** The middle of a ring's hole. */
const middleOf = ring => ({ x: ring.x, y: ring.lift != null ? ring.y - ring.lift : ring.y - ring.size * .95 });
/** A ring's radius as drawn: it springs open fast and settles (ease-out). */
const drawnRadius = ring => ring.size * (1 - (1 - ring.open) ** 3);
/** How wide a ring is for its height: it stands upright, seen round when things go through it towards or away from the camera, and
 * narrowest when they go across the field. */
const squashOf = facing => Math.max(.42, Math.abs(Math.sin(facing)));

// Golden sparks fly off the hoop while it opens or closes
function sparkle(b, ring) {
  if (ring.open === ring.shownOpen || ring.open <= 0) { ring.shownOpen = ring.open; return; }
  ring.shownOpen = ring.open;
  const r = drawnRadius(ring), mid = { x: ring.x, y: ring.lift != null ? ring.y - ring.lift : ring.y - r * .95 };
  for (let i = 0; i < 2; i++) {
    const a = Math.random() * Math.PI * 2, v = .6 + Math.random() * .8, cos = Math.cos(a) * squashOf(ring.facing);
    b.fx?.add({ x: mid.x + cos * r, y: mid.y + Math.sin(a) * r, vx: cos * v, vy: Math.sin(a) * v, life: 16, size: Math.max(3, ring.size * .16), size1: 0, stops: SPARK_STOPS, shape: 'star', glow: 2, add: true });
  }
}

/** The ring as Hoopa's moves draw theirs (engine patch 07, hoopa-rings.js): golden, its hole a glowing magenta nebula, as in the film. */
function drawRing(ctx, b, ring) {
  const r = drawnRadius(ring);
  b.pbDrawRing(ctx, { x: ring.x, y: ring.lift != null ? ring.y - ring.lift : ring.y - r * .95, r, facing: ring.facing, open: ring.open }, ring.t);
}

/** A burst of energy in `rgb` from `from` to `to` over `ticks` (an attack going into, or out of, a ring of radius `size`). */
function streak(b, from, to, rgb, ticks = 8, count = 3, size = 16) {
  for (let i = 0; i < count; i++) {
    const k = .8 + Math.random() * .4;
    b.fx?.add({ x: from.x, y: from.y, vx: (to.x - from.x) / ticks * k, vy: (to.y - from.y) / ticks * k, life: ticks, size: size * .3, size1: size * .12, stops: [[0, [255, 255, 255], 1], [.4, rgb, 1], [1, rgb, 0]], shape: 'px', glow: 2, add: true });
  }
}

// ---------- summon ----------

/**
 * Opens a ring at a free post and brings a legendary through it to fight beside Hoopa for a while (one of rg.allies until it is gone).
 * @returns {{ kind: 'summon', label: string, ally: object, post: number[], done: boolean, isBusy: boolean, isGone: boolean }} the
 *   summon: its fighter; done: it is out and its ring closed; isBusy: with rings of its own open
 */
function startSummon(b, hoopa, rg, spec, typeColor) {
  const { foe } = rg.plan, ally = summoned(b, hoopa, spec, foe), post = POSTS.find(spot => !rg.allies.some(other => other.post === spot));
  const at = postOf(b, hoopa, ally, post, foe), gate = addRing(b, at.x, at.y, ringSize(ally), null, angleTo(at, foe));
  Object.assign(ally, { x: gate.x, y: gate.y, alpha: 0 });
  ally.face(angleTo(ally, foe));
  const summon = { kind: 'summon', label: ally.name, ally, post, done: false, isBusy: true, isGone: false };
  rg.allies.push(summon);
  (b.pbBeside ??= new Set()).add(ally);   // (the camera shows it too: engine patch 26)
  hoopa.face?.(angleTo(hoopa, gate));
  hold(hoopa, RING_OPEN_TICKS + 6, 'Charge');
  const life = summonLife(b, hoopa, summon, spec, foe, gate, typeColor);
  const finish = () => { life.return(); b.pbBeside.delete(ally); ally.hidden = true; gate.gone = summon.done = summon.isGone = true; return true; };
  // the legendary, drawn among the fighters wherever its moves take it
  b.visual({
    layer: 'depth', y: () => ally.y,
    update: () => {
      if (b.done || b.over) return finish();
      ally.update(); creditHoopa(b, ally, hoopa);
      return life.next().done ? finish() : false;
    },
    draw: ctx => { if (ally.alpha > 0 && !ally.hidden) { ally.drawShadow(ctx); ally.draw(ctx, b.scratch); } },
  });
  return summon;
}

/** A fighter on Hoopa's side, off the field (not one of b.fighters: its moves are run from here). */
function standIn(b, hoopa, spec, foe) {
  const f = new hoopa.constructor(b, spec, hoopa.side);
  return Object.assign(f, { foe, hp: SUMMON_HP, maxHp: SUMMON_HP, hpShown: SUMMON_HP, hpChip: SUMMON_HP, pbTally: hoopa.pbTally, think() {} });   // (pbTally: what it does counts as Hoopa's on the board after the battle)
}
/** A legendary's, weaker under Hoopa. */
function summoned(b, hoopa, spec, foe) {
  const f = standIn(b, hoopa, spec, foe);
  f.st.atk *= SUMMON_POWER; f.st.spa *= SUMMON_POWER;
  return f;
}

// Its life: out of the ring, a move sent through rings every now and then while its time lasts, by Hoopa's side between them (a foe down:
// until the next one comes), then back into a ring
function* summonLife(b, hoopa, summon, spec, foe, gate, typeColor) {
  const { ally } = summon;
  for (let i = 1; i <= RING_OPEN_TICKS; i++) { gate.open = i / RING_OPEN_TICKS; yield; }
  appear(b, ally, gate);
  for (let i = 1; i <= 12; i++) { gate.open = 1 - i / 12; yield; }   // (the ring it came through closes behind it)
  gate.gone = summon.done = true;
  const until = b.tick + SUMMON_STAY_TICKS;
  for (let wait = 0; b.tick < until && !hoopa.fainted && b.fighters.includes(hoopa); wait--) {
    if (!canStrike(foe) || !b.fighters.includes(foe)) foe = b.fighters.find(x => x && x.side !== hoopa.side && canStrike(x)) || foe;
    const move = wait <= 0 && canStrike(foe) && !b.cinematic && readyMove(b, ally, foe);
    summon.isBusy = !!move;
    if (!move) { keepPost(b, hoopa, summon, foe); yield; continue; }
    ally.mvx = ally.mvy = 0;
    yield* warpMove(b, hoopa, ally, spec, move, foe, typeColor);
    wait = SUMMON_PAUSE_TICKS;
  }
  summon.isBusy = true;
  yield* leave(b, ally, foe);
}

/** The place on the floor of one of POSTS, for `ally`. */
function postOf(b, hoopa, ally, [back, down], foe) {
  const away = hoopa.radius + POST_GAP_PX + ally.radius * 1.4;
  return inBounds(b, hoopa.x + (foe.x < hoopa.x ? away : -away) * back, hoopa.y + away * down);
}

// A tick between two of its moves: Hoopa gone from its side, it walks back to its post; there it faces the foe
function keepPost(b, hoopa, summon, foe) {
  const { ally } = summon, post = postOf(b, hoopa, ally, summon.post, foe), off = Math.hypot(post.x - ally.x, post.y - ally.y);
  summon.isWalking = off > (summon.isWalking ? 6 : 50);
  const pace = summon.isWalking ? Math.min(off, off > 200 ? 4 : 2.4) : 0, way = angleTo(ally, post);
  ally.mvx = Math.cos(way) * pace; ally.mvy = Math.sin(way) * pace;
  ally.x += ally.mvx; ally.y += ally.mvy;
  ally.face(pace ? way : angleTo(ally, foe));
  ally.moveAnim(pace > 0, .6 + pace * .5);
}

// The legendary steps out of the ring
function appear(b, ally, ring) {
  ally.alpha = 1; ally.appearT = 16;
  b.text?.(ring.x, ring.y - (ally.bodyH || 30) - 16, `${ally.name}!`, { kind: 'status', color: '#ffd86a', life: 60 });
  b.sfx?.('mega_xy_chime', .5, ring.x, .9);
}

// One of its moves, through Hoopa's rings: a ring opens before it and another behind the foe, and the move comes out of the second.
// A far one (a beam, a ball, a wave) goes in and out as energy, sent from its copy at the far ring that no one sees; a close one (a
// charge, a blow) it makes itself: it goes into the ring and comes out of the other (only Hoopa cannot pass through its rings)
function* warpMove(b, hoopa, ally, spec, move, foe, typeColor) {
  const close = move.cat === 'phys' && (move.range?.[1] ?? 999) <= 180;
  const d = angleTo(ally, foe), body = ally.bodyH || 30, rgb = rgbOf(typeColor(move.type) || '#ffffff');
  const head = ally.pt?.('head') ?? { x: ally.x + Math.cos(d) * ally.radius * .8, y: ally.y - body * .75 };
  const size = close ? ringSize(ally) : moveRingSize(move), lift = close ? null : Math.max(10, ally.y - head.y);
  const reach = close ? ally.radius + size * .6 : Math.abs(head.x - ally.x) + size + 6;
  const near = addRing(b, ally.x + Math.cos(d) * reach, ally.y + 3, size, lift, d);
  const back = foe.radius + size + 14, farAt = inBounds(b, foe.x + Math.cos(d) * back, foe.y + Math.sin(d) * back * .4);
  const far = addRing(b, farAt.x, farAt.y, size, lift, d);
  // its copy: at the far ring, facing back at the foe (a far move's: its mouth at the ring, as the legendary's head is from it)
  const copy = summoned(b, hoopa, spec, foe);
  copy.st = { ...ally.st };
  Object.assign(copy, { x: close ? far.x : far.x + (head.x - ally.x), y: far.y + 1, alpha: 0 });
  copy.face(d + Math.PI);
  const shown = b.visual({ layer: 'depth', y: () => copy.y, update: () => shown.over || b.done, draw: ctx => { if (copy.alpha > 0 && !copy.hidden) { copy.drawShadow(ctx); copy.draw(ctx, b.scratch); } } });
  try {
    b.sfx?.('og11ma_glint', .5, near.x, 1.4);
    for (let i = 1; i <= 8; i++) { near.open = far.open = i / 8; ally.face(d); yield; }
    if (close) for (let i = 1; i <= 8; i++) {   // (into the near ring, out of the far one)
      ally.alpha = 1 - i / 8; ally.sx = ally.sy = 1 - .5 * i / 8; copy.alpha = i / 8; yield;
    }
    else ally.play?.('Attack', { loop: true });
    ally.lastUsed[move.name] = copy.lastUsed[move.name] = b.tick;
    Object.assign(copy, { lastMove: move, actionIsMove: true, actionSerial: (copy.actionSerial || 0) + 1, action: b.pbRunMove(copy, move) });
    for (let i = 0; i < MAX_ATTACK_TICKS && copy.action; i++) {
      const shot = b.camWide;
      copy.update(); creditHoopa(b, copy, hoopa);
      b.camWide = shot;   // (the shot stays on those who fight, whatever this move would show)
      if (!close) {
        const ball = b.threats.find(t => t.owner === copy && t.kind === 'proj' && Number.isFinite(t.obj?.r))?.obj;
        if (ball) near.size = far.size += (ballRingSize(ball.r) - far.size) * .25;   // (the rings fit the ball once it is out)
      }
      if (!close && i % 2 === 0) {   // (its energy pours into the near ring, and out of the far one)
        streak(b, ally.pt?.('head') ?? head, middleOf(near), rgb, 8, 3, near.size);
        streak(b, middleOf(far), { x: (far.x + foe.x) / 2, y: middleOf(far).y }, rgb, 6, 1, far.size);
      }
      yield;
    }
    if (copy.action) b.abort(copy);
    if (close) for (let i = 1; i <= 8; i++) {   // (back the way it came: into the far ring, out of the near one)
      copy.x += (far.x - copy.x) * .35; copy.y += (far.y + 1 - copy.y) * .35; copy.alpha = 1 - i / 8; ally.alpha = i / 8; ally.sx = ally.sy = .5 + .5 * i / 8; yield;
    }
    ally.play?.('Idle', { loop: true });
    for (let i = 1; i <= 8; i++) { near.open = far.open = 1 - i / 8; yield; }
  } finally {
    near.gone = far.gone = shown.over = true;
    ally.alpha = 1; ally.sx = ally.sy = 1;
  }
}

// It goes back: a ring opens behind it, it backs into it and the ring closes
function* leave(b, ally, foe) {
  const away = foe ? angleTo(foe, ally) : Math.PI - (ally.ang ?? 0);
  const exit = addRing(b, ally.x + Math.cos(away) * ally.radius * .5, ally.y - 1, ringSize(ally), null, away);
  b.sfx?.('og11ma_glint', .5, exit.x, 1.2);
  for (let i = 1; i <= 14; i++) { exit.open = i / 14; yield; }
  const from = ally.x;
  for (let i = 1; i <= 18; i++) {
    const k = i / 18;
    ally.x = from + (exit.x - from) * k; ally.alpha = 1 - k; ally.sx = ally.sy = 1 - .6 * k;
    yield;
  }
  ally.hidden = true;
  for (let i = 1; i <= 12; i++) { exit.open = 1 - i / 12; yield; }
  exit.gone = true;
}

// The attacking move that would hurt the foe most and has cooled down: power, type matchup, same-type bonus and attack over defense
function readyMove(b, ally, foe) {
  const score = m => m.power * b.typeEff(m.type, foe.types) * (ally.types.includes(m.type) ? 1.5 : 1)
    * (m.cat === 'phys' ? ally.st.atk / foe.st.def : ally.st.spa / foe.st.spd);
  const ready = m => !(ally.lastUsed[m.name] > b.tick - (m.cooldown || 0));
  return ally.moves.filter(m => m.power > 0 && m.run && (m.cat === 'phys' || m.cat === 'spec') && ready(m)).sort((x, y) => score(y) - score(x))[0] || null;
}

// The summon fights for Hoopa: a hit it lands, and the foe's anger, count as Hoopa's
function creditHoopa(b, ally, hoopa) {
  for (const f of b.fighters) {
    if (f?.lastHitBy === ally) f.lastHitBy = hoopa;
    if (f?.foe === ally) f.foe = hoopa;
  }
}

// ---------- redirect, rescue, send off, banish ----------

// An attack flying at Hoopa goes into a ring before it and comes out of another at its user's back: the attack itself, picture and blows,
// with its user's own strength. Both rings open the same way, so what is past the first goes on past the second as it flew: everything is
// only so much further on (way.shift), which lays Hoopa's place on its user's
function* redirect(b, hoopa, attack) {
  const { user: foe, move, action } = attack, middle = f => f.y - (f.z || 0) - (f.bodyH || 30) * .5;
  const size = Math.min(80, moveRingSize(move) * Math.max(1, action.pbSpace || 1, (foe.bodyH || 30) / 60, (hoopa.bodyH || 30) / 90));
  const furthest = hoopa.radius + size + 30, near = addRing(b, 0, 0, size, 0), far = addRing(b, 0, 0, size, 0), way = { near, hoopaX: hoopa.x };
  let beam = null;
  // (the first is on the attack's way: a beam's line, also once it is over, else from its user's head, which may be high up or coming
  // down, to Hoopa's middle; a giant's head is near)
  const follow = () => {
    const d = way.d = near.facing = far.facing = angleTo(hoopa, foe), cos = Math.cos(d), sin = Math.sin(d), apart = Math.hypot(foe.x - hoopa.x, foe.y - hoopa.y);
    const head = foe.pt?.('head') ?? { x: foe.x, y: middle(foe) };
    const toHead = (head.x - hoopa.x) * cos + (foe.y - hoopa.y) * sin;
    const before = Math.max(hoopa.radius, Math.min(furthest, (Math.min(toHead, apart - foe.radius) + hoopa.radius) / 2)), behind = Math.max(before, foe.radius + size + 10);
    Object.assign(near, { x: hoopa.x + cos * before, y: hoopa.y + sin * before + 3 });
    beam = b.beams.find(one => one.alive && one.owner === foe && Math.abs(Math.cos(one.ang)) > .35) ?? beam;
    const heightAt = x => beam.y0 + Math.sin(beam.ang) * Math.max(0, (x - beam.x0) / Math.cos(beam.ang)), end = { x: hoopa.x, y: beam ? heightAt(hoopa.x) : middle(hoopa) };
    near.lift = near.y - (beam ? heightAt(near.x) : end.y + (head.y - end.y) * before / apart);
    way.at = middleOf(near); way.from = beam ? beam.ang + Math.PI : angleTo(end, head);
    way.onGround = { x: foe.x + cos * behind - near.x, y: foe.y + sin * behind + 3 - near.y };
    way.shift = { x: way.onGround.x, y: middle(foe) - end.y + sin * (behind - before) };
    Object.assign(far, { x: near.x + way.shift.x, y: near.y + way.onGround.y });
    far.lift = far.y - way.at.y - way.shift.y;
  };
  follow();
  const sender = standIn(b, hoopa, foe.spec, foe), portal = openPortal(b, hoopa, attack, way, furthest + PORTAL_ROOM);
  Object.assign(sender, { types: foe.types, stages: { ...foe.stages }, x: far.x, y: far.y });
  Object.assign(sender.st, foe.st);
  foe.pbSentBack = { name: move.name, action };   // (the 2.5D view then draws it as the 2D view does: src/view3d/moves/index.js)
  hold(hoopa, MAX_ATTACK_TICKS, 'Charge');
  const held = hoopa.action;
  // (engine patch 96)
  hoopa.pbParry = { ...attack, sendsBack: (blow, how) => { const took = b.hit(sender, foe, blow, { ...how, kb: (how?.kb ?? 1) * SENT_BACK_PUSH }); creditHoopa(b, sender, hoopa); return took; } };
  try {
    for (let i = 1; i < MAX_ATTACK_TICKS && foe.action === action && hoopa.action === held; i++) {
      near.open = Math.min(1, i / 8); far.open = Math.min(1, Math.max(0, (i - 4) / 8));
      follow(); portal.tick();
      yield;
    }
    if (hoopa.action === held) b.abort(hoopa);
    for (let i = 1; i <= 12; i++) { near.open = Math.min(near.open, 1 - i / 12); far.open = Math.min(far.open, 1 - i / 12); portal.tick(); yield; }
  } finally {
    portal.close();
    hoopa.pbParry = null;
    near.gone = far.gone = true;
  }
}

/**
 * While it is open, what the attack on Hoopa draws past a ring's middle, within `room` px, is seen as much further on as the other ring is,
 * and not there: its pictures, cut in two at the ring, its particles, its marks on the ground, and what it says.
 * @param {object} way the rings' place now: at: the first one's middle; from: where the attack comes from, as it is seen (an angle); shift:
 *   how much further on; near, d, onGround: the same on the ground; hoopaX: where Hoopa stands
 * @returns {{ tick: () => void, close: () => void }}
 */
function openPortal(b, hoopa, { user: foe, began }, way, room) {
  const passed = new WeakSet([...b.texts, ...b.lights, b.impact].filter(Boolean)), cut = new WeakSet(), theirs = new WeakSet(), undo = [];
  let isOpen = true, isTheirs = false;
  const isActing = () => isTheirs || b.actor === foe;   // (its user makes it, in its move or later in what flies)
  const isBeyond = (x, y, at, from) => (x - at.x) * Math.cos(from) + (y - at.y) * Math.sin(from) < 0 && Math.hypot(x - at.x, y - at.y) < room;
  const isPast = (x, y) => isBeyond(x, y, way.at, way.from), isPastOnGround = (x, y) => isBeyond(x, y, way.near, way.d);
  const moveOn = thing => { passed.add(thing); thing.x += way.shift.x; thing.y += way.shift.y; };
  const put = (owner, name, make) => {
    const own = owner[name], had = Object.hasOwn(owner, name), ours = owner[name] = make(own);
    undo.push(() => { if (owner[name] === ours) { if (had) owner[name] = own; else delete owner[name]; } });
    return own;
  };
  put(b.fx, 'add', own => function (...given) { const made = own.apply(this, given); if (isActing()) theirs.add(made); return made; });
  const visual = put(b, 'visual', own => function (...given) { const made = own.apply(this, given); if (isActing()) theirs.add(made); return made; });
  // (a move runs in lengths of its own, in which Hoopa's place tells how long they are: engine patch 39)
  const markOn = own => function (x, y, ...how) {
    const k = way.hoopaX / hoopa.x, goes = isActing() && isPastOnGround(x * k, y * k) ? 1 / k : 0;
    return own.call(this, x + way.onGround.x * goes, y + way.onGround.y * goes, ...how);
  };
  for (const [owner, names] of [[b.decals, ['blob', 'crack', 'crater', 'frost', 'scorch', 'wet']], [b, ['fireAt', 'frost', 'impactAt', 'wet']]])
    for (const name of names) if (owner[name]) put(owner, name, markOn);

  /** Where one thing a picture draws belongs: 'here', 'past' the ring, or both. A light over the whole arena stays here; what is on the ground is never cut. */
  const sideOf = (isOnGround, [left, top, right, bottom]) => {
    const wide = 150, { at, from } = way;
    const over = [Math.min(foe.x, hoopa.x) - left, Math.min(foe.y - (foe.z || 0) - foe.bodyH, at.y) - top, right - Math.max(foe.x, hoopa.x), bottom - Math.max(foe.y, hoopa.y)];
    if (left > right || over.filter(px => px > wide).length > 1) return 'here';
    if (isOnGround) return isPastOnGround((left + right) / 2, (top + bottom) / 2) ? 'past' : 'here';
    const corners = [[left, top], [right, top], [left, bottom], [right, bottom]];
    if (corners.every(([x, y]) => isPast(x, y))) return 'past';
    return corners.every(([x, y]) => (x - at.x) * Math.cos(from) + (y - at.y) * Math.sin(from) >= 0) ? 'here' : 'both';
  };
  /** Draws what of a picture is on this side of the ring, or what is past it, as much further on. */
  const drawPart = (ctx, v, part, draw) => {
    const { at, from } = way, isOnGround = v.layer === 'ground', on = isOnGround ? way.onGround : way.shift;
    ctx.save();
    if (part === 'past') ctx.translate(on.x, on.y);
    const world = ctx.getTransform(), toWorld = world.inverse(), region = new Path2D();
    if (part === 'here') region.rect(at.x - 5e3, at.y - 5e3, 1e4, 1e4);
    region.moveTo(at.x - Math.sin(from) * room, at.y + Math.cos(from) * room);
    region.arc(at.x, at.y, room, from + Math.PI / 2, from + Math.PI * 1.5);
    region.closePath();
    const turn = ({ a, b, c, d, e, f }) => ctx.transform(a, b, c, d, e, f);
    draw(watchDrawing(ctx, (box, make) => {
      const side = box ? sideOf(isOnGround, boxThrough(toWorld, box)) : 'both', own = ctx.getTransform();
      if (side === part) return make();
      if (side !== 'both' || !own.is2D || !(own.a * own.d - own.b * own.c)) return;
      ctx.save(); turn(own.inverse().multiply(world)); ctx.clip(region, 'evenodd'); turn(toWorld.multiply(own)); make(); ctx.restore();
    }));
    ctx.restore();
  };
  const cutInTwo = v => {
    const { draw, update } = v, isOver = () => v.dead || !isOpen && !v.life;
    v.draw = (ctx, ...now) => drawPart(ctx, v, 'here', watched => draw.call(v, watched, ...now));
    if (update) v.update = age => { isTheirs = true; try { return update.call(v, age); } finally { isTheirs = false; } };
    visual.call(b, { layer: v.layer, get y() { return (typeof v.y === 'function' ? v.y() : v.y ?? 0) + way.onGround.y; },
      update: () => { if (isOver() && !v.dead) v.draw = draw; return isOver(); },
      draw: (ctx, frame) => drawPart(ctx, v, 'past', watched => draw.call(v, watched, frame, v.age)) });
  };
  return {
    tick() {
      for (const v of [...b.visuals]) if ((theirs.has(v) || v.owner === foe && v.age <= b.tick - began) && v.draw && !v.dead && !cut.has(v)) { cut.add(v); cutInTwo(v); }
      for (const said of b.texts) if (!passed.has(said) && isPast(said.x, said.y)) { moveOn(said); said.str = said.str.replace(hoopa.name, foe.name); }   // (what it says of Hoopa is so of its user)
      for (const lit of [...b.lights, b.impact]) if (lit && !passed.has(lit) && isPast(lit.x, lit.y)) moveOn(lit);   // (a great blow's rays go out from where it lands)
      for (const p of b.fx.list) if (theirs.has(p) && !passed.has(p) && isPast(p.x, p.y - (p.z || 0))) moveOn(p);
    },
    close() { isOpen = false; for (const put of undo) put(); },
  };
}

// An ally an attack is coming at goes through rings to Hoopa's back
function* rescue(b, hoopa, ally) {
  hold(hoopa, 50, 'Charge');
  yield* throughRings(b, hoopa, ally, () => {
    const foe = b.fighters.find(x => x && x.side !== hoopa.side && canStrike(x)), away = foe ? angleTo(foe, hoopa) : 0;
    return { ...inBounds(b, hoopa.x + Math.cos(away) * 70, hoopa.y + Math.sin(away) * 30), away };
  });
}

// A foe that has come close goes through rings to where it is farthest from Hoopa
function* sendOff(b, hoopa, foe) {
  hold(hoopa, 24, 'Charge');
  yield* throughRings(b, hoopa, foe, () => {
    // (on its own side of Hoopa if there is room)
    const spots = Array.from({ length: 16 }, (_, i) => angleTo(hoopa, foe) + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * Math.PI / 8).map(away => ({ ...inBounds(b, hoopa.x + Math.cos(away) * SEND_OFF.far, hoopa.y + Math.sin(away) * SEND_OFF.far), away }));
    const gapOf = spot => Math.hypot(spot.x - hoopa.x, spot.y - hoopa.y);
    return spots.reduce((best, spot) => gapOf(spot) > gapOf(best) + 1 ? spot : best);
  });
}

// A fighter drops through a ring at its feet (nothing can hit it meanwhile) and comes out of another at `placeOf()`, facing `away`
function* throughRings(b, hoopa, f, placeOf) {
  b.abort(f); hold(f, 50);
  const size = ringSize(f), under = addRing(b, f.x, f.y - 1, size, null, angleTo(f, hoopa));
  let out = null;
  try {
    for (let i = 1; i <= 8; i++) { under.open = i / 8; yield; }
    f.underground = true;
    for (let i = 1; i <= 10; i++) { f.alpha = 1 - i / 10; f.sx = f.sy = 1 - .5 * i / 10; yield; }
    for (let i = 1; i <= 6; i++) { under.open = 1 - i / 6; yield; }
    const { x, y, away } = placeOf();
    Object.assign(f, { x, y });
    out = addRing(b, x, y - 1, size, null, away);
    for (let i = 1; i <= 8; i++) { out.open = i / 8; yield; }
    f.underground = false;
    for (let i = 1; i <= 10; i++) { f.alpha = i / 10; f.sx = f.sy = .5 + .5 * i / 10; yield; }
    for (let i = 1; i <= 8; i++) { out.open = 1 - i / 8; yield; }
  } finally {
    under.gone = true; if (out) out.gone = true;
    f.underground = false; f.alpha = 1; f.sx = f.sy = 1;
  }
}

// A ring opens behind the foe and pulls it through: it is out of the battle for good, knocked out by Hoopa (no fall, it is gone)
function* banish(b, hoopa, foe) {
  b.abort(foe); hold(foe, 60); hold(hoopa, 60, 'Charge');
  foe.underground = true;   // (nothing can hit it as it goes)
  const d = angleTo(hoopa, foe), gate = addRing(b, foe.x + Math.cos(d) * foe.radius * .6, foe.y - 1, ringSize(foe) * 1.1, null, d);
  try {
    for (let i = 1; i <= 16; i++) { gate.open = i / 16; yield; }
    b.sfx?.('og11ma_glint', .8, gate.x, .5);
    const from = foe.x;
    for (let i = 1; i <= 24; i++) {
      const k = (i / 24) ** 2;
      foe.x = from + (gate.x - from) * k; foe.alpha = 1 - k; foe.sx = foe.sy = 1 - .7 * k;
      yield;
    }
    foe.hidden = true;
    for (let i = 1; i <= 12; i++) { gate.open = 1 - i / 12; yield; }
    b.text?.(gate.x, gate.y - (foe.bodyH || 30) - 16, `${foe.name} BỊ TRỤC XUẤT!`, { kind: 'status', color: '#ffd86a', life: 80 });
    foe.underground = false; foe.hp = foe.hpShown = 0;
    const quiet = b.quietText12;
    b.quietText12 = true;   // (the engine's own "FAINTED!" is not what happened)
    try { b.down(hoopa, foe); } finally { b.quietText12 = quiet; }
  } finally {
    gate.gone = true;
  }
}
