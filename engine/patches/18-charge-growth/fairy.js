// Fairy moves' gathering orbs (patch 18-charge-growth, see edits.js): Moonblast.
module.exports = [
  {
    // Moonblast (Sylveon, sylveon:Moonblast): the moon orb grew from radius 1 to 10 eased out after the first 12% of the 54-tick
    // charge; it now grows evenly over the same span.
    find: 'o.r=T(1,10,r1(Y((P-.12)/.88,0,1)))',
    replace: 'o.r=T(1,10,Y((P-.12)/.88,0,1))',
  },
];
