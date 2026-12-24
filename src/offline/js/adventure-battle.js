// The Adventure's battles on the battle screen (src/offline/css/battle.css). The site's page (src/game/app.js) plays and draws them, with the
// site's own engine; from here come the canvas that fills the screen, a camera that keeps the fighters clear of what lies over it, and the menu.
import { placeControls, addMenu } from '/offline/js/battle-controls.js';

const $ = id => document.getElementById(id);
const battle = $('battle'), stage = $('stage'), names = $('mini');
// As app.js has it: this narrow, the names and HP are the page's (#mini) and not the engine's, on plates that end this far down its canvas
const NARROW = matchMedia('(max-width: 700px)'), PLATES_END = 205;
const GROUND = 360;         // how far beyond the arena its ground is painted, world px
const BUTTON_ROW = 44;      // the row of Ball, Run, Pause and Bag over the moves, on a phone upright (adventure.css), px of battle.css's plan
const EASE = .08;           // of the way there, each frame
let match = null, covered = null, page = null, toggleMenu = null;

/** Shapes the canvas like the screen: as wide as the engine draws it (1920), on a phone upright 1080, so that nothing is too small to see. */
function fit() {
  const { clientWidth: width, clientHeight: height } = stage;
  if (!match || !width) return;
  const upright = NARROW.matches && height > width, W = upright ? 1080 : 1920, shape = { W, H: Math.round(W * height / width) };
  const { rkL } = match.b, { LAYOUT } = match.E, canvas = $('c'), scale = canvas.width / LAYOUT.W, isTurned = LAYOUT.W !== W;
  // (into both: the engine copies the arena's layout only when a battle with another arena comes)
  Object.assign(rkL, shape); Object.assign(LAYOUT, shape);
  if (match.render && !match.view3d) Object.assign(canvas, { width: Math.round(W * scale), height: Math.round(shape.H * scale) });
  else if (match.render && isTurned) page.remakeView();   // (the 2.5D view keeps the size it was made with)
  covered = placeControls(battle, { width, height, canvasW: W });
  const px = width / W, head = NARROW.matches ? names.offsetTop + names.offsetHeight : PLATES_END * px, unit = parseFloat(battle.style.getPropertyValue('--b'));
  for (const side of ['--head0', '--head1']) battle.style.setProperty(side, `${head}px`);
  // on a phone upright the buttons take the whole foot of the screen
  covered.band = upright ? { top: head / px, foot: covered.corner.h + BUTTON_ROW * unit / px } : null;
}
new ResizeObserver(fit).observe(stage);
new ResizeObserver(fit).observe(names);

const clamp = (v, min, max) => min > max ? (min + max) / 2 : Math.min(max, Math.max(min, v));
/**
 * Where a phone upright looks: the engine shows the trainers too, who stand far apart, and everyone would be small; here only the fighters,
 * in the middle of what the header and the buttons leave free.
 */
function uprightView(b, fighters) {
  const { W, H, zoom: [, closest] } = match.E.LAYOUT, { top, foot } = covered.band;
  const xs = fighters.flatMap(f => [f.x - Math.max(30, f.radius * 1.7), f.x + Math.max(30, f.radius * 1.7)]), ys = fighters.flatMap(f => [f.y - f.z - f.bodyH - 18, f.y + 10]);
  const box = { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
  const zoom = Math.max(leastZoom(b), Math.min(closest, .85 * Math.min(W / (box.x1 - box.x0), (H - top - foot) / (box.y1 - box.y0))));
  return { x: (box.x0 + box.x1) / 2, y: (box.y0 + box.y1) / 2 + (foot - top) / 2 / zoom, zoom };
}
/** The engine's view on the other screens, moved up or in so that nobody stands under the round buttons. */
function wideView(b, fighters, { x, y, zoom }) {
  const { W, H } = match.E.LAYOUT, { corner } = covered, inward = corner.side === 'right' ? 1 : -1;
  let up = 0, across = 0;
  for (const f of fighters) {
    const inX = ((f.x - x) * inward + f.radius * 1.5) * zoom + W / 2 - (W - corner.w), inY = (f.y - y) * zoom + H / 2 - (H - corner.h);
    if (inX <= 0 || inY <= 0) continue;
    if (inX < inY) across = Math.max(across, inX / zoom); else up = Math.max(up, inY / zoom);
  }
  return { x: x + across * inward, y: y + up, zoom };
}
/** The zoom at which the painted ground just fills the canvas. */
const leastZoom = b => Math.max(match.E.LAYOUT.W / (b.W + 2 * GROUND), match.E.LAYOUT.H / (b.H + 2 * GROUND));
/** Moves the camera on after the engine has: keeps the fighters clear of what lies over the arena, and to the ground that is painted. */
function keepInView(b) {
  const { cam } = b, follow = b.updateCamera, engine = { x: cam.x, y: cam.y, zoom: cam.zoom }, moved = { x: 0, y: 0, zoom: 1 };
  b.updateCamera = function () {
    Object.assign(cam, engine);   // (it eases its own on)
    follow.call(this);
    Object.assign(engine, { x: cam.x, y: cam.y, zoom: cam.z });
    const fighters = this.fighters.filter(f => f && !f.hidden && !f.fainted), isShow = this.over || this.camLive() || this.camFocusLive();
    const view = isShow || !fighters.length ? engine : covered.band ? uprightView(b, fighters) : wideView(b, fighters, engine);
    const to = { x: view.x - engine.x, y: view.y - engine.y, zoom: view.zoom / engine.zoom };
    for (const at in moved) moved[at] += (to[at] - moved[at]) * EASE;
    const { W, H } = match.E.LAYOUT, z = Math.max(leastZoom(b), engine.zoom * moved.zoom), out = { x: W / 2 / z - GROUND, y: H / 2 / z - GROUND };
    cam.zoom = cam.z = z;
    cam.x = clamp(engine.x + moved.x, out.x, b.W - out.x); cam.y = clamp(engine.y + moved.y, out.y, b.H - out.y);
  };
}

/**
 * A battle of the Adventure begins: called before its view is made, which takes the canvas's size from the layout.
 * @param {object} started  app.js's battle: E the engine, b the battle in it
 * @param {{ toast: (text: string) => void, remakeView: () => void }} app  remakeView: makes the battle's view again
 */
export function openBattleScreen(started, app) {
  match = started; page = app;
  toggleMenu ??= addMenu($('stageMenuBtn'), document.querySelector('#battle .stagebar'), { onChange: fit, toast: app.toast });
  toggleMenu(false);
  fit(); keepInView(match.b);
}
