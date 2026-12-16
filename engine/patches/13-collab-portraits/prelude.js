// Engine patch 13-collab-portraits: the faces (portrait expressions) ranked species gained when SpriteCollab's portraits were
// fetched into public/assets/portraits (2026-12-16). The engine loads only the faces its roster lists for a dex (its table IE0,
// built from the roster), so pbAddCollabFaces adds these to that table right after the engine builds it (edits.js).
// dex code -> faces to add (their files, <dex>_<Face>.png, are in public/assets/portraits)
var PB_COLLAB_FACES = {
  '0038': ['Determined', 'Pain'], // Ninetales
  '0062': ['Determined', 'Pain'], // Poliwrath
  '0080': ['Determined'], // Slowbro
  '0082': ['Pain'], // Magneton
  '0095': ['Pain'], // Onix
  '0097': ['Determined', 'Pain'], // Hypno
  '0171': ['Determined', 'Pain'], // Lanturn
  '0202': ['Determined', 'Pain'], // Wobbuffet
  '0233': ['Determined', 'Pain'], // Porygon2
  '0275': ['Determined', 'Pain'], // Shiftry
  '0286': ['Determined', 'Pain'], // Breloom
  '0292': ['Determined', 'Pain'], // Shedinja
  '0303': ['Determined', 'Pain'], // Mawile
  '0330': ['Determined', 'Pain'], // Flygon
  '0340': ['Determined', 'Pain'], // Whiscash
  '0356': ['Determined', 'Pain'], // Dusclops
  '0359': ['Determined', 'Pain'], // Absol
  '0362': ['Determined', 'Pain'], // Glalie
  '0413': ['Determined', 'Pain'], // Wormadam
  '0455': ['Determined', 'Pain'], // Carnivine
  '0497': ['Determined', 'Pain'], // Serperior
  '0503': ['Determined', 'Pain'], // Samurott
  '0531': ['Determined', 'Pain'], // Audino
  '0609': ['Determined', 'Pain'], // Chandelure
  '0617': ['Determined', 'Pain'], // Accelgor
  '0637': ['Determined', 'Pain'], // Volcarona
  '0655': ['Determined', 'Pain'], // Delphox
  '0721': ['Determined', 'Pain'], // Volcanion
  '0768': ['Determined', 'Pain'], // Golisopod
  '0794': ['Pain'], // Buzzwole
  '0795': ['Determined', 'Pain'], // Pheromosa
  '0900': ['Determined', 'Pain'], // Kleavor
  '0937': ['Determined', 'Pain'], // Ceruledge
  '0959': ['Determined', 'Pain'], // Tinkaton
  '0983': ['Determined', 'Pain'], // Kingambit
};

/**
 * Adds PB_COLLAB_FACES to the engine's faces table, keeping the faces already listed there.
 * @param {Record<string, string[]>} facesByDex the engine's table (IE0): dex code -> the faces whose portraits it loads
 */
function pbAddCollabFaces(facesByDex) {
  for (const [dex, faces] of Object.entries(PB_COLLAB_FACES))
    if (facesByDex[dex]) facesByDex[dex] = [...new Set([...facesByDex[dex], ...faces])];
}
