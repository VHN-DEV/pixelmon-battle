// Promotion of a live event: a banner at the top of #builder, a popup shown once (from 5 minutes before the start, on a menu
// screen), and a note on the end card of a battle. All of it removes itself when the event is over.
// A ?promoNow=<date> in the URL moves the clock, to try it.

const PROMO = {
    id: 'top128-s1',
    title: 'Top 128 Championship',
    sub: 'Season 1',
    start: Date.parse('2026-11-13T16:00:00+01:00'),
    end: Date.parse('2026-11-13T20:00:00+01:00'),
    url: '',
    art: '/extra/promo-gameplay.webp',
  },
  END_CARD_LEAD_MS = 5 * 6e4,
  clockOffset = (() => {
    try {
      const testNow = new URLSearchParams(location.search).get('promoNow'),
        testTime = testNow && Date.parse(testNow);
      return testTime ? testTime - Date.now() : 0;
    } catch {
      return 0;
    }
  })(),
  now = () => Date.now() + clockOffset,
  element = (tag, className, text) => {
    const node = document.createElement(tag);
    return (className && (node.className = className), text != null && (node.textContent = text), node);
  },
  // the popup is shown once per event
  SEEN_KEY = `pbr.promo.${PROMO.id}`,
  wasSeen = () => {
    try {
      return localStorage.getItem(SEEN_KEY) === '1';
    } catch {
      return false;
    }
  },
  markSeen = () => {
    try {
      localStorage.setItem(SEEN_KEY, '1');
    } catch {}
  },
  formatTime = (time) =>
    new Date(time).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });
/** "1 h 05 min" above an hour, else "4:09". */
function formatCountdown(ms) {
  const seconds = Math.max(0, Math.ceil(ms / 1e3)),
    hours = Math.floor(seconds / 3600),
    minutes = Math.floor((seconds % 3600) / 60),
    secs = seconds % 60;
  return hours ? `${hours} h ${String(minutes).padStart(2, '0')} min` : `${minutes}:${String(secs).padStart(2, '0')}`;
}
const watchLink = (className, text) => {
    const link = element('a', className, text);
    return ((link.href = PROMO.url), (link.target = '_blank'), (link.rel = 'noopener'), link);
  },
  // 'soon', 'live' or 'over'
  currentPhase = () => {
    const time = now();
    return time >= PROMO.end ? 'over' : time >= PROMO.start ? 'live' : 'soon';
  },
  liveText = () => (currentPhase() === 'live' ? 'Live now on YouTube' : `Live on YouTube at ${formatTime(PROMO.start)}`);
let banner = null,
  popup = null,
  endNote = null,
  timer = null;
function createBanner() {
  const builder = document.getElementById('builder');
  if (!builder) return null;
  const region = element('div', 'promo');
  (region.setAttribute('role', 'region'), region.setAttribute('aria-label', `${PROMO.title}, ${PROMO.sub}`));
  const image = new Image();
  ((image.className = 'promo-bg'),
    (image.alt = ''),
    (image.decoding = 'async'),
    (image.src = PROMO.art),
    (image.onerror = () => image.remove()));
  const text = element('div', 'promo-txt');
  text.append(element('span', 'promo-tag'), element('b', 'promo-title', PROMO.title), element('span', 'promo-sub'));
  const side = element('div', 'promo-side');
  return (
    side.append(element('span', 'promo-count'), watchLink('promo-go', 'Watch on YouTube')),
    region.append(image, element('div', 'promo-shade'), text, side),
    builder.prepend(region),
    region
  );
}
function updateBanner() {
  if (!banner) return;
  const phase = currentPhase();
  (banner.classList.toggle('live', phase === 'live'),
    (banner.querySelector('.promo-tag').textContent = phase === 'live' ? '● LIVE NOW' : 'LIVE EVENT'),
    (banner.querySelector('.promo-sub').textContent = `${PROMO.sub} \xB7 ${liveText()}`),
    (banner.querySelector('.promo-count').textContent =
      phase === 'live' ? `until ${formatTime(PROMO.end)}` : `starts in ${formatCountdown(PROMO.start - now())}`));
}
function closePopup() {
  (popup?.remove(), (popup = null));
}
function openPopup() {
  (markSeen(),
    (popup = element('div', 'promo-pop')),
    popup.setAttribute('role', 'dialog'),
    popup.setAttribute('aria-modal', 'true'),
    popup.setAttribute('aria-label', PROMO.title));
  const card = element('div', 'promo-card'),
    image = new Image();
  ((image.className = 'promo-bg'), (image.alt = ''), (image.src = PROMO.art), (image.onerror = () => image.remove()));
  const head = element('div', 'promo-head');
  head.append(image, element('div', 'promo-shade'), element('b', 'promo-title', PROMO.title), element('span', 'promo-sub', PROMO.sub));
  const say = element('p', 'promo-say'),
    later = element('button', 'promo-later', 'Not now');
  ((later.type = 'button'), (later.onclick = closePopup));
  const watch = watchLink('promo-go big', 'Watch on YouTube');
  watch.addEventListener('click', closePopup);
  const row = element('div', 'promo-row');
  (row.append(later, watch),
    card.append(head, say, row),
    popup.append(card),
    popup.addEventListener('click', (event) => {
      event.target === popup && closePopup();
    }),
    document.body.append(popup),
    updatePopup(),
    watch.focus({
      preventScroll: true,
    }));
}
function updatePopup() {
  const say = popup?.querySelector('.promo-say');
  say &&
    (say.textContent =
      currentPhase() === 'live'
        ? 'The stream is live right now. Come and watch the best 128 players fight it out.'
        : `The stream starts in ${formatCountdown(PROMO.start - now())}. Come and watch the best 128 players fight it out.`);
}
/** Shows the event's note on the end card while it is visible, from 5 minutes before the start to the end. */
function updateEndCard() {
  const endCard = document.getElementById('endCard');
  if (!endCard) return;
  if (!(now() >= PROMO.start - END_CARD_LEAD_MS && now() < PROMO.end && !endCard.hidden)) {
    (endNote?.remove(), (endNote = null));
    return;
  }
  (endNote ||
    ((endNote = element('div', 'promo-end')),
    endNote.append(element('span', 'promo-endtxt'), watchLink('promo-go', 'Watch on YouTube')),
    endCard.append(endNote),
    markSeen(),
    closePopup()),
    (endNote.querySelector('.promo-endtxt').textContent =
      `${PROMO.title} \xB7 ${currentPhase() === 'live' ? 'live now' : `starts in ${formatCountdown(PROMO.start - now())}`}`));
}
/** Runs every second: updates the banner, the end card and the popup, and opens the popup when the time comes. */
function tick() {
  if (currentPhase() === 'over') {
    (banner?.remove(), (banner = null), closePopup(), endNote?.remove(), (endNote = null), clearInterval(timer));
    return;
  }
  (updateBanner(), updateEndCard(), updatePopup());
  const inBattle = document.body.dataset.screen === 'battle',
    onMenu = ['builder', 'vote', 'tickets'].includes(document.body.dataset.screen);
  !popup &&
    !wasSeen() &&
    !inBattle &&
    onMenu &&
    now() >= PROMO.start - END_CARD_LEAD_MS &&
    !document.querySelector('.modal:not([hidden]), #help:not([hidden])') &&
    openPopup();
}
/** Starts the promotion, unless the event is over. */
function installPromo() {
  currentPhase() !== 'over' && ((banner = createBanner()), tick(), (timer = setInterval(tick, 1e3)));
}
export { installPromo };
