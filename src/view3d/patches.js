import * as THREE from '/vendor/three/three.bundle.js';
// A large canvas of a 3D view that a picture changes little of: the floor's puddles, some leaves in the air, a beam. Sent to the graphics
// card whole, 34 MB a picture, each of two such took a fast computer's card 7 ms and a phone's far longer. Here only the tiles go that
// something is drawn on now, or was in the last picture.

/** A tile's side, px of the canvas. */
const TILE = 256;
/** How far a drawing may reach past the box of its call, px: the tips of a line's corners, soft edges. */
const SPILL = 8;

class Patches {
  /**
   * @param {THREE.WebGLRenderer} renderer
   * @param {THREE.CanvasTexture} texture of the canvas; its rows go to the card as they are, the first one first (flipY off)
   */
  constructor(renderer, texture) {
    const { width, height } = texture.image;
    texture.flipY = false;
    Object.assign(this, { renderer, texture, context: texture.image.getContext('2d') });
    ((this.columns = Math.ceil(width / TILE)), (this.rows = Math.ceil(height / TILE)));
    // the tiles drawn on in this picture, and in the one before
    ((this.drawn = new Uint8Array(this.columns * this.rows)), (this.before = new Uint8Array(this.drawn.length)));
  }

  /** Whether nothing is drawn in this picture. */
  get isBlank() {
    return !this.drawn.includes(1);
  }

  /** A new picture begins: what the last one drew goes. Leaves the canvas without a transform. */
  begin() {
    const { context, drawn, before } = this;
    context.setTransform(1, 0, 0, 1, 0, 0);
    for (const { x, y, width, height } of this.boxesOf(drawn)) context.clearRect(x, y, width, height);
    ((this.drawn = before.fill(0)), (this.before = drawn));
  }

  /** Something is drawn in a box, px of the canvas. */
  mark(left, top, right, bottom) {
    const { columns, rows, drawn } = this,
      from = Math.max(0, Math.floor((left - SPILL) / TILE)),
      to = Math.min(columns, Math.floor((right + SPILL) / TILE) + 1),
      end = Math.min(rows, Math.floor((bottom + SPILL) / TILE) + 1);
    if (from < to)
      for (let row = Math.max(0, Math.floor((top - SPILL) / TILE)); row < end; row++)
        drawn.fill(1, row * columns + from, row * columns + to);
  }

  /** Something is drawn, and nobody can say where. */
  markAll() {
    this.drawn.fill(1);
  }

  /** Sends what has changed to the graphics card. */
  send() {
    const { renderer, texture, drawn, before } = this;
    for (const { x, y, width, height } of this.boxesOf(drawn.map((isDrawn, tile) => isDrawn | before[tile])))
      renderer.copyTextureToTexture(
        texture,
        texture,
        new THREE.Box2(new THREE.Vector2(x, y), new THREE.Vector2(x + width, y + height)),
        new THREE.Vector2(x, y),
      );
  }

  /** The tiles marked in `tiles` as few boxes, px of the canvas: runs along the rows, and the same run in the next row with it. */
  boxesOf(tiles) {
    const { columns, rows, texture } = this,
      runs = [];
    for (let row = 0; row < rows; row++)
      for (let from = 0, to; from < columns; from = to + 1) {
        for (to = from; to < columns && tiles[row * columns + to];) to++;
        if (to === from) continue;
        const above = runs.find((run) => run.from === from && run.to === to && run.end === row);
        if (above) above.end++;
        else runs.push({ from, to, top: row, end: row + 1 });
      }
    return runs.map(({ from, to, top, end }) => ({
      x: from * TILE,
      y: top * TILE,
      width: Math.min(texture.image.width, to * TILE) - from * TILE,
      height: Math.min(texture.image.height, end * TILE) - top * TILE,
    }));
  }
}
export { Patches };
