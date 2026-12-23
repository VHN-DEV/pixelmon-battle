// node docs/smash/tools/dau-thu.js <species key> <move holder, or names of its moves>   e.g. lugia pbLugiaMoves; talonflame "Brave Bird,Overheat,Taunt,Defog"
// Bots fight 8 whole ranked battles, that Pokémon (with Venusaur, against teams of three) holding four of those moves at a time: who
// won, how often it used each move and each quick action, the damage each did, and any error in the page.
const { launchChrome } = require('../../../tests/browser/chrome'), { startTestServer } = require('../../../tests/browser/test-server');
const [mon, holder] = process.argv.slice(2);
async function sim(mon,holder){const E=await import('/engine.bundle.js'),ro=await import('/shared/roster.js');const sp=await(await fetch('/adventure/species.json')).json();
const {pool,dex:dex0}=sp[mon]||ro.INFO[mon],P=pool.filter(m=>m.id.startsWith(holder+':')||holder.split(',').includes(m.name)).map(m=>m.id),N=P.length,out={uses:{},dmg:{},jabs:{},battles:[]};
const foes=[['snorlax','gengar','charizard'],['slowbro','pikachu','tyranitar'],['blastoise','lucario','gardevoir'],['garchomp','scizor','alakazam']];
for(let n=0;n<8;n++){const me=mon,mv=[0,1,2,3].map(i=>P[(n*4+i)%N]);
const foe=foes[n%4].filter(k=>ro.INFO[k]);
const T=[{name:'A',trainer:'red',mons:[me,'venusaur'],moves:[mv,ro.INFO.venusaur.defaults]},{name:'B',trainer:'blue',mons:foe,moves:foe.map(k=>ro.INFO[k].defaults)}].map(t=>({...t,monBoons:t.mons.map(k=>k===mon?['ownmoves']:[]),gimmick:null,gimmicks:[],bot:true,level:4}));
const A=E.ARENAS[n%E.ARENAS.length].key;await Promise.all([E.loadRankedAssets(E.battleKeys(T)),E.loadTrainers(['red','blue']),E.loadArena(A)]);
const b=E.createBattle(await E.loadRankedAssets([]),100+n,T,A);const hit=b.hit;b.hit=function(u,f,m){const hp=f.hp,r=hit.apply(this,arguments);if(u.spec?.dex===dex0){const k=m.name;out.dmg[k]=(out.dmg[k]||0)+Math.max(0,hp-f.hp);}return r};
let i=0,last=null;while(!b.done&&i<36000){E.stepRanked(b,[]);i++;const u=b.fighters[0];if(u&&u.spec?.dex===dex0&&u.action&&u.action!==last){if(u.actionIsMove)out.uses[u.lastMove.name]=(out.uses[u.lastMove.name]||0)+1;else out.jabs[u.anim]=(out.jabs[u.anim]||0)+1;}last=u?.action}
out.battles.push([me,mv.map(x=>x.split(':')[1]).join('/'),i,!!b.done,E.winnerSide(b)]);}
return out}
(async()=>{const server=await startTestServer(),chrome=await launchChrome();const page=await chrome.newPage();await page.goto(server.url+'/manifest.json');
try{const r=await page.evaluate(`(${sim})(${JSON.stringify(mon)}, ${JSON.stringify(holder)})`);for(const x of r.battles)console.log(x.join(' | '));console.log('uses',JSON.stringify(r.uses));console.log('dmg',JSON.stringify(r.dmg));console.log('quick',JSON.stringify(r.jabs))}catch(e){console.log('ERR',e.message)}
console.log('page errors',page.pageErrors);process.exit(0)})();
