// Edits of engine patch 41-picture-arenas (prelude.js): its arenas beside the engine's own, wherever the engine lists them.
// Each find must occur exactly once (engine/build.js).
module.exports = [
  // the list of arenas, which the page's map wheel and the engine's layouts are made from
  { find: '{key:"driftveil",name:"Driftveil Gym"}],ei2=', replace: '{key:"driftveil",name:"Driftveil Gym"},...pbPictureArenaList()],ei2=' },
  { find: 'var FTt=Object.fromEntries(Z0e.map(', replace: 'Object.assign(Bw1,pbPictureLayouts());var FTt=Object.fromEntries(Z0e.map(' },
  { find: 'var K35={...pne,...Fne,...Jne},', replace: 'var K35={...pne,...Fne,...Jne,...pbPictureModules()},' },
  // loadArena: their pictures, once each
  {
    find: 'a==="unovaleague"?(uH.has(a)||uH.set(a,(async()=>{',
    replace:
      'PB_PICTURE_ARENAS[a]?(uH.has(a)||uH.set(a,pbLoadPictureArena(a).catch(s=>{throw uH.delete(a),s})),uH.get(a)):a==="unovaleague"?(uH.has(a)||uH.set(a,(async()=>{',
  },
];
