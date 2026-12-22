// Edits of engine patch 44-quick-sheets (what and why: prelude.js). Each find must occur exactly once (engine/build.js).
module.exports = [
  {
    // tO0, a Pokémon's sheets from SpriteCollab's files: it starts with those the workers prepared, and prepares any that is not there
    find: 'async function tO0(a,e){let s=e[pbSheetsOf(a)],t={},n={};',
    replace: 'async function tO0(a,e){let s=e[pbSheetsOf(a)],t={},n=await pbPrepareSheets(`${se1}/${PB_DEX_DIR[a]||a}`,s.anims);',
  },
];
