// Ranked ladder. Points (pts) climb through the tiers, 4 ranks each (RANK_FLOORS), up to Master Ball at MASTER points.
// From there the player has an Elo (pts + 400) and the top share of Masters are Champions. Masters lose some Elo each day
// at 09:00 UTC unless they play. Seasons run by calendar month.

const TIERS = ['Beginner', 'Poké Ball', 'Great Ball', 'Ultra Ball', 'Master Ball', 'Champion'],
  RANK_FLOORS = [
    [0, 15, 35, 60],
    [90, 120, 150, 185],
    [220, 260, 300, 345],
    [390, 440, 490, 545],
  ],
  MASTER = 600,
  CHAMPION_SHARE = 0.05,
  CHAMPION_MIN = 3,
  // how many Masters are Champions: 5% of them, at least 3
  championCount = (masters) => (masters > 0 ? Math.min(masters, Math.max(CHAMPION_MIN, Math.ceil(masters * CHAMPION_SHARE))) : 0),
  MASTER_DOWN_MS = 18e4;
/**
 * Whether two queued players' tiers may meet: within maxGap tiers on the same side of Master; across it, a Master meets only an
 * Ultra Ball player, once the Master has waited masterWaitMs.
 */
function queueTiersFit(tierA, tierB, waitedA = 0, waitedB = 0, maxGap = 1, masterWaitMs = MASTER_DOWN_MS) {
  if (tierA >= 4 == tierB >= 4) return Math.abs(tierA - tierB) <= maxGap;
  const [masterWaited, otherTier] = tierA >= 4 ? [waitedA, tierB] : [waitedB, tierA];
  return otherTier === 3 && masterWaited >= masterWaitMs;
}
// below Master: points for a win (more on a streak), against a bot, and lost per loss in each tier
const WIN = 10,
  BOT_WIN = 5,
  STREAK_BONUS = [0, 0, 3, 6, 9, 12],
  LOSS = [0, 5, 5, 7],
  ELO_OFFSET = 400,
  ELO_FLOOR = 1e3,
  eloOf = (pts) => Math.max(ELO_FLOOR, Math.round(pts) + ELO_OFFSET),
  ptsOfElo = (elo) => Math.max(ELO_FLOOR, Math.round(elo)) - ELO_OFFSET,
  eloExpect = (elo, oppElo) => 1 / (1 + 10 ** ((oppElo - elo) / 400));
/** The Elo K factor: large near the floor for wins, small for losses, then 50 and 40 higher up. */
function eloK(elo, won) {
  if (elo >= 1300) return 40;
  if (elo >= 1100) return 50;
  const hundredsUp = Math.max(0, elo - ELO_FLOOR) / 100;
  return won ? 80 - 30 * hundredsUp : 20 + 30 * hundredsUp;
}
// "Elo 1234" for a Master (not in royale), else "123 pts"
const ptsText = (pts = 0, format = '') => (pts >= MASTER && format !== 'royale' ? `Elo ${eloOf(pts)}` : `${pts} pts`);
// polyfills for older browsers
(Array.prototype.findLastIndex ||
  Object.defineProperty(Array.prototype, 'findLastIndex', {
    value(callback, thisArg) {
      for (let index = this.length - 1; index >= 0; index--) if (callback.call(thisArg, this[index], index, this)) return index;
      return -1;
    },
    configurable: true,
    writable: true,
  }),
  Array.prototype.findLast ||
    Object.defineProperty(Array.prototype, 'findLast', {
      value(callback, thisArg) {
        const index = this.findLastIndex(callback, thisArg);
        return index < 0 ? void 0 : this[index];
      },
      configurable: true,
      writable: true,
    }));
/** The tier and rank of a number of points, with the floor and the bounds of that rank. */
function rankOf(pts = 0, isChampion = false) {
  if (pts >= MASTER)
    return {
      tier: isChampion ? 'Champion' : 'Master Ball',
      rank: null,
      name: isChampion ? 'Champion' : 'Master Ball',
      floor: MASTER,
      lo: MASTER,
      hi: null,
      next: isChampion ? null : 'Champion',
    };
  const tier = RANK_FLOORS.findLastIndex((floors) => pts >= floors[0]),
    tierFloors = RANK_FLOORS[tier],
    step = tierFloors.findLastIndex((floor) => pts >= floor),
    hi = step < 3 ? tierFloors[step + 1] : (RANK_FLOORS[tier + 1]?.[0] ?? MASTER),
    name = `${TIERS[tier]} ${4 - step}`,
    next = step < 3 ? `${TIERS[tier]} ${3 - step}` : tier < 3 ? `${TIERS[tier + 1]} 4` : 'Master Ball';
  return {
    tier: TIERS[tier],
    rank: 4 - step,
    name: name,
    floor: tierFloors[0],
    lo: tierFloors[step],
    hi: hi,
    next: next,
  };
}
// tier index 0–4 (4: Master and above)
const tierOf = (pts) => (pts >= MASTER ? 4 : RANK_FLOORS.findLastIndex((floors) => pts >= floors[0])),
  // the bounds of a Master's Elo change, unless the server gives a hidden expectation
  WIN_MIN = 5,
  WIN_MAX = 30,
  LOSS_MIN = 2,
  LOSS_MAX = 20,
  hiddenExpect = (elo, oppElo) => 1 / (1 + 10 ** ((oppElo - elo) / 400));
/**
 * The new points after a game. Below Master: win points plus the streak bonus (BOT_WIN against a bot), loss points never below
 * the tier's floor. Master: Elo against the opponent's Elo (or the server's expectation), nothing against a bot.
 */
function score({ pts = 0, streak = 0 } = {}, won, vsBot, { opp: oppElo = ELO_FLOOR, expect: expected = null } = {}) {
  const tier = tierOf(pts);
  if (tier >= 4) {
    if (vsBot)
      return {
        pts: pts,
        streak: won ? streak : 0,
        delta: 0,
        bonus: 0,
      };
    const elo = eloOf(pts),
      opponent = Number.isFinite(oppElo) ? oppElo : ELO_FLOOR,
      expectation = Number.isFinite(expected) ? expected : eloExpect(elo, opponent),
      change = Math.round(eloK(elo, won) * ((won ? 1 : 0) - expectation)),
      clamped = !Number.isFinite(expected),
      eloDelta = won
        ? clamped
          ? Math.min(WIN_MAX, Math.max(WIN_MIN, change))
          : Math.max(1, change)
        : clamped
          ? Math.max(-LOSS_MAX, Math.min(-LOSS_MIN, change))
          : Math.min(-1, change),
      newPts = ptsOfElo(elo + eloDelta);
    return {
      pts: newPts,
      streak: won ? streak + 1 : 0,
      delta: newPts - pts,
      bonus: 0,
    };
  }
  if (won && vsBot) {
    const newPts = Math.min(MASTER, pts + BOT_WIN);
    return {
      pts: newPts,
      streak: streak,
      delta: newPts - pts,
      bonus: 0,
    };
  }
  if (won) {
    const newStreak = streak + 1,
      bonus = STREAK_BONUS[Math.min(newStreak, 5)],
      newPts = Math.min(MASTER, pts + WIN + bonus);
    return {
      pts: newPts,
      streak: newStreak,
      delta: newPts - pts,
      bonus: Math.max(0, Math.min(bonus, newPts - pts - WIN)),
    };
  }
  const newPts = Math.max(RANK_FLOORS[tier][0], pts - LOSS[tier]);
  return {
    pts: newPts,
    streak: 0,
    delta: newPts - pts,
    bonus: 0,
  };
}
// daily decay of Masters: nothing after more than 5 games that day, less for players who played at all
const DECAY_HOUR = 9,
  DAY_MS = 864e5,
  lastDecayTime = (time) => {
    const date = new Date(time),
      decayToday = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), DECAY_HOUR);
    return decayToday > time ? decayToday - DAY_MS : decayToday;
  },
  decayFor = (elo, games) =>
    games > 5 ? 0 : games > 0 ? Math.max(0, Math.floor((elo - 1500) / 100)) : Math.max(0, Math.floor((elo - 1400) / 50));
/** Applies the decay owed since the last one to a record, and returns the points lost. */
function decay(record, now = Date.now()) {
  if (!record || record.pts < MASTER) return 0;
  if (record.decayAt == null) return ((record.decayAt = lastDecayTime(now)), (record.day = record.day || 0), 0);
  let lost = 0;
  for (let at = record.decayAt + DAY_MS; at <= now; at += DAY_MS) {
    const loss = decayFor(eloOf(record.pts), record.day || 0);
    (loss && ((record.pts = Math.max(MASTER, record.pts - loss)), (lost += loss)), (record.day = 0), (record.decayAt = at));
  }
  return lost;
}
/** Counts a game played today, for the decay. */
function countGame(record, now = Date.now()) {
  !record ||
    record.pts < MASTER ||
    (record.decayAt == null && ((record.decayAt = lastDecayTime(now)), (record.day = 0)), (record.day = (record.day || 0) + 1));
}
// royale points by placement: the winner, then the top 6%, 12%, 25% and 50% of the players
const ROYALE_PLACE = [
    [0.06, 20],
    [0.12, 14],
    [0.25, 9],
    [0.5, 4],
  ],
  ROYALE_WIN = 30,
  ROYALE_KO = 3;
/** The new points after a royale: placement and KO points minus the tier's entry cost, never below the tier's floor. */
function royaleScore({ pts = 0, streak = 0 } = {}, place, players, kos = 0) {
  const tier = tierOf(pts),
    share = place / Math.max(1, players),
    placePts = place === 1 ? ROYALE_WIN : (ROYALE_PLACE.find(([cutoff]) => share <= cutoff)?.[1] ?? 0),
    koPts = ROYALE_KO * kos,
    entry = LOSS[tier],
    floor = tier >= 4 ? MASTER : RANK_FLOORS[tier][0],
    newPts = Math.max(floor, pts + placePts + koPts - entry);
  return {
    pts: newPts,
    streak: place === 1 ? streak + 1 : 0,
    delta: newPts - pts,
    bonus: 0,
    placePts: placePts,
    koPts: koPts,
    entry: entry,
  };
}
// seasons are calendar months in UTC, 'YYYY-MM'
const FIRST_SEASON = '2026-11',
  seasonOf = (time = Date.now()) => {
    const date = new Date(time),
      season = `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
    return season < FIRST_SEASON ? FIRST_SEASON : season;
  },
  seasonName = (season) =>
    new Date(`${season}-01T00:00:00Z`).toLocaleDateString('en', {
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    }),
  seasonEnds = (season) => {
    const [year, month] = season.split('-').map(Number);
    return Date.UTC(year, month, 1);
  },
  // the starting points that match an Elo, kept below Master
  placement = (elo) => Math.max(0, Math.min(MASTER - 20, Math.round((elo - 1400) * 1.5)));
export {
  BOT_WIN,
  CHAMPION_MIN,
  CHAMPION_SHARE,
  DAY_MS,
  DECAY_HOUR,
  ELO_FLOOR,
  ELO_OFFSET,
  FIRST_SEASON,
  LOSS_MAX,
  LOSS_MIN,
  MASTER,
  MASTER_DOWN_MS,
  ROYALE_KO,
  ROYALE_PLACE,
  ROYALE_WIN,
  TIERS,
  WIN,
  WIN_MAX,
  WIN_MIN,
  championCount,
  countGame,
  decay,
  decayFor,
  eloExpect,
  eloK,
  eloOf,
  hiddenExpect,
  lastDecayTime,
  placement,
  ptsOfElo,
  ptsText,
  queueTiersFit,
  rankOf,
  royaleScore,
  score,
  seasonEnds,
  seasonName,
  seasonOf,
};
