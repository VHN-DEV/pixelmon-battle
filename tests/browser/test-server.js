// Starts scripts/dev-server.js on a free port for one test run, so the tests never clash with a dev server already open on 8765.
const { spawn } = require('node:child_process');
const net = require('node:net');
const path = require('node:path');

const DEV_SERVER = path.join(__dirname, '..', '..', 'scripts', 'dev-server.js');

function findFreePort() {
  return new Promise((resolve, reject) => {
    const probe = net.createServer().listen(0, '127.0.0.1', () => {
      const { port } = probe.address();
      probe.close(() => resolve(port));
    });
    probe.on('error', reject);
  });
}

/**
 * @param {{ dist?: boolean }} [options] dist: serve the build (dist/, as npm run preview) instead of src/
 * @returns {Promise<{ url: string, stop: () => void }>} the server's origin and a function that ends it
 */
async function startTestServer({ dist = false } = {}) {
  const port = await findFreePort();
  const server = spawn(process.execPath, [DEV_SERVER, ...(dist ? ['--dist'] : [])], {
    env: { ...process.env, PORT: String(port) },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  await new Promise((resolve, reject) => {
    server.stdout.on('data', (chunk) => String(chunk).includes(`localhost:${port}`) && resolve());
    server.on('exit', (code) => reject(new Error(`dev server exited (${code}) before it listened`)));
  });
  server.stdout.resume(); // keep draining its 404 log lines
  return { url: `http://localhost:${port}`, stop: () => server.kill() };
}

module.exports = { startTestServer };
