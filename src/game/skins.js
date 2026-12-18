// Alternative looks a player can choose for some Pokémon: SKINS[species][skinId] gives the skin's names, its sprite (dex), whether
// it has its own portraits, and a list of move names (vents, read by nothing in this code).
const SKINS = {
    mewtwoG: {
      armor: {
        name: 'Armored Mewtwo',
        short: 'Armored',
        dex: '0150a',
        portraits: false,
        vents: ['Psystrike', 'Aura Sphere'],
      },
    },
  },
  // joins a species and its skin in a team entry: 'mewtwoG@armor'
  SKIN_MARK = '@',
  /** The skin of that species with that id, or null (no id, or no such skin). */
  skinOf = (species, skinId) => (skinId && SKINS[species]?.[skinId]) || null,
  /** The ids of a species' skins. */
  skinIds = (species) => Object.keys(SKINS[species] || {}),
  /** The sprite ids (dex) of every skin. */
  skinDexes = () => Object.values(SKINS).flatMap((skinsOfSpecies) => Object.values(skinsOfSpecies).map((skin) => skin.dex));
export { SKINS, SKIN_MARK, skinDexes, skinIds, skinOf };
