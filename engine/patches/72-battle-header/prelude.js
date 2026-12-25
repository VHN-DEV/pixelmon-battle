// Engine patch 72-battle-header: the header of a ranked battle, drawn in place of the engine's panels (edits.js). Each Pokémon out has
//
//   - its face in a square frame of its trainer's colour, its status on the frame's foot;
//   - its name and types over its HP bar (pbHpBar, patch 68), slanted at the inner end, with the HP left as a number in it;
//   - ENERGY, a thin blue bar: how far its moves have recharged, all together. A move used drains its share, which comes back with it.
//     Where moves are paid from one pool (patch 74) it is that pool, orange while it is too low for any of its moves;
//   - the move it used last, for a moment marked USED, how many hits that landed, what raises or lowers it, and the HP it just lost;
//
// and under them each trainer's team: the faces of the Pokémon seen so far, a ball for one still to come, a gold ring round those out.
//
// Between the sides the clock counts down the time the battle has left (pbHeadClock).
//
// Where the page shows your team itself, in a column over the arena (battle.pbCovered, patch 26), the header leaves your team out. Where
// each side of it ends is in battle.pbHeadEnds, for the page to put its own things under it.
//
// It is laid out in the px of a one-on-one battle; the panels of battles with more fighters are the same, smaller, under each other. The
// right side is drawn mirrored (pbHeadText turns the letters back). It changes nothing in the battle and throws no dice.

const PB_HEAD = {
  font: 'Rubik, sans-serif',
  white: '#f7f6ff',
  dark: '#0b0d16',
  plate: 'rgba(13,16,32,.82)',
  gold: '#ffce3a',
  margin: 22,
  top: 16,
  face: 100,
  // the column beside the face: where it starts, how wide it gets, and the room it leaves at the middle of the screen
  column: 116,
  columnMax: 520,
  middle: 14,
  middleWide: 100, // (the clock is there)
  name: { y: 30, size: 34, least: 18 },
  hp: { y: 42, height: 30 },
  energy: { y: 78, height: 8 },
  row: { y: 110, height: 34 },
  height: 144,
  // the team's row: how far below the panels its middle is, a face's radius, from one to the next
  team: { below: 36, radius: 21, step: 54 },
  // battles with more fighters: the panels' size by how many a side has, the space between two, and the team's row
  smaller: { 1: 0.74, 2: 0.74, 3: 0.64 },
  between: 10,
  smallTeam: { below: 24, radius: 14, step: 35, line: 36 },
  // frames: a move just used is marked so long, then slides to its place; hits are counted out this long after the last
  used: 70,
  slide: 12,
  hits: 90,
  // the clock: its last seconds, and how many frames a blink of them takes
  clock: { size: 46, hitsSize: 30, last: 10, blink: 30, colors: { calm: '#f7f6ff', rising: '#ff9f2e', last: '#ff4b3e' } },
};
const pbHeadSeen = new WeakMap(); // fighter -> what its panel has seen (pbHeadLook)
const pbHeadMet = new WeakSet(); // the Pokémon that have been out

/** Text at x, y (its baseline), readable on the mirrored side too, where left and right swap. */
function pbHeadText(ctx, text, x, y, { size, weight = 800, color = PB_HEAD.white, align = 'left', outline = 0, edge = PB_HEAD.dark }) {
  const isMirrored = ctx.getTransform().a < 0;
  ctx.save();
  ctx.translate(x, y);
  if (isMirrored) ctx.scale(-1, 1);
  ctx.font = `${weight} ${size}px ${PB_HEAD.font}`;
  ctx.textAlign = align === 'center' || !isMirrored ? align : { left: 'right', right: 'left' }[align];
  ctx.textBaseline = 'alphabetic';
  if (outline) {
    ctx.lineJoin = 'round';
    ctx.lineWidth = outline;
    ctx.strokeStyle = edge;
    ctx.strokeText(text, 0, 0);
  }
  ctx.fillStyle = color;
  ctx.fillText(text, 0, 0);
  ctx.restore();
}

function pbHeadWidth(ctx, text, size, weight = 800) {
  ctx.font = `${weight} ${size}px ${PB_HEAD.font}`;
  return ctx.measureText(text).width;
}

/** What a chip takes: a word on a rounded plate, `dot`: a dot of that colour before it. */
const pbHeadChipWidth = (ctx, { text, size, weight, dot }) => pbHeadWidth(ctx, text, size, weight) + size * (dot ? 1.9 : 0.9);

/** Draws a chip `height` px high with its top left corner at x, y. */
function pbHeadChip(ctx, chip, x, y, height) {
  const { text, size, weight, fill = PB_HEAD.plate, border = 'rgba(255,255,255,.2)', color, dot } = chip,
    width = pbHeadChipWidth(ctx, chip);
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, height * 0.28);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = border;
  ctx.stroke();
  if (dot) {
    ctx.fillStyle = dot;
    ctx.beginPath();
    ctx.arc(x + size * 0.75, y + height / 2, size * 0.27, 0, Math.PI * 2);
    ctx.fill();
  }
  pbHeadText(ctx, text, x + size * (dot ? 1.4 : 0.45), y + height / 2 + size * 0.36, { size, weight, color });
}

/** MR. MIME -> Mr. Mime (the engine's names are in capitals); a nickname stays as it was given. */
const pbHeadName = ({ rkNick, name }) => rkNick || name.toLowerCase().replace(/(^|[\s-])\(?\S/g, (letter) => letter.toUpperCase());

/** The share of its energy a fighter has; where there is none, of its moves' recharging that is behind it: 1 when every move is ready. */
function pbHeadEnergy(battle, fighter) {
  if (battle.pbUsesEnergy) return pbEnergyOf(battle, fighter) / PB_ENERGY.most;
  const { moves, lastUsed } = fighter;
  const ready = moves.map(({ name, cooldown }) => (cooldown ? pbHpClamp((battle.tick - (lastUsed[name] ?? -1e9)) / cooldown) : 1));
  return ready.length ? ready.reduce((sum, share) => sum + share, 0) / ready.length : 1;
}

/**
 * What has happened to a fighter since its panel was last drawn.
 * @param {{ move: object, t: number } | null} callout  the move last called at its place, maybe by the one out there before it
 * @returns {{ used: object | null, hits: number, hitAt: number, energy: number }} used: the callout of its own last move
 */
function pbHeadLook(battle, fighter, callout) {
  const now = battle.frame;
  pbHeadMet.add(fighter);
  let seen = pbHeadSeen.get(fighter);
  if (!seen || now < seen.at || now - seen.at > PB_HP.away) {
    seen = { since: now, used: null, serial: null, hits: 0, hitAt: battle.tick, energy: pbHeadEnergy(battle, fighter) };
    pbHeadSeen.set(fighter, seen);
  }
  seen.at = now;
  if (callout && callout.t >= seen.since) seen.used = callout;
  if (seen.serial !== fighter.actionSerial) Object.assign(seen, { serial: fighter.actionSerial, hits: 0 });
  const landed = battle.fighters.filter(
    (other) => other && other !== fighter && other.lastHitBy === fighter && other.lastHitAt > seen.hitAt,
  );
  if (landed.length) Object.assign(seen, { hits: seen.hits + 1, hitAt: Math.max(...landed.map((other) => other.lastHitAt)) });
  seen.energy += (pbHeadEnergy(battle, fighter) - seen.energy) * 0.15;
  return seen;
}

/** A Pokémon's portrait, with the face it makes now if that is loaded. */
function pbHeadPortrait({ assets }, { sp, fainted, flashT, stagger, action }, isStill = false) {
  const look = isStill ? 'Normal' : fainted || flashT > 0 || stagger > 0 ? 'Pain' : action ? 'Determined' : 'Normal',
    dex = sp.pdex || sp.dex;
  return assets.portraits[`${dex}_${look}`] || assets.portraits[`${dex}_Normal`];
}

/** Fills the place it is drawn in (the clip) with a picture, sharp; grey and dark for one out of the battle (no filter: slow on phones). */
function pbHeadPicture(ctx, [picture, ...part], x, y, size, isGrey) {
  ctx.fillStyle = '#2a2650';
  ctx.fillRect(x, y, size, size);
  ctx.imageSmoothingEnabled = false;
  if (picture) ctx.drawImage(picture, ...part, x, y, size, size);
  if (!isGrey) return;
  ctx.globalCompositeOperation = 'saturation';
  ctx.fillStyle = '#808080';
  ctx.fillRect(x, y, size, size);
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = 'rgba(10,12,22,.5)';
  ctx.fillRect(x, y, size, size);
}

/** The square frame at the panel's outer end; `image`: [a picture, and the part of it to show if not all]. */
function pbHeadFace(ctx, image, color, isGrey) {
  const size = PB_HEAD.face;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(0, 0, size, size, 16);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(4, 4, size - 8, size - 8, 12);
  ctx.fillStyle = PB_HEAD.white;
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(7, 7, size - 14, size - 14, 9);
  ctx.clip();
  pbHeadPicture(ctx, image, 7, 7, size - 14, isGrey);
  ctx.restore();
}

/** The name, as large as the types beside it allow. */
function pbHeadTitle(ctx, fighter, x, width) {
  const { y, size, least } = PB_HEAD.name,
    { rkLevel, rkCaught } = fighter.spec || {},
    chips = (fighter.showTypes || fighter.types).map((type) => ({
      text: type.toUpperCase(),
      size: 18,
      fill: gr5[type] || '#888',
      border: 'rgba(255,255,255,.35)',
    }));
  if (rkLevel) chips.push({ text: `Lv. ${rkLevel}`, size: 17 });
  const taken = chips.reduce((sum, chip) => sum + pbHeadChipWidth(ctx, chip) + 7, 5) + (rkCaught ? 30 : 0),
    name = pbHeadName(fighter),
    fitted = Math.max(least, Math.min(size, Math.floor((size * (width - taken)) / pbHeadWidth(ctx, name, size))));
  pbHeadText(ctx, name, x, y, { size: fitted, outline: 6 });
  let at = x + pbHeadWidth(ctx, name, fitted) + 12;
  if (rkCaught) {
    bqa(ctx, at + 10, y - 12, 10);
    at += 30;
  }
  for (const chip of chips) {
    pbHeadChip(ctx, chip, at, y - 23, 26);
    at += pbHeadChipWidth(ctx, chip) + 7;
  }
}

/** What stands beside the last move: hits landed, and what raises, lowers or guards the fighter. */
function pbHeadSigns(battle, fighter, seen) {
  const sign = (text, border, color = border) => ({ text, size: 18, border, color }),
    signs = [];
  if (seen.hits > 1 && battle.tick - seen.hitAt < PB_HEAD.hits) signs.push(sign(`${seen.hits} HITS`, PB_HEAD.gold));
  if (fighter.protecting) signs.push(sign('PROTECT', '#7ef0c8'));
  if (fighter.followMe14 > battle.tick) signs.push(sign('FOLLOW ME', '#ffe680'));
  if (fighter.rkPdx) signs.push(sign(..._ja$n197(fighter)));
  const stages = ['atk', 'spa', 'spe', 'def', 'spd'].map((stat) => [stat.toUpperCase(), fighter.stages?.[stat] || 0]),
    isEven = stages[0][1] && stages.every(([, stage]) => stage === stages[0][1]);
  for (const [stat, stage] of isEven ? [['ALL', stages[0][1]]] : stages)
    if (stage) signs.push(sign(`${stat}${stage > 0 ? '+' : ''}${stage}`, stage > 0 ? '#ff8a62' : '#6fa2ff'));
  return signs;
}

/** The row under the bars: the last move at its outer end, the HP just lost at the inner one, the rest between them while it fits. */
function pbHeadRow(ctx, battle, fighter, seen, x, width) {
  const { y, height } = PB_HEAD.row,
    lost = pbHpLost(battle, fighter);
  let at = x,
    end = x + width;
  if (lost) {
    const chip = { text: `-${lost.amount}`, size: 25, fill: 'rgba(58,12,20,.88)', border: '#ff5a4e', color: '#ffd9d2' },
      wide = pbHeadChipWidth(ctx, chip);
    end -= wide;
    ctx.save();
    ctx.globalAlpha *= lost.alpha;
    ctx.translate(end + wide / 2, y + height / 2);
    ctx.scale(lost.grow, lost.grow);
    pbHeadChip(ctx, chip, -wide / 2, -height / 2, height);
    ctx.restore();
    end -= 10;
  }
  if (seen.used) {
    const { move, t } = seen.used,
      age = battle.frame - t,
      marked = 1 - pbHpClamp((age - PB_HEAD.used) / PB_HEAD.slide),
      chip = { text: move.name, size: 23, weight: 600, dot: gr5[move.type] || '#888' };
    if (marked) {
      ctx.save();
      ctx.globalAlpha *= marked;
      pbHeadText(ctx, 'USED', at, y + height / 2 + 6, { size: 17, weight: 700, color: '#a9adc6' });
      ctx.restore();
      at += (pbHeadWidth(ctx, 'USED', 17, 700) + 10) * marked;
    }
    pbHeadChip(ctx, chip, at, y, height);
    at += pbHeadChipWidth(ctx, chip) + 8;
  }
  if (fighter.rkItem && at + 48 <= end) at = Yqa(ctx, fighter, at, y + 2, height - 4);
  for (const sign of pbHeadSigns(battle, fighter, seen)) {
    const wide = pbHeadChipWidth(ctx, sign);
    if (at + wide > end) continue;
    pbHeadChip(ctx, sign, at, y + 2, height - 4);
    at += wide + 7;
  }
}

/** The panel of `fighter`, its corner at 0, 0, its column `width` px wide. */
function pbHeadPanel(ctx, battle, fighter, color, callout, width) {
  const { column: x, hp, energy, face } = PB_HEAD,
    seen = pbHeadLook(battle, fighter, callout);
  pbHeadFace(ctx, [pbHeadPortrait(battle, fighter)], color, fighter.fainted);
  if (fighter.status) {
    const { label, color: fill } = Yn0(fighter.status),
      chip = { text: fighter.toxic ? 'TOX' : label, size: 19, fill, border: PB_HEAD.dark, color: '#1d1a40' };
    pbHeadChip(ctx, chip, (face - pbHeadChipWidth(ctx, chip)) / 2, face - 14, 27);
  }
  pbHeadTitle(ctx, fighter, x, width);

  pbHpBar(ctx, battle, fighter, x, hp.y, width, hp.height);
  const left = fighter.hp <= 0 ? 0 : Math.max(1, Math.round(fighter.hpShown));
  pbHeadText(ctx, `${left}/${Math.round(fighter.maxHp)}`, x + 10, hp.y + hp.height - 6, { size: 26, outline: 6 });

  const label = 'ENERGY',
    long = width - pbHeadWidth(ctx, label, 16) - 12;
  ctx.fillStyle = PB_HP.track;
  pbHpShape(ctx, x, energy.y, long, energy.height);
  ctx.fill();
  const isEmpty = battle.pbUsesEnergy && fighter.moves.every((move) => pbEnergyFor(battle, fighter, move) < 1);
  // (full: as bright as the text of the attack that will use it, and it glimmers)
  const isFull = battle.pbUsesEnergy && pbIsFull(battle, fighter) && Math.sin(battle.frame * 0.14) > -0.4;
  ctx.fillStyle = isEmpty ? '#ff9f2e' : isFull ? PB_ENERGY_COLORS.full : '#4f9df5';
  pbHpShape(ctx, x, energy.y, long * seen.energy, energy.height);
  ctx.fill();
  pbHeadText(ctx, label, x + width, energy.y + 12, { size: 16, align: 'right', outline: 4 });

  pbHeadRow(ctx, battle, fighter, seen, x, width);
}

/**
 * A trainer's team, in a row from x on, the trainer's name after it.
 * @param {{ mons: object[], trainer: string, color: string, rkBall?: object, rkLeague?: object }} team
 * @returns {number} where the row ends
 */
function pbHeadTeam(ctx, battle, { mons, trainer, color, rkBall, rkLeague }, x, y, { radius, step }) {
  for (const mon of mons) {
    const isOut = battle.fighters.includes(mon) && !mon.hidden && !mon.fainted,
      status = Kqa(mon),
      r = isOut ? radius * 1.14 : radius;
    x += step / 2;
    if (!pbHeadMet.has(mon)) $qa(ctx, x, y, radius - 3, rkBall, false, mon.fainted, status);
    else {
      const circle = (cx, cy, size, fill) => {
        ctx.beginPath();
        ctx.arc(cx, cy, size, 0, Math.PI * 2);
        ctx.fillStyle = fill;
        ctx.fill();
      };
      circle(x, y, r + 2, isOut ? PB_HEAD.gold : PB_HEAD.dark);
      ctx.save();
      circle(x, y, r - 1, PB_HEAD.dark);
      ctx.clip();
      pbHeadPicture(ctx, [pbHeadPortrait(battle, mon, true)], x - r, y - r, 2 * r, mon.fainted);
      ctx.restore();
      if (status) {
        circle(x + r * 0.7, y - r * 0.7, r * 0.36 + 2, PB_HEAD.dark);
        circle(x + r * 0.7, y - r * 0.7, r * 0.36, status);
      }
    }
    x += step / 2;
  }
  const size = Math.max(20, radius);
  pbHeadText(ctx, trainer, x + 8, y + size * 0.36, { size, weight: 700, outline: size / 3, edge: color });
  x += 8 + pbHeadWidth(ctx, trainer, size, 700);
  return rkLeague ? x + 6 + g1e(ctx, rkLeague, x + 6, y - size * 0.6, size * 1.2) : x;
}

/** Runs `draw` with 0, 0 at the header's corner of that side, mirrored on the right. */
function pbHeadOnSide(ctx, side, margin, draw) {
  ctx.save();
  if (side) {
    ctx.translate(F0.W, 0);
    ctx.scale(-1, 1);
  }
  ctx.translate(margin, 0);
  draw();
  ctx.restore();
}

/** How wide a panel's column may be, in its own px, so that it ends before the middle of the screen. */
const pbHeadColumn = (margin, scale) =>
  Math.min(PB_HEAD.columnMax, (F0.W / 2 - margin - (F0.landscape ? PB_HEAD.middleWide : PB_HEAD.middle)) / scale - PB_HEAD.column);

/** How far in from the sides of the canvas the panels stand: further where the screen has a notch there (battle.pbCovered.notch). */
const pbHeadMargin = (battle) => PB_HEAD.margin + (battle.pbCovered?.notch || 0);

/** Whether the page shows the team of the fighter in this place itself: yours, whose place is the first (0). */
const pbIsTeamOnPage = (battle, place) => place === 0 && !!battle.pbCovered;

/** One side of a one-on-one battle's header. */
function pbDrawHeaderSide(ctx, battle, fighter) {
  const { top, height, team: row } = PB_HEAD,
    margin = pbHeadMargin(battle),
    { side } = fighter,
    team = battle.teams[side],
    color = team?.color || (side ? '#3a6ae8' : '#e8341c');
  let foot = top + height;
  pbHeadOnSide(ctx, side, margin, () => {
    ctx.translate(0, top);
    pbHeadPanel(ctx, battle, fighter, color, battle.callouts?.[side], pbHeadColumn(margin, 1));
    if (battle.teamMode && team && !pbIsTeamOnPage(battle, side)) {
      pbHeadTeam(ctx, battle, team, 0, height + row.below, row);
      foot += row.below + row.radius;
    }
  });
  (battle.pbHeadEnds ||= [])[side] = foot;
}

/** How large the panels of a side with `count` fighters are, and where they end. */
const pbHeadScale = (count) => PB_HEAD.smaller[Math.min(3, Math.max(1, count))];
const pbHeadFoot = (count) => PB_HEAD.top + count * (PB_HEAD.height * pbHeadScale(count) + PB_HEAD.between);

/** The header of a battle with more fighters: a panel each, under them the teams. */
function pbDrawHeaderTeams(ctx, battle) {
  const { top, between, height, smallTeam: row } = PB_HEAD,
    margin = pbHeadMargin(battle);
  for (const side of [0, 1]) {
    const places = battle.teams.filter((team) => team.side === side && !team.rkGhost).sort((a, b) => a.slot - b.slot),
      scale = pbHeadScale(places.length),
      width = pbHeadColumn(margin, scale);
    let foot = pbHeadFoot(places.length) - between;
    pbHeadOnSide(ctx, side, margin, () => {
      places.forEach((team, i) => {
        const fighter = battle.fighters[team.fi];
        ctx.save();
        ctx.translate(0, top + i * (height * scale + between));
        ctx.scale(scale, scale);
        if (fighter && !fighter.hidden) pbHeadPanel(ctx, battle, fighter, team.color, battle.callouts?.[team.fi], width);
        else {
          const face = battle.assets.trainers[`${team.key}_face`];
          pbHeadFace(ctx, face ? [face, 4, 0, 36, 36] : [], team.color, true);
          if (team.out) pbHeadText(ctx, `${team.trainer} · OUT`, PB_HEAD.column, 62, { size: 30, color: '#a9adc6', outline: 6 });
        }
        ctx.restore();
      });
      // (both places of a side may be one trainer's, who has one team for them)
      const seats = battle.rk.seats,
        isShared = !!seats?.[places[0]?.fi]?.player?.pool,
        hasLines = !F0.landscape && !isShared && places.length > 1;
      let x = 0,
        y = pbHeadFoot(places.length) + row.below - between;
      for (const team of (isShared ? places.slice(0, 1) : places).filter(({ rkWild, fi }) => !rkWild && !pbIsTeamOnPage(battle, fi))) {
        const mons = (isShared ? seats[team.fi].list : team.mons).filter(Boolean),
          end = pbHeadTeam(ctx, battle, { ...team, mons }, x, y, row);
        foot = y + row.radius;
        if (hasLines) y += row.line;
        else x = end + 20;
      }
    });
    (battle.pbHeadEnds ||= [])[side] = foot;
  }
}

/** Where a line of a Free-for-all's points stands (`wide` px long): under the clock, where the page has its buttons at the arena's foot. */
const pbHeadScoreSpot = (line, wide) => ({ x: (F0.W - wide) / 2, y: (F0.landscape ? 86 : 336) + line * 34 });

/**
 * The time a battle has left, and what it does to the fight: from the last quarter on every hit lands harder, up to four times (the
 * engine's own rule, UGa).
 * @param {object} battle
 * @returns {{ text: string, hits: number, stage: 'calm' | 'rising' | 'last' }} hits: how many times as hard they land
 */
function pbHeadClock(battle) {
  const { limitFrame } = battle.rk,
    now = (battle.over && battle.koFrame) || battle.frame,
    // (while the balls are thrown patch 37 keeps the start out of reach, and the time does not run yet)
    frame = battle.fightStart < limitFrame ? Math.max(battle.fightStart, now) : (battle.pbSendOut?.fightStart ?? now),
    seconds = Math.max(0, Math.ceil((limitFrame - frame) / 60)),
    hits = UGa({ frame, rk: battle.rk });
  return {
    text: `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`,
    hits,
    stage: seconds <= PB_HEAD.clock.last ? 'last' : hits >= 1.05 ? 'rising' : 'calm', // (from the first number that is not ×1.0)
  };
}

/**
 * The clock, at the top in the middle; upright, where the panels meet there, below them. Orange with how hard the hits land once
 * that rises, red and blinking at the end.
 * @returns {boolean} whether it was drawn
 */
function pbDrawHeaderClock(ctx, battle) {
  if (!battle.rk || battle.videoHud) return false;
  const { size, hitsSize, colors, blink } = PB_HEAD.clock,
    { text, hits, stage } = pbHeadClock(battle),
    color = colors[stage],
    x = F0.W / 2,
    y = F0.landscape ? 64 : 276;
  ctx.save();
  if (stage === 'last' && !battle.over && !pbHpCalm && battle.frame % blink > blink * 0.6) ctx.globalAlpha *= 0.35;
  pbHeadText(ctx, text, x, y, { size, align: 'center', color, outline: 10 });
  ctx.restore();
  if (hits >= 1.05) {
    const label = `×${hits.toFixed(1)}`;
    if (F0.landscape) pbHeadText(ctx, label, x + pbHeadWidth(ctx, text, size) / 2 + 14, y, { size: hitsSize, color, outline: 8 });
    else pbHeadText(ctx, label, x, y + hitsSize + 8, { size: hitsSize, align: 'center', color, outline: 8 });
  }
  return true;
}
