// Engine patch 87-corviknight-moves: the moves Corviknight flies into the target with (what each shows: prelude.js).

/* ------------------------------------------------------------------------------------------------------------- Take Down */

function* pbCkTakeDown(b, user, target, move, helpers) {
  const k = user.scale, rush = { frame: 0 };
  /** The glow round its body is drawn from the side; from the front and from behind there is only its light. */
  const isSide = () => [1, 2, 6, 7].includes(user.dir);
  yield* pbTfRush(b, user, target, move, helpers, {
    drawnWith: pbCkVisual,
    sounds: ['og11_dark_whoosh', 'og11_wind_bed'],
    runs: true,
    gather: 22,
    stand: (i) => {
      pbCkAlights(user);
      if (i === 4 || i === 12) {
        b.sfx('og11_thud', 0.4, user.x, 1.3);
        pbCkDust(b, user, 0.6);
      }
      rush.frame = Math.min(3, Math.floor(i / 5));
      pbLsHold(user, 'RamRush', rush.frame);
      pbLmInflow(b, pbTfMiddle(user), PB_CK_STOPS.gold, { near: 18, far: 36 });
    },
    rush: { speed: 8, ticks: 40, turn: 0.16, gap: 3 },
    fly: (i, { facing }) => {
      user.z = pbLmLerp(user.z, 2, 0.3);
      rush.frame = 4 + (Math.floor(i / 3) % 3);
      pbLsHold(user, 'RamRush', rush.frame);
      if (i % 2 === 0) user.afterimage([255, 226, 160], 7);
      if (i % 4 === 0) pbCkDust(b, user, 0.6);
      const { x, y } = pbTfMiddle(user);
      if (i % 2) pbLmSparks(b, { x: x - Math.cos(facing) * 20 * k, y: y - Math.sin(facing) * 14 * k }, PB_CK_STOPS.gold, 2, [0.6, 1.8]);
    },
    behind: (ctx, t, fx, { power }) => {
      const { x, y } = pbTfMiddle(user);
      helpers.glow(ctx, x, y, 34 * k * power, [255, 206, 120], 0.45 * power);
    },
    over: (ctx, t, { ram }, { power, facing, isFlying }) => {
      if (!isSide() || (!isFlying && rush.frame < 3)) return;
      const piece = isFlying ? ram.dash[rush.frame - 4] : pbFxFrame(ram.stand, t, 2);
      if (piece) pbFxPieceAt(ctx, piece, pbTfMiddle(user), k, { flip: Math.cos(facing) < 0, alpha: power });
    },
    blow: { kb: 6.2, hitstop: 14, shake: 1, punch: 0.22, fx: 'spark', launch: 2.8 },
    strike: ({ facing }) => {
      const at = pbLmBody(target);
      b.sfx('hit_heavy', 0.9, target.x, 0.9);
      b.sfx('skull_impact', 0.5, target.x, 0.9);
      helpers.slam(b, target.x, target.y, 1.1, { ang: facing, sfx: false, ringCol: '#ffe9b8' });
      pbLmSparks(b, at, PB_CK_STOPS.gold, 20, [2, 5.5]);
    },
    leave: (i) => {
      rush.frame = i < 6 ? 7 : 8;
      pbLsHold(user, 'RamRush', rush.frame);
    },
    after: (dealt) => pbTfRecoil(b, user, dealt, 4),
  });
}

/* ------------------------------------------------------------------------------------------------------------ Aerial Ace */

function* pbCkAerialAce(b, user, target, move, helpers) {
  const k = user.scale;
  yield* pbTfRush(b, user, target, move, helpers, {
    sounds: ['mf4_whoosh', 'og11_wind_bed'],
    gather: 12,
    stand: (i) => {
      if (i === 0) {
        b.glint?.(user);
        b.sfx('wing_flap', 0.7, user.x, 1.1);
      }
      pbLsHold(user, 'BarrelRoll', i < 4 ? 7 : i < 8 ? 6 : 0);
      pbLmInflow(b, pbTfMiddle(user), PB_CK_STOPS.air, { near: 16, far: 34, shape: 'streak' });
    },
    rush: { speed: 9.5, ticks: 44, turn: 0.6 },
    fly: (i) => {
      pbLsHold(user, 'BarrelRoll', 1 + (Math.floor(i / 2) % 4));
      if (i % 2 === 0) user.afterimage([206, 232, 255], 9);
    },
    behind: () => {},
    // rings of white wind it rolls through
    over: (ctx, t, { roll }, { facing, isFlying, power }) => {
      if (!isFlying) return;
      const { x, y } = pbTfMiddle(user), way = pbFxToward(facing), at = (far) => ({ x: x + Math.cos(facing) * far * k, y: y + Math.sin(facing) * far * k });
      pbFxPieceAt(ctx, pbFxFrame(roll.wind, t + 2, 2), at(-26), k * 0.62, { ...way, alpha: 0.55 * power });
      pbFxPieceAt(ctx, pbFxFrame(roll.wind, t, 2), at(-2), k * 0.8, { ...way, alpha: 0.9 * power });
      pbFxPieceAt(ctx, pbFxFrame(roll.wind, t + 4, 2), at(20), k * 0.6, { ...way, alpha: 0.7 * power });
    },
    blow: { kb: 3.5, hitstop: 10, shake: 0.6, punch: 0.14, fx: 'wind' },
    strike: ({ facing }) => {
      const at = pbLmBody(target);
      b.sfx('og11ma_rend_slash', 0.8, target.x, 1.2);
      pbCkBurst(b, 'blade.air', at, { k: k * 1.2, ticks: 6, grow: 0.4, ...pbFxToward(facing) });
      pbTfWindRing(b, target, 0.7);
      pbLmSparks(b, at, PB_CK_STOPS.air, 16, [2, 5]);
    },
    away: { way: 0, far: 46 }, // right through it
    leave: (i) => pbLsHold(user, 'BarrelRoll', 5 + Math.min(4, Math.floor(i / 3))),
    after: () => {},
  });
}
