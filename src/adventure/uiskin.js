// Asterra's one UI look (the blind judges, 2026-12-06: three dialects on screen at once). Every panel is the same dark box in a thin
// pixel frame: a dark line, then a bevel that is light on the top and left and dark on the bottom and right, stepped corners, a solid
// fill and a hard shadow under it. The frame is one small picture drawn here and laid on as a border image, so a panel only has to be
// named in FRAMED below. The chosen thing wears the lime ring (the same frame with a lime line); red is kept for choices that destroy.
// Big titles wear the logo's gold bands.
const SCALE = 4; // picture pixels per frame pixel (a frame pixel is 2 CSS px: whole device pixels at 1x and 2x)
const ROWS = [
  '...OOOOO...',
  '..OLLLLLO..',
  '.OLMMMMMDO.',
  'OLMMMMMMMDO',
  'OLMMMMMMMDO',
  'OLMMMMMMMDO',
  'OLMMMMMMMDO',
  'OLMMMMMMMDO',
  '.ODMMMMMDO.',
  '..ODDDDDO..',
  '...OOOOO...',
];
export const SKIN = { fill: '#10142a', line: '#04050c', light: '#5b68a3', dark: '#232a4d', lime: '#d6f531', gold: '#ffd24a' };
/** The frame as a CSS url() of a PNG: ROWS painted with colors (letter -> colour), with the same shape two pixels lower as its
 *  shadow; 11 x 13 frame pixels of SCALE picture pixels each. */
function framePicture(colors) {
  const canvas = document.createElement('canvas');
  canvas.width = 11 * SCALE;
  canvas.height = 13 * SCALE;
  const ctx = canvas.getContext('2d');
  const letterAt = (x, y) => (ROWS[y] || '')[x] || '.';
  for (let y = 0; y < 13; y++)
    for (let x = 0; x < 11; x++) {
      const letter = letterAt(x, y);
      ctx.fillStyle = letter !== '.' ? colors[letter] : letterAt(x, y - 2) !== '.' ? 'rgba(3,5,12,.5)' : 'rgba(0,0,0,0)'; // (the shadow: the same shape, two pixels down)
      ctx.fillRect(x * SCALE, y * SCALE, SCALE, SCALE);
    }
  return `url(${canvas.toDataURL('image/png')})`;
}
// every box that is a panel (a new one only needs its selector here, or the class hl-panel)
const FRAMED = [
  '.hl-panel',
  '.hl-menu .am-panel',
  '.hl-text',
  '.hl-menu .am-msg',
  '.hl-choice',
  '.hl-got',
  '.hl-heal',
  '.hl-name',
  '.hl-goal',
  '.hl-mon',
  '.hl-nzc',
  '.tm-card',
  '.ht-card',
  '.sp-panel',
  '.bm-case',
  '.bm-open',
  '.hf-champ',
];
const GOLD = ['.hl-gold', '.hl-menu .am-title', '.bm-name', '.hf-title', '.sp-name'];
let isInstalled = false;
/** Adds the #advSkin style sheet once (it also runs when this module loads; in Node there is no document and it does nothing). */
export function installSkin() {
  if (isInstalled || typeof document === 'undefined') return;
  isInstalled = true;
  const base = { O: SKIN.line, L: SKIN.light, D: SKIN.dark, M: SKIN.fill },
    style = document.createElement('style');
  style.id = 'advSkin';
  style.textContent = `
  :root { --hl-frame: ${framePicture(base)}; --hl-frame-sel: ${framePicture({ ...base, O: SKIN.lime, L: '#8fa33a' })}; }
  ${FRAMED.join(', ')} { border: 4px solid transparent !important; border-radius: 0 !important; background: ${SKIN.fill} padding-box !important; box-shadow: none !important;
    border-image: var(--hl-frame) ${5 * SCALE} ${5 * SCALE} ${7 * SCALE} ${5 * SCALE} fill / 10px 10px 14px 10px / 0 0 4px 0 stretch !important; -webkit-backdrop-filter: none !important; backdrop-filter: none !important; }
  .ht-card.sel, .hl-panel.sel { border-image-source: var(--hl-frame-sel) !important; }
  .hl-menu .am-screen { padding: 2px; }   /* (a scrolling list keeps off the frame) */
  /* the HUD's small chips: the frame is part of their size */
  .hl-name { padding: 5px 14px !important; } .hl-goal { padding: 3px 9px !important; color: #fff6dc !important; } .hl-goal::before { color: ${SKIN.gold}; }
  .hl-mon { padding: 3px 7px !important; } .hl-nzc { padding: 1px 7px !important; }
  @media (max-height: 520px), (max-width: 1000px) { .hl-mon { padding: 2px 3px !important; } }
  /* big titles: the logo's gold bands over its brown and navy */
  ${GOLD.join(', ')} { color: ${SKIN.gold}; background-image: linear-gradient(180deg, #fff4c8 0 28%, #ffe58a 28% 46%, #ffd24a 46% 64%, #ffbe2e 64% 82%, #f79f1c 82%); -webkit-background-clip: text; background-clip: text;
    -webkit-text-fill-color: transparent; text-shadow: none !important; filter: drop-shadow(0 2px 0 #b85c0a) drop-shadow(0 2px 0 #181b3a); }
  `;
  document.head.append(style);
}
installSkin();
