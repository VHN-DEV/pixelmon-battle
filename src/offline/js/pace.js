// The battle's clock: 60 ticks a second, whatever the rate of the screen.

/** Ticks a frame plays at most: after a stall the battle goes on from where it stood, it does not leap ahead. */
const MOST_TICKS = 5;
/** This near a whole tick is one: by the browser's clock the frames of a 60 Hz screen last 16.6 or 16.7 ms, so one would play none and the next two. */
const SLACK = .03;

/** @returns {(ms: number) => number} told how long the last frame lasted, how many ticks to play in this one */
export function battleClock() {
  let owed = 0;
  return ms => {
    owed = Math.min(MOST_TICKS, owed + Math.max(0, ms) * 60 / 1000);
    const ticks = Math.floor(owed + SLACK), rest = owed - ticks;
    owed = Math.abs(rest) < SLACK ? 0 : rest;
    return ticks;
  };
}

/** A frame longer than this is slow: one of every two is missed on a 60 Hz screen. */
const SLOW_MS = 24;
/** So many more slow frames than quick ones, and it is no passing stall. */
const SLOW_FRAMES = 90;

/** @returns {(ms: number, scriptMs: number) => boolean} told how long the last frame lasted and how much of it the page's own code took: whether the device is too slow at painting pictures this fine */
export function paintingWatch() {
  let slow = 0;
  return (ms, scriptMs) => {
    slow = Math.max(0, slow + (ms > SLOW_MS && scriptMs < ms / 2 ? 1 : -1));
    return slow > SLOW_FRAMES;
  };
}
