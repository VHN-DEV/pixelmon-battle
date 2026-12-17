// The reward moment: something worth stopping for is won (a badge, a new Pokémon, a key item), and the game stops for it. It lands
// big over turning rays, its name and where it came from come up beside it, and a line says what it means. Plain DOM over the map;
// the picture is pixel art at a whole-number size. A, B, Enter or a tap closes it once it has landed (it is already in the save).
//   playMoment({ host, art, tint, kick, name, from, note: { tag, text }, row, reveal, sfx, label }) -> Promise
//     art: a canvas at its own pixels; row: an element shown under it (the badge case); reveal(): called as the row's turn comes
//   playBadge({ host, id, name, order, total, gym, leader, unlock, ids, have, sfx, blip }) -> Promise
//     ids: the eight gym ids in order; have: the ids won (the new one among them)
import * as CTL from '/adventure/controls.js';
import { badgeCanvas, badgeCanvasBig, BADGE_TINT } from '/adventure/badges.js';

const CSS = `
  .bm { position: fixed; inset: 0; z-index: 1700; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: clamp(12px, 3.2vh, 30px); overflow: hidden; box-sizing: border-box; padding: 3vh 4vw;
    background: radial-gradient(circle at 50% 40%, #2a3466 0, #141834 48%, #070914 100%); color: #fff; font-family: Nunito, system-ui, sans-serif; opacity: 0; transition: opacity .25s; user-select: none; -webkit-user-select: none; touch-action: manipulation; }
  .bm.on { opacity: 1; }
  .bm canvas { image-rendering: pixelated; display: block; }
  .bm-main { position: relative; display: flex; flex-direction: column; align-items: center; gap: clamp(10px, 2.6vh, 24px); text-align: center; }
  .bm-badge { position: relative; flex: none; }
  .bm-rays { position: absolute; left: 50%; top: 50%; width: 220vmax; height: 220vmax; margin: -110vmax 0 0 -110vmax; pointer-events: none; opacity: 0; transition: opacity .7s;
    background: repeating-conic-gradient(color-mix(in srgb, var(--tint) 30%, transparent) 0 6deg, transparent 6deg 18deg);
    -webkit-mask: radial-gradient(circle, #000 0, rgba(0,0,0,.55) 9%, transparent 24%); mask: radial-gradient(circle, #000 0, rgba(0,0,0,.55) 9%, transparent 24%); animation: bm-spin 50s linear infinite; }
  .bm.lit .bm-rays { opacity: 1; }
  .bm-glow { position: absolute; inset: -34%; border-radius: 50%; background: radial-gradient(circle, color-mix(in srgb, var(--tint) 55%, transparent) 0, transparent 68%); opacity: 0; transition: opacity .5s; pointer-events: none; }
  .bm.lit .bm-glow { opacity: .75; }
  .bm-art { position: relative; transform: scale(2.8); opacity: 0; filter: brightness(0) invert(1); }
  .bm.drop .bm-art { animation: bm-drop .62s cubic-bezier(.2, 1.25, .35, 1) forwards; }
  .bm-shine { position: absolute; left: 0; top: 0; opacity: 0; pointer-events: none; -webkit-mask: linear-gradient(115deg, transparent 42%, #000 50%, transparent 58%) 130% 0 / 300% 100% no-repeat; mask: linear-gradient(115deg, transparent 42%, #000 50%, transparent 58%) 130% 0 / 300% 100% no-repeat; }
  .bm.lit .bm-shine { opacity: .9; animation: bm-shine 2.8s ease-in-out .5s infinite; }
  .bm-star { position: absolute; width: 10px; height: 10px; margin: -5px; background: #fff7c8; clip-path: polygon(50% 0, 62% 38%, 100% 50%, 62% 62%, 50% 100%, 38% 62%, 0 50%, 38% 38%); opacity: 0; pointer-events: none; }
  .bm.lit .bm-star { animation: bm-twinkle 1.9s ease-in-out infinite; }
  .bm-text { display: flex; flex-direction: column; align-items: inherit; gap: 4px; min-width: 0; }
  .bm-text > * { opacity: 0; transform: translateY(10px); transition: opacity .35s, transform .35s; }
  .bm.lit .bm-text > * { opacity: 1; transform: none; }
  .bm.lit .bm-text > :nth-child(2) { transition-delay: .1s; } .bm.lit .bm-text > :nth-child(3) { transition-delay: .2s; } .bm.lit .bm-text > :nth-child(4) { transition-delay: .45s; }
  .bm-kick { font-weight: 900; font-size: clamp(12px, 1.5vw, 15px); letter-spacing: .16em; color: var(--tint); }
  .bm-name { font-weight: 900; font-size: clamp(30px, 5vw, 58px); line-height: 1.05; text-shadow: 0 3px 0 rgba(4,6,16,.7); }
  .bm-from { font-weight: 800; font-size: clamp(14px, 1.7vw, 19px); color: #c3c9e0; }
  .bm-open { display: inline-flex; align-items: center; gap: 10px; margin-top: 10px; padding: 8px 14px 8px 8px; border-radius: 12px; background: rgba(9,11,24,.72); box-shadow: inset 0 0 0 2px rgba(255,255,255,.1); font-weight: 800; font-size: clamp(13px, 1.5vw, 16px); color: #eef0fa; text-align: left; max-width: min(560px, 88vw); }
  .bm-open b { flex: none; padding: 3px 9px; border-radius: 8px; background: var(--tint); color: #10132a; font-weight: 900; font-size: .82em; letter-spacing: .08em; }
  .bm-case { position: relative; display: flex; gap: 8px; padding: 10px 12px; border-radius: 14px; background: rgba(9,11,24,.8); box-shadow: inset 0 0 0 3px #2f3757, 0 5px 0 rgba(4,6,14,.5); opacity: 0; transform: translateY(12px); transition: opacity .35s .55s, transform .35s .55s; }
  .bm.lit .bm-case { opacity: 1; transform: none; }
  .bm-slot { position: relative; padding: 5px; border-radius: 9px; background: #10142a; box-shadow: inset 0 2px 0 rgba(0,0,0,.45); }
  .bm-slot.new { box-shadow: inset 0 0 0 2px var(--tint), inset 0 2px 0 rgba(0,0,0,.45); }
  .bm-slot.pop canvas { animation: bm-pop .45s cubic-bezier(.2, 1.6, .4, 1); }
  .bm-hint { font-weight: 800; font-size: 14px; color: #dfe4f6; opacity: 0; transition: opacity .3s; }
  .bm.ready .bm-hint { opacity: 1; animation: bm-blink 1.5s ease-in-out .3s infinite; }
  @keyframes bm-spin { to { transform: rotate(360deg); } }
  @keyframes bm-drop { 0% { transform: scale(2.8); opacity: 0; filter: brightness(0) invert(1); } 55% { transform: scale(.94); opacity: 1; filter: brightness(0) invert(1); } 75% { transform: scale(1.04); filter: none; } 100% { transform: none; opacity: 1; filter: none; } }
  @keyframes bm-shine { 0% { -webkit-mask-position: 130% 0; mask-position: 130% 0; } 45%, 100% { -webkit-mask-position: -30% 0; mask-position: -30% 0; } }
  @keyframes bm-twinkle { 0%, 100% { opacity: 0; transform: scale(.3); } 50% { opacity: 1; transform: scale(1); } }
  @keyframes bm-pop { 0% { transform: scale(2.2); } 100% { transform: none; } }
  @keyframes bm-blink { 50% { opacity: .6; } }
  @media (max-height: 520px) { .bm { gap: 10px; padding: 2vh 4vw; } .bm-main { flex-direction: row; gap: 26px; text-align: left; align-items: center; } .bm-text { align-items: flex-start; } .bm-open { margin-top: 6px; } .bm-case { padding: 6px 8px; gap: 5px; } .bm-slot { padding: 3px; } .bm-hint { display: none; } }
  @media (prefers-reduced-motion: reduce) { .bm-rays, .bm.lit .bm-shine, .bm.lit .bm-star { animation: none; } }
`;
// a new element with an optional class and text
const makeElement = (tag, className, text) => {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text != null) element.textContent = text;
  return element;
};
// sets a canvas's CSS size to scale times its pixels
const sized = (canvas, scale) => {
  canvas.style.width = canvas.width * scale + 'px';
  canvas.style.height = canvas.height * scale + 'px';
  return canvas;
};
// a white copy of a picture's shape (the shine that sweeps over it)
const whiteSilhouette = (src) => {
  const canvas = document.createElement('canvas');
  canvas.width = src.width;
  canvas.height = src.height;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(src, 0, 0);
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  return canvas;
};

/** Plays a reward moment (arguments in the header) and resolves once it is closed. roomy: the picture may take a larger share
 *  of a tall screen (0.37 of its height, not 0.3). */
export function playMoment({ host, art, tint = '#ffd34d', kick, name, from, note, row, reveal, sfx, label, roomy = false }) {
  return new Promise((done) => {
    if (!art?.width) {
      done();
      return;
    }
    if (!document.getElementById('advBadgeStyle')) {
      const style = makeElement('style');
      style.id = 'advBadgeStyle';
      style.textContent = CSS;
      document.head.append(style);
    }
    const vw = innerWidth,
      vh = innerHeight,
      isShortScreen = vh <= 520,
      artSide = Math.max(art.width, art.height);
    const scale = Math.max(
      1,
      Math.min(12, Math.floor(Math.min(vw * (isShortScreen ? 0.2 : 0.4), vh * (isShortScreen ? 0.42 : roomy ? 0.37 : 0.3)) / artSide)),
    ); // the picture: a whole number of pixels
    const wrap = makeElement('div', 'bm');
    wrap.style.setProperty('--tint', tint);
    wrap.setAttribute('role', 'dialog');
    if (label || name) wrap.setAttribute('aria-label', label || name);
    const main = makeElement('div', 'bm-main'),
      artBox = makeElement('div', 'bm-badge'),
      shine = sized(whiteSilhouette(art), scale);
    sized(art, scale);
    art.classList.add('bm-art');
    shine.classList.add('bm-shine');
    artBox.append(makeElement('div', 'bm-rays'), makeElement('div', 'bm-glow'), art, shine);
    for (let i = 0; i < 7; i++) {
      const star = makeElement('i', 'bm-star'),
        angle = (i / 7) * Math.PI * 2 + 0.5,
        radius = artSide * scale * (0.62 + 0.14 * (i % 3));
      star.style.left = `calc(50% + ${Math.round(Math.cos(angle) * radius)}px)`;
      star.style.top = `calc(50% + ${Math.round(Math.sin(angle) * radius)}px)`;
      star.style.animationDelay = `${(i * 0.37) % 1.9}s`;
      artBox.append(star);
    }
    const text = makeElement('div', 'bm-text');
    if (kick) text.append(makeElement('div', 'bm-kick', kick));
    text.append(makeElement('div', 'bm-name', name || ''));
    if (from) text.append(makeElement('div', 'bm-from', from));
    if (note?.text) {
      const noteBox = makeElement('div', 'bm-open');
      if (note.tag) noteBox.append(makeElement('b', '', note.tag));
      noteBox.append(makeElement('span', '', note.text));
      text.append(noteBox);
    }
    main.append(artBox, text);
    const hint = makeElement('div', 'bm-hint', matchMedia('(pointer: coarse)').matches ? 'Tap to go on' : 'Enter: go on');
    wrap.append(main, ...(row ? [row] : []), hint);
    (host || document.body).append(wrap);
    let ready = false,
      gone = false;
    const timers = [];
    // schedule(): a timer that close() clears, and that does nothing once closed
    const schedule = (ms, callback) =>
      timers.push(
        setTimeout(() => {
          if (!gone) callback();
        }, ms),
      );
    const close = () => {
      if (gone || !ready) return;
      gone = true;
      timers.forEach(clearTimeout);
      removeEventListener('keydown', onKey, true);
      wrap.classList.remove('on');
      setTimeout(() => {
        wrap.remove();
        done();
      }, 220);
    };
    const onKey = (event) => {
      const actions = CTL.actionsOf(event.code);
      event.preventDefault();
      event.stopPropagation();
      if (actions.includes('a') || actions.includes('b') || event.code === 'Enter' || event.code === 'Space' || event.code === 'Escape')
        close();
    }; // (every key stops here: the map must not move under it)
    addEventListener('keydown', onKey, true);
    wrap.addEventListener('pointerup', close);
    requestAnimationFrame(() => wrap.classList.add('on'));
    schedule(260, () => {
      wrap.classList.add('drop');
      try {
        sfx?.();
      } catch {}
    });
    schedule(700, () => wrap.classList.add('lit'));
    if (reveal)
      schedule(1750, () => {
        try {
          reveal();
        } catch {}
      });
    schedule(reveal ? 2100 : 1500, () => {
      ready = true;
      wrap.classList.add('ready');
    });
    schedule(60000, () => {
      ready = true;
      close();
    }); // (it closes by itself after a minute)
  });
}

/** A badge won: its hero picture, "BADGE n OF total", the leader and the gym, what it unlocks, and the case of badges under it
 *  where the new one lights up as its turn comes. */
export function playBadge({ host, id, name, order, total = 8, gym, leader, unlock, ids = [], have = [], sfx, blip }) {
  const slotScale = innerWidth < 520 ? 1 : 2,
    row = ids.length ? makeElement('div', 'bm-case') : null,
    owned = new Set(have);
  let slotNew = null; // the row of eight: the new one dark until its turn
  for (const gymId of ids) {
    const slot = makeElement('div', 'bm-slot' + (gymId === id ? ' new' : ''));
    slot.append(sized(badgeCanvas(gymId, gymId === id || !owned.has(gymId)), slotScale));
    if (gymId === id) slotNew = slot;
    row.append(slot);
  }
  return playMoment({
    host,
    art: badgeCanvasBig(id),
    tint: BADGE_TINT[id],
    /* (the hero picture: three times the grain, not the small one blown up) */ kick: order ? `BADGE ${order} OF ${total}` : 'GYM BADGE',
    name: name || 'Badge',
    label: `${name} received`,
    from: [leader ? `Won from Gym Leader ${leader}` : '', gym || ''].filter(Boolean).join(' · '),
    note: unlock ? { tag: 'NEW', text: unlock } : null,
    row,
    sfx,
    reveal: slotNew
      ? () => {
          slotNew.replaceChildren(sized(badgeCanvas(id), slotScale));
          slotNew.classList.add('pop');
          blip?.();
        }
      : null,
  });
}
