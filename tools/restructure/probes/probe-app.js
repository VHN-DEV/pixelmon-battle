// probe-app <root> [--dist] [--self] [--mutate "<from>|<to>"]: opens adventure.html with app.js (the site's app) as the src copy
// and as the vendor original, and compares what the page shows. The demo's launcher (/js/adventure.js, in dist adventure.min.js;
// it opens the adventure at once) is left out, so the page stays on app.js's own screens; the in-page server (adventure-offline.js)
// still answers. Each copy runs in a fresh Chrome with Math.random seeded and Date stopped at a set time, then the same steps
// (the menu tabs, a few screens); after each step, once the page has settled, its DOM is written down (tags, ids, classes,
// attributes, text; canvases by size) with localStorage. On a difference it prints the first step and the first place in it
// that differ.
// --self plays the vendor copy twice (it must say SAME); --mutate replaces text in the vendor copy first (it must then say DIFF).
const path = require('path'),
  fs = require('fs');
const root = path.resolve(process.argv[2]),
  dist = process.argv.includes('--dist'),
  self = process.argv.includes('--self'),
  mutate = process.argv.includes('--mutate') ? process.argv[process.argv.indexOf('--mutate') + 1].split('|') : null;
const { launchChrome } = require(path.join(root, 'tests/browser/chrome.js'));
const { startTestServer } = require(path.join(root, 'tests/browser/test-server.js'));
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// The steps after the page has loaded: [label, selector to click, or null to only wait].
const STEPS = [
  ['boot', null],
  ['tab community', '[data-nav=people]'],
  ['tab stats', '[data-nav=stats]'],
  ['tab guide', '[data-nav=guide]'],
  ['tab play', '[data-nav=play]'],
  ['grid', '#gridBtn'],
];

// Runs in every new document before its own scripts: fixed dice and calendar, the player's name (app.js connects only once it has
// one; the demo's launcher, left out here, sets it the same way), and Save-Data on.
const PAGE_SETUP = `(() => {
  let seed = 7;
  Math.random = () => ((seed = (Math.imul(seed, 1103515245) + 12345) >>> 0), seed / 4294967296);
  const RealDate = Date, START = Date.UTC(2026, 11, 1, 12, 0, 0);
  const now = () => START; // stopped: a clock that moved with real time made times saved to localStorage differ
  globalThis.Date = class extends RealDate {
    constructor(...args) { super(...(args.length ? args : [now()])); }
    static now() { return now(); }
  };
  try { if (!localStorage.getItem('pbr.name')) localStorage.setItem('pbr.name', '"Trainer"'); } catch {}
  // Save-Data: backdrop.js then stays off (its battles behind the menu run on real time). app.js does not read this.
  Object.defineProperty(Navigator.prototype, 'connection', { get: () => ({ saveData: true, effectiveType: '4g' }) });
})();`;

// Runs in the page: the DOM written down as text, one line per node, and localStorage.
const SNAPSHOT = `(() => {
  const lines = [];
  const walk = (node, depth) => {
    if (node.nodeType === 3) {
      const text = node.textContent.trim();
      if (text) lines.push(' '.repeat(depth) + JSON.stringify(text));
      return;
    }
    if (node.nodeType !== 1 || node.tagName === 'SCRIPT' || node.tagName === 'STYLE') return;
    const attributes = [...node.attributes].map((a) => a.name + '=' + JSON.stringify(a.value)).sort().join(' ');
    const extra = node.tagName === 'CANVAS' ? ' ' + node.width + 'x' + node.height : node.tagName === 'INPUT' ? ' value=' + JSON.stringify(node.value) : '';
    lines.push(' '.repeat(depth) + node.tagName.toLowerCase() + (attributes ? ' ' + attributes : '') + extra);
    for (const child of node.childNodes) walk(child, depth + 1);
  };
  walk(document.body, 0);
  const storage = Object.keys(localStorage).sort().map((key) => key + '=' + localStorage.getItem(key));
  return JSON.stringify({ dom: lines, storage });
})()`;

(async () => {
  const server = await startTestServer({ dist });
  const pageErrors = [];
  try {
    let vendorText = fs.readFileSync(path.join(root, 'vendor/pixelmon-battle/app.js'), 'utf8');
    if (mutate) {
      if (!vendorText.includes(mutate[0])) throw new Error('--mutate: text not found in the vendor file');
      vendorText = vendorText.replace(mutate[0], mutate[1]);
    }
    const copies = self
      ? [
          ['vendor1', true],
          ['vendor2', true],
        ]
      : [
          ['src', false],
          ['vendor', true],
        ];
    const results = [];
    for (const [label, vendor] of copies) {
      const chrome = await launchChrome({ width: 1280, height: 800 });
      // A Chrome that dies mid-run leaves its DevTools calls unanswered for ever: each copy gets at most 6 minutes.
      let watchdog;
      const timeout = new Promise((_, reject) => {
        watchdog = setTimeout(() => reject(new Error('no answer from Chrome in 6 min')), 360000);
      });
      try {
        await Promise.race([
          timeout,
          (async () => {
            const page = await chrome.newPage();
            // A dialog (alert, confirm) would stop the page: it is accepted and written down. Every evaluate gets at most 30 s.
            const dialogs = [];
            page.connection.eventListeners.add((event) => {
              if (event.sessionId !== page.sessionId || event.method !== 'Page.javascriptDialogOpening') return;
              dialogs.push(event.params.type + ': ' + event.params.message);
              page.send('Page.handleJavaScriptDialog', { accept: true }).catch(() => {});
            });
            const evaluate = (expression) =>
              Promise.race([
                page.evaluate(expression),
                sleep(30000).then(() => Promise.reject(new Error('the page did not answer in 30 s'))),
              ]);
            await page.send('Page.addScriptToEvaluateOnNewDocument', { source: PAGE_SETUP });
            // /app.js: the vendor text for the vendor copy (the src copy is what the server serves); /js/adventure.js (dist: .min.js): left out.
            await page.send('Fetch.enable', {
              patterns: [{ urlPattern: '*/app.js' }, { urlPattern: '*/js/adventure.js' }, { urlPattern: '*/js/adventure.min.js' }],
            });
            page.connection.eventListeners.add((event) => {
              if (event.sessionId !== page.sessionId || event.method !== 'Fetch.requestPaused') return;
              const { requestId, request } = event.params;
              const urlPath = new URL(request.url).pathname;
              const body = /^\/js\/adventure(\.min)?\.js$/.test(urlPath) ? '' : urlPath === '/app.js' && vendor ? vendorText : null;
              if (body == null) return void page.send('Fetch.continueRequest', { requestId }).catch(() => {});
              page
                .send('Fetch.fulfillRequest', {
                  requestId,
                  responseCode: 200,
                  responseHeaders: [{ name: 'Content-Type', value: 'text/javascript' }],
                  body: Buffer.from(body).toString('base64'),
                })
                .catch(() => {});
            });
            await page.goto(server.url + '/adventure.html');
            // A step is written down once the page has settled: the same snapshot twice, two seconds apart (at most 40 s).
            const settled = async () => {
              let last = null;
              for (let i = 0; i < 20; i++) {
                await sleep(2000);
                const now = await evaluate(SNAPSHOT);
                if (now === last) return JSON.parse(now);
                last = now;
              }
              throw new Error('the page did not settle in 40 s');
            };
            // Booted: a first visit ends on the welcome screen, once the in-page server's welcome has come; app.js says hello only after
            // the engine (20 MB) has loaded, which can leave the page still for seconds on a busy machine (at most 60 s)
            for (let i = 0; !(await evaluate("document.body?.dataset.screen === 'welcome'")); i++) {
              if (i > 120) throw new Error('no welcome screen in 60 s');
              await sleep(500);
            }
            const snapshots = [];
            for (const [step, selector] of STEPS) {
              if (selector) {
                const clicked = await evaluate(
                  `(() => { const e = document.querySelector(${JSON.stringify(selector)}); e?.click(); return !!e; })()`,
                );
                if (!clicked) throw new Error(`step "${step}": ${selector} not found`);
              }
              const snapshot = await settled();
              snapshots.push([step, { ...snapshot, dialogs: dialogs.splice(0) }]);
            }
            results.push(snapshots);
            pageErrors.push(...page.pageErrors);
            console.log(dist ? 'dist' : 'dev', label, snapshots.map(([step, s]) => `${step}: ${s.dom.length} nodes`).join(', '));
          })(),
        ]);
      } catch (error) {
        results.push(null);
        console.log(dist ? 'dist' : 'dev', label, 'ERROR', error.message);
      } finally {
        clearTimeout(watchdog);
        await Promise.race([chrome.close(), sleep(10000)]);
      }
    }
    const [a, b] = results;
    let same = !!a && !!b;
    for (let i = 0; same && i < a.length; i++) {
      for (const part of ['dom', 'storage', 'dialogs']) {
        const x = a[i][1][part],
          y = b[i][1][part];
        const at = x.findIndex((line, j) => line !== y[j]);
        if (at < 0 && x.length === y.length) continue;
        same = false;
        const where = at < 0 ? Math.min(x.length, y.length) : at;
        console.log(
          `  first difference: step "${a[i][0]}", ${part} line ${where}:\n    ${String(x[where]).slice(0, 300)}\n    ${String(y[where]).slice(0, 300)}`,
        );
        break;
      }
    }
    const names = copies.map(([label]) => label).join(' vs ');
    console.log(same ? `SAME ${names}` : `DIFF ${names}`);
    console.log('errors:', pageErrors.length, JSON.stringify(pageErrors).slice(0, 300));
  } finally {
    await server.close?.();
    server.stop?.();
  }
})();
