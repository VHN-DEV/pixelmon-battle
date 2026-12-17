// The Asterra Maker layer (tools/maker): Sondre's edits from web/adventure/edits.js laid over the built-in maps and data.
//   maps[id]: { objects: [...] (the map's whole object list, in its final tiles), tiles: { 'x,y': ch }, warps: [...] (a moved door's), npcs: { id: { x, y, face,
//     walk, sprite, name, lines, gone } }, add: [npc, ...] (new people, as maps.js npcs),
//     signs: { 'x,y' (where it stood): { x, y, text, gone } }, items: { id: { x, y, item, gone } } }
//   areas[id]: fields over world.js AREAS (rate, arena, grass, surf, ...); trainers[id] / npcs[id]: fields over TRAINERS / NPCS
//   (a new id is a new entry). Nothing here when nothing was edited: the game runs exactly as before.
import EDITS from './edits.js';
export { EDITS };
// in build(), after the spacing scale: the object list and the tiles painted by hand
export function mapDef(def) {
  const E = EDITS.maps?.[def.id];
  if (!E || def.edited) return def;
  return {
    ...def,
    edited: true,
    ...(E.objects ? { objects: E.objects.map((o) => ({ ...o })) } : {}),
    ...(E.tiles ? { tiles: E.tiles } : {}),
    ...(E.warps ? { warps: E.warps.map((w) => ({ ...w })) } : {}),
  };
}
export function paintTiles(def, g) {
  for (const [k, ch] of Object.entries(def.tiles || {})) {
    const [x, y] = k.split(',').map(Number);
    if (g[y]?.[x] !== undefined) g[y][x] = ch;
  }
}
// after MAPS is complete (side people included): the people moved, changed, removed or added
export function mapPeople(MAPS) {
  for (const [id, E] of Object.entries(EDITS.maps || {})) {
    const m = MAPS[id];
    if (!m) continue;
    if (E.npcs)
      m.npcs = (m.npcs || []).flatMap((n) => {
        const o = E.npcs[n.id];
        if (!o) return [n];
        if (o.gone) return [];
        const { gone, ...rest } = o;
        return [Object.assign(n, rest)];
      });
    for (const n of E.add || []) if (!(m.npcs ||= []).some((o) => o.id === n.id)) m.npcs.push({ ...n });
    // signs (by where they stood, 'x,y': a signpost, a mailbox, a locked door's note, a berry tree) and items (by id): moved or reworded.
    // (the signpost's own tile moves through E.tiles; _orig keeps where it stood, for the editor)
    for (const [k, o] of Object.entries(E.signs || {})) {
      const sg = (m.signs || []).find((q) => (q._orig || `${q.x},${q.y}`) === k);
      if (!sg) continue;
      if (o.gone) {
        m.signs = m.signs.filter((q) => q !== sg);
        continue;
      }
      sg._orig = k;
      Object.assign(sg, o);
    }
    for (const [k, o] of Object.entries(E.items || {})) {
      const it = (m.items || []).find((q) => q.id === k);
      if (!it) continue;
      if (o.gone) {
        m.items = m.items.filter((q) => q !== it);
        continue;
      }
      Object.assign(it, o);
    }
  }
}
export function worldData({ AREAS, TRAINERS, NPCS }) {
  for (const [id, a] of Object.entries(EDITS.areas || {})) AREAS[id] = { ...(AREAS[id] || {}), ...a };
  for (const [id, t] of Object.entries(EDITS.trainers || {})) TRAINERS[id] = { ...(TRAINERS[id] || {}), ...t };
  for (const [id, n] of Object.entries(EDITS.npcs || {})) NPCS[id] = { ...(NPCS[id] || {}), ...n };
}
