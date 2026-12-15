// Event recording: while a player is in an event's voice channel, records the page with rrweb (inputs masked) for the event video,
// and sends it in chunks. sendSafe() keeps every message until the server acknowledges it (ack), sending again every 15 seconds,
// so nothing is lost on a bad connection.

let stopRecording = null,
  sendRecording = null,
  events = [],
  chunkSeq = 0,
  sessionId = '',
  flushTimer = null,
  recMark = null,
  bytesRecorded = 0;
// messages not acknowledged yet: id → { m: message, at: when last sent, n: its JSON length }
const unacked = new Map(),
  MAX_PENDING_CHARS = 15e7;
let messageCount = 0,
  pendingChars = 0,
  pumpTimer = null,
  transport = null;
/** Queues a message to send with the given transport until it is acknowledged (dropped when 150 M characters already wait). */
function sendSafe(send, message) {
  send && (transport = send);
  const id = Date.now().toString(36) + '-' + (messageCount++).toString(36),
    size = JSON.stringify(message).length;
  if (pendingChars + size > MAX_PENDING_CHARS) {
    console.warn('[rec] buffer full');
    return;
  }
  (unacked.set(id, {
    m: {
      ...message,
      q: id,
    },
    at: 0,
    n: size,
  }),
    (pendingChars += size),
    pump(),
    pumpTimer || (pumpTimer = setInterval(pump, 5e3)));
}
/** Sends again what was not sent in the last 15 seconds, in order, stopping when the transport cannot send (it returns not true). */
function pump() {
  const now = Date.now();
  for (const entry of unacked.values())
    if (!(now - entry.at < 15e3)) {
      if (transport?.(entry.m) !== true) break;
      entry.at = now;
    }
}
function ack(id) {
  const entry = unacked.get(id);
  entry && ((pendingChars -= entry.n), unacked.delete(id));
}
const pending = () => ({
    n: unacked.size,
    bytes: pendingChars,
  }),
  CHUNK_CHARS = 6e5;
/** Sends the recorded events: one message, or numbered chunks of CHUNK_CHARS characters when the JSON is longer. */
function flush() {
  if (!events.length || !sendRecording) return;
  const batch = events;
  ((events = []), chunkSeq++);
  const json = JSON.stringify(batch);
  if (((bytesRecorded += json.length), json.length <= CHUNK_CHARS))
    return sendSafe(sendRecording, {
      t: 'recData',
      s: sessionId,
      seq: chunkSeq,
      ev: batch,
    });
  const chunkCount = Math.ceil(json.length / CHUNK_CHARS);
  for (let index = 0; index < chunkCount; index++)
    sendSafe(sendRecording, {
      t: 'recData',
      s: sessionId,
      seq: chunkSeq,
      i: index,
      n: chunkCount,
      chunk: json.slice(index * CHUNK_CHARS, (index + 1) * CHUNK_CHARS),
    });
}
/** Shows or hides the red '● REC' mark in the corner. */
function showRecMark(isOn) {
  isOn && !recMark
    ? ((recMark = document.createElement('div')),
      (recMark.className = 'recmark'),
      (recMark.textContent = '\u25CF REC'),
      (recMark.title = 'Recorded for the event video while you are in the event voice channel'),
      (recMark.style.cssText =
        'position:fixed;right:8px;bottom:calc(8px + env(safe-area-inset-bottom));z-index:99999;font:700 10px/1 sans-serif;letter-spacing:1px;color:#ff5a5a;background:rgba(0,0,0,.55);padding:4px 6px;border-radius:3px;pointer-events:none'),
      document.body.append(recMark))
    : !isOn && recMark && (recMark.remove(), (recMark = null));
}
/** Starts (loading rrweb on first use) or stops recording; send is the transport for its messages. */
async function setRecording(isOn, send) {
  if (((sendRecording = send), !isOn)) {
    if (stopRecording) {
      try {
        stopRecording();
      } catch {}
      ((stopRecording = null), flush());
    }
    (clearInterval(flushTimer), (flushTimer = null), showRecMark(false));
    return;
  }
  if (stopRecording) return;
  let rrweb;
  try {
    rrweb = await import('/rrweb-record.js');
  } catch (error) {
    console.warn('[rec] could not load', error);
    return;
  }
  stopRecording ||
    ((sessionId = Date.now().toString(36) + Math.random().toString(36).slice(2, 8)),
    (chunkSeq = 0),
    (events = []),
    showRecMark(true),
    (stopRecording =
      rrweb.record({
        emit: (event) => {
          (events.push(event), events.length > 400 && flush());
        },
        maskAllInputs: true,
        recordCanvas: false,
        collectFonts: false,
        inlineImages: false,
        sampling: {
          mousemove: 80,
          mouseInteraction: true,
          scroll: 150,
          media: 800,
          input: 'last',
        },
        checkoutEveryNms: 10 * 6e4,
        blockClass: 'rr-block',
        ignoreClass: 'rr-ignore',
      }) || null),
    clearInterval(flushTimer),
    (flushTimer = setInterval(flush, 4e3)),
    addEventListener('pagehide', flush));
}
const recordingNow = () => !!stopRecording;
/** Adds a custom event (tag, payload) to the recording, if recording. */
async function recNote(tag, payload) {
  if (stopRecording)
    try {
      (await import('/rrweb-record.js')).record.addCustomEvent(tag, payload || {});
    } catch {}
}
export { ack, pending, pump, recNote, recordingNow, sendSafe, setRecording };
