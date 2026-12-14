// Draws the Pixelmon Battle logo: a Poké Ball on a background split red over black by a white seam that runs on through its band.
// One SVG, made into PNGs by headless Chrome (CHROME=path to override where it is looked for). Run: node scripts/make-logo.js
//   public/branding/logo_160.png: the whole icon, its corners rounded (the pages' favicon and header logo, the PWA icon)
//   Android: an adaptive icon (mipmap-anydpi-v26/ic_launcher.xml: a background, a foreground and a monochrome layer for themed
//   icons, 108 dp a side, the launcher showing the middle 72 through its mask), and the whole icon for Android 7 (48 dp)
const fs = require('fs'), os = require('os'), path = require('path'), { spawn } = require('child_process');
const ROOT = path.join(__dirname, '..');

const DEFS = `<defs>
  <linearGradient id="red" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff4a4a"/><stop offset=".5" stop-color="#d8141f"/><stop offset="1" stop-color="#7a0910"/></linearGradient>
  <linearGradient id="black" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#26262a"/><stop offset="1" stop-color="#040405"/></linearGradient>
  <linearGradient id="top" x1=".2" y1="0" x2=".6" y2="1"><stop offset="0" stop-color="#ff6b6b"/><stop offset=".45" stop-color="#e3262f"/><stop offset="1" stop-color="#9c0c15"/></linearGradient>
  <linearGradient id="bottom" x1=".3" y1="0" x2=".6" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".6" stop-color="#e9ecf1"/><stop offset="1" stop-color="#b9bfca"/></linearGradient>
  <radialGradient id="shade" cx=".35" cy=".3" r=".8"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".35"/></radialGradient>
  <clipPath id="ball"><circle cx="54" cy="54" r="25"/></clipPath>
  <mask id="button"><rect width="108" height="108" fill="#fff"/><circle cx="54" cy="54" r="9.2" fill="#000"/></mask>
  <filter id="blur16" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="1.6"/></filter>
  <filter id="blur22" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="2.2"/></filter></defs>`;
const TILT = -15.5;   // the seam's slope (30 down over 108 across), so the band carries it on
const LAYERS = {
  background: `<rect width="108" height="108" fill="url(#black)"/><path d="M0,0 L108,0 L108,39 L0,69Z" fill="url(#red)"/>
    <path d="M0,67.5 L108,37.5 L108,42.5 L0,72.5Z" fill="#fff"/><path d="M0,65 L108,35 L108,45 L0,75Z" fill="#fff" opacity=".25" filter="url(#blur16)"/>`,
  foreground: `<ellipse cx="55.5" cy="59" rx="26" ry="25" fill="#000" opacity=".55" filter="url(#blur22)"/>
    <g transform="rotate(${TILT} 54 54)"><g clip-path="url(#ball)"><rect x="28" y="28" width="52" height="26" fill="url(#top)"/><rect x="28" y="54" width="52" height="26" fill="url(#bottom)"/>
      <circle cx="54" cy="54" r="25" fill="url(#shade)"/><rect x="28" y="50.6" width="52" height="6.8" fill="#141416"/></g>
    <circle cx="54" cy="54" r="25" fill="none" stroke="#141416" stroke-width="2.6"/>
    <circle cx="54" cy="54" r="9.2" fill="#141416"/><circle cx="54" cy="54" r="6.4" fill="url(#bottom)"/><circle cx="54" cy="54" r="3.6" fill="none" stroke="#9aa1ad" stroke-width=".9"/>
    <ellipse cx="44" cy="39" rx="8.5" ry="4.2" fill="#fff" opacity=".6" transform="rotate(-32 44 39)"/><ellipse cx="37.5" cy="47" rx="1.8" ry="1.2" fill="#fff" opacity=".5"/></g>`,
  // one colour, the launcher tints it: the top solid, the bottom faint inside its rim, the button ringed by a gap
  monochrome: `<g transform="rotate(${TILT} 54 54)" fill="#fff"><g mask="url(#button)"><path d="M29.23,50.6 A25,25 0 0 1 78.77,50.6Z"/>
    <path d="M29.23,57.4 A25,25 0 0 0 78.77,57.4Z" opacity=".35"/><path d="M29.23,57.4 A25,25 0 0 0 78.77,57.4" fill="none" stroke="#fff" stroke-width="2.6"/></g>
    <circle cx="54" cy="54" r="6.4"/></g>`,
};
const svg = (layers, view = '0 0 108 108') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${view}" width="100%" height="100%">${DEFS}${layers.map(l => LAYERS[l]).join('')}</svg>`;
// the whole icon as Android 7 and the pages show it: the middle 72, corners rounded
const whole = `<div style="width:100%;height:100%;border-radius:22%;overflow:hidden">${svg(['background', 'foreground'], '18 18 72 72')}</div>`;

const DENSITY = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
const jobs = [['public/branding/logo_160.png', 160, whole]];
for (const [d, k] of Object.entries(DENSITY)) {
  jobs.push([`android/app/src/main/res/mipmap-${d}/ic_launcher.png`, 48 * k, whole]);
  for (const l of Object.keys(LAYERS)) jobs.push([`android/app/src/main/res/mipmap-${d}/ic_launcher_${l}.png`, 108 * k, svg([l])]);
}

// headless Chrome through its DevTools protocol: a page the size of each picture, its background see-through, a screenshot
const chrome = process.env.CHROME || ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(f => fs.existsSync(f));
if (!chrome) { console.error('Chrome not found: set CHROME to its path'); process.exit(1); }
(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pb-logo-'));
  const proc = spawn(chrome, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--remote-debugging-port=0', `--user-data-dir=${dir}`, 'about:blank'], { stdio: 'ignore' });
  try {
    let port;
    for (let i = 0; i < 100 && !port; i++) { await new Promise(r => setTimeout(r, 100)); try { port = fs.readFileSync(path.join(dir, 'DevToolsActivePort'), 'utf8').split('\n')[0]; } catch {} }
    if (!port) throw new Error('Chrome did not start');
    const page = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find(t => t.type === 'page');
    const ws = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
    let id = 0; const wait = {};
    ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id) wait[m.id]?.(m); else if (m.method === 'Page.loadEventFired') wait.load?.(); };
    const send = (method, params = {}) => new Promise((ok, no) => { wait[++id] = m => m.error ? no(new Error(`${method}: ${m.error.message}`)) : ok(m.result); ws.send(JSON.stringify({ id, method, params })); });
    await send('Page.enable');
    await send('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } });
    for (const [file, size, body] of jobs) {
      await send('Emulation.setDeviceMetricsOverride', { width: size, height: size, deviceScaleFactor: 1, mobile: false });
      const loaded = new Promise(r => wait.load = r);
      await send('Page.navigate', { url: 'data:text/html;base64,' + Buffer.from(`<!doctype html><style>html,body{margin:0;width:100%;height:100%;background:transparent}</style>${body}`).toString('base64') });
      await loaded;
      const { data } = await send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: size, height: size, scale: 1 } });
      fs.mkdirSync(path.dirname(path.join(ROOT, file)), { recursive: true });
      fs.writeFileSync(path.join(ROOT, file), Buffer.from(data, 'base64'));
      console.log(file, `${size}px`);
    }
    ws.close();
  } finally { proc.kill(); setTimeout(() => fs.rmSync(dir, { recursive: true, force: true }), 500); }
})().catch(e => { console.error(e.message); process.exit(1); });
