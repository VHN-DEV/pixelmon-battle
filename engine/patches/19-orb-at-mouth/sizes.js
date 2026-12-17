// Ball sizes (patch 19-orb-at-mouth, see edits.js). A few moves scale all they draw by the user's height (bodyH / 5, at
// least the size they have on their own small species), so on a big species the ball grew two to four times as large
// (on Machamp it covered the user; on Naganadel the screen). The size is capped at the one the move has on its own species:
// a big Pokémon gathers a ball as large as the move's owner does, as in the anime, and its arcs and sparks keep to it.
module.exports = [
  {
    // Charge Beam (meowstic:Charge Beam, borrowed by some 300): Meowstic's own size is 2.2.
    find: 'n=sg1(e),l=this,o=tg1();o.spotRgb=[255,235',
    replace: 'n=Math.min(sg1(e),2.2),l=this,o=tg1();o.spotRgb=[255,235',
  },
  {
    // Shadow Ball (meowstic:Shadow Ball): the same.
    find: 'n=sg1(e),l=this,o=tg1();o.spotRgb=[170,120',
    replace: 'n=Math.min(sg1(e),2.2),l=this,o=tg1();o.spotRgb=[170,120',
  },
  {
    // Psychic (meowstic:Psychic): the same; its gaze, arching from the eyes to the target (ears.js), looped over a big
    // user's head.
    find: 'let t=sg1(e),n=this,l=tg1();l.spotRgb=[120,230,255]',
    replace: 'let t=Math.min(sg1(e),2.2),n=this,l=tg1();l.spotRgb=[120,230,255]',
  },
  {
    // Dazzling Gleam (meowstic:Dazzling Gleam): the same; its star of light covered a big user.
    find: 'n=sg1(e),l=this,o=tg1();o.spotRgb=[255,190',
    replace: 'n=Math.min(sg1(e),2.2),l=this,o=tg1();o.spotRgb=[255,190',
  },
  {
    // Electro Ball (plusle:Electro Ball): Plusle's own size is 2.
    find: 'n=qZ1(e),l=this,o={k:0,ball:null,trail:[],',
    replace: 'n=Math.min(qZ1(e),2),l=this,o={k:0,ball:null,trail:[],',
  },
  {
    // Weather Ball (castform:Weather Ball, borrowed by some 230): Castform's own size is 2.
    find: 'n=DZ1(e),l=this,o=$1t(a,e)',
    replace: 'n=Math.min(DZ1(e),2),l=this,o=$1t(a,e)',
  },
];
