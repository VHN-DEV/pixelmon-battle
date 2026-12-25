// Gigantamax for eleven more Pokémon than the site has it for (shared/gmax.js): what the page has to know of them, their giant form's
// sprite and its G-Max Move. The engine's side of them, which fights with them, is engine patch 79-more-gmax.
// Used by main.js, once the species of adventure/species.json are in INFO: from then on INFO[key].gmax holds for these too.

/** Species → [the giant form's dex code, its G-Max Move]. */
export const MORE_GMAX = {
  meowth: ['0052-0003', 'G-Max Gold Rush'],
  eevee: ['0133-0001', 'G-Max Cuddle'],
  garbodor: ['0569-0001', 'G-Max Malodor'],
  cinderace: ['0815-0001', 'G-Max Fireball'],
  orbeetle: ['0826-0001', 'G-Max Gravitas'],
  drednaw: ['0834-0001', 'G-Max Stonesurge'],
  coalossal: ['0839-0001', 'G-Max Volcalith'],
  flapple: ['0841-0001', 'G-Max Tartness'],
  appletun: ['0842-0001', 'G-Max Sweetness'],
  hatterene: ['0858-0001', 'G-Max Smite'],
  alcremie: ['0869-0063', 'G-Max Finale'],
};

/**
 * Tells the roster of them, as roster.js does for the site's own ten.
 * @param {Record<string, object>} info  INFO: every Pokémon by key
 */
export function addGmaxForms(info) {
  for (const [key, [dex, move]] of Object.entries(MORE_GMAX)) if (info[key]) Object.assign(info[key], { gmax: `${key}GMX`, gmaxDex: dex, gmaxMove: move });
}
