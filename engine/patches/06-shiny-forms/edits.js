// Edits of engine patch 06-shiny-forms: a shiny fighter's sprite getter (sYa$n4) shows the shiny sheet only for the dex ids in its
// set, its species' own forms (jee), less those whose shiny colours are the engine's plain sheet (E35$n3: Mega Gyarados). The set
// is kept on the fighter as rkShinyDex, so the page can add the forms it runs itself (src/offline/js/main.js: PMD Megas, form
// changes, Minior). Each find must occur exactly once (engine/build.js).
module.exports = [
  {
    find: 'function sYa$n4(a,e,s){let t=new Set(jee(e).filter(l=>!E35$n3.has(l))),n=a.sp;',
    replace: 'function sYa$n4(a,e,s){let t=a.rkShinyDex=new Set(jee(e).filter(l=>!E35$n3.has(l))),n=a.sp;',
  },
];
