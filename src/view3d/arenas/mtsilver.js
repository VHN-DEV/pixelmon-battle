// The Mt. Silver arena: snowy slopes that rise to the north behind the floor, rocks, snowy pines, crags, banks of mist and
// falling snow.

import { Blocks, Shapes, smoothGround, ground, skyDome, rngOf, noise2, outside, mix, moundGeo } from '/view3d/arenas/kit.js';
/**
 * Builds Mt. Silver in scene (options: see index.js). update(frame, camera) turns the sky with the camera and moves the snow.
 */
function build({ T: THREE, scene: scene, W: width, H: depth, edge: edge, seed: seed }) {
  const rng = rngOf(seed * 31 + 7),
    hillNoise = noise2(seed + 11, 150),
    peakNoise = noise2(seed + 23, 420),
    snow = 15660282,
    clearance = 120,
    step = 28,
    heightStep = 14,
    groundColor = mix(edge, snow, 0.35);
  ground(scene, groundColor);
  const sky = skyDome(scene, 7315414, 14674677),
    shapes = new Shapes(scene),
    // A Blocks stand-in that keeps nothing: the stepped columns below are not drawn, smoothGround draws the slopes instead.
    noColumns = {
      add() {},
      done() {},
    },
    // The slope height at (x, z): flat within clearance of the floor, steeper to the north, low to the south, in heightStep steps.
    heightAt = (x, z) => {
      const beyond = outside(width, depth, x, z) - clearance;
      if (beyond <= 0) return 0;
      const back = Math.max(0, -z) / (Math.abs(z) + Math.abs(x - width / 2) + 1),
        front = Math.max(0, z - depth) / (Math.abs(z - depth) + Math.abs(x - width / 2) + 1),
        slope = 0.3 + back * 0.34 - front * 0.2;
      let height =
        beyond * slope * (0.55 + hillNoise(x, z) * 0.9) + Math.max(0, peakNoise(x, z) - 0.5) * Math.min(1, beyond / 500) * 900 - 10;
      return (front > 0.3 && (height = Math.min(height, 40 + beyond * 0.06)), Math.max(0, Math.round(height / heightStep) * heightStep));
    };
  for (let z = -1500; z <= depth + 900; z += step)
    for (let x = -1300; x <= width + 1300; x += step) {
      const height = heightAt(x, z);
      height <= 0 || noColumns.add(x, 0, z, step, height, step, mix(groundColor, snow, Math.min(1, 0.25 + height / 260)));
    }
  noColumns.done();
  const surfaceAt = smoothGround(scene, {
      heightAt: heightAt,
      x0: -1300,
      x1: width + 1300,
      z0: -1500,
      z1: depth + 900,
      cell: 22,
      low: groundColor,
      high: snow,
      full: 200,
      tex: 'grain',
      bump: 9,
    }).surfaceAt,
    // Created and finished empty; nothing is added to it.
    unusedBlocks = new Blocks(scene, 2600),
    rockColors = [7305350, 8226709, 9082019],
    pineColors = [3103301, 3697232, 2772797];
  // Snow-capped rocks around the floor.
  for (let i = 0; i < 46; i++) {
    const angle = rng.range(0, Math.PI * 2),
      distance = rng.range(34, clearance + 40),
      x = width / 2 + Math.cos(angle) * (width / 2 + distance),
      z = depth / 2 + Math.sin(angle) * (depth / 2 + distance);
    if (outside(width, depth, x, z) < 30) continue;
    const y = surfaceAt(x, z),
      size = rng.range(8, 20),
      turn = rng.range(0, 1.5);
    if (
      (shapes.shadow(x, y, z, size * 0.7),
      shapes.add('rock', x, y - 1, z, size * 1.1, size * 0.8, size * 0.95, rng.pick(rockColors), turn),
      shapes.add('blob', x, y + size * 0.5, z, size * 0.85, size * 0.28, size * 0.72, snow, turn),
      rng.chance(0.5))
    ) {
      const small = size * 0.55;
      (shapes.add('rock', x + size * 0.6, y - 1, z + size * 0.3, small * 1.1, small * 0.8, small, rng.pick(rockColors), turn + 0.6),
        shapes.add('blob', x + size * 0.6, y + small * 0.5, z + size * 0.3, small * 0.8, small * 0.26, small * 0.8, snow, turn + 0.6));
    }
  }
  // Snowy pines on the lower slopes.
  for (let i = 0; i < 150; i++) {
    const x = rng.range(-700, width + 700),
      z = rng.range(-800, depth + 420);
    if (outside(width, depth, x, z) < clearance + 10) continue;
    const y = surfaceAt(x, z);
    if (y > 240) continue;
    const scale = rng.range(0.8, 1.5),
      color = rng.pick(pineColors);
    (shapes.shadow(x, y, z, 11 * scale), shapes.add('taper', x, y, z, 4 * scale, 12 * scale, 4 * scale, 5916214));
    for (let tier = 0; tier < 3; tier++) {
      const radius = (20 - tier * 6) * scale,
        tierY = y + (8 + tier * 9) * scale;
      (shapes.add('cone', x, tierY - 2 * scale, z, radius * 1.1, 14 * scale, radius * 1.1, color, 0.3 * tier),
        shapes.add('cone', x, tierY + 4 * scale, z, radius * 0.66, 7 * scale, radius * 0.66, snow, 0.3 * tier));
    }
  }
  (unusedBlocks.done(), shapes.done());
  // Far crags on the northern horizon (noFarCrags is a stand-in that keeps nothing).
  const noFarCrags = {
      done() {},
    },
    crags = new Shapes(scene);
  for (let i = 0; i < 9; i++) {
    const angle = Math.PI * (1.08 + i * 0.105) + rng.range(-0.03, 0.03),
      distance = rng.range(2300, 3100),
      x = width / 2 + Math.cos(angle) * distance,
      z = depth / 2 + Math.sin(angle) * distance,
      size = rng.range(700, 1100),
      height = rng.range(700, 1300),
      skippedDraws = 7;
    // Draws that are not used, kept so the numbers after them stay the same.
    for (let draw = 0; draw < skippedDraws; draw++) rng.range(-30, 30);
    (crags.add('crag', x, 0, z, size, height, size, mix(9413565, snow, 0.3), i * 0.4),
      crags.add('crag', x, height * 0.5 - 4, z, size * 0.56, height * 0.5 + 6, size * 0.56, snow, i * 0.4));
  }
  noFarCrags.done();
  // Snowy mounds next to the floor (from a second random sequence).
  const detailRng = rngOf(seed * 53 + 19),
    unusedDetailBlocks = new Blocks(scene, 2400),
    mounds = new Blocks(scene, 120, {
      geo: moundGeo,
    }),
    cragColors = [5199974, 6055283, 4607579];
  for (let i = 0; i < 44; i++) {
    const angle = detailRng.range(0, Math.PI * 2),
      distance = detailRng.range(36, clearance - 10),
      x = width / 2 + Math.cos(angle) * (width / 2 + distance),
      z = depth / 2 + Math.sin(angle) * (depth / 2 + distance);
    if (outside(width, depth, x, z) < 24 || (z > depth + 20 && detailRng.chance(0.6))) continue;
    const length = detailRng.range(34, 80),
      turn = Math.atan2(width / 2 - x, depth / 2 - z) + Math.PI / 2 + detailRng.range(-0.3, 0.3),
      color = mix(groundColor, snow, detailRng.range(0.12, 0.28)),
      breadth = detailRng.range(18, 30);
    (mounds.add(x, -0.5, z, length, length * 0.12 + 2, breadth, color, turn),
      mounds.add(
        x + detailRng.range(-6, 6),
        -0.3,
        z + detailRng.range(-4, 4),
        length * detailRng.range(0.45, 0.7),
        length * 0.1 + 2,
        breadth * 0.6,
        mix(color, snow, 0.15),
        turn + detailRng.range(-0.25, 0.25),
      ));
  }
  // Crags with snow tops on the slopes, set on the lowest ground under them.
  for (let i = 0; i < 90; i++) {
    const x = detailRng.range(-900, width + 900),
      z = detailRng.range(-1100, depth + 300);
    if (outside(width, depth, x, z) < clearance + 20) continue;
    const reach = 16,
      y = Math.min(surfaceAt(x, z), surfaceAt(x - reach, z), surfaceAt(x + reach, z), surfaceAt(x, z - reach), surfaceAt(x, z + reach));
    if (y < 28) continue;
    const size = detailRng.range(18, 46),
      height = detailRng.range(26, 80),
      turn = detailRng.range(0, 3),
      tilt = detailRng.range(-0.15, 0.15);
    (crags.add(
      'crag',
      x,
      y - height * 0.45,
      z,
      size,
      height * 1.1,
      size * detailRng.range(0.6, 1),
      detailRng.pick(cragColors),
      turn,
      tilt,
      0,
    ),
      crags.add('blob', x + tilt * height * 0.5, y + height * 0.5 - 2, z, size * 0.6, 4, size * 0.5, snow, turn, tilt, 0));
  }
  (unusedDetailBlocks.done(), mounds.done());
  // Middle-distance crags to the north (noMidCrags is a stand-in that keeps nothing).
  const noMidCrags = {
    done() {},
  };
  for (let i = 0; i < 14; i++) {
    const angle = Math.PI * (1.02 + i * 0.07) + detailRng.range(-0.02, 0.02),
      distance = detailRng.range(1500, 1900),
      x = width / 2 + Math.cos(angle) * distance,
      z = depth / 2 + Math.sin(angle) * distance,
      size = detailRng.range(260, 480),
      height = detailRng.range(260, 560),
      unusedDraws = 5;
    (crags.add('crag', x, 0, z, size, height, size * 0.8, mix(10136255, snow, 0.35), i * 0.7),
      crags.add('crag', x, height * 0.55 - 3, z, size * 0.5, height * 0.45 + 4, size * 0.4, snow, i * 0.7));
  }
  (noMidCrags.done(), crags.done());
  {
    const canvas = document.createElement('canvas');
    ((canvas.width = 256), (canvas.height = 64));
    const ctx = canvas.getContext('2d'),
      gradient = ctx.createRadialGradient(128, 32, 4, 128, 32, 128);
    (gradient.addColorStop(0, 'rgba(236,243,250,0.85)'),
      gradient.addColorStop(0.6, 'rgba(236,243,250,0.35)'),
      gradient.addColorStop(1, 'rgba(236,243,250,0)'),
      (ctx.fillStyle = gradient),
      ctx.fillRect(0, 0, 256, 64));
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    for (let i = 0; i < 7; i++) {
      const angle = Math.PI * (1.1 + i * 0.12),
        distance = detailRng.range(1100, 2100),
        cloud = new THREE.Mesh(
          new THREE.PlaneGeometry(detailRng.range(1400, 2200), detailRng.range(160, 260)),
          new THREE.MeshBasicMaterial({
            map: texture,
            transparent: true,
            depthWrite: false,
            opacity: detailRng.range(0.5, 0.8),
            fog: false,
          }),
        );
      (cloud.position.set(width / 2 + Math.cos(angle) * distance, detailRng.range(60, 220), depth / 2 + Math.sin(angle) * distance),
        cloud.lookAt(width / 2, cloud.position.y, depth / 2),
        (cloud.renderOrder = 1),
        scene.add(cloud));
    }
  }
  // Falling snow: each flake is [x, y, z, speed, phase]; update() moves them and wraps them back to the top.
  const FLAKE_COUNT = 420,
    positions = new Float32Array(FLAKE_COUNT * 3),
    flakes = Array.from(
      {
        length: FLAKE_COUNT,
      },
      () => [rng.range(-420, width + 420), rng.range(0, 320), rng.range(-380, depth + 380), rng.range(0.6, 1.3), rng.range(0, 6.28)],
    ),
    flakeGeometry = new THREE.BufferGeometry();
  flakeGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const flakeCanvas = document.createElement('canvas');
  flakeCanvas.width = flakeCanvas.height = 32;
  {
    const ctx = flakeCanvas.getContext('2d'),
      gradient = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
    (gradient.addColorStop(0, 'rgba(255,255,255,1)'),
      gradient.addColorStop(0.45, 'rgba(255,255,255,0.85)'),
      gradient.addColorStop(1, 'rgba(255,255,255,0)'),
      (ctx.fillStyle = gradient),
      ctx.fillRect(0, 0, 32, 32));
  }
  const flakeTexture = new THREE.CanvasTexture(flakeCanvas);
  flakeTexture.colorSpace = THREE.SRGBColorSpace;
  const flakePoints = new THREE.Points(
    flakeGeometry,
    new THREE.PointsMaterial({
      color: 16777215,
      map: flakeTexture,
      size: 2.8,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      fog: false,
    }),
  );
  return (
    (flakePoints.frustumCulled = false),
    (flakePoints.renderOrder = 6),
    scene.add(flakePoints),
    {
      margin: 22,
      fog: [14674677, 900, 3600],
      update(frame, camera) {
        sky.follow(camera);
        for (let i = 0; i < FLAKE_COUNT; i++) {
          const flake = flakes[i];
          ((positions[i * 3] = flake[0] + Math.sin(frame * 0.02 + flake[4]) * 14),
            (positions[i * 3 + 1] = (((flake[1] - frame * 0.55 * flake[3]) % 320) + 320) % 320),
            (positions[i * 3 + 2] = flake[2] + Math.cos(frame * 0.017 + flake[4]) * 10));
        }
        flakeGeometry.attributes.position.needsUpdate = true;
      },
    }
  );
}
export { build };
