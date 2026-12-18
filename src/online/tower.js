// The Battle Tower screen: start a Daily, Free or Tower 6 run, draft fighters, set up the team (order, Mega, items) before each
// floor and pick a reward after a win; beside it, the live board of who is climbing now. The server runs the tower; this screen
// shows its state and sends the player's choices.

import { HELD, HELD_KEYS, heldLimit } from '/shared/helditems.js';
import { itemIconURL } from '/shared/itemicons.js';
/**
 * Creates the Battle Tower screen. $ finds an element by id, el makes one, show switches screens; img, typeChip and faceUrl draw
 * a sprite, a type and a trainer face (toast, shake and me are not used). Returns open, update (the run from the server), live
 * (the live board), result (the end of a tower battle), resend, render and run.
 */
function createTowerUI({
  $: $,
  el: el,
  show: show,
  sendMsg: sendMsg,
  toast: toast,
  shake: shake,
  img: img,
  typeChip: typeChip,
  faceUrl: faceUrl,
  me: me,
}) {
  // run: the current run; boards: the best runs; choice: a reward that waits for a second choice (who leaves, which move is
  // forgotten)
  let run = null,
    boards = null,
    choice = null;
  const towerBody = () => $('towerBody');
  /** Opens the tower screen and asks the server for the state (towerView). */
  function open() {
    (show('tower'),
      sendMsg({
        t: 'towerView',
      }),
      render());
  }
  /** A new state: a pending result the server has moved past is dropped, then the screen is redrawn. */
  function update(state) {
    ((run = state.run),
      (boards = state.boards),
      state.live && (liveBoard = state.live),
      pending && !(run?.state === 'battle' && run.next?.floor === pending.floor) && setPending(null),
      (!['recruit', 'teach'].includes(choice?.kind) || run?.state !== 'reward') && (choice = null),
      $('tower').hidden || render());
  }
  // the result of a tower battle is kept in localStorage until the server has it: resend() sends it again after a reconnect
  const PENDING_KEY = 'pbr.towerPending';
  let pending = (() => {
    try {
      return JSON.parse(localStorage.getItem(PENDING_KEY));
    } catch {
      return null;
    }
  })();
  const setPending = (result) => {
    pending = result;
    try {
      result ? localStorage.setItem(PENDING_KEY, JSON.stringify(result)) : localStorage.removeItem(PENDING_KEY);
    } catch {}
  };
  /** Sends the result of a tower battle, keeping it until the server confirms. */
  function result(outcome) {
    (setPending(outcome),
      sendMsg({
        t: 'towerResult',
        ...outcome,
      }));
  }
  function resend() {
    pending &&
      sendMsg({
        t: 'towerResult',
        ...pending,
      });
  }
  // monCard: a fighter card (opts: button, cls, badge); titleRow: a heading with buttons; makeButton: a button
  const monCard = (mon, opts = {}) => {
      const card = el(opts.button ? 'button' : 'div', 'tw-card' + (opts.cls ? ` ${opts.cls}` : '')),
        types = el('span', 'types');
      return (
        (mon.types || []).forEach((type) => types.append(typeChip(type))),
        card.append(img(mon.key), el('b', 'nm', mon.name), types),
        mon.moves?.length && card.append(el('span', 'tw-moves', mon.moves.join(' · '))),
        opts.badge && card.append(el('span', 'tw-badge', opts.badge)),
        card
      );
    },
    titleRow = (title, ...buttons) => {
      const row = el('div', 'row wrap');
      return (row.append(el('h1', 'grow', title), ...buttons), row);
    },
    makeButton = (label, className, onClick) => {
      const button = el('button', className || '', label);
      return ((button.onclick = onClick), button);
    };
  /** Draws the screen for the run state: start, draft, reward, the next floor or the end. */
  function render() {
    const body = towerBody();
    if (!body) return;
    const main = el('div', 'tl-main'),
      wrap = el('div', 'tl-wrap');
    (wrap.append(main, livePanel), body.replaceChildren(wrap), drawLive());
    const back = makeButton('Back', 'ghost', () => show('builder'));
    if (!run || run.state === 'over')
      return main.append(titleRow('Battle Tower', back), liveStrip, ...(run ? [endPanel()] : []), startPanel(), boardsPanel());
    const header = titleRow(
        `Battle Tower \xB7 ${run.mode === 'daily' ? `Daily ${run.day}` : run.mode === 'six' ? `Tower 6 \xB7 ${run.team.length} of ${run.maxTeam} slots` : 'Free run'}`,
        makeButton('Give up', 'ghost small', giveUp),
        back,
      ),
      floors = el('p', 'muted', `Floors cleared: ${run.floor}${run.best ? ` \xB7 your best: ${run.best}` : ''}`);
    return run.state === 'draft'
      ? main.append(header, liveStrip, floors, draftPanel())
      : run.state === 'reward'
        ? main.append(header, liveStrip, floors, rewardPanel())
        : main.append(header, liveStrip, floors, nextPanel());
  }
  // the live board (who climbs now): its data, the tab shown and, on a narrow screen, whether it is open; livePanel is the
  // board, liveStrip its summary button
  let liveBoard = null,
    liveTab = 'all',
    liveOpen = false;
  const livePanel = el('aside', 'tl-live'),
    liveStrip = el('button', 'tl-strip');
  ((liveStrip.type = 'button'),
    (liveStrip.onclick = () => {
      ((liveOpen = !liveOpen),
        drawLive(),
        liveOpen &&
          livePanel.scrollIntoView({
            behavior: 'smooth',
            block: 'start',
          }));
    }));
  const MODE_NAME = {
      daily: 'Daily',
      free: 'Free',
      six: 'Tower 6',
    },
    duration = (minutes) => (minutes >= 60 ? `${Math.floor(minutes / 60)}h ${minutes % 60}m` : `${minutes}m`);
  /** What a climber is doing: drafting, picking a reward, in battle or the next floor. */
  function stateText(row) {
    if (row.state === 'draft') return el('span', '', `drafting (round ${row.round || 1} of 3)`);
    if (row.state === 'reward') {
      const span = el('span', '');
      return (span.append(el('span', 'rew', '★ '), 'picking a reward'), span);
    }
    if (row.state === 'battle') {
      const span = el('span', '');
      return (span.append(el('span', 'live', '● '), `in battle \xB7 floor ${row.floors + 1}${row.boss ? ' (boss)' : ''}`), span);
    }
    return el('span', '', `floor ${row.floors + 1} next${row.boss ? ' (boss)' : ''}`);
  }
  /** A row of the live board. */
  function liveRow(row) {
    const li = el('li', 'tl-row' + (row.you ? ' you' : '')),
      face = new Image();
    ((face.src = faceUrl(row.trainer || 'red')), (face.alt = ''), (face.className = 'tl-av'));
    const mid = el('div', 'tl-mid'),
      nameRow = el('div', 'tl-nm');
    nameRow.append(el('span', 'tl-name', row.you ? `${row.name} (you)` : row.name), el('span', 'tl-chip', MODE_NAME[row.mode] || row.mode));
    const status = el('div', 'tl-st');
    status.append(stateText(row), ` \xB7 ${duration(row.mins || 0)}`);
    const team = el('div', 'tl-team');
    (row.team
      ? row.team.forEach((key) => team.append(img(key)))
      : row.size && (team.classList.add('hidden'), team.append(el('span', 'muted', 'team hidden until the run ends'))),
      mid.append(nameRow, status, team));
    const floors = el('div', 'tl-fl');
    return (
      floors.append(el('b', '', String(row.floors)), el('span', '', row.floors === 1 ? 'floor' : 'floors')),
      li.append(el('span', 'tl-rk', String(row.rank)), face, mid, floors),
      li
    );
  }
  /** Draws the live board, its strip and the best runs. */
  function drawLive() {
    const board = liveBoard || {
        n: 0,
        rows: [],
      },
      mine = board.rows.find((row) => row.you) || board.me,
      summary = el('span', 'grow');
    (summary.append(el('b', '', `${board.n} climbing now`), mine ? ` \xB7 you're #${mine.rank}` : ''),
      liveStrip.replaceChildren(el('span', 'tl-dot'), summary, el('span', 'chev', liveOpen ? '▴' : '▾')),
      livePanel.classList.toggle('open', liveOpen));
    const heading = el('h2');
    heading.append(el('span', 'tl-dot'), 'Tower now');
    const sub = el(
        'p',
        'tl-sub',
        board.n ? `${board.n} trainer${board.n === 1 ? '' : 's'} climbing \xB7 updates live` : 'Nobody is climbing right now',
      ),
      tabs = el('div', 'tl-tabs');
    for (const [mode, label] of [
      ['all', 'All'],
      ['daily', 'Daily'],
      ['free', 'Free'],
      ['six', 'Tower 6'],
    ]) {
      const tab = makeButton(label, liveTab === mode ? 'on' : '', () => {
        ((liveTab = mode), drawLive());
      });
      ((tab.type = 'button'), tabs.append(tab));
    }
    const rows = board.rows.filter((row) => liveTab === 'all' || row.mode === liveTab),
      list = el('ol', 'tl-list');
    (rows.forEach((row) => list.append(liveRow(row))),
      board.me && (liveTab === 'all' || board.me.mode === liveTab) && list.append(liveRow(board.me)));
    const parts = [
        heading,
        sub,
        tabs,
        rows.length || board.me
          ? list
          : el('p', 'muted small', board.n ? 'Nobody in this kind of run right now.' : "Start a run and you're on it!"),
      ],
      best = el('div', 'tl-best'),
      daily = boards?.daily?.[0],
      free = boards?.free?.[0];
    if (daily) {
      const line = el('div');
      (line.append("🏆 Today's best Daily: ", el('b', '', daily.name), `, ${daily.floors} floor${daily.floors === 1 ? '' : 's'}`),
        best.append(line));
    }
    if (free) {
      const line = el('div');
      (line.append('👑 Best Free run ever: ', el('b', '', free.name), `, ${free.floors} floor${free.floors === 1 ? '' : 's'}`),
        best.append(line));
    }
    (best.childNodes.length && parts.push(best), livePanel.replaceChildren(...parts));
  }
  function setLive(board) {
    ((liveBoard = board), $('tower').hidden || drawLive());
  }
  /** Give up: the first tap asks again, the second quits the run. */
  function giveUp() {
    const button = this instanceof HTMLElement ? this : null;
    if (button && !button.classList.contains('arm')) {
      (button.classList.add('arm'),
        (button.textContent = 'Tap again to give up'),
        setTimeout(() => {
          (button.classList.remove('arm'), (button.textContent = 'Give up'));
        }, 3e3));
      return;
    }
    sendMsg({
      t: 'towerQuit',
    });
  }
  /** The three kinds of run and how the tower works. */
  function startPanel() {
    const modes = el('div', 'tw-start'),
      daily = el('div', 'tw-mode'),
      free = el('div', 'tw-mode'),
      six = el('div', 'tw-mode'),
      playedDaily = boards?.playedDaily;
    (daily.append(
      el('h2', '', 'Daily Tower'),
      el('p', 'muted', 'One run a day. Everyone gets the same draft, trainers and rewards: how high can you get?'),
      makeButton(playedDaily ? 'Played today' : 'Start the Daily', 'primary big', () =>
        sendMsg({
          t: 'towerStart',
          mode: 'daily',
        }),
      ),
    ),
      playedDaily && (daily.querySelector('button').disabled = true),
      free.append(
        el('h2', '', 'Free run'),
        el('p', 'muted', 'A new tower every time, as often as you like.'),
        makeButton('Start a Free run', 'big', () =>
          sendMsg({
            t: 'towerStart',
            mode: 'free',
          }),
        ),
      ));
    const rules = el(
      'p',
      'muted small',
      'Draft 3 fighters, then climb: every battle starts fully healed, and after each win you pick a reward: swap one of yours for a fighter from the team you beat, teach a new move, or a boon for the rest of the run. The trainers grow stronger every floor, and every 5th floor a boss waits (with 4 fighter from floor 10). One loss ends the run.',
    );
    (six.append(
      el('h2', '', 'Tower 6'),
      el(
        'p',
        'muted',
        'Start with three and build up to six: Recruits add a fighter while you have room. A new slot opens every 5 floors.',
      ),
      makeButton('Start Tower 6', 'big', () =>
        sendMsg({
          t: 'towerStart',
          mode: 'six',
        }),
      ),
    ),
      modes.append(daily, free, six));
    const panel = el('div');
    return (panel.append(modes, rules), panel);
  }
  /** How the last run ended, with its team. */
  function endPanel() {
    const ended = run.ended || {},
      panel = el('div', 'tw-end');
    panel.append(
      el(
        'h2',
        '',
        ended.why === 'gave up'
          ? 'You left the tower'
          : ended.why === 'left a battle'
            ? 'Run over: a battle was left unfinished'
            : 'Run over',
      ),
      el(
        'p',
        '',
        `${ended.floors ?? run.floor} floor${(ended.floors ?? run.floor) === 1 ? '' : 's'} cleared${run.mode === 'daily' ? ' in the Daily' : ''}.`,
      ),
    );
    const team = el('div', 'tw-team');
    return (run.team.forEach((mon) => team.append(monCard(mon))), panel.append(team), panel);
  }
  /** The best runs: today's Daily, the best Free run and the best Tower 6 run. */
  function boardsPanel() {
    const panel = el('div', 'tw-boards'),
      board = (title, rows) => {
        const box = el('div', 'tw-board');
        if ((box.append(el('h2', '', title)), !rows?.length)) return (box.append(el('p', 'muted small', 'Nobody yet: be the first!')), box);
        const list = el('ol');
        for (const row of rows) {
          const item = el('li', row.you ? 'you' : ''),
            face = new Image();
          ((face.src = faceUrl(row.trainer || 'red')),
            (face.alt = ''),
            (face.className = 'face'),
            item.append(
              el('span', 'rk', `#${row.rank}`),
              face,
              el('span', 'grow', row.name),
              el('b', '', `${row.floors} floor${row.floors === 1 ? '' : 's'}`),
            ),
            list.append(item));
        }
        return (box.append(list), box);
      };
    return (
      panel.append(
        board(`Today's Daily (${boards?.day || ''})`, boards?.daily),
        board('Free runs: best ever', boards?.free),
        board('Tower 6: best ever', boards?.six),
      ),
      panel
    );
  }
  /** A draft round: the offered fighters, and the team so far. */
  function draftPanel() {
    const draft = run.draft,
      panel = el('div');
    panel.append(el('h2', '', `Pick a fighter \xB7 round ${draft.round} of ${draft.of}`));
    const cards = el('div', 'tw-cards');
    for (const offer of draft.offer) {
      const card = monCard(offer, {
        button: true,
        badge: offer.mega ? 'Mega' : '',
      });
      ((card.onclick = () =>
        sendMsg({
          t: 'towerDraft',
          pick: offer.key,
        })),
        cards.append(card));
    }
    if ((panel.append(cards), run.team.length)) {
      const team = el('div', 'tw-team');
      (run.team.forEach((mon) =>
        team.append(
          monCard(mon, {
            cls: 'small',
          }),
        ),
      ),
        panel.append(el('h2', '', 'Your team'), team));
    }
    return panel;
  }
  /** The next floor's trainer and the team setup: order, Mega Evolution, held items; then the boons. */
  function nextPanel() {
    const next = run.next,
      panel = el('div'),
      foe = el('div', 'tw-foe' + (next.boss ? ' boss' : '')),
      face = new Image();
    ((face.src = faceUrl(next.trainer)), (face.alt = ''), (face.className = 'face'));
    const info = el('div', 'grow');
    (info.append(
      el('div', 'tw-floor', `Floor ${next.floor}${next.boss ? ' · BOSS' : ''}`),
      el('b', '', next.name),
      el('div', 'muted small', `${run.team.length} vs ${next.size}`),
    ),
      foe.append(
        face,
        info,
        makeButton(run.state === 'battle' ? 'Back to the battle' : 'Fight!', 'primary big', () =>
          sendMsg({
            t: 'towerFight',
          }),
        ),
      ),
      run.state === 'battle' && run.mode === 'daily' && foe.append(el('p', 'muted small', 'Leaving a Daily battle ends the run.')),
      panel.append(
        foe,
        el('h2', '', 'Your team'),
        el(
          'p',
          'muted small',
          `The first one leads. Tap \u2191 to move one up, pick who Mega Evolves, and give ${heldLimit(run.team.length) > 1 ? `up to ${heldLimit(run.team.length)} of them items` : 'one of them an item'} (not the one that Mega Evolves).`,
        ),
      ));
    const team = el('div', 'tw-team');
    if (
      (run.team.forEach((mon, index) => {
        const card = monCard(mon, {
            badge: index === 0 ? 'Lead' : '',
          }),
          actions = el('div', 'tw-acts');
        if (
          (index > 0 &&
            actions.append(
              makeButton('↑', 'ghost small', () => {
                const order = run.team.map((member, position) => position);
                (([order[index - 1], order[index]] = [order[index], order[index - 1]]),
                  sendMsg({
                    t: 'towerOrder',
                    order: order,
                  }));
              }),
            ),
          mon.mega)
        )
          for (const [form, label] of mon.altMega
            ? [
                [null, mon.bond ? 'Ash' : mon.megaLabel || 'Mega'],
                ['alt', mon.altMegaLabel || 'Mega'],
              ]
            : [[null, 'Mega']]) {
            const on = run.gimmick === index && (run.gimmickForm || null) === form,
              toggle = makeButton(on ? `${label} \u2713` : label, 'ghost small' + (on ? ' on' : ''), () =>
                sendMsg({
                  t: 'towerMega',
                  mon: on ? -1 : index,
                  form: form,
                }),
              );
            (toggle.setAttribute('aria-pressed', String(on)), actions.append(toggle));
          }
        const held = run.team.filter((other, otherIndex) => otherIndex !== index && other.item).length,
          full = held >= heldLimit(run.team.length),
          mega = run.gimmick === index,
          select = el('select', 'tw-item');
        if (
          (select.setAttribute('aria-label', `${mon.name}'s item`),
          select.append(
            new Option(mega ? 'No item (Mega)' : 'No item', ''),
            ...HELD_KEYS.map((key) => {
              const option = new Option(HELD[key].name, key);
              return (
                (option.title = HELD[key].text),
                (option.disabled =
                  mega ||
                  (full && mon.item !== key) ||
                  (key === 'eviolite' && !mon.nfe) ||
                  (mon.item !== key && run.team.some((other, otherIndex) => otherIndex !== index && other.item === key))),
                key === 'eviolite' && !mon.nfe && (option.title = 'Only for a Pokémon that can still evolve'),
                option
              );
            }),
          ),
          (select.value = mon.item || ''),
          (select.disabled = mega && !mon.item),
          (select.onchange = () =>
            sendMsg({
              t: 'towerItem',
              mon: index,
              item: select.value || null,
            })),
          mon.item)
        ) {
          const icon = new Image();
          ((icon.src = itemIconURL(mon.item)),
            (icon.alt = ''),
            (icon.className = 'itemicon'),
            (icon.title = HELD[mon.item]?.text || ''),
            actions.append(icon));
        }
        (actions.append(select), card.append(actions), team.append(card));
      }),
      panel.append(team),
      run.boons.length)
    ) {
      const list = el('ul', 'tw-boons');
      (run.boons.forEach((boon) => {
        const item = el('li');
        (item.append(el('b', '', boon.name), ` ${boon.text}`), list.append(item));
      }),
        panel.append(el('h2', '', 'Boons'), list));
    }
    return panel;
  }
  /** The rewards after a floor: recruit a fighter, teach a move or take a boon. */
  function rewardPanel() {
    const panel = el('div');
    if (choice) return choicePanel(panel);
    panel.append(el('h2', '', `Floor ${run.floor} cleared! Pick a reward`));
    const cards = el('div', 'tw-cards');
    for (const reward of run.rewards) {
      const button = el('button', `tw-reward ${reward.kind}`);
      (reward.kind === 'recruit'
        ? (button.append(
            el('span', 'tw-kind', 'Recruit'),
            img(reward.key),
            el('b', 'nm', reward.name),
            el('span', 'tw-moves', reward.moves.join(' · ')),
            el('span', 'muted small', 'Takes the place of one of yours.'),
          ),
          (button.onclick = () =>
            reward.full
              ? ((choice = {
                  kind: 'recruit',
                  r: reward,
                }),
                render())
              : sendMsg({
                  t: 'towerReward',
                  kind: 'recruit',
                })))
        : reward.kind === 'teach'
          ? (button.append(
              el('span', 'tw-kind', 'Teach'),
              el('b', 'nm', reward.move),
              el(
                'span',
                'muted small',
                `${reward.type} \xB7 ${reward.cat === 'phys' ? 'Physical' : reward.cat === 'spec' ? 'Special' : 'Status'}${reward.power ? ` \xB7 ${reward.power} pow` : ''}`,
              ),
              el('span', '', `for ${reward.monName}`),
            ),
            (button.onclick = () =>
              reward.known.length >= 4
                ? ((choice = {
                    kind: 'teach',
                    r: reward,
                  }),
                  render())
                : sendMsg({
                    t: 'towerReward',
                    kind: 'teach',
                  })))
          : (button.append(el('span', 'tw-kind', 'Boon'), el('b', 'nm', reward.name), el('span', '', reward.text)),
            (button.onclick = () =>
              sendMsg({
                t: 'towerReward',
                kind: 'boon',
              }))),
        cards.append(button));
    }
    return (panel.append(cards), panel);
  }
  /** The second choice of a reward: which fighter leaves for the recruit, or which move is forgotten. */
  function choicePanel(panel) {
    const reward = choice.r,
      back = makeButton('Back', 'ghost', () => {
        ((choice = null), render());
      });
    if (choice.kind === 'recruit') {
      panel.append(el('h2', '', `${reward.name} joins: who leaves?`));
      const cards = el('div', 'tw-cards');
      (run.team.forEach((mon, index) => {
        const card = monCard(mon, {
          button: true,
        });
        ((card.onclick = () => {
          ((choice = null),
            sendMsg({
              t: 'towerReward',
              kind: 'recruit',
              release: index,
            }));
        }),
          cards.append(card));
      }),
        panel.append(cards, back));
    } else {
      panel.append(el('h2', '', `${reward.monName} learns ${reward.move}: which move does it forget?`));
      const cards = el('div', 'tw-cards');
      (reward.known.forEach((move, slot) => {
        const button = makeButton(move, 'tw-move', () => {
          ((choice = null),
            sendMsg({
              t: 'towerReward',
              kind: 'teach',
              slot: slot,
            }));
        });
        cards.append(button);
      }),
        panel.append(cards, back));
    }
    return panel;
  }
  return (
    (window.pbrTowerView = () =>
      sendMsg({
        t: 'towerView',
      })),
    {
      open: open,
      update: update,
      live: setLive,
      result: result,
      resend: resend,
      render: render,
      get run() {
        return run;
      },
    }
  );
}
export { createTowerUI };
