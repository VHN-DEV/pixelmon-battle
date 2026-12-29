// Engine patch 80-lively-pace: Pokémon run instead of strolling, and chase each other.
//
// On the scale everything is drawn at (36 px are 1.7 m) the engine's Pokémon went about 2 m a second, a brisk walk, and a heavy one took
// most of a second to get going. Here:
//   steps    all of them walk faster and are sooner at full speed (PB_PACE), whoever leads them; the Speed stat, the size, mud and paralysis
//            count as before, and a dash stays faster than any run; a species whose Pokédex entries tell its speed has its own (PB_RUNNERS);
//   chases   now and then, when one keeps away (its way of fighting: 77-ways-of-fighting) and the other does not, both run for it at full
//            speed, dust at their heels, and hold their attacks for a moment: the one behind strikes as it catches up, the other turns
//            round to strike when its turn has come (pbSprint). The computer's run after the player's as well when that one gets away.
//            Not before the two have struck each other: one that runs off right after it has come out seems to flee from the battle;
//            two with wings, one against one, chase each other through the air as well, whatever their ways of fighting (pbTailStep);
//   looks    one the player steers looks where it goes, and at its foe as it stands or strikes (pbSteersTo): it walked backwards;
// Battles last as long as before (measured: docs/battle/may-danh-thong-minh.md, 5), so the HP stays as it is.

const PB_PACE = {
  /** How many times as fast as the engine has it a Pokémon walks, and gets up to speed. */
  walks: 1.7,
  starts: 3,
  /** The slowest go so fast, of the engine's speed. It has 0.85, and two species in five went alike; now only those of a Speed under 43. */
  least: 0.65,
  /** Its legs move faster with its speed up to so many px a tick, and little faster beyond, where they would only flicker. */
  legs: 1.6,
};

/**
 * How many times as fast as by its Speed stat and its size one runs whose Pokédex entries say how fast it is, by National Pokédex number, or
 * by dex code for one form alone. In the air it has its flight's pace instead (31-flight: PB_TOUCHES); 1.35 at most, as fast as a bird of
 * its Speed. Those with a number go in its order: Arcanine before Rapidash before Espathra. (Boltund's 50 mph is what its Speed gives it.)
 */
const PB_RUNNERS = {
  59: 1.35, // Arcanine: 6,200 miles in a day and a night
  '0145ga': 1.35, // Galarian Zapdos: over 180 mph
  '0150-0001': 1.25, // Mega Mewtwo X, which stands: a hundred metres in two seconds
  78: 1.2, // Rapidash: 150 mph after ten steps
  77: 1.1, // Ponyta's legs grow faster as it gallops
  956: 1.15, // Espathra: over 120 mph
  967: 1.05, // Cyclizar: over 70 mph with a human on its back
  264: 1.15, // Linoone: over 60 mph, straight ahead
  84: 1.35, // Doduo: over 60 mph
  85: 0.85, // Dodrio "can't run as fast as Doduo": 40 mph
  882: 1.15, // Dracovish: over 40 mph
  948: 1.1, // Toedscool: 30 mph on thin legs
  544: 1.3, // Whirlipede: just over 60 mph
  545: 1.15, // Scolipede chases down its foes
  567: 1.15, // Archeops runs better than it flies
  243: 1.3, // Raikou "embodies the speed of lightning"
  244: 1.2, // Entei races headlong around the land
  245: 1.3, // Suicune dashes with the north wind
  309: 1.35, // Electrike: faster than the eye can follow
  310: 1.3, // Manectric: as fast as lightning strikes
  807: 1.3, // Zeraora: as fast as lightning strikes
  523: 1.2, // Zebstrika: lightning-like movements
  795: 1.25, // Pheromosa: "terrific speeds"
  617: 1.25, // Accelgor: "blinding speed"
  359: 1.25, // Absol: "swift as the wind"
  253: 1.25, // Grovyle: nobody catches it in a forest
  656: 1.15, // Froakie: "blinding speed"
  657: 1.25, // Frogadier: "its swiftness is unparalleled"
  658: 1.15, // Greninja: "swift movements"
  392: 1.15, // Infernape: "beaten by none in terms of quickness"
  445: 1.2, // Garchomp's wings cut down trees as it runs
  640: 1.15, // Virizion
  647: 1.15, // Keldeo runs over the sea
  745: 1.15, // Lycanroc
  128: 1.15, // Tauros charges "with astounding speed"
  160: 1.15, // Feraligatr moves fast for all its weight
  162: 1.15, // Furret, on short legs
  256: 1.15, // Combusken
  113: 1.2, // Chansey is "extremely fast at running away"
  767: 1.2, // Wimpod too
  115: 1.1, // Kangaskhan "is swift on its feet"
  676: 1.1, // Furfrou, trimmed
  51: 1.1, // Dugtrio burrows at over 60 mph
  79: 0.8, // Slowpoke: "incredibly slow"
  769: 0.8, // Sandygast's prey gets away
  218: 0.8, // Slugma slithers
  881: 0.8, // Arctozolt "went extinct because it moved so slowly"
  129: 0.8, // Magikarp: "worthless in terms of both power and speed"
  142: 0.8, // Aerodactyl on the ground: "its walk was weak and slow"
  139: 0.85, // Omastar's shell is too heavy
  372: 0.85, // Shelgon's too
  400: 0.85, // Bibarel out of the water
  195: 0.9, // Quagsire
  565: 0.9, // Carracosta on land
  740: 0.9, // Crabominable
  749: 0.9, // Mudbray: "a slow walker"
};

const PB_CHASE = {
  /** A chase can begin with the two so far apart, battle units, and does so with this chance a tick. */
  gap: [45, 230],
  chance: 0.15,
  /** One the player steers gets away once it has gone so many px a tick from its foe for so many ticks. */
  parts: 0.5,
  sees: 12,
  /** Ticks it lasts, ticks both hold their next attack for it, and ticks until the next one. */
  lasts: [90, 170],
  holds: [45, 80],
  rests: [90, 200],
  /** The one behind has caught up at this distance, battle units: it strikes. */
  catches: 48,
  /** How many times as fast as it walks: after its foe, and from it; never faster than `fastest` px a tick (a dash: 4.2 and more), in the
   *  air than `aloft` (a dash: 5 and more). */
  hunts: 1.9,
  flees: 1.7,
  fastest: 4.2,
  aloft: 5,
  /** From this speed on, px a tick, dust flies up behind one that runs, every so many ticks. */
  dust: { from: 2.2, every: 5 },
};

/**
 * A chase through the air. One is on the tail of the other, `behind` px from it, for `lasts` ticks, and neither uses a move; for the last few
 * of them (parts) they fly apart, then they turn round and go for each other. rests: ticks until the next one.
 * The one ahead flies round the arena, on a ring of that share of its width and height (ring), swerving off it to either side, radians at most
 * (swerves), and up and down (climbs: px a body's height, at least and at most); one such wave takes `waves` ticks.
 * The one behind shoots at it once it has it before it (pbTailShoots): `most` times, first after `first` ticks, then every `every`; a shot takes
 * `gathers` ticks to grow and flies `speed` px a tick for `lasts`. With the chance `dodged` the one ahead slips out of its way, by `slips`:
 * [radians, ticks]. The others hit, lightly: frac under 0.3, or the engine would throw it out of its flight and the chase would be over.
 */
const PB_TAIL = {
  behind: 60,
  lasts: [150, 230],
  parts: 36,
  rests: [420, 720],
  ring: [0.33, 0.28],
  swerves: 0.7,
  climbs: [1.4, 40, 80],
  waves: 115,
  shots: { most: 2, first: 45, every: 45, gathers: 9, speed: 10, lasts: 40, dodged: 0.7, slips: [1, 14], power: 60, frac: 0.28 },
};
/** The shots of those chases, by type: how they burst on who is hit (the engine's et), their sound, and how they look (a drop, else). */
const PB_TAIL_SHOTS = {
  flying: ['wind', 'blade', 'blade'],
  grass: ['leaf', 'leaf', 'blade'],
  fire: ['fire', 'fireball_launch', 'flame'],
  dragon: ['dragon', 'fireball_launch', 'flame'],
  dark: ['dark', 'fireball_launch', 'flame'],
  ghost: ['ghost', 'ghost', 'flame'],
  water: ['water', 'splash'],
  electric: ['elec', 'zap', 'bolt'],
  ice: ['ice', 'shatter'],
  psychic: ['psychic', 'psychic'],
  poison: ['poison', 'poison'],
};

/** How many times as fast it goes as by its Speed stat and its size: by its way of flying in the air, as its Pokédex entry says on foot. */
const pbOwnPace = (f) => (pbFlyingOf(f) ? pbFlightPace(f) : (PB_RUNNERS[f.spec.dex] ?? PB_RUNNERS[parseInt(f.spec.dex, 10)] ?? 1));

/** How fast the legs of one move that goes `speed` px a tick (the engine: 0.6 + 0.8 * speed). */
const pbLegsAt = (speed) => 0.6 + 0.8 * Math.min(speed, PB_PACE.legs) + 0.25 * Math.max(0, speed - PB_PACE.legs);

/** Whether `foe` is getting away from f: by its way of fighting, or, steered by the player, by its steps. */
function pbGetsAway(b, f, foe, line) {
  const seat = xGa(b, foe);
  if (!seat?.manual || seat.bot) return foe.ai?.pbWay?.foe === f && PB_KEEPS_AWAY.has(foe.ai.pbWay.way?.name);
  const parts = foe.mvx * Math.cos(line) + foe.mvy * Math.sin(line) > PB_CHASE.parts;
  f.ai.pbParts = parts ? (f.ai.pbParts || 0) + 1 : 0;
  return f.ai.pbParts >= PB_CHASE.sees;
}

/** f and its foe begin a chase: `flees` whether f is the one that runs away; isAloft: through the air. One the player steers goes as the
 *  player will. */
function pbStartChase(b, f, foe, flees, isAloft) {
  const { holds } = PB_CHASE,
    { lasts, rests } = isAloft ? PB_TAIL : PB_CHASE,
    [until, held] = [b.tick + b.rng.int(...lasts), b.tick + b.rng.int(...holds)],
    rested = until + b.rng.int(...rests),
    both = { until, held, rested, isAloft, shot: 0, shootsAt: b.tick + PB_TAIL.shots.first };
  f.ai.pbChase = { foe, flees, ...both };
  if (foe.ai && foe.opp === f) foe.ai.pbChase = { foe: f, flees: !flees, ...both };
}

/** Whether these two can chase each other through the air now: one against one, both with wings, up on them, free, and led by the computer. */
function pbCanTail(b, f, foe) {
  const isReady = (one) =>
    !!one.pbAir && one.pbAir.leapt === null && !one.fly9 && !one.spec.soar && !!pbFlyingOf(one)?.passes &&
    !one.action && !(one.stagger > 0) && one.status !== 'slp' && !pbIsTold(b, one) && !one.pbGathers; // prettier-ignore
  return !b.doubles && !b.royale && foe.opp === f && isReady(f) && isReady(foe);
}

/** How much one faces the other as it flies, 1 to -1: straight at it, straight away from it. */
const pbFliesAt = (f, foe) => Math.cos(pbHeadingOf(f) - Math.atan2(foe.y - f.y, foe.x - f.x));

/** The way round the arena, on a ring about its middle, whichever way about it is flying: radians. */
function pbRoundArena(b, f) {
  const { minX, maxX, minY, maxY } = b.bounds,
    [wide, high] = [PB_TAIL.ring[0] * (maxX - minX), PB_TAIL.ring[1] * (maxY - minY)],
    [x, y] = [(f.x - (minX + maxX) / 2) / wide, (f.y - (minY + maxY) / 2) / high],
    along = Math.atan2(high * x, -wide * y),
    side = Math.cos(pbHeadingOf(f) - along) < 0 ? -1 : 1,
    off = Math.max(-0.9, Math.min(0.9, 1.2 * (Math.hypot(x, y) - 1))); // (back to the ring from outside of it, and from within)
  return side * off + along + (side < 0 ? Math.PI : 0);
}

/** Of what type its shots in such a chase are: a move's of its own that shoots, else wind off its wings; null: it has none. */
function pbTailShotOf(f, foe) {
  const own = f.moves.find((move) => pbIsShot(move) && move.type !== 'normal' && !TI1(move, foe, f));
  return own?.type || (f.types.includes('flying') ? 'flying' : null);
}

/** The one behind shoots, when it is time, from behind, and with the other one before it. */
function pbTailShoots(b, f, foe) {
  const { pbChase: chase } = f.ai,
    { most, every } = PB_TAIL.shots;
  if (chase.shot >= most || b.tick < chase.shootsAt || pbFliesAt(f, foe) < 0.8 || pbFliesAt(foe, f) > -0.5) return;
  const type = pbTailShotOf(f, foe);
  if (!type) return;
  chase.shot++;
  chase.shootsAt = b.tick + every;
  pbTailShot(b, f, foe, type);
}

/** A shot of f's at the one ahead: it grows before its mouth (a blade of wind or leaves off its body), then flies to where the other will be. */
function pbTailShot(b, f, foe, type) {
  const { gathers, speed, lasts, dodged, slips, power, frac } = PB_TAIL.shots,
    [fx, sound, look = 'drop'] = PB_TAIL_SHOTS[type] || ['spark', 'dash'],
    r = Math.max(6, Math.min(12, 0.2 * f.bodyH)),
    isDodged = b.rng.chance(dodged),
    ball = { x: 0, y: 0, heading: 0, r: 0 };
  b.visual({
    layer: 'top',
    owner: 'arena', // (what is its own is gone when a move of its ends)
    update(age) {
      if (age <= gathers) {
        if (!pbTailOf(f)) return true;
        ball.r = (r * age) / gathers;
        ball.heading = pbHeadingOf(f);
        Object.assign(ball, look === 'blade' ? pbLmBody(f) : pbLmOrbAtMouth(f, f.ang, ball.r, false));
        if (age < gathers) return false;
        b.sfx(sound, 0.5, f.x, 1.2);
        const { x, y } = pbLmBody(foe),
          ticks = pbLmDistance(ball, { x, y }) / speed,
          to = { x: x + foe.mvx * ticks, y: y + foe.mvy * ticks };
        if (isDodged && pbTailOf(foe)) {
          // It slips to the side with more room; the shot goes by on the other, clear of a big one's body too
          const { minX, maxX, minY, maxY } = b.bounds,
            flies = pbHeadingOf(foe),
            inwards = Math.sin(Math.atan2((minY + maxY) / 2 - foe.y, (minX + maxX) / 2 - foe.x) - flies) < 0 ? -1 : 1;
          foe.ai.pbChase.slips = { at: b.tick, heads: flies + inwards * slips[0] };
          to.x += inwards * foe.radius * Math.sin(flies);
          to.y -= inwards * foe.radius * Math.cos(flies);
        }
        ball.heading = pbLmAngle(ball, to);
      }
      if (!isDodged && pbLmCanHit(foe)) {
        const at = pbLmBody(foe);
        ball.heading = pbLmAngle(ball, at);
        if (pbLmDistance(ball, at) <= foe.radius + speed) {
          b.hit(f, foe, pbBaBlow({ type, cat: 'spec', power }), {
            frac,
            capHp: foe.hp - 1,
            kb: 0.8,
            kbAng: ball.heading,
            hitstop: 2,
            shake: 0.12,
            fx,
          });
          return true;
        }
      }
      ball.x += speed * Math.cos(ball.heading);
      ball.y += speed * Math.sin(ball.heading);
      return age > gathers + lasts;
    },
    draw: (ctx, age) => pbDrawTailShot(ctx, ball, type, look, age),
  });
}

/** A blade that flies with its edge ahead, a flame that streams back off it, a ball that sheds lightning, or a drop with a tail of light. */
function pbDrawTailShot(ctx, { x, y, heading, r }, type, look, t) {
  if (r < 1) return;
  const back = { x: -Math.cos(heading), y: -Math.sin(heading) },
    rgb = type === 'flying' ? [176, 214, 240] : pbCmTypeRgb(type), // (wind is pale, whatever the type's own colour)
    pale = (k) => pbCmLighten(rgb, k),
    dark = (k) => rgb.map((part) => Math.round(part * k)),
    styles = pbStrikeStyles(dark(0.35), dark(0.75), rgb, pale(0.6), [255, 255, 255]);
  if (look === 'blade') {
    const radius = 1.9 * r;
    pbDrawBlade(ctx, x + back.x * radius, y + back.y * radius, { radius, lead: heading + 1.1, sweep: 2.2, thick: 0.9 * r }, styles);
    return;
  }
  B(ctx, x, y, 3.5 * r, rgb, 0.45); // (the engine's soft glow)
  if (look === 'flame') {
    const own =
      type === 'fire' ? PB_FIRE_STYLES : PB_FIRE_STYLES.map(([, alpha], i, { length }) => [pale((0.9 * i) / (length - 1)), alpha]);
    pbDrawFire(ctx, x, y, (dx, dy) => pbFireBallHeat(dx, dy, 0.8 * r, back), 2.8 * r, t, back, 0.2 * r, 0, own);
    return;
  }
  if (look === 'bolt') pbDrawTailBolts(ctx, x, y, heading + Math.PI, r, [rgb, pale(0.8)], t);
  else pbDrawStreak(ctx, x, y, heading, 4 * r, 1.7 * r, styles, t);
  // round, lit from above
  const shadeAt = (dx, dy) =>
    Math.hypot(dx, dy) > r ? -1 : Math.max(1, 4 - Math.floor((4 * Math.hypot(dx + 0.3 * r, dy + 0.4 * r)) / (1.4 * r)));
  pbDrawShape(ctx, x, y, pbBoxOf(r), shadeAt, styles);
}

/** Lightning that lashes out of such a ball, to both sides and behind it, another way every third tick. */
function pbDrawTailBolts(ctx, x, y, back, r, [outer, inner], t) {
  const step = Math.floor(t / 3) * 31;
  ctx.save();
  ctx.lineJoin = 'round';
  for (const [width, color] of [
    [2.6, outer],
    [1, inner],
  ]) {
    ctx.strokeStyle = `rgb(${color})`;
    ctx.lineWidth = width;
    ctx.beginPath();
    [-1.7, -0.15, 0.2, 1.7].forEach((aside, n) => {
      const far = r * (Math.abs(aside) < 1 ? 4 : 2.2);
      ctx.moveTo(x, y);
      for (let i = 1; i <= 5; i++) {
        const at = back + aside + (i < 5 ? 1.1 * (pbLmNoise(step + 7 * n + i) - 0.5) : 0);
        ctx.lineTo(x + ((far * i) / 5) * Math.cos(at), y + ((far * i) / 5) * Math.sin(at));
      }
    });
    ctx.stroke();
  }
  ctx.restore();
}

/** The steps of one in a chase through the air (pbSprint). chase: heads, speed: radians, px a tick, which its flight goes by (31-flight). */
function pbTailStep(b, f, foe) {
  const { pbChase: chase } = f.ai,
    {
      behind,
      parts,
      swerves,
      waves,
      shots: { slips },
    } = PB_TAIL,
    fastest = Math.min(PB_CHASE.aloft, PB_CHASE.flees * Math.min(pbWalks(f), pbWalks(foe))), // (the faster one does not leave the other behind)
    left = chase.until - b.tick,
    ahead = pbHeadingOf(foe);
  let [heads, speed] = [pbHeadingOf(f), fastest];
  if (chase.flees && left > parts) {
    heads = pbRoundArena(b, f) + swerves * Math.sin((2 * Math.PI * left) / waves);
    if (Math.hypot(foe.x - f.x, foe.y - f.y) > 2.5 * behind) speed *= 0.8; // (it lets the other one come up)
    const slipped = (b.tick - chase.slips?.at) / slips[1]; // (NaN while nothing comes at it)
    if (slipped < 1) {
      heads = chase.slips.heads;
      pbDodgeLook(f, slipped, heads);
    }
  } else if (left <= parts) heads = chase.flees ? heads : ahead + Math.PI;
  else {
    const [x, y] = [foe.x - behind * Math.cos(ahead) - f.x, foe.y - behind * Math.sin(ahead) - f.y],
      short = x * Math.cos(ahead) + y * Math.sin(ahead);
    if (Math.hypot(x, y) > 12)
      heads = Math.atan2(foe.y - 0.4 * behind * Math.sin(ahead) - f.y, foe.x - 0.4 * behind * Math.cos(ahead) - f.x);
    speed = Math.max(0.6 * fastest, Math.min(1.35 * fastest, fastest + 0.04 * short));
    pbTailShoots(b, f, foe);
  }
  Object.assign(chase, { heads, speed, ran: b.tick });
  for (const one of [f, foe]) {
    pbBides(b, one); // (69-battle-wits: nothing of their own until then)
    const seat = xGa(b, one);
    if (seat) seat.wantMove = null; // (the computer's trainers call no move into it; the player's word has ended it: pbCanTail)
  }
  f.flyT = Math.max(f.flyT, 30); // (it does not come down to rest its wings)
  return { x: Math.cos(heads), y: Math.sin(heads), k: speed / (pbWalks(f) || 1) };
}

/** The chase through the air it is in now, or null. */
const pbTailOf = (f) => (f.ai?.pbChase?.isAloft && f.b.tick <= f.ai.pbChase.ran + 1 ? f.ai.pbChase : null);

/** px over its cruise height in such a chase: up and down in waves, the one behind over the same way a moment later, and low again
 *  for the blow after it. */
function pbTailHeight(f, { flees, until }) {
  if (until - f.b.tick < PB_PASS.dives) return 0;
  const [share, least, most] = PB_TAIL.climbs,
    at = f.b.tick - until - (flees ? 0 : 15);
  return Math.max(least, Math.min(most, share * f.bodyH)) * (0.5 + 0.5 * Math.sin((2 * Math.PI * at) / PB_TAIL.waves));
}

/**
 * The steps of a chase, or null when there is none. Both hold their next attack for a while; the one behind strikes as soon as it has
 * caught up, the other turns round to strike once its turn has come. Two in the air: pbTailStep.
 * @param {object} b the engine's battle
 * @param {object} f
 * @param {object} foe
 * @param {number} gap between the two
 * @param {boolean} keepsAway whether f's way of fighting is one that keeps its distance
 * @returns {{ x: number, y: number, k: number } | null} the direction, and how many times as fast as it walks
 */
function pbSprint(b, f, foe, gap, keepsAway) {
  const { ai } = f,
    { gap: apart, chance, catches, hunts, flees } = PB_CHASE,
    fastest = f.airborne ? PB_CHASE.aloft : PB_CHASE.fastest,
    line = Math.atan2(foe.y - f.y, foe.x - f.x),
    gathers = pbRunsToGather(b, f), // (83-gather-power: it runs whenever it can)
    hasBegun = f.lastHitBy === foe || foe.lastHitBy === f,
    isOut = !ai.pbChase || b.tick >= ai.pbChase.until || ai.pbChase.foe !== foe;
  if (pbIsTold(b, f)) return null;
  if (!isOut && ai.pbChase.isAloft) {
    if (pbCanTail(b, f, foe)) return pbTailStep(b, f, foe);
    for (const one of [f, foe]) if (one.ai?.pbChase?.isAloft) one.ai.pbChase.until = b.tick; // (someone struck, or came down)
    return null;
  }
  if (isOut) {
    const isRested = b.tick >= (ai.pbChase?.rested || 0) && b.tick >= (foe.ai?.pbChase?.rested || 0);
    if (foe.action || f.underground || foe.underground || gap > apart[1]) return null;
    const isAloft = pbCanTail(b, f, foe),
      isEven = !gathers && pbGetsAway(b, f, foe, line) === keepsAway;
    if (!gathers && (!isRested || !hasBegun || gap < apart[0] || (isEven && !isAloft) || !b.rng.chance(chance))) return null;
    pbStartChase(b, f, foe, isEven ? pbFliesAt(f, foe) < pbFliesAt(foe, f) : keepsAway, isAloft);
    if (isAloft) return pbTailStep(b, f, foe);
  }
  const chase = ai.pbChase;
  if (!chase.flees && gap < catches) {
    chase.until = b.tick;
    ai.nextAttack = Math.min(ai.nextAttack, b.tick);
    return null;
  }
  if (b.tick < chase.held && ai.pbWay?.way?.name !== 'away') ai.nextAttack = Math.max(ai.nextAttack, chase.held); // ('away' has its own wait)
  if (chase.flees && ai.plan && b.tick >= ai.nextAttack) return null;
  const side = -pbRoomierSide(b, f, foe),
    ang = pbOpenWay(b, f, chase.flees ? line + Math.PI + side * 0.3 : line, -side);
  Object.assign(chase, { heads: ang, ran: b.tick });
  ai.tactic = 'approach'; // (the engine's step by lot: 'hold' would slow it down)
  return { x: Math.cos(ang), y: Math.sin(ang), k: Math.max(1, Math.min(chase.flees ? flees : hunts, fastest / (pbWalks(f) || 1))) };
}

/** The direction in which it runs away from its foe now, and looks; null when it does not. */
function pbRunsTo(b, f) {
  const chase = f.ai?.pbChase;
  return chase?.flees && b.tick <= chase.ran + 1 ? chase.heads : null;
}

/** The direction in which the player steers it, and in which it looks; null while they let go of the stick, while it sleeps, and on Auto. */
function pbSteersTo(b, f) {
  const seat = xGa(b, f);
  return seat?.manual && !seat.bot && seat.dir && f.status !== 'slp' ? ((seat.dir - 1) * Math.PI) / 4 : null;
}

/** Dust at the heels of one that runs on the ground at `speed` px a tick. */
function pbRunDust(b, f, speed) {
  const { from, every } = PB_CHASE.dust;
  if (b.rk && speed > from && !f.airborne && !f.spec.hover && !f.underground && b.tick % every === 0)
    Q0(b, f.x - (f.mvx / speed) * f.radius, f.y - (f.mvy / speed) * f.radius, 2, 1.1);
}
