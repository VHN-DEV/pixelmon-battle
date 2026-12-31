// Engine patch 118-own-strength: Sandstorm for all who are no mole, as the anime has it (Boldore's in EP745, Copperajah's in EP1291): its user
// stays where it stands and sand whirls round it, from the ground to over its head, until it breaks out over the arena. The engine drew it
// for Dugtrio: whoever used it, Lugia or Tyranitar, sank into the ground, and three heads of Dugtrio came up in its place.

/** The whirling sand's shades (pbLsDrawStorm), and its colours in the air: from the first tick of a grain to its last. */
const PB_OS_SAND = { air: [[120, 84, 44], 0.3], haze: [[232, 200, 140], 0.14], 0: [[250, 232, 188], 0.95], 1: [[222, 182, 116], 0.9], 2: [[158, 116, 66], 0.8] }; // prettier-ignore
const PB_OS_SAND_STOPS = [[0, [250, 232, 188], 1], [0.5, [222, 182, 116], 0.95], [1, [158, 116, 66], 0]]; // prettier-ignore

/**
 * The engine's move, tick for tick: 54 ticks of rising sand, then the wave of it, which brings the sandstorm.
 * @param {{dust: Function, sandWave: Function}} engine  its puffs of dust and the wave of sand that rolls over the arena
 */
function* pbOsSandstorm(b, user, { dust, sandWave }) {
  const rng = b.vrng, RISES = 54, FADES = 16, sound = `sand${user.side}`; // prettier-ignore
  const height = user.z + Math.max(user.bodyH * 1.2, user.bodyH + 20), half = Math.max(height / 2.4, user.radius * 1.9, user.anim_('Idle').w * user.scale * 0.42), storm = { x: user.x, y: user.y, rise: 0, wide: 1, alpha: 1 }; // prettier-ignore
  const visuals = pbLsRaiseStorm(b, storm, height, half, user.scale * 0.65, PB_OS_SAND);
  /** Grains of sand that whirl with it; `out`: how fast they fly off. */
  const grains = (count, out, life) => {
    for (let n = 0; n < count; n++) {
      const a = rng.range(0, Math.PI * 2), high = rng.range(0, storm.rise), r = half * (0.4 + 0.7 * high), speed = rng.range(0.6, 1.4) * out; // prettier-ignore
      b.fx.add({ x: storm.x + Math.cos(a) * r, y: storm.y + Math.sin(a) * r * 0.35, z: high * height, vx: -Math.sin(a) * 3 + Math.cos(a) * speed, vy: Math.cos(a) * 1.1 + Math.sin(a) * speed * 0.6, vz: rng.range(0.3, 1.4), grav: 0.05, life: rng.int(life, life * 1.8), size: rng.range(1.2, 2.4), stops: PB_OS_SAND_STOPS, shape: n % 2 ? 'streak' : 'px', stretch: 3, add: false }); // prettier-ignore
    }
  };
  try {
    // 1. The sand rises round it, faster and faster.
    user.play('Charge', { loop: true });
    b.sfx('og11_burrow_grind', 0.5, user.x);
    b.loopStart(sound, 'og11_wind_bed', 0.5, user.x);
    for (let i = 0; i < RISES; i++) {
      const u = (i + 1) / RISES;
      Object.assign(storm, { x: user.x, y: user.y, rise: pbLmEaseOut(u), alpha: Math.min(1, 4 * u) });
      grains(1 + Math.floor(3 * u), 0.6, 10);
      if (i % 6 === 0) dust(b, user.x + rng.range(-1, 1) * half * 0.5, user.y, 2, 1.1);
      if (i % 14 === 6) b.sfx('og11_burrow_grind', 0.3 + 0.2 * u, user.x);
      b.shakeAdd(0.006 + 0.014 * u);
      yield;
    }
    // 2. It breaks out, and rolls over the arena.
    user.play('Shoot');
    b.sfx('mf4_typhoon', 0.65, user.x, 0.9);
    b.sfx('whirl', 0.6, user.x, 0.55);
    b.shakeAdd(0.4);
    b.punch(0.08);
    b.fx.add({ x: user.x, y: user.y, life: 22, size: half * 0.4, size1: half * 2.6, stops: PB_OS_SAND_STOPS, shape: 'ring', layer: 'ground', width: 4, add: false }); // prettier-ignore
    grains(50, 4.5, 16);
    const wave = sandWave(b, user.x < b.W / 2 ? 1 : -1), starts = () => (b.sand11 = { left: 10, next: b.tick + 60, by: user }); // prettier-ignore
    if (!b.rk) b.text(b.cam.x, b.cam.y - 10, 'A SANDSTORM KICKED UP!', { kind: 'status', color: '#f0d890', life: 80 });
    for (let i = 1; wave.age < wave.life * 0.8; i++) {
      Object.assign(storm, { wide: 1 + 0.07 * i, alpha: Math.max(0, 1 - i / FADES) });
      if (wave.age === Math.round(wave.life * 0.35)) starts();
      yield;
    }
    if (!b.sand11) starts();
    user.play('Idle', { loop: true });
  } finally {
    for (const visual of visuals) visual.dead = true;
    b.loopStop(sound);
  }
}
