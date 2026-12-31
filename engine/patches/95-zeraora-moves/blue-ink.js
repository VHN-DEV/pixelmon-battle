// Engine patch 95-zeraora-moves: what the engine draws yellow of Zeraora's lightning is drawn in its own blue: Shock Wave, Rising Voltage,
// Electric Terrain and the ground that is electric after it (edits.js). They play as the engine has them; only the colours are others.
// The 2.5D and 3D views have effects of their own of most electric moves: they ask the move for its colours too (`pbTint`, patch 54).

/** Yellow, from orange to yellow green, as the blue that is as light and as strong; any other colour, brown dust too, as it is. [r, g, b] */
function pbZeBlue(rgb) {
  const [low, mid, high] = rgb.slice(0, 3).sort((a, b) => a - b),
    isYellow = rgb[2] === low && mid >= 0.55 * high && (mid - low > 0.35 * high || high > 240);
  return isYellow ? [low, mid, high] : rgb;
}

const { ink: pbZeBlueInk, inInk: pbZeInBlue } = pbRecolouring(pbZeBlue); // (recolour.js)
for (const name of ['Shock Wave', 'Rising Voltage', 'Electric Terrain']) PB_ZE_LOOKS[name] = pbZeInBlue(PB_ZE_LOOKS[name]);

/** Its lightning in the 2.5D and 3D views, whose effects of these moves are yellow. */
for (const name of [
  ...['Thunder Punch', 'Spark', 'Wild Charge', 'Volt Switch', 'Discharge', 'Thunder', 'Thunderbolt', 'Electro Ball', 'Thunder Wave'],
  ...['Shock Wave', 'Rising Voltage', 'Electric Terrain'],
])
  PB_ZE_LOOKS[name].pbTint = pbZeBlue;

/** Whether the electric ground `zone` is Zeraora's. */
const pbZeIsZone = (zone) => zone.kind === 'electric' && zone.owner?.spec?.dex?.startsWith('0807');
const PB_ZE_ZONE = { rgb: [52, 180, 250], line: [170, 236, 255] };
