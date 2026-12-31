// Engine patch 124-waiting-stance: the steel of Metal Burst. The engine crossed two swords before whoever waited in it, which hid the smaller
// ones, and threw little blades back. In the anime it is lumps of steel in a blue glow that burst off Levi's Archaludon (EP1355), and a ball of
// white light that Byron's Bastiodon gathers (EP577): what the shields become once it is struck, and what it throws back.

/** How far out each corner of a lump is, of its size. */
const PB_MB_CORNERS = [1, 0.9, 1.04, 0.88, 1, 0.94, 0.86];

/** A lump of steel `r` big at the origin, turned by `turn`; hot: from 0 to 1, white with light. */
function pbMbSteel(ctx, r, turn, hot = 0) {
  const shape = (x, y, big, [red, green, blue]) => {
    const lit = (part) => Math.round(part + (255 - part) * hot);
    ctx.fillStyle = `rgb(${lit(red)},${lit(green)},${lit(blue)})`;
    ctx.beginPath();
    PB_MB_CORNERS.forEach((far, i) => {
      const at = turn + (i / PB_MB_CORNERS.length) * Math.PI * 2;
      ctx.lineTo(x + Math.cos(at) * far * big, y + Math.sin(at) * far * big);
    });
    ctx.fill();
  };
  shape(0, 0, r + 1, [40, 58, 130]);
  shape(0, 0, r, [122, 134, 164]);
  shape(-r * 0.16, -r * 0.18, r * 0.74, [182, 194, 218]);
  shape(-r * 0.34, -r * 0.38, r * 0.3, [250, 252, 255]);
}

/** The ball it gathers ahead of itself, at (x, y), as it `charges` from 0 to 1: steel, then light. */
function pbMbBall(ctx, x, y, charge, t) {
  if (charge <= 0) return;
  const r = 2 + 6 * charge;
  B(ctx, x, y, r * 3, [90, 130, 255], 0.6 * charge);
  ctx.save();
  ctx.translate(x, y);
  pbMbSteel(ctx, r, t * 0.12, charge * charge);
  ctx.restore();
}

/** A lump thrown along `angle`, at the origin, `gone` px on its way: its trail is white, blue at the edge, and runs out to a point. */
function pbMbThrown(ctx, r, angle, gone, t) {
  ctx.rotate(angle);
  for (const [wide, long, color] of [[1.05, 7, 'rgba(70,104,255,0.55)'], [0.6, 5.5, 'rgba(240,246,255,0.95)']]) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, -r * wide);
    ctx.lineTo(-Math.min(gone, r * long), 0);
    ctx.lineTo(0, r * wide);
    ctx.fill();
  } // prettier-ignore
  B(ctx, 0, 0, r * 2.6, [80, 118, 255], 0.5);
  pbMbSteel(ctx, r, t * 0.2);
}
