// Meowstic's ears (patch 19-orb-at-mouth, see edits.js). Meowstic's four moves (Psychic, Shadow Ball, Dazzling Gleam,
// Charge Beam) glow, spark and stream from the eye markings on its ears (tE: the meowSpot markers of its sprite). A
// borrower has no such ears, so tE fell back to two points above its head, and every glow, spark and stream of those
// moves rose from over the borrower's head. On a borrower they rise from in front of its mouth, where patch 19 gathers
// its orbs; Psychic's gaze comes from its eyes, and the eye shapes Meowstic's markings open into show on Meowstic only.
module.exports = [
  {
    // The ear points of a borrower: in front of its mouth.
    find: 'function tE(a){let e=Y3a(a,"meowSpot");',
    replace: 'function tE(a){if(!pbIsSpecies(a,678)){let m=pbLmOrbAtMouth(a,a.ang,2,!1);return[m,{x:m.x,y:m.y}]}let e=Y3a(a,"meowSpot");',
  },
  {
    // The eye shapes the markings open into, when the ears spring up (ng1, drawn by all four moves).
    find: 'if(s.ring>.03){let[i,h]=tE(e),f=s.ring;',
    replace: 'if(s.ring>.03&&pbIsSpecies(e,678)){let[i,h]=tE(e),f=s.ring;',
  },
  {
    // Psychic's gaze, streaming to the target: from a borrower's eyes (eat: its head point).
    find: 'let g=tE(e),x=O(s);for(let m=0;m<2;m++){let M=g[m],k=m?1:-1,',
    replace: 'let g=pbIsSpecies(e,678)?tE(e):[eat(e),eat(e)],x=O(s);for(let m=0;m<2;m++){let M=g[m],k=m?1:-1,',
  },
];
