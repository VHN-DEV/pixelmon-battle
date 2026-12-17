// Grass moves' gathering orbs (patch 18-charge-growth, see edits.js): Solar Beam and Energy Ball.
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
  {
    // Energy Ball (Grotle and Torterra, grotleAP and torterraAP:Energy Ball): the ball eased out and was full at 91% of the
    // charge; it now grows evenly through all of it.
    find: 'i.r=a.ball*U(C*1.1)',
    replace: 'i.r=a.ball*C',
  },
  {
    // Energy Ball (Chandelure, chandelure:Energy Ball): eased out from 15% of the charge; now evenly.
    find: 'o.r=7*n*U(Math.max(0,(y-.15)/.85))',
    replace: 'o.r=7*n*Math.max(0,(y-.15)/.85)',
  },
  {
    // Energy Ball (Butterfree, butterfree:Energy Ball): eased out from 12% of the 32-tick charge; now evenly.
    find: 'o.r=9*n*U(Math.max(0,(g-.12)/.88))',
    replace: 'o.r=9*n*Math.max(0,(g-.12)/.88)',
  },
];
