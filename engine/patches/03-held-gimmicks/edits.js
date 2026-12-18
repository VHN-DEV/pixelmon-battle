// Edits of engine patch 03-held-gimmicks, extracted from commit 0cb1f0f30 by tools/restructure/extract-engine-patches.js (deleted in aff9e9681, still in git history).
// Each find must occur exactly once in the engine as it stands when the edit is applied (engine/build.js).
module.exports = [
  {
    find: 'omise.all([NJ(`${se1}/${a}/${o.file}`),W90(`${se1}/${a}/${r}-Offsets.png`),W90(`${se1}/${a}/${r}-Shadow.png`)]),d',
    replace:
      'omise.all([NJ(`${se1}/${PB_DEX_DIR[a]||a}/${o.file}`),W90(`${se1}/${PB_DEX_DIR[a]||a}/${r}-Offsets.png`),W90(`${se1}/${PB_DEX_DIR[a]||a}/${r}-Shadow.png`)]),d',
  },
  {
    find: '(a.stats)>=Hvt;var FDa=(a,e,s)=>{let t=a.filter(n=>ODa(s[n]));return!t.length||t.length===1&&t[0]===a[e]};var[DDa,Vt2,qDa,Fvt,WDa',
    replace: '(a.stats)>=Hvt;var FDa=()=>!0;var[DDa,Vt2,qDa,Fvt,WDa',
  },
  {
    find: 'ce(e+1))||null},Ai2=jDa;var Ti2=60,bGa={3:240,6:',
    replace:
      'ce(e+1))||null},Ai2=jDa;for(let[a,m]of[["kyogre","kyogreP"],["groudon","groudonP"]])ca[a]&&ca[m]&&!yi[a]&&(yi[a]={key:a,name:ca[a].name,dex:ca[a].dex,types:ca[a].types,pool:[],mega:m,megaLabel:"Primal"});var Ti2=60,bGa={3:240,6:',
  },
  {
    find: 'sc0(`assets/portraits/${a}_${s}.png`)})]).catch(',
    replace: 'sc0(`assets/portraits/${PB_DEX_DIR[a]||a}_${s}.png`)})]).catch(',
  },
  {
    find: 'u(g,x,m,...M)};let d=g=>g.gimmick?.kind==="mega"&&V0e(g.mons,g.gimmick.mon)&&XGa(g.mons[g.gimmick.mon])?g.gimmick:null,y=Math.max(...s.map(g=>g.mons.length)),p=o.fightStart+60*(bGa[y]??60*y+60);o.rk={limitFrame:p,sdFrame:o.fightStart+Math.round((p-o.fightStart)*Hee),sides:s.map(g=>({bot:!!g.bot,level:g.bot?I51(g):null,gimmick:d(g),wantSwitch:null,wantMega:!1,megaDone:!1,lastSwitch:-1e9,wantMove:null,boons:Array.isArray(g.boons)?g.boons.slice(0,40):[]}))},o.teams.forEach((g,x)=>{let m=o.rk.sides[x].gimmick;g.mons.forEach((M,k)=>{m?.kind==="mega"&&m.mon===k?M.spec=JGa(m,M.spec,s[x',
    replace:
      'u(g,x,m,...M)};let d=g=>pbGimmicks(g).filter(m=>XGa(g.mons[m.mon])),y=Math.max(...s.map(g=>g.mons.length)),p=o.fightStart+60*(bGa[y]??60*y+60);o.rk={limitFrame:p,sdFrame:o.fightStart+Math.round((p-o.fightStart)*Hee),sides:s.map((g,x)=>pbSide({bot:!!g.bot,level:g.bot?I51(g):null,wantSwitch:null,lastSwitch:-1e9,wantMove:null,boons:Array.isArray(g.boons)?g.boons.slice(0,40):[]},d(g),()=>o.teams[x]?.mons.indexOf(o.fighters[x])))},o.teams.forEach((g,x)=>{let L=o.rk.sides[x].gimmicks;g.mons.forEach((M,k)=>{let m=L.find(n=>n.mon===k);m?M.spec=JGa(m,M.spec,s[x',
  },
  {
    find: '[m,o.rk.sides[x].gimmick?.mon===M?null:GGa(s[x].mons[M],s',
    replace: '[m,o.rk.sides[x].gimmicks.some(n=>n.mon===M)?null:GGa(s[x].mons[M],s',
  },
  {
    find: '=>y[x]=g.mons[m]);let p=d.gimmick?.kind==="mega"&&V0e(d.mons,d.gimmick.mon)&&XGa(d.mons[d.gimmick.mon])?{mon:y[d.gimmick.mon],done:!1,want:!1}:null;return p&&(p.mon.spec=JGa(d.gimmick,p.mon.spec,d.mons[d.gimmick.mon])),{side:d.side,slots:d.slo',
    replace:
      '=>y[x]=g.mons[m]);let p=pbGimmicks(d).filter(m=>y[m.mon]&&XGa(d.mons[m.mon])).map(m=>(y[m.mon].spec=JGa(m,y[m.mon].spec,d.mons[m.mon]),{mon:y[m.mon],done:!1,want:!1}));return{side:d.side,slots:d.slo',
  },
  {
    find: 'oosing:!1,chooseLeft:0},d.megaUsed=!0;for(let p of d.mons)p!==y.gimmick?.mon&&(p.spec={...p.spec,mega:',
    replace:
      'oosing:!1,chooseLeft:0},pbSeat(f[d.fi],y.gimmick,i,d.fi),d.megaUsed=!0;for(let p of d.mons)y.gimmick.some(m=>m.mon===p)||(p.spec={...p.spec,mega:',
  },
  {
    find: '[y?.list[g],y?.gimmick?.mon===y?.list[g]?null:GGa(p,d.items?.[g]',
    replace: '[y?.list[g],y?.gimmick?.some(m=>m.mon===y.list[g])?null:GGa(p,d.items?.[g]',
  },
];
