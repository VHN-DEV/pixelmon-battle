// A 3D move is as large as its user makes it, like the 2D one it stands for: engine patch 39-effect-size runs a move in a space `k`
// times as coarse as the arena (fighter.action.pbSpace). Its 3D effect plays in that space too: what it looks at (the fighters, beams,
// particles and texts, the points of the models) is divided by k, and what it draws is multiplied by k. With k = 1 nothing changes.

import * as THREE from '/vendor/three/three.bundle.js';

/** What is a length on a particle, of those the effects look at. */
const PARTICLE_LENGTHS = ['x', 'y', 'z', 'vx', 'vy', 'vz'];

/** The space the 3D effect of a move plays in, and the view's hooks as they are in there. */
export class MoveSpace {
  /**
   * @param battle the 2D battle
   * @param env the view's hooks, those of Moves3D's Kit: fx, vfx, lift3, anchor...
   */
  constructor(battle, env) {
    this.battle = battle;
    this.k = 1;
    this.seen = new WeakMap(); // particle -> it as its move sees it (particle())
    const { fx, vfx } = env,
      place = new THREE.Vector3(),
      grown = (pos) => (this.k === 1 ? pos : place.copy(pos).multiplyScalar(this.k)),
      // (a loop's middle number is no length: how wide its hole is)
      grownSize = (size, shape) =>
        typeof size === 'number' ? size * this.k : size.map((length, i) => (shape === 'loop' && i === 1 ? length : length * this.k)),
      // `object` with some of its functions or values (getters) replaced
      withOwn = (object, own) => Object.create(object, Object.getOwnPropertyDescriptors(own)),
      textsInside = () => battle.texts.map((text) => ({ ...text, x: text.x / this.k, y: text.y / this.k })),
      cameraInside = () => ({ position: vfx.env.camera.position.clone().multiplyScalar(1 / this.k) });
    /** The hooks for the Kit; space is this object, for what the Kit runs later (its spawn). */
    this.env = {
      ...env,
      space: this,
      b: withOwn(battle, {
        get texts() {
          return textsInside();
        },
      }),
      lift3: (x, y, out) => env.lift3(x * this.k, y * this.k, out).multiplyScalar(1 / this.k),
      anchor: (fighter, name, out) => env.anchor(fighter, name, out)?.multiplyScalar(1 / this.k) ?? null,
      fx: withOwn(fx, {
        solid: (shape, additive, pos, sizeX, sizeY, sizeZ, ...look) =>
          fx.solid(shape, additive, grown(pos), sizeX * this.k, sizeY * this.k, sizeZ * this.k, ...look),
        sprite: (additive, pos, width, height, ...look) => fx.sprite(additive, grown(pos), width * this.k, height * this.k, ...look),
      }),
      vfx: withOwn(vfx, {
        env: withOwn(vfx.env, {
          get camera() {
            return cameraInside();
          },
        }),
        sprite: (cell, additive, pos, width, height, ...look) =>
          vfx.sprite(cell, additive, grown(pos), width * this.k, height * this.k, ...look),
        mesh: (shape, additive, pos, scale, ...look) => vfx.mesh(shape, additive, grown(pos), grownSize(scale, shape), ...look),
        trail: (key, point, width, ...look) => vfx.trail(key, grown(point), width * this.k, ...look),
        light: (pos, color, intensity, reach = 110) => vfx.light(grown(pos), color, intensity, reach * this.k),
      }),
    };
  }
  /** Runs code of an effect whose move plays in a space k times as coarse as the arena. */
  run(k, code) {
    const from = this.k;
    this.k = k;
    try {
      return this.battle.pbInSpace(k, code);
    } finally {
      this.k = from;
    }
  }
  /** A particle of a move that plays in a space k times as coarse, as it is in there: the same object each time, that follows it. */
  particle(particle, k) {
    if (k === 1) return particle;
    let seen = this.seen.get(particle);
    if (!seen) {
      const own = PARTICLE_LENGTHS.map((name) => [name, { get: () => particle[name] / k }]);
      this.seen.set(particle, (seen = Object.create(particle, Object.fromEntries(own))));
    }
    return seen;
  }
}
