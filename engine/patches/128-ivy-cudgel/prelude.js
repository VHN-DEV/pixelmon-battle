// Engine patch 128-ivy-cudgel: Ogerpon's Ivy Cudgel in the colours of its mask. The move is of the mask's type (src/offline/js/form-moves.js),
// but the engine drew it in the Teal Mask's green with every mask. In the games' pictures the cudgel is blue with the Wellspring Mask, red
// and gold with the Hearthflame Mask, grey with the Cornerstone Mask. It plays, and strikes, as before.

/** The mask's colours by the type it gives the move, from dark to light: [how light, [r, g, b]]. */
const PB_IC_COLOURS = {
  water: [[0, [4, 18, 46]], [0.22, [10, 58, 134]], [0.4, [6, 118, 224]], [0.6, [60, 200, 250]], [0.85, [196, 236, 255]], [1, [255, 255, 255]]],
  fire: [[0, [30, 4, 4]], [0.22, [122, 18, 18]], [0.4, [212, 42, 30]], [0.6, [255, 138, 42]], [0.8, [255, 216, 70]], [1, [255, 251, 232]]],
  rock: [[0, [16, 17, 20]], [0.22, [51, 53, 60]], [0.4, [94, 98, 108]], [0.6, [150, 156, 162]], [0.85, [212, 218, 221]], [1, [255, 255, 255]]],
}; // prettier-ignore

/** Green and teal as the colour of `colours` that is as light; any other colour, brown earth too, as it is. */
const pbIcRecolour = (colours) => (rgb) => {
  const [r, g, b] = rgb;
  if (g <= r || g < b) return rgb;
  const light = (0.3 * r + 0.59 * g + 0.11 * b) / 255,
    above = colours.findIndex(([at]) => at >= light) || 1,
    [[from, low], [to, high]] = [colours[above - 1], colours[above]];
  return low.map((part, i) => Math.round(pbLmLerp(part, high[i], (light - from) / (to - from))));
};
const PB_IC_RECOLOURS = Object.fromEntries(Object.entries(PB_IC_COLOURS).map(([type, colours]) => [type, pbIcRecolour(colours)]));
const PB_IC_INKS = Object.fromEntries(Object.entries(PB_IC_RECOLOURS).map(([type, recolour]) => [type, pbRecolouring(recolour)])); // (patch 95)

/** The engine's swing of the cudgel, in the colours of the type `move` has. */
const pbIcInMaskColours = (swing, move) => PB_IC_INKS[move.type]?.inInk(swing) ?? swing;
/** The colour of what it leaves behind it in the air. */
const pbIcTrail = (move, rgb) => PB_IC_RECOLOURS[move.type]?.(rgb) ?? rgb;
