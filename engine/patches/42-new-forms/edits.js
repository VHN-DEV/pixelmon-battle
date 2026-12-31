// Edits of engine patch 42-new-forms (prelude.js): a Totem Pokémon's sheets are looked for under its species' sprite id, in both ways
// the engine loads them. Each find must occur exactly once (engine/build.js).
// Magearna's colours, too (user, 2026-12-31): the site draws it all silver, the colours of its shiny one, so the engine gets the sheets in
// its real ones; the silver look is its skin (public/adventure/species.json, magearnasilver).
module.exports = [
  // from SpriteCollab's sheets (tO0): their table; their folder is PB_DEX_DIR's
  { find: 'async function tO0(a,e){let s=e[a]', replace: 'async function tO0(a,e){let s=e[pbSheetsOf(a)]' },
  // from the sheets ready made (Bee, /baked2 and /baked2/shiny)
  { find: '`${s}/${a}.json`', replace: '`${s}/${pbSheetsOf(a)}.json`' },
  { find: 'let o=e[a],r={},i={},h=yNa', replace: 'let o=e[pbSheetsOf(a)],r={},i={},h=yNa' },
  { find: '`${s}/${a}.pack.png${n}`', replace: '`${s}/${pbSheetsOf(a)}.pack.png${n}`' },
  { find: '`${s}/${a}/${c}.png${n}`', replace: '`${s}/${pbSheetsOf(a)}/${c}.png${n}`' },

  // Magearna and its Mega in their real colours
  { find: 'i("magearna","magearnaNL",{dex:"0801s"', replace: 'i("magearna","magearnaNL",{dex:"0801"' },
  { find: 'h("magearnaMega","magearna",{dex:"0801ms"', replace: 'h("magearnaMega","magearna",{dex:"0801-0002"' },
  // where Fleur Cannon leaves the Megas DoveKyle drew: the gem on the chest, found by its colour
  {
    find: 'Gma=a=>a.spec?.dex==="0801ms"?{C:dht,a0:.36,a1:.6}:',
    replace: 'Gma=a=>a.spec?.dex==="0801ms"?{C:dht,a0:.36,a1:.6}:/^0801-000[23]$/.test(a.spec?.dex)?{C:["#15a9d6"],a0:.36,a1:.6}:',
  },

  // a second Mega: loaded with its Pokémon (Mee: the mark of a shiny one), and told of as species.json comes in
  { find: 'ji2=a=>a.flatMap(', replace: 'ji2=a=>pbWithSecondMegas(a.flatMap(' },
  { find: ':[e.shiny?.[t]?s+Mee:s]}))', replace: ':[e.shiny?.[t]?s+Mee:s]})))' },
  { find: 'return P0e=e(a)}', replace: 'return P0e=pbGiveSecondMegas(e(a),yi)}' },
];
