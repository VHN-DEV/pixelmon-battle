// The building kit of the arenas in table.js: makeScene makes the stage an arena is built on, and terrain, scatter, walls,
// bowl, sea, sign, plateau, stars, motes and the props (P) add to it. x runs west to east and z north to south; the floor is
// (0, 0) to (W, H) and the overview camera looks at it from the south.

import * as THREE from '/vendor/three/three.bundle.js';
import { Blocks, Terrain, Shapes, smoothGround, ground, skyDome, rngOf, noise2, outside, mix, crowdWave } from '/view3d/arenas/kit.js';
/**
 * The stage of an arena, from the build options (see index.js). Besides the options it holds R (a random sequence from seed),
 * B (boxes), G (glowing boxes), D (shapes), DG (glowing shapes), DC (shapes without fog, for clouds), ticks (functions run each
 * frame) and heightAt(x, z) (the ground height; terrain() sets it). sky(top, horizon), ground(color, y, tex), out(x, z) (how far a
 * point is from the floor) and ring(angle, distance) (a point that far from the floor) help build it; sky and ground return the
 * stage. finish() ends it and returns the arena: margin and room are [north, east, south, west] (one number for all four);
 * margin is how far the floor texture reaches past the floor, room keeps the camera inside the floor grown by it, patch lists
 * [x, y, width, height, dx, dy] rectangles of the floor texture to redraw from dx, dy away, and fog is [near, far] with
 * fogColour (the horizon colour of the sky by default).
 */
function makeScene(options) {
  const { scene: scene, W: width, H: depth, seed: seed } = options,
    stage = {
      ...options,
      R: rngOf(seed * 131 + 9),
      B: new Blocks(scene, 16e3),
      G: new Blocks(scene, 3e3, {
        fog: false,
      }),
      ticks: [],
      heightAt: () => 0,
      skyObj: null,
    };
  return (
    (stage.D = new Shapes(scene)),
    (stage.DG = new Shapes(scene, {
      glow: true,
      fog: false,
    })),
    (stage.DC = new Shapes(scene, {
      fog: false,
    })),
    (stage.sky = (top, horizon) => ((stage.skyObj = skyDome(scene, top, horizon)), (stage.horizon = horizon), stage)),
    (stage.ground = (color, y = -0.5, tex) => ((stage.groundMesh = ground(scene, color, y, 12e3, tex)), stage)),
    (stage.out = (x, z) => outside(width, depth, x, z)),
    (stage.ring = (angle, distance) => [
      width / 2 + Math.cos(angle) * (width / 2 + distance),
      depth / 2 + Math.sin(angle) * (depth / 2 + distance),
    ]),
    (stage.finish = ({ margin = 22, fog = [900, 3600], fogColour: fogColour, room = null, patch = null }) => {
      (stage.B.done(), stage.G.done(), stage.D.done(), stage.DG.done(), stage.DC.done());
      const fourSides = (value) => (Array.isArray(value) ? value : [value, value, value, value]);
      return {
        patch: patch,
        margin: fourSides(margin),
        fog: [fogColour ?? stage.horizon ?? 13625083, fog[0], fog[1]],
        room: room == null ? null : fourSides(room),
        update(frame, camera) {
          stage.skyObj?.follow(camera);
          for (const tick of stage.ticks) tick(frame, camera);
        },
      };
    }),
    stage
  );
}
/**
 * Hills around the floor. opts: start (flat distance, 120), slope (0.4), north, south and sides (how much each side rises),
 * bumps, peak, lift, max, step (height steps), cell, range (how far the hills go), skip(x, z) (keep a spot flat) and the
 * colours low, high (at height full) and rock. With smooth (true for grass, 'rock' for stone) smoothGround draws them, keeping
 * the stepped height as stage.stepHeightAt and the drawn height as stage.heightAt; without it they are block columns.
 */
function terrain(stage, opts) {
  const { W: width, H: depth, seed: seed } = stage,
    bumpNoise = noise2(seed + 11, opts.grain || 150),
    peakNoise = noise2(seed + 23, 420),
    cell = opts.cell || 28,
    step = opts.step || 14,
    extent = opts.range || 1300,
    weights = {
      north: opts.north ?? 1,
      south: opts.south ?? 0.3,
      sides: opts.sides ?? 0.8,
    };
  if (
    ((stage.heightAt = (x, z) => {
      if (opts.skip?.(x, z)) return 0;
      const beyond = stage.out(x, z) - (opts.start ?? 120);
      if (beyond <= 0) return 0;
      const outX = Math.max(-x, x - width, 0),
        outNorth = Math.max(-z, 0),
        outSouth = Math.max(z - depth, 0),
        outTotal = outX + outNorth + outSouth + 1e-6,
        weight = (outX * weights.sides + outNorth * weights.north + outSouth * weights.south) / outTotal;
      let height =
        beyond * (opts.slope ?? 0.4) * weight * (1 - (opts.bumps ?? 0.5) + bumpNoise(x, z) * (opts.bumps ?? 0.5) * 2) +
        Math.max(0, peakNoise(x, z) - 0.5) * Math.min(1, beyond / 500) * (opts.peak ?? 0) * weight +
        (opts.lift ?? 0) * Math.min(1, beyond / 30);
      return Math.max(0, Math.min(opts.max ?? 2e3, Math.round(height / step) * step));
    }),
    opts.smooth)
  ) {
    const rocky = opts.smooth === 'rock',
      surface = smoothGround(stage.scene, {
        heightAt: stage.heightAt,
        x0: -extent,
        x1: width + extent,
        z0: -extent - 200,
        z1: depth + extent * 0.7,
        cell: opts.smoothCell || (rocky ? Math.max(18, cell * 0.75) : 22),
        low: opts.low,
        high: opts.high,
        full: opts.full || 260,
        rock: opts.rock ?? null,
        bump: opts.bump ?? (rocky ? 16 : 6),
        flat: rocky,
        tex: rocky ? 'stone' : 'grass',
      });
    return ((stage.stepHeightAt = stage.heightAt), (stage.heightAt = surface.surfaceAt), stage);
  }
  const columns = new Terrain(stage.scene);
  for (let z = -extent - 200; z <= depth + extent * 0.7; z += cell)
    for (let x = -extent; x <= width + extent; x += cell) {
      const height = stage.heightAt(x, z);
      height <= 0 ||
        columns.add(
          x,
          opts.base ?? 0,
          z,
          cell,
          height - (opts.base ?? 0),
          cell,
          mix(opts.low, opts.high, Math.min(1, height / (opts.full || 260))),
        );
    }
  return (columns.done(), stage);
}
/**
 * Calls place(x, z, y, rng) for opts.count random spots around the floor: angle from a0 to a1, distance from d0 to d1, y the
 * lowest ground near the spot. Spots too close to the floor, south of it (with noSouth) or higher than maxY are skipped; it
 * gives up after count × 8 tries.
 */
function scatter(stage, opts, place) {
  const rng = stage.R;
  for (let placed = 0, tries = 0; placed < opts.count && tries < opts.count * 8; tries++) {
    const [x, z] = stage.ring(rng.range(opts.a0 ?? 0, opts.a1 ?? Math.PI * 2), rng.range(opts.d0, opts.d1));
    if (stage.out(x, z) < opts.d0 * 0.8 || (opts.noSouth && z > stage.H + 20)) continue;
    const y = Math.min(
      stage.heightAt(x, z),
      stage.heightAt(x - 10, z),
      stage.heightAt(x + 10, z),
      stage.heightAt(x, z - 10),
      stage.heightAt(x, z + 10),
    );
    (opts.maxY != null && y > opts.maxY) || (place(x, z, y, rng), placed++);
  }
  return stage;
}
// The props: each adds shapes to the stage at a spot. Most take (stage, x, y, z, ...), y being the ground height there; flowers
// takes (x, z, y), building, lattice and pagoda take x and z, fence takes x0, x1 and z, and spire, stalactite and slab (added
// below with Object.assign) take a random sequence second.
const props = {
  boulder(stage, x, y, z, size, color, snowColor, turn = 0) {
    (stage.D.shadow(x, y, z, size * 0.75, size * 0.65),
      stage.D.add('rock', x, y - size * 0.12, z, size * 1.1, size * 0.8, size * 0.95, color, turn),
      snowColor != null && stage.D.add('blob', x, y + size * 0.5, z, size * 0.85, size * 0.28, size * 0.75, snowColor, turn));
  },
  pine(stage, x, y, z, scale, color, snowColor) {
    stage.D.add('taper', x, y, z, 4 * scale, 12 * scale, 4 * scale, 5916214);
    for (let tier = 0; tier < 3; tier++) {
      const radius = (22 - tier * 6) * scale,
        tierY = y + (7 + tier * 8) * scale;
      (stage.D.add('cone', x, tierY, z, radius, 13 * scale, radius, mix(color, 0, tier * 0.06), 0.3 * tier),
        snowColor != null && stage.D.add('cone', x, tierY + 6 * scale, z, radius * 0.62, 7 * scale, radius * 0.62, snowColor, 0.3 * tier));
    }
  },
  tree(stage, x, y, z, scale, colors, trunkColor = 7031346) {
    const rng = stage.R,
      turn = rng.range(0, 1),
      offsetX = rng.range(-4, 4) * scale,
      offsetZ = rng.range(-4, 4) * scale,
      upperTurn = rng.range(0, 1),
      leafColor = colors[0],
      upperLeafColor = colors[1] ?? colors[0],
      far = Math.hypot(x - stage.W / 2, z - stage.H / 2) > 520,
      midLeafColor = mix(leafColor, upperLeafColor, 0.5),
      darkLeafColor = mix(leafColor, 0, 0.18);
    if (
      (stage.D.add('taper', x, y, z, 4.2 * scale, 15 * scale, 4.2 * scale, trunkColor, turn),
      stage.D.shadow(x, y, z, 15 * scale, 13 * scale),
      stage.D.add('blob', x, y + 10 * scale, z, 24 * scale, 18 * scale, 24 * scale, leafColor, turn),
      stage.D.add('blob', x + offsetX, y + 20 * scale, z + offsetZ, 17 * scale, 14 * scale, 17 * scale, upperLeafColor, upperTurn),
      !far)
    ) {
      for (let i = 0; i < 3; i++) {
        const angle = turn * 6 + i * 2.1,
          reach = 9 * scale;
        stage.D.add(
          'blob',
          x + Math.cos(angle) * reach,
          y + (12 + i * 3) * scale,
          z + Math.sin(angle) * reach,
          13 * scale,
          10 * scale,
          13 * scale,
          i ? midLeafColor : darkLeafColor,
          upperTurn + i,
        );
      }
      for (let i = 0; i < 2; i++) {
        const angle = upperTurn * 6 + i * 3.1;
        stage.D.add(
          'taper',
          x + Math.cos(angle) * 2 * scale,
          y + 7 * scale,
          z + Math.sin(angle) * 2 * scale,
          1.6 * scale,
          9 * scale,
          1.6 * scale,
          trunkColor,
          angle,
          Math.sin(angle) * 0.7,
          -Math.cos(angle) * 0.7,
        );
      }
    }
  },
  bush(stage, x, y, z, scale, color) {
    stage.D.shadow(x, y, z, 10 * scale, 8 * scale);
    for (let i = 0; i < 3; i++) {
      const angle = x * 0.13 + i * 2.1;
      stage.D.add(
        'bush',
        x + Math.cos(angle) * 4 * scale,
        y - 1,
        z + Math.sin(angle) * 3 * scale,
        (11 - i * 2) * scale,
        (8 - i) * scale,
        (10 - i * 2) * scale,
        mix(color, 16777215, i * 0.06),
        angle,
      );
    }
  },
  flowers(stage, x, z, y, scale, colors) {
    for (let i = 0; i < 7; i++) {
      const angle = x * 0.37 + i * 0.9,
        reach = (2 + ((i * 13) % 7)) * scale,
        budX = x + Math.cos(angle) * reach,
        budZ = z + Math.sin(angle) * reach;
      stage.D.add('bud', budX, y + 0.6 * scale, budZ, 1.9 * scale, 1.5 * scale, 1.9 * scale, colors[i % colors.length], angle);
    }
  },
  palm(stage, x, y, z, scale) {
    const rng = stage.R,
      lean = rng.range(-0.12, 0.12);
    for (let i = 0; i < 5; i++)
      stage.D.add(
        'taper',
        x + i * lean * 6 * scale,
        y + i * 7 * scale,
        z,
        (4.4 - i * 0.3) * scale,
        7.6 * scale,
        (4.4 - i * 0.3) * scale,
        i % 2 ? 9071172 : 10254928,
      );
    const topX = x + 5 * lean * 6 * scale,
      topY = y + 35 * scale;
    for (let i = 0; i < 7; i++) {
      const angle = (i / 7) * Math.PI * 2;
      stage.D.add(
        'slab',
        topX + Math.cos(angle) * 9 * scale,
        topY - 3 * scale,
        z + Math.sin(angle) * 9 * scale,
        20 * scale,
        1.6 * scale,
        6 * scale,
        i % 2 ? 4102726 : 4894290,
        -angle,
        0,
        0.35,
      );
    }
    stage.D.add('ball', topX, topY - 3 * scale, z, 6 * scale, 5 * scale, 6 * scale, 6965802);
  },
  crystal(stage, x, y, z, scale, color) {
    const rng = stage.R,
      slopeX = (stage.heightAt(x + 8, z) - stage.heightAt(x - 8, z)) / 16,
      slopeZ = (stage.heightAt(x, z + 8) - stage.heightAt(x, z - 8)) / 16,
      steepness = Math.min(2, Math.hypot(slopeX, slopeZ)),
      onSlope = steepness > 0.45;
    let lowest = y;
    for (let i = 0; i < 3; i++) {
      const gemX = x + rng.range(-5, 5) * scale,
        gemZ = z + rng.range(-5, 5) * scale,
        length = rng.range(18, 40) * scale * (1 - i * 0.22),
        gemY = Math.min(y, stage.heightAt(gemX, gemZ));
      lowest = Math.min(lowest, gemY);
      const turn = rng.range(0, 3),
        tiltX = rng.range(-0.25, 0.25),
        tiltZ = rng.range(-0.25, 0.25);
      if (!onSlope) {
        stage.DG.add(
          'gem',
          gemX,
          gemY - length / 6,
          gemZ,
          (6 - i) * scale,
          length,
          (6 - i) * scale,
          i ? mix(color, 16777215, 0.35) : color,
          turn,
          tiltX,
          tiltZ,
        );
        continue;
      }
      stage.DG.add(
        'gem',
        gemX,
        gemY - length / 6 - steepness * 5 * scale,
        gemZ,
        (6 - i) * scale,
        length,
        (6 - i) * scale,
        i ? mix(color, 16777215, 0.35) : color,
        0,
        Math.atan(-slopeZ * 0.6) + tiltX * 0.6,
        Math.atan(slopeX * 0.6) + tiltZ * 0.6,
      );
    }
    const sinkScale = onSlope ? 1 + steepness * 0.9 : 1;
    (stage.D.add('rock', x, lowest - 3 * sinkScale, z, 16 * scale, 7 * scale * sinkScale, 14 * scale, 3025466, x * 0.01),
      stage.D.add(
        'rock',
        x + 3 * scale,
        lowest - 3 * sinkScale,
        z - 2 * scale,
        10 * scale,
        10 * scale * sinkScale,
        9 * scale,
        3814728,
        z * 0.013,
      ));
  },
  pillar(stage, x, y, z, height, radius, color, broken = false, extras = {}) {
    (stage.D.shadow(x, y, z, radius * 1.4),
      extras.moss &&
        (stage.D.add('bush', x - radius * 0.5, y - 1, z + radius * 0.6, radius * 1.3, radius * 0.35, radius * 0.9, extras.moss),
        stage.D.add(
          'bush',
          x + radius * 0.7,
          y - 1,
          z - radius * 0.2,
          radius * 0.8,
          radius * 0.25,
          radius * 0.7,
          mix(extras.moss, 0, 0.2),
        )),
      !broken && extras.snow && stage.D.add('slab', x, y + 10 + height, z, radius * 1.5, 1.6, radius * 1.5, extras.snow),
      broken &&
        extras.snow &&
        stage.D.add('blob', x, y + 2 + height + radius * 0.45, z, radius * 0.9, radius * 0.3, radius * 0.9, extras.snow),
      stage.D.add('box', x, y, z, radius * 1.6, 4, radius * 1.6, mix(color, 0, 0.12)),
      stage.D.add('cyl', x, y + 3.5, z, radius * 1.35, 2, radius * 1.35, mix(color, 0, 0.05)),
      stage.D.add('flute', x, y + 5, z, radius * 1.1, height - 1, radius * 1.1, color),
      broken
        ? (stage.D.add('rock', x, y + 2 + height, z, radius * 1.15, radius * 0.7, radius * 1.15, color, 0.5),
          stage.D.add('rock', x + radius * 0.9, y, z + radius * 0.5, radius * 0.8, radius * 0.55, radius * 0.7, mix(color, 0, 0.08), 1.3))
        : (stage.D.add('cyl', x, y + 4 + height, z, radius * 1.35, 2, radius * 1.35, color),
          stage.D.add('box', x, y + 6 + height, z, radius * 1.6, 4, radius * 1.6, mix(color, 16777215, 0.12))));
  },
  house(stage, x, y, z, width, depth, height, wallColor, roofColor, turn = 0) {
    stage.D.shadow(x, y, z, width * 0.75, depth * 0.8);
    const cos = Math.cos(turn),
      sin = Math.sin(turn),
      toWorld = (along, across) => [x + along * cos + across * sin, z - along * sin + across * cos];
    (stage.D.add('slab', x, y, z, width, height, depth, wallColor, turn),
      stage.D.add('slab', x, y - 1, z, width + 3, 4, depth + 3, mix(wallColor, 0, 0.25), turn),
      stage.D.add('gable', x, y + height, z, width * 1.12, height * 0.6, depth * 1.18, roofColor, turn));
    const [doorX, doorZ] = toWorld(0, depth / 2 + 0.3);
    stage.D.add('slab', doorX, y, doorZ, width * 0.16, height * 0.55, 1.2, 5913124, turn);
    for (const offset of [-0.3, 0.3]) {
      const [windowX, windowZ] = toWorld(offset * width, depth / 2 + 0.3);
      stage.DG.add('slab', windowX, y + height * 0.42, windowZ, width * 0.14, height * 0.22, 1, 12575999, turn);
    }
    const [chimneyX, chimneyZ] = toWorld(width * 0.28, -depth * 0.12);
    stage.D.add('slab', chimneyX, y + height, chimneyZ, width * 0.1, height * 0.75, width * 0.1, mix(wallColor, 0, 0.3), turn);
  },
  building(stage, x, z, width, depth, height, color, windowColor = 16771496, y = 0) {
    (stage.D.add('slab', x, y, z, width, height, depth, color),
      stage.D.add('slab', x, y + height, z, width + 3, 3, depth + 3, mix(color, 0, 0.25)));
    const rng = stage.R,
      floors = Math.floor(height / 22),
      columnsX = Math.max(1, Math.floor(width / 16)),
      columnsZ = Math.max(1, Math.floor(depth / 16));
    for (let floor = 0; floor < floors; floor++) {
      for (let column = 0; column < columnsX; column++)
        rng.chance(0.6) &&
          stage.G.add(
            x - width / 2 + (column + 0.5) * (width / columnsX),
            y + 10 + floor * 22,
            z + depth / 2 + 0.6,
            7,
            10,
            1.2,
            windowColor,
          );
      for (let column = 0; column < columnsZ; column++)
        rng.chance(0.6) &&
          (stage.G.add(
            x - width / 2 - 0.6,
            y + 10 + floor * 22,
            z - depth / 2 + (column + 0.5) * (depth / columnsZ),
            1.2,
            10,
            7,
            windowColor,
          ),
          stage.G.add(
            x + width / 2 + 0.6,
            y + 10 + floor * 22,
            z - depth / 2 + (column + 0.5) * (depth / columnsZ),
            1.2,
            10,
            7,
            windowColor,
          ));
    }
  },
  cloud(stage, x, y, z, scale, color = 16777215) {
    const rng = stage.R;
    for (let i = 0; i < 4; i++) {
      const puffX = x + rng.range(-40, 40) * scale,
        puffY = y + rng.range(-5, 5) * scale,
        puffZ = z + rng.range(-18, 18) * scale,
        puffWidth = rng.range(40, 80) * scale,
        puffHeight = rng.range(12, 20) * scale,
        puffDepth = rng.range(30, 50) * scale;
      stage.DC.add('blob', puffX, puffY - puffHeight * 0.3, puffZ, puffWidth, puffHeight * 1.6, puffDepth, color);
    }
  },
  floater(stage, x, y, z, scale, color) {
    const rng = stage.R,
      turn = rng.range(0, 3);
    (stage.D.add(
      'rock',
      x,
      y - 4 * scale,
      z,
      64 * scale,
      18 * scale,
      48 * scale,
      color,
      turn,
      rng.range(-0.15, 0.15),
      rng.range(-0.15, 0.15),
    ),
      stage.D.add('crag', x, y - 4 * scale, z, 44 * scale, 32 * scale, 34 * scale, mix(color, 0, 0.3), turn, Math.PI, 0));
  },
  lamp(stage, x, y, z, height, color = 16773824) {
    (stage.D.add('cyl', x, y, z, 4, 3, 4, 2895672),
      stage.D.add('cyl', x, y, z, 2.2, height, 2.2, 2895672),
      stage.D.add('cone', x, y + height - 1, z, 7, 3, 7, 2895672, 0, Math.PI, 0),
      stage.DG.add('ball', x, y + height - 2, z, 5.5, 5.5, 5.5, color));
  },
};
/**
 * Hall walls around the floor. opts: d (how far the walls stand from the floor, [north, east, south, west]; one number leaves
 * the south open), t (thickness, 14), h (height), reach (how far south the side walls go when the south is open, 260), colour,
 * base, band (a strip at the top), southH (the height of a south wall, when the south is not open), and along the walls
 * pillars { every, w, h, colour } and windows { every, w, h, y, colour }.
 */
function walls(stage, opts) {
  const { W: width, H: depth } = stage,
    [north, east, south, west] = Array.isArray(opts.d) ? opts.d : [opts.d, opts.d, 0, opts.d],
    thickness = opts.t || 14,
    height = opts.h,
    minX = -west,
    maxX = width + east,
    minZ = -north,
    maxZ = depth + (south || opts.reach || 260),
    wall = (x, z, length, alongX, wallHeight = height) => {
      const sizeX = alongX ? length : thickness,
        sizeZ = alongX ? thickness : length;
      (stage.D.add('slab', x, 0, z, sizeX, wallHeight, sizeZ, opts.colour),
        opts.base != null && stage.D.add('slab', x, 0, z, sizeX + 2, Math.min(10, wallHeight * 0.12), sizeZ + 2, opts.base),
        opts.band != null && stage.D.add('slab', x, wallHeight, z, sizeX + 3, 6, sizeZ + 3, opts.band));
    };
  (wall((minX + maxX) / 2, minZ - thickness / 2, maxX - minX + thickness * 2, true),
    wall(minX - thickness / 2, (minZ + maxZ) / 2, maxZ - minZ, false),
    wall(maxX + thickness / 2, (minZ + maxZ) / 2, maxZ - minZ, false),
    south && opts.southH && wall((minX + maxX) / 2, maxZ + thickness / 2, maxX - minX + thickness * 2, true, opts.southH));
  const alongWalls = (every, place) => {
    for (let x = minX + every / 2; x < maxX; x += every) place(x, minZ, 0);
    for (let z = minZ + every / 2; z < maxZ; z += every) (place(minX, z, 1), place(maxX, z, 2));
  };
  if (opts.pillars) {
    const pillars = opts.pillars,
      pillarHeight = pillars.h ?? height;
    alongWalls(pillars.every, (x, z, side) =>
      props.pillar(
        stage,
        x + (side === 1 ? pillars.w : side === 2 ? -pillars.w : 0),
        0,
        z + (side === 0 ? pillars.w : 0),
        pillarHeight - 9,
        pillars.w,
        pillars.colour,
      ),
    );
  }
  if (opts.windows) {
    const windows = opts.windows;
    alongWalls(windows.every, (x, z, side) => {
      side === 0
        ? stage.G.add(x + windows.every / 2, windows.y, z + 0.8, windows.w, windows.h, 1.4, windows.colour)
        : stage.G.add(x + (side === 1 ? 0.8 : -0.8), windows.y, z + windows.every / 2, 1.4, windows.h, windows.w, windows.colour);
    });
  }
  return stage;
}
/**
 * A stadium around the floor, like stadium.js. opts: apron (gap to the floor, 112), tiers (10), south (tiers on the south
 * side, 5), depth and rise of a tier, concrete, boards [west, east], trim, wall, lights (false: none, or their colour), board
 * (scoreboard text), shirts { left, right } and fill (the share of seats taken, 0.86). Sets stage.bowlTop (the distance of the
 * back walls) and stage.bowlWall (their height).
 */
function bowl(stage, opts) {
  const { W: width, H: depth, scene: scene, R: rng } = stage,
    apron = opts.apron ?? 112,
    tiers = opts.tiers ?? 10,
    southTiers = opts.south ?? 5,
    tierDepth = opts.depth ?? 21,
    rise = opts.rise ?? 11,
    concrete = opts.concrete || [7566975, 6974838],
    [left, right] = opts.boards || [14172991, 4157404],
    trim = opts.trim ?? 15921902,
    blocks = stage.B,
    leftWall = mix(left, 1709088, 0.38),
    rightWall = mix(right, 1316906, 0.38),
    shade = 2895674;
  for (const [from, to, color] of [
    [-apron, width / 2, leftWall],
    [width / 2, width + apron, rightWall],
  ])
    for (const z of [-apron, depth + apron])
      (stage.D.add('slab', (from + to) / 2, 0, z, to - from, 15, 5, color),
        stage.D.add('slab', (from + to) / 2, 15, z, to - from, 2, 6, trim));
  (stage.D.add('slab', -apron, 0, depth / 2, 5, 15, depth + apron * 2 + 5, leftWall),
    stage.D.add('slab', width + apron, 0, depth / 2, 5, 15, depth + apron * 2 + 5, rightWall),
    stage.D.add('slab', -apron, 15, depth / 2, 6, 2, depth + apron * 2 + 6, trim),
    stage.D.add('slab', width + apron, 15, depth / 2, 6, 2, depth + apron * 2 + 6, trim));
  const seats = [];
  for (let tier = 0; tier < tiers; tier++) {
    const distance = apron + 10 + tier * tierDepth + tierDepth / 2,
      rowHeight = (tier + 1) * rise,
      color = concrete[tier % 2],
      spanX = width + distance * 2 + tierDepth,
      spanZ = depth + distance * 2 + tierDepth;
    (stage.D.add('slab', width / 2, 0, -distance, spanX, rowHeight, tierDepth, color),
      stage.D.add('slab', -distance, 0, depth / 2, tierDepth, rowHeight, spanZ, color),
      stage.D.add('slab', width + distance, 0, depth / 2, tierDepth, rowHeight, spanZ, color),
      tier < southTiers && stage.D.add('slab', width / 2, 0, depth + distance, spanX, rowHeight, tierDepth, color));
    for (let x = -distance + 8; x <= width + distance - 8; x += 9)
      (seats.push([x, rowHeight, -distance, 0, tier]), tier < southTiers && seats.push([x, rowHeight, depth + distance, Math.PI, tier]));
    for (let z = -distance + 16; z <= depth + distance - 16; z += 9)
      (seats.push([-distance, rowHeight, z, Math.PI / 2, tier]), seats.push([width + distance, rowHeight, z, -Math.PI / 2, tier]));
  }
  const outer = apron + 10 + tiers * tierDepth,
    backHeight = tiers * rise + 22,
    wallColor = opts.wall ?? 4869463;
  if (
    (stage.D.add('slab', width / 2, 0, -outer - 5, width + outer * 2 + 20, backHeight, 10, wallColor),
    stage.D.add('slab', -outer - 5, 0, depth / 2, 10, backHeight, depth + outer * 2 + 20, wallColor),
    stage.D.add('slab', width + outer + 5, 0, depth / 2, 10, backHeight, depth + outer * 2 + 20, wallColor),
    opts.lights !== false)
  )
    for (const [signX, signZ] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ]) {
      const x = width / 2 + signX * (width / 2 + outer + 30),
        z = depth / 2 + signZ * (depth / 2 + (signZ > 0 ? apron + 10 + southTiers * tierDepth : outer) + 30),
        poleHeight = signZ > 0 ? 190 : 260,
        facing = Math.atan2(width / 2 - x, depth / 2 - z);
      (stage.D.add('slab', x, 0, z, 8, poleHeight, 8, 3948360),
        stage.D.add('slab', x, poleHeight, z, 64, 30, 8, 2895670, facing),
        stage.G.add(x, poleHeight + 3, z, 56, 24, 9.5, opts.lights ?? 16776166, facing));
    }
  if (opts.board) {
    const boardY = backHeight + 8;
    (stage.D.add('slab', width / 2 - 70, 0, -outer - 5, 8, boardY, 8, 3948360),
      stage.D.add('slab', width / 2 + 70, 0, -outer - 5, 8, boardY, 8, 3948360),
      stage.D.add('slab', width / 2, boardY, -outer - 5, 220, 66, 10, 1842726),
      sign(stage, opts.board, width / 2, boardY + 4, -outer + 0.6, 208, 58, {
        left: left,
        right: right,
      }));
  }
  const skinTones = [15845797, 14263418, 11040079, 8016438],
    shirts = opts.shirts || {
      left: [left, mix(left, 16777215, 0.35), mix(left, 0, 0.2), 15921902, 15777856],
      right: [right, mix(right, 16777215, 0.35), mix(right, 0, 0.2), 15921902, 5818584],
    },
    crowd = [new Blocks(scene, seats.length * 2), new Blocks(scene, seats.length * 2)],
    fill = opts.fill ?? 0.86;
  for (const [x, y, z, facing, row] of seats) {
    if (!rng.chance(fill)) continue;
    const dim = 0.5 + 0.03 * row,
      batch = crowd[rng.chance(0.5) ? 0 : 1],
      palette = x < width / 2 ? shirts.left : shirts.right,
      jitterX = rng.range(-1.2, 1.2),
      jitterZ = rng.range(-1.2, 1.2),
      bodyHeight = rng.range(5.5, 7.5);
    (batch.add(
      x + jitterX,
      y,
      z + jitterZ,
      5.4,
      bodyHeight,
      4.2,
      mix(rng.chance(0.82) ? rng.pick(palette) : rng.pick([4475480, 14211280, 5808224, 15243840]), shade, dim),
      facing,
    ),
      batch.add(x + jitterX, y + bodyHeight, z + jitterZ, 3.6, 3.6, 3.6, mix(rng.pick(skinTones), shade, dim * 0.8), facing));
  }
  crowd.forEach((batch) => batch.done());
  const wave = crowdWave(
    crowd.map((batch) => batch.mesh),
    stage.W / 2,
    stage.H / 2,
  );
  return (
    stage.ticks.push((frame) => {
      ((crowd[0].mesh.position.y = Math.abs(Math.sin(frame * 0.07)) * 1.3),
        (crowd[1].mesh.position.y = Math.abs(Math.sin(frame * 0.07 + 1.6)) * 1.3),
        wave.tick(frame));
    }),
    (stage.bowlTop = outer),
    (stage.bowlWall = backHeight),
    stage
  );
}
/** A sea: the ground at opts.y (-1.2) in color, with opts.streaks (90) wave streaks from opts.from out that drift. */
function sea(stage, color, opts = {}) {
  stage.ground(color, opts.y ?? -1.2);
  const streaks = opts.streaks ?? 90,
    rng = stage.R,
    waves = new Blocks(stage.scene, streaks, {
      material: {
        transparent: true,
        opacity: 0.55,
      },
    });
  for (let i = 0; i < streaks; i++) {
    const [x, z] = stage.ring(rng.range(0, Math.PI * 2), rng.range(opts.from ?? 80, 1500));
    waves.add(x, (opts.y ?? -1.2) + 0.3, z, rng.range(30, 90), 0.4, rng.range(3, 6), mix(color, 16777215, rng.range(0.25, 0.5)));
  }
  return (
    waves.done(),
    stage.ticks.push((frame) => {
      ((waves.mesh.position.x = Math.sin(frame * 0.01) * 14), (waves.mesh.position.z = Math.cos(frame * 0.007) * 6));
    }),
    stage
  );
}
/**
 * A board with text, painted on a canvas, standing on (x, y, z). opts: bg, left and right (side stripes), ink, upright (no
 * italics) and turn. The font shrinks until the text fits.
 */
function sign(stage, text, x, y, z, width, height, opts = {}) {
  const canvas = document.createElement('canvas');
  ((canvas.width = 512), (canvas.height = Math.max(32, Math.round((512 * height) / width))));
  const ctx = canvas.getContext('2d'),
    hex = (color) => '#' + color.toString(16).padStart(6, '0');
  ((ctx.fillStyle = hex(opts.bg ?? 1184796)),
    ctx.fillRect(0, 0, canvas.width, canvas.height),
    opts.left != null && ((ctx.fillStyle = hex(opts.left)), ctx.fillRect(0, 0, 14, canvas.height)),
    opts.right != null && ((ctx.fillStyle = hex(opts.right)), ctx.fillRect(canvas.width - 14, 0, 14, canvas.height)),
    (ctx.fillStyle = hex(opts.ink ?? 16777215)),
    (ctx.textAlign = 'center'),
    (ctx.textBaseline = 'middle'));
  let fontSize = Math.round(canvas.height * 0.58);
  const font = () => `900 ${opts.upright ? '' : 'italic '}${fontSize}px Rubik, sans-serif`;
  for (ctx.font = font(); ctx.measureText(text).width > canvas.width * 0.88 && fontSize > 14;) ((fontSize -= 3), (ctx.font = font()));
  ctx.fillText(text, canvas.width / 2, canvas.height * 0.54);
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(width, height),
    new THREE.MeshBasicMaterial({
      map: Object.assign(new THREE.CanvasTexture(canvas), {
        colorSpace: THREE.SRGBColorSpace,
      }),
      toneMapped: false,
      fog: false,
      side: THREE.DoubleSide,
    }),
  );
  return (mesh.position.set(x, y + height / 2, z), (mesh.rotation.y = opts.turn ?? 0), stage.scene.add(mesh), mesh);
}
/**
 * The floor on a raised block. opts: d (the top reaches past the floor by [north, east, south, west], or one number), depth (how
 * far down, 200), cell (side columns, 24), top and side colours, under (how far the columns hang below it, 0.5) and hang (rock clusters
 * hanging under it).
 */
function plateau(stage, opts) {
  const { W: width, H: depth, R: rng } = stage,
    [north, east, south, west] = Array.isArray(opts.d) ? opts.d : [opts.d, opts.d, opts.d, opts.d],
    drop = opts.depth ?? 200,
    cell = opts.cell ?? 24,
    minX = -west,
    maxX = width + east,
    minZ = -north,
    maxZ = depth + south;
  stage.D.add('slab', (minX + maxX) / 2, -drop, (minZ + maxZ) / 2, maxX - minX, drop - 0.4, maxZ - minZ, opts.top);
  const column = (x, z) => {
    const length = drop + rng.range(0, drop * 0.7) * (opts.under ?? 0.5);
    stage.D.add('box', x, -length, z, cell + 3, length - 0.7 - rng.range(0, 4), cell + 3, mix(opts.side, 0, rng.range(0, 0.2)));
  };
  for (let x = minX + cell / 2; x < maxX; x += cell) (column(x, minZ + cell / 2 - 2), column(x, maxZ - cell / 2 + 2));
  for (let z = minZ + cell * 1.5; z < maxZ - cell; z += cell) (column(minX + cell / 2 - 2, z), column(maxX - cell / 2 + 2, z));
  for (let i = 0; i < (opts.hang ?? 0); i++) {
    let x = rng.range(minX + 30, maxX - 30),
      z = rng.range(minZ + 30, maxZ - 30),
      y = -drop,
      size = rng.range(40, 110);
    for (let j = 0; j < rng.int(2, 4); j++) {
      const height = rng.range(20, 50);
      (stage.D.add(
        'rock',
        x,
        y - height,
        z,
        size,
        height * 1.2,
        size * rng.range(0.7, 1),
        mix(opts.side, 0, 0.15 + j * 0.12),
        rng.range(0, 1),
      ),
        (y -= height),
        (size *= 0.62),
        (x += rng.range(-8, 8)),
        (z += rng.range(-8, 8)));
    }
  }
  return stage;
}
/** Stars on a sky sphere around the camera (not lower than the horizon). */
function stars(stage, count = 500, color = 16777215) {
  const rng = stage.R,
    positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const angle = rng.range(0, Math.PI * 2),
      elevation = Math.asin(rng.range(0.06, 1)),
      radius = 4600;
    ((positions[i * 3] = Math.cos(angle) * Math.cos(elevation) * radius),
      (positions[i * 3 + 1] = Math.sin(elevation) * radius),
      (positions[i * 3 + 2] = Math.sin(angle) * Math.cos(elevation) * radius));
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const points = new THREE.Points(
    geometry,
    new THREE.PointsMaterial({
      color: color,
      size: 2,
      sizeAttenuation: false,
      fog: false,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    }),
  );
  return (
    (points.frustumCulled = false),
    (points.renderOrder = -9),
    stage.scene.add(points),
    stage.ticks.push((frame, camera) => points.position.copy(camera.position)),
    stage
  );
}
/**
 * Floating particles. opts: count (300), top (height, 300), spread (420) or at ([x, z]: one column), colour, size, opacity, glow
 * (additive), sway (14), fall (0.55; below 0 they rise) and base (the lowest height).
 */
function motes(stage, opts = {}) {
  const count = opts.count ?? 300,
    rng = stage.R,
    { W: width, H: depth } = stage,
    top = opts.top ?? 300,
    spread = opts.spread ?? 420,
    positions = new Float32Array(count * 3),
    at = opts.at,
    particles = Array.from(
      {
        length: count,
      },
      () =>
        at
          ? [at[0] + rng.range(-3, 3), rng.range(0, top), at[1] + rng.range(-3, 3), rng.range(0.6, 1.3), rng.range(0, 6.28)]
          : [
              rng.range(-spread, width + spread),
              rng.range(0, top),
              rng.range(-spread, depth + spread),
              rng.range(0.6, 1.3),
              rng.range(0, 6.28),
            ],
    ),
    geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const points = new THREE.Points(
    geometry,
    new THREE.PointsMaterial({
      color: opts.colour ?? 16777215,
      size: opts.size ?? 3.2,
      transparent: true,
      opacity: opts.opacity ?? 0.85,
      depthWrite: false,
      fog: false,
      blending: opts.glow ? THREE.AdditiveBlending : THREE.NormalBlending,
    }),
  );
  ((points.frustumCulled = false), (points.renderOrder = 6), stage.scene.add(points));
  const sway = opts.sway ?? 14,
    fall = opts.fall ?? 0.55,
    base = opts.base ?? 0;
  return (
    stage.ticks.push((frame) => {
      for (let i = 0; i < count; i++) {
        const mote = particles[i];
        ((positions[i * 3] = mote[0] + Math.sin(frame * 0.02 + mote[4]) * sway),
          (positions[i * 3 + 1] = base + ((((mote[1] - frame * fall * mote[3]) % top) + top) % top)),
          (positions[i * 3 + 2] = mote[2] + Math.cos(frame * 0.017 + mote[4]) * sway * 0.7));
      }
      geometry.attributes.position.needsUpdate = true;
    }),
    stage
  );
}
Object.assign(props, {
  spire(stage, rng, x, y, z, height, width, color) {
    const tiltX = rng.range(-0.12, 0.12),
      tiltZ = rng.range(-0.12, 0.12),
      turn = rng.range(0, 3);
    for (let i = 0; i < 4; i++) rng.range(0.8, 1);
    (stage.D.add('crag', x, y - 3, z, width * 1.1, height * 1.08, width * 1.1, color, turn, tiltX, tiltZ),
      stage.D.add('rock', x, y - 2, z, width * 0.9, width * 0.5, width * 0.8, mix(color, 0, 0.15), turn));
  },
  stalactite(stage, rng, x, y, z, length, width, color) {
    const turn = rng.range(0, 3);
    for (let i = 0; i < 4; i++) rng.range(0.8, 1);
    stage.D.add('crag', x, y, z, width, length, width, mix(color, 0, 0.05), turn, Math.PI, 0);
  },
  slab(stage, rng, x, y, z, width, height, color, turn) {
    stage.D.add('rock', x, y - 3, z, width, height, rng.range(5, 9) * 1.4, color, turn, rng.range(-0.18, 0.18), rng.range(-0.08, 0.08));
  },
  peak(stage, x, y, z, width, height, color, snowColor, draws = 8, snowLine = 0.55) {
    const rng = stage.R;
    let turn = 0;
    for (let i = 0; i < draws; i++) (rng.range(-0.04, 0.04), rng.range(-0.04, 0.04), rng.range(0.8, 1.05), (turn += rng.range(0, 0.4)));
    stage.D.add('crag', x, y, z, width, height, width * 0.9, mix(color, snowColor, 0.12), turn);
    const snowShare = Math.min(0.9, snowLine);
    stage.D.add(
      'crag',
      x,
      y + height * snowShare - 2,
      z,
      width * (1 - snowShare) * 1.12,
      height * (1 - snowShare) + 3,
      width * 0.9 * (1 - snowShare) * 1.12,
      snowColor,
      turn,
    );
  },
  lattice(stage, x, z, height, width, color, lightColor) {
    for (let level = 0; level < 12; level++) {
      const share = level / 12,
        span = width * (1 - share * 0.8),
        y = height * share,
        levelHeight = height / 12;
      for (const [signX, signZ] of [
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ])
        stage.D.add('slab', x + (signX * span) / 2, y, z + (signZ * span) / 2, 5, levelHeight + 1, 5, color);
      for (const side of [-1, 1])
        (stage.D.add('slab', x, y + levelHeight - 3, z + (side * span) / 2, span + 5, 3, 3, color),
          stage.D.add('slab', x + (side * span) / 2, y + levelHeight - 3, z, 3, 3, span + 5, color));
    }
    (stage.G.add(x, height, z, 10, 40, 10, lightColor), stage.G.add(x, height + 40, z, 4, 30, 4, lightColor));
  },
  pagoda(stage, x, z, floors, width, wallColor, roofColor, tipColor, y = 0) {
    (stage.D.add('slab', x, y, z, width * 1.4, 8, width * 1.4, 9077880), (y += 8));
    for (let floor = 0; floor < floors; floor++) {
      const shrink = 1 - floor * 0.07,
        size = width * shrink,
        floorHeight = 18 * shrink;
      (stage.D.add('slab', x, y, z, size, floorHeight, size, wallColor),
        stage.D.add('pyramid', x, y + floorHeight - 1, z, size * 1.6, 7, size * 1.6, roofColor),
        stage.D.add('slab', x, y + floorHeight - 2, z, size * 1.5, 2, size * 1.5, mix(roofColor, 0, 0.2)),
        (y += floorHeight + 5));
    }
    stage.D.add('cyl', x, y, z, 3, 34, 3, tipColor);
    for (let i = 0; i < 5; i++) stage.D.add('cyl', x, y + 5 + i * 5, z, 10 - i, 1.6, 10 - i, tipColor);
  },
  piano(stage, x, y, z, turn = 0) {
    (stage.D.add('slab', x, y + 8, z, 34, 6, 22, 1381658, turn),
      stage.D.add('slab', x, y + 14, z, 30, 2, 20, 2236970, turn, 0, 0.3),
      stage.D.add('slab', x, y + 10, z + 11, 30, 2, 4, 15921906, turn));
    for (const legX of [-14, 14]) stage.D.add('cyl', x + legX, y, z - 8, 2.4, 9, 2.4, 1381658, turn);
    stage.D.add('cyl', x, y, z + 8, 2.4, 9, 2.4, 1381658, turn);
  },
  ring(stage, x, y, z, radius, color, thickness = 6, turn = 0) {
    stage.DG.add('torus', x, y, z, radius * 2, radius * 2, thickness * 3, color, turn);
  },
  disc(stage, x, y, z, radius, color, step = 8) {
    for (let offset = -radius + step / 2; offset < radius; offset += step) {
      const chord = 2 * Math.sqrt(Math.max(0, radius * radius - offset * offset));
      chord < step || stage.G.add(x, y + offset - step / 2, z, Math.round(chord / step) * step, step, 1.5, color);
    }
  },
  grass(stage, x, y, z, scale = 1, color = 3836468) {
    const rng = stage.R;
    for (let i = 0; i < 3; i++) {
      const tuftX = x + rng.range(-8, 8) * scale,
        tuftZ = z + rng.range(-5, 5) * scale,
        tuftWidth = rng.range(8, 16) * scale,
        tuftHeight = rng.range(4, 8) * scale,
        tuftDepth = rng.range(6, 10) * scale,
        tuftColor = mix(color, 0, rng.range(0, 0.15)),
        turn = rng.range(0, 1);
      for (let blade = 0; blade < 3; blade++)
        stage.D.add(
          'cone',
          tuftX + (blade - 1) * tuftWidth * 0.3,
          y - 0.5,
          tuftZ + (((blade * 7) % 3) - 1) * tuftDepth * 0.2,
          tuftWidth * 0.36,
          tuftHeight * (1.3 + (blade % 2) * 0.5),
          tuftWidth * 0.36,
          mix(tuftColor, 16777215, blade * 0.05),
          turn + blade,
          (blade - 1) * 0.25,
          0,
        );
    }
  },
  fence(stage, x0, x1, z, color = 11040842) {
    for (let x = x0; x <= x1; x += 14)
      (stage.D.add('cyl', x, 0, z, 3.2, 11, 3.2, mix(color, 0, 0.15)), stage.D.add('cone', x, 11, z, 3.4, 2, 3.4, mix(color, 0, 0.2)));
    (stage.D.add('slab', (x0 + x1) / 2, 4, z, x1 - x0, 2.4, 1.8, color),
      stage.D.add('slab', (x0 + x1) / 2, 8, z, x1 - x0, 2.4, 1.8, color));
  },
});
export { props as P, bowl, makeScene, motes, plateau, scatter, sea, sign, stars, terrain, walls };
