// Engine patch 84-rayquaza-flight: Rayquaza's basic attacks, in every form (when it strikes and dashes in: patch 24-basic-attacks, which
// says what each field means): it bites and wrenches the foe about, or turns round and whips its tail into it. Both poses are drawn live
// (flight.js: PB_RQ_POSES).

/** Where a point of its body, s px behind the collar, is so many ticks into TailWhip, in the battle (its waves left out). */
function pbRqWhippedTo(f, ticks, s) {
  const { whip: { from, side }, leap } = f.pbRq, { ways, along } = pbRqForm(f), STEP = 6;
  const headingAt = (at) => from + side * pbRqWhipped(ticks - (PB_RQ_WHIP.trails * at) / along.length);
  const reach = ways[1].reach + PB_RQ_WHIP.out * pbRqWhipOut(ticks);
  let x = Math.cos(headingAt(0)) * reach, y = Math.sin(headingAt(0)) * reach;
  for (let at = 0; at < s; at += STEP) {
    const step = Math.min(STEP, s - at);
    (x -= Math.cos(headingAt(at)) * step), (y -= Math.sin(headingAt(at)) * step);
  }
  return { x: f.x + x * f.sx * f.scale, y: f.y - f.z + (y * PB_RQ_VIEW.flat - PB_RQ_LIFT - leap) * f.sy * f.scale };
}

/** The air its tail cuts: streaks behind the end of it, each down to a point where that was a moment before. [how far along the body, how wide (of the body's length), ticks it lasts, colour] */
const PB_RQ_STREAKS = [
  [0.99, 0.09, 8, 'rgba(120, 226, 160, 0.24)'],
  [1, 0.045, 7, 'rgba(236, 255, 242, 0.85)'],
  [0.86, 0.03, 5, 'rgba(236, 255, 242, 0.55)'],
  [0.74, 0.02, 4, 'rgba(236, 255, 242, 0.4)'],
];
const pbRqCutAir = (b, f) => {
  const { from, until, trails } = PB_RQ_WHIP;
  b.visual({
    layer: 'top',
    life: until + trails,
    draw: (ctx) => {
      const { animT: ticks } = f, tail = pbRqForm(f).along.length;
      if (f.anim !== 'TailWhip' || f.hidden || !f.pbRq?.whip || ticks < from + trails) return;
      ctx.save();
      ctx.globalAlpha *= pbRqEase(ticks, from + trails, 12) * (1 - pbRqEase(ticks, until - 5, until + trails));
      for (const [along, wide, lasts, colour] of PB_RQ_STREAKS) {
        ctx.fillStyle = colour;
        ctx.beginPath();
        const inner = [];
        for (let i = 0; i <= 16; i++) {
          const then = ticks - (i / 16) * lasts, edge = pbRqWhippedTo(f, then, tail * along);
          ctx.lineTo(edge.x, edge.y);
          inner.push(pbRqWhippedTo(f, then, tail * (along - wide * (1 - i / 16))));
        }
        for (const { x, y } of inner.reverse()) ctx.lineTo(x, y);
        ctx.fill();
      }
      ctx.restore();
    },
  });
};

const PB_RQ_BASIC = {
  strikes: [
    { anim: 'JawSnap', type: 'dark', power: 40, hits: [[4, 0.6, 0.2], [7, 0.4, 2.6]], sfx: 'ab42ma_bite_snap' },
    { anim: 'TailWhip', type: 'dragon', power: 30, hits: [[5, 1, 3.4]], push: true, starts: pbRqCutAir },
  ],
  quick: { 'dash-in': 'Walk', chase: 'Walk' },
}; // prettier-ignore
Object.assign(PB_BASIC_ATTACKS, { '0384': PB_RQ_BASIC, '0384-0001': PB_RQ_BASIC, '0384-0002': PB_RQ_BASIC });
