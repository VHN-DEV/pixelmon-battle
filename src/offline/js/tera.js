// The Terastal phenomenon in battle: Terapagos (Scarlet / Violet: The Indigo Disk) and Ogerpon (The Teal Mask), the two that take another
// form by it. The form changes are main.js's signature mechanics (SIGS.terapagos: Tera Shift turns it Terastal as it comes out,
// Terastallize on a press turns it Stellar; SIGS.ogerpon: Terastallize); this module runs what those forms do:
//  - Tera Shell (Terastal Form): at full HP every hit on it lands as not very effective;
//  - Stellar Form: its moves hit 20% harder (Teraform Zero is the engine's: patch 107-more-abilities);
//  - Ogerpon: it is of its mask's type alone, moves of that type count double, its Grass moves as before, and Embody Aspect raises a stat.
// Used by main.js: installTera (wraps b.hit; its tick every frame).

const TERASTAL_DEX = '1024-0001', STELLAR_DEX = '1024-0002';
/** How much harder a Stellar Terapagos's moves hit: its attacking stat counts this much more. */
const STELLAR_POWER = 1.2;
const NOT_VERY_EFFECTIVE = 0.5;
/** Terastallized Ogerpon, by its sprite id: its mask's type, the stat Embody Aspect raises (and its name), the colours round it. */
const OGERPON_MASKS = {
  '1017-0008': { type: 'grass', stat: 'spe', told: 'SPEED', colours: [[110, 220, 120], [190, 255, 170], [255, 255, 255]] },
  '1017-0009': { type: 'water', stat: 'spd', told: 'SP. DEF', colours: [[80, 160, 255], [150, 230, 255], [255, 255, 255]] },
  '1017-0010': { type: 'fire', stat: 'atk', told: 'ATTACK', colours: [[255, 110, 60], [255, 220, 110], [255, 255, 255]] },
  '1017-0011': { type: 'rock', stat: 'def', told: 'DEFENSE', colours: [[190, 180, 150], [110, 200, 240], [255, 255, 255]] },
};
/** The engine counts a move of its user's own type this many times; in the games, one of its Tera Type twice when it was its own before. */
const OWN_TYPE = 1.5, TERA_TYPE = 2;
const STAR_COLOURS = [[255, 120, 150], [255, 220, 90], [110, 210, 255], [170, 120, 255], [255, 255, 255]];

/** The info panel's line for Terapagos. */
export const TERA_DESC = 'Tera Shift: vừa ra sân Terapagos hoá dạng Terastal. Tera Shell: còn đầy máu thì mọi đòn đánh vào chỉ như đòn yếu hệ. Nút Terastallize (một lần mỗi trận): hoá dạng Stellar (HP 160, SpA 130), mọi chiêu mạnh hơn 20%, và Teraform Zero xoá thời tiết, địa hình trên sân.';
/** The info panel's line for Ogerpon. */
export const OGERPON_TERA_DESC = 'Terastallize (một lần mỗi trận, giữ đến hết trận): chiếc mặt nạ Ogerpon đang đeo phóng to và sáng bừng, nó chỉ còn mang hệ của mặt nạ (Teal: Grass, Wellspring: Water, Hearthflame: Fire, Cornerstone: Rock) như trong The Teal Mask. Chiêu hệ đó mạnh gấp đôi thay vì gấp rưỡi, chiêu hệ Grass vẫn mạnh như cũ. Embody Aspect: lúc đó và mỗi lần ra sân lại, một chỉ số tăng một bậc theo mặt nạ: Speed, Sp. Def, Attack hoặc Defense.';

/** A Terastallized Ogerpon's spec, of its mask's type alone. */
export const ogerponTeraSpec = spec => ({ ...spec, types: [OGERPON_MASKS[spec.dex].type] });

/**
 * Runs Tera Shell, the Stellar boost, and what Terastallizing gives Ogerpon in one battle.
 * @param {object} b the engine's battle
 * @returns {{ tick: () => void }} tick: once per engine tick
 */
export function installTera(b) {
  const told = new WeakMap();      // attacker → the move use Tera Shell was told for

  const embodied = new Set();      // the Ogerpon out now whose stat Embody Aspect has raised

  function tick() {
    for (const f of embodied) if (!b.fighters.includes(f) || f.hidden || f.fainted) embodied.delete(f);
    for (const f of b.fighters) {
      const mask = OGERPON_MASKS[f?.spec?.dex];
      if (!mask && f?.spec?.dex !== STELLAR_DEX || f.hidden || f.fainted) continue;
      if (b.tick % 5 === 0) sparkle(f, mask?.colours || STAR_COLOURS);
      if (mask && !f.megaing && !embodied.has(f)) embodyAspect(f, mask);
    }
  }

  function embodyAspect(f, { stat, told }) {
    embodied.add(f);
    b.changeStage(f, stat, 1);
    b.text?.(f.x, f.y - (f.bodyH || 30) - 14, `EMBODY ASPECT! ${told} ROSE!`, { kind: 'status', color: '#b8ffd0', life: 80 });
  }

  function sparkle(f, colours) {
    const a = Math.random() * Math.PI * 2, r = (f.bodyH || 30) * .6, c = colours[Math.floor(Math.random() * colours.length)];
    b.fx?.add({ x: f.x + Math.cos(a) * r, y: f.y - (f.bodyH || 30) * .5 + Math.sin(a) * r * .6, vx: 0, vy: -.4, life: 26, size: 3.5, size1: 1, stops: [[0, c, 1], [1, c, 0]], shape: 'star', glow: 2, add: true });
  }

  const hit = b.hit;
  b.hit = (attacker, target, move, opts) => {
    if (!move || !target || !(move.power > 0)) return hit.call(b, attacker, target, move, opts);
    const undo = [];
    const scale = (f, stat, k) => { f.st[stat] *= k; undo.push(() => { f.st[stat] /= k; }); };
    const mask = OGERPON_MASKS[attacker?.spec?.dex], power = attacker?.spec?.dex === STELLAR_DEX ? STELLAR_POWER
      : mask?.type === move.type ? TERA_TYPE / OWN_TYPE : mask && move.type === 'grass' ? OWN_TYPE : 1;
    if (power !== 1 && (move.cat === 'phys' || move.cat === 'spec')) scale(attacker, move.cat === 'phys' ? 'atk' : 'spa', power);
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
