// Edits of engine patch 06-shiny-forms: a shiny fighter's sprite getter (sYa$n4) shows the shiny sheet only for the dex ids in its
// set, its species' own forms (jee), less those whose shiny colours are the engine's plain sheet (E35$n3). The set is kept on the
// fighter as rkShinyDex, so the page can add the forms it runs itself (src/offline/js/main.js: PMD Megas, form changes, Minior).
// The one form whose sheets the site had the wrong way round, Mega Gyarados, has them right now (tools/sprites/jhony-ryu-megas.js):
// none is left in that second set, and its own colour is blue. Each find must occur exactly once (engine/build.js).
module.exports = [
  { find: 'E35$n3=new Set(["0130m"])', replace: 'E35$n3=new Set()' },
  { find: 'name:"MEGA GYARADOS",types:["water","dark"],color:"#b0102a",shiny:!0,', replace: 'name:"MEGA GYARADOS",types:["water","dark"],color:"#1878c8",' },
  {
    find: 'function sYa$n4(a,e,s){let t=new Set(jee(e).filter(l=>!E35$n3.has(l))),n=a.sp;',
    replace: 'function sYa$n4(a,e,s){let t=a.rkShinyDex=new Set(jee(e).filter(l=>!E35$n3.has(l))),n=a.sp;',
  },
];
