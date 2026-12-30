// Engine patch 92-legends-aura: Dialga, Palkia, Giratina and Arceus, whose power is time, space, the world behind this one, and all of them;
// and Regigigas, which drew the continents into their places.
// What is drawn for no one else, and their looks (looks.js has the others').

/** Runs `draw` with the context at the middle of its body, 1 unit a px of its sprite, however that is turned; `draw` gets the body's height. */
function pbAtAuraMiddle(ctx, f, draw) {
  ctx.save();
  ctx.translate(Math.round(f.x), Math.round(f.y - f.z - f.bodyH * 0.5));
  ctx.scale(f.scale, f.scale);
  draw(f.bodyH / f.scale);
  ctx.restore();
}

/** The dial of a clock behind it: its hands creep on at rest and run back, ever faster, as it gathers its power. `shades`: rim, faint, hand. */
function pbDrawAuraClock(ctx, f, { power }, shades) {
  const turned = pbAuraTurned(power, [0.14, -0.12], false),
    px = pbWaterPixels();
  pbAtAuraMiddle(ctx, f, (tall) => {
    const r = tall * 0.68,
      dot = (shade, turn, far) => px.add(shade, Math.round(Math.sin(turn) * far), Math.round(-Math.cos(turn) * far)),
      ring = (shade, far) => {
        for (let i = 0; i < far * 8; i++) dot(shade, (i / (far * 8)) * Math.PI * 2, far);
      };
    ring('rim', r);
    ring('faint', r - 2);
    ring('faint', r * 0.6);
    for (let hour = 0; hour < 12; hour++)
      for (let d = 3; d < (hour % 3 ? 6 : 9); d++) dot(hour % 3 ? 'rim' : 'hand', (hour * Math.PI) / 6, r - d);
    for (const [turn, long, thick] of [
      [turned / 12 + 5.2, 0.42, 0.9],
      [turned, 0.7, 0.4],
    ])
      // prettier-ignore
      for (let d = -3; d < r * long; d += 0.5)
        for (const aside of [-thick, 0, thick])
          px.add('hand', Math.round(Math.sin(turn) * d + Math.cos(turn) * aside), Math.round(-Math.cos(turn) * d + Math.sin(turn) * aside));
    px.draw(ctx, shades, (f.alpha ?? 1) * Math.max(0, pbLmLerp(0.1, 1, power.k)));
  });
}

/** Its gems blaze as it attacks: light round each, and a flare that flickers. */
function pbDrawAuraGems(ctx, f, now, { power: { k }, row, frame }, rgb) {
  const calm = PB_AURA.rest + PB_AURA.flight,
    blaze = ((k - calm) / (PB_AURA.move - calm)) * (0.85 + 0.15 * Math.sin(f.b.frame * 0.4)),
    px = pbWaterPixels();
  if (blaze <= 0 || !frame.gems.length) return;
  // not added to what is there as other light is: on a pale floor it would not be seen
  pbOnSprite(ctx, now, row, () => {
    for (const [x, y] of frame.gems) {
      const light = ctx.createRadialGradient(x + 0.5, y + 0.5, 0, x + 0.5, y + 0.5, 15);
      for (const [at, colour, a] of [[0, [255, 255, 255], 1], [0.16, [255, 255, 255], 0.9], [0.4, rgb, 0.7], [1, rgb, 0]]) light.addColorStop(at, `rgba(${colour},${a})`); // prettier-ignore
      Object.assign(ctx, { fillStyle: light, globalAlpha: blaze * (f.alpha ?? 1) });
      ctx.fillRect(x - 15, y - 15, 31, 31);
      const [cx, cy] = [Math.round(x), Math.round(y)];
      px.add('heart', cx - 1, cy, 3);
      for (const side of [-1, 1]) px.add('heart', cx, cy + side);
      for (const [dx, dy, long] of [
        [1, 0, 13],
        [0, 1, 9],
        [1, 1, 3],
        [1, -1, 3],
      ])
        // prettier-ignore
        for (let d = 1; d <= long * blaze; d++) for (const side of [-d, d]) px.add(d < (long * blaze) / 2 ? 'heart' : 'ray', cx + dx * side, cy + dy * side);
    }
    px.draw(ctx, { ray: [rgb, 0.9], heart: [[255, 255, 255], 1] }, Math.min(1, blaze) * (f.alpha ?? 1));
  });
}

/** The same, its gems shining in `rgb`, whatever colour they have on the sheet. */
const pbAuraGemsIn = (shown, rgb) => ({ ...shown, frame: { ...shown.frame, gems: shown.frame.gems.map(([x, y]) => [x, y, rgb]) } });

/** The ground splits under its feet; in a move further out, and light of `rgb` shines out of the clefts. `cell`: px of the arena. */
function pbDrawAuraCracks(ctx, f, { power }, rgb, cell) {
  const heat = pbAuraSurge(power.k),
    seams = (power.seams ||= new Map()); // (they stay where they are: worked out once for each cell)
  if (f.z > 4) return;
  if (seams.size > 20000) seams.clear();
  pbDrawAuraGround(ctx, f, power, {
    cell,
    reach: [0.25, 1.15],
    shadeAt(x, y, near) {
      const at = y * 4096 + x;
      if (!seams.has(at)) seams.set(at, pbFloorAt(f.b, x * cell, y * cell) ? pbCrackAt(x, y) : Infinity); // (none on water)
      const seam = seams.get(at);
      if (near < 0.04 || seam > 1.7) return null;
      return seam < 0.35 + 0.55 * near ? (near > 0.4 ? 'heart' : 'crack') : near > 0.15 ? 'lip' : null;
    },
    shades: {
      lip: [rgb.map((part, i) => pbLmLerp([44, 36, 34][i], part, heat)), 0.28],
      crack: [rgb.map((part, i) => pbLmLerp([34, 28, 28][i], part, heat)), 0.8],
      heart: [rgb.map((part, i) => pbLmLerp([24, 20, 22][i], pbLmLerp(part, 255, 0.6), heat)), 0.92],
    },
  });
}

/** Rents in space round it: each opens, the void and its stars in it, and closes again. */
function pbDrawAuraRifts(ctx, f, { power: { k } }) {
  const LASTS = 46,
    STEP = 0.7, // px: the widest that leaves no hole in one that leans
    px = pbWaterPixels();
  pbAtAuraMiddle(ctx, f, (tall) => {
    for (let n = 0; n < pbLmLerp(1, 6, k); n++) {
      const life = f.b.tick / LASTS + n * 0.37,
        [u1, u2, u3] = [1, 2, 3].map((i) => pbLmNoise(Math.floor(life) * 7.7 + n * 71 + i * 13)),
        open = Math.sin(Math.PI * (life % 1)) ** 0.6,
        // one after the other round it, so that they never all open on one side
        round = (n * 0.382 + u1 * 0.2 + Math.floor(life) * 0.23) * Math.PI * 2,
        [x, y] = [Math.cos(round) * tall * (0.74 + 0.14 * u2), Math.sin(round) * tall * 0.5],
        turn = Math.PI / 2 + (u3 - 0.5) * 1.8,
        half = tall * (0.2 + 0.1 * u2) * pbLmLerp(0.8, 1.3, k) * open,
        wide = half * 0.2 * open;
      for (let along = -1.5 * half; along <= 1.5 * half; along += STEP) {
        // torn, not cut: its lips are jagged, and a thin crack runs on from either end
        const w = Math.max(0, wide * (1 - (along / half) ** 2) * (0.7 + 0.6 * pbLmNoise(Math.floor(along / 2) + n * 9))),
          bent = (pbLmNoise(Math.floor(along / 3) * 3.3 + n * 5 + Math.floor(life)) - 0.5) * 2.4;
        for (let across = -w - 1.5; across <= w + 1.5; across += STEP) {
          const [dx, dy] = [
              Math.round(x + Math.cos(turn) * along - Math.sin(turn) * (across + bent)),
              Math.round(y + Math.sin(turn) * along + Math.cos(turn) * (across + bent)),
            ],
            off = Math.abs(across) - w;
          if (w || off < 0.5)
            px.add(off > 0.7 ? 'haze' : off > -0.5 ? 'edge' : pbLmNoise(dx * 12.7 + dy * 31.1) > 0.9 ? 'star' : 'void', dx, dy);
        }
      }
    }
    // the shades lie one over the other in this order, whichever rent was drawn first
    const shades = { haze: [[214, 70, 208], 0.4], void: [[26, 8, 48], 0.95], star: [[214, 190, 255], 1], edge: [[255, 206, 252], 0.95] };
    px.draw(ctx, shades, (f.alpha ?? 1) * pbLmLerp(0.45, 1, k));
  });
}

/** The way into its own world, a whirl of darkness on the ground under it. */
function pbDrawAuraPortal(ctx, f, { power: { k } }) {
  const px = pbWaterPixels(),
    w = (f.bodyH / f.scale) * pbLmLerp(0.36, 0.62, k),
    h = w * 0.36;
  for (let dy = -Math.ceil(h); dy <= h; dy++)
    for (let dx = -Math.ceil(w); dx <= w; dx++) {
      const far = Math.hypot(dx / w, dy / h),
        turn = Math.atan2(dy / h, dx / w),
        shore = 0.93 + 0.07 * Math.sin(turn * 5 + f.b.frame * 0.05);
      if (far > shore) continue;
      const arm = Math.sin(turn * 3 + far * 9 + f.b.frame * 0.09);
      px.add(far > shore - 0.12 ? 'rim' : arm > 0.55 ? 'arm' : arm > 0 ? 'deep' : 'void', dx, dy);
    }
  ctx.save();
  ctx.translate(Math.round(f.x), Math.round(f.y + 1));
  ctx.scale(f.scale, f.scale);
  px.draw(
    ctx,
    { void: [[6, 3, 14], 0.9], deep: [[28, 12, 54], 0.9], arm: [[92, 40, 158], 0.9], rim: [[168, 92, 236], 0.8] },
    (f.alpha ?? 1) * Math.min(1, k * 1.4) * Math.max(0, 1 - f.z / f.bodyH),
  );
  ctx.restore();
}

/** Rays of light out from behind it, turning slowly. */
function pbDrawAuraRays(ctx, f, { power: { k } }, rgb) {
  const RAYS = 14;
  pbAtAuraMiddle(ctx, f, (tall) => {
    const reach = tall * pbLmLerp(0.8, 1.25, k),
      light = ctx.createRadialGradient(0, 0, 0, 0, 0, reach);
    for (const [at, a] of [[0, 1], [0.4, 0.8], [1, 0]]) light.addColorStop(at, `rgba(${rgb},${a})`); // prettier-ignore
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = light;
    for (let n = 0; n < RAYS; n++) {
      const turn = ((n + 0.4 * pbLmNoise(n * 9.1)) / RAYS) * Math.PI * 2 + f.b.frame * 0.004,
        half = 0.05 + 0.07 * pbLmNoise(n * 3.7 + 1);
      ctx.globalAlpha = (f.alpha ?? 1) * k * (0.3 + 0.16 * Math.sin(f.b.frame * 0.05 + n * 2.4));
      ctx.beginPath();
      ctx.moveTo(0, 0);
      for (const side of [-half, half]) ctx.lineTo(Math.cos(turn + side) * reach, Math.sin(turn + side) * reach);
      ctx.fill();
    }
  });
}

/** How wide a Plate is, of its widest, from its foot (0) to its head (1): six-sided, a coffin's shape, as in Arceus's film. */
const pbPlateWidth = (u) => (u < 0.68 ? pbLmLerp(0.42, 1, u / 0.68) : pbLmLerp(1, 0.66, (u - 0.68) / 0.32));

/**
 * Arceus's Plates. Ticks they take to come out and to go back in, and how long after a move they stay out; pixels a Plate is long and wide,
 * the room for its glow, and how many pictures it has of the light that plays in it.
 */
const PB_PLATES = { out: 34, in: 28, stay: 100, long: 21, wide: 9, room: 4, phases: 3 };
/** The mosaic inside every Plate from its head to its foot, as in the film; threads of white run through it. */
const PB_PLATE_MOSAIC = [[60, 160, 240], [70, 200, 90], [255, 214, 60], [246, 60, 170], [124, 60, 226], [70, 190, 255]]; // prettier-ignore

/** The Plates of `plates` side by side, foot down, a row for each phase of their light. The rim and the glow have the colour of its type. */
function pbPlateSheet(plates) {
  const { long, wide, room, phases } = PB_PLATES,
    [w, h] = [wide + 2 * room, long + 2 * room],
    canvas = Object.assign(document.createElement('canvas'), { width: w * plates.length, height: h * phases }),
    ctx = canvas.getContext('2d'),
    img = ctx.createImageData(canvas.width, canvas.height);
  for (let y = 0; y < canvas.height; y++)
    for (let x = 0; x < canvas.width; x++) {
      const n = Math.floor(x / w),
        phase = Math.floor(y / h),
        [across, down] = [(x % w) - room - (wide - 1) / 2, (y % h) - room],
        half = (wide / 2) * pbPlateWidth(Math.min(1, Math.max(0, 1 - down / (long - 1)))),
        past = Math.max(Math.abs(across) - half, -down, down - long + 1) + 0.5, // how far outside its edge
        [light] = plates[n];
      if (past > room + 0.5) continue;
      let colour = light,
        alpha = 0.75 * (1 - (past - 0.5) / (room + 0.5));
      if (past <= 0.5) {
        const isRim = past > -0.5,
          isThread = Math.abs(across - Math.sin(down * 0.6 + n + phase * 2.1) * (half - 1)) < 0.5,
          at =
            ((down + 0.5) / long) * PB_PLATE_MOSAIC.length +
            1.6 * pbLmNoise(Math.floor((down + across) / 3) * 7.1 + Math.floor((down - across) / 3) * 13.7 + n * 31) -
            0.8,
          piece = PB_PLATE_MOSAIC[Math.min(PB_PLATE_MOSAIC.length - 1, Math.max(0, Math.floor(at)))];
        colour =
          isRim || isThread
            ? light.map((part) => pbLmLerp(part, 255, isRim ? 0.4 : 0.8))
            : piece.map((part, i) => pbLmLerp(part, light[i], 0.45));
        alpha = 1;
      }
      img.data.set([...colour, alpha * 255], (y * canvas.width + x) * 4);
    }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

/**
 * Fighter `f` as tall as it is drawn (its types have bodies of all heights), with its middle where the wheel round its belly is on the
 * frame: what circles that keeps to it in every pose.
 */
function pbRoundWheel(f, { a, i: col, sx, sy }, { power, row, frame }) {
  const tall = pbAsDrawn(f).bodyH,
    foot = a.shad?.[row]?.[col]?.centroid || { x: a.w / 2, y: a.h * 0.75 },
    boxes = frame.gems.map(([, , , box]) => box),
    // (from the side only the near half of the wheel is one patch: its middle is a little ahead)
    ahead = 2.5 * Math.sin((row * Math.PI) / 4),
    at = boxes.length && [
      (boxes.reduce((sum, [x]) => sum + x, 0) / boxes.length + ahead - foot.x) * sx,
      (boxes.reduce((sum, [, y]) => sum + y, 0) / boxes.length - foot.y) * sy,
    ];
  if (at && power.isNew) power.wheelAt = at.map((part, i) => pbLmLerp(power.wheelAt?.[i] ?? part, part, 0.35));
  const [x, y] = power.wheelAt || [0, -tall / 2];
  return Object.create(f, { bodyH: { value: tall }, x: { value: f.x + x }, z: { value: f.z - y - tall / 2 } });
}

/**
 * A tick of Arceus's Plates: power.platesOut, how far they have come out of it, 0 to 1 (they do as it is sent out and as it uses a move),
 * and power.platesLook, the way it looks, eased as it turns: how far to the right and how far towards us. Its sheet has it a little
 * turned to us even from the side, or their ring would be a line there.
 */
function pbPlatesStep(f, { power, row }) {
  if (!power.isNew) return;
  const { tick } = f.b,
    [right, near] = [Math.sin((row * Math.PI) / 4), Math.cos((row * Math.PI) / 4)],
    look = Math.abs(near) > 0.1 ? [right, near] : [right * 0.9, 0.44];
  if (power.platesUntil === undefined || (f.action && f.actionIsMove)) power.platesUntil = tick + PB_PLATES.stay;
  const step = tick < power.platesUntil && !f.fainted ? 1 / PB_PLATES.out : -1 / PB_PLATES.in;
  power.platesOut = Math.min(1, Math.max(0, (power.platesOut || 0) + step));
  power.platesLook = look.map((part, i) => pbLmLerp(power.platesLook?.[i] ?? part, part, 0.2));
  pbAuraTurned(power, [0.006, 0.04], false);
}

/** A point of the ring of Plates, that stands square to the way it looks, as we see it from a little above: [x, y, how near it is]. */
function pbPlateSpot([right, near], turn) {
  const close = -Math.cos(turn) * right;
  return [Math.cos(turn) * near, Math.sin(turn) * 0.96 + close * 0.28, close];
}

/**
 * Arceus's Plates as in its film: an upright ring of them round its belly, turning, every foot towards it: the half of it that is behind
 * the body or, `isFront`, the one before it. They come out of a ring of light round its belly that widens, and go back into its belly as
 * that closes. `plates`: the colours of each, [light, middle, dark].
 */
function pbDrawAuraPlates(ctx, f, { power: { k, turned, platesOut: out, platesLook: look } }, plates, isFront) {
  if (!out) return;
  const { long, wide, room, phases } = PB_PLATES,
    [w, h] = [wide + 2 * room, long + 2 * room],
    sheet = (plates.sheet ??= pbPlateSheet(plates)),
    eased = out * out * (3 - 2 * out),
    // (its head is before the top of the ring, and the bottom before its belly, when it looks at us)
    isHere = (turn, close) => close + 0.3 * Math.sin(turn) > 0 === isFront;
  pbAtAuraMiddle(ctx, f, (tall) => {
    const r = tall * pbLmLerp(0.2, pbLmLerp(0.68, 0.74, k), eased),
      size = ((tall * 0.23) / long) * Math.min(1, 0.1 + 1.1 * eased); // (small as they leave it)
    if (out < 1) {
      const px = pbWaterPixels();
      for (let i = 0; i < r * 8; i++) {
        const turn = (i / (r * 8)) * Math.PI * 2,
          [x, y, close] = pbPlateSpot(look, turn);
        if (!isHere(turn, close)) continue;
        for (const [shade, more] of [['glow', -2], ['glow', 2], ['ring', -1], ['ring', 1], ['glare', 0]]) px.add(shade, Math.round(x * (r + more)), Math.round(y * (r + more))); // prettier-ignore
      }
      px.draw(
        ctx,
        { glow: [[255, 214, 84], 0.45], ring: [[255, 232, 130], 0.9], glare: [[255, 255, 240], 1] },
        (f.alpha ?? 1) * Math.min(1, 2 * (1 - eased)),
      );
    }
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = f.alpha ?? 1;
    for (let n = 0; n < plates.length; n++) {
      // they wind out of it and back into it
      const turn = (n / plates.length) * Math.PI * 2 + turned - 2.2 * (1 - eased),
        [x, y, close] = pbPlateSpot(look, turn),
        large = size * (1 + 0.18 * close);
      if (!isHere(turn, close)) continue;
      ctx.save();
      ctx.translate(x * r, y * r);
      ctx.rotate(Math.atan2(y, x) + Math.PI / 2);
      ctx.scale(large, large * Math.max(0.78, Math.hypot(x, y))); // shorter where it points at us or away
      ctx.drawImage(sheet, n * w, (Math.floor(f.b.frame / 7 + n * 1.3) % phases) * h, w, h, -w / 2, -h / 2, w, h);
      ctx.restore();
    }
  });
}

/* ------------------------------------------------------------------------------------------------------------------------------ Dialga */

const PB_DIALGA_LINES = [
  ...['151,231,247', '103,191,231', '199,255,255', '112,198,215'],
  ...['154,239,146', '124,211,114', '209,255,204', '107,232,160', '74,177,112', '188,255,207'],
];
/** The diamond on its chest, on every sheet: normal, shiny, Origin, Primal, Altcolor. */
const PB_DIALGA_GEM = [
  ...['31,71,255', '79,151,247', '58,147,255', '160,239,225', '7,49,254', '45,120,254'],
  ...['255,55,55', '74,120,207', '117,167,248'],
];
const PB_PRIMAL_DIALGA_LINES = ['223,95,23', '183,0,0', '255,183,47', '255,55,55'];
/** Darkness off Primal Dialga's markings, that glow in it. */
const PB_AURA_RUIN = pbAuraShades([[[6, 8, 24], 0.45], [[14, 18, 54], 0.65], [[34, 24, 84], 0.7], [[122, 22, 40], 0.75], [[218, 62, 20], 0.85], [[255, 158, 56], 0.95]]); // prettier-ignore

/** Glitter of one colour. */
const pbAuraGlitter = (rgb) => [[0, [255, 255, 255], 0], [0.12, [255, 255, 255], 1], [0.5, rgb, 0.95], [1, rgb, 0]]; // prettier-ignore

/** Time: its colours, `light` and `glitter`, the `gem`'s on its chest and the clock's. */
const pbTimeColours = (light, faint, gem) => ({
  ...{ light, gem },
  glitter: pbAuraGlitter(light),
  clock: { faint: [faint, 0.45], rim: [light, 0.85], hand: [[244, 252, 255], 1] },
});
const PB_TIME = pbTimeColours([110, 214, 255], [60, 120, 230], [64, 130, 255]),
  PB_SHINY_TIME = pbTimeColours([140, 246, 160], [40, 150, 130], [60, 160, 255]),
  PB_LOST_TIME = pbTimeColours([255, 120, 40], [150, 20, 24], [255, 50, 40]);

/** `darkness`: what streams off its lines, if anything. */
const pbDialgaLook = (from, time, shinyTime = time, darkness) => ({
  from: new Set(from),
  behind(ctx, f, now, shown, glow) {
    const { light, clock } = f.rkShiny ? shinyTime : time;
    pbAuraLight(ctx, f, shown.power, glow, light, 0.35);
    pbDrawAuraClock(ctx, f, shown, clock);
    if (darkness) pbDrawAuraStream(ctx, f, now, shown, darkness, { up: -1, length: [18, 26], hot: [0.5, 0.95], pace: 0.6, sway: 2 });
  },
  gems: { colours: new Set(PB_DIALGA_GEM), least: 4 },
  before(ctx, f, now, shown) {
    const { light, gem } = f.rkShiny ? shinyTime : time;
    pbDrawAuraGleam(ctx, f, now, shown, light);
    pbDrawAuraGems(ctx, f, now, shown, gem);
  },
  // time flows back: what else drifts away from a body gathers to it
  sheds: (f, now, shown) =>
    pbAuraSheds(
      f,
      now,
      shown,
      5,
      ({ x, y }, u) => {
        const LASTS = 34,
          [dx, dy] = [(x - f.x) * 0.9, (y - (f.y - f.z - f.bodyH * 0.5)) * 0.9];
        return {
          ...{ x: x + dx, y: y + dy, vx: -dx / LASTS / pbAuraBig(f), vy: -dy / LASTS / pbAuraBig(f), life: LASTS },
          ...{ size: 0.7 + 0.8 * u, shape: u > 0.5 ? 'star' : 'px', stops: (f.rkShiny ? shinyTime : time).glitter, glow: 1.6 },
        };
      },
      'outline',
    ),
});

/* ------------------------------------------------------------------------------------------------------------------------------ Palkia */

const PB_PALKIA_LINES = [
  ...['183,79,183', '231,127,231', '127,47,119'],
  ...['173,98,131', '234,143,185', '115,58,81', '163,39,116', '229,82,173'],
];
const PB_AURA_PEARL = [
  [0, [255, 236, 255], 0],
  [0.2, [255, 214, 252], 0.9],
  [0.7, [232, 128, 232], 0.7],
  [1, [150, 60, 190], 0],
];
const PB_PALKIA_POWER = {
  from: new Set(PB_PALKIA_LINES),
  behind(ctx, f, now, shown, glow) {
    pbAuraLight(ctx, f, shown.power, glow, [236, 130, 240], 0.32);
    pbDrawAuraRifts(ctx, f, shown);
  },
  gems: { colours: new Set(['231,159,127', '241,171,166', '232,121,111']), least: 3 }, // (the pearls on its shoulders)
  before(ctx, f, now, shown) {
    pbDrawAuraGleam(ctx, f, now, shown, [255, 120, 240]);
    pbDrawAuraGems(ctx, f, now, shown, [255, 110, 150]);
  },
  sheds: (f, now, shown) =>
    pbAuraSheds(
      f,
      now,
      shown,
      9,
      (at, u) => ({
        ...at,
        vx: (u - 0.5) * 0.3,
        vy: -0.3 - 0.2 * u,
        life: 46,
        size: 0.8 + u,
        size1: 1.4 + u,
        shape: 'pxpuff',
        stops: PB_AURA_PEARL,
      }),
      'outline',
    ),
};

/* ---------------------------------------------------------------------------------------------------------------------------- Giratina */

/** The claws of its wings and the bands of its body, normal, shiny, Origin and Altcolor: there its shadows pour out. */
const PB_GIRATINA_CLAWS = [
  ...['159,0,0', '215,63,0', '79,0,0', '207,0,0', '247,79,31', '128,12,12'],
  ...['39,159,215', '119,223,247', '10,100,177', '0,132,148', '0,90,103', '66,173,206'],
];
/** The shadows of its world: black, violet where they are thick, a breath of its own red at the root. */
const PB_AURA_ABYSS = pbAuraShades([[[10, 6, 20], 0.28], [[12, 7, 28], 0.45], [[20, 10, 46], 0.56], [[36, 16, 78], 0.62], [[66, 26, 118], 0.66], [[112, 26, 74], 0.7]]); // prettier-ignore
const PB_AURA_SHADOW_WIND = {
  ...PB_AURA_WIND,
  ...{ many: [2, 6], thick: [4, 7], fast: [0.03, 0.08], ripple: 0.7 },
  bands: [[-0.5, 'rim'], [0.2, 'arm'], [1, 'void']], // prettier-ignore
  shades: { void: [[10, 5, 22], 0.85], arm: [[44, 20, 86], 0.8], rim: [[136, 70, 206], 0.75] },
};
const pbGiratinaShadows = (ctx, f, now, shown, glow) => {
  pbAuraLight(ctx, f, shown.power, glow, [104, 40, 168], 0.4);
  pbDrawAuraStream(ctx, f, now, shown, PB_AURA_ABYSS, { up: -1, length: [24, 32], hot: [0.7, 1.15], pace: 0.45, sway: 4 });
};
const PB_GIRATINA_POWER = {
  from: new Set(PB_GIRATINA_CLAWS),
  behind(ctx, f, now, shown, glow) {
    pbDrawAuraPortal(ctx, f, shown);
    pbGiratinaShadows(ctx, f, now, shown, glow);
  },
  sheds: (f, now, shown) => pbAuraSheds(f, now, shown, 8, (at, u) => pbEmber(PB_AURA_GLOOM, shown.power, at, u)),
};
const PB_GIRATINA_ORIGIN_POWER = {
  from: PB_GIRATINA_POWER.from,
  behind(ctx, f, now, shown, glow) {
    pbDrawAuraWhirl(ctx, f, now, shown, PB_AURA_SHADOW_WIND, false);
    pbGiratinaShadows(ctx, f, now, shown, glow);
  },
  before: (ctx, f, now, shown) => pbDrawAuraWhirl(ctx, f, now, shown, PB_AURA_SHADOW_WIND, true),
  sheds: PB_GIRATINA_POWER.sheds,
};

/* --------------------------------------------------------------------------------------------------------------------------- Regigigas */

/** Its gold shines, all of its outline as it uses its power; the ground splits under it, and boulders rise out of it. */
const PB_GIGAS_BOULDERS = {
  ...PB_AURA_RUBBLE,
  pictures: [
    ['   eeee   ', ' eelllmee ', 'ellmmmmmde', 'elmmmmddde', ' emmmdddde', ' eemddddee', '   eeeee  '],
    ['  eee  ', ' ellme ', 'elmmmde', 'emmmdde', ' eddde ', '  eee  '],
    ['    eeee  ', '  eellmme ', ' ellmmmmde', 'elmmmmddde', 'emmmmdddde', 'emmdddddde', ' eeddddde ', '   eeeee  '],
  ],
  many: [-5, 8],
  wide: [0.8, 1.1],
  high: [-0.45, 0.5],
};
const pbGigasLook = (rgb, pale) => {
  const shine = pbAuraShades([[rgb, 0.2], [rgb, 0.35], [rgb, 0.5], [pale, 0.6], [pale, 0.75], [[255, 255, 255], 0.85]]), // prettier-ignore
    motes = pbAuraGlitter(rgb);
  return {
    // its gold: normal, shiny
    gleams: new Set(['215,167,0', '231,215,0', '255,247,151', '159,119,0', '84,95,128', '127,142,187', '189,203,249', '57,64,86']),
    gems: { colours: new Set(['31,159,231', '207,0,0', '182,80,66', '63,146,141']), least: 3 },
    behind(ctx, f, now, shown, glow) {
      pbDrawAuraCracks(ctx, f, shown, rgb, 3);
      pbAuraLight(ctx, f, shown.power, glow, rgb, 0.5);
      pbDrawAuraStream(ctx, f, now, shown, shine, {
        up: -1,
        length: [5, 12],
        hot: [0.4, 0.95],
        pace: 0.6,
        sway: 1,
        rough: 0.6,
        seen: [-1.2, 1],
      });
      pbDrawAuraPieces(ctx, f, shown, PB_GIGAS_BOULDERS, false);
    },
    before(ctx, f, now, shown, glow) {
      pbDrawAuraGleam(
        ctx,
        f,
        now,
        shown,
        pale.map((part) => part * 0.42),
      );
      pbDrawAuraLights(ctx, f, now, shown, glow);
      pbDrawAuraPieces(ctx, f, shown, PB_GIGAS_BOULDERS, true);
    },
    sheds: (f, now, shown) =>
      pbAuraSheds(f, now, shown, 9, (at, u) => ({ ...pbCrystal(shown.power, at, u), vy: -0.25 - 0.3 * u, stops: motes }), 'outline'),
  };
};

/* ------------------------------------------------------------------------------------------------------------------------------ Arceus */

/** Its wheel, hooves and brow on each type's sheets, normal and shiny: [light, middle, dark]. The Plates have the same colours. */
const PB_ARCEUS_TYPES = {
  bug: ['190,250,87', '139,183,66', '81,113,33'],
  dark: ['125,156,181', '85,103,117', '68,82,84'],
  dragon: ['170,74,193', '124,55,138', '96,22,112'],
  electric: ['255,247,0', '237,195,0', '173,147,23'],
  fighting: ['254,125,116', '234,82,41', '149,56,29'],
  fire: ['255,179,133', '252,124,78', '209,61,71'],
  flying: ['208,220,255', '155,174,231', '100,124,170'],
  ghost: ['204,149,244', '166,95,217', '113,78,163'],
  grass: ['136,223,112', '87,159,55', '56,125,26'],
  ground: ['255,206,73', '248,171,27', '225,122,0'],
  ice: ['187,243,254', '131,207,222', '80,153,184'],
  poison: ['234,154,185', '230,80,177', '170,41,122'],
  psychic: ['241,147,169', '233,84,119', '174,60,89'],
  rock: ['221,209,96', '158,132,62', '156,100,68'],
  steel: ['191,202,209', '146,153,175', '89,99,130'],
  water: ['66,226,255', '0,179,241', '0,122,183'],
  fairy: ['255,216,233', '255,171,206', '232,126,171'],
};
const pbAuraRgb = (colour) => colour.split(',').map(Number);
/** One Plate for each type but Normal, that has none. */
const PB_ARCEUS_PLATES = Object.values(PB_ARCEUS_TYPES).map((colours) => colours.map(pbAuraRgb));
/** `lit`: whether the wheel lights up. */
const pbArceusLook = (colours, plates = PB_ARCEUS_PLATES, lit = true) => {
  const [light, middle] = colours.map(pbAuraRgb),
    glitter = pbAuraGlitter(light);
  return {
    from: new Set(colours),
    gems: { colours: new Set(colours), least: 25 }, // the wheel
    behind(ctx, fighter, now, shown, glow) {
      const f = pbRoundWheel(fighter, now, shown);
      pbAuraLight(ctx, fighter, shown.power, glow, light, 0.4);
      pbDrawAuraRays(ctx, f, shown, light);
      pbPlatesStep(f, shown);
      pbDrawAuraPlates(ctx, f, shown, plates, false);
    },
    before(ctx, f, now, shown) {
      if (lit) pbDrawAuraGleam(ctx, f, now, shown, middle);
      pbDrawAuraPlates(ctx, pbRoundWheel(f, now, shown), shown, plates, true);
    },
    sheds: (f, now, shown) =>
      pbAuraSheds(
        f,
        now,
        shown,
        6,
        (at, u) => ({ ...pbCrystal(shown.power, at, u), size: 0.8 + 0.9 * u, vy: -0.25 - 0.2 * u, stops: glitter }),
        'outline',
      ),
  };
};
/** The oldest Arceus, of the first games' four shades: so are its Plates. */
const PB_ARCEUS_OLD = ['191,193,148', '171,173,124', '115,117,80'];

Object.assign(PB_AURA_LOOKS, {
  '0483': pbDialgaLook(PB_DIALGA_LINES, PB_TIME, PB_SHINY_TIME),
  '0483-0001': pbDialgaLook(PB_DIALGA_LINES, PB_TIME, PB_SHINY_TIME),
  '0483-0002': pbDialgaLook(PB_PRIMAL_DIALGA_LINES, PB_LOST_TIME, PB_LOST_TIME, PB_AURA_RUIN),
  '0483-0003': pbDialgaLook(PB_DIALGA_LINES, PB_TIME),
  '0483-0006': pbDialgaLook(PB_DIALGA_LINES, PB_TIME),
  '0484': PB_PALKIA_POWER,
  '0484-0001': PB_PALKIA_POWER,
  '0486': pbByShine(pbGigasLook([255, 206, 70], [255, 240, 170]), pbGigasLook([140, 170, 240], [214, 228, 255])),
  '0487': PB_GIRATINA_POWER,
  '0487-0002': PB_GIRATINA_POWER,
  '0487o': PB_GIRATINA_ORIGIN_POWER, // (the engine's own, which Giratina turns into)
  '0487-0001': PB_GIRATINA_ORIGIN_POWER,
  '0487-0003': PB_GIRATINA_ORIGIN_POWER,
  '0493': pbArceusLook(['255,247,0', '223,183,0', '191,119,39']),
  '0493-0018': pbArceusLook(['103,203,178', '66,132,123', '33,102,93']),
  '0493-0019': pbArceusLook(PB_ARCEUS_OLD, Array(8).fill(PB_ARCEUS_OLD.map(pbAuraRgb)), false),
  // the types' own numbers are in the order of the table: 0493-0001 Bug to 0493-0017 Fairy
  ...Object.fromEntries(
    Object.values(PB_ARCEUS_TYPES).map((colours, i) => [`0493-${String(i + 1).padStart(4, '0')}`, pbArceusLook(colours)]),
  ),
});
