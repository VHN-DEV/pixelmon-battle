// Engine patch 20-battle-cut-ins: the trainers' VS opening and the Pokémon cut-ins of the battle games, drawn over the arena in
// the ranked overlay (edits.js), so in the 2D view and in the 3D view's HUD alike. Both are the page's to ask for:
// - b.pbVersus: at the start, each side's trainers in a band sliding in from its edge, VS between them and WHO WINS? below; held
//   while the intro has time, it slides out as the Pokémon come out of their balls, just before FIGHT!;
// - b.pbCutIns: [{ side, title, name, dex, color, frame }], a smaller band with the Pokémon's portrait sliding in from its side
//   when it Mega Evolves, Gigantamaxes or uses its signature mechanic or move (src/offline/js/cut-ins.js lists them).
// Sizes are in layout px (the engine's F0: 1920x1080 landscape, 1080x1920 upright), each given as [landscape, upright].

/** Back-out easing (overshoots, then settles at 1), as the engine's HUD bands land. */
const pbEaseOutBack = (x) => 1 + 2.70158 * Math.pow(x - 1, 3) + 1.70158 * Math.pow(x - 1, 2);

/** Text with a dark outline, the engine's HUD lettering. */
function pbOutlinedText(ctx, text, x, y, fill, outline, outlineW) {
  ctx.lineJoin = 'round';
  ctx.miterLimit = 2;
  ctx.strokeStyle = outline;
  ctx.lineWidth = outlineW;
  ctx.strokeText(text, x, y);
  ctx.fillStyle = fill;
  ctx.fillText(text, x, y);
}

/** Sets the HUD's italic heavy font at px, shrunk so that text fits in room px. */
function pbFitFont(ctx, text, px, room) {
  ctx.font = `900 italic ${px}px Rubik`;
  const width = ctx.measureText(text).width;
  if (width > room) ctx.font = `900 italic ${Math.floor((px * room) / width)}px Rubik`;
}

/**
 * A band coming in from one edge of the screen: x measured from that edge (its own side's) gives the screen's x.
 * @param {{ W: number }} layout
 * @param {{ isLeft: boolean, shift: number }} band
 */
const pbBandX = (layout, band, x) => (band.isLeft ? x : layout.W - x) + band.shift;

/**
 * Draws a band: a slanted strip from the screen's edge (its far end cut on the slant), dark-rimmed with a drop shadow, in its
 * side's colour with a sheen on its upper half and a streak of light running across it while sweep goes from 0 to 1.
 * @param {CanvasRenderingContext2D} ctx
 * @param {{ W: number }} layout
 * @param {{ isLeft: boolean, top: number, w: number, h: number, shift: number, color: string, sweep: number }} band
 */
function pbDrawBand(ctx, layout, band) {
  const slant = band.h * 0.4;
  const outline = (grow) => {
    ctx.beginPath();
    ctx.moveTo(pbBandX(layout, band, -100), band.top - grow);
    ctx.lineTo(pbBandX(layout, band, band.w + grow), band.top - grow);
    ctx.lineTo(pbBandX(layout, band, band.w - slant + grow), band.top + band.h + grow);
    ctx.lineTo(pbBandX(layout, band, -100), band.top + band.h + grow);
    ctx.closePath();
  };
  ctx.save();
  ctx.translate(10, 10);
  outline(0);
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fill();
  ctx.restore();
  outline(6);
  ctx.fillStyle = '#0b0d16';
  ctx.fill();
  outline(0);
  ctx.fillStyle = band.color;
  ctx.fill();
  ctx.save();
  outline(0);
  ctx.clip();
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(0, band.top, layout.W, band.h * 0.45);
  if (band.sweep > 0 && band.sweep < 1) {
    const x = pbBandX(layout, band, -200 + band.sweep * (band.w + 400));
    const light = ctx.createLinearGradient(x - 140, 0, x + 140, 0);
    light.addColorStop(0, 'rgba(255,255,255,0)');
    light.addColorStop(0.5, 'rgba(255,255,255,0.55)');
    light.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = light;
    ctx.fillRect(0, band.top, layout.W, band.h);
  }
  ctx.restore();
}

/** A portrait in the HUD's frame (the side's colour, then dark), pixels kept sharp; flipped to face left; a dark square if none. */
function pbDrawFramedFace(ctx, image, x, y, size, color, isFlipped) {
  ctx.fillStyle = color;
  ctx.fillRect(x - 8, y - 8, size + 16, size + 16);
  ctx.fillStyle = '#0b0d16';
  ctx.fillRect(x - 4, y - 4, size + 8, size + 8);
  ctx.imageSmoothingEnabled = false;
  if (!image) {
    ctx.fillStyle = '#2a2e3e';
    ctx.fillRect(x, y, size, size);
  } else if (!isFlipped) ctx.drawImage(image, x, y, size, size);
  else {
    ctx.save();
    ctx.translate(x + size, y);
    ctx.scale(-1, 1);
    ctx.drawImage(image, 0, 0, size, size);
    ctx.restore();
  }
}

/**
 * Draws a band's contents: the faces in a row from the band's edge (band.inset: that far in), facing the middle, and beside them the
 * lines of text (each [text, px, fill, outline, outlineW, baseline as a share of the band's height]) shrunk to the room left.
 */
function pbDrawBandContents(ctx, layout, band, faces, size, lines) {
  const faceY = band.top + (band.h - size) / 2;
  const start = 40 + (band.inset || 0);
  faces.forEach((face, i) => {
    const slot = band.isLeft ? i : faces.length - 1 - i; // (read left to right in the names' order on both sides)
    const edgeX = pbBandX(layout, band, start + slot * (size + 24));
    pbDrawFramedFace(ctx, face, band.isLeft ? edgeX : edgeX - size, faceY, size, band.color, !band.isLeft);
  });
  const facesW = faces.length * (size + 24) - 24;
  const textX = pbBandX(layout, band, start + facesW + 34);
  const room = band.w - band.h * 0.4 - facesW - 70 - start;
  ctx.textAlign = band.isLeft ? 'left' : 'right';
  ctx.textBaseline = 'alphabetic';
  for (const [text, px, fill, outline, outlineW, baseline] of lines) {
    pbFitFont(ctx, text, px, room);
    pbOutlinedText(ctx, text, textX, band.top + band.h * baseline, fill, outline, outlineW);
  }
}

/** The VS opening's timing, in battle ticks: its bands slide in, VS lands, WHO WINS? lands; it slides out before FIGHT!. */
const PB_VERSUS_IN_TICKS = 12;
const PB_VERSUS_VS_AT = 8;
const PB_VERSUS_QUESTION_AT = 16;
const PB_VERSUS_POP_TICKS = 8; // VS and WHO WINS? growing in
const PB_VERSUS_OUT_TICKS = 14;
const PB_VERSUS_GAP_TICKS = 4; // between the bands leaving and the FIGHT! banner
/** Its sizes: each trainer's face, its band's length, and how far above (left side) or below (right) the arena's middle the
 *  bands' middles sit; the VS stands between them. */
const PB_VERSUS_FACE_PX = [196, 220];
const PB_VERSUS_BAND_W_PX = [800, 940];
const PB_VERSUS_BAND_OFFSET_PX = [92, 260];

/**
 * Draws the VS opening at the battle's tick, where the page asks for it (b.pbVersus). It ends PB_VERSUS_GAP_TICKS before the
 * FIGHT! banner (8 ticks before fightStart in a ranked battle, as drawOverlay has it), as the Pokémon come out of their balls; with
 * patch 37's show, which moves the fight's start on, it ends where it would have.
 * @param {CanvasRenderingContext2D} ctx the overlay's context, in layout px
 * @param {object} b the battle
 * @param {{ W: number, landscape: boolean }} layout the engine's layout (F0)
 * @param {{ x: number, y: number, w: number, h: number, cx: number, cy: number }} arena the arena's rect in layout px (ge())
 */
function pbDrawVersus(ctx, b, layout, arena) {
  if (!b.pbVersus || b.story || b.vgc) return;
  const end = (b.pbSendOut?.versusEnd ?? (b.teamMode ? b.fightStart - 8 : 46)) - PB_VERSUS_GAP_TICKS;
  const age = b.tick;
  if (age >= end) return;
  const at = layout.landscape ? 0 : 1;
  const slideIn = Math.min(1, age / PB_VERSUS_IN_TICKS);
  const slideOut = Math.max(0, (age - (end - PB_VERSUS_OUT_TICKS)) / PB_VERSUS_OUT_TICKS);
  ctx.save();
  ctx.fillStyle = `rgba(8,10,20,${0.55 * (1 - slideOut)})`;
  ctx.fillRect(arena.x, arena.y, arena.w, arena.h);
  ctx.globalAlpha = 1 - slideOut;
  const size = PB_VERSUS_FACE_PX[at];
  const bandW = PB_VERSUS_BAND_W_PX[at];
  const bandH = size + 44;
  for (const side of [0, 1]) {
    const teams = b.teams.filter((t) => t.side === side && !t.rkGhost).sort((p, q) => (p.slot || 0) - (q.slot || 0));
    if (!teams.length) continue;
    const isLeft = side === 0;
    const band = {
      isLeft,
      top: arena.cy + (isLeft ? -1 : 1) * PB_VERSUS_BAND_OFFSET_PX[at] - bandH / 2,
      w: bandW,
      h: bandH,
      shift: (1 - pbEaseOutBack(slideIn) + slideOut * slideOut) * (bandW + 200) * (isLeft ? -1 : 1),
      color: teams[0].color || (isLeft ? '#e8341c' : '#3a6ae8'),
      sweep: (age - PB_VERSUS_IN_TICKS) / 26,
    };
    pbDrawBand(ctx, layout, band);
    // two trainers or three on a side: smaller faces, a name a line, so the names keep their size
    const names = [...new Set(teams.map((t) => t.trainer))];
    const faces = teams.map((t) => b.assets.trainers[t.key + '_face'] || null);
    const lines =
      names.length > 1
        ? names.map((name, i) => [
            name,
            names.length > 2 ? 40 : 50,
            '#ffffff',
            '#0b0d16',
            10,
            names.length > 2 ? 0.32 + i * 0.27 : 0.44 + i * 0.34,
          ])
        : [[names[0], 72, '#ffffff', '#0b0d16', 12, 0.62]];
    pbDrawBandContents(ctx, layout, band, faces, Math.round(size * [1, 0.7, 0.5][faces.length - 1]), lines);
  }
  // VS lands in the middle, between the bands; WHO WINS? at the arena's foot
  const pop = (from) => pbEaseOutBack(Math.min(1, Math.max(0, (age - from) / PB_VERSUS_POP_TICKS)));
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (age >= PB_VERSUS_VS_AT) {
    const grow = pop(PB_VERSUS_VS_AT);
    ctx.save();
    ctx.translate(arena.cx, arena.cy);
    ctx.scale(2.2 - 1.2 * grow, 2.2 - 1.2 * grow);
    ctx.rotate(-0.08);
    ctx.font = '900 italic 150px Rubik';
    pbOutlinedText(ctx, 'VS', 0, 0, '#ffd23f', '#140a04', 24);
    ctx.restore();
  }
  if (age >= PB_VERSUS_QUESTION_AT) {
    const grow = pop(PB_VERSUS_QUESTION_AT);
    ctx.save();
    ctx.translate(arena.cx, arena.y + arena.h - (layout.landscape ? 70 : 110));
    ctx.scale(grow, grow);
    ctx.font = '900 italic 80px Rubik';
    pbOutlinedText(ctx, 'WHO WINS?', 0, 0, '#ffffff', '#0b0d16', 14);
    ctx.restore();
  }
  ctx.restore();
}

/** How long a cut-in stays, in battle frames (about 1.4 s), and how long it takes to slide in, and out. */
const PB_CUT_IN_FRAMES = 84;
const PB_CUT_IN_SLIDE_FRAMES = 10;
/** Its sizes, smaller than the VS opening's: the portrait, the band's length, the gaps to the arena's edge and between bands. */
const PB_CUT_IN_PORTRAIT_PX = [140, 160];
const PB_CUT_IN_BAND_W_PX = [820, 900];
const PB_CUT_IN_EDGE_GAP_PX = 28;
const PB_CUT_IN_LANE_GAP_PX = 20;

/**
 * Draws the battle's cut-ins and drops those that are over. They run along the arena's foot, the player's side (0) in from the
 * left and the other from the right: clear of the ranked HUD at the top and of the Pokémon in the middle, where the camera holds
 * the one changing. Each keeps a lane, given when it first shows: the lowest free one, so two at once (both sides Mega Evolving
 * at the start, say) never cover each other; a lane holds one of each side where the layout is wide enough for both bands.
 * Where the page has its buttons over the arena's foot (battle.pbCovered, patch 26) the lowest lane is above them, and on a low screen
 * the portraits stand clear of your team's column.
 * @param {CanvasRenderingContext2D} ctx the overlay's context, in layout px
 * @param {object} b the battle
 * @param {{ W: number, landscape: boolean }} layout the engine's layout (F0)
 * @param {{ y: number, h: number }} arena the arena's rect in layout px
 */
function pbDrawCutIns(ctx, b, layout, arena) {
  const cutIns = b.pbCutIns;
  if (!cutIns?.length) return;
  for (let i = cutIns.length - 1; i >= 0; i--) {
    const age = b.frame - cutIns[i].frame;
    if (age >= PB_CUT_IN_FRAMES || age < 0) cutIns.splice(i, 1);
  }
  const shareLanes = 2 * PB_CUT_IN_BAND_W_PX[layout.landscape ? 0 : 1] > layout.W;
  for (const cutIn of cutIns) {
    if (cutIn.lane == null) {
      const inItsRow = cutIns.filter((other) => other.lane != null && (shareLanes || (other.side === 0) === (cutIn.side === 0)));
      const taken = new Set(inItsRow.map((other) => other.lane));
      cutIn.lane = 0;
      while (taken.has(cutIn.lane)) cutIn.lane++;
    }
    pbDrawCutIn(ctx, b, cutIn, layout, arena);
  }
}

/** The cut-in's portrait: its form's Determined face, else its Normal one, trying each dex code it lists; null if none loaded. */
function pbCutInPortrait(b, cutIn) {
  for (const dex of cutIn.dex) {
    const face = dex && (b.assets.portraits[`${dex}_Determined`] || b.assets.portraits[`${dex}_Normal`]);
    if (face) return face;
  }
  return null;
}

/** One cut-in (pbDrawCutIns): a band in its side's colour, the portrait in a frame, the title over the name. */
function pbDrawCutIn(ctx, b, cutIn, layout, arena) {
  const age = b.frame - cutIn.frame;
  const at = layout.landscape ? 0 : 1;
  const slideIn = Math.min(1, age / PB_CUT_IN_SLIDE_FRAMES);
  const slideOut = Math.max(0, (age - (PB_CUT_IN_FRAMES - PB_CUT_IN_SLIDE_FRAMES)) / PB_CUT_IN_SLIDE_FRAMES);
  const isLeft = cutIn.side === 0;
  const size = PB_CUT_IN_PORTRAIT_PX[at];
  const bandW = PB_CUT_IN_BAND_W_PX[at];
  const bandH = size + 44;
  const laneOffset = cutIn.lane * (bandH + PB_CUT_IN_LANE_GAP_PX);
  const { left = 0, right = 0, corner } = b.pbCovered || {};
  const inset = !layout.landscape ? 0 : isLeft ? left : right;
  const band = {
    isLeft,
    top: arena.y + arena.h - (corner?.h || PB_CUT_IN_EDGE_GAP_PX) - bandH - laneOffset,
    w: bandW + inset,
    inset,
    h: bandH,
    // in from its own side, and back out the same way
    shift: (1 - pbEaseOutBack(slideIn) + slideOut * slideOut) * (bandW + 200) * (isLeft ? -1 : 1),
    color: cutIn.color,
    sweep: (age - PB_CUT_IN_SLIDE_FRAMES) / 26,
  };
  ctx.save();
  ctx.globalAlpha = 1 - slideOut;
  pbDrawBand(ctx, layout, band);
  pbDrawBandContents(ctx, layout, band, [pbCutInPortrait(b, cutIn)], size, [
    [cutIn.title, 36, '#ffd23f', '#140a04', 10, 0.42],
    [cutIn.name, 58, '#ffffff', '#0b0d16', 12, 0.82],
  ]);
  ctx.restore();
}
