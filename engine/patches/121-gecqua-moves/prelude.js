// Engine patch 121-gecqua-moves: Gecqua's moves drawn with the effects and the poses of XxAlexsmashxX's Smash-style sheet: the atlas
// public/assets/fx/gecqua-smash.png (tools/sprites/gecqua-smash-fx.js). Its poses are anims of its own sprite (tools/sprites/gecqua.js), as its
// whole body comes from that sheet.
//
// None of its moves is new: each is a look of its own (PB_GQ_LOOKS, patch 54) of a move it has, with the move's own name, power, range,
// cooldown and effects; for everybody else the move stays as it was. What the games' makers tell of it goes first: it "launches springy balls
// of water from its tail" and "maneuvers shrewdly while putting on airs" (serebii.net/windswaves/pokemon.shtml).
//
//   its water (water-looks.js)
//     Water Pulse     a springy ball of water swells on the end of its tail; it flicks it over its head, and the ball bounces along the ground
//                     to the target and bursts there into the rings of the pulse.
//     Water Gun       a jet from its mouth, that breaks on the target in the sheet's foam.
//     Hydro Pump      it leaps up, turns head down, and drenches the target from above.
//     Hydro Cannon    it breathes in, a ball swells before its mouth, and out of it comes the great beam of its Final Smash.
//     Whirlpool       it spins; a whirl leaves it, runs over to the target and winds itself up round it.
//     Water Pledge    as Blastoise's (patch 59), with the geysers of its own sheet.
//     Aqua Jet        a wave rises under it, and it rides that into the target.
//     Taunt           nose up, eyes shut, it lets the target wait; then a smirk.
//   the engine's own playing (acted-looks.js)
//     its other moves, acted out in the sheet's poses, some with its effects added.
//
// Between its moves it fights up close in the sheet's poses too (basic-attacks.js).

/** The sheet's effects. */
const PB_GQ_FX = pbFxAtlas('gecqua-smash');
const { visual: pbGqVisual, burst: pbGqBurst } = pbFxDrawnWith(PB_GQ_FX);

/** Battle units a pixel of its effects is large: 0.3 m tall, it is drawn so small that its water would not be seen at its own scale. */
const pbGqSize = (f) => pbEffectScale(f.spec, {});

/** Water breaking on the target it has struck, `size` strong: the sheet's ball of foam, drops and a puddle. */
function pbGqStrikes(b, target, size = 1) {
  const at = pbLmBody(target),
    k = Math.min(1.5, Math.max(0.6, target.bodyH / 40)) * size;
  pbGqBurst(b, 'burst.foam', at, { from: 1, k, ticks: 4, grow: 0.3 });
  pbBlDrops(b, at, Math.round(14 * size), { speed: [1.4, 4] });
  b.wet(target.x, target.y + 1, 12 * k);
  b.sfx('splash', 0.8, target.x, 1);
}

/** A ring of water running out over the ground from `at`. */
function pbGqRipple(b, at, k) {
  const LIFE = 18;
  pbGqVisual(b, {
    layer: 'ground',
    owner: 'arena',
    life: LIFE,
    draw: (ctx, t, age, { burst: { ring } }) => {
      ctx.save();
      ctx.translate(at.x, at.y);
      ctx.scale(1, 0.4);
      pbFxPieceAt(ctx, pbFxOnce(ring, age / LIFE), { x: 0, y: 0 }, k * (0.35 + age / LIFE));
      ctx.restore();
    },
  });
}

/** Spikes of water splashing up on both sides of fighter `f`, where it comes down. */
function pbGqSplashes(b, f, k = pbGqSize(f) * 0.6) {
  for (const side of [-1, 1])
    pbGqBurst(b, 'spikes.up', { x: f.x + side * (f.radius * 0.5 + 12 * k), y: f.y + 2 }, { k, ticks: 3, flip: side < 0 });
  b.wet(f.x, f.y + 1, 14 * k);
  b.sfx('splash', 0.6, f.x, 1.2);
}

/** Gecqua's looks of moves, by the moves' names. */
const PB_GQ_LOOKS = {
  'Water Pulse': pbGqWaterPulse,
  'Water Gun': pbGqWaterGun,
  'Hydro Pump': pbGqHydroPump,
  'Hydro Cannon': pbGqHydroCannon,
  Whirlpool: pbGqWhirlpool,
  'Water Pledge': pbGqWaterPledge,
  'Aqua Jet': pbGqAquaJet,
  Taunt: pbGqTaunt,
};
for (const name of ['Water Pulse', 'Water Gun', 'Hydro Pump', 'Hydro Cannon', 'Whirlpool', 'Water Pledge', 'Aqua Jet'])
  PB_GQ_LOOKS[name].drawnFlat = true; // (the 2.5D view would show its own water)
PB_OWN_LOOKS['1032'] = PB_GQ_LOOKS;
