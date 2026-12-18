// Edits of engine patch 25-sheet-art (what and why: prelude.js). Each find must occur exactly once (engine/build.js).
module.exports = [
  {
    // Li5, a battle loading a dex's normal sheets
    find: 'Promise.all([Bee(a,e).then(s=>{Yr.species[a]=s,',
    replace: 'Promise.all([pbWithExtraPoses(Bee,a,e).then(s=>{Yr.species[a]=s,',
  },
  {
    // UTt, ... its shiny ones
    find: 'Promise.all([Bee(t,e,"/baked2/shiny").then(n=>{',
    replace: 'Promise.all([pbWithExtraPoses(Bee,t,e,"/baked2/shiny").then(n=>{',
  },
  {
    // updateKO, the winner's two happy hops as a battle ends: once in its own Win pose instead, if it has one
    find: 'e===30&&!n&&!this.noHop12&&(t.face(Math.PI/2),t.play("Hop")),e===60&&!n?.down&&!this.noHop12&&t.play("Hop"),(e===52||e===82)&&!n?.down&&',
    replace:
      'e===30&&!n&&!this.noHop12&&(t.face(Math.PI/2),t.play(t.sp.anims.Win?"Win":"Hop")),e===60&&!n?.down&&!this.noHop12&&!t.sp.anims.Win&&t.play("Hop"),(e===52||e===82)&&!n?.down&&!t.sp.anims.Win&&',
  },
  {
    // ... and back to standing once it is through
    find: 'e===90&&!n?.down&&!this.noHop12&&t.play("Idle",{loop:!0})',
    replace: 'e===(t.sp.anims.Win?110:90)&&!n?.down&&!this.noHop12&&t.play("Idle",{loop:!0})',
  },
];
