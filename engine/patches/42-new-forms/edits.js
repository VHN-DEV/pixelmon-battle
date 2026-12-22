// Edits of engine patch 42-new-forms (prelude.js): a Totem Pokémon's sheets are looked for under its species' sprite id, in both ways
// the engine loads them, and Gigantamax Cinderace keeps its feet on its ball. Each find must occur exactly once (engine/build.js).
module.exports = [
  // from SpriteCollab's sheets (tO0): their table; their folder is PB_DEX_DIR's
  { find: 'async function tO0(a,e){let s=e[a]', replace: 'async function tO0(a,e){let s=e[pbSheetsOf(a)]' },
  // from the sheets ready made (Bee, /baked2 and /baked2/shiny)
  { find: '`${s}/${a}.json`', replace: '`${s}/${pbSheetsOf(a)}.json`' },
  { find: 'let o=e[a],r={},i={},h=yNa', replace: 'let o=e[pbSheetsOf(a)],r={},i={},h=yNa' },
  { find: '`${s}/${a}.pack.png${n}`', replace: '`${s}/${pbSheetsOf(a)}.pack.png${n}`' },
  { find: '`${s}/${a}/${c}.png${n}`', replace: '`${s}/${pbSheetsOf(a)}/${c}.png${n}`' },
  // Pyro Ball: Cinderace's two kicks with a somersault would turn the ball that the Gigantamax form stands on over with it
  { find: 'f=h<95?[["volley",3]', replace: 'f=e.spec.dex==="0815-0001"?[["volley",1],["knuckle",1]]:h<95?[["volley",3]' },
];
