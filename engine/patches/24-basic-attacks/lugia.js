// Engine patch 24-basic-attacks: Lugia's and Shadow Lugia's, in the poses of the Smash sheet (tools/sprites/lugia-smash.js).

/**
 * A breath of wind from the mouth while flying: the sheet's five frames, the last two breaking up, drawn turned at the foe.
 * @param {{x: number, y: number}} foe
 */
function pbLsAirBlow(b, f, foe) {
  const way = pbLmAngle(pbLmMouth(f, f.ang), pbLmBody(foe)), life = 18;
  b.sfx('wind', 0.5, f.x, 1.1);
  b.visual({
    layer: 'top',
    life,
    draw: (ctx, t, age) => {
      if (PB_LS_FX.ready && !f.hidden)
        pbFxPieceAt(ctx, pbFxOnce(PB_LS_FX.breath.blast, age / life), pbLmOrbAtMouth(f, way, 0, false), f.scale * 1.2, { angle: way, alpha: (life - age) / 5 });
    },
  });
}

/**
 * The basic attacks: the pose, the blow's type and power, and its hits: [frame, share of the damage, knockback].
 * air / ground: only while flying / standing; up: best against a foe above it; push: throws the foe back; reach: a strike from afar,
 * this far; starts(b, f, foe): drawn as it begins; effect(b, f, foe, n): drawn as its hit n (from 0) lands; fx, sfx: the engine's hit
 * effect and sound.
 */
const PB_LS_STRIKES = [
  { anim: 'WingCombo', type: 'normal', power: 40, hits: [[2, 0.3, 0.8], [6, 0.3, 0.8], [9, 0.4, 2.6]] },
  { anim: 'TailSweep', type: 'normal', power: 40, hits: [[5, 0.4, 0.8], [6, 0.6, 4]], push: true },
  { anim: 'LowHeadbutt', type: 'psychic', power: 30, hits: [[3, 1, 2.8]], ground: true },
  { anim: 'HeadWhip', type: 'psychic', power: 30, hits: [[3, 0.6, 0.8], [5, 0.4, 2.2]], ground: true, up: true },
  { anim: 'IceSlam', type: 'ice', power: 40, hits: [[5, 0.6, 0.8], [6, 0.4, 3]], ground: true, fx: 'ice' },
  { anim: 'Somersault', type: 'normal', power: 40, hits: [[3, 0.3, 0.6], [5, 0.3, 0.6], [7, 0.4, 2.4]], air: true },
  { anim: 'TailThrust', type: 'dragon', power: 40, hits: [[7, 0.7, 0.8], [8, 0.3, 4]], air: true, push: true },
  { anim: 'TailDrop', type: 'normal', power: 40, hits: [[3, 0.5, 0.8], [4, 0.5, 2.6]], air: true },
  { anim: 'AirBlow', type: 'flying', cat: 'spec', power: 30, hits: [[1, 1, 3]], air: true, push: true, reach: 95, effect: pbLsAirBlow, fx: 'wind', sfx: 'whirl' },
];

/** Its poses for the engine's quick actions. */
const PB_LS_BASIC = { strikes: PB_LS_STRIKES, quick: { dodge: 'Roll', 'dash-in': 'Glide', chase: 'Glide' } };

/** Every Pokémon with basic attacks of its own, by dex: its strikes, and its poses for dodging and dashing. */
const PB_BASIC_ATTACKS = { '0249': PB_LS_BASIC, '0249-0001': PB_LS_BASIC };
