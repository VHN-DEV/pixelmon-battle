// Engine patch 135-regi-looks: fifteen moves of the six Regi in the looks the site drew for them.
//
// The engine has these Pokémon as its own legendaries (regirockRG, regidragoRG, ...), with looks of their own of many moves; the ones of
// public/adventure/species.json used the same moves as others have them: Regirock's Ancient Power came with Aurorus's aurora and fossils,
// Regice's Thunderbolt was Magneton's. Each of the 26 pairs was laid side by side (2027-01-01) and the user chose: these are the ones where
// their own is the better. Kept as they were: Hyper Beam, Shock Wave, Zap Cannon, Flash Cannon, Iron Head, Drain Punch, Regigigas's
// Protect, Regice's Ice Beam and Ancient Power.
//
// Only the picture, and what goes with it (how long it takes, when it strikes), is theirs: power, cooldown and range stay the pool's, as with
// every look of its own (patch 54). Four did not hit as hard as everybody else's (edits.js): Regidrago's Draco Meteor struck with two thirds
// of its power, for the small meteors come down round the target, and the large one has what they left of it now; the three Earthquakes hit up
// to twice as hard from afar.

/** Whose looks they are, by the number of its sprites (its shiny ones and skins too) → the engine's moves, by their pool ids. */
const PB_REGI_LOOKS = {
  '0377': [
    'regirockRG:Stone Edge',
    'regirockRG:Earthquake',
    'regirockRG:Ancient Power',
    'regirockRG:Hammer Arm',
    'regirockPB43:Focus Punch',
  ],
  '0378': ['regiceRG:Thunderbolt', 'regicePB43:Focus Punch'],
  '0379': ['registeelRG:Earthquake'],
  '0486': ['regigigasRG:Heavy Slam', 'regigigasPB43:Earthquake'],
  '0894': ['regielekiRG:Thunderbolt', 'regielekiRG:Agility'],
  '0895': ['regidragoRG:Draco Meteor', 'regidragoRG:Dragon Claw', 'regidragoRG:Dragon Dance'],
};

/**
 * A species' moves, those of PB_REGI_LOOKS as the engine's own version plays them.
 * @param {string} dex  the species' sprite id
 * @param {object[]} moves
 * @param {(id: string) => object} moveOf  the engine's own: a move by its pool id
 */
function pbWithRegiLooks(dex, moves, moveOf) {
  const ids = PB_REGI_LOOKS[(dex || '').split('-')[0]];
  if (!ids) return moves;
  return moves.map((move) => {
    const id = ids.find((one) => one.endsWith(`:${move.name}`));
    if (!id) return move;
    const { power, cooldown, range, pbFixedReach } = move; // (pbFixedReach: patch 38)
    return { ...moveOf(id), power, cooldown, range, pbFixedReach, drawnFlat: true, pbCommon: move }; // (drawnFlat, pbCommon: patch 54)
  });
}
