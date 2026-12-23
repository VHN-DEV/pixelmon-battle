// Engine patch 37-send-out-show: the battle's opening as the anime and the games stage it. After the VS opening (patch 20) the two
// sides send their Pokémon out one after the other, the foe's first: the trainer throws the ball out to the spot, it opens in the air
// there, a red beam runs down from it and the Pokémon takes shape in red before its colours come back, while the ball flies back to
// the trainer's hand and the camera closes in on the Pokémon, its name standing large below it. Then the camera pulls back over the
// field, 3, 2, 1 count down, and FIGHT! starts the battle.
// The page asks for it (b.pbSendOutShow, src/offline/js/main.js); without it the opening stays the engine's (both sides at once).
// A page's field may choose the spot of each send-out, in the show or later: b.pbBeforeSendOut(team, mon) sets team.spawn for it; and how
// the Pokémon comes out there: mon.pbEntry(ball), a generator stepped each tick from the ball's opening on. It yields 'out' when the
// engine is to set the Pokémon on its spot, and ends when it has come out; the ball opens low over the spot then, with the red light, and
// flies back meanwhile. mon.pbEntryView, a box of the arena ({ x0, y0, x1, y1 }), is what the camera shows as long as it is set; one left
// for the close-up goes when that ends.
// The 3D view reads the same state (b.pbSendOut, fighter.pbAppearLook) for its own close-up and red shape (src/view3d).
//
// How: at tick 50 the engine gives each team a generator that sends its lead out (team.ctl, stepped by Jxe). pbSendOutBegin starts
// the show; pbSendOutHeld keeps a team's generator waiting until its side's turn; pbSendOutStep moves the show on. The fight's start
// (fightStart) waits for the count: it is set when the count begins, and the ranked time limit, counted from it, moves on as much.

/** The show's timings, in ticks (60 a second), and its order. */
const PB_SEND_OUT = {
  sidesInOrder: [1, 0], // the foe's side first, then the player's, as the games have it
  appear: 34, // the red shape growing, then its colours coming back
  hold: 70, // the close-up with the name, once the Pokémon is out and its entry (abilities) is over
  out: 40, // the camera pulling back over the field
  count: 40, // each of 3, 2, 1
  nameIn: 10, // the name popping in
  nameOut: 12, // and fading at the end of the close-up
};
/** The red of a Pokémon coming out of its ball (and of the beam), as the engine's red of one going back in. */
const PB_SEND_OUT_RED = [255, 64, 48];
/** The close-up: how much of the battle area's width the Pokémon takes at most, the room kept above it (under the HP plates, patch
 * 26's edge) and above the name, canvas px; and the closest the camera goes (canvas px for one px of the arena), so a small Pokémon
 * is not blown up into blocks. */
const PB_SEND_OUT_FILL = { w: 0.7, top: 20, aboveName: 64, zoom: 12 };
/** How far past the arena's edges the close-up may look, arena px: the engine paints 360 there, and nothing after. */
const PB_SEND_OUT_PAST_EDGE = { side: 340, top: 340, bottom: 340 };
/** The beam's strokes, canvas px whatever the zoom: glow, body, white-hot core. */
const PB_SEND_OUT_BEAM_PX = [34, 16, 6];
/** Where the name stands, as a share of the battle area's height from its top. */
const PB_SEND_OUT_NAME_AT = 0.84;

/** The height a ball opens at over a Pokémon that comes out its own way (mon.pbEntry), arena px. */
const PB_SEND_OUT_LOW = 34;

/** The show is running and the battle has not begun: the sends of now belong to it. */
const pbSendOutOn = (b) => !!b.pbSendOut && b.phase === 'intro';
/** The ball opens with its red light and flies back: in the show, and for a Pokémon that comes out its own way. */
const pbSendOutRed = (b, mon) => pbSendOutOn(b) || !!mon.pbEntry;

/**
 * Starts the show, once the engine has given each team its send-out (tick 50). Two sides only.
 * @param {object} b the battle
 */
function pbSendOutBegin(b) {
  const sides = [...new Set(b.teams.map((team) => team.side))];
  if (!b.pbSendOutShow || sides.length !== 2) return;
  b.pbSendOut = {
    order: PB_SEND_OUT.sidesInOrder.filter((side) => sides.includes(side)),
    turn: 0,
    stage: 'wait', // wait (the VS opening), send, hold (each side in turn), out, count, done
    at: b.tick,
    nameAt: null,
    beeps: 0,
    fightStart: b.fightStart, // the engine's, which the ranked time limit was counted from
    versusEnd: b.fightStart - 8, // the VS opening keeps its length (patch 20 ends it here)
  };
  b.fightStart = 1e9; // (set for real when the count begins)
}

/**
 * Whether a team's send-out waits: during the VS opening, and while the other side has its turn.
 * @param {object} b the battle
 * @param {object} team
 */
function pbSendOutHeld(b, team) {
  const show = b.pbSendOut;
  if (!show || !team.ctl) return false;
  return show.stage === 'wait' || ((show.stage === 'send' || show.stage === 'hold') && team.side !== show.order[show.turn]);
}

/** The Pokémon a side has out. */
const pbSendOutMons = (b, side) =>
  b.teams
    .filter((team) => team.side === side)
    .map((team) => b.fighters[team.fi ?? team.side])
    .filter((mon) => mon && !mon.hidden && !mon.fainted);

/**
 * Moves the show on, each tick, after the teams' send-outs have stepped.
 * @param {object} b the battle
 */
function pbSendOutStep(b) {
  const show = b.pbSendOut;
  if (!show || show.stage === 'done') return;
  const side = show.order[show.turn];
  const next = (stage) => ((show.stage = stage), (show.at = b.tick));
  if (show.stage === 'wait' && b.tick >= show.versusEnd - 4)
    next('send'); // (as the VS bands finish leaving)
  else if (show.stage === 'send') {
    const out = pbSendOutMons(b, side);
    if (show.nameAt == null && out.length) {
      show.nameAt = b.tick;
      for (const mon of out) mon.rkKey && b.sfx('cry_' + mon.rkKey, 0.9, mon.x); // (its cry, when there is one)
    }
    if (b.teams.every((team) => team.side !== side || !team.ctl)) next('hold');
  } else if (show.stage === 'hold' && b.tick - show.at >= PB_SEND_OUT.hold) {
    show.nameAt = null;
    for (const mon of pbSendOutMons(b, side)) mon.pbEntryView = null;
    next(++show.turn < show.order.length ? 'send' : 'out');
  } else if (show.stage === 'out' && b.tick - show.at >= PB_SEND_OUT.out) {
    next('count');
    const fightStart = b.tick + 3 * PB_SEND_OUT.count + 8; // (FIGHT! shows 8 ticks before it, as the engine has it)
    const later = fightStart - show.fightStart;
    b.fightStart = fightStart;
    if (b.rk) for (const key of ['limitFrame', 'sdFrame']) Number.isFinite(b.rk[key]) && (b.rk[key] += later);
  }
  if (show.stage === 'count') {
    const number = Math.floor((b.tick - show.at) / PB_SEND_OUT.count);
    if (number < 3 && show.beeps <= number) ((show.beeps = number + 1), b.sfx('eg53mc_sb_blip', 0.9));
    if (b.tick >= b.fightStart) show.stage = 'done';
  }
}

/**
 * The ball's way while the show sends: thrown all the way out to the spot, it ends a little above it (higher over a big Pokémon) and
 * opens there, well away from the trainer.
 * @param {{ x: number, y: number, z: number }} ball  moved
 * @param {{ x: number, y: number }} from  where the trainer let go of it
 * @param {{ x: number, y: number }} to  the spot the Pokémon comes out on
 * @param {number} k  0 to 1, how far along
 * @param {object} mon  the Pokémon in it
 */
function pbSendOutBallPath(ball, from, to, k, mon) {
  const open = mon.pbEntry ? PB_SEND_OUT_LOW : Math.min(56, 18 + mon.bodyH * 0.3); // its height when it opens
  ball.x = from.x + (to.x - from.x) * k;
  ball.y = from.y + (to.y - from.y) * k;
  ball.z = 14 + Math.sin(k * Math.PI) * 46 - k * 14 + k * open;
}

/**
 * The Pokémon comes out of the open ball: a red beam from the ball to it, and it takes shape in red (pbSendOutLook).
 * @param {object} b the battle
 * @param {object} mon  placed on its spot, just shown
 * @param {{ x: number, y: number, z: number }} ball  the open ball
 * @returns {number} the engine's own appear time for it: none
 */
function pbSendOutAppear(b, mon, ball) {
  mon.pbAppearT = PB_SEND_OUT.appear;
  mon.pbAppearLook = pbSendOutLook(mon); // (kept on it each tick: the 3D view draws it too, src/view3d/mons.js)
  const [r, g, bl] = PB_SEND_OUT_RED;
  const from = { x: ball.x, y: ball.y - ball.z }; // (where it opened: the ball flies back while the beam fades)
  b.visual({
    layer: 'top',
    life: 26,
    draw: (ctx, frame, age) => {
      const to = { x: mon.x, y: mon.y - mon.z - mon.bodyH * 0.5 };
      const reach = Math.min(1, (age + 1) / 6),
        fade = age < 14 ? 1 : Math.max(0, 1 - (age - 14) / 12);
      const dx = to.x - from.x,
        dy = to.y - from.y,
        length = Math.hypot(dx, dy) || 1,
        nx = -dy / length,
        ny = dx / length;
      // a wavering line, still at both ends
      const points = [];
      for (let i = 0; i <= 14; i++) {
        const k = (i / 14) * reach,
          wave = 2.4 * Math.sin(k * Math.PI) * Math.sin(k * 11 - age * 0.8);
        points.push([from.x + dx * k + nx * wave, from.y + dy * k + ny * wave]);
      }
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = ctx.lineJoin = 'round';
      const colors = [
        `rgba(${r},${g},${bl},${0.22 * fade})`,
        `rgba(${r},${g + 10},${bl},${0.6 * fade})`,
        `rgba(255,226,214,${0.9 * fade})`,
      ];
      for (const [i, color] of colors.entries()) {
        ctx.lineWidth = PB_SEND_OUT_BEAM_PX[i] / (b.cam.z || 1);
        ctx.strokeStyle = color;
        ctx.beginPath();
        points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        ctx.stroke();
      }
      // the glow at the ball's mouth
      const glowR = 44 / (b.cam.z || 1),
        glow = ctx.createRadialGradient(from.x, from.y, 0, from.x, from.y, glowR);
      glow.addColorStop(0, `rgba(255,230,220,${0.9 * fade})`);
      glow.addColorStop(0.4, `rgba(${r},${g},${bl},${0.5 * fade})`);
      glow.addColorStop(1, `rgba(${r},${g},${bl},0)`);
      ctx.fillStyle = glow;
      ctx.fillRect(from.x - glowR, from.y - glowR, glowR * 2, glowR * 2);
      ctx.restore();
    },
  });
  return 0;
}

/** Ticks the open ball stays where it opened, the beam running, before it flies back. */
const PB_SEND_OUT_BALL_STAYS = 14;

/**
 * The ball, once the beam has done its work, shuts and flies back to the trainer's hand, as in the anime. As long as the red shape
 * takes (PB_SEND_OUT.appear).
 * @param {object} team  its trainer (team.tr) catches it
 * @param {{ x: number, y: number, z: number, rot: number, open: boolean }} ball  moved
 */
function* pbSendOutBallBack(team, ball) {
  for (let t = 0; t < PB_SEND_OUT_BALL_STAYS; t++) yield;
  ball.open = false;
  const from = { ...ball },
    back = PB_SEND_OUT.appear - PB_SEND_OUT_BALL_STAYS;
  for (let t = 1; t <= back; t++) {
    const k = t / back,
      hand = { x: team.tr.x + (team.side ? -6 : 6), y: team.tr.y }; // (as the engine's throw starts: 14 above the feet)
    ball.x = from.x + (hand.x - from.x) * k;
    ball.y = from.y + (hand.y - from.y) * k;
    ball.z = from.z + (14 - from.z) * k + Math.sin(k * Math.PI) * 24;
    ball.rot -= 0.4;
    yield;
  }
}

/**
 * A Pokémon comes out its own way (mon.pbEntry) while its ball flies back: steps both, each tick, and hands on what the entry yields.
 * @param {object} team
 * @param {object} mon
 * @param {{ x: number, y: number, z: number, rot: number, open: boolean }} ball  the open ball
 * @param {{ dead: boolean }} shown  its picture, taken away once it is back
 */
function* pbSendOutEntry(team, mon, ball, shown) {
  const back = pbSendOutBallBack(team, ball),
    entry = mon.pbEntry(ball);
  for (let step = entry.next(); !step.done || !shown.dead; step = step.done ? step : entry.next()) {
    if (back.next().done) shown.dead = true;
    yield step.value;
  }
}

/**
 * How a Pokémon coming out is drawn (the engine's tint, its strength and the size): a red shape growing to its size, then its colours
 * coming back.
 * @param {object} mon  with pbAppearT, ticks left of it
 * @returns {[number[], number, number]}
 */
function pbSendOutLook(mon) {
  const done = 1 - mon.pbAppearT / PB_SEND_OUT.appear;
  const grow = Math.min(1, done / 0.35),
    red = done < 0.55 ? 1 : Math.max(0, 1 - (done - 0.55) / 0.45);
  return [PB_SEND_OUT_RED, 0.92 * red, 0.3 + 0.7 * (1 - (1 - grow) ** 3)];
}

/**
 * The camera of the show: close on the side whose turn it is, its spot before its Pokémon is out. Leaves the camera to the engine
 * (false) at other times, and while a sequence of the engine's own holds it (a giant's entry).
 * @param {object} b the battle
 * @param {{ x: number, y: number, w: number, h: number, cx: number, cy: number }} area  the battle area on the canvas (the engine's ge())
 * @returns {boolean} whether it moved the camera
 */
function pbSendOutCamera(b, area) {
  const show = b.pbSendOut;
  if (!show || !(show.stage === 'send' || show.stage === 'hold') || b.over || b.camScript) return false;
  const side = show.order[show.turn],
    isEntering = show.stage === 'send' && b.teams.some((team) => team.side === side && team.mons[0].pbEntryView),
    boxes = [],
    shown = [];
  for (const team of b.teams) {
    if (team.side !== side || team.rkGhost) continue;
    const mon = b.fighters[team.fi ?? team.side];
    const out = mon && !mon.hidden,
      body = out ? mon : team.mons[0],
      at = out ? { x: mon.x, y: mon.y - Math.max(0, mon.z) } : team.spawn;
    if (!at || !body) continue;
    shown.push(body);
    if (body.pbEntryView) {
      boxes.push(body.pbEntryView);
      continue;
    }
    if (isEntering && out && !(mon.pbAppearT > 0)) continue; // (it is out: the camera is its partner's, who is still on its own way)
    const half = Math.max(body.radius || 12, (body.bodyH || 30) * 0.4);
    boxes.push({ x0: at.x - half, x1: at.x + half, y0: at.y - (body.bodyH || 30), y1: at.y + 4 });
  }
  if (!boxes.length) return false;
  const x0 = Math.min(...boxes.map((box) => box.x0)),
    x1 = Math.max(...boxes.map((box) => box.x1)),
    y0 = Math.min(...boxes.map((box) => box.y0)),
    y1 = Math.max(...boxes.map((box) => box.y1));
  // between the HP plates and the name
  const top = area.y + PB_CAMERA_EDGES.top + PB_SEND_OUT_FILL.top,
    bottom = area.y + area.h * PB_SEND_OUT_NAME_AT - PB_SEND_OUT_FILL.aboveName;
  const nearest = pbCameraNearest(F0, b, shown, PB_CAMERA_NEAREST.sendOut);
  const zoom = Math.min((area.w * PB_SEND_OUT_FILL.w) / (x1 - x0), (bottom - top) / (y1 - y0), PB_SEND_OUT_FILL.zoom, nearest);
  const [x, y] = pbCameraKeepIn(b, area, zoom, (x0 + x1) / 2, (y0 + y1) / 2 - ((top + bottom) / 2 - area.cy) / zoom, PB_SEND_OUT_PAST_EDGE);
  const cam = b.cam;
  cam.zoom = cam.zoom > 0 ? cam.zoom * Math.exp(Math.log(zoom / cam.zoom) * 0.1) : zoom;
  cam.x += (x - cam.x) * 0.12;
  cam.y += (y - cam.y) * 0.12;
  cam.z = cam.zoom;
  cam.ox = cam.oy = 0;
  cam.vzf = 1;
  cam.vdx = cam.vdy = 0;
  cam.trauma = Math.max(0, cam.trauma - 0.035);
  b.camSnap = false;
  return true;
}

/**
 * Draws the show over the arena: the name of the Pokémon in the close-up, and the count.
 * @param {CanvasRenderingContext2D} ctx
 * @param {object} b the battle
 * @param {{ landscape: boolean, hudH: number }} layout  the engine's layout (F0)
 * @param {{ x: number, y: number, w: number, h: number, cx: number, cy: number }} area  the battle area (ge())
 */
function pbDrawSendOutShow(ctx, b, layout, area) {
  const show = b.pbSendOut;
  if (!show) return;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (show.nameAt != null) {
    ctx.save();
    const text = pbSendOutMons(b, show.order[show.turn])
      .map((mon) => mon.name)
      .join(' & ');
    const age = b.tick - show.nameAt,
      left = show.stage === 'hold' ? PB_SEND_OUT.hold - (b.tick - show.at) : Infinity;
    const grow = pbEaseOutBack(Math.min(1, age / PB_SEND_OUT.nameIn));
    let px = layout.landscape ? 104 : 84;
    ctx.font = `${px}px Pixel`;
    const width = ctx.measureText(text).width;
    width > area.w * 0.9 && (ctx.font = `${(px = Math.floor((px * area.w * 0.9) / width))}px Pixel`);
    ctx.globalAlpha = Math.max(0, Math.min(1, age / PB_SEND_OUT.nameIn, left / PB_SEND_OUT.nameOut));
    ctx.translate(area.cx, area.y + area.h * PB_SEND_OUT_NAME_AT);
    ctx.scale(grow, grow);
    const depth = Math.round(px * 0.09);
    pbOutlinedText(ctx, text, 0, depth, '#ff9a2a', '#0b0d16', px * 0.22); // (an orange edge under the letters)
    pbOutlinedText(ctx, text, 0, 0, '#ffffff', '#0b0d16', px * 0.2);
    ctx.restore();
  }
  if (show.stage === 'count') {
    const age = b.tick - show.at,
      number = 3 - Math.floor(age / PB_SEND_OUT.count),
      t = age % PB_SEND_OUT.count;
    if (number >= 1) {
      const pop = 1 - (1 - Math.min(1, t / 8)) ** 3;
      ctx.globalAlpha = Math.min(1, (PB_SEND_OUT.count - t) / 8);
      ctx.translate(area.cx, layout.landscape ? area.cy - 30 : layout.hudH + 560);
      ctx.scale(1.8 - 0.8 * pop, 1.8 - 0.8 * pop);
      ctx.rotate(-0.05);
      ctx.font = '900 italic 220px Rubik';
      pbOutlinedText(ctx, String(number), 0, 0, '#ffd23f', '#140a04', 28);
    }
  }
  ctx.restore();
}
