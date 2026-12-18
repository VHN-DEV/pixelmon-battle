// The Tickets screen: tickets earned by playing are rolled for shards or a shiny Pokémon, with an animated reveal, and shards
// buy shinies and Pokémon in the shop. The server holds the state and does every roll, buy and exchange; this screen sends
// the requests and shows its answers.

const ICONS = {
    ticket: '/extra/tix/ticket.png',
    ticketS: '/extra/tix/ticket_s.png',
    shardS: '/extra/tix/shard_s.png',
  },
  // a #rrggbb colour; anything else in the ball colours falls back to the default
  HEX_COLOR = /^#[0-9a-f]{6}$/i,
  BALL_DARK = '#15151b',
  // a #rrggbb colour moved toward white (amount > 0) or black (amount < 0), as rgb()
  shade = (hex, amount) => {
    const rgb = parseInt(hex.slice(1), 16);
    return `rgb(${[rgb >> 16, (rgb >> 8) & 255, rgb & 255].map((channel) => Math.round(amount > 0 ? channel + (255 - channel) * amount : channel * (1 + amount))).join(',')})`;
  },
  makeCanvas = (width, height, className) => {
    const canvas = document.createElement('canvas');
    return ((canvas.width = width), (canvas.height = height), (canvas.className = className), canvas);
  };
/** The pixel Poké Ball of the roll stage in the player's ball colours ({top, band, accent}): two canvases, so the top can open. */
function ballIcon(colors) {
  const top = HEX_COLOR.test(colors?.top || '') ? colors.top : '#e8341c',
    band = HEX_COLOR.test(colors?.band || '') ? colors.band : BALL_DARK,
    accent = HEX_COLOR.test(colors?.accent || '') ? colors.accent : null,
    centre = 12.5,
    topCanvas = makeCanvas(26, 12, 'tix-ball-top'),
    bottomCanvas = makeCanvas(26, 17, 'tix-ball-bot'),
    topCtx = topCanvas.getContext('2d'),
    bottomCtx = bottomCanvas.getContext('2d');
  for (let y = 0; y < 26; y++)
    for (let x = 0; x < 26; x++) {
      const distance = Math.hypot(x - centre, y - centre);
      if (distance > 12.7) continue;
      const inButton = distance < 3.6,
        onTop = y < 12 && !inButton;
      let fill;
      inButton
        ? (fill = distance < 1.9 ? '#f4f4f6' : BALL_DARK)
        : distance > 11.5
          ? (fill = BALL_DARK)
          : y === 12 || y === 13
            ? (fill = band)
            : y < 12
              ? (fill =
                  accent && y >= 4 && y <= 8 && ((x >= 3 && x <= 6) || (x >= 19 && x <= 22))
                    ? accent
                    : (x - 8) ** 2 + (y - 6) ** 2 < 7
                      ? shade(top, 0.5)
                      : distance > 8.8 && x > 14
                        ? shade(top, -0.3)
                        : top)
              : (fill = distance > 8.8 && (x > 13 || y > 20) ? '#c3c8d6' : '#f4f4f6');
      const ctx = onTop ? topCtx : bottomCtx;
      ((ctx.fillStyle = fill), ctx.fillRect(x, onTop ? y : y - 9, 1, 1));
    }
  const ball = document.createElement('div');
  return ((ball.className = 'tix-ball'), ball.append(bottomCanvas, topCanvas), ball);
}
/** A 23×23 pixel star with a dark outline: the icon of a shiny. */
function starIcon(className) {
  const canvas = makeCanvas(23, 23, className),
    ctx = canvas.getContext('2d'),
    points = [];
  for (let index = 0; index < 10; index++) {
    const angle = -Math.PI / 2 + (index * Math.PI) / 5,
      radius = index & 1 ? 4.6 : 10.8;
    points.push([11.5 + Math.cos(angle) * radius, 12 + Math.sin(angle) * radius]);
  }
  const insideStar = (px, py) => {
      let inside = false;
      for (let current = 0, previous = 9; current < 10; previous = current++) {
        const [ax, ay] = points[current],
          [bx, by] = points[previous];
        ay > py != by > py && px < ((bx - ax) * (py - ay)) / (by - ay) + ax && (inside = !inside);
      }
      return inside;
    },
    filled = (x, y) => x >= 0 && y >= 0 && x < 23 && y < 23 && insideStar(x + 0.5, y + 0.5);
  for (let y = 0; y < 23; y++)
    for (let x = 0; x < 23; x++) {
      if (!filled(x, y)) continue;
      const edge = !filled(x - 1, y) || !filled(x + 1, y) || !filled(x, y - 1) || !filled(x, y + 1);
      ((ctx.fillStyle = edge ? '#b0541a' : x + y < 19 ? '#fff6b8' : x + y > 27 ? '#f0a02a' : '#ffd84a'), ctx.fillRect(x, y, 1, 1));
    }
  return canvas;
}
/**
 * Creates the Tickets screen. $ finds an element by id, el makes one and show switches screens; img draws a sprite (true:
 * shiny), name, dexNum and legendary describe a dex key, ball gives the player's ball colours. The returned functions take the
 * server's messages: update (tickets), earned (ticketsEarned), rolled (ticketRolled), rolledAll (ticketRolledAll), error
 * (ticketError) and revealed (ticketShinies); open shows the screen and badge refreshes the Tickets button.
 */
function createTicketsUI({
  $: $,
  el: el,
  show: show,
  sendMsg: sendMsg,
  toast: toast,
  shake: shake,
  img: img,
  back = () => show('builder'),
  ball = () => null,
  sfx = () => {},
  name = (key) => key,
  dexNum = () => 0,
  legendary = () => false,
}) {
  // state: the last state from the server. While a roll animates, its answer waits in rollReply (or rollError); skipping is
  // set when the player taps the stage or prefers reduced motion, and waiters are the wait() timers still running
  let state = null,
    rolling = false,
    rollReply = null,
    rollError = null,
    lastResult = null,
    lastResults = null,
    skipping = false,
    waiters = [];
  const body = () => $('ticketsBody'),
    makeButton = (label, className, onClick) => {
      const button = el('button', className || '', label);
      return ((button.type = 'button'), (button.onclick = onClick), button);
    },
    plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`,
    shinyCount = () => (state?.shiny ? state.shiny.own.length : state?.shinies || 0),
    // a roll that gave a shiny the player did not have (a duplicate gives shards instead)
    isNewShiny = (result) => !!result?.shiny && !result.dup,
    shinyText = (result) =>
      typeof result.shiny != 'string'
        ? 'A shiny! It is stored for when shiny fighters arrive.'
        : result.dup
          ? `Shiny ${name(result.shiny)}! You have it already: +${plural(result.shards, 'shard')}.`
          : `Shiny ${name(result.shiny)}! It's yours.`;
  // the shiny shop's search text and its only-missing filter, kept across redraws
  let search = '',
    onlyMissing = false;
  /** Shows the Tickets button while tickets are on, with the number of tickets on its badge. */
  function badge() {
    const openButton = $('ticketsBtn'),
      countBadge = $('ticketsBadge');
    openButton &&
      ((openButton.hidden = !state?.on),
      countBadge && ((countBadge.textContent = String(state?.tickets || 0)), (countBadge.hidden = !state?.tickets)));
  }
  /** Opens the Tickets screen and tells the server (ticketsView). */
  function open() {
    $('tickets') &&
      (show('tickets'),
      sendMsg({
        t: 'ticketsView',
      }),
      render());
  }
  /** A new state: redrawn unless a roll is animating or the screen is closed. */
  function update(nextState) {
    ((state = nextState),
      badge(),
      nextState.exchanged && toast(`Shiny ${name(nextState.exchanged.shiny)} exchanged: +${plural(nextState.exchanged.shards, 'shard')}.`),
      !rolling && !$('tickets')?.hidden && render());
  }
  // toasts of earned tickets and handed-out shinies, shown one at a time, 2.8 s apart
  const toastQueue = [];
  let toastTimer = null;
  function nextToast() {
    toastTimer = null;
    const message = toastQueue.shift();
    message && (toast(message), (toastTimer = setTimeout(nextToast, 2800)));
  }
  /** Tickets earned: a toast for them. */
  function earned(reply) {
    (update(reply),
      toastQueue.push(`+${plural(reply.n, 'ticket')}: ${reply.why}`),
      toastTimer || (toastTimer = setTimeout(nextToast, 600)));
  }
  /** The answer to a roll; kept for the end of the animation when one is running. */
  function rolled(reply) {
    rolling ? (rollReply = reply) : ((lastResult = reply.result), (lastResults = null), update(reply));
  }
  /** The answer to Open all; kept for the end of the animation when one is running. */
  function rolledAll(reply) {
    rolling
      ? (rollReply = reply)
      : ((lastResult = null), (lastResults = Array.isArray(reply.results) ? reply.results : null), update(reply));
  }
  /** A refused roll, buy or exchange: a toast, and the roll button shakes. */
  function error(reply) {
    ((rollError = reply), toast(reply.msg), rolling || (render(), shake(body()?.querySelector('.tix-roll'))));
  }
  const makeImage = (src, className) => {
      const image = new Image();
      return ((image.src = src), (image.alt = ''), (image.className = className), (image.draggable = false), image);
    },
    // a pause of the roll animation, ended at once by skipAnimations()
    wait = (ms) =>
      new Promise((resolve) => {
        if (skipping) return resolve();
        const timer = setTimeout(done, ms);
        function done() {
          (clearTimeout(timer), resolve());
        }
        waiters.push(done);
      }),
    skipAnimations = () => {
      skipping = true;
      for (const release of waiters.splice(0)) release();
    };
  /** Rolls one ticket: it goes into the ball, the answer is awaited (about 10 s at most) and the prize revealed. */
  async function roll() {
    if (rolling || !state?.tickets || state.signIn) return;
    ((rolling = true),
      (rollReply = null),
      (rollError = null),
      (lastResult = null),
      (lastResults = null),
      (waiters = []),
      (skipping = matchMedia('(prefers-reduced-motion: reduce)').matches),
      sendMsg({
        t: 'ticketRoll',
      }));
    const panel = body(),
      stage = panel?.querySelector('.tix-stage'),
      said = panel?.querySelector('.tix-said'),
      rollButton = panel?.querySelector('.tix-roll'),
      ticketCount = panel?.querySelector('.tix-num.t b');
    (rollButton && (rollButton.disabled = true),
      panel?.querySelector('.tix-all')?.setAttribute('disabled', ''),
      panel?.querySelector('.tix-sum')?.remove(),
      ticketCount && (ticketCount.textContent = String(state.tickets - 1)),
      said && ((said.textContent = 'Rolling…'), said.classList.remove('shiny')),
      stage &&
        ((stage.onclick = skipAnimations), (stage.className = 'tix-stage feed'), stage.querySelector('.tix-prize')?.replaceChildren()),
      await wait(370),
      sfx('m8ti_item_land', 0.5),
      stage && (stage.className = 'tix-stage shake'));
    const startedAt = Date.now();
    for (await wait(1750); !rollReply && !rollError && Date.now() - startedAt < 8e3;)
      await new Promise((resolve) => setTimeout(resolve, 60));
    const reply = rollReply;
    if ((reply && stage && said && !skipping && (await revealPrize(panel, stage, said, reply.result)), (rolling = false), !reply))
      return (rollError || toast('The roll did not come back. Check your connection and look again.'), render());
    ((lastResult = reply.result),
      update(reply),
      body()
        ?.querySelector(isNewShiny(reply.result) ? '.tix-num.sh' : '.tix-num.s')
        ?.classList.add('bump'));
  }
  /** Opens many tickets at once (as many as the server allows) and plays the prizes one by one, faster from the fifth. */
  async function rollAll() {
    if (rolling || (state?.tickets || 0) < 2 || state.signIn) return;
    ((rolling = true),
      (rollReply = null),
      (rollError = null),
      (lastResult = null),
      (lastResults = null),
      (waiters = []),
      (skipping = matchMedia('(prefers-reduced-motion: reduce)').matches),
      sendMsg({
        t: 'ticketRollAll',
      }));
    const panel = body(),
      stage = panel?.querySelector('.tix-stage'),
      said = panel?.querySelector('.tix-said'),
      countOf = (kind) => panel?.querySelector(`.tix-num.${kind} b`),
      before = {
        t: state.tickets,
        s: state.shards,
        sh: shinyCount(),
      };
    (panel?.querySelectorAll('.tix-roll, .tix-all').forEach((button) => {
      button.disabled = true;
    }),
      panel?.querySelector('.tix-sum')?.remove(),
      said && ((said.textContent = 'Opening…'), said.classList.remove('shiny')),
      stage &&
        ((stage.onclick = skipAnimations),
        (stage.className = 'tix-stage fast feed'),
        stage.querySelector('.tix-prize')?.replaceChildren()));
    const startedAt = Date.now();
    for (; !rollReply && !rollError && Date.now() - startedAt < 8e3;) await new Promise((resolve) => setTimeout(resolve, 40));
    const reply = rollReply,
      results = Array.isArray(reply?.results) ? reply.results : null;
    if (results && stage && said)
      for (let index = 0, shards = 0, shinies = 0; index < results.length && !skipping; index++) {
        const result = results[index],
          late = index >= 4;
        ((stage.className = 'tix-stage fast feed'), stage.querySelector('.tix-prize')?.replaceChildren(), stage.offsetWidth);
        const ticketCount = countOf('t');
        if (
          (ticketCount && (ticketCount.textContent = String(before.t - index - 1)),
          await wait(late ? 110 : 160),
          skipping || (sfx('m8ti_item_land', 0.35), (stage.className = 'tix-stage fast shake'), await wait(late ? 150 : 270), skipping))
        )
          break;
        (showPrize(stage, result, true),
          sfx('m8ti_item_pop', 0.45),
          (said.textContent = `${index + 1} of ${results.length}: ${result.shiny ? (typeof result.shiny == 'string' ? `shiny ${name(result.shiny)}${result.dup ? ` (had it: +${result.shards} shards)` : '!'}` : 'a shiny!') : `+${plural(result.shards, 'shard')}`}`),
          said.classList.toggle('shiny', !!result.shiny),
          isNewShiny(result) ? shinies++ : (shards += result.shards || 0));
        const prizeCount = countOf(isNewShiny(result) ? 'sh' : 's');
        (prizeCount && (prizeCount.textContent = String(isNewShiny(result) ? before.sh + shinies : before.s + shards)),
          await wait(result.shiny ? 900 : late ? 300 : 460));
      }
    if (((rolling = false), !results))
      return (rollError || toast('The rolls did not come back. Check your connection and look again.'), render());
    ((lastResults = results), update(reply));
  }
  /** Opens the ball on the stage and spreads the prize out of it: one shiny, or a gem per shard. */
  function showPrize(stage, result, fast) {
    stage.className = `tix-stage${fast ? ' fast' : ''} open ${result.shiny ? 'shiny' : 'shards'}`;
    const prize = stage.querySelector('.tix-prize'),
      count = result.shiny ? 1 : result.shards,
      items = [];
    for (let index = 0; index < count; index++) {
      const item =
          typeof result.shiny == 'string'
            ? Object.assign(img(result.shiny, true), {
                className: 'tix-star tix-shmon',
              })
            : result.shiny
              ? starIcon('tix-star')
              : makeImage(ICONS.shardS, 'tix-gem'),
        angle = count === 1 ? 0 : (index / (count - 1) - 0.5) * Math.min(2.3, 0.5 + count * 0.24),
        distance = result.shiny ? 78 : 82 + (index & 1) * 16;
      (item.style.setProperty('--x', `${Math.round(Math.sin(angle) * distance)}px`),
        item.style.setProperty('--y', `${Math.round(-Math.cos(angle) * distance)}px`),
        (item.style.animationDelay = `${index * (fast ? 18 : 45)}ms`),
        prize.append(item),
        items.push(item));
    }
    return {
      prize: prize,
      n: count,
      items: items,
    };
  }
  /** The reveal of one roll: sparks for a shiny, the text, then the items fly to their counter. */
  async function revealPrize(panel, stage, said, result) {
    sfx('m8ti_item_pop', 0.6);
    const { prize: prize, n: count, items: items } = showPrize(stage, result, false);
    if (result.shiny)
      for (let index = 0; index < 14; index++) {
        const spark = el('i', 'tix-spark'),
          angle = (index / 14) * Math.PI * 2,
          distance = 70 + (index - 3 * Math.floor(index / 3)) * 26;
        (spark.style.setProperty('--x', `${Math.round(Math.cos(angle) * distance)}px`),
          spark.style.setProperty('--y', `${Math.round(Math.sin(angle) * distance) - 78}px`),
          (spark.style.animationDelay = `${150 + index * 45}ms`),
          prize.append(spark));
      }
    ((said.textContent = result.shiny ? shinyText(result) : `+${plural(result.shards, 'shard')}`),
      said.classList.toggle('shiny', !!result.shiny),
      await wait(result.shiny ? 1700 : 950 + count * 45));
    const target = panel.querySelector(isNewShiny(result) ? '.tix-num.sh' : '.tix-num.s')?.getBoundingClientRect();
    skipping ||
      !target ||
      (await Promise.all(
        items.map((item, index) => {
          const rect = item.getBoundingClientRect(),
            dx = target.left + target.width / 2 - (rect.left + rect.width / 2),
            dy = target.top + target.height / 2 - (rect.top + rect.height / 2);
          return item
            .animate(
              [
                {
                  transform: 'translate(var(--x), var(--y)) scale(1)',
                  opacity: 1,
                },
                {
                  transform: `translate(calc(var(--x) + ${Math.round(dx)}px), calc(var(--y) + ${Math.round(dy)}px)) scale(.4)`,
                  opacity: 0.25,
                },
              ],
              {
                duration: 430,
                delay: index * 40,
                easing: 'cubic-bezier(.5,0,.8,.45)',
                fill: 'forwards',
              },
            )
            .finished.catch(() => {});
        }),
      ));
  }
  /** A button that wants a second tap: the first one shows prompt for 3 s, the second runs action. */
  function confirmTap(button, prompt, action) {
    if (!button.classList.contains('arm')) {
      const label = button.textContent;
      (button.classList.add('arm'),
        (button.textContent = prompt),
        setTimeout(() => {
          (button.classList.remove('arm'), (button.textContent = label));
        }, 3e3));
      return;
    }
    action();
  }
  /** Draws the screen: the balances, the roll panel, the shinies, the shop and how to earn tickets. */
  function render() {
    const panel = body();
    if (!panel) return;
    const header = el('div', 'row wrap');
    if ((header.append(el('h1', 'grow', 'Tickets'), makeButton('Back', 'ghost', back)), !state))
      return panel.replaceChildren(header, el('p', 'muted', 'Loading…'));
    if (!state.on) return panel.replaceChildren(header, el('p', 'muted', 'Tickets are switched off right now.'));
    const intro = el(
        'p',
        'muted',
        state.shiny
          ? `Earn tickets by playing. Each roll gives shards or a shiny Pok\xE9mon. Any shiny you want costs ${state.shiny.cost} shards in the shop, and a shiny you already have gives ${state.shiny.dup} shards instead.`
          : 'Earn tickets by playing. Each roll gives shards or a shiny. Shiny fighters come later: a shiny you roll now is kept for you until then.',
      ),
      balances = el('div', 'tix-bal'),
      shinyLabel = state.shiny ? (shinyCount() === 1, 'Shiny Pokémon') : 'Stored shiny' + (state.shinies === 1 ? '' : ' fighters');
    for (const [value, label, kind, icon] of [
      [state.tickets, state.tickets === 1 ? 'Ticket' : 'Tickets', 't', () => makeImage(ICONS.ticketS, 'tix-ico')],
      [state.shards, state.shards === 1 ? 'Shard' : 'Shards', 's', () => makeImage(ICONS.shardS, 'tix-ico')],
      [shinyCount(), shinyLabel, 'sh', () => starIcon('tix-ico')],
    ]) {
      const counter = el('div', `tix-num ${kind}`),
        top = el('div', 'tix-top');
      (top.append(icon(), el('b', '', String(value))), counter.append(top, el('span', '', label)), balances.append(counter));
    }
    panel.replaceChildren(header, intro, balances, rollPanel(), state.shiny ? shinyPanel() : storedPanel(), shopPanel(), earnPanel());
  }
  /** The roll panel: the stage, the last result (or a summary of Open all) and the buttons. */
  function rollPanel() {
    const section = el('section', 'tix-panel tix-rollbox'),
      stage = el('div', 'tix-stage');
    stage.setAttribute('aria-hidden', 'true');
    const ticketImage = makeImage(ICONS.ticket, 'tix-fed' + (state.tickets ? '' : ' none'));
    stage.append(el('div', 'tix-burst'), ballIcon(ball()), ticketImage, el('div', 'tix-prize'));
    const said = el('p', 'tix-said' + (lastResult?.shiny ? ' shiny' : ''));
    said.setAttribute('role', 'status');
    const summary = lastResults && {
      n: lastResults.length,
      s: lastResults.reduce((sum, result) => sum + (result.shards || 0), 0),
      sh: lastResults.filter(isNewShiny).length,
    };
    ((said.textContent = summary
      ? `Opened ${plural(summary.n, 'ticket')}: ${[summary.s ? `+${plural(summary.s, 'shard')}` : '', summary.sh ? (summary.sh === 1 ? 'a shiny' : `${summary.sh} shinies`) : ''].filter(Boolean).join(' and ')}.`
      : lastResult
        ? lastResult.shiny
          ? shinyText(lastResult)
          : `+${plural(lastResult.shards, 'shard')}`
        : state.tickets
          ? 'Spend 1 ticket for a roll.'
          : 'No tickets yet: see how to earn them below.'),
      summary?.sh && said.classList.add('shiny'));
    const rollButton = makeButton(state.tickets ? 'Roll (1 ticket)' : 'No tickets', 'primary big tix-roll', roll);
    rollButton.disabled = rolling || !state.tickets || state.signIn;
    const buttons = el('div', 'tix-btns');
    if ((buttons.append(rollButton), state.tickets >= 2)) {
      const count = Math.min(state.tickets, state.many || state.tickets),
        allButton = makeButton(`Open all (${plural(count, 'ticket')})`, 'big tix-all', rollAll);
      ((allButton.disabled = rolling || state.signIn), buttons.append(allButton));
    }
    if ((section.append(el('h2', '', 'Roll'), stage, said), summary)) {
      const list = el('ul', 'tix-sum');
      if (
        (list.setAttribute('aria-label', 'What each ticket gave'),
        summary.sh && lastResults.some((result) => typeof result.shiny == 'string'))
      )
        for (const result of lastResults.filter(isNewShiny)) {
          const item = el('li', 'shiny');
          (item.append(img(result.shiny, true), el('span', '', `Shiny ${name(result.shiny)}`), el('span', 'muted', 'new')),
            list.append(item));
        }
      else if (summary.sh) {
        const item = el('li', 'shiny');
        (item.append(starIcon('tix-ico'), el('span', '', 'Shiny'), el('span', 'muted', `\xD7${summary.sh}`)), list.append(item));
      }
      const duplicates = lastResults.filter((result) => result.dup);
      if (duplicates.length) {
        const item = el('li');
        (item.append(
          makeImage(ICONS.shardS, 'tix-ico'),
          el('span', '', `Shiny you had: ${plural(duplicates[0].shards, 'shard')}`),
          el('span', 'muted', `\xD7${duplicates.length}`),
        ),
          list.append(item));
      }
      for (const amount of [...new Set(lastResults.filter((result) => !result.shiny).map((result) => result.shards))].sort(
        (a, b) => b - a,
      )) {
        const item = el('li');
        (item.append(
          makeImage(ICONS.shardS, 'tix-ico'),
          el('span', '', plural(amount, 'shard')),
          el('span', 'muted', `\xD7${lastResults.filter((result) => result.shards === amount && !result.shiny).length}`),
        ),
          list.append(item));
      }
      section.append(list);
    }
    return (
      section.append(buttons),
      state.signIn && section.append(el('p', 'muted small', 'Sign in to roll, cash out and use the shop.')),
      section
    );
  }
  /** Before shiny fighters exist: the shinies rolled and stored for later, and their cash-out. */
  function storedPanel() {
    const section = el('section', 'tix-panel');
    if ((section.append(el('h2', '', 'Stored shinies')), !state.shinies))
      return (
        section.append(
          el('p', 'muted', 'A shiny from a roll waits here until shiny fighters arrive. You can also cash one out for shards.'),
        ),
        section
      );
    section.append(
      el(
        'p',
        '',
        `You have ${state.shinies === 1 ? 'a shiny' : `${state.shinies} shinies`} waiting for when shiny fighters arrive. Each becomes a random shiny fighter then, or cash one out now.`,
      ),
    );
    const cashButton = makeButton(`Cash out for ${state.cashOut} shards`, '', function () {
      confirmTap(this, `Tap again: 1 shiny for ${state.cashOut} shards`, () =>
        sendMsg({
          t: 'ticketCashOut',
        }),
      );
    });
    return ((cashButton.disabled = state.signIn), section.append(cashButton), section);
  }
  /** The shinies the player owns: each switches between shiny and normal colours, or is exchanged for shards. */
  function shinyPanel() {
    const section = el('section', 'tix-panel'),
      owned = [...state.shiny.own].sort((a, b) => dexNum(a) - dexNum(b));
    if ((section.append(el('h2', '', `Your shiny Pok\xE9mon (${owned.length} of ${state.shiny.keys.length})`)), !owned.length))
      return (
        section.append(
          el(
            'p',
            'muted',
            'None yet. Roll your tickets, buy one in the shop below, or reach Master mastery and three win stars with a fighter.',
          ),
        ),
        section
      );
    section.append(
      el(
        'p',
        'muted small',
        'A shiny goes into your battles as a shiny, and everyone in the battle sees it. Switch one off to battle with its normal colours.',
      ),
    );
    const grid = el('div', 'tix-shinies');
    for (const key of owned) {
      const shinyOn = !state.shiny.off.includes(key),
        tile = el('div', 'tix-sh own'),
        toggle = makeButton(shinyOn ? '✨ Shiny' : 'Normal', shinyOn ? 'primary' : '', () => {
          ((toggle.disabled = true),
            sendMsg({
              t: 'ticketShinyLook',
              key: key,
              shiny: !shinyOn,
            }));
        });
      (toggle.setAttribute('aria-pressed', String(shinyOn)),
        (toggle.title = shinyOn
          ? `Battles as shiny ${name(key)}. Tap for its normal colours.`
          : `Battles with normal colours. Tap to battle as shiny ${name(key)}.`),
        legendary(key) && tile.append(el('span', 'tix-legend', 'LEGEND')),
        tile.append(img(key, shinyOn), el('b', '', name(key)), toggle));
      const shards = state.shiny.swap || 1,
        exchangeButton = makeButton(`Exchange for ${plural(shards, 'shard')}`, 'tix-swap', () => {
          const confirm = el('div', 'tix-confirm'),
            confirmButton = makeButton('Exchange', 'danger', () => {
              ((confirmButton.disabled = keepButton.disabled = true),
                sendMsg({
                  t: 'ticketShinyExchange',
                  key: key,
                }));
            }),
            keepButton = makeButton('Keep it', '', () => confirm.replaceWith(exchangeButton));
          (confirm.append(
            el(
              'p',
              'small',
              `This removes shiny ${name(key)} from your account for ${plural(shards, 'shard')}. Buying it back costs ${state.shiny.cost} shards.${state.shiny.mastered?.includes(key) ? ' Its Master mastery reward is not given again.' : ''}`,
            ),
            confirmButton,
            keepButton,
          ),
            exchangeButton.replaceWith(confirm),
            keepButton.focus());
        });
      (tile.append(exchangeButton), grid.append(tile));
    }
    return (section.append(grid), section);
  }
  /** The shiny shop: every shiny at one price, with a search and an only-missing filter. */
  function shinyShop(section) {
    const shop = state.shiny;
    section.append(
      el('h3', '', `Shiny Pok\xE9mon: ${shop.cost} shards each`),
      el('p', 'muted small', "Pick any shiny you don't have yet, legendaries too. Tap Buy, then tap again to confirm."),
    );
    const filters = el('div', 'tix-shfilter'),
      searchInput = el('input');
    ((searchInput.type = 'search'),
      (searchInput.placeholder = 'Search a Pokémon'),
      (searchInput.value = search),
      searchInput.setAttribute('aria-label', 'Search the shiny shop'));
    const missingLabel = el('label', 'small'),
      missingBox = el('input');
    ((missingBox.type = 'checkbox'),
      (missingBox.checked = onlyMissing),
      missingLabel.append(missingBox, document.createTextNode(" Only ones I don't have")),
      filters.append(searchInput, missingLabel),
      section.append(filters));
    const grid = el('div', 'tix-shinies'),
      draw = () => {
        const query = search.trim().toLowerCase(),
          keys = shop.keys
            .filter((key) => (!query || name(key).toLowerCase().includes(query)) && (!onlyMissing || !shop.own.includes(key)))
            .sort((a, b) => dexNum(a) - dexNum(b));
        (grid.replaceChildren(
          ...keys.map((key) => {
            const owned = shop.own.includes(key),
              tile = el('div', 'tix-sh' + (owned ? ' own' : ' locked'));
            legendary(key) && tile.append(el('span', 'tix-legend', 'LEGEND'));
            let action;
            owned
              ? (action = el('span', 'tix-owned small', 'Yours'))
              : ((action = makeButton(
                  state.shards >= shop.cost ? 'Buy' : `${shop.cost} shards`,
                  state.shards >= shop.cost ? 'primary' : '',
                  function () {
                    confirmTap(this, 'Tap again', () =>
                      sendMsg({
                        t: 'ticketBuy',
                        item: `shiny:${key}`,
                      }),
                    );
                  },
                )),
                (action.disabled = state.signIn || state.shards < shop.cost));
            const sprite = img(key, true);
            return (sprite.tagName === 'IMG' && (sprite.loading = 'lazy'), tile.append(sprite, el('b', '', name(key)), action), tile);
          }),
        ),
          keys.length ||
            grid.replaceChildren(el('p', 'muted', onlyMissing && !query ? 'You have every shiny. Wow.' : 'No shiny matches that search.')));
      };
    ((searchInput.oninput = () => {
      ((search = searchInput.value), draw());
    }),
      (missingBox.onchange = () => {
        ((onlyMissing = missingBox.checked), draw());
      }),
      draw(),
      section.append(grid));
  }
  /** The shard shop: the shiny shop (when shinies are on) and the Pokémon for sale. */
  function shopPanel() {
    const section = el('section', 'tix-panel');
    if ((section.append(el('h2', '', 'Shard shop')), state.shiny && shinyShop(section), !state.shop?.length))
      return (state.shiny || section.append(el('p', 'muted', 'Nothing in the shop right now.')), section);
    state.shiny && section.append(el('h3', '', 'Pokémon'));
    const list = el('div', 'tix-shop');
    for (const item of state.shop) {
      const row = el('div', 'tix-item' + (item.owned ? ' owned' : '')),
        text = el('div', 'grow');
      (text.append(
        el('b', '', item.name),
        el('span', 'muted small', item.owned ? 'Yours: pick it in the team builder.' : `${item.cost} shards`),
      ),
        item.owned ||
          text.append(
            el(
              'span',
              'tix-warn small',
              `Before you buy: ${item.name} can also be unlocked without spending shards. How is for you to figure out.`,
            ),
          ));
      let action;
      (item.owned
        ? (action = el('span', 'tix-owned', 'Owned'))
        : ((action = makeButton(
            state.shards >= item.cost ? `Buy for ${item.cost}` : `${item.cost} shards`,
            state.shards >= item.cost ? 'primary' : '',
            function () {
              confirmTap(this, `Tap again to buy ${item.name}`, () =>
                sendMsg({
                  t: 'ticketBuy',
                  item: item.id,
                }),
              );
            },
          )),
          (action.disabled = state.signIn || state.shards < item.cost)),
        row.append(img(item.key), text, action),
        list.append(row));
    }
    return (section.append(list), section);
  }
  /** How to earn tickets, with the progress of each way, and the free shiny of Master mastery. */
  function earnPanel() {
    const section = el('section', 'tix-panel');
    section.append(el('h2', '', 'How to earn tickets'));
    const list = el('ul', 'tix-earn');
    for (const way of state.earn || []) {
      const row = el('li');
      (row.append(el('b', '', way.text)), way.progress && row.append(el('span', 'muted small', way.progress)), list.append(row));
    }
    if (state.shiny) {
      const master = state.shiny.master,
        row = el('li', 'shiny');
      (row.append(
        el(
          'b',
          '',
          `A free shiny: Master mastery (${master.u} battles, ${master.k} K.O.s) and three win stars (${master.w} wins) with a fighter gives you its shiny (ranked and tournament battles count)`,
        ),
        el('span', 'muted small', master.progress),
      ),
        list.append(row));
    }
    return (
      section.append(
        list,
        el('p', 'muted small', 'Battle Tower, practice, unranked and friendly battles do not move the fighter milestones.'),
      ),
      section
    );
  }
  /** Shinies handed out (stored ones made real, or earned with Master mastery): a toast for each. */
  function revealed(reply) {
    update(reply);
    for (const result of reply.results || [])
      toastQueue.push(
        result.why === 'master'
          ? `\u2728 Master and three stars with ${name(result.shiny)}: shiny ${name(result.shiny)} is yours!`
          : result.dup
            ? `\u2728 A stored shiny: ${name(result.shiny)}, which you had: +${result.shards} shards`
            : `\u2728 A stored shiny is here: shiny ${name(result.shiny)}!`,
      );
    toastTimer || (toastTimer = setTimeout(nextToast, 600));
  }
  return {
    open: open,
    update: update,
    earned: earned,
    rolled: rolled,
    rolledAll: rolledAll,
    error: error,
    badge: badge,
    revealed: revealed,
  };
}
export { createTicketsUI };
