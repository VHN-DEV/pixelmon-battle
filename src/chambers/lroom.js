// The chamber host: opens one of the six chamber puzzles in its own element when the server asks for it, sends the solution
// back and shows the server's answer. app.js imports this module when a server message has a room: openRoom(request, send),
// where request is { room, key, dex, endText, and for some rooms push, prefix, retry, types } and send() sends a message to
// the server. A solved room sends { t: 'chamberSolve', key, moves }; the server's reply goes to onChamber(). While a room is
// open, its key, pointer and resize events are recorded with times and sent in chunks as 'roomTrace' messages.

import { sendSafe } from '../online/eventrec.js';
import { createChamber, CHAMBER_CSS } from './chamber.js';
import { ROWS as ROCK_ROWS } from './rockroom.js';
import { createIceChamber, ICE_CSS } from './icechamber.js';
import { ROWS as ICE_ROWS } from './iceroom.js';
import { createMirrorChamber, MIRROR_CSS } from './mirrorchamber.js';
import { ROWS as MIRROR_ROWS, GROUPS as MIRROR_GROUPS } from './mirrorroom.js';
import { createElekiChamber, ELEKI_CSS } from './elekichamber.js';
import { ROWS as ELEKI_ROWS, WIRES as ELEKI_WIRES } from './elekiroom.js';
import { createDragoChamber, DRAGO_CSS } from './dragochamber.js';
import { ROWS as DRAGO_ROWS, KEYS as DRAGO_KEYS, RETRY as DRAGO_RETRY } from './dragoroom.js';
import { createGigasChamber, GIGAS_CSS } from './gigaschamber.js';
import { HALLS } from './gigasroom.js';
// Each room kind: make (the chamber's create function), css (its styles) and opts(request) (its options).
const ROOMS = {
    rock: {
      make: createChamber,
      css: CHAMBER_CSS,
      opts: (request) => ({
        rows: ROCK_ROWS,
        push: request.push !== false,
        ...(request.prefix
          ? {
              prefix: request.prefix,
            }
          : {}),
      }),
    },
    ice: {
      make: createIceChamber,
      css: ICE_CSS,
      opts: () => ({
        rows: ICE_ROWS,
      }),
    },
    steel: {
      make: createMirrorChamber,
      css: MIRROR_CSS,
      opts: () => ({
        rows: MIRROR_ROWS,
        groups: MIRROR_GROUPS,
      }),
    },
    electric: {
      make: createElekiChamber,
      css: ELEKI_CSS,
      opts: () => ({
        room: {
          rows: ELEKI_ROWS,
          wires: ELEKI_WIRES,
        },
      }),
    },
    gigas: {
      make: createGigasChamber,
      css: GIGAS_CSS,
      opts: () => ({
        halls: HALLS,
      }),
    },
    dragon: {
      make: createDragoChamber,
      css: DRAGO_CSS,
      opts: (request) => ({
        room: {
          rows: request.retry ? DRAGO_RETRY : DRAGO_ROWS,
          keys: DRAGO_KEYS,
        },
        types: request.types || [],
      }),
    },
  },
  // The room kinds (and 'host') whose styles are already in the page.
  addedStyles = new Set();
// The open room: { key, host (its element), room (the chamber's API, once made), note (the answer note), trace }.
let current = null;
/**
 * Closes any open room, then opens the one request asks for (adding its styles once) and starts recording its trace.
 * @returns {Promise<boolean>} false when the room kind is unknown, making it failed, or another room was opened meanwhile
 */
async function openRoom(request, send) {
  closeRoom();
  const kind = ROOMS[request.room];
  if (!kind) return false;
  (addedStyles.has(request.room) ||
    (document.head.append(
      Object.assign(document.createElement('style'), {
        textContent: kind.css,
      }),
    ),
    addedStyles.add(request.room)),
    addedStyles.has('host') ||
      (document.head.append(
        Object.assign(document.createElement('style'), {
          textContent: HOST_CSS,
        }),
      ),
      addedStyles.add('host')));
  const host = document.createElement('div');
  ((host.className = 'lroom'), document.body.append(host));
  const note = document.createElement('div');
  ((note.className = 'lroom-note'), (note.hidden = true));
  const session = (current = {
    key: request.key,
    host: host,
    room: null,
    note: note,
  });
  startTrace(session, request, send);
  try {
    session.room = await kind.make(host, {
      ...kind.opts(request),
      dex: request.dex,
      endText: request.endText,
      onLeave: () => closeRoom(),
      onSolved: (result) => {
        current === session &&
          result?.moves &&
          (record(session, 'solved', result.moves.length),
          flushTrace(session),
          send({
            t: 'chamberSolve',
            key: request.key,
            moves: result.moves,
          }));
      },
    });
  } catch (error) {
    return (console.error(error), current === session && closeRoom(), false);
  }
  return current !== session ? (session.room.destroy(), false) : (host.append(note), true);
}
/** Closes the open room, if any: records 'close', stops and flushes the trace, destroys the chamber and removes its element. */
function closeRoom() {
  const session = current;
  if (((current = null), !!session)) {
    (record(session, 'close'), stopTrace(session));
    try {
      session.room?.destroy();
    } catch {}
    session.host.remove();
  }
}
// Whether a room is open, and the open room's chamber API (or null).
const roomOpen = () => !!current,
  roomNow = () => current?.room || null;
/**
 * Handles the server's reply for the open room ({ key, error, solved }) and records it. An error is shown in the note for
 * 2.2 s, then the room restarts.
 * @returns {boolean} false when no room is open or the reply is for another key (app.js then handles it itself)
 */
function onChamber(reply) {
  const session = current;
  return !session || reply.key !== session.key
    ? false
    : (record(session, reply.error ? 'refused' : reply.solved ? 'accepted' : 'answer', reply.error || null),
      reply.error &&
        ((session.note.textContent = reply.error),
        (session.note.hidden = false),
        setTimeout(() => {
          current === session && ((session.note.hidden = true), record(session, 'restart'), session.room?.restart());
        }, 2200)),
      true);
}
// Adds an event to the session's trace: [ms since the trace started, type, ...data].
const record = (session, type, ...data) => {
  session?.trace && session.trace.ev.push([Math.round(performance.now() - session.trace.t0), type, ...data]);
};
/**
 * Starts the session's trace: an id (s), an 'open' event with the request and the screen, then key down ('k') and up ('u'),
 * pointer down ('p'), move ('m', while down, at most every 30 ms) and up ('r') in host pixels, and resizes ('size'). The
 * events are flushed every 5 s.
 */
function startTrace(session, request, send) {
  const trace = (session.trace = {
    t0: performance.now(),
    ev: [],
    s: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    send: send,
    key: request.key,
    down: false,
    lastMove: 0,
  });
  record(session, 'open', {
    room: request.room,
    retry: !!request.retry,
    prefix: request.prefix || null,
    push: request.push ?? null,
    types: request.types || null,
    dex: request.dex || null,
    w: innerWidth,
    h: innerHeight,
    dpr: devicePixelRatio || 1,
    touch: matchMedia('(pointer: coarse)').matches,
  });
  const hostRect = () => session.host.getBoundingClientRect(),
    onKeyDown = (event) => record(session, 'k', event.key, event.code),
    onKeyUp = (event) => record(session, 'u', event.key, event.code),
    onPointerDown = (event) => {
      trace.down = true;
      const rect = hostRect();
      record(session, 'p', Math.round(event.clientX - rect.left), Math.round(event.clientY - rect.top));
    },
    onPointerMove = (event) => {
      if (!trace.down) return;
      const now = performance.now();
      if (now - trace.lastMove < 30) return;
      trace.lastMove = now;
      const rect = hostRect();
      record(session, 'm', Math.round(event.clientX - rect.left), Math.round(event.clientY - rect.top));
    },
    onPointerUp = (event) => {
      trace.down = false;
      const rect = hostRect();
      record(session, 'r', Math.round(event.clientX - rect.left), Math.round(event.clientY - rect.top));
    },
    onResize = () => record(session, 'size', innerWidth, innerHeight);
  (addEventListener('keydown', onKeyDown, true),
    addEventListener('keyup', onKeyUp, true),
    addEventListener('resize', onResize),
    session.host.addEventListener('pointerdown', onPointerDown, true),
    addEventListener('pointermove', onPointerMove, true),
    addEventListener('pointerup', onPointerUp, true),
    (trace.off = () => {
      (removeEventListener('keydown', onKeyDown, true),
        removeEventListener('keyup', onKeyUp, true),
        removeEventListener('resize', onResize),
        session.host.removeEventListener('pointerdown', onPointerDown, true),
        removeEventListener('pointermove', onPointerMove, true),
        removeEventListener('pointerup', onPointerUp, true));
    }),
    (trace.timer = setInterval(() => flushTrace(session), 5e3)));
}
// Sends up to 4000 waiting trace events as one 'roomTrace' message, through eventrec's sendSafe.
function flushTrace(session) {
  const trace = session?.trace;
  if (!trace || !trace.ev.length) return;
  const events = trace.ev.splice(0, 4e3);
  try {
    sendSafe(trace.send, {
      t: 'roomTrace',
      key: trace.key,
      s: trace.s,
      ev: events,
    });
  } catch {}
}
// Stops the session's trace: the timer and the listeners, then flushes what is left.
function stopTrace(session) {
  const trace = session?.trace;
  trace && (clearInterval(trace.timer), trace.off?.(), flushTrace(session), (session.trace = null));
}
// Styles of the room's element and of the answer note.
const HOST_CSS = `
.lroom{z-index:9000}
.lroom-note{position:absolute;left:50%;bottom:calc(28px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:2;font-size:12px;letter-spacing:2px;color:#ecd6aa;background:rgba(0,0,0,.8);padding:10px 16px;border:2px solid rgba(255,255,255,.15);pointer-events:none;text-align:center;max-width:calc(100% - 32px)}
.lroom-note[hidden]{display:none}
`;
export { closeRoom, onChamber, openRoom, roomNow, roomOpen };
