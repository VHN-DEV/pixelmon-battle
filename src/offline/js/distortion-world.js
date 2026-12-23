// Giratina's world, the Distortion World (the movie "Giratina and the Sky Warrior" calls it the Reverse World). Giratina's form
// button pulls the whole battle into it, as the movie opens: swirls open on the ground under every other Pokémon on the field and every
// trainer (all of them: the world takes the place of the one arena they share), Giratina's shadow reaches up out of them and drags them
// down, everything goes dark and turns, and they are in Giratina's world, the engine's own Distortion World arena, alone. Giratina
// itself goes between the worlds by a rift (rift.js): it tears one open, crawls into it in one form, and crawls out of another on the
// other side in its other form, its shadows first; the hole shows the world it comes from. Origin is the
// stronger for attacking, so there are ways out: the foes break out by hurting Giratina enough there, as Shaymin's Seed Flare blew a
// hole in the Reverse World and Dialga blasted its way out in the movie; the world holds 15 seconds at most, then Giratina takes
// everyone back out; a press there brings everyone back sooner, to the arena they were on, as it was. main.js keeps Giratina's form to
// the world, as the movie's Giratina: Origin in it, Altered outside; the world closes when the Giratina that opened it leaves the field.
// A battle fought on the Distortion World map is in the world from the start, for good.
// Used by main.js (SIGS.giratina). Depends on engine patch 36 (battle.pbOpenDistortionWorld) and the engine's battle (visual, fx, sfx,
// flash, fighters, teams and their trainers, trPose12: a trainer's pose) and fighter (action, play, face, sx, sy, heatTint).
import { nameIt, playScene, roarRings, smooth, standIn } from './form-scenes.js';
import { close, crack, cutBehind, drawRift, leak, makeRift, openAtOnce, pictureOfWorld, tear } from './rift.js';

/** The engine's arena of Giratina's world. */
export const DISTORTION_WORLD_ARENA = 'distortionworld';

/** The mechanic's name, on Giratina's button, and its description for the button and the team editor. */
export const DISTORTION_WORLD = {
  name: 'Distortion World',
  desc: 'Lĩnh vực: Phản vật chất, thế giới méo mó (Distortion World). Bấm nút: vòng xoáy mở ra dưới chân mọi Pokémon khác trên sân và mọi huấn luyện viên, bóng của Giratina vươn lên kéo họ xuống, cả trận bị kéo vào thế giới của nó, như cảnh mở đầu phim Giratina and the Sky Warrior. Còn Giratina xé một vết nứt giữa hai thế giới rồi chui qua, sang bên kia thì đổi dạng. Chỉ trong thế giới đó Giratina mới mang dạng Origin (Atk/SpA 120). Lối thoát như trong phim (Shaymin dùng Seed Flare phá thủng Reverse World, Dialga bắn năng lượng mở đường thoát): đánh Giratina mất 1/4 máu khi đang ở trong thế giới thì thế giới nứt vỡ, cả trận văng về sân cũ, Giratina bị cắt ngang chiêu và về dạng Altered (Def/SpD 120). Thế giới giữ tối đa 15 giây rồi Giratina tự đưa mọi người về; bấm lần nữa để về sớm hơn. Giratina gục hoặc bị rút về thì thế giới đóng ngay. Trận đấu trên map Distortion World: Giratina luôn ở dạng Origin. Chưa dùng được trên các sân nước, băng, nham thạch, đá, cỏ. Hồi 10 giây, tính từ lúc thế giới đóng.',
};

// The pull's timeline, ticks (60 a second): the swirls open, the shadows rise and wrap the others and the trainers, Giratina goes into
// its rift, the dark closes in; the worlds swap in the dark; it lifts on the others alone; then Giratina's rift opens there.
const SWIRL_OPEN_TICKS = 22;
const SHADOW_RISE_FROM = 10, SHADOW_RISE_TICKS = 26;
const DARK_FROM = 38, SWAP_AT = 58;
const LIGHT_TICKS = 30, ALONE_TICKS = 24;
// Giratina's way in: its rift cracks, tears open, it crawls in, it closes. The way out: its shadows reach out first and hold the
// edge, then it crawls out and roars as the rift closes behind it.
const RIFT_IN = { crack: 12, tear: 8, crawl: 24, close: 12 };
const RIFT_OUT = { crack: 14, tear: 8, reach: 12, crawl: 34, roar: 22, close: 14 };
// The way back: Giratina in its rift, the dark, the swap.
const BACK_DARK_FROM = 38, BACK_SWAP_AT = 57;

/** A rift against the body that goes through it: its height, the least px of it, and how far from its middle the body stands. */
const RIFT_OF_BODY = 1.55, RIFT_MIN_PX = 90, RIFT_FROM_BODY = 1.05;
/** How big the body is deep in a rift, against its size in front of it: it comes from far off. */
const DEEP_SIZE = 0.72;
/** The shadows holding a rift's edge: where along it (-1 top … 1 bottom) and how far out they reach, against its half height. */
const RIFT_SHADOWS = [[-0.62, 0.5], [-0.3, 0.72], [0.08, 0.62], [0.4, 0.78], [0.66, 0.5]];

/** How long the world holds once open, ticks: then Giratina takes everyone back out. */
const WORLD_LASTS = 900;
/** The foes break out once Giratina has lost this part of its HP in its world. */
const BREAK_OUT_HP = 0.25;
// The break-out, ticks: cracks of light run across the world, it shatters (the swap), the cracks fade as its shards fall and Giratina
// is thrown out of the rift left where its world burst.
const CRACK_TICKS = 24, CRACK_FADE_TICKS = 12, THROWN_TICKS = 16;

/** A swirl on the ground, its radius against the body standing in it. */
const SWIRL_OF_BODY = 1.4, SWIRL_MIN_PX = 40;
/** The ground seen from above and in front: a circle on it is an ellipse this many times as deep as wide. */
const GROUND_SQUASH = 0.42;
/** A trainer standing in a swirl, px: its height, and the swirl's radius. */
const TRAINER_HEIGHT_PX = 30, TRAINER_SWIRL_PX = 24;
/** Giratina's shadows: how many come up round each Pokémon or trainer, and how deep one sinks into its swirl (part of its height). */
const SHADOWS_EACH = 4;
const SINK_SQUASH = 0.16;
/** The dark: how far round its middle it reaches, px of the arena. */
const DARK_REACH_PX = 2600;

// Giratina's colours (the movie's): its shadow black, the red of its spikes, its gold; the world's violet
const SHADOW_BLACK = '#120c16', SHADOW_EDGE = '#3a2440', SPIKE_RED = '#d82838';
const SWIRL_STOPS = [[0, 'rgba(6, 2, 14, 0.96)'], [0.5, 'rgba(26, 8, 46, 0.94)'], [0.82, 'rgba(78, 22, 96, 0.9)'], [1, 'rgba(176, 44, 80, 0.75)']];
const SWIRL_ARM = 'rgba(176, 110, 236, 0.55)', SWIRL_RIM = 'rgba(232, 192, 80, 0.7)';
const SPARK_STOPS = [[0, [255, 255, 255], 1], [0.4, [200, 130, 255], 1], [1, [90, 30, 140], 0]];
/** The rings of its roar. */
const ROAR_VIOLET = [176, 96, 245];
const SHARD_STOPS = [[0, [120, 70, 170], 1], [0.6, [40, 16, 64], 1], [1, [20, 8, 30], 0]];
/** Giratina deep in a rift: a shape in the dark. */
const SILHOUETTE = [12, 4, 24];
const CRACK_GLOW = 'rgba(255, 214, 120, 0.4)', CRACK_CORE = '#fffbea';

const ease = t => 1 - (1 - Math.min(1, Math.max(0, t))) ** 3;
const ramp = (t, from, ticks) => Math.min(1, Math.max(0, (t - from) / ticks));
const canBePulled = f => !!f && !f.fainted && !f.hidden;

/**
 * Giratina's world for one battle.
 * @param {object} b  the engine's battle
 * @param {{ native: boolean, allowed: boolean }} opts  native: the battle is on the Distortion World map (in the world for good);
 *   allowed: the world may open here (not on a battle field, whose rules hold the floor)
 * @returns {{ isOpen: () => boolean, canShift: () => boolean, closeNow: () => void, opener: () => object|null, timeLeft: () => number,
 *   brokenOut: () => boolean, shift: (giratina: object, onSwap: (open: boolean) => void, broken?: boolean) => void }}
 *   shift: Giratina pulls the battle in, or takes it back out, as an action of its own (broken: the foes broke out); onSwap runs as
 *   the worlds swap.
 *   closeNow: back to the arena at once (the one that opened it has left the field)
 *   timeLeft: ticks before the world is to close (Infinity: closed, or for good)
 *   brokenOut: the Giratina that opened it has lost enough HP in it for the foes to break out
 */
export function installDistortionWorld(b, { native, allowed }) {
  const world = { open: native, close: null, opener: null, shifting: false, openedAt: 0, hpAtOpen: 0, outside: null };   // (outside: a picture of the arena it opened on)
  const swap = () => {
    if (world.open) { world.close?.(); Object.assign(world, { open: false, close: null, opener: null }); }
    else Object.assign(world, { open: true, close: b.pbOpenDistortionWorld(), openedAt: b.tick });
  };
  return {
    isOpen: () => world.open,
    opener: () => world.opener,
    timeLeft: () => (world.open && !native ? WORLD_LASTS - (b.tick - world.openedAt) : Infinity),
    brokenOut: () => !!world.opener && world.opener.hp <= world.hpAtOpen - BREAK_OUT_HP * world.opener.maxHp,
    canShift: () => allowed && !native && !world.shifting && typeof b.pbOpenDistortionWorld === 'function',
    shift(giratina, onSwap, broken = false) {
      world.shifting = true;
      const into = !world.open;
      const done = () => { world.shifting = false; if (into && world.open) world.openedAt = b.tick; };   // (it holds from when Giratina is there)
      const swapNow = () => { swap(); if (into) Object.assign(world, { opener: giratina, hpAtOpen: giratina.hp }); onSwap(world.open); };
      const here = pictureOfWorld(b), there = into ? here : world.outside;   // (seen through a rift: from the other side, the world left)
      if (into) world.outside = here;
      const passage = into ? pullIn : broken ? breakOut : takeBack;
      giratina.action = playScene(b, giratina, scene => passage(b, giratina, swapNow, scene, here, there), done);
      giratina.actionSerial = (giratina.actionSerial || 0) + 1;
    },
    closeNow() {
      if (!world.open || native) return;
      swap();
      b.flash?.([30, 8, 50], 0.7, 14);
    },
  };
}

/** Giratina pulls everyone else on the field and every trainer into its world: swirls under them, its shadows drag them down, while it
 * goes into a rift of its own; the dark, the swap; they stand in its world alone, then a rift tears open and it crawls out. */
function* pullIn(b, giratina, swapNow, scene, arena) {
  const others = b.fighters.filter(f => canBePulled(f) && f !== giratina);
  // (a trainer stands in for a body in its swirl; it sinks by the engine's trainer pose)
  const trainers = b.trHidden14 ? [] : (b.teams || []).filter(t => t.tr && !t.tr.gone18)
    .map(t => ({ team: t, x: t.tr.x, y: t.tr.y, z: 0, bodyH: TRAINER_HEIGHT_PX, radius: TRAINER_SWIRL_PX / 2, swirlR: TRAINER_SWIRL_PX, sx: 1, sy: 1 }));
  const pull = { t: 0 };
  const swirls = [...others, ...trainers].map(f => ({ f, x: f.x, y: f.y, r: f.swirlR || Math.max(SWIRL_MIN_PX, (f.radius || 16) * 2 * SWIRL_OF_BODY), open: 0, spin: Math.random() * 6 }));
  const middle = swirls.find(s => s.f === foeOf(b, giratina)) || swirls[0] || { x: giratina.x, y: giratina.y };   // (its foe: it looks there)
  const shadows = swirls.flatMap(s => Array.from({ length: SHADOWS_EACH }, (_, i) => ({ s, i, angle: (i / SHADOWS_EACH) * Math.PI * 2 + 0.4, rise: 0 })));
  for (const s of swirls) scene.show('ground', ctx => drawSwirl(ctx, s, pull.t));
  for (const sh of shadows) scene.show('depth', ctx => drawShadow(ctx, sh, pull.t), () => sh.s.f.y + (Math.sin(sh.angle) > 0 ? 1 : -1));
  const dark = { x: middle.x, y: middle.y, amount: 0, ripple: -1 };
  scene.show('top', ctx => drawDark(ctx, dark, pull.t));
  const poseBefore = b.trPose12, sinking = new Map(trainers.map(t => [t.team, t]));
  const pose = (team, frame) => {
    const was = poseBefore?.(team, frame), t = sinking.get(team);
    return t && t.sy !== 1 ? { ...was, sx: (was?.sx ?? 1) * t.sx, sy: (was?.sy ?? 1) * t.sy } : was;
  };
  const letGo = () => { for (const s of swirls) s.f.sx = s.f.sy = 1; if (b.trPose12 === pose) b.trPose12 = poseBefore; };
  b.trPose12 = pose;
  // (cut short, its action is dropped and the end of this never runs: the swirls let go as the scene ends)
  b.visual({ layer: 'ground', update: () => { if (!scene.over && !b.done) return false; letGo(); return true; } });
  giratina.face?.(Math.atan2(middle.y - giratina.y, middle.x - giratina.x));
  const goesIn = crawlIn(b, giratina, scene, null);
  b.sfx?.('og11_warm_hum', 0.6, giratina.x, 0.5);
  for (; pull.t < SWAP_AT; pull.t++) {
    for (const s of swirls) s.open = ease(pull.t / SWIRL_OPEN_TICKS);
    for (const sh of shadows) sh.rise = ease(ramp(pull.t, SHADOW_RISE_FROM + sh.i * 2, SHADOW_RISE_TICKS));
    const sink = ramp(pull.t, SHADOW_RISE_FROM, SWAP_AT - SHADOW_RISE_FROM);
    for (const s of swirls) if (canBePulled(s.f)) { s.f.sy = 1 - SINK_SQUASH * sink; s.f.sx = 1 + SINK_SQUASH * 0.4 * sink; }
    dark.amount = ease(ramp(pull.t, DARK_FROM, SWAP_AT - DARK_FROM));
    if (pull.t === SHADOW_RISE_FROM) b.sfx?.('og11_dark_whoosh', 0.9, middle.x, 0.6);
    if (pull.t % 3 === 0) for (const s of swirls) sparkle(b, s);
    goesIn.next();
    yield;
  }
  letGo();   // (before the swap: the new arena may pose its trainers)
  swapNow();
  Object.assign(giratina, { alpha: 0, ghost: true });
  dark.ripple = 0;
  for (const s of swirls) s.open = 0;
  for (const sh of shadows) sh.rise = 0;
  b.sfx?.('og11_dark_whoosh', 1, middle.x, 0.45);
  for (let i = 0; i < ALONE_TICKS; i++, pull.t++) {
    lift(dark, i);
    if (i === 10) for (const f of others) f.face?.((f.ang || 0) + Math.PI);   // (where are they? they look round)
    yield;
  }
  const comesOut = crawlOut(b, giratina, scene, arena);
  for (let i = ALONE_TICKS; !comesOut.next().done; i++, pull.t++) {
    lift(dark, i);
    if (i === ALONE_TICKS + 4) for (const f of others) f.face?.(Math.atan2(giratina.y - f.y, giratina.x - f.x));
    yield;
  }
}

/** Giratina takes everyone back out of its world: into a rift, the dark, the swap; then it crawls out of another in the arena. */
function* takeBack(b, giratina, swapNow, scene, world, arena) {
  const back = { t: 0 }, dark = { x: giratina.x, y: giratina.y, amount: 0, ripple: -1 };
  scene.show('top', ctx => drawDark(ctx, dark, back.t));
  const goesIn = crawlIn(b, giratina, scene, arena);
  for (; back.t < BACK_SWAP_AT; back.t++) {
    dark.amount = ease(ramp(back.t, BACK_DARK_FROM, BACK_SWAP_AT - BACK_DARK_FROM));
    goesIn.next();
    yield;
  }
  swapNow();
  Object.assign(giratina, { alpha: 0, ghost: true });
  dark.ripple = 0;
  b.sfx?.('og11_dark_whoosh', 0.9, giratina.x, 0.7);
  const comesOut = crawlOut(b, giratina, scene, world);
  for (let i = 0; i < LIGHT_TICKS / 2 || !comesOut.next().done; i++, back.t++) { lift(dark, i); yield; }
}

/** The dark lifting, i ticks after the swap. */
function lift(dark, i) {
  dark.amount = 1 - ease(i / LIGHT_TICKS);
  dark.ripple = Math.min(1, i / LIGHT_TICKS);
}

/** The foes break out (cutting short what it was doing): cracks of light run across the world from Giratina, it shatters in a flash, and
 * everyone falls back to the arena among its dark shards, Giratina thrown out of the last rift into it. */
function* breakOut(b, giratina, swapNow, scene, world) {
  const breaks = { t: 0, x: giratina.x, y: giratina.y - (giratina.z || 0) - (giratina.bodyH || 40) * 0.5, lines: crackLines() };
  scene.show('top', ctx => drawCracks(ctx, breaks));
  giratina.play?.('Hurt');
  b.sfx?.('mf_e_space_crack', 1, giratina.x, 1);
  const middleX = b.bounds ? (b.bounds.minX + b.bounds.maxX) / 2 : giratina.x;   // (the whole line on the screen, wherever Giratina is)
  b.text?.(middleX, breaks.y - 40, 'THE DISTORTION WORLD BREAKS!', { kind: 'status', color: '#fff2c0', life: 80 });
  for (; breaks.t < CRACK_TICKS; breaks.t++) yield;
  swapNow();
  giratina.ghost = true;
  b.flash?.([255, 248, 225], 0.9, 18);
  b.sfx?.('og11_glass_break', 1, giratina.x, 0.8);
  for (let i = 0; i < 40; i++) {   // (the world's dark glass falls)
    const a = Math.random() * Math.PI * 2, reach = 40 + Math.random() * 520;
    b.fx?.add({ x: breaks.x + Math.cos(a) * reach, y: breaks.y + Math.sin(a) * reach * 0.6, vx: Math.cos(a) * 1.5, vy: 0.5 + Math.random() * 1.5, drag: 0.02,
      life: 26 + Math.random() * 16, size: 6 + Math.random() * 6, size1: 2, stops: SHARD_STOPS, shape: 'shard', add: false });
  }
  const side = sideOf(b, giratina), rift = riftBy(scene, giratina, -side, world), body = standIn(b, giratina, scene);
  openAtOnce(b, rift);
  giratina.play?.('Hurt');
  for (let i = 1; i <= THROWN_TICKS; i++, breaks.t++) { passThrough(giratina, body, rift, side, ease(i / THROWN_TICKS)); yield; }
  standsThere(giratina, body);
  nameIt(b, giratina);
  for (let i = 1; i <= RIFT_OUT.close; i++, breaks.t++) { close(b, rift, i / RIFT_OUT.close); yield; }
}

// ---------- through a rift ----------

const foeOf = (b, f) => f.foe || b.fighters.find(x => canBePulled(x) && x.side !== f.side);
/** The side its foe is on: -1 left, 1 right. */
const sideOf = (b, f) => (foeOf(b, f)?.x < f.x ? -1 : 1);
/** Half its length, as near as the body's numbers tell. */
const halfLength = f => Math.max(f.radius || 20, (f.bodyH || 40) * 0.6);
/** A rift standing beside a fighter (toward: -1 to its left, 1 to its right). */
function riftBy(scene, f, toward, beyond) {
  const height = Math.max(RIFT_MIN_PX, (f.bodyH || 40) * RIFT_OF_BODY);
  const rift = makeRift({ x: f.x + toward * halfLength(f) * RIFT_FROM_BODY, y: f.y - (f.z || 0) - (f.bodyH || 40) * 0.5, height, beyond });
  scene.show('depth', (ctx, frame) => drawRift(ctx, rift, frame), () => f.y - 1);
  return rift;
}

/** Puts a body part of the way through a rift (k: 0 deep in it … 1 out of it, on this side): a black shape far off, then itself. */
function passThrough(f, body, rift, side, k) {
  const deep = rift.x - side * (halfLength(f) + rift.half * 0.4);
  body.dx = (deep - f.x) * (1 - k);
  body.size = DEEP_SIZE + (1 - DEEP_SIZE) * k;
  body.cut = ctx => cutBehind(ctx, rift, side);
  f.heatRgb = SILHOUETTE;
  f.heatTint = 0.96 * (1 - smooth((k - 0.35) / 0.65));
}

/** It is out: the engine draws it again. */
function standsThere(f, body) { body.shown = false; f.alpha = 1; f.heatTint = 0; }

/** Giratina tears a rift open before it and crawls in (a tick a step; the rift closes on it). beyond: the world seen in it. */
function* crawlIn(b, giratina, scene, beyond) {
  const side = sideOf(b, giratina), rift = riftBy(scene, giratina, side, beyond);
  giratina.face?.(side < 0 ? Math.PI : 0);
  giratina.play?.('Charge', { loop: true });
  for (let i = 1; i <= RIFT_IN.crack; i++) { crack(b, rift, i / RIFT_IN.crack); yield; }
  for (let i = 1; i <= RIFT_IN.tear; i++) { tear(b, rift, i / RIFT_IN.tear); yield; }
  const body = standIn(b, giratina, scene);
  giratina.play?.(giratina.sp?.anims?.Walk ? 'Walk' : 'Idle', { loop: true });
  b.sfx?.('og11ma_ghost_in', 0.9, giratina.x, 0.8);
  for (let i = 1; i <= RIFT_IN.crawl; i++) { passThrough(giratina, body, rift, -side, 1 - smooth(i / RIFT_IN.crawl)); leak(b, rift); yield; }
  body.shown = false;
  for (let i = 1; i <= RIFT_IN.close; i++) { close(b, rift, i / RIFT_IN.close); yield; }
  for (;;) yield;   // (gone, until the worlds swap)
}

/** A rift tears open behind where Giratina is to stand: its shadows reach out and hold the edge, it looks out, crawls out and roars. */
function* crawlOut(b, giratina, scene, beyond) {
  scene.closeUp();
  const side = sideOf(b, giratina), rift = riftBy(scene, giratina, -side, beyond), grip = { reach: 0 };
  scene.show('depth', (ctx, frame) => drawGrip(ctx, rift, side, grip.reach, frame), () => giratina.y + 1);
  giratina.face?.(side < 0 ? Math.PI : 0);
  for (let i = 1; i <= RIFT_OUT.crack; i++) { crack(b, rift, i / RIFT_OUT.crack); yield; }
  for (let i = 1; i <= RIFT_OUT.tear; i++) { tear(b, rift, i / RIFT_OUT.tear); yield; }
  b.sfx?.('og11_dark_whoosh', 1, rift.x, 0.5);
  for (let i = 1; i <= RIFT_OUT.reach; i++) { grip.reach = ease(i / RIFT_OUT.reach); leak(b, rift); yield; }
  const body = standIn(b, giratina, scene);
  giratina.play?.(giratina.sp?.anims?.Walk ? 'Walk' : 'Idle', { loop: true });
  for (let i = 1; i <= RIFT_OUT.crawl; i++) {
    const t = i / RIFT_OUT.crawl;   // (its head first, a wait, then the rest)
    passThrough(giratina, body, rift, side, 0.42 * smooth(t / 0.35) + 0.58 * smooth((t - 0.5) / 0.5));
    if (i % 12 === 1) { b.sfx?.('mf4_rumble', 0.45, giratina.x, 0.7); b.shakeAdd?.(0.22); }
    grip.reach = 1 - ease(ramp(i, RIFT_OUT.crawl * 0.6, RIFT_OUT.crawl * 0.4));
    leak(b, rift);
    yield;
  }
  standsThere(giratina, body);
  giratina.play?.('Shoot');
  b.sfx?.('cry_giratina', 1, giratina.x, 0.85); b.shakeAdd?.(0.7);
  nameIt(b, giratina);
  roarRings(b, giratina, ROAR_VIOLET);
  scene.pullBack();
  for (let i = 0; i < RIFT_OUT.roar; i++) {
    if (i < RIFT_OUT.close) close(b, rift, (i + 1) / RIFT_OUT.close);
    yield;
  }
}

/** Violet sparks thrown off a swirl's rim as it turns. */
function sparkle(b, s) {
  if (s.open <= 0) return;
  const a = Math.random() * Math.PI * 2, rx = s.r * s.open;
  b.fx?.add({ x: s.x + Math.cos(a) * rx, y: s.y + Math.sin(a) * rx * GROUND_SQUASH, vx: -Math.sin(a) * 1.2, vy: -0.6 - Math.random() * 0.8,
    life: 22, size: 3, size1: 0, stops: SPARK_STOPS, shape: 'px', glow: 2, add: true });
}

/** A swirl on the ground, as the movie's on the lake: a dark hole turning, violet arms winding in, a red and gold rim. */
function drawSwirl(ctx, s, t) {
  const rx = s.r * s.open, ry = rx * GROUND_SQUASH;
  if (rx < 1) return;
  ctx.save();
  const fill = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, rx);
  for (const [at, colour] of SWIRL_STOPS) fill.addColorStop(at, colour);
  ctx.save();   // (drawn round, then squashed onto the ground)
  ctx.translate(s.x, s.y);
  ctx.scale(1, GROUND_SQUASH);
  ctx.translate(-s.x, -s.y);
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(s.x, s.y, rx, 0, Math.PI * 2);
  ctx.fill();
  ctx.clip();
  // (its arms wind into the middle, turning)
  ctx.strokeStyle = SWIRL_ARM;
  ctx.lineWidth = Math.max(1.5, rx * 0.06);
  for (let arm = 0; arm < 4; arm++) {
    ctx.beginPath();
    for (let k = 0; k <= 16; k++) {
      const reach = 0.12 + (k / 16) * 0.9, angle = s.spin + t * 0.09 + (arm * Math.PI) / 2 + reach * 3.6;
      const x = s.x + Math.cos(angle) * reach * rx, y = s.y + Math.sin(angle) * reach * rx;
      k ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }
    ctx.stroke();
  }
  ctx.restore();
  ctx.lineWidth = 2;
  ctx.strokeStyle = SPIKE_RED;
  ctx.globalAlpha = 0.6 * s.open;
  ctx.beginPath();
  ctx.ellipse(s.x, s.y, rx + 2, ry + 1, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = SWIRL_RIM;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(s.x, s.y, rx, ry, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

/** One of Giratina's shadows: a black tendril with a red tip rising out of the swirl's rim and curling round the body in it. */
function drawShadow(ctx, sh, t) {
  const { s, angle, rise } = sh, f = s.f;
  if (rise <= 0 || !f) return;
  const rx = s.r * s.open, height = (f.bodyH || 30) * (0.35 + 0.12 * sh.i) * rise, sway = Math.sin(t * 0.18 + sh.i * 1.7) * 4;
  const root = { x: s.x + Math.cos(angle) * rx * 0.85, y: s.y + Math.sin(angle) * rx * 0.85 * GROUND_SQUASH };
  const tip = { x: f.x + Math.cos(angle + Math.PI * 0.7) * (f.radius || 14) * 0.6 + sway, y: f.y - (f.z || 0) - height };
  const bend = { x: (root.x + tip.x) / 2 + Math.cos(angle) * rx * 0.6, y: (root.y + tip.y) / 2 };
  drawTendril(ctx, root, bend, tip, Math.max(4, (f.bodyH || 30) * 0.12));
}

/** Giratina's shadows out of a rift, over its edge, holding on to it (reach: 0 … 1). */
function drawGrip(ctx, rift, side, reach, frame) {
  if (reach <= 0.01) return;
  RIFT_SHADOWS.forEach(([up, far], i) => {
    const y = rift.y + up * rift.half, sway = Math.sin(frame * 0.16 + i * 1.9) * rift.half * 0.05, out = side * far * rift.half * reach;
    const root = { x: rift.x - side * rift.half * 0.05, y }, tip = { x: rift.x + out, y: y + (0.16 + up * 0.2) * rift.half * reach + sway };
    drawTendril(ctx, root, { x: rift.x + out * 0.75, y: y - rift.half * 0.24 * reach + sway }, tip, rift.half * 0.075);
  });
}

/** A black tendril from root to tip, bending towards bend, its tip red as Giratina Origin's spikes. */
function drawTendril(ctx, root, bend, tip, width) {
  const along = k => {
    const u = 1 - k;
    return { x: u * u * root.x + 2 * u * k * bend.x + k * k * tip.x, y: u * u * root.y + 2 * u * k * bend.y + k * k * tip.y };
  };
  const STEPS = 12, left = [], right = [];
  for (let k = 0; k <= STEPS; k++) {
    const p = along(k / STEPS), q = along(Math.min(1, (k + 1) / STEPS)), back = along(Math.max(0, (k - 1) / STEPS));
    const dx = q.x - back.x, dy = q.y - back.y, length = Math.hypot(dx, dy) || 1, w = width * (1 - (k / STEPS) * 0.8);
    left.push([p.x - (dy / length) * w, p.y + (dx / length) * w]);
    right.push([p.x + (dy / length) * w, p.y - (dx / length) * w]);
  }
  ctx.save();
  ctx.beginPath();
  [...left, ...right.reverse()].forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.fillStyle = SHADOW_BLACK;
  ctx.fill();
  ctx.strokeStyle = SHADOW_EDGE;
  ctx.lineWidth = 1;
  ctx.stroke();
  const end = along(1), near = along(0.84), long = Math.hypot(end.x - near.x, end.y - near.y) || 1;
  const across = { x: -(end.y - near.y) / long * width * 0.6, y: (end.x - near.x) / long * width * 0.6 };
  ctx.beginPath();
  ctx.moveTo(end.x, end.y);
  ctx.lineTo(near.x - across.x, near.y - across.y);
  ctx.lineTo(near.x + across.x, near.y + across.y);
  ctx.closePath();
  ctx.fillStyle = SPIKE_RED;
  ctx.fill();
  ctx.restore();
}

/** The dark closing in, turning round the swirl, and lifting in a violet ripple once the worlds have swapped. */
function drawDark(ctx, dark, t) {
  if (dark.amount <= 0.01 && dark.ripple < 0) return;
  const { x, y, amount } = dark;
  ctx.save();
  const shade = ctx.createRadialGradient(x, y, 0, x, y, DARK_REACH_PX * 0.5);
  shade.addColorStop(0, `rgba(36, 8, 62, ${amount})`);
  shade.addColorStop(0.3, `rgba(14, 4, 28, ${amount})`);
  shade.addColorStop(1, `rgba(4, 0, 10, ${amount})`);
  ctx.fillStyle = shade;
  ctx.fillRect(x - DARK_REACH_PX, y - DARK_REACH_PX, DARK_REACH_PX * 2, DARK_REACH_PX * 2);
  // (bands of violet wind round the middle as the space twists)
  ctx.strokeStyle = `rgba(150, 80, 220, ${0.35 * amount})`;
  ctx.lineWidth = 10;
  for (let arm = 0; arm < 6; arm++) {
    ctx.beginPath();
    for (let k = 0; k <= 24; k++) {
      const reach = 20 + k * 40, angle = t * 0.05 + (arm * Math.PI) / 3 + reach / 220;
      const px = x + Math.cos(angle) * reach, py = y + Math.sin(angle) * reach * 0.6;
      k ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
    }
    ctx.stroke();
  }
  if (dark.ripple >= 0 && dark.ripple < 1) {
    ctx.strokeStyle = `rgba(210, 150, 255, ${1 - dark.ripple})`;
    ctx.lineWidth = 6 * (1 - dark.ripple) + 1;
    ctx.beginPath();
    ctx.ellipse(x, y, 30 + dark.ripple * 700, (30 + dark.ripple * 700) * 0.6, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

/** The break-out's cracks: jagged lines out from the middle, some forking, as points in px from it. */
function crackLines() {
  const lines = [];
  const run = (x, y, angle, steps) => {
    const line = [[x, y]];
    for (let k = 0; k < steps; k++) {
      angle += (Math.random() - 0.5) * 0.7;
      const step = 30 + Math.random() * 40;
      line.push([(x += Math.cos(angle) * step), (y += Math.sin(angle) * step * 0.7)]);
      if (k === 3 && Math.random() < 0.6) lines.push(run(x, y, angle + (Math.random() < 0.5 ? 0.6 : -0.6), steps - 5));
    }
    return line;
  };
  for (let i = 0; i < 9; i++) lines.push(run(0, 0, (i / 9) * Math.PI * 2 + Math.random() * 0.5, 12));
  return lines;
}

/** The cracks of light across the world, running out from where Giratina was hurt, then fading once it has shattered. */
function drawCracks(ctx, crack) {
  const grow = ease(crack.t / CRACK_TICKS), fade = 1 - ramp(crack.t, CRACK_TICKS, CRACK_FADE_TICKS);
  if (fade <= 0) return;
  ctx.save();
  ctx.translate(crack.x, crack.y);
  ctx.globalAlpha = fade;
  const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 30 + 90 * grow);   // (the light pouring in where it broke)
  glow.addColorStop(0, 'rgba(255, 250, 225, 0.9)');
  glow.addColorStop(1, 'rgba(255, 214, 120, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(-120, -120, 240, 240);
  ctx.lineJoin = 'round';
  for (const [colour, width] of [[CRACK_GLOW, 7], [CRACK_CORE, 2]]) {
    ctx.strokeStyle = colour;
    ctx.lineWidth = width;
    for (const line of crack.lines) {
      const shown = (line.length - 1) * grow;
      ctx.beginPath();
      ctx.moveTo(line[0][0], line[0][1]);
      for (let k = 1; k <= Math.ceil(shown); k++) {
        const part = Math.min(1, shown - (k - 1)), [x0, y0] = line[k - 1], [x1, y1] = line[k];
        ctx.lineTo(x0 + (x1 - x0) * part, y0 + (y1 - y0) * part);
      }
      ctx.stroke();
    }
  }
  ctx.restore();
}
