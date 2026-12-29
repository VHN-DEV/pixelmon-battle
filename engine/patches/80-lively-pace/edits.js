// The places in the engine's bundled code that patch 80-lively-pace changes (index.js says what for). Some finds are text of patch 38's
// edits. Names are the bundle's. Each find must occur exactly once (engine/build.js).
module.exports = [
  // Its speed by its Speed stat (INa), the least one that is not slowed has, and by its size; faster in the air than on foot, by its way
  // of flying (31-flight), where the engine has one speed for both; and by its Pokédex entry (pbOwnPace).
  { find: '*pbMudSlows(a);function j_t(a)', replace: '*pbMudSlows(a)*pbOwnPace(a);function j_t(a)' },
  { find: 'F_t=.75+bee/260', replace: 'F_t=(.75+bee/260)*PB_PACE.walks' },
  { find: 'n=(s?t:Math.max(t,.85))*pbPaceOf(e.spec)', replace: 'n=(s?t:Math.max(t,PB_PACE.least*PB_PACE.walks))*pbPaceOf(e.spec)' },
  // How soon it is at full speed: led by the engine (jue), and by the player.
  { find: 'R=n.accel*(a.airborne?.8:1)*(k?v?3:1.6:1)', replace: 'R=n.accel*(e.rk?PB_PACE.starts*pbOwnPace(a):a.airborne?.8:1)*(k?v?3:1.6:1)' },
  { find: 'u=(h.accel||.1)*2.5,c=i?', replace: 'u=(h.accel||.1)*2.5*PB_PACE.starts,c=i?' },
  // On its way through Battle Royale's island, and about a free-for-all.
  { find: '*(k||w?1.6:.85)*pbPaceOf(this.spec)', replace: '*(k||w?1.6:.85)*pbPaceOf(this.spec)*PB_PACE.walks*pbOwnPace(this)' },
  { find: '*.8*pbPaceOf(this.spec))', replace: '*.8*pbPaceOf(this.spec)*PB_PACE.walks*pbOwnPace(this))' },
  // Its legs, and dust.
  { find: 'a.moveAnim(H>.25,.6+H*.8),n.trail14', replace: 'a.moveAnim(H>.25,pbLegsAt(H)),pbRunDust(e,a,H),n.trail14' },
  { find: 'e.moveAnim(x>.25,.6+x*.8)}function MIt', replace: 'e.moveAnim(x>.25,pbLegsAt(x)),pbRunDust(a,e,x)}function MIt' },
];
