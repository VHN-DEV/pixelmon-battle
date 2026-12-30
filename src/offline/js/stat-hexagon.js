// The hexagon of a Pokémon's base stats, on the back of its card (main.js pokemonCard): a corner a stat, with its
// name and value, and a slice of the shape in the stat's own colour.
import { STATS } from '/offline/js/form-art.js';

// Clockwise from the top, as on the games' summary screens
const CORNERS = ['hp', 'atk', 'def', 'spe', 'spd', 'spa'];
// Picked so that neighbours, the last and the first too, can be told apart by the colour-blind as well: check anew before changing one
const COLOURS = { hp: '#00a98f', atk: '#eb5a50', def: '#338ced', spe: '#d28e05', spd: '#e24d8b', spa: '#9887ef' };
const CENTRE = { x: 110, y: 100 }, RADIUS = 74, LABEL_GAP = 13;
/** The stat at the hexagon's edge. The few above it (Blissey's HP, 255) stop there: to scale with them, most others would be a dot. */
const FULL = 150;
const RINGS = [50, 100, 150];

const cornerAt = (i, radius) => {
  const angle = (Math.PI / 3) * i - Math.PI / 2;
  return [CENTRE.x + radius * Math.cos(angle), CENTRE.y + radius * Math.sin(angle)].map(n => +n.toFixed(1));
};
const ring = radius => CORNERS.map((_, i) => cornerAt(i, radius).join()).join(' ');
const midway = (a, b) => a.map((n, axis) => (n + b[axis]) / 2);

/**
 * @param {Record<string, number>} stats  base stats: hp, atk, def, spa, spd, spe
 * @returns {string} an <svg>; main.css (.stathex) colours it
 */
export function statHexagon(stats) {
  const corners = CORNERS.map((stat, i) => cornerAt(i, RADIUS * Math.min(stats[stat], FULL) / FULL));
  // A stat in its colour: its slice (its corner and half of the edge to either side), its name and value
  const parts = CORNERS.map((stat, i) => {
    const [x, y] = cornerAt(i, RADIUS), [labelX, labelY] = cornerAt(i, RADIUS + LABEL_GAP);
    const edge = `${midway(corners.at(i - 1), corners[i])} ${corners[i]} ${midway(corners[i], corners[(i + 1) % 6])}`;
    // (at the sides the name is over the value; at the top and the bottom they are on a line, or the chart would be that much taller)
    const label = i % 3 === 0 ? `<text x="${labelX}" y="${labelY + 4}" text-anchor="middle">${STATS[stat]} <tspan class="value">${stats[stat]}</tspan></text>`
      : `<text x="${labelX}" y="${labelY - 3}" text-anchor="${i < 3 ? 'start' : 'end'}">${STATS[stat]}<tspan class="value" x="${labelX}" dy="14">${stats[stat]}</tspan></text>`;
    return `<g style="--stat:${COLOURS[stat]}"><line class="spoke" x1="${CENTRE.x}" y1="${CENTRE.y}" x2="${x}" y2="${y}"/><polygon class="slice" points="${CENTRE.x},${CENTRE.y} ${edge}"/>
      <polyline class="edge" points="${edge}"/><circle class="dot" cx="${corners[i][0]}" cy="${corners[i][1]}" r="4"/>${label}</g>`;
  });
  return `<svg class="stathex" viewBox="0 0 220 196" role="img" aria-label="Chỉ số gốc: ${CORNERS.map(stat => `${STATS[stat]} ${stats[stat]}`).join(', ')}">
    ${RINGS.map(stat => `<polygon class="ring" points="${ring(RADIUS * stat / FULL)}"/>`).join('')}${parts.join('')}</svg>`;
}
