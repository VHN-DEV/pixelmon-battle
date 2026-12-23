// Kyurem's change into Black or White Kyurem. In the movie "Kyurem vs. the Sword of Justice" it needs no other dragon: it holds the
// power of both, and changes in a burst of freezing blue light, a dark shape against it. So here: cold light bursts out behind it,
// the dragon's power, a stone as the games have it, comes down into its chest - Zekrom's, black, in blue lightning, or Reshiram's,
// white, in a ring of rose fire - ice shuts over it, and breaks on the new form. Its time over, the stone leaves it and it is itself.
// Used by main.js (SIGS.kyurem: scene). Depends on the engine's battle and fighter as form-scenes.js does.
import { between, burstSparks, easeOut, glow, inflow, middleOf, rgba, sparkle } from './origin-moves.js';
import { darken, drawBolt, drawRays, nameIt, playScene, pose, puff, roarRings, smooth, standIn, uneven } from './form-scenes.js';

const TAU = Math.PI * 2;
// (ticks: the cold light grows; the stone comes down into it; the ice shuts over it; it holds, the form changed in there; it roars; the light goes)
const FUSE = { cold: 28, stone: 30, ice: 12, hold: 10, roar: 26, fade: 12 };
// (ticks: ice comes up over it; the stone leaves; it shakes the ice off)
const PART = { ice: 12, leave: 16, off: 12 };
const NAVY = [12, 22, 66], ICE = [120, 200, 255], PALE_ICE = [214, 242, 255], WHITE = [255, 255, 255];
const ICE_SPECKS = [[0, WHITE, 1], [0.4, PALE_ICE, 1], [1, ICE, 0]];
// (each dragon's power: its stone, the light round it)
const ZEKROM = { stone: [[58, 62, 84], [8, 8, 18]], light: [70, 190, 255], deep: [90, 80, 255], fire: false };
const RESHIRAM = { stone: [[255, 255, 255], [196, 190, 206]], light: [255, 136, 60], deep: [255, 110, 214], fire: true };
const SPIKES = [[-0.95, 0.52, -0.5], [-0.62, 0.8, -0.28], [-0.3, 1.02, -0.1], [0.04, 1.16, 0.03], [0.36, 0.98, 0.14], [0.66, 0.76, 0.3], [0.96, 0.5, 0.5], [-0.46, 0.6, -0.34], [0.5, 0.58, 0.36], [-0.12, 0.7, -0.06], [0.2, 0.66, 0.1]];

/**
 * Kyurem's change of form.
 * @param {object} b  the engine's battle @param {object} kyurem  the fighter @param {() => void} change  gives it its other form
 * @param {object} into  the spec of that form
 */
export function kyuremScene(b, kyurem, change, into) {
  const fused = /BLACK|WHITE/i, parts = !fused.test(into.name), power = /BLACK/i.test(parts ? kyurem.name : into.name) ? ZEKROM : RESHIRAM;
  const st = { cold: 0, frost: 0, stone: null, storm: 0, ice: 0, broken: 0, power };
  return playScene(b, kyurem, scene => {
    scene.show('ground', ctx => drawFrost(ctx, kyurem, st));
    scene.show('top', (ctx, frame) => drawColdLight(ctx, kyurem, st, frame));
    const body = standIn(b, kyurem, scene, 'top');
    scene.show('top', (ctx, frame) => drawPower(ctx, kyurem, st, frame));
    return (parts ? comesApart : fuses)(b, kyurem, change, st, scene, body);
  });
}

const chestOf = f => { const at = middleOf(f); return { x: at.x + Math.cos(f.ang || 0) * f.bodyH * 0.12, y: at.y - f.bodyH * 0.02 }; };

function* fuses(b, kyurem, change, st, scene, body) {
  const { power } = st;
  scene.closeUp();
  pose(kyurem, ['Charge', 'Idle'], { loop: true });
  kyurem.heatRgb = NAVY;
  b.sfx?.('st27pc_ice_charge', 1, kyurem.x, 0.8); b.sfx?.('mf4_rumble', 0.5, kyurem.x, 0.9); b.sfx?.('lg13l_mystic_roar', 0.7, kyurem.x, 0.8);
  for (let t = 1; t <= FUSE.cold; t++) {
    st.cold = easeOut(t / 20); st.frost = easeOut(t / FUSE.cold); kyurem.heatTint = 0.88 * smooth(t / 18);
    inflow(b, middleOf(kyurem), kyurem.bodyH * 1.2, ICE_SPECKS, 2);
    darken(b, 0.62 * smooth(t / 16)); b.shakeAdd?.(0.006 + 0.012 * st.cold);
    yield;
  }
  b.sfx?.(power.fire ? 'flame_start' : 'elec_charge', 0.9, kyurem.x, 0.9); b.sfx?.('og11m_star_fall', 0.7, kyurem.x, 1);
  for (let t = 1; t <= FUSE.stone; t++) {   // (the stone: once round it, down into its chest)
    const p = t / FUSE.stone, to = chestOf(kyurem), turn = -Math.PI / 2 + p * TAU * 0.9, out = kyurem.bodyH * 0.95 * (1 - smooth(p));
    st.stone = { x: to.x + Math.cos(turn) * out, y: to.y + Math.sin(turn) * out * 0.8, k: easeOut(t / 8) * (1 - 0.5 * between(p, 0.85, 1)) };
    st.storm = smooth(between(p, 0.25, 1));
    darken(b, 0.62); b.shakeAdd?.(0.01 + 0.02 * p);
    yield;
  }
  st.stone = null;
  burstSparks(b, chestOf(kyurem), 22, [[0, WHITE, 1], [0.4, power.light, 1], [1, power.deep, 0]], 5);
  b.flash?.(power.light, 0.16, 5); b.sfx?.('dbk_ice_form', 1, kyurem.x, 0.9); b.sfx?.('og11ma_star_launch', 0.6, kyurem.x, 0.8);
  for (let t = 1; t <= FUSE.ice; t++) { st.ice = t / FUSE.ice; kyurem.heatRgb = mix(NAVY, ICE, st.ice); kyurem.heatTint = 0.92; darken(b, 0.62); b.shakeAdd?.(0.03); yield; }
  change();
  Object.assign(kyurem, { alpha: 0, ghost: true, heatRgb: PALE_ICE, heatTint: 0.92 });
  pose(kyurem, ['Charge', 'Idle'], { loop: true });
  for (let t = 1; t <= FUSE.hold; t++) { st.broken = 0.5 * t / FUSE.hold; darken(b, 0.62); b.shakeAdd?.(0.02 + 0.06 * st.broken); yield; }
  iceBreaks(b, kyurem, 34);
  st.ice = 0; st.broken = 0;
  b.flash?.(power.fire ? [255, 226, 214] : [206, 228, 255], 0.35, 9); b.shakeAdd?.(1);
  b.sfx?.('mf4_dragon_roar', 1, kyurem.x, 0.85); b.sfx?.('dbk_ice_shatter', 1, kyurem.x, 0.9); b.sfx?.(power.fire ? 'dbk_fire_burst' : 'dbma_thunder', 0.8, kyurem.x, 0.9);
  nameIt(b, kyurem);
  roarRings(b, kyurem, power.light);
  for (let t = 1; t <= FUSE.roar; t++) {
    st.cold = 1 - smooth(t / FUSE.roar); st.storm = 1 - between(t, 6, FUSE.roar); st.frost = 1 - t / (FUSE.roar + FUSE.fade);
    kyurem.heatTint = 0.92 * (1 - smooth(between(t, 0, 14)));
    darken(b, 0.62 * (1 - between(t, 0, 16)));
    yield;
  }
  body.shown = false; kyurem.alpha = 1;
  scene.pullBack();
  for (let t = 1; t <= FUSE.fade; t++) { st.frost = (1 - t / FUSE.fade) * FUSE.fade / (FUSE.roar + FUSE.fade); yield; }
}

/** Its time over: the stone rises out of it. */
function* comesApart(b, kyurem, change, st, scene, body) {
  pose(kyurem, ['Hurt', 'Idle'], { loop: true });
  kyurem.heatRgb = PALE_ICE;
  b.sfx?.('dbmc_frost_form', 0.8, kyurem.x, 1);
  for (let t = 1; t <= PART.ice; t++) { st.ice = 0.75 * t / PART.ice; st.frost = 0.6 * t / PART.ice; kyurem.heatTint = 0.92 * smooth(t / PART.ice); darken(b, 0.3 * t / PART.ice); yield; }
  const from = chestOf(kyurem), up = kyurem.bodyH * 1.2;
  change();
  Object.assign(kyurem, { alpha: 0, ghost: true, heatRgb: PALE_ICE, heatTint: 0.92 });
  b.sfx?.('og11m_star_fall', 0.5, kyurem.x, 1.4);
  for (let t = 1; t <= PART.leave; t++) { const p = t / PART.leave; st.stone = { x: from.x, y: from.y - up * p ** 1.6, k: Math.min(1, t / 4) * (1 - between(p, 0.6, 1)) }; st.broken = 0.5 * p; darken(b, 0.3); yield; }
  st.stone = null; st.ice = 0;
  iceBreaks(b, kyurem, 18);
  b.sfx?.('dbk_ice_shatter', 0.7, kyurem.x, 1.1); b.shakeAdd?.(0.3);
  nameIt(b, kyurem);
  for (let t = 1; t <= PART.off; t++) { kyurem.heatTint = 0.92 * (1 - smooth(t / PART.off)); st.frost = 0.6 * (1 - t / PART.off); darken(b, 0.3 * (1 - t / PART.off)); yield; }
  body.shown = false; kyurem.alpha = 1;
}

const mix = (a, c, k) => a.map((v, i) => Math.round(v + (c[i] - v) * k));

/** The ice round it flies apart. */
function iceBreaks(b, f, count) {
  const at = middleOf(f), h = f.bodyH;
  for (let i = 0; i < count; i++) {
    const a = i / count * TAU + Math.random() * 0.3, v = h * (0.03 + 0.035 * Math.random());
    b.fx?.add({ x: at.x + Math.cos(a) * h * 0.4, y: at.y + Math.sin(a) * h * 0.4,
      vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1.4, grav: 0.16, rot: Math.random() * TAU, vr: 0.2, life: 34, size: h * (0.05 + 0.06 * Math.random()), size1: 2, stops: [[0, WHITE, 1], [0.5, PALE_ICE, 0.95], [1, ICE, 0]], shape: 'shard', add: false, layer: 'top' });
  }
  burstSparks(b, at, count, ICE_SPECKS, 6);
}

/** The ground freezes round it. */
function drawFrost(ctx, f, st) {
  if (st.frost <= 0.01) return;
  const r = f.bodyH * 0.95 * easeOut(st.frost);
  ctx.save();
  ctx.translate(f.x, f.y); ctx.scale(1, 0.4);
  ctx.beginPath();
  for (let i = 0; i < 44; i++) { const a = i / 44 * TAU, d = r * (i % 2 ? 0.72 + 0.14 * uneven(i) : 0.92 + 0.2 * uneven(i)); ctx.lineTo(Math.cos(a) * d, Math.sin(a) * d); }
  ctx.closePath();
  const ice = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 1.1);
  [[0, WHITE, 0.75], [0.6, PALE_ICE, 0.6], [1, ICE, 0.25]].forEach(([k, rgb, a]) => ice.addColorStop(k, rgba(rgb, a * Math.min(1, st.frost * 2))));
  ctx.fillStyle = ice; ctx.fill();
  ctx.strokeStyle = rgba(WHITE, 0.7 * Math.min(1, st.frost * 2)); ctx.lineWidth = f.bodyH * 0.012; ctx.stroke();
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * TAU + uneven(i), d = r * (0.5 + 0.4 * uneven(i + 3));
    ctx.beginPath(); ctx.moveTo(Math.cos(a) * r * 0.15, Math.sin(a) * r * 0.15);
    ctx.lineTo(Math.cos(a + 0.12) * d * 0.6, Math.sin(a + 0.12) * d * 0.6); ctx.lineTo(Math.cos(a) * d, Math.sin(a) * d); ctx.stroke();
  }
  ctx.restore();
}

/** The burst of cold light behind it, and the fire ring or the lightning of the other dragon's power round it. */
function drawColdLight(ctx, f, st, frame) {
  const at = middleOf(f), h = f.bodyH, { power } = st;
  if (st.cold > 0.01) {
    const white = power.fire ? 1 - 0.75 * st.storm : 1;   // (the fire's own colours show against it)
    glow(ctx, at.x, at.y, h * 1.9 * st.cold, [50, 110, 255], 0.75 * st.cold);
    glow(ctx, at.x, at.y, h * 1.05 * st.cold, PALE_ICE, 0.8 * st.cold * white);
    drawRays(ctx, at, h * 2.4 * st.cold, [110, 180, 255], 0.85 * st.cold, frame, 30);
  }
  if (st.storm > 0.01 && power.fire) drawFireRing(ctx, at, h, st.storm, frame, false);
}

/** The ring of rose and gold fire turning round it (White Kyurem's Ice Burn in the movie); near: the half before it. */
function drawFireRing(ctx, at, h, k, frame, near) {
  const r = h * (1.35 - 0.45 * k), tongues = 40;
  ctx.save();
  ctx.beginPath(); ctx.rect(at.x - h * 3, near ? at.y : at.y - h * 3, h * 6, h * 3); ctx.clip();
  for (let i = 0; i < tongues; i++) {
    const a = i / tongues * TAU + frame * 0.11, wave = Math.sin(i * 2.7 + frame * 0.23), out = r * (1 + 0.06 * wave), x = at.x + Math.cos(a) * out, y = at.y + Math.sin(a) * out * 0.62;
    puff(ctx, x, y, h * (0.17 + 0.05 * wave), i % 4 ? [246, 96, 44] : [240, 96, 214], 0.6 * k);
    puff(ctx, x - Math.cos(a) * h * 0.05, y - Math.sin(a) * h * 0.03 - h * 0.03, h * 0.09, i % 3 ? [255, 190, 90] : [255, 176, 240], 0.75 * k);
  }
  ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
  for (let i = 0; i < 5; i++) {   // (streaks running round in it)
    const a = frame * (0.16 + 0.02 * i) + i * 1.3, q = r * (0.93 + 0.05 * i);
    ctx.strokeStyle = rgba(i % 2 ? [255, 236, 170] : [255, 190, 236], 0.6 * k); ctx.lineWidth = h * 0.016;
    ctx.beginPath(); ctx.ellipse(at.x, at.y, q, q * 0.62, 0, a, a + 0.9); ctx.stroke();
  }
  ctx.restore();
}

/** Over it: the lightning or the near half of the fire, the ice, the stone. */
function drawPower(ctx, f, st, frame) {
  const at = middleOf(f), h = f.bodyH, { power } = st;
  if (st.storm > 0.01) {
    if (power.fire) drawFireRing(ctx, at, h, st.storm, frame, true);
    else for (let i = 0; i < 9; i++) {
      const beat = Math.floor((frame + i * 2) / 4);
      if (uneven(i * 3 + beat) > 0.62) continue;
      const a = i / 9 * TAU + uneven(beat + i) * 0.8, d = h * (0.75 + 0.55 * uneven(i + beat * 2)), inner = h * 0.2;
      drawBolt(ctx, { x: at.x + Math.cos(a + 0.5) * inner, y: at.y + Math.sin(a + 0.5) * inner }, { x: at.x + Math.cos(a) * d, y: Math.min(f.y + h * 0.12, at.y + Math.sin(a) * d * 0.9) }, i % 3 ? power.light : power.deep, h * 0.017, i + beat, st.storm, 0.2);
    }
  }
  if (st.ice > 0.01) for (const [i, spike] of SPIKES.entries()) drawSpike(ctx, f, spike, easeOut(between(st.ice, 0.35 * uneven(i), 0.35 * uneven(i) + 0.6)), st.broken);
  if (st.stone && st.stone.k > 0.01) {
    const { x, y, k } = st.stone, r = h * 0.105 * k, ball = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
    ball.addColorStop(0, rgba(power.stone[0], 1)); ball.addColorStop(1, rgba(power.stone[1], 1));
    puff(ctx, x, y, r * 2.4, power.light, 0.55 * k); puff(ctx, x, y, r * 1.7, power.deep, 0.8 * k); glow(ctx, x, y, r * 4, power.light, 0.5 * k);
    ctx.fillStyle = ball; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    ctx.strokeStyle = rgba(power.light, 0.9); ctx.lineWidth = r * 0.16; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke();
    sparkle(ctx, x - r * 0.35, y - r * 0.4, r * 1.1, frame * 0.03, k);
    if (!power.fire) for (let i = 0; i < 3; i++) { const a = uneven(i + Math.floor(frame / 3)) * TAU; drawBolt(ctx, { x, y }, { x: x + Math.cos(a) * r * 3.4, y: y + Math.sin(a) * r * 3.4 }, power.light, r * 0.16, i + Math.floor(frame / 3), k, 0.25); }
  }
}

/** A spike of ice out of the ground before it, [where: -1 … 1, height, lean], its two faces lit unlike; cracks in it as it breaks. */
function drawSpike(ctx, f, [side, tall, lean], k, broken) {
  if (k <= 0) return;
  const h = f.bodyH * tall * k, w = f.bodyH * 0.13 * (0.7 + 0.3 * k);
  ctx.save();
  ctx.translate(f.x + side * f.bodyH * 0.62, f.y + f.bodyH * 0.05 * (1 - Math.abs(side)) - (f.z || 0) * 0.5); ctx.rotate(lean * 0.7);
  const face = (rgb, a, ...points) => { ctx.beginPath(); for (const p of points) ctx.lineTo(...p); ctx.closePath(); ctx.fillStyle = rgba(rgb, a); ctx.fill(); };
  face([236, 250, 255], 0.86, [-w, 0], [-w * 0.8, -h * 0.72], [0, -h], [w * 0.15, 0]);
  face([120, 186, 246], 0.86, [w * 0.15, 0], [0, -h], [w * 0.85, -h * 0.64], [w, 0]);
  face([176, 222, 255], 0.9, [-w * 0.3, 0], [-w * 0.2, -h * 0.66], [0, -h], [w * 0.15, 0]);
  ctx.strokeStyle = rgba(WHITE, 0.95); ctx.lineWidth = Math.max(0.8, w * 0.07); ctx.lineJoin = 'round';
  ctx.beginPath(); for (const p of [[-w, 0], [-w * 0.8, -h * 0.72], [0, -h], [w * 0.85, -h * 0.64], [w, 0]]) ctx.lineTo(...p); ctx.stroke();
  if (broken > 0) { ctx.beginPath(); ctx.moveTo(-w * 0.8, -h * 0.5); ctx.lineTo(-w * 0.1, -h * 0.42); ctx.lineTo(w * 0.1, -h * 0.6); ctx.lineTo(w * 0.8, -h * (0.6 - 0.5 * broken)); ctx.moveTo(-w * 0.1, -h * 0.42); ctx.lineTo(w * 0.2, -h * 0.2 * (1 - broken)); ctx.stroke(); }
  ctx.restore();
}
