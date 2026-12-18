// What the tools that mend the site's battle sheets share (gouging-fire.js, raging-bolt.js): the frames of a sheet by place and by
// colour name, finding the holes of a drawing, and mending its edges.
const { ROWS } = require('./sheets');

const NEIGHBOURS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const AROUND = [...NEIGHBOURS, [1, 1], [1, -1], [-1, 1], [-1, -1]];

const isMirrored = (row) => row > ROWS / 2; // rows UpLeft, Left and DownLeft are the mirror images of UpRight, Right and DownRight
/** How a row shows the Pokémon, whichever way it faces: 0 from the front, 2 from the side, 4 from behind, 1 and 3 in between. */
const viewOf = (row) => (isMirrored(row) ? ROWS - row : row);

/**
 * One frame of a w x h sheet, read and painted by place. A frame that faces left is seen mirrored, so every frame here faces right.
 * @param {Record<string, number[]>} colours  the colours of the sheet, by name; one of them is `black`, its outline
 */
function frameOf(img, w, h, col, row, colours) {
  const names = new Map(Object.entries(colours).map(([name, rgb]) => [rgb.join(), name]));
  const offset = (x, y) => ((row * h + y) * img.width + col * w + (isMirrored(row) ? w - 1 - x : x)) * 4;
  const inside = (x, y) => x >= 0 && y >= 0 && x < w && y < h;
  const raw = (x, y) => img.data.subarray(offset(x, y), offset(x, y) + 4);
  return {
    w, h, raw,
    /** The name of a pixel's colour: undefined where the frame is empty, 'other' for a colour not listed. */
    at: (x, y) => (inside(x, y) && raw(x, y)[3] ? names.get(raw(x, y).subarray(0, 3).join()) ?? 'other' : undefined),
    isEmpty: (x, y) => inside(x, y) && !raw(x, y)[3],
    paint: (x, y, name) => { if (inside(x, y)) raw(x, y).set([...colours[name], 255]); },
    copy: (x, y, rgba) => raw(x, y).set(rgba),
    /** A marker of the same frame, as seen here. */
    place: ({ x, y }) => ({ x: isMirrored(row) ? w - 1 - x : x, y }),
  };
}

/** The pixels reached from (x, y) over neighbours that `belongs` accepts. */
function patch(x, y, belongs) {
  const found = [[x, y]], seen = new Set([`${x},${y}`]);
  for (const [px, py] of found)
    for (const [dx, dy] of NEIGHBOURS) {
      const next = [px + dx, py + dy];
      if (!seen.has(next.join()) && belongs(...next)) seen.add(next.join()), found.push(next);
    }
  return found;
}

/** The holes closed in by the drawing (each a list of places), and a test for the places round the drawing. */
function findHoles(frame) {
  const outside = new Set(patch(0, 0, frame.isEmpty).map(String)); // every frame has its corner empty
  const visited = new Set(outside), holes = [];
  for (let y = 0; y < frame.h; y++)
    for (let x = 0; x < frame.w; x++) {
      if (!frame.isEmpty(x, y) || visited.has(`${x},${y}`)) continue;
      const hole = patch(x, y, frame.isEmpty);
      for (const place of hole) visited.add(place.join());
      holes.push(hole);
    }
  return { holes, isOutside: (x, y) => !frame.at(x, y) && (outside.has(`${x},${y}`) || x < 0 || y < 0 || x >= frame.w || y >= frame.h) };
}

/** Draws rows of letters over a frame, from (x, y) on; `letters` gives their colours' names, and a dot keeps what is there. */
function drawRows(frame, x, y, rows, letters) {
  rows.forEach((line, dy) => [...line].forEach((letter, dx) => { if (letter !== '.') frame.paint(x + dx, y + dy, letters[letter]); }));
}

/** Gives a drawing that was cut off straight its line back: beside every place that is open, and under all of a cut lowest row. */
function closeCuts(frame) {
  const { isOutside } = findHoles(frame), isColour = (x, y) => frame.at(x, y) && frame.at(x, y) !== 'black', open = [];
  let bottom = 0;
  for (let y = 0; y < frame.h; y++)
    for (let x = 0; x < frame.w; x++) {
      if (frame.at(x, y)) bottom = y;
      if (isColour(x, y)) for (const [dx, dy] of NEIGHBOURS) if (isOutside(x + dx, y + dy)) open.push([x + dx, y + dy]);
    }
  if (open.filter(([, y]) => y > bottom).length >= 3)
    for (let x = 1; x < frame.w - 1; x++) if ([x - 1, x, x + 1].every((near) => frame.at(near, bottom))) open.push([x, bottom + 1]);
  for (const [x, y] of open) frame.paint(x, y, 'black');
}

module.exports = { NEIGHBOURS, AROUND, isMirrored, viewOf, frameOf, patch, findHoles, drawRows, closeCuts };
