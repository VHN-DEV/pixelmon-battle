// Edits of engine patch 02-mon-size, extracted from commit e9e25b5f8 by tools/restructure/extract-engine-patches.js (deleted in aff9e9681, still in git history).
// Each find must occur exactly once in the engine as it stands when the edit is applied (engine/build.js).

/**
 * The dex codes of every Pokémon the sides (s) of a battle bring, for pbArenaLayout: their Mega forms, the G-Max form of those that
 * can take it in the battle, and the page's own forms (arenaForms) included.
 */
const BATTLE_DEXES =
  '[...s.flatMap(g=>(g.mons||[]).flatMap((m,i)=>[ca[m]?.dex,ca[yi[m]?.mega]?.dex,pbGimmicks(g).some(c=>c.mon===i&&(c.others?.includes("gmax")||M0e(m,c.form,yi)==="gmax"))?jd0[nO[m]]?.dex:void 0])),...(s.arenaForms||[]).map(k=>yi[k]?.dex)]';

module.exports = [
  {
    find: 'p.tr&&i(p.tr.x,p.tr.y-20,32,[214,220,255],.7);le',
    replace: 'p.tr&&i(p.tr.x,p.tr.y-20*PB_TRAINER_SCALE,32,[214,220,255],.7);le',
  },
  {
    find: ',d=e.toScreen(h.x,h.y+1-u+c.top),y=e.toScreen(h.x,h.y),p=e.toScreen(h.x,h.y+1-u+c.sr-3),g=(y.y-d.y)/Math.max(1',
    replace:
      ',d=e.toScreen(h.x,h.y+1-(u-c.top)*PB_TRAINER_SCALE),y=e.toScreen(h.x,h.y),p=e.toScreen(h.x,h.y+1-(u-c.sr+3)*PB_TRAINER_SCALE),g=(y.y-d.y)/Math.max(1',
  },
  {
    find: 'dscape?12:0),y:u.tr.y-20+(F0.landscape?0:6),l:c,',
    replace: 'dscape?12:0),y:u.tr.y-20*PB_TRAINER_SCALE+(F0.landscape?0:6),l:c,',
  },
  {
    find: 'oScreen(t.tr.x,t.tr.y-34),i="Fly!",h=20;a.save()',
    replace: 'oScreen(t.tr.x,t.tr.y-34*PB_TRAINER_SCALE),i="Fly!",h=20;a.save()',
  },
  {
    find: '=>({x:n.tr.x,y:n.tr.y-14,l:16,t:30,b:30}))]}}fun',
    replace: '=>({x:n.tr.x,y:n.tr.y-14*PB_TRAINER_SCALE,l:16,t:30,b:30}))]}}fun',
  },
  {
    find: 'ssets.trainers[t.key],h=i?i.height:32,f=e.toScreen(r.x,r.y-h+',
    replace: 'ssets.trainers[t.key],h=(i?i.height:32)*PB_TRAINER_SCALE,f=e.toScreen(r.x,r.y-h+',
  },
  {
    find: '.teams){let E0=T0.tr,G0=e.assets.trainers[T0.key]?.height||32,B0=e.toScreen(E0.x-10,E0.y-G0),$0=e.toScreen(E0.x+10,E0.y+2);z.push([B0.x,B0',
    replace:
      '.teams){let E0=T0.tr,G0=(e.assets.trainers[T0.key]?.height||32)*PB_TRAINER_SCALE,B0=e.toScreen(E0.x-10*PB_TRAINER_SCALE,E0.y-G0),$0=e.toScreen(E0.x+10*PB_TRAINER_SCALE,E0.y+2);z.push([B0.x,B0',
  },
  {
    find: '+(e.side?-6:6),e.tr.y-34,s,{kind:"status",color:',
    replace: '+(e.side?-6:6),e.tr.y-34*PB_TRAINER_SCALE,s,{kind:"status",color:',
  },
  {
    find: '+(e.side?-6:6),e.tr.y-34,"INFERNAPE!!",{kind:"st',
    replace: '+(e.side?-6:6),e.tr.y-34*PB_TRAINER_SCALE,"INFERNAPE!!",{kind:"st',
  },
  {
    find: 'dius,this.bodyH=s.bodyH,this.x=0,this.y=0,this.z=0,this.vz=0,this.mvx=0,this.mvy=0,this.kvx=0,this.kvy=0,this.ang=0,this.dir=0,this.anim="Idle",this.animT=0,this.animOpts={loop:!0},this.freezeFrame=null,this.holding=!1,this.sx=1,this.sy=1,this.tilt=0,this.flashT=0,this.alpha=1,this.frost=0,this.frozen=0,this.trail=[],this.action=null,this.plan=null,this.rest=40,this.stagger=0,this.dodge=null,this.strafe=t?1:-1,this.strafeT=90,this.ghost=!1,this.fainted=!1,this.lastUsed={},this.lastMove=null,this.flies=!!s.flies,this.flying=!1,this.flyT=100,this.hoverTarget=null,this.falling=!1,bue(this)}megaEvolve(e){let s=this.hp/this.maxHp;this.spec=e,this.sp=this.b.assets.species[e.dex],this.name=e.name,this.types=e.types,this.moves=e.moves,this.level=e.level??this.level??50,this.st=Object.fromEntries(Object.entries(e.base).map(([t,n])=>[t,rEa(n,t==="hp",this.level)])),this.maxHp=this.st.hp*jn1,this.hp=this.maxHp*s,this.hpShown=this.hp,this.hpChip=this.hp,this.scale=e.scale||1,this.radius=e.radius,this.bodyH=e.bodyH,this.flies=!!e.flies,th',
    replace:
      'dius,this.bodyH=s.bodyH,pbFit(this,s),this.x=0,this.y=0,this.z=0,this.vz=0,this.mvx=0,this.mvy=0,this.kvx=0,this.kvy=0,this.ang=0,this.dir=0,this.anim="Idle",this.animT=0,this.animOpts={loop:!0},this.freezeFrame=null,this.holding=!1,this.sx=1,this.sy=1,this.tilt=0,this.flashT=0,this.alpha=1,this.frost=0,this.frozen=0,this.trail=[],this.action=null,this.plan=null,this.rest=40,this.stagger=0,this.dodge=null,this.strafe=t?1:-1,this.strafeT=90,this.ghost=!1,this.fainted=!1,this.lastUsed={},this.lastMove=null,this.flies=!!s.flies,this.flying=!1,this.flyT=100,this.hoverTarget=null,this.falling=!1,bue(this)}megaEvolve(e){let s=this.hp/this.maxHp;this.spec=e,this.sp=this.b.assets.species[e.dex],this.name=e.name,this.types=e.types,this.moves=e.moves,this.level=e.level??this.level??50,this.st=Object.fromEntries(Object.entries(e.base).map(([t,n])=>[t,rEa(n,t==="hp",this.level)])),this.maxHp=this.st.hp*jn1,this.hp=this.maxHp*s,this.hpShown=this.hp,this.hpChip=this.hp,this.scale=e.scale||1,this.radius=e.radius,this.bodyH=e.bodyH,pbFit(this,e),this.flies=!!e.flies,th',
  },
  {
    find: 'sh({x:S.tr.x,y:S.tr.y-14,l:16,t:Math.max(34,(this.assets.trainers?.[S.key]?.height||32)-4)+((this.lumiose||this',
    replace:
      'sh({x:S.tr.x,y:S.tr.y-14*PB_TRAINER_SCALE,l:16*PB_TRAINER_SCALE,t:Math.max(34,(this.assets.trainers?.[S.key]?.height||32)*PB_TRAINER_SCALE-4)+((this.lumiose||this',
  },
  {
    find: '8&&Math.abs(o-(e.tr.y-34))<=2?void 0:n(l,o,...r)',
    replace: '8&&Math.abs(o-(e.tr.y-34*PB_TRAINER_SCALE))<=2?void 0:n(l,o,...r)',
  },
  {
    find: 'th.round(A.y)),l.scale(x,x),l.fillStyle="rgba(10,1',
    replace: 'th.round(A.y)),l.scale(x*PB_TRAINER_SCALE,x*PB_TRAINER_SCALE),l.fillStyle="rgba(10,1',
  },
  {
    find: 'y)):A,R={x:I.x,y:I.y-26*x};WHt(l,P,A,R,S.bodyH*x',
    replace: 'y)):A,R={x:I.x,y:I.y-26*PB_TRAINER_SCALE*x};WHt(l,P,A,R,S.bodyH*x',
  },
  {
    // a Pokémon grows into its G-Max form's real size...
    find: 'let M={scale:o.scale||s.scale*2.5,radius:o.radius,bodyH:o.bodyH};',
    replace: 'let M=pbSizeOf(o);',
  },
  {
    // ...comes back on the field at that size after a switch...
    find: 'e.gmax17=!0,e.radius=s.radius,e.bodyH=s.bodyH,e.scale=s.scale||1,',
    replace: 'e.gmax17=!0,',
  },
  {
    // ...and shrinks back to its own real size
    find: 'let o=s.scale,r=l.scale||1,i={k:0,burst:0}',
    replace: 'let o=s.scale,r=pbSizeOf(l).scale,i={k:0,burst:0}',
  },
  {
    // (the same in the engine's battles of its own, whose G-Max lasts some moves)
    find: 'let h=l.scale||1;for(let f=0;f<24;f++)s.scale=T(o,h*.9',
    replace: 'let h=pbSizeOf(l).scale;for(let f=0;f<24;f++)s.scale=T(o,h*.9',
  },
  {
    // a ranked battle with a giant in it gets a bigger arena (pbArenaLayout): singles, and Doubles and Tag (MNa)
    find: 'if(s.some(x=>x.slots))return MNa(a,e,s,t);let n=XP[t];HE0(n);let l=`rk_match_',
    replace: `let n=pbArenaLayout((s.arenaUpright?pbUprightLayouts:XP)[t],${BATTLE_DEXES},s.arenaGrowth,t);if(s.some(g=>g.slots))return MNa(a,e,s,t,n);HE0(n);let l=\`rk_match_`,
  },
  {
    // and a free-for-all (not the island, which has its own map)
    find: 'u=MNa(a,e,f,t,XP[h])',
    replace: `u=MNa(a,e,f,t,r?XP[h]:pbArenaLayout(XP[h],${BATTLE_DEXES},s.arenaGrowth,h))`,
  },
  {
    // (its teams' list is copied on the way there: what it carries goes along)
    find: 'return t_t(a,e,s.map(({ffa:n,...l})=>l),t,1,0,{ffa:!0})',
    replace: 'return t_t(a,e,Object.assign(s.map(({ffa:n,...l})=>l),{arenaGrowth:s.arenaGrowth,arenaForms:s.arenaForms}),t,1,0,{ffa:!0})',
  },
  {
    // the arenas' upright layouts (pbUprightLayouts), made as the engine makes its wide ones just before
    find: 'oh5(),XP[a.key]=Ow1();var Fw1=null',
    replace:
      'oh5(),XP[a.key]=Ow1();for(let a of Z0e)Object.assign(F0,structuredClone(DTt),{landscape:!1,W:1080,H:1920,pad:[90,120]}),Sae(!1),Bw1[a.key]?.(),oh5(),pbUprightLayouts[a.key]=Ow1();var Fw1=null',
  },
  {
    // Unova League's hall is a picture: on a bigger arena (pbArenaLayout) it is drawn that much bigger, as the other arenas grow
    find: 'let m=Math.round(u.naturalWidth*.48),M=Math.round(u.naturalHeight*.48),k=Math.round(n+s/2-688*.48),v=Math.round(n+t/2-450*.48);h.drawImage(u,k,v,m,M)}else{let m=Math.round(u.naturalWidth*.40625),M=Math.round(u.naturalHeight*.40625),k=Math.round(n+s/2-384*.40625),v=Math.round(n+t/2-800*.40625);',
    replace:
      'let pbK=.48*s/XP.unovaleague.worldW,m=Math.round(u.naturalWidth*pbK),M=Math.round(u.naturalHeight*pbK),k=Math.round(n+s/2-688*pbK),v=Math.round(n+t/2-450*pbK);h.drawImage(u,k,v,m,M)}else{let pbK=.40625*s/pbUprightLayouts.unovaleague.worldW,m=Math.round(u.naturalWidth*pbK),M=Math.round(u.naturalHeight*pbK),k=Math.round(n+s/2-384*pbK),v=Math.round(n+t/2-800*pbK);',
  },
];
