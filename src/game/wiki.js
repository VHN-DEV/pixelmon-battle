// The Guide window: tabs on ranks, win streaks, mastery, stars, status effects and battle rules. The rank numbers come from
// ranks.js and cosmetics.js; the battle numbers are in RULES.

import { rankOf, score, MASTER, CHAMPION_SHARE, CHAMPION_MIN, TIERS, ELO_FLOOR, eloK } from './ranks.js';
import { MASTERY, WIN_STARS, ROAD, KINDS } from './cosmetics.js';
// the battle numbers the guide quotes (seconds and percentages)
const RULES = {
    timeLimit: {
      3: 240,
      6: 420,
    },
    sdFrom: 0.75,
    sdMax: 4,
    switchWait: 10,
    minIn: 4,
    guardWindow: 0.5,
    guardCut: 65,
    guardWait: 3,
    autoGuard: 30,
    dodgeWait: 1.5,
    sleep: [2.5, 5],
    confuse: [2.5, 5],
    confuseHit: '1 in 3',
    freeze: 1.7,
    freezeImmune: 3,
    parSpeed: 55,
    parFail: 22,
    parStop: 0.67,
    flinch: 0.4,
    burn: '1/16',
    poison: '1/10',
    toxic: '1/16, 2/16, 3/16',
    chipEvery: 3,
    burnCap: 25,
    poisonCap: 50,
    ffaSeconds: 300,
    ffaPts: {
      ko: 20,
      assist: 10,
      standing: 5,
      last: 25,
      second: 10,
    },
    ffaShield: 2,
    ffaAssist: 20,
  },
  // the titles that come with star totals
  TITLES = [
    [5, 'Rookie'],
    [25, 'Challenger'],
    [75, 'Ace Trainer'],
    [150, 'Veteran'],
    [300, 'Elite'],
    [600, 'Legend'],
  ],
  // DOM helpers: an element, a list item, bold text, a table, a time range
  el = (tag, className, text) => {
    const node = document.createElement(tag);
    return (className && (node.className = className), text != null && (node.textContent = text), node);
  },
  item = (...parts) => {
    const li = el('li');
    for (const part of parts) li.append(part);
    return li;
  },
  bold = (text) => el('b', '', text),
  makeTable = (headers, rows) => {
    const table = el('table', 'wikitable'),
      head = el('tr');
    for (const header of headers) head.append(el('th', '', header));
    table.append(head);
    for (const row of rows) {
      const tr = el('tr');
      for (const cell of row) tr.append(el('td', '', String(cell)));
      table.append(tr);
    }
    return table;
  },
  rangeText = ([min, max]) => `${min}\u2013${max} s`;
/** The ranks below Master Ball, each with its tier and the points it starts at. */
function rankSteps() {
  const steps = [];
  let last = null;
  for (let points = 0; points < MASTER; points++) {
    const rank = rankOf(points);
    rank.name !== last &&
      (steps.push({
        name: rank.name,
        tier: rank.tier,
        from: points,
      }),
      (last = rank.name));
  }
  return steps;
}
// the guide topics: [tab label, a function that builds the content]
const TOPICS = {
  ranks: [
    'Ranks',
    () => {
      const steps = rankSteps(),
        tiers = TIERS.slice(0, 4).map((tier) => {
          const inTier = steps.filter((step) => step.tier === tier);
          return [
            tier,
            `${inTier[0].from}`,
            inTier.map((step) => `${step.name.split(' ').pop()}: ${step.from}`).join(' · '),
            `\u2212${-score(
              {
                pts: inTier[0].from + 20,
                streak: 0,
              },
              false,
            ).delta}`,
          ];
        }),
        winGain = score(
          {
            pts: 0,
            streak: 0,
          },
          true,
        ).delta,
        botWin = score(
          {
            pts: 0,
          },
          true,
          true,
        ).delta;
      return [
        el('p', 'muted', 'Each format has its own ladder and rank points. A season is a calendar month: everyone starts it at Beginner.'),
        makeTable(
          ['Tier', 'From', 'Ranks (points)', 'A loss'],
          [
            ...tiers.map((row) => [row[0], row[1], row[2], row[3] === '−0' ? 'free' : row[3]]),
            ['Master Ball', MASTER, `Elo from ${ELO_FLOOR}`, 'Elo'],
            ['Champion', '—', `best ${Math.round(CHAMPION_SHARE * 100)}% of Master Ball`, '—'],
          ],
        ),
        el('ul', 'helplist', null),
      ].map(
        (node, index, list) => (
          index === 2 &&
            node.append(
              item(
                bold('A win: '),
                `+${winGain} below Master Ball, plus a streak bonus for wins in a row: +3, +6, +9, then +12 from the fifth win.`,
              ),
              item(
                bold('Master Ball '),
                `is played on Elo, like Pok\xE9mon Showdown's ladder. Reaching ${MASTER} points starts you at Elo ${ELO_FLOOR}. Beating a higher-rated player gives more, losing to a lower-rated one costs more. Elo never goes below ${ELO_FLOOR}, so you stay in Master Ball for the rest of the season.`,
              ),
              item(
                bold('Elo steps: '),
                `at ${ELO_FLOOR} a win counts ${eloK(ELO_FLOOR, true)} and a loss ${eloK(ELO_FLOOR, false)} (they even out by 1100); ${eloK(1100, true)} from 1100 and ${eloK(1300, true)} from 1300. An opponent below Master Ball counts as Elo ${ELO_FLOOR}. A win gives +5 to +30 and a loss costs 2 to 20, sized by the two players' Elo.`,
              ),
              item(
                bold('Decay: '),
                'above Elo 1400, every day at 09:00 UTC: no loss if you played more than 5 Master Ball games that day, 1 point per 100 above 1500 for 1 to 5 games, and 1 point per 50 above 1400 for none.',
              ),
              item(bold('Losses '), 'never drop you out of a tier you reached; inside a tier your rank can go down.'),
              item(
                bold('Wins against bots only '),
                `give +${botWin} and no streak, and nothing in Master Ball: the top is for beating people.`,
              ),
              item(
                bold('Champion '),
                `is the best ${Math.round(CHAMPION_SHARE * 100)}% of the format's Master Ball players by Elo this season (at least ${CHAMPION_MIN} while ${CHAMPION_MIN} are there).`,
              ),
              item(
                bold('Master Ball matchmaking '),
                'meets only Master Ball and never a bot; after 3 minutes in line an Ultra Ball player may be matched too (never lower), counted as Elo 1000.',
              ),
              item(bold('Matchmaking '), 'uses a hidden Glicko-2 rating, so opponents stay fair whatever your rank.'),
            ),
          node
        ),
      );
    },
  ],
  streaks: [
    'Win streaks',
    () => [
      el(
        'p',
        'muted',
        'Below Master Ball, wins in a row give bonus points: +3 for the 2nd, +6 for the 3rd, +9 for the 4th and +12 from the 5th. A loss ends the streak. Wins against bots add no streak. In Master Ball, Elo counts instead (Ranks tab).',
      ),
      el('p', 'muted small', 'Wins in a row still count for challenges, and your best streak is kept on your trainer card.'),
    ],
  ],
  mastery: [
    'Mastery',
    () =>
      [
        el(
          'p',
          'muted',
          'Each fighter you use earns mastery: the battles it was in and the fighters it knocked out (any mode but practice). A tier needs both numbers.',
        ),
        makeTable(
          ['Tier', 'Battles', 'Knockouts'],
          [...MASTERY].reverse().map(([tier, battles, kos]) => [tier, battles, kos]),
        ),
        el('ul', 'helplist', null),
      ].map(
        (node, index) => (
          index === 2 &&
            node.append(
              item(
                bold('Shown '),
                'as a coloured frame on the fighter in the team builder and on your trainer card (My fighters lists them all).',
              ),
              item(
                bold('Send-out shout: '),
                `a fighter at Master mastery with all ${WIN_STARS.length} win stars can have its own line when it is sent out.`,
              ),
            ),
          node
        ),
      ),
  ],
  stars: [
    'Stars',
    () => {
      const road = ROAD.length
        ? `${ROAD.length} rewards, from ${ROAD[0].stars} to ${ROAD[ROAD.length - 1].stars} stars (${[...new Set(ROAD.map((reward) => KINDS[reward.kind] || reward.kind))].join(', ').toLowerCase()})`
        : '';
      return [
        el('h3', 'wikisub', 'Challenge stars ★'),
        el('ul', 'helplist', null),
        el('h3', 'wikisub', 'Win stars (per fighter)'),
        makeTable(
          ['Stars', 'Wins with that fighter'],
          WIN_STARS.map((wins, index) => ['★'.repeat(index + 1), wins]),
        ),
        el(
          'p',
          'muted small',
          'Wins in every mode but practice count. The stars show in the corner of its card in the builder and on player cards.',
        ),
      ].map(
        (node, index) => (
          index === 1 &&
            node.append(
              item(
                bold('Daily challenges '),
                'give 1 star each, weekly ones 3. New dailies at 00:00 UTC, weeklies on Monday. They are checked by the server.',
              ),
              item(bold('Titles '), `come with your star total: ${TITLES.map(([stars, title]) => `${title} ${stars}`).join(', ')}.`),
              item(bold('The Star Road: '), `${road}. See them in your trainer panel.`),
              item('Stars are cosmetic only: your rank is about winning.'),
            ),
          node
        ),
      );
    },
  ],
  status: [
    'Stun & status',
    () =>
      [
        el('p', 'muted', 'Everything that stops or slows a fighter, and for how long.'),
        makeTable(
          ['Effect', 'What it does', 'How long'],
          [
            ['Flinch', "a brief stagger; only if the target isn't in the middle of a move", `${RULES.flinch} s`],
            ['Sleep', 'cannot act', rangeText(RULES.sleep)],
            [
              'Freeze',
              `cannot act; Ice types can't be frozen, nor a fighter that already has a status; ${RULES.freezeImmune} s of no refreeze after`,
              `${RULES.freeze} s`,
            ],
            [
              'Paralysis',
              `moves at ${RULES.parSpeed}% speed; ${RULES.parFail}% of its moves fail (it freezes up for ${RULES.parStop} s)`,
              'stays until cured',
            ],
            ['Confusion', `${RULES.confuseHit} of its attacks hurt itself instead`, rangeText(RULES.confuse)],
            [
              'Burn',
              `loses ${RULES.burn} max HP every ${RULES.chipEvery} s; physical damage halved`,
              `wears off after ${RULES.burnCap}% HP lost`,
            ],
            [
              'Poison',
              `loses ${RULES.poison} max HP every ${RULES.chipEvery} s (Toxic: ${RULES.toxic})`,
              `wears off after ${RULES.poisonCap}% HP lost`,
            ],
          ],
        ),
        el('ul', 'helplist', null),
      ].map(
        (node, index) => (
          index === 2 &&
            node.append(
              item(
                bold('One major status at a time '),
                '(burn, poison, paralysis, sleep, freeze), as in the games. Abilities like Limber or Insomnia block theirs.',
              ),
              item(
                bold('Guard '),
                `catches hits for ${RULES.guardWindow} s: ${RULES.guardCut}% less damage and little knockback; ready again ${RULES.guardWait} s later. On Auto it guards about ${RULES.autoGuard}% of attacks by itself.`,
              ),
              item(bold('Dodge '), `(Manual): a quick dash the way you steer, every ${RULES.dodgeWait} s.`),
            ),
          node
        ),
      ),
  ],
  battle: [
    'Battle rules',
    () =>
      [el('ul', 'helplist', null)].map(
        (list) => (
          list.append(
            item(
              bold('Time limit: '),
              `${RULES.timeLimit[3] / 60} minutes for three-fighter teams, ${RULES.timeLimit[6] / 60} for six. In the last ${Math.round((1 - RULES.sdFrom) * 100)}% it is sudden death: hits grow up to ${RULES.sdMax}\xD7 at the end. Time up: more HP left wins.`,
            ),
            item(
              bold('Switching: '),
              `${RULES.switchWait} s between your switches, and a fighter stays in at least ${RULES.minIn} s. U-turn and Flip Turn open the bench at once.`,
            ),
            item(
              bold('Mega Evolution / Battle Bond: '),
              'one per battle, for the fighter picked in the team builder. A legendary or mythical Pokémon with base stats of 600 or more takes the gimmick slot itself.',
            ),
            item(
              bold('Free-for-all: '),
              `four players, ${RULES.ffaSeconds / 60} minutes. Points: knockout ${RULES.ffaPts.ko}, assist ${RULES.ffaPts.assist} (${RULES.ffaAssist}% of its HP within 15 s), ${RULES.ffaPts.standing} per fighter still standing, last standing +${RULES.ffaPts.last}, second-last +${RULES.ffaPts.second}. A fighter just sent in is shielded for ${RULES.ffaShield} s. Out of fighters? Leave: you keep your place.`,
            ),
            item(bold('Leaving a match: '), 'your team fights on by itself; not back when it ends, you lose.'),
          ),
          list
        ),
      ),
  ],
};
// the guide window, made on first use
let modal = null;
/** Opens the guide on a topic (ranks when the topic is unknown). */
function openWiki(topic = 'ranks') {
  if (!modal) {
    ((modal = el('div', 'modal wiki')),
      (modal.id = 'wiki'),
      (modal.hidden = true),
      modal.setAttribute('role', 'dialog'),
      modal.setAttribute('aria-labelledby', 'wikiTitle'));
    const sheet = el('div', 'sheet wikisheet'),
      title = el('h1', '', 'Guide');
    title.id = 'wikiTitle';
    const tabs = el('div', 'seg wikitabs');
    tabs.setAttribute('role', 'tablist');
    const body = el('div', 'wikibody'),
      close = el('button', 'primary', 'Close');
    ((close.type = 'button'), (close.onclick = () => (modal.hidden = true)));
    for (const [key, [label]] of Object.entries(TOPICS)) {
      const tab = el('button', '', label);
      ((tab.type = 'button'),
        (tab.dataset.k = key),
        tab.setAttribute('role', 'tab'),
        (tab.onclick = () => showTopic(key)),
        tabs.append(tab));
    }
    (sheet.append(title, tabs, body, close),
      modal.append(sheet),
      document.body.append(modal),
      (modal.onclick = (event) => {
        event.target === modal && (modal.hidden = true);
      }),
      addEventListener('keydown', (event) => {
        event.key === 'Escape' && modal && !modal.hidden && (modal.hidden = true);
      }));
  }
  (showTopic(TOPICS[topic] ? topic : 'ranks'), (modal.hidden = false));
}
/** Shows a topic and marks its tab. */
function showTopic(key) {
  const body = modal.querySelector('.wikibody');
  for (const tab of modal.querySelectorAll('.wikitabs button')) tab.setAttribute('aria-selected', String(tab.dataset.k === key));
  (body.replaceChildren(el('h2', 'wikisub', TOPICS[key][0]), ...TOPICS[key][1]()), (body.scrollTop = 0));
}
const WIKI_TOPICS = Object.fromEntries(Object.entries(TOPICS).map(([key, [label]]) => [key, label]));
export { WIKI_TOPICS, openWiki };
