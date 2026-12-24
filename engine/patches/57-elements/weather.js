// Engine patch 57-elements: what the weather does to the water, the mud and the fires on the floor (the engine's own weather, and that of
// src/offline/js/weather.js: harsh sunlight, rain, a sandstorm, hail).
//
// In the rain nothing dries and what burns goes out, a small fire first; the sun dries it all sooner and lets grass and wood catch fire
// easily; in hail the puddles freeze (patch 09's PbFlood) and mud grows hard. A sandstorm does nothing to them. A lake is too much
// water for either. The rules are the same in every view.

/** How fast puddles, and ice, go (water) and wet ground dries (soil), beside no weather; how many times as much fire it takes to light
 *  something, and as long grass burns; what it brings to a fire each tick, as a move's water does (PB_BLAZE.drinks). */
const PB_NO_WEATHER = { water: 1, soil: 1, lights: 1, burns: 1, cools: 0 };
const PB_WEATHERS = {
  sun: { water: 3, soil: 3, lights: 0.6, burns: 1.4, cools: 0 },
  rain: { water: 0, soil: 0, lights: 2, burns: 1, cools: 0.35 },
  hail: { water: 0, soil: 4, lights: 1.5, burns: 1, cools: 0.13 },
};

/** The weather now, or null: the engine keeps it in b.rk.weather, Doubles in b.weather14. */
const pbWeatherOf = (b) => (b.rk?.weather?.until > b.tick ? b.rk.weather.kind : b.weather14?.until > b.tick ? b.weather14.kind : null);
const pbWeatherNow = (b) => PB_WEATHERS[pbWeatherOf(b)] || PB_NO_WEATHER;

/** How long a small pool lasts that a splash leaves now (the engine's xg), instead of so many ticks. */
const pbPoolLasts = (b, ticks) => ticks * ({ sun: 0.5, rain: 2 }[pbWeatherOf(b)] || 1);

/** Tells how much longer, or less long, something has had to dry than the ticks say. */
class PbDryClock {
  /**
   * @param {object} b the engine's battle
   * @param {'water' | 'soil'} what
   */
  constructor(b, what) {
    Object.assign(this, { b, what, from: b.tick, held: [0], hasTurned: false });
  }

  /** The ticks the weather has held the drying up by since `from`, one entry for each since then; below 0: hurried on. */
  read() {
    const { b, what, from, held } = this;
    const each = 1 - pbWeatherNow(b)[what];
    while (held.length <= b.tick - from) held.push(held[held.length - 1] + each);
    this.hasTurned ||= held[held.length - 1] !== 0;
    return held;
  }

  /** Those since a tick. */
  since(tick) {
    const held = this.read(),
      last = held.length - 1;
    return held[last] - (held[Math.min(tick - this.from, last)] || 0);
  }
}
