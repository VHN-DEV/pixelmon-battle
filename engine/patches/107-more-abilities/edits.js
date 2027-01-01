// The places in the engine's code that call the rules of patch 107-more-abilities (prelude.js says what they are). In all of them a is the
// battle; names are the bundle's. Each find must occur exactly once in the engine as patches 01 to 106 leave it (engine/build.js).
module.exports = [
  // An ability in force is one of the engine's list, or of this patch (a: a fighter).
  { find: 'a?.spec?.rkAbility in jja?', replace: 'a?.spec?.rkAbility in jja||PB_ABILITIES.has(a?.spec?.rkAbility)?' },
  {
    find: 'cTt=new Set(["Trace",',
    replace: 'cTt=new Set(["As One","Comatose","Poison Puppeteer","Receiver","Tera Shell","Trace",',
  },
  // Mew, Reshiram and Zekrom are in the other of the two tables a card is read from, and had no ability in battle (pbTold, patch 105).
  { find: 'yi[a]?.ability),y=yi[a]?.mega', replace: 'pbTold(a,"ability")),y=yi[a]?.mega' },
  // (after the last of what it names; the rules wrap b.hit and others)
  {
    find: 'var wba=new Set(["Draco Meteor"',
    replace:
      'pbAbInstall({Battle:di,abilityOf:Ko,seesPast:LJ,say:Ur,tell:Ti,tellItem:hn0,raise:yw,heal:Tee,cure:Jvt,confuse:lt,isFirst:MRt,isContact:jw1,' +
      'isSound:m=>!!m.sound||A51(hRt,m),weatherOf:HJ,terrainAt:yi5,layTerrain:wGa,terrains:iee,burst:et,delay:MGa,aroundSteps:zf,throws:PTt,' +
      'strikesFirst:eAt,foeMoves:DRt,statusOf:gee,statusGuards:IRt,manyBlows:QGa,cannotCopy:cTt,teamOf:zRt,itemOf:tr5,knockOff:Zvt,' +
      'nameOfItem:k=>bv1[k]?.name||k,seatOf:(b,f)=>b.rk.doubles?b.rk.seats?.[b.fighters.indexOf(f)]:b.rk.sides?.[f.side],SWITCH_WAIT:Lee});' +
      'var wba=new Set(["Draco Meteor"',
  },

  // guards.js: a status, confusion, ice (e: whom it is for, s: which)
  {
    find: 'var IRt={Limber:["par"],',
    replace: 'var IRt={"Sweet Veil":["slp"],"Thermal Exchange":["brn"],Comatose:["par","brn","psn","slp"],Limber:["par"],',
  },
  { find: 'rkStatusImmune=(a,e,s)=>AEt(a,e,s)?', replace: 'rkStatusImmune=(a,e,s)=>pbAbKeepsStatus(a,e,s)?!0:AEt(a,e,s)?' },
  {
    find: 'a.rk&&globalThis.rkSheerBlock?.(a))return!1;e.confusedT=',
    replace: 'a.rk&&(globalThis.rkSheerBlock?.(a)||pbAbKeepsConfusion(a,e)))return!1;e.confusedT=',
  },
  { find: 'Gw1(this))))return a.call(this,e)', replace: 'Gw1(this)||pbAbKeepsThawed(this,e))))return a.call(this,e)' },
  // a move as it begins (s: the battle, t: its user, n: its target, a: the move), and one the computer thinks of (s: itself, t: the move)
  {
    find: 'if(s.rk&&_ja(s,t,n,a))',
    replace: 'if(s.rk&&pbAbFails(s,t,n,a))return s.rkFailed=(s.rkFailed||0)+1,yield*S51(s,t,null,fee(a));if(s.rk&&_ja(s,t,n,a))',
  },
  { find: 'QNa(a,s,s.opp,t)&&!Fee', replace: '(QNa(a,s,s.opp,t)||pbAbIsPointless(a,s,s.opp,t))&&!Fee' },
  // the sandstorm and the hail, every 3 s (s: one on the field)
  { find: 'for(let s of _i5(a))(e.kind==="sand"', replace: 'for(let s of _i5(a))pbAbBraves(a,s,e.kind)||(e.kind==="sand"' },
  // who may be switched out (s: who, n: one on the field)
  { find: '||s.types.includes("ghost")||t&&nr5(s)?!1:', replace: '||s.types.includes("ghost")||Ko(s)==="Run Away"||t&&nr5(s)?!1:' },
  { find: '||Ko(n)==="Arena Trap"&&', replace: '||Ko(n)==="Magnet Pull"&&s.types.includes("steel")||Ko(n)==="Arena Trap"&&' },

  // strength.js: the type a Normal move becomes
  { find: 'tc0={Pixilate:"fairy",', replace: 'tc0={Dragonize:"dragon",Pixilate:"fairy",' },
  // b.hit (a: who strikes, e: who is struck, s: the move, r: its type, f: how effective that is)
  { find: '*xRt(this,a,e,{...s,type:r},f),', replace: '*xRt(this,a,e,{...s,type:r},f)*pbAbStrength(this,a,e,{...s,type:r},f),' },
  { find: 'i=Ko(a)==="Scrappy"&&', replace: 'i=["Scrappy","Mind\'s Eye"].includes(Ko(a))&&' },
  { find: 'if(Ko(e)==="Scrappy"&&', replace: 'if(["Scrappy","Mind\'s Eye"].includes(Ko(e))&&' },
  { find: 'let k=Ko(a)==="Piercing Drill"&&', replace: 'let k=["Piercing Drill","Unseen Fist"].includes(Ko(a))&&' },
  { find: 'z=k?{...d,power:', replace: 'z=k&&Ko(a)!=="Unseen Fist"?{...d,power:' },
  { find: 'pbGxIgnoresAbility(a))&&a!==e', replace: 'pbGxIgnoresAbility(a)||pbAbIsUnimpeded(a))&&a!==e' },
  // each step of a move (l: the move as it plays, r: the engine's notes of this use)
  { find: 'try{d=l.next()}catch(y)', replace: 'try{d=l.next(),!d.done&&pbAbDrawsQuick(s,t,a,r)&&(d=l.next())}catch(y)' },

  // on-the-field.js
  { find: '(KRt(a),YRt(a),', replace: '(KRt(a),YRt(a),pbAbTick(a),' },
  {
    find: 'text:"THE FIELD IS ELECTRIFIED!",color:"#f2f56a"}}',
    replace:
      'text:"THE FIELD IS ELECTRIFIED!",color:"#f2f56a"},"Hadron Engine":{kind:"electric",text:"THE FIELD IS ELECTRIFIED!",color:"#f2f56a"},' +
      '"Psychic Surge":{kind:"psychic",text:"THE FIELD GOT WEIRD!",color:"#ffb4ff",sound:"psychic"},' +
      '"Grassy Surge":{kind:"grassy",text:"GRASS COVERS THE FIELD!",color:"#9ef07a",sound:"leaf"},' +
      '"Misty Surge":{kind:"misty",text:"MIST COVERS THE FIELD!",color:"#ffdcf0",sound:"steam"}}',
  },
  { find: 'Ti(a,e,t.text,t.color),a.sfx("dbk_elec_surge"', replace: 'Ti(a,e,t.text,t.color),a.sfx(t.sound||"dbk_elec_surge"' },
  // berries (t: who holds one, n: which)
  {
    find: 'n==="lumberry"&&Jvt(a,t)){t.rkItemGone=!0,',
    replace: 'n==="lumberry"&&!pbAbIsUnnerved(a,t)&&Jvt(a,t)){t.rkItemGone=!0,pbAbHasEaten(a,t,n),',
  },
  {
    find: 'n==="sitrusberry"&&t.hp>0&&t.hp<t.maxHp*Uvt)',
    replace: 'n==="sitrusberry"&&!pbAbIsUnnerved(a,t)&&t.hp>0&&t.hp<t.maxHp*pbAbHunger(t,Uvt))',
  },
  { find: 't.hp+t.maxHp*Yvt),', replace: 't.hp+t.maxHp*Yvt*pbAbRipens(t)),pbAbHasEaten(a,t,n),' },
  // Knock Off (l: whose item goes, n: who strikes)
  { find: '&&Zvt(a,l,n,h)', replace: '&&pbAbAgainst(l,n)!=="Sticky Hold"&&Zvt(a,l,n,h)' },

  // after-blows.js: b.hit (I: the HP it took), and a status (e: who gets it, s: which)
  { find: 'I>0&&(kRt(this,a,e,s,t,I),', replace: 'I>0&&(kRt(this,a,e,s,t,I),pbAbAfterBlow(this,a,e,s,t,I),' },
  { find: 'nz1[s].immune.some(o=>e.types.includes(o))', replace: 'nz1[s].immune.some(o=>e.types.includes(o))&&!pbAbCorrodes(a.actor,s)' },
  {
    find: 'uTt[t.name]?.some(r=>n.includes(r))',
    replace: 'uTt[t.name]?.some(r=>n.includes(r)&&!(pbAbCorrodes(e,"psn")&&/poison|steel/.test(r)))',
  },
  {
    find: 'a.statusLog.push({t:a.tick,side:e.side,s}),!0}',
    replace: 'a.statusLog.push({t:a.tick,side:e.side,s}),a.rk&&pbAbIsAfflicted(a,e,s),!0}',
  },

  // These answered each blow of a move that strikes several times as one: five Attack stages for Lucario from one Hyperspace Fury.
  { find: 'r==="Justified"&&t.type==="dark"&&', replace: 'r==="Justified"&&t.type==="dark"&&MRt(s,r,e,t)&&' },
  { find: '["bug","dark","ghost"].includes(t.type)&&yw(', replace: '["bug","dark","ghost"].includes(t.type)&&MRt(s,r,e,t)&&yw(' },
  { find: 'r==="Weak Armor"&&t.cat==="phys"&&(', replace: 'r==="Weak Armor"&&t.cat==="phys"&&MRt(s,r,e,t)&&(' },

  // Intrepid Sword and Dauntless Shield left a flag where the engine keeps notes of moves (MRt): a blow of somebody with Stench on Zacian or
  // Zamazenta broke off with an error.
  { find: 't==="Intrepid Sword"&&!s.rkOnce&&(s.rkOnce=!0,', replace: 't==="Intrepid Sword"&&!s.rkOnce&&(s.rkOnce={},' },
  { find: 't==="Dauntless Shield"&&!s.rkOnce&&(s.rkOnce=!0,', replace: 't==="Dauntless Shield"&&!s.rkOnce&&(s.rkOnce={},' },
];
