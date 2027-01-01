// Edits of engine patch 130-let-sheets-go (what and why: prelude.js). Each find must occur exactly once (engine/build.js).
module.exports = [
  // what is asked for: a species' sheets (Li5), its shiny ones, a skin's
  {
    find: 'function Li5(a,e){return vi5.has(a)||vi5.set(a,',
    replace: 'function Li5(a,e){return pbSheetsAsked.add(a),vi5.has(a)||vi5.set(a,',
  },
  { find: '?Li5(t,e):(wi5.has(t)||wi5.set(t,', replace: '?Li5(t,e):(pbSheetsAsked.add(t+lee),wi5.has(t)||wi5.set(t,' },
  {
    find: '?Promise.resolve():(Si5.has(n.dex)||Si5.set(n.dex,',
    replace: '?Promise.resolve():(pbSheetsAsked.add(n.dex),Si5.has(n.dex)||Si5.set(n.dex,',
  },
  // a prepared sheet's PNG is let go of once it is a picture (so is that of patch 44-quick-sheets)
  {
    find: 'let t=URL.createObjectURL(s);try{e(cNa(await NJ(t)))}catch{e(a)}},"image/png")',
    replace: 'let t=URL.createObjectURL(s);try{e(cNa(await NJ(t)))}catch{e(a)}URL.revokeObjectURL(t)},"image/png")',
  },
  { find: 'export{pbIsShot as isShot,', replace: 'export{pbLetSheetsGo as letSheetsGo,pbMeetSpecies as meetSpecies,pbIsShot as isShot,' },
];
