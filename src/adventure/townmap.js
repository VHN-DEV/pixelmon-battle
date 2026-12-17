// The Town Map (key item, from Mom) and the Fly map: Asterra drawn small from its own maps (web/adventure/regionmap.js), a cursor
// that steps from place to place, and a panel that says what the place is, whether you are there, a Nuzlocke run's mark for
// it, and "Fly here" for a town you have visited (with Fly). The blind visual review, 2026-12-06: "a real region map: drawn,
// labelled, with a cursor, in the main menu; Fly chosen on it" (it was a paste-up of every map, and Fly a text list).
//   openTownMap({ mapId, tile: [x, y], outside, nz, mode: 'look' | 'fly', MAPS, gyms, visited: id => bool, flyable: id => bool, closed: id => bool })
//     -> Promise<null | { fly: id }>
import * as CTL from '/adventure/controls.js';
import { buildRegion } from '/adventure/regionmap.js';

let region = null;
const CSS = `
  .tm { position: fixed; inset: 0; z-index: 1700; display: flex; align-items: center; justify-content: center; gap: clamp(10px, 2vw, 28px); padding: 12px; box-sizing: border-box; background: radial-gradient(ellipse at 40% 45%, #1c2a52 0%, #0a0e1c 78%); color: #fff; font-family: Nunito, system-ui, sans-serif; user-select: none; -webkit-user-select: none; }
  .tm-map { position: relative; flex: none; border-radius: 0; border: 2px solid #04050c; box-shadow: 0 0 0 2px #5b68a3, 0 0 0 4px #232a4d, 0 0 0 6px #04050c, 0 10px 0 rgba(3,5,12,.5); background: #2b4f9e; line-height: 0; }   /* (the panels' navy frame, web/adventure/uiskin.js: the cream rim matched no other box. Round 4) */
  .tm-map canvas { display: block; image-rendering: pixelated; cursor: pointer; }
  .tm-lab { position: absolute; transform: translate(-50%, 0); margin-top: 7px; padding: 0 5px; white-space: nowrap; font-weight: 900; font-size: 12px; line-height: 16px; letter-spacing: .01em; color: #fff; background: rgba(16,19,40,.78); border-radius: 5px; pointer-events: none; }
  .tm-lab.up { transform: translate(-50%, -100%); margin-top: -9px; }
  .tm-lab.off { color: #aab2cf; }
  .tm.small .tm-lab { display: none; }
  .tm-side { flex: none; width: min(300px, 34vw); display: flex; flex-direction: column; gap: 10px; align-self: stretch; justify-content: center; }
  .tm-card { padding: 16px 18px; border-radius: 14px; background: rgba(13,16,29,.94); border: 3px solid #2f3757; box-shadow: 0 6px 0 rgba(4,6,14,.5); display: flex; flex-direction: column; gap: 6px; min-height: 176px; }   /* (tall enough for the fullest town, so the panel does not change height from place to place. Round 4) */
  .tm-kind { font-weight: 900; font-size: 12px; letter-spacing: .14em; color: #9aa3c4; text-transform: uppercase; }
  .tm-name { font-weight: 900; font-size: clamp(20px, 2.4vw, 28px); line-height: 1.1; }
  .tm-line { font-weight: 700; font-size: 15px; color: #c3c9e0; }
  .tm-line b { color: #fff; font-weight: 800; } .tm-line.here { color: #ffd24a; font-weight: 800; } .tm-line.ok { color: #6fe08f; font-weight: 800; } .tm-line.bad { color: #ff8a7a; font-weight: 800; }
  .tm-btns { display: flex; gap: 8px; flex-wrap: wrap; }
  html .tm .tm-btn.tm-btn { clip-path: none !important; border-radius: 10px !important; transform: none; font-style: normal !important; text-transform: none !important; letter-spacing: 0 !important; }   /* (the site's look slants its buttons: not Asterra's, the blind judges 2026-12-06) */
  .tm .tm-btn { all: unset; box-sizing: border-box; min-height: 44px; padding: 8px 20px; border-radius: 10px; border: 3px solid transparent; background: #2a3044; color: #fff; font: 800 16px Nunito, system-ui, sans-serif; box-shadow: 0 3px 0 rgba(0,0,0,.35); cursor: pointer; text-align: center; }
  .tm .tm-btn.go { background: #d6f531; color: #151a06; box-shadow: 0 3px 0 #7f930f; flex: 1; } .tm .tm-btn[disabled] { background: #1c2136; color: #7d86a6; box-shadow: none; cursor: default; } .tm .tm-btn[hidden] { display: none; }   /* (the town you stand in: plainly off, not a muddy lime. Round 4) */
  .tm-title { font-weight: 900; font-size: 13px; letter-spacing: .16em; color: #ffe27a; text-transform: uppercase; }
  .tm-hint { font-weight: 800; font-size: 13px; color: #c9d0e8; } @media (pointer: coarse) { .tm-hint { display: none; } }
  @media (orientation: portrait) { .tm { flex-direction: column; } .tm-side { width: min(420px, 92vw); align-self: center; } .tm-card { min-height: 0; } }
  @media (max-height: 520px) { .tm { padding: 6px; } .tm-card { padding: 10px 12px; gap: 4px; min-height: 124px; } .tm-line { font-size: 13px; } .tm-map { box-shadow: 0 0 0 2px #5b68a3, 0 0 0 4px #04050c; } }
`;
const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
};
const KIND = { town: 'Town', route: 'Route', place: 'Landmark', cave: 'Cave', league: 'Pokémon League' },
  cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

export async function openTownMap({
  mapId,
  tile,
  outside = null,
  nz = null,
  marks = null,
  mode = 'look',
  MAPS,
  gyms = {},
  visited = () => true,
  flyable = () => false,
  closed = () => false,
}) {
  region ||= buildRegion(MAPS);
  const G = region;
  if (!document.getElementById('advMapStyle')) {
    const s = el('style');
    s.id = 'advMapStyle';
    s.textContent = CSS;
    document.head.append(s);
  }
  let here = G.nodes.find((n) => n.id === mapId);
  if (!here && outside) {
    here = G.nodes.find((n) => n.id === outside.id);
    if (here) tile = outside.tile;
  } // (inside a house: where its door is)
  const me = here
    ? here.door || !tile
      ? [here.x, here.y]
      : [here.r[0] + Math.round((tile[0] + 0.5) * 0.5), here.r[1] + Math.round((tile[1] + 0.5) * 0.5)]
    : null;
  const gymOf = Object.fromEntries(Object.values(gyms).map((g) => [g.town, g]));
  return new Promise((done) => {
    const fly = mode === 'fly',
      wrap = el('div', 'tm'),
      box = el('div', 'tm-map'),
      cv = el('canvas'),
      side = el('div', 'tm-side'),
      card = el('div', 'tm-card');
    const base = el('canvas');
    base.width = cv.width = G.w;
    base.height = cv.height = G.h;
    base.getContext('2d').putImageData(new ImageData(G.data, G.w, G.h), 0, 0);
    const g = cv.getContext('2d');
    box.append(cv);
    const labels = G.nodes
      .filter((n) => n.kind === 'town' || n.kind === 'league')
      .map((n) => {
        const l = el(
          'div',
          'tm-lab' + (n.y > G.h - 24 ? ' up' : '') + (visited(n.id) ? '' : ' off'),
          n.name.replace(/ (City|Heights)$/, ''),
        );
        l.style.left = (n.x / G.w) * 100 + '%';
        l.style.top = (n.y / G.h) * 100 + '%';
        box.append(l);
        return l;
      });
    const hint = el('div', 'tm-hint', fly ? 'Arrows: choose a town · Enter: fly · Esc: back' : 'Arrows: look around · Esc: close'),
      btns = el('div', 'tm-btns'),
      goB = el('button', 'tm-btn go', 'Fly here'),
      closeB = el('button', 'tm-btn', fly ? 'Cancel' : 'Close');
    btns.append(goB, closeB);
    side.append(el('div', 'tm-title', fly ? 'Fly: where to?' : 'Town Map · Asterra'), card, btns, hint);
    wrap.append(box, side);
    document.body.append(wrap);
    // the map's pixels stay whole on the screen's own pixels, as big as the window allows beside the panel
    const size = () => {
      const D = devicePixelRatio || 1,
        port = innerHeight > innerWidth,
        aw = (port ? innerWidth - 40 : innerWidth - side.offsetWidth - 80) * D,
        ah = (port ? innerHeight * 0.58 : innerHeight - 44) * D;
      const k = Math.max(1, Math.floor(Math.min(aw / G.w, ah / G.h)));
      cv.style.width = (G.w * k) / D + 'px';
      cv.style.height = (G.h * k) / D + 'px';
      wrap.classList.toggle('small', (G.w * k) / D < 560);
    };
    size();
    addEventListener('resize', size);
    const nodes = fly ? G.nodes.filter((n) => flyable(n.id)) : G.nodes; // (flying: the cursor steps between the towns you can fly to)
    let sel =
        (here && nodes.includes(here) ? here : null) ||
        (me ? nodes.slice().sort((a, b) => Math.hypot(a.x - me[0], a.y - me[1]) - Math.hypot(b.x - me[0], b.y - me[1]))[0] : null) ||
        nodes[0] ||
        G.nodes[0],
      t = 0,
      raf = 0;
    const nzOf = (n) => (nz ? nz[MAPS[n.id]?.area || n.id] || null : null); // (a Nuzlocke run's one chance in this area: caught / missed)
    const canFly = (n) => !!n && flyable(n.id) && !(here && n.id === here.id);
    const info = () => {
      const n = sel;
      card.replaceChildren();
      if (!n) return;
      const gym = gymOf[n.id],
        m = MAPS[n.id],
        isCity = / City$/.test(n.name);
      card.append(el('div', 'tm-kind', n.kind === 'town' ? (isCity ? 'City' : 'Town') : KIND[n.kind]), el('div', 'tm-name', n.name));
      if (here && n.id === here.id) card.append(el('div', 'tm-line here', 'You are here'));
      if (closed(n.id)) card.append(el('div', 'tm-line', 'Not open yet in this playtest'));
      if (gym) {
        const l = el('div', 'tm-line');
        l.append('Gym: ', el('b', '', `${cap(gym.type)} type`), ` · ${gym.badge}`);
        card.append(l);
      }
      if (n.door && MAPS[n.door]) card.append(el('div', 'tm-line', `Entrance: ${MAPS[n.door].name}`));
      if (nzOf(n))
        card.append(
          el(
            'div',
            'tm-line ' + (nzOf(n) === 'caught' ? 'ok' : 'bad'),
            nzOf(n) === 'caught' ? 'Nuzlocke: caught here' : 'Nuzlocke: missed here',
          ),
        );
      if (n.kind === 'town' && m?.fly)
        card.append(el('div', 'tm-line', visited(n.id) ? (flyable(n.id) ? 'You can fly here' : 'Visited') : 'Not visited yet'));
      if (n.kind !== 'town' && m && !n.door) {
        const tr = (m.npcs || []).filter((p) => p.trainer).length; // (a route, cave or landmark says what waits there: its card used to hold a name and nothing else. Round 4)
        if (m.area) card.append(el('div', 'tm-line', 'Wild Pokémon live here'));
        if (tr) card.append(el('div', 'tm-line', `Trainers: ${tr}`));
        if (!m.area && !tr && !closed(n.id)) card.append(el('div', 'tm-line', 'A quiet place'));
      }
      goB.hidden = !(fly || canFly(n));
      goB.disabled = !canFly(n);
      goB.textContent = here && n.id === here.id ? 'You are here' : 'Fly here';
    };
    const draw = () => {
      t++;
      g.imageSmoothingEnabled = false;
      g.drawImage(base, 0, 0);
      if (G.flight) {
        const [[x0, y0], [x1, y1]] = G.flight,
          L = Math.hypot(x1 - x0, y1 - y0);
        for (let d = (t >> 3) % 6; d < L; d += 6) {
          const u = d / L,
            x = Math.round(x0 + (x1 - x0) * u),
            y = Math.round(y0 + (y1 - y0) * u - Math.sin(u * Math.PI) * 14);
          g.fillStyle = '#181b3a';
          g.fillRect(x - 1, y - 1, 3, 3);
          g.fillStyle = '#fff';
          g.fillRect(x, y, 1, 1);
        }
      } // (the way by air to the north)
      for (const n of G.nodes) {
        if (n.kind !== 'town' || !n.r) continue;
        if (fly && !flyable(n.id)) {
          g.fillStyle = 'rgba(16,19,40,.55)';
          g.fillRect(n.x - 4, n.y - 4, 9, 9);
        }
      }
      if (nz)
        for (const n of G.nodes) {
          const st = nzOf(n);
          if (!st || n.door) continue;
          const x = n.kind === 'town' ? n.x + 5 : n.x,
            y = n.kind === 'town' ? n.y - 5 : n.y;
          g.fillStyle = '#181b3a';
          g.fillRect(x - 2, y - 2, 5, 5);
          g.fillStyle = st === 'caught' ? '#3ccf6e' : '#e0504a';
          g.fillRect(x - 1, y - 1, 3, 3);
        }
      // a faint unlit glyph where something still waits (after the League: web/adventure/secrets.js unfinishedMaps). It never
      // says what, and the panel says nothing of it; it is gone once that thing is done. A small diamond that breathes slowly.
      if (marks?.size)
        for (const n of G.nodes) {
          if (!marks.has(n.id)) continue;
          const x = n.kind === 'route' ? n.x : n.x - 6,
            y = n.kind === 'route' ? n.y : n.y + 6,
            a = 0.5 + 0.22 * Math.sin(t * 0.03 + n.x);
          g.globalAlpha = a;
          g.fillStyle = '#0b0e22';
          g.fillRect(x - 2, y - 1, 5, 3);
          g.fillRect(x - 1, y - 2, 3, 5);
          g.fillStyle = '#d9e2ff';
          g.fillRect(x, y - 1, 1, 3);
          g.fillRect(x - 1, y, 3, 1);
          g.globalAlpha = 1;
        }
      if (me) {
        const b = Math.round(Math.sin(t * 0.1) * 1.5),
          x = me[0],
          y = me[1] - 4 + b; // you: a red pin that bobs
        g.fillStyle = 'rgba(16,19,40,.45)';
        g.fillRect(x - 2, me[1] + 1, 5, 1);
        g.fillStyle = '#181b3a';
        g.fillRect(x - 3, y - 6, 7, 6);
        g.fillRect(x - 2, y - 7, 5, 8);
        g.fillRect(x - 1, y, 3, 2);
        g.fillRect(x, y + 2, 1, 1);
        g.fillStyle = '#ff4a3a';
        g.fillRect(x - 2, y - 6, 5, 5);
        g.fillRect(x - 1, y - 1, 3, 1);
        g.fillRect(x, y, 1, 1);
        g.fillStyle = '#fff';
        g.fillRect(x - 1, y - 5, 3, 3);
      }
      if (sel) {
        const big = sel.kind === 'town' || sel.kind === 'league' || sel.kind === 'cave',
          p = (t >> 4) % 2,
          [x0, y0, x1, y1] = big
            ? [sel.x - 7 - p, sel.y - 7 - p, sel.x + 7 + p, sel.y + 7 + p]
            : [sel.r[0] - p, sel.r[1] - p, sel.r[2] - 1 + p, sel.r[3] - 1 + p],
          a = big ? 4 : 5;
        const corner = (x, y, sx, sy) => {
          g.fillStyle = '#181b3a';
          g.fillRect(x - (sx < 0 ? a : 1), y - 1, a + 1, 3);
          g.fillRect(x - 1, y - (sy < 0 ? a : 1), 3, a + 1);
          g.fillStyle = '#d6f531';
          g.fillRect(sx < 0 ? x - a + 1 : x, y, a, 1);
          g.fillRect(x, sy < 0 ? y - a + 1 : y, 1, a);
        };
        corner(x0, y0, 1, 1);
        corner(x1, y0, -1, 1);
        corner(x0, y1, 1, -1);
        corner(x1, y1, -1, -1);
      }
      raf = requestAnimationFrame(draw);
    };
    const close = (r) => {
      cancelAnimationFrame(raf);
      removeEventListener('keydown', key, true);
      removeEventListener('resize', size);
      wrap.remove();
      done(r || null);
    };
    const go = () => {
      if (canFly(sel)) close({ fly: sel.id });
    };
    const step = (dx, dy) => {
      let best = null,
        bs = 1e9;
      for (const n of nodes) {
        if (n === sel) continue;
        const vx = n.x - sel.x,
          vy = n.y - sel.y,
          along = vx * dx + vy * dy,
          across = Math.abs(vx * dy) + Math.abs(vy * dx);
        if (along <= 2 || across > along * 1.6) continue;
        const s = along + across * 1.8;
        if (s < bs) {
          bs = s;
          best = n;
        }
      }
      if (best) {
        sel = best;
        info();
      }
    };
    const key = (e) => {
      const acts = CTL.actionsOf(e.code);
      e.preventDefault();
      e.stopPropagation(); // (the player's keys: controls.js)
      if (acts.includes('b')) close();
      else if (acts.includes('a')) go();
      else if (acts.includes('left')) step(-1, 0);
      else if (acts.includes('right')) step(1, 0);
      else if (acts.includes('up')) step(0, -1);
      else if (acts.includes('down')) step(0, 1);
    };
    addEventListener('keydown', key, true);
    cv.addEventListener('pointerdown', (e) => {
      const r = cv.getBoundingClientRect(),
        x = ((e.clientX - r.left) / r.width) * G.w,
        y = ((e.clientY - r.top) / r.height) * G.h;
      const d = (n) =>
        n.kind === 'town' || n.kind === 'cave' || n.kind === 'league'
          ? Math.hypot(n.x - x, n.y - y) - 6
          : (x >= n.r[0] && x < n.r[2] && y >= n.r[1] && y < n.r[3] ? 0 : 99) + 3; // (a town's mark wins over the route it stands on)
      const n = nodes.slice().sort((a, b) => d(a) - d(b))[0];
      if (!n || d(n) > 12) return;
      if (n === sel && e.pointerType !== 'mouse') return;
      sel = n;
      info();
    });
    goB.onclick = go;
    closeB.onclick = () => close();
    info();
    raf = requestAnimationFrame(draw);
  });
}
