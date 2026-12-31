// Edits of engine patch 54-mewtwo-moves (what and why: prelude.js). Each find must occur exactly once in the engine as it stands when
// the edit is applied (engine/build.js).
module.exports = [
  {
    // a rim of light (pbMtRim) is drawn in the pose of the moment
    find: 'if(this.hidden||this.skyHide)return;for(let f of this.trail)rv1(',
    replace: 'if(this.hidden||this.skyHide)return;let pbTrail=pbIsRim=>{for(let f of pbMtTrail(this,pbIsRim))rv1(',
  },
  // (the rim leans with the body in the air, patch 31; what it leaves behind stays as it was)
  { find: '1-f.t/f.life));pbLeanInto(this,e);', replace: '1-f.t/f.life))};pbTrail(!1);pbLeanInto(this,e);pbTrail(!0);' },
  {
    // $Ga, the ranked species builder: a species with looks of its own (PB_OWN_LOOKS) has them on its moves (Eee seals a move in the
    // ranked rules)
    find: 'S5e[a]&&(d.moves=d.moves.map(m=>lTt(a,m))),',
    replace:
      'S5e[a]&&(d.moves=d.moves.map(m=>lTt(a,m))),d.moves=pbWithOwnLooks(d.dex,d.moves,{seal:Eee,glow:B,beams:{make:x5,block:m5,visible:V1,touches:l5},screen:nk0,foresee:$P1,defenseRatio:SAs,clash:_0,confuse:lt,slam:D4,dust:m2,anger:nqs,vaults:pMs,sandWave:wss,trap:(b,user,target)=>HMs(b,user,target,Jze(user))}),',
  },
  {
    // next to patch 21's holder of moves, the one of this patch's new moves
    find: 'pbAddLugiaMoves(ca,{glow:B,beams:{make:x5,block:m5,visible:V1,touches:l5}});',
    replace: 'pbAddLugiaMoves(ca,{glow:B,beams:{make:x5,block:m5,visible:V1,touches:l5}});pbAddMewtwoMoves(ca,{glow:B,multiplier:(a,e)=>Io(a,e)});',
  },
  {
    // P90, why a move cannot be used now (Taunt, Torment, Encore...): Disable too
    find: 'var P90=(a,e,s)=>s.rkMax&&',
    replace: 'var P90=(a,e,s)=>pbIsDisabled(e,s)?"disable":s.rkMax&&',
  },
  {
    // mu0, which moves the computer can plan: not that one (with its others on their wait it would plan, and use, it all the same)
    find: 'return globalThis.rkItemHold?.(a,e)||a.b.surfCap15',
    replace: 'return pbIsDisabled(a,e)||globalThis.rkItemHold?.(a,e)||a.b.surfCap15',
  },
  {
    // a Pokémon called back is free of it, as of Taunt and Torment
    find: 'e.tauntYT=0,e.rkTormentUntil=0,e.encoreYT=null,',
    replace: 'e.tauntYT=0,e.rkTormentUntil=0,e.pbDisabled=null,e.encoreYT=null,',
  },
];
