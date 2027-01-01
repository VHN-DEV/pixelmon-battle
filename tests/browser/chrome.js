// Headless Chrome driven over the DevTools protocol, for the checks that need the real browser: the engine's golden runs and the
// smoke screenshots (tests/golden, tests/smoke). Uses the installed Chrome (CHROME_PATH to pick another) and
// Node's own WebSocket, so no Puppeteer / Playwright download.
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  '/usr/bin/google-chrome',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
];
const PAGE_LOAD_TIMEOUT_MS = 60_000;
const PROFILE_PREFIX = 'pixelmon-battle-chrome-';

/** One DevTools connection: numbered requests and their replies, plus event listeners. */
class DevToolsConnection {
  constructor(socket) {
    this.socket = socket;
    this.nextRequestId = 1;
    this.pendingRequests = new Map();
    this.eventListeners = new Set();
    socket.addEventListener('message', ({ data }) => this.handleMessage(JSON.parse(data)));
    // Chrome may quit before it answers the last request (Browser.close): without this its caller would wait for ever
    socket.addEventListener('close', () => {
      for (const { method, reject } of this.pendingRequests.values()) reject(new Error(`${method}: Chrome has quit`));
    });
  }

  handleMessage(message) {
    if (message.id === undefined) {
      for (const listener of this.eventListeners) listener(message);
      return;
    }
    const request = this.pendingRequests.get(message.id);
    this.pendingRequests.delete(message.id);
    if (message.error) request.reject(new Error(`${request.method}: ${message.error.message}`));
    else request.resolve(message.result);
  }

  send(method, params = {}, sessionId) {
    const id = this.nextRequestId++;
    this.socket.send(JSON.stringify({ id, method, params, sessionId }));
    return new Promise((resolve, reject) => this.pendingRequests.set(id, { method, resolve, reject }));
  }

  /** Resolves with the first event of that name (and session) for which `accept` returns true. */
  waitForEvent(method, sessionId, timeoutMs, accept = () => true) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.eventListeners.delete(listener);
        reject(new Error(`timed out waiting for ${method}`));
      }, timeoutMs);
      const listener = (event) => {
        if (event.method !== method || event.sessionId !== sessionId || !accept(event.params)) return;
        clearTimeout(timer);
        this.eventListeners.delete(listener);
        resolve(event.params);
      };
      this.eventListeners.add(listener);
    });
  }
}

/** A browser tab: navigate, run code in the page, take screenshots; uncaught errors in the page are collected. */
class BrowserPage {
  constructor(connection, targetId, sessionId) {
    this.connection = connection;
    this.targetId = targetId;
    this.sessionId = sessionId;
    this.pageErrors = [];
    connection.eventListeners.add((event) => {
      if (event.sessionId !== sessionId) return;
      if (event.method === 'Runtime.exceptionThrown')
        this.pageErrors.push(event.params.exceptionDetails.exception?.description || event.params.exceptionDetails.text);
      if (event.method === 'Runtime.consoleAPICalled' && event.params.type === 'error')
        this.pageErrors.push(event.params.args.map((a) => a.value ?? a.description).join(' '));
    });
  }

  send(method, params) {
    return this.connection.send(method, params, this.sessionId);
  }

  async goto(url) {
    const loaded = this.connection.waitForEvent('Page.loadEventFired', this.sessionId, PAGE_LOAD_TIMEOUT_MS);
    await this.send('Page.navigate', { url });
    await loaded;
  }

  /** Runs `expression` in the page (awaiting a promise it returns) and gives back its JSON value. */
  async evaluate(expression) {
    const { result, exceptionDetails } = await this.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (exceptionDetails) throw new Error(`in page: ${exceptionDetails.exception?.description || exceptionDetails.text}`);
    return result.value;
  }

  async screenshot(file) {
    const { data } = await this.send('Page.captureScreenshot', { format: 'png' });
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, Buffer.from(data, 'base64'));
  }

  close() {
    return this.connection.send('Target.closeTarget', { targetId: this.targetId });
  }
}

function isProcessRunning(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return error.code === 'EPERM';
  }
}

/** Removes the profiles of runs that were stopped before close(). A profile's name holds the pid of the run that made it. */
function removeAbandonedProfiles() {
  for (const name of fs.readdirSync(os.tmpdir())) {
    const pid = name.startsWith(PROFILE_PREFIX) && /^(\d+)-/.exec(name.slice(PROFILE_PREFIX.length))?.[1];
    if (!pid || isProcessRunning(Number(pid))) continue;
    try {
      fs.rmSync(path.join(os.tmpdir(), name), { recursive: true, force: true });
    } catch {
      // the stopped run's Chrome is still open and holds its files: a later run removes them
    }
  }
}

/** Starts headless Chrome with a throw-away profile. Call close() when done. */
async function launchChrome({ width = 1280, height = 800 } = {}) {
  const executable = CHROME_CANDIDATES.find((candidate) => candidate && fs.existsSync(candidate));
  if (!executable) throw new Error('Chrome not found: set CHROME_PATH to its executable');
  removeAbandonedProfiles();
  const profileDir = fs.mkdtempSync(path.join(os.tmpdir(), `${PROFILE_PREFIX}${process.pid}-`));
  const chrome = spawn(
    executable,
    [
      '--headless=new',
      '--remote-debugging-port=0',
      `--user-data-dir=${profileDir}`,
      `--window-size=${width},${height}`,
      '--no-first-run',
      '--no-default-browser-check',
      '--mute-audio',
      // a new profile would download Chrome's components (some 100 MB) and leave their packages in the temp folder
      '--disable-component-update',
      '--disable-background-networking',
      '--disable-features=OptimizationGuideModelDownloading,OptimizationHints', // (its models too, which it then keeps locked)
      'about:blank',
    ],
    { stdio: ['ignore', 'ignore', 'pipe'] },
  );

  const socketUrl = await new Promise((resolve, reject) => {
    let output = '';
    chrome.stderr.on('data', (chunk) => {
      output += chunk;
      const match = /DevTools listening on (ws:\S+)/.exec(output);
      if (match) resolve(match[1]);
    });
    chrome.on('exit', (code) => reject(new Error(`Chrome exited (${code}) before DevTools started:\n${output}`)));
  });
  const socket = new WebSocket(socketUrl);
  await new Promise((resolve, reject) => {
    socket.addEventListener('open', resolve, { once: true });
    socket.addEventListener('error', reject, { once: true });
  });
  const connection = new DevToolsConnection(socket);

  return {
    async newPage() {
      // (a window of its own: of the tabs of one window Chrome draws only the one in front, the others stand still)
      const { targetId } = await connection.send('Target.createTarget', { url: 'about:blank', newWindow: true });
      const { sessionId } = await connection.send('Target.attachToTarget', { targetId, flatten: true });
      const page = new BrowserPage(connection, targetId, sessionId);
      await Promise.all([page.send('Page.enable'), page.send('Runtime.enable')]);
      return page;
    },
    async close() {
      await connection.send('Browser.close').catch(() => {});
      socket.close();
      await new Promise((resolve) => (chrome.exitCode === null ? chrome.on('exit', resolve) : resolve()));
      try {
        fs.rmSync(profileDir, { recursive: true, force: true, maxRetries: 10 });
      } catch {
        // a virus scanner still holds a file: a later run removes the profile
      }
    },
  };
}

module.exports = { launchChrome };
