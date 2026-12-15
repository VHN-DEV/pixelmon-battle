// Pick 4 Hour: on the days below, 22:00 to 23:00 Norway time, ranked Pick 4 is the only game mode (until the date in until,
// skipping the dates in skip). The page shows a banner from 3 hours before, and the client refuses the other modes meanwhile.

const PICK4_HOUR = {
    days: ['Tue', 'Wed', 'Thu', 'Fri'],
    hour: 22,
    tz: 'Europe/Oslo',
    skip: ['2026-11-19'],
    until: '2026-11-24',
  },
  HOUR_MS = 36e5;
let zoneFormat = null;
/** Day, hour and date of a moment in the Pick 4 Hour's time zone. */
function timeInZone(time) {
  zoneFormat ||= new Intl.DateTimeFormat('en-GB', {
    timeZone: PICK4_HOUR.tz,
    weekday: 'short',
    hour: '2-digit',
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  const parts = Object.fromEntries(zoneFormat.formatToParts(new Date(time)).map((part) => [part.type, part.value]));
  return {
    day: parts.weekday,
    hour: +parts.hour,
    date: `${parts.year}-${parts.month}-${parts.day}`,
  };
}
/** Whether Pick 4 Hour is on at that moment. */
function pick4On(time = Date.now()) {
  const zoned = timeInZone(time);
  return (
    PICK4_HOUR.days.includes(zoned.day) &&
    zoned.hour === PICK4_HOUR.hour &&
    !PICK4_HOUR.skip.includes(zoned.date) &&
    !(PICK4_HOUR.until && zoned.date > PICK4_HOUR.until)
  );
}
/** When the current hour ends: Pick 4 Hour lasts one whole hour. */
const pick4End = (time) => (Math.floor(time / HOUR_MS) + 1) * HOUR_MS;
/** The start of the next Pick 4 Hour within 8 days (whole hours), or null. */
function pick4Next(time = Date.now()) {
  for (
    let hourStart = (Math.floor(time / HOUR_MS) + 1) * HOUR_MS, hoursChecked = 0;
    hoursChecked < 24 * 8;
    hoursChecked++, hourStart += HOUR_MS
  )
    if (pick4On(hourStart)) return hourStart;
  return null;
}
// the refusal shown for a closed mode
const PICK4_CLOSED_MSG =
    'Pick 4 Hour: until 23:00 Norway time the ranked Pick 4 queue is the only game mode. Everything else opens again after.',
  // the client messages that start or join a game in another mode
  CLOSED_ACTIONS = new Set([
    'roomCreate',
    'roomJoin',
    'roomReady',
    'cupCreate',
    'cupJoin',
    'cupStart',
    'towerStart',
    'towerFight',
    'royaleQueue',
    'royaleSolo',
    'friendChallenge',
    'inviteAnswer',
    'partyInvite',
    'partyAnswer',
  ]);
/** During Pick 4 Hour, the refusal for a message that starts any game but ranked Pick 4 (else null). */
function pick4Closed(message, time = Date.now()) {
  return !message || typeof message.t != 'string' || !pick4On(time)
    ? null
    : message.t === 'queue'
      ? message.format === 'pick4' && (message.mode ?? 'ranked') === 'ranked'
        ? null
        : PICK4_CLOSED_MSG
      : CLOSED_ACTIONS.has(message.t)
        ? PICK4_CLOSED_MSG
        : null;
}
const BANNER_LEAD_MS = 3 * HOUR_MS;
/**
 * Keeps a banner at the top of #builder: "tonight" from 3 hours before, "on" during the hour (checked every 15 s); onStart() is
 * called when the hour begins. A ?p4Now=<date> in the URL moves the clock, to try it.
 */
function installPick4Banner({ onStart: onStart } = {}) {
  const clockOffset = (() => {
      try {
        const testNow = new URLSearchParams(location.search).get('p4Now'),
          testTime = testNow && Date.parse(testNow);
        return testTime ? testTime - Date.now() : 0;
      } catch {
        return 0;
      }
    })(),
    now = () => Date.now() + clockOffset,
    formatTime = (time) =>
      new Date(time).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      }),
    element = (tag, className, text) => {
      const node = document.createElement(tag);
      return (className && (node.className = className), text != null && (node.textContent = text), node);
    };
  let banner = null,
    wasOn = false;
  function update() {
    const time = now(),
      isOn = pick4On(time),
      nextStart = isOn ? null : pick4Next(time),
      isSoon = nextStart != null && nextStart - time <= BANNER_LEAD_MS;
    if (isOn && !wasOn)
      try {
        onStart?.();
      } catch {}
    if (((wasOn = isOn), !isOn && !isSoon)) {
      (banner?.remove(), (banner = null));
      return;
    }
    if (!banner) {
      const builder = document.getElementById('builder');
      if (!builder) return;
      ((banner = element('div', 'p4hour')),
        banner.setAttribute('role', 'status'),
        banner.append(element('b', 'p4h-tag'), element('span', 'p4h-txt')),
        builder.prepend(banner));
    }
    (banner.classList.toggle('on', isOn),
      (banner.querySelector('.p4h-tag').textContent = isOn ? 'PICK 4 HOUR' : 'PICK 4 HOUR TONIGHT'),
      (banner.querySelector('.p4h-txt').textContent = isOn
        ? `Until ${formatTime(pick4End(time))}, Pick 4 is the only game mode: queue for ranked Pick 4. Everything else opens again after. Every Tuesday to Friday.`
        : `From ${formatTime(nextStart)} to ${formatTime(nextStart + HOUR_MS)} only ranked Pick 4 is open (every Tuesday to Friday, 22:00-23:00 Norway time).`));
  }
  (update(), setInterval(update, 15e3));
}
export { PICK4_CLOSED_MSG, PICK4_HOUR, installPick4Banner, pick4Closed, pick4End, pick4Next, pick4On };
