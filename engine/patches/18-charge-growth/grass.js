// Grass moves' gathering orbs (patch 18-charge-growth, see edits.js): Solar Beam.
module.exports = [
  {
    // Solar Beam (Exeggutor, exeggutorD:Solar Beam): the sunlight balls at its three heads filled in the first 43% of the 70-tick
    // charge (24 in sun) and then stood still; they now gather through the whole charge, each glow from radius 1 to the same 20.
    find: 'o.k=Math.min(1,p/(f*.43)),e.face(',
    replace: 'o.k=(p+1)/f,e.face(',
  },
  {
    find: 'kt(p,_,I,10+10*o.k,[230,255,150],.45*o.k)',
    replace: 'kt(p,_,I,1+19*o.k,[230,255,150],.45*o.k)',
  },
];
