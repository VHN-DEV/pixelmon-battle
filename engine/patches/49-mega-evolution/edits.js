// Edits of engine patch 49-mega-evolution (prelude.js says what it draws). Each find must occur exactly once in the engine as patches
// 01-48 leave it (engine/build.js).
module.exports = [
  {
    // The engine's Mega sequence: ranked battles play the anime's, and Primal Reversion's own (primal.js); a story's scenes keep the
    // engine's. `into`: the form's spec, for one the engine has no stone for (pbMegaEvolveInto).
    find: 'function*Iz(a,e,s,t={}){',
    replace:
      'function*Iz(a,e,s,t={}){let pbForm=t.into||a.speciesTable[s.spec.mega];if(a.rk)return yield*(/^PRIMAL /.test(pbForm.name)?pbPrimalReversion:pbMegaEvolution)(a,e,s,pbForm,{glow:B,middle:O,callOut:Vg5,settle:y6s,drawSprite:cn,spriteNow:io});',
  },
  {
    // One that faints in the middle of it is seen again, in its own size and colours.
    find: 's.fainted){s.megaing=!1,a.cinematic=!1,a.camFocus===s&&',
    replace:
      's.fainted){s.megaing=!1,s.alpha=s.sx=s.sy=1,s.megaGlow=0,a.camWide?.owner===s&&(a.camWide=null),a.cinematic=!1,a.camFocus===s&&',
  },
  {
    // The page's Mega forms (Rayquaza's by Dragon Ascent, Mega Mewtwo Y, ...): the same sequence, run as the engine runs its own. False
    // while a trainer is busy: ask again.
    find: 'export{Z0e as ARENAS,',
    replace:
      'function pbMegaEvolveInto(a,s,form){let e=a.teams.find(t=>a.fighters[t.fi??t.side]===s);return!e||e.ctl||pbMegaWaits(a,e)?!1:(e.ctl=Di5(a,e,s,Iz(a,e,s,{into:form})),!0)}export{pbMegaEvolveInto as megaEvolveInto,Z0e as ARENAS,',
  },
  // When it may begin, the player's and the computer's (pbMegaWaits)
  { find: 'let e=s=>a.teams.some(t=>t.ctl&&t!==s);', replace: 'let e=s=>pbMegaWaits(a,s);' },
  {
    find: '!a.teams.some(i=>i.ctl&&i!==e)){pbPickForm(a,l,t,t.opp),l.done=!0,e.ctl=',
    replace: '!pbMegaWaits(a,e)&&pbPickForm(a,l,t,t.opp,s)){l.done=!0,e.ctl=',
  },
  {
    // The camera's close-up (b.pbMegaShot): only the Pokémon has to stay in the frame while it Mega Evolves, its trainer comes in as
    // one who is acting (pbCameraExtras, patch 26). `megaing`: over at once when the sequence is cut short.
    find: 'h=this.fighters.filter(o).map(E=>this.box12(E));if(this.teams&&!this.over&&!this.pbSmartCam)',
    replace:
      'h=(this.pbMegaShot?.f.megaing?[this.pbMegaShot.f]:this.fighters).filter(o).map(E=>this.box12(E));if(this.teams&&!this.over&&!this.pbSmartCam)',
  },
  {
    find: 'this.camWide&&!this.over&&c.push(r(this.camWide));',
    replace:
      'this.pbMegaShot?.leaving&&c.push(...this.fighters.filter(o).map(E=>this.box12(E)));this.camWide&&!this.over&&c.push(r(this.camWide));',
  },
  {
    // A Pokémon's frame in one colour (cn) is made on a canvas all share: what a wider one left just past this one's edge showed as a
    // thin line beside it (Mega Charizard X, after Charizard).
    find: 'f=h.getContext("2d");if(f.clearRect(0,0,o.w,o.h),f.globalCompositeOperation="source-over",f.drawImage(o.sheet,e.i*o.w,r*o.h',
    replace:
      'f=h.getContext("2d");if(f.clearRect(0,0,o.w+1,o.h+1),f.globalCompositeOperation="source-over",f.drawImage(o.sheet,e.i*o.w,r*o.h',
  },
];
