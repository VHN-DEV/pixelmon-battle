// Engine patch 119-shadow-lugia: Recover as the anime has it, for both Lugias: its own body lights up (Mewtwo's in the fourth film, Latias's
// in EE11), pale blue, its wings folded before it, and is healed as they are flung open. The engine wound another bird's purple ribbons and
// feathers round it. What it does, and when, is that move's: half of the health back at tick 46, once a battle for a computer player.

const PB_SL_HEAL = { body: [236, 249, 255], edge: [150, 218, 255], stops: [[0, [255, 255, 255], 1], [0.45, [170, 226, 255], 1], [1, [70, 150, 230], 0]] }; // prettier-ignore

function* pbSlRecover(b, user, target, move, { glow }) {
  const rng = b.vrng, HEALS = 46, FADES = 24, { heatRgb, heatTint } = user; // prettier-ignore
  let light = 0;
  user.recoverUses32 = (user.recoverUses32 || 0) + 1;
  const visual = b.visual({
    layer: 'depth',
    y: () => user.y - 0.7,
    draw: (ctx, t) => {
      const { x, y } = user.pt('center');
      if (!user.hidden) glow(ctx, x, y, user.bodyH * (1.05 + 0.06 * Math.sin(t * 0.25)) * light, PB_SL_HEAL.edge, 0.6 * light);
    },
  });
  /** Its body and its edge as bright as `light` has them; `count` motes of it rise all over the body. */
  const shines = (count) => {
    Object.assign(user, { heatRgb: PB_SL_HEAL.body, heatTint: 0.86 * light });
    if (light > 0.15) pbMtRim(user, PB_SL_HEAL.edge);
    b.addLight(user.x, user.y - user.z - user.bodyH / 2, user.bodyH * 1.4, PB_SL_HEAL.edge, 0.3 * light, 1);
    for (let n = 0; n < count; n++)
      b.fx.add({ x: user.x + rng.range(-0.6, 0.6) * user.bodyH, y: user.y + rng.range(-4, 6), z: user.z + rng.range(0, 0.8) * user.bodyH, vz: rng.range(0.7, 1.8), life: rng.int(20, 34), size: rng.range(1.6, 3), size1: 0, stops: PB_SL_HEAL.stops, shape: 'px', glow: 0.8 }); // prettier-ignore
  };
  try {
    // It folds its wings before it and lights up, brighter and brighter...
    b.sfx('psy_loop', 0.4, user.x, 1.2);
    for (let i = 0; i < HEALS; i++) {
      pbLsHold(user, 'WingsBurst', i < 8 ? i >> 2 : 2 + (Math.floor((i - 8) / 10) % 2));
      light = pbLmEaseOut(Math.min(1, i / 34)) * (0.94 + 0.06 * Math.sin(i * 0.5));
      if (i % 12 === 4) b.sfx('heal', 0.25 + i / 200, user.x, 0.7 + i / 100);
      shines(1 + (i >> 4));
      yield;
    }
    // ... flings them open, and is whole again.
    const at = pbMtHeal(b, user);
    b.sfx('wing_flap', 0.9, user.x, 0.8);
    b.fx.add({
      x: at.x,
      y: at.y,
      life: 18,
      size: user.bodyH * 0.3,
      size1: user.bodyH * 1.1,
      stops: PB_SL_HEAL.stops,
      shape: 'ring',
      width: 4,
    });
    pbLmBurst(b, user, { stops: PB_SL_HEAL.stops, count: 30, ring: 0, speed: [1.4, 4.2] });
    for (let i = 0; i < FADES; i++) {
      pbLsHold(user, 'WingsBurst', i < 15 ? 5 + Math.floor(i / 5) : 8);
      light = Math.max(0, 1 - i / 18);
      shines(light > 0.3 ? 1 : 0);
      yield;
    }
    pbTfRest(user);
    for (let i = 0; i < 6; i++) yield;
  } finally {
    visual.dead = true;
    Object.assign(user, { heatRgb, heatTint, freezeFrame: null });
  }
}
pbSlRecover.drawnFlat = true; // (the 2.5D view would put a green ring of its own under it)
PB_LS_LOOKS.Recover = pbSlRecover;
