// Engine patch 68-lively-hp-bar: the HP bars of the panels at the top of a ranked battle, drawn by pbHpBar for the header (patch 72-battle-header).
// A blow is felt in the bar as on the field:
//
//   - the HP runs out slowly enough to be seen, and what the blow took stays behind it in a light colour before it follows;
//   - the bar flashes white, trembles, and swells and springs back, the harder the blow the more;
//   - the HP lost shows as a number for a while (pbHpLost); blows close together (a beam) add up in one number;
//   - its colour goes from green over yellow to red, and it throbs when little is left;
//   - on the field, the number that leaps off who is hit is as large as the share of its HP the blow took (pbNumberSize);
//   - when HP comes back, the bar rises in a sheen of light with sparkles over the part won back.
//
// All of it is drawn from what the fighter's HP was when the bar was last drawn, timed in the battle's frames: it changes nothing in the
// battle, and throws no dice (engine patches must not: the golden battles would come out differently).

const PB_HP = {
  track: 'rgba(13,16,32,.78)',
  edge: 'rgba(255,255,255,.22)',
  lost: '#fff0c8',
  // the bar's colour by the share of HP left, blended in between
  colours: [
    [0.16, [240, 74, 58]],
    [0.42, [243, 198, 58]],
    [0.53, [63, 208, 106]],
  ],
  low: 0.2,
  // frames: blows this close add up in one number, which stays this long after the last and then fades; a flash at most three times a second
  join: 30,
  stay: 70,
  fade: 24,
  flashGap: 20,
  heal: 56,
  // a bar not drawn for this many frames (its fighter was on the bench) starts afresh
  away: 30,
};
const pbHpBars = new WeakMap(); // fighter -> what its bar has seen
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

/** The letters of a number on the field, px: a blow's (style.of: the most HP who is hit has) by the share it took; others as the engine has them. */
function pbNumberSize({ str, style: { big, of } }) {
  if (!of) return big ? 46 : 34;
  return Math.round(pbHpClamp(20 + 80 * Math.sqrt(parseFloat(str) / of), 26, 72)); // (a hundredth: 28, an eighth: 48, two fifths: 71)
}

/** ... and the room it takes: the engine sets the lines of two texts (h + h') / 2 apart, so that one of its status texts (38) over it is clear of it. */
function pbNumberRoom(text) {
  const size = pbNumberSize(text);
  return { h: Math.max(30, 2 * size - 38), w: text.str.length * size };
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

/** The outline of a bar `width` × `height`, slanted at its inner end. */
function pbHpShape(ctx, x, y, width, height) {
  const slant = Math.min(height * 0.35, Math.max(0, width));
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + Math.max(0, width), y);
  ctx.lineTo(x + Math.max(0, width) - slant, y + height);
  ctx.lineTo(x, y + height);
  ctx.closePath();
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
  const part = (share, inset = 0) => pbHpShape(ctx, x + inset, y + inset, width * share - 2 * inset, height - 2 * inset);

  ctx.save();
  ctx.translate(x + width / 2 + Math.sin(t * 2.1) * 6 * shake, y + height / 2 + Math.cos(t * 2.7) * 4 * shake);
  ctx.scale(1 + 0.03 * spring, 1 + 0.75 * spring);
  ctx.translate(-x - width / 2, -y - height / 2);
  ctx.fillStyle = PB_HP.track;
  part(1);
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = PB_HP.edge;
  ctx.stroke();
  ctx.fillStyle = PB_HP.lost;
  part(behind);
  ctx.fill();

  const low = bar.share > 0 && bar.share <= PB_HP.low,
    throb = low && !pbHpCalm ? 0.5 + 0.5 * Math.sin(now * (bar.share < PB_HP.low / 2 ? 0.28 : 0.2)) : 0;
  ctx.fillStyle = `rgb(${pbHpMix(pbHpColour(shown), [255, 214, 200], 0.55 * throb)})`;
  part(shown);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.35)';
  ctx.fillRect(x, y + height / 8, Math.max(0, width * shown - height * 0.35), height / 5);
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

/**
 * The HP a fighter's last blows took, as long as it shows.
 * @returns {{ amount: number, alpha: number, grow: number } | null} grow: it pops as a blow lands, the harder the more
 */
function pbHpLost(battle, fighter) {
  const bar = pbHpBars.get(fighter),
    t = battle.frame - (bar?.hit ?? -1e9);
  if (t >= PB_HP.stay + PB_HP.fade) return null;
  return {
    amount: Math.round(bar.lost),
    alpha: 1 - pbHpClamp((t - PB_HP.stay) / PB_HP.fade),
    grow: pbHpCalm ? 1 : 1 + (0.2 + 0.4 * bar.force) * Math.max(0, 1 - t / 9),
  };
}
