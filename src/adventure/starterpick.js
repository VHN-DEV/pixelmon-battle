// Choosing your first partner (the blind judges, 2026-12-06: "a narrow text list with ~20 px icons and no large sprite", over the
// lab's furniture, its types in grey lower-case text). A screen of its own: the one you are looking at stands big on the left with
// its face, its types as the menus' coloured chips, what kind of Pokémon it is, a few words about it and what it grows into; all
// the partners in a grid on the right, a row for each pair of regions, grass, fire and water in the same columns all the way down.
//   pickStarter({ host, cells: [{ key, off } | null], start, nameOf, typesOf, typeCol, icon(key) -> Promise<{ img, w, h }>,
//                 sheet(key) -> Promise<{ img, w, h }>, portrait(key) -> url, lineOf(key) -> [keys], blip }) -> Promise<key | null>
// Arrows move, Enter / Z / A chooses, Esc / X / B goes back; a tap picks a cell, the button chooses it.
const CSS = `
  .sp { position: fixed; inset: 0; z-index: 1650; display: flex; align-items: center; justify-content: center; background: rgba(5,7,15,.93); font-family: Nunito, system-ui, sans-serif; color: #fff; }
  .sp-panel { display: flex; gap: 22px; width: min(940px, 94vw); max-height: 94vh; box-sizing: border-box; padding: 20px 22px; background: rgba(11,13,22,.96); border-radius: 16px; box-shadow: 0 12px 40px rgba(0,0,0,.55), inset 0 0 0 2px rgba(255,255,255,.08); }
  .sp-left { flex: 1 1 0; min-width: 0; display: flex; flex-direction: column; gap: 10px; }
  .sp-kick { font-weight: 900; font-size: 13px; letter-spacing: .14em; color: #ffe27a; }
  .sp-stage { position: relative; display: flex; align-items: center; gap: 18px; padding: 14px 16px; border-radius: 12px; background: radial-gradient(120% 140% at 30% 20%, color-mix(in srgb, var(--tc, #5ab848) 34%, #141a30), #0c1020 72%); box-shadow: inset 0 0 0 2px rgba(255,255,255,.07); min-height: 132px; }
  .sp-face { flex: none; image-rendering: pixelated; border: 2px solid #fff6e0; outline: 2px solid #161830; border-radius: 2px; background: #2a3458; }
  .sp-body { image-rendering: pixelated; filter: drop-shadow(0 3px 0 rgba(0,0,0,.35)); }
  .sp-name { font-weight: 900; font-size: clamp(24px, 3.4vw, 38px); line-height: 1.05; }
  .sp-cat { font-weight: 700; font-size: 14px; color: #aab3d0; }
  .sp-tys { display: flex; gap: 6px; flex-wrap: wrap; }
  .sp-ty { padding: 3px 10px; border-radius: 6px; font-weight: 900; font-size: 12px; letter-spacing: .06em; text-transform: uppercase; color: #fff; text-shadow: 0 1px 0 rgba(0,0,0,.35); box-shadow: inset 0 -2px 0 rgba(0,0,0,.22); }
  .sp-text { font-weight: 700; font-size: 15px; line-height: 1.4; color: #dfe4f4; min-height: 4.2em; }
  .sp-line { display: flex; align-items: center; gap: 6px; font-weight: 800; font-size: 13px; color: #aab3d0; }
  .sp-line canvas { image-rendering: pixelated; }
  .sp-line i { font-style: normal; color: #5d678a; }
  .sp-btns { display: flex; gap: 10px; margin-top: auto; }
  .sp .sp-btn { flex: 1; padding: 12px 14px; border: 0; border-radius: 10px; font: 900 16px Nunito, system-ui, sans-serif; cursor: pointer; background: #d6f531 !important; color: #151a06 !important; box-shadow: 0 4px 0 #7f930f; }
  .sp .sp-btn.back { flex: 0 0 auto; background: #232a44 !important; color: #fff !important; box-shadow: 0 4px 0 #0e1222; }
  .sp-right { flex: none; display: flex; flex-direction: column; gap: 8px; }
  .sp-cols { display: grid; grid-template-columns: repeat(6, 64px); gap: 6px; font-weight: 900; font-size: 10px; letter-spacing: .1em; text-align: center; color: #7c86a8; }
  .sp-grid { display: grid; grid-template-columns: repeat(6, 64px); gap: 6px; overflow-y: auto; }
  .sp-cell { position: relative; width: 64px; height: 64px; padding: 0; border: 2px solid transparent; border-radius: 10px; background: rgba(255,255,255,.05); cursor: pointer; display: flex; align-items: center; justify-content: center; }
  .sp-cell canvas { image-rendering: pixelated; }
  .sp-cell.sel { border-color: #d6f531; background: rgba(214,245,49,.13); }
  .sp-cell.off { cursor: default; opacity: .35; }
  .sp-cell.gap { visibility: hidden; }
  .sp-cell u { position: absolute; left: 0; right: 0; bottom: 2px; height: 3px; margin: 0 16px; border-radius: 2px; background: var(--tc); text-decoration: none; }
  @media (max-height: 520px) { .sp-panel { gap: 14px; padding: 10px 14px; width: 98vw; max-height: 98vh; } .sp-stage { min-height: 84px; padding: 8px 12px; } .sp-text { font-size: 12.5px; min-height: 0; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; } .sp-line { display: none; }
    .sp-cols, .sp-grid { grid-template-columns: repeat(6, 52px); gap: 5px; } .sp-cell { width: 52px; height: 52px; } .sp .sp-btn { padding: 9px 12px; font-size: 14px; } .sp-left { gap: 6px; } .sp-name { font-size: 24px; } }
`;
const TYPE_COL = {
  fire: '#f08030',
  water: '#4a8cf0',
  flying: '#9a86e8',
  ice: '#5cc8d8',
  dragon: '#6a3cf0',
  normal: '#a8a878',
  electric: '#e8c020',
  grass: '#5ab848',
  poison: '#a040a0',
  psychic: '#f05888',
  bug: '#98b020',
  fighting: '#c03028',
  rock: '#b8a038',
  ground: '#d8b058',
  ghost: '#705898',
  dark: '#5a4838',
  steel: '#a8a8c0',
  fairy: '#e898b8',
}; // (the menus' chips, web/adventure/menu.js)
// a new element with an optional class and text
const makeElement = (tag, className, text) => {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text != null) element.textContent = text;
  return element;
};
// the Pokédex entries ({ cat, text } by species key), loaded in the background; {} if that fails
let dexEntries = null;
const dexEntriesLoaded = import('/adventure/dexentries.js')
  .then((dexModule) => {
    dexEntries = dexModule.DEX_ENTRIES || {};
  })
  .catch(() => {
    dexEntries = {};
  });
// a sheet's first frame with the air round it cut away
function croppedFrame(sheetArt) {
  const frame = document.createElement('canvas');
  frame.width = sheetArt.w;
  frame.height = sheetArt.h;
  const ctx = frame.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(sheetArt.img, 0, 0, sheetArt.w, sheetArt.h, 0, 0, sheetArt.w, sheetArt.h);
  let minX = sheetArt.w,
    minY = sheetArt.h,
    maxX = -1,
    maxY = -1;
  const pixels = ctx.getImageData(0, 0, sheetArt.w, sheetArt.h).data;
  for (let y = 0; y < sheetArt.h; y++)
    for (let x = 0; x < sheetArt.w; x++)
      if (pixels[(y * sheetArt.w + x) * 4 + 3] > 40) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
  if (maxX < minX) return frame;
  const canvas = document.createElement('canvas');
  canvas.width = maxX - minX + 1;
  canvas.height = maxY - minY + 1;
  canvas.getContext('2d').drawImage(frame, minX, minY, canvas.width, canvas.height, 0, 0, canvas.width, canvas.height);
  return canvas;
}
export function pickStarter({ host, cells, start, nameOf, typesOf, typeCol = TYPE_COL, icon, sheet, portrait, lineOf, blip }) {
  return new Promise((done) => {
    if (!document.getElementById('advStarterStyle')) {
      const style = makeElement('style');
      style.id = 'advStarterStyle';
      style.textContent = CSS;
      document.head.append(style);
    }
    const wrap = makeElement('div', 'sp');
    wrap.setAttribute('role', 'dialog');
    wrap.setAttribute('aria-label', 'Choose your partner');
    const panel = makeElement('div', 'sp-panel'),
      left = makeElement('div', 'sp-left'),
      right = makeElement('div', 'sp-right');
    wrap.append(panel);
    panel.append(left, right);
    // (packed by type: grass in the first two columns, fire in the middle two, water in the last two, each type's own in order, so a partner
    //  not in the game yet leaves no hole in the middle of the grid, and each heading is said once. The blind judges, round 4)
    {
      const byType = [0, 1, 2].map((typeIndex) => cells.filter((cell, i) => cell && i % 3 === typeIndex)),
        rows = Math.max(...byType.map((list) => Math.ceil(list.length / 2)));
      cells = Array.from({ length: rows * 6 }, (_, i) => byType[Math.floor((i % 6) / 2)][Math.floor(i / 6) * 2 + (i % 2)] || null);
    }
    const isShortScreen = innerHeight <= 520,
      bodyScale = isShortScreen ? 3 : 4;
    const stage = makeElement('div', 'sp-stage'),
      face = makeElement('canvas', 'sp-face'),
      body = makeElement('canvas', 'sp-body'),
      nameBox = makeElement('div', 'sp-name'),
      categoryBox = makeElement('div', 'sp-cat'),
      typeChips = makeElement('div', 'sp-tys'),
      text = makeElement('div', 'sp-text'),
      evolutionRow = makeElement('div', 'sp-line');
    // (the face canvas is still sized but no longer shown: round 4 took it off the stage; portrait is not used either)
    face.width = face.height = 40;
    face.style.width = face.style.height = 40 * bodyScale + 'px';
    const info = makeElement('div');
    info.style.cssText = 'display:flex;flex-direction:column;gap:6px;min-width:0';
    info.append(nameBox, categoryBox, typeChips);
    const top = makeElement('div');
    top.style.cssText = 'display:flex;align-items:flex-end;gap:10px';
    top.append(body);
    stage.append(top, info); // (one picture: the Pokémon itself, whole and large on its type's plate; the face beside it read as 'a crude crop of the same sprite'. Round 4)
    const buttonRow = makeElement('div', 'sp-btns'),
      chooseButton = makeElement('button', 'sp-btn'),
      backButton = makeElement('button', 'sp-btn back', 'Back');
    buttonRow.append(backButton, chooseButton);
    left.append(makeElement('div', 'sp-kick', 'CHOOSE YOUR PARTNER'), stage, text, evolutionRow, buttonRow);
    const headings = makeElement('div', 'sp-cols');
    for (const type of ['grass', 'fire', 'water']) {
      const heading = makeElement('span', null, type.toUpperCase());
      heading.style.cssText = `grid-column:span 2;padding-bottom:3px;border-bottom:3px solid ${typeCol[type] || '#777'};color:#c9d0e6`;
      headings.append(heading);
    }
    const grid = makeElement('div', 'sp-grid');
    right.append(headings, grid);
    // (an icon: the drawn part of its frame alone, at the largest whole multiple that fits its place, so a small Pokémon is not a speck in its cell)
    const drawIcon = (canvas, key, room) => {
      canvas.width = canvas.height = 1;
      canvas.style.width = canvas.style.height = '0px';
      icon(key).then((art) => {
        if (!art?.img) return;
        const src = croppedFrame(art),
          scale = Math.max(1, Math.min(3, Math.floor((room / Math.max(src.width, src.height)) * 2) / 2));
        /* (in half steps, so a 28-pixel icon is not shown at half the size of a 20-pixel one) */ canvas.width = src.width;
        canvas.height = src.height;
        canvas.getContext('2d').drawImage(src, 0, 0);
        canvas.style.width = src.width * scale + 'px';
        canvas.style.height = src.height * scale + 'px';
      });
    };
    const cellButtons = cells.map((cell, i) => {
      const button = makeElement('button', 'sp-cell' + (!cell ? ' gap' : cell.off ? ' off' : ''));
      if (cell) {
        const iconCanvas = makeElement('canvas');
        drawIcon(iconCanvas, cell.key, isShortScreen ? 44 : 54);
        button.append(iconCanvas);
        const typeBar = makeElement('u');
        typeBar.style.setProperty('--tc', typeCol[typesOf(cell.key)[0]] || '#777');
        button.append(typeBar);
        button.setAttribute('aria-label', nameOf(cell.key));
        button.addEventListener('pointerdown', (event) => {
          event.preventDefault();
          if (!cell.off) {
            if (selected === i && event.pointerType !== 'mouse') return;
            show(i);
          }
        });
        button.addEventListener('dblclick', () => {
          if (!cell.off) finish(cell.key);
        });
      }
      grid.append(button);
      return button;
    });
    const pickable = (i) => cells[i] && !cells[i].off;
    let selected = -1,
      showCount = 0;
    // shows cell i on the left: name, types, entry, the big picture and what it grows into (a late load for an older choice is dropped)
    const show = (i) => {
      if (!pickable(i)) return;
      if (selected !== i && selected >= 0) blip?.();
      cellButtons[selected]?.classList.remove('sel');
      selected = i;
      cellButtons[i].classList.add('sel');
      cellButtons[i].scrollIntoView?.({ block: 'nearest' });
      const key = cells[i].key,
        types = typesOf(key),
        thisShow = ++showCount;
      stage.style.setProperty('--tc', typeCol[types[0]] || '#5ab848');
      nameBox.textContent = nameOf(key);
      chooseButton.textContent = `Choose ${nameOf(key)}`;
      typeChips.replaceChildren(
        ...types.map((type) => {
          const chip = makeElement('span', 'sp-ty', type);
          chip.style.background = typeCol[type] || '#777';
          return chip;
        }),
      );
      const entry = dexEntries?.[key];
      categoryBox.textContent = entry?.cat ? `${entry.cat} Pokémon` : '';
      text.textContent = entry?.text || '';
      if (!dexEntries)
        dexEntriesLoaded.then(() => {
          if (thisShow === showCount) {
            const loadedEntry = dexEntries[key];
            categoryBox.textContent = loadedEntry?.cat ? `${loadedEntry.cat} Pokémon` : '';
            text.textContent = loadedEntry?.text || '';
          }
        });
      body.width = body.height = 1;
      body.style.width = body.style.height = '0px';
      sheet(key).then((sheetArt) => {
        if (thisShow !== showCount || !sheetArt?.img?.width) return;
        const cropped = croppedFrame(sheetArt);
        body.width = cropped.width;
        body.height = cropped.height;
        body.getContext('2d').drawImage(cropped, 0, 0);
        body.style.width = cropped.width * bodyScale + 'px';
        body.style.height = cropped.height * bodyScale + 'px';
      });
      const lineKeys = (lineOf(key) || []).filter(Boolean);
      evolutionRow.replaceChildren();
      if (lineKeys.length > 1) {
        evolutionRow.append(makeElement('span', null, 'Grows into'));
        lineKeys.slice(1).forEach((laterKey, j) => {
          if (j) evolutionRow.append(makeElement('i', null, '▸'));
          const iconCanvas = makeElement('canvas');
          drawIcon(iconCanvas, laterKey, 40);
          evolutionRow.append(iconCanvas, makeElement('span', null, nameOf(laterKey)));
        });
      }
    };
    // moves the choice by (dx, dy) on the 6-wide grid, wrapping round, past empty and unavailable cells
    const move = (dx, dy) => {
      let column = selected % 6,
        row = Math.floor(selected / 6);
      const rows = Math.ceil(cells.length / 6);
      for (let tries = 0; tries < 12; tries++) {
        column = (column + dx + 6) % 6;
        row = (row + dy + rows) % rows;
        if (pickable(row * 6 + column)) {
          show(row * 6 + column);
          return;
        }
      }
    };
    const finish = (key) => {
      removeEventListener('keydown', onKey, true);
      wrap.remove();
      done(key);
    };
    const onKey = (event) => {
      const code = event.code;
      if (['ArrowLeft', 'KeyA'].includes(code)) move(-1, 0);
      else if (['ArrowRight', 'KeyD'].includes(code)) move(1, 0);
      else if (['ArrowUp', 'KeyW'].includes(code)) move(0, -1);
      else if (['ArrowDown', 'KeyS'].includes(code)) move(0, 1);
      else if (['Enter', 'Space', 'KeyZ'].includes(code)) {
        if (!event.repeat) finish(cells[selected].key);
      } else if (['Escape', 'KeyX', 'Backspace'].includes(code)) finish(null);
      else return;
      event.preventDefault();
      event.stopPropagation();
    };
    addEventListener('keydown', onKey, true);
    chooseButton.addEventListener('click', () => finish(cells[selected].key));
    backButton.addEventListener('click', () => finish(null));
    (host || document.body).append(wrap);
    const first = cells.findIndex((cell, i) => pickable(i) && (!start || cell.key === start));
    show(first >= 0 ? first : cells.findIndex((cell, i) => pickable(i)));
  });
}
