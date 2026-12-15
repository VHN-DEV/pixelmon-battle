// The arenas built from scenery.js, by theme key. Each takes the build options (see index.js) and returns stage.finish().

import { makeScene, terrain, scatter, walls, bowl, sea, plateau, stars, motes, sign, P as props } from '/view3d/arenas/scenery.js';
import { mix, rngOf, floorPlane } from '/view3d/arenas/kit.js';
/** A flickering flame of four glowing layers at (x, y, z), with sparks rising from it. */
function flame(stage, x, y, z, scale = 1) {
  const THREE = stage.T,
    glowMesh = (color, opacity) => {
      const mesh = new THREE.Mesh(
        new THREE.IcosahedronGeometry(1, 2),
        new THREE.MeshBasicMaterial({
          color: color,
          transparent: true,
          opacity: opacity,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          toneMapped: false,
        }),
      );
      return ((mesh.renderOrder = 7), stage.scene.add(mesh), mesh);
    },
    layers = [
      [16734746, 0.55, 7, 9],
      [16751146, 0.7, 5, 12],
      [16769162, 0.85, 3, 9],
      [16774872, 0.9, 1.6, 5],
    ].map(([color, opacity, radius, height]) => ({
      m: glowMesh(color, opacity),
      r: radius * scale,
      h: height * scale,
    })),
    phase = x * 0.37;
  (stage.ticks.push((frame) => {
    const time = frame * 0.18 + phase;
    layers.forEach((layer, index) => {
      const stretch = 1 + 0.18 * Math.sin(time * (1.3 + index * 0.4) + index) + 0.08 * Math.sin(time * 3.1 + index * 2);
      (layer.m.scale.set(layer.r * (1 - 0.06 * index), layer.h * stretch * 0.5, layer.r * (1 - 0.06 * index)),
        layer.m.position.set(x + Math.sin(time * 0.9 + index) * 0.6 * index, y + layer.h * stretch * 0.5 + index * 1.2 * scale, z));
    });
  }),
    motes(stage, {
      count: 14,
      colour: 16756816,
      fall: -0.9,
      size: 2.4,
      glow: true,
      sway: 3,
      top: 60,
      base: y + 4,
      spread: 0,
      at: [x, z],
    }));
}
const SNOW = 15660282,
  GREENS = [
    [3111482, 4889160],
    [3836480, 4165188],
    [2779698, 4889160],
  ],
  FLOWER_COLOURS = [
    [16774384, 16769126],
    [16738954, 16774384],
    [16756794, 16769126],
    [11570431, 16774384],
  ];
/** Bushes, flowers and stones around the floor. opts: skip(x, z), bushes, flowers, greens, colours, stones, stoneN. */
function garden(stage, salt, opts = {}) {
  const rng = rngOf(stage.seed * 71 + salt),
    skip = opts.skip || (() => false),
    { H: depth } = stage;
  for (let i = 0; i < (opts.bushes ?? 80); i++) {
    const [x, z] = stage.ring(rng.range(0, Math.PI * 2), rng.range(30, 420)),
      scale = rng.range(0.8, 1.5),
      color = rng.pick(opts.greens || GREENS)[0];
    skip(x, z) || (z > depth + 40 && rng.chance(0.7)) || props.bush(stage, x, stage.heightAt(x, z), z, scale, color);
  }
  for (let i = 0; i < (opts.flowers ?? 60); i++) {
    const [x, z] = stage.ring(rng.range(0, Math.PI * 2), rng.range(26, 200)),
      scale = rng.range(0.8, 1.2),
      colors = rng.pick(opts.colours || FLOWER_COLOURS);
    skip(x, z) || props.flowers(stage, x, z, stage.heightAt(x, z), scale, colors);
  }
  pebbles(stage, salt + 1, opts.stones || [9079424, 10131082, 8026738], opts.stoneN ?? 40, 30, 300, skip);
}
/** count small rocks from near to far from the floor, none more than 30 south of it; skip(x, z) leaves a spot out. */
function pebbles(stage, salt, colors, count = 60, near = 24, far = 260, skip = () => false) {
  const rng = rngOf(stage.seed * 53 + salt),
    { H: depth } = stage;
  for (let i = 0; i < count; i++) {
    const [x, z] = stage.ring(rng.range(0, Math.PI * 2), rng.range(near, far)),
      size = rng.range(3, 9),
      stretch = rng.range(1, 1.8),
      color = rng.pick(colors),
      turn = rng.range(0, 3);
    skip(x, z) ||
      z > depth + 30 ||
      stage.D.add(
        'rock',
        x,
        Math.min(stage.heightAt(x, z), stage.heightAt(x + 8, z), stage.heightAt(x - 8, z)) - 1,
        z,
        size * stretch,
        size * 0.7,
        size,
        color,
        turn,
      );
  }
}
// Trees scattered around the floor (opts as for scatter, s0 and s1 the size range).
const forest = (stage, count, opts, greens = GREENS, trunkColor) =>
    scatter(
      stage,
      {
        count: count,
        ...opts,
      },
      (x, z, y, random) => props.tree(stage, x, y, z, random.range(opts.s0 ?? 0.9, opts.s1 ?? 1.5), random.pick(greens), trunkColor),
    ),
  TABLE = {
    // The top of Mt. Silver: a plateau above the clouds, snowy peaks around it, boulders and falling snow.
    mtsilver2(opts) {
      const stage = makeScene(opts).sky(6131664, 15003384),
        rng = stage.R,
        { W: width, H: depth } = stage;
      (stage.ground(16054267, -320),
        plateau(stage, {
          d: [80, 90, 70, 90],
          depth: 70,
          top: mix(opts.edge, SNOW, 0.3),
          side: 6712958,
          under: 1.6,
        }));
      for (let i = 0; i < 9; i++) {
        const x = width / 2 + rng.range(-900, 900),
          z = rng.range(-1500, -700);
        props.peak(stage, x, -320, z, rng.range(560, 900), rng.range(560, 900), 6121078, SNOW, 16, 0.5);
      }
      for (let i = 0; i < 4; i++)
        props.peak(
          stage,
          i < 2 ? -rng.range(1300, 1700) : width + rng.range(1300, 1700),
          -320,
          rng.range(-700, depth * 0.4),
          rng.range(700, 1e3),
          rng.range(520, 760),
          6121078,
          SNOW,
          16,
          0.5,
        );
      for (let i = 0; i < 70; i++)
        props.cloud(
          stage,
          rng.range(-1600, width + 1600),
          rng.range(-300, -250),
          rng.range(-1500, depth + 1500),
          rng.range(1, 2.4),
          16185853,
        );
      return (
        scatter(
          stage,
          {
            count: 16,
            d0: 36,
            d1: 70,
          },
          (x, z, y, random) =>
            props.boulder(stage, x, 0, z, random.range(8, 16), random.pick([7305350, 8226709]), SNOW, random.range(0, 2)),
        ),
        motes(stage, {
          count: 320,
          fall: 0.6,
        }),
        pebbles(stage, 5, [7305350, 8226709, 14673646], 50, 30, 85),
        stage.finish({
          margin: [6, 28, 28, 28],
          fog: [800, 3600],
        })
      );
    },
    // A crystal cave: rock walls closing in, crystals, boulders, rock slabs and spires, ledges with stalactites overhead.
    stevencave(opts) {
      const stage = makeScene(opts).sky(854804, 1972780);
      (stage.ground(3814472, -0.5, 'stone'),
        terrain(stage, {
          start: 26,
          slope: 1.1,
          north: 1.3,
          south: 0.12,
          sides: 1,
          bumps: 0.6,
          low: 4998752,
          high: 9076898,
          full: 320,
          max: 440,
          cell: 26,
          step: 13,
          range: 900,
          smooth: 'rock',
        }),
        scatter(
          stage,
          {
            count: 80,
            d0: 30,
            d1: 300,
            noSouth: true,
          },
          (x, z, y, random) => props.crystal(stage, x, y, z, random.range(0.7, 1.5), random.pick([7328511, 11832575, 8388576])),
        ),
        scatter(
          stage,
          {
            count: 40,
            d0: 22,
            d1: 140,
          },
          (x, z, y, random) =>
            props.boulder(stage, x, y, z, random.range(8, 16), random.pick([5919848, 6643316]), null, random.range(0, 2)),
        ),
        motes(stage, {
          count: 170,
          colour: 10475775,
          fall: -0.15,
          size: 2.6,
          glow: true,
          top: 220,
        }));
      {
        const rng = rngOf(stage.seed * 7 + 41),
          rockColors = [4867160, 5919336, 3946314],
          { W: width, H: depth } = stage;
        for (let i = 0; i < 120; i++) {
          const angle = rng.range(0, Math.PI * 2),
            distance = rng.range(21, 27),
            [x, z] = stage.ring(angle, distance);
          if (z > depth + 18) continue;
          const height = stage.heightAt(...stage.ring(angle, distance + 16));
          height < 13 ||
            props.slab(
              stage,
              rng,
              x,
              0,
              z,
              rng.range(16, 34),
              height * rng.range(0.55, 1.08),
              rng.pick(rockColors),
              Math.atan2(width / 2 - x, depth / 2 - z),
            );
        }
        for (let i = 0; i < 90; i++) {
          const angle = rng.range(0, Math.PI * 2),
            distance = rng.range(44, 60),
            [x, z] = stage.ring(angle, distance);
          if (z > depth + 18) continue;
          const lower = stage.heightAt(...stage.ring(angle, distance - 14)),
            upper = stage.heightAt(...stage.ring(angle, distance + 14));
          upper - lower < 13 ||
            props.slab(
              stage,
              rng,
              x,
              lower,
              z,
              rng.range(16, 34),
              (upper - lower) * rng.range(0.6, 1.1),
              rng.pick(rockColors),
              Math.atan2(width / 2 - x, depth / 2 - z),
            );
        }
        for (let i = 0; i < 40; i++) {
          const angle = rng.range(0, Math.PI * 2),
            distance = rng.range(15, 22),
            [x, z] = stage.ring(angle, distance);
          z > depth + 10 || props.spire(stage, rng, x, 0, z, rng.range(16, 46), rng.range(7, 13), rng.pick([6050928, 6972032, 5130338]));
        }
        for (let i = 0; i < 16; i++) {
          const angle = rng.range(Math.PI * 1.05, Math.PI * 1.95),
            distance = rng.range(110, 240),
            [x, z] = stage.ring(angle, distance),
            y = Math.max(stage.heightAt(x, z) + 60, rng.range(300, 400)),
            facing = Math.atan2(width / 2 - x, depth / 2 - z);
          stage.D.add('slab', x, y, z, rng.range(80, 140), rng.range(16, 28), rng.range(50, 80), rng.pick(rockColors), facing);
          for (let j = 0; j < 4; j++)
            props.stalactite(
              stage,
              rng,
              x + rng.range(-40, 40),
              y + 2,
              z + rng.range(-20, 20),
              rng.range(26, 70),
              rng.range(7, 13),
              5130338,
            );
        }
      }
      return (
        pebbles(stage, 2, [5919848, 4867160, 6972032], 70, 16, 200),
        stage.finish({
          margin: [2, 2, 6, 2],
          fog: [420, 1900],
          room: [46, 46, 400, 46],
        })
      );
    },
    // The champion room: a dark hall with pillars and lit windows, a stepped dais, a piano and two glowing poles.
    championroom(opts) {
      const stage = makeScene(opts).sky(329226, 856088),
        { W: width, H: depth } = stage;
      (stage.ground(1842726, -0.5, 'stone'),
        walls(stage, {
          d: [150, 150, 0, 150],
          reach: 300,
          h: 190,
          t: 16,
          colour: 2764090,
          base: 1447967,
          band: 6219484,
          pillars: {
            every: 110,
            w: 14,
            colour: 3817040,
          },
          windows: {
            every: 110,
            w: 30,
            h: 80,
            y: 60,
            colour: 8382719,
          },
        }));
      for (let step = 0; step < 4; step++)
        stage.D.add('slab', width / 2, 0, -96 - step * 9, 120 - step * 14, (step + 1) * 6, 9, step === 3 ? 3817040 : 3027264);
      (stage.D.add('slab', width / 2, 24, -126, 26, 34, 14, 2237743),
        stage.G.add(width / 2, 58, -126, 30, 4, 16, 6219484),
        props.piano(stage, width + 90, 0, -70, -0.5));
      for (const x of [-60, width + 60]) stage.G.add(x, 0, -60, 4, 150, 4, 6219484);
      return (
        floorPlane(stage.scene, -150, -150, width + 150, depth + 300, -0.45, 2501174, 'stone', 36),
        stage.finish({
          patch: [[372, 22, 66, 52, 0, 71]],
          margin: [44, 4, 44, 4],
          fog: [900, 3200],
          room: [140, 140, 400, 140],
        })
      );
    },
    // N's castle: a tall hall with pillars and windows, a stepped throne, banners and two braziers.
    nscastle(opts) {
      const stage = makeScene(opts).sky(461332, 1120810),
        { W: width, H: depth } = stage;
      (stage.ground(2377020, -0.5, 'stone'),
        walls(stage, {
          d: [130, 120, 0, 120],
          reach: 300,
          h: 240,
          t: 18,
          colour: 3955280,
          base: 2768952,
          band: 14205562,
          pillars: {
            every: 95,
            w: 16,
            colour: 14275004,
          },
          windows: {
            every: 95,
            w: 26,
            h: 120,
            y: 60,
            colour: 16767370,
          },
        }));
      for (let step = 0; step < 3; step++) stage.D.add('slab', width / 2, 0, -100 - step * 8, 90 - step * 16, (step + 1) * 6, 8, 14275004);
      (stage.D.add('slab', width / 2, 18, -120, 28, 40, 10, 6965898), stage.D.add('slab', width / 2, 58, -120, 32, 6, 12, 14205562));
      for (const x of [width / 2 - 80, width / 2 + 80])
        (stage.D.add('slab', x, 60, -128, 28, 110, 2, 5913210), stage.D.add('slab', x, 168, -128, 32, 6, 3, 14205562));
      floorPlane(stage.scene, -120, -130, width + 120, depth + 300, -0.45, 3035720, 'stone', 40);
      for (const side of [-1, 1]) {
        const x = width / 2 + side * 120,
          z = -60;
        (stage.D.add('cyl', x, 0, z, 6, 26, 6, 14275004),
          stage.D.add('taper', x, 26, z, 16, 6, 16, 12099680, 0, Math.PI, 0),
          stage.D.shadow(x, 0, z, 10),
          flame(stage, x, 25, z, 1.1));
      }
      return stage.finish({
        margin: [32, 4, 32, 32],
        fog: [900, 3200],
        room: [120, 110, 400, 110],
      });
    },
    // Lumiose City: buildings with lit windows on three sides, the lattice tower, street lamps, posts and stars.
    lumiose(opts) {
      const stage = makeScene(opts).sky(1841724, 10119812),
        rng = stage.R,
        { W: width, H: depth } = stage,
        buildingColors = [4866136, 5786210, 4078160, 6444136, 6969968];
      stage.ground(mix(opts.edge, 5917252, 0.3));
      for (let x = -800; x < width + 800; x += rng.range(80, 120))
        Math.abs(x - width / 2) > 140 &&
          props.building(
            stage,
            x,
            rng.range(-280, -190),
            rng.range(64, 100),
            rng.range(60, 90),
            rng.range(150, 330),
            rng.pick(buildingColors),
          );
      for (const side of [-1, 1])
        for (let z = -150; z < depth + 240; z += rng.range(80, 120))
          props.building(
            stage,
            side < 0 ? rng.range(-280, -200) : width + rng.range(200, 280),
            z,
            rng.range(60, 90),
            rng.range(64, 100),
            rng.range(130, 300),
            rng.pick(buildingColors),
          );
      props.lattice(stage, width / 2, -420, 620, 96, 13652026, 16773840);
      for (let x = -30; x <= width + 30; x += 70) (props.lamp(stage, x, 0, -52, 30), props.lamp(stage, x, 0, depth + 34, 30));
      for (const [x, z] of [
        [-26, depth + 8],
        [-10, depth + 26],
        [width + 26, depth + 8],
        [width + 10, depth + 26],
        [-30, -20],
        [width + 30, -20],
      ])
        (stage.D.add('slab', x, 0, z, 2, 16, 2, 14540253),
          stage.D.add('slab', x, 16, z, 22, 3, 22, rng.pick([14172991, 15921902, 4157404])));
      return (
        stars(stage, 260),
        stage.finish({
          patch: [
            [26, 158, 20, 52, 26, 0],
            [156, 158, 20, 52, 26, 0],
            [276, 158, 20, 52, 26, 0],
            [396, 158, 20, 52, -26, 0],
          ],
          margin: [8, 6, 0, 6],
          fog: [800, 3200],
        })
      );
    },
    // Indigo Plateau: a high plateau with white walls, stairs to a lit door, lanterns at the corners and a lit road south.
    indigo(opts) {
      const stage = makeScene(opts).sky(263436, 1186358),
        rng = stage.R,
        { W: width, H: depth } = stage;
      (stage.ground(461074, -700),
        plateau(stage, {
          d: [80, 70, 80, 70],
          depth: 40,
          top: mix(opts.edge, 10475730, 0.3),
          side: 13161186,
          under: 0.3,
        }),
        walls(stage, {
          d: [80, 70, 0, 70],
          reach: 220,
          h: 120,
          t: 14,
          colour: 15002356,
          base: 3823304,
          band: 10112976,
          windows: {
            every: 80,
            w: 34,
            h: 40,
            y: 54,
            colour: 9427199,
          },
        }));
      for (let step = 0; step < 6; step++) {
        const z = -44 - step * 6,
          height = (step + 1) * 6;
        (stage.D.add('slab', width / 2, 0, z, 56, height, 6.2, 15922424),
          stage.D.add('slab', width / 2, 0, z, 26, height + 0.6, 6.4, 13115434));
      }
      stage.G.add(width / 2, 36, -80 + 7.5, 30, 46, 1.4, 16770720);
      for (const [x, z] of [
        [-60, -70],
        [width + 60, -70],
        [-60, depth + 60],
        [width + 60, depth + 60],
      ])
        (props.pillar(stage, x, 0, z, 70, 12, 14202960), stage.G.add(x, 82, z, 12, 10, 12, 16773296));
      stage.D.add('slab', width / 2, -0.4, depth + 80 + 400, 40, 0.3, 800, 14202960, 0);
      for (let z = depth + 100; z < depth + 900; z += 70)
        (props.lamp(stage, width / 2 - 26, 0, z, 26, 16773296), props.lamp(stage, width / 2 + 26, 0, z, 26, 16773296));
      return (
        stars(stage, 600),
        floorPlane(stage.scene, -70, -80, width + 70, depth + 80, -0.45, mix(opts.edge, 10475730, 0.3), 'stone', 40),
        stage.finish({
          margin: [6, 8, 6, 8],
          fog: [1200, 4200],
          room: [70, 60, 400, 60],
        })
      );
    },
    // Cerulean Cave: rock walls, big crystals to the north, smaller ones around and glowing motes.
    cerulean(opts) {
      const stage = makeScene(opts).sky(394508, 1314854),
        rng = stage.R,
        { W: width } = stage;
      (stage.ground(2367028, -0.5, 'stone'),
        terrain(stage, {
          start: 22,
          slope: 1.2,
          north: 1.4,
          south: 0.1,
          sides: 1.1,
          bumps: 0.6,
          low: 3156548,
          high: 6180992,
          full: 320,
          max: 480,
          cell: 26,
          step: 13,
          range: 900,
          smooth: 'rock',
        }));
      for (let i = 0; i < 11; i++) {
        const x = width / 2 + rng.range(-80, 80),
          z = rng.range(-110, -60);
        props.crystal(stage, x, stage.heightAt(x, z), z, rng.range(2, 3.4), rng.pick([11566335, 9395455, 13674751]));
      }
      return (
        scatter(
          stage,
          {
            count: 110,
            d0: 26,
            d1: 320,
            noSouth: true,
          },
          (x, z, y, random) => props.crystal(stage, x, y, z, random.range(0.6, 1.5), random.pick([6283519, 8374527, 11566335])),
        ),
        motes(stage, {
          count: 190,
          colour: 12099839,
          fall: -0.12,
          size: 2.6,
          glow: true,
          top: 240,
        }),
        pebbles(stage, 3, [3814480, 3025472, 4866144], 70, 16, 220),
        stage.finish({
          margin: [6, 22, 22, 22],
          fog: [400, 1800],
          room: [42, 42, 400, 42],
        })
      );
    },
    // The Lumiose Conference: a stadium, the lattice tower in the distance and clouds.
    lumiconf(opts) {
      const stage = makeScene(opts).sky(4886752, 14085371),
        rng = stage.R,
        { W: width, H: depth } = stage;
      (stage.ground(7240330),
        bowl(stage, {
          apron: 70,
          tiers: 9,
          south: 4,
          concrete: [5930944, 4877999],
          wall: 3030626,
          board: 'LUMIOSE CONFERENCE',
          fill: 0.8,
        }),
        props.lattice(stage, width + 700, -1100, 760, 110, 13652026, 16773840));
      for (let i = 0; i < 26; i++)
        props.cloud(stage, rng.range(-1800, width + 1800), rng.range(520, 900), rng.range(-2200, 400), rng.range(1.6, 3.2));
      return stage.finish({
        margin: 34,
        fog: [1600, 6400],
      });
    },
    // Aether Paradise: a white platform over the sea, lit pillars, palms, a building to the north and a pier to the south.
    aether(opts) {
      const stage = makeScene(opts).sky(4034528, 13823231),
        rng = stage.R,
        { W: width, H: depth } = stage;
      (sea(stage, 2056112, {
        y: -26,
        from: 120,
      }),
        plateau(stage, {
          d: [60, 50, 50, 50],
          depth: 26,
          top: mix(opts.edge, 16054524, 0.4),
          side: 15265526,
          under: 0,
        }));
      for (const [x, z] of [
        [-32, -34],
        [width + 32, -34],
        [-32, depth + 34],
        [width + 32, depth + 34],
      ])
        (props.pillar(stage, x, 0, z, 46, 8, 15922938), stage.G.add(x, 51, z, 10, 10, 10, 11462911));
      for (const [x, z] of [
        [-40, depth / 2 - 60],
        [-40, depth / 2 + 60],
        [width + 40, depth / 2 - 60],
        [width + 40, depth / 2 + 60],
      ])
        (stage.D.add('slab', x, 0, z, 16, 6, 16, 14673646), props.palm(stage, x, 6, z, 0.9));
      stage.D.add('slab', width / 2, -26, -240, 560, 196, 120, 15922681);
      for (let i = 0; i < 4; i++) stage.G.add(width / 2, 22 + i * 40, -180 + 0.8, 530, 16, 1.4, 7325439);
      return (
        stage.D.add('slab', width / 2, 170, -240, 120, 30, 80, 15922681),
        stage.G.add(width / 2, 200, -240, 100, 6, 60, 10477823),
        stage.D.add('slab', width / 2, -26, depth + 50 + 260, 40, 25.6, 520, 15265526),
        floorPlane(stage.scene, -50, -60, width + 50, depth + 50, -0.45, mix(opts.edge, 16054524, 0.4), 'stone', 40),
        stage.finish({
          margin: [8, 8, 8, 8],
          fog: [1300, 4800],
        })
      );
    },
    // An Aether deck: a platform over the sea with white steps rising to the north, palms and clouds.
    aetherdeck(opts) {
      const stage = makeScene(opts).sky(5420270, 14874367),
        rng = stage.R,
        { W: width, H: depth } = stage;
      (sea(stage, 3127504, {
        y: -22,
        from: 100,
      }),
        plateau(stage, {
          d: 40,
          depth: 22,
          top: mix(opts.edge, 16777215, 0.3),
          side: 14674160,
          under: 0,
        }));
      for (let step = 0; step < 4; step++) {
        const stepWidth = 600 - step * 80,
          stepDepth = 140 - step * 22,
          z = -250 - step * 12,
          y = -22 + step * 46;
        (stage.D.add('slab', width / 2, y, z, stepWidth, 46, stepDepth, 16054266),
          stage.G.add(width / 2, y + 16, z + stepDepth / 2 + 0.8, stepWidth - 24, 16, 1.4, 6275327));
      }
      for (const [x, z] of [
        [-30, -24],
        [width + 30, -24],
        [-30, depth + 24],
        [width + 30, depth + 24],
      ])
        props.palm(stage, x, 0, z, 1.1);
      for (let i = 0; i < 22; i++)
        props.cloud(stage, rng.range(-1600, width + 1600), rng.range(420, 760), rng.range(-2e3, 300), rng.range(1.4, 2.8));
      return (
        floorPlane(stage.scene, -40, -40, width + 40, depth + 40, -0.45, mix(opts.edge, 16777215, 0.3), 'stone', 40),
        stage.finish({
          margin: 24,
          fog: [1400, 5200],
        })
      );
    },
    // The Battle Tower: a platform above the clouds, glowing edges and the tower with its sign.
    battletower(opts) {
      const stage = makeScene(opts).sky(5939946, 15398140),
        rng = stage.R,
        { W: width, H: depth } = stage;
      (stage.ground(13622508, -560),
        plateau(stage, {
          d: [150, 50, 50, 50],
          depth: 70,
          top: mix(opts.edge, 15265526, 0.4),
          side: 10135228,
          under: 0.6,
        }));
      for (const [x, z, sizeX, sizeZ] of [
        [width / 2, -36, width + 80, 3],
        [width / 2, depth + 36, width + 80, 3],
        [-40, depth / 2, 3, depth + 72],
        [width + 40, depth / 2, 3, depth + 72],
      ])
        stage.G.add(x, 0, z, sizeX, 1.6, sizeZ, 7328511);
      (stage.D.add('slab', width / 2, 0, -150, width + 140, 160, 40, 11977686),
        stage.D.add('slab', width / 2, 160, -150, width + 150, 8, 46, 2898520));
      for (let x = -30; x <= width + 30; x += 56) Math.abs(x - width / 2) > 80 && stage.G.add(x, 24, -130 + 0.8, 40, 110, 1.4, 11066623);
      sign(stage, 'BATTLE TOWER', width / 2, 74, -129, 140, 48, {
        bg: 1714762,
        ink: 16777215,
      });
      for (let i = 0; i < 80; i++)
        props.cloud(
          stage,
          rng.range(-1600, width + 1600),
          rng.range(-540, -480),
          rng.range(-1500, depth + 1500),
          rng.range(1, 2.4),
          16185853,
        );
      return (
        floorPlane(stage.scene, -50, -150, width + 50, depth + 50, -0.45, mix(opts.edge, 15265526, 0.4), 'stone', 40),
        stage.finish({
          margin: [6, 24, 24, 24],
          fog: [900, 4e3],
        })
      );
    },
    // The Unova League: a gold and marble hall, stairs down to the south, side walls with round windows, a starry screen with
    // rings to the north, a dragon statue, braziers and gold motes. With the land floor asset the floor is drawn on honeycomb
    // tiles (floorWrap).
    unovaleague(opts) {
      const stage = makeScene(opts).sky(658986, 1711684),
        rng = stage.R,
        { W: width, H: depth } = stage,
        THREE = opts.T,
        centreX = width / 2,
        gold = 14267754,
        darkGold = 12753490,
        wood = 9067052,
        darkWood = 7226914,
        marble = 15525592,
        stone = 12564132,
        minX = -120,
        maxX = width + 120,
        minZ = -150,
        maxZ = depth + 40;
      (stage.ground(2759696, -42),
        stage.D.add('slab', (minX + maxX) / 2, -42, (minZ + maxZ) / 2, maxX - minX, 41.5, maxZ - minZ, darkGold),
        floorPlane(stage.scene, minX, minZ, maxX, maxZ, -0.45, gold, 'stone', 22));
      const stairWidth = 70;
      for (const side of [-1, 1]) {
        const from = side < 0 ? minX : centreX + stairWidth / 2,
          to = side < 0 ? centreX - stairWidth / 2 : maxX;
        (stage.D.add('slab', (from + to) / 2, -42, maxZ + 30, to - from, 41.5, 60, darkWood),
          stage.D.add('slab', (from + to) / 2, -0.5, maxZ + 2, to - from, 3, 4, gold),
          stage.D.add('slab', centreX + side * (stairWidth / 2 + 4), -0.5, maxZ, 8, 22, 8, stone),
          stage.D.add('slab', centreX + side * (stairWidth / 2 + 4), 21.5, maxZ, 11, 3, 11, gold));
      }
      for (let step = 0; step < 8; step++)
        stage.D.add('slab', centreX, -42, maxZ + 4 + step * 8, stairWidth, 41.5 - step * 5, 8, step & 1 ? darkGold : gold);
      for (const side of [-1, 1]) {
        const innerX = side < 0 ? -40 : width + 40,
          outerX = side < 0 ? minX : maxX,
          midX = (innerX + outerX) / 2,
          length = maxZ - minZ;
        stage.D.add('slab', midX, -0.5, (minZ + maxZ) / 2, Math.abs(outerX - innerX), 9, length, stone);
        for (let z = minZ + 10; z < maxZ - 4; z += 12) stage.D.add('cyl', innerX, 8.5, z, 3, 10, 3, marble);
        stage.D.add('slab', innerX, 18, (minZ + maxZ) / 2, 5, 3, length, marble);
        const wallX = outerX + side * 8;
        stage.D.add('slab', wallX, -0.5, (minZ + maxZ) / 2 - 20, 16, 240, length + 40, wood);
        for (let z = minZ + 30; z < maxZ; z += 56)
          (stage.D.add('slab', wallX - side * 8.5, 30, z, 1.5, 150, 44, darkWood),
            stage.D.add('slab', wallX - side * 9.5, 180, z, 1.5, 6, 48, gold));
        for (const z of [minZ + 70, (minZ + maxZ) / 2 + 30])
          (stage.D.add('slab', wallX - side * 9, 8.5, z, 2, 52, 30, 1708554),
            stage.D.add('cyl', wallX - side * 9, 60, z, 30, 2, 30, 1708554, 0, 0, Math.PI / 2),
            stage.D.add('slab', wallX - side * 10, 8.5, z - 17, 3, 56, 4, gold),
            stage.D.add('slab', wallX - side * 10, 8.5, z + 17, 3, 56, 4, gold));
        stage.D.add('slab', wallX, 239, (minZ + maxZ) / 2 - 20, 20, 8, length + 44, gold);
      }
      const frontZ = -26,
        backZ = minZ;
      (stage.D.add('slab', centreX, -0.5, (frontZ + backZ) / 2, width + 60, 8, frontZ - backZ, darkGold),
        stage.D.add('slab', centreX, 7.5, (frontZ - 14 + backZ) / 2, width + 40, 8, frontZ - 14 - backZ, gold));
      for (let x = -10; x <= width + 10; x += 9) Math.abs(x - centreX) > 34 && stage.D.add('cyl', x, 15, frontZ - 18, 3.4, 12, 3.4, marble);
      for (const side of [-1, 1]) {
        const from = side < 0 ? -14 : centreX + 34,
          to = side < 0 ? centreX - 34 : width + 14;
        (stage.D.add('slab', (from + to) / 2, 27, frontZ - 18, to - from, 3.5, 6, marble),
          stage.D.add('slab', centreX + side * 36, 15, frontZ - 18, 8, 22, 8, marble),
          stage.D.add('cone', centreX + side * 36, 37, frontZ - 18, 6, 9, 6, gold));
      }
      const screenZ = minZ - 6;
      (stage.D.add('slab', centreX, -0.5, screenZ - 8, maxX - minX + 40, 250, 10, wood),
        stage.G.add(centreX, 128, screenZ - 2, width - 40, 230, 1, 791088));
      for (let i = 0; i < 140; i++)
        stage.G.add(
          centreX + rng.range(-(width - 50) / 2, (width - 50) / 2),
          rng.range(20, 238),
          screenZ - 1.4,
          rng.range(1.2, 2.6),
          rng.range(1.2, 2.6),
          0.6,
          rng.chance?.(0.2) ? 12374783 : 16777215,
        );
      for (const [x, y, sizeX, sizeY, color] of [
        [centreX - 130, 170, 120, 40, 3820192],
        [centreX + 140, 140, 110, 34, 3111514],
        [centreX - 60, 60, 90, 26, 5913242],
      ])
        stage.G.add(x, y, screenZ - 1.7, sizeX, sizeY, 0.4, color);
      for (const [radius, color] of [
        [118, 2767520],
        [100, 6961840],
        [84, 3824336],
      ])
        props.ring(stage, centreX, 120, screenZ + 1, radius, color, 4);
      (props.ring(stage, centreX + 64, 214, screenZ + 2, 12, 16761402, 4),
        props.ring(stage, centreX - 30, 226, screenZ + 2, 12, 16734880, 4));
      for (const side of [-1, 1]) {
        const x = centreX + side * (width / 2 - 30);
        (props.pillar(stage, x, 15.5, minZ + 26, 230, 24, marble), stage.D.add('slab', x, 244, minZ + 26, 34, 8, 34, stone));
      }
      (stage.D.add('slab', centreX, 15.5, -96, 54, 10, 26, 10103322), stage.D.add('slab', centreX, 25.5, -96, 60, 3, 30, gold));
      for (const side of [-1, 1]) stage.DG.add('slab', centreX + side * 46, 16, -96, 10, 120, 6, 16773296);
      const picture = (file, sizeX, sizeY, x, y, z) => {
        const texture = new THREE.TextureLoader().load('/view3d/arenas/img/' + file);
        ((texture.colorSpace = THREE.SRGBColorSpace), (texture.magFilter = THREE.NearestFilter), (texture.minFilter = THREE.NearestFilter));
        const mesh = new THREE.Mesh(
          new THREE.PlaneGeometry(sizeX, sizeY),
          new THREE.MeshBasicMaterial({
            map: texture,
            transparent: true,
            alphaTest: 0.45,
            toneMapped: false,
          }),
        );
        return (mesh.position.set(x, y + sizeY / 2, z), stage.scene.add(mesh), mesh);
      };
      (picture('cosmic_wheel_pixel.png', 200, 200, centreX, 20, screenZ + 3),
        picture('dragon_statue_pixel.png', 96, 111, centreX, 28, -95));
      for (const side of [-1, 1])
        (stage.D.add('cone', centreX + side * 26, 15.5, -60, 7, 10, 7, gold), flame(stage, centreX + side * 26, 26, -60, 0.6));
      motes(stage, {
        colour: 16773296,
        count: 70,
        spread: 120,
        top: 200,
        size: 2.4,
      });
      const hasLand = !!globalThis.assets?.arena?.unovaleague?.bgLand,
        arena = stage.finish({
          patch: hasLand ? null : [[90, -6, 260, 24, -260, 0]],
          margin: [2, 28, 28, 28],
          fog: [900, 3200],
          fogColour: 2761792,
          room: [120, 100, 400, 100],
        });
      let honeycomb = null,
        floorCache = null;
      const image = new Image();
      ((image.onload = () => {
        honeycomb = image;
      }),
        (image.src = '/view3d/arenas/img/honeycomb_tile.png'));
      // The floor image on honeycomb tiles: the original shows through a soft ellipse in the middle. Kept for the last image.
      const honeycombFloor = (state) => {
        if (floorCache?.src === state.ground) return floorCache.c;
        if (!honeycomb) return null;
        const ground = state.ground,
          canvasWidth = ground.width,
          canvasHeight = ground.height,
          land = !!state.unovaleague?.land,
          tileScale = land ? 0.48 : 0.40625,
          canvas = document.createElement('canvas');
        ((canvas.width = canvasWidth), (canvas.height = canvasHeight));
        const ctx = canvas.getContext('2d'),
          tileSize = Math.round(32 * tileScale),
          tile = document.createElement('canvas');
        ((tile.width = tile.height = tileSize),
          tile.getContext('2d').drawImage(honeycomb, 0, 0, tileSize, tileSize),
          (ctx.fillStyle = ctx.createPattern(tile, 'repeat')),
          ctx.fillRect(0, 0, canvasWidth, canvasHeight));
        const left = (canvasWidth - state.unovaleague.W) / 2,
          maskX = left + state.unovaleague.W / 2,
          maskY = (canvasHeight - state.unovaleague.H) / 2 + state.unovaleague.H / 2,
          [radiusX, radiusY] = land ? [268 * tileScale, 128 * tileScale] : [250 * tileScale, 150 * tileScale],
          mask = document.createElement('canvas');
        ((mask.width = canvasWidth), (mask.height = canvasHeight));
        const maskCtx = mask.getContext('2d');
        (maskCtx.save(), maskCtx.translate(maskX, maskY), maskCtx.scale(radiusX, radiusY));
        const gradient = maskCtx.createRadialGradient(0, 0, 0.8, 0, 0, 1);
        return (
          gradient.addColorStop(0, '#000'),
          gradient.addColorStop(1, 'rgba(0,0,0,0)'),
          (maskCtx.fillStyle = gradient),
          maskCtx.beginPath(),
          maskCtx.arc(0, 0, 1, 0, Math.PI * 2),
          maskCtx.fill(),
          maskCtx.restore(),
          (maskCtx.globalCompositeOperation = 'source-in'),
          maskCtx.drawImage(ground, 0, 0),
          ctx.drawImage(mask, 0, 0),
          (floorCache = {
            src: ground,
            c: canvas,
          }),
          canvas
        );
      };
      return (
        (arena.floorWrap = (draw, state) => {
          if (!state?.unovaleague || !state.ground || !state.assets?.arena?.unovaleague?.bgLand) return draw();
          const floor = honeycombFloor(state);
          if (!floor) return draw();
          const original = state.ground;
          state.ground = floor;
          try {
            draw();
          } finally {
            state.ground = original;
          }
        }),
        arena
      );
    },
    // Wyndon Stadium, at night.
    wyndon(opts) {
      const stage = makeScene(opts).sky(919584, 3809872);
      return (
        stage.ground(2234926),
        bowl(stage, {
          apron: 80,
          tiers: 11,
          south: 5,
          concrete: [4864614, 4075608],
          wall: 2366006,
          board: 'WYNDON STADIUM',
          lights: 16774880,
          fill: 0.92,
        }),
        stars(stage, 400),
        stage.finish({
          margin: [12, 12, 0, 12],
          fog: [1400, 5400],
        })
      );
    },
    // An island in the sea: rocky hills far out with ledges, palms at the corners and boulders.
    sootoisle(opts) {
      const stage = makeScene(opts).sky(4165352, 14216956),
        rng = stage.R,
        { W: width, H: depth } = stage;
      (sea(stage, mix(opts.edge, 2779332, 0.25), {
        y: -1.2,
        from: 60,
      }),
        terrain(stage, {
          start: 380,
          slope: 1.6,
          north: 1.2,
          south: 0.5,
          sides: 1,
          bumps: 0.5,
          low: 14208952,
          high: 15788760,
          full: 260,
          max: 520,
          cell: 32,
          step: 16,
          range: 1300,
          smooth: 'rock',
          bump: 22,
        }),
        scatter(
          stage,
          {
            count: 70,
            d0: 420,
            d1: 900,
          },
          (x, z, y, random) => {
            y > 80 && stage.D.add('slab', x, y, z, random.range(20, 36), 5, random.range(20, 36), random.pick([5941328, 4888642]));
          },
        ));
      for (const [x, z] of [
        [-8, -6],
        [-10, depth + 4],
        [width + 8, -6],
        [width + 10, depth + 4],
      ])
        props.palm(stage, x, 0, z, 1.1);
      return (
        scatter(
          stage,
          {
            count: 26,
            d0: 50,
            d1: 320,
          },
          (x, z, y, random) =>
            props.boulder(stage, x, -1.2, z, random.range(8, 22), random.pick([6975096, 8027784]), null, random.range(0, 2)),
        ),
        pebbles(stage, 7, [6975096, 8027784, 5922408], 40, 40, 300),
        stage.finish({
          margin: [30, 40, 30, 40],
          fog: [1200, 4600],
        })
      );
    },
    // Area Zero: dark crater walls, crystals, a glowing disc with rings to the north, motes and stars.
    areazero(opts) {
      const stage = makeScene(opts).sky(459794, 2363960),
        rng = stage.R,
        { W: width } = stage;
      return (
        stage.ground(1313826, -0.5, 'stone'),
        terrain(stage, {
          start: 60,
          slope: 0.9,
          north: 1.3,
          south: 0.15,
          sides: 1,
          bumps: 0.7,
          low: 1971248,
          high: 3811930,
          full: 360,
          max: 540,
          cell: 30,
          step: 15,
          range: 1e3,
          smooth: 'rock',
        }),
        scatter(
          stage,
          {
            count: 90,
            d0: 40,
            d1: 420,
            noSouth: true,
          },
          (x, z, y, random) => props.crystal(stage, x, y, z, random.range(1, 3.2), random.pick([5239008, 7328511, 11566335, 9107711])),
        ),
        props.disc(stage, width / 2, 70, -120, 44, 6299808),
        props.ring(stage, width / 2, 70, -118, 50, 14192895, 7),
        props.ring(stage, width / 2, 70, -117, 36, 15780095, 4),
        motes(stage, {
          count: 260,
          colour: 9107711,
          fall: -0.2,
          size: 2.6,
          glow: true,
          top: 300,
        }),
        stars(stage, 500, 13154559),
        pebbles(stage, 4, [2760768, 3811928, 2234932], 80, 30, 300),
        stage.finish({
          margin: 6,
          fog: [520, 2500],
          room: [80, 80, 400, 80],
        })
      );
    },
    // Spear Pillar: ruins on a plateau above the clouds, snowy broken pillars, an altar with a red orb and two rings, a gate and braziers.
    spearpillar(opts) {
      const stage = makeScene(opts).sky(461342, 2502746),
        rng = stage.R,
        { W: width, H: depth } = stage;
      (stage.ground(1712184, -440),
        plateau(stage, {
          d: [100, 70, 60, 70],
          depth: 90,
          top: mix(opts.edge, 8027792, 0.3),
          side: 4869728,
          under: 1.2,
        }));
      for (let x = -20; x <= width + 20; x += 80)
        Math.abs(x - width / 2) > 70 &&
          props.pillar(stage, x, 0, -52, rng.range(60, 130), 14, 10133680, rng.chance(0.5), {
            snow: 15265528,
            moss: x % 160 < 80 ? 4086344 : null,
          });
      for (let z = 20; z <= depth; z += 70)
        (props.pillar(stage, -52, 0, z, rng.range(40, 110), 14, 10133680, rng.chance(0.6), {
          snow: 15265528,
          moss: z % 140 < 70 ? 4086344 : null,
        }),
          props.pillar(stage, width + 52, 0, z, rng.range(40, 110), 14, 10133680, rng.chance(0.6), {
            snow: 15265528,
          }));
      for (let step = 0; step < 4; step++)
        stage.D.add('slab', width / 2, 0, -60 - step * 8, 100 - step * 16, (step + 1) * 5, 8.4, mix(9080736, 0, step * 0.04));
      (stage.D.add('slab', width / 2, 20, -86, 24, 14, 14, 6957626),
        stage.DG.add('ball', width / 2, 30, -78, 6, 6, 6, 16734826),
        props.ring(stage, width / 2 - 42, 70, -82, 26, 6986495, 5),
        props.ring(stage, width / 2 + 42, 70, -82, 26, 16738954, 5));
      for (let i = 0; i < 6; i++)
        props.peak(
          stage,
          width / 2 + rng.range(-900, 900),
          -440,
          rng.range(-1300, -500),
          rng.range(260, 420),
          rng.range(600, 900),
          3817560,
          13160680,
          9,
          0.6,
        );
      for (let i = 0; i < 60; i++)
        props.cloud(
          stage,
          rng.range(-1600, width + 1600),
          rng.range(-420, -360),
          rng.range(-1500, depth + 1500),
          rng.range(1, 2.4),
          4739706,
        );
      {
        const rockRng = rngOf(opts.seed * 61 + 5);
        for (let i = 0; i < 70; i++) {
          const angle = rockRng.range(0, Math.PI * 2),
            distance = rockRng.range(30, 90),
            x = width / 2 + Math.cos(angle) * (width / 2 + distance),
            z = depth / 2 + Math.sin(angle) * (depth / 2 + distance);
          if (z > depth + 10) continue;
          const size = rockRng.range(3, 9);
          stage.D.add(
            'rock',
            x,
            -0.5,
            z,
            size * rockRng.range(1, 1.8),
            size * 0.7,
            size,
            rockRng.pick([9080736, 8028048, 10133680]),
            rockRng.range(0, 3),
          );
        }
      }
      {
        floorPlane(stage.scene, -68, -96, width + 68, depth + 56, -0.2, mix(opts.edge, 9080736, 0.4), 'stone', 30);
        for (const side of [-1, 1]) {
          const x = width / 2 + side * 74;
          props.pillar(stage, x, 0, -110, 150, 20, 11054784, false, {
            snow: 15265528,
          });
        }
        (stage.D.add('slab', width / 2 - 30, 166, -110, 120, 14, 26, 11054784, 0, 0, 0.06),
          stage.D.add('rock', width / 2 + 48, 0, -96, 34, 14, 22, 10133680, 0.4),
          stage.D.add('slab', width / 2 - 30, 180, -110, 110, 2, 22, 15265528, 0, 0, 0.06));
        for (const side of [-1, 1]) {
          const x = width / 2 + side * 58,
            z = -50;
          (stage.D.add('cyl', x, 0, z, 5, 20, 5, 6975098),
            stage.D.add('taper', x, 20, z, 14, 6, 14, 4869720, 0, Math.PI, 0),
            stage.D.add('cyl', x, 14, z, 15, 2, 15, 5922408),
            stage.D.shadow(x, 0, z, 9),
            flame(stage, x, 19, z, 1));
        }
      }
      return (
        stars(stage, 700),
        stage.finish({
          margin: [4, 24, 24, 24],
          fog: [900, 3800],
        })
      );
    },
    // The Distortion World: a floating plateau, floating rocks, rising motes and stars.
    distortionworld(opts) {
      const stage = makeScene(opts).sky(395290, 1841222),
        rng = stage.R;
      (stage.ground(329231, -2400),
        plateau(stage, {
          d: 30,
          depth: 60,
          top: mix(opts.edge, 10123912, 0.2),
          side: 5915736,
          under: 2.5,
          hang: 14,
        }));
      for (let i = 0; i < 46; i++) {
        const [x, z] = stage.ring(rng.range(0, Math.PI * 2), rng.range(140, 1e3));
        props.floater(stage, x, rng.range(-260, 420), z, rng.range(0.6, 2.2), rng.pick([8018542, 6965856, 9071226]));
      }
      return (
        motes(stage, {
          count: 220,
          colour: 8035071,
          fall: -0.25,
          size: 3,
          glow: true,
          top: 500,
          base: -200,
        }),
        stars(stage, 400, 10465535),
        pebbles(stage, 6, [8018542, 6965856, 9071226], 40, 10, 28),
        stage.finish({
          margin: 8,
          fog: [800, 3400],
        })
      );
    },
    // Route 103: grassy hills, trees, the sea and a beach to the east, grass and a garden.
    route103(opts) {
      const stage = makeScene(opts).sky(5217256, 14348543),
        rng = stage.R,
        { W: width, H: depth } = stage;
      return (
        stage.ground(5216830, -0.5, 'grass'),
        terrain(stage, {
          start: 150,
          slope: 0.25,
          north: 1,
          south: 0.2,
          sides: 0.6,
          bumps: 0.8,
          low: 5216830,
          high: 4095538,
          full: 120,
          max: 170,
          cell: 32,
          step: 8,
          range: 1100,
          skip: (x) => x > width + 170,
          smooth: true,
        }),
        forest(stage, 190, {
          d0: 34,
          d1: 700,
          a0: Math.PI * 0.95,
          a1: Math.PI * 2.02,
        }),
        forest(stage, 30, {
          d0: 60,
          d1: 500,
          a0: Math.PI * 0.55,
          a1: Math.PI * 0.95,
        }),
        stage.D.add('slab', width + 1180, -0.45, depth / 2, 2e3, 0.3, 5e3, 3833560),
        stage.D.add('slab', width + 175, -0.45, depth / 2, 30, 0.5, 5e3, 15128736),
        scatter(
          stage,
          {
            count: 40,
            d0: 34,
            d1: 220,
            a0: Math.PI * 0.4,
            a1: Math.PI * 1.1,
          },
          (x, z, y) => props.grass(stage, x, y, z, 1.2),
        ),
        garden(stage, 11, {
          skip: (x) => x > width + 150,
        }),
        stage.finish({
          margin: [4, 30, 30, 30],
          fog: [1200, 4400],
        })
      );
    },
    // Route 30: grassy hills with paths to the west, east and north, trees, fences, a sign, a house and a garden.
    route30(opts) {
      const stage = makeScene(opts).sky(5611754, 14479615),
        rng = stage.R,
        { W: width, H: depth } = stage,
        pathColor = 14205066;
      stage.ground(5941320, -0.5, 'grass');
      const pathX = width * 0.923,
        pathZ = depth * 0.48,
        onPath = (x, z) => Math.abs(z - pathZ) < 26 || (Math.abs(x - pathX) < 26 && z < 0);
      terrain(stage, {
        start: 160,
        slope: 0.22,
        north: 1,
        south: 0.2,
        sides: 0.7,
        bumps: 0.8,
        low: 5941320,
        high: 4622904,
        full: 120,
        max: 160,
        cell: 32,
        step: 8,
        range: 1100,
        skip: onPath,
        smooth: true,
      });
      for (let x = -30; x > -1300; x -= 20) stage.D.add('slab', x, -0.45, pathZ + Math.sin(x * 0.01) * 6, 21, 0.6, 18, pathColor);
      for (let x = width + 30; x < width + 1300; x += 20)
        stage.D.add('slab', x, -0.45, pathZ + Math.sin(x * 0.012) * 6, 21, 0.6, 18, pathColor);
      for (let z = -30; z > -1300; z -= 20) stage.D.add('slab', pathX + Math.sin(z * 0.01) * 6, -0.45, z, 18, 0.6, 21, pathColor);
      (scatter(
        stage,
        {
          count: 170,
          d0: 40,
          d1: 760,
        },
        (x, z, y, random) => {
          !onPath(x, z) &&
            (z < depth + 60 || random.chance(0.25)) &&
            props.tree(stage, x, y, z, random.range(0.9, 1.5), random.pick(GREENS));
        },
      ),
        scatter(
          stage,
          {
            count: 46,
            d0: 30,
            d1: 240,
          },
          (x, z, y) => {
            onPath(x, z) || props.grass(stage, x, y, z, 1.2);
          },
        ),
        props.fence(stage, -20, pathX - 30, -40),
        props.fence(stage, pathX + 30, width + 20, -40),
        stage.D.add('cyl', -34, 0, pathZ - 26, 3, 14, 3, 8016946),
        sign(stage, 'ROUTE 30', -34, 12, pathZ - 24.6, 34, 14, {
          bg: 10119742,
          ink: 16777215,
          upright: true,
        }),
        props.house(
          stage,
          pathX + 90,
          Math.min(stage.heightAt(pathX + 50, -350), stage.heightAt(pathX + 130, -410)),
          -380,
          90,
          64,
          42,
          15787728,
          13126202,
        ));
      {
        const gardenRng = rngOf(opts.seed * 71 + 3),
          flowerColors = [
            [16774384, 16769126],
            [16738954, 16774384],
            [16756794, 16769126],
            [11570431, 16774384],
          ];
        for (let i = 0; i < 90; i++) {
          const [x, z] = stage.ring(gardenRng.range(0, Math.PI * 2), gardenRng.range(30, 420));
          if (onPath(x, z) || (z > depth + 40 && gardenRng.chance(0.7))) {
            gardenRng.next();
            continue;
          }
          const y = stage.heightAt(x, z);
          props.bush(stage, x, y, z, gardenRng.range(0.8, 1.5), gardenRng.pick(GREENS)[0]);
        }
        for (let i = 0; i < 70; i++) {
          const [x, z] = stage.ring(gardenRng.range(0, Math.PI * 2), gardenRng.range(26, 200));
          onPath(x, z) || props.flowers(stage, x, z, stage.heightAt(x, z), gardenRng.range(0.8, 1.2), gardenRng.pick(flowerColors));
        }
        for (let i = 0; i < 40; i++) {
          const [x, z] = stage.ring(gardenRng.range(0, Math.PI * 2), gardenRng.range(30, 300));
          if (onPath(x, z)) continue;
          const size = gardenRng.range(3, 8);
          stage.D.add(
            'rock',
            x,
            stage.heightAt(x, z) - 1,
            z,
            size * 1.3,
            size * 0.7,
            size,
            gardenRng.pick([9079424, 10131082, 8026738]),
            gardenRng.range(0, 3),
          );
        }
      }
      return stage.finish({
        margin: 22,
        fog: [1200, 4400],
      });
    },
    // The Bell Tower: autumn hills, the pagoda, a house, autumn trees, falling leaves and an autumn garden.
    belltower(opts) {
      const stage = makeScene(opts).sky(5935832, 16178352),
        rng = stage.R,
        { W: width, H: depth } = stage,
        leafColors = [
          [14702122, 15769648],
          [14172190, 15908928],
          [15769648, 14702122],
          [13122078, 15235120],
        ];
      (stage.ground(13137962, -0.5, 'leaf'),
        terrain(stage, {
          start: 170,
          slope: 0.22,
          north: 1,
          south: 0.2,
          sides: 0.7,
          bumps: 0.8,
          low: 13137962,
          high: 11034148,
          full: 120,
          max: 160,
          cell: 32,
          step: 8,
          range: 1100,
          smooth: true,
        }),
        props.pagoda(stage, width + 170, -110, 9, 74, 9058858, 3424346, 15253584));
      for (let z = -60; z < -10; z += 12) stage.D.add('slab', width + 170 - (z + 60) * 1.2, -0.4, z, 20, 0.5, 13, 11577496);
      return (
        props.house(stage, -150, 0, 40, 76, 54, 32, 10119748, 5914672),
        scatter(
          stage,
          {
            count: 150,
            d0: 40,
            d1: 760,
          },
          (x, z, y, random) => {
            Math.hypot(x - width - 170, z + 110) > 90 &&
              Math.hypot(x + 150, z - 40) > 70 &&
              (z < depth + 60 || random.chance(0.25)) &&
              props.tree(stage, x, y, z, random.range(0.9, 1.5), random.pick(leafColors), 5913126);
          },
        ),
        motes(stage, {
          count: 220,
          colour: 15764010,
          fall: 0.35,
          size: 3.6,
          sway: 22,
        }),
        garden(stage, 12, {
          greens: [
            [13129770, 14712874],
            [14182954, 15768112],
            [11029028, 13134378],
          ],
          colours: [
            [16769126, 16774384],
            [16747066, 16769126],
          ],
          flowers: 30,
          stones: [11577496, 10130568],
        }),
        stage.finish({
          patch: [
            [-8, 36, 28, 66, 44, 0],
            [444, -6, 38, 110, -72, 0],
          ],
          margin: [4, 0, 24, 0],
          fog: [1100, 4200],
        })
      );
    },
    // The Lily of the Valley conference: a stadium on grass with the sea beyond.
    lilyvalley(opts) {
      const stage = makeScene(opts).sky(4887782, 14348028),
        { W: width, H: depth } = stage;
      return (
        sea(stage, 3044040, {
          y: -1.4,
          from: 560,
        }),
        stage.D.add('slab', width / 2, -1.4, depth / 2, width + 1e3, 1, depth + 1e3, 5216840),
        bowl(stage, {
          apron: 70,
          tiers: 10,
          south: 5,
          concrete: [14673650, 13030118],
          wall: 9085124,
          board: 'LILY OF THE VALLEY',
          fill: 0.88,
        }),
        stage.finish({
          margin: [12, 12, 0, 12],
          fog: [1400, 5400],
        })
      );
    },
    // The Silver Conference: a stadium on grass, a forest around it and a mountain to the north.
    silverconf(opts) {
      const stage = makeScene(opts).sky(5939434, 14479359),
        rng = stage.R,
        { W: width, H: depth } = stage;
      (stage.ground(4160058, -0.5, 'grass'),
        stage.D.add('slab', width / 2, -0.46, depth / 2, width + 130, 0.12, depth + 130, 13137982),
        bowl(stage, {
          apron: 62,
          tiers: 10,
          south: 5,
          concrete: [10128072, 8812214],
          wall: 5917318,
          board: 'SILVER CONFERENCE',
          fill: 0.9,
        }));
      const treeStart = stage.bowlTop + 40;
      for (let i = 0; i < 220; i++) {
        const [x, z] = stage.ring(rng.range(0, Math.PI * 2), rng.range(treeStart, treeStart + 700));
        (z > depth + 80 && rng.chance(0.7)) || props.tree(stage, x, 0, z, rng.range(1.2, 2), rng.pick(GREENS));
      }
      return (
        props.peak(stage, width / 2 + 260, 0, -1700, 1100, 950, 6975616, SNOW, 10, 0.5),
        pebbles(stage, 8, [9079424, 10131082], 30, stage.bowlTop + 30, stage.bowlTop + 300),
        stage.finish({
          margin: [9, 9, 0, 9],
          fog: [1600, 6400],
        })
      );
    },
  };
export { TABLE };
