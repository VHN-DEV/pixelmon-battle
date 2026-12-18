// Gigantamax: the Pokémon that can Gigantamax, by species, with their G-Max form's roster id (GMAX), sprite id (GMAX_DEX) and
// G-Max move (GMAX_MOVE_NAME).
const GMAX = {
    venusaur: 'venusaurGMX',
    charizard: 'charizardGMX',
    blastoise: 'blastoiseGMX',
    butterfree: 'butterfreeGMX',
    machamp: 'machampGMX',
    gengar: 'gengarGMX',
    lapras: 'laprasGMX',
    snorlax: 'snorlaxGMX',
    toxtricity: 'toxtricityGMX',
  },
  GMAX_DEX = {
    venusaur: '0003g',
    charizard: '0006g',
    blastoise: '0009g',
    butterfree: '0012g',
    machamp: '0068g',
    gengar: '0094g',
    lapras: '0131g',
    snorlax: '0143g',
    toxtricity: '0849g',
  },
  GMAX_MOVE_NAME = {
    venusaur: 'G-Max Vine Lash',
    charizard: 'G-Max Wildfire',
    blastoise: 'G-Max Cannonade',
    butterfree: 'G-Max Befuddle',
    machamp: 'G-Max Chi Strike',
    gengar: 'G-Max Terror',
    lapras: 'G-Max Resonance',
    snorlax: 'G-Max Replenish',
    toxtricity: 'G-Max Stun Shock',
  };
((GMAX.centiskorch = 'centiskorchGMX'), (GMAX_DEX.centiskorch = '0851g'), (GMAX_MOVE_NAME.centiskorch = 'G-Max Centiferno'));
// a Gigantamaxed Pokémon shrinks back after this many attacks
const GMAX_ATTACKS = 3,
  /** Whether the species can Gigantamax. */
  hasGmax = (species) => !!GMAX[species],
  /**
   * Which special form a Pokémon takes for the gimmick chosen for it: 'gmax' when it can Gigantamax and either Gigantamax was
   * chosen or it has no Mega Evolution, 'alt' for its alternative Mega Evolution when that was chosen, otherwise null.
   */
  gimmickForm = (species, chosen, megaForms) =>
    hasGmax(species) && (chosen === 'gmax' || !megaForms?.[species]?.mega)
      ? 'gmax'
      : chosen === 'alt' && megaForms?.[species]?.altMega
        ? 'alt'
        : null;
export { GMAX, GMAX_ATTACKS, GMAX_DEX, GMAX_MOVE_NAME, gimmickForm, hasGmax };
