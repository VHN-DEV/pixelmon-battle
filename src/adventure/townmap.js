// The Town Map (key item, from Mom) and the Fly map: Asterra drawn small from its own maps (web/adventure/regionmap.js), a cursor
// that steps from place to place, and a panel that says what the place is, whether you are there, a Nuzlocke run's mark for
// it, and "Fly here" for a town you have visited (with Fly). The blind visual review, 2026-12-06: "a real region map: drawn,
// labelled, with a cursor, in the main menu; Fly chosen on it" (it was a paste-up of every map, and Fly a text list).
//   openTownMap({ mapId, tile: [x, y], outside, nz, mode: 'look' | 'fly', MAPS, gyms, visited: id => bool, flyable: id => bool, closed: id => bool })
//     -> Promise<null | { fly: id }>
//   dex: { name, nodes: Set(place ids) } the Pokédex's area map (Sondre 2026-12-19, "Similar to how it is done in Gen 3"): the places a
//     species lives that the player has been to blink, the cursor starts on the first of them, and its card says so
import * as CTL from '/adventure/controls.js';
import { buildRegion } from '/adventure/regionmap.js';

// the region map (buildRegion), built on the first open and kept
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
// a new element with an optional class and text
const makeElement = (tag, className, text) => {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text != null) element.textContent = text;
  return element;
};
const KIND = { town: 'Town', route: 'Route', place: 'Landmark', cave: 'Cave', league: 'Pokémon League' },
  capitalize = (text) => text.charAt(0).toUpperCase() + text.slice(1);

export async function openTownMap({
  mapId,
  tile,
  outside = null,
  nz = null,
  marks = null,
  dex = null,
  mode = 'look',
  MAPS,
  gyms = {},
  visited = () => true,
  flyable = () => false,
  closed = () => false,
}) {
  region ||= buildRegion(MAPS);
  const regionMap = region;
  if (!document.getElementById('advMapStyle')) {
    const style = makeElement('style');
    style.id = 'advMapStyle';
    style.textContent = CSS;
    document.head.append(style);
  }
  let here = regionMap.nodes.find((node) => node.id === mapId);
  if (!here && outside) {
    here = regionMap.nodes.find((node) => node.id === outside.id);
    if (here) tile = outside.tile;
  } // (inside a house: where its door is)
  // where your pin goes: a town's mark, else your tile placed in the map's rectangle (two tiles to a map pixel)
  const playerPoint = here
    ? here.door || !tile
      ? [here.x, here.y]
      : [here.r[0] + Math.round((tile[0] + 0.5) * 0.5), here.r[1] + Math.round((tile[1] + 0.5) * 0.5)]
    : null;
  const gymOf = Object.fromEntries(Object.values(gyms).map((gym) => [gym.town, gym]));
  return new Promise((done) => {
    const isFly = mode === 'fly',
      overlay = makeElement('div', 'tm'),
      mapBox = makeElement('div', 'tm-map'),
      canvas = makeElement('canvas'),
      side = makeElement('div', 'tm-side'),
      card = makeElement('div', 'tm-card');
    const baseCanvas = makeElement('canvas');
    baseCanvas.width = canvas.width = regionMap.w;
    baseCanvas.height = canvas.height = regionMap.h;
    baseCanvas.getContext('2d').putImageData(new ImageData(regionMap.data, regionMap.w, regionMap.h), 0, 0);
    const ctx = canvas.getContext('2d');
    mapBox.append(canvas);
    const labels = regionMap.nodes
      .filter((node) => node.kind === 'town' || node.kind === 'league')
      .map((node) => {
        const label = makeElement(
          'div',
          'tm-lab' + (node.y > regionMap.h - 24 ? ' up' : '') + (visited(node.id) ? '' : ' off'),
          node.name.replace(/ (City|Heights)$/, ''),
        );
        label.style.left = (node.x / regionMap.w) * 100 + '%';
        label.style.top = (node.y / regionMap.h) * 100 + '%';
        mapBox.append(label);
        return label;
      });
    const hint = makeElement(
        'div',
        'tm-hint',
        isFly
          ? 'Arrows: choose a town · Enter: fly · Esc: back'
          : dex
            ? 'Arrows: look around · Esc: back to the Pokédex'
            : 'Arrows: look around · Esc: close',
      ),
      buttons = makeElement('div', 'tm-btns'),
      flyButton = makeElement('button', 'tm-btn go', 'Fly here'),
      closeButton = makeElement('button', 'tm-btn', isFly ? 'Cancel' : 'Close');
    buttons.append(flyButton, closeButton);
    side.append(
      makeElement('div', 'tm-title', isFly ? 'Fly: where to?' : dex ? `Area · ${dex.name}` : 'Town Map · Asterra'),
      card,
      buttons,
      hint,
    );
    overlay.append(mapBox, side);
    document.body.append(overlay);
    // the map's pixels stay whole on the screen's own pixels, as big as the window allows beside the panel
    const fitToWindow = () => {
      const pixelRatio = devicePixelRatio || 1,
        isPortrait = innerHeight > innerWidth,
        roomWidth = (isPortrait ? innerWidth - 40 : innerWidth - side.offsetWidth - 80) * pixelRatio,
        roomHeight = (isPortrait ? innerHeight * 0.58 : innerHeight - 44) * pixelRatio;
      const scale = Math.max(1, Math.floor(Math.min(roomWidth / regionMap.w, roomHeight / regionMap.h)));
      canvas.style.width = (regionMap.w * scale) / pixelRatio + 'px';
      canvas.style.height = (regionMap.h * scale) / pixelRatio + 'px';
      overlay.classList.toggle('small', (regionMap.w * scale) / pixelRatio < 560);
    };
    fitToWindow();
    addEventListener('resize', fitToWindow);
    const nodes = isFly ? regionMap.nodes.filter((node) => flyable(node.id)) : regionMap.nodes; // (flying: the cursor steps between the towns you can fly to)
    let selected =
        (dex ? nodes.find((n) => dex.nodes.has(n.id)) : null) ||
        (here && nodes.includes(here) ? here : null) ||
        (playerPoint
          ? nodes
              .slice()
              .sort(
                (a, b) => Math.hypot(a.x - playerPoint[0], a.y - playerPoint[1]) - Math.hypot(b.x - playerPoint[0], b.y - playerPoint[1]),
              )[0]
          : null) ||
        nodes[0] ||
        regionMap.nodes[0],
      frame = 0,
      animationFrame = 0;
    const nuzlockeOf = (node) => (nz ? nz[MAPS[node.id]?.area || node.id] || null : null); // (a Nuzlocke run's one chance in this area: caught / missed)
    const canFly = (node) => !!node && flyable(node.id) && !(here && node.id === here.id);
    const showInfo = () => {
      const node = selected;
      card.replaceChildren();
      if (!node) return;
      const gym = gymOf[node.id],
        map = MAPS[node.id],
        isCity = / City$/.test(node.name);
      card.append(
        makeElement('div', 'tm-kind', node.kind === 'town' ? (isCity ? 'City' : 'Town') : KIND[node.kind]),
        makeElement('div', 'tm-name', node.name),
      );
      if (dex)
        card.append(
          makeElement(
            'div',
            'tm-line ' + (dex.nodes.has(node.id) ? 'ok' : ''),
            dex.nodes.has(node.id) ? `${dex.name} lives here` : visited(node.id) ? `No ${dex.name} here` : 'Not visited yet',
          ),
        );
      if (here && node.id === here.id) card.append(makeElement('div', 'tm-line here', 'You are here'));
      if (closed(node.id)) card.append(makeElement('div', 'tm-line', 'Not open yet in this playtest'));
      if (gym) {
        const line = makeElement('div', 'tm-line');
        line.append('Gym: ', makeElement('b', '', `${capitalize(gym.type)} type`), ` · ${gym.badge}`);
        card.append(line);
      }
      if (node.door && MAPS[node.door]) card.append(makeElement('div', 'tm-line', `Entrance: ${MAPS[node.door].name}`));
      if (nuzlockeOf(node))
        card.append(
          makeElement(
            'div',
            'tm-line ' + (nuzlockeOf(node) === 'caught' ? 'ok' : 'bad'),
            nuzlockeOf(node) === 'caught' ? 'Nuzlocke: caught here' : 'Nuzlocke: missed here',
          ),
        );
      if (node.kind === 'town' && map?.fly)
        card.append(
          makeElement('div', 'tm-line', visited(node.id) ? (flyable(node.id) ? 'You can fly here' : 'Visited') : 'Not visited yet'),
        );
      if (node.kind !== 'town' && map && !node.door) {
        const trainerCount = (map.npcs || []).filter((npc) => npc.trainer).length; // (a route, cave or landmark says what waits there: its card used to hold a name and nothing else. Round 4)
        if (map.area) card.append(makeElement('div', 'tm-line', 'Wild Pokémon live here'));
        if (trainerCount) card.append(makeElement('div', 'tm-line', `Trainers: ${trainerCount}`));
        if (!map.area && !trainerCount && !closed(node.id)) card.append(makeElement('div', 'tm-line', 'A quiet place'));
      }
      flyButton.hidden = !(isFly || canFly(node));
      flyButton.disabled = !canFly(node);
      flyButton.textContent = here && node.id === here.id ? 'You are here' : 'Fly here';
    };
    // one frame: the map, the way north by air, the towns you cannot fly to dimmed, Nuzlocke marks, the unlit glyphs, your pin and
    // the cursor's four corners; it asks for the next frame itself
    const draw = () => {
      frame++;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(baseCanvas, 0, 0);
      if (regionMap.flight) {
        const [[x0, y0], [x1, y1]] = regionMap.flight,
          length = Math.hypot(x1 - x0, y1 - y0);
        for (let distance = (frame >> 3) % 6; distance < length; distance += 6) {
          const fraction = distance / length,
            x = Math.round(x0 + (x1 - x0) * fraction),
            y = Math.round(y0 + (y1 - y0) * fraction - Math.sin(fraction * Math.PI) * 14);
          ctx.fillStyle = '#181b3a';
          ctx.fillRect(x - 1, y - 1, 3, 3);
          ctx.fillStyle = '#fff';
          ctx.fillRect(x, y, 1, 1);
        }
      } // (the way by air to the north)
      for (const node of regionMap.nodes) {
        if (node.kind !== 'town' || !node.r) continue;
        if (isFly && !flyable(node.id)) {
          ctx.fillStyle = 'rgba(16,19,40,.55)';
          ctx.fillRect(node.x - 4, node.y - 4, 9, 9);
        }
      }
      if (dex) {
        const a = 0.38 + 0.32 * ((frame >> 4) % 2); // (where it lives: flashing, as Gen 3's area map; never quite off)
        for (const n of regionMap.nodes) {
          if (!dex.nodes.has(n.id)) continue;
          const [x0, y0, x1, y1] = n.kind === 'route' || n.kind === 'place' ? n.r : [n.x - 6, n.y - 6, n.x + 7, n.y + 7];
          ctx.fillStyle = `rgba(255,64,48,${a})`;
          ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
          ctx.fillStyle = '#ff4030';
          ctx.fillRect(x0, y0, x1 - x0, 1);
          ctx.fillRect(x0, y1 - 1, x1 - x0, 1);
          ctx.fillRect(x0, y0, 1, y1 - y0);
          ctx.fillRect(x1 - 1, y0, 1, y1 - y0);
        }
      }
      if (nz)
        for (const node of regionMap.nodes) {
          const status = nuzlockeOf(node);
          if (!status || node.door) continue;
          const x = node.kind === 'town' ? node.x + 5 : node.x,
            y = node.kind === 'town' ? node.y - 5 : node.y;
          ctx.fillStyle = '#181b3a';
          ctx.fillRect(x - 2, y - 2, 5, 5);
          ctx.fillStyle = status === 'caught' ? '#3ccf6e' : '#e0504a';
          ctx.fillRect(x - 1, y - 1, 3, 3);
        }
      // a faint unlit glyph where something still waits (after the League: web/adventure/secrets.js unfinishedMaps). It never
      // says what, and the panel says nothing of it; it is gone once that thing is done. A small diamond that breathes slowly.
      if (marks?.size)
        for (const node of regionMap.nodes) {
          if (!marks.has(node.id)) continue;
          const x = node.kind === 'route' ? node.x : node.x - 6,
            y = node.kind === 'route' ? node.y : node.y + 6,
            alpha = 0.5 + 0.22 * Math.sin(frame * 0.03 + node.x);
          ctx.globalAlpha = alpha;
          ctx.fillStyle = '#0b0e22';
          ctx.fillRect(x - 2, y - 1, 5, 3);
          ctx.fillRect(x - 1, y - 2, 3, 5);
          ctx.fillStyle = '#d9e2ff';
          ctx.fillRect(x, y - 1, 1, 3);
          ctx.fillRect(x - 1, y, 3, 1);
          ctx.globalAlpha = 1;
        }
      if (playerPoint) {
        const bob = Math.round(Math.sin(frame * 0.1) * 1.5),
          x = playerPoint[0],
          y = playerPoint[1] - 4 + bob; // you: a red pin that bobs
        ctx.fillStyle = 'rgba(16,19,40,.45)';
        ctx.fillRect(x - 2, playerPoint[1] + 1, 5, 1);
        ctx.fillStyle = '#181b3a';
        ctx.fillRect(x - 3, y - 6, 7, 6);
        ctx.fillRect(x - 2, y - 7, 5, 8);
        ctx.fillRect(x - 1, y, 3, 2);
        ctx.fillRect(x, y + 2, 1, 1);
        ctx.fillStyle = '#ff4a3a';
        ctx.fillRect(x - 2, y - 6, 5, 5);
        ctx.fillRect(x - 1, y - 1, 3, 1);
        ctx.fillRect(x, y, 1, 1);
        ctx.fillStyle = '#fff';
        ctx.fillRect(x - 1, y - 5, 3, 3);
      }
      if (selected) {
        const isBig = selected.kind === 'town' || selected.kind === 'league' || selected.kind === 'cave',
          pulse = (frame >> 4) % 2,
          [x0, y0, x1, y1] = isBig
            ? [selected.x - 7 - pulse, selected.y - 7 - pulse, selected.x + 7 + pulse, selected.y + 7 + pulse]
            : [selected.r[0] - pulse, selected.r[1] - pulse, selected.r[2] - 1 + pulse, selected.r[3] - 1 + pulse],
          armLength = isBig ? 4 : 5;
        const drawCorner = (x, y, dirX, dirY) => {
          ctx.fillStyle = '#181b3a';
          ctx.fillRect(x - (dirX < 0 ? armLength : 1), y - 1, armLength + 1, 3);
          ctx.fillRect(x - 1, y - (dirY < 0 ? armLength : 1), 3, armLength + 1);
          ctx.fillStyle = '#d6f531';
          ctx.fillRect(dirX < 0 ? x - armLength + 1 : x, y, armLength, 1);
          ctx.fillRect(x, dirY < 0 ? y - armLength + 1 : y, 1, armLength);
        };
        drawCorner(x0, y0, 1, 1);
        drawCorner(x1, y0, -1, 1);
        drawCorner(x0, y1, 1, -1);
        drawCorner(x1, y1, -1, -1);
      }
      animationFrame = requestAnimationFrame(draw);
    };
    const close = (result) => {
      cancelAnimationFrame(animationFrame);
      removeEventListener('keydown', onKey, true);
      removeEventListener('resize', fitToWindow);
      overlay.remove();
      done(result || null);
    };
    const flyToSelected = () => {
      if (canFly(selected)) close({ fly: selected.id });
    };
    // the cursor to the best place in the direction (dx, dy): more than 2 pixels ahead and not too far aside (aside costs 1.8 times
    // as much as ahead)
    const step = (dx, dy) => {
      let best = null,
        bestScore = 1e9;
      for (const node of nodes) {
        if (node === selected) continue;
        const offsetX = node.x - selected.x,
          offsetY = node.y - selected.y,
          along = offsetX * dx + offsetY * dy,
          across = Math.abs(offsetX * dy) + Math.abs(offsetY * dx);
        if (along <= 2 || across > along * 1.6) continue;
        const score = along + across * 1.8;
        if (score < bestScore) {
          bestScore = score;
          best = node;
        }
      }
      if (best) {
        selected = best;
        showInfo();
      }
    };
    const onKey = (event) => {
      const actions = CTL.actionsOf(event.code);
      event.preventDefault();
      event.stopPropagation(); // (the player's keys: controls.js)
      if (actions.includes('b')) close();
      else if (actions.includes('a')) flyToSelected();
      else if (actions.includes('left')) step(-1, 0);
      else if (actions.includes('right')) step(1, 0);
      else if (actions.includes('up')) step(0, -1);
      else if (actions.includes('down')) step(0, 1);
    };
    addEventListener('keydown', onKey, true);
    canvas.addEventListener('pointerdown', (event) => {
      const rect = canvas.getBoundingClientRect(),
        x = ((event.clientX - rect.left) / rect.width) * regionMap.w,
        y = ((event.clientY - rect.top) / rect.height) * regionMap.h;
      const distanceTo = (node) =>
        node.kind === 'town' || node.kind === 'cave' || node.kind === 'league'
          ? Math.hypot(node.x - x, node.y - y) - 6
          : (x >= node.r[0] && x < node.r[2] && y >= node.r[1] && y < node.r[3] ? 0 : 99) + 3; // (a town's mark wins over the route it stands on)
      const node = nodes.slice().sort((a, b) => distanceTo(a) - distanceTo(b))[0];
      if (!node || distanceTo(node) > 12) return;
      if (node === selected && event.pointerType !== 'mouse') return;
      selected = node;
      showInfo();
    });
    flyButton.onclick = flyToSelected;
    closeButton.onclick = () => close();
    showInfo();
    animationFrame = requestAnimationFrame(draw);
  });
}
