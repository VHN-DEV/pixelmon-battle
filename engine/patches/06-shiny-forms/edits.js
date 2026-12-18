// Edits of engine patch 06-shiny-forms: a shiny fighter's sprite getter (pNa) shows the shiny sheet only for the dex ids in its set,
// its species' own forms (jee). The set is kept on the fighter as rkShinyDex, so the page can add the forms it runs itself
// (src/offline/js/main.js: PMD Megas, form changes, Minior). Each find must occur exactly once (engine/build.js).
module.exports = [
  {
    find: 'function pNa(a,e,s){let t=new Set(jee(e)),n=a.sp;',
    replace: 'function pNa(a,e,s){let t=a.rkShinyDex=new Set(jee(e)),n=a.sp;',
  },
];
