// Eternatus's change into Eternamax Eternatus, the Darkest Day (the anime's Sword and Shield arc, JN042 to JN045; the games' battle at the
// Hammerlocke power plant): the sky over it turns to a whirl of black and crimson clouds, energy streams out of everywhere into the core in
// its chest until its body is nothing but that light, and the light uncoils into something many times its size, that roars. It cannot hold
// so much for long: its time over, the energy streams out of it again and it is itself.
// Used by main.js (SIGS.eternatus: scene). Depends on the engine's battle and fighter as form-scenes.js does.
import { between, easeOut, glow, inflow } from './origin-moves.js';
import { drawBolt, drawRays, puff, roarRings, smooth, uneven } from './form-scenes.js';
import { changeInLight, drawFlare, drawSwirl, sparksOut, specks } from './form-light.js';

const TAU = Math.PI * 2;
const CRIMSON = [255, 44, 92], ROSE = [255, 130, 160], VIOLET = [150, 40, 220], WHITE = [255, 255, 255];
/** Its light: the body turns to it, with these drifting over it. */
const LIGHT = { base: [186, 16, 66], flow: [[255, 84, 120], [92, 4, 84], [255, 150, 130]], halo: CRIMSON };
/** The clouds of the Darkest Day, from the rim of the whirl to its eye. */
const CLOUDS = [[22, 4, 16], [52, 6, 28], [104, 12, 44], [176, 28, 66]];
/** Where the core in its chest is: ahead of its middle, and up from its feet (State.on). */
const CORE = [0.12, 0.56];

/** How much bigger than any other giant it stands: 100 m, where Eternatus's 20 m are already the most a Pokémon is drawn at (patch 02). */
const TOWERING = 1.35;
/** Its body reaches up to its fingers; the engine's height for it, a common body's, only to its wrist: the camera cut the hand off. */
const TO_FINGERS = 1.85;
/** Eternamax's spec, made that big. */
export const eternamaxSpec = spec => ({ ...spec, rkGiant: TOWERING, bodyH: spec.bodyH * TO_FINGERS });

/**
 * Eternatus's change of form.
 * @param {object} b  the engine's battle @param {object} eternatus  the fighter @param {() => void} change  gives it its other form
 * @param {object} into  the spec of that form
 */
export function eternatusScene(b, eternatus, change, into) {
  return changeInLight(b, eternatus, change, (/ETERNAMAX/i.test(into.name) ? darkestDay : spent)(b, eternatus));
}

/** Into Eternamax. @returns {import('./form-light.js').Look} */
function darkestDay(b, f) {
  return {
    ...LIGHT, waits: true, dark: 0.74, says: 'ETERNAMAX!', ends: ['SpAttack', 'Attack', 'Idle'],
    ticks: { come: 56, light: 22, turn: 44, fade: 40 },
    sounds: {
      come: [['m8x_rumble_long', 1, 0.8], ['og11mb_pl_charge', 0.9, 0.7], ['og11_dark_whoosh', 0.8, 0.7]],
      light: [['mf_surge', 1, 0.7], ['dbma_thunder', 0.7, 0.8]],
      turn: [['mf_e_heartbeat', 1, 0.7], ['mf_ascent', 0.9, 0.6], ['dbma_thunder', 0.6, 0.7]],
      fade: [['mf4_dragon_roar', 1, 0.6], ['og11mb_pl_blast', 1, 0.8]],
    },
    back(ctx, st, frame) {
      const gone = 1 - smooth(st.fade), sky = skyOf(st);
      drawClouds(ctx, sky, smooth(st.come) * gone, frame);
      drawPillar(ctx, sky, st, (0.35 * st.light + 0.65 * st.turn) * gone);
      drawSwirl(ctx, ringOf(st, gone), [CRIMSON, VIOLET, ROSE], false, frame, 8);
    },
    front(ctx, st, frame) {
      const core = st.on(...CORE), gone = 1 - smooth(st.fade), pull = easeOut(st.come) * (1 - between(st.turn, 0.55, 1));
      drawStreams(ctx, core, st.h, pull, frame);
      glow(ctx, core.x, core.y, st.h * (0.35 + 0.3 * st.light), CRIMSON, 0.9 * st.come * (1 - st.turn));
      glow(ctx, core.x, core.y, st.h * 0.13, WHITE, st.come * (1 - st.light));
      drawSwirl(ctx, ringOf(st, gone), [CRIMSON, VIOLET, ROSE], true, frame, 8);
      strikes(ctx, st, frame, st.light * gone);
      if (st.fade > 0) {
        const at = st.at(), k = 1 - between(st.fade, 0, 0.7);
        drawRays(ctx, at, at.h * 1.7, CRIMSON, 0.7 * k, frame, 30);
        drawFlare(ctx, at, at.h * 1.6 * easeOut(st.fade * 3), CRIMSON, k);
      }
    },
    on: {
      come(st, t) { b.shakeAdd?.(0.004 + 0.016 * st.come); inflow(b, st.on(...CORE), st.h * 1.7, specks(CRIMSON), 2.2); if (t === 30) b.sfx?.('dbma_thunder', 0.5, f.x, 0.9); },
      light(st) { b.shakeAdd?.(0.03); inflow(b, st.on(...CORE), st.h * 1.7, specks(ROSE), 2.4); },
      turn(st, t) { st.body.size = 1 + 0.05 * Math.sin(t * 0.9) * st.turn; b.shakeAdd?.(0.03 + 0.05 * st.turn); if (t % 14 === 0) b.sfx?.('mf_e_heartbeat', 1, f.x, 0.7 + 0.2 * st.turn); },
      fade(st, t) {
        if (t > 1) return;
        st.body.size = 1;
        b.flash?.([255, 170, 190], 0.4, 10); b.shakeAdd?.(1.2);
        sparksOut(b, st.at(), CRIMSON, 50, 9);
        roarRings(b, f, CRIMSON);
      },
    },
  };
}

/** Its time over: back to itself. @returns {import('./form-light.js').Look} */
function spent(b, f) {
  return {
    ...LIGHT, waits: true, dark: 0.45,
    ticks: { light: 18, turn: 26, fade: 20 },
    sounds: { light: [['og11_dark_whoosh', 0.8, 0.8]], turn: [['mf_implode', 0.9, 0.8]], fade: [['mf4_rumble', 0.5, 1]] },
    front(ctx, st, frame) {
      const gone = 1 - smooth(st.fade);
      drawStreams(ctx, st.on(...CORE), st.h, st.light * gone, frame, true);
      strikes(ctx, st, frame, 0.6 * st.light * (1 - st.turn));
      const at = st.at();
      glow(ctx, at.x, at.y, at.h * 0.8, CRIMSON, 0.5 * st.turn * gone);
    },
    on: { turn(st) { b.shakeAdd?.(0.02); if (Math.random() < 0.6) sparksOut(b, st.at(), CRIMSON, 2, 6); } },
  };
}

/** The eye of the whirl in the sky, over its head. */
const skyOf = st => { const at = st.at(); return { x: at.x, y: at.y - at.h / 2 - st.h * 0.3, r: st.h * 1.75 }; };
/** The ring of energy that runs round it as it changes. */
const ringOf = (st, gone) => { const at = st.at(); return { x: at.x, y: at.y + at.h * 0.1, r: Math.max(at.w, st.h) * 0.72, tall: at.h * 0.9, k: Math.max(0.6 * st.light, st.turn) * gone }; };

/** The clouds of the Darkest Day: three arms winding round an eye that glows (k: how much of them there is). */
function drawClouds(ctx, { x, y, r }, k, frame) {
  if (k <= 0.01) return;
  const steps = 13;
  for (const [shade, rgb] of CLOUDS.entries())
    for (let arm = 0; arm < 3; arm++) for (let j = steps - 1; j >= 0; j--) {
      const out = j / (steps - 1), a = arm / 3 * TAU + out * 3.6 - frame * (0.02 + 0.02 * (1 - out)), d = r * (0.08 + 0.92 * out) * (0.55 + 0.45 * k);
      const size = r * (0.15 + 0.1 * out) * (1 - 0.2 * shade) * (0.85 + 0.3 * uneven(j * 5 + arm));
      if (shade === 3 && out > 0.5) continue;   // (only by the eye is it so bright)
      puff(ctx, x + Math.cos(a) * d, y + Math.sin(a) * d * 0.3 - size * 0.16 * shade, size, rgb, k * (shade === 3 ? 0.7 * (1 - out * 2) : 0.8 - 0.35 * out));
    }
  glow(ctx, x, y, r * 0.3, CRIMSON, 0.8 * k); glow(ctx, x, y, r * 0.1, ROSE, k);
}

/** Light standing between the eye of the whirl and the ground under it. */
function drawPillar(ctx, sky, st, k) {
  if (k <= 0.01) return;
  const at = st.at(), foot = at.y + at.h / 2, half = Math.max(at.w, st.h) * (0.2 + 0.25 * k);
  for (const [wide, rgb, a] of [[1.7, CRIMSON, 0.34], [1, CRIMSON, 0.5], [0.4, ROSE, 0.6]]) {   // (each a light drawn out tall: soft at both ends)
    ctx.save(); ctx.translate(at.x, (sky.y + foot) / 2); ctx.scale(half * wide, (foot - sky.y) * 0.72);
    glow(ctx, 0, 0, 1, rgb, a * k);
    ctx.restore();
  }
}

/** Energy streaming into the core from all round, each stream thick at its head, winding as it comes (out: leaving it instead). */
function drawStreams(ctx, core, h, k, frame, out = false) {
  if (k <= 0.01) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
  const place = (i, p) => {   // (p: 0 far away … 1 in the core)
    const left = 1 - p, a = i * 2.39996 + left * 1.5, d = h * (1.9 + 1.1 * uneven(i + 3)) * left ** 1.15;
    return [core.x + Math.cos(a) * d, core.y + Math.sin(a) * d * 0.72];
  };
  for (let i = 0; i < 16; i++) {
    const run = (frame * (0.017 + 0.012 * uneven(i)) + uneven(i + 9)) % 1.35, rgb = i % 4 === 3 ? VIOLET : i % 2 ? ROSE : CRIMSON;
    for (let j = 0; j < 14; j++) {
      const p = run - j * 0.026, q = p - 0.026;
      if (q < 0 || p > 1) continue;
      const [x0, y0] = place(i, out ? 1 - p : p), [x1, y1] = place(i, out ? 1 - q : q), thin = 1 - j / 14;
      for (const [w, c, a] of [[0.05, rgb, 0.35], [0.022, rgb, 0.9], [0.008, WHITE, 0.9]]) {
        ctx.strokeStyle = `rgba(${c},${a * k * thin * Math.min(1, p * 5)})`; ctx.lineWidth = h * w * thin;
        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
      }
    }
  }
  ctx.restore();
}

/** Crimson lightning out of the sky onto it and the ground beside it, now and then (k: how much). */
function strikes(ctx, st, frame, k) {
  if (k <= 0.05) return;
  const beat = Math.floor(frame / 5), at = st.at(), sky = skyOf(st);
  for (let i = 0; i < 3; i++) {
    const seed = beat * 3 + i;
    if (uneven(seed) > 0.25 + 0.45 * k) continue;
    const aside = (uneven(seed + 40) - 0.5) * 2;
    drawBolt(ctx, { x: sky.x + aside * sky.r * 0.5, y: sky.y }, { x: at.x + aside * at.w * 0.8, y: at.y + at.h * (0.1 + 0.4 * Math.abs(aside)) }, CRIMSON, Math.max(1.2, st.h * 0.018), seed, k * (1 - (frame % 5) / 6));
  }
}
