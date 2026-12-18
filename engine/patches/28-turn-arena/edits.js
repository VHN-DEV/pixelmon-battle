// Edits of engine patch 28-turn-arena (prelude.js): the part of the battle's making that builds the arena may run again.
// Each find must occur exactly once (engine/build.js).
module.exports = [
  {
    find: '$35(this.theme)&&(this.trainerArena=!0),this.bounds=this.trainerArena?',
    replace: '$35(this.theme)&&(this.trainerArena=!0),this.pbTurnArena=()=>pbTurnArena(this),(this.pbLayArena=()=>(this.bounds=this.trainerArena?',
  },
  {
    find: 'this.theme==="cerulean"&&(this.decals.fadeOut=.95),this.stands=',
    replace: 'this.theme==="cerulean"&&(this.decals.fadeOut=.95)))(),this.stands=',
  },
];
