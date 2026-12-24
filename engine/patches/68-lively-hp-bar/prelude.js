// Engine patch 68-lively-hp-bar: the HP bars of the panels at the top of a ranked battle, drawn by pbHpBar in place of the engine's flat ones
// (edits.js). A blow is felt in the bar as on the field:
//
//   - the HP runs out slowly enough to be seen, and what the blow took stays behind it in a light colour before it follows;
//   - the bar flashes white, trembles, and swells and springs back, the harder the blow the more;
//   - the HP lost leaps off its end as a number, hangs there and drops; blows close together (a beam) add up in one number;
//   - its colour goes from green over yellow to red, and it throbs when little is left;
//   - when HP comes back, the bar rises in a sheen of light with sparkles over the part won back.
//
// All of it is drawn from what the fighter's HP was when the bar was last drawn, timed in the battle's frames: it changes nothing in the
// battle, and throws no dice (engine patches must not: the golden battles would come out differently).

const PB_HP = {
  track: '#2e2a55',
  lost: '#fff0c8',
  // the bar's colour by the share of HP left, blended in between
  colours: [
    [0.16, [240, 74, 58]],
    [0.34, [243, 198, 58]],
    [0.58, [63, 208, 106]],
  ],
  low: 0.2,
  // frames: blows this close add up in one number, which then takes this long to drop; a flash at most three times a second
  join: 30,
  drop: 24,
  flashGap: 20,
  heal: 56,
  // a bar not drawn for this many frames (its fighter was on the bench) starts afresh
  away: 30,
};
const pbHpBars = new WeakMap(); // fighter -> what its bar has seen
const pbHpNumbers = []; // the numbers of this frame, drawn once all panels are
const pbHpCalm = !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

const pbHpClamp = (value, low = 0, high = 1) => Math.max(low, Math.min(high, value));
const pbHpMix = (a, b, k) => a.map((channel, i) => Math.round(channel + (b[i] - channel) * k));
const pbHpScatter = (i, salt) => (((Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453) % 1) + 1) % 1;

function pbHpColour(share) {
  const stops = PB_HP.colours,
    next = stops.findIndex(([at]) => share <= at);
  if (next === 0) return stops[0][1];
  if (next < 0) return stops[stops.length - 1][1];
  const [from, a] = stops[next - 1],
    [to, b] = stops[next];
  return pbHpMix(a, b, (share - from) / (to - from));
}

/** What has happened to the fighter's HP since its bar was last drawn. */
function pbHpSeen(battle, fighter) {
  const now = battle.frame,
    share = pbHpClamp(fighter.hp / fighter.maxHp);
  let bar = pbHpBars.get(fighter);
  if (!bar || now < bar.seen || now - bar.seen > PB_HP.away) {
    bar = { share, hit: -1e9, born: 0, flash: -1e9, heal: -1e9, lost: 0, force: 0, from: 0, to: 0 };
    pbHpBars.set(fighter, bar);
  }
  bar.seen = now;
  const change = (share - bar.share) * fighter.maxHp;
  if (Math.abs(change) < 0.5) return bar; // (a trickle is kept until it makes a point)
  if (change < 0) {
    const joins = now - bar.hit < PB_HP.join,
      force = pbHpClamp((bar.share - share) * 6, 0.15);
    bar.lost = (joins ? bar.lost : 0) - change;
    bar.force = joins ? Math.max(force, bar.force * 0.6) : force;
    if (!joins) bar.born = now;
    if (now - bar.flash >= PB_HP.flashGap) bar.flash = now;
    bar.hit = now;
  } else {
    if (now - bar.heal >= PB_HP.heal) Object.assign(bar, { heal: now, from: bar.share });
    bar.to = share;
  }
  bar.share = share;
  return bar;
}

/** The bar of `fighter`, `width` × `height` with its top left corner at x, y; the panels of the right side are drawn mirrored. */
function pbHpBar(ctx, battle, fighter, x, y, width, height) {
  const bar = pbHpSeen(battle, fighter),
    now = battle.frame,
    shown = pbHpClamp(fighter.hpShown / fighter.maxHp),
    behind = pbHpClamp(fighter.hpChip / fighter.maxHp),
    t = now - bar.hit,
    healing = now - bar.heal,
    spring = pbHpCalm ? 0 : bar.force * 1.4 * Math.exp(-t / 8) * Math.sin(t * 0.42),
    shake = pbHpCalm ? 0 : bar.force * Math.max(0, 1 - t / 18);
  const part = (share, inset = 0) => {
    ctx.beginPath();
    ctx.roundRect(x + inset, y + inset, Math.max(0, width * share - 2 * inset), height - 2 * inset, height / 2 - inset);
  };

  ctx.save();
  ctx.translate(x + width / 2 + Math.sin(t * 2.1) * 6 * shake, y + height / 2 + Math.cos(t * 2.7) * 4 * shake);
  ctx.scale(1 + 0.03 * spring, 1 + 0.75 * spring);
  ctx.translate(-x - width / 2, -y - height / 2);
  ctx.fillStyle = PB_HP.track;
  part(1);
  ctx.fill();
  ctx.fillStyle = PB_HP.lost;
  part(behind);
  ctx.fill();

  const low = bar.share > 0 && bar.share <= PB_HP.low,
    throb = low && !pbHpCalm ? 0.5 + 0.5 * Math.sin(now * (bar.share < PB_HP.low / 2 ? 0.28 : 0.2)) : 0;
  ctx.fillStyle = `rgb(${pbHpMix(pbHpColour(shown), [255, 214, 200], 0.55 * throb)})`;
  part(shown);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.35)';
  ctx.fillRect(x + height / 3, y + height / 6, Math.max(0, width * shown - (height * 2) / 3), height / 4.5);
  if (throb) {
    ctx.strokeStyle = `rgba(255,86,64,${0.9 * throb})`;
    ctx.lineWidth = height / 5;
    part(1, -height / 8);
    ctx.stroke();
  }
  if (healing < 34) {
    ctx.fillStyle = `rgba(214,255,226,${0.6 * (1 - healing / 34)})`;
    part(shown);
    ctx.fill();
  }
  const flash = pbHpCalm ? 0 : pbHpClamp(1 - (now - bar.flash) / 9) * Math.min(1, 0.35 + bar.force);
  if (flash) {
    ctx.fillStyle = `rgba(255,255,255,${flash})`;
    part(Math.max(shown, behind));
    ctx.fill();
  }
  ctx.restore();

  if (healing < PB_HP.heal) pbHpSparkles(ctx, bar, healing, x, y, width, height);
  if (t < PB_HP.join + PB_HP.drop)
    // (at the end of the HP left, but clear of the types at one end of the panel)
    pbHpNumbers.push({
      matrix: ctx.getTransform(),
      bar,
      now,
      x: x + width * pbHpClamp(bar.share, 0.45, 0.88),
      y,
      size: height * (1.9 + 0.6 * bar.force),
    });
}

/** Sparkles that rise and twinkle over the part of the bar won back, `t` frames after it began. */
function pbHpSparkles(ctx, bar, t, x, y, width, height) {
  const won = Math.max(0.06, bar.to - bar.from),
    count = Math.min(20, Math.round(8 + won * 24));
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < count; i++) {
    const age = (t - pbHpScatter(i, 1) * 24) / 32;
    if (age <= 0 || age >= 1) continue;
    const at = x + width * pbHpClamp(bar.to - won * pbHpScatter(i, 2)),
      up = y + height * (1.1 - pbHpScatter(i, 3) * 0.6 - 2.2 * age),
      r = height * (0.32 + 0.5 * pbHpScatter(i, 4)) * Math.sin(age * Math.PI) * (0.75 + 0.25 * Math.sin(t * 0.9 + i * 2));
    ctx.fillStyle = i % 3 ? 'rgba(170,255,196,.95)' : 'rgba(255,255,255,.95)';
    ctx.beginPath();
    for (let k = 0; k < 8; k++) {
      const reach = k % 2 ? r * 0.28 : r * 1.5,
        angle = (k * Math.PI) / 4;
      ctx.lineTo(at + Math.cos(angle) * reach, up + Math.sin(angle) * reach);
    }
    ctx.fill();
  }
  ctx.restore();
}

/** The HP lost, over all the panels: each number leaps up, hangs, and drops. */
function pbHpDrawNumbers(ctx) {
  for (const { matrix, bar, now, x, y, size } of pbHpNumbers.splice(0)) {
    // it comes to rest right on the bar, below the panel's percentage
    const t = now - bar.hit,
      fall = Math.max(0, t - PB_HP.join),
      leap = Math.sin(pbHpClamp((now - bar.born) / 13) * Math.PI),
      grow = 1 + 0.6 * Math.max(0, 1 - t / 7),
      mirrored = matrix.a * matrix.d - matrix.b * matrix.c < 0;
    ctx.save();
    ctx.setTransform(matrix);
    ctx.translate(x + fall * 0.9, y - size * (0.08 + 0.6 * leap) + fall * fall * 0.17);
    ctx.scale(mirrored ? -grow : grow, grow);
    ctx.globalAlpha = 1 - fall / PB_HP.drop;
    ctx.font = `italic 800 ${Math.round(size)}px "Barlow Condensed", Rubik, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.lineJoin = 'round';
    ctx.lineWidth = size / 5;
    ctx.strokeStyle = '#0b0a15';
    const text = `-${Math.round(bar.lost)}`;
    ctx.strokeText(text, 0, 0);
    ctx.fillStyle = `rgb(${pbHpMix([255, 236, 170], [255, 96, 78], bar.force)})`;
    ctx.fillText(text, 0, 0);
    ctx.restore();
  }
}
