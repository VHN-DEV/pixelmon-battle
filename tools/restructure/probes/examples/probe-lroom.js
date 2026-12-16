// probe-lroom (template from batch 15) <root> [--dist]: plays the gigas chamber (each hall, picks, restart, applyMoves, goto) and drives lroom (open each
// room, keys, answers, close) from src and from the vendor originals (blob URLs) on a fake clock, and digests every canvas,
// the text, state, view, the trace messages and the sounds.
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
  const GIGAS = await import(arg.texts ? blob(arg.texts.gigas) : '/gigaschamber.js?probe' + q);
  const LROOM = await import(arg.texts ? blob(arg.texts.lroom) : '/lroom.js?probe' + q);
  const GR = await import('/gigasroom.js');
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
  const pix = (c) => (c.width && c.height ? sum(c.getContext('2d').getImageData(0, 0, c.width, c.height).data) : 0);
  const ser = (v) => JSON.stringify(v, (k, x) => (typeof x === 'function' ? 'fn' : ArrayBuffer.isView(x) ? Array.from(x) : x));
  const out = {};
  const keyOf = { U: 'ArrowUp', D: 'ArrowDown', L: 'ArrowLeft', R: 'ArrowRight' };

  // Fake time, frames, randomness, audio, resize.
  const real = {
    now: performance.now.bind(performance),
    raf: window.requestAnimationFrame,
    caf: window.cancelAnimationFrame,
    random: Math.random,
    AC: window.AudioContext,
    RO: window.ResizeObserver,
  };
  let clock = 1000,
    queue = [],
    frameIds = 0,
    seed = 1;
  const sounds = acc();
  performance.now = () => clock;
  // The home page's own loop also lands in the queue; every queued callback runs once per fake frame.
  window.requestAnimationFrame = (cb) => (queue.push([++frameIds, cb]), frameIds);
  window.cancelAnimationFrame = (id) => (queue = queue.filter(([i]) => i !== id));
  Math.random = () => ((seed = (Math.imul(seed, 1103515245) + 12345) >>> 0), seed / 4294967296);
  const param = (name) => ({
    value: 0,
    setValueAtTime: (...a) => feed(sounds, name + 'set' + a),
    exponentialRampToValueAtTime: (...a) => feed(sounds, name + 'ramp' + a),
  });
  const node = (kind) => {
    const n = {
      kind,
      connect: (to) => (feed(sounds, kind + '>' + to.kind), to),
      start: (...a) => feed(sounds, kind + ' start ' + a),
      stop: (...a) => feed(sounds, kind + ' stop ' + a),
    };
    return n;
  };
  window.AudioContext = class {
    constructor() {
      this.state = 'running';
      this.sampleRate = 8000;
      this.destination = { kind: 'out' };
    }
    get currentTime() {
      return clock / 1000;
    }
    resume() {}
    createBuffer(c, n, r) {
      const data = new Float32Array(n);
      feed(sounds, 'buffer ' + n);
      return { getChannelData: () => data, data };
    }
    createBufferSource() {
      const n = node('src');
      Object.defineProperty(n, 'buffer', { set: (b) => feed(sounds, 'noise ' + sum(b.data.map((x) => Math.round(x * 1e4)))) });
      return n;
    }
    createBiquadFilter() {
      return Object.assign(node('filter'), { frequency: param('f'), Q: param('q') });
    }
    createGain() {
      return Object.assign(node('gain'), { gain: param('g') });
    }
    createOscillator() {
      return Object.assign(node('osc'), { frequency: param('of') });
    }
  };
  window.ResizeObserver = class {
    observe() {}
    disconnect() {}
  };

  const realDateNow = Date.now;
  Date.now = () => 1.7e12 + clock;
  try {
    const step = (n, snap) => {
      for (let i = 0; i < n; i++) {
        clock += 16.67;
        const due = queue;
        queue = [];
        for (const [, cb] of due) cb(clock);
        i % 3 === 0 && snap();
      }
    };
    const play = async (moves, snap) => {
      for (const m of moves) {
        dispatchEvent(new KeyboardEvent('keydown', { key: keyOf[m] }));
        step(2, snap);
        dispatchEvent(new KeyboardEvent('keyup', { key: keyOf[m] }));
        step(24, snap);
      }
    };
    const canvases = (host) => [...host.querySelectorAll('canvas')].map((c) => c.width + 'x' + c.height + ':' + pix(c)).join(';');

    // ---- The gigas chamber, from each hall.
    out.css = GIGAS.GIGAS_CSS.length + ':' + sum([...(GIGAS.GIGAS_CSS + ser(GIGAS.REGIS))].map((c) => c.charCodeAt(0)));
    for (const hall of [0, 1, 2, 3]) {
      seed = 77;
      clock = 1000;
      queue = [];
      const a = acc();
      let style = document.getElementById('probe-css');
      style ||= document.head.appendChild(Object.assign(document.createElement('style'), { id: 'probe-css' }));
      style.textContent = GIGAS.GIGAS_CSS;
      const host = document.createElement('div');
      host.style.cssText = 'position:fixed;left:0;top:0;width:720px;height:560px';
      document.body.appendChild(host);
      const game = await GIGAS.createGigasChamber(host, {
        halls: GR.HALLS,
        startHall: hall,
        touch: true,
        endText: 'Done',
        onSolved: (r) => feed(a, 'solved' + ser(r)),
        onLeave: () => feed(a, 'leave'),
      });
      const snap = () => feed(a, host.textContent + host.innerHTML.length + ser([game.state, game.view]) + canvases(host));
      step(120, snap);
      await play('UURRDDLLUURRUULLDRRU', snap);
      game.pick(1);
      step(30, snap);
      await play('UULLRRDDUURR', snap);
      game.pick(0);
      step(200, snap);
      game.restart();
      step(60, snap);
      feed(a, ser([game.applyMoves('UURX' + 'RRUL'), game.state]));
      step(60, snap);
      game.goto((hall + 1) % 4);
      step(200, snap);
      await play('UULR', snap);
      game.destroy();
      host.remove();
      out['gigas' + hall] = a.n + ':' + a.h;
    }

    // ---- lroom: opens each room as the adventure does, records its trace, answers, closes.
    for (const [room, extra] of [
      ['rock', { push: false }],
      ['ice', {}],
      ['steel', {}],
      ['electric', {}],
      ['dragon', { types: ['dragon'] }],
      ['dragon', { retry: true }],
      ['gigas', {}],
      ['nope', {}],
    ]) {
      seed = 77;
      clock = 1000;
      queue = [];
      const a = acc();
      const sent = [];
      const send = (m) => (sent.push({ ...m, q: undefined, s: undefined }), true);
      const opened = await LROOM.openRoom({ room, key: 'k-' + room, dex: '0448', endText: 'Done', ...extra }, send);
      const host = document.querySelector('.lroom');
      const snap = () =>
        feed(a, (host ? host.textContent + host.innerHTML.length + canvases(host) : 'none') + LROOM.roomOpen() + !!LROOM.roomNow());
      feed(a, ser([opened, LROOM.roomOpen()]));
      step(30, snap);
      await play('UURRLD', snap);
      feed(a, ser([LROOM.onChamber({ key: 'other' }), LROOM.onChamber({ key: 'k-' + room, error: 'Not yet' })]));
      step(20, snap);
      await new Promise((r) => setTimeout(r, 2400));
      step(20, snap);
      feed(a, ser([LROOM.onChamber({ key: 'k-' + room }), LROOM.onChamber({ key: 'k-' + room, solved: true })]));
      LROOM.closeRoom();
      step(5, snap);
      await new Promise((r) => setTimeout(r, 50));
      // The trace goes out in chunks on a real-time interval: compare the joined events, not the chunks.
      const events = sent.filter((m) => m.t === 'roomTrace').flatMap((m) => m.ev);
      feed(
        a,
        ser([events, sent.filter((m) => m.t !== 'roomTrace'), [...new Set(sent.map((m) => m.key))]]) +
          document.querySelectorAll('.lroom').length,
      );
      out['lroom-' + room + (extra.retry ? '-retry' : '')] = a.n + ':' + a.h;
    }
    out.sounds = sounds.n + ':' + sounds.h;
  } finally {
    Date.now = realDateNow;
    performance.now = real.now;
    window.requestAnimationFrame = real.raf;
    window.cancelAnimationFrame = real.caf;
    Math.random = real.random;
    window.AudioContext = real.AC;
    window.ResizeObserver = real.RO;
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
    const texts = { gigas: vendor('gigaschamber.js'), lroom: vendor('lroom.js') };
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
