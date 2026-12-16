// probe-doll (template from batch 16) <root> [--dist]: compares doll.js (data exports; cleanDoll, wornDoll, supOf, dollKey, dollArms, paintDoll,
// paintDollStrip, supUrl on many dolls) and dolledit.js (the editor in a stub dialog clicked through every tab, option and
// swatch, random, save, remove, Escape, close; dollUrl, dollFaceOn) from src with the vendor originals (blob URLs), seeded random.
const path = require('path'),
  fs = require('fs'),
  crypto = require('crypto');
const root = process.argv[2],
  dist = process.argv.includes('--dist');
const { launchChrome } = require(path.join(root, 'tests/browser/chrome.js'));
const { startTestServer } = require(path.join(root, 'tests/browser/test-server.js'));

async function pageProbe(arg) {
  const blob = (t) => URL.createObjectURL(new Blob([t], { type: 'text/javascript' }));
  const q = arg.q || '';
  // dolledit imports '/doll.js': for the vendor run it gets the vendor doll blob, for src the served one.
  const DOLL = await import(arg.texts ? blob(arg.texts.doll) : '/doll.js?probe' + q);
  const dollUrlFor = arg.texts ? null : '/doll.js';
  const EDIT = await import(
    arg.texts ? blob(arg.texts.edit.split('"/doll.js"').join(JSON.stringify(blob(arg.texts.doll)))) : '/dolledit.js?probe' + q
  );
  const acc = () => ({ h: 0, n: 0 });
  const feed = (a, s) => {
    for (let i = 0; i < s.length; i++) a.h = (Math.imul(a.h, 31) + s.charCodeAt(i)) | 0;
    a.n++;
  };
  const sum = (d) => {
    let h = 0;
    for (let i = 0; i < d.length; i++) h = (Math.imul(h, 31) + d[i]) | 0;
    return h;
  };
  const ser = (v) => JSON.stringify(v, (k, x) => (typeof x === 'function' ? 'fn' : ArrayBuffer.isView(x) ? sum(x) : x));
  const out = {};
  let seed = 3;
  const realRandom = Math.random;
  Math.random = () => ((seed = (Math.imul(seed, 1103515245) + 12345) >>> 0), seed / 4294967296);
  try {
    // ---- doll.js: data, and every function on many dolls.
    const data = acc();
    for (const k of Object.keys(DOLL).sort()) feed(data, k + ser(DOLL[k]));
    out.data = data.n + ':' + data.h;
    const pick = (list) => list[Math.floor(Math.random() * list.length)];
    const P = DOLL.PALETTE;
    const dolls = [DOLL.DEFAULT_DOLL, null, 'x', {}, { on: true }, { ...DOLL.DEFAULT_DOLL, hair: 'nope', skin: 'red', extras: 'x' }];
    for (const sup of Object.keys(DOLL.SUPPORTERS)) dolls.push({ ...DOLL.DEFAULT_DOLL, sup }, { ...DOLL.DEFAULT_DOLL, sup, on: true });
    for (let i = 0; i < 60; i++)
      dolls.push({
        on: i % 7 !== 0,
        pose: DOLL.POSES ? pick(DOLL.POSES).id : undefined,
        face: pick(DOLL.FACES).id,
        skin: pick(DOLL.SKINS),
        eyes: pick(DOLL.EYES).id,
        eyeColor: pick(P),
        eye2Color: i % 5 ? '' : pick(P),
        mouth: pick(DOLL.MOUTHS).id,
        hair: pick(DOLL.HAIR).id,
        hairColor: i % 9 ? pick(P) : '#123456',
        hair2Color: i % 4 ? '' : pick(P),
        top: pick(DOLL.TOPS).id,
        topColor: pick(P),
        top2Color: pick(P),
        hat: i % 3 ? pick(DOLL.HATS).id : 'none',
        hatColor: pick(P),
        hat2Color: pick(P),
        extras: DOLL.EXTRAS.slice(i % DOLL.EXTRAS.length, (i % DOLL.EXTRAS.length) + (i % 5)).map((e) => ({
          id: e.id,
          color: i % 2 ? e.color : pick(P),
        })),
      });
    const fns = acc();
    for (const doll of dolls) {
      const clean = DOLL.cleanDoll(doll);
      feed(
        fns,
        ser([clean, DOLL.wornDoll(doll), DOLL.supOf(doll), DOLL.dollKey(doll), DOLL.dollKey(doll, DOLL.MEGA_KEY), DOLL.dollArms(doll)]),
      );
      feed(fns, String(sum(DOLL.paintDoll(doll))) + sum(DOLL.paintDoll(doll, '#93bbec')));
      DOLL.paintDollStrip && feed(fns, String(sum(DOLL.paintDollStrip(doll))));
    }
    for (const sup of Object.keys(DOLL.SUPPORTERS)) feed(fns, DOLL.supUrl(sup, 'menu') + DOLL.supUrl(sup, 'big'));
    out.fns = fns.n + ':' + fns.h;

    // ---- dolledit.js: the editor in a stub dialog, clicked through.
    const ed = acc();
    const host = document.createElement('div');
    host.innerHTML =
      '<div id="dollEd" hidden><canvas id="dollBig"></canvas><canvas id="dollWalk" width="64" height="64"></canvas><div id="dollTabs"></div><div id="dollOpts"></div><div id="dollCols"></div><button id="dollRandom"></button><button id="dollCancel"></button><button id="dollSave"></button><button id="dollRemove"></button></div>';
    document.body.appendChild(host);
    const pixels = (c) => (c.width && c.height ? sum(c.getContext('2d').getImageData(0, 0, c.width, c.height).data) : 0);
    const snap = () => {
      let s = host.innerHTML.replace(/data:image[^"]*/g, (u) => 'url' + u.length);
      for (const c of host.querySelectorAll('canvas')) s += c.width + 'x' + c.height + ':' + pixels(c) + ';';
      feed(ed, s);
    };
    const saved = [];
    const toasts = [];
    for (const start of [null, dolls[10], dolls[20]]) {
      EDIT.openDollEditor({ doll: start, toast: (t) => toasts.push(t), onSave: (d) => saved.push(d) });
      snap();
      const tabs = [...host.querySelectorAll('#dollTabs button')];
      for (let t = 0; t < tabs.length; t++) {
        host.querySelectorAll('#dollTabs button')[t].click();
        snap();
        const opts = host.querySelectorAll('#dollOpts button');
        for (const k of [0, 1, opts.length - 1, 2, 3, 4, 5, 6, 1]) {
          const b = host.querySelectorAll('#dollOpts button')[k];
          b && (b.click(), snap());
        }
        const sw = host.querySelectorAll('#dollCols .dollsw');
        for (const k of [0, 2, sw.length - 1]) {
          const b = host.querySelectorAll('#dollCols .dollsw')[k];
          b && b.tagName === 'BUTTON' && (b.click(), snap());
        }
        const input = host.querySelector('#dollCols input[type=color]');
        input && ((input.value = '#4488cc'), input.dispatchEvent(new Event('input')), snap());
      }
      host.querySelector('#dollRandom').click();
      snap();
      host.querySelector('#dollRandom').click();
      snap();
      host.querySelector(start ? '#dollRemove' : '#dollSave').click();
      snap();
    }
    EDIT.openDollEditor({ doll: dolls[30], onSave: (d) => saved.push(d) });
    host.querySelector('#dollEd').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    snap();
    EDIT.openDollEditor({ doll: dolls[31], onSave: (d) => saved.push(d) });
    EDIT.closeDollEditor();
    EDIT.closeDollEditor();
    snap();
    feed(ed, ser([saved, toasts]));
    const img = new Image();
    for (const d of dolls.slice(0, 30)) {
      EDIT.dollFaceOn(img, d);
      const url = EDIT.dollUrl(d);
      feed(ed, (img.src.startsWith('data:') ? 'data' + img.src.length : img.src) + (url.startsWith('data:') ? 'data' + url.length : url));
    }
    host.remove();
    out.edit = ed.n + ':' + ed.h;
  } finally {
    Math.random = realRandom;
  }
  return JSON.stringify(out);
}

(async () => {
  const server = await startTestServer({ dist });
  const chrome = await launchChrome({ width: 1280, height: 800 });
  try {
    const page = await chrome.newPage();
    await page.goto(server.url + '/');
    await new Promise((r) => setTimeout(r, 3000));
    const vendor = (file) =>
      fs
        .readFileSync(path.join(root, 'vendor/pixelmon-battle', file), 'utf8')
        .replace(/"\.?\/([a-z0-9]+)\.js"/g, (m, name) => '"' + server.url + '/' + name + '.js"');
    const texts = { doll: vendor('doll.js'), edit: fs.readFileSync(path.join(root, 'vendor/pixelmon-battle/dolledit.js'), 'utf8') };
    const results = {};
    for (const [label, arg] of [
      ['warm', { q: 'w' }],
      ['src', {}],
      ['vendor', { texts }],
    ]) {
      const text = String(await page.evaluate(`(${pageProbe.toString()})(${JSON.stringify(arg)})`).catch((e) => 'ERROR ' + e.message));
      if (!text.startsWith('{')) {
        console.log(label, text.slice(0, 600));
        continue;
      }
      results[label] = JSON.parse(text);
      console.log(dist ? 'dist' : 'dev', label, crypto.createHash('sha1').update(text).digest('hex').slice(0, 12), text);
    }
    if (results.src && results.vendor) {
      console.log(JSON.stringify(results.src) === JSON.stringify(results.vendor) ? 'SAME src vs vendor' : 'DIFF src vs vendor');
      for (const k of Object.keys(results.src)) results.src[k] !== results.vendor[k] && console.log('diff', k);
    }
    console.log('errors:', page.pageErrors.length, JSON.stringify(page.pageErrors).slice(0, 400));
  } finally {
    await chrome.close();
    await server.close?.();
    server.stop?.();
  }
})();
