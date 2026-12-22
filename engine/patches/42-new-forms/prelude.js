// Engine patch 42-new-forms: what the forms added on 2026-12-22 need of the engine, above all Alola's Totem Pokémon, each its species as Alola's trials show it: the same Pokémon, larger. They are
// skins of public/adventure/species.json with a sprite id of their own (their species' with -t), for their height in 02-mon-size;
// their sheets, plain and shiny, are their species'. tools/species/new-species.js adds them (its TOTEMS): one more there needs its line here.

/** A Totem Pokémon's sprite id -> its species'. */
var PB_TOTEMS = {
  '0020-0001-t': '0020-0001', // Raticate (Alola)
  '0105-0001-t': '0105-0001', // Marowak (Alola)
  '0735-t': '0735', // Gumshoos
  '0738-t': '0738', // Vikavolt
  '0743-t': '0743', // Ribombee
  '0752-t': '0752', // Araquanid
  '0754-t': '0754', // Lurantis
  '0777-t': '0777', // Togedemaru
  '0778-t': '0778', // Mimikyu
  '0784-t': '0784', // Kommo-o
};
Object.assign(PB_DEX_DIR, PB_TOTEMS); // (patch 03: the folder a sprite id's plain sheets and portraits are in)

/** @returns {string} the sprite id whose sheets a sprite id is drawn with */
const pbSheetsOf = (dex) => PB_TOTEMS[dex] || dex;
