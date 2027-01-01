// Edits of engine patch 132-called-by-name (what and why: prelude.js). Each find must occur exactly once (engine/build.js).
const LOWERED = '${s.name.slice(0,1)}${s.name.slice(1).toLowerCase()}';
const callsBack = (before) => ({ find: `${before}\`${LOWERED}, come back!\``, replace: `${before}\`\${pbCalledName(s)}, come back!\`` });

module.exports = [
  // a trainer sends one out and calls it back, in each kind of battle
  { find: `Vg5(a,e,\`Go, ${LOWERED}!\`,"go",s)`, replace: 'Vg5(a,e,`Go, ${pbCalledName(s)}!`,"go",s)' },
  callsBack('e.ctl=Mue(a,e,s,n,'),
  callsBack('function*d6s(a,e,s,t){s.ai.plan=null,yield*Hz(a,e,s,'),
  callsBack('function*cGa(a,e,s,t){s.ai.plan=null,ANa(a,e,t),a.rk.sending.add(t);try{yield*Hz(a,e,s,'),
  callsBack('function*Pee(a,e,s,t){s.ai.plan=null,yield*Hz(a,e,s,'),
  { find: 'vRs=a=>a.name.slice(0,1)+a.name.slice(1).toLowerCase();', replace: 'vRs=pbCalledName;' },
  // what a trainer says with a move, and with a change of form
  {
    find: 'e6s=a=>{let e=(a?.name||"").replace(/^MEGA /,"");return e.slice(0,1)+e.slice(1).toLowerCase()}',
    replace: 'e6s=a=>a?.name?pbCalledName(a):""',
  },
  { find: 'let r=s.name.slice(0,1)+s.name.slice(1).toLowerCase(),i={x:s.x,y:s.y}', replace: 'let r=pbCalledName(s),i={x:s.x,y:s.y}' },
  { find: 'let p=s.name.slice(0,1)+s.name.slice(1).toLowerCase();Vg5(', replace: 'let p=pbCalledName(s);Vg5(' },
  // the texts that name a side
  // (over the Pokémon in Battle Royale: the middle of its world is out of sight)
  {
    find: "a.text(a.W/2,s.y-56,`${e.trainer}'S LAST POK\\xC9MON!`",
    replace: 'a.text(a.royale&&!a.royale.ffa?s.x:a.W/2,s.y-56,`${pbWhose(e)} LAST POK\\xC9MON!`',
  },
  { find: '`${e.trainer} IS OUT OF POK\\xC9MON!`', replace: '`${pbIsYours(e)?"YOU ARE":`${e.trainer} IS`} OUT OF POK\\xC9MON!`' },
  { find: "AROUND ${l.trainer}'S SIDE!`", replace: 'AROUND ${pbWhose(l)} SIDE!`' },
  // Rubik has no letter for the middle of BẠN, which the browser then took from a font with serifs: a file with that one letter, made of Rubik's own A and dot
  {
    find: '["Rubik","url(assets/fonts/Rubik.ttf)",{weight:"300 900"}]]',
    replace:
      '["Rubik","url(assets/fonts/Rubik.ttf)",{weight:"300 900"}],["Rubik","url(assets/fonts/RubikVietnamese.woff2)",{weight:"300 900",unicodeRange:"U+1EA0"}]]',
  },
  { find: 'export{pbLetSheetsGo as letSheetsGo,', replace: 'export{pbCalledName as calledName,pbLetSheetsGo as letSheetsGo,' },
];
