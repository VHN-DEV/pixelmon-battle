// Edits of engine patch 03-held-gimmicks, extracted from commit 0cb1f0f30 by tools/restructure/extract-engine-patches.js (deleted in aff9e9681, still in git history).
// Each find must occur exactly once in the engine as it stands when the edit is applied (engine/build.js).
module.exports = [
  {
    find: 'omise.all([NJ(`${se1}/${a}/${o.file}`),W90(`${se1}/${a}/${r}-Offsets.png`),W90(`${se1}/${a}/${r}-Shadow.png`)]),d',
    replace:
      'omise.all([NJ(`${se1}/${PB_DEX_DIR[a]||a}/${o.file}`),W90(`${se1}/${PB_DEX_DIR[a]||a}/${r}-Offsets.png`),W90(`${se1}/${PB_DEX_DIR[a]||a}/${r}-Shadow.png`)]),d',
  },
  {
    find: '(a.stats)>=Hvt;var FDa=(a,e,s)=>{let t=a.filter(n=>ODa(s[n]));return!t.length||t.length===1&&t[0]===a[e]};',
    replace: '(a.stats)>=Hvt;var FDa=()=>!0;',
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
    // (the engine's own list of Megas, team.megas, stays unused: the page sends gimmicks; a gimmick's holder gets no other item, as
    // the engine itself does for its list)
    find: 'u(x,m,M,...k)};let d=x=>x.gimmick?.kind==="mega"&&V0e(x.mons,x.gimmick.mon)&&XGa(x.mons[x.gimmick.mon])?x.gimmick:null,y=x=>Array.isArray(x.megas)&&x.megas.length?x.megas.filter((m,M,k)=>m?.kind==="mega"&&Number.isInteger(m.mon)&&XGa(x.mons[m.mon])&&k.findIndex(v=>v?.mon===m.mon)===M).map(m=>({...m,done:!1})):null,p=Math.max(...s.map(x=>x.mons.length)),g=o.fightStart+60*(bGa[p]??60*p+60);o.rk={limitFrame:g,sdFrame:o.fightStart+Math.round((g-o.fightStart)*Hee),sides:s.map(x=>({bot:!!x.bot,level:x.bot?I51(x):null,...(m=>m?.length?{gimmick:m[0],gimmicks:m}:{gimmick:d(x)})(y(x)),wantSwitch:null,wantMega:!1,megaDone:!1,lastSwitch:-1e9,wantMove:null,boons:Array.isArray(x.boons)?x.boons.slice(0,40):[]}))},o.teams.forEach((x,m)=>{let M=o.rk.sides[m].gimmick,k=o.rk.sides[m].gimmicks;x.mons.forEach((v,w)=>{let S=k?k.find(P=>P.mon===w):M?.kind==="mega"&&M.mon===w?M:null;S?v.spec=JGa(S,v.spec,s[m]',
    replace:
      'u(x,m,M,...k)};let d=x=>pbGimmicks(x).filter(m=>XGa(x.mons[m.mon])),p=Math.max(...s.map(x=>x.mons.length)),g=o.fightStart+60*(bGa[p]??60*p+60);o.rk={limitFrame:g,sdFrame:o.fightStart+Math.round((g-o.fightStart)*Hee),sides:s.map((x,m)=>pbSide({bot:!!x.bot,level:x.bot?I51(x):null,wantSwitch:null,lastSwitch:-1e9,wantMove:null,boons:Array.isArray(x.boons)?x.boons.slice(0,40):[]},d(x),()=>o.teams[m]?.mons.indexOf(o.fighters[m]),()=>!!o.fighters[m]?.fainted))},o.teams.forEach((x,m)=>{let L=o.rk.sides[m].gimmicks;x.mons.forEach((v,w)=>{let S=L.find(P=>P.mon===w);S?v.spec=JGa(S,S.pbPlain=v.spec,s[m]',
  },
  {
    find: '=>y[x]=g.mons[m]);let p=d.gimmick?.kind==="mega"&&V0e(d.mons,d.gimmick.mon)&&XGa(d.mons[d.gimmick.mon])?{mon:y[d.gimmick.mon],done:!1,want:!1}:null;return p&&(p.mon.spec=JGa(d.gimmick,p.mon.spec,d.mons[d.gimmick.mon])),{side:d.side,slots:d.slo',
    replace:
      '=>y[x]=g.mons[m]);let p=pbOneBand(pbGimmicks(d).filter(m=>y[m.mon]&&XGa(d.mons[m.mon])).map(m=>{let v=y[m.mon],pbPlain=v.spec;v.spec=JGa(m,pbPlain,d.mons[m.mon]);return{mon:v,form:m.form,others:m.others,pbPlain,want:!1}}));return{side:d.side,slots:d.slo',
  },
  {
    find: 'oosing:!1,chooseLeft:0},d.megaUsed=!0;for(let p of d.mons)p!==y.gimmick?.mon&&(p.spec={...p.spec,mega:',
    replace:
      'oosing:!1,chooseLeft:0},pbSeat(f[d.fi],y.gimmick,i,d.fi),d.megaUsed=!0;for(let p of d.mons)y.gimmick.some(m=>m.mon===p)||(p.spec={...p.spec,mega:',
  },
  {
    find: '[y?.list[g],y?.gimmick?.mon===y?.list[g]?null:GGa(p,d.items?.[g]',
    replace: '[y?.list[g],pbInHand(y?.gimmick,y?.list[g])?null:GGa(p,d.items?.[g]',
  },
  {
    find: 'o.rk.sides[m].gimmick?.mon===k||o.rk.sides[m].gimmicks?.some(v=>v.mon===k)?null:GGa(',
    replace: 'pbInHand(o.rk.sides[m].gimmicks,k)?null:GGa(',
  },
  {
    find: ',ji2 as battleKeys,',
    replace: ',ji2 as battleKeys,pbChooseForm as chooseForm,pbFormScore as formScore,',
  },
  // a bot turns its Pokémon: in singles, and in battles of places
  {
    find: '{t.megaDone=!0,e.ctl=Ui5(a,e,l);return}if(t.wantMove)',
    replace: '{pbPickForm(a,i,l,o),t.megaDone=!0,e.ctl=Ui5(a,e,l);return}if(t.wantMove)',
  },
  { find: '{l.done=!0,e.ctl=Ui5(a,e,t);return}', replace: '{pbPickForm(a,l,t,t.opp),l.done=!0,e.ctl=Ui5(a,e,t);return}' },
  {
    find: 'filter(Boolean)}),e[l]=i;for(let d of[a,...t])',
    replace: 'filter(Boolean)}),pbSkinStones(l,o,a,nO,e),e[l]=i;for(let d of[a,...t])',
  },
  // A Gigantamax's Choice item, as in the games: it neither locks its moves nor strengthens it until it has shrunk back
  { find: 'Q0e.has(t)&&e.rkLock&&s.name!==e.rkLock', replace: 'Q0e.has(t)&&!e.spec?.rkGmax&&e.rkLock&&s.name!==e.rkLock' },
  { find: 'Q0e.has(n)&&!t.rkLock)', replace: 'Q0e.has(n)&&!t.rkLock&&!t.spec?.rkGmax)' }, // (else it shrinks back locked into its G-Max Move)
  {
    find: 'if(Uv1[n]&&!t.rkItemGone&&t.st!==t.rkItemSt)',
    replace: 'if(Uv1[n]&&!t.rkItemGone&&t.st!==t.rkItemSt&&!(Q0e.has(n)&&t.spec?.rkGmax))',
  },
  {
    find: 'or5=a=>(a?.rkItem==="choicescarf"&&!a.rkItemGone?2:1)',
    replace: 'or5=a=>(a?.rkItem==="choicescarf"&&!a.rkItemGone&&!a.spec?.rkGmax?2:1)',
  },
];
