// The surface of a field's water on a thread of its own (field-waves-worker.js): the page's took a phone most of the time it had for a
// picture, so that the water fields ran at a third of the pictures a second of the other arenas.
// The page works the surface out itself, with the same arithmetic, until the other thread has caught up: it is there from the first
// picture on, and where there is no such thread nothing is lost.
import { REDRAW_EVERY_FRAMES, SurfaceView, WaveSurface } from '/offline/js/field-waves.js';

/** The other thread has caught up when its picture is no more ticks behind than this. */
const CAUGHT_UP_TICKS = 6;

let worker = null, made = 0;   // (one thread for all battles: it keeps the last surface made)

/** Does what field-liquid.js asks of a WaveSurface and its SurfaceView. */
export class SurfaceAway {
  /** See WaveSurface and SurfaceView. */
  constructor(width, height, liquid, look) {
    this.waves = new WaveSurface(width, height, liquid);
    this.view = new SurfaceView(this.waves, width, height, look);
    this.levels = null;        // once the other thread does the work: how high the surface stands, { values, across, every } cells
    this.orders = [];          // what the other thread has not been told yet: [method, ...arguments]
    this.ticks = 0;            // of them
    this.toldAt = -Infinity;   // the frame it was told last, and whether it has answered
    this.isWaiting = false;
    this.spare = null;         // the numbers of its last picture, for it to fill again
    this.number = ++made;
    if (typeof Worker !== 'function') return;
    worker ??= Object.assign(new Worker('/offline/js/field-waves-worker.js', { type: 'module' }), { onerror: () => { worker = null; } });
    worker.onmessage = ({ data }) => this.receive(data);
    worker.postMessage({ number: this.number, make: [width, height, liquid, look] });
  }

  tell(method, ...given) {
    if (worker) this.orders.push([method, ...given]);
    if (!this.levels) this.waves[method](...given);
  }

  press(...given) { this.tell('press', ...given); }
  drop(...given) { this.tell('drop', ...given); }
  step() { this.ticks++; this.tell('step'); }

  /** The first picture is drawn of the whole floor: what the camera comes upon before the other thread has drawn it is water too. */
  watch(box) {
    if (this.view.drawn.x1) this.tell('watch', box);
  }

  setBasin(box, isLiquidAt) {
    const { cell, columns, rows } = this.view, c0 = Math.max(0, Math.floor(box.x0 / cell)), c1 = Math.min(columns, Math.ceil(box.x1 / cell)), r0 = Math.max(0, Math.floor(box.y0 / cell)), r1 = Math.min(rows, Math.ceil(box.y1 / cell));
    if (!this.levels) { this.waves.setBasin(box, isLiquidAt); this.view.measureShore(isLiquidAt, box); }
    if (!worker || c0 >= c1 || r0 >= r1) return;
    const liquid = new Uint8Array((c1 - c0) * (r1 - r0));
    for (let row = r0, i = 0; row < r1; row++) for (let column = c0; column < c1; column++, i++) liquid[i] = isLiquidAt((column + 0.5) * cell, (row + 0.5) * cell) ? 1 : 0;
    this.orders.push(['setBasin', box, { c0, c1, r0, r1, liquid }]);
  }

  /** (with the basin) */
  measureShore() {}

  levelAt(x, y) {
    if (!this.levels) return this.waves.levelAt(x, y);
    const { values, across, every } = this.levels;
    return values[Math.floor(y / every) * across + Math.floor(x / every)] ?? 0;
  }

  draw(context, frame, picture) {
    if (this.levels) this.view.show(context); else this.view.draw(context, frame, picture);
    if (!worker || this.isWaiting || Math.abs(frame - this.toldAt) < REDRAW_EVERY_FRAMES) return;
    worker.postMessage({ number: this.number, frame, orders: this.orders, spare: this.spare }, this.spare ? [this.spare] : []);
    Object.assign(this, { orders: [], ticks: 0, toldAt: frame, isWaiting: true, spare: null });
  }

  /** The other thread's picture: the page stops working the surface out as soon as that one is not behind any more. */
  receive({ number, pixels, box: { left, top, right, bottom }, levels }) {
    if (number !== this.number) return;
    this.isWaiting = false;
    this.spare = pixels;
    if (!this.levels && this.ticks > CAUGHT_UP_TICKS) return;
    if (!this.levels) this.waves = null;
    this.levels = levels;
    this.view.context.putImageData(new ImageData(new Uint8ClampedArray(pixels, 0, (right - left) * (bottom - top) * 4), right - left), left, top);
  }
}
