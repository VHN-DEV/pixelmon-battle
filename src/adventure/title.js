// The title screen (the blind visual review, 2026-12-06: "there is no title screen"): the Asterra logo over the living town
// (web/adventure/ow.js vistaOn: the camera drifts over Brackwater), "press start", then the three save files as cards that show
// the run: who, where, the party, the badges, the time. ow.js owns the flow (what a file does once chosen); this is the view.
import { logoCanvas } from '/adventure/logo.js';
import { badgeCanvas, BADGE_IDS } from '/adventure/badges.js'; // (a file's card shows the badges themselves)

const CSS = `
  /* (--ht-side: the town fades into the dark at both sides, so on a wide phone the bars beside the 16:9 world read as part of the title) */
  .ht { --ht-h: calc(var(--hl-ar, 1.7778) * 50vh); --ht-side: linear-gradient(90deg, #080a1a 0, #080a1a calc(50vw - var(--ht-h)), rgba(8,10,26,0) calc(50vw - var(--ht-h) + 9vw), rgba(8,10,26,0) calc(50vw + var(--ht-h) - 9vw), #080a1a calc(50vw + var(--ht-h)), #080a1a 100%); position: absolute; inset: 0; z-index: 1; display: flex; flex-direction: column; align-items: center; overflow: hidden; color: #fff; font-family: Nunito, system-ui, sans-serif; opacity: 0; transition: opacity .45s; user-select: none; -webkit-user-select: none; }
  .ht.on { opacity: 1; }
  .ht::before { content: ''; position: absolute; inset: 0; pointer-events: none; transition: background-color .25s; background: var(--ht-side), linear-gradient(180deg, rgba(9,12,32,.94) 0%, rgba(11,15,40,.9) 46%, rgba(12,17,44,.55) 58%, rgba(12,17,44,0) 70%, rgba(8,10,26,0) 78%, rgba(8,10,26,.7) 100%); }   /* (the blind judges, 2026-12-06: houses slid in under the logo. The logo has a band of dark sky of its own, and the town lives below it) */
  .ht::after { content: ''; position: absolute; inset: 0; pointer-events: none; background: #05060c; opacity: 0; transition: opacity .3s; } .ht.black::after { opacity: 1; }
  .ht.files::before { background: var(--ht-side), linear-gradient(180deg, rgba(9,12,32,.94) 0%, rgba(9,12,32,.9) 20%, rgba(8,10,26,.72) 34%, rgba(8,10,26,.66) 100%); }   /* (the files: the town dimmed under the cards) */
  .ht.dim::before { background: var(--ht-side), linear-gradient(180deg, rgba(9,12,32,.94) 0%, rgba(8,10,26,.84) 100%); }   /* (a question about a file: darker still, and the cards stay whole) */
  .ht-logo { position: relative; flex: none; margin-top: 13vh; image-rendering: pixelated; filter: drop-shadow(0 6px 0 rgba(6,8,20,.4)); transition: width .4s, height .4s, margin-top .4s; animation: htIn .7s cubic-bezier(.2,1.5,.4,1) both, htFloat 5s ease-in-out .7s infinite; }
  .ht.files .ht-logo { margin-top: max(10px, 3vh); animation: none; }
  @keyframes htIn { from { transform: translateY(-40px) scale(.9); opacity: 0; } }
  @keyframes htFloat { 50% { transform: translateY(5px); } }
  .ht-press { position: absolute; left: 0; right: 0; bottom: 17vh; text-align: center; font-weight: 900; font-size: clamp(18px, 2.6vw, 30px); letter-spacing: .06em; text-shadow: 0 3px 0 rgba(6,8,20,.75), 0 0 14px rgba(6,8,20,.6); animation: htBlink 1.5s steps(1) infinite; }
  .ht-press span { display: inline-block; padding: 1px 12px; border-radius: 8px; background: #fff6dc; color: #181b3a; text-shadow: none; box-shadow: 0 3px 0 rgba(6,8,20,.6); }
  @keyframes htBlink { 60% { opacity: .45; } }   /* (it dims, never goes out: a first look at the title always finds it. Round 4) */
  .ht.files .ht-press { display: none; }
  .ht-files { position: relative; display: none; gap: clamp(8px, 1.4vw, 18px); margin: auto 0; padding: 0 12px; align-items: stretch; transition: opacity .25s, filter .25s; }
  .ht.files .ht-files { display: flex; }
  .ht.dim .ht-files { filter: brightness(.5) saturate(.6); pointer-events: none; }   /* (solid, never see-through: the town showed through the faded cards) */
  .ht.bare .ht-files, .ht.bare .ht-hint, .ht.dim .ht-hint { visibility: hidden; }
  .ht-card { position: relative; width: min(310px, 30vw); box-sizing: border-box; display: flex; flex-direction: column; gap: 8px; padding: 12px 14px 14px; text-align: left; border-radius: 14px; border: 3px solid #2f3757; background: #0f1322; box-shadow: 0 6px 0 rgba(4,6,14,.5); cursor: pointer; transition: border-color .14s, box-shadow .14s; }
  .ht-card.sel { border-color: #d6f531; box-shadow: 0 6px 0 rgba(4,6,14,.5), 0 0 0 4px rgba(214,245,49,.22), 0 0 26px rgba(214,245,49,.2); }   /* (the three cards stay in one line: the chosen one is marked by its ring alone) */
  .ht-card:not(.sel) > * { opacity: .78; }
  .ht-top { display: flex; align-items: center; justify-content: space-between; gap: 6px; font-weight: 900; font-size: 13px; letter-spacing: .12em; color: #9aa3c4; }
  .ht-mode { font-style: normal; letter-spacing: .02em; padding: 2px 9px; border-radius: 8px; color: #fff; background: #1f7a78; font-size: 12px; white-space: nowrap; }
  .ht-mode.nz { background: #a8211a; } .ht-mode.lost { background: #555a6a; }
  .ht-body { display: flex; align-items: center; gap: 10px; min-width: 0; }
  .ht-hero { flex: none; width: 64px; height: 64px; image-rendering: pixelated; border-radius: 10px; background: linear-gradient(180deg, #2a3660, #1b2140); }
  .ht-info { display: flex; flex-direction: column; min-width: 0; gap: 1px; }
  .ht-info b { font-weight: 900; font-size: 21px; line-height: 1.15; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .ht-info span { font-weight: 700; font-size: 14px; color: #c3c9e0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .ht-info span.t { color: #8f98b8; font-size: 13px; }
  .ht-party { display: flex; justify-content: space-between; gap: 3px; }
  .ht-party > * { flex: none; width: 32px; height: 32px; padding: 2px; box-sizing: content-box; border-radius: 8px; background: rgba(255,255,255,.07); image-rendering: pixelated; }   /* (a party picture at its own size: whole pixels) */
  .ht-party i { background: none; box-shadow: inset 0 0 0 2px rgba(255,255,255,.08); }
  .ht-badges { display: flex; gap: 5px; align-items: center; }
  .ht-badges i { flex: none; width: 12px; height: 12px; transform: rotate(45deg); margin: 2px; border-radius: 2px; background: #262c44; box-shadow: inset 0 0 0 2px #39415f; }
  .ht-badges i.on { background: linear-gradient(135deg, #fff4c8, #ffbe2e 55%, #e8820f); box-shadow: inset 0 0 0 2px #181b3a, 0 0 6px rgba(255,200,60,.5); }
  .ht-badges span { margin-left: auto; font-weight: 800; font-size: 12px; color: #8f98b8; white-space: nowrap; }
  .ht-badges.art { gap: 3px; } .ht-badges.art canvas { flex: none; width: 24px; height: 24px; image-rendering: pixelated; } @media (max-width: 1000px) { .ht-badges.art span { display: none; } }
  .ht-card.empty { align-items: center; justify-content: center; text-align: center; border-style: dashed; background: #0c0f1c; min-height: 150px; }
  .ht-card.empty .ht-top { position: absolute; left: 14px; right: 14px; top: 12px; }
  .ht-plus { width: 46px; height: 46px; border-radius: 50%; display: grid; place-items: center; background: #2a3044; font-weight: 900; font-size: 30px; line-height: 1; color: #d6f531; }
  .ht-card.empty > b { font-weight: 900; font-size: 20px; } .ht-card.empty small { font-weight: 700; font-size: 13px; color: #8f98b8; }
  .ht-hint { position: relative; display: none; margin-bottom: max(10px, 3vh); padding: 4px 14px; border-radius: 999px; background: rgba(13,16,29,.92); font-weight: 800; font-size: 14px; color: #c3c9e0; }
  .ht.files .ht-hint { display: block; } @media (pointer: coarse) { .ht-hint { visibility: hidden; } }
  @media (max-height: 520px) { .ht-card { padding: 8px 10px 10px; gap: 6px; border-radius: 12px; } .ht-party > * { padding: 1px; } .ht-info b { font-size: 17px; } .ht-info span { font-size: 12px; } .ht-info span.t { font-size: 11px; }
    .ht-top { font-size: 11px; } .ht-mode { font-size: 11px; padding: 1px 7px; } .ht-card.empty { min-height: 110px; } .ht-press { bottom: 12vh; } .ht-logo { margin-top: 9vh; } .ht-hint { display: none !important; } }
  @media (orientation: portrait) and (max-width: 700px) { .ht-files { flex-direction: column; } .ht-card { width: min(310px, 86vw); } }
  #adventure.hl-titling :is(.hl-tr, .hl-name, .hl-goal, .hl-menubtn, .hl-flybtn, .hl-pad) { visibility: hidden; }
  #adventure#adventure.hl-titling .hl-exit { z-index: 2; }
  #adventure.hl-titling .hl-choice:not(.yn) { right: 50%; transform: translateX(50%); }   /* (a Yes / No keeps its one home, at the speech box's right end. Round 4) */
`;
const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
};
const clock = (ms) => {
  const t = Math.floor((ms || 0) / 60000);
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
};

// host: the adventure's wrap; before: the node the title sits under (the speech box); hero(canvas, trainerKey) and icon(canvas, monKey)
// draw the game's own sprites; mapName(id); blip(): the menu's tick
export function createTitle({ host, before, hero, icon, mapName, blip }) {
  if (!document.getElementById('advTitleStyle')) {
    const s = el('style');
    s.id = 'advTitleStyle';
    s.textContent = CSS;
    document.head.append(s);
  }
  const coarse = matchMedia('(pointer: coarse)').matches;
  const root = el('div', 'ht'),
    logo = logoCanvas(),
    press = el('div', 'ht-press'),
    files = el('div', 'ht-files'),
    hint = el('div', 'ht-hint', 'Enter: choose · Esc: back');
  logo.classList.add('ht-logo');
  if (coarse) press.textContent = 'Tap to start';
  else {
    press.append('Press ', el('span', '', 'Enter'));
  }
  root.append(logo, press, files, hint);
  host.insertBefore(root, before);
  // the logo's pixels stay whole pixels: a whole-number scale for the size of the window, big on the first screen, small above the files
  const size = () => {
    const big = !root.classList.contains('files'),
      vw = innerWidth,
      vh = innerHeight;
    const k = big
      ? Math.max(2, Math.min(6, Math.floor(Math.min((vw * 0.62) / logo.width, (vh * 0.42) / logo.height))))
      : Math.max(1, Math.min(3, Math.floor(Math.min((vw * 0.3) / logo.width, (vh * 0.2) / logo.height))));
    logo.style.width = logo.width * k + 'px';
    logo.style.height = logo.height * k + 'px';
  };
  size();
  addEventListener('resize', size);
  requestAnimationFrame(() => root.classList.add('on'));
  let onKey = null,
    gone = false;
  const card = (sl, i) => {
    const c = el('div', 'ht-card' + (sl.empty ? ' empty' : ''));
    c.setAttribute('role', 'button');
    const top = el('div', 'ht-top');
    top.append(el('b', '', `FILE ${sl.slot}`));
    c.append(top);
    if (sl.empty) {
      c.append(el('div', 'ht-plus', '+'), el('b', '', 'New Game'), el('small', '', 'Empty file'));
      return c;
    }
    const nz = sl.mode === 'nuzlocke';
    top.append(
      el(
        'i',
        'ht-mode' + (nz ? (sl.lost || sl.over ? ' lost' : ' nz') : ''),
        nz ? (sl.lost || sl.over ? 'Nuzlocke, lost' : 'Nuzlocke') : 'Adventure',
      ),
    );
    const body = el('div', 'ht-body'),
      hc = el('canvas', 'ht-hero');
    hc.width = 32;
    hc.height = 32;
    hero(hc, sl.trainer || null);
    const info = el('div', 'ht-info');
    info.append(
      el('b', '', sl.name || 'Trainer'),
      el('span', '', mapName(sl.map)),
      el('span', 't', `${clock(sl.playMs)} played${nz ? ` · ${sl.fallen} fallen` : ''}`),
    );
    body.append(hc, info);
    c.append(body);
    if (Array.isArray(sl.party)) {
      const row = el('div', 'ht-party');
      for (let k = 0; k < 6; k++) {
        const p = sl.party[k];
        if (!p) {
          row.append(el('i'));
          continue;
        }
        const pc = el('canvas');
        pc.width = 32;
        pc.height = 32;
        icon(pc, p.key);
        row.append(pc);
      }
      c.append(row);
    }
    const bd = el('div', 'ht-badges'),
      ids = Array.isArray(sl.badgeIds) ? BADGE_IDS.slice(0, 8) : null;
    if (ids) {
      bd.classList.add('art');
      const got = new Set(sl.badgeIds);
      for (const g of ids) bd.append(badgeCanvas(g, !got.has(g)));
    } // (the badges themselves, dark until won)
    else for (let k = 0; k < 8; k++) bd.append(el('i', k < sl.badges ? 'on' : ''));
    bd.append(el('span', '', `${sl.badges} badge${sl.badges === 1 ? '' : 's'}`));
    c.append(bd);
    return c;
  };
  return {
    key: (k) => onKey?.(k),
    // the first screen: the logo and "press start"; resolves on A / Enter / a tap anywhere
    press() {
      root.classList.remove('files', 'dim', 'bare');
      size();
      return new Promise((res) => {
        const done = () => {
            onKey = null;
            root.removeEventListener('pointerdown', tap);
            blip?.();
            res();
          },
          tap = (e) => {
            e.preventDefault();
            done();
          };
        onKey = (k) => {
          if (k === 'a') done();
        };
        root.addEventListener('pointerdown', tap);
      });
    },
    // the save files: resolves the chosen index, or null (B: back to the first screen)
    files(slots, at = 0) {
      root.classList.remove('dim', 'bare');
      root.classList.add('files');
      size();
      files.replaceChildren();
      return new Promise((res) => {
        let sel = Math.max(0, Math.min(slots.length - 1, at));
        const els = slots.map(card),
          mark = () => els.forEach((e, i) => e.classList.toggle('sel', i === sel));
        const done = (i) => {
          onKey = null;
          els.forEach((e) => {
            e.onclick = e.onpointerenter = null;
          });
          if (i != null) blip?.();
          res(i);
        };
        els.forEach((e, i) => {
          e.onpointerenter = (ev) => {
            if (ev.pointerType === 'mouse') {
              sel = i;
              mark();
            }
          };
          e.onclick = () => {
            sel = i;
            mark();
            done(i);
          };
        });
        files.append(...els);
        mark();
        onKey = (k) => {
          const n = slots.length;
          if (k === 'left' || k === 'up') sel = (sel - 1 + n) % n;
          else if (k === 'right' || k === 'down') sel = (sel + 1) % n;
          else if (k === 'a') return done(sel);
          else if (k === 'b') return done(null);
          mark();
        };
      });
    },
    dim(on) {
      root.classList.toggle('dim', !!on);
    }, // (a question about the chosen file is up: the cards step back)
    bare(on) {
      root.classList.toggle('bare', !!on);
    }, // (the new game's questions: the logo alone)
    cover() {
      onKey = null;
      root.classList.add('black');
      return new Promise((r) => setTimeout(r, 330));
    }, // (to black, before the world changes under it)
    // fades out and is gone
    close() {
      if (gone) return Promise.resolve();
      gone = true;
      onKey = null;
      removeEventListener('resize', size);
      root.classList.remove('on');
      return new Promise((r) =>
        setTimeout(() => {
          root.remove();
          r();
        }, 460),
      );
    },
  };
}
