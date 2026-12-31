// Engine patch 54-mewtwo-moves: Mewtwo's moves drawn with the effects and the poses of XxAlexsmashxX's Smash sheets: the atlas
// public/assets/fx/mewtwo-smash.png (tools/sprites/mewtwo-smash-fx.js) and the extra poses of patch 25-sheet-art
// (tools/sprites/mewtwo-smash.js).
//
// A move it shares with other Pokémon has a look of its own here (PB_MT_LOOKS): every Mewtwo, its skins and its Mega Evolutions play
// that one, with the move's own name, power, range, cooldown and effects; for everybody else the move stays as it was. The Shadow
// ones throw their sheet's Shadow Ball and whirlwind.
//
//   from afar (ranged-looks.js)
//     Shadow Ball      the ball grows between its hands, drawn back; pushed out with both palms, it bursts into a dark star.
//     Psychic          its eyes and its palm glow; the target, rimmed with light, is lifted, squeezed by rings, and slammed down.
//     Psystrike        orbs of psychic power gather round it, fly in one by one, and a pillar of light bursts out of the ground.
//     Psycho Cut       a dagger of light in each hand, it dances: crescents fly off them, the last two crossed.
//     Expanding Force  arms spread, it sends rings of psychic power out over the ground.
//     Psyshock         a crackling ball over its hand, thrown; it breaks into sparks that strike one after another.
//     Future Sight     balls of light rise into the sky, and come down as the foreseen attack strikes.
//     Thunder          storm clouds gather over the target at its call, and strike.
//     Shock Wave       lightning crackles round its body and leaps over to the target.
//   up close (close-looks.js)
//     Thunder Punch    lightning crackles round its raised fist; where it lands a bolt comes down.
//     Fire Punch       flames lick up from its fist, stream back as it rushes in, and burst out of the blow.
//     Ice Punch        frost gathers on its fist; an uppercut, a sweep of ice with it, and crystals break out of whoever it hits.
//     Drain Punch      it takes hold of the target, and the strength it takes flows over to it in a green whirl.
//     Dynamic Punch    a hail of fists, and one last blow with all its strength.
//     Iron Tail        its tail gleams like steel, and slams down on the target.
//     Zen Headbutt     the power of its mind burns round its head as it flies in, head first.
//   no blow (status-looks.js)
//     Barrier          a violet shield of hexagons closes round it.
//     Reflect          a golden one stands before its outstretched hand, then guards its whole side.
//     Light Screen     the same in blue.
//     Recover          it curls up and floats, wrapped in green light, and its wounds close.
//     Calm Mind        it shuts out everything round it, an aura rises behind it, and its mind clears.
//
// And three moves Mewtwo knows in the games and the engine lacks (new-moves.js), held by a hidden species, pbMewtwoMoves, that move
// pools name ("pbMewtwoMoves:Psywave"):
//     Psywave          it spins, and a whirlwind of psychic power runs across to the target. 0.5 to 1.5 times as strong, by chance.
//     Teleport         it closes to a point of light and is back behind the target.
//     Disable          its eyes glow red: the target cannot use its last move for 8 s.
//
// Between its moves it fights up close in the sheets' poses too (basic-attacks.js).

/** The sheets' effects. */
const PB_MT_FX = pbFxAtlas('mewtwo-smash');

/** Battle units a sheet pixel for fighter `f`, so that an effect is as large against it as on the sheets: they draw Mewtwo 52 pixels
 *  tall, a battle draws a Pokémon 1.37 times its bodyH. */
const pbMtScale = (f) => f.bodyH / 38;

/** Shadow Mewtwo and its Mega Evolutions. */
const PB_MT_SHADOW = new Set(['0150-0003', '0150-0004', '0150-0008']);
const pbMtIsShadow = (f) => PB_MT_SHADOW.has(f.spec.dex);

/** Particle colours, as the sheets' effects. */
const PB_MT_STOPS = {
  dark: [[0, [240, 236, 255], 1], [0.3, [229, 148, 251], 1], [0.65, [92, 24, 168], 0.95], [1, [24, 2, 77], 0]], // the dark sparks, its Shadow Ball
  gold: [[0, [252, 235, 127], 1], [0.35, [243, 184, 47], 1], [0.7, [35, 101, 204], 0.9], [1, [11, 27, 95], 0]], // Shadow Mewtwo's
  psychic: [[0, [255, 255, 255], 1], [0.35, [233, 170, 255], 1], [0.7, [140, 64, 234], 0.95], [1, [60, 20, 140], 0]],
  cyan: [[0, [255, 255, 255], 1], [0.4, [115, 252, 250], 1], [1, [0, 138, 182], 0]],
  pink: [[0, [255, 255, 255], 1], [0.4, [255, 190, 255], 1], [1, [240, 109, 248], 0]],
  bolt: [[0, [255, 255, 255], 1], [0.4, [255, 249, 151], 1], [1, [255, 214, 0], 0]],
  light: [[0, [255, 255, 255], 1], [0.45, [255, 250, 190], 1], [1, [250, 176, 40], 0]], // the balls of light
};

/** What a form without the sheets' poses plays instead of each. (Power it gathers in Charge it lets go in Shoot.) */
const PB_MT_STAND_INS = {
  TwinPalm: ['Shoot', 'Attack'],
  MindGrip: ['Charge', 'Shoot'],
  ArmsOpen: ['Charge', 'Shoot'],
  HandRaise: ['Charge', 'Shoot'],
  CallDown: ['Charge', 'Shoot'],
  PalmThrust: ['Strike', 'Attack'],
  Uppercut: ['Strike', 'Attack'],
  BladeDance: ['Double', 'Swing', 'Attack'],
  CurlFloat: ['Charge', 'Idle'],
  PsyFlare: ['Charge', 'Shoot'],
  BodySpark: ['Charge', 'Shoot'],
  VortexSpin: ['Swing', 'Rotate', 'Charge', 'Shoot'],
  TailSlam: ['Swing', 'Attack'],
  RedStare: ['Charge', 'Shoot'],
  LifeGrab: ['Strike', 'Attack'],
  PsyLunge: ['Attack'],
  PsiPalm: ['Double', 'Attack'],
  TailLash: ['Charge', 'Attack'],
  Drift: ['Walk', 'Idle'],
};

/** The frame the poses strike or let go on: until then a stand-in winds up. The others' stand-ins go on over and over. */
const PB_MT_BLOWS = { TwinPalm: 4, MindGrip: 3, ArmsOpen: 3, HandRaise: 5, CallDown: 2, PalmThrust: 4, Uppercut: 3, BodySpark: 4, TailSlam: 6, RedStare: 2, LifeGrab: 2, PsyLunge: 1, TailLash: 3 };

const { visual: pbMtVisual, burst: pbMtBurst } = pbFxDrawnWith(PB_MT_FX);

/**
 * A tick of the pose that stands in for one of the sheets', at its frame `n`: from the sheets' blow on it is at its own. Until then it is
 * held drawn back, and then held out, or it is played up to the blow and to its end (`isPlayed`); a shot is fired again and again.
 */
function pbMtStandIn(f, pose, n, isPlayed = false) {
  // (a pose of another sheet's: somebody copies the move of who has it)
  const names = PB_MT_STAND_INS[pose] || ['Attack'], hasStruck = n >= PB_MT_BLOWS[pose];
  const own = hasStruck && names[0] === 'Charge' ? pbLmPose(f, 'Shoot', ...names) : pbLmPose(f, ...names);
  const { durations, hit, rush } = f.anim_(own), isNew = f.anim !== own;
  if (isNew) f.play(own, { loop: true });
  if (!(pose in PB_MT_BLOWS) || !hit || own === 'Charge') return;
  if (!hasStruck) f.freezeFrame = isPlayed ? Math.floor((n / PB_MT_BLOWS[pose]) * hit) : rush ?? hit - 1;
  else if (!isPlayed && own !== 'Shoot') f.freezeFrame = hit;
  else if (isNew || f.freezeFrame != null) {
    f.freezeFrame = null;
    f.animT = durations.slice(0, hit).reduce((sum, ticks) => sum + ticks, 0);
    f.animOpts = { loop: !isPlayed };
  }
}

/** Holds Mewtwo in frame `n` of one of the sheets' poses, or in the pose that stands in for it. */
function pbMtHold(f, pose, n) {
  if (f.sp?.anims?.[pose]) pbLsHold(f, pose, n);
  else pbMtStandIn(f, pose, n);
}

/** Plays one of the sheets' poses, or the one that stands in for it, over and over. */
function pbMtLoop(f, pose) {
  const own = pbLmPose(f, pose, ...PB_MT_STAND_INS[pose]);
  f.freezeFrame = null;
  if (f.anim !== own) f.play(own, { loop: true });
}

/**
 * Plays one of the sheets' poses once, from its frame `from` on, or the pose that stands in for it as long.
 * @param {Object<number, () => void>} at  what happens as a frame starts (a blow lands, ...)
 * @param {{from: number, slow: number}} [how]  slow: how many times the pose's own length it takes
 */
function* pbMtPlay(f, pose, at, { from = 0, slow = 1 } = {}) {
  const durations = f.sp?.anims?.[pose]?.durations;
  for (let frame = from; frame < (durations?.length ?? 9); frame++) {
    if (durations) pbLsHold(f, pose, frame);
    else pbMtStandIn(f, pose, frame, true);
    at[frame]?.();
    for (let i = Math.round((durations?.[frame] ?? 3) * slow); i > 0; i--) yield;
  }
  f.freezeFrame = null;
}

/** The hand that does it: the one the sheets' poses mark, drawn from the side; in another pose, before the chest. */
function pbMtHand(f) {
  if (f.anim in PB_MT_STAND_INS) return f.pt('rh');
  const c = pbLmBody(f);
  return { x: c.x + Math.cos(f.ang) * f.radius, y: c.y + Math.sin(f.ang) * f.radius * 0.6 };
}

/** A rim of light round fighter `f` for this tick: its shape in the colour `rgb`, a pixel of it out on each side. */
function pbMtRim(f, rgb) {
  for (const rim of [[-1, 0], [1, 0], [0, -1], [0, 1]]) f.afterimage(rgb, 2, { rim, alpha0: 0.95, tintA: 1, hold: true });
}

/** Fighter `f`'s afterimages as they are drawn, its rim's (`isRim`) or the others. A rim takes the pose `f` has now: when a blow holds the
 *  picture still, the pose of the tick before would stand beside the body as a flat shape. */
const pbMtTrail = (f, isRim) =>
  f.trail.filter(({ rim }) => !rim !== isRim).map((image) => {
    if (!isRim) return image;
    const now = io(f);
    return { ...image, ...now, x: now.x + image.rim[0] * f.scale, y: now.y + image.rim[1] * f.scale };
  });

/** One of the sheet's psychic rings round fighter `f`, opening and breaking up; `closing`: the other way, squeezing it. */
function pbMtRing(b, f, k, { closing = false, ticks = 3, alpha = 1 } = {}) {
  const life = 6 * ticks;
  pbMtVisual(b, {
    layer: 'top',
    owner: 'arena',
    life,
    draw: (ctx, t, age, fx) => {
      const u = closing ? 1 - (age + 1) / life : age / life;
      if (!f.hidden) pbFxPieceAt(ctx, pbFxOnce(fx.pulse.ring, u), pbLmBody(f), k * (0.8 + 0.6 * u), { alpha });
    },
  });
}

/** Mewtwo's looks of moves, by the moves' names. */
const PB_MT_LOOKS = {
  'Shadow Ball': pbMtShadowBall,
  Psychic: pbMtPsychic,
  Psystrike: pbMtPsystrike,
  'Psycho Cut': pbMtPsychoCut,
  'Expanding Force': pbMtExpandingForce,
  Psyshock: pbMtPsyshock,
  'Future Sight': pbMtFutureSight,
  Thunder: pbMtThunder,
  'Shock Wave': pbMtShockWave,
  'Thunder Punch': pbMtThunderPunch,
  'Fire Punch': pbMtFirePunch,
  'Ice Punch': pbMtIcePunch,
  'Drain Punch': pbMtDrainPunch,
  'Dynamic Punch': pbMtDynamicPunch,
  'Iron Tail': pbMtIronTail,
  'Zen Headbutt': pbMtZenHeadbutt,
  Barrier: pbMtBarrier,
  Reflect: pbMtReflect,
  'Light Screen': pbMtLightScreen,
  Recover: pbMtRecover,
  'Calm Mind': pbMtCalmMind,
};

/** Who has looks of its own of moves, by its sprite id or the number that starts with (a skin's and a Mega's too: 0150-…). */
const PB_OWN_LOOKS = { '0150': PB_MT_LOOKS };

/**
 * A species' moves, with its own looks of them if it has any: copies that play the look and keep everything else.
 * @param {string} dex  the species' sprite id
 * @param {object[]} moves
 * @param {{seal: Function, glow: Function, beams: object}} helpers  the engine's functions (edits.js); seal: wraps a move in the ranked rules. A look is
 *   given them, and `plain`, the engine's own playing of its move.
 */
function pbWithOwnLooks(dex, moves, helpers) {
  const looks = PB_OWN_LOOKS[dex] || PB_OWN_LOOKS[(dex || '').split('-')[0]];
  if (!looks) return moves;
  return moves.map((move) => {
    const look = looks[move.name];
    if (!look) return move;
    const { run, rkOrig = run } = move;
    const own = {
      ...move,
      rkSafe: false,
      pbCommon: move, // (as everybody else plays it: for who copies it)
      pbOwnSize: look.pbOwnSize ?? true, // (drawn to its user's size already: patch 39)
      pbLetsGo: PB_LETS_GO[`${dex.slice(0, 4)}:${move.name}`] ?? move.pbLetsGo, // (69-battle-wits)
      pbTint: look.pbTint ?? move.pbTint, // (the colours of its effect in the 2.5D and 3D views, if not theirs: view3d/moves/space.js, patch 95)
      drawnFlat: look.drawnFlat ?? move.drawnFlat, // (the 2.5D view shows this drawing, not its own effect of the move: view3d/moves/index.js)
      pbEngineBeam: look.pbEngineBeam ?? move.pbEngineBeam, // (it fires a beam of the engine's, that can clash: patch 07)
      *run(b, user, target) {
        yield* look(b, user, target, this, { ...helpers, plain: () => rkOrig.call(this, b, user, target) });
      },
    };
    helpers.seal(own);
    return own;
  });
}
