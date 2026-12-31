// Engine patch 121-gecqua-moves: Gecqua's other moves are the engine's own playing, acted out in the sheet's poses (pbPkActing, patch 56,
// says how the table is read), some with its effects added. The rest it plays in the poses every Pokémon has: those are the sheet's too.

const PB_GQ_BREATHES_IN = { 0: ['GqInhale', 0, 3, 4] }, PB_GQ_BLOWS = { 0: ['GqSpout', 0, 2, 4, true] }; // prettier-ignore

/** What it does in each move, by the engine's plays in it (null: the engine's own pose). */
const PB_GQ_ACTS = {
  'Bubble Beam': [PB_GQ_BREATHES_IN, PB_GQ_BLOWS],
  'Ice Beam': [PB_GQ_BREATHES_IN, PB_GQ_BLOWS],
  Blizzard: [PB_GQ_BREATHES_IN, PB_GQ_BLOWS],
  'Rain Dance': { Charge: { 0: ['GqRear', 0, 3, 9] }, Shoot: { 0: ['GqRear', 4, 7, 6, true] } },
  Surf: [{ 0: ['GqRear', 0, 7, 9] }, { 0: ['GqRide', 0, 2, 6, true] }],
  Headbutt: [null, null, null, { 0: ['GqRam', 0, 2, 2] }, { 0: ['GqRam', 3, 5, 5] }],
  Tackle: [{ 0: ['GqRam', 0, 1, 6] }, { 0: ['GqRam', 2, 2] }, null],
  'Take Down': [{ 0: ['GqRam', 0, 1, 10] }, null, null, { 0: ['GqRam', 2, 5, 4] }],
}; // prettier-ignore

/** Rain Dance: rings of water rise out of its mouth into the sky, that calls the rain. */
function pbGqCallsRain(b, user) {
  const LIFE = 32, k = pbGqSize(user) * 0.62;
  pbGqVisual(b, { layer: 'top', life: LIFE, draw: (ctx, t, age, { sonar: { rise } }) => !user.hidden && pbFxPieceAt(ctx, pbFxOnce(rise, age / LIFE), { x: user.pt('head').x, y: user.pt('head').y - age * 0.5 }, k) });
  b.sfx('splash', 0.4, user.x, 1.6);
} // prettier-ignore

/** Take Down: white streaks off its head as it runs. */
function pbGqStreaks(b, user) {
  const LIFE = 16, k = pbGqSize(user) * 0.5;
  pbGqVisual(b, { layer: 'top', life: LIFE, draw: (ctx, t, age, { air: { ram } }) => pbFxPieceAt(ctx, pbFxFrame(ram, t, 3), pbTfMiddle(user), k, { ...pbFxToward(user.ang), alpha: 0.9 }) });
} // prettier-ignore

/** The effects added to a move, by the tick of its playing they come at: (b, user, target) => void. */
const PB_GQ_ADDS = {
  'Rain Dance': { 42: pbGqCallsRain, 56: pbGqCallsRain, 72: pbGqCallsRain },
  'Take Down': { 21: pbGqStreaks },
};
for (const name in PB_GQ_ACTS) PB_GQ_LOOKS[name] = pbDcActing(PB_GQ_ACTS[name], PB_GQ_ADDS[name], pbBzHasPoses(PB_GQ_ACTS[name]));

/** Bubble Beam: the sheet's bubbles pop on the target with each blow. */
PB_GQ_LOOKS['Bubble Beam'] = pbBlAdding(PB_GQ_LOOKS['Bubble Beam'], (b, user, target) => {
  let { hp } = target;
  return () => {
    if (target.hp < hp)
      for (const side of [-1, 1]) {
        const at = {
          x: target.x + side * target.radius * b.vrng.range(0.3, 1),
          y: target.y - target.z - target.bodyH * b.vrng.range(0.2, 1),
        };
        pbGqBurst(b, side < 0 ? 'ball.small' : 'ball.pop', at, { k: pbGqSize(user) * 1.2, ticks: 8, grow: 0.3 });
      }
    hp = target.hp;
  };
});

/**
 * The look of a move whose playing by the engine puts the user in no pose: `pose(user, i, b)` puts it in one at every tick `i`, and
 * `strikes(b, target)` is called as each blow lands.
 */
const pbGqPosed = (pose, strikes) => {
  function* look(b, user, target, move, { plain }) {
    const run = plain();
    let { hp } = target;
    try {
      for (let i = 0; !run.next().done; i++) {
        pose(user, i, b);
        if (target.hp < hp) strikes(b, target);
        hp = target.hp;
        yield;
      }
    } finally {
      run.return();
      user.freezeFrame = null;
    }
  }
  look.pbOwnSize = false;
  return look;
};

/** Chilling Water: it breathes the cold in, its nose to the sky as it shoots the water up; the cold crackles as that comes down. */
PB_GQ_LOOKS['Chilling Water'] = pbGqPosed(
  (user, i) => {
    if (i < 26) pbMtHold(user, 'GqInhale', Math.min(3, Math.floor(i / 6)));
    else if (i < 62) pbMtHold(user, 'GqRear', 4 + (Math.floor(i / 5) % 2) * 2);
    else if (i === 62) pbTfRest(user);
  },
  (b, target) => pbGqBurst(b, 'burst.cold', pbLmBody(target), { k: Math.max(0.6, target.bodyH / 45), ticks: 4, grow: 0.2 }),
);

/** Dive: up, head first into the ground, and out of it again under the target. */
PB_GQ_LOOKS.Dive = pbGqPosed(
  (user, i, b) => {
    if (user.underground) return;
    pbMtHold(user, ...(i < 6 ? ['GqInhale', 3] : i < 40 ? ['GqDown', Math.floor(i / 3) % 3] : ['GqRear', 6]));
    if (i === 18) pbGqSplashes(b, user);
  },
  (b, target) => pbGqSplashes(b, target, Math.max(0.6, target.bodyH / 60)),
);
