// Engine patch 57-elements: how wet the floor is, and the mud that bare earth or sand turns to.
//
// Every bit of water that reaches the floor soaks it, a wave (Surf) all it runs over; it dries by itself, sooner under Fire, and as the
// weather has it (weather.js). Wet grass is hard to light (blaze.js). Bare soil (PB_FLOORS.soil where nothing grows) that has drunk
// enough is mud: whoever wades through it is slower, the more of it there is, and leaves footprints until it has dried. Flying Pokémon
// and those that float do not touch it, Water and Ground types are at home in it. Ice makes it hard again. The rules are the same in every view; the 2D and the 2.5D view draw it.

const PB_SOAK = {
  /** The floor is counted in squares of this side, battle units. */
  square: 8,
  /** Water of this radius soaks it through (1) where it lands; the most it can take. */
  full: 50,
  most: 1.15,
  /** What goes again each tick, and what Fire drives out beside what Water of its size brings. */
  dries: 0.001,
  fire: 2,
  /** Mud from this wetness on; this much more and it is as deep as it gets. */
  mudFrom: 0.3,
  mudDeep: 0.5,
  /** In the deepest mud a Pokémon walks so much slower. */
  slows: 0.3,
  /** Wet through, grass takes so many times more fire to light. */
  shields: 3,
};
const PB_MUD_LOOK = {
  /** It is drawn in tiles of this side, battle units; so many are painted anew each tick. */
  tile: 96,
  paints: 2,
  /** A footprint: from each step this long, battle units; it lasts so long, ticks; so many are kept. */
  step: 13,
  printLasts: 420,
  prints: 90,
};
/** Its colours, on earth and on sand: the rim that is only damp, then what lies in shadow, the mud itself (shallow, deep) and what the light catches. */
const PB_MUD_COLORS = [
  {
    damp: [52, 34, 18, 0.24],
    dark: [34, 20, 10, 0.72],
    shallow: [78, 51, 28, 0.5],
    deep: [60, 38, 21, 0.64],
    light: [116, 84, 54, 0.62],
    wet: [196, 176, 150, 0.6],
  },
  {
    damp: [120, 88, 48, 0.26],
    dark: [104, 76, 46, 0.6],
    shallow: [146, 112, 70, 0.5],
    deep: [128, 97, 60, 0.62],
    light: [180, 148, 102, 0.6],
    wet: [232, 220, 196, 0.6],
  },
].map((colors) => Object.fromEntries(Object.entries(colors).map(([name, color]) => [name, pbPacked(color)])));
/** Where the bare floor is sand: beaches, and Royale's island by its tiles. */
const PB_SANDS = new Set(['sootoisle', 'shamouti', 'sootorim', 'lumiconf']);
const pbIsSand = ({ theme, island }, x, y) =>
  island ? island.world.at(Math.floor(x / 16), Math.floor(y / 16)) === 's' : PB_SANDS.has(theme);
const PB_MUD_DROPS = [
  [0, [104, 72, 44], 1],
  [1, [66, 42, 24], 0.8],
];

/** The lumps and dents of mud, on a tile that repeats: at: how high each spot lies, 0..255; light: how much it faces the light, 0..255. Made with the water's tiles. */
PB_FLOOD_TILES.mud = () => {
  const wide = 256,
    high = 128,
    // prettier-ignore
    lumps = pbBumps(wide, high, [[60, 34, 18, 0.7], [420, 11, 6, 0.55], [1500, 4, 2.4, 0.3]], 200),
    heightAt = (x, y) => lumps[(y & (high - 1)) * wide + (x & (wide - 1))];
  const light = lumps.map((_, i) => {
    const [x, y] = [i % wide, Math.floor(i / wide)];
    return heightAt(x + 1, y + 1) - heightAt(x - 1, y - 1);
  });
  return { wide, high, at: pbRanked(lumps), light: pbRanked(light) };
};

/** How wet the floor of a battle is. */
class PbSoak {
  /** @param {object} b the engine's battle */
  constructor(b) {
    Object.assign(this, {
      b,
      wide: Math.ceil(b.W / PB_SOAK.square),
      cells: new Map(),
      tiles: new Map(),
      prints: [],
      steps: new Map(),
      width: b.W,
      clock: new PbDryClock(b, 'soil'),
    });
    this.visual = b.visual({
      layer: 'ground',
      owner: 'arena',
      draw: (ctx) => b.pbIs3DView === true || this.draw(ctx),
      update: () => this.tick(),
    });
  }

  /** How wet a spot is, 0 dry .. 1 wet through. */
  at(x, y) {
    const { square } = PB_SOAK;
    return this.of(Math.floor(y / square) * this.wide + Math.floor(x / square));
  }

  of(key) {
    const cell = this.cells.get(key);
    return cell ? Math.max(0, cell.wet - PB_SOAK.dries * (this.b.tick - cell.at - this.clock.since(cell.at))) : 0;
  }

  /** Changes how wet the floor is round a spot, by `much` in its middle and less further out. */
  soak(x, y, radius, much) {
    const { square } = PB_SOAK,
      reach = radius + square / 2;
    for (let row = Math.floor((y - reach) / square); row <= (y + reach) / square; row++)
      for (let column = Math.floor((x - reach) / square); column <= (x + reach) / square; column++) {
        const out = Math.hypot((column + 0.5) * square - x, ((row + 0.5) * square - y) / 0.8) / reach;
        if (out <= 1) this.add(column, row, much * (1 - 0.7 * out));
      }
  }

  add(column, row, much) {
    const { b, wide, cells, tiles } = this,
      { square, most } = PB_SOAK,
      x = (column + 0.5) * square,
      y = (row + 0.5) * square;
    if (x < 0 || y < 0 || x > b.W || y > b.H) return;
    const key = row * wide + column,
      wet = Math.max(0, Math.min(most, this.of(key) + much));
    let cell = cells.get(key);
    if (!cell) {
      if (much <= 0) return;
      cells.set(key, (cell = { isSoil: pbFloorAt(b, x, y) === PB_FLOORS.soil && !pbGrowsAt(b, x, y), isSand: pbIsSand(b, x, y) }));
    }
    Object.assign(cell, { wet, at: b.tick });
    if (!cell.isSoil) return;
    const side = PB_MUD_LOOK.tile,
      [tx, ty] = [Math.floor(x / side), Math.floor(y / side)],
      name = `${tx},${ty}`;
    if (!tiles.has(name)) tiles.set(name, { tx, ty, canvas: null });
  }

  /** A wave has run over a stretch, from `from` to `to` along its way: it is wet through. */
  flood({ ox, oy, ux, uy, nx, ny, half }, from, to) {
    const { square } = PB_SOAK,
      step = square * 0.7;
    for (let along = from; along <= to; along += step)
      for (let across = -half; across <= half; across += step) {
        const [column, row] = [ox + ux * along + nx * across, oy + uy * along + ny * across].map((v) => Math.floor(v / square));
        this.add(column, row, Math.max(0, 1 - this.of(row * this.wide + column)));
      }
  }

  /** How deep the mud is at a spot, 0..1. */
  mudAt(x, y) {
    const { square, mudFrom, mudDeep } = PB_SOAK,
      key = Math.floor(y / square) * this.wide + Math.floor(x / square);
    return this.cells.get(key)?.isSoil ? Math.max(0, Math.min(1, (this.of(key) - mudFrom) / mudDeep)) : 0;
  }

  /** Every tick: who wades through the mud leaves its prints; the picture follows. Returns whether all is dry. */
  tick() {
    const { b, cells, prints, visual } = this;
    if (b.W !== this.width) return this.end(); // (the arena has turned)
    if (b.visuals[0] !== visual) {
      // it is drawn first, under the water that lies on the floor; moved here, in its own turn, the engine's loop skips and repeats none
      b.visuals.splice(b.visuals.indexOf(visual), 1);
      b.visuals.unshift(visual);
    }
    if (b.tick % 60 === 0) for (const key of cells.keys()) if (!this.of(key)) cells.delete(key);
    if (!cells.size && !prints.length) return this.end();
    for (const f of b.fighters) if (f && aAt(f)) this.tread(f);
    while (prints.length && (prints.length > PB_MUD_LOOK.prints || b.tick - prints[0].at > PB_MUD_LOOK.printLasts)) prints.shift();
    if (b.pbIs3DView !== true) this.paintNext();
    return false;
  }

  end() {
    this.b.pbSoak = null;
    return true;
  }

  tread(f) {
    const { b, steps, prints } = this,
      last = steps.get(f),
      dx = f.x - (last?.x ?? f.x),
      dy = f.y - (last?.y ?? f.y);
    if (last && Math.hypot(dx, dy) < PB_MUD_LOOK.step) return;
    const side = -(last?.side || 1),
      deep = this.mudAt(f.x, f.y);
    steps.set(f, { x: f.x, y: f.y, side });
    if (!last || !deep) return;
    const angle = Math.atan2(dy, dx),
      strays = (k) => pbCellHash(b.tick, Math.round(f.x), k) - 0.5; // (no two steps alike)
    prints.push({
      x: f.x - Math.sin(angle) * f.radius * 0.4 * side + 3 * strays(1),
      y: f.y + Math.cos(angle) * f.radius * 0.3 * side + 3 * strays(2),
      size: Math.max(1.5, Math.min(7, f.radius * 0.2)) * (1 + 0.3 * strays(3)),
      deep,
      at: b.tick,
    });
    for (let n = 0; n < 1 + 3 * deep; n++) {
      const chance = (k) => pbCellHash(n, b.tick, k + Math.round(f.x));
      b.fx.add({
        x: f.x + 8 * (chance(1) - 0.5),
        y: f.y,
        z: 1,
        vx: 1.4 * (chance(2) - 0.5),
        vy: 0.6 * (chance(3) - 0.5),
        vz: 0.7 + chance(4),
        grav: 0.16,
        life: 16,
        size: 1.6,
        stops: PB_MUD_DROPS,
        add: false,
      });
    }
  }

  /** Paints the next few tiles. */
  paintNext() {
    const names = [...this.tiles.keys()];
    for (let n = 0; n < Math.min(PB_MUD_LOOK.paints, names.length); n++) {
      const name = names[(this.b.tick * PB_MUD_LOOK.paints + n) % names.length];
      if (!this.paint(this.tiles.get(name))) this.tiles.delete(name);
    }
  }

  /** Paints a tile as wet as its floor is now. Returns whether there is anything on it. */
  paint(tile) {
    const { tile: size } = PB_MUD_LOOK,
      { square, mudFrom, mudDeep } = PB_SOAK,
      { wide, cells } = this,
      lumps = (pbFloodTiles.mud ||= PB_FLOOD_TILES.mud());
    tile.canvas ||= Object.assign(document.createElement('canvas'), { width: size, height: size });
    const ctx = tile.canvas.getContext('2d'),
      image = ctx.createImageData(size, size),
      pixels = new Uint32Array(image.data.buffer),
      [left, top] = [tile.tx * size, tile.ty * size];
    // the wetness of the squares it covers, and of those round them (0 where there is no bare soil): between their middles it is evened out
    const across = size / square + 2,
      [column0, row0] = [left / square - 1, top / square - 1],
      keys = Array.from({ length: across * across }, (_, i) => (row0 + Math.floor(i / across)) * wide + column0 + (i % across)),
      palettes = keys.map((key) => PB_MUD_COLORS[cells.get(key)?.isSand ? 1 : 0]),
      wets = keys.map((key, i) =>
        column0 + (i % across) >= 0 && column0 + (i % across) < wide && cells.get(key)?.isSoil ? this.of(key) : 0,
      );
    let isWet = false;
    for (let py = 0, n = 0; py < size; py++) {
      const cy = py / square + 0.5,
        row = Math.floor(cy),
        v = cy - row;
      for (let px = 0; px < size; px++, n++) {
        const cx = px / square + 0.5,
          column = Math.floor(cx),
          u = cx - column,
          i = row * across + column,
          wet = (wets[i] * (1 - u) + wets[i + 1] * u) * (1 - v) + (wets[i + across] * (1 - u) + wets[i + across + 1] * u) * v;
        if (wet <= 0.02) continue;
        isWet = true;
        const C = palettes[i + (u > 0.5) + (v > 0.5) * across],
          lump = ((top + py) & (lumps.high - 1)) * lumps.wide + ((left + px) & (lumps.wide - 1)),
          low = 1 - lumps.at[lump] / 256,
          light = lumps.light[lump],
          deep = (wet - mudFrom) / mudDeep + 0.7 * (low - 0.6); // (it lies in the dents first, and dries from their edges)
        if (deep <= 0) pixels[n] = deep > -0.3 ? C.damp : 0;
        else if (light < 34) pixels[n] = C.dark;
        else if (light > 250 && deep > 0.45) pixels[n] = C.wet;
        else if (light > 214) pixels[n] = C.light;
        else pixels[n] = deep > 0.5 ? C.deep : C.shallow;
      }
    }
    ctx.putImageData(image, 0, 0);
    return isWet;
  }

  draw(ctx) {
    const { b, tiles, prints } = this,
      side = PB_MUD_LOOK.tile;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    for (const { tx, ty, canvas } of tiles.values()) if (canvas) ctx.drawImage(canvas, tx * side, ty * side);
    for (const { x, y, size, deep, at } of prints) {
      // the hole its foot has left, dark, and the mud pushed up before it
      const fades = Math.min(1, (PB_MUD_LOOK.printLasts - (b.tick - at)) / 90),
        high = Math.max(1, Math.round(size * 0.5));
      ctx.globalAlpha = fades * (0.3 + 0.35 * deep);
      for (let row = -high; row <= high + 1; row++) {
        const wide = Math.round(size * Math.sqrt(1 - (Math.min(high, Math.abs(row)) / (high + 0.6)) ** 2));
        ctx.fillStyle = row > high ? 'rgb(146, 112, 78)' : 'rgb(26, 15, 8)';
        ctx.fillRect(Math.round(x) - wide, Math.round(y) + row, 2 * wide, 1);
      }
    }
    ctx.restore();
  }
}

/** Water, Fire or Ice reaches the floor round a spot (pbReachGround). */
function pbSoakFloor(b, x, y, radius, type, part) {
  if (type !== 'water')
    return void (b.pbSoak && b.pbSoak.soak(x, y, radius, type === 'ice' ? -PB_SOAK.most : (-PB_SOAK.fire * radius * part) / PB_SOAK.full));
  (b.pbSoak ||= new PbSoak(b)).soak(x, y, radius, (radius * part) / PB_SOAK.full);
}

/** A wave's front has come to `to`, and was at `from` the tick before. */
function pbSoakBehind(b, way, from, to) {
  (b.pbSoak ||= new PbSoak(b)).flood(way, from, to);
}

/** How fast a Pokémon can walk where it is, 1 on firm ground. */
function pbMudSlows(f) {
  const { pbSoak } = f.b || {};
  if (!pbSoak || !aAt(f) || f.types.includes('water') || f.types.includes('ground')) return 1;
  return 1 - PB_SOAK.slows * pbSoak.mudAt(f.x, f.y);
}
