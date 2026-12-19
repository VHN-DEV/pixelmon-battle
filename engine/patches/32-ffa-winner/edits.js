// Engine patch 32-ffa-winner: a Free-for-all is won by the last trainer with a Pokémon standing (when time runs out: the one whose team has
// the most HP left, the engine's `lastStanding`). The engine gave it to the most points, and named no one when that trainer was already
// out: the last one standing was told it had lost. Points still rank the others.
module.exports = [
  // The places: the winner first, then by points
  {
    find: 'e.places=s.map(f=>f.royale).sort((f,u)=>e.pts[u]-e.pts[f]||',
    replace: 'e.places=s.map(f=>f.royale).sort((f,u)=>(u===l)-(f===l)||e.pts[u]-e.pts[f]||',
  },
  // The battle's winner is a Pokémon: the winner's one out, else the next of its team (it was about to come out), as the engine does when
  // time runs out in its other battles; else, the last ones having gone down together, the one that fell last
  {
    find: 'a.winner=h&&!h.fainted&&!h.hidden?h:null}',
    replace: 'a.winner=h&&!h.fainted&&!h.hidden?h:i?.mons.find(f=>!f.fainted)??h??null}',
  },
  // The board of points at the foot of the screen shows the places once the battle is over
  {
    find: 'l=s.map(u=>u.royale).sort((u,c)=>e.pts[c]-e.pts[u]||u-c)',
    replace: 'l=e.places??s.map(u=>u.royale).sort((u,c)=>e.pts[c]-e.pts[u]||u-c)',
  },
];
