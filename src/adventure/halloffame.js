// The Hall of Fame (the blind visual review, 2026-12-06: "the ending is four lines of text"): the League is won, and the game says
// so with a screen of its own. The team that won steps up one by one, each on its plinth with its name and level, the Champion
// stands under them with the run's time and badges, and after a press the closing words roll. Plain DOM over the map.
//   playHallOfFame({ host, name, hero(canvas), party: [{ key, name, level }], icon(canvas, key), time, badges, lines, sfx, blip }) -> Promise
//     hero / icon: draw on a 32 x 32 canvas (ow.js heroFace / fitIcon); lines: the closing words, one per row ('' = a gap)
import * as CTL from '/adventure/controls.js';

const CSS = `
  .hf { position: fixed; inset: 0; z-index: 1700; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: clamp(10px, 3vh, 30px); overflow: hidden; box-sizing: border-box; padding: 3vh 3vw;
    background: radial-gradient(ellipse at 50% -10%, rgba(255,211,77,.34) 0, rgba(255,211,77,0) 55%), linear-gradient(180deg, #1b2148 0, #0c0f24 60%, #05060e 100%); color: #fff; font-family: Nunito, system-ui, sans-serif; opacity: 0; transition: opacity .5s; user-select: none; -webkit-user-select: none; touch-action: manipulation; }
  .hf.on { opacity: 1; }
  .hf canvas { image-rendering: pixelated; display: block; }
  .hf-head { text-align: center; opacity: 0; transform: translateY(-10px); transition: opacity .5s .2s, transform .5s .2s; } .hf.on .hf-head { opacity: 1; transform: none; }
  .hf-kick { font-weight: 900; font-size: clamp(11px, 1.4vw, 15px); letter-spacing: .22em; color: #c3c9e0; }
  .hf-title { font-weight: 900; font-size: clamp(30px, 6vw, 68px); line-height: 1.05; letter-spacing: .04em; color: #ffe27a; text-shadow: 0 3px 0 #9a6a14, 0 6px 0 rgba(4,6,16,.7); }
  .hf-team { display: flex; gap: clamp(6px, 1.4vw, 16px); align-items: flex-end; }
  .hf-mon { display: flex; flex-direction: column; align-items: center; gap: 6px; width: calc(var(--px) + 34px); opacity: 0; transform: translateY(16px) scale(.9); transition: opacity .35s, transform .35s cubic-bezier(.2, 1.4, .4, 1); }
  .hf-mon.in { opacity: 1; transform: none; }
  .hf-plinth { padding: 14px 14px 10px; border-radius: 12px 12px 6px 6px; background: linear-gradient(180deg, rgba(255,226,122,.2), rgba(255,226,122,.05)); box-shadow: inset 0 0 0 2px rgba(255,211,77,.55), 0 5px 0 #9a6a14; }
  .hf-plinth canvas { width: var(--px); height: var(--px); }
  .hf-mon b { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 900; font-size: clamp(12px, 1.4vw, 16px); }
  .hf-mon span { font-weight: 800; font-size: clamp(11px, 1.2vw, 14px); color: #c3c9e0; margin-top: -4px; }
  .hf-champ { display: flex; align-items: center; gap: 16px; padding: 10px 22px 10px 12px; border-radius: 14px; background: rgba(9,11,24,.78); box-shadow: inset 0 0 0 3px #2f3757, 0 5px 0 rgba(4,6,14,.5); opacity: 0; transform: translateY(12px); transition: opacity .4s, transform .4s; }
  .hf-champ.in { opacity: 1; transform: none; }
  .hf-champ canvas { width: var(--hp); height: var(--hp); border-radius: 10px; background: #10142a; }
  .hf-champ div { display: flex; flex-direction: column; } .hf-champ i { font-style: normal; font-weight: 900; font-size: 12px; letter-spacing: .16em; color: #ffd34d; }
  .hf-champ b { font-weight: 900; font-size: clamp(22px, 3vw, 34px); line-height: 1.1; } .hf-champ span { font-weight: 800; font-size: 14px; color: #8f98b8; }
  .hf-hint { font-weight: 800; font-size: 14px; color: #dfe4f6; opacity: 0; transition: opacity .3s; } .hf.ready .hf-hint { opacity: 1; animation: hf-blink 1.5s ease-in-out .3s infinite; }
  .hf-star { position: absolute; width: 10px; height: 10px; background: #fff7c8; clip-path: polygon(50% 0, 62% 38%, 100% 50%, 62% 62%, 50% 100%, 38% 62%, 0 50%, 38% 38%); opacity: 0; animation: hf-twinkle 2.6s ease-in-out infinite; pointer-events: none; }
  .hf-roll { position: absolute; inset: 0; display: none; overflow: hidden; background: #05060e; }
  .hf.roll .hf-roll { display: block; } .hf.roll > :not(.hf-roll) { visibility: hidden; }
  .hf-lines { position: absolute; left: 0; right: 0; top: 100%; display: flex; flex-direction: column; align-items: center; gap: 10px; padding: 0 6vw; text-align: center; font-weight: 800; font-size: clamp(16px, 2.2vw, 24px); color: #e6e9f6; animation: hf-roll var(--secs) linear forwards; }
  .hf-lines b { font-weight: 900; font-size: 1.5em; color: #ffe27a; letter-spacing: .04em; } .hf-lines i { font-style: normal; font-weight: 900; font-size: .7em; letter-spacing: .18em; color: #8f98b8; margin-top: 18px; } .hf-lines u { text-decoration: none; height: 22px; }
  @keyframes hf-roll { to { transform: translateY(calc(-100% - 100vh)); } }
  @keyframes hf-twinkle { 0%, 100% { opacity: 0; transform: scale(.3); } 50% { opacity: .9; transform: scale(1); } }
  @keyframes hf-blink { 50% { opacity: .6; } }
  @media (max-height: 520px) { .hf { gap: 8px; padding: 2vh 3vw; } .hf-mon { gap: 3px; width: calc(var(--px) + 18px); } .hf-plinth { padding: 6px 6px 4px; } .hf-champ { padding: 5px 16px 5px 6px; gap: 10px; } .hf-hint { display: none; } }
  @media (prefers-reduced-motion: reduce) { .hf-star { animation: none; opacity: .5; } }
`;
const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
};
const pic = (draw) => {
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  try {
    draw(c);
  } catch {}
  return c;
};

export function playHallOfFame({ host, name, hero, party = [], icon, time, badges, lines = [], sfx, blip }) {
  return new Promise((done) => {
    if (!document.getElementById('advHofStyle')) {
      const st = el('style');
      st.id = 'advHofStyle';
      st.textContent = CSS;
      document.head.append(st);
    }
    const vw = innerWidth,
      vh = innerHeight,
      n = Math.max(1, party.length),
      short = vh <= 520;
    const k = Math.max(1, Math.min(4, Math.floor(Math.min((vw * 0.9 - n * 50) / n, vh * (short ? 0.26 : 0.22)) / 32))); // the team's pictures: a whole number of pixels
    const wrap = el('div', 'hf');
    wrap.style.setProperty('--px', 32 * k + 'px');
    wrap.style.setProperty('--hp', 32 * Math.min(k, short ? 1 : 2) + 'px');
    wrap.setAttribute('role', 'dialog');
    wrap.setAttribute('aria-label', 'Hall of Fame');
    for (let i = 0; i < 14; i++) {
      const s = el('i', 'hf-star');
      s.style.left = `${(i * 37 + 11) % 97}%`;
      s.style.top = `${(i * 23 + 5) % 62}%`;
      s.style.animationDelay = `${(i * 0.41) % 2.6}s`;
      wrap.append(s);
    }
    const head = el('div', 'hf-head');
    head.append(el('div', 'hf-kick', 'POKÉMON LEAGUE OF ASTERRA'), el('div', 'hf-title', 'HALL OF FAME'));
    const team = el('div', 'hf-team'),
      mons = party.map((p) => {
        const m = el('div', 'hf-mon'),
          pl = el('div', 'hf-plinth');
        pl.append(pic((c) => icon?.(c, p.key)));
        m.append(pl, el('b', '', p.name), el('span', '', `Lv. ${p.level}`));
        team.append(m);
        return m;
      });
    const champ = el('div', 'hf-champ'),
      tx = el('div');
    tx.append(
      el('i', '', 'CHAMPION'),
      el('b', '', name || 'Trainer'),
      el(
        'span',
        '',
        [time ? `Time ${time}` : '', badges != null ? `${badges} badge${badges === 1 ? '' : 's'}` : ''].filter(Boolean).join(' · '),
      ),
    );
    champ.append(
      pic((c) => hero?.(c)),
      tx,
    );
    const hint = el('div', 'hf-hint', matchMedia('(pointer: coarse)').matches ? 'Tap to go on' : 'Enter: go on');
    const roll = el('div', 'hf-roll'),
      rl = el('div', 'hf-lines');
    roll.append(rl);
    lines.forEach((t, i) =>
      rl.append(t === '' ? el('u') : /^#/.test(t) ? el('i', '', t.slice(1)) : i === 0 ? el('b', '', t) : el('span', '', t)),
    );
    const secs = Math.max(12, lines.length * 1.5 + 8);
    rl.style.setProperty('--secs', secs + 's');
    wrap.append(head, team, champ, hint, roll);
    (host || document.body).append(wrap);
    let stage = 0,
      gone = false;
    const timers = []; // stage 0: stepping up; 1: all shown (a press rolls the words); 2: rolling (a press ends)
    const at = (ms, f) =>
      timers.push(
        setTimeout(() => {
          if (!gone) f();
        }, ms),
      );
    const finish = () => {
      if (gone) return;
      gone = true;
      timers.forEach(clearTimeout);
      removeEventListener('keydown', key, true);
      wrap.classList.remove('on');
      setTimeout(() => {
        wrap.remove();
        done();
      }, 520);
    };
    const press = () => {
      if (stage === 1) {
        if (!lines.length) return finish();
        stage = 2;
        wrap.classList.remove('ready');
        wrap.classList.add('roll');
        at(1200, () => {
          stage = 3;
        });
        at(secs * 1000 + 600, finish);
      } else if (stage === 3) finish();
    };
    const key = (e) => {
      const acts = CTL.actionsOf(e.code);
      e.preventDefault();
      e.stopPropagation();
      if (acts.includes('a') || acts.includes('b') || e.code === 'Enter' || e.code === 'Space' || e.code === 'Escape') press();
    }; // (every key stops here)
    addEventListener('keydown', key, true);
    wrap.addEventListener('pointerup', press);
    requestAnimationFrame(() => wrap.classList.add('on'));
    at(500, () => {
      try {
        sfx?.();
      } catch {}
    });
    mons.forEach((m, i) =>
      at(900 + i * 520, () => {
        m.classList.add('in');
        try {
          blip?.();
        } catch {}
      }),
    );
    at(900 + mons.length * 520 + 300, () => champ.classList.add('in'));
    at(900 + mons.length * 520 + 1100, () => {
      stage = 1;
      wrap.classList.add('ready');
    });
  });
}
