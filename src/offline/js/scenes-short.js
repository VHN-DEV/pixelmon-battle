// The short changes of form made in light (form-light.js), those that come often or by themselves: the battle goes on round them.
// Each as in the anime:
//  - Deoxys: the crystal of its chest flares, a blue line of light across it, and its limbs flow into their new shape;
//  - Genesect: bent over, it lets a Drive slide into the cannon on its back, which lights up in the Drive's colour ("Genesect and the Legend Awakened");
//  - Meloetta: it spins in streaks of pink, yellow and green, and a burst of rays shows its other dress ("Black & White", Relic Song);
//  - Rotom: all white light, it takes the outline of the appliance, and that turns into its new form;
//  - Castform: it shines sky blue, streaks of light running round it;
//  - Oricorio: it sips a flower's nectar, and the new colour spreads from its breast over a fan of rays;
//  - Darmanitan: a blaze of white and violet rays, and it sits there, a stone daruma; out of fire on its way back; Galar's bursts into
//    flame, a snowman, and is cold again on its way back;
//  - Eiscue: its block of ice breaks to pieces, or freezes again out of snow (the games; the anime does not show it);
//  - Minior: its stone shell bursts, the core shining, or the stones come back to it;
//  - Cherrim: in a pink glow its petals open, or close;
//  - Ditto: its body runs in all the colours of a pearl, wobbles, and is another's;
//  - Morpeko: a purple rage cracked with black, or a crackle of yellow (its change itself is made at once);
//  - Xerneas: the lights of its antlers come on in all their colours (at once too).
// Used by main.js (SIGS: scene, shows).
import { between, easeOut, glow, middleOf, rgba, sparkle } from './origin-moves.js';
import { drawBolt, drawRays, pose, puff, smooth, uneven } from './form-scenes.js';
import { changeInLight, drawBlaze, drawBlown, drawBroken, drawFlare, drawPetal, drawSwirl, drawnBox, rgbOf, roomOf, sideOf, sparksOut } from './form-light.js';
import { driveType } from './drive.js';

const TAU = Math.PI * 2;
const WHITE = [255, 255, 255];
/** Out of nothing, there, and gone again (t: 0 … 1). */
const swell = t => Math.sin(Math.PI * Math.max(0, Math.min(1, t)));
/** How far the whole change is, its light and all (0 … 1). */
const through = st => (st.light + st.turn + st.fade) / 3;

// Each: b the engine's battle, f the fighter, change() gives it its other form, into the spec of that form, typeColors a colour (#rrggbb)
// for each type, label the form's name.

export function deoxysScene(b, f, change) {
  return changeInLight(b, f, change, {
    ticks: { light: 8, turn: 10, fade: 12 }, peak: 0.85,
    base: [255, 206, 178], flow: [[255, 116, 84], [96, 222, 214], WHITE, [255, 150, 110]], halo: [96, 160, 255],
    sounds: { light: [['og11ma_glint', 0.7, 1.2]], turn: [['psychic', 0.5, 1.4], ['dash', 0.4, 1.3]] },
    back(ctx, st, frame) {
      const at = st.at(), k = through(st);
      drawSwirl(ctx, { x: at.x, y: at.y, r: st.h * (0.55 + 0.5 * k), tall: st.h * 0.25, k: swell(k) }, [[255, 90, 200], [110, 90, 255], [255, 120, 160]], false, frame * 1.5, 7);
    },
    front(ctx, st, frame) {
      const at = st.at(), k = through(st);
      drawSwirl(ctx, { x: at.x, y: at.y, r: st.h * (0.55 + 0.5 * k), tall: st.h * 0.25, k: swell(k) }, [[255, 90, 200], [110, 90, 255], [255, 120, 160]], true, frame * 1.5, 7);
      drawFlare(ctx, { x: at.x, y: at.y - at.h * 0.06 }, st.h * (0.5 + 0.75 * swell(k)), [84, 156, 255], swell(k ** 0.7));
    },
  });
}

const CANNON = [-0.3, 0.88];   // (where it is on its body: on its back, behind its head)
/** The Drives as its sheet draws them (tools/sprites/genesect-smash-fx.js), in the file its moves' effects come in; empty until it is there. */
let drives = null;
async function loadDrives() {
  drives = {};
  const image = new Image();
  image.src = '/assets/fx/genesect-smash.png';
  try {
    const { drive } = await (await fetch('/assets/fx/genesect-smash.json')).json();
    await image.decode();
    drives = { image, drive };
  } catch { /* its light only */ }
}
const DRIVE_PICTURE = { water: 'douse', electric: 'shock', fire: 'burn', ice: 'chill' };
export function genesectScene(b, f, change, into, typeColors) {
  const type = driveType(into), had = driveType(f.spec), rgb = type ? rgbOf(typeColors[type]) : [226, 110, 255];   // (none: the one it had comes out, the cannon's own violet)
  return changeInLight(b, f, change, {
    ticks: { come: 20, light: 6, turn: 6, fade: 16 }, peak: 0.3, base: rgb, flow: [rgb, WHITE], halo: rgb,
    sounds: { come: [['og11ma_star_launch', 0.4, 1.7]], light: [['og11ma_lock', 0.9, 1.3]], turn: [['elec_charge', 0.5, 1.3]] },
    front(ctx, st, frame) {
      const at = st.on(...CANNON), { h } = st, near = type ? smooth(between(st.come, 0, 0.9)) : 1 - smooth(st.come), side = sideOf(f), lit = swell(between(through(st), 0, 1) ** 0.6);
      if (st.come < 1) {
        const x = at.x - side * h * 1.3 * (1 - near), y = at.y - h * 0.7 * (1 - near), w = h * 0.13;
        for (let i = 1; i < 7; i++) glow(ctx, x - side * h * 0.06 * i * (1 - near), y - h * 0.032 * i * (1 - near), w * (1.2 - i * 0.14), rgb, 0.6 * (1 - i / 7));
        if (!drives) loadDrives();
        const picture = drives.drive?.[DRIVE_PICTURE[type || had]]?.[0];
        if (picture) {
          const [sx, sy, sw, sh, px, py] = picture, k = w * 2 / sw;
          ctx.save(); ctx.translate(x, y); ctx.scale(k, k); ctx.imageSmoothingEnabled = false;
          ctx.drawImage(drives.image, sx, sy, sw, sh, -px, -py, sw, sh);
          ctx.restore();
        }
      }
      glow(ctx, at.x, at.y, h * 0.62 * lit, rgb, lit); glow(ctx, at.x, at.y, h * 0.27 * lit, WHITE, lit); glow(ctx, at.x, at.y, h * 0.2 * lit, WHITE, lit);
      if (lit > 0.05) for (let i = 0; i < 3; i++) { const a = uneven(i + Math.floor(frame / 3)) * TAU; drawBolt(ctx, at, { x: at.x + Math.cos(a) * h * 0.42, y: at.y + Math.sin(a) * h * 0.34 }, rgb, h * 0.012, i + frame, lit * 0.8); }
    },
    on: {
      come(st, t) { if (t === 1) pose(f, ['LoadsDrive', 'Charge']); },
      fade(st, t) { if (t === 1) sparksOut(b, st.on(...CANNON), rgb, 16, 3); },
    },
  });
}

const PASTELS = [[255, 170, 206], [255, 240, 150], [170, 240, 190], [255, 205, 230]];
export function meloettaScene(b, f, change, into) {
  const dance = into.types.includes('fighting'), rgb = dance ? [255, 116, 96] : [110, 226, 176];
  const spin = st => { const turn = Math.cos(TAU * 3 * smooth((st.light + st.turn) / 2)); st.body.wide = Math.sign(turn || 1) * Math.max(0.3, Math.abs(turn)); };
  return changeInLight(b, f, change, {
    ticks: { light: 14, turn: 14, fade: 16 }, peak: 0.8, base: [255, 244, 236], flow: [...PASTELS, WHITE], halo: [255, 176, 214], ends: ['Pose', 'Idle'],
    sounds: { light: [['whirl', 0.6, 1.5], ['og11m_choir', 0.35, 1.5]], fade: [['mega_xy_chime', 0.6, 1.4], ['twinkle', 0.5, 1.2]] },
    back(ctx, st, frame) {
      const at = st.at(), { h } = st, k = swell(Math.min(1, through(st) * 1.25));
      for (let i = 0; i < 16; i++) {   // (the world runs by in pastel streaks as it spins)
        const t = (frame * 0.05 * (0.7 + 0.6 * uneven(i)) + uneven(i + 9)) % 1, w = h * (0.35 + 0.5 * uneven(i + 4)), x = at.x + (1 - 2 * t) * h * 1.15, y = at.y + (uneven(i + 21) - 0.5) * h * 1.35;
        ctx.fillStyle = rgba(PASTELS[i % 4], 0.85 * k * swell(t)); ctx.beginPath(); ctx.ellipse(x, y, w / 2, h * (0.015 + 0.03 * uneven(i + 2)), 0, 0, TAU); ctx.fill();
      }
      drawRays(ctx, at, h * 1.7, rgb, between(st.turn, 0.7, 1) * (1 - st.fade), frame, 26);
    },
    front(ctx, st, frame) {
      const at = st.at(), { h } = st, k = easeOut(st.fade);
      drawSwirl(ctx, { x: at.x, y: at.y, r: h * 0.75, tall: h * 0.9, k: swell((st.light + st.turn) / 2) }, PASTELS, true, frame * 1.4, 7);
      if (k > 0 && k < 1) for (let i = 0; i < 14; i++) { const a = i / 14 * TAU + frame * 0.05, r = h * (0.4 + 0.75 * k); sparkle(ctx, at.x + Math.cos(a) * r, at.y + Math.sin(a) * r * 0.45, h * 0.11 * (1 - k), 0, 1, i % 2 ? WHITE : rgb); }
    },
    on: { light: spin, turn: spin, fade(st, t) { if (t === 1) { st.body.wide = 1; sparksOut(b, st.at(), rgb, 18, 4); } } },
  });
}

// (the outlines of Rotom's appliances, half again as big as it is; y: up is less, 0 its foot)
const box = (w, h, y = 0) => g => g.rect(-w / 2, -y - h, w, h);
const APPLIANCES = {
  fire: box(1.2, 0.8, 0.05), water: box(0.95, 1.05), ice: box(0.8, 1.35),
  flying: g => { g.arc(0, -0.85, 0.46, 0, TAU); g.rect(-0.07, -0.5, 0.14, 0.42); g.rect(-0.32, -0.1, 0.64, 0.12); },
  grass: g => { g.rect(-0.55, -0.45, 0.9, 0.36); g.moveTo(-0.23, -0.09); g.arc(-0.35, -0.09, 0.12, 0, TAU); g.moveTo(0.3, -0.09); g.arc(0.18, -0.09, 0.12, 0, TAU); g.moveTo(0.3, -0.42); g.lineTo(0.72, -1.05); g.lineTo(0.8, -1); g.lineTo(0.38, -0.36); },
};
export function rotomScene(b, f, change, into) {
  const outline = APPLIANCES[into.types.find(t => APPLIANCES[t])], LAVENDER = [178, 160, 255];
  return changeInLight(b, f, change, {
    ticks: { light: 9, turn: 16, fade: 11 }, peak: 1, base: [250, 248, 255], flow: [[226, 220, 255], WHITE], halo: LAVENDER,
    sounds: { light: [['zap', 0.5, 1.2]], turn: [['og11ma_glint', 0.5, 1.2]], fade: [['elec_charge', 0.5, 1.4]] },
    back(ctx, st) { const at = st.at(); glow(ctx, at.x, at.y, st.h * 1.2, LAVENDER, 0.7 * st.aura); },
    front(ctx, st, frame) {
      const { h } = st, k = swell(st.turn), at = st.at();
      if (outline && k > 0) {
        const size = Math.max(at.w, at.h) * (1 + 0.35 * k);
        ctx.save(); ctx.translate(at.x, at.y + at.h * 0.5); ctx.scale(size, size);
        ctx.globalAlpha = Math.min(1, k * 1.7); ctx.shadowColor = rgba(LAVENDER, 1); ctx.shadowBlur = 16;
        ctx.fillStyle = ctx.strokeStyle = rgba([250, 248, 255], 1); ctx.lineWidth = 0.12; ctx.lineJoin = 'round'; ctx.beginPath(); outline(ctx); ctx.fill(); ctx.stroke();
        ctx.restore();
      }
      for (let i = 0; i < 4; i++) { const a = uneven(i + Math.floor(frame / 3) * 3) * TAU, r = h * 0.75; drawBolt(ctx, { x: at.x + Math.cos(a) * r * 0.6, y: at.y + Math.sin(a) * r * 0.6 }, { x: at.x + Math.cos(a + 0.5) * r * 1.1, y: at.y + Math.sin(a + 0.5) * r }, [150, 200, 255], h * 0.012, i + frame, 0.9 * st.aura); }
    },
    on: { fade(st, t) { if (t === 1) sparksOut(b, st.at(), LAVENDER, 14, 3.5); } },
  });
}

const SKY = [[110, 200, 255], [190, 236, 255], [70, 150, 255], WHITE];
export function castformScene(b, f, change) {
  return changeInLight(b, f, change, {
    ticks: { light: 8, turn: 10, fade: 12 }, peak: 1, base: [222, 250, 255], flow: SKY, halo: [80, 180, 255],
    sounds: { light: [['twinkle', 0.5, 1.2]], fade: [['mega_xy_chime', 0.4, 1.5]] },
    back(ctx, st, frame) { const at = st.at(); glow(ctx, at.x, at.y, st.h * 1.4, SKY[2], 0.7 * st.aura); drawSwirl(ctx, { x: at.x, y: at.y, r: st.h * 1.05, tall: st.h, k: swell(through(st)) }, SKY, false, frame, 8); },
    front(ctx, st, frame) { const at = st.at(); drawSwirl(ctx, { x: at.x, y: at.y, r: st.h * 1.05, tall: st.h, k: swell(through(st)) }, SKY, true, frame, 8); },
    on: { turn(st, t) { if (t % 2) sparksOut(b, st.at(), SKY[0], 2, 2.2); } },
  });
}

// (each style's nectar: the flower's colour, a second one for the rays)
const NECTAR = { fire: [[240, 64, 48], [255, 150, 60]], electric: [[255, 214, 50], [255, 246, 170]], psychic: [[255, 130, 190], [255, 206, 232]], ghost: [[150, 96, 220], [206, 170, 255]] };
export function oricorioScene(b, f, change, into) {
  const [rgb, second] = NECTAR[into.types.find(t => NECTAR[t])] || NECTAR.fire;
  return changeInLight(b, f, change, {
    ticks: { come: 18, light: 9, turn: 12, fade: 14 }, base: rgb.map(v => v + (255 - v) * 0.35 | 0), flow: [rgb, second, WHITE, second], halo: second, ends: ['Pose', 'Idle'],
    sounds: { come: [['twinkle', 0.5, 1.3]], light: [['heal', 0.5, 1.3]], fade: [['mega_xy_chime', 0.5, 1.4], ['wing_flap', 0.5, 1.3]] },
    back(ctx, st, frame) { drawRays(ctx, st.at(), st.h * 1.5, frame % 6 < 3 ? rgb : second, 0.9 * st.aura, frame, 30); },
    front(ctx, st, frame) {
      const at = st.at(), head = st.on(0.6, 0.72), { h } = st, side = sideOf(f), open = easeOut(st.come * 1.6), a = 1 - st.light;
      if (st.light < 1) {   // (a flower opens before its beak; its nectar runs into it)
        const x = head.x + side * h * 0.45, foot = f.y - f.z, y = Math.min(foot - h * 0.3, head.y + h * 0.1), r = h * 0.27 * open;
        ctx.save(); ctx.globalAlpha = a; ctx.strokeStyle = rgba([80, 150, 60], 1); ctx.lineWidth = h * 0.035; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x + side * h * 0.05, foot); ctx.quadraticCurveTo(x + side * h * 0.12, (foot + y) / 2, x, y); ctx.stroke();
        for (let i = 0; i < 7; i++) drawPetal(ctx, x, y, r, i / 7 * TAU + 0.3, i % 2 ? rgb : rgb.map(v => v * 0.86 | 0));
        ctx.fillStyle = rgba([255, 240, 170], 1); ctx.beginPath(); ctx.arc(x, y, r * 0.24, 0, TAU); ctx.fill(); ctx.restore();
        for (let i = 0; i < 7; i++) { const t = (frame * 0.05 + i / 7) % 1; glow(ctx, x + (head.x - x) * t, y + (head.y - y) * t - h * 0.12 * swell(t), h * 0.07, second, a * between(st.come, 0.35, 0.6) * swell(t)); }
      }
      glow(ctx, at.x, at.y, h * 0.75 * smooth(st.light), second, 0.9 * st.light * (1 - st.turn));
      drawBlown(ctx, at, h, [rgb, second], st.fade, 14);
    },
  });
}

export function darmanitanScene(b, f, change, into, typeColors, label) {
  const isGalar = into.types.includes('ice'), snowman = isGalar && into.types.includes('fire'), zen = label === 'Zen', ice = isGalar && !snowman;
  const flames = ice ? [[120, 200, 255], [220, 246, 255]] : [[255, 120, 30], [255, 200, 70], [240, 70, 20]], colors = zen ? [[196, 150, 255], [150, 200, 255], [255, 170, 230]] : flames;
  return changeInLight(b, f, change, {
    ticks: { light: 9, turn: 10, fade: 16 }, peak: 1, base: zen ? [250, 244, 255] : isGalar ? [230, 246, 255] : [255, 234, 180], flow: [...colors, WHITE], halo: colors[0],
    sounds: { light: [zen ? ['mf_implode', 0.6, 1.2] : ['flame_start', 0.8, 1]], fade: [zen ? ['og11ma_lock', 0.8, 0.7] : ['cry_darmanitan', 0.9, 1], [zen ? 'psychic' : 'dbk_fire_burst', 0.5, 1]] },
    back(ctx, st, frame) {
      const at = st.at(), k = swell(between(through(st), 0, 0.85));
      if (zen) colors.forEach((c, i) => drawRays(ctx, at, st.h * (1.5 - i * 0.12), c, k, frame + i * 40, 18 + i * 5));
      else drawBlaze(ctx, at, st.h * 1.3, colors, swell(through(st)), frame, 34);
    },
    front(ctx, st, frame) {
      if (!zen) return drawBlaze(ctx, { x: f.x, y: f.y - f.z - st.h * 0.2 }, st.h * 0.9, colors, 0.7 * swell(through(st)), frame + 30, 14);
      const head = st.on(0.1, 0.66), k = swell(st.fade);   // (its eyes open, glowing)
      glow(ctx, head.x, head.y, st.h * 0.42, [90, 236, 255], k);
    },
    on: { fade(st, t) { if (t === 1) { sparksOut(b, st.at(), colors[0], 20, 4); b.shakeAdd?.(0.15); } } },
  });
}

const ICE = [[240, 252, 255], [156, 218, 246], [92, 158, 218]], STONE = [[206, 172, 140], [146, 112, 92], [92, 70, 66]];
export function eiscueScene(b, f, change, into, typeColors, label) {
  const breaks = label === 'Noice', icy = [150, 220, 255];
  return changeInLight(b, f, change, {
    ticks: breaks ? { light: 3, turn: 5, fade: 26 } : { come: 18, light: 8, turn: 8, fade: 14 }, peak: breaks ? 0.5 : 0.9,
    base: [236, 250, 255], flow: [icy, WHITE], halo: icy,
    sounds: breaks ? { light: [['dbk_ice_shatter', 0.9, 1.1]] } : { come: [['lg13r3c_cold_inhale', 0.6, 1.2]], light: [['dbk_ice_form', 0.8, 1.2]], fade: [['freeze', 0.6, 1.2]] },
    front(ctx, st, frame) {
      const at = st.on(0, 0.68), { h } = st;   // (where its block of ice is)
      if (breaks) { drawBroken(ctx, at, h * 0.85, ICE, st.light * 0.06 + st.turn * 0.16 + st.fade * 0.78, 16); return glow(ctx, at.x, at.y, h * 0.7, icy, 0.8 * st.light * (1 - st.turn)); }
      for (let i = 0; i < 22; i++) {   // (snow winds in round its head)
        const t = (st.come + uneven(i)) % 1, a = uneven(i + 8) * TAU + frame * 0.14, r = h * 1.1 * (1 - t);
        puff(ctx, at.x + Math.cos(a) * r, at.y + Math.sin(a) * r * 0.6, h * (0.025 + 0.03 * uneven(i + 3)), i % 3 ? WHITE : icy, (1 - st.light) * swell(t));
      }
      glow(ctx, at.x, at.y, h * 0.8, icy, 0.8 * Math.max(st.come * 0.5, st.light) * (1 - st.fade));
      for (let i = 0; i < 6; i++) sparkle(ctx, at.x + (uneven(i) - 0.5) * h * 0.8, at.y + (uneven(i + 4) - 0.5) * h * 0.7, h * 0.13 * swell(st.fade * 1.5 - i * 0.1), 0, 1);
    },
  });
}

export function miniorScene(b, f, change, into, typeColors, label) {
  const bursts = label === 'Core', halo = [255, 240, 170];
  return changeInLight(b, f, change, {
    ticks: bursts ? { light: 8, turn: 5, fade: 26 } : { come: 18, light: 6, turn: 6, fade: 12 }, peak: 0.9, base: [255, 252, 228], flow: [halo, WHITE], halo,
    sounds: bursts ? { light: [['og11ma_glint', 0.5, 1.4]], turn: [['og11_glass_break', 0.6, 0.9], ['shatter', 0.6, 1]] } : { come: [['mf_implode', 0.5, 1.4]], light: [['rock', 0.7, 1.2]] },
    back(ctx, st, frame) {
      const at = st.at(), k = bursts ? Math.max(st.light, 0) * (1 - st.fade * 0.6) * (1 - between(st.fade, 0.8, 1)) : st.come * (1 - st.turn);
      glow(ctx, at.x, at.y, st.h * 1.5, halo, 0.8 * k);
      if (bursts) drawRays(ctx, at, st.h * 1.6, halo, st.turn * (1 - st.fade), frame, 14);
    },
    front(ctx, st) {
      const at = st.at();
      drawBroken(ctx, at, st.h * (bursts ? 1.15 : 1.15 - 0.6 * smooth(st.light)), STONE, bursts ? st.turn * 0.2 + st.fade * 0.8 : (1 - st.come * 0.8) * (1 - st.light) + 0.001, 16);
    },
    on: { fade(st, t) { if (t === 1) bursts ? sparksOut(b, st.at(), halo, 18, 3.6) : b.shakeAdd?.(0.1); } },
  });
}

const BLOSSOM = [255, 150, 200];
export function cherrimScene(b, f, change, into, typeColors, label) {
  const opens = label === 'Sunshine', petals = opens ? [BLOSSOM, [255, 206, 226], [255, 226, 110]] : [[150, 80, 170], [110, 60, 140]];
  return changeInLight(b, f, change, {
    ticks: { light: 10, turn: 14, fade: 16 }, base: [255, 236, 246], flow: [BLOSSOM, WHITE, [255, 190, 220]], halo: [255, 120, 200],
    sounds: { light: [['twinkle', 0.5, 1.2]], turn: [['dbme_sun_bloom', 0.7, 1.3]] },
    back(ctx, st, frame) {
      const at = st.at(), { h } = st, open = opens ? smooth(st.turn) : 1 - smooth(st.turn), a = (opens ? Math.min(1, st.turn * 3) : Math.min(1, st.light * 2)) * (1 - smooth(st.fade));
      glow(ctx, at.x, at.y, h * 1.3, [255, 120, 200], 0.75 * st.aura);
      for (let i = 0; i < 5; i++) {   // (five great petals open round it like a flower, or fold up over it)
        const turn = -Math.PI / 2 + (i - 2) * (0.16 + (TAU / 5 - 0.16) * open);
        const bloom = i % 2 ? BLOSSOM : [255, 206, 226], rgb = opens ? bloom : petals[i % 2].map((v, j) => v + (bloom[j] - v) * open | 0);   // (closing, they go from pink to purple)
        drawPetal(ctx, at.x, at.y + h * 0.15, h * (0.75 + 0.35 * open), turn, rgb, a * 0.9);
      }
    },
    front(ctx, st) { drawBlown(ctx, st.at(), st.h * 1.2, petals, st.fade, 14); },
  });
}

const PEARL = [[120, 240, 230], [255, 150, 220], [255, 246, 150], [150, 170, 255], [170, 255, 180], WHITE, [220, 150, 255]];
export function dittoScene(b, f, change, into) {
  const wobble = st => { const t = st.light * 9 + st.turn * 16, k = 0.13 * swell((st.light + st.turn) / 2); st.body.wide = 1 + k * Math.sin(t * 1.3); st.body.size = 1 + k * 0.6 * Math.cos(t); };
  return changeInLight(b, f, change, {
    ticks: { light: 10, turn: 20, fade: 12 }, peak: 0.96, base: [244, 236, 255], flow: PEARL, halo: [214, 180, 255], says: `${f.name} TRANSFORMED INTO ${into.name}!`,
    sounds: { light: [['og11m_star_gather', 0.4, 1.4]], turn: [['whirl', 0.4, 0.9], ['og11ma_glint', 0.4, 1]], fade: [['mega_xy_chime', 0.5, 1.3]] },
    back(ctx, st, frame) { const at = st.at(), h = roomOf(f); PEARL.slice(0, 5).forEach((c, i) => { const a = i / 5 * TAU + frame * 0.06; glow(ctx, at.x + Math.cos(a) * h * 0.35, at.y + Math.sin(a) * h * 0.35, h * 0.5, c, 0.26 * st.aura); }); },
    on: { light: wobble, turn: wobble, fade(st, t) { if (t === 1) { Object.assign(st.body, { wide: 1, size: 1 }); for (const c of PEARL.slice(0, 5)) sparksOut(b, st.at(), c, 4, 3.5); } } },
  });
}

// (the lights of its antlers, from its brow to their tips: how far ahead of its middle, 1: its front edge, and up, 1: its top, and their colour)
const ANTLERS = [[0.1, 0.62, [70, 170, 255]], [-0.15, 0.7, [255, 206, 50]], [0.28, 0.73, [240, 80, 180]], [-0.36, 0.79, [255, 74, 74]], [0.02, 0.81, [140, 90, 255]], [0.42, 0.85, [70, 170, 255]],
  [-0.2, 0.9, [240, 80, 180]], [-0.5, 0.92, [140, 90, 255]], [0.18, 0.95, [255, 206, 50]]];

/** What Xerneas shows as it turns Active, already done: its antlers light up from its brow to their tips, and their colours run out over the ground. */
export function xerneasShows(b, f) {
  const LIFE = 64, side = sideOf(f), box = drawnBox(b, f), h = box.h;
  const on = (ahead, up) => ({ x: f.x + box.x + side * ahead * box.w / 2, y: f.y - f.z + box.y + h * (0.5 - up) });
  b.visual({ layer: 'depth', y: () => f.y - 0.4, life: LIFE, draw(ctx, frame, age) {
    const u = between(age / LIFE, 0.3, 1), fades = 1 - u;
    if (u > 0) for (const [i, [, , rgb]] of ANTLERS.slice(0, 5).entries()) {
      ctx.strokeStyle = rgba(rgb, 0.9 * fades); ctx.lineWidth = h * 0.025 * fades + 0.5;
      const r = h * (0.2 + (0.6 + i * 0.09) * easeOut(u));
      ctx.beginPath(); ctx.ellipse(f.x, f.y - f.z, r, r * 0.4, 0, 0, TAU); ctx.stroke();
    }
  } });
  b.visual({ layer: 'depth', y: () => f.y + 0.4, life: LIFE, draw(ctx, frame, age) {
    const crown = on(0, 0.8);
    glow(ctx, crown.x, crown.y, h * 0.55, [170, 215, 255], 0.7 * swell(age / LIFE));
    for (const [i, [ahead, up, rgb]] of ANTLERS.entries()) {   // (one after another, each a glint that stays a little)
      const t = between(age, i * 2.5, i * 2.5 + 40), k = swell(Math.sqrt(t)), { x, y } = on(ahead, up);
      puff(ctx, x, y, h * 0.1, rgb, 0.7 * k); glow(ctx, x, y, h * 0.13, rgb, k); sparkle(ctx, x, y, h * 0.09 * k, 0.3 * i + age * 0.02, k);
    }
  } });
  b.sfx?.('og11ma_glint', 0.7, f.x, 1); b.sfx?.('mega_xy_chime', 0.4, f.x, 1.5);
}

/** What Morpeko shows as it changes, already done: rage when it is hungry, a crackle when it is full again. */
export function morpekoShows(b, f, label) {
  const hangry = label === 'Hangry', LIFE = 34, h = roomOf(f), RAGE = [[214, 50, 220], [120, 40, 200], [255, 90, 190]], YELLOW = [255, 220, 60];
  const drawn = before => (ctx, frame, age) => {
    const at = middleOf(f), k = swell(age / LIFE);
    if (!hangry) { for (let i = before ? 1 : 0; i < 6; i += 2) { const a = uneven(i + Math.floor(frame / 3) * 5) * TAU, r = h * 0.8; drawBolt(ctx, { x: at.x + Math.cos(a) * r * 0.45, y: at.y + Math.sin(a) * r * 0.45 }, { x: at.x + Math.cos(a + 0.4) * r * 1.2, y: at.y + Math.sin(a + 0.4) * r }, YELLOW, h * 0.016, i + Math.floor(frame / 2), k); } if (!before) glow(ctx, at.x, at.y, h, YELLOW, 0.6 * k); return; }
    if (before) return drawBlaze(ctx, { x: at.x, y: at.y + h * 0.2 }, h * 0.8, RAGE, 0.45 * k, frame + 50, 10);
    glow(ctx, at.x, at.y, h * 1.15, RAGE[0], 0.45 * k);
    drawBlaze(ctx, at, h * 1.35, RAGE, k, frame, 30);
    ctx.fillStyle = rgba([20, 2, 30], 0.92 * k);   // (the rage cracks, black: thick at its rim, running in to a point)
    for (let i = 0; i < 8; i++) {
      const seed = i * 7 + Math.floor(age / 9) * 31, a = (i + 0.7 * uneven(seed)) / 8 * TAU, far = h * (0.85 + 0.3 * uneven(seed + 1)), near = far - h * 0.62 * easeOut(age / 7), edge = [];
      for (let j = 0; j <= 7; j++) { const d = far + (near - far) * j / 7, off = h * 0.09 * (uneven(seed + j * 3) - 0.5), half = h * 0.055 * (1 - j / 7) * (0.6 + 0.8 * uneven(seed + j)); edge.push([d, off, half]); }
      const point = (d, off) => ctx.lineTo(at.x + Math.cos(a) * d - Math.sin(a) * off, at.y + Math.sin(a) * d + Math.cos(a) * off);
      ctx.beginPath(); for (const [d, off, half] of edge) point(d, off - half); for (const [d, off, half] of edge.reverse()) point(d, off + half); ctx.fill();
    }
  };
  b.visual({ layer: 'depth', y: () => f.y - 0.4, life: LIFE, draw: drawn(false) });
  b.visual({ layer: 'depth', y: () => f.y + 0.4, life: LIFE, draw: drawn(true) });
  b.sfx?.(hangry ? 'og11_dark_whoosh' : 'zap', 0.5, f.x, hangry ? 1.2 : 1.4);
}
