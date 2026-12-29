// Engine patch 92-birds-power: the legendary birds' power shows round their bodies all the time, as in the anime.
//
//   Moltres           its wings, crest and tail burn: soft flames stream up off them and lean back as it flies, embers come off
//   Zapdos            short bolts crackle over its feathers now and then, one after the other as it gathers its power
//   Articuno          cold air sinks off its wings and its long tail, ice crystals glitter in it and drift down
//   Galarian Moltres  a dark aura burns off its wings, black, crimson and pink, as with its Fiery Wrath
//
// It is quiet at rest, stronger in fast flight, strongest during a move, and dies away as they faint. The flames start at the pixels of
// the sprite that are flames, whatever the pose, and are drawn in the sprite's own pixels, behind it; the bolts and the glitter before it.
// Looks only: none of it takes a random number of the battle or plays a part in it. It is drawn with the sprite, so the 2.5D view, whose
// cards are the sprites, has it as well. Lives in the engine module's scope (engine/build.js); the call points are in edits.js.
//
//   prelude.js  who has which, how strong it is now, where on the sprite it starts      looks.js  how each looks

/** Flames' colours on the sheets: the normal one's, the shiny one's, the skin's. */
const PB_MOLTRES_FLAMES = [
  ...['215,63,0', '159,0,0', '255,135,191', '255,135,95'],
  ...['212,0,26', '151,0,0', '255,179,53', '243,99,51'],
  ...['231,63,0', '255,151,47', '255,135,39'],
];
const PB_GALAR_MOLTRES_FLAMES = [
  ...['160,0,49', '233,32,117', '246,93,156', '255,149,197', '164,14,57', '230,0,76'],
  ...['160,51,17', '206,65,22', '198,110,33', '235,130,38', '173,60,29', '211,74,35'],
];

const PB_BIRD = {
  /** How strong it is at rest, how much fast flight adds, and in a move; it rises and falls so much a tick. */
  rest: 0.5,
  flight: 0.25,
  move: 1,
  rises: 1 / 14,
  falls: 1 / 40,
  /** It reaches this far past the sprite's frame, px of the sheet. */
  pad: 32,
};

/** How strong fighter `f`'s power should be now, 0 to 1. */
function pbBirdGoal(f, speed) {
  if (f.fainted || f.hidden) return 0;
  if (f.action && f.actionIsMove) return PB_BIRD.move;
  return PB_BIRD.rest + PB_BIRD.flight * Math.min(1, speed / 2.5);
}

/** Its state, brought up to the battle's tick: k, how strong it is; (vx, vy), how it moves, smoothed; `isNew`, whether a tick has passed. */
function pbBirdOf(f) {
  const { tick } = f.b,
    power = (f.pbBird ||= { k: 0, at: tick, x: f.x, y: f.y - f.z, vx: 0, vy: 0 }),
    ticks = Math.min(60, tick - power.at),
    y = f.y - f.z;
  power.isNew = ticks > 0;
  if (!power.isNew) return power;
  const ease = 1 - 0.8 ** ticks,
    [dx, dy] = [(f.x - power.x) / ticks, (y - power.y) / ticks],
    isLeap = Math.hypot(dx, dy) > 14; // (set down elsewhere, not flown there)
  power.vx += ((isLeap ? 0 : dx) - power.vx) * ease;
  power.vy += ((isLeap ? 0 : dy) - power.vy) * ease;
  const goal = pbBirdGoal(f, Math.hypot(power.vx, power.vy));
  power.k = goal > power.k ? Math.min(goal, power.k + ticks * PB_BIRD.rises) : Math.max(goal, power.k - ticks * PB_BIRD.falls);
  return Object.assign(power, { at: tick, x: f.x, y });
}

const pbBirdFrames = new WeakMap();

/**
 * Where on one frame of a sheet the power starts.
 * @param {{ sheet: CanvasImageSource, w: number, h: number }} anim
 * @param {Set<string>} [colours] 'r,g,b' of the pixels it starts at; all of the body if there are none
 * @returns {{ w: number, h: number, heat: Float32Array, spots: number[][] }} w, h: the frame's and PB_BIRD.pad on each side; heat: 1 on
 *   those pixels, falling to 0 a few px off them; spots: those on the outline, [x, y] from the frame's corner
 */
function pbBirdFrame(anim, row, col, colours) {
  const { sheet, w, h } = anim;
  if (!pbBirdFrames.has(sheet)) pbBirdFrames.set(sheet, new Map());
  const frames = pbBirdFrames.get(sheet),
    key = row * 1000 + col;
  if (!frames.has(key)) {
    const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h }),
      ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(sheet, col * w, row * h, w, h, 0, 0, w, h);
    frames.set(key, pbBirdStarts(ctx.getImageData(0, 0, w, h).data, w, h, colours));
  }
  return frames.get(key);
}

/** pbBirdFrame's, from the frame's pixels. */
function pbBirdStarts(px, w, h, colours) {
  const { pad } = PB_BIRD,
    REACH = 4,
    W = w + 2 * pad,
    H = h + 2 * pad,
    heat = new Float32Array(W * H),
    spots = [],
    isBody = (x, y) => x >= 0 && y >= 0 && x < w && y < h && px[(y * w + x) * 4 + 3] > 200;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if (!isBody(x, y) || (colours && !colours.has(`${px[i]},${px[i + 1]},${px[i + 2]}`))) continue;
      // The outline is a dark line of its own, so the flames' own pixels begin 1 or 2 px inside it.
      if (![-2, 2].every((d) => isBody(x + d, y) && isBody(x, y + d))) spots.push([x, y]);
      for (let dy = -REACH; dy <= REACH; dy++)
        for (let dx = -REACH; dx <= REACH; dx++) {
          const at = (y + pad + dy) * W + x + pad + dx;
          heat[at] = Math.max(heat[at], 1 - Math.sqrt(dx * dx + dy * dy) / (REACH + 1));
        }
    }
  return { w: W, h: H, heat, spots };
}

/** Runs `draw` with the context laid on the frame `now` as the engine lays the sprite: from the frame's corner, 1 unit a px of the sheet. */
function pbOnSprite(ctx, now, row, draw) {
  const { a } = now,
    c = a.shad?.[row]?.[now.i]?.centroid || { x: a.w / 2, y: a.h * 0.75 };
  ctx.save();
  ctx.translate(Math.round(now.x), Math.round(now.y - now.z));
  if (now.tilt) ctx.rotate(now.tilt);
  ctx.scale(now.sx, now.sy);
  ctx.translate(-c.x, -c.y);
  draw();
  ctx.restore();
}

/** What both drawings need to know, or null: the bird's look (PB_BIRD_LOOKS, looks.js), its state, the frame and where on it the power starts. */
function pbBirdNow(f, now) {
  const look = PB_BIRD_LOOKS[f.spec?.dex];
  if (!look || !now.a?.sheet) return null;
  const power = pbBirdOf(f),
    row = now.r >= now.a.rows ? 0 : now.r;
  return { look, power, row, frame: pbBirdFrame(now.a, row, now.i, look.from) };
}

/** Called right before a fighter's sprite is drawn. `now`: its frame and place, as the engine draws it; `glow`: the engine's light. */
function pbDrawBirdBehind(ctx, f, now, glow) {
  const shown = pbBirdNow(f, now);
  if (!shown) return;
  if (shown.power.isNew) shown.look.sheds(f, shown.power);
  if (shown.power.k > 0.02) shown.look.behind?.(ctx, f, now, shown, glow);
}

/** Called right after it, with the same. */
function pbDrawBirdBefore(ctx, f, now, glow) {
  const shown = pbBirdNow(f, now);
  if (shown?.power.k > 0.02) shown.look.before?.(ctx, f, now, shown, glow);
}
