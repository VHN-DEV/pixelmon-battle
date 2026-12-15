// Draws Unicode braille (U+2800 to U+28FF) as dots, so it looks the same whatever the font: each character becomes a small SVG
// with one circle per raised dot, next to the character itself (kept for copying and screen readers).

const SVG_NS = 'http://www.w3.org/2000/svg',
  // where dots 1 to 8 sit in a 6 x 12 cell: 1-3 down the left, 4-6 down the right, 7 and 8 below (8-dot braille)
  DOT_CENTERS = [
    [1, 1],
    [1, 4],
    [1, 7],
    [4, 1],
    [4, 4],
    [4, 7],
    [1, 10],
    [4, 10],
  ];
/** One braille character as a cell: the dots of its bits (bit i = dot i + 1), and the character. */
function brailleCell(character) {
  const dots = character.codePointAt(0) - 10240,
    svg = document.createElementNS(SVG_NS, 'svg');
  (svg.setAttribute('viewBox', dots & 192 ? '0 0 6 12' : '0 0 6 9'),
    svg.setAttribute('aria-hidden', 'true'),
    svg.classList.add('bdots'),
    DOT_CENTERS.forEach(([x, y], dotIndex) => {
      if (dots & (1 << dotIndex)) {
        const circle = document.createElementNS(SVG_NS, 'circle');
        (circle.setAttribute('cx', x + 0.5), circle.setAttribute('cy', y + 0.5), circle.setAttribute('r', 1.15), svg.append(circle));
      }
    }));
  const cell = document.createElement('span');
  ((cell.className = 'bcell'), cell.append(svg));
  const label = document.createElement('span');
  return ((label.className = 'bchar'), (label.textContent = character), cell.append(label), cell);
}
/** Fills an element with text, braille characters drawn as dots, line breaks kept. Returns the element. */
function setBraille(element, text) {
  element.textContent = '';
  for (const character of String(text ?? '')) {
    const codePoint = character.codePointAt(0);
    codePoint >= 10240 && codePoint <= 10495
      ? element.append(brailleCell(character))
      : character ===
          `
`
        ? element.append(document.createElement('br'))
        : element.append(document.createTextNode(character));
  }
  return (element.classList.add('bdrawn'), element);
}
/** Draws every '.braille' element under root that is not drawn yet. */
function drawBrailleIn(root = document) {
  for (const element of root.querySelectorAll('.braille:not(.bdrawn)')) setBraille(element, element.textContent);
}
export { drawBrailleIn, setBraille };
