// Tournament bracket view: the winners and losers brackets of a double elimination, drawn as match cards joined by lines,
// with the grand final on top. The view zooms (buttons, "Fit"), pans by dragging with the mouse, and jumps to the player's
// match, the next or live match, or the final. Its zoom and scroll are kept on the host between redraws.

// the layout sizes, in px (unused: the code below writes the numbers out)
const CARD_WIDTH = 168,
  CARD_HEIGHT = 44,
  SMALL_GAP = 8,
  COLUMN_WIDTH = 202,
  TOP_GAP = 26,
  SVG_NS = 'http://www.w3.org/2000/svg';
// the drag in progress: the view and where the pointer and the scroll started
let dragging = null;
(window.addEventListener('pointermove', (event) => {
  dragging &&
    ((dragging.v.scrollLeft = dragging.l - (event.clientX - dragging.x)),
    (dragging.v.scrollTop = dragging.t - (event.clientY - dragging.y)));
}),
  window.addEventListener('pointerup', () => {
    (dragging?.v.classList.remove('grab'), (dragging = null));
  }));
const element = (tag, className, text) => {
  const node = document.createElement(tag);
  return (className && (node.className = className), text != null && (node.textContent = text), node);
};
/**
 * One bracket (winners or losers): rounds with two or more matches are split between a left and a right half that meet in the
 * middle; rounds with a single match go down the middle column. Returns the element, its size, and the cards to jump to.
 */
function drawSection(rounds, title, handlers) {
  const middleRounds = rounds.filter((round) => round.matches.length < 2),
    sideRounds = rounds.filter((round) => round.matches.length >= 2),
    roundCount = sideRounds.length,
    perSide = sideRounds.map((round) => round.matches.length / 2),
    mostPerSide = Math.max(1, perSide[0] || 1),
    height = 26 + mostPerSide * 52 + 8 + (middleRounds.length > 1 ? ((middleRounds.length - 1) * 74) / 2 : 0),
    width = (roundCount * 2 + 1) * 202,
    section = element('div', 'bk-sec');
  ((section.style.width = `${width}px`), (section.style.height = `${height + 30}px`), section.append(element('div', 'bk-title', title)));
  const area = element('div', 'bk-area');
  ((area.style.height = `${height}px`), section.append(area));
  const svg = document.createElementNS(SVG_NS, 'svg');
  (svg.setAttribute('width', width), svg.setAttribute('height', height), svg.classList.add('bk-lines'), area.append(svg));
  const addLine = (pathData, decided) => {
      const path = document.createElementNS(SVG_NS, 'path');
      (path.setAttribute('d', pathData), decided && path.classList.add('on'), svg.append(path));
    },
    found = [],
    centerY = [];
  for (let round = 0; round < roundCount; round++) {
    const count = perSide[round];
    centerY[round] = [];
    for (let index = 0; index < count; index++)
      round === 0
        ? (centerY[round][index] = 34 + index * 52 + 44 / 2)
        : perSide[round - 1] === count
          ? (centerY[round][index] = centerY[round - 1][index])
          : (centerY[round][index] = (centerY[round - 1][2 * index] + centerY[round - 1][2 * index + 1]) / 2);
  }
  const finalY = roundCount ? (centerY[roundCount - 1][0] + (centerY[roundCount - 1][1] ?? centerY[roundCount - 1][0])) / 2 : 34 + 44 / 2,
    placeCard = (match, x, y) => {
      const card = matchCard(match, handlers);
      return (
        (card.style.left = `${x}px`),
        (card.style.top = `${y - 44 / 2}px`),
        area.append(card),
        (match.mine || match.live || match.group || match.main) &&
          found.push({
            m: match,
            x: x + 168 / 2,
            y: y,
          }),
        card
      );
    },
    addRoundLabel = (x, label) => {
      const labelEl = element('div', 'bk-round', label);
      ((labelEl.style.left = `${x}px`), area.append(labelEl));
    };
  for (let side = 0; side < 2; side++)
    for (let round = 0; round < roundCount; round++) {
      const column = side ? 2 * roundCount - round : round,
        x = column * 202 + 34 / 2,
        count = perSide[round];
      addRoundLabel(x, sideRounds[round].label);
      for (let index = 0; index < count; index++) {
        const match = sideRounds[round].matches[side * count + index],
          y = centerY[round][index];
        placeCard(match, x, y);
        const decided = match.winner != null,
          toX = side ? (column - 1) * 202 + 34 / 2 + 168 : (column + 1) * 202 + 34 / 2,
          fromX = side ? x : x + 168;
        let toY;
        round === roundCount - 1
          ? (toY = finalY)
          : (toY = perSide[round + 1] === count ? centerY[round + 1][index] : centerY[round + 1][Math.floor(index / 2)]);
        const midX = (fromX + toX) / 2;
        addLine(`M${fromX},${y}H${midX}V${toY}H${toX}`, decided);
      }
    }
  const middleX = roundCount * 202 + 34 / 2,
    middleStep = 74;
  return (
    middleRounds.forEach((round, index) => {
      const y = finalY + index * middleStep,
        match = round.matches[0];
      if (!match) return;
      const labelEl = element('div', 'bk-round mid', round.label);
      ((labelEl.style.left = `${middleX}px`),
        (labelEl.style.top = `${y - 44 / 2 - 15}px`),
        area.append(labelEl),
        index &&
          addLine(
            `M${middleX + 168 / 2},${y - middleStep + 44 / 2}V${y - 44 / 2 - 15}`,
            middleRounds[index - 1].matches[0]?.winner != null,
          ),
        placeCard(match, middleX, y));
    }),
    {
      el: section,
      w: width,
      h: height + 30,
      found: found,
    }
  );
}
/** A match card: both players with seed, name and score; a live match can be watched, others picked. */
function matchCard(match, { onWatch: onWatch, onPick: onPick }) {
  const card = element(
      'div',
      'bk-card' +
        (match.mine ? ' mine' : '') +
        (match.live ? ' live' : '') +
        (match.group && !match.live ? ' called' : '') +
        (match.empty ? ' empty' : ''),
    ),
    sideRow = (player, side) => {
      const row = element('div', 'bk-side' + (match.winner == null ? '' : match.winner === side ? ' win' : ' lose'));
      return (
        row.append(
          element('span', 'bk-seed', player?.seed ? String(player.seed) : ''),
          element('span', 'bk-nm', player ? player.name : match.tbd?.[side] || match.empty ? '' : 'bye'),
          element(
            'span',
            'bk-sc',
            player && match.a && match.b && (match.winner != null || match.live || match.score[0] || match.score[1])
              ? String(match.score[side])
              : '',
          ),
        ),
        row
      );
    };
  return (
    card.append(sideRow(match.a, 0), sideRow(match.b, 1)),
    match.live
      ? (card.append(element('span', 'bk-tag', match.need > 1 ? 'LIVE · Bo3' : 'LIVE')),
        (card.title = 'Watch this match'),
        (card.onclick = () => onWatch?.(match.live)))
      : match.need > 1 && match.winner == null
        ? card.append(element('span', 'bk-tag dim', 'Bo3'))
        : match.group && card.append(element('span', 'bk-tag dim', 'NEXT')),
    match.a && match.b && (card.title ||= `${match.a.name} vs ${match.b.name}`),
    onPick && !match.live && (card.onclick = () => onPick(match)),
    card
  );
}
/**
 * Draws the bracket into host. bracket: { rounds, kinds ('W', 'L' or 'G' per round), labels, champion }; handlers: onWatch
 * and onPick.
 */
function draw(host, bracket, handlers = {}) {
  const roundsByKind = {
    W: [],
    L: [],
    G: [],
  };
  bracket.rounds.forEach((matches, index) =>
    roundsByKind[bracket.kinds[index]]?.push({
      label: (bracket.labels[index] || '').replace(/^(Winners|Losers) round /, 'Round '),
      matches: matches,
    }),
  );
  const saved = host._bk || {
      z: null,
      sx: null,
      sy: null,
    },
    tools = element('div', 'bk-tools'),
    viewport = element('div', 'bk-view'),
    inner = element('div', 'bk-inner'),
    scaled = element('div', 'bk-scale'),
    final = element('div', 'bk-final');
  final.append(
    element('div', 'bk-trophy', '🏆'),
    element('div', 'bk-title', bracket.champion ? `Champion: ${bracket.champion}` : 'Grand final'),
  );
  const grandFinal = element('div', 'bk-gf');
  (roundsByKind.G.forEach((round) =>
    round.matches.forEach((match) => {
      const card = matchCard(match, handlers);
      ((card.style.position = 'relative'), grandFinal.append(card));
    }),
  ),
    final.append(
      grandFinal,
      element(
        'div',
        'bk-note',
        'Winners bracket champion vs losers bracket champion · best of 3 (a second one if the losers bracket player wins)',
      ),
    ));
  const sections = [drawSection(roundsByKind.W, 'Winners bracket', handlers), drawSection(roundsByKind.L, 'Losers bracket', handlers)],
    totalWidth = Math.max(...sections.map((section) => section.w)),
    totalHeight = sections.reduce((sum, section) => sum + section.h, 0) + 170;
  ((final.style.width = `${totalWidth}px`),
    scaled.append(final, ...sections.map((section) => section.el)),
    (scaled.style.width = `${totalWidth}px`),
    inner.append(scaled),
    viewport.append(inner));
  let zoom = saved.z;
  const applyZoom = () => {
      ((scaled.style.transform = `scale(${zoom})`),
        (inner.style.width = `${totalWidth * zoom}px`),
        (inner.style.height = `${totalHeight * zoom}px`),
        (zoomLabel.textContent = `${Math.round(zoom * 100)}%`),
        (saved.z = zoom));
    },
    fitZoom = () => Math.max(0.15, Math.min(1, (viewport.clientWidth - 8) / totalWidth)),
    centerOn = (x, y) => {
      ((viewport.scrollLeft = x * zoom - viewport.clientWidth / 2), (viewport.scrollTop = y * zoom - viewport.clientHeight / 2));
    };
  let top = 170;
  const targets = [];
  for (const section of sections) {
    for (const target of section.found)
      targets.push({
        ...target,
        x: target.x + (totalWidth - section.w) / 2,
        y: target.y + top + 30,
      });
    top += section.h;
  }
  const addButton = (label, onClick, className = '') => {
      const button = element('button', 'small ' + className, label);
      return ((button.type = 'button'), (button.onclick = onClick), tools.append(button), button);
    },
    zoomBy = (factor) => {
      const centerX = (viewport.scrollLeft + viewport.clientWidth / 2) / zoom,
        centerY = (viewport.scrollTop + viewport.clientHeight / 2) / zoom;
      ((zoom = Math.max(0.15, Math.min(1.6, zoom * factor))), applyZoom(), centerOn(centerX, centerY));
    };
  addButton('−', () => zoomBy(1 / 1.25));
  const zoomLabel = element('span', 'bk-zoom');
  (tools.append(zoomLabel),
    addButton('+', () => zoomBy(1.25)),
    addButton('Fit', () => {
      ((zoom = fitZoom()), applyZoom(), (viewport.scrollLeft = 0), (viewport.scrollTop = 0));
    }));
  const mine = targets.find((target) => target.m.mine && target.m.winner == null) || targets.filter((target) => target.m.mine).at(-1);
  mine &&
    addButton(
      'Find me',
      () => {
        (zoom < 0.7 && ((zoom = 0.9), applyZoom()), centerOn(mine.x, mine.y));
      },
      'primary',
    );
  const next =
    targets.find((target) => target.m.main) || targets.find((target) => target.m.live) || targets.find((target) => target.m.group);
  (next &&
    addButton(next.m.live ? '● Live' : 'Next up', () => {
      (zoom < 0.7 && ((zoom = 0.9), applyZoom()), centerOn(next.x, next.y));
    }),
    addButton('Final', () => {
      (zoom < 0.5 && ((zoom = 0.8), applyZoom()), centerOn(totalWidth / 2, 80));
    }),
    (viewport.onpointerdown = (event) => {
      event.pointerType !== 'mouse' ||
        event.button ||
        event.target.closest('.bk-card.live, button') ||
        ((dragging = {
          v: viewport,
          x: event.clientX,
          y: event.clientY,
          l: viewport.scrollLeft,
          t: viewport.scrollTop,
        }),
        viewport.classList.add('grab'),
        event.preventDefault());
    }),
    viewport.addEventListener('scroll', () => {
      ((saved.sx = viewport.scrollLeft), (saved.sy = viewport.scrollTop));
    }),
    host.replaceChildren(tools, viewport),
    (host._bk = saved),
    requestAnimationFrame(() => {
      if (zoom == null) {
        ((zoom = Math.max(fitZoom(), Math.min(0.8, viewport.clientWidth / 900))), applyZoom());
        const target = mine && mine.m.winner == null ? mine : next;
        target ? centerOn(target.x, target.y) : centerOn(totalWidth / 2, 80);
      } else (applyZoom(), (viewport.scrollLeft = saved.sx ?? 0), (viewport.scrollTop = saved.sy ?? 0));
    }));
}
export { draw };
