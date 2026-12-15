// The stadium arena: red and blue walls around the floor, ten tiers of seats with a crowd on three sides (five tiers on the
// south side, where the camera is), floodlights in the corners and a PIXELMON BATTLE scoreboard. bowl() in scenery.js builds
// the same kind of stadium for the arenas of table.js.

import { Blocks, Shapes, ground, skyDome, rngOf, mix, crowdWave } from '/view3d/arenas/kit.js';
/**
 * Builds the stadium in scene (options: see index.js). update(frame, camera) turns the sky with the camera, bounces the two
 * crowd halves and runs the stadium wave.
 */
function build({ T: THREE, scene: scene, W: width, H: depth, edge: edge, seed: seed }) {
  const rng = rngOf(seed * 17 + 3),
    wallGap = 112,
    red = 14172991,
    blue = 4157404,
    trim = 15921902,
    seatColors = [7566975, 6974838];
  ground(scene, mix(edge, 6969927, 0.25));
  const sky = skyDome(scene, 4163292, 13625083),
    shapes = new Shapes(scene),
    glowShapes = new Shapes(scene, {
      glow: true,
      fog: false,
    }),
    // Plain boxes; the walls, the tiers and the floodlight poles are all slabs.
    slabs = {
      add: (...args) => shapes.add('slab', ...args),
      done: () => {
        (shapes.done(), glowShapes.done());
      },
    },
    // Four walls gap away from the floor; each half takes the colour of its side (0: the red west half, 1: the blue east half).
    wallRing = (gap, height, thickness, colorOf) => {
      for (const [from, to, side] of [
        [-gap, width / 2, 0],
        [width / 2, width + gap, 1],
      ])
        (slabs.add((from + to) / 2, 0, -gap, to - from + 0, height, thickness, colorOf(side)),
          slabs.add((from + to) / 2, 0, depth + gap, to - from, height, thickness, colorOf(side)));
      (slabs.add(-gap, 0, depth / 2, thickness, height, depth + gap * 2 + thickness, colorOf(0)),
        slabs.add(width + gap, 0, depth / 2, thickness, height, depth + gap * 2 + thickness, colorOf(1)));
    },
    wallColors = [mix(red, 1709088, 0.38), mix(blue, 1316906, 0.38)];
  wallRing(wallGap, 15, 5, (side) => wallColors[side]);
  // Lighter panels on the north and south walls, then on the west and east walls, then white trim along the top.
  for (const [from, to, side] of [
    [-wallGap, width / 2, 0],
    [width / 2, width + wallGap, 1],
  ])
    for (let x = from + 20; x < to - 10; x += 40)
      for (const z of [-wallGap, depth + wallGap])
        slabs.add(x, 3, z + (z < 0 ? 2.8 : -2.8), 26, 9, 0.6, mix(wallColors[side], 16777215, 0.16));
  for (const [x, side] of [
    [-wallGap, 0],
    [width + wallGap, 1],
  ])
    for (let z = -wallGap + 20; z < depth + wallGap - 10; z += 40)
      slabs.add(x + (x < 0 ? 2.8 : -2.8), 3, z, 0.6, 9, 26, mix(wallColors[side], 16777215, 0.16));
  for (const [from, to] of [
    [-wallGap, width / 2],
    [width / 2, width + wallGap],
  ])
    (slabs.add((from + to) / 2, 15, -wallGap, to - from, 2, 6, trim),
      slabs.add((from + to) / 2, 15, depth + wallGap, to - from, 2, 6, trim));
  (slabs.add(-wallGap, 15, depth / 2, 6, 2, depth + wallGap * 2 + 6, trim),
    slabs.add(width + wallGap, 15, depth / 2, 6, 2, depth + wallGap * 2 + 6, trim));
  // The tiers: each row steps back rowDepth and up rowRise; seats holds [x, y, z, facing, row] for each place in the crowd.
  const rows = 10,
    nearRows = 5,
    rowDepth = 21,
    rowRise = 11,
    seats = [];
  for (let row = 0; row < rows; row++) {
    const distance = wallGap + 10 + row * rowDepth + rowDepth / 2,
      rowHeight = (row + 1) * rowRise,
      color = seatColors[row % 2],
      spanX = width + distance * 2 + rowDepth,
      spanZ = depth + distance * 2 + rowDepth;
    (slabs.add(width / 2, 0, -distance, spanX, rowHeight, rowDepth, color),
      slabs.add(-distance, 0, depth / 2, rowDepth, rowHeight, spanZ, color),
      slabs.add(width + distance, 0, depth / 2, rowDepth, rowHeight, spanZ, color),
      row < nearRows && slabs.add(width / 2, 0, depth + distance, spanX, rowHeight, rowDepth, color));
    for (let x = -distance + 8; x <= width + distance - 8; x += 9)
      (seats.push([x, rowHeight, -distance, 0, row]), row < nearRows && seats.push([x, rowHeight, depth + distance, Math.PI, row]));
    for (let z = -distance + 16; z <= depth + distance - 16; z += 9)
      (seats.push([-distance, rowHeight, z, Math.PI / 2, row]), seats.push([width + distance, rowHeight, z, -Math.PI / 2, row]));
  }
  // The back walls behind the top row.
  const outer = wallGap + 10 + rows * rowDepth,
    backHeight = rows * rowRise + 22;
  (slabs.add(width / 2, 0, -outer - 5, width + outer * 2 + 20, backHeight, 10, 4869463),
    slabs.add(-outer - 5, 0, depth / 2, 10, backHeight, depth + outer * 2 + 20, 4869463),
    slabs.add(width + outer + 5, 0, depth / 2, 10, backHeight, depth + outer * 2 + 20, 4869463));
  // A floodlight at each corner: a pole, a dark head and a glowing lamp turned to the floor.
  for (const [signX, signZ] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ]) {
    const x = width / 2 + signX * (width / 2 + outer + 30),
      z = depth / 2 + signZ * (depth / 2 + (signZ > 0 ? wallGap + 10 + nearRows * rowDepth : outer) + 30),
      poleHeight = signZ > 0 ? 190 : 260;
    (slabs.add(x, 0, z, 8, poleHeight, 8, 3948360),
      slabs.add(x, poleHeight, z, 64, 30, 8, 2895670, Math.atan2(width / 2 - x, depth / 2 - z)),
      glowShapes.add('slab', x, poleHeight + 3, z, 56, 24, 9.5, 16776166, Math.atan2(width / 2 - x, depth / 2 - z)));
  }
  // The scoreboard over the north back wall, with the game name painted on a canvas.
  const boardY = backHeight + 8;
  (slabs.add(width / 2 - 70, 0, -outer - 5, 8, boardY, 8, 3948360),
    slabs.add(width / 2 + 70, 0, -outer - 5, 8, boardY, 8, 3948360),
    slabs.add(width / 2, boardY, -outer - 5, 220, 66, 10, 1842726),
    slabs.done());
  const canvas = document.createElement('canvas');
  ((canvas.width = 512), (canvas.height = 144));
  const ctx = canvas.getContext('2d');
  ((ctx.fillStyle = '#12141c'),
    ctx.fillRect(0, 0, 512, 144),
    (ctx.fillStyle = '#d8433f'),
    ctx.fillRect(0, 0, 14, 144),
    (ctx.fillStyle = '#3f6fdc'),
    ctx.fillRect(498, 0, 14, 144),
    (ctx.fillStyle = '#ffffff'),
    (ctx.font = '900 italic 64px Rubik, sans-serif'),
    (ctx.textAlign = 'center'),
    (ctx.textBaseline = 'middle'),
    ctx.fillText('PIXELMON BATTLE', 256, 78, 470));
  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(208, 58),
    new THREE.MeshBasicMaterial({
      map: Object.assign(new THREE.CanvasTexture(canvas), {
        colorSpace: THREE.SRGBColorSpace,
      }),
      toneMapped: false,
    }),
  );
  (sign.position.set(width / 2, boardY + 33, -outer + 0.6), scene.add(sign));
  // The crowd: 14% of the seats stay empty; most people wear a shirt in the colour of their side. Higher rows are darker.
  const skinTones = [15845797, 14263418, 11040079, 8016438],
    shirtColors = {
      0: [red, 15233903, 11875120, trim, 15777856],
      1: [blue, 7575272, 3102128, trim, 5818584],
    },
    crowd = [new Blocks(scene, seats.length * 2), new Blocks(scene, seats.length * 2)],
    shade = 2895674;
  for (const [x, y, z, facing, row] of seats) {
    if (rng.chance(0.14)) continue;
    const batch = crowd[rng.chance(0.5) ? 0 : 1],
      side = x < width / 2 ? 0 : 1,
      jitterX = rng.range(-1.2, 1.2),
      jitterZ = rng.range(-1.2, 1.2),
      bodyHeight = rng.range(5.5, 7.5),
      dim = 0.5 + 0.03 * row,
      shirt = rng.chance(0.82) ? rng.pick(shirtColors[side]) : rng.pick([4475480, 14211280, 5808224, 15243840]);
    (batch.add(x + jitterX, y, z + jitterZ, 5.4, bodyHeight, 4.2, mix(shirt, shade, dim), facing),
      batch.add(x + jitterX, y + bodyHeight, z + jitterZ, 3.6, 3.6, 3.6, mix(rng.pick(skinTones), shade, dim * 0.8), facing));
  }
  crowd.forEach((batch) => batch.done());
  const wave = crowdWave(
    crowd.map((batch) => batch.mesh),
    width / 2,
    depth / 2,
  );
  return {
    margin: 22,
    fog: [13625083, 1400, 5200],
    update(frame, camera) {
      (sky.follow(camera),
        (crowd[0].mesh.position.y = Math.abs(Math.sin(frame * 0.07)) * 1.3),
        (crowd[1].mesh.position.y = Math.abs(Math.sin(frame * 0.07 + 1.6)) * 1.3),
        wave.tick(frame));
    },
  };
}
export { build };
