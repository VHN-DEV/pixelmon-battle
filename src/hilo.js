import { STAT_BUFF } from '/buff1206.js';
// Higher or Lower, a mini game for waiting: is this Pokémon's stat higher or lower than that one's? A right answer (a tie counts)
// adds to the streak and the next round compares against the revealed Pokémon. The run and the best streak are kept in the store.

const STATS = [
  ['hp', 'HP'],
  ['atk', 'Attack'],
  ['def', 'Defense'],
  ['spa', 'Sp. Atk'],
  ['spd', 'Sp. Def'],
  ['spe', 'Speed'],
];
/**
 * Sets the game up in host. el(tag, className, text) and img(species) make elements; INFO and ROSTER describe the Pokémon.
 * Returns start() (resumes a saved run) and label() (the button text that offers it).
 */
function createHiLo({ host: host, el: el, img: img, INFO: INFO, ROSTER: ROSTER, store: store }) {
  const candidates = ROSTER.filter((species) => INFO[species]?.stats),
    randomInt = (max) => Math.floor(Math.random() * max);
  let left,
    right,
    stat,
    streak = 0,
    best = store.get('hiloBest', 0),
    phase = 'ask',
    result = null;
  const saveRun = () =>
      store.set(
        'hiloRun',
        phase === 'wrong'
          ? null
          : {
              a: left,
              b: right,
              stat: stat[0],
              streak: streak,
            },
      ),
    savedRun = () => {
      const run = store.get('hiloRun', null);
      return run && INFO[run.a]?.stats && INFO[run.b]?.stats && STATS.some((entry) => entry[0] === run.stat) ? run : null;
    },
    randomSpecies = (exclude = []) => {
      for (;;) {
        const species = candidates[randomInt(candidates.length)];
        if (!exclude.includes(species)) return species;
      }
    },
    statOf = (species, statEntry = stat) => INFO[species].stats[statEntry[0]];
  // a new pair: the given Pokémon (or a random one) against another, preferably with a different value of the stat
  function newRound(first) {
    ((left = first || randomSpecies()), (stat = STATS[randomInt(STATS.length)]));
    for (let tries = 0; tries < 20 && ((right = randomSpecies([left])), statOf(right) === statOf(left)); tries++);
    ((phase = 'ask'), saveRun(), render());
  }
  // the player says the right Pokémon is higher (true) or lower (false)
  function answer(saysHigher) {
    if (phase !== 'ask') return;
    const leftValue = statOf(left),
      rightValue = statOf(right),
      isRight = rightValue === leftValue || (saysHigher ? rightValue > leftValue : rightValue < leftValue);
    ((result = {
      ok: isRight,
      a: left,
      b: right,
      va: leftValue,
      vb: rightValue,
    }),
      isRight
        ? (streak++,
          streak > best && ((best = streak), store.set('hiloBest', best)),
          (phase = 'right'),
          render(),
          setTimeout(() => phase === 'right' && newRound(right), 900))
        : ((phase = 'wrong'), saveRun(), render()));
  }
  // a Pokémon's card with its stat, or '?' until revealed; a balance boost shows as +N
  const statCard = (species, isShown, extraClass = '') => {
    const card = el('div', 'hlcard ' + extraClass),
      value = el('b', 'hlval', isShown ? String(statOf(species)) : '?'),
      buff = isShown && STAT_BUFF[species]?.[stat[0]];
    if (buff) {
      const buffTag = el('span', '', ` +${buff}`);
      ((buffTag.style.cssText = 'color:#c58cff;font-size:.7em'),
        (buffTag.title = 'A balance boost on top of the base stat'),
        value.append(buffTag));
    }
    return (card.append(img(species), el('span', 'hlname', INFO[species].name), value), card);
  };
  function render() {
    const head = el('div', 'hlhead');
    head.append(el('span', 'hlstreak', `Streak ${streak}`), el('span', 'grow'), el('span', 'hlbest', `Best ${best}`));
    const question = el('p', 'hlq');
    question.append(
      'Does ',
      el('b', '', INFO[right].name),
      ' have higher or lower ',
      el('b', 'hlstat', stat[1]),
      ' than ',
      el('b', '', INFO[left].name),
      '?',
    );
    const row = el('div', 'hlrow'),
      isRevealed = phase !== 'ask';
    row.append(statCard(left, true), el('span', 'hlvs', 'vs'), statCard(right, isRevealed, isRevealed ? (result?.ok ? 'ok' : 'bad') : ''));
    const buttons = el('div', 'hlbtns');
    if (phase === 'wrong') {
      const again = el('button', 'primary', 'Play again');
      ((again.type = 'button'),
        (again.onclick = () => {
          ((streak = 0), newRound());
        }),
        buttons.append(
          el(
            'span',
            'hlmsg',
            `${INFO[right].name} has ${result.vb} ${stat[1]} (${INFO[left].name}: ${result.va}). Final streak: ${streak}.`,
          ),
          again,
        ));
    } else
      for (const [isHigher, label] of [
        [true, '\u25B2 Higher'],
        [false, '\u25BC Lower'],
      ]) {
        const button = el('button', isHigher ? 'primary hlhi' : 'hllo', label);
        ((button.type = 'button'), (button.disabled = phase !== 'ask'), (button.onclick = () => answer(isHigher)), buttons.append(button));
      }
    host.replaceChildren(head, question, row, buttons);
  }
  // Up or 1: higher, Down or 2: lower, Enter: play again; only while the game shows and no field has the focus
  addEventListener('keydown', (event) => {
    host.hidden ||
      host.closest('[hidden]') ||
      event.target.closest?.('input, textarea, select') ||
      (phase === 'ask' && (event.key === 'ArrowUp' || event.key === '1')
        ? (event.preventDefault(), answer(true))
        : phase === 'ask' && (event.key === 'ArrowDown' || event.key === '2')
          ? (event.preventDefault(), answer(false))
          : phase === 'wrong' && event.key === 'Enter' && (event.preventDefault(), (streak = 0), newRound()));
  });
  function start() {
    const run = savedRun();
    run
      ? ((left = run.a),
        (right = run.b),
        (stat = STATS.find((entry) => entry[0] === run.stat)),
        (streak = run.streak),
        (phase = 'ask'),
        render())
      : ((streak = 0), newRound());
  }
  return {
    start: start,
    label: () => {
      const run = savedRun();
      return run?.streak ? `Continue Higher or Lower (streak ${run.streak})` : 'Play Higher or Lower while you wait';
    },
  };
}
export { createHiLo };
