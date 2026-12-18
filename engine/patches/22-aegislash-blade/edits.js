// Edits of engine patch 22-aegislash-blade. Each find must occur exactly once (engine/build.js).
// 0681-0001: the Blade Forme's sprites here (PMD SpriteCollab's number); the engine asks for 0681b, the same pictures.
module.exports = [
  {
    // a ranked battle loads a species' altDex sheets with its own (shiny ones too)
    find: 'stance:"aegislashB",',
    replace: 'stance:"aegislashB",altDex:["0681-0001"],',
  },
  {
    // v2e, the change of stance: the sheets it draws from now on
    find: 'a.spec.dex+"b":a.spec.dex',
    replace: '"0681-0001":a.spec.dex',
  },
];
