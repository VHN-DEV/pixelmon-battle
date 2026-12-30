// Engine patch 105-told-stats: a Pokémon fights with the base stats and the weight the game tells of it, those on its card (the user's
// word, 2026-12-30). The engine read them from a table of its own, which said otherwise for a few:
// - Lucario had 84 Attack and 88 Sp. Atk, not 110 and 115, its Mega form 112 and 108, not 145 and 140; Gourgeist the stats of its
//   largest size, not of the one it is; Mega Gyarados 60 Sp. Atk, not 70.
// - Kyogre, Groudon and Rayquaza had no weight at all, nor the two Primal forms: Heavy Slam and the like took them for 100 kg, a blow
//   pushed them about as if they were light, and Low Kick went by a list of its own.
// `yi` has the ranked species (roster.json; Kyogre and Groudon with no more than their Primal form, patch 03), `P0e` those of
// public/adventure/species.json, where a skin goes by its Pokémon. The +35 % HP of every Pokémon comes after this.
module.exports = [
  {
    find: 'tee=(a,e)=>{let s=Nja[a]',
    replace:
      'pbTold=(a,what)=>[yi[a],P0e?.[a],P0e?.[P0e[a]?.skinOf]].find(m=>m?.[what])?.[what],' +
      'tee=(a,e,told)=>{if(told)return{...e,base:{...e.base,...told}};let s=Nja[a]',
  },
  { find: 'see(tee(a,Mi5(ca[a])),', replace: 'see(tee(a,Mi5(ca[a]),pbTold(a,"stats")),' },
  { find: 'see(tee(y,Mi5(ca[y])),', replace: 'see(tee(y,Mi5(ca[y]),pbTold(a,"megaStats")),' },
  { find: 'see(tee(p,Mi5(ca[p])),', replace: 'see(tee(p,Mi5(ca[p]),pbTold(a,"altMegaStats")),' },
  { find: 'yi[a]?.weight&&(d.weight=yi[a].weight*', replace: 'pbTold(a,"weight")&&(d.weight=pbTold(a,"weight")*' },
  { find: '...yi[a].megaWeight?{weight:yi[a].megaWeight}:{}', replace: '...pbTold(a,"megaWeight")?{weight:pbTold(a,"megaWeight")}:{}' },
];
