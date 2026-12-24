// Engine patch 57-elements: powder and poison gas in the air, and what fire does to them.
//
// A move that dusts its target, or gasses it (PB_DUSTS), leaves a cloud there that hangs in the air for some seconds and grows thinner. A
// flame that touches it sets all of it off at once, as in the games the Fire move of a Pokémon covered in Powder does: how much is left of
// the cloud decides how hard it goes off, and a thin one only flares up. It hurts whoever stands in it, its own side too, and is a
// fire itself: it lights grass, webs, crates and the next cloud (pbReachGround). Water and rain bring a cloud down, the wave of Surf
// swallows it, and a wind carries it off and tears it apart (wind.js). The rules are the same in every view.

/** The colours of a cloud: its haze, and the grains in it (gas has none). */
const pbDustColors = (bright, deep) => ({
  haze: [
    [0, bright, 0],
    [0.25, bright, 0.42],
    [0.7, deep, 0.27],
    [1, deep, 0],
  ],
  grains: [
    [0, bright, 0.2],
    [0.2, bright, 1],
    [0.8, deep, 0.9],
    [1, deep, 0],
  ],
});
/** The moves that leave a cloud: its name, how much (1: a dense one) and how wide it is beside the others', its colours. */
const PB_DUSTS = {
  'Sleep Powder': { name: 'POWDER', ...pbDustColors([220, 255, 244], [120, 206, 196]) },
  Spore: { name: 'SPORES', ...pbDustColors([240, 250, 180], [158, 190, 92]) },
  'Pollen Puff': { name: 'POLLEN', much: 0.6, ...pbDustColors([255, 236, 150], [222, 168, 58]) },
  'G-Max Befuddle': { name: 'POWDER', wide: 1.4, ...pbDustColors([240, 204, 255], [176, 124, 226]) },
  'Poison Gas': { name: 'GAS', isGas: true, ...pbDustColors([190, 122, 214], [104, 54, 132]) },
};

const PB_DUST = {
  /** Its half width: so much and the target's own radius, at most so wide, battle units; from above it is so flat, and it is so high. */
  radius: 24,
  widest: 58,
  flat: 0.6,
  high: 60,
  /** A dense cloud has settled after so many ticks; in rain (PB_WEATHERS.cools) so many times faster, for each 1 of that. */
  lasts: 400,
  rained: 6,
  /** What water takes out of it, for each battle unit of its reach, and a wind each tick, which carries it so far. */
  wets: 0.025,
  thins: 0.022,
  drifts: 2.6,
  /** A powder is not in the air yet if its move is broken off so soon, ticks. */
  flies: 30,
  /** One with less left than this only flares up. */
  thin: 0.25,
};
const PB_BLAST = {
  /** The fire runs through the cloud so fast, battle units a tick; after so many ticks it is felt. */
  runs: 7,
  strikes: 5,
  /** A dense cloud takes this share of the whole HP in its middle, half of that at its edge, which is so many times as far out as the
   *  cloud's; of a Fire type, whom only the blow hurts, so much of it. It throws people back and may burn them. */
  hurts: 1 / 8,
  reaches: 1.15,
  fireproof: 0.5,
  throws: 5,
  burnChance: 0.3,
};
/** The computer likes a Fire move so many times as much with its target in a dense cloud, and with itself, or its partner, in one. */
const PB_DUST_TEMPTS = { target: 1.5, own: 0.4 };

/** How far out in a cloud a spot is: 0 in its middle, 1 at its edge. */
const pbOutOfDust = (cloud, x, y) => Math.hypot(x - cloud.x, (y - cloud.y) / PB_DUST.flat) / cloud.r;
/** Whether a Pokémon is in a cloud, or no further from it than `reach` times as wide. */
const pbIsInDust = (cloud, f, reach = 1) =>
  !f.hidden && !f.fainted && !f.underground && pbOutOfDust(cloud, f.x, f.y) < reach && f.z < cloud.up + PB_DUST.high;

/** The clouds of a battle. */
class PbDust {
  /** @param {object} b the engine's battle */
  constructor(b) {
    Object.assign(this, { b, clouds: [], thrown: [] });
    b.visual({ layer: 'top', owner: 'arena', draw() {}, update: () => void this.tick() });
  }

  tick() {
    this.thrown = this.thrown.filter((toss) => !this.lands(toss));
    const settles = (1 + PB_DUST.rained * pbWeatherNow(this.b).cools) / PB_DUST.lasts;
    for (const cloud of this.clouds) {
      cloud.amount -= settles;
      this.puff(cloud);
    }
    this.clouds = this.clouds.filter(({ amount }) => amount > 0);
  }

  /** Whether a powder that was thrown is no longer on its way: it has done its work on the target, or its move is over. */
  lands(toss) {
    const { b } = this,
      { user, target, dust, at, status } = toss;
    if (b.tick <= at + 1) return false;
    toss.action ??= user.action;
    if (user.action && user.action === toss.action && target.status === status) return false;
    if (b.tick - at >= PB_DUST.flies) this.lay(target, dust);
    return true;
  }

  /** A cloud round a Pokémon; where one hangs already it grows denser. */
  lay({ x, y, z, radius, bodyH }, dust, part = 1) {
    const { wide = 1 } = dust,
      much = (dust.much ?? 1) * part,
      there = this.clouds.find((cloud) => cloud.dust === dust && pbOutOfDust(cloud, x, y) < 0.6);
    if (there) return void (there.amount = Math.min(1, there.amount + much));
    const r = Math.min(PB_DUST.widest, PB_DUST.radius + radius) * wide;
    this.clouds.push({ x, y, r, up: z + bodyH * 0.45, amount: much, dust, at: this.b.tick });
  }

  /** Whether a Pokémon is in a cloud that would go off. */
  covers(f) {
    return this.clouds.some((cloud) => cloud.amount >= PB_DUST.thin && pbIsInDust(cloud, f));
  }

  wet(x, y, radius, part) {
    for (const cloud of this.clouds)
      if (pbOutOfDust(cloud, x, y) < 1 + (radius * 0.5) / cloud.r) cloud.amount -= PB_DUST.wets * radius * part;
  }

  /** @param {(spot: { x: number, y: number }, wide?: number) => number | null} acrossAt whether a wave's front is at a spot (PbCargo) */
  wash(acrossAt) {
    for (const cloud of this.clouds) if (acrossAt(cloud) != null) cloud.amount = 0;
  }

  /** @param {PbGale} gale that has blown for t ticks */
  blow(gale, t) {
    const { strength, angle } = gale;
    for (const cloud of this.clouds) {
      if (!gale.reaches(cloud, t)) continue;
      cloud.x += Math.cos(angle) * PB_DUST.drifts * strength;
      cloud.y += Math.sin(angle) * PB_DUST.drifts * strength;
      cloud.amount -= PB_DUST.thins * strength;
    }
  }

  /** A flame at a spot, so big: the clouds it touches go off. */
  light(x, y, radius) {
    for (const cloud of [...this.clouds]) {
      if (cloud.amount <= 0 || pbOutOfDust(cloud, x, y) > 0.9 + (radius * 0.8) / cloud.r) continue;
      this.clouds.splice(this.clouds.indexOf(cloud), 1);
      const out = Math.max(1, pbOutOfDust(cloud, x, y));
      new PbBlast(this.b, cloud, { x: cloud.x + (x - cloud.x) / out, y: cloud.y + (y - cloud.y) / out });
    }
  }

  /** What is seen of a cloud: haze that rolls slowly in it, and grains that sink and glint. */
  puff(cloud) {
    const { b } = this,
      { x, y, r, up, amount, dust, at } = cloud,
      age = b.tick - at,
      chance = (k) => pbCellHash(age, Math.round(at + x), k);
    const spot = (k) => {
      const angle = 6.2832 * chance(k),
        out = 0.85 * r * Math.sqrt(chance(k + 1));
      return { x: x + Math.cos(angle) * out, y: y + Math.sin(angle) * out * PB_DUST.flat };
    };
    const drift = { pbCloud: cloud, pbDrifts: true, turb: 0.1, drag: 0.02, add: false }; // (a wind carries it: wind.js)
    if (chance(1) < 0.4 * amount + 0.05)
      b.fx.add({
        ...spot(2),
        ...drift,
        z: Math.max(2, up * (0.3 + 1.1 * chance(4))),
        vx: 0.3 * (chance(5) - 0.5),
        vy: 0,
        vz: dust.isGas ? 0.05 : -0.05,
        life: 60 + 40 * chance(6),
        size: 7,
        size1: 13 + 5 * chance(7),
        stops: dust.haze,
        shape: 'fog',
      });
    for (let n = 0; n < (dust.isGas ? 0 : 2); n++)
      if (chance(10 + n) < 0.6 * amount)
        b.fx.add({
          ...spot(12 + 2 * n),
          ...drift,
          z: up * (0.5 + 1.2 * chance(16 + n)),
          vx: 0.4 * (chance(18 + n) - 0.5),
          vy: 0,
          vz: -0.12 - 0.15 * chance(20 + n),
          life: 40 + 40 * chance(22 + n),
          size: 1 + 0.8 * chance(24 + n),
          stops: dust.grains,
          shape: 'px',
        });
  }
}

/** Its ball of fire: it swells for so many ticks, begins to burn out after so many, and is gone. */
const PB_BLAST_BALL = { swells: 8, burns: 15, life: 44 };
/** The two coolest bands of gas on fire (PB_FIRE_STYLES): it burns with a violet edge. */
const PB_GAS_EDGE = [
  [[104, 44, 150], 0.55],
  [[176, 58, 128], 0.95],
];
const PB_GAS_SMOKE = [
  [0, [120, 84, 132], 0],
  [0.3, [92, 66, 104], 0.36],
  [1, [62, 50, 72], 0],
];

/** A cloud goes off, from the spot where a flame has touched it. */
class PbBlast {
  constructor(b, cloud, from) {
    const { x, y, r, up, amount, dust } = cloud;
    Object.assign(this, { b, cloud, from, at: b.tick, isFlare: amount < PB_DUST.thin });
    for (const p of b.fx.list) if (p.pbCloud === cloud) p.life = Math.min(p.life, p.t + 5); // (what hung there burns)
    b.sfx('flame_start', 0.6, x, 1.1);
    b.visual({
      layer: 'top',
      owner: 'arena',
      life: PB_BLAST_BALL.life,
      draw: (ctx) => void (b.pbIs3DView || this.draw(ctx)),
      update: () => void this.tick(),
    });
    if (this.isFlare) return;
    b.fx.add({
      x,
      y,
      life: 18,
      size: r * 0.4,
      size1: r * 1.5,
      stops: PB_EMBER,
      shape: 'ring',
      layer: 'ground',
      width: 3,
      add: true,
      squash: 0.6,
    });
    b.sfx('explosion', 0.45 + 0.5 * amount, x, dust.isGas ? 0.85 : 1.1);
    b.text(x, y - up - 0.7 * r - 26, `THE ${dust.name} EXPLODED!`, { kind: 'status', color: '#ffb070', life: 70 });
  }

  tick() {
    const { b, at, cloud } = this,
      age = b.tick - at,
      { x, y, r, up, dust } = cloud,
      spot = (k) => {
        const angle = 6.2832 * pbCellHash(age, at, k),
          out = 0.8 * r * Math.sqrt(pbCellHash(age, at, k + 1));
        return { x: x + Math.cos(angle) * out, y: y + Math.sin(angle) * out * PB_DUST.flat };
      };
    if (age === PB_BLAST.strikes && !this.isFlare) this.strike();
    if (b.pbIs3DView && age < (this.isFlare ? 2 : 10))
      for (const k of [1, 3, 5]) {
        const ball = { ...spot(k), z: up * (0.4 + pbCellHash(age, at, k + 9)), vz: 0.5, drag: 0.03, stops: PB_EMBER, add: false };
        b.fx.add({ ...ball, life: 22 + 2 * k, size: 0.2 * r, size1: 0.42 * r, shape: 'soft' });
        b.fx.add({ ...ball, life: 14, size: 0.3 * r, size1: 0.1 * r, shape: 'glow' });
      }
    if (age >= PB_BLAST.strikes && age < 24) pbCratePuff(b, spot(20), age, PB_EMBER, up);
    if (age >= PB_BLAST_BALL.burns && age % 2) pbCratePuff(b, spot(30), age, dust.isGas ? PB_GAS_SMOKE : PB_SMOKE, up + 0.3 * r);
  }

  /** It is felt: by whoever stands in it, and on the floor. */
  strike() {
    const { b, cloud, from } = this,
      { x, y, r, amount } = cloud,
      { hurts, reaches, fireproof, throws, burnChance } = PB_BLAST;
    for (const f of b.fighters) {
      if (!f || !pbIsInDust(cloud, f, reaches)) continue;
      const near = amount * (1 - (0.5 * pbOutOfDust(cloud, f.x, f.y)) / reaches),
        isFire = f.types.includes('fire'),
        away = Math.atan2(f.y - from.y, f.x - from.x),
        push = throws * near * Math.min(1, 16 / f.radius); // (a giant hardly moves)
      f.kvx += Math.cos(away) * push;
      f.kvy += Math.sin(away) * push;
      f.stagger = Math.max(f.stagger || 0, 14);
      b.chip(f, Math.max(1, Math.round(f.maxHp * hurts * near * (isFire ? fireproof : 1))));
      if (!isFire && !f.status && b.rng.chance(burnChance * near)) b.applyStatus(b, f, 'brn');
    }
    b.shakeAdd(0.6 * amount);
    b.decals.blob(x, y, r * 0.7, [18, 14, 12], 0.3 * amount, 0.3, 0.55);
    pbReachGround(b, x, y, r, 'fire', amount);
  }

  /** One ball of fire, from where the flame touched the cloud to all of it: it billows, rises and tears apart. */
  draw(ctx) {
    const { b, at, cloud, from } = this,
      { r, up, amount, dust } = cloud,
      { swells, burns, life } = PB_BLAST_BALL,
      age = b.tick - at,
      grown = 1 - (1 - Math.min(1, (age + 1) / swells)) ** 3,
      wide = r * (this.isFlare ? 0.34 : 0.7 + 0.3 * amount) * (0.15 + 0.85 * grown),
      high = wide * 0.8,
      flash = this.isFlare ? 0 : Math.max(0, 1 - age / 9),
      cooled = 1 - 0.5 * Math.min(1, age / 15),
      x = pbLmLerp(from.x, cloud.x, grown),
      y = pbLmLerp(from.y, cloud.y, grown) - 0.8 * up - 0.35 * age;
    B(ctx, x, y, wide * 2.4, [255, 190, 100], 0.6 * amount * Math.max(flash, 1 - age / life));
    const heatAt = (dx, dy) => {
      const off = dy / (dy < 0 ? high * 1.15 : high),
        billow = pbFireNoise(dx / 11 + at, dy / 11 + age / 12) - 0.5,
        heat = 1 - Math.sqrt((dx / wide) ** 2 + off * off) + 0.6 * billow;
      if (heat < 0) return heat * (dy > 0 ? 3 : 1.3); // (it licks upwards, not down)
      return (1 - (1 - heat) ** 2) * cooled + 0.5 * billow + 0.5 * flash;
    };
    const out = Math.max(0, (age - burns) / (life - burns)),
      styles = dust.isGas ? [...PB_GAS_EDGE, ...PB_FIRE_STYLES.slice(2)] : PB_FIRE_STYLES;
    pbDrawFire(ctx, x, y, heatAt, wide * 1.5, b.tick, PB_FIRE_UP, wide * 0.06, out, styles);
  }
}

const pbDustOf = (b) => (b.pbDust ||= new PbDust(b));

/** A Pokémon begins a move (the engine's callout): one that only dusts its target, without a blow, will leave a cloud. */
function pbThrowDust(b, user, move) {
  const dust = PB_DUSTS[move?.name],
    target = user.opp;
  if (dust && !move.power && target) pbDustOf(b).thrown.push({ user, target, dust, at: b.tick, status: target.status });
}

/** A move strikes a Pokémon (pbStrikeGround): one that bursts into dust leaves it round there. */
function pbShedDust(b, target, { name, power }, part) {
  if (power && PB_DUSTS[name]) pbDustOf(b).lay(target, PB_DUSTS[name], part);
}

/** How many times as much the computer likes a move for the clouds that hang there. */
function pbDustTempts(user, target, { type }) {
  const { pbDust: dust, fighters } = user.b;
  if (type !== 'fire' || !dust) return 1;
  if (fighters.some((f) => f && f.side === user.side && dust.covers(f))) return PB_DUST_TEMPTS.own;
  return dust.covers(target) ? PB_DUST_TEMPTS.target : 1;
}
