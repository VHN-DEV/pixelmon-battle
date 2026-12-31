// Edits of engine patch 42-new-forms (prelude.js): a Totem Pokémon's sheets are looked for under its species' sprite id, in both ways
// the engine loads them. Each find must occur exactly once (engine/build.js).
module.exports = [
  // from SpriteCollab's sheets (tO0): their table; their folder is PB_DEX_DIR's
  { find: 'async function tO0(a,e){let s=e[a]', replace: 'async function tO0(a,e){let s=e[pbSheetsOf(a)]' },
  // from the sheets ready made (Bee, /baked2 and /baked2/shiny)
  { find: '`${s}/${a}.json`', replace: '`${s}/${pbSheetsOf(a)}.json`' },
  { find: 'let o=e[a],r={},i={},h=yNa', replace: 'let o=e[pbSheetsOf(a)],r={},i={},h=yNa' },
  { find: '`${s}/${a}.pack.png${n}`', replace: '`${s}/${pbSheetsOf(a)}.pack.png${n}`' },
  { find: '`${s}/${a}/${c}.png${n}`', replace: '`${s}/${pbSheetsOf(a)}/${c}.png${n}`' },

  // a second Mega: loaded with its Pokémon (Mee: the mark of a shiny one), and told of as species.json comes in
  { find: 'ji2=a=>a.flatMap(', replace: 'ji2=a=>pbWithSecondMegas(a.flatMap(' },
  { find: ':[e.shiny?.[t]?s+Mee:s]}))', replace: ':[e.shiny?.[t]?s+Mee:s]})))' },
  { find: 'return P0e=e(a)}', replace: 'return P0e=pbGiveSecondMegas(e(a),yi)}' },
];
