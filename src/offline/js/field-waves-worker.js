// The thread of field-waves-away.js: keeps the surface of the battle's water, does with it what the page tells, and sends back how it looks.
import { SurfaceShades, WaveSurface } from '/offline/js/field-waves.js';

/** How high the surface stands is sent of one in so many cells, along x and y. */
const TOLD_CELLS = 4;

let number = 0, waves, shades, liquid;   // (liquid: 1 for the drawn cells that are)

function setBasin(box, { c0, c1, r0, r1, liquid: cells }) {
  const { cell, columns, rows } = shades, isLiquidAt = (x, y) => liquid[Math.min(rows - 1, Math.floor(y / cell)) * columns + Math.min(columns - 1, Math.floor(x / cell))];
  for (let row = r0; row < r1; row++) liquid.set(cells.subarray((row - r0) * (c1 - c0), (row - r0 + 1) * (c1 - c0)), row * columns + c0);
  waves.setBasin(box, isLiquidAt);
  shades.measureShore(isLiquidAt, box);
}

/** The shades of a box of drawn cells, in `spare` if they fit in it. */
function shadesIn({ left, top, right, bottom }, spare) {
  const wide = right - left, size = wide * (bottom - top), pixels = new Uint32Array(spare?.byteLength >= size * 4 ? spare : size);
  for (let row = top; row < bottom; row++) pixels.set(shades.pixels.subarray(row * shades.columns + left, row * shades.columns + right), (row - top) * wide);
  return pixels.buffer;
}

function levels() {
  const { level, columns, rows, cell } = waves, across = Math.ceil(columns / TOLD_CELLS), values = new Float32Array(across * Math.ceil(rows / TOLD_CELLS));
  for (let row = 2, i = 0; row < rows + 2; row += TOLD_CELLS) for (let column = 2; column < columns + 2; column += TOLD_CELLS) values[i++] = level[Math.min(rows - 1, row) * columns + Math.min(columns - 1, column)];
  return { values, across, every: TOLD_CELLS * cell };
}

onmessage = ({ data }) => {
  if (data.make) {
    const [width, height, kind, look] = data.make;
    ({ number } = data);
    waves = new WaveSurface(width, height, kind);
    shades = new SurfaceShades(waves, width, height, look);
    shades.pixels = new Uint32Array(shades.columns * shades.rows);
    liquid = new Uint8Array(shades.columns * shades.rows);
    return;
  }
  if (data.number !== number) return;
  for (const [method, ...given] of data.orders) if (method === 'setBasin') setBasin(...given); else waves[method](...given);
  const plan = shades.planOf(data.frame), { box } = plan;
  shades.shadeRows(plan, box.top, box.bottom);
  const pixels = shadesIn(box, data.spare), told = levels();
  postMessage({ number, pixels, box, levels: told }, [pixels, told.values.buffer]);
};
