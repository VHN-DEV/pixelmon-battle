// The Asterra Maker layer (tools/maker): Sondre's edits from web/adventure/edits.js laid over the built-in maps and data.
//   maps[id]: { objects: [...] (the map's whole object list, in its final tiles), tiles: { 'x,y': ch }, warps: [...] (a moved door's), npcs: { id: { x, y, face,
//     walk, sprite, name, lines, gone } }, add: [npc, ...] (new people, as maps.js npcs),
//     signs: { 'x,y' (where it stood): { x, y, text, gone } }, items: { id: { x, y, item, gone } } }
//   areas[id]: fields over world.js AREAS (rate, arena, grass, surf, ...); trainers[id] / npcs[id]: fields over TRAINERS / NPCS
//   (a new id is a new entry). Nothing here when nothing was edited: the game runs exactly as before.
import EDITS from './edits.js';
export { EDITS };
// in build(), after the spacing scale: the object list and the tiles painted by hand
// E (here and in mapPeople) is one map's edits: EDITS.maps[id].
export function mapDef(def) {
  const E = EDITS.maps?.[def.id];
  if (!E || def.edited) return def;
  return {
    ...def,
    edited: true,
    ...(E.objects ? { objects: E.objects.map((object) => ({ ...object })) } : {}),
    ...(E.tiles ? { tiles: E.tiles } : {}),
    ...(E.warps ? { warps: E.warps.map((warp) => ({ ...warp })) } : {}),
  };
}
/**
 * Paints the tiles drawn by hand in the Maker into a map's grid, after build() has painted its own.
 * @param {object} def the map definition, after mapDef(): def.tiles is { 'x,y': tile letter } (none when not edited)
 * @param {string[][]} grid the map's rows of tile letters, changed in place; a cell outside the grid is skipped
 */
export function paintTiles(def, grid) {
  for (const [cell, ch] of Object.entries(def.tiles || {})) {
    const [x, y] = cell.split(',').map(Number);
    if (grid[y]?.[x] !== undefined) grid[y][x] = ch;
  }
}
// after MAPS is complete (side people included): the people moved, changed, removed or added
export function mapPeople(MAPS) {
  for (const [id, E] of Object.entries(EDITS.maps || {})) {
    const map = MAPS[id];
    if (!map) continue;
    if (E.npcs)
      map.npcs = (map.npcs || []).flatMap((npc) => {
        const npcEdit = E.npcs[npc.id];
        if (!npcEdit) return [npc];
        if (npcEdit.gone) return [];
        const { gone, ...changes } = npcEdit;
        return [Object.assign(npc, changes)];
      });
    for (const newNpc of E.add || []) if (!(map.npcs ||= []).some((npc) => npc.id === newNpc.id)) map.npcs.push({ ...newNpc });
    // signs (by where they stood, 'x,y': a signpost, a mailbox, a locked door's note, a berry tree) and items (by id): moved or reworded.
    // (the signpost's own tile moves through E.tiles; _orig keeps where it stood, for the editor)
    for (const [origin, signEdit] of Object.entries(E.signs || {})) {
      const sign = (map.signs || []).find((candidate) => (candidate._orig || `${candidate.x},${candidate.y}`) === origin);
      if (!sign) continue;
      if (signEdit.gone) {
        map.signs = map.signs.filter((other) => other !== sign);
        continue;
      }
      sign._orig = origin;
      Object.assign(sign, signEdit);
    }
    for (const [itemId, itemEdit] of Object.entries(E.items || {})) {
      const item = (map.items || []).find((candidate) => candidate.id === itemId);
      if (!item) continue;
      if (itemEdit.gone) {
        map.items = map.items.filter((other) => other !== item);
        continue;
      }
      Object.assign(item, itemEdit);
    }
  }
}
/**
 * Lays the Maker's area, trainer and NPC edits over world.js's tables, in place. Each edited entry becomes a copy with the
 * edited fields on top; an id the table does not have yet is added.
 * @param {{ AREAS: object, TRAINERS: object, NPCS: object }} tables world.js's tables, by id
 */
export function worldData({ AREAS, TRAINERS, NPCS }) {
  for (const [id, areaEdit] of Object.entries(EDITS.areas || {})) AREAS[id] = { ...(AREAS[id] || {}), ...areaEdit };
  for (const [id, trainerEdit] of Object.entries(EDITS.trainers || {})) TRAINERS[id] = { ...(TRAINERS[id] || {}), ...trainerEdit };
  for (const [id, npcEdit] of Object.entries(EDITS.npcs || {})) NPCS[id] = { ...(NPCS[id] || {}), ...npcEdit };
}
