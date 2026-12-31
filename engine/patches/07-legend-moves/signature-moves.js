// Engine patch 07-legend-moves: five more legendary signature moves, each played as the anime and the games show it, in the battle's
// pixel style. Their rules are the games' (type, category, power, effects), in the engine's terms. Shared helpers (pbLm*) are in
// prelude.js; pbAddLegendMoves there puts these moves on the hidden species pbLegendMoves.
//
//   Glaciate (Kyurem)          it draws in cold air, then blows a wide cone of freezing wind full of ice shards: the ground freezes
//                              where it passes, ice crystals burst up round the target. Speed falls by 1.
//   Diamond Storm (Diancie)    diamonds form out of the air and circle it, then a whirlwind of them sweeps the target, which is
//                              pelted and glitters. Half the time its Defense rises by 2.
//   V-create (Victini)         its ears catch fire; the flames settle into a V of yellow fire round its head and a red aura on its
//                              body; it charges and headbutts, and the target goes up in a huge explosion. Its Defense, Sp. Def and
//                              Speed then fall by 1.
//   Oblivion Wing (Yveltal)    wings spread, red and black energy gathers into an orb before its mouth; from it, it fires a red
//                              beam with a dark spiral in it; the target greys over like stone and its life runs back up the
//                              beam: Yveltal heals 3/4 of the damage.
//   Thousand Arrows (Zygarde)  green cells shoot up from it into the sky and come down as a rain of green arrows round the target.
//                              It hits Pokémon in the air and brings them down (the engine's Smack Down rule, rkSmacked).

/** Where a fighter's mouth is on screen: the head point of its sprite's current frame (as the engine's beams take it), a
 *  little ahead in the way it faces, so a breath leaves the head wherever the pose puts it. */
function pbLmMouth(f, facing) {
  const head = f.pt('head');
  return { x: head.x + Math.cos(facing) * 3, y: head.y + Math.sin(facing) * 3 };
}

/** The pixels of an image, or of the part of it w x h at (x, y). Its canvas is one for reading: from one on the graphics card the game would
 *  wait several ms for them, on a phone longer. */
function pbReadPixels(image, x = 0, y = 0, w = image.width, h = image.height) {
  const ctx = new OffscreenCanvas(w, h).getContext('2d', { willReadFrequently: true });
  ctx.drawImage(image, x, y, w, h, 0, 0, w, h);
  return ctx.getImageData(0, 0, w, h);
}

/** The pixels of a sprite sheet, read once per sheet (null where the browser will not give them). */
const pbLmSheetPixels = new WeakMap();
function pbLmPixels(sheet) {
  let px = pbLmSheetPixels.get(sheet);
  if (px === undefined) {
    try {
      px = pbReadPixels(sheet);
    } catch {
      px = null;
    }
    pbLmSheetPixels.set(sheet, px);
  }
  return px;
}

/** The tip of a fighter's head on screen, its snout or beak: of the opaque pixels of its sprite's current frame round the head
 *  point and within 55 degrees of `aim` (a unit screen direction), the one furthest along it. The frame and its placing on screen
 *  are the ones the engine's pt() uses. Null where the frame has no head point or its pixels cannot be read. */
function pbLmHeadTip(f, aim) {
  const a = f.anim_(f.anim), t = f.frameIndex(), row = f.dir < a.rows ? f.dir : 0;
  const head = a.offs?.[row]?.[t]?.head, px = head && a.sheet ? pbLmPixels(a.sheet) : null;
  if (!px) return null;
  const kx = f.sx * f.scale, ky = f.sy * f.scale, R = Math.max(8, Math.round(Math.min(a.w, a.h) * 0.22));
  const hx = Math.round(head.x), hy = Math.round(head.y), x0 = t * a.w, y0 = row * a.h;
  let best = null, bestScore = 0;
  for (let dy = -R; dy <= R; dy++) {
    for (let dx = -R; dx <= R; dx++) {
      const x = hx + dx, y = hy + dy;
      if (x < 0 || y < 0 || x >= a.w || y >= a.h || dx * dx + dy * dy > R * R) continue;
      if (px.data[((y0 + y) * px.width + x0 + x) * 4 + 3] < 100) continue;
      const sx = dx * kx, sy = dy * ky, along = sx * aim.x + sy * aim.y;
      if (along < Math.hypot(sx, sy) * 0.57) continue; // 0.57: cos 55 degrees
      // Furthest along, and of two as far the one nearer the line through the head: the point the head ends in, not a corner.
      const score = along - Math.abs(sx * aim.y - sy * aim.x) * 0.35;
      if (score > bestScore) {
        best = { x: sx, y: sy };
        bestScore = score;
      }
    }
  }
  const at = f.pt('head');
  return best ? { x: at.x + best.x, y: at.y + best.y } : at;
}

/** Where an orb of radius r gathering at a fighter's mouth sits: just in front of the pointed tip of its head (snout, beak) in the
 *  sprite's current frame. While it gathers (`raised`), its head thrown back, the tip is sought along the head's own line, from
 *  its body's centre out through its head, leaning a little the way it faces, and the orb sits beyond it the way the tip points.
 *  Once it fires, its head stretched at the target, the tip is sought straight the way it faces and the orb sits level with it. */
function pbLmOrbAtMouth(f, facing, r, raised = true) {
  const head = f.pt('head'), c = f.pt('center'), n = Math.hypot(head.x - c.x, head.y - c.y) || 1;
  const lean = raised ? 1 : 0;
  let ax = ((head.x - c.x) / n) * lean + Math.cos(facing) * 0.5, ay = ((head.y - c.y) / n) * lean + Math.sin(facing) * 0.5;
  const len = Math.hypot(ax, ay) || 1;
  ax /= len;
  ay /= len;
  // (one that stands and looks at us has its belly and its feet on the way down from its mouth, not a snout)
  const stands = f.dir === 0 && f.anim_('Idle').offs?.[0]?.[0], isOverBody = !raised && stands && stands.head?.y < stands.center?.y;
  const tip = (!isOverBody && pbLmHeadTip(f, { x: ax, y: ay })) || head;
  // The way the tip points, leaning towards the searched way; a tip on the head point itself keeps the searched way.
  const ux = tip.x - head.x, uy = tip.y - head.y, ul = Math.hypot(ux, uy);
  let dx = raised && ul > 2 ? ux / ul + ax : ax, dy = raised && ul > 2 ? uy / ul + ay : ay;
  const dl = Math.hypot(dx, dy) || 1;
  dx /= dl;
  dy /= dl;
  return { x: tip.x + dx * (r + 2), y: tip.y + dy * (r + 2) };
}

/** A line of text over a fighter, as the engine shows a stat change. */
function pbLmSay(b, f, text, color, lower = 0) {
  const at = pbLmBody(f);
  b.text(at.x, at.y - 30 + lower, text, { kind: 'status', color, life: 50 });
}

/** Changes a stat by `by` stages and says so ("SPEED FELL!"), unless it could not change any more. */
function pbLmStage(b, f, stat, by, label) {
  const before = f.stages?.[stat] || 0, after = b.changeStage(f, stat, by);
  const isTurned = (after - before) * by < 0; // (by Contrary, which says so itself)
  if (isTurned) by = -by;
  if (after !== before || !b.rk) pbLmSay(b, f, by > 0 ? `${label} ROSE${by > 2 ? ' DRASTICALLY' : by > 1 ? ' SHARPLY' : ''}!` : `${label}${by < -1 ? ' HARSHLY' : ''} FELL!`, by > 0 ? '#ffb070' : '#7aa8ff', isTurned ? 20 : 0);
}

/** Heals a fighter by `amount`, as the engine's draining moves do. */
function pbLmHeal(b, f, amount) {
  if (amount <= 0 || f.fainted) return;
  f.hp = Math.min(f.maxHp, f.hp + amount);
  f.hpChip = f.hp;
  pbLmSay(b, f, `+${amount}`, '#8dff9e');
  b.sfx('heal', 0.7, f.x);
}

/** A tall pointed crystal from (x, y) on the ground: height h, half-width w, leaning by `lean`; two faces, an edge of light. */
function pbLmCrystal(ctx, x, y, h, w, lean, colors, alpha) {
  if (h < 1 || alpha <= 0.01) return;
  const tip = { x: x + lean, y: y - h };
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = colors.dark;
  ctx.beginPath();
  ctx.moveTo(x - w, y);
  ctx.lineTo(tip.x, tip.y);
  ctx.lineTo(x + w * 0.2, y + 1);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = colors.light;
  ctx.beginPath();
  ctx.moveTo(x + w * 0.2, y + 1);
  ctx.lineTo(tip.x, tip.y);
  ctx.lineTo(x + w, y);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = colors.edge;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x - w, y);
  ctx.lineTo(tip.x, tip.y);
  ctx.lineTo(x + w, y);
  ctx.stroke();
  ctx.strokeStyle = colors.shine;
  ctx.beginPath();
  ctx.moveTo(pbLmLerp(x, tip.x, 0.15) + w * 0.15, pbLmLerp(y, tip.y, 0.15));
  ctx.lineTo(pbLmLerp(x, tip.x, 0.8) + w * 0.05, pbLmLerp(y, tip.y, 0.8));
  ctx.stroke();
  ctx.restore();
}

/** A ring of crystals bursting up round a fighter, drawn behind it (ground layer) and in front of it (depth layer); they stand,
 *  then shatter. `colors` are the crystal's; `stops` the shards'. */
function pbLmCrystalRing(b, f, { count, radius, height, colors, stops, life = 56 }) {
  const rng = b.vrng, cx = f.x, cy = f.y, list = [];
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + rng.range(-0.2, 0.2), r = radius * rng.range(0.8, 1.15);
    list.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r * 0.5, h: height * rng.range(0.6, 1.1), w: rng.range(3, 5.5), lean: -Math.cos(a) * rng.range(2, 6), delay: rng.int(0, 5) });
  }
  const draw = (front) => (ctx, t, age) => {
    for (const c of list) {
      if (c.y > cy !== front) continue;
      const grow = Math.min(1, Math.max(0, (age - c.delay) / 5)), fade = age > life - 10 ? (life - age) / 10 : 1;
      pbLmCrystal(ctx, c.x, c.y, c.h * pbLmEaseOut(grow), c.w, c.lean, colors, fade);
    }
  };
  b.visual({ layer: 'ground', owner: 'arena', life, draw: draw(false) });
  b.visual({ layer: 'depth', owner: 'arena', life, y: () => cy + 2, draw: draw(true) });
  b.visual({
    layer: 'none',
    owner: 'arena',
    life,
    update: (age) => {
      if (age !== life - 10) return false;
      b.sfx('shatter', 0.6, cx, 1.1);
      for (const c of list)
        for (let i = 0; i < 4; i++) {
          const a = rng.range(0, Math.PI * 2), s = rng.range(0.8, 2.4);
          b.fx.add({ x: c.x, y: c.y, z: c.h * rng.range(0.2, 0.9), vx: Math.cos(a) * s, vy: Math.sin(a) * s * 0.5, vz: rng.range(0.5, 2.5), grav: 0.18, life: rng.int(16, 28), size: rng.range(1.2, 2.2), stops, shape: 'px', glow: 1 });
        }
      return false;
    },
  });
}

/* ---------------------------------------------------------------------------------------------------------------- Glaciate */

const PB_GL_ICE = { dark: '#5fb2e6', light: '#c4f0ff', edge: '#24538e', shine: '#ffffff' };
const PB_GL_STOPS = {
  snow: [[0, [255, 255, 255], 1], [0.6, [210, 240, 255], 0.9], [1, [150, 210, 255], 0]],
  shard: [[0, [255, 255, 255], 1], [0.4, [190, 236, 255], 1], [1, [90, 170, 240], 0]],
};

function* pbGlaciate(b, user, target, move, { glow }) {
  const rng = b.vrng, fx = b.fx;
  let facing = pbLmAngle(user, target);
  const cone = { a: 0, len: 0, half: 0.42, reach: 230 }, patches = [];
  // how far before its body its mouth is
  const aheadOf = (mouth) => Math.min(cone.reach / 2, Math.abs(mouth.x - user.x) * Math.abs(Math.cos(facing)));
  const wind = b.visual({
    layer: 'top',
    draw: (ctx, t) => {
      if (cone.a <= 0.01) return;
      // (it blows down from the mouth, however high that is, to the ground its foe stands on)
      const m = pbLmMouth(user, facing), ahead = aheadOf(m), drop = Math.max(0.18, (user.y - m.y) / (cone.reach - ahead)), len = Math.max(1, cone.len - ahead);
      const dir = (a, d) => ({ x: m.x + Math.cos(a) * d, y: m.y + Math.sin(a) * d * 0.7 + d * drop });
      const l = dir(facing - cone.half, len), r = dir(facing + cone.half, len), far = dir(facing, len);
      const fill = ctx.createLinearGradient(m.x, m.y, far.x, far.y);
      fill.addColorStop(0, `rgba(230,250,255,${0.55 * cone.a})`);
      fill.addColorStop(1, `rgba(150,210,255,${0.08 * cone.a})`);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.moveTo(m.x, m.y);
      ctx.lineTo(l.x, l.y);
      ctx.quadraticCurveTo(far.x + Math.cos(facing) * 12, far.y + Math.sin(facing) * 8, r.x, r.y);
      ctx.closePath();
      ctx.fill();
      // Streaks of wind racing out along the cone.
      ctx.strokeStyle = `rgba(255,255,255,${0.7 * cone.a})`;
      ctx.lineWidth = 1;
      for (let i = 0; i < 12; i++) {
        const along = ((t * 0.07 + i * 0.37) % 1) * len, a = facing + (pbLmNoise(i * 3.1) - 0.5) * cone.half * 1.6;
        const p = dir(a, along), q = dir(a, Math.min(len, along + 14));
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(q.x, q.y);
        ctx.stroke();
      }
      ctx.restore();
      glow(ctx, m.x, m.y, 10 + 3 * Math.sin(t * 0.5), [200, 240, 255], 0.7 * cone.a);
    },
  });
  // The frozen ground left along the cone: pale ice with a white rim and cracks, thawing away.
  const frozen = b.visual({
    layer: 'ground',
    owner: 'arena',
    life: 240,
    draw: (ctx, t, age) => {
      const fade = age < 180 ? 1 : (240 - age) / 60;
      ctx.save();
      for (const p of patches) {
        const k = Math.min(1, (age - p.born) / 6);
        if (k <= 0) continue;
        ctx.globalAlpha = 0.55 * fade * k;
        ctx.fillStyle = '#bfeaff';
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, p.r * k, p.r * k * 0.45, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 0.8 * fade * k;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, p.r * k, p.r * k * 0.45, 0, Math.PI * 1.1, Math.PI * 1.9);
        ctx.stroke();
        ctx.strokeStyle = '#7cc4ee';
        ctx.beginPath();
        ctx.moveTo(p.x - p.r * 0.5 * k, p.y);
        ctx.lineTo(p.x, p.y - p.r * 0.12);
        ctx.lineTo(p.x + p.r * 0.4 * k, p.y + p.r * 0.1);
        ctx.stroke();
      }
      ctx.restore();
    },
  });
  try {
    // 1. It draws in the cold: motes of frost stream into its mouth.
    user.play(pbLmPose(user, 'Charge', 'Idle'), { loop: true, speed: 0.7 });
    b.sfx('lg13r3c_cold_inhale', 0.9, user.x, 1);
    b.sfx('ice_charge', 0.6, user.x, 0.8);
    for (let i = 0; i < 22; i++) {
      if (pbLmCanHit(target)) facing += pbLmWrap(pbLmAngle(user, target) - facing) * 0.2;
      user.face(facing);
      const m = pbLmMouth(user, facing), a = rng.range(0, Math.PI * 2), r = rng.range(18, 34);
      fx.add({ x: m.x + Math.cos(a) * r, y: m.y + Math.sin(a) * r * 0.6, vx: (-Math.cos(a) * r) / 12, vy: (-Math.sin(a) * r * 0.6) / 12, life: 12, size: rng.range(1, 2), size1: 0.4, stops: PB_GL_STOPS.snow, shape: 'px', glow: 1 });
      cone.a = 0;
      b.dimT = 0.25 * Math.min(1, i / 10);
      yield;
    }
    // 2. It blows: the cone of freezing wind opens and runs out to the target; shards and snow fly down it; the ground freezes.
    b.threat(user, target, 'beam');
    user.play('Shoot');
    user.freezeFrame = user.spec.shootPose ?? 2;
    b.sfx('dbj_wind_gust', 1, user.x, 0.8);
    b.sfx('freeze', 0.8, user.x, 0.9);
    const reach = (cone.reach = Math.min(230, pbLmDistance(user, target) + 40));
    let dealt = 0, struck = false;
    for (let i = 0; i < 30; i++) {
      cone.a = Math.min(1, i / 4) * (i > 24 ? (30 - i) / 6 : 1);
      cone.len = reach * pbLmEaseOut(Math.min(1, i / 10));
      const m = pbLmMouth(user, facing), lift = Math.max(0, user.y - m.y); // the mouth's height, for particles that fall
      for (let n = 0; n < 3; n++) {
        const a = facing + rng.range(-cone.half, cone.half), s = rng.range(4, 7);
        fx.add({ x: m.x, y: m.y + lift, z: lift, vx: Math.cos(a) * s, vy: Math.sin(a) * s * 0.7, vz: -Math.max(0.6, (lift / (reach - aheadOf(m))) * s), life: rng.int(16, 26), size: rng.range(1.2, 2), stops: n ? PB_GL_STOPS.snow : PB_GL_STOPS.shard, shape: n ? 'px' : 'streak', stretch: 2.4, glow: 1 });
      }
      if (i % 2 === 0 && i < 24) {
        const d = cone.len * rng.range(0.25, 1), a = facing + rng.range(-cone.half, cone.half) * 0.8;
        patches.push({ x: user.x + Math.cos(a) * d, y: user.y + Math.sin(a) * d, r: rng.range(10, 18) * (0.6 + d / reach), born: frozen.age });
      }
      if (!struck && cone.len >= reach * 0.9) {
        struck = true;
        const off = Math.abs(pbLmWrap(pbLmAngle(user, target) - facing));
        if (pbLmCanHit(target) && pbLmDistance(user, target) <= reach + target.radius && off < cone.half + 0.25) {
          dealt = b.hit(user, target, move, { frac: 1, kb: 2, kbAng: facing, hitstop: 10, shake: 0.6, punch: 0.16, fx: 'ice' }) || 0;
          if (dealt > 0) {
            target.frost = Math.min(1, (target.frost || 0) + 0.6);
            b.sfx('dbk_ice_form', 1, target.x, 1);
            pbLmCrystalRing(b, target, { count: 9, radius: target.radius + 6, height: 18 + target.bodyH * 0.5, colors: PB_GL_ICE, stops: PB_GL_STOPS.shard });
            pbLmStage(b, target, 'spe', -1, 'SPEED');
          }
        }
      }
      b.dimT = 0.3;
      yield;
    }
    if (!dealt) b.miss(target, move);
    user.freezeFrame = null;
    user.play('Idle', { loop: true });
    for (let i = 0; i < 10; i++) yield;
  } finally {
    wind.dead = true;
    user.freezeFrame = null;
  }
}

/* ----------------------------------------------------------------------------------------------------------- Diamond Storm */

/** How many diamonds the storm is of: it fills the air round its foe, as Mega Diancie's does in the seventeenth film. */
const PB_DS_GEMS = 46;
const PB_DS_GEM = { light: '#ffe6f6', mid: '#ff9ed6', dark: '#c0508e', edge: '#6a1d4c' };
const PB_DS_STOPS = { glitter: [[0, [255, 255, 255], 1], [0.4, [255, 210, 240], 1], [1, [255, 130, 200], 0]] };

/** A cut diamond seen from the side, `s` across, turned by `spin` (0..1 of a turn: it narrows and widens as it turns). */
function pbDsDiamond(ctx, x, y, s, spin, alpha) {
  const w = s * (0.35 + 0.65 * Math.abs(Math.cos(spin * Math.PI * 2))), h = s * 1.3;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = PB_DS_GEM.mid;
  ctx.beginPath();
  ctx.moveTo(x, y - h * 0.45);
  ctx.lineTo(x + w * 0.5, y - h * 0.15);
  ctx.lineTo(x, y + h * 0.55);
  ctx.lineTo(x - w * 0.5, y - h * 0.15);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PB_DS_GEM.light;
  ctx.beginPath();
  ctx.moveTo(x, y - h * 0.45);
  ctx.lineTo(x - w * 0.5, y - h * 0.15);
  ctx.lineTo(x, y + h * 0.1);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = PB_DS_GEM.edge;
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(x, y - h * 0.45);
  ctx.lineTo(x + w * 0.5, y - h * 0.15);
  ctx.lineTo(x, y + h * 0.55);
  ctx.lineTo(x - w * 0.5, y - h * 0.15);
  ctx.closePath();
  ctx.stroke();
  ctx.restore();
}

function* pbDiamondStorm(b, user, target, move, { glow }) {
  const rng = b.vrng, fx = b.fx, gems = [];
  for (let i = 0; i < PB_DS_GEMS; i++) gems.push({ a: i * 2.4, r: rng.range(14, 46), h: rng.range(4, 58), s: rng.range(3, 7.5), spin: rng.range(0, 1), born: (i / PB_DS_GEMS) * 19, x: 0, y: 0, z: 0, t: 0 });
  const state = { phase: 'form', storm: 0, center: { x: user.x, y: user.y } };
  const draw = (ctx, t) => {
    ctx.save();
    // The whirlwind itself, a faint pink funnel of wind, while the storm sweeps the target.
    if (state.storm > 0.01) {
      const c = state.center;
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = `rgba(255,200,235,${0.45 * state.storm})`;
      ctx.lineWidth = 1.2;
      for (let i = 0; i < 7; i++) {
        const r = 12 + i * 6;
        ctx.beginPath();
        ctx.ellipse(c.x, c.y - i * 9, r, r * 0.35, 0, t * 0.2 + i, t * 0.2 + i + Math.PI * 1.3);
        ctx.stroke();
      }
      ctx.globalCompositeOperation = 'source-over';
    }
    for (const g of gems) if (g.t > 0) pbDsDiamond(ctx, g.x, g.y - g.z, g.s, g.spin + t * 0.03, Math.min(1, g.t));
    ctx.restore();
  };
  const gemsVis = b.visual({ layer: 'top', draw });
  try {
    // 1. Diamonds form out of the air and circle it, glinting.
    user.play(pbLmPose(user, 'Charge', 'Idle'), { loop: true, speed: 0.8 });
    b.sfx('og11ma_glint', 0.8, user.x, 1);
    b.sfx('og11m_star_gather', 0.7, user.x, 1);
    for (let i = 0; i < 26; i++) {
      for (const g of gems) {
        if (i < g.born) continue;
        g.t = Math.min(1, g.t + 0.15);
        g.a += 0.09;
        g.x = user.x + Math.cos(g.a) * g.r;
        g.y = user.y + Math.sin(g.a) * g.r * 0.45;
        g.z = user.z + g.h + Math.sin(i * 0.2 + g.a) * 3;
      }
      if (i % 3 === 0) {
        const g = gems[rng.int(0, gems.length - 1)];
        fx.add({ x: g.x, y: g.y - g.z, life: 12, size: 3, size1: 0, stops: PB_DS_STOPS.glitter, shape: 'star', glow: 2 });
      }
      b.dimT = 0.25 * Math.min(1, i / 10);
      user.face(pbLmAngle(user, target));
      yield;
    }
    // 2. The storm: they whirl out at the target and round it; they strike as the whirlwind closes on it.
    b.threat(user, target, 'proj');
    user.play(pbLmPose(user, 'Attack', 'Idle'));
    b.sfx('dbj_wind_gust', 0.8, user.x, 1.2);
    b.sfx('og11_gem_shot', 1, user.x, 1);
    const from = { x: user.x, y: user.y }, to = { x: target.x, y: target.y };
    let dealt = 0, struck = false;
    for (let i = 0; i < 30; i++) {
      const k = pbLmEaseOut(Math.min(1, i / 16));
      if (pbLmCanHit(target)) (to.x = target.x), (to.y = target.y);
      state.center = { x: pbLmLerp(from.x, to.x, k), y: pbLmLerp(from.y, to.y, k) };
      state.storm = Math.min(1, i / 6) * (i > 24 ? (30 - i) / 6 : 1);
      for (const g of gems) {
        g.a += 0.28;
        const r = g.r * (1 - 0.3 * k);
        g.x = state.center.x + Math.cos(g.a) * r;
        g.y = state.center.y + Math.sin(g.a) * r * 0.4;
        g.z = g.h * (0.6 + 0.4 * Math.sin(g.a * 2));
        if (rng.chance(0.12)) fx.add({ x: g.x, y: g.y, z: g.z, vx: -Math.sin(g.a), vy: Math.cos(g.a) * 0.4, life: 10, size: 1.4, size1: 0.3, stops: PB_DS_STOPS.glitter, shape: 'px', glow: 1.5 });
      }
      if (!struck && k > 0.92) {
        struck = true;
        if (pbLmCanHit(target) && pbLmDistance(state.center, target) < target.radius + 20) {
          dealt = b.hit(user, target, move, { frac: 1, kb: 3, kbAng: pbLmAngle(from, to), hitstop: 12, shake: 0.7, punch: 0.18, fx: 'rock' }) || 0;
          if (dealt > 0) {
            b.sfx('og11_glass_break', 0.8, target.x, 1.2);
            b.flash([255, 225, 245], 0.24, 6);
            for (let n = 0; n < 5; n++) b.decals.crack(target.x, target.y + 1, rng.range(12, 26), rng.range(0, Math.PI * 2));
            const at = pbLmBody(target);
            for (let n = 0; n < 44; n++) {
              const a = rng.range(0, Math.PI * 2), s = rng.range(1, 5.5);
              fx.add({ x: at.x, y: at.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s * 0.7, drag: 0.06, life: rng.int(14, 26), size: rng.range(1.5, 3), size1: 0, stops: PB_DS_STOPS.glitter, shape: n % 3 ? 'px' : 'star', glow: 2 });
            }
          }
        }
      }
      b.dimT = 0.3;
      yield;
    }
    if (!dealt) b.miss(target, move);
    // The diamonds burst into glitter; half the time its Defense rises sharply.
    for (const g of gems) fx.add({ x: g.x, y: g.y, z: g.z, vz: 1, grav: 0.1, life: 18, size: 2.5, size1: 0, stops: PB_DS_STOPS.glitter, shape: 'star', glow: 2 });
    gems.length = 0;
    if (dealt > 0 && b.rng.chance(0.5)) {
      b.sfx('buff', 0.8, user.x, 1.1);
      pbLmStage(b, user, 'def', 2, 'DEFENSE');
    }
    user.play('Idle', { loop: true });
    for (let i = 0; i < 10; i++) yield;
  } finally {
    gemsVis.dead = true;
  }
}

/* ---------------------------------------------------------------------------------------------------------------- V-create */

const PB_VC_STOPS = {
  flame: [[0, [255, 255, 255], 1], [0.15, [255, 244, 160], 1], [0.4, [255, 170, 40], 1], [0.7, [255, 80, 20], 0.9], [1, [120, 20, 10], 0]],
  ember: [[0, [255, 250, 200], 1], [0.5, [255, 150, 40], 1], [1, [200, 40, 10], 0]],
  // (many of these lie over one another, and their light adds up: no white in them)
  trail: [[0, [255, 170, 50], 0.55], [0.4, [255, 100, 20], 0.45], [1, [130, 20, 10], 0]],
};

/** The V's bands, outside in: [half its width as a share of an arm, colour, alpha]; one in the other, as they shine in the fourteenth film. */
const PB_VC_BANDS = [
  [0.21, [255, 110, 20], 0.55],
  [0.16, [255, 190, 30], 1],
  [0.105, [255, 252, 225], 1],
  [0.05, [255, 222, 70], 1],
];
/** How far its arms lean out, like Victini's ears (radians), and how long they are: over its head, as it flies, and over the foe it bursts on. */
const PB_VC_LEAN = 0.62;
const PB_VC_ARM = { least: 20, flight: 1.7, blast: 105 };

/** A V of fire standing on `at`, its arms `size` long, `k` its strength. */
function pbVcDrawV(ctx, at, size, k, t, glow) {
  if (k <= 0.01) return;
  const arm = size * Math.min(1, k) * (1 + 0.05 * Math.sin(t * 0.9)),
    dx = Math.sin(PB_VC_LEAN), dy = -Math.cos(PB_VC_LEAN);
  glow(ctx, at.x, at.y - arm * 0.5, arm * 1.25, [255, 140, 30], 0.6 * k);
  ctx.save();
  ctx.translate(at.x, at.y - arm * 0.15);
  for (const [half, color, a] of PB_VC_BANDS) {
    const w = half * arm, tip = w / dx;
    ctx.fillStyle = pbLmRgba(color, a * Math.min(1, k * 1.4));
    ctx.beginPath();
    ctx.moveTo(0, tip);
    for (const side of [1, -1]) {
      const end = [[0.88, w], [1.02 + half, 0], [0.8, -w]].map(([along, off]) => [side * (dx * along * arm - dy * off), dy * along * arm + dx * off]);
      for (const [x, y] of side > 0 ? end : end.reverse()) ctx.lineTo(x, y);
      if (side > 0) ctx.lineTo(0, -tip);
    }
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/** Fire licking up off the V's arms. */
function pbVcLick(b, at, size, count) {
  for (let n = 0; n < count; n++) {
    const side = b.vrng.chance(0.5) ? 1 : -1, along = size * b.vrng.range(0.2, 1);
    b.fx.add({ x: at.x + side * Math.sin(PB_VC_LEAN) * along, y: at.y - Math.cos(PB_VC_LEAN) * along, vx: side * 0.3, vy: -b.vrng.range(0.6, 1.6), life: b.vrng.int(9, 16), size: Math.min(6, size * b.vrng.range(0.08, 0.16)), size1: 0.6, stops: PB_VC_STOPS.flame, shape: 'glow' });
  }
}

function* pbVCreate(b, user, target, move, { glow }) {
  const rng = b.vrng, fx = b.fx;
  let facing = pbLmAngle(user, target);
  const least = Math.max(PB_VC_ARM.least, user.bodyH * 0.9);
  const flame = { v: 0, aura: 0, arm: least, blast: 0, over: null };
  const head = () => pbLmMouth(user, facing);
  const vis = b.visual({
    layer: 'top',
    draw: (ctx, t) => {
      if (flame.aura > 0.01) {
        const at = pbLmBody(user);
        glow(ctx, at.x, at.y, flame.arm * 1.1, [255, 90, 20], 0.7 * flame.aura);
      }
      pbVcDrawV(ctx, head(), flame.arm, flame.v, t, glow);
      if (flame.over) pbVcDrawV(ctx, flame.over, PB_VC_ARM.blast, flame.blast, t, glow);
    },
  });
  user.melee = true;
  try {
    // 1. Its ears catch fire.
    user.play(pbLmPose(user, 'Charge', 'Idle'), { loop: true, speed: 0.8 });
    b.sfx('flame_start', 0.9, user.x, 1.1);
    b.sfx('fire_charge', 0.8, user.x, 1);
    for (let i = 0; i < 18; i++) {
      user.face(facing);
      const h = head();
      for (const side of [-1, 1]) fx.add({ x: h.x + side * 4, y: h.y - 4, vx: rng.range(-0.3, 0.3), vy: -rng.range(0.8, 1.8), life: rng.int(10, 16), size: rng.range(2, 3.4), size1: 0.5, stops: PB_VC_STOPS.flame, shape: 'glow' });
      b.dimT = 0.25 * Math.min(1, i / 8);
      yield;
    }
    // 2. The flames settle into a V of yellow fire round its head and a red aura on its body.
    b.sfx('dbk_fire_vortex', 0.8, user.x, 1.2);
    for (let i = 0; i < 14; i++) {
      flame.v = pbLmEaseOut(Math.min(1, (i + 1) / 8));
      flame.aura = Math.min(1, (i + 1) / 6);
      if (pbLmCanHit(target)) facing += pbLmWrap(pbLmAngle(user, target) - facing) * 0.3;
      user.face(facing);
      user.sx = pbLmLerp(user.sx, 1.12, 0.3);
      user.sy = pbLmLerp(user.sy, 0.88, 0.3);
      pbVcLick(b, head(), flame.arm, 2);
      if (i % 2 === 0) {
        const at = pbLmBody(user), a = rng.range(0, Math.PI * 2);
        fx.add({ x: at.x + Math.cos(a) * user.radius, y: at.y + Math.sin(a) * user.radius * 0.6, vy: -1, life: 14, size: 2.6, size1: 0.4, stops: PB_VC_STOPS.flame, shape: 'glow' });
      }
      b.dimT = 0.3;
      yield;
    }
    // 3. It charges, V first, and headbutts.
    b.threat(user, target, 'dash');
    b.sfx('dash', 1, user.x, 0.8);
    b.sfx('fireball_launch', 0.8, user.x, 0.9);
    user.play(pbLmPose(user, 'Attack', 'Walk', 'Idle'), { loop: true, speed: 2 });
    let dealt = 0, reached = false;
    for (let i = 0; i < 18; i++) {
      if (pbLmCanHit(target)) facing += pbLmWrap(pbLmAngle(user, target) - facing) * 0.35;
      user.face(facing);
      pbLmStep(b, user, facing, 8);
      user.kvx *= 0.5;
      user.kvy *= 0.5;
      user.afterimage([255, 110, 40], 10);
      flame.arm = pbLmLerp(flame.arm, least * PB_VC_ARM.flight, 0.2); // (the fire swells as it flies)
      pbVcLick(b, head(), flame.arm, 3);
      const at = pbLmBody(user);
      for (let n = 0; n < 4; n++) {
        const off = rng.range(-0.35, 0.35) * flame.arm, back = rng.range(1, 3.5);
        fx.add({ x: at.x - Math.cos(facing) * 6 - Math.sin(facing) * off, y: at.y + Math.cos(facing) * off, vx: -Math.cos(facing) * back, vy: -Math.sin(facing) * back * 0.7 - 0.4, life: rng.int(14, 24), size: rng.range(4, 8), size1: 1, stops: PB_VC_STOPS.trail, shape: 'glow' });
      }
      if (i % 3 === 0) b.decals.scorch(user.x, user.y + 1, 4);
      if (pbLmCanHit(target) && pbLmDistance(user, target) <= user.radius + target.radius + 6) {
        reached = true;
        break;
      }
      b.dimT = 0.3;
      yield;
    }
    // 4. A huge explosion of fire.
    if (reached) {
      dealt = b.hit(user, target, move, { frac: 1, kb: 6, kbAng: facing, hitstop: 16, shake: 1.2, punch: 0.3, fx: 'fire', launch: 2 }) || 0;
      b.sfx('explosion', 1, target.x, 0.8);
      b.sfx('dbk_fire_burst', 1, target.x, 0.9);
      b.flash([255, 200, 120], 0.35, 8);
      b.shakeAdd(1);
      // (a great V of fire stands over the foe, and the ground under it stays burnt and broken)
      flame.over = { x: target.x, y: target.y };
      b.decals.scorch(target.x, target.y, 24);
      b.decals.crater(target.x, target.y, 14);
      for (const reach of [70, 120]) fx.add({ x: target.x, y: target.y, life: 24, size: 8, size1: reach, stops: PB_VC_STOPS.flame, shape: 'ring', layer: 'ground', width: 4, add: true, squash: 0.5 });
      for (let n = 0; n < 60; n++) {
        const a = rng.range(0, Math.PI * 2), s = rng.range(1, 6.5);
        fx.add({ x: target.x + Math.cos(a) * s * 7, y: target.y - 10 + Math.sin(a) * s * 4, vx: Math.cos(a) * s, vy: Math.sin(a) * s * 0.7 - 0.6, drag: 0.05, life: rng.int(18, 34), size: rng.range(3, 7), size1: 1, stops: PB_VC_STOPS.flame, shape: 'glow' });
      }
      for (let n = 0; n < 24; n++) {
        const a = rng.range(0, Math.PI * 2), s = rng.range(1.5, 4);
        fx.add({ x: target.x, y: target.y, z: 10, vx: Math.cos(a) * s, vy: Math.sin(a) * s * 0.5, vz: rng.range(2, 5), grav: 0.2, life: rng.int(24, 40), size: rng.range(1.2, 2), stops: PB_VC_STOPS.ember, shape: 'px', glow: 1 });
      }
    }
    if (!dealt) b.miss(target, move);
    flame.v = 0;
    flame.aura = 0;
    user.play('Idle', { loop: true });
    for (let i = 0; i < 8; i++) {
      user.sx = pbLmLerp(user.sx, 1, 0.3);
      user.sy = pbLmLerp(user.sy, 1, 0.3);
      if (flame.over) {
        flame.blast = pbLmEaseOut((i + 1) / 5);
        pbVcLick(b, flame.over, PB_VC_ARM.blast, 5);
      }
      yield;
    }
    // Spending itself so lowers its Defense, Sp. Def and Speed.
    if (dealt > 0) {
      pbLmStage(b, user, 'def', -1, 'DEFENSE');
      pbLmStage(b, user, 'spd', -1, 'SP. DEF');
      pbLmStage(b, user, 'spe', -1, 'SPEED');
    }
    for (let i = 0; i < 8; i++) {
      flame.blast = 1 - (i + 1) / 8;
      yield;
    }
  } finally {
    vis.dead = true;
    user.melee = false;
    user.sx = user.sy = 1;
  }
}

/* ----------------------------------------------------------------------------------------------------------- Oblivion Wing */

function* pbOblivionWing(b, user, target, move, { glow }) {
  const rng = b.vrng, fx = b.fx;
  let facing = pbLmAngle(user, target);
  const beam = { a: 0, len: 0, stone: 0, drain: 0, orb: 0, fired: false };
  const orbRadius = () => 1 + 8 * beam.orb;
  // The orb gathers just in front of the tip of its head, raised as it gathers, level once it fires; the beam leaves from it.
  const from = () => pbLmOrbAtMouth(user, facing, orbRadius(), !beam.fired);
  const to = () => pbLmBody(target);
  const vis = b.visual({
    layer: 'top',
    draw: (ctx, t) => {
      const p = from();
      if (beam.a > 0.01) {
        const q = to(), d = Math.hypot(q.x - p.x, q.y - p.y), len = Math.min(d, beam.len), ang = Math.atan2(q.y - p.y, q.x - p.x);
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(ang);
        ctx.globalCompositeOperation = 'lighter';
        const width = 9 + 2 * Math.sin(t * 0.7);
        for (const [w, color, a] of [[2.2, [200, 20, 40], 0.45], [1.3, [255, 60, 70], 0.75], [0.5, [255, 200, 200], 1]]) {
          ctx.fillStyle = `rgba(${color[0]},${color[1]},${color[2]},${a * beam.a})`;
          ctx.fillRect(0, (-width * w) / 2, len, width * w);
        }
        ctx.globalCompositeOperation = 'source-over';
        // The dark spiral twisting through it.
        ctx.strokeStyle = `rgba(30,0,10,${0.7 * beam.a})`;
        ctx.lineWidth = 2;
        for (const phase of [0, Math.PI]) {
          ctx.beginPath();
          for (let x = 0; x <= len; x += 3) {
            const y = Math.sin(x * 0.12 - t * 0.5 + phase) * width * 0.9;
            x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
        ctx.restore();
        glow(ctx, p.x, p.y, 22, [255, 40, 60], 0.6 * beam.a);
        glow(ctx, q.x, q.y, 18, [255, 60, 80], 0.5 * beam.a);
      }
      // The orb: a dark core in a red rim, two bright arcs turning in it; drawn over the beam's root.
      if (beam.orb > 0.01) {
        const r = orbRadius();
        glow(ctx, p.x, p.y, r * 3.2, [255, 40, 60], 0.55 * beam.orb);
        ctx.save();
        ctx.globalAlpha = beam.orb;
        ctx.fillStyle = '#2a0010';
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = 'rgba(255,60,70,0.9)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255,170,180,0.8)';
        ctx.lineWidth = 1;
        for (const k of [0, Math.PI]) {
          ctx.beginPath();
          ctx.arc(p.x, p.y, r * 0.6, t * 0.25 + k, t * 0.25 + k + 1.6);
          ctx.stroke();
        }
        ctx.restore();
      }
      // The target greys over like stone, cracked, while its life is drained.
      if (beam.stone > 0.01 && !target.hidden) {
        const q = to(), r = target.radius * 0.9, h = target.bodyH * 0.55;
        ctx.save();
        ctx.globalAlpha = 0.55 * beam.stone;
        ctx.fillStyle = '#8a8a8e';
        ctx.beginPath();
        ctx.ellipse(q.x, q.y, r, h, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 0.8 * beam.stone;
        ctx.strokeStyle = '#3a3a40';
        ctx.lineWidth = 1;
        for (let i = 0; i < 4; i++) {
          const a = i * 1.7 + 0.4;
          ctx.beginPath();
          ctx.moveTo(q.x + Math.cos(a) * r * 0.1, q.y + Math.sin(a) * h * 0.1);
          ctx.lineTo(q.x + Math.cos(a) * r * 0.55, q.y + Math.sin(a + 0.3) * h * 0.5);
          ctx.lineTo(q.x + Math.cos(a + 0.25) * r * 0.85, q.y + Math.sin(a) * h * 0.8);
          ctx.stroke();
        }
        ctx.restore();
      }
    },
  });
  try {
    // 1. Wings spread; red and black energy gathers into an orb before its mouth.
    user.play(pbLmPose(user, 'Charge', 'Idle'), { loop: true, speed: 0.7 });
    b.sfx('lg13r3a_dark_gather', 1, user.x, 0.9);
    b.sfx('wing_flap', 0.7, user.x, 0.8);
    for (let i = 0; i < 24; i++) {
      if (pbLmCanHit(target)) facing += pbLmWrap(pbLmAngle(user, target) - facing) * 0.2;
      user.face(facing);
      const p = from(), a = rng.range(0, Math.PI * 2), r = rng.range(22, 40);
      fx.add({ x: p.x + Math.cos(a) * r, y: p.y + Math.sin(a) * r * 0.6, vx: (-Math.cos(a) * r) / 11, vy: (-Math.sin(a) * r * 0.6) / 11, life: 11, size: rng.range(1.4, 2.6), size1: 0.4, stops: i % 2 ? PB_OW_STOPS.red : PB_OW_STOPS.dark, shape: 'px', glow: 1 });
      beam.orb = pbLmChargeGrowth(i, 24);
      b.dimT = 0.35 * Math.min(1, i / 10);
      yield;
    }
    // 2. The beam, from the orb: it reaches the target, holds on it, and the target's life runs back up it.
    b.threat(user, target, 'beam');
    user.play('Shoot');
    user.freezeFrame = user.spec.shootPose ?? 2;
    beam.fired = true;
    b.sfx('og11_beam_roar', 1, user.x, 0.8);
    let dealt = 0;
    const reach = pbLmDistance(user, target) + 20;
    for (let i = 0; i < 34; i++) {
      beam.a = Math.min(1, i / 3) * (i > 28 ? (34 - i) / 6 : 1);
      beam.orb = i > 28 ? (34 - i) / 6 : 1;
      beam.len = reach * pbLmEaseOut(Math.min(1, i / 6));
      if (i === 7) {
        if (pbLmCanHit(target) && pbLmDistance(user, target) < 260) {
          dealt = b.hit(user, target, move, { frac: 1, kb: 1.5, kbAng: facing, hitstop: 10, shake: 0.6, punch: 0.18, fx: 'dark' }) || 0;
          if (dealt > 0) b.sfx('dbv4m_dark_impact', 0.9, target.x, 1);
        }
      }
      if (dealt > 0 && i > 7) {
        beam.stone = Math.min(1, beam.stone + 0.12);
        if (i % 2 === 0) {
          const p = from(), q = to(), k = rng.range(0, 1);
          fx.add({ x: pbLmLerp(q.x, p.x, k), y: pbLmLerp(q.y, p.y, k), vx: (p.x - q.x) / 18, vy: (p.y - q.y) / 18, life: 14, size: 2.2, size1: 0.6, stops: PB_OW_STOPS.life, shape: 'glow' });
        }
      }
      b.dimT = 0.4;
      yield;
    }
    if (dealt > 0) pbLmHeal(b, user, Math.max(1, Math.round(dealt * 0.75)));
    else b.miss(target, move);
    beam.orb = 0;
    user.freezeFrame = null;
    user.play('Idle', { loop: true });
    for (let i = 0; i < 24; i++) {
      beam.stone = Math.max(0, beam.stone - 0.05);
      yield;
    }
  } finally {
    vis.dead = true;
    user.freezeFrame = null;
  }
}

const PB_OW_STOPS = {
  red: [[0, [255, 220, 220], 1], [0.4, [255, 60, 70], 1], [1, [140, 0, 20], 0]],
  dark: [[0, [120, 20, 40], 1], [0.5, [50, 0, 15], 1], [1, [10, 0, 5], 0]],
  life: [[0, [255, 255, 255], 1], [0.4, [255, 120, 130], 1], [1, [200, 20, 40], 0]],
};

/* --------------------------------------------------------------------------------------------------------- Thousand Arrows */

const PB_TA_STOPS = { cell: [[0, [240, 255, 230], 1], [0.4, [120, 255, 110], 1], [1, [20, 140, 50], 0]] };

function* pbThousandArrows(b, user, target, move, { glow }) {
  const rng = b.vrng, fx = b.fx, arrows = [], stuck = [];
  const zone = { x: target.x, y: target.y, r: 34, a: 0 };
  // Each arrow: a green shaft with a head, falling from the sky at its spot; once down it stands in the ground, then fades.
  const drawArrow = (ctx, x, y, z, len, alpha) => {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = 'rgba(90,255,110,0.5)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x, y - z - len);
    ctx.lineTo(x, y - z);
    ctx.stroke();
    ctx.strokeStyle = '#d8ffd0';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, y - z - len);
    ctx.lineTo(x, y - z);
    ctx.stroke();
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#7dff6e';
    ctx.beginPath();
    ctx.moveTo(x, y - z + 3);
    ctx.lineTo(x - 2.5, y - z - 2);
    ctx.lineTo(x + 2.5, y - z - 2);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };
  const sky = b.visual({
    layer: 'top',
    draw: (ctx, t) => {
      for (const a of arrows) if (a.z > 0) drawArrow(ctx, a.x, a.y, a.z, 14, 1);
    },
  });
  const ground = b.visual({
    layer: 'ground',
    owner: 'arena',
    life: 200,
    draw: (ctx, t, age) => {
      if (zone.a > 0.01) {
        ctx.save();
        ctx.globalAlpha = 0.6 * zone.a;
        ctx.strokeStyle = '#6dff7a';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.ellipse(zone.x, zone.y, zone.r, zone.r * 0.45, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([3, 4]);
        ctx.lineDashOffset = -t * 0.5;
        ctx.beginPath();
        ctx.ellipse(zone.x, zone.y, zone.r * 0.6, zone.r * 0.27, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      const fade = age < 150 ? 1 : (200 - age) / 50;
      for (const s of stuck) drawArrow(ctx, s.x, s.y, -2, 8, 0.9 * fade);
    },
  });
  try {
    // 1. Green cells gather on it and shoot up into the sky.
    user.play(pbLmPose(user, 'Charge', 'Roar', 'Idle'), { loop: true, speed: 0.8 });
    b.sfx('dragon_charge', 0.8, user.x, 1.1);
    for (let i = 0; i < 22; i++) {
      user.face(pbLmAngle(user, target));
      const at = pbLmBody(user);
      fx.add({ x: at.x + rng.range(-10, 10), y: at.y + rng.range(-6, 6), vy: -rng.range(5, 8), drag: 0, life: 16, size: 1.8, size1: 1, stops: PB_TA_STOPS.cell, shape: 'streak', stretch: 3, glow: 1.5 });
      if (i % 4 === 0) b.sfx('whirl', 0.4, user.x, 1.6);
      zone.a = Math.min(1, i / 10);
      if (pbLmCanHit(target)) (zone.x = target.x), (zone.y = target.y);
      b.dimT = 0.25 * Math.min(1, i / 10);
      yield;
    }
    // 2. A beat of quiet, then the rain of arrows on the target's spot.
    b.threat(user, target, 'aoe');
    for (let i = 0; i < 10; i++) {
      if (pbLmCanHit(target)) (zone.x = target.x), (zone.y = target.y);
      yield;
    }
    b.sfx('lg13r3d_rock_erupt', 0.7, zone.x, 1.2);
    let dealt = 0, struck = false;
    for (let i = 0; i < 34; i++) {
      if (i < 24)
        for (let n = 0; n < 3; n++) {
          const a = rng.range(0, Math.PI * 2), r = Math.sqrt(rng.range(0, 1)) * zone.r;
          arrows.push({ x: zone.x + Math.cos(a) * r, y: zone.y + Math.sin(a) * r * 0.45, z: rng.range(140, 200), v: rng.range(14, 18) });
        }
      for (const a of arrows) {
        if (a.z <= 0) continue;
        a.z -= a.v;
        if (a.z <= 0) {
          a.z = 0;
          stuck.push({ x: a.x, y: a.y });
          fx.add({ x: a.x, y: a.y, z: 1, vz: 1.2, grav: 0.15, life: 12, size: 1.6, stops: PB_TA_STOPS.cell, shape: 'px', glow: 1 });
          if (rng.chance(0.2)) b.sfx('rock', 0.25, a.x, rng.range(1.4, 1.8));
        }
      }
      if (!struck && stuck.length >= 6) {
        struck = true;
        if (pbLmCanHit(target) && pbLmDistance(target, zone) < zone.r + target.radius) {
          const airborne = target.types.includes('flying') || target.spec?.levitate || target.z > 2 || target.flies;
          target.rkSmacked = true; // in the air or not, it is hit, and brought down (the engine's Smack Down rule)
          dealt = b.hit(user, target, move, { frac: 1, kb: 1, kbAng: pbLmAngle(user, target), hitstop: 10, shake: 0.8, punch: 0.2, fx: 'rock' }) || 0;
          if (dealt > 0 && airborne) {
            pbLmSay(b, target, `${target.name} FELL STRAIGHT DOWN!`, '#f0d0a0');
            target.vz = Math.min(target.vz || 0, -3);
            target.z = Math.max(0, (target.z || 0) * 0.5);
          }
        }
      }
      zone.a = Math.max(0, zone.a - 0.03);
      b.dimT = 0.3;
      yield;
    }
    if (!dealt) b.miss(target, move);
    user.play('Idle', { loop: true });
    for (let i = 0; i < 6; i++) yield;
  } finally {
    sky.dead = true;
    zone.a = 0;
  }
}
