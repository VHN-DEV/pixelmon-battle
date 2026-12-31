// Terapagos (Scarlet / Violet: The Indigo Disk) in battle. Its form changes are main.js's signature mechanic (SIGS.terapagos: Tera
// Shift turns it Terastal as it comes out, Terastallize on a press turns it Stellar); this module runs what those forms do:
//  - Tera Shell (Terastal Form): at full HP every hit on it lands as not very effective;
//  - Stellar Form: its moves hit 20% harder (Teraform Zero is the engine's: patch 107-more-abilities).
// Used by main.js: installTera (wraps b.hit; its tick every frame).

const TERASTAL_DEX = '1024-0001', STELLAR_DEX = '1024-0002';
/** How much harder a Stellar Terapagos's moves hit: its attacking stat counts this much more. */
const STELLAR_POWER = 1.2;
const NOT_VERY_EFFECTIVE = 0.5;
const STAR_COLOURS = [[255, 120, 150], [255, 220, 90], [110, 210, 255], [170, 120, 255], [255, 255, 255]];

/** The info panel's line for Terapagos. */
export const TERA_DESC = 'Tera Shift: vừa ra sân Terapagos hoá dạng Terastal. Tera Shell: còn đầy máu thì mọi đòn đánh vào chỉ như đòn yếu hệ. Nút Terastallize (một lần mỗi trận): hoá dạng Stellar (HP 160, SpA 130), mọi chiêu mạnh hơn 20%, và Teraform Zero xoá thời tiết, địa hình trên sân.';

/**
 * Runs Tera Shell, the Stellar boost and Teraform Zero in one battle.
 * @param {object} b the engine's battle
 * @returns {{ tick: () => void }} tick: once per engine tick
 */
export function installTera(b) {
  const told = new WeakMap();      // attacker → the move use Tera Shell was told for

  function tick() {
    for (const f of b.fighters) {
      if (f?.spec?.dex !== STELLAR_DEX || f.hidden || f.fainted) continue;
      if (b.tick % 5 === 0) sparkle(f);
    }
  }

  function sparkle(f) {
    const a = Math.random() * Math.PI * 2, r = (f.bodyH || 30) * .6, c = STAR_COLOURS[Math.floor(Math.random() * STAR_COLOURS.length)];
    b.fx?.add({ x: f.x + Math.cos(a) * r, y: f.y - (f.bodyH || 30) * .5 + Math.sin(a) * r * .6, vx: 0, vy: -.4, life: 26, size: 3.5, size1: 1, stops: [[0, c, 1], [1, c, 0]], shape: 'star', glow: 2, add: true });
  }

  const hit = b.hit;
  b.hit = (attacker, target, move, opts) => {
    if (!move || !target || !(move.power > 0)) return hit.call(b, attacker, target, move, opts);
    const undo = [];
    const scale = (f, stat, k) => { f.st[stat] *= k; undo.push(() => { f.st[stat] /= k; }); };
    if (attacker?.spec?.dex === STELLAR_DEX && (move.cat === 'phys' || move.cat === 'spec')) scale(attacker, move.cat === 'phys' ? 'atk' : 'spa', STELLAR_POWER);
    const shell = target.spec?.dex === TERASTAL_DEX && target.hp >= target.maxHp ? b.typeEff(move.type, target.types) / NOT_VERY_EFFECTIVE : 0;
    if (shell > 1) {   // (Tera Shell: worked out as not very effective, through its defense)
      scale(target, move.cat === 'phys' ? 'def' : 'spd', shell);
      if (!attacker?.action || told.get(attacker) !== attacker.action) {
        if (attacker?.action) told.set(attacker, attacker.action);
        b.text?.(target.x, target.y - (target.bodyH || 30) - 20, 'TERA SHELL!', { kind: 'status', color: '#9ae8ff', life: 60 });
      }
    }
    try { return hit.call(b, attacker, target, move, opts); } finally { undo.forEach(f => f()); }
  };

  return { tick };
}
