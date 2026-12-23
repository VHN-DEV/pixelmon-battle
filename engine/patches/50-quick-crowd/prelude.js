// Engine patch 50-quick-crowd: the stadium's crowd costs a fraction of what it did. The Silver Conference's stands, which all battle
// fields are laid in (src/offline/js/field-data.js), hold thousands of people, and the engine draws each one in view anew every frame:
// with the stands in the shot a frame took 40 ms on a laptop's own graphics and 200 on an upright phone's screen, 7 without them. Here
// the stands are cut into blocks, each with a picture of the people in it, and every frame paints two of those in view again, by turns:
// everyone sways and cheers as before, in slightly larger steps the more of the stands is seen.

/** The blocks: how wide and high, arena px; how many are painted again each frame; and how far beside, over and under their seat (sy)
 *  people reach, with arms up or a mark over the head, px. */
const PB_CROWD = { block: 160, again: 2, beside: 11, over: 42, under: 2 };
/** The engine's three tints of those who only fill a seat (TS1.tinted). */
const PB_CROWD_TINTS = ['rgba(150,176,214,0.22)', 'rgba(246,120,180,0.3)', 'rgba(96,150,246,0.3)'];

/**
 * Cuts the stands into blocks.
 * @param {object[]} seats  the engine's, in the order they are drawn: { x, sy, empty, ... }
 * @returns {{ x: number, y: number, seats: object[], canvas: HTMLCanvasElement | null, paintedAt: number }[]} those with people in them
 */
function pbCrowdBlocks(seats) {
  const { block, beside, over, under } = PB_CROWD,
    blocks = new Map(),
    at = (px) => Math.floor(px / block);
  for (const seat of seats) {
    if (seat.empty) continue;
    for (let column = at(seat.x - beside); column <= at(seat.x + beside); column++)
      for (let row = at(seat.sy - over); row <= at(seat.sy + under); row++) {
        const key = row * 4096 + column;
        if (!blocks.has(key)) blocks.set(key, { x: column * block, y: row * block, seats: [], canvas: null, paintedAt: 0 });
        blocks.get(key).seats.push(seat);
      }
  }
  return [...blocks.values()];
}

/**
 * The sheet of one who only fills a seat, in one of the engine's three tints. They all lie side by side in one picture: people painted
 * from one picture go to the graphics card together, from many pictures one by one.
 * @param {object} crowd  the engine's (TS1)
 * @param {{ sheet: string, tint: number }} seat
 * @returns {{ sheet: HTMLCanvasElement, column: number } | undefined} for the engine's uc0; none if the sheet failed to load
 */
function pbTintedSheet(crowd, { sheet, tint }) {
  if (!crowd.pbSheets) {
    const wanted = new Map(crowd.seats.filter((seat) => !seat.cast).map((seat) => [seat.sheet + seat.tint, seat])),
      pictures = [...wanted].map(([key, seat]) => [key, seat.tint, crowd.img(seat.sheet)]).filter(([, , picture]) => picture),
      canvas = Object.assign(document.createElement('canvas'), {
        width: pictures.length * 32,
        height: Math.max(...pictures.map(([, , { height }]) => height)),
      }),
      context = canvas.getContext('2d');
    // (tinted where they lie: a canvas for each, as the engine makes them, held the battle up for a quarter of a second)
    pictures.forEach(([, , picture], column) => context.drawImage(picture, column * 32, 0));
    context.globalCompositeOperation = 'source-atop';
    pictures.forEach(([, tint], column) => {
      context.fillStyle = PB_CROWD_TINTS[tint];
      context.fillRect(column * 32, 0, 32, canvas.height);
    });
    crowd.pbSheets = new Map(pictures.map(([key], column) => [key, { sheet: canvas, column }]));
  }
  return crowd.pbSheets.get(sheet + tint);
}

/**
 * Draws the people in the stands, in place of the engine's loop over the seats.
 * @param {object} crowd  the engine's (TS1)
 * @param {CanvasRenderingContext2D} context  in arena px
 * @param {number} frame
 * @param {object} mood  the crowd's, for drawPerson
 * @param {{ x0: number, x1: number, y0: number, y1: number }} view  what the camera shows, arena px
 */
function pbDrawCrowd(crowd, context, frame, mood, view) {
  const { block, again } = PB_CROWD,
    seen = (crowd.pbBlocks ??= pbCrowdBlocks(crowd.seats)).filter(
      (part) => part.x + block > view.x0 && part.x < view.x1 && part.y + block > view.y0 && part.y < view.y1,
    );
  seen.sort((a, b) => a.paintedAt - b.paintedAt);
  seen.forEach((part, i) => {
    if (!part.canvas || (i < again && part.paintedAt !== frame)) pbPaintCrowd(crowd, part, frame, mood);
    context.drawImage(part.canvas, part.x, part.y);
  });
}

/** Paints the people in a block as they are now. */
function pbPaintCrowd(crowd, part, frame, mood) {
  part.canvas ??= Object.assign(document.createElement('canvas'), { width: PB_CROWD.block, height: PB_CROWD.block });
  const context = part.canvas.getContext('2d'),
    { over } = crowd;
  part.paintedAt = frame;
  crowd.over = []; // (the marks over their heads, which the engine draws at the end of the frame: part of the picture here)
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.clearRect(0, 0, PB_CROWD.block, PB_CROWD.block);
  context.translate(-part.x, -part.y);
  context.imageSmoothingEnabled = false;
  for (const seat of part.seats) crowd.drawPerson(context, frame, seat, mood);
  for (const mark of crowd.over) mark();
  crowd.over = over;
}
