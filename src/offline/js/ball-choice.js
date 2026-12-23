// The kind of Poké Ball each Pokémon comes out of (its picture: engine patch 37-send-out-show, ball-kinds.js): the one that suits it, by
// what the ball is for in the games. A Master Ball for a legendary, a Heavy Ball for a heavy one, a Dive Ball for one of the water.
// main.js names them in its teams (team.balls).
import { isLegend } from '/shared/balance.js';

const MYTHICALS = new Set([151, 251, 385, 386, 489, 490, 491, 492, 493, 494, 647, 648, 649, 719, 720, 721, 801, 802, 807, 808, 809, 893, 1025]);
const ULTRA_BEASTS = new Set([793, 794, 795, 796, 797, 798, 799, 803, 804, 805, 806]);
/** Those that evolve with a Moon Stone, and those of the moon. */
const OF_THE_MOON = new Set([29, 30, 31, 32, 33, 34, 35, 36, 39, 40, 197, 300, 301, 337, 517, 518]);
const HEALERS = new Set([113, 242, 440, 531, 594, 700]);
/** Those of the games' Safari Zones. */
const OF_THE_SAFARI = new Set([102, 103, 111, 112, 115, 123, 128, 147, 148, 203, 231, 232, 234, 241, 464]);
/** The first partners, evolved too, and Pikachu, which keep to the ball they were given in. */
const PARTNERS = [[1, 9], [25, 25], [152, 160], [252, 260], [387, 395], [495, 503], [650, 658], [722, 730], [810, 818], [906, 914]];
/** For the others, one of these by its number. */
const ORDINARY = ['poke', 'great', 'ultra', 'premier', 'luxury', 'repeat', 'timer', 'park', 'level'];

const among = (kinds, num) => kinds[num % kinds.length];

/** [ball, or balls to go round by its number; whom it suits], the first that suits is the one. */
const CHOICES = [
  ['origin', p => /(dialga|palkia)origin/i.test(p.key)],
  ['beast', p => ULTRA_BEASTS.has(p.num)],
  ['cherish', p => MYTHICALS.has(p.num)],
  ['master', isLegend],
  // old Hisui's own forms, in its balls
  ['hisuiHeavy', p => isOfHisui(p) && p.weight >= 100],
  [['hisuiPoke', 'hisuiGreat', 'hisuiUltra', 'strange'], p => isOfHisui(p) && !p.types.includes('flying')],
  ['poke', p => PARTNERS.some(([from, to]) => p.num >= from && p.num <= to)],
  ['moon', p => OF_THE_MOON.has(p.num)],
  ['heal', p => HEALERS.has(p.num)],
  ['safari', p => OF_THE_SAFARI.has(p.num)],
  [['leaden', 'gigaton'], p => p.weight >= 300 && ['rock', 'steel', 'ground'].some(type => p.types.includes(type))],
  ['heavy', p => p.weight >= 200],
  ['fast', p => p.stats?.spe >= 110],
  [['feather', 'wing', 'jet'], p => p.types.includes('flying')],   // (Hisui's, made to fly far)
  [['net', 'sport'], p => p.types.includes('bug')],
  [['dive', 'lure', 'net'], p => p.types.includes('water')],
  ['dusk', p => p.types.includes('ghost') || p.types.includes('dark')],
  ['quick', p => p.types.includes('electric')],
  [['love', 'dream'], p => p.types.includes('fairy') || p.types.includes('psychic')],
  [['friend', 'nest'], p => p.types.includes('grass')],
];

function isOfHisui(p) { return /hisui/i.test(p.key); }

/**
 * The ball that suits a Pokémon.
 * @param {{ key: string, num: number | string, types: string[], weight: number, stats: { spe: number } }} [info] its entry in the roster
 * @returns {string} a key of the engine's PB_BALL_KINDS
 */
export function ballFor(info) {
  if (!info) return 'poke';
  const mon = { ...info, num: +info.num };
  return among([CHOICES.find(([, suits]) => suits(mon))?.[0] ?? ORDINARY].flat(), mon.num);
}
