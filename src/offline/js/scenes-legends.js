// Legendary Pokémon's changes of form made in light (form-light.js), each brought on by its own thing, as in the anime:
//  - Silvally: a Memory flies in and slides into the drum at the side of its head; the drum turns and takes the type's colour, and a
//    blaze of that colour stands round it as its body changes ("Sun & Moon", Gladion's Silvally);
//  - Zacian, Zamazenta: the Rusted Sword and the Rusted Shield shine, are taken up, and the body goes up in white light, rays all round,
//    before it stands there crowned in gold ("Pokémon Journeys", against Eternatus);
//  - Landorus, Tornadus, Thundurus, Enamorus: the Reveal Glass shines on them and they change in marbled light; earth, wind, bolts or
//    petals then burst from them (the manga and the games: no film shows the change itself);
//  - Shaymin: a Gracidea touches it, gold light and orange streaks run round it, and it flies up as Sky Forme; back again without one;
//  - Keldeo: columns of shining water rise round it, and out of the light it steps with its great horn ("Kyurem vs. the Sword of Justice");
//  - Terapagos: a shell of white crystal grows round it, its facets take the colours of the types, and it bursts ("Pokémon Horizons");
//  - Palafin: water winds round it and bursts, and the hero stands there (Scarlet and Violet: no film shows it).
// Used by main.js (SIGS: scene).
import { between, easeOut, glow, inflow, rgba, sparkle } from './origin-moves.js';
import { drawBolt, drawRays, puff, roarRings, smooth, uneven } from './form-scenes.js';
import { changeInLight, drawBlaze, drawBlown, drawChunk, drawPetal, drawSwirl, rgbOf, sideOf, sparksOut, specks } from './form-light.js';

const TAU = Math.PI * 2;
const WHITE = [255, 255, 255], GOLD = [255, 210, 74], INK = [40, 36, 52];
/** Out of nothing, there, and gone again (t: 0 … 1). */
const swell = t => Math.sin(Math.PI * Math.max(0, Math.min(1, t)));

/** Something drawn about (x, y), size px big, turned: draw(ctx) in units of its size. */
function placed(ctx, x, y, size, turn, a, draw) {
  if (a <= 0.01 || size <= 0) return;
  ctx.save();
  ctx.globalAlpha *= a; ctx.translate(x, y); ctx.rotate(turn); ctx.scale(size, size); ctx.lineJoin = ctx.lineCap = 'round';
  draw(ctx);
  ctx.restore();
}
function shape(ctx, points, fill, line = INK, width = 0.03) {
  ctx.beginPath(); for (const [x, y] of points) ctx.lineTo(x, y); ctx.closePath();
  ctx.fillStyle = rgba(fill, 1); ctx.fill();
  if (width) { ctx.strokeStyle = rgba(line, 1); ctx.lineWidth = width; ctx.stroke(); }
}

// ---------- Silvally ----------

/**
 * @param {object} b  the engine's battle @param {object} f  the fighter @param {() => void} change  gives it its other form
 * @param {object} into  the spec of that form @param {Record<string, string>} typeColors  a colour (#rrggbb) for each type
 */
export function silvallyScene(b, f, change, into, typeColors) {
  const [type] = into.types, rgb = rgbOf(typeColors[type]), pale = rgb.map(v => v + (255 - v) * 0.6 | 0), out = type === 'normal';   // (Normal: its Memory comes out again)
  return changeInLight(b, f, change, {
    ticks: { come: 28, light: 14, turn: 20, fade: 24 }, again: { come: 12, light: 8, turn: 12, fade: 14 }, waits: true,
    base: [246, 246, 255], flow: [pale, rgb, WHITE, pale], halo: rgb,
    sounds: { come: [['og11ma_star_launch', 0.5, 1.5]], light: [['og11ma_lock', 0.9, 1.1], ['whirl', 0.5, 1.4]], turn: [['mf_rise', 0.7, 1.2]], fade: [['mega_xy_chime', 0.6, 1.2], ['og11mb_hf_ring', 0.5, 1.2]] },
    back(ctx, st, frame) {
      const at = st.at();
      glow(ctx, at.x, at.y, st.h * 1.1, rgb, 0.6 * st.aura);
      drawBlaze(ctx, at, st.h * 1.15, [rgb, pale, rgb], st.aura, frame, 34);
    },
    front(ctx, st, frame) {
      const at = st.on(0.55, 0.7), h = st.h, side = sideOf(f), k = out ? 1 - st.come : st.come, near = smooth(between(k, 0, 0.85));
      // (the Memory: in from behind it, spinning, on a streak of white, and into its slot)
      if (st.come < 1) {
        const x = at.x - side * h * 1.9 * (1 - near), y = at.y - h * (0.75 * (1 - near) - 0.35 * swell(near)), r = h * 0.13 * (1 - 0.4 * between(k, 0.85, 1));
        for (let i = 1; i < 9; i++) glow(ctx, x - side * h * 0.07 * i * (1 - near * 0.7), y - h * 0.026 * i * (1 - near), r * (1.1 - i * 0.09), i % 2 ? WHITE : pale, 0.5 * (1 - i / 9));
        placed(ctx, x, y, r, frame * 0.3, 1, g => {
          g.scale(1, 0.45 + 0.5 * Math.abs(Math.cos(k * 7)));
          for (const [size, c] of [[1, INK], [0.9, rgb], [0.52, pale], [0.3, INK]]) { g.fillStyle = rgba(c, 1); g.beginPath(); g.arc(0, 0, size, 0, TAU); g.fill(); }
          g.strokeStyle = rgba(WHITE, 0.8); g.lineWidth = 0.1; g.beginPath(); g.arc(0, 0, 0.72, -2.4, -1.3); g.stroke();
        });
      }
      // (the drum: a ring with a bar across, turning ever slower till it stops in the type's colour)
      const lit = Math.min(1, between(st.come, 0.85, 1) + st.light) * (1 - between(st.fade, 0.5, 1));
      glow(ctx, at.x, at.y, h * 0.3, rgb, 0.9 * lit);
      placed(ctx, at.x, at.y, h * 0.12, 9 * easeOut((st.light + st.turn) / 2) * Math.PI - 0.7, lit, g => {
        for (const [w, c] of [[0.5, rgb], [0.2, WHITE]]) { g.strokeStyle = rgba(c, 1); g.lineWidth = w; g.beginPath(); g.arc(0, 0, 0.85, 0, TAU); g.moveTo(-0.85, 0); g.lineTo(0.85, 0); g.stroke(); }
      });
      if (st.come > 0.85 && st.light < 0.7) sparkle(ctx, at.x, at.y, h * 0.42 * swell((st.come - 0.85 + st.light) / 0.85), 0.4, 0.95);
      if (st.turn < 1) drawSwirl(ctx, { ...st.at(), r: h * 0.75, tall: h * 0.8, k: 0.9 * st.aura }, [rgb, pale, WHITE], true, frame);
    },
    on: { fade(st, t) { if (t === 1) { sparksOut(b, st.at(), rgb, 30, 4.5); b.flash?.(rgb, 0.1, 5); } } },
  });
}

// ---------- Zacian and Zamazenta ----------

const RUSTED_SWORD = g => {
  shape(g, [[-0.62, -0.13], [0.06, -0.15], [0.06, 0.15], [-0.62, 0.13], [-0.78, 0]], [104, 102, 112]);
  shape(g, [[-0.62, -0.13], [-0.5, -0.13], [-0.56, 0.13], [-0.62, 0.13], [-0.78, 0]], [122, 66, 78]);
  g.strokeStyle = rgba([176, 180, 190], 1); g.lineWidth = 0.035; g.beginPath(); for (const x of [-0.42, -0.3, -0.18]) { g.moveTo(x, -0.07); g.lineTo(x + 0.05, 0.07); } g.stroke();
  shape(g, [[0.16, -0.02], [0.62, -0.05], [0.62, 0.06], [0.16, 0.05]], [122, 66, 78]);
  shape(g, [[0.04, -0.34], [0.2, -0.24], [0.22, 0.24], [0.04, 0.36], [0.08, 0]], [120, 118, 128]);
  shape(g, [[0.6, -0.15], [0.78, -0.17], [0.72, -0.06], [0.82, 0], [0.72, 0.07], [0.78, 0.18], [0.6, 0.16]], [120, 118, 128]);
};
const RUSTED_SHIELD = g => {
  shape(g, [[-0.62, -0.5], [-0.3, -0.36], [-0.12, -0.52], [0.24, -0.42], [0.62, -0.56], [0.6, 0], [0.42, 0.2], [0.34, 0.42], [0, 0.66], [-0.3, 0.34], [-0.5, 0.06]], [112, 110, 120]);
  shape(g, [[0.36, -0.46], [0.62, -0.56], [0.6, 0], [0.44, 0.16], [0.36, -0.1]], [126, 62, 76]);
  shape(g, [[-0.3, 0.14], [0, 0.38], [0.34, 0.36], [0, 0.66], [-0.3, 0.34]], [126, 62, 76]);
  g.strokeStyle = rgba(INK, 1); g.lineWidth = 0.055; g.beginPath(); g.moveTo(-0.2, -0.38); g.lineTo(0.22, -0.02); g.moveTo(-0.34, 0.02); g.lineTo(0.26, 0.04); g.moveTo(0.08, -0.26); g.lineTo(0, 0.3); g.stroke();
};
const crowned = { ticks: { come: 30, light: 16, turn: 20, fade: 28 }, waits: true, dark: 0.55, ends: ['RearUp', 'Charge', 'Idle'] };

/** The hero's old weapon rises, shines and is taken up; rays of white; then the gold of the crown runs round it. */
function crownScene(b, f, change, { gear, size, at, turn, ...look }) {
  return changeInLight(b, f, change, { ...crowned, ...look,
    sounds: { come: [['og11ma_glint', 0.6, 0.8], ['og11m_star_gather', 0.5, 1]], light: [['aa12pb_steel_clang', 0.6, 0.9], ['mf_rise', 0.8, 0.9]], turn: [['mega_xy_charge', 0.6, 1.1]], fade: [['lm17pd_howl', 0.9, 0.95], ['aa12pb_steel_clang', 0.7, 1.4], ['mf_b_boom', 0.5, 1.2]] },
    back(ctx, st, frame) {
      const c = st.at(), burst = st.light * (1 - between(st.fade, 0, 0.7));
      glow(ctx, c.x, c.y, st.h * (1 + 0.5 * st.turn), look.halo, 0.8 * st.aura);
      drawRays(ctx, c, st.h * (1.1 + 1.3 * easeOut(st.turn)), look.halo, burst, frame, 26);
    },
    front(ctx, st, frame) {
      const { h } = st, c = st.at(), to = st.on(...at), up = smooth(between(st.come, 0, 0.45)), take = smooth(between(st.come, 0.55, 1)), side = sideOf(f);
      if (st.light < 1) {
        // (it rises out of the ground before it, shines through, and comes to it)
        const x = f.x + side * h * 0.62 + (to.x - f.x - side * h * 0.62) * take, y = f.y - h * (0.05 + 0.75 * up) + (to.y - f.y + h * 0.8) * take, a = Math.min(1, st.come * 5) * (1 - st.light);
        glow(ctx, x, y, h * 0.55, look.halo, (0.3 + 0.7 * up) * a);
        placed(ctx, x, y, h * size, turn * side * (0.4 + 0.6 * take), a, g => {
          if (side > 0) g.scale(-1, 1);   // (the blade out ahead of its mouth)
          gear(g);
          g.globalCompositeOperation = 'source-over'; g.globalAlpha *= smooth(between(st.come, 0.3, 0.85)); shineOver(g, gear, look.base);
        });
        sparkle(ctx, x, y, h * 0.4 * swell(between(st.come, 0.35, 0.75)), 0.3, 0.9);
      }
      const gold = swell(between(st.fade, 0.02, 0.95));
      drawSwirl(ctx, { x: c.x, y: c.y, r: h * (0.7 + 0.35 * st.fade), tall: h * 0.9, k: gold }, [GOLD, [255, 240, 170]], true, frame, 7);
      for (let i = 0; i < 6; i++) sparkle(ctx, c.x + (uneven(i) - 0.5) * h * 1.3, c.y + (uneven(i + 9) - 0.5) * h, h * 0.12 * swell(st.fade * 1.6 - i * 0.1), 0, 1, [255, 244, 190]);
    },
    on: {
      come(st, t) { if (t % 2) inflow(b, st.at(), st.h, specks(look.halo), 2); },
      fade(st, t) { if (t === 1) { roarRings(b, f, look.halo); sparksOut(b, st.at(), GOLD, 34, 5); b.flash?.(look.base, 0.2, 6); } },
    },
  });
}
/** The same thing again, all of it this colour (its shape in light). */
function shineOver(g, gear, rgb) {
  const plain = new Proxy(g, { get: (o, k) => (typeof o[k] === 'function' ? o[k].bind(o) : o[k]), set: (o, k, v) => { o[k] = k === 'fillStyle' || k === 'strokeStyle' ? rgba(rgb, 1) : v; return true; } });
  gear(plain);
}
export const zacianScene = (b, f, change) => crownScene(b, f, change, {
  gear: RUSTED_SWORD, size: 0.5, turn: 0.12, at: [1.2, 0.58],
  base: [226, 248, 255], flow: [[140, 226, 255], WHITE, [176, 160, 255], [190, 240, 255]], halo: [128, 160, 255],
});
export const zamazentaScene = (b, f, change) => crownScene(b, f, change, {
  gear: RUSTED_SHIELD, size: 0.42, turn: 0, at: [0.85, 0.62],
  base: [255, 246, 230], flow: [[255, 170, 190], WHITE, [255, 110, 110], [255, 226, 170]], halo: [255, 96, 120],
});

// ---------- the Forces of Nature ----------

/** The Reveal Glass: a clear glass in a grey chain, white carved stone round it, two pink gems, a blue and a green wing. */
function drawRevealGlass(ctx, x, y, size, a, shine, rgb) {
  placed(ctx, x, y, size, 0, a, g => {
    const stone = [240, 238, 228];
    shape(g, [[-0.4, -0.3], [-0.62, -0.02], [-0.56, 0.16], [-0.3, 0.1]], [84, 140, 214]); shape(g, [[0.4, -0.3], [0.62, -0.02], [0.56, 0.16], [0.3, 0.1]], [62, 160, 88]);
    shape(g, [[-0.12, -0.62], [-0.4, -0.58], [-0.42, -0.34], [0, -0.42]], [255, 150, 120]); shape(g, [[0.12, -0.62], [0.4, -0.58], [0.42, -0.34], [0, -0.42]], [255, 150, 120]);
    for (const s of [-1, 1]) {
      shape(g, [[0, -0.8], [0.09 * s, -0.66], [0.26 * s, -0.42], [0.16 * s, -0.36], [0, -0.52]], stone);
      shape(g, [[0.4 * s, -0.66], [0.64 * s, -0.6], [0.62 * s, -0.36], [0.46 * s, -0.36], [0.5 * s, -0.5], [0.4 * s, -0.5]], stone);
      shape(g, [[0.5 * s, 0.12], [0.66 * s, 0.1], [0.66 * s, 0.46], [0.42 * s, 0.7], [0, 0.82], [0, 0.54], [0.34 * s, 0.4]], stone);
      g.fillStyle = rgba([255, 84, 130], 1); g.beginPath(); g.arc(0.25 * s, -0.5, 0.065, 0, TAU); g.fill();
    }
    g.fillStyle = rgba([188, 206, 220], 1); g.strokeStyle = rgba([150, 152, 164], 1); g.lineWidth = 0.11; g.beginPath(); g.ellipse(0, 0.02, 0.42, 0.5, 0, 0, TAU); g.fill(); g.stroke();
    g.setLineDash([0.07, 0.05]); g.strokeStyle = rgba(INK, 0.8); g.lineWidth = 0.03; g.stroke(); g.setLineDash([]);
    g.save(); g.beginPath(); g.ellipse(0, 0.02, 0.365, 0.445, 0, 0, TAU); g.clip();
    g.fillStyle = rgba(rgb, 0.85 * shine); g.fillRect(-0.5, -0.5, 1, 1);
    g.fillStyle = rgba(WHITE, 0.75); for (const [u, w] of [[-0.6 + shine, 0.16], [-0.34 + shine, 0.06]]) { g.beginPath(); g.moveTo(u, -0.5); g.lineTo(u + w, -0.5); g.lineTo(u + w - 0.5, 0.5); g.lineTo(u - 0.5, 0.5); g.fill(); }
    g.fillStyle = rgba(WHITE, shine ** 3); g.fillRect(-0.5, -0.5, 1, 1);
    g.restore();
  });
}
const FORCES = {
  LANDORUS: { base: [255, 236, 196], flow: [[255, 170, 96], WHITE, [214, 130, 70], [255, 220, 130]], halo: [255, 160, 70], sound: ['rock', 0.8, 0.9], bursts: earthBursts },
  TORNADUS: { base: [232, 255, 226], flow: [[140, 226, 130], WHITE, [190, 150, 240], [210, 255, 200]], halo: [140, 230, 130], sound: ['dbj_wind_gust', 0.9, 1], bursts: windBursts },
  THUNDURUS: { base: [226, 240, 255], flow: [[110, 170, 255], WHITE, [255, 230, 110], [180, 210, 255]], halo: [90, 150, 255], sound: ['thunder', 0.8, 1.1], bursts: boltsBurst },
  ENAMORUS: { base: [255, 232, 244], flow: [[255, 150, 200], WHITE, [230, 90, 150], [255, 210, 230]], halo: [255, 120, 186], sound: ['dbme_sun_bloom', 0.8, 1.1], bursts: petalsBurst },
};
export function forceScene(b, f, change) {
  const { sound, bursts, ...look } = FORCES[f.name.match(/^\w+/)[0]] || FORCES.LANDORUS;
  return changeInLight(b, f, change, { ...look,
    ticks: { come: 28, light: 14, turn: 18, fade: 24 }, again: { come: 12, light: 8, turn: 10, fade: 16 }, waits: true,
    sounds: { come: [['og11ma_glint', 0.6, 1]], light: [['og11m_choir', 0.4, 1.2], ['mf_rise', 0.6, 1]], turn: [['mega_xy_charge', 0.4, 1.2]], fade: [sound, ['mega_xy_chime', 0.5, 1.1]] },
    back(ctx, st, frame) {
      const c = st.at();
      glow(ctx, c.x, c.y, st.h * 1.05, look.halo, 0.6 * st.aura);
      bursts(ctx, c, st.h, st.fade, frame, false);
    },
    front(ctx, st, frame) {
      const { h } = st, c = st.at(), side = sideOf(f), size = h * 0.42, up = easeOut(st.come * 1.8), a = Math.min(1, st.come * 4) * (1 - between(st.turn, 0.3, 1));
      const x = f.x + side * h * 1.02, y = c.y + h * 0.35 * (1 - up), shine = smooth(between(st.come, 0.4, 1));
      // (what the glass throws back at it: a beam that widens to its whole body)
      if (a > 0 && shine > 0) {
        const light = ctx.createLinearGradient(x, y, c.x, c.y), reach = h * 0.55;
        light.addColorStop(0, rgba(WHITE, 0.85 * a * shine)); light.addColorStop(1, rgba(look.halo, 0));
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = light;
        ctx.beginPath(); ctx.moveTo(x, y - size * 0.4); ctx.lineTo(c.x, c.y - reach); ctx.lineTo(c.x, c.y + reach); ctx.lineTo(x, y + size * 0.4); ctx.fill(); ctx.restore();
        glow(ctx, x, y, size * 1.6, look.halo, 0.7 * a * shine);
      }
      drawRevealGlass(ctx, x, y, size, a, shine, look.halo);
      if (st.come < 1) sparkle(ctx, x - size * 0.16, y - size * 0.2, size * 1.1 * swell(between(st.come, 0.45, 0.95)), 0.2, 0.95);
      bursts(ctx, c, h, st.fade, frame, true);
    },
    on: { fade(st, t) { if (t === 1) { sparksOut(b, st.at(), look.halo, 24, 4.5); b.flash?.(look.halo, 0.1, 5); } } },
  });
}
// (what bursts from each as it stands in its other form: k 0 … 1, the half behind it, then the half before it)
function windBursts(ctx, at, h, k, frame, before) {
  drawSwirl(ctx, { x: at.x, y: at.y, r: h * (0.6 + 0.75 * easeOut(k)), tall: h * 1.1, k: swell(k) }, [WHITE, [170, 240, 160], [210, 200, 255]], before, frame * 1.6, 9);
}
function earthBursts(ctx, at, h, k, frame, before) {
  if (k <= 0 || k >= 1) return;
  for (let i = before ? 1 : 0; i < 22; i += 2) {
    const a = uneven(i) * TAU, d = h * (0.3 + 0.95 * easeOut(k) * (0.6 + 0.5 * uneven(i + 3)));
    puff(ctx, at.x + Math.cos(a) * d, at.y + h * 0.45 + Math.sin(a) * d * 0.28 - h * 0.3 * k, h * (0.14 + 0.2 * k), i % 4 < 2 ? [214, 170, 110] : [176, 126, 78], 0.55 * (1 - k));
    if (i < 14) drawChunk(ctx, at.x + Math.cos(a) * d * 0.9, at.y + h * 0.4 - h * 1.1 * swell(k) * (0.4 + 0.6 * uneven(i + 5)), h * (0.05 + 0.04 * uneven(i + 6)), k * 6 + i, [[226, 176, 120], [170, 118, 74], [110, 72, 48]], i, 1 - k ** 3);
  }
}
function boltsBurst(ctx, at, h, k, frame, before) {
  if (k <= 0 || k >= 1) return;
  for (let i = before ? 1 : 0; i < 8; i += 2) {
    const a = (i + uneven(i + Math.floor(frame / 4))) / 8 * TAU, r = h * (0.9 + 0.6 * uneven(i + 4));
    drawBolt(ctx, at, { x: at.x + Math.cos(a) * r, y: at.y + Math.sin(a) * r * 0.8 }, i % 4 < 2 ? [120, 170, 255] : [255, 226, 90], h * 0.018, i + Math.floor(frame / 3), (1 - k) * (0.6 + 0.4 * uneven(i + frame)));
  }
}
function petalsBurst(ctx, at, h, k, frame, before) { if (before) drawBlown(ctx, at, h * 1.1, [[255, 140, 190], [255, 200, 224], [232, 84, 140]], k, 22); }

// ---------- Shaymin ----------

/** A Gracidea: six petals, red to pink, yellow stamens round a white heart, two leaves. */
function drawGracidea(ctx, x, y, size, turn, a) {
  placed(ctx, x, y, size, turn, a, g => {
    drawPetal(g, 0.2, 0.25, 0.9, 0.5, [92, 168, 40]); drawPetal(g, 0.1, 0.3, 0.8, 1.25, [74, 146, 34]);
    for (let i = 0; i < 6; i++) drawPetal(g, 0, 0, 0.95, i / 6 * TAU - 1.2, [255, 104, 112]);
    g.fillStyle = rgba([255, 236, 232], 1); g.beginPath(); g.arc(0, 0, 0.15, 0, TAU); g.fill();
    g.fillStyle = rgba([255, 226, 60], 1); for (let i = 0; i < 6; i++) { const v = i / 6 * TAU - 0.7; g.beginPath(); g.arc(Math.cos(v) * 0.34, Math.sin(v) * 0.34, 0.065, 0, TAU); g.fill(); }
  });
}
export function shayminScene(b, f, change, into) {
  const sky = into.types.includes('flying'), petals = sky ? [[255, 120, 150], [255, 190, 210], WHITE] : [[122, 200, 80], [180, 230, 120], [255, 150, 180]];
  const flow = sky ? [[255, 176, 60], [230, 255, 120], WHITE, [255, 214, 90]] : [[150, 226, 110], WHITE, [220, 255, 150], [255, 190, 210]], halo = sky ? [255, 214, 70] : [140, 226, 100];
  return changeInLight(b, f, change, {
    ticks: { come: sky ? 26 : 4, light: 12, turn: 18, fade: 22 }, again: { come: sky ? 12 : 2, light: 8, turn: 12, fade: 14 }, waits: true, dark: 0.35,
    base: sky ? [255, 252, 196] : [236, 255, 206], flow, halo,
    sounds: { come: [['twinkle', 0.6, 1.1]], light: [['heal', 0.6, 1.2], ['og11m_star_gather', 0.5, 1.2]], turn: [['whirl', 0.5, 1.4]], fade: [['dbme_sun_bloom', 0.8, 1.2], ...(sky ? [['wing_flap', 0.7, 1.3]] : [])] },
    back(ctx, st, frame) {
      const c = st.at();
      glow(ctx, c.x, c.y, st.h * 1.3, halo, 0.7 * st.aura);
      drawSwirl(ctx, { x: c.x, y: c.y, r: st.h * 0.95, tall: st.h * 1.2, k: st.aura }, flow, false, frame, 8);
    },
    front(ctx, st, frame) {
      const c = st.at(), { h } = st, near = smooth(between(st.come, 0, 0.8)), side = sideOf(f);
      if (sky && st.light < 1) {   // (the flower comes down on its head, swaying)
        const x = c.x + side * h * (0.9 * (1 - near) + 0.12 * Math.sin(near * 9) * (1 - near)), y = c.y - h * (0.55 + 0.75 * (1 - near));
        glow(ctx, x, y, h * 0.6, [255, 150, 170], 0.5 * Math.min(1, st.come * 4) * (1 - st.light));
        drawGracidea(ctx, x, y, h * 0.3, 0.5 * Math.sin(near * 7), Math.min(1, st.come * 5) * (1 - st.light));
        sparkle(ctx, x, y, h * 0.55 * swell(between(st.come, 0.7, 1)), 0, 1, [255, 250, 200]);
      }
      drawSwirl(ctx, { x: c.x, y: c.y, r: h * 0.95, tall: h * 1.2, k: st.aura }, flow, true, frame, 8);
      drawBlown(ctx, c, h * 1.25, petals, st.fade, 20);
    },
    on: {
      come(st, t) { if (sky && t > 14) sparksOut(b, st.at(), [255, 240, 140], 1, 1.4); },
      turn(st, t) { if (sky) st.body.dy = -st.h * 0.25 * swell(t / 36); },
      fade(st, t) { if (sky) st.body.dy *= 0.85; if (t === 1) sparksOut(b, st.at(), halo, 24, 4); },
    },
  });
}

// ---------- water: Keldeo and Palafin ----------

const DEEP = [28, 92, 220], BLUE = [70, 160, 255], PALE = [190, 236, 255];
/** A column of shining water standing on the ground at (x, y), its top welling over (k: 0 … 1 of its height). */
function drawColumn(ctx, x, y, w, tall, k, frame, seed) {
  const h = tall * k;
  if (h < 1) return;
  const edge = (side, v, size) => x + side * w * size * (0.78 + 0.32 * v ** 3 + 0.09 * Math.sin(v * 9 - frame * 0.32 + seed * 5 + side));
  const body = (size, fill, a) => {
    ctx.beginPath();
    for (let i = 0; i <= 12; i++) ctx.lineTo(edge(-1, i / 12, size), y - h * i / 12);
    for (let i = 12; i >= 0; i--) ctx.lineTo(edge(1, i / 12, size), y - h * i / 12);
    ctx.globalAlpha = a; ctx.fillStyle = fill; ctx.fill();
  };
  const shade = ctx.createLinearGradient(0, y, 0, y - h);
  [[0, PALE, 0.95], [0.18, BLUE, 0.85], [0.6, DEEP, 0.8], [1, PALE, 0.9]].forEach(([at, c, a]) => shade.addColorStop(at, rgba(c, a)));
  ctx.save();
  body(1, shade, 0.9); body(0.5, rgba(BLUE, 1), 0.55);
  ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
  for (let i = 0; i < 9; i++) {   // (light running up in it)
    const v = (frame * (0.03 + 0.02 * uneven(i + seed)) + uneven(i * 3 + seed)) % 1, len = 0.16 + 0.12 * uneven(i + 5), lane = (uneven(i + seed * 2) - 0.5) * 1.3;
    ctx.globalAlpha = 0.8 * swell(v); ctx.strokeStyle = rgba(i % 3 ? PALE : WHITE, 1); ctx.lineWidth = w * (0.05 + 0.07 * uneven(i + 2));
    ctx.beginPath(); ctx.moveTo(x + lane * w, y - h * v); ctx.lineTo(x + lane * w * 1.05, y - h * Math.min(1, v + len)); ctx.stroke();
  }
  ctx.restore();
  for (let i = 0; i < 9; i++) {   // (its top wells over in foam)
    const u = (i % 5 - 2) / 2, v = Math.sin(frame * 0.3 + i * 2.1 + seed);
    puff(ctx, x + u * w * 1.15, y - h - w * (0.28 - 0.3 * u * u + 0.12 * v) + (i > 4 ? w * 0.3 : 0), w * (0.52 + 0.1 * v), i > 4 ? PALE : WHITE, 0.85);
  }
  glow(ctx, x, y, w * 2, BLUE, 0.6);
  for (let i = 0; i < 9; i++) { const t = (frame * 0.035 + uneven(i + seed)) % 1; puff(ctx, x + (uneven(i + seed * 3) - 0.5) * w * (2.2 + 3 * t), y - h - w * 1.3 * swell(t * 0.9) + w * 2.6 * t * t, w * (0.1 + 0.08 * uneven(i + 1)), i % 2 ? PALE : WHITE, 1 - t * t); }
}
/** A splash all round as the water falls: a crown of drops and a ring of foam on the ground (k: 0 … 1). */
function drawSplash(ctx, f, h, k) {
  if (k <= 0 || k >= 1) return;
  const r = h * (0.4 + 1.1 * easeOut(k)), y = f.y - f.z;
  ctx.save();
  for (const [w, c, a] of [[0.13, BLUE, 0.5], [0.05, PALE, 0.9]]) { ctx.strokeStyle = rgba(c, a * (1 - k)); ctx.lineWidth = h * w * (1 - 0.6 * k); ctx.beginPath(); ctx.ellipse(f.x, y, r, r * 0.3, 0, 0, TAU); ctx.stroke(); }
  ctx.restore();
  for (let i = 0; i < 30; i++) {
    const a = i / 30 * TAU, d = r * (0.7 + 0.5 * uneven(i)), up = h * (0.5 + 0.8 * uneven(i + 8)) * swell(Math.min(1, k * 1.25));
    puff(ctx, f.x + Math.cos(a) * d, y + Math.sin(a) * d * 0.3 - up, h * (0.025 + 0.04 * uneven(i + 15)), i % 3 ? BLUE : PALE, 0.95 * (1 - k ** 3));
  }
}

const COLUMNS = 9;   // (none right before it)
export function keldeoScene(b, f, change) {
  const column = (ctx, st, frame, before) => {
    for (let i = 0; i < COLUMNS; i++) {
      const a = (i + 0.3) / COLUMNS * TAU, front = Math.sin(a) > 0, up = easeOut(between(st.come, i * 0.07, i * 0.07 + 0.55)) * (1 - smooth(between(st.fade, 0, 0.45)));
      if (front === before && !(front && Math.abs(Math.cos(a)) < 0.6)) drawColumn(ctx, f.x + Math.cos(a) * st.h * 1.05, f.y - f.z + Math.sin(a) * st.h * 0.3, st.h * 0.13, st.h * (front ? 0.75 : 1.75) * (0.85 + 0.3 * uneven(i + 2)), up, frame, i);
    }
  };
  return changeInLight(b, f, change, {
    ticks: { come: 36, light: 14, turn: 18, fade: 28 }, waits: true, dark: 0.55, ends: ['RearUp', 'Charge', 'Idle'],
    base: [222, 244, 255], flow: [BLUE, WHITE, [120, 214, 255], [96, 130, 255]], halo: [90, 170, 255],
    sounds: { come: [['hh39a_water_rise', 0.9, 1.1], ['water_charge', 0.6, 1]], light: [['mf_rise', 0.8, 1.1]], turn: [['mega_xy_charge', 0.6, 1.2]], fade: [['rb9_water_crash', 0.8, 1.1], ['blade', 0.6, 1.2]] },
    back(ctx, st, frame) {
      const c = st.at();
      column(ctx, st, frame, false);
      glow(ctx, c.x, c.y, st.h * 1.2, BLUE, 0.7 * st.aura);
      drawRays(ctx, c, st.h * 1.5, [130, 200, 255], st.turn * (1 - between(st.fade, 0, 0.6)), frame, 18);
    },
    front(ctx, st, frame) {
      const { h } = st;
      column(ctx, st, frame, true);
      drawSplash(ctx, f, h, st.fade);
      const tip = st.on(0.5, 0.95), k = swell(between(st.fade, 0, 0.8));   // (its new horn flashes along its length)
      glow(ctx, tip.x, tip.y, h * 0.35, [150, 220, 255], k); sparkle(ctx, tip.x, tip.y, h * 0.5 * k, 0.5, 1);
      for (let i = 0; i < 26; i++) {   // (drops hanging in the air all round, glittering)
        const t = (frame * 0.006 * (0.6 + uneven(i)) + uneven(i + 12)) % 1, a = Math.min(st.come * 2, 1) * (1 - st.fade) * swell(t);
        sparkle(ctx, f.x + (uneven(i + 3) - 0.5) * h * 2.8, f.y - h * (0.1 + 1.7 * t), h * 0.035, 0, a, PALE);
      }
    },
    on: { fade(st, t) { if (t === 1) { roarRings(b, f, [110, 190, 255]); sparksOut(b, st.at(), [150, 220, 255], 30, 5); } } },
  });
}

/** A band of water winding up round the body from its feet: the half behind it, or the half before it (k: 0 … 1 of the way up). */
function drawCoil(ctx, f, h, k, a, frame, before) {
  if (k <= 0 || a <= 0.01) return;
  const TURNS = 2.6, STEPS = 90, runs = [[]];
  for (let i = 0; i <= STEPS * k; i++) {   // (the runs of it in this half)
    const v = i / STEPS, turn = v * TURNS * TAU - frame * 0.2;
    if ((Math.sin(turn) > 0) !== before) { if (runs.at(-1).length) runs.push([]); continue; }
    runs.at(-1).push({ i, x: f.x + Math.cos(turn) * h * (0.8 - 0.18 * v), y: f.y - f.z - h * (1.15 * v - 0.05) + Math.sin(turn) * h * 0.2, w: h * 0.12 * swell(0.1 + 0.8 * v / k) });
  }
  // (a sheet of water, not a hose: its edges torn, each layer its own, currents running along it, drops flying off)
  const torn = (i, seed) => 0.7 + 0.3 * Math.sin(i * 0.9 - frame * 0.5 + seed) + 0.28 * Math.sin(i * 2.3 - frame * 0.8 + seed * 3);
  ctx.save(); ctx.globalAlpha *= a; ctx.lineCap = 'round';
  for (const run of runs) if (run.length > 1) {
    for (const [size, c, alpha, shift] of [[1.25, PALE, 0.7, 0], [1, BLUE, 0.95, 0.05], [0.62, DEEP, 0.75, 0.25], [0.24, PALE, 0.9, -0.38]]) {
      ctx.fillStyle = rgba(c, alpha); ctx.beginPath();
      for (const p of run) ctx.lineTo(p.x, p.y + p.w * (shift - size * torn(p.i, size * 9)));
      for (const p of [...run].reverse()) ctx.lineTo(p.x, p.y + p.w * (shift + size * torn(p.i, size * 5 + 2)));
      ctx.fill();
    }
    for (let j = 0; j < 4; j++) {
      ctx.strokeStyle = rgba(j % 2 ? WHITE : PALE, 0.9); ctx.lineWidth = h * 0.012; ctx.setLineDash([h * 0.16, h * (0.2 + 0.1 * j)]); ctx.lineDashOffset = -frame * h * 0.05 - j * 7;
      ctx.beginPath(); for (const p of run) ctx.lineTo(p.x, p.y + p.w * (j - 1.5) * 0.42); ctx.stroke();
    }
    ctx.setLineDash([]);
    for (const p of run) if (p.i % 5 === 0) { const t = (frame * 0.06 + uneven(p.i)) % 1; puff(ctx, p.x + (p.x - f.x) * 0.35 * t, p.y - p.w * 1.2 + h * 0.2 * t * t, h * 0.028 * (1.2 - t), p.i % 2 ? WHITE : PALE, 1 - t); }
  }
  ctx.restore();
}
export function palafinScene(b, f, change) {
  const coil = (ctx, st, frame, before) => drawCoil(ctx, f, st.h * (1 + 0.35 * smooth(st.turn)), Math.min(1, st.come * 0.6 + st.light * 0.4), 1 - between(st.fade, 0, 0.25), frame, before);
  return changeInLight(b, f, change, {
    ticks: { come: 20, light: 14, turn: 18, fade: 26 }, waits: true, ends: ['Pose', 'RearUp', 'Charge', 'Idle'],
    base: [226, 246, 255], flow: [BLUE, WHITE, [120, 220, 255], [80, 120, 255]], halo: [80, 170, 255],
    sounds: { come: [['water_charge', 0.8, 1.1], ['hh39a_water_rise', 0.7, 1.2]], light: [['mf_rise', 0.8, 1]], turn: [['hh39d_grow', 0.6, 1]], fade: [['rb9_water_crash', 0.9, 1], ['mega_xy_chime', 0.6, 1]] },
    back(ctx, st, frame) {
      const c = st.at();
      glow(ctx, c.x, c.y, st.h * 1.2, BLUE, 0.7 * st.aura);
      drawRays(ctx, c, st.h * 1.9, [150, 216, 255], between(st.turn, 0.6, 1) * (1 - st.fade), frame, 16);
      coil(ctx, st, frame, false);
    },
    front(ctx, st, frame) { coil(ctx, st, frame, true); drawSplash(ctx, f, st.h * 1.2, st.fade); },
    on: { fade(st, t) { if (t === 1) { roarRings(b, f, [120, 200, 255]); sparksOut(b, st.at(), [150, 220, 255], 34, 5.5); b.flash?.([200, 236, 255], 0.16, 5); } } },
  });
}

// ---------- Terapagos ----------

// (the shell: rings of facets, each a triangle of the ball that closes round it)
const FACET_RINGS = [[1, 0], [6, 0.42], [12, 0.76], [12, 1]];
const facetPoint = (ring, i) => { const [n, r] = FACET_RINGS[ring], a = (i + (ring % 2) * 0.5) / n * TAU - Math.PI / 2; return [Math.cos(a) * r, Math.sin(a) * r]; };
const FACETS = [];
for (let i = 0; i < 6; i++) FACETS.push([facetPoint(0, 0), facetPoint(1, i), facetPoint(1, i + 1)]);
for (let i = 0; i < 6; i++) FACETS.push([facetPoint(1, i), facetPoint(2, i * 2 + 1), facetPoint(2, i * 2 + 2)], [facetPoint(1, i), facetPoint(1, i + 1), facetPoint(2, i * 2 + 2)], [facetPoint(1, i + 1), facetPoint(2, i * 2 + 2), facetPoint(2, i * 2 + 3)]);
for (let i = 0; i < 12; i++) FACETS.push([facetPoint(2, i), facetPoint(3, i - 1), facetPoint(3, i)], [facetPoint(2, i), facetPoint(2, i + 1), facetPoint(3, i)]);
const TERA_ICE = [[214, 250, 255], [160, 236, 250], [236, 254, 255], [120, 214, 240]];

/** The crystal shell: each facet grown in its turn, from the ground up, white as ice, then in its colour; then flying apart. */
function drawShell(ctx, at, r, { grown, color, apart }, colors, frame) {
  if (grown <= 0 || apart >= 1) return;
  ctx.save(); ctx.lineJoin = 'round';
  FACETS.forEach((facet, i) => {
    const mx = (facet[0][0] + facet[1][0] + facet[2][0]) / 3, my = (facet[0][1] + facet[1][1] + facet[2][1]) / 3, k = easeOut(between(grown, 0.62 * (0.5 - my / 2), 0.62 * (0.5 - my / 2) + 0.38));
    if (k <= 0) return;
    const far = 1 + easeOut(apart) * (0.9 + 0.8 * uneven(i + 4)), ice = TERA_ICE[i % 4], rgb = colors[(i * 7) % colors.length], c = ice.map((v, j) => v + (rgb[j] - v) * color * 0.78 | 0);
    const lit = 1.02 - 0.2 * mx * 0.6 - 0.26 * my; c.forEach((v, j) => { c[j] = Math.min(255, v * lit | 0); });   // (light from above)
    const gleam = 0.5 + 0.5 * Math.sin(frame * 0.16 + mx * 3 - my * 4 + i * 0.6), x = at.x + mx * r * far, y = at.y + my * r * far, turn = apart * (uneven(i) - 0.5) * 5, size = r * k * (1 - 0.5 * apart), cos = Math.cos(turn), sin = Math.sin(turn);
    ctx.beginPath(); for (const p of facet) { const u = (p[0] - mx) * size, v = (p[1] - my) * size; ctx.lineTo(x + u * cos - v * sin, y + u * sin + v * cos); } ctx.closePath();
    ctx.globalAlpha = (1 - apart ** 1.5) * (0.5 + 0.36 * k); ctx.fillStyle = rgba(c, 1); ctx.fill();
    ctx.globalAlpha = (1 - apart) * k * 0.65 * gleam ** 3; ctx.fillStyle = rgba(WHITE, 1); ctx.fill();
    ctx.globalAlpha = (1 - apart) * k * 0.9; ctx.strokeStyle = rgba(WHITE, 1); ctx.lineWidth = r * 0.012; ctx.stroke();
  });
  ctx.restore();
}
export function terapagosScene(b, f, change, into, typeColors) {
  const stellar = /STELLAR/.test(into.name), all = Object.values(typeColors).map(rgbOf), reach = stellar ? 1.35 : 1.1;
  const mask = /^OGERPON/.test(into.name) && rgbOf(typeColors[into.types[0]]);   // (the colour of the type its mask gives it)
  const colors = stellar ? all : mask ? [0, 0.25, 0.5, 0.75, 0.12].map(white => mask.map(v => v + (255 - v) * white)) : [[110, 226, 255], [120, 160, 255], [255, 150, 220], [150, 255, 226], [255, 240, 160]];
  return changeInLight(b, f, change, {
    ticks: { come: 28, light: 10, turn: 18, fade: 26 }, waits: true, dark: 0.6, peak: 1, ends: ['RearUp', 'Charge', 'Idle'],
    base: [236, 254, 255], flow: [...colors.slice(0, 6), WHITE], halo: [130, 236, 255],
    sounds: { come: [['dbk_ice_form', 0.7, 1.2], ['twinkle', 0.6, 0.9]], light: [['og11m_choir', 0.6, 1.1]], turn: [['mega_xy_charge', 0.6, 1.1], ['hh39d_grow', 0.5, 1.1]], fade: [['og11_gem_shatter', 0.9, 1], ['lg13l_mystic_roar', 0.6, 1.2], ['mega_xy_chime', 0.6, 0.9]] },
    back(ctx, st, frame) {
      const c = st.at();
      glow(ctx, c.x, c.y, st.h * 1.8 * reach, [60, 206, 216], 0.75 * Math.min(1, st.come * 1.5) * (1 - st.fade));
      drawRays(ctx, c, st.h * 1.8 * reach, [150, 240, 255], (0.35 * st.come + 0.65 * st.turn) * (1 - st.fade), frame, stellar ? 34 : 24);
      if (stellar) for (let i = 0; i < 18; i++) { const a = i / 18 * TAU + frame * 0.03, r = st.h * (0.5 + 0.75 * st.turn + 0.8 * st.fade); glow(ctx, c.x + Math.cos(a) * r, c.y + Math.sin(a) * r * 0.8, st.h * 0.22, all[i % all.length], st.aura); }
    },
    front(ctx, st, frame) {
      const c = st.at(), { h } = st, r = Math.max(c.w, c.h) * 0.58;
      drawShell(ctx, c, r, { grown: st.come, color: smooth(st.light * 0.4 + st.turn * 0.6), apart: st.fade }, colors, frame);
      for (let i = 0; i < 22; i++) {   // (the air glitters)
        const t = (frame * 0.008 * (0.6 + uneven(i)) + uneven(i + 12)) % 1;
        sparkle(ctx, c.x + (uneven(i + 3) - 0.5) * h * 3.2, c.y + (0.9 - 1.8 * t) * h, h * (0.03 + 0.05 * uneven(i + 7)), 0, Math.min(1, st.come * 2) * (1 - between(st.fade, 0.5, 1)) * swell(t), i % 3 ? [210, 255, 255] : WHITE);
      }
    },
    on: {
      come(st, t) { if (t % 2) inflow(b, st.at(), st.h * 1.2, specks([120, 236, 255]), 2.2); },
      fade(st, t) { if (t === 1) { roarRings(b, f, [130, 236, 255]); for (const c of colors.slice(0, 6)) sparksOut(b, st.at(), c, 8, 5.5); b.flash?.([210, 250, 255], 0.22, 6); } },
    },
  });
}
