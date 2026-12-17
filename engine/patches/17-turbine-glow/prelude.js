// Engine patch 17-turbine-glow: as in the anime and the games, the turbines of Reshiram, Zekrom and the fused Kyurem light up in
// battle (their Overdrive mode), in the colours and the places their sprites' own artists light them.
// When: the fused Kyurem all battle long, dimly; Reshiram and Zekrom only while they use a move. Brighter while they use one;
// brightest, pulsing, with their signature moves (the tail lights first, then the move fires) or while the other dragon uses its
// own (Fusion Flare and Blue Flare set Zekrom's generator going, Fusion Bolt and Bolt Strike Reshiram's turbine).
// Where, as their sprites' own artists and other sprite artists agree: Reshiram's turbine and the marks on its body burn red
// (its Black and White sprite), the end of its tail glows orange, the two tips of its crest are orange. Zekrom's SpriteCollab
// sprite lights its tail itself in some frames: the cone at its tip, then past a dark ring the next ring, a line on its
// generator, and the tip of its horn; its other frames are lit to the same pattern, learnt from its lit standing frames, in the
// anime's light blue. Black Kyurem's black sections light blue (its tail's tip and band, its arm), as its artist lights them.
// White Kyurem's ribbed turbine burns red, gold while it fights, and the ends of its wings, hair and tail fan red as flame.
// Round the turbine a halo, and electricity crackling off it or embers rising. pbDrawTurbineGlow is called right after a
// fighter's sprite is drawn (edits.js).

/** Reshiram's sprite colours that light up (its sprite in Black and White): the rings of its turbine and the marks on its wings
 *  and body burn red, the inside of its turbine and its rim orange. [[its colours], [cool, hot]] */
const PB_RS_GLOW_COLOURS = [
  [[[213, 228, 247]], [[220, 50, 40], [255, 140, 40]]], // rings and marks
  [[[232, 192, 168]], [[255, 140, 40], [255, 240, 170]]], // inside the turbine
  [[[248, 128, 40]], [[255, 110, 30], [255, 210, 90]]], // its rim
  [[[192, 56, 72]], [[220, 40, 30], [255, 120, 40]]],
];

/** The two tips of Reshiram's crest, orange: `tones`, dark to light and one lighter still for the hot pulse, a pixel's tone by
 *  how light it is (`steps`, as shares of white). `rows`, on the rows facing down, down-right, right, up-right and up (the rows
 *  facing left mirror them), the [direction (degrees, screen y down), how many tips] of the tips from its head: facing the
 *  viewer or away its two strands stand apart, side on their hooked ends lie together behind its head. A tip is its farthest
 *  pixel that way (within 40 degrees) within `reach` of its head and not below it, a second one at least `apart` from the
 *  first and farther than the pixels round it; each lit `radius` round (in body sizes). */
const PB_RS_CREST = {
  tones: [[168, 48, 40], [216, 80, 40], [248, 128, 40], [255, 184, 72], [255, 230, 150]],
  steps: [0.45, 0.65, 0.85],
  rows: [[[-112, 1], [-68, 1]], [[178, 2]], [[174, 2]], [[170, 2]], [[-143, 1], [-37, 1]]],
  reach: 0.8,
  apart: 0.12,
  radius: 0.1,
};

/** The end of Reshiram's tail, past its turbine, glowing as its sprite artists light it: `rows`, where its turbine is (as
 *  Zekrom's, PB_TB_ZEKROM), measured on its rings and the curl of its tail; within `length` (in body sizes) of its tip, orange next to its outline
 *  (`rim`), light inside (`glow`) and lighter still near the tip (`core`), each [cool, hot]; facing away, `opening`; `halo`, the light round it, and
 *  `motes`, the specks streaming off it (pbTbMotes). */
const PB_RS_TAIL = {
  rows: [[-0.24, -0.08, 0.2], [-0.19, 0.08, 0.2], [-0.08, 0.14, 0.2], [0, 0.08, 0.18]], // facing down-right, its tail curls up behind it
  length: 0.22,
  rim: [[248, 128, 40], [255, 190, 90]],
  glow: [[255, 170, 110], [255, 224, 160]],
  core: [[255, 214, 160], [255, 244, 210]],
  halo: [255, 140, 50],
  motes: [[255, 245, 200], [255, 150, 50]],
  // facing away: the mouth of its turbine, `across` either side of the tip and `reach` up from it; its dark rim orange, then
  // red, its light inside as Reshiram's lit inside (PB_RS_GLOW_COLOURS), a pixel's shade by how light it is (`steps`)
  opening: {
    across: 0.17,
    reach: 0.45,
    steps: [0.35, 0.55],
    shades: [[[255, 110, 30], [255, 210, 90]], [[220, 40, 30], [255, 120, 40]], [[255, 140, 40], [255, 240, 170]]],
  },
};

/** Shiny Reshiram (its sheets told apart by their colours, `palette`'s): its rings gold, and where the normal one burns red and
 *  orange it burns purple and pink, as its Black and White sprite (the flame's 255,99,49, 255,165,49 and 222,41,8 are 206,74,206,
 *  222,115,189 and 181,24,222) and Poképédia ("sa queue brûle en pourpre") have it. In place of PB_RS_GLOW_COLOURS, PB_RS_CREST's
 *  and PB_RS_TAIL's colours. */
const PB_RS_SHINY = {
  palette: [
    [[[212, 193, 81]], [[181, 24, 222], [222, 115, 189]]], // rings and marks
    [[[182, 149, 42]], [[150, 20, 190], [206, 74, 206]]], // shaded
    [[[156, 103, 57]], [[120, 16, 160], [181, 24, 222]]],
    [[[233, 162, 211]], [[222, 115, 189], [255, 225, 245]]], // inside the turbine
    [[[206, 74, 206]], [[206, 74, 206], [239, 165, 206]]], // its rim
    [[[181, 25, 222]], [[181, 24, 222], [222, 115, 189]]],
  ],
  crest: { ...PB_RS_CREST, tones: [[120, 16, 160], [181, 24, 222], [206, 74, 206], [222, 115, 189], [245, 200, 235]] },
  tail: {
    ...PB_RS_TAIL,
    rim: [[206, 74, 206], [239, 165, 206]],
    glow: [[222, 115, 189], [245, 200, 230]],
    core: [[239, 165, 206], [255, 235, 250]],
    halo: [210, 90, 220],
    motes: [[255, 235, 250], [220, 110, 210]],
    opening: {
      ...PB_RS_TAIL.opening,
      shades: [[[206, 74, 206], [239, 165, 206]], [[181, 24, 222], [222, 115, 189]], [[222, 115, 189], [255, 225, 245]]],
    },
  },
};

/**
 * The turbines and when and how they light. `always`, how bright in battle when not using a move (0 dark); `signature`, the moves
 * that light it brightest, and `partners`, the other dragon's moves that do. Where: Reshiram's colours are its own (`palette`;
 * its crest's tips, `crest`; the end of its tail, `tail`; the shiny's, `shiny`). Zekrom's and Kyurem's turbines share their body's greys and whites,
 * so theirs is found frame by frame from the middle of the body: `rows`, its [across, down, radius] on the rows facing down-right, right, up-right and up
 * (the rows facing left mirror them; facing the viewer the body hides it), in units of the body's size (the square root of its
 * pixel count), so that every sprite set of a species shares them; measured on each species' standing sprite. Lit there:
 * `learn`, the pixels its artist lights in its standing frames, by where they are from the tip of the tail; `sections`, its
 * patches of `from` colours at least that many pixels big, but high above the body's middle (its wing and horns: as its
 * artist lights Black Kyurem); `body`, the whole turbine. Hot, the light a tone brighter; with `rim`, a tone darker where it meets
 * the unlit colours. With `accents`, its artist's own light pulses too. `sets`, for the normal sprite and the shiny one (a
 * sheet takes the set whose colours it has): `tones`, the lit colours from dark to light and one lighter still, for the hot
 * pulse; `drawn`, its artist's lit colours and the tone each turns to, if not `tones`; `from`, the sprite's colours that light and
 * the tone each turns to; `halo`, the light round the turbine; `bolt`, its electricity's [glow, core] colours, or `ember`, its
 * embers' colours as they rise and die; `motes`, the specks of light streaming off its tail (pbTbMotes).
 */
const PB_TB_ZEKROM = {
    signature: ['Fusion Bolt', 'Bolt Strike'],
    partners: ['Fusion Flare', 'Blue Flare'],
    learn: true,
    accents: true,
    sets: [
      {
        // the anime's light blue, its artist's teal shifted to it
        tones: [[24, 80, 112], [28, 104, 148], [32, 136, 184], [48, 168, 220], [80, 200, 248], [190, 236, 255]],
        drawn: [[[32, 88, 96], 0], [[32, 112, 120], 1], [[32, 144, 144], 2], [[48, 176, 184], 3], [[64, 200, 224], 4]],
        from: [[[0, 0, 0], 0], [[24, 24, 24], 0], [[40, 40, 40], 1], [[56, 56, 56], 2], [[72, 72, 72], 3], [[104, 104, 104], 4]],
        halo: [70, 185, 250],
        bolt: [[60, 190, 240], [220, 250, 255]],
        motes: [[230, 250, 255], [90, 200, 255]],
      },
      {
        // its Black and White sprite's shiny green, the lightest its highlight
        tones: [[0, 58, 33], [16, 99, 58], [8, 156, 49], [33, 206, 90], [123, 230, 132], [214, 255, 173]],
        from: [[[0, 0, 0], 0], [[18, 28, 26], 0], [[40, 52, 33], 1], [[49, 68, 65], 2], [[58, 90, 99], 3], [[58, 115, 132], 4]],
        halo: [60, 220, 110],
        bolt: [[60, 220, 120], [220, 255, 230]],
        motes: [[230, 255, 235], [90, 230, 140]],
      },
    ],
    rows: [[-0.32, 0.13, 0.3], [-0.49, 0.17, 0.39], [-0.3, 0.26, 0.35], [-0.02, 0.4, 0.36]], // its generator
  },
  PB_TB_BLACK_KYUREM = {
    always: 0.45,
    signature: ['Freeze Shock', 'Fusion Bolt'],
    partners: ['Fusion Flare', 'Blue Flare'],
    sections: 5,
    rim: true,
    accents: true,
    sets: [
      {
        tones: [[0, 54, 192], [0, 163, 255], [150, 225, 255]],
        from: [[[34, 39, 49], 1]], // its black sections: its tail's tip and band, its arm
        drawn: [[[0, 54, 192], 1], [[0, 163, 255], 1]],
        halo: [40, 150, 255],
        bolt: [[40, 140, 255], [210, 240, 255]],
      },
      {
        // pure green, as its Black 2 and White 2 sprite (41,107,41 and 66,255,66), its 3D model and Poképédia have it, not its
        // artist's sea green
        tones: [[41, 107, 41], [66, 255, 66], [190, 255, 190]],
        from: [[[35, 34, 49], 1]],
        drawn: [[[0, 123, 55], 1], [[9, 226, 107], 1]],
        halo: [60, 230, 60],
        bolt: [[60, 220, 60], [215, 255, 215]],
      },
    ],
    rows: [[-0.62, 0.17, 0.22], [-0.39, 0.22, 0.24], [-0.31, 0.39, 0.23], [-0.04, 0.46, 0.24]], // its generator
  },
  PB_TB_WHITE_KYUREM = {
    always: 0.45,
    signature: ['Ice Burn', 'Fusion Flare'],
    partners: ['Fusion Bolt', 'Bolt Strike'],
    body: true,
    ends: { from: [[232, 232, 248], [192, 192, 208]], least: 30, reach: 0.45, length: 0.45 }, // its wings, hair and tail fan
    sets: [
      {
        tones: [[152, 24, 56], [224, 96, 80], [232, 184, 56], [255, 236, 150]],
        // its ribbed turbine's colours (not its green tail's nor its white fan's), normal then shiny: red, gold hot
        from: [
          [[48, 48, 40], 0], [[96, 96, 96], 0], [[144, 136, 120], 1], [[184, 176, 152], 1],
          [[46, 40, 48], 0], [[49, 66, 58], 0], [[99, 115, 99], 1], [[121, 135, 118], 1],
        ],
        halo: [255, 120, 40],
        ember: [[0, [255, 240, 150]], [0.4, [255, 150, 40]], [1, [200, 40, 20]]],
      },
    ],
    rows: [[-0.45, 0.18, 0.17], [-0.23, 0.29, 0.23], [-0.22, 0.28, 0.16], [0.05, 0.2, 0.14]], // its ribbed turbine
  },
  PB_TB_RESHIRAM = {
    signature: ['Fusion Flare', 'Blue Flare'],
    partners: ['Fusion Bolt', 'Bolt Strike'],
    palette: PB_RS_GLOW_COLOURS,
    crest: PB_RS_CREST,
    tail: PB_RS_TAIL,
    shiny: PB_RS_SHINY,
  };
/** Turbines by sprite set (dex). */
const PB_TURBINES = {
  '0643': PB_TB_RESHIRAM,
  '0643-0001': PB_TB_RESHIRAM,
  '0644': PB_TB_ZEKROM,
  '0646-0001': PB_TB_BLACK_KYUREM,
  '0646-0007': PB_TB_BLACK_KYUREM,
  '0646-0002': PB_TB_WHITE_KYUREM,
  '0646-0006': PB_TB_WHITE_KYUREM,
};

/** A turbine's [across, down, radius] on row `row` of a sheet (rows face down, down-right, right, ... round to down-left), or
 *  none. */
const pbTbSpot = (rows, row) => {
  if (row < 1 || row > 7) return null;
  if (row <= 4) return rows[row - 1];
  const [across, down, radius] = rows[7 - row];
  return [-across, down, radius];
};

/** The colour at `t` (0..1) along a ramp of [at, rgb] stops. */
function pbTbRamp(stops, t) {
  let i = 1;
  while (i < stops.length - 1 && t > stops[i][0]) i++;
  const [a, from] = stops[i - 1],
    [b, to] = stops[i],
    u = Math.max(0, Math.min(1, (t - a) / (b - a)));
  return from.map((v, c) => Math.round(v + (to[c] - v) * u));
}


/** A frame (cell) of a sheet's pixels `px` (the sheet `width` wide): `at` (x, y), a pixel's index in `px`; `solid` (x, y);
 *  the middle of its pixels (mx, my) and its size (the square root of their count). None if the frame is clear. */
function pbTbBody(px, width, x0, y0, w, h) {
  const at = (x, y) => ((y0 + y) * width + x0 + x) * 4,
    solid = (x, y) => x >= 0 && y >= 0 && x < w && y < h && px[at(x, y) + 3] >= 200;
  let count = 0,
    mx = 0,
    my = 0;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (solid(x, y)) {
        count++;
        mx += x;
        my += y;
      }
  return count ? { at, solid, mx: mx / count, my: my / count, size: Math.sqrt(count) } : null;
}

/** A frame (cell) of a sheet's pixels `px` (the sheet `width` wide) and the end of its tail: where its turbine is, from the
 *  middle of the body on row `row` (by `rows`); its tip, the pixel farthest from the middle of the body near the turbine and past
 *  it, and the way out to it (ux, uy); `near` (x, y), whether a pixel is round the end of the tail; `place` (x, y), where a pixel
 *  is from the tip, [back along the tail, across it], in whole pixels. None if the row hides the tail. */
function pbTbTail(px, width, x0, y0, w, h, row, rows) {
  const spot = pbTbSpot(rows, row),
    body = spot && pbTbBody(px, width, x0, y0, w, h);
  if (!body) return null;
  const { at, solid, mx, my, size } = body,
    cx = mx + spot[0] * size,
    cy = my + spot[1] * size,
    r = spot[2] * size,
    [bx, by] = [cx - mx, cy - my], // from the body to the turbine
    beyond = (x, y) => (x - cx) * bx + (y - cy) * by, // how far past the turbine, away from the body (times |b|)
    near = (x, y) => solid(x, y) && Math.hypot(x - cx, y - cy) < r * 2.6 && beyond(x, y) > -r * Math.hypot(bx, by);
  let tip = [cx, cy],
    far = -1;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (near(x, y) && beyond(x, y) >= 0 && Math.hypot(x - mx, y - my) > far) {
        far = Math.hypot(x - mx, y - my);
        tip = [x, y];
      }
  const out = Math.hypot(tip[0] - cx, tip[1] - cy) || 1,
    [ux, uy] = [(tip[0] - cx) / out, (tip[1] - cy) / out];
  return {
    at,
    cx,
    cy,
    r,
    size,
    tip,
    mx,
    my,
    ux,
    uy,
    near,
    place: (x, y) => [
      Math.round((tip[0] - x) * ux + (tip[1] - y) * uy),
      Math.round((x - tip[0]) * uy - (y - tip[1]) * ux),
    ],
  };
}

const pbTbLearnt = new WeakMap();

/** Where a turbine's artist lights the end of its tail in its standing frames (`idle`, the sprite set's Idle), row by row, in
 *  the row's most lit frame: the places (pbTbTail) of its pixels in `set`'s lit colours (`lit`) and of all its pixels round
 *  the end of the tail (`shape`, to fit other frames to it); none for a row with no lit frame. */
function pbTbTemplates(idle, turbine, set) {
  let made = pbTbLearnt.get(idle.sheet);
  if (made) return made;
  const { width, height } = idle.sheet,
    g = Object.assign(document.createElement('canvas'), { width, height }).getContext('2d');
  g.drawImage(idle.sheet, 0, 0);
  const px = g.getImageData(0, 0, width, height).data,
    lit = new Set(set.drawn ? set.drawn.map(([rgb]) => rgb.join()) : set.tones.map((rgb) => rgb.join()));
  made = [];
  for (let row = 1; row < 8 && row * idle.h < height; row++) {
    let most = { lit: new Set() };
    for (let col = 0; col * idle.w < width; col++) {
      const tail = pbTbTail(px, width, col * idle.w, row * idle.h, idle.w, idle.h, row, turbine.rows),
        frame = { lit: new Set(), shape: new Set() };
      if (!tail) continue;
      for (let y = 0; y < idle.h; y++)
        for (let x = 0; x < idle.w; x++) {
          if (!tail.near(x, y)) continue;
          const i = tail.at(x, y),
            place = tail.place(x, y).join();
          frame.shape.add(place);
          if (lit.has(`${px[i]},${px[i + 1]},${px[i + 2]}`)) frame.lit.add(place);
        }
      if (frame.lit.size > most.lit.size) most = frame;
    }
    made[row] = most.lit.size >= 8 ? most : null;
  }
  pbTbLearnt.set(idle.sheet, made);
  return made;
}

/** Whether `template` (places from the tip) has [along, across], or most of the places round it (filling its holes). */
function pbTbMatches(template, [along, across]) {
  if (template.has(`${along},${across}`)) return true;
  let round = 0;
  for (let da = -1; da <= 1; da++)
    for (let dc = -1; dc <= 1; dc++) if ((da || dc) && template.has(`${along + da},${across + dc}`)) round++;
  return round >= 5;
}

/** The patches of `lit` (by pixel, y * w + x): its pixels side by side, a list each. */
function pbTbPatches(lit, w) {
  const seen = new Set(),
    patches = [];
  for (const start of lit.keys()) {
    if (seen.has(start)) continue;
    const patch = [start];
    seen.add(start);
    for (let k = 0; k < patch.length; k++) {
      const p = patch[k],
        x = p % w;
      for (const q of [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, p - w, p + w])
        if (lit.has(q) && !seen.has(q)) {
          seen.add(q);
          patch.push(q);
        }
    }
    patches.push(patch);
  }
  return patches;
}

/** Lights one frame (cell) of a sheet's pixels `px` (the sheet `width` wide) into `outs`, cool and hot, in the colours of `set`
 *  (one of `turbine`'s sets; `learnt`, its artist's light, pbTbTemplates), unless its artist lit it already in this frame; with
 *  `accents`, its artist's own light too (in `set.tones`, from `set.drawn` if the artist's colours differ). Hot is a tone
 *  brighter, but at the rim. Gives the middle of its light round the turbine, the turbine's radius and the way out along the
 *  tail, [x, y, radius, ux, uy], or none. */
function pbTbLightCell(px, outs, width, x0, y0, w, h, row, turbine, set, learnt, recolour) {
  const at = (x, y) => ((y0 + y) * width + x0 + x) * 4,
    colour = (i) => `${px[i]},${px[i + 1]},${px[i + 2]}`,
    tones = new Map(set.from.map(([rgb, tone]) => [rgb.join(), tone])),
    drawn = new Map(set.drawn ? set.drawn.map(([rgb, tone]) => [rgb.join(), tone]) : set.tones.map((rgb, tone) => [rgb.join(), tone])),
    last = set.tones.length - 1,
    tail = pbTbTail(px, width, x0, y0, w, h, row, turbine.rows),
    own = new Map(), // its artist's light, by pixel (y * w + x): [i, tone]
    lit = new Map(); // ours
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = at(x, y),
        tone = px[i + 3] >= 200 ? drawn.get(colour(i)) : undefined;
      if (tone !== undefined) own.set(y * w + x, [i, tone]);
    }
  const already = turbine.sections ? own.size : [...own.keys()].filter((p) => tail?.near(p % w, (p - (p % w)) / w)).length;
  if (already < 4 && turbine.sections) {
    // As its artist lights Black Kyurem: every patch of the colour big enough, but for its wing and horns high above its middle.
    const { my, size } = pbTbBody(px, width, x0, y0, w, h) || {};
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const i = at(x, y),
          tone = px[i + 3] >= 200 ? tones.get(colour(i)) : undefined;
        if (tone !== undefined) lit.set(y * w + x, [i, tone]);
      }
    for (const patch of pbTbPatches(lit, w))
      if (patch.length < turbine.sections || patch.reduce((sum, p) => sum + (p - (p % w)) / w, 0) / patch.length < my - 0.4 * size)
        for (const p of patch) lit.delete(p);
  } else if (already < 4 && tail) {
    const { cx, cy, r, near, place } = tail,
      template = turbine.learn && learnt?.[row];
    let fit = (place) => place;
    if (template) {
      // The tip is found a pixel or so off from frame to frame: shift the frame onto the template where its shape fits best.
      const places = [];
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (near(x, y)) places.push(place(x, y));
      let best = -1;
      for (let da = -3; da <= 3; da++)
        for (let dc = -2; dc <= 2; dc++) {
          const fits = places.filter(([along, across]) => template.shape.has(`${along + da},${across + dc}`)).length;
          if (fits > best) {
            best = fits;
            fit = ([along, across]) => [along + da, across + dc];
          }
        }
    }
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const i = at(x, y),
          tone = near(x, y) ? tones.get(colour(i)) : undefined;
        if (tone === undefined) continue;
        if (turbine.body ? Math.hypot(x - cx, y - cy) < r : template && pbTbMatches(template.lit, fit(place(x, y))))
          lit.set(y * w + x, [i, tone]);
      }
  }
  // The rim: where the light meets the sprite's unlit colours (not its outline, nor the clear round it).
  const unlit = (x, y) => {
    const i = at(x, y),
      p = y * w + x;
    return x >= 0 && y >= 0 && x < w && y < h && px[i + 3] >= 200 && colour(i) !== '0,0,0' && !lit.has(p) && !own.has(p);
  };
  const paint = (p, [i, tone], mine) => {
    const x = p % w,
      y = (p - x) / w,
      edge = turbine.rim && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => unlit(x + dx, y + dy));
    const shade = Math.max(0, tone - (edge ? 1 : 0));
    if (!mine || set.drawn) outs[0].set([...set.tones[shade], 255], i);
    if (mine && set.drawn) recolour.set([...set.tones[shade], 255], i);
    outs[1].set([...set.tones[Math.min(shade + 1, last)], 255], i);
  };
  if (turbine.accents) for (const [p, light] of own) paint(p, light, true);
  for (const [p, light] of lit) paint(p, light, false);
  if (!tail) return null;
  let sx = 0,
    sy = 0,
    n = 0;
  for (const p of [...own.keys(), ...lit.keys()]) {
    const x = p % w,
      y = (p - x) / w;
    if (tail.near(x, y)) {
      sx += x;
      sy += y;
      n++;
    }
  }
  return [n ? sx / n : tail.cx, n ? sy / n : tail.cy, tail.r, tail.ux, tail.uy];
}

/** Lights the tips of Reshiram's crest in one frame (cell) into `outs`, cool and hot: from its head `head` (the frame's
 *  offsets), its farthest pixel each way of `crest.rows`, and round it, orange by how light. */
function pbRsLightCrest(px, outs, width, x0, y0, w, h, row, head, crest) {
  const at = (x, y) => ((y0 + y) * width + x0 + x) * 4,
    solid = (x, y) => px[at(x, y) + 3] >= 200,
    ways = row <= 4 ? crest.rows[row] : crest.rows[8 - row].map(([way, tips]) => [180 - way, tips]),
    last = crest.tones.length - 1;
  let count = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (solid(x, y)) count++;
  const size = Math.sqrt(count),
    reach = (x, y) => Math.hypot(x - head.x, y - head.y),
    tips = [];
  for (const [way, many] of ways) {
    const that = []; // its pixels that way, farthest first
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const off = Math.abs(((((Math.atan2(y - head.y, x - head.x) * 180) / Math.PI - way + 540) % 360) - 180));
        if (solid(x, y) && reach(x, y) <= crest.reach * size && y <= head.y + 0.15 * size && off <= 40) that.push([x, y]);
      }
    that.sort((p, q) => reach(...q) - reach(...p));
    const outmost = ([x, y]) => {
      for (let dy = -2; dy <= 2; dy++)
        for (let dx = -2; dx <= 2; dx++)
          if (x + dx >= 0 && y + dy >= 0 && x + dx < w && y + dy < h && solid(x + dx, y + dy) && reach(x + dx, y + dy) > reach(x, y))
            return false;
      return true;
    };
    if (that[0]) tips.push(that[0]);
    const second = many > 1 && that.find((p) => Math.hypot(p[0] - that[0][0], p[1] - that[0][1]) >= crest.apart * size && outmost(p));
    if (second) tips.push(second);
  }
  for (const tip of tips)
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const i = at(x, y),
          lum = (0.3 * px[i] + 0.59 * px[i + 1] + 0.11 * px[i + 2]) / 255;
        if (!solid(x, y) || lum < 0.15 || Math.hypot(x - tip[0], y - tip[1]) > crest.radius * size) continue; // not its outline
        const tone = crest.steps.filter((step) => lum >= step).length;
        outs.forEach((out, hot) => out.set([...crest.tones[Math.min(tone + hot, last)], 255], i));
      }
}

/** Sets alight the ends of a frame's (cell's) white parts into `outs`, cool and hot, in `set`'s tones, as White Kyurem's artist
 *  burns its wings, hair and tail fan: of each patch of `ends.from` colours at least `ends.least` pixels big that reaches
 *  `ends.reach` from the body's middle, the last `ends.length` (both in body sizes) to its farthest pixel, red at the tip and
 *  the outline round it, then red, then a band of gold where they meet the white, in tongues; unless its artist lit the frame
 *  already. */
function pbTbLightEnds(px, outs, width, x0, y0, w, h, ends, set) {
  const body = pbTbBody(px, width, x0, y0, w, h);
  if (!body) return;
  const { at, solid, mx, my, size } = body,
    colour = (i) => `${px[i]},${px[i + 1]},${px[i + 2]}`,
    white = new Set(ends.from.map((rgb) => rgb.join())),
    fire = set.tones[0].join(),
    last = set.tones.length - 1,
    parts = new Map(); // white pixels (y * w + x): i
  let already = 0;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = at(x, y);
      if (!solid(x, y)) continue;
      if (colour(i) === fire) already++;
      if (white.has(colour(i))) parts.set(y * w + x, i);
    }
  if (already >= 4) return;
  const paint = (i, tone) => outs.forEach((out, hot) => out.set([...set.tones[Math.min(tone + hot, last)], 255], i)),
    from = (p) => Math.hypot((p % w) - mx, (p - (p % w)) / w - my);
  for (const patch of pbTbPatches(parts, w)) {
    const tip = patch.reduce((best, p) => (from(p) > from(best) ? p : best));
    if (patch.length < ends.least || from(tip) < ends.reach * size) continue;
    const tx = tip % w,
      ty = (tip - tx) / w,
      [ux, uy] = [(tx - mx) / from(tip), (ty - my) / from(tip)];
    // an end only where it meets the clear past its outline, not the rest of the body (as its hair on its neck)
    if (![1, 2, 3].some((step) => !solid(Math.round(tx + ux * step), Math.round(ty + uy * step)))) continue;
    for (const p of patch) {
      const x = p % w,
        y = (p - x) / w,
        across = Math.round((x - tx) * -uy + (y - ty) * ux),
        t = Math.hypot(x - tx, y - ty) / (ends.length * size) + (pbLmNoise(across * 7 + 3) - 0.5) * 0.3; // its tongues
      if (t >= 0.6) continue;
      paint(parts.get(p), t < 0.12 ? 0 : t < 0.5 ? 1 : 2);
      if (t < 0.5)
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]])
          if (solid(x + dx, y + dy) && colour(at(x + dx, y + dy)) === '0,0,0') paint(at(x + dx, y + dy), 0);
    }
  }
}

/** Lights the end of Reshiram's tail in one frame (cell) into `outs`, cool and hot, as `end` (PB_RS_TAIL) says. Gives the
 *  middle of its light, its turbine's radius and the way out along the tail, [x, y, radius, ux, uy], or none. */
function pbRsLightTail(px, outs, width, x0, y0, w, h, row, end) {
  const tail = pbTbTail(px, width, x0, y0, w, h, row, end.rows);
  if (!tail) return null;
  const { at, near, cx, cy, mx, my, size } = tail,
    [ax, ay] = [cx - mx, cy - my].map((v) => v / (Math.hypot(cx - mx, cy - my) || 1)), // from the body through the turbine
    dark = (x, y) => {
      const i = at(x, y);
      return x < 0 || y < 0 || x >= w || y >= h || px[i + 3] < 200 || px[i] + px[i + 1] + px[i + 2] === 0;
    };
  // its tip: its farthest pixel along that way, within 35 degrees of it (not a wing's tip off to the side)
  let tip = null,
    far = 0;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const along = (x - cx) * ax + (y - cy) * ay;
      if (along > far && along >= Math.hypot(x - cx, y - cy) * Math.cos((35 * Math.PI) / 180) && !dark(x, y)) {
        far = along;
        tip = [x, y];
      }
    }
  if (!tip) return null;
  let sx = 0,
    sy = 0,
    n = 0;
  const { opening } = end;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      if (dark(x, y) || !near(x, y)) continue;
      const i = at(x, y),
        lum = (0.3 * px[i] + 0.59 * px[i + 1] + 0.11 * px[i + 2]) / 255;
      let lit;
      if (row === 4) {
        // Seen from behind, the mouth of its turbine above the tip burns, by its shades as its artist draws it; the tip
        // in front of it stays white.
        if (Math.abs(x - tip[0]) > opening.across * size || tip[1] - y > opening.reach * size || lum > 0.88) continue;
        lit = opening.shades[opening.steps.filter((step) => lum >= step).length];
      } else {
        const t = Math.hypot(x - tip[0], y - tip[1]) / (end.length * size);
        if (t >= 1) continue;
        lit = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => dark(x + dx, y + dy)) ? end.rim : t < 0.5 ? end.core : end.glow;
      }
      outs.forEach((out, hot) => out.set([...lit[hot], 255], at(x, y)));
      sx += x;
      sy += y;
      n++;
    }
  return n ? [sx / n, sy / n, tail.r, ax, ay] : null;
}

const pbTbSheets = new WeakMap();

/** A sprite sheet's two glow sheets, cool and hot, for `turbine` (PB_TURBINES; `idle`, its sprite set's Idle, to learn from):
 *  its turbine lit, all else clear; `own`, its artist's own light recoloured, if its set says so; where its light is in each
 *  frame (`spots`, by "row,column"), if found frame by frame; and the set of colours it took (`set`). Made once. */
function pbTurbineSheets(anim, turbine, idle) {
  const { sheet } = anim;
  let made = pbTbSheets.get(sheet);
  if (made) return made;
  const { width, height } = sheet,
    canvas = () => Object.assign(document.createElement('canvas'), { width, height }),
    source = canvas().getContext('2d');
  source.drawImage(sheet, 0, 0);
  const px = source.getImageData(0, 0, width, height).data,
    outs = [0, 1].map(() => source.createImageData(width, height)),
    recolour = source.createImageData(width, height), // its artist's own light in its turbine's colours, if they differ
    cells = (each) => {
      for (let row = 0; row * anim.h < height; row++)
        for (let col = 0; col * anim.w < width; col++) each(row, col, [col * anim.w, row * anim.h, anim.w, anim.h]);
    },
    spots = new Map(),
    counts = new Map(); // how many pixels of each colour (black aside) it has
  for (let i = 0; i < px.length; i += 4) {
    const colour = `${px[i]},${px[i + 1]},${px[i + 2]}`;
    if (px[i + 3] >= 200 && colour !== '0,0,0') counts.set(colour, (counts.get(colour) || 0) + 1);
  }
  const many = (colours) => colours.reduce((n, rgb) => n + (counts.get(rgb.join()) || 0), 0),
    paletted = (palette) => many(palette.flatMap(([colours]) => colours));
  let set = null;
  if (turbine.shiny && paletted(turbine.shiny.palette) > paletted(turbine.palette)) turbine = { ...turbine, ...turbine.shiny };
  if (turbine.palette) {
    set = turbine.tail; // its tail's colours, for its halo and specks
    const palette = new Map(turbine.palette.flatMap(([colours, lit]) => colours.map((rgb) => [rgb.join(), lit])));
    for (let i = 0; i < px.length; i += 4) {
      const lit = px[i + 3] > 200 && palette.get(`${px[i]},${px[i + 1]},${px[i + 2]}`);
      if (lit) outs.forEach((out, hot) => out.data.set([...lit[hot], 255], i));
    }
    if (turbine.crest)
      cells((row, col, cell) => {
        const head = anim.offs?.[row]?.[col]?.head;
        if (head) pbRsLightCrest(px, outs.map((out) => out.data), width, ...cell, row, head, turbine.crest);
      });
    if (turbine.tail)
      cells((row, col, cell) => {
        const spot = pbRsLightTail(px, outs.map((out) => out.data), width, ...cell, row, turbine.tail);
        if (spot) spots.set(`${row},${col}`, spot);
      });
  } else {
    // The set whose colours the sheet has most of: normal or shiny.
    const has = (s) => many(s.from.map(([rgb]) => rgb));
    set = turbine.sets.reduce((best, s) => (has(s) > has(best) ? s : best));
    const learnt = turbine.learn && idle?.sheet ? pbTbTemplates(idle, turbine, set) : null;
    cells((row, col, cell) => {
      const spot = pbTbLightCell(px, outs.map((out) => out.data), width, ...cell, row, turbine, set, learnt, recolour.data);
      if (spot) spots.set(`${row},${col}`, spot);
      if (turbine.ends) pbTbLightEnds(px, outs.map((out) => out.data), width, ...cell, turbine.ends, set);
    });
  }
  const [cool, hot, own] = [...outs, recolour].map((out) => {
    const c = canvas();
    c.getContext('2d').putImageData(out, 0, 0);
    return c;
  });
  made = { cool, hot, own: set?.drawn ? own : null, spots, set };
  pbTbSheets.set(sheet, made);
  return made;
}

/** A line through `points` ([x, y]) crisp in pixels `px` big: `thick` pixels wide in `core`'s colour, edged in `edge`'s (if
 *  any), at opacity `k`. */
function pbTbPixelLine(ctx, points, px, core, edge, k, thick = 1) {
  const snap = (v) => Math.round(v / px) * px,
    cells = new Map(); // its pixels, by place
  for (let i = 1; i < points.length; i++) {
    const [ax, ay] = points[i - 1],
      [bx, by] = points[i],
      steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / px));
    for (let t = 0; t <= steps; t++) {
      const x = snap(ax + ((bx - ax) * t) / steps),
        y = snap(ay + ((by - ay) * t) / steps);
      for (let dx = 0; dx < thick * px; dx += px)
        for (let dy = 0; dy < thick * px; dy += px) cells.set([x + dx, y + dy].join(), [x + dx, y + dy]);
    }
  }
  if (edge) {
    const rim = new Map();
    for (const [cx, cy] of cells.values())
      for (const [dx, dy] of [[px, 0], [-px, 0], [0, px], [0, -px]])
        if (!cells.has([cx + dx, cy + dy].join())) rim.set([cx + dx, cy + dy].join(), [cx + dx, cy + dy]);
    ctx.fillStyle = `rgba(${edge},${0.85 * k})`;
    for (const [cx, cy] of rim.values()) ctx.fillRect(cx, cy, px, px);
  }
  ctx.fillStyle = `rgba(${core},${k})`;
  for (const [cx, cy] of cells.values()) ctx.fillRect(cx, cy, px, px);
}

/** Electricity crackling over a generator round (x, y), `r` round, as the anime draws it on Zekrom's tail: each beat (3 ticks)
 *  a few short jagged arcs hugging its rim, mostly on the side away from the body (`away`, an angle), now and then one forking
 *  off it; crisp in the sprite's pixels (`scale`), a line of `bolt`'s core colour one pixel wide in its glow colour. */
function pbTbSparks(ctx, glow, x, y, r, away, scale, tick, k, bolt) {
  const beat = Math.floor(tick / 3),
    px = Math.max(1, Math.round(scale));
  for (let n = 0; n < 3; n++) {
    const seed = beat * 13 + n * 5;
    if (pbLmNoise(seed) > 0.25 + 0.5 * k) continue;
    const from = away + (pbLmNoise(seed + 1) - 0.5) * 2.6,
      fork = pbLmNoise(seed + 2) < 0.3, // off the rim, not along it
      span = (0.5 + pbLmNoise(seed + 3) * 0.7) * (pbLmNoise(seed + 4) < 0.5 ? -1 : 1),
      points = [];
    for (let i = 0; i <= 5; i++) {
      const u = i / 5,
        jag = i % 5 ? (pbLmNoise(seed + 10 + i) - 0.5) * r * 0.25 : 0,
        [a, d] = fork ? [from + jag / r, r * (0.6 + 0.8 * u)] : [from + span * u, r * (0.55 + 0.25 * Math.sin(u * Math.PI)) + jag];
      points.push([x + Math.cos(a) * d, y + Math.sin(a) * d]);
    }
    glow(ctx, points[2][0], points[2][1], r * 0.8, bolt[0], 0.3 * k);
    pbTbPixelLine(ctx, points, px, bolt[1], bolt[0], k);
  }
}

/** How big fighter `f`'s sprite pixels are on screen. */
const pbTbPx = (f) => Math.max(1, Math.round(Math.abs(f.sx * f.scale)));

/** Zekrom's lightning along `points` ({x, y}), in place of the engine's smooth uQ lines: crisp in fighter `f`'s sprite pixels,
 *  at opacity `k`, a pale line edged in `rgb`, or (dark, the engine's other kind) `rgb` edged in near-black so it still shows
 *  on a black body; two pixels wide where the engine's is `w` past 2.5 (the bolts from the sky); in a soft glow of `rgb`, as
 *  uQ's. */
function pbTbPixelBolt(ctx, f, points, rgb, k, dark, w = 1) {
  if (k <= 0.01 || points.length < 2) return;
  const px = pbTbPx(f),
    thick = w > 2.5 ? 2 : 1;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = `rgba(${rgb},${0.16 * k})`;
  ctx.lineWidth = 3 * px * thick;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  points.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.stroke();
  ctx.restore();
  const [core, edge] = dark ? [rgb, [12, 10, 28]] : [[220, 240, 255], rgb];
  pbTbPixelLine(ctx, points.map((p) => [p.x, p.y]), px, core, edge, k, thick);
}

/** Points ({x, y}) round an ellipse at (x, y), `rx` by `ry`, closed. */
const pbTbEllipse = (x, y, rx, ry) =>
  Array.from({ length: 25 }, (_, n) => ({ x: x + Math.cos((n / 24) * Math.PI * 2) * rx, y: y + Math.sin((n / 24) * Math.PI * 2) * ry }));

/** Fusion Bolt's lightning from the generator to fighter `e`'s body (the engine's Oz1, `points` its jagged line), flickering
 *  out over 4 ticks as the engine's k7 does. */
function pbTbBoltVisual(a, e, points, rgb, dark) {
  const life = 4;
  return a.visual({
    layer: 'top',
    life,
    draw: (ctx, h, f) => {
      const u = 1 - f / life;
      pbTbPixelBolt(ctx, e, points, rgb, (u < 0.35 ? u / 0.35 : 1) * (Math.floor(f) % 3 === 1 ? 0.55 : 1), dark);
    },
  });
}

/** Fusion Bolt's two rings spinning round the generator `gen` (the engine's q5s draws them as thin ellipses), crisp in fighter
 *  `e`'s sprite pixels: the inner in `rgb`, the outer white, `spin` and `gk` (0 to 1, how charged) the engine's. */
function pbTbBoltRings(ctx, e, gen, spin, gk, rgb) {
  const px = pbTbPx(e),
    r = 6 + 5 * gk;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 2; i++) {
    const rx = r * (1 + i * 0.35),
      ry = rx * 0.45,
      from = spin * (i ? -1 : 1),
      points = [];
    for (let n = 0; n <= 8; n++) {
      const t = from + (1.8 * n) / 8;
      points.push([gen.x + Math.cos(t) * rx, gen.y + Math.sin(t) * ry]);
    }
    pbTbPixelLine(ctx, points, px, i ? [255, 255, 255] : rgb, null, 0.55 * gk * gen.vis);
  }
  ctx.restore();
}

/** Embers rising off a turbine at (x, y), `r` round, `scale` the sprite's: glowing yellow, then orange, red, gone. */
function pbTbEmbers(ctx, glow, x, y, r, scale, tick, k, ember) {
  const life = 30;
  for (let n = 0; n < 6; n++) {
    const t = tick + n * 5,
      u = (t % life) / life,
      seed = Math.floor(t / life) * 17 + n,
      ex = x + (pbLmNoise(seed) - 0.5) * r * 1.4 + (pbLmNoise(seed + 1) - 0.5) * r * u,
      ey = y + (pbLmNoise(seed + 2) - 0.5) * r * 0.6 - u * r * 2.4,
      rgb = pbTbRamp(ember, u),
      s = Math.max(1, (1 - u) * 2 * scale);
    glow(ctx, ex, ey, s * 3, rgb, 0.7 * k * (1 - u));
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = `rgba(${rgb},${k * (1 - u)})`;
    ctx.fillRect(Math.round(ex - s / 2), Math.round(ey - s / 2), Math.ceil(s), Math.ceil(s));
    ctx.globalCompositeOperation = 'source-over';
  }
}

/** Specks of light streaming off the end of a tail round (x, y), `r` round, out along `away` (an angle), as the anime draws
 *  behind Zekrom's and Reshiram's tails while they fight: each a sprite pixel or two (`scale`, the sprite's), crisp, in
 *  `motes` [bright, fading] colours, drifting apart and dying out. */
function pbTbMotes(ctx, glow, x, y, r, away, scale, tick, k, motes) {
  const life = 24,
    many = 10;
  for (let n = 0; n < many; n++) {
    const t = tick + Math.floor((n * life) / many),
      u = (t % life) / life,
      seed = Math.floor(t / life) * 31 + n * 7;
    if (pbLmNoise(seed + 9) > 0.35 + 0.65 * k) continue; // fewer while it is dimmer
    const a = away + (pbLmNoise(seed) - 0.5) * 1.2,
      out = r * (0.6 + pbLmNoise(seed + 1) * 0.5 + u * (1.6 + pbLmNoise(seed + 2) * 1.4)),
      sway = Math.sin(u * 6 + seed) * r * 0.15,
      sx = x + Math.cos(a) * out - Math.sin(a) * sway,
      sy = y + Math.sin(a) * out + Math.cos(a) * sway,
      rgb = u < 0.3 ? motes[0] : motes[1],
      size = Math.max(1, Math.round(scale * (pbLmNoise(seed + 3) < 0.3 ? 2 : 1)));
    glow(ctx, sx, sy, size * 2.5, rgb, 0.5 * k * (1 - u));
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = `rgba(${rgb},${k * (1 - u)})`;
    ctx.fillRect(Math.round(sx - size / 2), Math.round(sy - size / 2), size, size);
    ctx.globalCompositeOperation = 'source-over';
  }
}

/** How bright a fighter's turbine should be now (0 dark, 1 brightest): brightest while it uses one of its signature moves or
 *  another fighter one of its partners' moves, bright while it uses any other move, else `always` (in battle). */
function pbTbGoal(f, turbine) {
  if (f.fainted || f.hidden) return 0;
  const using = (o) => !!(o.action && o.actionIsMove) && o.lastMove?.name;
  if (turbine.signature.includes(using(f)) || f.b.fighters.some((o) => o !== f && turbine.partners.includes(using(o))))
    return 1;
  return using(f) ? 0.75 : turbine.always || 0;
}

/**
 * Called right after a fighter's sprite is drawn: if its sprite set has a turbine (PB_TURBINES), its light (pbTbGoal, or bright
 * while it dashes), rising and dying away: up to 0.45 its cool light alone, past it its hot light pulsing on top and, round a
 * turbine found frame by frame, its halo and electricity or embers, and specks of light off its tail. `now` is its sprite's
 * frame as drawn (the engine's io), `drawSprite` the engine's frame drawer (cn) and `glow` its additive glow (B).
 */
function pbDrawTurbineGlow(ctx, f, now, drawSprite, glow) {
  const turbine = PB_TURBINES[f.spec?.dex];
  if (!turbine || !now.a?.sheet) return;
  const tick = f.b.tick,
    last = f.pbTurbineFrom;
  // How fast it moves: a dash of its own (a quick action, not a move) past 2.2 a tick, where the engine leaves afterimages,
  // lights it as a move does.
  if (!last || tick > last.tick) {
    f.pbTurbineSpeed = last ? Math.hypot(f.x - last.x, f.y - last.y) / (tick - last.tick) : 0;
    f.pbTurbineFrom = { x: f.x, y: f.y, tick };
  }
  const dashing = !!f.action && !f.actionIsMove && f.pbTurbineSpeed > 2.2,
    goal = Math.max(pbTbGoal(f, turbine), dashing && !f.fainted && !f.hidden ? 0.75 : 0),
    was = f.pbTurbineK || 0,
    ticks = tick - (f.pbTurbineAt ?? tick);
  // Up in 10 ticks, down in 20, however often it is drawn.
  f.pbTurbineK = goal > was ? Math.min(goal, was + ticks / 10) : Math.max(goal, was - ticks / 20);
  f.pbTurbineAt = tick;
  const k = f.pbTurbineK,
    { cool, hot, own, spots, set } = pbTurbineSheets(now.a, turbine, f.sp?.anims?.Idle),
    drawn = (sheet) => ({ ...now, a: Object.assign(Object.create(now.a), { sheet }) });
  // Its artist's own light in its turbine's colours even while it is dark (Zekrom's teal in the anime's light blue).
  if (own) drawSprite(ctx, drawn(own), null, 0, 1);
  if (k <= 0.01) return;
  const pulse = 0.45 + 0.55 * Math.sin(f.b.frame * 0.35) ** 2,
    heat = Math.max(0, (k - 0.45) / 0.55); // past the dim light: brighter, pulsing
  drawSprite(ctx, drawn(cool), null, 0, Math.min(1, k / 0.45));
  if (heat > 0) drawSprite(ctx, drawn(hot), null, 0, heat * pulse);
  const a = now.a,
    row = now.r >= a.rows ? 0 : now.r,
    spot = spots.get(`${row},${now.i}`);
  if (!spot || heat <= 0) return;
  // The turbine on screen, as cn draws the frame: from its centroid, scaled and tilted.
  const c = a.shad?.[row]?.[now.i]?.centroid || { x: a.w / 2, y: a.h * 0.75 },
    cos = Math.cos(now.tilt || 0),
    sin = Math.sin(now.tilt || 0),
    dx = (spot[0] - c.x) * now.sx,
    dy = (spot[1] - c.y) * now.sy,
    x = Math.round(now.x) + dx * cos - dy * sin,
    y = Math.round(now.y - now.z) + dx * sin + dy * cos,
    ax = spot[3] * now.sx,
    ay = spot[4] * now.sy,
    away = Math.atan2(ax * sin + ay * cos, ax * cos - ay * sin),
    scale = Math.abs(now.sx),
    r = spot[2] * scale;
  const look = set || turbine.tail; // its colours: its set's, or Reshiram's tail's
  glow(ctx, x, y, r * 1.8, look.halo, 0.3 * heat * pulse);
  if (look.bolt) pbTbSparks(ctx, glow, x, y, r, away, scale, tick, heat, look.bolt);
  else if (look.ember) pbTbEmbers(ctx, glow, x, y, r, scale, tick, heat, look.ember);
  if (look.motes) pbTbMotes(ctx, glow, x, y, r, away, scale, tick, heat, look.motes);
}
