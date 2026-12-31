// Engine patch 42-new-forms: what the forms added since 2026-12-22 need of the engine, above all those that are their species in another
// size: Alola's Totem Pokémon, each its species as Alola's trials show it, larger, and Gourgeist, which comes in four sizes. They are
// entries of public/adventure/species.json with a sprite id of their own (a Totem's: its species' with -t), for their height in 02-mon-size;
// their sheets, plain and shiny, are their species'. tools/species/new-species.js adds them (its TOTEMS, and the dex of its LOOKALIKES): one
// more there needs its line here.

/** The sprite id of a Pokémon in another size -> its species'. */
var PB_RESIZED = {
  '0711-0001': '0711s', // Gourgeist (Small)
  '0711-0002': '0711s', // Gourgeist (Large)
  '0711-0003': '0711s', // Gourgeist (Super)
  '0020-0001-t': '0020-0001', // Raticate (Alola)
  '0105-0001-t': '0105-0001', // Marowak (Alola)
  '0735-t': '0735', // Gumshoos
  '0738-t': '0738', // Vikavolt
  '0743-t': '0743', // Ribombee
  '0752-t': '0752', // Araquanid
  '0754-t': '0754', // Lurantis
  '0758-t': '0758', // Salazzle
  '0777-t': '0777', // Togedemaru
  '0778-t': '0778', // Mimikyu
  '0784-t': '0784', // Kommo-o
};
Object.assign(PB_DEX_DIR, PB_RESIZED); // (patch 03: the folder a sprite id's plain sheets and portraits are in)

/** @returns {string} the sprite id whose sheets a sprite id is drawn with */
const pbSheetsOf = (dex) => PB_RESIZED[dex] || dex;

// Garchomp and Lucario have one Mega in the engine; the other is an entry of public/adventure/species.json (altMegaOf: whose it is). It
// becomes their second stone, form 'alt', as Mega Absol Z is Absol's. src/offline/js/main.js does the same with the page's own roster.

/** By the first letters of a Pokémon's key, its skins' too: the entry of its second Mega. */
const PB_SECOND_MEGAS = { garchomp: 'garchompmega', lucario: 'lucariomegaz' };
const PB_ALT_MEGA_FIELDS = ['dex', 'types', 'stats', 'ability', 'abilityDesc', 'weight', 'faces', 'idleH', 'idleVis'];

/** The Pokémon a battle loads, and the second Megas of those that have one (shiny, marked with a *, if they are). */
function pbWithSecondMegas(keys) {
  const megas = keys.flatMap((key) => {
    const owner = Object.keys(PB_SECOND_MEGAS).find((name) => key.startsWith(name));
    return owner ? [PB_SECOND_MEGAS[owner] + (key.endsWith('*') ? '*' : '')] : [];
  });
  return [...keys, ...megas];
}

/** Tells `ranked`, the engine's roster, of the second Megas, as species.json comes in. @returns {Record<string, object>} species */
function pbGiveSecondMegas(species, ranked) {
  for (const mega of Object.values(species).filter(({ altMegaOf }) => ranked[altMegaOf])) {
    const told = PB_ALT_MEGA_FIELDS.map((field) => [`altMega${field[0].toUpperCase()}${field.slice(1)}`, mega[field]]);
    Object.assign(ranked[mega.altMegaOf], { altMega: mega.key, ...Object.fromEntries(told) });
  }
  return species;
}
